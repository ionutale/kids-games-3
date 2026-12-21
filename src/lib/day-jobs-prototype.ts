/**
 * THROWAWAY PROTOTYPE — Day jobs redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * DAY_JOBS_LEVELS + getDayJobsLevel + pickRounds + SCENE_JOB:
 *   A Helper board (hb-)    — cork help station, scene in a wooden frame, badge rail.
 *   B Helper delivery (hd-) — street porch drop pad, drag/tap helper tokens from the tray.
 *   C Helper ring (hr-)     — garden ring, scene medallion with helper badges around it.
 * Reuses only the shared DayJobsArt, FruitArt (apple + watermelon), BunnyFace
 * (face.happy) and Confetti. No new art keys or messages. Never merged.
 */
import {
	DAY_JOBS_LEVELS,
	DAY_JOBS_ROUNDS,
	MAX_DAY_JOBS_LEVEL,
	SCENE_JOB,
	getDayJobsLevel,
	pickRounds,
	type DayJobsLevelConfig,
	type DayJobsRound,
	type JobId,
	type JobScene
} from './day-jobs.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'hb' | 'hd' | 'hr';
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
		prefix: 'hb',
		label: 'Helper board',
		tagline: 'Tap the helper badge who helps in the scene',
		subtitle:
			'A sunny help station with bunting, a shelf plant and Bunny as supervisor. The scene sits in a wooden frame; tap one helper name badge on the rail below.',
		doneTitle: 'Helper board complete!',
		doneSubtitle: 'Every helper found their scene.',
		helperIdle: 'Tap the helper badge who helps in the scene.',
		helperWrong: 'Not that helper — look at the scene and try again!'
	},
	{
		key: 'B',
		prefix: 'hd',
		label: 'Helper delivery',
		tagline: 'Drag the helper token to the scene — or tap the helper',
		subtitle:
			'A sunny street with a help-needed porch and Bunny as dispatcher. Helper tokens wait on the dispatch tray; drag the right token onto the scene drop pad, or tap it.',
		doneTitle: 'Helper delivery complete!',
		doneSubtitle: 'Every helper arrived on time.',
		helperIdle: 'Drag the helper token to the scene — or tap the helper.',
		helperWrong: 'Not that helper — drag the right one to the scene!'
	},
	{
		key: 'C',
		prefix: 'hr',
		label: 'Helper ring',
		tagline: 'Tap the helper badge in the ring around the scene',
		subtitle:
			'A garden ring with Bunny as gardener. The scene sits in a honey medallion and helper badges circle it above and below; tap the helper who helps.',
		doneTitle: 'Helper ring complete!',
		doneSubtitle: 'Every helper found their place in the ring.',
		helperIdle: 'Tap the helper in the ring around the scene.',
		helperWrong: 'Not that helper — check the scene and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const SCENE_IDS: JobScene[] = ['bandage', 'book', 'fire', 'kitchen', 'crops', 'bricks'];
export const JOB_IDS: JobId[] = ['doctor', 'teacher', 'firefighter', 'cook', 'farmer', 'builder'];

/** The real game deals DAY_JOBS_ROUNDS per level; the prototype shows one honey pip per round. */
export const TOTAL_HONEY_PIPS = DAY_JOBS_ROUNDS;

export interface DayJobsDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: JobScene;
	answer: JobId;
	answerIndex: number;
	options: JobId[];
	optionCount: number;
	label: string;
}

/**
 * One demo board per mirror level (1, 4, 7, 10). The seed picks a round dealt by
 * the real pickRounds so the varying answer position and option count are the
 * game's own dealing, not hand-written.
 */
const DEMO_SPECS: Array<{ id: number; level: number; seed: number }> = [
	{ id: 1, level: 1, seed: 2 },
	{ id: 2, level: 4, seed: 6 },
	{ id: 3, level: 7, seed: 8 },
	{ id: 4, level: 10, seed: 3 }
];

/** Expected deal for each demo spec; validateDemoBoards throws if the rules drift. */
const EXPECTED_BOARDS: ReadonlyArray<{
	id: number;
	level: number;
	scene: JobScene;
	answer: JobId;
	options: JobId[];
}> = [
	{ id: 1, level: 1, scene: 'book', answer: 'teacher', options: ['teacher', 'firefighter'] },
	{ id: 2, level: 4, scene: 'crops', answer: 'farmer', options: ['teacher', 'farmer', 'cook'] },
	{
		id: 3,
		level: 7,
		scene: 'bricks',
		answer: 'builder',
		options: ['doctor', 'cook', 'builder', 'teacher']
	},
	{
		id: 4,
		level: 10,
		scene: 'fire',
		answer: 'firefighter',
		options: ['farmer', 'cook', 'teacher', 'doctor', 'firefighter']
	}
];

/** Mirror levels along the ladder; must line up with the expected table above. */
const DEMO_LEVELS = [1, 4, 7, 10];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG (mulberry32) so the demo deal never changes between loads. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function configJobs(config: DayJobsLevelConfig): JobId[] {
	return [...new Set(config.scenes.map((scene) => SCENE_JOB[scene]))];
}

function validateRound(config: DayJobsLevelConfig, round: DayJobsRound, label: string): void {
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`${label}: scene ${round.scene} is not in level ${config.level}`);
	}
	if (round.answer !== SCENE_JOB[round.scene]) {
		throw new Error(`${label}: answer ${round.answer} does not match scene ${round.scene}`);
	}
	if (round.options.length !== config.optionCount) {
		throw new Error(
			`${label}: expected ${config.optionCount} options, got ${round.options.length}`
		);
	}
	if (new Set(round.options).size !== round.options.length) {
		throw new Error(`${label}: duplicate options (${round.options.join(', ')})`);
	}
	const allowed = configJobs(config);
	if (!round.options.every((job) => allowed.includes(job))) {
		throw new Error(`${label}: option outside level pool (${round.options.join(', ')})`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`${label}: answer ${round.answer} is missing from its options`);
	}
}

