/**
 * THROWAWAY PROTOTYPE logic for the Colors and shapes redesign, round 2
 * (mechanics rework).
 *
 * Three NEW mechanics that teach "Tap the figure with the right color and shape",
 * now using the generated realistic 3D shape stickers:
 *   A. Prize claw — steer a claw over the three shapes, then press Grab.
 *   B. Midnight shelf — a dark shelf hides the colors; move a flashlight to
 *      reveal them, then tap the right shape.
 *   C. Magnet pond — drag the magnet wand onto a floating shape (or tap it)
 *      to catch the right one.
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
	/** The target and two distractors (same tight logic as the real game). */
	options: Figure[];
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
		]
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
		]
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
		]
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
		]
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
		]
	}
];

/** Where each pond shape floats, in % of the pond scene. */
export const POND_SPOTS = [
	{ x: 22, y: 52 },
	{ x: 50, y: 45 },
	{ x: 78, y: 53 }
] as const;

/** Where the claw hovers over each prize, in % of the machine window. */
export const CLAW_SPOTS = [22, 50, 78] as const;

// ── Shared pick state for B (midnight shelf) and C (magnet pond) ────────────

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

// ── Claw state for A (prize claw) ───────────────────────────────────────────

export interface ClawState {
	roundIndex: number;
	/** Index of the shape the claw hovers over. */
	cursor: number;
	/** figureKey of the last wrong grab, or null. */
	wrongKey: string | null;
	/** figureKey of the grabbed prize when solved. */
	chosenKey: string | null;
	solved: boolean;
	finished: boolean;
	/** Grab count so a repeated wrong grab replays the shake animation. */
	grabs: number;
}

export function clawInitial(): ClawState {
	return {
		roundIndex: 0,
		cursor: 0,
		wrongKey: null,
		chosenKey: null,
		solved: false,
		finished: false,
		grabs: 0
	};
}

export function clawMoveTo(
	state: ClawState,
	round: DemoRound | undefined,
	index: number
): ClawState {
	if (!round || state.solved || state.finished) return state;
	const count = round.options.length;
	if (count === 0) return state;
	const cursor = ((index % count) + count) % count;
	if (cursor === state.cursor && state.wrongKey === null) return state;
	return { ...state, cursor, wrongKey: null };
}

export function clawStep(state: ClawState, round: DemoRound | undefined, delta: number): ClawState {
	if (!round || state.solved || state.finished) return state;
	return clawMoveTo(state, round, state.cursor + delta);
}

export function clawGrab(state: ClawState, round: DemoRound | undefined): ClawState {
	if (!round || state.solved || state.finished) return state;
	const figure = round.options[state.cursor];
	if (!figure) return state;
	const key = figureKey(figure);
	const grabs = state.grabs + 1;
	if (key === figureKey(round.target)) {
		return { ...state, wrongKey: null, chosenKey: key, solved: true, grabs };
	}
	return { ...state, wrongKey: key, chosenKey: null, grabs };
}

export function clawNext(state: ClawState, total: number): ClawState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= total) return { ...state, solved: false, finished: true };
	return { ...clawInitial(), roundIndex: next };
}

export function clawReset(): ClawState {
	return clawInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Prize claw',
		tagline:
			'Steer the claw over the right shape and press Grab — it drops, picks, and releases the prize into the chute.',
		tryThis:
			'Move the claw with the arrows (or tap a shape to slide the claw there), then press Grab. Try grabbing a wrong shape first to see it bounce and shake, then grab the right one and watch it drop into the chute. Play all 5 demo cards. Ask: does aiming + Grab feel like a real toy claw machine and add excitement without confusing a 5-year-old?'
	},
	{
		key: 'B',
		label: 'Midnight shelf',
		tagline:
			'A dark shelf hides the colors; move the flashlight to reveal them, then tap the matching shape sticker.',
		tryThis:
			'Move the pointer or finger around the dark shelf like a flashlight — the shapes are silhouettes in the dark and the light reveals their true colors — then tap the one the card asks for. On the same-shape card the circles look identical in the dark, so the light is the only way to tell the colors apart. Play all 5 demo cards. Ask: is the dark-room peek magical and fair, or fiddly on a touch screen?'
	},
	{
		key: 'C',
		label: 'Magnet pond',
		tagline:
			'Drag the magnet wand onto a floating shape (or tap it) to catch the requested shape and lift it out of the pond.',
		tryThis:
			'Drag the magnet wand from the top onto a floating shape, or just tap a shape, to catch the requested one. Try a wrong shape first to see it wobble and the magnet spring back, then catch the right one and watch it lift out. Play all 5 demo cards. Ask: is dragging the magnet more fun and tactile than tapping, and does the pond feel calm rather than rushed?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
