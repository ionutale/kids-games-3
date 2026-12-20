/**
 * THROWAWAY PROTOTYPE — Short or long word redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards (levels 1, 4, 7 and 10,
 * validated against WORD_LENGTH_LEVELS):
 *   A. Word worms — sunny garden; two chunky letter-segment word worms; a honey measuring tape
 *      with tick marks runs under the longer worm's letters.
 *   B. Word-length train — sunny station; two word trains of engine + letter wagons; honey ruler
 *      marks stretch along the longer train's cars while its chimney puffs.
 *   C. Measuring bench — cozy carpenter bench; two word planks; a honey tape measure unrolls along
 *      the longer plank to mark every letter.
 * Uses only the existing localized wordlen_* / allLevels / correctTap / tryAgain messages and the
 * shared BunnyFace + FruitArt art. Never merged.
 */
import type { FruitId } from './count-fruit.js';
import {
	WORD_LENGTH_LEVELS,
	WORD_LETTERS,
	type LengthWord,
	type WordLengthLevelConfig
} from './word-length.js';

export type MechanicKey = 'A' | 'B' | 'C';

export interface MechanicConfig {
	key: MechanicKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const MECHANICS: MechanicConfig[] = [
	{
		key: 'A',
		label: 'Word worms',
		tagline: 'Tap the longer or shorter word worm and watch the measuring tape',
		doneTitle: 'Word worms complete!',
		doneSubtitle: 'Every pair of words was measured.'
	},
	{
		key: 'B',
		label: 'Word-length train',
		tagline: 'Tap the longer or shorter word train on the platform',
		doneTitle: 'Word trains complete!',
		doneSubtitle: 'Every pair of words was measured.'
	},
	{
		key: 'C',
		label: 'Measuring bench',
		tagline: 'Tap the longer or shorter word plank to measure it',
		doneTitle: 'Measuring bench complete!',
		doneSubtitle: 'Every pair of words was measured.'
	}
];

export interface WordLengthDemoBoard {
	id: number;
	level: number;
	left: LengthWord;
	right: LengthWord;
	ask: 'longer' | 'shorter';
	answer: LengthWord;
	options: LengthWord[];
	label: string;
}

/**
 * Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10).
 * Each board follows the pickRounds rules: one word from config.shorts, one from config.longs,
 * the ask comes from config.asks, the answer is the longer / shorter word and the two options
 * are exactly the short + long words in a shuffled order.
 */
export const DEMO_BOARDS: WordLengthDemoBoard[] = [
	{
		id: 1,
		level: 1,
		left: 'cat',
		right: 'elephant',
		ask: 'longer',
		answer: 'elephant',
		options: ['cat', 'elephant'],
		label: 'Level 1 · longer · cat / elephant'
	},
	{
		id: 2,
		level: 4,
		left: 'sun',
		right: 'butterfly',
		ask: 'shorter',
		answer: 'sun',
		options: ['butterfly', 'sun'],
		label: 'Level 4 · shorter · sun / butterfly'
	},
	{
		id: 3,
		level: 7,
		left: 'helicopter',
		right: 'cat',
		ask: 'longer',
		answer: 'helicopter',
		options: ['cat', 'helicopter'],
		label: 'Level 7 · longer · helicopter / cat'
	},
	{
		id: 4,
		level: 10,
		left: 'dog',
		right: 'helicopter',
		ask: 'shorter',
		answer: 'dog',
		options: ['helicopter', 'dog'],
		label: 'Level 10 · shorter · dog / helicopter'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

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

/** True when a demo board is a legal round for its level config in word-length.ts. */
export function boardFitsLevel(
	board: WordLengthDemoBoard,
	config?: WordLengthLevelConfig
): boolean {
	const level = config ?? WORD_LENGTH_LEVELS.find((entry) => entry.level === board.level);
	if (!level || level.level !== board.level) return false;
	if (!level.asks.includes(board.ask)) return false;
	let short: LengthWord | null = null;
	let long: LengthWord | null = null;
	if (level.shorts.includes(board.left) && level.longs.includes(board.right)) {
		short = board.left;
		long = board.right;
	} else if (level.shorts.includes(board.right) && level.longs.includes(board.left)) {
		short = board.right;
		long = board.left;
	}
	if (short === null || long === null || short === long) return false;
	if (WORD_LETTERS[long] <= WORD_LETTERS[short]) return false;
	const expected = board.ask === 'longer' ? long : short;
	if (board.answer !== expected) return false;
	if (board.options.length !== 2 || new Set(board.options).size !== 2) return false;
	if (!board.options.includes(short) || !board.options.includes(long)) return false;
	return true;
}

// Fail loudly in dev/tests if a demo board drifts from the level ladder.
for (const board of DEMO_BOARDS) {
	if (!boardFitsLevel(board)) {
		throw new Error(`Short or long word demo board ${board.id} does not fit its level config`);
	}
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function wordLetters(word: LengthWord): number {
	return WORD_LETTERS[word];
}

export function lettersOf(word: LengthWord): string[] {
	return Array.from(word);
}

export function longerOf(pair: { left: LengthWord; right: LengthWord }): LengthWord {
	return WORD_LETTERS[pair.left] > WORD_LETTERS[pair.right] ? pair.left : pair.right;
}

export function shorterOf(pair: { left: LengthWord; right: LengthWord }): LengthWord {
	return WORD_LETTERS[pair.left] < WORD_LETTERS[pair.right] ? pair.left : pair.right;
}

export function boardMaxLetters(board: WordLengthDemoBoard): number {
	return Math.max(WORD_LETTERS[board.left], WORD_LETTERS[board.right]);
}

export function isMechanicKey(value: string | null): value is MechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: MechanicKey): MechanicConfig {
	return MECHANICS.find((item) => item.key === key) ?? MECHANICS[0];
}
