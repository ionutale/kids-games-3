/**
 * THROWAWAY PROTOTYPE logic for the Memory redesign round 2.
 *
 * Iteration round: the user picked **Peek-a-boo doors** from round 1. Three
 * concrete interaction + sticker/UI iterations of lift-the-flap memory:
 *   A. Storybook cottage — tap side-hinged wooden doors on a cozy cottage;
 *      matched pairs hop onto a garden fence shelf below the house.
 *   B. Felt flap board book — lift soft felt flaps upward (drag or tap) on a
 *      spiral board-book page; matched pairs fill a sticker album strip.
 *   C. Pop-up pair house — tap double-leaf arched doors; matched pairs pop
 *      into shuttered windows above the doors with sparkles and confetti.
 */
import { dealMemory, faceKey, type MemoryFace } from './memory.js';

export type { MemoryFace };

export interface DemoBoard {
	id: string;
	/** Short label shown in the kicker + state panel. */
	tag: string;
	faces: MemoryFace[];
}

const fruit = (fruitId: Extract<MemoryFace, { kind: 'fruit' }>['fruit']): MemoryFace => ({
	kind: 'fruit',
	fruit: fruitId
});
const shape = (
	shapeId: Extract<MemoryFace, { kind: 'shape' }>['shape'],
	color: Extract<MemoryFace, { kind: 'shape' }>['color']
): MemoryFace => ({ kind: 'shape', shape: shapeId, color });

export const DEMO_BOARDS: DemoBoard[] = [
	{
		id: 'pairs-2',
		tag: '2 pairs',
		faces: [fruit('apple'), fruit('pear')]
	},
	{
		id: 'pairs-3',
		tag: '3 pairs',
		faces: [shape('circle', 'red'), shape('star', 'blue'), shape('heart', 'yellow')]
	},
	{
		id: 'pairs-5',
		tag: '5 pairs',
		faces: [fruit('apple'), fruit('banana'), fruit('grapes'), fruit('lemon'), fruit('cherry')]
	}
];

export interface ProtoCard {
	face: MemoryFace;
	key: string;
	up: boolean;
	matched: boolean;
}

/** Deterministic PRNG for the demo deals (mulberry32). */
function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Two of every face, deterministic per board + seed. */
export function dealBoard(boardIndex: number, seed: number): ProtoCard[] {
	const board = DEMO_BOARDS[boardIndex] ?? DEMO_BOARDS[0];
	return dealMemory(board.faces, seeded(seed)).map((face) => ({
		face,
		key: faceKey(face),
		up: false,
		matched: false
	}));
}

/** Board columns: 2 for 4 cards, 3 for 6 cards, 4 otherwise (4×4 max). */
export function columnsFor(count: number): number {
	return count <= 4 ? 2 : count <= 6 ? 3 : 4;
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Storybook cottage',
		tagline:
			'A cozy wooden cottage: tap two little side-hinged wooden doors to peek into warm rooms — a matching pair hops onto the garden shelf below, mismatched doors swing shut.',
		tryThis:
			'Tap two wooden doors to open them. Find a mismatch first to watch both doors swing shut, then a matching pair to see the stickers hop and the pair pop onto the garden fence shelf below the cottage. Finish all 3 demo boards (2, 3 and 5 pairs). Ask: do the hinged wooden doors and cozy rooms feel more real and inviting than the round-1 flat doors, and is the garden shelf below easy to notice?'
	},
	{
		key: 'B',
		label: 'Felt flap board book',
		tagline:
			'A spiral board book with soft stitched felt flaps: lift a flap upward (drag up or tap) to peek at the sticker behind it — matching pairs fill a sticker album strip.',
		tryThis:
			'Lift a felt flap by dragging it upward with the mouse (or just tapping it). Find a mismatch first to watch both flaps flop back, then a matching pair to see the stickers pop and join the sticker album strip below the page. Finish all 3 demo boards. Ask: is lifting a soft felt flap more tactile and toddler-friendly than doors, and does drag-up work comfortably next to plain tapping?'
	},
	{
		key: 'C',
		label: 'Pop-up pair house',
		tagline:
			'A bright toy pop-up house with bunting and double-leaf doors: tap two doors to part them — matching pairs burst into the shuttered windows above with sparkles and confetti.',
		tryThis:
			'Tap two double doors to part them. Find a mismatch first (the leaves shake coral and swing shut), then a matching pair to see confetti, sparkles and the pair pop into a shuttered window above the doors. Finish all 3 demo boards. Ask: is the double-door opening plus the pop-up windows and confetti payoff more exciting than a quiet shelf, or is it too busy for a calm game?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
