<script lang="ts">
	/**
	 * Wet or dry — Pond pads.
	 * A sunny pond with tall reeds, drifting clouds, dragonflies, lily pads and
	 * ripples. The scene picture sits taped on a wooden easel frame above two
	 * chunky pads — a water-droplet pad and a sun pad, in the shuffled wet/dry
	 * order. Tap a pad: on a right answer it glows honey, the frame hops, six
	 * sparks fly, Bunny hops and the round holds for 1040 ms while the current
	 * pip waits empty; on a wrong answer the pad wobbles coral for a 900 ms lock
	 * (misses counted, options ignored, no fail state). Rules stay in
	 * `wet-dry.ts`.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_WET_DRY_LEVEL,
		WET_DRY_ROUNDS,
		getWetDryLevel,
		pickRounds,
		type WetDryId,
		type WetDryRound
	} from '#lib/wet-dry.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WetDryArt from '#lib/components/WetDryArt.svelte';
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
	const STARS = [0, 1, 2];

	let rounds = $state<WetDryRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<WetDryId | null>(null);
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
	const config = $derived(getWetDryLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const phase = $derived(won ? 'done' : 'answer');
	const roundCount = $derived(rounds?.length ?? WET_DRY_ROUNDS);
	const boardNumber = $derived(won ? roundCount : roundIndex + 1);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/wet-dry', { locale }));
	const nextHref = $derived(localizeHref(`/play/wet-dry/${levelNumber + 1}`, { locale }));

	function labelFor(value: WetDryId): string {
		return value === 'wet' ? m.wetdry_wet() : m.wetdry_dry();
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
		picked = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		const dealt = pickRounds(config);
		rounds = dealt;
		roundIndex = 0;
		pips = Array.from({ length: dealt.length }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = [false, false, false];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['wet-dry'].cleared, levelNumber);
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
		if (won || rounds === null || current === null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: WetDryId): void {
		if (!alive || won || current === null || feedback !== null) return;
		poke();
		if (value === current.answer) {
			clearRoundTimers();
			const snapshot = rounds;
			const roundAt = roundIndex;
			const lastRound = snapshot !== null && roundAt + 1 >= snapshot.length;
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				picked = null;
				feedback = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'wet-dry', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.wetdry_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="wd-prompt">…</p>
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
		<div class="wd-wrap" class:reduced>
			{#if !won && current}
				<div class="game-top">
					<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
					<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
				</div>
				<p class="wd-prompt">{m.wetdry_prompt()}</p>
				<p class="wd-hint">{m.wetdry_pond_hint()}</p>
				<div class="pips wd-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip wd-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
			{/if}

			{#if won && !reduced}
				<Confetti />
			{/if}

			<div
				class="wd-stage pd-stage"
				data-mechanic="A"
				data-phase={phase}
				data-board={boardNumber}
				data-level={levelNumber}
				data-scene={won ? '' : (current?.scene ?? '')}
				data-answer={won ? '' : (current?.answer ?? '')}
				data-options={won ? '' : (current?.options.join(',') ?? '')}
				data-feedback={won ? '' : (feedback ?? '')}
				data-picked={won ? '' : (picked ?? '')}
			>
				{#if won}
					<div class="win wd-win">
						<div class="wd-win-art" aria-hidden="true">
							<span class="wd-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="wd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<div class="wd-win-stars" aria-hidden="true">
							{#each STARS as star (star)}
								<span>★</span>
							{/each}
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						{#if levelNumber >= MAX_WET_DRY_LEVEL}
							<p class="wd-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_WET_DRY_LEVEL}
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
						<div class="pd-scene" aria-hidden="true">
							<span class="pd-sun"></span>
							<span class="pd-cloud pd-cloud-1"></span>
							<span class="pd-cloud pd-cloud-2"></span>
							<span class="pd-hill pd-hill-1"></span>
							<span class="pd-hill pd-hill-2"></span>
							<span class="pd-grass"></span>
							<span class="pd-water"></span>
							<span class="pd-ripple pd-ripple-1"></span>
							<span class="pd-ripple pd-ripple-2"></span>
							<span class="pd-ripple pd-ripple-3"></span>
							<span class="pd-lily pd-lily-1"></span>
							<span class="pd-lily pd-lily-2"></span>
							<span class="pd-reed pd-reed-1"></span>
							<span class="pd-reed pd-reed-2"></span>
							<span class="pd-reed pd-reed-3"></span>
							<span class="pd-dragonfly pd-dragonfly-1"></span>
							<span class="pd-dragonfly pd-dragonfly-2"></span>
						</div>
						<div class="pd-top">
							<div class="pd-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="pd-lotus pd-lotus-1" aria-hidden="true"></span>
							<span class="pd-lotus pd-lotus-2" aria-hidden="true"></span>
						</div>
						<div class="pd-frame" class:good={feedback === 'correct'} data-frame="pond">
							<span class="pd-tape pd-tape-l" aria-hidden="true"></span>
							<span class="pd-tape pd-tape-r" aria-hidden="true"></span>
							<div class="pd-art" data-scene={current.scene} aria-hidden="true">
								<WetDryArt scene={current.scene} />
							</div>
						</div>
						<div class="pd-pads" role="group" aria-label={m.wetdry_prompt()}>
							{#each current.options as option, index (option)}
								{@const good = feedback === 'correct' && option === current.answer}
								{@const bad = feedback === 'wrong' && option === picked}
								{@const hinted = hintsVisible && stage === 2 && option === current.answer}
								<button
									type="button"
									class="wd-opt pd-pad"
									class:good
									class:wrong={bad}
									class:hint={hinted}
									data-option={option}
									data-index={index}
									data-side={index === 0 ? 'left' : 'right'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="pd-pad-icon" aria-hidden="true">
										{#if option === 'wet'}<span class="wd-drop"></span>{:else}<span
												class="wd-sunicon"
											></span>{/if}
									</span>
									<span class="pd-pad-word">{labelFor(option)}</span>
									{#if good && !reduced}
										<span class="wd-burst pd-burst" aria-hidden="true">
											{#each SPARKS as spark, sparkIndex (sparkIndex)}
												<i
													class="wd-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					{/key}
				{/if}
			</div>

			{#if !won && current}
				<p
					class="feedback wd-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				{#if hintsVisible}
					<div class="hint-box wd-hintbox">
						{#if stage === 1}
							{m.wetdry_pond_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</div>
{/if}

<style>
	.wd-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.wd-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.wd-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.wd-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.45rem 0 0.45rem;
	}

	.wd-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgb(255, 250, 240);
		border: 2px dashed rgb(217, 178, 124);
		transition:
			background-color 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.wd-pip.full {
		background: rgb(255, 214, 110);
		border: 2px solid #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.2);
		transform: scale(1.08);
	}

	.wd-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2.2rem;
		font-size: 1.4rem;
	}

	.wd-hintbox {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + option mechanics ──────────────────────────────────── */
	.wd-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.wd-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.35rem;
	}

	.wd-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		font-family: inherit;
	}

	.wd-opt:focus-visible {
		outline: 3px solid #3f93d4;
		outline-offset: 2px;
	}

	.wd-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.wd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: wd-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.wd-spark:nth-child(2n) {
		background: #ffd166;
	}

	.wd-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes wd-spark-fly {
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

	@keyframes wd-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes wd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes wd-bunny-hop {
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

	@keyframes wd-sun-pulse {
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

	@keyframes wd-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	/* ── Shared option icons (droplet for wet, sun for dry) ───────────────── */
	.wd-drop {
		position: relative;
		flex: none;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		margin: 0.12rem 0.16rem 0 0;
		border-radius: 0 50% 50% 50%;
		background: linear-gradient(150deg, #a6dcfa, #3f93d4 72%);
		transform: rotate(45deg);
		box-shadow: inset -0.16rem -0.16rem 0 rgba(20, 80, 130, 0.22);
	}

	.wd-drop::after {
		content: '';
		position: absolute;
		left: 30%;
		top: 34%;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.72);
	}

	.wd-sunicon {
		flex: none;
		display: block;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff4b8, #f5a623 68%, #e08a12);
		box-shadow:
			0 0 0 0.22rem #ffd166,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3);
	}

	/* ── Bunny wrapper ────────────────────────────────────────────────────── */
	.pd-bunny {
		position: absolute;
		z-index: 4;
	}

	.pd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-bunny.hop {
		animation: wd-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.wd-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.wd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 3px dashed rgb(201, 143, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.wd-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.4rem;
		color: #f5a623;
		font-size: 1.4rem;
		line-height: 1;
	}

	.wd-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.wd-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.8rem;
	}

	.wd-finish {
		margin: 0.4rem 0 0;
		font-weight: 800;
		color: #7a4a12;
	}

	/* ── Pond pads (pd-) ──────────────────────────────────────────────────── */
	.pd-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 18%,
			#d2edff 34%,
			#bfe4fb 46%,
			#86c8ec 56%,
			#5aa6d2 76%,
			#458fbd 100%
		);
		padding: 0.4rem 0.7rem 0.95rem;
	}

	.pd-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pd-sun {
		position: absolute;
		top: 0.65rem;
		right: 2.1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 1.7rem rgba(255, 210, 74, 0.7);
		animation: wd-sun-pulse 3.6s ease-in-out infinite;
	}

	.pd-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.32rem 0 -0.2rem #ffffff,
			-1.05rem 0.32rem 0 -0.3rem #ffffff;
		animation: wd-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pd-cloud-1 {
		top: 1rem;
		left: 24%;
	}

	.pd-cloud-2 {
		top: 2.3rem;
		left: 46%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pd-hill-1 {
		top: 2.6rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: #b4dd8c;
	}

	.pd-hill-2 {
		top: 2.2rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: #9fd175;
	}

	.pd-grass {
		position: absolute;
		top: 5.15rem;
		left: 0;
		right: 0;
		height: 1.4rem;
		background: linear-gradient(#8fc46e, #7ab15c);
	}

	.pd-water {
		position: absolute;
		top: 6.4rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, rgba(160, 220, 248, 0.9), rgba(70, 143, 189, 0.1) 40%);
	}

	.pd-ripple {
		position: absolute;
		width: 3rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.6);
		animation: pd-ripple 3.4s ease-out infinite;
	}

	.pd-ripple-1 {
		left: 11%;
		top: 7.7rem;
	}

	.pd-ripple-2 {
		right: 9%;
		top: 8.7rem;
		animation-delay: -1.2s;
	}

	.pd-ripple-3 {
		right: 18%;
		bottom: 2.6rem;
		animation-delay: -2.1s;
	}

	@keyframes pd-ripple {
		0% {
			transform: scale(0.4);
			opacity: 0.85;
		}
		100% {
			transform: scale(1.5);
			opacity: 0;
		}
	}

	.pd-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 40% 35%, #8ccf72, #4c9a50);
		box-shadow: inset 0 -0.14rem 0 rgba(20, 70, 30, 0.22);
	}

	.pd-lily-1 {
		left: 5%;
		top: 11.3rem;
	}

	.pd-lily-2 {
		right: 5%;
		top: 13.2rem;
		width: 1.8rem;
	}

	.pd-reed {
		position: absolute;
		width: 0.28rem;
		height: 4.4rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #6aa85a, #3f7f46);
		transform-origin: bottom center;
		z-index: 1;
	}

	.pd-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.35rem;
		width: 0.56rem;
		height: 1.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b07a45, #855227);
		transform: translateX(-50%);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.25);
	}

	.pd-reed-1 {
		left: 0.85rem;
		top: 8.7rem;
		transform: rotate(-6deg);
	}

	.pd-reed-2 {
		left: 1.95rem;
		top: 9.6rem;
		height: 3.6rem;
		transform: rotate(6deg);
	}

	.pd-reed-3 {
		right: 1rem;
		top: 9.1rem;
		height: 4rem;
		transform: rotate(7deg);
	}

	.pd-dragonfly {
		position: absolute;
		z-index: 2;
		width: 0.5rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #3f86b4;
		animation: pd-dragonfly-flutter 3.2s ease-in-out infinite;
	}

	.pd-dragonfly::before,
	.pd-dragonfly::after {
		content: '';
		position: absolute;
		top: 0.08rem;
		width: 1.05rem;
		height: 0.46rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.78);
		border: 1px solid rgba(90, 150, 200, 0.5);
	}

	.pd-dragonfly::before {
		right: 68%;
		transform-origin: right center;
		transform: rotate(-18deg);
	}

	.pd-dragonfly::after {
		left: 68%;
		transform-origin: left center;
		transform: rotate(18deg);
	}

	.pd-dragonfly-1 {
		top: 1.15rem;
		left: 27%;
	}

	.pd-dragonfly-2 {
		top: 3.2rem;
		right: 18%;
		animation-delay: -1.4s;
		animation-duration: 3.9s;
	}

	@keyframes pd-dragonfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		35% {
			transform: translate(0.55rem, -0.35rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.3rem, -0.55rem) rotate(-4deg);
		}
	}

	.pd-top {
		position: relative;
		z-index: 3;
		height: 4.9rem;
	}

	.pd-bunny {
		top: 0.55rem;
		left: 1.05rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.pd-lotus {
		position: absolute;
		width: 1.25rem;
		height: 0.7rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #ffc2d1, #f48ca6);
		box-shadow: 0 0.1rem 0.2rem rgba(120, 60, 80, 0.2);
		z-index: 2;
	}

	.pd-lotus-1 {
		top: 4.35rem;
		right: 19%;
	}

	.pd-lotus-2 {
		top: 4.4rem;
		right: 13%;
		width: 0.95rem;
		height: 0.55rem;
		background: linear-gradient(180deg, #fff3c4, #ffd166);
	}

	.pd-frame {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 0 auto;
		padding: 0.45rem;
		border-radius: 1.25rem;
		background: linear-gradient(180deg, #fffaf0, #f7e6c8);
		border: 3px solid #b97c42;
		box-shadow:
			0 0.38rem 0 #8f5b28,
			0 0.85rem 1.2rem rgba(30, 80, 110, 0.28);
		transition: transform 180ms ease;
	}

	.pd-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0.38rem 0 #c4841a,
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.55);
		animation: pd-frame-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes pd-frame-hop {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) rotate(-2deg) scale(1.04);
		}
		68% {
			transform: translateY(0.08rem) rotate(1.2deg) scale(1.01);
		}
		100% {
			transform: translateY(-0.14rem) rotate(0deg) scale(1.02);
		}
	}

	.pd-tape {
		position: absolute;
		top: -0.62rem;
		width: 2.3rem;
		height: 0.88rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(
			45deg,
			rgba(245, 166, 35, 0.88) 0 0.34rem,
			rgba(255, 214, 130, 0.88) 0.34rem 0.68rem
		);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.18);
		z-index: 4;
	}

	.pd-tape-l {
		left: -1.05rem;
		transform: rotate(-32deg);
	}

	.pd-tape-r {
		right: -1.05rem;
		transform: rotate(32deg);
	}

	.pd-art {
		width: 9.6rem;
		height: 9.6rem;
		border-radius: 0.8rem;
		overflow: hidden;
		background: #ffffff;
		box-shadow: inset 0 0 0.2rem rgba(0, 0, 0, 0.18);
	}

	.pd-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-pads {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 29rem;
		margin: 0.95rem auto 0;
	}

	.pd-pad {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-height: 5.1rem;
		padding: 0.5rem 0.6rem;
		border-radius: 1.25rem;
		border: 3px solid;
		font-weight: 800;
		font-size: clamp(1.15rem, 5vw, 1.5rem);
		line-height: 1.1;
		cursor: pointer;
		transition: transform 160ms ease;
	}

	.pd-pad[data-option='wet'] {
		background: linear-gradient(180deg, #f2faff, #bfe2fa);
		border-color: #6cb4e8;
		color: #1f5f8f;
		box-shadow:
			0 0.32rem 0 #8cc2ea,
			0 0.5rem 0.9rem rgba(30, 80, 120, 0.2);
	}

	.pd-pad[data-option='dry'] {
		background: linear-gradient(180deg, #fffaea, #ffe2a0);
		border-color: #e8a93a;
		color: #855214;
		box-shadow:
			0 0.32rem 0 #e2b25a,
			0 0.5rem 0.9rem rgba(130, 90, 20, 0.2);
	}

	.pd-pad:hover:not(:disabled) {
		transform: translateY(-2px) scale(1.015);
	}

	.pd-pad:active:not(:disabled) {
		transform: translateY(2px);
	}

	.pd-pad:disabled {
		cursor: default;
	}

	.pd-pad-icon {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		flex: none;
	}

	.pd-pad-word {
		white-space: nowrap;
	}

	.pd-pad.good {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f4fff5, #c9efb4);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: wd-opt-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pd-pad.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #ffd3ce);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: wd-wobble 420ms ease-in-out 1;
	}

	.pd-pad.hint {
		border-color: #f5a623;
		box-shadow:
			0 0.32rem 0 #c4841a,
			0 0 0 0.26rem rgba(245, 166, 35, 0.36),
			0 0 1rem rgba(245, 166, 35, 0.55);
		animation: pd-hint 1.2s ease-in-out infinite;
	}

	@keyframes pd-hint {
		0%,
		100% {
			box-shadow:
				0 0.32rem 0 #c4841a,
				0 0 0 0.26rem rgba(245, 166, 35, 0.36),
				0 0 1rem rgba(245, 166, 35, 0.55);
		}
		50% {
			box-shadow:
				0 0.32rem 0 #c4841a,
				0 0 0 0.42rem rgba(245, 166, 35, 0.5),
				0 0 1.5rem rgba(245, 166, 35, 0.78);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.card {
			padding: 0.75rem 0.9rem;
		}

		.btn.back-link {
			margin-bottom: 0.35rem;
			padding-top: 0.55rem;
			padding-bottom: 0.55rem;
		}

		.wd-prompt {
			margin-top: 0.3rem;
			font-size: 1.25rem;
		}

		.wd-hint {
			margin-top: 0.15rem;
			font-size: 0.8rem;
			line-height: 1.25;
		}

		.wd-pips {
			margin: 0.3rem 0;
		}

		.wd-feedback {
			margin-top: 0.3rem;
			min-height: 2rem;
			font-size: 1.3rem;
			line-height: 1.15;
		}

		.wd-hintbox {
			margin-top: 0.5rem;
			padding: 0.6rem 0.8rem;
			font-size: 1.05rem;
		}

		.wd-stage {
			margin-top: 0.4rem;
			border-radius: 1.15rem;
		}

		.pd-stage {
			padding: 0.25rem 0.45rem 0.5rem;
		}

		.pd-top {
			height: 3.5rem;
		}

		.pd-bunny {
			top: 0.2rem;
			left: 0.55rem;
			width: 3rem;
			height: 3rem;
		}

		.pd-sun {
			top: 0.6rem;
			right: 1.1rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.pd-cloud-1 {
			top: 1rem;
			left: 26%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.pd-cloud-2 {
			top: 2.2rem;
			left: 48%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.pd-grass {
			top: 4.35rem;
		}

		.pd-water {
			top: 5.4rem;
		}

		.pd-hill-1 {
			top: 2.3rem;
			height: 3.2rem;
		}

		.pd-hill-2 {
			top: 2rem;
			height: 3.5rem;
		}

		.pd-reed-1 {
			left: 0.5rem;
			top: 7.2rem;
			height: 3.6rem;
		}

		.pd-reed-2 {
			left: 1.2rem;
			top: 8rem;
			height: 2.8rem;
		}

		.pd-reed-3 {
			right: 0.55rem;
			top: 7.5rem;
			height: 3.3rem;
		}

		.pd-lily-1 {
			left: 4%;
			top: 8.9rem;
		}

		.pd-lily-2 {
			right: 4%;
			top: 10.1rem;
		}

		.pd-ripple-1 {
			left: 10%;
			top: 6.4rem;
		}

		.pd-ripple-2 {
			right: 8%;
			top: 7.2rem;
		}

		.pd-dragonfly-1 {
			top: 1.1rem;
			left: 35%;
		}

		.pd-dragonfly-2 {
			top: 2.6rem;
			right: 24%;
		}

		.pd-frame {
			padding: 0.36rem;
			border-radius: 1.05rem;
		}

		.pd-art {
			width: 7.4rem;
			height: 7.4rem;
		}

		.pd-tape {
			width: 1.9rem;
			height: 0.75rem;
			top: -0.55rem;
		}

		.pd-tape-l {
			left: -0.85rem;
		}

		.pd-tape-r {
			right: -0.85rem;
		}

		.pd-lotus-1 {
			top: 3.65rem;
			right: 17%;
		}

		.pd-lotus-2 {
			top: 3.7rem;
			right: 11%;
		}

		.pd-pads {
			gap: 0.55rem;
			margin-top: 0.55rem;
		}

		.pd-pad {
			min-height: 4.05rem;
			gap: 0.4rem;
			padding: 0.4rem 0.35rem;
			border-radius: 1.05rem;
		}

		.pd-pad-icon {
			width: 1.55rem;
			height: 1.55rem;
		}

		.pd-pad-icon .wd-drop {
			width: 1.15rem;
			height: 1.15rem;
			margin-right: 0.1rem;
		}

		.pd-pad-icon .wd-sunicon {
			width: 1.1rem;
			height: 1.1rem;
			box-shadow:
				0 0 0 0.16rem #ffd166,
				0 0 0 0.3rem rgba(245, 166, 35, 0.3);
		}

		.wd-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.wd-win h2 {
			font-size: 1.55rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.wd-wrap.reduced .pd-sun,
	.wd-wrap.reduced .pd-cloud,
	.wd-wrap.reduced .pd-dragonfly,
	.wd-wrap.reduced .pd-ripple,
	.wd-wrap.reduced .pd-bunny.hop,
	.wd-wrap.reduced .pd-frame,
	.wd-wrap.reduced .pd-frame.good,
	.wd-wrap.reduced .pd-pad,
	.wd-wrap.reduced .pd-pad.hint,
	.wd-wrap.reduced .wd-pip,
	.wd-wrap.reduced .wd-spark,
	.wd-wrap.reduced :global(.idle-bob),
	.wd-wrap.reduced :global(.idle-pulse),
	.wd-wrap.reduced :global(.idle-drift),
	.wd-wrap.reduced :global(.idle-sway),
	.wd-wrap.reduced :global(.idle-shine) {
		animation: none !important;
		transition: none !important;
	}

	.wd-wrap.reduced .wd-burst {
		display: none !important;
	}

	.wd-wrap.reduced .pd-bunny.hop,
	.wd-wrap.reduced .pd-frame.good,
	.wd-wrap.reduced .pd-pad.good,
	.wd-wrap.reduced .pd-pad.wrong {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.wd-wrap .pd-sun,
		.wd-wrap .pd-cloud,
		.wd-wrap .pd-dragonfly,
		.wd-wrap .pd-ripple,
		.wd-wrap .pd-bunny.hop,
		.wd-wrap .pd-frame,
		.wd-wrap .pd-frame.good,
		.wd-wrap .pd-pad,
		.wd-wrap .pd-pad.hint,
		.wd-wrap .wd-pip,
		.wd-wrap .wd-spark,
		.wd-wrap :global(.idle-bob),
		.wd-wrap :global(.idle-pulse),
		.wd-wrap :global(.idle-drift),
		.wd-wrap :global(.idle-sway),
		.wd-wrap :global(.idle-shine) {
			animation: none !important;
			transition: none !important;
		}

		.wd-wrap .wd-burst {
			display: none !important;
		}

		.wd-wrap .pd-bunny.hop,
		.wd-wrap .pd-frame.good,
		.wd-wrap .pd-pad.good,
		.wd-wrap .pd-pad.wrong {
			transform: none !important;
		}
	}
</style>
