<script lang="ts">
	/**
	 * Weather — Sky window.
	 * A cozy curtained window frames the weather scene while Bunny peeks in and
	 * weather word cards rest on the wooden sill. The child taps the card that
	 * names the scene: a honey ring closes round it, a check badge and localized
	 * word tag pop, the card hops, 6 sparks fly, the curtains sway and Bunny hops
	 * while the localized "Yes!" holds for 1040 ms with the honey pip waiting
	 * empty, then the pip fills and the round advances. A wrong card turns coral
	 * and wobbles with localized "Try again!" and a 900 ms lock (misses counted,
	 * no fail state). Hints come after 20 s idle or "? Help": stage 1 explains
	 * the sky window, stage 2 highlights the answer card in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_WEATHER_LEVEL,
		WEATHER_ROUNDS,
		getWeatherLevel,
		pickRounds,
		type WeatherId,
		type WeatherRound
	} from '#lib/weather.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<WeatherRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<WeatherId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getWeatherLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/weather', { locale }));
	const nextHref = $derived(localizeHref(`/play/weather/${levelNumber + 1}`, { locale }));

	function labelFor(weather: WeatherId): string {
		if (weather === 'sunny') return m.weather_sunny();
		if (weather === 'cloudy') return m.weather_cloudy();
		if (weather === 'rainy') return m.weather_rainy();
		return m.weather_snowy();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}

	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}

	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}

	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}

	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		clearRoundTimers();
		feedback = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: WEATHER_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: WEATHER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage).weather.cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(option: WeatherId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= WEATHER_ROUNDS;
		if (option === current.answer) {
			feedback = 'correct';
			wrongValue = null;
			playSfx('correct');
			clearRoundTimers();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'weather', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongValue = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.weather_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sw-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="sw-wrap">
				<p class="sw-prompt">{m.weather_prompt()}</p>
				<p class="sw-helper">{m.weather_window_hint()}</p>
				<div class="sw-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="sw-pip" class:full={done}></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="weather-stage sw-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-weather={current.weather}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<span class="sw-sunbeam" class:glow={correct} aria-hidden="true"></span>

						<div class="sw-frame">
							<span class="sw-rod" aria-hidden="true"></span>
							<div class="sw-window">
								<div class="sw-view">
									<WeatherArt weather={current.weather} label={labelFor(current.weather)} />
								</div>
								<span class="sw-pane sw-pane-v" aria-hidden="true"></span>
								<span class="sw-pane sw-pane-h" aria-hidden="true"></span>
							</div>
							<span class="sw-curtain sw-curtain-l" class:sway={correct} aria-hidden="true"></span>
							<span class="sw-curtain sw-curtain-r" class:sway={correct} aria-hidden="true"></span>
							<div class="sw-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
						</div>

						<span class="sw-sill" aria-hidden="true"></span>

						<div
							class="sw-cards"
							role="group"
							aria-label={m.weather_prompt()}
							style={`--n:${current.options.length}`}
						>
							{#each current.options as option (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="sw-opt"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									class:hint={stage === 2 && feedback === null && option === current.answer}
									data-option={option}
									data-weather={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="sw-opt-dot" aria-hidden="true"></span>
									<span class="sw-opt-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="sw-mark" aria-hidden="true">✓</span>
										<span class="sw-tag" aria-hidden="true">{labelFor(option)}</span>
										<span class="sw-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="sw-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback sw-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box sw-hint">
						{#if stage === 1}
							{m.weather_window_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="sw-wrap">
				<div
					class="weather-stage sw-stage sw-done"
					class:reduced
					data-phase="done"
					data-board={WEATHER_ROUNDS}
					data-level={levelNumber}
					data-weather={lastRound.weather}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="sw-win-art" aria-hidden="true">
							<span class="sw-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="sw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="sw-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_WEATHER_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_WEATHER_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<p class="sw-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.sw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
		color: var(--ink);
	}

	.sw-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.sw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.55rem;
	}

	.sw-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sw-pip.full {
		background: #ffd66e;
		border-color: #f5a623;
		transform: scale(1.1);
	}

	.sw-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sw-hint {
		margin-top: 0.85rem;
	}

	/* ── Sky window stage ─────────────────────────────────────────────────── */
	.sw-stage {
		position: relative;
		margin-top: 0.55rem;
		padding: 0.7rem 0.6rem 1.95rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.3) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #f9ead2 0%, #f3dab9 55%, #e9c89d 100%);
		box-shadow:
			inset 0 0.5rem 1.2rem rgba(255, 255, 255, 0.35),
			inset 0 -0.5rem 1.2rem rgba(160, 110, 55, 0.12);
	}

	.sw-done {
		padding: 0.45rem;
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
	}

	.sw-sunbeam {
		position: absolute;
		top: -2.5rem;
		right: -3rem;
		width: 20rem;
		height: 28rem;
		z-index: 0;
		background: linear-gradient(
			115deg,
			transparent 20%,
			rgba(255, 246, 205, 0.55) 42%,
			rgba(255, 246, 205, 0.18) 58%,
			transparent 76%
		);
		pointer-events: none;
		transform-origin: top right;
		animation: sw-sunbeam-drift 6.5s ease-in-out infinite alternate;
		transition: background 220ms ease;
	}

	.sw-sunbeam.glow {
		background: linear-gradient(
			115deg,
			transparent 14%,
			rgba(255, 236, 160, 0.85) 42%,
			rgba(255, 236, 160, 0.32) 60%,
			transparent 78%
		);
	}

	@keyframes sw-sunbeam-drift {
		from {
			transform: translateX(-0.8rem) rotate(-3deg);
			opacity: 0.75;
		}
		to {
			transform: translateX(0.7rem) rotate(2deg);
			opacity: 1;
		}
	}

	.sw-frame {
		position: relative;
		z-index: 4;
		width: min(100%, 26rem);
		margin: 0.55rem auto 0;
		padding-top: 0.3rem;
	}

	.sw-rod {
		position: absolute;
		top: 0;
		left: 1%;
		right: 1%;
		height: 0.34rem;
		z-index: 7;
		border-radius: 999px;
		background: linear-gradient(180deg, #d59a5c, #a86a35);
		box-shadow: 0 0.12rem 0.22rem rgba(90, 55, 20, 0.25);
		pointer-events: none;
	}

	.sw-window {
		position: relative;
		width: 76%;
		aspect-ratio: 1;
		margin: 0 auto;
		border-radius: 8rem 8rem 1rem 1rem;
		border: 0.46rem solid #b9793f;
		background: #d6efff;
		overflow: hidden;
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0.6rem 1rem rgba(120, 80, 35, 0.22),
			inset 0 0 0 2px rgba(255, 244, 225, 0.55);
		transition: box-shadow 220ms ease;
	}

	.sw-stage.good .sw-window {
		box-shadow:
			0 0.42rem 0 #8f5b28,
			0 0 0 0.28rem rgba(245, 166, 35, 0.4),
			0 0.7rem 1.2rem rgba(245, 166, 35, 0.28),
			inset 0 0 0 2px rgba(255, 244, 225, 0.55);
	}

	.sw-view {
		position: absolute;
		inset: 0;
	}

	.sw-view :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-window::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 2;
		background: linear-gradient(
			115deg,
			rgba(255, 255, 255, 0.3) 0 16%,
			transparent 16% 34%,
			rgba(255, 255, 255, 0.12) 34% 42%,
			transparent 42%
		);
		pointer-events: none;
	}

	.sw-pane {
		position: absolute;
		z-index: 3;
		background: linear-gradient(180deg, #d59a5c, #b9793f);
		box-shadow: 0 0 0 1px rgba(255, 240, 214, 0.35);
		pointer-events: none;
	}

	.sw-pane-v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.3rem;
		transform: translateX(-50%);
	}

	.sw-pane-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.3rem;
		transform: translateY(-50%);
	}

	.sw-curtain {
		position: absolute;
		top: 0.26rem;
		width: 3.1rem;
		height: 64%;
		z-index: 6;
		border-radius: 0.45rem 0.45rem 1.4rem 1.4rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.46rem, #ffe1d0 0.46rem 0.92rem);
		box-shadow:
			0 0.25rem 0.45rem rgba(120, 60, 30, 0.24),
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.25);
		pointer-events: none;
		transform-origin: 50% 0;
		animation: sw-curtain-idle 4.6s ease-in-out infinite;
	}

	.sw-curtain-l {
		left: 0;
	}

	.sw-curtain-r {
		right: 0;
		animation-delay: -2.1s;
	}

	.sw-curtain.sway {
		animation: sw-curtain-sway 720ms ease-in-out both;
	}

	@keyframes sw-curtain-idle {
		0%,
		100% {
			transform: rotate(-1.2deg);
		}
		50% {
			transform: rotate(1.4deg);
		}
	}

	@keyframes sw-curtain-sway {
		0%,
		100% {
			transform: rotate(0deg) scaleX(1);
		}
		35% {
			transform: rotate(-4deg) scaleX(0.86);
		}
		70% {
			transform: rotate(3deg) scaleX(0.92);
		}
	}

	.sw-bunny {
		position: absolute;
		top: -0.05rem;
		left: -0.15rem;
		width: 3.7rem;
		height: 3.7rem;
		z-index: 8;
		pointer-events: none;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(90, 55, 20, 0.22));
	}

	.sw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop {
		animation: sw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	.sw-sill {
		position: relative;
		z-index: 5;
		display: block;
		width: min(100%, 26rem);
		height: 0.76rem;
		margin: 0.55rem auto 0.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e0ad70, #c48744 55%, #a86e35);
		box-shadow:
			0 0.22rem 0 #8a5726,
			0 0.35rem 0.55rem rgba(90, 55, 20, 0.22),
			inset 0 0.12rem 0 rgba(255, 238, 210, 0.55);
		pointer-events: none;
	}

	.sw-cards {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(var(--n, 4), minmax(0, 1fr));
		gap: 0.5rem;
		max-width: 26rem;
		margin: 0 auto;
	}

	.sw-opt {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		min-height: 3.55rem;
		padding: 0.42rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid #e2c49a;
		background: linear-gradient(180deg, #fffdf7, #fdf1dc);
		box-shadow:
			0 0.25rem 0 #d8b483,
			0 0.35rem 0.55rem rgba(120, 80, 35, 0.16);
		color: #5a3a22;
		font: inherit;
		font-weight: 800;
		font-size: clamp(0.84rem, 2.5vw, 1.05rem);
		line-height: 1.1;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			color 180ms ease;
	}

	@media (hover: hover) {
		.sw-opt:hover:not(:disabled) {
			transform: translateY(-2px);
			border-color: #f5a623;
		}
	}

	.sw-opt:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sw-opt:disabled {
		cursor: default;
	}

	.sw-opt.good {
		z-index: 8;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9bd);
		color: #8f4d12;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sw-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-opt.wrong {
		z-index: 8;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff5f4, #fde7e5);
		color: #b93a34;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sw-wobble 420ms ease-in-out 1 both;
	}

	.sw-opt.hint {
		z-index: 7;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 1rem 0.2rem rgba(245, 166, 35, 0.45);
		animation: sw-hint-pulse 1.4s ease-in-out infinite;
	}

	@keyframes sw-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes sw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes sw-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.22rem rgba(245, 166, 35, 0.55),
				0 0 0.8rem 0.15rem rgba(245, 166, 35, 0.35);
		}
		50% {
			box-shadow:
				0 0 0 0.28rem rgba(245, 166, 35, 0.78),
				0 0 1.25rem 0.3rem rgba(245, 166, 35, 0.55);
		}
	}

	.sw-opt-dot {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.55);
		flex: none;
		transition: background-color 180ms ease;
	}

	.sw-opt[data-weather='sunny'] .sw-opt-dot {
		background: #f5a623;
	}

	.sw-opt[data-weather='cloudy'] .sw-opt-dot {
		background: #9bb0c4;
	}

	.sw-opt[data-weather='rainy'] .sw-opt-dot {
		background: #5aa9e6;
	}

	.sw-opt[data-weather='snowy'] .sw-opt-dot {
		background: #eef6ff;
		box-shadow: 0 0 0 1px #b9d3e8;
	}

	.sw-opt.good .sw-opt-dot {
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
	}

	.sw-opt.wrong .sw-opt-dot {
		background: #e4574f;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.6);
	}

	.sw-opt-word {
		display: block;
		max-width: 100%;
		overflow-wrap: anywhere;
	}

	.sw-mark {
		position: absolute;
		top: -0.5rem;
		right: -0.35rem;
		z-index: 9;
		display: grid;
		place-items: center;
		min-width: 1.5rem;
		height: 1.5rem;
		padding: 0 0.28rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: sw-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-tag {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.16rem);
		z-index: 9;
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: sw-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes sw-label-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.sw-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 9;
		pointer-events: none;
	}

	.sw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: sw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sw-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
		}
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sw-done .win {
		background: transparent;
		border: 0;
		padding: 0.55rem 0.35rem 0.65rem;
		font-weight: inherit;
		font-size: inherit;
	}

	.sw-done .win h2 {
		font-size: 2rem;
		margin: 0.35rem 0;
	}

	.sw-done .win .cheer {
		font-size: 1.4rem;
		margin: 0.25rem 0 0.5rem;
	}

	.sw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed #c99a5e;
		border-radius: 1.1rem;
		background: #fffaf0;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.12);
	}

	.sw-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.sw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sw-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.sw-done .win p {
		margin: 0.35rem 0 0;
	}

	.sw-done .win .actions {
		margin-top: 0.9rem;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.sw-prompt {
			font-size: 1.5rem;
		}

		.sw-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.sw-stage {
			padding: 0.5rem 0.45rem 1.8rem;
			border-radius: 1.05rem;
		}

		.sw-sunbeam {
			width: 14rem;
			height: 20rem;
		}

		.sw-curtain {
			top: 0.24rem;
			width: 2.35rem;
			height: 62%;
		}

		.sw-bunny {
			top: -0.05rem;
			left: -0.1rem;
			width: 3rem;
			height: 3rem;
		}

		.sw-sill {
			height: 0.64rem;
			margin: 0.45rem auto 0.24rem;
		}

		.sw-cards {
			gap: 0.35rem;
		}

		.sw-opt {
			min-height: 3.2rem;
			padding: 0.34rem 0.18rem;
			border-radius: 0.85rem;
			font-size: 0.8rem;
		}

		.sw-mark {
			top: -0.45rem;
			right: -0.3rem;
			min-width: 1.35rem;
			height: 1.35rem;
			font-size: 0.8rem;
		}

		.sw-tag {
			font-size: 0.62rem;
			padding: 0.12rem 0.38rem;
		}

		.sw-done .win h2 {
			font-size: 1.6rem;
		}

		.sw-done .win .cheer {
			font-size: 1.2rem;
		}

		.sw-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.reduced :global(*),
	.reduced :global(*::before),
	.reduced :global(*::after) {
		animation: none !important;
		transition: none !important;
	}

	.reduced .sw-burst {
		display: none !important;
	}

	.reduced .sw-opt:hover:not(:disabled),
	.reduced .sw-opt.good,
	.reduced .sw-opt.wrong,
	.reduced .sw-opt.hint {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.sw-stage,
		.sw-stage *,
		.sw-stage *::before,
		.sw-stage *::after,
		.sw-wrap *,
		.sw-wrap *::before,
		.sw-wrap *::after {
			animation: none !important;
			transition: none !important;
		}

		.sw-burst {
			display: none !important;
		}

		.sw-opt:hover:not(:disabled),
		.sw-opt.good,
		.sw-opt.wrong,
		.sw-opt.hint,
		.sw-bunny.hop {
			transform: none !important;
		}
	}
</style>
