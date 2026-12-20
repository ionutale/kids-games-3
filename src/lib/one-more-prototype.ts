/**
 * THROWAWAY PROTOTYPE — One more redesign, round 3 (interaction + sticker/UI
 * iterations of the chosen round-1 mechanic B, Ten-frame garden row).
 *
 * Same four demo boards across all three iterations, mirroring the level
 * ladder (levels 1, 4, 7 and 10) and reusing only the 10 approved shared
 * realistic fruit.* stickers (plus the shared face.happy bunny in A and C):
 *   A Bunny's sunny garden planter — warm garden, rustic wooden planter crate, shared bunny.
 *   B Market morning ten-frame crate — honey/cream market stall, slatted produce crate.
 *   C Twilight picnic ten-frame tray — lantern-lit dusk picnic, wooden ten-frame tray, shared bunny.
 * In every iteration: drag (or tap) the number block that is one more into the
 * +1 slot and the next ten-frame cell gets one more realistic fruit.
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
		label: "Bunny's sunny garden planter",
		tagline:
			'Drag or tap the next block into the +1 slot and watch a new fruit sprout in the ten-frame planter',
		subtitle:
			'Count the fruit in the sunny garden planter, then drag the wooden block that is one more into the +1 planter slot — or just tap it. The block drops in with a soil puff, one more fruit sprouts in the next soil cell and Bunny hops for joy.',
		doneTitle: 'Garden planter complete!',
		doneSubtitle: 'The planter grew by one fruit every time.'
	},
	{
		key: 'B',
		label: 'Market morning ten-frame crate',
		tagline: 'Drag or tap the one-more block into the +1 slot and a new fruit drops into the crate',
		subtitle:
			'Count the fruit in the slatted market crate, then drag the wooden number block that is one more into the +1 mini-crate slot — or just tap it. The block flips green in the slot, one more fruit drops in from above with a bounce and the hanging sign jiggles.',
		doneTitle: 'Market crate complete!',
		doneSubtitle: 'Every crate gained one more fruit.'
	},
	{
		key: 'C',
		label: 'Twilight picnic ten-frame tray',
		tagline:
			'Under the lanterns, drag or tap the one-more moon block into the +1 slot and a fruit pops onto the tray',
		subtitle:
			'Count the fruit on the lantern-lit picnic tray, then drag the moon-pale block that is one more into the +1 tray slot — or just tap it. The moon block glows honey in the slot, one more fruit pops onto the next tray cell with a warm lantern glow and Bunny hops.',
		doneTitle: 'Twilight tray complete!',
		doneSubtitle: 'Every tray gained one more fruit under the lanterns.'
	}
];

export interface OneMoreDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	fruitPlural: string;
	/** Fruit shown in the ten-frame crate/tray (one less than the answer). */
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
