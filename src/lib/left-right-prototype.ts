/**
 * THROWAWAY PROTOTYPE — Left or right redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * LEFT_RIGHT_LEVELS + pickRounds:
 *   A Meadow path fork (mf-) — sunny meadow, signpost cue, two stone paths.
 *   B Market crate sort (mk-) — market stall, stall sign cue, two wooden crates.
 *   C Moonlit rocket launch (rk-) — night sky, rocket screen cue, two launch pads.
 * Reuses only the shared LeftRightArt, FruitArt (apple + watermelon stickers),
 * BunnyFace (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	LEFT_RIGHT_LEVELS,
	LEFT_RIGHT_ROUNDS,
	MAX_LEFT_RIGHT_LEVEL,
	getLeftRightLevel,
	pickRounds,
	type CueKind,
	type LeftRightLevelConfig,
	type LeftRightRound,
	type SideId
} from './left-right.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'mf' | 'mk' | 'rk';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	helperGood: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'mf',
		label: 'Meadow path fork',
		tagline: 'Tap the left or right path that matches the cue',
		subtitle:
			'A sunny meadow with a wooden signpost, hills, flowers and Bunny as guide. Read the arrow or side cue on the sign, then tap the matching path on the left or right.',
		doneTitle: 'Meadow paths complete!',
		doneSubtitle: 'You followed every cue the right way.',
		helperIdle: 'Read the cue on the signpost — tap the left or right path.',
		helperWrong: 'Not that one — look which way the cue points and try again!',
		helperGood: 'Yes!'
	},
	{
		key: 'B',
		prefix: 'mk',
		label: 'Market crate sort',
		tagline: 'Tap the left or right crate on the market counter',
		subtitle:
			'A sunny market stall with a striped awning, bunting and Bunny as shopkeeper. Read the cue on the stall sign, then tap the matching crate on the left or right.',
		doneTitle: 'Market crates sorted!',
		doneSubtitle: 'Every crate went the right way.',
		helperIdle: 'Read the cue on the stall sign — tap the left or right crate.',
		helperWrong: 'Not that one — check the cue and tap the matching crate!',
		helperGood: 'Yes!'
	},
	{
		key: 'C',
		prefix: 'rk',
		label: 'Moonlit rocket launch',
		tagline: "Tap the left or right launch pad under Bunny's rocket",
		subtitle:
			'A starry night sky with a moon, twinkling stars, Bunny as astronaut and a little rocket. Read the cue on the rocket screen, then tap the matching launch pad on the left or right.',
		doneTitle: 'Rocket launched!',
		doneSubtitle: "You read every cue and launched Bunny's rocket.",
		helperIdle: 'Read the cue on the rocket screen — tap the left or right launch pad.',
		helperWrong: 'Not that one — check the rocket screen and try the other pad!',
		helperGood: 'Yes!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow glyph shown beside the cue side in the state panel and option badges. */
export const SIDE_ARROW: Record<SideId, string> = {
	left: '←',
	right: '→'
};

/** Shared LeftRightArt cue kinds for the tray. */
export const DEMO_CUES: Array<{
	id: string;
	side: SideId;
	cue: CueKind;
	subtle: boolean;
	label: string;
}> = [
	{ id: 'arrow-left', side: 'left', cue: 'arrow', subtle: false, label: 'arrow ←' },
	{ id: 'arrow-right', side: 'right', cue: 'arrow', subtle: false, label: 'arrow →' },
	{ id: 'side-left', side: 'left', cue: 'side', subtle: false, label: 'side ←' },
	{ id: 'side-right', side: 'right', cue: 'side', subtle: false, label: 'side →' },
	{ id: 'subtle-arrow-left', side: 'left', cue: 'arrow', subtle: true, label: 'subtle arrow ←' },
	{ id: 'subtle-side-right', side: 'right', cue: 'side', subtle: true, label: 'subtle side →' }
];

export const TOTAL_HONEY_PIPS = LEFT_RIGHT_ROUNDS;

export interface LeftRightDemoBoard extends LeftRightRound {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	answerOptionIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
}

/** One representative round per mirror level (1, 4, 7, 10), dealt by pickRounds. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0 },
	{ id: 2, level: 4, seed: 2, roundIndex: 1 },
	{ id: 3, level: 7, seed: 1, roundIndex: 1 },
	{ id: 4, level: 10, seed: 1, roundIndex: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 so the demo boards are the same for every child/run. */
export function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function demoBoardLabel(round: LeftRightRound, level: number): string {
	return `Level ${level} · ${round.cue} ${SIDE_ARROW[round.side]}${round.subtle ? ' · subtle' : ''}`;
}

export function demoBoardSummary(board: LeftRightDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.cue} ${board.side} / options ${board.options.join(', ')} / subtle ${board.subtle}`;
}

function demoBoard(spec: DemoSpec, levels: LeftRightLevelConfig[]): LeftRightDemoBoard {
	const config = levels.find((entry) => entry.level === spec.level);
	if (!config) throw new Error(`Missing LEFT_RIGHT_LEVELS entry for level ${spec.level}`);
	if (spec.level < 1 || spec.level > MAX_LEFT_RIGHT_LEVEL) {
		throw new Error(`Demo level ${spec.level} is outside 1–${MAX_LEFT_RIGHT_LEVEL}`);
	}
	const rounds = pickRounds(config, seededRandom(spec.seed));
	if (rounds.length !== LEFT_RIGHT_ROUNDS) {
		throw new Error(
			`Level ${spec.level} dealt ${rounds.length} rounds, expected ${LEFT_RIGHT_ROUNDS}`
		);
	}
	const round = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	if (!config.cues.includes(round.cue)) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} cue ${round.cue} is not allowed`);
	}
	if (!config.sides.includes(round.side) || round.answer !== round.side) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} side ${round.side} is invalid`);
	}
	if (round.options.join() !== 'left,right' && round.options.join() !== 'right,left') {
		throw new Error(
			`Level ${spec.level} round ${spec.roundIndex} options are not a left/right pair`
		);
	}
	if (round.subtle !== config.subtle) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} subtle flag differs from config`);
	}
	const answerOptionIndex = round.options.indexOf(round.answer);
	if (answerOptionIndex < 0) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} answer missing from options`);
	}
	return {
		...round,
		id: spec.id,
		level: spec.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		answerOptionIndex,
		label: demoBoardLabel(round, spec.level)
	};
}

export const DEMO_BOARDS: LeftRightDemoBoard[] = DEMO_SPECS.map((spec) =>
	demoBoard(spec, LEFT_RIGHT_LEVELS)
);

/** Validates every demo board against the live rules lib; returns human-readable notes. */
export function validateDemoBoards(levels: LeftRightLevelConfig[] = LEFT_RIGHT_LEVELS): string[] {
	return DEMO_BOARDS.map((board) => {
		const config = getLeftRightLevel(board.level);
		if (!config || !levels.some((entry) => entry.level === board.level)) {
			throw new Error(`Demo board ${board.id} has no level config`);
		}
		const fresh = demoBoard(
			{ id: board.id, level: board.level, seed: board.seed, roundIndex: board.roundIndex },
			levels
		);
		if (
			fresh.cue !== board.cue ||
			fresh.side !== board.side ||
			fresh.answer !== board.answer ||
			fresh.options.join() !== board.options.join() ||
			fresh.subtle !== board.subtle ||
			fresh.answerOptionIndex !== board.answerOptionIndex
		) {
			throw new Error(`Demo board ${board.id} drifted from pickRounds output`);
		}
		return demoBoardSummary(board);
	});
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
