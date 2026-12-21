<script lang="ts">
	/**
	 * What time? — Meadow clock tower.
	 * A sunny meadow with drifting clouds, hills, flowers, a stone clock tower
	 * with a red roof, pennant, arched door and the shared ClockArt face, plus
	 * Bunny as tower keeper. In part mode the wooden plaques at the tower base
	 * carry the sky glyph and localized day part; in hour mode they carry the
	 * honey hour medallion. Tapping the right plaque adds the honey ring, check
	 * badge, six sparks, a plaque hop and a bunny hop, then holds for 1040 ms
	 * while the current pip waits empty before filling and advancing. A wrong
	 * plaque wobbles coral and locks the plaques for 900 ms (misses counted, no
	 * fail state). Rules stay in `what-time.ts`; hints arrive after 20 s idle or
	 * the Help button (stage 1 `time_tower_help`, stage 2 honey highlight).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_TIME_LEVEL,
		TIME_ROUNDS,
		getTimeLevel,
		pickRounds,
		type DayPart,
		type TimeMode,
		type TimeRound
	} from '#lib/what-time.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import ClockArt from '#lib/components/ClockArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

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

	let rounds = $state<TimeRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongIndex = $state<number | null>(null);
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
	const config = $derived(getTimeLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const answerIndex = $derived(current ? current.options.indexOf(current.answer) : -1);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const promptText = $derived(
		current?.mode === 'hour' ? m.time_prompt_hour() : m.time_prompt_part()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/what-time', { locale }));
	const nextHref = $derived(localizeHref(`/play/what-time/${levelNumber + 1}`, { locale }));

	function labelFor(value: string, mode: TimeMode): string {
		if (mode === 'hour') return value;
		if (value === 'morning') return m.time_morning();
		if (value === 'day') return m.time_day();
		return m.time_night();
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
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearHoldTimer();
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
		clearWrongTimer();
		clearHoldTimer();
		feedback = null;
		wrongIndex = null;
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
		pips = Array.from({ length: TIME_ROUNDS }, () => false);
		feedback = null;
		wrongIndex = null;
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: TIME_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongIndex = null;
		won = false;
		const cleared = loadProgress(localStorage)['what-time'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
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
		if (won || rounds === null || current === null) return;
		manualHints += 1;
		poke();
	}

	function answer(index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		const lastRound = roundAt + 1 >= snapshot.length;
		if (index === answerIndex) {
			clearWrongTimer();
			clearHoldTimer();
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				feedback = null;
				wrongIndex = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'what-time', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearWrongTimer();
			clearHoldTimer();
			misses += 1;
			wrongIndex = index;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongIndex = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.time_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ct-prompt">…</p>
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
		{#if current}
			<div class="ct-wrap">
				{#if !won}
					<div class="game-top">
						<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
						<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
					</div>
					<p class="ct-prompt">{promptText}</p>
					<p class="ct-helper">{m.time_tower_hint()}</p>
					<div class="pips ct-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip ct-pip" class:full={done} data-pip={index}></span>
						{/each}
					</div>
				{/if}

				<div
					class="ct-stage"
					data-phase={won ? 'done' : 'answer'}
					data-board={won ? TIME_ROUNDS : roundIndex + 1}
					data-mode={current.mode}
					data-hour={current.hour}
					data-part={current.part}
					data-answer={current.answer}
					data-answer-index={answerIndex}
					data-option-count={current.options.length}
					data-feedback={won ? '' : (feedback ?? '')}
				>
					{#if won}
						{#if !reduced}
							<Confetti />
						{/if}
						<div class="win ct-done">
							<div class="ct-win-art" aria-hidden="true">
								<span class="ct-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="ct-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="ct-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_TIME_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_TIME_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						{#key roundIndex}
							<div class="ct-scene" aria-hidden="true">
								<span class="ct-sun"></span>
								<span class="ct-cloud ct-cloud-1"></span>
								<span class="ct-cloud ct-cloud-2"></span>
								<span class="ct-star ct-star-1"></span>
								<span class="ct-star ct-star-2"></span>
								<span class="ct-star ct-star-3"></span>
								<span class="ct-hill ct-hill-1"></span>
								<span class="ct-hill ct-hill-2"></span>
								<span class="ct-grass"></span>
								<span class="ct-bush ct-bush-1"></span>
								<span class="ct-bush ct-bush-2"></span>
							</div>
							<div class="ct-tower">
								<span class="ct-flag" aria-hidden="true"></span>
								<span class="ct-roof" aria-hidden="true"></span>
								<div class="ct-body">
									<div class="ct-clock">
										<ClockArt hour={current.hour} part={current.part} />
									</div>
									<span class="ct-door" aria-hidden="true"></span>
								</div>
							</div>
							<div class="ct-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="ct-flower ct-flower-1" aria-hidden="true"></span>
							<span class="ct-flower ct-flower-2" aria-hidden="true"></span>
							<div
								class="ct-plaques"
								role="group"
								aria-label={promptText}
								data-count={current.options.length}
							>
								{#each current.options as option, index (option)}
									{@const chosen = feedback === 'correct' && index === answerIndex}
									{@const wrong = feedback === 'wrong' && index === wrongIndex}
									{@const label = labelFor(option, current.mode)}
									<button
										type="button"
										class="ct-plaque"
										class:good={chosen}
										class:wrong
										class:glow={stage === 2 && feedback === null && index === answerIndex}
										data-index={index}
										data-option={option}
										data-kind={current.mode}
										data-correct={option === current.answer ? 'true' : 'false'}
										disabled={feedback !== null}
										aria-label={label}
										onclick={() => answer(index)}
									>
										{#if current.mode === 'part'}
											<span class="ct-glyph ct-glyph-{option}" aria-hidden="true"><i></i></span>
										{:else}
											<span class="ct-medallion" aria-hidden="true">
												<span class="ct-num">{option}</span>
											</span>
										{/if}
										<span class="ct-opt-label">{label}</span>
										{#if chosen}
											<span class="ct-check" aria-hidden="true">✓</span>
											{#if !reduced}
												<span class="ct-burst" aria-hidden="true">
													{#each SPARKS as spark, sparkIndex (sparkIndex)}
														<i
															class="ct-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{/if}
									</button>
								{/each}
							</div>
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback ct-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if stage >= 1}
						<div class="hint-box ct-hint-box">
							{#if stage === 1}
								{m.time_tower_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="ct-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ct-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.ct-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ct-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.ct-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ct-pips .ct-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ct-pips .ct-pip.full {
		transform: scale(1.12);
	}

	/* ── Stage + meadow scene ─────────────────────────────────────────────── */
	.ct-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		padding: 0.5rem 0.6rem 0.85rem;
		background: linear-gradient(
			180deg,
			#9fd7fb 0%,
			#cdeeff 32%,
			#e9f8ff 45%,
			#c3e59a 54%,
			#8fc46e 100%
		);
	}

	.ct-stage[data-part='morning'] {
		background: linear-gradient(
			180deg,
			#f4ab74 0%,
			#ffd7ad 30%,
			#fff0d6 45%,
			#c9e59e 54%,
			#93c96f 100%
		);
	}

	.ct-stage[data-part='night'] {
		background: linear-gradient(
			180deg,
			#1f2a56 0%,
			#2f3d74 32%,
			#46548e 45%,
			#4a7458 54%,
			#3d684a 100%
		);
	}

	.ct-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ct-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.ct-scene::after {
		content: '';
		position: absolute;
		inset: 0;
		background: rgba(14, 22, 62, 0.32);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.ct-stage[data-part='night'] .ct-scene::after {
		opacity: 1;
	}

	.ct-sun {
		position: absolute;
		top: 0.85rem;
		right: 11%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: ct-sun-pulse 3.6s ease-in-out infinite;
	}

	.ct-stage[data-part='morning'] .ct-sun {
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffb347 62%, #f08a3c);
		box-shadow: 0 0 1.8rem rgba(255, 170, 80, 0.75);
	}

	.ct-stage[data-part='night'] .ct-sun {
		background: radial-gradient(circle at 68% 42%, transparent 0 46%, #f4f1c8 48% 100%);
		box-shadow: 0 0 1.4rem rgba(244, 241, 200, 0.5);
	}

	.ct-star {
		position: absolute;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #fff6d6;
		opacity: 0;
		transition: opacity 240ms ease;
		animation: ct-star-twinkle 2.6s ease-in-out infinite;
	}

	.ct-stage[data-part='night'] .ct-star {
		opacity: 0.95;
	}

	.ct-star-1 {
		top: 1.1rem;
		left: 24%;
	}

	.ct-star-2 {
		top: 2.4rem;
		left: 38%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -0.8s;
	}

	.ct-star-3 {
		top: 1.7rem;
		right: 29%;
		animation-delay: -1.5s;
	}

	@keyframes ct-star-twinkle {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.35);
		}
	}

	.ct-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			1.2rem 0.32rem 0 -0.18rem #ffffff,
			-1rem 0.34rem 0 -0.28rem #ffffff;
		animation: ct-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ct-cloud-1 {
		top: 1.1rem;
		left: 27%;
	}

	.ct-cloud-2 {
		top: 2.55rem;
		right: 22%;
		width: 2.9rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ct-stage[data-part='night'] .ct-cloud {
		opacity: 0.22;
	}

	@keyframes ct-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ct-sun-pulse {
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

	.ct-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 43%;
		background: linear-gradient(#9fd175, #79b25a);
	}

	.ct-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ct-hill-1 {
		bottom: 33%;
		left: -8%;
		width: 56%;
		height: 4.4rem;
		background: #b4dd8c;
	}

	.ct-hill-2 {
		bottom: 33%;
		right: -10%;
		width: 60%;
		height: 5rem;
		background: #9fd175;
	}

	.ct-bush {
		position: absolute;
		bottom: 2.3rem;
		width: 2.5rem;
		height: 1.25rem;
		border-radius: 999px 999px 0 0;
		background: #6ea84e;
		box-shadow: 0.85rem 0.3rem 0 -0.15rem #79b25a;
	}

	.ct-bush-1 {
		left: 6%;
	}

	.ct-bush-2 {
		right: 7%;
	}

	.ct-flower {
		position: absolute;
		z-index: 4;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.36rem 0 0 -0.1rem #ffffff,
			-0.36rem 0 0 -0.1rem #ffffff,
			0 0.36rem 0 -0.1rem #ffffff,
			0 -0.36rem 0 -0.1rem #ffffff;
		pointer-events: none;
	}

	.ct-flower-1 {
		left: 1.2rem;
		bottom: 0.55rem;
	}

	.ct-flower-2 {
		right: 1.3rem;
		bottom: 0.6rem;
	}

	/* ── Clock tower ──────────────────────────────────────────────────────── */
	.ct-tower {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 0 auto;
		padding-top: 1.95rem;
	}

	.ct-flag {
		position: absolute;
		top: 0;
		left: 50%;
		margin-left: -0.07rem;
		width: 0.14rem;
		height: 1.6rem;
		border-radius: 2px;
		background: #8f5b28;
		z-index: 3;
	}

	.ct-flag::after {
		content: '';
		position: absolute;
		left: 0.14rem;
		top: 0.06rem;
		width: 1.05rem;
		height: 0.62rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
	}

	.ct-roof {
		position: relative;
		z-index: 2;
		width: 7rem;
		height: 2.4rem;
		background: linear-gradient(180deg, #ef6a61, #d84f48);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		box-shadow: 0 0.2rem 0.3rem rgba(80, 30, 20, 0.2);
	}

	.ct-body {
		position: relative;
		z-index: 2;
		margin-top: -0.15rem;
		padding: 0.5rem 0.55rem 0.5rem;
		border-radius: 0.5rem 0.5rem 0.95rem 0.95rem;
		background: repeating-linear-gradient(180deg, #efe4d3 0 0.95rem, #e2d3bc 0.95rem 1.05rem);
		border: 2px solid #b9a17f;
		border-top: none;
		box-shadow:
			0 0.35rem 0.6rem rgba(60, 40, 10, 0.25),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5);
	}

	.ct-clock {
		width: 5.7rem;
		aspect-ratio: 1;
		border-radius: 0.65rem;
		overflow: hidden;
		border: 3px solid #8f5b28;
		background: #fff8ea;
		box-shadow:
			inset 0 0.1rem 0.3rem rgba(80, 50, 20, 0.25),
			0 0.15rem 0 rgba(255, 255, 255, 0.45);
	}

	.ct-clock :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-door {
		display: block;
		width: 1.5rem;
		height: 1.7rem;
		margin: 0.34rem auto 0;
		border-radius: 0.75rem 0.75rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #b97c42, #8f5b28);
		box-shadow: inset 0 0.1rem 0 rgba(255, 230, 190, 0.35);
	}

	.ct-bunny {
		position: absolute;
		z-index: 3;
		left: 1.5rem;
		bottom: 2.75rem;
		width: 4.1rem;
		height: 4.1rem;
		pointer-events: none;
	}

	.ct-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-bunny.hop {
		animation: ct-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ct-bunny-hop {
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

	/* ── Wooden plaques + honey medallions ────────────────────────────────── */
	.ct-plaques {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.55rem;
		margin-top: 0.6rem;
		padding: 0 0.2rem;
	}

	.ct-plaque {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.4rem;
		min-width: 3.4rem;
		max-width: 100%;
		padding: 0.38rem 0.85rem 0.38rem 0.5rem;
		border-radius: 1.05rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f7e5c6);
		box-shadow:
			0 0.3rem 0 #a86d34,
			0 0.45rem 0.8rem rgba(60, 35, 10, 0.24);
		font: inherit;
		font-weight: 800;
		font-size: 1.12rem;
		color: #5b3a1e;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease,
			border-color 150ms ease,
			opacity 150ms ease;
	}

	.ct-plaque:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ct-plaque:disabled {
		opacity: 0.92;
		cursor: default;
	}

	.ct-plaque[data-kind='hour'] {
		padding: 0.38rem 0.9rem 0.38rem 0.5rem;
		font-size: 1.25rem;
	}

	.ct-plaque.good {
		opacity: 1;
		transform: translateY(-0.18rem) scale(1.03);
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffe9c2);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #a86d34,
			0 0.5rem 1rem rgba(140, 90, 20, 0.28);
		animation: ct-opt-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
		z-index: 6;
	}

	.ct-plaque.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff8f7, #ffe3df);
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.42),
			0 0.3rem 0 #a86d34;
		animation: ct-wobble 420ms ease-in-out 1;
		z-index: 6;
	}

	.ct-plaque.glow {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffe9c2);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #a86d34;
		animation: ct-glow-pulse 1s ease-in-out infinite;
		z-index: 6;
	}

	@keyframes ct-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.02rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes ct-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes ct-glow-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.045);
		}
	}

	.ct-opt-label {
		position: relative;
		z-index: 2;
		white-space: nowrap;
	}

	/* Sky glyphs on part plaques */
	.ct-glyph {
		position: relative;
		flex: none;
		display: block;
		width: 1em;
		height: 1em;
		font-size: 1.95rem;
		border-radius: 50%;
		overflow: hidden;
		border: 2px solid rgba(255, 253, 247, 0.9);
		box-shadow: 0 0.12rem 0.28rem rgba(90, 55, 20, 0.22);
	}

	.ct-glyph i {
		position: absolute;
		display: block;
		left: 50%;
		top: 50%;
	}

	.ct-glyph-morning {
		background: linear-gradient(180deg, #ffc999 0%, #ffe9c4 58%, #9fd175 58% 100%);
	}

	.ct-glyph-morning i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffc04a 62%, #f08a3c);
		transform: translate(-50%, -46%);
	}

	.ct-glyph-day {
		background: linear-gradient(180deg, #8fd0ff 0%, #c8ebff 100%);
	}

	.ct-glyph-day i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0.22em rgba(255, 210, 74, 0.8);
		transform: translate(-50%, -54%);
	}

	.ct-glyph-night {
		background: linear-gradient(180deg, #27346a 0%, #3c4a86 100%);
	}

	.ct-glyph-night i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: #f4f1c8;
		box-shadow: inset -0.15em 0.04em 0 0 #2c3a70;
		transform: translate(-46%, -50%) rotate(-18deg);
	}

	.ct-glyph-night::after {
		content: '';
		position: absolute;
		top: 0.22em;
		right: 0.2em;
		width: 0.09em;
		height: 0.09em;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: -0.18em 0.14em 0 -0.01em #fff3c4;
	}

	/* Honey hour medallion */
	.ct-medallion {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #ffe08a, #f5a623 62%, #d9871c);
		border: 2.5px solid #fffdf7;
		box-shadow: 0 0.16rem 0.3rem rgba(140, 90, 20, 0.3);
		color: #ffffff;
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 2px 0 rgba(140, 80, 10, 0.35);
	}

	.ct-num {
		display: block;
		line-height: 1;
	}

	/* Check badge + sparks on the chosen plaque */
	.ct-check {
		position: absolute;
		top: -0.5rem;
		right: -0.5rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: ct-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ct-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.ct-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.ct-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ct-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ct-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ct-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ct-spark-fly {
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

	.ct-feedback {
		margin-bottom: 0.1rem;
	}

	.ct-hint-box {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.ct-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ct-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.ct-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ct-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ct-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ct-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.ct-prompt {
			margin-top: 0.35rem;
			font-size: 1.28rem;
		}

		.ct-helper {
			margin-top: 0.25rem;
			padding: 0.22rem 0.5rem;
			font-size: 0.84rem;
		}

		.ct-pips {
			margin: 0.3rem 0 0.2rem;
		}

		.ct-stage {
			border-radius: 1.15rem;
			padding: 0.3rem 0.4rem 0.55rem;
		}

		.ct-tower {
			padding-top: 1.3rem;
		}

		.ct-flag {
			height: 1.05rem;
		}

		.ct-flag::after {
			width: 0.85rem;
			height: 0.5rem;
		}

		.ct-roof {
			width: 5.3rem;
			height: 1.7rem;
		}

		.ct-body {
			padding: 0.3rem 0.38rem 0.3rem;
		}

		.ct-clock {
			width: 4.3rem;
			border-width: 2.5px;
		}

		.ct-door {
			width: 1.2rem;
			height: 1.2rem;
			margin-top: 0.2rem;
		}

		.ct-bunny {
			left: 0.55rem;
			bottom: 2.2rem;
			width: 3rem;
			height: 3rem;
		}

		.ct-sun {
			top: 0.55rem;
			right: 8%;
			width: 2.1rem;
			height: 2.1rem;
		}

		.ct-cloud {
			width: 2.9rem;
			height: 0.8rem;
		}

		.ct-cloud-1 {
			top: 0.75rem;
			left: 24%;
		}

		.ct-cloud-2 {
			top: 1.85rem;
			right: 20%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.ct-plaques {
			gap: 0.35rem;
			margin-top: 0.35rem;
			padding: 0;
		}

		.ct-plaque {
			min-height: 2.95rem;
			padding: 0.28rem 0.62rem 0.28rem 0.38rem;
			gap: 0.35rem;
			font-size: 1rem;
			border-radius: 0.9rem;
		}

		.ct-plaque[data-kind='hour'] {
			padding: 0.32rem 0.72rem 0.32rem 0.4rem;
			font-size: 1.12rem;
		}

		.ct-glyph {
			font-size: 1.7rem;
		}

		.ct-medallion {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.1rem;
		}

		.ct-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.ct-feedback {
			min-height: 1.8rem;
			margin-top: 0.25rem;
			font-size: 1.35rem;
		}

		.ct-hint-box {
			margin-top: 0.55rem;
			font-size: 1rem;
			padding: 0.55rem 0.75rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.ct-wrap *,
		.ct-wrap *::before,
		.ct-wrap *::after {
			transition-duration: 0s !important;
		}

		.ct-sun,
		.ct-cloud,
		.ct-star,
		.ct-bunny.hop,
		.ct-plaque.good,
		.ct-plaque.wrong,
		.ct-plaque.glow,
		.ct-burst,
		.ct-spark,
		.ct-check,
		.ct-win-art,
		.ct-win-cue :global(svg) {
			animation: none !important;
		}

		.ct-burst {
			display: none !important;
		}

		.ct-bunny.hop,
		.ct-plaque.good,
		.ct-plaque.wrong,
		.ct-plaque.glow,
		.ct-check,
		.ct-win-art,
		.ct-win-cue :global(svg) {
			transform: none !important;
		}
	}
</style>
