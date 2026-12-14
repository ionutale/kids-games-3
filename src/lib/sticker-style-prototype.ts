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
		name: 'Realistic 3D film',
		blurb:
			'Studio 3D bunny with soft real fur, realistic materials and cinematic light; white die-cut sticker border.'
	},
	{
		key: 'B',
		name: 'Natural-history painted',
		blurb:
			'Realistic hand-painted nature-encyclopedia illustration: fine brush texture, natural colors, soft daylight; thin white die-cut border.'
	},
	{
		key: 'C',
		name: 'Photoreal cut-out',
		blurb:
			'Photo-real objects and a real-fur 3D bunny cut out as a die-cut sticker with a white border.'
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
