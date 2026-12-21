/**
 * THROWAWAY PROTOTYPE — Clean or dirty redesign, round 2 (wash-day iterations).
 *
 * Round 1 picked mechanic A "Wash-day baskets". Round 2 iterates three concrete
 * visual / time-of-day / interaction refinements of that same wash-day basket
 * mechanic over the same four demo boards, which mirror the level ladder
 * (levels 1, 4, 7 and 10) and are validated at module load against
 * CLEAN_DIRTY_LEVELS + getCleanDirtyLevel + pickRounds + SCENE_ANSWER:
 *   A Golden-morning yard        (wa-) — sunlit yard, tap a basket or drag the picture card onto it.
 *   B Golden-hour laundry line   (gb-) — dusk clothesline, carry the picture card to a glowing hanging basket.
 *   C Rainy-day porch sorting    (rp-) — covered porch in the rain, tap, drop or swipe toward a basket.
 * Reuses only the shared BatchSceneArt (game="clean-dirty"), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win card) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	CLEAN_DIRTY_LEVELS,
	CLEAN_DIRTY_ROUNDS,
	SCENE_ANSWER,
	getCleanDirtyLevel,
	pickRounds,
	type CleanDirtyId,
	type CleanDirtyLevelConfig,
	type CleanDirtyRound,
	type CleanDirtyScene
} from './clean-dirty.js';

export type PrototypeVariantKey = 'A' | 'B' | 'C';
export type PrototypeMechanicKey = 'A';

/** All three round-2 variants iterate the round-1 pick: A Wash-day baskets. */
export const PICKED_MECHANIC: PrototypeMechanicKey = 'A';
export const PICKED_MECHANIC_LABEL = 'Wash-day baskets';

export interface PrototypeVariant {
	key: PrototypeVariantKey;
	mechanic: PrototypeMechanicKey;
	prefix: 'wa' | 'gb' | 'rp';
	label: string;
	time: string;
	interaction: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperDrag: string;
	helperWrong: string;
}

