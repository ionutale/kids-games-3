/**
 * THROWAWAY PROTOTYPE — Living or not redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * LIVING_NONLIVING_LEVELS + seeded pickRounds + SCENE_ANSWER:
 *   A Sorting baskets (sb-) — sunny meadow picnic, two woven baskets.
 *   B Life detector (ld-) — Lumi's lab scanner, gauge needle and two light-up pads.
 *   C Garden gates (gp-) — sunny garden fork with two paths to leafy/stone gates.
 * Reuses only the shared BatchSceneArt (game="living-nonliving", six existing
 * scenes), BunnyFace (face.happy), FruitArt (apple + watermelon) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	LIVING_NONLIVING_LEVELS,
	LIVING_NONLIVING_ROUNDS,
	SCENE_ANSWER,
	getLivingNonlivingLevel,
	pickRounds,
	type LivingId,
	type LivingNonlivingLevelConfig,
	type LivingNonlivingRound,
	type LivingScene
} from './living-nonliving.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypePrefix = 'sb' | 'ld' | 'gp';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: PrototypePrefix;
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
	doneNote: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sb',
		label: 'Sorting baskets',
		tagline: 'Tap the basket where the picture belongs',
		subtitle:
			'A sunny meadow picnic table with two woven baskets — leafy green for living, pebbly brown for not living. Tap the basket where the picture belongs.',
		helperIdle: 'Tap the basket where the picture belongs.',
		helperWrong: 'Not that basket — is the picture living or not living?',
		doneNote: 'All four pictures landed in the right basket.'
	},
	{
		key: 'B',
		prefix: 'ld',
		label: 'Life detector',
		tagline: 'Tap the pad on the life-o-meter that matches the picture',
		subtitle:
			"Lumi's little lab: the picture glows inside a round scanner window above a wooden console with a swinging gauge needle and two big light-up pads. Tap the pad that matches the picture.",
		helperIdle: 'Tap Living or Not living on the life-o-meter.',
		helperWrong: 'Not quite — is the picture living or not living?',
		doneNote: 'The life detector matched all four pictures.'
	},
	{
		key: 'C',
		prefix: 'gp',
		label: 'Garden gates',
		tagline: 'Tap the garden gate at the end of the right path',
		subtitle:
			'A sunny garden fork with two paths leading to an arched leafy gate for living things and a low rocky gate for not living things. Tap the gate where the picture belongs.',
		helperIdle: 'Tap the gate where the picture belongs.',
		helperWrong: 'Wrong gate — look at the picture and try again!',
		doneNote: 'Every picture took the right garden path.'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = LIVING_NONLIVING_ROUNDS;

/** The six existing BatchSceneArt scenes for living-nonliving (no new art). */
export const DEMO_SCENES: LivingScene[] = ['cat', 'tree', 'fish', 'rock', 'ball', 'car'];

/** Shared fruit.* stickers reused on the win card and in the shared-art tray. */
export const WIN_FRUITS: FruitId[] = ['apple', 'watermelon'];

export interface LivingDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: LivingScene;
	answer: LivingId;
	options: LivingId[];
	answerIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}

