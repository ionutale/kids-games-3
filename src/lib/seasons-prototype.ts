/**
 * THROWAWAY PROTOTYPE — Seasons redesign, round 2 (Season mail iterations).
 * Three concrete interaction + sticker/UI iterations of the chosen
 * "B — Season mail" mechanic, sharing the same four demo boards.
 * Switchable by tabs or `?variant=A|B|C`. Never merged.
 */
import type { SeasonId } from './seasons.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	flightMs: number;
	flightRotate: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden afternoon post office',
		tagline: 'Sunlit wooden desk with photo postcards and brass-slot mailboxes',
		subtitle:
			'Tap a wooden mailbox or drag the photo postcard across the sunlit desk into the right slot.',
		doneTitle: 'Golden afternoon post office complete!',
		doneSubtitle: 'All four seasonal photo postcards are delivered on the golden desk.',
		flightMs: 560,
		flightRotate: '7deg'
	},
	{
		key: 'B',
		label: 'Red van village',
		tagline: 'Toy-town street with a little red post van and classic pillar boxes',
		subtitle:
			'Tap a pillar postbox or drag the airmail postcard down the toy-town street into the right box.',
		doneTitle: 'Red van village route complete!',
		doneSubtitle: 'The red post van collected every seasonal postcard in the village.',
		flightMs: 500,
		flightRotate: '-10deg'
	},
	{
		key: 'C',
		label: 'Sorting office conveyor',
		tagline: 'Roller-belt counter with wooden pigeonholes and a POSTED stamp',
		subtitle:
			'Tap a sorting cubby or drag the photo postcard off the conveyor into the right pigeonhole.',
		doneTitle: 'Sorting office shift complete!',
		doneSubtitle: 'Every seasonal postcard is sorted and stamped in its pigeonhole.',
		flightMs: 520,
		flightRotate: '12deg'
	}
];

export interface SeasonsDemoBoard {
	id: number;
	scene: SeasonId;
	options: SeasonId[];
	label: string;
}

/** The same four demo boards from round 1: 2, 3, 3-tight and 4 choices. */
export const DEMO_BOARDS: SeasonsDemoBoard[] = [
	{ id: 1, scene: 'spring', options: ['winter', 'spring'], label: '2 choices · spring' },
	{ id: 2, scene: 'summer', options: ['summer', 'spring', 'winter'], label: '3 choices · summer' },
	{
		id: 3,
		scene: 'autumn',
		options: ['winter', 'summer', 'autumn'],
		label: '3 neighbouring choices · autumn'
	},
	{
		id: 4,
		scene: 'winter',
		options: ['spring', 'summer', 'autumn', 'winter'],
		label: 'all four seasons · winter'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function demoBoard(index: number): SeasonsDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}
