/**
 * THROWAWAY PROTOTYPE data — Double it redesign, round 1 (3 mechanics).
 * Three genuinely different mechanics over the same four demo boards (mirroring
 * levels 1, 4, 7 and 10), reusing the shared realistic fruit.* stickers and the
 * shared bunny face.happy sticker in C. Never merged.
 */
export type PrototypeMechanicKey = 'A' | 'B' | 'C';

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
] as const;

export type DemoFruit = (typeof DEMO_FRUITS)[number];

export interface DoubleNumberDemoBoard {
	id: number;
	level: number;
	fruit: DemoFruit;
	shown: number;
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring levels 1, 4, 7 and 10. */
export const DEMO_BOARDS: DoubleNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: 2,
		answer: 4,
		options: [4, 3],
		label: 'Level 1 · apple · 2 → ?'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 4,
		answer: 8,
		options: [6, 8, 9],
		label: 'Level 4 · banana · 4 → ?'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 6,
		answer: 12,
		options: [10, 12, 14, 16],
		label: 'Level 7 · lemon · 6 → ?'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 9,
		answer: 18,
		options: [14, 16, 18, 20, 12],
		label: 'Level 10 · watermelon · 9 → ?'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Butterfly wing mirror',
		tagline: "Tap the leaf that shows double and watch the butterfly's other wing unfold"
	},
	{
		key: 'B',
		label: 'Twin orchard baskets',
		tagline: 'Drag or tap the number tag that doubles the fruit onto the empty basket'
	},
	{
		key: 'C',
		label: "Bunny's bead-wire double",
		tagline: 'Slide the honey bead along the 0–20 wire to the number that is double'
	}
] as const satisfies ReadonlyArray<{
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
}>;

export interface MechanicConfig {
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
	initialHelper: string;
	goodHelper: (shown: number, answer: number) => string;
	choiceWrong: (value: number) => string;
	choiceRight: (value: number) => string;
}

const CONFIG: Record<PrototypeMechanicKey, MechanicConfig> = {
	A: {
		label: 'Butterfly wing mirror',
		tagline: "Tap the leaf that shows double and watch the butterfly's other wing unfold",
		subtitle:
			'In a sunny flower meadow one big friendly butterfly keeps its left wing open, showing the number and that many fruit stickers, while its right wing waits folded. Tap the meadow leaf that shows double and the right wing unfolds to mirror the same fruit group.',
		doneTitle: 'Butterfly meadow complete!',
		doneSubtitle: 'Every wing unfolded to double.',
		progressLabel: 'Doubled',
		initialHelper:
			'Count the fruit on the open wing. Tap the leaf that shows double — two groups of that number.',
		goodHelper: (shown, answer) => `Double ${shown} is ${answer} — two groups of ${shown}!`,
		choiceWrong: (value) => `Picked ${value} · not double`,
		choiceRight: (value) => `Picked ${value} ✓`
	},
	B: {
		label: 'Twin orchard baskets',
		tagline: 'Drag or tap the number tag that doubles the fruit onto the empty basket',
		subtitle:
			'On the orchard table two wicker baskets wait side by side: the left one holds the number and its fruit group, the right one is empty. Drag the number tag that shows double onto the empty basket — or just tap it — and the second basket fills with the same fruit.',
		doneTitle: 'Twin baskets complete!',
		doneSubtitle: 'Every basket doubled its fruit.',
		progressLabel: 'Doubled',
		initialHelper:
			'Count the fruit in the left basket. Drag the number tag that shows double onto the empty basket — or just tap it.',
		goodHelper: (shown, answer) => `Double ${shown} is ${answer} — two baskets of ${shown}!`,
		choiceWrong: (value) => `Picked ${value} · not double`,
		choiceRight: (value) => `Picked ${value} ✓`
	},
	C: {
		label: "Bunny's bead-wire double",
		tagline: 'Slide the honey bead along the 0–20 wire to the number that is double',
		subtitle:
			"In Bunny's sunny garden a wooden bead-wire runs from 0 to 20. Slide the honey bead along the wire to the number that is double the fruit group on the card — or tap the wire — and two equal fruit groups pop out to show the double.",
		doneTitle: 'Bead-wire complete!',
		doneSubtitle: 'Every bead slid to the double.',
		progressLabel: 'Slid',
		initialHelper:
			'Count the fruit on the card. Slide the honey bead along the wire to the number that is double — or tap the wire.',
		goodHelper: (shown, answer) => `Double ${shown} is ${answer}!`,
		choiceWrong: (value) => `Slid to ${value} · not double`,
		choiceRight: (value) => `Slid to ${value} ✓`
	}
};

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): MechanicConfig {
	return CONFIG[key];
}

export function fruitArtKey(fruit: DemoFruit): string {
	return `fruit.${fruit}`;
}

export function range(count: number): number[] {
	return Array.from({ length: count }, (_, i) => i);
}
