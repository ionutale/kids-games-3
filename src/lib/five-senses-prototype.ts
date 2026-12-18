/**
 * THROWAWAY PROTOTYPE — Five senses redesign, round 1 (mechanics).
 * Three genuinely different mechanics for the same learning goal:
 * "See a cue. Tap which sense."
 *   A Sense Squad   — drag the cue card into the matching sense buddy (or tap a buddy).
 *   B Sense-o-meter — tap a sense on the round dial; the brass pointer swings to it.
 *   C Bubble Pop    — pop the sense bubble that matches the floating cue bubble.
 * Never merged.
 */
import type { SenseCue, SenseId } from './five-senses.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Sense Squad',
		tagline: 'Drag the cue card into the matching sense buddy — or tap a buddy',
		subtitle:
			'Drag the picture to the sense buddy that can sense it — or simply tap the right buddy.',
		doneTitle: 'Sense Squad complete!',
		doneSubtitle: 'Every cue found the right sense buddy.'
	},
	{
		key: 'B',
		label: 'Sense-o-meter',
		tagline: 'Tap a sense on the round dial and the brass pointer swings to it',
		subtitle: 'Tap the sense that matches the picture — the golden pointer swings to your answer.',
		doneTitle: 'Sense-o-meter complete!',
		doneSubtitle: 'Every cue set the dial to the right sense.'
	},
	{
		key: 'C',
		label: 'Bubble Pop',
		tagline: 'Pop the bubbly sense that matches the floating cue bubble',
		subtitle: 'Pop the bubble with the sense that matches the floating picture.',
		doneTitle: 'Bubble pop complete!',
		doneSubtitle: 'Every cue popped the right sense bubble.'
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

/** Temporary palette per sense shared by the prototype buddy / dial / bubble art. */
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

/**
 * Dial angles (degrees clockwise from the top) for `count` sense buttons,
 * symmetric around the top and offset by half a step when `count` is odd so
 * no button sits under the resting pointer at 0°: 2 → -90/+90,
 * 3 → -60/+60/180, 4 → -135/-45/+45/+135, 5 → -108/-36/+36/+108/180.
 */
export function dialAngles(count: number): number[] {
	const offset = count % 2 === 1 ? 180 / count : 0;
	return Array.from(
		{ length: count },
		(_, index) => (index - (count - 1) / 2) * (360 / count) + offset
	);
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function demoBoard(index: number): FiveDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}
