/**
 * THROWAWAY PROTOTYPE — Word or picture redesign, round 1 (mechanics).
 *
 * Three candidate mechanics over the same four demo boards, using only the
 * existing word-or-picture rules, emoji picture mapping (same pictures as the
 * shared syllable/spell-word banks) and shared art (BunnyFace happy + the 10
 * approved FruitArt fruit stickers):
 *   A. Storybook match — a cozy reading nook with a window, potted plant,
 *      bookshelf and rug; the target word or picture sits on the open book's
 *      left page and the option cards on the right page / tray. Tap the match
 *      and a honey link joins the pair, both cards glow green and the bunny hops.
 *   B. Market word baskets — a sunny market stall with awning, crates, hanging
 *      sign icon and the bunny shopkeeper; the target card sits on an easel
 *      above a honey basket and the option cards on the counter. Tap the match
 *      and the word + picture pair drops into the basket together.
 *   C. Word-bot matcher — a toy factory with a boxy CSS word-bot (screen face,
 *      antenna, arms) and a conveyor of cards; the target card sits on the
 *      robot's screen and the options ride the conveyor. Tap the match and a
 *      scanner beam links the pair with a honey line while the bot celebrates.
 * Never merged.
 */
import {
	getWordOrPictureLevel,
	type WopItem,
	type WopMode,
	type WordOrPictureLevelConfig,
	type WordOrPictureRound
} from './word-or-picture.js';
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
		label: 'Storybook match',
		tagline: 'Match the word to its picture or the picture to its word on the storybook page',
		subtitle:
			'Tap the card on the right page that matches the word or picture on the left page — a honey link joins the pair.',
		doneTitle: 'Storybook match complete!',
		doneSubtitle: 'Every word and picture found each other.'
	},
	{
		key: 'B',
		label: 'Market word baskets',
		tagline: 'Tap the matching word or picture card to drop the pair into the basket',
		subtitle:
			'Tap the matching card on the market counter — the word and picture pair drops into the honey basket together.',
		doneTitle: 'Market baskets complete!',
		doneSubtitle: 'Every word and picture found each other.'
	},
	{
		key: 'C',
		label: 'Word-bot matcher',
		tagline: 'Tap the matching card and let the word-bot link the pair',
		subtitle:
			'Tap the matching card on the conveyor belt — the word-bot links the pair with a honey scanner beam.',
		doneTitle: 'Word-bot complete!',
		doneSubtitle: 'Every word and picture found each other.'
	}
];

export interface WopDemoBoard extends WordOrPictureRound {
	id: number;
	level: number;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: WopDemoBoard[] = [
	{
		id: 1,
		level: 1,
		item: 'cat',
		mode: 'word-to-pic',
		answer: 'cat',
		options: ['cat', 'dog'],
		label: 'Level 1 · word-to-pic · cat'
	},
	{
		id: 2,
		level: 4,
		item: 'dog',
		mode: 'pic-to-word',
		answer: 'dog',
		options: ['dog', 'cat', 'sun'],
		label: 'Level 4 · pic-to-word · dog'
	},
	{
		id: 3,
		level: 7,
		item: 'fish',
		mode: 'word-to-pic',
		answer: 'fish',
		options: ['fish', 'cat', 'dog', 'sun'],
		label: 'Level 7 · word-to-pic · fish'
	},
	{
		id: 4,
		level: 10,
		item: 'cup',
		mode: 'pic-to-word',
		answer: 'cup',
		options: ['cup', 'cat', 'dog', 'sun', 'ball'],
		label: 'Level 10 · pic-to-word · cup'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Existing emoji picture mapping (same pictures as SYL_BANK.en / SPELL_BANK.en). */
export const WOP_PICTURES: Record<WopItem, string> = {
	cat: '🐱',
	dog: '🐶',
	sun: '☀️',
	ball: '⚽',
	fish: '🐟',
	cup: '☕'
};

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

/** True when a demo board is legal for its level config in word-or-picture.ts. */
export function boardFitsLevel(
	board: WopDemoBoard,
	config: WordOrPictureLevelConfig | undefined = getWordOrPictureLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.items.includes(board.item)) return false;
	if (!config.modes.includes(board.mode)) return false;
	if (board.answer !== board.item) return false;
	if (board.options.length !== config.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	if (!board.options.every((option) => config.items.includes(option))) return false;
	return true;
}

/** Deterministic state-panel equation: the word side of the pair faces a picture. */
export function equationFor(mode: WopMode, word: WopItem): string {
	return mode === 'word-to-pic' ? `${word} = ?` : '🖼 = ?';
}
