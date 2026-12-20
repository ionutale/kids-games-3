/**
 * THROWAWAY PROTOTYPE — Compare numbers redesign, round 1 (3 mechanics).
 *
 * Same four demo boards across all three mechanics, mirroring the level
 * ladder (levels 1, 4, 7 and 10) with bigger/smaller asks and widening
 * number ranges. Numbers are the stars; decorative counters reuse only the
 * 10 approved shared realistic fruit.* stickers (plus the shared realistic
 * bunny face.happy in A):
 *   A Bunny's see-saw meadow — tap the bigger/smaller number card; the see-saw dips to the bigger side.
 *   B Hungry crocodile river — tap the bigger/smaller number fish; the croc aims at the bigger fish.
 *   C Snail garden race — tap the bigger/smaller number snail; it slides toward the finish.
 * Never merged.
 */
import type { CompareAsk } from './compare-numbers.js';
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
		label: "Bunny's see-saw meadow",
		tagline: 'Tap the number that makes the see-saw tip the right way',
		subtitle:
			'Tap the bigger or smaller number card. The see-saw always dips toward the bigger number — even when you pick the smaller one!',
		doneTitle: 'See-saw meadow complete!',
		doneSubtitle: 'Every pair tipped the right way.'
	},
	{
		key: 'B',
		label: 'Hungry crocodile river',
		tagline: 'Tap the number fish the hungry crocodile should chomp toward',
		subtitle:
			'Tap the bigger or smaller number fish. The hungry crocodile always swings its open mouth toward the bigger number.',
		doneTitle: 'Crocodile river complete!',
		doneSubtitle: 'Every fish found the bigger number.'
	},
	{
		key: 'C',
		label: 'Snail garden race',
		tagline: 'Tap the number snail that is bigger or smaller and watch it race',
		subtitle:
			'Tap the bigger or smaller number snail. The snail you pick glows green and races toward the finish flag!',
		doneTitle: 'Snail race complete!',
		doneSubtitle: 'Every snail raced the right way.'
	}
];

export interface CompareDemoBoard {
	id: number;
	level: number;
	ask: CompareAsk;
	left: number;
	right: number;
	answer: number;
	label: string;
	prompt: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: CompareDemoBoard[] = [
	{
		id: 1,
		level: 1,
		ask: 'bigger',
		left: 2,
		right: 4,
		answer: 4,
		label: 'Level 1 · bigger · 2 vs 4',
		prompt: 'Which number is bigger?'
	},
	{
		id: 2,
		level: 4,
		ask: 'smaller',
		left: 7,
		right: 5,
		answer: 5,
		label: 'Level 4 · smaller · 7 vs 5',
		prompt: 'Which number is smaller?'
	},
	{
		id: 3,
		level: 7,
		ask: 'bigger',
		left: 14,
		right: 18,
		answer: 18,
		label: 'Level 7 · bigger · 14 vs 18',
		prompt: 'Which number is bigger?'
	},
	{
		id: 4,
		level: 10,
		ask: 'smaller',
		left: 63,
		right: 58,
		answer: 58,
		label: 'Level 10 · smaller · 63 vs 58',
		prompt: 'Which number is smaller?'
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
