<script lang="ts">
	/**
	 * Match the number — Golden lakeside count-along.
	 * A golden-hour storybook lakeside turns number matching into a picnic count-along:
	 * the folded number card shows the target numeral and its honey dots, and 2 or 3
	 * honey-rim ceramic plates sit on the blue gingham blanket. Tapping a plate locks
	 * the plates and counts that plate's fruit one by one — honey rings, a honey count
	 * chip 1…n and card dots that light up to the target. A plate with exactly the
	 * target fruit hops green, bursts six sparks and plays the cheer; any other plate
	 * wobbles coral and locks for 900 ms (no fail state, misses counted). The honey
	 * pip waits through the 1040 ms hold, then fills and advances the round or wins.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MATCH_ROUNDS,
		MAX_MATCH_LEVEL,
		getMatchLevel,
		pickRounds,
		type MatchRound
	} from '#lib/match-count.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const COUNT_FIRST_MS = 170;
	const COUNT_STEP_MS = 210;
	const COUNT_SETTLE_MS = 300;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<MatchRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let activePlate = $state<number | null>(null);
	let counted = $state(0);
	let wrongPlate = $state<number | null>(null);
	let rightPlate = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let countTimer: ReturnType<typeof setTimeout> | null = null;
	let settleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMatchLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null || activePlate !== null);
	const counting = $derived(activePlate !== null && feedback === null);
	const stageFeedback = $derived(feedback ?? (activePlate !== null ? 'counting' : ''));
	const targetDots = $derived(Array.from({ length: current?.target ?? 0 }, (_, i) => i));
	const litDots = $derived(activePlate !== null ? Math.min(counted, current?.target ?? 0) : 0);
	const look = $derived(
		stage === 1 && feedback === null && activePlate === null && !won && current !== null
	);
	const hintsVisible = $derived(
		stage >= 1 && feedback !== 'correct' && activePlate === null && !won && current !== null
	);
	const hintPlate = $derived.by(() => {
		if (stage !== 2 || feedback !== null || activePlate !== null || won || current === null) {
			return -1;
		}
		return current.piles.findIndex((count) => count === current.target);
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/match-count', { locale }));
	const nextHref = $derived(localizeHref(`/play/match-count/${levelNumber + 1}`, { locale }));

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearCountTimer(): void {
		if (countTimer) {
			clearTimeout(countTimer);
			countTimer = null;
		}
	}
	function clearSettleTimer(): void {
		if (settleTimer) {
			clearTimeout(settleTimer);
			settleTimer = null;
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
		clearCountTimer();
		clearSettleTimer();
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetCountMarks(): void {
		feedback = null;
		activePlate = null;
		counted = 0;
		wrongPlate = null;
		rightPlate = null;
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
		resetCountMarks();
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
		pips = Array.from({ length: MATCH_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MATCH_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetCountMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['match-count'].cleared, levelNumber);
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

	function countStep(index: number, count: number, next: number): void {
		if (!alive || activePlate !== index || feedback !== null) return;
		counted = next;
		clearCountTimer();
		clearSettleTimer();
		if (next >= count) {
			settleTimer = setTimeout(() => {
				settleTimer = null;
				resolveCount(index, count);
			}, COUNT_SETTLE_MS);
		} else {
			countTimer = setTimeout(() => {
				countTimer = null;
				countStep(index, count, next + 1);
			}, COUNT_STEP_MS);
		}
	}
	function resolveCount(index: number, count: number): void {
		if (
			!alive ||
			won ||
			activePlate !== index ||
			feedback !== null ||
			rounds === null ||
			current === null
		) {
			return;
		}
		const snapshot = rounds;
		const roundAtResolve = roundIndex;
		if (count === current.target) {
			wrongPlate = null;
			rightPlate = index;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtResolve + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtResolve ? true : done));
				resetCountMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'match-count', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtResolve + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightPlate = null;
			wrongPlate = index;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetCountMarks();
			}, WRONG_MS);
		}
	}
	function countPlate(index: number): void {
		if (won || rounds === null || current === null || busy) return;
		const count = current.piles[index];
		if (count === undefined) return;
		poke();
		clearRoundTimers();
		activePlate = index;
		counted = 0;
		wrongPlate = null;
		rightPlate = null;
		feedback = null;
		countTimer = setTimeout(() => {
			countTimer = null;
			countStep(index, count, 1);
		}, COUNT_FIRST_MS);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.match_name()}</title>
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
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="mc-wrap">
					<p class="mc-prompt">{m.match_name()}</p>
					<p class="mc-help-line">{m.match_picnic_help()}</p>
					<div class="mc-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="mc-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="mc-stage"
						class:look
						data-feedback={stageFeedback}
						data-round={roundIndex + 1}
						data-target={current.target}
						data-counted={activePlate !== null ? counted : 0}
						data-active={activePlate ?? ''}
					>
						<span class="mc-sky" aria-hidden="true"></span>
						<span class="mc-sun" aria-hidden="true"></span>
						<span class="mc-cloud c1" aria-hidden="true"></span>
						<span class="mc-cloud c2" aria-hidden="true"></span>
						<span class="mc-hill back" aria-hidden="true"></span>
						<span class="mc-hill front" aria-hidden="true"></span>
						<span class="mc-lake" aria-hidden="true"></span>
						<span class="mc-boat" aria-hidden="true">
							<i class="mc-boat-hull"></i>
							<i class="mc-boat-mast"></i>
							<i class="mc-boat-sail main"></i>
							<i class="mc-boat-sail jib"></i>
						</span>
						<i class="mc-pad p1" aria-hidden="true"></i>
						<i class="mc-pad p2" aria-hidden="true"></i>
						<i class="mc-reed r1" aria-hidden="true"></i>
						<i class="mc-reed r2" aria-hidden="true"></i>
						<i class="mc-reed r3" aria-hidden="true"></i>
						<i class="mc-reed r4" aria-hidden="true"></i>
						<i class="mc-butterfly b1" aria-hidden="true"></i>
						<i class="mc-butterfly b2" aria-hidden="true"></i>
						<span class="mc-lights" aria-hidden="true">
							{#each Array.from({ length: 7 }, (_, i) => i) as i (i)}
								<i class="mc-bulb"></i>
							{/each}
						</span>
						<span class="mc-blanket" aria-hidden="true"></span>
						<i class="mc-flower f1" aria-hidden="true"></i>
						<i class="mc-flower f2" aria-hidden="true"></i>
						<i class="mc-flower f3" aria-hidden="true"></i>
						<i class="mc-flower f4" aria-hidden="true"></i>

						<div class="mc-card" class:look>
							<span class="mc-card-tab" aria-hidden="true"><i class="mc-card-drop"></i></span>
							<strong class="mc-card-num">{current.target}</strong>
							<span class="mc-card-dots" aria-hidden="true">
								{#each targetDots as dot (dot)}
									<i class="mc-dot" class:lit={dot < litDots}></i>
								{/each}
							</span>
						</div>

						<span class="mc-hamper" aria-hidden="true">
							<i class="mc-hamper-cloth"></i>
							<i class="mc-hamper-handle"></i>
							<i class="mc-hamper-lid"></i>
						</span>
						<span class="mc-jar" aria-hidden="true">
							<i class="mc-jar-body"></i>
							<i class="mc-jar-lid"></i>
						</span>

						<div class="mc-plates" class:look role="group" aria-label={m.match_name()}>
							{#each current.piles as count, index (index)}
								<button
									class="mc-plate"
									class:counting={counting && activePlate === index}
									class:good={feedback === 'correct' && rightPlate === index}
									class:wrong={feedback === 'wrong' && wrongPlate === index}
									class:hint={hintPlate === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={busy}
									aria-label={String(count)}
									onclick={() => countPlate(index)}
								>
									<span class="mc-fruits" aria-hidden="true">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<span class="mc-fruit" class:counted={activePlate === index && i < counted}>
												<FruitArt fruit={config.fruit} {i} />
											</span>
										{/each}
									</span>
									{#if activePlate === index && counted > 0}
										{#key counted}
											<span class="mc-chip" aria-hidden="true">{counted}</span>
										{/key}
									{/if}
									{#if feedback === 'correct' && rightPlate === index}
										<span class="mc-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="mc-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>

					<p
						class="feedback mc-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box mc-hint">
							{#if stage === 1}
								{m.match_picnic_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="mc-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="mc-win-art" aria-hidden="true">
					<span class="mc-win-cue"><FruitArt fruit="apple" /></span>
					<span class="mc-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="mc-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_MATCH_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_MATCH_LEVEL}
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
	.mc-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.mc-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.mc-help-line {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.mc-pips {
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

	.mc-pip {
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

	.mc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mc-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ── Golden lakeside stage ─────────────────────────────────────────────── */
	.mc-stage {
		position: relative;
		min-height: 31rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #e6c48e;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fde3b8;
	}

	.mc-sky {
		position: absolute;
		inset: 0 0 52% 0;
		background: linear-gradient(180deg, #f4c28a 0%, #ffe1b4 60%, #ffeccb 100%);
		pointer-events: none;
		z-index: 0;
	}

	.mc-sun {
		position: absolute;
		left: 1.5rem;
		top: 2.35rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fff7cf 0 34%, #ffc65a 64%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 212, 130, 0.42),
			0 0 0 1.05rem rgba(255, 212, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.mc-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #fff7ea;
		box-shadow:
			1rem 0.14rem 0 -0.08rem #fff7ea,
			-0.8rem 0.2rem 0 -0.18rem #fff7ea;
		opacity: 0.92;
		animation: mc-cloud-drift 10.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.mc-cloud.c1 {
		left: 5.9rem;
		top: 1.35rem;
	}

	.mc-cloud.c2 {
		right: 1.8rem;
		top: 2.95rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.mc-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.mc-hill.back {
		top: 15.5%;
		height: 15%;
		background: linear-gradient(180deg, #dcc58b, #c0a468);
		z-index: 0;
	}

	.mc-hill.front {
		top: 21%;
		height: 12%;
		background: linear-gradient(180deg, #c6b175, #a3935b);
		z-index: 0;
	}

	.mc-lake {
		position: absolute;
		left: 0;
		right: 0;
		top: 33%;
		height: 17%;
		background: linear-gradient(180deg, #6fb6d0 0%, #458fb0 55%, #6cc0d8 100%);
		z-index: 1;
		pointer-events: none;
	}

	.mc-lake::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			0deg,
			transparent 0 0.55rem,
			rgba(255, 255, 255, 0.28) 0.55rem 0.68rem
		);
		opacity: 0.8;
	}

	.mc-boat {
		position: absolute;
		left: 61%;
		top: 33.2%;
		width: 3.6rem;
		height: 2.3rem;
		z-index: 2;
		pointer-events: none;
		animation: mc-boat-rock 5.2s ease-in-out infinite alternate;
	}

	.mc-boat-hull {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 3.6rem;
		height: 0.78rem;
		background: linear-gradient(180deg, #d9773d, #b85f2f);
		clip-path: polygon(5% 0, 95% 0, 82% 100%, 18% 100%);
	}

	.mc-boat-mast {
		position: absolute;
		left: 1.7rem;
		bottom: 0.72rem;
		width: 0.14rem;
		height: 1.55rem;
		border-radius: 2px;
		background: #8a5a2b;
	}

	.mc-boat-sail {
		position: absolute;
		bottom: 0.78rem;
	}

	.mc-boat-sail.main {
		left: 1.86rem;
		width: 1.3rem;
		height: 1.42rem;
		background: linear-gradient(180deg, #fffaf0, #f4dfbd);
		clip-path: polygon(0 0, 86% 100%, 0 100%);
	}

	.mc-boat-sail.jib {
		left: 0.7rem;
		width: 0.98rem;
		height: 1.08rem;
		background: linear-gradient(180deg, #f6a08e, #e57a6a);
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
	}

	.mc-pad {
		position: absolute;
		width: 1.1rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #6fbf8a;
		border: 1.5px solid #4f9f6b;
		box-shadow: inset 0 0.06rem 0 rgba(255, 255, 255, 0.4);
		z-index: 2;
		pointer-events: none;
	}

	.mc-pad.p1 {
		left: 27%;
		top: 43.2%;
	}

	.mc-pad.p2 {
		left: 43%;
		top: 45.2%;
		width: 0.84rem;
	}

	.mc-pad.p2::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.42rem;
		height: 0.42rem;
		margin-left: -0.21rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #ff9db0 34% 100%);
	}

	.mc-reed {
		position: absolute;
		z-index: 2;
		width: 0.16rem;
		height: 2.5rem;
		top: 38.6%;
		border-radius: 999px;
		background: #5e9f63;
		pointer-events: none;
	}

	.mc-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.42rem;
		height: 1.1rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713a, #7d4d24);
	}

	.mc-reed.r1 {
		left: 1.05rem;
		transform: rotate(-5deg);
	}

	.mc-reed.r2 {
		left: 1.75rem;
		height: 2.1rem;
		top: 40%;
		transform: rotate(5deg);
	}

	.mc-reed.r3 {
		right: 1.1rem;
		height: 2.2rem;
		top: 39.6%;
		transform: rotate(4deg);
	}

	.mc-reed.r4 {
		right: 1.85rem;
		height: 1.9rem;
		top: 41%;
		transform: rotate(-4deg);
	}

	.mc-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.6rem;
		pointer-events: none;
		background:
			radial-gradient(circle at 26% 46%, #ffd66e 0 32%, transparent 34%),
			radial-gradient(circle at 74% 46%, #ff9db0 0 32%, transparent 34%);
		animation: mc-flutter 3.8s ease-in-out infinite alternate;
	}

	.mc-butterfly.b1 {
		right: 22%;
		top: 27%;
	}

	.mc-butterfly.b2 {
		left: 23%;
		top: 24.5%;
		transform: scale(0.82);
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.mc-lights {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 0.42rem;
		height: 2.6rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 5;
		pointer-events: none;
	}

	.mc-lights::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 1.4rem;
		border-top: 2.5px solid #a9713a;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.mc-bulb {
		position: relative;
		width: 1.02rem;
		height: 1.3rem;
		margin-top: 0.2rem;
		border-radius: 46% 46% 50% 50%;
		background: radial-gradient(circle at 36% 32%, #fff7d0 0 26%, #ffc35a 60%, #f2953f);
		box-shadow: 0 0 0.65rem rgba(255, 190, 95, 0.75);
		animation: mc-twinkle 3.6s ease-in-out infinite alternate;
	}

	.mc-bulb:nth-child(2),
	.mc-bulb:nth-child(5) {
		margin-top: 0.7rem;
		background: radial-gradient(circle at 36% 32%, #fff1f0 0 26%, #ff9d94 60%, #ef6f64);
		box-shadow: 0 0 0.65rem rgba(255, 150, 140, 0.7);
		animation-delay: -1.2s;
	}

	.mc-bulb:nth-child(3),
	.mc-bulb:nth-child(6) {
		margin-top: 0.95rem;
		background: radial-gradient(circle at 36% 32%, #eefcff 0 26%, #8fd6ef 60%, #5bb6da);
		box-shadow: 0 0 0.65rem rgba(140, 215, 240, 0.7);
		animation-delay: -2.2s;
	}

	.mc-bulb:nth-child(4) {
		margin-top: 1.05rem;
		animation-delay: -0.6s;
	}

	.mc-bulb:nth-child(7) {
		animation-delay: -2.8s;
	}

	.mc-blanket {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 47.5%;
		bottom: 3%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#b7d9ef 0 25%, #f2faff 0 50%) 0 0 / 1.55rem 1.55rem;
		border: 2.5px solid #fff8ee;
		box-shadow: 0 0.4rem 0.85rem rgba(60, 80, 90, 0.2);
		transform: rotate(-0.7deg);
		z-index: 3;
		pointer-events: none;
	}

	.mc-blanket::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px dashed rgba(255, 255, 255, 0.85);
		border-radius: 0.9rem;
	}

	.mc-flower {
		position: absolute;
		z-index: 5;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		pointer-events: none;
	}

	.mc-flower.f1 {
		left: 7%;
		bottom: 1.1rem;
	}

	.mc-flower.f2 {
		right: 6%;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.mc-flower.f3 {
		left: 8.5%;
		top: 58%;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.mc-flower.f4 {
		left: 31%;
		top: 47.6%;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.mc-card {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		min-width: 6.4rem;
		margin-top: 9.1rem;
		padding: 0.62rem 1.05rem 0.48rem;
		border-radius: 0.55rem 0.55rem 0.85rem 0.85rem;
		border: 2.5px solid #e3c79e;
		border-top-width: 0.62rem;
		border-top-color: #f3d9b0;
		background: linear-gradient(180deg, #fffdf7, #fff5e2);
		box-shadow: 0 0.3rem 0.65rem rgba(70, 60, 40, 0.22);
		transform: rotate(-1.2deg);
		color: #4a342e;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.mc-card.look {
		border-color: #f5a623;
		border-top-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.38),
			0 0.3rem 0.65rem rgba(70, 60, 40, 0.22);
		animation: mc-look-pulse 1.2s ease-in-out infinite;
	}

	.mc-card-tab {
		position: absolute;
		top: -0.92rem;
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #f5a623;
		border: 1.5px solid #b97a1f;
		box-shadow: 0 0.12rem 0 #a3691c;
	}

	.mc-card-drop {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50% 50% 50% 0;
		background: #fff8e6;
		transform: rotate(-45deg);
	}

	.mc-card-num {
		font-size: 2.55rem;
		font-weight: 900;
		line-height: 1;
	}

	.mc-card-dots {
		display: flex;
		gap: 0.16rem;
	}

	.mc-dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 1.5px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.mc-dot.lit {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: scale(1.12);
	}

	.mc-hamper {
		position: absolute;
		right: 0.95rem;
		top: 46.2%;
		z-index: 5;
		width: 4.5rem;
		height: 3.05rem;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(90deg, rgba(118, 72, 28, 0.28) 0 2px, transparent 2px 0.55rem),
			repeating-linear-gradient(0deg, rgba(255, 236, 200, 0.35) 0 2px, transparent 2px 0.48rem),
			linear-gradient(180deg, #e0ac6c, #c48a4f);
		box-shadow:
			0 0.28rem 0 #7d4d24,
			0 0.45rem 0.7rem rgba(60, 40, 20, 0.22);
		pointer-events: none;
	}

	.mc-hamper-cloth {
		position: absolute;
		left: -0.34rem;
		top: -0.86rem;
		width: 1.7rem;
		height: 0.95rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(#f08a78 0 25%, #fff1e3 0 50%) 0 0 / 0.42rem 0.42rem;
		border: 2px solid #d97768;
		transform: rotate(-9deg);
		clip-path: polygon(0 0, 100% 0, 82% 100%, 0 86%);
		z-index: 3;
	}

	.mc-hamper-handle {
		position: absolute;
		left: 50%;
		top: -1.66rem;
		width: 1.9rem;
		height: 1.15rem;
		margin-left: -0.95rem;
		border: 3px solid #a9713a;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 1;
	}

	.mc-hamper-lid {
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.68rem;
		height: 0.72rem;
		border-radius: 0.55rem;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #efc38a, #d29c5e);
		box-sizing: border-box;
		z-index: 2;
	}

	.mc-jar {
		position: absolute;
		left: 1.15rem;
		top: 46.4%;
		z-index: 5;
		width: 2.1rem;
		height: 2.75rem;
		pointer-events: none;
	}

	.mc-jar-body {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.8rem;
		height: 1.95rem;
		border-radius: 0.32rem 0.32rem 0.6rem 0.6rem;
		border: 2.5px solid #c89a52;
		background: linear-gradient(180deg, rgba(255, 244, 214, 0.85), #ffd66e 58%, #f2b64a);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0.16rem 0 #a3691c,
			0 0.3rem 0.4rem rgba(70, 45, 15, 0.22);
		box-sizing: border-box;
	}

	.mc-jar-body::before {
		content: '';
		position: absolute;
		left: 0.22rem;
		top: 0.42rem;
		width: 1.05rem;
		height: 0.7rem;
		border-radius: 0.28rem;
		background: #fff8e6;
		border: 1.5px solid #e3c07f;
		box-sizing: border-box;
	}

	.mc-jar-lid {
		position: absolute;
		left: 0.27rem;
		top: 0;
		width: 1.56rem;
		height: 0.62rem;
		border-radius: 0.3rem 0.3rem 0.15rem 0.15rem;
		background: repeating-linear-gradient(90deg, #f08a78 0 0.3rem, #fff1e3 0.3rem 0.6rem);
		border: 2px solid #c9653a;
		box-sizing: border-box;
		z-index: 2;
	}

	.mc-plates {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin: auto 0 1.55rem;
	}

	.mc-plates.look {
		animation: mc-look-pulse 1.2s ease-in-out infinite;
	}

	.mc-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.4rem;
		height: 8.4rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #e2c184;
		background: radial-gradient(
			circle at 50% 46%,
			#fffdf7 0 55%,
			#f7ecd6 56% 69%,
			#fffaf0 70% 100%
		);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			inset 0 -0.18rem 0.35rem rgba(140, 110, 80, 0.16),
			0 0.3rem 0 #d3b47c,
			0 0.5rem 0.75rem rgba(70, 50, 30, 0.24);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.mc-plate::after {
		content: '';
		position: absolute;
		inset: 0.5rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(214, 168, 92, 0.5);
		pointer-events: none;
	}

	.mc-plate:disabled {
		cursor: default;
	}

	.mc-plate:disabled:not(.good):not(.wrong):not(.counting) {
		opacity: 0.66;
	}

	.mc-plate:not(:disabled):hover {
		transform: translateY(-0.12rem);
	}

	.mc-plate:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.mc-plate.hint {
		border-color: #f5a623;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.3rem rgba(245, 166, 35, 0.42),
			0 0.3rem 0 #d39a2e,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
		animation: mc-hint-pulse 0.95s ease-in-out infinite;
	}

	.mc-plate.counting {
		border-color: #f0b23f;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #d39a2e,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
	}

	.mc-plate.good {
		border-color: #5aa85a;
		background: radial-gradient(
			circle at 50% 46%,
			#f4fcf1 0 55%,
			#dff0da 56% 69%,
			#eef9ea 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(111, 191, 115, 0.42),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
		animation: mc-hop 430ms ease;
	}

	.mc-plate.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 50% 46%,
			#fff6f5 0 55%,
			#f6d3cf 56% 69%,
			#ffe9e7 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 #c0453e,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.22);
		animation: mc-shake 430ms ease;
	}

	.mc-fruits {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: 6.8rem;
	}

	.mc-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.mc-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mc-fruit.counted {
		background: #fff1c9;
		box-shadow: 0 0 0 2px #f5b326;
		transform: translateY(-0.08rem) scale(1.05);
		z-index: 1;
		animation: mc-fruit-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.mc-chip {
		position: absolute;
		top: -0.45rem;
		right: -0.3rem;
		z-index: 8;
		display: grid;
		place-items: center;
		min-width: 1.9rem;
		height: 1.9rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #a3691c,
			0 0.32rem 0.5rem rgba(70, 45, 15, 0.25);
		box-sizing: border-box;
		animation: mc-chip-pop 260ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	.mc-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.mc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: mc-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.mc-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.mc-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.mc-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.mc-hint {
		margin-top: 0.85rem;
	}

	.mc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fffdf6, #fff3dc);
		border: 2px dashed #e3c07f;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.mc-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.mc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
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

	@keyframes mc-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes mc-boat-rock {
		from {
			transform: translateY(0) rotate(-2.5deg);
		}
		to {
			transform: translateY(0.16rem) rotate(2.5deg);
		}
	}

	@keyframes mc-flutter {
		from {
			translate: -0.35rem -0.1rem;
		}
		to {
			translate: 0.35rem 0.22rem;
		}
	}

	@keyframes mc-twinkle {
		from {
			opacity: 0.82;
			scale: 0.94;
		}
		to {
			opacity: 1;
			scale: 1.05;
		}
	}

	@keyframes mc-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes mc-hint-pulse {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes mc-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.06);
		}
	}

	@keyframes mc-shake {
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

	@keyframes mc-spark {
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

	@keyframes mc-fruit-pop {
		0% {
			transform: translateY(0) scale(0.86);
		}
		60% {
			transform: translateY(-0.16rem) scale(1.16);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.05);
		}
	}

	@keyframes mc-chip-pop {
		0% {
			transform: scale(0.55) rotate(-8deg);
		}
		70% {
			transform: scale(1.12) rotate(3deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@media (max-width: 640px) {
		.mc-prompt {
			font-size: 1.6rem;
		}
		.mc-help-line {
			font-size: 0.86rem;
		}
		.mc-stage {
			min-height: 28rem;
			padding: 0.6rem 0.2rem 0.55rem;
		}
		.mc-sun {
			left: 0.9rem;
			top: 2.2rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.mc-cloud.c1 {
			left: 4.4rem;
			top: 1.1rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.mc-cloud.c2 {
			right: 0.8rem;
			top: 3.9rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.mc-lights {
			left: 5%;
			right: 5%;
		}
		.mc-bulb {
			width: 0.78rem;
			height: 1rem;
		}
		.mc-bulb:nth-child(2),
		.mc-bulb:nth-child(5) {
			margin-top: 0.56rem;
		}
		.mc-bulb:nth-child(3),
		.mc-bulb:nth-child(6) {
			margin-top: 0.78rem;
		}
		.mc-bulb:nth-child(4) {
			margin-top: 0.86rem;
		}
		.mc-boat {
			left: 60%;
			top: 33.4%;
		}
		.mc-reed {
			top: 39.5%;
		}
		.mc-reed.r1 {
			left: 0.6rem;
		}
		.mc-reed.r2 {
			left: 1.2rem;
			top: 41%;
		}
		.mc-reed.r3 {
			right: 0.65rem;
			top: 40.5%;
		}
		.mc-reed.r4 {
			right: 1.25rem;
			top: 41.5%;
		}
		.mc-blanket {
			left: 3%;
			right: 3%;
			top: 46%;
			bottom: 2.8%;
			background-size: 1.25rem 1.25rem;
		}
		.mc-card {
			margin-top: 8.5rem;
			min-width: 5.5rem;
			padding: 0.58rem 0.8rem 0.36rem;
		}
		.mc-card-tab {
			top: -0.84rem;
			width: 2rem;
			height: 0.86rem;
		}
		.mc-card-num {
			font-size: 2.2rem;
		}
		.mc-hamper {
			right: 0.5rem;
			top: 45.1%;
			width: 3.35rem;
			height: 2.35rem;
			border-width: 2.5px;
		}
		.mc-hamper-cloth {
			left: -0.26rem;
			top: -0.68rem;
			width: 1.3rem;
			height: 0.72rem;
			border-width: 1.5px;
			background-size: 0.34rem 0.34rem;
		}
		.mc-hamper-handle {
			top: -1.32rem;
			width: 1.5rem;
			height: 0.92rem;
			margin-left: -0.75rem;
			border-width: 2.5px;
		}
		.mc-hamper-lid {
			left: -0.22rem;
			right: -0.22rem;
			top: -0.55rem;
			height: 0.58rem;
			border-width: 2.5px;
		}
		.mc-jar {
			left: 0.5rem;
			top: 45.5%;
			width: 1.7rem;
			height: 2.2rem;
		}
		.mc-jar-body {
			left: 0.1rem;
			width: 1.5rem;
			height: 1.6rem;
			border-width: 2px;
		}
		.mc-jar-body::before {
			left: 0.18rem;
			top: 0.34rem;
			width: 0.86rem;
			height: 0.56rem;
		}
		.mc-jar-lid {
			left: 0.22rem;
			width: 1.26rem;
			height: 0.5rem;
			border-width: 1.5px;
			background-size: 0.24rem 0.24rem;
		}
		.mc-flower.f1 {
			left: 5%;
			bottom: 1.05rem;
		}
		.mc-flower.f2 {
			right: 6%;
			bottom: 0.95rem;
		}
		.mc-flower.f3 {
			left: 7%;
			top: 56%;
		}
		.mc-flower.f4 {
			left: 27%;
			top: 46%;
		}
		.mc-plates {
			gap: 0.3rem;
			margin: auto 0 1.2rem;
		}
		.mc-plate {
			width: 5.7rem;
			height: 5.7rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.16rem #ffffff,
				inset 0 -0.14rem 0.28rem rgba(140, 110, 80, 0.16),
				0 0.24rem 0 #d3b47c,
				0 0.4rem 0.6rem rgba(70, 50, 30, 0.24);
		}
		.mc-plate::after {
			inset: 0.36rem;
		}
		.mc-fruits {
			width: 4.72rem;
			gap: 0.06rem;
		}
		.mc-fruit {
			width: 1.52rem;
			height: 1.52rem;
		}
		.mc-chip {
			top: -0.3rem;
			right: -0.2rem;
			min-width: 1.55rem;
			height: 1.55rem;
			font-size: 0.85rem;
			border-width: 2px;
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
		.mc-plate,
		.mc-fruit,
		.mc-dot,
		.mc-card {
			transition: none;
		}
		.mc-spark,
		.mc-cloud,
		.mc-boat,
		.mc-butterfly,
		.mc-bulb,
		.mc-plate.good,
		.mc-plate.wrong,
		.mc-plate.hint,
		.mc-plates.look,
		.mc-card.look,
		.mc-fruit.counted,
		.mc-chip {
			animation: none;
		}
		.mc-burst {
			display: none;
		}
		.mc-plate:not(:disabled):hover {
			transform: none;
		}
		.mc-fruit :global(svg),
		.mc-win-cue :global(svg) {
			animation: none;
		}
	}
</style>
