/**
 * THROWAWAY PROTOTYPE — Wash your hands redesign, round 2 (Sudsy sink
 * interaction + sticker/UI iterations).
 * Three iterations of the chosen Sudsy sink mechanic over the same four demo
 * boards, now with the 6 realistic 3D film `wash.step.*` stickers:
 *   A Sunny morning sink — drag or tap a realistic step sticker onto the sink; it acts the step out.
 *   B Bubble spa         — tap a step sticker and it flies into a bubbling spa sink; bead shelf fills.
 *   C Wash-day line      — pick up a sticker, tap the sink (or drag it); stickers peg on a clothesline.
 * Never merged.
 */
import type { StepId } from './wash-hands.js';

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
		label: 'Sunny morning sink',
		tagline: 'Drag or tap a step sticker onto the sunny sink — it acts the step out',
		subtitle:
			'Drag a step sticker onto the sink — or simply tap it — and watch the water, soap and bubbles work.',
		doneTitle: 'Sunny morning sink complete!',
		doneSubtitle: 'Every step washed, rinsed and dried in the right order.'
	},
	{
		key: 'B',
		label: 'Bubble spa',
		tagline: 'Tap a step sticker and it flies into the bubbling spa sink',
		subtitle:
			'Tap a step sticker and it flies to the sink — the spa sink acts each step out in order.',
		doneTitle: 'Bubble spa complete!',
		doneSubtitle: 'Every step bubbled, rinsed and dried in the right order.'
	},
	{
		key: 'C',
		label: 'Wash-day line',
		tagline: 'Pick up a sticker, tap the sink, and peg it on the line in order',
		subtitle:
			'Tap a sticker to pick it up, then tap the sink — or drag the sticker straight onto the sink.',
		doneTitle: 'Wash-day line complete!',
		doneSubtitle: 'Every hand-washing step is pegged in the right place.'
	}
];

export const ALL_STEPS: StepId[] = ['wet', 'soap', 'rub', 'fingers', 'rinse', 'dry'];

export interface WashDemoBoard {
	id: number;
	level: number;
	steps: StepId[];
	deck: StepId[];
	label: string;
}

/** Four demo boards mirroring the real level ladder (3, 4, 5 and 6 steps). */
export const DEMO_BOARDS: WashDemoBoard[] = [
	{
		id: 1,
		level: 1,
		steps: ['wet', 'soap', 'dry'],
		deck: ['soap', 'dry', 'wet'],
		label: 'Level 1 · 3 steps · wet → soap → dry'
	},
	{
		id: 2,
		level: 3,
		steps: ['wet', 'soap', 'rub', 'dry'],
		deck: ['rub', 'wet', 'dry', 'soap'],
		label: 'Level 3 · 4 steps · wet → soap → rub → dry'
	},
	{
		id: 3,
		level: 6,
		steps: ['wet', 'soap', 'fingers', 'rinse', 'dry'],
		deck: ['rinse', 'soap', 'dry', 'wet', 'fingers'],
		label: 'Level 6 · 5 steps · wet → soap → fingers → rinse → dry'
	},
	{
		id: 4,
		level: 10,
		steps: ['wet', 'soap', 'rub', 'fingers', 'rinse', 'dry'],
		deck: ['fingers', 'dry', 'soap', 'rinse', 'wet', 'rub'],
		label: 'Level 10 · 6 steps · wet → soap → rub → fingers → rinse → dry'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export function stepArtKey(step: StepId): string {
	return `wash.step.${step}`;
}

/** Web path of the realistic 3D film sticker for a step. */
export function stepSticker(step: StepId): string {
	return `/stickers/wash/step-${step}.webp`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
