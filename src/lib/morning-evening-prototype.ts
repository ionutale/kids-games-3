/**
 * THROWAWAY PROTOTYPE — Morning or evening redesign, round 2 (sorting tray iterations).
 *
 * Round 1 picked mechanic A "Sorting trays". Round 2 keeps the same four demo
 * boards, which mirror the level ladder (levels 1, 4, 7 and 10) and are
 * validated against MORNING_EVENING_LEVELS + pickRounds + SCENE_ANSWER, and
 * iterates three concrete interaction + sticker/UI takes on the sorting tray:
 *   A Sunny kitchen toss (sk-)  — golden kitchen table, felt trays, easel polaroid.
 *   B Twilight lantern picnic (lp-) — dusk terrace, string lights, wicker mats.
 *   C Playroom posting boxes (pp-) — bright craft playroom, wooden posting slots.
 * Reuses only the shared BatchSceneArt (the six morning-evening scenes),
 * BunnyFace (face.happy), FruitArt (apple + watermelon win stickers) and
 * Confetti. No new art keys or messages. Never merged.
 */
import {
	MORNING_EVENING_LEVELS,
	MORNING_EVENING_ROUNDS,
	MAX_MORNING_EVENING_LEVEL,
	SCENE_ANSWER,
	pickRounds,
	type MorningEveningId,
	type MorningEveningLevelConfig,
	type MorningEveningRound,
	type MorningEveningScene
} from './morning-evening.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sk' | 'lp' | 'pp';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	cardKind: string;
	trayKind: string;
	timeOfDay: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'sk',
		label: 'Sunny kitchen toss',
		tagline: 'Drag or tap the easel card onto the sunrise or twilight felt tray',
		subtitle:
			'A golden-morning kitchen with a sunlit window, checkered tablecloth, shelf, mug and the shared Bunny helper. Lift the routine card off its easel and drop it on the honey sunrise felt tray for Morning or the indigo twilight felt tray for Evening — or simply tap a tray.',
		doneTitle: 'Sorting trays complete!',
		doneSubtitle: 'Every routine found its time of day.',
		helperIdle: 'Drag the card to a felt tray — or tap a tray.',
		helperWrong: 'Not that tray — think about morning or evening and try again!',
		cardKind: 'Easel polaroid card',
		trayKind: 'Felt sorting trays',
		timeOfDay: 'Golden morning kitchen'
	},
	{
		key: 'B',
		prefix: 'lp',
		label: 'Twilight lantern picnic',
		tagline: 'Carry the glowing lantern card onto the sunrise or moonlit picnic mat',
		subtitle:
			'A dusk picnic terrace under sagging string lights, a crescent moon, paper lanterns and drifting fireflies. Carry the glowing lantern card to the apricot sunrise mat for Morning or the indigo moonlit mat for Evening — or just tap a mat.',
		doneTitle: 'Lantern picnic complete!',
		doneSubtitle: 'Every routine found its time of day.',
		helperIdle: 'Carry the glowing card to a picnic mat — or tap a mat.',
		helperWrong: 'Not that mat — feel the time of day and try again!',
		cardKind: 'Glowing lantern card',
		trayKind: 'Woven picnic mats',
		timeOfDay: 'Twilight lantern terrace'
	},
	{
		key: 'C',
		prefix: 'pp',
		label: 'Playroom posting boxes',
		tagline: 'Post the clipboard card into the sunrise or moonlit posting box',
		subtitle:
			'A bright craft playroom with a porthole window, paper garland, corkboard notes and a toy shelf. Pull the routine card off its clipboard stand and post it through the sunrise slot for Morning or the moonlit slot for Evening — or simply tap a box.',
		doneTitle: 'Posting boxes complete!',
		doneSubtitle: 'Every routine found its time of day.',
		helperIdle: 'Post the card in a box — or tap a box.',
		helperWrong: 'Not that box — check the routine and try again!',
		cardKind: 'Clipboard routine card',
		trayKind: 'Wooden posting boxes',
		timeOfDay: 'Bright craft playroom'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Interaction timings kept in lockstep with Round 1 and the real game feel. */
export const HOLD_MS = 1040;
export const PIP_DELAY_MS = 140;
export const WRONG_LOCK_MS = 900;
export const DRAG_THRESHOLD_PX = 8;
export const SPARK_COUNT = 6;

/** All six morning-evening routine scenes, in day order. */
export const DEMO_SCENES: MorningEveningScene[] = [
	'sunrise',
	'breakfast',
	'brush-am',
	'sunset',
	'pajamas',
	'bedtime'
];

export const DEMO_WIN_FRUITS: Array<{ fruit: 'apple' | 'watermelon'; i: number }> = [
	{ fruit: 'apple', i: 0 },
	{ fruit: 'watermelon', i: 2 }
];

export const TOTAL_HONEY_PIPS = MORNING_EVENING_ROUNDS;

export interface MorningEveningDemoBoard {
	id: number;
	level: number;
	seed: number;
	round: number;
	scene: MorningEveningScene;
	answer: MorningEveningId;
	options: MorningEveningId[];
	answerIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	scene: MorningEveningScene;
	seed: number;
	round: number;
}

/** One board per mirror level (1, 4, 7, 10), dealt by seeded real pickRounds. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, scene: 'sunrise', seed: 1, round: 0 },
	{ id: 2, level: 4, scene: 'breakfast', seed: 2, round: 0 },
	{ id: 3, level: 7, scene: 'pajamas', seed: 4, round: 0 },
	{ id: 4, level: 10, scene: 'sunset', seed: 2, round: 2 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic LCG so each demo board is dealt by the real pickRounds. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: DemoSpec): MorningEveningDemoBoard {
	const config: MorningEveningLevelConfig | undefined = MORNING_EVENING_LEVELS.find(
		(entry) => entry.level === spec.level
	);
	if (!config) throw new Error(`Missing MORNING_EVENING_LEVELS entry for level ${spec.level}`);
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${spec.scene}`);
	}
	const rounds: MorningEveningRound[] = pickRounds(config, seeded(spec.seed));
	const round = rounds[spec.round];
	if (!round)
		throw new Error(`Seed ${spec.seed} at level ${spec.level} dealt no round ${spec.round}`);
	if (round.scene !== spec.scene) {
		throw new Error(
			`Seed ${spec.seed} at level ${spec.level} round ${spec.round} dealt ${round.scene}, expected ${spec.scene}`
		);
	}
	const expected = SCENE_ANSWER[spec.scene];
	if (round.answer !== expected) {
		throw new Error(
			`Round answer ${round.answer} does not match SCENE_ANSWER[${spec.scene}] = ${expected}`
		);
	}
	const options = [...round.options];
	if (
		options.length !== 2 ||
		new Set(options).size !== 2 ||
		!options.includes(round.answer) ||
		!options.includes('morning') ||
		!options.includes('evening')
	) {
		throw new Error(
			`Level ${spec.level} round ${spec.round} options are not one morning + one evening choice`
		);
	}
	const answerIndex = options.indexOf(round.answer);
	if (answerIndex < 0) {
		throw new Error(`Answer ${round.answer} is missing from its own options`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		round: spec.round,
		scene: round.scene,
		answer: round.answer,
		options,
		answerIndex,
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · options ${options.join('/')} → #${answerIndex + 1}`
	};
}

export const DEMO_BOARDS: MorningEveningDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Throws whenever the four demo boards stop matching the real game rules. */
export function validateDemoBoards(boards: readonly MorningEveningDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (boards.map((b) => b.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	if (boards.map((b) => b.level).join(',') !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1,4,7,10');
	}
	if (MAX_MORNING_EVENING_LEVEL !== 10) {
		throw new Error(`Expected MAX_MORNING_EVENING_LEVEL 10, got ${MAX_MORNING_EVENING_LEVEL}`);
	}
	if (MORNING_EVENING_ROUNDS !== 3 || TOTAL_HONEY_PIPS !== MORNING_EVENING_ROUNDS) {
		throw new Error('Expected MORNING_EVENING_ROUNDS / TOTAL_HONEY_PIPS to both be 3');
	}
	if (new Set(boards.map((b) => b.scene)).size !== boards.length) {
		throw new Error('Demo boards should show four different routine scenes');
	}
	if (!boards.some((b) => b.answer === 'morning') || !boards.some((b) => b.answer === 'evening')) {
		throw new Error('Demo boards must include both morning and evening answers');
	}
	if (new Set(boards.map((b) => b.answerIndex)).size !== 2) {
		throw new Error('Demo boards must vary the answer position');
	}
	for (const board of boards) {
		const config = MORNING_EVENING_LEVELS.find((entry) => entry.level === board.level);
		if (!config || !config.scenes.includes(board.scene)) {
			throw new Error(
				`Demo board ${board.id}: scene ${board.scene} not allowed at L${board.level}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Demo board ${board.id}: answer disagrees with SCENE_ANSWER`);
		}
		if (board.options.length !== 2 || board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Demo board ${board.id}: answerIndex disagrees with options`);
		}
	}
	const sceneKeys = Object.keys(SCENE_ANSWER);
	if (
		DEMO_SCENES.length !== sceneKeys.length ||
		!sceneKeys.every((scene) => (DEMO_SCENES as string[]).includes(scene))
	) {
		throw new Error('DEMO_SCENES must cover all six SCENE_ANSWER scenes');
	}
}

validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: MorningEveningScene): string {
	return `batch.morning-evening.${scene}`;
}

export function optionScene(value: MorningEveningId): MorningEveningScene {
	return value === 'morning' ? 'sunrise' : 'sunset';
}
