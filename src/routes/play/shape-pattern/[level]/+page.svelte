<script lang="ts">
	/**
	 * Shape pattern — Pattern bead string.
	 * A sunny craft table with a curved bead string, a spool and the shared bunny
	 * in a craft apron turns shape patterns into a bead-string moment. The shown
	 * shapes are strung in a row on the thread and one dashed bead outline with a
	 * `?` waits next. Option shape beads sit in a wooden bowl below. Tapping the
	 * right bead snaps it onto the string green, makes the string glow, flies six
	 * sparks, hops the bunny and holds for 1040 ms while the honey pip waits, then
	 * fills and advances. A wrong bead wobbles coral for a 900 ms lock (no fail
	 * state, misses counted).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ShapeId } from '#lib/color-shapes.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SHAPE_PATTERN_LEVEL,
		SHAPE_PATTERN_ROUNDS,
		getShapePatternLevel,
		pickShapeRounds,
		type ShapePatternRound
	} from '#lib/shape-pattern.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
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

	let rounds = $state<ShapePatternRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<ShapeId | null>(null);
	let rightValue = $state<ShapeId | null>(null);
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
	const config = $derived(getShapePatternLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct' && rightValue !== null);
	const wrongActive = $derived(feedback === 'wrong' && wrongValue !== null);
	const busy = $derived(feedback !== null);
	const look = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && feedback !== 'wrong' && !won && current !== null);
	const hintAnswer = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/shape-pattern', { locale }));
	const nextHref = $derived(localizeHref(`/play/shape-pattern/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function shapeLabel(shape: ShapeId): string {
		return words(`shape_${shape}`);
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
	function resetMarks(): void {
		feedback = null;
		wrongValue = null;
		rightValue = null;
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
		rounds = pickShapeRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: SHAPE_PATTERN_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SHAPE_PATTERN_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['shape-pattern'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(shape: ShapeId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (shape === current.answer) {
			wrongValue = null;
			rightValue = shape;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAt + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'shape-pattern', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			wrongValue = shape;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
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

{#snippet sparks()}
	<span class="pb-burst sp-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.shp_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pb-prompt">…</p>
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
		<div class="pb-wrap">
			{#if !won}
				<div class="game-top">
					<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
					<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
				</div>
			{/if}
			{#if current && rounds}
				{#if !won}
					<p class="pb-prompt">{m.shp_prompt()}</p>
					<p class="pb-help-line">{m.shp_bead_hint()}</p>
					<div class="pb-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pb-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="pb-stage sp-stage"
					class:good={correct}
					class:look
					class:oops={wrongActive}
					data-phase={won ? 'done' : 'answer'}
					data-board={roundIndex + 1}
					data-answer={current.answer}
					data-feedback={feedback ?? ''}
					data-filled={correct ? 'true' : 'false'}
					data-level={levelNumber}
				>
					{#if won}
						<div class="win pb-win">
							<div class="pb-win-art" aria-hidden="true">
								<span class="pb-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="pb-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="pb-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_SHAPE_PATTERN_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_SHAPE_PATTERN_LEVEL}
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
							<div class="pb-scene" aria-hidden="true">
								<span class="pb-window"></span>
								<span class="pb-sun"></span>
								<span class="pb-table"></span>
								<span class="pb-shelf"><i class="pb-jar j1"></i><i class="pb-jar j2"></i></span>
								<span class="pb-scissors"></span>
								<span class="pb-spool"><i></i></span>
							</div>
							<div class="pb-room">
								<div
									class="pb-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<span class="pb-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
									<span class="pb-apron"></span>
								</div>
								<div class="pb-string" class:good={correct} class:glow={correct}>
									<svg
										class="pb-thread"
										viewBox="0 0 400 60"
										preserveAspectRatio="none"
										aria-hidden="true"
									>
										<path
											d="M4,34 Q60,10 130,30 T260,30 T396,24"
											fill="none"
											stroke="#c99a5b"
											stroke-width="3.2"
											stroke-linecap="round"
											stroke-dasharray="1 7"
										/>
									</svg>
									<div class="pb-beads">
										{#each current.shown as shape, index (index)}
											<span class="pb-bead" data-slot={index} data-shape={shape} aria-hidden="true">
												<ShapeArt {shape} color="yellow" i={index} />
											</span>
										{/each}
										<span
											class="pb-bead pb-next sp-next"
											class:filled={correct}
											class:snap={correct}
											data-slot={current.shown.length}
											data-filled={correct ? 'true' : 'false'}
											aria-hidden="true"
										>
											{#if correct && rightValue}
												<span class="sp-filled">
													<ShapeArt shape={rightValue} color="yellow" i={current.shown.length} />
												</span>
											{:else}
												<span class="pb-q">?</span>
											{/if}
										</span>
									</div>
								</div>
								<div class="pb-bowl">
									<div class="pb-options sp-options" role="group" aria-label={m.shp_prompt()}>
										{#each current.options as shape, index (shape)}
											<button
												class="shp-option pb-bead-btn sp-option"
												class:good={rightValue === shape}
												class:wrong={wrongActive && wrongValue === shape}
												class:hint={hintAnswer === shape}
												type="button"
												data-option={shape}
												disabled={busy}
												aria-label={shapeLabel(shape)}
												onclick={() => answer(shape)}
											>
												<span class="pb-bead-art">
													<ShapeArt
														{shape}
														color="yellow"
														i={index + 1}
														happy={correct && rightValue === shape}
													/>
												</span>
											</button>
										{/each}
									</div>
								</div>
							</div>
							{#if correct && !reduced}
								{@render sparks()}
							{/if}
						{/key}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback pb-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box pb-hint">
							{#if stage === 1}
								{m.shp_bead_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="pb-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.pb-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.pb-prompt {
		margin: 0.35rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.pb-help-line {
		margin: 0.4rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.pb-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.5rem auto 0.55rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.pb-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.pb-pip.full {
		background-color: #ffd66e;
	}

	.pb-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.35rem;
	}

	.pb-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.pb-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.pb-win {
		position: relative;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.pb-win-art {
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

	.pb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pb-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.pb-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Shared stage, options, sparks ─────────────────────────────────────── */
	.sp-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.sp-options {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
	}

	.shp-option {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		font: inherit;
		padding: 0;
		appearance: none;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.shp-option:disabled {
		cursor: default;
	}

	.shp-option.pb-bead-btn.good {
		border-color: #5fae62;
		background-color: #e6f7df;
		background-image: none;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.4rem 1rem rgba(245, 166, 35, 0.42);
		animation: sp-good-pop 0.5s ease;
	}

	.shp-option.pb-bead-btn.wrong {
		border-color: #e4574f;
		background-color: #fde8e6;
		background-image: none;
		box-shadow: 0 0.22rem 0 #c9463f;
		animation: sp-wobble 0.45s ease;
	}

	.shp-option.pb-bead-btn.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.4),
			0 0 0.85rem rgba(245, 166, 35, 0.6);
		animation: pb-hint-pulse 1.1s ease-in-out infinite;
	}

	@keyframes pb-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 3px rgba(245, 166, 35, 0.35),
				0 0 0.6rem rgba(245, 166, 35, 0.45);
		}
		50% {
			box-shadow:
				0 0 0 5px rgba(245, 166, 35, 0.5),
				0 0 1.1rem rgba(245, 166, 35, 0.75);
		}
	}

	@keyframes sp-good-pop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.07) rotate(-1.5deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sp-wobble {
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

	@keyframes sp-hop {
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

	@keyframes sp-oops {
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

	.pb-bunny.hop {
		animation: sp-hop 0.6s ease;
	}

	.pb-bunny.oops {
		animation: sp-oops 0.5s ease;
	}

	.sp-burst {
		position: absolute;
		left: 50%;
		top: 56%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.sp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 0.14rem;
		background: linear-gradient(135deg, #ffe38a, #f5a623);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.85);
		opacity: 0;
		animation: sp-spark-fly 0.72s ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes sp-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	.sp-filled {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		background-color: #dff3d6;
	}

	.sp-filled :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.sp-next {
		border-style: dashed;
		background-color: #fffaf0;
	}

	.sp-next.filled {
		border-style: solid;
		border-color: #5fae62;
		background-color: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0 0.75rem rgba(93, 168, 95, 0.65);
		animation: sp-fill-pop 0.45s ease;
	}

	@keyframes sp-fill-pop {
		0% {
			transform: scale(0.82);
		}
		60% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	.pb-q {
		font-size: 1.7rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	/* ── Pattern bead string ───────────────────────────────────────────────── */
	.pb-stage {
		padding: 0.55rem;
		border: 2px solid #f0d7b4;
		background: linear-gradient(
			180deg,
			#bfe6ff 0%,
			#e6f4ff 30%,
			#fff4dd 46%,
			#f6e3bf 70%,
			#e7c99b 100%
		);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.pb-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.pb-window {
		position: absolute;
		top: 0.5rem;
		left: 0.45rem;
		width: 6rem;
		height: 3.1rem;
		border-radius: 0.6rem;
		border: 3px solid #c99a5b;
		background: linear-gradient(180deg, #c9ecff, #eaf8ff 65%, #d8f0c4);
		box-shadow: inset 0 0 0 0.2rem #fff7e6;
	}

	.pb-window::before,
	.pb-window::after {
		content: '';
		position: absolute;
		background: #c99a5b;
		opacity: 0.75;
	}

	.pb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 2px;
		transform: translateX(-50%);
	}

	.pb-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 2px;
		transform: translateY(-50%);
	}

	.pb-sun {
		position: absolute;
		top: 1.15rem;
		left: 1.35rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff5c8, #ffd772 58%, #f6b94a 100%);
		box-shadow: 0 0 1.1rem rgba(255, 200, 90, 0.6);
		animation: sp-sun-glow 4.5s ease-in-out infinite alternate;
	}

	@keyframes sp-sun-glow {
		from {
			box-shadow: 0 0 1.1rem rgba(255, 200, 90, 0.6);
		}
		to {
			box-shadow: 0 0 1.8rem rgba(255, 200, 90, 0.85);
		}
	}

	.pb-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.3rem;
		bottom: 0;
		background: repeating-linear-gradient(180deg, #e9c894 0 0.6rem, #dfb97f 0.6rem 0.72rem);
		border-top: 3px solid #c99a5b;
	}

	.pb-shelf {
		position: absolute;
		top: 0.6rem;
		right: 0.7rem;
		width: 4.3rem;
		height: 0.35rem;
		border-radius: 999px;
		background: #c99a5b;
		box-shadow: 0 0.16rem 0 rgba(150, 100, 50, 0.3);
	}

	.pb-jar {
		position: absolute;
		bottom: 0.3rem;
		width: 0.7rem;
		height: 0.9rem;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
		border: 1.5px solid rgba(90, 60, 30, 0.35);
		background: #f08aa0;
	}

	.pb-jar.j1 {
		left: 0.3rem;
		background: #8fd0a4;
	}

	.pb-jar.j2 {
		right: 0.45rem;
		background: #8fbfe6;
	}

	.pb-spool {
		position: absolute;
		top: 1.5rem;
		right: 0.9rem;
		width: 2.2rem;
		height: 2.2rem;
		z-index: 1;
	}

	.pb-spool::before,
	.pb-spool::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.42rem;
		border-radius: 0.22rem;
		background: #c99a5b;
		border: 1.5px solid #9a6f3a;
	}

	.pb-spool::before {
		top: 0;
	}

	.pb-spool::after {
		bottom: 0;
	}

	.pb-spool i {
		position: absolute;
		left: 0.32rem;
		right: 0.32rem;
		top: 0.4rem;
		bottom: 0.4rem;
		border-radius: 0.3rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 0.14rem, #ffd66e 0.14rem 0.28rem);
		animation: sp-spool-turn 3.6s ease-in-out infinite alternate;
	}

	@keyframes sp-spool-turn {
		from {
			transform: translateX(-0.12rem);
		}
		to {
			transform: translateX(0.12rem);
		}
	}

	.pb-scissors {
		position: absolute;
		top: 2.85rem;
		left: 1.15rem;
		width: 2.1rem;
		height: 0.85rem;
		z-index: 1;
		animation: sp-tool-sway 3.2s ease-in-out infinite alternate;
	}

	.pb-scissors::before,
	.pb-scissors::after {
		content: '';
		position: absolute;
		top: 0;
		width: 1.05rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #9aa7b5;
		border: 1.5px solid #6c7885;
	}

	.pb-scissors::before {
		left: 0;
		transform: rotate(-16deg);
	}

	.pb-scissors::after {
		right: 0;
		transform: rotate(16deg);
	}

	@keyframes sp-tool-sway {
		from {
			transform: rotate(-4deg);
		}
		to {
			transform: rotate(4deg);
		}
	}

	.pb-room {
		position: relative;
		z-index: 1;
		padding: 3.55rem 0.2rem 0.3rem;
	}

	.pb-bunny {
		position: absolute;
		top: 0.35rem;
		left: 6.95rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 2;
	}

	.pb-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-apron {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 1.8rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #f08aa0, #e26986);
		border: 1.5px solid #b94f6b;
		box-shadow: inset 0 0.22rem 0 rgba(255, 255, 255, 0.35);
	}

	.pb-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.42rem;
		width: 0.55rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.3rem 0.3rem;
		background: #fff4e2;
		border: 1px solid #b94f6b;
		border-top: 0;
	}

	.pb-string {
		position: relative;
		padding: 0.35rem 0.35rem 0.4rem;
		margin: 0 0.2rem 0.2rem;
		border-radius: 1rem;
		transition: box-shadow 110ms ease;
	}

	.pb-string.glow,
	.pb-stage.good .pb-string {
		box-shadow:
			0 0 0 2px rgba(255, 214, 110, 0.75),
			0 0 1.1rem rgba(255, 200, 90, 0.55);
	}

	.pb-thread {
		position: absolute;
		left: 0.2rem;
		top: 0.35rem;
		width: calc(100% - 0.4rem);
		height: calc(100% - 0.4rem);
		overflow: visible;
		pointer-events: none;
	}

	.pb-stage.good .pb-thread {
		animation: sp-string-glow 0.75s ease;
	}

	.pb-stage.good .pb-thread path {
		stroke: #ffd66e;
		stroke-width: 4;
		filter: drop-shadow(0 0 4px rgba(255, 200, 90, 0.95));
	}

	@keyframes sp-string-glow {
		0% {
			filter: drop-shadow(0 0 0 rgba(255, 200, 90, 0));
		}
		40% {
			filter: drop-shadow(0 0 8px rgba(255, 200, 90, 0.95));
		}
		100% {
			filter: drop-shadow(0 0 4px rgba(255, 200, 90, 0.6));
		}
	}

	.pb-beads {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		padding: 0.15rem 0;
	}

	.pb-bead {
		flex: 1 1 0;
		min-width: 0;
		max-width: 3.5rem;
		aspect-ratio: 1;
		border-radius: 50%;
		display: grid;
		place-items: center;
		padding: 0.3rem;
		background-color: #fffaf0;
		border: 2px solid #c99a5b;
		box-shadow: 0 0.2rem 0 #c99a5b;
	}

	.pb-bead :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
	}

	.pb-next {
		border-style: dashed;
		border-color: #b98e5a;
		background-color: #fffaf0;
		background-image: none;
		box-shadow: none;
	}

	.pb-next.filled {
		border-style: solid;
		border-color: #5fae62;
		background-color: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0 0.75rem rgba(93, 168, 95, 0.65);
		animation: sp-snap 0.45s ease;
	}

	@keyframes sp-snap {
		0% {
			transform: scale(0.7);
		}
		55% {
			transform: scale(1.09);
		}
		100% {
			transform: scale(1);
		}
	}

	.pb-stage.look .pb-next {
		animation: pb-look-pulse 1.8s ease-in-out infinite;
	}

	@keyframes pb-look-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(245, 166, 35, 0);
		}
		50% {
			box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.35);
		}
	}

	.pb-bowl {
		position: relative;
		margin: 0.1rem auto 0;
		width: fit-content;
		max-width: 100%;
		padding: 0.55rem 0.8rem 0.5rem;
		border-radius: 0.9rem 0.9rem 2.1rem 2.1rem;
		background: linear-gradient(180deg, #fffdf7, #f3e0bc);
		border: 2px solid #c99a5b;
		box-shadow:
			inset 0 -0.35rem 0 rgba(160, 110, 60, 0.14),
			0 0.25rem 0 #c99a5b;
	}

	.pb-options {
		gap: 0.65rem;
	}

	.pb-bead-btn {
		display: grid;
		place-items: center;
		width: 4rem;
		height: 4rem;
		padding: 0.4rem;
		border-radius: 50%;
		border: 2px solid #c99a5b;
		background-color: #fffaf0;
		background-image: radial-gradient(circle at 35% 30%, #fffdf7, #f7e7c8);
		box-shadow: 0 0.22rem 0 #c99a5b;
	}

	.pb-bead-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-bead-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	@media (max-width: 640px) {
		.pb-prompt {
			font-size: 1.5rem;
		}

		.pb-help-line {
			font-size: 0.74rem;
			padding: 0.22rem 0.62rem;
		}

		.pb-pips {
			margin-bottom: 0.45rem;
		}

		.pb-pip {
			width: 1.25rem;
			height: 1.25rem;
		}

		.pb-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.sp-stage {
			border-radius: 1.1rem;
		}

		.pb-bead-btn {
			width: 3.7rem;
			height: 3.7rem;
		}

		.pb-q {
			font-size: 1.35rem;
		}

		.pb-room {
			padding: 3.3rem 0.1rem 0.25rem;
		}

		.pb-window {
			width: 4.9rem;
			height: 2.75rem;
		}

		.pb-sun {
			top: 1rem;
			left: 1.1rem;
			width: 1.8rem;
			height: 1.8rem;
		}

		.pb-bunny {
			left: 5.55rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.pb-apron {
			width: 1.55rem;
			height: 1.08rem;
		}

		.pb-shelf {
			right: 0.5rem;
			width: 3.5rem;
		}

		.pb-string {
			margin: 0 0.05rem 0.15rem;
			padding: 0.3rem 0.2rem 0.35rem;
		}

		.pb-beads {
			gap: 0.3rem;
		}

		.pb-bead {
			padding: 0.22rem;
		}

		.pb-bowl {
			padding: 0.45rem 0.6rem 0.45rem;
		}

		.pb-options {
			gap: 0.5rem;
		}

		.pb-win-art {
			width: 10rem;
		}

		.pb-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pb-stage :where(*),
		.pb-stage :where(*)::before,
		.pb-stage :where(*)::after,
		.pb-pip,
		.pb-feedback,
		.pb-help-line,
		.pb-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.sp-burst {
			display: none !important;
		}
		.pb-bead-btn:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
