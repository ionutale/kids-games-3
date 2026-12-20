/**
 * THROWAWAY PROTOTYPE — Real or nonsense redesign, round 1 (mechanics).
 *
 * Three candidate mechanics over the same four demo boards, using only the
 * existing shared art (BunnyFace happy + FruitArt fruit.* stickers):
 *   A. Word detective desk — a cozy wooden desk with a magnifying glass,
 *      notebook, lamp, plant and a bunny detective; the word sits on a case
 *      file and the child stamps it with chunky wooden Real / Nonsense stamps.
 *   B. Bunny's word bakery — a sunny bakery counter with oven, rolling pin,
 *      cooling rack, shelves and a bunny baker; the word sits on a recipe card
 *      and the child taps a Real / Nonsense tray tag to bake the word cookie.
 *   C. Word-bot checker — a toy factory with a friendly boxy robot behind a
 *      conveyor word scanner; the word sits on a scanner card and the child
 *      presses console buttons so the beam sweeps and the bot turns green.
 * Never merged.
 */
import { getRealWordLevel, WORD_ANSWER, type RealWordId, type RealWordItem } from './real-word.js';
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
		label: 'Word detective desk',
		tagline: 'Read the word and stamp it Real or Nonsense',
		subtitle:
			'Read the word on the case file, then stamp it Real or Nonsense with the chunky wooden stamps.',
		doneTitle: 'Word detective complete!',
		doneSubtitle: 'Every word was checked.'
	},
	{
		key: 'B',
		label: "Bunny's word bakery",
		tagline: 'Tap the Real or Nonsense tray tag to bake the word card',
		subtitle:
			'Read the word on the recipe card, then tap the Real or Nonsense tray tag to bake the word card.',
		doneTitle: 'Word bakery complete!',
		doneSubtitle: 'Every word card was baked and checked.'
	},
	{
		key: 'C',
		label: 'Word-bot checker',
		tagline: 'Press Real or Nonsense and let the robot scan the word',
		subtitle:
			'Read the word on the word-bot scanner card, then press Real or Nonsense and let the robot scan it.',
		doneTitle: 'Word-bot complete!',
		doneSubtitle: 'Every word was scanned and checked.'
	}
];

export interface RealWordDemoBoard {
	id: number;
	level: number;
	word: RealWordItem;
	answer: RealWordId;
	options: RealWordId[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: RealWordDemoBoard[] = [
	{
		id: 1,
		level: 1,
		word: 'cat',
		answer: 'real',
		options: ['real', 'nonsense'],
		label: 'Level 1 · cat · real'
	},
	{
		id: 2,
		level: 4,
		word: 'blorp',
		answer: 'nonsense',
		options: ['nonsense', 'real'],
		label: 'Level 4 · blorp · nonsense'
	},
	{
		id: 3,
		level: 7,
		word: 'dog',
		answer: 'real',
		options: ['real', 'nonsense'],
		label: 'Level 7 · dog · real'
	},
	{
		id: 4,
		level: 10,
		word: 'miffle',
		answer: 'nonsense',
		options: ['nonsense', 'real'],
		label: 'Level 10 · miffle · nonsense'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Friendly emoji hints for real words; nonsense words stay text-only with a CSS sparkle. */
export const REAL_WORD_FRIENDS: Partial<Record<RealWordItem, string>> = {
	cat: '🐱',
	dog: '🐶',
	sun: '☀️'
};

export interface WordFriend {
	visual: string;
	caption: string;
}

export function friendFor(word: RealWordItem, answer: RealWordId): WordFriend {
	if (answer === 'real') {
		return { visual: REAL_WORD_FRIENDS[word] ?? '✓', caption: 'real thing' };
	}
	return { visual: '✦', caption: 'made-up word' };
}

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

/** True when a demo board is legal for its level config in real-word.ts. */
export function boardFitsLevel(
	board: RealWordDemoBoard,
	config = getRealWordLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.words.includes(board.word)) return false;
	if (WORD_ANSWER[board.word] !== board.answer) return false;
	if (board.options.length !== 2) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes('real') || !board.options.includes('nonsense')) return false;
	if (!board.options.includes(board.answer)) return false;
	return true;
}

export function equationFor(word: string): string {
	return `${word} = ?`;
}
