/**
 * THROWAWAY PROTOTYPE — What time? redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * getTimeLevel + pickRounds + partForHour:
 *   A Meadow clock tower (ct-) — tap the wooden plaque under the big clock tower.
 *   B Balloon sky dial (sb-) — pop the balloon orbiting the day-cycle dial.
 *   C Clockmaker picker (ck-) — flip the workshop picker, then press "This one!".
 * Reuses only the shared ClockArt, BunnyFace (face.happy), FruitArt (apple +
 * watermelon win card) and Confetti. No new art keys or messages. Never merged.
 */
import {
	MAX_TIME_LEVEL,
	PART_HOUR,
	TIME_LEVELS,
	TIME_ROUNDS,
	getTimeLevel,
	partForHour,
	pickRounds,
	type DayPart,
	type TimeLevelConfig,
	type TimeMode,
	type TimeRound
} from './what-time.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'ct' | 'sb' | 'ck';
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
		prefix: 'ct',
		label: 'Meadow clock tower',
		tagline: 'Tap the wooden plaque under the big clock that matches the sky',
		subtitle:
			'A sunny meadow with drifting clouds, a stone clock tower with a red roof and Bunny as tower keeper. The clock face shows the hour and the sky; the wooden plaques at the tower base carry the day parts or the hour numbers. Tap the plaque that matches.',
		doneTitle: 'Clock tower complete!',
		doneSubtitle: 'Every sky and hour matched.',
		helperIdle: 'Tap the plaque under the clock tower that matches the sky or the hour.',
		helperWrong: 'Not that one — look at the clock tower and try another plaque!'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Balloon sky dial',
		tagline: 'Pop the balloon orbiting the sky dial that names the time',
		subtitle:
			'Open sky with a round day-cycle dial — morning, day and night arcs circling the clock hub — and the answer choices riding on balloons tethered around the rim. Part balloons wear the sky colour; hour balloons wear honey gold. Tap the balloon that matches.',
		doneTitle: 'Sky dial complete!',
		doneSubtitle: 'Every sky and hour matched.',
		helperIdle: 'Tap the balloon around the dial that matches the sky or the hour.',
		helperWrong: 'Not that one — check the sky dial and try another balloon!'
	},
	{
		key: 'C',
		prefix: 'ck',
		label: 'Clockmaker picker',
		tagline: 'Flip the workshop picker, then press “This one!”',
		subtitle:
			"A cosy clockmaker's workshop with a shelf of tiny clocks, a wind-up alarm-clock body around the face and Bunny as clockmaker. Nothing is tapped as a direct answer: nudge the picker with ◀ ▶ until the window shows the right time, then press the big honey “This one!” key.",
		doneTitle: "Clockmaker's picker complete!",
		doneSubtitle: 'Every sky and hour matched.',
		helperIdle: 'Nudge the picker with ◀ ▶, then press “This one!” when the window matches.',
		helperWrong: 'Not that one — flip the picker and press “This one!” again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = TIME_ROUNDS;

/** Mulberry32 — deterministic RNG so demo boards are reproducible from seeds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export interface TimeDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	mode: TimeMode;
	hour: number;
	part: DayPart;
	answer: string;
	options: string[];
	answerIndex: number;
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), dealt by the real round generator. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number; roundIndex: number }> = [
	{ id: 1, level: 1, seed: 6, roundIndex: 0 },
	{ id: 2, level: 4, seed: 5, roundIndex: 1 },
	{ id: 3, level: 7, seed: 8, roundIndex: 0 },
	{ id: 4, level: 10, seed: 12, roundIndex: 2 }
];

/** Mirror levels the four demo boards must cover, in order. */
export const DEMO_LEVELS = [1, 4, 7, 10] as const;

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function clockText(hour: number): string {
	return `${String(hour).padStart(2, '0')}:00`;
}

export function boardLabel(board: Omit<TimeDemoBoard, 'label'>): string {
	const kind = board.mode === 'part' ? `part · ${board.part} sky` : `hour · ${board.part} sky`;
	return `Level ${board.level} · clock ${clockText(board.hour)} · ${kind} · ${board.options.length} options → ${board.answer}`;
}

function demoBoard(spec: {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}): TimeDemoBoard {
	const config: TimeLevelConfig | undefined = getTimeLevel(spec.level);
	if (!config) throw new Error(`Missing TIME_LEVELS entry for level ${spec.level}`);
	const picked: TimeRound[] = pickRounds(config, seeded(spec.seed));
	const round = picked[spec.roundIndex];
	if (!round) {
		throw new Error(`Seed ${spec.seed} for level ${spec.level} dealt no round #${spec.roundIndex}`);
	}
	if (round.mode !== config.mode) {
		throw new Error(
			`Level ${spec.level} round mode ${round.mode} does not match config ${config.mode}`
		);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`Level ${spec.level} round has ${round.options.length} options, config wants ${config.optionCount}`
		);
	}
	if (config.mode === 'part') {
		if (!config.parts.includes(round.part) || round.answer !== round.part) {
			throw new Error(`Level ${spec.level} part round ${round.answer} is not an allowed part`);
		}
		if (round.hour !== PART_HOUR[round.part]) {
			throw new Error(
				`Level ${spec.level} part ${round.part} must show hour ${PART_HOUR[round.part]}`
			);
		}
	} else {
		if (!config.hours.includes(round.hour) || round.answer !== String(round.hour)) {
			throw new Error(`Level ${spec.level} hour round ${round.answer} is not an allowed hour`);
		}
		if (round.part !== partForHour(round.hour)) {
			throw new Error(
				`Level ${spec.level} hour ${round.hour} must map to part ${partForHour(round.hour)}`
			);
		}
	}
	const answerIndex = round.options.indexOf(round.answer);
	if (answerIndex < 0) {
		throw new Error(`Level ${spec.level} options do not contain the answer ${round.answer}`);
	}
	const core = {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		mode: round.mode,
		hour: round.hour,
		part: round.part,
		answer: round.answer,
		options: [...round.options],
		answerIndex
	};
	return { ...core, label: boardLabel(core) };
}

