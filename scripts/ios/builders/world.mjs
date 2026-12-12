/**
 * Native round builders for the World games.
 *
 * Each entry in `WORLD_BUILDERS` turns one web game's pure rules into the
 * Swift `GameContent` JSON contract. `WORLD_GAME_IDS` is derived from the
 * registry, so the pack writer and tests pick up a new game automatically.
 *
 * All 28 World games are implemented here, in manifest order: the 14 classify
 * games (one picture scene, two word answers), the two mixed day/month games,
 * the what-time clocks, the heavy/light scale and the picture-answer games.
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

import { getSeasonLevel, pickRounds as pickSeasonRounds } from '../../../src/lib/seasons.ts';
import { getWeatherLevel, pickRounds as pickWeatherRounds } from '../../../src/lib/weather.ts';
import { getTimeLevel, pickRounds as pickTimeRounds } from '../../../src/lib/what-time.ts';
import { getDaysLevel, pickRounds as pickDaysRounds } from '../../../src/lib/days-week.ts';
import { getMonthsLevel, pickRounds as pickMonthsRounds } from '../../../src/lib/months.ts';
import { getBodyLevel, pickRounds as pickBodyRounds } from '../../../src/lib/body-parts.ts';
import { getHomeLevel, pickRounds as pickHomeRounds } from '../../../src/lib/animal-homes.ts';
import { getDayNightLevel, pickRounds as pickDayNightRounds } from '../../../src/lib/day-night.ts';
import {
	getLandWaterAirLevel,
	pickRounds as pickLandWaterAirRounds
} from '../../../src/lib/land-water-air.ts';
import {
	getPlantAnimalLevel,
	pickRounds as pickPlantAnimalRounds
} from '../../../src/lib/plant-animal.ts';
import {
	getSinkFloatLevel,
	pickRounds as pickSinkFloatRounds
} from '../../../src/lib/sink-float.ts';
import {
	getFiveSensesLevel,
	pickRounds as pickFiveSensesRounds
} from '../../../src/lib/five-senses.ts';
import {
	getDayNightAnimalLevel,
	pickRounds as pickDayNightAnimalRounds
} from '../../../src/lib/day-night-animal.ts';
import { getPlaceLevel, pickRounds as pickPlaceRounds } from '../../../src/lib/map-places.ts';
import {
	getLivingNonlivingLevel,
	pickRounds as pickLivingNonlivingRounds
} from '../../../src/lib/living-nonliving.ts';
import {
	getMagnetOrNotLevel,
	pickRounds as pickMagnetOrNotRounds
} from '../../../src/lib/magnet-or-not.ts';
import {
	getSolidLiquidLevel,
	pickRounds as pickSolidLiquidRounds
} from '../../../src/lib/solid-liquid.ts';
import {
	correctSide,
	getWeightLevel,
	pickRounds as pickWeightRounds
} from '../../../src/lib/heavy-light.ts';
import {
	getObjectSizeLevel,
	pickRounds as pickObjectSizeRounds
} from '../../../src/lib/object-size.ts';
import { getHardSoftLevel, pickRounds as pickHardSoftRounds } from '../../../src/lib/hard-soft.ts';
import {
	getRoughSmoothLevel,
	pickRounds as pickRoughSmoothRounds
} from '../../../src/lib/rough-smooth.ts';
import { getWetDryLevel, pickRounds as pickWetDryRounds } from '../../../src/lib/wet-dry.ts';
import { getHotColdLevel, pickRounds as pickHotColdRounds } from '../../../src/lib/hot-cold.ts';
import {
	getFullEmptyLevel,
	pickRounds as pickFullEmptyRounds
} from '../../../src/lib/full-empty.ts';
import {
	getLoudQuietLevel,
	pickRounds as pickLoudQuietRounds
} from '../../../src/lib/loud-quiet.ts';
import { getNewOldLevel, pickRounds as pickNewOldRounds } from '../../../src/lib/new-old.ts';
import { getPushPullLevel, pickRounds as pickPushPullRounds } from '../../../src/lib/push-pull.ts';
import {
	getOpenClosedLevel,
	pickRounds as pickOpenClosedRounds
} from '../../../src/lib/open-closed.ts';

/**
 * The manifest layouts the whole World area is allowed to render. Every layout
 * is read from `GAME_SPECS[id].sceneLayout`; anything else fails loudly.
 */
