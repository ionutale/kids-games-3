<script lang="ts">
	import type { ShareKeepId } from '#lib/share-keep.js';

	interface Props {
		kind: ShareKeepId;
	}

	let { kind }: Props = $props();
</script>

<svg class="sk-kind-icon" viewBox="0 0 48 48" role="img" aria-hidden="true">
	{#if kind === 'share'}
		<path
			d="M24 34 C15 27 9.5 21.5 9.5 15.8 C9.5 11.2 13 8 17 8 C19.7 8 22.3 9.3 24 11.6 C25.7 9.3 28.3 8 31 8 C35 8 38.5 11.2 38.5 15.8 C38.5 21.5 33 27 24 34 Z"
			fill="#e7f6f8"
			stroke="#3f9aa8"
			stroke-width="2.6"
			stroke-linejoin="round"
			transform="translate(-1.5 -1.5) scale(0.92)"
		/>
		<path
			d="M24 34 C15 27 9.5 21.5 9.5 15.8 C9.5 11.2 13 8 17 8 C19.7 8 22.3 9.3 24 11.6 C25.7 9.3 28.3 8 31 8 C35 8 38.5 11.2 38.5 15.8 C38.5 21.5 33 27 24 34 Z"
			fill="#ffe3dd"
			stroke="#e4574f"
			stroke-width="2.4"
			stroke-linejoin="round"
			transform="translate(14.5 14.5) scale(0.66)"
		/>
		<circle cx="38" cy="12" r="1.8" fill="#f5a623" />
		<circle cx="10" cy="33" r="1.4" fill="#f5a623" />
	{:else}
		<rect
			x="8"
			y="15"
			width="32"
			height="25"
			rx="7"
			fill="#fff3d6"
			stroke="#b97b3c"
			stroke-width="2.6"
		/>
		<path d="M12 21 H36" stroke="#d9a35c" stroke-width="2.4" stroke-linecap="round" />
		<path
			d="M24 35 C17.5 30 13.5 26 13.5 21.8 C13.5 18.4 16.2 16 19.2 16 C21.2 16 23.1 17 24 18.7 C24.9 17 26.8 16 28.8 16 C31.8 16 34.5 18.4 34.5 21.8 C34.5 26 30.5 30 24 35 Z"
			fill="#ffe0d8"
			stroke="#e4574f"
			stroke-width="2.2"
			stroke-linejoin="round"
			transform="translate(4.8 2.6) scale(0.8)"
		/>
		<circle cx="24" cy="9.5" r="2.6" fill="#f5c84c" stroke="#c9982c" stroke-width="1.6" />
	{/if}
</svg>

<style>
	.sk-kind-icon {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
</style>
