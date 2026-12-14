/**
 * THROWAWAY PROTOTYPE logic for the Feelings faces redesign round 1.
 *
 * Three candidate mechanics, all pure state/reducers so the page is only a
 * shell and the chosen mechanic's rules can be lifted into the real game:
 *   A. Story faces  — read a tiny scenario, choose how Bunny feels.
 *   B. Face builder — build the named feeling from eyes + mouth parts.
 *   C. Feelings pairs — find two face-up bunnies with the same feeling.
 */
import type { EmotionId } from '#lib/feelings.js';

// ── A. Story faces ──────────────────────────────────────────────────────────

export interface StoryRound {
	id: string;
	scenario: string;
	answer: EmotionId;
	options: EmotionId[];
	why: string;
}

export const STORY_ROUNDS: readonly StoryRound[] = [
	{
		id: 'share',
		scenario: "Bunny's friend shared a toy with Bunny.",
		answer: 'happy',
		options: ['happy', 'sad', 'angry'],
		why: 'Bunny feels happy — sharing is kind.'
	},
	{
		id: 'ice-cream',
		scenario: "Bunny's ice cream fell on the floor.",
		answer: 'sad',
		options: ['sad', 'happy', 'angry'],
		why: 'Bunny feels sad — the ice cream is gone.'
	},
	{
		id: 'tower',
		scenario: "Bunny's block tower got knocked down.",
		answer: 'angry',
		options: ['angry', 'sad', 'scared'],
		why: 'Bunny feels angry — the tower fell.'
	},
	{
		id: 'thunder',
		scenario: 'A loud thunder clap woke Bunny up in the dark.',
		answer: 'scared',
		options: ['scared', 'happy', 'surprised'],
		why: 'Bunny feels scared — the thunder was loud.'
	}
];

export interface StoryState {
	roundIndex: number;
	solved: boolean;
	lastAnswer: EmotionId | null;
	lastCorrect: boolean | null;
	score: number;
	finished: boolean;
}

export function storyInitial(): StoryState {
	return {
		roundIndex: 0,
		solved: false,
		lastAnswer: null,
		lastCorrect: null,
		score: 0,
		finished: false
	};
}

export function storyAnswer(state: StoryState, emotion: EmotionId): StoryState {
	if (state.solved || state.finished) return state;
	const round = STORY_ROUNDS[state.roundIndex];
	if (!round) return state;
	const correct = emotion === round.answer;
	return {
		...state,
		lastAnswer: emotion,
		lastCorrect: correct,
		solved: correct,
		score: correct ? state.score + 1 : state.score
	};
}

export function storyNext(state: StoryState): StoryState {
	if (!state.solved || state.finished) return state;
	if (state.roundIndex + 1 >= STORY_ROUNDS.length) return { ...state, finished: true };
	return {
		...state,
		roundIndex: state.roundIndex + 1,
		solved: false,
		lastAnswer: null,
		lastCorrect: null
	};
}

export function storyReset(): StoryState {
	return storyInitial();
}

// ── B. Face builder ─────────────────────────────────────────────────────────

export type BuilderPart = 'happy' | 'sad' | 'angry';
export const BUILDER_PARTS: readonly BuilderPart[] = ['happy', 'sad', 'angry'];
export const BUILDER_ROUNDS: readonly EmotionId[] = ['happy', 'sad', 'angry'];

export type BuilderAttempt = 'none' | 'incomplete' | 'wrong' | 'correct';

export interface FaceBuilderState {
	roundIndex: number;
	target: EmotionId;
	eyes: BuilderPart | null;
	mouth: BuilderPart | null;
	solved: boolean;
	lastAttempt: BuilderAttempt;
	score: number;
	finished: boolean;
}

export function faceBuilderInitial(): FaceBuilderState {
	return {
		roundIndex: 0,
		target: BUILDER_ROUNDS[0],
		eyes: null,
		mouth: null,
		solved: false,
		lastAttempt: 'none',
		score: 0,
		finished: false
	};
}

