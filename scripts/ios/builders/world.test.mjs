import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GAME_SPECS } from '../game-specs.mjs';
import { createRng } from '../round-utils.mjs';
import { buildWorld, WORLD_GAME_IDS } from './world.mjs';
import {
	buildManifest,
	buildWorldPack,
	contentPath,
	lettersContentPath,
	logicContentPath,
	worldContentPath,
	writeWorldPack
} from '../content.mjs';
import { buildLetters } from './letters.mjs';
import { buildLogic } from './logic.mjs';
import { buildNumbers } from './numbers.mjs';

import {
	getDaysLevel,
	pickRounds as pickDaysRounds,
	DAYS_ROUNDS
} from '../../../src/lib/days-week.ts';
import {
	getMonthsLevel,
	pickRounds as pickMonthsRounds,
	MONTHS_ROUNDS
} from '../../../src/lib/months.ts';
import { getSeasonLevel, SEASON_ROUNDS } from '../../../src/lib/seasons.ts';
import { getWeatherLevel, WEATHER_ROUNDS } from '../../../src/lib/weather.ts';
import { getTimeLevel, partForHour, PART_HOUR, TIME_ROUNDS } from '../../../src/lib/what-time.ts';
import { getBodyLevel, BODY_ROUNDS } from '../../../src/lib/body-parts.ts';
import { getHomeLevel, HOME_ROUNDS } from '../../../src/lib/animal-homes.ts';
import { DAY_NIGHT_ROUNDS } from '../../../src/lib/day-night.ts';
import { getLandWaterAirLevel, LAND_WATER_AIR_ROUNDS } from '../../../src/lib/land-water-air.ts';
import { PLANT_ANIMAL_ROUNDS } from '../../../src/lib/plant-animal.ts';
import { SINK_FLOAT_ROUNDS } from '../../../src/lib/sink-float.ts';
import { getFiveSensesLevel, FIVE_SENSES_ROUNDS } from '../../../src/lib/five-senses.ts';
import { DAY_NIGHT_ANIMAL_ROUNDS } from '../../../src/lib/day-night-animal.ts';
import { getPlaceLevel, PLACE_ROUNDS } from '../../../src/lib/map-places.ts';
import {
	getLivingNonlivingLevel,
	pickRounds as pickLivingNonlivingRounds,
	LIVING_NONLIVING_ROUNDS
} from '../../../src/lib/living-nonliving.ts';
import {
	getMagnetOrNotLevel,
	pickRounds as pickMagnetOrNotRounds,
	MAGNET_OR_NOT_ROUNDS
} from '../../../src/lib/magnet-or-not.ts';
import {
	getSolidLiquidLevel,
	pickRounds as pickSolidLiquidRounds,
	SOLID_LIQUID_ROUNDS
} from '../../../src/lib/solid-liquid.ts';
import {
	correctSide,
	getWeightLevel,
	pickRounds as pickWeightRounds,
	WEIGHT_ROUNDS
} from '../../../src/lib/heavy-light.ts';
import {
	getObjectSizeLevel,
	pickRounds as pickObjectSizeRounds,
	OBJECT_SIZE_ROUNDS
} from '../../../src/lib/object-size.ts';
import {
	getHardSoftLevel,
	pickRounds as pickHardSoftRounds,
	HARD_SOFT_ROUNDS
} from '../../../src/lib/hard-soft.ts';
import {
	getRoughSmoothLevel,
	pickRounds as pickRoughSmoothRounds,
	ROUGH_SMOOTH_ROUNDS
} from '../../../src/lib/rough-smooth.ts';
import {
	getWetDryLevel,
	pickRounds as pickWetDryRounds,
	WET_DRY_ROUNDS
} from '../../../src/lib/wet-dry.ts';
import {
	getHotColdLevel,
	pickRounds as pickHotColdRounds,
	HOT_COLD_ROUNDS
} from '../../../src/lib/hot-cold.ts';
import {
	getFullEmptyLevel,
	pickRounds as pickFullEmptyRounds,
	FULL_EMPTY_ROUNDS
} from '../../../src/lib/full-empty.ts';
import {
	getLoudQuietLevel,
	pickRounds as pickLoudQuietRounds,
	LOUD_QUIET_ROUNDS
} from '../../../src/lib/loud-quiet.ts';
import {
	getNewOldLevel,
	pickRounds as pickNewOldRounds,
	NEW_OLD_ROUNDS
} from '../../../src/lib/new-old.ts';
import {
	getPushPullLevel,
	pickRounds as pickPushPullRounds,
	PUSH_PULL_ROUNDS
} from '../../../src/lib/push-pull.ts';
import {
	getOpenClosedLevel,
	pickRounds as pickOpenClosedRounds,
	OPEN_CLOSED_ROUNDS
} from '../../../src/lib/open-closed.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const LOCALES = ['it', 'ro', 'en', 'de'];

// World A: the first 14 World games from the 8a dispatch.
const WORLD_A_IDS = [
	'seasons',
	'weather',
	'what-time',
	'days-week',
	'months',
	'body-parts',
	'animal-homes',
	'day-night',
	'land-water-air',
	'plant-animal',
	'sink-float',
	'five-senses',
	'day-night-animal',
	'map-places'
];

// World B: the second 14 World games, in manifest order.
const WORLD_B_IDS = [
	'living-nonliving',
	'magnet-or-not',
	'solid-liquid',
	'heavy-light',
	'object-size',
	'hard-soft',
	'rough-smooth',
	'wet-dry',
	'hot-cold',
	'full-empty',
	'loud-quiet',
	'new-old',
	'push-pull',
	'open-closed'
];

const MANIFEST_WORLD_IDS = Object.entries(GAME_SPECS)
	.filter(([, spec]) => spec.area === 'world')
	.map(([id]) => id);

const ALL_WORLD_IDS = [...WORLD_A_IDS, ...WORLD_B_IDS].sort();

