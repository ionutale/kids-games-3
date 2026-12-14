<script lang="ts">
	/** THROWAWAY PROTOTYPE switcher (round 1). Hidden in production builds. */
	import { dev } from '$app/env';
	import { onMount } from 'svelte';
	import {
		STICKER_VARIANTS,
		nextStickerVariant,
		type StickerVariantKey
	} from '#lib/sticker-style-prototype.js';

	let { current }: { current: StickerVariantKey } = $props();

	const meta = $derived(
		STICKER_VARIANTS.find((variant) => variant.key === current) ?? STICKER_VARIANTS[0]
	);

	function go(key: StickerVariantKey): void {
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(null, '', url);
		window.dispatchEvent(new CustomEvent('sticker-variant', { detail: key }));
	}

	function step(delta: number): void {
		go(nextStickerVariant(current, delta));
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.isContentEditable)
		) {
			return;
		}
		event.preventDefault();
		step(event.key === 'ArrowRight' ? 1 : -1);
	}

	onMount(() => {
		window.addEventListener('keydown', onKeydown);
		return () => window.removeEventListener('keydown', onKeydown);
	});
</script>

{#if dev}
	<div
		class="sticker-proto-bar"
		role="group"
		aria-label="Sticker style prototype variants"
		data-testid="sticker-proto-bar"
	>
		<button
			class="sticker-proto-arrow"
			type="button"
			aria-label="Previous sticker style"
			onclick={() => step(-1)}
		>
			←
		</button>
		<span class="sticker-proto-label">
			<span class="sticker-proto-key">{current}</span>
			<span class="sticker-proto-name">{meta.name}</span>
		</span>
		<button
			class="sticker-proto-arrow"
			type="button"
			aria-label="Next sticker style"
			onclick={() => step(1)}
		>
			→
		</button>
	</div>
{/if}

<style>
	.sticker-proto-bar {
		position: fixed;
		left: 50%;
		bottom: max(0.9rem, env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 9999;
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.35rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
		font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
		font-size: 0.86rem;
		line-height: 1;
		white-space: nowrap;
	}
	.sticker-proto-arrow {
		width: 2.4rem;
		height: 2.4rem;
		border: 0;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.14);
		color: inherit;
		font: inherit;
		font-size: 1.15rem;
		cursor: pointer;
	}
	.sticker-proto-arrow:hover {
		background: rgba(255, 255, 255, 0.26);
	}
	.sticker-proto-label {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		padding: 0 0.35rem;
	}
	.sticker-proto-key {
		display: inline-grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 999px;
		background: #ffd66e;
		color: #4a342e;
		font-weight: 800;
	}
	.sticker-proto-name {
		font-weight: 600;
	}
</style>
