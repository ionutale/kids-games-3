/**
 * THROWAWAY PROTOTYPE — One less redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers.
 *   A Orchard one-less cart — sunny market cart: tap the wooden number coin for one less; one fruit hops into the −1 basket.
 *   B Bunny's garden stall  — mint garden stall hosted by Bunny (shared realistic face.happy): drag or tap the number card for one less; the last fruit leaves a dashed spot on the plate.
 *   C Pond stepping stones  — lily pond with a numbered stone path: tap the stone one step back; the frog hops back one stone to it.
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
		label: 'Orchard one-less cart',
		tagline: 'Tap the wooden coin that is one less — one fruit hops into the −1 basket',
		subtitle:
			'Count the fruit in the wooden crate, then tap the wooden coin that shows one less. The right coin hops onto the tag, the last fruit hops into the −1 basket and the crate turns green.',
		doneTitle: 'Orchard cart complete!',
		doneSubtitle: 'Every wooden coin found one less.'
	},
	{
		key: 'B',
		label: "Bunny's garden stall",
		tagline: 'Drag or tap the number card that is one less for Bunny',
		subtitle:
			"Count the fruit on Bunny's plate, then drag the pastel card for one less onto Bunny's chalkboard — or just tap it. When it is right, the last fruit leaves a dashed “−1” spot and Bunny hops with joy.",
		doneTitle: "Bunny's stall complete!",
		doneSubtitle: 'Bunny hopped with joy at every one less.'
	},
	{
		key: 'C',
		label: 'Pond stepping stones',
		tagline: 'Hop the frog back one stone — tap the number that is one less',
		subtitle:
			'The frog sits on the shown number. Tap the stepping stone that is one step back: the frog hops back to it, one fruit hops onto the −1 lily pad, and a right stone blooms green.',
		doneTitle: 'Pond path complete!',
		doneSubtitle: 'The frog hopped back one stone every time.'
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
	/** Largest number on the path (C). */
	maxOption: number;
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
		maxOption: 4,
		label: 'Level 1 · apple · 3 → 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 5,
		answer: 4,
		options: [2, 4, 6],
		maxOption: 6,
		label: 'Level 4 · banana · 5 → 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 7,
		answer: 6,
		options: [5, 6, 8],
		maxOption: 8,
		label: 'Level 7 · lemon · 7 → 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 9,
		answer: 8,
		options: [7, 10, 8, 6],
		maxOption: 10,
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