/**
 * The 13 World B classify games, described the way their web modules and
 * components are wired: one scene picture per round, and two answer words.
 * `sceneField` is the round property the web draws; `optionKeys` maps the web
 * answer id to its localized message key.
 */
const CLASSIFY_B_GAMES = [
	{
		id: 'living-nonliving',
		getConfig: getLivingNonlivingLevel,
		pickRounds: pickLivingNonlivingRounds,
		rounds: LIVING_NONLIVING_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.living-nonliving',
		optionPrefix: 'living',
		promptKey: 'living_prompt',
		hintKey: 'living_hint',
		optionKeys: { living: 'living_living', nonliving: 'living_nonliving' }
	},
	{
		id: 'magnet-or-not',
		getConfig: getMagnetOrNotLevel,
		pickRounds: pickMagnetOrNotRounds,
		rounds: MAGNET_OR_NOT_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.magnet-or-not',
		optionPrefix: 'magnet',
		promptKey: 'magnet_prompt',
		hintKey: 'magnet_hint',
		optionKeys: { magnet: 'magnet_yes', not: 'magnet_no' }
	},
	{
		id: 'solid-liquid',
		getConfig: getSolidLiquidLevel,
		pickRounds: pickSolidLiquidRounds,
		rounds: SOLID_LIQUID_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.solid-liquid',
		optionPrefix: 'solid',
		promptKey: 'solidliq_prompt',
		hintKey: 'solidliq_hint',
		optionKeys: { solid: 'solidliq_solid', liquid: 'solidliq_liquid' }
	},
	{
		id: 'object-size',
		getConfig: getObjectSizeLevel,
		pickRounds: pickObjectSizeRounds,
		rounds: OBJECT_SIZE_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.object-size',
		optionPrefix: 'size',
		promptKey: 'objsize_prompt',
		hintKey: 'objsize_hint',
		optionKeys: { big: 'objsize_big', small: 'objsize_small' }
	},
	{
		id: 'hard-soft',
		getConfig: getHardSoftLevel,
		pickRounds: pickHardSoftRounds,
		rounds: HARD_SOFT_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.hard-soft',
		optionPrefix: 'hard',
		promptKey: 'hardsoft_prompt',
		hintKey: 'hardsoft_hint',
		optionKeys: { hard: 'hardsoft_hard', soft: 'hardsoft_soft' }
	},
	{
		id: 'rough-smooth',
		getConfig: getRoughSmoothLevel,
		pickRounds: pickRoughSmoothRounds,
		rounds: ROUGH_SMOOTH_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.rough-smooth',
		optionPrefix: 'rough',
		promptKey: 'roughsmooth_prompt',
		hintKey: 'roughsmooth_hint',
		optionKeys: { rough: 'roughsmooth_rough', smooth: 'roughsmooth_smooth' }
	},
	{
		id: 'wet-dry',
		getConfig: getWetDryLevel,
		pickRounds: pickWetDryRounds,
		rounds: WET_DRY_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'wetdry',
		optionPrefix: 'wetdry',
		promptKey: 'wetdry_prompt',
		hintKey: 'wetdry_hint',
		optionKeys: { wet: 'wetdry_wet', dry: 'wetdry_dry' }
	},
	{
		id: 'hot-cold',
		getConfig: getHotColdLevel,
		pickRounds: pickHotColdRounds,
		rounds: HOT_COLD_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'hotcold',
		optionPrefix: 'hotcold',
		promptKey: 'hotcold_prompt',
		hintKey: 'hotcold_hint',
		optionKeys: { hot: 'hotcold_hot', cold: 'hotcold_cold' }
	},
	{
		id: 'full-empty',
		getConfig: getFullEmptyLevel,
		pickRounds: pickFullEmptyRounds,
		rounds: FULL_EMPTY_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.full-empty',
		optionPrefix: 'fullempty',
		promptKey: 'fullempty_prompt',
		hintKey: 'fullempty_hint',
		optionKeys: { full: 'fullempty_full', empty: 'fullempty_empty' }
	},
	{
		id: 'loud-quiet',
		getConfig: getLoudQuietLevel,
		pickRounds: pickLoudQuietRounds,
		rounds: LOUD_QUIET_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.loud-quiet',
		optionPrefix: 'loudquiet',
		promptKey: 'loudquiet_prompt',
		hintKey: 'loudquiet_hint',
		optionKeys: { loud: 'loudquiet_loud', quiet: 'loudquiet_quiet' }
	},
	{
		id: 'new-old',
		getConfig: getNewOldLevel,
		pickRounds: pickNewOldRounds,
		rounds: NEW_OLD_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.new-old',
		optionPrefix: 'newold',
		promptKey: 'newold_prompt',
		hintKey: 'newold_hint',
		optionKeys: { new: 'newold_new', old: 'newold_old' }
	},
	{
		id: 'push-pull',
		getConfig: getPushPullLevel,
		pickRounds: pickPushPullRounds,
		rounds: PUSH_PULL_ROUNDS,
		sceneField: 'scene',
		scenePrefix: 'batch.push-pull',
		optionPrefix: 'pushpull',
		promptKey: 'pushpull_prompt',
		hintKey: 'pushpull_hint',
		optionKeys: { push: 'pushpull_push', pull: 'pushpull_pull' }
	},
	{
		id: 'open-closed',
		getConfig: getOpenClosedLevel,
		pickRounds: pickOpenClosedRounds,
		rounds: OPEN_CLOSED_ROUNDS,
		sceneField: 'subject',
		scenePrefix: 'openclosed',
		optionPrefix: 'openclosed',
		promptKey: 'openclosed_prompt',
		hintKey: 'openclosed_hint',
		optionKeys: { open: 'openclosed_open', closed: 'openclosed_closed' }
	}
];

const CLASSIFY_B_BY_ID = Object.fromEntries(CLASSIFY_B_GAMES.map((game) => [game.id, game]));

