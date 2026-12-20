<script lang="ts">
	/**
	 * Money coins — Sunny morning fruit stand.
	 * A bright morning stall turns coin matching into a trip to the fruit stand:
	 * a red/cream scalloped awning, seven bunting flags, a hanging apple-emblem
	 * sign, a pulsing sun, two drifting clouds and the bunny shopkeeper in an
	 * apron and bow. Coin-to-value shows a big CoinArt coin on a honey dish and
	 * wooden price cards; value-to-coin shows a wooden price tag and a wicker
	 * tray of coins. A right answer greens the option with a ✓ pop, rings the
	 * register bell, pops the answer ribbon, bursts six sparks and hops the
	 * bunny while the honey pip waits through the 1040 ms hold, then fills and
	 * advances (or wins on the last round). A wrong answer wobbles coral and
	 * locks the options for 900 ms (no fail state, misses counted).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_MONEY_LEVEL,
		MONEY_ROUNDS,
		getMoneyLevel,
		pickRounds,
		type CoinValue,
		type MoneyRound
	} from '#lib/money-coins.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import CoinArt from '#lib/components/CoinArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = [0, 1, 2, 3, 4, 5, 6];
	const PAIR = [0, 1];
	const FRUITS = [
		'apple',
		'banana',
		'cherry',
		'grapes',
		'lemon',
		'orange',
		'peach',
		'pear',
		'strawberry',
		'watermelon'
	] as const;

	let rounds = $state<MoneyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<CoinValue | null>(null);
	let wrongValue = $state<CoinValue | null>(null);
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
	const config = $derived(getMoneyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruitA = $derived(FRUITS[(Math.max(1, levelNumber) - 1 + roundIndex) % FRUITS.length]);
	const fruitB = $derived(FRUITS[(Math.max(1, levelNumber) + roundIndex + 4) % FRUITS.length]);
	const promptText = $derived(
		current === null
			? ''
			: current.mode === 'coin-to-value'
				? m.money_prompt_value()
				: m.money_prompt_coin()
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct' && pickedValue !== null);
	const wrongActive = $derived(feedback === 'wrong');
	const lookTarget = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const hintsVisible = $derived(stage >= 1 && feedback !== 'wrong' && !won && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/money-coins', { locale }));
	const nextHref = $derived(localizeHref(`/play/money-coins/${levelNumber + 1}`, { locale }));

	function onMotionChange(event: MediaQueryListEvent): void {
		reduced = event.matches;
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		query.addEventListener('change', onMotionChange);
		return () => query.removeEventListener('change', onMotionChange);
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
	function resetMarks(): void {
		feedback = null;
		pickedValue = null;
		wrongValue = null;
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
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: MONEY_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MONEY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['money-coins'].cleared, levelNumber);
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

	function answer(value: CoinValue): void {
		if (!alive || won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			clearWrongTimer();
			wrongValue = null;
			pickedValue = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'money-coins', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedValue = null;
			wrongValue = value;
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

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.money_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="mc-prompt">…</p>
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
		{#if won && !reduced}
			<Confetti />
		{/if}
		<div class="sm-wrap">
			{#if !won}
				<div class="game-top">
					<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
					<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
				</div>
				{#if current}
					<p class="mc-prompt" data-mode={current.mode}>{promptText}</p>
				{:else}
					<p class="mc-prompt">…</p>
				{/if}
				<p class="mc-helper sm-help-line">{m.money_stand_hint()}</p>
				<div class="mc-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="mc-pip" class:full={done}></span>
					{/each}
				</div>
			{/if}

			<div
				class="mc-stage sm-stage"
				class:good={correct}
				class:wrong={wrongActive}
				data-mode={current?.mode ?? ''}
				data-phase={won ? 'done' : 'answer'}
				data-board={roundIndex + 1}
				data-answer={current?.answer ?? ''}
				data-feedback={feedback ?? ''}
				data-level={levelNumber}
				data-stage={stage}
				data-misses={misses}
			>
				{#if won}
					<div class="win sm-win">
						<div class="mc-win-art sm-win-art" aria-hidden="true">
							<span class="mc-win-cue sm-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mc-win-cue sm-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="mc-pips mc-win-pips sm-win-pips" aria-hidden="true">
							{#each pips as done, index (index)}
								<span class="mc-pip" class:full={done}></span>
							{/each}
						</div>
						<div class="mc-win-stars sm-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_MONEY_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_MONEY_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				{:else if current}
					<div class="sm-scene" aria-hidden="true">
						<span class="sm-awning"></span>
						<span class="sm-bunting">
							{#each BUNTING as i (i)}<i></i>{/each}
						</span>
						<span class="sm-sign"><i class="sm-sign-apple"></i><i class="sm-sign-leaf"></i></span>
						<span class="sm-sun"><i class="sm-rays"></i></span>
						<span class="sm-cloud c1"></span>
						<span class="sm-cloud c2"></span>
						<span class="sm-hill h3"></span>
						<span class="sm-hill h1"></span>
						<span class="sm-hill h2"></span>
					</div>
					<div class="sm-stall">
						<div class="sm-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
							<span class="sm-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
							<span class="sm-apron"><i></i></span>
							<span class="sm-bow"><i></i><i></i><b></b></span>
						</div>
						<div class="sm-stand">
							{#if current.mode === 'coin-to-value'}
								<div class="sm-dish-wrap" class:good={correct} class:look={lookTarget}>
									<span class="sm-coin-shadow" aria-hidden="true"></span>
									<span class="sm-big-coin" data-stage-coin={current.answer}>
										<CoinArt value={current.answer} i={roundIndex} />
									</span>
									<span class="sm-dish" aria-hidden="true"></span>
								</div>
							{:else}
								<div class="sm-price-wrap" class:good={correct} class:look={lookTarget}>
									<span class="sm-price-post" aria-hidden="true"></span>
									<span class="sm-price-tag" data-stage-value={current.answer}>
										<span class="sm-price-hole" aria-hidden="true"></span>
										<span class="sm-price-emblem" aria-hidden="true"></span>
										<b class="sm-price-num">{current.answer}</b>
									</span>
								</div>
							{/if}
						</div>
						<div class="sm-crates" aria-hidden="true">
							<span class="sm-crate">
								{#each PAIR as i (i)}
									<span class="sm-fruit"><FruitArt fruit={fruitA} {i} /></span>
								{/each}
							</span>
							<span class="sm-crate">
								{#each PAIR as i (i)}
									<span class="sm-fruit"><FruitArt fruit={fruitB} {i} /></span>
								{/each}
							</span>
						</div>
						<span class="sm-register" class:ring={correct} aria-hidden="true">
							<span class="sm-reg-bell"></span>
							<span class="sm-reg-top"><i></i><i></i><i></i></span>
							<span class="sm-reg-body"></span>
							<span class="sm-reg-drawer"></span>
							{#if correct}<span class="sm-ding">★</span>{/if}
						</span>
					</div>
					{#if correct}
						<span class="mc-ribbon sm-ribbon" aria-hidden="true">
							{current.answer} = {current.answer}
						</span>
						<span class="mc-burst sm-burst" aria-hidden="true">
							{#each SPARKS as spark, index (index)}
								<i
									class="mc-spark"
									style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
								></i>
							{/each}
						</span>
					{/if}
					{#if current.mode === 'coin-to-value'}
						<div class="sm-cards" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="mc-opt sm-card mc-value"
									class:good={correct && pickedValue === option}
									class:wrong={wrongActive && wrongValue === option}
									class:hint={hintOption === option}
									data-option={option}
									data-value={option}
									disabled={busy}
									aria-label={String(option)}
									onclick={() => answer(option)}
								>
									<span class="sm-card-hole" aria-hidden="true"></span>
									<span class="sm-card-wood" aria-hidden="true"></span>
									<span class="sm-card-num">{option}</span>
									{#if correct && pickedValue === option}
										<span class="mc-check sm-check" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
						</div>
					{:else}
						<div class="sm-tray" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="mc-opt sm-coin-btn mc-coin"
									class:good={correct && pickedValue === option}
									class:wrong={wrongActive && wrongValue === option}
									class:hint={hintOption === option}
									data-option={option}
									data-coin={option}
									disabled={busy}
									aria-label={String(option)}
									onclick={() => answer(option)}
								>
									<span class="sm-coin-art"><CoinArt value={option} i={index} /></span>
									{#if correct && pickedValue === option}
										<span class="mc-check sm-check" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				{:else}
					<p class="mc-prompt">…</p>
				{/if}
			</div>

			{#if !won && current}
				<p
					class="feedback sm-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				{#if hintsVisible}
					<div class="hint-box sm-hint">
						{#if stage === 1}
							{m.money_stand_help()}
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
	.sm-wrap {
		max-width: 36rem;
		margin: 0.25rem auto 0;
	}

	.mc-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0.4rem auto 0.35rem;
		padding: 0.24rem 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		border: 2.5px solid #f5a623;
		color: #7a4b12;
		font-weight: 800;
		font-size: 1.02rem;
		line-height: 1.3;
		text-align: center;
		box-shadow: 0 0.2rem 0 rgba(217, 138, 27, 0.22);
	}

	.sm-help-line {
		margin: 0.1rem auto 0;
		max-width: 34rem;
		padding: 0.28rem 0.75rem;
		border-radius: 0.85rem;
		background: #fff7e6;
		border: 1.5px solid #f0dcb4;
		color: #7a4a12;
		font-size: 0.84rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.3;
	}

	.mc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.45rem auto 0.6rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.mc-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.mc-pip.full {
		background-color: #ffd66e;
	}

	.sm-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sm-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sm-win {
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.mc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.mc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-pips {
		margin: 0.15rem auto 0.35rem;
	}

	.mc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mc-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.mc-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Stage, options, sparks, check, ribbon ────────────────────────────── */
	.mc-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.mc-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			box-shadow 140ms ease;
	}

	.mc-opt:disabled {
		cursor: default;
	}

	.mc-opt:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.mc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.mc-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: mc-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.mc-check {
		position: absolute;
		top: -0.6rem;
		right: -0.6rem;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1;
		border: 2.5px solid #fffdf7;
		box-shadow: 0 0.2rem 0.45rem rgba(120, 70, 10, 0.3);
		z-index: 7;
		animation: mc-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		pointer-events: none;
	}

	.mc-ribbon {
		position: absolute;
		left: 50%;
		top: 4.55rem;
		transform: translateX(-50%);
		z-index: 8;
		padding: 0.2rem 0.95rem 0.24rem;
		border-radius: 999px;
		background: linear-gradient(#fffdf7, #fff1cf);
		border: 2.5px solid #f5a623;
		color: #8f4d0c;
		font-size: 1.25rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.28rem 0 #d98a1b,
			0 0.55rem 1rem rgba(120, 70, 10, 0.25);
		animation: mc-ribbon-pop 420ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		pointer-events: none;
	}

	/* ── Sunny morning fruit stand scene ──────────────────────────────────── */
	.sm-stage {
		width: 100%;
		min-height: 25.6rem;
		padding: 3.42rem 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.4rem;
		border: 3px solid #e8c99a;
		box-sizing: border-box;
		background: linear-gradient(#84ccff 0%, #bce7ff 34%, #e4f7d4 62%, #f7e6cb 100%);
		transition: box-shadow 160ms ease;
	}

	.sm-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.42);
	}

	.sm-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.34);
	}

	.sm-stage[data-phase='done'] {
		min-height: 0;
		padding: 0;
		display: block;
		border: 0;
		background: transparent;
		box-shadow: none;
		overflow: visible;
	}

	.sm-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.sm-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.05rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.2rem, #fff7ec 2.2rem 4.4rem);
		box-shadow: 0 0.2rem 0.4rem rgba(120, 70, 10, 0.14);
		z-index: 3;
	}

	.sm-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.66rem;
		background:
			radial-gradient(circle at 1.1rem 0, #e4574f 0 0.63rem, transparent 0.65rem) 0 0 / 4.4rem
				0.66rem repeat-x,
			radial-gradient(circle at 3.3rem 0, #fff7ec 0 0.63rem, transparent 0.65rem) 0 0 / 4.4rem
				0.66rem repeat-x;
	}

	.sm-bunting {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 2.78rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.sm-bunting i {
		width: 0.68rem;
		height: 0.58rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.sm-bunting i:nth-child(1) {
		background: #f5a623;
	}

	.sm-bunting i:nth-child(2) {
		background: #5aa9e6;
	}

	.sm-bunting i:nth-child(3) {
		background: #e4574f;
	}

	.sm-bunting i:nth-child(4) {
		background: #6aa84f;
	}

	.sm-bunting i:nth-child(5) {
		background: #9b7ed9;
	}

	.sm-bunting i:nth-child(6) {
		background: #5aa9e6;
	}

	.sm-bunting i:nth-child(7) {
		background: #e4574f;
	}

	.sm-sign {
		position: absolute;
		top: 1.28rem;
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 1.5rem;
		border-radius: 0.45rem;
		background: linear-gradient(#f6cf8e, #dda45c);
		border: 2px solid #9b6a3a;
		box-shadow: 0 0.16rem 0 #9b6a3a;
		z-index: 4;
	}

	.sm-sign::before,
	.sm-sign::after {
		content: '';
		position: absolute;
		top: -0.5rem;
		width: 2px;
		height: 0.5rem;
		background: #7a542e;
	}

	.sm-sign::before {
		left: 0.55rem;
	}

	.sm-sign::after {
		right: 0.55rem;
	}

	.sm-sign-apple {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.72rem;
		height: 0.68rem;
		border-radius: 48% 48% 50% 50%;
		background: radial-gradient(circle at 34% 30%, #ff9a8f 0 22%, #e4574f 60%, #c23c35 100%);
		box-shadow: inset 0 0.08rem 0 rgba(255, 246, 228, 0.55);
		transform: translate(-62%, -42%);
	}

	.sm-sign-leaf {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.42rem;
		height: 0.22rem;
		border-radius: 70% 20% 70% 20%;
		background: #6aa84f;
		transform: translate(8%, -100%) rotate(-24deg);
	}

	.sm-sun {
		position: absolute;
		top: 2.95rem;
		right: 1.25rem;
		width: 2.3rem;
		height: 2.3rem;
		z-index: 1;
	}

	.sm-sun::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff1b0, #ffd257 55%, #f5a623 100%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 110, 0.36),
			0 0 1.1rem rgba(255, 214, 110, 0.65);
		animation: sm-sun-pulse 2.8s ease-in-out infinite;
	}

	.sm-rays {
		position: absolute;
		inset: -0.85rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 199, 66, 0.9) 0 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 58%, #000 61%);
		mask: radial-gradient(circle, transparent 0 58%, #000 61%);
		animation: sm-rays-spin 26s linear infinite;
	}

	.sm-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		animation: sm-cloud-drift 7s ease-in-out infinite alternate;
		z-index: 1;
	}

	.sm-cloud::before,
	.sm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sm-cloud::before {
		left: 0.5rem;
		top: -0.55rem;
		width: 1.35rem;
		height: 1.35rem;
	}

	.sm-cloud::after {
		right: 0.5rem;
		top: -0.38rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sm-cloud.c1 {
		left: 1.15rem;
		top: 3.35rem;
	}

	.sm-cloud.c2 {
		right: 4.9rem;
		top: 4.9rem;
		width: 2.45rem;
		height: 1rem;
		animation-delay: -3.2s;
		opacity: 0.86;
	}

	.sm-hill {
		position: absolute;
		bottom: 4.3rem;
		border-radius: 50% 50% 0 0;
		background: #bfe6a0;
		z-index: 0;
	}

	.sm-hill.h1 {
		left: -2.5rem;
		width: 18rem;
		height: 5.4rem;
	}

	.sm-hill.h2 {
		right: -3rem;
		width: 20rem;
		height: 6.4rem;
		background: #a7d98a;
	}

	.sm-hill.h3 {
		left: 34%;
		width: 13rem;
		height: 3.6rem;
		background: #cfeeae;
	}

	.sm-stall {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.35rem;
		min-height: 12.3rem;
		padding-bottom: 1.15rem;
	}

	.sm-stall::after {
		content: '';
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: 0;
		height: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				#dc9f5e 0 3.4rem,
				#c88a49 3.4rem 3.52rem,
				#d59554 3.52rem 6.8rem,
				#c88a49 6.8rem 6.92rem
			),
			linear-gradient(#dc9f5e, #bd8145);
		border-top: 3px solid #9b6a3a;
		border-bottom: 2px solid #8a5c30;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.24);
		z-index: 0;
	}

	.sm-bunny {
		position: relative;
		flex: none;
		width: 5.5rem;
		height: 7.4rem;
		transform-origin: bottom center;
		z-index: 1;
		margin-bottom: -0.35rem;
	}

	.sm-bunny.hop {
		animation: mc-bunny-hop 560ms ease;
	}

	.sm-bunny.oops {
		animation: mc-bunny-oops 460ms ease-in-out;
	}

	.sm-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 5.5rem;
	}

	.sm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-apron {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 3.15rem;
		height: 2.4rem;
		border-radius: 0.55rem 0.55rem 1.15rem 1.15rem;
		background: linear-gradient(#fffdf7, #f4ead8);
		border: 2.5px solid #d8c3a5;
		box-shadow: 0 0.15rem 0 rgba(120, 90, 50, 0.16);
		z-index: 2;
	}

	.sm-apron i {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		transform: translateX(-50%);
		width: 1.35rem;
		height: 0.7rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: #a9da8c;
		border: 1.5px solid #5da85f;
	}

	.sm-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.22rem;
		transform: translateX(-50%);
		width: 3.55rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #5da85f;
		border: 1.5px solid #3f8f42;
	}

	.sm-bow {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 0.62rem;
		z-index: 3;
	}

	.sm-bow i {
		position: absolute;
		top: 0;
		width: 0.72rem;
		height: 0.62rem;
		background: #e4574f;
		border: 1.5px solid #b93a34;
		border-radius: 60% 40% 55% 45%;
	}

	.sm-bow i:first-child {
		left: 0;
		transform: rotate(-16deg);
	}

	.sm-bow i:nth-child(2) {
		right: 0;
		transform: rotate(16deg);
	}

	.sm-bow b {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #c7423c;
		border: 1.5px solid #9b2f2a;
	}

	.sm-stand {
		flex: none;
		width: 9.6rem;
		min-height: 9.8rem;
		display: grid;
		place-items: center;
		z-index: 1;
	}

	.sm-dish-wrap,
	.sm-price-wrap {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 9.8rem;
	}

	.sm-dish-wrap.look,
	.sm-price-wrap.look {
		animation: sm-look-pulse 1.2s ease-in-out infinite;
	}

	.sm-big-coin {
		display: block;
		width: 5.8rem;
		height: 5.8rem;
		margin-bottom: 0.5rem;
		transform: rotate(-7deg);
		animation: sm-coin-lean 2.8s ease-in-out infinite;
		filter: drop-shadow(0 0.3rem 0.25rem rgba(90, 60, 20, 0.28));
		z-index: 2;
	}

	.sm-big-coin :global(svg),
	.sm-coin-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-coin-shadow {
		position: absolute;
		bottom: 1.6rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.7rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(90, 60, 20, 0.18);
		z-index: 0;
	}

	.sm-dish {
		position: absolute;
		bottom: 1.1rem;
		left: 50%;
		transform: translateX(-50%);
		width: 8.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 35%, #ffe9b5, #f0b04a 65%, #d98a2b);
		border: 2.5px solid #b97a2a;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #a86c22;
		z-index: 1;
	}

	.sm-dish-wrap.good .sm-big-coin {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.8));
	}

	.sm-price-post {
		position: absolute;
		bottom: 1.05rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.1rem;
		height: 2.2rem;
		background: linear-gradient(90deg, #c98a4b, #a96f35);
		border: 2px solid #8f5f33;
		border-radius: 0.25rem;
		z-index: 0;
	}

	.sm-price-tag {
		position: relative;
		display: grid;
		place-items: center;
		gap: 0.05rem;
		width: 6.6rem;
		height: 7rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1rem;
		background: linear-gradient(#f6cd8b, #dca55e);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.28rem #fff7e6,
			0 0.3rem 0 #8f5f33;
		z-index: 2;
	}

	.sm-price-hole {
		position: absolute;
		top: 0.44rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #8f5f33;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.3);
		z-index: 2;
	}

	.sm-price-emblem {
		position: relative;
		margin-top: 0.55rem;
		width: 0.72rem;
		height: 0.66rem;
		border-radius: 48% 48% 50% 50%;
		background: radial-gradient(circle at 34% 30%, #ff9a8f 0 22%, #e4574f 60%, #c23c35 100%);
	}

	.sm-price-emblem::after {
		content: '';
		position: absolute;
		right: -0.28rem;
		top: -0.14rem;
		width: 0.4rem;
		height: 0.2rem;
		border-radius: 70% 20% 70% 20%;
		background: #6aa84f;
		transform: rotate(-24deg);
	}

	.sm-price-num {
		margin-top: -0.05rem;
		font-size: 3.1rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.sm-price-wrap.good .sm-price-tag {
		box-shadow:
			inset 0 0 0 0.28rem #eef9ea,
			0 0 0.7rem rgba(245, 166, 35, 0.75);
	}

	.sm-crates {
		flex: none;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		z-index: 1;
	}

	.sm-crate {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		width: 4.3rem;
		height: 3.65rem;
		padding: 0.2rem 0.14rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(180deg, #e3ad6a 0 0.5rem, #c88b49 0.5rem 0.6rem);
		border: 2.5px solid #9b6a3a;
		box-shadow: 0 0.22rem 0 #8a5c30;
	}

	.sm-fruit {
		display: block;
		width: 1.82rem;
		height: 1.82rem;
	}

	.sm-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-register {
		position: relative;
		flex: none;
		width: 3.8rem;
		height: 4.9rem;
		z-index: 1;
		margin-bottom: 0.05rem;
	}

	.sm-reg-top {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 1.05rem;
		height: 1.2rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: linear-gradient(#fff3df, #f0d5ad);
		border: 2.5px solid #9b6a3a;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		z-index: 2;
	}

	.sm-reg-top i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #e4574f;
	}

	.sm-reg-top i:nth-child(2) {
		background: #f5a623;
	}

	.sm-reg-top i:nth-child(3) {
		background: #5da85f;
	}

	.sm-reg-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 2.15rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		background: linear-gradient(#5c9c8e, #3f7f74);
		border: 2.5px solid #2f6259;
		z-index: 1;
	}

	.sm-reg-drawer {
		position: absolute;
		left: 0.02rem;
		right: 0.02rem;
		bottom: 0;
		height: 1.1rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(#6fae9f, #4a8a7d);
		border: 2.5px solid #2f6259;
		box-shadow: 0 0.18rem 0 #234b44;
		z-index: 2;
	}

	.sm-reg-bell {
		position: absolute;
		left: 50%;
		top: 0.08rem;
		transform: translateX(-50%);
		width: 1.4rem;
		height: 1.2rem;
		border-radius: 1rem 1rem 0.24rem 0.24rem;
		background: radial-gradient(circle at 36% 30%, #ffe89a, #f5a623 72%);
		border: 2.5px solid #b97a2a;
		transform-origin: 50% 95%;
		z-index: 3;
	}

	.sm-register.ring .sm-reg-bell {
		animation: mc-bell-ring 560ms ease-in-out 2;
	}

	.sm-ding {
		position: absolute;
		top: -1.35rem;
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #f5a623;
		color: #f5a623;
		font-size: 0.85rem;
		font-weight: 900;
		line-height: 1;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 70, 10, 0.22);
		animation: mc-ding-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		z-index: 6;
	}

	.sm-cards {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		padding: 0.3rem 0;
	}

	.sm-card {
		position: relative;
		width: 5.4rem;
		height: 5rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.5rem 0.3rem 0.25rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		background: linear-gradient(#f0c180, #dda05c);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.24rem #fff4df,
			0 0.34rem 0 #8a5c30;
		color: #4a2c2a;
		font-weight: 900;
	}

	.sm-card-hole {
		position: absolute;
		top: 0.48rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #8f5f33;
	}

	.sm-card-wood {
		position: absolute;
		inset: 0.5rem 0.55rem 0.5rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 0.62rem,
			rgba(150, 95, 40, 0.16) 0.62rem 0.7rem
		);
		pointer-events: none;
	}

	.sm-card-num {
		margin-top: 0.3rem;
		font-size: 2.45rem;
		line-height: 1;
	}

	.sm-tray {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.45rem 0.85rem 0.55rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(45deg, #e6b877 0 0.42rem, #d8a461 0.42rem 0.84rem), #d8a461;
		border: 3px solid #b37b3d;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 247, 230, 0.55),
			0 0.3rem 0 #9b6a3a;
		box-sizing: border-box;
	}

	.sm-coin-btn {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.26rem;
		border-radius: 50%;
		background: #fff7e4;
		border: 3px solid #c98a2c;
		box-shadow: 0 0.26rem 0 #a86c22;
	}

	.sm-coin-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-card:not(:disabled):hover,
	.sm-coin-btn:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sm-card.good,
	.sm-coin-btn.good {
		background: #dff5d8;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.24rem #f3fcef,
			0 0.32rem 0 #3f8f42;
		animation: mc-hop 520ms ease;
	}

	.sm-card.wrong,
	.sm-coin-btn.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			inset 0 0 0 0.24rem #fff5f4,
			0 0.3rem 0 #b93a34;
		animation: mc-wobble 460ms ease-in-out;
	}

	.sm-card.hint,
	.sm-coin-btn.hint {
		animation: sm-hint-glow 0.95s ease-in-out infinite;
	}

	@keyframes mc-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-0.45rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes mc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-1.5deg);
		}
	}

	@keyframes mc-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1.15) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes mc-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		65% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes mc-ribbon-pop {
		0% {
			transform: translateX(-50%) translateY(0.5rem) scale(0.5);
			opacity: 0;
		}
		60% {
			transform: translateX(-50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes mc-bunny-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		30% {
			transform: translateY(-0.65rem) rotate(-3deg);
		}
		60% {
			transform: translateY(0) rotate(2deg);
		}
		78% {
			transform: translateY(-0.22rem);
		}
	}

	@keyframes mc-bunny-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-7deg);
		}
		55% {
			transform: rotate(6deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	@keyframes mc-bell-ring {
		0%,
		100% {
			transform: translateX(-50%) rotate(0);
		}
		15% {
			transform: translateX(-50%) rotate(18deg);
		}
		35% {
			transform: translateX(-50%) rotate(-16deg);
		}
		55% {
			transform: translateX(-50%) rotate(12deg);
		}
		75% {
			transform: translateX(-50%) rotate(-8deg);
		}
	}

	@keyframes mc-ding-pop {
		0% {
			transform: translateX(-50%) translateY(0.4rem) scale(0.5);
			opacity: 0;
		}
		55% {
			transform: translateX(-50%) translateY(-0.15rem) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.32rem rgba(255, 214, 110, 0.36),
				0 0 1.1rem rgba(255, 214, 110, 0.65);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 0.5rem rgba(255, 214, 110, 0.22),
				0 0 1.4rem rgba(255, 214, 110, 0.75);
		}
	}

	@keyframes sm-rays-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes sm-coin-lean {
		0%,
		100% {
			transform: rotate(-7deg) translateY(0);
		}
		50% {
			transform: rotate(-3deg) translateY(-0.14rem);
		}
	}

	@keyframes sm-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.1rem rgba(245, 166, 35, 0.25));
		}
		50% {
			filter: drop-shadow(0 0 0.45rem rgba(245, 166, 35, 0.8));
		}
	}

	@keyframes sm-hint-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.1);
		}
	}

	@media (max-width: 640px) {
		.mc-prompt {
			font-size: 0.95rem;
			padding: 0.2rem 0.8rem;
		}
		.sm-help-line {
			font-size: 0.78rem;
			padding: 0.24rem 0.6rem;
		}
		.sm-hint {
			font-size: 1.05rem;
			padding: 0.7rem 1rem;
		}

		/* Sunny stall — mobile */
		.sm-stage {
			min-height: 24.2rem;
			padding: 2.82rem 0.35rem 0.6rem;
		}
		.sm-awning {
			height: 1.65rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.7rem, #fff7ec 1.7rem 3.4rem);
		}
		.sm-awning::after {
			height: 0.55rem;
			background:
				radial-gradient(circle at 0.85rem 0, #e4574f 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x,
				radial-gradient(circle at 2.55rem 0, #fff7ec 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x;
		}
		.sm-bunting {
			top: 2.25rem;
			left: 0.3rem;
			right: 0.3rem;
		}
		.sm-bunting i {
			width: 0.5rem;
			height: 0.42rem;
		}
		.sm-sign {
			top: 0.95rem;
			width: 1.9rem;
			height: 1.2rem;
			border-radius: 0.36rem;
		}
		.sm-sign::before,
		.sm-sign::after {
			top: -0.36rem;
			height: 0.36rem;
		}
		.sm-sign-apple {
			width: 0.58rem;
			height: 0.55rem;
		}
		.sm-sign-leaf {
			width: 0.34rem;
			height: 0.18rem;
		}
		.sm-sun {
			top: 2.55rem;
			right: 0.95rem;
			width: 1.75rem;
			height: 1.75rem;
		}
		.sm-rays {
			inset: -0.6rem;
		}
		.sm-cloud.c1 {
			left: 0.7rem;
			top: 2.85rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.sm-cloud.c2 {
			right: 3.1rem;
			top: 4.05rem;
			width: 1.8rem;
			height: 0.76rem;
		}
		.sm-hill {
			bottom: 3.6rem;
		}
		.sm-hill.h1 {
			width: 12rem;
			height: 4rem;
		}
		.sm-hill.h2 {
			width: 13rem;
			height: 4.6rem;
		}
		.sm-hill.h3 {
			height: 2.6rem;
		}
		.sm-stall {
			gap: 0.1rem;
			min-height: 9.2rem;
			padding-bottom: 0.9rem;
		}
		.sm-stall::after {
			left: -0.4rem;
			right: -0.4rem;
			height: 0.9rem;
		}
		.sm-bunny {
			width: 2.9rem;
			height: 4.2rem;
		}
		.sm-bunny-art {
			height: 3rem;
		}
		.sm-apron {
			width: 1.8rem;
			height: 1.32rem;
			border-width: 2px;
		}
		.sm-apron i {
			width: 0.78rem;
			height: 0.42rem;
			bottom: 0.18rem;
			border-width: 1px;
		}
		.sm-apron::before {
			width: 2.05rem;
			height: 0.28rem;
			top: -0.14rem;
			border-width: 1px;
		}
		.sm-bow {
			bottom: 1.24rem;
			width: 0.98rem;
			height: 0.42rem;
		}
		.sm-bow i {
			width: 0.46rem;
			height: 0.4rem;
			border-width: 1px;
		}
		.sm-bow b {
			width: 0.28rem;
			height: 0.28rem;
			top: 0.07rem;
			border-width: 1px;
		}
		.sm-stand {
			width: 5.8rem;
			min-height: 6.8rem;
		}
		.sm-dish-wrap,
		.sm-price-wrap {
			height: 6.9rem;
		}
		.sm-big-coin {
			width: 4rem;
			height: 4rem;
			margin-bottom: 0.65rem;
		}
		.sm-coin-shadow {
			bottom: 1.65rem;
			width: 2.6rem;
			height: 0.55rem;
		}
		.sm-dish {
			bottom: 1.3rem;
			width: 5.4rem;
			height: 1.55rem;
		}
		.sm-price-post {
			height: 1.5rem;
			width: 0.78rem;
			bottom: 1.05rem;
		}
		.sm-price-tag {
			width: 4.55rem;
			height: 5rem;
			border-radius: 0.8rem;
			box-shadow:
				inset 0 0 0 0.2rem #fff7e6,
				0 0.24rem 0 #8f5f33;
		}
		.sm-price-hole {
			top: 0.32rem;
			width: 0.38rem;
			height: 0.38rem;
		}
		.sm-price-emblem {
			width: 0.58rem;
			height: 0.54rem;
			margin-top: 0.45rem;
		}
		.sm-price-emblem::after {
			right: -0.22rem;
			top: -0.11rem;
			width: 0.32rem;
			height: 0.16rem;
		}
		.sm-price-num {
			font-size: 2.2rem;
		}
		.sm-crates {
			gap: 0.1rem;
		}
		.sm-crate {
			width: 2.5rem;
			height: 2.4rem;
			padding: 0.1rem 0.06rem;
			border-width: 2px;
		}
		.sm-fruit {
			width: 1.1rem;
			height: 1.1rem;
		}
		.sm-register {
			width: 2.55rem;
			height: 3.4rem;
		}
		.sm-reg-bell {
			width: 1rem;
			height: 0.85rem;
			border-width: 2px;
		}
		.sm-reg-top {
			left: 0.14rem;
			right: 0.14rem;
			top: 0.78rem;
			height: 0.82rem;
			border-width: 2px;
			gap: 0.1rem;
		}
		.sm-reg-top i {
			width: 0.22rem;
			height: 0.22rem;
		}
		.sm-reg-body {
			left: 0.04rem;
			right: 0.04rem;
			top: 1.58rem;
			height: 1.14rem;
			border-width: 2px;
		}
		.sm-reg-drawer {
			height: 0.75rem;
			border-width: 2px;
		}
		.sm-ding {
			top: -0.95rem;
			width: 1.2rem;
			height: 1.2rem;
			font-size: 0.68rem;
			border-width: 1.5px;
		}
		.sm-card {
			width: 4.9rem;
			height: 4.5rem;
			border-radius: 0.85rem;
			box-shadow:
				inset 0 0 0 0.18rem #fff4df,
				0 0.26rem 0 #8a5c30;
		}
		.sm-card-num {
			font-size: 2.1rem;
		}
		.sm-card-hole {
			top: 0.38rem;
			width: 0.34rem;
			height: 0.34rem;
		}
		.sm-cards {
			gap: 0.6rem;
		}
		.sm-tray {
			gap: 0.5rem;
			padding: 0.38rem 0.6rem 0.46rem;
		}
		.sm-coin-btn {
			width: 3.9rem;
			height: 3.9rem;
			padding: 0.2rem;
		}
		.mc-check {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.92rem;
			top: -0.5rem;
			right: -0.5rem;
		}
		.mc-ribbon {
			top: 4.1rem;
			font-size: 1.05rem;
			padding: 0.16rem 0.75rem 0.2rem;
		}
		.mc-win-art {
			width: 10rem;
		}
		.mc-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mc-pip,
		.mc-opt,
		.sm-stage,
		.sm-dish-wrap,
		.sm-price-wrap,
		.sm-sun::after,
		.sm-rays,
		.sm-cloud,
		.sm-big-coin,
		.sm-bunny,
		.sm-reg-bell,
		.sm-ding,
		.mc-ribbon,
		.mc-check,
		.mc-spark,
		.sm-card,
		.sm-coin-btn {
			animation: none !important;
			transition: none !important;
		}
		.mc-burst {
			display: none !important;
		}
		.sm-card:not(:disabled):hover,
		.sm-coin-btn:not(:disabled):hover {
			transform: none;
		}
	}
</style>
