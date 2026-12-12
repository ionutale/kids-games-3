import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { createRng } from '../round-utils.mjs';
import { buildDaily, DAILY_GAME_IDS, PENDING_DAILY_GAME_IDS } from './daily.mjs';
import {
	buildDailyPack,
	buildManifest,
	contentPath,
	dailyContentPath,
	lettersContentPath,
	logicContentPath,
	worldContentPath,
	writeDailyPack
} from '../content.mjs';
import { buildLetters } from './letters.mjs';
import { buildLogic } from './logic.mjs';
import { buildNumbers } from './numbers.mjs';
import { buildWorld } from './world.mjs';

import {
	WASH_ORDER,
	dealSteps as dealWashSteps,
	getWashLevel
} from '../../../src/lib/wash-hands.ts';
import { BRUSH_ORDER, dealBrushSteps, getBrushLevel } from '../../../src/lib/brush-teeth.ts';
import { BATH_ORDER, dealBathSteps, getBathLevel } from '../../../src/lib/bath.ts';
import {
	FEELINGS_ROUNDS_PER_LEVEL,
	getFeelingsLevel,
	makeEmotionOptions,
	pickEmotions
} from '../../../src/lib/feelings.ts';
import {
	SHARE_KEEP_ROUNDS,
	getShareKeepLevel,
	pickRounds as pickShareKeepRounds
} from '../../../src/lib/share-keep.ts';
import {
	ASK_GRAB_ROUNDS,
	getAskGrabLevel,
	pickRounds as pickAskGrabRounds
} from '../../../src/lib/ask-grab.ts';
import {
	MORNING_EVENING_ROUNDS,
	getMorningEveningLevel,
	pickRounds as pickMorningEveningRounds
} from '../../../src/lib/morning-evening.ts';
import {
	CLEAN_DIRTY_ROUNDS,
	getCleanDirtyLevel,
	pickRounds as pickCleanDirtyRounds
} from '../../../src/lib/clean-dirty.ts';
import {
	HEALTHY_ROUNDS,
	getHealthyLevel,
	pickRounds as pickHealthyRounds
} from '../../../src/lib/healthy-choice.ts';
import {
	DRESS_ROUNDS,
	getDressLevel,
	pickRounds as pickDressRounds
} from '../../../src/lib/dress-weather.ts';
import {
	DAY_JOBS_ROUNDS,
	getDayJobsLevel,
	pickRounds as pickDayJobsRounds
} from '../../../src/lib/day-jobs.ts';
import {
	ITEM_BIN,
	RECYCLE_ROUNDS,
	getRecycleLevel,
	pickRounds as pickRecycleRounds
} from '../../../src/lib/recycle-sort.ts';
import {
	HUNGRY_THIRSTY_ROUNDS,
	getHungryThirstyLevel,
	pickRounds as pickHungryThirstyRounds
} from '../../../src/lib/hungry-thirsty.ts';
import {
	SAFE_CHOICE_ROUNDS,
	getSafeChoiceLevel,
	pickRounds as pickSafeChoiceRounds
} from '../../../src/lib/safe-choice.ts';
import {
	STOP_GO_ROUNDS,
	getStopGoLevel,
	pickRounds as pickStopGoRounds
} from '../../../src/lib/stop-go.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// Daily A: the eight games this dispatch implements, in manifest order.
const DAILY_A_IDS = [
	'wash-hands',
	'brush-teeth',
	'bath',
	'feelings',
	'share-keep',
	'ask-grab',
	'morning-evening',
	'clean-dirty'
];

// Daily B: the seven games the next dispatch appends, in manifest order.
const DAILY_B_IDS = [
	'healthy-choice',
	'dress-weather',
	'day-jobs',
	'recycle-sort',
	'hungry-thirsty',
	'safe-choice',
	'stop-go'
];

const MANIFEST_DAILY_IDS = Object.entries(GAME_SPECS)
	.filter(([, spec]) => spec.area === 'daily')
	.map(([id]) => id);

/** The three hygiene games share one web shape and differ in art/messages. */
const SEQUENCE_GAMES = {
	'wash-hands': {
		prefix: 'wash',
		labelPrefix: 'step',
		promptKey: 'wash_prompt',
		firstHintKey: 'wash_hint_first',
		nextHintKey: 'wash_hint_next',
		getLevel: getWashLevel,
		deal: dealWashSteps,
		order: WASH_ORDER
	},
	'brush-teeth': {
		prefix: 'brush',
		labelPrefix: 'tooth',
		promptKey: 'brush_prompt',
		firstHintKey: 'brush_hint_first',
		nextHintKey: 'brush_hint_next',
		getLevel: getBrushLevel,
		deal: dealBrushSteps,
		order: BRUSH_ORDER
	},
	bath: {
		prefix: 'bath',
		labelPrefix: 'bath',
		promptKey: 'bath_prompt',
		firstHintKey: 'bath_hint_first',
		nextHintKey: 'bath_hint_next',
		getLevel: getBathLevel,
		deal: dealBathSteps,
		order: BATH_ORDER
	}
};

/**
 * The pages show the start hint only when the expected step is the level's real
 * start step: brush gates on `expected === 'wet'` and bath on
 * `expected === 'water'`; wash always starts at the beginning. Brush levels 1,
 * 3 and 6 start with paste instead.
 */
const PAGE_START_STEP = { 'wash-hands': 'wet', 'brush-teeth': 'wet', bath: 'water' };
const BRUSH_PASTE_LEVELS = new Set([1, 3, 6]);