const WEB_ROUND_COUNTS = {
	seasons: SEASON_ROUNDS,
	weather: WEATHER_ROUNDS,
	'what-time': TIME_ROUNDS,
	'days-week': DAYS_ROUNDS,
	months: MONTHS_ROUNDS,
	'body-parts': BODY_ROUNDS,
	'animal-homes': HOME_ROUNDS,
	'day-night': DAY_NIGHT_ROUNDS,
	'land-water-air': LAND_WATER_AIR_ROUNDS,
	'plant-animal': PLANT_ANIMAL_ROUNDS,
	'sink-float': SINK_FLOAT_ROUNDS,
	'five-senses': FIVE_SENSES_ROUNDS,
	'day-night-animal': DAY_NIGHT_ANIMAL_ROUNDS,
	'heavy-light': WEIGHT_ROUNDS,
	'map-places': PLACE_ROUNDS,
	...Object.fromEntries(CLASSIFY_B_GAMES.map((game) => [game.id, game.rounds]))
};

const WORLD_SCENE_LAYOUTS = ['clock', 'image', 'itemRow', 'scale'];

const IMAGE_KEY_PATTERNS = {
	seasons: /^season\.(spring|summer|autumn|winter)$/,
	weather: /^weather\.(sunny|cloudy|rainy|snowy)$/,
	'body-parts': /^body\.figure$/,
	'five-senses': /^senses\.(rainbow|book|drum|bell|flower|cookie|ice|soft)$/,
	'day-night': /^daynight\.(sunny|blue-sky|park|moon|stars|city-night)$/,
	'day-night-animal': /^batch\.day-night-animal\.(rooster|butterfly|squirrel|owl|bat|firefly)$/,
	'animal-homes':
		/^(homeanimal\.(bird|fish|bunny|dog|bear|bee|cat)|home\.(nest|water|burrow|kennel|cave|hive|cushion))$/,
	'land-water-air': /^landwaterair\.(dog|bunny|car|fish|duck|boat|bird|plane|bee)$/,
	'plant-animal': /^plantanimal\.(leaf|flower|tree|dog|fish|bird)$/,
	'sink-float': /^sinkfloat\.(rock|key|coin|leaf|cork|boat)$/,
	'living-nonliving': /^batch\.living-nonliving\.(cat|tree|fish|rock|ball|car)$/,
	'magnet-or-not': /^batch\.magnet-or-not\.(paperclip|key|nail|wood|plastic|paper)$/,
	'solid-liquid': /^batch\.solid-liquid\.(block|rock|ice-cube|water|juice|milk)$/,
	'object-size': /^batch\.object-size\.(elephant|house|truck|ant|marble|seed)$/,
	'hard-soft': /^batch\.hard-soft\.(rock|block|key|pillow|teddy|cotton)$/,
	'rough-smooth': /^batch\.rough-smooth\.(bark|sandpaper|pinecone|glass|marble|mirror)$/,
	'wet-dry': /^wetdry\.(puddle|rain|bath|towel|desert|sand)$/,
	'hot-cold': /^hotcold\.(sun|soup|fire|snow|ice|fridge)$/,
	'full-empty':
		/^batch\.full-empty\.(bowl-full|glass-full|box-full|bowl-empty|glass-empty|box-empty)$/,
	'loud-quiet': /^batch\.loud-quiet\.(drum|siren|cheer|whisper|library|sleep)$/,
	'new-old': /^batch\.new-old\.(shiny-shoe|gift|fresh-book|worn-shoe|torn-book|faded-toy)$/,
	'push-pull':
		/^batch\.push-pull\.(push-door|push-swing|push-cart|pull-door|pull-wagon|pull-rope)$/,
	'open-closed': /^openclosed\.(door-open|door-closed|box-open|box-closed|book-open|book-closed)$/,
	'map-places': /^scene\.map-places$/
};

const WEIGHT_ART_KEY = /^weight\.(feather|balloon|leaf|cotton|apple|book|shoe|rock|brick|weight)$/;

