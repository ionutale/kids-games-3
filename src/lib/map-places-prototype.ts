/**
 * THROWAWAY PROTOTYPE — Map places redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are derived from the real
 * rules (PLACE_LEVELS + seeded pickRounds + PLACE_ROUNDS) and validated below:
 *   A Town map pins (tm-) — folded town map, place photo cards pinned on it.
 *   B Neighborhood street (ns-) — sunny street, place signboards along it.
 *   C Bunny's compass wheel (cw-) — round plaza, place tokens around Bunny.
 * Reuses only the shared PlaceArt, BunnyFace (face.happy), Confetti and
 * FruitArt (apple + watermelon on the win card). No new art keys or messages.
 * Never merged.
 */
import {
	MAX_PLACE_LEVEL,
	PLACE_LEVELS,
	PLACE_ROUNDS,
	getPlaceLevel,
	pickRounds,
	type PlaceId,
	type PlaceLevelConfig,
	type PlaceRound
} from './map-places.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'tm' | 'ns' | 'cw';
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'tm',
		label: 'Town map pins',
		tagline: 'Tap the place photo card pinned on the folded town map',
		subtitle:
			'A folded paper town map with a river, winding roads, park patches, trees and a compass rose, with Bunny as map guide. Tap the place photo card that matches the prompt.',
		helperIdle: 'Tap the place card on the town map that matches the prompt.',
		helperWrong: 'Not that place — check the map cards and try again!'
	},
	{
		key: 'B',
		prefix: 'ns',
		label: 'Neighborhood street',
		tagline: 'Tap the place signboard along the sunny neighborhood street',
		subtitle:
			'A sunny neighborhood street with houses, trees, lamp posts and a sidewalk, with Bunny as neighbor. Tap the place signboard along the street that matches the prompt.',
		helperIdle: 'Tap the place signboard along the street that matches the prompt.',
		helperWrong: 'Not that place — read the signboards and try again!'
	},
	{
		key: 'C',
		prefix: 'cw',
		label: "Bunny's compass wheel",
		tagline: "Tap the place token around Bunny's round compass wheel",
		subtitle:
			'A round compass wheel with tick marks, cardinal letters and Bunny at the hub in the middle. Tap the place token around the wheel that matches the prompt.',
		helperIdle: "Tap the place token around Bunny's compass wheel.",
		helperWrong: 'Not that place — look around the wheel and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_PLACES: PlaceId[] = ['home', 'school', 'park', 'store', 'library', 'beach'];

export const TOTAL_HONEY_PIPS = PLACE_ROUNDS;

export interface PlaceDemoBoard {
	id: number;
	level: number;
	seed: number;
	round: number;
	answer: PlaceId;
	options: PlaceId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	round: number;
}

/** One board per mirror level (1, 4, 7, 10); seeds chosen for varied answers/options. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 10, round: 0 },
	{ id: 2, level: 4, seed: 2, round: 0 },
	{ id: 3, level: 7, seed: 6, round: 0 },
	{ id: 4, level: 10, seed: 3, round: 0 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Deterministic PRNG for seeded pickRounds derivation (mulberry32-style). */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function boardLabel(level: number, round: PlaceRound): string {
	return `Level ${level} · ${round.options.length} options · ${round.answer} in [${round.options.join(', ')}]`;
}

function deriveBoard(spec: DemoSpec): PlaceDemoBoard {
	const config: PlaceLevelConfig | undefined = getPlaceLevel(spec.level);
	if (!config) throw new Error(`Missing PLACE_LEVELS entry for level ${spec.level}`);
	if (!Number.isInteger(spec.seed) || !Number.isInteger(spec.round)) {
		throw new Error(`Demo board ${spec.id}: seed and round must be integers`);
	}
	if (spec.round < 0 || spec.round >= PLACE_ROUNDS) {
		throw new Error(`Demo board ${spec.id}: round ${spec.round} outside 0..${PLACE_ROUNDS - 1}`);
	}
	const picked = pickRounds(config, seeded(spec.seed))[spec.round];
	if (!picked) throw new Error(`Demo board ${spec.id}: pickRounds returned no round`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		round: spec.round,
		answer: picked.answer,
		options: [...picked.options],
		label: boardLabel(config.level, picked)
	};
}

export const DEMO_BOARDS: PlaceDemoBoard[] = DEMO_SPECS.map(deriveBoard);

/** Throws if any derived demo board drifts from the real map-places rules. */
export function validateDemoBoards(
	boards: PlaceDemoBoard[] = DEMO_BOARDS,
	specs: DemoSpec[] = DEMO_SPECS
): void {
	if (boards.length !== 4 || specs.length !== 4) {
		throw new Error(`Expected 4 demo boards, got ${boards.length} boards / ${specs.length} specs`);
	}
	const mirrorLevels = [1, 4, 7, 10];
	if (specs.map((s) => s.level).join(',') !== mirrorLevels.join(',')) {
		throw new Error(`Demo specs must mirror levels ${mirrorLevels.join('/')}`);
	}
	if (PLACE_LEVELS.length === 0 || !getPlaceLevel(MAX_PLACE_LEVEL)) {
		throw new Error('PLACE_LEVELS is missing the level ladder');
	}
	const seenAnswers = new Set<PlaceId>();
	boards.forEach((board, index) => {
		const spec = specs[index];
		const config = getPlaceLevel(spec.level);
		if (!config) throw new Error(`Board ${board.id}: level ${spec.level} is not in PLACE_LEVELS`);
		const rederived = pickRounds(config, seeded(spec.seed))[spec.round];
		if (
			rederived.answer !== board.answer ||
			rederived.options.join(',') !== board.options.join(',')
		) {
			throw new Error(`Board ${board.id}: does not match seeded pickRounds(${spec.seed})`);
		}
		if (board.id !== spec.id || board.level !== config.level || board.seed !== spec.seed) {
			throw new Error(`Board ${board.id}: id/level/seed mismatch with spec`);
		}
		if (board.round !== spec.round) throw new Error(`Board ${board.id}: round mismatch with spec`);
		if (!config.places.includes(board.answer)) {
			throw new Error(
				`Board ${board.id}: answer ${board.answer} is not allowed at level ${config.level}`
			);
		}
		if (board.options.length !== config.optionCount) {
			throw new Error(
				`Board ${board.id}: expected ${config.optionCount} options, got ${board.options.length}`
			);
		}
		if (new Set(board.options).size !== board.options.length) {
			throw new Error(`Board ${board.id}: duplicate options`);
		}
		if (!board.options.includes(board.answer)) {
			throw new Error(`Board ${board.id}: options do not contain the answer`);
		}
		if (!board.options.every((place) => config.places.includes(place))) {
			throw new Error(`Board ${board.id}: options contain a place outside level ${config.level}`);
		}
		if (board.label !== boardLabel(config.level, rederived)) {
			throw new Error(`Board ${board.id}: label drifted from derived round`);
		}
		if (seenAnswers.has(board.answer)) {
			throw new Error(`Board ${board.id}: duplicate demo answer ${board.answer}`);
		}
		seenAnswers.add(board.answer);
	});
	if (boards.map((b) => b.options.length).join(',') !== '2,3,4,5') {
		throw new Error('Demo boards must ladder option counts 2, 3, 4, 5');
	}
}

// Fail fast at module load if the demo boards ever drift from the real rules.
validateDemoBoards();

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

export function placeMessageKey(place: PlaceId): string {
	return `map_${place}`;
}
