/**
 * THROWAWAY PROTOTYPE — Heavy or light redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * WEIGHT_LEVELS + getWeightLevel + seeded pickRounds + correctSide:
 *   A Bunny's balance meadow (bm-) — tap the object beside a balance scale in a sunny meadow.
 *   B Seesaw park (sw-) — tap the seesaw seat that carries the object; the heavier side sinks.
 *   C Parcel sorting dock (pd-) — tap an object to pick it up, then tap the heavier/lighter crate.
 * Reuses only the shared WeightArt (10 objects), ScaleArt, BunnyFace (face.happy),
 * FruitArt (apple + watermelon on the win card) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	MAX_WEIGHT_LEVEL,
	WEIGHT_LEVELS,
	WEIGHT_RANK,
	WEIGHT_ROUNDS,
	correctSide,
	getWeightLevel,
	pickRounds,
	type WeightAsk,
	type WeightLevelConfig,
	type WeightObjectId,
	type WeightRound,
	type WeightSide
} from './heavy-light.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'bm' | 'sw' | 'pd';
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
		prefix: 'bm',
		label: "Bunny's balance meadow",
		tagline: 'Tap the heavier or lighter object beside the balance scale',
		subtitle:
			'A sunny meadow with a big balance scale, hills, flowers, butterflies and Bunny as helper. Tap the object that matches the question — the scale tips when you are right.',
		doneTitle: 'Balance meadow complete!',
		doneSubtitle: 'Every weight compared!',
		helperIdle: 'Tap the object that matches the question beside the balance scale.',
		helperWrong: 'Not that one — think which would tip the scale and try again!'
	},
	{
		key: 'B',
		prefix: 'sw',
		label: 'Seesaw park',
		tagline: 'Tap the seesaw seat that carries the heavier or lighter object',
		subtitle:
			'A sunny playground with a wooden seesaw on a log, a tree, a kite and Bunny as playmate. Tap the seesaw end with the object that matches the question — the heavier side sinks.',
		doneTitle: 'Seesaw park complete!',
		doneSubtitle: 'Every weight compared!',
		helperIdle: 'Tap the seesaw seat with the object that matches the question.',
		helperWrong: 'Not that end — think which side sinks and try again!'
	},
	{
		key: 'C',
		prefix: 'pd',
		label: 'Parcel sorting dock',
		tagline: 'Tap an object, then tap the heavier or lighter crate',
		subtitle:
			"Bunny's parcel dock with a wooden bench and two labeled crates. Tap an object on the bench to pick it up, then tap the crate that matches the question.",
		doneTitle: 'Parcel dock complete!',
		doneSubtitle: 'Every parcel sorted!',
		helperIdle: 'Tap an object on the bench, then tap the heavier or lighter crate.',
		helperWrong: 'Not that parcel — pick again and check which crate matches!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Every shared WeightArt object, in the same order as WeightObjectId. */
export const DEMO_OBJECTS: WeightObjectId[] = [
	'feather',
	'balloon',
	'leaf',
	'cotton',
	'apple',
	'book',
	'shoe',
	'rock',
	'brick',
	'weight'
];

export const TOTAL_HONEY_PIPS = WEIGHT_ROUNDS;

export interface WeightDemoBoard {
	id: number;
	level: number;
	seed: number;
	pick: number;
	left: WeightObjectId;
	right: WeightObjectId;
	ask: WeightAsk;
	/** Side that answers the level's ask (heavier for heavy, lighter for light). */
	answer: WeightSide;
	/** Side that is physically heavier (what the scale or seesaw tips toward). */
	heavySide: WeightSide;
	/** Rank gap between the two objects (>= the level's minGap). */
	gap: number;
	/** Short play-card label: level · ask · left vs right → answer. */
	label: string;
	/** Banner summary: board / level / ask / pair · gap → answer. */
	summary: string;
}

