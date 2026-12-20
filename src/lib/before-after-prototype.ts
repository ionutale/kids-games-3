/**
 * THROWAWAY PROTOTYPE — Before or after redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * BEF_LEVELS / pickRounds in before-after.ts:
 *   A Bunny's alphabet path (ap-) — stepping-stone path; tap the letter card
 *     that fills the neighbour stone before or after the anchor.
 *   B Missing-letter train (ml-) — three-wagon letter train; tap the platform
 *     ticket that completes the missing wagon before or after the anchor.
 *   C Alphabet bookshelf (ab-) — wooden alphabet shelf; tap the book-spine card
 *     that fills the gap before or after the gold anchor book.
 * Letters are rendered as text/CSS cards; shared art only (BunnyFace happy,
 * FruitArt apple + watermelon on the win card). No new messages or art keys.
 * Never merged.
 */
import { getBefLevel, letterAt, type BefCasing, type BefLevelConfig, type BefRound, type BefSide } from './before-after.js';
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
		label: "Bunny's alphabet path",
		tagline: 'Tap the letter card that fills the stone before or after the anchor',
		subtitle:
			'Bunny sits on the anchor stone. Tap the letter card that fills the empty stone just before or after it.',
		doneTitle: 'Alphabet path complete!',
		doneSubtitle: 'Every step found its neighbour.'
	},
	{
		key: 'B',
		label: 'Missing-letter train',
		tagline: 'Tap the platform ticket that completes the letter train',
		subtitle:
			'The middle wagon shows a letter. Tap the platform ticket that completes the train just before or after it.',
		doneTitle: 'Letter train complete!',
		doneSubtitle: 'Every train found its neighbour.'
	},
	{
		key: 'C',
		label: 'Alphabet bookshelf',
		tagline: 'Tap the book-spine card that fills the gap before or after the anchor book',
		subtitle:
			'The tall gold book shows a letter. Tap the book-spine card that fills the gap just before or after it.',
		doneTitle: 'Bookshelf complete!',
		doneSubtitle: 'Every gap found its letter.'
	}
];

export interface BeforeAfterDemoBoard extends BefRound {
	id: number;
	level: number;
	/** Uppercase index of the anchor letter (0 = A), shown in BEF_LEVELS range. */
	focus: number;
	casing: BefCasing;
	label: string;
}

/**
 * Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10).
 * Options follow the pickRounds / optionsFor shape: open levels (tight: false)
 * use wrong letters further than one step from the answer; tight levels use
 * the letter right next to the answer (other than the anchor) first.
 */
