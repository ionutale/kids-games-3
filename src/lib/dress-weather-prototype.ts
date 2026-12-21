/**
 * THROWAWAY PROTOTYPE — Dress for weather redesign, round 2
 * (interaction + sticker/UI iterations).
 *
 * Round 1 picked "A Bunny's dressing room". Round 2 keeps the same real rules
 * and the same four demo boards mirroring the level ladder (levels 1, 4, 7 and
 * 10, derived from DRESS_LEVELS + seeded pickRounds and validated against
 * CLOTHES_FOR and DRESS_ROUNDS) and iterates three concrete takes on the
 * dressing room:
 *   A Sunbeam dressing room (dr-) — bright morning room, drag or tap an outfit
 *     onto Bunny's try-on mat.
 *   B Twilight boutique mirror (bt-) — dusk boutique, drag a hanger outfit to
 *     the glowing lit mirror or tap it.
 *   C Snow-day attic trunk (at-) — snowy attic nook, drag an outfit into the
 *     open wooden trunk or tap it.
 * Reuses only shared WeatherArt (4 approved realistic weather.* stickers),
 * ClothesArt (6 legacy SVG garments), BunnyFace (face.happy), FruitArt
 * (apple + watermelon win stickers) and Confetti. No new art keys or messages.
 * Never merged.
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

export type PrototypeIterationKey = 'A' | 'B' | 'C';
export type PrototypePrefix = 'dr' | 'bt' | 'at';
export type PrototypeDropKind = 'tryon' | 'mirror' | 'trunk';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	prefix: PrototypePrefix;
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperDrag: string;
	helperWrong: string;
	timeOfDay: string;
	interaction: string;
	drop: PrototypeDropKind;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		prefix: 'dr',
		label: 'Sunbeam dressing room',
		tagline: 'Drag an outfit onto Bunny or tap it from the morning rail',
		subtitle:
			'A sunlit morning dressing room with streaming sunbeams, drifting dust motes, swaying curtains, bunting, a pendant lamp, dresser, oval mirror, braided rug and Bunny waiting on the try-on mat. Drag an outfit from the rail onto Bunny’s mat — or just tap it — to dress for the weather outside.',
		helperIdle: 'Look at the window, then drag or tap the outfit that fits the weather.',
		helperDrag: 'Drop it on Bunny’s mat to try it on!',
		helperWrong: 'Not that one — check the weather outside and try again!',
		timeOfDay: 'Morning',
		interaction: 'Drag or tap onto Bunny’s mat',
		drop: 'tryon'
	},
	{
		key: 'B',
		prefix: 'bt',
		label: 'Twilight boutique mirror',
		tagline: 'Drag a hanger outfit to the glowing mirror or tap it at dusk',
		subtitle:
			'A cozy twilight boutique with velvet drapes, a gilded mirror ringed with glowing bulbs, a brass clothing rack, warm sconce light, hat boxes and a rain-streaked dusk window. Drag an outfit from the rack to the lit mirror — or tap it — so Bunny can step out dressed for the weather.',
		helperIdle: 'Check the dusk window, then drag or tap the outfit that fits the weather.',
		helperDrag: 'Drop it on the glowing mirror to try it on!',
		helperWrong: 'Not that outfit — look at the weather outside and try again!',
		timeOfDay: 'Dusk',
		interaction: 'Drag or tap onto the lit mirror',
		drop: 'mirror'
	},
	{
		key: 'C',
		prefix: 'at',
		label: 'Snow-day attic trunk',
		tagline: 'Drag an outfit into Bunny’s open trunk or tap it in the snow',
		subtitle:
			'A snug snowy attic nook with sloped beams, a frosted dormer window, twinkling string lights, a glowing lantern, steaming cocoa and an open wooden trunk. Drag an outfit from the rail into the trunk — or just tap it — to pick the layer that fits the weather outside.',
		helperIdle: 'Look at the snowy window, then drag or tap the outfit into the trunk.',
		helperDrag: 'Drop it into the open trunk to pack it!',
		helperWrong: 'Not that layer — check the weather outside and try again!',
		timeOfDay: 'Snow day',
		interaction: 'Drag or tap into the open trunk',
		drop: 'trunk'
	}
];

export const PROTOTYPE_KEYS: PrototypeIterationKey[] = PROTOTYPE_ITERATIONS.map((item) => item.key);

export function validateIterations(items: PrototypeIteration[] = PROTOTYPE_ITERATIONS): void {
	if (items.length !== 3) {
		throw new Error(`Expected 3 prototype iterations, got ${items.length}`);
	}
	const keys = items.map((item) => item.key);
	if (keys.join(',') !== 'A,B,C') {
		throw new Error(`Prototype iteration keys must be A,B,C (got ${keys.join(',')})`);
	}
	const prefixes = items.map((item) => item.prefix);
	if (prefixes.join(',') !== 'dr,bt,at') {
		throw new Error(`Prototype iteration prefixes must be dr,bt,at (got ${prefixes.join(',')})`);
	}
	const drops = items.map((item) => item.drop);
	if (drops.join(',') !== 'tryon,mirror,trunk') {
		throw new Error(`Prototype drop targets must be tryon,mirror,trunk (got ${drops.join(',')})`);
	}
	for (const item of items) {
		for (const field of [
			'label',
			'tagline',
			'subtitle',
			'helperIdle',
			'helperDrag',
			'helperWrong',
			'timeOfDay',
			'interaction'
		] as const) {
			if (!item[field] || !item[field].trim()) {
				throw new Error(`Iteration ${item.key} is missing ${field}`);
			}
		}
		if (new Set([item.label, item.tagline, item.helperIdle]).size !== 3) {
			throw new Error(`Iteration ${item.key} copy fields must be distinct`);
		}
	}
}

validateIterations();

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
export const DRAG_THRESHOLD_PX = 10;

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
		if (
			board.summary !==
			`Board ${board.id} Level ${config.level} / ${board.weather} / ${board.answer} / ${board.options.length} options → #${board.answerIndex + 1}`
		) {
			throw new Error(`Board ${board.id} summary is stale`);
		}
	});
	const weathers = new Set(boards.map((board) => board.weather));
	if (weathers.size !== DEMO_WEATHERS.length) {
		throw new Error(
			`Demo boards cover ${weathers.size} weathers, expected ${DEMO_WEATHERS.length}`
		);
	}
	if (boards.map((board) => board.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo boards must be ordered 1,2,3,4');
	}
}

validateDemoBoards();

export function boardSummary(board: DressDemoBoard): string {
	return board.summary;
}

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

/** Alias kept for siblings/tests that still call it a mechanic. */
export const mechanicConfig = iterationConfig;
