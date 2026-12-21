/**
 * THROWAWAY PROTOTYPE — Follow the path redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * PATH_LEVELS + PATH_ROUNDS + LAYOUT_ANSWER + pickRounds (seeded RNG):
 *   A Signpost compass garden (sg-) — wooden signposts placed up/down/left/right
 *     around the fork map in a sunny garden.
 *   B Stepping-stone river (sr-) — stepping stones across a river, 2×2 grid.
 *   C Campfire trail lanterns (cm-) — glowing lantern markers at a night camp.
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
	prefix: 'sg' | 'sr' | 'cm';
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
		label: 'Signpost compass garden',
		tagline: 'Tap the signpost pointing the way around the trail map',
		subtitle:
			'A sunny garden crossroads with the fork map in a wooden frame and wooden signposts placed up, down, left and right around it. Tap the signpost that points toward the green goal.',
		doneTitle: 'Garden trail complete!',
		doneSubtitle: 'Every fork pointed the way to the goal.'
	},
	{
		key: 'B',
		prefix: 'sr',
		label: 'Stepping-stone river',
		tagline: 'Hop across the river on the stepping stone that points the way',
		subtitle:
			'A sunny river crossing with the fork map on a wooden stand and stepping stones laid across the water. Tap the stone whose arrow points toward the green goal.',
		doneTitle: 'River crossed!',
		doneSubtitle: 'Every stone pointed the way to the goal.'
	},
	{
		key: 'C',
		prefix: 'cm',
		label: 'Campfire trail lanterns',
		tagline: 'Tap the glowing trail lantern that points the way',
		subtitle:
			'A cozy night camp with a tent, campfire, glowing lanterns and the fork map by firelight. Tap the trail lantern whose arrow points toward the green goal.',
		doneTitle: 'Camp trail complete!',
		doneSubtitle: 'Every lantern pointed the way to the goal.'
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

function demoBoard(spec: DemoSpec): FollowPathDemoBoard {
	const config: PathLevelConfig | undefined = PATH_LEVELS.find(
		(entry) => entry.level === spec.level
	);
	if (!config) throw new Error(`Missing PATH_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== PATH_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${rounds.length} rounds for level ${spec.level}, expected ${PATH_ROUNDS}`
		);
	}
	const round: PathRound | undefined = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${spec.level} has no picked round at index ${spec.roundIndex}`);
	if (round.layout !== spec.expectLayout) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} dealt ${round.layout}, expected ${spec.expectLayout}`
		);
	}
	if (!config.layouts.includes(round.layout)) {
		throw new Error(`Level ${spec.level} does not allow layout ${round.layout}`);
	}
	if (LAYOUT_ANSWER[round.layout] !== round.answer) {
		throw new Error(`Layout ${round.layout} answer ${round.answer} disagrees with LAYOUT_ANSWER`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Round options for level ${spec.level} miss the answer ${round.answer}`);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`Level ${spec.level} round has ${round.options.length} options, expected ${config.optionCount}`
		);
	}
	if (new Set(round.options).size !== round.options.length) {
		throw new Error(`Level ${spec.level} round options repeat a direction`);
	}
	if (!round.options.every((dir) => ALL_DIRS.includes(dir))) {
		throw new Error(`Level ${spec.level} round options include an unknown direction`);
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

export const DEMO_BOARDS: FollowPathDemoBoard[] = DEMO_SPECS.map(demoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
