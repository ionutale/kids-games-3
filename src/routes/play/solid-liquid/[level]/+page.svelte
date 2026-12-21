<script lang="ts">
	/**
	 * Solid or liquid — Kitchen sorting bins.
	 * A sunny kitchen counter sits under a tile wall, window with sun, pot with
	 * rising steam, leaves and Bunny as kitchen helper. The round's picture card
	 * sits between a wooden solid crate and a glass liquid jar. Tap a bin: on a
	 * right tap the card slides toward it with a honey ring, a ✓ stamp, six
	 * sparks and a Bunny hop ("Yes!"), holds 1040 ms with the honey pip waiting
	 * empty, then fills the pip and advances. A wrong tap corals and wobbles
	 * with a 900 ms lock ("Try again!"), misses counted, no fail state. Stage-1
	 * help explains solids and liquids; stage-2 highlights the answer bin in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SOLID_LIQUID_LEVEL,
		SOLID_LIQUID_ROUNDS,
		getSolidLiquidLevel,
		pickRounds,
		type SolidLiquidId,
		type SolidLiquidRound
	} from '#lib/solid-liquid.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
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

	let rounds = $state<SolidLiquidRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: SOLID_LIQUID_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<SolidLiquidId | null>(null);
	let wrongValue = $state<SolidLiquidId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let motionQuery: MediaQueryList | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSolidLiquidLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/solid-liquid', { locale }));
	const nextHref = $derived(localizeHref(`/play/solid-liquid/${levelNumber + 1}`, { locale }));

	function labelFor(value: SolidLiquidId): string {
		return value === 'solid' ? m.solidliq_solid() : m.solidliq_liquid();
	}

	function onMotionChange(event: MediaQueryListEvent): void {
		reduced = event.matches;
	}

	onMount(() => {
		motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = motionQuery.matches;
		motionQuery.addEventListener('change', onMotionChange);
		return () => motionQuery?.removeEventListener('change', onMotionChange);
	});

	// ── Timers ───────────────────────────────────────────────────────────────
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

	function resetMarks(): void {
		feedback = null;
		choice = null;
		wrongValue = null;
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
		pips = Array.from({ length: SOLID_LIQUID_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SOLID_LIQUID_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage)['solid-liquid'].cleared;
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

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(value: SolidLiquidId): void {
		if (!alive || won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			choice = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearRoundTimers();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'solid-liquid', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			choice = value;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearRoundTimers();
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

{#snippet binButton(option: SolidLiquidId, index: number)}
	<button
		type="button"
		class="kb-bin"
		class:good={correct && option === current?.answer}
		class:wrong={wrongActive && option === wrongValue}
		class:glow={stage === 2 && option === current?.answer && !busy}
		data-option={option}
		data-index={index}
		disabled={busy}
		aria-label={labelFor(option)}
		onclick={() => answer(option)}
	>
		<span class="kb-bin-art" aria-hidden="true">
			{#if option === 'solid'}
				<span class="kb-crate"><i></i><i></i><i></i></span>
			{:else}
				<span class="kb-jar"><i></i></span>
			{/if}
		</span>
		<span class="kb-bin-label">{labelFor(option)}</span>
	</button>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.solidliq_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sl-prompt">…</p>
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
	<div class="card sl-card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current}
				<div class="sl-wrap">
					<div class="sl-ask">
						<p class="sl-prompt">{m.solidliq_prompt()}</p>
						<p class="sl-helper">{m.solidliq_kitchen_hint()}</p>
					</div>
					<div class="sl-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="sl-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="sl-stage kb-stage"
							class:good={correct}
							class:wrong={wrongActive}
							class:reduced
							data-phase="answer"
							data-board={roundIndex + 1}
							data-level={levelNumber}
							data-scene={current.scene}
							data-answer={current.answer}
							data-options={current.options.join(',')}
							data-feedback={feedback ?? ''}
							data-choice={choice ?? ''}
							data-misses={misses}
							data-stage={stage}
							data-reduced={reduced ? 'true' : 'false'}
						>
							<div class="kb-room" aria-hidden="true">
								<span class="kb-tile"></span>
								<span class="kb-window">
									<i class="kb-sun"></i>
									<i class="kb-window-bar kb-window-bar-v"></i>
									<i class="kb-window-bar kb-window-bar-h"></i>
								</span>
								<span class="kb-shelf"></span>
								<span class="kb-pot">
									<i class="kb-steam kb-steam-1"></i>
									<i class="kb-steam kb-steam-2"></i>
								</span>
								<i class="kb-leaf kb-leaf-1"></i>
								<i class="kb-leaf kb-leaf-2"></i>
							</div>
							<div class="kb-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="kb-top" aria-hidden="true"></div>
							<div class="kb-counter">
								{@render binButton(current.options[0], 0)}
								<div
									class="kb-cue"
									class:good={correct}
									class:wrong={wrongActive}
									class:to-left={correct && choice === current.options[0]}
									class:to-right={correct && choice === current.options[1]}
									aria-hidden="true"
								>
									<span class="kb-cue-art">
										<BatchSceneArt game="solid-liquid" scene={current.scene} />
									</span>
									{#if correct}
										{#if !reduced}
											<span class="kb-burst">
												{#each SPARKS as spark, index (index)}
													<i
														class="kb-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
										<span class="kb-stamp good">✓</span>
									{/if}
								</div>
								{@render binButton(current.options[1], 1)}
							</div>
						</div>
					{/key}

					<p
						class="feedback sl-feedback"
						class:good={correct}
						class:retry={wrongActive}
						data-feedback={feedback ?? ''}
						aria-live="polite"
					>
						{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1}
						<div class="hint-box sl-hint">
							{#if stage === 1}
								{m.solidliq_kitchen_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sl-prompt">…</p>
			{/if}
		{:else}
			{#if !reduced}
				<Confetti />
			{/if}
			<div class="win sl-win" data-phase="done">
				<div class="sl-win-art" aria-hidden="true">
					<span class="sl-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="sl-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sl-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SOLID_LIQUID_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SOLID_LIQUID_LEVEL}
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
	.sl-card {
		padding: 1.05rem 1.15rem 0.9rem;
	}

	.sl-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sl-ask {
		margin: 0.55rem auto 0.35rem;
		max-width: 34rem;
		text-align: center;
	}

	.sl-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sl-ask .sl-prompt {
		margin: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		max-width: 100%;
		padding: 0.36rem 1.15rem 0.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff7e8, #ffefd2);
		border: 2px solid #f4d7a6;
		box-shadow: 0 0.18rem 0 #e8c48a;
		font-size: 1.5rem;
	}

	.sl-helper {
		margin: 0.45rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
	}

	.sl-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		margin: 0.5rem 0 0.4rem;
	}

	.sl-pip {
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #dcc39b;
		background: rgb(234, 217, 189);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sl-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.1);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.sl-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.4rem;
	}

	.sl-feedback.good {
		color: rgb(63, 143, 66);
	}

	.sl-feedback.retry {
		color: rgb(228, 87, 79);
	}

	.sl-hint {
		margin-top: 0.85rem;
	}

	/* ── Kitchen sorting bins stage ────────────────────────────────────────── */
	.sl-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 0.2rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		min-height: 21.5rem;
		background: linear-gradient(180deg, #ffe9c8 0%, #fff5e2 34%, #f7dcb2 58%, #ecc287 100%);
		padding: 0.55rem 0.6rem 0.85rem;
	}

	.kb-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.kb-tile {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 52%;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.5) 0 2px, transparent 2px 2.4rem),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.5) 0 2px, transparent 2px 1.8rem),
			linear-gradient(180deg, #fdf0d8, #f4dfbd);
		opacity: 0.75;
	}

	.kb-window {
		position: absolute;
		top: 0.75rem;
		left: 36%;
		width: 5.2rem;
		height: 4.1rem;
		border-radius: 0.7rem;
		border: 0.28rem solid #fffdf7;
		background: linear-gradient(180deg, #8fd0f5, #d9f0ff 70%, #c9ebc0 70%, #b9e2ad);
		box-shadow:
			0 0.2rem 0.5rem rgba(120, 80, 30, 0.18),
			inset 0 0 0 1px rgba(120, 90, 50, 0.08);
		overflow: hidden;
	}

	.kb-sun {
		position: absolute;
		top: 0.35rem;
		right: 0.45rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.7);
		animation: kb-sun-pulse 3.6s ease-in-out infinite;
	}

	.kb-window-bar {
		position: absolute;
		background: #fffdf7;
		opacity: 0.9;
	}

	.kb-window-bar-v {
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.kb-window-bar-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.22rem;
		transform: translateY(-50%);
	}

	.kb-shelf {
		position: absolute;
		top: 4.35rem;
		right: 0.85rem;
		width: 5.4rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.4rem rgba(80, 45, 15, 0.2);
	}

	.kb-pot {
		position: absolute;
		top: 2.75rem;
		right: 2rem;
		width: 2.7rem;
		height: 1.65rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #f08a6c, #d95f45);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 220, 200, 0.45),
			0 0.15rem 0.25rem rgba(80, 40, 20, 0.22);
	}

	.kb-pot::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.16rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #b94a35;
	}

	.kb-steam {
		position: absolute;
		top: -1.35rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		opacity: 0;
	}

	.kb-steam-1 {
		left: 0.65rem;
		animation: kb-steam-rise 2.2s ease-in-out infinite;
	}

	.kb-steam-2 {
		left: 1.45rem;
		animation: kb-steam-rise 2.2s ease-in-out -0.9s infinite;
	}

	.kb-leaf {
		position: absolute;
		top: 0.25rem;
		width: 1.05rem;
		height: 0.55rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: kb-leaf-sway 3.2s ease-in-out infinite;
	}

	.kb-leaf-1 {
		right: 1.5rem;
	}

	.kb-leaf-2 {
		top: 1.05rem;
		right: 0.9rem;
		background: #6bb86c;
		animation-delay: -1.1s;
	}

	.kb-bunny {
		position: absolute;
		top: 0.95rem;
		left: 1.15rem;
		z-index: 2;
		width: 4.2rem;
		height: 4.2rem;
	}

	.kb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kb-bunny.hop {
		animation: kb-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.kb-top {
		height: 5.3rem;
		flex: none;
	}

	.kb-counter {
		position: relative;
		z-index: 3;
		margin-top: auto;
		display: grid;
		grid-template-columns: minmax(4.6rem, 1fr) minmax(0, 1.3fr) minmax(4.6rem, 1fr);
		gap: clamp(0.3rem, 1.5vw, 0.7rem);
		align-items: center;
		padding: 0.55rem 0.5rem 0.6rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #f8e2bf, #eec78e 55%, #d9a566);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 248, 232, 0.7),
			0 0.38rem 0 #b98448,
			0 0.6rem 0.8rem rgba(120, 70, 25, 0.22);
	}

	.kb-bin {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.3rem;
		min-width: 0;
		min-height: 8.3rem;
		padding: 0.45rem 0.25rem;
		border-radius: 1.05rem;
		border: 2px solid #e6c99c;
		background: linear-gradient(180deg, #fffdf7, #fff4de);
		box-shadow: 0 0.26rem 0.45rem rgba(110, 70, 30, 0.16);
		cursor: pointer;
		color: inherit;
		font: inherit;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
	}

	.kb-bin:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.kb-bin:disabled {
		cursor: default;
	}

	.kb-bin-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 3.7rem;
	}

	.kb-crate {
		position: relative;
		display: block;
		width: 3.1rem;
		height: 2.6rem;
		margin-top: 0.45rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.46rem, #a86d34 0.46rem 0.58rem);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.45),
			0 0.2rem 0.3rem rgba(80, 45, 15, 0.22);
	}

	.kb-crate i {
		position: absolute;
		top: -0.42rem;
		width: 0.66rem;
		height: 0.62rem;
		border-radius: 0.14rem;
		background: linear-gradient(135deg, #f3e4c8, #c9ad7e);
		border: 1px solid #a98b5c;
	}

	.kb-crate i:nth-child(1) {
		left: 0.28rem;
	}

	.kb-crate i:nth-child(2) {
		left: 1.2rem;
		top: -0.62rem;
	}

	.kb-crate i:nth-child(3) {
		right: 0.28rem;
	}

	.kb-jar {
		position: relative;
		display: block;
		width: 2.6rem;
		height: 2.95rem;
		margin-top: 0.3rem;
		border-radius: 0.5rem 0.5rem 0.85rem 0.85rem;
		border: 2px solid #9cc8dd;
		background: linear-gradient(
			180deg,
			rgba(224, 243, 252, 0.85) 0 34%,
			rgba(126, 190, 224, 0.8) 34% 100%
		);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.7),
			0 0.2rem 0.3rem rgba(60, 110, 140, 0.18);
	}

	.kb-jar::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.34rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
	}

	.kb-jar i {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0.55rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.75);
	}

	.kb-bin-label {
		display: inline-block;
		max-width: 100%;
		padding: 0.18rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #ecd6b2;
		font-size: clamp(0.92rem, 2.3vw, 1.12rem);
		font-weight: 800;
		line-height: 1.2;
		color: #7a4a12;
		white-space: nowrap;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.kb-bin.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0.55rem rgba(140, 90, 20, 0.2);
		animation: kb-hint-pulse 1.2s ease-in-out infinite;
	}

	.kb-bin.glow .kb-bin-label {
		border-color: #f5a623;
		background: #fff3d6;
	}

	.kb-bin.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9e6, #ffefc4);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.3rem 0.55rem rgba(140, 90, 20, 0.2);
	}

	.kb-bin.good .kb-bin-label {
		border-color: #f5a623;
		background: #f5a623;
		color: #ffffff;
	}

	.kb-bin.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff4f2, #ffe4e0);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
		animation: kb-wobble 420ms ease-in-out 1;
	}

	.kb-bin.wrong .kb-bin-label {
		border-color: #e4574f;
		background: #e4574f;
		color: #ffffff;
	}

	.kb-cue {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		max-width: 11rem;
		aspect-ratio: 1;
		margin: 0 auto;
		padding: 0.45rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dcbb;
		background: #fffdf7;
		box-shadow: 0 0.28rem 0.55rem rgba(110, 70, 30, 0.18);
		transition:
			transform 260ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.kb-cue-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kb-cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.kb-cue.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.4rem 0.75rem rgba(140, 90, 20, 0.22);
	}

	.kb-cue.good .kb-cue-art {
		animation: kb-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.kb-cue.good.to-left {
		transform: translateX(-1.05rem) rotate(-4deg);
	}

	.kb-cue.good.to-right {
		transform: translateX(1.05rem) rotate(4deg);
	}

	.kb-cue.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24);
	}

	.kb-cue.wrong .kb-cue-art {
		animation: kb-wobble 420ms ease-in-out 1;
	}

	.kb-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.kb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: kb-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.kb-spark:nth-child(2n) {
		background: #ffd166;
	}

	.kb-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.kb-stamp {
		position: absolute;
		top: -0.55rem;
		right: -0.55rem;
		z-index: 7;
		width: 1.9rem;
		height: 1.9rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.16rem 0 #c98214,
			0 0.3rem 0.5rem rgba(90, 50, 10, 0.25),
			0 0 0 2px #fff;
	}

	.kb-stamp.good {
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
	}

	@keyframes kb-sun-pulse {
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

	@keyframes kb-steam-rise {
		0% {
			transform: translateY(0.5rem) scaleX(1);
			opacity: 0;
		}
		35% {
			opacity: 0.85;
		}
		100% {
			transform: translateY(-1.5rem) scaleX(1.3);
			opacity: 0;
		}
	}

	@keyframes kb-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes kb-bunny-hop {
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

	@keyframes kb-cue-hop {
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
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes kb-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes kb-spark-fly {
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

	@keyframes kb-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.22rem #f5a623,
				0 0 0 0.42rem rgba(245, 166, 35, 0.32),
				0 0.3rem 0.55rem rgba(140, 90, 20, 0.2);
		}
		50% {
			box-shadow:
				0 0 0 0.22rem #f5a623,
				0 0 0 0.55rem rgba(245, 166, 35, 0.45),
				0 0.3rem 0.65rem rgba(140, 90, 20, 0.24);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.sl-win-art {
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

	.sl-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
	}

	.sl-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.sl-ask .sl-prompt {
			font-size: 1.32rem;
		}

		.sl-helper {
			font-size: 0.82rem;
			padding: 0.3rem 0.6rem;
		}

		.sl-pips {
			margin: 0.4rem 0 0.35rem;
		}

		.sl-pip {
			width: 1.05rem;
			height: 1.05rem;
		}

		.sl-feedback {
			font-size: 1.2rem;
			min-height: 1.8rem;
		}

		.sl-stage {
			border-radius: 1.15rem;
			min-height: 19.5rem;
			padding: 0.5rem 0.45rem 0.8rem;
		}

		.kb-bunny {
			top: 0.85rem;
			left: 0.6rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.kb-window {
			top: 0.7rem;
			left: 33%;
			width: 4.3rem;
			height: 3.4rem;
		}

		.kb-sun {
			width: 1.2rem;
			height: 1.2rem;
		}

		.kb-shelf {
			top: 3.75rem;
			right: 0.6rem;
			width: 4.4rem;
		}

		.kb-pot {
			top: 2.3rem;
			right: 1.25rem;
			width: 2.2rem;
			height: 1.4rem;
		}

		.kb-top {
			height: 4.5rem;
		}

		.kb-counter {
			grid-template-columns: minmax(4.2rem, 1fr) minmax(0, 1.25fr) minmax(4.2rem, 1fr);
			gap: 0.3rem;
			padding: 0.4rem 0.3rem 0.45rem;
		}

		.kb-bin {
			min-height: 7.4rem;
			padding: 0.35rem 0.15rem;
			border-radius: 0.85rem;
		}

		.kb-bin-art {
			height: 3.1rem;
		}

		.kb-crate {
			width: 2.6rem;
			height: 2.2rem;
		}

		.kb-jar {
			width: 2.1rem;
			height: 2.5rem;
		}

		.kb-bin-label {
			font-size: 0.85rem;
			padding: 0.15rem 0.4rem;
		}

		.kb-cue {
			max-width: 8.4rem;
			padding: 0.3rem;
			border-radius: 0.95rem;
		}

		.kb-stamp {
			top: -0.45rem;
			right: -0.45rem;
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.86rem;
		}

		.sl-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.sl-wrap *,
		.sl-wrap *::before,
		.sl-wrap *::after,
		.sl-win-art,
		.sl-win-stars span,
		.sl-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.sl-wrap :global(.idle-bob),
		.sl-wrap :global(.idle-sway),
		.sl-wrap :global(.batch-scene-art),
		.sl-wrap :global(.batch-scene-art *) {
			animation: none !important;
			transition: none !important;
		}

		.kb-burst,
		.kb-spark {
			display: none !important;
		}

		.kb-bunny.hop {
			transform: none !important;
		}

		.kb-steam {
			opacity: 0.45;
		}
	}
</style>
