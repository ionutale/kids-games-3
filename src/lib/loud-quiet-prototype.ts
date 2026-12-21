/**
 * THROWAWAY PROTOTYPE — Loud or quiet redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from the
 * real rules:
 *   A Sound pads meadow (sp-) — tap one of two big meadow pads.
 *   B Volume fader studio (vf-) — tap a stop on a vertical studio fader.
 *   C Sound seesaw (ss-) — tip a garden seesaw toward the matching pan.
 *
 * Each board is a real round dealt by `pickRounds(config, seededRand(seed))`
 * for that level, validated against `SCENE_ANSWER`, `LOUD_QUIET_LEVELS` and the
 * exact seeded replay. Reuses only the shared BatchSceneArt cues, BunnyFace
 * (face.happy), FruitArt (fruit.apple / fruit.watermelon) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	LOUD_QUIET_LEVELS,
	LOUD_QUIET_ROUNDS,
	MAX_LOUD_QUIET_LEVEL,
	SCENE_ANSWER,
	getLoudQuietLevel,
	pickRounds,
	type LoudQuietId,
	type LoudQuietLevelConfig,
	type LoudQuietRound,
	type LoudQuietScene
} from './loud-quiet.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sp' | 'vf' | 'ss';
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
		prefix: 'sp',
		label: 'Sound pads meadow',
		tagline: 'Tap the loud or quiet meadow pad that matches the sound cue',
		subtitle:
			'A sunny meadow with two big pads — loud and quiet — below the sound cue, with Bunny as guide. Tap the pad that matches the sound.',
		doneTitle: 'Meadow sounds sorted!',
		doneSubtitle: 'Every sound found its pad.',
		helperIdle: 'Tap the meadow pad that matches the sound.',
		helperWrong: 'Not that pad — look at the sound cue and try again!'
	},
	{
		key: 'B',
		prefix: 'vf',
		label: 'Volume fader studio',
		tagline: 'Tap a stop on the studio volume fader that matches the sound cue',
		subtitle:
			'A cosy music studio with string lights, a speaker and a tall volume fader. Tap the top or bottom stop that matches the sound cue.',
		doneTitle: 'Studio fader solved!',
		doneSubtitle: 'Every sound found its level.',
		helperIdle: 'Tap the fader stop that matches the sound.',
		helperWrong: 'Not that stop — check the sound cue and try again!'
	},
	{
		key: 'C',
		prefix: 'ss',
		label: 'Sound seesaw',
		tagline: 'Tip the garden seesaw toward loud or quiet for the sound cue',
		subtitle:
			'A sunny garden seesaw with a loud pan and a quiet pan. Tap the pan that matches the sound cue and tip the beam.',
		doneTitle: 'Seesaw balanced!',
		doneSubtitle: 'Every sound tipped the right way.',
		helperIdle: 'Tap the seesaw pan that matches the sound.',
		helperWrong: 'Not that side — check the sound cue and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** The 6 existing sound-cue scenes, all rendered by the shared BatchSceneArt. */
export const DEMO_SCENES: LoudQuietScene[] = [
	'drum',
	'siren',
	'cheer',
	'whisper',
	'library',
	'sleep'
];

/** The win card reuses the two approved realistic fruit stickers. */
export const WIN_FRUITS = ['apple', 'watermelon'] as const;

export const TOTAL_HONEY_PIPS = LOUD_QUIET_ROUNDS;

/** Level ladder mirrors the real level bands: 1 (early), 4 (mid), 7 and 10 (all). */
export const LADDER_LEVELS = [1, 4, 7, 10] as const;

const REQUIRED_OPTIONS: LoudQuietId[] = ['loud', 'quiet'];
const SEED_LIMIT = 5000;

/** Deterministic mulberry32 PRNG so each demo board is a real seeded deal. */
export function seededRand(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export interface DemoBoardSpec {
	id: number;
	level: number;
	scene: LoudQuietScene;
	options: [LoudQuietId, LoudQuietId];
}

/**
 * Four boards over the level ladder 1 / 4 / 7 / 10 covering both answers
 * (loud + quiet), both option orders and both correct-option slots.
 */
export const DEMO_SPECS: DemoBoardSpec[] = [
	{ id: 1, level: 1, scene: 'drum', options: ['loud', 'quiet'] },
	{ id: 2, level: 4, scene: 'library', options: ['quiet', 'loud'] },
	{ id: 3, level: 7, scene: 'siren', options: ['quiet', 'loud'] },
	{ id: 4, level: 10, scene: 'sleep', options: ['loud', 'quiet'] }
];

export interface LoudQuietDemoBoard {
	id: number;
	level: number;
	scene: LoudQuietScene;
	answer: LoudQuietId;
	options: LoudQuietId[];
	optionIndex: number;
	seed: number;
	roundIndex: number;
	label: string;
}

function findSeedRound(
	config: LoudQuietLevelConfig,
	spec: DemoBoardSpec
): { seed: number; roundIndex: number; round: LoudQuietRound } {
	for (let seed = 1; seed <= SEED_LIMIT; seed += 1) {
		const rounds = pickRounds(config, seededRand(seed));
		if (rounds.length !== LOUD_QUIET_ROUNDS) {
			throw new Error(`pickRounds returned ${rounds.length} rounds for level ${config.level}`);
		}
		for (let roundIndex = 0; roundIndex < rounds.length; roundIndex += 1) {
			const round = rounds[roundIndex];
			if (round.scene !== spec.scene) continue;
			if (round.options.join(',') !== spec.options.join(',')) continue;
			return { seed, roundIndex, round };
		}
	}
	throw new Error(
		`No seeded pickRounds round for level ${spec.level} scene ${spec.scene} with options ${spec.options.join('/')}`
	);
}

function buildDemoBoard(spec: DemoBoardSpec): LoudQuietDemoBoard {
	const config = getLoudQuietLevel(spec.level);
	if (!config) throw new Error(`Missing LOUD_QUIET_LEVELS entry for level ${spec.level}`);
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not include scene ${spec.scene}`);
	}
	if ([...spec.options].sort().join(',') !== [...REQUIRED_OPTIONS].sort().join(',')) {
		throw new Error(`Demo board ${spec.id} options must be loud + quiet in some order`);
	}
	const { seed, roundIndex, round } = findSeedRound(config, spec);
	const answer = SCENE_ANSWER[round.scene];
	if (round.answer !== answer) {
		throw new Error(
			`Demo board ${spec.id}: round answer ${round.answer} disagrees with SCENE_ANSWER[${round.scene}]`
		);
	}
	if (round.options.length !== 2 || !round.options.includes(answer)) {
		throw new Error(
			`Demo board ${spec.id}: options ${round.options.join('/')} do not contain answer ${answer}`
		);
	}
	const optionIndex = round.options.indexOf(answer);
	return {
		id: spec.id,
		level: config.level,
		scene: round.scene,
		answer,
		options: [...round.options],
		optionIndex,
		seed,
		roundIndex,
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · options ${round.options.join(' / ')} · seed ${seed} #${roundIndex + 1}`
	};
}

