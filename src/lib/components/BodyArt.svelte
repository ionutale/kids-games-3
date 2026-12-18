<script lang="ts">
	import { artKeyForComponent, stickerForKey } from '#lib/art/stickers.js';
	import StickerImage from './StickerImage.svelte';

	interface Props {
		label?: string;
	}

	let { label = '' }: Props = $props();

	const artKey = $derived(artKeyForComponent('BodyArt', {}) as string);
	const sticker = $derived(stickerForKey(artKey));
</script>

{#if sticker}
	<StickerImage {artKey} {label} />
{:else}
	<svg class="body-art idle-bob" viewBox="0 0 120 180" role="img" aria-hidden="true">
		<rect x="38" y="118" width="14" height="42" rx="7" fill="#7ec8e8" />
		<rect x="68" y="118" width="14" height="42" rx="7" fill="#7ec8e8" />
		<ellipse cx="60" cy="95" rx="28" ry="32" fill="#fffdf7" stroke="#ead9bd" stroke-width="3" />
		<rect x="18" y="72" width="14" height="38" rx="7" fill="#f3e2cf" />
		<rect x="88" y="72" width="14" height="38" rx="7" fill="#f3e2cf" />
		<circle cx="60" cy="42" r="26" fill="#f3e2cf" stroke="#ead9bd" stroke-width="3" />
		<circle cx="50" cy="40" r="3" fill="#4a2c2a" />
		<circle cx="70" cy="40" r="3" fill="#4a2c2a" />
		<ellipse cx="60" cy="48" rx="4" ry="3" fill="#e08a6a" />
		<path
			d="M52,54 Q60,60 68,54"
			stroke="#4a2c2a"
			stroke-width="2.2"
			fill="none"
			stroke-linecap="round"
		/>
		<ellipse cx="22" cy="112" rx="10" ry="8" fill="#f3e2cf" />
		<ellipse cx="98" cy="112" rx="10" ry="8" fill="#f3e2cf" />
		<ellipse cx="45" cy="162" rx="12" ry="8" fill="#c49a6c" />
		<ellipse cx="75" cy="162" rx="12" ry="8" fill="#c49a6c" />
	</svg>
{/if}
