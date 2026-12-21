/**
 * THROWAWAY PROTOTYPE — Above and below redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * ABOVE_LEVELS + pickRounds + indexFor:
 *   A Orchard tree ladder (tl-) — tap the fruit on the orchard ladder.
 *   B Bunny's market lift (lf-) — call the lift floor in the named place.
 *   C Bunny's fruit crane (cr-) — move the basket ▲▼ and press Pick.
 * Reuses only the shared FruitArt (approved realistic fruit.* stickers),
 * BunnyFace (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	ABOVE_LEVELS,
	ABOVE_ROUNDS,
	MAX_ABOVE_LEVEL,
	getAboveLevel,
	indexFor,
	pickRounds,
	type AboveBelowLevelConfig,
	type AboveBelowRound,
	type VerticalSpot
} from './above-below.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tl' | 'lf' | 'cr';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'tl',
		label: 'Orchard tree ladder',
		tagline: 'Tap the fruit on the ladder: above, below or between',
		subtitle:
			'A sunny orchard with a leafy apple tree, a wooden ladder, hills, flowers, butterflies and Bunny as picker. Tap the fruit standing above, below or between on the ladder.',
		helperIdle: 'Tap the fruit on the ladder in the named place.',
		helperWrong: 'Not that one — look up and down the ladder and try again!'
	},
	{
		key: 'B',
		prefix: 'lf',
		label: "Bunny's market lift",
		tagline: 'Call the lift floor with the fruit above, below or between',
		subtitle:
			'A cosy market hall with a striped awning, a wooden lift shaft, a pulley, three shelf floors and Bunny as lift attendant. Tap the lift floor where the fruit is above, below or between.',
		helperIdle: 'Tap the lift floor in the named place.',
		helperWrong: 'Not that floor — check the lift column and try again!'
	},
	{
		key: 'C',
		prefix: 'cr',
		label: "Bunny's fruit crane",
		tagline: 'Move the basket ▲▼ then press Pick to grab the fruit above, below or between',
		subtitle:
			"A toy claw crane in Bunny's playroom with fairy bulbs, a glass cabinet and a moving honey basket. Move the basket up or down to the named place, then press Pick to grab that fruit.",
		helperIdle: 'Move the basket to the named place, then press Pick.',
		helperWrong: 'Not that spot — move the basket and press Pick again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow badge shown on the chosen fruit for each named place. */
export const SPOT_ARROW: Record<VerticalSpot, string> = {
	above: '↑',
	below: '↓',
	between: '↕'
};

/** The 10 approved shared fruit stickers (8 feed the stacks, apple + watermelon win card). */
export const DEMO_FRUITS: FruitId[] = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

export const TOTAL_HONEY_PIPS = ABOVE_ROUNDS;

export interface DemoSpec {
	id: number;
	level: number;
	ask: VerticalSpot;
	seed: number;
}

