/**
 * THROWAWAY PROTOTYPE — Make 10 redesign, round 2 (ten-frame iterations).
 * Round 1 explored three mechanics and picked A Ten-frame orchard. This round
 * iterates that chosen wooden 2 × 5 ten-frame mechanic three concrete ways over
 * the same four demo boards (levels 1, 4, 7 and 10) with the shared realistic
 * fruit.* stickers:
 *   A Golden morning orchard    — golden sunlit orchard, tap the wooden tile.
 *   B Bunny's packing crate    — cozy packing shed, drag or tap the number tag.
 *   C Moonlit lantern ten-frame — indigo evening garden, tap the glowing tile.
 * Never merged.
 */

export type PrototypeVariantKey = 'A' | 'B' | 'C';

export type PrototypeFruitId =
	| 'apple'
	| 'banana'
	| 'cherry'
	| 'grapes'
	| 'lemon'
	| 'orange'
	| 'peach'
	| 'pear'
	| 'strawberry'
	| 'watermelon';

export interface PrototypeVariant {
	key: PrototypeVariantKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_VARIANTS: PrototypeVariant[] = [
	{
		key: 'A',
		label: 'Golden morning orchard',
		tagline: 'Count the fruit in the ten-frame and tap the tile that fills the rest to 10',
		doneTitle: 'Golden morning orchard complete!',
		doneSubtitle: 'Every ten-frame made 10.'
	},
	{
		key: 'B',
		label: "Bunny's packing crate",
		tagline: 'Drag or tap the number tag into the crate ten-frame to fill it to 10',
		doneTitle: 'Packing crate complete!',
		doneSubtitle: 'Every crate was packed to 10.'
	},
	{
		key: 'C',
		label: 'Moonlit lantern ten-frame',
		tagline: 'Tap the glowing tile that lights every empty cell to reach 10',
		doneTitle: 'Moonlit ten-frame complete!',
		doneSubtitle: 'Every lantern cell added up to 10.'
	}
];

export interface MakeTenDemoBoard {
	id: number;
	level: number;
	fruit: PrototypeFruitId;
	shown: number;
	answer: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: MakeTenDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: 9,
		answer: 1,
		options: [1, 2],
		label: 'Level 1 · apple'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 7,
		answer: 3,
		options: [8, 3, 4],
		label: 'Level 4 · banana'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 4,
		answer: 6,
		options: [6, 7, 5, 9],
		label: 'Level 7 · lemon'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 6,
		answer: 4,
		options: [5, 4, 6, 3, 8],
		label: 'Level 10 · watermelon'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const SHARED_TRAY_FRUITS: PrototypeFruitId[] = [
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

export const TARGET = 10;
export const CELL_COUNT = 10;
export const TEN_CELLS: number[] = Array.from({ length: CELL_COUNT }, (_, i) => i);
export const PIP_COUNT = 3;
export const WIN_STARS = 3;
export const TRAY_COLS = 5;

/** Right-answer hold before the honey pip fills and the board advances. */
export const HOLD_MS = 1040;
/** Wrong-answer lock: tiles and pointer input ignored, misses counted. */
export const LOCK_MS = 900;
/** Per-cell stagger for the answer fruit filling the remaining ten-frame cells. */
export const FILL_STAGGER_MS = 45;
export const SPARK_COUNT = 6;

/** Pointer movement that turns a press on a B tag into a drag (≤ = tap). */
export const DRAG_THRESHOLD_PX = 8;
/** Drop-away tolerance around the B apple crate: release outside cancels calmly. */
export const DROP_TOLERANCE_PX = 8;
/** Short guard after a drag ends so the spring-back ghost is not re-grabbed. */
export const DRAG_BUSY_MS = 140;

export function fruitArtKey(fruit: PrototypeFruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null | undefined): value is PrototypeVariantKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function variantConfig(key: PrototypeVariantKey): PrototypeVariant {
	return PROTOTYPE_VARIANTS.find((item) => item.key === key) ?? PROTOTYPE_VARIANTS[0];
}

/** State-panel equation: hidden right addend until the answer is right. */
export function equationText(shown: number, right: number | null): string {
	return right === null ? `${shown} + ? = ${TARGET}` : `${shown} + ${right} = ${TARGET}`;
}

/** Empty dashed cells still waiting in the ten-frame. */
export function emptyCellsFor(shown: number): number {
	return Math.max(0, TARGET - shown);
}

/** Stagger delay for the nth answer fruit popping / lighting up. */
export function fillDelayMs(index: number, stagger: number = FILL_STAGGER_MS): number {
	return index * stagger;
}

/** True once pointer movement passes the tap/drag threshold. */
export function dragExceededThreshold(
	dx: number,
	dy: number,
	threshold: number = DRAG_THRESHOLD_PX
): boolean {
	return Math.hypot(dx, dy) > threshold;
}

export interface DropRect {
	l: number;
	t: number;
	r: number;
	b: number;
}

/** True when a pointer position is over the crate (inflated by the drop tolerance). */
export function isDropOnTarget(
	point: { x: number; y: number },
	rect: DropRect | null | undefined,
	tolerance: number = DROP_TOLERANCE_PX
): boolean {
	if (!rect) return false;
	return (
		point.x >= rect.l - tolerance &&
		point.x <= rect.r + tolerance &&
		point.y >= rect.t - tolerance &&
		point.y <= rect.b + tolerance
	);
}
