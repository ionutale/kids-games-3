/**
 * THROWAWAY PROTOTYPE — Solid or liquid redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * SOLID_LIQUID_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Kitchen sorting bins (kb-) — sunny kitchen counter, crate vs glass jar.
 *   B Snow-or-wave dial (sd-)   — mountain lake, two-half dial with a needle.
 *   C Bunny's lab lever (ll-)   — Bunny's garden lab bench, two-way lever.
 * Reuses only the shared BatchSceneArt (game="solid-liquid"), BunnyFace
 * (face.happy), Confetti and FruitArt (apple + watermelon). No new art keys
 * or messages. Never merged.
 */
import {
	MAX_SOLID_LIQUID_LEVEL,
	SCENE_ANSWER,
	SOLID_LIQUID_LEVELS,
	SOLID_LIQUID_ROUNDS,
	getSolidLiquidLevel,
	pickRounds,
	type SolidLiquidId,
	type SolidLiquidRound,
	type SolidLiquidScene
} from './solid-liquid.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type OptionSide = 'solid-first' | 'liquid-first';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'kb' | 'sd' | 'll';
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
		prefix: 'kb',
		label: 'Kitchen sorting bins',
		tagline: 'Tap the solid crate or the liquid jar to sort what belongs there',
		subtitle:
			'A sunny kitchen counter with a tiled wall, a window with a sun, a pot with rising steam and Bunny as kitchen helper. The picture card sits between a wooden solid crate and a glass liquid jar — tap the bin it belongs in and the card slides over.',
		doneTitle: 'Kitchen sorted!',
		doneSubtitle: 'Every picture went in the right bin.',
		helperIdle: 'Tap the solid crate or the liquid jar for this picture.',
		helperWrong: 'Not that bin — look at the picture and try again!'
	},
	{
		key: 'B',
		prefix: 'sd',
		label: 'Snow-or-wave dial',
		tagline: 'Tap the snowy or watery half to point the dial needle',
		subtitle:
			'A bright mountain lake with sun, clouds, snowflakes and a lapping lake behind a round two-half dial: a snowy half for solid and a watery half for liquid. The picture sits in the hub — tap a half and the needle swings toward it.',
		doneTitle: 'Dial points true!',
		doneSubtitle: 'Every picture matched the right half.',
		helperIdle: 'Tap the snowy half for solid or the watery half for liquid.',
		helperWrong: 'The needle pointed the wrong way — look and try again!'
	},
	{
		key: 'C',
		prefix: 'll',
		label: "Bunny's lab lever",
		tagline: "Flip the lever at Bunny's lab bench to solid or liquid",
		subtitle:
			"Bunny's garden lab with sun, clouds, bushes, a tall glass flask with bubbles and a long wooden bench. The picture sits in a specimen window under a lamp — tap either end of the two-way lever and the knob slides across to answer.",
		doneTitle: 'Lab experiment complete!',
		doneSubtitle: 'Every picture flipped to the right side.',
		helperIdle: "Flip Bunny's lever to solid or liquid.",
		helperWrong: 'The lever went the wrong way — check the picture and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const SOLID_LIQUID_SCENES: SolidLiquidScene[] = [
	'block',
	'rock',
	'ice-cube',
	'water',
	'juice',
	'milk'
];

export const TOTAL_HONEY_PIPS = SOLID_LIQUID_ROUNDS;

export interface SolidLiquidDemoBoard {
	id: number;
	level: number;
	scene: SolidLiquidScene;
	answer: SolidLiquidId;
	options: SolidLiquidId[];
	optionSide: OptionSide;
	answerIndex: number;
	side: 'left' | 'right';
	roundIndex: number;
	seed: number;
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	scene: SolidLiquidScene;
	options: [SolidLiquidId, SolidLiquidId];
}

