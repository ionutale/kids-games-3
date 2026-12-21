/**
 * THROWAWAY PROTOTYPE — In, on, under redesign, round 2 (kitchen place iterations).
 *
 * Round 1 picked B — Bunny's kitchen places (a tiled kitchen, Bunny as chef, the
 * round picture on a recipe card, place spots for pot = in, table = on, under
 * the stool = under). This round keeps that mechanic and prototypes three
 * interaction + sticker/UI iterations over the same four demo boards mirroring
 * the level ladder (levels 1, 4, 7 and 10), validated at module load against
 * IN_ON_UNDER_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Sunny breakfast kitchen      — drag the dish onto a place mat, or tap it.
 *   B Golden hour bistro           — pull a cloche up to lift the lid, or tap it.
 *   C Twilight storybook kitchen   — drag a lantern onto the recipe card, or tap it.
 * Reuses only the shared BatchSceneArt (existing in-on-under scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win frame), Confetti and LumiSun.
 * No new art keys or messages. Never merged.
 */
import {
	IN_ON_UNDER_LEVELS,
	IN_ON_UNDER_ROUNDS,
	MAX_IN_ON_UNDER_LEVEL,
	SCENE_ANSWER,
	getInOnUnderLevel,
	pickRounds,
	type InOnUnderId,
	type InOnUnderScene
} from './in-on-under.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';
export type PrototypePrefix = 'ka' | 'kb' | 'kc';
export type KitchenDragKind = 'dish' | 'cloche' | 'lantern';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	prefix: PrototypePrefix;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	helperGood: string;
	howTo: string;
	dragKind: KitchenDragKind;
	theme: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		prefix: 'ka',
		label: 'Sunny breakfast kitchen',
		tagline: 'Morning light, gingham and copper — tap a place mat or drag the dish onto it',
		subtitle:
			'Sunny morning kitchen: blue gingham, butter-yellow tiles and copper pans. Tap a place mat — or drag the dish card onto it — to pick the place that tells where it is.',
		doneTitle: 'Breakfast kitchen sorted!',
		doneSubtitle: 'Every dish found its place in the morning sun.',
		helperIdle: 'Tap a place mat — or drag the dish onto it.',
		helperWrong: 'Not that mat — check the picture and try again!',
		helperGood: 'Yes!',
		howTo: 'Drag the dish to a place mat, or just tap a place',
		dragKind: 'dish',
		theme: 'Morning · blue gingham + honey'
	},
	{
		key: 'B',
		prefix: 'kb',
		label: 'Golden hour bistro',
		tagline: 'Sunset glow, copper cloches — tap a cover or pull it up to lift the lid',
		subtitle:
			'Golden-hour bistro: terracotta tiles, hanging lamps and brass cloches. Tap a cover — or pull it up to lift the lid — and pick the place that tells where it is.',
		doneTitle: 'Bistro service sorted!',
		doneSubtitle: 'Every cloche lifted on the right place at golden hour.',
		helperIdle: 'Tap a cloche — or pull it up to lift the lid.',
		helperWrong: 'Not that cloche — check the picture and try again!',
		helperGood: 'Yes!',
		howTo: 'Pull a cloche up to lift the lid, or just tap it',
		dragKind: 'cloche',
		theme: 'Golden hour · terracotta + copper'
	},
	{
		key: 'C',
		prefix: 'kc',
		label: 'Twilight storybook kitchen',
		tagline: 'Starlight and glowing lanterns — tap a lantern or drag it onto the recipe card',
		subtitle:
			'Twilight storybook kitchen: a starry window, string lights and glowing lanterns. Tap a lantern — or drag it onto the recipe card’s glowing slot — to pick the place.',
		doneTitle: 'Twilight kitchen sorted!',
		doneSubtitle: 'Every lantern found its place under the stars.',
		helperIdle: 'Tap a lantern — or drag it onto the recipe card.',
		helperWrong: 'Not that lantern — check the picture and try again!',
		helperGood: 'Yes!',
		howTo: 'Drag a lantern onto the recipe card slot, or just tap it',
		dragKind: 'lantern',
		theme: 'Twilight · indigo + lantern gold'
	}
];

