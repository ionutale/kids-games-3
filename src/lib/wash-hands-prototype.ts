/**
 * THROWAWAY PROTOTYPE — Wash your hands redesign, round 1 (mechanics).
 * Three genuinely different mechanics for the same learning goal:
 * "Tap the steps in the right order."
 *   A Sudsy sink  — tap or drag the next step card onto the sink and it acts out the step.
 *   B Bubble pop  — pop the floating step bubbles in order; popped steps fill a bead trail.
 *   C Step poster — drag or tap shuffled step cards into the numbered poster slots, left to right.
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
		label: 'Sudsy sink',
		tagline: 'Tap or drag the next step card onto the sink — it acts the step out',
		subtitle:
			'Tap the step that comes next — or drag the card onto the sink — and watch the water, soap and bubbles work.',
		doneTitle: 'Sudsy sink complete!',
		doneSubtitle: 'Every step washed, rinsed and dried in the right order.'
	},
	{
		key: 'B',
		label: 'Bubble pop',
		tagline: 'Pop the floating step bubbles in order and fill the bead trail',
		subtitle: 'Pop the floating bubbles in the right order — each popped step fills the next bead.',
		doneTitle: 'Bubble pop complete!',
		doneSubtitle: 'Every step bubble popped in the right order.'
	},
	{
		key: 'C',
		label: 'Step poster',
		tagline: 'Drag shuffled step cards into the numbered poster slots, left to right',
		subtitle:
			'Drag each step card into the glowing next slot — or just tap a card to send it there.',
		doneTitle: 'Step poster complete!',
		doneSubtitle: 'Every hand-washing step is in the right place.'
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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
