<script lang="ts">
	/**
	 * Tens and ones — Tens & ones tray.
	 * One calm cream mat with a soft sun holds two clearly separated groups:
	 * honey wooden tens rods (10 bead segments each) on the left and soft-teal
	 * ones cubes on the right. The child reads the big prompt ("What number is
	 * this?", "How many tens?", "How many ones?"), counts the rods and cubes,
	 * and taps a chunky light-wood number tile. A right tile hops green, the
	 * rods and cubes glow honey, six sparks burst and the cheer plays while the
	 * honey pip waits through the 1040 ms hold, then fills and advances (or wins).
	 * A wrong tile shakes coral and locks the tiles for 900 ms (no fail state,
	 * misses counted). A 20 s idle timer and the ? Help button raise a two-step
	 * hint (tray help, then "This one!" on the answer tile).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PLACE_LEVEL,
		PLACE_ROUNDS,
		getPlaceLevel,
		pickRounds,
		type PlaceRound
	} from '#lib/place-value.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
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

	let rounds = $state<PlaceRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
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
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPlaceLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && rightValue !== null);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const lookMat = $derived(stage === 1 && feedback === null && !won && current !== null && !solved);
	const hintTile = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || current === null) return -1;
		return current.options.findIndex((option) => option === current.answer);
	});
	const stageHint = $derived(hintTile >= 0 ? 'tile' : lookMat ? 'mat' : 'none');
	const rodIndices = $derived(current ? Array.from({ length: current.tens }, (_, i) => i) : []);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/place-value', { locale }));
	const nextHref = $derived(localizeHref(`/play/place-value/${levelNumber + 1}`, { locale }));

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
		clearWrongTimer();
		clearHoldTimer();
		feedback = null;
		wrongValue = null;
		rightValue = null;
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
		wrongValue = null;
		rightValue = null;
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
		pips = Array.from({ length: PLACE_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: PLACE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['place-value'].cleared, levelNumber);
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
		if (!alive || won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				rightValue = null;
				feedback = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'place-value', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.place_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pt-prompt">…</p>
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
				<div class="pt-wrap">
					<p class="pt-prompt" data-ask={current.ask}>
						{#if current.ask === 'tens'}
							{m.place_prompt_tens()}
						{:else if current.ask === 'ones'}
							{m.place_prompt_ones()}
						{:else}
							{m.place_prompt_number()}
						{/if}
					</p>
					<p class="pt-help-line">{m.place_tray_hint()}</p>
					<div class="pips pt-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip pt-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="pt-stage"
						class:good={solved}
						class:wrong={feedback === 'wrong'}
						data-feedback={feedback ?? ''}
						data-round={roundIndex + 1}
						data-level={levelNumber}
						data-ask={current.ask}
						data-tens={current.tens}
						data-ones={current.ones}
						data-pips={pips.filter(Boolean).length}
						data-misses={misses}
						data-stage={stage}
						data-hint={stageHint}
					>
						<div class="pt-mat" class:look={lookMat}>
							<span class="pt-sun" aria-hidden="true"></span>
							<div class="pt-groups" class:good={solved}>
								<div
									class="pt-group pt-tens"
									data-group="tens"
									role="group"
									aria-label={m.place_prompt_tens()}
								>
									<div class="pt-rods" data-count={current.tens} aria-hidden="true">
										{#each rodIndices as r (r)}
											<span class="pt-rod" data-rod>
												{#each Array.from({ length: 10 }, (_, b) => b) as b (b)}
													<i class="pt-bead"></i>
												{/each}
											</span>
										{/each}
									</div>
									<span class="pt-cap pt-cap-tens" data-cap="tens" aria-hidden="true">
										<i class="pt-cap-rod"></i>
									</span>
								</div>
								<div
									class="pt-group pt-ones"
									data-group="ones"
									role="group"
									aria-label={m.place_prompt_ones()}
								>
									<div class="pt-cubes" data-count={current.ones} aria-hidden="true">
										{#each Array.from({ length: current.ones }, (_, c) => c) as c (c)}
											<span class="pt-cube" data-cube></span>
										{/each}
									</div>
									<span class="pt-cap pt-cap-ones" data-cap="ones" aria-hidden="true">
										<i class="pt-cap-cube"></i>
									</span>
								</div>
							</div>
							{#if solved}
								<span class="pt-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="pt-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					</div>

					<div class="pt-tiles" role="group" aria-label={m.place_name()}>
						{#each current.options as option, index (option)}
							<button
								class="pt-tile"
								class:good={solved && rightValue === option}
								class:wrong={feedback === 'wrong' && wrongValue === option}
								class:hint={hintTile === index}
								data-value={option}
								type="button"
								disabled={busy}
								aria-label={String(option)}
								onclick={() => answer(option)}
							>
								{option}
							</button>
						{/each}
					</div>

					<p
						class="feedback pt-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box pt-hint">
							{#if stage === 1}
								{m.place_tray_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="pt-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win" data-pips={pips.filter(Boolean).length}>
				<div class="pt-win-art" aria-hidden="true">
					<span class="pt-win-cue"><FruitArt fruit="apple" /></span>
					<span class="pt-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="pt-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_PLACE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_PLACE_LEVEL}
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
	.pt-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.pt-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 900;
		line-height: 1.2;
		letter-spacing: 0.01em;
		color: #5a3a1e;
	}

	.pt-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a5f56;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.pt-pips {
		margin: 0.5rem 0 0.65rem;
		gap: 0.45rem;
	}

	.pt-pip {
		width: 1.05rem;
		height: 1.05rem;
		box-sizing: border-box;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.pt-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.pt-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.pt-hint {
		margin-top: 0.85rem;
	}

	/* ── Calm cream mat stage ─────────────────────────────────────────────── */
	.pt-stage {
		position: relative;
		overflow: clip;
		padding: 0.85rem;
		border-radius: 1.7rem;
		border: 2px solid #efdcc0;
		background: linear-gradient(180deg, #fff6e4 0%, #fbead0 100%);
		transition: box-shadow 160ms ease;
	}

	.pt-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.pt-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.pt-mat {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 24rem;
		padding: 2.5rem 1.2rem 1.35rem;
		border-radius: 1.3rem;
		border: 2px solid #e8d3ad;
		background:
			linear-gradient(
				115deg,
				transparent 20%,
				rgba(255, 255, 255, 0.5) 34%,
				rgba(255, 255, 255, 0.22) 44%,
				transparent 58%
			),
			linear-gradient(180deg, #fffaf0 0%, #fdf2de 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.75),
			0 0.45rem 1rem rgba(150, 110, 60, 0.13);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.pt-mat.look {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.32),
			0 0 1rem rgba(245, 166, 35, 0.5),
			inset 0 2px 0 rgba(255, 255, 255, 0.75),
			0 0.45rem 1rem rgba(150, 110, 60, 0.13);
		animation: pt-look-pulse 1.25s ease-in-out infinite;
	}

	.pt-sun {
		position: absolute;
		top: 0.95rem;
		right: 1.05rem;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff3c4, #ffd772 60%, #f6b94a 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 214, 120, 0.24),
			0 0 1.3rem rgba(255, 200, 90, 0.5);
		animation: pt-sun-glow 4.5s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.pt-groups {
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-end;
		justify-content: center;
		gap: 1.2rem 2.2rem;
		width: 100%;
		min-width: 0;
	}

	.pt-group {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
		min-width: 0;
	}

	.pt-rods {
		--rod-w: 2.5rem;
		--rod-h: 9.6rem;
		--rod-gap: 0.5rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: var(--rod-gap);
		max-width: calc(4 * var(--rod-w) + 3 * var(--rod-gap));
	}

	.pt-cubes {
		--cube-s: 1.9rem;
		--cube-gap: 0.5rem;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: var(--cube-gap);
		max-width: calc(5 * var(--cube-s) + 4 * var(--cube-gap));
	}

	.pt-rod {
		display: flex;
		flex-direction: column;
		width: var(--rod-w);
		height: var(--rod-h);
		border-radius: 0.8rem;
		border: 2px solid #a86a1e;
		box-sizing: border-box;
		background: linear-gradient(90deg, #ffe0a3 0%, #f3b758 28%, #e49c3c 72%, #c9822c 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.38),
			0 0.22rem 0 #9a6220,
			0 0.4rem 0.55rem rgba(80, 45, 10, 0.2);
		overflow: hidden;
		transition: box-shadow 180ms ease;
	}

	.pt-bead {
		position: relative;
		flex: 1;
		min-height: 0;
		border-bottom: 1.5px solid rgba(140, 82, 18, 0.55);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.16), rgba(120, 70, 15, 0.08));
	}

	.pt-bead:last-child {
		border-bottom: none;
	}

	.pt-bead::after {
		content: '';
		position: absolute;
		left: 0.34rem;
		top: 0.14rem;
		width: 0.4rem;
		height: 0.24rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.34);
	}

	.pt-cube {
		position: relative;
		flex: none;
		width: var(--cube-s);
		height: var(--cube-s);
		border-radius: 0.42rem;
		border: 2px solid #2a8b76;
		box-sizing: border-box;
		background: linear-gradient(145deg, #9be6d2 0%, #5cc2a9 45%, #3aa991 100%);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.45),
			inset 0 -3px 0 rgba(0, 0, 0, 0.15),
			0 2px 0 #237562;
		transition: box-shadow 180ms ease;
	}

	.pt-cube::after {
		content: '';
		position: absolute;
		left: 0.28rem;
		top: 0.22rem;
		width: 0.4rem;
		height: 0.28rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		transform: rotate(-18deg);
	}

	.pt-cap {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 1.5rem;
		padding: 0 0.42rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		border: 1px solid #e3cfae;
	}

	.pt-cap-rod {
		display: block;
		width: 0.5rem;
		height: 0.95rem;
		border-radius: 0.2rem;
		border: 1.5px solid #a86a1e;
		box-sizing: border-box;
		background: repeating-linear-gradient(180deg, #f6c36c 0 8%, #a86a1e 8% 10%);
	}

	.pt-cap-cube {
		display: block;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 0.16rem;
		border: 1.5px solid #2a8b76;
		box-sizing: border-box;
		background: linear-gradient(145deg, #9be6d2, #5cc2a9 45%, #3aa991);
	}

	.pt-groups.good .pt-rod,
	.pt-groups.good .pt-cube {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1rem rgba(245, 166, 35, 0.7);
	}

	/* ── Sparks ───────────────────────────────────────────────────────────── */
	.pt-burst {
		position: absolute;
		left: 50%;
		top: 52%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.pt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6c9, #f5a623 62%, #d98a1f);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
		animation: pt-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Chunky wooden number tiles ───────────────────────────────────────── */
	.pt-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.85rem;
		margin-top: 1.15rem;
	}

	.pt-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0;
		border-radius: 1.15rem;
		border: 3px solid #c9974f;
		background: linear-gradient(180deg, #fff3d6 0%, #f9e0ae 55%, #f1cf8f 100%);
		color: #6b4316;
		font: inherit;
		font-weight: 900;
		font-size: 2.3rem;
		line-height: 1;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.65),
			0 0.32rem 0 #b3813c,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.2);
		cursor: pointer;
		touch-action: manipulation;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease,
			background 150ms ease,
			color 150ms ease;
	}

	.pt-tile:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.pt-tile:disabled {
		cursor: default;
	}

	.pt-tile.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.32rem 0 #4f9a54;
		animation: pt-good-hop 520ms ease;
	}

	.pt-tile.wrong {
		border-color: #e4574f;
		background: #fff0ee;
		color: #b93a34;
		animation: pt-shake 420ms ease;
	}

	.pt-tile.hint {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff4d8, #ffe1a8);
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 0.9rem rgba(245, 166, 35, 0.7);
		animation: pt-hint-pulse 0.95s ease-in-out infinite;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.pt-win-art {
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

	.pt-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pt-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pt-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pt-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.pt-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes pt-sun-glow {
		from {
			box-shadow:
				0 0 0 0.34rem rgba(255, 214, 120, 0.18),
				0 0 1rem rgba(255, 200, 90, 0.4);
		}
		to {
			box-shadow:
				0 0 0 0.52rem rgba(255, 214, 120, 0.3),
				0 0 1.7rem rgba(255, 200, 90, 0.65);
		}
	}

	@keyframes pt-look-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.16rem rgba(245, 166, 35, 0.22),
				0 0 0.5rem rgba(245, 166, 35, 0.35),
				inset 0 2px 0 rgba(255, 255, 255, 0.75),
				0 0.45rem 1rem rgba(150, 110, 60, 0.13);
		}
		50% {
			box-shadow:
				0 0 0 0.34rem rgba(245, 166, 35, 0.4),
				0 0 1.1rem rgba(245, 166, 35, 0.55),
				inset 0 2px 0 rgba(255, 255, 255, 0.75),
				0 0.45rem 1rem rgba(150, 110, 60, 0.13);
		}
	}

	@keyframes pt-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes pt-spark-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.06)
				rotate(var(--rot));
		}
	}

	@keyframes pt-good-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1);
		}
		70% {
			transform: translateY(0.08rem) scale(1.03);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes pt-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.pt-prompt {
			font-size: 1.6rem;
		}
		.pt-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.pt-pip {
			width: 0.95rem;
			height: 0.95rem;
		}
		.pt-stage {
			padding: 0.6rem;
			border-radius: 1.35rem;
		}
		.pt-mat {
			min-height: 21rem;
			padding: 1.8rem 0.45rem 0.9rem;
			border-radius: 1.05rem;
		}
		.pt-sun {
			top: 0.7rem;
			right: 0.7rem;
			width: 1.5rem;
			height: 1.5rem;
		}
		.pt-groups {
			gap: 1.05rem;
		}
		.pt-group {
			gap: 0.5rem;
		}
		.pt-rods {
			--rod-w: 1.9rem;
			--rod-h: 7.6rem;
			--rod-gap: 0.28rem;
			max-width: calc(3 * var(--rod-w) + 2 * var(--rod-gap));
		}
		.pt-cubes {
			--cube-s: 1.45rem;
			--cube-gap: 0.2rem;
		}
		.pt-bead::after {
			left: 0.24rem;
			top: 0.1rem;
			width: 0.3rem;
			height: 0.18rem;
		}
		.pt-cube::after {
			left: 0.2rem;
			top: 0.16rem;
			width: 0.3rem;
			height: 0.2rem;
		}
		.pt-cap {
			height: 1.25rem;
			padding: 0 0.34rem;
		}
		.pt-cap-rod {
			width: 0.42rem;
			height: 0.78rem;
		}
		.pt-cap-cube {
			width: 0.52rem;
			height: 0.52rem;
		}
		.pt-tiles {
			gap: 0.6rem;
			margin-top: 1rem;
		}
		.pt-tile {
			width: 4.1rem;
			height: 4.1rem;
			border-radius: 1rem;
			font-size: 2.05rem;
		}
		.pt-win-art {
			width: 10rem;
		}
		.pt-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pt-pip,
		.pt-stage,
		.pt-mat,
		.pt-rod,
		.pt-cube,
		.pt-tile {
			transition: none !important;
			animation: none !important;
		}
		.pt-sun,
		.pt-burst {
			display: none !important;
		}
		.pt-mat.look,
		.pt-tile.hint,
		.pt-tile.good,
		.pt-tile.wrong,
		.pt-spark {
			animation: none !important;
		}
		.pt-tile:not(:disabled):hover {
			transform: none;
		}
		.pt-win-cue :global(svg) {
			animation: none !important;
		}
	}
</style>
