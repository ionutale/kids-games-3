/**
 * THROWAWAY PROTOTYPE — Capital and small redesign, round 1 (mechanics).
 * Three genuinely different mechanics that teach the same learning goal:
 * "See a letter. Tap its capital or small twin."
 * Never merged.
 */
import type { CaseAsk, CaseRound } from './letter-case.js';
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
		label: 'Twin doors',
		tagline: 'Tap the door whose letter is the capital or small twin',
		subtitle:
			'Find the case twin and tap its little wooden door — the right door swings open and its twin letter links to the big letter.',
		doneTitle: 'Twin doors complete!',
		doneSubtitle: 'Every letter found its twin.'
	},
	{
		key: 'B',
		label: "Bunny's letter garden",
		tagline: 'Tap the flower whose letter matches the case twin',
		subtitle:
			'Find the case twin and tap its flower — the bunny waters the right blossom and its twin letter links up to the big letter.',
		doneTitle: 'Letter garden complete!',
		doneSubtitle: 'Every letter found its twin flower.'
	},
	{
		key: 'C',
		label: 'Chalkboard twins',
		tagline: "Tap the chalk tile that matches the shown letter's case twin",
		subtitle:
			'Find the case twin and tap its chalk tile — the right tile snaps onto the chalkboard next to the shown letter.',
		doneTitle: 'Chalkboard twins complete!',
		doneSubtitle: 'Every letter found its twin.'
	}
];

export interface LetterCaseDemoBoard extends CaseRound {
	id: number;
	level: number;
	label: string;
}

/**
 * Four demo boards that mirror the real level ladder (1 / 4 / 7 / 10) and
 * both asks. Every board is derived from the CASE_LEVELS rules:
 *   Level 1  — A–D, toLower, 2 choices, loose (far distractors only) → c / a
 *   Level 4  — A–J, toUpper, 3 choices, loose (far distractors only) → F / D / A
 *   Level 7  — A–T, mixed (toLower), 3 choices, tight (both neighbours) → o / p / q
 *   Level 10 — A–Z, mixed (toUpper), 4 choices, tight (both neighbours + one far) → V / W / N / X
 */
export const DEMO_BOARDS: LetterCaseDemoBoard[] = [
	{
		id: 1,
		level: 1,
		ask: 'toLower',
		shown: 'A',
		answer: 'a',
		options: ['c', 'a'],
		label: 'Level 1 · 2 choices · A → a'
	},
	{
		id: 2,
		level: 4,
		ask: 'toUpper',
		shown: 'd',
		answer: 'D',
		options: ['F', 'D', 'A'],
		label: 'Level 4 · 3 choices · d → D'
	},
	{
		id: 3,
		level: 7,
		ask: 'toLower',
		shown: 'P',
		answer: 'p',
		options: ['o', 'p', 'q'],
		label: 'Level 7 · tight 3 choices · P → p'
	},
	{
		id: 4,
		level: 10,
		ask: 'toUpper',
		shown: 'w',
		answer: 'W',
		options: ['V', 'W', 'N', 'X'],
		label: 'Level 10 · tight 4 choices · w → W'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** The 10 approved shared realistic `fruit.*` stickers reused by the win + tray. */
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

export const CORRECT_HOLD_MS = 1040;
export const WRONG_LOCK_MS = 900;

/** Six spark offsets for the shared right-answer burst. */
export const PROTO_SPARKS = [
	{ x: '-2.2rem', y: '-1.7rem', r: '-25deg', d: 0 },
	{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
	{ x: '-2.1rem', y: '1.4rem', r: '15deg', d: 80 },
	{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
	{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
	{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
] as const;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function demoBoard(index: number): LetterCaseDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}

/** What the round asks for, in the prototype state-panel wording. */
export function caseTarget(ask: CaseAsk): 'small' | 'capital' {
	return ask === 'toLower' ? 'small' : 'capital';
}

/** Idle state-panel equation, e.g. `A → small`. */
export function boardEquation(board: Pick<CaseRound, 'shown' | 'ask'>): string {
	return `${board.shown} → ${caseTarget(board.ask)}`;
}

/** State-panel choice text after a tap. */
export function pickStateText(value: string, right: boolean): string {
	return right ? `Picked ${value} ✓` : `Picked ${value} · not the twin`;
}

/** Shared realistic sticker art key for a fruit. */
export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}
