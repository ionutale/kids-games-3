/**
 * Pure rules for "Feelings faces". The redesigned game is a Face builder:
 * the child makes Bunny feel a named emotion by placing an eye sticker and
 * a mouth sticker from the sticker sheet. Later levels prefer easily confused
 * feelings (sad/tired, angry/surprised) as distractors.
 *
 * The earlier choice rules (`makeEmotionOptions`) stay exported: the iOS
 * content builder still reads them until the batch port.
 */

export type EmotionId = 'happy' | 'sad' | 'angry' | 'scared' | 'surprised' | 'tired';

export interface FeelingsLevelConfig {
	level: number;
	emotions: EmotionId[];
	/** Distractors prefer easily confused emotions. */
	tight: boolean;
}

export const MAX_FEELINGS_LEVEL = 10;
export const FEELINGS_ROUNDS_PER_LEVEL = 3;

const ALL: EmotionId[] = ['happy', 'sad', 'angry', 'scared', 'surprised', 'tired'];

export const FEELINGS_LEVELS: FeelingsLevelConfig[] = [
	{ level: 1, emotions: ['happy', 'sad', 'angry'], tight: false },
	{ level: 2, emotions: ['happy', 'sad', 'surprised'], tight: false },
	{ level: 3, emotions: ['happy', 'sad', 'angry', 'surprised'], tight: false },
	{ level: 4, emotions: ['happy', 'sad', 'angry', 'surprised', 'scared'], tight: false },
	{ level: 5, emotions: ['happy', 'sad', 'angry', 'surprised', 'scared', 'tired'], tight: false },
	{ level: 6, emotions: [...ALL], tight: false },
	{ level: 7, emotions: ['sad', 'tired', 'scared', 'happy'], tight: true },
	{ level: 8, emotions: ['angry', 'surprised', 'scared', 'happy'], tight: true },
	{ level: 9, emotions: [...ALL], tight: true },
	{ level: 10, emotions: [...ALL], tight: true }
];

/** Emotions kids mix up: preferred distractors on tight levels. */
export const CLOSE_FEELINGS: Record<EmotionId, EmotionId[]> = {
	happy: ['surprised'],
	sad: ['tired', 'scared'],
	angry: ['surprised', 'scared'],
	scared: ['surprised', 'sad', 'tired'],
	surprised: ['happy', 'scared'],
	tired: ['sad', 'scared']
};

export function getFeelingsLevel(level: number): FeelingsLevelConfig | undefined {
	return FEELINGS_LEVELS.find((entry) => entry.level === level);
}

function shuffled<T>(items: T[], rand: () => number): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

/** Three different emotions for one level, in play order. */
export function pickEmotions(
	config: FeelingsLevelConfig,
	rand: () => number = Math.random
): EmotionId[] {
	return shuffled(config.emotions, rand).slice(0, FEELINGS_ROUNDS_PER_LEVEL);
}

/** Three faces: the right feeling plus two distractors. */
export function makeEmotionOptions(
	config: FeelingsLevelConfig,
	correct: EmotionId,
	rand: () => number = Math.random
): EmotionId[] {
	const others = config.emotions.filter((emotion) => emotion !== correct);
	if (!config.tight) return shuffled([correct, ...shuffled(others, rand).slice(0, 2)], rand);
	const close = CLOSE_FEELINGS[correct].filter((emotion) => others.includes(emotion));
	const rest = others.filter((emotion) => !close.includes(emotion));
	const distractors = [...shuffled(close, rand), ...shuffled(rest, rand)].slice(0, 2);
	return shuffled([correct, ...distractors], rand);
}

// ── Face builder (the redesigned game) ─────────────────────────────────────

export type BuilderSlot = 'eyes' | 'mouth';
export type BuilderResult = 'incomplete' | 'wrong' | 'correct';

export interface BuilderTray {
	eyes: EmotionId[];
	mouth: EmotionId[];
}

/**
 * Sticker sheet for one Face builder round: three eye stickers and three mouth
 * stickers. Each row holds the target feeling plus two distractors (with the
 * same easily-confused preference as `makeEmotionOptions`), and the rows are
 * shuffled independently so the answer is never just the same column twice.
 */
export function makeBuilderTray(
	config: FeelingsLevelConfig,
	target: EmotionId,
	rand: () => number = Math.random
): BuilderTray {
	const eyes = makeEmotionOptions(config, target, rand);
	let mouth = makeEmotionOptions(config, target, rand);
	if (mouth.every((emotion, index) => emotion === eyes[index])) {
		mouth = [mouth[1], mouth[2], mouth[0]];
	}
	return { eyes, mouth };
}

/** A face is right only when both stickers (eyes and mouth) show the target feeling. */
export function evaluateBuilderFace(
	target: EmotionId,
	eyes: EmotionId | null,
	mouth: EmotionId | null
): BuilderResult {
	if (eyes === null || mouth === null) return 'incomplete';
	return eyes === target && mouth === target ? 'correct' : 'wrong';
}
