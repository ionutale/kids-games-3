/**
 * THROWAWAY PROTOTYPE — Brush your teeth redesign, round 2 (step shelf
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked "A Sink-side step shelf" (tap the next shuffled step card on
 * the wooden shelf, in order). Round 2 iterates three takes on that same
 * mechanic over the same four demo boards, which mirror the level ladder
 * (levels 1, 4, 7 and 10) and are validated at module load against
 * BRUSH_LEVELS + dealBrushSteps + isNextBrushStep + keepsBrushOrder:
 *   A Sunbeam sink shelf   (sa-) — morning light: tap a card or drag it onto the sink.
 *   B Twilight glow shelf  (tg-) — evening glow: tap a tile and it flies to the routine rail.
 *   C Starry sticker shelf (ns-) — night: pick a puffy sticker, then stick it in the next slot.
 * Reuses only the shared BrushArt (6 inline step icons), BunnyFace
 * (face.happy), FruitArt (fruit.apple / fruit.watermelon), Confetti and
 * LumiSun. No new art keys, no generated stickers, no new messages.
 * Never merged.
 */
import {
	BRUSH_LEVELS,
	BRUSH_ORDER,
	MAX_BRUSH_LEVEL,
	dealBrushSteps,
	getBrushLevel,
	isNextBrushStep,
	keepsBrushOrder,
	type BrushLevelConfig,
	type ToothStepId
} from './brush-teeth.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sa' | 'tg' | 'ns';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperPick: string;
	helperWrong: string;
	/** Which input gestures this iteration accepts. */
	gestures: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sa',
		label: 'Sunbeam sink shelf',
		tagline: 'Drag or tap the next step card onto the sunny sink',
		subtitle:
			'A sunlit mint-tiled bathroom with a frosted window, sunbeams, a ceramic sink, faucet drops, a toothbrush cup and Bunny at the sink. Drag a shuffled step card onto the sink — or simply tap it — and it lands on the towel rail in routine order.',
		doneTitle: 'Sunbeam routine complete!',
		doneSubtitle: 'Every step card splashed onto the sink in the right order.',
		helperIdle: 'Tap the next step card — or drag it onto the sink.',
		helperPick: '',
		helperWrong: 'Not that one — check the next step and try again!',
		gestures: 'tap or drag onto the sink'
	},
	{
		key: 'B',
		prefix: 'tg',
		label: 'Twilight glow shelf',
		tagline: 'Tap the next glowing tile and it flies to the routine rail',
		subtitle:
			'A cosy twilight bathroom with glowing vanity bulbs, deep-teal tiles, a starry window, warm steam and Bunny in a towel. Tap a glossy step tile and watch it arc up to the routine rail above the mirror in order.',
		doneTitle: 'Twilight routine complete!',
		doneSubtitle: 'Every glowing tile flew to the routine rail in the right order.',
		helperIdle: 'Tap the next step tile and watch it fly to the routine rail.',
		helperPick: '',
		helperWrong: 'Not that one — follow the routine and try again!',
		gestures: 'tap only — the tile flies to the rail'
	},
	{
		key: 'C',
		prefix: 'ns',
		label: 'Starry sticker shelf',
		tagline: 'Pick a puffy sticker, then stick it in the next numbered shelf slot',
		subtitle:
			'A starry night bathroom with a moonlit window, nightlight glow, sink and Bunny ready for bed. Pick a puffy step sticker, then tap the next numbered shelf slot — or drag the sticker straight into it — to stick it in order.',
		doneTitle: 'Starry routine complete!',
		doneSubtitle: 'Every puffy sticker stuck in its numbered shelf slot in the right order.',
		helperIdle: 'Pick a step sticker, then tap the next numbered slot.',
		helperPick: 'Now tap the next numbered slot to stick it in!',
		helperWrong: 'Not that one — check the next step and try again!',
		gestures: 'pick a sticker, then tap a slot or drag the sticker in'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = 3;

/** Pointer travel (px) before a press on a card becomes a drag instead of a tap. */
export const DRAG_THRESHOLD_PX = 8;

/** All six shared BrushArt steps in the real brushing order. */
export const DEMO_STEPS: ToothStepId[] = [...BRUSH_ORDER];

export interface BrushPrototypeBoard {
	id: number;
	level: number;
	seed: number;
	order: ToothStepId[];
	deck: ToothStepId[];
	label: string;
	summary: string;
}

/** One board per mirror level (1, 4, 7, 10), each with its own dealt deck seed. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 1 },
	{ id: 2, level: 4, seed: 2 },
	{ id: 3, level: 7, seed: 4 },
	{ id: 4, level: 10, seed: 3 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic mulberry32 generator so the shuffled decks stay fixed across reloads. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function assertBoard(board: BrushPrototypeBoard, config: BrushLevelConfig | undefined): void {
	const tag = `Demo board ${board.id} (level ${board.level}, seed ${board.seed})`;
	if (!config) throw new Error(`Missing BRUSH_LEVELS entry for level ${board.level}`);
	if (config.level !== board.level) {
		throw new Error(
			`${tag}: BRUSH_LEVELS entry ${config.level} does not match level ${board.level}`
		);
	}
	if (board.level > MAX_BRUSH_LEVEL) {
		throw new Error(`${tag}: level is above MAX_BRUSH_LEVEL ${MAX_BRUSH_LEVEL}`);
	}
	if (config.steps.length < 3 || config.steps.length > 6) {
		throw new Error(`${tag}: needs 3–6 steps (got ${config.steps.length})`);
	}
	if (!keepsBrushOrder(config.steps)) {
		throw new Error(`${tag}: steps do not keep BRUSH_ORDER`);
	}
	if (!config.steps.every((step) => BRUSH_ORDER.includes(step))) {
		throw new Error(`${tag}: has a step outside BRUSH_ORDER`);
	}
	if (board.order.join('|') !== config.steps.join('|')) {
		throw new Error(`${tag}: order does not mirror BRUSH_LEVELS`);
	}
	const expectedDeck = dealBrushSteps(config.steps, seeded(board.seed));
	if (board.deck.join('|') !== expectedDeck.join('|')) {
		throw new Error(`${tag}: deck does not match seeded dealBrushSteps`);
	}
	if (board.deck.length !== board.order.length) {
		throw new Error(`${tag}: dealt ${board.deck.length} options for ${board.order.length} steps`);
	}
	if (new Set(board.deck).size !== board.order.length) {
		throw new Error(`${tag}: deck repeats a step`);
	}
	if ([...board.deck].sort().join('|') !== [...board.order].sort().join('|')) {
		throw new Error(`${tag}: deck does not hold the same steps as the level`);
	}
	if (board.deck[0] === board.order[0]) {
		throw new Error(`${tag}: deck should open on a wrong option`);
	}
	for (let placed = 0; placed < board.order.length; placed++) {
		const expected = board.order[placed];
		if (!isNextBrushStep(board.order, placed, expected)) {
			throw new Error(`${tag}: step ${placed} (${expected}) is not accepted as next`);
		}
		const wrong = board.deck.find((step) => step !== expected);
		if (!wrong || isNextBrushStep(board.order, placed, wrong)) {
			throw new Error(`${tag}: has no wrong option at placed ${placed}`);
		}
	}
	if (
		board.label !==
		`Level ${config.level} · ${board.order.length} steps · ${board.order.join(' → ')}`
	) {
		throw new Error(`${tag}: label drifted from the level config`);
	}
}

function buildDemoBoard(spec: { id: number; level: number; seed: number }): BrushPrototypeBoard {
	const config = getBrushLevel(spec.level);
	if (!config) throw new Error(`Missing BRUSH_LEVELS entry for level ${spec.level}`);
	const order = [...config.steps];
	const deck = dealBrushSteps(order, seeded(spec.seed));
	const label = `Level ${config.level} · ${order.length} steps · ${order.join(' → ')}`;
	const board: BrushPrototypeBoard = {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		order,
		deck,
		label,
		summary: `Board ${spec.id} Level ${config.level} / ${order.length} steps / ${order.join(' → ')} / deck ${deck.join(', ')}`
	};
	assertBoard(board, config);
	return board;
}

export const DEMO_BOARDS: BrushPrototypeBoard[] = DEMO_SPECS.map(buildDemoBoard);

/** Ladder levels the four demo boards mirror. */
export const DEMO_MIRROR_LEVELS: number[] = DEMO_SPECS.map((spec) => spec.level);

/**
 * Re-validates the demo boards against the real rules at module load. Throws
 * on any mismatch so a drifting rules file breaks the prototype loudly.
 */
export function validateDemoBoards(boards: BrushPrototypeBoard[] = DEMO_BOARDS): void {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(
			`validateDemoBoards: expected ${TOTAL_DEMO_BOARDS} boards, got ${boards.length}`
		);
	}
	if (DEMO_MIRROR_LEVELS.join('|') !== '1|4|7|10') {
		throw new Error(`validateDemoBoards: demo boards must mirror levels 1, 4, 7, 10`);
	}
	if (!DEMO_MIRROR_LEVELS.every((level) => BRUSH_LEVELS.some((entry) => entry.level === level))) {
		throw new Error('validateDemoBoards: a mirrored level is missing from BRUSH_LEVELS');
	}
	if (new Set(boards.map((board) => board.seed)).size !== boards.length) {
		throw new Error('validateDemoBoards: every demo board needs its own deal seed');
	}
	boards.forEach((board, index) => {
		if (board.id !== index + 1) {
			throw new Error(`validateDemoBoards: board ${index} has id ${board.id}`);
		}
		assertBoard(board, getBrushLevel(board.level));
		if (
			board.summary !==
			`Board ${board.id} Level ${board.level} / ${board.order.length} steps / ${board.order.join(' → ')} / deck ${board.deck.join(', ')}`
		) {
			throw new Error(`validateDemoBoards: board ${board.id} summary is out of date`);
		}
	});
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function stepMessageKey(step: ToothStepId): string {
	return `tooth_${step}`;
}
