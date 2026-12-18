/**
 * THROWAWAY PROTOTYPE — Body parts redesign, round 2 (Check-up poster
 * interaction + sticker/UI iterations).
 * Three concrete directions of the chosen "Check-up poster" mechanic, using
 * the generated realistic `body.figure` kid sticker (236×512 WebP).
 * Switchable by tabs, the floating dev-only pill or `?variant=A|B|C`.
 * Never merged.
 */
import type { BodyPartId } from './body-parts.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	holdMs: number;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Sunlit clinic poster',
		tagline: 'Warm wooden clinic poster with height chart, plant and taped edges',
		subtitle: 'Tap the body part right on the realistic kid sticker in the sunlit clinic poster.',
		doneTitle: 'Sunlit clinic poster complete!',
		doneSubtitle: 'Every body part was found on the warm poster.',
		holdMs: 820
	},
	{
		key: 'B',
		label: "Doctor's light table",
		tagline: 'Sky-blue clinic light table with scan reticle, LED pips and a sweep flash',
		subtitle:
			'Tap the body part on the sticker — the scan ring locks onto the right spot and lights up green.',
		doneTitle: "Doctor's light table complete!",
		doneSubtitle: 'The scan ring found every body part on the glowing light table.',
		holdMs: 920
	},
	{
		key: 'C',
		label: "Doctor's clipboard chart",
		tagline: 'Clipboard check-up chart with ruled paper, star stickers and a check stamp',
		subtitle:
			'Tap the body part on the sticker: every right tap sticks a little star reward right on that spot.',
		doneTitle: "Doctor's clipboard chart complete!",
		doneSubtitle: 'Every body part has its own star sticker on the check-up chart.',
		holdMs: 980
	}
];

export interface BodyDemoBoard {
	id: number;
	level: number;
	answer: BodyPartId;
	options: BodyPartId[];
	label: string;
}

export const ALL_PARTS: BodyPartId[] = [
	'head',
	'eye',
	'nose',
	'mouth',
	'ear',
	'arm',
	'hand',
	'leg',
	'foot',
	'tummy'
];

/** The same four demo rounds from round 1: 2, 3, 4 and 5 choices. */
export const DEMO_BOARDS: BodyDemoBoard[] = [
	{
		id: 1,
		level: 1,
		answer: 'nose',
		options: ['head', 'nose'],
		label: 'Level 1 · 2 choices · nose'
	},
	{
		id: 2,
		level: 4,
		answer: 'mouth',
		options: ['eye', 'mouth', 'hand'],
		label: 'Level 4 · 3 choices · mouth'
	},
	{
		id: 3,
		level: 7,
		answer: 'arm',
		options: ['ear', 'arm', 'hand', 'leg'],
		label: 'Level 7 · 4 choices · arm'
	},
	{
		id: 4,
		level: 10,
		answer: 'tummy',
		options: ['head', 'hand', 'tummy', 'leg', 'foot'],
		label: 'Level 10 · 5 choices · tummy'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** The processed `body.figure` WebP dimensions (matches BodyFigure's viewBox). */
export const FIGURE_W = 236;
export const FIGURE_H = 512;

/** Star-sticker / sparkle / badge anchor positions in % of the figure box. */
export const PART_SPOTS: Record<BodyPartId, { x: number; y: number; r: number }> = {
	head: { x: 48.3, y: 10.5, r: -6 },
	eye: { x: 39.8, y: 17.8, r: 8 },
	nose: { x: 48.3, y: 20.3, r: -4 },
	mouth: { x: 48.3, y: 23.0, r: 5 },
	ear: { x: 28.0, y: 18.8, r: -9 },
	arm: { x: 80.5, y: 49.8, r: 18 },
	hand: { x: 88.6, y: 61.7, r: -10 },
	leg: { x: 62.7, y: 78.1, r: 6 },
	foot: { x: 72.5, y: 91.2, r: -6 },
	tummy: { x: 48.3, y: 45.9, r: -4 }
};

/** Little star colours stuck on the clipboard chart in iteration C. */
export const STAR_COLORS = ['#f5a623', '#e4574f', '#5aa9e6', '#9b7ed9'] as const;

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export function demoBoard(index: number): BodyDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}
