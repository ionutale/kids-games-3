/**
 * THROWAWAY PROTOTYPE — Brush your teeth redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * BRUSH_LEVELS + dealBrushSteps + isNextBrushStep + keepsBrushOrder:
 *   A Sink-side step shelf (bs-) — shuffled step cards on a bathroom shelf.
 *   B Brushing dial (bd-) — step buttons around a round brushing dial.
 *   C Routine sticker chart (bc-) — pick a step tile, stick it in the next slot.
 * Reuses only the shared BrushArt (6 inline step icons), BunnyFace
 * (face.happy), FruitArt (fruit.apple / fruit.watermelon) and Confetti.
 * No new art keys or messages. Never merged.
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
	prefix: 'bs' | 'bd' | 'bc';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperPick: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'bs',
		label: 'Sink-side step shelf',
		tagline: 'Tap the next step card on the bathroom shelf, in order',
		subtitle:
			'A sunny tiled bathroom with a mirror, sink, faucet, water drops and Bunny at the sink. The shuffled step cards sit on a wooden shelf; tap the next step in the routine.',
		doneTitle: 'Shelf routine complete!',
		doneSubtitle: 'Every step landed on the shelf in order.',
		helperIdle: 'Tap the next step card on the bathroom shelf.',
		helperPick: '',
		helperWrong: 'Not that one — check the next step and try again!'
	},
	{
		key: 'B',
		prefix: 'bd',
		label: 'Brushing dial',
		tagline: 'Tap the next step around the round brushing dial',
		subtitle:
			'A bubbly round brushing dial with a toothbrush pointer, floating bubbles, foam and Bunny in the suds. Tap the next step in the routine around the dial.',
		doneTitle: 'Brushing dial complete!',
		doneSubtitle: 'Every step turned around the dial in order.',
		helperIdle: 'Tap the next step on the brushing dial.',
		helperPick: '',
		helperWrong: 'Not that one — follow the routine around the dial!'
	},
	{
		key: 'C',
		prefix: 'bc',
		label: 'Routine sticker chart',
		tagline: 'Pick a step tile, then stick it in the next empty slot',
		subtitle:
			'A sunny wall with a numbered routine chart, a bowl of shuffled step tiles and Bunny holding the chart. Pick a step tile, then tap the next empty slot to stick it in.',
		doneTitle: 'Routine chart complete!',
		doneSubtitle: 'Every tile stuck in the chart in order.',
		helperIdle: 'Pick a step tile, then tap the next empty slot.',
		helperPick: 'Now tap the next empty slot to stick it in!',
		helperWrong: 'Not that one — check the next step and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = 3;

/** All six shared BrushArt steps in the real brushing order. */
export const DEMO_STEPS: ToothStepId[] = [...BRUSH_ORDER];

/** Angle (degrees) of each step's button around the B dial. */
export const WEDGE_ANGLE: Record<ToothStepId, number> = Object.fromEntries(
	BRUSH_ORDER.map((step, index) => [step, -90 + index * (360 / BRUSH_ORDER.length)])
) as Record<ToothStepId, number>;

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

/** Deterministic mulberry32 generator so the shuffled decks stay fixed. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: { id: number; level: number; seed: number }): BrushPrototypeBoard {
	const config: BrushLevelConfig | undefined = getBrushLevel(spec.level);
	if (!config) throw new Error(`Missing BRUSH_LEVELS entry for level ${spec.level}`);
	if (config.level !== spec.level) {
		throw new Error(
			`BRUSH_LEVELS entry ${config.level} does not match requested level ${spec.level}`
		);
	}
	if (spec.level > MAX_BRUSH_LEVEL) {
		throw new Error(`Demo level ${spec.level} is above MAX_BRUSH_LEVEL ${MAX_BRUSH_LEVEL}`);
	}
	if (config.steps.length < 3) {
		throw new Error(`Level ${spec.level} needs at least 3 steps (got ${config.steps.length})`);
	}
	if (!keepsBrushOrder(config.steps)) {
		throw new Error(`Level ${spec.level} steps do not keep BRUSH_ORDER`);
	}
	if (!config.steps.every((step) => BRUSH_ORDER.includes(step))) {
		throw new Error(`Level ${spec.level} has a step outside BRUSH_ORDER`);
	}
	const order = [...config.steps];
	const deck = dealBrushSteps(order, seeded(spec.seed));
	if (deck.length !== order.length) {
		throw new Error(`Level ${spec.level} dealt ${deck.length} options for ${order.length} steps`);
	}
	if (new Set(deck).size !== order.length) {
		throw new Error(`Level ${spec.level} deck repeats a step`);
	}
	if ([...deck].sort().join('|') !== [...order].sort().join('|')) {
		throw new Error(`Level ${spec.level} deck does not hold the same steps as the level`);
	}
	for (let placed = 0; placed < order.length; placed++) {
		const expected = order[placed];
		if (!isNextBrushStep(order, placed, expected)) {
			throw new Error(`Level ${spec.level} step ${placed} (${expected}) is not accepted as next`);
		}
		const wrong = deck.find((step) => step !== expected);
		if (!wrong || isNextBrushStep(order, placed, wrong)) {
			throw new Error(`Level ${spec.level} has no wrong option at placed ${placed}`);
		}
	}
	if (deck[0] === order[0]) {
		throw new Error(
			`Demo board level ${spec.level} seed ${spec.seed} should open on a wrong option`
		);
	}
	const label = `Level ${config.level} · ${order.length} steps · ${order.join(' → ')}`;
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		order,
		deck,
		label,
		summary: `Board ${spec.id} Level ${config.level} / ${order.length} steps / ${order.join(' → ')} / deck ${deck.join(', ')}`
	};
}

export const DEMO_BOARDS: BrushPrototypeBoard[] = DEMO_SPECS.map(demoBoard);

/** Ladder levels the four demo boards mirror. */
export const DEMO_MIRROR_LEVELS: number[] = DEMO_SPECS.map((spec) => spec.level);

/** Every BRUSH_LEVELS entry that feeds a demo board still exists in the ladder. */
if (
	DEMO_MIRROR_LEVELS.length !== TOTAL_DEMO_BOARDS ||
	!DEMO_MIRROR_LEVELS.every((level) => BRUSH_LEVELS.some((entry) => entry.level === level))
) {
	throw new Error('Demo boards must mirror existing BRUSH_LEVELS entries');
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function stepMessageKey(step: ToothStepId): string {
	return `tooth_${step}`;
}