export const DEMO_BOARDS: BeforeAfterDemoBoard[] = [
	{
		id: 1,
		level: 1,
		focus: 1,
		casing: 'upper',
		letter: 'B',
		side: 'after',
		answer: 'C',
		options: ['C', 'E'],
		label: 'Level 1 · after · B → C'
	},
	{
		id: 2,
		level: 4,
		focus: 5,
		casing: 'upper',
		letter: 'F',
		side: 'before',
		answer: 'E',
		options: ['E', 'C', 'G'],
		label: 'Level 4 · before · F → E'
	},
	{
		id: 3,
		level: 7,
		focus: 12,
		casing: 'lower',
		letter: 'm',
		side: 'before',
		answer: 'l',
		options: ['l', 'j', 'o'],
		label: 'Level 7 · before · m → l'
	},
	{
		id: 4,
		level: 10,
		focus: 17,
		casing: 'upper',
		letter: 'R',
		side: 'before',
		answer: 'Q',
		options: ['Q', 'P', 'U'],
		label: 'Level 10 · before · R → Q'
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

/** Seven-slot consecutive-letter window shared by the path (A) and shelf (C). */
export const WINDOW_SIZE = 7;

/** Spine colours for the labelled books of the alphabet bookshelf (C). */
export const BOOK_SPINES: string[] = [
	'#e4574f',
	'#5aa9e6',
	'#6aa84f',
	'#9b7ed9',
	'#f5a623',
	'#e07b9a',
	'#3fa7a3'
];

export interface WindowSlot {
	index: number;
	letter: string;
	role: 'before' | 'anchor' | 'after' | 'outer';
}

export interface TrainWagon {
	index: number;
	text: string;
	role: 'before' | 'anchor' | 'after';
	empty: boolean;
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function letterIndex(letter: string): number {
	if (typeof letter !== 'string' || letter.length !== 1) return -1;
	const code = letter.toUpperCase().charCodeAt(0);
	return code >= 65 && code <= 90 ? code - 65 : -1;
}

function inCasing(value: string, casing: BefCasing): boolean {
	if (typeof value !== 'string' || value.length !== 1) return false;
	const upper = value.toUpperCase();
	if (letterIndex(value) < 0) return false;
	return casing === 'lower' ? value === upper.toLowerCase() : value === upper;
}

/**
 * True when a demo board is legal for its level config in before-after.ts,
 * mirroring focusPool, answerIndex and optionsFor from pickRounds.
 */
export function boardFitsLevel(
	board: BeforeAfterDemoBoard,
	config: BefLevelConfig | undefined = getBefLevel(board.level)
): boolean {
	if (!config) return false;
	if (board.casing !== config.casing) return false;
	if (board.focus !== letterIndex(board.letter)) return false;
	if (board.letter !== letterAt(board.focus, config.casing)) return false;
	if (board.focus < config.min || board.focus > config.max) return false;
	if (config.side !== 'mixed' && board.side !== config.side) return false;
	const expected = board.side === 'after' ? board.focus + 1 : board.focus - 1;
	if (expected < 0 || expected > 25) return false;
	if (board.side === 'after' && expected > config.max + 1) return false;
	if (board.answer !== letterAt(expected, config.casing)) return false;
	if (board.options.length !== config.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	if (!board.options.every((option) => inCasing(option, config.casing))) return false;
	const wrongs = board.options
		.filter((option) => option !== board.answer)
		.map((option) => letterIndex(option));
	if (wrongs.some((index) => index === board.focus || index === expected)) return false;
	const near = wrongs.filter((index) => Math.abs(index - expected) === 1);
	const nearCandidates = [expected - 1, expected + 1].filter(
		(value) => value >= 0 && value <= 25 && value !== board.focus
	).length;
	if (config.tight) {
		if (near.length !== Math.min(config.optionCount - 1, nearCandidates)) return false;
	} else if (near.length > 0) {
		return false;
	}
	return true;
}

/** Consecutive letters around the anchor (7 slots, clamped inside A..Z). */
export function letterWindow(board: BeforeAfterDemoBoard, size: number = WINDOW_SIZE): WindowSlot[] {
	const half = Math.floor(size / 2);
	const maxStart = Math.max(0, 25 - (size - 1));
	const start = Math.max(0, Math.min(board.focus - half, maxStart));
	return Array.from({ length: size }, (_, offset) => {
		const index = start + offset;
		const role: WindowSlot['role'] =
			index === board.focus
				? 'anchor'
				: index === board.focus - 1
					? 'before'
					: index === board.focus + 1
						? 'after'
						: 'outer';
		return { index, letter: letterAt(index, board.casing), role };
	});
}

/**
 * Three-wagon train letters:
 *   before -> [?] [letter] [letter+1]
 *   after  -> [letter-1] [letter] [?]
 */
export function trainWagons(board: BeforeAfterDemoBoard): TrainWagon[] {
	const anchor = board.focus;
	if (board.side === 'before') {
		return [
			{ index: 0, text: '?', role: 'before', empty: true },
			{ index: 1, text: letterAt(anchor, board.casing), role: 'anchor', empty: false },
			{ index: 2, text: letterAt(anchor + 1, board.casing), role: 'after', empty: false }
		];
	}
	return [
		{ index: 0, text: letterAt(anchor - 1, board.casing), role: 'before', empty: false },
		{ index: 1, text: letterAt(anchor, board.casing), role: 'anchor', empty: false },
		{ index: 2, text: '?', role: 'after', empty: true }
	];
}
