/**
 * THROWAWAY PROTOTYPE — Seasons redesign, round 1 (mechanics).
 * Three genuinely different mechanics that teach the same learning goal:
 * "See a scene. Tap spring, summer, autumn, or winter."
 * Never merged.
 */
import type { SeasonId } from './seasons.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Season wheel',
		tagline: 'Tap the season word on the wooden year wheel around the picture'
	},
	{
		key: 'B',
		label: 'Season mail',
		tagline: 'Tap or drag the scene postcard into a labelled mailbox'
	},
	{
		key: 'C',
		label: 'Season railway',
		tagline: 'Send the toy train along the rails to the matching station'
	}
];

export interface SeasonsDemoBoard {
	id: number;
	scene: SeasonId;
	options: SeasonId[];
	label: string;
}

/** Four demo boards that mirror the real level ladder: 2, 3, 3-tight and 4 choices. */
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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function demoBoard(index: number): SeasonsDemoBoard {
	return DEMO_BOARDS[index] ?? DEMO_BOARDS[0];
}

/** Ring positions (cos/sin on the unit circle) for the wheel medallions, top first. */
export function wheelPositions(count: number): { cos: number; sin: number }[] {
	const total = Math.max(1, count);
	return Array.from({ length: total }, (_, index) => {
		const angle = ((360 / total) * index - 90) * (Math.PI / 180);
		return { cos: Math.cos(angle), sin: Math.sin(angle) };
	});
}

/** Horizontal percentage of a station in the railway row. */
export function stationPercent(index: number, count: number): number {
	return ((index + 0.5) / Math.max(1, count)) * 100;
}

export const RAIL_HOME_PERCENT = 50;
