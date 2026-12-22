<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage variant A: "Sunny shelves".
	 * Compact hero + search, sticky area tabs, one horizontal shelf per area
	 * (wrapping grid on desktop), big art cards with progress pips.
	 */
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import GameThumb from './GameThumb.svelte';
	import { AREAS, AREA_NAME_KEY, GAMES, type AreaId, type HomeGame } from './games';
	import { AREA_GLYPH, continueGame, gameDesc, gameName, msg } from './copy';

	type Locale = 'it' | 'ro' | 'en' | 'de';
	let { cleared, locale }: { cleared: Record<string, number>; locale: Locale } = $props();

	let filter = $state<AreaId | 'all'>('all');
	let query = $state('');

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
	const needle = $derived(query.trim().toLowerCase());
	const results = $derived.by(() => {
		if (!needle) return [];
		return GAMES.filter((game) =>
			`${gameName(game)} ${gameDesc(game)}`.toLowerCase().includes(needle)
		);
	});
	const cont = $derived(continueGame(GAMES, cleared));
</script>

{#snippet pips(done: number)}
	<span class="ha-pips" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
			<i class:full={i < done}></i>
		{/each}
	</span>
{/snippet}

{#snippet card(game: HomeGame)}
	{@const done = cleared[game.id] ?? 0}
	<a class="ha-card" href={href(game)}>
		<span class="ha-thumb" data-area={game.area}>
			<span class="ha-art"><GameThumb thumb={game.thumb} /></span>
		</span>
		<span class="ha-card-body">
			<span class="ha-name">{gameName(game)}</span>
			<span class="ha-desc">{gameDesc(game)}</span>
			<span class="ha-meta">
				{@render pips(done)}
				<span class="ha-progress-text">{m.progress({ done })}</span>
			</span>
		</span>
	</a>
{/snippet}

<div class="home-a">
	<header class="ha-top">
		<div class="ha-hero">
			<span class="ha-sun" aria-hidden="true"><LumiSun size="4.4rem" /></span>
			<div class="ha-hero-copy">
				<h1>Lumi</h1>
				<p>{m.tagline()}</p>
			</div>
		</div>
		<label class="ha-search">
			<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20">
				<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.4" />
				<path
					d="M15.5 15.5 L21 21"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
				/>
			</svg>
			<input
				type="search"
				placeholder={msg('homeproto_find_ph')}
				aria-label={msg('homeproto_find')}
				bind:value={query}
			/>
		</label>
	</header>

	{#if cont && !needle}
		{@const done = cleared[cont.id] ?? 0}
		<a class="ha-continue" href={href(cont)}>
			<span class="ha-continue-art" data-area={cont.area}>
				<GameThumb thumb={cont.thumb} />
			</span>
			<span class="ha-continue-copy">
				<span class="ha-continue-kicker">{m.continuePlaying()}</span>
				<span class="ha-continue-name">{gameName(cont)}</span>
			</span>
			<span class="ha-continue-side">
				{@render pips(done)}
				<span class="ha-progress-text">{m.progress({ done })}</span>
			</span>
			<span class="ha-continue-go" aria-hidden="true">→</span>
		</a>
	{/if}

	<nav class="ha-tabs" aria-label={m.allAreas()}>
		<button
			class="ha-tab"
			class:active={filter === 'all'}
			type="button"
			aria-pressed={filter === 'all'}
			onclick={() => (filter = 'all')}
		>
			{m.allAreas()}
			<span class="ha-tab-count">{GAMES.length}</span>
		</button>
		{#each AREAS as area (area)}
			<button
				class="ha-tab"
				class:active={filter === area}
				type="button"
				aria-pressed={filter === area}
				onclick={() => (filter = area)}
			>
				<span class="ha-tab-mark" data-area={area} aria-hidden="true">{AREA_GLYPH[area]}</span>
				{areaName(area)}
				<span class="ha-tab-count">{byArea.get(area)?.length ?? 0}</span>
			</button>
		{/each}
	</nav>

	{#if needle}
		<section class="ha-results" aria-live="polite">
			<h2 class="ha-results-head">
				{msg('homeproto_results', { n: results.length })}
			</h2>
			{#if results.length === 0}
				<div class="ha-empty">
					<span class="ha-empty-art" aria-hidden="true"><BunnyFace emotion="sad" /></span>
					<p>{msg('homeproto_noresults')}</p>
				</div>
			{:else}
				<div class="ha-grid">
					{#each results as game (game.id)}
						{@render card(game)}
					{/each}
				</div>
			{/if}
		</section>
	{:else}
		{#each visibleAreas as area (area)}
			<section class="ha-shelf" aria-labelledby={`ha-shelf-${area}`}>
				<div class="ha-shelf-head">
					<span class="ha-shelf-mark" data-area={area} aria-hidden="true">{AREA_GLYPH[area]}</span>
					<h2 id={`ha-shelf-${area}`}>{areaName(area)}</h2>
					<span class="ha-shelf-count">
						{msg('homeproto_games', { n: byArea.get(area)?.length ?? 0 })}
					</span>
				</div>
				<div class="ha-row">
					{#each byArea.get(area) ?? [] as game (game.id)}
						{@render card(game)}
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</div>

<style>
	.home-a {
		padding-bottom: 6rem;
	}

	/* ── Hero + search ────────────────────────────────────────────────────── */
	.ha-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem 1.5rem;
		flex-wrap: wrap;
		margin: 0.4rem 0 1rem;
	}
	.ha-hero {
		display: flex;
		align-items: center;
		gap: 0.85rem;
	}
	.ha-sun {
		flex: none;
		width: 4.4rem;
		height: 4.4rem;
		display: block;
	}
	.ha-hero-copy h1 {
		margin: 0;
		font-size: 2.3rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.ha-hero-copy p {
		margin: 0.3rem 0 0;
		font-size: 0.98rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.ha-search {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex: 1 1 14rem;
		max-width: 21rem;
		min-height: 3rem;
		padding: 0 1rem;
		border-radius: 999px;
		background: var(--card);
		border: 2px solid var(--line);
		color: var(--ink-soft);
		box-shadow: 0 0.25rem 0.7rem rgba(122, 84, 52, 0.08);
	}
	.ha-search:focus-within {
		border-color: var(--honey);
		box-shadow: 0 0 0 0.25rem rgba(245, 166, 35, 0.22);
	}
	.ha-search svg {
		flex: none;
	}
	.ha-search input {
		flex: 1 1 auto;
		min-width: 0;
		height: 2.8rem;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		font-size: 1rem;
		font-weight: 600;
		color: var(--ink);
	}
	.ha-search input::placeholder {
		color: var(--ink-soft);
		opacity: 0.85;
	}

	/* ── Continue strip ───────────────────────────────────────────────────── */
	.ha-continue {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		margin: 0 0 0.9rem;
		padding: 0.65rem 0.95rem;
		border-radius: 1.35rem;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.1);
		color: var(--ink);
		text-decoration: none;
	}
	.ha-continue:hover {
		transform: translateY(-1px);
	}
	.ha-continue-art {
		flex: none;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		padding: 0.3rem;
		border-radius: 1rem;
		background: #fffdf7;
		border: 2px solid rgba(255, 255, 255, 0.7);
	}
	.ha-continue-art {
		position: relative;
	}
	.ha-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1 1 auto;
	}
	.ha-continue-kicker {
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.ha-continue-name {
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.ha-continue-side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.2rem;
		flex: none;
	}
	.ha-continue-go {
		flex: none;
		font-size: 1.3rem;
		font-weight: 800;
		color: #9a6414;
	}

	/* ── Sticky tabs ──────────────────────────────────────────────────────── */
	.ha-tabs {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		gap: 0.45rem;
		margin: 0 -0.4rem 0.9rem;
		padding: 0.55rem 0.4rem;
		overflow-x: auto;
		scrollbar-width: none;
		background: rgba(255, 247, 236, 0.9);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-radius: 0 0 1.1rem 1.1rem;
	}
	.ha-tabs::-webkit-scrollbar {
		display: none;
	}
	.ha-tab {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 2.75rem;
		padding: 0.3rem 0.85rem;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--card);
		color: var(--ink);
		font: inherit;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}
	.ha-tab:hover {
		border-color: #e7c48f;
	}
	.ha-tab.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
	}
	.ha-tab-mark {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		font-size: 0.78rem;
		font-weight: 800;
	}
	.ha-tab-count {
		font-size: 0.78rem;
		font-weight: 700;
		opacity: 0.65;
	}

	/* ── Area tint tokens ─────────────────────────────────────────────────── */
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

	/* ── Shelves ──────────────────────────────────────────────────────────── */
	.ha-shelf {
		margin: 0 0 1.35rem;
	}
	.ha-shelf-head {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		margin: 0 0 0.6rem;
	}
	.ha-shelf-mark {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 0.8rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.9rem;
		font-weight: 800;
		flex: none;
	}
	.ha-shelf-head h2 {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.1;
	}
	.ha-shelf-count {
		margin-left: auto;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink-soft);
		white-space: nowrap;
	}

	.ha-row {
		display: flex;
		gap: 0.8rem;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scroll-padding: 0.2rem;
		padding: 0.2rem 0.15rem 0.75rem;
		margin: 0 -0.15rem;
		scrollbar-width: thin;
	}
	.ha-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.6rem, 1fr));
		gap: 0.9rem;
	}

	/* ── Cards ────────────────────────────────────────────────────────────── */
	.ha-card {
		flex: 0 0 9.9rem;
		scroll-snap-align: start;
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		padding: 0.6rem 0.6rem 0.7rem;
		border-radius: 1.35rem;
		background: var(--card);
		border: 2px solid var(--line);
		box-shadow: 0 0.3rem 0.8rem rgba(122, 84, 52, 0.08);
		color: var(--ink);
		text-decoration: none;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease,
			border-color 150ms ease;
	}
	.ha-card:hover {
		transform: translateY(-3px);
		border-color: #e7c48f;
		box-shadow: 0 0.55rem 1.1rem rgba(122, 84, 52, 0.14);
	}
	.ha-thumb {
		position: relative;
		align-self: center;
		width: 100%;
		max-width: 7.2rem;
		aspect-ratio: 1;
		border-radius: 1rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.ha-art {
		position: absolute;
		inset: 0.55rem;
		display: block;
	}
	.ha-card-body {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.ha-name {
		font-size: 1rem;
		font-weight: 800;
		line-height: 1.15;
		color: var(--ink);
	}
	.ha-desc {
		font-size: 0.78rem;
		font-weight: 500;
		line-height: 1.28;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.ha-meta {
		display: flex;
		flex-direction: column;
		gap: 0.18rem;
		margin-top: auto;
		padding-top: 0.25rem;
	}
	.ha-pips {
		display: inline-flex;
		gap: 0.18rem;
	}
	.ha-pips i {
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #ead9bd;
	}
	.ha-pips i.full {
		background: var(--honey);
	}
	.ha-progress-text {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.15;
	}

	/* ── Search results ───────────────────────────────────────────────────── */
	.ha-results-head {
		margin: 0.2rem 0 0.7rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--ink-soft);
	}
	.ha-results .ha-card {
		flex: none;
	}
	.ha-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		padding: 1.4rem 1rem 1.8rem;
		text-align: center;
		color: var(--ink-soft);
		font-weight: 700;
	}
	.ha-empty-art {
		display: block;
		width: 5.5rem;
		height: 5.5rem;
		opacity: 0.9;
	}
	.ha-empty-art :global(svg) {
		width: 100%;
		height: 100%;
	}

	/* ── Desktop ──────────────────────────────────────────────────────────── */
	@media (min-width: 52rem) {
		.ha-top {
			margin: 0.6rem 0 1.1rem;
		}
		.ha-hero-copy h1 {
			font-size: 2.8rem;
		}
		.ha-hero-copy p {
			font-size: 1.08rem;
		}
		.ha-row {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
			overflow: visible;
			scroll-snap-type: none;
			padding-bottom: 0.25rem;
		}
		.ha-card {
			flex: none;
		}
		.ha-thumb {
			max-width: 8rem;
		}
	}

	@media (max-width: 30rem) {
		.ha-search {
			max-width: none;
			flex-basis: 100%;
		}
		.ha-continue-side {
			display: none;
		}
	}
</style>
