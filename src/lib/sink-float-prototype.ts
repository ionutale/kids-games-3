/**
 * THROWAWAY PROTOTYPE — Sink or float redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * SINK_FLOAT_LEVELS + pickRounds + OBJECT_ANSWER:
 *   A Pond dock (pd-) — wooden pond dock, shared tank on the dock, Sink / Float signs.
 *   B Poolside dial (pl-) — poolside cabana, shared tank beside a two-half prediction dial.
 *   C Tap the tank (wt-) — Bunny's water lab, tap the waterline (Float) or seabed (Sink).
 * Reuses only the shared SinkFloatTank, FruitArt (apple + watermelon),
 * BunnyFace (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	MAX_SINK_FLOAT_LEVEL,
	OBJECT_ANSWER,
	SINK_FLOAT_LEVELS,
	SINK_FLOAT_ROUNDS,
	getSinkFloatLevel,
	pickRounds,
	type SinkFloatId,
	type SinkFloatLevelConfig,
	type SinkFloatObject,
	type SinkFloatRound
} from './sink-float.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pd' | 'pl' | 'wt';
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
		prefix: 'pd',
		label: 'Pond dock',
		tagline: 'Tap the Sink or Float sign on the pond dock',
		subtitle:
			'A sunny pond with a wooden dock, lily pads, reeds and Bunny as helper. The shared tank sits on the dock; tap the Sink or Float sign under it.',
		doneTitle: 'Pond dock complete!',
		doneSubtitle: 'Every object found its place in the pond.',
		helperIdle: 'Tap the Sink or Float sign on the pond dock.',
		helperWrong: 'Not that one — look at the object and try again!'
	},
	{
		key: 'B',
		prefix: 'pl',
		label: 'Poolside dial',
		tagline: 'Turn the prediction dial to Float or Sink',
		subtitle:
			'A sunny poolside with a striped cabana awning, life ring, beach ball and Bunny. Tap the Float or Sink half of the big prediction dial beside the shared tank.',
		doneTitle: 'Poolside dial complete!',
		doneSubtitle: 'Every prediction was right!',
		helperIdle: 'Tap Float or Sink on the poolside dial.',
		helperWrong: 'Not that one — check the dial and try again!'
	},
	{
		key: 'C',
		prefix: 'wt',
		label: 'Tap the tank',
		tagline: 'Tap the waterline to float or the seabed to sink',
		subtitle:
			'A sunny water lab with Bunny, a window, a shelf of jars and a big shared tank. Tap the tank itself: the waterline band for Float, the seabed band for Sink.',
		doneTitle: 'Water tank complete!',
		doneSubtitle: 'Every object found its place in the water.',
		helperIdle: 'Tap the waterline to float or the seabed to sink.',
		helperWrong: 'Not that one — think about the object and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** The six object drawings shared with the real SinkFloatTank, from OBJECT_ANSWER. */
export const DEMO_OBJECTS: SinkFloatObject[] = Object.keys(OBJECT_ANSWER) as SinkFloatObject[];

export const TOTAL_HONEY_PIPS = SINK_FLOAT_ROUNDS;

export interface SinkFloatDemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	expectObject: SinkFloatObject;
	expectAnswer: SinkFloatId;
	expectOptions: [SinkFloatId, SinkFloatId];
}

/**
 * One board per mirror level (1, 4, 7, 10). Each board is the real
 * pickRounds(config, seeded(seed))[roundIndex] round for that level; the
 * expect* fields pin the variety we want across the four boards (both sink
 * and float answers, both option orders, four different objects).
 */
