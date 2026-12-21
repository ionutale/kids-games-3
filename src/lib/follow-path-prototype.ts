/**
 * THROWAWAY PROTOTYPE — Follow the path redesign, round 2 (clearer path iterations).
 *
 * Round 1 buried the map, so round 2 makes the objective unmistakable in every
 * variant: a big shared PathArt map on a board, a loud blue START badge at the
 * path start, a loud green GOAL flag at the path end, a dotted trail along the
 * sandy path, a big localized "Which way next?" prompt plus the blue→green hint,
 * and big arrow + word answer controls. On a right answer the trail lights up
 * honey and a guide light runs from START to GOAL.
 *
 * Three genuinely distinct iterations over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * PATH_LEVELS + PATH_ROUNDS + LAYOUT_ANSWER + pickRounds (seeded RNG):
 *   A Blueprint signpost garden (sg-) — big wooden map board in a sunny garden
 *     with wooden arrow signposts as the answers.
 *   B Stepping-stone river crossing (sr-) — big river map card on a dock with
 *     stepping-stone arrow answers in the water.
 *   C Campfire trail lanterns (cl-) — brightly lit map board at a night camp
 *     with glowing lantern arrow answers.
 * Reuses only shared PathArt, FruitArt (apple + watermelon), BunnyFace
 * (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	LAYOUT_ANSWER,
	PATH_LEVELS,
	PATH_ROUNDS,
	pickRounds,
	type PathDir,
	type PathLayout,
	type PathLevelConfig,
	type PathRound
} from './follow-path.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sg' | 'sr' | 'cl';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sg',
		label: 'Blueprint signpost garden',
		tagline: 'Big map board, START + GOAL badges, wooden arrow signs',
		subtitle:
			'A sunny garden crossroads with the shared map on a big wooden board, a loud blue START badge and green GOAL flag on the path, a dotted trail from start to goal, and big wooden signposts whose arrow and direction word are the answers.',
		doneTitle: 'Garden trail complete!',
		doneSubtitle: 'Blue START to green GOAL — every signpost pointed the way.'
	},
	{
		key: 'B',
		prefix: 'sr',
		label: 'Stepping-stone river crossing',
		tagline: 'Big river map card, START + GOAL badges, stepping-stone answers',
		subtitle:
			'A wide sunny river crossing with the shared map on a big dock card, a loud blue START and green GOAL on the path, a dotted trail across the map, and big stepping-stone buttons with arrows and direction words in the water below.',
		doneTitle: 'River crossed!',
		doneSubtitle: 'Blue START to green GOAL — every stepping stone showed the way.'
	},
	{
		key: 'C',
		prefix: 'cl',
		label: 'Campfire trail lanterns',
		tagline: 'Bright lit map board, glowing START + GOAL, lantern answers',
		subtitle:
			'A cozy night camp with the shared map on a brightly lit board, a loud blue START and green GOAL on the path, a dotted trail through the map, and big glowing lantern buttons with arrows and direction words by the campfire.',
		doneTitle: 'Camp trail complete!',
		doneSubtitle: 'Blue START to green GOAL — every lantern lit the way.'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = PATH_ROUNDS;

/** Arrow glyph shown on each direction button. */
export const PATH_ARROW: Record<PathDir, string> = {
	up: '↑',
	down: '↓',
	left: '←',
	right: '→'
};

/** The six fork layouts PathArt can draw, in ladder order for the shared art tray. */
export const TRAY_LAYOUTS: PathLayout[] = [
	'straight-right',
	'straight-left',
	'straight-down',
	'turn-right',
	'turn-left',
	'T-pick-right'
];

export interface FollowPathDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	layout: PathLayout;
	answer: PathDir;
	options: PathDir[];
	optionCount: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	expectLayout: PathLayout;
}

