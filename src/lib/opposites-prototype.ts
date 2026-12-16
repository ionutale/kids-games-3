/**
 * THROWAWAY PROTOTYPE logic for the Opposites redesign round 1.
 *
 * Three candidate mechanics, all sharing the real OppRound / OppCard data:
 *   A. Magic mirror — drag or tap a sticker into the magic mirror; the
 *      opposite snaps in and the pair is linked with a little transformation.
 *   B. Sticker hunt — find and tap the opposite sticker hidden among seven
 *      stickers in a busy classroom scene; it flies onto the prompt card.
 *   C. Opposite dial — drag the honey pointer ring (or tap a sticker) around
 *      the prompt hub to aim at the opposite sticker; the dial locks on it.
 */
import {
	makeRounds,
	type OppCard,
	type OppLevelConfig,
	type OppRound
} from '#lib/opposites.js';

export const DEMO_CONFIG: OppLevelConfig = {
	level: 0,
	rounds: ['feeling', 'size', 'sky', 'way'],
	tight: false,
	fruits: ['apple', 'pear', 'orange']
};

function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Four demo rounds (one per opposite kind), deterministic for reviews. */
export const DEMO_ROUNDS: OppRound[] = makeRounds(DEMO_CONFIG, seeded(11));

export function cardKey(card: OppCard): string {
	if (card.kind === 'feeling') return `feeling:${card.emotion}`;
	if (card.kind === 'size') return `size:${card.fruit}:${card.scale}`;
	if (card.kind === 'sky') return `sky:${card.sky}`;
	return `way:${card.way}`;
}

/** Message key for a card's localized word (emotion_* / opp_*). */
export function cardLabelKey(card: OppCard): string {
	if (card.kind === 'feeling') return `emotion_${card.emotion}`;
	if (card.kind === 'size') return `opp_${card.scale}`;
	if (card.kind === 'sky') return `opp_${card.sky}`;
	return `opp_${card.way}`;
}

export function kindLabel(card: OppCard): string {
	if (card.kind === 'feeling') return 'feeling';
	if (card.kind === 'size') return 'size';
	if (card.kind === 'sky') return 'sky';
	return 'way';
}

export function answerCard(round: OppRound): OppCard | null {
	return round.options.find((card) => card.id === round.answerId) ?? null;
}

/** True when two cards form an opposite pair. */
export function areOpposites(a: OppCard, b: OppCard): boolean {
	if (a.kind === 'feeling' && b.kind === 'feeling') {
		return (
			(a.emotion === 'happy' && b.emotion === 'sad') ||
			(a.emotion === 'sad' && b.emotion === 'happy')
		);
	}
	if (a.kind === 'size' && b.kind === 'size') {
		return (
			a.fruit === b.fruit &&
			((a.scale === 'big' && b.scale === 'small') ||
				(a.scale === 'small' && b.scale === 'big'))
		);
	}
	if (a.kind === 'sky' && b.kind === 'sky') {
		return (
			(a.sky === 'sun' && b.sky === 'moon') || (a.sky === 'moon' && b.sky === 'sun')
		);
	}
	if (a.kind === 'way' && b.kind === 'way') {
		return (
			(a.way === 'up' && b.way === 'down') || (a.way === 'down' && b.way === 'up')
		);
	}
	return false;
}

// ── B. Sticker hunt scene ────────────────────────────────────────────────────

const EXTRA_POOL: OppCard[] = [
	{ id: 'extra-happy', kind: 'feeling', emotion: 'happy' },
	{ id: 'extra-sad', kind: 'feeling', emotion: 'sad' },
	{ id: 'extra-angry', kind: 'feeling', emotion: 'angry' },
	{ id: 'extra-scared', kind: 'feeling', emotion: 'scared' },
	{ id: 'extra-surprised', kind: 'feeling', emotion: 'surprised' },
	{ id: 'extra-tired', kind: 'feeling', emotion: 'tired' },
	{ id: 'extra-big-pear', kind: 'size', fruit: 'pear', scale: 'big' },
	{ id: 'extra-small-pear', kind: 'size', fruit: 'pear', scale: 'small' },
	{ id: 'extra-big-banana', kind: 'size', fruit: 'banana', scale: 'big' },
	{ id: 'extra-small-banana', kind: 'size', fruit: 'banana', scale: 'small' },
	{ id: 'extra-big-orange', kind: 'size', fruit: 'orange', scale: 'big' },
	{ id: 'extra-small-orange', kind: 'size', fruit: 'orange', scale: 'small' },
	{ id: 'extra-sun', kind: 'sky', sky: 'sun' },
	{ id: 'extra-moon', kind: 'sky', sky: 'moon' },
	{ id: 'extra-cloud', kind: 'sky', sky: 'cloud' },
	{ id: 'extra-star', kind: 'sky', sky: 'star' },
	{ id: 'extra-rainbow', kind: 'sky', sky: 'rainbow' },
	{ id: 'extra-up', kind: 'way', way: 'up' },
	{ id: 'extra-down', kind: 'way', way: 'down' },
	{ id: 'extra-side', kind: 'way', way: 'side' },
	{ id: 'extra-left', kind: 'way', way: 'left' }
];

