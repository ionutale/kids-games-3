/**
 * THROWAWAY PROTOTYPE — New or old redesign, round 2 (shop window interaction +
 * sticker/UI iterations).
 *
 * Round 1 picked "A Toy shop window". Round 2 iterates three concrete
 * interaction + sticker/UI takes on that shop-window mechanic over the same
 * four demo boards, mirroring the level ladder (levels 1, 4, 7 and 10) and
 * validated against NEW_OLD_LEVELS + getNewOldLevel + pickRounds + SCENE_ANSWER:
 *   A Sunny storefront   (sw-) — drag a hanging price tag onto the shop window, or tap it.
 *   B Golden-hour display (gh-) — drag the toy from the window onto a New/Old tray, or tap a tray.
 *   C Starlight marquee   (nm-) — pull a cord tag down past its glow line, or tap it.
 * Reuses only the shared BatchSceneArt (game="new-old", 6 existing scenes),
 * BunnyFace (face.happy), FruitArt (apple + watermelon), Confetti and LumiSun.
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

export type PrototypeInteraction = 'drag-tag-to-window' | 'drag-toy-to-tray' | 'pull-cord-tag';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sw' | 'gh' | 'nm';
	interaction: PrototypeInteraction;
	timeOfDay: string;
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
		interaction: 'drag-tag-to-window',
		timeOfDay: 'Sunny morning',
		label: 'Sunny storefront',
		tagline: 'Drag a hanging price tag onto the window — or just tap it',
		subtitle:
			'A sunlit toy shop with a striped awning, drifting clouds, a glowing display window and Bunny as shopkeeper. Drag the New or Old price tag up onto the shop window — or just tap the tag — to label the toy.',
		doneTitle: 'Storefront sorted!',
		doneSubtitle: 'Every toy got the right price tag.',
		helperIdle: 'Drag the New or Old price tag onto the shop window — or just tap it.',
		helperWrong: 'Not that tag — look closely at the toy and try again!'
	},
	{
		key: 'B',
		prefix: 'gh',
		interaction: 'drag-toy-to-tray',
		timeOfDay: 'Golden hour',
		label: 'Golden-hour display',
		tagline: 'Drag the toy from the window onto the New or Old tray',
		subtitle:
			'A sunset toy shop with string lights, a warm glowing window and two big sorting trays below. Drag the toy out of the window onto the New or Old tray — or just tap a tray — to sort it.',
		doneTitle: 'Display sorted!',
		doneSubtitle: 'Every toy landed in the right tray.',
		helperIdle: 'Drag the toy onto the New or Old tray — or just tap a tray.',
		helperWrong: 'Wrong tray — look at the toy again and try!'
	},
	{
		key: 'C',
		prefix: 'nm',
		interaction: 'pull-cord-tag',
		timeOfDay: 'Starlight night',
		label: 'Starlight marquee',
		tagline: 'Pull the New or Old cord tag down until it glows — or just tap it',
		subtitle:
			'A twinkling night-time toy shop under a glowing marquee with stars and a moon. Pull the New or Old cord tag down until it lights up — or just tap it — to label the toy on stage.',
		doneTitle: 'Marquee lit!',
		doneSubtitle: 'Every toy got its star billing.',
		helperIdle: 'Pull the New or Old cord tag down until it glows — or just tap it.',
		helperWrong: 'That cord is not the one — check the toy and try again!'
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

/** Interaction tuning shared by the page and its tests. */
export const DRAG_THRESHOLD = 8;
export const PULL_COMMIT = 44;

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
	if (boards.map((board) => board.id).join(',') !== '1,2,3,4') {
		throw new Error('Demo boards must be numbered 1,2,3,4');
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
		const rounds = pickRounds(config, seeded(board.seed));
		const round = rounds[board.roundIndex];
		if (!round) throw new Error(`Demo board ${board.id}: seeded pickRounds has no round`);
		if (
			round.scene !== board.scene ||
			round.answer !== board.answer ||
			round.options.join() !== board.options.join()
		) {
			throw new Error(`Demo board ${board.id}: does not match seeded pickRounds output`);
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
