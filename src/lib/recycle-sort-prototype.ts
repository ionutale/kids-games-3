/**
 * THROWAWAY PROTOTYPE — Recycle sort redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are dealt + validated
 * against RECYCLE_LEVELS + pickRounds + ITEM_BIN:
 *   A Park sorting station (ss-) — sunny park, three big floor bins to tap.
 *   B Conveyor belt sorter (cb-) — recycling plant, item rides the belt, three chute levers.
 *   C Bunny's recycling truck (tk-) — sunny street, three curbside crates to load.
 * Reuses only the shared RecycleArt, BunnyFace (face.happy), FruitArt (apple +
 * watermelon win card) and Confetti. No new art keys or messages. Never merged.
 */
import {
	ITEM_BIN,
	MAX_RECYCLE_LEVEL,
	RECYCLE_LEVELS,
	RECYCLE_ROUNDS,
	getRecycleLevel,
	pickRounds,
	type BinId,
	type RecycleItem,
	type RecycleLevelConfig,
	type RecycleRound
} from './recycle-sort.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'ss' | 'cb' | 'tk';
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
		prefix: 'ss',
		label: 'Park sorting station',
		tagline: 'Tap the big park bin that matches the item',
		subtitle:
			'A sunny park sorting station with trees, clouds, flowers and Bunny as park helper. Tap the big coloured floor bin that matches the item.',
		doneTitle: 'Sorting station complete!',
		doneSubtitle: 'Every item went in the right bin.',
		helperIdle: 'Look at the item, then tap its bin at the sorting station.',
		helperWrong: 'Not that bin — look at the item and try again!'
	},
	{
		key: 'B',
		prefix: 'cb',
		label: 'Conveyor belt sorter',
		tagline: 'Tap a chute lever to send the item down the right belt',
		subtitle:
			'A busy recycling plant with a moving conveyor belt, spinning gears, pipes and Bunny as operator. Pull the chute lever that matches the item on the belt.',
		doneTitle: 'Belt sorted!',
		doneSubtitle: 'Every item went down the right chute.',
		helperIdle: 'Watch the item on the belt, then pull its chute lever.',
		helperWrong: 'Wrong chute — watch the item and try again!'
	},
	{
		key: 'C',
		prefix: 'tk',
		label: "Bunny's recycling truck",
		tagline: 'Tap the curbside crate to load the right truck bin',
		subtitle:
			"A sunny street with Bunny's recycling truck and three curbside crates. Tap the crate that matches the item waiting on the kerb.",
		doneTitle: 'Truck loaded!',
		doneSubtitle: 'Every item is ready for recycling.',
		helperIdle: "Tap the curbside crate that matches Bunny's item.",
		helperWrong: 'Not that crate — check the item and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_ITEMS: RecycleItem[] = [
	'newspaper',
	'cardboard',
	'bottle',
	'cup',
	'banana',
	'wrapper'
];

export const DEMO_BINS: BinId[] = ['paper', 'plastic', 'trash'];

export const TOTAL_HONEY_PIPS = RECYCLE_ROUNDS;

export interface RecycleDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	item: RecycleItem;
	answer: BinId;
	options: BinId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), taken from a seeded pickRounds deal. */
