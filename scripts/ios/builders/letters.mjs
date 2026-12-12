/**
 * Native round builders for the Letters games.
 *
 * Each entry in `LETTER_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `LETTER_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 * All 16 Letters games are registered; `PENDING_LETTER_GAME_IDS` is empty.
 */

import { GAME_SPECS } from '../game-specs.mjs';
import {
	buildGame,
	buildLevels,
	choicePayload,
	message,
	makeRound,
	numberOptions,
	scene,
	SUPPORTED_LOCALES
} from '../round-utils.mjs';
import { enableTypeScriptSourceResolution } from '../ts-resolve.mjs';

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
import { getSpellLevel, pickRounds as pickSpellRounds } from '../../../src/lib/spell-word.ts';
import {
	getWordLengthLevel,
	pickRounds as pickWordLengthRounds
} from '../../../src/lib/word-length.ts';
import { getRealWordLevel, pickRounds as pickRealWordRounds } from '../../../src/lib/real-word.ts';
import {
	getWordOrPictureLevel,
	pickRounds as pickWordOrPictureRounds
} from '../../../src/lib/word-or-picture.ts';
import { getOppLevel, makeRounds as makeOppRounds } from '../../../src/lib/opposites.ts';
import { getSylLevel, pickRounds as pickSylRounds } from '../../../src/lib/syllable.ts';
import {
	getSentenceOrderLevel,
	pickRounds as pickSentenceOrderRounds
} from '../../../src/lib/sentence-order.ts';

// `read-word.ts` has a runtime `.js` import, so it must load after the hook.
enableTypeScriptSourceResolution();
const { getReadLevel, makeRounds: makeReadRounds } = await import('../../../src/lib/read-word.ts');

/**
 * The manifest layouts the whole Letters area is allowed to render. Every
 * layout is read from `GAME_SPECS[id].sceneLayout`; anything else fails loudly.
 */