/** One board per mirror level (1, 4, 7, 10), each a real seeded pickRounds round. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 10, roundIndex: 0, expectLayout: 'straight-right' },
	{ id: 2, level: 4, seed: 2, roundIndex: 0, expectLayout: 'straight-down' },
	{ id: 3, level: 7, seed: 4, roundIndex: 0, expectLayout: 'turn-left' },
	{ id: 4, level: 10, seed: 3, roundIndex: 2, expectLayout: 'T-pick-right' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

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

const ALL_DIRS: PathDir[] = ['up', 'down', 'left', 'right'];

function configForLevel(level: number): PathLevelConfig {
	const config = PATH_LEVELS.find((entry) => entry.level === level);
	if (!config) throw new Error(`Missing PATH_LEVELS entry for level ${level}`);
	return config;
}

function buildDemoBoard(spec: DemoSpec): FollowPathDemoBoard {
	const config = configForLevel(spec.level);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== PATH_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${rounds.length} rounds for level ${spec.level}, expected ${PATH_ROUNDS}`
		);
	}
	const round: PathRound | undefined = rounds[spec.roundIndex];
	if (!round) {
		throw new Error(`Level ${spec.level} has no picked round at index ${spec.roundIndex}`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		layout: round.layout,
		answer: round.answer,
		options: [...round.options],
		optionCount: round.options.length,
		label: `Level ${config.level} · ${round.layout} · ${round.options.length} choices · → ${round.answer}`
	};
}

export const DEMO_BOARDS: FollowPathDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

/**
 * Validates the four demo boards against the real rules: PATH_LEVELS allows
 * the layout and option count, LAYOUT_ANSWER gives the exit, the options
 * include that exit and no duplicate, and the seeded pickRounds re-deal
 * reproduces the same round. Throws on any mismatch (runs at module load).
 */
export function validateDemoBoards(boards: FollowPathDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${DEMO_SPECS.length} demo boards, got ${boards.length}`);
	}
	for (const spec of DEMO_SPECS) {
		const board = boards.find((entry) => entry.id === spec.id);
		if (!board) throw new Error(`Demo board ${spec.id} is missing`);
		const config = configForLevel(spec.level);
		if (board.level !== config.level) {
			throw new Error(`Demo board ${spec.id} is level ${board.level}, expected ${config.level}`);
		}
		if (spec.expectLayout !== board.layout) {
			throw new Error(
				`Demo board ${spec.id} expects layout ${spec.expectLayout}, got ${board.layout}`
			);
		}
		if (!config.layouts.includes(board.layout)) {
			throw new Error(`Level ${spec.level} does not allow layout ${board.layout}`);
		}
		const rounds = pickRounds(config, seeded(spec.seed));
		const dealtRound: PathRound | undefined = rounds[spec.roundIndex];
		if (!dealtRound) {
			throw new Error(`Level ${spec.level} has no picked round at index ${spec.roundIndex}`);
		}
		if (dealtRound.layout !== board.layout) {
			throw new Error(
				`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} dealt ${dealtRound.layout}, expected ${board.layout}`
			);
		}
		if (LAYOUT_ANSWER[board.layout] !== board.answer) {
			throw new Error(`Layout ${board.layout} answer ${board.answer} disagrees with LAYOUT_ANSWER`);
		}
		if (dealtRound.answer !== board.answer) {
			throw new Error(`Dealt answer for board ${spec.id} disagrees with the board`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${spec.id} options miss the answer ${board.answer}`);
		}
		if (board.options.length !== config.optionCount) {
			throw new Error(
				`Board ${spec.id} has ${board.options.length} options, expected ${config.optionCount}`
			);
		}
		if (new Set(board.options).size !== board.options.length) {
			throw new Error(`Board ${spec.id} options repeat a direction`);
		}
		if (!board.options.every((dir) => ALL_DIRS.includes(dir))) {
			throw new Error(`Board ${spec.id} options include an unknown direction`);
		}
		if (board.optionCount !== board.options.length) {
			throw new Error(`Board ${spec.id} optionCount disagrees with its options`);
		}
		if (dealtRound.options.join('|') !== board.options.join('|')) {
			throw new Error(`Board ${spec.id} options disagree with the seeded pickRounds deal`);
		}
	}
}

validateDemoBoards();

// ── Map guidance geometry (in shared PathArt 160×160 viewBox units) ─────────
export type RouteAxis = 'h' | 'v';
export type RouteOrigin = 'left' | 'right' | 'top' | 'bottom';
export type BadgeTip = 'up' | 'down' | 'left' | 'right';