/** The four BatchSceneArt choice games: one scene picture, two word answers. */
const BATCH_GAMES = {
	'share-keep': {
		prefix: 'sharekeep',
		promptKey: 'sharekeep_prompt',
		hintKey: 'sharekeep_hint',
		rounds: SHARE_KEEP_ROUNDS,
		labelKeys: { share: 'sharekeep_share', keep: 'sharekeep_keep' },
		getLevel: getShareKeepLevel,
		pickRounds: pickShareKeepRounds
	},
	'ask-grab': {
		prefix: 'askgrab',
		promptKey: 'askgrab_prompt',
		hintKey: 'askgrab_hint',
		rounds: ASK_GRAB_ROUNDS,
		labelKeys: { ask: 'askgrab_ask', grab: 'askgrab_grab' },
		getLevel: getAskGrabLevel,
		pickRounds: pickAskGrabRounds
	},
	'morning-evening': {
		prefix: 'morneve',
		promptKey: 'morneve_prompt',
		hintKey: 'morneve_hint',
		rounds: MORNING_EVENING_ROUNDS,
		labelKeys: { morning: 'morneve_morning', evening: 'morneve_evening' },
		getLevel: getMorningEveningLevel,
		pickRounds: pickMorningEveningRounds
	},
	'clean-dirty': {
		prefix: 'cleandirty',
		promptKey: 'cleandirty_prompt',
		hintKey: 'cleandirty_hint',
		rounds: CLEAN_DIRTY_ROUNDS,
		labelKeys: { clean: 'cleandirty_clean', dirty: 'cleandirty_dirty' },
		getLevel: getCleanDirtyLevel,
		pickRounds: pickCleanDirtyRounds
	}
};

const ART_COMPONENTS = {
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
};

const IMAGE_KEY_PATTERNS = {
	'dress-weather': /^weather\.(sunny|rainy|snowy|cloudy)$/,
	'day-jobs': /^dayjobs\.(bandage|book|fire|kitchen|crops|bricks)$/,
	'hungry-thirsty': /^hunger\.(apple|bread|cookie|water|juice|milk)$/,
	'safe-choice': /^safe\.(crosswalk|helmet|hand-adult|mid-street|no-helmet|alone-road)$/,
	'stop-go': /^batch\.stop-go\.(red-light|hand-stop|closed-gate|green-light|walk|open-gate)$/,
	'share-keep':
		/^batch\.share-keep\.(two-kids-toy|split-snack|pass-ball|hug-teddy|own-cup|private-box)$/,
	'ask-grab': /^batch\.ask-grab\.(raise-hand|please-cup|wait-turn|snatch|push-in|take-without)$/,
	'morning-evening':
		/^batch\.morning-evening\.(sunrise|breakfast|brush-am|sunset|pajamas|bedtime)$/,
	'clean-dirty':
		/^batch\.clean-dirty\.(clean-plate|clean-shirt|soap|messy-plate|muddy-shoes|stain)$/
};

/**
 * The web draws no prompt picture for these games: feelings names the emotion,
 * healthy-choice shows two food cards, and recycle-sort's item is a payload
 * draggable. Their scene is a bare `image` with no asset key instead of an
 * invented or duplicated picture.
 */
const BARE_IMAGE_GAMES = new Set(['feelings', 'healthy-choice', 'recycle-sort']);

const FREE_DAILY_IDS = new Set(['feelings', 'wash-hands', 'share-keep']);

function readMessages(locale) {
	return JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
}

function assertNonEmpty(value, label) {
	assert.equal(typeof value, 'string', `${label} must be a string`);
	assert.ok(value.trim().length > 0, `${label} must not be empty`);
}

/** The healthy-choice page maps `ice-cream` to the `healthy_icecream` key. */
function healthyLabelKey(food) {
	return `healthy_${food.replaceAll('-', '')}`;
}

function assertOption(option, roundID) {
	assertNonEmpty(option.id, `${roundID}: option id`);
	assert.ok(
		(typeof option.label === 'string' && option.label.trim().length > 0) || option.art,
		`${roundID}: option '${option.id}' needs a label or art`
	);
	if (option.art) assertNonEmpty(option.art.key, `${roundID}: option '${option.id}' art key`);
	if (option.accessibilityLabel !== undefined) {
		assertNonEmpty(
			option.accessibilityLabel,
			`${roundID}: option '${option.id}' accessibilityLabel`
		);
	}
}

function assertChoiceRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'choice', `${round.id}: payload kind`);

	const ids = payload.options.map((option) => option.id);
	assert.ok(
		payload.options.length >= 2 && payload.options.length <= 5,
		`${round.id}: expected 2 to 5 options, got ${payload.options.length}`
	);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: option ids must be unique`);
	assert.equal(
		ids.filter((id) => id === payload.correctOptionID).length,
		1,
		`${round.id}: exactly one option must match '${payload.correctOptionID}'`
	);
	for (const option of payload.options) assertOption(option, round.id);
}

function assertImageScene(round) {
	assert.equal(round.scene.layout, 'image', `${round.id}: image scene`);
	assertNonEmpty(round.scene.assetKey, `${round.id}: image scene assetKey`);
	assert.deepEqual(round.scene.items, [], `${round.id}: the image is the whole scene`);
}

function assertSequenceRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'sequence', `${round.id}: payload kind`);
	assert.equal(payload.mode, 'order', `${round.id}: sequence mode`);

	const ids = payload.items.map((item) => item.id);
	assert.equal(new Set(ids).size, ids.length, `${round.id}: sequence item ids must be unique`);
	for (const item of payload.items) {
		assertNonEmpty(item.id, `${round.id}: sequence item id`);
		assertNonEmpty(item.label, `${round.id}: sequence item label`);
		assertNonEmpty(item.art?.key ?? '', `${round.id}: sequence item '${item.id}' art key`);
	}

	assert.ok(payload.correctOrder.length > 0, `${round.id}: correct order`);
	assert.deepEqual(
		[...payload.correctOrder].sort(),
		[...ids].sort(),
		`${round.id}: correctOrder must be a permutation of every item`
	);
	assert.equal(
		new Set(payload.correctOrder).size,
		payload.correctOrder.length,
		`${round.id}: correctOrder must be unique`
	);
}

function assertGameStructure(game, messages) {
	const spec = GAME_SPECS[game.id];
	assert.ok(spec, `${game.id} is in the manifest`);
	assert.equal(game.area, 'daily', `${game.id}: area`);
	assert.equal(game.kind, spec.kind, `${game.id}: kind`);
	assert.equal(game.isFree, spec.isFree, `${game.id}: isFree`);
	assert.equal(game.title, messages[spec.nameKey], `${game.id}: localized title`);
	assert.equal(game.levels.length, 10, `${game.id}: level count`);
	assert.equal(spec.sceneLayout, 'image', `${game.id}: manifest layout`);
	assert.equal(spec.artComponent, ART_COMPONENTS[game.id], `${game.id}: manifest art component`);

	const roundIDs = new Set();
	for (const [index, level] of game.levels.entries()) {
		assert.equal(level.level, index + 1, `${game.id}: level ${index + 1} number`);

		if (SEQUENCE_GAMES[game.id]) {
			assertSequenceGameLevel(game, level, messages);
		} else if (game.id === 'feelings') {
			assertFeelingsLevel(level, messages);
		} else if (game.id === 'healthy-choice') {
			assertHealthyLevel(level, messages);
		} else if (game.id === 'dress-weather') {
			assertDressLevel(level, messages);
		} else if (game.id === 'day-jobs') {
			assertDayJobsLevel(level, messages);
		} else if (game.id === 'recycle-sort') {
			assertRecycleLevel(level, messages);
		} else if (game.id === 'hungry-thirsty') {
			assertHungryThirstyLevel(level, messages);
		} else if (game.id === 'safe-choice') {
			assertSafeChoiceLevel(level, messages);
		} else if (game.id === 'stop-go') {
			assertStopGoLevel(level, messages);
		} else {
			assertBatchGameLevel(game, level, messages);
		}

		for (const round of level.rounds) {
			assertNonEmpty(round.id, `${game.id}: round id`);
			assert.ok(!roundIDs.has(round.id), `${game.id}: duplicate round id '${round.id}'`);
			roundIDs.add(round.id);
			assertNonEmpty(round.prompt, `${round.id}: prompt`);
			assertNonEmpty(round.voiceKey, `${round.id}: voiceKey`);
			assert.equal(round.voiceKey, `${round.id}-prompt`, `${round.id}: prompt voice key`);
			assert.ok(round.hint, `${round.id}: hint`);
			assertNonEmpty(round.hint.text, `${round.id}: hint text`);
			assert.equal(round.hint.voiceKey, `${round.id}-hint`, `${round.id}: hint voice key`);
			if (BARE_IMAGE_GAMES.has(game.id)) {
				// The web draws no picture prompt; a bare image scene is the faithful shape.
				assert.equal(round.scene.layout, 'image', `${round.id}: image scene`);
				assert.equal(round.scene.assetKey, null, `${round.id}: no invented scene asset`);
				assert.deepEqual(round.scene.items, [], `${round.id}: no scene items`);
			} else {
				assertImageScene(round);
				assert.match(
					round.scene.assetKey,
					SEQUENCE_GAMES[game.id]
						? new RegExp(`^${SEQUENCE_GAMES[game.id].prefix}\\.step\\.`)
						: IMAGE_KEY_PATTERNS[game.id],
					`${round.id}: image assetKey`
				);
			}
			assert.equal(
				round.payload.kind,
				spec.kind,
				`${round.id}: payload kind matches the manifest kind`
			);
		}
	}
}

function assertSequenceGameLevel(game, level, messages) {
	const config = SEQUENCE_GAMES[game.id];
	const levelConfig = config.getLevel(level.level);
	assert.ok(levelConfig, `${game.id} has no level ${level.level} config`);

	const rand = createRng(`${game.id}:${level.level}`);
	const steps = [...levelConfig.steps];
	// The web deals one sequence for the whole level; the level's step set and
	// real order come straight from the web module.
	assert.equal(level.rounds.length, 1, `${game.id} level ${level.level}: one sequence round`);
	assert.deepEqual(
		steps,
		config.order.filter((step) => steps.includes(step)),
		`${game.id} level ${level.level}: web real order`
	);

	for (const round of level.rounds) {
		const deck = config.deal(steps, rand);
		assertSequenceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages[config.promptKey], `${round.id}: web prompt`);
		// The pages gate the start hint on the expected step (brush: `expected ===
		// 'wet'`, bath: `expected === 'water'`; wash always starts on `wet`).
		assert.equal(
			round.hint.text,
			messages[steps[0] === PAGE_START_STEP[game.id] ? config.firstHintKey : config.nextHintKey],
			`${round.id}: web hint`
		);
		assert.equal(
			round.scene.assetKey,
			`${config.prefix}.step.${steps[0]}`,
			`${round.id}: the scene shows the level's first step`
		);

		assert.deepEqual(
			payload.items.map((item) => item.id),
			deck,
			`${round.id}: the web deals the steps in this order`
		);
		assert.deepEqual(payload.correctOrder, steps, `${round.id}: the web's real order`);
		for (const item of payload.items) {
			assert.equal(
				item.label,
				messages[`${config.labelPrefix}_${item.id}`],
				`${round.id}: localized step label`
			);
			assert.equal(item.art.key, `${config.prefix}.step.${item.id}`, `${round.id}: step art key`);
		}
	}
}

