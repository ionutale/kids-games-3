/**
 * THROWAWAY PROTOTYPE — Open or closed redesign, round 2 (porch door
 * interaction + sticker/UI iterations).
 *
 * Round 1 picked A Cozy porch doors. Round 2 iterates three concrete takes on
 * that same porch-door mechanic over the same four demo boards, which mirror
 * the level ladder (levels 1, 4, 7 and 10) and are validated at module load
 * against OPEN_CLOSED_LEVELS + pickRounds + SUBJECT_ANSWER:
 *   A Golden-hour hinge doors  (gh-) — warm golden-hour porch, tap + hover-peek hinged doors.
 *   B Twilight lantern drag    (tl-) — blue-hour porch, drag the window picture to a lantern door or tap.
 *   C Sunrise knob-pull porch  (sk-) — fresh sunrise porch, pull a brass knob to unlatch a door or tap.
 * Reuses only the shared OpenClosedArt, BunnyFace (face.happy), FruitArt
 * (apple + watermelon win frame) and Confetti. No new art keys, stickers or
 * messages. Never merged.
 */
import {
	MAX_OPEN_CLOSED_LEVEL,
	OPEN_CLOSED_LEVELS,
	OPEN_CLOSED_ROUNDS,
	SUBJECT_ANSWER,
	getOpenClosedLevel,
	pickRounds,
	type OpenClosedId,
	type OpenClosedLevelConfig,
	type OpenClosedRound,
	type OpenClosedSubject
} from './open-closed.js';

export type PrototypeMechanicKey = 'A' | 'B' | 'C';

export interface PrototypeMechanic {
	key: PrototypeMechanicKey;
	prefix: 'gh' | 'tl' | 'sk';
	mechanicId: string;
	label: string;
	tagline: string;
	subtitle: string;
	helperIdle: string;
	helperWrong: string;
}

export const PROTOTYPE_MECHANICS: PrototypeMechanic[] = [
	{
		key: 'A',
		prefix: 'gh',
		mechanicId: 'golden-hour-hinge',
		label: 'Golden-hour hinge doors',
		tagline: 'Tap the oversized porch doors — hover peeks, honey swings open',
		subtitle:
			'Golden hour on the porch: a scalloped striped awning, shingled roof, round curtained window, flower box and Bunny by the picket fence. Tap the big hinged door that names the picture — hover to peek inside.',
		helperIdle: 'Tap the big door that names the picture.',
		helperWrong: 'Not that door — peek at the picture and try again!'
	},
	{
		key: 'B',
		prefix: 'tl',
		mechanicId: 'twilight-lantern-drag',
		label: 'Twilight lantern drag',
		tagline: 'Drag the window picture onto a lantern-lit door — or tap a door',
		subtitle:
			'Blue-hour twilight with a crescent moon, twinkling stars, sagging string lights, fireflies and glowing lanterns. Drag the picture card from the window onto the Open or Closed door — or simply tap a door.',
		helperIdle: 'Drag the picture onto a door — or tap a door.',
		helperWrong: 'Not that door — look at the picture and try again!'
	},
	{
		key: 'C',
		prefix: 'sk',
		mechanicId: 'sunrise-knob-pull',
		label: 'Sunrise knob-pull porch',
		tagline: 'Pull a brass knob to unlatch a porch door — or just tap it',
		subtitle:
			'Fresh sunrise with bunting flags, flapping birds, dewy hills and a flower-lined porch. Pull the chunky brass knob down to unlatch the Open or Closed door — or just tap the door.',
		helperIdle: 'Pull a brass knob — or tap the door.',
		helperWrong: 'Not that door — check the picture and try again!'
	}
];

export const PROTOTYPE_KEYS: PrototypeMechanicKey[] = PROTOTYPE_MECHANICS.map((item) => item.key);

export const DEMO_SUBJECTS: OpenClosedSubject[] = [
	'door-open',
	'door-closed',
	'box-open',
	'box-closed',
	'book-open',
	'book-closed'
];

export const WIN_FRUITS = ['apple', 'watermelon'] as const;

export const MIRROR_LEVELS = [1, 4, 7, 10] as const;

export const TOTAL_HONEY_PIPS = OPEN_CLOSED_ROUNDS;

/** Pointer must travel this far before a drag / knob pull leaves the tap zone. */
export const DRAG_THRESHOLD_PX = 10;
/** Vertical knob travel (px) that unlatches a C sunrise door. */
export const KNOB_PULL_PX = 40;
/** Pointer travel (px) that cancels a half pull instead of counting as a tap. */
export const KNOB_CANCEL_PX = 6;

export interface OpenClosedDemoBoard {
	id: number;
	level: number;
	seed: number;
	pick: number;
	subject: OpenClosedSubject;
	answer: OpenClosedId;
	options: OpenClosedId[];
	label: string;
}

interface DemoSpec {
	id: number;
	level: number;
	seed: number;
	pick: number;
}

/** One dealt round per mirror level (1, 4, 7, 10); picks cover both answers/orders. */
const DEMO_SPECS: DemoSpec[] = [
	{ id: 1, level: 1, seed: 1, pick: 0 },
	{ id: 2, level: 4, seed: 7, pick: 0 },
	{ id: 3, level: 7, seed: 6, pick: 0 },
	{ id: 4, level: 10, seed: 1, pick: 1 }
];

