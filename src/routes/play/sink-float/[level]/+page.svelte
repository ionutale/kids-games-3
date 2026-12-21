<script lang="ts">
	/**
	 * Sink or float — Tap the tank.
	 * Bunny's sunny water lab with a window, a shelf of three jars, a leafy plant
	 * and the shared tank. Answer on the tank itself: tap the waterline band on
	 * top for Float or the seabed band below for Sink. A right answer drops the
	 * object into the tank (float or sink), rings the chosen zone in honey with a
	 * check, fires six sparks and a bunny hop, shows "Yes!" and holds the pip
	 * empty for 1040 ms before filling it and advancing the round or winning. A
	 * wrong answer wobbles the zone coral with "Try again!" and locks the tank
	 * for 900 ms (misses counted, no fail state). Hints arrive after 20 s idle or
	 * with "? Help": stage 1 shows the tank hint, stage 2 highlights the answer
	 * zone in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SINK_FLOAT_LEVEL,
		SINK_FLOAT_ROUNDS,
		getSinkFloatLevel,
		pickRounds,
		type SinkFloatId,
		type SinkFloatRound
	} from '#lib/sink-float.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SinkFloatTank from '#lib/components/SinkFloatTank.svelte';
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

	let rounds = $state<SinkFloatRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SinkFloatId | null>(null);
	let wrongPick = $state<SinkFloatId | null>(null);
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
	const config = $derived(getSinkFloatLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintZone = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const promptText = $derived(m.sinkfloat_prompt());

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/sink-float', { locale }));
	const nextHref = $derived(localizeHref(`/play/sink-float/${levelNumber + 1}`, { locale }));

	function labelFor(value: SinkFloatId): string {
		return value === 'sink' ? m.sinkfloat_sink() : m.sinkfloat_float();
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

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
		picked = null;
		wrongPick = null;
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
		pips = Array.from({ length: SINK_FLOAT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		const cleared = loadProgress(localStorage)['sink-float'].cleared;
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

	function answer(value: SinkFloatId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongPick = null;
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			if (reduced) {
				pips = pips.map((done, slot) => (slot === roundAtAnswer ? true : done));
			}
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'sink-float', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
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

{#snippet sparks(extra: string)}
	<span class="wt-burst sf-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="wt-spark sf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.sinkfloat_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="wt-prompt">…</p>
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
	<div
		class="card wt-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		{#if won}
			<div
				class="wt-stage wt-done-stage"
				data-variant="C"
				data-mechanic="C"
				data-phase="done"
				data-board={rounds?.length ?? SINK_FLOAT_ROUNDS}
				data-object=""
				data-answer=""
				data-options=""
				data-feedback=""
				data-misses={misses}
				data-stage={stage}
				data-reduced={reduced ? 'true' : 'false'}
			>
				<Confetti />
				<div class="win wt-win" data-win>
					<div class="wt-win-art" aria-hidden="true">
						<span class="wt-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="wt-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="wt-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_SINK_FLOAT_LEVEL}
						<p class="wt-win-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_SINK_FLOAT_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>
							{m.replay()}
						</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{:else}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="wt-wrap">
					<p class="prompt wt-prompt">{promptText}</p>
					<p class="wt-helper sf-helper" class:good={correct} class:retry={wrongActive}>
						{#if correct}
							{m.correctTap()}
						{:else if wrongActive}
							{m.tryAgain()}
						{:else}
							{m.sinkfloat_tank_hint()}
						{/if}
					</p>
					<div class="pips wt-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pip wt-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>

					<div
						class="wt-stage sf-stage"
						data-variant="C"
						data-mechanic="C"
						data-phase={phase}
						data-board={boardNumber}
						data-object={current.object}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-misses={misses}
						data-stage={stage}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#key roundIndex}
							<div class="wt-scene" aria-hidden="true">
								<span class="wt-window">
									<i class="wt-sun"></i>
									<i class="wt-cloud wt-cloud-1"></i>
								</span>
								<span class="wt-shelf"></span>
								<span class="wt-jar wt-jar-1"></span>
								<span class="wt-jar wt-jar-2"></span>
								<span class="wt-jar wt-jar-3"></span>
								<span class="wt-plant"><i></i><i></i><i></i></span>
								<span class="wt-floor"></span>
							</div>
							<div class="wt-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="wt-lab">
								<div class="wt-tank-wrap" role="group" aria-label={promptText}>
									<SinkFloatTank object={current.object} result={correct ? current.answer : null} />
									<button
										type="button"
										class="wt-zone wt-zone-float"
										class:good={correct && picked === 'float'}
										class:wrong={wrongActive && wrongPick === 'float'}
										class:hint={hintZone === 'float'}
										data-option="float"
										data-correct={current.answer === 'float' ? 'true' : 'false'}
										disabled={busy}
										onclick={() => answer('float')}
									>
										<span class="wt-zone-label">
											<span class="wt-zone-icon" aria-hidden="true">
												{correct && picked === 'float' ? '✓' : '⬆'}
											</span>
											<span class="wt-zone-text">{labelFor('float')}</span>
										</span>
										{#if correct && picked === 'float' && !reduced}
											{@render sparks('wt-burst')}
										{/if}
									</button>
									<button
										type="button"
										class="wt-zone wt-zone-sink"
										class:good={correct && picked === 'sink'}
										class:wrong={wrongActive && wrongPick === 'sink'}
										class:hint={hintZone === 'sink'}
										data-option="sink"
										data-correct={current.answer === 'sink' ? 'true' : 'false'}
										disabled={busy}
										onclick={() => answer('sink')}
									>
										<span class="wt-zone-label">
											<span class="wt-zone-icon" aria-hidden="true">
												{correct && picked === 'sink' ? '✓' : '⬇'}
											</span>
											<span class="wt-zone-text">{labelFor('sink')}</span>
										</span>
										{#if correct && picked === 'sink' && !reduced}
											{@render sparks('wt-burst')}
										{/if}
									</button>
								</div>
							</div>
						{/key}
					</div>

					<p
						class="feedback wt-feedback sf-feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}
							{m.correctTap()}
						{:else if wrongActive}
							{m.tryAgain()}
						{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box wt-hint">
							{#if stage === 1}
								{m.sinkfloat_tank_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="wt-prompt">…</p>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.wt-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.wt-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.wt-helper {
		width: fit-content;
		max-width: min(100%, 32rem);
		margin: 0.35rem auto 0;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.wt-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.wt-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.wt-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.wt-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.wt-pip.full {
		transform: scale(1.12);
	}

	.wt-feedback {
		margin-bottom: 0.1rem;
	}

	.wt-hint {
		margin-top: 0.85rem;
	}

	/* ── Tap the tank stage ────────────────────────────────────────────────── */
	.wt-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		user-select: none;
		background: linear-gradient(180deg, #fdf3dd 0%, #ffeccf 32%, #f7e2bd 70%, #e9cfa1 100%);
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.wt-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.wt-window {
		position: absolute;
		top: 0.45rem;
		right: 1.1rem;
		width: 5rem;
		height: 2.1rem;
		border-radius: 0.5rem;
		border: 0.28rem solid #c58a4d;
		background: linear-gradient(180deg, #bfe3fb, #e3f3ff 70%, #cfecc0);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.55),
			0 0.2rem 0.4rem rgba(120, 80, 40, 0.16);
		overflow: hidden;
	}

	.wt-sun {
		position: absolute;
		top: 0.22rem;
		right: 0.45rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 210, 74, 0.65);
		animation: wt-sun-pulse 3.6s ease-in-out infinite;
	}

	.wt-cloud {
		position: absolute;
		top: 0.55rem;
		left: 0.45rem;
		width: 1.7rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.6rem 0.16rem 0 -0.1rem #ffffff,
			-0.45rem 0.16rem 0 -0.14rem #ffffff;
		animation: wt-cloud-drift 9s ease-in-out infinite alternate;
	}

	.wt-shelf {
		position: absolute;
		top: 3.1rem;
		right: 0.9rem;
		width: 5.6rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow:
			0 0.16rem 0 #8a5726,
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.2);
	}

	.wt-jar {
		position: absolute;
		width: 1.05rem;
		border-radius: 0.2rem 0.2rem 0.35rem 0.35rem;
		border: 2px solid #8fb6c9;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #8fd0ea 23% 100%);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
		transform-origin: 50% 100%;
		animation: wt-sway 3.6s ease-in-out infinite;
	}

	.wt-jar::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.72rem;
		height: 0.22rem;
		border-radius: 0.15rem;
		transform: translateX(-50%);
		background: #c58a4d;
	}

	.wt-jar-1 {
		right: 4.8rem;
		top: 1.95rem;
		height: 1.15rem;
	}

	.wt-jar-2 {
		right: 3.55rem;
		top: 2.15rem;
		height: 0.95rem;
		animation-delay: -1.2s;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #a9d888 23% 100%);
	}

	.wt-jar-3 {
		right: 2.35rem;
		top: 1.78rem;
		height: 1.32rem;
		animation-delay: -0.6s;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0 22%, #ffd166 23% 100%);
	}

	.wt-plant {
		position: absolute;
		left: 0.7rem;
		bottom: 1.2rem;
		width: 1.7rem;
		height: 3rem;
		z-index: 1;
	}

	.wt-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.5rem;
		height: 1.05rem;
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #d98a5f, #b6683f);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.wt-plant i {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 0.62rem;
		height: 1.8rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: linear-gradient(180deg, #8cc463, #5b8f33);
		transform-origin: 50% 100%;
		animation: wt-sway 3.4s ease-in-out infinite;
	}

	.wt-plant i:nth-child(1) {
		transform: translateX(-50%) translateX(-0.42rem) rotate(-24deg);
	}

	.wt-plant i:nth-child(2) {
		transform: translateX(-50%);
		height: 2.1rem;
		animation-delay: -1.1s;
	}

	.wt-plant i:nth-child(3) {
		transform: translateX(-50%) translateX(0.42rem) rotate(24deg);
		animation-delay: -0.5s;
	}

	.wt-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.8rem;
		border-top: 0.18rem solid #c58a4d;
		background: linear-gradient(180deg, #e9cfa1, #d9b47d);
	}

	.wt-bunny {
		position: absolute;
		top: 0.8rem;
		left: 1rem;
		width: 4.1rem;
		height: 4.1rem;
		z-index: 3;
	}

	.wt-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wt-bunny.hop {
		animation: wt-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.wt-lab {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		margin-top: 4.3rem;
	}

	.wt-tank-wrap {
		position: relative;
		width: 12rem;
	}

	.wt-tank-wrap :global(.sf-tank) {
		margin: 0 auto;
	}

	.wt-zone {
		position: absolute;
		left: 4px;
		right: 4px;
		z-index: 8;
		height: calc(50% - 5px);
		padding: 0;
		border: none;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.wt-zone-float {
		top: 4px;
		border-radius: 0.8rem 0.8rem 0.3rem 0.3rem;
	}

	.wt-zone-sink {
		bottom: 4px;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
	}

	.wt-zone:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.18);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.7);
	}

	.wt-zone:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: -3px;
	}

	.wt-zone:disabled {
		cursor: default;
	}

	.wt-zone-label {
		position: absolute;
		display: inline-flex;
		align-items: center;
		gap: 0.22rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #2f5d7a;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.35rem rgba(40, 60, 80, 0.25);
		pointer-events: none;
		transition:
			background 160ms ease,
			color 160ms ease;
	}

	.wt-zone-icon {
		font-size: 0.72rem;
		line-height: 1;
	}

	.wt-zone-float .wt-zone-label {
		left: 0.4rem;
		bottom: 0.35rem;
	}

	.wt-zone-sink .wt-zone-label {
		right: 0.4rem;
		top: 0.35rem;
		color: #b4651a;
	}

	.wt-zone.good {
		background: rgba(245, 166, 35, 0.16);
		box-shadow:
			inset 0 0 0 0.24rem #f5a623,
			inset 0 0 1.1rem rgba(245, 166, 35, 0.45);
		animation: wt-zone-pop 460ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.wt-zone.good .wt-zone-label {
		background: #f5a623;
		color: #ffffff;
	}

	.wt-zone.wrong {
		background: rgba(228, 87, 79, 0.14);
		box-shadow:
			inset 0 0 0 0.24rem #e4574f,
			inset 0 0 0.9rem rgba(228, 87, 79, 0.35);
		animation: wt-wobble 420ms ease-in-out 1;
	}

	.wt-zone.wrong .wt-zone-label {
		background: #e4574f;
		color: #ffffff;
	}

	.wt-zone.hint {
		background: rgba(245, 166, 35, 0.14);
		box-shadow:
			inset 0 0 0 0.24rem #f5a623,
			inset 0 0 1rem rgba(245, 166, 35, 0.42);
		animation: wt-hint-pulse 1.15s ease-in-out infinite alternate;
	}

	.wt-zone.hint .wt-zone-label {
		background: #f5a623;
		color: #ffffff;
	}

	/* ── Sparks ────────────────────────────────────────────────────────────── */
	.wt-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.wt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: wt-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.wt-spark:nth-child(2n) {
		background: #ffd166;
	}

	.wt-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.wt-stage.wt-done-stage {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.4rem;
	}

	.wt-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.6rem 0.7rem 1rem;
	}

	.wt-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #c99a5e;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.wt-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.wt-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wt-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.wt-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.wt-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.wt-win h2 {
		margin: 0 0 0.35rem;
		font-size: 2rem;
	}

	.wt-win-finish {
		margin: 0.25rem 0 0;
		font-weight: 700;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes wt-spark-fly {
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

	@keyframes wt-wobble {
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
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes wt-zone-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.03);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes wt-hint-pulse {
		from {
			box-shadow:
				inset 0 0 0 0.24rem #f5a623,
				inset 0 0 0.8rem rgba(245, 166, 35, 0.34);
		}
		to {
			box-shadow:
				inset 0 0 0 0.26rem #f5a623,
				inset 0 0 1.4rem rgba(245, 166, 35, 0.58);
		}
	}

	@keyframes wt-bunny-hop {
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

	@keyframes wt-sun-pulse {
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

	@keyframes wt-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes wt-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.wt-prompt {
			font-size: 1.32rem;
		}

		.wt-helper {
			font-size: 0.84rem;
		}

		.wt-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.wt-bunny {
			top: 0.7rem;
			left: 0.6rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.wt-window {
			right: 0.7rem;
			width: 4.4rem;
			height: 1.9rem;
		}

		.wt-shelf {
			right: 0.6rem;
			width: 4.9rem;
		}

		.wt-jar-1 {
			right: 4.2rem;
		}

		.wt-jar-2 {
			right: 3.05rem;
		}

		.wt-jar-3 {
			right: 1.95rem;
		}

		.wt-lab {
			margin-top: 3.9rem;
		}

		.wt-zone-label {
			font-size: 0.66rem;
			padding: 0.08rem 0.4rem;
		}

		.wt-win-art {
			width: 10rem;
		}

		.wt-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.wt-win h2 {
			font-size: 1.65rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.wt-card :where(*),
		.wt-card :where(*)::before,
		.wt-card :where(*)::after {
			animation: none !important;
			transition: none !important;
		}

		.wt-card :global(.sf-tank),
		.wt-card :global(.sf-tank *) {
			animation: none !important;
			transition: none !important;
		}

		.wt-burst {
			display: none !important;
		}

		.wt-zone.good,
		.wt-zone.wrong,
		.wt-zone.hint,
		.wt-bunny.hop {
			transform: none !important;
		}
	}
</style>
