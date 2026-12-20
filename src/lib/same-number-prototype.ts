/**
 * THROWAWAY PROTOTYPE — Same number redesign, round 2 (twin-plate iterations).
 *
 * Round 1 picked "A Picnic twin plates". This round iterates the interaction
 * and sticker/UI layer three ways on the same twin-plate core, solving the
 * same four demo boards (levels 1, 4, 7 and 10) with two piles of countable
 * realistic fruit stickers and a localised Same / Different choice. Only the
 * 10 approved shared realistic fruit.* stickers and the shared realistic bunny
 * face.happy are reused — no new stickers, art keys or messages:
 *   A Golden afternoon picnic — tap Same / Different wooden signs; honey links + ✓ badges.
 *   B Bunny's garden tea party — drag a honey tea token to the central tray slot (or tap it).
 *   C Moonlit lantern picnic — tap glowing lantern buttons; honey light-strings + star glints.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type SameNumberDemoAnswer = 'same' | 'different';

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
		label: 'Golden afternoon picnic',
		tagline: 'Compare the two plates and tap Same or Different to link the pairs',
		subtitle:
			'Count the fruit on both wooden plates, then tap the Same or Different sign. Honey links draw one-to-one across the plates and put a little ✓ on every pair!',
		doneTitle: 'Golden picnic complete!',
		doneSubtitle: 'Every pair of plates was compared.'
	},
	{
		key: 'B',
		label: "Bunny's garden tea party",
		tagline: 'Drag or tap the Same or Different tea token onto the tray to check the plates',
		subtitle:
			'Count the fruit on both cake-stand plates, then drag a Same or Different tea token onto the honey tray slot — or simply tap the token. Let go away from the tray to change your mind!',
		doneTitle: 'Tea party complete!',
		doneSubtitle: 'Every pair of plates was compared over tea.'
	},
	{
		key: 'C',
		label: 'Moonlit lantern picnic',
		tagline: 'Tap the glowing Same or Different lantern and watch the links light up',
		subtitle:
			'Count the fruit on both plates under the lanterns, then tap the glowing Same or Different lantern. Honey light-strings draw between the pairs and the fireflies gather!',
		doneTitle: 'Moonlit picnic complete!',
		doneSubtitle: 'Every pair of plates matched under the lanterns.'
	}
];

export interface SameNumberDemoBoard {
	id: number;
	level: number;
	fruit: FruitId;
	left: number;
	right: number;
	answer: SameNumberDemoAnswer;
	/** Left-to-right order of the two Same / Different answer controls. */
	options: SameNumberDemoAnswer[];
	label: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: SameNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		left: 3,
		right: 3,
		answer: 'same',
		options: ['same', 'different'],
		label: 'Level 1 · apple · 3 vs 3 → same'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		left: 4,
		right: 5,
		answer: 'different',
		options: ['different', 'same'],
		label: 'Level 4 · banana · 4 vs 5 → different'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		left: 6,
		right: 6,
		answer: 'same',
		options: ['same', 'different'],
		label: 'Level 7 · lemon · 6 vs 6 → same'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		left: 8,
		right: 10,
		answer: 'different',
		options: ['different', 'same'],
		label: 'Level 10 · watermelon · 8 vs 10 → different'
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
