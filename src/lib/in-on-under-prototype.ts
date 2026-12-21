/**
 * THROWAWAY PROTOTYPE — In, on, under redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * IN_ON_UNDER_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Playroom word cards (pw-) — framed round picture on a playroom wall, tap a word card.
 *   B Bunny's kitchen places (ks-) — three place spots (pot / table / under stool) on the counter.
 *   C Bunny's bubble pond (bp-) — floating word bubbles over the pond, tap to pop one.
 * Reuses only the shared BatchSceneArt (existing in-on-under scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon win frame) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	IN_ON_UNDER_LEVELS,
	IN_ON_UNDER_ROUNDS,
	MAX_IN_ON_UNDER_LEVEL,
	SCENE_ANSWER,
	getInOnUnderLevel,
	pickRounds,
	type InOnUnderId,
	type InOnUnderScene
} from './in-on-under.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pw' | 'ks' | 'bp';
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
		prefix: 'pw',
		label: 'Playroom word cards',
		tagline: 'Tap the word card that tells where it is in the playroom picture',
		subtitle:
			'A sunny playroom with a window, curtains, a shelf of books, a patterned rug and Bunny as playmate. Read the framed round picture, then tap the word card that tells where it is.',
		doneTitle: 'Playroom tidy!',
		doneSubtitle: 'Every picture found its place.',
		helperIdle: 'Tap the word card that tells where it is.',
		helperWrong: 'Not that card — look at the picture and try again!'
	},
	{
		key: 'B',
		prefix: 'ks',
		label: "Bunny's kitchen places",
		tagline: 'Tap the place — pot, table or under the stool — that matches the picture',
		subtitle:
			'A tidy kitchen with a tiled wall, a sunny window, jars on a shelf, hanging pans and Bunny as chef. Look at the recipe-card picture, then tap the place that tells where it is: in the pot, on the table or under the stool.',
		doneTitle: 'Kitchen places sorted!',
		doneSubtitle: 'Every picture found its place.',
		helperIdle: 'Tap the place that tells where it is.',
		helperWrong: 'Not that place — check the picture and try again!'
	},
	{
		key: 'C',
		prefix: 'bp',
		label: "Bunny's bubble pond",
		tagline: 'Pop the floating word bubble that tells where it is in the pond picture',
		subtitle:
			'A sunny pond garden with hills, clouds, lily pads, reeds and Bunny as pond keeper. Look at the picture on the lily-pad board, then pop the floating bubble with the word that tells where it is.',
		doneTitle: 'Pond bubbles popped!',
		doneSubtitle: 'Every picture found its place.',
		helperIdle: 'Pop the bubble that tells where it is.',
		helperWrong: 'Not that bubble — look again and pop another!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** Arrow badge shown on the chosen answer for each place. */
export const PLACE_ARROW: Record<InOnUnderId, string> = {
	in: '↘',
	on: '↑',
	under: '↓'
};

export const PLACE_VALUES: InOnUnderId[] = ['in', 'on', 'under'];

export const DEMO_SCENES: InOnUnderScene[] = [
	'ball-in',
	'apple-in',
	'cup-on',
	'book-on',
	'cat-under',
	'box-under'
];

export const TOTAL_HONEY_PIPS = IN_ON_UNDER_ROUNDS;

export interface InOnUnderDemoBoard {
	id: number;
	level: number;
	seed: number;
	pick: number;
	scene: InOnUnderScene;
	answer: InOnUnderId;
	options: InOnUnderId[];
	label: string;
}

export interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	pick: number;
}

