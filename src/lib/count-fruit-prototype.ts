/**
 * THROWAWAY PROTOTYPE logic for the Count the fruit redesign round 2.
 *
 * Chosen mechanic: A — Tap & pack (tap each fruit to pack it, with 1:1 badges,
 * then tap the matching number). Three interaction + sticker/UI iterations
 * share these pure rules and differ in how the packing and number picking are
 * staged:
 *   A. Sticker basket — crate + woven basket; numbered badges on packed fruit;
 *      wooden number tiles appear when the basket is full.
 *   B. Ten-frame tray — fruit pile above a pre-numbered ten-frame (1–10);
 *      each tapped fruit fills the next slot.
 *   C. Picnic bag + number sticker — pack into a paper bag, then stick the
 *      matching number sticker from a strip onto the bag tag.
 */
import type { FruitId } from '#lib/count-fruit.js';

export const FRUIT_PLURAL: Record<FruitId, string> = {
	apple: 'apples',
	pear: 'pears',
	orange: 'oranges',
	banana: 'bananas',
	grapes: 'grapes',
	strawberry: 'strawberries',
	lemon: 'lemons',
	cherry: 'cherries',
	peach: 'peaches',
	watermelon: 'watermelons'
};

export function howManyPrompt(fruit: FruitId): string {
	return `How many ${FRUIT_PLURAL[fruit]}?`;
}

export interface CountRound {
	fruit: FruitId;
	count: number;
}

export const COUNT_ROUNDS: readonly CountRound[] = [
	{ fruit: 'apple', count: 3 },
	{ fruit: 'orange', count: 5 },
	{ fruit: 'strawberry', count: 6 }
];

/** Three nearby number cards around the count (always includes the count). */
export function numberOptions(count: number): number[] {
	const options = [count - 1, count, count + 1].filter((n) => n >= 1 && n <= 10);
	const shift = count % options.length;
	return [...options.slice(shift), ...options.slice(0, shift)];
}

export interface PackState {
	roundIndex: number;
	packed: number;
	options: number[];
	wrong: number | null;
	solved: boolean;
	finished: boolean;
}

function optionsFor(roundIndex: number): number[] {
	const round = COUNT_ROUNDS[roundIndex];
	return round ? numberOptions(round.count) : [];
}

export function packInitial(): PackState {
	return {
		roundIndex: 0,
		packed: 0,
		options: optionsFor(0),
		wrong: null,
		solved: false,
		finished: false
	};
}

export function packOne(state: PackState): PackState {
	if (state.solved || state.finished) return state;
	const round = COUNT_ROUNDS[state.roundIndex];
	if (!round || state.packed >= round.count) return state;
	return { ...state, packed: state.packed + 1, wrong: null };
}

export function packAnswer(state: PackState, value: number): PackState {
	if (state.solved || state.finished) return state;
	const round = COUNT_ROUNDS[state.roundIndex];
	if (!round || state.packed < round.count) return state;
	if (value === round.count) return { ...state, solved: true, wrong: null };
	return { ...state, wrong: value };
}

export function packNext(state: PackState): PackState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= COUNT_ROUNDS.length) return { ...state, finished: true };
	return {
		roundIndex: next,
		packed: 0,
		options: optionsFor(next),
		wrong: null,
		solved: false,
		finished: false
	};
}

export function packReset(): PackState {
	return packInitial();
}

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Sticker basket',
		tagline: 'Crate + woven basket; packed fruit get numbered badge stickers, then tap a wooden number tile.',
		tryThis:
			'Tap each fruit into the basket, then tap a number tile (try a wrong tile first). Ask: is crate + basket immediately clear, and do the realistic fruit stickers and numbered badges make counting feel like a real sticker craft?'
	},
	{
		key: 'B',
		label: 'Ten-frame tray',
		tagline: 'Fruit stickers above a pre-numbered 1–10 ten-frame tray; each tap fills the next slot.',
		tryThis:
			'Tap the fruit into the numbered ten-frame slots, then pick the number card. Ask: does the printed 1–10 frame scaffold counting better than badges, or does it make the answer too obvious?'
	},
	{
		key: 'C',
		label: 'Picnic bag + number sticker',
		tagline: 'Pack the fruit into a paper picnic bag, then stick the matching number sticker on the bag tag.',
		tryThis:
			'Read the little picnic line, pack the bag, then stick a number sticker on the tag (try a wrong one first). Ask: does the story + sticker tag add charm and purpose, or is it too much on top of packing?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
