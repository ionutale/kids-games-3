<script lang="ts">
	/**
	 * Hard or soft — Test mat.
	 * A sunny lab-garden table with Bunny as lab helper: the round's object
	 * sits framed in a card on a blue-striped test mat above two chunky word
	 * pads (Hard / Soft, in round option order). Tap the matching pad and the
	 * pad + card glow honey, the card hops, 6 sparks and a Bunny hop pop with
	 * "Yes!", the honey pip fills at the end of the 1040 ms hold and the level
	 * advances. A wrong tap wobbles coral with "Try again!" and a 900 ms lock,
	 * misses counted, no fail state. Stage-1 help explains hard vs soft,
	 * stage-2 highlights the answer pad with honey ("This one!").
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_HARD_SOFT_LEVEL,
		HARD_SOFT_ROUNDS,
		getHardSoftLevel,
		pickRounds,
		type HardSoftId,
		type HardSoftRound
	} from '#lib/hard-soft.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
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

	let rounds = $state<HardSoftRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: HARD_SOFT_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<HardSoftId | null>(null);
	let wrongValue = $state<HardSoftId | null>(null);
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
	const config = $derived(getHardSoftLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/hard-soft', { locale }));
	const nextHref = $derived(localizeHref(`/play/hard-soft/${levelNumber + 1}`, { locale }));

	function labelFor(value: HardSoftId): string {
		return value === 'hard' ? m.hardsoft_hard() : m.hardsoft_soft();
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
		pips = Array.from({ length: HARD_SOFT_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HARD_SOFT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage)['hard-soft'].cleared;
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

	function answer(value: HardSoftId): void {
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
					clearLevel(progress, 'hard-soft', levelNumber);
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.hardsoft_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="hs-prompt">…</p>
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
	<div class="card hs-card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current}
				<div class="hs-wrap">
					<div class="hs-ask">
						<p class="hs-prompt">{m.hardsoft_prompt()}</p>
						<p class="hs-helper">{m.hardsoft_mat_hint()}</p>
					</div>
					<div class="pips hs-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip hs-pip" class:full={done}></span>
						{/each}
					</div>

					{#key roundIndex}
						<div
							class="hs-stage tm-stage"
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
							<div class="tm-scene" aria-hidden="true">
								<span class="tm-sun"></span>
								<span class="tm-cloud tm-cloud-1"></span>
								<span class="tm-cloud tm-cloud-2"></span>
								<span class="tm-table"></span>
								<span class="tm-bubble tm-bubble-1"></span>
								<span class="tm-bubble tm-bubble-2"></span>
								<span class="tm-bubble tm-bubble-3"></span>
							</div>
							<div class="tm-bunny hs-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="tm-bench">
								<div
									class="tm-card"
									class:good={correct}
									class:wrong={wrongActive}
									class:hint-pulse={stage === 1}
								>
									<div class="tm-object hs-object" class:good={correct} class:wrong={wrongActive}>
										<BatchSceneArt game="hard-soft" scene={current.scene} />
									</div>
								</div>
								<div class="tm-mat" aria-hidden="true"></div>
							</div>
							<div class="tm-options hs-options" role="group" aria-label={m.hardsoft_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && choice === option}
									{@const missed = wrongActive && wrongValue === option}
									<button
										type="button"
										class="hs-option tm-option tm-option-{option}"
										class:good={chosen}
										class:wrong={missed}
										class:glow={stage === 2 && !busy && option === current.answer}
										data-option={option}
										data-index={index}
										disabled={busy}
										aria-label={labelFor(option)}
										onclick={() => answer(option)}
									>
										<span class="tm-icon tm-icon-{option}" aria-hidden="true"></span>
										<span class="tm-option-label">{labelFor(option)}</span>
										{#if chosen}
											<span class="hs-burst tm-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="hs-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/key}

					<p
						class="feedback hs-feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
					</p>
					{#if stage >= 1}
						<div class="hint-box hs-hint-box">
							{#if stage === 1}
								{m.hardsoft_mat_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="hs-prompt">…</p>
			{/if}
		{:else}
			{#if !reduced}<Confetti />{/if}
			<div class="win hs-win" data-phase="done">
				<div class="hs-win-art" aria-hidden="true">
					<span class="hs-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="hs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="hs-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_HARD_SOFT_LEVEL}
					<p class="hs-finish">{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_HARD_SOFT_LEVEL}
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
	.hs-card {
		padding: 1.05rem 1.15rem 0.9rem;
	}

	.hs-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.hs-ask {
		margin: 0.55rem auto 0.35rem;
		max-width: 34rem;
		text-align: center;
	}

	.hs-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.hs-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.hs-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.hs-pips .hs-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hs-pips .hs-pip.full {
		transform: scale(1.12);
	}

	.hs-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.hs-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		width: 100%;
		max-width: 30rem;
		margin-inline: auto;
	}

	.hs-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 0;
		min-height: 4.6rem;
		padding: 0.5rem 0.6rem;
		border: 3px solid transparent;
		border-radius: 1.25rem;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		animation: hs-option-idle 2.6s ease-in-out infinite;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease;
	}

	.hs-option:nth-child(2n) {
		animation-delay: -1.1s;
	}

	.hs-option:disabled {
		cursor: default;
	}

	.hs-option.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: hs-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hs-option.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.hs-option.glow {
		animation: hs-option-hint 1.1s ease-in-out infinite;
	}

	@keyframes hs-option-idle {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes hs-option-hop {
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
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes hs-option-hint {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.22rem) scale(1.03);
		}
	}

	@keyframes hs-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.hs-object {
		display: grid;
		place-items: center;
	}

	.hs-object :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.hs-object.good {
		animation: hs-object-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hs-object.wrong {
		animation: hs-wobble 420ms ease-in-out 1;
	}

	@keyframes hs-object-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	.hs-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.hs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: hs-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hs-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hs-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hs-spark-fly {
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

	.hs-feedback {
		margin-bottom: 0.1rem;
	}

	.hs-hint-box {
		margin-top: 0.85rem;
	}

	.hs-bunny {
		position: absolute;
		z-index: 3;
	}

	.hs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hs-bunny.hop {
		animation: hs-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hs-bunny-hop {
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

	@keyframes hs-sun-pulse {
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

	@keyframes hs-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hs-bubble-rise {
		0%,
		100% {
			transform: translateY(0) scale(1);
			opacity: 0.5;
		}
		50% {
			transform: translateY(-0.7rem) scale(1.08);
			opacity: 0.9;
		}
	}

	/* ── Test mat (tm-) ───────────────────────────────────────────────────── */
	.tm-stage {
		background: linear-gradient(180deg, #bfe6fb 0%, #e4f5ff 30%, #fdf1dc 58%, #f6ddb6 100%);
		padding: 0.4rem 0.7rem 0.95rem;
	}

	.tm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tm-sun {
		position: absolute;
		top: 0.65rem;
		right: 23%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: hs-sun-pulse 3.6s ease-in-out infinite;
	}

	.tm-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.25rem 0.32rem 0 -0.2rem #ffffff,
			-1.05rem 0.32rem 0 -0.3rem #ffffff;
		animation: hs-cloud-drift 11s ease-in-out infinite alternate;
	}

	.tm-cloud-1 {
		top: 1.15rem;
		left: 27%;
	}

	.tm-cloud-2 {
		top: 2.45rem;
		left: 51%;
		width: 2.9rem;
		height: 0.82rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tm-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 78, 34, 0.12) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #dba96b, #b97c42);
		box-shadow: inset 0 0.22rem 0 rgba(255, 240, 215, 0.55);
	}

	.tm-bubble {
		position: absolute;
		z-index: 2;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: radial-gradient(
			circle at 35% 30%,
			rgba(255, 255, 255, 0.85),
			rgba(160, 214, 240, 0.35)
		);
		box-shadow: inset 0 0 0.3rem rgba(255, 255, 255, 0.6);
		animation: hs-bubble-rise 3.2s ease-in-out infinite;
	}

	.tm-bubble-1 {
		top: 1.9rem;
		left: 31%;
		width: 0.75rem;
		height: 0.75rem;
	}

	.tm-bubble-2 {
		top: 0.95rem;
		right: 35%;
		width: 0.55rem;
		height: 0.55rem;
		animation-delay: -1.1s;
		animation-duration: 3.8s;
	}

	.tm-bubble-3 {
		top: 3.1rem;
		left: 63%;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: -2s;
		animation-duration: 4.2s;
	}

	.tm-bunny {
		top: 0.75rem;
		left: 1.2rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tm-bench {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 4.7rem;
	}

	.tm-card {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 8.6rem;
		height: 8.6rem;
		padding: 0.3rem;
		border-radius: 1.5rem;
		border: 3px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.45rem 0.9rem rgba(80, 50, 20, 0.2);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.tm-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 1rem rgba(140, 90, 20, 0.25);
	}

	.tm-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hs-wobble 420ms ease-in-out 1;
	}

	.tm-card.hint-pulse {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #ffd775,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 1rem rgba(140, 90, 20, 0.22);
		animation: hs-card-hint 1.2s ease-in-out infinite;
	}

	@keyframes hs-card-hint {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.03);
		}
	}

	.tm-object {
		width: 100%;
		height: 100%;
	}

	.tm-mat {
		position: relative;
		z-index: 1;
		width: min(21rem, 92%);
		height: 1rem;
		margin-top: 0.24rem;
		border-radius: 0.6rem;
		border: 2px solid #3d7fb5;
		background: repeating-linear-gradient(90deg, #5aa9e6 0 1.05rem, #eaf6ff 1.05rem 2.1rem);
		box-shadow: 0 0.26rem 0 #3d7fb5;
	}

	.tm-options {
		margin-top: 1.05rem;
	}

	.tm-option {
		min-height: 4.8rem;
		border-radius: 1.3rem;
		color: var(--ink);
	}

	.tm-option-hard {
		background: linear-gradient(180deg, #dfe6ee, #b9c6d6);
		border-color: #8fa1b6;
		box-shadow: 0 0.34rem 0 #8fa1b6;
	}

	.tm-option-soft {
		background: linear-gradient(180deg, #ffe1e7, #ffc4d2);
		border-color: #f29bb0;
		box-shadow: 0 0.34rem 0 #e58aa1;
	}

	.tm-option-hard.good,
	.tm-option-soft.good {
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.tm-option-hard.wrong,
	.tm-option-soft.wrong {
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.tm-option-hard.glow,
	.tm-option-soft.glow {
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.tm-icon {
		display: block;
		width: 1.9rem;
		height: 1.35rem;
		pointer-events: none;
	}

	.tm-icon-hard {
		background: linear-gradient(180deg, #a7b6c7, #6f8197);
		border-radius: 46% 54% 42% 58% / 58% 44% 56% 42%;
		box-shadow:
			inset 0.2rem 0.22rem 0 rgba(255, 255, 255, 0.35),
			0 0.16rem 0.22rem rgba(50, 65, 85, 0.3);
	}

	.tm-icon-soft {
		background: #fff3f6;
		border-radius: 999px;
		box-shadow:
			inset 0 0 0 2px #f29bb0,
			0.5rem 0.16rem 0 -0.12rem #fff3f6,
			-0.5rem 0.16rem 0 -0.12rem #fff3f6,
			0 0.16rem 0.22rem rgba(180, 90, 110, 0.25);
	}

	.tm-option-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.15;
		pointer-events: none;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.hs-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.hs-win-art {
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

	.hs-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.hs-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.hs-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.hs-win .cheer {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.hs-finish {
		margin: 0 0 0.75rem;
		font-weight: 700;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.hs-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.hs-prompt {
			font-size: 1.32rem;
		}

		.hs-helper {
			font-size: 0.84rem;
		}

		.hs-stage {
			border-radius: 1.15rem;
		}

		.hs-options {
			gap: 0.5rem;
		}

		.tm-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.tm-sun {
			top: 0.6rem;
			right: 22%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.tm-cloud-1 {
			top: 1.05rem;
			left: 28%;
			width: 3rem;
			height: 0.88rem;
		}

		.tm-cloud-2 {
			top: 2.15rem;
			left: 50%;
			width: 2.2rem;
			height: 0.68rem;
		}

		.tm-bubble-1 {
			top: 1.8rem;
			left: 32%;
			width: 0.6rem;
			height: 0.6rem;
		}

		.tm-bubble-2 {
			top: 0.9rem;
			right: 35%;
			width: 0.45rem;
			height: 0.45rem;
		}

		.tm-bubble-3 {
			top: 2.9rem;
			left: 63%;
			width: 0.72rem;
			height: 0.72rem;
		}

		.tm-bunny {
			top: 0.65rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.tm-table {
			top: 4.3rem;
		}

		.tm-bench {
			margin-top: 3.65rem;
		}

		.tm-card {
			width: 7.2rem;
			height: 7.2rem;
			border-radius: 1.25rem;
		}

		.tm-mat {
			height: 0.85rem;
			background: repeating-linear-gradient(90deg, #5aa9e6 0 0.85rem, #eaf6ff 0.85rem 1.7rem);
		}

		.tm-options {
			margin-top: 0.85rem;
		}

		.tm-option {
			min-height: 4.5rem;
			border-radius: 1.1rem;
		}

		.tm-option-label {
			font-size: 1.15rem;
		}

		.tm-icon {
			width: 1.6rem;
			height: 1.15rem;
		}

		.hs-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.hs-win h2 {
			font-size: 1.4rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.hs-card *,
		.hs-card *::before,
		.hs-card *::after {
			transition-duration: 0s !important;
		}

		.hs-card :global(.idle-bob),
		.hs-card :global(.idle-sway),
		.hs-card :global(.idle-pulse),
		.hs-card :global(.idle-bob-btn),
		.hs-card .btn,
		.hs-card .help-btn,
		.hs-card .hs-pip,
		.hs-card .hs-stage *,
		.hs-card .hs-stage *::before,
		.hs-card .hs-stage *::after,
		.hs-card .hs-win *,
		.hs-card .hs-win-art,
		.hs-card .hs-win-cue :global(svg) {
			animation: none !important;
		}

		.hs-burst {
			display: none !important;
		}

		.hs-option.good,
		.hs-option.wrong,
		.hs-option.glow,
		.hs-bunny.hop,
		.tm-card.hint-pulse,
		.tm-card.wrong {
			transform: none !important;
		}
	}
</style>