export const PROTOTYPE_KEYS: PrototypeIterationKey[] = PROTOTYPE_ITERATIONS.map((item) => item.key);

/** Arrow badge shown on the chosen place for each answer. */
export const PLACE_ARROW: Record<InOnUnderId, string> = {
	in: '↘',
	on: '↑',
	under: '↓'
};

/** Stable kitchen order: pot = in, table = on, stool = under. */
export const PLACE_ORDER: InOnUnderId[] = ['in', 'on', 'under'];

/** Drag threshold (px) before a cloche lid counts as lifted. */
export const CLOCHE_LIFT_PX = 26;

/** Pointer travel (px) before a press turns into a drag instead of a tap. */
export const DRAG_START_PX = 6;

export const DEMO_SCENES: InOnUnderScene[] = [
	'ball-in',
	'apple-in',
	'cup-on',
	'book-on',
	'cat-under',
	'box-under'
];

/** Extra hints for the persistent home indicator. */
export const TOTAL_HONEY_PIPS = IN_ON_UNDER_ROUNDS;

/** Twinkling stars inside the twilight window (decorative). */
export const TWILIGHT_STARS: Array<{ x: number; y: number; s: number; d: number }> = [
	{ x: 14, y: 22, s: 0.34, d: 0 },
	{ x: 34, y: 12, s: 0.24, d: 640 },
	{ x: 58, y: 30, s: 0.28, d: 1180 },
	{ x: 20, y: 46, s: 0.2, d: 380 },
	{ x: 80, y: 16, s: 0.32, d: 920 },
	{ x: 64, y: 52, s: 0.22, d: 1500 }
];

/** Warm bulbs along the twilight string lights (left %, top px from stage top, delay ms). */
export const STRING_LIGHTS: Array<{ x: number; y: number; d: number }> = [
	{ x: 9, y: 16, d: 0 },
	{ x: 20, y: 26, d: 260 },
	{ x: 32, y: 31, d: 540 },
	{ x: 44, y: 30, d: 140 },
	{ x: 56, y: 24, d: 720 },
	{ x: 68, y: 20, d: 420 },
	{ x: 80, y: 22, d: 900 },
	{ x: 92, y: 30, d: 600 }
];

export interface InOnUnderDemoBoard {
	id: number;
	level: number;
	seed: number;
	pick: number;
	scene: InOnUnderScene;
	answer: InOnUnderId;
	options: InOnUnderId[];
	label: string;
}

export interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	pick: number;
}

