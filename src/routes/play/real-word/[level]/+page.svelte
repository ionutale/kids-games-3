<script lang="ts">
	/**
	 * Real or nonsense — Word-bot checker.
	 * A toy factory with a friendly boxy robot behind a conveyor word scanner:
	 * the word sits on a big scanner card under the scanner arch and console
	 * buttons read Real / Nonsense. Pressing the right button sweeps a scanner
	 * beam over the word, then the robot screen and face turn green with the
	 * localized answer word, the arms go up, six sparks fly and the honey pip
	 * waits through the 1040 ms hold before filling and advancing (or winning).
	 * A wrong press wobbles the card and robot coral, shows Try again! and locks
	 * the buttons for 900 ms (no fail state, misses counted). Hints appear after
	 * 20 s idle or with ? Help: stage 1 explains the word-bot check, stage 2
	 * rings the right console button. Reduced motion keeps the scan/hold/lock
	 * timing, drops the ambient loops, spark burst and confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_REAL_WORD_LEVEL,
		REAL_WORD_ROUNDS,
		getRealWordLevel,
		pickRounds,
		type RealWordId,
		type RealWordItem,
		type RealWordRound
	} from '#lib/real-word.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SCAN_MS = 420;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const WORD_FRIENDS: Partial<Record<RealWordItem, string>> = {
		cat: '🐱',
		dog: '🐶',
		sun: '☀️'
	};

	let rounds = $state<RealWordRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<RealWordId | null>(null);
	let wrongValue = $state<RealWordId | null>(null);
	let scanned = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let scanTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getRealWordLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const stageFeedback = $derived(feedback ?? '');
	const botState = $derived(
		solved ? (scanned ? 'green' : 'scanning') : wrongActive ? 'oops' : 'idle'
	);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintGlow = $derived(stage === 2 && feedback === null && !won && current !== null);
	const friendVisual = $derived.by(() => {
		if (!current) return '✓';
		return current.answer === 'real' ? (WORD_FRIENDS[current.word] ?? '✓') : '✦';
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/real-word', { locale }));
	const nextHref = $derived(localizeHref(`/play/real-word/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	function labelFor(value: RealWordId): string {
		return value === 'real' ? m.realword_real() : m.realword_nonsense();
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
	function clearScanTimer(): void {
		if (scanTimer) {
			clearTimeout(scanTimer);
			scanTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearScanTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		picked = null;
		wrongValue = null;
		scanned = false;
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
		pips = Array.from({ length: REAL_WORD_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: REAL_WORD_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['real-word'].cleared, levelNumber);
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

	function answer(value: RealWordId): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			picked = value;
			feedback = 'correct';
			scanned = false;
			playSfx('correct');
			clearScanTimer();
			scanTimer = setTimeout(() => {
				scanTimer = null;
				if (!alive) return;
				if (feedback === 'correct') scanned = true;
			}, SCAN_MS);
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
					clearLevel(progress, 'real-word', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = null;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.realword_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="rw-prompt">…</p>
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
				<div class="rw-wrap">
					<p class="rw-prompt">{m.realword_prompt()}</p>
					<p class="rw-help-line">{m.realword_bot_hint()}</p>
					<div class="rw-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="rw-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="rw-stage wc-stage"
							data-phase={won ? 'done' : 'answer'}
							data-board={roundIndex + 1}
							data-word={current.word}
							data-answer={current.answer}
							data-feedback={stageFeedback}
							data-scanned={scanned ? 'true' : 'false'}
							data-bot-state={botState}
							role="group"
							aria-label={m.realword_prompt()}
						>
							<div class="wc-scene" aria-hidden="true">
								<span class="wc-wall"></span>
								<i class="wc-lamp l1"></i><i class="wc-lamp l2"></i><i class="wc-lamp l3"></i>
								<i class="wc-gear g1">⚙</i><i class="wc-gear g2">⚙</i>
								<i class="wc-pipe p1"></i><i class="wc-pipe p2"></i>
							</div>
							<div class="wc-factory">
								<div
									class="wc-bot"
									class:scanning={solved && !scanned}
									class:green={solved && scanned}
									class:oops={wrongActive}
								>
									<span class="wc-antenna" aria-hidden="true"><i class="wc-antenna-tip"></i></span>
									<div class="wc-bot-head" aria-hidden="true">
										<span class="wc-ear l"></span><span class="wc-ear r"></span>
										<span class="wc-bot-face">
											<i class="wc-eye l"></i><i class="wc-eye r"></i>
											<i class="wc-mouth"></i>
										</span>
									</div>
									<div class="wc-bot-body">
										<span class="wc-arm l" aria-hidden="true"></span>
										<span class="wc-arm r" aria-hidden="true"></span>
										<div class="wc-screen" data-bot-screen>
											{#if solved && scanned}
												<span class="wc-screen-check" aria-hidden="true">✓</span>
												<span class="wc-answer" data-reveal-answer={current.answer}>
													{labelFor(current.answer)}
												</span>
											{:else}
												<span class="wc-screen-line" aria-hidden="true"></span>
												<span class="wc-screen-word">{current.word}</span>
												<span class="wc-screen-line" aria-hidden="true"></span>
											{/if}
										</div>
										<span class="wc-dots" aria-hidden="true"><i></i><i></i><i></i></span>
									</div>
								</div>
								<div class="wc-conveyor" class:paused={solved}>
									<div class="wc-scanner" class:active={solved}>
										<span class="wc-scanner-post l" aria-hidden="true"></span>
										<span class="wc-scanner-post r" aria-hidden="true"></span>
										<span class="wc-scanner-head" aria-hidden="true">
											<i class="wc-scanner-lens"></i>
										</span>
										{#if solved && !scanned}
											<span class="wc-beam" data-scan-beam aria-hidden="true"></span>
										{/if}
									</div>
									<div
										class="wc-card"
										class:scanning={solved && !scanned}
										class:good={solved && scanned}
										class:wrong={wrongActive}
									>
										<span class="wc-card-word" data-card-word={current.word}>{current.word}</span>
										{#if solved && scanned}
											<span class="wc-card-check" aria-hidden="true">✓</span>
										{/if}
									</div>
									<div class="wc-belt" aria-hidden="true">
										<span class="wc-roller l"></span><span class="wc-roller r"></span>
									</div>
									<span class="wc-belt-legs" aria-hidden="true"><i></i><i></i></span>
								</div>
								<div class="wc-friend-slot">
									{#if solved && scanned}
										<span class="wc-friend" data-friend={current.answer}>
											<span class="wc-friend-art" aria-hidden="true">{friendVisual}</span>
											<small>{labelFor(current.answer)}</small>
										</span>
									{/if}
								</div>
							</div>
							<div class="wc-console" role="group" aria-label={current.word}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="rw-option wc-option"
										class:good={solved && picked === option}
										class:wrong={wrongActive && wrongValue === option}
										class:glow={hintGlow && option === current.answer}
										data-answer={option}
										disabled={busy}
										onclick={() => answer(option)}
									>
										<span class="wc-btn">
											<span class="wc-btn-light" aria-hidden="true"></span>
											<span class="wc-btn-label">{labelFor(option)}</span>
										</span>
									</button>
								{/each}
							</div>
							{#if solved}
								<span class="rw-burst wc-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="rw-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					{/key}

					<p
						class="feedback rw-feedback"
						class:good={solved}
						class:retry={wrongActive}
						data-feedback={stageFeedback}
						aria-live="polite"
					>
						{#if solved}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box rw-hint">
							{#if stage === 1}
								{m.realword_bot_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="rw-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="rw-win-art" aria-hidden="true">
					<span class="rw-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="rw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="rw-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_REAL_WORD_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_REAL_WORD_LEVEL}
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
	.rw-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.rw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.rw-help-line {
		margin: 0 auto 0.5rem;
		max-width: 32rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.rw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.25rem auto 0.6rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.rw-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 110ms ease;
	}

	.rw-pip.full {
		background-color: #ffd66e;
	}

	.rw-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 1.8rem;
		font-size: 1.35rem;
		color: transparent;
	}

	.rw-feedback.good {
		color: #3f8f42;
	}

	.rw-feedback.retry {
		color: #d9534f;
	}

	.rw-hint {
		margin-top: 0.85rem;
	}

	/* ── Word-bot checker stage ───────────────────────────────────────────── */
	.rw-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.wc-stage {
		min-height: 34rem;
		padding: 1.1rem 1rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.55rem;
		border: 2.5px solid #c9d6ee;
		background: linear-gradient(180deg, #eef4ff 0%, #dfe8fb 62%, #cbd8f2 100%);
	}

	.wc-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.wc-wall {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 20% 15%, rgba(255, 255, 255, 0.7), transparent 42%),
			radial-gradient(#c3d2ee 0.09rem, transparent 0.1rem);
		background-size:
			auto,
			1.35rem 1.35rem;
	}

	.wc-lamp {
		position: absolute;
		top: 0;
		width: 2.1rem;
		height: 1.2rem;
		border-radius: 0 0 1rem 1rem;
		background: linear-gradient(180deg, #f5a623, #ffd66e);
		border: 2px solid #c47f17;
		border-top: none;
		box-shadow: 0 0.4rem 0.8rem rgba(255, 214, 110, 0.65);
		animation: wc-lamp-glow 3.2s ease-in-out infinite;
	}

	.wc-lamp.l1 {
		left: 8%;
	}

	.wc-lamp.l2 {
		left: 50%;
		transform: translateX(-50%);
		animation-delay: -1.1s;
	}

	.wc-lamp.l3 {
		right: 8%;
		animation-delay: -2.2s;
	}

	.wc-gear {
		position: absolute;
		color: #9fb0d0;
		font-size: 2.1rem;
		line-height: 1;
		animation: wc-gear-spin 9s linear infinite;
		transform-origin: center;
	}

	.wc-gear.g1 {
		right: 4%;
		top: 4.5rem;
	}

	.wc-gear.g2 {
		left: 4%;
		top: 6.2rem;
		font-size: 1.55rem;
		animation-direction: reverse;
	}

	.wc-pipe {
		position: absolute;
		background: linear-gradient(180deg, #9fb0d0, #8296ba);
		border: 1.5px solid #7c8bab;
		opacity: 0.65;
	}

	.wc-pipe.p1 {
		left: 0;
		right: 0;
		top: 2.35rem;
		height: 0.42rem;
		border-left: none;
		border-right: none;
	}

	.wc-pipe.p2 {
		right: 1.1rem;
		top: 2.35rem;
		bottom: 0;
		width: 0.42rem;
		border-top: none;
		border-bottom: none;
	}

	.wc-factory {
		position: relative;
		z-index: 2;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
	}

	.wc-bot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.55rem;
	}

	.wc-bot.scanning {
		animation: wc-scan-pulse 0.6s ease-in-out infinite alternate;
	}

	.wc-bot.green {
		animation: wc-bot-cheer 0.55s ease both;
	}

	.wc-bot.oops {
		animation: rw-wobble 0.45s ease both;
	}

	.wc-antenna {
		position: relative;
		width: 0.22rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #7c8bab;
	}

	.wc-antenna-tip {
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff, #ffd66e 55%, #f08a1c);
		border: 2px solid #c4841a;
		transform: translateX(-50%);
		animation: wc-antenna-blink 1.8s ease-in-out infinite;
	}

	.wc-bot.green .wc-antenna-tip {
		background: radial-gradient(circle at 35% 30%, #ffffff, #8fe08a 55%, #3f8f42);
		border-color: #2f8735;
		animation: wc-antenna-blink 0.32s ease-in-out infinite;
	}

	.wc-bot.oops .wc-antenna-tip {
		background: radial-gradient(circle at 35% 30%, #ffffff, #ffb3ad 55%, #e4574f);
		border-color: #b93a34;
		animation: none;
	}

	.wc-bot-head {
		position: relative;
		margin-top: 0.35rem;
		width: 8.2rem;
		height: 4.1rem;
		display: grid;
		place-items: center;
		border-radius: 1.4rem;
		border: 3px solid #7c8bab;
		background: linear-gradient(180deg, #c7d4ea, #9fb0d0);
		box-shadow:
			0 0.25rem 0 #66779a,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.5);
	}

	.wc-bot.green .wc-bot-head {
		border-color: #3f8f42;
		box-shadow:
			0 0.25rem 0 #2d6b32,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.5);
	}

	.wc-bot.oops .wc-bot-head {
		border-color: #d9534f;
		box-shadow: 0 0.25rem 0 #b93a34;
	}

	.wc-ear {
		position: absolute;
		top: 50%;
		width: 0.8rem;
		height: 1.35rem;
		border-radius: 0.35rem;
		background: #9fb0d0;
		border: 3px solid #7c8bab;
		transform: translateY(-50%);
	}

	.wc-ear.l {
		left: -0.72rem;
	}

	.wc-ear.r {
		right: -0.72rem;
	}

	.wc-bot-face {
		width: 6.2rem;
		height: 2.8rem;
		border-radius: 0.9rem;
		border: 2.5px solid #1f2740;
		background: #2b3550;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		position: relative;
	}

	.wc-eye {
		width: 0.68rem;
		height: 0.8rem;
		border-radius: 50%;
		background: #9fe3ff;
		box-shadow: 0 0 0.3rem rgba(159, 227, 255, 0.7);
	}

	.wc-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.38rem;
		width: 1.3rem;
		height: 0.42rem;
		border-radius: 0 0 0.7rem 0.7rem;
		background: #9fe3ff;
		transform: translateX(-50%);
	}

	.wc-bot.green .wc-bot-face {
		background: #1f4a2c;
		border-color: #173e23;
	}

	.wc-bot.green .wc-eye,
	.wc-bot.green .wc-mouth {
		background: #b9ffb0;
		box-shadow: 0 0 0.35rem rgba(185, 255, 176, 0.8);
	}

	.wc-bot.oops .wc-bot-face {
		background: #6b1f22;
		border-color: #561619;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-bot.oops .wc-eye,
	.wc-bot.oops .wc-mouth {
		background: #ffd6d0;
		box-shadow: none;
	}

	.wc-bot-body {
		position: relative;
		margin-top: 0.45rem;
		width: 12rem;
		padding: 0.55rem 0.55rem 0.4rem;
		border-radius: 1.2rem;
		border: 3px solid #7c8bab;
		background: linear-gradient(180deg, #d7e2f3, #b3c4e0);
		box-shadow:
			0 0.35rem 0 #66779a,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.55);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
	}

	.wc-bot.green .wc-bot-body {
		border-color: #3f8f42;
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.28rem rgba(255, 214, 110, 0.5);
	}

	.wc-bot.oops .wc-bot-body {
		border-color: #d9534f;
		box-shadow: 0 0.35rem 0 #b93a34;
	}

	.wc-arm {
		position: absolute;
		top: 0.8rem;
		width: 0.55rem;
		height: 2.8rem;
		border-radius: 999px;
		border: 2px solid #66779a;
		background: linear-gradient(180deg, #9fb0d0, #7c8bab);
		transform-origin: 50% 10%;
		transition: transform 220ms ease;
	}

	.wc-arm::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.38rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #c47f17;
		transform: translateX(-50%);
	}

	.wc-arm.l {
		left: -0.72rem;
		transform: rotate(16deg);
	}

	.wc-arm.r {
		right: -0.72rem;
		transform: rotate(-16deg);
	}

	.wc-bot.green .wc-arm.l {
		transform: rotate(148deg);
	}

	.wc-bot.green .wc-arm.r {
		transform: rotate(-148deg);
	}

	.wc-bot.oops .wc-arm.l {
		transform: rotate(42deg);
	}

	.wc-bot.oops .wc-arm.r {
		transform: rotate(-42deg);
	}

	.wc-screen {
		width: 100%;
		min-height: 4.1rem;
		padding: 0.35rem 0.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		border-radius: 0.75rem;
		border: 2.5px solid #e0b264;
		background: #fff4d6;
	}

	.wc-bot.scanning .wc-screen {
		animation: wc-scan-pulse 0.6s ease-in-out infinite alternate;
	}

	.wc-bot.green .wc-screen {
		background: #dff5d8;
		border-color: #5fae62;
		animation: none;
	}

	.wc-bot.oops .wc-screen {
		background: #fde7e5;
		border-color: #e4574f;
		animation: none;
	}

	.wc-screen-line {
		width: 0.28rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #e0b264;
		opacity: 0.7;
	}

	.wc-bot.oops .wc-screen-line {
		background: #e4574f;
	}

	.wc-screen-word,
	.wc-answer {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 0 0.15rem;
		font-size: clamp(1.9rem, 6vw, 2.8rem);
		font-weight: 800;
		line-height: 1;
		color: #4a342e;
	}

	.wc-answer {
		font-size: 1.85rem;
	}

	.wc-bot.oops .wc-screen-word {
		color: #b93a34;
	}

	.wc-bot.green .wc-answer {
		color: #2d6b32;
	}

	.wc-screen-check {
		flex: none;
		width: 1.5rem;
		height: 1.5rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #3f8f42;
		color: #fff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		animation: rw-pop 0.3s ease both;
	}

	.wc-dots {
		display: flex;
		gap: 0.3rem;
	}

	.wc-dots i {
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #7c8bab;
	}

	.wc-bot.green .wc-dots i {
		background: #3f8f42;
	}

	.wc-bot.oops .wc-dots i {
		background: #d9534f;
	}

	.wc-conveyor {
		position: relative;
		width: 100%;
		max-width: 20rem;
		margin-top: 0.15rem;
		padding-bottom: 1.15rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.wc-scanner {
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 18rem;
		height: 8.6rem;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 3;
	}

	.wc-scanner-post {
		position: absolute;
		top: 1.1rem;
		bottom: 1.35rem;
		width: 0.6rem;
		border-radius: 0.3rem;
		border: 2px solid #66779a;
		background: linear-gradient(180deg, #a7b8d6, #8296ba);
	}

	.wc-scanner-post.l {
		left: 0;
	}

	.wc-scanner-post.r {
		right: 0;
	}

	.wc-scanner-head {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.1rem;
		display: grid;
		place-items: center;
		border-radius: 0.55rem;
		border: 2.5px solid #66779a;
		background: linear-gradient(180deg, #c7d4ea, #9fb0d0);
	}

	.wc-scanner-lens {
		width: 3.8rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #26314d;
		box-shadow: 0 0 0.35rem rgba(90, 169, 230, 0.7);
	}

	.wc-scanner.active .wc-scanner-head {
		border-color: #3f8f42;
		box-shadow: 0 0 0 0.2rem rgba(95, 174, 98, 0.25);
	}

	.wc-scanner.active .wc-scanner-lens {
		background: #6fe08a;
		box-shadow: 0 0 0.5rem rgba(111, 224, 138, 0.9);
	}

	.wc-beam {
		position: absolute;
		left: 50%;
		top: 1.25rem;
		width: 6.8rem;
		height: 5.2rem;
		border-radius: 0.2rem;
		background: linear-gradient(
			180deg,
			rgba(111, 224, 138, 0.68),
			rgba(111, 224, 138, 0.2) 70%,
			rgba(111, 224, 138, 0)
		);
		clip-path: polygon(28% 0, 72% 0, 100% 100%, 0 100%);
		transform: translateX(-50%);
		transform-origin: top center;
		animation: wc-beam-sweep 0.42s ease-in-out both;
	}

	.wc-card {
		position: relative;
		z-index: 2;
		width: 12rem;
		min-height: 5rem;
		margin-top: 1.3rem;
		padding: 0.55rem 0.7rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: 1rem;
		border: 3px solid #d9a85c;
		background: #fffaf0;
		box-shadow:
			0 0.35rem 0 #b97a3c,
			0 0 0 0.35rem rgba(197, 214, 240, 0.55);
	}

	.wc-card.scanning {
		animation: wc-card-jiggle 0.42s ease-in-out both;
	}

	.wc-card.good {
		border-color: #3f8f42;
		background: #e9f7e0;
		box-shadow:
			0 0.35rem 0 #2d6b32,
			0 0 0 0.35rem rgba(255, 214, 110, 0.6);
		animation: rw-good-pop 0.34s ease both;
	}

	.wc-card.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: 0 0.35rem 0 #b93a34;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-card-word {
		font-size: clamp(2rem, 6vw, 2.9rem);
		font-weight: 800;
		line-height: 1.05;
		color: #4a342e;
	}

	.wc-card.good .wc-card-word {
		color: #2d6b32;
	}

	.wc-card.wrong .wc-card-word {
		color: #b93a34;
	}

	.wc-card-check {
		flex: none;
		width: 1.6rem;
		height: 1.6rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #3f8f42;
		color: #fff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		animation: rw-pop 0.3s ease both;
	}

	.wc-belt {
		width: 15rem;
		height: 2rem;
		margin-top: 0.55rem;
		border-radius: 999px;
		border: 3px solid #66779a;
		background: repeating-linear-gradient(90deg, #5d6b8c 0 1.1rem, #7c8bab 1.1rem 2.2rem);
		background-size: 2.2rem 100%;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.18),
			0 0.25rem 0 #4f5b78;
		position: relative;
		animation: wc-belt-roll 1.4s linear infinite;
	}

	.wc-conveyor.paused .wc-belt {
		animation-play-state: paused;
	}

	.wc-roller {
		position: absolute;
		top: 50%;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		border: 2px solid #5d6b8c;
		background: radial-gradient(circle at 35% 30%, #e9eef8, #8a9bbc);
		transform: translateY(-50%);
	}

	.wc-roller.l {
		left: -0.65rem;
	}

	.wc-roller.r {
		right: -0.65rem;
	}

	.wc-belt-legs {
		position: absolute;
		left: 1.3rem;
		right: 1.3rem;
		bottom: 0;
		display: flex;
		justify-content: space-between;
	}

	.wc-belt-legs i {
		width: 1rem;
		height: 1.15rem;
		border-radius: 0 0 0.35rem 0.35rem;
		border: 2px solid #66779a;
		background: #8296ba;
	}

	.wc-friend-slot {
		position: relative;
		z-index: 3;
		min-height: 1.55rem;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: -0.15rem;
	}

	.wc-friend {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.16rem 0.55rem;
		border-radius: 999px;
		background: #eef9ea;
		border: 1.5px solid #b9dfb3;
		color: #2d6b32;
		font-size: 0.66rem;
		font-weight: 700;
		line-height: 1.1;
		white-space: nowrap;
		animation: rw-pop 0.32s ease both;
	}

	.wc-friend-art {
		font-size: 1rem;
		line-height: 1;
		color: #3f8f42;
	}

	.wc-friend small {
		font-size: inherit;
	}

	.wc-console {
		position: relative;
		z-index: 4;
		width: 100%;
		padding: 0.1rem 0.3rem 0.2rem;
		display: flex;
		justify-content: center;
		gap: 1rem;
	}

	.wc-option {
		flex: 0 1 10rem;
		min-width: 8.5rem;
		min-height: 4.4rem;
		padding: 0.25rem 0.2rem;
		border: none;
		background: transparent;
		display: grid;
		place-items: center;
	}

	.rw-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			filter 140ms ease;
	}

	.rw-option:disabled {
		cursor: default;
	}

	.wc-btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		min-height: 3.5rem;
		padding: 0.55rem 1.15rem;
		border-radius: 0.9rem;
		border: 3px solid #6b7a9c;
		background: linear-gradient(180deg, #eef3ff, #c3d0ea);
		box-shadow:
			0 0.38rem 0 #5d6b8c,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.7);
		color: #35415f;
	}

	.wc-btn-light {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 1.5px solid #3f8f42;
		background: #7fe08f;
		box-shadow: 0 0 0.3rem rgba(127, 224, 143, 0.8);
	}

	.wc-btn-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
	}

	.wc-option.glow .wc-btn {
		border-color: var(--leaf, #5da85f);
		box-shadow:
			0 0.38rem 0 #2d6b32,
			0 0 0 0.34rem rgba(93, 168, 95, 0.38);
		animation: rw-glow-pulse 1s ease-in-out infinite;
	}

	.wc-option.good .wc-btn {
		border-color: #3f8f42;
		background: linear-gradient(180deg, #dff4d8, #a8dd9b);
		box-shadow:
			0 0.38rem 0 #2d6b32,
			0 0 0 0.32rem rgba(255, 214, 110, 0.75);
		color: #245a28;
		animation: rw-good-pop 0.34s ease both;
	}

	.wc-option.wrong .wc-btn {
		border-color: #d9534f;
		background: linear-gradient(180deg, #fbe0de, #f2a29d);
		box-shadow: 0 0.38rem 0 #b93a34;
		color: #7d241f;
		animation: rw-wobble 0.45s ease both;
	}

	.wc-option.wrong .wc-btn-light {
		border-color: #b93a34;
		background: #ffb3ad;
		box-shadow: none;
	}

	.rw-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.wc-burst {
		left: 50%;
		top: 26%;
	}

	.rw-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: rw-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.rw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.rw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.rw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.rw-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes rw-spark-fly {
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

	@keyframes rw-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		70% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes rw-good-pop {
		0% {
			transform: scale(0.9);
		}
		55% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes rw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-2deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(2deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-1deg);
		}
	}

	@keyframes rw-glow-pulse {
		0%,
		100% {
			filter: brightness(1);
			transform: scale(1);
		}
		50% {
			filter: brightness(1.06);
			transform: scale(1.045);
		}
	}

	@keyframes wc-lamp-glow {
		0%,
		100% {
			filter: brightness(0.95);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	@keyframes wc-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes wc-antenna-blink {
		0%,
		100% {
			opacity: 0.45;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes wc-belt-roll {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 2.2rem 0;
		}
	}

	@keyframes wc-beam-sweep {
		0% {
			transform: translateX(-50%) skewX(-14deg) translateY(-0.35rem) scaleY(0.45);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		55% {
			transform: translateX(-50%) skewX(10deg) translateY(0) scaleY(1);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) skewX(13deg) translateY(0.15rem) scaleY(1);
			opacity: 0.9;
		}
	}

	@keyframes wc-scan-pulse {
		from {
			filter: brightness(1);
		}
		to {
			filter: brightness(1.08);
		}
	}

	@keyframes wc-card-jiggle {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.2rem) rotate(-1deg);
		}
		55% {
			transform: translateX(0.2rem) rotate(1deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes wc-bot-cheer {
		0% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-0.45rem) rotate(-3deg) scale(1.03);
		}
		60% {
			transform: translateY(0.05rem) rotate(3deg);
		}
		80% {
			transform: translateY(-0.2rem) rotate(-1deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.rw-prompt {
			font-size: 1.55rem;
		}
		.rw-help-line {
			font-size: 0.86rem;
		}
		.rw-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.wc-stage {
			min-height: 31rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.45rem;
		}
		.wc-lamp {
			width: 1.5rem;
			height: 0.9rem;
		}
		.wc-gear {
			font-size: 1.5rem;
		}
		.wc-gear.g1 {
			right: 2%;
			top: 3.8rem;
		}
		.wc-gear.g2 {
			left: 2%;
			top: 5rem;
			font-size: 1.15rem;
		}
		.wc-pipe.p2 {
			display: none;
		}
		.wc-factory {
			gap: 0.25rem;
		}
		.wc-bot {
			margin-top: 0.45rem;
		}
		.wc-antenna {
			height: 1rem;
		}
		.wc-antenna-tip {
			width: 0.72rem;
			height: 0.72rem;
			top: -0.52rem;
		}
		.wc-bot-head {
			width: 6.5rem;
			height: 3.4rem;
			border-radius: 1.15rem;
		}
		.wc-bot-face {
			width: 4.95rem;
			height: 2.2rem;
			gap: 0.65rem;
			border-radius: 0.75rem;
		}
		.wc-ear {
			width: 0.68rem;
			height: 1.1rem;
		}
		.wc-ear.l {
			left: -0.6rem;
		}
		.wc-ear.r {
			right: -0.6rem;
		}
		.wc-eye {
			width: 0.54rem;
			height: 0.64rem;
		}
		.wc-mouth {
			width: 1.05rem;
			height: 0.36rem;
			bottom: 0.3rem;
		}
		.wc-bot-body {
			width: 9.8rem;
			padding: 0.45rem 0.45rem 0.34rem;
			gap: 0.26rem;
			border-radius: 1.1rem;
		}
		.wc-arm {
			top: 0.7rem;
			width: 0.48rem;
			height: 2.4rem;
		}
		.wc-arm.l {
			left: -0.62rem;
		}
		.wc-arm.r {
			right: -0.62rem;
		}
		.wc-screen {
			min-height: 3.6rem;
			padding: 0.3rem 0.32rem;
			border-width: 2.5px;
		}
		.wc-screen-word {
			font-size: clamp(1.6rem, 8vw, 2.2rem);
		}
		.wc-answer {
			font-size: 1.4rem;
		}
		.wc-screen-check {
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.72rem;
		}
		.wc-dots i {
			width: 0.32rem;
			height: 0.32rem;
		}
		.wc-conveyor {
			max-width: 100%;
			padding-bottom: 1rem;
		}
		.wc-scanner {
			width: 14.6rem;
			height: 7.2rem;
			top: -0.1rem;
		}
		.wc-scanner-post {
			bottom: 1.2rem;
			width: 0.5rem;
		}
		.wc-scanner-head {
			height: 1rem;
		}
		.wc-scanner-lens {
			width: 3rem;
		}
		.wc-beam {
			width: 5.4rem;
			height: 4.2rem;
		}
		.wc-card {
			width: 10.4rem;
			min-height: 4.2rem;
			margin-top: 1.2rem;
			padding: 0.42rem 0.5rem;
		}
		.wc-card-word {
			font-size: clamp(1.7rem, 8vw, 2.3rem);
		}
		.wc-card-check {
			width: 1.3rem;
			height: 1.3rem;
			font-size: 0.72rem;
		}
		.wc-belt {
			width: 13rem;
			height: 1.75rem;
			margin-top: 0.5rem;
		}
		.wc-roller {
			width: 1.1rem;
			height: 1.1rem;
		}
		.wc-belt-legs i {
			width: 0.9rem;
			height: 1rem;
		}
		.wc-friend-slot {
			min-height: 1.45rem;
			margin-top: -0.1rem;
		}
		.wc-friend {
			padding: 0.12rem 0.42rem;
			font-size: 0.56rem;
		}
		.wc-friend-art {
			font-size: 0.84rem;
		}
		.wc-console {
			gap: 0.55rem;
			padding: 0.1rem 0.1rem 0.2rem;
		}
		.wc-option {
			flex: 1 1 0;
			min-width: 0;
			min-height: 4.2rem;
		}
		.wc-btn {
			min-height: 3.2rem;
			padding: 0.45rem 0.55rem;
			gap: 0.3rem;
		}
		.wc-btn-label {
			font-size: 1.12rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.rw-pip,
		.rw-feedback,
		.rw-option,
		.wc-arm,
		.wc-bot,
		.wc-bot-head,
		.wc-bot-body,
		.wc-bot-face,
		.wc-eye,
		.wc-mouth,
		.wc-screen,
		.wc-antenna-tip,
		.wc-card,
		.wc-belt,
		.wc-scanner,
		.wc-beam,
		.wc-friend,
		.wc-option,
		.wc-btn,
		.wc-lamp,
		.wc-gear,
		.rw-spark {
			animation: none !important;
			transition: none !important;
		}
		.rw-burst {
			display: none;
		}
	}
</style>
