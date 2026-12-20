<script lang="ts">
	/**
	 * Sentence order — Photo line.
	 * A sunny garden clothesline turns story order into three pegged polaroids.
	 * The bunny photographer watches while three shuffled story pictures hang in
	 * the round's display order. The child taps the polaroid that shows the first,
	 * next or last part of the little story. A right photo straightens green with
	 * a honey ring, honey story-order medals 1 → 2 → 3 pop above every photo in
	 * story order, six sparks fly, Bunny hops and the round holds 1040 ms while
	 * the honey pip waits empty, then fills and advances. A wrong photo corals
	 * and wobbles for a 900 ms lock (photos ignored, misses counted, no fail state).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SENTENCE_ORDER_LEVEL,
		SENTENCE_ORDER_ROUNDS,
		getSentenceOrderLevel,
		pickRounds,
		type SentenceOrderRound
	} from '#lib/sentence-order.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import SentenceOrderArt from '#lib/components/SentenceOrderArt.svelte';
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

	let rounds = $state<SentenceOrderRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongStep = $state<number | null>(null);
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
	const config = $derived(getSentenceOrderLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/sentence-order', { locale }));
	const nextHref = $derived(localizeHref(`/play/sentence-order/${levelNumber + 1}`, { locale }));
	const promptText = $derived(
		current?.ask === 'first'
			? m.sentord_ask_first()
			: current?.ask === 'next'
				? m.sentord_ask_next()
				: m.sentord_ask_last()
	);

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
		wrongStep = null;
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
		pips = Array.from({ length: SENTENCE_ORDER_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SENTENCE_ORDER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongStep = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['sentence-order'].cleared, levelNumber);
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

	/** Tap a polaroid; `step` is its story step index (0 = first, 1 = next, 2 = last). */
	function answer(step: number): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null) return;
		poke();
		if (step === current.answer) {
			feedback = 'correct';
			wrongStep = null;
			playSfx('correct');
			const roundAt = roundIndex;
			const snapshot = rounds;
			const lastRound = roundAt + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				// The pip waits empty during the hold, then fills as the board advances.
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				wrongStep = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'sentence-order', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			feedback = 'wrong';
			wrongStep = step;
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongStep = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.sentord_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="so-prompt">…</p>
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
		{#if !won && current}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<p class="so-prompt" data-ask={current.ask}>{promptText}</p>
			<p class="so-helper-text">{m.sentord_line_hint()}</p>
			<div class="so-pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="so-pip" class:full={done}></span>
				{/each}
			</div>
		{/if}

		<div
			class="so-stage pl-stage"
			class:reduced
			data-phase={won ? 'done' : 'answer'}
			data-board={roundIndex + 1}
			data-story={current?.story ?? ''}
			data-ask={current?.ask ?? ''}
			data-answer={current?.answer ?? ''}
			data-feedback={feedback ?? ''}
			data-misses={misses}
			data-stage={stage}
			data-reduced={reduced ? 'true' : 'false'}
		>
			{#if won}
				<Confetti />
				<div class="win so-win">
					<div class="so-win-art" aria-hidden="true">
						<span class="so-win-cue"><FruitArt fruit="apple" /></span>
						<span class="so-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="so-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_SENTENCE_ORDER_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_SENTENCE_ORDER_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			{:else if current}
				{#key roundIndex}
					<div class="pl-scene" aria-hidden="true">
						<span class="pl-sun"></span>
						<span class="pl-cloud c1"></span>
						<span class="pl-cloud c2"></span>
						<span class="pl-hill h1"></span>
						<span class="pl-hill h2"></span>
						<span class="pl-bush b1"></span>
						<span class="pl-bush b2"></span>
						<span class="pl-flower f1"><i></i></span>
						<span class="pl-flower f2"><i></i></span>
						<span class="pl-flower f3"><i></i></span>
						<span class="pl-flower f4"><i></i></span>
						<span class="pl-butterfly bf1"><i></i></span>
						<span class="pl-butterfly bf2"><i></i></span>
					</div>
					<div class="pl-top">
						<div class="pl-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<span class="pl-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
							<span class="pl-beret"></span>
							<span class="pl-camera"><i></i></span>
						</div>
					</div>
					<div class="pl-line-wrap">
						<span class="pl-post l" aria-hidden="true"></span>
						<span class="pl-post r" aria-hidden="true"></span>
						<svg class="pl-rope" viewBox="0 0 400 28" preserveAspectRatio="none" aria-hidden="true">
							<path
								d="M0,4 Q200,27 400,4"
								fill="none"
								stroke="#b98548"
								stroke-width="5"
								stroke-linecap="round"
							/>
						</svg>
						<div class="pl-photos" role="group" aria-label={promptText}>
							{#each current.display as step, i (i)}
								{@const good = feedback === 'correct' && step === current.answer}
								{@const bad = feedback === 'wrong' && step === wrongStep}
								<div class="pl-slot">
									{#if feedback === 'correct'}
										<span
											class="so-medal pl-medal"
											data-medal={step + 1}
											data-step={step}
											style={`--order:${step};`}
											aria-hidden="true"
										>
											{step + 1}
										</span>
									{/if}
									<button
										type="button"
										class="pl-photo so-card"
										class:good
										class:wrong={bad}
										data-step={step}
										data-pos={i}
										disabled={feedback !== null}
										aria-label={`${promptText} ${step + 1}`}
										onclick={() => answer(step)}
									>
										<span class="pl-peg" aria-hidden="true"><i></i></span>
										<span class="pl-photo-frame">
											<span class="pl-photo-art">
												<SentenceOrderArt story={current.story} {step} {i} />
											</span>
										</span>
									</button>
									{#if good}
										<span class="so-burst pl-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="so-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				{/key}
			{/if}
		</div>

		{#if !won && current}
			<p
				class="feedback so-feedback"
				class:good={feedback === 'correct'}
				class:retry={feedback === 'wrong'}
				aria-live="polite"
			>
				{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
			</p>
			{#if stage >= 1}
				<div class="hint-box so-hint-box">
					{#if stage === 1}{m.sentord_line_help()}{:else}{m.shapes_hint_this()}{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}

<style>
	/* ── Shared prompt, helper, pips, feedback ─────────────────────────────── */
	.so-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.35rem auto 0.3rem;
		padding: 0.22rem 1.05rem;
		border-radius: 999px;
		background: #fff3d6;
		border: 2px solid #f2d59e;
		color: #6b431c;
		font-weight: 800;
		font-size: 1.12rem;
		line-height: 1.35;
		text-align: center;
	}

	.so-helper-text {
		margin: 0 auto 0.4rem;
		max-width: 34rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.35;
		color: #7a4a12;
	}

	.so-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.42rem;
		margin: 0.15rem auto 0.42rem;
	}

	.so-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 999px;
		background: rgb(255, 250, 240);
		border: 0.2rem solid #e6c48c;
		box-shadow: inset 0 0.1rem 0.15rem rgba(120, 80, 20, 0.12);
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease,
			box-shadow 220ms ease;
	}

	.so-pip.full {
		background: rgb(255, 214, 110);
		border-color: rgb(224, 172, 62);
		transform: scale(1.08);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.25);
	}

	.feedback.so-feedback {
		min-height: 1.85rem;
		margin: 0.1rem 0 0.3rem;
		font-size: 1.3rem;
		line-height: 1.4;
	}

	.so-hint-box {
		margin-top: 0.75rem;
	}

	/* ── Stage, cards, medals, sparks ──────────────────────────────────────── */
	.so-stage {
		position: relative;
		overflow: hidden;
		border-radius: 1.4rem;
		border: 2px solid #e6d2b0;
		padding: 0.7rem 0.75rem 0.8rem;
		min-height: 20.5rem;
		display: flex;
		flex-direction: column;
	}

	.so-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.35rem 0.3rem 0.4rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
		overflow: visible;
	}

	.so-card {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.so-card:disabled {
		cursor: default;
		color: inherit;
		opacity: 1;
	}

	.so-medal {
		position: absolute;
		left: 50%;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.14rem solid #fff7e6;
		background: radial-gradient(circle at 36% 30%, #ffe9a8, #f7b02e 62%, #ee961a 100%);
		color: #5a3416;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #c4841a,
			0 0.32rem 0.6rem rgba(120, 70, 20, 0.3);
		pointer-events: none;
		animation: so-medal-pop 360ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		animation-delay: calc(var(--order, 0) * 130ms);
	}

	.so-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.so-spark {
		position: absolute;
		left: -0.28rem;
		top: -0.28rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0.35rem rgba(255, 200, 80, 0.9);
		opacity: 0;
		animation: so-spark 640ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.so-spark:nth-child(2n) {
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 0.12rem;
		background: #fff7e6;
	}

	.so-spark:nth-child(3n) {
		background: #f5a623;
	}

	/* ── Photo line scene ──────────────────────────────────────────────────── */
	.pl-stage {
		background: linear-gradient(180deg, #b9e6ff 0%, #e9f8ff 40%, #d5f1b3 40.5%, #9fd96e 100%);
		border-color: #b2d69a;
		min-height: 20rem;
		justify-content: flex-start;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.pl-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.05rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 70%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 74, 0.25),
			0 0 1.3rem rgba(255, 200, 60, 0.68);
		animation: so-sun-pulse 3.4s ease-in-out infinite;
	}

	.pl-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.93;
		animation: so-cloud-drift 7.4s ease-in-out infinite alternate;
	}

	.pl-cloud::before,
	.pl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pl-cloud.c1 {
		top: 1.3rem;
		left: 31%;
		width: 3.1rem;
	}

	.pl-cloud.c1::before {
		width: 1.4rem;
		height: 1.4rem;
		left: 0.45rem;
		top: -0.58rem;
	}

	.pl-cloud.c1::after {
		width: 1rem;
		height: 1rem;
		right: 0.5rem;
		top: -0.42rem;
	}

	.pl-cloud.c2 {
		top: 2.8rem;
		right: 26%;
		width: 2.2rem;
		height: 0.75rem;
		animation-direction: alternate-reverse;
	}

	.pl-cloud.c2::before {
		width: 1rem;
		height: 1rem;
		left: 0.34rem;
		top: -0.44rem;
	}

	.pl-cloud.c2::after {
		width: 0.72rem;
		height: 0.72rem;
		right: 0.34rem;
		top: -0.28rem;
	}

	.pl-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.pl-hill.h1 {
		left: -12%;
		width: 68%;
		height: 6.4rem;
		background: #b6e78c;
	}

	.pl-hill.h2 {
		right: -14%;
		width: 62%;
		height: 4.6rem;
		background: #a4dc79;
	}

	.pl-bush {
		position: absolute;
		bottom: 1.2rem;
		border-radius: 50% 50% 0 0;
		background: #7cc45e;
		opacity: 0.92;
	}

	.pl-bush.b1 {
		left: 5%;
		width: 4rem;
		height: 2.1rem;
	}

	.pl-bush.b2 {
		right: 7%;
		width: 3rem;
		height: 1.7rem;
	}

	.pl-flower {
		position: absolute;
		bottom: 0.75rem;
		width: 0.9rem;
		height: 1.7rem;
		transform-origin: 50% 100%;
		animation: so-sway 3.3s ease-in-out infinite;
	}

	.pl-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.13rem;
		height: 1.05rem;
		margin-left: -0.065rem;
		border-radius: 999px;
		background: #4f9a52;
	}

	.pl-flower i {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin-left: -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 50%, #ffe08a 0 30%, var(--petal, #f4a3a3) 33%);
		box-shadow: 0 0.08rem 0 rgba(90, 50, 20, 0.18);
	}

	.pl-flower.f1 {
		left: 8%;
		bottom: 0.6rem;
	}

	.pl-flower.f2 {
		left: 22%;
		bottom: 0.35rem;
		--petal: #ffd66e;
		animation-delay: 0.5s;
	}

	.pl-flower.f3 {
		right: 16%;
		bottom: 0.55rem;
		--petal: #e7a6e8;
		animation-delay: 0.9s;
	}

	.pl-flower.f4 {
		right: 5%;
		bottom: 0.4rem;
		--petal: #f4a3a3;
		animation-delay: 1.3s;
	}

	.pl-butterfly {
		position: absolute;
		width: 0.8rem;
		height: 0.62rem;
		animation: pl-flutter 4.6s ease-in-out infinite alternate;
	}

	.pl-butterfly::before,
	.pl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.56rem;
		border-radius: 60% 60% 50% 50%;
		background: #ffd66e;
		box-shadow: inset 0 0 0 1px rgba(180, 120, 30, 0.4);
	}

	.pl-butterfly::before {
		left: 0;
		transform: rotate(-14deg);
	}

	.pl-butterfly::after {
		right: 0;
		transform: rotate(14deg);
	}

	.pl-butterfly i {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.1rem;
		height: 0.44rem;
		margin-left: -0.05rem;
		border-radius: 999px;
		background: #6b4a34;
	}

	.pl-butterfly.bf1 {
		left: 27%;
		top: 4.6rem;
	}

	.pl-butterfly.bf2 {
		right: 27%;
		top: 3.4rem;
		animation-delay: 1.4s;
		scale: 0.82;
	}

	.pl-top {
		position: relative;
		z-index: 2;
		height: 5.1rem;
		display: flex;
		align-items: flex-end;
		padding-left: 0.45rem;
		pointer-events: none;
	}

	.pl-bunny {
		position: relative;
		font-size: 1rem;
		width: 4em;
		height: 4.6em;
		margin-bottom: 0.15rem;
	}

	.pl-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny.hop {
		animation: so-hop 560ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.pl-beret {
		position: absolute;
		left: 50%;
		top: 1.12em;
		width: 2.05em;
		height: 0.72em;
		transform: translateX(-50%) rotate(-7deg);
		border-radius: 50% 50% 34% 34%;
		background: linear-gradient(#e0606c, #c94452);
		border: 0.1em solid #a93845;
		box-shadow: 0 0.08em 0 rgba(120, 40, 40, 0.3);
		pointer-events: none;
	}

	.pl-beret::after {
		content: '';
		position: absolute;
		right: 0.32em;
		top: -0.2em;
		width: 0.22em;
		height: 0.22em;
		border-radius: 50%;
		background: #a93845;
	}

	.pl-camera {
		position: absolute;
		right: -0.6em;
		bottom: 0.35em;
		width: 1.7em;
		height: 1.15em;
		border-radius: 0.25em;
		background: linear-gradient(#5b4a42, #3d322d);
		border: 0.1em solid #2c2420;
		box-shadow: 0 0.12em 0 rgba(40, 25, 10, 0.3);
	}

	.pl-camera::before {
		content: '';
		position: absolute;
		left: 0.18em;
		top: -0.28em;
		width: 0.62em;
		height: 0.3em;
		border-radius: 0.14em 0.14em 0 0;
		background: #3d322d;
		border: 0.08em solid #2c2420;
	}

	.pl-camera i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.66em;
		height: 0.66em;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #d6efff, #5a9fc6 55%, #2e5d7d);
		border: 0.1em solid #dfe9f0;
	}

	.pl-line-wrap {
		position: relative;
		z-index: 2;
		margin-top: 0.25rem;
		padding: 0 0.4rem;
	}

	.pl-rope {
		position: absolute;
		top: 0.15rem;
		left: 0;
		width: 100%;
		height: 2.1rem;
		z-index: 1;
		pointer-events: none;
	}

	.pl-post {
		position: absolute;
		top: 0.05rem;
		z-index: 0;
		width: 0.5rem;
		height: 5.3rem;
		border-radius: 0.28rem 0.28rem 0.1rem 0.1rem;
		background: linear-gradient(90deg, #d9a468, #b47a41 60%, #96602f);
		border: 0.12rem solid #8a5626;
		box-shadow: 0 0.2rem 0 rgba(80, 50, 20, 0.2);
	}

	.pl-post::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.44rem;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #e8bb84, #b47a41 75%);
		border: 0.12rem solid #8a5626;
	}

	.pl-post.l {
		left: -0.4rem;
	}

	.pl-post.r {
		right: -0.4rem;
	}

	.pl-photos {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 0.55rem;
		padding: 1.55rem 0.1rem 0.2rem;
	}

	.pl-slot {
		position: relative;
		flex: 1 1 0;
		max-width: 8.4rem;
		min-width: 0;
		display: flex;
		justify-content: center;
	}

	.pl-slot:nth-child(1) {
		--tilt: -2.2deg;
	}

	.pl-slot:nth-child(2) {
		--tilt: 1.5deg;
	}

	.pl-slot:nth-child(3) {
		--tilt: -1.2deg;
	}

	.pl-photo {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		line-height: 0;
		transform: rotate(var(--tilt, 0deg));
		transform-origin: 50% 0%;
		transition: transform 160ms ease;
	}

	.pl-photo:not(:disabled):hover {
		transform: rotate(0deg) translateY(-0.15rem);
	}

	.pl-photo.good {
		transform: rotate(0deg);
		animation: so-pop-good 340ms ease;
	}

	.pl-photo.wrong {
		animation: so-wobble 420ms ease;
	}

	.pl-peg {
		position: absolute;
		top: -0.62rem;
		left: 50%;
		z-index: 3;
		display: block;
		width: 0.46rem;
		height: 1.15rem;
		margin-left: -0.23rem;
		border-radius: 0.24rem;
		background: linear-gradient(90deg, #e2b071, #b97a3c 55%, #9a622e);
		border: 0.1rem solid #8a5626;
		box-shadow: 0 0.1rem 0.2rem rgba(70, 40, 10, 0.3);
	}

	.pl-peg i {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		bottom: 0.12rem;
		width: 1px;
		margin-left: -0.5px;
		background: rgba(90, 50, 15, 0.55);
	}

	.pl-photo-frame {
		display: block;
		position: relative;
		padding: 0.32rem 0.32rem 1.2rem;
		border-radius: 0.55rem;
		border: 0.16rem solid #e7d4b6;
		background: #fffdf7;
		box-shadow:
			0 0.26rem 0 #c9a877,
			0 0.42rem 0.8rem rgba(80, 60, 20, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pl-photo-frame::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		bottom: 0.48rem;
		height: 0.16rem;
		border-radius: 999px;
		background: #e3cfae;
	}

	.pl-photo-art {
		display: block;
		border-radius: 0.28rem;
		overflow: hidden;
		background: #f5efe4;
	}

	.pl-photo-art :global(svg) {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 1;
	}

	.pl-photo.good .pl-photo-frame {
		border-color: rgb(111, 191, 115);
		background: rgb(238, 249, 234);
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.5),
			0 0 0 0.5rem rgba(255, 214, 110, 0.55),
			0 0.26rem 0 #4f9d53,
			0 0.5rem 1rem rgba(60, 110, 50, 0.22);
	}

	.pl-photo.wrong .pl-photo-frame {
		border-color: rgb(228, 87, 79);
		background: rgb(255, 233, 231);
		box-shadow: 0 0.26rem 0 #b93a34;
	}

	.pl-medal {
		top: -2.05rem;
	}

	/* ── Win panel ─────────────────────────────────────────────────────────── */
	.so-win {
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.so-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
	}

	.so-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.so-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.so-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.so-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.so-win h2 {
		margin: 0.4rem 0 0.3rem;
		font-size: 1.7rem;
	}

	.so-win .cheer {
		margin: 0 0 0.35rem;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes so-sun-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.08;
		}
	}

	@keyframes so-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes so-sway {
		0%,
		100% {
			rotate: -4deg;
		}
		50% {
			rotate: 5deg;
		}
	}

	@keyframes so-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.04);
		}
		65% {
			transform: translateY(-0.2rem) scale(0.98);
		}
	}

	@keyframes so-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		18% {
			transform: translateX(-0.4rem) rotate(-3deg);
		}
		38% {
			transform: translateX(0.36rem) rotate(3deg);
		}
		58% {
			transform: translateX(-0.28rem) rotate(-2deg);
		}
		78% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes so-pop-good {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes so-medal-pop {
		0% {
			transform: translateX(-50%) scale(0.2);
			opacity: 0;
		}
		70% {
			transform: translateX(-50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes so-spark {
		0% {
			transform: translate(-50%, -50%) scale(0.4);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
			opacity: 0;
		}
	}

	@keyframes pl-flutter {
		from {
			transform: translate(-0.5rem, 0.2rem) rotate(-6deg);
		}
		to {
			transform: translate(0.6rem, -0.5rem) rotate(7deg);
		}
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.so-prompt {
			font-size: 0.98rem;
			padding: 0.18rem 0.75rem;
		}

		.so-helper-text {
			font-size: 0.76rem;
			padding: 0 0.3rem;
		}

		.feedback.so-feedback {
			font-size: 1.12rem;
			min-height: 1.6rem;
		}

		.so-stage {
			padding: 0.55rem 0.5rem 0.6rem;
			border-radius: 1.15rem;
			min-height: 0;
		}

		.pl-stage {
			min-height: 16.5rem;
		}

		.pl-sun {
			top: 0.55rem;
			right: 0.65rem;
			width: 1.85rem;
			height: 1.85rem;
		}

		.pl-cloud.c1 {
			top: 1rem;
			left: 35%;
			width: 2.3rem;
			height: 0.72rem;
		}

		.pl-cloud.c1::before {
			width: 1.05rem;
			height: 1.05rem;
			left: 0.34rem;
			top: -0.44rem;
		}

		.pl-cloud.c1::after {
			width: 0.75rem;
			height: 0.75rem;
			right: 0.36rem;
			top: -0.3rem;
		}

		.pl-cloud.c2 {
			top: 2.2rem;
			right: 30%;
			width: 1.7rem;
			height: 0.58rem;
		}

		.pl-hill.h1 {
			height: 4.6rem;
		}

		.pl-hill.h2 {
			height: 3.3rem;
		}

		.pl-bush.b1 {
			left: 3%;
			width: 2.8rem;
			height: 1.5rem;
		}

		.pl-bush.b2 {
			right: 5%;
			width: 2.2rem;
			height: 1.2rem;
		}

		.pl-flower {
			scale: 0.8;
			transform-origin: 50% 100%;
		}

		.pl-flower.f1 {
			left: 5%;
		}

		.pl-flower.f2 {
			left: 20%;
		}

		.pl-flower.f3 {
			right: 15%;
		}

		.pl-flower.f4 {
			right: 4%;
		}

		.pl-butterfly.bf1 {
			left: 30%;
			top: 3.6rem;
			scale: 0.8;
		}

		.pl-butterfly.bf2 {
			right: 30%;
			top: 2.8rem;
			scale: 0.68;
		}

		.pl-top {
			height: 4.1rem;
			padding-left: 0.25rem;
		}

		.pl-bunny {
			font-size: 0.74rem;
		}

		.pl-line-wrap {
			margin-top: 0.15rem;
			padding: 0 0.26rem;
		}

		.pl-post {
			width: 0.4rem;
			height: 4.4rem;
		}

		.pl-post.l {
			left: -0.3rem;
		}

		.pl-post.r {
			right: -0.3rem;
		}

		.pl-photos {
			gap: 0.4rem;
			padding: 1.25rem 0.05rem 0.15rem;
		}

		.pl-slot {
			max-width: 5.6rem;
		}

		.pl-peg {
			top: -0.52rem;
			width: 0.38rem;
			height: 0.95rem;
			margin-left: -0.19rem;
			border-width: 0.08rem;
		}

		.pl-photo-frame {
			padding: 0.22rem 0.22rem 0.86rem;
			border-width: 0.13rem;
			border-radius: 0.45rem;
		}

		.pl-photo-frame::after {
			bottom: 0.34rem;
			height: 0.12rem;
		}

		.pl-medal {
			top: -1.78rem;
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.9rem;
		}

		.so-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}

		.so-win-art {
			width: 9.8rem;
		}

		.so-win h2 {
			font-size: 1.4rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.so-pip,
		.feedback.so-feedback {
			animation: none !important;
			transition: none !important;
		}

		.so-stage *,
		.so-stage *::before,
		.so-stage *::after,
		.so-win,
		.so-win * {
			animation: none !important;
			transition: none !important;
		}

		.so-burst {
			display: none !important;
		}
	}
</style>
