/**
 * THROWAWAY PROTOTYPE — New or old redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * NEW_OLD_LEVELS + getNewOldLevel + pickRounds + SCENE_ANSWER:
 *   A Toy shop window (sw-) — tap the New/Old price tag under the display window.
 *   B Conveyor sorting bins (cv-) — tap the New/Old crate to send the toy down the belt.
 *   C Repair bench stamps (rb-) — press the New/Old ink stamp onto the repair card.
 * Reuses only the shared BatchSceneArt (game="new-old", 6 existing scenes),
 * BunnyFace (face.happy), FruitArt (apple + watermelon) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	MAX_NEW_OLD_LEVEL,
	NEW_OLD_LEVELS,
	NEW_OLD_ROUNDS,
	SCENE_ANSWER,
	getNewOldLevel,
	pickRounds,
	type NewOldId,
	type NewOldLevelConfig,
	type NewOldRound,
	type NewOldScene
} from './new-old.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sw' | 'cv' | 'rb';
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
		prefix: 'sw',
		label: 'Toy shop window',
		tagline: 'Tap the New or Old price tag under the toy-shop window',
		subtitle:
			'A sunny toy shop with a striped awning, a glass display window with the toy on a pedestal and Bunny as shopkeeper. Tap the price tag that matches the toy in the window.',
		doneTitle: 'Shop window sorted!',
		doneSubtitle: 'Every toy found its label.',
		helperIdle: 'Tap the New or Old price tag under the toy in the shop window.',
		helperWrong: 'Not that tag — look closely at the toy and try again!'
	},
	{
		key: 'B',
		prefix: 'cv',
		label: 'Conveyor sorting bins',
		tagline: 'Tap the New or Old crate to send the toy down the belt',
		subtitle:
			'A busy sorting room with a rolling conveyor belt, a glowing lamp, spinning gears and Bunny as foreman. Tap the crate where the toy belongs and watch it roll down the belt.',
		doneTitle: 'Belt sorted!',
		doneSubtitle: 'Every toy rolled to the right crate.',
		helperIdle: 'Tap the New or Old crate to send the toy down the belt.',
		helperWrong: 'Wrong crate — watch the toy and try again!'
	},
	{
		key: 'C',
		prefix: 'rb',
		label: 'Repair bench stamps',
		tagline: 'Press the New or Old ink stamp onto the repair card',
		subtitle:
			'A cozy repair workbench with a pegboard, a desk lamp, hanging tools and Bunny as inspector. Tap a rubber stamp to mark the inspection card new or old.',
		doneTitle: 'Bench stamped!',
		doneSubtitle: 'Every card got its stamp.',
		helperIdle: 'Press the New or Old stamp onto the repair card.',
		helperWrong: 'That stamp does not match — look again and try!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: NewOldScene[] = [
	'shiny-shoe',
	'gift',
	'fresh-book',
	'worn-shoe',
	'torn-book',
	'faded-toy'
];

export const TOTAL_HONEY_PIPS = NEW_OLD_ROUNDS;

export interface NewOldDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	scene: NewOldScene;
	answer: NewOldId;
	options: NewOldId[];
	label: string;
}

/** One board per mirror level (1, 4, 7, 10), dealt from seeded pickRounds rounds. */
const DEMO_SPECS = [
	{ id: 1, level: 1, seed: 6, roundIndex: 0 },
	{ id: 2, level: 4, seed: 4, roundIndex: 1 },
	{ id: 3, level: 7, seed: 5, roundIndex: 0 },
	{ id: 4, level: 10, seed: 5, roundIndex: 1 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: (typeof DEMO_SPECS)[number]): NewOldDemoBoard {
	const listed = NEW_OLD_LEVELS.find((entry) => entry.level === spec.level);
	if (!listed) throw new Error(`Missing NEW_OLD_LEVELS entry for level ${spec.level}`);
	const config: NewOldLevelConfig | undefined = getNewOldLevel(spec.level);
	if (!config) throw new Error(`getNewOldLevel(${spec.level}) returned nothing`);
	if (listed !== config)
		throw new Error(`getNewOldLevel(${spec.level}) disagrees with NEW_OLD_LEVELS`);
	if (spec.roundIndex < 0 || spec.roundIndex >= NEW_OLD_ROUNDS) {
		throw new Error(
			`Level ${spec.level} demo round ${spec.roundIndex} is outside 0..${NEW_OLD_ROUNDS - 1}`
		);
	}
	const rounds = pickRounds(config, seeded(spec.seed));
	const round: NewOldRound | undefined = rounds[spec.roundIndex];
	if (!round)
		throw new Error(`pickRounds returned no round ${spec.roundIndex} for level ${spec.level}`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${spec.level} does not allow scene ${round.scene}`);
	}
	const expected = SCENE_ANSWER[round.scene];
	if (round.answer !== expected) {
		throw new Error(`Scene ${round.scene} answered ${round.answer}, expected ${expected}`);
	}
	if (
		round.options.length !== 2 ||
		round.options[0] === round.options[1] ||
		!round.options.includes('new') ||
		!round.options.includes('old')
	) {
		throw new Error(`Level ${spec.level} options must be new + old in some order`);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Level ${spec.level} options are missing answer ${round.answer}`);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.scene} · ${round.answer} · options ${round.options.join('/')}`
	};
}

export const DEMO_BOARDS: NewOldDemoBoard[] = DEMO_SPECS.map(demoBoard);

/** Throws unless the four demo boards mirror levels 1/4/7/10 and cover both answers. */
export function validateDemoBoards(boards: NewOldDemoBoard[]): void {
	if (boards.length !== DEMO_SPECS.length) {
		throw new Error(`Expected ${DEMO_SPECS.length} demo boards, got ${boards.length}`);
	}
	if (boards.map((board) => board.level).join(',') !== '1,4,7,10') {
		throw new Error(
			`Demo boards must mirror levels 1,4,7,10 (got ${boards.map((b) => b.level).join(',')})`
		);
	}
	for (const board of boards) {
		if (board.level < 1 || board.level > MAX_NEW_OLD_LEVEL) {
			throw new Error(`Demo board level ${board.level} is outside 1..${MAX_NEW_OLD_LEVEL}`);
		}
		const config = getNewOldLevel(board.level);
		if (!config) throw new Error(`Missing NEW_OLD_LEVELS entry for level ${board.level}`);
		if (!config.scenes.includes(board.scene)) {
			throw new Error(`Level ${board.level} does not allow scene ${board.scene}`);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(
				`Demo board ${board.id}: ${board.scene} must answer ${SCENE_ANSWER[board.scene]}`
			);
		}
		if (
			board.options.length !== 2 ||
			new Set(board.options).size !== 2 ||
			!board.options.includes('new') ||
			!board.options.includes('old') ||
			!board.options.includes(board.answer)
		) {
			throw new Error(`Demo board ${board.id}: options must be new + old including the answer`);
		}
	}
	if (new Set(boards.map((board) => board.scene)).size < 4) {
		throw new Error('Demo boards need at least four distinct scenes');
	}
	const answers = new Set(boards.map((board) => board.answer));
	if (!answers.has('new') || !answers.has('old')) {
		throw new Error('Demo boards must cover both new and old answers');
	}
	const answerPositions = new Set(boards.map((board) => board.options.indexOf(board.answer)));
	if (answerPositions.size < 2) {
		throw new Error('Demo boards must vary the answer position in the options');
	}
}

validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: NewOldScene): string {
	return `batch.new-old.${scene}`;
}