export const PROTOTYPE_VARIANTS: PrototypeVariant[] = [
	{
		key: 'A',
		mechanic: 'A',
		prefix: 'wa',
		label: 'Golden-morning yard',
		time: 'Late-morning sun',
		interaction: 'Tap a basket or drag the picture onto it',
		tagline: 'Tap a basket or drag the picture onto the sunlit yard baskets',
		subtitle:
			'A bright late-morning wash-day yard: glowing sun, drifting clouds, picket fence, clothesline of swaying linens, a wooden bench and two big wicker baskets on the grass. Tap a basket or drag the picture card onto one.',
		doneTitle: 'Wash-day yard sorted!',
		doneSubtitle: 'Every picture went to the right basket in the morning sun.',
		helperIdle: 'Tap the clean basket or the dirty basket — or drag the picture onto one.',
		helperDrag: 'Drop the picture onto the clean basket or the dirty basket.',
		helperWrong: 'Not that basket — look closely and try again!'
	},
	{
		key: 'B',
		mechanic: 'A',
		prefix: 'gb',
		label: 'Golden-hour laundry line',
		time: 'Sunset dusk',
		interaction: 'Carry the picture to a hanging basket',
		tagline: 'Carry the picture to a glowing hanging basket at sunset',
		subtitle:
			'A warm golden-hour laundry line: sunset glow, twinkling stars, swaying lanterns, fireflies and two woven baskets hanging on ropes that light up when you carry the picture near them. Tap a basket or drag the picture onto one.',
		doneTitle: 'Lantern laundry done!',
		doneSubtitle: 'Every picture found its basket in the golden-hour glow.',
		helperIdle: 'Tap a basket — or carry the picture to a hanging basket.',
		helperDrag: 'Carry the picture to a hanging basket that glows.',
		helperWrong: 'That basket is not it — take another look and try again!'
	},
	{
		key: 'C',
		mechanic: 'A',
		prefix: 'rp',
		label: 'Rainy-day porch sorting',
		time: 'Rainy afternoon',
		interaction: 'Tap, drop or swipe toward a basket',
		tagline: 'Swipe the picture toward a basket, drop it on one, or tap a basket',
		subtitle:
			'A cosy covered porch on a rainy afternoon: slanted rain, puddles and ripples, a warm hanging lantern, rain boots, house plants and two wicker baskets flanking the bench. Tap a basket, drop the picture onto one, or swipe the picture left or right toward it.',
		doneTitle: 'Rainy-day baskets sorted!',
		doneSubtitle: 'Every picture stayed dry and went to the right basket.',
		helperIdle: 'Tap a basket, drop the picture onto one, or swipe it left or right.',
		helperDrag: 'Swipe left or right — or drop the picture onto a basket.',
		helperWrong: 'Not that basket — take another look and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeVariantKey[] = PROTOTYPE_VARIANTS.map((item) => item.key);

export const TOTAL_HONEY_PIPS = CLEAN_DIRTY_ROUNDS;

export const DEMO_SCENES: CleanDirtyScene[] = [
	'clean-plate',
	'clean-shirt',
	'soap',
	'messy-plate',
	'muddy-shoes',
	'stain'
];

export const DEMO_ANSWERS: CleanDirtyId[] = ['clean', 'dirty'];

export interface CleanDirtyDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: CleanDirtyScene;
	answer: CleanDirtyId;
	options: CleanDirtyId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), each dealt by seeded pickRounds. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 8 },
	{ id: 2, level: 4, seed: 2 },
	{ id: 3, level: 7, seed: 6 },
	{ id: 4, level: 10, seed: 3 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG (mulberry32) so the demo boards never drift. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: { id: number; level: number; seed: number }): CleanDirtyDemoBoard {
	const config: CleanDirtyLevelConfig | undefined = getCleanDirtyLevel(spec.level);
	if (!config) throw new Error(`Missing CLEAN_DIRTY_LEVELS entry for level ${spec.level}`);
	const rounds: CleanDirtyRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== CLEAN_DIRTY_ROUNDS) {
		throw new Error(
			`Level ${spec.level} dealt ${rounds.length} rounds, expected ${CLEAN_DIRTY_ROUNDS}`
		);
	}
	for (const dealt of rounds) {
		if (!config.scenes.includes(dealt.scene)) {
			throw new Error(`Level ${spec.level} dealt scene ${dealt.scene} outside its scene pool`);
		}
		const expected = SCENE_ANSWER[dealt.scene];
		if (dealt.answer !== expected) {
			throw new Error(
				`Scene ${dealt.scene} answered ${dealt.answer}, SCENE_ANSWER says ${expected}`
			);
		}
		const sorted = [...dealt.options].sort().join(',');
		if (dealt.options.length !== 2 || sorted !== 'clean,dirty') {
			throw new Error(`Scene ${dealt.scene} dealt options [${dealt.options.join(', ')}]`);
		}
		if (!dealt.options.includes(dealt.answer)) {
			throw new Error(`Scene ${dealt.scene} answer ${dealt.answer} is not among its options`);
		}
	}
	const round = rounds[0];
	if (!round) throw new Error(`Level ${spec.level} seed ${spec.seed} dealt no first round`);
	const expectedAnswer = SCENE_ANSWER[round.scene];
	if (round.answer !== expectedAnswer) {
		throw new Error(
			`Scene ${round.scene} answered ${round.answer}, SCENE_ANSWER says ${expectedAnswer}`
		);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · choices ${round.options.join('/')}`
	};
}

export function validateDemoBoards(boards: CleanDirtyDemoBoard[]): CleanDirtyDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (boards.map((b) => b.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo board ids must run 1..4');
	}
	if (boards.map((b) => b.level).join(',') !== '1,4,7,10') {
		throw new Error(
			`Demo boards must mirror levels 1,4,7,10 (got ${boards.map((b) => b.level).join(',')})`
		);
	}
	for (const b of boards) {
		const config = getCleanDirtyLevel(b.level);
		if (!config) throw new Error(`Board ${b.id}: level ${b.level} is not in CLEAN_DIRTY_LEVELS`);
		if (!config.scenes.includes(b.scene)) {
			throw new Error(`Board ${b.id}: ${b.scene} is outside level ${b.level}'s scene pool`);
		}
		if (!CLEAN_DIRTY_LEVELS.some((entry) => entry.level === b.level)) {
			throw new Error(`Board ${b.id}: level ${b.level} missing from CLEAN_DIRTY_LEVELS`);
		}
		if (!DEMO_SCENES.includes(b.scene)) throw new Error(`Unknown demo scene ${b.scene}`);
		if (SCENE_ANSWER[b.scene] !== b.answer) {
			throw new Error(`Board ${b.id}: ${b.scene} answer mismatch`);
		}
		if ([...b.options].sort().join(',') !== 'clean,dirty') {
			throw new Error(`Board ${b.id}: options must be clean + dirty`);
		}
		if (!b.options.includes(b.answer)) {
			throw new Error(`Board ${b.id}: answer missing from options`);
		}
	}
	if (new Set(boards.map((b) => b.scene)).size !== boards.length) {
		throw new Error('Demo boards must use four distinct scenes');
	}
	if (new Set(boards.map((b) => b.answer)).size !== DEMO_ANSWERS.length) {
		throw new Error('Demo boards must cover both clean and dirty answers');
	}
	if (boards.filter((b) => b.answer === 'clean').length !== 2) {
		throw new Error('Demo boards must split clean and dirty answers evenly');
	}
	if (new Set(boards.map((b) => b.options.join(','))).size !== 2) {
		throw new Error('Demo boards must cover both option orders');
	}
	return boards;
}

export const DEMO_BOARDS: CleanDirtyDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeVariantKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function variantConfig(key: PrototypeVariantKey): PrototypeVariant {
	return PROTOTYPE_VARIANTS.find((item) => item.key === key) ?? PROTOTYPE_VARIANTS[0];
}

/** Message key for a clean / dirty choice — reuses the existing localized copy. */
export function optionMessageKey(value: CleanDirtyId): 'cleandirty_clean' | 'cleandirty_dirty' {
	return value === 'clean' ? 'cleandirty_clean' : 'cleandirty_dirty';
}

/** All levels in the real ladder, exposed for source-level banner copy. */
export const TOTAL_RULE_LEVELS = CLEAN_DIRTY_LEVELS.length;
