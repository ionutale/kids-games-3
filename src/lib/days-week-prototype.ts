/**
 * THROWAWAY PROTOTYPE — Days of the week redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * DAYS_LEVELS + getDaysLevel + pickRounds + WEEK_DAYS:
 *   A Week Train (tr-) — sunny station platform, a week train on the track.
 *   B Bunny's week garden (gp-) — garden path of stepping stones, drag or tap.
 *   C Seven days doors (dw-) — a row of little houses, open a door then pick.
 * Reuses only shared FruitArt (apple + watermelon stickers), BunnyFace
 * (face.happy), LumiSun and Confetti. No new art keys or messages. Never merged.
 */
import {
	DAYS_LEVELS,
	DAYS_ROUNDS,
	MAX_DAYS_LEVEL,
	WEEK_DAYS,
	getDaysLevel,
	pickRounds,
	type DayId,
	type DaysFillRound,
	type DaysLevelConfig,
	type DaysMode,
	type DaysNextRound,
	type DaysRound
} from './days-week.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypePrefix = 'tr' | 'gp' | 'dw';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: PrototypePrefix;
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
		prefix: 'tr',
		label: 'Week Train',
		tagline: 'Tap the day ticket that belongs in the glowing next carriage',
		subtitle:
			'A sunny station platform with a week train on the track, hills, clouds and Lumi sun. Empty carriages light up one at a time — tap the matching day ticket from the platform rack to load it.',
		doneTitle: 'Week Train complete!',
		doneSubtitle: 'All seven days are on board.',
		helperIdle: 'Tap the day ticket that belongs in the glowing carriage.',
		helperWrong: 'Not that ticket — count the days in order and try again!'
	},
	{
		key: 'B',
		prefix: 'gp',
		label: "Bunny's week garden",
		tagline: 'Drag a day card onto its empty garden stone, or tap card then stone',
		subtitle:
			'A sunny garden with a stepping-stone week path, flowers, butterflies and Bunny as gardener. Drag a day card onto its empty stone, or tap the card and then tap the stone.',
		doneTitle: 'Week garden complete!',
		doneSubtitle: 'Every day found its stepping stone.',
		helperIdle: 'Drag a day card onto an empty stone, or tap the card then the stone.',
		helperWrong: 'Not that stone — check the order of the week and try again!'
	},
	{
		key: 'C',
		prefix: 'dw',
		label: 'Seven days doors',
		tagline: 'Tap an empty door to open it, then tap the day that lives there',
		subtitle:
			'A sunny street of seven little houses with coloured roofs. Tap an empty door to open it, then tap the day tag on the shelf that lives behind it.',
		doneTitle: 'Seven doors complete!',
		doneSubtitle: 'Every day is home in its door.',
		helperIdle: 'Tap an empty door to open it, then tap the day that lives there.',
		helperWrong: 'Not that day — say the week in order and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_DEMO_BOARDS = 4;
export const TOTAL_HONEY_PIPS = DAYS_ROUNDS;

/** Shared realistic stickers used on the win card (no new art keys). */
export const WIN_ART_FRUITS = ['apple', 'watermelon'] as const;

/** One board per mirror level (1, 4, 7, 10) with a fixed RNG seed per board. */
export interface DemoSpec {
	id: number;
	level: number;
	seed: number;
}

export const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 10 },
	{ id: 2, level: 4, seed: 3 },
	{ id: 3, level: 7, seed: 7 },
	{ id: 4, level: 10, seed: 17 }
];

export interface DaysDemoBoard {
	id: number;
	level: number;
	seed: number;
	mode: DaysMode;
	round: DaysRound;
	label: string;
}

/** Small seeded PRNG (mulberry32) so demo boards are identical every run. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Fill blanks ordered left to right along the week board (Mon→Sun). */
export function orderedBlanks(round: DaysFillRound): DayId[] {
	return round.board.filter((day) => round.blanks.includes(day));
}

/** The answer(s) for a round: one day for next, ordered blanks for fill. */
export function roundAnswerKey(round: DaysRound): string {
	return round.mode === 'next' ? round.answer : orderedBlanks(round).join(',');
}