/** One board per mirror level (1, 4, 7, 10), each an actual round dealt by pickRounds. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, pick: 0 },
	{ id: 2, level: 4, seed: 6, pick: 0 },
	{ id: 3, level: 7, seed: 1, pick: 0 },
	{ id: 4, level: 10, seed: 1, pick: 1 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Tiny deterministic RNG (mulberry32-style) so pickRounds deals the same demo rounds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildDemoBoard(spec: DemoSpec): InOnUnderDemoBoard {
	const config = getInOnUnderLevel(spec.level);
	if (!config) throw new Error(`Missing IN_ON_UNDER_LEVELS entry for level ${spec.level}`);
	const rounds = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== IN_ON_UNDER_ROUNDS) {
		throw new Error(`pickRounds dealt ${rounds.length} rounds, expected ${IN_ON_UNDER_ROUNDS}`);
	}
	const round = rounds[spec.pick];
	if (!round) throw new Error(`Seed ${spec.seed} on level ${spec.level} has no round ${spec.pick}`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Scene ${round.scene} is not allowed on level ${spec.level}`);
	}
	if (!config.options.includes(round.answer)) {
		throw new Error(`Answer ${round.answer} is not an option on level ${spec.level}`);
	}
	if (round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(`Round scene ${round.scene} does not answer ${round.answer}`);
	}
	if (
		round.options.length !== config.options.length ||
		!round.options.every((option) => config.options.includes(option))
	) {
		throw new Error(`Options [${round.options.join(', ')}] differ from level ${spec.level}`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Level ${spec.level} round has no ${round.answer} option`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		pick: spec.pick,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · ${round.options.length} options [${round.options.join(', ')}]`
	};
}

/** Cross-checks every demo board against the real rules lib and round generator. */
export function validateDemoBoards(specs: DemoSpec[], boards: InOnUnderDemoBoard[]): void {
	if (specs.length !== 4 || boards.length !== specs.length) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	if (MAX_IN_ON_UNDER_LEVEL !== 10 || IN_ON_UNDER_LEVELS.length !== 10) {
		throw new Error('IN_ON_UNDER_LEVELS no longer has 10 levels');
	}
	if (IN_ON_UNDER_LEVELS[IN_ON_UNDER_LEVELS.length - 1]?.level !== MAX_IN_ON_UNDER_LEVEL) {
		throw new Error('Last IN_ON_UNDER_LEVELS entry is not the max level');
	}
	if (boards.map((board) => board.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1, 4, 7, 10');
	}
	if (boards.map((board) => board.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	for (const [index, board] of boards.entries()) {
		const spec = specs[index];
		const config = getInOnUnderLevel(spec.level);
		if (!config) throw new Error(`Missing level ${spec.level}`);
		if (board.level !== config.level || board.id !== spec.id) {
			throw new Error(`Board ${board.id} does not match its spec`);
		}
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Board ${board.id} scene ${board.scene} is not in level ${config.level}`);
		}
		if (!config.options.includes(board.answer) || board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(`Board ${board.id} answer ${board.answer} is not valid`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${board.id} options miss its answer`);
		}
		if (
			board.options.length !== config.options.length ||
			!config.options.every((option) => board.options.includes(option))
		) {
			throw new Error(`Board ${board.id} options do not match level ${config.level}`);
		}
		const again = pickRounds(config, seeded(spec.seed))[spec.pick];
		if (!again)
			throw new Error(`Seed ${spec.seed} on level ${spec.level} dealt no round ${spec.pick}`);
		if (
			again.scene !== board.scene ||
			again.answer !== board.answer ||
			again.options.join('|') !== board.options.join('|')
		) {
			throw new Error(
				`Board ${board.id} does not match pickRounds(level ${config.level}, seed ${spec.seed})`
			);
		}
	}
	if (!PLACE_VALUES.every((value) => boards.some((board) => board.answer === value))) {
		throw new Error('Demo boards must cover in, on and under answers');
	}
	const optionCounts = new Set(boards.map((board) => board.options.length));
	if (!optionCounts.has(2) || !optionCounts.has(3)) {
		throw new Error('Demo boards must cover both 2-option and 3-option rounds');
	}
	if (new Set(boards.map((board) => board.scene)).size !== 4) {
		throw new Error('Demo boards should show four distinct scenes');
	}
}

const BUILT_BOARDS = DEMO_SPECS.map(buildDemoBoard);
validateDemoBoards(DEMO_SPECS, BUILT_BOARDS);

export const DEMO_BOARDS: InOnUnderDemoBoard[] = BUILT_BOARDS;

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: InOnUnderScene): string {
	return `batch.in-on-under.${scene}`;
}