function evaluateBuilder(
	state: FaceBuilderState,
	eyes: BuilderPart | null,
	mouth: BuilderPart | null
): FaceBuilderState {
	if (eyes === null || mouth === null) {
		return { ...state, eyes, mouth, solved: false, lastAttempt: 'incomplete' };
	}
	const correct = eyes === state.target && mouth === state.target;
	return {
		...state,
		eyes,
		mouth,
		solved: correct,
		lastAttempt: correct ? 'correct' : 'wrong',
		score: correct ? state.score + 1 : state.score
	};
}

export function selectBuilderEyes(state: FaceBuilderState, part: BuilderPart): FaceBuilderState {
	if (state.solved || state.finished) return state;
	return evaluateBuilder(state, part, state.mouth);
}

export function selectBuilderMouth(state: FaceBuilderState, part: BuilderPart): FaceBuilderState {
	if (state.solved || state.finished) return state;
	return evaluateBuilder(state, state.eyes, part);
}

export function faceBuilderNext(state: FaceBuilderState): FaceBuilderState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= BUILDER_ROUNDS.length) return { ...state, finished: true };
	return {
		...state,
		roundIndex: next,
		target: BUILDER_ROUNDS[next],
		eyes: null,
		mouth: null,
		solved: false,
		lastAttempt: 'none'
	};
}

export function faceBuilderReset(): FaceBuilderState {
	return faceBuilderInitial();
}

// ── C. Feelings pairs ───────────────────────────────────────────────────────

export interface PairCard {
	id: string;
	emotion: EmotionId;
}

export const PAIRS_ROUNDS: readonly (readonly EmotionId[])[] = [
	['happy', 'sad', 'happy', 'sad'],
	['happy', 'angry', 'sad', 'happy', 'sad', 'angry']
];

export interface PairsState {
	roundIndex: number;
	cards: PairCard[];
	matched: string[];
	selected: string[];
	wrong: string[];
	score: number;
	solved: boolean;
	finished: boolean;
}

function pairCardsFor(roundIndex: number): PairCard[] {
	return (PAIRS_ROUNDS[roundIndex] ?? []).map((emotion, index) => ({
		id: `pairs-${roundIndex}-${index}`,
		emotion
	}));
}

export function pairsInitial(): PairsState {
	return {
		roundIndex: 0,
		cards: pairCardsFor(0),
		matched: [],
		selected: [],
		wrong: [],
		score: 0,
		solved: false,
		finished: false
	};
}

export function pairsTap(state: PairsState, cardId: string): PairsState {
	if (state.solved || state.finished) return state;
	const card = state.cards.find((entry) => entry.id === cardId);
	if (!card) return state;
	if (state.matched.includes(cardId) || state.selected.includes(cardId)) return state;

	const cleared: PairsState = state.wrong.length ? { ...state, wrong: [] } : state;
	if (cleared.selected.length === 0) return { ...cleared, selected: [cardId] };

	const firstId = cleared.selected[0];
	const first = cleared.cards.find((entry) => entry.id === firstId);
	if (!first) return { ...cleared, selected: [cardId] };

	if (first.emotion === card.emotion) {
		const matched = [...cleared.matched, firstId, cardId];
		const solved = matched.length === cleared.cards.length;
		return {
			...cleared,
			matched,
			selected: [],
			wrong: [],
			solved,
			score: solved ? cleared.score + 1 : cleared.score
		};
	}

	return { ...cleared, selected: [], wrong: [firstId, cardId] };
}

export function pairsNext(state: PairsState): PairsState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= PAIRS_ROUNDS.length) return { ...state, finished: true };
	return {
		...state,
		roundIndex: next,
		cards: pairCardsFor(next),
		matched: [],
		selected: [],
		wrong: [],
		solved: false
	};
}

export function pairsReset(): PairsState {
	return pairsInitial();
}
