/**
 * THROWAWAY PROTOTYPE data — What number is next? redesign, round 3
 * (interaction + sticker/UI iterations of the chosen Orchard number trail mechanic).
 * The round-1 trio was restored after the round-2 rework detour and the main agent
 * picked the strongest variant, A Orchard number trail. Three fresh iterations run
 * over the same four demo boards, reusing the shared realistic fruit.* stickers and
 * the shared bunny face.happy sticker (C). Never merged.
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

export interface NextNumberDemoBoard {
	id: number;
	level: number;
	fruit: DemoFruit;
	shown: number[];
	answer: number;
	options: number[];
	label: string;
}

/** Four deterministic demo boards mirroring levels 1, 4, 7 and 10. */
export const DEMO_BOARDS: NextNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: [1, 2],
		answer: 3,
		options: [3, 5],
		label: 'Level 1 · apple · 1, 2 → ?'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: [4, 5, 6],
		answer: 7,
		options: [9, 7, 2],
		label: 'Level 4 · banana · 4, 5, 6 → ?'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: [2, 4, 6],
		answer: 8,
		options: [8, 10, 12],
		label: 'Level 7 · lemon · 2, 4, 6 → ?'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: [6, 7, 8, 9],
		answer: 10,
		options: [11, 10, 12],
		label: 'Level 10 · watermelon · 6, 7, 8, 9 → ?'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Golden afternoon orchard trail',
		tagline:
			'Tap the coin that comes next — a golden afternoon path where the coin flies into the blank tile'
	},
	{
		key: 'B',
		label: 'Riverbank stepping-stone row',
		tagline: 'Drag the number coin onto the blank river stone — or tap it'
	},
	{
		key: 'C',
		label: "Bunny's greenhouse seed pots",
		tagline: 'Tap the seed token that comes next — it plants into the pot and a sprout grows'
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
	goodHelper: (answer: number) => string;
	choiceWrong: (value: number) => string;
	choiceRight: (value: number) => string;
}

const CONFIG: Record<PrototypeMechanicKey, MechanicConfig> = {
	A: {
		label: 'Golden afternoon orchard trail',
		tagline:
			'Tap the coin that comes next — a golden afternoon path where the coin flies into the blank tile',
		subtitle:
			'Golden afternoon in the orchard: tap the wooden coin that comes next and watch it arc into the blank boardwalk tile, which flips green and pops one fruit for every count.',
		doneTitle: 'Golden trail complete!',
		doneSubtitle: 'The coin flew into every next number on the path.',
		progressLabel: 'Trailed',
		initialHelper:
			'Count the numbers on the orchard path. Tap the coin that shows what comes next.',
		goodHelper: (answer) => `${answer} comes next on the golden path!`,
		choiceWrong: (value) => `Picked ${value} · not next`,
		choiceRight: (value) => `Picked ${value} ✓`
	},
	B: {
		label: 'Riverbank stepping-stone row',
		tagline: 'Drag the number coin onto the blank river stone — or tap it',
		subtitle:
			'At the riverbank the trail becomes a row of stepping stones and the coins ride on a little raft: drag the coin that comes next onto the blank stone (or tap it) and watch a ripple ring spread.',
		doneTitle: 'River row complete!',
		doneSubtitle: 'Every coin splashed onto the next stone in the row.',
		progressLabel: 'Dropped',
		initialHelper:
			'Count the stones along the river. Drag the coin that comes next onto the blank stone — or just tap it.',
		goodHelper: (answer) => `${answer} comes next along the river!`,
		choiceWrong: (value) => `Dropped ${value} · not next`,
		choiceRight: (value) => `Dropped ${value} ✓`
	},
	C: {
		label: "Bunny's greenhouse seed pots",
		tagline: 'Tap the seed token that comes next — it plants into the pot and a sprout grows',
		subtitle:
			"In Bunny's warm greenhouse the row grows in terracotta pots: tap the seed token that comes next, it plants into the blank pot, a leafy sprout pops up and Bunny hops with joy.",
		doneTitle: 'Greenhouse row complete!',
		doneSubtitle: 'Bunny planted every next number in the row.',
		progressLabel: 'Planted',
		initialHelper:
			'Count the seed pots in the greenhouse. Tap the seed token that shows what comes next.',
		goodHelper: (answer) => `${answer} comes next in the greenhouse row!`,
		choiceWrong: (value) => `Planted ${value} · not next`,
		choiceRight: (value) => `Planted ${value} ✓`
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
