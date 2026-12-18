<script lang="ts">
	import { onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isLevelOpen } from '#lib/count-fruit.js';
	import { MAX_SHARE_KEEP_LEVEL, SHARE_KEEP_LEVELS } from '#lib/share-keep.js';
	import { loadProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	let cleared = $state(0);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const homeHref = $derived(localizeHref('/', { locale }));
	const levelHref = $derived((level: number) =>
		localizeHref(`/play/share-keep/${level}`, { locale })
	);
	onMount(() => {
		cleared = loadProgress(localStorage)['share-keep'].cleared;
	});
</script>

<svelte:head><title>Lumi — {m.sharekeep_name()}</title></svelte:head>

<a class="btn back-link" href={homeHref}>← Lumi</a>

<div class="card">
	<h2 style="margin: 0; font-size: 2rem;">{m.sharekeep_name()}</h2>
	<div class="sk-hero" aria-hidden="true">
		<BatchSceneArt game="share-keep" scene="two-kids-toy" />
	</div>
	<p class="sk-how">{m.sharekeep_play_help()}</p>
	<p class="sk-pick">{m.chooseLevel()}</p>
	<ol class="level-path">
		{#each SHARE_KEEP_LEVELS as entry (entry.level)}
			{@const open = isLevelOpen(cleared, entry.level)}
			<li>
				<a
					class="level-tile"
					class:locked={!open}
					href={levelHref(entry.level)}
					aria-label={open
						? m.level({ n: entry.level })
						: `${m.level({ n: entry.level })} — ${m.locked()}`}
				>
					{#if entry.level === cleared + 1 && cleared < MAX_SHARE_KEEP_LEVEL}
						<span class="badge-new">{m.newLevel()}</span>
					{/if}
					{#if open}
						<BatchSceneArt game="share-keep" scene="two-kids-toy" />
					{:else}
						<span class="lock" aria-hidden="true">🔒</span>
					{/if}
					<span>{m.level({ n: entry.level })}</span>
				</a>
			</li>
		{/each}
	</ol>
	{#if cleared >= MAX_SHARE_KEEP_LEVEL}
		<p class="finish-banner">{m.finishGame()}</p>
	{/if}
</div>

<style>
	.sk-hero {
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.4rem;
		margin: 0.5rem auto 0.25rem;
		padding: 0.45rem;
		box-sizing: border-box;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sk-hero :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sk-how {
		margin: 0.4rem auto 0.2rem;
		max-width: 28rem;
		text-align: center;
		font-weight: 700;
		font-size: 1.05rem;
		line-height: 1.35;
	}

	.sk-pick {
		margin: 0.2rem 0 0;
		text-align: center;
		color: var(--ink-soft);
	}

	.level-path :global(.batch-scene-art) {
		margin: 0;
	}
</style>
