<script lang="ts">
	/**
	 * First sound — Sound garden.
	 * A sunny garden with a pulsing sun, drifting clouds, soft hills, a picket
	 * fence, grass tufts and a fluttering butterfly frames the shared happy
	 * bunny gardener in a straw hat with a watering can. The picture sits on a
	 * wooden plant sign (shared FirstSoundArt) and each sound option is a big
	 * flower with its letter in the centre. Tapping the right flower blooms it
	 * green, draws a honey arc from its letter to the picture, lets the watering
	 * can drop sparkles, bursts six sparks and hops the bunny, shows Yes! and
	 * holds 1040 ms before filling the honey pip and advancing (or winning). A
	 * wrong flower wobbles coral, shows Try again! and locks the flowers for
	 * 900 ms (no fail state, misses counted). Hints appear after 20 s idle or
	 * with ? Help: stage 1 explains the garden, stage 2 rings the right flower.
	 * Reduced motion keeps holds, locks and results, drops the ambient loops,
	 * spark burst and confetti canvas.
	 */
	import { onDestroy, onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		FIRST_SOUND_ROUNDS,
		MAX_FIRST_SOUND_LEVEL,
		getFirstSoundLevel,
		pickRounds,
		type FirstSoundRound
	} from '#lib/first-sound.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FirstSoundArt from '#lib/components/FirstSoundArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<FirstSoundRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<string | null>(null);
	let wrongValue = $state<string | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let stageEl = $state<HTMLElement | null>(null);
	let pictureEl = $state<HTMLElement | null>(null);
	let arcPath = $state('');

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getFirstSoundLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const stageFeedback = $derived(feedback ?? '');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/first-sound', { locale }));
	const nextHref = $derived(localizeHref(`/play/first-sound/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		window.addEventListener('resize', onResize);
		return () => {
			mq.removeEventListener('change', onChange);
			window.removeEventListener('resize', onResize);
		};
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
		picked = null;
		wrongValue = null;
		arcPath = '';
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
		pips = Array.from({ length: FIRST_SOUND_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: FIRST_SOUND_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['first-sound'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function measureArc(): void {
		if (!solved || !stageEl || !pictureEl || !current) {
			arcPath = '';
			return;
		}
		const optionEl = stageEl.querySelector<HTMLElement>(
			`.fs-option[data-option="${current.answer}"]`
		);
		if (!optionEl) {
			arcPath = '';
			return;
		}
		const stageRect = stageEl.getBoundingClientRect();
		const flower = optionEl.getBoundingClientRect();
		const picture = pictureEl.getBoundingClientRect();
		if (!stageRect.width || !stageRect.height) return;
		const fx = ((flower.left + flower.width / 2 - stageRect.left) / stageRect.width) * 100;
		const fy = ((flower.top - stageRect.top + flower.height * 0.2) / stageRect.height) * 100;
		const px = ((picture.left + picture.width / 2 - stageRect.left) / stageRect.width) * 100;
		const py = ((picture.bottom - stageRect.top) / stageRect.height) * 100;
		const cx = (fx + px) / 2;
		const cy = Math.max(4, Math.min(fy, py) - 16);
		arcPath = `M ${fx.toFixed(2)} ${fy.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${px.toFixed(2)} ${py.toFixed(2)}`;
	}

	function onResize(): void {
		if (solved) measureArc();
	}

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(option: string): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (option === current.answer) {
			wrongValue = null;
			picked = option;
			feedback = 'correct';
			playSfx('correct');
			void tick().then(() => {
				if (alive && feedback === 'correct' && roundIndex === roundAtAnswer) measureArc();
			});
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
					clearLevel(progress, 'first-sound', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = null;
			wrongValue = option;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.firstsound_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="fs-prompt">…</p>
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
				<div class="sg-wrap">
					<p class="fs-prompt">{m.firstsound_prompt()}</p>
					<p class="fs-help-line">{m.firstsound_garden_hint()}</p>
					<div class="fs-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="fs-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="fs-stage sg-stage"
							class:good={solved}
							class:wrong={feedback === 'wrong'}
							bind:this={stageEl}
							data-phase={solved ? 'done' : 'answer'}
							data-board={roundIndex + 1}
							data-word={current.word}
							data-answer={current.answer}
							data-feedback={stageFeedback}
						>
							<div class="sg-scene" aria-hidden="true">
								<span class="sg-sun"></span>
								<span class="sg-cloud c1"></span>
								<span class="sg-cloud c2"></span>
								<span class="sg-hill h1"></span>
								<span class="sg-hill h2"></span>
								<span class="sg-fence"></span>
								<span class="sg-tuft t1"></span>
								<span class="sg-tuft t2"></span>
								<span class="sg-tuft t3"></span>
								<span class="sg-butterfly"><i></i></span>
							</div>
							<div
								class="sg-bunny"
								class:hop={solved}
								class:oops={feedback === 'wrong'}
								aria-hidden="true"
							>
								<span class="sg-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
								<span class="sg-hat"><i></i></span>
								<span class="sg-can"><i class="sg-spout"></i><i class="sg-handle"></i></span>
								{#if solved}
									<span class="sg-water"><i></i><i></i><i></i><i></i></span>
								{/if}
							</div>
							<div class="sg-sign-wrap">
								<div class="sg-sign" class:good={solved} bind:this={pictureEl}>
									<span class="sg-picture" data-picture>
										<FirstSoundArt word={current.word} />
									</span>
									<span class="fs-word-label sg-word-label" class:good={solved}>
										<strong class="fs-word-first">{current.word[0]}</strong>{current.word.slice(1)}
									</span>
								</div>
								<span class="sg-post" aria-hidden="true"></span>
							</div>
							<div class="sg-options" role="group" aria-label={m.firstsound_prompt()}>
								{#each current.options as option (option)}
									<button
										class="fs-option sg-flower"
										class:good={solved && picked === option}
										class:wrong={feedback === 'wrong' && wrongValue === option}
										class:hint={stage === 2 && feedback === null && option === current.answer}
										type="button"
										data-option={option}
										disabled={busy}
										aria-label={option}
										onclick={() => answer(option)}
									>
										<span class="sg-petals" aria-hidden="true">
											<i></i><i></i><i></i><i></i><i></i>
										</span>
										<span class="sg-center"><span class="sg-letter">{option}</span></span>
									</button>
								{/each}
							</div>
							{#if solved && arcPath}
								<svg
									class="sg-arc-svg"
									viewBox="0 0 100 100"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<path class="sg-arc" d={arcPath}></path>
								</svg>
							{/if}
							{#if solved}
								<span class="fs-burst sg-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="fs-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					{/key}

					<p
						class="feedback fs-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box fs-hint">
							{#if stage === 1}
								{m.firstsound_garden_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="fs-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="fs-win-art" aria-hidden="true">
					<span class="fs-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="fs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="fs-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_FIRST_SOUND_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_FIRST_SOUND_LEVEL}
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
	.sg-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.fs-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.fs-help-line {
		margin: 0 auto 0.35rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	/* ── Pips ──────────────────────────────────────────────────────────────── */
	.fs-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.fs-pip {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px dashed #e0ac3e;
		transform: scale(1);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.fs-pip.full {
		background: #f5a623;
		border: 2px solid #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.22);
		transform: scale(1.08);
	}

	.feedback.fs-feedback {
		min-height: 1.8rem;
		margin: 0.4rem 0 0.05rem;
		font-size: 1.4rem;
	}

	.feedback.fs-feedback.good {
		color: #3f8f42;
	}

	.feedback.fs-feedback.retry {
		color: #d9534f;
	}

	.fs-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + options + sparks + word label ──────────────────────── */
	.fs-stage {
		position: relative;
		margin-top: 0.2rem;
		border-radius: 1.3rem;
		overflow: hidden;
		min-height: 21.5rem;
		border: 3px solid #e6cfa8;
		transition: box-shadow 160ms ease;
	}

	.fs-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.fs-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.fs-option {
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

	.fs-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.fs-option:disabled {
		cursor: default;
	}

	.fs-word-label {
		display: inline-flex;
		align-items: baseline;
		gap: 0.02em;
		font-size: 1rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.15;
		color: var(--ink-soft);
	}

	.fs-word-first {
		font-size: 1.18em;
		color: var(--ink);
	}

	.fs-word-label.good {
		color: #3f8f42;
	}

	.fs-word-label.good .fs-word-first {
		color: #2f7a33;
		background: #dff2d6;
		border-radius: 0.3rem;
		padding: 0 0.14rem;
		box-shadow: 0 0 0 2px rgba(95, 174, 98, 0.25);
	}

	.fs-burst {
		position: absolute;
		left: 50%;
		top: 37%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.fs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff7e0;
		animation: fs-spark-fly 0.72s cubic-bezier(0.2, 0.7, 0.3, 1) both;
		animation-delay: var(--delay, 0ms);
	}

	.fs-spark:nth-child(2n) {
		border-radius: 2px;
		background: #6fbf73;
	}

	.fs-spark:nth-child(3n) {
		background: #f5a623;
	}

	@keyframes fs-spark-fly {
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

	@keyframes fs-wobble {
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

	/* ── Sound garden ──────────────────────────────────────────────────────── */
	.sg-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.85rem 0.9rem 0.65rem;
		background: linear-gradient(#bfe5ff 0%, #e5f5ff 36%, #c8edbd 36%, #9fdc95 100%);
		border-color: #a9d79e;
	}

	.sg-scene,
	.sg-scene span {
		position: absolute;
		display: block;
		pointer-events: none;
	}

	.sg-scene {
		inset: 0;
		z-index: 0;
	}

	.sg-sun {
		left: 1rem;
		top: 0.9rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0, #ffd166 60%, #f5b83c);
		box-shadow: 0 0 0 0.55rem rgba(255, 214, 102, 0.28);
		animation: sg-sun-pulse 4s ease-in-out infinite;
	}

	.sg-cloud {
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: sg-cloud-drift 9s ease-in-out infinite;
	}

	.sg-cloud::before,
	.sg-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sg-cloud::before {
		width: 1.3rem;
		height: 1.3rem;
		left: 0.45rem;
		top: -0.55rem;
	}

	.sg-cloud::after {
		width: 1rem;
		height: 1rem;
		right: 0.4rem;
		top: -0.4rem;
	}

	.sg-cloud.c1 {
		width: 3.4rem;
		left: 22%;
		top: 1.35rem;
	}

	.sg-cloud.c2 {
		width: 2.7rem;
		right: 24%;
		top: 0.75rem;
		opacity: 0.78;
		animation-delay: -3.5s;
	}

	.sg-hill {
		border-radius: 50% 50% 0 0;
		bottom: 21%;
	}

	.sg-hill.h1 {
		width: 14rem;
		height: 4.4rem;
		left: -2rem;
		background: #b7e6a6;
	}

	.sg-hill.h2 {
		width: 12rem;
		height: 3.6rem;
		right: -1.5rem;
		background: #a4dc95;
	}

	.sg-fence {
		left: 0;
		right: 0;
		bottom: 26%;
		height: 2.1rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.5rem,
				#f4e0bd 0.5rem 0.78rem,
				transparent 0.78rem 1.65rem
			),
			linear-gradient(transparent 32%, #e8cfa3 32% 50%, transparent 50% 72%, #e8cfa3 72% 90%);
		opacity: 0.75;
	}

	.sg-tuft {
		bottom: 0.55rem;
		width: 1.6rem;
		height: 1.1rem;
		background:
			radial-gradient(ellipse 0.16rem 0.75rem at 25% 100%, #4f9e51 96%, transparent 100%),
			radial-gradient(ellipse 0.16rem 0.9rem at 55% 100%, #5da85f 96%, transparent 100%),
			radial-gradient(ellipse 0.16rem 0.7rem at 82% 100%, #4f9e51 96%, transparent 100%);
	}

	.sg-tuft.t1 {
		left: 0.8rem;
	}

	.sg-tuft.t2 {
		left: 28%;
		bottom: 0.35rem;
	}

	.sg-tuft.t3 {
		right: 1.1rem;
		bottom: 0.5rem;
	}

	.sg-butterfly {
		left: 14%;
		top: 32%;
		width: 0.95rem;
		height: 0.8rem;
		animation: sg-flutter 4.6s ease-in-out infinite;
	}

	.sg-butterfly::before,
	.sg-butterfly::after {
		content: '';
		position: absolute;
		width: 0.5rem;
		height: 0.62rem;
		border-radius: 60% 60% 50% 50%;
		background: #f7b5c8;
		border: 1.5px solid #d77c98;
	}

	.sg-butterfly::before {
		left: 0;
		transform: rotate(-24deg);
	}

	.sg-butterfly::after {
		right: 0;
		transform: rotate(24deg);
	}

	.sg-bunny {
		position: absolute;
		right: 0.9rem;
		top: 4.2rem;
		z-index: 1;
		width: 5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
	}

	.sg-bunny-art {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sg-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-hat {
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 3.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
	}

	.sg-hat::before {
		content: '';
		position: absolute;
		left: 0.65rem;
		top: 0;
		width: 1.8rem;
		height: 1.1rem;
		border-radius: 0.9rem 0.9rem 0.2rem 0.2rem;
		background: #f0c96a;
		border: 2px solid #c99d42;
	}

	.sg-hat::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0.85rem;
		width: 3.1rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #f4d27c;
		border: 2px solid #c99d42;
	}

	.sg-hat i {
		position: absolute;
		left: 0.65rem;
		top: 0.62rem;
		z-index: 1;
		width: 1.8rem;
		height: 0.28rem;
		background: #6fbf73;
	}

	.sg-can {
		position: absolute;
		left: -0.65rem;
		bottom: 0.15rem;
		width: 1.75rem;
		height: 1.35rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		background: linear-gradient(#a9d6ee, #7fb6d9);
		border: 2px solid #4d8eb8;
	}

	.sg-can .sg-spout {
		position: absolute;
		left: -0.7rem;
		top: 0.05rem;
		width: 0.9rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #7fb6d9;
		border: 2px solid #4d8eb8;
		transform: rotate(-28deg);
	}

	.sg-can .sg-handle {
		position: absolute;
		right: -0.55rem;
		top: 0.12rem;
		width: 0.8rem;
		height: 0.9rem;
		border: 2px solid #4d8eb8;
		border-left: 0;
		border-radius: 0 999px 999px 0;
	}

	.sg-water {
		position: absolute;
		left: -1.7rem;
		bottom: 0.75rem;
		width: 1.8rem;
		height: 1.6rem;
		pointer-events: none;
	}

	.sg-water i {
		position: absolute;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #5aa9e6;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.7);
		animation: sg-drop 0.9s ease-in infinite;
	}

	.sg-water i:nth-child(1) {
		left: 0.2rem;
		top: 0.1rem;
		animation-delay: 0ms;
	}

	.sg-water i:nth-child(2) {
		left: 0.8rem;
		top: 0.3rem;
		animation-delay: 140ms;
	}

	.sg-water i:nth-child(3) {
		left: 1.35rem;
		top: 0.05rem;
		animation-delay: 70ms;
	}

	.sg-water i:nth-child(4) {
		left: 0.55rem;
		top: 0.55rem;
		animation-delay: 210ms;
		background: #ffd66e;
	}

	.sg-bunny.hop {
		animation: sg-hop 0.62s cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.sg-bunny.oops {
		animation: sg-oops 0.45s ease;
	}

	@keyframes sg-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-4deg);
		}
		65% {
			transform: translateY(-0.3rem) rotate(3deg);
		}
	}

	@keyframes sg-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		30% {
			transform: translateX(-0.28rem) rotate(-5deg);
		}
		65% {
			transform: translateX(0.24rem) rotate(3deg);
		}
	}

	@keyframes sg-drop {
		0% {
			transform: translate(0, 0) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translate(-0.45rem, 1.25rem) scale(1);
			opacity: 0;
		}
	}

	@keyframes sg-sun-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.5rem rgba(255, 214, 102, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.82rem rgba(255, 214, 102, 0.34);
		}
	}

	@keyframes sg-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sg-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.9rem, -0.55rem) rotate(8deg);
		}
	}

	.sg-sign-wrap {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.2rem;
	}

	.sg-sign {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		min-width: 8.4rem;
		padding: 0.4rem 0.8rem 0.35rem;
		border-radius: 1.05rem;
		background: #fffaf0;
		border: 4px solid #b98552;
		box-shadow:
			0 0.35rem 0 rgba(122, 84, 52, 0.2),
			inset 0 0 0 2px #f0dfc8;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.sg-sign::before,
	.sg-sign::after {
		content: '';
		position: absolute;
		top: 0.3rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #cfa26a;
	}

	.sg-sign::before {
		left: 0.35rem;
	}

	.sg-sign::after {
		right: 0.35rem;
	}

	.sg-sign.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.26),
			0 0.35rem 0 rgba(63, 143, 66, 0.22),
			inset 0 0 0 2px #dff2d6;
	}

	.sg-picture {
		display: grid;
		place-items: center;
		width: 5.1rem;
		height: 5.1rem;
	}

	.sg-picture :global(.first-sound-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-picture :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sg-post {
		width: 0.62rem;
		height: 1.45rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #a5713f, #c48a55 45%, #a5713f);
		box-shadow: 0.2rem 0 0 rgba(122, 84, 52, 0.14);
	}

	.sg-options {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.35rem 1.1rem;
		margin-top: auto;
		padding-top: 0.35rem;
	}

	.sg-flower {
		position: relative;
		flex: none;
		width: 5rem;
		height: 5rem;
		display: grid;
		place-items: center;
	}

	.sg-petals {
		position: absolute;
		inset: 0;
		display: block;
	}

	.sg-petals i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 34%;
		height: 44%;
		border-radius: 50% 50% 50% 50% / 56% 56% 44% 44%;
		background: var(--petal, #f7b5c8);
		border: 2px solid rgba(122, 84, 52, 0.12);
		transform: translate(-50%, -50%) rotate(var(--a, 0deg)) translateY(-36%);
	}

	.sg-petals i:nth-child(1) {
		--a: 0deg;
		--petal: #f7b5c8;
	}

	.sg-petals i:nth-child(2) {
		--a: 72deg;
		--petal: #ffd98a;
	}

	.sg-petals i:nth-child(3) {
		--a: 144deg;
		--petal: #c9b6f2;
	}

	.sg-petals i:nth-child(4) {
		--a: 216deg;
		--petal: #a9d8f5;
	}

	.sg-petals i:nth-child(5) {
		--a: 288deg;
		--petal: #f9c0a8;
	}

	.sg-center {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 45%;
		height: 45%;
		border-radius: 50%;
		background: #fff8e8;
		border: 3px solid #e7cfa8;
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
		transition:
			transform 140ms ease,
			border-color 140ms ease,
			background 140ms ease;
	}

	.sg-letter {
		font-size: 1.85rem;
		font-weight: 900;
		line-height: 1;
		color: var(--ink);
	}

	.sg-flower:hover:not(:disabled) .sg-center {
		transform: scale(1.07);
		border-color: #f5a623;
	}

	.sg-flower.hint .sg-center {
		border-color: #f5a623;
		box-shadow:
			0 2px 0 rgba(122, 84, 52, 0.18),
			0 0 0 4px rgba(245, 166, 35, 0.35);
		animation: sg-hint-pulse 1.1s ease-in-out infinite;
	}

	@keyframes sg-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	.sg-flower.good .sg-petals i {
		background: #6fbf73;
		border-color: rgba(47, 122, 51, 0.25);
	}

	.sg-flower.good .sg-petals i:nth-child(2n) {
		background: #86cf7e;
	}

	.sg-flower.good .sg-petals {
		animation: sg-bloom 0.55s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}

	.sg-flower.good .sg-center {
		background: #3f8f42;
		border-color: #2f7a33;
		box-shadow:
			0 0 0 4px rgba(95, 174, 98, 0.32),
			0 0 0 7px rgba(245, 166, 35, 0.36);
		transform: scale(1.06);
	}

	.sg-flower.good .sg-letter {
		color: #ffffff;
	}

	.sg-flower.wrong {
		animation: fs-wobble 0.45s ease;
	}

	.sg-flower.wrong .sg-petals i {
		background: #f2a39c;
		border-color: rgba(185, 58, 52, 0.25);
	}

	.sg-flower.wrong .sg-center {
		background: #fde7e5;
		border-color: #e4574f;
		box-shadow: 0 0 0 4px rgba(228, 87, 79, 0.22);
	}

	.sg-flower.wrong .sg-letter {
		color: #b93a34;
	}

	@keyframes sg-bloom {
		0% {
			transform: scale(0.82);
		}
		65% {
			transform: scale(1.14);
		}
		100% {
			transform: scale(1);
		}
	}

	.sg-arc-svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 5;
		pointer-events: none;
		overflow: visible;
	}

	.sg-arc {
		fill: none;
		stroke: #f5a623;
		stroke-width: 3.4;
		stroke-linecap: round;
		stroke-dasharray: 220;
		stroke-dashoffset: 0;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 4px rgba(245, 166, 35, 0.55));
		animation: sg-arc-draw 0.45s ease-out both;
	}

	@keyframes sg-arc-draw {
		from {
			stroke-dashoffset: 220;
		}
		to {
			stroke-dashoffset: 0;
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.fs-win-art {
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

	.fs-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.fs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.fs-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.fs-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	@media (max-width: 640px) {
		.fs-prompt {
			font-size: 1.55rem;
		}
		.fs-help-line {
			font-size: 0.86rem;
		}
		.feedback.fs-feedback {
			min-height: 1.6rem;
			margin-top: 0.3rem;
			font-size: 1.25rem;
		}
		.sg-stage {
			min-height: 0;
			border-radius: 1.05rem;
			padding: 0.65rem 0.45rem 0.55rem;
			gap: 0.15rem;
		}
		.sg-sign {
			min-width: 7.6rem;
			padding: 0.3rem 0.65rem 0.28rem;
			border-width: 3px;
		}
		.sg-picture {
			width: 4.5rem;
			height: 4.5rem;
		}
		.sg-post {
			height: 1.05rem;
		}
		.sg-bunny {
			right: 0.15rem;
			top: 3.75rem;
			width: 3.9rem;
		}
		.sg-bunny-art {
			width: 3.4rem;
			height: 3.4rem;
		}
		.sg-hat {
			width: 2.5rem;
			height: 1.25rem;
			top: -0.32rem;
		}
		.sg-hat::before {
			left: 0.55rem;
			width: 1.4rem;
			height: 0.9rem;
		}
		.sg-hat::after {
			top: 0.68rem;
			width: 2.5rem;
			height: 0.42rem;
		}
		.sg-hat i {
			left: 0.55rem;
			top: 0.5rem;
			width: 1.4rem;
		}
		.sg-can {
			left: -0.5rem;
			bottom: 0.1rem;
			width: 1.4rem;
			height: 1.1rem;
		}
		.sg-water {
			left: -1.5rem;
			bottom: 0.6rem;
			transform: scale(0.9);
		}
		.sg-options {
			gap: 0.35rem 0.22rem;
			margin-top: 0.45rem;
			padding-top: 0.2rem;
		}
		.sg-flower {
			width: 3.4rem;
			height: 3.4rem;
		}
		.sg-letter {
			font-size: 1.3rem;
		}
		.sg-center {
			border-width: 2px;
		}
		.sg-arc {
			stroke-width: 3;
		}
	}

	@media (max-width: 420px) {
		.sg-options {
			gap: 0.3rem 0.18rem;
		}
		.sg-flower {
			width: 3.3rem;
			height: 3.3rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fs-stage,
		.sg-stage *,
		.sg-stage *::before,
		.sg-stage *::after,
		.fs-pips,
		.fs-pip,
		.sg-sign,
		.sg-center,
		.fs-win-art *,
		.fs-win-stars * {
			animation: none !important;
			transition: none !important;
		}
		.fs-burst {
			display: none !important;
		}
		.sg-arc {
			stroke-dashoffset: 0 !important;
		}
		.sg-flower:hover:not(:disabled) .sg-center {
			transform: none;
		}
	}
</style>
