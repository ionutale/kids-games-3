/**
 * THROWAWAY PROTOTYPE — Push or pull redesign, round 2 (doorway iterations).
 *
 * Round 1 picked "A Doorway signs". Round 2 keeps the magic doorway, greeter
 * Bunny and two wooden Push / Pull signs, and iterates three distinct
 * interaction + sticker/UI takes over the same four demo boards, which mirror
 * the level ladder (levels 1, 4, 7 and 10) and are validated against
 * PUSH_PULL_LEVELS + seeded pickRounds + SCENE_ANSWER + PUSH_PULL_ROUNDS:
 *   A Sunny porch doorway (dr-) — morning porch, drag a wooden sign plate onto
 *     the magic doorway or tap it.
 *   B Sunset lantern doorway (lt-) — dusk porch with paper lanterns, slide the
 *     big brass door bolt left/right or tap a side.
 *   C Moonlit step doorway (mn-) — night porch with string lights, press and
 *     slide between two glowing step pads or tap one.
 * Reuses only shared BatchSceneArt (game="push-pull" scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	MAX_PUSH_PULL_LEVEL,
	PUSH_PULL_ROUNDS,
	SCENE_ANSWER,
	getPushPullLevel,
	pickRounds,
	type PushPullId,
	type PushPullLevelConfig,
	type PushPullRound,
	type PushPullScene
} from './push-pull.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'dr' | 'lt' | 'mn';
	label: string;
	short: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
	dragHint: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'dr',
		label: 'Sunny porch doorway',
		short: 'Sunny porch',
		tagline: 'Drag a sign plate onto the doorway — or tap it',
		subtitle:
			'A bright morning porch with an awning, flower boxes and a magic doorway. Drag a wooden Push / Pull plate onto the doorway — or tap it — to match the motion.',
		helperIdle: 'Tap a sign plate — or drag it onto the magic doorway.',
		helperWrong: 'Not that one — does it move away or closer? Try again!',
		dragHint: 'Drag a plate onto the doorway, or just tap it.'
	},
	{
		key: 'B',
		prefix: 'lt',
		label: 'Sunset lantern doorway',
		short: 'Sunset lantern',
		tagline: 'Slide the big brass door bolt — or tap a side',
		subtitle:
			'A glowing sunset porch hung with paper lanterns, fireflies and an arched magic doorway. Slide the brass door bolt left or right — or tap a side — to choose Push or Pull.',
		helperIdle: 'Slide the brass bolt — or tap Push / Pull.',
		helperWrong: 'Not that one — slide the bolt the other way and try again!',
		dragHint: 'Drag the brass knob left or right, or tap a side.'
	},
	{
		key: 'C',
		prefix: 'mn',
		label: 'Moonlit step doorway',
		short: 'Moonlit step',
		tagline: 'Press and slide between the glowing step pads — or tap',
		subtitle:
			'A cozy moonlit porch with string lights, stars and a magic doorway. Tap a glowing step pad — or press and slide to the other — to choose Push or Pull.',
		helperIdle: 'Tap a glowing step pad — or press and slide to the other.',
		helperWrong: 'Not that one — away is Push, closer is Pull. Try again!',
		dragHint: 'Press and slide across the pads, or just tap one.'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow badge on the doorway plates, bolt ends and step pads. */
export const SIGN_GLYPH: Record<PushPullId, string> = {
	push: '→',
	pull: '←'
};

/** The six existing BatchSceneArt scenes reused in the shared art tray. */
export const SHARED_SCENES: PushPullScene[] = [
	'push-door',
	'push-swing',
	'push-cart',
	'pull-door',
	'pull-wagon',
	'pull-rope'
];

export const TOTAL_HONEY_PIPS = PUSH_PULL_ROUNDS;

export interface PushPullDemoBoard {
	id: number;
	level: number;
	seed: number;
	pick: number;
	scene: PushPullScene;
	answer: PushPullId;
	options: PushPullId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	pick: number;
}

