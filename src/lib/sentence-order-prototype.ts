/**
 * THROWAWAY PROTOTYPE — Sentence order redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * SENTENCE_ORDER_LEVELS / pickRounds in sentence-order.ts:
 *   A Storybook table (st-) — cozy sunny tabletop; three picture cards laid in
 *     a row on a wooden storyboard; tap the picture card whose story step is
 *     first, next or last.
 *   B Story train (str-) — sunny station with three picture wagons in display
 *     order; tap the wagon that shows the first, next or last story step.
 *   C Photo line (pl-) — sunny garden photo line with three pegged polaroids;
 *     tap the polaroid that comes first, next or last in the story.
 * The existing shared SentenceOrderArt pictures are the card art; shared art
 * only (BunnyFace happy + FruitArt apple + watermelon on the win card). No new
 * messages or art keys. Never merged.
 */
import {
	SENTENCE_ORDER_LEVELS,
	getSentenceOrderLevel,
	type OrderSlot,
	type SentenceOrderLevelConfig,
	type SentenceOrderRound,
	type StoryId
} from './sentence-order.js';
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
		label: 'Storybook table',
		tagline: 'Tap the picture that is first, next or last in the little story',
		subtitle:
			'Bunny reads at the sunny table while three picture cards rest on the wooden storyboard. Tap the card that shows the first, next or last part of the little story.',
		doneTitle: 'Storybook order complete!',
		doneSubtitle: 'Every story found its order.'
	},
	{
		key: 'B',
		label: 'Story train',
		tagline: 'Tap the wagon that shows the first, next or last part of the story',
		subtitle:
			'Three picture wagons wait in shuffled order at the sunny station. Tap the wagon that shows the first, next or last part of the story.',
		doneTitle: 'Story train complete!',
		doneSubtitle: 'Every story found its order.'
	},
	{
		key: 'C',
		label: 'Photo line',
		tagline: 'Tap the polaroid that comes first, next or last in the story',
		subtitle:
			'Bunny the photographer pegged three polaroid photos on the garden line. Tap the polaroid that comes first, next or last in the story.',
		doneTitle: 'Photo line complete!',
		doneSubtitle: 'Every story found its order.'
	}
];

export interface SentenceOrderDemoBoard extends SentenceOrderRound {
	id: number;
	level: number;
	label: string;
}

/**
 * Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10).
 * `display` is the shuffled story-step order shown left to right (a
 * permutation of 0, 1, 2); `answer` is the story step index that matches
 * `ask` (first = 0, next = 1, last = 2) and `options` are the level's asks.
 */
export const DEMO_BOARDS: SentenceOrderDemoBoard[] = [
	{
		id: 1,
		level: 1,
		story: 'wash',
		ask: 'first',
		answer: 0,
		display: [2, 0, 1],
		options: ['first', 'last'],
		label: 'Level 1 · wash · first'
	},
	{
		id: 2,
		level: 4,
		story: 'plant',
		ask: 'next',
		answer: 1,
		display: [1, 2, 0],
		options: ['first', 'next', 'last'],
		label: 'Level 4 · plant · next'
	},
	{
		id: 3,
		level: 7,
		story: 'snack',
		ask: 'last',
		answer: 2,
		display: [0, 2, 1],
		options: ['first', 'next', 'last'],
		label: 'Level 7 · snack · last'
	},
	{
		id: 4,
		level: 10,
		story: 'wash',
		ask: 'next',
		answer: 1,
		display: [0, 1, 2],
		options: ['first', 'next', 'last'],
		label: 'Level 10 · wash · next'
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

/** Story step index for each ask slot (first = step 0, next = 1, last = 2). */
export const SLOT_INDEX: Record<OrderSlot, number> = { first: 0, next: 1, last: 2 };

export const STORY_STEPS: number[] = [0, 1, 2];

export const ORDER_SLOTS: OrderSlot[] = ['first', 'next', 'last'];

export interface CardSlot {
	/** Display position, left to right (0, 1, 2). */
	pos: number;
	/** Story step shown on the card (0 = first, 1 = next, 2 = last). */
	step: number;
	/** Honey story-order medal number once the round is answered (step + 1). */
	medal: number;
	/** True on the one card whose story step matches the asked slot. */
	correct: boolean;
}

export interface StoryOrderMedal {
	step: number;
	medal: number;
	pos: number;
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

export function isStoryId(value: string): value is StoryId {
	return value === 'wash' || value === 'plant' || value === 'snack';
}

export function isOrderSlot(value: string): value is OrderSlot {
	return value === 'first' || value === 'next' || value === 'last';
}

/**
 * True when a demo board is legal for its level config in sentence-order.ts,
 * mirroring pickRounds: story + ask allowed at the level, options are the
 * level's asks, answer matches SLOT_INDEX[ask] and display is a shuffled
 * permutation of the three story steps.
 */
export function boardFitsLevel(
	board: SentenceOrderDemoBoard,
	config: SentenceOrderLevelConfig | undefined = getSentenceOrderLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.stories.includes(board.story)) return false;
	if (!config.asks.includes(board.ask)) return false;
	if (board.answer !== SLOT_INDEX[board.ask]) return false;
	if (!Array.isArray(board.display) || board.display.length !== 3) return false;
	if (!STORY_STEPS.every((step) => board.display.includes(step))) return false;
	if (!board.display.every((step) => Number.isInteger(step) && step >= 0 && step <= 2)) return false;
	if (board.options.length !== config.asks.length) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.every((slot) => config.asks.includes(slot))) return false;
	if (!board.options.includes(board.ask)) return false;
	return true;
}

/** Left-to-right cards for a board, in the shuffled `display` order. */
export function cardSlots(board: SentenceOrderDemoBoard): CardSlot[] {
	return board.display.map((step, pos) => ({
		pos,
		step,
		medal: step + 1,
		correct: step === board.answer
	}));
}

/** The three story-order medals in temporal order 1 → 2 → 3 with display positions. */
export function storyOrderMedals(board: SentenceOrderDemoBoard): StoryOrderMedal[] {
	return STORY_STEPS.map((step) => ({
		step,
		medal: step + 1,
		pos: board.display.indexOf(step)
	}));
}

/** Display position of the card that answers the board's ask. */
export function correctPosition(board: SentenceOrderDemoBoard): number {
	return board.display.indexOf(board.answer);
}

/** True when every demo board satisfies the real level rules and the ladder is intact. */
export function demoBoardsValid(): boolean {
	return (
		SENTENCE_ORDER_LEVELS.length === 10 &&
		DEMO_BOARDS.length === 4 &&
		DEMO_BOARDS.every((board, index) => board.id === index + 1 && boardFitsLevel(board))
	);
}