/** One board per mirror level (1, 4, 7, 10), each an actual round dealt by pickRounds. */
export const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, pick: 0 },
	{ id: 2, level: 4, seed: 6, pick: 0 },
	{ id: 3, level: 7, seed: 1, pick: 0 },
	{ id: 4, level: 10, seed: 1, pick: 1 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Tiny deterministic RNG (mulberry32-style) so pickRounds deals the same demo rounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildDemoBoard(spec: DemoSpec): InOnUnderDemoBoard {
	const config = getInOnUnderLevel(spec.level);
	if (!config) throw new Error(`Missing IN_ON_UNDER_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== IN_ON_UNDER_ROUNDS) {
		throw new Error(`pickRounds dealt ${rounds.length} rounds, expected ${IN_ON_UNDER_ROUNDS}`);
	}
	const round = rounds[spec.pick];
	if (!round) throw new Error(`Seed ${spec.seed} on level ${spec.level} has no round ${spec.pick}`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Scene ${round.scene} is not allowed on level ${spec.level}`);
	}
	if (!config.options.includes(round.answer)) {
		throw new Error(`Answer ${round.answer} is not an option on level ${spec.level}`);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(`Round scene ${round.scene} does not answer ${round.answer}`);
	}
	if (
		round.options.length !== config.options.length ||
		!round.options.every((option) => config.options.includes(option))
	) {
		throw new Error(`Options [${round.options.join(', ')}] differ from level ${spec.level}`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Level ${spec.level} round has no ${round.answer} option`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		pick: spec.pick,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · ${round.options.length} options [${round.options.join(', ')}]`
	};
}

/** Kitchen options for a board: the round's allowed places in stable pot/table/stool order. */
export function kitchenOptions(options: InOnUnderId[]): InOnUnderId[] {
	return PLACE_ORDER.filter((place) => options.includes(place));
}

/** Cross-checks every demo board against the real rules lib and round generator. */
export function validateDemoBoards(specs: DemoSpec[], boards: InOnUnderDemoBoard[]): void {
	if (specs.length !== 4 || boards.length !== specs.length) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	if (MAX_IN_ON_UNDER_LEVEL !== 10 || IN_ON_UNDER_LEVELS.length !== 10) {
		throw new Error('IN_ON_UNDER_LEVELS no longer has 10 levels');
	}
	if (IN_ON_UNDER_LEVELS[IN_ON_UNDER_LEVELS.length - 1]?.level !== MAX_IN_ON_UNDER_LEVEL) {
		throw new Error('Last IN_ON_UNDER_LEVELS entry is not the max level');
	}
	if (boards.map((board) => board.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1, 4, 7, 10');
	}
	if (boards.map((board) => board.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	for (const [index, board] of boards.entries()) {
		const spec = specs[index];
		const config = getInOnUnderLevel(spec.level);
		if (!config) throw new Error(`Missing level ${spec.level}`);
		if (board.level !== config.level || board.id !== spec.id) {
			throw new Error(`Board ${board.id} does not match its spec`);
		}
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Board ${board.id} scene ${board.scene} is not in level ${config.level}`);
		}
		if (!config.options.includes(board.answer) || board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id} answer ${board.answer} is not valid`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${board.id} options miss its answer`);
		}
		if (
			board.options.length !== config.options.length ||
			!config.options.every((option) => board.options.includes(option))
		) {
			throw new Error(`Board ${board.id} options do not match level ${config.level}`);
		}
		if (kitchenOptions(board.options).length !== board.options.length) {
			throw new Error(`Board ${board.id} has a place outside in/on/under`);
		}
		const ordered = [...board.options].sort(
			(a, b) => PLACE_ORDER.indexOf(a) - PLACE_ORDER.indexOf(b)
		);
		if (kitchenOptions(board.options).join() !== ordered.join()) {
			throw new Error(`Board ${board.id} kitchen order does not match its options`);
		}
		const again = pickRounds(config, seeded(spec.seed))[spec.pick];
		if (!again)
			throw new Error(`Seed ${spec.seed} on level ${spec.level} dealt no round ${spec.pick}`);
		if (
			again.scene !== board.scene ||
			again.answer !== board.answer ||
			again.options.join('|') !== board.options.join('|')
		) {
			throw new Error(
				`Board ${board.id} does not match pickRounds(level ${config.level}, seed ${spec.seed})`
			);
		}
	}
	const placeValues: InOnUnderId[] = ['in', 'on', 'under'];
	if (!placeValues.every((value) => boards.some((board) => board.answer === value))) {
		throw new Error('Demo boards must cover in, on and under answers');
	}
	const optionCounts = new Set(boards.map((board) => board.options.length));
	if (!optionCounts.has(2) || !optionCounts.has(3)) {
		throw new Error('Demo boards must cover both 2-option and 3-option rounds');
	}
	if (new Set(boards.map((board) => board.scene)).size !== 4) {
		throw new Error('Demo boards should show four distinct scenes');
	}
}

const BUILT_BOARDS = DEMO_SPECS.map(buildDemoBoard);
validateDemoBoards(DEMO_SPECS, BUILT_BOARDS);

export const DEMO_BOARDS: InOnUnderDemoBoard[] = BUILT_BOARDS;

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export function sceneArtKey(scene: InOnUnderScene): string {
	return `batch.in-on-under.${scene}`;
}
