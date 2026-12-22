<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — per-game illustration for the homepage variants.
	 * Every thumbnail is a real existing art component with a representative
	 * prop for the game (no new art keys, no new assets).
	 */
	import type { Thumb } from './games';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import StepArt from '#lib/components/StepArt.svelte';
	import BrushArt from '#lib/components/BrushArt.svelte';
	import BathArt from '#lib/components/BathArt.svelte';
	import FoodArt from '#lib/components/FoodArt.svelte';
	import ClothesArt from '#lib/components/ClothesArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';
	import SeasonArt from '#lib/components/SeasonArt.svelte';
	import JigsawSceneArt from '#lib/components/JigsawSceneArt.svelte';
	import BodyArt from '#lib/components/BodyArt.svelte';
	import HomeAnimalArt from '#lib/components/HomeAnimalArt.svelte';
	import FiveSensesArt from '#lib/components/FiveSensesArt.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import OpenClosedArt from '#lib/components/OpenClosedArt.svelte';
	import PlaceArt from '#lib/components/PlaceArt.svelte';
	import DayJobsArt from '#lib/components/DayJobsArt.svelte';
	import SafeChoiceArt from '#lib/components/SafeChoiceArt.svelte';
	import HungryThirstyArt from '#lib/components/HungryThirstyArt.svelte';
	import RecycleArt from '#lib/components/RecycleArt.svelte';
	import ClockArt from '#lib/components/ClockArt.svelte';
	import CoinArt from '#lib/components/CoinArt.svelte';
	import DayNightArt from '#lib/components/DayNightArt.svelte';
	import WetDryArt from '#lib/components/WetDryArt.svelte';
	import HotColdArt from '#lib/components/HotColdArt.svelte';
	import NearFarArt from '#lib/components/NearFarArt.svelte';
	import InsideOutsideArt from '#lib/components/InsideOutsideArt.svelte';
	import UpDownArt from '#lib/components/UpDownArt.svelte';
	import LeftRightArt from '#lib/components/LeftRightArt.svelte';
	import PathArt from '#lib/components/PathArt.svelte';
	import PlantAnimalArt from '#lib/components/PlantAnimalArt.svelte';
	import LandWaterAirArt from '#lib/components/LandWaterAirArt.svelte';
	import WeightArt from '#lib/components/WeightArt.svelte';
	import SetFaceArt from '#lib/components/SetFaceArt.svelte';
	import SidesArt from '#lib/components/SidesArt.svelte';
	import FirstSoundArt from '#lib/components/FirstSoundArt.svelte';
	import SentenceOrderArt from '#lib/components/SentenceOrderArt.svelte';

	let { thumb }: { thumb: Thumb } = $props();
</script>

<span class="gt">
	{#if thumb.k === 'fruit'}
		<FruitArt fruit={thumb.fruit as never} happy={thumb.happy as boolean} />
	{:else if thumb.k === 'shape'}
		<ShapeArt
			shape={thumb.shape as never}
			color={thumb.color as never}
			happy={thumb.happy as boolean}
		/>
	{:else if thumb.k === 'bunny'}
		<BunnyFace emotion={thumb.emotion as never} />
	{:else if thumb.k === 'step'}
		<StepArt step={thumb.step as never} />
	{:else if thumb.k === 'brush'}
		<BrushArt step={thumb.step as never} />
	{:else if thumb.k === 'bath'}
		<BathArt step={thumb.step as never} />
	{:else if thumb.k === 'food'}
		<FoodArt food={thumb.food as never} />
	{:else if thumb.k === 'clothes'}
		<ClothesArt clothes={thumb.clothes as never} />
	{:else if thumb.k === 'weather'}
		<WeatherArt weather={thumb.weather as never} />
	{:else if thumb.k === 'season'}
		<SeasonArt season={thumb.season as never} />
	{:else if thumb.k === 'jigsaw'}
		<JigsawSceneArt scene={thumb.scene as never} width={120} height={120} />
	{:else if thumb.k === 'body'}
		<BodyArt />
	{:else if thumb.k === 'homeAnimal'}
		<HomeAnimalArt animal={thumb.animal as never} />
	{:else if thumb.k === 'senses'}
		<FiveSensesArt cue={thumb.cue as never} />
	{:else if thumb.k === 'batch'}
		<BatchSceneArt game={thumb.game as string} scene={thumb.scene as string} />
	{:else if thumb.k === 'openclosed'}
		<OpenClosedArt subject={thumb.subject as never} />
	{:else if thumb.k === 'place'}
		<PlaceArt place={thumb.place as never} />
	{:else if thumb.k === 'dayjobs'}
		<DayJobsArt scene={thumb.scene as never} />
	{:else if thumb.k === 'safe'}
		<SafeChoiceArt scene={thumb.scene as never} />
	{:else if thumb.k === 'hunger'}
		<HungryThirstyArt cue={thumb.cue as never} />
	{:else if thumb.k === 'recycle'}
		<span class="recycle-thumb hp-recycle"><RecycleArt item={thumb.item as never} /></span>
	{:else if thumb.k === 'clock'}
		<ClockArt hour={thumb.hour as number} part={thumb.part as never} />
	{:else if thumb.k === 'coin'}
		<CoinArt value={thumb.value as never} />
	{:else if thumb.k === 'daynight'}
		<DayNightArt scene={thumb.scene as never} />
	{:else if thumb.k === 'wetdry'}
		<WetDryArt scene={thumb.scene as never} />
	{:else if thumb.k === 'hotcold'}
		<HotColdArt scene={thumb.scene as never} />
	{:else if thumb.k === 'nearfar'}
		<NearFarArt scene={thumb.scene as never} />
	{:else if thumb.k === 'insideoutside'}
		<InsideOutsideArt scene={thumb.scene as never} />
	{:else if thumb.k === 'updown'}
		<UpDownArt scene={thumb.scene as never} />
	{:else if thumb.k === 'leftright'}
		<LeftRightArt side={thumb.side as never} cue={thumb.cue as never} />
	{:else if thumb.k === 'path'}
		<PathArt layout={thumb.layout as never} />
	{:else if thumb.k === 'plantanimal'}
		<PlantAnimalArt subject={thumb.subject as never} />
	{:else if thumb.k === 'landwaterair'}
		<LandWaterAirArt subject={thumb.subject as never} />
	{:else if thumb.k === 'weight'}
		<WeightArt object={thumb.object as never} />
	{:else if thumb.k === 'setface'}
		<SetFaceArt face={thumb.face as never} />
	{:else if thumb.k === 'sides'}
		<SidesArt shape={thumb.shape as never} happy={thumb.happy as boolean} />
	{:else if thumb.k === 'firstsound'}
		<FirstSoundArt word={thumb.word as never} />
	{:else if thumb.k === 'sentenceorder'}
		<SentenceOrderArt story={thumb.story as never} step={thumb.step as number} />
	{:else if thumb.k === 'letter'}
		<span class="hp-letter">{thumb.text as string}</span>
	{/if}
</span>

<style>
	.gt {
		display: block;
		width: 100%;
		height: 100%;
	}
	.gt > :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.gt :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}
	.gt :global(.recycle-art-wrap) {
		width: 100%;
		height: 100%;
		margin: 0;
	}
	.hp-recycle {
		display: block;
		width: 100%;
		height: 100%;
	}
	.hp-letter {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		font-size: 2.35rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: #3d7fb5;
		line-height: 1;
	}
</style>
