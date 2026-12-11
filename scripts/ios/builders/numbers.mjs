/**
 * Native round builders for the Numbers games.
 *
 * Each entry in `NUMBER_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. The second half of the Numbers area only
 * needs to add its builder functions to this registry and its ids to
 * `NUMBER_GAME_IDS` (which is derived from the registry); the pack writer and
 * tests already iterate the registry.
 */

import { GAME_SPECS } from '../game-specs.mjs';
import {
	buildGame,
	buildLevels,
	choicePayload,
	message,
	makeRound,
	numberCardItems,
	numberOptions,
	numberRowItems,
	pileItems,
	readMessages,
	scene,
	SUPPORTED_LOCALES
} from '../round-utils.mjs';

import {
	getLevel as getCountLevel,
	makeOptions,
	pickCounts,
	scatterPositions
} from '../../../src/lib/count-fruit.ts';
import {
	correctSide as correctMoreSide,
	getMoreLevel,
	pickPairs
} from '../../../src/lib/more-less.ts';
import { getMissingLevel, pickRounds as pickMissingRounds } from '../../../src/lib/missing.ts';
import { getMatchLevel, pickRounds as pickMatchRounds } from '../../../src/lib/match-count.ts';
import { getNextLevel, pickRounds as pickNextRounds } from '../../../src/lib/next-number.ts';
import { getOneLessLevel, pickRounds as pickOneLessRounds } from '../../../src/lib/one-less.ts';
import { getOneMoreLevel, pickRounds as pickOneMoreRounds } from '../../../src/lib/one-more.ts';
import { getSkipLevel, pickRounds as pickSkipRounds } from '../../../src/lib/skip-count.ts';
import {
	getCompareLevel,
	pickRounds as pickCompareRounds
} from '../../../src/lib/compare-numbers.ts';
import {
	getSameNumberLevel,
	pickRounds as pickSameNumberRounds
} from '../../../src/lib/same-number.ts';
import {
	getNumBeforeAfterLevel,
	pickRounds as pickNumBeforeAfterRounds
} from '../../../src/lib/num-before-after.ts';

/** The manifest layouts the first Numbers half is allowed to render. */
const NUMBERS_A_SCENE_LAYOUTS = new Set(['fruitGroup', 'numberRow', 'numberCard']);

