<script lang="ts">
	/**
	 * Short or long word — Word-length train.
	 * A sunny railway station with a sun, drifting clouds, hills, a striped-roof
	 * station building with sign and clock, platform, and the shared bunny
	 * stationmaster with cap and waving flag frames two word trains. Each train
	 * is an engine plus one letter wagon per letter, so the letters of the word
	 * are visible on the cars. Tap the longer or shorter word train: the longer
	 * train glows green while honey ruler marks stretch along its cars and its
	 * chimney puffs, six sparks burst, the bunny hops and Yes! shows for a
	 * 1040 ms hold before the honey pip fills and the round advances (or wins).
	 * A wrong train wobbles coral, shows Try again! and locks both trains for
	 * 900 ms (no fail state, misses counted). Hints appear after 20 s idle or
	 * with ? Help: stage 1 describes the letter wagons, stage 2 gently rings the
	 * right train. Reduced motion keeps holds and locks, drops ambient loops,
	 * the spark burst, steam puffs and the confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_WORD_LENGTH_LEVEL,
		WORD_LENGTH_ROUNDS,
		WORD_LETTERS,
		getWordLengthLevel,
		pickRounds,
		type LengthWord,
		type WordLengthRound
	} from '#lib/word-length.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.3rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2.1rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.2rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.3rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;
	const WAGON_COLORS = ['#ef8c6b', '#f5c04a', '#7cc0e8', '#94d46c', '#b79be6', '#5fc2b4'];

	let rounds = $state<WordLengthRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<LengthWord | null>(null);
	let wrongValue = $state<LengthWord | null>(null);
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
	const config = $derived(getWordLengthLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const longer = $derived<LengthWord | null>(
		current
			? WORD_LETTERS[current.left] > WORD_LETTERS[current.right]
				? current.left
				: current.right
			: null
	);
	const maxLetters = $derived(
		current ? Math.max(WORD_LETTERS[current.left], WORD_LETTERS[current.right]) : 3
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const stageFeedback = $derived(feedback ?? '');
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintWord = $derived<LengthWord | null>(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const askText = $derived(
		current === null
			? ''
			: current.ask === 'longer'
				? m.wordlen_ask_longer()
				: m.wordlen_ask_shorter()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/word-length', { locale }));
	const nextHref = $derived(localizeHref(`/play/word-length/${levelNumber + 1}`, { locale }));

	function wordLabel(word: LengthWord): string {
		if (word === 'cat') return m.wordlen_cat();
		if (word === 'dog') return m.wordlen_dog();
		if (word === 'sun') return m.wordlen_sun();
		if (word === 'butterfly') return m.wordlen_butterfly();
		if (word === 'elephant') return m.wordlen_elephant();
		return m.wordlen_helicopter();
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
		pickedValue = null;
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
		pips = Array.from({ length: WORD_LENGTH_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: WORD_LENGTH_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['word-length'].cleared, levelNumber);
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

	function answer(value: LengthWord): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			pickedValue = value;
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
					clearLevel(progress, 'word-length', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedValue = null;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.wordlen_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt wl-prompt">…</p>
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
				<div class="wl-wrap">
					<p class="prompt wl-prompt" data-ask={current.ask}>{askText}</p>
					<p class="wl-helper">{m.wordlen_train_hint()}</p>
					<div class="wl-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="wl-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="wl-stage wt-stage"
							class:good={solved}
							data-phase={solved ? 'done' : 'answer'}
							data-board={roundIndex + 1}
							data-ask={current.ask}
							data-words={`${current.left} / ${current.right}`}
							data-answer={current.answer}
							data-feedback={stageFeedback}
						>
							<div class="wt-scene" aria-hidden="true">
								<span class="wt-sun"></span>
								<span class="wt-cloud c1"></span>
								<span class="wt-cloud c2"></span>
								<span class="wt-hill h1"></span>
								<span class="wt-hill h2"></span>
								<span class="wt-station">
									<span class="wt-roof"></span>
									<span class="wt-wall"></span>
									<span class="wt-sign">SUNNY STATION</span>
									<span class="wt-clock"><i class="h"></i><i class="m"></i></span>
								</span>
								<span class="wt-platform"></span>
							</div>
							<div
								class="wt-stationmaster"
								class:hop={solved}
								class:oops={feedback === 'wrong'}
								aria-hidden="true"
							>
								<span class="wt-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
								<span class="wt-cap"></span>
								<span class="wt-flag"><i></i></span>
							</div>
							<div class="wt-yard" style={`--cap:${maxLetters}`}>
								<div class="wt-options" role="group" aria-label={askText}>
									{#each current.options as word (word)}
										{@const count = WORD_LETTERS[word]}
										{@const isLonger = word === longer}
										<button
											class="wl-option wt-train"
											class:good={solved && pickedValue === word}
											class:wrong={feedback === 'wrong' && wrongValue === word}
											class:measure={solved && isLonger}
											class:hint={hintWord === word}
											type="button"
											data-word={word}
											data-letters={count}
											data-longer={isLonger ? 'true' : 'false'}
											disabled={busy}
											aria-label={wordLabel(word)}
											onclick={() => answer(word)}
										>
											<span class="wt-frame" style={`--len:${count}`}>
												{#if solved && isLonger}
													<span class="wt-puffs" aria-hidden="true">
														<i class="wt-puff p1"></i><i class="wt-puff p2"></i><i
															class="wt-puff p3"
														></i>
													</span>
												{/if}
												<span class="wt-body">
													<span class="wt-loco" aria-hidden="true">
														<span class="wt-chimney"></span>
														<span class="wt-cab"><i></i></span>
														<span class="wt-boiler"></span>
														<span class="wt-buffer"></span>
														<span class="wt-wheel w1"></span>
														<span class="wt-wheel w2"></span>
													</span>
													<span class="wt-cars">
														<span class="wt-wagons" aria-hidden="true">
															{#each Array.from(word) as ch, li (li)}
																<span
																	class="wt-wagon"
																	style={`--c:${WAGON_COLORS[li % WAGON_COLORS.length]};`}
																>
																	<span class="wt-window">{ch}</span>
																	<i class="wt-wheel"></i>
																</span>
															{/each}
														</span>
														{#if solved && isLonger}
															<span class="wt-ruler" aria-hidden="true" data-ticks={count}>
																{#each Array.from(word) as _, ti (ti)}
																	<i class="wt-mark"></i>
																{/each}
															</span>
														{/if}
													</span>
												</span>
												<span class="wt-rail" aria-hidden="true"></span>
											</span>
										</button>
									{/each}
								</div>
							</div>
							{#if solved}
								<span class="wl-burst wt-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="wl-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					{/key}

					<p
						class="feedback wl-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box wl-hint">
							{#if stage === 1}
								{m.wordlen_train_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="prompt wl-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="wl-win-art" aria-hidden="true">
					<span class="wl-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="wl-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="wl-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_WORD_LENGTH_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_WORD_LENGTH_LEVEL}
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
	.wl-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.wl-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1.18;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.wl-helper {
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

	.wl-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.55rem;
		padding: 0.26rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.wl-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.wl-pip.full {
		background-color: #ffd66e;
	}

	.feedback.wl-feedback {
		min-height: 1.9rem;
		margin: 0.45rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
		transition: color 160ms ease;
	}

	.feedback.wl-feedback.good {
		color: #3f8f42;
	}

	.feedback.wl-feedback.retry {
		color: #d9534f;
	}

	.wl-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage, options, sparks ─────────────────────────────────────── */
	.wl-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.3rem;
		isolation: isolate;
	}

	.wl-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		font: inherit;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.wl-option:disabled {
		cursor: default;
	}

	.wl-burst {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.wl-burst.wt-burst {
		top: 56%;
	}

	.wl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c9, #f5a623 62%, #d98a1f);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
		animation: wl-spark-fly 0.72s ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes wl-spark-fly {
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

	@keyframes wl-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.045) translateY(-0.14rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes wl-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		18% {
			transform: translateX(-0.36rem) rotate(-2.6deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(2.6deg);
		}
		64% {
			transform: translateX(-0.2rem) rotate(-1.6deg);
		}
		82% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes wl-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06, 0.96) rotate(-3deg);
		}
		68% {
			transform: translateY(0.05rem) scale(0.98, 1.02);
		}
	}

	@keyframes wl-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-7deg) translateY(0.08rem);
		}
		55% {
			transform: rotate(6deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	.wt-stationmaster.hop {
		animation: wl-hop 0.6s ease;
	}

	.wt-stationmaster.oops {
		animation: wl-oops 0.5s ease;
	}

	@keyframes wl-hint-pulse {
		from {
			transform: translateY(0);
		}
		to {
			transform: translateY(-0.14rem);
		}
	}

	/* ── B — Word-length train ─────────────────────────────────────────────── */
	.wt-stage {
		padding: 0.55rem;
		border: 2px solid #c7e0ef;
		background: linear-gradient(
			180deg,
			#b3e2ff 0%,
			#d9f1ff 40%,
			#eff9ee 54%,
			#f6e7c8 70%,
			#ecd2a4 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.wt-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 0;
	}

	.wt-sun {
		position: absolute;
		top: 0.75rem;
		right: 27%;
		width: clamp(2.3rem, 6vw, 3.1rem);
		height: clamp(2.3rem, 6vw, 3.1rem);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 224, 138, 0.34),
			0 0 1.4rem rgba(255, 200, 90, 0.58);
		animation: wt-sun-glow 4.2s ease-in-out infinite alternate;
	}

	@keyframes wt-sun-glow {
		from {
			box-shadow:
				0 0 0 0.32rem rgba(255, 224, 138, 0.3),
				0 0 1rem rgba(255, 200, 90, 0.48);
		}
		to {
			box-shadow:
				0 0 0 0.56rem rgba(255, 224, 138, 0.24),
				0 0 1.9rem rgba(255, 200, 90, 0.8);
		}
	}

	.wt-cloud {
		position: absolute;
		width: 3.9rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: wt-cloud-drift 8s ease-in-out infinite alternate;
	}

	.wt-cloud::before,
	.wt-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.wt-cloud::before {
		left: 20%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.wt-cloud::after {
		right: 16%;
		top: -36%;
		width: 36%;
		height: 104%;
	}

	.wt-cloud.c1 {
		top: 8%;
		left: 36%;
	}

	.wt-cloud.c2 {
		top: 23%;
		right: 33%;
		width: 3.1rem;
		height: 1.05rem;
		animation-duration: 10s;
		animation-delay: -3s;
	}

	@keyframes wt-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.85rem);
		}
	}

	.wt-hill {
		position: absolute;
		bottom: 30%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.wt-hill.h1 {
		right: -8%;
		width: 54%;
		height: 24%;
		background: linear-gradient(180deg, #b2e08e, #94d070);
	}

	.wt-hill.h2 {
		right: 24%;
		width: 36%;
		height: 17%;
		background: linear-gradient(180deg, #c1e7a2, #a3d883);
	}

	.wt-station {
		position: absolute;
		top: 0.65rem;
		left: 0.95rem;
		width: clamp(6.8rem, 22vw, 9.8rem);
		height: clamp(3.7rem, 10.5vw, 5.3rem);
	}

	.wt-roof {
		position: absolute;
		top: 0;
		left: -5%;
		right: -5%;
		height: 44%;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.52rem, #f28a7c 0.52rem 1.04rem);
		clip-path: polygon(10% 100%, 22% 0, 78% 0, 90% 100%);
		border-radius: 0.3rem 0.3rem 0 0;
	}

	.wt-wall {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 42%;
		bottom: 0;
		background: linear-gradient(180deg, #fff7e6, #f1dfbd);
		border: 2px solid #d8b98a;
		border-radius: 0.35rem;
		box-shadow: 0 0.2rem 0 rgba(150, 110, 60, 0.28);
	}

	.wt-sign {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 57%;
		padding: 0.06rem 0.15rem;
		text-align: center;
		background: linear-gradient(180deg, #ffe9a8, #ffd66e);
		border: 1.5px solid #b98446;
		border-radius: 0.25rem;
		color: #6b4316;
		font-size: clamp(0.38rem, 1.25vw, 0.54rem);
		font-weight: 900;
		letter-spacing: 0.06em;
		line-height: 1.25;
		white-space: nowrap;
	}

	.wt-clock {
		position: absolute;
		top: 2%;
		left: 50%;
		width: 22%;
		aspect-ratio: 1;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2.5px solid #8a5a3b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.3);
		z-index: 2;
	}

	.wt-clock i {
		position: absolute;
		left: 50%;
		bottom: 50%;
		width: 2px;
		height: 32%;
		background: #4a2c2a;
		border-radius: 999px;
		transform-origin: bottom center;
	}

	.wt-clock i.h {
		transform: translateX(-50%) rotate(-52deg);
	}

	.wt-clock i.m {
		height: 40%;
		transform: translateX(-50%) rotate(48deg);
	}

	.wt-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 20%;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.6rem, rgba(120, 80, 40, 0.16) 2.6rem 2.7rem),
			linear-gradient(180deg, #f2dcb1 0%, #e7cc9b 100%);
		border-top: 3px solid #fff2da;
	}

	.wt-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.28rem;
		height: 0.2rem;
		background: repeating-linear-gradient(90deg, #ffd45e 0 0.9rem, transparent 0.9rem 1.35rem);
		opacity: 0.9;
	}

	.wt-stationmaster {
		position: absolute;
		top: clamp(0.45rem, 2vw, 0.75rem);
		right: clamp(0.65rem, 2.4vw, 1rem);
		width: clamp(2.9rem, 7.8vw, 4.1rem);
		height: clamp(2.9rem, 7.8vw, 4.1rem);
		z-index: 4;
		transform-origin: center bottom;
	}

	.wt-cap {
		position: absolute;
		top: 7%;
		left: 50%;
		width: 46%;
		height: 20%;
		transform: translateX(-50%);
		border-radius: 999px 999px 0.24rem 0.24rem;
		background: linear-gradient(180deg, #4f84b8, #34618f);
		border: 1.5px solid #2a4f75;
		z-index: 2;
	}

	.wt-cap::before {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 16%;
		height: 32%;
		border-radius: 999px;
		background: #ffd66e;
	}

	.wt-cap::after {
		content: '';
		position: absolute;
		left: 42%;
		bottom: -34%;
		width: 70%;
		height: 40%;
		border-radius: 999px;
		background: #2a4f75;
	}

	.wt-flag {
		position: absolute;
		right: -11%;
		bottom: 6%;
		width: 2.5px;
		height: 58%;
		background: #8a5a3b;
		border-radius: 999px;
		transform-origin: bottom center;
		rotate: 10deg;
		z-index: 1;
	}

	.wt-flag i {
		position: absolute;
		right: 2px;
		top: 0;
		width: 1.05rem;
		height: 0.66rem;
		background: linear-gradient(135deg, #f0786c, #e4574f);
		border-radius: 0.2rem 0 0 0.2rem;
		clip-path: polygon(100% 0, 0 50%, 100% 100%);
		animation: wt-flag-wave 1.8s ease-in-out infinite alternate;
		transform-origin: right center;
		z-index: 1;
	}

	@keyframes wt-flag-wave {
		from {
			transform: skewY(-6deg) scaleX(0.9);
		}
		to {
			transform: skewY(8deg) scaleX(1.06);
		}
	}

	.wt-yard {
		position: relative;
		z-index: 2;
		container-type: inline-size;
		width: 100%;
		padding: clamp(4.4rem, 13vw, 5.9rem) 0.35rem 0.3rem;
	}

	.wt-options {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.55rem;
	}

	.wt-train {
		--loco: clamp(2.2rem, 11cqw, 3.4rem);
		--wagon: min(2.9rem, calc((100cqw - var(--loco) - 1.3rem) / var(--cap)));
		position: relative;
		display: inline-flex;
		align-items: flex-end;
		max-width: 100%;
		padding: 0.4rem 0.48rem 0.3rem;
		border-radius: 1rem;
		border: 2px solid rgba(255, 255, 255, 0.86);
		background: rgba(255, 253, 247, 0.72);
		box-shadow:
			0 0.22rem 0 rgba(150, 110, 60, 0.26),
			0 0.32rem 0.7rem rgba(120, 80, 30, 0.15);
	}

	.wt-frame {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 0.44rem;
	}

	.wt-body {
		display: flex;
		align-items: flex-end;
	}

	.wt-loco {
		position: relative;
		flex: none;
		width: var(--loco);
		height: clamp(2.2rem, 9cqw, 3.2rem);
		margin-right: 0.18rem;
	}

	.wt-cab {
		position: absolute;
		left: 0;
		bottom: 0.44rem;
		width: 46%;
		height: 80%;
		background: linear-gradient(180deg, #f0786c, #d9534f);
		border: 1.5px solid #a83a34;
		border-radius: 0.28rem 0.42rem 0 0;
	}

	.wt-cab i {
		position: absolute;
		left: 20%;
		top: 18%;
		width: 58%;
		height: 44%;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, #d8f1ff, #9bd3f2);
		border: 1.5px solid #8a5a3b;
	}

	.wt-boiler {
		position: absolute;
		left: 42%;
		bottom: 0.44rem;
		width: 58%;
		height: 52%;
		background: linear-gradient(180deg, #f5a623, #e48f1c);
		border: 1.5px solid #a86a1e;
		border-radius: 0.2rem 0.6rem 0.6rem 0.2rem;
	}

	.wt-chimney {
		position: absolute;
		left: 58%;
		bottom: 48%;
		width: 15%;
		height: 34%;
		background: linear-gradient(180deg, #4f84b8, #34618f);
		border-radius: 0.16rem 0.16rem 0 0;
		z-index: 1;
	}

	.wt-chimney::before {
		content: '';
		position: absolute;
		left: -22%;
		top: -16%;
		width: 144%;
		height: 30%;
		border-radius: 0.14rem;
		background: #2a4f75;
	}

	.wt-buffer {
		position: absolute;
		right: -0.12rem;
		bottom: 0.72rem;
		width: 0.2rem;
		height: 0.32rem;
		border-radius: 0.1rem;
		background: #f5c04a;
		border: 1px solid #a86a1e;
	}

	.wt-wheel {
		position: absolute;
		bottom: 0;
		width: clamp(0.72rem, 2.9cqw, 0.95rem);
		aspect-ratio: 1;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #4a3a30 33% 100%);
		border: 2px solid #33261f;
		z-index: 2;
	}

	.wt-loco .wt-wheel.w1 {
		left: 12%;
	}

	.wt-loco .wt-wheel.w2 {
		right: 6%;
		width: clamp(0.62rem, 2.5cqw, 0.82rem);
	}

	.wt-cars {
		position: relative;
		display: flex;
		flex-direction: column;
		padding-bottom: 1.02rem;
	}

	.wt-wagons {
		display: flex;
		align-items: flex-end;
	}

	.wt-wagon {
		position: relative;
		width: var(--wagon);
		height: clamp(2.15rem, 8.4cqw, 3rem);
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding-top: 0.2rem;
		background-color: var(--c);
		background-image: linear-gradient(180deg, rgba(255, 255, 255, 0.38), rgba(0, 0, 0, 0.08));
		border: 1.5px solid rgba(90, 50, 20, 0.3);
		border-radius: 0.28rem;
	}

	.wt-window {
		display: grid;
		place-items: center;
		width: 82%;
		height: 56%;
		border-radius: 0.22rem;
		background: #fffaf0;
		border: 1.5px solid rgba(90, 50, 20, 0.36);
		color: #4a2c2a;
		font-weight: 900;
		font-size: clamp(0.9rem, calc(var(--wagon) * 0.62), 1.5rem);
		line-height: 1;
	}

	.wt-wagon .wt-wheel {
		left: 50%;
		bottom: -0.36rem;
		width: clamp(0.56rem, 2.4cqw, 0.76rem);
		transform: translateX(-50%);
	}

	.wt-ruler {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.68rem;
		display: flex;
		border-radius: 0.28rem;
		border: 1.5px solid #c98822;
		background: linear-gradient(180deg, #ffe08a 0%, #ffd061 55%, #f7b93e 100%);
		box-shadow: 0 0.15rem 0 #c98822;
		overflow: hidden;
		transform-origin: left center;
		animation: wt-ruler-stretch 0.55s ease-out both;
	}

	@keyframes wt-ruler-stretch {
		from {
			transform: scaleX(0.05);
			opacity: 0.4;
		}
		to {
			transform: scaleX(1);
			opacity: 1;
		}
	}

	.wt-mark {
		flex: 1;
		border-right: 2px solid #a86a1e;
	}

	.wt-mark:last-child {
		border-right: none;
	}

	.wt-rail {
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		bottom: 0;
		height: 0.44rem;
		border-radius: 0.15rem;
		background:
			linear-gradient(180deg, transparent 0 30%, #8d6b49 30% 55%, transparent 55%),
			repeating-linear-gradient(90deg, #a9835c 0 0.3rem, transparent 0.3rem 0.55rem);
		opacity: 0.86;
	}

	.wt-puffs {
		position: absolute;
		left: calc(var(--loco) * 0.6);
		top: 0.02rem;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.wt-puff {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 0.76rem;
		height: 0.76rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffffff, #e3edf4 62%, #bccdd9);
		border: 1.5px solid rgba(255, 255, 255, 0.9);
		box-shadow: 0 1px 4px rgba(70, 105, 130, 0.3);
		opacity: 0;
		animation: wt-puff-rise 1s ease-out both;
	}

	.wt-puff.p1 {
		--px: -0.85rem;
	}

	.wt-puff.p2 {
		--px: 0.55rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 0.12s;
	}

	.wt-puff.p3 {
		--px: 1.75rem;
		width: 0.82rem;
		height: 0.82rem;
		animation-delay: 0.24s;
	}

	@keyframes wt-puff-rise {
		0% {
			transform: translate(0, 0.3rem) scale(0.45);
			opacity: 0;
		}
		16% {
			opacity: 1;
		}
		65% {
			opacity: 0.9;
		}
		100% {
			transform: translate(var(--px, 1rem), -3rem) scale(1.45);
			opacity: 0;
		}
	}

	.wt-train.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.35rem 0.9rem rgba(245, 166, 35, 0.4);
		animation: wl-hint-pulse 0.9s ease-in-out infinite alternate;
	}

	.wt-train.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.45);
		animation: wl-good-pop 0.5s ease;
	}

	.wt-train.measure {
		border-color: #5fae62;
		background: #e9f9e2;
		box-shadow:
			0 0 0 3px #6fbf73,
			0 0 1.35rem rgba(111, 191, 115, 0.75);
		animation: wt-chug 0.7s ease;
	}

	.wt-train.good.measure {
		animation: wt-chug 0.7s ease;
	}

	.wt-train.wrong {
		border-color: #e4574f;
		background: #fde8e6;
		box-shadow: 0 0.22rem 0 #c9463f;
		animation: wl-wobble 0.45s ease;
	}

	@keyframes wt-chug {
		0%,
		100% {
			transform: translate(0, 0) rotate(0);
		}
		18% {
			transform: translate(-0.16rem, -0.1rem) rotate(-0.8deg);
		}
		36% {
			transform: translate(0.2rem, 0) rotate(0.7deg);
		}
		58% {
			transform: translate(-0.1rem, 0.04rem) rotate(-0.4deg);
		}
		78% {
			transform: translate(0.08rem, 0) rotate(0.2deg);
		}
	}

	/* ── Win panel ─────────────────────────────────────────────────────────── */
	.wl-win-art {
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

	.wl-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.wl-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.wl-wrap {
			margin-top: 0.1rem;
		}

		.wl-prompt {
			font-size: 1.5rem;
		}

		.wl-helper {
			font-size: 0.74rem;
			padding: 0.22rem 0.62rem;
		}

		.wl-pips {
			margin-bottom: 0.45rem;
		}

		.wl-pip {
			width: 1.25rem;
			height: 1.25rem;
		}

		.feedback.wl-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.wl-stage {
			border-radius: 1.1rem;
		}

		.wt-stage {
			padding: 0.36rem;
		}

		.wt-yard {
			padding-left: 0.1rem;
			padding-right: 0.1rem;
		}

		.wt-train {
			padding: 0.32rem 0.34rem 0.26rem;
		}
	}

	/* Reduced motion: ambient off, transitions 0s, static results, hidden sparks. */
	@media (prefers-reduced-motion: reduce) {
		.wl-wrap :global(*),
		.wl-wrap :global(*::before),
		.wl-wrap :global(*::after),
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

		.wl-burst,
		.wt-puff {
			display: none !important;
		}
	}
</style>
