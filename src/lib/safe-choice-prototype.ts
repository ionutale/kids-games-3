/**
 * THROWAWAY PROTOTYPE — Safe or not redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * SAFE_CHOICE_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Crossing guard signs (cg-) — kerb, zebra crossing and two road signs.
 *   B Safety lanes (sl-) — a fork with a Safe lane and a Not safe lane.
 *   C Traffic light verdict (tl-) — scene in a hood beside two signal lamps.
 * Reuses only the shared SafeChoiceArt (6 street scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	SAFE_CHOICE_LEVELS,
	SAFE_CHOICE_ROUNDS,
	SCENE_ANSWER,
	getSafeChoiceLevel,
	pickRounds,
	type SafeChoiceId,
	type SafeChoiceLevelConfig,
	type SafeChoiceRound,
	type SafeScene
} from './safe-choice.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'cg' | 'sl' | 'tl';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'cg',
		label: 'Crossing guard signs',
		tagline: 'Tap the Safe or Not safe road sign that matches the street scene',
		subtitle:
			'A sunny kerb with a zebra crossing, a crossing lamp and Bunny as crossing guard. The street scene sits in a photo frame; tap the green Safe or coral Not safe road sign on its post.',
		helperIdle: 'Look at the street scene, then tap the sign that matches it.',
		helperWrong: 'Not that sign — look at the scene and try again!'
	},
	{
		key: 'B',
		prefix: 'sl',
		label: 'Safety lanes',
		tagline: 'Send the street scene down the Safe lane or the Not safe lane',
		subtitle:
			'A street that forks into two lanes under a sunny sky, with Bunny watching from the kerb. The street scene is a card above the fork; tap the green Safe lane or the coral Not safe lane to send it there.',
		helperIdle: 'Look at the street scene, then send it down the matching lane.',
		helperWrong: 'Not that lane — check the scene and try again!'
	},
	{
		key: 'C',
		prefix: 'tl',
		label: 'Traffic light verdict',
		tagline: 'Light the Safe or Not safe lamp beside the street scene',
		subtitle:
			'A street corner with a big viewing hood for the scene and a tall signal housing beside it. Bunny keeps the crossing; tap the green Safe lamp or the coral Not safe lamp to show the verdict.',
		helperIdle: 'Look at the street scene, then light the lamp that matches it.',
		helperWrong: 'Not that lamp — check the scene and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: SafeScene[] = [
	'crosswalk',
	'helmet',
	'hand-adult',
	'mid-street',
	'no-helmet',
	'alone-road'
];

export const TOTAL_DEMO_BOARDS = 4;
export const TOTAL_HONEY_PIPS = SAFE_CHOICE_ROUNDS;

export interface SafeChoiceDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: SafeScene;
	answer: SafeChoiceId;
	options: SafeChoiceId[];
	answerIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: SafeScene;
	answer: SafeChoiceId;
	options: SafeChoiceId[];
}

/**
 * One board per mirror level (1, 4, 7, 10): the round picked at `roundIndex`
 * from the seeded `pickRounds` deal for that level. The spec repeats the
 * expected scene/answer/options so the builder can throw if the real rules
 * ever disagree with the demo board.
 */
const DEMO_SPECS: DemoSpec[] = [
	{
		id: 1,
		level: 1,
		seed: 1,
		roundIndex: 2,
		scene: 'crosswalk',
		answer: 'safe',
		options: ['safe', 'unsafe']
	},
	{
		id: 2,
		level: 4,
		seed: 7,
		roundIndex: 0,
		scene: 'mid-street',
		answer: 'unsafe',
		options: ['safe', 'unsafe']
	},
	{
		id: 3,
		level: 7,
		seed: 1,
		roundIndex: 0,
		scene: 'no-helmet',
		answer: 'unsafe',
		options: ['unsafe', 'safe']
	},
	{
		id: 4,
		level: 10,
		seed: 2,
		roundIndex: 1,
		scene: 'hand-adult',
		answer: 'safe',
		options: ['unsafe', 'safe']
	}
];