function buildDemoBoard(spec: { id: number; level: number; seed: number }): DayJobsDemoBoard {
	const config = getDayJobsLevel(spec.level);
	if (!config) throw new Error(`Missing DAY_JOBS_LEVELS entry for level ${spec.level}`);
	if (config.level !== spec.level || !DEMO_LEVELS.includes(spec.level)) {
		throw new Error(`Demo board ${spec.id} does not mirror a ladder level (${spec.level})`);
	}
	const expected = EXPECTED_BOARDS.find((entry) => entry.id === spec.id);
	if (!expected || expected.level !== spec.level) {
		throw new Error(`Demo board ${spec.id} is missing its expected deal for level ${spec.level}`);
	}
	const dealt = pickRounds(config, seeded(spec.seed));
	if (dealt.length !== DAY_JOBS_ROUNDS) {
		throw new Error(
			`Level ${spec.level} dealt ${dealt.length} rounds, expected ${DAY_JOBS_ROUNDS}`
		);
	}
	dealt.forEach((round, index) =>
		validateRound(config, round, `Demo board ${spec.id} round ${index + 1}`)
	);
	const first = dealt[0];
	if (
		first.scene !== expected.scene ||
		first.answer !== expected.answer ||
		first.options.join() !== expected.options.join()
	) {
		throw new Error(
			`Demo board ${spec.id} drifted: dealt ${first.scene} → ${first.answer} [${first.options.join(', ')}]`
		);
	}
	const answerIndex = first.options.indexOf(first.answer);
	if (answerIndex < 0) throw new Error(`Demo board ${spec.id}: answer is not among the options`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: first.scene,
		answer: first.answer,
		answerIndex,
		options: [...first.options],
		optionCount: config.optionCount,
		label: `Level ${config.level} · ${first.scene} → ${first.answer} · ${first.options.length} options · #${answerIndex + 1}`
	};
}

function validateDemoBoards(boards: DayJobsDemoBoard[]): void {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (DAY_JOBS_ROUNDS !== 3 || TOTAL_HONEY_PIPS !== 3) {
		throw new Error(`DAY_JOBS_ROUNDS must be 3 honey pips (got ${DAY_JOBS_ROUNDS})`);
	}
	if (MAX_DAY_JOBS_LEVEL !== 10) {
		throw new Error(`MAX_DAY_JOBS_LEVEL must be 10 (got ${MAX_DAY_JOBS_LEVEL})`);
	}
	if (DAY_JOBS_LEVELS.length !== 10) {
		throw new Error(`DAY_JOBS_LEVELS must list 10 levels (got ${DAY_JOBS_LEVELS.length})`);
	}
	if (boards.map((board) => board.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1, 2, 3, 4');
	}
	if (boards.map((board) => board.level).join() !== DEMO_LEVELS.join()) {
		throw new Error(`Demo boards must mirror levels ${DEMO_LEVELS.join(', ')}`);
	}
	for (const board of boards) {
		const config = getDayJobsLevel(board.level);
		const expected = EXPECTED_BOARDS.find((entry) => entry.id === board.id);
		if (!config || !expected) throw new Error(`Board ${board.id} has no rule config`);
		if (
			board.scene !== expected.scene ||
			board.answer !== expected.answer ||
			board.answer !== SCENE_JOB[board.scene] ||
			board.options.join() !== expected.options.join()
		) {
			throw new Error(`Board ${board.id} does not match the validated deal`);
		}
		if (board.optionCount !== config.optionCount || board.options.length !== config.optionCount) {
			throw new Error(`Board ${board.id} option count does not match level ${board.level}`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Board ${board.id} answerIndex ${board.answerIndex} is not the answer`);
		}
		if (
			board.label !==
			`Level ${board.level} · ${board.scene} → ${board.answer} · ${board.options.length} options · #${board.answerIndex + 1}`
		) {
			throw new Error(`Board ${board.id} label does not describe the deal`);
		}
	}
	if (new Set(boards.map((board) => board.scene)).size !== TOTAL_DEMO_BOARDS) {
		throw new Error('Demo boards must show four different scenes');
	}
	if (new Set(boards.map((board) => board.answer)).size !== TOTAL_DEMO_BOARDS) {
		throw new Error('Demo boards must cover four different answers');
	}
	if (boards.map((board) => board.optionCount).join() !== '2,3,4,5') {
		throw new Error(
			`Demo boards must climb 2 → 5 options (got ${boards.map((b) => b.optionCount).join()})`
		);
	}
	if (boards.map((board) => board.answerIndex).join() !== '0,1,2,4') {
		throw new Error('Demo boards must vary where the answer sits');
	}
	const seenJobs = new Set(boards.flatMap((board) => board.options));
	if (seenJobs.size !== JOB_IDS.length || !JOB_IDS.every((job) => seenJobs.has(job))) {
		throw new Error('Demo boards must cover all six jobs across answers and distractors');
	}
}

export const DEMO_BOARDS: DayJobsDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);
validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Banner + test summary of one demo board. */
export function demoBoardSummary(board: DayJobsDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.scene} → ${board.answer} / ${board.optionCount} options (#${board.answerIndex + 1})`;
}
