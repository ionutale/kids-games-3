/**
 * Native round builders for the Numbers games.
 *
 * Each entry in `NUMBER_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `NUMBER_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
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
	sequencePayload,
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
import { getAddingLevel, makeTotalOptions, pickSums, totalOf } from '../../../src/lib/adding.ts';
import {
	getSubtractLevel,
	makeRemainOptions,
	pickDifferences,
	remainOf
} from '../../../src/lib/subtract.ts';
import { getSmallBigLevel, pickRounds as pickSmallBigRounds } from '../../../src/lib/small-big.ts';
import { getHalfLevel, pickRounds as pickHalfRounds } from '../../../src/lib/half-share.ts';
import { getPlaceLevel, pickRounds as pickPlaceRounds } from '../../../src/lib/place-value.ts';
import {
	getDoubleNumberLevel,
	pickRounds as pickDoubleNumberRounds
} from '../../../src/lib/double-number.ts';
import { getEvenOddLevel, pickRounds as pickEvenOddRounds } from '../../../src/lib/even-odd.ts';
import {
	getHowManyMoreLevel,
	pickRounds as pickHowManyMoreRounds
} from '../../../src/lib/how-many-more.ts';
import { getMakeTenLevel, pickRounds as pickMakeTenRounds } from '../../../src/lib/make-ten.ts';
import { getMoneyLevel, pickRounds as pickMoneyRounds } from '../../../src/lib/money-coins.ts';

/** The manifest layouts the whole Numbers area is allowed to render. */
const NUMBER_SCENE_LAYOUTS = new Set([
	'fruitGroup',
	'numberRow',
	'numberCard',
	'placeValue',
	'coin'
]);