function assertFeelingsLevel(level, messages) {
	const config = getFeelingsLevel(level.level);
	assert.ok(config, `feelings has no level ${level.level} config`);
	assert.equal(
		level.rounds.length,
		FEELINGS_ROUNDS_PER_LEVEL,
		`feelings level ${level.level}: rounds`
	);

	const rand = createRng(`feelings:${level.level}`);
	const emotions = pickEmotions(config, rand);
	assert.equal(new Set(emotions).size, emotions.length, 'feelings: three different emotions');
	for (const emotion of emotions) {
		assert.ok(config.emotions.includes(emotion), `feelings: '${emotion}' is in the level config`);
	}

	for (const [roundIndex, round] of level.rounds.entries()) {
		const emotion = emotions[roundIndex];
		const expectedOptions = makeEmotionOptions(config, emotion, rand);
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(
			round.prompt,
			messages.feelings_prompt.replace('{emotion}', messages[`emotion_${emotion}`]),
			`${round.id}: the web prompt names the emotion`
		);
		assert.equal(round.hint.text, messages.hint1, `${round.id}: the feelings page's hint`);
		assert.equal(round.scene.assetKey, null, `${round.id}: no feelings scene asset`);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			expectedOptions.map((option) => `emotion-${option}`),
			`${round.id}: the web emotion options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const expected = expectedOptions[optionIndex];
			assert.equal(option.label, null, `${round.id}: the face cards show no word`);
			assert.equal(option.art.key, `face.${expected}`, `${round.id}: BunnyFace art`);
			assert.equal(
				option.accessibilityLabel,
				messages[`emotion_${expected}`],
				`${round.id}: accessible emotion name`
			);
		}
		assert.equal(payload.correctOptionID, `emotion-${emotion}`, `${round.id}: the web answer`);
	}
}

function assertHealthyLevel(level, messages) {
	const config = getHealthyLevel(level.level);
	assert.ok(config, `healthy-choice has no level ${level.level} config`);
	const webRounds = pickHealthyRounds(config, createRng(`healthy-choice:${level.level}`));

	assert.equal(level.rounds.length, HEALTHY_ROUNDS, `healthy-choice level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages.healthy_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.healthy_hint, `${round.id}: web hint`);
		// The web draws no prompt picture; the two FoodArt cards are the answers.
		assert.equal(round.scene.assetKey, null, `${round.id}: no invented healthy-choice asset`);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((food) => `healthy-${food}`),
			`${round.id}: the web food options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const food = webRound.options[optionIndex];
			const label = messages[healthyLabelKey(food)];
			assert.equal(option.label, label, `${round.id}: localized food label`);
			assert.equal(option.art.key, `food.${food}`, `${round.id}: FoodArt key`);
			assert.equal(option.accessibilityLabel, label, `${round.id}: accessible food name`);
		}
		assert.equal(
			payload.correctOptionID,
			`healthy-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

function assertDressLevel(level, messages) {
	const config = getDressLevel(level.level);
	assert.ok(config, `dress-weather has no level ${level.level} config`);
	const webRounds = pickDressRounds(config, createRng(`dress-weather:${level.level}`));

	assert.equal(level.rounds.length, DRESS_ROUNDS, `dress-weather level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(
			round.prompt,
			messages.dress_prompt.replace('{weather}', messages[`weather_${webRound.weather}`]),
			`${round.id}: the web prompt names the weather`
		);
		assert.equal(round.hint.text, messages.dress_hint, `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`weather.${webRound.weather}`,
			`${round.id}: the WeatherArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((clothes) => `dress-${clothes}`),
			`${round.id}: the web clothes options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const clothes = webRound.options[optionIndex];
			const label = messages[`dress_${clothes}`];
			assert.equal(option.label, label, `${round.id}: localized clothes label`);
			assert.equal(option.art.key, `clothes.${clothes}`, `${round.id}: ClothesArt key`);
			assert.equal(option.accessibilityLabel, label, `${round.id}: accessible clothes name`);
		}
		assert.equal(
			payload.correctOptionID,
			`dress-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

function assertDayJobsLevel(level, messages) {
	const config = getDayJobsLevel(level.level);
	assert.ok(config, `day-jobs has no level ${level.level} config`);
	const webRounds = pickDayJobsRounds(config, createRng(`day-jobs:${level.level}`));

	assert.equal(level.rounds.length, DAY_JOBS_ROUNDS, `day-jobs level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages.dayjobs_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.dayjobs_hint, `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`dayjobs.${webRound.scene}`,
			`${round.id}: the DayJobsArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((job) => `dayjobs-${job}`),
			`${round.id}: the web job options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const job = webRound.options[optionIndex];
			assert.equal(option.art, null, `${round.id}: the answers are words`);
			assert.equal(option.label, messages[`dayjobs_${job}`], `${round.id}: localized job label`);
		}
		assert.equal(
			payload.correctOptionID,
			`dayjobs-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

function assertRecycleLevel(level, messages) {
	const config = getRecycleLevel(level.level);
	assert.ok(config, `recycle-sort has no level ${level.level} config`);
	const webRounds = pickRecycleRounds(config, createRng(`recycle-sort:${level.level}`));

	assert.equal(level.rounds.length, RECYCLE_ROUNDS, `recycle-sort level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		const payload = round.payload.payload;
		assert.equal(round.payload.kind, 'sort', `${round.id}: payload kind`);
		assert.equal(round.prompt, messages.recycle_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.recycle_hint, `${round.id}: web hint`);
		// The item is a payload draggable, never a whole-scene picture.
		assert.equal(round.scene.assetKey, null, `${round.id}: no duplicated scene item`);
		assert.deepEqual(round.scene.items, [], `${round.id}: the item lives in the payload`);

		// The web shows one item and the level's bins; every item maps to a bin.
		assert.equal(payload.items.length, 1, `${round.id}: one item per web round`);
		assert.deepEqual(
			payload.items.map((item) => item.id),
			[webRound.item],
			`${round.id}: the web item`
		);
		assert.equal(
			payload.items[0].art.key,
			`recycle.item.${webRound.item}`,
			`${round.id}: RecycleArt item key`
		);
		assert.deepEqual(
			payload.buckets.map((bucket) => bucket.id),
			webRound.options,
			`${round.id}: the web bin options and order`
		);
		// Every bucket in the level is present, not just the answer's bucket.
		assert.deepEqual(
			[...new Set(payload.buckets.map((bucket) => bucket.id))].sort(),
			[...config.bins].sort(),
			`${round.id}: every level bucket is offered`
		);
		for (const bucket of payload.buckets) {
			assert.equal(bucket.art, null, `${round.id}: bins are words`);
			assert.equal(bucket.label, messages[`recycle_${bucket.id}`], `${round.id}: bin label`);
		}

		assert.deepEqual(
			Object.keys(payload.correctBucket),
			[webRound.item],
			`${round.id}: the mapping covers the item`
		);
		assert.equal(payload.correctBucket[webRound.item], webRound.answer, `${round.id}: the web bin`);
		assert.ok(
			payload.buckets.some((bucket) => bucket.id === webRound.answer),
			`${round.id}: the answer bucket is offered`
		);
	}
}

function assertHungryThirstyLevel(level, messages) {
	const config = getHungryThirstyLevel(level.level);
	assert.ok(config, `hungry-thirsty has no level ${level.level} config`);
	const webRounds = pickHungryThirstyRounds(config, createRng(`hungry-thirsty:${level.level}`));

	assert.equal(
		level.rounds.length,
		HUNGRY_THIRSTY_ROUNDS,
		`hungry-thirsty level ${level.level}: rounds`
	);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages.hunger_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.hunger_hint, `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`hunger.${webRound.cue}`,
			`${round.id}: the HungryThirstyArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((value) => `hunger-${value}`),
			`${round.id}: the web options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const value = webRound.options[optionIndex];
			assert.equal(option.art, null, `${round.id}: the answers are words`);
			assert.equal(option.label, messages[`hunger_${value}`], `${round.id}: answer label`);
		}
		assert.equal(
			payload.correctOptionID,
			`hunger-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

function assertSafeChoiceLevel(level, messages) {
	const config = getSafeChoiceLevel(level.level);
	assert.ok(config, `safe-choice has no level ${level.level} config`);
	const webRounds = pickSafeChoiceRounds(config, createRng(`safe-choice:${level.level}`));

	assert.equal(level.rounds.length, SAFE_CHOICE_ROUNDS, `safe-choice level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages.safe_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.safe_hint, `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`safe.${webRound.scene}`,
			`${round.id}: the SafeChoiceArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((value) => `safe-${value}`),
			`${round.id}: the web options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const value = webRound.options[optionIndex];
			assert.equal(option.art, null, `${round.id}: the answers are words`);
			assert.equal(option.label, messages[`safe_${value}`], `${round.id}: answer label`);
		}
		assert.equal(payload.correctOptionID, `safe-${webRound.answer}`, `${round.id}: the web answer`);
	}
}

function assertStopGoLevel(level, messages) {
	const config = getStopGoLevel(level.level);
	assert.ok(config, `stop-go has no level ${level.level} config`);
	const webRounds = pickStopGoRounds(config, createRng(`stop-go:${level.level}`));

	assert.equal(level.rounds.length, STOP_GO_ROUNDS, `stop-go level ${level.level}: rounds`);
	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages.stopgo_prompt, `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages.stopgo_hint, `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`batch.stop-go.${webRound.scene}`,
			`${round.id}: the BatchSceneArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((value) => `stopgo-${value}`),
			`${round.id}: the web options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const value = webRound.options[optionIndex];
			assert.equal(option.art, null, `${round.id}: the answers are words`);
			assert.equal(option.label, messages[`stopgo_${value}`], `${round.id}: answer label`);
		}
		assert.equal(
			payload.correctOptionID,
			`stopgo-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

function assertBatchGameLevel(game, level, messages) {
	const config = BATCH_GAMES[game.id];
	const levelConfig = config.getLevel(level.level);
	assert.ok(levelConfig, `${game.id} has no level ${level.level} config`);

	const webRounds = config.pickRounds(levelConfig, createRng(`${game.id}:${level.level}`));
	assert.equal(level.rounds.length, config.rounds, `${game.id} level ${level.level}: web rounds`);
	assert.equal(webRounds.length, config.rounds, `${game.id}: web module round count`);

	for (const [roundIndex, round] of level.rounds.entries()) {
		const webRound = webRounds[roundIndex];
		assertChoiceRound(round);

		const payload = round.payload.payload;
		assert.equal(round.prompt, messages[config.promptKey], `${round.id}: web prompt`);
		assert.equal(round.hint.text, messages[config.hintKey], `${round.id}: web hint`);
		assert.equal(
			round.scene.assetKey,
			`batch.${game.id}.${webRound.scene}`,
			`${round.id}: the web BatchSceneArt scene`
		);

		assert.deepEqual(
			payload.options.map((option) => option.id),
			webRound.options.map((option) => `${config.prefix}-${option}`),
			`${round.id}: the web options and order`
		);
		for (const [optionIndex, option] of payload.options.entries()) {
			const value = webRound.options[optionIndex];
			assert.equal(option.art, null, `${round.id}: the answers are words`);
			assert.equal(
				option.label,
				messages[config.labelKeys[value]],
				`${round.id}: localized answer word`
			);
			assert.equal(
				option.accessibilityLabel,
				messages[config.labelKeys[value]],
				`${round.id}: accessible answer word`
			);
		}
		assert.equal(
			payload.correctOptionID,
			`${config.prefix}-${webRound.answer}`,
			`${round.id}: the web answer`
		);
	}
}

test('the Daily registry covers all fifteen Daily games in manifest order', () => {
	assert.equal(DAILY_GAME_IDS.length, 15);
	assert.deepEqual(DAILY_GAME_IDS, MANIFEST_DAILY_IDS, 'every Daily game follows manifest order');
	assert.deepEqual(
		DAILY_GAME_IDS.filter((id) => DAILY_A_IDS.includes(id)),
		DAILY_A_IDS,
		'Daily A is a manifest-order subset'
	);
	assert.deepEqual(
		DAILY_GAME_IDS.filter((id) => DAILY_B_IDS.includes(id)),
		DAILY_B_IDS,
		'Daily B is a manifest-order subset'
	);
	assert.deepEqual(
		[...DAILY_GAME_IDS].sort(),
		[...DAILY_A_IDS, ...DAILY_B_IDS].sort(),
		'Daily A and B are exactly the 15 manifest Daily games'
	);

	assert.equal(PENDING_DAILY_GAME_IDS.length, 0, 'no Daily game is still pending');
});

test('an unsupported Daily scene layout fails loudly', () => {
	const spec = GAME_SPECS['wash-hands'];
	const original = spec.sceneLayout;
	spec.sceneLayout = 'word';
	try {
		assert.throws(
			() => buildDaily('en', ['wash-hands']),
			/Daily supports/,
			'unknown layout must throw'
		);
	} finally {
		spec.sceneLayout = original;
	}
});

test('a Daily game whose manifest art component is unknown fails loudly', () => {
	const spec = GAME_SPECS.bath;
	const original = spec.artComponent;
	spec.artComponent = 'WrongArt';
	try {
		assert.throws(() => buildDaily('en', ['bath']), /art component/, 'unknown art must throw');
	} finally {
		spec.artComponent = original;
	}
});

test('buildDaily rejects unknown ids, empty lists and unsupported locales', () => {
	assert.throws(() => buildDaily('en', []), /at least one game id/);
	assert.throws(() => buildDaily('en', ['not-a-game']), /No Daily builder registered/);
	assert.throws(() => buildDaily('xx'), /Unsupported locale/);
});

for (const locale of LOCALES) {
	test(`Daily A ${locale}: 8 games, 10 levels, web rounds`, () => {
		const messages = readMessages(locale);
		const games = buildDaily(locale, DAILY_A_IDS);

		assert.deepEqual(
			games.map((game) => game.id),
			DAILY_A_IDS,
			`${locale}: game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { sequence: 3, choice: 5 }, `${locale}: 3 sequence, 5 choice`);

		for (const game of games) assertGameStructure(game, messages);
	});

	test(`Daily B ${locale}: 7 games, 10 levels, web rounds`, () => {
		const messages = readMessages(locale);
		const games = buildDaily(locale, DAILY_B_IDS);

		assert.deepEqual(
			games.map((game) => game.id),
			DAILY_B_IDS,
			`${locale}: game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { choice: 6, sort: 1 }, `${locale}: 6 choice, 1 sort`);

		for (const game of games) assertGameStructure(game, messages);
	});

	test(`Daily ${locale}: all fifteen games, kinds and every round payload`, () => {
		const messages = readMessages(locale);
		const games = buildDaily(locale);

		assert.equal(games.length, 15, `${locale}: 15-game payload`);
		assert.deepEqual(
			games.map((game) => game.id),
			MANIFEST_DAILY_IDS,
			`${locale}: manifest order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { sequence: 3, choice: 11, sort: 1 }, `${locale}: game kinds`);

		for (const game of games) {
			assert.equal(game.kind, GAME_SPECS[game.id].kind, `${game.id}: kind after building`);
			assertGameStructure(game, messages);
		}
	});
}

test('feelings is the only three-face choice game; batch games keep the web word options', () => {
	const [feelings] = buildDaily('en', ['feelings']);
	for (const level of feelings.levels) {
		for (const round of level.rounds) {
			assert.equal(round.payload.payload.options.length, 3, `${round.id}: three faces`);
			for (const option of round.payload.payload.options) {
				assert.match(option.art.key, /^face\.(happy|sad|angry|scared|surprised|tired)$/);
				assert.equal(option.label, null, `${round.id}: no spoiling word`);
			}
		}
	}

	for (const id of Object.keys(BATCH_GAMES)) {
		const [game] = buildDaily('en', [id]);
		for (const level of game.levels) {
			for (const round of level.rounds) {
				assert.equal(round.payload.payload.options.length, 2, `${round.id}: two words`);
				for (const option of round.payload.payload.options) {
					assert.equal(option.art, null, `${round.id}: text answers only`);
				}
			}
		}
	}
});

test('healthy-choice keeps two food cards and no scene; dress-weather draws the weather', () => {
	const messages = readMessages('en');

	const [healthy] = buildDaily('en', ['healthy-choice']);
	for (const level of healthy.levels) {
		const config = getHealthyLevel(level.level);
		const webRounds = pickHealthyRounds(config, createRng(`healthy-choice:${level.level}`));
		for (const [roundIndex, round] of level.rounds.entries()) {
			assert.equal(round.scene.assetKey, null, `${round.id}: no invented scene asset`);
			assert.equal(round.payload.payload.options.length, 2, `${round.id}: two foods`);
			for (const option of round.payload.payload.options) {
				assert.ok(option.art, `${round.id}: the food cards are pictures`);
				assert.ok(option.label, `${round.id}: the food cards print their word`);
			}
			const correct = webRounds[roundIndex].answer;
			assert.equal(
				round.payload.payload.options.find(
					(option) => option.id === round.payload.payload.correctOptionID
				).art.key,
				`food.${correct}`,
				`${round.id}: the healthy food is the answer`
			);
		}
	}

	const [dress] = buildDaily('en', ['dress-weather']);
	for (const level of dress.levels) {
		for (const round of level.rounds) {
			assert.equal(GAME_SPECS['dress-weather'].sceneLayout, 'image', 'dress-weather layout');
			assert.match(round.scene.assetKey, /^weather\./, `${round.id}: the weather scene`);
			for (const option of round.payload.payload.options) {
				assert.match(option.art.key, /^clothes\./, `${round.id}: ClothesArt option`);
				assert.ok(option.label, `${round.id}: the clothes card prints its word`);
				assert.ok(option.accessibilityLabel, `${round.id}: accessible clothes name`);
			}
		}
	}
	assert.ok(messages.weather_sunny, 'the weather labels stay the shared World words');
});

test('every Daily choice round offers 2 to 5 unique options with exactly one correct', () => {
	let choiceRounds = 0;
	for (const game of buildDaily('en')) {
		if (game.kind !== 'choice') continue;
		for (const level of game.levels) {
			for (const round of level.rounds) {
				assertChoiceRound(round);
				choiceRounds += 1;
			}
		}
	}
	assert.equal(choiceRounds, 330, '11 choice games x 10 levels x 3 rounds');
});

test('recycle-sort maps every item into the web bins and offers the whole level bin set', () => {
	const [game] = buildDaily('en', ['recycle-sort']);
	for (const level of game.levels) {
		const config = getRecycleLevel(level.level);
		const webRounds = pickRecycleRounds(config, createRng(`recycle-sort:${level.level}`));
		assert.equal(level.rounds.length, 3, `recycle-sort level ${level.level}: three web rounds`);

		for (const [roundIndex, round] of level.rounds.entries()) {
			const webRound = webRounds[roundIndex];
			const payload = round.payload.payload;
			assert.ok(ITEM_BIN[webRound.item], 'the item has a web bin');
			assert.equal(round.scene.assetKey, null, `${round.id}: payload-only item`);
			assert.deepEqual(round.scene.items, [], `${round.id}: bare sort scene`);
			assert.deepEqual(Object.keys(payload.correctBucket), [webRound.item], `${round.id}: mapping`);
			assert.equal(payload.correctBucket[webRound.item], webRound.answer, `${round.id}: web bin`);
			assert.deepEqual(
				[...new Set(payload.buckets.map((bucket) => bucket.id))].sort(),
				[...config.bins].sort(),
				`${round.id}: every level bucket is offered`
			);
			assert.equal(
				new Set(payload.buckets.map((bucket) => bucket.id)).size,
				payload.buckets.length,
				`${round.id}: bucket ids are unique`
			);
			assert.ok(
				payload.buckets.some((bucket) => bucket.id === webRound.answer),
				`${round.id}: the answer bucket is offered`
			);
		}
	}
});

test('hygiene levels play the web single sequence and page hint rule', () => {
	const messages = readMessages('en');
	for (const [id, config] of Object.entries(SEQUENCE_GAMES)) {
		const [game] = buildDaily('en', [id]);
		for (const level of game.levels) {
			const steps = config.getLevel(level.level).steps;
			assert.equal(
				level.rounds.length,
				1,
				`${id} level ${level.level}: the web deals one sequence`
			);

			if (id === 'brush-teeth') {
				assert.equal(
					steps[0] === 'paste',
					BRUSH_PASTE_LEVELS.has(level.level),
					`${id} level ${level.level}: paste means the non-start hint`
				);
			}
			const wantsStartHint =
				id === 'brush-teeth'
					? !BRUSH_PASTE_LEVELS.has(level.level)
					: steps[0] === PAGE_START_STEP[id];

			assert.equal(
				level.rounds[0].hint.text,
				messages[wantsStartHint ? config.firstHintKey : config.nextHintKey],
				`${id} level ${level.level}: the page's hint rule`
			);
		}
	}
});

for (const locale of LOCALES) {
	test(`Daily output is deterministic per locale (${locale})`, () => {
		assert.equal(
			JSON.stringify(buildDaily(locale)),
			JSON.stringify(buildDaily(locale)),
			`${locale}: two builds must be identical`
		);
	});
}

test('the four locales share one round structure', () => {
	const skeletonPayload = (round) => {
		if (round.payload.kind === 'choice') {
			return {
				kind: 'choice',
				ids: round.payload.payload.options.map((option) => option.id),
				art: round.payload.payload.options.map((option) => option.art?.key ?? null),
				correct: round.payload.payload.correctOptionID
			};
		}
		if (round.payload.kind === 'sort') {
			return {
				kind: 'sort',
				ids: round.payload.payload.items.map((item) => item.id),
				art: round.payload.payload.items.map((item) => item.art?.key ?? null),
				buckets: round.payload.payload.buckets.map((bucket) => bucket.id),
				correct: round.payload.payload.correctBucket
			};
		}
		return {
			kind: 'sequence',
			ids: round.payload.payload.items.map((item) => item.id),
			art: round.payload.payload.items.map((item) => item.art?.key ?? null),
			order: round.payload.payload.correctOrder,
			mode: round.payload.payload.mode
		};
	};

	const skeleton = (games) =>
		games.map((game) => ({
			id: game.id,
			area: game.area,
			kind: game.kind,
			isFree: game.isFree,
			levels: game.levels.map((level) => ({
				level: level.level,
				rounds: level.rounds.map((round) => ({
					scene: {
						layout: round.scene.layout,
						assetKey: round.scene.assetKey,
						items: round.scene.items.map((item) => item.id)
					},
					payload: skeletonPayload(round)
				}))
			}))
		}));

	const [reference, ...rest] = LOCALES.map((locale) => skeleton(buildDaily(locale)));
	for (const [index, other] of rest.entries()) {
		assert.deepEqual(other, reference, `${LOCALES[index + 1]}: same structure as ${LOCALES[0]}`);
	}
});

test('feelings, wash-hands and share-keep are the only free Daily games', () => {
	for (const game of buildDaily('en')) {
		assert.equal(game.isFree, FREE_DAILY_IDS.has(game.id), `${game.id}: free flag`);
		assert.equal(game.isFree, GAME_SPECS[game.id].isFree, `${game.id}: manifest free flag`);
	}
});

test('Daily uses only the image layout and every drawn image scene carries an asset key', () => {
	const layouts = new Set();
	const artComponents = new Set();

	for (const game of buildDaily('en')) {
		const spec = GAME_SPECS[game.id];
		layouts.add(spec.sceneLayout);
		artComponents.add(spec.artComponent);
		for (const level of game.levels) {
			for (const round of level.rounds) {
				layouts.add(round.scene.layout);
				if (BARE_IMAGE_GAMES.has(game.id)) {
					assert.equal(round.scene.assetKey, null, `${round.id}: no invented scene asset`);
					continue;
				}
				assertNonEmpty(round.scene.assetKey, `${round.id}: image assetKey`);
				assert.match(
					round.scene.assetKey,
					SEQUENCE_GAMES[game.id]
						? new RegExp(`^${SEQUENCE_GAMES[game.id].prefix}\\.step\\.`)
						: IMAGE_KEY_PATTERNS[game.id],
					`${round.id}: image assetKey`
				);
			}
		}
	}

	assert.deepEqual([...layouts], ['image']);
	assert.deepEqual(
		[...artComponents].sort(),
		[
			'BatchSceneArt',
			'BathArt',
			'BrushArt',
			'BunnyFace',
			'DayJobsArt',
			'FoodArt',
			'HungryThirstyArt',
			'RecycleArt',
			'SafeChoiceArt',
			'StepArt',
			'WeatherArt'
		],
		'the eleven daily art components'
	);
});

test('the daily partial pack is separate from the numbers, letters, logic and world packs', () => {
	assert.match(dailyContentPath('en'), /daily\.en\.json$/);
	assert.match(contentPath('en'), /content\.en\.json$/);
	assert.match(lettersContentPath('en'), /letters\.en\.json$/);
	assert.match(logicContentPath('en'), /logic\.en\.json$/);
	assert.match(worldContentPath('en'), /world\.en\.json$/);
	assert.notEqual(dailyContentPath('en'), contentPath('en'));
	assert.notEqual(dailyContentPath('en'), lettersContentPath('en'));
	assert.notEqual(dailyContentPath('en'), logicContentPath('en'));
	assert.notEqual(dailyContentPath('en'), worldContentPath('en'));

	for (const locale of LOCALES) {
		const pack = buildDailyPack(locale);
		assert.equal(pack.schemaVersion, 1);
		assert.equal(pack.locale, locale);
		assert.deepEqual(
			pack.games.map((game) => game.id),
			MANIFEST_DAILY_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
		assert.equal(pack.games.length, 15, `${locale}: 15-game Daily pack`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-daily-'));
	try {
		const file = writeDailyPack('en', path.join(dir, 'daily.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, DAILY_GAME_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'letters.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'logic.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'world.en.json')), false);

		const subset = writeDailyPack('en', path.join(dir, 'daily.subset.json'), ['feelings']);
		assert.deepEqual(
			JSON.parse(fs.readFileSync(subset, 'utf8')).games.map((game) => game.id),
			['feelings']
		);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('Numbers, Letters, Logic, World and the manifest are unchanged by the Daily builder', () => {
	assert.equal(buildNumbers('en').length, 21);
	assert.equal(buildLetters('en').length, 16);
	assert.equal(buildLogic('en').length, 21);
	assert.equal(buildWorld('en').length, 28);

	const manifest = buildManifest();
	assert.equal(manifest.schemaVersion, 1);
	assert.equal(Object.keys(manifest.games).length, 101);
	assert.equal(MANIFEST_DAILY_IDS.length, 15);
	assert.equal(manifest.games['wash-hands'].kind, 'sequence');
	assert.equal(manifest.games['wash-hands'].sceneLayout, 'image');
	assert.equal(manifest.games['wash-hands'].artComponent, 'StepArt');
	assert.equal(manifest.games.feelings.artComponent, 'BunnyFace');
	assert.equal(manifest.games['share-keep'].artComponent, 'BatchSceneArt');
	assert.equal(manifest.games['healthy-choice'].artComponent, 'FoodArt');
	assert.equal(manifest.games['dress-weather'].artComponent, 'WeatherArt');
	assert.equal(manifest.games['day-jobs'].artComponent, 'DayJobsArt');
	assert.equal(manifest.games['recycle-sort'].kind, 'sort');
	assert.equal(manifest.games['recycle-sort'].artComponent, 'RecycleArt');
	assert.equal(manifest.games['hungry-thirsty'].artComponent, 'HungryThirstyArt');
	assert.equal(manifest.games['safe-choice'].artComponent, 'SafeChoiceArt');
	assert.equal(manifest.games['stop-go'].artComponent, 'BatchSceneArt');
	assert.equal(manifest.games.feelings.isFree, true);
	assert.equal(manifest.games.bath.isFree, false);
	for (const id of DAILY_B_IDS) {
		assert.equal(manifest.games[id].isFree, false, `${id}: Daily B stays locked`);
	}
});
