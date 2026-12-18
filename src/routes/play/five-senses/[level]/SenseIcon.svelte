<script lang="ts">
	import type { SenseId } from '#lib/five-senses.js';

	interface Props {
		sense: SenseId;
	}

	let { sense }: Props = $props();

	const META: Record<SenseId, { color: string; soft: string }> = {
		see: { color: '#4a9fe0', soft: '#dbeeff' },
		hear: { color: '#e0961a', soft: '#fff0cf' },
		smell: { color: '#d9739a', soft: '#fde3ec' },
		taste: { color: '#d9534f', soft: '#ffe1de' },
		touch: { color: '#3f9a5f', soft: '#dff3dd' }
	};
	const meta = $derived(META[sense]);
</script>

<svg
	class="sense-icon"
	viewBox="0 0 48 48"
	role="img"
	aria-hidden="true"
	style={`--c:${meta.color}; --s:${meta.soft};`}
>
	{#if sense === 'see'}
		<path
			d="M4 24 Q24 6 44 24 Q24 42 4 24 Z"
			fill="var(--s)"
			stroke="var(--c)"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<circle cx="24" cy="24" r="8.5" fill="var(--c)" />
		<circle cx="24" cy="24" r="4.4" fill="#3a2a24" />
		<circle cx="26.4" cy="21.4" r="1.8" fill="#ffffff" />
	{:else if sense === 'hear'}
		<path
			d="M30 39 Q22 43 18 36 Q15 30 18 24 Q20 19 17 16 Q13 10 20 7 Q28 4 34 10 Q39 16 37 24 Q35 31 30 33 Q28 34 28 37"
			fill="var(--s)"
			stroke="var(--c)"
			stroke-width="3.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M24 31 Q20 27 23 22 Q26 18 25 14 Q24 12 21 13"
			fill="none"
			stroke="var(--c)"
			stroke-width="2.8"
			stroke-linecap="round"
		/>
	{:else if sense === 'smell'}
		<path
			d="M29 8 Q30 16 26 21 Q21 26 18 31 Q16 36 21 38 Q27 40 32 37 Q37 34 37 29"
			fill="var(--s)"
			stroke="var(--c)"
			stroke-width="3.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M22 32 Q25 30 28 32"
			fill="none"
			stroke="var(--c)"
			stroke-width="2.8"
			stroke-linecap="round"
		/>
		<path
			d="M13 28 Q10 25 13 22 M11 34 Q7 31 9 27"
			fill="none"
			stroke="var(--c)"
			stroke-width="2.4"
			stroke-linecap="round"
			opacity="0.75"
		/>
	{:else if sense === 'taste'}
		<path
			d="M8 20 Q24 13 40 20 Q37 38 24 38 Q11 38 8 20 Z"
			fill="var(--s)"
			stroke="var(--c)"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M12 22 Q24 27 36 22 Q32 34 24 34 Q16 34 12 22 Z" fill="var(--c)" opacity="0.88" />
		<path d="M18 29 Q24 34 30 29 Q27 33 24 33 Q21 33 18 29 Z" fill="#f9b0a4" />
	{:else}
		<path
			d="M15 27 V15 Q15 11.5 18.5 11.5 Q22 11.5 22 15 V23 V11 Q22 7.5 25.5 7.5 Q29 7.5 29 11 V23 V12 Q29 8.5 32.5 8.5 Q36 8.5 36 12 V24 V17 Q36 13.5 39 13.5 Q42 13.5 42 17 V30 Q42 40 31 41 H25 Q14 40 12 31 L9 24 Q8 20.5 11 19.5 Q13.5 18.5 15.5 22 Z"
			fill="var(--s)"
			stroke="var(--c)"
			stroke-width="3"
			stroke-linejoin="round"
			stroke-linecap="round"
		/>
	{/if}
</svg>

<style>
	.sense-icon {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
</style>
