<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage round 2: iteration A of "Five rooms".
	 * "Sunny playhouse": landing = five tall picture-door rooms (art collage,
	 * awning, progress); room view = sticky room header + "Next up" spotlight
	 * card + compact 2-column list of the other games.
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
		world: ['what-time', 'seasons', 'animal-homes'],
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

	/** The room's most-progressed in-progress game, or else its first game. */
	const spotlight = $derived.by(() => {
		if (!room) return null;
		const inRoom =
			gamesOf(room)
				.filter((game) => {
					const done = cleared[game.id] ?? 0;
					return done >= 1 && done < 10;
				})
				.sort((a, b) => (cleared[b.id] ?? 0) - (cleared[a.id] ?? 0))[0] ?? null;
		if (inRoom) return { game: inRoom, inProgress: true };
		const first = gamesOf(room)[0];
		return first ? { game: first, inProgress: false } : null;
	});
	const others = $derived.by(() => {
		if (!room) return [];
		const list = gamesOf(room);
		return spotlight ? list.filter((game) => game.id !== spotlight.game.id) : list;
	});

	function showRoom(next: AreaId | null): void {
		room = next;
		if (typeof window !== 'undefined') {
			requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
		}
	}
</script>

{#snippet pips(done: number)}
	<span class="pa-pips" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
			<i class:full={i < done}></i>
		{/each}
	</span>
{/snippet}

<div class="home-a">
	{#if room === null}
		<!-- ── Landing: five picture doors ─────────────────────────────────── -->
		<header class="pa-hero">
			<span class="pa-hero-sun" aria-hidden="true"><LumiSun size="5.4rem" /></span>
			<h1>Lumi</h1>
			<p>{m.tagline()}</p>
		</header>

		{#if cont}
			{@const done = cleared[cont.id] ?? 0}
			<a class="pa-continue" href={href(cont)}>
				<span class="pa-continue-art" data-area={cont.area}>
					<GameThumb thumb={cont.thumb} />
				</span>
				<span class="pa-continue-copy">
					<span class="pa-continue-kicker">{m.continuePlaying()}</span>
					<span class="pa-continue-name">{gameName(cont)}</span>
				</span>
				<span class="pa-continue-side">
					{@render pips(done)}
					<span class="pa-progress-text">{m.progress({ done })}</span>
				</span>
			</a>
		{/if}

		<h2 class="pa-prompt">{msg('homeproto_choose_room')}</h2>

		<div class="pa-rooms">
			{#each AREAS as area (area)}
				{@const s = stats(area)}
				<button
					class="pa-door"
					type="button"
					data-area={area}
					data-room={area}
					onclick={() => showRoom(area)}
				>
					<span class="pa-awning" aria-hidden="true"></span>
					<span class="pa-door-art" aria-hidden="true">
						<span class="pa-collage">
							{#each samplesOf(area) as sample, index (sample.id)}
								<span class="pa-medal pa-medal-{index + 1}">
									<GameThumb thumb={sample.thumb} />
								</span>
							{/each}
						</span>
					</span>
					<span class="pa-door-body">
						<span class="pa-door-name">
							<span class="pa-door-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
							<span class="pa-door-label">{areaName(area)}</span>
						</span>
						<span class="pa-door-meta">
							{msg('homeproto_games', { n: s.games })} · {msg('homeproto_levels', {
								done: s.done,
								total: s.total
							})}
						</span>
						<span class="pa-door-bar" aria-hidden="true">
							<i style={`width:${Math.round((s.done / s.total) * 100)}%`}></i>
						</span>
					</span>
					<span class="pa-door-arrow" aria-hidden="true">→</span>
				</button>
			{/each}
		</div>
	{:else}
		<!-- ── Room view: spotlight + all games ────────────────────────────── -->
		{@const area = room}
		{@const s = stats(area)}
		<header class="pa-roomhead" data-area={area}>
			<div class="pa-roomhead-row">
				<button class="pa-back" type="button" onclick={() => showRoom(null)}>
					← {msg('homeproto_rooms')}
				</button>
				<span class="pa-roomhead-levels">
					{msg('homeproto_levels', { done: s.done, total: s.total })}
				</span>
			</div>
			<div class="pa-roomhead-title">
				<span class="pa-roomhead-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
				<h1>{areaName(area)}</h1>
				<span class="pa-roomhead-games">{msg('homeproto_games', { n: s.games })}</span>
			</div>
			<nav class="pa-switch" aria-label={m.allAreas()}>
				{#each AREAS as other (other)}
					<button
						class="pa-switch-pill"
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

		{#if spotlight}
			{@const done = cleared[spotlight.game.id] ?? 0}
			<a class="pa-spot" href={href(spotlight.game)} data-spotlight={spotlight.game.id}>
				<span class="pa-spot-kicker">
					{spotlight.inProgress ? m.continuePlaying() : msg('homeproto_start_here')}
				</span>
				<span class="pa-spot-inner">
					<span class="pa-spot-art" data-area={area}>
						<GameThumb thumb={spotlight.game.thumb} />
					</span>
					<span class="pa-spot-copy">
						<span class="pa-spot-name">{gameName(spotlight.game)}</span>
						<span class="pa-spot-desc">{gameDesc(spotlight.game)}</span>
						<span class="pa-spot-meta">
							{@render pips(done)}
							<span class="pa-progress-text">{m.progress({ done })}</span>
						</span>
					</span>
					<span class="pa-spot-play">{m.play()}</span>
				</span>
			</a>
		{/if}

		<h2 class="pa-listhead">
			{m.allGames()}
			<span class="pa-listcount">{others.length}</span>
		</h2>

		<div class="pa-list">
			{#each others as game (game.id)}
				{@const done = cleared[game.id] ?? 0}
				<a class="pa-card" href={href(game)}>
					<span class="pa-card-thumb" data-area={area}>
						<GameThumb thumb={game.thumb} />
					</span>
					<span class="pa-card-body">
						<span class="pa-card-name">{gameName(game)}</span>
						<span class="pa-card-desc">{gameDesc(game)}</span>
						<span class="pa-card-meta">
							{@render pips(done)}
							<span class="pa-progress-text">{m.progress({ done })}</span>
						</span>
					</span>
				</a>
			{/each}
		</div>
	{/if}
</div>

<style>
	.home-a {
		padding-bottom: 6rem;
	}

	[data-area='numbers'] {
		--tint: #fff1d6;
		--tint-line: #f1d6a6;
		--mark-bg: #fde3b4;
		--mark-ink: #8a5a15;
		--room-bg: linear-gradient(160deg, #fff8e9, #ffe7bd);
		--awning: #f8c878;
	}
	[data-area='letters'] {
		--tint: #e6f2fd;
		--tint-line: #c4def4;
		--mark-bg: #cfe7fa;
		--mark-ink: #2f6c99;
		--room-bg: linear-gradient(160deg, #f2f9ff, #d4e9fb);
		--awning: #9fd0f2;
	}
	[data-area='logic'] {
		--tint: #efe8fc;
		--tint-line: #d6c8f1;
		--mark-bg: #e0d3f8;
		--mark-ink: #5e479c;
		--room-bg: linear-gradient(160deg, #f8f3ff, #e2d4fb);
		--awning: #c5b0ef;
	}
	[data-area='world'] {
		--tint: #e7f4e2;
		--tint-line: #c6e1bd;
		--mark-bg: #cfe9c5;
		--mark-ink: #3f7a44;
		--room-bg: linear-gradient(160deg, #f3fbef, #d3eeca);
		--awning: #a8d79d;
	}
	[data-area='daily'] {
		--tint: #fdeae7;
		--tint-line: #f4cbc6;
		--mark-bg: #fad4cf;
		--mark-ink: #b34a44;
		--room-bg: linear-gradient(160deg, #fff5f3, #fbdbd6);
		--awning: #f5ada6;
	}

	/* ── Hero + continue ──────────────────────────────────────────────────── */
	.pa-hero {
		text-align: center;
		margin: 0.7rem 0 0.9rem;
	}
	.pa-hero-sun {
		display: block;
		width: 5.4rem;
		height: 5.4rem;
		margin: 0 auto 0.3rem;
	}
	.pa-hero h1 {
		margin: 0;
		font-size: 2.6rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.pa-hero p {
		margin: 0.4rem 0 0;
		font-size: 1.02rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.pa-continue {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin: 0 auto 0.9rem;
		max-width: 34rem;
		padding: 0.55rem 0.9rem;
		border-radius: 1.35rem;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.1);
		color: var(--ink);
		text-decoration: none;
	}
	.pa-continue-art {
		position: relative;
		flex: none;
		width: 3.3rem;
		height: 3.3rem;
		padding: 0.3rem;
		border-radius: 1rem;
		background: #fffdf7;
	}
	.pa-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pa-continue-kicker {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.pa-continue-name {
		font-size: 1.14rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.pa-continue-side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.2rem;
		flex: none;
	}
	.pa-pips {
		display: inline-flex;
		gap: 0.16rem;
	}
	.pa-pips i {
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #ead9bd;
	}
	.pa-pips i.full {
		background: var(--honey);
	}
	.pa-progress-text {
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.15;
	}

	.pa-prompt {
		margin: 0.4rem 0 0.7rem;
		text-align: center;
		font-size: 1.18rem;
		font-weight: 800;
		color: var(--ink);
	}

	/* ── Picture-door rooms ───────────────────────────────────────────────── */
	.pa-rooms {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
	}
	.pa-door {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		padding: 0;
		overflow: hidden;
		border-radius: 1.5rem;
		border: 2px solid var(--tint-line);
		background: var(--room-bg);
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.1);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.pa-door:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.6rem 1.2rem rgba(122, 84, 52, 0.16);
	}
	.pa-awning {
		display: block;
		height: 0.55rem;
		background: repeating-linear-gradient(
			90deg,
			var(--awning) 0 12px,
			rgba(255, 255, 255, 0.75) 12px 24px
		);
	}
	.pa-door-art {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 7.1rem;
		padding: 0.5rem 0.35rem 0.2rem;
	}
	.pa-collage {
		position: relative;
		width: 7.4rem;
		height: 5.5rem;
	}
	.pa-medal {
		position: absolute;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #fff;
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.16);
		overflow: hidden;
	}
	.pa-medal-1 {
		left: 0;
		top: 0.3rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 2;
	}
	.pa-medal-2 {
		right: 0;
		top: 0;
		width: 4.3rem;
		height: 4.3rem;
		z-index: 1;
	}
	.pa-medal-3 {
		left: 1.65rem;
		bottom: 0;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 3;
	}
	.pa-medal > :global(.gt) {
		position: absolute;
		inset: 0.3rem;
	}
	.pa-door-body {
		display: flex;
		flex-direction: column;
		gap: 0.22rem;
		padding: 0.1rem 0.7rem 0.7rem;
		min-width: 0;
	}
	.pa-door-name {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-width: 0;
	}
	.pa-door-mark {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 0.6rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.72rem;
		font-weight: 800;
	}
	.pa-door-label {
		font-size: 1.18rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
	}
	.pa-door-meta {
		font-size: 0.68rem;
		font-weight: 700;
		line-height: 1.25;
		color: var(--ink-soft);
	}
	.pa-door-bar {
		display: block;
		height: 0.34rem;
		margin-top: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.8);
		overflow: hidden;
	}
	.pa-door-bar i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--honey);
	}
	.pa-door-arrow {
		position: absolute;
		right: 0.45rem;
		top: 0.8rem;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
		color: var(--mark-ink);
		font-size: 0.92rem;
		font-weight: 800;
		box-shadow: 0 0.2rem 0.5rem rgba(90, 55, 20, 0.14);
	}

	/* Last door spans the full width on mobile as a horizontal card. */
	.pa-door:last-child {
		grid-column: 1 / -1;
		flex-direction: row;
		align-items: center;
		gap: 0.2rem;
		padding-right: 2.6rem;
	}
	.pa-door:last-child .pa-awning {
		position: absolute;
		inset: 0 0 auto 0;
	}
	.pa-door:last-child .pa-door-art {
		flex: none;
		width: 8rem;
		height: 6.4rem;
		padding-top: 0.8rem;
	}
	.pa-door:last-child .pa-door-body {
		flex: 1 1 auto;
		padding: 0.8rem 0 0.4rem;
	}
	.pa-door:last-child .pa-door-arrow {
		top: 50%;
		transform: translateY(-50%);
	}

	/* ── Room view ────────────────────────────────────────────────────────── */
	.pa-roomhead {
		position: sticky;
		top: 0;
		z-index: 20;
		margin: 0 -0.35rem 0.8rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.4rem;
		background: var(--room-bg);
		border: 2px solid var(--tint-line);
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.12);
	}
	.pa-roomhead-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.1rem;
	}
	.pa-back {
		min-height: 2.5rem;
		padding: 0.2rem 0.8rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.9);
		background: rgba(255, 253, 247, 0.85);
		color: var(--ink);
		font: inherit;
		font-size: 0.86rem;
		font-weight: 800;
		cursor: pointer;
	}
	.pa-roomhead-levels {
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--ink-soft);
		text-align: right;
	}
	.pa-roomhead-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.pa-roomhead-mark {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 0.8rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.86rem;
		font-weight: 800;
		flex: none;
	}
	.pa-roomhead-title h1 {
		margin: 0;
		font-size: 1.6rem;
		line-height: 1.05;
		font-weight: 800;
		color: var(--ink);
	}
	.pa-roomhead-games {
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.pa-switch {
		display: flex;
		gap: 0.32rem;
		margin-top: 0.45rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.pa-switch::-webkit-scrollbar {
		display: none;
	}
	.pa-switch-pill {
		flex: none;
		min-height: 2.1rem;
		padding: 0.15rem 0.7rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(255, 253, 247, 0.8);
		color: var(--ink);
		font: inherit;
		font-size: 0.8rem;
		font-weight: 800;
		cursor: pointer;
	}
	.pa-switch-pill.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
	}

	/* Spotlight card */
	.pa-spot {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		margin: 0 0 0.95rem;
		padding: 0.75rem 0.85rem 0.85rem;
		border-radius: 1.6rem;
		background: linear-gradient(130deg, #fffaf0, #fff1d2);
		border: 2px solid #f2d7a5;
		box-shadow: 0 0.45rem 1.1rem rgba(122, 84, 52, 0.13);
		color: var(--ink);
		text-decoration: none;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease;
	}
	.pa-spot:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.65rem 1.3rem rgba(122, 84, 52, 0.18);
	}
	.pa-spot-kicker {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.pa-spot-inner {
		display: flex;
		align-items: center;
		gap: 0.8rem;
	}
	.pa-spot-art {
		position: relative;
		flex: none;
		width: 5.1rem;
		height: 5.1rem;
		border-radius: 1.2rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.pa-spot-art > :global(.gt) {
		position: absolute;
		inset: 0.42rem;
	}
	.pa-spot-copy {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pa-spot-name {
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1.12;
	}
	.pa-spot-desc {
		font-size: 0.82rem;
		font-weight: 500;
		line-height: 1.3;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pa-spot-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.45rem;
		margin-top: 0.15rem;
	}
	.pa-spot-play {
		flex: none;
		display: grid;
		place-items: center;
		min-height: 2.9rem;
		padding: 0.3rem 1.1rem;
		border-radius: 999px;
		background: var(--honey);
		color: #4a342e;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.22rem 0 #d98d12;
	}

	.pa-listhead {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.55rem;
		font-size: 1.05rem;
		font-weight: 800;
		color: var(--ink-soft);
	}
	.pa-listcount {
		display: grid;
		place-items: center;
		min-width: 1.7rem;
		height: 1.5rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		background: #f5e7d0;
		color: #8a6a4a;
		font-size: 0.74rem;
		font-weight: 800;
	}

	.pa-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}
	.pa-card {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.55rem 0.75rem 0.55rem 0.55rem;
		border-radius: 1.3rem;
		background: var(--card);
		border: 2px solid var(--line);
		box-shadow: 0 0.25rem 0.65rem rgba(122, 84, 52, 0.07);
		color: var(--ink);
		text-decoration: none;
		transition:
			transform 150ms ease,
			border-color 150ms ease;
	}
	.pa-card:hover {
		transform: translateY(-2px);
		border-color: #e7c48f;
	}
	.pa-card-thumb {
		position: relative;
		flex: none;
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 1rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.pa-card-thumb > :global(.gt) {
		position: absolute;
		inset: 0.38rem;
	}
	.pa-card-body {
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pa-card-name {
		font-size: 1.04rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.pa-card-desc {
		font-size: 0.8rem;
		font-weight: 500;
		line-height: 1.28;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pa-card-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.18rem 0.4rem;
		margin-top: 0.12rem;
	}

	@media (min-width: 40rem) {
		.pa-rooms {
			grid-template-columns: repeat(auto-fit, minmax(10.2rem, 1fr));
		}
		.pa-door:last-child {
			grid-column: auto;
			flex-direction: column;
			align-items: stretch;
			gap: 0;
			padding-right: 0;
		}
		.pa-door:last-child .pa-awning {
			position: static;
		}
		.pa-door:last-child .pa-door-art {
			width: auto;
			height: 7.1rem;
			padding: 0.5rem 0.35rem 0.2rem;
		}
		.pa-door:last-child .pa-door-body {
			flex: 0 0 auto;
			padding: 0.1rem 0.7rem 0.7rem;
		}
		.pa-door:last-child .pa-door-arrow {
			top: 0.8rem;
			transform: none;
		}
		.pa-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 26rem) {
		.pa-continue-side {
			display: none;
		}
		.pa-spot-play {
			display: none;
		}
		.pa-door:last-child .pa-door-art {
			width: 6.6rem;
		}
	}
</style>