function assertNumbersSceneLayout(id, spec) {
	if (!NUMBER_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; Numbers supports ` +
				[...NUMBER_SCENE_LAYOUTS].join(', ')
		);
	}
}

/** The choice contract caps a round at four options; keep the answer when capping. */
const MAX_CHOICE_OPTIONS = 4;

function cappedOptions(options, answer) {
	if (options.length <= MAX_CHOICE_OPTIONS) return options;
	const distractors = options
		.filter((option) => option !== answer)
		.slice(0, MAX_CHOICE_OPTIONS - 1);
	const answerIndex = Math.min(options.indexOf(answer), MAX_CHOICE_OPTIONS - 1);
	const capped = [...distractors];
	capped.splice(answerIndex, 0, answer);
	return capped;
}

/** Every Numbers scene takes its layout from the manifest, never a literal. */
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

function buildAdding(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getAddingLevel(level);
		if (!config) throw new Error(`adding has no level ${level}`);
		const sums = pickSums(config, rand);
		const prompt = message(locale, 'adding_name');
		const hint = message(locale, 'adding_hint_count');

		return sums.map((sum, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					...pileItems('left', artKey, sum.left, 0.3, 0.26, 0.45),
					...pileItems('right', artKey, sum.right, 0.7, 0.26, 0.45)
				]),
				payload: choicePayload(
					numberOptions(makeTotalOptions(config, sum, rand)),
					`n${totalOf(sum)}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSubtract(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSubtractLevel(level);
		if (!config) throw new Error(`subtract has no level ${level}`);
		const problems = pickDifferences(config, rand);
		const prompt = message(locale, 'subtract_prompt');
		const hint = message(locale, 'subtract_hint');

		return problems.map((problem, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					...pileItems('start', artKey, problem.start, 0.32, 0.34, 0.45),
					...pileItems('taken', artKey, problem.taken, 0.75, 0.2, 0.45)
				]),
				payload: choicePayload(
					numberOptions(makeRemainOptions(config, problem, rand)),
					`n${remainOf(problem)}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSmallBig(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSmallBigLevel(level);
		if (!config) throw new Error(`small-big has no level ${level}`);
		const rounds = pickSmallBigRounds(config, rand);
		const prompt = message(locale, 'order_prompt');
		const hint = message(locale, 'order_hint');
		const centers = [0.2, 0.5, 0.8];

		return rounds.map((round, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			const items = round.counts.map((count, pileIndex) => ({
				id: `pile-${pileIndex}`,
				label: String(count),
				art: { key: artKey }
			}));
			const correctOrder = round.counts
				.map((count, pileIndex) => ({ count, pileIndex }))
				.sort((left, right) => left.count - right.count)
				.map(({ pileIndex }) => `pile-${pileIndex}`);
			const sceneItems = round.counts.flatMap((count, pileIndex) =>
				pileItems(`pile-${pileIndex}`, artKey, count, centers[pileIndex], 0.16, 0.5)
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, sceneItems),
				payload: sequencePayload(items, correctOrder)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildHalfShare(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getHalfLevel(level);
		if (!config) throw new Error(`half-share has no level ${level}`);
		const rounds = pickHalfRounds(config, rand);
		const prompt = leadWordTail(locale, 'half_prompt_lead', 'half_prompt_word', 'half_prompt_tail');
		const hint = message(locale, 'half_hint');

		return rounds.map((round, roundIndex) => {
			const artKey = `fruit.${config.fruit}`;
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, pileItems('half', artKey, round.shown, 0.5, 0.56, 0.42)),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Tens rods and ones cubes, one scene item per unit, encoded in the item ids. */
function placeValueScene(spec, round) {
	const items = [];
	for (let index = 0; index < round.tens; index += 1) {
		items.push({
			id: `tens-${index + 1}`,
			label: '10',
			x: Number((0.2 + (index % 4) * 0.07).toFixed(4)),
			y: Number((0.35 + Math.floor(index / 4) * 0.16).toFixed(4))
		});
	}
	for (let index = 0; index < round.ones; index += 1) {
		items.push({
			id: `ones-${index + 1}`,
			label: '1',
			x: Number((0.56 + (index % 5) * 0.07).toFixed(4)),
			y: Number((0.35 + Math.floor(index / 5) * 0.16).toFixed(4))
		});
	}
	return numbersScene(spec, items);
}

function buildPlaceValue(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPlaceLevel(level);
		if (!config) throw new Error(`place-value has no level ${level}`);
		const rounds = pickPlaceRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, `place_prompt_${round.ask}`),
				hint: message(locale, `place_hint_${round.ask}`),
				scene: placeValueScene(spec, round),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildDoubleNumber(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getDoubleNumberLevel(level);
		if (!config) throw new Error(`double-number has no level ${level}`);
		const rounds = pickDoubleNumberRounds(config, rand);
		const prompt = message(locale, 'doublenum_prompt');
		const hint = message(locale, 'doublenum_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					{ id: 'shown', label: String(round.shown), x: 0.28, y: 0.5 },
					{ id: 'times', label: '× 2', x: 0.5, y: 0.5 },
					{ id: 'answer', label: '?', x: 0.72, y: 0.5 }
				]),
				payload: choicePayload(
					numberOptions(cappedOptions(round.options, round.answer)),
					`n${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildEvenOdd(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getEvenOddLevel(level);
		if (!config) throw new Error(`even-odd has no level ${level}`);
		const rounds = pickEvenOddRounds(config, rand);
		const prompt = message(locale, 'evenodd_prompt');
		const hint = message(locale, 'evenodd_hint');
		const labels = {
			even: message(locale, 'evenodd_even'),
			odd: message(locale, 'evenodd_odd')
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
				scene: numbersScene(spec, pileItems('fruit', 'fruit.apple', round.count, 0.5, 0.42, 0.45)),
				payload: choicePayload(options, round.answer)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildHowManyMore(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getHowManyMoreLevel(level);
		if (!config) throw new Error(`how-many-more has no level ${level}`);
		const rounds = pickHowManyMoreRounds(config, rand);
		const prompt = message(locale, 'howmore_prompt');
		const hint = message(locale, 'howmore_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					...pileItems('left', 'fruit.apple', round.left, 0.3, 0.28, 0.45),
					...pileItems('right', 'fruit.apple', round.right, 0.7, 0.28, 0.45)
				]),
				payload: choicePayload(numberOptions(round.options), `n${round.answer}`)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildMakeTen(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getMakeTenLevel(level);
		if (!config) throw new Error(`make-ten has no level ${level}`);
		const rounds = pickMakeTenRounds(config, rand);
		const prompt = message(locale, 'maketen_prompt');
		const hint = message(locale, 'maketen_hint');

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, [
					{ id: 'shown', label: String(round.shown), x: 0.18, y: 0.5 },
					{ id: 'plus', label: '+', x: 0.36, y: 0.5 },
					{ id: 'answer', label: '?', x: 0.52, y: 0.5 },
					{ id: 'total', label: '= 10', x: 0.74, y: 0.5 }
				]),
				payload: choicePayload(
					numberOptions(cappedOptions(round.options, round.answer)),
					`n${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function coinOption(value) {
	return {
		id: `coin-${value}`,
		label: String(value),
		art: { key: `coin.${value}` },
		accessibilityLabel: String(value)
	};
}

function buildMoneyCoins(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getMoneyLevel(level);
		if (!config) throw new Error(`money-coins has no level ${level}`);
		const rounds = pickMoneyRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const coinToValue = round.mode === 'coin-to-value';
			const prompt = message(locale, coinToValue ? 'money_prompt_value' : 'money_prompt_coin');
			const hint = message(locale, 'money_hint');
			const sceneItems = coinToValue
				? [{ id: 'coin', art: { key: `coin.${round.answer}` }, x: 0.5, y: 0.45, scale: 1.4 }]
				: [{ id: 'value', label: String(round.answer), x: 0.5, y: 0.45 }];
			const options = coinToValue ? numberOptions(round.options) : round.options.map(coinOption);
			const correctOptionID = coinToValue ? `n${round.answer}` : `coin-${round.answer}`;

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint,
				scene: numbersScene(spec, sceneItems),
				payload: choicePayload(options, correctOptionID)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry. Adding a builder here automatically adds the game to
 * `NUMBER_GAME_IDS`; the pack writer and the loop below iterate the registry.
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
	'num-before-after': buildNumBeforeAfter,
	adding: buildAdding,
	subtract: buildSubtract,
	'small-big': buildSmallBig,
	'half-share': buildHalfShare,
	'place-value': buildPlaceValue,
	'double-number': buildDoubleNumber,
	'even-odd': buildEvenOdd,
	'how-many-more': buildHowManyMore,
	'make-ten': buildMakeTen,
	'money-coins': buildMoneyCoins
};

export const NUMBER_GAME_IDS = Object.freeze(Object.keys(NUMBER_BUILDERS));

export function buildNumberGame(locale, id) {
	const builder = NUMBER_BUILDERS[id];
	if (!builder) throw new Error(`No Numbers builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertNumbersSceneLayout(id, spec);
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
