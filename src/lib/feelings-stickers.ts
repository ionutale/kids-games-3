import type { BuilderSlot, EmotionId } from './feelings.js';

/**
 * Web-ready sticker assets for "Feelings faces" (locked Realistic 3D film
 * style). Every overlay is cut from an edit of the same blank bunny head and
 * shares the 519x667 pixel grid of `base-head.webp`.
 */
const BASE = '/stickers/feelings';

/** Blank bunny head sticker (aligned 519x667 grid). */
export const FEELINGS_BASE_HEAD = `${BASE}/base-head.webp`;

/** Full-grid eye or mouth overlay, pixel-aligned to `FEELINGS_BASE_HEAD`. */
export function facePartSrc(slot: BuilderSlot, emotion: EmotionId): string {
	return `${BASE}/face-${slot}-${emotion}.webp`;
}

/** White-bordered capsule sticker thumbnail for the sticker sheet tray. */
export function stickerThumbSrc(slot: BuilderSlot, emotion: EmotionId): string {
	return `${BASE}/sticker-${slot}-${emotion}.webp`;
}