const DEMO_SPECS: Array<{
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	expectItem: RecycleItem;
	expectAnswer: BinId;
}> = [
	{ id: 1, level: 1, seed: 1, roundIndex: 0, expectItem: 'newspaper', expectAnswer: 'paper' },
	{ id: 2, level: 4, seed: 1, roundIndex: 0, expectItem: 'wrapper', expectAnswer: 'trash' },
	{ id: 3, level: 7, seed: 2, roundIndex: 1, expectItem: 'bottle', expectAnswer: 'plastic' },
	{ id: 4, level: 10, seed: 4, roundIndex: 0, expectItem: 'banana', expectAnswer: 'trash' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sameBins(a: BinId[], b: BinId[]): boolean {
	return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

function validateDeal(
	config: RecycleLevelConfig,
	deal: RecycleRound[],
	id: number,
	seed: number
): void {
	if (deal.length !== RECYCLE_ROUNDS) {
		throw new Error(
			`Board ${id}: seed ${seed} dealt ${deal.length} rounds, expected ${RECYCLE_ROUNDS}`
		);
	}
	const pool = config.items.filter((item) => config.bins.includes(ITEM_BIN[item]));
	for (const [index, round] of deal.entries()) {
		if (!config.items.includes(round.item) || !pool.includes(round.item)) {
			throw new Error(
				`Board ${id}: deal round ${index + 1} item ${round.item} is outside the level`
			);
		}
		if (!config.bins.includes(round.answer)) {
			throw new Error(
				`Board ${id}: deal round ${index + 1} answer ${round.answer} is not a level bin`
			);
		}
		if (round.answer !== ITEM_BIN[round.item]) {
			throw new Error(
				`Board ${id}: deal round ${index + 1} answer ${round.answer} disagrees with ITEM_BIN[${round.item}]`
			);
		}
		if (
			round.options.length !== config.bins.length ||
			new Set(round.options).size !== config.bins.length ||
			!sameBins(round.options, config.bins)
		) {
			throw new Error(
				`Board ${id}: deal round ${index + 1} options [${round.options.join(', ')}] do not match the level bins`
			);
		}
	}
}

function buildDemoBoard(spec: (typeof DEMO_SPECS)[number]): RecycleDemoBoard {
	const config = getRecycleLevel(spec.level);
	if (!config || RECYCLE_LEVELS.find((entry) => entry.level === spec.level) !== config) {
		throw new Error(`Missing RECYCLE_LEVELS entry for level ${spec.level}`);
	}
	if (spec.level < 1 || spec.level > MAX_RECYCLE_LEVEL) {
		throw new Error(`Level ${spec.level} is outside 1..${MAX_RECYCLE_LEVEL}`);
	}
	if (spec.roundIndex < 0 || spec.roundIndex >= RECYCLE_ROUNDS) {
		throw new Error(`Board ${spec.id}: roundIndex ${spec.roundIndex} is outside RECYCLE_ROUNDS`);
	}
	const deal = pickRounds(config, seeded(spec.seed));
	validateDeal(config, deal, spec.id, spec.seed);
	const round = deal[spec.roundIndex];
	if (!round) throw new Error(`Board ${spec.id}: missing dealt round ${spec.roundIndex + 1}`);
	if (round.item !== spec.expectItem) {
		throw new Error(
			`Board ${spec.id}: seeded deal round ${spec.roundIndex + 1} is ${round.item}, expected ${spec.expectItem}`
		);
	}
	if (round.answer !== spec.expectAnswer || ITEM_BIN[round.item] !== spec.expectAnswer) {
		throw new Error(
			`Board ${spec.id}: ${round.item} lands in ${round.answer}, expected ${spec.expectAnswer}`
		);
	}
	if (!config.bins.includes(round.answer)) {
		throw new Error(`Board ${spec.id}: ${round.answer} is not allowed at level ${config.level}`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		item: round.item,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · seed ${spec.seed} · round ${spec.roundIndex + 1} · ${round.item} → ${round.answer} · ${round.options.join('/')}`
	};
}

function buildDemoBoards(): RecycleDemoBoard[] {
	const boards = DEMO_SPECS.map(buildDemoBoard);
	if (boards.length !== TOTAL_DEMO_BOARDS || boards.length !== 4) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error(`Demo board ids must be 1,2,3,4 (got ${boards.map((b) => b.id).join()})`);
	}
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error(
			`Demo board levels must be 1,4,7,10 (got ${boards.map((b) => b.level).join()})`
		);
	}
	const answers = new Set(boards.map((b) => b.answer));
	const missing = DEMO_BINS.filter((bin) => !answers.has(bin));
	if (missing.length > 0) {
		throw new Error(`Demo boards must cover every bin, missing: ${missing.join(', ')}`);
	}
	if (!boards.some((b) => b.options.length === 2) || !boards.some((b) => b.options.length === 3)) {
		throw new Error('Demo boards must cover both 2-bin and 3-bin option sets');
	}
	if (!boards.every((b) => new Set(b.options).size === b.options.length)) {
		throw new Error('Demo board options must be unique');
	}
	if (!boards.every((b) => b.options.includes(b.answer) && b.answer === ITEM_BIN[b.item])) {
		throw new Error('Every demo board answer must sit in its options and follow ITEM_BIN');
	}
	return boards;
}

export const DEMO_BOARDS: RecycleDemoBoard[] = buildDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
