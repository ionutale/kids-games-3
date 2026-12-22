<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage variant B: "Playroom wall".
	 * A dense tile wall (2–6 columns) with a sticky filter row and area
	 * headings. Thumb-first, minimal text, progress as a slim honey bar.
	 */
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import GameThumb from './GameThumb.svelte';
	import { AREAS, AREA_NAME_KEY, GAMES, type AreaId, type HomeGame } from './games';
	import { AREA_GLYPH, continueGame, gameName, msg } from './copy';

	type Locale = 'it' | 'ro' | 'en' | 'de';
	let { cleared, locale }: { cleared: Record<string, number>; locale: Locale } = $props();

	let filter = $state<AreaId | 'all'>('all');

	const href = (game: HomeGame) => localizeHref(game.path, { locale });
	const areaName = (area: AreaId) => msg(AREA_NAME_KEY[area]);
	const byArea = $derived.by(() => {
		const map = new Map<AreaId, HomeGame[]>();
		for (const area of AREAS)
			map.set(
				area,
				GAMES.filter((game) => game.area === area)
			);
		return map;
	});
	const visibleAreas = $derived(filter === 'all' ? AREAS : [filter]);
	const cont = $derived(continueGame(GAMES, cleared));
</script>

<div class="home-b">
	<header class="hb-top">
		<div class="hb-brand">
			<span class="hb-sun" aria-hidden="true"><LumiSun size="2.7rem" /></span>
			<div>
				<h1>Lumi</h1>
				<p>{m.tagline()}</p>
			</div>
		</div>
		{#if cont}
			{@const done = cleared[cont.id] ?? 0}
			<a class="hb-continue" href={href(cont)}>
				<span class="hb-continue-art" data-area={cont.area}>
					<GameThumb thumb={cont.thumb} />
				</span>
				<span class="hb-continue-copy">
					<span class="hb-continue-kicker">{m.continuePlaying()}</span>
					<span class="hb-continue-name">{gameName(cont)}</span>
				</span>
				<span class="hb-continue-count">{done}/10</span>
			</a>
		{/if}
	</header>

	<nav class="hb-chips" aria-label={m.allAreas()}>
		<button
			class="hb-chip"
			class:active={filter === 'all'}
			type="button"
			aria-pressed={filter === 'all'}
			onclick={() => (filter = 'all')}
		>
			{m.allAreas()}
		</button>
		{#each AREAS as area (area)}
			<button
				class="hb-chip"
				class:active={filter === area}
				type="button"
				aria-pressed={filter === area}
				data-area={area}
				onclick={() => (filter = area)}
			>
				<span class="hb-chip-dot" aria-hidden="true"></span>
				{areaName(area)}
			</button>
		{/each}
	</nav>

	{#each visibleAreas as area (area)}
		<section class="hb-area" aria-labelledby={`hb-area-${area}`}>
			<h2 class="hb-area-head" id={`hb-area-${area}`}>
				<span class="hb-area-mark" data-area={area} aria-hidden="true">{AREA_GLYPH[area]}</span>
				<span class="hb-area-name">{areaName(area)}</span>
				<span class="hb-area-count">
					{msg('homeproto_games', { n: byArea.get(area)?.length ?? 0 })}
				</span>
			</h2>
			<ul class="hb-grid">
				{#each byArea.get(area) ?? [] as game (game.id)}
					{@const done = cleared[game.id] ?? 0}
					<li>
						<a class="hb-tile" href={href(game)} data-area={game.area}>
							<span class="hb-art">
								<GameThumb thumb={game.thumb} />
								{#if done > 0}
									<span class="hb-badge" aria-hidden="true">{done}/10</span>
								{/if}
							</span>
							<span class="hb-name">{gameName(game)}</span>
							<span class="hb-bar" class:empty={done === 0} aria-hidden="true">
								<i style={`width:${done * 10}%`}></i>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.home-b {
		padding-bottom: 6rem;
	}

	.hb-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		flex-wrap: wrap;
		margin: 0.3rem 0 0.7rem;
	}
	.hb-brand {
		display: flex;
		align-items: center;
		gap: 0.65rem;
	}
	.hb-sun {
		flex: none;
		display: block;
		width: 2.7rem;
		height: 2.7rem;
	}
	.hb-brand h1 {
		margin: 0;
		font-size: 1.75rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.hb-brand p {
		margin: 0.15rem 0 0;
		font-size: 0.84rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.hb-continue {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		max-width: 100%;
		min-height: 2.9rem;
		padding: 0.3rem 0.8rem 0.3rem 0.35rem;
		border-radius: 999px;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		color: var(--ink);
		text-decoration: none;
	}
	.hb-continue-art {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #fffdf7;
		overflow: hidden;
		padding: 0.22rem;
	}
	.hb-continue-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.hb-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.15;
	}
	.hb-continue-kicker {
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.hb-continue-name {
		font-size: 0.98rem;
		font-weight: 800;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 10rem;
	}
	.hb-continue-count {
		flex: none;
		font-size: 0.76rem;
		font-weight: 800;
		color: #9a6414;
	}

	.hb-chips {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		gap: 0.4rem;
		margin: 0 -0.4rem 0.8rem;
		padding: 0.5rem 0.4rem;
		overflow-x: auto;
		scrollbar-width: none;
		background: rgba(255, 247, 236, 0.9);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-radius: 0 0 1.1rem 1.1rem;
	}
	.hb-chips::-webkit-scrollbar {
		display: none;
	}
	.hb-chip {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.6rem;
		padding: 0.25rem 0.85rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		font-size: 0.92rem;
		font-weight: 800;
		cursor: pointer;
	}
	.hb-chip-dot {
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: var(--mark-bg, #ead9bd);
	}
	.hb-chip[data-area='numbers'] {
		--dot: #f0b24a;
	}
	.hb-chip[data-area='letters'] {
		--dot: #5aa9e6;
	}
	.hb-chip[data-area='logic'] {
		--dot: #9b7ed9;
	}
	.hb-chip[data-area='world'] {
		--dot: #5da85f;
	}
	.hb-chip[data-area='daily'] {
		--dot: #e4574f;
	}
	.hb-chip-dot {
		background: var(--dot, #ead9bd);
	}
	.hb-chip.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
	}

	[data-area='numbers'] {
		--tint: #fff1d6;
		--tint-line: #f1d6a6;
		--mark-bg: #fde3b4;
		--mark-ink: #8a5a15;
	}
	[data-area='letters'] {
		--tint: #e6f2fd;
		--tint-line: #c4def4;
		--mark-bg: #cfe7fa;
		--mark-ink: #2f6c99;
	}
	[data-area='logic'] {
		--tint: #efe8fc;
		--tint-line: #d6c8f1;
		--mark-bg: #e0d3f8;
		--mark-ink: #5e479c;
	}
	[data-area='world'] {
		--tint: #e7f4e2;
		--tint-line: #c6e1bd;
		--mark-bg: #cfe9c5;
		--mark-ink: #3f7a44;
	}
	[data-area='daily'] {
		--tint: #fdeae7;
		--tint-line: #f4cbc6;
		--mark-bg: #fad4cf;
		--mark-ink: #b34a44;
	}

	.hb-area {
		margin: 0 0 1.1rem;
	}
	.hb-area-head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0 0 0.55rem;
	}
	.hb-area-mark {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 0.7rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.82rem;
		font-weight: 800;
		flex: none;
	}
	.hb-area-name {
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.1;
	}
	.hb-area-count {
		margin-left: auto;
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink-soft);
		white-space: nowrap;
	}

	.hb-grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem 0.6rem;
	}
	.hb-tile {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.3rem;
		color: var(--ink);
		text-decoration: none;
	}
	.hb-art {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.7rem;
		border-radius: 1.4rem;
		background: var(--tint);
		border: 2px solid var(--tint-line);
		box-shadow: 0 0.3rem 0.75rem rgba(122, 84, 52, 0.08);
		transition:
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.hb-tile:hover .hb-art {
		transform: translateY(-3px) rotate(-1deg);
		box-shadow: 0 0.55rem 1.05rem rgba(122, 84, 52, 0.15);
	}
	.hb-art > :global(.gt) {
		position: absolute;
		inset: 0.7rem;
	}
	.hb-badge {
		position: absolute;
		top: 0.4rem;
		right: 0.45rem;
		padding: 0.12rem 0.42rem;
		border-radius: 999px;
		background: var(--honey);
		color: #4a342e;
		font-size: 0.64rem;
		font-weight: 800;
		line-height: 1.4;
	}
	.hb-name {
		text-align: center;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1.16;
		color: var(--ink);
		min-height: 2.1em;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.hb-bar {
		display: block;
		height: 0.3rem;
		margin: 0 0.55rem;
		border-radius: 999px;
		background: #ead9bd;
		overflow: hidden;
	}
	.hb-bar.empty {
		background: transparent;
	}
	.hb-bar i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--honey);
	}

	@media (min-width: 30rem) {
		.hb-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.9rem 0.8rem;
		}
		.hb-name {
			font-size: 0.98rem;
		}
	}
	@media (min-width: 44rem) {
		.hb-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	@media (min-width: 56rem) {
		.hb-grid {
			grid-template-columns: repeat(6, minmax(0, 1fr));
		}
		.hb-art {
			border-radius: 1.6rem;
			padding: 0.85rem;
		}
	}
</style>