function readMessages(locale) {
	return JSON.parse(fs.readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
}

function assertNonEmpty(value, label) {
	assert.equal(typeof value, 'string', `${label} must be a string`);
	assert.ok(value.trim().length > 0, `${label} must not be empty`);
}

function assertOption(option, roundID) {
	assertNonEmpty(option.id, `${roundID}: option id`);
	assert.ok(
		(typeof option.label === 'string' && option.label.trim().length > 0) || option.art,
		`${roundID}: option '${option.id}' needs a label or art`
	);
	if (option.art) assertNonEmpty(option.art.key, `${roundID}: option '${option.id}' art key`);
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

function assertFillRound(round) {
	const { payload } = round.payload;
	assert.equal(round.payload.kind, 'sequence', `${round.id}: payload kind`);
	assert.equal(payload.mode, 'fill', `${round.id}: fill mode`);

	assert.ok(payload.items.length > 0, `${round.id}: tray items`);
	const itemIDs = payload.items.map((item) => item.id);
	assert.equal(new Set(itemIDs).size, itemIDs.length, `${round.id}: tray ids must be unique`);
	for (const item of payload.items) {
		assertNonEmpty(item.id, `${round.id}: tray id`);
		assert.ok(
			(typeof item.label === 'string' && item.label.trim().length > 0) || item.art,
			`${round.id}: tray item '${item.id}' needs a label or art`
		);
		if (item.art) assertNonEmpty(item.art.key, `${round.id}: tray item '${item.id}' art key`);
	}

	assert.ok(payload.correctOrder.length > 0, `${round.id}: blanks to fill`);
	assert.equal(
		new Set(payload.correctOrder).size,
		payload.correctOrder.length,
		`${round.id}: correctOrder must be unique`
	);
	const itemSet = new Set(itemIDs);
	for (const id of payload.correctOrder) {
		assert.ok(itemSet.has(id), `${round.id}: correctOrder '${id}' must be a tray item`);
	}
	assert.ok(
		payload.correctOrder.length <= itemIDs.length,
		`${round.id}: correctOrder is a subset of the tray`
	);

	assert.ok(Array.isArray(payload.slots), `${round.id}: fill rounds carry the board slots`);
	assert.ok(payload.slots.length > 0, `${round.id}: board slots`);
	assert.equal(
		new Set(payload.slots).size,
		payload.slots.length,
		`${round.id}: board slots must be unique`
	);
	assert.ok(
		payload.slots.every((slot) => typeof slot === 'string' && slot.length > 0),
		`${round.id}: every board slot names a day or month`
	);
	for (const id of payload.correctOrder) {
		assert.ok(payload.slots.includes(id), `${round.id}: blank '${id}' must sit on the board`);
	}
}

function assertClockRound(round) {
	assert.equal(round.scene.layout, 'clock', `${round.id}: clock scene`);
	assert.equal(round.payload.kind, 'choice', `${round.id}: clock payload`);

	const hourItem = round.scene.items.find((item) => item.id === 'hour');
	const minuteItem = round.scene.items.find((item) => item.id === 'minute');
	const partItem = round.scene.items.find((item) => item.id === 'part');
	assert.ok(hourItem, `${round.id}: hour item`);
	assert.ok(minuteItem, `${round.id}: minute item`);
	assert.ok(partItem, `${round.id}: part item`);

	const hour = Number(hourItem.label);
	const minute = Number(minuteItem.label);
	assert.ok(Number.isInteger(hour) && hour >= 1 && hour <= 12, `${round.id}: hour 1-12`);
	assert.ok(Number.isInteger(minute) && minute >= 0 && minute <= 59, `${round.id}: minute 0-59`);
	assert.ok(['morning', 'day', 'night'].includes(partItem.label), `${round.id}: day part cue`);

	assertChoiceRound(round);
	const answer = round.payload.payload.options.find(
		(option) => option.id === round.payload.payload.correctOptionID
	);
	assert.ok(answer, `${round.id}: clock answer is an option`);
}

/**
 * The scale scene names both objects and the side that would tip the balance
 * down; `ask` carries the round's heavier/lighter request so Task 13 can
 * reveal the tip either way. The two answers are the two picture piles.
 */
function assertScaleRound(round, config) {
	assert.ok(config, `${round.id}: heavy-light level config`);
	assert.equal(round.scene.layout, 'scale', `${round.id}: scale scene`);
	assert.equal(round.payload.kind, 'choice', `${round.id}: scale payload`);

	const left = round.scene.items.find((item) => item.id === 'left');
	const right = round.scene.items.find((item) => item.id === 'right');
	const heavier = round.scene.items.find((item) => item.id === 'heavier');
	const ask = round.scene.items.find((item) => item.id === 'ask');
	assert.ok(left, `${round.id}: left object`);
	assert.ok(right, `${round.id}: right object`);
	assert.ok(heavier, `${round.id}: heavier side`);
	assert.ok(ask, `${round.id}: ask direction`);

	assert.match(left.art?.key ?? '', WEIGHT_ART_KEY, `${round.id}: left object art`);
	assert.match(right.art?.key ?? '', WEIGHT_ART_KEY, `${round.id}: right object art`);
	assertNonEmpty(left.label, `${round.id}: left object label`);
	assertNonEmpty(right.label, `${round.id}: right object label`);
	assert.ok(['left', 'right'].includes(heavier.label), `${round.id}: heavier side label`);
	assert.equal(ask.label, config.ask, `${round.id}: the ask rides in the scene`);

	assertChoiceRound(round);
	const payload = round.payload.payload;
	assert.deepEqual(
		payload.options.map((option) => option.id).sort(),
		['side-left', 'side-right'],
		`${round.id}: the two picture piles are the answers`
	);
	for (const option of payload.options) {
		assert.match(option.art?.key ?? '', WEIGHT_ART_KEY, `${round.id}: option art`);
		assertNonEmpty(option.label, `${round.id}: option label`);
		assert.equal(option.accessibilityLabel, option.label, `${round.id}: accessible name`);
	}
	assert.ok(
		['side-left', 'side-right'].includes(payload.correctOptionID),
		`${round.id}: the answer is one of the two sides`
	);
}

function expectedOptionCount(id, level) {
	if (CLASSIFY_B_BY_ID[id]) return 2;
	if (id === 'heavy-light') return 2;
	if (id === 'seasons') return getSeasonLevel(level).optionCount;
	if (id === 'weather') return getWeatherLevel(level).optionCount;
	if (id === 'what-time') return getTimeLevel(level).optionCount;
	if (id === 'days-week') return getDaysLevel(level).optionCount;
	if (id === 'months') return getMonthsLevel(level).optionCount;
	if (id === 'body-parts') return getBodyLevel(level).optionCount;
	if (id === 'animal-homes') return getHomeLevel(level).optionCount;
	if (id === 'day-night') return 2;
	if (id === 'land-water-air') return getLandWaterAirLevel(level).habitats.length;
	if (id === 'plant-animal') return 2;
	if (id === 'sink-float') return 2;
	if (id === 'five-senses') return getFiveSensesLevel(level).senses.length;
	if (id === 'day-night-animal') return 2;
	if (id === 'map-places') return getPlaceLevel(level).optionCount;
	throw new Error(`no option count for '${id}'`);
}

function assertGameStructure(game, messages) {
	const spec = GAME_SPECS[game.id];
	assert.ok(spec, `${game.id} is in the manifest`);
	assert.equal(game.area, 'world', `${game.id}: area`);
	assert.equal(game.kind, spec.kind, `${game.id}: kind`);
	assert.equal(game.isFree, spec.isFree, `${game.id}: isFree`);
	assert.equal(game.title, messages[spec.nameKey], `${game.id}: localized title`);
	assert.equal(game.levels.length, 10, `${game.id}: level count`);
	assert.ok(
		WORLD_SCENE_LAYOUTS.includes(spec.sceneLayout),
		`${game.id}: unexpected World layout '${spec.sceneLayout}'`
	);

	const roundIDs = new Set();
	for (const [index, level] of game.levels.entries()) {
		assert.equal(level.level, index + 1, `${game.id}: level ${index + 1} number`);
		assert.equal(
			level.rounds.length,
			WEB_ROUND_COUNTS[game.id],
			`${game.id} level ${level.level}: web round count`
		);

		for (const round of level.rounds) {
			assertNonEmpty(round.id, `${game.id}: round id`);
			assert.ok(!roundIDs.has(round.id), `${game.id}: duplicate round id '${round.id}'`);
			roundIDs.add(round.id);
			assertNonEmpty(round.prompt, `${round.id}: prompt`);
			assertNonEmpty(round.voiceKey, `${round.id}: voiceKey`);

			if (round.hint) {
				assertNonEmpty(round.hint.text, `${round.id}: hint text`);
				assertNonEmpty(round.hint.voiceKey, `${round.id}: hint voiceKey`);
			}

			assert.equal(
				round.scene.layout,
				spec.sceneLayout,
				`${round.id}: scene layout must come from the manifest`
			);
			assert.ok(Array.isArray(round.scene.items), `${round.id}: scene items`);
			const itemIDs = round.scene.items.map((item) => item.id);
			assert.equal(
				new Set(itemIDs).size,
				itemIDs.length,
				`${round.id}: scene item ids must be unique`
			);
			for (const item of round.scene.items) {
				assertNonEmpty(item.id, `${round.id}: scene item id`);
				assert.ok(
					(typeof item.label === 'string' && item.label.trim().length > 0) || item.art,
					`${round.id}: scene item '${item.id}' needs a label or art`
				);
				if (item.art) assertNonEmpty(item.art.key, `${round.id}: scene item '${item.id}' art key`);
			}

			if (round.scene.layout === 'image') {
				assertNonEmpty(round.scene.assetKey, `${round.id}: image scene assetKey`);
				assert.match(
					round.scene.assetKey,
					IMAGE_KEY_PATTERNS[game.id],
					`${round.id}: image assetKey`
				);
				assert.deepEqual(round.scene.items, [], `${round.id}: the scene is one asset`);
			}

			if (round.scene.layout === 'clock') {
				assertClockRound(round);
				continue;
			}

			if (round.scene.layout === 'scale') {
				assert.equal(game.id, 'heavy-light', `${round.id}: only heavy-light uses the scale`);
				assertScaleRound(round, getWeightLevel(level.level));
				continue;
			}

			if (game.kind === 'mixed') {
				if (level.level <= 5) {
					assert.equal(round.payload.kind, 'choice', `${round.id}: early level is a choice`);
					assertChoiceRound(round);
					assert.equal(
						round.payload.payload.options.length,
						expectedOptionCount(game.id, level.level),
						`${round.id}: web option count`
					);
				} else {
					assertFillRound(round);
				}
				continue;
			}

			assert.equal(round.payload.kind, game.kind, `${round.id}: payload kind matches game kind`);
			if (game.kind === 'choice') {
				assertChoiceRound(round);
				assert.equal(
					round.payload.payload.options.length,
					expectedOptionCount(game.id, level.level),
					`${round.id}: web option count`
				);
			} else {
				assert.fail(`${game.id}: unsupported World kind '${game.kind}'`);
			}
		}
	}
}

test('the World registry covers all 28 games in manifest order', () => {
	assert.equal(WORLD_GAME_IDS.length, 28);
	assert.deepEqual(WORLD_GAME_IDS, MANIFEST_WORLD_IDS, 'registry follows manifest order');
	assert.deepEqual(
		[...WORLD_A_IDS, ...WORLD_B_IDS].sort(),
		ALL_WORLD_IDS,
		'World A and B partition the 28 manifest games'
	);
	assert.deepEqual(
		MANIFEST_WORLD_IDS.filter((id) => WORLD_A_IDS.includes(id)),
		WORLD_A_IDS,
		'World A follows manifest order'
	);
	assert.deepEqual(
		MANIFEST_WORLD_IDS.filter((id) => WORLD_B_IDS.includes(id)),
		WORLD_B_IDS,
		'World B follows manifest order'
	);
});

test('an unsupported scene layout fails loudly', () => {
	const spec = GAME_SPECS['seasons'];
	const original = spec.sceneLayout;
	spec.sceneLayout = 'jigsaw';
	try {
		assert.throws(
			() => buildWorld('en', ['seasons']),
			/World supports/,
			'unknown layout must throw'
		);
	} finally {
		spec.sceneLayout = original;
	}
});

test('a game whose manifest layout is not the one its builder needs fails loudly', () => {
	const spec = GAME_SPECS['heavy-light'];
	const original = spec.sceneLayout;
	spec.sceneLayout = 'image';
	try {
		assert.throws(
			() => buildWorld('en', ['heavy-light']),
			/must use the 'scale' scene layout/,
			'heavy-light must fail when it is not a scale'
		);
	} finally {
		spec.sceneLayout = original;
	}
});

for (const locale of LOCALES) {
	test(`World A ${locale}: 14 games, 10 levels, web round counts`, () => {
		const messages = readMessages(locale);
		const games = buildWorld(locale, WORLD_A_IDS);

		assert.deepEqual(
			games.map((game) => game.id),
			WORLD_A_IDS,
			`${locale}: game ids and order`
		);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { choice: 12, mixed: 2 }, `${locale}: 12 choice, 2 mixed`);

		for (const game of games) assertGameStructure(game, messages);
	});

	test(`World B ${locale}: 14 choice games, 10 levels, web round counts`, () => {
		const messages = readMessages(locale);
		const games = buildWorld(locale, WORLD_B_IDS);

		assert.deepEqual(
			games.map((game) => game.id),
			WORLD_B_IDS,
			`${locale}: game ids and order`
		);
		for (const game of games) assert.equal(game.kind, 'choice', `${game.id}: World B is choice`);
		for (const game of games) assertGameStructure(game, messages);
	});

	test(`World ${locale}: all 28 games, kinds and every round payload`, () => {
		const messages = readMessages(locale);
		const games = buildWorld(locale);

		assert.deepEqual(
			games.map((game) => game.id),
			MANIFEST_WORLD_IDS,
			`${locale}: all 28 games in manifest order`
		);
		assert.equal(games.length, 28, `${locale}: 28-game pack`);

		const kinds = {};
		for (const game of games) kinds[game.kind] = (kinds[game.kind] ?? 0) + 1;
		assert.deepEqual(kinds, { choice: 26, mixed: 2 }, `${locale}: 26 choice, 2 mixed`);

		for (const game of games) assertGameStructure(game, messages);
	});
}

test('World output is deterministic per locale', () => {
	for (const locale of LOCALES) {
		assert.equal(
			JSON.stringify(buildWorld(locale)),
			JSON.stringify(buildWorld(locale)),
			`${locale}: two builds must be identical`
		);
	}
});

test('seasons, five-senses, body-parts and animal-homes are the only free World games', () => {
	const free = new Set(['seasons', 'five-senses', 'body-parts', 'animal-homes']);
	for (const game of buildWorld('en')) {
		assert.equal(game.isFree, free.has(game.id), `${game.id}: free flag`);
		assert.equal(game.isFree, GAME_SPECS[game.id].isFree, `${game.id}: manifest free flag`);
	}
});

test('World uses only the manifest layouts and every image scene carries an asset key', () => {
	const layouts = new Set();
	for (const game of buildWorld('en')) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				layouts.add(round.scene.layout);
				if (round.scene.layout === 'image') {
					assertNonEmpty(round.scene.assetKey, `${round.id}: image assetKey`);
					assert.match(
						round.scene.assetKey,
						IMAGE_KEY_PATTERNS[game.id],
						`${round.id}: image assetKey`
					);
				}
			}
		}
	}
	assert.deepEqual([...layouts].sort(), WORLD_SCENE_LAYOUTS);
});

