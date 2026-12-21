/**
 * THROWAWAY PROTOTYPE — Stop or go redesign, round 2 (crosswalk signal iterations).
 *
 * Round 1 picked A Crosswalk signal. Round 2 keeps that mechanic and iterates
 * three interaction + sticker/UI directions over the same four demo boards,
 * which mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * STOP_GO_LEVELS + seeded pickRounds + SCENE_ANSWER:
 *   A Morning tap signal (cs-)      — sunny street corner; tap the big Stop/Go crossing buttons.
 *   B Neon night drag (nn-)         — rainy neon night; drag a Stop/Go token onto the signal pole, or tap it.
 *   C Sunset storybook signal (ss-) — golden-hour paper-cut corner; tap the arched Stop/Go kerb cards.
 * Reuses only the shared BatchSceneArt (game="stop-go" scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon), Confetti and LumiSun. No new art
 * keys or messages. Never merged.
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
	prefix: 'cs' | 'nn' | 'ss';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	guideIdle: string;
	guideActive: string;
	guideOver: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'cs',
		label: 'Morning tap signal',
		tagline: 'Sunny corner — tap the giant Stop or Go crossing buttons',
		subtitle:
			'A bright morning street corner with a glowing sun, layered skyline, trees, lamp posts, zebra crossing and a wooden scene board beside the three-lamp signal pole. Bunny waits at the kerb; tap the matching Stop or Go push button and the signal lights up.',
		doneTitle: 'Crosswalk cleared!',
		doneSubtitle: 'You read every signal right.',
		helperIdle: 'Look at the scene, then press Stop or Go.',
		helperWrong: 'Not that signal — look at the scene and try again!',
		guideIdle: 'Tap the big Stop or Go button under the street.',
		guideActive: 'Drag the token onto the signal pole…',
		guideOver: 'Release to drop the token on the signal pole!'
	},
	{
		key: 'B',
		prefix: 'nn',
		label: 'Neon night drag',
		tagline: 'Rainy neon night — drag a Stop or Go token to the signal pole, or tap it',
		subtitle:
			'A glowing neon night corner with a crescent moon, lit windows, lamplight halos, puddles and rain. Drag a Stop or Go signal token onto the drop-zone signal pole — or just tap the token — and the neon lamp answers.',
		doneTitle: 'Night signal mastered!',
		doneSubtitle: 'Every neon scene got the right light.',
		helperIdle: 'Watch the scene, then drag or tap the matching token.',
		helperWrong: 'That light is not it — check the scene and try again!',
		guideIdle: 'Drag a token onto the signal pole, or just tap it.',
		guideActive: 'Drag the token onto the signal pole…',
		guideOver: 'Release to drop the token on the signal pole!'
	},
	{
		key: 'C',
		prefix: 'ss',
		label: 'Sunset storybook signal',
		tagline: 'Golden hour — tap the tall arched Stop or Go kerb cards',
		subtitle:
			'A warm sunset paper-cut corner with a low golden sun, silhouetted skyline, drifting clouds, glowing string lights and a long zebra crossing. Tap the tall arched Stop or Go kerb card that matches the scene board and the sunset signal glows.',
		doneTitle: 'Sunset crossing done!',
		doneSubtitle: 'Every scene got the right signal.',
		helperIdle: 'Look at the scene, then tap the matching Stop or Go card.',
		helperWrong: 'Not that card — look at the scene and try again!',
		guideIdle: 'Tap the tall arched card by the crosswalk.',
		guideActive: 'Drag the token onto the signal pole…',
		guideOver: 'Release to drop the token on the signal pole!'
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
export const DEMO_SPECS: DemoSpec[] = [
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
	if (!Number.isInteger(spec.id) || spec.id < 1) {
		throw new Error(`Demo board id ${spec.id} must be a positive integer`);
	}
	if (!Number.isInteger(spec.level) || spec.level < 1 || spec.level > MAX_STOP_GO_LEVEL) {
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

/**
 * Validates a set of demo boards against the real rules: level ladder 1/4/7/10,
 * allowed scene pools, seeded pickRounds reproducibility, SCENE_ANSWER agreement
 * and both stop/go answers and option orders. Throws on any mismatch.
 */
export function validateDemoBoards(
	boards: readonly StopGoDemoBoard[] = DEMO_BOARDS
): StopGoDemoBoard[] {
	if (boards.length !== 4 || TOTAL_DEMO_BOARDS !== 4) {
		throw new Error(`Expected 4 demo boards, built ${boards.length}`);
	}
	if (boards.map((board) => board.id).join() !== '1,2,3,4') {
		throw new Error(`Demo board ids must be 1,2,3,4 (got ${boards.map((b) => b.id).join()})`);
	}
	if (boards.map((board) => board.level).join() !== '1,4,7,10') {
		throw new Error(
			`Demo boards must mirror levels 1, 4, 7, 10 (got ${boards.map((b) => b.level).join()})`
		);
	}
	if (new Set(boards.map((board) => board.scene)).size !== boards.length) {
		throw new Error('Demo boards must show four distinct scenes');
	}
	if (
		!boards.some((board) => board.answer === 'stop') ||
		!boards.some((board) => board.answer === 'go')
	) {
		throw new Error('Demo boards must cover both stop and go answers');
	}
	if (
		!boards.some((board) => board.options.join() === 'stop,go') ||
		!boards.some((board) => board.options.join() === 'go,stop')
	) {
		throw new Error('Demo boards must cover both option orders');
	}
	for (const board of boards) {
		const config = getStopGoLevel(board.level);
		if (!config) throw new Error(`Missing level config ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Board ${board.id} scene ${board.scene} is outside level ${board.level}`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id} answer ${board.answer} disagrees with SCENE_ANSWER`);
		}
		const replay = pickRounds(config, seeded(board.seed))[0];
		if (
			!replay ||
			replay.scene !== board.scene ||
			replay.answer !== board.answer ||
			replay.options.join() !== board.options.join()
		) {
			throw new Error(`Demo board ${board.id} is not reproducible through seeded pickRounds`);
		}
		const expectedLabel = `Level ${config.level} · ${board.scene} · options ${board.options.join('/')} → ${board.answer}`;
		if (board.label !== expectedLabel) {
			throw new Error(`Demo board ${board.id} label drifted: "${board.label}"`);
		}
	}
	return [...boards];
}

// Cross-board validation — throws at load time if the demo set drifts.
validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneAnswer(scene: StopGoScene): StopGoId {
	return SCENE_ANSWER[scene];
}
