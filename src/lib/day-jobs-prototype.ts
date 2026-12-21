/**
 * THROWAWAY PROTOTYPE — Day jobs redesign, round 2 (helper board iterations).
 *
 * Round 1 picked A — Helper board. This round keeps that mechanic (a sunny
 * help station with a pinned scene and a rail of helper name badges) and
 * prototypes three interaction + sticker/UI iterations over the same four demo
 * boards, which mirror the level ladder (levels 1, 4, 7, 10) and are validated
 * against DAY_JOBS_LEVELS + getDayJobsLevel + pickRounds + SCENE_JOB at module
 * load:
 *   A Sunny cork station (hc-)      — morning cork station, tap or drag a badge onto the frame.
 *   B Twilight lantern board (hl-)  — dusk lantern board, tap a glowing brass tag.
 *   C Paper-pop garden stage (hp-)  — midday paper-craft stage, tap or drag a felt button.
 * Reuses only the shared DayJobsArt (six scenes), FruitArt (apple +
 * watermelon), BunnyFace (face.happy) and Confetti. No new art keys, no new
 * messages. Never merged.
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

export type PrototypeIterationKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeIterationKey;
	prefix: 'hc' | 'hl' | 'hp';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperWrong: string;
	/** Time-of-day art direction for this iteration. */
	timeOfDay: string;
	/** Dominant craft materials for this iteration. */
	material: string;
	/** Whether helper badges can also be dragged onto the scene surface (tap always works). */
	drag: boolean;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		prefix: 'hc',
		label: 'Sunny cork station',
		tagline: 'Morning cork station — tap a badge or drag it onto the frame',
		subtitle:
			'A sunlit cork help station with bunting, a shelf plant and Bunny as supervisor. Tap a helper badge on the wooden rail — or drag it onto the pinned scene frame.',
		doneTitle: 'Sunny cork station complete!',
		doneSubtitle: 'Every helper pinned to the right scene.',
		helperIdle: 'Tap a helper badge — or drag it onto the frame.',
		helperWrong: 'Not that helper — look at the scene and try again!',
		timeOfDay: 'Morning sun',
		material: 'Cork, wood & wax seal',
		drag: true
	},
	{
		key: 'B',
		prefix: 'hl',
		label: 'Twilight lantern board',
		tagline: 'Twilight lantern board — tap a glowing brass tag to light the scene',
		subtitle:
			'A cozy twilight help station with paper lanterns, string lights and Bunny as night keeper. Tap the glowing helper tag on the brass rail to light the window scene.',
		doneTitle: 'Twilight lantern board aglow!',
		doneSubtitle: 'Every helper lit the right scene.',
		helperIdle: 'Tap the glowing helper tag that lights the scene.',
		helperWrong: 'That lantern dimmed — check the scene and try again!',
		timeOfDay: 'Twilight dusk',
		material: 'Walnut, brass & lantern glass',
		drag: false
	},
	{
		key: 'C',
		prefix: 'hp',
		label: 'Paper-pop garden stage',
		tagline: 'Paper-pop garden stage — tap a felt button or drag it onto the stage',
		subtitle:
			'A bright paper-craft garden stage with layered hills, butterflies and Bunny as stage hand. Tap a felt helper button on the clothesline — or drag it onto the pop-up scene.',
		doneTitle: 'Paper-pop garden stage complete!',
		doneSubtitle: 'Every helper popped into the right scene.',
		helperIdle: 'Tap a felt button — or drag it onto the pop-up stage.',
		helperWrong: 'Not that helper — try another felt button!',
		timeOfDay: 'Midday bright',
		material: 'Paper cut-outs & stitched felt',
		drag: true
	}
];

export const PROTOTYPE_KEYS: PrototypeIterationKey[] = PROTOTYPE_ITERATIONS.map((item) => item.key);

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

/** Expected iteration table; validateIterations throws if copy or prefixes drift. */
const EXPECTED_ITERATIONS: ReadonlyArray<{
	key: PrototypeIterationKey;
	prefix: string;
	label: string;
	drag: boolean;
}> = [
	{ key: 'A', prefix: 'hc', label: 'Sunny cork station', drag: true },
	{ key: 'B', prefix: 'hl', label: 'Twilight lantern board', drag: false },
	{ key: 'C', prefix: 'hp', label: 'Paper-pop garden stage', drag: true }
];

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

function validateIterations(items: PrototypeIteration[]): void {
	if (items.length !== EXPECTED_ITERATIONS.length) {
		throw new Error(`Expected ${EXPECTED_ITERATIONS.length} iterations, got ${items.length}`);
	}
	if (PROTOTYPE_KEYS.join() !== 'A,B,C') {
		throw new Error(`Iteration keys must be A, B, C (got ${PROTOTYPE_KEYS.join()})`);
	}
	for (const expected of EXPECTED_ITERATIONS) {
		const item = items.find((entry) => entry.key === expected.key);
		if (!item) throw new Error(`Missing iteration ${expected.key}`);
		if (item.prefix !== expected.prefix || item.label !== expected.label) {
			throw new Error(
				`Iteration ${item.key} drifted: ${item.prefix} ${item.label} (expected ${expected.prefix} ${expected.label})`
			);
		}
		if (item.drag !== expected.drag) {
			throw new Error(
				`Iteration ${item.key} drag flag ${item.drag} does not match ${expected.drag}`
			);
		}
		for (const field of [
			'tagline',
			'subtitle',
			'doneTitle',
			'doneSubtitle',
			'helperIdle',
			'helperWrong',
			'timeOfDay',
			'material'
		] as const) {
			if (typeof item[field] !== 'string' || item[field].trim().length === 0) {
				throw new Error(`Iteration ${item.key} is missing ${field}`);
			}
		}
	}
	for (const field of [
		'label',
		'tagline',
		'subtitle',
		'doneTitle',
		'doneSubtitle',
		'helperIdle',
		'helperWrong',
		'material',
		'timeOfDay'
	] as const) {
		const values = items.map((item) => item[field]);
		if (new Set(values).size !== items.length) {
			throw new Error(`Iterations must differ in ${field}`);
		}
	}
	if (items.filter((item) => item.drag).length !== 2) {
		throw new Error('Exactly two iterations (A and C) support drag-onto-scene');
	}
	if (new Set(items.map((item) => item.prefix)).size !== items.length) {
		throw new Error('Iteration prefixes must be unique');
	}
}

export const DEMO_BOARDS: DayJobsDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);
validateDemoBoards(DEMO_BOARDS);
validateIterations(PROTOTYPE_ITERATIONS);

export function isPrototypeKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeIterationKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

/** Banner + test summary of one demo board. */
export function demoBoardSummary(board: DayJobsDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.scene} → ${board.answer} / ${board.optionCount} options (#${board.answerIndex + 1})`;
}

/** One-line summary of an iteration for the banner + state checks. */
export function iterationSummary(item: PrototypeIteration): string {
	return `${item.key} ${item.label} · ${item.timeOfDay} · ${item.material} · ${item.drag ? 'tap + drag' : 'tap only'}`;
}
