<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE: sticker face board — the realistic bunny head
	 * sticker with pixel-aligned eye / mouth overlays (all cut from edits of
	 * the same head and stored on the same 519x667 grid) plus white-bordered
	 * sticker thumbnails for the tray.
	 */
	import type { BuilderPart, BuilderSlot } from '#lib/feelings-prototype.js';

	let {
		eyes = null,
		mouth = null,
		mode = 'full',
		part = null,
		eyesHint = false,
		mouthHint = false,
		onpick
	}: {
		eyes?: BuilderPart | null;
		mouth?: BuilderPart | null;
		mode?: 'full' | 'eyes' | 'mouth';
		part?: BuilderPart | null;
		eyesHint?: boolean;
		mouthHint?: boolean;
		onpick?: (slot: BuilderSlot) => void;
	} = $props();

	/** Full-grid overlay (pixel-aligned to base-head.png). */
	function overlaySrc(slot: BuilderSlot, value: BuilderPart | null): string {
		if (!value) return '';
		return `/prototype/feelings/round-2/face-${slot}-${value}.png`;
	}

	/** Trimmed white-bordered sticker thumbnail for the tray. */
	function stickerSrc(slot: BuilderSlot, value: BuilderPart | null): string {
		if (!value) return '';
		return `/prototype/feelings/round-2/sticker-${slot}-${value}.png`;
	}

	const headSrc = '/prototype/feelings/round-2/base-head.png';
	const shownEyes = $derived(mode === 'eyes' ? part : eyes);
	const shownMouth = $derived(mode === 'mouth' ? part : mouth);
</script>

{#if mode === 'full'}
	<div class="face-board">
		<img class="face-head" src={headSrc} alt="" aria-hidden="true" draggable="false" />
		{#if shownEyes}
			<img
				class="face-part"
				src={overlaySrc('eyes', shownEyes)}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{:else if eyesHint}
			<span class="face-slot face-slot-eyes" aria-hidden="true">Eyes</span>
		{/if}
		{#if shownMouth}
			<img
				class="face-part"
				src={overlaySrc('mouth', shownMouth)}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{:else if mouthHint}
			<span class="face-slot face-slot-mouth" aria-hidden="true">Mouth</span>
		{/if}

		{#if onpick}
			<button
				class="face-hot face-hot-eyes"
				type="button"
				aria-label={shownEyes ? `Eyes: ${shownEyes}. Tap to change.` : 'Tap to choose eyes'}
				onclick={() => onpick('eyes')}
			></button>
			<button
				class="face-hot face-hot-mouth"
				type="button"
				aria-label={shownMouth ? `Mouth: ${shownMouth}. Tap to change.` : 'Tap to choose a mouth'}
				onclick={() => onpick('mouth')}
			></button>
		{/if}
	</div>
{:else}
	<img
		class="part-single"
		src={stickerSrc(mode, part)}
		alt=""
		aria-hidden="true"
		draggable="false"
	/>
{/if}

<style>
	.face-board {
		position: relative;
		width: 100%;
		aspect-ratio: 519 / 667;
		container-type: inline-size;
	}
	.face-head {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: fill;
		pointer-events: none;
		user-select: none;
	}
	.face-part {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: fill;
		pointer-events: none;
		user-select: none;
	}
	.face-slot {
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
	.face-slot-eyes {
		left: 50%;
		top: 52%;
		width: 52%;
		height: 15%;
		transform: translate(-50%, -50%);
	}
	.face-slot-mouth {
		left: 50%;
		top: 80%;
		width: 30%;
		height: 10.5%;
		transform: translate(-50%, -50%);
	}
	.face-hot {
		position: absolute;
		border: 0;
		border-radius: 999px;
		background: transparent;
		cursor: pointer;
	}
	.face-hot:hover {
		background: rgba(90, 169, 230, 0.1);
	}
	.face-hot:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: 2px;
	}
	.face-hot-eyes {
		left: 50%;
		top: 52%;
		width: 66%;
		height: 29%;
		transform: translate(-50%, -50%);
	}
	.face-hot-mouth {
		left: 50%;
		top: 83%;
		width: 54%;
		height: 26%;
		transform: translate(-50%, -50%);
	}
	.part-single {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}
</style>