export const DEMO_BOARDS: TimeDemoBoard[] = DEMO_SPECS.map(demoBoard);

function roundsEqual(a: TimeRound, b: TimeRound): boolean {
	return (
		a.mode === b.mode &&
		a.hour === b.hour &&
		a.part === b.part &&
		a.answer === b.answer &&
		a.options.length === b.options.length &&
		a.options.every((option, index) => option === b.options[index])
	);
}

/**
 * Re-validates every demo board against the real rules lib. Returns a list of
 * problems (empty when the boards are faithful to TIME_LEVELS + pickRounds).
 */
export function validateDemoBoards(): string[] {
	const problems: string[] = [];
	if (TIME_LEVELS.length !== MAX_TIME_LEVEL) {
		problems.push(`TIME_LEVELS has ${TIME_LEVELS.length} entries, expected ${MAX_TIME_LEVEL}`);
	}
	if (TOTAL_DEMO_BOARDS !== DEMO_LEVELS.length) {
		problems.push(`expected ${DEMO_LEVELS.length} demo boards, found ${TOTAL_DEMO_BOARDS}`);
	}
	if (TOTAL_HONEY_PIPS !== TIME_ROUNDS) {
		problems.push(`expected ${TIME_ROUNDS} honey pips, found ${TOTAL_HONEY_PIPS}`);
	}
	DEMO_BOARDS.forEach((board, index) => {
		const tag = `Board ${board.id}`;
		if (board.id !== index + 1) problems.push(`${tag}: id out of order`);
		if (board.level !== DEMO_LEVELS[index]) {
			problems.push(`${tag}: level ${board.level}, expected mirror level ${DEMO_LEVELS[index]}`);
		}
		const config = getTimeLevel(board.level);
		if (!config) {
			problems.push(`${tag}: no TIME_LEVELS entry for level ${board.level}`);
			return;
		}
		if (config.mode !== board.mode)
			problems.push(`${tag}: mode ${board.mode}, expected ${config.mode}`);
		if (board.options.length !== config.optionCount) {
			problems.push(`${tag}: ${board.options.length} options, expected ${config.optionCount}`);
		}
		if (new Set(board.options).size !== board.options.length) {
			problems.push(`${tag}: duplicate options ${board.options.join(', ')}`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			problems.push(`${tag}: answerIndex ${board.answerIndex} does not point at ${board.answer}`);
		}
		if (config.mode === 'part') {
			if (!config.parts.includes(board.part))
				problems.push(`${tag}: part ${board.part} not allowed`);
			if (board.answer !== board.part)
				problems.push(`${tag}: answer ${board.answer} != part ${board.part}`);
			if (board.hour !== PART_HOUR[board.part]) {
				problems.push(`${tag}: hour ${board.hour} != PART_HOUR.${board.part}`);
			}
		} else {
			if (!config.hours.includes(board.hour))
				problems.push(`${tag}: hour ${board.hour} not allowed`);
			if (board.answer !== String(board.hour))
				problems.push(`${tag}: answer ${board.answer} != hour`);
			if (board.part !== partForHour(board.hour)) {
				problems.push(`${tag}: part ${board.part} != partForHour(${board.hour})`);
			}
		}
		const picked = pickRounds(config, seeded(board.seed));
		const dealt = picked[board.roundIndex];
		const expected: TimeRound = {
			mode: board.mode,
			hour: board.hour,
			part: board.part,
			answer: board.answer,
			options: board.options
		};
		if (!dealt || !roundsEqual(dealt, expected)) {
			problems.push(
				`${tag}: not the round pickRounds deals for level ${board.level}, seed ${board.seed}, round ${board.roundIndex}`
			);
		}
		if (picked.length !== TIME_ROUNDS) {
			problems.push(`${tag}: pickRounds dealt ${picked.length} rounds, expected ${TIME_ROUNDS}`);
		}
	});
	return problems;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Clock text used by the state panel and kicker, e.g. "08:00". */
export function boardClock(board: TimeDemoBoard): string {
	return clockText(board.hour);
}

/** Prompt/answer summary shown in the right-hand prototype state panel. */
export function boardSummary(board: TimeDemoBoard): string {
	const prompt = board.mode === 'hour' ? `hour ${board.hour}` : board.part;
	return `${board.mode} · clock ${clockText(board.hour)} · ${board.options.length} options → ${prompt}`;
}

/** Demo board options as a compact list for the banner. */
export function boardOptionList(board: TimeDemoBoard): string {
	return board.options.join(', ');
}
