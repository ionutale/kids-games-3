<script lang="ts">
	import { onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isLevelOpen } from '#lib/count-fruit.js';
	import { MAX_OPP_LEVEL, OPP_LEVELS } from '#lib/opposites.js';
	import { skyStickerSrc, wayStickerSrc } from '#lib/opposites-stickers.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import { loadProgress } from '#lib/progress.js';
	import StickerFace from '#lib/components/StickerFace.svelte';

	let cleared = $state(0);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const homeHref = $derived(localizeHref('/', { locale }));
	const levelHref = $derived((level: number) =>
		localizeHref(`/play/opposites/${level}`, { locale })
	);

	onMount(() => {
		cleared = loadProgress(localStorage)['opposites'].cleared;
	});
</script>

<svelte:head>
	<title>Lumi — {m.opp_name()}</title>
</svelte:head>

<a class="btn back-link" href={homeHref}>← Lumi</a>

<div class="card">
	<h2 style="margin: 0; font-size: 2rem;">{m.opp_name()}</h2>
	<p style="margin: 0.25rem 0 0; color: var(--ink-soft);">{m.chooseLevel()}</p>

	<ol class="level-path">
		{#each OPP_LEVELS as entry (entry.level)}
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
					{#if entry.level === cleared + 1 && cleared < MAX_OPP_LEVEL}
						<span class="badge-new">{m.newLevel()}</span>
					{/if}
					{#if open}
						{#if entry.rounds[0] === 'size'}
							<img
								class="tile-sticker"
								src={fruitStickerSrc(entry.fruits[0])}
								alt=""
								aria-hidden="true"
								draggable="false"
							/>
						{:else if entry.rounds[0] === 'sky'}
							<img
								class="tile-sticker"
								src={skyStickerSrc('sun')}
								alt=""
								aria-hidden="true"
								draggable="false"
							/>
						{:else if entry.rounds[0] === 'way'}
							<img
								class="tile-sticker"
								src={wayStickerSrc('up')}
								alt=""
								aria-hidden="true"
								draggable="false"
							/>
						{:else}
							<span class="tile-face">
								<StickerFace eyes="happy" mouth="happy" />
							</span>
						{/if}
					{:else}
						<span class="lock" aria-hidden="true">🔒</span>
					{/if}
					<span>{m.level({ n: entry.level })}</span>
				</a>
			</li>
		{/each}
	</ol>

	{#if cleared >= MAX_OPP_LEVEL}
		<p class="finish-banner">{m.finishGame()}</p>
	{/if}
</div>

<style>
	.tile-sticker {
		display: block;
		width: 3.9rem;
		height: 3.9rem;
		object-fit: contain;
	}
	.tile-face {
		display: block;
		width: 3.5rem;
	}
</style>
