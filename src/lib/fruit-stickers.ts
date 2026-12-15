import type { FruitId } from './count-fruit.js';

/**
 * Web-ready realistic die-cut fruit stickers for the shared `fruit.*` art
 * keys (locked Realistic 3D film style). Masters and sources live in
 * `art/stickers/fruits/`.
 */
const BASE = '/stickers/fruits';

/** Transparent sticker image for one `fruit.<fruit>` art key. */
export function fruitStickerSrc(fruit: FruitId): string {
	return `${BASE}/${fruit}.webp`;
}
