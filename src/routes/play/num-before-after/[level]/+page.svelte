<script lang="ts">
	/**
	 * Number before / after — Sunny countryside station.
	 * A bright countryside station turns the before/after question into a
	 * three-wagon number train around the anchor:
	 *   before → [?] [anchor] [anchor + 1]
	 *   after  → [anchor − 1] [anchor] [?]
	 * The empty wagon is dashed with a "?" and a small ←/→ pennant. The child
	 * taps the perforated platform ticket that fills it. A right ticket fills
	 * the wagon green with the answer numeral, flips the signal to green, puffs
	 * steam and chugs the engine one wheel-turn, shows the honey ribbon
	 * "anchor → answer" plus six sparks, hops the stationmaster bunny and plays
	 * the cheer. The honey pip waits through the 1040 ms hold, then fills and
	 * advances the round (or wins at the last round). A wrong ticket wobbles
	 * coral for a 900 ms lock with no fail state (misses counted).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_NUM_BEFORE_AFTER_LEVEL,
		NUM_BEFORE_AFTER_ROUNDS,
		getNumBeforeAfterLevel,
		pickRounds,
		type NumAsk,
		type NumBeforeAfterRound
	} from '#lib/num-before-after.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const CHUG_MS = 700;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	type WagonRole = 'anchor' | 'known' | 'missing';

	interface TrainWagon {
		index: 0 | 1 | 2;
		role: WagonRole;
		value: number | null;
	}

	/** Three wagons in ascending order around the anchor. */
	function trainWagons(ask: NumAsk, anchor: number): TrainWagon[] {
		if (ask === 'before') {
			return [
				{ index: 0, role: 'missing', value: null },
				{ index: 1, role: 'anchor', value: anchor },
				{ index: 2, role: 'known', value: anchor + 1 }
			];
		}
		return [
			{ index: 0, role: 'known', value: anchor - 1 },
			{ index: 1, role: 'anchor', value: anchor },
			{ index: 2, role: 'missing', value: null }
		];
	}

	let rounds = $state<NumBeforeAfterRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let rightValue = $state<number | null>(null);
	let wrongValue = $state<number | null>(null);
	let chugging = $state(false);
	let reducedMotion = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let chugTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getNumBeforeAfterLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const wagons = $derived(current ? trainWagons(current.ask, current.anchor) : []);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && rightValue !== null);
	const stagePhase = $derived(feedback === 'correct' ? 'done' : 'answer');
	const filledSide = $derived(feedback === 'correct' && current ? current.ask : 'none');
	const stageFeedback = $derived(feedback ?? '');
	const promptText = $derived(
		current === null
			? ''
			: current.ask === 'before'
				? m.numba_ask_before({ n: current.anchor })
				: m.numba_ask_after({ n: current.anchor })
	);
	const ribbon = $derived(current ? `${current.anchor} → ${current.answer}` : '');
	const lookWagon = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintTicket = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/num-before-after', { locale }));
	const nextHref = $derived(localizeHref(`/play/num-before-after/${levelNumber + 1}`, { locale }));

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
	function clearChugTimer(): void {
		if (chugTimer) {
			clearTimeout(chugTimer);
			chugTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearChugTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetMarks(): void {
		feedback = null;
		rightValue = null;
		wrongValue = null;
		chugging = false;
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
		pips = Array.from({ length: NUM_BEFORE_AFTER_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: NUM_BEFORE_AFTER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		reducedMotion =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		unlocked = isLevelOpen(loadProgress(localStorage)['num-before-after'].cleared, levelNumber);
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

	function answer(value: number): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			if (!reducedMotion) {
				chugging = true;
				clearChugTimer();
				chugTimer = setTimeout(() => {
					chugTimer = null;
					if (alive) chugging = false;
				}, CHUG_MS);
			}
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtAnswer ? true : done));
				resetMarks();
				if (roundAtAnswer + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'num-before-after', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.numba_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="nba-prompt">…</p>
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
				{#key roundIndex}
					<div class="nba-wrap">
						<p class="nba-prompt">{promptText}</p>
						<p class="nba-help-line">{m.numba_train_hint()}</p>
						<div class="nba-pips" aria-hidden="true">
							{#each pips as done, index (index)}
								<span class="nba-pip" class:full={done}></span>
							{/each}
						</div>

						<div
							class="nba-stage cs-stage"
							class:good={solved}
							class:wrong={feedback === 'wrong'}
							data-phase={stagePhase}
							data-board={roundIndex + 1}
							data-ask={current.ask}
							data-anchor={current.anchor}
							data-answer={current.answer}
							data-feedback={stageFeedback}
							data-filled={filledSide}
							role="group"
							aria-label={promptText}
						>
							<span class="cs-sun" aria-hidden="true"></span>
							<span class="cs-cloud c1" aria-hidden="true"></span>
							<span class="cs-cloud c2" aria-hidden="true"></span>
							<span class="cs-hill h1" aria-hidden="true"></span>
							<span class="cs-hill h2" aria-hidden="true"></span>
							<span class="cs-windmill" aria-hidden="true">
								<i class="cs-windmill-tower"></i>
								<i class="cs-windmill-blades"></i>
							</span>
							<span class="cs-farmhouse" aria-hidden="true"></span>
							<span class="cs-fence" aria-hidden="true"></span>
							<span class="cs-flower f1" aria-hidden="true"></span>
							<span class="cs-flower f2" aria-hidden="true"></span>
							<span class="cs-flower f3" aria-hidden="true"></span>
							<span
								class="cs-signal"
								class:go={solved}
								data-signal={solved ? 'go' : 'stop'}
								aria-hidden="true"
							>
								<i class="cs-signal-lamp red"></i>
								<i class="cs-signal-lamp green"></i>
							</span>
							<span class="cs-signpost" aria-hidden="true"><i class="cs-sign-plaque">★</i></span>
							<span class="cs-clock" aria-hidden="true"></span>
							<span class="cs-platform" aria-hidden="true"></span>
							<div
								class="cs-bunny"
								class:hop={solved && !reducedMotion}
								data-bunny="stationmaster"
								data-hop={solved ? 'true' : 'false'}
							>
								<BunnyFace emotion="happy" label={m.numba_name()} />
							</div>
							<span class="cs-decor-fruit df1" aria-hidden="true"><FruitArt fruit="orange" /></span>
							<span class="cs-decor-fruit df2" aria-hidden="true"><FruitArt fruit="pear" /></span>

							<div class="cs-scene">
								<div class="cs-ribbon-row">
									{#if solved}
										<span class="nba-ribbon cs-ribbon" data-ribbon={ribbon}>{ribbon}</span>
									{/if}
								</div>
								<div class="cs-train-wrap">
									<span class="cs-rail" aria-hidden="true"></span>
									<div class="cs-train" class:chug={chugging && !reducedMotion}>
										{#each wagons as wagon (wagon.index)}
											{@const isEmpty = wagon.role === 'missing'}
											{@const filled = !isEmpty || solved}
											{@const shown = isEmpty ? (solved ? current.answer : null) : wagon.value}
											<span class="cs-wagon-slot">
												<span
													class="cs-wagon"
													class:anchor={wagon.role === 'anchor'}
													class:missing={isEmpty}
													class:good={isEmpty && solved}
													class:look={isEmpty && lookWagon}
													data-wagon={wagon.index}
													data-role={wagon.role}
													data-filled={filled ? 'true' : 'false'}
													data-numeral={shown === null ? undefined : shown}
												>
													<i class="cs-roof" aria-hidden="true"></i>
													<span class="cs-window">
														<span class="cs-num">{shown === null ? '?' : shown}</span>
													</span>
												</span>
												<span class="cs-wheels" aria-hidden="true"><i></i><i></i></span>
												{#if isEmpty && !solved}
													<span class="cs-pennant" data-arrow={current.ask} aria-hidden="true">
														{current.ask === 'before' ? '←' : '→'}
													</span>
												{/if}
												{#if isEmpty && solved}
													<span class="nba-burst cs-burst" aria-hidden="true">
														{#each SPARKS as spark, index (index)}
															<i
																class="nba-spark cs-spark"
																style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															></i>
														{/each}
													</span>
												{/if}
											</span>
										{/each}
										<span class="cs-engine" aria-hidden="true">
											<i class="cs-engine-cab"></i>
											<i class="cs-engine-boiler"></i>
											<i class="cs-engine-funnel"></i>
											<i class="cs-puff p1"></i>
											<i class="cs-puff p2"></i>
											<i class="cs-puff p3"></i>
											<span class="cs-wheels"><i></i><i></i></span>
										</span>
									</div>
								</div>
								<div class="nba-tiles-wrap cs-tiles-wrap">
									<div class="nba-tiles cs-tiles" role="group" aria-label={m.numba_prompt()}>
										{#each current.options as value (value)}
											<button
												class="nba-tile cs-tile"
												class:good={solved && rightValue === value}
												class:wrong={feedback === 'wrong' && wrongValue === value}
												class:hint={hintTicket === value}
												type="button"
												data-value={value}
												disabled={busy}
												aria-label={String(value)}
												onclick={() => answer(value)}
											>
												<span class="nba-tile-num">{value}</span>
											</button>
										{/each}
									</div>
								</div>
							</div>
						</div>

						<p
							class="feedback nba-feedback"
							class:good={feedback === 'correct'}
							class:retry={feedback === 'wrong'}
							aria-live="polite"
						>
							{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
						</p>

						{#if hintsVisible}
							<div class="hint-box nba-hint">
								{#if stage === 1}
									{m.numba_train_help()}
								{:else}
									{m.shapes_hint_this()}
								{/if}
							</div>
						{/if}
					</div>
				{/key}
			{:else}
				<p class="nba-prompt">…</p>
			{/if}
		{:else}
			{#if !reducedMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="nba-win-art" aria-hidden="true">
					<span class="nba-win-cue"><FruitArt fruit="apple" /></span>
					<span class="nba-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="nba-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_NUM_BEFORE_AFTER_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_NUM_BEFORE_AFTER_LEVEL}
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
	/* ── Play shell ───────────────────────────────────────────────────────── */
	.nba-wrap {
		max-width: 36rem;
		margin: 0.25rem auto 0;
	}

	.nba-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: clamp(1.55rem, 5vw, 1.9rem);
		font-weight: 800;
		line-height: 1.2;
	}

	.nba-help-line {
		margin: 0 auto 0.35rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
		line-height: 1.35;
	}

	.nba-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.3rem auto 0.65rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.nba-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.nba-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.nba-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.nba-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.nba-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.nba-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #eef9f0, #fff1c9);
		border: 2px dashed #3f8f62;
		box-shadow:
			0 0.28rem 0 #3f8f62,
			0 0.5rem 0.7rem rgba(50, 110, 70, 0.2);
	}

	.nba-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.nba-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nba-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.nba-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.nba-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Shared stage, ribbon, sparks, answer tickets ─────────────────────── */
	.nba-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: clip;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.2rem 0.6rem rgba(80, 60, 30, 0.08);
		isolation: isolate;
		width: 100%;
		box-sizing: border-box;
	}

	.nba-ribbon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.16rem 0.85rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff3cf, #ffd66e);
		border: 2px solid #e0a03c;
		color: #7a4a12;
		font-size: 0.98rem;
		font-weight: 900;
		line-height: 1.3;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #c58a3a,
			0 0.3rem 0.5rem rgba(150, 95, 25, 0.2);
		animation: nba-ribbon-pop 340ms ease;
	}

	@keyframes nba-ribbon-pop {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		60% {
			transform: scale(1.1);
			opacity: 1;
		}
		100% {
			transform: scale(1);
		}
	}

	.nba-burst {
		position: absolute;
		left: 50%;
		top: 35%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.nba-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3b0 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: nba-spark 620ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes nba-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		28% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	.nba-tiles-wrap {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
	}

	.nba-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.6rem;
	}

	.nba-tile {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		font: inherit;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.nba-tile-num {
		display: block;
		line-height: 1;
	}

	.nba-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.nba-tile:disabled {
		cursor: default;
		opacity: 0.5;
		filter: grayscale(0.4);
		box-shadow: none;
		transform: translateY(0.12rem);
	}

	.nba-tile.hint {
		border-color: #e0a03c;
		box-shadow:
			0 0 0 0.24rem rgba(255, 214, 110, 0.55),
			0 0.22rem 0 #9c6a36;
		animation: nba-tile-hint 1.3s ease-in-out infinite;
	}

	@keyframes nba-tile-hint {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.16rem) scale(1.06);
		}
	}

	.nba-tile.good,
	.nba-tile.good:disabled {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
		animation: nba-tile-pop 320ms ease;
	}

	.nba-tile.wrong,
	.nba-tile.wrong:disabled {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.2);
		animation: nba-tile-shake 360ms ease;
	}

	@keyframes nba-tile-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.14) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes nba-tile-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.26rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-1deg);
		}
	}

	/* ── Sunny countryside station ────────────────────────────────────────── */
	.cs-stage {
		--wagon-h: 4.85rem;
		min-height: 27.6rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		background:
			radial-gradient(ellipse 46% 22% at 82% 13%, rgba(255, 246, 196, 0.85), transparent 72%),
			linear-gradient(
				180deg,
				#6fc3f5 0%,
				#a3dcff 22%,
				#dff4f4 34%,
				#fbf3cf 41%,
				#a7dd83 41%,
				#7dc964 62%,
				#59b24c 100%
			);
	}

	.cs-sun {
		position: absolute;
		top: 0.95rem;
		right: 1.15rem;
		width: 3rem;
		height: 3rem;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c2, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.34rem rgba(255, 214, 110, 0.42),
			0 0 1.3rem rgba(245, 166, 35, 0.55);
		animation: cs-sun-pulse 2.8s ease-in-out infinite;
	}

	.cs-sun::before {
		content: '';
		position: absolute;
		inset: -1.15rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 228, 136, 0.7) 0 7deg,
			transparent 7deg 30deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 0 48%, #000 54% 100%);
		mask-image: radial-gradient(circle, transparent 0 48%, #000 54% 100%);
		animation: cs-rays-spin 26s linear infinite;
		pointer-events: none;
	}

	@keyframes cs-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes cs-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cs-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		z-index: 1;
	}

	.cs-cloud::before,
	.cs-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.cs-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.cs-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.cs-cloud.c1 {
		left: 4.9rem;
		top: 1.2rem;
		width: 3.1rem;
		animation: cs-cloud-drift 9s ease-in-out infinite alternate;
	}

	.cs-cloud.c2 {
		right: 5.5rem;
		top: 2.7rem;
		width: 2.3rem;
		height: 1.05rem;
		animation: cs-cloud-drift 11.5s ease-in-out infinite alternate-reverse;
	}

	@keyframes cs-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.3rem);
		}
	}

	.cs-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.cs-hill.h1 {
		left: -3.2rem;
		top: 5.6rem;
		width: 18rem;
		height: 6.3rem;
		background: #a9de86;
	}

	.cs-hill.h2 {
		right: -4rem;
		top: 6.3rem;
		width: 20rem;
		height: 6rem;
		background: #94d477;
	}

	.cs-windmill {
		position: absolute;
		left: 23%;
		top: 3.6rem;
		width: 1.5rem;
		height: 3.2rem;
		z-index: 1;
	}

	.cs-windmill-tower {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 2rem;
		margin-left: -0.575rem;
		background: linear-gradient(180deg, #fff6e2, #ecd9b8);
		clip-path: polygon(16% 0, 84% 0, 100% 100%, 0 100%);
	}

	.cs-windmill-blades {
		position: absolute;
		left: 50%;
		top: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		margin-left: -1.25rem;
		margin-top: -1.25rem;
		background: linear-gradient(
			90deg,
			transparent 0 calc(50% - 0.11rem),
			#fffaf0 calc(50% - 0.11rem) calc(50% + 0.11rem),
			transparent calc(50% + 0.11rem) 100%
		);
		animation: cs-blades-spin 10s linear infinite;
	}

	.cs-windmill-blades::before,
	.cs-windmill-blades::after {
		content: '';
		position: absolute;
		inset: 0;
		background: inherit;
	}

	.cs-windmill-blades::before {
		transform: rotate(60deg);
	}

	.cs-windmill-blades::after {
		transform: rotate(120deg);
	}

	.cs-windmill::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.2rem;
		width: 0.5rem;
		height: 0.5rem;
		margin-left: -0.25rem;
		margin-top: -0.25rem;
		border-radius: 50%;
		background: #d98b2b;
		z-index: 2;
		box-shadow: 0 0 0 2px #b06a2a;
	}

	@keyframes cs-blades-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.cs-farmhouse {
		position: absolute;
		top: 5.4rem;
		right: 20%;
		width: 2.9rem;
		height: 1.85rem;
		z-index: 1;
		background: #fff1d6;
		border-radius: 0.12rem;
		box-shadow: inset -0.4rem 0 0 rgba(203, 153, 94, 0.28);
	}

	.cs-farmhouse::before {
		content: '';
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		bottom: 100%;
		height: 1.1rem;
		background: linear-gradient(180deg, #f08a70, #d95f4a);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.cs-farmhouse::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		bottom: 0;
		width: 0.66rem;
		height: 0.95rem;
		border-radius: 0.28rem 0.28rem 0 0;
		background: #c98f54;
		box-shadow: 1.15rem -0.28rem 0 -0.1rem #8fc8ee;
	}

	.cs-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 10.55rem;
		height: 1.35rem;
		z-index: 1;
		background:
			linear-gradient(
				180deg,
				transparent 0 0.34rem,
				#fffaf0 0.34rem 0.5rem,
				transparent 0.5rem 0.86rem,
				#fffaf0 0.86rem 1.02rem,
				transparent 1.02rem
			),
			repeating-linear-gradient(90deg, #fffdf7 0 0.44rem, transparent 0.44rem 1rem);
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		mask-image: linear-gradient(90deg, transparent, #000 7%, #000 93%, transparent);
		filter: drop-shadow(0 0.1rem 0 rgba(110, 85, 50, 0.22));
		opacity: 0.96;
	}

	.cs-flower {
		position: absolute;
		z-index: 1;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #f08a9b 34% 100%);
		box-shadow:
			0 -0.3rem 0 -0.06rem #f8b3bd,
			0 0.3rem 0 -0.06rem #f8b3bd,
			-0.3rem 0 0 -0.06rem #f8b3bd,
			0.3rem 0 0 -0.06rem #f8b3bd;
	}

	.cs-flower.f1 {
		left: 4%;
		top: 12.5rem;
	}

	.cs-flower.f2 {
		right: 5%;
		top: 12.9rem;
		transform: scale(0.85);
	}

	.cs-flower.f3 {
		left: 12%;
		top: 14.6rem;
		transform: scale(0.8);
	}

	.cs-signal {
		position: absolute;
		top: 4.15rem;
		right: 0.95rem;
		width: 1.5rem;
		height: 3.55rem;
		z-index: 2;
		background: linear-gradient(
			90deg,
			transparent calc(50% - 0.1rem),
			#9a7652 calc(50% - 0.1rem) calc(50% + 0.1rem),
			transparent calc(50% + 0.1rem)
		);
	}

	.cs-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.78rem;
		height: 1.5rem;
		margin-left: -0.39rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5c483a, #382b23);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.12),
			0 0.1rem 0 rgba(60, 40, 20, 0.35);
		z-index: 1;
	}

	.cs-signal::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.05rem;
		height: 0.26rem;
		margin-left: -0.525rem;
		border-radius: 999px;
		background: #8a6a4a;
	}

	.cs-signal-lamp {
		position: absolute;
		left: 50%;
		width: 0.44rem;
		height: 0.44rem;
		margin-left: -0.22rem;
		border-radius: 50%;
		z-index: 2;
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.cs-signal-lamp.red {
		top: 0.17rem;
		background: #f0655d;
		box-shadow: 0 0 0.42rem rgba(240, 101, 93, 0.9);
	}

	.cs-signal-lamp.green {
		top: 0.82rem;
		background: #3d5a48;
	}

	.cs-signal.go .cs-signal-lamp.red {
		background: #7a4a45;
		box-shadow: none;
	}

	.cs-signal.go .cs-signal-lamp.green {
		background: #86e392;
		box-shadow: 0 0 0.5rem rgba(134, 227, 146, 0.95);
	}

	.cs-signpost {
		position: absolute;
		top: 6.1rem;
		right: 3.2rem;
		width: 3.1rem;
		height: 3.1rem;
		z-index: 2;
	}

	.cs-signpost::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.9rem;
		bottom: 0;
		width: 0.2rem;
		margin-left: -0.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b07a44, #7d5027);
	}

	.cs-sign-plaque {
		position: absolute;
		left: 0;
		top: 0;
		display: grid;
		place-items: center;
		width: 100%;
		height: 1.2rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff0c2, #ffd66e);
		border: 2px solid #b98548;
		color: #b98548;
		font-size: 0.82rem;
		font-style: normal;
		line-height: 1;
		box-shadow: 0 0.14rem 0 #9c6a36;
		box-sizing: border-box;
	}

	.cs-clock {
		position: absolute;
		left: 0.7rem;
		bottom: 6.7rem;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffdf4, #fff1d6);
		border: 2.5px solid #b98548;
		box-shadow:
			0 0.12rem 0 #9c6a36,
			inset 0 0 0 0.14rem rgba(255, 255, 255, 0.55);
		z-index: 2;
		box-sizing: border-box;
	}

	.cs-clock::before,
	.cs-clock::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 50%;
		background: #7a4a12;
		border-radius: 999px;
		transform-origin: 50% 100%;
	}

	.cs-clock::before {
		width: 0.12rem;
		height: 0.42rem;
		margin-left: -0.06rem;
	}

	.cs-clock::after {
		width: 0.12rem;
		height: 0.56rem;
		margin-left: -0.06rem;
		transform: rotate(100deg);
	}

	.cs-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6.5rem;
		z-index: 1;
		background:
			repeating-linear-gradient(90deg, rgba(160, 110, 50, 0.07) 0 2px, transparent 2px 5.2rem),
			linear-gradient(180deg, #f8e6c6, #e6c894);
		border-top: 4px solid #c99a5c;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.4);
	}

	.cs-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.26rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 1.05rem, #dba64e 1.05rem 1.35rem);
		opacity: 0.85;
	}

	.cs-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.65rem;
		width: 3.3rem;
		height: 3.3rem;
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.cs-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-bunny.hop {
		animation: cs-bunny-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	@keyframes cs-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.55rem) scale(1.06) rotate(-4deg);
		}
		55% {
			transform: translateY(0) scale(0.97);
		}
		75% {
			transform: translateY(-0.24rem) scale(1.03) rotate(3deg);
		}
	}

	.cs-decor-fruit {
		position: absolute;
		z-index: 2;
		display: block;
	}

	.cs-decor-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cs-decor-fruit.df1 {
		left: 0.55rem;
		bottom: 0.5rem;
		width: 1.9rem;
		height: 1.9rem;
		transform: rotate(-5deg);
	}

	.cs-decor-fruit.df2 {
		right: 0.55rem;
		bottom: 0.5rem;
		width: 1.7rem;
		height: 2rem;
		transform: rotate(5deg);
	}

	.cs-scene {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.cs-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.cs-train-wrap {
		position: relative;
		width: 100%;
		padding: 1.65rem 0 1.25rem;
		box-sizing: border-box;
	}

	.cs-rail {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 0.52rem;
		height: 0.24rem;
		z-index: 0;
		border-radius: 999px;
		background: linear-gradient(180deg, #6f4a2a, #56381f);
		pointer-events: none;
	}

	.cs-rail::before {
		content: '';
		position: absolute;
		left: 1%;
		right: 1%;
		top: 0.2rem;
		height: 0.34rem;
		background: repeating-linear-gradient(90deg, #8a5a2b 0 0.26rem, transparent 0.26rem 0.95rem);
	}

	.cs-train {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		transform-origin: 50% 100%;
	}

	.cs-train.chug {
		animation: cs-chug 460ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	@keyframes cs-chug {
		0% {
			transform: translateX(0);
		}
		35% {
			transform: translateX(0.32rem) rotate(-0.5deg);
		}
		68% {
			transform: translateX(0.14rem);
		}
		100% {
			transform: translateX(0);
		}
	}

	.cs-wagon-slot {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 5.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.cs-wagon {
		position: relative;
		width: 100%;
		height: var(--wagon-h);
		border-radius: 0.9rem 0.9rem 0.65rem 0.65rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff8e8, #ffe9c2);
		display: grid;
		place-items: center;
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.16),
			0 0.2rem 0 #b07a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.18);
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.cs-wagon.anchor {
		background: linear-gradient(180deg, #fff3cf, #ffdf94);
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.2),
			0 0.2rem 0 #c58a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.18),
			0 0 0 0.2rem rgba(255, 214, 110, 0.35);
	}

	.cs-wagon.missing {
		border-style: dashed;
		border-color: #b98548;
		background: #fffaf0;
		box-shadow:
			inset 0 -0.2rem 0 rgba(160, 100, 40, 0.08),
			0 0.2rem 0 rgba(185, 133, 72, 0.5);
	}

	.cs-wagon.look {
		animation: cs-wagon-look 1.4s ease-in-out infinite;
	}

	@keyframes cs-wagon-look {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.18rem);
		}
	}

	.cs-wagon.good {
		border-style: solid;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fbf0, #dcf3d6);
		box-shadow:
			inset 0 -0.24rem 0 rgba(60, 130, 65, 0.18),
			0 0 0 0.22rem rgba(111, 191, 115, 0.28),
			0 0.2rem 0 #4f9e55;
		animation: cs-wagon-pop 340ms ease;
	}

	@keyframes cs-wagon-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	.cs-roof {
		position: absolute;
		left: 11%;
		right: 11%;
		top: -0.64rem;
		height: 0.64rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #f4a3a3;
		border: 2px solid rgba(120, 70, 40, 0.25);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.cs-wagon[data-wagon='1'] .cs-roof,
	.cs-wagon.anchor .cs-roof {
		background: #f5a623;
	}

	.cs-wagon[data-wagon='2'] .cs-roof {
		background: #7fb5e6;
	}

	.cs-wagon.missing .cs-roof {
		background: #d9c3a4;
	}

	.cs-wagon.good .cs-roof {
		background: #8fd392;
	}

	.cs-window {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 2.7rem;
		border-radius: 0.62rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		color: #5a3a16;
		font-size: 1.78rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 -0.14rem 0 rgba(160, 110, 50, 0.14);
		box-sizing: border-box;
	}

	.cs-wagon.anchor .cs-window {
		border-color: #d9a45a;
		background: linear-gradient(180deg, #fffdf4, #fff0c8);
	}

	.cs-wagon.missing .cs-window {
		background: transparent;
		border-style: dashed;
		border-color: #d3ae7d;
		color: #b08a5a;
		box-shadow: none;
	}

	.cs-wagon.good .cs-window {
		background: linear-gradient(180deg, #ffffff, #ecf9e8);
		border: 2px solid #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0.6rem rgba(111, 191, 115, 0.4);
	}

	.cs-num {
		display: block;
		line-height: 1;
	}

	.cs-pennant {
		position: absolute;
		left: 50%;
		top: -1.88rem;
		transform: translateX(-50%);
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.2rem;
		padding: 0 0.32rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.15rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(120, 75, 25, 0.3);
		box-sizing: border-box;
	}

	.cs-pennant[data-arrow='after'] {
		border-radius: 0.55rem 0.55rem 0.15rem 0.55rem;
	}

	.cs-wheels {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.46rem;
		z-index: 1;
	}

	.cs-wheels i {
		display: block;
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5d47a 0 24%, #4a3a30 30% 62%, #2f2622 68% 100%);
		border: 2px solid #3a2c24;
		box-sizing: border-box;
	}

	.cs-train.chug .cs-wheels i {
		animation: cs-wheel 460ms ease-in-out;
	}

	@keyframes cs-wheel {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(180deg);
		}
	}

	.cs-engine {
		position: relative;
		flex: none;
		width: 3.1rem;
		height: 3.85rem;
		margin-left: 0.1rem;
		z-index: 1;
	}

	.cs-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1.85rem;
		height: 2.5rem;
		border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #f58a6e, #e4574f);
		border: 3px solid #b6423c;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.2);
		box-sizing: border-box;
	}

	.cs-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d8f0ff, #9bd3f5);
		border: 2px solid #ffffff;
		box-sizing: border-box;
	}

	.cs-engine-boiler {
		position: absolute;
		right: 0;
		bottom: 0.42rem;
		width: 1.65rem;
		height: 1.75rem;
		border-radius: 0.45rem 1.05rem 1.05rem 0.45rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 3px solid #c58a3a;
		box-shadow: inset 0 -0.2rem 0 rgba(150, 90, 20, 0.22);
		box-sizing: border-box;
	}

	.cs-engine-funnel {
		position: absolute;
		right: 0.42rem;
		bottom: 2.05rem;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: #4a3a30;
	}

	.cs-engine-funnel::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 0.98rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #3a2c24;
	}

	.cs-engine > .cs-wheels {
		left: 52%;
		gap: 0.38rem;
	}

	.cs-puff {
		position: absolute;
		right: 0.42rem;
		bottom: 2.95rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0 0 2px rgba(200, 225, 240, 0.35);
		opacity: 0;
		pointer-events: none;
		z-index: 3;
	}

	.cs-train.chug .cs-puff {
		animation: cs-puff 760ms ease-out both;
		animation-delay: var(--pd, 0ms);
	}

	.cs-puff.p1 {
		--pd: 0ms;
	}

	.cs-puff.p2 {
		--pd: 130ms;
		right: 0.82rem;
	}

	.cs-puff.p3 {
		--pd: 260ms;
		right: 0.62rem;
	}

	@keyframes cs-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.75rem, -1.7rem) scale(1.45);
		}
	}

	.cs-burst {
		left: 50%;
		top: 28%;
	}

	.cs-tiles-wrap {
		margin-top: 0.1rem;
		padding-top: 0.3rem;
	}

	.cs-tiles {
		gap: 0.62rem;
	}

	.cs-tile {
		width: 4.25rem;
		height: 3.9rem;
		border-radius: 0.85rem;
		border: 3px solid #b98548;
		border-left-style: dashed;
		border-right-style: dashed;
		background: linear-gradient(180deg, #fffdf7, #fff1d6);
		color: #5a3a16;
		font-size: 1.85rem;
		box-shadow:
			0 0.22rem 0 #9c6a36,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.18);
	}

	.cs-tile::before {
		content: '';
		position: absolute;
		left: 0.44rem;
		right: 0.44rem;
		top: 0.3rem;
		height: 3px;
		background: repeating-linear-gradient(
			90deg,
			rgba(185, 133, 72, 0.45) 0 0.24rem,
			transparent 0.24rem 0.46rem
		);
		pointer-events: none;
	}

	.cs-tile:hover:not(:disabled) {
		transform: translateY(-0.12rem);
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.cs-stage {
			--wagon-h: 4.2rem;
			min-height: 24.8rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.cs-sun {
			top: 0.7rem;
			right: 0.8rem;
			width: 2.25rem;
			height: 2.25rem;
		}
		.cs-cloud.c1 {
			left: 4.3rem;
			top: 0.95rem;
			width: 2rem;
			height: 0.9rem;
		}
		.cs-cloud.c2 {
			right: 4.7rem;
			top: 2.2rem;
			width: 1.5rem;
			height: 0.8rem;
		}
		.cs-hill.h1 {
			top: 4.4rem;
		}
		.cs-hill.h2 {
			top: 4.9rem;
		}
		.cs-windmill,
		.cs-farmhouse,
		.cs-signpost {
			display: none;
		}
		.cs-fence {
			top: 9.6rem;
			height: 1.05rem;
		}
		.cs-flower.f1 {
			left: 0.5rem;
			top: 12.1rem;
			transform: scale(0.8);
		}
		.cs-flower.f2 {
			right: 0.55rem;
			top: 12.5rem;
			transform: scale(0.72);
		}
		.cs-flower.f3 {
			display: none;
		}
		.cs-signal {
			top: 3.6rem;
			right: 0.65rem;
			transform: scale(0.82);
			transform-origin: top right;
		}
		.cs-clock {
			left: 0.5rem;
			bottom: 6.05rem;
			width: 1.35rem;
			height: 1.35rem;
			border-width: 2px;
		}
		.cs-clock::before {
			height: 0.34rem;
		}
		.cs-clock::after {
			height: 0.46rem;
		}
		.cs-platform {
			height: 5.55rem;
		}
		.cs-bunny {
			top: 0.5rem;
			left: 0.55rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.cs-decor-fruit.df1 {
			left: 0.3rem;
			bottom: 0.42rem;
			width: 1.45rem;
			height: 1.45rem;
		}
		.cs-decor-fruit.df2 {
			right: 0.3rem;
			bottom: 0.42rem;
			width: 1.3rem;
			height: 1.5rem;
		}
		.cs-ribbon-row {
			min-height: 1.85rem;
		}
		.cs-train-wrap {
			padding: 1.5rem 0 1.15rem;
		}
		.cs-train {
			gap: 0.2rem;
		}
		.cs-wagon-slot {
			max-width: 4.6rem;
		}
		.cs-wagon {
			border-width: 2.5px;
			border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		}
		.cs-roof {
			top: -0.52rem;
			height: 0.52rem;
			border-width: 1.5px;
		}
		.cs-window {
			width: 2.5rem;
			height: 2.25rem;
			font-size: 1.45rem;
			border-radius: 0.55rem;
		}
		.cs-pennant {
			top: -1.66rem;
			min-width: 1.45rem;
			height: 1.08rem;
			padding: 0 0.24rem;
			font-size: 0.8rem;
			border-width: 1.5px;
		}
		.cs-wheels {
			gap: 0.36rem;
		}
		.cs-wheels i {
			width: 0.8rem;
			height: 0.8rem;
		}
		.cs-engine {
			width: 2.35rem;
			height: 3.25rem;
			margin-left: 0.02rem;
		}
		.cs-engine-cab {
			width: 1.45rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.cs-engine-cab::before {
			left: 0.22rem;
			top: 0.3rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.cs-engine-boiler {
			width: 1.25rem;
			height: 1.45rem;
			border-width: 2.5px;
			bottom: 0.36rem;
		}
		.cs-engine-funnel {
			right: 0.32rem;
			bottom: 1.72rem;
			width: 0.55rem;
			height: 0.68rem;
		}
		.cs-engine-funnel::before {
			left: -0.13rem;
			top: -0.14rem;
			width: 0.8rem;
			height: 0.25rem;
		}
		.cs-engine > .cs-wheels {
			gap: 0.26rem;
		}
		.cs-puff {
			right: 0.3rem;
			bottom: 2.5rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.cs-puff.p2 {
			right: 0.62rem;
		}
		.cs-puff.p3 {
			right: 0.48rem;
		}
		.cs-tiles-wrap {
			padding-top: 0.2rem;
		}
		.cs-tiles {
			gap: 0.5rem;
		}
		.cs-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}
		.nba-win-art {
			width: 10rem;
		}
		.nba-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.nba-pip,
		.nba-tile,
		.cs-wagon,
		.cs-signal-lamp,
		.nba-ribbon {
			transition: none;
		}
		.cs-sun,
		.cs-sun::before,
		.cs-cloud.c1,
		.cs-cloud.c2,
		.cs-windmill-blades,
		.cs-bunny.hop,
		.cs-train.chug,
		.cs-train.chug .cs-wheels i,
		.cs-train.chug .cs-puff,
		.cs-wagon.good,
		.cs-wagon.look,
		.nba-ribbon,
		.nba-spark,
		.nba-tile.good,
		.nba-tile.wrong,
		.nba-tile.hint,
		.cs-bunny :global(svg),
		.nba-win-cue :global(svg),
		.cs-decor-fruit :global(svg) {
			animation: none !important;
		}
		.nba-burst {
			display: none !important;
		}
		.cs-tile:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