/** One straight guidance bar along the sandy path, in PathArt viewBox units. */
export interface RouteSegment {
	axis: RouteAxis;
	left: number;
	top: number;
	width: number;
	height: number;
	origin: RouteOrigin;
	/** Animation delay in ms (second leg of a turn starts after the first). */
	delay: number;
	/** Dot spacing as a percentage of the bar's growing axis (dotted trail). */
	tile: number;
}

export interface MapBadgePlacement {
	/** Badge centre as a percentage of the square map. */
	x: number;
	y: number;
	/** Which way the badge's pointer tip faces (toward the path marker). */
	tip: BadgeTip;
}

export interface PathBoardGeo {
	/** Blue start dot centre in PathArt viewBox units. */
	start: [number, number];
	/** Green goal dot centre in PathArt viewBox units. */
	goal: [number, number];
	startPct: [number, number];
	goalPct: [number, number];
	startBadge: MapBadgePlacement;
	goalBadge: MapBadgePlacement;
	trace: RouteSegment[];
	dots: RouteSegment[];
}

const MAP_UNITS = 160;
/** Thickness of the honey trace / dotted trail in PathArt viewBox units. */
export const ROUTE_LINE_UNITS = 7;
const DOT_SPACING_UNITS = 8;

/** Converts a PathArt viewBox coordinate (0–160) to a rounded map percentage. */
export function pct(units: number): number {
	return Math.round((units / MAP_UNITS) * 10000) / 100;
}

function unitsToPct(units: number): number {
	return Math.round((units / MAP_UNITS) * 1000) / 10;
}

function hBar(fromX: number, toX: number, y: number, delay = 0): RouteSegment {
	return {
		axis: 'h',
		left: Math.min(fromX, toX),
		top: y - ROUTE_LINE_UNITS / 2,
		width: Math.abs(toX - fromX),
		height: ROUTE_LINE_UNITS,
		origin: toX >= fromX ? 'left' : 'right',
		delay,
		tile: 0
	};
}

function vBar(fromY: number, toY: number, x: number, delay = 0): RouteSegment {
	return {
		axis: 'v',
		left: x - ROUTE_LINE_UNITS / 2,
		top: Math.min(fromY, toY),
		width: ROUTE_LINE_UNITS,
		height: Math.abs(toY - fromY),
		origin: toY >= fromY ? 'top' : 'bottom',
		delay,
		tile: 0
	};
}

function withDotSpacing(segments: RouteSegment[]): RouteSegment[] {
	return segments.map((segment) => {
		const length = segment.axis === 'h' ? segment.width : segment.height;
		return {
			...segment,
			delay: 0,
			tile: Math.round((DOT_SPACING_UNITS / length) * 10000) / 100
		};
	});
}

function boardGeo(
	layout: PathLayout,
	start: [number, number],
	goal: [number, number],
	startBadge: MapBadgePlacement,
	goalBadge: MapBadgePlacement,
	trace: RouteSegment[],
	dots: RouteSegment[]
): PathBoardGeo {
	return {
		start,
		goal,
		startPct: [unitsToPct(start[0]), unitsToPct(start[1])],
		goalPct: [unitsToPct(goal[0]), unitsToPct(goal[1])],
		startBadge,
		goalBadge,
		trace,
		dots: withDotSpacing(dots)
	};
}

/**
 * Start/goal markers come straight from the shared PathArt layouts; the trace
 * runs from the blue start dot along the fork (turning at the junction on the
 * two turn layouts) to the green goal dot. Dotted trail bars are trimmed so
 * they sit between the two markers.
 */
