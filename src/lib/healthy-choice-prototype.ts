/**
 * THROWAWAY PROTOTYPE — Healthy choice redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from
 * HEALTHY_LEVELS + seeded pickRounds, then validated against them:
 *   A Picnic plate pick (pp-) — gingham picnic blanket, wicker basket, plates.
 *   B Lunchbox pack (lb-) — sunny kitchen, open lunchbox: pick a snack, then pack it.
 *   C Garden grow plot (gp-) — fenced garden, soil plots under each snack, grow chart.
 * Reuses only FoodArt (16 foods), BunnyFace (face.happy), FruitArt
 * (fruit.apple + fruit.watermelon) and Confetti. No new art keys or messages.
 * Never merged.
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
	prefix: 'pp' | 'lb' | 'gp';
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
		prefix: 'pp',
		label: 'Picnic plate pick',
		tagline: 'Tap the snack on the picnic blanket that helps your body grow',
		subtitle:
			'A sunny gingham picnic blanket with sky, sun, clouds, hills, a wicker basket, flowers, butterflies and Bunny as picnic guest. Two snacks sit on plates — tap the snack that helps your body grow and it hops into the basket.',
		doneTitle: 'Picnic packed!',
		doneSubtitle: 'Every grow snack found its way into the basket.',
		helperIdle: 'Tap the snack that helps your body grow.',
		helperReady: 'Tap the snack that helps your body grow.',
		helperWrong: 'Not that one — look for the snack that helps your body grow!',
		holdVerb: 'Holding',
		doneVerb: 'Picked'
	},
	{
		key: 'B',
		prefix: 'lb',
		label: 'Lunchbox pack',
		tagline: 'Pick up a snack, then tap the lunchbox to pack it',
		subtitle:
			'A sunny kitchen with a window, pendant lamp, wooden counter and Bunny as chef. Pick up a snack from the board, then tap the open lunchbox to pack the one that helps your body grow.',
		doneTitle: 'Lunchbox packed!',
		doneSubtitle: 'A grow snack is packed and ready to go.',
		helperIdle: 'Pick up the snack that helps your body grow, then tap the lunchbox.',
		helperReady: 'Now tap the lunchbox to pack it!',
		helperWrong: 'Not that one — pack the snack that helps your body grow!',
		holdVerb: 'Holding',
		doneVerb: 'Packed'
	},
	{
		key: 'C',
		prefix: 'gp',
		label: 'Garden grow plot',
		tagline: 'Tap the garden plot under the snack that helps your body grow',
		subtitle:
			'A sunny garden with a wooden fence, watering can, grow chart and Bunny as gardener. Two snacks stand above two soil plots — tap the plot under the snack that helps your body grow and a sprout pops up.',
		doneTitle: 'Garden in bloom!',
		doneSubtitle: 'Every right pick helped the garden grow.',
		helperIdle: 'Tap the plot under the snack that helps your body grow.',
		helperReady: 'Tap the plot under the snack that helps your body grow.',
		helperWrong: 'Not that one — plant the snack that helps your body grow!',
		holdVerb: 'Holding',
		doneVerb: 'Planted'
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

function validateBoardSet(boards: HealthyDemoBoard[]): void {
	if (boards.length !== 4) throw new Error(`Expected 4 demo boards, got ${boards.length}`);
	if (boards.map((b) => b.level).join() !== '1,4,7,10') {
		throw new Error(
			`Demo board levels must mirror 1,4,7,10 (got ${boards.map((b) => b.level).join()})`
		);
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
	if (boards.some((b) => !isHealthy(b.answer) || isHealthy(b.treat))) {
		throw new Error('Every demo board must be one healthy answer plus one treat');
	}
}

validateBoardSet(DEMO_BOARDS);

export function boardSummary(board: HealthyDemoBoard): string {
	return `Board ${board.id} ${board.label}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
