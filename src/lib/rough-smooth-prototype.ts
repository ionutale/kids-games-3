/**
 * THROWAWAY PROTOTYPE — Rough or smooth redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * ROUGH_SMOOTH_LEVELS + pickRounds + SCENE_ANSWER:
 *   A Texture table (tt-) — playroom table, framed surface card, two material mats.
 *   B Sorting baskets (sb-) — sunny garden bench, crate card, two sorting baskets.
 *   C Two-way lever (tl-) — gallery spotlight, gilded frame, two-sided lever.
 * Reuses only the shared BatchSceneArt (rough-smooth surfaces), BunnyFace
 * (face.happy), FruitArt (apple + watermelon) and Confetti. No new art keys or
 * messages. Never merged.
 */
import {
	ROUGH_SMOOTH_LEVELS,
	ROUGH_SMOOTH_ROUNDS,
	SCENE_ANSWER,
	getRoughSmoothLevel,
	pickRounds,
	type RoughSmoothId,
	type RoughSmoothLevelConfig,
	type RoughSmoothRound,
	type RoughSmoothScene
} from './rough-smooth.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tt' | 'sb' | 'tl';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'tt',
		label: 'Texture table',
		tagline: 'Tap the bumpy or glossy material mat that matches the surface',
		subtitle:
			'A cosy playroom table with a hanging lamp, a window and Bunny as explorer. The surface stands on a framed card; under it sit two big material mats — bumpy cork for rough and glossy blue glass for smooth. Tap the mat that feels like the surface.',
		helperIdle: 'Feel the surface on the card — tap the bumpy or glossy mat that matches.',
		helperWrong: 'Not that texture — feel the surface and try the other mat!'
	},
	{
		key: 'B',
		prefix: 'sb',
		label: 'Sorting baskets',
		tagline: 'Tap the burlap or glossy basket to sort the surface',
		subtitle:
			'A sunny garden bench with bunting, a fence and Bunny as helper. The surface sits in a little wooden crate above two sorting baskets — a bumpy burlap basket for rough and a glossy porcelain bowl for smooth. Tap the basket where the surface belongs.',
		helperIdle: 'Sort the surface — tap the rough basket or the smooth bowl.',
		helperWrong: 'Wrong basket — look at the surface and sort it again!'
	},
	{
		key: 'C',
		prefix: 'tl',
		label: 'Two-way lever',
		tagline: 'Flip the big lever to rough or smooth for the surface',
		subtitle:
			'A cosy gallery wall with a spotlight, curtains and a gilded frame holding the surface, with Bunny as curator. Below it sits a big two-way lever: one end bumpy for rough, one end glossy for smooth. Tap an end and the needle swings over to it.',
		helperIdle: 'Tap the rough or smooth end of the big lever to answer.',
		helperWrong: 'The needle points the wrong way — tap the other end and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const PROTOTYPE_SURFACES: RoughSmoothScene[] = [
	'bark',
	'sandpaper',
	'pinecone',
	'glass',
	'marble',
	'mirror'
];

export const TOTAL_HONEY_PIPS = ROUGH_SMOOTH_ROUNDS;

export interface RoughSmoothDemoBoard {
	id: number;
	level: number;
	seed: number;
	scene: RoughSmoothScene;
	answer: RoughSmoothId;
	options: RoughSmoothId[];
	answerIndex: number;
	label: string;
}

export interface DemoBoardSpec {
	id: number;
	level: number;
	seed: number;
}

/**
 * One board per mirror level (1, 4, 7, 10), each dealt by the real pickRounds
 * with a fixed seed so the four boards cover both answers (rough + smooth)
 * and both option orders.
 */
const DEMO_SPECS: DemoBoardSpec[] = [
	{ id: 1, level: 1, seed: 5 },
	{ id: 2, level: 4, seed: 15 },
	{ id: 3, level: 7, seed: 3 },
	{ id: 4, level: 10, seed: 4 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG (mulberry32) so demo boards are reproducible. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function otherId(id: RoughSmoothId): RoughSmoothId {
	return id === 'rough' ? 'smooth' : 'rough';
}

function buildDemoBoard(spec: DemoBoardSpec): RoughSmoothDemoBoard {
	const config: RoughSmoothLevelConfig | undefined = getRoughSmoothLevel(spec.level);
	if (!config) throw new Error(`Missing ROUGH_SMOOTH_LEVELS entry for level ${spec.level}`);
	if (!ROUGH_SMOOTH_LEVELS.some((entry) => entry.level === config.level)) {
		throw new Error(`Level ${config.level} is not in ROUGH_SMOOTH_LEVELS`);
	}
	const rounds: RoughSmoothRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== ROUGH_SMOOTH_ROUNDS) {
		throw new Error(
			`pickRounds dealt ${rounds.length} rounds for level ${spec.level}; expected ${ROUGH_SMOOTH_ROUNDS}`
		);
	}
	const round = rounds[0];
	if (!round) throw new Error(`pickRounds returned no first round for level ${spec.level}`);
	if (!config.scenes.includes(round.scene)) {
		throw new Error(`Level ${spec.level} cannot show scene ${round.scene}`);
	}
	const expectedAnswer = SCENE_ANSWER[round.scene];
	if (round.answer !== expectedAnswer) {
		throw new Error(
			`Scene ${round.scene} answered ${round.answer}; SCENE_ANSWER says ${expectedAnswer}`
		);
	}
	if (!round.options.includes(round.answer)) {
		throw new Error(`Round options [${round.options.join(', ')}] do not include ${round.answer}`);
	}
	if (!round.options.includes(otherId(round.answer)) || round.options.length !== 2) {
		throw new Error(
			`Round options must be exactly [rough, smooth] in some order (got [${round.options.join(', ')}])`
		);
	}
	const answerIndex = round.options.indexOf(round.answer);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		scene: round.scene,
		answer: round.answer,
		options: [...round.options],
		answerIndex,
		label: `Level ${config.level} · ${round.scene} → ${round.answer} · [${round.options.join(', ')}]`
	};
}

export const DEMO_BOARDS: RoughSmoothDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

/** Validate coverage: both answers, both option orders, the four ladder levels. */
function validateDemoBoards(boards: RoughSmoothDemoBoard[]): void {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (boards.map((b) => b.level).join(',') !== '1,4,7,10') {
		throw new Error(`Demo boards must mirror levels 1,4,7,10 (got ${boards.map((b) => b.level)})`);
	}
	const answers = new Set(boards.map((b) => b.answer));
	if (answers.size !== 2 || !answers.has('rough') || !answers.has('smooth')) {
		throw new Error(`Demo boards must cover both rough and smooth answers`);
	}
	const orders = new Set(boards.map((b) => b.options.join(',')));
	if (!orders.has('rough,smooth') || !orders.has('smooth,rough')) {
		throw new Error(`Demo boards must cover both option orders`);
	}
	for (const b of boards) {
		if (SCENE_ANSWER[b.scene] !== b.answer) {
			throw new Error(`Board ${b.id} answer ${b.answer} disagrees with SCENE_ANSWER`);
		}
		if (b.options[b.answerIndex] !== b.answer) {
			throw new Error(`Board ${b.id} answerIndex ${b.answerIndex} does not point at ${b.answer}`);
		}
	}
}

validateDemoBoards(DEMO_BOARDS);

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
