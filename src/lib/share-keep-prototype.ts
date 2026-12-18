/**
 * THROWAWAY PROTOTYPE — Share or keep redesign, round 1 (mechanics).
 * Three genuinely different mechanics for the same learning goal:
 * "See a kind choice. Tap share or keep."
 *   A Kindness baskets  — drag the scene photo into the Share basket or Keep box (or tap a container).
 *   B Kindness see-saw  — tap a Share/Keep tray and the wooden see-saw tips toward that choice.
 *   C Kindness doors    — tap a Share/Keep door and it swings open to welcome the scene picture.
 * Never merged.
 */
import type { ShareKeepId, ShareKeepScene } from './share-keep.js';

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
		label: 'Kindness baskets',
		tagline: 'Drag the picture into the Share basket or Keep box — or tap a container',
		subtitle:
			'Drag the picture into the Share basket or the Keep box — or simply tap the right container.',
		doneTitle: 'Kindness baskets complete!',
		doneSubtitle: 'Every scene landed in its kind place.'
	},
	{
		key: 'B',
		label: 'Kindness see-saw',
		tagline: 'Tap a tray and the wooden see-saw tips toward your choice',
		subtitle: 'Tap the Share tray or the Keep tray — the see-saw tips toward your choice.',
		doneTitle: 'Kindness see-saw complete!',
		doneSubtitle: 'Every scene tipped the see-saw the kind way.'
	},
	{
		key: 'C',
		label: 'Kindness doors',
		tagline: 'Tap a door and it swings open to welcome the picture',
		subtitle: 'Tap the Share door or the Keep door — the right door swings open.',
		doneTitle: 'Kindness doors complete!',
		doneSubtitle: 'Every scene found the right door.'
	}
];

export interface ShareDemoBoard {
	id: number;
	level: number;
	scenes: number;
	scene: ShareKeepScene;
	answer: ShareKeepId;
	options: ShareKeepId[];
	label: string;
	description: string;
}

/** Four demo boards mirroring the scene-count ladder (2 → 4 → 6 scenes). */
export const DEMO_BOARDS: ShareDemoBoard[] = [
	{
		id: 1,
		level: 1,
		scenes: 2,
		scene: 'two-kids-toy',
		answer: 'share',
		options: ['share', 'keep'],
		label: 'Level 1 · 2 scenes · two-kids-toy → share',
		description: 'Board 1 Level 1 / 2 scenes / two-kids-toy → share'
	},
	{
		id: 2,
		level: 4,
		scenes: 4,
		scene: 'hug-teddy',
		answer: 'keep',
		options: ['share', 'keep'],
		label: 'Level 4 · 4 scenes · hug-teddy → keep',
		description: 'Board 2 Level 4 / 4 scenes / hug-teddy → keep'
	},
	{
		id: 3,
		level: 7,
		scenes: 6,
		scene: 'split-snack',
		answer: 'share',
		options: ['keep', 'share'],
		label: 'Level 7 · 6 scenes · split-snack → share',
		description: 'Board 3 Level 7 / 6 scenes / split-snack → share'
	},
	{
		id: 4,
		level: 10,
		scenes: 6,
		scene: 'private-box',
		answer: 'keep',
		options: ['keep', 'share'],
		label: 'Level 10 · 6 scenes · private-box → keep',
		description: 'Board 4 Level 10 / 6 scenes / private-box → keep'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const ALL_SCENES: ShareKeepScene[] = [
	'two-kids-toy',
	'split-snack',
	'pass-ball',
	'hug-teddy',
	'own-cup',
	'private-box'
];

export function sceneArtKey(scene: ShareKeepScene): string {
	return `batch.share-keep.${scene}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
