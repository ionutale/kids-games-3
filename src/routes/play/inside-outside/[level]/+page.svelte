<script lang="ts">
	/**
	 * Inside or outside — Sunny cottage doorstep.
	 * A sunny honey-stucco cottage sits on the doorstep: the round's place
	 * picture shows in the round attic window, and the child taps the coral
	 * inside front door or the mint outside garden gate. On a right tap the
	 * chosen door or gate swings open on a honey glow with 6 sparks and a Bunny
	 * hop ("Yes!"), holds 1040 ms, fills the honey pip and advances. A wrong tap
	 * wobbles coral with a 900 ms lock ("Try again!"), misses counted, no fail
	 * state. Stage-1 help explains inside vs outside, stage-2 highlights the
	 * answer door with honey ("This one!").
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_INSIDE_OUTSIDE_LEVEL,
		INSIDE_OUTSIDE_ROUNDS,
		getInsideOutsideLevel,
		pickRounds,
		type InsideOutsideId,
		type InsideOutsideRound
	} from '#lib/inside-outside.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import InsideOutsideArt from '#lib/components/InsideOutsideArt.svelte';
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

	let rounds = $state<InsideOutsideRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: INSIDE_OUTSIDE_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<InsideOutsideId | null>(null);
	let wrongValue = $state<InsideOutsideId | null>(null);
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
	const config = $derived(getInsideOutsideLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/inside-outside', { locale }));
	const nextHref = $derived(localizeHref(`/play/inside-outside/${levelNumber + 1}`, { locale }));

	function labelFor(value: InsideOutsideId): string {
		return value === 'inside' ? m.inout_inside() : m.inout_outside();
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
		pips = Array.from({ length: INSIDE_OUTSIDE_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: INSIDE_OUTSIDE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage)['inside-outside'].cleared;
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

	function answer(value: InsideOutsideId): void {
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
					clearLevel(progress, 'inside-outside', levelNumber);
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

{#snippet sideIcon(side: InsideOutsideId)}
	<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
		{#if side === 'inside'}
			<path
				d="M3 11.5 12 4l9 7.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M5.5 10.5V20h13v-9.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<rect x="10" y="13.5" width="4" height="6.5" rx="1" fill="currentColor" />
		{:else}
			<circle cx="12" cy="12" r="4.2" fill="currentColor" />
			<g stroke="currentColor" stroke-width="2" stroke-linecap="round">
				<path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6" />
				<path d="M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
			</g>
		{/if}
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.inout_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="io-prompt">…</p>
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
	<div class="card io-card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current}
				<div class="io-wrap">
					<div class="io-ask">
						<p class="io-prompt">{m.inout_prompt()}</p>
						<p class="io-helper">{m.inout_door_hint()}</p>
					</div>
					<div class="pips io-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip io-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="io-stage hm-stage hm-day"
							class:reduced
							data-phase="answer"
							data-board={roundIndex + 1}
							data-level={levelNumber}
							data-scene={current.scene}
							data-answer={current.answer}
							data-options={current.options.join(',')}
							data-feedback={feedback ?? ''}
							data-misses={misses}
							data-stage={stage}
							data-reduced={reduced ? 'true' : 'false'}
						>
							<div class="hm-sky hm-sky-day" aria-hidden="true">
								<span class="hm-sun"></span>
								<span class="hm-cloud hm-cloud-1"></span>
								<span class="hm-cloud hm-cloud-2"></span>
								<span class="hm-cloud hm-cloud-3"></span>
								<span class="hm-bird hm-bird-1"></span>
								<span class="hm-bird hm-bird-2"></span>
								<span class="hm-hill hm-hill-1"></span>
								<span class="hm-hill hm-hill-2"></span>
								<span class="hm-lawn"></span>
								<span class="hm-tree hm-tree-1"></span>
								<span class="hm-tree hm-tree-2"></span>
								<span class="hm-fence"></span>
								<span class="hm-path"></span>
								<span class="hm-stone hm-stone-1"></span>
								<span class="hm-stone hm-stone-2"></span>
								<span class="hm-stone hm-stone-3"></span>
								<span class="hm-bush hm-bush-1"></span>
								<span class="hm-bush hm-bush-2"></span>
								<span class="hm-flower hm-flower-1"></span>
								<span class="hm-flower hm-flower-2"></span>
								<span class="hm-flower hm-flower-3"></span>
								<span class="hm-flower hm-flower-4"></span>
								<span class="hm-butterfly hm-butterfly-1"></span>
								<span class="hm-butterfly hm-butterfly-2"></span>
								<span class="hm-mailbox"></span>
							</div>
							<div class="hm-cottage hm-cottage-day">
								<span class="hm-chimney" aria-hidden="true"></span>
								<span class="hm-smoke hm-smoke-1" aria-hidden="true"></span>
								<span class="hm-smoke hm-smoke-2" aria-hidden="true"></span>
								<span class="hm-smoke hm-smoke-3" aria-hidden="true"></span>
								<span class="hm-roof" aria-hidden="true"></span>
								<span class="hm-eave" aria-hidden="true"></span>
								<div class="hm-wall">
									<span class="hm-ivy hm-ivy-1" aria-hidden="true"></span>
									<span class="hm-ivy hm-ivy-2" aria-hidden="true"></span>
									<span class="hm-door-lamp" aria-hidden="true"></span>
									<div class="hm-window" class:glow={correct} class:hint-pulse={stage === 1}>
										<span class="hm-window-ring" aria-hidden="true"></span>
										<span class="hm-window-frame">
											<span class="io-scene-art hm-scene-art">
												<InsideOutsideArt scene={current.scene} />
											</span>
										</span>
										<span class="hm-shutter hm-shutter-l" aria-hidden="true"></span>
										<span class="hm-shutter hm-shutter-r" aria-hidden="true"></span>
										<span class="hm-flowerbox" aria-hidden="true">
											<i></i><i></i><i></i><i></i>
										</span>
									</div>
									<div class="hm-porch">
										<span class="hm-porch-roof" aria-hidden="true"></span>
										<span class="hm-porch-post hm-porch-post-l" aria-hidden="true"></span>
										<span class="hm-porch-post hm-porch-post-r" aria-hidden="true"></span>
										<div class="io-options hm-options" role="group" aria-label={m.inout_prompt()}>
											{#each current.options as option (option)}
												{@const chosen = correct && choice === option}
												{@const bad = wrongActive && wrongValue === option}
												<button
													type="button"
													class="io-option hm-option opt-{option}"
													class:good={chosen}
													class:wrong={bad}
													class:glow={stage === 2 && option === current.answer}
													data-answer={option}
													disabled={busy}
													aria-label={labelFor(option)}
													onclick={() => answer(option)}
												>
													<span class="hm-door-peek" aria-hidden="true"></span>
													<span class="hm-door-face" aria-hidden="true"></span>
													<span class="hm-option-content">
														<span class="io-option-glyph hm-option-glyph" aria-hidden="true">
															{@render sideIcon(option)}
														</span>
														<span class="io-option-label hm-option-label">{labelFor(option)}</span>
													</span>
													{#if chosen}
														<span class="io-burst hm-burst" aria-hidden="true">
															{#each SPARKS as spark, index (index)}
																<i
																	class="io-spark"
																	style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																></i>
															{/each}
														</span>
														<span class="hm-option-stamp good" aria-hidden="true">✓</span>
													{:else if bad}
														<span class="hm-option-stamp bad" aria-hidden="true">↺</span>
													{/if}
												</button>
											{/each}
										</div>
										<span class="hm-porch-step" aria-hidden="true"></span>
									</div>
								</div>
								<div class="hm-bunny hm-bunny-day io-bunny" class:hop={correct} aria-hidden="true">
									<BunnyFace emotion="happy" i={roundIndex} />
								</div>
							</div>
						</div>
					{/key}

					<p
						class="feedback io-feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
					</p>
					{#if stage >= 1}
						<div class="hint-box io-hint-box">
							{#if stage === 1}
								{m.inout_door_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="io-prompt">…</p>
			{/if}
		{:else}
			{#if !reduced}<Confetti />{/if}
			<div class="win io-win" data-phase="done">
				<div class="io-win-art" aria-hidden="true">
					<span class="io-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="io-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="io-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_INSIDE_OUTSIDE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_INSIDE_OUTSIDE_LEVEL}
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
	.io-card {
		padding: 1.05rem 1.15rem 0.9rem;
	}

	.io-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.io-ask {
		margin: 0.55rem auto 0.35rem;
		max-width: 34rem;
		text-align: center;
	}

	.io-prompt {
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
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.io-helper {
		margin: 0.45rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.io-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.io-pips .io-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.io-pips .io-pip.full {
		transform: scale(1.12);
	}

	/* ── Shared stage + options ──────────────────────────────────────────── */
	.io-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.io-scene-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-scene-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 30rem;
		margin: 0 auto;
	}

	.io-option {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
		min-height: 8rem;
		padding: 0;
		border: none;
		border-radius: 1rem;
		color: #fffdf7;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			filter 180ms ease,
			box-shadow 180ms ease;
	}

	.io-option:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.012);
		filter: brightness(1.04);
	}

	.io-option:active:not(:disabled) {
		transform: translateY(1px) scale(0.992);
	}

	.io-option:disabled {
		cursor: default;
	}

	.io-option.hm-option.good {
		z-index: 8;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.34),
			0 0.55rem 1.1rem rgba(140, 90, 20, 0.28);
	}

	.io-option.hm-option.wrong {
		z-index: 8;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28);
		animation: hm-wobble 420ms ease-in-out 1;
	}

	.io-option.hm-option.glow:not(.good) {
		z-index: 9;
		box-shadow:
			0 0 0 0.26rem #ffd775,
			0 0 0 0.48rem rgba(245, 166, 35, 0.38),
			0 0.55rem 1rem rgba(140, 90, 20, 0.26);
		animation: hm-option-hint 1.4s ease-in-out infinite;
	}

	.hm-option-content {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		width: 100%;
		padding: 0.5rem 0.55rem;
		pointer-events: none;
	}

	.io-option-glyph {
		display: block;
		width: 2.1rem;
		height: 2.1rem;
		pointer-events: none;
		filter: drop-shadow(0 0.1rem 0.15rem rgba(40, 25, 10, 0.28));
	}

	.io-option-glyph svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-option-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.01em;
		pointer-events: none;
		white-space: nowrap;
		text-shadow: 0 0.1rem 0.18rem rgba(30, 18, 8, 0.4);
	}

	.hm-door-peek {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.hm-door-face {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		transform-origin: 8% 50%;
		transition: transform 520ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.hm-option-stamp {
		position: absolute;
		z-index: 7;
		top: 0.32rem;
		right: 0.4rem;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		color: #ffffff;
		pointer-events: none;
	}

	.hm-option-stamp.good {
		background: #f5a623;
		box-shadow: 0 0 0 2px #fffdf7;
	}

	.hm-option-stamp.bad {
		background: #e4574f;
		box-shadow: 0 0 0 2px #fffdf7;
	}

	@keyframes hm-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3.5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.8deg);
		}
	}

	@keyframes hm-option-hint {
		0%,
		100% {
			box-shadow:
				0 0 0 0.26rem #ffd775,
				0 0 0 0.48rem rgba(245, 166, 35, 0.32),
				0 0.55rem 1rem rgba(140, 90, 20, 0.24);
		}
		50% {
			box-shadow:
				0 0 0 0.3rem #f5a623,
				0 0 0 0.62rem rgba(245, 166, 35, 0.5),
				0 0.55rem 1.2rem rgba(255, 205, 100, 0.55);
		}
	}

	.io-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 10;
		pointer-events: none;
	}

	.io-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: io-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.io-spark:nth-child(2n) {
		background: #fff3c4;
		border-radius: 0.12rem;
	}

	.io-spark:nth-child(3n) {
		background: #f5a623;
	}

	@keyframes io-spark-fly {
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

	.io-feedback {
		min-height: 2rem;
		margin: 0.55rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.io-feedback.good {
		color: rgb(63, 143, 66);
	}

	.io-feedback.retry {
		color: rgb(217, 83, 79);
	}

	.io-hint-box {
		margin-top: 0.75rem;
	}

	.io-bunny {
		position: absolute;
		z-index: 5;
		pointer-events: none;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(40, 25, 10, 0.25));
	}

	.io-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-bunny.hop {
		animation: hm-bunny-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hm-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.9rem) rotate(-5deg);
		}
		58% {
			transform: translateY(0) rotate(3deg);
		}
		78% {
			transform: translateY(-0.34rem) rotate(-2deg);
		}
	}

	/* ── Sunny cottage doorstep (daytime) ────────────────────────────────── */
	.hm-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.hm-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.32rem 0 -0.28rem #ffffff;
		animation: hm-cloud-drift 12s ease-in-out infinite alternate;
	}

	.hm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hm-lawn {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 44%;
	}

	.hm-bush {
		position: absolute;
		border-radius: 50% 50% 40% 40%;
	}

	.hm-bush::before,
	.hm-bush::after {
		content: '';
		position: absolute;
		border-radius: 50%;
	}

	.hm-porch {
		position: relative;
		z-index: 6;
		margin-top: 0.75rem;
		padding: 0.85rem 0.8rem 0.8rem;
		border-radius: 1rem;
	}

	.hm-porch-step {
		display: block;
		width: 112%;
		height: 0.5rem;
		margin: 0.55rem -6% -0.35rem;
		border-radius: 0.4rem;
	}

	.hm-cottage {
		position: relative;
		z-index: 2;
		width: min(100%, 28.5rem);
		margin: 0 auto;
	}

	.hm-cottage-day {
		padding-top: 4.5rem;
	}

	.hm-day {
		background: linear-gradient(
			180deg,
			#8fd0f7 0%,
			#c8e9ff 24%,
			#f2fbff 43%,
			#a6dc7d 43%,
			#74bc5d 72%,
			#5ba64a 100%
		);
		border-color: #b9d9a8;
		padding: 2.9rem 1rem 1.25rem;
	}

	.hm-day .hm-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.6rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff8cf, #ffd24a 58%, #f5a623);
		box-shadow:
			0 0 0 0.5rem rgba(255, 228, 130, 0.28),
			0 0 1.9rem rgba(255, 210, 74, 0.75);
		animation: hm-sun-pulse 3.8s ease-in-out infinite;
	}

	.hm-day .hm-cloud-1 {
		top: 1.2rem;
		left: 1.3rem;
		width: 4rem;
	}

	.hm-day .hm-cloud-2 {
		top: 2.6rem;
		left: 34%;
		width: 3rem;
		height: 0.78rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.hm-day .hm-cloud-3 {
		top: 0.7rem;
		left: 58%;
		width: 2.4rem;
		height: 0.7rem;
		opacity: 0.75;
		animation-duration: 17s;
	}

	.hm-day .hm-bird {
		position: absolute;
		width: 1.2rem;
		height: 0.55rem;
		border-top: 2px solid #4a6f8a;
		border-radius: 50%;
		opacity: 0.7;
		animation: hm-bird-drift 9s ease-in-out infinite alternate;
	}

	.hm-day .hm-bird::after {
		content: '';
		position: absolute;
		left: 0.62rem;
		top: -2px;
		width: 1.2rem;
		height: 0.55rem;
		border-top: 2px solid #4a6f8a;
		border-radius: 50%;
	}

	.hm-day .hm-bird-1 {
		top: 3.7rem;
		left: 20%;
	}

	.hm-day .hm-bird-2 {
		top: 2.1rem;
		left: 79%;
		transform: scale(0.78);
		animation-delay: -3s;
	}

	.hm-day .hm-hill-1 {
		top: 29%;
		left: -10%;
		width: 60%;
		height: 28%;
		background: #9bd57d;
	}

	.hm-day .hm-hill-2 {
		top: 26%;
		right: -12%;
		width: 62%;
		height: 32%;
		background: #b5e18f;
	}

	.hm-day .hm-lawn {
		background:
			radial-gradient(circle at 12% 24%, #c8ea9f 0 0.2rem, transparent 0.24rem),
			radial-gradient(circle at 82% 40%, #c8ea9f 0 0.18rem, transparent 0.22rem),
			linear-gradient(180deg, #9edb76 0%, #7cc35f 45%, #5ba64a 100%);
	}

	.hm-day .hm-tree {
		position: absolute;
		width: 2.2rem;
		height: 6.4rem;
		bottom: 14%;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #8a5a3b, #a9714b 60%, #7d4f31);
	}

	.hm-day .hm-tree::before,
	.hm-day .hm-tree::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8ed47a, #57a24a 75%);
		box-shadow: inset -0.2rem -0.2rem 0 rgba(30, 80, 30, 0.18);
	}

	.hm-day .hm-tree::before {
		width: 6rem;
		height: 5.4rem;
		left: -1.9rem;
		top: -4.6rem;
	}

	.hm-day .hm-tree::after {
		width: 4.2rem;
		height: 4rem;
		left: -1rem;
		top: -6.6rem;
		background: radial-gradient(circle at 35% 30%, #a7e18f, #68b457 75%);
	}

	.hm-day .hm-tree-1 {
		left: 4%;
	}

	.hm-day .hm-tree-2 {
		right: 3.5%;
		bottom: 20%;
		transform: scale(0.82);
	}

	.hm-day .hm-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 3.4rem;
		background:
			repeating-linear-gradient(90deg, #fff8e8 0 0.48rem, transparent 0.48rem 1.35rem),
			linear-gradient(
				180deg,
				transparent 0 0.45rem,
				#f3e2c2 0.45rem 0.72rem,
				transparent 0.72rem 1.55rem,
				#edd5ae 1.55rem 1.82rem,
				transparent 1.82rem
			);
		opacity: 0.9;
		-webkit-mask-image: linear-gradient(180deg, #000 0 74%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 0 74%, transparent 100%);
	}

	.hm-day .hm-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 30%;
		transform: translateX(-50%);
		clip-path: polygon(32% 0, 68% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(180deg, rgba(160, 120, 70, 0.18) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #f2dcb3, #e2c18c);
	}

	.hm-day .hm-stone {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: linear-gradient(180deg, #f6e7ca, #d8bd90);
		box-shadow: 0 0.12rem 0 #b99a6c;
	}

	.hm-day .hm-stone-1 {
		bottom: 6%;
		left: 47%;
		width: 2.2rem;
		height: 0.8rem;
	}

	.hm-day .hm-stone-2 {
		bottom: 12%;
		left: 43%;
		width: 1.8rem;
		height: 0.65rem;
	}

	.hm-day .hm-stone-3 {
		bottom: 18%;
		left: 48.5%;
		width: 1.5rem;
		height: 0.55rem;
	}

	.hm-day .hm-bush-1 {
		left: 10%;
		bottom: 17%;
		width: 5.2rem;
		height: 3.2rem;
		background: radial-gradient(circle at 35% 28%, #8fd37a, #4f9d49 78%);
	}

	.hm-day .hm-bush-2 {
		right: 9%;
		bottom: 16%;
		width: 4.6rem;
		height: 2.8rem;
		background: radial-gradient(circle at 35% 28%, #9bd982, #59a650 78%);
	}

	.hm-day .hm-flower {
		position: absolute;
		z-index: 2;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffb1c4,
			-0.44rem 0 0 -0.13rem #ffb1c4,
			0 0.44rem 0 -0.13rem #ffb1c4,
			0 -0.44rem 0 -0.13rem #ffb1c4;
		transform-origin: 50% 210%;
		animation: hm-flower-sway 3.4s ease-in-out infinite;
	}

	.hm-day .hm-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.75rem;
		width: 2px;
		height: 1.6rem;
		transform: translateX(-50%);
		background: #4f9d49;
		z-index: -1;
	}

	.hm-day .hm-flower-1 {
		left: 5%;
		bottom: 6%;
	}

	.hm-day .hm-flower-2 {
		left: 13%;
		bottom: 4%;
		animation-delay: -1.1s;
	}

	.hm-day .hm-flower-3 {
		right: 11%;
		bottom: 5%;
		animation-delay: -2s;
	}

	.hm-day .hm-flower-4 {
		right: 4%;
		bottom: 8%;
		animation-delay: -0.6s;
	}

	.hm-day .hm-butterfly {
		position: absolute;
		z-index: 3;
		width: 1rem;
		height: 0.72rem;
		animation: hm-butterfly-flutter 3s ease-in-out infinite;
	}

	.hm-day .hm-butterfly::before,
	.hm-day .hm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.7rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.hm-day .hm-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hm-day .hm-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.hm-day .hm-butterfly-1 {
		left: 22%;
		bottom: 23%;
	}

	.hm-day .hm-butterfly-2 {
		right: 20%;
		bottom: 29%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
	}

	.hm-day .hm-mailbox {
		position: absolute;
		z-index: 4;
		right: 7%;
		bottom: 12%;
		width: 2.4rem;
		height: 1.5rem;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #e4574f, #bf3f38);
		box-shadow: inset 0 0.22rem 0 rgba(255, 255, 255, 0.24);
	}

	.hm-day .hm-mailbox::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 0.36rem;
		height: 2.4rem;
		transform: translateX(-50%);
		background: #8a5a3b;
	}

	.hm-day .hm-mailbox::after {
		content: '';
		position: absolute;
		right: -0.35rem;
		top: 0.35rem;
		width: 0.2rem;
		height: 0.9rem;
		background: #ffd166;
		box-shadow: 0.18rem 0 0 #ffd166;
	}

	.hm-day .hm-roof {
		position: absolute;
		z-index: 2;
		top: 0.4rem;
		left: -0.85rem;
		right: -0.85rem;
		height: 4.9rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(0deg, rgba(110, 40, 25, 0.28) 0 2px, transparent 2px 0.72rem),
			linear-gradient(160deg, #e37a5c 0%, #cf5f47 48%, #b34636 100%);
		filter: drop-shadow(0 0.24rem 0.3rem rgba(80, 35, 20, 0.26));
	}

	.hm-day .hm-eave {
		position: absolute;
		z-index: 4;
		top: 4.35rem;
		left: -1.05rem;
		right: -1.05rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff3dc, #e6c69b);
		box-shadow: 0 0.18rem 0.24rem rgba(80, 45, 20, 0.25);
	}

	.hm-day .hm-chimney {
		position: absolute;
		z-index: 1;
		top: 0.1rem;
		right: 17%;
		width: 1.9rem;
		height: 3.1rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background:
			repeating-linear-gradient(0deg, rgba(80, 35, 25, 0.24) 0 2px, transparent 2px 0.54rem),
			repeating-linear-gradient(90deg, #b8563f 0 0.62rem, #a14936 0.62rem 1.24rem);
		box-shadow: inset 0 0.34rem 0 #8f3d2d;
	}

	.hm-day .hm-chimney::before {
		content: '';
		position: absolute;
		top: -0.26rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9715a, #a84a37);
	}

	.hm-smoke {
		position: absolute;
		z-index: 3;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		filter: blur(0.5px);
		animation: hm-smoke-rise 3.3s ease-out infinite;
		pointer-events: none;
	}

	.hm-day .hm-smoke {
		top: 0.3rem;
		right: calc(17% + 0.35rem);
	}

	.hm-smoke-2 {
		animation-delay: 1.1s;
	}

	.hm-smoke-3 {
		animation-delay: 2.2s;
	}

	.hm-day .hm-wall {
		position: relative;
		z-index: 1;
		display: flow-root;
		padding: 0 1.05rem 1rem;
		border-radius: 0.65rem 0.65rem 0.95rem 0.95rem;
		background:
			repeating-linear-gradient(0deg, rgba(190, 140, 90, 0.14) 0 2px, transparent 2px 1.15rem),
			radial-gradient(circle at 18% 30%, rgba(255, 255, 255, 0.4) 0 0.16rem, transparent 0.2rem),
			radial-gradient(circle at 72% 64%, rgba(205, 160, 105, 0.24) 0 0.14rem, transparent 0.18rem),
			linear-gradient(180deg, #fff3dc 0%, #f7e2be 62%, #ecd0a2 100%);
		box-shadow:
			0 0.48rem 0 #d8b98c,
			0 0.8rem 1.1rem rgba(90, 60, 25, 0.22);
	}

	.hm-day .hm-ivy {
		position: absolute;
		z-index: 3;
		width: 1.2rem;
		height: 1.8rem;
		border-radius: 50% 40% 55% 45%;
		background: #6eb55c;
		opacity: 0.85;
	}

	.hm-day .hm-ivy-1 {
		left: 0.25rem;
		top: 0.5rem;
		transform: rotate(-18deg);
	}

	.hm-day .hm-ivy-2 {
		left: 0.5rem;
		top: 1.35rem;
		width: 0.9rem;
		height: 1.3rem;
		transform: rotate(14deg);
		background: #86cb6f;
	}

	.hm-day .hm-door-lamp {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		right: 0.55rem;
		width: 1.15rem;
		height: 1.6rem;
		border-radius: 0.28rem 0.28rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #fff2b8, #ffd166 55%, #e09a28);
		box-shadow:
			0 0 0 0.16rem #a9714b,
			0 0 1rem rgba(255, 205, 100, 0.7);
	}

	.hm-day .hm-door-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 0.6rem;
		height: 0.35rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		background: #8a5a3b;
	}

	/* Round attic window */
	.hm-window {
		position: relative;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 12.6rem;
		max-width: 78%;
		aspect-ratio: 1;
		margin: -4.1rem auto 0;
		padding: 0.44rem;
		border-radius: 50%;
		background: linear-gradient(145deg, #e8b979, #c58a4c 55%, #a76c34);
		box-shadow:
			0 0 0 0.32rem #fff5e2,
			0 0 0 0.42rem rgba(150, 96, 42, 0.35),
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
		transition:
			box-shadow 260ms ease,
			transform 260ms ease;
	}

	.hm-window.glow,
	.hm-window.stamped {
		box-shadow:
			0 0 0 0.32rem #fff5e2,
			0 0 0 0.58rem rgba(245, 166, 35, 0.72),
			0 0 1.8rem 0.38rem rgba(245, 166, 35, 0.58),
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
	}

	.hm-window.hint-pulse {
		animation: hm-window-hint 1.5s ease-in-out infinite;
	}

	@keyframes hm-window-hint {
		0%,
		100% {
			box-shadow:
				0 0 0 0.32rem #fff5e2,
				0 0 0 0.42rem rgba(150, 96, 42, 0.35),
				0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
		}
		50% {
			box-shadow:
				0 0 0 0.32rem #fff5e2,
				0 0 0 0.56rem rgba(245, 166, 35, 0.7),
				0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.5),
				0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
		}
	}

	.hm-window-ring {
		position: absolute;
		inset: 0.1rem;
		border-radius: 50%;
		border: 2px dashed rgba(255, 247, 230, 0.45);
		pointer-events: none;
	}

	.hm-window-frame {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.24rem;
		border-radius: 50%;
		background: #fffdf7;
		overflow: hidden;
		box-shadow: inset 0 0.2rem 0.4rem rgba(90, 55, 20, 0.25);
	}

	.hm-day .hm-shutter {
		position: absolute;
		top: 50%;
		width: 3.2rem;
		height: 7rem;
		transform: translateY(-50%);
		border-radius: 0.45rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.25) 0 2px, transparent 2px 0.5rem),
			linear-gradient(180deg, #76b9a0, #4e9480);
		box-shadow:
			inset 0 0 0 0.2rem rgba(255, 255, 255, 0.18),
			0 0.25rem 0.35rem rgba(60, 45, 25, 0.25);
		z-index: -1;
	}

	.hm-shutter-l {
		left: -1.9rem;
	}

	.hm-shutter-r {
		right: -1.9rem;
	}

	.hm-flowerbox {
		position: absolute;
		left: 50%;
		bottom: -0.72rem;
		display: flex;
		align-items: flex-end;
		justify-content: space-evenly;
		width: 6.2rem;
		height: 1.35rem;
		padding: 0 0.45rem 0.25rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #d39a57, #a56a34);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 215, 0.4),
			0 0.2rem 0.3rem rgba(60, 35, 10, 0.28);
		z-index: 3;
	}

	.hm-flowerbox i {
		display: block;
		width: 0.72rem;
		height: 0.72rem;
		margin-top: -0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd166 0 32%, #f4a3a3 34% 100%);
		box-shadow: 0.32rem 0.12rem 0 -0.18rem #6dbb5c;
	}

	.hm-flowerbox i:nth-child(2n) {
		background: radial-gradient(circle, #fff2b8 0 32%, #ff9a8a 34% 100%);
		transform: translateY(-0.14rem);
	}

	.hm-flowerbox i:nth-child(3n) {
		background: radial-gradient(circle, #ffd166 0 32%, #fff7ec 34% 100%);
	}

	.hm-day .hm-porch {
		margin-top: 1.05rem;
		padding: 0.85rem 0.75rem 0.75rem;
		border-radius: 0.95rem;
		background:
			repeating-linear-gradient(90deg, rgba(110, 65, 25, 0.16) 0 2px, transparent 2px 2.1rem),
			linear-gradient(180deg, #b77b41 0%, #9c6433 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 228, 190, 0.28),
			0 0.34rem 0 #774a24,
			0 0.55rem 0.75rem rgba(70, 40, 15, 0.2);
	}

	.hm-day .hm-porch-roof {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		top: -0.5rem;
		height: 0.62rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(
			90deg,
			#d76b52 0 1rem,
			#f0c090 1rem 1.25rem,
			#c45741 1.25rem 2.25rem
		);
		box-shadow: 0 0.16rem 0.2rem rgba(60, 35, 15, 0.25);
	}

	.hm-day .hm-porch-post {
		position: absolute;
		top: -0.36rem;
		width: 0.34rem;
		height: 1rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #f0d7aa, #c79a5e);
	}

	.hm-day .hm-porch-post-l {
		left: 0.65rem;
	}

	.hm-day .hm-porch-post-r {
		right: 0.65rem;
	}

	.hm-day .hm-porch-step {
		background: linear-gradient(180deg, #d8a565, #a56a34);
		box-shadow: 0 0.18rem 0 #7a4c24;
	}

	/* Doors and gate */
	.hm-day .hm-option {
		min-height: 8.4rem;
		border-radius: 0.9rem 0.9rem 0.55rem 0.55rem;
		box-shadow:
			0 0.32rem 0 rgba(50, 25, 10, 0.42),
			0 0.55rem 0.8rem rgba(40, 22, 8, 0.32);
		perspective: 40rem;
	}

	.hm-day .hm-option.opt-inside {
		background: linear-gradient(180deg, #f06a5c, #cb4439 62%, #a6342c);
		border: 0.24rem solid #fff1dc;
	}

	.hm-day .hm-option.opt-inside .hm-door-face {
		background:
			linear-gradient(
				90deg,
				transparent 0 12%,
				rgba(255, 255, 255, 0.16) 12% 14%,
				transparent 14% 86%,
				rgba(255, 255, 255, 0.16) 86% 88%,
				transparent 88%
			),
			linear-gradient(180deg, transparent 0 46%, rgba(120, 30, 25, 0.3) 46% 48%, transparent 48%),
			repeating-linear-gradient(90deg, rgba(110, 25, 20, 0.16) 0 2px, transparent 2px 1.5rem),
			linear-gradient(180deg, #f27364 0%, #d64b3f 55%, #b23a30 100%);
		box-shadow: inset 0 0.75rem 0 -0.45rem rgba(255, 240, 215, 0.32);
	}

	.hm-day .hm-option.opt-inside .hm-door-face::before {
		content: '';
		position: absolute;
		top: 0.7rem;
		left: 50%;
		width: 2.7rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 1.5rem 1.5rem 0.4rem 0.4rem;
		background:
			linear-gradient(90deg, transparent 46%, #fff1dc 46% 54%, transparent 54%),
			linear-gradient(180deg, transparent 46%, #fff1dc 46% 54%, transparent 54%),
			linear-gradient(160deg, #ffe9a8, #f5a623);
		border: 0.2rem solid #8f3028;
		box-shadow: inset 0 0 0.4rem rgba(120, 60, 10, 0.4);
	}

	.hm-day .hm-option.opt-inside .hm-door-face::after {
		content: '';
		position: absolute;
		right: 0.72rem;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b8, #f5c542 60%, #b98a1a);
		box-shadow: 0 0 0 0.1rem #7d2a22;
	}

	.hm-day .hm-option.opt-inside .hm-door-peek {
		background: radial-gradient(circle at 50% 35%, #fff3b8 0, #ffcf6a 42%, #d9822b 100%);
		box-shadow: inset 0 0 1.4rem rgba(255, 246, 210, 0.85);
	}

	.hm-day .hm-option.opt-outside {
		background: linear-gradient(180deg, #8fd5c0, #56ad98 60%, #3d8a79);
		border: 0.24rem solid #fff1dc;
	}

	.hm-day .hm-option.opt-outside .hm-door-face {
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.42rem,
				rgba(25, 85, 70, 0.3) 0.42rem 0.52rem,
				transparent 0.52rem 1rem
			),
			linear-gradient(
				180deg,
				transparent 0 0.58rem,
				rgba(30, 100, 82, 0.35) 0.58rem 0.72rem,
				transparent 0.72rem
			),
			linear-gradient(180deg, transparent 0 82%, rgba(30, 100, 82, 0.32) 82% 88%, transparent 88%),
			linear-gradient(180deg, #93d8c2 0%, #5bb09a 58%, #418d7c 100%);
		box-shadow: inset 0 0.75rem 0 -0.45rem rgba(255, 250, 232, 0.34);
	}

	.hm-day .hm-option.opt-outside .hm-door-face::before {
		content: '';
		position: absolute;
		top: 0.42rem;
		left: 50%;
		width: 2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd166 55%, #f0a52e);
		border: 0.2rem solid #fff1dc;
		box-shadow: 0 0 0.5rem rgba(255, 240, 200, 0.45);
	}

	.hm-day .hm-option.opt-outside .hm-door-face::after {
		content: '';
		position: absolute;
		right: 0.65rem;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b8, #f5c542 60%, #b98a1a);
		box-shadow: 0 0 0 0.1rem #2b6a5c;
	}

	.hm-day .hm-option.opt-outside .hm-door-peek {
		background: radial-gradient(
			circle at 50% 25%,
			#fffbe0 0,
			#ffd98a 38%,
			#7fc66d 39% 62%,
			#4ea18d 100%
		);
	}

	.hm-day .hm-option.good .hm-door-face {
		animation: hm-door-swing 820ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes hm-door-swing {
		0% {
			transform: rotateY(0deg);
		}
		42% {
			transform: rotateY(-58deg);
		}
		72% {
			transform: rotateY(-48deg);
		}
		100% {
			transform: rotateY(-52deg);
		}
	}

	.hm-day .hm-option.opt-inside.good .hm-door-face {
		transform: rotateY(-52deg);
	}

	.hm-day .hm-option.opt-outside.good .hm-door-face {
		animation-name: hm-gate-swing;
		transform: rotateY(47deg);
	}

	@keyframes hm-gate-swing {
		0% {
			transform: rotateY(0deg);
		}
		42% {
			transform: rotateY(52deg);
		}
		72% {
			transform: rotateY(43deg);
		}
		100% {
			transform: rotateY(47deg);
		}
	}

	.hm-day .hm-bunny {
		right: -0.4rem;
		bottom: 0.95rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.io-win {
		position: relative;
		z-index: 3;
		max-width: 36rem;
		margin: 0 auto;
		text-align: center;
		padding: 0.6rem 0.5rem 0.7rem;
	}

	.io-win-art {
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

	.io-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.io-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.io-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.io-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.7rem;
	}

	.io-win p {
		margin: 0 0 0.3rem;
	}

	/* ── Ambient keyframes ───────────────────────────────────────────────── */
	@keyframes hm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes hm-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hm-bird-drift {
		from {
			transform: translate(-0.4rem, 0);
		}
		to {
			transform: translate(0.6rem, -0.3rem);
		}
	}

	@keyframes hm-smoke-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.6);
		}
		35% {
			opacity: 0.78;
		}
		100% {
			opacity: 0;
			transform: translate(0.5rem, -1.9rem) scale(1.2);
		}
	}

	@keyframes hm-flower-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hm-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.42rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	/* ── Mobile ──────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.io-card {
			padding: 0.95rem 0.7rem 0.8rem;
		}

		.io-prompt {
			font-size: 1.15rem;
			padding: 0.32rem 0.75rem 0.36rem;
		}

		.io-helper {
			font-size: 0.82rem;
		}

		.io-stage {
			border-radius: 1.15rem;
		}

		.hm-day {
			padding: 2.1rem 0.5rem 0.85rem;
		}

		.hm-cottage {
			width: 100%;
		}

		.hm-cottage-day {
			padding-top: 3.5rem;
		}

		.hm-day .hm-roof {
			left: -0.3rem;
			right: -0.3rem;
			height: 3.9rem;
		}

		.hm-day .hm-eave {
			top: 3.45rem;
			left: -0.45rem;
			right: -0.45rem;
		}

		.hm-day .hm-chimney {
			top: 0.1rem;
			right: 14%;
			width: 1.35rem;
			height: 2.2rem;
		}

		.hm-smoke {
			width: 0.85rem;
			height: 0.85rem;
		}

		.hm-day .hm-smoke {
			top: 0.2rem;
			right: calc(14% + 0.25rem);
		}

		.hm-day .hm-wall {
			padding-left: 0.55rem;
			padding-right: 0.55rem;
			padding-bottom: 0.8rem;
		}

		.hm-window {
			width: 9.8rem;
			max-width: 72%;
			padding: 0.36rem;
		}

		.hm-day .hm-window {
			margin-top: -3.2rem;
		}

		.hm-day .hm-shutter {
			width: 2.3rem;
			height: 5.6rem;
		}

		.hm-shutter-l {
			left: -1.35rem;
		}

		.hm-shutter-r {
			right: -1.35rem;
		}

		.hm-flowerbox {
			width: 5rem;
			height: 1.15rem;
			bottom: -0.62rem;
		}

		.hm-flowerbox i {
			width: 0.58rem;
			height: 0.58rem;
		}

		.hm-day .hm-porch {
			margin-top: 0.95rem;
			padding: 0.75rem 0.45rem 0.65rem;
		}

		.io-options {
			gap: 0.5rem;
		}

		.io-option-label {
			font-size: 1.1rem;
		}

		.io-option-glyph {
			width: 1.75rem;
			height: 1.75rem;
		}

		.hm-day .hm-option {
			min-height: 6.5rem;
		}

		.hm-day .hm-option-label {
			font-size: 1.05rem;
		}

		.hm-day .hm-option .hm-door-face::before {
			width: 2rem;
			height: 1.7rem;
			top: 0.5rem;
		}

		.hm-day .hm-option .hm-door-face::after {
			right: 0.45rem;
			width: 0.4rem;
			height: 0.4rem;
		}

		.hm-day .hm-bunny {
			right: -0.15rem;
			bottom: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.hm-day .hm-tree-1 {
			left: -2%;
			transform: scale(0.72);
		}

		.hm-day .hm-tree-2 {
			right: -3%;
			transform: scale(0.62);
		}

		.hm-day .hm-mailbox {
			right: 2%;
			bottom: 9%;
			transform: scale(0.78);
			transform-origin: bottom right;
		}

		.hm-day .hm-fence {
			bottom: 12%;
			height: 2.6rem;
		}

		.hm-day .hm-butterfly-1 {
			left: 9%;
			bottom: 16%;
		}

		.hm-day .hm-butterfly-2 {
			right: 8%;
			bottom: 19%;
		}

		.hm-day .hm-flower-1 {
			left: 2%;
		}

		.hm-day .hm-flower-2 {
			left: 9%;
		}

		.hm-day .hm-flower-3 {
			right: 8%;
		}

		.hm-day .hm-flower-4 {
			right: 2%;
		}

		.hm-day .hm-sun {
			top: 0.55rem;
			right: 0.85rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.hm-day .hm-cloud-1 {
			top: 0.8rem;
			left: 0.7rem;
			width: 2.8rem;
			height: 0.8rem;
		}

		.hm-day .hm-cloud-2 {
			top: 1.9rem;
			left: 31%;
			width: 2.2rem;
			height: 0.65rem;
		}

		.hm-day .hm-cloud-3 {
			display: none;
		}

		.hm-day .hm-bird-1 {
			top: 2.9rem;
			left: 16%;
		}

		.hm-day .hm-bird-2 {
			display: none;
		}

		.io-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.io-win h2 {
			font-size: 1.4rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.io-card *,
		.io-card *::before,
		.io-card *::after {
			transition-duration: 0s !important;
		}

		.io-card :global(.idle-bob),
		.io-card :global(.idle-sway),
		.io-card :global(.idle-pulse),
		.io-card :global(.idle-bob-btn),
		.io-card .btn,
		.io-card .help-btn,
		.io-card .io-pip,
		.io-card .io-stage *,
		.io-card .io-stage *::before,
		.io-card .io-stage *::after {
			animation: none !important;
		}

		.io-burst {
			display: none !important;
		}

		.io-option.good,
		.io-option.wrong,
		.io-option.glow,
		.io-bunny.hop,
		.hm-window.glow,
		.hm-window.hint-pulse {
			transform: none !important;
		}
	}
</style>
