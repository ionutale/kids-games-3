<script lang="ts">
	import { onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isLevelOpen } from '#lib/count-fruit.js';
	import { MAX_NUM_BEFORE_AFTER_LEVEL, NUM_BEFORE_AFTER_LEVELS } from '#lib/num-before-after.js';
	import { loadProgress } from '#lib/progress.js';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const LEVEL_FRUITS = [
		'apple',
		'banana',
		'cherry',
		'grapes',
		'lemon',
		'orange',
		'peach',
		'pear',
		'strawberry',
		'watermelon'
	] as const;

	let cleared = $state(0);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const homeHref = $derived(localizeHref('/', { locale }));
	const levelHref = $derived((level: number) =>
		localizeHref(`/play/num-before-after/${level}`, { locale })
	);

	onMount(() => {
		cleared = loadProgress(localStorage)['num-before-after'].cleared;
	});
</script>

<svelte:head>
	<title>Lumi — {m.numba_name()}</title>
</svelte:head>

<a class="btn back-link" href={homeHref}>← Lumi</a>

<div class="card">
	<h2 style="margin: 0; font-size: 2rem;">{m.numba_name()}</h2>
	<p style="margin: 0.25rem 0 0; color: var(--ink-soft);">{m.chooseLevel()}</p>

	<ol class="level-path">
		{#each NUM_BEFORE_AFTER_LEVELS as entry, i (entry.level)}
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
					{#if entry.level === cleared + 1 && cleared < MAX_NUM_BEFORE_AFTER_LEVEL}
						<span class="badge-new">{m.newLevel()}</span>
					{/if}
					{#if open}
						<FruitArt fruit={LEVEL_FRUITS[i]} {i} />
					{:else}
						<span class="lock" aria-hidden="true">🔒</span>
					{/if}
					<span>{m.level({ n: entry.level })}</span>
				</a>
			</li>
		{/each}
	</ol>

	{#if cleared >= MAX_NUM_BEFORE_AFTER_LEVEL}
		<p class="finish-banner">{m.finishGame()}</p>
	{/if}
</div>
