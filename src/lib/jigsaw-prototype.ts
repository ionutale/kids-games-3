/**
 * THROWAWAY PROTOTYPE logic for the Jigsaw puzzle redesign round 2.
 *
 * Iteration round 1: the user picked **A — Cozy tabletop** and the loop moves
 * to three fresh interaction + sticker/UI iterations of that mechanic on the
 * same three demo pictures (2×2 sun, 2×3 boat, 3×3 flower):
 *   A. Golden afternoon — golden-hour playroom table, box lid reference,
 *      measured flying piece arc from tray to mat (tap only).
 *   B. Checkered kitchen drag — gingham tablecloth and woven tray; drag a
 *      piece straight onto the mat with a glowing nearest slot, or tap-tap.
 *   C. Sticker sheet — craft cutting mat with white die-cut jigsaw stickers
 *      on a glossy sticker sheet; peel one up and tap its spot, leaving a
 *      die-cut hole behind.
 */
import { pickRounds, type JigsawRound, type JigsawScene } from './jigsaw.js';

export interface DemoBoard {
	id: string;
	name: string;
	scene: JigsawScene;
	rows: number;
	cols: number;
}

export const DEMO_BOARDS: DemoBoard[] = [
	{ id: 'sun', name: 'Sunny meadow', scene: 'sun', rows: 2, cols: 2 },
	{ id: 'boat', name: 'Little sailboat', scene: 'boat', rows: 2, cols: 3 },
	{ id: 'flower', name: 'Garden bloom', scene: 'flower', rows: 3, cols: 3 }
];

function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Deterministic demo round for one demo board (same pieces and tray every load). */
export function demoRound(index: number): JigsawRound {
	const board = DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
	const rand = mulberry32(0x51a7 + index * 977);
	const rounds = pickRounds(
		{ level: index + 1, rows: board.rows, cols: board.cols, scenes: [board.scene] },
		rand
	);
	return rounds[0];
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Golden afternoon',
		tagline:
			'Golden-hour playroom table: warm raking sunlight, a steaming mug and a plant, and the puzzle box lid showing the finished picture off to the side. Tap a piece, then tap its spot — the piece flies along a little arc into the mat and snaps with sparkles.',
		tryThis:
			'Tap a tray piece, then tap its spot on the mat. On a right spot the piece lifts off the tray and flies in a measured arc into the mat (a pop, green ring, 5 sparkles and locking tabs), while a wrong spot shakes coral with Try again! Check the box lid on the left for the finished picture when you need a look. Complete all 3 pictures (2×2 sun, 2×3 sailboat, 3×3 flower) and press Next puzzle / Finish puzzles. Ask: do the golden light, box-lid reference and flying piece make the tabletop feel calmer and more rewarding than round 1, and is the flight easy to follow?'
	},
	{
		key: 'B',
		label: 'Checkered kitchen drag',
		tagline:
			'Bright gingham kitchen tablecloth with a woven tray: drag a chunky piece straight onto the cream mat — a ghost piece follows your finger, the nearest empty spot glows honey as you get close, and letting go snaps it in. Tap a piece then its spot still works too.',
		tryThis:
			'Drag a piece from the woven tray onto the mat: press, hold and move — a ghost piece follows, the nearest empty spot glows honey, and letting go on its right spot snaps it in with sparkles and Yes!. Dropping on a wrong spot wobbles coral and returns the piece to the tray with Try again!; dropping away from the mat just returns it calmly with no penalty. Tap a piece then tap its spot also works. Complete all 3 pictures. Ask: does dragging make the tabletop feel more hands-on and physical, is the honey nearest-spot glow helpful, and is it still easy for small hands?'
	},
	{
		key: 'C',
		label: 'Sticker sheet',
		tagline:
			'Craft-desk cutting mat with washi tape and crayons: jigsaw pieces are thick white die-cut stickers on a glossy sticker sheet. Peel one up, tap its spot on the mat — it flies over and sticks with sparkles, leaving a die-cut hole in the sheet.',
		tryThis:
			'Tap a sticker on the sticker sheet: it peels up and lifts off its die-cut hole. Tap its spot on the cutting-mat picture — it flies over in a measured arc and sticks down with sparkles; a wrong spot wobbles coral and leaves the sticker on the sheet. Complete all 3 pictures. Ask: do the white die-cut sticker border, glossy sticker sheet and peel-and-stick landing suit the realistic jigsaw scenes, and is it as clear as the wooden tray?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
