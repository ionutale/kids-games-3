/**
 * THROWAWAY PROTOTYPE — Hot or cold redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * HOT_COLD_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Hearth & freezer doors (hf-) — split kitchen, oven door vs freezer door.
 *   B Thermometer weather station (ws-) — open sky, two caps over a thermometer.
 *   C Split weather valley (sv-) — sunny meadow half vs snowy slope half.
 * Reuses only the shared HotColdArt, BunnyFace (face.happy), FruitArt (apple +
 * watermelon win card) and Confetti. No new art keys or messages. Never merged.
 */
import {
	HOT_COLD_LEVELS,
	HOT_COLD_ROUNDS,
	MAX_HOT_COLD_LEVEL,
	SCENE_ANSWER,
	getHotColdLevel,
	pickRounds,
	type HotColdId,
	type HotColdLevelConfig,
	type HotColdRound,
	type HotColdScene
} from './hot-cold.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'hf' | 'ws' | 'sv';
	label: string;
	tagline: string;
	subtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'hf',
		label: 'Hearth & freezer doors',
		tagline: 'Tap the hot oven door or the icy freezer door to send the scene through',
		subtitle:
			'A split kitchen: a brick oven on the warm side, a frosty freezer on the cold side, and the scene card waiting on the counter between them. Tap the door that matches hot or cold.'
	},
	{
		key: 'B',
		prefix: 'ws',
		label: 'Thermometer weather station',
		tagline: 'Tap the hot or cold end of the giant thermometer to answer',
		subtitle:
			'A weather station under an open sky: the scene card hangs in a porthole above a giant thermometer. Tap the warm cap or the icy bulb and watch the mercury climb or drop.'
	},
	{
		key: 'C',
		prefix: 'sv',
		label: 'Split weather valley',
		tagline: 'Tap the sunny meadow or the snowy slope where the scene belongs',
		subtitle:
			'One wide valley split down the middle: a sunny meadow on one side, snowy slopes on the other, and the scene card on a signpost between them. Tap the side where the scene belongs.'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: HotColdScene[] = ['sun', 'soup', 'fire', 'snow', 'ice', 'fridge'];
export const HOT_COLD_IDS: HotColdId[] = ['hot', 'cold'];
export const MIRROR_LEVELS = [1, 4, 7, 10] as const;
export const TOTAL_DEMO_BOARDS = MIRROR_LEVELS.length;
export const TOTAL_HONEY_PIPS = HOT_COLD_ROUNDS;

export interface HotColdDemoSpec {
	id: number;
	level: number;
	seed: number;
	round: number;
}

/** One board per mirror level (1, 4, 7, 10), each a seeded pickRounds deal. */
export const DEMO_SPECS: HotColdDemoSpec[] = [
	{ id: 1, level: 1, seed: 1, round: 0 },
	{ id: 2, level: 4, seed: 2, round: 0 },
	{ id: 3, level: 7, seed: 3, round: 1 },
	{ id: 4, level: 10, seed: 1, round: 2 }
];

export interface HotColdDemoBoard extends HotColdRound {
	id: number;
	level: number;
	seed: number;
	round: number;
	label: string;
}

/** Expected seeded outcome per demo board; validation throws on any mismatch. */
export const DEMO_EXPECTED: Record<
	number,
	{ scene: HotColdScene; answer: HotColdId; options: HotColdId[] }
> = {
	1: { scene: 'sun', answer: 'hot', options: ['cold', 'hot'] },
	2: { scene: 'soup', answer: 'hot', options: ['hot', 'cold'] },
	3: { scene: 'snow', answer: 'cold', options: ['cold', 'hot'] },
	4: { scene: 'fridge', answer: 'cold', options: ['hot', 'cold'] }
};

/** Deterministic mulberry32 PRNG so pickRounds deals repeatable demo boards. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildBoard(spec: HotColdDemoSpec): HotColdDemoBoard {
	const config: HotColdLevelConfig | undefined = getHotColdLevel(spec.level);
	if (!config) throw new Error(`Missing HOT_COLD_LEVELS entry for level ${spec.level}`);
	if (!HOT_COLD_LEVELS.some((entry) => entry.level === spec.level)) {
		throw new Error(`Level ${spec.level} is not part of HOT_COLD_LEVELS`);
	}
	if (!Number.isInteger(spec.round) || spec.round < 0 || spec.round >= HOT_COLD_ROUNDS) {
		throw new Error(
			`Demo board ${spec.id} asks for round ${spec.round}, outside 0..${HOT_COLD_ROUNDS - 1}`
		);
	}
	const deals = pickRounds(config, seeded(spec.seed));
	if (deals.length !== HOT_COLD_ROUNDS) {
		throw new Error(`pickRounds dealt ${deals.length} rounds for level ${spec.level}`);
	}
	const deal = deals[spec.round];
	if (!deal) throw new Error(`Missing dealt round ${spec.round} for demo board ${spec.id}`);
	if (!config.scenes.includes(deal.scene)) {
		throw new Error(`Level ${spec.level} cannot deal scene ${deal.scene}`);
	}
	if (deal.answer !== SCENE_ANSWER[deal.scene]) {
		throw new Error(`Scene ${deal.scene} answer ${deal.answer} disagrees with SCENE_ANSWER`);
	}
	if (
		deal.options.length !== HOT_COLD_IDS.length ||
		!HOT_COLD_IDS.every((id) => deal.options.includes(id))
	) {
		throw new Error(`Demo board ${spec.id} options must hold hot and cold`);
	}
	const expected = DEMO_EXPECTED[spec.id];
	if (
		!expected ||
		expected.scene !== deal.scene ||
		expected.answer !== deal.answer ||
		expected.options.join() !== deal.options.join()
	) {
		throw new Error(
			`Demo board ${spec.id} seeded deal ${deal.scene}/${deal.answer}/[${deal.options.join()}] does not match expectation`
		);
	}
	return {
		id: spec.id,
		level: spec.level,
		seed: spec.seed,
		round: spec.round,
		scene: deal.scene,
		answer: deal.answer,
		options: [...deal.options],
		label: `Level ${spec.level} · ${deal.scene} → ${deal.answer} · [${deal.options.join(' / ')}]`
	};
}

export const DEMO_BOARDS: HotColdDemoBoard[] = DEMO_SPECS.map(buildBoard);

function validateDemoSet(boards: HotColdDemoBoard[]): void {
	if (MAX_HOT_COLD_LEVEL !== 10)
		throw new Error(`MAX_HOT_COLD_LEVEL must be 10, got ${MAX_HOT_COLD_LEVEL}`);
	if (HOT_COLD_ROUNDS !== 3) throw new Error(`HOT_COLD_ROUNDS must be 3, got ${HOT_COLD_ROUNDS}`);
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (new Set(boards.map((b) => b.id)).size !== TOTAL_DEMO_BOARDS) {
		throw new Error('Demo board ids must be unique');
	}
	if (boards.map((b) => b.level).join() !== MIRROR_LEVELS.join()) {
		throw new Error(`Demo boards must mirror levels ${MIRROR_LEVELS.join(', ')}`);
	}
	if (new Set(boards.map((b) => b.scene)).size < 3) {
		throw new Error('Demo boards must show at least three different scenes');
	}
	if (!boards.some((b) => b.answer === 'hot') || !boards.some((b) => b.answer === 'cold')) {
		throw new Error('Demo boards must cover both hot and cold answers');
	}
	if (!boards.some((b) => b.options[0] === 'hot') || !boards.some((b) => b.options[0] === 'cold')) {
		throw new Error('Demo boards must cover both option orders');
	}
	for (const board of boards) {
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Demo board ${board.id} answer disagrees with SCENE_ANSWER`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Demo board ${board.id} options miss its answer`);
		}
	}
}

validateDemoSet(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
