/**
 * THROWAWAY PROTOTYPE — Share or keep redesign, round 2 (Kindness baskets
 * interaction + sticker/UI iterations).
 * Three iterations of the chosen Kindness baskets mechanic over the same four
 * demo boards, now with the 6 realistic 3D film `batch.share-keep.*` stickers:
 *   A Sunny playroom        — drag or tap a realistic scene sticker into the Share basket or Keep chest.
 *   B Kindness post boxes   — tap the scene postcard to pick it up, then tap the Share mailbox or Keep locker.
 *   C Kindness express      — tap a Share/Keep train wagon; the right wagon rolls over to collect the sticker.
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
		label: 'Sunny playroom',
		tagline: 'Drag or tap the realistic scene sticker into the Share basket or Keep chest',
		subtitle:
			'Drag the scene sticker into the Share basket or the Keep chest — or simply tap the right container.',
		doneTitle: 'Sunny playroom complete!',
		doneSubtitle: 'Every scene landed in its kind place.'
	},
	{
		key: 'B',
		label: 'Kindness post boxes',
		tagline: 'Pick up the scene postcard, then tap the Share mailbox or Keep locker',
		subtitle:
			'Tap the postcard to pick it up, then tap the Share mailbox or the Keep locker to post it.',
		doneTitle: 'Kindness post boxes complete!',
		doneSubtitle: 'Every scene got the right stamp.'
	},
	{
		key: 'C',
		label: 'Kindness express',
		tagline: 'Tap a wagon and the right train wagon rolls over to collect the sticker',
		subtitle:
			'Tap the Share wagon or the Keep wagon — the right wagon rolls over to pick up the scene sticker.',
		doneTitle: 'Kindness express complete!',
		doneSubtitle: 'Every scene rode away in the right wagon.'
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

/** Web path of the realistic 3D film sticker for a scene. */
export function sceneSticker(scene: ShareKeepScene): string {
	return `/stickers/sharekeep/${scene}.webp`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