test('what-time rounds carry a 1-12 hour, zero minute and matching day part', () => {
	const [game] = buildWorld('en', ['what-time']);
	const messages = readMessages('en');
	let hourRounds = 0;
	let partRounds = 0;

	for (const level of game.levels) {
		const config = getTimeLevel(level.level);
		for (const round of level.rounds) {
			assert.equal(round.scene.layout, 'clock');
			assert.equal(
				round.prompt,
				config.mode === 'hour' ? messages.time_prompt_hour : messages.time_prompt_part,
				`${round.id}: mode prompt`
			);
			assert.equal(
				round.hint?.text,
				config.mode === 'hour' ? messages.time_hint_hour : messages.time_hint_part,
				`${round.id}: mode hint`
			);
			assertClockRound(round);

			const hour = Number(round.scene.items.find((item) => item.id === 'hour').label);
			const part = round.scene.items.find((item) => item.id === 'part').label;
			const answer = round.payload.payload.options.find(
				(option) => option.id === round.payload.payload.correctOptionID
			);
			assert.ok(answer, `${round.id}: clock answer`);
			if (config.mode === 'hour') {
				hourRounds += 1;
				assert.equal(part, partForHour(hour), `${round.id}: the hour implies the day part`);
				// Hour answers are the numbers themselves, never a day part.
				assert.equal(answer.label, String(hour), `${round.id}: hour answer`);
			} else {
				partRounds += 1;
				assert.equal(hour, PART_HOUR[part], `${round.id}: the part sets the clock hand`);
				assert.equal(answer.label, messages[`time_${part}`], `${round.id}: part answer`);
			}
		}
	}

	assert.equal(hourRounds, 15, 'levels 6-10 ask the hour');
	assert.equal(partRounds, 15, 'levels 1-5 ask the day part');
});

