/**
 * THROWAWAY PROTOTYPE — Make 10 redesign, round 1 (mechanics).
 * Same four demo boards for all three mechanics, mirroring the level ladder
 * (levels 1, 4, 7 and 10) with the shared realistic fruit.* stickers:
 *   A Ten-frame orchard  — fill the rest of the 2 × 5 ten-frame to make 10.
 *   B Bunny's hop to 10  — hop Bunny from the shown stone to stone 10.
 *   C Make-ten balance   — add the fruit that balances the two-pan scale at 10.
 * Never merged.
 */

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export type PrototypeFruitId =
	| 'apple'
	| 'banana'
	| 'cherry'
	| 'grapes'
	| 'lemon'
	| 'orange'
	| 'peach'
	| 'pear'
	| 'strawberry'
	| 'watermelon';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	doneTitle: string;
	doneSubtitle: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Ten-frame orchard',
		tagline: 'See the fruit in the ten-frame and tap the number that fills the rest to 10',
		doneTitle: 'Ten-frame orchard complete!',
		doneSubtitle: 'Every frame made 10.'
	},
	{
		key: 'B',
		label: "Bunny's hop to 10",
		tagline: 'Tap the number of hops that takes Bunny from the shown number to 10',
		doneTitle: 'Hop to 10 complete!',
		doneSubtitle: 'Every hop landed on 10.'
	},
	{
		key: 'C',
		label: 'Make-ten balance',
		tagline: 'Tap the number tag that balances the scale at 10',
		doneTitle: 'Make-ten balance complete!',
		doneSubtitle: 'Every scale balanced at 10.'
	}
];

export interface MakeTenDemoBoard {
	id: number;
	level: number;
	fruit: PrototypeFruitId;
	shown: number;
	answer: number;
	options: number[];
	label: string;
}

/** Four demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: MakeTenDemoBoard[] = [
	{
		id: 1,
		level: 1,
		fruit: 'apple',
		shown: 9,
		answer: 1,
		options: [1, 2],
		label: 'Level 1 · apple'
	},
	{
		id: 2,
		level: 4,
		fruit: 'banana',
		shown: 7,
		answer: 3,
		options: [8, 3, 4],
		label: 'Level 4 · banana'
	},
	{
		id: 3,
		level: 7,
		fruit: 'lemon',
		shown: 4,
		answer: 6,
		options: [6, 7, 5, 9],
		label: 'Level 7 · lemon'
	},
	{
		id: 4,
		level: 10,
		fruit: 'watermelon',
		shown: 6,
		answer: 4,
		options: [5, 4, 6, 3, 8],
		label: 'Level 10 · watermelon'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;

export const SHARED_TRAY_FRUITS: PrototypeFruitId[] = [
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

export const TARGET = 10;
export const MAX_STONE = 10;
export const STONES = Array.from({ length: MAX_STONE + 1 }, (_, i) => i);
export const PIP_COUNT = 3;

export const HOLD_MS = 1040;
export const LOCK_MS = 900;
export const FILL_STAGGER_MS = 45;
export const HOP_STEP_MS = 65;
export const HOP_MAX_MS = HOP_STEP_MS * MAX_STONE;
export const SPARK_COUNT = 6;

export function fruitArtKey(fruit: PrototypeFruitId): string {
	return `fruit.${fruit}`;
}

export function isPrototypeKey(value: string | null | undefined): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}

/** Balance tilt for a pick: total under 10 → left pan dips, over 10 → right pan dips. */
export function expectedTilt(shown: number, value: number): 'left' | 'right' | 'level' {
	const total = shown + value;
	if (total === TARGET) return 'level';
	return total < TARGET ? 'left' : 'right';
}

/** Stones Bunny hops through, one per count, from shown + 1 to shown + answer. */
export function hopStones(shown: number, answer: number): number[] {
	return Array.from({ length: answer }, (_, i) => shown + i + 1);
}

export function hopStepMs(_answer: number): number {
	return HOP_STEP_MS;
}

/** State-panel equation: hidden right addend until the answer is right. */
export function equationText(shown: number, right: number | null): string {
	return right === null ? `${shown} + ? = ${TARGET}` : `${shown} + ${right} = ${TARGET}`;
}
