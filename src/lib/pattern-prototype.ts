/**
 * THROWAWAY PROTOTYPE logic for the What comes next? (pattern) redesign round 4.
 *
 * Iteration round 3: the user picked **A — Countryside station** and asked to
 * iterate again. Three fresh interaction + sticker/UI variations of the
 * countryside station on the same three demo rows:
 *   A. Golden meadow — richer sunny storybook meadow: station sign, hut, trees,
 *      picket fence, butterflies, rope-and-brass crates, bunting bell on the crane
 *      that rings on landing; one tap starts the same calm crane loading trip.
 *   B. Magnet crane — a brass horseshoe magnet replaces the claw; the crate is
 *      pulled up, swings like a pendulum while the trolley glides across and
 *      bounces softly into the car. Snappier rhythm.
 *   C. Whistle & roll — cozy station with a clock and lamp post; after the crane
 *      loads the crate, press the whistle button to blow the whistle: the loaded
 *      train rolls out, the next row's train rolls in from the left.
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
		label: 'Golden meadow',
		tagline:
			'Richer sunny meadow station: station sign, little hut and trees, white picket fence, butterflies, rope-tied wooden crates and a brass bell on the gantry crane that rings as the crate lands; one tap starts the calm crane loading trip.',
		tryThis:
			'Tap the crate that comes next. Watch the teal-and-brass gantry crane reach down, lift the right crate, carry it over and lower it into the empty car with sparkles while the brass bell rings and the engine chuffs; a wrong crate wobbles coral and stays on the deck. Finish all 3 rows. Ask: does the golden meadow station with sign, fence, hut and bell feel like the finished picture-book countryside, and does the bell moment make loading more satisfying?'
	},
	{
		key: 'B',
		label: 'Magnet crane',
		tagline:
			'Brass horseshoe magnet instead of the claw: tap a crate and the magnet pulls it up, the crate swings like a pendulum as the trolley glides across, then it bounces softly into the car. Snappier trip with a morning-meadow palette and steel-trimmed crates.',
		tryThis:
			'Tap the crate that comes next. The brass magnet drops, hums and pulls the right crate up; the crane swings it across the meadow in a gentle pendulum arc and lowers it into the last car with a soft bounce, sparkles and a chuff; a wrong crate is only nudged back with a coral wobble. Finish all 3 rows. Ask: does the magnet and swinging crate make the crane trip feel livelier and more playful than the claw, is the swing easy to follow, and is it still calm enough?'
	},
	{
		key: 'C',
		label: 'Whistle & roll',
		tagline:
			'Station with a clock and lamp post, and parcels tied with twine: after the crane loads the crate, a whistle button appears — press it and the loaded train rolls out to the right while the next row’s train rolls in from the left.',
		tryThis:
			'Tap the crate that comes next: the crane loads it into the empty car and a honey button with a little whistle appears. Press it — the loaded train rolls away to the right and the next row’s train rolls in from the left to stop at the platform. Finish all 3 rows and watch the last train roll off before the done screen. Ask: does blowing the whistle to roll the train to the next row make each row feel like a little journey, and is the short roll-in wait clear and fun?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
