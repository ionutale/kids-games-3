/**
 * THROWAWAY PROTOTYPE — Match the number redesign, round 2 (Picnic count-along plates iterations).
 * Three interaction + sticker/UI iterations of the chosen round-1 mechanic C, over the same four
 * demo boards mirroring the level ladder (levels 1, 4, 7 and 10) and validated against MATCH_LEVELS:
 *   A Golden lakeside count-along — richer golden-hour lake picnic, ceramic plates, honey chip + rings.
 *   B Orchard counting stand      — morning orchard, plates on a wooden stand, twig sign with flip dots,
 *                                   honey-bee sliding on a bead rail + number badges on counted fruit.
 *   C Bunny's blanket picnic      — lilac-and-blush garden picnic hosted by the shared face.happy bunny;
 *                                   Bunny hops at every count with a speech bubble and cheers on a match.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import { MATCH_LEVELS, type MatchLevelConfig, type MatchRound } from './match-count.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeIteration {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_ITERATIONS: PrototypeIteration[] = [
	{
		key: 'A',
		label: 'Golden lakeside count-along',
		tagline: 'Tap a harbor-side plate and its fruit count up one by one with a honey chip',
		subtitle:
			'Read the number on the folded picnic card, then tap a ceramic plate on the blue gingham blanket. Its fruit pop and count 1, 2, 3… one by one with a honey chip, counted rings and lit card dots — the plate with exactly that many fruit earns the cheer.',
		doneTitle: 'Golden lakeside picnic complete!',
		doneSubtitle: 'Every plate counted along beside the golden lake.'
	},
	{
		key: 'B',
		label: 'Orchard counting stand',
		tagline: 'Tap a plate on the stand while the bee adds a bead and badges each fruit',
		subtitle:
			'Read the number on the twig sign hanging in the orchard, then tap an enamel plate on the wooden counting stand. A honey-bee slides along the bead rail adding one bead — and one number badge — for every fruit it counts.',
		doneTitle: 'Orchard counting stand complete!',
		doneSubtitle: 'Every plate counted along under the apple trees.'
	},
	{
		key: 'C',
		label: "Bunny's blanket picnic",
		tagline: 'Tap a plate and Bunny hops along the dots as each fruit counts',
		subtitle:
			"Read the number on the pastel invitation card, then tap a plate on Bunny's pink blanket. Bunny hops at every step while a speech bubble counts 1, 2, 3… and the counted fruit glow with honey-petal rings.",
		doneTitle: "Bunny's picnic complete!",
		doneSubtitle: 'Bunny hopped along every count and matched the card.'
	}
];

/** Round-1 name kept as an alias so the page reads naturally next to the earlier prototype. */
export const PROTOTYPE_MECHANICS = PROTOTYPE_ITERATIONS;

export interface MatchDemoBoard extends MatchRound {
	id: number;
	level: number;
	fruit: FruitId;
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7 and 10). */
export const DEMO_BOARDS: MatchDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		target: 2,
		piles: [2, 1],
		label: 'Level 1 · apple · target 2 · piles 2, 1'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		target: 4,
		piles: [2, 4, 1],
		label: 'Level 4 · banana · target 4 · piles 2, 4, 1'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		target: 5,
		piles: [4, 5, 6],
		label: 'Level 7 · lemon · target 5 · piles 4, 5, 6'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		target: 6,
		piles: [5, 6, 4],
		label: 'Level 10 · watermelon · target 6 · piles 5, 6, 4'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const DEMO_FRUITS: FruitId[] = [
	'apple',
	'banana',
	'cherry',
	'grapes',
	'lemon',
	'orange',
	'peach',
	'pear',
	'strawberry',
	'watermelon'
];

/** True when a demo board is a legal round for its level config (pickRounds rules). */
export function demoBoardFitsConfig(board: MatchDemoBoard, config?: MatchLevelConfig): boolean {
	const level = config ?? MATCH_LEVELS.find((entry) => entry.level === board.level);
	if (!level) return false;
	if (level.level !== board.level || level.fruit !== board.fruit) return false;
	if (board.target < level.min || board.target > level.max) return false;
	if (board.piles.length !== level.pileCount) return false;
	if (new Set(board.piles).size !== board.piles.length) return false;
	if (!board.piles.every((count) => count >= level.min && count <= level.max)) return false;
	if (board.piles.filter((count) => count === board.target).length !== 1) return false;
	const wrong = board.piles.filter((count) => count !== board.target);
	if (wrong.length !== level.pileCount - 1) return false;
	const range: number[] = [];
	for (let value = level.min; value <= level.max; value++) range.push(value);
	if (level.tight) {
		const neighbourExists = board.target > level.min || board.target < level.max;
		if (neighbourExists && !wrong.some((count) => Math.abs(count - board.target) === 1)) {
			return false;
		}
	} else {
		const far = range.filter(
			(value) => value !== board.target && Math.abs(value - board.target) > 1
		);
		if (far.length >= level.pileCount - 1) {
			if (wrong.some((count) => Math.abs(count - board.target) <= 1)) return false;
		}
	}
	return true;
}

// Fail loudly in dev/tests if a demo board drifts from the level ladder.
for (const board of DEMO_BOARDS) {
	if (!demoBoardFitsConfig(board)) {
		throw new Error(`Match the number demo board ${board.id} does not fit its level config`);
	}
}

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function iterationConfig(key: PrototypeMechanicKey): PrototypeIteration {
	return PROTOTYPE_ITERATIONS.find((item) => item.key === key) ?? PROTOTYPE_ITERATIONS[0];
}

export const mechanicConfig = iterationConfig;
