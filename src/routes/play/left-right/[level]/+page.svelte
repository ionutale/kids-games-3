<script lang="ts">
	/**
	 * Left or right — Meadow path fork.
	 * A sunny meadow turns reading an arrow or side cue into choosing a path at a
	 * wooden signpost. The shared LeftRightArt cue sits in a wooden frame above
	 * two pill-shaped meadow paths on the left and right, with Bunny waiting
	 * beside the sign. Tapping the matching path gives a green + honey highlight,
	 * six sparks, a Bunny hop and the localized "Yes!", then holds 1040 ms while
	 * the current pip waits empty before filling and advancing. A wrong path
	 * wobbles coral with the localized "Try again!" for a 900 ms lock (misses
	 * counted, no fail state). Hints arrive after 20 s idle or with ? Help:
	 * stage 1 shows lr_fork_help, stage 2 glows the matching path honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		LEFT_RIGHT_ROUNDS,
		MAX_LEFT_RIGHT_LEVEL,
		getLeftRightLevel,
		pickRounds,
		type LeftRightRound,
		type SideId
	} from '#lib/left-right.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import LeftRightArt from '#lib/components/LeftRightArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.2rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.4rem', r: '20deg', d: 40 },
		{ x: '-2.45rem', y: '-0.3rem', r: '15deg', d: 80 },
		{ x: '2.45rem', y: '-0.4rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-1.9rem', r: '10deg', d: 70 },
		{ x: '-0.9rem', y: '-1.6rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];

	let rounds = $state<LeftRightRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SideId | null>(null);
	let wrongSide = $state<SideId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getLeftRightLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/left-right', { locale }));
	const nextHref = $derived(localizeHref(`/play/left-right/${levelNumber + 1}`, { locale }));

	function labelFor(side: SideId): string {
		return side === 'left' ? m.lr_left() : m.lr_right();
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearHoldTimer();
		clearWrongTimer();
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

	function resetRoundState(): void {
		feedback = null;
		picked = null;
		wrongSide = null;
	}

	function startRound(): void {
		clearRoundTimers();
		resetRoundState();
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
		pips = Array.from({ length: LEFT_RIGHT_ROUNDS }, () => false);
		won = false;
		resetRoundState();
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: LEFT_RIGHT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetRoundState();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['left-right'].cleared, levelNumber);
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(side: SideId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (side === current.answer) {
			picked = side;
			wrongSide = null;
			feedback = 'correct';
			playSfx('correct');
			if (reduced) pips = pips.map((done, index) => (index === roundAt ? true : done));
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				resetRoundState();
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'left-right', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = side;
			wrongSide = side;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetRoundState();
			}, WRONG_MS);
		}
	}
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.lr_name()}</title>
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
		{/if}
		<div class="mf-wrap">
			{#if rounds && current}
				{#if !won}
					<p class="mf-prompt">{m.lr_prompt()}</p>
					<p class="mf-help-line">{m.lr_fork_hint()}</p>
					<div class="pips mf-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip mf-pip" class:full={done} data-pip={index}></span>
						{/each}
					</div>
				{/if}
				<div
					class="mf-stage"
					class:done={won}
					class:reduced
					data-phase={won ? 'done' : 'answer'}
					data-board={roundIndex + 1}
					data-level={levelNumber}
					data-cue={current.cue}
					data-side={current.side}
					data-answer={current.answer}
					data-subtle={String(current.subtle)}
					data-options={current.options.join(',')}
					data-feedback={won ? '' : (feedback ?? '')}
					data-picked={won ? '' : (picked ?? '')}
					data-misses={misses}
					data-stage={stage}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if won}
						<Confetti />
						<div class="win mf-win">
							<div class="mf-win-art" aria-hidden="true">
								<span class="mf-win-cue"><FruitArt fruit="apple" /></span>
								<span class="mf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="pips mf-pips mf-win-pips" aria-hidden="true">
								{#each pips as done, index (index)}
									<span class="pip mf-pip" class:full={done}></span>
								{/each}
							</div>
							<div class="mf-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_LEFT_RIGHT_LEVEL}
								<p class="mf-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_LEFT_RIGHT_LEVEL}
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
							<div class="mf-scene" aria-hidden="true">
								<span class="mf-sun"></span>
								<span class="mf-cloud mf-cloud-1"></span>
								<span class="mf-cloud mf-cloud-2"></span>
								<span class="mf-cloud mf-cloud-3"></span>
								<span class="mf-hill mf-hill-1"></span>
								<span class="mf-hill mf-hill-2"></span>
								<span class="mf-hill mf-hill-3"></span>
								<span class="mf-tree mf-tree-1"></span>
								<span class="mf-tree mf-tree-2"></span>
								<span class="mf-grass"></span>
								<span class="mf-bush mf-bush-1"></span>
								<span class="mf-bush mf-bush-2"></span>
								<span class="mf-butterflies">
									{#each BUTTERFLIES as butterfly (butterfly)}
										<span class="mf-butterfly b{butterfly + 1}"></span>
									{/each}
								</span>
							</div>
							<div class="mf-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="mf-signpost">
								<div class="mf-cue-sign">
									<div class="mf-cue-card" aria-hidden="true">
										<LeftRightArt side={current.side} cue={current.cue} subtle={current.subtle} />
									</div>
								</div>
								<span class="mf-sign-post" aria-hidden="true"></span>
							</div>
							<div class="mf-paths">
								<div class="mf-answers" role="group" aria-label={m.lr_prompt()}>
									{#each current.options as option, index (option)}
										{@const chosen = feedback === 'correct' && picked === option}
										{@const missed = feedback === 'wrong' && wrongSide === option}
										{@const hinted = stage === 2 && feedback === null && option === current.answer}
										<button
											type="button"
											class="mf-answer {option}"
											class:good={chosen}
											class:wrong={missed}
											class:hint={hinted}
											data-side={option}
											data-option-index={index}
											data-correct={option === current.answer ? 'true' : 'false'}
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => answer(option)}
										>
											<span class="mf-answer-arrow" aria-hidden="true">
												{option === 'left' ? '←' : '→'}
											</span>
											<span class="mf-answer-label">{labelFor(option)}</span>
											{#if chosen}
												<span class="mf-burst" aria-hidden="true">
													{#each SPARKS as spark, sparkIndex (sparkIndex)}
														<i
															class="mf-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</button>
									{/each}
								</div>
							</div>
							<div class="mf-flowers" aria-hidden="true">
								{#each FLOWERS as flower (flower)}
									<span class="mf-flower f{flower + 1}"></span>
								{/each}
							</div>
						{/key}
					{/if}
				</div>
				{#if !won}
					<p
						class="feedback mf-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box mf-hint">
							{#if stage === 1}
								{m.lr_fork_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.mf-wrap {
		max-width: 44rem;
		margin: 0.25rem auto 0;
	}

	.mf-prompt {
		margin: 0.4rem 0 0;
		text-align: center;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1.18;
		color: var(--ink);
	}

	.mf-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 38rem;
		padding: 0.34rem 0.9rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.mf-pips {
		margin: 0.5rem 0 0.6rem;
	}

	.mf-pips .mf-pip {
		width: 1.12rem;
		height: 1.12rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.mf-pips .mf-pip.full {
		transform: scale(1.12);
	}

	.mf-feedback {
		margin: 0.45rem 0 0.1rem;
	}

	.mf-hint {
		margin: 0.8rem auto 0;
		max-width: 34rem;
		font-size: 1.08rem;
	}

	/* ── Meadow stage ─────────────────────────────────────────────────────── */
	.mf-stage {
		position: relative;
		margin-top: 0.15rem;
		padding: 0.4rem 0.6rem 0.95rem;
		min-height: 19.5rem;
		border-radius: 1.5rem;
		border: 2px solid #e2cfae;
		overflow: hidden;
		isolation: isolate;
		background: linear-gradient(
			180deg,
			#9ed3fb 0%,
			#c9e9ff 18%,
			#e3f4ff 30%,
			#bfe6a2 44%,
			#93cb73 66%,
			#72b158 100%
		);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.45),
			0 0.3rem 0.8rem rgba(80, 60, 25, 0.12);
	}

	.mf-stage.done {
		min-height: 0;
		padding: 0.5rem 0.45rem 0.7rem;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		border-color: #f0dcc4;
	}

	.mf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.mf-sun {
		position: absolute;
		top: 0.85rem;
		right: 8%;
		width: 3.3rem;
		height: 3.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 236, 170, 0.35),
			0 0 0 0.95rem rgba(255, 236, 170, 0.16),
			0 0 2rem rgba(255, 208, 90, 0.6);
		animation: mf-sun-pulse 3.6s ease-in-out infinite;
	}

	.mf-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.16);
		animation: mf-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mf-cloud::before,
	.mf-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.mf-cloud::before {
		left: 0.65rem;
		top: -0.5rem;
		width: 1.7rem;
		height: 1.7rem;
	}

	.mf-cloud::after {
		left: 2rem;
		top: -0.74rem;
		width: 2.05rem;
		height: 2.05rem;
	}

	.mf-cloud-1 {
		top: 1.15rem;
		left: 24%;
	}

	.mf-cloud-2 {
		top: 2.45rem;
		right: 27%;
		width: 3.4rem;
		height: 1rem;
		opacity: 0.86;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.mf-cloud-2::before {
		left: 0.48rem;
		top: -0.4rem;
		width: 1.36rem;
		height: 1.36rem;
	}

	.mf-cloud-2::after {
		left: 1.55rem;
		top: -0.58rem;
		width: 1.64rem;
		height: 1.64rem;
	}

	.mf-cloud-3 {
		top: 3.55rem;
		left: 6%;
		width: 2.7rem;
		height: 0.82rem;
		opacity: 0.78;
		animation-duration: 16s;
		animation-delay: -3s;
	}

	.mf-cloud-3::before {
		left: 0.4rem;
		top: -0.32rem;
		width: 1.1rem;
		height: 1.1rem;
	}

	.mf-cloud-3::after {
		left: 1.22rem;
		top: -0.48rem;
		width: 1.32rem;
		height: 1.32rem;
	}

	.mf-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.mf-hill-1 {
		top: 5.25rem;
		left: -10%;
		width: 54%;
		height: 4.9rem;
		background: linear-gradient(180deg, #c2e59f, #a2d37e);
	}

	.mf-hill-2 {
		top: 5rem;
		right: -12%;
		width: 58%;
		height: 5.15rem;
		background: linear-gradient(180deg, #b3dd90, #8fc96f);
	}

	.mf-hill-3 {
		top: 6.05rem;
		left: 24%;
		width: 52%;
		height: 4.1rem;
		background: linear-gradient(180deg, #a7d885, #7dbe5f);
	}

	.mf-tree {
		position: absolute;
		z-index: 1;
		width: 3.2rem;
		height: 4.4rem;
	}

	.mf-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.56rem;
		height: 1.7rem;
		margin-left: -0.28rem;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #b47a3f, #8f5b2a);
	}

	.mf-tree::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #b2e087, #7cbc60 58%, #5fa447 100%);
		box-shadow:
			0.9rem 0.5rem 0 -0.35rem #6fb355,
			-0.85rem 0.55rem 0 -0.45rem #7cbc60;
	}

	.mf-tree-1 {
		top: 5.75rem;
		right: 7%;
	}

	.mf-tree-2 {
		top: 6.55rem;
		left: 8%;
		transform: scale(0.78);
		transform-origin: 50% 100%;
		opacity: 0.95;
	}

	.mf-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 9rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.7rem,
				rgba(255, 255, 255, 0.07) 1.7rem 1.82rem
			),
			linear-gradient(180deg, #9ed67c 0%, #82c463 38%, #69ab50 100%);
	}

	.mf-grass::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.18rem;
		height: 0.45rem;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 0.7rem,
			rgba(255, 255, 255, 0.18) 0.7rem 0.86rem,
			transparent 0.86rem 1.4rem
		);
		border-radius: 999px;
	}

	.mf-bush {
		position: absolute;
		z-index: 1;
		width: 2.7rem;
		height: 1.45rem;
		border-radius: 999px 999px 0 0;
		background: radial-gradient(circle at 30% 25%, #96d074, #64a94c);
		box-shadow:
			0.8rem 0.22rem 0 -0.15rem #75b65a,
			-0.72rem 0.18rem 0 -0.2rem #7ebd62;
	}

	.mf-bush-1 {
		left: 12%;
		top: 8.55rem;
	}

	.mf-bush-2 {
		right: 11%;
		top: 8.35rem;
		transform: scale(0.9);
	}

	.mf-butterflies {
		position: absolute;
		inset: 0;
		z-index: 2;
	}

	.mf-butterfly {
		position: absolute;
		width: 0.98rem;
		height: 0.72rem;
		animation: mf-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.mf-butterfly.b1 {
		top: 2.15rem;
		left: 39%;
	}

	.mf-butterfly.b2 {
		top: 3.35rem;
		left: 61%;
		animation-delay: -1.15s;
		animation-duration: 3.5s;
	}

	.mf-butterfly::before,
	.mf-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.57rem;
		height: 0.7rem;
		border-radius: 66% 66% 48% 48%;
		border: 1px solid rgba(150, 90, 20, 0.35);
		background: linear-gradient(180deg, #ffe27a, #ffb84d);
	}

	.mf-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
		transform-origin: 100% 60%;
	}

	.mf-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		transform-origin: 0 60%;
		background: linear-gradient(180deg, #ffd0dc, #ff9fb6);
		border-color: rgba(170, 80, 110, 0.35);
	}

	.mf-bunny {
		position: absolute;
		z-index: 3;
		top: 0.95rem;
		left: 1.15rem;
		width: 4.5rem;
		height: 4.5rem;
		filter: drop-shadow(0 0.22rem 0.3rem rgba(40, 70, 30, 0.25));
	}

	.mf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-bunny.hop {
		animation: mf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mf-signpost {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 4.9rem auto 0;
	}

	.mf-cue-sign {
		position: relative;
		padding: 0.4rem;
		border-radius: 1.2rem;
		border: 2px solid #8a5726;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.09) 0 0.16rem,
				transparent 0.16rem 0.86rem
			),
			linear-gradient(180deg, #e4b374 0%, #c68b4b 52%, #a76c32 100%);
		box-shadow:
			0 0.34rem 0 #7d4f22,
			0 0.58rem 0.95rem rgba(70, 40, 12, 0.28),
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.55);
	}

	.mf-cue-sign::before,
	.mf-cue-sign::after {
		content: '';
		position: absolute;
		top: 0.3rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff0d0, #b47a3c);
		box-shadow: 0 0 0.1rem rgba(60, 30, 10, 0.4);
	}

	.mf-cue-sign::before {
		left: 0.3rem;
	}

	.mf-cue-sign::after {
		right: 0.3rem;
	}

	.mf-cue-card {
		width: 5.8rem;
		height: 5.8rem;
		border-radius: 0.85rem;
		overflow: hidden;
		background: #fff7ec;
		pointer-events: none;
		box-shadow:
			inset 0 0 0 2px #f0d8b6,
			0 0.1rem 0.2rem rgba(70, 40, 12, 0.24);
	}

	.mf-cue-card :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-sign-post {
		position: relative;
		display: block;
		width: 0.72rem;
		height: 1.5rem;
		border-radius: 0 0 0.3rem 0.3rem;
		border: 2px solid #8a5726;
		border-top: none;
		background: linear-gradient(90deg, #d8a05f 0%, #b97c3e 45%, #98612c 100%);
		box-shadow: 0 0.16rem 0.32rem rgba(70, 40, 12, 0.25);
	}

	.mf-sign-post::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.22rem;
		width: 2.6rem;
		height: 0.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, #6fae54 0%, #5a9a44 64%, transparent 72%);
		z-index: -1;
	}

	.mf-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, var(--petal, #fff7ec) 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem var(--petal, #ffffff),
			-0.44rem 0 0 -0.13rem var(--petal, #ffffff),
			0 0.44rem 0 -0.13rem var(--petal, #ffffff),
			0 -0.44rem 0 -0.13rem var(--petal, #ffffff),
			0 0 0.3rem rgba(255, 255, 255, 0.55);
		pointer-events: none;
		animation: mf-flower-sway 3.4s ease-in-out infinite alternate;
	}

	.mf-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 0.62rem;
		margin-left: -1px;
		border-radius: 999px;
		background: #4d8f3d;
		z-index: -1;
	}

	.mf-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.mf-flower.f1 {
		left: 2.6%;
		top: 9.3rem;
		--petal: #ffffff;
	}

	.mf-flower.f2 {
		left: 15%;
		top: 9.85rem;
		width: 0.72rem;
		height: 0.72rem;
		--petal: #ffd9e2;
		animation-delay: -0.9s;
	}

	.mf-flower.f3 {
		right: 12%;
		top: 9.55rem;
		--petal: #fff3b0;
		animation-delay: -1.6s;
	}

	.mf-flower.f4 {
		right: 2.4%;
		top: 9.2rem;
		width: 0.74rem;
		height: 0.74rem;
		--petal: #ffffff;
		animation-delay: -2.2s;
	}

	.mf-paths {
		position: relative;
		z-index: 4;
		max-width: 27rem;
		margin: 0.65rem auto 0;
		padding: 0 0.15rem;
	}

	.mf-answers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.65rem, 2vw, 1rem);
		align-items: stretch;
	}

	.mf-answer {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 4rem;
		padding: 0.6rem 0.8rem;
		border-radius: 999px;
		border: 2px solid #e2c79a;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		overflow: visible;
		-webkit-tap-highlight-color: transparent;
		background:
			radial-gradient(circle at 26% 32%, rgba(160, 120, 70, 0.12) 0 0.13rem, transparent 0.15rem),
			radial-gradient(circle at 74% 68%, rgba(160, 120, 70, 0.1) 0 0.15rem, transparent 0.17rem),
			linear-gradient(180deg, #fffaf0 0%, #f5e4c5 100%);
		box-shadow:
			0 0.3rem 0 #c9a878,
			0 0.5rem 0.85rem rgba(80, 50, 20, 0.24),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85);
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
		touch-action: manipulation;
		animation: mf-btn-bob 2.6s ease-in-out infinite;
	}

	.mf-answer:nth-child(2n) {
		animation-delay: 0.45s;
	}

	.mf-answer:not(:disabled):hover {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.18rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0 #c9a878,
			0 0.55rem 0.9rem rgba(80, 50, 20, 0.26),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85);
	}

	.mf-answer:focus-visible {
		outline: 3px solid #3d7fb5;
		outline-offset: 3px;
	}

	.mf-answer:disabled {
		cursor: default;
		opacity: 1;
		animation: none;
	}

	.mf-answer.good,
	.mf-answer.wrong,
	.mf-answer.hint {
		transition: none;
	}

	.mf-answer-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 999px;
		border: 1.5px solid #efd9b4;
		background: rgba(255, 253, 247, 0.92);
		color: #b4651a;
		font-size: 1.22rem;
		font-weight: 900;
		line-height: 1;
	}

	.mf-answer-label {
		font-size: 1.24rem;
		font-weight: 800;
		line-height: 1.1;
		overflow-wrap: anywhere;
	}

	.mf-answer.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.72),
			0 0 1.1rem rgba(245, 166, 35, 0.72),
			0 0.3rem 0 #d99427,
			0 0.5rem 0.85rem rgba(140, 90, 20, 0.25);
		animation: mf-hint-glow 1.3s ease-in-out infinite;
	}

	.mf-answer.hint .mf-answer-arrow {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.mf-answer.good {
		z-index: 5;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f5fdf0 0%, #dff2d3 100%);
		box-shadow:
			0 0 0 0.22rem #6fbf73,
			0 0 0 0.44rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.5),
			0 0.55rem 1rem rgba(90, 120, 50, 0.26);
		animation: mf-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mf-answer.good .mf-answer-arrow {
		background: #6fbf73;
		border-color: #6fbf73;
		color: #ffffff;
	}

	.mf-answer.good .mf-answer-label {
		color: #2f6b34;
	}

	.mf-answer.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff5f2 0%, #fbded9 100%);
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.38rem rgba(228, 87, 79, 0.28),
			0 0.5rem 0.9rem rgba(140, 60, 50, 0.22);
		animation: mf-wobble 420ms ease-in-out 1;
	}

	.mf-answer.wrong .mf-answer-arrow {
		background: #e4574f;
		border-color: #e4574f;
		color: #ffffff;
	}

	.mf-answer.wrong .mf-answer-label {
		color: #a3352f;
	}

	.mf-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0;
		height: 0;
		z-index: 6;
		display: block;
		pointer-events: none;
	}

	.mf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		margin: -0.31rem 0 0 -0.31rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: mf-spark-fly 700ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.mf-spark:nth-child(2n) {
		background: radial-gradient(circle at 35% 35%, #ffffff, #ffe27a 55%, #ffb84d);
	}

	.mf-spark:nth-child(3n) {
		background: radial-gradient(circle at 35% 35%, #fff3c4, #f5a623 60%, #e2912b);
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.mf-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.75rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.25rem 0.6rem rgba(90, 55, 20, 0.12);
	}

	.mf-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mf-win-pips {
		margin: 0.15rem 0 0.35rem;
	}

	.mf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.4rem;
		line-height: 1;
	}

	.mf-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.mf-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.mf-win h2 {
		margin: 0 0 0.25rem;
		font-size: 2rem;
	}

	.mf-win .cheer {
		margin: 0 0 0.35rem;
		font-size: 1.35rem;
	}

	.mf-finish {
		margin: 0.2rem auto 0.45rem;
		max-width: 32rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes mf-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes mf-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.85rem);
		}
	}

	@keyframes mf-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes mf-flower-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes mf-btn-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes mf-hint-glow {
		0%,
		100% {
			box-shadow:
				0 0 0 0.22rem rgba(245, 166, 35, 0.72),
				0 0 1.1rem rgba(245, 166, 35, 0.72),
				0 0.3rem 0 #d99427,
				0 0.5rem 0.85rem rgba(140, 90, 20, 0.25);
		}
		50% {
			box-shadow:
				0 0 0 0.3rem rgba(245, 166, 35, 0.9),
				0 0 1.5rem rgba(245, 166, 35, 0.9),
				0 0.3rem 0 #d99427,
				0 0.5rem 0.85rem rgba(140, 90, 20, 0.25);
		}
	}

	@keyframes mf-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes mf-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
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

	@keyframes mf-bunny-hop {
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

	@keyframes mf-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(0deg);
		}
		18% {
			opacity: 1;
		}
		70% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 40rem) {
		.mf-prompt {
			font-size: 1.5rem;
		}

		.mf-help-line {
			margin-top: 0.4rem;
			max-width: 100%;
			padding: 0.3rem 0.65rem;
			font-size: 0.8rem;
		}

		.mf-pips {
			margin: 0.4rem 0 0.45rem;
		}

		.mf-pips .mf-pip {
			width: 1rem;
			height: 1rem;
		}

		.mf-stage {
			padding: 0.35rem 0.45rem 0.8rem;
			min-height: 17.6rem;
			border-radius: 1.25rem;
		}

		.mf-sun {
			top: 0.55rem;
			right: 9%;
			width: 2.35rem;
			height: 2.35rem;
		}

		.mf-cloud-1 {
			top: 1rem;
			left: 26%;
			width: 3rem;
			height: 0.88rem;
		}

		.mf-cloud-1::before {
			left: 0.45rem;
			top: -0.36rem;
			width: 1.2rem;
			height: 1.2rem;
		}

		.mf-cloud-1::after {
			left: 1.36rem;
			top: -0.54rem;
			width: 1.46rem;
			height: 1.46rem;
		}

		.mf-cloud-2 {
			top: 2.05rem;
			right: 27%;
			width: 2.35rem;
			height: 0.72rem;
		}

		.mf-cloud-2::before {
			left: 0.36rem;
			top: -0.3rem;
			width: 0.96rem;
			height: 0.96rem;
		}

		.mf-cloud-2::after {
			left: 1.1rem;
			top: -0.42rem;
			width: 1.12rem;
			height: 1.12rem;
		}

		.mf-cloud-3 {
			top: 3.05rem;
			left: 5%;
			width: 1.9rem;
			height: 0.6rem;
		}

		.mf-cloud-3::before {
			left: 0.28rem;
			top: -0.22rem;
			width: 0.78rem;
			height: 0.78rem;
		}

		.mf-cloud-3::after {
			left: 0.86rem;
			top: -0.34rem;
			width: 0.94rem;
			height: 0.94rem;
		}

		.mf-hill-1 {
			top: 4.85rem;
			height: 3.8rem;
		}

		.mf-hill-2 {
			top: 4.7rem;
			height: 3.95rem;
		}

		.mf-hill-3 {
			top: 5.45rem;
			height: 3.2rem;
		}

		.mf-tree {
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}

		.mf-tree-1 {
			top: 5.4rem;
			right: 4%;
		}

		.mf-tree-2 {
			top: 5.75rem;
			left: 3%;
			transform: scale(0.6);
		}

		.mf-grass {
			top: 8.15rem;
		}

		.mf-bush {
			transform: scale(0.82);
		}

		.mf-bush-1 {
			left: 8%;
			top: 7.72rem;
		}

		.mf-bush-2 {
			right: 7%;
			top: 7.56rem;
			transform: scale(0.74);
		}

		.mf-butterfly.b1 {
			top: 1.8rem;
			left: 36%;
		}

		.mf-butterfly.b2 {
			top: 2.85rem;
			left: 62%;
		}

		.mf-bunny {
			top: 0.75rem;
			left: 0.55rem;
			width: 3.55rem;
			height: 3.55rem;
		}

		.mf-signpost {
			margin-top: 4.15rem;
		}

		.mf-cue-sign {
			padding: 0.34rem;
			border-radius: 1.05rem;
		}

		.mf-cue-card {
			width: 4.85rem;
			height: 4.85rem;
			border-radius: 0.75rem;
		}

		.mf-sign-post {
			width: 0.62rem;
			height: 1.25rem;
		}

		.mf-sign-post::after {
			width: 2.2rem;
			height: 0.5rem;
		}

		.mf-flower {
			width: 0.72rem;
			height: 0.72rem;
			box-shadow:
				0.36rem 0 0 -0.11rem var(--petal, #ffffff),
				-0.36rem 0 0 -0.11rem var(--petal, #ffffff),
				0 0.36rem 0 -0.11rem var(--petal, #ffffff),
				0 -0.36rem 0 -0.11rem var(--petal, #ffffff);
		}

		.mf-flower.f1 {
			left: 1.6%;
			top: 8.35rem;
		}

		.mf-flower.f2 {
			left: 14%;
			top: 8.7rem;
			width: 0.62rem;
			height: 0.62rem;
		}

		.mf-flower.f3 {
			right: 11%;
			top: 8.5rem;
		}

		.mf-flower.f4 {
			right: 1.4%;
			top: 8.3rem;
			width: 0.64rem;
			height: 0.64rem;
		}

		.mf-paths {
			margin-top: 0.55rem;
			padding: 0 0.1rem;
		}

		.mf-answers {
			gap: 0.55rem;
		}

		.mf-answer {
			gap: 0.35rem;
			min-height: 3.7rem;
			padding: 0.5rem 0.45rem;
		}

		.mf-answer-arrow {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.05rem;
		}

		.mf-answer-label {
			font-size: 1.06rem;
		}

		.mf-hint {
			font-size: 0.96rem;
			padding: 0.75rem 0.85rem;
		}

		.mf-win-art {
			gap: 0.35rem;
			padding: 0.4rem 0.55rem;
			border-radius: 1rem;
		}

		.mf-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.mf-win h2 {
			font-size: 1.8rem;
		}

		.mf-win .cheer {
			font-size: 1.2rem;
		}

		.mf-win .actions {
			gap: 0.65rem;
			margin-top: 0.9rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.mf-wrap :where(*),
		.mf-wrap :where(*)::before,
		.mf-wrap :where(*)::after,
		.mf-win-art,
		.mf-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.mf-wrap :global(.lr-cue),
		.mf-wrap :global(.idle-bob),
		.mf-wrap :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.mf-burst,
		.mf-spark {
			display: none !important;
		}

		.mf-answer.good,
		.mf-answer.wrong,
		.mf-answer.hint,
		.mf-bunny.hop,
		.mf-pips .mf-pip.full {
			transform: none !important;
		}
	}
</style>
