/**
 * THROWAWAY PROTOTYPE logic for the Shape pattern redesign, round 1 (mechanics).
 *
 * Three mechanics over the same four demo boards (levels 1, 4, 7, 10):
 *   A. Pattern train (pt-) — sunny station platform and colourful shape train.
 *   B. Shape caterpillar (sc-) — sunny garden and friendly segmented caterpillar.
 *   C. Pattern bead string (pb-) — sunny craft table with a bead string, spool and bowl.
 *
 * The demo boards mirror SHAPE_PATTERN_LEVELS / pickShapeRounds:
 *   L1  abab  shown 4, 2 options  [circle star circle star] -> circle
 *   L4  aabb  shown 4, 3 options  [circle circle star star] -> circle
 *   L7  abc   shown 4, 3 options  [circle star square circle] -> star
 *   L10 mixed (abab used) shown 4, 3 options [heart square heart square] -> heart
 */
import type { ShapeId } from './color-shapes.js';
import { getShapePatternLevel, type ShapePatternKind } from './shape-pattern.js';
import type { FruitId } from './count-fruit.js';

export interface ShapeDemoBoard {
	id: number;
	level: number;
	kind: ShapePatternKind;
	/** Short label shown in the kicker. */
	label: string;
	/** Repeating unit of the pattern (one full cycle). */
	unit: ShapeId[];
	shown: ShapeId[];
	answer: ShapeId;
	options: ShapeId[];
}

export const DEMO_BOARDS: ShapeDemoBoard[] = [
	{
		id: 1,
		level: 1,
		kind: 'abab',
		label: 'Level 1 · ABAB · 2 choices',
		unit: ['circle', 'star'],
		shown: ['circle', 'star', 'circle', 'star'],
		answer: 'circle',
		options: ['star', 'circle']
	},
	{
		id: 2,
		level: 4,
		kind: 'aabb',
		label: 'Level 4 · AABB · 3 choices',
		unit: ['circle', 'circle', 'star', 'star'],
		shown: ['circle', 'circle', 'star', 'star'],
		answer: 'circle',
		options: ['square', 'circle', 'star']
	},
	{
		id: 3,
		level: 7,
		kind: 'abc',
		label: 'Level 7 · ABC · 3 choices',
		unit: ['circle', 'star', 'square'],
		shown: ['circle', 'star', 'square', 'circle'],
		answer: 'star',
		options: ['star', 'square', 'circle']
	},
	{
		id: 4,
		level: 10,
		kind: 'abab',
		label: 'Level 10 · mixed (ABAB) · 3 choices',
		unit: ['heart', 'square'],
		shown: ['heart', 'square', 'heart', 'square'],
		answer: 'heart',
		options: ['heart', 'star', 'square']
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

export const DEMO_FRUITS: FruitId[] = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

/** Close partners used by pickShapeRounds when the answer needs a third option. */
export const CLOSE_SHAPES: Record<ShapeId, ShapeId> = {
	circle: 'square',
	square: 'circle',
	triangle: 'square',
	star: 'heart',
	heart: 'star'
};

const MIXED_KINDS: ShapePatternKind[] = ['abab', 'abc', 'aabb'];

function unitWellFormed(kind: ShapePatternKind, unit: ShapeId[]): boolean {
	if (kind === 'abab') return unit.length === 2 && unit[0] !== unit[1];
	if (kind === 'abc') {
		return unit.length === 3 && new Set(unit).size === 3;
	}
	if (kind === 'aabb') {
		return (
			unit.length === 4 &&
			unit[0] === unit[1] &&
			unit[2] === unit[3] &&
			unit[0] !== unit[2]
		);
	}
	return unit.length === 3 && unit[0] !== unit[1] && unit[1] === unit[2];
}

/** True when a demo board is a legal round for its level config in shape-pattern.ts. */
export function boardFitsLevel(
	board: ShapeDemoBoard,
	config?: ReturnType<typeof getShapePatternLevel>
): boolean {
	const level = config ?? getShapePatternLevel(board.level);
	if (!level || level.level !== board.level) return false;
	if (level.kind === 'mixed') {
		if (!MIXED_KINDS.includes(board.kind)) return false;
	} else if (board.kind !== level.kind) {
		return false;
	}
	if (!unitWellFormed(board.kind, board.unit)) return false;
	if (!board.unit.every((shape) => level.shapes.includes(shape))) return false;
	if (board.shown.length !== level.shown) return false;
	if (!board.shown.every((shape) => level.shapes.includes(shape))) return false;
	for (let i = 0; i < board.shown.length; i++) {
		if (board.shown[i] !== board.unit[i % board.unit.length]) return false;
	}
	if (board.answer !== board.unit[board.shown.length % board.unit.length]) return false;
	if (!level.shapes.includes(board.answer)) return false;
	if (board.options.length !== level.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	if (!board.options.every((shape) => level.shapes.includes(shape))) return false;
	// pickShapeRounds builds options in this order: answer, pattern shapes, close partner,
	// then remaining palette shapes. Every option must come from that allowed set.
	const allowed = new Set<ShapeId>([board.answer, ...board.unit, CLOSE_SHAPES[board.answer]]);
	if (!board.options.every((shape) => allowed.has(shape))) return false;
	// The round's shown + answer must be able to come from optionsFor's pool.
	const needed = new Set<ShapeId>([board.answer, ...board.shown]);
	return [...needed].every((shape) => level.shapes.includes(shape));
}

// Fail loudly in dev if a demo board drifts from the level ladder.
for (const board of DEMO_BOARDS) {
	if (!boardFitsLevel(board)) {
		throw new Error(`Shape pattern demo board ${board.id} does not fit its level config`);
	}
}

export const MECHANICS = [
	{
		key: 'A',
		label: 'Pattern train',
		tagline: 'Read the shape pattern and tap the shape that fills the next train carriage',
		doneTitle: 'Pattern train complete!',
		doneSubtitle: 'Every shape pattern found its next shape.'
	},
	{
		key: 'B',
		label: 'Shape caterpillar',
		tagline: "Tap the shape that continues the caterpillar's pattern",
		doneTitle: 'Shape caterpillar complete!',
		doneSubtitle: 'Every pattern found its next shape.'
	},
	{
		key: 'C',
		label: 'Pattern bead string',
		tagline: 'Tap the bead that completes the shape pattern on the string',
		doneTitle: 'Bead string complete!',
		doneSubtitle: 'Every pattern found its next shape.'
	}
] as const;

export type ShapeMechanicKey = (typeof MECHANICS)[number]['key'];
export type ShapeMechanicConfig = (typeof MECHANICS)[number];

export function isShapeMechanicKey(value: string | null): value is ShapeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: ShapeMechanicKey): ShapeMechanicConfig {
	return MECHANICS.find((item) => item.key === key) ?? MECHANICS[0];
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function shapeArtKey(shape: ShapeId): string {
	return `shape.yellow.${shape}`;
}

export function shapeLabelKey(shape: ShapeId): string {
	return `shape_${shape}`;
}
