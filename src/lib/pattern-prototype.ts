/**
 * THROWAWAY PROTOTYPE logic for the What comes next? (pattern) redesign round 1.
 *
 * Mechanic round: three genuinely different mechanics that teach
 * "Colors in a row. Tap the color that comes next.":
 *   A. Pattern train — colored shape-sticker freight cars repeat along a toy
 *      wooden train; tap a candidate wagon on the siding and the right wagon
 *      rolls into the last car and couples, setting the engine puffing.
 *   B. Bead bracelet — colored shape-sticker beads repeat along a threading
 *      lace with curved brackets under every complete repeat chunk; tap a
 *      loose bead from the wooden tray to thread the next one, then the lace
 *      ties into a bracelet with a bow.
 *   C. Bunny's pattern path — colored shape-sticker stepping stones cross a
 *      pond; tap the next stone from the dock to lay it, then Bunny (realistic
 *      bunny-face sticker) hops across the whole path stone by stone.
 */
import type { ColorId } from './color-shapes.js';

export interface DemoRow {
	id: string;
	/** Short label shown in the kicker + state panel. */
	tag: string;
	/** Repeating color unit, e.g. ['red', 'blue'] for ABAB. */
	unit: ColorId[];
	shown: ColorId[];
	answer: ColorId;
	options: ColorId[];
}

/** Every sticker in this prototype uses the same shape so color is the only thing that changes. */
export const PATTERN_STICKER_SHAPE = 'circle' as const;

export const DEMO_ROWS: DemoRow[] = [
	{
		id: 'abab',
		tag: 'ABAB · 2 choices',
		unit: ['red', 'blue'],
		shown: ['red', 'blue', 'red', 'blue'],
		answer: 'red',
		options: ['blue', 'red']
	},
	{
		id: 'abc',
		tag: 'ABC · 3 choices',
		unit: ['red', 'blue', 'yellow'],
		shown: ['red', 'blue', 'yellow'],
		answer: 'red',
		options: ['blue', 'red', 'yellow']
	},
	{
		id: 'aabb',
		tag: 'AABB · 6 shown',
		unit: ['green', 'green', 'orange', 'orange'],
		shown: ['green', 'green', 'orange', 'orange', 'green', 'green'],
		answer: 'orange',
		options: ['green', 'orange', 'red']
	}
];

export interface UnitGroup {
	start: number;
	span: number;
}

/** Complete repeating chunks that fit inside the shown beads, aligned from the start. */
export function completeGroups(shownLength: number, unitLength: number): UnitGroup[] {
	const groups: UnitGroup[] = [];
	if (unitLength <= 1) return groups;
	for (let start = 0; start + unitLength <= shownLength; start += unitLength) {
		groups.push({ start, span: unitLength });
	}
	return groups;
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Pattern train',
		tagline:
			'A toy wooden train: colored shape-sticker freight cars repeat along the rails; tap a candidate wagon on the siding and the right one rolls into the last car and couples with a chuff — mismatched wagons wobble coral and roll back.',
		tryThis:
			'Tap the wagon that comes next. Try a wrong wagon first to see it wobble and roll back, then the right wagon to watch it roll into the last car, sparkle, and set the engine puffing. Finish all 3 rows (ABAB with 2 choices, ABC with 3 choices, long AABB with 6 shown + 3 choices). Ask: does loading the next wagon make “what comes next” feel like a playful toy story, and is the left-to-right train order easy to read?'
	},
	{
		key: 'B',
		label: 'Bead bracelet',
		tagline:
			'A threading lace of colored shape-sticker beads with soft brackets under each complete repeat chunk; tap a loose bead from the wooden tray to thread the next one — the right bead slides on, completes the row and ties into a bracelet with a bow.',
		tryThis:
			'Pick the next bead from the wooden tray. Find a wrong bead first (wobbles coral), then the right one: it threads into the empty spot and the lace ties into a bracelet with a bow. Notice the curved brackets under the first 2, 3 or 4 beads — they show one repeat chunk. Finish all 3 rows. Ask: do the repeat-chunk brackets help a 5-year-old see the pattern, and is threading beads calmer and more tactile than tapping flat buttons?'
	},
	{
		key: 'C',
		label: "Bunny's pattern path",
		tagline:
			'A pond crossing of colored shape-sticker stepping stones: tap the next stone from the dock to lay it, and when it is right Bunny (realistic bunny face sticker) hops across the whole path stone by stone — wrong stones wobble coral and sink.',
		tryThis:
			'Tap the stone that comes next. Try a wrong stone first (wobbles coral), then the right one: it plops into the empty spot and Bunny hops across every stone in order, pausing on each. Finish all 3 rows. Ask: is hopping across the whole path a more rewarding payoff than a plain row, does it still keep attention on the colors, and does the layout stay clear with 6 shown stones?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
