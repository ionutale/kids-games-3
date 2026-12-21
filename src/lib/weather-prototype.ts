/**
 * THROWAWAY PROTOTYPE — Weather redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * WEATHER_LEVELS + getWeatherLevel + pickRounds + WEATHER_ORDER:
 *   A Sky window (sw-) — cozy curtained window framing the scene, weather word cards on the sill.
 *   B Weather dial (wd-) — round brass dial with the scene in the hub, weather words on wedges.
 *   C Forecast shutters (fs-) — wooden forecast booth, scene on the sign, shutter doors with words.
 * Reuses only the shared WeatherArt (4 approved weather.* stickers), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	WEATHER_ORDER,
	WEATHER_ROUNDS,
	getWeatherLevel,
	pickRounds,
	type WeatherId,
	type WeatherRound
} from './weather.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sw' | 'wd' | 'fs';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sw',
		label: 'Sky window',
		tagline: 'Tap the weather word card on the windowsill to match the scene',
		subtitle:
			'A cozy room with curtained sky windows framing the weather scene and Bunny peeking in. Tap the weather word card on the sill that names the scene.',
		doneTitle: 'Sky window complete!',
		doneSubtitle: 'Every sky matched its weather word.',
		helperIdle: 'Look out of the sky window, then tap the weather word card on the sill.',
		helperWrong: 'Not that one — look at the sky and try the window cards again!'
	},
	{
		key: 'B',
		prefix: 'wd',
		label: 'Weather dial',
		tagline: 'Tap the matching weather wedge around the dial — the needle swings to it',
		subtitle:
			'A round brass weather dial with the scene in its hub and a weather word on every wedge. Tap the wedge that names the scene.',
		doneTitle: 'Weather dial complete!',
		doneSubtitle: 'Every sky matched its weather wedge.',
		helperIdle: 'Look at the scene in the middle of the dial, then tap the matching weather wedge.',
		helperWrong: 'Not that wedge — check the scene and try the dial again!'
	},
	{
		key: 'C',
		prefix: 'fs',
		label: 'Forecast shutters',
		tagline: 'Tap the forecast shutter that names the weather — the right one swings open',
		subtitle:
			'A little wooden forecast booth with the weather scene on its sign and shutter doors carrying every weather word. Tap the shutter that names the scene.',
		doneTitle: 'Forecast shutters complete!',
		doneSubtitle: 'Every shutter opened on the right weather.',
		helperIdle: 'Look at the forecast sign, then tap the shutter with the matching weather word.',
		helperWrong: 'Not that shutter — check the scene and try the forecast booth again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_WEATHERS: WeatherId[] = [...WEATHER_ORDER];

export const TOTAL_HONEY_PIPS = WEATHER_ROUNDS;

export interface WeatherDemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}

export interface WeatherDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	weather: WeatherId;
	answer: WeatherId;
	options: WeatherId[];
	optionCount: number;
	tight: boolean;
	answerIndex: number;
	label: string;
}

/**
 * One board per mirror level (1, 4, 7, 10) with seeded rounds: the four boards
 * show sunny, rainy, snowy and cloudy once each across 2, 3, 3 and 4 options.
 */
