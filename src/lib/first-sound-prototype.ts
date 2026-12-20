/**
 * THROWAWAY PROTOTYPE — First sound redesign, round 1 (mechanics).
 *
 * Three genuinely different interaction mechanics for the same learning goal,
 * over four demo boards that mirror levels 1, 4, 7 and 10 of the real game
 * (same words, same answer letter from WORD_SOUND, same option counts and the
 * same letter pool as FIRST_SOUND_LEVELS; the two higher boards also put the
 * look-alike tight pair b/d side by side):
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
	getFirstSoundLevel,
	WORD_SOUND,
	type FirstSoundLevelConfig,
	type FirstSoundRound,
	type SoundWord
} from './first-sound.js';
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
		tagline: 'Tap the flower whose starting sound matches the picture',
		subtitle:
			'Look at the picture on the wooden plant sign, then tap the flower whose centre letter is its first sound — the flower blooms green and links to the picture.',
		doneTitle: 'Sound garden complete!',
		doneSubtitle: 'Every picture found its first sound.'
	},
	{
		key: 'B',
		label: "Bunny's sound baskets",
		tagline: "Tap the basket with the picture's starting sound",
		subtitle:
			'Look at the picture in the market crate, then tap the wicker basket whose label is its first sound — the picture hops into that basket.',
		doneTitle: 'Sound baskets complete!',
		doneSubtitle: 'Every picture found its sound basket.'
	},
	{
		key: 'C',
		label: 'Sound-bot scanner',
		tagline: 'Press the starting-sound button and let the robot scan the picture',
		subtitle:
			'Look at the picture on the conveyor belt, then press the big sound button that matches its first sound — the robot scans the picture and shows the sound.',
		doneTitle: 'Sound-bot complete!',
		doneSubtitle: 'Every picture was scanned for its first sound.'
	}
];

export interface FirstSoundDemoBoard extends FirstSoundRound {
	id: number;
	level: number;
	word: SoundWord;
	label: string;
	tight: boolean;
}

/**
 * Four demo boards mirroring levels 1, 4, 7 and 10. Every field is validated
 * against FIRST_SOUND_LEVELS + WORD_SOUND by boardFitsLevel (and by the
 * prototype test): allowed word, answer = WORD_SOUND[word], one option per
 * optionCount, all options distinct letters from the level's letter pool.
 * Boards 3 and 4 (levels 7 and 10) include the tight look-alike pair b / d.
 */
export const DEMO_BOARDS: FirstSoundDemoBoard[] = [
	{
		id: 1,
		level: 1,
		word: 'sun',
		answer: 's',
		options: ['s', 'm'],
		label: 'Level 1 · sun · s',
		tight: false
	},
	{
		id: 2,
		level: 4,
		word: 'fish',
		answer: 'f',
		options: ['f', 's', 'm'],
		label: 'Level 4 · fish · f',
		tight: false
	},
	{
		id: 3,
		level: 7,
		word: 'dog',
		answer: 'd',
		options: ['d', 'b', 's', 'f'],
		label: 'Level 7 · dog · d (b/d pair)',
		tight: true
	},
	{
		id: 4,
		level: 10,
		word: 'ball',
		answer: 'b',
		options: ['b', 'd', 'c', 'a', 't'],
		label: 'Level 10 · ball · b (b/d pair)',
		tight: true
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Look-alike letter pair mirrored at the top of the real level ladder. */
export const TIGHT_PAIRS: [string, string][] = [['b', 'd']];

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

/** Distinct starting-sound letters available at a real level config. */
export function letterPoolFor(config: FirstSoundLevelConfig): string[] {
	return [...new Set(config.words.map((word) => WORD_SOUND[word]))];
}

/** True when a demo board is legal for its level config in first-sound.ts. */
export function boardFitsLevel(
	board: FirstSoundDemoBoard,
	config: FirstSoundLevelConfig | undefined = getFirstSoundLevel(board.level)
): boolean {
	if (!config) return false;
	if (!config.words.includes(board.word)) return false;
	if (board.answer !== WORD_SOUND[board.word]) return false;
	if (board.options.length !== config.optionCount) return false;
	if (new Set(board.options).size !== board.options.length) return false;
	if (!board.options.includes(board.answer)) return false;
	const pool = letterPoolFor(config);
	if (!board.options.every((option) => pool.includes(option))) return false;
	if (config.level >= 7) {
		const tight = TIGHT_PAIRS.find(([a, b]) => pool.includes(a) && pool.includes(b));
		if (tight && !(board.options.includes(tight[0]) && board.options.includes(tight[1]))) {
			return false;
		}
	}
	return true;
}

export function equationFor(word: SoundWord): string {
	return `${word} → ?`;
}
