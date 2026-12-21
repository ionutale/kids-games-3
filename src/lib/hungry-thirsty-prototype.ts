/**
 * THROWAWAY PROTOTYPE — Hungry or thirsty redesign, round 2 (Picnic plate iterations).
 *
 * Round 1 picked A — Picnic plate (cue on a round plate, two answer plates in
 * real option order). This round keeps that same mechanic and iterates three
 * interaction + sticker/UI takes over the same four demo boards, which mirror
 * the level ladder (levels 1, 4, 7 and 10) and are derived from
 * HUNGRY_THIRSTY_LEVELS + pickRounds + CUE_ANSWER with a seeded shuffle:
 *   A Golden lakeside picnic (gp-) — golden-hour lake picnic, ceramic plates;
 *                                    tap a plate or drag the cue plate onto it.
 *   B Orchard counter drag  (oc-) — bright orchard morning, wooden serving board
 *                                    and enamel plates; drag the cue onto a plate
 *                                    or tap a plate.
 *   C Twilight garden story (tg-) — lilac twilight garden hosted by Bunny with a
 *                                    speech bubble, fairy lights and scalloped
 *                                    plates; tap a plate (drag works too).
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

export interface PrototypeIteration {
	key: PrototypeMechanicKey;
	prefix: 'gp' | 'oc' | 'tg';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
	helperGood: string;
	howTo: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		prefix: 'gp',
		label: 'Golden lakeside picnic',
		tagline: 'Tap a ceramic plate — or drag the cue plate onto it — at a golden-hour lake picnic',
		subtitle:
			'Golden hour by the lake: a low amber sun, drifting clouds, a sailboat, cattails, red gingham, a wicker hamper, honey jar and glowing lantern bulbs. The cue sits on a ceramic plate in the middle — tap the matching snack plate or drink plate, or drag the cue plate onto it.',
		helperIdle:
			'Cue is on the middle plate. Tap the snack plate for food or the drink plate for a drink — or drag the cue plate onto it.',
		helperWrong: 'Not that plate — is the cue food or a drink? Try again!',
		helperGood: 'That plate matches the cue! Clear the plates for the next picnic round…',
		howTo: 'Tap the right plate — or drag the cue plate onto it',
		doneTitle: 'Golden lakeside picnic complete!',
		doneSubtitle: 'Every plate matched beside the shimmering lake.'
	},
	{
		key: 'B',
		prefix: 'oc',
		label: 'Orchard counter drag',
		tagline: 'Drag the cue off the wooden board onto the snack or drink plate — or tap a plate',
		subtitle:
			'Bright orchard morning: blue sky, apple trees, a picket fence, red gingham and a slatted wooden serving board. Drag the cue off the board and drop it onto the snack plate or the drink plate — or tap a plate — to match food or a drink.',
		helperIdle:
			'Drag the cue off the wooden board onto the snack plate (food) or the drink plate (drink) — or tap one.',
		helperWrong: 'Wrong plate — drag the cue onto the other plate or tap it. Try again!',
		helperGood: 'Dropped on the right plate! Clear the board for the next orchard round…',
		howTo: 'Drag the cue off the board onto a plate — or tap a plate',
		doneTitle: 'Orchard counter drag complete!',
		doneSubtitle: 'Every cue landed on its plate under the apple trees.'
	},
	{
		key: 'C',
		prefix: 'tg',
		label: 'Twilight garden story',
		tagline: 'Tap the snack plate or the drink plate under fairy lights while Bunny hosts',
		subtitle:
			'Lilac twilight in a flowering garden: crescent moon, twinkling stars, drifting fireflies, glowing fairy lights and a polka teapot. Bunny hosts from the blanket and asks the question in a speech bubble — tap the matching scalloped snack plate or drink plate.',
		helperIdle:
			'Read Bunny’s bubble, then tap the snack plate for food or the drink plate for a drink.',
		helperWrong: 'Not that plate — Bunny asks again: food or a drink? Try again!',
		helperGood: 'Bunny cheers — that plate matches the cue! A new story round begins…',
		howTo: 'Tap the right scalloped plate',
		doneTitle: 'Twilight garden story complete!',
		doneSubtitle: 'Bunny lit the lanterns — every plate matched.'
	}
];

/** Round-1 name kept as an alias so the page reads naturally next to the earlier prototype. */
export const PROTOTYPE_MECHANICS = PROTOTYPE_ITERATIONS;

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_ITERATIONS.map((item) => item.key);

