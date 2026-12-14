<script lang="ts">
	/**
	 * Realistic bunny-face sticker: the blank head sticker with optional
	 * pixel-aligned eye and mouth stickers laid on the same 519x667 grid.
	 * Empty slots can show dashed Eyes / Mouth labels as a gentle hint.
	 */
	import type { EmotionId } from '#lib/feelings.js';
	import { FEELINGS_BASE_HEAD, facePartSrc } from '#lib/feelings-stickers.js';

	let {
		eyes = null,
		mouth = null,
		showSlots = false,
		eyesLabel = '',
		mouthLabel = '',
		label = ''
	}: {
		eyes?: EmotionId | null;
		mouth?: EmotionId | null;
		showSlots?: boolean;
		eyesLabel?: string;
		mouthLabel?: string;
		label?: string;
	} = $props();
</script>

<div
	class="sticker-face"
	role={label ? 'img' : undefined}
	aria-label={label || undefined}
	aria-hidden={label ? undefined : 'true'}
>
	<img class="sticker-head" src={FEELINGS_BASE_HEAD} alt="" aria-hidden="true" draggable="false" />
	{#if eyes}
		<img
			class="sticker-part"
			src={facePartSrc('eyes', eyes)}
			alt=""
			aria-hidden="true"
			draggable="false"
		/>
	{:else if showSlots && eyesLabel}
		<span class="sticker-slot sticker-slot-eyes" aria-hidden="true">{eyesLabel}</span>
	{/if}
	{#if mouth}
		<img
			class="sticker-part"
			src={facePartSrc('mouth', mouth)}
			alt=""
			aria-hidden="true"
			draggable="false"
		/>
	{:else if showSlots && mouthLabel}
		<span class="sticker-slot sticker-slot-mouth" aria-hidden="true">{mouthLabel}</span>
	{/if}
</div>

<style>
	.sticker-face {
		position: relative;
		width: 100%;
		aspect-ratio: 519 / 667;
		container-type: inline-size;
	}
	.sticker-head,
	.sticker-part {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: fill;
		pointer-events: none;
		user-select: none;
	}
	.sticker-slot {
		position: absolute;
		display: grid;
		place-items: center;
		border: 0.6cqw dashed rgba(74, 52, 46, 0.4);
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.62);
		color: rgba(74, 52, 46, 0.68);
		font-size: 2.7cqw;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		pointer-events: none;
	}
	.sticker-slot-eyes {
		left: 50%;
		top: 52%;
		width: 52%;
		height: 15%;
		transform: translate(-50%, -50%);
	}
	.sticker-slot-mouth {
		left: 50%;
		top: 80%;
		width: 30%;
		height: 10.5%;
		transform: translate(-50%, -50%);
	}
</style>
