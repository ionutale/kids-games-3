<script lang="ts">
	/**
	 * Renders a generated sticker WebP inside an `<svg><image>` wrapper.
	 *
	 * Keeping the `<svg>` root means all existing layout/animation CSS
	 * selectors in `src/app.css` and the route styles continue to apply when a
	 * component swaps its legacy SVG body for a sticker. The resolver throws
	 * for missing/unexpected keys; callers only render this when a sticker
	 * exists.
	 */
	import { requireSticker } from '#lib/art/stickers.js';

	interface Props {
		artKey: string;
		label?: string;
		/** CSS class(es) applied to the root svg (idle motion etc.). */
		class?: string;
		/** Stagger index for the idle motion phase. */
		i?: number;
	}

	let { artKey, label = '', class: className = '', i = 0 }: Props = $props();

	const sticker = $derived(requireSticker(artKey));
</script>

<svg
	viewBox={`0 0 ${sticker.width} ${sticker.height}`}
	role="img"
	aria-label={label}
	class={className}
	style={`--mn-d:${(((i % 6) + 6) % 6) * 140}ms`}
	focusable="false"
>
	<image
		href={sticker.src}
		x="0"
		y="0"
		width={sticker.width}
		height={sticker.height}
		preserveAspectRatio="xMidYMid meet"
	/>
</svg>