/** One board per mirror level (1, 4, 7, 10), each drawn from the real seeded round dealer. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; pick: number }> = [
	{ id: 1, level: 1, seed: 1, pick: 0 },
	{ id: 2, level: 4, seed: 2, pick: 0 },
	{ id: 3, level: 7, seed: 2, pick: 0 },
	{ id: 4, level: 10, seed: 4, pick: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 RNG, matching the test harness. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function weightMessageKey(object: WeightObjectId): string {
	return `heavy_${object}`;
}

function boardLabel(
	level: number,
	ask: WeightAsk,
	left: WeightObjectId,
	right: WeightObjectId,
	answer: WeightSide
): string {
	return `Level ${level} · ${ask} · ${left} vs ${right} → ${answer}`;
}

function boardSummary(
	id: number,
	level: number,
	ask: WeightAsk,
	left: WeightObjectId,
	right: WeightObjectId,
	gap: number,
	answer: WeightSide
): string {
	return `Board ${id} Level ${level} / ${ask} / ${left} vs ${right} · gap ${gap} → ${answer}`;
}

function demoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	pick: number;
}): WeightDemoBoard {
	const config: WeightLevelConfig | undefined = getWeightLevel(spec.level);
	if (!config) throw new Error(`Missing WEIGHT_LEVELS entry for level ${spec.level}`);
	const dealt = pickRounds(config, seeded(spec.seed));
	const round = dealt[spec.pick];
	if (!round) {
		throw new Error(`Level ${spec.level} seed ${spec.seed} deals no round at pick ${spec.pick}`);
	}
	const ask: WeightAsk = config.ask;
	const answer = correctSide(round, ask);
	const heavySide = correctSide(round, 'heavy');
	const gap = Math.abs(WEIGHT_RANK[round.left] - WEIGHT_RANK[round.right]);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		pick: spec.pick,
		left: round.left,
		right: round.right,
		ask,
		answer,
		heavySide,
		gap,
		label: boardLabel(config.level, ask, round.left, round.right, answer),
		summary: boardSummary(spec.id, config.level, ask, round.left, round.right, gap, answer)
	};
}

/** Throws if any demo board drifts from the real rules or loses ask/side coverage. */
export function validateDemoBoards(boards: WeightDemoBoard[]): void {
	if (boards.length !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	if (WEIGHT_ROUNDS !== TOTAL_HONEY_PIPS) {
		throw new Error(`WEIGHT_ROUNDS (${WEIGHT_ROUNDS}) must equal TOTAL_HONEY_PIPS`);
	}
	if (boards.map((board) => board.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	if (boards.map((board) => board.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1,4,7,10');
	}
	if (!boards.some((board) => board.level === MAX_WEIGHT_LEVEL)) {
		throw new Error(`Demo boards must include MAX_WEIGHT_LEVEL (${MAX_WEIGHT_LEVEL})`);
	}
	for (const board of boards) {
		const config = getWeightLevel(board.level);
		if (!config || !WEIGHT_LEVELS.includes(config)) {
			throw new Error(`Board ${board.id}: missing WEIGHT_LEVELS entry for level ${board.level}`);
		}
		if (board.left === board.right) {
			throw new Error(`Board ${board.id}: both sides hold ${board.left}`);
		}
		if (!config.pool.includes(board.left) || !config.pool.includes(board.right)) {
			throw new Error(
				`Board ${board.id}: ${board.left} vs ${board.right} is outside the level ${board.level} pool`
			);
		}
		const gap = Math.abs(WEIGHT_RANK[board.left] - WEIGHT_RANK[board.right]);
		if (gap < config.minGap) {
			throw new Error(
				`Board ${board.id}: gap ${gap} is below level ${board.level} minGap ${config.minGap}`
			);
		}
		if (gap !== board.gap) {
			throw new Error(`Board ${board.id}: stored gap ${board.gap} != rank gap ${gap}`);
		}
		if (board.ask !== config.ask) {
			throw new Error(`Board ${board.id}: ask ${board.ask} != level ask ${config.ask}`);
		}
		const round: WeightRound = { left: board.left, right: board.right };
		const answer = correctSide(round, config.ask);
		if (board.answer !== answer) {
			throw new Error(`Board ${board.id}: answer ${board.answer} != correctSide ${answer}`);
		}
		const heavySide = correctSide(round, 'heavy');
		if (board.heavySide !== heavySide) {
			throw new Error(`Board ${board.id}: heavySide ${board.heavySide} != ${heavySide}`);
		}
		const replay = pickRounds(config, seeded(board.seed))[board.pick];
		if (!replay || replay.left !== board.left || replay.right !== board.right) {
			throw new Error(
				`Board ${board.id}: seeded pickRounds (seed ${board.seed}, pick ${board.pick}) drifted`
			);
		}
		const label = boardLabel(board.level, board.ask, board.left, board.right, board.answer);
		if (board.label !== label) {
			throw new Error(`Board ${board.id}: label drifted ("${board.label}")`);
		}
		const summary = boardSummary(
			board.id,
			board.level,
			board.ask,
			board.left,
			board.right,
			board.gap,
			board.answer
		);
		if (board.summary !== summary) {
			throw new Error(`Board ${board.id}: summary drifted ("${board.summary}")`);
		}
	}
	const asks = new Set(boards.map((board) => board.ask));
	if (!asks.has('heavy') || !asks.has('light')) {
		throw new Error('Demo boards must cover both heavy and light asks');
	}
	const sides = new Set(boards.map((board) => board.answer));
	if (!sides.has('left') || !sides.has('right')) {
		throw new Error('Demo boards must cover both left and right answers');
	}
	const answerCount = (side: WeightSide) => boards.filter((board) => board.answer === side).length;
	if (answerCount('left') < 2 || answerCount('right') < 2) {
		throw new Error('Demo boards must balance answers across both sides (at least 2 each)');
	}
	const unique = new Set(boards.map((board) => `${board.left}|${board.right}|${board.ask}`));
	if (unique.size !== boards.length) {
		throw new Error('Demo boards repeat the same pair and ask');
	}
}

export const DEMO_BOARDS: WeightDemoBoard[] = DEMO_SPECS.map(demoBoard);
validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