/** Short prompt/answer summary shown in the state panel and board label. */
export function roundSummary(round: DaysRound): string {
	if (round.mode === 'next') return `next · ${round.shown.join(',')} → ${round.answer}`;
	return `fill · ${orderedBlanks(round).join(', ')}`;
}

export function demoBoardLabel(config: DaysLevelConfig, round: DaysRound): string {
	if (round.mode === 'next') {
		return `Level ${config.level} · next · shown ${round.shown.join(' → ')} → ${round.answer} · ${round.options.length} options`;
	}
	const blanks = orderedBlanks(round);
	const decoy = round.tray.length > round.blanks.length ? ' + decoy' : '';
	return `Level ${config.level} · fill · ${blanks.length} blanks (${blanks.join(', ')}) · ${round.tray.length} in tray${decoy}`;
}

/** Validate one demo board against the real level config and round rules. */
export function validateDemoBoard(
	board: DaysDemoBoard,
	config: DaysLevelConfig | undefined = getDaysLevel(board.level)
): string[] {
	const problems: string[] = [];
	if (!config) {
		problems.push(`Board ${board.id}: no DAYS_LEVELS entry for level ${board.level}`);
		return problems;
	}
	if (board.mode !== config.mode) {
		problems.push(`Board ${board.id}: board mode ${board.mode} !== config mode ${config.mode}`);
	}
	if (board.round.mode !== config.mode) {
		problems.push(
			`Board ${board.id}: round mode ${board.round.mode} !== config mode ${config.mode}`
		);
		return problems;
	}
	const validDay = (day: string): boolean => (WEEK_DAYS as string[]).includes(day);
	if (board.round.mode === 'next') {
		const round: DaysNextRound = board.round;
		if (round.shown.length !== config.shown) {
			problems.push(`Board ${board.id}: shown length ${round.shown.length} !== ${config.shown}`);
		}
		if (round.options.length !== config.optionCount) {
			problems.push(
				`Board ${board.id}: option count ${round.options.length} !== ${config.optionCount}`
			);
		}
		if (!round.shown.every(validDay) || !round.options.every(validDay) || !validDay(round.answer)) {
			problems.push(`Board ${board.id}: unknown day id in next round`);
		}
		const indexes = round.shown.map((day) => WEEK_DAYS.indexOf(day));
		if (indexes.some((index) => index < config.min || index > config.max)) {
			problems.push(
				`Board ${board.id}: shown days outside min..max (${config.min}..${config.max})`
			);
		}
		for (let i = 1; i < indexes.length; i++) {
			if (indexes[i] !== indexes[i - 1] + 1) {
				problems.push(`Board ${board.id}: shown days are not consecutive`);
				break;
			}
		}
		const expected = WEEK_DAYS[indexes[indexes.length - 1] + 1];
		if (round.answer !== expected) {
			problems.push(
				`Board ${board.id}: answer ${round.answer} is not the day after shown (${expected})`
			);
		}
		const answerIndex = WEEK_DAYS.indexOf(round.answer);
		if (answerIndex < config.min || answerIndex > config.max) {
			problems.push(`Board ${board.id}: answer outside min..max (${config.min}..${config.max})`);
		}
		if (!round.options.includes(round.answer)) {
			problems.push(`Board ${board.id}: options miss the answer ${round.answer}`);
		}
		if (new Set(round.options).size !== round.options.length) {
			problems.push(`Board ${board.id}: duplicate options`);
		}
		if (round.options.some((day) => round.shown.includes(day))) {
			problems.push(`Board ${board.id}: options repeat a shown day`);
		}
	} else {
		const round: DaysFillRound = board.round;
		const expectedBoard = WEEK_DAYS.slice(config.min, config.max + 1);
		if (round.board.join(',') !== expectedBoard.join(',')) {
			problems.push(
				`Board ${board.id}: fill board ${round.board.join(',')} !== ${expectedBoard.join(',')}`
			);
		}
		const expectedBlanks = Math.min(config.blankCount, expectedBoard.length - 1);
		if (round.blanks.length !== expectedBlanks) {
			problems.push(`Board ${board.id}: blank count ${round.blanks.length} !== ${expectedBlanks}`);
		}
		if (new Set(round.blanks).size !== round.blanks.length) {
			problems.push(`Board ${board.id}: duplicate blanks`);
		}
		if (round.blanks.some((day) => !round.board.includes(day))) {
			problems.push(`Board ${board.id}: blank outside the board`);
		}
		const expectedTray = expectedBlanks + (config.decoy ? 1 : 0);
		if (round.tray.length !== expectedTray) {
			problems.push(`Board ${board.id}: tray length ${round.tray.length} !== ${expectedTray}`);
		}
		if (new Set(round.tray).size !== round.tray.length) {
			problems.push(`Board ${board.id}: duplicate tray days (a decoy must not repeat a blank)`);
		}
		if (round.blanks.some((day) => !round.tray.includes(day))) {
			problems.push(`Board ${board.id}: tray misses a blank`);
		}
		if (round.tray.some((day) => !round.board.includes(day))) {
			problems.push(`Board ${board.id}: tray day outside the board`);
		}
		if (!config.decoy && round.tray.length !== round.blanks.length) {
			problems.push(`Board ${board.id}: unexpected decoy in a non-decoy level`);
		}
		const decoys = round.tray.filter((day) => !round.blanks.includes(day));
		if (config.decoy && decoys.length !== 1) {
			problems.push(`Board ${board.id}: decoy level must add exactly 1 decoy (${decoys.length})`);
		}
		if (config.decoy && config.tight && decoys.length === 1) {
			const decoy = decoys[0];
			const near = round.blanks.some(
				(blank) => Math.abs(WEEK_DAYS.indexOf(decoy) - WEEK_DAYS.indexOf(blank)) === 1
			);
			if (!near)
				problems.push(`Board ${board.id}: tight decoy ${decoy} does not sit next to a blank`);
		}
	}
	if (!Number.isInteger(board.id) || board.id < 1) {
		problems.push(`Board ${board.id}: invalid board id`);
	}
	return problems;
}