const WORLD_SCENE_LAYOUTS = new Set(['clock', 'image', 'itemRow', 'scale']);

function assertWorldSceneLayout(id, spec) {
	if (!WORLD_SCENE_LAYOUTS.has(spec.sceneLayout)) {
		throw new Error(
			`Game '${id}' uses scene layout '${spec.sceneLayout}'; World supports ` +
				[...WORLD_SCENE_LAYOUTS].join(', ')
		);
	}
}

/** Every World scene takes its layout from the manifest, never a literal. */
function worldScene(spec, items) {
	return scene(spec.sceneLayout, items);
}

/**
 * An `image` scene resolves one exported asset instead of drawing items. It has
 * no scene items: the picture options live in the payload, never in the scene
 * (otherwise the answer would be drawn twice, or spoiled).
 */
function imageScene(id, spec, assetKey) {
	if (spec.sceneLayout !== 'image') {
		throw new Error(`Game '${id}' must use the image layout for '${assetKey}'`);
	}
	if (typeof assetKey !== 'string' || assetKey.length === 0) {
		throw new Error(`Game '${id}' image scene needs a non-empty asset key`);
	}
	return { ...worldScene(spec, []), assetKey };
}

function rowPosition(index, count) {
	return Number(((index + 0.5) / count).toFixed(4));
}

