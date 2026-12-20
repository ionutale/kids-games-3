/**
 * THROWAWAY PROTOTYPE — Compare numbers redesign, round 2 (3 snail speed-race iterations).
 *
 * Round 1 picked C "Snail garden race"; round 2 iterates on the user's direction:
 * the two numbers ARE the snails' speeds (a honey "SPEED n" plate on each shell) and
 * the race is run for real — the bigger number moves faster and finishes first.
 *
 * Flow per board (phases: pick → racing → verdict):
 *   1. Prompt asks "Which number is bigger?" or "Which number is smaller?" (localized keys).
 *   2. The child picks a snail (their pick; no right/wrong is shown yet).
 *   3. The two snails race along their lanes. The bigger-number snail genuinely moves faster:
 *      fast side = RACE_FAST_MS, slow side = RACE_FAST_MS * (bigger / smaller), capped at RACE_MAX_MS.
 *   4. Only AFTER the race completes is the verdict revealed: the chosen snail greens (right pick)
 *      or corals and wobbles (wrong pick) and the helper explains the result.
 *
 * Same four demo boards as round 1 (levels 1, 4, 7 and 10). Decorative counters reuse only the
 * 10 approved shared realistic fruit.* stickers (tray + win art): no new stickers, art keys or
 * messages. Never merged.
 */
import type { CompareAsk } from './compare-numbers.js';
import type { FruitId } from './count-fruit.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';
export type PrototypeSide = 'left' | 'right';
export type PrototypePhase = 'pick' | 'racing' | 'verdict';
export type PrototypeFeedback = 'correct' | 'wrong';

export const PROTOTYPE_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
export const PROTOTYPE_SIDES: PrototypeSide[] = ['left', 'right'];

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
		label: 'Garden derby',
		tagline:
			'Pick a snail, watch the speed race at the start lights, then see if your pick was right',
		subtitle:
			'Tap a snail to pick it — there is no right or wrong yet. Three start lamps light up, both snails race and the bigger number really runs faster. When the race is over, your pick flips green if it was right (or coral if not) and the helper explains what happened.',
		doneTitle: 'Garden derby complete!',
		doneSubtitle: 'Every race showed which number is bigger.'
	},
	{
		key: 'B',
		label: 'Moonlit lantern race',
		tagline: 'Pick a snail under the lanterns and watch the faster number glow to the finish',
		subtitle:
			'Tap a snail under the moonlit lanterns to pick it — no verdict yet. They race right away, the bigger number trails soft light and reaches the lantern arch first, and only then does your pick glow green or coral with the verdict.',
		doneTitle: 'Moonlit race complete!',
		doneSubtitle: 'Every lantern race showed which number is bigger.'
	},
	{
		key: 'C',
		label: 'Snail Speedway stadium',
		tagline: 'Select a snail, press GO! and read the scoreboard verdict at the finish arch',
		subtitle:
			'Tap a snail to select it (tap the other one to change your mind), then press the big honey GO! button. The start gate lamps turn from red to green, the bigger number wins, and the stadium scoreboard flips over to the verdict.',
		doneTitle: 'Speedway complete!',
		doneSubtitle: 'Every Speedway race showed which number is bigger.'
	}
];

export interface CompareDemoBoard {
	id: number;
	level: number;
	ask: CompareAsk;
	left: number;
	right: number;
	answer: number;
	label: string;
	prompt: string;
}

/** Four deterministic demo boards mirroring the level ladder (levels 1, 4, 7, 10). */
export const DEMO_BOARDS: CompareDemoBoard[] = [
	{
		id: 1,
		level: 1,
		ask: 'bigger',
		left: 2,
		right: 4,
		answer: 4,
		label: 'Level 1 · bigger · 2 vs 4',
		prompt: 'Which number is bigger?'
	},
	{
		id: 2,
		level: 4,
		ask: 'smaller',
		left: 7,
		right: 5,
		answer: 5,
		label: 'Level 4 · smaller · 7 vs 5',
		prompt: 'Which number is smaller?'
	},
	{
		id: 3,
		level: 7,
		ask: 'bigger',
		left: 14,
		right: 18,
		answer: 18,
		label: 'Level 7 · bigger · 14 vs 18',
		prompt: 'Which number is bigger?'
	},
	{
		id: 4,
		level: 10,
		ask: 'smaller',
		left: 63,
		right: 58,
		answer: 58,
		label: 'Level 10 · smaller · 63 vs 58',
		prompt: 'Which number is smaller?'
	}
];

export const TOTAL_DEMO_BOARDS = DEMO_BOARDS.length;
export const TOTAL_HONEY_PIPS = 3;

// ── Race timing (deterministic, testable) ──────────────────────────────────
/** Travel duration of the bigger-number (faster) snail. */
export const RACE_FAST_MS = 1300;
/** Hard cap for the smaller-number (slower) snail. */
export const RACE_MAX_MS = 2800;
/** A Garden derby only: start lamps "ready-set-go" delay before the snails move. */
export const RACE_LIGHTS_MS = 450;
/** Step boundaries of the three start lamps (lamp 1 at 0, lamp 2 at 140, lamp 3 at 290, go at 450). */
export const RACE_LAMP_2_MS = 140;
export const RACE_LAMP_3_MS = 290;
/** Small beat between the slower snail reaching the line and the verdict popping. */
export const RACE_SETTLE_GAP_MS = 160;
/** Reduced motion: the race resolves statically after this short phase (≤150 ms). */
export const RACE_REDUCED_MS = 120;
/** Correct verdict hold before the honey pip fills and the board advances. */
export const RACE_HOLD_MS = 1040;
/** Wrong verdict lock before the race resets to the start line (same board). */
export const RACE_WRONG_MS = 900;