const LETTER_SCENE_LAYOUTS = new Set([
	'fruitGroup',
	'image',
	'itemRow',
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

function labelledOption(prefix, key, label, artKey = null) {
	return {
		id: `${prefix}-${key}`,
		label,
		art: artKey ? { key: artKey } : null,
		accessibilityLabel: label
	};
}

/** The web title-cases shape and emotion names before showing them. */
function titleWord(locale, text) {
	return text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
}

/**
 * The web `word-or-picture` page draws every item with `KindArt`, but has no
 * art for `sun` or `cup`, so it falls back to the apple face. Mirror that.
 */
function wopFace(item) {
	return item === 'sun' || item === 'cup' ? 'apple' : item;
}

function readWordLabel(locale, kind, key) {
	if (kind === 'fruit') return WORDS[locale][key] ?? key;
	if (kind === 'shape') return titleWord(locale, message(locale, `shape_${key}`));
	return titleWord(locale, message(locale, `emotion_${key}`));
}

/**
 * `fruit.<id>` follows the Numbers convention. The web `read-word` page draws
 * shapes red, so the key carries the color (`shape.red.<id>`), and feelings use
 * `face.<emotion>` for `BunnyFace`.
 */
function readWordArt(kind, key) {
	if (kind === 'fruit') return `fruit.${key}`;
	if (kind === 'shape') return `shape.red.${key}`;
	return `face.${key}`;
}

function wordLengthLabel(locale, word) {
	return message(locale, `wordlen_${word}`);
}

function buildReadWord(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getReadLevel(level);
		if (!config) throw new Error(`read-word has no level ${level}`);
		const rounds = makeReadRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const shown = readWordLabel(locale, round.kind, round.answer);
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'read_tap'),
				hint: message(locale, 'read_hint'),
				scene: lettersScene(spec, [{ id: 'word', label: shown, x: 0.5, y: 0.4, scale: 1 }]),
				payload: choicePayload(
					round.options.map((option) => ({
						id: `read-${round.kind}-${option}`,
						label: null,
						art: { key: readWordArt(round.kind, option) },
						accessibilityLabel: readWordLabel(locale, round.kind, option)
					})),
					`read-${round.kind}-${round.answer}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSpellWord(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSpellLevel(level);
		if (!config) throw new Error(`spell-word has no level ${level}`);
		const rounds = pickSpellRounds(config, locale, rand);

		return rounds.map((round, roundIndex) => {
			if (/[\s-]/.test(round.word)) {
				throw new Error(
					`spell-word: '${round.word}' contains a space or hyphen and cannot be spelled ` +
						'with single-letter tiles'
				);
			}
			const slots = round.letters.length;
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'spell_prompt'),
				hint: message(locale, 'spell_hint'),
				scene: lettersScene(spec, [
					{ id: 'picture', label: round.picture, x: 0.5, y: 0.3, scale: 1.5 },
					...round.letters.map((_letter, index) => ({
						id: `slot-${index + 1}`,
						label: '?',
						x: Number(((index + 0.5) / slots).toFixed(4)),
						y: 0.68
					}))
				]),
				payload: {
					kind: 'spell',
					payload: {
						word: round.word,
						letters: [...round.letters],
						tray: [...round.tray]
					}
				}
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildWordLength(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getWordLengthLevel(level);
		if (!config) throw new Error(`word-length has no level ${level}`);
		const rounds = pickWordLengthRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(
					locale,
					round.ask === 'longer' ? 'wordlen_ask_longer' : 'wordlen_ask_shorter'
				),
				hint: message(locale, 'wordlen_hint'),
				scene: lettersScene(spec, [
					{ id: 'left', label: wordLengthLabel(locale, round.left), x: 0.3, y: 0.5 },
					{ id: 'right', label: wordLengthLabel(locale, round.right), x: 0.7, y: 0.5 }
				]),
				payload: choicePayload(
					round.options.map((word) => labelledOption('word', word, wordLengthLabel(locale, word))),
					`word-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildRealWord(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getRealWordLevel(level);
		if (!config) throw new Error(`real-word has no level ${level}`);
		const rounds = pickRealWordRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'realword_prompt'),
				hint: message(locale, 'realword_hint'),
				scene: lettersScene(spec, [{ id: 'word', label: round.word, x: 0.5, y: 0.45, scale: 1 }]),
				payload: choicePayload(
					round.options.map((value) => ({
						id: value,
						label: message(locale, value === 'real' ? 'realword_real' : 'realword_nonsense'),
						art: null,
						accessibilityLabel: message(
							locale,
							value === 'real' ? 'realword_real' : 'realword_nonsense'
						)
					})),
					round.answer
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildWordOrPicture(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getWordOrPictureLevel(level);
		if (!config) throw new Error(`word-or-picture has no level ${level}`);
		const rounds = pickWordOrPictureRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const picturePrompt = round.mode === 'pic-to-word';
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, picturePrompt ? 'wop_prompt_pic' : 'wop_prompt_word'),
				hint: message(locale, 'wop_hint'),
				scene: lettersScene(spec, [
					{
						id: 'prompt',
						label: picturePrompt ? null : round.item,
						art: picturePrompt ? { key: `kind.${wopFace(round.item)}` } : null,
						x: 0.5,
						y: 0.45,
						scale: 1.2
					}
				]),
				payload: choicePayload(
					round.options.map((item) =>
						picturePrompt
							? {
									id: `wop-${item}`,
									label: item,
									art: null,
									accessibilityLabel: item
								}
							: {
									id: `wop-${item}`,
									label: null,
									art: { key: `kind.${wopFace(item)}` },
									accessibilityLabel: item
								}
					),
					`wop-${round.answer}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function oppositeCardArt(card) {
	if (card.kind === 'feeling') return `face.${card.emotion}`;
	if (card.kind === 'size') return `opposite.size.${card.fruit}.${card.scale}`;
	if (card.kind === 'sky') return `opposite.sky.${card.sky}`;
	return `opposite.way.${card.way}`;
}

function oppositeCardLabel(locale, card) {
	if (card.kind === 'feeling') return message(locale, `emotion_${card.emotion}`);
	if (card.kind === 'size') return message(locale, `opp_${card.scale}`);
	if (card.kind === 'sky') return message(locale, `opp_${card.sky}`);
	return message(locale, `opp_${card.way}`);
}

function buildOpposites(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getOppLevel(level);
		if (!config) throw new Error(`opposites has no level ${level}`);
		const rounds = makeOppRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const promptLabel = oppositeCardLabel(locale, round.prompt);
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'opp_prompt'),
				hint: message(locale, 'opp_hint'),
				scene: lettersScene(spec, [
					{
						id: 'prompt',
						art: { key: oppositeCardArt(round.prompt) },
						label: promptLabel,
						x: 0.3,
						y: 0.5,
						scale: 1
					},
					{ id: 'blank', label: '?', x: 0.7, y: 0.5, scale: 1 }
				]),
				payload: choicePayload(
					round.options.map((card) => {
						const label = oppositeCardLabel(locale, card);
						return {
							id: `opp-${card.id}`,
							label: null,
							art: { key: oppositeCardArt(card) },
							accessibilityLabel: label
						};
					}),
					`opp-${round.answerId}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSyllable(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSylLevel(level);
		if (!config) throw new Error(`syllable has no level ${level}`);
		const rounds = pickSylRounds(locale, config, rand);

		return rounds.map((round, roundIndex) => {
			const chunks = round.prompt.chunks;
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'syl_prompt'),
				hint: message(locale, 'syl_hint'),
				scene: lettersScene(spec, [
					{ id: 'picture', label: round.prompt.picture, x: 0.5, y: 0.25, scale: 1.3 },
					{ id: 'word', label: round.prompt.word, x: 0.5, y: 0.45, scale: 1 },
					...chunks.map((chunk, index) => ({
						id: `chunk-${index + 1}`,
						label: chunk,
						x: Number(((index + 0.5) / chunks.length).toFixed(4)),
						y: 0.7,
						scale: 1
					}))
				]),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function sentenceOrderStepLabel(locale, step) {
	const key = step === 0 ? 'pos_first' : step === 1 ? 'pos_middle' : 'pos_last';
	return message(locale, key);
}

/**
 * The web round asks first/next/last and the child taps one of the three
 * displayed picture cards, so native uses a choice payload over the same
 * cards. `display` holds story step indices in shuffled display order; the
 * correct card is the one whose story step is the asked slot (`answer`).
 */
function buildSentenceOrder(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSentenceOrderLevel(level);
		if (!config) throw new Error(`sentence-order has no level ${level}`);
		const rounds = pickSentenceOrderRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.display.map((step, displayIndex) => ({
				id: `card-${displayIndex}`,
				label: null,
				art: { key: `sentence-order.${round.story}.${step}` },
				accessibilityLabel: sentenceOrderStepLabel(locale, step)
			}));
			const correctIndex = round.display.indexOf(round.answer);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, `sentord_ask_${round.ask}`),
				hint: message(locale, 'sentord_hint'),
				scene: lettersScene(spec, []),
				payload: choicePayload(options, `card-${correctIndex}`)
			});
		});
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
	rhyme: buildRhyme,
	'read-word': buildReadWord,
	'spell-word': buildSpellWord,
	'word-length': buildWordLength,
	'real-word': buildRealWord,
	'word-or-picture': buildWordOrPicture,
	opposites: buildOpposites,
	syllable: buildSyllable,
	'sentence-order': buildSentenceOrder
};

export const LETTER_GAME_IDS = Object.freeze(Object.keys(LETTER_BUILDERS));

/** All 16 Letters games are registered; no Letters ids are pending. */
export const PENDING_LETTER_GAME_IDS = Object.freeze([]);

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
