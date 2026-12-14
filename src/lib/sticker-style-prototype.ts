/**
 * THROWAWAY PROTOTYPE metadata for the sticker style pilot (round 1).
 * Lives only on `prototype/sticker-style/round-1`, never merged to main.
 */

export type StickerVariantKey = 'A' | 'B' | 'C';

export interface StickerVariant {
	key: StickerVariantKey;
	name: string;
	blurb: string;
}

export const STICKER_VARIANTS: readonly StickerVariant[] = [
	{
		key: 'A',
		name: 'Glossy die-cut',
		blurb:
			'Thick white die-cut border, soft drop shadow, saturated candy colors and clay-like 3D gloss.'
	},
	{
		key: 'B',
		name: 'Soft storybook',
		blurb:
			'Warm gouache pastels, paper grain and brush texture, gentle shading, thin cream outline.'
	},
	{
		key: 'C',
		name: 'Bold comic',
		blurb: 'Thick ink outlines, flat vibrant color, halftone dots and chunky friendly shapes.'
	}
];

export function isStickerVariantKey(value: string | null): value is StickerVariantKey {
	return value === 'A' || value === 'B' || value === 'C';
}

/** Reads `?variant=A|B|C` from the current URL. Anything else means "real page". */
export function stickerVariantFromUrl(url: URL): StickerVariantKey | null {
	const value = url.searchParams.get('variant');
	return isStickerVariantKey(value) ? value : null;
}

export function nextStickerVariant(
	current: StickerVariantKey,
	delta: number
): StickerVariantKey {
	const index = STICKER_VARIANTS.findIndex((variant) => variant.key === current);
	const nextIndex =
		(index + delta + STICKER_VARIANTS.length) % STICKER_VARIANTS.length;
	return STICKER_VARIANTS[nextIndex].key;
}

/** Static path of one generated sticker style asset (`slice`, `happy`, `sad`, `angry`). */
export function stickerImagePath(variant: StickerVariantKey, asset: string): string {
	return `/prototype/sticker-style/${variant.toLowerCase()}/${asset}.png`;
}
