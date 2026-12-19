/**
 * THROWAWAY PROTOTYPE data — What number is next? redesign, round 2 (mechanics rework).
 * The user rejected the round-1 trio, so this round prototypes three brand-new mechanics
 * over the same four demo boards (levels 1 / 4 / 7 / 10), reusing the shared realistic
 * fruit.* stickers and the shared bunny face.happy sticker. Never merged.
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
	label: string;
	/** Round-1 near-neighbour options kept for the board metadata (not used by A/B). */
	options: number[];
	/** Counting caterpillar tray: 8 distinct numbers 1..10 including the answer. */
	tray: number[];
}

export const DEMO_BOARDS: NextNumberDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: [1, 2],
		answer: 3,
		label: 'Level 1 · apple · 1, 2 → ?',
		options: [3, 5],
		tray: [5, 3, 8, 1, 7, 10, 4, 9]
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: [4, 5, 6],
		answer: 7,
		label: 'Level 4 · banana · 4, 5, 6 → ?',
		options: [9, 7, 2],
		tray: [9, 7, 2, 4, 10, 1, 6, 8]
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: [2, 4, 6],
		answer: 8,
		label: 'Level 7 · lemon · 2, 4, 6 → ?',
		options: [8, 10, 12],
		tray: [8, 10, 3, 6, 1, 9, 4, 7]
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: [6, 7, 8, 9],
		answer: 10,
		label: 'Level 10 · watermelon · 6, 7, 8, 9 → ?',
		options: [11, 10, 12],
		tray: [10, 9, 6, 3, 8, 1, 5, 2]
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: "Bunny's number-line hop",
		tagline: 'Hop along the number path to the stone that comes next',
		subtitle:
			'Bunny sits on the last number of the row. Hop along the ordered stone path 1–10 and land on the stone that comes next — one small hop at a time.'
	},
	{
		key: 'B',
		label: 'Cozy radio number dial',
		tagline: 'Turn the dial to the station that comes next — no answer buttons',
		subtitle:
			'Tune the wooden radio along stations 1–10: step the dial until it reaches the number that comes next. Pause on a station and the radio tunes it in by itself.'
	},
	{
		key: 'C',
		label: 'Counting caterpillar',
		tagline: "Drag or tap the numbered segment that snaps onto the caterpillar's tail",
		subtitle:
			'The row grows into a counting caterpillar: pick the next numbered segment out of all eight tray pieces and snap it onto the tail.'
	}
] as const satisfies ReadonlyArray<{
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
}>;

export interface MechanicConfig {
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
}

const MECHANIC_CONFIG: Record<PrototypeMechanicKey, MechanicConfig> = {
	A: {
		label: "Bunny's number-line hop",
		tagline: 'Hop along the number path to the stone that comes next',
		subtitle:
			'Bunny sits on the last number of the row. Hop along the ordered stone path 1–10 and land on the stone that comes next — one small hop at a time.',
		doneTitle: 'Number path complete!',
		doneSubtitle: 'Bunny hopped to every next number on the path.'
	},
	B: {
		label: 'Cozy radio number dial',
		tagline: 'Turn the dial to the station that comes next — no answer buttons',
		subtitle:
			'Tune the wooden radio along stations 1–10: step the dial until it reaches the number that comes next. Pause on a station and the radio tunes it in by itself.',
		doneTitle: 'Radio show complete!',
		doneSubtitle: 'Every station tuned in to the next number.'
	},
	C: {
		label: 'Counting caterpillar',
		tagline: "Drag or tap the numbered segment that snaps onto the caterpillar's tail",
		subtitle:
			'The row grows into a counting caterpillar: pick the next numbered segment out of all eight tray pieces and snap it onto the tail.',
		doneTitle: 'Caterpillar complete!',
		doneSubtitle: 'Every caterpillar grew to the next number.'
	}
};

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): MechanicConfig {
	return MECHANIC_CONFIG[key];
}

export function fruitArtKey(fruit: DemoFruit): string {
	return `fruit.${fruit}`;
}

/** Ordered stone path positions: snake layout, bottom row 1–5 left→right, top row 6–10 right→left. */
export function hopStonePosition(value: number): {
	x: number;
	y: number;
	col: number;
	row: number;
} {
	const row = value <= 5 ? 1 : 0;
	const col = value <= 5 ? value - 1 : 10 - value;
	return { x: (col + 0.5) * 20, y: row === 0 ? 25 : 75, col, row };
}

export function range(count: number): number[] {
	return Array.from({ length: count }, (_, i) => i);
}
