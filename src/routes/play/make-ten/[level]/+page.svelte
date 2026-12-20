<script lang="ts">
	/**
	 * Make 10 — Golden morning orchard ten-frame.
	 * A warm golden-morning orchard with a pulsing amber sun and soft rays, two
	 * drifting clouds, golden hills, grass, apple-heavy orchard trees, a white
	 * picket fence, flowers, two butterflies and a wicker basket frames a wooden
	 * 2 × 5 ten-frame on a trestle table. The first cells hold the shown count of
	 * realistic fruit stickers and the rest stay empty dashed honey cells; chunky
	 * wooden number tiles sit under the frame. Tapping the tile that fills the
	 * rest to 10 fills the remaining cells with answer fruit at a 45 ms stagger,
	 * turns the frame green with a honey ribbon (shown + answer = 10), bursts six
	 * sparks and shows Yes! before the 1040 ms hold fills the honey pip and
	 * advances (or wins). A wrong tile shakes coral, shows Try again! and locks
	 * the tiles for 900 ms (no fail state, misses counted). Hints appear after
	 * 20 s idle or with ? Help: stage 1 describes the ten-frame, stage 2 gently
	 * rings the right tile. Reduced motion keeps holds and results, drops the
	 * ambient loops, spark burst and confetti canvas.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_MAKE_TEN_LEVEL,
		MAKE_TEN_ROUNDS,
		getMakeTenLevel,
		pickRounds,
		type MakeTenRound
	} from '#lib/make-ten.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const FILL_STAGGER_MS = 45;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const LEVEL_FRUITS = [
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
	const CELLS = Array.from({ length: 10 }, (_, i) => i);
	const FENCE_PICKETS = Array.from({ length: 22 }, (_, i) => i);

	let rounds = $state<MakeTenRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedValue = $state<number | null>(null);
	let wrongValue = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMakeTenLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived(
		LEVEL_FRUITS[((config?.level ?? 1) - 1 + roundIndex) % LEVEL_FRUITS.length]
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct');
	const stageFeedback = $derived(feedback ?? '');
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintTile = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || current === null) return -1;
		return current.options.findIndex((option) => option === current.answer);
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/make-ten', { locale }));
	const nextHref = $derived(localizeHref(`/play/make-ten/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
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
		pips = Array.from({ length: MAKE_TEN_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MAKE_TEN_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['make-ten'].cleared, levelNumber);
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
			pickedValue = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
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
					clearLevel(progress, 'make-ten', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.maketen_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="mt-prompt">…</p>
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
				<div class="mt-wrap">
					<p class="mt-prompt">{m.maketen_prompt()}</p>
					<p class="mt-help-line">{m.maketen_orchard_hint()}</p>
					<div class="mt-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="mt-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="mt-stage gm-stage"
						class:good={solved}
						class:wrong={feedback === 'wrong'}
						data-phase={solved ? 'done' : 'answer'}
						data-board={roundIndex + 1}
						data-shown={current.shown}
						data-answer={current.answer}
						data-feedback={stageFeedback}
						data-fruit={fruit}
						role="group"
						aria-label={m.maketen_prompt()}
					>
						<span class="gm-sky" aria-hidden="true"></span>
						<span class="gm-sunwrap" aria-hidden="true">
							<span class="gm-rays"></span>
							<span class="gm-sun"></span>
						</span>
						<span class="gm-cloud c1" aria-hidden="true"></span>
						<span class="gm-cloud c2" aria-hidden="true"></span>
						<span class="gm-hill h1" aria-hidden="true"></span>
						<span class="gm-hill h2" aria-hidden="true"></span>
						<span class="gm-tree t1" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-tree t2" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-tree t3" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-grass" aria-hidden="true"></span>
						<span class="gm-fence" aria-hidden="true">
							<i class="gm-rail r1"></i>
							<i class="gm-rail r2"></i>
							{#each FENCE_PICKETS as _, i (i)}
								<i class="gm-picket" style={`left:${(i / FENCE_PICKETS.length) * 100}%`}></i>
							{/each}
						</span>
						<span class="gm-flower f1" aria-hidden="true"></span>
						<span class="gm-flower f2" aria-hidden="true"></span>
						<span class="gm-flower f3" aria-hidden="true"></span>
						<span class="gm-flower f4" aria-hidden="true"></span>
						<span class="gm-butterfly bf1" aria-hidden="true"></span>
						<span class="gm-butterfly bf2" aria-hidden="true"></span>
						<span class="gm-basket" aria-hidden="true"></span>

						{#if solved}
							<div class="mt-ribbon">{current.shown} + {current.answer} = 10</div>
						{/if}

						<div class="gm-content">
							<div class="gm-table">
								<div class="gm-table-top">
									<div class="gm-frame" class:good={solved} class:look>
										{#each CELLS as cell (cell)}
											{@const state = cell < current.shown ? 'shown' : solved ? 'added' : 'empty'}
											<div
												class="gm-cell"
												class:shown={state === 'shown'}
												class:empty={state === 'empty'}
												class:added={state === 'added'}
												data-cell={cell}
												data-state={state}
												data-filled={state !== 'empty' ? 'true' : 'false'}
											>
												{#if state === 'shown'}
													<span
														class="gm-fruit"
														data-fruit={fruit}
														data-fill="shown"
														data-cell-fruit="shown"
													>
														<FruitArt {fruit} i={cell} />
													</span>
												{:else if state === 'added'}
													<span
														class="gm-fruit gm-added"
														data-fruit={fruit}
														data-fill="answer"
														data-cell-fruit="answer"
														style={`--fill-i:${cell - current.shown}`}
													>
														<FruitArt {fruit} i={cell} />
													</span>
												{:else}
													<span class="gm-empty-dot" aria-hidden="true"></span>
												{/if}
											</div>
										{/each}
									</div>
								</div>
								<span class="gm-table-legs" aria-hidden="true">
									<i class="l1"></i>
									<i class="l2"></i>
								</span>
							</div>

							{#if solved}
								<span class="mt-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="mt-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile"
										class:good={solved && pickedValue === option}
										class:wrong={feedback === 'wrong' && wrongValue === option}
										class:hint={hintTile >= 0 && current.options[hintTile] === option}
										type="button"
										data-value={option}
										disabled={busy}
										aria-label={`${option}`}
										onclick={() => answer(option)}
									>
										{option}
									</button>
								{/each}
							</div>
						</div>
					</div>

					<p
						class="feedback mt-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box mt-hint">
							{#if stage === 1}
								{m.maketen_orchard_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="mt-prompt">…</p>
			{/if}
		{:else}
			{#if !reduceMotion}
				<Confetti />
			{/if}
			<div class="win">
				<div class="gm-win-art" aria-hidden="true">
					<span class="mt-win-cue"><FruitArt fruit="apple" i={0} /></span>
					<span class="mt-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="mt-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_MAKE_TEN_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_MAKE_TEN_LEVEL}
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
	.mt-wrap {
		max-width: 38rem;
		margin: 0.25rem auto 0;
	}

	.mt-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.mt-help-line {
		margin: 0 auto 0.35rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.mt-pips {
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

	.mt-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #e0ac3e;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.mt-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mt-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.mt-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 1.8rem;
		font-size: 1.35rem;
		color: transparent;
	}

	.mt-feedback.good {
		color: #3f8f42;
	}

	.mt-feedback.retry {
		color: #d9534f;
	}

	.mt-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage, ribbon, tiles, sparks ──────────────────────────────── */
	.mt-stage {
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
		transition: box-shadow 160ms ease;
	}

	.mt-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.mt-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.mt-ribbon {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 9;
		padding: 0.28rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffe3a3, #ffcf6b);
		border: 2px solid #d99a2b;
		color: #6b3f0a;
		font-size: clamp(1rem, 3.6vw, 1.22rem);
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1.25;
		box-shadow: 0 0.18rem 0 rgba(160, 100, 22, 0.35);
		white-space: nowrap;
		pointer-events: none;
		animation: mt-ribbon-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes mt-ribbon-pop {
		0% {
			opacity: 0;
			transform: translateX(-50%) translateY(-0.35rem) scale(0.8);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.mt-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: clamp(0.35rem, 1.8vw, 0.8rem);
		position: relative;
		z-index: 6;
		width: 100%;
		max-width: 100%;
	}

	.mt-tile {
		position: relative;
		display: grid;
		place-items: center;
		min-width: clamp(3.3rem, 10vw, 3.8rem);
		min-height: clamp(3.3rem, 10vw, 3.8rem);
		padding: 0.25rem 0.45rem;
		border: 2px solid transparent;
		font: inherit;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			opacity 140ms ease;
	}

	.mt-tile:disabled {
		cursor: default;
	}

	.mt-tile.good {
		animation: mt-tile-pop 300ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes mt-tile-pop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes mt-shake {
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
			transform: translateX(-3px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1.5deg);
		}
	}

	.mt-burst {
		position: absolute;
		left: 50%;
		top: 47%;
		width: 0;
		height: 0;
		z-index: 14;
		pointer-events: none;
	}

	.mt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.78);
		animation: mt-spark 640ms ease-out var(--delay, 0ms) both;
		opacity: 0;
	}

	.mt-spark:nth-child(2n) {
		background: #6fbf73;
	}

	.mt-spark:nth-child(3n) {
		background: #e4574f;
	}

	.mt-spark:nth-child(4n) {
		background: #5aa9e6;
	}

	@keyframes mt-spark {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	/* ── Golden morning orchard ───────────────────────────────────────────── */
	.gm-stage {
		background: linear-gradient(#ffe0a0 0%, #ffefc4 24%, #fff6dc 44%, #f8edc8 100%);
		border-color: #e2c48e;
	}

	.gm-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 48%;
		background:
			radial-gradient(
				circle at 11% 20%,
				rgba(255, 244, 196, 0.95),
				rgba(255, 232, 170, 0.55) 30%,
				rgba(255, 236, 190, 0) 62%
			),
			linear-gradient(#ffd489 0%, #ffe7ae 52%, #fff3d6 100%);
		z-index: 0;
	}

	.gm-sunwrap {
		position: absolute;
		top: 0.35rem;
		left: 12.5%;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.gm-rays {
		position: absolute;
		inset: -0.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 208, 104, 0.85) 0deg 5deg,
			rgba(255, 208, 104, 0) 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 44%, #000 50% 100%);
		mask: radial-gradient(circle, transparent 0 44%, #000 50% 100%);
		animation: gm-rays-turn 26s linear infinite;
	}

	.gm-sun {
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6c4, #ffcb52 66%, #f5a623);
		box-shadow:
			0 0 0 0.3rem rgba(255, 214, 110, 0.42),
			0 0 1.1rem rgba(255, 201, 77, 0.7);
		animation: gm-sun-pulse 3.2s ease-in-out infinite;
	}

	@keyframes gm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes gm-rays-turn {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.gm-cloud {
		position: absolute;
		border-radius: 999px;
		background: #fffdf8;
		opacity: 0.92;
		z-index: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(190, 130, 60, 0.12);
	}

	.gm-cloud::before,
	.gm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fffdf8;
	}

	.gm-cloud.c1 {
		top: 1.35rem;
		left: 27%;
		width: 3.1rem;
		height: 0.95rem;
		animation: gm-cloud-drift 8s ease-in-out infinite alternate;
	}

	.gm-cloud.c2 {
		top: 0.55rem;
		right: 23%;
		width: 2.2rem;
		height: 0.78rem;
		animation: gm-cloud-drift 10s ease-in-out infinite alternate-reverse;
	}

	.gm-cloud::before {
		left: 18%;
		top: -48%;
		width: 48%;
		height: 100%;
	}

	.gm-cloud::after {
		right: 16%;
		top: -32%;
		width: 38%;
		height: 86%;
	}

	@keyframes gm-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	.gm-hill {
		position: absolute;
		border-radius: 50%;
		z-index: 0;
	}

	.gm-hill.h1 {
		top: 2.3rem;
		left: -12%;
		width: 66%;
		height: 4.6rem;
		background: linear-gradient(#f0cc78, #dfb258);
	}

	.gm-hill.h2 {
		top: 2.55rem;
		right: -10%;
		width: 60%;
		height: 4.1rem;
		background: linear-gradient(#e6bd64, #d3a248);
	}

	.gm-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.2rem;
		background: linear-gradient(#a8d06f, #7fb357 80%, #74a84e);
		z-index: 0;
	}

	.gm-grass::before {
		content: '';
		position: absolute;
		left: -5%;
		right: -5%;
		top: -0.5rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #a8d06f;
	}

	.gm-tree {
		position: absolute;
		width: 3.4rem;
		height: 4.1rem;
		z-index: 2;
	}

	.gm-tree.t1 {
		left: 4%;
		top: 1.05rem;
		transform: scale(0.94);
	}

	.gm-tree.t2 {
		left: 22%;
		top: 1.55rem;
		transform: scale(0.72);
	}

	.gm-tree.t3 {
		right: 3%;
		top: 0.9rem;
		transform: scale(1.02);
	}

	.gm-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.46rem;
		height: 1.75rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(#a86d3c, #7d4c24);
	}

	.gm-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #a6db82, #66ab5c 74%);
		box-shadow: inset -0.2rem -0.28rem 0 rgba(40, 100, 45, 0.18);
	}

	.gm-canopy.c1 {
		left: 0;
		top: 1rem;
		width: 1.85rem;
		height: 1.8rem;
	}

	.gm-canopy.c2 {
		right: 0;
		top: 0.85rem;
		width: 1.9rem;
		height: 1.85rem;
	}

	.gm-canopy.c3 {
		left: 50%;
		top: 0.1rem;
		width: 2.1rem;
		height: 1.95rem;
		transform: translateX(-50%);
	}

	.gm-apple {
		position: absolute;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9a8a, #e4574f 62%, #c53a35);
		box-shadow: 0 0.06rem 0.1rem rgba(90, 30, 20, 0.3);
	}

	.gm-apple.a1 {
		left: 0.72rem;
		top: 1.8rem;
	}

	.gm-apple.a2 {
		right: 0.75rem;
		top: 1.62rem;
	}

	.gm-apple.a3 {
		left: 1.42rem;
		top: 0.72rem;
	}

	.gm-apple.a4 {
		left: 1.18rem;
		top: 2.32rem;
	}

	.gm-apple.a5 {
		right: 1.02rem;
		top: 2.26rem;
	}

	.gm-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.3rem;
		height: 1.08rem;
		z-index: 1;
		pointer-events: none;
	}

	.gm-rail {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.2rem;
		background: linear-gradient(#fffdf8, #f3e4ca);
		border-radius: 999px;
		box-shadow: 0 0.08rem 0 rgba(150, 110, 60, 0.18);
	}

	.gm-rail.r1 {
		top: 0.26rem;
	}

	.gm-rail.r2 {
		top: 0.68rem;
	}

	.gm-picket {
		position: absolute;
		top: 0;
		width: 0.44rem;
		height: 1.08rem;
		background: linear-gradient(#fffdf8, #f6e8d0);
		clip-path: polygon(50% 0, 100% 24%, 100% 100%, 0 100%, 0 24%);
	}

	.gm-flower {
		position: absolute;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f6a56b;
		box-shadow:
			0 -0.24rem 0 #fff6d8,
			0 0.24rem 0 #fff6d8,
			-0.24rem 0 0 #fff6d8,
			0.24rem 0 0 #fff6d8;
		z-index: 1;
	}

	.gm-flower.f1 {
		left: 4%;
		bottom: 0.55rem;
	}

	.gm-flower.f2 {
		left: 12%;
		bottom: 1.15rem;
		transform: scale(0.8);
		background: #f4a3a3;
	}

	.gm-flower.f3 {
		right: 5%;
		bottom: 0.6rem;
		background: #b99be6;
	}

	.gm-flower.f4 {
		right: 13%;
		bottom: 1.2rem;
		transform: scale(0.78);
	}

	.gm-butterfly {
		position: absolute;
		width: 0.74rem;
		height: 0.58rem;
		z-index: 3;
		animation: gm-flutter 2.7s ease-in-out infinite;
	}

	.gm-butterfly::before,
	.gm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.44rem;
		height: 0.56rem;
		border-radius: 60%;
		background: #f7c95c;
		box-shadow: inset 0 0 0 1.5px rgba(170, 110, 20, 0.25);
	}

	.gm-butterfly::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.gm-butterfly::after {
		right: 0;
		transform: rotate(18deg);
		background: #f4a3a3;
	}

	.gm-butterfly.bf1 {
		left: 38%;
		top: 2.05rem;
	}

	.gm-butterfly.bf2 {
		right: 36%;
		top: 0.95rem;
		animation-delay: -1.2s;
	}

	@keyframes gm-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.32rem, -0.3rem) rotate(8deg);
		}
	}

	.gm-basket {
		position: absolute;
		left: 6%;
		bottom: 0.95rem;
		width: 2.15rem;
		height: 1.2rem;
		border-radius: 0.2rem 0.2rem 0.8rem 0.8rem;
		background: repeating-linear-gradient(90deg, #cf9352 0 0.26rem, #b3763c 0.26rem 0.52rem);
		border: 1.5px solid #9a6231;
		box-shadow: 0 0.18rem 0 rgba(110, 70, 30, 0.3);
		z-index: 1;
	}

	.gm-basket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.66rem;
		width: 1.25rem;
		height: 0.78rem;
		transform: translateX(-50%);
		border: 2px solid #b3763c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.gm-basket::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.3rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow:
			0.55rem 0.06rem 0 #e4574f,
			1.05rem -0.04rem 0 #f0b23e,
			0.28rem 0.16rem 0 #e4574f;
		z-index: 1;
	}

	.gm-content {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.7rem;
		width: 100%;
		padding: clamp(4.5rem, 9vw, 5.3rem) 0.6rem 0.95rem;
	}

	.gm-table {
		position: relative;
		width: min(100%, 25rem);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.gm-table-top {
		width: 100%;
		display: flex;
		justify-content: center;
		padding: clamp(0.42rem, 1.4vw, 0.75rem);
		border-radius: 1.05rem;
		border: 2px solid #9a6231;
		background: linear-gradient(#e2a86c, #c98548 55%, #b06f36);
		box-shadow:
			0 0.4rem 0 #8a5426,
			0 0.85rem 1.1rem rgba(110, 70, 30, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.32);
	}

	.gm-frame {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 1vw, 0.34rem);
		width: 100%;
		max-width: 22.4rem;
		padding: clamp(0.32rem, 1.2vw, 0.52rem);
		border-radius: 0.85rem;
		background: linear-gradient(135deg, #c78346, #a5652f);
		border: 3px solid #7d4c22;
		box-shadow: inset 0 0.18rem 0.4rem rgba(70, 35, 10, 0.32);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.gm-frame.look {
		animation: gm-look-pulse 1.2s ease-in-out infinite;
	}

	@keyframes gm-look-pulse {
		0%,
		100% {
			box-shadow:
				inset 0 0.18rem 0.4rem rgba(70, 35, 10, 0.32),
				0 0 0 3px rgba(245, 166, 35, 0.35);
		}
		50% {
			box-shadow:
				inset 0 0.18rem 0.4rem rgba(70, 35, 10, 0.32),
				0 0 0 6px rgba(245, 166, 35, 0.55);
		}
	}

	.gm-frame.good {
		border-color: #6fbf73;
		background: linear-gradient(135deg, #bfe4b8, #8fcf8a);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(40, 90, 45, 0.25),
			0 0 0 4px rgba(111, 191, 115, 0.24);
	}

	.gm-cell {
		position: relative;
		aspect-ratio: 1;
		min-width: 0;
		display: grid;
		place-items: center;
		border-radius: clamp(0.35rem, 1.4vw, 0.55rem);
		background: #fffaf0;
		border: 2px solid #e7c9a0;
		box-shadow: inset 0 0.12rem 0.25rem rgba(122, 84, 52, 0.12);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.gm-cell.empty {
		border: 2px dashed #e0ac3e;
		background: #fffdf7;
		box-shadow: none;
	}

	.gm-frame.good .gm-cell {
		border-color: #a8d6a0;
		border-style: solid;
		background: #fffaf0;
	}

	.gm-fruit {
		display: grid;
		place-items: center;
		width: 94%;
		height: 94%;
	}

	.gm-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gm-added {
		animation: gm-fill-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes gm-fill-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-14deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.12) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.gm-empty-dot {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(224, 172, 62, 0.3);
		box-shadow: 0 0 0 0.2rem rgba(224, 172, 62, 0.1);
	}

	.gm-table-legs {
		position: relative;
		width: calc(100% - 2.3rem);
		height: 0.88rem;
	}

	.gm-table-legs .l1,
	.gm-table-legs .l2 {
		position: absolute;
		top: 0;
		width: 0.9rem;
		height: 0.9rem;
		background: linear-gradient(#8f5a2b, #74441c);
		border-radius: 0 0 0.22rem 0.22rem;
		box-shadow: 0 0.14rem 0.16rem rgba(60, 35, 10, 0.2);
	}

	.gm-table-legs .l1 {
		left: 0.5rem;
	}

	.gm-table-legs .l2 {
		right: 0.5rem;
	}

	.gm-table-legs::before {
		content: '';
		position: absolute;
		left: 1.1rem;
		right: 1.1rem;
		top: 0.28rem;
		height: 0.22rem;
		background: #93602f;
		border-radius: 999px;
	}

	.mt-tile {
		border-radius: 0.9rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.08) 0 6px, transparent 6px 13px),
			linear-gradient(#e3a96e, #c98548);
		border: 2px solid #9c6230;
		box-shadow:
			0 0.28rem 0 #8a5426,
			inset 0 2px 0 rgba(255, 255, 255, 0.32);
		color: #fffdf7;
		font-size: clamp(1.55rem, 5vw, 1.85rem);
		text-shadow: 0 1px 0 rgba(110, 70, 30, 0.4);
	}

	.mt-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.28rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.25);
		color: #2d6b32;
		text-shadow: none;
	}

	.mt-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.28rem 0 #b93a34;
		color: #b93a34;
		text-shadow: none;
		animation: mt-shake 380ms ease;
	}

	.mt-tile.hint {
		border-color: #f5a623;
		box-shadow:
			0 0.28rem 0 #c57e10,
			0 0 0 4px rgba(245, 166, 35, 0.32);
		animation: gm-hint-pulse 1.1s ease-in-out infinite;
	}

	@keyframes gm-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.gm-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.mt-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mt-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mt-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
	}

	.mt-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.mt-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	@media (max-width: 640px) {
		.mt-prompt {
			font-size: 1.55rem;
		}
		.mt-help-line {
			font-size: 0.86rem;
		}
		.mt-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}
		.mt-tiles {
			gap: 0.3rem;
		}
		.mt-tile {
			min-width: 3.05rem;
			min-height: 3.05rem;
			padding: 0.2rem 0.3rem;
		}
		.gm-sunwrap {
			top: 0.3rem;
			left: 15%;
			width: 2.6rem;
			height: 2.6rem;
		}
		.gm-tree.t1 {
			left: 0.5%;
			transform: scale(0.74);
			transform-origin: 0 100%;
		}
		.gm-tree.t2 {
			display: none;
		}
		.gm-tree.t3 {
			transform: scale(0.86);
			transform-origin: 100% 100%;
		}
		.gm-fence {
			top: 2.8rem;
		}
		.gm-butterfly.bf1 {
			top: 1.75rem;
		}
		.gm-butterfly.bf2 {
			top: 0.75rem;
		}
		.gm-cloud.c1 {
			left: 34%;
			top: 1.05rem;
		}
		.gm-cloud.c2 {
			right: 30%;
			top: 0.35rem;
		}
		.gm-basket {
			left: 3%;
			bottom: 0.6rem;
			transform: scale(0.86);
			transform-origin: 0 100%;
		}
		.gm-flower.f1 {
			bottom: 0.3rem;
		}
		.gm-flower.f3 {
			bottom: 0.35rem;
		}
		.gm-content {
			gap: 0.55rem;
			padding-left: 0.4rem;
			padding-right: 0.4rem;
			padding-bottom: 0.85rem;
		}
		.gm-picket {
			width: 0.34rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mt-pip,
		.mt-stage,
		.mt-tile,
		.gm-frame,
		.gm-cell {
			transition: none;
		}
		.gm-rays,
		.gm-sun,
		.gm-cloud,
		.gm-butterfly,
		.gm-added,
		.mt-tile.good,
		.mt-tile.wrong,
		.mt-tile.hint,
		.gm-frame.look,
		.mt-ribbon,
		.mt-spark {
			animation: none !important;
		}
		.mt-burst {
			display: none !important;
		}
		.mt-ribbon {
			opacity: 1;
			transform: translateX(-50%);
		}
	}
</style>