export interface RaceTiming {
	/** Travel duration of the bigger-number snail (ms). */
	fastMs: number;
	/** Travel duration of the smaller-number snail (ms). */
	slowMs: number;
	/** Pre-travel start-lamp delay (Garden derby only; 0 for B/C and reduced motion). */
	lightsMs: number;
	/** Beat between the slower snail finishing and the verdict (0 in reduced motion). */
	gapMs: number;
	/** Total ms from the pick / GO press until the verdict appears. */
	settleMs: number;
	reduced: boolean;
}

/**
 * The bigger speed always finishes first in RACE_FAST_MS; the smaller speed takes
 * RACE_FAST_MS * (bigger / smaller), capped at RACE_MAX_MS. So 2 vs 4 is a clear win
 * (1300 vs 2600), 7 vs 5 a solid one (1300 vs 1820), 14 vs 18 a clear one (1300 vs 1671)
 * and 63 vs 58 a narrow one (1300 vs 1412). Reduced motion resolves statically in 120 ms.
 */
export function raceTiming(
	left: number,
	right: number,
	key: PrototypeMechanicKey,
	reduced = false
): RaceTiming {
	const bigger = Math.max(left, right);
	const smaller = Math.min(left, right);
	if (reduced) {
		return {
			fastMs: 0,
			slowMs: 0,
			lightsMs: 0,
			gapMs: 0,
			settleMs: RACE_REDUCED_MS,
			reduced: true
		};
	}
	const fastMs = RACE_FAST_MS;
	const slowMs = Math.min(RACE_MAX_MS, Math.round(RACE_FAST_MS * (bigger / Math.max(1, smaller))));
	const lightsMs = key === 'A' ? RACE_LIGHTS_MS : 0;
	return {
		fastMs,
		slowMs,
		lightsMs,
		gapMs: RACE_SETTLE_GAP_MS,
		settleMs: lightsMs + slowMs + RACE_SETTLE_GAP_MS,
		reduced: false
	};
}

// ── Verdict copy (plain English by design; no new message keys) ────────────
export interface VerdictCopy {
	kind: PrototypeFeedback;
	/** The snail speed the child picked. */
	chosen: number;
	/** The asked number (bigger or smaller). */
	answer: number;
	/** Neutral verdict sentence: right → "Yes! 5 is smaller than 7."; wrong → "4 raced faster — 4 is bigger than 2." */
	sentence: string;
	/** Helper line under the stage (green when right; explanation + "Try again!" when wrong). */
	helper: string;
	/** Short badge / ribbon label for A and B. */
	badge: string;
	/** C scoreboard verdict, main line: "Yes! 4 is bigger than 2." / "Try again! 4 raced faster — 4 is bigger than 2." */
	boardPrimary: string;
	/** Optional C scoreboard second line (only when the smaller number was correctly picked). */
	boardNote: string;
}

/**
 * After the race, explain which number won the race and which number answered the ask.
 * When "smaller" is asked and the child correctly picks the smaller snail, the bigger snail still
 * wins the race — the copy makes it obvious that the slower snail is the right answer.
 */
export function verdictCopy(board: CompareDemoBoard, chosenSide: PrototypeSide): VerdictCopy {
	const bigger = Math.max(board.left, board.right);
	const smaller = Math.min(board.left, board.right);
	const picked = chosenSide === 'left' ? board.left : board.right;
	if (picked === board.answer) {
		const sentence = `Yes! ${board.answer} is ${board.ask} than ${
			board.ask === 'bigger' ? smaller : bigger
		}.`;
		if (board.ask === 'bigger') {
			return {
				kind: 'correct',
				chosen: picked,
				answer: board.answer,
				sentence,
				helper: sentence,
				badge: `${board.answer} is bigger!`,
				boardPrimary: sentence,
				boardNote: ''
			};
		}
		return {
			kind: 'correct',
			chosen: picked,
			answer: board.answer,
			sentence,
			helper: `Yes! ${smaller} is smaller than ${bigger}. ${bigger} raced faster because it is bigger — and ${smaller} is the smaller number!`,
			badge: `${smaller} is smaller!`,
			boardPrimary: sentence,
			boardNote: `${bigger} raced faster — ${smaller} is still the smaller number!`
		};
	}
	const sentence =
		board.ask === 'bigger'
			? `${bigger} raced faster — ${bigger} is bigger than ${smaller}.`
			: `${bigger} raced faster, but ${smaller} is the smaller number.`;
	return {
		kind: 'wrong',
		chosen: picked,
		answer: board.answer,
		sentence,
		helper: `${sentence} Try again!`,
		badge: 'Try again!',
		boardPrimary: `Try again! ${sentence}`,
		boardNote: ''
	};
}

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

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
