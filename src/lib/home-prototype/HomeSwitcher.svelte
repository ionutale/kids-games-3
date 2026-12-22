<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — floating variant switcher for the homepage rounds.
	 * ← / → buttons + A/B/C tabs + label; arrow keys cycle. Hidden in production
	 * builds by the parent (`import.meta.env.DEV`).
	 */
	export interface SwitcherItem {
		key: string;
		label: string;
	}

	let {
		items,
		current,
		onChange
	}: {
		items: SwitcherItem[];
		current: string;
		onChange: (key: string) => void;
	} = $props();

	const activeLabel = $derived(items.find((item) => item.key === current)?.label ?? '');

	function cycle(delta: number): void {
		const index = items.findIndex((item) => item.key === current);
		const next = items[(index + delta + items.length) % items.length];
		if (next) onChange(next.key);
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycle(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycle(1);
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

<div class="proto-switcher" role="group" aria-label="Prototype variant switcher">
	<button
		class="proto-switcher-arrow"
		type="button"
		aria-label="Previous variant"
		onclick={() => cycle(-1)}
	>
		←
	</button>
	<span class="proto-switcher-label">
		<strong>{current}</strong> · {activeLabel}
	</span>
	<span class="proto-switcher-tabs">
		{#each items as item (item.key)}
			<button
				class="proto-switcher-tab"
				class:active={current === item.key}
				type="button"
				data-variant={item.key}
				aria-label={`Variant ${item.key}: ${item.label}`}
				aria-pressed={current === item.key}
				onclick={() => onChange(item.key)}
			>
				{item.key}
			</button>
		{/each}
	</span>
	<button
		class="proto-switcher-arrow"
		type="button"
		aria-label="Next variant"
		onclick={() => cycle(1)}
	>
		→
	</button>
</div>

<style>
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}
	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}
	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}
	.proto-switcher-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}
	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}
	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}
	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}
	@media (max-width: 400px) {
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.25rem;
			padding: 0.3rem 0.35rem;
		}
		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}
	}
</style>
