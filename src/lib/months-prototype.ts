/**
 * THROWAWAY PROTOTYPE — Months of the year redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * MONTHS_LEVELS + pickRounds + YEAR_MONTHS:
 *   A Month train (tr-) — sunny railway station; tap a month carriage tile.
 *   B Seasons garden wheel (gw-) — garden year wheel; pick a month seed, then
 *     plant it in the open spot on the wheel.
 *   C Calendar wall (cw-) — cozy wall calendar; flip month cards, press Yes!.
 * Reuses only shared art/messages already shipped: localized month labels from
 * the real page, FruitArt (apple + watermelon in the win frame), BunnyFace
 * (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	MAX_MONTHS_LEVEL,
	MONTHS_LEVELS,
	MONTHS_ROUNDS,
	YEAR_MONTHS,
	getMonthsLevel,
	pickRounds,
	type MonthId,
	type MonthsFillRound,
	type MonthsLevelConfig,
	type MonthsNextRound,
	type MonthsRound
} from './months.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tr' | 'gw' | 'cw';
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
		label: 'Month train',
		tagline: 'Tap the month carriage tile on the platform to couple it to the train',
		subtitle:
			'A sunny railway station with hills, clouds, a wooden platform and Bunny as stationmaster. Tap the month carriage tile on the platform that belongs next in the train (or in the open carriage of the year train).',
		doneTitle: 'Month train complete!',
		doneSubtitle: 'All twelve months are on the rails.',
		helperIdle: 'Tap the month carriage tile that fits the train.',
		helperWrong: 'Not that carriage — check the month order and try again!'
	},
	{
		key: 'B',
		prefix: 'gw',
		label: 'Seasons garden wheel',
		tagline: 'Pick a month seed, then plant it in the open spot on the year wheel',
		subtitle:
			'A garden with a fence, flowers, four season badges and a wooden year wheel. Pick a month seed from the tray, then plant it in the open spot on the wheel — tap the seed then the spot, or drag it over.',
		doneTitle: 'Garden wheel complete!',
		doneSubtitle: 'Every month found its season.',
		helperIdle: 'Pick a month seed, then plant it in the open spot.',
		helperWrong: 'That seed does not fit — check the wheel and try again!'
	},
	{
		key: 'C',
		prefix: 'cw',
		label: 'Calendar wall',
		tagline: 'Flip the month cards with the arrows, then press Yes! on the right month',
		subtitle:
			'A cozy wall with a ring-bound calendar page, a window and a shelf. Flip through the month cards with the arrow buttons, then press the big Yes! button to choose the month on the card.',
		doneTitle: 'Calendar wall complete!',
		doneSubtitle: 'Every page turned to the right month.',
		helperIdle: 'Flip to the right month, then press Yes!.',
		helperWrong: 'Not that month — flip the pages and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = MONTHS_ROUNDS;

export const MAX_LEVEL = MAX_MONTHS_LEVEL;
export const TOTAL_MONTHS = YEAR_MONTHS.length;

export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';

/** Meteorological seasons: Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn. */
export const MONTH_SEASONS: SeasonId[] = [
	'winter',
	'winter',
	'spring',
	'spring',
	'spring',
	'summer',
	'summer',
	'summer',
	'autumn',
	'autumn',
	'autumn',
	'winter'
];

export const SEASON_MESSAGE_KEY: Record<SeasonId, string> = {
	winter: 'season_winter',
	spring: 'season_spring',
	summer: 'season_summer',
	autumn: 'season_autumn'
};

export function seasonForMonth(month: MonthId): SeasonId {
	return MONTH_SEASONS[YEAR_MONTHS.indexOf(month)] ?? 'winter';
}

export function monthNumber(month: MonthId): number {
	return YEAR_MONTHS.indexOf(month) + 1;
}

function titleMonth(month: MonthId): string {
	return `${month.charAt(0).toUpperCase()}${month.slice(1)}`;
}

export interface WheelStation {
	month: MonthId;
	index: number;
	season: SeasonId;
	/** Percentage position on the wheel (0–100). */
	x: number;
	y: number;
}

/** Twelve stations clockwise from January at the top (year wheel). */
export const WHEEL_STATIONS: WheelStation[] = YEAR_MONTHS.map((month, index) => {
	const angle = ((index * 30 - 90) * Math.PI) / 180;
	return {
		month,
		index,
		season: MONTH_SEASONS[index],
		x: 50 + 41 * Math.cos(angle),
		y: 50 + 41 * Math.sin(angle)
	};
});

export interface MonthsDemoBoard {
	id: number;
	level: number;
	seed: number;
	mode: MonthsRound['mode'];
	/** Next mode: months shown before the blank. */
	shown: MonthId[];
	/** Fill mode: ordered year board (Jan→Dec). */
	board: MonthId[];
	/** Fill mode: blank months in year order. */
	blanks: MonthId[];
	/** Fill mode: the open blank for this demo board (first blank in year order). */
	blank: MonthId | null;
	/** Fill mode: extra wrong month in the tray, if any. */
	decoy: MonthId | null;
	/** Fill mode: scrambled tray from the round; next mode: empty. */
	tray: MonthId[];
	/** Buttons/options offered to the player (next options or fill tray). */
	options: MonthId[];
	/** The month that completes the board. */
	answer: MonthId;
	/** Index of the answer inside `options`. */
	answerIndex: number;
	label: string;
	round: MonthsRound;
}

