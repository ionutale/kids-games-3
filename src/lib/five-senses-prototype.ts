/**
 * THROWAWAY PROTOTYPE — Five senses redesign, round 2 (Sense Squad iterations).
 * The user picked A — Sense Squad in round 1. This round keeps the sorting
 * mechanic (drag/tap the cue to the matching sense buddy) and prototypes three
 * interaction + sticker/UI iterations, now with realistic 3D film `senses.*`
 * cue stickers:
 *   A Golden playroom        — sunlit playroom, die-cut cue sticker on a wooden easel,
 *                              wooden sense buddies + bowls, drag or tap.
 *   B Picnic blanket sort    — park picnic blanket, cue on a plate, woven sense baskets
 *                              with lift-up lids, drag or tap.
 *   C Sense Squad characters — pastel clubhouse, kawaii sense characters; tap the cue to
 *                              pick it up then tap a character (or drag), flying sticker
 *                              collection with hearts.
 * Never merged.
 */
import type { SenseCue, SenseId } from './five-senses.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden playroom',
		tagline: 'Sunlit playroom, die-cut cue stickers on the easel, wooden buddies and bowls',
		subtitle:
			'Drag the sticker from the easel into the sense buddy that can sense it — or simply tap a buddy.',
		doneTitle: 'Golden playroom complete!',
		doneSubtitle: 'Every cue found the right sense buddy.'
	},
	{
		key: 'B',
		label: 'Picnic blanket sort',
		tagline: 'Park picnic blanket, cue on a plate, woven sense baskets with lift-up lids',
		subtitle:
			'Drag the sticker from the picnic plate into the basket for the right sense — or simply tap a basket.',
		doneTitle: 'Picnic sort complete!',
		doneSubtitle: 'Every cue landed in the right sense basket.'
	},
	{
		key: 'C',
		label: 'Sense Squad characters',
		tagline: 'Kawaii sense characters: tap the sticker to pick it up then tap a buddy, or drag',
		subtitle:
			'Tap the sticker to pick it up, then tap the sense character that matches — or drag it straight over.',
		doneTitle: 'Sense Squad Club complete!',
		doneSubtitle: 'Every cue sticker joined the right sense friend.'
	}
];

export interface FiveDemoBoard {
	id: number;
	level: number;
	senses: SenseId[];
	cue: SenseCue;
	answer: SenseId;
	label: string;
}

/** Four demo boards mirroring the real 2 → 3 → 4 → 5 sense ladder. */
export const DEMO_BOARDS: FiveDemoBoard[] = [
	{
		id: 1,
		level: 1,
		senses: ['see', 'hear'],
		cue: 'drum',
		answer: 'hear',
		label: 'Level 1 · 2 senses · drum → hear'
	},
	{
		id: 2,
		level: 3,
		senses: ['see', 'hear', 'smell'],
		cue: 'flower',
		answer: 'smell',
		label: 'Level 3 · 3 senses · flower → smell'
	},
	{
		id: 3,
		level: 5,
		senses: ['see', 'hear', 'smell', 'taste'],
		cue: 'cookie',
		answer: 'taste',
		label: 'Level 5 · 4 senses · cookie → taste'
	},
	{
		id: 4,
		level: 10,
		senses: ['see', 'hear', 'smell', 'taste', 'touch'],
		cue: 'ice',
		answer: 'touch',
		label: 'Level 10 · 5 senses · ice → touch'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Shared palette / character colours per sense. */
export const SENSE_META: Record<SenseId, { color: string; soft: string; ring: string }> = {
	see: { color: '#4a9fe0', soft: '#dbeeff', ring: '#8cc6f0' },
	hear: { color: '#e0961a', soft: '#fff0cf', ring: '#f7c873' },
	smell: { color: '#d9739a', soft: '#fde3ec', ring: '#f2a8bd' },
	taste: { color: '#d9534f', soft: '#ffe1de', ring: '#f09088' },
	touch: { color: '#3f9a5f', soft: '#dff3dd', ring: '#93cf96' }
};

export const SENSE_IDS: SenseId[] = ['see', 'hear', 'smell', 'taste', 'touch'];

export const ALL_CUES: SenseCue[] = [
	'rainbow',
	'book',
	'drum',
	'bell',
	'flower',
	'cookie',
	'ice',
	'soft'
];

export function cueArtKey(cue: SenseCue): string {
	return `senses.${cue}`;
}

/** Web path of the generated realistic cue sticker (pending manifest batch `senses`). */
export function cueSticker(cue: SenseCue): string {
	return `/stickers/senses/${cue}.webp`;
}

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export function demoBoard(index: number): FiveDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}
