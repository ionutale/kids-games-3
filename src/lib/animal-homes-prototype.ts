/**
 * THROWAWAY PROTOTYPE — Animal homes redesign, round 3 (Morning garden refinements).
 * The user picked A — Morning garden trails in round 2 and asked to iterate again.
 * Three fresh interaction + sticker/UI variations on the chosen garden-trail mechanic:
 *   A Golden morning garden   — golden sunrise light, sunflower pips, glowing trail trace.
 *   B Garden trail ride       — drag the hub sticker along a glowing trail onto a signpost
 *                               (tap a signpost still works as fallback).
 *   C Terrace pots garden     — terraced hillside, terracotta pot tokens, pebble-step trails
 *                               that sprout leaves on a match.
 * Same four demo boards, same realistic stickers (`home.*` / `homeanimal.*` + shared
 * `kind.cat|dog|fish`). Never merged.
 */
import type { HomeAnimalId, HomeId } from './animal-homes.js';

export type PrototypeIterationKey = 'A' | 'B' | 'C';
export type Choice = HomeAnimalId | HomeId;

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	/** Travel animation length (ms) before the pair badge pops (tap flow). */
	travelMs: number;
	/** Hold until the next board / done screen. */
	advanceMs: number;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden morning garden',
		tagline: 'Golden sunrise light, wooden signposts, sunflower pips, glowing trail trace',
		subtitle:
			'Read the question, then tap the signpost that leads to the right answer — the sticker hops along the glowing honey trail.',
		doneTitle: 'Golden morning garden complete!',
		doneSubtitle: 'Every animal found its sunny garden home.',
		travelMs: 560,
		advanceMs: 1040
	},
	{
		key: 'B',
		label: 'Garden trail ride',
		tagline: 'Drag the hub sticker down a glowing trail onto a signpost — or tap it',
		subtitle:
			'Drag the sticker from the signpost along a garden trail to its match — or simply tap the signpost with the right answer.',
		doneTitle: 'Garden trail ride complete!',
		doneSubtitle: 'Every sticker rode its trail to the right home.',
		travelMs: 560,
		advanceMs: 1040
	},
	{
		key: 'C',
		label: 'Terrace pots garden',
		tagline: 'Terraced hillside, terracotta pot tokens, pebble-step trails that sprout',
		subtitle:
			'Tap the terracotta pot that matches — the sticker hops down the pebble steps and sprouts a happy pair.',
		doneTitle: 'Terrace pots garden complete!',
		doneSubtitle: 'Every animal found a sunny pot on the terrace.',
		travelMs: 600,
		advanceMs: 1080
	}
];

export interface HomeDemoBoard {
	id: number;
	level: number;
	mode: 'animal-to-home' | 'home-to-animal';
	animal: HomeAnimalId;
	home: HomeId;
	answer: Choice;
	options: Choice[];
	label: string;
}

