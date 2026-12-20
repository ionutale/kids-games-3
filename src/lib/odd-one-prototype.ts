/**
 * THROWAWAY PROTOTYPE — Odd one out redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards mirroring
 * ODD_LEVELS levels 1, 4, 7 and 10:
 *   A Odd-one picnic (op-) — sunny gingham picnic, wooden plates, shared bunny.
 *   B Toy shelf (ts-) — sunny playroom shelf with wooden toy tiles.
 *   C Detective magnifier (dm-) — cozy study corkboard with a magnifying glass.
 * Shared art only: FruitArt, ShapeArt, BunnyFace (+ shared BunnyFace happy and
 * FruitArt apple + watermelon in the win frame). No new art or message keys.
 * Never merged.
 */
import type { ColorId, ShapeId } from './color-shapes.js';
import type { FruitId } from './count-fruit.js';
import type { EmotionId } from './feelings.js';
import { isOddCard, type OddBoard, type OddKind } from './odd-one.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Odd-one picnic',
		tagline: 'Tap the picture on the picnic plate that is different from the other three',
		subtitle:
			'Sunny gingham picnic with a basket, flowers and bunny. Tap the wooden plate whose picture is different from the other three — it hops up with a green ring, the other plates glow honey with a ✓ same badge, 6 sparks fly and bunny hops.',
		doneTitle: 'Odd-one picnic complete!',
		doneSubtitle: 'Every odd picture was spotted.',
		progressLabel: 'Spotted'
	},
	{
		key: 'B',
		label: 'Toy shelf',
		tagline: 'Tap the odd toy tile on the shelf',
		subtitle:
			'Sunny playroom shelf with toys, a plant, a rug and bunny. Tap the wooden toy tile that does not belong with the other three — it glows green and lifts off the shelf, the three matching tiles glow honey with a ✓ same badge, 6 sparks fly and bunny hops.',
		doneTitle: 'Toy shelf complete!',
		doneSubtitle: 'Every odd toy was found.',
		progressLabel: 'Spotted'
	},
	{
		key: 'C',
		label: 'Detective magnifier',
		tagline: "Tap the picture that doesn't belong with the others",
		subtitle:
			"Cozy study with a desk, lamp, plant and bunny detective. Tap the picture card on the corkboard that doesn't belong with the other three — the magnifying glass focuses on it with a green ring, the three matching cards pulse honey with a ✓ same badge, 6 sparks fly and bunny hops.",
		doneTitle: 'Detective complete!',
		doneSubtitle: 'Every odd picture was spotted.',
		progressLabel: 'Spotted'
	}
];

export interface DemoOddBoard extends OddBoard {
	id: number;
	level: number;
	label: string;
}

/**
 * Four deterministic demo boards validated against ODD_LEVELS + the rules'
 * closePartner / isOddCard: every key is in the level pool, every board has
 * three matching cards plus one odd card, close levels use the look-alike
 * partner and open levels stay away from it.
 */
export const DEMO_BOARDS: DemoOddBoard[] = [
	{
		id: 1,
		level: 1,
		label: 'Level 1 · fruit · 3 apples + 1 banana',
		kind: 'fruit',
		oddKey: 'banana',
		color: 'red',
		shape: 'circle',
		cards: [
			{ id: '1-a', key: 'apple' },
			{ id: '1-odd', key: 'banana' },
			{ id: '1-b', key: 'apple' },
			{ id: '1-c', key: 'apple' }
		]
	},
	{
		id: 2,
		level: 4,
		label: 'Level 4 · shape · 3 red circles + 1 red heart',
		kind: 'shape',
		oddKey: 'heart',
		color: 'red',
		shape: 'circle',
		cards: [
			{ id: '2-a', key: 'circle' },
			{ id: '2-b', key: 'circle' },
			{ id: '2-c', key: 'circle' },
			{ id: '2-odd', key: 'heart' }
		]
	},
	{
		id: 3,
		level: 7,
		label: 'Level 7 · color · 3 red circles + 1 orange circle',
		kind: 'color',
		oddKey: 'orange',
		color: 'red',
		shape: 'circle',
		cards: [
			{ id: '3-odd', key: 'orange' },
			{ id: '3-a', key: 'red' },
			{ id: '3-b', key: 'red' },
			{ id: '3-c', key: 'red' }
		]
	},
	{
		id: 4,
		level: 10,
		label: 'Level 10 · feeling · 3 happy + 1 surprised',
		kind: 'feeling',
		oddKey: 'surprised',
		color: 'red',
		shape: 'circle',
		cards: [
			{ id: '4-a', key: 'happy' },
			{ id: '4-b', key: 'happy' },
			{ id: '4-odd', key: 'surprised' },
			{ id: '4-c', key: 'happy' }
		]
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;
export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = ['A', 'B', 'C'];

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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

/** Shared art key rendered for one card, mirroring the real level page. */
export function cardArtKey(board: OddBoard, key: string): string {
	if (board.kind === 'fruit') return `fruit.${key as FruitId}`;
	if (board.kind === 'shape') return `shape.${board.color}.${key as ShapeId}`;
	if (board.kind === 'color') return `shape.${key as ColorId}.${board.shape}`;
	return `face.${key as EmotionId}`;
}

export function oddKindLabel(kind: OddKind): string {
	return kind;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Number of cards that match the common key on a board. */
export function matchingCount(board: OddBoard): number {
	return board.cards.filter((card) => !isOddCard(board, card)).length;
}
