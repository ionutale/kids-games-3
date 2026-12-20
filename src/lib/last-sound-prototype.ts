/**
 * THROWAWAY PROTOTYPE — Last sound redesign, round 1 (mechanics).
 *
 * Three genuinely different interaction mechanics for the same learning goal,
 * over four demo boards that mirror levels 1, 4, 7 and 10 of the real game
 * (same words, same answer letter from WORD_END, same option counts and the
 * same letter pool as LAST_SOUND_LEVELS):
 *   A. Sound garden — sunny garden with the shared bunny gardener and a
 *      watering can; the picture sits on a wooden plant sign and each sound
 *      option is a big flower with the sound letter in its centre. Tap the
 *      right flower: it blooms green, a honey arc links its letter to the
 *      picture, a watering sparkle falls, 6 sparks fly and the bunny hops;
 *      a wrong flower wobbles coral and locks for 900 ms.
 *   B. Bunny's sound baskets — sunny market/porch with the shared bunny
 *      shopkeeper; the picture sits in a wooden crate on an easel and each
 *      sound option is a wicker basket labelled with its letter. Tap the right
 *      basket: the picture hops into it with a green ring + letter badge,
 *      6 sparks fly and the bunny hops; a wrong basket wobbles coral + locks.
 *   C. Sound-bot scanner — toy factory with a friendly boxy CSS robot (screen
 *      face, antenna, arms); a conveyor/tray carries the picture card and the
 *      large sound buttons sit on the control panel. Tap the right button: a
 *      scanner beam sweeps the picture, the robot screen shows the sound
 *      letter (and the picture word) in green, the arms raise and 6 sparks
 *      fly; a wrong button turns coral, the bot shakes and options lock.
 *
 * Existing shared art only: FirstSoundArt (pictures), BunnyFace happy (bunny)
 * and FruitArt (10-fruit tray + apple/watermelon win frame). No new art keys,
 * stickers or localized messages. Never merged.
 */
import {
	getLastSoundLevel,
	WORD_END,
	type LastSoundLevelConfig,
	type LastSoundRound,
	type LastWord
} from './last-sound.js';
import type { SoundWord } from './first-sound.js';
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
		label: 'Sound garden',
		tagline: "Tap the flower whose letter matches the picture's ending sound",
		subtitle:
			'Look at the picture on the wooden plant sign, then tap the flower whose centre letter is its ending sound — the flower blooms green and links to the picture.',
		doneTitle: 'Sound garden complete!',
		doneSubtitle: 'Every picture found its ending sound.'
	},
	{
		key: 'B',
		label: "Bunny's sound baskets",
		tagline: "Tap the basket with the picture's ending sound",
		subtitle:
			'Look at the picture in the market crate, then tap the wicker basket whose label is its ending sound — the picture hops into that basket.',
		doneTitle: 'Sound baskets complete!',
		doneSubtitle: 'Every picture found its ending basket.'
	},
	{
		key: 'C',
		label: 'Sound-bot scanner',
		tagline: 'Press the ending-sound button and let the robot scan the picture',
		subtitle:
			'Look at the picture on the conveyor belt, then press the big sound button that matches its ending sound — the robot scans the picture and shows the sound.',
		doneTitle: 'Sound-bot complete!',
		doneSubtitle: 'Every picture was scanned for its ending sound.'
	}
];

export interface LastSoundDemoBoard extends LastSoundRound {
	id: number;
	level: number;
	word: LastWord;
	label: string;
}

/**
 * Four demo boards mirroring levels 1, 4, 7 and 10. Every field is validated
 * against LAST_SOUND_LEVELS + WORD_END by boardFitsLevel (and by the
 * prototype test): allowed word, answer = WORD_END[word], one option per
 * optionCount, all options distinct letters from the level's letter pool.
 */
export const DEMO_BOARDS: LastSoundDemoBoard[] = [
	{
		id: 1,
		level: 1,
		word: 'cat',
		answer: 't',
		options: ['t', 'g'],
		label: 'Level 1 · cat · t'
	},
	{
		id: 2,
		level: 4,
		word: 'sun',
		answer: 'n',
		options: ['t', 'n', 'p'],
		label: 'Level 4 · sun · n'
	},
	{
		id: 3,
		level: 7,
		word: 'fish',
		answer: 'h',
		options: ['h', 't', 'p', 'd'],
		label: 'Level 7 · fish · h'
	},
	{
		id: 4,
		level: 10,
		word: 'moon',
		answer: 'n',
		options: ['n', 't', 'g', 'l', 'h'],
		label: 'Level 10 · moon · n'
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

export function isMechanicKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Distinct ending-sound letters available at a real level config. */
export function letterPoolFor(config: LastSoundLevelConfig): string[] {
	return [...new Set(config.words.map((word) => WORD_END[word]))];
}

/** True when a demo board is legal for its level config in last-sound.ts. */
export function boardFitsLevel(
	board: LastSoundDemoBoard,
	config: LastSoundLevelConfig | undefined = getLastSoundLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.words.includes(board.word)) return false;
	if (board.answer !== WORD_END[board.word]) return false;
	if (board.options.length !== config.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	const pool = letterPoolFor(config);
	if (!board.options.every((option) => pool.includes(option))) return false;
	return true;
}

/**
 * Picture shown by FirstSoundArt. The real page reuses the cat artwork for
 * cup and bed because FirstSoundArt has no cup/bed branch.
 */
export function pictureWordFor(word: LastWord): SoundWord {
	return (word === 'cup' || word === 'bed' ? 'cat' : word) as SoundWord;
}

export function equationFor(word: LastWord): string {
	return `${word} → ?`;
}
