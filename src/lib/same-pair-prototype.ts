/**
 * THROWAWAY PROTOTYPE — Same or not redesign, round 1 (mechanics).
 *
 * Three genuinely different mechanics over the same four demo boards mirroring
 * SAME_LEVELS levels 1, 4, 7 and 10:
 *   A Mirror frames (mf-) — sunny room wall, two ornate wooden frames, shared bunny.
 *   B Bunny's photo booth (pb-) — sunny garden booth, clothesline polaroids, bunny photographer.
 *   C Twin-bot scanner (tb-) — toy factory, friendly boxy robot, two scanner windows.
 * Shared art only: FruitArt, ShapeArt, BunnyFace (+ shared happy bunny and
 * FruitArt apple + watermelon in the win frame). No new art or message keys.
 * Never merged.
 */
import type { FruitId } from './count-fruit.js';
import { closePartner, getSameLevel, type SameRound } from './same-pair.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type SameChoice = 'same' | 'different';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	label: string;
	tagline: string;
	subtitle: string;
	doneTitle: string;
	doneSubtitle: string;
	progressLabel: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		label: 'Mirror frames',
		tagline: 'Compare the two framed pictures and tap Same or Different',
		subtitle:
			'Sunny room wall with two ornate wooden picture frames side by side and the shared bunny. Tap Same or Different: the frames glow honey with a heart link when the pictures match (or a honey cross badge when they differ), 6 sparks fly and bunny hops.',
		doneTitle: 'Mirror frames complete!',
		doneSubtitle: 'Every pair of pictures was compared.',
		progressLabel: 'Checked'
	},
	{
		key: 'B',
		label: "Bunny's photo booth",
		tagline: 'Compare the two polaroids and stamp them Same or Different',
		subtitle:
			"Sunny garden photo booth with a clothesline, album table and bunny photographer. Two polaroids are clipped side by side; tap the Same or Different photo stamps: the photos swing and glow honey with a heart link (or difference ring), the camera flashes, 6 sparks fly and bunny hops.",
		doneTitle: 'Photo booth complete!',
		doneSubtitle: 'Every pair of pictures was compared.',
		progressLabel: 'Checked'
	},
	{
		key: 'C',
		label: 'Twin-bot scanner',
		tagline: 'Let the robot scan both windows and tap Same or Different',
		subtitle:
			'Toy factory with a friendly boxy robot and two scanner windows. Tap the big console Same or Different buttons: a honey scanner beam links the windows (or a difference ring), the robot screen shows the localized answer, its arms go up and 6 sparks fly.',
		doneTitle: 'Twin-bot complete!',
		doneSubtitle: 'Every pair of pictures was compared.',
		progressLabel: 'Checked'
	}
];

export interface DemoBoard extends SameRound {
	id: number;
	level: number;
	label: string;
}

/**
 * Four deterministic demo boards validated against SAME_LEVELS + pickSameRounds:
 * every board kind is allowed at its level, every key sits in that level's pool,
 * `same` is true exactly when left === right, and mismatches on tight levels
 * (7 and 10) use the closePartner look-alike while open levels (1 and 4) stay
 * away from it.
 */
export const DEMO_BOARDS: DemoBoard[] = [
	{
		id: 1,
		level: 1,
		label: 'Level 1 · fruit · apple + apple → same',
		kind: 'fruit',
		left: 'apple',
		right: 'apple',
		same: true
	},
	{
		id: 2,
		level: 4,
		label: 'Level 4 · color · red + blue → different',
		kind: 'color',
		left: 'red',
		right: 'blue',
		same: false
	},
	{
		id: 3,
		level: 7,
		label: 'Level 7 · shape · star + heart → different',
		kind: 'shape',
		left: 'star',
		right: 'heart',
		same: false
	},
	{
		id: 4,
		level: 10,
		label: 'Level 10 · feeling · happy + happy → same',
		kind: 'feeling',
		left: 'happy',
		right: 'happy',
		same: true
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;
export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = ['A', 'B', 'C'];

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

export function fruitArtKey(fruit: FruitId): string {
	return `fruit.${fruit}`;
}

/** Shared art key rendered for one picture, mirroring the real level page. */
export function cardArtKey(round: SameRound, key: string): string {
	if (round.kind === 'fruit') return `fruit.${key}`;
	if (round.kind === 'shape') return `shape.yellow.${key}`;
	if (round.kind === 'color') return `shape.${key}.circle`;
	return `face.${key}`;
}

/** True answer for a board: same when both keys match. */
export function answerFor(round: SameRound): SameChoice {
	return round.same ? 'same' : 'different';
}

/** Banner summary with the level/tight rule note. */
export function boardSummary(board: DemoBoard): string {
	const config = getSameLevel(board.level);
	const partner = closePartner(board.kind, board.left);
	const note = config?.tight
		? board.same
			? 'tight · same key'
			: `tight · close partner ${partner ?? '—'}`
		: board.same
			? 'open · same key'
			: 'open · away from close partner';
	return `Board ${board.id} Level ${board.level} / ${board.kind} / ${board.left} + ${board.right} → ${board.same ? 'same' : 'different'} (${note})`;
}

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
