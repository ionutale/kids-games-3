/**
 * THROWAWAY PROTOTYPE logic for the Colors and shapes redesign, round 4
 * (Toy crane truck interaction + sticker/UI iterations).
 *
 * Chosen mechanic: Prize claw — Toy crane truck (round 3, B). Three concrete
 * iterations, all using the generated realistic 3D shape stickers:
 *   A. Sandbox gantry crane — drag the crane hook along the wooden beam (or
 *      tap a block), then press the Lift! lever; shapes load into the truck.
 *   B. Auto boom truck — tap a shape block; the truck-mounted boom crane
 *      swings over, lifts it and loads the truck automatically (one tap).
 *   C. Push-along crane truck — drag the whole toy crane truck along the road
 *      (or tap a block) to park it in front of a shape, then press Lift!.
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

/** Horizontal aim positions (in % of the scene) for the gantry hook. */
export const CRANE_SPOTS = [22, 50, 78] as const;

/** Auto boom truck geometry (scene is 4:3, so height = 0.75 × width). */
export const BOOM_PIVOT = { x: 14, y: 47 } as const;
export const BOOM_BLOCKS = [
	{ x: 40, y: 72 },
	{ x: 64, y: 70 },
	{ x: 86, y: 72 }
] as const;

export function boomGeom(index: number): { x: number; y: number; length: number; angle: number } {
	const block = BOOM_BLOCKS[index % BOOM_BLOCKS.length];
	const x = block.x;
	const y = block.y - 21;
	const dx = x - BOOM_PIVOT.x;
	const dy = (y - BOOM_PIVOT.y) * 0.75;
	return { x, y, length: Math.hypot(dx, dy), angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Push-along crane truck block positions (the truck parks at the same x). */
export const PUSH_BLOCKS = [
	{ x: 27, y: 42 },
	{ x: 50, y: 38 },
	{ x: 73, y: 42 }
] as const;

export function nearestPushBlock(percent: number): number {
	let best = 0;
	let bestDist = Infinity;
	for (let index = 0; index < PUSH_BLOCKS.length; index++) {
		const dist = Math.abs(PUSH_BLOCKS[index].x - percent);
		if (dist < bestDist) {
			bestDist = dist;
			best = index;
		}
	}
	return best;
}

// ── Shared grab state for all three crane-truck iterations ──────────────────

export interface ClawState {
	roundIndex: number;
	/** Index of the shape currently aimed at. */
	cursor: number;
	/** figureKey of the last wrong grab, or null. */
	wrongKey: string | null;
	/** figureKey of the grabbed prize when solved. */
	chosenKey: string | null;
	solved: boolean;
	finished: boolean;
	/** Grab count so repeated actions replay their feedback animations. */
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
		label: 'Sandbox gantry crane',
		tagline:
			'The refined round-3 sandbox: drag the crane hook along the wooden beam (or tap a block), then press Lift! to load the shape truck.',
		tryThis:
			'Drag the crane hook along the beam (or tap a block) to aim, then press Lift!. Lift a wrong block first to see it wobble in the sand, then lift the right one and watch it load into the truck bed. Play all 5 demo cards. Ask: is the refined gantry sandbox with free hook dragging and the truck-loading payoff the most satisfying, tactile version of Toy crane truck?'
	},
	{
		key: 'B',
		label: 'Auto boom truck',
		tagline:
			'One tap: tap a shape block and the truck-mounted boom crane swings over, lifts it and loads the truck automatically.',
		tryThis:
			'Just tap a shape block — the boom crane on the truck swings over automatically, lifts the block and loads it into the truck; no separate button. Tap a wrong block first to see it wobble and the boom shake, then tap the right one. Play all 5 demo cards. Ask: does the one-tap auto crane feel magical and effortless for a 5-year-old, or is aiming yourself more fun?'
	},
	{
		key: 'C',
		label: 'Push-along crane truck',
		tagline:
			'Grab the whole toy crane truck and drag it along the road (or tap a block) to park in front of a shape, then press Lift!.',
		tryThis:
			'Grab the whole toy crane truck and drag it along the road (it parks in front of the nearest block; or tap a block), then press Lift!. Push a wrong block first to see it wobble, then park in front of the right one and lift it. Play all 5 demo cards. Ask: is pushing the chunky truck along the road the most tactile and playful version, and does it stay easy on a touch screen?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