const HUNT_SPOTS = [
	{ x: 14, y: 28, tilt: -8 },
	{ x: 37, y: 62, tilt: 6 },
	{ x: 55, y: 25, tilt: 9 },
	{ x: 76, y: 60, tilt: -7 },
	{ x: 88, y: 30, tilt: 5 },
	{ x: 25, y: 84, tilt: -4 },
	{ x: 64, y: 84, tilt: 3 }
] as const;

export interface HuntCell {
	card: OppCard;
	x: number;
	y: number;
	tilt: number;
	answer: boolean;
}

export interface HuntScene {
	prompt: OppCard;
	cells: HuntCell[];
}

/** Seven stickers for the hunt: the answer, the round's other options, and 4 extras. */
export function huntScene(roundIndex: number, round: OppRound): HuntScene | null {
	const answer = answerCard(round);
	if (!answer) return null;
	const usedKeys = new Set<string>([cardKey(round.prompt), ...round.options.map(cardKey)]);
	const extras = EXTRA_POOL.filter(
		(card) => !usedKeys.has(cardKey(card)) && !areOpposites(round.prompt, card)
	);
	const picked: OppCard[] = [];
	const usedExtraKeys = new Set<string>();
	for (const card of extras) {
		const key = cardKey(card);
		if (usedExtraKeys.has(key)) continue;
		usedExtraKeys.add(key);
		picked.push(card);
	}
	const shuffledExtras: OppCard[] = [];
	const order = seeded(roundIndex * 13 + 7);
	const pool = [...picked];
	while (shuffledExtras.length < 4 && pool.length > 0) {
		const index = Math.floor(order() * pool.length);
		shuffledExtras.push(pool.splice(index, 1)[0]);
	}
	const others = round.options.filter((card) => card.id !== round.answerId);
	const rest = [...others, ...shuffledExtras];
	const answerIndex = (roundIndex * 2 + 1) % HUNT_SPOTS.length;
	const cells: HuntCell[] = [];
	let restIndex = 0;
	for (let spotIndex = 0; spotIndex < HUNT_SPOTS.length; spotIndex++) {
		const spot = HUNT_SPOTS[spotIndex];
		const isAnswer = spotIndex === answerIndex;
		const card = isAnswer ? answer : (rest[restIndex++] ?? answer);
		cells.push({ card, x: spot.x, y: spot.y, tilt: spot.tilt, answer: isAnswer });
	}
	return { prompt: round.prompt, cells };
}

// ── Shared round state for all three mechanics ──────────────────────────────

export interface PickState {
	roundIndex: number;
	/** cardKey of the last wrong pick, or null. */
	wrongKey: string | null;
	/** cardKey of the chosen opposite when solved. */
	chosenKey: string | null;
	solved: boolean;
	finished: boolean;
}

export function pickInitial(): PickState {
	return { roundIndex: 0, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickCard(state: PickState, round: OppRound | undefined, card: OppCard): PickState {
	if (state.solved || state.finished || !round) return state;
	if (card.id === round.answerId) {
		return { ...state, wrongKey: null, chosenKey: cardKey(card), solved: true };
	}
	return { ...state, wrongKey: cardKey(card), chosenKey: null };
}

export function pickNext(state: PickState, total: number): PickState {
	if (!state.solved || state.finished) return state;
	const next = state.roundIndex + 1;
	if (next >= total) return { ...state, solved: false, finished: true };
	return { roundIndex: next, wrongKey: null, chosenKey: null, solved: false, finished: false };
}

export function pickReset(): PickState {
	return pickInitial();
}

// ── Prototype metadata ──────────────────────────────────────────────────────

export const PROTOTYPE_MECHANICS = [
	{
		key: 'A',
		label: 'Magic mirror',
		tagline:
			'Drag or tap the opposite sticker into the magic mirror; it snaps in with a sparkle and links the pair.',
		tryThis:
			'Drag a sticker into the mirror (or just tap one). Try a wrong sticker first, then the opposite — watch the pair link and sparkle; sort through all 4 demo rounds. Ask: does dragging into the mirror + the transformation make “opposite” feel concrete, and is the target obvious to a 5-year-old?'
	},
	{
		key: 'B',
		label: 'Sticker hunt',
		tagline:
			'Find the opposite sticker hiding among seven stickers in a busy classroom scene and tap it.',
		tryThis:
			'Scan the classroom scene and tap the sticker that is the opposite of the big card (7 stickers; try a wrong one first). Ask: does hunting for the opposite sticker make recognition more playful, or is 7 scattered stickers too busy?'
	},
	{
		key: 'C',
		label: 'Opposite dial',
		tagline:
			'Drag the honey pointer ring around the prompt hub — or tap a sticker — to aim at the opposite and lock the dial.',
		tryThis:
			'Drag the honey ring around the hub to aim the pointer at a sticker; release on a wrong one first, then aim at the opposite and lock it. Tap stickers directly works too. Ask: does aiming the pointer feel more active and clearer than a static row of cards?'
	}
] as const;

export type PrototypeMechanicKey = (typeof PROTOTYPE_MECHANICS)[number]['key'];

export function isPrototypeMechanicKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}
