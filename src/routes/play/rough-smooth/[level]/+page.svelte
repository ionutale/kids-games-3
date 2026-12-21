<script lang="ts">
	/**
	 * Rough or smooth — Texture table.
	 * A cosy playroom wall with a swaying hanging lamp, a window and a leafy plant,
	 * Bunny as explorer, and a wooden table. The round's surface sits on a framed
	 * card; two material mats sit on the table — bumpy cork for rough and glossy
	 * blue glass for smooth. Tap the mat that matches the surface. A right answer
	 * glows honey and green, badges ✓, hops Bunny, sends 6 sparks and holds the
	 * localized "Yes!" for 1040 ms while the pip waits empty, then fills and
	 * advances. A wrong answer turns coral, wobbles, shows the localized
	 * "Try again!" and locks the mats for 900 ms (misses counted, no fail state).
	 * Hints arrive after 20 s idle or "? Help": stage 1 explains the textures,
	 * stage 2 highlights the answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_ROUGH_SMOOTH_LEVEL,
		ROUGH_SMOOTH_ROUNDS,
		getRoughSmoothLevel,
		pickRounds,
		type RoughSmoothId,
		type RoughSmoothRound
	} from '#lib/rough-smooth.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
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

	let rounds = $state<RoughSmoothRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: ROUGH_SMOOTH_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<RoughSmoothId | null>(null);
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
	const config = $derived(getRoughSmoothLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/rough-smooth', { locale }));
	const nextHref = $derived(localizeHref(`/play/rough-smooth/${levelNumber + 1}`, { locale }));

	function labelFor(value: RoughSmoothId): string {
		return value === 'rough' ? m.roughsmooth_rough() : m.roughsmooth_smooth();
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
		pips = Array.from({ length: ROUGH_SMOOTH_ROUNDS }, () => false);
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
		pips = Array.from({ length: ROUGH_SMOOTH_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['rough-smooth'].cleared, levelNumber);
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
		return () => {
			query.removeEventListener('change', onChange);
		};
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: RoughSmoothId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= ROUGH_SMOOTH_ROUNDS;
		if (value === current.answer) {
			clearRoundTimers();
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			poke();
			if (reduced) pips = pips.map((done, index) => (index === roundAt ? true : done));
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
					clearLevel(progress, 'rough-smooth', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongValue = value;
			feedback = 'wrong';
			playSfx('wrong');
			poke();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.roughsmooth_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="tt-prompt">{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="tt-prompt">…</p>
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
				<h2 class="tt-title">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<div class="tt-wrap">
				<p class="tt-prompt">{m.roughsmooth_prompt()}</p>
				<p class="tt-helper">{m.roughsmooth_table_hint()}</p>
				<div class="tt-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="tt-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="tt-stage"
						class:good={correct}
						class:wrong={wrongActive}
						class:reduced
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="tt-room" aria-hidden="true">
							<span class="tt-lamp"><i></i></span>
							<span class="tt-window"></span>
							<span class="tt-plant"><i></i><i></i><i></i></span>
						</div>
						<div class="tt-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="tt-card" class:glow={correct} data-scene={current.scene}>
							<span class="tt-surface" data-scene={current.scene}>
								<BatchSceneArt game="rough-smooth" scene={current.scene} />
							</span>
							{#if correct}<span class="tt-card-badge" aria-hidden="true">✓</span>{/if}
						</div>
						<div class="tt-mats" role="group" aria-label={m.roughsmooth_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								<button
									type="button"
									class="tt-mat {option}"
									class:good={chosen}
									class:wrong={wrongActive && option === wrongValue}
									class:hint={stage === 2 && option === current.answer && !correct && !wrongActive}
									data-option={option}
									data-index={index}
									data-side={index === 0 ? 'left' : 'right'}
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="tt-swatch" aria-hidden="true"></span>
									<span class="tt-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="tt-tick" aria-hidden="true">✓</span>
										{#if !reduced}
											<span class="tt-burst" aria-hidden="true">
												{#each SPARKS as spark, i (i)}
													<i
														class="tt-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback tt-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box tt-hint">
						{#if stage === 1}
							{m.roughsmooth_table_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="tt-wrap">
				<div
					class="tt-stage tt-done"
					class:reduced
					data-phase="done"
					data-board={ROUGH_SMOOTH_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}<Confetti />{/if}
					<div class="win tt-win">
						<div class="tt-win-art" aria-hidden="true">
							<span class="tt-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="tt-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="tt-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_ROUGH_SMOOTH_LEVEL}
							<p class="tt-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_ROUGH_SMOOTH_LEVEL}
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
			<p class="tt-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.tt-title {
		margin: 0;
		font-size: 1.8rem;
	}

	.tt-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.tt-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.tt-helper {
		margin: 0.4rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.tt-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		margin: 0.45rem 0 0.55rem;
	}

	.tt-pip {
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

	.tt-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.12);
	}

	/* ── Shared stage + surface ───────────────────────────────────────────── */
	.tt-stage {
		position: relative;
		margin-top: 0.55rem;
		min-height: 23rem;
		padding: 1.45rem 0.9rem 1rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.42) 0 0.45rem,
				transparent 0.45rem 2.6rem
			),
			linear-gradient(180deg, #fdf1dc 0%, #f7e4c5 100%);
	}

	.tt-stage::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 8.9rem;
		z-index: 0;
		background: linear-gradient(180deg, #ecd0a6 0%, #e2bd8c 14%, #d8b17e 100%);
		box-shadow:
			inset 0 0.28rem 0 rgba(255, 246, 228, 0.7),
			inset 0 -0.35rem 0 rgba(120, 74, 32, 0.16);
		pointer-events: none;
	}

	.tt-surface {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}

	.tt-surface :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	/* ── Playroom wall, lamp, window, plant, bunny ────────────────────────── */
	.tt-room {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.tt-lamp {
		position: absolute;
		top: 0;
		left: 22%;
		width: 0;
		height: 2.3rem;
		border-left: 2px solid #8a5726;
		transform-origin: 50% 0;
		animation: tt-lamp-sway 4.2s ease-in-out infinite;
	}

	.tt-lamp i {
		position: absolute;
		left: -1.35rem;
		top: 2.2rem;
		width: 2.7rem;
		height: 1.35rem;
		border-radius: 0.5rem 0.5rem 1.2rem 1.2rem;
		background: linear-gradient(180deg, #f5a623, #e08a12);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 200, 0.6),
			0 0.2rem 0.4rem rgba(120, 74, 32, 0.22);
	}

	.tt-lamp i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.34rem;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: #fff3b0;
		box-shadow: 0 0 0.8rem 0.35rem rgba(255, 226, 130, 0.6);
		transform: translateX(-50%);
	}

	@keyframes tt-lamp-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.tt-window {
		position: absolute;
		top: 1.2rem;
		right: 1.2rem;
		width: 4.8rem;
		height: 4rem;
		border-radius: 0.7rem;
		background:
			linear-gradient(90deg, transparent 46%, #fff7ea 46% 54%, transparent 54%),
			linear-gradient(180deg, transparent 46%, #fff7ea 46% 54%, transparent 54%),
			linear-gradient(165deg, #bfe3fb 0%, #e6f4ff 70%, #d4efc0 70%);
		border: 0.3rem solid #fff7ea;
		box-shadow:
			0 0 0 2px #d9b27f,
			0 0.25rem 0.5rem rgba(120, 74, 32, 0.16);
	}

	.tt-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 0.9rem;
		width: 3.4rem;
		height: 4rem;
		z-index: 1;
	}

	.tt-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.3rem;
		height: 1.7rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #e07a5f, #b9533b);
		box-shadow: inset 0 0.14rem 0 rgba(255, 235, 220, 0.45);
		transform: translateX(-50%);
	}

	.tt-plant i {
		position: absolute;
		left: 50%;
		bottom: 1.55rem;
		width: 0.85rem;
		height: 2.1rem;
		border-radius: 999px 999px 0 999px;
		background: #5da85f;
		transform-origin: 50% 100%;
		animation: tt-plant-sway 3.4s ease-in-out infinite;
	}

	.tt-plant i:nth-child(1) {
		margin-left: -1.15rem;
		transform: rotate(-32deg);
		background: #4f9a55;
	}

	.tt-plant i:nth-child(2) {
		margin-left: -0.4rem;
		height: 2.5rem;
		animation-delay: -1.1s;
	}

	.tt-plant i:nth-child(3) {
		margin-left: 0.3rem;
		transform: rotate(30deg);
		background: #6bb86c;
		animation-delay: -0.5s;
	}

	@keyframes tt-plant-sway {
		0%,
		100% {
			rotate: -3deg;
		}
		50% {
			rotate: 4deg;
		}
	}

	.tt-bunny {
		position: absolute;
		z-index: 3;
		top: 1.3rem;
		left: 1.5rem;
		width: 5rem;
		height: 5rem;
	}

	.tt-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tt-bunny.hop {
		animation: tt-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes tt-bunny-hop {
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

	/* ── Framed surface card ──────────────────────────────────────────────── */
	.tt-card {
		position: relative;
		z-index: 2;
		width: 10.6rem;
		height: 10.6rem;
		margin: 0 auto;
		padding: 0.55rem;
		border-radius: 1.25rem;
		border: 3px solid #d9b27f;
		background: #fffaf0;
		box-shadow:
			0 0.35rem 0.7rem rgba(120, 74, 32, 0.2),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.tt-card.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.7rem rgba(120, 74, 32, 0.2);
	}

	.tt-card-badge {
		position: absolute;
		top: -0.6rem;
		right: -0.55rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		animation: tt-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes tt-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.45) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── Material mats ────────────────────────────────────────────────────── */
	.tt-mats {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		width: min(100%, 30rem);
		margin: 0.85rem auto 0;
	}

	.tt-mat {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		min-height: 5.6rem;
		min-width: 0;
		padding: 0.5rem 0.6rem;
		border-radius: 1.25rem;
		border: 3px solid #b98a54;
		background: linear-gradient(180deg, #fff6e6, #f3dfc0);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.22);
		text-align: left;
		cursor: pointer;
		color: inherit;
		font: inherit;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.tt-mat:disabled {
		cursor: default;
	}

	.tt-mat.rough {
		border-color: #9a6a3a;
		background:
			radial-gradient(circle at 18% 28%, rgba(122, 78, 36, 0.2) 0 2px, transparent 2.6px) 0 0 /
				0.6rem 0.6rem,
			linear-gradient(180deg, #f6e3c4, #e6c391);
		color: #5d3714;
	}

	.tt-mat.smooth {
		border-color: #6aa3c8;
		background: linear-gradient(135deg, #f2fbff, #cfeafa 55%, #e9f7ff);
		color: #224c6c;
	}

	.tt-swatch {
		position: relative;
		flex: none;
		display: block;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 0.9rem;
		overflow: hidden;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.tt-mat.rough .tt-swatch {
		background:
			radial-gradient(circle at 22% 30%, rgba(104, 62, 24, 0.5) 0 2px, transparent 2.6px) 0 0 /
				0.52rem 0.52rem,
			radial-gradient(circle at 70% 64%, rgba(255, 240, 214, 0.55) 0 2px, transparent 2.6px) 0
				0.26rem / 0.66rem 0.66rem,
			linear-gradient(180deg, #e6bd86, #b97e3f);
		border: 2px solid #8a5726;
	}

	.tt-mat.smooth .tt-swatch {
		background:
			linear-gradient(
				115deg,
				transparent 0 28%,
				rgba(255, 255, 255, 0.78) 34% 42%,
				transparent 48%
			),
			radial-gradient(circle at 26% 22%, rgba(255, 255, 255, 0.85) 0 12%, transparent 32%),
			linear-gradient(150deg, #dff2fd 0%, #a9d8f5 52%, #8cc4e8 100%);
		border: 2px solid #5b9cc4;
	}

	.tt-word {
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.15;
	}

	.tt-mat.good .tt-swatch {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.tt-mat.wrong .tt-swatch {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.tt-mat.good {
		z-index: 5;
		animation: tt-mat-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tt-mat.wrong {
		z-index: 5;
		animation: tt-wobble 420ms ease-in-out 1;
	}

	.tt-mat.hint {
		animation: tt-hint-pulse 1.1s ease-in-out infinite;
	}

	@keyframes tt-mat-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes tt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes tt-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.2rem rgba(245, 166, 35, 0.75),
				0 0.3rem 0.5rem rgba(80, 45, 15, 0.22);
		}
		50% {
			box-shadow:
				0 0 0 0.36rem rgba(245, 166, 35, 0.35),
				0 0.3rem 0.5rem rgba(80, 45, 15, 0.22);
		}
	}

	.tt-tick {
		position: absolute;
		top: -0.55rem;
		right: -0.5rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: tt-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tt-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.tt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: tt-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.tt-spark:nth-child(2n) {
		background: #ffd166;
	}

	.tt-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes tt-spark-fly {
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

	.tt-feedback {
		margin: 0.1rem 0 0;
	}

	.tt-hint {
		margin-top: 0.75rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.tt-done {
		min-height: 0;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.9rem 0.7rem 1.1rem;
	}

	.tt-done::after {
		display: none;
	}

	.tt-win {
		position: relative;
		z-index: 3;
	}

	.tt-win-art {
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
		animation: tt-win-pop 460ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes tt-win-pop {
		from {
			opacity: 0;
			transform: scale(0.72) translateY(0.5rem);
		}
		to {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	.tt-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tt-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tt-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.tt-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.tt-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.85rem;
	}

	.tt-win .cheer {
		margin: 0 0 0.6rem;
	}

	.tt-finish {
		margin: 0 0 0.6rem;
		font-weight: 700;
		color: var(--ink);
	}

	/* ── Phone: keep a full round on screen, targets stay big ─────────────── */
	@media (max-width: 720px) {
		.tt-prompt {
			font-size: 1.5rem;
		}

		.tt-helper {
			font-size: 0.82rem;
		}

		.tt-stage {
			min-height: 19.6rem;
			padding: 1.05rem 0.55rem 0.8rem;
		}

		.tt-stage::after {
			height: 7.6rem;
		}

		.tt-bunny {
			top: 0.9rem;
			left: 0.55rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.tt-window {
			top: 0.85rem;
			right: 0.6rem;
			width: 3.2rem;
			height: 2.9rem;
			border-width: 0.22rem;
		}

		.tt-lamp {
			left: 34%;
			height: 1.6rem;
		}

		.tt-lamp i {
			left: -1.05rem;
			top: 1.5rem;
			width: 2.1rem;
			height: 1.05rem;
		}

		.tt-plant {
			display: none;
		}

		.tt-card {
			width: 8.4rem;
			height: 8.4rem;
			padding: 0.4rem;
			border-radius: 1rem;
		}

		.tt-mats {
			gap: 0.5rem;
			margin-top: 0.7rem;
		}

		.tt-mat {
			gap: 0.42rem;
			min-height: 4.8rem;
			padding: 0.4rem 0.45rem;
			border-radius: 1rem;
		}

		.tt-swatch {
			width: 2.2rem;
			height: 2.2rem;
			border-radius: 0.7rem;
		}

		.tt-word {
			font-size: 1.02rem;
		}

		.tt-win-cue {
			width: 3.9rem;
			height: 3.9rem;
		}

		.tt-win h2 {
			font-size: 1.6rem;
		}
	}

	/* ── Reduced motion: static scene, instant pip, holds/locks kept ──────── */
	.tt-stage.reduced *,
	.tt-stage.reduced *::before,
	.tt-stage.reduced *::after {
		animation: none !important;
		transition-duration: 0s !important;
		transition-delay: 0s !important;
	}

	.tt-stage.reduced .tt-burst {
		display: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.tt-wrap :global(.batch-scene-art),
		.tt-wrap :global(.batch-scene-art *),
		.tt-wrap :global(.idle-bob),
		.tt-wrap :global(.idle-sway) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.tt-wrap *,
		.tt-wrap *::before,
		.tt-wrap *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.tt-stage .tt-burst {
			display: none !important;
		}

		.tt-win-art,
		.tt-win-stars span {
			opacity: 1 !important;
			transform: none !important;
		}

		.tt-mat.good,
		.tt-mat.wrong,
		.tt-mat.hint,
		.tt-bunny.hop {
			transform: none !important;
		}
	}
</style>
