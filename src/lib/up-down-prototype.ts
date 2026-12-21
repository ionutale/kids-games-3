/**
 * THROWAWAY PROTOTYPE — Up or down redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are drawn from the real
 * UP_DOWN_LEVELS + pickRounds generator with seeded RNG, then validated:
 *   A Sky Lift (sl-) — tap the Up or Down call buttons to send the lift car
 *     carrying the moving scene up or down its glass tower.
 *   B Sorting Garden (sg-) — drag the scene card to the Up or Down basket (or
 *     just tap a basket) to sort where the scene is heading.
 *   C Direction Dial (dd-) — tap the Up or Down side of the brass dial so the
 *     needle points the way the scene is moving.
 * Reuses only the shared UpDownArt, Confetti, BunnyFace (face.happy) and the
 * approved apple + watermelon stickers in the win card. No new art keys or
 * messages. Never merged.
 */
import {
	MAX_UP_DOWN_LEVEL,
	SCENE_ANSWER,
	UP_DOWN_LEVELS,
	UP_DOWN_ROUNDS,
	getUpDownLevel,
	pickRounds,
	type UpDownId,
	type UpDownRound,
	type UpDownScene
} from './up-down.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sl' | 'sg' | 'dd';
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
		prefix: 'sl',
		label: 'Sky Lift',
		tagline: 'Tap Up or Down to send the lift car after the moving scene',
		subtitle:
			'A tall glass lift tower with pulley, cable, drifting clouds and Bunny as lift operator. The scene rides inside the lift car; tap the Up or Down call button that matches the way it is moving.',
		doneTitle: 'Sky Lift delivered!',
		doneSubtitle: 'Every scene reached the right floor.',
		helperIdle: 'Watch the scene move, then tap Up or Down to send the lift car.',
		helperWrong: 'Not that way — watch which way it moves and try again!'
	},
	{
		key: 'B',
		prefix: 'sg',
		label: 'Sorting Garden',
		tagline: 'Drag the scene card to the Up or Down basket — or just tap a basket',
		subtitle:
			'A sunny garden with flowers, butterflies and Bunny as gardener. The scene hangs on a wooden signpost; drag the picture to the matching Up (cloud) or Down (pond) basket — or just tap a basket.',
		doneTitle: 'Garden sorted!',
		doneSubtitle: 'Every scene landed in the right basket.',
		helperIdle: 'Drag the picture to Up or Down — or tap the right basket.',
		helperWrong: 'Not that basket — think which way it moves and try again!'
	},
	{
		key: 'C',
		prefix: 'dd',
		label: 'Direction Dial',
		tagline: 'Tap the Up or Down pad to point the dial needle at the moving scene',
		subtitle:
			'A round brass direction dial with a weather-vane needle, a round window showing the scene and Bunny as dial keeper. Tap the Up or Down pad under the dial to point the needle the right way.',
		doneTitle: 'Dial tuned!',
		doneSubtitle: 'Every scene pointed the right way.',
		helperIdle: 'Watch the scene, then tap the Up or Down pad under the dial.',
		helperWrong: 'Not that pad — check which way it moves and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow shown on an option and on the correct-answer label chip. */
export const DIRECTION_ARROW: Record<UpDownId, string> = { up: '↑', down: '↓' };

/** Every scene in the rules lib, in teaching order, for the shared art tray. */
export const DEMO_SCENES: UpDownScene[] = [
	'balloon',
	'bird-up',
	'rocket',
	'slide',
	'rain',
	'apple-fall'
];

export const TOTAL_HONEY_PIPS = UP_DOWN_ROUNDS;
export const MAX_DEMO_LEVEL = MAX_UP_DOWN_LEVEL;

export interface UpDownDemoBoard {
	id: number;
	level: number;
	scene: UpDownScene;
	answer: UpDownId;
	options: UpDownId[];
	seed: number;
	roundIndex: number;
	label: string;
}

/** Fixed seed so the four demo boards are stable across builds and reloads. */
export const DEMO_SEED = 20261221;

/** One board per mirror level (1, 4, 7, 10), varied in scene, answer and option order. */
const DEMO_TARGETS: Array<{
	id: number;
	level: number;
	scene: UpDownScene;
	optionOrder: UpDownId[];
}> = [
	{ id: 1, level: 1, scene: 'balloon', optionOrder: ['up', 'down'] },
	{ id: 2, level: 4, scene: 'rain', optionOrder: ['down', 'up'] },
	{ id: 3, level: 7, scene: 'rocket', optionOrder: ['up', 'down'] },
	{ id: 4, level: 10, scene: 'apple-fall', optionOrder: ['down', 'up'] }
];

export const TOTAL_DEMO_BOARDS = DEMO_TARGETS.length;

/** Small deterministic PRNG (mulberry32-style) used only for demo boards. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(target: (typeof DEMO_TARGETS)[number]): UpDownDemoBoard {
	const config = getUpDownLevel(target.level);
	if (!config) throw new Error(`Missing UP_DOWN_LEVELS entry for level ${target.level}`);
	if (!config.scenes.includes(target.scene)) {
		throw new Error(`Level ${target.level} does not include scene ${target.scene}`);
	}
	// Draw real rounds from the rules generator until this level deals the
	// target scene in the target option order; keep the round index + seed.
	for (let offset = 0; offset <= 60; offset++) {
		const seed = DEMO_SEED + target.level + offset;
		const rounds = pickRounds(config, seeded(seed));
		const roundIndex = rounds.findIndex(
			(round) =>
				round.scene === target.scene && round.options.join(',') === target.optionOrder.join(',')
		);
		if (roundIndex >= 0) {
			const round = rounds[roundIndex];
			return {
				id: target.id,
				level: config.level,
				scene: round.scene,
				answer: round.answer,
				options: [...round.options],
				seed,
				roundIndex,
				label: `Level ${config.level} · ${round.scene} → ${round.answer} · options ${round.options.join('/')}`
			};
		}
	}
	throw new Error(
		`pickRounds never dealt ${target.scene} with options ${target.optionOrder.join('/')} for level ${target.level}`
	);
}

export const DEMO_BOARDS: UpDownDemoBoard[] = DEMO_TARGETS.map(demoBoard);

/** Validate the demo boards against the live rules lib (throws on any mismatch). */
export function validateDemoBoards(boards: UpDownDemoBoard[] = DEMO_BOARDS): boolean {
	if (boards.length !== 4) throw new Error('Expected 4 demo boards');
	const levels = boards.map((board) => board.level);
	if (levels.join(',') !== '1,4,7,10') throw new Error(`Demo levels must be 1,4,7,10: ${levels}`);
	const seenScenes = new Set<UpDownScene>();
	const seenAnswers = new Set<UpDownId>();
	const seenOptionOrders = new Set<string>();
	for (const board of boards) {
		const config = getUpDownLevel(board.level);
		if (!config) throw new Error(`No rules entry for level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Board ${board.id} scene ${board.scene} not allowed at level ${board.level}`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id} answer ${board.answer} disagrees with SCENE_ANSWER`);
		}
		if (board.options.length !== 2 || new Set(board.options).size !== 2) {
			throw new Error(`Board ${board.id} must offer both options exactly once`);
		}
		if (!board.options.includes('up') || !board.options.includes('down')) {
			throw new Error(`Board ${board.id} options must be up + down`);
		}
		if (!board.label.includes(board.scene) || !board.label.includes(board.answer)) {
			throw new Error(`Board ${board.id} label misses scene/answer`);
		}
		// Re-run the real generator with the stored seed + round index.
		const dealt: UpDownRound | undefined = pickRounds(config, seeded(board.seed))[board.roundIndex];
		if (
			!dealt ||
			dealt.scene !== board.scene ||
			dealt.answer !== board.answer ||
			dealt.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id} does not match seeded pickRounds output`);
		}
		seenScenes.add(board.scene);
		seenAnswers.add(board.answer);
		seenOptionOrders.add(board.options.join(','));
	}
	if (seenScenes.size !== boards.length)
		throw new Error('Demo boards should use 4 distinct scenes');
	if (seenAnswers.size !== 2) throw new Error('Demo boards should cover both up and down answers');
	if (seenOptionOrders.size !== 2) throw new Error('Demo boards should cover both option orders');
	return true;
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** All scenes allowed by UP_DOWN_LEVELS, checked against the rules lib. */
export function levelSceneUnion(): UpDownScene[] {
	const union = new Set<UpDownScene>();
	for (const entry of UP_DOWN_LEVELS) {
		for (const scene of entry.scenes) union.add(scene);
	}
	return DEMO_SCENES.filter((scene) => union.has(scene));
}
