<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage round 2: iteration B of "Five rooms".
	 * "One-tap room tabs": no separate landing. A compact hero + Continue pill
	 * sit above a sticky row of five room tabs; the selected room's games show
	 * right below. It opens on the room of the in-progress game (or Numbers).
	 */
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import GameThumb from './GameThumb.svelte';
	import { AREAS, AREA_NAME_KEY, GAMES, type AreaId, type HomeGame } from './games';
	import { AREA_GLYPH, areaStats, continueGame, gameDesc, gameName, msg } from './copy';

	type Locale = 'it' | 'ro' | 'en' | 'de';
	let { cleared, locale }: { cleared: Record<string, number>; locale: Locale } = $props();

	let picked = $state<AreaId | null>(null);

	const href = (game: HomeGame) => localizeHref(game.path, { locale });
	const areaName = (area: AreaId) => msg(AREA_NAME_KEY[area]);
	const gamesOf = (area: AreaId) => GAMES.filter((game) => game.area === area);
	const cont = $derived(continueGame(GAMES, cleared));
	// Start in the room the child was last playing, else Numbers.
	const active = $derived<AreaId>(picked ?? (cont ? cont.area : 'numbers'));
	const stats = (area: AreaId) => areaStats(GAMES, area, cleared);

	// Keep the active tab visible when the row scrolls horizontally on mobile.
	let tabsEl = $state<HTMLElement | undefined>(undefined);
	const tabEls: Partial<Record<AreaId, HTMLElement>> = {};
	$effect(() => {
		const area = active;
		const bar = tabsEl;
		const tab = area ? tabEls[area] : undefined;
		if (!bar || !tab) return;
		const target = tab.offsetLeft - (bar.clientWidth - tab.clientWidth) / 2;
		bar.scrollTo({ left: Math.max(0, target), behavior: 'auto' });
	});
</script>

