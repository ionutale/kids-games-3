/**
 * THROWAWAY PROTOTYPE — Ask or grab redesign, round 2 (playground pick iterations).
 *
 * Round 1 picked A Playground pick. Round 2 iterates three concrete interaction +
 * sticker/UI refinements of that mechanic over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * ASK_GRAB_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Sunny slide (pl-)     — morning playground, tap a card or drag it up onto the easel.
 *   B Golden hour pull (gh-)— sunset playground, tap a ribbon card or pull it down.
 *   C Night lights (nl-)    — moonlit playground, tap an orb or drag it to the hanging lantern.
 * Reuses only the shared BatchSceneArt (game="ask-grab" scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon on the win card), Confetti and LumiSun.
 * No new art keys or messages. Never merged.
 */
import {
	ASK_GRAB_LEVELS,
	ASK_GRAB_ROUNDS,
	MAX_ASK_GRAB_LEVEL,
	SCENE_ANSWER,
	getAskGrabLevel,
	pickRounds,
	type AskGrabId,
	type AskGrabLevelConfig,
	type AskGrabRound,
	type AskGrabScene
} from './ask-grab.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pl' | 'gh' | 'nl';
	label: string;
	tagline: string;
	subtitle: string;
	helper: string;
	gesture: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'pl',
		label: 'Sunny slide',
		tagline: 'Tap a card or drag it up onto the easel',
		subtitle:
			'Morning playground: a bright sky with LumiSun, drifting clouds, slide, swing, hopscotch and Bunny as playmate; the scene sits on a wooden easel above two chunky choice cards. Tap a card, or drag it up to the picture.',
		helper: 'Tap a card — or drag it up onto the easel picture.',
		gesture: 'tap-or-drag-up'
	},
	{
		key: 'B',
		prefix: 'gh',
		label: 'Golden hour pull',
		tagline: 'Tap a ribbon card or pull it down to answer',
		subtitle:
			'Sunset playground: a low glowing sun, warm long shadows, silhouetted slide and swing, drifting kites and Bunny as playmate; the scene hangs from a wooden beam above two tall pull-down ribbon cards. Tap a card, or pull its handle down.',
		helper: 'Tap a card — or pull its ribbon handle down.',
		gesture: 'tap-or-pull-down'
	},
	{
		key: 'C',
		prefix: 'nl',
		label: 'Night lights',
		tagline: 'Tap a glowing orb or drag it to the lantern',
		subtitle:
			'Moonlit playground: crescent moon, twinkling stars, fairy lights, fireflies, dark slide and swing silhouettes and Bunny as playmate; the scene glows in a night frame beside a hanging paper lantern above two glowing orbs. Tap an orb, or drag it to the lantern.',
		helper: 'Tap an orb — or drag it up to the hanging lantern.',
		gesture: 'tap-or-drag-to-lantern'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** All six real ask-grab scenes, in the order they unlock on the ladder. */
export const DEMO_SCENES: AskGrabScene[] = [
	'raise-hand',
	'please-cup',
	'wait-turn',
	'snatch',
	'push-in',
	'take-without'
];

export const TOTAL_HONEY_PIPS = ASK_GRAB_ROUNDS;

export interface AskGrabDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: AskGrabScene;
	answer: AskGrabId;
	options: AskGrabId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each a seeded pickRounds round. */
const DEMO_SPECS: Array<{
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: AskGrabScene;
}> = [
	{ id: 1, level: 1, seed: 5, roundIndex: 0, scene: 'raise-hand' },
	{ id: 2, level: 4, seed: 6, roundIndex: 0, scene: 'push-in' },
	{ id: 3, level: 7, seed: 2, roundIndex: 1, scene: 'wait-turn' },
	{ id: 4, level: 10, seed: 1, roundIndex: 2, scene: 'take-without' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG used to replay the real pickRounds shuffle. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function validateRules(): void {
	if (ASK_GRAB_LEVELS.length !== MAX_ASK_GRAB_LEVEL) {
		throw new Error(
			`ASK_GRAB_LEVELS has ${ASK_GRAB_LEVELS.length} levels, expected ${MAX_ASK_GRAB_LEVEL}`
		);
	}
	if (ASK_GRAB_LEVELS.some((entry, index) => entry.level !== index + 1)) {
		throw new Error('ASK_GRAB_LEVELS levels must run 1..MAX_ASK_GRAB_LEVEL in order');
	}
	if (getAskGrabLevel(MAX_ASK_GRAB_LEVEL + 1) !== undefined) {
		throw new Error('getAskGrabLevel must return undefined past MAX_ASK_GRAB_LEVEL');
	}
	if (Object.keys(SCENE_ANSWER).length !== DEMO_SCENES.length) {
		throw new Error('SCENE_ANSWER must map exactly the six ask-grab scenes');
	}
	for (const scene of DEMO_SCENES) {
		const answer = SCENE_ANSWER[scene];
		if (answer !== 'ask' && answer !== 'grab') {
			throw new Error(`SCENE_ANSWER[${scene}] must be ask or grab (got ${String(answer)})`);
		}
	}
	for (const config of ASK_GRAB_LEVELS) {
		if (config.scenes.length === 0) {
			throw new Error(`Level ${config.level} has no scenes`);
		}
		for (const seed of [1, 2, 3]) {
			const rounds: AskGrabRound[] = pickRounds(config, seeded(seed));
			if (rounds.length !== ASK_GRAB_ROUNDS) {
				throw new Error(`Level ${config.level} seed ${seed} dealt ${rounds.length} rounds`);
			}
			for (const round of rounds) {
				if (!config.scenes.includes(round.scene)) {
					throw new Error(`Level ${config.level} dealt scene ${round.scene} outside its ladder`);
				}
				if (round.answer !== SCENE_ANSWER[round.scene]) {
					throw new Error(`Level ${config.level} round answer does not match SCENE_ANSWER`);
				}
				if (
					round.options.length !== 2 ||
					!round.options.includes('ask') ||
					!round.options.includes('grab') ||
					!round.options.includes(round.answer)
				) {
					throw new Error(`Level ${config.level} round options must be ask + grab`);
				}
			}
		}
	}
}

validateRules();

function demoBoard(spec: (typeof DEMO_SPECS)[number]): AskGrabDemoBoard {
	const config: AskGrabLevelConfig | undefined = getAskGrabLevel(spec.level);
	if (!config) throw new Error(`Missing ASK_GRAB_LEVELS entry for level ${spec.level}`);
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} never deals scene ${spec.scene}`);
	}
	const rounds: AskGrabRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== ASK_GRAB_ROUNDS) {
		throw new Error(`Level ${spec.level} seed ${spec.seed} dealt ${rounds.length} rounds`);
	}
	const round = rounds[spec.roundIndex];
	if (!round) {
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	}
	if (round.scene !== spec.scene) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} is ${round.scene}, expected ${spec.scene}`
		);
	}
	const answer = SCENE_ANSWER[round.scene];
	if (round.answer !== answer) {
		throw new Error(`Scene ${round.scene} answered ${round.answer}, expected ${answer}`);
	}
	if (
		round.options.length !== 2 ||
		!round.options.includes('ask') ||
		!round.options.includes('grab') ||
		!round.options.includes(answer)
	) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} has invalid options`);
	}
	const options = [...round.options];
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options,
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · options ${options.join('/')}`
	};
}

