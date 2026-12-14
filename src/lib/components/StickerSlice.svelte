<script lang="ts">
	/** THROWAWAY PROTOTYPE representative sticker slice (round 1). */
	import {
		STICKER_VARIANTS,
		stickerImagePath,
		type StickerVariantKey
	} from '#lib/sticker-style-prototype.js';
	import StickerBunnyFace from './StickerBunnyFace.svelte';

	let { variant }: { variant: StickerVariantKey } = $props();

	const meta = $derived(
		STICKER_VARIANTS.find((entry) => entry.key === variant) ?? STICKER_VARIANTS[0]
	);
	const emotions = ['happy', 'sad', 'angry'] as const;
	let sliceFailed = $state(false);
	const sliceSrc = $derived(stickerImagePath(variant, 'slice'));

	$effect(() => {
		void sliceSrc;
		sliceFailed = false;
	});
</script>

<section class="sticker-slice" aria-label="Sticker style {variant}: {meta.name}">
	<div class="sticker-slice-head">
		<div>
			<p class="sticker-slice-kicker">Sticker style pilot · variant {variant} of 3</p>
			<h2>{meta.name}</h2>
			<p class="sticker-slice-blurb">{meta.blurb}</p>
		</div>
		<p class="sticker-slice-note">
			Representative slice + the real <strong>feelings</strong> level 1 below. Flip with ← → or the
			bottom bar.
		</p>
	</div>

	<div class="sticker-slice-sheet">
		{#if sliceFailed}
			<div class="sticker-slice-missing">
				<span>Sticker sheet {variant} — generating…</span>
				<small>Apple · washing hands · jigsaw sun · shape · bunny face</small>
			</div>
		{:else}
			<img
				src={sliceSrc}
				alt="Representative sticker slice: apple, washing hands, jigsaw sun, shape and bunny face"
				onerror={() => (sliceFailed = true)}
			/>
		{/if}
	</div>

	<div class="sticker-slice-faces">
		{#each emotions as emotion (emotion)}
			<figure>
				<StickerBunnyFace {variant} {emotion} label={emotion} size="5rem" />
				<figcaption>{emotion}</figcaption>
			</figure>
		{/each}
	</div>
</section>

<style>
	.sticker-slice {
		margin: 0.5rem 0 1.1rem;
		padding: 1rem 1.1rem 0.9rem;
		border: 2px dashed var(--line);
		border-radius: var(--radius);
		background: rgba(255, 253, 247, 0.82);
	}
	.sticker-slice-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		margin-bottom: 0.7rem;
	}
	.sticker-slice-kicker {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.sticker-slice h2 {
		margin: 0.1rem 0 0.15rem;
		font-size: 1.45rem;
		line-height: 1.15;
	}
	.sticker-slice-blurb {
		margin: 0;
		max-width: 36rem;
		font-size: 0.92rem;
		color: var(--ink-soft);
	}
	.sticker-slice-note {
		margin: 0;
		max-width: 20rem;
		font-size: 0.78rem;
		color: var(--ink-soft);
		text-align: right;
	}
	.sticker-slice-sheet {
		overflow: hidden;
		border-radius: 1.1rem;
		background: #fff7ec;
		border: 1px solid var(--line);
	}
	.sticker-slice-sheet img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 3 / 2;
		object-fit: cover;
	}
	.sticker-slice-missing {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		aspect-ratio: 3 / 2;
		color: var(--ink-soft);
		font-size: 0.95rem;
		background: repeating-linear-gradient(
			-45deg,
			#fffdf7,
			#fffdf7 12px,
			#fff7ec 12px,
			#fff7ec 24px
		);
	}
	.sticker-slice-missing small {
		font-size: 0.75rem;
		opacity: 0.8;
	}
	.sticker-slice-faces {
		display: flex;
		justify-content: center;
		gap: 1.2rem;
		margin-top: 0.75rem;
		flex-wrap: wrap;
	}
	.sticker-slice-faces figure {
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
	}
	.sticker-slice-faces figcaption {
		font-size: 0.75rem;
		color: var(--ink-soft);
		text-transform: capitalize;
	}
	@media (max-width: 640px) {
		.sticker-slice-note {
			text-align: left;
		}
	}
</style>