/**
 * One board per mirror level (1, 4, 7, 10), each a real seeded pickRounds deal.
 * Seed/round choices keep both answers and both option orders represented:
 *   1: level 1  → cat  · living    · [nonliving, living] → #2
 *   2: level 4  → rock · nonliving · [living, nonliving] → #2
 *   3: level 7  → fish · living    · [living, nonliving] → #1
 *   4: level 10 → car  · nonliving · [nonliving, living] → #1
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0 },
	{ id: 2, level: 4, seed: 7, roundIndex: 0 },
	{ id: 3, level: 7, seed: 5, roundIndex: 0 },
	{ id: 4, level: 10, seed: 3, roundIndex: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG (mulberry32) so the demo boards replay identically. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sameOptions(a: LivingId[], b: LivingId[]): boolean {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}

function demoBoard(spec: DemoSpec): LivingDemoBoard {
	const config: LivingNonlivingLevelConfig | undefined = getLivingNonlivingLevel(spec.level);
	if (!config) throw new Error(`Missing LIVING_NONLIVING_LEVELS entry for level ${spec.level}`);
	const rounds: LivingNonlivingRound[] = pickRounds(config, seeded(spec.seed));
	if (
		!Number.isInteger(spec.roundIndex) ||
		spec.roundIndex < 0 ||
		spec.roundIndex >= rounds.length
	) {
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	}
	const round = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${spec.level} seed ${spec.seed} dealt no round ${spec.roundIndex}`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${round.scene}`);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(`Scene ${round.scene} must answer ${SCENE_ANSWER[round.scene]}`);
	}
	if (
		round.options.length !== 2 ||
		new Set(round.options).size !== 2 ||
		!round.options.includes('living') ||
		!round.options.includes('nonliving')
	) {
		throw new Error(
			`Level ${spec.level} round ${spec.roundIndex} options must be living + nonliving`
		);
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0)
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} misses its answer`);
	const options: LivingId[] = [...round.options];
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options,
		answerIndex,
		label: boardLabel({
			level: config.level,
			scene: round.scene,
			answer: round.answer,
			options,
			answerIndex
		})
	};
}

/** Throws unless the demo boards mirror the rules and stay varied. */
export function validateDemoBoards(boards: LivingDemoBoard[]): void {
	const expectedIds = [1, 2, 3, 4];
	const expectedLevels = [1, 4, 7, 10];
	if (boards.length !== TOTAL_DEMO_BOARDS || boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (
		boards.some(
			(board, index) => board.id !== expectedIds[index] || board.level !== expectedLevels[index]
		)
	) {
		throw new Error('Demo boards must mirror levels 1, 4, 7 and 10 in order');
	}
	for (const board of boards) {
		const config = LIVING_NONLIVING_LEVELS.find((entry) => entry.level === board.level);
		if (!config) throw new Error(`Missing LIVING_NONLIVING_LEVELS entry for level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Level ${board.level} does not allow scene ${board.scene}`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(
				`Demo board ${board.id}: ${board.scene} is ${SCENE_ANSWER[board.scene]}, not ${board.answer}`
			);
		}
		if (
			board.options.length !== 2 ||
			new Set(board.options).size !== 2 ||
			!board.options.includes('living') ||
			!board.options.includes('nonliving')
		) {
			throw new Error(`Demo board ${board.id}: options must be one living + one nonliving`);
		}
		if (board.answerIndex !== board.options.indexOf(board.answer) || board.answerIndex < 0) {
			throw new Error(
				`Demo board ${board.id}: answerIndex must point at the answer inside options`
			);
		}
		const spec = DEMO_SPECS.find((entry) => entry.id === board.id);
		if (!spec) throw new Error(`Missing DEMO_SPECS entry for board ${board.id}`);
		if (
			spec.level !== board.level ||
			spec.seed !== board.seed ||
			spec.roundIndex !== board.roundIndex
		) {
			throw new Error(`Demo board ${board.id}: spec (level/seed/round) does not match`);
		}
		const rounds = pickRounds(config, seeded(spec.seed));
		const round = rounds[spec.roundIndex];
		if (!round)
			throw new Error(`Demo board ${board.id}: pickRounds produced no round ${spec.roundIndex}`);
		if (round.scene !== board.scene || round.answer !== board.answer) {
			throw new Error(
				`Demo board ${board.id}: pickRounds seed ${spec.seed} round ${spec.roundIndex} is ${round.scene}/${round.answer}, not ${board.scene}/${board.answer}`
			);
		}
		if (!sameOptions(round.options, board.options)) {
			throw new Error(`Demo board ${board.id}: pickRounds option order does not match`);
		}
		if (board.label !== boardLabel(board)) {
			throw new Error(`Demo board ${board.id}: label does not match its fields`);
		}
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!(answers.has('living') && answers.has('nonliving'))) {
		throw new Error('Demo boards must cover both living and nonliving answers');
	}
	const orders = new Set(boards.map((board) => board.options.join(',')));
	if (!(orders.has('living,nonliving') && orders.has('nonliving,living'))) {
		throw new Error('Demo boards must cover both option orders');
	}
	const scenes = new Set(boards.map((board) => board.scene));
	if (scenes.size < 3) throw new Error('Demo boards must show at least three different scenes');
}

const demoBoards: LivingDemoBoard[] = DEMO_SPECS.map(demoBoard);
validateDemoBoards(demoBoards);

export const DEMO_BOARDS: LivingDemoBoard[] = demoBoards;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function boardLabel(
	board: Pick<LivingDemoBoard, 'level' | 'scene' | 'answer' | 'options' | 'answerIndex'>
): string {
	return `Level ${board.level} · ${board.scene} · ${board.answer} · options [${board.options.join(', ')}] → #${board.answerIndex + 1}`;
}

export function boardSummary(board: LivingDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.scene} → ${board.answer} / options [${board.options.join(', ')}] → #${board.answerIndex + 1}`;
}

export function kickerLabel(board: Pick<LivingDemoBoard, 'level' | 'scene'>): string {
	return `Level ${board.level} · ${board.scene}`;
}

export function pictureSummary(board: Pick<LivingDemoBoard, 'scene' | 'answer'>): string {
	return `${board.scene} → ${board.answer}`;
}

export function optionPosition(board: Pick<LivingDemoBoard, 'options'>, value: LivingId): number {
	return board.options.indexOf(value);
}

export function choiceSummary(pickedLabel: string, correct: boolean, answerLabel: string): string {
	return correct ? `Picked ${pickedLabel} ✓` : `Picked ${pickedLabel} · not ${answerLabel}`;
}

export function sceneArtKey(scene: LivingScene): string {
	return `batch.living-nonliving.${scene}`;
}
