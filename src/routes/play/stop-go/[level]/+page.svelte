<script lang="ts">
	/**
	 * Stop or go — Morning tap signal.
	 * Round-2 A design: a bright sunlit corner with a pulsing sun, clouds, birds,
	 * a pastel skyline, trees, lamp posts, six zebra stripes, a three-lamp signal
	 * pole and a wooden bulb-framed scene board, with Bunny waiting at the kerb.
	 * Tap the giant tactile Stop or Go buttons under the street: the matching
	 * lamp lights, the chosen button hops with 6 sparks, Bunny hops and localized
	 * "Yes!" holds for 1040 ms while the pip waits empty, then fills and the round
	 * advances (or the win card shows). A wrong button wobbles coral and locks
	 * both buttons for 900 ms with localized "Try again!" (misses counted, no fail
	 * state). Hints arrive after 20 s idle or "? Help": stage 1 explains the
	 * signals, stage 2 honey/green-highlights the answer button.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_STOP_GO_LEVEL,
		STOP_GO_ROUNDS,
		getStopGoLevel,
		pickRounds,
		type StopGoId,
		type StopGoRound
	} from '#lib/stop-go.js';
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
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const STRIPES = [0, 1, 2, 3, 4, 5];
	const BUILDINGS = [1, 2, 3, 4, 5];
	const BULBS = [0, 1, 2, 3, 4, 5];

	let rounds = $state<StopGoRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: STOP_GO_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<StopGoId | null>(null);
	let wrongValue = $state<StopGoId | null>(null);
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
	const config = $derived(getStopGoLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/stop-go', { locale }));
	const nextHref = $derived(localizeHref(`/play/stop-go/${levelNumber + 1}`, { locale }));

	function labelFor(value: StopGoId): string {
		return value === 'stop' ? m.stopgo_stop() : m.stopgo_go();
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
		pips = Array.from({ length: STOP_GO_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: STOP_GO_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['stop-go'].cleared, levelNumber);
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

	function answer(option: StopGoId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= STOP_GO_ROUNDS;
		if (option === current.answer) {
			clearRoundTimers();
			picked = option;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'stop-go', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = option;
			wrongValue = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.stopgo_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="cs-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="cs-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="cs-prompt">…</p>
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

		{#if !won && current}
			<div class="cs-wrap" class:reduced>
				<div class="cs-question">
					<div class="pips cs-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pip cs-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
					<p class="cs-prompt">{m.stopgo_prompt()}</p>
					<p class="cs-sub">{m.stopgo_hint()}</p>
				</div>

				{#key roundIndex}
					<div
						class="cs-stage"
						class:stage-good={correct}
						class:stage-wrong={wrongActive}
						data-variant="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="cs-scene">
							<div class="cs-sky" aria-hidden="true">
								<span class="cs-sun"></span>
								<span class="cs-cloud cs-cloud-1"></span>
								<span class="cs-cloud cs-cloud-2"></span>
								<span class="cs-cloud cs-cloud-3"></span>
								<span class="cs-bird cs-bird-1"></span>
								<span class="cs-bird cs-bird-2"></span>
								<span class="cs-hill cs-hill-1"></span>
								<span class="cs-hill cs-hill-2"></span>
								{#each BUILDINGS as b (b)}
									<span class="cs-building cs-building-{b}"></span>
								{/each}
								<span class="cs-tree cs-tree-1"></span>
								<span class="cs-tree cs-tree-2"></span>
								<span class="cs-lamppost cs-lamppost-1"></span>
								<span class="cs-lamppost cs-lamppost-2"></span>
							</div>
							<div class="cs-road" aria-hidden="true">
								<span class="cs-kerb"></span>
								<span class="cs-zebra">
									{#each STRIPES as stripe (stripe)}<i></i>{/each}
								</span>
								<span class="cs-lane"></span>
							</div>
							<div class="cs-pole" aria-hidden="true">
								<span class="cs-signal">
									<span class="cs-lamp cs-lamp-red" class:on={correct && current.answer === 'stop'}
									></span>
									<span class="cs-lamp cs-lamp-amber"></span>
									<span class="cs-lamp cs-lamp-green" class:on={correct && current.answer === 'go'}
									></span>
								</span>
								<span class="cs-pole-base"></span>
							</div>
							<div class="cs-board">
								<span class="cs-board-pin" aria-hidden="true"></span>
								<span class="cs-board-bulbs" aria-hidden="true">
									{#each BULBS as bulb (bulb)}<i class="cs-bulb"></i>{/each}
								</span>
								<div class="cs-screen">
									<BatchSceneArt game="stop-go" scene={current.scene} />
								</div>
							</div>
							<span class="cs-bunny-shadow" aria-hidden="true"></span>
							<div class="cs-bunny cs-bunny-hop" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="cs-butterfly cs-butterfly-1" aria-hidden="true"></span>
							<span class="cs-butterfly cs-butterfly-2" aria-hidden="true"></span>
						</div>
						<div class="cs-options" role="group" aria-label={m.stopgo_prompt()}>
							{#each current.options as option, index (option)}
								{@const isGood = correct && option === current.answer}
								{@const isWrong = wrongActive && option === wrongValue}
								{@const hinted = hintValue === option}
								<button
									type="button"
									class="cs-button cs-{option}"
									class:good={isGood}
									class:wrong={isWrong}
									class:hint={hinted}
									data-option={option}
									data-index={index}
									data-correct={option === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => answer(option)}
								>
									<span class="cs-button-icon" aria-hidden="true"></span>
									<span class="cs-button-word">{labelFor(option)}</span>
									<span class="cs-button-shine" aria-hidden="true"></span>
									{#if isGood}{@render sparks()}{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback cs-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box cs-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.stopgo_signal_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}

				<p class="cs-guide">
					<span class="cs-guide-dot"></span>{m.stopgo_signal_hint()}
				</p>
			</div>
		{:else if won && current}
			<div class="cs-wrap" class:reduced>
				<div
					class="cs-stage cs-done"
					data-variant="A"
					data-phase="done"
					data-board={STOP_GO_ROUNDS}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-choice={current.answer}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win cs-win">
						<div class="cs-win-art" aria-hidden="true">
							<span class="cs-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="cs-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="cs-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_STOP_GO_LEVEL}
							<p class="cs-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_STOP_GO_LEVEL}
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
			<p class="cs-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.cs-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.cs-question {
		margin: 0.55rem auto 0;
		max-width: 36rem;
		padding: 0.5rem 0.9rem 0.58rem;
		border-radius: 1.2rem;
		border: 2px solid #f3e2c4;
		background: linear-gradient(180deg, #fff9ee, #fff3dd);
		box-shadow: inset 0 1px 0 #ffffff;
		text-align: center;
	}

	.cs-pips {
		gap: 0.36rem;
		margin: 0 0 0.15rem;
	}

	.cs-pips .cs-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.cs-pips .cs-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.cs-prompt {
		margin: 0.1rem 0 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 900;
		color: var(--ink);
		line-height: 1.2;
	}

	.cs-sub {
		margin: 0.18rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.cs-guide {
		margin: 0.45rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.35;
		color: var(--ink-soft);
	}

	.cs-guide-dot {
		display: inline-block;
		width: 0.46rem;
		height: 0.46rem;
		margin-right: 0.36rem;
		border-radius: 50%;
		background: #f5a623;
		vertical-align: 0.08em;
	}

	.cs-feedback {
		margin: 0.35rem 0 0.1rem;
	}

	.cs-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage ─────────────────────────────────────────────────────────────── */
	.cs-stage {
		position: relative;
		margin-top: 0.5rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background: linear-gradient(180deg, #8ed0fa 0%, #b9e3ff 30%, #dff2ff 55%, #cbe9ff 100%);
		box-shadow: 0 0.45rem 1rem rgba(110, 70, 30, 0.14);
	}

	.cs-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	/* ── Scene ─────────────────────────────────────────────────────────────── */
	.cs-scene {
		position: relative;
		height: 14.2rem;
		overflow: hidden;
		background:
			radial-gradient(circle at 32% 16%, rgba(255, 240, 170, 0.55), transparent 32%),
			linear-gradient(180deg, #86ccfa 0%, #b5e1ff 34%, #e2f4ff 64%, #d3edff 100%);
	}

	.cs-sky {
		position: absolute;
		inset: 0;
	}

	.cs-sun {
		position: absolute;
		top: 1.05rem;
		left: 29%;
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c4, #ffd54f 58%, #f5a623);
		box-shadow:
			0 0 0 0.55rem rgba(255, 226, 130, 0.28),
			0 0 2rem 0.6rem rgba(255, 208, 90, 0.55);
		animation: cs-sun-pulse 3.8s ease-in-out infinite;
	}

	.cs-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.3rem 0.36rem 0 -0.2rem #ffffff,
			-1.05rem 0.34rem 0 -0.28rem #ffffff,
			0.4rem -0.4rem 0 -0.18rem #ffffff;
		animation: cs-cloud-drift 11s ease-in-out infinite alternate;
	}

	.cs-cloud-1 {
		top: 1.15rem;
		left: 8%;
	}

	.cs-cloud-2 {
		top: 2.5rem;
		left: 44%;
		width: 3.2rem;
		height: 0.86rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.cs-cloud-3 {
		top: 0.55rem;
		left: 62%;
		width: 2.6rem;
		height: 0.72rem;
		opacity: 0.82;
		animation-duration: 16s;
	}

	.cs-bird {
		position: absolute;
		width: 0.8rem;
		height: 0.42rem;
		border-top: 2px solid #5a7d9e;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		opacity: 0.75;
		animation: cs-bird-glide 4.6s ease-in-out infinite;
	}

	.cs-bird::after {
		content: '';
		position: absolute;
		left: 0.64rem;
		top: -2px;
		width: 0.8rem;
		height: 0.42rem;
		border-top: 2px solid #5a7d9e;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.cs-bird-1 {
		top: 2.1rem;
		left: 22%;
	}

	.cs-bird-2 {
		top: 3.3rem;
		left: 69%;
		transform: scale(0.82);
		animation-delay: -1.8s;
	}

	.cs-hill {
		position: absolute;
		bottom: 4rem;
		height: 4rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.cs-hill-1 {
		left: -6%;
		width: 46%;
		background: #b4dd8c;
	}

	.cs-hill-2 {
		right: -8%;
		width: 50%;
		height: 3.3rem;
		background: #9fd175;
	}

	.cs-building {
		position: absolute;
		bottom: 4.05rem;
		border-radius: 0.32rem 0.32rem 0 0;
		background-color: #c9b8e6;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.62) 0 0.4rem,
			transparent 0.4rem 0.88rem
		);
		background-size: 100% 0.46rem;
		background-position: 0.26rem 0.42rem;
		background-repeat: repeat-y;
		box-shadow:
			inset 0.16rem 0 0 rgba(255, 255, 255, 0.28),
			0 0.16rem 0 rgba(60, 50, 90, 0.16);
		opacity: 0.96;
	}

	.cs-building::before {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: -0.34rem;
		height: 0.34rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background: inherit;
		background-color: rgba(60, 50, 90, 0.18);
	}

	.cs-building-1 {
		left: 12%;
		width: 3.1rem;
		height: 4.2rem;
		background-color: #c7b4e8;
	}

	.cs-building-2 {
		left: 25%;
		width: 3.6rem;
		height: 3.1rem;
		background-color: #f6c7a0;
	}

	.cs-building-3 {
		left: 38%;
		width: 3.2rem;
		height: 4.8rem;
		background-color: #b6d8f4;
	}

	.cs-building-4 {
		left: 51%;
		width: 3.9rem;
		height: 3.5rem;
		background-color: #f3b3c2;
	}

	.cs-building-5 {
		left: 65%;
		width: 3.2rem;
		height: 4.5rem;
		background-color: #f4d79e;
	}

	.cs-tree {
		position: absolute;
		bottom: 4.05rem;
		width: 0.34rem;
		height: 1.7rem;
		border-radius: 0.16rem;
		background: #9a6a3f;
	}

	.cs-tree::before,
	.cs-tree::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #66b86a;
	}

	.cs-tree::before {
		left: -0.82rem;
		top: -0.95rem;
		width: 2rem;
		height: 1.9rem;
		box-shadow: inset -0.22rem -0.2rem 0 rgba(40, 100, 50, 0.16);
	}

	.cs-tree::after {
		left: -0.32rem;
		top: -1.55rem;
		width: 1.3rem;
		height: 1.25rem;
		background: #79c97a;
	}

	.cs-tree-1 {
		left: 9%;
	}

	.cs-tree-2 {
		left: 61%;
		transform: scale(0.86);
	}

	.cs-lamppost {
		position: absolute;
		bottom: 4.05rem;
		width: 0.24rem;
		height: 5.4rem;
		border-radius: 0.12rem;
		background: linear-gradient(90deg, #6a7480, #414a55);
	}

	.cs-lamppost::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		top: -0.36rem;
		width: 0.84rem;
		height: 0.48rem;
		border-radius: 0.42rem 0.42rem 0.12rem 0.12rem;
		background: #38414c;
	}

	.cs-lamppost::after {
		content: '';
		position: absolute;
		left: -0.22rem;
		top: 0.16rem;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 241, 190, 0.9), rgba(255, 241, 190, 0));
	}

	.cs-lamppost-1 {
		left: 36%;
	}

	.cs-lamppost-2 {
		left: 71%;
		transform: scale(0.9);
	}

	.cs-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 4.3rem;
		z-index: 2;
		background: linear-gradient(180deg, #7c838c 0%, #646a73 45%, #50565e 100%);
		box-shadow:
			inset 0 0.22rem 0 #f3ead8,
			inset 0 0.36rem 0.5rem rgba(40, 45, 55, 0.25);
		pointer-events: none;
	}

	.cs-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.36rem;
		background: repeating-linear-gradient(90deg, #efe4d0 0 2.6rem, #dccdb4 2.6rem 5.2rem);
		opacity: 0.85;
	}

	.cs-zebra {
		position: absolute;
		left: 16%;
		right: 8%;
		bottom: 0.55rem;
		height: 2.75rem;
		display: flex;
		gap: 0.7rem;
		transform: perspective(20rem) rotateX(18deg);
	}

	.cs-zebra i {
		flex: 1;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.97), rgba(244, 238, 226, 0.9));
		transform: skewX(-16deg);
		box-shadow: 0 0.1rem 0 rgba(30, 35, 45, 0.2);
	}

	.cs-lane {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.05rem;
		height: 0.14rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 236, 180, 0.85) 0 1.1rem,
			transparent 1.1rem 2.1rem
		);
		opacity: 0.65;
	}

	.cs-pole {
		position: absolute;
		left: 1.15rem;
		bottom: 3.55rem;
		width: 0.62rem;
		height: 10rem;
		z-index: 4;
		border-radius: 0.32rem;
		background: linear-gradient(90deg, #a3acb6 0%, #727c87 55%, #59626d 100%);
		box-shadow: 0.16rem 0.2rem 0.45rem rgba(40, 50, 60, 0.28);
	}

	.cs-pole-base {
		position: absolute;
		left: 50%;
		bottom: -0.16rem;
		width: 1.5rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #4a525d, #343b45);
	}

	.cs-signal {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		width: 2.85rem;
		padding: 0.38rem 0.3rem 0.42rem;
		border-radius: 0.95rem;
		border: 2px solid #23272e;
		background: linear-gradient(180deg, #4d545f, #2c3138);
		box-shadow:
			0 0.28rem 0.55rem rgba(25, 30, 40, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.18);
	}

	.cs-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 1.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0 0;
		background: #23272e;
	}

	.cs-lamp {
		position: relative;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid rgba(15, 18, 24, 0.5);
		transition:
			background-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.cs-lamp::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.5rem 0.5rem 0.08rem 0.08rem;
		background: #1d2127;
		opacity: 0.88;
	}

	.cs-lamp::after {
		content: '';
		position: absolute;
		left: 18%;
		top: 14%;
		width: 32%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.32);
	}

	.cs-lamp-red {
		background: #6e3b38;
	}

	.cs-lamp-amber {
		background: #6e5c36;
	}

	.cs-lamp-green {
		background: #3d6247;
	}

	.cs-lamp-red.on {
		background: #e4574f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 255, 255, 0.4),
			0 0 1rem 0.28rem rgba(228, 87, 79, 0.85);
		transform: scale(1.08);
	}

	.cs-lamp-green.on {
		background: #5da85f;
		box-shadow:
			0 0 0 0.18rem rgba(255, 255, 255, 0.4),
			0 0 1rem 0.28rem rgba(93, 168, 95, 0.85);
		transform: scale(1.08);
	}

	.cs-board {
		position: absolute;
		right: 1rem;
		top: 0.95rem;
		width: 13.4rem;
		z-index: 5;
		padding: 0.52rem 0.52rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #b97c3e;
		background:
			repeating-linear-gradient(
				96deg,
				rgba(255, 240, 208, 0.16) 0 0.5rem,
				rgba(120, 72, 26, 0.12) 0.5rem 1rem
			),
			linear-gradient(180deg, #e9bc80, #cf9554 55%, #bb8042);
		box-shadow:
			0 0.38rem 0 #8f5b28,
			0 0.75rem 1.1rem rgba(70, 40, 15, 0.28),
			inset 0 1px 0 rgba(255, 244, 220, 0.65);
	}

	.cs-board::before,
	.cs-board::after {
		content: '';
		position: absolute;
		top: 0.32rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff0c4, #b97c3e);
		box-shadow: 0 0.02rem 0 rgba(80, 45, 15, 0.5);
	}

	.cs-board::before {
		left: 0.32rem;
	}

	.cs-board::after {
		right: 0.32rem;
	}

	.cs-board-pin {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.92rem;
		height: 0.92rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7a6, #f5a623 65%, #c9841a);
		border: 2px solid #8f5b28;
		box-shadow: 0 0.12rem 0.2rem rgba(70, 40, 15, 0.35);
		z-index: 2;
	}

	.cs-board-bulbs {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		top: -0.3rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.cs-bulb {
		width: 0.4rem;
		height: 0.52rem;
		border-radius: 0.24rem 0.24rem 0.16rem 0.16rem;
		background: #fff2b8;
		box-shadow: 0 0 0.45rem 0.12rem rgba(255, 226, 130, 0.85);
	}

	.cs-screen {
		display: grid;
		place-items: center;
		height: 9.6rem;
		padding: 0.14rem;
		border-radius: 0.78rem;
		border: 2px solid #9a6530;
		background: #fffdf7;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 240, 214, 0.7),
			inset 0 0.2rem 0.5rem rgba(90, 55, 20, 0.16);
	}

	.cs-screen :global(.batch-scene-art) {
		display: block;
		margin: 0;
		width: 100%;
		height: 100%;
	}

	.cs-bunny-shadow {
		position: absolute;
		left: 3.3rem;
		bottom: 2.55rem;
		width: 4.2rem;
		height: 0.62rem;
		z-index: 3;
		border-radius: 50%;
		background: rgba(50, 40, 35, 0.22);
		filter: blur(2px);
		pointer-events: none;
	}

	.cs-bunny {
		position: absolute;
		left: 3.15rem;
		bottom: 2.75rem;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 5;
		filter: drop-shadow(0 0.18rem 0.22rem rgba(50, 35, 25, 0.22));
	}

	.cs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-bunny-hop.hop {
		animation: cs-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cs-butterfly {
		position: absolute;
		z-index: 6;
		width: 0.95rem;
		height: 0.7rem;
		animation: cs-butterfly-flutter 3s ease-in-out infinite;
		pointer-events: none;
	}

	.cs-butterfly::before,
	.cs-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.cs-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.cs-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.cs-butterfly-1 {
		top: 2.2rem;
		left: 33%;
	}

	.cs-butterfly-2 {
		top: 3.3rem;
		left: 62%;
		transform: scale(0.82);
		animation-delay: -1.1s;
		animation-duration: 3.5s;
	}

	/* ── Giant tactile buttons ─────────────────────────────────────────────── */
	.cs-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		padding: 0.85rem 1rem 0.95rem;
		border-top: 2px solid #f6eedf;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.28) 0 0.12rem,
				transparent 0.12rem 3.4rem
			),
			linear-gradient(180deg, #eadfca 0%, #d8c8ab 100%);
		box-shadow: inset 0 0.2rem 0.5rem rgba(255, 255, 255, 0.45);
	}

	.cs-button {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.62rem;
		min-height: 5rem;
		padding: 0.45rem 0.9rem 0.55rem;
		border-radius: 1.25rem;
		border: 3px solid #fff7ec;
		color: #ffffff;
		font: inherit;
		font-weight: 900;
		font-size: 1.55rem;
		letter-spacing: 0.01em;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.22);
		overflow: visible;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			filter 170ms ease,
			border-color 170ms ease,
			background-color 170ms ease;
	}

	.cs-button:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.cs-button:hover:not(:disabled) {
		transform: translateY(-3px);
		filter: brightness(1.05);
	}

	.cs-button:active:not(:disabled) {
		transform: translateY(3px);
		filter: brightness(0.98);
	}

	.cs-button:disabled {
		cursor: default;
		opacity: 1;
	}

	.cs-stop {
		background: linear-gradient(180deg, #f67e74 0%, #df5148 55%, #c73b34 100%);
		box-shadow:
			0 0.42rem 0 #8f2925,
			0 0.82rem 1rem rgba(70, 35, 25, 0.3),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.38);
	}

	.cs-stop:active:not(:disabled) {
		box-shadow:
			0 0.18rem 0 #8f2925,
			0 0.36rem 0.5rem rgba(70, 35, 25, 0.26),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.32);
	}

	.cs-go {
		background: linear-gradient(180deg, #81d283 0%, #58a65c 55%, #438a4b 100%);
		box-shadow:
			0 0.42rem 0 #286031,
			0 0.82rem 1rem rgba(25, 55, 30, 0.3),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.38);
	}

	.cs-go:active:not(:disabled) {
		box-shadow:
			0 0.18rem 0 #286031,
			0 0.36rem 0.5rem rgba(25, 55, 30, 0.26),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.32);
	}

	.cs-button-icon {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.45rem;
		height: 2.45rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.22);
		border: 2px solid rgba(255, 255, 255, 0.62);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3);
	}

	.cs-button-icon::before {
		content: '';
		width: 1.16rem;
		height: 1.16rem;
		background: #fffdf7;
		filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.18));
	}

	.cs-stop .cs-button-icon::before {
		clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
	}

	.cs-go .cs-button-icon::before {
		clip-path: polygon(0 40%, 55% 40%, 55% 0, 100% 50%, 55% 100%, 55% 60%, 0 60%);
	}

	.cs-button-shine {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		top: 0.3rem;
		height: 0.32rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.34);
		pointer-events: none;
	}

	.cs-button-word {
		display: block;
	}

	.cs-button.good {
		z-index: 5;
		border-color: #ffd76a;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.32),
			0 0.55rem 0.95rem rgba(60, 35, 15, 0.3);
		animation: cs-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cs-button.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.26rem #e4574f,
			0 0 0 0.46rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.7rem rgba(60, 30, 20, 0.28);
		animation: cs-option-wobble 420ms ease-in-out 1 both;
	}

	.cs-button.hint {
		z-index: 5;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.42rem 0 #7aa87c;
		animation: cs-hint-pulse 1s ease-in-out infinite;
	}

	.cs-button.hint .cs-button-word {
		color: #2d6b32;
		text-shadow: none;
	}

	.cs-button.hint .cs-button-icon {
		background: rgba(95, 174, 98, 0.18);
		border-color: #5fae62;
	}

	.cs-button.hint .cs-button-icon::before {
		background: #2d6b32;
		filter: none;
	}

	.cs-button.hint .cs-button-shine {
		background: rgba(255, 255, 255, 0.6);
	}

	.cs-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.cs-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: cs-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.cs-spark:nth-child(2n) {
		background: #ffd166;
	}

	.cs-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.cs-done {
		text-align: center;
	}

	.cs-win {
		position: relative;
		z-index: 3;
		padding: 0.75rem 0.5rem 0.95rem;
	}

	.cs-win-art {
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

	.cs-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.cs-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.35rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c4841a;
	}

	.cs-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
	}

	.cs-done .win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.cs-done .win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.cs-done .win .cheer {
		color: var(--coral);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes cs-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes cs-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes cs-bird-glide {
		0%,
		100% {
			transform: translate(0, 0) scaleY(1);
		}
		50% {
			transform: translate(0.7rem, -0.28rem) scaleY(0.82);
		}
	}

	@keyframes cs-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.45rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes cs-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes cs-option-hop {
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

	@keyframes cs-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes cs-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes cs-spark-fly {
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

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 40rem) {
		.cs-question {
			padding: 0.45rem 0.65rem 0.5rem;
		}

		.cs-prompt {
			font-size: 1.36rem;
		}

		.cs-sub {
			font-size: 0.82rem;
		}

		.cs-stage {
			border-radius: 1.2rem;
		}

		.cs-guide {
			font-size: 0.76rem;
		}

		.cs-scene {
			height: 12.2rem;
		}

		.cs-sun {
			left: 31%;
			top: 0.85rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.cs-cloud-1 {
			top: 0.95rem;
			left: 9%;
			width: 2.9rem;
			height: 0.78rem;
		}

		.cs-cloud-2 {
			top: 2.1rem;
			left: 41%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.cs-cloud-3 {
			top: 0.5rem;
			left: 60%;
			width: 1.9rem;
			height: 0.54rem;
		}

		.cs-bird-1 {
			top: 1.9rem;
			left: 21%;
		}

		.cs-bird-2 {
			top: 2.9rem;
			left: 66%;
		}

		.cs-hill {
			height: 3rem;
			bottom: 3.4rem;
		}

		.cs-building {
			bottom: 3.42rem;
			background-size: 100% 0.36rem;
			background-position: 0.2rem 0.3rem;
		}

		.cs-building-1 {
			left: 14%;
			width: 2.2rem;
			height: 3rem;
		}

		.cs-building-2 {
			left: 26%;
			width: 2.5rem;
			height: 2.3rem;
		}

		.cs-building-3 {
			left: 38%;
			width: 2.3rem;
			height: 3.4rem;
		}

		.cs-building-4 {
			left: 50%;
			width: 2.7rem;
			height: 2.6rem;
		}

		.cs-building-5 {
			left: 63%;
			width: 2.3rem;
			height: 3.2rem;
		}

		.cs-tree {
			height: 1.3rem;
			bottom: 3.42rem;
		}

		.cs-tree::before {
			left: -0.62rem;
			top: -0.74rem;
			width: 1.55rem;
			height: 1.45rem;
		}

		.cs-tree::after {
			left: -0.24rem;
			top: -1.2rem;
			width: 1rem;
			height: 0.96rem;
		}

		.cs-tree-1 {
			left: 8%;
		}

		.cs-tree-2 {
			left: 60%;
		}

		.cs-lamppost {
			height: 4rem;
			bottom: 3.42rem;
		}

		.cs-lamppost-1 {
			left: 35%;
		}

		.cs-lamppost-2 {
			left: 70%;
		}

		.cs-road {
			height: 3.55rem;
		}

		.cs-zebra {
			bottom: 0.45rem;
			height: 2.2rem;
			gap: 0.45rem;
			left: 20%;
			right: 5%;
		}

		.cs-pole {
			left: 0.55rem;
			bottom: 2.95rem;
			width: 0.5rem;
			height: 8.2rem;
		}

		.cs-signal {
			width: 2.2rem;
			gap: 0.18rem;
			padding: 0.28rem 0 0.3rem;
		}

		.cs-lamp {
			width: 1.16rem;
			height: 1.16rem;
		}

		.cs-board {
			right: 0.45rem;
			top: 0.72rem;
			width: 9.7rem;
			padding: 0.36rem 0.36rem 0.42rem;
			border-radius: 0.9rem;
		}

		.cs-board-bulbs {
			left: 0.6rem;
			right: 0.6rem;
		}

		.cs-bulb {
			width: 0.3rem;
			height: 0.4rem;
		}

		.cs-screen {
			height: 6.6rem;
			padding: 0.1rem;
			border-radius: 0.6rem;
		}

		.cs-bunny-shadow {
			left: 1.95rem;
			bottom: 2.05rem;
			width: 3.2rem;
			height: 0.5rem;
		}

		.cs-bunny {
			left: 1.85rem;
			bottom: 2.25rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.cs-butterfly-1 {
			top: 1.9rem;
			left: 34%;
		}

		.cs-butterfly-2 {
			top: 2.8rem;
			left: 62%;
		}

		.cs-options {
			gap: 0.55rem;
			padding: 0.65rem 0.55rem 0.78rem;
		}

		.cs-button {
			min-height: 4.5rem;
			gap: 0.4rem;
			padding: 0.35rem 0.45rem 0.45rem;
			font-size: 1.25rem;
			border-radius: 1rem;
			border-width: 2px;
		}

		.cs-button-icon {
			width: 2rem;
			height: 2rem;
		}

		.cs-button-icon::before {
			width: 0.95rem;
			height: 0.95rem;
		}

		.cs-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.cs-done .win h2 {
			font-size: 1.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.cs-wrap.reduced :global(*),
	.cs-wrap.reduced :global(*::before),
	.cs-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.cs-wrap.reduced .cs-burst {
		display: none !important;
	}

	.cs-wrap.reduced .cs-button.good,
	.cs-wrap.reduced .cs-button.wrong,
	.cs-wrap.reduced .cs-button.hint,
	.cs-wrap.reduced .cs-bunny-hop.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.cs-wrap :global(*),
		.cs-wrap :global(*::before),
		.cs-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.cs-burst {
			display: none !important;
		}

		.cs-button.good,
		.cs-button.wrong,
		.cs-button.hint,
		.cs-bunny-hop.hop {
			transform: none !important;
		}
	}
</style>