/** One board per mirror level (1, 4, 7, 10), each a real seeded pickRounds round. */
export const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, ask: 'above', seed: 7 },
	{ id: 2, level: 4, ask: 'below', seed: 2 },
	{ id: 3, level: 7, ask: 'between', seed: 4 },
	{ id: 4, level: 10, ask: 'above', seed: 6 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

export interface AboveBelowDemoBoard {
	id: number;
	level: number;
	items: FruitId[];
	ask: VerticalSpot;
	answerIndex: number;
	seed: number;
	label: string;
}

/** Small deterministic PRNG (mulberry32) so the demo boards never drift. */
export function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function boardLabel(spec: {
	level: number;
	ask: VerticalSpot;
	answerIndex: number;
	items: FruitId[];
}): string {
	return `Level ${spec.level} · ${spec.items.join('/')} · ${spec.ask} → #${spec.answerIndex + 1}`;
}

function buildDemoBoard(spec: DemoSpec): AboveBelowDemoBoard {
	const config: AboveBelowLevelConfig | undefined = getAboveLevel(spec.level);
	if (!config) throw new Error(`Missing ABOVE_LEVELS entry for level ${spec.level}`);
	if (!config.asks.includes(spec.ask)) {
		throw new Error(`Level ${spec.level} does not ask for ${spec.ask}`);
	}
	const rounds = pickRounds(config, seededRandom(spec.seed));
	const picked: AboveBelowRound | undefined = rounds.find((round) => round.ask === spec.ask);
	if (!picked) {
		throw new Error(`Seed ${spec.seed} on level ${spec.level} never asks for ${spec.ask}`);
	}
	if (picked.items.length !== 3 || new Set(picked.items).size !== 3) {
		throw new Error(`Seed ${spec.seed} on level ${spec.level} did not deal 3 distinct fruits`);
	}
	if (!picked.items.every((fruit) => config.fruits.includes(fruit))) {
		throw new Error(
			`Seed ${spec.seed} on level ${spec.level} dealt a fruit outside ${config.fruits.join('/')}`
		);
	}
	if (picked.answerIndex !== indexFor(spec.ask)) {
		throw new Error(
			`Ask ${spec.ask} should answer #${indexFor(spec.ask) + 1}, got #${picked.answerIndex + 1}`
		);
	}
	const items = [...picked.items];
	return {
		id: spec.id,
		level: config.level,
		items,
		ask: spec.ask,
		answerIndex: picked.answerIndex,
		seed: spec.seed,
		label: boardLabel({
			level: config.level,
			items,
			ask: spec.ask,
			answerIndex: picked.answerIndex
		})
	};
}

export const DEMO_BOARDS: AboveBelowDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

/** Independent re-check of DEMO_BOARDS against ABOVE_LEVELS + pickRounds + indexFor. */
export function validateDemoBoards(): string[] {
	const issues: string[] = [];
	if (MAX_ABOVE_LEVEL !== 10) issues.push(`MAX_ABOVE_LEVEL is ${MAX_ABOVE_LEVEL}, expected 10`);
	if (ABOVE_ROUNDS !== 3) issues.push(`ABOVE_ROUNDS is ${ABOVE_ROUNDS}, expected 3`);
	if (ABOVE_LEVELS.length !== 10) {
		issues.push(`ABOVE_LEVELS has ${ABOVE_LEVELS.length} levels, expected 10`);
	}
	if (TOTAL_DEMO_BOARDS !== 4) issues.push(`TOTAL_DEMO_BOARDS is ${TOTAL_DEMO_BOARDS}, expected 4`);
	if (DEMO_BOARDS.length !== TOTAL_DEMO_BOARDS) issues.push('DEMO_BOARDS length mismatch');
	const levels = DEMO_SPECS.map((spec) => spec.level);
	if (levels.join() !== '1,4,7,10') {
		issues.push(`mirror levels are ${levels.join()}, expected 1,4,7,10`);
	}
	if (new Set(DEMO_SPECS.map((spec) => spec.ask)).size !== 3) {
		issues.push('demo boards must cover all three asks');
	}
	for (const [index, spec] of DEMO_SPECS.entries()) {
		const board = DEMO_BOARDS[index];
		const config = getAboveLevel(spec.level);
		if (!board || !config) {
			issues.push(`board ${spec.id}: missing board or config`);
			continue;
		}
		const rounds = pickRounds(config, seededRandom(spec.seed));
		const picked = rounds.find((round) => round.ask === spec.ask);
		if (!picked) {
			issues.push(`board ${spec.id}: seed ${spec.seed} never asks for ${spec.ask}`);
			continue;
		}
		if (!config.asks.includes(spec.ask)) {
			issues.push(`board ${spec.id}: level ${spec.level} disallows ${spec.ask}`);
		}
		if (picked.items.length !== 3 || new Set(picked.items).size !== 3) {
			issues.push(`board ${spec.id}: not 3 distinct fruits`);
		}
		if (!picked.items.every((fruit) => config.fruits.includes(fruit))) {
			issues.push(`board ${spec.id}: fruit outside level`);
		}
		if (picked.answerIndex !== indexFor(spec.ask)) {
			issues.push(`board ${spec.id}: answerIndex does not follow indexFor`);
		}
		if (board.items.join() !== picked.items.join()) {
			issues.push(`board ${spec.id}: items drifted from pickRounds`);
		}
		if (board.ask !== picked.ask || board.ask !== spec.ask) {
			issues.push(`board ${spec.id}: ask drifted`);
		}
		if (board.answerIndex !== picked.answerIndex) {
			issues.push(`board ${spec.id}: answerIndex drifted`);
		}
		if (board.level !== config.level) issues.push(`board ${spec.id}: level drifted`);
	}
	return issues;
}

export const DEMO_BOARD_ISSUES: string[] = validateDemoBoards();
if (DEMO_BOARD_ISSUES.length > 0) {
	throw new Error(`Invalid demo boards: ${DEMO_BOARD_ISSUES.join('; ')}`);
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}
