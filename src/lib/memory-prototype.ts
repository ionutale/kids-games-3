/**
 * THROWAWAY PROTOTYPE logic for the Memory redesign round 1.
 *
 * Mechanic round: three genuinely different mechanics that teach
 * "Flip two cards that match":
 *   A. Peek-a-boo doors — Concentration behind lift-the-flap doors of a
 *      playhouse; matching pairs pop out onto the friends shelf.
 *   B. Bunny's twin — visible-target memory: Bunny turns one card face up;
 *      flip one hidden card to find its twin, then Bunny flips the next card.
 *   C. Mystery picture — Concentration laid over a hidden realistic scene;
 *      every matched pair flies off and uncovers two more picture pieces.
 */
import { dealMemory, faceKey, type MemoryFace } from './memory.js';

export type { MemoryFace };

export type SceneId = 'sun' | 'tree' | 'house' | 'boat' | 'flower';

export interface DemoBoard {
	id: string;
	/** Short label shown in the kicker + state panel. */
	tag: string;
	faces: MemoryFace[];
	/** C only: hidden realistic scene revealed under the cards. */
	scene: SceneId;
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
		faces: [fruit('apple'), fruit('pear')],
		scene: 'sun'
	},
	{
		id: 'pairs-3',
		tag: '3 pairs',
		faces: [shape('circle', 'red'), shape('star', 'blue'), shape('heart', 'yellow')],
		scene: 'flower'
	},
	{
		id: 'pairs-5',
		tag: '5 pairs',
		faces: [fruit('apple'), fruit('banana'), fruit('grapes'), fruit('lemon'), fruit('cherry')],
		scene: 'tree'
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
		label: 'Peek-a-boo doors',
		tagline:
			'A painted playhouse: tap two little doors to peek at the realistic sticker inside; a matching pair pops out onto the friends shelf — mismatched doors swing shut.',
		tryThis:
			'Tap two doors to open them. Find a mismatch first to watch both doors swing shut, then find a matching pair and watch the two stickers pop onto the friends shelf above the roof. Finish all 3 demo boards (2, 3 and 5 pairs). Ask: is opening little house doors more tactile and peek-a-boo fun than plain flat cards, and does the shelf make matching pairs feel rewarding?'
	},
	{
		key: 'B',
		label: "Bunny's twin",
		tagline:
			'Bunny turns one card face up; flip one hidden card to find its twin — wrong cards flip back, right ones join Bunny, then Bunny picks the next card.',
		tryThis:
			'Bunny has already turned one card face up (marked with a bunny badge and shown in Bunny’s little card at the top). Tap one hidden card to find its twin: a wrong card wobbles and flips back, a right card locks with a green ring and joins Bunny, then Bunny turns the next card face up. Finish all 3 demo boards. Ask: is finding Bunny’s twin clearer and kinder for a 5-year-old than flipping two unknown cards, and does it still feel like a real memory game?'
	},
	{
		key: 'C',
		label: 'Mystery picture',
		tagline:
			'Cards cover a hidden realistic scene: flip two to find a matching pair — every match flies off and uncovers two more pieces of the picture.',
		tryThis:
			'Flip two cards at a time; each matching pair pops off the board, uncovering the hidden scene underneath piece by piece (wrong pairs flip back). Finish all 3 demo boards (each hides a different realistic scene) and watch the full picture appear. Ask: is uncovering a hidden picture a more exciting reward than collecting cards, and do the disappearing tiles make the goal easy to understand?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