export function validateDemoBoards(boards: DaysDemoBoard[] = DEMO_BOARDS): string[] {
	return boards.flatMap((board) => validateDemoBoard(board));
}

function buildDemoBoard(spec: DemoSpec): DaysDemoBoard {
	const config = getDaysLevel(spec.level);
	if (!config) throw new Error(`Missing DAYS_LEVELS entry for level ${spec.level}`);
	if (config.level !== spec.level) throw new Error(`DAYS_LEVELS mismatch for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== DAYS_ROUNDS) {
		throw new Error(`Level ${spec.level} dealt ${rounds.length} rounds, expected ${DAYS_ROUNDS}`);
	}
	const round = rounds[0];
	const board: DaysDemoBoard = {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		mode: config.mode,
		round,
		label: demoBoardLabel(config, round)
	};
	const problems = validateDemoBoard(board, config);
	if (problems.length > 0) {
		throw new Error(`Invalid demo board ${spec.id}: ${problems.join('; ')}`);
	}
	return board;
}

export const DEMO_BOARDS: DaysDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

const DEMO_PROBLEMS = validateDemoBoards(DEMO_BOARDS);
if (DEMO_PROBLEMS.length > 0) {
	throw new Error(`Invalid demo boards: ${DEMO_PROBLEMS.join('; ')}`);
}

/** Static guard so the lib still references the real ladder constants. */
export const DEMO_LADDER_GUARD = {
	levels: DAYS_LEVELS.length,
	maxLevel: MAX_DAYS_LEVEL,
	rounds: DAYS_ROUNDS,
	weekDays: WEEK_DAYS.length
} as const;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function nextDayOf(day: DayId): DayId | null {
	const index = WEEK_DAYS.indexOf(day);
	return index >= 0 && index + 1 < WEEK_DAYS.length ? WEEK_DAYS[index + 1] : null;
}
