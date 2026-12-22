<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — homepage UI round 2.
	 * Round 2 of "Five rooms": three refinements switchable via ?variant=A|B|C
	 * on the real `/` route: A Sunny playhouse, B One-tap room tabs,
	 * C Storybook house.
	 * The floating switcher and its arrow keys are DEV-only.
	 */
	import { onMount } from 'svelte';
	import { getLocale, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { loadProgress } from '#lib/progress.js';
	import HomeVariantA from '#lib/home-prototype/HomeVariantA.svelte';
	import HomeVariantB from '#lib/home-prototype/HomeVariantB.svelte';
	import HomeVariantC from '#lib/home-prototype/HomeVariantC.svelte';
	import HomeSwitcher from '#lib/home-prototype/HomeSwitcher.svelte';
	import { GAMES } from '#lib/home-prototype/games';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const VARIANT_ITEMS = [
		{ key: 'A', label: 'Sunny playhouse' },
		{ key: 'B', label: 'One-tap room tabs' },
		{ key: 'C', label: 'Storybook house' }
	] as const;
	type VariantKey = (typeof VARIANT_ITEMS)[number]['key'];

	let variant = $state<VariantKey>('A');
	let cleared = $state<Record<string, number>>({});

	const locale = $derived(getLocale() as (typeof locales)[number]);

	function isVariantKey(value: string | null): value is VariantKey {
		return value === 'A' || value === 'B' || value === 'C';
	}

	function syncVariantUrl(key: VariantKey): void {
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* dev-only URL sync; ignore history failures */
		}
	}

	function goVariant(key: VariantKey): void {
		variant = key;
		syncVariantUrl(key);
	}

	onMount(() => {
		try {
			const initial = new URLSearchParams(window.location.search).get('variant');
			if (isVariantKey(initial)) variant = initial;
		} catch {
			/* keep default A */
		}
		syncVariantUrl(variant);
		const progress = loadProgress(localStorage);
		cleared = Object.fromEntries(GAMES.map((game) => [game.id, progress[game.id]?.cleared ?? 0]));
	});
</script>

<svelte:head>
	<title>Lumi — {m.game_name()}</title>
</svelte:head>

<div class="home-proto" data-variant={variant}>
	{#if variant === 'A'}
		<HomeVariantA {cleared} {locale} />
	{:else if variant === 'B'}
		<HomeVariantB {cleared} {locale} />
	{:else}
		<HomeVariantC {cleared} {locale} />
	{/if}
</div>

{#if SHOW_SWITCHER}
	<HomeSwitcher items={[...VARIANT_ITEMS]} current={variant} onChange={goVariant} />
{/if}
