/**
 * THROWAWAY PROTOTYPE — Day or night animal redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * DAY_NIGHT_ANIMAL_LEVELS + seeded pickRounds + SCENE_ANSWER:
 *   A Peekaboo sky (sky-) — round porthole with the animal, two sky tiles; the
 *     window changes to day or night.
 *   B Puppet doors (pdp-) — wooden puppet theatre with curtain doors; the
 *     chosen curtain swings open in a burst of light.
 *   C Habitat trail (tr-) — split sunny valley / moonlit forest panels; the
 *     animal token flies down the trail into the chosen habitat.
 * Reuses only shared BatchSceneArt (day-night-animal scenes), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys
 * or messages. Never merged.
 */
import {
	DAY_NIGHT_ANIMAL_LEVELS,
	DAY_NIGHT_ANIMAL_ROUNDS,
	SCENE_ANSWER,
	getDayNightAnimalLevel,
	pickRounds,
	type DnaId,
	type DnaScene,
	type DayNightAnimalLevelConfig,
	type DayNightAnimalRound
} from './day-night-animal.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'sky' | 'pdp' | 'tr';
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
		prefix: 'sky',
		label: 'Peekaboo sky',
		tagline: 'Tap the sunny or starry sky tile to show day or night behind the animal',
		subtitle:
			'A round peekaboo window with the animal inside, a grassy hill and shared Bunny as a guest. Two big sky tiles — sunny day and starry night — sit in the round’s option order; tap one and the whole window changes to that time of day.',
		doneTitle: 'Peekaboo sky complete!',
		doneSubtitle: 'Every animal found its time of day.',
		helperIdle: 'Tap the sunny Day tile or the starry Night tile.',
		helperWrong: 'Not that one — think about when the animal is awake!'
	},
	{
		key: 'B',
		prefix: 'pdp',
		label: 'Puppet doors',
		tagline: 'Tap the day or night curtain door to open the right time of day',
		subtitle:
			'A little wooden puppet theatre with velvet curtains, a golden sun door and an indigo moon door in the round’s option order. The animal peeks over the stage while shared Bunny watches; tap a door and the right curtain swings open in a burst of light.',
		doneTitle: 'Puppet show complete!',
		doneSubtitle: 'Every curtain opened on the right time of day.',
		helperIdle: 'Tap the Day curtain or the Night curtain.',
		helperWrong: 'Not that door — check when the animal is awake and try again!'
	},
	{
		key: 'C',
		prefix: 'tr',
		label: 'Habitat trail',
		tagline: 'Send the animal along the trail to the sunny valley or the moonlit forest',
		subtitle:
			'A split landscape: a sunny valley on one side and a moonlit pine forest on the other, in the round’s option order. The animal waits on a round trail token between them while shared Bunny cheers; tap a habitat and the token flies down the trail into it.',
		doneTitle: 'Trail complete!',
		doneSubtitle: 'Every animal found its right home.',
		helperIdle: 'Tap the sunny valley for Day or the moonlit forest for Night.',
		helperWrong: 'Not that habitat — think about when the animal is awake!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** All six shared day-night-animal scenes, in level-ladder order. */
export const DEMO_SCENES: DnaScene[] = [
	'rooster',
	'butterfly',
	'squirrel',
	'owl',
	'bat',
	'firefly'
];

export const TOTAL_HONEY_PIPS = DAY_NIGHT_ANIMAL_ROUNDS;

export interface DayNightDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: DnaScene;
	answer: DnaId;
	options: DnaId[];
	answerIndex: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
}

