<script lang="ts">
	/**
	 * What number is next? — Golden afternoon orchard trail.
	 * A golden-hour storybook orchard turns "what comes next?" into a boardwalk trail:
	 * each wooden seed tile shows its numeral and that many realistic fruit minis,
	 * ending in a dashed "?" tile. The child taps the embossed honey coin that comes
	 * next — it flies into the blank tile (go-coin-fly), the tile flips green with the
	 * answer numeral and that many fruit minis popping in (45 ms stagger) plus six
	 * sparks, and the cheer plays. A wrong coin shakes coral and locks the coins for
	 * 900 ms (no fail state, misses counted). The honey pip waits through the 1040 ms
	 * hold, then fills and advances the round or wins.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_NEXT_LEVEL,
		NEXT_ROUNDS,
		getNextLevel,
		pickRounds,
		type NextRound
	} from '#lib/next-number.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const MINI_STAGGER = 45;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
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

	let rounds = $state<NextRound[] | null>(null);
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
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getNextLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived(
		config ? LEVEL_FRUITS[(config.level - 1) % LEVEL_FRUITS.length] : LEVEL_FRUITS[0]
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && pickedValue !== null);
	const stageFeedback = $derived(feedback ?? '');
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintCoin = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || current === null) return -1;
		return current.options.findIndex((option) => option === current.answer);
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/next-number', { locale }));
	const nextHref = $derived(localizeHref(`/play/next-number/${levelNumber + 1}`, { locale }));

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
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
		pips = Array.from({ length: NEXT_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: NEXT_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['next-number'].cleared, levelNumber);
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
					clearLevel(progress, 'next-number', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.next_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="go-prompt">…</p>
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
				<div class="go-wrap">
					<p class="go-prompt">{m.next_prompt()}</p>
					<p class="go-help-line">{m.next_trail_help()}</p>
					<div class="go-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="go-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="go-stage"
						class:good={solved}
						class:wrong={feedback === 'wrong'}
						data-feedback={stageFeedback}
						data-round={roundIndex + 1}
						data-level={levelNumber}
						data-step={config.step}
					>
						<span class="go-sky" aria-hidden="true"></span>
						<span class="go-sun" aria-hidden="true"></span>
						<span class="go-cloud c1" aria-hidden="true"></span>
						<span class="go-cloud c2" aria-hidden="true"></span>
						<span class="go-cloud c3" aria-hidden="true"></span>
						<span class="go-hill back" aria-hidden="true"></span>
						<span class="go-hill front" aria-hidden="true"></span>
						<span class="go-grass" aria-hidden="true"></span>
						<span class="go-tree left" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-tree right" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-fence" aria-hidden="true"></span>
						<i class="go-flower f1" aria-hidden="true"></i>
						<i class="go-flower f2" aria-hidden="true"></i>
						<i class="go-flower f3" aria-hidden="true"></i>
						<i class="go-flower f4" aria-hidden="true"></i>
						<span class="go-butterfly b1" aria-hidden="true"></span>
						<span class="go-butterfly b2" aria-hidden="true"></span>
						<span class="go-butterfly b3" aria-hidden="true"></span>
						<span class="go-path" aria-hidden="true"></span>
						<div
							class="go-trail"
							class:look
							role="group"
							aria-label={m.next_prompt()}
							data-fruit={fruit}
						>
							{#each current.shown as value, index (index)}
								<div class="go-tile" data-value={value}>
									<strong class="go-num">{value}</strong>
									<span class="go-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="go-mini" style={`--d:${i * 30}ms`}>
												<FruitArt {fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div class="go-tile blank" class:correct={solved} data-blank="true" aria-label="?">
								{#if solved}
									<strong class="go-num">{current.answer}</strong>
									<span class="go-minis" aria-hidden="true">
										{#each range(current.answer) as i (i)}
											<span class="go-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt {fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="go-fly-coin" aria-hidden="true">
										<span class="go-fly-coin-num">{current.answer}</span>
									</span>
									<span class="go-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="go-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="go-q">?</span>
								{/if}
							</div>
						</div>
						<div class="go-coins" role="group" aria-label={m.next_prompt()}>
							{#each current.options as option, index (option)}
								<button
									class="go-coin"
									class:good={solved && pickedValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintCoin === index}
									data-value={option}
									type="button"
									disabled={busy}
									aria-label={String(option)}
									onclick={() => answer(option)}
								>
									<span class="go-coin-rim" aria-hidden="true"></span>
									<span class="go-coin-shine" aria-hidden="true"></span>
									<span class="go-coin-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>

					<p
						class="feedback go-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box go-hint">
							{#if stage === 1}
								{m.next_trail_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="go-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="go-win-art" aria-hidden="true">
					<span class="go-win-cue"><FruitArt fruit="apple" /></span>
					<span class="go-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="go-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_NEXT_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_NEXT_LEVEL}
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
	.go-wrap {
		max-width: 36rem;
		margin: 0.25rem auto 0;
	}

	.go-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.go-help-line {
		margin: 0 auto 0.35rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.go-pips {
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

	.go-pip {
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

	.go-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.go-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.go-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.go-hint {
		margin-top: 0.85rem;
	}

	.go-win-art {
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

	.go-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.go-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.go-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.go-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Golden afternoon orchard trail ───────────────────────────────────── */
	.go-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #ffe6b8;
		transition: box-shadow 160ms ease;
	}

	.go-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.go-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.go-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #ffd88f 0%, #ffe9b8 52%, #fff7e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.go-sun {
		position: absolute;
		right: 1.5rem;
		top: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0 0 32%, #ffc75e 64%, #f6a93b 100%);
		box-shadow:
			0 0 0 0.46rem rgba(255, 214, 130, 0.42),
			0 0 0 1rem rgba(255, 204, 110, 0.18),
			0 0 1.8rem 0.6rem rgba(255, 190, 80, 0.35);
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.12rem;
		border-radius: 999px;
		background: #fffaf0;
		box-shadow:
			0.86rem 0.14rem 0 -0.08rem #fffaf0,
			-0.68rem 0.18rem 0 -0.18rem #fffaf0;
		opacity: 0.92;
		animation: nx-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud.c1 {
		left: 22%;
		top: 1.05rem;
	}

	.go-cloud.c2 {
		right: 6.2rem;
		top: 1.8rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.go-cloud.c3 {
		left: 4.5rem;
		top: 2.2rem;
		width: 1.7rem;
		height: 0.68rem;
		animation-duration: 13s;
	}

	.go-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.go-hill.back {
		top: 25%;
		height: 21%;
		background: linear-gradient(180deg, #e8d27e, #cdbf62);
		z-index: 0;
	}

	.go-hill.front {
		top: 31%;
		height: 18%;
		background: linear-gradient(180deg, #c9c963, #a8b74e);
		z-index: 0;
	}

	.go-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 62%;
		background: linear-gradient(180deg, #b7c95a, #86a944);
		z-index: 0;
		pointer-events: none;
	}

	.go-tree {
		position: absolute;
		bottom: 9.2rem;
		width: 5.6rem;
		height: 7.8rem;
		z-index: 1;
		pointer-events: none;
	}

	.go-tree.left {
		left: 0.25rem;
	}

	.go-tree.right {
		right: 0.25rem;
		transform: scaleX(-1);
	}

	.go-trunk {
		position: absolute;
		left: 2.2rem;
		bottom: 0;
		width: 1.1rem;
		height: 3.4rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: linear-gradient(90deg, #8b5a32, #bd844c 45%, #7c4f2b);
	}

	.go-canopy {
		position: absolute;
		border-radius: 50%;
		box-shadow: inset 0 -0.22rem 0 rgba(90, 95, 25, 0.2);
	}

	.go-canopy.c1 {
		left: 0.2rem;
		top: 0.3rem;
		width: 3.4rem;
		height: 3rem;
		background: #b8b447;
	}

	.go-canopy.c2 {
		left: 2rem;
		top: 1.3rem;
		width: 3.1rem;
		height: 2.7rem;
		background: #ccc45a;
	}

	.go-canopy.c3 {
		left: 1.2rem;
		top: 0;
		width: 2.8rem;
		height: 2.5rem;
		background: #ddd06a;
	}

	.go-apple {
		position: absolute;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #ff8a7e 0 22%, #e4574f 60%, #c23c35 100%);
		box-shadow: 0 0 0 1px rgba(255, 250, 240, 0.75);
	}

	.go-apple.a1 {
		left: 1.05rem;
		top: 1.6rem;
	}

	.go-apple.a2 {
		left: 2.85rem;
		top: 1.2rem;
	}

	.go-apple.a3 {
		left: 3.25rem;
		top: 2.6rem;
	}

	.go-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 40%;
		height: 1.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.7rem,
				#fff3d6 0.7rem 1.05rem,
				transparent 1.05rem 1.75rem
			),
			linear-gradient(180deg, transparent 0 38%, #e8cf9e 38% 52%, transparent 52% 100%);
		opacity: 0.9;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower {
		position: absolute;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower.f1 {
		left: 1.1rem;
		bottom: 1.1rem;
	}

	.go-flower.f2 {
		right: 1.3rem;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-flower.f3 {
		left: 6.2rem;
		bottom: 0.7rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.go-flower.f4 {
		right: 6.2rem;
		bottom: 0.8rem;
	}

	.go-butterfly {
		position: absolute;
		width: 0.72rem;
		height: 0.56rem;
		z-index: 3;
		pointer-events: none;
		animation: go-butterfly-drift 7.5s ease-in-out infinite alternate;
	}

	.go-butterfly::before,
	.go-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.54rem;
		border-radius: 60% 40% 60% 40%;
		background: #ffb347;
		box-shadow: inset 0 0 0 1.5px rgba(255, 250, 235, 0.7);
		transform-origin: 100% 50%;
		animation: go-flutter 320ms ease-in-out infinite alternate;
	}

	.go-butterfly::before {
		left: 0;
	}

	.go-butterfly::after {
		right: 0;
		background: #ff8f7e;
		transform-origin: 0 50%;
		animation-direction: alternate-reverse;
	}

	.go-butterfly.b1 {
		left: 7.5rem;
		top: 6.1rem;
	}

	.go-butterfly.b2 {
		right: 8.4rem;
		top: 5.4rem;
		animation-delay: 1.2s;
	}

	.go-butterfly.b3 {
		left: 45%;
		top: 8.4rem;
		animation-delay: 2.1s;
		transform: scale(0.82);
	}

	.go-path {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 4rem;
		height: 6.8rem;
		border-radius: 1.5rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(130, 80, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 1.9rem
			),
			linear-gradient(180deg, #f6dba8, #dfb170);
		border: 3px solid #cfa05f;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 246, 224, 0.6),
			0 0.28rem 0 #b98548,
			0 0.5rem 0.7rem rgba(70, 50, 20, 0.2);
		z-index: 2;
		pointer-events: none;
		box-sizing: border-box;
	}

	.go-trail {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		margin-top: 3.8rem;
	}

	.go-trail.look {
		animation: nx-look-pulse 1.2s ease-in-out infinite;
	}

	.go-tile {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.2rem;
		width: 4.05rem;
		min-height: 5.3rem;
		padding: 0.32rem 0.18rem 0.35rem;
		border-radius: 0.8rem;
		border: 3px solid #b07a3a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 95, 35, 0.09) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #fff9e8, #f4ddb0);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.22rem 0 #b07a3a,
			0 0.36rem 0.5rem rgba(110, 70, 25, 0.2);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.go-trail.look .go-tile:not(.blank) {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0 0 0.24rem rgba(245, 166, 35, 0.42),
			0 0.22rem 0 #b07a3a,
			0 0.36rem 0.5rem rgba(110, 70, 25, 0.2);
	}

	.go-num {
		display: grid;
		place-items: center;
		min-width: 1.9rem;
		height: 1.9rem;
		padding: 0 0.24rem;
		border-radius: 999px;
		background: radial-gradient(circle at 38% 32%, #ffd67a 0 26%, #f5a623 62%, #db8a16 100%);
		border: 2px solid #b9761c;
		color: #4a2c0a;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 248, 225, 0.65);
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.go-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.45rem;
	}

	.go-mini {
		display: grid;
		place-items: center;
		width: 0.82rem;
		height: 0.82rem;
	}

	.go-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.go-tile.blank {
		border-style: dashed;
		border-color: #c99554;
		background: rgba(255, 249, 232, 0.55);
		align-items: center;
		justify-content: center;
	}

	.go-tile.blank .go-q {
		font-size: 2rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.go-tile.blank.correct {
		border-style: solid;
		border-color: #4f9f4a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 155, 85, 0.1) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #eaf8df, #c8e7b2);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.38),
			0 0.22rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.go-tile.blank.correct .go-num {
		background: radial-gradient(circle at 38% 32%, #d6f2c4 0 26%, #7fc76c 62%, #4f9f4a 100%);
		border-color: #3f8f42;
		color: #ffffff;
	}

	.go-tile.blank.correct .go-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.go-fly-coin {
		position: absolute;
		left: 50%;
		top: 46%;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		margin: -1.3rem 0 0 -1.3rem;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #fff2c4 0 26%, #f7c85a 56%, #dfa236 100%);
		color: #6b3d0a;
		box-shadow:
			0 0 0 0.24rem rgba(255, 214, 120, 0.5),
			0 0.26rem 0.5rem rgba(70, 40, 10, 0.3);
		z-index: 6;
		pointer-events: none;
		animation: go-coin-fly 420ms cubic-bezier(0.22, 0.85, 0.32, 1.12) both;
	}

	.go-fly-coin-num {
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
	}

	.go-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.go-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: nx-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.go-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.go-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.go-coins {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.65rem;
		width: 100%;
		max-width: 26rem;
		padding: 0.38rem 0.55rem;
		margin: auto auto 1.2rem;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.12) 0 0.1rem, transparent 0.1rem 1.4rem),
			linear-gradient(180deg, #e9b26d, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.45),
			0 0.24rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.go-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #fff3c9 0 24%, #f9cb5e 56%, #e0a137 100%);
		color: #6b3d0a;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0.2rem 0 #a1651a,
			0 0.36rem 0.55rem rgba(70, 40, 10, 0.26);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.go-coin:disabled {
		cursor: default;
	}

	.go-coin:hover:not(:disabled) {
		transform: translateY(-0.12rem) scale(1.04);
	}

	.go-coin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.go-coin-rim {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		border: 2px dashed rgba(120, 70, 15, 0.35);
		pointer-events: none;
	}

	.go-coin-shine {
		position: absolute;
		left: 0.62rem;
		top: 0.5rem;
		width: 0.55rem;
		height: 0.32rem;
		border-radius: 50%;
		background: rgba(255, 252, 235, 0.8);
		transform: rotate(-32deg);
		pointer-events: none;
	}

	.go-coin-num {
		position: relative;
		z-index: 2;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
	}

	.go-coin.hint {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0 0 0.3rem rgba(245, 166, 35, 0.45),
			0 0.2rem 0 #a1651a,
			0 0.36rem 0.55rem rgba(70, 40, 10, 0.26);
		animation: nx-hint-pulse 0.95s ease-in-out infinite;
	}

	.go-coin.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #e5f7d5 0 24%, #b6e39c 56%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.2rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.go-coin.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 32%, #ffe9e7 0 24%, #f7b6b1 56%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.2rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	@keyframes nx-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	@keyframes nx-spark {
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

	@keyframes nx-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.28rem) scale(1.06);
		}
	}

	@keyframes nx-shake {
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

	@keyframes nx-mini-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) translateY(0.25rem);
		}
		70% {
			opacity: 1;
			transform: scale(1.15) translateY(-0.08rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes nx-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes nx-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes go-coin-fly {
		0% {
			opacity: 0;
			transform: translateY(11rem) scale(0.66) rotate(-48deg);
		}
		18% {
			opacity: 1;
		}
		62% {
			opacity: 1;
			transform: translateY(-1.9rem) scale(1.06) rotate(8deg);
		}
		82% {
			opacity: 1;
			transform: translateY(0.12rem) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translateY(0) scale(0.82);
		}
	}

	@keyframes go-flutter {
		from {
			transform: rotateY(0deg) scaleY(1);
		}
		to {
			transform: rotateY(62deg) scaleY(0.72);
		}
	}

	@keyframes go-butterfly-drift {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(1.2rem, -0.7rem);
		}
	}

	@media (max-width: 640px) {
		.go-prompt {
			font-size: 1.6rem;
		}
		.go-help-line {
			font-size: 0.86rem;
		}
		.go-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.go-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.go-cloud.c1 {
			left: 24%;
			top: 0.7rem;
			width: 2rem;
			height: 0.8rem;
		}
		.go-cloud.c2 {
			right: 3rem;
			top: 1.2rem;
			width: 1.6rem;
			height: 0.64rem;
		}
		.go-cloud.c3 {
			left: 2.6rem;
			top: 1.5rem;
			width: 1.4rem;
			height: 0.56rem;
		}
		.go-tree {
			bottom: 9.4rem;
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}
		.go-tree.left {
			left: -0.3rem;
		}
		.go-tree.right {
			right: -0.3rem;
			transform: scale(-0.72, 0.72);
			transform-origin: 50% 100%;
		}
		.go-butterfly.b1 {
			left: 3.2rem;
			top: 5.2rem;
		}
		.go-butterfly.b2 {
			right: 3.8rem;
			top: 4.8rem;
		}
		.go-butterfly.b3 {
			left: 45%;
			top: 6.9rem;
		}
		.go-path {
			left: 6%;
			right: 6%;
			top: 3.4rem;
			height: 6rem;
			border-radius: 1.2rem;
		}
		.go-trail {
			gap: 0.2rem;
			margin-top: 2.6rem;
		}
		.go-tile {
			width: 3.2rem;
			min-height: 4.5rem;
			padding: 0.25rem 0.08rem 0.28rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.go-num {
			min-width: 1.65rem;
			height: 1.65rem;
			padding: 0 0.16rem;
			font-size: 0.86rem;
			border-width: 1.5px;
		}
		.go-minis {
			width: 2.75rem;
		}
		.go-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.go-tile.blank .go-q {
			font-size: 1.55rem;
		}
		.go-fly-coin {
			width: 2.2rem;
			height: 2.2rem;
			margin: -1.1rem 0 0 -1.1rem;
			border-width: 2.5px;
		}
		.go-fly-coin-num {
			font-size: 0.95rem;
		}
		.go-coins {
			gap: 0.45rem;
			margin-bottom: 1rem;
			padding: 0.3rem 0.45rem;
		}
		.go-coin {
			width: 2.9rem;
			height: 2.9rem;
			border-width: 2.5px;
		}
		.go-coin-num {
			font-size: 1.16rem;
		}
		.go-flower.f3 {
			left: 3.6rem;
		}
		.go-flower.f4 {
			right: 3.6rem;
		}
		.go-win-art {
			width: 10rem;
		}
		.go-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.go-pip,
		.go-stage,
		.go-tile,
		.go-num,
		.go-coin {
			transition: none;
		}
		.go-cloud,
		.go-butterfly,
		.go-butterfly::before,
		.go-butterfly::after,
		.go-tile.blank.correct,
		.go-tile.blank.correct .go-mini,
		.go-coin.good,
		.go-coin.wrong,
		.go-coin.hint,
		.go-trail.look,
		.go-fly-coin,
		.go-spark {
			animation: none;
		}
		.go-burst,
		.go-fly-coin,
		.go-butterfly {
			display: none;
		}
		.go-coin:hover:not(:disabled) {
			transform: none;
		}
		.go-mini :global(svg),
		.go-win-cue :global(svg) {
			animation: none;
		}
	}
</style>