/** Four demo boards mirroring the real level ladder and both prompt modes. */
export const DEMO_BOARDS: HomeDemoBoard[] = [
	{
		id: 1,
		level: 1,
		mode: 'animal-to-home',
		animal: 'bird',
		home: 'nest',
		answer: 'nest',
		options: ['nest', 'water'],
		label: 'Level 1 · 2 choices · animal → home'
	},
	{
		id: 2,
		level: 4,
		mode: 'animal-to-home',
		animal: 'bunny',
		home: 'burrow',
		answer: 'burrow',
		options: ['burrow', 'nest', 'kennel'],
		label: 'Level 4 · 3 choices · animal → home'
	},
	{
		id: 3,
		level: 5,
		mode: 'home-to-animal',
		animal: 'bee',
		home: 'hive',
		answer: 'bee',
		options: ['bee', 'bird', 'bunny'],
		label: 'Level 5 · 3 choices · home → animal'
	},
	{
		id: 4,
		level: 10,
		mode: 'home-to-animal',
		animal: 'cat',
		home: 'cushion',
		answer: 'cat',
		options: ['cat', 'dog', 'bunny', 'bear', 'bee'],
		label: 'Level 10 · 5 choices · home → animal'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

/** Hub position (% of stage) and destination layouts for the garden trails. */
export const TRAIL_HUB = { x: 50, y: 22 };
export const TRAIL_LAYOUTS: Record<number, Array<{ x: number; y: number }>> = {
	2: [
		{ x: 18, y: 66 },
		{ x: 82, y: 66 }
	],
	3: [
		{ x: 16, y: 57 },
		{ x: 50, y: 84 },
		{ x: 84, y: 57 }
	],
	4: [
		{ x: 13, y: 48 },
		{ x: 37, y: 82 },
		{ x: 63, y: 82 },
		{ x: 87, y: 48 }
	],
	5: [
		{ x: 12, y: 43 },
		{ x: 30, y: 77 },
		{ x: 50, y: 88 },
		{ x: 70, y: 77 },
		{ x: 88, y: 43 }
	]
};

export function trailSpots(count: number): Array<{ x: number; y: number }> {
	return (TRAIL_LAYOUTS[count] ?? TRAIL_LAYOUTS[5]).slice(0, count);
}

/** Quadratic trail path from the hub to a destination spot (in % coordinates). */
export function trailPath(x: number, y: number): string {
	const cx = (TRAIL_HUB.x + x) / 2 + (x < 48 ? -5 : x > 52 ? 5 : 0);
	const cy = (TRAIL_HUB.y + y) / 2 + 3;
	return `M ${TRAIL_HUB.x} ${TRAIL_HUB.y} Q ${cx} ${cy} ${x} ${y}`;
}

/** Realistic sticker path per home (`home.*` stickers generated in round 2). */
export const HOME_STICKERS: Record<HomeId, string> = {
	nest: '/stickers/home/nest.webp',
	water: '/stickers/home/water.webp',
	burrow: '/stickers/home/burrow.webp',
	kennel: '/stickers/home/kennel.webp',
	cave: '/stickers/home/cave.webp',
	hive: '/stickers/home/hive.webp',
	cushion: '/stickers/home/cushion.webp'
};

/** Realistic sticker path per animal (4 new `homeanimal.*` + 3 shared `kind.*`). */
export const ANIMAL_STICKERS: Record<HomeAnimalId, string> = {
	bird: '/stickers/home/bird.webp',
	fish: '/stickers/kind/fish.webp',
	bunny: '/stickers/home/bunny.webp',
	dog: '/stickers/kind/dog.webp',
	bear: '/stickers/home/bear.webp',
	bee: '/stickers/home/bee.webp',
	cat: '/stickers/kind/cat.webp'
};

export interface StickerSheetItem {
	artKey: string;
	name: string;
	src: string;
	source: 'new' | 'shared';
}

/** Full realistic sticker set carried over from round 2: 11 new + 3 shared kind.*. */
export const STICKER_SHEET: StickerSheetItem[] = [
	{ artKey: 'home.nest', name: 'nest', src: HOME_STICKERS.nest, source: 'new' },
	{ artKey: 'home.water', name: 'water', src: HOME_STICKERS.water, source: 'new' },
	{ artKey: 'home.burrow', name: 'burrow', src: HOME_STICKERS.burrow, source: 'new' },
	{ artKey: 'home.kennel', name: 'kennel', src: HOME_STICKERS.kennel, source: 'new' },
	{ artKey: 'home.cave', name: 'cave', src: HOME_STICKERS.cave, source: 'new' },
	{ artKey: 'home.hive', name: 'hive', src: HOME_STICKERS.hive, source: 'new' },
	{ artKey: 'home.cushion', name: 'cushion', src: HOME_STICKERS.cushion, source: 'new' },
	{ artKey: 'homeanimal.bird', name: 'bird', src: ANIMAL_STICKERS.bird, source: 'new' },
	{ artKey: 'homeanimal.bunny', name: 'bunny', src: ANIMAL_STICKERS.bunny, source: 'new' },
	{ artKey: 'homeanimal.bear', name: 'bear', src: ANIMAL_STICKERS.bear, source: 'new' },
	{ artKey: 'homeanimal.bee', name: 'bee', src: ANIMAL_STICKERS.bee, source: 'new' },
	{ artKey: 'kind.cat', name: 'cat', src: ANIMAL_STICKERS.cat, source: 'shared' },
	{ artKey: 'kind.dog', name: 'dog', src: ANIMAL_STICKERS.dog, source: 'shared' },
	{ artKey: 'kind.fish', name: 'fish', src: ANIMAL_STICKERS.fish, source: 'shared' }
];

export function stickerForChoice(choice: Choice): string {
	return choice in HOME_STICKERS
		? HOME_STICKERS[choice as HomeId]
		: ANIMAL_STICKERS[choice as HomeAnimalId];
}

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}
