/**
 * THROWAWAY PROTOTYPE — Hard or soft redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived + validated
 * against HARD_SOFT_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Test mat (tm-) — framed object on a striped test mat, two chunky word pads.
 *   B Sorting baskets (sb-) — garden stall with a stone crate and a plush basket.
 *   C Feel-o-meter lever (fm-) — workshop pedestal, two-ended lever + Check button.
 * Reuses only the shared BatchSceneArt (game="hard-soft"), BunnyFace (face.happy),
 * Confetti and FruitArt (fruit.apple + fruit.watermelon). No new art keys or
 * messages. Never merged.
 */
import {
	HARD_SOFT_LEVELS,
	HARD_SOFT_ROUNDS,
	MAX_HARD_SOFT_LEVEL,
	SCENE_ANSWER,
	getHardSoftLevel,
	pickRounds,
	type HardSoftId,
	type HardSoftLevelConfig,
	type HardSoftRound,
	type HardSoftScene
} from './hard-soft.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tm' | 'sb' | 'fm';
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
		prefix: 'tm',
		label: 'Test mat',
		tagline: 'Tap the Hard or Soft pad under the object on the test mat',
		subtitle:
			'A sunny testing table with Bunny as lab helper: the object sits in a framed card on a striped test mat and two chunky word pads below ask Hard or Soft. Tap the pad that matches how the object feels.',
		doneTitle: 'Test mat complete!',
		doneSubtitle: 'Every object tested right.',
		helperIdle: 'Look at the object, then tap Hard or Soft on the test mat.',
		helperWrong: 'Not that one — look at the object and try the other pad!'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Sorting baskets',
		tagline: 'Tap the stone crate or the plush basket to sort the object',
		subtitle:
			'A sunny garden stall with bunting and two big sorting baskets: a stone crate for Hard and a plush basket for Soft. Tap the basket where the object belongs and watch it drop in.',
		doneTitle: 'Baskets sorted!',
		doneSubtitle: 'Every object is in the right basket.',
		helperIdle: 'Tap the Hard crate or the Soft basket to sort the object.',
		helperWrong: 'Not that basket — look at the object and sort it again!'
	},
	{
		key: 'C',
		prefix: 'fm',
		label: 'Feel-o-meter lever',
		tagline: 'Tilt the lever to Hard or Soft, then press Check',
		subtitle:
			'A cozy workshop with a two-ended Feel-o-meter lever: tap an end to tilt the lever to Hard or Soft, then press the big Check button to test the object on the pedestal.',
		doneTitle: 'Feel-o-meter complete!',
		doneSubtitle: 'Every object measured right.',
		helperIdle: 'Tilt the lever to Hard or Soft, then press Check.',
		helperWrong: 'Not quite — move the lever and press Check again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Every shared hard-soft scene, in the same order as SCENE_ANSWER. */
export const DEMO_SCENES: HardSoftScene[] = Object.keys(SCENE_ANSWER) as HardSoftScene[];

export const SCENE_LABEL: Record<HardSoftScene, string> = {
	rock: 'Rock',
	block: 'Block',
	key: 'Key',
	pillow: 'Pillow',
	teddy: 'Teddy',
	cotton: 'Cotton'
};

export const TOTAL_HONEY_PIPS = HARD_SOFT_ROUNDS;

export interface HardSoftDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: HardSoftScene;
	answer: HardSoftId;
	options: HardSoftId[];
	answerIndex: number;
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each one real seeded pickRounds deal. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; roundIndex: number }> = [
	{ id: 1, level: 1, seed: 5, roundIndex: 0 },
	{ id: 2, level: 4, seed: 6, roundIndex: 0 },
	{ id: 3, level: 7, seed: 2, roundIndex: 1 },
	{ id: 4, level: 10, seed: 1, roundIndex: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG (mulberry32) so demo boards are reproducible. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}): HardSoftDemoBoard {
	if (spec.level < 1 || spec.level > MAX_HARD_SOFT_LEVEL) {
		throw new Error(
			`Demo board ${spec.id}: level ${spec.level} is outside 1..${MAX_HARD_SOFT_LEVEL}`
		);
	}
	const config: HardSoftLevelConfig | undefined = getHardSoftLevel(spec.level);
	if (!config) throw new Error(`Missing HARD_SOFT_LEVELS entry for level ${spec.level}`);
	if (!HARD_SOFT_LEVELS.includes(config)) {
		throw new Error(`Level ${spec.level} is not the HARD_SOFT_LEVELS entry`);
	}
	const rounds: HardSoftRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== HARD_SOFT_ROUNDS) {
		throw new Error(
			`Level ${spec.level}: pickRounds dealt ${rounds.length} rounds, expected ${HARD_SOFT_ROUNDS}`
		);
	}
	const round = rounds[spec.roundIndex];
	if (!round) {
		throw new Error(`Demo board ${spec.id}: seed ${spec.seed} has no round #${spec.roundIndex}`);
	}
	if (!config.scenes.includes(round.scene)) {
		throw new Error(
			`Demo board ${spec.id}: scene ${round.scene} is not allowed at level ${config.level}`
		);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(
			`Demo board ${spec.id}: answer ${round.answer} does not match SCENE_ANSWER[${round.scene}]`
		);
	}
	if (
		round.options.length !== 2 ||
		!round.options.includes('hard') ||
		!round.options.includes('soft')
	) {
		throw new Error(`Demo board ${spec.id}: options must be one hard and one soft`);
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0) {
		throw new Error(`Demo board ${spec.id}: answer ${round.answer} is missing from options`);
	}
	const options: HardSoftId[] = [...round.options];
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options,
		answerIndex,
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · [${options.join(', ')}] → #${answerIndex + 1}`
	};
}