/**
 * One board per mirror level (1, 4, 7, 10). Each spec takes the first round
 * dealt by the real pickRounds() with a fixed seed; the four specs together
 * cover both answers, both option orders and both answer sides.
 */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 5 },
	{ id: 2, level: 4, seed: 1 },
	{ id: 3, level: 7, seed: 6 },
	{ id: 4, level: 10, seed: 3 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG (mulberry32) so demo boards are reproducible. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function demoBoard(spec: DemoSpec): DayNightDemoBoard {
	const config: DayNightAnimalLevelConfig | undefined = getDayNightAnimalLevel(spec.level);
	if (!config) throw new Error(`Missing DAY_NIGHT_ANIMAL_LEVELS entry for level ${spec.level}`);
	const rounds: DayNightAnimalRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== DAY_NIGHT_ANIMAL_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${rounds.length} rounds for level ${spec.level}, expected ${DAY_NIGHT_ANIMAL_ROUNDS}`
		);
	}
	const round = rounds[0];
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${spec.level} dealt scene ${round.scene} outside its allowed scenes`);
	}
	if (!(round.scene in SCENE_ANSWER) || round.answer !== SCENE_ANSWER[round.scene]) {
		throw new Error(
			`Scene ${round.scene} has answer ${round.answer}, expected SCENE_ANSWER ${SCENE_ANSWER[round.scene]}`
		);
	}
	const options = [...round.options];
	if (options.length !== 2 || !options.includes('day') || !options.includes('night')) {
		throw new Error(`Scene ${round.scene} dealt invalid options [${options.join(', ')}]`);
	}
	const answerIndex = options.indexOf(round.answer);
	if (answerIndex < 0 || answerIndex > 1) {
		throw new Error(`Answer ${round.answer} is not among options [${options.join(', ')}]`);
	}
	const side = answerIndex === 0 ? 'left' : 'right';
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options,
		answerIndex,
		label: `Level ${config.level} · ${round.scene} · options ${options.join(' / ')} · answer ${round.answer} (${side})`
	};
}

function buildDemoBoards(): DayNightDemoBoard[] {
	const boards = DEMO_SPECS.map(demoBoard);
	const expectedLevels = [1, 4, 7, 10];
	if (boards.length !== 4) {
		throw new Error(`Expected 4 demo boards, built ${boards.length}`);
	}
	if (boards.map((b) => b.level).join() !== expectedLevels.join()) {
		throw new Error(`Demo boards must mirror levels ${expectedLevels.join(', ')}`);
	}
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must run 1..4');
	}
	const scenes = new Set(boards.map((b) => b.scene));
	if (scenes.size !== boards.length) {
		throw new Error('Demo boards must show four different scenes');
	}
	const answers = new Set(boards.map((b) => b.answer));
	if (!answers.has('day') || !answers.has('night')) {
		throw new Error('Demo boards must cover both day and night answers');
	}
	const orders = new Set(boards.map((b) => b.options.join(',')));
	if (!orders.has('day,night') || !orders.has('night,day')) {
		throw new Error('Demo boards must cover both option orders (day first and night first)');
	}
	const sides = new Set(boards.map((b) => b.answerIndex));
	if (!sides.has(0) || !sides.has(1)) {
		throw new Error('Demo boards must cover both answer sides (left and right)');
	}
	for (const config of DAY_NIGHT_ANIMAL_LEVELS) {
		if (config.level === 1) continue;
		const prev = DAY_NIGHT_ANIMAL_LEVELS.find((entry) => entry.level === config.level - 1);
		if (!prev || config.scenes.length < prev.scenes.length) {
			throw new Error(`Level ${config.level} must not shrink its scene set`);
		}
	}
	for (const board of boards) {
		const config = getDayNightAnimalLevel(board.level);
		if (!config || !config.scenes.includes(board.scene)) {
			throw new Error(`Demo board ${board.id} scene ${board.scene} is not in level ${board.level}`);
		}
		if (
			board.label !==
			`Level ${board.level} · ${board.scene} · options ${board.options.join(' / ')} · answer ${board.answer} (${board.answerIndex === 0 ? 'left' : 'right'})`
		) {
			throw new Error(`Demo board ${board.id} label mismatch`);
		}
	}
	return boards;
}

export const DEMO_BOARDS: DayNightDemoBoard[] = buildDemoBoards();

export function boardSummary(board: DayNightDemoBoard): string {
	return `Board ${board.id} Level ${board.level} / ${board.scene} / options ${board.options.join(', ')} → ${board.answer} (#${board.answerIndex + 1}, ${board.answerIndex === 0 ? 'left' : 'right'})`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function sceneArtKey(scene: DnaScene): string {
	return `batch.day-night-animal.${scene}`;
}

export function answerMessageKey(answer: DnaId): 'dna_day' | 'dna_night' {
	return answer === 'day' ? 'dna_day' : 'dna_night';
}

export function optionSide(index: number): 'left' | 'right' {
	return index === 0 ? 'left' : 'right';
}