/** One board per mirror level (1, 4, 7, 10), each the first seeded pickRounds round. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 8, pick: 0 },
	{ id: 2, level: 4, seed: 3, pick: 0 },
	{ id: 3, level: 7, seed: 50, pick: 0 },
	{ id: 4, level: 10, seed: 3, pick: 0 }
];

/** Deterministic mulberry32 PRNG so the demo boards replay the same rounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: DemoSpec): PushPullDemoBoard {
	const config: PushPullLevelConfig | undefined = getPushPullLevel(spec.level);
	if (!config) throw new Error(`Missing PUSH_PULL_LEVELS entry for level ${spec.level}`);
	const rounds: PushPullRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== PUSH_PULL_ROUNDS) {
		throw new Error(
			`Level ${spec.level}: pickRounds dealt ${rounds.length} rounds, expected ${PUSH_PULL_ROUNDS}`
		);
	}
	for (const round of rounds) {
		if (!config.scenes.includes(round.scene)) {
			throw new Error(
				`Level ${spec.level}: scene ${round.scene} is not allowed by PUSH_PULL_LEVELS`
			);
		}
		if (round.answer !== SCENE_ANSWER[round.scene]) {
			throw new Error(`Scene ${round.scene}: answer ${round.answer} disagrees with SCENE_ANSWER`);
		}
		if (
			round.options.length !== 2 ||
			round.options[0] === round.options[1] ||
			!round.options.includes('push') ||
			!round.options.includes('pull')
		) {
			throw new Error(`Scene ${round.scene}: options must be a shuffled push/pull pair`);
		}
	}
	const chosen = rounds[spec.pick];
	if (!chosen) throw new Error(`Level ${spec.level}: no picked round at index ${spec.pick}`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		pick: spec.pick,
		scene: chosen.scene,
		answer: chosen.answer,
		options: [...chosen.options],
		label: `Level ${config.level} · ${chosen.scene} → ${chosen.answer} · options ${chosen.options.join('/')} · seed ${spec.seed} #${spec.pick + 1}`
	};
}

export const DEMO_BOARDS: PushPullDemoBoard[] = DEMO_SPECS.map(demoBoard);

export function validateDemoBoards(boards: PushPullDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${DEMO_SPECS.length} demo boards, got ${boards.length}`);
	}
	if (boards.map((board) => board.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo boards must be numbered 1,2,3,4');
	}
	if (boards.map((board) => board.level).join(',') !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1,4,7,10');
	}
	if (boards[boards.length - 1]?.level !== MAX_PUSH_PULL_LEVEL) {
		throw new Error(`Last demo board must be MAX_PUSH_PULL_LEVEL (${MAX_PUSH_PULL_LEVEL})`);
	}
	for (const board of boards) {
		const config = getPushPullLevel(board.level);
		if (!config) throw new Error(`Missing PUSH_PULL_LEVELS entry for level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`Board ${board.id}: scene ${board.scene} is not allowed at level ${board.level}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id}: answer ${board.answer} disagrees with SCENE_ANSWER`);
		}
		if (
			board.options.length !== 2 ||
			board.options[0] === board.options[1] ||
			!board.options.includes('push') ||
			!board.options.includes('pull') ||
			!board.options.includes(board.answer)
		) {
			throw new Error(`Board ${board.id}: options must be a push/pull pair containing the answer`);
		}
		const replay = pickRounds(config, seeded(board.seed))[board.pick];
		if (
			!replay ||
			replay.scene !== board.scene ||
			replay.answer !== board.answer ||
			replay.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id}: seeded pickRounds replay disagrees with the board`);
		}
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('push') || !answers.has('pull')) {
		throw new Error('Demo boards must cover both push and pull answers');
	}
	if (boards.filter((board) => board.answer === 'push').length !== 2) {
		throw new Error('Demo boards must cover push and pull evenly (2 each)');
	}
	const orders = new Set(boards.map((board) => board.options.join(',')));
	if (orders.size < 2) {
		throw new Error('Demo boards must vary the option order');
	}
	if (new Set(boards.map((board) => board.scene)).size !== boards.length) {
		throw new Error('Demo boards must show four different scenes');
	}
}

validateDemoBoards(DEMO_BOARDS);

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