/** Scene decoration counts, shared by markup and checks. */
export const LAKESIDE_LANTERNS = 6;
export const LAKESIDE_REEDS = 5;
export const LAKESIDE_LILY_PADS = 3;
export const ORCHARD_TREE_APPLES = 4;
export const TWILIGHT_STARS = 12;
export const TWILIGHT_BULBS = 9;
export const TWILIGHT_FIREFLIES = 6;
export const TWILIGHT_BLOSSOMS = 5;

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
	if (spec.roundIndex >= HUNGRY_THIRSTY_ROUNDS) {
		throw new Error(
			`Board ${spec.id}: roundIndex ${spec.roundIndex} is outside 0..${HUNGRY_THIRSTY_ROUNDS - 1}`
		);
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

/**
 * Fail loudly at module load if a demo board drifts from the real rules: wrong
 * board count/ids, wrong ladder levels, a cue whose CUE_ANSWER disagrees, an
 * answerIndex that misses its answer, repeated cues, or missing option orders /
 * answer positions.
 */
export function validateDemoBoards(boards: HungryThirstyDemoBoard[]): HungryThirstyDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	const ids = boards.map((board) => board.id).join(',');
	if (ids !== '1,2,3,4') throw new Error(`Demo board ids must be 1,2,3,4, got ${ids}`);
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== '1,4,7,10')
		throw new Error(`Demo boards must mirror levels 1,4,7,10, got ${levels}`);
	for (const board of boards) {
		const config = HUNGRY_THIRSTY_LEVELS.find((entry) => entry.level === board.level);
		if (!config) throw new Error(`Board ${board.id}: level ${board.level} is not in the ladder`);
		if (board.level < 1 || board.level > MAX_DEMO_LEVEL) {
			throw new Error(`Board ${board.id}: level ${board.level} is outside 1..${MAX_DEMO_LEVEL}`);
		}
		if (!config.cues.includes(board.cue)) {
			throw new Error(`Board ${board.id}: ${board.cue} is not in level ${board.level} cues`);
		}
		if (CUE_ANSWER[board.cue] !== board.answer) {
			throw new Error(`Board ${board.id}: ${board.cue} must answer ${CUE_ANSWER[board.cue]}`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Board ${board.id}: answerIndex does not point at ${board.answer}`);
		}
		if (!DEMO_ANSWERS.every((value) => board.options.includes(value))) {
			throw new Error(
				`Board ${board.id}: options ${board.options.join('/')} must be hungry + thirsty`
			);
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

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export const iterationConfig = mechanicConfig;

export function cueArtLabel(cue: HungryThirstyCue): string {
	return `HungryThirstyArt · ${cue}`;
}

/** English chrome word for the scene-side plate note: food or drink. */
export function cueKind(cue: HungryThirstyCue): 'food' | 'drink' {
	return CUE_ANSWER[cue] === 'hungry' ? 'food' : 'drink';
}

/** English chrome word for an answer option: hungry → food, thirsty → drink. */
export function optionKind(option: HungryThirstyId): 'food' | 'drink' {
	return option === 'hungry' ? 'food' : 'drink';
}

/** Re-exported so the prototype page can document rule linkage without importing twice. */
export const RULE_LEVEL_COUNT = HUNGRY_THIRSTY_LEVELS.length;
