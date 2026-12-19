/**
 * THROWAWAY PROTOTYPE — Match the number redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) and validated against MATCH_LEVELS:
 *   A Market stall baskets      — tap the wicker basket with as many fruit as the stall sign says.
 *   B Ten-frame garden plots    — drag the honey number tile onto the ten-frame bed with that many fruit.
 *   C Picnic count-along plates — tap a plate; its fruit pop and count 1, 2, 3… to match the number.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import { MATCH_LEVELS, type MatchLevelConfig, type MatchRound } from './match-count.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Market stall baskets',
		tagline: 'Tap the wicker basket with as many fruit as the stall sign says',
		subtitle:
			'Read the number on the hanging stall sign, then tap the wicker basket holding that many fruit. Every basket holds the same fruit today — only one has the right count.',
		doneTitle: 'Market morning complete!',
		doneSubtitle: 'Every basket was counted and matched to the stall sign.'
	},
	{
		key: 'B',
		label: 'Ten-frame garden plots',
		tagline: 'Drag the honey number tile onto the garden bed with that many fruit',
		subtitle:
			'Read the honey number on the garden signpost, then drag it onto the ten-frame bed with that many fruit — or just tap the bed. Each bed shows ten cells, so the fruit are easy to count.',
		doneTitle: 'Garden plots complete!',
		doneSubtitle: 'Every ten-frame bed was matched to the honey number.'
	},
	{
		key: 'C',
		label: 'Picnic count-along plates',
		tagline: 'Tap a plate and watch its fruit count up one by one to match the number',
		subtitle:
			'Read the number on the picnic card, then tap a plate. Its fruit pop up one by one while a honey counter counts along — the plate that has exactly that many fruit gives a cheer.',
		doneTitle: 'Picnic plates complete!',
		doneSubtitle: 'Every plate counted along one by one and matched the card.'
	}
];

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

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
