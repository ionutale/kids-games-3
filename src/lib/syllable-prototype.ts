/**
 * THROWAWAY PROTOTYPE — Syllable clap redesign, round 1 (mechanics).
 * Three genuinely different mechanics that teach the same learning goal:
 * "See a word. Tap how many parts it has."
 *   A Bunny's clapping circle — tap a wooden number clap-pad and the word breaks into chunks, one "clap!" beat per part.
 *   B Rhythm drum parade      — tap a drum pad and the drum beats once per syllable while chunks stamp onto a ribbon.
 *   C Syllable caterpillar    — tap a numbered leaf card and the caterpillar's segments glow with the chunk letters.
 * Demo boards are derived from each locale's real `bankFor(locale)` and mirror SYL_LEVELS 1 / 4 / 7 / 10.
 * Never merged.
 */
import {
	SYL_LEVELS,
	bankFor,
	getSylLevel,
	type SylLocale,
	type SylLevelConfig,
	type SylWord
} from './syllable.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypeFeedback = 'correct' | 'wrong';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: "Bunny's clapping circle",
		tagline: 'Tap how many claps the word has and watch the chunks appear',
		doneTitle: 'Clapping circle complete!',
		doneSubtitle: 'Every word was clapped in parts.'
	},
	{
		key: 'B',
		label: 'Rhythm drum parade',
		tagline: 'Tap the drum pad for how many syllables the word has',
		doneTitle: 'Drum parade complete!',
		doneSubtitle: 'Every word found its beat.'
	},
	{
		key: 'C',
		label: 'Syllable caterpillar',
		tagline: 'Tap how many segments the word needs and watch the caterpillar light up',
		doneTitle: 'Caterpillar complete!',
		doneSubtitle: 'Every word found its parts.'
	}
];

export interface SylDemoBoard {
	id: number;
	level: number;
	word: SylWord;
	answer: number;
	options: number[];
	label: string;
}

interface DemoSpec {
	level: number;
	preferParts: number;
}

/** Demo board ladder mirroring SYL_LEVELS 1 / 4 / 7 / 10 (2, 3, 4 and 5 parts when the bank has them). */
export const DEMO_SPECS: DemoSpec[] = [
	{ level: 1, preferParts: 2 },
	{ level: 4, preferParts: 3 },
	{ level: 7, preferParts: 4 },
	{ level: 10, preferParts: 5 }
];

/** Whole-level option list, same rule as the real `optionsFor` in syllable.ts (minParts..maxParts). */
export function optionsForConfig(config: SylLevelConfig): number[] {
	const options: number[] = [];
	for (let value = config.minParts; value <= config.maxParts; value++) options.push(value);
	return options;
}

/**
 * Build the four demo boards for a locale from the real syllable bank, within each level's
 * parts range, preferring the signature count (2, 3, 4, 5 parts) when the bank offers it.
 */
export function demoBoardsFor(locale: SylLocale): SylDemoBoard[] {
	const bank = bankFor(locale);
	return DEMO_SPECS.map((spec, index) => {
		const config = getSylLevel(spec.level) ?? SYL_LEVELS[SYL_LEVELS.length - 1];
		const pool = bank.filter(
			(word) =>
				word.parts >= config.minParts &&
				word.parts <= config.maxParts &&
				word.chunks.length === word.parts
		);
		const word = pool.find((entry) => entry.parts === spec.preferParts) ?? pool[0] ?? bank[0];
		return {
			id: index + 1,
			level: config.level,
			word,
			answer: word.parts,
			options: optionsForConfig(config),
			label: `Level ${config.level} · ${config.minParts}–${config.maxParts} parts · ${word.word}`
		};
	});
}

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;
export const TOTAL_HONEY_PIPS = 3;
export const HOLD_MS = 1040;
export const WRONG_MS = 900;
export const STAGGER_MS: Record<PrototypeMechanicKey, number> = { A: 180, B: 200, C: 200 };

/** The 10 approved shared realistic fruit.* stickers reused for the win art and the tray. */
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
