/**
 * THROWAWAY PROTOTYPE — Wet or dry redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * WET_DRY_LEVELS + getWetDryLevel + seeded pickRounds + SCENE_ANSWER:
 *   A Pond pads (pd-) — sunny pond, framed scene on an easel, water/sun pads.
 *   B Clothesline baskets (cl-) — breezy garden washing line, wet tub + dry basket.
 *   C Weather station dial (ws-) — cosy console, porthole, gauge needle, rocker dial.
 * Reuses only the shared WetDryArt (6 approved scene drawings), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	MAX_WET_DRY_LEVEL,
	SCENE_ANSWER,
	WET_DRY_LEVELS,
	WET_DRY_ROUNDS,
	getWetDryLevel,
	pickRounds,
	type WetDryId,
	type WetDryScene
} from './wet-dry.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pd' | 'cl' | 'ws';
	label: string;
	tagline: string;
	subtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'pd',
		label: 'Pond pads',
		tagline: 'Tap the wet water pad or the dry sun pad under the pond picture',
		subtitle:
			'A sunny pond with tall reeds, drifting clouds, dragonflies and ripples on the water. The scene picture sits on a wooden easel above two chunky pads — a water-droplet pad and a sun pad, in the shuffled wet/dry order. Tap a pad; on a right answer it glows honey, 6 sparks fly, the frame hops and Bunny hops.'
	},
	{
		key: 'B',
		prefix: 'cl',
		label: 'Clothesline baskets',
		tagline: 'Sort the hanging picture into the wet tub or the dry basket',
		subtitle:
			'A breezy garden with a washing line, wooden pegs, bunting and soap bubbles. The scene picture hangs from two pegs; sort it into the blue wet tub or the wicker dry basket below, in the shuffled wet/dry order. On a right answer the basket glows honey, 6 sparks fly, the card hops and Bunny hops.'
	},
	{
		key: 'C',
		prefix: 'ws',
		label: 'Weather station dial',
		tagline: 'Flip the big weather-station dial to wet or dry',
		subtitle:
			'A cosy weather station console with an antenna, a round porthole showing the scene, a gauge needle and one big two-ended rocker in the shuffled wet/dry order. Press an end of the rocker; on a right answer it glows honey, the needle swings to that side, its lamp lights, 6 sparks fly and Bunny hops.'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** All six shared WetDryArt scenes, wet first then dry, for the tray. */
export const DEMO_SCENES: WetDryScene[] = ['puddle', 'rain', 'bath', 'towel', 'desert', 'sand'];

export const TOTAL_HONEY_PIPS = WET_DRY_ROUNDS;

export interface WetDryDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: WetDryScene;
	answer: WetDryId;
	options: WetDryId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	scene: WetDryScene;
	answer: WetDryId;
	options: WetDryId[];
}

/**
 * One board per mirror level (1, 4, 7, 10), each the first round dealt by
 * pickRounds with a fixed seed. Together they cover 4 different scenes, both
 * answers (wet on boards 1 and 3, dry on boards 2 and 4) and both option
 * orders (wet,dry on boards 1 and 4, dry,wet on boards 2 and 3).
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 5, scene: 'puddle', answer: 'wet', options: ['wet', 'dry'] },
	{ id: 2, level: 4, seed: 15, scene: 'towel', answer: 'dry', options: ['dry', 'wet'] },
	{ id: 3, level: 7, seed: 3, scene: 'bath', answer: 'wet', options: ['dry', 'wet'] },
	{ id: 4, level: 10, seed: 4, scene: 'desert', answer: 'dry', options: ['wet', 'dry'] }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 so the demo boards never drift between runs. */
function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function hasBothOptions(options: WetDryId[]): boolean {
	return options.length === 2 && options.includes('wet') && options.includes('dry');
}