/** One board per mirror level (1, 4, 7, 10); seeds make the generated round deterministic. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 1 },
	{ id: 2, level: 4, seed: 18 },
	{ id: 3, level: 7, seed: 9 },
	{ id: 4, level: 10, seed: 241 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG so pickRounds deals the same demo boards every time. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function requireLevel(level: number): MonthsLevelConfig {
	const config = getMonthsLevel(level);
	if (!config) throw new Error(`Missing MONTHS_LEVELS entry for level ${level}`);
	return config;
}

function buildNextBoard(
	spec: { id: number; level: number; seed: number },
	config: MonthsLevelConfig,
	round: MonthsNextRound
): MonthsDemoBoard {
	if (round.mode !== 'next' || config.mode !== 'next') {
		throw new Error(`Level ${config.level} is not a next-mode level`);
	}
	if (round.shown.length !== config.shown) {
		throw new Error(
			`Level ${config.level} shows ${config.shown} month(s), round showed ${round.shown.length}`
		);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`Level ${config.level} offers ${config.optionCount} options, round offered ${round.options.length}`
		);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Level ${config.level} round answer ${round.answer} missing from options`);
	}
	if (round.shown.includes(round.answer)) {
		throw new Error(`Level ${config.level} round answer ${round.answer} is already shown`);
	}
	const lastShown = round.shown[round.shown.length - 1];
	const expected = YEAR_MONTHS[YEAR_MONTHS.indexOf(lastShown) + 1];
	if (!expected) {
		throw new Error(`Level ${config.level} asks for a month past December`);
	}
	if (round.answer !== expected) {
		throw new Error(
			`Level ${config.level} round answer ${round.answer} does not follow ${lastShown}`
		);
	}
	const answerIndex = round.options.indexOf(round.answer);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		mode: 'next',
		shown: [...round.shown],
		board: [],
		blanks: [],
		blank: null,
		decoy: null,
		tray: [],
		options: [...round.options],
		answer: round.answer,
		answerIndex,
		label: `Level ${config.level} · next · shown ${round.shown.map(titleMonth).join(' ')} · ${round.options.length} options · answer ${titleMonth(round.answer)}`,
		round
	};
}

function buildFillBoard(
	spec: { id: number; level: number; seed: number },
	config: MonthsLevelConfig,
	round: MonthsFillRound
): MonthsDemoBoard {
	if (round.mode !== 'fill' || config.mode !== 'fill') {
		throw new Error(`Level ${config.level} is not a fill-mode level`);
	}
	const expectedBoard = YEAR_MONTHS.slice(config.min, config.max + 1);
	if (round.board.join() !== expectedBoard.join()) {
		throw new Error(`Level ${config.level} fill board does not cover the configured year span`);
	}
	if (round.blanks.length !== config.blankCount) {
		throw new Error(
			`Level ${config.level} has ${config.blankCount} blanks, round had ${round.blanks.length}`
		);
	}
	const blanks = YEAR_MONTHS.filter((month) => round.blanks.includes(month));
	if (blanks.length !== round.blanks.length) {
		throw new Error(`Level ${config.level} blanks contain duplicates or unknown months`);
	}
	const blank = blanks[0];
	if (!blank) throw new Error(`Level ${config.level} fill round has no blank to ask for`);
	const tray = [...round.tray];
	if (tray.length !== round.blanks.length + (config.decoy ? 1 : 0)) {
		throw new Error(
			`Level ${config.level} tray should hold ${round.blanks.length + (config.decoy ? 1 : 0)} months, got ${tray.length}`
		);
	}
	if (round.blanks.some((month) => !tray.includes(month))) {
		throw new Error(`Level ${config.level} tray is missing one of its blanks`);
	}
	if (!tray.includes(blank)) {
		throw new Error(`Level ${config.level} tray is missing the open blank ${blank}`);
	}
	const decoy = tray.find((month) => !round.blanks.includes(month)) ?? null;
	if (config.decoy && !decoy) {
		throw new Error(`Level ${config.level} should add a decoy month to the tray`);
	}
	const answerIndex = tray.indexOf(blank);
	const blankPos = YEAR_MONTHS.indexOf(blank) + 1;
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		mode: 'fill',
		shown: [],
		board: [...round.board],
		blanks,
		blank,
		decoy,
		tray,
		options: tray,
		answer: blank,
		answerIndex,
		label: `Level ${config.level} · fill · blank ${blankPos} ${titleMonth(blank)} · ${blanks.length} blanks · tray ${tray.length}${decoy ? ' (+1 decoy)' : ''}`,
		round
	};
}

function buildDemoBoard(spec: { id: number; level: number; seed: number }): MonthsDemoBoard {
	const config = requireLevel(spec.level);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== MONTHS_ROUNDS) {
		throw new Error(
			`Level ${config.level} should deal ${MONTHS_ROUNDS} rounds, got ${rounds.length}`
		);
	}
	const round = rounds[0];
	if (round.mode !== config.mode) {
		throw new Error(`Level ${config.level} round mode ${round.mode} does not match ${config.mode}`);
	}
	return round.mode === 'next'
		? buildNextBoard(spec, config, round)
		: buildFillBoard(spec, config, round as MonthsFillRound);
}

export const DEMO_BOARDS: MonthsDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function isBlankMonth(board: MonthsDemoBoard, month: MonthId): boolean {
	return board.mode === 'fill' && board.blanks.includes(month);
}

export function monthMessageKey(month: MonthId): string {
	return `month_${month}`;
}

export { MONTHS_LEVELS, YEAR_MONTHS };