/** Validates the four demo boards against the real rules and coverage goals. */
export function validateDemoBoards(boards: HardSoftDemoBoard[]): HardSoftDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== '1,4,7,10') {
		throw new Error(`Demo boards must mirror levels 1,4,7,10 — got ${levels}`);
	}
	const ids = boards.map((board) => board.id).join(',');
	if (ids !== '1,2,3,4') {
		throw new Error(`Demo board ids must be 1,2,3,4 — got ${ids}`);
	}
	for (const board of boards) {
		const config = getHardSoftLevel(board.level);
		if (!config) throw new Error(`Demo board ${board.id}: missing level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`Demo board ${board.id}: scene ${board.scene} not allowed at level ${board.level}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Demo board ${board.id}: answer does not match SCENE_ANSWER`);
		}
		if (
			board.options.length !== 2 ||
			!board.options.includes('hard') ||
			!board.options.includes('soft') ||
			board.options[board.answerIndex] !== board.answer
		) {
			throw new Error(`Demo board ${board.id}: options/answerIndex mismatch`);
		}
		if (
			board.label.includes(board.scene) === false ||
			board.label.includes(board.answer) === false
		) {
			throw new Error(`Demo board ${board.id}: label is missing scene or answer`);
		}
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('hard') || !answers.has('soft')) {
		throw new Error('Demo boards must cover both hard and soft answers');
	}
	const orders = new Set(boards.map((board) => board.options.join(',')));
	if (!orders.has('hard,soft') || !orders.has('soft,hard')) {
		throw new Error('Demo boards must cover both option orders (hard,soft and soft,hard)');
	}
	const indices = new Set(boards.map((board) => board.answerIndex));
	if (!indices.has(0) || !indices.has(1)) {
		throw new Error('Demo boards must put the answer on both sides (index 0 and index 1)');
	}
	if (new Set(boards.map((board) => board.scene)).size !== boards.length) {
		throw new Error('Demo boards must use four different scenes');
	}
	return boards;
}

export const DEMO_BOARDS: HardSoftDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: HardSoftScene): string {
	return `batch.hard-soft.${scene}`;
}