test('days-week and months are mixed: choice 1-5, fill the board 6-10', () => {
	const messages = readMessages('en');
	for (const [id, keyPrefix, getConfig, pickRounds] of [
		['days-week', 'day', getDaysLevel, pickDaysRounds],
		['months', 'month', getMonthsLevel, pickMonthsRounds]
	]) {
		const [game] = buildWorld('en', [id]);
		assert.equal(game.kind, 'mixed', `${id}: mixed kind`);

		for (const level of game.levels) {
			const config = getConfig(level.level);
			const webRounds = pickRounds(config, createRng(`${id}:${level.level}`));
			if (config.mode === 'next') {
				for (const [roundIndex, round] of level.rounds.entries()) {
					const webRound = webRounds[roundIndex];
					assert.equal(round.payload.kind, 'choice', `${round.id}: next is a choice`);
					assert.equal(round.scene.layout, 'itemRow');
					assert.equal(
						round.scene.items.length,
						config.shown + 1,
						`${round.id}: shown chips plus the blank`
					);
					assert.deepEqual(
						round.scene.items.slice(0, -1).map((item) => item.label),
						webRound.shown.map((value) => messages[`${keyPrefix}_${value}`]),
						`${round.id}: the shown days/months`
					);
					assert.equal(round.scene.items.at(-1).label, '?', `${round.id}: the next slot is blank`);

					const payload = round.payload.payload;
					assert.deepEqual(
						payload.options.map((option) => option.id),
						webRound.options.map((value) => `${keyPrefix}-${value}`),
						`${round.id}: web options`
					);
					assert.deepEqual(
						payload.options.map((option) => option.label),
						webRound.options.map((value) => messages[`${keyPrefix}_${value}`]),
						`${round.id}: localized options`
					);
					assert.equal(
						payload.correctOptionID,
						`${keyPrefix}-${webRound.answer}`,
						`${round.id}: web answer`
					);
				}
			} else {
				for (const round of level.rounds) {
					assertFillRound(round);
					const payload = round.payload.payload;
					const board = payload.slots;
					assert.equal(
						board.length,
						id === 'days-week' ? 7 : 12,
						`${round.id}: the whole week/year board`
					);
					assert.equal(
						round.scene.items.length,
						board.length,
						`${round.id}: the scene shows the board`
					);
					for (const [index, item] of round.scene.items.entries()) {
						if (payload.correctOrder.includes(board[index])) {
							assert.equal(item.label, '?', `${round.id}: blank board slot`);
						} else {
							assert.notEqual(item.label, '?', `${round.id}: filled board slot`);
							assertNonEmpty(item.label, `${round.id}: filled day/month label`);
						}
					}
					const decoy = payload.items.filter((item) => !payload.correctOrder.includes(item.id));
					if (config.decoy) {
						assert.equal(decoy.length, 1, `${round.id}: one tray decoy`);
					} else {
						assert.deepEqual(decoy, [], `${round.id}: no tray decoy before level 8`);
					}
				}
			}
		}
	}
});

