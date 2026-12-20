/**
 * Throwaway prototype data for "Complete the set" round 1 (3 mechanics).
 * One shared rule set (`complete-set.ts`): two matching pictures are shown and
 * the child taps the picture that completes the 3-of-a-kind. Four fixed demo
 * boards mirror levels 1 / 4 / 7 / 10 of SET_LEVELS and are built once by
 * pickRounds(config) so pool / optionCount / uniqueness stay honest.
 * No new art or message keys: faces reuse SetFaceArt, shared BunnyFace (happy)
 * and FruitArt only.
 */

import type { FruitId } from './count-fruit.js';
import {
	SET_LEVELS,
	pickRounds,
	type CompleteSetLevelConfig,
	type CompleteSetRound,
	type SetFaceId
} from './complete-set.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypePrefix = 'tp' | 'ms' | 'tw';

export const PROTOTYPE_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

export const HOLD_MS = 1040;
export const WRONG_MS = 900;
export const TOTAL_DEMO_BOARDS = 4;
export const TOTAL_HONEY_PIPS = 3;

/** The 10 shared realistic `fruit.*` stickers already shipped in the game. */
export const DEMO_FRUITS = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
] as const satisfies readonly FruitId[];

export type DemoFruit = (typeof DEMO_FRUITS)[number];

export function fruitArtKey(fruit: DemoFruit): string {
	return `fruit.${fruit}`;
}

export interface DemoBoard extends CompleteSetRound {
	id: number;
	level: number;
	label: string;
}

function levelConfig(level: number): CompleteSetLevelConfig {
	const config = SET_LEVELS.find((entry) => entry.level === level);
	if (!config) throw new Error(`Missing SET_LEVELS entry for level ${level}`);
	return config;
}

/** Seeded LCG so the demo boards are deterministic across reloads. */
function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state * 1664525 + 1013904223) >>> 0;
		return state / 4294967296;
	};
}

/**
 * Build one demo board from a real SET_LEVELS config through pickRounds(), then
 * rotate the options so the matching answer is not always the first card.
 */
function buildDemoBoard(id: number, level: number, match: SetFaceId, seed: number): DemoBoard {
	const config = levelConfig(level);
	const rounds = pickRounds(config, seeded(seed));
	const round =
		rounds.find((entry) => entry.match === match) ??
		rounds[0] ??
		(() => {
			throw new Error('pickRounds returned no rounds');
		})();
	const wanted = round.options.filter((face) => face !== match);
	const answerIndex = Math.min(id - 1, round.options.length - 1);
	const options = [...wanted];
	options.splice(answerIndex, 0, match);
	return {
		id,
		level,
		label: `Level ${level} · shown ${round.shown.join(' ')} → answer ${round.answer} · options ${options.join(', ')}`,
		match: round.match,
		shown: round.shown,
		options,
		answer: round.answer
	};
}

/** Four demo boards mirroring levels 1 / 4 / 7 / 10 (optionCount 2 / 3 / 4 / 5). */
export const DEMO_BOARDS: DemoBoard[] = [
	buildDemoBoard(1, 1, 'apple', 38),
	buildDemoBoard(2, 4, 'banana', 137),
	buildDemoBoard(3, 7, 'star', 51),
	buildDemoBoard(4, 10, 'block', 4)
];

export interface PrototypeMechanicConfig {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	idle: string;
	wrong: string;
	doneTitle: string;
	doneSubtitle: string;
	prefix: PrototypePrefix;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanicConfig[] = [
	{
		key: 'A',
		label: 'Picnic trio plates',
		tagline: 'Tap the picture that completes the trio on the picnic plates',
		subtitle:
			'Two matching pictures sit on wooden plates. Tap the picture card that completes the trio.',
		idle: 'Tap the picture that completes the trio on the picnic plates.',
		wrong: 'Not the match — try another picture card.',
		doneTitle: 'Picnic trio complete!',
		doneSubtitle: 'Every set found its missing piece.',
		prefix: 'tp'
	},
	{
		key: 'B',
		label: "Bunny's market shelf",
		tagline: 'Tap the missing item that completes the set on the market shelf',
		subtitle:
			'Two matching items sit on the market shelf. Tap the missing item that completes the set.',
		idle: 'Tap the missing item that completes the set on the market shelf.',
		wrong: 'Not the match — try another item for the shelf.',
		doneTitle: 'Market shelf complete!',
		doneSubtitle: 'Every set found its missing piece.',
		prefix: 'ms'
	},
	{
		key: 'C',
		label: 'Toy-box workshop',
		tagline: 'Tap the third toy that completes the set on the workshop pegs',
		subtitle:
			'Two matching toys hang on the workshop pegs. Tap the third toy that completes the set.',
		idle: 'Tap the third toy that completes the set on the workshop pegs.',
		wrong: 'Not the match — try another toy for the peg.',
		doneTitle: 'Toy-box workshop complete!',
		doneSubtitle: 'Every set found its missing piece.',
		prefix: 'tw'
	}
];

export function isPrototypeKey(value: string | null | undefined): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanicConfig {
	return PROTOTYPE_MECHANICS.find((entry) => entry.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export { levelConfig as demoLevelConfig };
