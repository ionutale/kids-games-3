/**
 * THROWAWAY PROTOTYPE — Dress for weather redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from the
 * real rules (DRESS_LEVELS + seeded pickRounds) and validated against
 * CLOTHES_FOR and DRESS_ROUNDS:
 *   A Bunny's dressing room (dr-) — cozy room, weather window, wardrobe rail.
 *   B Porch pegboard (pp-) — front porch, hanging weather sign, peg hooks.
 *   C Trail backpack (tb-) — trail scene, weather badge, open backpack pockets.
 * Reuses only the shared WeatherArt (4 approved realistic weather.* stickers),
 * ClothesArt (6 legacy SVG garments), BunnyFace (face.happy), FruitArt
 * (apple + watermelon win stickers) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	CLOTHES_FOR,
	DRESS_LEVELS,
	DRESS_ROUNDS,
	pickRounds,
	type ClothesId,
	type DressLevelConfig,
	type DressRound
} from './dress-weather.js';
import type { WeatherId } from './weather.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'dr' | 'pp' | 'tb';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'dr',
		label: "Bunny's dressing room",
		tagline: 'Tap the outfit on the wardrobe rail that fits the weather outside',
		subtitle:
			'A cozy room with a window showing the weather, curtains, a lamp, rug, dresser and mirror, and Bunny as stylist. The outfits hang on a wooden wardrobe rail — tap the one that fits the weather.',
		helperIdle: 'Look at the window, then tap the outfit on the wardrobe rail.',
		helperWrong: 'Not that one — look at the weather outside and try again!'
	},
	{
		key: 'B',
		prefix: 'pp',
		label: 'Porch pegboard',
		tagline: 'Grab the right gear from the porch pegs for the weather outside',
		subtitle:
			'A sunny front porch with a striped awning, hanging weather sign, wind chimes, lantern, doormat and Bunny as visitor. The gear hangs on wooden pegs — tap the one that fits the weather.',
		helperIdle: 'Check the weather sign, then grab the right gear from the pegs.',
		helperWrong: 'Not that gear — check the weather sign and try again!'
	},
	{
		key: 'C',
		prefix: 'tb',
		label: 'Trail backpack',
		tagline: 'Pack the right gear for the weather into the open trail backpack',
		subtitle:
			'An open trail with hills, sun, clouds, butterflies and a weather badge, plus Bunny as hiker. The gear sits in the backpack pockets — tap the piece to pack that fits the weather.',
		helperIdle: 'Look at the weather badge, then pack the gear that fits.',
		helperWrong: 'Not that one — check the badge and pack the right gear!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_CLOTHES: ClothesId[] = [
	'hat',
	'coat',
	'raincoat',
	'boots',
	'scarf',
	'sunglasses'
];
export const DEMO_WEATHERS: WeatherId[] = ['sunny', 'cloudy', 'rainy', 'snowy'];

export const TOTAL_HONEY_PIPS = DRESS_ROUNDS;

export interface DressDemoBoard extends DressRound {
	id: number;
	level: number;
	seed: number;
	answerIndex: number;
	label: string;
	summary: string;
}

/** One board per mirror level (1, 4, 7, 10), each seeded from pickRounds. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 7 },
	{ id: 2, level: 4, seed: 14 },
	{ id: 3, level: 7, seed: 10 },
	{ id: 4, level: 10, seed: 68 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG so the demo boards come from the real pickRounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: { id: number; level: number; seed: number }): DressDemoBoard {
	const config: DressLevelConfig | undefined = DRESS_LEVELS.find(
		(entry) => entry.level === spec.level
	);
	if (!config) throw new Error(`Missing DRESS_LEVELS entry for level ${spec.level}`);
	if (config.optionCount < 2 || config.optionCount > DEMO_CLOTHES.length) {
		throw new Error(`Level ${spec.level} has an invalid optionCount ${config.optionCount}`);
	}
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== DRESS_ROUNDS) {
		throw new Error(`pickRounds for level ${spec.level} dealt ${rounds.length} rounds`);
	}
	const round = rounds[0];
	if (!config.weathers.includes(round.weather)) {
		throw new Error(`Level ${spec.level} picked weather ${round.weather} outside its weathers`);
	}
	const fits = CLOTHES_FOR[round.weather];
	if (!fits.includes(round.answer)) {
		throw new Error(`Answer ${round.answer} does not fit ${round.weather}`);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`Level ${spec.level} deals ${round.options.length} options, expected ${config.optionCount}`
		);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Answer ${round.answer} is missing from the options`);
	}
	if (new Set(round.options).size !== round.options.length) {
		throw new Error(`Duplicate options dealt for level ${spec.level}`);
	}
	if (!round.options.every((item) => DEMO_CLOTHES.includes(item))) {
		throw new Error(`Unknown clothing option dealt for level ${spec.level}`);
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0) throw new Error(`Answer index missing for level ${spec.level}`);
	return {
		...round,
		options: [...round.options],
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		answerIndex,
		label: `Level ${config.level} · ${round.weather} · ${round.answer} · ${round.options.length} options`,
		summary: `Board ${spec.id} Level ${config.level} / ${round.weather} / ${round.answer} / ${round.options.length} options → #${answerIndex + 1}`
	};
}

export const DEMO_BOARDS: DressDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Re-derive every demo board from the real rules and throw on any mismatch. */
export function validateDemoBoards(boards: DressDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${DEMO_SPECS.length} demo boards, got ${boards.length}`);
	}
	boards.forEach((board, index) => {
		const spec = DEMO_SPECS[index];
		if (!spec) throw new Error(`Missing demo spec for board ${board.id}`);
		if (board.id !== spec.id || board.level !== spec.level || board.seed !== spec.seed) {
			throw new Error(`Board ${board.id} does not match its demo spec`);
		}
		const config = DRESS_LEVELS.find((entry) => entry.level === spec.level);
		if (!config) throw new Error(`Missing DRESS_LEVELS entry for level ${spec.level}`);
		const expected = pickRounds(config, seeded(spec.seed))[0];
		if (
			expected.weather !== board.weather ||
			expected.answer !== board.answer ||
			expected.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id} diverged from seeded pickRounds`);
		}
		if (!config.weathers.includes(board.weather)) {
			throw new Error(
				`Board ${board.id} weather ${board.weather} is not allowed at level ${config.level}`
			);
		}
		if (!CLOTHES_FOR[board.weather].includes(board.answer)) {
			throw new Error(`Board ${board.id} answer ${board.answer} does not fit ${board.weather}`);
		}
		if (board.options.length !== config.optionCount) {
			throw new Error(
				`Board ${board.id} option count ${board.options.length} != ${config.optionCount}`
			);
		}
		if (new Set(board.options).size !== board.options.length) {
			throw new Error(`Board ${board.id} has duplicate options`);
		}
		if (!board.options.every((item) => DEMO_CLOTHES.includes(item))) {
			throw new Error(`Board ${board.id} has an unknown option`);
		}
		if (board.answerIndex !== board.options.indexOf(board.answer)) {
			throw new Error(`Board ${board.id} answerIndex does not match options`);
		}
		if (
			board.label !==
			`Level ${config.level} · ${board.weather} · ${board.answer} · ${board.options.length} options`
		) {
			throw new Error(`Board ${board.id} label is stale`);
		}
	});
	const weathers = new Set(boards.map((board) => board.weather));
	if (weathers.size !== DEMO_WEATHERS.length) {
		throw new Error(
			`Demo boards cover ${weathers.size} weathers, expected ${DEMO_WEATHERS.length}`
		);
	}
}

validateDemoBoards();

export function boardSummary(board: DressDemoBoard): string {
	return board.summary;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