export const DEMO_SPECS: WeatherDemoSpec[] = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0 },
	{ id: 2, level: 4, seed: 5, roundIndex: 2 },
	{ id: 3, level: 7, seed: 7, roundIndex: 2 },
	{ id: 4, level: 10, seed: 4, roundIndex: 0 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG (mulberry32) so seeded demo rounds stay stable across reloads. */
export function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Neighboring weathers in WEATHER_ORDER — the wrong options on tight levels. */
export function neighborWeathers(weather: WeatherId): WeatherId[] {
	const index = WEATHER_ORDER.indexOf(weather);
	return [
		WEATHER_ORDER[(index + 3) % WEATHER_ORDER.length],
		WEATHER_ORDER[(index + 1) % WEATHER_ORDER.length]
	];
}

/** Validated demo board built from the real level config + seeded round generator. */
function demoBoard(spec: WeatherDemoSpec): WeatherDemoBoard {
	const config = getWeatherLevel(spec.level);
	if (!config) throw new Error(`Missing WEATHER_LEVELS entry for level ${spec.level}`);
	const rounds: WeatherRound[] = pickRounds(config, seeded(spec.seed));
	const round = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${config.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	if (round.answer !== round.weather) {
		throw new Error(`Round ${spec.id}: answer ${round.answer} must match scene ${round.weather}`);
	}
	if (!config.weathers.includes(round.weather)) {
		throw new Error(`Round ${spec.id}: weather ${round.weather} is not in level ${config.level}`);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`Round ${spec.id}: ${round.options.length} options, level ${config.level} asks for ${config.optionCount}`
		);
	}
	if (new Set(round.options).size !== round.options.length) {
		throw new Error(`Round ${spec.id}: duplicate options in ${round.options.join(',')}`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Round ${spec.id}: options miss the answer ${round.answer}`);
	}
	if (!round.options.every((weather) => config.weathers.includes(weather))) {
		throw new Error(`Round ${spec.id}: options leave level weathers ${config.weathers.join(',')}`);
	}
	if (config.tight) {
		const near = neighborWeathers(round.answer).filter((weather) =>
			config.weathers.includes(weather)
		);
		if (!near.every((weather) => round.options.includes(weather))) {
			throw new Error(
				`Round ${spec.id}: tight level ${config.level} needs its neighbor wrong options`
			);
		}
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0)
		throw new Error(`Round ${spec.id}: answer ${round.answer} has no option index`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		weather: round.weather,
		answer: round.answer,
		options: [...round.options],
		optionCount: config.optionCount,
		tight: config.tight,
		answerIndex,
		label: `Level ${config.level} · ${round.weather} · ${config.optionCount} options · answer ${round.answer} → #${answerIndex + 1}`
	};
}

export const DEMO_BOARDS: WeatherDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Self-check for the demo boards: mirrors the ladder, covers all four weathers and keeps every option valid. */
export function validateDemoBoards(boards: WeatherDemoBoard[] = DEMO_BOARDS): {
	ok: boolean;
	errors: string[];
} {
	const errors: string[] = [];
	if (boards.length !== DEMO_SPECS.length) errors.push(`expected ${DEMO_SPECS.length} boards`);
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== DEMO_SPECS.map((spec) => spec.level).join(',')) errors.push(`levels ${levels}`);
	const covered = new Set(boards.map((board) => board.weather));
	if (DEMO_WEATHERS.some((weather) => !covered.has(weather)))
		errors.push('not every weather shown');
	if (new Set(boards.map((board) => board.id)).size !== boards.length)
		errors.push('duplicate board ids');
	for (const board of boards) {
		const config = getWeatherLevel(board.level);
		if (!config) {
			errors.push(`board ${board.id}: missing level ${board.level}`);
			continue;
		}
		if (board.answer !== board.weather) errors.push(`board ${board.id}: answer != scene`);
		if (board.options.length !== config.optionCount) errors.push(`board ${board.id}: option count`);
		if (new Set(board.options).size !== board.options.length)
			errors.push(`board ${board.id}: duplicates`);
		if (!board.options.includes(board.answer)) errors.push(`board ${board.id}: answer missing`);
		if (board.options[board.answerIndex] !== board.answer)
			errors.push(`board ${board.id}: answerIndex`);
		if (!board.options.every((weather) => config.weathers.includes(weather))) {
			errors.push(`board ${board.id}: option outside level weathers`);
		}
		if (config.tight) {
			const near = neighborWeathers(board.answer).filter((weather) =>
				config.weathers.includes(weather)
			);
			if (!near.every((weather) => board.options.includes(weather))) {
				errors.push(`board ${board.id}: tight neighbors`);
			}
		}
	}
	return { ok: errors.length === 0, errors };
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Existing localized message key for a weather word (weather_sunny, ...). */
export function weatherMessageKey(weather: WeatherId): `weather_${WeatherId}` {
	return `weather_${weather}`;
}

/** Existing shared sticker key for a weather scene (weather.sunny, ...). */
export function weatherArtKey(weather: WeatherId): string {
	return `weather.${weather}`;
}

/** Option index of the answer on a demo board. */
export function optionIndex(board: WeatherDemoBoard, weather: WeatherId): number {
	return board.options.indexOf(weather);
}
