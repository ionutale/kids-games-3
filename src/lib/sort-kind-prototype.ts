/**
 * THROWAWAY PROTOTYPE — Sort by kind redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * KIND_LEVELS + pickRounds + getKindLevel:
 *   A Picnic basket sort (pk-) — pick the loose picture, then tap its basket.
 *   B Market crate drop (mk-) — the picture waits on the counter; one tap on a crate.
 *   C Sorting station (gk-) — aim a chute, then pull the lever.
 * Every board is one real seeded round from pickRounds: the round's real group
 * buckets are the options and one real item from the round is the ask. Reuses
 * only shared KindArt, BunnyFace (face.happy), FruitArt (win frame) and
 * Confetti. No new art keys or messages. Never merged.
 */
import {
	KIND_ROUNDS,
	getKindLevel,
	pickRounds,
	type KindFaceId,
	type KindId,
	type KindItem,
	type KindRound
} from './sort-kind.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pk' | 'mk' | 'gk';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
	/** Confirm button copy for mechanics that aim first (C); empty otherwise. */
	leverLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'pk',
		label: 'Picnic basket sort',
		tagline: 'Pick the picture, then tap its basket on the picnic blanket',
		subtitle:
			'A sunny picnic blanket with a gingham cloth, a hamper, sky, hills, flowers, butterflies and Bunny as guest. Tap the loose picture to pick it up, then tap its Animals, Food or Toys basket.',
		helperIdle: 'Tap the picture to pick it up, then tap its basket.',
		helperWrong: 'Not that basket — look at the picture and try again!',
		leverLabel: ''
	},
	{
		key: 'B',
		prefix: 'mk',
		label: 'Market crate drop',
		tagline: 'Tap the matching crate in one tap — no picking up first',
		subtitle:
			'A sunny market stall with a striped awning, bunting, a wooden counter and produce crates, Bunny as shopkeeper. The picture waits on the counter; tap its Animals, Food or Toys crate in one tap.',
		helperIdle: 'Tap the crate that matches the picture.',
		helperWrong: 'Not that crate — check the picture and try again!',
		leverLabel: ''
	},
	{
		key: 'C',
		prefix: 'gk',
		label: 'Sorting station',
		tagline: 'Aim a chute, then pull the lever to sort the picture',
		subtitle:
			'A sunny garden sorting station with a wooden shed, a conveyor belt, three coloured chutes, a big lever and Bunny as engineer. Tap a chute to aim it, then pull the lever.',
		helperIdle: 'Tap a chute to aim it, then pull the lever.',
		helperWrong: 'Not that chute — aim again and pull the lever!',
		leverLabel: 'Sort it!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Every face KindArt can draw (5 sticker-backed + 13 legacy SVG fallbacks). */
export const KIND_FACES: KindFaceId[] = [
	'cat',
	'dog',
	'bird',
	'fish',
	'bunny',
	'bear',
	'apple',
	'banana',
	'carrot',
	'bread',
	'cookie',
	'cheese',
	'ball',
	'block',
	'car',
	'doll',
	'kite',
	'drum'
];

/** Emblem picture drawn on each group option (shared KindArt faces). */
export const GROUP_EMBLEM: Record<KindId, KindFaceId> = {
	animal: 'cat',
	food: 'apple',
	toy: 'ball'
};

/** The three allowed groups in the order KIND_LEVELS introduces them. */
export const KIND_IDS: KindId[] = ['animal', 'food', 'toy'];

export const TOTAL_HONEY_PIPS = KIND_ROUNDS;

export interface DemoBoardSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	itemIndex: number;
}

/**
 * One board per mirror level (1, 4, 7, 10). Each spec picks a seeded round
 * from pickRounds and one real item from that round as the ask, covering all
 * three kinds, 2- and 3-group boards and sticker + SVG faces:
 *   b1 L1  · 2 groups / 2 items · round 2/3 · dog → animal    (sticker)
 *   b2 L4  · 3 groups / 4 items · round 2/3 · apple → food    (sticker)
 *   b3 L7  · 3 groups / 6 items · round 2/3 · kite → toy      (SVG fallback)
 *   b4 L10 · 3 groups / 8 items · round 2/3 · bunny → animal  (SVG fallback)
 */
export const DEMO_SPECS: DemoBoardSpec[] = [
	{ id: 1, level: 1, seed: 5, roundIndex: 1, itemIndex: 1 },
	{ id: 2, level: 4, seed: 2, roundIndex: 1, itemIndex: 0 },
	{ id: 3, level: 7, seed: 1, roundIndex: 1, itemIndex: 3 },
	{ id: 4, level: 10, seed: 1, roundIndex: 1, itemIndex: 0 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

export interface SortKindDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	itemIndex: number;
	kinds: KindId[];
	bucketCount: number;
	itemCount: number;
	round: KindRound;
	item: KindItem;
	face: KindFaceId;
	answer: KindId;
	buckets: KindId[];
	answerIndex: number;
	label: string;
}

/** Small deterministic RNG (mulberry32) so seeded rounds are reproducible. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildDemoBoard(spec: DemoBoardSpec): SortKindDemoBoard {
	const config = getKindLevel(spec.level);
	if (!config) throw new Error(`Missing KIND_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== KIND_ROUNDS) {
		throw new Error(`pickRounds dealt ${rounds.length} rounds for level ${spec.level}`);
	}
	const round = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	const item = round.items[spec.itemIndex];
	if (!item) {
		throw new Error(`Level ${spec.level} round ${spec.roundIndex} has no item ${spec.itemIndex}`);
	}
	if (round.buckets.length !== config.bucketCount || round.items.length !== config.itemCount) {
		throw new Error(`Level ${spec.level} round shape does not match its KIND_LEVELS config`);
	}
	if (!config.kinds.includes(item.kind) || !round.buckets.includes(item.kind)) {
		throw new Error(
			`Level ${spec.level} round ${spec.roundIndex} item ${spec.itemIndex} has no matching group`
		);
	}
	if (!config.faces[item.kind].includes(item.face)) {
		throw new Error(
			`Level ${spec.level} round ${spec.roundIndex} face ${item.face} is not allowed for ${item.kind}`
		);
	}
	const answerIndex = round.buckets.indexOf(item.kind);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		itemIndex: spec.itemIndex,
		kinds: [...config.kinds],
		bucketCount: config.bucketCount,
		itemCount: config.itemCount,
		round,
		item,
		face: item.face,
		answer: item.kind,
		buckets: [...round.buckets],
		answerIndex,
		label: `L${config.level} · ${round.buckets.length} groups / ${round.items.length} items · round ${spec.roundIndex + 1}/${KIND_ROUNDS} · ask #${spec.itemIndex + 1} ${item.face} → ${item.kind}`
	};
}

export const DEMO_BOARDS: SortKindDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function kindArtKey(face: KindFaceId): string {
	return `kind.${face}`;
}
