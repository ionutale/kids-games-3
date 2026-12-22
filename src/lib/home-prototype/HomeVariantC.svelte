<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage variant C: "Five rooms".
	 * Landing = hero + five big room doors (one per area) with progress; tapping
	 * a room opens its games as comfortable large cards with a back button.
	 */
	import { localizeHref } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import GameThumb from './GameThumb.svelte';
	import { AREAS, AREA_NAME_KEY, GAMES, type AreaId, type HomeGame } from './games';
	import { AREA_GLYPH, areaStats, continueGame, gameDesc, gameName, msg } from './copy';

	type Locale = 'it' | 'ro' | 'en' | 'de';
	let { cleared, locale }: { cleared: Record<string, number>; locale: Locale } = $props();

	const ROOM_SAMPLES: Record<AreaId, string[]> = {
		numbers: ['count-fruit', 'missing', 'money-coins'],
		letters: ['letters', 'spell-word', 'blend-sounds'],
		logic: ['color-shapes', 'jigsaw', 'follow-path'],
		world: ['seasons', 'animal-homes', 'map-places'],
		daily: ['wash-hands', 'feelings', 'healthy-choice']
	};

	let room = $state<AreaId | null>(null);

	const href = (game: HomeGame) => localizeHref(game.path, { locale });
	const areaName = (area: AreaId) => msg(AREA_NAME_KEY[area]);
	const gamesOf = (area: AreaId) => GAMES.filter((game) => game.area === area);
	const samplesOf = (area: AreaId) =>
		ROOM_SAMPLES[area]
			.map((id) => GAMES.find((game) => game.id === id))
			.filter((game): game is HomeGame => !!game);
	const cont = $derived(continueGame(GAMES, cleared));
	const stats = (area: AreaId) => areaStats(GAMES, area, cleared);
	const roomCont = $derived(room && cont && cont.area === room ? cont : null);

	/** Switches the visible room and returns to the top of the new view. */
	function showRoom(next: AreaId | null): void {
		room = next;
		if (typeof window !== 'undefined') {
			requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
		}
	}
</script>

