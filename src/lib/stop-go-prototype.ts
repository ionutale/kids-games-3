/**
 * THROWAWAY PROTOTYPE — Stop or go redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * STOP_GO_LEVELS + seeded pickRounds + SCENE_ANSWER:
 *   A Crosswalk signal (cs-) — sunny street corner, signal pole, zebra crossing.
 *   B Gate control booth (gb-) — rail-crossing booth, monitor, levers, barrier.
 *   C Bunny's crossing paddles (gp-) — school crossing, lollipop sign, paddles.
 * Reuses only the shared BatchSceneArt (game="stop-go" scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	MAX_STOP_GO_LEVEL,
	SCENE_ANSWER,
	STOP_GO_LEVELS,
	STOP_GO_ROUNDS,
	getStopGoLevel,
	pickRounds,
	type StopGoId,
	type StopGoLevelConfig,
	type StopGoRound,
	type StopGoScene
} from './stop-go.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'cs' | 'gb' | 'gp';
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
		prefix: 'cs',
		label: 'Crosswalk signal',
		tagline: 'Read the scene, then press the Stop or Go crossing button',
		subtitle:
			'A sunny street corner with a zebra crossing, a three-lamp signal pole and Bunny waiting at the curb. The scene plays on the corner board; press the matching Stop or Go crossing button and watch the signal light up.',
		doneTitle: 'Crosswalk cleared!',
		doneSubtitle: 'You read every signal right.',
		helperIdle: 'Look at the scene, then press Stop or Go.',
		helperWrong: 'Not that signal — look at the scene and try again!'
	},
	{
		key: 'B',
		prefix: 'gb',
		label: 'Gate control booth',
		tagline: 'Flip the Stop or Go lever in the gate booth',
		subtitle:
			'A little rail-crossing control booth: the scene plays on a monitor above a wooden desk with two chunky levers. Flip the lever that matches the scene and the pilot lamp and barrier arm obey.',
		doneTitle: 'Gate control mastered!',
		doneSubtitle: 'Every scene got the right signal.',
		helperIdle: 'Watch the monitor, then flip the Stop or Go lever.',
		helperWrong: 'Wrong lever — check the monitor and try again!'
	},
	{
		key: 'C',
		prefix: 'gp',
		label: "Bunny's crossing paddles",
		tagline: "Raise the Stop or Go paddle for the scene on Bunny's crossing",
		subtitle:
			'A school crossing with a lollipop sign, zebra stripes and Bunny as crossing guard. Two round paddles rest on the kerb; raise the one that matches the scene and the crossing beacon glows.',
		doneTitle: 'Crossing guard pro!',
		doneSubtitle: 'Every scene got the right paddle.',
		helperIdle: 'Look at the scene, then raise the Stop or Go paddle.',
		helperWrong: 'Not that paddle — look again and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** The six scenes the shared BatchSceneArt knows for stop-go. */
export const STOP_GO_SCENES: StopGoScene[] = [
	'red-light',
	'hand-stop',
	'closed-gate',
	'green-light',
	'walk',
	'open-gate'
];

export const TOTAL_HONEY_PIPS = STOP_GO_ROUNDS;

export interface StopGoDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: StopGoScene;
	answer: StopGoId;
	options: StopGoId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	scene: StopGoScene;
}

/**
 * One board per mirror level (1, 4, 7, 10). Each spec pins the seeded first
 * round dealt by pickRounds for that level, so every board is derived from the
 * real rules: stop, go, stop, go with both option orders covered.
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 5, scene: 'red-light' },
	{ id: 2, level: 4, seed: 6, scene: 'walk' },
	{ id: 3, level: 7, seed: 5, scene: 'closed-gate' },
	{ id: 4, level: 10, seed: 6, scene: 'open-gate' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG so the seeded pickRounds call is reproducible. */
export function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function isStopGoId(value: string): value is StopGoId {
	return value === 'stop' || value === 'go';
}

function demoBoard(spec: DemoSpec): StopGoDemoBoard {
	if (spec.level < 1 || spec.level > MAX_STOP_GO_LEVEL) {
		throw new Error(`Demo level ${spec.level} is outside 1..${MAX_STOP_GO_LEVEL}`);
	}
	const config: StopGoLevelConfig | undefined = getStopGoLevel(spec.level);
	if (!config || config.level !== spec.level || !STOP_GO_LEVELS.includes(config)) {
		throw new Error(`Missing STOP_GO_LEVELS entry for level ${spec.level}`);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${spec.scene}`);
	}
	const rounds: StopGoRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== STOP_GO_ROUNDS) {
		throw new Error(`pickRounds dealt ${rounds.length} rounds for level ${spec.level}`);
	}
	for (const round of rounds) {
		if (!config.scenes.includes(round.scene)) {
			throw new Error(`Level ${spec.level} dealt scene ${round.scene} outside its scene pool`);
		}
		if (round.answer !== SCENE_ANSWER[round.scene]) {
			throw new Error(
				`Round answer ${round.answer} disagrees with SCENE_ANSWER for ${round.scene}`
			);
		}
		if (
			round.options.length !== 2 ||
			!round.options.every(isStopGoId) ||
			new Set(round.options).size !== 2 ||
			!round.options.includes(round.answer)
		) {
			throw new Error(`Round options for ${round.scene} are not a stop/go permutation`);
		}
	}
	const round = rounds[0];
	if (round.scene !== spec.scene) {
		throw new Error(
			`Seed ${spec.seed} deals ${round.scene} at level ${spec.level}, expected ${spec.scene}`
		);
	}
	const answer = SCENE_ANSWER[round.scene];
	if (round.answer !== answer) {
		throw new Error(`Round answer ${round.answer} does not match SCENE_ANSWER ${answer}`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} · options ${round.options.join('/')} → ${round.answer}`
	};
}

export const DEMO_BOARDS: StopGoDemoBoard[] = DEMO_SPECS.map(demoBoard);

// Cross-board validation — throws at import time if the demo set drifts.
if (DEMO_BOARDS.length !== 4 || TOTAL_DEMO_BOARDS !== 4) {
	throw new Error(`Expected 4 demo boards, built ${DEMO_BOARDS.length}`);
}
if (DEMO_BOARDS.map((board) => board.level).join() !== '1,4,7,10') {
	throw new Error(
		`Demo boards must mirror levels 1, 4, 7, 10 (got ${DEMO_BOARDS.map((b) => b.level).join()})`
	);
}
if (new Set(DEMO_BOARDS.map((board) => board.scene)).size !== DEMO_BOARDS.length) {
	throw new Error('Demo boards must show four distinct scenes');
}
if (
	!DEMO_BOARDS.some((board) => board.answer === 'stop') ||
	!DEMO_BOARDS.some((board) => board.answer === 'go')
) {
	throw new Error('Demo boards must cover both stop and go answers');
}
if (
	!DEMO_BOARDS.some((board) => board.options.join() === 'stop,go') ||
	!DEMO_BOARDS.some((board) => board.options.join() === 'go,stop')
) {
	throw new Error('Demo boards must cover both option orders');
}
for (const board of DEMO_BOARDS) {
	const config = getStopGoLevel(board.level);
	if (!config) throw new Error(`Missing level config ${board.level}`);
	const replay = pickRounds(config, seeded(board.seed))[0];
	if (
		!replay ||
		replay.scene !== board.scene ||
		replay.answer !== board.answer ||
		replay.options.join() !== board.options.join()
	) {
		throw new Error(`Demo board ${board.id} is not reproducible through seeded pickRounds`);
	}
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneAnswer(scene: StopGoScene): StopGoId {
	return SCENE_ANSWER[scene];
}
