/**
 * THROWAWAY PROTOTYPE logic for the Memory redesign round 3.
 *
 * Iteration round 2: the user picked **Storybook cottage** (round 2 A) and
 * asked to iterate again. Three fresh interaction + sticker/UI variations of
 * the cottage concept on the same three demo boards:
 *   A. Golden afternoon cottage — refined Storybook cottage in a sunny hill
 *      scene; matched stickers fly out of their doors in an arc to a
 *      picket-fence garden shelf.
 *   B. Swing-door cottage — grab a wooden door and drag it right to swing it
 *      open on its hinges (the leaf follows your finger live); tap still works.
 *   C. Two-storey dollhouse — a toy dollhouse with upper and lower floors and
 *      a row of roof dormers; matched pairs peep out of the dormers as the
 *      curtains part.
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

/** Board columns for the single-facade variants: 2 for 4 cards, 3 for 6, 4 otherwise. */
export function columnsFor(count: number): number {
	return count <= 4 ? 2 : count <= 6 ? 3 : 4;
}

/** Dollhouse: always two floors, so columns equal the number of pairs (2, 3 or 5). */
export function dollhouseColumns(pairs: number): number {
	return Math.max(2, pairs);
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Golden afternoon cottage',
		tagline:
			'Refined Storybook cottage in a sunny hillside scene: picket-fence garden shelf and matched stickers that fly out of their doors in a little arc and land in their slot.',
		tryThis:
			'Tap two wooden doors. Watch a matched pair hop and then fly out of their rooms in an arc down into the picket-fence garden shelf, while the sky, sun, drifting clouds and grassy hills make the cottage feel like a real storybook garden. Finish all 3 demo boards. Ask: do the sunny scene, picket-fence shelf and flying stickers feel richer and more rewarding than round 2’s cottage, and is the arc landing clear?'
	},
	{
		key: 'B',
		label: 'Swing-door cottage',
		tagline:
			'A brick-and-slate swing-door cottage: grab any door and drag it to the right to swing the wooden leaf open on its hinges (the door follows your finger live) — or just tap.',
		tryThis:
			'Grab a door and drag it to the right: the leaf swings open live on its hinges, and a drag past the threshold latches it open (tapping still opens too; a tiny drag snaps back). Find a mismatch first, then a pair, and finish all 3 demo boards. Ask: does physically swinging the wooden door by hand feel fun and sturdy, or is dragging fiddly next to plain tapping?'
	},
	{
		key: 'C',
		label: 'Two-storey dollhouse',
		tagline:
			'A toy two-storey dollhouse: tap doors on the upper or lower floor — every matched pair peeps out from a roof dormer window as its little curtains part.',
		tryThis:
			'Tap two doors across either floor of the dollhouse. Find a mismatch first, then a pair to see the curtains part on a roof dormer window and the pair peep out with a heart. Finish all 3 demo boards (2, 3 and 5 pairs spread across two floors). Ask: is hunting across two storeys more interesting than one facade, are the roof dormers a clear collection goal, and do the 5-pair cards stay big enough to tap comfortably?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
