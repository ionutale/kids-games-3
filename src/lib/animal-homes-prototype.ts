/**
 * THROWAWAY PROTOTYPE — Animal homes redesign, round 2 (Garden trails iterations).
 * The user picked A — Garden trails in round 1. This round keeps the garden-trail
 * mechanic (hub token, forked trails, tap a destination, sticker hops to its match)
 * and prototypes three interaction + sticker/UI iterations:
 *   A Morning garden trails     — sunny garden, wooden signpost tokens, honey dashed trails.
 *   B Twilight lantern garden   — dusk garden, glowing lantern jars, firefly-light trails.
 *   C Pond map stepping stones  — illustrated garden map, map-pin tiles, bouncy multi-hop.
 * Realistic 3D film stickers: 11 new masters (`home.*` homes + `homeanimal.*` animals)
 * plus the shared `kind.cat|dog|fish` stickers. Never merged.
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
	/** Travel animation length (ms) before the pair badge pops. */
	travelMs: number;
	/** Hold until the next board / done screen. */
	advanceMs: number;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Morning garden trails',
		tagline: 'Sunlit morning garden, wooden signpost tokens, honey dashed trails',
		subtitle:
			'Read the question, then tap the signpost that leads to the right answer — the sticker hops along the honey trail.',
		doneTitle: 'Morning garden complete!',
		doneSubtitle: 'Every animal found its sunny garden home.',
		travelMs: 560,
		advanceMs: 1040
	},
	{
		key: 'B',
		label: 'Twilight lantern garden',
		tagline: 'Dusk garden, glowing lantern jars, firefly-light trails',
		subtitle:
			'Tap the glowing lantern that holds the right answer — the sticker glides along the firefly trail and lights its match.',
		doneTitle: 'Twilight lanterns aglow!',
		doneSubtitle: 'Every lantern found its perfect pair in the dusk garden.',
		travelMs: 560,
		advanceMs: 1040
	},
	{
		key: 'C',
		label: 'Pond map stepping stones',
		tagline: 'Illustrated garden map, map-pin tiles, hop-hop-hop pebble path',
		subtitle:
			'Tap the garden-map tile that matches — the sticker hops, hops, hops along the pebble path to its pair.',
		doneTitle: 'Garden map complete!',
		doneSubtitle: 'Every animal made the hop, hop, hop to the right home.',
		travelMs: 640,
		advanceMs: 1120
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

/** Realistic sticker path per home (`home.*` batch, generated in round 2). */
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

/** Full sticker set reviewed for this round: 11 new + 3 shared kind.* reused. */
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

/** Twinkling star positions for the twilight sky (decorative). */
export const TWILIGHT_STARS: Array<{ x: string; y: string; d: number; s: number }> = [
	{ x: '8%', y: '9%', d: 0, s: 0.16 },
	{ x: '21%', y: '18%', d: 420, s: 0.11 },
	{ x: '34%', y: '7%', d: 780, s: 0.14 },
	{ x: '55%', y: '12%', d: 260, s: 0.12 },
	{ x: '68%', y: '24%', d: 900, s: 0.15 },
	{ x: '79%', y: '8%', d: 560, s: 0.12 },
	{ x: '90%', y: '27%', d: 180, s: 0.13 },
	{ x: '15%', y: '30%', d: 1040, s: 0.1 }
];

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}