test('days-week and months fill payloads match the web tray, blanks and board', () => {
	for (const [id, getConfig, pickRounds] of [
		['days-week', getDaysLevel, pickDaysRounds],
		['months', getMonthsLevel, pickMonthsRounds]
	]) {
		const [game] = buildWorld('en', [id]);
		for (const level of game.levels) {
			const config = getConfig(level.level);
			if (config.mode !== 'fill') continue;
			const webRounds = pickRounds(config, createRng(`${id}:${level.level}`));
			for (const [roundIndex, webRound] of webRounds.entries()) {
				const payload = level.rounds[roundIndex].payload.payload;
				assert.deepEqual(
					payload.items.map((item) => item.id),
					webRound.tray,
					`${id} ${level.level}-${roundIndex + 1}: scrambled tray`
				);
				assert.deepEqual(
					payload.correctOrder,
					webRound.board.filter((entry) => webRound.blanks.includes(entry)),
					`${id} ${level.level}-${roundIndex + 1}: blanks in board order`
				);
				assert.deepEqual(
					payload.slots,
					webRound.board,
					`${id} ${level.level}-${roundIndex + 1}: board slots`
				);
			}
		}
	}
});

test('World B classify scenes and options match the web modules exactly', () => {
	const messages = readMessages('en');
	for (const config of CLASSIFY_B_GAMES) {
		const [game] = buildWorld('en', [config.id]);
		assert.equal(game.kind, 'choice', `${config.id}: choice kind`);

		for (const level of game.levels) {
			const levelConfig = config.getConfig(level.level);
			assert.ok(levelConfig, `${config.id} has no level ${level.level}`);
			const webRounds = config.pickRounds(levelConfig, createRng(`${config.id}:${level.level}`));

			for (const [roundIndex, webRound] of webRounds.entries()) {
				const round = level.rounds[roundIndex];
				const sceneValue = webRound[config.sceneField];
				assert.equal(
					round.scene.assetKey,
					`${config.scenePrefix}.${sceneValue}`,
					`${round.id}: the web scene`
				);
				assert.equal(round.prompt, messages[config.promptKey], `${round.id}: web prompt`);
				assert.equal(round.hint.text, messages[config.hintKey], `${round.id}: web hint`);

				const payload = round.payload.payload;
				assert.deepEqual(
					payload.options.map((option) => option.id),
					webRound.options.map((value) => `${config.optionPrefix}-${value}`),
					`${round.id}: web option ids and order`
				);
				assert.deepEqual(
					payload.options.map((option) => option.label),
					webRound.options.map((value) => messages[config.optionKeys[value]]),
					`${round.id}: localized options`
				);
				assert.equal(
					payload.correctOptionID,
					`${config.optionPrefix}-${webRound.answer}`,
					`${round.id}: web answer`
				);
			}
		}
	}
});

test('heavy-light names the heavier side and the lighter side on the scale', () => {
	const [game] = buildWorld('en', ['heavy-light']);
	const messages = readMessages('en');
	let heavyAsks = 0;
	let lightAsks = 0;

	for (const level of game.levels) {
		const config = getWeightLevel(level.level);
		assert.ok(config, `heavy-light has no level ${level.level}`);
		if (config.ask === 'heavy') heavyAsks += 1;
		else lightAsks += 1;

		const prompt =
			config.ask === 'heavy'
				? messages.heavy_prompt_lead + messages.heavy_prompt_word + messages.heavy_prompt_tail
				: messages.heavy_light_prompt_lead +
					messages.heavy_light_prompt_word +
					messages.heavy_light_prompt_tail;
		const webRounds = pickWeightRounds(config, createRng(`heavy-light:${level.level}`));

		for (const [roundIndex, webRound] of webRounds.entries()) {
			const round = level.rounds[roundIndex];
			assertScaleRound(round, config);
			assert.equal(round.prompt, prompt, `${round.id}: the web asks heavier or lighter`);
			assert.equal(round.hint.text, messages.heavy_hint, `${round.id}: web hint`);

			const left = round.scene.items.find((item) => item.id === 'left');
			const right = round.scene.items.find((item) => item.id === 'right');
			const heavier = round.scene.items.find((item) => item.id === 'heavier');
			assert.equal(left.art.key, `weight.${webRound.left}`, `${round.id}: left object`);
			assert.equal(left.label, messages[`heavy_${webRound.left}`], `${round.id}: left name`);
			assert.equal(right.art.key, `weight.${webRound.right}`, `${round.id}: right object`);
			assert.equal(right.label, messages[`heavy_${webRound.right}`], `${round.id}: right name`);

			const heavierSide = correctSide(webRound, 'heavy');
			assert.equal(heavier.label, heavierSide, `${round.id}: the scale tips to the heavier side`);

			const answerSide = correctSide(webRound, config.ask);
			const answered = round.payload.payload.options.find(
				(option) => option.id === round.payload.payload.correctOptionID
			);
			assert.equal(answered.id, `side-${answerSide}`, `${round.id}: the requested side`);
			const answeredObject = answerSide === 'left' ? webRound.left : webRound.right;
			assert.equal(
				answered.label,
				messages[`heavy_${answeredObject}`],
				`${round.id}: the answer names the ${config.ask === 'heavy' ? 'heavier' : 'lighter'} object`
			);
			const otherObject = answerSide === 'left' ? webRound.right : webRound.left;
			assert.notEqual(
				answered.label,
				messages[`heavy_${otherObject}`],
				`${round.id}: the answer is not the other object`
			);
		}
	}

	assert.equal(heavyAsks, 7, 'levels 1-7 ask for the heavier object');
	assert.equal(lightAsks, 3, 'levels 8-10 ask for the lighter object');
});

