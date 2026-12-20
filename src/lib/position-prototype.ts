/**
 * THROWAWAY PROTOTYPE — First or last redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * POSITION_LEVELS + pickRounds + indexFor:
 *   A Picnic fruit row (pr-) — gingham picnic blanket, wooden platter of fruit.
 *   B Market fruit shelf (ms-) — sunny market stall, wooden tray on the counter.
 *   C Bunny's fruit row (vr-) — sunny garden, hanging baskets on a trellis.
 * Reuses only the shared FruitArt (10 approved realistic fruit.* stickers),
 * BunnyFace (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	POSITION_LEVELS,
	POSITION_ROUNDS,
	indexFor,
	type PositionLevelConfig,
	type Spot
} from './position.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pr' | 'ms' | 'vr';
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
		prefix: 'pr',
		label: 'Picnic fruit row',
		tagline: 'Tap the first, last, middle or second fruit on the picnic platter',
		subtitle:
			'A sunny gingham picnic blanket with a long wooden platter of fruit, a hamper, flowers, butterflies and Bunny as guest. Tap the fruit in the named place.',
		doneTitle: 'Picnic row complete!',
		doneSubtitle: 'Every fruit found its place.',
		helperIdle: 'Tap the fruit on the picnic platter in the named place.',
		helperWrong: 'Not that one — look at the row and try again!'
	},
	{
		key: 'B',
		prefix: 'ms',
		label: 'Market fruit shelf',
		tagline: 'Tap the fruit in the named place on the market shelf',
		subtitle:
			'A sunny market stall with a striped awning, bunting, crates, a wooden counter and Bunny as shopkeeper. Tap the fruit in the named place on the shelf tray.',
		doneTitle: 'Market shelf complete!',
		doneSubtitle: 'Every fruit found its place.',
		helperIdle: 'Tap the fruit on the market shelf in the named place.',
		helperWrong: 'Not that one — check the shelf and try again!'
	},
	{
		key: 'C',
		prefix: 'vr',
		label: "Bunny's fruit row",
		tagline: "Tap the fruit in the named place in Bunny's garden row",
		subtitle:
			"A sunny garden with a wooden trellis, hanging baskets of fruit and Bunny as gardener. Tap the fruit in the named place in Bunny's garden row.",
		doneTitle: 'Garden row complete!',
		doneSubtitle: 'Every fruit found its place.',
		helperIdle: "Tap the fruit in Bunny's garden row in the named place.",
		helperWrong: 'Not that one — count along the row and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow / pointer shown on the chosen fruit for each named place. */
export const SPOT_ARROW: Record<Spot, string> = {
	first: '←',
	last: '→',
	middle: '↓',
	second: '••'
};

export const DEMO_FRUITS: FruitId[] = [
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
];

export const TOTAL_HONEY_PIPS = POSITION_ROUNDS;

export interface PositionDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	length: number;
	ask: Spot;
	answerIndex: number;
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each asking an allowed place. */
const DEMO_SPECS: Array<{ id: number; level: number; ask: Spot }> = [
	{ id: 1, level: 1, ask: 'first' },
	{ id: 2, level: 4, ask: 'last' },
	{ id: 3, level: 7, ask: 'middle' },
	{ id: 4, level: 10, ask: 'second' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function demoBoard(spec: { id: number; level: number; ask: Spot }): PositionDemoBoard {
	const config: PositionLevelConfig | undefined = POSITION_LEVELS.find(
		(entry) => entry.level === spec.level
	);
	if (!config) throw new Error(`Missing POSITION_LEVELS entry for level ${spec.level}`);
	if (!config.asks.includes(spec.ask)) {
		throw new Error(`Level ${spec.level} does not ask for ${spec.ask}`);
	}
	if (spec.ask === 'middle' && config.length % 2 === 0) {
		throw new Error(`Level ${spec.level} needs an odd length for the middle place`);
	}
	const answerIndex = indexFor(spec.ask, config.length);
	return {
		id: spec.id,
		level: config.level,
		fruit: config.fruit,
		length: config.length,
		ask: spec.ask,
		answerIndex,
		label: `Level ${config.level} · ${config.fruit} · length ${config.length} · ${spec.ask} → #${answerIndex + 1}`
	};
}

export const DEMO_BOARDS: PositionDemoBoard[] = DEMO_SPECS.map(demoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}
