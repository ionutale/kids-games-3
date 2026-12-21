/**
 * THROWAWAY PROTOTYPE — Map places redesign, round 2 (town map iterations).
 *
 * Round 1 picked A Town map pins (folded paper town map, photo cards pinned on
 * a dashed map panel, tap the named place). Round 2 keeps that mechanic and
 * prototypes three interaction + sticker/UI iterations over the same four demo
 * boards, which mirror the level ladder (levels 1, 4, 7 and 10) and are derived
 * from the real rules (PLACE_LEVELS + seeded pickRounds + PLACE_ROUNDS) and
 * validated below:
 *   A Sunlit atlas desk     (tm-) — drag the brass push-pin onto a photo card, or tap it.
 *   B Moonlit lantern map   (ln-) — pull a lantern card's brass clip up, or tap it.
 *   C Storybook pop-up map  (pb-) — drag a photo card onto the "Pin it here" ring, or tap it.
 * Reuses only shared PlaceArt, BunnyFace (face.happy), Confetti, FruitArt
 * (apple + watermelon on the win card) and LumiSun. No new art keys or messages.
 * Never merged.
 */
import {
	MAX_PLACE_LEVEL,
	PLACE_LEVELS,
	PLACE_ROUNDS,
	getPlaceLevel,
	pickRounds,
	type PlaceId,
	type PlaceLevelConfig,
	type PlaceRound
} from './map-places.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';
export type PrototypeDragKind = 'pin' | 'clip' | 'card';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	prefix: 'tm' | 'ln' | 'pb';
	dragKind: PrototypeDragKind;
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
	helperGood: string;
	howTo: string;
	theme: string;
	timeOfDay: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		prefix: 'tm',
		dragKind: 'pin',
		label: 'Sunlit atlas desk',
		tagline: 'Warm desk light — tap a photo card or drag the brass pin onto it',
		subtitle:
			'Sunlit atlas desk: a folded paper town map spread under warm morning light, with polaroid place cards pinned in a dashed panel. Tap a photo card — or drag the brass push-pin onto it — to pick the place named in the prompt.',
		helperIdle: 'Tap a photo card — or drag the brass pin onto it.',
		helperWrong: 'Not that pin — check the map cards and try again!',
		helperGood: 'Yes!',
		howTo: 'Tap a photo card, or drag the brass pin onto it',
		theme: 'Morning · honey paper + oak desk',
		timeOfDay: 'Morning',
		doneTitle: 'Atlas desk complete!',
		doneSubtitle: 'Every place on the town map found its pin in the morning sun.'
	},
	{
		key: 'B',
		prefix: 'ln',
		dragKind: 'clip',
		label: 'Moonlit lantern map',
		tagline: 'Twilight glow — tap a lantern card or pull its brass clip up',
		subtitle:
			'Moonlit lantern map: the town map glows under stars, fairy lights and a paper moon, with backlit lantern cards hanging from brass clips. Tap a lantern card — or pull its clip up — to pick the place named in the prompt.',
		helperIdle: 'Tap a lantern card — or pull its brass clip up.',
		helperWrong: 'Not that lantern — check the map cards and try again!',
		helperGood: 'Yes!',
		howTo: 'Tap a lantern card, or pull its brass clip up',
		theme: 'Twilight · indigo + lantern gold',
		timeOfDay: 'Twilight',
		doneTitle: 'Lantern map complete!',
		doneSubtitle: 'Every lantern found its place on the moonlit map.'
	},
	{
		key: 'C',
		prefix: 'pb',
		dragKind: 'card',
		label: 'Storybook pop-up map',
		tagline: 'Paper-craft pop-up — tap a card or drag it onto the “Pin it here” ring',
		subtitle:
			'Storybook pop-up map: an open hardcover book with a layered paper town map that pops up off the page. Tap a photo card — or drag it onto the “Pin it here” ring — to pick the place named in the prompt.',
		helperIdle: 'Tap a photo card — or drag it onto the “Pin it here” ring.',
		helperWrong: 'Not that card — check the map cards and try again!',
		helperGood: 'Yes!',
		howTo: 'Tap a photo card, or drag it onto the “Pin it here” ring',
		theme: 'Daylight · sky blue + coral storybook',
		timeOfDay: 'Storybook day',
		doneTitle: 'Storybook map complete!',
		doneSubtitle: 'Every photo card found its place in the pop-up town.'
	}
];