/** Small deterministic PRNG so the demo deals never depend on Math.random. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildBoard(spec: DemoSpec): SafeChoiceDemoBoard {
	const config: SafeChoiceLevelConfig | undefined = getSafeChoiceLevel(spec.level);
	if (!config) throw new Error(`Missing SAFE_CHOICE_LEVELS entry for level ${spec.level}`);
	if (!SAFE_CHOICE_LEVELS.includes(config)) {
		throw new Error(`Level ${spec.level} is not part of SAFE_CHOICE_LEVELS`);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} never shows scene ${spec.scene}`);
	}
	const mapped = SCENE_ANSWER[spec.scene];
	if (mapped !== spec.answer) {
		throw new Error(`SCENE_ANSWER[${spec.scene}] is ${mapped}, expected ${spec.answer}`);
	}
	if (
		spec.options.length !== 2 ||
		!spec.options.includes('safe') ||
		!spec.options.includes('unsafe')
	) {
		throw new Error(`Board ${spec.id} options must be a permutation of safe/unsafe`);
	}
	if (!spec.options.includes(spec.answer)) {
		throw new Error(`Board ${spec.id} options omit the answer ${spec.answer}`);
	}
	const deal: SafeChoiceRound[] = pickRounds(config, seeded(spec.seed));
	if (deal.length !== SAFE_CHOICE_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${deal.length} rounds for level ${spec.level}, expected ${SAFE_CHOICE_ROUNDS}`
		);
	}
	const dealt = deal[spec.roundIndex];
	if (!dealt) throw new Error(`Board ${spec.id} roundIndex ${spec.roundIndex} is out of range`);
	if (dealt.scene !== spec.scene) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} round ${spec.roundIndex} deals ${dealt.scene}, expected ${spec.scene}`
		);
	}
	if (dealt.answer !== spec.answer) {
		throw new Error(`Level ${spec.level} deal answer is ${dealt.answer}, expected ${spec.answer}`);
	}
	if (dealt.options.join('/') !== spec.options.join('/')) {
		throw new Error(
			`Level ${spec.level} deal options ${dealt.options.join('/')} ≠ ${spec.options.join('/')}`
		);
	}
	const answerIndex = dealt.options.indexOf(dealt.answer);
	if (answerIndex < 0) throw new Error(`Board ${spec.id} answer missing from dealt options`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: dealt.scene,
		answer: dealt.answer,
		options: [...dealt.options],
		answerIndex,
		label: `Level ${config.level} · ${dealt.scene} · ${dealt.answer} · options ${dealt.options.join('/')} → #${answerIndex + 1}`
	};
}

/** Cross-board invariants: the four boards cover varied answers and option orders. */
export function validateDemoBoards(boards: SafeChoiceDemoBoard[]): true {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	const levels = boards.map((b) => b.level).join(',');
	if (levels !== '1,4,7,10') throw new Error(`Demo board levels must be 1,4,7,10 (got ${levels})`);
	if (boards.map((b) => b.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	if (new Set(boards.map((b) => b.scene)).size !== boards.length) {
		throw new Error('Demo boards must use four distinct scenes');
	}
	if (boards.map((b) => b.scene).join(',') !== DEMO_SPECS.map((s) => s.scene).join(',')) {
		throw new Error('Demo board scenes drifted from DEMO_SPECS');
	}
	for (const board of boards) {
		if (SCENE_ANSWER[board.scene] !== board.answer) {
			throw new Error(`Board ${board.id} answer disagrees with SCENE_ANSWER`);
		}
		if (board.answerIndex !== board.options.indexOf(board.answer)) {
			throw new Error(`Board ${board.id} answerIndex disagrees with options`);
		}
		if (!board.options.includes('safe') || !board.options.includes('unsafe')) {
			throw new Error(`Board ${board.id} options must include safe and unsafe`);
		}
	}
	if (!boards.some((b) => b.answer === 'safe') || !boards.some((b) => b.answer === 'unsafe')) {
		throw new Error('Demo boards must cover both safe and unsafe answers');
	}
	if (
		!boards.some((b) => b.options[0] === 'safe') ||
		!boards.some((b) => b.options[0] === 'unsafe')
	) {
		throw new Error('Demo boards must cover both option orders');
	}
	if (!boards.some((b) => b.answerIndex === 0) || !boards.some((b) => b.answerIndex === 1)) {
		throw new Error('Demo boards must cover both answer positions');
	}
	const coveredScenes = new Set(boards.map((b) => b.scene));
	if (!DEMO_SCENES.every((scene) => scene in SCENE_ANSWER)) {
		throw new Error('DEMO_SCENES must only list scenes known to SCENE_ANSWER');
	}
	if (coveredScenes.size < 4) throw new Error('Demo boards must cover at least four scenes');
	return true;
}

export const DEMO_BOARDS: SafeChoiceDemoBoard[] = (() => {
	const boards = DEMO_SPECS.map(buildBoard);
	validateDemoBoards(boards);
	return boards;
})();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