{#snippet pips(done: number)}
	<span class="pb-pips" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
			<i class:full={i < done}></i>
		{/each}
	</span>
{/snippet}

<div class="home-b">
	<header class="pb-top">
		<div class="pb-brand">
			<span class="pb-sun" aria-hidden="true"><LumiSun size="2.8rem" /></span>
			<div>
				<h1>Lumi</h1>
				<p>{m.tagline()}</p>
			</div>
		</div>
		{#if cont}
			{@const done = cleared[cont.id] ?? 0}
			<a class="pb-continue" href={href(cont)}>
				<span class="pb-continue-art" data-area={cont.area}>
					<GameThumb thumb={cont.thumb} />
				</span>
				<span class="pb-continue-copy">
					<span class="pb-continue-kicker">{m.continuePlaying()}</span>
					<span class="pb-continue-name">{gameName(cont)}</span>
				</span>
				<span class="pb-continue-count">{done}/10</span>
			</a>
		{/if}
	</header>

	<nav class="pb-tabs" aria-label={m.allAreas()} bind:this={tabsEl}>
		{#each AREAS as area (area)}
			{@const s = stats(area)}
			<button
				class="pb-tab"
				class:active={active === area}
				type="button"
				data-area={area}
				data-room={area}
				aria-pressed={active === area}
				bind:this={tabEls[area]}
				onclick={() => (picked = area)}
			>
				<span class="pb-tab-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
				<span class="pb-tab-copy">
					<span class="pb-tab-name">{areaName(area)}</span>
					<span class="pb-tab-count">{msg('homeproto_games', { n: s.games })}</span>
				</span>
				<span class="pb-tab-bar" aria-hidden="true">
					<i style={`width:${Math.round((s.done / s.total) * 100)}%`}></i>
				</span>
			</button>
		{/each}
	</nav>

	<section class="pb-panel" data-area={active} aria-labelledby="pb-room-title">
		<header class="pb-panel-head">
			<span class="pb-panel-mark" aria-hidden="true">{AREA_GLYPH[active]}</span>
			<div class="pb-panel-title">
				<h2 id="pb-room-title">{areaName(active)}</h2>
				<span class="pb-panel-meta">
					{msg('homeproto_levels', {
						done: stats(active).done,
						total: stats(active).total
					})}
				</span>
			</div>
		</header>

		<div class="pb-list">
			{#each gamesOf(active) as game (game.id)}
				{@const done = cleared[game.id] ?? 0}
				<a class="pb-card" href={href(game)}>
					<span class="pb-thumb">
						<GameThumb thumb={game.thumb} />
					</span>
					<span class="pb-card-body">
						<span class="pb-card-name">{gameName(game)}</span>
						<span class="pb-card-desc">{gameDesc(game)}</span>
						<span class="pb-card-meta">
							{@render pips(done)}
							<span class="pb-progress-text">{m.progress({ done })}</span>
						</span>
					</span>
					<span class="pb-play">{m.play()}</span>
				</a>
			{/each}
		</div>
	</section>
</div>

<style>
	.home-b {
		padding-bottom: 6rem;
	}

	[data-area='numbers'] {
		--tint: #fff1d6;
		--tint-line: #f1d6a6;
		--mark-bg: #fde3b4;
		--mark-ink: #8a5a15;
		--room-bg: linear-gradient(135deg, #fff7e6, #ffe8bf);
	}
	[data-area='letters'] {
		--tint: #e6f2fd;
		--tint-line: #c4def4;
		--mark-bg: #cfe7fa;
		--mark-ink: #2f6c99;
		--room-bg: linear-gradient(135deg, #f0f8ff, #d4eafb);
	}
	[data-area='logic'] {
		--tint: #efe8fc;
		--tint-line: #d6c8f1;
		--mark-bg: #e0d3f8;
		--mark-ink: #5e479c;
		--room-bg: linear-gradient(135deg, #f7f2ff, #e4d7fb);
	}
	[data-area='world'] {
		--tint: #e7f4e2;
		--tint-line: #c6e1bd;
		--mark-bg: #cfe9c5;
		--mark-ink: #3f7a44;
		--room-bg: linear-gradient(135deg, #f2fbee, #d5eecd);
	}
	[data-area='daily'] {
		--tint: #fdeae7;
		--tint-line: #f4cbc6;
		--mark-bg: #fad4cf;
		--mark-ink: #b34a44;
		--room-bg: linear-gradient(135deg, #fff4f2, #fbdcd7);
	}

	/* ── Compact hero + continue ──────────────────────────────────────────── */
	.pb-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem 1rem;
		flex-wrap: wrap;
		margin: 0.3rem 0 0.8rem;
	}
	.pb-brand {
		display: flex;
		align-items: center;
		gap: 0.65rem;
	}
	.pb-sun {
		flex: none;
		display: block;
		width: 2.8rem;
		height: 2.8rem;
	}
	.pb-brand h1 {
		margin: 0;
		font-size: 1.85rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.pb-brand p {
		margin: 0.15rem 0 0;
		font-size: 0.86rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.pb-continue {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		max-width: 100%;
		min-height: 2.9rem;
		padding: 0.3rem 0.85rem 0.3rem 0.35rem;
		border-radius: 999px;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		color: var(--ink);
		text-decoration: none;
	}
	.pb-continue-art {
		position: relative;
		flex: none;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #fffdf7;
		overflow: hidden;
	}
	.pb-continue-art > :global(.gt) {
		position: absolute;
		inset: 0.24rem;
	}
	.pb-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.15;
	}
	.pb-continue-kicker {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.pb-continue-name {
		font-size: 0.95rem;
		font-weight: 800;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 10.5rem;
	}
	.pb-continue-count {
		flex: none;
		font-size: 0.74rem;
		font-weight: 800;
		color: #9a6414;
	}

	/* ── Sticky room tabs ─────────────────────────────────────────────────── */
	.pb-tabs {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		gap: 0.45rem;
		margin: 0 -0.4rem 0.85rem;
		padding: 0.5rem 0.4rem;
		overflow-x: auto;
		scrollbar-width: none;
		background: rgba(255, 247, 236, 0.92);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-radius: 0 0 1.2rem 1.2rem;
	}
	.pb-tabs::-webkit-scrollbar {
		display: none;
	}
	.pb-tab {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 3.1rem;
		padding: 0.35rem 0.85rem 0.45rem 0.5rem;
		border-radius: 1.1rem;
		border: 2px solid var(--tint-line);
		background: var(--tint);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
		overflow: hidden;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease;
	}
	.pb-tab:hover {
		transform: translateY(-1px);
	}
	.pb-tab.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
		box-shadow: 0 0.3rem 0.7rem rgba(74, 52, 46, 0.25);
	}
	.pb-tab-mark {
		display: grid;
		place-items: center;
		flex: none;
		width: 2rem;
		height: 2rem;
		border-radius: 0.7rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.78rem;
		font-weight: 800;
	}
	.pb-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.1;
		min-width: 0;
	}
	.pb-tab-name {
		font-size: 0.92rem;
		font-weight: 800;
		white-space: nowrap;
	}
	.pb-tab-count {
		font-size: 0.64rem;
		font-weight: 700;
		opacity: 0.72;
		white-space: nowrap;
	}
	.pb-tab-bar {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.24rem;
		background: rgba(255, 255, 255, 0.35);
	}
	.pb-tab-bar i {
		display: block;
		height: 100%;
		background: var(--honey);
	}

	/* ── Room panel ───────────────────────────────────────────────────────── */
	.pb-panel {
		margin: 0 0 1rem;
		padding: 0.8rem 0.85rem 0.95rem;
		border-radius: 1.6rem;
		background: var(--room-bg);
		border: 2px solid var(--tint-line);
	}
	.pb-panel-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: 0 0 0.75rem;
	}
	.pb-panel-mark {
		display: grid;
		place-items: center;
		flex: none;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.85rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.95rem;
		font-weight: 800;
	}
	.pb-panel-title {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.pb-panel-title h2 {
		margin: 0;
		font-size: 1.6rem;
		line-height: 1.05;
		font-weight: 800;
		color: var(--ink);
	}
	.pb-panel-meta {
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.pb-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.65rem;
	}
	.pb-card {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		padding: 0.6rem 0.75rem 0.6rem 0.6rem;
		border-radius: 1.35rem;
		background: var(--card);
		border: 2px solid var(--line);
		box-shadow: 0 0.3rem 0.75rem rgba(122, 84, 52, 0.08);
		color: var(--ink);
		text-decoration: none;
		transition:
			transform 150ms ease,
			border-color 150ms ease;
	}
	.pb-card:hover {
		transform: translateY(-2px);
		border-color: #e7c48f;
	}
	.pb-thumb {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 4.6rem;
		border-radius: 1.1rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.pb-thumb > :global(.gt) {
		position: absolute;
		inset: 0.45rem;
	}
	.pb-card-body {
		display: flex;
		flex-direction: column;
		gap: 0.14rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pb-card-name {
		font-size: 1.08rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.pb-card-desc {
		font-size: 0.81rem;
		font-weight: 500;
		line-height: 1.3;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pb-card-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.45rem;
		margin-top: 0.15rem;
	}
	.pb-pips {
		display: inline-flex;
		gap: 0.16rem;
	}
	.pb-pips i {
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #ead9bd;
	}
	.pb-pips i.full {
		background: var(--honey);
	}
	.pb-progress-text {
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.15;
	}
	.pb-play {
		flex: none;
		display: grid;
		place-items: center;
		min-height: 2.8rem;
		padding: 0.3rem 0.95rem;
		border-radius: 999px;
		background: var(--honey);
		color: #4a342e;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0 #d98d12;
	}

	@media (min-width: 44rem) {
		.pb-tabs {
			overflow: visible;
		}
		.pb-tab {
			flex: 1 1 0;
			min-width: 0;
		}
		.pb-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.pb-thumb {
			width: 5.4rem;
			height: 5.4rem;
		}
		.pb-card-name {
			font-size: 1.2rem;
		}
		.pb-card-desc {
			font-size: 0.9rem;
		}
		.pb-panel {
			padding: 1rem 1.05rem 1.1rem;
		}
		.pb-panel-title h2 {
			font-size: 1.85rem;
		}
	}

	@media (max-width: 26rem) {
		.pb-play {
			padding: 0.3rem 0.7rem;
			font-size: 0.86rem;
		}
		.pb-tab-count {
			display: none;
		}
		.pb-tab {
			gap: 0.36rem;
			min-height: 2.9rem;
			padding: 0.3rem 0.7rem 0.4rem 0.42rem;
		}
		.pb-tab-mark {
			width: 1.8rem;
			height: 1.8rem;
			font-size: 0.72rem;
		}
		.pb-tab-name {
			font-size: 0.86rem;
		}
	}
</style>
