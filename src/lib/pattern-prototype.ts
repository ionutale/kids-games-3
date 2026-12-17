/**
 * THROWAWAY PROTOTYPE logic for the What comes next? (pattern) redesign round 2.
 *
 * Iteration round: the user picked **A — Pattern train** from round 1. Three
 * concrete interaction + sticker/UI iterations of the toy-train mechanic:
 *   A. Countryside express — refined tap: sunny countryside railway; the right
 *      wagon physically rolls from the siding into the last car and couples.
 *   B. Tabletop drag express — playroom wooden floor and rug: drag a wagon
 *      from the tray onto the empty car (magnetic snap; tap still dispatches).
 *   C. Station crane — station platform with a toy gantry crane and colored
 *      sticker crates: tap the next crate and the crane reaches, lifts,
 *      carries and lowers it into the empty car.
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

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Countryside express',
		tagline:
			'Refined sunny countryside railway: rolling hills, drifting clouds, flowers and a station deck; tap a candidate wagon on the siding and the right wagon physically rolls into the last car with a bump, sparkles and a chuffing engine.',
		tryThis:
			'Tap the wagon that comes next. Watch the right wagon roll across from the siding into the last car before it couples (a wrong wagon wobbles coral and rolls back), and finish all 3 rows. Ask: does the rolling trip, richer countryside scene and engine chuff make the payoff feel more alive than round 1’s train, and is the left-to-right order still clear?'
	},
	{
		key: 'B',
		label: 'Tabletop drag express',
		tagline:
			'Playroom-floor tabletop railway on a round rug: grab a wooden wagon from the tray and drag it onto the empty car — the slot glows honey when you are close and the wagon snaps in (or just tap it) — wrong wagons wobble coral and spring back.',
		tryThis:
			'Grab a wagon with the mouse and drag it toward the empty last car: the slot glows honey when you are close and the wagon snaps in. Try dragging a wrong wagon onto the slot (wobbles coral and springs back), then the right one (couples with sparkles and a chuff). Tapping a wagon also dispatches it. Finish all 3 rows. Ask: is dragging the wagon to the train fun and forgiving, or does dragging feel fiddly next to tapping?'
	},
	{
		key: 'C',
		label: 'Station crane',
		tagline:
			'Station platform with a toy gantry crane: colored shape-sticker crates wait on the platform; tap the next crate and the crane reaches down, lifts it, carries it over and lowers it into the empty car with sparkles.',
		tryThis:
			'Tap the crate that comes next. A wrong crate wobbles coral and stays on the platform; the right crate is reached, lifted, carried and lowered by the gantry crane into the last car before the train chuffs. Finish all 3 rows. Ask: is watching the crane load the crate a satisfying “automatic” payoff, is the roughly 1.5-second crane trip too slow on a long row, and is the crane easy to follow?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
