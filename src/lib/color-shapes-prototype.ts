/**
 * THROWAWAY PROTOTYPE logic for the Colors and shapes redesign round 1.
 *
 * Mechanic round: three genuinely different redesign mechanics that teach
 * "Tap the figure with the right color and shape":
 *   A. Shape sorter — post the requested shape sticker into a wooden sorter box.
 *   B. Sticker maker — build the requested sticker: pick a shape mold and a
 *      paint pot, then press Print.
 *   C. Shape hunt — find the requested shape sticker in a playroom scene.
 *
 * Figures use the existing ShapeArt SVG placeholders until the sticker
 * iteration round.
 */
import type { ColorId, Figure, ShapeId } from './color-shapes.js';

export type { ColorId, Figure, ShapeId };

export interface DemoRound {
	id: string;
	/** Short label shown in the kicker + state panel. */
	tag: string;
	/** Name color + shape, or only the color on the color-only card. */
	fullPrompt: boolean;
	target: Figure;
	/** A + C choice options: the target and two distractors. */
	options: Figure[];
	/** C playroom scene: the target hidden among distractors. */
	scene: Figure[];
	/** B shape molds offered by the sticker maker. */
	molds: ShapeId[];
	/** B paint pots offered by the sticker maker. */
	pots: ColorId[];
}

export function figureKey(figure: Figure): string {
	return `${figure.color}-${figure.shape}`;
}

export const DEMO_ROUNDS: DemoRound[] = [
	{
		id: 'color',
		tag: 'Color only',
		fullPrompt: false,
		target: { color: 'red', shape: 'circle' },
		options: [
			{ color: 'red', shape: 'circle' },
			{ color: 'blue', shape: 'circle' },
			{ color: 'yellow', shape: 'circle' }
		],
		scene: [
			{ color: 'red', shape: 'circle' },
			{ color: 'blue', shape: 'circle' },
			{ color: 'yellow', shape: 'circle' },
			{ color: 'green', shape: 'circle' },
			{ color: 'orange', shape: 'circle' }
		],
		molds: ['circle'],
		pots: ['red', 'blue', 'yellow']
	},
	{
		id: 'both',
		tag: 'Color + shape',
		fullPrompt: true,
		target: { color: 'blue', shape: 'triangle' },
		options: [
			{ color: 'blue', shape: 'triangle' },
			{ color: 'yellow', shape: 'circle' },
			{ color: 'red', shape: 'square' }
		],
		scene: [
			{ color: 'blue', shape: 'triangle' },
			{ color: 'blue', shape: 'circle' },
			{ color: 'blue', shape: 'star' },
			{ color: 'green', shape: 'triangle' },
			{ color: 'yellow', shape: 'square' },
			{ color: 'red', shape: 'heart' },
			{ color: 'purple', shape: 'circle' }
		],
		molds: ['circle', 'square', 'triangle', 'star'],
		pots: ['red', 'blue', 'yellow', 'green']
	},
	{
		id: 'shape',
		tag: 'Same shape',
		fullPrompt: true,
		target: { color: 'green', shape: 'circle' },
		options: [
			{ color: 'green', shape: 'circle' },
			{ color: 'red', shape: 'circle' },
			{ color: 'blue', shape: 'circle' }
		],
		scene: [
			{ color: 'green', shape: 'circle' },
			{ color: 'red', shape: 'circle' },
			{ color: 'blue', shape: 'circle' },
			{ color: 'orange', shape: 'circle' },
			{ color: 'purple', shape: 'circle' },
			{ color: 'yellow', shape: 'square' },
			{ color: 'yellow', shape: 'triangle' }
		],
		molds: ['circle', 'square'],
		pots: ['red', 'blue', 'yellow', 'green', 'orange']
	},
	{
		id: 'same-color',
		tag: 'Same color',
		fullPrompt: true,
		target: { color: 'yellow', shape: 'square' },
		options: [
			{ color: 'yellow', shape: 'square' },
			{ color: 'yellow', shape: 'circle' },
			{ color: 'yellow', shape: 'triangle' }
		],
		scene: [
			{ color: 'yellow', shape: 'square' },
			{ color: 'yellow', shape: 'circle' },
			{ color: 'yellow', shape: 'triangle' },
			{ color: 'yellow', shape: 'star' },
			{ color: 'green', shape: 'circle' },
			{ color: 'red', shape: 'triangle' },
			{ color: 'purple', shape: 'heart' }
		],
		molds: ['circle', 'square', 'triangle'],
		pots: ['red', 'blue', 'yellow', 'green']
	},
	{
		id: 'mixed',
		tag: 'Mixed colors + shapes',
		fullPrompt: true,
		target: { color: 'purple', shape: 'star' },
		options: [
			{ color: 'purple', shape: 'star' },
			{ color: 'purple', shape: 'heart' },
			{ color: 'orange', shape: 'star' }
		],
		scene: [
			{ color: 'purple', shape: 'star' },
			{ color: 'purple', shape: 'heart' },
			{ color: 'orange', shape: 'star' },
			{ color: 'blue', shape: 'star' },
			{ color: 'purple', shape: 'circle' },
			{ color: 'green', shape: 'triangle' },
			{ color: 'yellow', shape: 'square' },
			{ color: 'red', shape: 'heart' }
		],
		molds: ['circle', 'square', 'triangle', 'star', 'heart'],
		pots: ['red', 'blue', 'yellow', 'green', 'orange', 'purple']
	}
];

