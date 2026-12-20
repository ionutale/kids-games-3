/**
 * THROWAWAY PROTOTYPE — Spell the word redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards (levels
 * 1, 4, 7 and 10 from the real level ladder), each built from the locale's
 * own `SPELL_BANK[locale]` words, pictures and rule trays:
 *   A. Chalkboard spell (cb-) — sunny classroom easel chalkboard: picture card
 *      on the board, chalk boxes under it, wooden letter tiles in a tray and a
 *      bunny teacher with a pointer. Right letter hops into the next box green
 *      with a chalk sparkle; wrong wobbles coral with a bunny oops; the
 *      completed word gets a chalk underline, 6 sparks and a bunny hop.
 *   B. Spelling train (st-) — sunny station platform sign with the picture,
 *      empty letter wagons as boxes and letter tickets as tiles. Right letter
 *      ticket snaps into the next wagon green with a little puff; wrong
 *      wobbles; the completed word chuffs the train one wheel-turn, 6 sparks
 *      and a stationmaster bunny hop.
 *   C. Spelling garden (sg-) — sunny garden with the picture on a watering-can
 *      sign, flower-pot boxes in a row and letter seed cards on the grass.
 *      Right letter seed drops into the next box green and sprouts a leaf;
 *      wrong turns coral; the completed word blooms a flower on every box,
 *      6 sparks and a bunny gardener hop.
 * Never merged.
 */
import {
	SPELL_BANK,
	getSpellLevel,
	type SpellEntry,
	type SpellLocale,
	type SpellRound
} from './spell-word.js';
import type { FruitId } from './count-fruit.js';

export type MechanicKey = 'A' | 'B' | 'C';

export interface MechanicConfig {
	key: MechanicKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSub: string;
	stageClass: string;
}

export const PROTOTYPE_MECHANICS: MechanicConfig[] = [
	{
		key: 'A',
		label: 'Chalkboard spell',
		tagline: 'Tap the letter tiles in order to spell the picture word on the chalkboard',
		doneTitle: 'Chalkboard spell complete!',
		doneSub: 'Every word was spelled out.',
		stageClass: 'cb-stage'
	},
	{
		key: 'B',
		label: 'Spelling train',
		tagline: 'Tap letters to fill the empty train wagons and spell the word',
		doneTitle: 'Spelling train complete!',
		doneSub: 'Every train spelled its word.',
		stageClass: 'st-stage'
	},
	{
		key: 'C',
		label: 'Spelling garden',
		tagline: 'Tap letter seeds into the boxes to grow the word in the garden',
		doneTitle: 'Spelling garden complete!',
		doneSub: 'Every word bloomed.',
		stageClass: 'sg-stage'
	}
];

