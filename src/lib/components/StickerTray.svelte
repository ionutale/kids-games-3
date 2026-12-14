<script lang="ts">
	/** THROWAWAY PROTOTYPE: realistic sticker sheet tray with eye + mouth parts. */
	import {
		BUILDER_PARTS,
		type BuilderPart,
		type BuilderSlot
	} from '#lib/feelings-prototype.js';
	import FaceBoard from './FaceBoard.svelte';

	let {
		eyes = null,
		mouth = null,
		solved = false,
		onpick
	}: {
		eyes?: BuilderPart | null;
		mouth?: BuilderPart | null;
		solved?: boolean;
		onpick?: (slot: BuilderSlot, part: BuilderPart) => void;
	} = $props();

	const rows: { slot: BuilderSlot; label: string }[] = [
		{ slot: 'eyes', label: 'Eyes' },
		{ slot: 'mouth', label: 'Mouth' }
	];
</script>

<div class="sticker-tray" aria-label="Sticker sheet parts">
	<p class="tray-title">Sticker sheet</p>
	{#each rows as row (row.slot)}
		{@const selected = row.slot === 'eyes' ? eyes : mouth}
		<div class="tray-row">
			<span class="tray-label">{row.label}</span>
			<div class="tray-parts">
				{#each BUILDER_PARTS as part (part)}
					<button
						class="part-btn"
						class:selected={selected === part}
						class:glow={solved && selected === part}
						type="button"
						disabled={solved}
						onclick={() => onpick?.(row.slot, part)}
						aria-label={`${row.label} sticker: ${part}`}
						aria-pressed={selected === part}
					>
						<FaceBoard mode={row.slot} part={part} />
						{#if selected === part && !solved}
							<span class="part-badge" aria-hidden="true">✓</span>
						{/if}
					</button>
				{/each}
			</div>
		</div>
	{/each}
</div>

<style>
	.sticker-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		padding: 0.75rem 0.8rem 0.85rem;
		border-radius: 1.25rem;
		border: 2px solid var(--line);
		background:
			radial-gradient(circle at 0.4rem 0.4rem, rgba(196, 168, 132, 0.28) 1px, transparent 1.6px) 0 0 /
				0.8rem 0.8rem,
			#fffdf7;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.08);
	}
	.sticker-tray::after {
		content: '';
		position: absolute;
		top: -2px;
		right: 1.1rem;
		width: 2.4rem;
		height: 0.85rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: rgba(245, 166, 35, 0.32);
		transform: rotate(-2deg);
	}
	.tray-title {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.tray-row {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.tray-label {
		font-size: 0.74rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
	}
	.tray-parts {
		display: flex;
		gap: 0.45rem;
	}
	.part-btn {
		position: relative;
		width: 4rem;
		height: 4rem;
		padding: 0.22rem;
		border-radius: 1rem;
		border: 2px solid var(--line);
		background: #fff7ec;
		cursor: pointer;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.08);
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease;
	}
	.part-btn:hover:not(:disabled) {
		border-color: var(--sky);
		transform: translateY(-2px);
	}
	.part-btn:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: 2px;
	}
	.part-btn.selected {
		border-color: var(--sky);
		background: #eaf4fd;
		box-shadow: 0 0 0 3px rgba(90, 169, 230, 0.25);
	}
	.part-btn.glow {
		border-color: var(--leaf);
		background: rgba(93, 168, 95, 0.14);
		box-shadow: 0 0 0 4px rgba(93, 168, 95, 0.24);
	}
	.part-badge {
		position: absolute;
		top: -0.35rem;
		right: -0.35rem;
		display: inline-grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 999px;
		background: var(--sky);
		color: white;
		font-size: 0.74rem;
		font-weight: 800;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.18);
	}
	@media (max-width: 520px) {
		.part-btn {
			width: 3.9rem;
			height: 3.9rem;
		}
	}
</style>
