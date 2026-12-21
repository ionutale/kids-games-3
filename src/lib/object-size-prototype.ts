/**
 * THROWAWAY PROTOTYPE — Big or small redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * OBJECT_SIZE_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Picture frame pick (pf-) — cozy playroom wall, framed picture, word buttons.
 *   B Size-lane doors (ld-) — sunny garden, scene sign, big arched door vs small round door.
 *   C Postcard stamps (ps-) — wooden desk, postcard of the scene, Big / Small ink stamps.
 * Reuses only the shared BatchSceneArt (game="object-size", 6 scenes),
 * BunnyFace (face.happy), FruitArt (apple + watermelon win card) and Confetti.
 * No new art keys or messages. Never merged.
 */
import {
	MAX_OBJECT_SIZE_LEVEL,
	OBJECT_SIZE_LEVELS,
	OBJECT_SIZE_ROUNDS,
	SCENE_ANSWER,
	getObjectSizeLevel,
	pickRounds,
	type ObjectSizeId,
	type ObjectSizeLevelConfig,
	type ObjectSizeRound,
	type ObjectSizeScene
} from './object-size.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'pf' | 'ld' | 'ps';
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
		prefix: 'pf',
		label: 'Picture frame pick',
		tagline: 'Tap Big or Small under the framed picture',
		subtitle:
			'A cozy playroom wall with a framed picture of the scene and Bunny as picture guide. Tap the word under the frame that matches the picture.',
		doneTitle: 'Picture wall complete!',
		doneSubtitle: 'Big and small — every picture sorted!',
		helperIdle: 'Look at the picture, then tap Big or Small.',
		helperWrong: 'Not that word — look at the picture and try again!'
	},
	{
		key: 'B',
		prefix: 'ld',
		label: 'Size-lane doors',
		tagline: 'Tap the big or small door to send the scene through',
		subtitle:
			'A sunny garden with two doors — a tall arched big door and a tiny round small door — and Bunny as gatekeeper. Tap the door that fits the scene.',
		doneTitle: 'Both doors complete!',
		doneSubtitle: 'Every scene found its door.',
		helperIdle: 'Look at the scene, then tap the door that fits.',
		helperWrong: 'Not that door — check the size and try again!'
	},
	{
		key: 'C',
		prefix: 'ps',
		label: 'Postcard stamps',
		tagline: 'Stamp the postcard Big or Small',
		subtitle:
			'A wooden desk with a postcard of the scene, a stamp pad and Bunny as postmaster. Tap the stamp that matches the picture.',
		doneTitle: 'Postcards stamped!',
		doneSubtitle: 'Every card got the right stamp.',
		helperIdle: 'Look at the postcard, then tap the Big or Small stamp.',
		helperWrong: 'Not that stamp — look at the card and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SCENES: ObjectSizeScene[] = [
	'elephant',
	'house',
	'truck',
	'ant',
	'marble',
	'seed'
];

export const TOTAL_HONEY_PIPS = OBJECT_SIZE_ROUNDS;

export interface ObjectSizeDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: ObjectSizeScene;
	answer: ObjectSizeId;
	options: ObjectSizeId[];
	answerIndex: number;
	label: string;
}

/**
 * One board per mirror level (1, 4, 7 and 10). Each spec asks for a wanted
 * answer, option slot and scene; the board is then taken from the real
 * `pickRounds` output for the first seed that deals that exact round, so the
 * demo ladder is derived from the rules instead of hand-written rounds.
 */