function demoBoard(spec: DemoSpec): WetDryDemoBoard {
	const config = getWetDryLevel(spec.level);
	if (!config) throw new Error(`Missing WET_DRY_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seededRandom(spec.seed));
	if (rounds.length !== WET_DRY_ROUNDS) {
		throw new Error(
			`Level ${config.level} dealt ${rounds.length} rounds, expected ${WET_DRY_ROUNDS}`
		);
	}
	for (const round of rounds) {
		if (!config.scenes.includes(round.scene)) {
			throw new Error(`Level ${config.level} dealt scene ${round.scene} outside its scene list`);
		}
		if (round.answer !== SCENE_ANSWER[round.scene]) {
			throw new Error(
				`Scene ${round.scene} answered ${round.answer}, expected ${SCENE_ANSWER[round.scene]}`
			);
		}
		if (!hasBothOptions(round.options)) {
			throw new Error(`Level ${config.level} dealt options ${round.options.join(',')}`);
		}
	}
	const round = rounds[0];
	if (!round) throw new Error(`Level ${config.level} dealt no first round`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${config.level} does not allow scene ${round.scene}`);
	}
	if (round.scene !== spec.scene) {
		throw new Error(
			`Board ${spec.id}: seed ${spec.seed} deals ${round.scene}, expected ${spec.scene}`
		);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(`Board ${spec.id}: answer ${round.answer} does not match SCENE_ANSWER`);
	}
	if (round.answer !== spec.answer) {
		throw new Error(`Board ${spec.id}: answer ${round.answer}, expected ${spec.answer}`);
	}
	if (!hasBothOptions(round.options)) {
		throw new Error(`Board ${spec.id}: options ${round.options.join(',')} are not wet + dry`);
	}
	if (round.options.join(',') !== spec.options.join(',')) {
		throw new Error(
			`Board ${spec.id}: options ${round.options.join(',')}, expected ${spec.options.join(',')}`
		);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Board ${spec.id}: answer ${round.answer} missing from its options`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · options ${round.options.join('/')}`
	};
}

export const DEMO_BOARDS: WetDryDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Throws if the rules or the demo boards drift apart in any way. */
export function validateDemoBoards(boards: WetDryDemoBoard[] = DEMO_BOARDS): void {
	if (WET_DRY_LEVELS.length !== 10 || WET_DRY_LEVELS.length !== MAX_WET_DRY_LEVEL) {
		throw new Error(
			`WET_DRY_LEVELS has ${WET_DRY_LEVELS.length} levels, expected ${MAX_WET_DRY_LEVEL}`
		);
	}
	if (WET_DRY_ROUNDS !== 3) throw new Error(`WET_DRY_ROUNDS is ${WET_DRY_ROUNDS}, expected 3`);
	const sceneKeys = Object.keys(SCENE_ANSWER) as WetDryScene[];
	if (
		sceneKeys.length !== DEMO_SCENES.length ||
		DEMO_SCENES.some((scene) => !(scene in SCENE_ANSWER))
	) {
		throw new Error('DEMO_SCENES does not match SCENE_ANSWER');
	}
	if (sceneKeys.some((scene) => SCENE_ANSWER[scene] !== 'wet' && SCENE_ANSWER[scene] !== 'dry')) {
		throw new Error('SCENE_ANSWER must only map to wet or dry');
	}
	if (boards.length !== TOTAL_DEMO_BOARDS || TOTAL_DEMO_BOARDS !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	if (boards.some((board, index) => board.id !== index + 1)) {
		throw new Error('Demo boards must be numbered 1..4 in order');
	}
	if (boards.map((board) => board.level).join(',') !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1, 4, 7 and 10');
	}
	for (const board of boards) {
		const config = getWetDryLevel(board.level);
		if (!config) throw new Error(`Missing WET_DRY_LEVELS entry for level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`Board ${board.id}: level ${board.level} does not allow scene ${board.scene}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id}: answer ${board.answer} does not match SCENE_ANSWER`);
		}
		if (!hasBothOptions(board.options) || !board.options.includes(board.answer)) {
			throw new Error(
				`Board ${board.id}: options ${board.options.join(',')} invalid for ${board.answer}`
			);
		}
		const round = pickRounds(config, seededRandom(board.seed))[0];
		if (
			!round ||
			round.scene !== board.scene ||
			round.answer !== board.answer ||
			round.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id}: pickRounds drifted from seed ${board.seed}`);
		}
	}
	if (
		!boards.some((board) => board.answer === 'wet') ||
		!boards.some((board) => board.answer === 'dry')
	) {
		throw new Error('Demo boards must cover both wet and dry answers');
	}
	if (
		!boards.some((board) => board.options.join(',') === 'wet,dry') ||
		!boards.some((board) => board.options.join(',') === 'dry,wet')
	) {
		throw new Error('Demo boards must cover both option orders');
	}
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** English prototype word for the state panel (player labels stay localized). */
export function optionTitle(value: WetDryId | null): string {
	if (value === null) return '—';
	return value === 'wet' ? 'Wet' : 'Dry';
}
