/**
 * THROWAWAY PROTOTYPE — Blend sounds redesign, round 1 (mechanics).
 *
 * Three candidate mechanics that teach the same learning goal:
 * "See two sound parts. Tap the picture that makes the word."
 *   A. Sound train — the two sound parts ride in two little train cars;
 *      tap the matching picture card on the platform and the cars couple
 *      into the blended word.
 *   B. Bunny's sound smoothie — the sound parts are two fruit cups beside
 *      Bunny's cheerful blender; tap the matching picture label on the tray
 *      and the cups fly in, the purée turns green and the blended word pours out.
 *   C. Sound bridge — the sound parts sit on two river banks; tap the
 *      matching picture stone and honey planks bridge the stream while the
 *      parts slide together into the blended word.
 * Shared art only: existing picture emoji from the locale bank, BunnyFace
 * (happy) and FruitArt (tray + win art). No new art keys or messages.
 * Never merged.
 */
import {
	BLEND_BANK,
	BLEND_LEVELS,
	pickRounds,
	type BlendEntry,
	type BlendRound,
	type BlendLocale
} from './blend-sounds.js';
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
		label: 'Sound train',
		tagline: 'Tap the picture that matches the blended sound train',
		subtitle:
			'Two little train cars carry the sound parts. Tap the picture card on the platform that matches — the cars couple together into the blended word.',
		doneTitle: 'Sound train complete!',
		doneSubtitle: 'Every pair of sounds made a word.'
	},
	{
		key: 'B',
		label: "Bunny's sound smoothie",
		tagline: "Tap the picture that blends together in Bunny's blender",
		subtitle:
			'The sound parts are two fruit cups beside the blender. Tap the picture label on the tray that blends together — the cups fly in and the blended word pours out.',
		doneTitle: 'Sound smoothie complete!',
		doneSubtitle: 'Every smoothie blended into a word.'
	},
	{
		key: 'C',
		label: 'Sound bridge',
		tagline: 'Tap the picture that joins the sound parts across the bridge',
		subtitle:
			'The sound parts sit on two river banks. Tap the picture stone that joins them — honey planks bridge the stream and the parts slide together into the blended word.',
		doneTitle: 'Sound bridge complete!',
		doneSubtitle: 'Every bridge joined its sounds.'
	}
];

export interface BlendDemoBoard {
	id: number;
	level: number;
	round: BlendRound;
	label: string;
}

/** Demo levels mirror the real ladder: first, early, tight and final level. */
export const DEMO_LEVELS = [1, 4, 7, 10] as const;

export const TOTAL_DEMO_BOARDS = DEMO_LEVELS.length;

/** Deterministic seed base so every visit (and every test) sees the same boards. */
export const DEMO_SEED = 0x5117 + 6;

function seededRand(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Four demo boards for the locale, built by the real `pickRounds` rules from
 * `BLEND_BANK[locale]` and `BLEND_LEVELS` (levels 1, 4, 7, 10).
 */
export function buildDemoBoards(locale: BlendLocale): BlendDemoBoard[] {
	const bank = BLEND_BANK[locale] ?? BLEND_BANK.en;
	return DEMO_LEVELS.map((level, index) => {
		const config = BLEND_LEVELS.find((entry) => entry.level === level) ?? BLEND_LEVELS[0];
		const rounds = pickRounds(config, locale, seededRand(DEMO_SEED + level * 97));
		const round = rounds[0];
		return {
			id: index + 1,
			level,
			round,
			label: `Level ${level} · ${config.optionCount} pictures${config.tight ? ' · tight' : ''} · ${round.onset} + ${round.rime}`
		};
	});
}

export function boardPool(locale: BlendLocale, level: number): BlendEntry[] {
	const bank = BLEND_BANK[locale] ?? BLEND_BANK.en;
	const config = BLEND_LEVELS.find((entry) => entry.level === level);
	const poolSize = Math.min(config?.poolSize ?? bank.length, bank.length);
	return bank.slice(0, poolSize);
}

/** Sound chip label, e.g. `/c/`. */
export function soundLabel(part: string): string {
	return `/${part}/`;
}

/** State-panel equation: `c + at = ?` while idle, `c + at = cat` once blended. */
export function equationFor(round: BlendRound, solved: boolean): string {
	return `${round.onset} + ${round.rime} = ${solved ? round.answer.word : '?'}`;
}

export type HelperMood = 'idle' | 'good' | 'wrong';

/** Plain-English prototype helper copy (no new message keys). */
export function helperText(key: PrototypeMechanicKey, round: BlendRound, mood: HelperMood): string {
	const parts = `${round.onset} + ${round.rime}`;
	const word = round.answer.word;
	if (key === 'A') {
		if (mood === 'good') return `All aboard! ${parts} = ${word}.`;
		if (mood === 'wrong')
			return `Not that picture. Say /${round.onset}/, then /${round.rime}/, and try again.`;
		return `Tap the picture card on the platform that matches /${round.onset}/ + /${round.rime}/.`;
	}
	if (key === 'B') {
		if (mood === 'good') return `Blended! ${parts} = ${word}.`;
		if (mood === 'wrong') return `That cup does not blend into this word. Try again!`;
		return `Tap the picture label on the tray that blends into /${round.onset}/ + /${round.rime}/.`;
	}
	if (mood === 'good') return `Across the bridge! ${parts} = ${word}.`;
	if (mood === 'wrong') return `That stone does not join these sounds. Try again!`;
	return `Tap the picture stone that joins /${round.onset}/ + /${round.rime}/ across the stream.`;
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
