/**
 * THROWAWAY PROTOTYPE — Take a bath redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards, which
 * mirror the level ladder (levels 1, 4, 7 and 10) and are validated against
 * BATH_ORDER + BATH_LEVELS + getBathLevel + keepsBathOrder + dealBathSteps +
 * isNextBathStep:
 *   A Tub-side caddy (bs-) — step cards in a row on a wooden caddy over the tub.
 *   B Bubble cloud (bb-) — step bubbles floating in a cloud around the tub.
 *   C Tiled wall grid (bc-) — step tiles in a grid on the bathroom wall.
 * Every board is a whole sequence: the child places the steps in the real bath
 * order (water → undress → soap → hair → rinse → dry). Reuses only the shared
 * BathArt (inline step art), BunnyFace (face.happy), Confetti and FruitArt
 * (apple + watermelon on the win card). No new art keys or messages. Never merged.
 */
import {
	BATH_LEVELS,
	BATH_ORDER,
	MAX_BATH_LEVEL,
	dealBathSteps,
	getBathLevel,
	isNextBathStep,
	keepsBathOrder,
	type BathLevelConfig,
	type BathStepId
} from './bath.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'bs' | 'bb' | 'bc';
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'bs',
		label: 'Tub-side caddy',
		tagline: 'Tap the next bath step card in a row on the wooden caddy',
		subtitle:
			'A tiled bathroom with a round mirror, shelf bottles, steam and Bunny on the mat. The remaining bath steps sit in a row on a wooden caddy across the tub; tap the one that comes next.',
		doneTitle: 'Tub-side caddy complete!',
		helperIdle: 'Tap the next step on the bath caddy.',
		helperWrong: 'Not that one — think what comes next and try again!'
	},
	{
		key: 'B',
		prefix: 'bb',
		label: 'Bubble cloud',
		tagline: 'Tap the next step bubble floating around the foamy tub',
		subtitle:
			'A foamy bubble bath with a porthole, rubber duck and Bunny peeking over the foam. The bath steps float as soap bubbles in a cloud around the tub; tap the bubble that comes next.',
		doneTitle: 'Bubble cloud complete!',
		helperIdle: 'Tap the next step bubble around the tub.',
		helperWrong: 'Not that one — find the next bubble and try again!'
	},
	{
		key: 'C',
		prefix: 'bc',
		label: 'Tiled wall grid',
		tagline: 'Tap the next bath step tile in a grid on the bathroom wall',
		subtitle:
			'A bright bathroom wall with a sunny window, hanging towel, plant and Bunny by the tub. The bath steps are big tiles in a grid on the wall; tap the tile that comes next.',
		doneTitle: 'Tiled wall grid complete!',
		helperIdle: 'Tap the next step tile on the wall.',
		helperWrong: 'Not that one — look at the wall and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

/** All six real bath steps, in their real order. */
export const DEMO_STEPS: BathStepId[] = [...BATH_ORDER];

/** Mirror levels: one demo board per ladder rung (levels 1, 4, 7 and 10). */
export const DEMO_LEVELS: number[] = [1, 4, 7, 10];

export const TOTAL_DEMO_BOARDS = DEMO_LEVELS.length;

/** Three board-progress honey pips (the 4th demo board completes with all three full). */
export const TOTAL_HONEY_PIPS = 3;

export interface BathDemoSpec {
	id: number;
	level: number;
	seed: number;
}

/**
 * Deterministic specs: each mirror level gets a fixed seed for dealBathSteps so
 * the dealt option order is stable across reloads and never matches the answer
 * order. Seeds were picked so the first expected step starts at a different
 * position on each board (2, 1, 3, 4).
 */
export const DEMO_SPECS: BathDemoSpec[] = [
	{ id: 1, level: 1, seed: 7 },
	{ id: 2, level: 4, seed: 5 },
	{ id: 3, level: 7, seed: 6 },
	{ id: 4, level: 10, seed: 1 }
];

export interface BathDemoBoard {
	id: number;
	level: number;
	steps: BathStepId[];
	deck: BathStepId[];
	label: string;
	summary: string;
}

/** Small seeded PRNG (mulberry32) so demo decks are deterministic. */
export function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function sameSteps(a: BathStepId[], b: BathStepId[]): boolean {
	return a.length === b.length && a.every((step, index) => step === b[index]);
}

function demoBoard(spec: BathDemoSpec): BathDemoBoard {
	const config: BathLevelConfig | undefined = getBathLevel(spec.level);
	if (!config) throw new Error(`Missing BATH_LEVELS entry for level ${spec.level}`);
	const steps = [...config.steps];
	const deck = dealBathSteps(config.steps, seeded(spec.seed));
	return {
		id: spec.id,
		level: config.level,
		steps,
		deck,
		label: `Level ${config.level} · ${steps.length} steps: ${steps.join(' → ')}`,
		summary: `Board ${spec.id} · Level ${config.level} · ${steps.length} steps ${steps.join(' → ')} · deck ${deck.join('/')}`
	};
}

/**
 * Validates the four demo boards against the real bath rules and the specs.
 * Throws on any mismatch: wrong level ladder, step order that breaks
 * BATH_ORDER, a deck that is not a seeded deal of the level steps, or a
 * placement that would accept a wrong step.
 */
export function validateDemoBoards(
	boards: BathDemoBoard[],
	specs: BathDemoSpec[] = DEMO_SPECS
): BathDemoBoard[] {
	if (MAX_BATH_LEVEL !== 10) throw new Error(`MAX_BATH_LEVEL must be 10 (got ${MAX_BATH_LEVEL})`);
	if (BATH_LEVELS.length !== MAX_BATH_LEVEL) {
		throw new Error(`BATH_LEVELS must have ${MAX_BATH_LEVEL} entries (got ${BATH_LEVELS.length})`);
	}
	if (BATH_ORDER.length !== 6 || !keepsBathOrder(BATH_ORDER)) {
		throw new Error('BATH_ORDER must list all six bath steps in order');
	}
	if (
		!Array.isArray(boards) ||
		boards.length !== specs.length ||
		boards.length !== TOTAL_DEMO_BOARDS
	) {
		throw new Error(
			`Expected ${TOTAL_DEMO_BOARDS} demo boards for levels ${DEMO_LEVELS.join(', ')} (got ${boards?.length})`
		);
	}
	boards.forEach((board, index) => {
		const spec = specs[index];
		if (!spec) throw new Error(`Missing demo spec at index ${index}`);
		if (spec.id !== index + 1 || spec.level !== DEMO_LEVELS[index]) {
			throw new Error(
				`Demo spec ${index + 1} must mirror level ${DEMO_LEVELS[index]} with id ${index + 1}`
			);
		}
		if (board.id !== spec.id || board.level !== spec.level) {
			throw new Error(`Demo board ${index + 1} does not match spec ${spec.id}/level ${spec.level}`);
		}
		const config = getBathLevel(spec.level);
		if (!config) throw new Error(`Missing BATH_LEVELS entry for level ${spec.level}`);
		if (!keepsBathOrder(config.steps)) {
			throw new Error(`Level ${spec.level} steps do not keep BATH_ORDER`);
		}
		if (!sameSteps(board.steps, config.steps)) {
			throw new Error(
				`Board ${board.id} steps [${board.steps.join(', ')}] do not match level ${spec.level} [${config.steps.join(', ')}]`
			);
		}
		if (!keepsBathOrder(board.steps)) {
			throw new Error(`Board ${board.id} steps do not keep BATH_ORDER`);
		}
		const expectedDeck = dealBathSteps(config.steps, seeded(spec.seed));
		if (!sameSteps(board.deck, expectedDeck)) {
			throw new Error(
				`Board ${board.id} deck [${board.deck.join(', ')}] is not the seeded deal [${expectedDeck.join(', ')}]`
			);
		}
		if (board.deck.length !== board.steps.length) {
			throw new Error(
				`Board ${board.id} deck length ${board.deck.length} ≠ steps ${board.steps.length}`
			);
		}
		const sortedDeck = [...board.deck].sort().join(',');
		const sortedSteps = [...board.steps].sort().join(',');
		if (sortedDeck !== sortedSteps || new Set(board.deck).size !== board.deck.length) {
			throw new Error(`Board ${board.id} deck is not a permutation of its steps`);
		}
		if (sameSteps(board.deck, board.steps)) {
			throw new Error(`Board ${board.id} deck must be shuffled, not in answer order`);
		}
		const expectedLabel = `Level ${config.level} · ${config.steps.length} steps: ${config.steps.join(' → ')}`;
		const expectedSummary = `Board ${spec.id} · Level ${config.level} · ${config.steps.length} steps ${config.steps.join(' → ')} · deck ${expectedDeck.join('/')}`;
		if (board.label !== expectedLabel || board.summary !== expectedSummary) {
			throw new Error(`Board ${board.id} label/summary out of sync with its rules`);
		}
		let placed = 0;
		for (const step of board.steps) {
			if (!isNextBathStep(board.steps, placed, step)) {
				throw new Error(`Board ${board.id} rejects its own step ${step} at position ${placed}`);
			}
			const wrongStep = board.deck.find((candidate) => candidate !== step);
			if (wrongStep === undefined) {
				throw new Error(`Board ${board.id} has no wrong probe at position ${placed}`);
			}
			if (isNextBathStep(board.steps, placed, wrongStep)) {
				throw new Error(`Board ${board.id} accepts wrong step ${wrongStep} at position ${placed}`);
			}
			placed += 1;
		}
		if (placed !== board.steps.length || isNextBathStep(board.steps, placed, board.steps[0])) {
			throw new Error(`Board ${board.id} placement count is off (${placed})`);
		}
	});
	return boards;
}

export const DEMO_BOARDS: BathDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(demoBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Message key holding the localized name of a bath step (`bath_water`, …). */
export function stepWordKey(step: BathStepId): string {
	return `bath_${step}`;
}
