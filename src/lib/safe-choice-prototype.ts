/**
 * THROWAWAY PROTOTYPE — Safe or not redesign, round 2 (crossing guard
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked A Crossing guard signs. Round 2 iterates three concrete takes
 * on it over the same four demo boards, which mirror the level ladder (levels 1,
 * 4, 7 and 10) and are validated against SAFE_CHOICE_LEVELS + pickRounds +
 * SCENE_ANSWER:
 *   A Sunny crossing drop (sun-)     — morning kerb: drag a road sign onto the
 *     kerb socket, or tap it.
 *   B Golden-hour sticker album (dusk-) — sunset scrapbook: drag the street
 *     photo onto a verdict sign, or tap a sign.
 *   C Moonlight glow signs (moon-)   — night crossing: drag a sign up its post
 *     to raise it, or tap it.
 * Reuses only the shared SafeChoiceArt (6 street scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon), Confetti and LumiSun. No new art
 * keys, stickers or messages. Never merged.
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
	prefix: 'sun' | 'dusk' | 'moon';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperDrag: string;
	helperHover: string;
	helperWrong: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sun',
		label: 'Sunny crossing drop',
		tagline: 'Drag a road sign onto the kerb socket — or just tap it',
		subtitle:
			'A bright morning kerb with layered hills, bunting, a zebra crossing, crossing lamp, flowers and Bunny the crossing guard. The street scene sits on a wooden easel frame; drag the green Safe or coral Not safe road sign onto the kerb socket, or simply tap the sign.',
		helperIdle: 'Look at the street scene, then drag or tap the matching sign.',
		helperDrag: 'Drag the sign onto the kerb socket — or drop it back.',
		helperHover: 'Let go to plant the sign on the kerb socket!',
		helperWrong: 'Not that sign — look at the scene and try again!',
		doneTitle: 'Sunny crossing complete!',
		doneSubtitle: 'Every sign matched the street scene.'
	},
	{
		key: 'B',
		prefix: 'dusk',
		label: 'Golden-hour sticker album',
		tagline: 'Drag the street photo onto a sign — or tap a sign',
		subtitle:
			'A warm golden-hour corner styled as a sticker album: string lights, glowing windows, long shadows and the street scene as a taped photo. Drag the photo onto the green Safe sign or the coral Not safe sign — or simply tap a sign to stick it there.',
		helperIdle: 'Look at the street photo, then drag it onto a sign — or tap a sign.',
		helperDrag: 'Drag the photo onto the matching sign — or drop it back.',
		helperHover: 'Let go to stick the photo on this sign!',
		helperWrong: 'Not that sign — check the photo and try again!',
		doneTitle: 'Sticker album complete!',
		doneSubtitle: 'Every photo stuck on the matching sign.'
	},
	{
		key: 'C',
		prefix: 'moon',
		label: 'Moonlight glow signs',
		tagline: 'Drag a sign up its post to raise it — or just tap it',
		subtitle:
			'A starry night crossing with a crescent moon, twinkling stars, fireflies, a glowing streetlamp, lit windows and Bunny. The street scene glows in a lightbox; drag the green Safe or coral Not safe sign up its post to raise it — or simply tap the sign.',
		helperIdle: 'Look at the street scene, then drag a sign up — or tap it.',
		helperDrag: 'Keep pulling the sign up its post to raise it!',
		helperHover: 'Let go to raise the glowing sign!',
		helperWrong: 'Not that sign — check the scene and try again!',
		doneTitle: 'Night crossing complete!',
		doneSubtitle: 'Every glowing sign matched the street scene.'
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
