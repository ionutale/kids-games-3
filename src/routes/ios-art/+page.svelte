<script lang="ts">
	import { onMount } from 'svelte';
	import { describeArtKey } from '#lib/ios-art/registry.js';
	import { setLegacyStickerRendering } from '#lib/art/stickers.js';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import SidesArt from '#lib/components/SidesArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import StepArt from '#lib/components/StepArt.svelte';
	import BathArt from '#lib/components/BathArt.svelte';
	import BrushArt from '#lib/components/BrushArt.svelte';
	import SeasonArt from '#lib/components/SeasonArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';
	import BodyArt from '#lib/components/BodyArt.svelte';
	import FiveSensesArt from '#lib/components/FiveSensesArt.svelte';
	import DayNightArt from '#lib/components/DayNightArt.svelte';
	import HomeAnimalArt from '#lib/components/HomeAnimalArt.svelte';
	import HomeArt from '#lib/components/HomeArt.svelte';
	import LandWaterAirArt from '#lib/components/LandWaterAirArt.svelte';
	import PlantAnimalArt from '#lib/components/PlantAnimalArt.svelte';
	import PlaceArt from '#lib/components/PlaceArt.svelte';
	import SetFaceArt from '#lib/components/SetFaceArt.svelte';
	import KindArt from '#lib/components/KindArt.svelte';
	import PathArt from '#lib/components/PathArt.svelte';
	import LeftRightArt from '#lib/components/LeftRightArt.svelte';
	import NearFarArt from '#lib/components/NearFarArt.svelte';
	import InsideOutsideArt from '#lib/components/InsideOutsideArt.svelte';
	import UpDownArt from '#lib/components/UpDownArt.svelte';
	import SentenceOrderArt from '#lib/components/SentenceOrderArt.svelte';
	import WeightArt from '#lib/components/WeightArt.svelte';
	import OppositeArt from '#lib/components/OppositeArt.svelte';
	import FirstSoundArt from '#lib/components/FirstSoundArt.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import RecycleArt from '#lib/components/RecycleArt.svelte';
	import FoodArt from '#lib/components/FoodArt.svelte';
	import ClothesArt from '#lib/components/ClothesArt.svelte';
	import DayJobsArt from '#lib/components/DayJobsArt.svelte';
	import HungryThirstyArt from '#lib/components/HungryThirstyArt.svelte';
	import SafeChoiceArt from '#lib/components/SafeChoiceArt.svelte';
	import WetDryArt from '#lib/components/WetDryArt.svelte';
	import HotColdArt from '#lib/components/HotColdArt.svelte';
	import OpenClosedArt from '#lib/components/OpenClosedArt.svelte';
	import CoinArt from '#lib/components/CoinArt.svelte';
	import JigsawSceneArt from '#lib/components/JigsawSceneArt.svelte';

	const COMPONENTS: Record<string, any> = {
		FruitArt,
		ShapeArt,
		SidesArt,
		BunnyFace,
		StepArt,
		BathArt,
		BrushArt,
		SeasonArt,
		WeatherArt,
		BodyArt,
		FiveSensesArt,
		DayNightArt,
		HomeAnimalArt,
		HomeArt,
		LandWaterAirArt,
		PlantAnimalArt,
		PlaceArt,
		SetFaceArt,
		KindArt,
		PathArt,
		LeftRightArt,
		NearFarArt,
		InsideOutsideArt,
		UpDownArt,
		SentenceOrderArt,
		WeightArt,
		OppositeArt,
		FirstSoundArt,
		BatchSceneArt,
		RecycleArt,
		FoodArt,
		ClothesArt,
		DayJobsArt,
		HungryThirstyArt,
		SafeChoiceArt,
		WetDryArt,
		HotColdArt,
		OpenClosedArt,
		CoinArt,
		JigsawSceneArt
	} as const;

	type Variant = ReturnType<typeof describeArtKey> | null;

	let key = $state('');
	// The descriptor is kept in state (not a derived) so a bad key can surface
	// as a visible harness error instead of breaking the page.
	let variant = $state<Variant>(null);
	let error = $state('');

	function renderKey(next: string) {
		key = next;
		error = '';
		try {
			variant = describeArtKey(next);
		} catch (cause) {
			variant = null;
			error = cause instanceof Error ? cause.message : String(cause);
		}
	}

	onMount(() => {
		// The exporter renders legacy PDF keys with `?legacy=1` so components
		// wrapped with sticker images fall back to their SVG bodies.
		const params = new URL(window.location.href).searchParams;
		setLegacyStickerRendering(params.has('legacy'));
		(window as unknown as { __renderArtKey: (next: string) => void }).__renderArtKey = renderKey;
		(window as unknown as { __artHarnessReady: boolean }).__artHarnessReady = true;
		const requested = params.get('key');
		if (requested) renderKey(requested);
		return () => {
			delete (window as unknown as { __renderArtKey?: unknown }).__renderArtKey;
			delete (window as unknown as { __artHarnessReady?: unknown }).__artHarnessReady;
		};
	});
</script>

<svelte:head>
	<title>Lumi — iOS art harness</title>
</svelte:head>

<main>
	<header>
		<h1>iOS art harness</h1>
		<p>Dev-only. The exporter calls <code>window.__renderArtKey(key)</code>.</p>
	</header>
	<div class="stage" data-art-stage data-art-key={key}>
		<!-- Remount per key: some web components snapshot props as plain consts
		     (OppositeArt's `turn`), so reusing one instance would leak the first
		     key's artwork into later keys. -->
		{#key variant?.key}
			{#if error}
				<p class="error" data-art-error>{error}</p>
			{:else if variant}
				{#if variant.kind === 'native'}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html variant.native.svg}
				{:else if COMPONENTS[variant.component as keyof typeof COMPONENTS]}
					{@const Component = COMPONENTS[variant.component as keyof typeof COMPONENTS]}
					<Component {...variant.props} />
				{:else}
					<p class="error" data-art-error>Unknown component {variant.component}</p>
				{/if}
			{/if}
		{/key}
	</div>
</main>

<style>
	:global(body) {
		margin: 0;
		font-family: system-ui, sans-serif;
		background: #f7f4ee;
		color: #2f2a24;
	}
	main {
		padding: 1.5rem;
	}
	header h1 {
		margin: 0 0 0.35rem;
		font-size: 1.25rem;
	}
	header p {
		margin: 0 0 1rem;
		color: #6a6156;
	}
	.stage {
		display: grid;
		place-items: center;
		width: 32rem;
		height: 32rem;
		max-width: 80vw;
		max-height: 80vw;
		padding: 1rem;
		background: #fff;
		border-radius: 1rem;
		box-shadow: 0 0 0 1px #e2dcd2;
	}
	.stage :global(svg) {
		max-width: 100%;
		max-height: 100%;
	}
	.error {
		color: #b3261e;
		font-weight: 600;
	}
</style>
