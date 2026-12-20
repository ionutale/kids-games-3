<script lang="ts">
	/**
	 * Shadow match — Shadow puppet theater.
	 * A cozy little puppet stage with red curtains, bunting, glowing footlights and
	 * the shared bunny puppeteer frames a pale honey screen holding the dark
	 * silhouette of the answer picture. Colored picture option cards sit along the
	 * stage front. Tap the matching picture: the screen reveals its color with a
	 * green glow, the curtains wiggle, six sparks fly and the bunny hops, Yes!
	 * shows and the honey pip waits during the 1040 ms hold before filling and
	 * advancing (or winning). A wrong picture wobbles coral with Try again! and
	 * locks the cards for 900 ms (no fail state, misses counted). Hints appear
	 * after 20 s idle or with ? Help: stage 1 describes the screen, stage 2 rings
	 * the right picture. Reduced motion keeps holds and results, drops ambient
	 * motion, sparks and the confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import {
		MAX_SHADOW_LEVEL,
		SHADOW_ROUNDS,
		getShadowLevel,
		pickRounds,
		type ShadowKind,
		type ShadowRound
	} from '#lib/shadow-match.js';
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
	const FLAGS = Array.from({ length: 9 }, (_, i) => i);
	const FOOTLIGHTS = Array.from({ length: 5 }, (_, i) => i);

	let rounds = $state<ShadowRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<string | null>(null);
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
	const config = $derived(getShadowLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const look = $derived(stage === 1 && !won && current !== null && feedback === null);
	const hintOption = $derived(
		stage === 2 && !won && current !== null && feedback === null ? current.answer : null
	);
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback !== 'correct');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/shadow-match', { locale }));
	const nextHref = $derived(localizeHref(`/play/shadow-match/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(kind: ShadowKind, key: string): string {
		if (kind === 'fruit') return key;
		if (kind === 'shape') return words(`shape_${key}`);
		return words(`emotion_${key}`);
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
		pips = Array.from({ length: SHADOW_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		pickedValue = null;
		wrongValue = null;
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SHADOW_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		pickedValue = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['shadow-match'].cleared, levelNumber);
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

	function answer(value: string): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		clearWrongTimer();
		clearHoldTimer();
		if (value === current.answer) {
			feedback = 'correct';
			pickedValue = value;
			wrongValue = null;
			playSfx('correct');
			const roundAt = roundIndex;
			const lastRound = roundAt + 1 >= SHADOW_ROUNDS;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				pickedValue = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'shadow-match', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			feedback = 'wrong';
			pickedValue = value;
			wrongValue = value;
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				pickedValue = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet picture(kind: ShadowKind, key: string, color: ShadowRound['color'], happy = false, i = 0)}
	{#if kind === 'fruit'}
		<FruitArt fruit={key as FruitId} {happy} {i} />
	{:else if kind === 'shape'}
		<ShapeArt shape={key as ShapeId} {color} {happy} {i} />
	{:else}
		<BunnyFace emotion={key as EmotionId} {i} />
	{/if}
{/snippet}

{#snippet sparks()}
	<span class="sh-burst sp-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sh-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.shadow_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sh-prompt">…</p>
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
	<div class="card" class:reduced>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<p class="sh-prompt">{m.shadow_prompt()}</p>
			<p class="sh-help-line">{m.shadow_puppet_hint()}</p>
			<div class="sh-pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="sh-pip" class:full={done}></span>
				{/each}
			</div>
		{/if}

		{#if won && !reduced}
			<Confetti />
		{/if}

		<div
			class="sh-stage sp-stage"
			class:good={correct}
			class:wrong={wrongActive}
			data-phase={won ? 'done' : 'answer'}
			data-board={roundIndex + 1}
			data-kind={current?.kind ?? ''}
			data-answer={current?.answer ?? ''}
			data-feedback={feedback ?? ''}
			data-level={levelNumber}
			data-stage={stage}
			data-misses={misses}
			data-reduced={reduced ? 'true' : 'false'}
		>
			{#if won}
				<div class="win sp-win">
					<div class="sh-win-art" aria-hidden="true">
						<span class="sh-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="sh-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="sh-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_SHADOW_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_SHADOW_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>
							{m.replay()}
						</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			{:else if current}
				{#key roundIndex}
					<div class="sp-theater" class:good={correct} class:wrong={wrongActive}>
						<div class="sp-opening">
							<div class="sp-bunting" aria-hidden="true">
								{#each FLAGS as flag (flag)}
									<i></i>
								{/each}
							</div>
							<span class="sp-valance" aria-hidden="true"></span>
							<span class="sp-curtain sp-left" aria-hidden="true"></span>
							<span class="sp-curtain sp-right" aria-hidden="true"></span>
							<div class="sp-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sp-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
								<span class="sp-hat"></span>
							</div>
							<div class="sp-screen" class:good={correct} class:look>
								<span
									class="sp-silhouette sh-silhouette"
									class:reveal={correct}
									data-silhouette
									aria-hidden="true"
								>
									{@render picture(current.kind, current.answer, current.color, false, 0)}
								</span>
								{#if correct && !reduced}
									{@render sparks()}
								{/if}
							</div>
							<div class="sp-footlights" aria-hidden="true">
								{#each FOOTLIGHTS as lamp (lamp)}
									<i></i>
								{/each}
							</div>
						</div>
						<div class="sp-apron">
							<div class="sp-options sh-options" role="group" aria-label={m.shadow_prompt()}>
								{#each current.options as option, oi (option)}
									<button
										class="sh-option sp-option"
										class:good={correct && pickedValue === option}
										class:wrong={wrongActive && wrongValue === option}
										class:hint={hintOption === option}
										type="button"
										data-option={option}
										disabled={feedback !== null}
										aria-label={labelFor(current.kind, option)}
										onclick={() => answer(option)}
									>
										<span class="sh-option-art">
											{@render picture(
												current.kind,
												option,
												current.color,
												correct && pickedValue === option,
												oi
											)}
										</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/key}
			{:else}
				<p class="sh-prompt">…</p>
			{/if}
		</div>

		{#if !won}
			<p
				class="feedback sh-feedback"
				class:good={correct}
				class:retry={wrongActive}
				aria-live="polite"
			>
				{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
			</p>
			{#if hintsVisible}
				<div class="hint-box sh-hint">
					{#if stage === 1}
						{m.shadow_puppet_help()}
					{:else}
						{m.shapes_hint_this()}
					{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.sh-stage {
		position: relative;
		margin-top: 0.55rem;
	}

	.sh-stage[data-phase='done'] {
		margin-top: 0.2rem;
	}

	.sh-prompt {
		margin: 0.4rem auto 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sh-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 34rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
	}

	.sh-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		margin: 0.5rem 0 0.6rem;
	}

	.sh-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sh-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.22);
		transform: scale(1.08);
	}

	.sh-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sh-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sh-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fff9e8;
		border: 2px dashed #d9b478;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sh-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sh-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sh-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.sh-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sh-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	/* ── Shared silhouette, option cards, sparks ──────────────────────────── */
	.sh-silhouette {
		display: grid;
		place-items: center;
		transition: filter 240ms ease;
	}

	.sh-silhouette :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: brightness(0) opacity(0.78) drop-shadow(0 0.22rem 0.26rem rgba(50, 28, 10, 0.3));
		transition: filter 240ms ease;
		animation: none !important;
	}

	.sh-silhouette.reveal :global(svg) {
		filter: none;
	}

	.sh-options {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.85rem;
		flex-wrap: wrap;
	}

	.sh-option {
		position: relative;
		display: grid;
		place-items: center;
		font: inherit;
		color: inherit;
		background: #fffaf0;
		border: 0.22rem solid #efd9b6;
		border-radius: 1.15rem;
		min-width: 5.4rem;
		min-height: 5.4rem;
		padding: 0.35rem;
		cursor: pointer;
		box-shadow:
			0 0.3rem 0 #e2c69b,
			0 0.45rem 0.8rem rgba(90, 55, 20, 0.16);
		transition:
			transform 140ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sh-option:hover:not(:disabled) {
		transform: translateY(-3px);
	}

	.sh-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sh-option:disabled {
		cursor: default;
	}

	.sh-option.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #e2c69b;
		animation: sp-hint 1.1s ease-in-out infinite;
	}

	.sh-option.good {
		border-color: #3f8f42;
		background: #e9f7e2;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem #6fbf73,
			0 0.45rem 0.9rem rgba(63, 143, 66, 0.3);
		transform: translateY(-0.25rem) scale(1.04);
	}

	.sh-option.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow:
			0 0 0 0.26rem #f4a3a3,
			0 0.3rem 0 #c6453f;
		animation: sh-wobble 0.45s ease;
	}

	.sh-option-art {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		pointer-events: none;
	}

	.sh-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sh-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sh-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.16rem;
		background: #f5a623;
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.7);
		transform: translate(-50%, -50%) rotate(var(--rot, 0deg));
		animation: sh-spark 0.85s ease-out var(--delay, 0ms) both;
	}

	.sh-spark:nth-child(3n) {
		background: #f4a3a3;
	}

	.sh-spark:nth-child(3n + 1) {
		background: #ffd35c;
	}

	.sh-spark:nth-child(4n) {
		border-radius: 50%;
		background: #5da85f;
	}

	@keyframes sh-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(var(--rot, 0deg));
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx, 0rem)), calc(-50% + var(--dy, 0rem))) scale(1.1)
				rotate(calc(var(--rot, 0deg) + 90deg));
		}
	}

	@keyframes sh-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-3deg);
		}
		45% {
			transform: rotate(3deg);
		}
		70% {
			transform: rotate(-2deg);
		}
	}

	@keyframes sh-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.9rem) rotate(-6deg);
		}
		65% {
			transform: translateY(-0.25rem) rotate(4deg);
		}
	}

	@keyframes sh-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-6deg);
		}
		75% {
			transform: translateX(0.3rem) rotate(6deg);
		}
	}

	/* ── Shadow puppet theater ────────────────────────────────────────────── */
	.sp-theater {
		position: relative;
		display: flex;
		flex-direction: column;
		border-radius: 1.4rem 1.4rem 1.1rem 1.1rem;
		background: radial-gradient(circle at 50% 36%, #62385a 0%, #42243f 55%, #2b1731 100%);
		border: 0.42rem solid #8a5a3b;
		box-shadow:
			inset 0 0 0 0.22rem #a8703f,
			inset 0 0.6rem 1.4rem rgba(0, 0, 0, 0.35),
			0 0.55rem 1.1rem rgba(70, 40, 15, 0.22);
		overflow: hidden;
	}

	.sp-opening {
		position: relative;
		min-height: 15.6rem;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 2.5rem 3.4rem 1.6rem;
	}

	.sp-valance {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.55rem;
		z-index: 4;
		background:
			radial-gradient(circle at 0.6rem 1.15rem, transparent 0.42rem, #b32430 0.46rem) 0 0 / 1.2rem
				100%,
			linear-gradient(180deg, #d43a45, #a8232e);
		filter: drop-shadow(0 0.18rem 0.22rem rgba(0, 0, 0, 0.35));
	}

	.sp-bunting {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 1.35rem;
		height: 1.1rem;
		z-index: 3;
		display: flex;
		justify-content: space-around;
		pointer-events: none;
	}

	.sp-bunting i {
		width: 0.82rem;
		height: 1.02rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: top center;
		animation: sp-flag 3.2s ease-in-out infinite;
	}

	.sp-bunting i:nth-child(5n + 2) {
		background: #5aa9e6;
		animation-delay: 0.25s;
	}

	.sp-bunting i:nth-child(5n + 3) {
		background: #6fbf73;
		animation-delay: 0.5s;
	}

	.sp-bunting i:nth-child(5n + 4) {
		background: #f4a3a3;
		animation-delay: 0.75s;
	}

	.sp-bunting i:nth-child(5n) {
		background: #b79bea;
		animation-delay: 1s;
	}

	.sp-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 3.3rem;
		z-index: 3;
		background: repeating-linear-gradient(
			90deg,
			#c8343f 0 0.5rem,
			#a8232e 0.5rem 0.95rem,
			#d84a52 0.95rem 1.25rem
		);
		box-shadow: 0 0 0.5rem rgba(0, 0, 0, 0.28);
		pointer-events: none;
	}

	.sp-curtain.sp-left {
		left: 0;
		border-radius: 0 0 1.5rem 0;
		transform-origin: top left;
		animation: sp-sway 4.4s ease-in-out infinite;
	}

	.sp-curtain.sp-right {
		right: 0;
		border-radius: 0 0 0 1.5rem;
		transform-origin: top right;
		animation: sp-sway 4.4s ease-in-out infinite reverse;
	}

	.sp-theater.good .sp-curtain.sp-left {
		animation: sp-wiggle-l 0.5s ease-in-out 2;
	}

	.sp-theater.good .sp-curtain.sp-right {
		animation: sp-wiggle-r 0.5s ease-in-out 2;
	}

	.sp-bunny {
		position: absolute;
		right: 3.1rem;
		top: 2.45rem;
		z-index: 5;
		width: 4.2rem;
		height: 4.2rem;
		pointer-events: none;
	}

	.sp-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background: #fff7e8;
		border: 0.2rem solid #f5a623;
		box-shadow: 0 0.25rem 0.5rem rgba(30, 12, 30, 0.35);
		overflow: hidden;
	}

	.sp-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.18rem;
	}

	.sp-hat {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 2rem;
		height: 1.15rem;
		transform: translateX(-50%) rotate(-8deg);
		background: linear-gradient(135deg, #f5a623, #e4574f);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.1rem 0.12rem rgba(0, 0, 0, 0.3));
	}

	.sp-bunny.hop {
		animation: sh-hop 0.5s ease 2;
	}

	.sp-bunny.oops {
		animation: sh-shake 0.45s ease;
	}

	.sp-screen {
		position: relative;
		width: 11.8rem;
		height: 11.8rem;
		border-radius: 1.2rem;
		background: radial-gradient(circle at 50% 42%, #fff4d4 0%, #f9e4b6 62%, #efd097 100%);
		border: 0.34rem solid #e7c27c;
		box-shadow:
			0 0 0 0.28rem #8a5a3b,
			0 0 2.2rem rgba(255, 224, 150, 0.45),
			inset 0 0 1.4rem rgba(190, 140, 70, 0.35);
		display: grid;
		place-items: center;
		transition:
			box-shadow 220ms ease,
			border-color 220ms ease,
			background 220ms ease;
	}

	.sp-screen.look {
		animation: sp-look 1.3s ease-in-out infinite;
	}

	.sp-screen.good {
		border-color: #3f8f42;
		background: radial-gradient(circle at 50% 42%, #fffbe8 0%, #eff7da 62%, #dcefc6 100%);
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.46rem #6fbf73,
			0 0 2.6rem rgba(255, 226, 140, 0.85),
			inset 0 0 1.2rem rgba(120, 170, 90, 0.22);
	}

	.sp-silhouette {
		width: 8.7rem;
		height: 8.7rem;
	}

	.sp-footlights {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.45rem;
		display: flex;
		justify-content: center;
		gap: 1.5rem;
		z-index: 4;
	}

	.sp-footlights i {
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #f5a623);
		box-shadow:
			0 0 0.55rem rgba(245, 166, 35, 0.9),
			0 0 1.1rem rgba(245, 166, 35, 0.5);
		animation: sp-glow 2.6s ease-in-out infinite;
	}

	.sp-footlights i:nth-child(2n) {
		animation-delay: 0.5s;
	}

	.sp-footlights i:nth-child(3n) {
		animation-delay: 1.1s;
	}

	.sp-theater.good .sp-footlights i {
		box-shadow:
			0 0 0.8rem rgba(255, 240, 180, 1),
			0 0 1.7rem rgba(245, 166, 35, 0.85);
		animation: sp-glow 0.5s ease-in-out 2;
	}

	.sp-apron {
		position: relative;
		z-index: 5;
		padding: 0.85rem 1rem 0.95rem;
		background: linear-gradient(180deg, #d39a62, #b37644 55%, #9a6238);
		border-top: 0.22rem solid #efc796;
		box-shadow: 0 -0.3rem 0.8rem rgba(0, 0, 0, 0.25);
	}

	@keyframes sp-sway {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		50% {
			transform: scaleX(1.06) skewY(1.2deg);
		}
	}

	@keyframes sp-wiggle-l {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		33% {
			transform: scaleX(1.14) skewY(3.5deg);
		}
		66% {
			transform: scaleX(1.05) skewY(-2deg);
		}
	}

	@keyframes sp-wiggle-r {
		0%,
		100% {
			transform: scaleX(1) skewY(0deg);
		}
		33% {
			transform: scaleX(1.14) skewY(-3.5deg);
		}
		66% {
			transform: scaleX(1.05) skewY(2deg);
		}
	}

	@keyframes sp-flag {
		0%,
		100% {
			transform: rotate(-4deg) translateY(0);
		}
		50% {
			transform: rotate(4deg) translateY(2px);
		}
	}

	@keyframes sp-glow {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes sp-look {
		0%,
		100% {
			box-shadow:
				0 0 0 0.28rem #8a5a3b,
				0 0 0 0.42rem rgba(245, 166, 35, 0.45),
				0 0 2.2rem rgba(255, 224, 150, 0.45),
				inset 0 0 1.4rem rgba(190, 140, 70, 0.35);
		}
		50% {
			box-shadow:
				0 0 0 0.28rem #8a5a3b,
				0 0 0 0.5rem #f5a623,
				0 0 2.6rem rgba(255, 224, 150, 0.8),
				inset 0 0 1.4rem rgba(190, 140, 70, 0.35);
		}
	}

	@keyframes sp-hint {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.reduced .sp-curtain,
	.reduced .sp-bunting i,
	.reduced .sp-footlights i,
	.reduced .sp-bunny,
	.reduced .sp-screen.look,
	.reduced .sh-option.wrong,
	.reduced .sh-option.hint,
	.reduced .sh-spark {
		animation: none !important;
	}

	.reduced .sp-bunny-art :global(svg) {
		animation: none !important;
	}

	.reduced .sh-option,
	.reduced .sh-silhouette,
	.reduced .sh-silhouette :global(svg),
	.reduced .sp-screen,
	.reduced .sh-pip {
		transition-duration: 0s !important;
	}

	.reduced .sh-burst {
		display: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.sp-curtain,
		.sp-bunting i,
		.sp-footlights i,
		.sp-bunny,
		.sp-screen.look,
		.sh-option.wrong,
		.sh-option.hint,
		.sh-spark {
			animation: none !important;
		}

		.sp-bunny-art :global(svg) {
			animation: none !important;
		}
	}

	@media (max-width: 640px) {
		.sh-prompt {
			font-size: 1.55rem;
		}

		.sh-help-line {
			font-size: 0.82rem;
		}

		.sh-feedback {
			font-size: 1.25rem;
		}

		.sp-theater {
			border-width: 0.3rem;
		}

		.sp-opening {
			min-height: 12.6rem;
			padding: 2.15rem 2.5rem 1.5rem;
		}

		.sp-curtain {
			width: 2.2rem;
		}

		.sp-screen {
			width: 9.2rem;
			height: 9.2rem;
		}

		.sp-silhouette {
			width: 6.8rem;
			height: 6.8rem;
		}

		.sp-bunny {
			right: 1.9rem;
			top: 2.2rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.sp-footlights {
			gap: 1.05rem;
			bottom: 0.32rem;
		}

		.sp-footlights i {
			width: 0.62rem;
			height: 0.62rem;
		}

		.sp-apron {
			padding: 0.7rem 0.6rem 0.8rem;
		}

		.sh-options {
			gap: 0.55rem;
		}

		.sh-option {
			min-width: 4.4rem;
			min-height: 4.4rem;
			padding: 0.25rem;
			border-radius: 0.95rem;
		}

		.sh-option-art {
			width: 3.55rem;
			height: 3.55rem;
		}

		.sh-option.good {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.38rem #6fbf73,
				0 0.35rem 0.7rem rgba(63, 143, 66, 0.3);
		}

		.sh-option.wrong {
			box-shadow:
				0 0 0 0.2rem #f4a3a3,
				0 0.25rem 0 #c6453f;
		}

		.sh-option.hint {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.38rem rgba(245, 166, 35, 0.3),
				0 0.25rem 0 #e2c69b;
		}
	}
</style>
