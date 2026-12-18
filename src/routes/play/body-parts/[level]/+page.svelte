<script lang="ts">
	/**
	 * Body parts — Sunlit clinic poster.
	 * A friendly realistic 3D kid sticker waits on a washi-taped poster in a
	 * sunlit check-up room. Tap the body part named in the question right on
	 * the sticker: a green ring, a happy hop, star sparks and honey
	 * check-stamp pips reward the find; a wrong part wobbles coral and locks
	 * briefly.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		BODY_ROUNDS,
		MAX_BODY_LEVEL,
		getBodyLevel,
		pickRounds,
		type BodyPartId,
		type BodyRound
	} from '#lib/body-parts.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BodyArt from '#lib/components/BodyArt.svelte';
	import { playSfx } from '#lib/sound.js';
	import CheckupFigure from './CheckupFigure.svelte';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const HOLD_MS = 820;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	/** Sparkle anchor points in % of the 236×512 sticker box. */
	const PART_SPOTS: Record<BodyPartId, { x: number; y: number }> = {
		head: { x: 48.3, y: 10.5 },
		eye: { x: 39.8, y: 17.8 },
		nose: { x: 48.3, y: 20.3 },
		mouth: { x: 48.3, y: 23.0 },
		ear: { x: 28.0, y: 18.8 },
		arm: { x: 80.5, y: 49.8 },
		hand: { x: 88.6, y: 61.7 },
		leg: { x: 62.7, y: 78.1 },
		foot: { x: 72.5, y: 91.2 },
		tummy: { x: 48.3, y: 45.9 }
	};

	let rounds = $state<BodyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongPart = $state<BodyPartId | null>(null);
	let rightPart = $state<BodyPartId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getBodyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const markPart = $derived(
		feedback === 'wrong'
			? wrongPart
			: feedback === 'correct'
				? rightPart
				: stage === 2
					? (current?.answer ?? null)
					: null
	);
	const markKind = $derived(
		feedback === 'wrong'
			? 'wrong'
			: feedback === 'correct'
				? 'correct'
				: stage === 2
					? 'hint'
					: null
	);
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const promptText = $derived(current ? m.body_prompt({ part: labelFor(current.answer) }) : '');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/body-parts', { locale }));
	const nextHref = $derived(localizeHref(`/play/body-parts/${levelNumber + 1}`, { locale }));

	function labelFor(part: BodyPartId): string {
		if (part === 'head') return m.body_head();
		if (part === 'eye') return m.body_eye();
		if (part === 'nose') return m.body_nose();
		if (part === 'mouth') return m.body_mouth();
		if (part === 'ear') return m.body_ear();
		if (part === 'arm') return m.body_arm();
		if (part === 'hand') return m.body_hand();
		if (part === 'leg') return m.body_leg();
		if (part === 'foot') return m.body_foot();
		return m.body_tummy();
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
		feedback = null;
		wrongPart = null;
		rightPart = null;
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
		pips = Array.from({ length: BODY_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongPart = null;
		rightPart = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: BODY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		feedback = null;
		wrongPart = null;
		rightPart = null;
		const cleared = loadProgress(localStorage)['body-parts'].cleared;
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
		if (won || rounds === null || busy) return;
		manualHints += 1;
		poke();
	}

	function tapPart(part: BodyPartId): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		if (part === current.answer) {
			wrongPart = null;
			rightPart = part;
			feedback = 'correct';
			playSfx('correct');
			clearHoldTimer();
			const snapshot = rounds;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				rightPart = null;
				wrongPart = null;
				if (!snapshot) return;
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'body-parts', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
					startRound();
				}
			}, HOLD_MS);
		} else {
			rightPart = null;
			wrongPart = part;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongPart = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet burst(part: BodyPartId)}
	<span
		class="bp-burst"
		style={`left:${PART_SPOTS[part].x}%; top:${PART_SPOTS[part].y}%;`}
		aria-hidden="true"
	>
		{#each SPARKS as spark, index (index)}
			<i
				class="bp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.body_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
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
			{#if current}
				<div class="bp-stage-wrap">
					<p class="bp-prompt">{promptText}</p>
					<p class="bp-help-line">{m.body_poster_help()}</p>
					<div class="bp-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>

					<div class="bp-stage" data-feedback={feedback ?? ''} data-round={roundIndex + 1}>
						<span class="bp-sunbeam" aria-hidden="true"></span>
						<span class="bp-cross" aria-hidden="true"></span>
						<span class="bp-chart" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
						<span class="bp-plant" aria-hidden="true">
							<i class="pot"></i>
							<i class="leaf l1"></i>
							<i class="leaf l2"></i>
							<i class="leaf l3"></i>
						</span>
						<span class="bp-shelf" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="bp-poster-frame">
							<span class="bp-tape t1" aria-hidden="true"></span>
							<span class="bp-tape t2" aria-hidden="true"></span>
							<div class="bp-figure-wrap">
								<CheckupFigure
									{markPart}
									{markKind}
									{look}
									interactive={feedback === null && !won}
									onpart={tapPart}
									alt={m.body_name()}
								/>
								{#if feedback === 'correct' && rightPart}{@render burst(rightPart)}{/if}
							</div>
							<span class="bp-frame-star s1" aria-hidden="true">★</span>
							<span class="bp-frame-star s2" aria-hidden="true">★</span>
						</div>
					</div>

					<p
						class="feedback bp-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1}
						<div class="hint-box bp-hint">
							{#if stage === 1}
								{m.body_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="bp-win-art" aria-hidden="true"><BodyArt /></div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="bp-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_BODY_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_BODY_LEVEL}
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
	.bp-stage-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.bp-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.bp-help-line {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	.bp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.28rem 0.45rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.bp-pip {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.7rem;
		border-radius: 0.5rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
	}

	.bp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: rotate(-3deg) scale(1.04);
	}

	.bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.95rem;
		font-weight: 900;
	}

	.bp-stage {
		position: relative;
		padding: 1.3rem 1rem 1.1rem;
		border-radius: 1.35rem;
		border: 1px solid #bfdccf;
		background:
			radial-gradient(circle at 15% 12%, #fff7df 0%, transparent 42%),
			linear-gradient(180deg, #d8efe6 0%, #e9f6ee 55%, #f5ecda 100%);
		overflow: hidden;
		box-sizing: border-box;
	}

	.bp-stage::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.55rem;
		background: repeating-linear-gradient(90deg, #e2c69b 0 1.1rem, #f3e2c4 1.1rem 2.2rem);
		opacity: 0.7;
		pointer-events: none;
	}

	.bp-sunbeam {
		position: absolute;
		top: -28%;
		right: -10%;
		width: 58%;
		height: 150%;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.55), transparent 62%);
		transform: rotate(12deg);
		pointer-events: none;
		z-index: 0;
	}

	.bp-cross {
		position: absolute;
		left: 1.3rem;
		top: 1.1rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.8rem;
		background: #fffdf7;
		border: 2px solid #bfdccf;
		box-shadow: 0 0.22rem 0 rgba(70, 110, 90, 0.16);
		z-index: 0;
	}

	.bp-cross::before,
	.bp-cross::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		background: #4f9f8a;
		border-radius: 999px;
		transform: translate(-50%, -50%);
	}

	.bp-cross::before {
		width: 0.55rem;
		height: 1.35rem;
	}

	.bp-cross::after {
		width: 1.35rem;
		height: 0.55rem;
	}

	.bp-chart {
		position: absolute;
		right: 1.3rem;
		top: 0.9rem;
		bottom: 2rem;
		width: 1.35rem;
		border-radius: 0.5rem;
		background: #fffdf7;
		border: 2px solid #cfe4d7;
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		align-items: flex-start;
		padding: 0.3rem 0;
		z-index: 0;
	}

	.bp-chart i {
		display: block;
		width: 100%;
		height: 2px;
		background: #e0ac3e;
		opacity: 0.7;
	}

	.bp-chart i:nth-child(even) {
		width: 55%;
	}

	.bp-plant {
		position: absolute;
		left: 1.25rem;
		bottom: 1.55rem;
		width: 4rem;
		height: 4.2rem;
		z-index: 0;
		pointer-events: none;
	}

	.bp-plant .pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 2.2rem;
		height: 1.55rem;
		border-radius: 0.32rem 0.32rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.25);
	}

	.bp-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.25rem;
		width: 1rem;
		height: 2.2rem;
		border-radius: 999px 999px 0.38rem 0.38rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.bp-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}
	.bp-plant .l2 {
		height: 2.55rem;
		transform: translateX(-50%) rotate(0deg);
	}
	.bp-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.bp-shelf {
		position: absolute;
		right: 1.3rem;
		bottom: 1.7rem;
		width: 4.2rem;
		height: 1.9rem;
		display: flex;
		align-items: flex-end;
		gap: 0.22rem;
		border-bottom: 0.24rem solid #c79c6a;
		padding: 0 0.25rem;
		z-index: 0;
	}

	.bp-shelf i {
		display: block;
		border-radius: 0.22rem 0.22rem 0 0;
	}

	.bp-shelf i:nth-child(1) {
		width: 0.95rem;
		height: 1.3rem;
		background: #f4a3a3;
	}
	.bp-shelf i:nth-child(2) {
		width: 1.2rem;
		height: 0.95rem;
		background: #8ec9ec;
	}
	.bp-shelf i:nth-child(3) {
		width: 0.8rem;
		height: 1.45rem;
		background: #ffd66e;
	}

	.bp-poster-frame {
		position: relative;
		z-index: 1;
		width: min(22rem, 92%);
		margin: 0 auto;
		padding: 1rem 1rem 0.85rem;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 2px dashed #e7cfa9;
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 250, 240, 0.85),
			0 0.5rem 1.1rem rgba(90, 80, 50, 0.16);
	}

	.bp-poster-frame::before {
		content: '';
		position: absolute;
		inset: 0.45rem;
		border-radius: 0.75rem;
		border: 2px solid #f3e2c4;
		pointer-events: none;
	}

	.bp-tape {
		position: absolute;
		top: -0.55rem;
		width: 3.1rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		background: rgba(245, 197, 138, 0.82);
		box-shadow: 0 1px 2px rgba(90, 60, 30, 0.14);
		z-index: 3;
	}

	.bp-tape.t1 {
		left: 1.1rem;
		transform: rotate(-5deg);
	}
	.bp-tape.t2 {
		right: 1.1rem;
		transform: rotate(4deg);
	}

	.bp-figure-wrap {
		position: relative;
		z-index: 2;
		width: min(12.6rem, 90%);
		margin: 0 auto;
	}

	.bp-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 7;
		pointer-events: none;
	}

	.bp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: bp-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bp-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.bp-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes bp-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	.bp-frame-star {
		position: absolute;
		z-index: 3;
		color: #f5a623;
		font-size: 0.95rem;
		line-height: 1;
		opacity: 0.85;
		pointer-events: none;
	}

	.bp-frame-star.s1 {
		left: 0.85rem;
		top: 0.8rem;
		transform: rotate(-12deg);
	}
	.bp-frame-star.s2 {
		right: 0.85rem;
		bottom: 0.7rem;
		transform: rotate(14deg);
		font-size: 0.8rem;
	}

	.bp-feedback {
		margin: 0.55rem 0 0;
	}

	.bp-hint {
		margin-top: 0.85rem;
	}

	.bp-win-art {
		display: flex;
		justify-content: center;
		width: 9rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.55rem 0.45rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.bp-win-art :global(svg) {
		display: block;
		width: 6.4rem;
		height: auto;
	}

	.bp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.bp-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@media (max-width: 640px) {
		.bp-prompt {
			font-size: 1.65rem;
		}
		.bp-help-line {
			font-size: 0.88rem;
		}
		.bp-stage {
			padding: 0.9rem 0.55rem 0.8rem;
		}
		.bp-chart,
		.bp-plant,
		.bp-shelf,
		.bp-cross {
			display: none;
		}
		.bp-poster-frame {
			padding: 0.75rem 0.6rem 0.65rem;
		}
		.bp-figure-wrap {
			width: min(11rem, 86%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bp-pip {
			transition: none;
		}
		.bp-spark,
		.bp-burst {
			animation: none;
		}
		.bp-burst {
			display: none;
		}
	}
</style>
