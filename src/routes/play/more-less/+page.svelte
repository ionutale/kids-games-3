<script lang="ts">
	import { onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isLevelOpen } from '#lib/count-fruit.js';
	import { MAX_MORE_LEVEL, MORE_LEVELS } from '#lib/more-less.js';
	import { loadProgress } from '#lib/progress.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';

	let cleared = $state(0);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const homeHref = $derived(localizeHref('/', { locale }));
	const levelHref = $derived((level: number) =>
		localizeHref(`/play/more-less/${level}`, { locale })
	);

	onMount(() => {
		cleared = loadProgress(localStorage)['more-less'].cleared;
	});
</script>

<svelte:head>
	<title>Lumi — {m.more_name()}</title>
</svelte:head>

<a class="btn back-link" href={homeHref}>← Lumi</a>

<div class="card">
	<h2 style="margin: 0; font-size: 2rem;">{m.more_name()}</h2>
	<p style="margin: 0.25rem 0 0; color: var(--ink-soft);">{m.chooseLevel()}</p>

	<ol class="level-path">
		{#each MORE_LEVELS as entry (entry.level)}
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
					{#if entry.level === cleared + 1 && cleared < MAX_MORE_LEVEL}
						<span class="badge-new">{m.newLevel()}</span>
					{/if}
					{#if open}
						<img
							class="tile-fruit"
							src={fruitStickerSrc(entry.fruit)}
							alt=""
							aria-hidden="true"
							draggable="false"
						/>
					{:else}
						<span class="lock" aria-hidden="true">🔒</span>
					{/if}
					<span>{m.level({ n: entry.level })}</span>
				</a>
			</li>
		{/each}
	</ol>

	{#if cleared >= MAX_MORE_LEVEL}
		<p class="finish-banner">{m.finishGame()}</p>
	{/if}
</div>

<style>
	.tile-fruit {
		display: block;
		width: 3.9rem;
		height: 3.9rem;
		object-fit: contain;
	}
</style>
