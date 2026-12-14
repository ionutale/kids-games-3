/**
 * THROWAWAY PROTOTYPE logic for the Feelings faces redesign round 2.
 *
 * Chosen mechanic: B — Face builder (build the named feeling from eyes +
 * mouth stickers). Three interaction + sticker/UI iterations share these
 * pure rules and only differ in how the child picks the parts:
 *   A. Sticker tray — tap an eye sticker and a mouth sticker on a tray.
 *   B. Tap the face — tap the eyes / mouth on the face to cycle parts.
 *   C. Feelings album — build for a tiny reason, then snap a polaroid into
 *      the album.
 */
import type { EmotionId } from '#lib/feelings.js';

export type BuilderPart = 'happy' | 'sad' | 'angry';
export type BuilderSlot = 'eyes' | 'mouth';

export const BUILDER_PARTS: readonly BuilderPart[] = ['happy', 'sad', 'angry'];

export interface BuilderRound {
	target: BuilderPart;
	/** Tiny reason used by the Feelings album iteration. */
	scenario: string;
}

export const BUILDER_ROUNDS: readonly BuilderRound[] = [
	{ target: 'happy', scenario: "Bunny's friend shared a toy with Bunny." },
	{ target: 'sad', scenario: "Bunny's ice cream fell on the floor." },
	{ target: 'angry', scenario: "Bunny's block tower got knocked down." }
];

export type BuilderAttempt = 'none' | 'incomplete' | 'wrong' | 'correct';

export interface BuilderState {
	roundIndex: number;
	target: BuilderPart;
	eyes: BuilderPart | null;
	mouth: BuilderPart | null;
	solved: boolean;
	lastAttempt: BuilderAttempt;
	/** Feelings completed so far, in play order (drives the album/progress). */
	collected: BuilderPart[];
	finished: boolean;
}

export function builderInitial(): BuilderState {
	return {
		roundIndex: 0,
		target: BUILDER_ROUNDS[0].target,
		eyes: null,
		mouth: null,
		solved: false,
		lastAttempt: 'none',
		collected: [],
		finished: false
	};
}

function evaluate(
	state: BuilderState,
	eyes: BuilderPart | null,
	mouth: BuilderPart | null
): BuilderState {
	if (eyes === null || mouth === null) {
		return { ...state, eyes, mouth, solved: false, lastAttempt: 'incomplete' };
	}
	const correct = eyes === state.target && mouth === state.target;
	if (!correct) {
		return { ...state, eyes, mouth, solved: false, lastAttempt: 'wrong' };
	}
	return {
		...state,
		eyes,
		mouth,
		solved: true,
		lastAttempt: 'correct',
		collected: state.collected.includes(state.target)
			? state.collected
			: [...state.collected, state.target]
	};
}

/** Place a part in one slot (Sticker tray). Locks once the face is solved. */
export function builderSelect(
	state: BuilderState,
	slot: BuilderSlot,
	part: BuilderPart
): BuilderState {
	if (state.solved || state.finished) return state;
	return evaluate(
		state,
		slot === 'eyes' ? part : state.eyes,
		slot === 'mouth' ? part : state.mouth
	);
}

/** Cycle the part in one slot: null → happy → sad → angry → happy (Tap the face). */
export function builderCycle(state: BuilderState, slot: BuilderSlot): BuilderState {
	if (state.solved || state.finished) return state;
	const current = slot === 'eyes' ? state.eyes : state.mouth;
	const next: BuilderPart =
		current === null
			? BUILDER_PARTS[0]
			: BUILDER_PARTS[(BUILDER_PARTS.indexOf(current) + 1) % BUILDER_PARTS.length];
	return builderSelect(state, slot, next);
}

export function builderNext(state: BuilderState): BuilderState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= BUILDER_ROUNDS.length) return { ...state, finished: true };
	return {
		...state,
		roundIndex: next,
		target: BUILDER_ROUNDS[next].target,
		eyes: null,
		mouth: null,
		solved: false,
		lastAttempt: 'none'
	};
}

export function builderReset(): BuilderState {
	return builderInitial();
}

/** The emotion word to show for a slot, if filled. */
export function slotWord(value: BuilderPart | null): EmotionId | null {
	return value;
}

export const PROTOTYPE_ITERATIONS = [
	{
		key: 'A',
		label: 'Sticker tray',
		tagline: 'Pick an eye sticker and a mouth sticker from a peel-off tray.',
		tryThis:
			'Tap a wrong mouth first to see the gentle “try again” cue, then fix it. Ask: is the tray easy to read at a glance, and do the realistic stickers look like a real sticker craft?'
	},
	{
		key: 'B',
		label: 'Tap the face',
		tagline: 'No tray — tap the eyes or the mouth on Bunny to cycle the parts.',
		tryThis:
			'Tap the eye area on the big face a few times, then the mouth area. Ask: is direct tapping discoverable for a 5-year-old without labels, or does it need a hint?'
	},
	{
		key: 'C',
		label: 'Feelings album',
		tagline: 'Build a face for a tiny reason, then snap it into the album.',
		tryThis:
			'Read the little reason, build the feeling, and press “Snap photo”. Ask: does the story + polaroid album make the feeling easier to talk about, and is it too much on top of building?'
	}
] as const;

export type PrototypeIterationKey = (typeof PROTOTYPE_ITERATIONS)[number]['key'];

export function isPrototypeIterationKey(value: string | null): value is PrototypeIterationKey {
	return value === 'A' || value === 'B' || value === 'C';
}
