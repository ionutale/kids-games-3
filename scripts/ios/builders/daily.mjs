/**
 * Native round builders for the Daily life games.
 *
 * Each entry in `DAILY_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `DAILY_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 *
 * All 15 Daily games are implemented here, in manifest order: the three
 * hygiene sequences (`wash-hands`, `brush-teeth`, `bath`), the eleven choice
 * games and `recycle-sort`. Every round uses the manifest `image` layout; the
 * art component each game declares in the manifest is asserted here, never
 * hard-coded into a scene.
 */

import { GAME_SPECS } from '../game-specs.mjs';
import {
	buildGame,
	buildLevels,
	choicePayload,
	message,
	makeRound,
	scene,
	sequencePayload,
	SUPPORTED_LOCALES
} from '../round-utils.mjs';

import { dealBrushSteps, getBrushLevel } from '../../../src/lib/brush-teeth.ts';
import { dealBathSteps, getBathLevel } from '../../../src/lib/bath.ts';
import { dealSteps as dealWashSteps, getWashLevel } from '../../../src/lib/wash-hands.ts';
import { getFeelingsLevel, makeEmotionOptions, pickEmotions } from '../../../src/lib/feelings.ts';
import {
	getShareKeepLevel,
	pickRounds as pickShareKeepRounds
} from '../../../src/lib/share-keep.ts';
import { getAskGrabLevel, pickRounds as pickAskGrabRounds } from '../../../src/lib/ask-grab.ts';
import {
	getMorningEveningLevel,
	pickRounds as pickMorningEveningRounds
} from '../../../src/lib/morning-evening.ts';
import {
	getCleanDirtyLevel,
	pickRounds as pickCleanDirtyRounds
} from '../../../src/lib/clean-dirty.ts';
import {
	getHealthyLevel,
	pickRounds as pickHealthyRounds
} from '../../../src/lib/healthy-choice.ts';
import { getDressLevel, pickRounds as pickDressRounds } from '../../../src/lib/dress-weather.ts';
import { getDayJobsLevel, pickRounds as pickDayJobsRounds } from '../../../src/lib/day-jobs.ts';
import { getRecycleLevel, pickRounds as pickRecycleRounds } from '../../../src/lib/recycle-sort.ts';
import {
	getHungryThirstyLevel,
	pickRounds as pickHungryThirstyRounds
} from '../../../src/lib/hungry-thirsty.ts';
import {
	getSafeChoiceLevel,
	pickRounds as pickSafeChoiceRounds
} from '../../../src/lib/safe-choice.ts';
import { getStopGoLevel, pickRounds as pickStopGoRounds } from '../../../src/lib/stop-go.ts';

/**
 * The manifest layouts the whole Daily area is allowed to render. Every layout
 * is read from `GAME_SPECS[id].sceneLayout`; anything else fails loudly.
 */
const DAILY_SCENE_LAYOUTS = new Set(['image']);

/**
 * The art component each Daily game declares in the manifest. The content
 * contract only stores art keys, so this table is the build-time guard that
 * keeps the key namespaces aligned with the component Task 11 exports.
 */
const DAILY_ART_COMPONENTS = Object.freeze({
	'wash-hands': 'StepArt',
	'brush-teeth': 'BrushArt',
	bath: 'BathArt',
	feelings: 'BunnyFace',
	'healthy-choice': 'FoodArt',
	'dress-weather': 'WeatherArt',
	'day-jobs': 'DayJobsArt',
	'recycle-sort': 'RecycleArt',
	'hungry-thirsty': 'HungryThirstyArt',
	'safe-choice': 'SafeChoiceArt',
	'stop-go': 'BatchSceneArt',
	'share-keep': 'BatchSceneArt',
	'ask-grab': 'BatchSceneArt',
	'morning-evening': 'BatchSceneArt',
	'clean-dirty': 'BatchSceneArt'
});

/** The web deals one sequence for the whole hygiene level. */
const SEQUENCE_ROUNDS = 1;