export function isMechanicKey(value: string | null): value is MechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: MechanicKey): MechanicConfig {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export interface DemoBoardSpec {
	id: number;
	level: number;
	/** Index into the locale bank, or `longest` for the longest word legal at this level. */
	bankIndex: number | 'longest';
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARD_SPECS: DemoBoardSpec[] = [
	{ id: 1, level: 1, bankIndex: 0 },
	{ id: 2, level: 4, bankIndex: 5 },
	{ id: 3, level: 7, bankIndex: 8 },
	{ id: 4, level: 10, bankIndex: 'longest' }
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARD_SPECS.length;

export interface SpellDemoBoard extends SpellRound {
	id: number;
	level: number;
	bankIndex: number;
	label: string;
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

function bankFor(locale: SpellLocale): SpellEntry[] {
	return SPELL_BANK[locale] ?? SPELL_BANK.en;
}

/** Pool of entries a level can draw from, exactly like `pickRounds`. */
export function levelPool(locale: SpellLocale, level: number): SpellEntry[] {
	const config = getSpellLevel(level);
	const bank = bankFor(locale);
	if (!config) return [];
	return bank.slice(0, Math.min(config.poolSize, bank.length));
}

/** Longest word legal at this level (ties prefer the later bank entry). */
export function longestBankIndex(locale: SpellLocale, level: number): number {
	const pool = levelPool(locale, level);
	let best = 0;
	for (let index = 1; index < pool.length; index++) {
		if ([...pool[index].word].length >= [...pool[best].word].length) best = index;
	}
	return best;
}

/** Small deterministic PRNG so demo boards are identical on every load. */
function seededRand(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Same Fisher-Yates shuffle as the real rules. */
function shuffled<T>(items: T[], rand: () => number): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

/** Shuffle the tray and never return it in spelling order. */
function shuffleTray(letters: string[], decoys: string[], rand: () => number): string[] {
	const roster = [...letters, ...decoys];
	let tray = [...roster];
	for (let attempt = 0; attempt < 24; attempt++) {
		tray = shuffled(roster, rand);
		const inOrder = tray.length > 1 && tray.every((ch, idx) => ch === letters[idx]);
		if (!inOrder) return tray;
	}
	const differing = roster.findIndex((ch) => ch !== letters[0]);
	if (differing > 0) {
		[roster[0], roster[differing]] = [roster[differing], roster[0]];
	}
	return roster;
}

/**
 * Build the four demo boards for a locale. Each board mirrors `pickRounds`:
 * the word comes from the level's pool, `letters` is the word split into
 * characters and `tray` holds those letters plus the level's decoy count of
 * letters from the pool alphabet that are not in the word, shuffled.
 */
export function boardsForLocale(locale: SpellLocale): SpellDemoBoard[] {
	const bank = bankFor(locale);
	return DEMO_BOARD_SPECS.map((spec) => {
		const config = getSpellLevel(spec.level);
		const pool = levelPool(locale, spec.level);
		const bankIndex =
			spec.bankIndex === 'longest' ? longestBankIndex(locale, spec.level) : spec.bankIndex;
		const entry = bank[bankIndex] ?? bank[0];
		const letters = [...entry.word];
		const alphabet = [...new Set(pool.flatMap((item) => [...item.word]))];
		const extras = alphabet.filter((ch) => !letters.includes(ch));
		const rand = seededRand(101 + spec.id * 977 + spec.level * 131);
		const decoyPool = shuffled(extras.length > 0 ? extras : alphabet, rand);
		const decoys: string[] = [];
		const decoyCount = config?.decoys ?? 0;
		for (let d = 0; d < decoyCount && d < decoyPool.length; d++) decoys.push(decoyPool[d]);
		const tray = shuffleTray(letters, decoys, rand);
		return {
			id: spec.id,
			level: spec.level,
			bankIndex,
			label: `Level ${spec.level}`,
			word: entry.word,
			picture: entry.picture,
			letters,
			tray
		};
	});
}

/** True when a demo board obeys the real spell-word rules for its level. */
export function boardFitsRules(board: SpellDemoBoard, locale: SpellLocale): boolean {
	const config = getSpellLevel(board.level);
	if (!config) return false;
	const bank = bankFor(locale);
	const pool = bank.slice(0, Math.min(config.poolSize, bank.length));
	const entry = bank[board.bankIndex];
	if (!entry || entry.word !== board.word || entry.picture !== board.picture) return false;
	if (!pool.some((item) => item.word === board.word)) return false;
	const letters = [...board.word];
	if (letters.length !== board.letters.length) return false;
	if (!letters.every((ch, index) => board.letters[index] === ch)) return false;
	if (board.tray.length !== letters.length + config.decoys) return false;
	const remaining = [...board.tray];
	for (const ch of letters) {
		const at = remaining.indexOf(ch);
		if (at < 0) return false;
		remaining.splice(at, 1);
	}
	const alphabet = new Set(pool.flatMap((item) => [...item.word]));
	if (remaining.length !== config.decoys) return false;
	if (!remaining.every((ch) => alphabet.has(ch) && !letters.includes(ch))) return false;
	const inSpellingOrder =
		board.tray.length > 1 &&
		board.tray.every((ch, index) => index < letters.length && ch === letters[index]);
	return !inSpellingOrder;
}

/** Board summary for the prototype banner (English by design). */
export function boardSummary(boards: SpellDemoBoard[]): string {
	return boards
		.map(
			(board) =>
				`Board ${board.id} · ${board.label} · ${board.word} ${board.picture} (${board.letters.length} letters, ${board.tray.length - board.letters.length} decoy${board.tray.length - board.letters.length === 1 ? '' : 's'})`
		)
		.join('; ');
}
