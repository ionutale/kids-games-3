/**
 * Native round builders for the Letters games.
 *
 * Each entry in `LETTER_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `LETTER_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 * Letters B appends its builders and removes its ids from
 * `PENDING_LETTER_GAME_IDS`; nothing else in this file needs to change.
 */

import { GAME_SPECS } from '../game-specs.mjs';
import {
	buildGame,
	buildLevels,
	choicePayload,
	message,
	makeRound,
	scene,
	SUPPORTED_LOCALES
} from '../round-utils.mjs';

import {
	INITIALS,
	WORDS,
	getLetterLevel,
	makeLetterOptions,
	pickLetterTargets
} from '../../../src/lib/letters.ts';
import {
	getFirstSoundLevel,
	pickRounds as pickFirstSoundRounds
} from '../../../src/lib/first-sound.ts';
import {
	getLastSoundLevel,
	pickRounds as pickLastSoundRounds
} from '../../../src/lib/last-sound.ts';
import { getBlendLevel, pickRounds as pickBlendRounds } from '../../../src/lib/blend-sounds.ts';
import { getCaseLevel, pickRounds as pickCaseRounds } from '../../../src/lib/letter-case.ts';
import { getAbcLevel, pickRounds as pickAbcRounds } from '../../../src/lib/abc-order.ts';
import { getBefLevel, pickRounds as pickBefRounds } from '../../../src/lib/before-after.ts';
import { getRhymeLevel, pickRounds as pickRhymeRounds } from '../../../src/lib/rhyme.ts';

/**
 * The manifest layouts the whole Letters area is allowed to render. `word` and
 * `wordOrPicture` are unused by Letters A but belong to Letters B, so the guard
 * already accepts them without weakening the unknown-layout failure.
 */
const LETTER_SCENE_LAYOUTS = new Set([
	'fruitGroup',
	'image',
	'word',
	'wordParts',
	'letterCard',
	'wordPair',
	'wordOrPicture',
	'letterRow'
]);

