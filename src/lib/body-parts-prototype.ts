/**
 * THROWAWAY PROTOTYPE — Body parts redesign, round 1 (mechanics).
 * Three genuinely different mechanics that teach the same learning goal:
 * "See a figure. Tap the body part you hear."
 * Never merged.
 */
import type { BodyPartId } from './body-parts.js';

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
		label: 'Check-up poster',
		tagline: 'Tap the body part directly on the friendly check-up poster',
		subtitle:
			'Look at the kid on the check-up poster, then tap the body part named in the question.',
		doneTitle: 'Check-up poster complete!',
		doneSubtitle: 'Every body part was found right on the poster.'
	},
	{
		key: 'B',
		label: 'Plaster doctor',
		tagline: 'Drag a star plaster onto the right body part (or tap that spot)',
		subtitle:
			'Drag the star plaster onto the right spot on the figure — or simply tap that spot on the figure.',
		doneTitle: 'Plaster doctor complete!',
		doneSubtitle: 'All four star plasters are stuck on the right spots.'
	},
	{
		key: 'C',
		label: 'Robo-Pal wake-up',
		tagline: 'Tap a robot body part and Robo-Pal moves it with lights',
		subtitle:
			'Tap the body part on Robo-Pal — each right tap wakes that part up with lights and motion.',
		doneTitle: 'Robo-Pal is awake!',
		doneSubtitle: 'Every robot body part beeped, blinked and waved.'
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

/** Four demo rounds mirroring the real level ladder: 2, 3, 4 and 5 choices. */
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

/** Positions (in % of the 300×430 figure box) for plasters and sparkle bursts. */
export const PART_SPOTS: Record<BodyPartId, { x: number; y: number; r: number }> = {
	head: { x: 50, y: 13, r: -6 },
	eye: { x: 42, y: 21.8, r: 8 },
	nose: { x: 50, y: 26.5, r: -4 },
	mouth: { x: 50, y: 31, r: 6 },
	ear: { x: 71.3, y: 22.8, r: -8 },
	arm: { x: 73, y: 53, r: 24 },
	hand: { x: 82, y: 63.3, r: -12 },
	leg: { x: 58.7, y: 81.9, r: 8 },
	foot: { x: 60.7, y: 92.6, r: -6 },
	tummy: { x: 50, y: 58.6, r: -5 }
};

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function demoBoard(index: number): BodyDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}