{#snippet pips(done: number)}
	<span class="hc-pips" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
			<i class:full={i < done}></i>
		{/each}
	</span>
{/snippet}

<div class="home-c">
	{#if room === null}
		<!-- ── Landing: five rooms ─────────────────────────────────────────── -->
		<header class="hc-hero">
			<span class="hc-hero-sun" aria-hidden="true"><LumiSun size="5.6rem" /></span>
			<h1>Lumi</h1>
			<p>{m.tagline()}</p>
		</header>

		{#if cont}
			{@const done = cleared[cont.id] ?? 0}
			<a class="hc-continue" href={href(cont)}>
				<span class="hc-continue-art" data-area={cont.area}>
					<GameThumb thumb={cont.thumb} />
				</span>
				<span class="hc-continue-copy">
					<span class="hc-continue-kicker">{m.continuePlaying()}</span>
					<span class="hc-continue-name">{gameName(cont)}</span>
				</span>
				<span class="hc-continue-side">
					{@render pips(done)}
					<span class="hc-progress-text">{m.progress({ done })}</span>
				</span>
			</a>
		{/if}

		<h2 class="hc-prompt">{msg('homeproto_choose_room')}</h2>

		<div class="hc-rooms">
			{#each AREAS as area (area)}
				{@const s = stats(area)}
				<button
					class="hc-room"
					type="button"
					data-area={area}
					data-room={area}
					onclick={() => showRoom(area)}
				>
					<span class="hc-room-art" aria-hidden="true">
						{#each samplesOf(area) as sample, index (sample.id)}
							<span class="hc-room-sample hc-room-sample-{index + 1}">
								<GameThumb thumb={sample.thumb} />
							</span>
						{/each}
					</span>
					<span class="hc-room-body">
						<span class="hc-room-name">
							<span class="hc-room-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
							{areaName(area)}
						</span>
						<span class="hc-room-meta">
							{msg('homeproto_games', { n: s.games })} · {msg('homeproto_levels', {
								done: s.done,
								total: s.total
							})}
						</span>
						<span class="hc-room-bar" aria-hidden="true">
							<i style={`width:${Math.round((s.done / s.total) * 100)}%`}></i>
						</span>
					</span>
					<span class="hc-room-arrow" aria-hidden="true">→</span>
				</button>
			{/each}
		</div>
	{:else}
		<!-- ── Room view: one area's games ─────────────────────────────────── -->
		{@const area = room}
		{@const s = stats(area)}
		<header class="hc-roomhead" data-area={area}>
			<div class="hc-roomhead-row">
				<button class="hc-back" type="button" onclick={() => showRoom(null)}>
					← {msg('homeproto_rooms')}
				</button>
				<span class="hc-roomhead-count">
					{msg('homeproto_levels', { done: s.done, total: s.total })}
				</span>
			</div>
			<div class="hc-roomhead-title">
				<span class="hc-roomhead-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
				<h1>{areaName(area)}</h1>
				<span class="hc-roomhead-games">{msg('homeproto_games', { n: s.games })}</span>
			</div>
			<nav class="hc-switch" aria-label={m.allAreas()}>
				{#each AREAS as other (other)}
					<button
						class="hc-switch-pill"
						class:active={other === area}
						type="button"
						aria-pressed={other === area}
						onclick={() => showRoom(other)}
					>
						{areaName(other)}
					</button>
				{/each}
			</nav>
		</header>

		{#if roomCont}
			{@const done = cleared[roomCont.id] ?? 0}
			<a class="hc-continue" href={href(roomCont)}>
				<span class="hc-continue-art" data-area={roomCont.area}>
					<GameThumb thumb={roomCont.thumb} />
				</span>
				<span class="hc-continue-copy">
					<span class="hc-continue-kicker">{m.continuePlaying()}</span>
					<span class="hc-continue-name">{gameName(roomCont)}</span>
				</span>
				<span class="hc-continue-side">
					{@render pips(done)}
					<span class="hc-progress-text">{m.progress({ done })}</span>
				</span>
			</a>
		{/if}

		<div class="hc-list">
			{#each gamesOf(area) as game (game.id)}
				{@const done = cleared[game.id] ?? 0}
				<a class="hc-card" href={href(game)}>
					<span class="hc-thumb" data-area={area}>
						<GameThumb thumb={game.thumb} />
					</span>
					<span class="hc-card-body">
						<span class="hc-card-name">{gameName(game)}</span>
						<span class="hc-card-desc">{gameDesc(game)}</span>
						<span class="hc-card-meta">
							{@render pips(done)}
							<span class="hc-progress-text">{m.progress({ done })}</span>
						</span>
					</span>
					<span class="hc-play">{m.play()}</span>
				</a>
			{/each}
		</div>
	{/if}
</div>

<style>
	.home-c {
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

	/* ── Landing hero ─────────────────────────────────────────────────────── */
	.hc-hero {
		text-align: center;
		margin: 0.9rem 0 1.1rem;
	}
	.hc-hero-sun {
		display: block;
		width: 5.6rem;
		height: 5.6rem;
		margin: 0 auto 0.35rem;
	}
	.hc-hero h1 {
		margin: 0;
		font-size: 2.7rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.hc-hero p {
		margin: 0.4rem 0 0;
		font-size: 1.05rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.hc-continue {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin: 0 auto 1rem;
		max-width: 34rem;
		padding: 0.6rem 0.9rem;
		border-radius: 1.35rem;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.1);
		color: var(--ink);
		text-decoration: none;
	}
	.hc-continue-art {
		flex: none;
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 3.4rem;
		padding: 0.3rem;
		border-radius: 1rem;
		background: #fffdf7;
	}
	.hc-continue-art {
		position: relative;
	}
	.hc-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1 1 auto;
	}
	.hc-continue-kicker {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.hc-continue-name {
		font-size: 1.18rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.hc-continue-side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.2rem;
		flex: none;
	}
	.hc-pips {
		display: inline-flex;
		gap: 0.17rem;
	}
	.hc-pips i {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #ead9bd;
	}
	.hc-pips i.full {
		background: var(--honey);
	}
	.hc-progress-text {
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.15;
	}

	.hc-prompt {
		margin: 0.3rem 0 0.75rem;
		text-align: center;
		font-size: 1.2rem;
		font-weight: 800;
		color: var(--ink);
	}

	/* ── Room doors ───────────────────────────────────────────────────────── */
	.hc-rooms {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.85rem;
	}
	.hc-room {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		width: 100%;
		padding: 0.85rem 0.95rem 0.85rem 0.75rem;
		border-radius: 1.7rem;
		border: 2px solid var(--tint-line);
		background: var(--room-bg);
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.09);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.hc-room:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.6rem 1.2rem rgba(122, 84, 52, 0.15);
	}
	.hc-room-art {
		position: relative;
		flex: none;
		width: 5.4rem;
		height: 5rem;
	}
	.hc-room-sample {
		position: absolute;
		display: grid;
		place-items: center;
		width: 3.6rem;
		height: 3.6rem;
		padding: 0.35rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #fff;
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.16);
		overflow: hidden;
	}
	.hc-room-sample > :global(.gt) {
		position: absolute;
		inset: 0.3rem;
	}
	.hc-room-sample-1 {
		left: 0;
		top: 0.2rem;
		z-index: 2;
	}
	.hc-room-sample-2 {
		right: 0;
		top: 0;
	}
	.hc-room-sample-3 {
		left: 1.1rem;
		bottom: 0;
		z-index: 3;
		width: 3.1rem;
		height: 3.1rem;
	}
	.hc-room-body {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.hc-room-name {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
	}
	.hc-room-mark {
		display: grid;
		place-items: center;
		flex: none;
		width: 2rem;
		height: 2rem;
		border-radius: 0.7rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.8rem;
		font-weight: 800;
	}
	.hc-room-meta {
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.hc-room-bar {
		display: block;
		height: 0.4rem;
		margin-top: 0.15rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		overflow: hidden;
	}
	.hc-room-bar i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--honey);
	}
	.hc-room-arrow {
		flex: none;
		font-size: 1.3rem;
		font-weight: 800;
		color: var(--mark-ink);
	}

	/* ── Room view ────────────────────────────────────────────────────────── */
	.hc-roomhead {
		margin: 0.3rem 0 0.9rem;
		padding: 0.75rem 0.85rem 0.8rem;
		border-radius: 1.5rem;
		background: var(--room-bg);
		border: 2px solid var(--tint-line);
	}
	.hc-roomhead-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.4rem;
	}
	.hc-back {
		min-height: 2.75rem;
		padding: 0.25rem 0.85rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(255, 253, 247, 0.85);
		color: var(--ink);
		font: inherit;
		font-size: 0.9rem;
		font-weight: 800;
		cursor: pointer;
	}
	.hc-roomhead-count {
		font-size: 0.76rem;
		font-weight: 700;
		color: var(--ink-soft);
		text-align: right;
	}
	.hc-roomhead-title {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		flex-wrap: wrap;
	}
	.hc-roomhead-mark {
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.85rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.95rem;
		font-weight: 800;
		flex: none;
	}
	.hc-roomhead-title h1 {
		margin: 0;
		font-size: 1.75rem;
		line-height: 1.05;
		font-weight: 800;
		color: var(--ink);
	}
	.hc-roomhead-games {
		font-size: 0.82rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.hc-switch {
		display: flex;
		gap: 0.35rem;
		margin-top: 0.6rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.hc-switch::-webkit-scrollbar {
		display: none;
	}
	.hc-switch-pill {
		flex: none;
		min-height: 2.35rem;
		padding: 0.2rem 0.75rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(255, 253, 247, 0.8);
		color: var(--ink);
		font: inherit;
		font-size: 0.84rem;
		font-weight: 800;
		cursor: pointer;
	}
	.hc-switch-pill.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
	}

	.hc-list {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
	}
	.hc-card {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		padding: 0.65rem 0.8rem 0.65rem 0.65rem;
		border-radius: 1.45rem;
		background: var(--card);
		border: 2px solid var(--line);
		box-shadow: 0 0.3rem 0.8rem rgba(122, 84, 52, 0.08);
		color: var(--ink);
		text-decoration: none;
		transition:
			transform 150ms ease,
			border-color 150ms ease;
	}
	.hc-card:hover {
		transform: translateY(-2px);
		border-color: #e7c48f;
	}
	.hc-thumb {
		position: relative;
		flex: none;
		width: 4.7rem;
		height: 4.7rem;
		border-radius: 1.1rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.hc-thumb > :global(.gt) {
		position: absolute;
		inset: 0.52rem;
	}
	.hc-card-body {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.hc-card-name {
		font-size: 1.1rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.hc-card-desc {
		font-size: 0.82rem;
		font-weight: 500;
		line-height: 1.3;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.hc-card-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.45rem;
		margin-top: 0.2rem;
	}
	.hc-play {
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
		.hc-rooms {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.hc-room:last-child {
			grid-column: 1 / -1;
		}
		.hc-room {
			padding: 1rem 1.1rem 1rem 0.9rem;
		}
		.hc-room-art {
			width: 6.2rem;
			height: 5.6rem;
		}
		.hc-room-sample {
			width: 4.1rem;
			height: 4.1rem;
		}
		.hc-room-sample-3 {
			width: 3.5rem;
			height: 3.5rem;
		}
		.hc-room-name {
			font-size: 1.6rem;
		}
		.hc-thumb {
			width: 5.6rem;
			height: 5.6rem;
		}
		.hc-card-name {
			font-size: 1.22rem;
		}
		.hc-card-desc {
			font-size: 0.9rem;
		}
		.hc-list {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: stretch;
		}
		.hc-card {
			align-items: flex-start;
		}
		.hc-play {
			align-self: center;
		}
	}

	@media (max-width: 26rem) {
		.hc-play {
			padding: 0.3rem 0.7rem;
			font-size: 0.86rem;
		}
		.hc-continue-side {
			display: none;
		}
	}
</style>
