/**
 * THROWAWAY PROTOTYPE — Day or night redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * DAY_NIGHT_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Sky window (sw-) — cosy room wall, round window on the sky, two
 *     shutters below (sunlit Day shutter, moonlit Night shutter).
 *   B Sky sorting baskets (sb-) — sunny market meadow, floating sky card and
 *     two woven baskets (sun basket for Day, moon basket for Night); drag the
 *     card into a basket or tap a basket.
 *   C Sky seesaw (ss-) — garden seesaw with the sun seat on the left and the
 *     moon seat on the right; tip the plank by tapping a seat.
 * Reuses only the shared DayNightArt (all 6 sky scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win stickers) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	DAY_NIGHT_LEVELS,
	DAY_NIGHT_ROUNDS,
	MAX_DAY_NIGHT_LEVEL,
	SCENE_ANSWER,
	getDayNightLevel,
	pickRounds,
	type DayNightId,
	type DayNightLevelConfig,
	type DayNightRound,
	type DayNightScene
} from './day-night.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sw' | 'sb' | 'ss';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sw',
		label: 'Sky window',
		tagline: 'Tap the sunlit Day shutter or the moonlit Night shutter under the sky window',
		subtitle:
			'A cosy room wall with one round sky window and two big shutters underneath: a sunlit shutter for Day and a moonlit shutter for Night. Look at the sky in the window, then tap the matching shutter.',
		doneTitle: 'Sky window complete!',
		doneSubtitle: 'Every sky matched its shutters.',
		helperIdle: 'Look at the sky in the window. Tap Day or Night.',
		helperWrong: 'Not that one — look at the sky and try again!'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Sky sorting baskets',
		tagline: 'Drop the sky card into the Day sun basket or the Night moon basket',
		subtitle:
			'A sunny market meadow with bunting and two woven baskets: a sun basket for Day and a moon basket for Night. Drag the floating sky card into the matching basket, or tap the basket.',
		doneTitle: 'Sky baskets sorted!',
		doneSubtitle: 'Every sky landed in the right basket.',
		helperIdle: 'Look at the sky card. Drop it in the Day or Night basket.',
		helperWrong: 'Not that basket — sort the sky card and try again!'
	},
	{
		key: 'C',
		prefix: 'ss',
		label: 'Sky seesaw',
		tagline: 'Tip the sky seesaw toward the sun seat (Day) or the moon seat (Night)',
		subtitle:
			'A garden seesaw with the sun seat on the left for Day and the moon seat on the right for Night. Look at the sky riding the seesaw, then tap Day or Night to tip it.',
		doneTitle: 'Sky seesaw balanced!',
		doneSubtitle: 'Every sky tipped to the right side.',
		helperIdle: 'Look at the sky on the seesaw. Tap Day or Night to tip it.',
		helperWrong: 'Not that side — balance the sky on the right seat!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** The sky scenes used by DayNightArt across the level ladder. */
export const DEMO_SCENES: DayNightScene[] = [
	'sunny',
	'blue-sky',
	'park',
	'moon',
	'stars',
	'city-night'
];

/** Small option icon scenes: a sunny sky for Day, a moonlit sky for Night. */
export const OPTION_ICON: Record<DayNightId, DayNightScene> = {
	day: 'sunny',
	night: 'moon'
};

/** Shared FruitArt stickers shown in the win card frame. */
export const WIN_STICKERS = ['apple', 'watermelon'] as const;

export const TOTAL_HONEY_PIPS = DAY_NIGHT_ROUNDS;

export interface DayNightDemoBoard {
	id: number;
	level: number;
	scene: DayNightScene;
	answer: DayNightId;
	options: DayNightId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	scene: DayNightScene;
	first: DayNightId;
	seed: number;
}

/**
 * One board per mirror level (1, 4, 7, 10): sunny→day, stars→night,
 * park→day, city-night→night, with the two option orders covered.
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, scene: 'sunny', first: 'day', seed: 1 },
	{ id: 2, level: 4, scene: 'stars', first: 'night', seed: 6 },
	{ id: 3, level: 7, scene: 'park', first: 'night', seed: 2 },
	{ id: 4, level: 10, scene: 'city-night', first: 'day', seed: 1 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic RNG (mulberry32) so demo boards are reproducible. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

if (DAY_NIGHT_LEVELS.length !== MAX_DAY_NIGHT_LEVEL) {
	throw new Error(
		`Expected ${MAX_DAY_NIGHT_LEVEL} DAY_NIGHT_LEVELS, got ${DAY_NIGHT_LEVELS.length}`
	);
}

function demoBoard(spec: DemoSpec): DayNightDemoBoard {
	const config: DayNightLevelConfig | undefined = getDayNightLevel(spec.level);
	if (!config) throw new Error(`Missing DAY_NIGHT_LEVELS entry for level ${spec.level}`);
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not include the scene ${spec.scene}`);
	}
	const expected = SCENE_ANSWER[spec.scene];
	if (expected === undefined) throw new Error(`SCENE_ANSWER is missing the scene ${spec.scene}`);
	const rounds: DayNightRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== DAY_NIGHT_ROUNDS) {
		throw new Error(`pickRounds dealt ${rounds.length} rounds instead of ${DAY_NIGHT_ROUNDS}`);
	}
	const picked = rounds.find(
		(round) =>
			round.scene === spec.scene &&
			round.answer === expected &&
			round.options.length === 2 &&
			round.options[0] === spec.first &&
			round.options[1] !== spec.first &&
			round.options.includes('day') &&
			round.options.includes('night')
	);
	if (!picked) {
		throw new Error(`Seed ${spec.seed} did not deal ${spec.scene} with ${spec.first} first`);
	}
	return {
		id: spec.id,
		level: config.level,
		scene: picked.scene,
		answer: picked.answer,
		options: [...picked.options],
		label: `Level ${config.level} · ${picked.scene} · ${picked.answer}`
	};
}

export const DEMO_BOARDS: DayNightDemoBoard[] = DEMO_SPECS.map(demoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Human-readable summary of a demo board used in the prototype banner. */
export function boardSummary(board: DayNightDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.scene} → ${board.answer} (${board.options.join(' | ')})`;
}

/** The other answer value, used for the wrong-tap probe copy. */
export function otherAnswer(value: DayNightId): DayNightId {
	return value === 'day' ? 'night' : 'day';
}
