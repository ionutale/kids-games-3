<script lang="ts">
	/**
	 * Hot or cold — Thermometer weather station.
	 * An open-sky weather station with sun, drifting clouds, snowflakes, hills
	 * and snow holds the scene card in a round porthole above a giant
	 * thermometer. Tap the warm cap or the icy bulb (Hot / Cold): the answer
	 * turns green with a honey ring, a ✓ badge, six sparks, the bunny hops, the
	 * mercury fills toward that end and Yes! shows for a 1040 ms hold before
	 * the honey pip fills and the round advances (or wins). A wrong answer
	 * wobbles coral, shows Try again! and locks both caps for 900 ms (no fail
	 * state, misses counted). Hints appear after 20 s idle or with ? Help:
	 * stage 1 describes the thermometer, stage 2 shows “This one!” and rings
	 * the right cap in honey. Reduced motion keeps holds and locks, drops
	 * ambient loops, the spark burst and the confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		HOT_COLD_ROUNDS,
		MAX_HOT_COLD_LEVEL,
		getHotColdLevel,
		pickRounds,
		type HotColdId,
		type HotColdRound
	} from '#lib/hot-cold.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import HotColdArt from '#lib/components/HotColdArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const TICKS = Array.from({ length: 7 }, (_, i) => i);

	let rounds = $state<HotColdRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: HOT_COLD_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<HotColdId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHotColdLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const stageFeedback = $derived(feedback ?? '');
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintValue = $derived<HotColdId | null>(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const fillSide = $derived(
		solved && current !== null ? (current.options[1] === current.answer ? 'right' : 'left') : ''
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/hot-cold', { locale }));
	const nextHref = $derived(localizeHref(`/play/hot-cold/${levelNumber + 1}`, { locale }));

	function labelFor(value: HotColdId): string {
		return value === 'hot' ? m.hotcold_hot() : m.hotcold_cold();
	}

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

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
	function resetMarks(): void {
		feedback = null;
		wrongValue = null;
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
		resetMarks();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: HOT_COLD_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HOT_COLD_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['hot-cold'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(value: HotColdId): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'hot-cold', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetMarks();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks()}
	<span class="hc-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.hotcold_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt hc-prompt">…</p>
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
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="hc-wrap" data-misses={misses} data-stage={stage}>
					<p class="prompt hc-prompt">{m.hotcold_prompt()}</p>
					<p class="hc-helper">{m.hotcold_thermo_hint()}</p>
					<div class="pips hc-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip hc-pip" class:full={done} data-pip={index}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="hc-stage ws-stage"
							data-phase={solved ? 'done' : 'answer'}
							data-board={roundIndex + 1}
							data-level={levelNumber}
							data-scene={current.scene}
							data-answer={current.answer}
							data-options={current.options.join(',')}
							data-feedback={stageFeedback}
						>
							<div class="ws-sky" aria-hidden="true">
								<span class="ws-sun"></span>
								<span class="ws-cloud ws-cloud-1"></span>
								<span class="ws-cloud ws-cloud-2"></span>
								<span class="ws-flake ws-flake-1"></span>
								<span class="ws-flake ws-flake-2"></span>
								<span class="ws-flake ws-flake-3"></span>
								<span class="ws-hill ws-hill-1"></span>
								<span class="ws-hill ws-hill-2"></span>
								<span class="ws-snow"></span>
							</div>
							<div class="ws-bunny" class:hop={solved} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="ws-porthole" class:hop={solved} class:hint-pulse={stage === 1}>
								<HotColdArt scene={current.scene} result={solved ? current.answer : null} />
							</div>
							<div class="ws-console">
								<div class="ws-caps" role="group" aria-label={m.hotcold_prompt()}>
									{#each current.options as option, index (option)}
										{@const chosen = solved && option === current.answer}
										<button
											type="button"
											class="hc-answer ws-cap ws-cap-{option}"
											class:good={chosen}
											class:wrong={feedback === 'wrong' && option === wrongValue}
											class:hint={hintValue === option}
											data-option={option}
											data-order={index}
											disabled={busy}
											onclick={() => answer(option)}
										>
											<span class="ws-cap-icon" aria-hidden="true">
												{#if option === 'hot'}
													<i class="ws-ray"></i>
												{:else}
													<i class="ws-snowdot"></i>
												{/if}
											</span>
											<span class="hc-answer-label">{labelFor(option)}</span>
											{#if chosen}
												<span class="hc-check" aria-hidden="true">✓</span>
												{@render sparks()}
											{/if}
										</button>
									{/each}
								</div>
								<div
									class="ws-tube"
									class:filled={solved}
									data-fill-option={solved ? current.answer : ''}
									data-fill-side={fillSide}
									aria-hidden="true"
								>
									<span class="ws-tube-bulb ws-tube-bulb-l"></span>
									<span class="ws-tube-bulb ws-tube-bulb-r"></span>
									<span class="ws-tube-glass">
										<span
											class="ws-mercury"
											class:fill={solved}
											class:hot={solved && current.answer === 'hot'}
											class:cold={solved && current.answer === 'cold'}
											class:right={solved && fillSide === 'right'}
											class:left={solved && fillSide === 'left'}
										></span>
									</span>
									<span class="ws-ticks">
										{#each TICKS as tick (tick)}
											<i></i>
										{/each}
									</span>
								</div>
							</div>
						</div>
					{/key}

					<p
						class="feedback hc-feedback"
						class:good={solved}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if solved}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box hc-hint">
							{#if stage === 1}
								{m.hotcold_thermo_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="prompt hc-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="hc-win-art" aria-hidden="true">
					<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="hc-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="hc-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_HOT_COLD_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_HOT_COLD_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.hc-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.hc-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1.18;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.hc-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.1rem auto 0.35rem;
		padding: 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.82rem;
		font-weight: 700;
		text-align: center;
	}

	.hc-pips {
		margin: 0.1rem auto 0.55rem;
		padding: 0.26rem 0.55rem;
		width: fit-content;
		border-radius: 0.7rem;
		background: #fff3dd;
		border: 1.5px dashed #e2c69b;
	}

	.hc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hc-pip.full {
		transform: scale(1.12);
	}

	.feedback.hc-feedback {
		min-height: 1.9rem;
		margin: 0.45rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.hc-feedback.good {
		color: #3f8f42;
	}

	.feedback.hc-feedback.retry {
		color: #d9534f;
	}

	.hc-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage + weather-station sky ───────────────────────────────────────── */
	.hc-stage {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		border-radius: 1.35rem;
		border: 2px solid #d7e3ea;
	}

	.ws-stage {
		background: linear-gradient(180deg, #a8dbfb 0%, #d7efff 32%, #eef8ff 58%, #d7ecf8 100%);
		padding: 0.4rem 0.65rem 0.85rem;
	}

	.ws-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ws-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.5rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: hc-sun-pulse 3.6s ease-in-out infinite;
	}

	.ws-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: hc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ws-cloud-1 {
		top: 1.2rem;
		left: 26%;
	}

	.ws-cloud-2 {
		top: 2.5rem;
		right: 22%;
		width: 2.9rem;
		height: 0.82rem;
		animation-direction: alternate-reverse;
		animation-duration: 13s;
	}

	.ws-flake {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow:
			0 0 0.3rem rgba(255, 255, 255, 0.9),
			0.26rem 0.12rem 0 -0.08rem #ffffff,
			-0.24rem 0.1rem 0 -0.08rem #ffffff;
		animation: hc-flake-fall 2.8s linear infinite;
	}

	.ws-flake-1 {
		top: 1.4rem;
		left: 9%;
	}

	.ws-flake-2 {
		top: 2.8rem;
		left: 16%;
		animation-delay: -1.1s;
	}

	.ws-flake-3 {
		top: 3.9rem;
		left: 5%;
		animation-delay: -2s;
	}

	.ws-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.ws-hill-1 {
		left: -8%;
		width: 62%;
		height: 3.4rem;
		background: #c6e6cb;
	}

	.ws-hill-2 {
		right: -10%;
		width: 68%;
		height: 3.9rem;
		background: #dcf0e0;
	}

	.ws-snow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.5rem;
		background: linear-gradient(180deg, #ffffff, #e4f2fb);
	}

	/* ── Bunny + circular porthole scene card ──────────────────────────────── */
	.ws-bunny {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		left: 0.9rem;
		width: 3.6rem;
		height: 3.6rem;
	}

	.ws-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ws-bunny.hop {
		animation: hc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ws-porthole {
		position: relative;
		z-index: 2;
		width: fit-content;
		margin: 0.55rem auto 0.5rem;
		padding: 0.32rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #8fa9b8;
		box-shadow: 0 0.4rem 0.8rem rgba(40, 80, 110, 0.2);
	}

	.ws-porthole :global(.hc-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		margin: 0;
		border-radius: 50%;
	}

	.ws-porthole.hint-pulse {
		animation: hc-hint-pulse 1.1s ease-in-out infinite alternate;
	}

	.ws-porthole.hop {
		animation: hc-card-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Console: caps + giant thermometer ─────────────────────────────────── */
	.ws-console {
		position: relative;
		z-index: 3;
		margin: 0 auto;
		max-width: 27rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #8fa9b8;
		background: linear-gradient(180deg, #fffdf7, #eef6fb);
		box-shadow:
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.85),
			0 0.3rem 0.55rem rgba(40, 80, 110, 0.16);
	}

	.ws-caps {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.ws-cap {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 3.2rem;
		padding: 0.4rem 0.5rem;
		border-radius: 0.9rem;
		font: inherit;
		font-weight: 800;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}

	.ws-cap:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 2px;
	}

	.ws-cap:disabled {
		cursor: default;
	}

	.ws-cap-hot {
		border: 2px solid #c96a2c;
		background: linear-gradient(180deg, #ffc77d 0%, #f39a4a 55%, #e07a3f 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.2rem 0.4rem rgba(140, 70, 20, 0.22);
	}

	.ws-cap-cold {
		border: 2px solid #5b97bb;
		background: linear-gradient(180deg, #eef9ff 0%, #b9dff5 55%, #8ec5e6 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.8),
			0 0.2rem 0.4rem rgba(30, 80, 110, 0.2);
	}

	.ws-cap-icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.55);
	}

	.ws-ray {
		position: relative;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 0.16rem #ffd166,
			0 0 0 0.32rem rgba(245, 166, 35, 0.35);
		animation: hc-ray-spin 4.2s linear infinite;
	}

	.ws-ray::before,
	.ws-ray::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.5rem;
		height: 2px;
		margin: -1px 0 0 -0.75rem;
		background: linear-gradient(90deg, #f5a623 0 26%, transparent 26% 74%, #f5a623 74% 100%);
	}

	.ws-ray::after {
		transform: rotate(90deg);
	}

	.ws-snowdot {
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffffff 0 36%, #6fb6dd 38% 100%);
		box-shadow:
			0 0 0 0.14rem rgba(255, 255, 255, 0.8),
			0 0 0.4rem rgba(110, 185, 225, 0.8);
		animation: hc-snowdot-twinkle 1.8s ease-in-out infinite;
	}

	.hc-answer-label {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 1.7rem;
		padding: 0.12rem 0.75rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		color: var(--ink);
		font-size: 1rem;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0.3rem rgba(40, 25, 10, 0.16);
	}

	.ws-cap .hc-answer-label {
		color: #7c3512;
	}

	.ws-cap-cold .hc-answer-label {
		color: #164a68;
	}

	.hc-check {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.8);
	}

	.ws-cap.good {
		z-index: 5;
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem #ffd66e,
			0 0.45rem 0.85rem rgba(120, 90, 20, 0.22);
		animation: hc-good-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ws-cap.good .hc-answer-label {
		background: #f5a623;
		color: #ffffff;
	}

	.ws-cap.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: #fde8e6;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26),
			0 0.22rem 0.4rem #c9463f;
		animation: hc-wobble 450ms ease;
	}

	.ws-cap.wrong .hc-answer-label {
		background: #e4574f;
		color: #ffffff;
	}

	.ws-cap.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem #ffd66e,
			0 0 0.9rem rgba(245, 166, 35, 0.6);
		animation: hc-hint-pulse 0.9s ease-in-out infinite alternate;
	}

	/* ── Thermometer tube ──────────────────────────────────────────────────── */
	.ws-tube {
		position: relative;
		margin: 0.6rem 0.5rem 0.2rem;
		height: 2.3rem;
	}

	.ws-tube-glass {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 50%;
		height: 1.05rem;
		margin-top: -0.525rem;
		border-radius: 999px;
		border: 2px solid #8fa9b8;
		background: linear-gradient(180deg, #f4fbff, #dbeef9);
		box-shadow: inset 0 0.12rem 0.25rem rgba(60, 100, 130, 0.25);
		overflow: hidden;
	}

	.ws-mercury {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0;
		border-radius: 999px;
		background: #f5a623;
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.65);
		transition:
			left 420ms ease,
			width 420ms ease;
	}

	.ws-mercury.fill {
		width: 46%;
	}

	.ws-mercury.fill.right {
		left: 52%;
	}

	.ws-mercury.fill.left {
		left: 2%;
	}

	.ws-mercury.hot {
		background: #f5a623;
		box-shadow: 0 0 0.6rem rgba(245, 166, 35, 0.65);
	}

	.ws-mercury.cold {
		background: #5aa9e6;
		box-shadow: 0 0 0.6rem rgba(90, 169, 230, 0.65);
	}

	.ws-tube-bulb {
		position: absolute;
		top: 50%;
		width: 1.9rem;
		height: 1.9rem;
		margin-top: -0.95rem;
		border-radius: 50%;
		z-index: 2;
		border: 2px solid #8fa9b8;
	}

	.ws-tube-bulb-l {
		left: -0.15rem;
		background: radial-gradient(circle at 40% 35%, #ffffff, #bfe9ff 55%, #7cc0e8);
	}

	.ws-tube-bulb-r {
		right: -0.15rem;
		background: radial-gradient(circle at 40% 35%, #fff8d8, #ffd166 55%, #f5a623);
	}

	.ws-ticks {
		position: absolute;
		left: 2rem;
		right: 2rem;
		top: 0.15rem;
		display: flex;
		justify-content: space-between;
	}

	.ws-ticks i {
		width: 2px;
		height: 0.34rem;
		border-radius: 2px;
		background: #8fa9b8;
	}

	/* ── Spark burst ───────────────────────────────────────────────────────── */
	.hc-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.hc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c9, #f5a623 62%, #d98a1f);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
		animation: hc-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Win panel ─────────────────────────────────────────────────────────── */
	.hc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border-radius: 1.1rem;
		background: #fffaf0;
		border: 2px dashed #c99a5e;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.hc-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hc-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	/* ── Motion ────────────────────────────────────────────────────────────── */
	@keyframes hc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hc-flake-fall {
		0% {
			opacity: 0;
			transform: translateY(-0.5rem);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0.2;
			transform: translateY(1.2rem);
		}
	}

	@keyframes hc-ray-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes hc-snowdot-twinkle {
		0%,
		100% {
			opacity: 0.65;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes hc-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.7rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.02);
		}
	}

	@keyframes hc-bunny-hop {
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

	@keyframes hc-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.06) translateY(-0.1rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes hc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes hc-spark-fly {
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

	@keyframes hc-hint-pulse {
		from {
			transform: translateY(0);
		}
		to {
			transform: translateY(-0.14rem) scale(1.015);
		}
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.hc-wrap {
			margin-top: 0.1rem;
		}

		.hc-prompt {
			font-size: 1.5rem;
		}

		.hc-helper {
			font-size: 0.74rem;
			padding: 0.22rem 0.62rem;
		}

		.hc-pips {
			margin-bottom: 0.45rem;
		}

		.hc-pip {
			width: 1.05rem;
			height: 1.05rem;
		}

		.feedback.hc-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.hc-stage {
			border-radius: 1.1rem;
		}

		.ws-stage {
			padding: 0.36rem 0.42rem 0.7rem;
		}

		.ws-console {
			padding: 0.45rem 0.45rem 0.5rem;
		}

		.ws-cap {
			min-height: 3rem;
			gap: 0.3rem;
		}
	}

	/* Reduced motion: ambient off, transitions 0s, static results, sparks hidden. */
	@media (prefers-reduced-motion: reduce) {
		.hc-wrap :global(*),
		.hc-wrap :global(*::before),
		.hc-wrap :global(*::after),
		.win :global(*),
		.win :global(*::before),
		.win :global(*::after) {
			animation-name: none !important;
			animation-duration: 0s !important;
			animation-delay: 0s !important;
			animation-iteration-count: 1 !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.hc-burst {
			display: none !important;
		}
	}
</style>
