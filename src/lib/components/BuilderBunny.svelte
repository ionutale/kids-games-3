<script lang="ts">
	/** THROWAWAY PROTOTYPE: bunny face built from selectable eyes + mouth parts. */
	import type { BuilderPart } from '#lib/feelings-prototype.js';

	let {
		mode = 'full',
		part = null,
		eyes = null,
		mouth = null
	}: {
		mode?: 'full' | 'eyes' | 'mouth';
		part?: BuilderPart | null;
		eyes?: BuilderPart | null;
		mouth?: BuilderPart | null;
	} = $props();

	const viewBox = $derived(
		mode === 'eyes' ? '12 26 40 26' : mode === 'mouth' ? '16 40 32 18' : '4 4 56 56'
	);
	const shownEyes = $derived(mode === 'eyes' ? part : eyes);
	const shownMouth = $derived(mode === 'mouth' ? part : mouth);
</script>

<svg class="builder-bunny" {viewBox} aria-hidden="true">
	{#if mode === 'full'}
		<g class="ears">
			<ellipse cx="24" cy="13" rx="6.5" ry="12" fill="#f3e2cf" />
			<ellipse cx="24" cy="14" rx="3" ry="7.5" fill="#f4a3a3" opacity="0.8" />
			<ellipse cx="40" cy="13" rx="6.5" ry="12" fill="#f3e2cf" />
			<ellipse cx="40" cy="14" rx="3" ry="7.5" fill="#f4a3a3" opacity="0.8" />
		</g>
		<circle cx="32" cy="40" r="19" fill="#fffdf7" stroke="#ead9bd" stroke-width="2" />
		<ellipse cx="21" cy="46" rx="3.6" ry="2.4" fill="#f4a3a3" opacity="0.7" />
		<ellipse cx="43" cy="46" rx="3.6" ry="2.4" fill="#f4a3a3" opacity="0.7" />
	{/if}

	{#if shownEyes === 'happy'}
		<path
			d="M21,38 Q25,33 29,38"
			stroke="#4a2c2a"
			stroke-width="2.4"
			fill="none"
			stroke-linecap="round"
		/>
		<path
			d="M35,38 Q39,33 43,38"
			stroke="#4a2c2a"
			stroke-width="2.4"
			fill="none"
			stroke-linecap="round"
		/>
	{:else if shownEyes === 'sad'}
		<circle cx="25" cy="39" r="2.6" fill="#4a2c2a" />
		<circle cx="39" cy="39" r="2.6" fill="#4a2c2a" />
		<path
			d="M20,32 L28,35 M44,32 L36,35"
			stroke="#4a2c2a"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<path d="M19,43 q-2.5,4 0,6 q2.5,-2 0,-6" fill="#5aa9e6" />
	{:else if shownEyes === 'angry'}
		<circle cx="25" cy="40" r="2.6" fill="#4a2c2a" />
		<circle cx="39" cy="40" r="2.6" fill="#4a2c2a" />
		<path
			d="M19,31 L29,35 M45,31 L35,35"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
	{/if}

	{#if shownMouth === 'happy'}
		<path d="M24,45 Q32,54 40,45 Q32,49 24,45 Z" fill="#b93a34" />
		<ellipse cx="32" cy="48" rx="3.4" ry="2" fill="#f4a3a3" />
	{:else if shownMouth === 'sad'}
		<path
			d="M25,50 Q32,45 39,50"
			stroke="#4a2c2a"
			stroke-width="2.4"
			fill="none"
			stroke-linecap="round"
		/>
	{:else if shownMouth === 'angry'}
		<path
			d="M24,51 Q32,46 40,51"
			stroke="#4a2c2a"
			stroke-width="2.6"
			fill="none"
			stroke-linecap="round"
		/>
	{/if}
</svg>

<style>
	.builder-bunny {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
