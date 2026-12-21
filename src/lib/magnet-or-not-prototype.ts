/**
 * THROWAWAY PROTOTYPE — Magnet or not redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * MAGNET_OR_NOT_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Magnet lab (ml-) — sunny lab bench, object on a glass dish under a horseshoe magnet.
 *   B Sorting bins (sb-) — cosy garden shed, object between two wooden sorting bins.
 *   C Magnet crane (mc-) — building site, crane magnet hook above a crate, two levers.
 * Reuses only the shared BatchSceneArt (game="magnet-or-not"), BunnyFace (face.happy),
 * FruitArt (apple + watermelon win card) and Confetti. No new art keys or messages.
 * Never merged.
 */
import {
	MAGNET_OR_NOT_LEVELS,
	MAGNET_OR_NOT_ROUNDS,
	MAX_MAGNET_OR_NOT_LEVEL,
	SCENE_ANSWER,
	getMagnetOrNotLevel,
	pickRounds,
	type MagnetId,
	type MagnetOrNotLevelConfig,
	type MagnetOrNotRound,
	type MagnetScene
} from './magnet-or-not.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'ml' | 'sb' | 'mc';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'ml',
		label: 'Magnet lab',
		tagline: 'Tap Magnet or Not magnet on the lab bench to test the object',
		subtitle:
			'A sunny science lab with a pegboard, jars, test tubes, a big horseshoe magnet on a stand and Bunny as lab assistant. The object rests on a glass dish — tap the workbench answer pad to say whether a magnet pulls it.',
		helperIdle: 'Will a magnet pull it? Tap Magnet or Not magnet on the lab bench.',
		helperWrong: 'Not that one — think about what a magnet pulls, then try again!'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Sorting bins',
		tagline: 'Sort the object into the Magnet bin or the Not magnet bin',
		subtitle:
			'A cosy garden shed with a round window, shelves of pots, hanging herbs and Bunny as sorter. The object sits on the wooden table between two big sorting bins — tap the bin where it belongs.',
		helperIdle: 'Sort the object into the Magnet bin or the Not magnet bin.',
		helperWrong: 'Not that bin — check what a magnet pulls and try again!'
	},
	{
		key: 'C',
		prefix: 'mc',
		label: 'Magnet crane',
		tagline: 'Pull the Magnet lever to lift or Not magnet to leave the crate',
		subtitle:
			'A bright building site with a tall crane, cable and big magnet hook above a wooden crate holding the object, Bunny as crane operator. Pull the Magnet lever if a magnet would lift the crate, or Not magnet if it stays put.',
		helperIdle: 'Pull the Magnet lever if a magnet would lift it, or Not magnet if not.',
		helperWrong: 'Not that lever — think about what a magnet lifts, then try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** English chrome labels for the prototype state panel (player copy stays localized). */
export const OPTION_SUMMARY: Record<MagnetId, string> = {
	magnet: 'Magnet',
	not: 'Not magnet'
};

/** All six shared magnet-or-not scenes, in rules order. */
export const DEMO_SCENES: MagnetScene[] = ['paperclip', 'key', 'nail', 'wood', 'plastic', 'paper'];

export const TOTAL_HONEY_PIPS = MAGNET_OR_NOT_ROUNDS;

export interface MagnetOrNotDemoBoard {
	id: number;
	level: number;
	scene: MagnetScene;
	answer: MagnetId;
	options: MagnetId[];
	seed: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	scene: MagnetScene;
	seed: number;
}

/** One board per mirror level (1, 4, 7, 10), covering both answers and both option orders. */
export const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, scene: 'paperclip', seed: 1 },
	{ id: 2, level: 4, scene: 'plastic', seed: 2 },
	{ id: 3, level: 7, scene: 'wood', seed: 3 },
	{ id: 4, level: 10, scene: 'nail', seed: 4 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG so the demo boards deal the same options every run. */
export function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function deriveDemoBoard(spec: DemoSpec): MagnetOrNotDemoBoard {
	const config: MagnetOrNotLevelConfig | undefined = getMagnetOrNotLevel(spec.level);
	if (!config) throw new Error(`Missing MAGNET_OR_NOT_LEVELS entry for level ${spec.level}`);
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${spec.scene}`);
	}
	const answer = SCENE_ANSWER[spec.scene];
	if (answer !== 'magnet' && answer !== 'not') {
		throw new Error(`SCENE_ANSWER has no answer for scene ${spec.scene}`);
	}
	let picked: MagnetOrNotRound | undefined;
	let usedSeed = -1;
	for (let seed = spec.seed; seed < spec.seed + 64 && !picked; seed++) {
		const rounds = pickRounds(config, seededRandom(seed));
		if (rounds.length !== MAGNET_OR_NOT_ROUNDS) {
			throw new Error(`pickRounds dealt ${rounds.length} rounds for level ${spec.level}`);
		}
		for (const round of rounds) {
			if (!config.scenes.includes(round.scene)) {
				throw new Error(`Level ${spec.level} dealt unlisted scene ${round.scene}`);
			}
			if (round.answer !== SCENE_ANSWER[round.scene]) {
				throw new Error(`Level ${spec.level} answer mismatch for ${round.scene}`);
			}
			if (
				round.options.length !== 2 ||
				!round.options.includes(round.answer) ||
				round.options[0] === round.options[1]
			) {
				throw new Error(`Level ${spec.level} dealt invalid options for ${round.scene}`);
			}
		}
		const match = rounds.find((round) => round.scene === spec.scene);
		if (match) {
			picked = match;
			usedSeed = seed;
		}
	}
	if (!picked) {
		throw new Error(`No seeded pickRounds deal for level ${spec.level} scene ${spec.scene}`);
	}
	if (picked.answer !== answer) {
		throw new Error(`Seeded pickRounds answer ${picked.answer} disagrees with ${answer}`);
	}
	if (!picked.options.includes(answer)) {
		throw new Error(`Seeded pickRounds options for ${spec.scene} omit ${answer}`);
	}
	return {
		id: spec.id,
		level: config.level,
		scene: config.scenes.find((scene) => scene === spec.scene) ?? spec.scene,
		answer,
		options: [...picked.options],
		seed: usedSeed,
		label: `Level ${config.level} · ${spec.scene} · ${answer} · options ${picked.options.join(' / ')}`
	};
}

function validateDemoBoards(boards: MagnetOrNotDemoBoard[]): MagnetOrNotDemoBoard[] {
	if (MAX_MAGNET_OR_NOT_LEVEL !== 10) {
		throw new Error(`Expected MAX_MAGNET_OR_NOT_LEVEL 10 (got ${MAX_MAGNET_OR_NOT_LEVEL})`);
	}
	if (MAGNET_OR_NOT_LEVELS.length !== 10) {
		throw new Error(`Expected 10 MAGNET_OR_NOT_LEVELS (got ${MAGNET_OR_NOT_LEVELS.length})`);
	}
	if (boards.length !== TOTAL_DEMO_BOARDS || boards.length !== 4) {
		throw new Error(`Expected 4 demo boards (got ${boards.length})`);
	}
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== '1,4,7,10') {
		throw new Error(`Demo boards must mirror levels 1,4,7,10 (got ${levels})`);
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('magnet') || !answers.has('not')) {
		throw new Error('Demo boards must cover both magnet and not answers');
	}
	const scenes = new Set(boards.map((board) => board.scene));
	if (scenes.size !== boards.length) {
		throw new Error('Demo boards must use four different scenes');
	}
	for (const board of boards) {
		const config = getMagnetOrNotLevel(board.level);
		if (!config || !config.scenes.includes(board.scene)) {
			throw new Error(
				`Demo board ${board.id} scene ${board.scene} is not allowed at level ${board.level}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Demo board ${board.id} answer disagrees with SCENE_ANSWER`);
		}
		if (
			board.options.length !== 2 ||
			board.options[0] === board.options[1] ||
			!board.options.includes(board.answer)
		) {
			throw new Error(`Demo board ${board.id} has invalid options ${board.options.join(',')}`);
		}
	}
	const optionOrders = new Set(boards.map((board) => board.options.join('>')));
	if (optionOrders.size < 2) {
		throw new Error('Demo boards must vary the option order');
	}
	return boards;
}

export const DEMO_BOARDS: MagnetOrNotDemoBoard[] = validateDemoBoards(
	DEMO_SPECS.map(deriveDemoBoard)
);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function optionSummary(value: MagnetId): string {
	return OPTION_SUMMARY[value];
}
