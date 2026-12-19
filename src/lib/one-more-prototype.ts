/**
 * THROWAWAY PROTOTYPE — One more redesign, round 1 (3 mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Orchard add-one basket — tap the number coin that is one more; the coin hops into the tag and one fruit hops into the +1 basket.
 *   B Ten-frame garden row   — drag (or tap) the number block that is one more into the +1 slot; the next ten-frame cell fills with one more fruit.
 *   C Bunny's next plate     — drag (or tap) the number card that is one more onto Bunny's next plate; one more fruit hops onto the plate and Bunny hops.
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
		label: 'Orchard add-one basket',
		tagline: 'Tap the number coin that is one more — one fruit hops into the +1 basket',
		subtitle:
			'Count the fruit in the orchard tray, then tap the round number coin that is one more. The right coin hops into the wooden tag and one more fruit hops into the wicker +1 basket.',
		doneTitle: 'Orchard basket complete!',
		doneSubtitle: 'Every tray got one more fruit in its basket.'
	},
	{
		key: 'B',
		label: 'Ten-frame garden row',
		tagline:
			'Drag the number block that is one more into the +1 slot and fill the next ten-frame cell',
		subtitle:
			'Count the fruit in the ten-frame crate, then drag the stone number block that is one more into the +1 slot — or just tap it. The right block slides in and one more fruit pops into the next cell.',
		doneTitle: 'Ten-frame garden complete!',
		doneSubtitle: 'Every ten-frame grew by one more fruit.'
	},
	{
		key: 'C',
		label: "Bunny's next plate",
		tagline: "Drag the number card that is one more onto Bunny's next plate for one more fruit",
		subtitle:
			"Count the fruit on the first plate, then drag the number card that is one more onto Bunny's next plate — or just tap it. The right card lands, one more fruit hops onto the plate and Bunny hops for joy.",
		doneTitle: "Bunny's picnic complete!",
		doneSubtitle: 'Bunny hopped for joy — one more fruit on every plate.'
	}
];

export interface OneMoreDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	fruitPlural: string;
	/** Fruit shown in the pile (one less than the answer). */
	shown: number;
	/** The number that is one more. */
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: OneMoreDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		fruitPlural: 'apples',
		shown: 1,
		answer: 2,
		options: [4, 2],
		label: 'Level 1 · apple · 1 + 1 = 2'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		fruitPlural: 'bananas',
		shown: 3,
		answer: 4,
		options: [4, 1, 6],
		label: 'Level 4 · banana · 3 + 1 = 4'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		fruitPlural: 'lemons',
		shown: 5,
		answer: 6,
		options: [8, 6, 7],
		label: 'Level 7 · lemon · 5 + 1 = 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		fruitPlural: 'watermelons',
		shown: 7,
		answer: 8,
		options: [9, 8, 10, 6],
		label: 'Level 10 · watermelon · 7 + 1 = 8'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
