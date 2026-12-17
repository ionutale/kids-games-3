/**
 * THROWAWAY PROTOTYPE logic for the What comes next? (pattern) redesign round 3.
 *
 * Iteration round 2: the user picked **C — Station crane** and asked to
 * iterate again. Three fresh interaction + sticker/UI variations of the
 * station crane on the same three demo rows:
 *   A. Countryside station — refined sunny station: hills, sun, clouds,
 *      flowers, teal-and-brass gantry crane and wooden crates; one tap starts
 *      the crane loading sequence with a chuffing engine.
 *   B. Crane operator — two-step control: tap a crate and the crane lifts and
 *      holds it; then press the big Drop it! button or tap the glowing open
 *      car. Wrong crates bounce back out with a coral wobble.
 *   C. Night lantern station — cozy twilight: stars, crescent moon, warm
 *      lantern glow on the crane, lit engine window and star sparkles; one
 *      tap starts the lantern-lit crane loading sequence.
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
		label: 'Countryside station',
		tagline:
			'Refined sunny countryside station: hills, sun, drifting clouds, flowers on the wooden deck and a teal-and-brass gantry crane; tap a crate and the crane reaches, lifts, carries and lowers it into the empty car with sparkles and a chuffing engine.',
		tryThis:
			'Tap the crate that comes next. Watch the teal-and-brass gantry crane reach down, lift the right crate, carry it over and lower it into the last car with sparkles, then chuff the engine; a wrong crate wobbles coral and stays on the deck. Finish all 3 rows. Ask: does the sunnier station, richer crane and flowers make round 2’s station crane feel more finished and inviting, and is the crane trip still easy to follow?'
	},
	{
		key: 'B',
		label: 'Crane operator',
		tagline:
			'Two-step control: tap a crate and the crane lifts and holds it up; then press the big Drop it! button or tap the glowing honey open car to lower it in. A right crate lands with sparkles and a chuff — a wrong one bounces back out with a coral wobble.',
		tryThis:
			'You are the crane operator now. Tap a crate: the crane lifts it and holds it while the open car glows honey and a big Drop it! button appears. Press Drop it! (or tap the open car). A wrong crate is carried and lowered, then bounces straight back out onto the platform with a coral wobble and Try again; the right crate locks in with sparkles and a chuff. Finish all 3 rows. Ask: does the two-step lift-then-drop give a nice feeling of control, is it easy enough for a 5-year-old, and is it more fun than the one-tap crane?'
	},
	{
		key: 'C',
		label: 'Night lantern station',
		tagline:
			'Cozy twilight station: deep blue sky with stars and a crescent moon, warm lantern glow on the crane, lit engine window and a dark wooden platform; one tap on a crate starts the lantern-lit crane loading sequence under warm star sparkles.',
		tryThis:
			'Tap the crate that comes next. The lantern-lit crane reaches, lifts, carries and lowers the right crate into the last car while warm star sparkles pop and the engine window glows; a wrong crate wobbles coral in the dark. Finish all 3 rows. Ask: does the cozy evening lantern mood feel calm and magical for a bedtime game, are the colors still easy to read on the dark platform, and does the crane glow help you follow the crate?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
