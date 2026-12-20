/**
 * THROWAWAY PROTOTYPE — Read the word redesign, round 1 (mechanics).
 *
 * Three candidate mechanics over the same four demo boards, using only the
 * existing shared art (FruitArt fruit.* stickers, ShapeArt red shapes and
 * BunnyFace feelings + bunny buddy):
 *   A. Storybook nook — an open storybook shows the target word on its left
 *      page and an empty dashed frame on its right page; the child taps the
 *      picture card that matches and the art pops into the frame.
 *   B. Label the market crates — the target word sits on a chunky wooden
 *      produce tag; the child drags the tag onto the matching picture crate
 *      (or just taps the crate) and the label snaps onto it.
 *   C. Word-bot scanner — a boxy word-bot shows the target word on its body
 *      screen behind a conveyor belt of picture tiles; the child taps the
 *      matching tile and the bot scans it with a sweeping beam.
 * Never merged.
 */
import {
	closePartner,
	getReadLevel,
	type ReadKind,
	type ReadLevelConfig,
	type ReadRound
} from './read-word.js';
import type { FruitId } from './count-fruit.js';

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
		label: 'Storybook nook',
		tagline: 'Read the big word in the storybook and tap the picture card that matches it',
		subtitle:
			'Read the word on the left page of the big storybook, then tap the picture card that matches it — the picture pops into the right page.',
		doneTitle: 'Storybook nook complete!',
		doneSubtitle: 'Every word found its picture.'
	},
	{
		key: 'B',
		label: 'Label the market crates',
		tagline: 'Drag the word tag onto the matching picture crate — or just tap the crate',
		subtitle:
			'Read the word on the chunky produce tag, then drag it onto the picture crate that matches — or just tap that crate.',
		doneTitle: 'Market crates complete!',
		doneSubtitle: 'Every word label found its crate.'
	},
	{
		key: 'C',
		label: 'Word-bot scanner',
		tagline: 'Read the word on the robot screen and tap the matching picture on the belt',
		subtitle:
			'Read the word on the word-bot screen, then tap the picture tile on the conveyor belt that matches it.',
		doneTitle: 'Word-bot scanner complete!',
		doneSubtitle: 'Every word was scanned and matched.'
	}
];

export interface ReadDemoBoard extends ReadRound {
	id: number;
	level: number;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: ReadDemoBoard[] = [
	{
		id: 1,
		level: 1,
		kind: 'fruit',
		answer: 'apple',
		options: ['apple', 'banana'],
		label: 'Level 1 · fruit · apple'
	},
	{
		id: 2,
		level: 4,
		kind: 'shape',
		answer: 'star',
		options: ['star', 'circle'],
		label: 'Level 4 · shape · star'
	},
	{
		id: 3,
		level: 7,
		kind: 'feeling',
		answer: 'happy',
		options: ['happy', 'sad', 'angry'],
		label: 'Level 7 · feeling · happy'
	},
	{
		id: 4,
		level: 10,
		kind: 'fruit',
		answer: 'pear',
		options: ['apple', 'pear', 'orange'],
		label: 'Level 10 · fruit · pear (tight)'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const DEMO_FRUITS: FruitId[] = [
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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

function poolFor(config: ReadLevelConfig, kind: ReadKind): string[] {
	if (kind === 'fruit') return config.fruits;
	if (kind === 'shape') return config.shapes;
	return config.emotions;
}

/** True when a demo board is legal for its level config in read-word.ts. */
export function boardFitsLevel(
	board: ReadDemoBoard,
	config: ReadLevelConfig | undefined = getReadLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.kinds.includes(board.kind)) return false;
	const pool = poolFor(config, board.kind);
	if (!pool.includes(board.answer)) return false;
	if (board.options.length !== config.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	if (!board.options.every((option) => pool.includes(option))) return false;
	if (config.tight) {
		const partner = closePartner(board.kind, board.answer);
		if (partner && partner !== board.answer && !board.options.includes(partner)) return false;
	}
	return true;
}

export function equationFor(word: string): string {
	return `${word} = ?`;
}