test('picture-option World games carry visible labels, art and accessible names', () => {
	const expected = {
		'animal-homes':
			/^(homeanimal\.(bird|fish|bunny|dog|bear|bee|cat)|home\.(nest|water|burrow|kennel|cave|hive|cushion))$/,
		'map-places': /^place\.(home|school|park|store|library|beach)$/,
		'heavy-light': WEIGHT_ART_KEY
	};

	for (const game of buildWorld('en', Object.keys(expected))) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				for (const option of round.payload.payload.options) {
					assert.match(option.art?.key ?? '', expected[game.id], `${round.id}: option art`);
					assertNonEmpty(option.label, `${round.id}: visible option label`);
					assertNonEmpty(option.accessibilityLabel, `${round.id}: option accessible name`);
					assert.equal(
						option.label,
						option.accessibilityLabel,
						`${round.id}: visible word and accessible name agree`
					);
				}
			}
		}
	}
});

test('text-option World games keep the answer as a localized word', () => {
	const ids = [
		'seasons',
		'weather',
		'body-parts',
		'day-night',
		'land-water-air',
		'plant-animal',
		'sink-float',
		'five-senses',
		'day-night-animal',
		...CLASSIFY_B_GAMES.map((game) => game.id)
	];
	for (const game of buildWorld('en', ids)) {
		for (const level of game.levels) {
			for (const round of level.rounds) {
				for (const option of round.payload.payload.options) {
					assert.equal(option.art, null, `${round.id}: text option art`);
					assertNonEmpty(option.label, `${round.id}: text option label`);
					assert.equal(option.accessibilityLabel, option.label);
				}
			}
		}
	}
});

test('animal-homes shows the animal with home options, or the home with animal options', () => {
	const [game] = buildWorld('en', ['animal-homes']);
	const messages = readMessages('en');
	let animalToHome = 0;
	let homeToAnimal = 0;

	for (const level of game.levels) {
		for (const round of level.rounds) {
			const sceneKey = round.scene.assetKey;
			const options = round.payload.payload.options;
			const optionKeys = options.map((option) => option.art?.key ?? '');
			for (const option of options) {
				const [, , value] = /^(homeanimal|home)\.([a-z]+)$/.exec(option.art.key);
				assert.equal(
					option.label,
					messages[`homes_${value}`],
					`${round.id}: the web prints the home/animal word`
				);
				assert.equal(option.accessibilityLabel, option.label, `${round.id}: accessible name`);
			}
			if (/^homeanimal\./.test(sceneKey)) {
				animalToHome += 1;
				assert.ok(
					optionKeys.every((key) => /^home\./.test(key) && !/^homeanimal\./.test(key)),
					`${round.id}: home picture options`
				);
			} else {
				homeToAnimal += 1;
				assert.match(sceneKey, /^home\./, `${round.id}: home scene`);
				assert.ok(
					optionKeys.every((key) => /^homeanimal\./.test(key)),
					`${round.id}: animal picture options`
				);
			}
		}
	}

	assert.ok(animalToHome > 0, 'some rounds ask where the animal lives');
	assert.ok(homeToAnimal > 0, 'some rounds ask who lives in the home');
});

test('the world partial pack is separate from the numbers, letters and logic packs', () => {
	assert.match(worldContentPath('en'), /world\.en\.json$/);
	assert.match(contentPath('en'), /content\.en\.json$/);
	assert.match(lettersContentPath('en'), /letters\.en\.json$/);
	assert.match(logicContentPath('en'), /logic\.en\.json$/);
	assert.notEqual(worldContentPath('en'), contentPath('en'));
	assert.notEqual(worldContentPath('en'), lettersContentPath('en'));
	assert.notEqual(worldContentPath('en'), logicContentPath('en'));

	for (const locale of LOCALES) {
		const pack = buildWorldPack(locale);
		assert.equal(pack.schemaVersion, 1);
		assert.equal(pack.locale, locale);
		assert.deepEqual(
			pack.games.map((game) => game.id),
			MANIFEST_WORLD_IDS
		);
		assert.ok(pack.ui.values.level, `${locale}: level UI string`);
		assert.equal(pack.games.length, 28, `${locale}: 28-game World pack`);
	}

	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-world-'));
	try {
		const file = writeWorldPack('en', path.join(dir, 'world.en.json'));
		const written = JSON.parse(fs.readFileSync(file, 'utf8'));
		assert.equal(written.games.length, WORLD_GAME_IDS.length);
		assert.equal(fs.existsSync(path.join(dir, 'content.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'letters.en.json')), false);
		assert.equal(fs.existsSync(path.join(dir, 'logic.en.json')), false);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('Numbers, Letters, Logic and the manifest are unchanged by the World builder', () => {
	assert.equal(buildNumbers('en').length, 21);
	assert.equal(buildLetters('en').length, 16);
	assert.equal(buildLogic('en').length, 21);

	const manifest = buildManifest();
	assert.equal(manifest.schemaVersion, 1);
	assert.equal(Object.keys(manifest.games).length, 101);
	assert.equal(manifest.games['days-week'].kind, 'mixed');
	assert.equal(manifest.games.months.kind, 'mixed');
	assert.equal(manifest.games['what-time'].sceneLayout, 'clock');
	assert.equal(manifest.games.seasons.artComponent, 'SeasonArt');

	for (const game of buildWorld('en')) {
		assert.equal(game.kind, GAME_SPECS[game.id].kind, `${game.id}: kind after building`);
	}
});
