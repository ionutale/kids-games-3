import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	OPP_ROUNDS,
	SEAT_BASES,
	SEAT_RADIUS,
	SPIN_RETURN_MS,
	answerCard,
	cardKey,
	cardLabelKey,
	getOppLevel,
	makeRounds,
	nearestSeatIndex,
	norm180,
	pickCard,
	pickInitial,
	pickNext,
	pickReset,
	seatPosition,
	seatSnapAngle,
	type OppCard
} from './opposites';
import { oppositeStickerSrc, skyStickerSrc, wayStickerSrc } from './opposites-stickers';
import { fruitStickerSrc } from './fruit-stickers';
import { FEELINGS_BASE_HEAD, facePartSrc } from './feelings-stickers';

/** Deterministic PRNG for deal tests (mulberry32). */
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

function sameThing(prompt: OppCard, answer: OppCard): boolean {
	if (prompt.kind === 'feeling' && answer.kind === 'feeling') {
		return (
			(prompt.emotion === 'happy' && answer.emotion === 'sad') ||
			(prompt.emotion === 'sad' && answer.emotion === 'happy')
		);
	}
	if (prompt.kind === 'size' && answer.kind === 'size') {
		return (
			prompt.fruit === answer.fruit &&
			((prompt.scale === 'big' && answer.scale === 'small') ||
				(prompt.scale === 'small' && answer.scale === 'big'))
		);
	}
	if (prompt.kind === 'sky' && answer.kind === 'sky') {
		return (
			(prompt.sky === 'sun' && answer.sky === 'moon') ||
			(prompt.sky === 'moon' && answer.sky === 'sun')
		);
	}
	if (prompt.kind === 'way' && answer.kind === 'way') {
		return (
			(prompt.way === 'up' && answer.way === 'down') ||
			(prompt.way === 'down' && answer.way === 'up')
		);
	}
	return false;
}

describe('opposites levels', () => {
	test('ten levels of three rounds', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getOppLevel(level)!;
			expect(config.rounds).toHaveLength(OPP_ROUNDS);
		}
		expect(getOppLevel(1)!.rounds[0]).toBe('feeling');
		expect(getOppLevel(6)!.tight).toBe(true);
		expect(getOppLevel(11)).toBeUndefined();
	});
});

describe('makeRounds', () => {
	test('the answer is the opposite and sits among the choices', () => {
		for (let level = 1; level <= 10; level++) {
			const config = getOppLevel(level)!;
			const rounds = makeRounds(config, () => 0.35);
			expect(rounds).toHaveLength(OPP_ROUNDS);
			for (const round of rounds) {
				expect(round.options).toHaveLength(3);
				const answer = round.options.find((card) => card.id === round.answerId);
				expect(answer).toBeDefined();
				expect(sameThing(round.prompt, answer!)).toBe(true);
				expect(round.options.some((card) => card.id === round.prompt.id)).toBe(false);
			}
		}
	});
});

describe('turntable carousel geometry', () => {
	test('three seats sit on a circle around the hub', () => {
		expect(SEAT_BASES).toHaveLength(3);
		expect(norm180(0)).toBe(0);
		expect(norm180(300)).toBe(-60);
		expect(norm180(370)).toBe(10);
		expect(norm180(-190)).toBe(170);
		expect(norm180(540)).toBe(-180);

		const expected = [
			{ x: 50 + 35 * Math.sin(Math.PI / 3), y: 32.5 },
			{ x: 50, y: 85 },
			{ x: 50 - 35 * Math.sin(Math.PI / 3), y: 32.5 }
		];
		for (let index = 0; index < 3; index++) {
			const pos = seatPosition(index);
			expect(pos.x).toBeCloseTo(expected[index].x, 6);
			expect(pos.y).toBeCloseTo(expected[index].y, 6);
			expect(Math.hypot(pos.x - 50, pos.y - 50)).toBeCloseTo(SEAT_RADIUS, 6);
		}
	});

	test('snapping a seat brings it under the arrow with the smallest turn', () => {
		expect(seatSnapAngle(0, 0)).toBe(-60);
		expect(seatSnapAngle(1, 0)).toBe(180);
		expect(seatSnapAngle(2, 0)).toBe(60);
		for (let index = 0; index < SEAT_BASES.length; index++) {
			for (const from of [-350, -170, -45, 0, 25, 175, 359]) {
				const snap = seatSnapAngle(index, from);
				expect(Math.abs(norm180(SEAT_BASES[index] + snap))).toBeCloseTo(0, 9);
				expect(nearestSeatIndex(snap)).toBe(index);
				expect(Math.abs(snap - from)).toBeLessThanOrEqual(180);
			}
		}
		expect(nearestSeatIndex(-30)).toBe(0);
		expect(nearestSeatIndex(30)).toBe(2);
		expect(nearestSeatIndex(150)).toBe(1);
		expect(nearestSeatIndex(-150)).toBe(1);
		expect(SPIN_RETURN_MS).toBeGreaterThan(0);
	});
});