function assertLettersSceneLayout(id, spec) {
	if (!LETTER_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; Letters supports ` +
				[...LETTER_SCENE_LAYOUTS].join(', ')
		);
	}
}

/** Every Letters scene takes its layout from the manifest, never a literal. */
function lettersScene(spec, items) {
	return scene(spec.sceneLayout, items);
}

/** `image` scenes need a scene-level asset key in addition to their items. */
function imageScene(spec, assetKey, items) {
	return { ...scene(spec.sceneLayout, items), assetKey };
}

function letterOption(value, display = value) {
	return {
		id: `letter-${value}`,
		label: display,
		art: null,
		accessibilityLabel: display
	};
}

/**
 * `makeLetterOptions` can pick the same look-alike distractor twice (for
 * example C's close letter G also sits in the level pool). The web buttons are
 * keyed by letter key, so a duplicate is a latent web bug; the native contract
 * requires unique option ids. Keep the web option count by replacing a repeated
 * key with an unused letter and the same casing style as the option it replaces.
 */
function uniqueLetterOptions(locale, config, options) {
	const seen = new Set();
	const unique = [];
	const pending = [];
	for (const option of options) {
		if (seen.has(option.key)) {
			pending.push(option);
		} else {
			seen.add(option.key);
			unique.push(option);
		}
	}
	if (pending.length === 0) return options;

	const pool = [...new Set(config.fruits.map((fruit) => INITIALS[locale][fruit]))];
	const alphabet = Array.from({ length: 26 }, (_, index) => String.fromCharCode(65 + index));
	const unused = [...pool, ...alphabet].filter((key) => !seen.has(key));
	let cursor = 0;
	for (const duplicate of pending) {
		while (cursor < unused.length && seen.has(unused[cursor])) cursor += 1;
		const key = unused[cursor];
		cursor += 1;
		seen.add(key);
		const lowercase = duplicate.show === duplicate.show.toLowerCase();
		unique.push({ key, show: lowercase ? key.toLowerCase() : key });
	}
	return unique;
}

function soundOption(value) {
	return {
		id: `sound-${value}`,
		label: value,
		art: null,
		accessibilityLabel: value
	};
}

function wordOption(prefix, value) {
	return {
		id: `${prefix}-${value}`,
		label: value,
		art: null,
		accessibilityLabel: value
	};
}

function buildLettersGame(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getLetterLevel(level);
		if (!config) throw new Error(`letters has no level ${level}`);
		const targets = pickLetterTargets(config, rand);

		return targets.map((target, roundIndex) => {
			const word = WORDS[locale][target];
			const options = uniqueLetterOptions(
				locale,
				config,
				makeLetterOptions(locale, config, target, rand)
			);
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'letters_prompt', { word }),
				hint: message(locale, 'letters_hint_look'),
				scene: lettersScene(spec, [
					{ id: 'fruit', art: { key: `fruit.${target}` }, label: word, x: 0.5, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(
					options.map((option) => letterOption(option.key, option.show)),
					`letter-${INITIALS[locale][target]}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildFirstSound(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getFirstSoundLevel(level);
		if (!config) throw new Error(`first-sound has no level ${level}`);
		const rounds = pickFirstSoundRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'firstsound_prompt'),
				hint: message(locale, 'firstsound_hint'),
				scene: imageScene(spec, `scene.first-sound.${round.word}`, [
					{ id: 'picture', label: round.word, x: 0.5, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(round.options.map(soundOption), `sound-${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildLastSound(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getLastSoundLevel(level);
		if (!config) throw new Error(`last-sound has no level ${level}`);
		const rounds = pickLastSoundRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'lastsound_prompt'),
				hint: message(locale, 'lastsound_hint'),
				scene: imageScene(spec, `scene.last-sound.${round.word}`, [
					{ id: 'picture', label: round.word, x: 0.5, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(round.options.map(soundOption), `sound-${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildBlendSounds(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getBlendLevel(level);
		if (!config) throw new Error(`blend-sounds has no level ${level}`);
		const rounds = pickBlendRounds(config, locale, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'blend_prompt'),
				hint: message(locale, 'blend_hint'),
				scene: lettersScene(spec, [
					{ id: 'onset', label: round.onset, x: 0.25, y: 0.5, scale: 1 },
					{ id: 'plus', label: '+', x: 0.5, y: 0.5, scale: 0.6 },
					{ id: 'rime', label: round.rime, x: 0.75, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(
					round.options.map((entry) => wordOption('blend', entry.word)),
					`blend-${round.answer.word}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildLetterCase(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getCaseLevel(level);
		if (!config) throw new Error(`letter-case has no level ${level}`);
		const rounds = pickCaseRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(
					locale,
					round.ask === 'toUpper' ? 'case_prompt_upper' : 'case_prompt_lower'
				),
				hint: message(locale, 'case_hint'),
				scene: lettersScene(spec, [{ id: 'shown', label: round.shown, x: 0.5, y: 0.5, scale: 1 }]),
				payload: choicePayload(
					round.options.map((value) => letterOption(value)),
					`letter-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function letterRowItems(letters, blankIndex) {
	const items = [];
	const slots = letters.length + 1;
	let letterIndex = 0;
	for (let index = 0; index < slots; index += 1) {
		const isBlank = index === blankIndex;
		items.push({
			id: isBlank ? 'blank' : `letter-${index + 1}`,
			label: isBlank ? '?' : letters[letterIndex++],
			x: Number(((index + 0.5) / slots).toFixed(4)),
			y: 0.5
		});
	}
	return items;
}

function buildAbcOrder(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getAbcLevel(level);
		if (!config) throw new Error(`abc-order has no level ${level}`);
		const rounds = pickAbcRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'abc_prompt'),
				hint: message(locale, 'abc_hint'),
				scene: lettersScene(spec, letterRowItems(round.shown, round.shown.length)),
				payload: choicePayload(
					round.options.map((value) => letterOption(value)),
					`letter-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildBeforeAfter(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getBefLevel(level);
		if (!config) throw new Error(`before-after has no level ${level}`);
		const rounds = pickBefRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const before = round.side === 'before';
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, before ? 'bef_prompt_before' : 'bef_prompt_after'),
				hint: message(locale, before ? 'bef_hint_before' : 'bef_hint_after'),
				scene: lettersScene(spec, letterRowItems([round.letter], before ? 0 : 1)),
				payload: choicePayload(
					round.options.map((value) => letterOption(value)),
					`letter-${round.answer}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildRhyme(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getRhymeLevel(level);
		if (!config) throw new Error(`rhyme has no level ${level}`);
		const rounds = pickRhymeRounds(locale, config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'rhyme_prompt'),
				hint: message(locale, 'rhyme_hint'),
				scene: lettersScene(spec, [
					{ id: 'prompt', label: round.prompt.word, x: 0.3, y: 0.5, scale: 1 },
					{ id: 'blank', label: '?', x: 0.7, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(
					round.options.map((entry) => wordOption('rhyme', entry.word)),
					`rhyme-${round.answer.word}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry. Adding a builder here automatically adds the game to
 * `LETTER_GAME_IDS`; the pack writer and the tests iterate the registry.
 */
const LETTER_BUILDERS = {
	letters: buildLettersGame,
	'first-sound': buildFirstSound,
	'last-sound': buildLastSound,
	'blend-sounds': buildBlendSounds,
	'letter-case': buildLetterCase,
	'abc-order': buildAbcOrder,
	'before-after': buildBeforeAfter,
	rhyme: buildRhyme
};

export const LETTER_GAME_IDS = Object.freeze(Object.keys(LETTER_BUILDERS));

/**
 * Letters B games still to be implemented. The second dispatch appends their
 * builders to `LETTER_BUILDERS` and deletes the matching ids here.
 */
export const PENDING_LETTER_GAME_IDS = Object.freeze([
	'read-word',
	'spell-word',
	'word-length',
	'real-word',
	'word-or-picture',
	'opposites',
	'syllable',
	'sentence-order'
]);

export function buildLetterGame(locale, id) {
	const builder = LETTER_BUILDERS[id];
	if (!builder) throw new Error(`No Letters builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertLettersSceneLayout(id, spec);
	return builder(locale, id, spec);
}

/**
 * Build the Letters games for one locale. Callers get every registered game
 * unless they pass an explicit id list.
 */
export function buildLetters(locale, gameIds = LETTER_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	const ids = [...gameIds];
	if (ids.length === 0) throw new Error('buildLetters needs at least one game id');
	for (const id of ids) {
		if (!LETTER_BUILDERS[id]) throw new Error(`No Letters builder registered for '${id}'`);
	}
	return ids.map((id) => buildLetterGame(locale, id));
}
