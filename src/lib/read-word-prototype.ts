/**
 * THROWAWAY PROTOTYPE — Read the word redesign, round 2 (iterations).
 *
 * Three interaction + sticker/UI iterations of the round-1 pick "A Storybook
 * nook", over the same four demo boards, using only the existing shared art
 * (FruitArt fruit.* stickers, ShapeArt red shapes and BunnyFace feelings +
 * bunny buddy):
 *   A. Sunny morning storybook — bright sunlit reading nook; read the word on
 *      the left page of the open storybook and tap the matching picture card;
 *      the art pops into the dashed honey frame on the right page.
 *   B. Moonlit bedtime storybook — deep indigo bedtime nook with a night window,
 *      crescent moon, twinkling stars, lantern glow and a star mobile; the
 *      lantern-lit storybook glows honey-cream and cards sit in a crescent.
 *   C. Bunny's library card-alley — wood-panelled library nook with a tall
 *      bookshelf, rolling ladder, green banker's lamp, armchair and bunny
 *      librarian; drag the matching picture card into the library book's page
 *      frame (or just tap the card).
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
		label: 'Sunny morning storybook',
		tagline: 'Read the word on the sunlit page and tap the matching picture card',
		subtitle:
			'Read the word on the sunlit left page, then tap the picture card that matches it — the picture pops into the honey frame on the right page.',
		doneTitle: 'Morning storybook complete!',
		doneSubtitle: 'Every word found its picture.'
	},
	{
		key: 'B',
		label: 'Moonlit bedtime storybook',
		tagline: 'Read the bedtime word and tap the picture that belongs in the glowing frame',
		subtitle:
			'Read the bedtime word by lantern light, then tap the picture card that belongs in the glowing golden frame.',
		doneTitle: 'Bedtime storybook complete!',
		doneSubtitle: 'Every bedtime word found its picture.'
	},
	{
		key: 'C',
		label: "Bunny's library card-alley",
		tagline: "Drag or tap the matching picture card into the library book's frame",
		subtitle:
			"Read the word on the library book's left page, then drag the matching picture card into the frame — or just tap the card.",
		doneTitle: 'Library card-alley complete!',
		doneSubtitle: 'Every word found its picture card.'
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

export function isIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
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
