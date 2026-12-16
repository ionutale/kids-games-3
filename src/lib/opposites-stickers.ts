import type { OppCard, SkyId, WayId } from './opposites.js';

/**
 * Web-ready realistic die-cut stickers for the Opposites sky and way art keys
 * (locked Realistic 3D film style). Masters and sources live in
 * `art/stickers/opposites/`. `opposite.size.*` reuse the shared fruit stickers
 * scaled in CSS and `face.*` use the bunny-face parts.
 */
const BASE = '/stickers/opposites';

/** Transparent sticker image for one `opposite.sky.<sky>` art key. */
export function skyStickerSrc(sky: SkyId): string {
	return `${BASE}/sky-${sky}.webp`;
}

/** Transparent sticker image for one `opposite.way.<way>` art key. */
export function wayStickerSrc(way: WayId): string {
	return `${BASE}/way-${way}.webp`;
}

/** Sticker image for a sky or way card; feelings and sizes use other stickers. */
export function oppositeStickerSrc(card: OppCard): string | null {
	if (card.kind === 'sky') return skyStickerSrc(card.sky);
	if (card.kind === 'way') return wayStickerSrc(card.way);
	return null;
}