function assertNumbersASceneLayout(id, spec) {
	if (!NUMBERS_A_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; Numbers A supports ` +
				[...NUMBERS_A_SCENE_LAYOUTS].join(', ')
		);
	}
}

/** Every Numbers A scene takes its layout from the manifest, never a literal. */
function numbersScene(spec, items) {
	return scene(spec.sceneLayout, items);
}

/** Fall back to the manifest description when a page has no dedicated prompt. */
function localizedPrompt(locale, key, spec, values) {
	const table = readMessages(locale);
	if (Object.hasOwn(table, key)) return message(locale, key, values);
	return message(locale, spec.descKey);
}

function leadWordTail(locale, leadKey, wordKey, tailKey) {
	return `${message(locale, leadKey)}${message(locale, wordKey)}${message(locale, tailKey)}`;
}

function countFruitScene(spec, config, count, level, roundIndex) {
	if (config.layout === 'row') {
		return numbersScene(
			spec,
			Array.from({ length: count }, (_, index) => ({
				id: `fruit-${index + 1}`,
				art: { key: `fruit.${config.fruit}` },
				x: Number(((index + 0.5) / count).toFixed(4)),
				y: 0.55,
				scale: 1
			}))
		);
	}

	const spots = scatterPositions(count, level * 100 + roundIndex, config.overlap);
	return numbersScene(
		spec,
		spots.map((spot, index) => ({
			id: `fruit-${index + 1}`,
			art: { key: `fruit.${config.fruit}` },
			x: Number((spot.x / 100).toFixed(4)),
			y: Number((spot.y / 100).toFixed(4)),
			scale: Number(spot.size.toFixed(4))
		}))
	);
}

function shownFruitScene(spec, fruit, count) {
	return numbersScene(spec, pileItems('fruit', `fruit.${fruit}`, count, 0.5, 0.55));
}

function buildCountFruit(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getCountLevel(level);
		if (!config) throw new Error(`count-fruit has no level ${level}`);
		const counts = pickCounts(config, rand);
		const prompt = localizedPrompt(locale, `prompt_${config.fruit}`, spec);
		const hint = message(locale, 'hint1');

		return counts.map((count, roundIndex) => {
			const options = makeOptions(config, count, rand);
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: countFruitScene(spec, config, count, level, roundIndex),
				payload: choicePayload(numberOptions(options), `n${count}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildMoreLess(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getMoreLevel(level);
		if (!config) throw new Error(`more-less has no level ${level}`);
		const pairs = pickPairs(config, rand);
		const prompt =
			config.ask === 'more'
				? leadWordTail(locale, 'more_prompt_lead', 'more_prompt_word', 'more_prompt_tail')
				: leadWordTail(
						locale,
						'more_less_prompt_lead',
						'more_less_prompt_word',
						'more_less_prompt_tail'
					);
		const hint = message(locale, 'more_hint');

		return pairs.map((pair, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			const options = [
				{
					id: 'left',
					label: String(pair.left),
					art: { key: artKey },
					accessibilityLabel: String(pair.left)
				},
				{
					id: 'right',
					label: String(pair.right),
					art: { key: artKey },
					accessibilityLabel: String(pair.right)
				}
			];
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					...pileItems('left', artKey, pair.left, 0.25, 0.3),
					...pileItems('right', artKey, pair.right, 0.75, 0.3)
				]),
				payload: choicePayload(options, correctMoreSide(pair, config.ask))
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildMissing(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getMissingLevel(level);
		if (!config) throw new Error(`missing has no level ${level}`);
		const rounds = pickMissingRounds(config, rand);
		const prompt = localizedPrompt(locale, 'miss_prompt', spec);
		const hint = message(locale, 'miss_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, numberRowItems(round.slots)),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildMatchCount(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getMatchLevel(level);
		if (!config) throw new Error(`match-count has no level ${level}`);
		const rounds = pickMatchRounds(config, rand);
		const hint = message(locale, 'match_hint');

		return rounds.map((round, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			const correctPile = round.piles.findIndex((count) => count === round.target);
			const items = round.piles.flatMap((count, pileIndex) =>
				pileItems(
					`pile-${pileIndex}`,
					artKey,
					count,
					(pileIndex + 0.5) / round.piles.length,
					Math.min(0.28, 0.18 + count * 0.01)
				)
			);
			const options = round.piles.map((count, pileIndex) => ({
				id: `pile-${pileIndex}`,
				label: String(count),
				art: { key: artKey },
				accessibilityLabel: String(count)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: `${round.target} — ${message(locale, 'match_tap')}`,
				hint,
				scene: numbersScene(spec, items),
				payload: choicePayload(options, `pile-${correctPile}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildNextNumber(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getNextLevel(level);
		if (!config) throw new Error(`next-number has no level ${level}`);
		const rounds = pickNextRounds(config, rand);
		const prompt = localizedPrompt(locale, 'next_prompt', spec);
		const hint = message(locale, 'next_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, numberRowItems([...round.shown, null])),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildOneLess(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getOneLessLevel(level);
		if (!config) throw new Error(`one-less has no level ${level}`);
		const rounds = pickOneLessRounds(config, rand);
		const prompt = leadWordTail(
			locale,
			'oless_prompt_lead',
			'oless_prompt_word',
			'oless_prompt_tail'
		);
		const hint = message(locale, 'oless_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: shownFruitScene(spec, config.fruit, round.shown),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildOneMore(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getOneMoreLevel(level);
		if (!config) throw new Error(`one-more has no level ${level}`);
		const rounds = pickOneMoreRounds(config, rand);
		const prompt = leadWordTail(
			locale,
			'omore_prompt_lead',
			'omore_prompt_word',
			'omore_prompt_tail'
		);
		const hint = message(locale, 'omore_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: shownFruitScene(spec, config.fruit, round.shown),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSkipCount(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSkipLevel(level);
		if (!config) throw new Error(`skip-count has no level ${level}`);
		const rounds = pickSkipRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'skip_prompt', { n: round.step }),
				hint: message(locale, 'skip_hint', { n: round.step }),
				scene: numbersScene(spec, numberRowItems([...round.shown, null])),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildCompareNumbers(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getCompareLevel(level);
		if (!config) throw new Error(`compare-numbers has no level ${level}`);
		const rounds = pickCompareRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const bigger = round.ask === 'bigger';
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: leadWordTail(
					locale,
					'cmp_prompt_lead',
					bigger ? 'cmp_prompt_bigger' : 'cmp_prompt_smaller',
					'cmp_prompt_tail'
				),
				hint: message(locale, bigger ? 'cmp_hint_bigger' : 'cmp_hint_smaller'),
				scene: numbersScene(spec, numberCardItems(round.left, round.right)),
				payload: choicePayload(numberOptions([round.left, round.right]), `n${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSameNumber(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSameNumberLevel(level);
		if (!config) throw new Error(`same-number has no level ${level}`);
		const rounds = pickSameNumberRounds(config, rand);
		const prompt = localizedPrompt(locale, 'samenum_prompt', spec);
		const hint = message(locale, 'samenum_hint');
		const labels = {
			same: message(locale, 'samenum_same'),
			different: message(locale, 'samenum_different')
		};

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) => ({
				id: value,
				label: labels[value],
				art: null,
				accessibilityLabel: labels[value]
			}));
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					...pileItems('left', 'fruit.apple', round.left, 0.3, 0.25),
					...pileItems('right', 'fruit.apple', round.right, 0.7, 0.25)
				]),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildNumBeforeAfter(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getNumBeforeAfterLevel(level);
		if (!config) throw new Error(`num-before-after has no level ${level}`);
		const rounds = pickNumBeforeAfterRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, round.ask === 'before' ? 'numba_ask_before' : 'numba_ask_after', {
					n: round.anchor
				}),
				hint: message(locale, 'numba_hint'),
				scene: numbersScene(spec, [{ id: 'anchor', label: String(round.anchor), x: 0.5, y: 0.5 }]),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry. Adding a builder here automatically adds the game to
 * `NUMBER_GAME_IDS`, so the second Numbers half does not touch the pack
 * writer, the CLI or the loop below.
 */
const NUMBER_BUILDERS = {
	'count-fruit': buildCountFruit,
	'more-less': buildMoreLess,
	missing: buildMissing,
	'match-count': buildMatchCount,
	'next-number': buildNextNumber,
	'one-less': buildOneLess,
	'one-more': buildOneMore,
	'skip-count': buildSkipCount,
	'compare-numbers': buildCompareNumbers,
	'same-number': buildSameNumber,
	'num-before-after': buildNumBeforeAfter
};

export const NUMBER_GAME_IDS = Object.freeze(Object.keys(NUMBER_BUILDERS));

/** The ten Numbers games reserved for the second half. */
export const PENDING_NUMBER_GAME_IDS = Object.freeze([
	'adding',
	'subtract',
	'small-big',
	'half-share',
	'place-value',
	'double-number',
	'even-odd',
	'how-many-more',
	'make-ten',
	'money-coins'
]);

export function buildNumberGame(locale, id) {
	const builder = NUMBER_BUILDERS[id];
	if (!builder) throw new Error(`No Numbers builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertNumbersASceneLayout(id, spec);
	return builder(locale, id, spec);
}

/**
 * Build the Numbers games for one locale. The second half extends the registry;
 * callers get every registered game unless they pass an explicit id list.
 */
export function buildNumbers(locale, gameIds = NUMBER_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	const ids = [...gameIds];
	if (ids.length === 0) throw new Error('buildNumbers needs at least one game id');
	for (const id of ids) {
		if (!NUMBER_BUILDERS[id]) throw new Error(`No Numbers builder registered for '${id}'`);
	}
	return ids.map((id) => buildNumberGame(locale, id));
}
