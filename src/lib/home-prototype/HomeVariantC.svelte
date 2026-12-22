<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Homepage round 2: iteration C of "Five rooms".
	 * "Storybook house": the landing is a cozy illustrated house whose five
	 * arched windows are the rooms (art collage inside, wooden sign + progress
	 * under). Tapping a window opens that room's big game cards.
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
	const roomCont = $derived(room && cont && cont.area === room ? cont : null);

	function showRoom(next: AreaId | null): void {
		room = next;
		if (typeof window !== 'undefined') {
			requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
		}
	}
</script>

{#snippet pips(done: number)}
	<span class="pc-pips" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
			<i class:full={i < done}></i>
		{/each}
	</span>
{/snippet}

<div class="home-c">
	{#if room === null}
		<!-- ── Landing: the storybook house ────────────────────────────────── -->
		<header class="pc-hero">
			<span class="pc-hero-sun" aria-hidden="true"><LumiSun size="4.8rem" /></span>
			<h1>Lumi</h1>
			<p>{m.tagline()}</p>
		</header>

		{#if cont}
			{@const done = cleared[cont.id] ?? 0}
			<a class="pc-continue" href={href(cont)}>
				<span class="pc-continue-art" data-area={cont.area}>
					<GameThumb thumb={cont.thumb} />
				</span>
				<span class="pc-continue-copy">
					<span class="pc-continue-kicker">{m.continuePlaying()}</span>
					<span class="pc-continue-name">{gameName(cont)}</span>
				</span>
				<span class="pc-continue-side">
					{@render pips(done)}
					<span class="pc-progress-text">{m.progress({ done })}</span>
				</span>
			</a>
		{/if}

		<h2 class="pc-prompt">{msg('homeproto_choose_room')}</h2>

		<div class="pc-house">
			<span class="pc-chimney" aria-hidden="true"></span>
			<span class="pc-roof" aria-hidden="true"></span>
			<div class="pc-wall">
				<span class="pc-bush pc-bush-left" aria-hidden="true"></span>
				<span class="pc-bush pc-bush-right" aria-hidden="true"></span>
				<div class="pc-windows">
					{#each AREAS as area (area)}
						{@const s = stats(area)}
						<button
							class="pc-window"
							type="button"
							data-area={area}
							data-room={area}
							onclick={() => showRoom(area)}
						>
							<span class="pc-frame" aria-hidden="true">
								<span class="pc-glass">
									<span class="pc-pets">
										{#each samplesOf(area) as sample, index (sample.id)}
											<span class="pc-pet pc-pet-{index + 1}">
												<GameThumb thumb={sample.thumb} />
											</span>
										{/each}
									</span>
								</span>
							</span>
							<span class="pc-plate">
								<span class="pc-plate-name">
									<span class="pc-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
									<span class="pc-plate-label">{areaName(area)}</span>
								</span>
								<span class="pc-plate-meta">
									<span>{msg('homeproto_games', { n: s.games })}</span>
									<span>{msg('homeproto_levels', { done: s.done, total: s.total })}</span>
								</span>
								<span class="pc-bar" aria-hidden="true">
									<i style={`width:${Math.round((s.done / s.total) * 100)}%`}></i>
								</span>
							</span>
						</button>
					{/each}
				</div>
				<span class="pc-doorstep" aria-hidden="true"></span>
			</div>
		</div>
	{:else}
		<!-- ── Room view: one room's games ─────────────────────────────────── -->
		{@const area = room}
		{@const s = stats(area)}
		<header class="pc-roomhead" data-area={area}>
			<div class="pc-roomhead-row">
				<button class="pc-back" type="button" onclick={() => showRoom(null)}>
					← {msg('homeproto_rooms')}
				</button>
				<span class="pc-roomhead-count">
					{msg('homeproto_levels', { done: s.done, total: s.total })}
				</span>
			</div>
			<div class="pc-roomhead-title">
				<span class="pc-roomhead-mark" aria-hidden="true">{AREA_GLYPH[area]}</span>
				<h1>{areaName(area)}</h1>
				<span class="pc-roomhead-games">{msg('homeproto_games', { n: s.games })}</span>
			</div>
			<nav class="pc-switch" aria-label={m.allAreas()}>
				{#each AREAS as other (other)}
					<button
						class="pc-switch-pill"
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
			<a class="pc-continue" href={href(roomCont)}>
				<span class="pc-continue-art" data-area={roomCont.area}>
					<GameThumb thumb={roomCont.thumb} />
				</span>
				<span class="pc-continue-copy">
					<span class="pc-continue-kicker">{m.continuePlaying()}</span>
					<span class="pc-continue-name">{gameName(roomCont)}</span>
				</span>
				<span class="pc-continue-side">
					{@render pips(done)}
					<span class="pc-progress-text">{m.progress({ done })}</span>
				</span>
			</a>
		{/if}

		<div class="pc-list">
			{#each gamesOf(area) as game (game.id)}
				{@const done = cleared[game.id] ?? 0}
				<a class="pc-card" href={href(game)}>
					<span class="pc-thumb" data-area={area}>
						<GameThumb thumb={game.thumb} />
					</span>
					<span class="pc-card-body">
						<span class="pc-card-name">{gameName(game)}</span>
						<span class="pc-card-desc">{gameDesc(game)}</span>
						<span class="pc-card-meta">
							{@render pips(done)}
							<span class="pc-progress-text">{m.progress({ done })}</span>
						</span>
					</span>
					<span class="pc-play">{m.play()}</span>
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
		--glass-top: #ffe8b8;
		--glass-bottom: #fff7e4;
	}
	[data-area='letters'] {
		--tint: #e6f2fd;
		--tint-line: #c4def4;
		--mark-bg: #cfe7fa;
		--mark-ink: #2f6c99;
		--room-bg: linear-gradient(135deg, #f0f8ff, #d4eafb);
		--glass-top: #bfe0f7;
		--glass-bottom: #eef8ff;
	}
	[data-area='logic'] {
		--tint: #efe8fc;
		--tint-line: #d6c8f1;
		--mark-bg: #e0d3f8;
		--mark-ink: #5e479c;
		--room-bg: linear-gradient(135deg, #f7f2ff, #e4d7fb);
		--glass-top: #d6c4f4;
		--glass-bottom: #f5efff;
	}
	[data-area='world'] {
		--tint: #e7f4e2;
		--tint-line: #c6e1bd;
		--mark-bg: #cfe9c5;
		--mark-ink: #3f7a44;
		--room-bg: linear-gradient(135deg, #f2fbee, #d5eecd);
		--glass-top: #bfe0b5;
		--glass-bottom: #f0fbee;
	}
	[data-area='daily'] {
		--tint: #fdeae7;
		--tint-line: #f4cbc6;
		--mark-bg: #fad4cf;
		--mark-ink: #b34a44;
		--room-bg: linear-gradient(135deg, #fff4f2, #fbdcd7);
		--glass-top: #f7c2bb;
		--glass-bottom: #fff1ef;
	}

	/* ── Hero + continue ──────────────────────────────────────────────────── */
	.pc-hero {
		text-align: center;
		margin: 0.6rem 0 0.8rem;
	}
	.pc-hero-sun {
		display: block;
		width: 4.8rem;
		height: 4.8rem;
		margin: 0 auto 0.25rem;
	}
	.pc-hero h1 {
		margin: 0;
		font-size: 2.35rem;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: var(--ink);
	}
	.pc-hero p {
		margin: 0.35rem 0 0;
		font-size: 0.98rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.pc-continue {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin: 0 auto 0.85rem;
		max-width: 34rem;
		padding: 0.55rem 0.9rem;
		border-radius: 1.35rem;
		background: linear-gradient(120deg, #fff3d9, #ffe9c4);
		border: 2px solid #f4d8a6;
		box-shadow: 0 0.35rem 0.9rem rgba(122, 84, 52, 0.1);
		color: var(--ink);
		text-decoration: none;
	}
	.pc-continue-art {
		position: relative;
		flex: none;
		width: 3.3rem;
		height: 3.3rem;
		border-radius: 1rem;
		background: #fffdf7;
	}
	.pc-continue-art > :global(.gt) {
		position: absolute;
		inset: 0.3rem;
	}
	.pc-continue-copy {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pc-continue-kicker {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #9a6414;
	}
	.pc-continue-name {
		font-size: 1.14rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.pc-continue-side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.2rem;
		flex: none;
	}
	.pc-pips {
		display: inline-flex;
		gap: 0.16rem;
	}
	.pc-pips i {
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #ead9bd;
	}
	.pc-pips i.full {
		background: var(--honey);
	}
	.pc-progress-text {
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.15;
	}

	.pc-prompt {
		margin: 0.3rem 0 0.65rem;
		text-align: center;
		font-size: 1.15rem;
		font-weight: 800;
		color: var(--ink);
	}

	/* ── Storybook house ──────────────────────────────────────────────────── */
	.pc-house {
		position: relative;
		margin: 0 auto 0.4rem;
		padding-top: 5.6rem;
		max-width: 46rem;
	}
	.pc-roof {
		position: absolute;
		top: 0;
		left: -1.5%;
		right: -1.5%;
		height: 5.6rem;
		background: linear-gradient(180deg, #e2865a, #c96c44);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		border-radius: 0.6rem;
		filter: drop-shadow(0 0.25rem 0.35rem rgba(90, 45, 20, 0.18));
	}
	.pc-chimney {
		position: absolute;
		top: 1.7rem;
		right: 21%;
		width: 1.45rem;
		height: 3.4rem;
		border-radius: 0.3rem 0.3rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #b9674a, #9a5238);
		box-shadow: inset 0 -0.3rem 0 rgba(0, 0, 0, 0.08);
	}
	.pc-wall {
		position: relative;
		padding: 1.4rem 0.8rem 2.2rem;
		border-radius: 1.4rem 1.4rem 1.7rem 1.7rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.35) 0 1.5rem, transparent 1.5rem 3rem),
			linear-gradient(180deg, #fff9ec, #fbeacb);
		border: 2px solid #e8cfa6;
		box-shadow:
			0 0.5rem 1.2rem rgba(122, 84, 52, 0.14),
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.4);
	}
	.pc-doorstep {
		position: absolute;
		left: 50%;
		bottom: -0.35rem;
		transform: translateX(-50%);
		width: 7rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #e8cfa6;
	}
	.pc-bush {
		position: absolute;
		bottom: -0.75rem;
		width: 2.6rem;
		height: 2.2rem;
		border-radius: 50% 50% 40% 40%;
		background: radial-gradient(circle at 35% 30%, #8fce7d, #5fa04f);
		box-shadow: inset 0 -0.25rem 0 rgba(0, 0, 0, 0.08);
	}
	.pc-bush-left {
		left: 0.4rem;
	}
	.pc-bush-right {
		right: 0.4rem;
		width: 2.1rem;
		height: 1.8rem;
	}

	.pc-windows {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.1rem 0.7rem;
	}
	.pc-window {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.4rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ink);
		font: inherit;
		text-align: center;
		cursor: pointer;
	}
	.pc-window:last-child {
		grid-column: 1 / -1;
	}
	.pc-frame {
		display: block;
		padding: 0.3rem 0.3rem 0;
		border-radius: 6rem 6rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #fffdf7, #f1dcb8);
		border: 2px solid #e0c092;
		box-shadow: 0 0.3rem 0.7rem rgba(90, 55, 20, 0.14);
	}
	.pc-glass {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		height: 7.2rem;
		padding: 0.2rem 0.2rem 0.5rem;
		border-radius: 5.3rem 5.3rem 0.65rem 0.65rem;
		background:
			radial-gradient(circle at 70% 22%, rgba(255, 255, 255, 0.75) 0 0.5rem, transparent 0.56rem),
			linear-gradient(180deg, var(--glass-top), var(--glass-bottom));
		overflow: hidden;
		box-shadow: inset 0 0.25rem 0.5rem rgba(90, 55, 20, 0.14);
	}
	.pc-pets {
		position: relative;
		width: 6rem;
		height: 4.7rem;
	}
	.pc-pet {
		position: absolute;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #fff;
		box-shadow: 0 0.22rem 0.55rem rgba(90, 55, 20, 0.2);
		overflow: hidden;
	}
	.pc-pet-1 {
		left: 0;
		top: 0.55rem;
		width: 3rem;
		height: 3rem;
		z-index: 2;
	}
	.pc-pet-2 {
		right: 0;
		top: 0;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 1;
	}
	.pc-pet-3 {
		left: 1.45rem;
		bottom: 0;
		width: 2.7rem;
		height: 2.7rem;
		z-index: 3;
	}
	.pc-pet > :global(.gt) {
		position: absolute;
		inset: 0.24rem;
	}
	.pc-plate {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.35rem 0.5rem 0.45rem;
		border-radius: 1rem;
		background: rgba(255, 253, 247, 0.92);
		border: 1.5px solid #ecd6b3;
		box-shadow: 0 0.2rem 0.45rem rgba(90, 55, 20, 0.1);
	}
	.pc-plate-name {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-width: 0;
	}
	.pc-mark {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 0.55rem;
		background: var(--mark-bg);
		color: var(--mark-ink);
		font-size: 0.68rem;
		font-weight: 800;
	}
	.pc-plate-label {
		font-size: 1.04rem;
		font-weight: 800;
		line-height: 1.1;
	}
	.pc-plate-meta {
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
		font-size: 0.62rem;
		font-weight: 700;
		line-height: 1.2;
		color: var(--ink-soft);
	}
	.pc-bar {
		display: block;
		height: 0.3rem;
		margin-top: 0.1rem;
		border-radius: 999px;
		background: #f0e1c8;
		overflow: hidden;
	}
	.pc-bar i {
		display: block;
		height: 100%;
		border-radius: 999px;
		background: var(--honey);
	}

	/* ── Room view ────────────────────────────────────────────────────────── */
	.pc-roomhead {
		margin: 0.3rem 0 0.9rem;
		padding: 0.75rem 0.85rem 0.8rem;
		border-radius: 1.5rem;
		background: var(--room-bg);
		border: 2px solid var(--tint-line);
	}
	.pc-roomhead-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.35rem;
	}
	.pc-back {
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
	.pc-roomhead-count {
		font-size: 0.76rem;
		font-weight: 700;
		color: var(--ink-soft);
		text-align: right;
	}
	.pc-roomhead-title {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		flex-wrap: wrap;
	}
	.pc-roomhead-mark {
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
	.pc-roomhead-title h1 {
		margin: 0;
		font-size: 1.75rem;
		line-height: 1.05;
		font-weight: 800;
		color: var(--ink);
	}
	.pc-roomhead-games {
		font-size: 0.82rem;
		font-weight: 700;
		color: var(--ink-soft);
	}
	.pc-switch {
		display: flex;
		gap: 0.35rem;
		margin-top: 0.55rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.pc-switch::-webkit-scrollbar {
		display: none;
	}
	.pc-switch-pill {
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
	.pc-switch-pill.active {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff7ec;
	}

	.pc-list {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
	}
	.pc-card {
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
	.pc-card:hover {
		transform: translateY(-2px);
		border-color: #e7c48f;
	}
	.pc-thumb {
		position: relative;
		flex: none;
		width: 4.7rem;
		height: 4.7rem;
		border-radius: 1.1rem;
		background: var(--tint);
		border: 1.5px solid var(--tint-line);
	}
	.pc-thumb > :global(.gt) {
		position: absolute;
		inset: 0.52rem;
	}
	.pc-card-body {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
		flex: 1 1 auto;
	}
	.pc-card-name {
		font-size: 1.1rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.pc-card-desc {
		font-size: 0.82rem;
		font-weight: 500;
		line-height: 1.3;
		color: var(--ink-soft);
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.pc-card-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.45rem;
		margin-top: 0.2rem;
	}
	.pc-play {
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

	@media (min-width: 40rem) {
		.pc-windows {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 1.2rem 1rem;
		}
		.pc-window:last-child {
			grid-column: auto;
		}
		.pc-wall {
			padding: 1.6rem 1.2rem 2.4rem;
		}
		.pc-glass {
			height: 8rem;
		}
		.pc-pets {
			width: 6.6rem;
			height: 5.1rem;
		}
		.pc-pet-1 {
			width: 3.4rem;
			height: 3.4rem;
		}
		.pc-pet-2 {
			width: 3.8rem;
			height: 3.8rem;
		}
		.pc-pet-3 {
			width: 3rem;
			height: 3rem;
			left: 1.6rem;
		}
		.pc-list {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			align-items: stretch;
		}
		.pc-card {
			align-items: flex-start;
		}
		.pc-play {
			align-self: center;
		}
		.pc-thumb {
			width: 5.6rem;
			height: 5.6rem;
		}
		.pc-card-name {
			font-size: 1.22rem;
		}
		.pc-card-desc {
			font-size: 0.9rem;
		}
	}
	@media (min-width: 54rem) {
		.pc-windows {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.9rem;
		}
		.pc-wall {
			padding: 1.7rem 1.3rem 2.5rem;
		}
		.pc-glass {
			height: 8.2rem;
		}
	}

	@media (max-width: 30rem) {
		.pc-house {
			padding-top: 4.6rem;
		}
		.pc-roof {
			height: 4.6rem;
		}
		.pc-chimney {
			top: 1.4rem;
			height: 2.9rem;
		}
		.pc-hero {
			margin: 0.15rem 0 0.5rem;
		}
		.pc-hero-sun {
			width: 3.5rem;
			height: 3.5rem;
			margin-bottom: 0.15rem;
		}
		.pc-hero h1 {
			font-size: 1.95rem;
		}
		.pc-hero p {
			margin-top: 0.2rem;
			font-size: 0.9rem;
		}
		.pc-continue {
			margin-bottom: 0.55rem;
		}
		.pc-prompt {
			margin: 0.15rem 0 0.4rem;
			font-size: 1.05rem;
		}
	}

	@media (max-width: 26rem) {
		.pc-play {
			padding: 0.3rem 0.7rem;
			font-size: 0.86rem;
		}
		.pc-continue-side {
			display: none;
		}
	}
</style>
