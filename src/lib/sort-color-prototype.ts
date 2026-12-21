/**
 * THROWAWAY PROTOTYPE — Sort by color redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * SORT_LEVELS + getSortLevel + pickRounds with a seeded RNG:
 *   A Bunny's toy bins (tb-) — cosy playroom shelf, tap a shape then its color bin.
 *   B Sorting station (ss-) — Bunny's workshop, tap the color chute for the shape on the star pad.
 *   C Garden baskets (gb-) — sunny garden, drag each shape into its color basket.
 * Reuses only the shared ShapeArt (approved shape.* stickers), BunnyFace
 * (face.happy), Confetti and FruitArt (apple + watermelon on the win card).
 * No new art keys or messages. Never merged.
 */
import {
	MAX_SORT_LEVEL,
	SORT_LEVELS,
	SORT_ROUNDS,
	getSortLevel,
	pickRounds,
	type SortItem,
	type SortLevelConfig,
	type SortRound
} from './sort-color.js';
import type { ColorId, ShapeId } from './color-shapes.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tb' | 'ss' | 'gb';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'tb',
		label: "Bunny's toy bins",
		tagline: 'Tap a shape on the rug, then tap its matching color toy bin',
		subtitle:
			'A cosy playroom with a shelf of colored toy bins, loose shapes on a braided rug and Bunny as playmate. Tap a shape to pick it up, then tap the matching color bin.',
		helperIdle: 'Tap a loose shape on the rug first, then tap its matching color bin.',
		helperWrong: 'Not that bin — look at the shape’s color and try again!'
	},
	{
		key: 'B',
		prefix: 'ss',
		label: 'Sorting station',
		tagline: 'Tap the color chute that matches the shape on the star pad',
		subtitle:
			"Bunny's workshop: the next shape rides the conveyor to the star pad and colored chutes line the bench. Tap the chute that matches the shape's color.",
		helperIdle: 'Look at the shape on the star pad, then tap its matching color chute.',
		helperWrong: 'Not that chute — check the shape’s color and try again!'
	},
	{
		key: 'C',
		prefix: 'gb',
		label: 'Garden baskets',
		tagline: 'Drag each shape onto its matching color basket in the garden',
		subtitle:
			'A sunny garden with a row of colored wicker baskets and loose shapes on a wooden crate. Drag a shape into its matching color basket (or tap a shape, then a basket).',
		helperIdle: 'Drag a loose shape into the basket with the same color.',
		helperWrong: 'Not that basket — drag the shape to its matching color!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = SORT_ROUNDS;

export const DEMO_COLORS: ColorId[] = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'];
export const DEMO_SHAPES: ShapeId[] = ['circle', 'square', 'triangle', 'star', 'heart'];

export interface SortDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	colors: ColorId[];
	shapes: ShapeId[];
	buckets: ColorId[];
	items: SortItem[];
	/** Short play-card label: level · shapes · groups · buckets. */
	label: string;
	/** Banner summary: board / level / items / groups · shapes → buckets. */
	summary: string;
}

