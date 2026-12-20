/**
 * THROWAWAY PROTOTYPE — Shadow match redesign, round 1 (mechanics).
 *
 * Fixed demo boards (levels 1, 4, 7, 10) + copy for the three mechanics.
 * Boards are single-round snapshots that obey the real SHADOW_LEVELS /
 * pickRounds rules: the answer and every option come from the level's pool,
 * the option count matches, and tight levels (7, 10) include the answer's
 * close partner from closePartner().
 *
 * Never merged.
 */

import { SHADOW_LEVELS, type ShadowKind, type ShadowRound } from './shadow-match.js';
import type { ColorId } from './color-shapes.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSubtitle: string;
}

export interface ShadowDemoBoard {
	id: number;
	level: number;
	kind: ShadowKind;
	answer: string;
	options: string[];
	color: ColorId;
	tight: boolean;
	label: string;
}

export const TOTAL_DEMO_BOARDS = 4;

export const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Shadow puppet theater',
		tagline: 'Look at the silhouette on the stage screen and tap its matching picture',
		doneTitle: 'Puppet theater complete!',
		doneSubtitle: 'Every shadow found its picture.'
	},
	{
		key: 'B',
		label: 'Sunny wall shadows',
		tagline: 'Match the shadow on the wall to the picture on the floor',
		doneTitle: 'Wall shadows complete!',
		doneSubtitle: 'Every shadow found its picture.'
	},
	{
		key: 'C',
		label: 'Shadow-bot matcher',
		tagline: "Tap the picture that matches the shadow in the robot's scanner",
		doneTitle: 'Shadow-bot complete!',
		doneSubtitle: 'Every shadow found its picture.'
	}
];

export const DEMO_FRUITS = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

/**
 * Four demo boards mirroring levels 1, 4, 7 and 10. Every value is a literal
 * so the test can parse and validate them against SHADOW_LEVELS.
 */
export const DEMO_BOARDS: ShadowDemoBoard[] = [
	{
		id: 1,
		level: 1,
		kind: 'fruit',
		answer: 'apple',
		options: ['banana', 'apple'],
		color: 'yellow',
		tight: false,
		label: 'Level 1 · fruit · apple silhouette'
	},
	{
		id: 2,
		level: 4,
		kind: 'shape',
		answer: 'star',
		options: ['heart', 'star', 'circle'],
		color: 'green',
		tight: false,
		label: 'Level 4 · shape · green star silhouette'
	},
	{
		id: 3,
		level: 7,
		kind: 'shape',
		answer: 'circle',
		options: ['square', 'star', 'circle'],
		color: 'orange',
		tight: true,
		label: 'Level 7 · shape · circle + square close pair'
	},
	{
		id: 4,
		level: 10,
		kind: 'feeling',
		answer: 'happy',
		options: ['surprised', 'tired', 'happy'],
		color: 'red',
		tight: true,
		label: 'Level 10 · feeling · happy + surprised close pair'
	}
];

export const BOARD_SUMMARY = DEMO_BOARDS.map(
	(board) =>
		`Board ${board.id} (${board.label}): ${board.answer} from ${board.options.join(', ')}`
).join('; ');

export function isMechanicKey(value: string | null | undefined): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((entry) => entry.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** State-panel equation while a board is live: e.g. "fruit · silhouette". */
export function equationFor(kind: ShadowKind): string {
	return `${kind} · silhouette`;
}

/** Shared art key rendered by FruitArt / ShapeArt / BunnyFace for a picture. */
export function pictureArtKey(kind: ShadowKind, key: string, color: ColorId): string {
	if (kind === 'fruit') return `fruit.${key}`;
	if (kind === 'shape') return `shape.${color}.${key}`;
	return `face.${key}`;
}

/** Shape of the real pickRounds() entry this demo board stands in for. */
export function boardAsRound(board: ShadowDemoBoard): ShadowRound {
	return { kind: board.kind, answer: board.answer, options: [...board.options], color: board.color };
}

/** The SHADOW_LEVELS entry a demo board mirrors. */
export function boardLevel(board: ShadowDemoBoard) {
	return SHADOW_LEVELS.find((entry) => entry.level === board.level);
}
