<script lang="ts">
	/**
	 * How many more? — Golden afternoon picnic (pair-up plates).
	 * Two wooden plates hold the two realistic fruit piles on a golden afternoon
	 * picnic blanket. Tap an unmatched fruit on the bigger plate to pair it
	 * one-for-one with the next unmatched fruit on the smaller plate (both get
	 * persistent honey rings and ✓ badges). When every smaller-plate fruit has a
	 * partner, the leftover fruit on the bigger plate pulse honey halos and the
	 * number tiles wake — tap how many more. A right tile pops green, bursts six
	 * sparks, hops the bunny and holds for 1040 ms while the honey pip waits,
	 * then fills and advances (or wins). A wrong tile shakes coral for a 900 ms
	 * lock with no fail state; misses are counted.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen, type FruitId } from '#lib/count-fruit.js';
	import {
		MAX_HOW_MANY_MORE_LEVEL,
		HOW_MANY_MORE_ROUNDS,
		getHowManyMoreLevel,
		pickRounds,
		type HowManyMoreRound
	} from '#lib/how-many-more.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const PAIR_BUSY_MS = 140;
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
	const SIDES = ['left', 'right'] as const;
	const FLOWERS = [1, 2, 3, 4] as const;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<HowManyMoreRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<number | null>(null);
	let rightValue = $state<number | null>(null);
	let matchedBig = $state<number[]>([]);
	let pairBusy = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let pairTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHowManyMoreLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived<FruitId>(
		current ? LEVEL_FRUITS[(Math.max(1, levelNumber) - 1 + roundIndex) % 10] : 'apple'
	);
	const leftCount = $derived(current ? current.left : 0);
	const rightCount = $derived(current ? current.right : 0);
	const smallerCount = $derived(Math.min(leftCount, rightCount));
	const biggerCount = $derived(Math.max(leftCount, rightCount));
	const bigSide = $derived<'left' | 'right'>(leftCount > rightCount ? 'left' : 'right');
	const paired = $derived(matchedBig.length);
	const leftoverCount = $derived(biggerCount - paired);
	const phase = $derived<'match' | 'answer' | 'done'>(
		won ? 'done' : paired >= smallerCount ? 'answer' : 'match'
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback !== 'wrong');
	const lookPlate = $derived(
		!won &&
			current !== null &&
			feedback === null &&
			(stage === 1 || (stage === 2 && phase === 'match'))
	);
	const hintTile = $derived(
		stage === 2 && phase === 'answer' && feedback === null && !won && current !== null
			? current.answer
			: null
	);
	const stageHint = $derived(hintTile !== null ? 'tile' : lookPlate ? 'plate' : 'none');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/how-many-more', { locale }));
	const nextHref = $derived(localizeHref(`/play/how-many-more/${levelNumber + 1}`, { locale }));

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearPairTimer(): void {
		if (pairTimer) {
			clearTimeout(pairTimer);
			pairTimer = null;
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
		clearPairTimer();
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}
	function resetBoard(): void {
		clearPairTimer();
		clearHoldTimer();
		clearWrongTimer();
		feedback = null;
		wrongValue = null;
		rightValue = null;
		matchedBig = [];
		pairBusy = false;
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
		resetBoard();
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
		pips = Array.from({ length: HOW_MANY_MORE_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HOW_MANY_MORE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetBoard();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['how-many-more'].cleared, levelNumber);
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
		if (won || rounds === null || current === null) return;
		manualHints += 1;
		poke();
	}

	function pairFruit(side: 'left' | 'right', index: number): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || phase !== 'match' || pairBusy) return;
		if (side !== bigSide || matchedBig.includes(index)) return;
		poke();
		matchedBig = [...matchedBig, index];
		pairBusy = true;
		clearPairTimer();
		pairTimer = setTimeout(() => {
			pairTimer = null;
			if (!alive) return;
			pairBusy = false;
		}, PAIR_BUSY_MS);
	}

	function pickTile(value: number): void {
		if (!alive || won || rounds === null || current === null) return;
		if (feedback !== null || phase !== 'answer') return;
		poke();
		const snapshot = rounds;
		const roundAtResolve = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtResolve + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtResolve ? true : done));
				resetBoard();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'how-many-more', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtResolve + 1;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.howmore_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="hm-prompt">…</p>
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
				<div class="hm-wrap">
					<p class="hm-prompt">{m.howmore_prompt()}</p>
					<p class="hm-help-line">{m.howmore_picnic_hint()}</p>
					<div class="hm-pips" aria-hidden="true">
						{#each pips as filled, index (index)}
							<span class="hm-pip" class:full={filled}></span>
						{/each}
					</div>

					<div
						class="hm-stage gp-stage"
						data-phase={phase}
						data-board={roundIndex + 1}
						data-feedback={feedback ?? ''}
						data-big-side={bigSide}
						data-paired={paired}
						data-needed={smallerCount}
						data-left={leftoverCount}
						data-answer={current.answer}
						data-misses={misses}
						data-stage={stage}
						data-hint={stageHint}
						role="group"
						aria-label={m.howmore_name()}
					>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-soft-rays" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true">
							<i class="gp-sun-core"></i>
							<i class="gp-rays"></i>
						</span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-cloud c3" aria-hidden="true"></span>
						<span class="gp-hill h1" aria-hidden="true"></span>
						<span class="gp-hill h2" aria-hidden="true"></span>
						<span class="gp-grass" aria-hidden="true"></span>
						<span class="gp-blanket" aria-hidden="true"></span>
						{#each FLOWERS as n (n)}
							<span class="gp-flower f{n}" aria-hidden="true"></span>
						{/each}
						<span class="gp-butterfly bf1" aria-hidden="true"></span>
						<span class="gp-butterfly bf2" aria-hidden="true"></span>

						<span class="gp-hamper" aria-hidden="true">
							<i class="gp-hamper-handle"></i>
							<i class="gp-hamper-lid"></i>
							<i class="gp-hamper-body"></i>
						</span>
						<span class="gp-lemonade" aria-hidden="true">
							<i class="gp-lemonade-straw"></i>
							<i class="gp-lemonade-lid"></i>
							<i class="gp-lemonade-jar"></i>
							<i class="gp-lemonade-slice"></i>
						</span>
						<span class="gp-spread" aria-hidden="true">
							<i class="gp-spread-plate"></i>
							<i class="gp-spread-tart"></i>
							<i class="gp-spread-berry"></i>
						</span>
						<div
							class="gp-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label={m.howmore_name()} />
						</div>

						<div class="gp-plates">
							{#each SIDES as side (side)}
								{@const count = side === 'left' ? leftCount : rightCount}
								{@const isBig = side === bigSide}
								<div
									class="gp-plate"
									class:bigger={isBig}
									class:smaller={!isBig}
									class:look={lookPlate && isBig}
									data-plate={side}
									role="group"
									aria-label={m.howmore_prompt()}
								>
									<span class="gp-plate-rim" aria-hidden="true"></span>
									<div class="hm-fruits">
										{#each range(count) as i (i)}
											{@const matched = isBig ? matchedBig.includes(i) : i < paired}
											{@const leftover = isBig && phase === 'answer' && !matched}
											<button
												type="button"
												class="gp-fruit"
												class:matched
												class:leftover
												class:good={feedback === 'correct' && (matched || leftover)}
												data-fruit={fruit}
												data-index={i}
												data-matched={matched ? 'true' : 'false'}
												aria-label={`${m.howmore_name()} ${i + 1}`}
												onclick={() => pairFruit(side, i)}
											>
												<FruitArt {fruit} {i} />
												{#if matched}
													<span class="gp-ring" aria-hidden="true"></span>
													<span class="gp-check" aria-hidden="true">✓</span>
												{/if}
												{#if leftover}
													<span class="gp-halo" aria-hidden="true"></span>
												{/if}
											</button>
										{/each}
									</div>
								</div>
							{/each}
						</div>

						<div class="hm-tiles-wrap">
							<div class="hm-tiles" role="group" aria-label={m.howmore_prompt()}>
								{#each current.options as option (option)}
									<button
										class="hm-tile"
										class:awake={phase === 'answer'}
										class:good={feedback === 'correct' && rightValue === option}
										class:wrong={feedback === 'wrong' && wrongValue === option}
										class:hint={hintTile === option}
										type="button"
										data-value={option}
										disabled={!decided || phase !== 'answer' || feedback !== null}
										aria-label={String(option)}
										onclick={() => pickTile(option)}
									>
										{option}
									</button>
								{/each}
							</div>
							{#if feedback === 'correct'}
								<span class="hm-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="hm-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					</div>

					<p
						class="feedback hm-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box hm-hint">
							{#if stage === 1}
								{m.howmore_picnic_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="hm-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win hm-win" data-phase="done" data-board={HOW_MANY_MORE_ROUNDS}>
				<div class="hm-win-art gp-win-art" aria-hidden="true">
					<span class="hm-win-cue"><FruitArt fruit="apple" /></span>
					<span class="hm-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="hm-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_HOW_MANY_MORE_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_HOW_MANY_MORE_LEVEL}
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
	.hm-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.hm-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.hm-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.hm-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.45rem auto 0.55rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.hm-pip {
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

	.hm-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.hm-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.hm-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.hm-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.hm-win {
		text-align: center;
		padding: 0.6rem 0 0.25rem;
	}

	.hm-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.gp-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.hm-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hm-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hm-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.hm-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.hm-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Stage, fruit grid, tiles, sparks ─────────────────────────────────── */
	.hm-stage {
		--fruit: 46px;
		--fgap: 5px;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: clip;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.2rem 0.6rem rgba(80, 60, 30, 0.08);
		isolation: isolate;
		user-select: none;
		-webkit-user-select: none;
	}

	.hm-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: var(--fgap);
		width: calc(3 * var(--fruit) + 2 * var(--fgap));
		position: relative;
		z-index: 2;
	}

	.hm-fruits :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hm-tiles-wrap {
		position: relative;
		z-index: 6;
		margin-top: auto;
		padding-top: 0.7rem;
		display: flex;
		justify-content: center;
	}

	.hm-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
	}

	.hm-tile {
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 3.8rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff7e6, #ffe9c2);
		color: #5a3a16;
		font: inherit;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			0 0.22rem 0 #b07a3a,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.16);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.hm-tile:disabled {
		cursor: default;
		opacity: 0.48;
		filter: grayscale(0.45);
		box-shadow: none;
		transform: translateY(0.12rem);
	}

	.hm-tile.awake:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.hm-tile:focus-visible,
	.gp-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.hm-tile.good,
	.hm-tile.good:disabled {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
		animation: hm-tile-pop 320ms ease;
	}

	.hm-tile.wrong,
	.hm-tile.wrong:disabled {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.2);
		animation: hm-tile-shake 360ms ease;
	}

	.hm-tile.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 0.9rem rgba(245, 166, 35, 0.65);
		animation: hm-look-pulse 1.2s ease-in-out infinite;
	}

	.hm-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 7;
	}

	.hm-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3b0 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: hm-spark 620ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Golden afternoon picnic scene ────────────────────────────────────── */
	.gp-stage {
		min-height: 29rem;
		padding: 5.3rem 0.6rem 0.85rem;
		background: linear-gradient(180deg, #f7d493 0%, #d9e19b 46%, #a8d27b 62%, #7fbd60 100%);
		border-color: #e6c07a;
	}

	.gp-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 46%;
		background: linear-gradient(180deg, #ffcb73 0%, #ffe2a0 52%, #fff1cd 100%);
		z-index: 0;
	}

	.gp-soft-rays {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		opacity: 0.5;
		background: repeating-conic-gradient(
			from 188deg at 89% 9%,
			rgba(255, 247, 214, 0.72) 0deg 5deg,
			rgba(255, 247, 214, 0) 5deg 15deg
		);
	}

	.gp-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.15rem;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 1;
		pointer-events: none;
		animation: gp-sun-pulse 3.8s ease-in-out infinite;
	}

	.gp-sun-core {
		position: absolute;
		inset: 20%;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fffbe2, #ffd257 58%, #f6a92b);
		box-shadow:
			0 0 0.9rem rgba(255, 214, 110, 0.9),
			0 0 2rem rgba(255, 190, 70, 0.5);
	}

	.gp-rays {
		position: absolute;
		inset: -10%;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 244, 200, 0.95) 0deg 8deg,
			transparent 8deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 46%, #000 48% 70%, transparent 72%);
		mask: radial-gradient(circle, transparent 0 46%, #000 48% 70%, transparent 72%);
		animation: gp-rays-spin 28s linear infinite;
	}

	.gp-cloud {
		position: absolute;
		height: 1.2rem;
		border-radius: 999px;
		background: rgba(255, 252, 240, 0.94);
		box-shadow: 0 0.16rem 0.35rem rgba(190, 130, 60, 0.14);
		z-index: 1;
		pointer-events: none;
		animation: gp-cloud-drift 24s ease-in-out infinite alternate;
	}

	.gp-cloud::before,
	.gp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.gp-cloud::before {
		left: 16%;
		top: -52%;
		width: 46%;
		height: 110%;
	}

	.gp-cloud::after {
		right: 14%;
		top: -36%;
		width: 36%;
		height: 86%;
	}

	.gp-cloud.c1 {
		left: 7%;
		top: 2.55rem;
		width: 3.7rem;
	}

	.gp-cloud.c2 {
		left: 33%;
		top: 1.25rem;
		width: 2.9rem;
		height: 1rem;
		animation-duration: 31s;
		animation-direction: alternate-reverse;
	}

	.gp-cloud.c3 {
		right: 25%;
		top: 3.05rem;
		width: 2.8rem;
		height: 0.98rem;
		animation-duration: 27s;
	}

	.gp-hill {
		position: absolute;
		z-index: 0;
		pointer-events: none;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gp-hill.h1 {
		left: -14%;
		width: 68%;
		top: 33%;
		height: 22%;
		background: linear-gradient(180deg, #f2c675, #dfae5c);
	}

	.gp-hill.h2 {
		right: -12%;
		width: 60%;
		top: 37%;
		height: 20%;
		background: linear-gradient(180deg, #eabb67, #d3a151);
	}

	.gp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36%;
		z-index: 0;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(159, 208, 110, 0) 0%,
			#9fd072 26%,
			#85c462 62%,
			#70b354 100%
		);
	}

	.gp-grass::before {
		content: '';
		position: absolute;
		inset: 24% 0 0 0;
		background-image: repeating-linear-gradient(
			100deg,
			transparent 0 14px,
			rgba(55, 115, 45, 0.15) 14px 15px
		);
		opacity: 0.7;
	}

	.gp-blanket {
		--check: 0.82rem;
		position: absolute;
		left: 3.5%;
		right: 3.5%;
		top: 5.15rem;
		bottom: 5.1rem;
		z-index: 1;
		pointer-events: none;
		border-radius: 1.6rem;
		border: 3px solid rgba(186, 58, 56, 0.5);
		background-color: #f8e6d6;
		background-image:
			repeating-linear-gradient(
				0deg,
				rgba(217, 74, 70, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			),
			repeating-linear-gradient(
				90deg,
				rgba(217, 74, 70, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			);
		background-position: -0.2rem -0.2rem;
		box-shadow: 0 0.4rem 0.8rem rgba(120, 70, 20, 0.18);
		transform: rotate(-0.5deg);
	}

	.gp-flower {
		position: absolute;
		width: 1.35rem;
		height: 1.35rem;
		z-index: 3;
		pointer-events: none;
		transform-origin: 50% 100%;
		background:
			radial-gradient(circle at 50% 50%, var(--flower-core, #ffd05c) 0 20%, transparent 21%),
			radial-gradient(circle at 50% 10%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 90% 50%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 50% 90%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 10% 50%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%);
		animation: gp-flower-sway 3.4s ease-in-out infinite alternate;
	}

	.gp-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 90%;
		width: 0.15rem;
		height: 1.05rem;
		border-radius: 999px;
		background: var(--flower-stem, #4f9a4a);
		transform: translateX(-50%);
		z-index: -1;
	}

	.gp-flower.f1 {
		left: 4rem;
		bottom: 0.45rem;
	}

	.gp-flower.f2 {
		left: 0.55rem;
		bottom: 3.7rem;
		--flower-petal: #fff3c2;
	}

	.gp-flower.f3 {
		right: 0.7rem;
		bottom: 0.5rem;
		--flower-petal: #ffb0c2;
	}

	.gp-flower.f4 {
		right: 2.6rem;
		bottom: 3.5rem;
		--flower-petal: #fff3c2;
	}

	.gp-butterfly {
		position: absolute;
		width: 1.35rem;
		height: 1.05rem;
		z-index: 2;
		pointer-events: none;
		animation: gp-butterfly-flutter 7s ease-in-out infinite alternate;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0.06rem;
		width: 0.62rem;
		height: 0.7rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(135deg, #ffb3c7, #f58fb0);
		animation: gp-wing-flap 0.42s ease-in-out infinite alternate;
		backface-visibility: visible;
	}

	.gp-butterfly::before {
		left: 0.04rem;
		transform-origin: right center;
	}

	.gp-butterfly::after {
		right: 0.04rem;
		transform-origin: left center;
		transform: scaleX(-1);
		background: linear-gradient(225deg, #ffb3c7, #f58fb0);
	}

	.gp-butterfly.bf1 {
		left: 17%;
		top: 4.45rem;
	}

	.gp-butterfly.bf2 {
		right: 21%;
		top: 5.6rem;
		animation-delay: -2.6s;
	}

	.gp-butterfly.bf2::before,
	.gp-butterfly.bf2::after {
		background: linear-gradient(135deg, #ffe08a, #f6b23c);
	}

	.gp-butterfly.bf2::after {
		background: linear-gradient(225deg, #ffe08a, #f6b23c);
	}

	.gp-bunny {
		position: absolute;
		left: 0.9rem;
		bottom: 2.75rem;
		width: 3.1rem;
		height: 3.1rem;
		z-index: 4;
	}

	.gp-bunny :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.gp-bunny.hop {
		animation: hm-bunny-hop 620ms ease;
	}

	.gp-bunny.oops {
		animation: hm-bunny-oops 420ms ease;
	}

	/* Golden afternoon still-life props (all decorative, pointer-events none) */
	.gp-hamper {
		position: absolute;
		left: 0.7rem;
		bottom: 0.6rem;
		width: 4rem;
		height: 3.1rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 2.2rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 0.28rem solid #a8703a;
		border-bottom: 0;
		border-radius: 1.2rem 1.2rem 0 0;
	}

	.gp-hamper-lid {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: 0.55rem;
		height: 0.75rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #d7a05e, #b47a3c);
		box-shadow: 0 0.12rem 0 rgba(90, 50, 15, 0.25);
		z-index: 2;
	}

	.gp-hamper-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.2rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.8rem 0.8rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 50, 15, 0.22) 0 0.1rem, transparent 0.1rem 0.48rem),
			linear-gradient(180deg, #c98f4f, #a86f35);
		box-shadow: inset 0 -0.25rem 0.35rem rgba(80, 45, 10, 0.25);
	}

	.gp-lemonade {
		position: absolute;
		right: 0.75rem;
		bottom: 0.65rem;
		width: 2rem;
		height: 2.95rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-lemonade-straw {
		position: absolute;
		left: 1.16rem;
		top: -0.35rem;
		width: 0.16rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #e4574f;
		transform: rotate(18deg);
	}

	.gp-lemonade-lid {
		position: absolute;
		left: 0.22rem;
		right: 0.22rem;
		top: 0.28rem;
		height: 0.32rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #ffd66e, #e0a03c);
		z-index: 2;
	}

	.gp-lemonade-jar {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0.55rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		border: 2px solid rgba(255, 255, 255, 0.82);
		background: linear-gradient(180deg, rgba(255, 250, 214, 0.9) 0 15%, #ffd95e 15% 100%);
		box-shadow:
			inset 0.2rem 0 0 rgba(255, 255, 255, 0.45),
			0 0.2rem 0.35rem rgba(120, 80, 20, 0.22);
	}

	.gp-lemonade-slice {
		position: absolute;
		left: 0.4rem;
		top: 1.4rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff6c8 0 30%, #ffd04a 32% 72%, #f2b23a 74% 100%);
		border: 1.5px solid #fff1a8;
		z-index: 2;
	}

	.gp-spread {
		position: absolute;
		left: 5.2rem;
		bottom: 0.7rem;
		width: 2.7rem;
		height: 1.55rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-spread-plate {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.72rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fffdf7, #e7d9c2);
		border: 1.5px solid #cbb391;
		box-shadow: 0 0.12rem 0.22rem rgba(90, 55, 20, 0.2);
	}

	.gp-spread-tart {
		position: absolute;
		left: 0.36rem;
		bottom: 0.42rem;
		width: 1.1rem;
		height: 0.72rem;
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #f6d27a, #d99b45);
		border: 1.5px solid #b97c32;
	}

	.gp-spread-tart::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.18rem;
		width: 0.56rem;
		height: 0.32rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #e4574f;
	}

	.gp-spread-berry {
		position: absolute;
		right: 0.34rem;
		bottom: 0.5rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9aa8, #d63d4e);
		box-shadow: 0.36rem -0.12rem 0 -0.06rem #8a5cc9;
	}

	/* Wooden plates */
	.gp-plates {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 0.9rem;
		width: 100%;
		margin: auto 0;
	}

	.gp-plate {
		position: relative;
		min-width: 0;
		padding: 0.52rem 0.58rem 0.58rem;
		border-radius: 1.5rem;
		border: 4px solid #a96c35;
		background: radial-gradient(circle at 50% 42%, #f8e3bd 0%, #ecc994 68%, #dcae70 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(120, 70, 20, 0.18),
			0 0.32rem 0 rgba(120, 70, 20, 0.28),
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.gp-plate.bigger {
		border-color: #e0a03c;
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(120, 70, 20, 0.16),
			0 0 0 2px rgba(224, 160, 60, 0.28),
			0 0.32rem 0 rgba(160, 100, 30, 0.28),
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
	}

	.gp-plate.look {
		border-color: #f5a623;
		animation: hm-look-pulse 1.2s ease-in-out infinite;
	}

	.gp-plate-rim {
		position: absolute;
		inset: 0.3rem;
		border-radius: 1.12rem;
		border: 2px dashed rgba(160, 105, 50, 0.32);
		pointer-events: none;
	}

	/* On-plate honey pairs, ✓ badges, leftover glow */
	.gp-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--fruit);
		height: var(--fruit);
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		cursor: pointer;
		box-shadow: none;
		touch-action: manipulation;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			filter 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-fruit.matched {
		cursor: default;
	}

	.gp-ring {
		position: absolute;
		inset: -2px;
		border-radius: 50%;
		border: 2.5px solid #e0a03c;
		box-shadow:
			0 0 0 3px rgba(224, 160, 60, 0.28),
			0 0 0.6rem rgba(245, 166, 35, 0.6);
		pointer-events: none;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-check {
		position: absolute;
		top: -3px;
		right: -3px;
		display: grid;
		place-items: center;
		width: 0.98rem;
		height: 0.98rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #c58a3a;
		color: #7a4a12;
		font-size: 0.6rem;
		font-weight: 900;
		line-height: 1;
		pointer-events: none;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.gp-fruit.leftover {
		cursor: default;
		z-index: 3;
		animation: hm-leftover-glow 1.5s ease-in-out infinite;
	}

	.gp-halo {
		position: absolute;
		inset: -5px;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 110, 0.92),
			rgba(245, 166, 35, 0.3) 60%,
			transparent 74%
		);
		animation: hm-halo-pulse 1.2s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.gp-fruit.leftover :global(svg),
	.gp-fruit.matched :global(svg) {
		position: relative;
		z-index: 1;
	}

	.gp-fruit.good {
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			0 0 0.7rem rgba(111, 191, 115, 0.55);
		animation: hm-good-pop 380ms ease;
	}

	.gp-fruit.good .gp-ring {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.34),
			0 0 0.65rem rgba(111, 191, 115, 0.72);
	}

	.gp-fruit.good .gp-check {
		background: #6fbf73;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.gp-fruit.leftover.good .gp-halo {
		background: radial-gradient(
			circle,
			rgba(167, 224, 139, 0.95),
			rgba(255, 214, 110, 0.36) 60%,
			transparent 74%
		);
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes gp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes gp-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes gp-cloud-drift {
		from {
			transform: translateX(-1.2rem);
		}
		to {
			transform: translateX(1.5rem);
		}
	}

	@keyframes gp-flower-sway {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes gp-butterfly-flutter {
		0% {
			transform: translate(0, 0) rotate(-8deg);
		}
		35% {
			transform: translate(0.9rem, -0.55rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.4rem, -0.95rem) rotate(-4deg);
		}
		100% {
			transform: translate(0.5rem, -0.2rem) rotate(8deg);
		}
	}

	@keyframes gp-wing-flap {
		from {
			transform: rotateY(0deg);
		}
		to {
			transform: rotateY(62deg);
		}
	}

	@keyframes hm-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.8rem) scale(1.06) rotate(-3deg);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98);
		}
	}

	@keyframes hm-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		30% {
			transform: translateX(-0.2rem) rotate(-6deg);
		}
		65% {
			transform: translateX(0.2rem) rotate(6deg);
		}
	}

	@keyframes hm-leftover-glow {
		0%,
		100% {
			transform: rotate(0deg) translateY(0) scale(1);
		}
		25% {
			transform: rotate(-4deg) translateY(-2px) scale(1.05);
		}
		50% {
			transform: rotate(3deg) translateY(0) scale(1.02);
		}
		75% {
			transform: rotate(-2deg) translateY(-1px) scale(1.04);
		}
	}

	@keyframes hm-halo-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes hm-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-3deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes hm-spark {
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

	@keyframes hm-tile-pop {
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

	@keyframes hm-tile-shake {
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

	@keyframes hm-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@media (max-width: 640px) {
		.hm-prompt {
			font-size: 1.6rem;
		}
		.hm-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.hm-pip {
			width: 1.15rem;
			height: 1.15rem;
		}
		.hm-stage {
			--fruit: 44px;
			--fgap: 1px;
		}
		.hm-tile {
			width: 3.55rem;
			height: 3.4rem;
			font-size: 1.6rem;
		}
		.hm-tiles {
			gap: 0.5rem;
		}
		.hm-tiles-wrap {
			padding-top: 0.55rem;
		}

		/* A mobile */
		.gp-stage {
			min-height: 27.4rem;
			padding: 4.85rem 0.2rem 3rem;
		}
		.gp-sun {
			top: 0.75rem;
			right: 0.8rem;
			width: 2.5rem;
			height: 2.5rem;
		}
		.gp-cloud.c1 {
			left: 6%;
			top: 2.15rem;
			width: 2.5rem;
			height: 0.86rem;
		}
		.gp-cloud.c2 {
			left: 36%;
			top: 1.1rem;
			width: 2rem;
			height: 0.72rem;
		}
		.gp-cloud.c3 {
			right: 28%;
			top: 3.35rem;
			width: 1.9rem;
			height: 0.7rem;
		}
		.gp-blanket {
			--check: 0.6rem;
			left: 2.5%;
			right: 2.5%;
			top: 4.7rem;
			bottom: 5rem;
		}
		.gp-plates {
			gap: 0.25rem;
		}
		.gp-plate {
			padding: 0.3rem 0.1rem 0.34rem;
			border-width: 3px;
			border-radius: 1.15rem;
		}
		.gp-bunny {
			left: 0.45rem;
			bottom: 5.35rem;
			width: 2.4rem;
			height: 2.4rem;
		}
		.gp-hamper {
			left: 0.42rem;
			bottom: 0.45rem;
			width: 3.1rem;
			height: 2.5rem;
			transform: scale(0.84);
			transform-origin: bottom left;
		}
		.gp-lemonade {
			right: 0.45rem;
			bottom: 0.5rem;
			width: 1.7rem;
			height: 2.45rem;
		}
		.gp-lemonade-straw {
			left: 0.98rem;
			height: 0.95rem;
			top: -0.25rem;
		}
		.gp-lemonade-slice {
			left: 0.33rem;
			top: 1.15rem;
			width: 0.86rem;
			height: 0.86rem;
		}
		.gp-spread {
			left: auto;
			right: 1.4rem;
			bottom: 4.1rem;
			width: 2.3rem;
			height: 1.35rem;
		}
		.gp-flower.f1 {
			left: 2.95rem;
			bottom: 0.3rem;
			width: 1rem;
			height: 1rem;
		}
		.gp-flower.f2 {
			left: 0.35rem;
			bottom: 2.75rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.gp-flower.f3 {
			right: 0.4rem;
			bottom: 0.35rem;
			width: 1rem;
			height: 1rem;
		}
		.gp-flower.f4 {
			right: 1.55rem;
			bottom: 2.2rem;
			width: 0.9rem;
			height: 0.9rem;
		}
		.gp-butterfly.bf1 {
			left: 30%;
			top: 4.15rem;
		}
		.gp-butterfly.bf2 {
			right: 31%;
			top: 4.55rem;
		}
		.hm-win-art {
			width: 10rem;
		}
		.hm-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hm-pip,
		.hm-tile,
		.gp-fruit,
		.gp-ring,
		.gp-check,
		.gp-plate,
		.hm-win-art {
			transition: none;
		}
		.gp-sun,
		.gp-rays,
		.gp-cloud,
		.gp-cloud.c1,
		.gp-cloud.c2,
		.gp-cloud.c3,
		.gp-flower,
		.gp-butterfly,
		.gp-butterfly::before,
		.gp-butterfly::after,
		.gp-bunny.hop,
		.gp-bunny.oops,
		.gp-fruit.leftover,
		.gp-fruit.good,
		.gp-halo,
		.hm-tile.good,
		.hm-tile.good:disabled,
		.hm-tile.wrong,
		.hm-tile.wrong:disabled,
		.hm-tile.hint,
		.gp-plate.look,
		.hm-spark {
			animation: none;
		}
		.gp-halo {
			opacity: 0.85;
		}
		.hm-burst {
			display: none;
		}
	}
</style>