describe('turntable carousel pick state', () => {
	const config = getOppLevel(4)!;

	test('card keys and label keys cover every kind', () => {
		expect(cardKey({ id: 'a', kind: 'feeling', emotion: 'happy' })).toBe('feeling:happy');
		expect(cardKey({ id: 'b', kind: 'size', fruit: 'apple', scale: 'big' })).toBe('size:apple:big');
		expect(cardKey({ id: 'c', kind: 'sky', sky: 'sun' })).toBe('sky:sun');
		expect(cardKey({ id: 'd', kind: 'way', way: 'down' })).toBe('way:down');
		expect(cardLabelKey({ id: 'a', kind: 'feeling', emotion: 'sad' })).toBe('emotion_sad');
		expect(cardLabelKey({ id: 'b', kind: 'size', fruit: 'pear', scale: 'mid' })).toBe('opp_mid');
		expect(cardLabelKey({ id: 'c', kind: 'sky', sky: 'moon' })).toBe('opp_moon');
		expect(cardLabelKey({ id: 'd', kind: 'way', way: 'side' })).toBe('opp_side');
	});

	test('a wrong seat marks the pick and the opposite solves the pair', () => {
		const rounds = makeRounds(config, seeded(7));
		const round = rounds[0];
		const answer = answerCard(round)!;
		expect(answer.id).toBe(round.answerId);
		expect(answerCard({ ...round, answerId: 'nope' })).toBeNull();
		const wrong = round.options.find((card) => card.id !== round.answerId)!;

		let state = pickInitial();
		expect(state).toEqual({
			roundIndex: 0,
			wrongKey: null,
			chosenKey: null,
			solved: false,
			finished: false
		});

		state = pickCard(state, round, wrong);
		expect(state.solved).toBe(false);
		expect(state.wrongKey).toBe(cardKey(wrong));
		expect(state.chosenKey).toBeNull();

		// Another wrong pick moves the mark.
		const otherWrong = round.options.find(
			(card) => card.id !== round.answerId && card.id !== wrong.id
		)!;
		state = pickCard(state, round, otherWrong);
		expect(state.wrongKey).toBe(cardKey(otherWrong));

		state = pickCard(state, round, answer);
		expect(state).toMatchObject({
			wrongKey: null,
			chosenKey: cardKey(answer),
			solved: true,
			roundIndex: 0
		});

		// Picks are ignored once the pair is solved.
		expect(pickCard(state, round, wrong)).toBe(state);
		expect(pickCard(pickInitial(), undefined, answer)).toEqual(pickInitial());
	});

	test('next pair advances and the last pair finishes the level', () => {
		const rounds = makeRounds(config, seeded(13));
		expect(rounds).toHaveLength(OPP_ROUNDS);
		let state = pickInitial();

		// Next is ignored until the pair is solved.
		expect(pickNext(state, rounds.length)).toBe(state);

		for (let index = 0; index < rounds.length; index++) {
			const round = rounds[index];
			const answer = answerCard(round)!;
			state = pickCard(state, round, answer);
			expect(state.solved).toBe(true);
			expect(state.roundIndex).toBe(index);
			const next = pickNext(state, rounds.length);
			if (index + 1 < rounds.length) {
				expect(next).toEqual({
					roundIndex: index + 1,
					wrongKey: null,
					chosenKey: null,
					solved: false,
					finished: false
				});
			} else {
				expect(next.finished).toBe(true);
				expect(next.solved).toBe(false);
				expect(pickNext(next, rounds.length)).toBe(next);
			}
			state = next;
		}
		expect(state.finished).toBe(true);
		expect(pickReset()).toEqual(pickInitial());
	});
});

describe('opposites sticker assets', () => {
	test('sky and way cards resolve to realistic sticker files', () => {
		const root = process.cwd();
		const skies = ['sun', 'moon', 'cloud', 'star', 'rainbow'] as const;
		const ways = ['up', 'down', 'side', 'left'] as const;
		for (const sky of skies) {
			expect(skyStickerSrc(sky)).toBe(`/stickers/opposites/sky-${sky}.webp`);
			expect(oppositeStickerSrc({ id: sky, kind: 'sky', sky })).toBe(skyStickerSrc(sky));
			expect(existsSync(`${root}/static${skyStickerSrc(sky)}`), sky).toBe(true);
		}
		for (const way of ways) {
			expect(wayStickerSrc(way)).toBe(`/stickers/opposites/way-${way}.webp`);
			expect(oppositeStickerSrc({ id: way, kind: 'way', way })).toBe(wayStickerSrc(way));
			expect(existsSync(`${root}/static${wayStickerSrc(way)}`), way).toBe(true);
		}
		expect(oppositeStickerSrc({ id: 'f', kind: 'feeling', emotion: 'happy' })).toBeNull();
		expect(oppositeStickerSrc({ id: 's', kind: 'size', fruit: 'apple', scale: 'big' })).toBeNull();
	});

	test('feelings and sizes reuse the shared bunny-face and fruit stickers', () => {
		const root = process.cwd();
		expect(existsSync(`${root}/static${FEELINGS_BASE_HEAD}`)).toBe(true);
		expect(existsSync(`${root}/static${facePartSrc('eyes', 'happy')}`)).toBe(true);
		expect(existsSync(`${root}/static${facePartSrc('mouth', 'happy')}`)).toBe(true);
		for (const fruit of ['apple', 'pear', 'orange', 'banana', 'grapes', 'strawberry'] as const) {
			expect(existsSync(`${root}/static${fruitStickerSrc(fruit)}`), fruit).toBe(true);
		}
	});
});
