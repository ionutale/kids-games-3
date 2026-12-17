/**
 * THROWAWAY PROTOTYPE logic for the Jigsaw puzzle redesign round 1.
 *
 * Three genuinely different mechanics for the same learning goal ("Put the
 * round puzzle pieces in the right places"), played over the same three demo
 * pictures using the shared realistic jigsaw scenes:
 *   A. Cozy tabletop — classic wooden table with a cream mat and tray; tap a
 *      jigsaw piece, then tap its empty spot.
 *   B. Spotlight pick — one glowing empty spot at a time with 2–3 candidate
 *      pieces on a lit ledge; tap the piece that fits.
 *   C. Mixed-up picture — a full picture with a few pieces out of place; tap a
 *      mixed-up piece, then tap its home spot to slide it home.
 */
import { pickRounds, type JigsawRound, type JigsawScene } from './jigsaw.js';

export interface DemoBoard {
	id: string;
	name: string;
	scene: JigsawScene;
	rows: number;
	cols: number;
	/** How many pieces are out of place in the Mixed-up picture variant. */
	mixed: number;
	/** How many candidate pieces the Spotlight pick variant offers. */
	choices: number;
}

export const DEMO_BOARDS: DemoBoard[] = [
	{ id: 'sun', name: 'Sunny meadow', scene: 'sun', rows: 2, cols: 2, mixed: 2, choices: 2 },
	{ id: 'boat', name: 'Little sailboat', scene: 'boat', rows: 2, cols: 3, mixed: 3, choices: 3 },
	{ id: 'flower', name: 'Garden bloom', scene: 'flower', rows: 3, cols: 3, mixed: 4, choices: 3 }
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

function shuffled<T>(items: T[], rand: () => number): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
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

/**
 * Candidate pieces for the Spotlight pick variant: always includes the target
 * piece plus up to `want - 1` distractors from the remaining pieces. Stable
 * for the same placed set, so a wrong tap does not shuffle the choices.
 */
export function spotlightChoices(
	round: JigsawRound,
	placed: Record<string, boolean>,
	targetId: string | null,
	want: number,
	seed = 0
): string[] {
	const remaining = round.pieces.filter((piece) => !placed[piece.id]).map((piece) => piece.id);
	if (!targetId || !remaining.includes(targetId)) return [];
	const others = remaining.filter((id) => id !== targetId);
	const count = Math.max(1, Math.min(want, remaining.length));
	const rand = mulberry32(0x9e37 + seed * 131 + remaining.length * 17);
	const picked = shuffled(others, rand).slice(0, count - 1);
	return shuffled([targetId, ...picked], rand);
}

/**
 * Slot → piece occupancy for the Mixed-up picture variant: `count` pieces are
 * cyclically displaced (a derangement, 2 pieces = a direct swap).
 */
export function scrambleSlots(round: JigsawRound, count: number, seed = 0): Record<string, string> {
	const ids = round.pieces.map((piece) => piece.id);
	const n = ids.length;
	const k = Math.max(2, Math.min(count, n));
	let chosen: string[];
	// Spread the mixed-up pieces across the picture so the swap is easy to spot.
	if (k === 2) chosen = [ids[0], ids[n - 1]];
	else if (k === 3) chosen = [ids[0], ids[Math.min(round.cols - 1, n - 1)], ids[n - 1]];
	else if (k === 4 && n >= 4) {
		const spread = [0, Math.min(round.cols - 1, n - 1), n - 1, Math.floor(n / 2)];
		chosen = [...new Set(spread.map((i) => ids[i]))];
		while (chosen.length < k) {
			const next = ids.find((id) => !chosen.includes(id));
			if (!next) break;
			chosen.push(next);
		}
	} else {
		const rand = mulberry32(0x7a11 + seed * 53 + n);
		chosen = shuffled(ids, rand).slice(0, k);
	}
	const slots: Record<string, string> = {};
	for (const id of ids) slots[id] = id;
	for (let i = 0; i < chosen.length; i++) {
		const slot = chosen[i];
		const fromNext = chosen[(i + 1) % chosen.length];
		slots[slot] = fromNext;
	}
	return slots;
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Cozy tabletop',
		tagline:
			'Classic wooden tabletop: a cream puzzle mat with a faint picture guide, and a sunny tray of chunky jigsaw pieces. Tap a piece, then tap its spot on the mat — it clicks in with sparkles and interlocking tabs.',
		tryThis:
			'Tap a piece in the wooden tray, then tap where it belongs on the mat. A wrong spot shakes coral and says Try again! while the piece stays in the tray; a right piece clicks in with sparkles, a little pop and locking tabs. Complete all 3 pictures (2×2 sun, 2×3 sailboat, 3×3 flower) and press Next puzzle / Finish puzzles. Ask: does the warm tabletop with real jigsaw tabs and a quiet tray feel like a cozy living-room puzzle, and is tap a piece → tap its spot clear enough for a 5-year-old?'
	},
	{
		key: 'B',
		label: 'Spotlight pick',
		tagline:
			'One glowing spot at a time: a golden spotlight ring points to the next empty spot on the picture while 2–3 candidate pieces sit on a lit stage ledge. Tap the piece that fits the glowing spot.',
		tryThis:
			'Look at the glowing spot on the picture board. Tap the candidate piece on the lit ledge that fits it: the right one snaps in with sparkles and the spotlight moves to the next empty spot (the choices refresh); a wrong piece wobbles coral and says Try again! After two misses the right candidate glows gently. Complete all 3 pictures and press Next puzzle / Finish puzzles. Ask: does one spotlighted spot plus a few candidate pieces make the puzzle calmer and easier to read than scanning a whole tray, and does it still feel like a real jigsaw?'
	},
	{
		key: 'C',
		label: 'Mixed-up picture',
		tagline:
			'The picture is already full, but a few pieces are in the wrong places: tap a mixed-up piece, then tap its home spot — it slides home and bumps the other piece along; fixed pieces sparkle and lock.',
		tryThis:
			'Look for the dashed honey outlines — those pieces are mixed up. Tap a mixed-up piece, then tap where it belongs in the picture: it slides home with sparkles and bumps the other piece to its old spot; if the swapped piece is also home, both lock with green rings. A wrong spot wobbles coral and says Try again!. Fix all 3 pictures and press Next puzzle / Finish puzzles. Ask: does repairing a complete-but-jumbled picture feel fresh and satisfying compared with building from an empty board, and is it clear which pieces are mixed up?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
