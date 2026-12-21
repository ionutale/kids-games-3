/**
 * THROWAWAY PROTOTYPE — Hungry or thirsty redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * HUNGRY_THIRSTY_LEVELS + pickRounds + CUE_ANSWER with a seeded shuffle:
 *   A Picnic plate (pp-) — gingham picnic blanket, cue on a plate, two answer plates.
 *   B Café counter drag (cc-) — sunny café counter, drag the cue into two crates.
 *   C Meal dial (dl-) — breakfast table, cue inside a round two-half dial.
 * Reuses only shared HungryThirstyArt (6 existing cue arts), FruitArt (apple +
 * watermelon win card), BunnyFace (face.happy) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	CUE_ANSWER,
	HUNGRY_THIRSTY_LEVELS,
	HUNGRY_THIRSTY_ROUNDS,
	MAX_HUNGRY_THIRSTY_LEVEL,
	getHungryThirstyLevel,
	pickRounds,
	type HungryThirstyCue,
	type HungryThirstyId,
	type HungryThirstyLevelConfig,
	type HungryThirstyRound
} from './hungry-thirsty.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pp' | 'cc' | 'dl';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'pp',
		label: 'Picnic plate',
		tagline: 'Tap the snack plate or the drink plate that matches the cue',
		subtitle:
			'A sunny gingham picnic blanket with a hamper, flowers, butterflies and Bunny as guest. The cue sits on a plate in the middle — tap the snack plate for food or the drink plate for a drink.',
		helperIdle: 'Food → tap the snack plate. Drink → tap the drink plate.',
		helperWrong: 'Not that one — is it food or a drink? Try again!'
	},
	{
		key: 'B',
		prefix: 'cc',
		label: 'Café counter drag',
		tagline: 'Drag the cue from the café counter into the snack crate or the drink crate',
		subtitle:
			"Bunny's café with a striped awning, bunting, a wooden counter and two crates. Drag the cue from the counter and drop it into the snack crate for food or the drink crate for a drink.",
		helperIdle: 'Drag the cue into the snack crate or the drink crate.',
		helperWrong: 'Wrong crate — drag it into the other crate!'
	},
	{
		key: 'C',
		prefix: 'dl',
		label: 'Meal dial',
		tagline: 'Tap the hungry half or the thirsty half of the round dial around the cue',
		subtitle:
			'A cozy breakfast table with a sunny window, curtains, a checkered cloth and warm steam. The cue sits in the middle of a round dial split into two halves — tap the half that matches.',
		helperIdle: 'Tap the hungry half for food, the thirsty half for a drink.',
		helperWrong: 'Not that half — food or drink? Try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** The 6 existing HungryThirstyArt cues, in source order, for the shared art tray. */
export const DEMO_CUES: HungryThirstyCue[] = ['apple', 'bread', 'cookie', 'water', 'juice', 'milk'];

/** The two possible answers, matching CUE_ANSWER values. */
export const DEMO_ANSWERS: HungryThirstyId[] = ['hungry', 'thirsty'];

/** The level ladder is 10 levels; the prototype keeps the real 3-round pip count. */
export const MAX_DEMO_LEVEL = MAX_HUNGRY_THIRSTY_LEVEL;
export const TOTAL_HONEY_PIPS = HUNGRY_THIRSTY_ROUNDS;

export interface HungryThirstyDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	cue: HungryThirstyCue;
	answer: HungryThirstyId;
	options: HungryThirstyId[];
	answerIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	cue: HungryThirstyCue;
	answer: HungryThirstyId;
}

