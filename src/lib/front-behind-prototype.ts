/**
 * THROWAWAY PROTOTYPE — Front or behind redesign, round 2 (theatre iterations).
 *
 * Round 1 picked "A Picture-window theatre". Round 2 keeps the same four demo
 * boards (mirroring the level ladder: levels 1, 4, 7 and 10, dealt by the real
 * pickRounds and validated against FRONT_BEHIND_LEVELS + SCENE_ANSWER) and
 * iterates three distinct interaction + sticker/UI takes on the theatre:
 *   A Gilded matinee (gm-)     — sunlit gold-and-crimson opera house; tap the big gilded window cards.
 *   B Moonlit premiere (mn-)   — indigo night gala; drag a ticket stub onto the picture window, or tap it.
 *   C Sunset storybook (ss-)   — golden-hour pop-up paper theatre; tap the tall curtain-door cards flanking the stage.
 * Reuses only shared BatchSceneArt, BunnyFace (face.happy), FruitArt (apple +
 * watermelon win stickers) and Confetti. No new art keys or messages. Never merged.
 */
import {
	FRONT_BEHIND_LEVELS,
	FRONT_BEHIND_ROUNDS,
	SCENE_ANSWER,
	getFrontBehindLevel,
	pickRounds,
	type FrontBehindId,
	type FrontBehindLevelConfig,
	type FrontBehindRound,
	type FrontBehindScene
} from './front-behind.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'gm' | 'mn' | 'ss';
	label: string;
	tagline: string;
	subtitle: string;
	interaction: 'tap' | 'drag-tap';
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'gm',
		label: 'Gilded matinee',
		tagline: 'Tap the big gilded Front or Behind window cards under the sunlit stage',
		subtitle:
			'A gilded afternoon opera house: gold proscenium, scalloped crimson curtains, marquee bulbs, sunbeams, footlights and usher Bunny frame the scene in a golden picture window. Tap the big gilded Front or Behind card.',
		interaction: 'tap'
	},
	{
		key: 'B',
		prefix: 'mn',
		label: 'Moonlit premiere',
		tagline: 'Drag a Front or Behind ticket stub onto the picture window — or just tap it',
		subtitle:
			'A moonlit night premiere: crescent moon, stars, midnight-blue curtains, moonbeams, marquee bulbs, lanterns and candle footlights frame the scene in a silver picture window. Drag a Front or Behind ticket stub onto the window, or just tap it.',
		interaction: 'drag-tap'
	},
	{
		key: 'C',
		prefix: 'ss',
		label: 'Sunset storybook',
		tagline: 'Tap the tall curtain-door Front or Behind cards flanking the paper storybook stage',
		subtitle:
			'A golden-hour pop-up storybook theatre: paper arches, low glowing sun, drifting clouds, swaying string lights, floating lanterns and Bunny on the apron frame the scene in a honey picture window. Tap the tall curtain-door card beside the stage; hover to peek inside.',
		interaction: 'tap'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: FrontBehindScene[] = [
	'ball-front',
	'cat-front',
	'bike-front',
	'ball-behind',
	'cat-behind',
	'bike-behind'
];

export const TOTAL_HONEY_PIPS = FRONT_BEHIND_ROUNDS;

export interface FrontBehindDemoBoard {
	id: number;
	level: number;
	seed: number;
	rounds: FrontBehindRound[];
	label: string;
}

/** Mulberry32 — deterministic round picks for the four demo boards. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** One board per mirror level (1, 4, 7, 10), each dealt by the real pickRounds. */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 1068 },
	{ id: 2, level: 4, seed: 101 },
	{ id: 3, level: 7, seed: 395 },
	{ id: 4, level: 10, seed: 204 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function buildBoard(spec: { id: number; level: number; seed: number }): FrontBehindDemoBoard {
	const inLadder = FRONT_BEHIND_LEVELS.some((entry) => entry.level === spec.level);
	const config: FrontBehindLevelConfig | undefined = getFrontBehindLevel(spec.level);
	if (!inLadder || !config) {
		throw new Error(`Missing FRONT_BEHIND_LEVELS entry for level ${spec.level}`);
	}
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== FRONT_BEHIND_ROUNDS) {
		throw new Error(
			`Level ${config.level} dealt ${rounds.length} rounds, expected ${FRONT_BEHIND_ROUNDS}`
		);
	}
	for (const round of rounds) {
		if (!config.scenes.includes(round.scene)) {
			throw new Error(`Level ${config.level} dealt scene ${round.scene} outside its scene pool`);
		}
		if (SCENE_ANSWER[round.scene] !== round.answer) {
			throw new Error(
				`Scene ${round.scene} answered ${round.answer}, expected ${SCENE_ANSWER[round.scene]}`
			);
		}
		const validOptions =
			round.options.length === 2 &&
			new Set(round.options).size === 2 &&
			round.options.includes('front') &&
			round.options.includes('behind');
		if (!validOptions) {
			throw new Error(`Scene ${round.scene} options must be front + behind once each`);
		}
	}
	if (
		!rounds.some((round) => round.answer === 'front') ||
		!rounds.some((round) => round.answer === 'behind')
	) {
		throw new Error(`Level ${config.level} demo board must show both front and behind answers`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		rounds,
		label: `Level ${config.level} · ${rounds.map((round) => `${round.scene} → ${round.answer}`).join(' · ')}`
	};
}

export const DEMO_BOARDS: FrontBehindDemoBoard[] = DEMO_SPECS.map(buildBoard);

/** Module-load validation across the four demo boards. */
export function validateDemoBoards(boards: FrontBehindDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	const levels = boards.map((board) => board.level).join(',');
	if (levels !== '1,4,7,10')
		throw new Error(`Demo boards must mirror levels 1,4,7,10, got ${levels}`);
	const seenScenes = new Set<FrontBehindScene>();
	const optionOrders = new Set<string>();
	for (const board of boards) {
		const config = getFrontBehindLevel(board.level);
		if (!config) throw new Error(`Missing level ${board.level}`);
		if (board.rounds.length !== FRONT_BEHIND_ROUNDS) {
			throw new Error(`Board ${board.id} needs ${FRONT_BEHIND_ROUNDS} rounds`);
		}
		for (const round of board.rounds) {
			if (!config.scenes.includes(round.scene))
				throw new Error(`Board ${board.id}: scene outside pool`);
			if (SCENE_ANSWER[round.scene] !== round.answer)
				throw new Error(`Board ${board.id}: wrong answer`);
			if (
				round.options.length !== 2 ||
				new Set(round.options).size !== 2 ||
				!round.options.includes('front') ||
				!round.options.includes('behind')
			) {
				throw new Error(`Board ${board.id}: bad options`);
			}
			seenScenes.add(round.scene);
			optionOrders.add(round.options.join('+'));
		}
		const answers = new Set<FrontBehindId>(board.rounds.map((round) => round.answer));
		if (answers.size !== 2) throw new Error(`Board ${board.id} must include front and behind`);
	}
	for (const scene of DEMO_SCENES) {
		if (!seenScenes.has(scene)) throw new Error(`Demo boards never show scene ${scene}`);
	}
	if (optionOrders.size !== 2) throw new Error('Demo boards should show both option orders');
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