const DEMO_SPECS: Array<{
	id: number;
	level: number;
	want: ObjectSizeId;
	slot: 0 | 1;
	scene: ObjectSizeScene;
}> = [
	{ id: 1, level: 1, want: 'big', slot: 0, scene: 'elephant' },
	{ id: 2, level: 4, want: 'small', slot: 1, scene: 'ant' },
	{ id: 3, level: 7, want: 'small', slot: 0, scene: 'seed' },
	{ id: 4, level: 10, want: 'big', slot: 1, scene: 'truck' }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

const MAX_SEED_SEARCH = 5000;

export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function boardLabel(round: ObjectSizeRound, level: number): string {
	return `Level ${level} · ${round.scene} · ${round.answer} (${round.options.join(' / ')})`;
}

function findSeededRound(
	config: ObjectSizeLevelConfig,
	spec: (typeof DEMO_SPECS)[number]
): { seed: number; round: ObjectSizeRound } {
	for (let seed = 1; seed <= MAX_SEED_SEARCH; seed++) {
		const rounds = pickRounds(config, seeded(seed));
		if (rounds.length !== OBJECT_SIZE_ROUNDS) {
			throw new Error(
				`[object-size-prototype] pickRounds returned ${rounds.length} rounds for level ${config.level}, expected ${OBJECT_SIZE_ROUNDS}`
			);
		}
		const round = rounds[0];
		if (
			round.scene === spec.scene &&
			round.answer === spec.want &&
			round.options.indexOf(spec.want) === spec.slot
		) {
			return { seed, round };
		}
	}
	throw new Error(
		`[object-size-prototype] no seed up to ${MAX_SEED_SEARCH} deals level ${spec.level} ${spec.scene} → ${spec.want} at slot ${spec.slot}`
	);
}

function demoBoard(spec: (typeof DEMO_SPECS)[number]): ObjectSizeDemoBoard {
	if (spec.level < 1 || spec.level > MAX_OBJECT_SIZE_LEVEL) {
		throw new Error(
			`[object-size-prototype] demo level ${spec.level} outside 1…${MAX_OBJECT_SIZE_LEVEL}`
		);
	}
	const config = getObjectSizeLevel(spec.level);
	const listed = OBJECT_SIZE_LEVELS.find((entry) => entry.level === spec.level);
	if (!config || !listed || config !== listed) {
		throw new Error(
			`[object-size-prototype] missing OBJECT_SIZE_LEVELS entry for level ${spec.level}`
		);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(
			`[object-size-prototype] level ${config.level} does not allow scene ${spec.scene}`
		);
	}
	const { seed, round } = findSeededRound(config, spec);
	const answerIndex = round.options.indexOf(round.answer);
	return {
		id: spec.id,
		level: config.level,
		seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		answerIndex,
		label: boardLabel(round, config.level)
	};
}

function validateDemoBoards(boards: ObjectSizeDemoBoard[]): void {
	if (boards.length !== DEMO_SPECS.length || boards.length !== 4) {
		throw new Error(`[object-size-prototype] expected 4 demo boards, got ${boards.length}`);
	}
	const levels = OBJECT_SIZE_LEVELS.filter((entry) => [1, 4, 7, 10].includes(entry.level)).map(
		(entry) => entry.level
	);
	if (levels.join(',') !== '1,4,7,10') {
		throw new Error(`[object-size-prototype] mirror levels drifted: ${levels.join(',')}`);
	}
	boards.forEach((board, index) => {
		const spec = DEMO_SPECS[index];
		const config = getObjectSizeLevel(board.level);
		if (!config) throw new Error(`[object-size-prototype] unknown board level ${board.level}`);
		if (board.id !== index + 1) {
			throw new Error(`[object-size-prototype] board id ${board.id} is out of order`);
		}
		if (board.level !== spec.level) {
			throw new Error(
				`[object-size-prototype] board ${board.id} level ${board.level} ≠ ${spec.level}`
			);
		}
		if (!config.scenes.includes(board.scene)) {
			throw new Error(
				`[object-size-prototype] board ${board.id} scene ${board.scene} not in level ${config.level}`
			);
		}
		if (board.answer !== SCENE_ANSWER[board.scene]) {
			throw new Error(
				`[object-size-prototype] board ${board.id} answer ${board.answer} ≠ SCENE_ANSWER[${board.scene}]`
			);
		}
		if (
			board.options.length !== 2 ||
			board.options[0] === board.options[1] ||
			!board.options.includes('big') ||
			!board.options.includes('small')
		) {
			throw new Error(
				`[object-size-prototype] board ${board.id} options ${board.options.join(',')} are not one of each`
			);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(
				`[object-size-prototype] board ${board.id} answerIndex ${board.answerIndex} misses ${board.answer}`
			);
		}
		if (
			board.answerIndex !== spec.slot ||
			board.answer !== spec.want ||
			board.scene !== spec.scene
		) {
			throw new Error(`[object-size-prototype] board ${board.id} drifted from its spec`);
		}
		const replay = pickRounds(config, seeded(board.seed));
		const first = replay[0];
		if (
			replay.length !== OBJECT_SIZE_ROUNDS ||
			first.scene !== board.scene ||
			first.answer !== board.answer ||
			first.options.join(',') !== board.options.join(',')
		) {
			throw new Error(
				`[object-size-prototype] board ${board.id} is not reproduced by pickRounds(seed ${board.seed})`
			);
		}
	});
	const answers = new Set(boards.map((board) => board.answer));
	const slots = new Set(boards.map((board) => board.answerIndex));
	const scenes = new Set(boards.map((board) => board.scene));
	if (answers.size !== 2 || !answers.has('big') || !answers.has('small')) {
		throw new Error('[object-size-prototype] demo boards must cover both big and small answers');
	}
	if (slots.size !== 2 || !slots.has(0) || !slots.has(1)) {
		throw new Error('[object-size-prototype] demo boards must put the answer in both option slots');
	}
	if (scenes.size !== 4) {
		throw new Error('[object-size-prototype] demo boards should show four distinct scenes');
	}
}

export const DEMO_BOARDS: ObjectSizeDemoBoard[] = DEMO_SPECS.map(demoBoard);
validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: ObjectSizeScene): string {
	return `batch.object-size.${scene}`;
}
