/**
 * THROWAWAY PROTOTYPE — Healthy choice redesign, round 2 (picnic plate
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked the mechanic "A Picnic plate pick". This round keeps the same
 * four demo boards (mirroring levels 1, 4, 7 and 10, derived from
 * HEALTHY_LEVELS + seeded pickRounds and validated at module load) and
 * iterates the picnic plate pick three ways:
 *   A Sunny meadow drag & tap (mm-) — drag a snack to the basket or tap it.
 *   B Golden-hour lift & serve (gh-) — tap to lift a snack, tap the basket to serve.
 *   C Starlight flick & tap (sl-)  — flick or tap a snack plate under moon and stars.
 * Reuses only shared FoodArt, BunnyFace (face.happy), FruitArt
 * (fruit.apple + fruit.watermelon), Confetti and LumiSun. No new art keys or
 * messages. Never merged.
 */
import {
	HEALTHY_LEVELS,
	HEALTHY_ROUNDS,
	isHealthy,
	pickRounds,
	type FoodId,
	type HealthyId,
	type HealthyLevelConfig,
	type HealthyRound,
	type TreatId
} from './healthy-choice.js';

export type { FoodId, HealthyId, TreatId };

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'mm' | 'gh' | 'sl';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	helperIdle: string;
	helperReady: string;
	helperWrong: string;
	holdVerb: string;
	doneVerb: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'mm',
		label: 'Sunny meadow drag & tap',
		tagline:
			'Drag a snack to the basket — or simply tap it — to pick the one that helps your body grow',
		subtitle:
			'A bright morning meadow: LumiSun over rolling hills, drifting clouds, flower-speckled grass, butterflies, a gingham blanket, a wicker basket drop zone and Bunny as picnic guest. Drag a snack from its plate into the basket — or just tap the plate — to pick the one that helps your body grow.',
		doneTitle: 'Meadow picnic packed!',
		doneSubtitle: 'Every grow snack landed in the wicker basket.',
		helperIdle:
			'Drag a snack to the basket — or tap it — to pick the one that helps your body grow.',
		helperReady: 'Drop it on the basket to pack it!',
		helperWrong: 'Not that one — drag or tap the snack that helps your body grow!',
		holdVerb: 'Dragging',
		doneVerb: 'Picked'
	},
	{
		key: 'B',
		prefix: 'gh',
		label: 'Golden-hour lift & serve',
		tagline:
			'Tap a snack to lift it off its plate, then tap the glowing basket to serve the one that helps your body grow',
		subtitle:
			'A warm golden-hour picnic: a low sunset sun, violet-to-amber sky, silhouetted hills, a string of glowing fairy lights, a lantern, drifting fireflies, a striped coral blanket and Bunny wearing a daisy crown. Tap a snack to lift it with a honey glow, then tap the glowing wicker basket to serve the one that helps your body grow.',
		doneTitle: 'Golden-hour feast served!',
		doneSubtitle: 'Every grow snack made it to the basket before sunset.',
		helperIdle: 'Tap the snack that helps your body grow to lift it.',
		helperReady: 'Now tap the glowing basket to serve it!',
		helperWrong: 'Not that one — lift the snack that helps your body grow!',
		holdVerb: 'Lifted',
		doneVerb: 'Served'
	},
	{
		key: 'C',
		prefix: 'sl',
		label: 'Starlight flick & tap',
		tagline:
			'Flick or tap the glowing plate with the snack that helps your body grow — it arcs into the basket',
		subtitle:
			'A cozy starlight picnic: a crescent moon, twinkling stars, a shooting star, deep-indigo hills, jar lanterns, floating fireflies, a midnight gingham blanket and Bunny in a nightcap. Flick a snack plate in any direction or simply tap it to send the one that helps your body grow into the basket.',
		doneTitle: 'Starlight picnic complete!',
		doneSubtitle: 'Every grow snack lit up the night basket.',
		helperIdle: 'Flick or tap the snack that helps your body grow.',
		helperReady: 'Flick or tap the snack that helps your body grow.',
		helperWrong: 'Not that one — flick or tap the snack that helps your body grow!',
		holdVerb: 'Flicking',
		doneVerb: 'Launched'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const HEALTHY_FOODS: HealthyId[] = [
	'apple',
	'banana',
	'carrot',
	'water',
	'milk',
	'broccoli',
	'grapes',
	'pear'
];

export const TREAT_FOODS: TreatId[] = [
	'candy',
	'cookie',
	'soda',
	'chips',
	'donut',
	'ice-cream',
	'cake',
	'lollipop'
];

/** Every food rendered by the shared FoodArt component. */
export const PROTOTYPE_FOODS: FoodId[] = [...HEALTHY_FOODS, ...TREAT_FOODS];

export const TOTAL_HONEY_PIPS = HEALTHY_ROUNDS;

/** Small deterministic PRNG so the demo boards stay stable across builds. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export interface HealthyDemoSpec {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	healthy: HealthyId;
	treat: TreatId;
	options: [FoodId, FoodId];
	answerIndex: number;
}

/**
 * One seeded round per mirror level (1, 4, 7, 10), chosen so the four boards
 * cover four different healthy foods, four different treats and both slots
 * (left / right).
 */
const DEMO_SPECS: HealthyDemoSpec[] = [
	{
		id: 1,
		level: 1,
		seed: 5,
		roundIndex: 0,
		healthy: 'banana',
		treat: 'chips',
		options: ['banana', 'chips'],
		answerIndex: 0
	},
	{
		id: 2,
		level: 4,
		seed: 11,
		roundIndex: 0,
		healthy: 'apple',
		treat: 'candy',
		options: ['candy', 'apple'],
		answerIndex: 1
	},
	{
		id: 3,
		level: 7,
		seed: 3,
		roundIndex: 0,
		healthy: 'pear',
		treat: 'cake',
		options: ['pear', 'cake'],
		answerIndex: 0
	},
	{
		id: 4,
		level: 10,
		seed: 7,
		roundIndex: 1,
		healthy: 'grapes',
		treat: 'ice-cream',
		options: ['ice-cream', 'grapes'],
		answerIndex: 1
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

export interface HealthyDemoBoard {
	id: number;
	level: number;
	seed: number;
	roundIndex: number;
	healthy: HealthyId;
	treat: TreatId;
	options: [FoodId, FoodId];
	answer: HealthyId;
	answerIndex: number;
	label: string;
}

function buildDemoBoard(spec: HealthyDemoSpec): HealthyDemoBoard {
	const config: HealthyLevelConfig | undefined = HEALTHY_LEVELS.find(
		(entry) => entry.level === spec.level
	);
	if (!config) throw new Error(`Missing HEALTHY_LEVELS entry for level ${spec.level}`);
	const rounds: HealthyRound[] = pickRounds(config, seeded(spec.seed));
	if (rounds.length !== HEALTHY_ROUNDS) {
		throw new Error(
			`Level ${spec.level} seed ${spec.seed} dealt ${rounds.length} rounds, expected ${HEALTHY_ROUNDS}`
		);
	}
	const picked = rounds[spec.roundIndex] as HealthyRound | undefined;
	if (!picked)
		throw new Error(`Level ${spec.level} seed ${spec.seed} has no round ${spec.roundIndex}`);
	if (!config.healthy.includes(picked.healthy)) {
		throw new Error(`Level ${spec.level} does not allow healthy food ${picked.healthy}`);
	}
	if (!config.treats.includes(picked.treat)) {
		throw new Error(`Level ${spec.level} does not allow treat ${picked.treat}`);
	}
	if (picked.answer !== picked.healthy) {
		throw new Error(`Round answer ${picked.answer} must equal healthy ${picked.healthy}`);
	}
	if (!isHealthy(picked.answer)) {
		throw new Error(`Round answer ${picked.answer} is not a healthy food`);
	}
	if (isHealthy(picked.treat)) {
		throw new Error(`Round treat ${picked.treat} must not be healthy`);
	}
	if (picked.options.length !== 2) {
		throw new Error(`Round options must hold two foods (got ${picked.options.length})`);
	}
	if (picked.options[0] === picked.options[1]) {
		throw new Error(`Round options must differ (${picked.options.join(', ')})`);
	}
	if (!picked.options.includes(picked.healthy) || !picked.options.includes(picked.treat)) {
		throw new Error(`Round options [${picked.options.join(', ')}] must be one healthy + one treat`);
	}
	const answerIndex = picked.options.indexOf(picked.answer);
	if (answerIndex < 0 || answerIndex > 1) {
		throw new Error(`Answer index ${answerIndex} out of range`);
	}
	if (picked.healthy !== spec.healthy || picked.treat !== spec.treat) {
		throw new Error(
			`Demo board ${spec.id} expected ${spec.healthy} + ${spec.treat}, got ${picked.healthy} + ${picked.treat}`
		);
	}
	if (picked.options[0] !== spec.options[0] || picked.options[1] !== spec.options[1]) {
		throw new Error(
			`Demo board ${spec.id} option order mismatch: expected [${spec.options.join(', ')}], got [${picked.options.join(', ')}]`
		);
	}
	if (answerIndex !== spec.answerIndex) {
		throw new Error(
			`Demo board ${spec.id} answer slot mismatch: expected #${spec.answerIndex + 1}, got #${answerIndex + 1}`
		);
	}
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		roundIndex: spec.roundIndex,
		healthy: picked.healthy,
		treat: picked.treat,
		options: [picked.options[0], picked.options[1]],
		answer: picked.answer,
		answerIndex,
		label: `Level ${config.level} · ${picked.healthy} + ${picked.treat} · answer ${picked.answer} #${answerIndex + 1}`
	};
}

export const DEMO_BOARDS: HealthyDemoBoard[] = DEMO_SPECS.map(buildDemoBoard);

/** Throws on any rule/spec/board-set mismatch. Called at module load. */
export function validateDemoBoards(boards: HealthyDemoBoard[] = DEMO_BOARDS): void {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error(`Demo board ids must be 1,2,3,4 (got ${boards.map((b) => b.id).join()})`);
	}
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error(
			`Demo board levels must mirror 1,4,7,10 (got ${boards.map((b) => b.level).join()})`
		);
	}
	if (boards.some((b, i) => b.seed !== DEMO_SPECS[i].seed)) {
		throw new Error('Demo boards must keep their seeded specs');
	}
	if (new Set(boards.map((b) => b.healthy)).size !== 4) {
		throw new Error('Demo boards must cover four different healthy foods');
	}
	if (new Set(boards.map((b) => b.treat)).size !== 4) {
		throw new Error('Demo boards must cover four different treats');
	}
	if (!boards.some((b) => b.answerIndex === 0) || !boards.some((b) => b.answerIndex === 1)) {
		throw new Error('Demo boards must cover both the left and right answer slots');
	}
	if (boards.some((b) => b.options[b.answerIndex] !== b.answer)) {
		throw new Error('Every demo board answer must sit at its answer slot');
	}
	if (boards.some((b) => b.options[0] === b.options[1] || b.options.length !== 2)) {
		throw new Error('Every demo board must hold two distinct options');
	}
	if (boards.some((b) => !isHealthy(b.answer) || isHealthy(b.treat))) {
		throw new Error('Every demo board must be one healthy answer plus one treat');
	}
	const seen = new Set<string>();
	for (const board of boards) {
		const config = HEALTHY_LEVELS.find((entry) => entry.level === board.level);
		if (!config) throw new Error(`Demo board ${board.id} has no HEALTHY_LEVELS config`);
		if (!config.healthy.includes(board.healthy) || !config.treats.includes(board.treat)) {
			throw new Error(`Demo board ${board.id} crosses its level sets`);
		}
		const round = pickRounds(config, seeded(board.seed))[board.roundIndex];
		if (
			!round ||
			round.healthy !== board.healthy ||
			round.treat !== board.treat ||
			round.options.join() !== board.options.join() ||
			round.answer !== board.answer
		) {
			throw new Error(`Demo board ${board.id} no longer matches seeded pickRounds`);
		}
		const key = `${board.id}:${board.level}`;
		if (seen.has(key)) throw new Error(`Duplicate demo board ${key}`);
		seen.add(key);
	}
}

validateDemoBoards(DEMO_BOARDS);

export function boardSummary(board: HealthyDemoBoard): string {
	return `Board ${board.id} ${board.label}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
