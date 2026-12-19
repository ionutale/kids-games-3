<script lang="ts">
	/**
	 * Add the fruit — Sunny market stall (Conveyor & register).
	 * A honey-awning market stall turns the two fruit groups into a slatted
	 * conveyor belt: tap a fruit and it rides the belt into the next numbered
	 * plate (the belt nudges and the rollers spin), then ring up the total on
	 * the toy cash register. A wrong key wobbles coral and shows the chosen
	 * number on the display with a 900 ms lock; the right key turns green, the
	 * display shows the total, the coin drawer pops open, six sparks burst and
	 * the honey pip fills after the hold.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		ADDING_ROUNDS_PER_LEVEL,
		MAX_ADDING_LEVEL,
		getAddingLevel,
		makeTotalOptions,
		pickSums,
		totalOf,
		type Sum
	} from '#lib/adding.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const FLY_MS = 320;
	const SIDES = ['left', 'right'] as const;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let sums = $state<Sum[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let options = $state<number[]>([]);
	let placed = $state<string[]>([]);
	let flies = $state<
		{ id: number; left: number; top: number; mx: number; my: number; dx: number; dy: number }[]
	>([]);
	let nextFly = 0;
	let nudge = $state(false);
	let spinKey = $state(0);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<number | null>(null);
	let rightValue = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;
	let nudgeTimer: ReturnType<typeof setTimeout> | null = null;
	const flyTimers = new Set<ReturnType<typeof setTimeout>>();

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getAddingLevel(levelNumber));
	const current = $derived(sums !== null ? (sums[roundIndex] ?? null) : null);
	const total = $derived(current ? totalOf(current) : 0);
	const ready = $derived(current !== null && placed.length >= total);
	const busy = $derived(feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintChoice = $derived(
		stage === 2 && feedback === null && !won && current !== null ? total : null
	);
	const display = $derived(
		feedback === 'correct' && rightValue !== null
			? String(rightValue)
			: feedback === 'wrong' && wrongValue !== null
				? String(wrongValue)
				: '?'
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/adding', { locale }));
	const nextHref = $derived(localizeHref(`/play/adding/${levelNumber + 1}`, { locale }));

	const prefersReduced = (): boolean =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
	function clearAdvanceTimer(): void {
		if (advanceTimer) {
			clearTimeout(advanceTimer);
			advanceTimer = null;
		}
	}
	function clearNudgeTimer(): void {
		if (nudgeTimer) {
			clearTimeout(nudgeTimer);
			nudgeTimer = null;
		}
	}
	function clearFlights(): void {
		for (const timer of flyTimers) clearTimeout(timer);
		flyTimers.clear();
		flies = [];
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearAdvanceTimer();
		clearNudgeTimer();
		clearFlights();
		nudge = false;
	}
	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}
	function remaining(side: 'left' | 'right'): number {
		if (!current) return 0;
		const count = side === 'left' ? current.left : current.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!placed.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function startRound(): void {
		if (!config || sums === null || current === null) return;
		clearFlights();
		clearNudgeTimer();
		nudge = false;
		options = makeTotalOptions(config, current);
		placed = [];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		sums = pickSums(config);
		roundIndex = 0;
		pips = Array.from({ length: ADDING_ROUNDS_PER_LEVEL }, () => false);
		feedback = null;
		wrongValue = null;
		rightValue = null;
		spinKey = 0;
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		sums = null;
		roundIndex = 0;
		pips = [false, false, false];
		options = [];
		placed = [];
		flies = [];
		nextFly = 0;
		nudge = false;
		spinKey = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['adding'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			decide();
		}
	});

	function decide(): void {
		syncLevel();
	}

	function askForHelp(): void {
		if (won || sums === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function placeFruit(token: string): void {
		if (won || sums === null || current === null || busy || ready) return;
		poke();
		const placeIdx = placed.length;
		const srcEl = document.querySelector(`.ad-fruit[data-token="${token}"]`);
		const plateEl = document.querySelector(`.ad-plate[data-slot="${placeIdx + 1}"]`);
		const srcRect = srcEl?.getBoundingClientRect();
		const toRect = plateEl?.getBoundingClientRect();
		placed = [...placed, token];
		if (prefersReduced()) return;
		if (srcRect && toRect) {
			const from = { x: srcRect.left + srcRect.width / 2, y: srcRect.top + srcRect.height / 2 };
			const to = { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 };
			const dx = to.x - from.x;
			const dy = to.y - from.y;
			const id = nextFly++;
			flies = [
				...flies,
				{ id, left: from.x, top: from.y, mx: dx * 0.5, my: dy * 0.5 - 34, dx, dy }
			];
			const timer = setTimeout(() => {
				flyTimers.delete(timer);
				flies = flies.filter((f) => f.id !== id);
			}, FLY_MS);
			flyTimers.add(timer);
		}
		spinKey += 1;
		clearNudgeTimer();
		nudge = true;
		nudgeTimer = setTimeout(() => {
			nudgeTimer = null;
			nudge = false;
		}, 230);
	}

	function answer(value: number): void {
		if (won || sums === null || current === null || busy || !ready) return;
		poke();
		if (value === total) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			clearAdvanceTimer();
			const snapshot = sums;
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive || !snapshot) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				rightValue = null;
				clearFlights();
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearNudgeTimer();
					nudge = false;
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'adding', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.adding_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ad-prompt">…</p>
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
			{#if current && sums}
				<div class="ad-wrap">
					<p class="ad-prompt">{m.adding_name()}</p>
					<p class="ad-help-line">{m.adding_market_help()}</p>
					<div class="ad-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="ad-pip" class:full={done}></span>
						{/each}
					</div>

					<div class="ad-stage" data-feedback={feedback ?? ''} data-round={roundIndex + 1}>
						<span class="ad-wall" aria-hidden="true"></span>
						<span class="ad-awning" aria-hidden="true"></span>
						<span class="ad-counter" aria-hidden="true"></span>
						<div class="ad-belt-row" style={`--n:${config.maxTotal}`}>
							<span class="ad-roller left" aria-hidden="true">
								{#key spinKey}<i></i>{/key}
							</span>
							<div
								class="ad-belt"
								class:nudge
								class:good={feedback === 'correct'}
								class:look
								aria-hidden="true"
							>
								{#each Array.from({ length: config.maxTotal }, (_, i) => i) as i (i)}
									{@const token = placed[i]}
									<span
										class="ad-plate"
										class:filled={!!token}
										class:latest={!!token && i === placed.length - 1 && feedback === null}
										class:next={!token && i === placed.length && !ready}
										data-slot={i + 1}
									>
										<span class="ad-plate-num">{i + 1}</span>
										{#if token}
											<span class="ad-plate-fruit"><FruitArt fruit={config.fruit} {i} /></span>
										{/if}
									</span>
								{/each}
								{#if feedback === 'correct' && rightValue !== null}
									<span class="ad-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="ad-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<span class="ad-roller right" aria-hidden="true">
								{#key spinKey}<i></i>{/key}
							</span>
						</div>
						<div class="ad-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="ad-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? current.left : current.right}
								<div class="ad-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !placed.includes(token)}
											<button
												class="ad-fruit"
												data-token={token}
												type="button"
												disabled={ready || busy}
												aria-label={m.adding_name()}
												onclick={() => placeFruit(token)}
											>
												<FruitArt fruit={config.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if remaining(side) === 0}
										<span class="ad-empty" aria-hidden="true">✓</span>
									{/if}
								</div>
							{/each}
						</div>
						<div
							class="ad-register"
							class:good={feedback === 'correct' && rightValue !== null}
							class:wrong={feedback === 'wrong' && wrongValue !== null}
						>
							<div class="ad-reg-body">
								<span
									class="ad-display"
									class:good={feedback === 'correct' && rightValue !== null}
									class:retry={feedback === 'wrong' && wrongValue !== null}
									aria-hidden="true"
								>
									{display}
								</span>
								<div class="ad-keys" role="group" aria-label={m.adding_name()}>
									{#each options as option (option)}
										<button
											class="ad-key"
											class:good={feedback === 'correct' && rightValue === option}
											class:wrong={feedback === 'wrong' && wrongValue === option}
											class:hint={hintChoice === option}
											data-value={option}
											type="button"
											disabled={!ready || busy}
											aria-label={String(option)}
											onclick={() => answer(option)}
										>
											{option}
										</button>
									{/each}
								</div>
							</div>
							<span
								class="ad-drawer"
								class:open={feedback === 'correct' && rightValue !== null}
								aria-hidden="true"
							>
								<i></i>
							</span>
						</div>
					</div>

					<p
						class="feedback ad-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box ad-hint">
							{#if stage === 1}
								{m.adding_hint_count()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="ad-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="ad-win-art" aria-hidden="true">
					<span class="ad-win-cue"><FruitArt fruit="apple" /></span>
					<span class="ad-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="ad-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_ADDING_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_ADDING_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#each flies as fly (fly.id)}
	<span
		class="ad-fly"
		style={`left:${fly.left}px; top:${fly.top}px; --mx:${fly.mx}px; --my:${fly.my}px; --dx:${fly.dx}px; --dy:${fly.dy}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={config?.fruit ?? 'apple'} i={0} />
	</span>
{/each}

<style>
	.ad-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ad-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.ad-help-line {
		margin: 0 auto 0.35rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.ad-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.ad-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.ad-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.ad-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ── Market stall + conveyor belt + register ───────────────────────────── */
	.ad-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff8ea;
	}

	.ad-wall {
		position: absolute;
		inset: 0 0 30% 0;
		background:
			radial-gradient(circle at 14% 30%, rgba(255, 255, 255, 0.7) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.26) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffefdc 100%);
		pointer-events: none;
		z-index: 0;
	}

	.ad-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 1.5rem, #fff7ea 1.5rem 3rem);
		box-shadow: 0 0.2rem 0.35rem rgba(90, 55, 25, 0.16);
		pointer-events: none;
		z-index: 1;
	}

	.ad-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.75rem 0, #ffd66e 0 0.75rem, transparent 0.78rem) 0 0 / 1.5rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff7ea 0 0.75rem, transparent 0.78rem) 0.75rem 0 /
				1.5rem 0.62rem repeat-x;
	}

	.ad-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 29%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.ad-belt-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		width: min(100%, calc(var(--n) * 3.05rem + (var(--n) - 1) * 0.22rem + 2.2rem));
		margin-top: 4.4rem;
	}

	.ad-roller {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		border: 2.5px solid #7d4f24;
		background: radial-gradient(circle, #fff3d6 0 22%, #c88f4e 24% 58%, #96602c 60%);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		overflow: hidden;
	}

	.ad-roller i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background:
			linear-gradient(90deg, transparent 45%, #7d4f24 45% 55%, transparent 55%),
			linear-gradient(0deg, transparent 45%, #7d4f24 45% 55%, transparent 55%);
		animation: ad-roll 420ms linear;
	}

	.ad-belt {
		position: relative;
		flex: 1;
		min-width: 0;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.22rem;
		padding: 0.38rem 0.36rem;
		border-radius: 0.75rem;
		border: 3px solid #a66f38;
		background: repeating-linear-gradient(90deg, #d9a35c 0 1.1rem, #c98f4e 1.1rem 2.2rem);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.4),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
	}

	.ad-belt.look {
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.4),
			0 0 0 0.28rem rgba(245, 166, 35, 0.36),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		animation: ad-look-pulse 1.2s ease-in-out infinite;
	}

	.ad-belt.nudge {
		animation: ad-belt-nudge 220ms ease;
	}

	.ad-belt.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.4),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.26rem 0 #4f9f4a;
		animation: ad-belt-ok 460ms ease;
	}

	.ad-plate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.2rem;
		border-radius: 0.5rem;
		border: 2px dashed #ecd9bd;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.ad-plate-num {
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.ad-plate.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		animation: ad-next-pulse 1.3s ease-in-out infinite;
	}

	.ad-plate.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.ad-plate.filled .ad-plate-num {
		color: #7a4a12;
	}

	.ad-plate-fruit {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
	}

	.ad-plate-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ad-plate.latest .ad-plate-fruit {
		animation: ad-load 300ms cubic-bezier(0.3, 1.45, 0.55, 1) both;
	}

	.ad-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ad-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: ad-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.ad-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.ad-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.ad-crates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 1.05rem;
		width: 100%;
	}

	.ad-plus {
		font-size: 1.8rem;
		font-weight: 800;
		color: #e4574f;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.ad-crate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: min(10.4rem, 41%);
		min-height: 5.1rem;
		padding: 0.38rem 0.34rem 0.45rem;
		box-sizing: border-box;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.14rem,
				transparent 0.14rem 2.2rem
			),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.26);
	}

	.ad-fruit {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 0;
		border-radius: 0.55rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 130ms ease,
			background 130ms ease;
	}

	.ad-fruit:hover:not(:disabled) {
		transform: translateY(-0.18rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.ad-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.ad-fruit:disabled {
		cursor: default;
	}

	.ad-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.ad-empty {
		font-size: 1.05rem;
		font-weight: 900;
		color: #fff7e6;
		text-shadow: 0 0.06rem 0 rgba(90, 55, 20, 0.35);
	}

	.ad-register {
		position: relative;
		z-index: 2;
		margin-top: auto;
		margin-bottom: 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.ad-register.wrong {
		animation: ad-shake 420ms ease;
	}

	.ad-reg-body {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		width: 17rem;
		padding: 0.55rem 0.7rem 0.7rem;
		border-radius: 0.95rem 0.95rem 0.55rem 0.55rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #9fe3e8, #57b7c2);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0.3rem 0 rgba(45, 105, 115, 0.32),
			0 0.5rem 0.8rem rgba(40, 60, 60, 0.24);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ad-register.good .ad-reg-body {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0 0 0.26rem rgba(111, 191, 115, 0.35),
			0 0.3rem 0 #3f8f4a;
	}

	.ad-register.wrong .ad-reg-body {
		border-color: #e4574f;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0 #c0453e;
	}

	.ad-display {
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 2.05rem;
		border-radius: 0.45rem;
		border: 2.5px solid #3f8f9a;
		background: #e9fbff;
		box-shadow: inset 0 0.14rem 0.24rem rgba(30, 70, 80, 0.25);
		color: #2d5a62;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.ad-display.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.ad-display.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.ad-keys {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
	}

	.ad-key {
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.25rem;
		padding: 0;
		border-radius: 0.7rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #fffdf7, #fff1d6);
		color: #4a342e;
		font: inherit;
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.24rem 0 #2f727c,
			0 0.4rem 0.55rem rgba(30, 60, 65, 0.24);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.ad-key:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.ad-key:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.ad-key:not(:disabled):active {
		transform: translateY(0.12rem);
	}

	.ad-key:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ad-key.hint {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffecc4);
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.28rem rgba(245, 166, 35, 0.38),
			0 0.24rem 0 #b97b3c;
		animation: ad-hint-pulse 0.95s ease-in-out infinite;
	}

	.ad-key.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.ad-key.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: ad-shake 420ms ease;
	}

	.ad-drawer {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 14rem;
		height: 1.3rem;
		margin-top: -0.24rem;
		border-radius: 0 0 0.55rem 0.55rem;
		border: 3px solid #3f8f9a;
		border-top: 0;
		background: linear-gradient(180deg, #7fd0d8, #4fb0bb);
		box-shadow: 0 0.22rem 0 rgba(45, 105, 115, 0.28);
		box-sizing: border-box;
		transition:
			transform 200ms cubic-bezier(0.3, 1.4, 0.55, 1),
			background 180ms ease,
			border-color 180ms ease;
	}

	.ad-drawer i {
		display: block;
		width: 1.8rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #2f727c;
	}

	.ad-drawer.open {
		transform: translateY(0.42rem);
		background: linear-gradient(180deg, #cdeec6, #9cd694);
		border-color: #4f9f4a;
	}

	.ad-drawer.open i {
		background: #2d6b32;
	}

	.ad-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.ad-hint {
		margin-top: 0.85rem;
	}

	.ad-fly {
		position: fixed;
		z-index: 96;
		width: 2.7rem;
		height: 2.7rem;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: ad-fly 320ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
		will-change: transform;
	}

	.ad-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(60, 45, 20, 0.28));
	}

	.ad-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.ad-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.ad-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ad-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ad-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@keyframes ad-spark {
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

	@keyframes ad-roll {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes ad-look-pulse {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ad-hint-pulse {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes ad-belt-nudge {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-0.12rem);
		}
	}

	@keyframes ad-belt-ok {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.2rem) rotate(-0.5deg);
		}
		65% {
			transform: translateY(-0.08rem) rotate(0.4deg);
		}
	}

	@keyframes ad-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.44);
		}
	}

	@keyframes ad-load {
		0% {
			transform: translateY(-0.5rem) scale(0.45);
			opacity: 0.4;
		}
		65% {
			transform: translateY(0.04rem) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes ad-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes ad-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes ad-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.92) rotate(-3deg);
		}
		48% {
			transform: translate(calc(-50% + var(--mx)), calc(-50% + var(--my))) scale(1.16) rotate(5deg);
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.72) rotate(0deg);
		}
	}

	@media (max-width: 640px) {
		.ad-prompt {
			font-size: 1.6rem;
		}
		.ad-help-line {
			font-size: 0.86rem;
		}
		.ad-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.ad-awning {
			height: 1.9rem;
		}
		.ad-awning::after {
			height: 0.5rem;
		}
		.ad-belt-row {
			gap: 0.18rem;
			width: min(100%, calc(var(--n) * 2.3rem + (var(--n) - 1) * 0.14rem + 1.9rem));
			margin-top: 3.4rem;
		}
		.ad-roller {
			width: 1.45rem;
			height: 1.45rem;
			border-width: 2px;
		}
		.ad-belt {
			gap: 0.14rem;
			padding: 0.28rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.6rem;
		}
		.ad-plate {
			height: 2.85rem;
			border-radius: 0.4rem;
		}
		.ad-plate-num {
			font-size: 0.54rem;
		}
		.ad-plate-fruit {
			width: 1.45rem;
			height: 1.45rem;
		}
		.ad-crates {
			gap: 0.45rem;
			margin-top: 0.8rem;
		}
		.ad-crate {
			width: min(8.6rem, 43%);
			min-height: 4.8rem;
			padding: 0.3rem 0.22rem 0.4rem;
			border-width: 2.5px;
		}
		.ad-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.ad-plus {
			font-size: 1.45rem;
		}
		.ad-register {
			margin-bottom: 0.75rem;
		}
		.ad-reg-body {
			width: 14.6rem;
			padding: 0.45rem 0.55rem 0.6rem;
			gap: 0.32rem;
			border-width: 2.5px;
		}
		.ad-display {
			width: 4.6rem;
			height: 1.8rem;
			font-size: 1.1rem;
			border-width: 2px;
		}
		.ad-keys {
			gap: 0.4rem;
		}
		.ad-key {
			width: 3.35rem;
			height: 2.85rem;
			font-size: 1.5rem;
			border-width: 2.5px;
			border-radius: 0.6rem;
		}
		.ad-drawer {
			width: 12.2rem;
			height: 1.1rem;
			border-width: 2.5px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ad-pip,
		.ad-plate,
		.ad-key,
		.ad-fruit,
		.ad-belt,
		.ad-reg-body,
		.ad-display,
		.ad-drawer {
			transition: none;
		}
		.ad-spark,
		.ad-roller i,
		.ad-belt.look,
		.ad-belt.nudge,
		.ad-belt.good,
		.ad-plate.next,
		.ad-plate.latest .ad-plate-fruit,
		.ad-register.wrong,
		.ad-key.hint,
		.ad-key.good,
		.ad-key.wrong {
			animation: none;
		}
		.ad-burst,
		.ad-fly {
			display: none;
		}
	}
</style>
