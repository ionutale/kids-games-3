/**
 * THROWAWAY PROTOTYPE data — Double it redesign, round 2 (bead-wire iterations).
 * Three interaction + sticker/UI iterations of the chosen round-1 mechanic
 * (C Bunny's bead-wire double) over the same four demo boards (mirroring levels
 * 1, 4, 7 and 10), reusing the ten shared realistic fruit.* stickers and the
 * shared bunny face.happy sticker. Never merged.
 */
export type PrototypeIterationKey = 'A' | 'B' | 'C';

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

/** The shared bead-wire runs across the whole stage from 0 to 20. */
export const WIRE_MAX = 20;
export const WIRE_TICKS: number[] = Array.from({ length: WIRE_MAX + 1 }, (_, tick) => tick);

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Sunny garden bead-wire',
		tagline: 'Slide the honey bead along the 0–20 wire to the double — or tap the wire'
	},
	{
		key: 'B',
		label: 'Twilight lantern bead-wire',
		tagline: 'Guide the glowing bead past the lanterns to the number that is double'
	},
	{
		key: 'C',
		label: "Bunny's hop-wire picnic",
		tagline: 'The bead starts on the number — slide it forward by the same number to double it'
	}
] as const satisfies ReadonlyArray<{
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
}>;

export interface IterationConfig {
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
	initialHelper: (shown: number) => string;
	goodHelper: (shown: number, answer: number) => string;
	choiceWrong: (value: number) => string;
	choiceRight: (value: number) => string;
}

const CONFIG: Record<PrototypeIterationKey, IterationConfig> = {
	A: {
		label: 'Sunny garden bead-wire',
		tagline: 'Slide the honey bead along the 0–20 wire to the double — or tap the wire',
		subtitle:
			"In Bunny's sunny garden a long wooden bead-wire runs from 0 to 20. Slide the honey bead along the wire to the number that is double the fruit group on the card — or tap the wire — and two equal fruit groups pop onto leaf plates to show the double.",
		doneTitle: 'Garden wire complete!',
		doneSubtitle: 'Every bead slid to the double.',
		progressLabel: 'Slid',
		initialHelper: () =>
			'Count the fruit on the card. Slide the honey bead along the wire to the number that is double — or tap the wire.',
		goodHelper: (shown, answer) => `Double ${shown} is ${answer}!`,
		choiceWrong: (value) => `Slid to ${value} · not double`,
		choiceRight: (value) => `Slid to ${value} ✓`
	},
	B: {
		label: 'Twilight lantern bead-wire',
		tagline: 'Guide the glowing bead past the lanterns to the number that is double',
		subtitle:
			'Dusk settles over the garden and the 0–20 wire twinkles with little lanterns. Guide the glowing honey bead past the lanterns to the number that is double the fruit group on the card — or tap the wire — and two equal fruit groups pop onto dark leaf plates to show the double.',
		doneTitle: 'Lantern wire complete!',
		doneSubtitle: 'Every glowing bead found the double.',
		progressLabel: 'Slid',
		initialHelper: () =>
			'Count the fruit on the card. Guide the glowing bead past the lanterns to the number that is double — or tap the wire.',
		goodHelper: (shown, answer) => `Double ${shown} is ${answer}!`,
		choiceWrong: (value) => `Slid to ${value} · not double`,
		choiceRight: (value) => `Slid to ${value} ✓`
	},
	C: {
		label: "Bunny's hop-wire picnic",
		tagline: 'The bead starts on the number — slide it forward by the same number to double it',
		subtitle:
			"Picnic time in Bunny's sunny garden! The bead starts on the card's number. Slide it forward along the 0–20 wire by the same number — or tap the wire — to hop to the double, and watch the honey jump arc plus two equal fruit groups show the double.",
		doneTitle: 'Hop-wire picnic complete!',
		doneSubtitle: 'Every bead hopped the same number forward to double.',
		progressLabel: 'Hopped',
		initialHelper: (shown) => `Start on ${shown}. Slide the bead ${shown} more to double it!`,
		goodHelper: (shown, answer) => `Double ${shown} is ${answer}!`,
		choiceWrong: (value) => `Hopped to ${value} · not double`,
		choiceRight: (value) => `Hopped to ${value} ✓`
	}
};

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): IterationConfig {
	return CONFIG[key];
}

/** Where the bead rests at the start of a round: 0 for A/B, the shown number for C. */
export function startTickFor(key: PrototypeIterationKey, board: DoubleNumberDemoBoard): number {
	return key === 'C' ? board.shown : 0;
}

export function fruitArtKey(fruit: DemoFruit): string {
	return `fruit.${fruit}`;
}

export function range(count: number): number[] {
	return Array.from({ length: count }, (_, i) => i);
}
