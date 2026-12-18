<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE helper — shows the realistic `season.*` scene WebP
	 * when it exists and falls back to the legacy vector SeasonArt while the
	 * generated asset is missing. Never merged as-is.
	 */
	import type { SeasonId } from '#lib/seasons.js';
	import SeasonArt from './SeasonArt.svelte';

	interface Props {
		scene: SeasonId;
		alt?: string;
		class?: string;
	}

	let { scene, alt = '', class: className = '' }: Props = $props();
	let failed = $state(false);
</script>

{#if failed}
	<span class="sticker-photo-fallback {className}" data-fallback="true" data-scene={scene}>
		<SeasonArt {scene} label={alt} />
	</span>
{:else}
	<img
		class="sticker-photo {className}"
		src={`/stickers/seasons/${scene}.webp`}
		{alt}
		data-scene={scene}
		draggable="false"
		onerror={() => (failed = true)}
	/>
{/if}

<style>
	.sticker-photo,
	.sticker-photo-fallback {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.sticker-photo-fallback {
		background: #e8d8bf;
	}

	.sticker-photo-fallback :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
