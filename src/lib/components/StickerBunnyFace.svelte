<script lang="ts">
	/** THROWAWAY PROTOTYPE sticker image for the feelings bunny (round 1). */
	import { stickerImagePath, type StickerVariantKey } from '#lib/sticker-style-prototype.js';

	let {
		variant,
		emotion,
		label = '',
		size = '6.5rem'
	}: {
		variant: StickerVariantKey;
		emotion: string;
		label?: string;
		size?: string;
	} = $props();

	let failed = $state(false);
	const src = $derived(stickerImagePath(variant, emotion));

	$effect(() => {
		void src;
		failed = false;
	});
</script>

{#if failed}
	<span
		class="sticker-face-missing"
		style:--sticker-size={size}
		role="img"
		aria-label={label}
	>
		<span>{variant} · {emotion}</span>
		<small>generating…</small>
	</span>
{:else}
	<img
		class="sticker-face"
		{src}
		alt={label}
		style:--sticker-size={size}
		onerror={() => (failed = true)}
	/>
{/if}

<style>
	.sticker-face {
		display: block;
		width: var(--sticker-size);
		height: var(--sticker-size);
		max-width: 100%;
		object-fit: contain;
		margin: 0 auto;
	}
	.sticker-face-missing {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: var(--sticker-size);
		height: var(--sticker-size);
		max-width: 100%;
		margin: 0 auto;
		border: 2px dashed #f0dfc8;
		border-radius: 1rem;
		color: #7a5f56;
		font-size: 0.72rem;
		font-family: system-ui, sans-serif;
		text-align: center;
	}
	.sticker-face-missing small {
		font-size: 0.6rem;
		opacity: 0.75;
	}
</style>