/** One board per mirror level (1, 4, 7, 10); both answers and both sides are covered. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, scene: 'block', options: ['solid', 'liquid'] },
	{ id: 2, level: 4, scene: 'juice', options: ['liquid', 'solid'] },
	{ id: 3, level: 7, scene: 'ice-cube', options: ['liquid', 'solid'] },
	{ id: 4, level: 10, scene: 'milk', options: ['solid', 'liquid'] }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

const MAX_DEMO_SEED = 400;

function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sameOptions(a: SolidLiquidId[], b: SolidLiquidId[]): boolean {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}

function sideOf(index: number): 'left' | 'right' {
	return index === 0 ? 'left' : 'right';
}

function optionSideOf(options: SolidLiquidId[]): OptionSide {
	return options[0] === 'solid' ? 'solid-first' : 'liquid-first';
}

function demoBoard(spec: DemoSpec): SolidLiquidDemoBoard {
	const config = getSolidLiquidLevel(spec.level);
	if (!config) {
		throw new Error(`Missing SOLID_LIQUID_LEVELS entry for level ${spec.level}`);
	}
	if (!config.scenes.includes(spec.scene)) {
		throw new Error(`Level ${spec.level} does not offer scene ${spec.scene}`);
	}
	if (
		spec.options.length !== 2 ||
		spec.options[0] === spec.options[1] ||
		!spec.options.includes('solid') ||
		!spec.options.includes('liquid')
	) {
		throw new Error(`Demo board ${spec.id} needs one solid and one liquid option`);
	}
	const answer = SCENE_ANSWER[spec.scene];
	if (!spec.options.includes(answer)) {
		throw new Error(`Demo board ${spec.id} options omit the answer ${answer} for ${spec.scene}`);
	}
	let found: { round: SolidLiquidRound; roundIndex: number; seed: number } | null = null;
	for (let seed = 1; seed <= MAX_DEMO_SEED && found === null; seed++) {
		const rounds = pickRounds(config, seeded(seed));
		if (rounds.length !== SOLID_LIQUID_ROUNDS) {
			throw new Error(`pickRounds dealt ${rounds.length} rounds for level ${spec.level}`);
		}
		const roundIndex = rounds.findIndex(
			(round) =>
				round.scene === spec.scene &&
				round.answer === answer &&
				sameOptions(round.options, spec.options)
		);
		if (roundIndex >= 0) {
			found = { round: rounds[roundIndex], roundIndex, seed };
		}
	}
	if (found === null) {
		throw new Error(
			`No seeded pickRounds deal (1..${MAX_DEMO_SEED}) matched level ${spec.level} · ${spec.scene} · ${spec.options.join('/')}`
		);
	}
	const { round, roundIndex, seed } = found;
	const answerIndex = round.options.indexOf(round.answer);
	if (round.answer !== answer || !sameOptions(round.options, spec.options) || answerIndex < 0) {
		throw new Error(`Demo board ${spec.id} seeded round drifted from its spec`);
	}
	return {
		id: spec.id,
		level: config.level,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		optionSide: optionSideOf(round.options),
		answerIndex,
		side: sideOf(answerIndex),
		roundIndex,
		seed,
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · ${round.options.join(' / ')} (${sideOf(answerIndex)})`
	};
}

function validateDemoBoards(boards: SolidLiquidDemoBoard[]): void {
	if (boards.length !== DEMO_SPECS.length || boards.length !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	}
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error('Demo boards must mirror levels 1,4,7,10');
	}
	if (SOLID_LIQUID_SCENES.length !== Object.keys(SCENE_ANSWER).length) {
		throw new Error('SOLID_LIQUID_SCENES does not cover every SCENE_ANSWER key');
	}
	if (!SOLID_LIQUID_SCENES.every((scene) => SCENE_ANSWER[scene] !== undefined)) {
		throw new Error('SOLID_LIQUID_SCENES contains an unknown scene');
	}
	if (!SOLID_LIQUID_LEVELS.some((entry) => entry.level === MAX_SOLID_LIQUID_LEVEL)) {
		throw new Error('SOLID_LIQUID_LEVELS misses the max level');
	}
	for (const board of boards) {
		const config = getSolidLiquidLevel(board.level);
		if (!config || !config.scenes.includes(board.scene)) {
			throw new Error(`Level ${board.level} does not offer scene ${board.scene}`);
		}
		if (SCENE_ANSWER[board.scene] !== board.answer) {
			throw new Error(
				`SCENE_ANSWER[${board.scene}] is ${SCENE_ANSWER[board.scene]}, not ${board.answer}`
			);
		}
		if (board.answer !== 'solid' && board.answer !== 'liquid') {
			throw new Error(`Board ${board.id} answer must be solid or liquid`);
		}
		if (
			board.options.length !== 2 ||
			new Set(board.options).size !== 2 ||
			!board.options.includes('solid') ||
			!board.options.includes('liquid')
		) {
			throw new Error(`Board ${board.id} must deal one solid and one liquid option`);
		}
		if (board.options[board.answerIndex] !== board.answer) {
			throw new Error(`Board ${board.id} answerIndex does not point at ${board.answer}`);
		}
		if (board.side !== sideOf(board.answerIndex)) {
			throw new Error(`Board ${board.id} side does not match answerIndex`);
		}
		if (board.optionSide !== optionSideOf(board.options)) {
			throw new Error(`Board ${board.id} optionSide does not match option order`);
		}
		if (board.roundIndex < 0 || board.roundIndex >= SOLID_LIQUID_ROUNDS) {
			throw new Error(`Board ${board.id} roundIndex must sit inside a deal`);
		}
		if (board.seed < 1 || board.seed > MAX_DEMO_SEED) {
			throw new Error(`Board ${board.id} seed out of range`);
		}
	}
	const answers = new Set(boards.map((b) => b.answer));
	if (answers.size !== 2) {
		throw new Error('Demo boards must cover both solid and liquid answers');
	}
	const corners = new Set(boards.map((b) => `${b.answer}:${b.side}`));
	for (const corner of ['solid:left', 'solid:right', 'liquid:left', 'liquid:right']) {
		if (!corners.has(corner)) {
			throw new Error(`Demo boards must cover ${corner}`);
		}
	}
	const orders = new Set(boards.map((b) => b.optionSide));
	if (orders.size !== 2) {
		throw new Error('Demo boards must deal both option orders');
	}
}

export const DEMO_BOARDS: SolidLiquidDemoBoard[] = DEMO_SPECS.map(demoBoard);
validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null | undefined): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
