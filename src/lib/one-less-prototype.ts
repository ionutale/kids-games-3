/**
 * THROWAWAY PROTOTYPE — One less redesign, round 2 (mechanics rework).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers.
 *   A Bunny's snack       — act it out: give one fruit to Bunny (drag or tap), then tap the wooden tag for one less.
 *   B One-less lift       — tower lift: ride down one floor (▼/▲) to the one-less floor, then ring the bell.
 *   C One-less stamp card — 3 × 3 number card: find the tile that is one less and stamp it with a honey star.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Bunny's snack",
		tagline: 'Give one fruit to Bunny, then tap the number that is one less',
		subtitle:
			'Count the fruit on the picnic plate, then give one to Bunny — drag it onto Bunny or just tap it. The plate leaves a dashed empty spot, the wooden number tags wake up, and you tap the tag that is one less.',
		doneTitle: "Bunny's snack complete!",
		doneSubtitle: 'Bunny munched one fruit on every board and every tag was one less.'
	},
	{
		key: 'B',
		label: 'One-less lift',
		tagline: 'Ride the tower lift down one floor and ring the bell',
		subtitle:
			'The cabin starts on the shown floor with its fruit pile aboard. Press ▼ to ride down one floor — or ▲ to go back up — then ring the brass bell on the floor that is one less.',
		doneTitle: 'One-less lift complete!',
		doneSubtitle: 'Every ride went one floor down and rang the bell in triumph.'
	},
	{
		key: 'C',
		label: 'One-less stamp card',
		tagline: 'Find the one-less tile on the 3 × 3 card and stamp it',
		subtitle:
			'The order card shows the fruit pile and “−1”. Find the wooden tile on the 3 × 3 card that is one less, then tap it to thump a honey star stamp onto it.',
		doneTitle: 'Stamp card complete!',
		doneSubtitle: 'Every order card got its honey star stamp on the one-less tile.'
	}
];

export interface OneLessDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	/** Fruit shown in the pile. */
	shown: number;
	/** One less than shown. */
	answer: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: OneLessDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: 3,
		answer: 2,
		options: [4, 2],
		label: 'Level 1 · apple · 3 → 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 5,
		answer: 4,
		options: [2, 4, 6],
		label: 'Level 4 · banana · 5 → 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 7,
		answer: 6,
		options: [5, 6, 8],
		label: 'Level 7 · lemon · 7 → 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 9,
		answer: 8,
		options: [7, 10, 8, 6],
		label: 'Level 10 · watermelon · 9 → 8'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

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

/** Deterministic 3 × 3 tile layouts (row-major) for C — One-less stamp card, keyed by board id. */
export const STAMP_LAYOUTS: Record<number, number[]> = {
	1: [7, 4, 2, 9, 5, 10, 8, 1, 6],
	2: [6, 1, 4, 9, 7, 2, 10, 8, 3],
	3: [5, 9, 8, 2, 6, 10, 4, 1, 3],
	4: [6, 8, 10, 2, 7, 4, 3, 1, 5]
};

export function stampLayout(boardId: number): number[] {
	return STAMP_LAYOUTS[boardId] ?? STAMP_LAYOUTS[1];
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function pluralFruit(fruit: FruitId): string {
	return `${fruit}s`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