export const DEMO_BOARDS: AskGrabDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Throws if any demo board drifts from the real rules. Runs at module load. */
export function validateDemoBoards(boards: AskGrabDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (boards.map((board) => board.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1, 4, 7, 10');
	}
	if (!boards.some((board) => board.answer === 'ask') || !boards.some((b) => b.answer === 'grab')) {
		throw new Error('Demo boards must cover both ask and grab answers');
	}
	if (new Set(boards.map((board) => board.scene)).size !== boards.length) {
		throw new Error('Demo boards must use four distinct scenes');
	}
	boards.forEach((board, index) => {
		const spec = DEMO_SPECS[index];
		if (!spec || board.id !== spec.id || board.level !== spec.level) {
			throw new Error(`Demo board ${index + 1} does not match its mirror level`);
		}
		const fresh = demoBoard(spec);
		if (
			board.scene !== fresh.scene ||
			board.answer !== fresh.answer ||
			board.options.join() !== fresh.options.join() ||
			board.label !== fresh.label
		) {
			throw new Error(`Demo board ${board.id} drifted from pickRounds rules`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Demo board ${board.id} answer disagrees with SCENE_ANSWER`);
		}
		if (!board.options.includes(board.answer) || board.options.length !== 2) {
			throw new Error(`Demo board ${board.id} options must include its answer`);
		}
	});
}

validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: AskGrabScene): string {
	return `batch.ask-grab.${scene}`;
}