export const DEMO_SPECS: SinkFloatDemoSpec[] = [
	{
		id: 1,
		level: 1,
		seed: 5,
		roundIndex: 0,
		expectObject: 'rock',
		expectAnswer: 'sink',
		expectOptions: ['sink', 'float']
	},
	{
		id: 2,
		level: 4,
		seed: 15,
		roundIndex: 0,
		expectObject: 'leaf',
		expectAnswer: 'float',
		expectOptions: ['float', 'sink']
	},
	{
		id: 3,
		level: 7,
		seed: 3,
		roundIndex: 0,
		expectObject: 'coin',
		expectAnswer: 'sink',
		expectOptions: ['float', 'sink']
	},
	{
		id: 4,
		level: 10,
		seed: 5,
		roundIndex: 1,
		expectObject: 'boat',
		expectAnswer: 'float',
		expectOptions: ['sink', 'float']
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

export interface SinkFloatDemoBoard extends SinkFloatRound {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	label: string;
}

/** Small deterministic PRNG so each demo board is a repeatable real pickRounds deal. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function labelFor(level: number, round: SinkFloatRound): string {
	return `Level ${level} · ${round.object} · options ${round.options.join(' / ')} → ${round.answer}`;
}

function buildDemoBoard(spec: SinkFloatDemoSpec): SinkFloatDemoBoard {
	const config: SinkFloatLevelConfig | undefined = getSinkFloatLevel(spec.level);
	if (!config) throw new Error(`Missing SINK_FLOAT_LEVELS entry for level ${spec.level}`);
	if (!SINK_FLOAT_LEVELS.some((entry) => entry.level === spec.level)) {
		throw new Error(`Level ${spec.level} is not in SINK_FLOAT_LEVELS`);
	}
	if (
		!Number.isInteger(spec.roundIndex) ||
		spec.roundIndex < 0 ||
		spec.roundIndex >= SINK_FLOAT_ROUNDS
	) {
		throw new Error(
			`Demo board ${spec.id}: roundIndex ${spec.roundIndex} is outside 0..${SINK_FLOAT_ROUNDS - 1}`
		);
	}
	const dealt = pickRounds(config, seeded(spec.seed));
	if (dealt.length !== SINK_FLOAT_ROUNDS) {
		throw new Error(`pickRounds dealt ${dealt.length} rounds instead of ${SINK_FLOAT_ROUNDS}`);
	}
	const round = dealt[spec.roundIndex];
	if (!round) throw new Error(`Demo board ${spec.id}: pickRounds has no round ${spec.roundIndex}`);
	if (!config.objects.includes(round.object)) {
		throw new Error(`Demo board ${spec.id}: ${round.object} is not in level ${spec.level} objects`);
	}
	if (round.answer !== OBJECT_ANSWER[round.object]) {
		throw new Error(
			`Demo board ${spec.id}: answer ${round.answer} does not match OBJECT_ANSWER[${round.object}]`
		);
	}
	if (round.object !== spec.expectObject || round.answer !== spec.expectAnswer) {
		throw new Error(
			`Demo board ${spec.id}: expected ${spec.expectObject} → ${spec.expectAnswer}, got ${round.object} → ${round.answer}`
		);
	}
	if (
		round.options.length !== 2 ||
		[...round.options].sort().join(',') !== 'float,sink' ||
		!round.options.includes(round.answer)
	) {
		throw new Error(
			`Demo board ${spec.id}: options [${round.options.join(', ')}] are not both sink and float`
		);
	}
	if (round.options.join(',') !== spec.expectOptions.join(',')) {
		throw new Error(
			`Demo board ${spec.id}: expected options [${spec.expectOptions.join(', ')}], got [${round.options.join(', ')}]`
		);
	}
	return {
		id: spec.id,
		level: spec.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		object: round.object,
		answer: round.answer,
		options: [...round.options],
		label: labelFor(spec.level, round)
	};
}

/** Throws when the shared demo boards drift from the real rules or lose variety. */
export function validateDemoBoards(boards: SinkFloatDemoBoard[]): SinkFloatDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS || boards.length !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	boards.forEach((board, index) => {
		if (board.id !== index + 1) throw new Error(`Demo board ${index} has id ${board.id}`);
		if (!getSinkFloatLevel(board.level))
			throw new Error(`Demo board ${board.id}: unknown level ${board.level}`);
		if (board.answer !== OBJECT_ANSWER[board.object]) {
			throw new Error(`Demo board ${board.id}: answer disagrees with OBJECT_ANSWER`);
		}
		if ([...board.options].sort().join(',') !== 'float,sink') {
			throw new Error(`Demo board ${board.id}: options must be sink and float`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Demo board ${board.id}: options do not include the answer`);
		}
	});
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== `1,4,7,${MAX_SINK_FLOAT_LEVEL}`) {
		throw new Error(
			`Demo board levels must mirror the ladder 1,4,7,${MAX_SINK_FLOAT_LEVEL} (got ${levels})`
		);
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('sink') || !answers.has('float')) {
		throw new Error('Demo boards must cover both sink and float answers');
	}
	const orders = new Set(boards.map((board) => board.options.join(',')));
	if (!orders.has('sink,float') || !orders.has('float,sink')) {
		throw new Error('Demo boards must cover both option orders');
	}
	const objects = new Set(boards.map((board) => board.object));
	if (objects.size < 4)
		throw new Error(`Demo boards must use 4 different objects (got ${objects.size})`);
	return boards;
}

export const DEMO_BOARDS: SinkFloatDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(buildDemoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
