/**
 * THROWAWAY PROTOTYPE — Recycle sort redesign, round 2 (sorting station
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked "A Park sorting station". Round 2 iterates three genuinely
 * different takes on that same mechanics family over the same four demo boards,
 * which mirror the level ladder (levels 1, 4, 7 and 10) and are dealt +
 * validated against RECYCLE_LEVELS + pickRounds + ITEM_BIN:
 *   A Meadow morning tap        — bright morning park; tap a big floor bin (or drag the item to it).
 *   B Golden hour lift & place  — sunset park; tap the item to lift it, then tap its bin (or drag).
 *   C Lantern night drag & drop — twilight park; drag the glowing item into its lantern bin (or tap-select).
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
	prefix: 'mg' | 'gh' | 'nl';
	label: string;
	shortName: string;
	timeOfDay: string;
	interaction: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperPicked: string;
	helperWrong: string;
	/** B and C require the item to be lifted/selected before a bin tap answers. */
	pickFirst: boolean;
	/** All three support dragging the item onto a bin. */
	drag: boolean;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'mg',
		label: 'Meadow morning tap',
		shortName: 'Meadow tap',
		timeOfDay: 'Morning',
		interaction: 'Direct tap bin or drag item',
		tagline: 'Tap a big sunlit bin — or drag the item onto it',
		subtitle:
			'A bright morning park sorting station with a high sun, drifting clouds, picket fence, hills, trees, butterflies and Bunny as park helper. Tap the big floor bin that matches the item, or drag the item onto it.',
		doneTitle: 'Morning station sorted!',
		doneSubtitle: 'Every item went in the right meadow bin.',
		helperIdle: 'Look at the item, then tap its bin — or drag the item onto it.',
		helperPicked: 'Item lifted — drag it onto its bin.',
		helperWrong: 'Not that bin — look at the item and try again!',
		pickFirst: false,
		drag: true
	},
	{
		key: 'B',
		prefix: 'gh',
		label: 'Golden hour lift & place',
		shortName: 'Golden lift',
		timeOfDay: 'Golden hour',
		interaction: 'Lift item first, then tap bin or drag',
		tagline: 'Lift the item first, then tap its sunset bin',
		subtitle:
			'A warm golden-hour park with a low sunset sun, bunting lights, long shadows, silhouetted trees, a picnic blanket and Bunny. Tap the item to lift it, then tap its sunset bin — or drag the item straight onto a bin.',
		doneTitle: 'Sunset station sorted!',
		doneSubtitle: 'Every item is lifted and placed in the right bin.',
		helperIdle: 'Tap the item to pick it up, then tap its matching bin.',
		helperPicked: 'Item in hand! Now tap its matching bin.',
		helperWrong: 'Not that bin — tap another bin for the item you are holding!',
		pickFirst: true,
		drag: true
	},
	{
		key: 'C',
		prefix: 'nl',
		label: 'Lantern night drag & drop',
		shortName: 'Lantern drag',
		timeOfDay: 'Twilight',
		interaction: 'Drag item to glowing bin or select then tap',
		tagline: 'Drag the glowing item into its lantern bin',
		subtitle:
			'A twinkling twilight park with crescent moon, stars, fireflies, glowing lantern posts and Bunny. Drag the glowing item into the lantern bin that matches it — or tap the item, then tap its bin.',
		doneTitle: 'Lantern station sorted!',
		doneSubtitle: 'Every item glows in the right lantern bin.',
		helperIdle: 'Drag the glowing item into its lantern bin — or tap it first.',
		helperPicked: 'Item glowing! Now tap its matching lantern bin.',
		helperWrong: 'Wrong lantern — match the bin to the glowing item!',
		pickFirst: true,
		drag: true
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
	return boards;
}

/** Re-derives every demo board from RECYCLE_LEVELS + seeded pickRounds and throws on any mismatch. */
export function validateDemoBoards(boards: RecycleDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== DEMO_SPECS.length || boards.length !== 4) {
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
	for (const [index, board] of boards.entries()) {
		const spec = DEMO_SPECS[index];
		const config = getRecycleLevel(spec.level);
		if (!config) throw new Error(`Missing RECYCLE_LEVELS entry for level ${spec.level}`);
		const deal = pickRounds(config, seeded(spec.seed));
		validateDeal(config, deal, spec.id, spec.seed);
		const round = deal[spec.roundIndex];
		if (!round) throw new Error(`Board ${board.id}: missing seeded round ${spec.roundIndex + 1}`);
		if (
			board.id !== spec.id ||
			board.level !== spec.level ||
			board.seed !== spec.seed ||
			board.roundIndex !== spec.roundIndex ||
			board.item !== round.item ||
			board.item !== spec.expectItem ||
			board.answer !== round.answer ||
			board.answer !== spec.expectAnswer ||
			board.answer !== ITEM_BIN[board.item]
		) {
			throw new Error(`Board ${board.id}: does not match its seeded pickRounds deal`);
		}
		if (
			board.options.length !== round.options.length ||
			board.options.join() !== round.options.join()
		) {
			throw new Error(`Board ${board.id}: options [${board.options.join('/')}] do not match deal`);
		}
		if (
			!config.items.includes(board.item) ||
			!config.bins.includes(board.answer) ||
			!board.options.includes(board.answer) ||
			new Set(board.options).size !== board.options.length ||
			!sameBins(board.options, config.bins)
		) {
			throw new Error(`Board ${board.id}: item, answer or options are outside the level rules`);
		}
	}
	const answers = new Set(boards.map((b) => b.answer));
	const missing = DEMO_BINS.filter((bin) => !answers.has(bin));
	if (missing.length > 0) {
		throw new Error(`Demo boards must cover every bin, missing: ${missing.join(', ')}`);
	}
	if (!boards.some((b) => b.options.length === 2) || !boards.some((b) => b.options.length === 3)) {
		throw new Error('Demo boards must cover both 2-bin and 3-bin option sets');
	}
}

export const DEMO_BOARDS: RecycleDemoBoard[] = buildDemoBoards();
validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