// ── Shared pick state for A (shape sorter) and C (shape hunt) ───────────────

export interface PickState {
	roundIndex: number;
	/** figureKey of the last wrong pick, or null. */
	wrongKey: string | null;
	/** figureKey of the chosen shape when solved. */
	chosenKey: string | null;
	solved: boolean;
	finished: boolean;
}

export function pickInitial(): PickState {
	return { roundIndex: 0, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickFigure(
	state: PickState,
	round: DemoRound | undefined,
	figure: Figure
): PickState {
	if (state.solved || state.finished || !round) return state;
	const key = figureKey(figure);
	if (key === figureKey(round.target)) {
		return { ...state, wrongKey: null, chosenKey: key, solved: true };
	}
	return { ...state, wrongKey: key, chosenKey: null };
}

export function pickNext(state: PickState, total: number): PickState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= total) return { ...state, solved: false, finished: true };
	return { roundIndex: next, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickReset(): PickState {
	return pickInitial();
}

// ── Build state for B (sticker maker) ───────────────────────────────────────

export interface BuildState {
	roundIndex: number;
	shape: ShapeId | null;
	color: ColorId | null;
	/** figureKey of the last printed sticker, or null. */
	printedKey: string | null;
	/** figureKey of the last wrong printed sticker, or null. */
	wrongKey: string | null;
	solved: boolean;
	finished: boolean;
	/** Print count so a repeated wrong print replays the shake animation. */
	prints: number;
}

function buildRoundStart(roundIndex: number, round: DemoRound | undefined): BuildState {
	return {
		roundIndex,
		shape: round && round.molds.length === 1 ? round.molds[0] : null,
		color: null,
		printedKey: null,
		wrongKey: null,
		solved: false,
		finished: false,
		prints: 0
	};
}

export function buildStart(round: DemoRound | undefined): BuildState {
	return buildRoundStart(0, round);
}

export function buildSelectShape(
	state: BuildState,
	round: DemoRound | undefined,
	shape: ShapeId
): BuildState {
	if (!round || state.solved || state.finished || !round.molds.includes(shape)) return state;
	return { ...state, shape, printedKey: null, wrongKey: null };
}

export function buildSelectColor(
	state: BuildState,
	round: DemoRound | undefined,
	color: ColorId
): BuildState {
	if (!round || state.solved || state.finished || !round.pots.includes(color)) return state;
	return { ...state, color, printedKey: null, wrongKey: null };
}

export function buildPrint(state: BuildState, round: DemoRound | undefined): BuildState {
	if (!round || state.solved || state.finished || state.shape === null || state.color === null) {
		return state;
	}
	const key = figureKey({ color: state.color, shape: state.shape });
	const prints = state.prints + 1;
	if (key === figureKey(round.target)) {
		return { ...state, printedKey: key, wrongKey: null, solved: true, prints };
	}
	return { ...state, printedKey: key, wrongKey: key, solved: false, prints };
}

export function buildNext(
	state: BuildState,
	total: number,
	rounds: readonly DemoRound[]
): BuildState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= total) return { ...state, solved: false, finished: true };
	return buildRoundStart(next, rounds[next]);
}

export function buildReset(rounds: readonly DemoRound[]): BuildState {
	return buildStart(rounds[0]);
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Shape sorter',
		tagline:
			'Post the requested shape sticker into a wooden sorter box — the wish tag shows the phrase.',
		tryThis:
			'Tap the shape the box asks for. Land on a wrong shape first to see the wobble, then post the right one and watch it drop into the slot. Play all 5 demo cards (color-only, color + shape, same shape, same color, mixed). Ask: is posting a shape into a sorter box more playful and clearer than flat buttons, and does the wish tag help without giving the answer away?'
	},
	{
		key: 'B',
		label: 'Sticker maker',
		tagline:
			'Build the requested sticker: pick a shape mold and a paint pot, then press Print sticker.',
		tryThis:
			'Build the requested sticker: choose a shape mold, a paint pot, then press Print sticker. Try a wrong shape or color first to see the gentle retry, then print the right one. On the first card only the color pot matters (the circle mold is preset); later cards ask for both shape and color. Ask: does making the sticker teach color + shape better than picking among three, and is the two-step flow still clear for a 5-year-old?'
	},
	{
		key: 'C',
		label: 'Shape hunt',
		tagline: 'Find the requested shape sticker hidden among colorful shapes in a playroom scene.',
		tryThis:
			'Scan the playroom and tap the shape the card asks for — there are 5 to 8 stickers, including ones that share the color or the shape. Tap a wrong one first to see the wobble, then find the right one. Play all 5 demo cards. Ask: does hunting in a busy scene make color + shape recognition more exciting, or are the distractors too tricky at this density?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