/** Throws if the demo boards break the real loud-quiet rules or coverage. */
export function validateDemoBoards(boards: LoudQuietDemoBoard[]): void {
	if (boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${DEMO_SPECS.length} demo boards, got ${boards.length}`);
	}
	if (LADDER_LEVELS.some((level) => level < 1 || level > MAX_LOUD_QUIET_LEVEL)) {
		throw new Error(`LADDER_LEVELS must stay inside 1..${MAX_LOUD_QUIET_LEVEL}`);
	}
	const seenIds = new Set<number>();
	const levels: number[] = [];
	for (let index = 0; index < boards.length; index += 1) {
		const board = boards[index];
		if (board.id !== index + 1 || seenIds.has(board.id)) {
			throw new Error(`Demo board id ${board.id} out of sequence at index ${index}`);
		}
		seenIds.add(board.id);
		levels.push(board.level);
		const config = getLoudQuietLevel(board.level);
		if (!config) throw new Error(`Missing LOUD_QUIET_LEVELS entry for board ${board.id}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`Board ${board.id}: scene ${board.scene} is not allowed at level ${board.level}`
			);
		}
		const listed = LOUD_QUIET_LEVELS.find(
			(entry) => entry.level === board.level && entry.scenes.includes(board.scene)
		);
		if (!listed) {
			throw new Error(
				`Board ${board.id}: LOUD_QUIET_LEVELS has no level ${board.level} scene ${board.scene}`
			);
		}
		const expected = SCENE_ANSWER[board.scene];
		if (board.answer !== expected) {
			throw new Error(
				`Board ${board.id}: answer ${board.answer} disagrees with SCENE_ANSWER ${expected}`
			);
		}
		if (
			board.options.length !== 2 ||
			new Set(board.options).size !== 2 ||
			!REQUIRED_OPTIONS.every((option) => board.options.includes(option))
		) {
			throw new Error(`Board ${board.id}: options ${board.options.join('/')} must be loud + quiet`);
		}
		if (board.optionIndex !== board.options.indexOf(board.answer) || board.optionIndex < 0) {
			throw new Error(
				`Board ${board.id}: optionIndex ${board.optionIndex} does not point at ${board.answer}`
			);
		}
		if (
			!Number.isInteger(board.seed) ||
			board.seed < 1 ||
			board.seed > SEED_LIMIT ||
			board.roundIndex < 0 ||
			board.roundIndex >= LOUD_QUIET_ROUNDS
		) {
			throw new Error(`Board ${board.id}: invalid seed/round metadata`);
		}
		const configReplay = getLoudQuietLevel(board.level);
		if (!configReplay) throw new Error(`Missing config for demo board ${board.id}`);
		const rounds = pickRounds(configReplay, seededRand(board.seed));
		const round = rounds[board.roundIndex];
		if (
			!round ||
			round.scene !== board.scene ||
			round.answer !== board.answer ||
			round.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id}: seeded pickRounds replay does not match the board`);
		}
	}
	if (levels.join(',') !== LADDER_LEVELS.join(',')) {
		throw new Error(
			`Demo boards must follow ladder ${LADDER_LEVELS.join(',')} (got ${levels.join(',')})`
		);
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('loud') || !answers.has('quiet')) {
		throw new Error('Demo boards must cover both loud and quiet answers');
	}
	if (
		!boards.some((board) => board.options[0] === 'loud') ||
		!boards.some((board) => board.options[0] === 'quiet')
	) {
		throw new Error('Demo boards must cover both option orders (loud first and quiet first)');
	}
	for (const answer of REQUIRED_OPTIONS) {
		for (const slot of [0, 1]) {
			if (!boards.some((board) => board.answer === answer && board.optionIndex === slot)) {
				throw new Error(`Demo boards must cover ${answer} as option #${slot + 1}`);
			}
		}
	}
}

export const DEMO_BOARDS: LoudQuietDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);
validateDemoBoards(DEMO_BOARDS);

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function optionMessageKey(value: LoudQuietId): 'loudquiet_loud' | 'loudquiet_quiet' {
	return value === 'loud' ? 'loudquiet_loud' : 'loudquiet_quiet';
}
