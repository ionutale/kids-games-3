/**
 * THROWAWAY PROTOTYPE logic for the Colors and shapes redesign, round 3
 * (Prize claw interaction + sticker/UI iterations).
 *
 * Chosen mechanic: Prize claw (round 2, A). Three concrete iterations, all
 * using the generated realistic 3D shape stickers:
 *   A. Classic arcade claw — coral cabinet, ◀ ▶ arrows + Grab! button.
 *   B. Toy crane truck — drag the crane hook along the beam + Lift! lever,
 *      load the caught shapes into the shape truck.
 *   C. UFO catcher — a friendly saucer drifts slowly over three glowing
 *      shapes; hit Beam! (or tap a shape) to catch it.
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

/** Horizontal aim positions (in % of the scene) for the three options. */
export const CLAW_SPOTS = [22, 50, 78] as const;

/** Floating shape positions in the UFO scene, in % of the scene. */
export const UFO_SPOTS = [
	{ x: 22, y: 72 },
	{ x: 50, y: 70 },
	{ x: 78, y: 72 }
] as const;

// ── Shared grab state for all three Prize-claw iterations ───────────────────

export interface ClawState {
	roundIndex: number;
	/** Index of the shape currently aimed at (claw / hook / saucer). */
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
		label: 'Classic arcade claw',
		tagline:
			'The coral arcade cabinet: ◀ ▶ arrows steer the claw over a glossy shape, then hit the big Grab! button.',
		tryThis:
			'Move the claw with the yellow ◀ ▶ arrows (or tap a shape to slide the claw there), then press Grab!. Grab a wrong shape first to watch it shake and bounce, then the right one to see the claw drop, pick it up, lift it with sparkles and collect a ticket in the strip. Play all 5 demo cards. Ask: is the classic cabinet the clearest, most toy-like Prize claw treatment for a 5-year-old?'
	},
	{
		key: 'B',
		label: 'Toy crane truck',
		tagline:
			'Outdoor sandbox: drag the crane hook along the beam (or tap a block), then press the Lift! lever to load the shape truck.',
		tryThis:
			'Drag the crane hook along the wooden beam (or tap a shape block) to aim, then press the Lift! lever. Lift a wrong block first to see it wobble in the sand, then lift the right one and load it onto the shape truck. Play all 5 demo cards. Ask: does dragging the crane feel tactile and fresh without being fiddly on a touch screen, and do the sandbox + truck make the shape stickers pop?'
	},
	{
		key: 'C',
		label: 'UFO catcher',
		tagline:
			'A friendly saucer drifts slowly over three glowing shapes — hit Beam! when it hovers over the right one (or tap a shape).',
		tryThis:
			'Watch the friendly saucer glide slowly between the three floating shapes; press the glowing Beam! button when it is above the shape the card asks for — or just tap a shape to beam it up directly. Wrong beams fizzle gently; right ones float the shape up into the saucer with stars. Play all 5 demo cards. Ask: is the slow drifting saucer exciting timing play, or does it feel like pressure for a 5-year-old?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