export const TOTAL_DEMO_BOARDS = DEMO_SPECS.length;

/** Small deterministic PRNG so the demo boards are reproducible against pickRounds. */
function seeded(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function buildBoard(spec: DemoSpec): OpenClosedDemoBoard {
	const config: OpenClosedLevelConfig | undefined = getOpenClosedLevel(spec.level);
	if (!config) throw new Error(`Missing OPEN_CLOSED_LEVELS entry for level ${spec.level}`);
	if (spec.pick < 0 || spec.pick >= OPEN_CLOSED_ROUNDS) {
		throw new Error(
			`Demo board ${spec.id}: pick ${spec.pick} is outside 0..${OPEN_CLOSED_ROUNDS - 1}`
		);
	}
	const dealt: OpenClosedRound[] = pickRounds(config, seeded(spec.seed));
	if (dealt.length !== OPEN_CLOSED_ROUNDS) {
		throw new Error(`Demo board ${spec.id}: pickRounds dealt ${dealt.length} rounds`);
	}
	const round = dealt[spec.pick];
	if (!round) throw new Error(`Demo board ${spec.id}: no dealt round at pick ${spec.pick}`);
	return {
		id: spec.id,
		level: config.level,
		seed: spec.seed,
		pick: spec.pick,
		subject: round.subject,
		answer: round.answer,
		options: [...round.options],
		label: `Level ${config.level} · ${round.subject} → ${round.answer} · options ${round.options.join(', ')}`
	};
}

/** Throws if any demo board disagrees with the real level ladder, deal or answer map. */
export function validateDemoBoards(boards: OpenClosedDemoBoard[]): OpenClosedDemoBoard[] {
	if (boards.length !== TOTAL_DEMO_BOARDS) {
		throw new Error(`Expected ${TOTAL_DEMO_BOARDS} demo boards, got ${boards.length}`);
	}
	if (MAX_OPEN_CLOSED_LEVEL !== 10) {
		throw new Error(`MAX_OPEN_CLOSED_LEVEL changed to ${MAX_OPEN_CLOSED_LEVEL}`);
	}
	if (OPEN_CLOSED_LEVELS.length !== 10) {
		throw new Error(`OPEN_CLOSED_LEVELS has ${OPEN_CLOSED_LEVELS.length} levels`);
	}
	if (boards.map((b) => b.level).join() !== MIRROR_LEVELS.join()) {
		throw new Error(
			`Demo levels ${boards.map((b) => b.level).join()} do not mirror ${MIRROR_LEVELS.join()}`
		);
	}
	if (boards.map((b) => b.id).join() !== '1,2,3,4') {
		throw new Error('Demo board ids must be 1,2,3,4');
	}
	for (const b of boards) {
		const config = getOpenClosedLevel(b.level);
		if (!config) throw new Error(`Board ${b.id}: unknown level ${b.level}`);
		if (!config.subjects.includes(b.subject)) {
			throw new Error(`Board ${b.id}: ${b.subject} is not dealt at level ${b.level}`);
		}
		if (SUBJECT_ANSWER[b.subject] !== b.answer) {
			throw new Error(`Board ${b.id}: answer ${b.answer} disagrees with SUBJECT_ANSWER`);
		}
		if (!b.subject.endsWith(`-${b.answer}`)) {
			throw new Error(`Board ${b.id}: subject ${b.subject} does not name ${b.answer}`);
		}
		const sorted = [...b.options].sort().join();
		if (sorted !== 'closed,open' || b.options.length !== 2) {
			throw new Error(`Board ${b.id}: options must deal open + closed, got ${b.options.join()}`);
		}
		if (!b.options.includes(b.answer)) {
			throw new Error(`Board ${b.id}: answer ${b.answer} missing from options`);
		}
		const round = pickRounds(config, seeded(b.seed))[b.pick];
		if (
			!round ||
			round.subject !== b.subject ||
			round.answer !== b.answer ||
			round.options.join() !== b.options.join()
		) {
			throw new Error(`Board ${b.id}: stored round does not match seeded pickRounds deal`);
		}
	}
	const answers = new Set(boards.map((b) => b.answer));
	if (!answers.has('open') || !answers.has('closed')) {
		throw new Error('Demo boards must cover both open and closed answers');
	}
	const orders = new Set(boards.map((b) => b.options.join()));
	if (!orders.has('open,closed') || !orders.has('closed,open')) {
		throw new Error('Demo boards must cover both option orders');
	}
	const kinds = new Set(boards.map((b) => b.subject.split('-')[0]));
	if (!kinds.has('door') || !kinds.has('box') || !kinds.has('book')) {
		throw new Error('Demo boards must cover door, box and book');
	}
	if (new Set(boards.map((b) => b.subject)).size !== boards.length) {
		throw new Error('Demo boards must use distinct subjects');
	}
	return boards;
}

export const DEMO_BOARDS: OpenClosedDemoBoard[] = validateDemoBoards(DEMO_SPECS.map(buildBoard));

export function isPrototypeKey(value: string | null): value is PrototypeMechanicKey {
	return value === 'A' || value === 'B' || value === 'C';
}

export function mechanicConfig(key: PrototypeMechanicKey): PrototypeMechanic {
	return PROTOTYPE_MECHANICS.find((item) => item.key === key) ?? PROTOTYPE_MECHANICS[0];
}