/** One board per mirror level (1, 4, 7, 10), each from the real round generator. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; round: number }> = [
	{ id: 1, level: 1, seed: 2, round: 0 },
	{ id: 2, level: 4, seed: 1, round: 1 },
	{ id: 3, level: 7, seed: 1, round: 0 },
	{ id: 4, level: 10, seed: 2, round: 0 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 RNG, matching the test harness. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function makeDemoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	round: number;
}): SortDemoBoard {
	const config: SortLevelConfig | undefined = getSortLevel(spec.level);
	if (!config) throw new Error(`Missing SORT_LEVELS entry for level ${spec.level}`);
	if (spec.round < 0 || spec.round >= SORT_ROUNDS) {
		throw new Error(`Demo board ${spec.id} asks for round ${spec.round} outside SORT_ROUNDS`);
	}
	const rounds: SortRound[] = pickRounds(config, seeded(spec.seed));
	const round = rounds[spec.round];
	if (!round) throw new Error(`pickRounds returned no round ${spec.round} for level ${spec.level}`);
	const board: SortDemoBoard = {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.round,
		colors: [...config.colors],
		shapes: [...config.shapes],
		buckets: [...round.buckets],
		items: round.items.map((item) => ({ ...item })),
		label: '',
		summary: ''
	};
	board.label = `Level ${board.level} · ${board.items.length} shapes · ${board.buckets.length} groups · ${board.buckets.join(' / ')}`;
	board.summary = `Board ${board.id} Level ${board.level} / ${board.items.length} shapes / ${board.buckets.length} groups (${board.buckets.join(', ')}) · ${board.items.map((item) => `${item.shape}.${item.color}`).join(', ')}`;
	return board;
}

export const DEMO_BOARDS: SortDemoBoard[] = DEMO_SPECS.map(makeDemoBoard);

export interface DemoValidation {
	ok: boolean;
	checks: number;
	errors: string[];
}

/** Re-checks every demo board against the real rules lib and round generator. */
export function validateDemoBoards(boards: SortDemoBoard[] = DEMO_BOARDS): DemoValidation {
	const errors: string[] = [];
	let checks = 0;
	const expect = (condition: boolean, message: string): void => {
		checks += 1;
		if (!condition) errors.push(message);
	};

	expect(boards.length === TOTAL_DEMO_BOARDS, `expected ${TOTAL_DEMO_BOARDS} demo boards`);
	expect(boards.map((board) => board.id).join() === '1,2,3,4', 'demo board ids must be 1,2,3,4');
	expect(
		boards.map((board) => board.level).join() === '1,4,7,10',
		'demo boards must mirror levels 1,4,7,10'
	);
	expect(
		boards[boards.length - 1]?.level === MAX_SORT_LEVEL,
		`last demo board must reach MAX_SORT_LEVEL ${MAX_SORT_LEVEL}`
	);
	expect(SORT_LEVELS.length >= MAX_SORT_LEVEL, 'SORT_LEVELS covers every level up to the max');

	for (const board of boards) {
		const config = getSortLevel(board.level);
		expect(!!config, `board ${board.id}: missing SORT_LEVELS entry for level ${board.level}`);
		if (!config) continue;
		expect(
			board.colors.join() === config.colors.join() && board.shapes.join() === config.shapes.join(),
			`board ${board.id}: palette must match level ${board.level}`
		);
		expect(
			board.buckets.length === config.bucketCount,
			`board ${board.id}: expected ${config.bucketCount} buckets`
		);
		expect(
			new Set(board.buckets).size === config.bucketCount,
			`board ${board.id}: buckets must be distinct`
		);
		expect(
			board.buckets.every((color) => config.colors.includes(color)),
			`board ${board.id}: every bucket color must come from level ${board.level} colors`
		);
		expect(
			board.items.length === config.itemCount,
			`board ${board.id}: expected ${config.itemCount} items`
		);
		expect(
			new Set(board.items.map((item) => item.id)).size === board.items.length,
			`board ${board.id}: item ids must be unique`
		);
		expect(
			board.items.every((item) => board.buckets.includes(item.color)),
			`board ${board.id}: every item must have a matching bucket`
		);
		expect(
			board.items.every((item) => config.shapes.includes(item.shape)),
			`board ${board.id}: every item shape must come from level ${board.level} shapes`
		);
		expect(
			board.buckets.every((bucket) => board.items.some((item) => item.color === bucket)),
			`board ${board.id}: every bucket must receive at least one item`
		);
		const regenerated = pickRounds(config, seeded(board.seed))[board.roundIndex];
		expect(
			!!regenerated &&
				regenerated.buckets.join() === board.buckets.join() &&
				JSON.stringify(regenerated.items) === JSON.stringify(board.items),
			`board ${board.id}: must equal pickRounds(level ${board.level}, seed ${board.seed})[${board.roundIndex}]`
		);
	}

	return { ok: errors.length === 0, checks, errors };
}

export const DEMO_VALIDATION: DemoValidation = validateDemoBoards();
if (!DEMO_VALIDATION.ok) {
	throw new Error(`Invalid sort-color prototype demo boards: ${DEMO_VALIDATION.errors.join('; ')}`);
}

/** Distinct shared shape.* stickers used across the four demo boards. */
export function demoCombos(
	boards: SortDemoBoard[] = DEMO_BOARDS
): Array<{ color: ColorId; shape: ShapeId; artKey: string }> {
	const seen = new Set<string>();
	const combos: Array<{ color: ColorId; shape: ShapeId; artKey: string }> = [];
	for (const board of boards) {
		for (const item of board.items) {
			const artKey = shapeArtKey(item.color, item.shape);
			if (seen.has(artKey)) continue;
			seen.add(artKey);
			combos.push({ color: item.color, shape: item.shape, artKey });
		}
	}
	return combos;
}

export const DEMO_COMBOS = demoCombos();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function shapeArtKey(color: ColorId, shape: ShapeId): string {
	return `shape.${color}.${shape}`;
}