export const PROTOTYPE_KEYS: PrototypeIterationKey[] = PROTOTYPE_ITERATIONS.map((item) => item.key);

export const DEMO_PLACES: PlaceId[] = ['home', 'school', 'park', 'store', 'library', 'beach'];

export const TOTAL_HONEY_PIPS = PLACE_ROUNDS;

/** Movement (px) before a press becomes a drag gesture. */
export const DRAG_START_PX = 6;
/** Upward pull (px) that unclips a lantern card in variant B. */
export const CLIP_LIFT_PX = 26;

/** Fairy-light bulbs across the top of the moonlit map (x %, y px, delay ms). */
export const STRING_LIGHTS: Array<{ x: number; y: number; d: number }> = [
	{ x: 5, y: 8, d: 0 },
	{ x: 18, y: 15, d: 260 },
	{ x: 31, y: 18, d: 520 },
	{ x: 43, y: 13, d: 140 },
	{ x: 57, y: 9, d: 700 },
	{ x: 69, y: 16, d: 400 },
	{ x: 82, y: 18, d: 880 },
	{ x: 95, y: 7, d: 600 }
];

/** Twinkling night stars (x %, y %, size rem, delay ms) for variant B. */
export const NIGHT_STARS: Array<{ x: number; y: number; s: number; d: number }> = [
	{ x: 8, y: 20, s: 0.42, d: 0 },
	{ x: 22, y: 12, s: 0.32, d: 420 },
	{ x: 37, y: 24, s: 0.36, d: 820 },
	{ x: 63, y: 14, s: 0.4, d: 260 },
	{ x: 76, y: 27, s: 0.3, d: 640 },
	{ x: 90, y: 22, s: 0.44, d: 980 }
];

export interface PlaceDemoBoard {
	id: number;
	level: number;
	seed: number;
	round: number;
	answer: PlaceId;
	options: PlaceId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	round: number;
}

/** One board per mirror level (1, 4, 7, 10); seeds chosen for varied answers/options. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 10, round: 0 },
	{ id: 2, level: 4, seed: 2, round: 0 },
	{ id: 3, level: 7, seed: 6, round: 0 },
	{ id: 4, level: 10, seed: 3, round: 0 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG for seeded pickRounds derivation (mulberry32-style). */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function boardLabel(level: number, round: PlaceRound): string {
	return `Level ${level} · ${round.options.length} options · ${round.answer} in [${round.options.join(', ')}]`;
}

function deriveBoard(spec: DemoSpec): PlaceDemoBoard {
	const config: PlaceLevelConfig | undefined = getPlaceLevel(spec.level);
	if (!config) throw new Error(`Missing PLACE_LEVELS entry for level ${spec.level}`);
	if (!Number.isInteger(spec.seed) || !Number.isInteger(spec.round)) {
		throw new Error(`Demo board ${spec.id}: seed and round must be integers`);
	}
	if (spec.round < 0 || spec.round >= PLACE_ROUNDS) {
		throw new Error(`Demo board ${spec.id}: round ${spec.round} outside 0..${PLACE_ROUNDS - 1}`);
	}
	const picked = pickRounds(config, seeded(spec.seed))[spec.round];
	if (!picked) throw new Error(`Demo board ${spec.id}: pickRounds returned no round`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		round: spec.round,
		answer: picked.answer,
		options: [...picked.options],
		label: boardLabel(config.level, picked)
	};
}

export const DEMO_BOARDS: PlaceDemoBoard[] = DEMO_SPECS.map(deriveBoard);