/** Text answers carry the visible word and the same accessible name. */
function textOption(prefix, value, label) {
	return { id: `${prefix}-${value}`, label, art: null, accessibilityLabel: label };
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

function seasonLabel(locale, season) {
	return message(locale, `season_${season}`);
}

function weatherLabel(locale, weather) {
	return message(locale, `weather_${weather}`);
}

function bodyLabel(locale, part) {
	return message(locale, `body_${part}`);
}

function senseLabel(locale, sense) {
	return message(locale, `senses_${sense}`);
}

function dayNightLabel(locale, value) {
	return message(locale, `daynight_${value}`);
}

function dnaLabel(locale, value) {
	return message(locale, `dna_${value}`);
}

function animalLabel(locale, animal) {
	return message(locale, `homes_${animal}`);
}

function homeLabel(locale, home) {
	return message(locale, `homes_${home}`);
}

function habitatLabel(locale, habitat) {
	return message(locale, `habitat_${habitat}`);
}

function plantAnimalLabel(locale, value) {
	return message(locale, `plantani_${value}`);
}

function sinkFloatLabel(locale, value) {
	return message(locale, `sinkfloat_${value}`);
}

function placeLabel(locale, place) {
	return message(locale, `map_${place}`);
}

function calendarLabel(locale, keyPrefix, value) {
	return message(locale, `${keyPrefix}_${value}`);
}

/**
 * What-time clocks are drawn natively (Task 13), so the clock scene carries the
 * hands and the day-part cue as labelled items instead of one flat image.
 * The web model is whole-hour clocks: `minute` is always 0.
 */
function clockScene(spec, round) {
	if (spec.sceneLayout !== 'clock') {
		throw new Error("what-time must use the 'clock' scene layout");
	}
	return worldScene(spec, [
		{ id: 'hour', label: String(round.hour) },
		{ id: 'minute', label: '0' },
		{ id: 'part', label: round.part }
	]);
}

function buildSeasons(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSeasonLevel(level);
		if (!config) throw new Error(`seasons has no level ${level}`);
		const rounds = pickSeasonRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'season_prompt'),
				hint: message(locale, 'season_hint'),
				scene: imageScene(id, spec, `season.${round.season}`),
				payload: choicePayload(
					round.options.map((season) => textOption('season', season, seasonLabel(locale, season))),
					`season-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildWeather(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getWeatherLevel(level);
		if (!config) throw new Error(`weather has no level ${level}`);
		const rounds = pickWeatherRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'weather_prompt'),
				hint: message(locale, 'weather_hint'),
				scene: imageScene(id, spec, `weather.${round.weather}`),
				payload: choicePayload(
					round.options.map((weather) =>
						textOption('weather', weather, weatherLabel(locale, weather))
					),
					`weather-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildWhatTime(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getTimeLevel(level);
		if (!config) throw new Error(`what-time has no level ${level}`);
		const rounds = pickTimeRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const hourMode = round.mode === 'hour';
			const options = round.options.map((value) =>
				hourMode
					? textOption('hour', value, value)
					: textOption('part', value, message(locale, `time_${value}`))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, hourMode ? 'time_prompt_hour' : 'time_prompt_part'),
				hint: message(locale, hourMode ? 'time_hint_hour' : 'time_hint_part'),
				scene: clockScene(spec, round),
				payload: choicePayload(options, `${hourMode ? 'hour' : 'part'}-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Days and months are the two mixed games: levels 1–5 ask the next day/month
 * with a choice payload; levels 6–10 fill the board with a sequence payload.
 * The fill tray is the web's scrambled `tray` (the blanks, sometimes with one
 * decoy), `correctOrder` lists the blanks in board order, and `slots` is the
 * whole week/year board. The scene always shows what the child is looking at.
 */
function buildCalendar(locale, id, spec, { keyPrefix, getConfig, pickRounds }) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getConfig(level);
		if (!config) throw new Error(`${id} has no level ${level}`);
		const rounds = pickRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			if (round.mode === 'next') {
				const slots = round.shown.length + 1;
				const items = round.shown.map((value, index) => ({
					id: `shown-${keyPrefix}-${value}`,
					label: calendarLabel(locale, keyPrefix, value),
					x: rowPosition(index, slots),
					y: 0.45
				}));
				items.push({
					id: 'blank',
					label: '?',
					x: rowPosition(round.shown.length, slots),
					y: 0.45
				});

				return makeRound({
					gameId: id,
					level,
					roundIndex,
					prompt: message(locale, `${keyPrefix}s_prompt`),
					hint: message(locale, `${keyPrefix}s_hint`),
					scene: worldScene(spec, items),
					payload: choicePayload(
						round.options.map((value) =>
							textOption(keyPrefix, value, calendarLabel(locale, keyPrefix, value))
						),
						`${keyPrefix}-${round.answer}`
					)
				});
			}

			const board = round.board.map((value, index) => ({
				id: `board-${keyPrefix}-${value}`,
				label: round.blanks.includes(value) ? '?' : calendarLabel(locale, keyPrefix, value),
				x: rowPosition(index, round.board.length),
				y: 0.45
			}));
			const correctOrder = round.board.filter((value) => round.blanks.includes(value));

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, `${keyPrefix}s_fill_prompt`),
				hint: message(locale, `${keyPrefix}s_fill_hint`),
				scene: worldScene(spec, board),
				payload: sequencePayload(
					round.tray.map((value) => ({
						id: value,
						label: calendarLabel(locale, keyPrefix, value),
						art: null
					})),
					correctOrder,
					'fill',
					[...round.board]
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildDaysWeek(locale, id, spec) {
	return buildCalendar(locale, id, spec, {
		keyPrefix: 'day',
		getConfig: getDaysLevel,
		pickRounds: pickDaysRounds
	});
}

function buildMonths(locale, id, spec) {
	return buildCalendar(locale, id, spec, {
		keyPrefix: 'month',
		getConfig: getMonthsLevel,
		pickRounds: pickMonthsRounds
	});
}

function buildBodyParts(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getBodyLevel(level);
		if (!config) throw new Error(`body-parts has no level ${level}`);
		const rounds = pickBodyRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'body_prompt', { part: bodyLabel(locale, round.answer) }),
				hint: message(locale, 'body_hint'),
				// BodyArt draws one figure; the words are the options.
				scene: imageScene(id, spec, 'body.figure'),
				payload: choicePayload(
					round.options.map((part) => textOption('body', part, bodyLabel(locale, part))),
					`body-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildAnimalHomes(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getHomeLevel(level);
		if (!config) throw new Error(`animal-homes has no level ${level}`);
		const rounds = pickHomeRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const toHome = round.mode === 'animal-to-home';
			const sceneAsset = toHome ? `homeanimal.${round.animal}` : `home.${round.home}`;
			const prompt = toHome
				? message(locale, 'homes_prompt_home', {
						animal: animalLabel(locale, round.animal)
					})
				: message(locale, 'homes_prompt_animal', { home: homeLabel(locale, round.home) });
			const options = toHome
				? round.options.map((home) =>
						pictureOption('home', home, `home.${home}`, homeLabel(locale, home))
					)
				: round.options.map((animal) =>
						pictureOption('animal', animal, `homeanimal.${animal}`, animalLabel(locale, animal))
					);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt,
				hint: message(locale, 'homes_hint'),
				scene: imageScene(id, spec, sceneAsset),
				payload: choicePayload(options, `${toHome ? 'home' : 'animal'}-${round.answer}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildDayNight(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getDayNightLevel(level);
		if (!config) throw new Error(`day-night has no level ${level}`);
		const rounds = pickDayNightRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'daynight_prompt'),
				hint: message(locale, 'daynight_hint'),
				scene: imageScene(id, spec, `daynight.${round.scene}`),
				payload: choicePayload(
					round.options.map((value) => textOption('daynight', value, dayNightLabel(locale, value))),
					`daynight-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildLandWaterAir(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getLandWaterAirLevel(level);
		if (!config) throw new Error(`land-water-air has no level ${level}`);
		const rounds = pickLandWaterAirRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'habitat_prompt'),
				hint: message(locale, 'habitat_hint'),
				scene: imageScene(id, spec, `landwaterair.${round.subject}`),
				payload: choicePayload(
					round.options.map((value) => textOption('habitat', value, habitatLabel(locale, value))),
					`habitat-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildPlantAnimal(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPlantAnimalLevel(level);
		if (!config) throw new Error(`plant-animal has no level ${level}`);
		const rounds = pickPlantAnimalRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'plantani_prompt'),
				hint: message(locale, 'plantani_hint'),
				scene: imageScene(id, spec, `plantanimal.${round.subject}`),
				payload: choicePayload(
					round.options.map((value) =>
						textOption('plantanimal', value, plantAnimalLabel(locale, value))
					),
					`plantanimal-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildSinkFloat(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getSinkFloatLevel(level);
		if (!config) throw new Error(`sink-float has no level ${level}`);
		const rounds = pickSinkFloatRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'sinkfloat_prompt'),
				hint: message(locale, 'sinkfloat_hint'),
				scene: imageScene(id, spec, `sinkfloat.${round.object}`),
				payload: choicePayload(
					round.options.map((value) =>
						textOption('sinkfloat', value, sinkFloatLabel(locale, value))
					),
					`sinkfloat-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildFiveSenses(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getFiveSensesLevel(level);
		if (!config) throw new Error(`five-senses has no level ${level}`);
		const rounds = pickFiveSensesRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'senses_prompt'),
				hint: message(locale, 'senses_hint'),
				scene: imageScene(id, spec, `senses.${round.cue}`),
				payload: choicePayload(
					round.options.map((value) => textOption('sense', value, senseLabel(locale, value))),
					`sense-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

function buildDayNightAnimal(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getDayNightAnimalLevel(level);
		if (!config) throw new Error(`day-night-animal has no level ${level}`);
		const rounds = pickDayNightAnimalRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'dna_prompt'),
				hint: message(locale, 'dna_hint'),
				scene: imageScene(id, spec, `batch.day-night-animal.${round.scene}`),
				payload: choicePayload(
					round.options.map((value) => textOption('dna', value, dnaLabel(locale, value))),
					`dna-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Map/places names a place in the prompt and draws the answers as picture
 * cards, so the scene is a neutral map backdrop: putting the answer place in
 * the scene would spoil the round.
 */
function buildMapPlaces(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getPlaceLevel(level);
		if (!config) throw new Error(`map-places has no level ${level}`);
		const rounds = pickPlaceRounds(config, rand);

		return rounds.map((round, roundIndex) =>
			makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, 'map_prompt', { place: placeLabel(locale, round.answer) }),
				hint: message(locale, 'map_hint'),
				scene: imageScene(id, spec, 'scene.map-places'),
				payload: choicePayload(
					round.options.map((place) => {
						const label = placeLabel(locale, place);
						return {
							id: `place-${place}`,
							label,
							art: { key: `place.${place}` },
							accessibilityLabel: label
						};
					}),
					`place-${round.answer}`
				)
			})
		);
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * The 13 World B classify games share one web shape: a shuffled scene list,
 * two answer ids and a picture per scene. Only the message keys, the scene
 * namespace and the answer prefix differ, so one table drives all of them.
 * The namespaces follow the web components: `BatchSceneArt` keeps its
 * `batch.<game>.<scene>` keys, while the dedicated art components use their
 * own namespace (`wetdry.`, `hotcold.`, `openclosed.`).
 */
const CLASSIFY_GAMES = {
	'living-nonliving': {
		sceneField: 'scene',
		scenePrefix: 'batch.living-nonliving',
		optionPrefix: 'living',
		promptKey: 'living_prompt',
		hintKey: 'living_hint',
		optionKeys: { living: 'living_living', nonliving: 'living_nonliving' }
	},
	'magnet-or-not': {
		sceneField: 'scene',
		scenePrefix: 'batch.magnet-or-not',
		optionPrefix: 'magnet',
		promptKey: 'magnet_prompt',
		hintKey: 'magnet_hint',
		optionKeys: { magnet: 'magnet_yes', not: 'magnet_no' }
	},
	'solid-liquid': {
		sceneField: 'scene',
		scenePrefix: 'batch.solid-liquid',
		optionPrefix: 'solid',
		promptKey: 'solidliq_prompt',
		hintKey: 'solidliq_hint',
		optionKeys: { solid: 'solidliq_solid', liquid: 'solidliq_liquid' }
	},
	'object-size': {
		sceneField: 'scene',
		scenePrefix: 'batch.object-size',
		optionPrefix: 'size',
		promptKey: 'objsize_prompt',
		hintKey: 'objsize_hint',
		optionKeys: { big: 'objsize_big', small: 'objsize_small' }
	},
	'hard-soft': {
		sceneField: 'scene',
		scenePrefix: 'batch.hard-soft',
		optionPrefix: 'hard',
		promptKey: 'hardsoft_prompt',
		hintKey: 'hardsoft_hint',
		optionKeys: { hard: 'hardsoft_hard', soft: 'hardsoft_soft' }
	},
	'rough-smooth': {
		sceneField: 'scene',
		scenePrefix: 'batch.rough-smooth',
		optionPrefix: 'rough',
		promptKey: 'roughsmooth_prompt',
		hintKey: 'roughsmooth_hint',
		optionKeys: { rough: 'roughsmooth_rough', smooth: 'roughsmooth_smooth' }
	},
	'wet-dry': {
		sceneField: 'scene',
		scenePrefix: 'wetdry',
		optionPrefix: 'wetdry',
		promptKey: 'wetdry_prompt',
		hintKey: 'wetdry_hint',
		optionKeys: { wet: 'wetdry_wet', dry: 'wetdry_dry' }
	},
	'hot-cold': {
		sceneField: 'scene',
		scenePrefix: 'hotcold',
		optionPrefix: 'hotcold',
		promptKey: 'hotcold_prompt',
		hintKey: 'hotcold_hint',
		optionKeys: { hot: 'hotcold_hot', cold: 'hotcold_cold' }
	},
	'full-empty': {
		sceneField: 'scene',
		scenePrefix: 'batch.full-empty',
		optionPrefix: 'fullempty',
		promptKey: 'fullempty_prompt',
		hintKey: 'fullempty_hint',
		optionKeys: { full: 'fullempty_full', empty: 'fullempty_empty' }
	},
	'loud-quiet': {
		sceneField: 'scene',
		scenePrefix: 'batch.loud-quiet',
		optionPrefix: 'loudquiet',
		promptKey: 'loudquiet_prompt',
		hintKey: 'loudquiet_hint',
		optionKeys: { loud: 'loudquiet_loud', quiet: 'loudquiet_quiet' }
	},
	'new-old': {
		sceneField: 'scene',
		scenePrefix: 'batch.new-old',
		optionPrefix: 'newold',
		promptKey: 'newold_prompt',
		hintKey: 'newold_hint',
		optionKeys: { new: 'newold_new', old: 'newold_old' }
	},
	'push-pull': {
		sceneField: 'scene',
		scenePrefix: 'batch.push-pull',
		optionPrefix: 'pushpull',
		promptKey: 'pushpull_prompt',
		hintKey: 'pushpull_hint',
		optionKeys: { push: 'pushpull_push', pull: 'pushpull_pull' }
	},
	'open-closed': {
		sceneField: 'subject',
		scenePrefix: 'openclosed',
		optionPrefix: 'openclosed',
		promptKey: 'openclosed_prompt',
		hintKey: 'openclosed_hint',
		optionKeys: { open: 'openclosed_open', closed: 'openclosed_closed' }
	}
};

function buildClassify(locale, id, spec, config) {
	if (!config) throw new Error(`No classify config for '${id}'`);
	const levels = buildLevels(id, (level, rand) => {
		const levelConfig = config.getConfig(level);
		if (!levelConfig) throw new Error(`${id} has no level ${level}`);
		const rounds = config.pickRounds(levelConfig, rand);

		return rounds.map((round, roundIndex) => {
			const sceneValue = round[config.sceneField];
			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: message(locale, config.promptKey),
				hint: message(locale, config.hintKey),
				scene: imageScene(id, spec, `${config.scenePrefix}.${sceneValue}`),
				payload: choicePayload(
					round.options.map((value) =>
						textOption(config.optionPrefix, value, message(locale, config.optionKeys[value]))
					),
					`${config.optionPrefix}-${round.answer}`
				)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

function buildLivingNonliving(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['living-nonliving'],
		getConfig: getLivingNonlivingLevel,
		pickRounds: pickLivingNonlivingRounds
	});
}

function buildMagnetOrNot(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['magnet-or-not'],
		getConfig: getMagnetOrNotLevel,
		pickRounds: pickMagnetOrNotRounds
	});
}

function buildSolidLiquid(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['solid-liquid'],
		getConfig: getSolidLiquidLevel,
		pickRounds: pickSolidLiquidRounds
	});
}

function buildObjectSize(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['object-size'],
		getConfig: getObjectSizeLevel,
		pickRounds: pickObjectSizeRounds
	});
}

function buildHardSoft(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['hard-soft'],
		getConfig: getHardSoftLevel,
		pickRounds: pickHardSoftRounds
	});
}

function buildRoughSmooth(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['rough-smooth'],
		getConfig: getRoughSmoothLevel,
		pickRounds: pickRoughSmoothRounds
	});
}

function buildWetDry(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['wet-dry'],
		getConfig: getWetDryLevel,
		pickRounds: pickWetDryRounds
	});
}

function buildHotCold(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['hot-cold'],
		getConfig: getHotColdLevel,
		pickRounds: pickHotColdRounds
	});
}

function buildFullEmpty(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['full-empty'],
		getConfig: getFullEmptyLevel,
		pickRounds: pickFullEmptyRounds
	});
}

function buildLoudQuiet(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['loud-quiet'],
		getConfig: getLoudQuietLevel,
		pickRounds: pickLoudQuietRounds
	});
}

function buildNewOld(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['new-old'],
		getConfig: getNewOldLevel,
		pickRounds: pickNewOldRounds
	});
}

function buildPushPull(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['push-pull'],
		getConfig: getPushPullLevel,
		pickRounds: pickPushPullRounds
	});
}

function buildOpenClosed(locale, id, spec) {
	return buildClassify(locale, id, spec, {
		...CLASSIFY_GAMES['open-closed'],
		getConfig: getOpenClosedLevel,
		pickRounds: pickOpenClosedRounds
	});
}

/**
 * Heavy/light is the only scale game. The scene names both objects and the
 * side that would tip the balance down; `ask` carries the round's
 * heavier/lighter request. The web draws the two objects as picture piles, so
 * the two answers are those piles, each with the object's name on it.
 */
function heavyLabel(locale, object) {
	return message(locale, `heavy_${object}`);
}

function heavyPrompt(locale, ask) {
	if (ask === 'heavy') {
		return `${message(locale, 'heavy_prompt_lead')}${message(locale, 'heavy_prompt_word')}${message(locale, 'heavy_prompt_tail')}`;
	}
	return `${message(locale, 'heavy_light_prompt_lead')}${message(locale, 'heavy_light_prompt_word')}${message(locale, 'heavy_light_prompt_tail')}`;
}

function scaleScene(locale, spec, round, ask) {
	if (spec.sceneLayout !== 'scale') {
		throw new Error("heavy-light must use the 'scale' scene layout");
	}
	return worldScene(spec, [
		{
			id: 'left',
			art: { key: `weight.${round.left}` },
			label: heavyLabel(locale, round.left),
			x: 0.28,
			y: 0.68
		},
		{
			id: 'right',
			art: { key: `weight.${round.right}` },
			label: heavyLabel(locale, round.right),
			x: 0.72,
			y: 0.68
		},
		{ id: 'heavier', label: correctSide(round, 'heavy') },
		{ id: 'ask', label: ask }
	]);
}

function buildHeavyLight(locale, id, spec) {
	const levels = buildLevels(id, (level, rand) => {
		const config = getWeightLevel(level);
		if (!config) throw new Error(`heavy-light has no level ${level}`);
		const rounds = pickWeightRounds(config, rand);

		return rounds.map((round, roundIndex) => {
			const options = ['left', 'right'].map((side) =>
				pictureOption('side', side, `weight.${round[side]}`, heavyLabel(locale, round[side]))
			);

			return makeRound({
				gameId: id,
				level,
				roundIndex,
				prompt: heavyPrompt(locale, config.ask),
				hint: message(locale, 'heavy_hint'),
				scene: scaleScene(locale, spec, round, config.ask),
				payload: choicePayload(options, `side-${correctSide(round, config.ask)}`)
			});
		});
	});
	return buildGame(locale, { id, spec, levels });
}

/**
 * Per-game registry, in manifest order. Adding a builder here automatically
 * adds the game to `WORLD_GAME_IDS`; the pack writer and the tests iterate it.
 */
const WORLD_BUILDERS = {
	seasons: buildSeasons,
	weather: buildWeather,
	'what-time': buildWhatTime,
	'days-week': buildDaysWeek,
	months: buildMonths,
	'body-parts': buildBodyParts,
	'animal-homes': buildAnimalHomes,
	'day-night': buildDayNight,
	'land-water-air': buildLandWaterAir,
	'plant-animal': buildPlantAnimal,
	'sink-float': buildSinkFloat,
	'five-senses': buildFiveSenses,
	'day-night-animal': buildDayNightAnimal,
	'living-nonliving': buildLivingNonliving,
	'magnet-or-not': buildMagnetOrNot,
	'solid-liquid': buildSolidLiquid,
	'heavy-light': buildHeavyLight,
	'object-size': buildObjectSize,
	'hard-soft': buildHardSoft,
	'rough-smooth': buildRoughSmooth,
	'wet-dry': buildWetDry,
	'hot-cold': buildHotCold,
	'full-empty': buildFullEmpty,
	'loud-quiet': buildLoudQuiet,
	'new-old': buildNewOld,
	'push-pull': buildPushPull,
	'open-closed': buildOpenClosed,
	'map-places': buildMapPlaces
};

export const WORLD_GAME_IDS = Object.freeze(Object.keys(WORLD_BUILDERS));

export function buildWorldGame(locale, id) {
	const builder = WORLD_BUILDERS[id];
	if (!builder) throw new Error(`No World builder registered for '${id}'`);
	const spec = GAME_SPECS[id];
	if (!spec) throw new Error(`Game '${id}' is not in the manifest`);
	assertWorldSceneLayout(id, spec);
	return builder(locale, id, spec);
}

/**
 * Build the World games for one locale. Callers get every registered game
 * unless they pass an explicit id list.
 */
export function buildWorld(locale, gameIds = WORLD_GAME_IDS) {
	if (!SUPPORTED_LOCALES.includes(locale)) {
		throw new Error(`Unsupported locale '${locale}' (expected ${SUPPORTED_LOCALES.join(', ')})`);
	}
	const ids = [...gameIds];
	if (ids.length === 0) throw new Error('buildWorld needs at least one game id');
	for (const id of ids) {
		if (!WORLD_BUILDERS[id]) throw new Error(`No World builder registered for '${id}'`);
	}
	return ids.map((id) => buildWorldGame(locale, id));
}