export const PATH_BOARD_GEO: Record<PathLayout, PathBoardGeo> = {
	'straight-right': boardGeo(
		'straight-right',
		[36, 80],
		[124, 80],
		{ x: 22.5, y: 31, tip: 'down' },
		{ x: 77.5, y: 31, tip: 'down' },
		[hBar(36, 124, 80)],
		[hBar(48, 112, 80)]
	),
	'straight-left': boardGeo(
		'straight-left',
		[124, 80],
		[36, 80],
		{ x: 77.5, y: 31, tip: 'down' },
		{ x: 22.5, y: 31, tip: 'down' },
		[hBar(124, 36, 80)],
		[hBar(112, 48, 80)]
	),
	'straight-down': boardGeo(
		'straight-down',
		[80, 36],
		[80, 124],
		{ x: 21, y: 22.5, tip: 'right' },
		{ x: 79, y: 78, tip: 'left' },
		[vBar(36, 124, 80)],
		[vBar(48, 112, 80)]
	),
	'turn-right': boardGeo(
		'turn-right',
		[80, 34],
		[126, 92],
		{ x: 21, y: 20, tip: 'right' },
		{ x: 78.75, y: 83, tip: 'up' },
		[vBar(34, 92, 80, 0), hBar(80, 126, 92, 360)],
		[vBar(46, 92, 80), hBar(80, 114, 92)]
	),
	'turn-left': boardGeo(
		'turn-left',
		[80, 34],
		[34, 92],
		{ x: 79, y: 20, tip: 'left' },
		{ x: 21.25, y: 83, tip: 'up' },
		[vBar(34, 92, 80, 0), hBar(80, 34, 92, 360)],
		[vBar(46, 92, 80), hBar(80, 46, 92)]
	),
	'T-pick-right': boardGeo(
		'T-pick-right',
		[36, 80],
		[124, 80],
		{ x: 21, y: 31, tip: 'down' },
		{ x: 79, y: 31, tip: 'down' },
		[hBar(36, 124, 80)],
		[hBar(48, 112, 80)]
	)
};

function inUnits(value: number): boolean {
	return Number.isFinite(value) && value >= 0 && value <= MAP_UNITS;
}

/** Validates the guidance geometry for all six shared layouts at module load. */
export function validatePathGeo(geo: Record<PathLayout, PathBoardGeo> = PATH_BOARD_GEO): void {
	for (const layout of TRAY_LAYOUTS) {
		const entry = geo[layout];
		if (!entry) throw new Error(`Missing map guidance geometry for layout ${layout}`);
		const answer: PathDir = LAYOUT_ANSWER[layout];
		const exitX = answer === 'left' ? 'low' : answer === 'right' ? 'high' : 'mid';
		if (exitX === 'low' && entry.goal[0] >= entry.start[0]) {
			throw new Error(`Layout ${layout} answers ${answer} but its goal is not left of start`);
		}
		if (exitX === 'high' && entry.goal[0] <= entry.start[0]) {
			throw new Error(`Layout ${layout} answers ${answer} but its goal is not right of start`);
		}
		if (answer === 'down' && entry.goal[1] <= entry.start[1]) {
			throw new Error(`Layout ${layout} answers ${answer} but its goal is not below start`);
		}
		for (const segment of [...entry.trace, ...entry.dots]) {
			if (
				!Number.isFinite(segment.left) ||
				!Number.isFinite(segment.top) ||
				segment.width <= 0 ||
				segment.height <= 0 ||
				segment.left < 0 ||
				segment.top < 0 ||
				!inUnits(segment.left + segment.width) ||
				!inUnits(segment.top + segment.height)
			) {
				throw new Error(`Layout ${layout} has a guidance bar outside the 160×160 map`);
			}
		}
		if (entry.trace.length === 0 || entry.dots.length === 0) {
			throw new Error(`Layout ${layout} needs trace and dotted trail bars`);
		}
		if (!entry.trace.some((segment) => segment.axis === (answer === 'down' ? 'v' : 'h'))) {
			throw new Error(`Layout ${layout} trace does not cover the ${answer} exit`);
		}
		for (const [name, badge] of [
			['start', entry.startBadge],
			['goal', entry.goalBadge]
		] as const) {
			if (
				!Number.isFinite(badge.x) ||
				!Number.isFinite(badge.y) ||
				badge.x < 8 ||
				badge.x > 92 ||
				badge.y < 8 ||
				badge.y > 92
			) {
				throw new Error(`Layout ${layout} ${name} badge is outside the map frame`);
			}
		}
		if (
			Math.abs(entry.startBadge.x - entry.goalBadge.x) < 12 &&
			Math.abs(entry.startBadge.y - entry.goalBadge.y) < 12
		) {
			throw new Error(`Layout ${layout} START and GOAL badges overlap`);
		}
	}
}

validatePathGeo();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