function assertDailySpec(id, spec) {
	if (!DAILY_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; Daily supports ` +
				[...DAILY_SCENE_LAYOUTS].join(', ')
		);
	}
	const expected = DAILY_ART_COMPONENTS[id];
	if (!expected) {
		throw new Error(`Game '${id}' has no recorded Daily art component`);
	}
	if (spec.artComponent !== expected) {
		throw new Error(
			`Game '${id}' uses art component '${spec.artComponent}'; Daily expects '${expected}'`
		);
	}
}

/**
 * An `image` scene resolves one exported asset instead of drawing items. It has
 * no scene items: the answer cards live in the payload, never in the scene.
 */
function imageScene(id, spec, assetKey) {
	if (spec.sceneLayout !== 'image') {
		throw new Error(`Game '${id}' must use the image layout for '${assetKey}'`);
	}
	if (typeof assetKey !== 'string' || assetKey.length === 0) {
		throw new Error(`Game '${id}' image scene needs a non-empty asset key`);
	}
	return { ...scene(spec.sceneLayout, []), assetKey };
}

/**
 * Feelings has no picture prompt: the web names the emotion and the answer
 * cards are the BunnyFaces. The scene is therefore a bare `image` with a null
 * asset key instead of an invented scene the web does not have.
 */
function bareImageScene(id, spec) {
	if (spec.sceneLayout !== 'image') {
		throw new Error(`Game '${id}' must use the image layout`);
	}
	return scene(spec.sceneLayout, []);
}

/**
 * The three hygiene games share the web shape: a level is a subset of steps,
 * the real order is the web's `steps` array, and one deal is the whole level.
 * The web level tile and the deal both draw the level's first canonical step,
 * so that step is the scene asset key. The payload carries every step's label
 * and art key so the sequence engine (Task 21) and the art exporter (Task 11)
 * need no lookup.
 */
const SEQUENCE_GAMES = {
	'wash-hands': {
		prefix: 'wash',
		labelPrefix: 'step',
		startStep: 'wet',
		promptKey: 'wash_prompt',
		firstHintKey: 'wash_hint_first',
		nextHintKey: 'wash_hint_next',
		getLevel: getWashLevel,
		deal: dealWashSteps
	},
	'brush-teeth': {
		prefix: 'brush',
		labelPrefix: 'tooth',
		startStep: 'wet',
		promptKey: 'brush_prompt',
		firstHintKey: 'brush_hint_first',
		nextHintKey: 'brush_hint_next',
		getLevel: getBrushLevel,
		deal: dealBrushSteps
	},
	bath: {
		prefix: 'bath',
		labelPrefix: 'bath',
		startStep: 'water',
		promptKey: 'bath_prompt',
		firstHintKey: 'bath_hint_first',
		nextHintKey: 'bath_hint_next',
		getLevel: getBathLevel,
		deal: dealBathSteps
	}
};

function buildSequence(locale, id, spec, config) {
	const levels = buildLevels(id, (level, rand) => {
		const levelConfig = config.getLevel(level);
		if (!levelConfig) throw new Error(`${id} has no level ${level}`);
		const steps = [...levelConfig.steps];

		return Array.from({ length: SEQUENCE_ROUNDS }, (_, roundIndex) => {
			// The web deals the steps once; the child taps them in the real order.
			const deck = config.deal(steps, rand);
			const items = deck.map((step) => ({
				id: step,
				label: message(locale, `${config.labelPrefix}_${step}`),
				art: { key: `${config.prefix}.step.${step}` }
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, config.promptKey),
				// The page shows the start hint only when the expected step is the
				// level's real start step; otherwise it shows the "what next" hint.
				hint: message(
					locale,
					steps[0] === config.startStep ? config.firstHintKey : config.nextHintKey
				),
				scene: imageScene(id, spec, `${config.prefix}.step.${steps[0]}`),
				payload: sequencePayload(items, steps, 'order')
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Feelings names the emotion in the prompt and the child taps the matching
 * BunnyFace, exactly like the web. The faces stay art-only (label null) so the
 * answer word is never printed on the card; the accessible name is the
 * localized emotion. The web draws no prompt picture, so the scene has no asset.
 */
function buildFeelings(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getFeelingsLevel(level);
		if (!config) throw new Error(`feelings has no level ${level}`);
		const emotions = pickEmotions(config, rand);

		return emotions.map((emotion, roundIndex) => {
			const options = makeEmotionOptions(config, emotion, rand).map((value) => ({
				id: `emotion-${value}`,
				label: null,
				art: { key: `face.${value}` },
				accessibilityLabel: message(locale, `emotion_${value}`)
			}));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'feelings_prompt', {
					emotion: message(locale, `emotion_${emotion}`)
				}),
				// The feelings page reuses the shared hint1 key for its first hint.
				hint: message(locale, 'hint1'),
				scene: bareImageScene(id, spec),
				payload: choicePayload(options, `emotion-${emotion}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * The four BatchSceneArt choice games share one web shape: a shuffled scene
 * list with the two answer ids. Only the message keys and the scene namespace
 * differ. The scene key follows `BatchSceneArt`'s `game`/`scene` props, and the
 * two answers stay visible words (the web prints them on the buttons).
 */
const BATCH_GAMES = {
	'share-keep': {
		prefix: 'sharekeep',
		promptKey: 'sharekeep_prompt',
		hintKey: 'sharekeep_hint',
		labelKeys: { share: 'sharekeep_share', keep: 'sharekeep_keep' },
		getLevel: getShareKeepLevel,
		pickRounds: pickShareKeepRounds
	},
	'ask-grab': {
		prefix: 'askgrab',
		promptKey: 'askgrab_prompt',
		hintKey: 'askgrab_hint',
		labelKeys: { ask: 'askgrab_ask', grab: 'askgrab_grab' },
		getLevel: getAskGrabLevel,
		pickRounds: pickAskGrabRounds
	},
	'morning-evening': {
		prefix: 'morneve',
		promptKey: 'morneve_prompt',
		hintKey: 'morneve_hint',
		labelKeys: { morning: 'morneve_morning', evening: 'morneve_evening' },
		getLevel: getMorningEveningLevel,
		pickRounds: pickMorningEveningRounds
	},
	'clean-dirty': {
		prefix: 'cleandirty',
		promptKey: 'cleandirty_prompt',
		hintKey: 'cleandirty_hint',
		labelKeys: { clean: 'cleandirty_clean', dirty: 'cleandirty_dirty' },
		getLevel: getCleanDirtyLevel,
		pickRounds: pickCleanDirtyRounds
	}
};

function wordOption(id, label) {
	return { id, label, art: null, accessibilityLabel: label };
}

/** Picture answers show the art plus the visible word the web card prints. */
function pictureOption(prefix, value, artKey, label) {
	return {
		id: `${prefix}-${value}`,
		label,
		art: { key: artKey },
		accessibilityLabel: label
	};
}

/** The healthy-choice page maps `ice-cream` to the `healthy_icecream` key. */
function healthyLabelKey(food) {
	return `healthy_${food.replaceAll('-', '')}`;
}

function buildBatchChoice(locale, id, spec, config) {
	const levels = buildLevels(id, (level, rand) => {
		const levelConfig = config.getLevel(level);
		if (!levelConfig) throw new Error(`${id} has no level ${level}`);
		const rounds = config.pickRounds(levelConfig, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				wordOption(`${config.prefix}-${value}`, message(locale, config.labelKeys[value]))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, config.promptKey),
				hint: message(locale, config.hintKey),
				scene: imageScene(id, spec, `batch.${id}.${round.scene}`),
				payload: choicePayload(options, `${config.prefix}-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildWashHands(locale, id, spec) {
	return buildSequence(locale, id, spec, SEQUENCE_GAMES[id]);
}

function buildBrushTeeth(locale, id, spec) {
	return buildSequence(locale, id, spec, SEQUENCE_GAMES[id]);
}

function buildBath(locale, id, spec) {
	return buildSequence(locale, id, spec, SEQUENCE_GAMES[id]);
}

function buildShareKeep(locale, id, spec) {
	return buildBatchChoice(locale, id, spec, BATCH_GAMES[id]);
}

function buildAskGrab(locale, id, spec) {
	return buildBatchChoice(locale, id, spec, BATCH_GAMES[id]);
}

function buildMorningEvening(locale, id, spec) {
	return buildBatchChoice(locale, id, spec, BATCH_GAMES[id]);
}

function buildCleanDirty(locale, id, spec) {
	return buildBatchChoice(locale, id, spec, BATCH_GAMES[id]);
}

/**
 * Healthy choice pairs one healthy food with one treat. The web prints each
 * FoodArt card's word, so both the art key and the label ride on the option.
 * The page draws no prompt picture: the two cards are the whole round.
 */
function buildHealthyChoice(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getHealthyLevel(level);
		if (!config) throw new Error(`healthy-choice has no level ${level}`);
		const rounds = pickHealthyRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((food) =>
				pictureOption('healthy', food, `food.${food}`, message(locale, healthyLabelKey(food)))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'healthy_prompt'),
				hint: message(locale, 'healthy_hint'),
				scene: bareImageScene(id, spec),
				payload: choicePayload(options, `healthy-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Dress for weather shows one WeatherArt scene and the ClothesArt answer cards
 * (each with the word the web prints). The prompt names the weather.
 */
function buildDressWeather(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getDressLevel(level);
		if (!config) throw new Error(`dress-weather has no level ${level}`);
		const rounds = pickDressRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((clothes) =>
				pictureOption('dress', clothes, `clothes.${clothes}`, message(locale, `dress_${clothes}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'dress_prompt', {
					weather: message(locale, `weather_${round.weather}`)
				}),
				hint: message(locale, 'dress_hint'),
				scene: imageScene(id, spec, `weather.${round.weather}`),
				payload: choicePayload(options, `dress-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Day jobs shows one helper scene; the six jobs are word answers. */
function buildDayJobs(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getDayJobsLevel(level);
		if (!config) throw new Error(`day-jobs has no level ${level}`);
		const rounds = pickDayJobsRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((job) =>
				wordOption(`dayjobs-${job}`, message(locale, `dayjobs_${job}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'dayjobs_prompt'),
				hint: message(locale, 'dayjobs_hint'),
				scene: imageScene(id, spec, `dayjobs.${round.scene}`),
				payload: choicePayload(options, `dayjobs-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Recycle sort is the Daily sort game. Each web round shows one item and the
 * level's bins; the native payload keeps both (one item, every bucket, the
 * item's bin). The scene stays bare so the payload's item is the only
 * draggable, matching the Logic sort contract; the item art lives in `items`.
 */
function buildRecycleSort(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getRecycleLevel(level);
		if (!config) throw new Error(`recycle-sort has no level ${level}`);
		const rounds = pickRecycleRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const items = [{ id: round.item, label: null, art: { key: `recycle.item.${round.item}` } }];
			const buckets = round.options.map((bin) => ({
				id: bin,
				label: message(locale, `recycle_${bin}`),
				art: null
			}));
			const correctBucket = { [round.item]: round.answer };

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'recycle_prompt'),
				hint: message(locale, 'recycle_hint'),
				scene: bareImageScene(id, spec),
				payload: { kind: 'sort', payload: { items, buckets, correctBucket } }
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Hungry or thirsty shows one food/drink cue; the two answers are words. */
function buildHungryThirsty(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getHungryThirstyLevel(level);
		if (!config) throw new Error(`hungry-thirsty has no level ${level}`);
		const rounds = pickHungryThirstyRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				wordOption(`hunger-${value}`, message(locale, `hunger_${value}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'hunger_prompt'),
				hint: message(locale, 'hunger_hint'),
				scene: imageScene(id, spec, `hunger.${round.cue}`),
				payload: choicePayload(options, `hunger-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Safe or not shows one street scene; the two answers are words. */
function buildSafeChoice(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSafeChoiceLevel(level);
		if (!config) throw new Error(`safe-choice has no level ${level}`);
		const rounds = pickSafeChoiceRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				wordOption(`safe-${value}`, message(locale, `safe_${value}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'safe_prompt'),
				hint: message(locale, 'safe_hint'),
				scene: imageScene(id, spec, `safe.${round.scene}`),
				payload: choicePayload(options, `safe-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/** Stop or go shows one BatchSceneArt light/sign; the two answers are words. */
function buildStopGo(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getStopGoLevel(level);
		if (!config) throw new Error(`stop-go has no level ${level}`);
		const rounds = pickStopGoRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = round.options.map((value) =>
				wordOption(`stopgo-${value}`, message(locale, `stopgo_${value}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'stopgo_prompt'),
				hint: message(locale, 'stopgo_hint'),
				scene: imageScene(id, spec, `batch.stop-go.${round.scene}`),
				payload: choicePayload(options, `stopgo-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry, in manifest order. Adding a builder here automatically
 * adds the game to `DAILY_GAME_IDS`; the pack writer and the tests iterate it.
 */
const DAILY_BUILDERS = {
	'wash-hands': buildWashHands,
	'brush-teeth': buildBrushTeeth,
	bath: buildBath,
	feelings: buildFeelings,
	'healthy-choice': buildHealthyChoice,
	'dress-weather': buildDressWeather,
	'day-jobs': buildDayJobs,
	'recycle-sort': buildRecycleSort,
	'hungry-thirsty': buildHungryThirsty,
	'safe-choice': buildSafeChoice,
	'stop-go': buildStopGo,
	'share-keep': buildShareKeep,
	'ask-grab': buildAskGrab,
	'morning-evening': buildMorningEvening,
	'clean-dirty': buildCleanDirty
};

export const DAILY_GAME_IDS = Object.freeze(Object.keys(DAILY_BUILDERS));

/** No Daily game is pending: all 15 are implemented. */
export const PENDING_DAILY_GAME_IDS = Object.freeze([]);

export function buildDailyGame(locale, id) {
	const builder = DAILY_BUILDERS[id];
	if (!builder) throw new Error(`No Daily builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertDailySpec(id, spec);
	return builder(locale, id, spec);
}

/**
 * Build the Daily games for one locale. Callers get every registered game
 * unless they pass an explicit id list.
 */
export function buildDaily(locale, gameIds = DAILY_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	const ids = [...gameIds];
	if (ids.length === 0) throw new Error('buildDaily needs at least one game id');
	for (const id of ids) {
		if (!DAILY_BUILDERS[id]) throw new Error(`No Daily builder registered for '${id}'`);
	}
	return ids.map((id) => buildDailyGame(locale, id));
}