/** Throws if any derived demo board drifts from the real map-places rules. */
export function validateDemoBoards(
	boards: PlaceDemoBoard[] = DEMO_BOARDS,
	specs: DemoSpec[] = DEMO_SPECS
): void {
	if (boards.length !== 4 || specs.length !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length} boards / ${specs.length} specs`);
	}
	const mirrorLevels = [1, 4, 7, 10];
	if (specs.map((s) => s.level).join(',') !== mirrorLevels.join(',')) {
		throw new Error(`Demo specs must mirror levels ${mirrorLevels.join('/')}`);
	}
	if (PLACE_LEVELS.length === 0 || !getPlaceLevel(MAX_PLACE_LEVEL)) {
		throw new Error('PLACE_LEVELS is missing the level ladder');
	}
	const seenAnswers = new Set<PlaceId>();
	boards.forEach((board, index) => {
		const spec = specs[index];
		const config = getPlaceLevel(spec.level);
		if (!config) throw new Error(`Board ${board.id}: level ${spec.level} is not in PLACE_LEVELS`);
		const rederived = pickRounds(config, seeded(spec.seed))[spec.round];
		if (
			rederived.answer !== board.answer ||
			rederived.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id}: does not match seeded pickRounds(${spec.seed})`);
		}
		if (board.id !== spec.id || board.level !== config.level || board.seed !== spec.seed) {
			throw new Error(`Board ${board.id}: id/level/seed mismatch with spec`);
		}
		if (board.round !== spec.round) throw new Error(`Board ${board.id}: round mismatch with spec`);
		if (!config.places.includes(board.answer)) {
			throw new Error(
				`Board ${board.id}: answer ${board.answer} is not allowed at level ${config.level}`
			);
		}
		if (board.options.length !== config.optionCount) {
			throw new Error(
				`Board ${board.id}: expected ${config.optionCount} options, got ${board.options.length}`
			);
		}
		if (new Set(board.options).size !== board.options.length) {
			throw new Error(`Board ${board.id}: duplicate options`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${board.id}: options do not contain the answer`);
		}
		if (!board.options.every((place) => config.places.includes(place))) {
			throw new Error(`Board ${board.id}: options contain a place outside level ${config.level}`);
		}
		if (board.label !== boardLabel(config.level, rederived)) {
			throw new Error(`Board ${board.id}: label drifted from derived round`);
		}
		if (seenAnswers.has(board.answer)) {
			throw new Error(`Board ${board.id}: duplicate demo answer ${board.answer}`);
		}
		seenAnswers.add(board.answer);
	});
	if (boards.map((b) => b.options.length).join(',') !== '2,3,4,5') {
		throw new Error('Demo boards must ladder option counts 2, 3, 4, 5');
	}
}

/** Throws if the three round-2 iterations drift from the town-map setup. */
export function validateIterations(iterations: PrototypeIteration[] = PROTOTYPE_ITERATIONS): void {
	if (iterations.length !== 3) {
		throw new Error(`Expected 3 iterations, got ${iterations.length}`);
	}
	if (iterations.map((item) => item.key).join(',') !== 'A,B,C') {
		throw new Error('Iterations must be keyed A, B, C in order');
	}
	if (iterations.map((item) => item.prefix).join(',') !== 'tm,ln,pb') {
		throw new Error('Iterations must use prefixes tm, ln, pb');
	}
	if (iterations.map((item) => item.dragKind).join(',') !== 'pin,clip,card') {
		throw new Error('Iterations must offer drag kinds pin, clip, card');
	}
	iterations.forEach((item) => {
		if (
			!item.label ||
			!item.tagline ||
			!item.subtitle ||
			!item.helperIdle ||
			!item.helperWrong ||
			!item.howTo ||
			!item.doneTitle
		) {
			throw new Error(`Iteration ${item.key}: missing copy`);
		}
	});
	if (new Set(iterations.map((item) => item.label)).size !== 3) {
		throw new Error('Iterations must have distinct labels');
	}
}

// Fail fast at module load if the demo boards or iterations ever drift.
validateDemoBoards();
validateIterations();

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export function placeMessageKey(place: PlaceId): string {
	return `map_${place}`;
}