/**
 * One board per mirror level (1, 4, 7, 10). Each spec names the real level, the
 * seeded pickRounds deal and which of its 3 rounds is shown, plus the cue and
 * answer the ladder currently produces — a rules change throws below.
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0, cue: 'apple', answer: 'hungry' },
	{ id: 2, level: 4, seed: 6, roundIndex: 0, cue: 'juice', answer: 'thirsty' },
	{ id: 3, level: 7, seed: 2, roundIndex: 1, cue: 'cookie', answer: 'hungry' },
	{ id: 4, level: 10, seed: 1, roundIndex: 2, cue: 'milk', answer: 'thirsty' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 shuffle source handed to pickRounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: DemoSpec): HungryThirstyDemoBoard {
	const config: HungryThirstyLevelConfig | undefined = getHungryThirstyLevel(spec.level);
	if (!config) throw new Error(`Missing HUNGRY_THIRSTY_LEVELS entry for level ${spec.level}`);
	if (!Number.isInteger(spec.roundIndex) || spec.roundIndex < 0) {
		throw new Error(`Board ${spec.id} needs a non-negative integer roundIndex`);
	}
	const rounds: HungryThirstyRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== HUNGRY_THIRSTY_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${rounds.length} rounds for level ${spec.level}, expected ${HUNGRY_THIRSTY_ROUNDS}`
		);
	}
	const picked = rounds[spec.roundIndex % rounds.length];
	if (!picked) throw new Error(`Board ${spec.id} has no round at index ${spec.roundIndex}`);
	if (!config.cues.includes(picked.cue)) {
		throw new Error(`Board ${spec.id}: cue ${picked.cue} is not in level ${config.level} cues`);
	}
	if (picked.cue !== spec.cue) {
		throw new Error(
			`Board ${spec.id}: level ${spec.level} seed ${spec.seed} dealt ${picked.cue}, expected ${spec.cue}`
		);
	}
	if (CUE_ANSWER[picked.cue] !== picked.answer) {
		throw new Error(
			`Board ${spec.id}: CUE_ANSWER[${picked.cue}] does not match pickRounds answer ${picked.answer}`
		);
	}
	if (picked.answer !== spec.answer) {
		throw new Error(
			`Board ${spec.id}: ${picked.cue} answers ${picked.answer}, expected ${spec.answer}`
		);
	}
	const options = picked.options;
	if (
		options.length !== DEMO_ANSWERS.length ||
		!DEMO_ANSWERS.every((value) => options.includes(value)) ||
		new Set(options).size !== DEMO_ANSWERS.length
	) {
		throw new Error(`Board ${spec.id}: options must be hungry + thirsty, got ${options.join('/')}`);
	}
	const answerIndex = options.indexOf(picked.answer);
	if (answerIndex < 0) {
		throw new Error(`Board ${spec.id}: answer ${picked.answer} is missing from its options`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		cue: picked.cue,
		answer: picked.answer,
		options: [...options],
		answerIndex,
		label: `Level ${config.level} · ${picked.cue} → ${picked.answer} · ${options.join(' / ')}`
	};
}

function validateDemoBoards(boards: HungryThirstyDemoBoard[]): HungryThirstyDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	const ids = boards.map((board) => board.id).join(',');
	if (ids !== '1,2,3,4') throw new Error(`Demo board ids must be 1,2,3,4, got ${ids}`);
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== '1,4,7,10')
		throw new Error(`Demo boards must mirror levels 1,4,7,10, got ${levels}`);
	for (const board of boards) {
		if (board.level < 1 || board.level > MAX_DEMO_LEVEL) {
			throw new Error(`Board ${board.id}: level ${board.level} is outside 1..${MAX_DEMO_LEVEL}`);
		}
		if (CUE_ANSWER[board.cue] !== board.answer) {
			throw new Error(`Board ${board.id}: ${board.cue} must answer ${CUE_ANSWER[board.cue]}`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Board ${board.id}: answerIndex does not point at ${board.answer}`);
		}
	}
	for (const answer of DEMO_ANSWERS) {
		if (!boards.some((board) => board.answer === answer)) {
			throw new Error(`Demo boards never ask for ${answer}`);
		}
	}
	const orders = new Set(boards.map((board) => board.options.join(',')));
	if (!orders.has('hungry,thirsty') || !orders.has('thirsty,hungry')) {
		throw new Error('Demo boards must cover both option orders');
	}
	const indexes = new Set(boards.map((board) => board.answerIndex));
	if (!indexes.has(0) || !indexes.has(1)) {
		throw new Error('Demo boards must cover the answer in both option positions');
	}
	if (new Set(boards.map((board) => board.cue)).size !== boards.length) {
		throw new Error('Demo boards should show four different cues');
	}
	return boards;
}

export const DEMO_BOARDS: HungryThirstyDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function cueArtLabel(cue: HungryThirstyCue): string {
	return `HungryThirstyArt · ${cue}`;
}

/** Re-exported so the prototype page can document rule linkage without importing twice. */
export const RULE_LEVEL_COUNT = HUNGRY_THIRSTY_LEVELS.length;
