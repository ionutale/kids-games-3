<script lang="ts">
	/**
	 * Last sound — Sound-bot scanner.
	 * A toy-factory conveyor carries the picture card past a friendly boxy CSS robot
	 * (screen face, antenna, arms) and three large sound buttons sit on the console.
	 * The child presses the button that matches the picture's ending sound: a scanner
	 * beam sweeps the picture, the robot screen shows the ending letter and word in
	 * green, its arms raise, 6 sparks fly and the localized "Yes!" holds for 1040 ms
	 * while the honey pip waits empty, then fills and advances. A wrong button turns
	 * coral and wobbles, the robot shakes, the localized "Try again!" shows and the
	 * buttons lock for 900 ms (misses counted, no fail state). Hints come after 20 s
	 * idle or "? Help": stage 1 explains the scanner, stage 2 highlights the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_LAST_SOUND_LEVEL,
		LAST_SOUND_ROUNDS,
		getLastSoundLevel,
		pickRounds,
		type LastSoundRound
	} from '#lib/last-sound.js';
	import type { SoundWord } from '#lib/first-sound.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';
	import FirstSoundArt from '#lib/components/FirstSoundArt.svelte';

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

	let rounds = $state<LastSoundRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<string | null>(null);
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
	const config = $derived(getLastSoundLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	// FirstSoundArt has no cup/bed branch; the real page maps both to the cat art.
	const pictureWord = $derived<SoundWord>(
		current && current.word !== 'cup' && current.word !== 'bed' ? current.word : 'cat'
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/last-sound', { locale }));
	const nextHref = $derived(localizeHref(`/play/last-sound/${levelNumber + 1}`, { locale }));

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
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: LAST_SOUND_ROUNDS }, () => false);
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
		pips = Array.from({ length: LAST_SOUND_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['last-sound'].cleared, levelNumber);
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

	function answer(option: string): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= LAST_SOUND_ROUNDS;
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
					clearLevel(progress, 'last-sound', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.lastsound_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ls-prompt">…</p>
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
			<div class="ls-wrap">
				<p class="ls-prompt">{m.lastsound_prompt()}</p>
				<p class="ls-helper">{m.lastsound_bot_hint()}</p>
				<div class="ls-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="ls-pip" class:full={done}></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="ls-stage ss-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-word={current.word}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-scan={correct ? 'matched' : wrongActive ? 'miss' : 'idle'}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="ss-scene" aria-hidden="true">
							<span class="ss-window"><i></i></span>
							<span class="ss-gear g1"></span>
							<span class="ss-gear g2"></span>
							<span class="ss-pipe"></span>
							<span class="ss-floor"></span>
						</div>

						<div class="ss-bot" class:cheer={correct} class:shake={wrongActive} aria-hidden="true">
							<span class="ss-antenna"><i class="ss-antenna-ball"></i></span>
							<div class="ss-head">
								<div
									class="ss-screen"
									class:good={correct}
									class:wrong={wrongActive}
									data-screen={correct ? 'good' : wrongActive ? 'wrong' : 'idle'}
								>
									{#if correct}
										<span class="ss-screen-letter">{current.answer}</span>
										<span class="ss-screen-word">{current.word}</span>
									{:else if wrongActive}
										<span class="ss-screen-x">×</span>
									{:else}
										<span class="ss-eyes"><i></i><i></i></span>
									{/if}
								</div>
							</div>
							<div class="ss-body">
								<span class="ss-chest"><i></i><i></i><i></i></span>
							</div>
							<span class="ss-arm l" data-raised={correct ? 'true' : 'false'}>
								<i class="ss-grip"></i>
							</span>
							<span class="ss-arm r" data-raised={correct ? 'true' : 'false'}>
								<i class="ss-grip"></i>
							</span>
						</div>

						<div class="ss-belt-area">
							<div class="ss-picture" class:good={correct}>
								<span class="ss-picture-art" data-picture>
									<FirstSoundArt word={pictureWord} />
								</span>
								<span class="ls-word-label ss-word-label" class:good={correct}>
									{current.word.slice(0, -1)}<strong class="ls-word-last">
										{current.word.slice(-1)}
									</strong>
								</span>
								{#if correct}
									<span class="ss-beam" data-beam aria-hidden="true"></span>
								{/if}
							</div>
							<div class="ss-conveyor" aria-hidden="true">
								<span class="ss-belt"></span>
								<i class="ss-roller r1"></i>
								<i class="ss-roller r2"></i>
								<i class="ss-roller r3"></i>
							</div>
							<div
								class="ss-scan-ind"
								class:good={correct}
								class:wrong={wrongActive}
								data-scan={correct ? 'matched' : wrongActive ? 'miss' : 'idle'}
								aria-hidden="true"
							>
								<i class="ss-scan-dot"></i>
								<span class="ss-scan-mark">
									{correct ? '✓' : wrongActive ? '✗' : '···'}
								</span>
							</div>
						</div>

						<div class="ss-panel" role="group" aria-label={m.lastsound_prompt()}>
							<span class="ss-panel-label" aria-hidden="true">
								<i></i><i></i><i></i>
							</span>
							<div class="ss-buttons">
								{#each current.options as option (option)}
									<button
										class="ls-option ss-btn"
										class:good={correct && option === current.answer}
										class:wrong={wrongActive && wrongValue === option}
										type="button"
										data-option={option}
										disabled={feedback !== null}
										aria-label={option}
										onclick={() => answer(option)}
									>
										<span class="ss-btn-letter">{option}</span>
									</button>
								{/each}
							</div>
						</div>

						{#if correct}
							<span class="ls-burst ss-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="ls-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
					</div>
				{/key}

				<p
					class="feedback ls-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box ls-hint">
						{#if stage === 1}
							{m.lastsound_bot_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="ls-wrap">
				<div
					class="ls-stage ls-done"
					class:reduced
					data-phase="done"
					data-board={LAST_SOUND_ROUNDS}
					data-word={lastRound.word}
					data-answer={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="ls-win-art" aria-hidden="true">
							<span class="ls-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="ls-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="ls-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_LAST_SOUND_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_LAST_SOUND_LEVEL}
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
			<p class="ls-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ls-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ls-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.ls-helper {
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

	.ls-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.ls-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.ls-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.ls-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.ls-hint {
		margin-top: 0.85rem;
	}

	/* ── Sound-bot scanner stage ───────────────────────────────────────────── */
	.ls-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.3rem;
		overflow: hidden;
		min-height: 21.5rem;
		border: 3px solid #e6cfa8;
	}

	.ls-done {
		min-height: 0;
		margin-top: 0;
		border: 0;
		border-radius: 0;
		overflow: visible;
	}

	.ls-option {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		margin: 0;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition: transform 140ms ease;
	}

	.ls-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ls-option:disabled {
		cursor: default;
	}

	.ls-word-label {
		display: inline-flex;
		align-items: baseline;
		gap: 0.02em;
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.15;
		color: var(--ink-soft);
		transition: color 160ms ease;
	}

	.ls-word-last {
		font-size: 1.18em;
		color: var(--ink);
		transition:
			color 160ms ease,
			background-color 160ms ease;
	}

	.ls-word-label.good {
		color: #3f8f42;
	}

	.ls-word-label.good .ls-word-last {
		color: #2f7a33;
		background: #dff2d6;
		border-radius: 0.3rem;
		padding: 0 0.14rem;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.25);
	}

	.ls-burst {
		position: absolute;
		left: 50%;
		top: 37%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ls-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff7e0;
		animation: ls-spark-fly 0.72s cubic-bezier(0.2, 0.7, 0.3, 1) both;
		animation-delay: var(--delay, 0ms);
	}

	.ls-spark:nth-child(2n) {
		border-radius: 2px;
		background: #6fbf73;
	}

	.ls-spark:nth-child(3n) {
		background: #f5a623;
	}

	@keyframes ls-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes ls-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	.ss-stage {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr);
		grid-template-rows: auto auto;
		gap: 0.5rem 0.9rem;
		align-items: center;
		padding: 0.85rem 0.9rem 0.8rem;
		background: linear-gradient(#d9eef7 0%, #eef8fb 54%, #f6e6c8 54%, #efd9b4 100%);
		border-color: #e2cda8;
	}

	.ss-scene,
	.ss-scene span {
		position: absolute;
		display: block;
		pointer-events: none;
	}

	.ss-scene {
		inset: 0;
		z-index: 0;
	}

	.ss-window {
		left: 1rem;
		top: 0.9rem;
		width: 5.2rem;
		height: 3.1rem;
		border-radius: 0.6rem;
		background: linear-gradient(#bfe5ff, #e8f6ff);
		border: 3px solid #b9d3e0;
		overflow: hidden;
	}

	.ss-window i {
		position: absolute;
		right: -0.6rem;
		top: 0.5rem;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: #ffd66e;
		opacity: 0.85;
	}

	.ss-gear {
		border-radius: 50%;
		background:
			radial-gradient(circle, #fff7ec 0 22%, transparent 23%),
			repeating-conic-gradient(#d8c6a8 0 18deg, #b9a17e 18deg 36deg);
		border: 3px solid #b9a17e;
		animation: ss-gear-spin 9s linear infinite;
		opacity: 0.85;
	}

	.ss-gear.g1 {
		right: 1.3rem;
		top: 0.7rem;
		width: 2.6rem;
		height: 2.6rem;
	}

	.ss-gear.g2 {
		right: 3.4rem;
		top: 2.4rem;
		width: 1.7rem;
		height: 1.7rem;
		animation-direction: reverse;
	}

	.ss-pipe {
		left: 0;
		right: 0;
		top: 4.1rem;
		height: 0.5rem;
		background: linear-gradient(#d8cbb6, #b9a688);
		border-top: 2px solid #a48f6e;
		border-bottom: 2px solid #a48f6e;
		opacity: 0.65;
	}

	.ss-floor {
		left: 0;
		right: 0;
		bottom: 0;
		height: 30%;
		background:
			repeating-linear-gradient(90deg, rgba(122, 84, 52, 0.1) 0 2px, transparent 2px 2.6rem),
			linear-gradient(#f1dfc2, #e6cfa8);
		border-top: 3px solid #d8bd92;
	}

	@keyframes ss-gear-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.ss-bot {
		position: relative;
		z-index: 2;
		justify-self: center;
		width: 7.2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ss-bot.cheer {
		animation: ss-bot-cheer 0.6s cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.ss-bot.shake {
		animation: ss-bot-shake 0.45s ease;
	}

	@keyframes ss-bot-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.65rem) rotate(-3deg);
		}
		65% {
			transform: translateY(-0.2rem) rotate(3deg);
		}
	}

	@keyframes ss-bot-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	.ss-antenna {
		position: relative;
		width: 0.24rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #b07a35;
	}

	.ss-antenna-ball {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: #e4574f;
		border: 2px solid #fff7ec;
		box-shadow: 0 0 0 2px #f0c9a0;
		transform: translateX(-50%);
		transition:
			background-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-stage.good .ss-antenna-ball {
		background: #6fbf73;
		box-shadow: 0 0 0 0.3rem rgba(111, 191, 115, 0.3);
		animation: ss-antenna-glow 0.9s ease-in-out infinite;
	}

	@keyframes ss-antenna-glow {
		0%,
		100% {
			box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.28);
		}
		50% {
			box-shadow: 0 0 0 0.5rem rgba(111, 191, 115, 0.42);
		}
	}

	.ss-head {
		position: relative;
		display: grid;
		place-items: center;
		width: 7rem;
		height: 5.1rem;
		margin-top: 0.35rem;
		border-radius: 1.2rem;
		background: linear-gradient(#f7c873, #eeb356);
		border: 3px solid #b07a35;
		box-shadow:
			inset 0 -0.3rem 0 rgba(160, 100, 35, 0.25),
			0 0.3rem 0 rgba(122, 84, 52, 0.16);
	}

	.ss-head::before,
	.ss-head::after {
		content: '';
		position: absolute;
		top: 50%;
		width: 0.6rem;
		height: 1.5rem;
		border-radius: 0.3rem;
		background: #d99a3f;
		border: 2px solid #b07a35;
		transform: translateY(-50%);
	}

	.ss-head::before {
		left: -0.62rem;
	}

	.ss-head::after {
		right: -0.62rem;
	}

	.ss-screen {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		width: 5.7rem;
		height: 3.4rem;
		border-radius: 0.75rem;
		background: #2b3440;
		border: 3px solid #d9a441;
		box-shadow: inset 0 0 0.6rem rgba(0, 0, 0, 0.35);
		overflow: hidden;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-screen.good {
		background: #dff5d8;
		border-color: #3f8f42;
		box-shadow: 0 0 0 3px rgba(95, 174, 98, 0.28);
	}

	.ss-screen.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.22);
	}

	.ss-screen-letter {
		font-size: 2rem;
		font-weight: 900;
		line-height: 1;
		color: #2f7a33;
	}

	.ss-screen-word {
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.02em;
		color: #2f7a33;
	}

	.ss-eyes {
		display: flex;
		gap: 1.1rem;
	}

	.ss-eyes i {
		width: 0.65rem;
		height: 0.65rem;
		border-radius: 50%;
		background: #9fe3ff;
		box-shadow: 0 0 0.45rem rgba(159, 227, 255, 0.9);
		animation: ss-eye-blink 2.8s ease-in-out infinite;
	}

	.ss-eyes i:nth-child(2) {
		animation-delay: 0.12s;
	}

	@keyframes ss-eye-blink {
		0%,
		44%,
		52%,
		100% {
			transform: scaleY(1);
		}
		48% {
			transform: scaleY(0.12);
		}
	}

	.ss-screen-x {
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		color: #b93a34;
	}

	.ss-body {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.8rem;
		height: 3.2rem;
		margin-top: 0.25rem;
		border-radius: 0.7rem 0.7rem 1rem 1rem;
		background: linear-gradient(#8fd0e2, #5aa9e6);
		border: 3px solid #3f7f9a;
		box-shadow:
			inset 0 -0.25rem 0 rgba(40, 90, 120, 0.22),
			0 0.25rem 0 rgba(122, 84, 52, 0.14);
	}

	.ss-chest {
		display: flex;
		gap: 0.3rem;
		padding: 0.25rem 0.45rem;
		border-radius: 0.4rem;
		background: rgba(255, 255, 255, 0.4);
		border: 2px solid #3f7f9a;
	}

	.ss-chest i {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.ss-chest i:nth-child(2) {
		background: #6fbf73;
	}

	.ss-chest i:nth-child(3) {
		background: #e4574f;
	}

	.ss-stage.good .ss-chest i {
		animation: idle-shine 0.9s ease-in-out infinite;
	}

	.ss-arm {
		position: absolute;
		top: 6.55rem;
		z-index: -1;
		display: block;
		width: 1rem;
		height: 2.6rem;
		border-radius: 999px;
		background: #e8d2ad;
		border: 3px solid #b07a35;
		transform-origin: 50% 12%;
		transition: transform 220ms cubic-bezier(0.2, 1.4, 0.4, 1);
	}

	.ss-arm.l {
		left: 0.6rem;
		transform: rotate(18deg);
	}

	.ss-arm.r {
		right: 0.6rem;
		transform: rotate(-18deg);
	}

	.ss-bot.cheer .ss-arm.l {
		transform: rotate(150deg);
	}

	.ss-bot.cheer .ss-arm.r {
		transform: rotate(-150deg);
	}

	.ss-grip {
		position: absolute;
		left: 50%;
		bottom: -0.35rem;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #f7c873;
		border: 2.5px solid #b07a35;
		transform: translateX(-50%);
	}

	.ss-belt-area {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		min-width: 0;
		padding-top: 0.3rem;
	}

	.ss-picture {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		min-width: 8rem;
		padding: 0.35rem 0.75rem 0.3rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 4px solid #b98552;
		box-shadow:
			0 0.32rem 0 rgba(122, 84, 52, 0.2),
			inset 0 0 0 2px #f0dfc8;
		overflow: hidden;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-picture.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.26),
			0 0.32rem 0 rgba(63, 143, 66, 0.22),
			inset 0 0 0 2px #dff2d6;
	}

	.ss-picture-art {
		display: grid;
		place-items: center;
		width: 4.7rem;
		height: 4.7rem;
	}

	.ss-picture-art :global(.last-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-picture-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-beam {
		position: absolute;
		top: 0;
		bottom: 0;
		left: -45%;
		width: 42%;
		z-index: 3;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(255, 214, 102, 0.82),
			rgba(111, 191, 115, 0.7),
			transparent
		);
		border-left: 2px solid rgba(255, 255, 255, 0.75);
		mix-blend-mode: multiply;
		animation: ss-scan-sweep 0.7s ease-in-out both;
	}

	@keyframes ss-scan-sweep {
		0% {
			left: -45%;
			opacity: 0;
		}
		18% {
			opacity: 1;
		}
		82% {
			opacity: 1;
		}
		100% {
			left: 100%;
			opacity: 0;
		}
	}

	.ss-conveyor {
		position: relative;
		width: 100%;
		max-width: 17rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #6f7f8c;
		border: 3px solid #4d5b66;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.2);
		overflow: hidden;
	}

	.ss-belt {
		position: absolute;
		inset: 0;
		display: block;
		background: repeating-linear-gradient(90deg, #9fb0bd 0 1rem, #7d8d9a 1rem 2rem);
		animation: ss-belt-slide 1.6s linear infinite;
	}

	@keyframes ss-belt-slide {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(2rem);
		}
	}

	.ss-roller {
		position: absolute;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #e9eef2;
		border: 2px solid #6a7a87;
		transform: translateY(-50%);
	}

	.ss-roller.r1 {
		left: 7%;
	}

	.ss-roller.r2 {
		left: 50%;
	}

	.ss-roller.r3 {
		right: 7%;
	}

	.ss-scan-ind {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.16rem 0.55rem;
		border-radius: 999px;
		background: #fff8e8;
		border: 2px solid #e0c9a0;
		font-size: 0.72rem;
		font-weight: 800;
		color: var(--ink-soft);
		white-space: nowrap;
		line-height: 1;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.ss-scan-dot {
		display: block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #c8b089;
		transition: background-color 160ms ease;
	}

	.ss-scan-mark {
		display: block;
		letter-spacing: 0.08em;
	}

	.ss-scan-ind.good {
		background: #e6f7df;
		border-color: #5fae62;
		color: #2f7a33;
	}

	.ss-scan-ind.good .ss-scan-dot {
		background: #3f8f42;
	}

	.ss-scan-ind.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
	}

	.ss-scan-ind.wrong .ss-scan-dot {
		background: #e4574f;
	}

	.ss-panel {
		grid-column: 1 / -1;
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.42rem 0.6rem 0.5rem;
		border-radius: 1rem;
		background: linear-gradient(#f7e6c6, #efd7ae);
		border: 3px solid #cfa76a;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			0 0.25rem 0 rgba(122, 84, 52, 0.12);
	}

	.ss-panel-label {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		height: 0.75rem;
	}

	.ss-panel-label i {
		display: block;
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #b9965f;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
	}

	.ss-panel-label i:nth-child(1) {
		background: #f5a623;
	}

	.ss-panel-label i:nth-child(3) {
		background: #6fbf73;
	}

	.ss-buttons {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: nowrap;
	}

	.ss-btn {
		width: 4.5rem;
		height: 4.5rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		border: 3px solid #d9a441;
		background: #fff7e6;
		box-shadow:
			0 0.25rem 0 #c58a36,
			0 0.4rem 0.6rem rgba(122, 84, 52, 0.15);
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease,
			transform 120ms ease;
	}

	.ss-btn:hover:not(:disabled) {
		border-color: #5aa9e6;
		transform: translateY(-2px);
	}

	.ss-btn-letter {
		font-size: 2.3rem;
		font-weight: 900;
		line-height: 1;
		color: var(--ink);
		transition: color 160ms ease;
	}

	.ss-btn.good {
		background: #3f8f42;
		border-color: #2f7a33;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0.25rem 0 #246026;
		transform: translateY(-2px);
	}

	.ss-btn.good .ss-btn-letter {
		color: #ffffff;
	}

	.ss-btn.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0.25rem 0 #c6453f;
		animation: ls-wobble 0.45s ease;
	}

	.ss-btn.wrong .ss-btn-letter {
		color: #b93a34;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.ls-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.ls-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ls-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ls-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ls-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ls-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.ls-prompt {
			font-size: 1.45rem;
		}
		.ls-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}
		.ls-stage {
			min-height: 0;
			border-radius: 1.05rem;
		}
		.ss-stage {
			grid-template-columns: 4.8rem minmax(0, 1fr);
			gap: 0.35rem 0.45rem;
			padding: 0.65rem 0.45rem 0.55rem;
		}
		.ss-window {
			left: 0.4rem;
			top: 0.5rem;
			width: 3.6rem;
			height: 2.2rem;
		}
		.ss-gear.g1 {
			right: 0.4rem;
			top: 0.4rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.ss-gear.g2 {
			right: 2rem;
			top: 1.7rem;
			width: 1.2rem;
			height: 1.2rem;
		}
		.ss-pipe {
			top: 2.8rem;
			height: 0.36rem;
		}
		.ss-bot {
			width: 4.4rem;
		}
		.ss-antenna {
			height: 0.8rem;
		}
		.ss-antenna-ball {
			width: 0.65rem;
			height: 0.65rem;
			top: -0.42rem;
		}
		.ss-head {
			width: 4.4rem;
			height: 3.3rem;
			margin-top: 0.28rem;
			border-radius: 0.8rem;
			border-width: 2.5px;
		}
		.ss-head::before,
		.ss-head::after {
			width: 0.38rem;
			height: 1rem;
			border-width: 2px;
		}
		.ss-head::before {
			left: -0.42rem;
		}
		.ss-head::after {
			right: -0.42rem;
		}
		.ss-screen {
			width: 3.55rem;
			height: 2.2rem;
			border-radius: 0.5rem;
			border-width: 2px;
		}
		.ss-screen-letter {
			font-size: 1.35rem;
		}
		.ss-screen-word {
			font-size: 0.55rem;
		}
		.ss-eyes {
			gap: 0.6rem;
		}
		.ss-eyes i {
			width: 0.45rem;
			height: 0.45rem;
		}
		.ss-screen-x {
			font-size: 1.3rem;
		}
		.ss-body {
			width: 3rem;
			height: 2.1rem;
			margin-top: 0.18rem;
			border-width: 2.5px;
		}
		.ss-chest {
			gap: 0.2rem;
			padding: 0.14rem 0.24rem;
			border-width: 1.5px;
		}
		.ss-chest i {
			width: 0.3rem;
			height: 0.3rem;
		}
		.ss-arm {
			top: 4.15rem;
			width: 0.7rem;
			height: 1.7rem;
			border-width: 2.5px;
		}
		.ss-arm.l {
			left: 0.24rem;
		}
		.ss-arm.r {
			right: 0.24rem;
		}
		.ss-grip {
			width: 0.7rem;
			height: 0.7rem;
			bottom: -0.28rem;
			border-width: 2px;
		}
		.ss-picture {
			min-width: 6.6rem;
			padding: 0.26rem 0.55rem 0.24rem;
			border-width: 3px;
		}
		.ss-picture-art {
			width: 4rem;
			height: 4rem;
		}
		.ss-conveyor {
			max-width: 12rem;
			height: 1.15rem;
			border-width: 2.5px;
		}
		.ss-scan-ind {
			font-size: 0.62rem;
			padding: 0.12rem 0.42rem;
			gap: 0.25rem;
		}
		.ss-scan-dot {
			width: 0.45rem;
			height: 0.45rem;
		}
		.ss-panel {
			padding: 0.34rem 0.3rem 0.4rem;
			gap: 0.22rem;
			border-width: 2.5px;
		}
		.ss-panel-label {
			height: 0.62rem;
			gap: 0.28rem;
		}
		.ss-panel-label i {
			width: 0.36rem;
			height: 0.36rem;
		}
		.ss-buttons {
			gap: 0.26rem;
		}
		.ss-btn {
			width: clamp(2.75rem, 12.5vw, 3.3rem);
			height: 3.35rem;
			border-radius: 0.8rem;
			border-width: 2.5px;
		}
		.ss-btn-letter {
			font-size: 1.8rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.reduced :global(*),
	.reduced :global(*::before),
	.reduced :global(*::after) {
		animation: none !important;
		transition: none !important;
	}

	.reduced .ls-burst {
		display: none !important;
	}

	.reduced .ss-beam {
		left: 28%;
		width: 44%;
		opacity: 0.5;
	}

	.reduced .ss-btn:hover:not(:disabled),
	.reduced .ss-btn.good {
		transform: none;
	}
</style>
