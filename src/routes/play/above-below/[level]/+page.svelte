<script lang="ts">
	/**
	 * Above and below — Orchard tree ladder.
	 * A sunny orchard with sun, clouds, hills, grass, a leafy apple tree, flowers,
	 * butterflies and Bunny as picker. A wooden ladder holds three fruit planks;
	 * tapping the fruit in the named place closes a honey ring around it with an
	 * arrow badge (↑/↓/↕), a honey place label and six sparks while the fruit and
	 * Bunny hop. The helper turns green ("Yes!"), the cheer plays and the current
	 * pip waits empty through the 1040 ms hold, then fills and advances the round
	 * or wins. A wrong plank wobbles coral with "Try again!" and locks the ladder
	 * for 900 ms (misses counted, no fail state). Hints arrive after 20 s idle or
	 * with "? Help": stage 1 shows the ladder hint, stage 2 highlights the answer
	 * plank in honey.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		ABOVE_ROUNDS,
		MAX_ABOVE_LEVEL,
		getAboveLevel,
		pickRounds,
		type AboveBelowRound,
		type VerticalSpot
	} from '#lib/above-below.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPOT_ARROW: Record<VerticalSpot, string> = {
		above: '↑',
		below: '↓',
		between: '↕'
	};
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CANOPY = [0, 1, 2];
	const TREE_APPLES = [0, 1, 2];
	const RUNGS = [0, 1, 2, 3];

	let rounds = $state<AboveBelowRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedIndex = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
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
	const config = $derived(getAboveLevel(levelNumber));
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
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answerIndex : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/above-below', { locale }));
	const nextHref = $derived(localizeHref(`/play/above-below/${levelNumber + 1}`, { locale }));

	function spotWord(ask: VerticalSpot): string {
		if (ask === 'above') return m.above_above();
		if (ask === 'below') return m.above_below();
		return m.above_between();
	}

	const promptText = $derived(m.above_prompt({ place: current ? spotWord(current.ask) : '' }));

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
		pickedIndex = null;
		wrongIndex = null;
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
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: ABOVE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['above-below'].cleared, levelNumber);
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

	function answer(index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (index === current.answerIndex) {
			wrongIndex = null;
			pickedIndex = index;
			feedback = 'correct';
			playSfx('correct');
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
					clearLevel(progress, 'above-below', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			pickedIndex = null;
			wrongIndex = index;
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.above_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ab-prompt">…</p>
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
		class="card ab-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={feedback ?? ''}
	>
		{#if won}
			<div
				class="ab-stage tl-stage tl-done-stage"
				data-phase="done"
				data-board={rounds?.length ?? ABOVE_ROUNDS}
				data-answer=""
				data-ask=""
				data-items=""
				data-feedback=""
				data-misses={misses}
				data-stage={stage}
				data-reduced={reduced ? 'true' : 'false'}
			>
				<Confetti />
				<div class="win ab-win" data-win>
					<div class="ab-win-art" aria-hidden="true">
						<span class="ab-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="ab-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="ab-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_ABOVE_LEVEL}
						<p class="ab-win-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_ABOVE_LEVEL}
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
				<div class="ab-wrap">
					<p class="ab-prompt">{promptText}</p>
					<p
						class="ab-helper feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}
							{m.correctTap()}
						{:else if wrongActive}
							{m.tryAgain()}
						{:else}
							{m.above_ladder_hint()}
						{/if}
					</p>
					<div class="ab-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="ab-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>

					<div
						class="ab-stage tl-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-phase={phase}
						data-board={boardNumber}
						data-ask={current.ask}
						data-answer={current.answerIndex}
						data-items={current.items.join(',')}
						data-feedback={feedback ?? ''}
						data-filled={correct ? 'true' : 'false'}
						data-misses={misses}
						data-stage={stage}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#key roundIndex}
							<div class="tl-scene" aria-hidden="true">
								<span class="tl-sun"></span>
								<span class="tl-cloud tl-cloud-1"></span>
								<span class="tl-cloud tl-cloud-2"></span>
								<span class="tl-hill tl-hill-1"></span>
								<span class="tl-hill tl-hill-2"></span>
								<span class="tl-grass"></span>
								<span class="tl-butterfly tl-butterfly-1"></span>
								<span class="tl-butterfly tl-butterfly-2"></span>
							</div>
							<div class="tl-tree" aria-hidden="true">
								<span class="tl-trunk"></span>
								<span class="tl-canopy">
									{#each CANOPY as blob (blob)}<i class="tl-leaf-blob"></i>{/each}
									{#each TREE_APPLES as apple (apple)}<b class="tl-tree-apple"></b>{/each}
								</span>
							</div>
							<div class="tl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="tl-flower tl-flower-1" aria-hidden="true"></span>
							<span class="tl-flower tl-flower-2" aria-hidden="true"></span>
							<span class="tl-flower tl-flower-3" aria-hidden="true"></span>
							<div class="tl-ladder">
								<div class="tl-ladder-box">
									<div class="tl-frame" aria-hidden="true">
										<span class="tl-rail tl-rail-l"></span>
										<span class="tl-rail tl-rail-r"></span>
										{#each RUNGS as rung (rung)}
											<span class="tl-rung" style={`--rung:${rung}`}></span>
										{/each}
									</div>
									<div class="ab-stack tl-stack" role="group" aria-label={promptText}>
										{#each current.items as fruit, index (index)}
											{@const chosen = correct && index === current.answerIndex}
											{@const missed = wrongActive && index === wrongIndex}
											{@const hinted = hintOption === index}
											<button
												type="button"
												class="ab-opt tl-opt"
												class:good={chosen}
												class:wrong={missed}
												class:hint={hinted}
												data-index={index}
												data-fruit={fruit}
												data-picked={pickedIndex === index ? 'true' : 'false'}
												disabled={busy}
												aria-label={fruit}
												onclick={() => answer(index)}
											>
												<span class="ab-fruit-art">
													<FruitArt {fruit} happy={chosen} i={index} />
												</span>
												{#if chosen}
													<span
														class="ab-arrow"
														data-arrow={SPOT_ARROW[current.ask]}
														aria-hidden="true"
													>
														{SPOT_ARROW[current.ask]}
													</span>
													<span class="ab-label" data-ask={current.ask}>
														{spotWord(current.ask)}
													</span>
													{#if !reduced}
														<span class="ab-burst tl-burst" aria-hidden="true">
															{#each SPARKS as spark, sparkIndex (sparkIndex)}
																<i
																	class="ab-spark"
																	style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																></i>
															{/each}
														</span>
													{/if}
												{/if}
											</button>
										{/each}
									</div>
								</div>
							</div>
						{/key}
					</div>

					{#if hintsVisible}
						<div class="hint-box ab-hint">
							{#if stage === 1}
								{m.above_ladder_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="ab-prompt">…</p>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.ab-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ab-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.ab-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.ab-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.ab-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.ab-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.5rem auto 0.65rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.ab-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.ab-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.ab-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.ab-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.tl-stage.tl-done-stage {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.ab-win {
		padding: 0.6rem 0.7rem 1rem;
	}

	.ab-win-art {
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

	.ab-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ab-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ab-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ab-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.ab-win h2 {
		margin: 0 0 0.35rem;
		font-size: 2rem;
	}

	.ab-win-finish {
		margin: 0.25rem 0 0;
		font-weight: 700;
	}

	/* ── Orchard tree ladder stage ────────────────────────────────────────── */
	.ab-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2.5px solid #e6d3b4;
		user-select: none;
		transition: box-shadow 160ms ease;
	}

	.ab-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.ab-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	.tl-stage {
		background: linear-gradient(
			180deg,
			#a9dbfb 0%,
			#d8efff 20%,
			#cde9ff 34%,
			#bfe4fb 50%,
			#8fc46e 51%,
			#79b25a 100%
		);
		padding: 0.55rem 0.65rem 1rem;
	}

	.tl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-sun {
		position: absolute;
		top: 0.75rem;
		right: 27%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6bf, #ffd24a 58%, #f5a623);
		box-shadow:
			0 0 0 0.45rem rgba(255, 226, 130, 0.28),
			0 0 1.9rem rgba(255, 210, 74, 0.7);
		animation: ab-sun-pulse 3.6s ease-in-out infinite;
	}

	.tl-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff,
			0.2rem -0.45rem 0 -0.15rem #ffffff;
		animation: ab-cloud-drift 11s ease-in-out infinite alternate;
	}

	.tl-cloud-1 {
		top: 1.25rem;
		left: 22%;
	}

	.tl-cloud-2 {
		top: 2.55rem;
		left: 47%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.tl-hill-1 {
		top: 2.75rem;
		left: -8%;
		width: 62%;
		height: 3.9rem;
		background: linear-gradient(180deg, #b9e094, #a6d47f);
	}

	.tl-hill-2 {
		top: 2.35rem;
		right: -10%;
		width: 68%;
		height: 4.3rem;
		background: linear-gradient(180deg, #a4d57b, #93c96c);
	}

	.tl-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.2rem;
		bottom: 0;
		background:
			radial-gradient(circle at 14% 92%, rgba(255, 255, 255, 0.14) 0 0.22rem, transparent 0.24rem),
			radial-gradient(circle at 86% 88%, rgba(255, 255, 255, 0.12) 0 0.2rem, transparent 0.22rem),
			linear-gradient(#8fc46e, #79b25a 58%, #6ea250);
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.18);
	}

	.tl-tree {
		position: absolute;
		top: 0.75rem;
		right: 0.4rem;
		width: 8.6rem;
		height: 10.6rem;
		z-index: 1;
		pointer-events: none;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(50, 90, 40, 0.22));
	}

	.tl-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.4rem;
		height: 6.4rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.85rem 0.85rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 52, 20, 0.16) 0 2px, transparent 2px 9px),
			linear-gradient(90deg, #a86d34, #d29a58 45%, #a86d34);
		box-shadow: inset 0.2rem 0 0 rgba(255, 238, 210, 0.28);
	}

	.tl-trunk::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.15rem;
		width: 3.4rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(48, 90, 40, 0.28);
		filter: blur(1px);
	}

	.tl-canopy {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 5.3rem;
	}

	.tl-leaf-blob {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #86cb70, #60ab62 62%, #478a4b);
		box-shadow: inset -0.2rem -0.25rem 0 rgba(40, 90, 45, 0.2);
		transform-origin: 50% 80%;
		animation: ab-leaf-sway 3.4s ease-in-out infinite;
	}

	.tl-leaf-blob:nth-of-type(1) {
		left: 0.2rem;
		top: 1.1rem;
		width: 4.2rem;
		height: 3.8rem;
	}

	.tl-leaf-blob:nth-of-type(2) {
		right: 0.1rem;
		top: 0.9rem;
		width: 4.4rem;
		height: 4rem;
		animation-delay: -0.8s;
	}

	.tl-leaf-blob:nth-of-type(3) {
		left: 50%;
		top: 0.1rem;
		width: 4.8rem;
		height: 4.4rem;
		margin-left: -2.4rem;
		background: radial-gradient(circle at 35% 30%, #96d680, #6bb86b 62%, #4f9752);
		animation-delay: -1.6s;
	}

	.tl-tree-apple {
		position: absolute;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9d8d, #e4574f 58%, #b93a34);
		box-shadow:
			0 0.08rem 0.14rem rgba(60, 20, 10, 0.28),
			inset -0.08rem -0.1rem 0 rgba(120, 30, 25, 0.25);
	}

	.tl-canopy b:nth-of-type(1) {
		left: 1.7rem;
		top: 2.6rem;
	}

	.tl-canopy b:nth-of-type(2) {
		right: 2rem;
		top: 1.9rem;
	}

	.tl-canopy b:nth-of-type(3) {
		left: 4.1rem;
		top: 1.4rem;
	}

	.tl-bunny {
		position: absolute;
		top: 1.05rem;
		left: 1.2rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 3;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(40, 80, 30, 0.24));
	}

	.tl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tl-bunny.hop {
		animation: ab-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: ab-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.tl-butterfly-1 {
		top: 1.6rem;
		left: 34%;
	}

	.tl-butterfly-2 {
		top: 3rem;
		left: 55%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.tl-butterfly::before,
	.tl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.tl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.tl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.tl-flower {
		position: absolute;
		z-index: 4;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.tl-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.tl-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.tl-flower-3 {
		top: 5.25rem;
		right: 29%;
	}

	.tl-ladder {
		position: relative;
		z-index: 3;
		max-width: 27rem;
		margin: 6.5rem auto 0;
		padding-right: 5.9rem;
	}

	.tl-ladder-box {
		position: relative;
		padding: 0.6rem 0.55rem 0.6rem 0.7rem;
	}

	.tl-frame {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tl-rail {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.62rem;
		border-radius: 0.4rem;
		background:
			repeating-linear-gradient(180deg, rgba(90, 52, 20, 0.18) 0 2px, transparent 2px 11px),
			linear-gradient(90deg, #cf9552, #a86d34);
		box-shadow:
			0 0.2rem 0.35rem rgba(80, 45, 15, 0.22),
			inset 0.12rem 0 0 rgba(255, 238, 210, 0.35);
	}

	.tl-rail-l {
		left: 0;
	}

	.tl-rail-r {
		right: 0;
	}

	.tl-rung {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: calc(14% + var(--rung) * 24%);
		height: 0.34rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 rgba(120, 76, 32, 0.3);
	}

	.ab-stack {
		display: flex;
		flex-direction: column;
	}

	.tl-stack {
		position: relative;
		z-index: 2;
		gap: 0.7rem;
	}

	.ab-opt {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		overflow: visible;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ab-opt:disabled {
		cursor: default;
	}

	.tl-opt {
		display: grid;
		place-items: center;
		width: 100%;
		height: 4.7rem;
		padding: 0;
		border: 2px solid #a86d34;
		border-radius: 0.85rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 72, 28, 0.07) 0 2px, transparent 2px 13px),
			linear-gradient(180deg, #e8bd82, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.48),
			0 0.24rem 0 #8a5726,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.18);
	}

	.tl-opt::before {
		content: '';
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: 50%;
		height: 1.5rem;
		transform: translateY(-50%);
		border-radius: 0.4rem;
		background: repeating-linear-gradient(0deg, rgba(120, 72, 28, 0.11) 0 2px, transparent 2px 7px);
		pointer-events: none;
	}

	.tl-opt::after {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border-radius: 0.55rem;
		background:
			radial-gradient(circle at 0.3rem 0.3rem, #8a5726 0 0.09rem, transparent 0.1rem),
			radial-gradient(circle at calc(100% - 0.3rem) 0.3rem, #8a5726 0 0.09rem, transparent 0.1rem),
			radial-gradient(circle at 0.3rem calc(100% - 0.3rem), #8a5726 0 0.09rem, transparent 0.1rem),
			radial-gradient(
				circle at calc(100% - 0.3rem) calc(100% - 0.3rem),
				#8a5726 0 0.09rem,
				transparent 0.1rem
			);
		pointer-events: none;
	}

	.tl-opt .ab-fruit-art {
		position: relative;
		z-index: 1;
		display: block;
		width: 3.8rem;
		height: 3.8rem;
		pointer-events: none;
	}

	.tl-opt .ab-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ab-opt.good {
		z-index: 5;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ab-fruit-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ab-opt.wrong {
		z-index: 5;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ab-wobble 420ms ease-in-out 1;
	}

	.ab-opt.hint {
		z-index: 4;
		border-color: #c9861a;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.34),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		animation: ab-hint-pulse 1.15s ease-in-out infinite alternate;
	}

	.ab-arrow {
		position: absolute;
		top: -0.42rem;
		right: -0.42rem;
		z-index: 6;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.6rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0.04em;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: ab-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ab-label {
		position: absolute;
		top: 50%;
		z-index: 6;
		transform: translateY(-50%);
		padding: 0.14rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.22);
		pointer-events: none;
		animation: ab-label-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tl-opt .ab-label {
		left: calc(100% + 0.5rem);
	}

	.ab-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.ab-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ab-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ab-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ab-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ab-fruit-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes ab-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes ab-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes ab-label-pop {
		from {
			opacity: 0;
			transform: translateY(-50%) scale(0.65);
		}
		to {
			opacity: 1;
			transform: translateY(-50%) scale(1);
		}
	}

	@keyframes ab-spark-fly {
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

	@keyframes ab-bunny-hop {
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

	@keyframes ab-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes ab-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ab-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes ab-leaf-sway {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.8deg);
		}
	}

	@keyframes ab-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.24rem #f5a623,
				0 0 0 0.44rem rgba(245, 166, 35, 0.3),
				0 0 0.8rem rgba(245, 166, 35, 0.35);
		}
		to {
			box-shadow:
				0 0 0 0.26rem #f5a623,
				0 0 0 0.5rem rgba(245, 166, 35, 0.42),
				0 0 1.4rem rgba(245, 166, 35, 0.6);
		}
	}

	/* ── Mobile ───────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.ab-prompt {
			font-size: 1.48rem;
		}

		.ab-helper {
			font-size: 0.85rem;
			padding: 0.32rem 0.7rem;
		}

		.tl-stage {
			padding: 0.4rem 0.45rem 0.8rem;
		}

		.ab-label {
			font-size: 0.6rem;
			padding: 0.12rem 0.36rem;
		}

		.ab-arrow {
			min-width: 1.4rem;
			height: 1.4rem;
			font-size: 0.82rem;
		}

		.tl-ladder {
			max-width: none;
			margin-top: 5.35rem;
			padding-right: 5.9rem;
		}

		.tl-ladder-box {
			padding: 0.5rem 0.42rem 0.5rem 0.55rem;
		}

		.tl-stack {
			gap: 0.58rem;
		}

		.tl-opt {
			height: 4.35rem;
			border-radius: 0.72rem;
		}

		.tl-opt .ab-fruit-art {
			width: 3.25rem;
			height: 3.25rem;
		}

		.tl-bunny {
			top: 0.8rem;
			left: 0.6rem;
			width: 3.4rem;
			height: 3.4rem;
		}

		.tl-sun {
			top: 0.55rem;
			right: 27%;
			width: 2.4rem;
			height: 2.4rem;
		}

		.tl-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.tl-cloud-2 {
			top: 2.1rem;
			left: 43%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.tl-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.tl-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.tl-grass {
			top: 4.3rem;
		}

		.tl-hill-1 {
			top: 2.3rem;
			height: 3.1rem;
		}

		.tl-hill-2 {
			top: 2rem;
			height: 3.4rem;
		}

		.tl-tree {
			top: 0.55rem;
			right: 0.1rem;
			width: 6.8rem;
			height: 8.6rem;
		}

		.tl-trunk {
			width: 1.9rem;
			height: 5.1rem;
		}

		.tl-canopy {
			height: 4.3rem;
		}

		.tl-leaf-blob:nth-of-type(1) {
			left: 0.1rem;
			top: 0.9rem;
			width: 3.3rem;
			height: 3rem;
		}

		.tl-leaf-blob:nth-of-type(2) {
			right: 0.05rem;
			top: 0.75rem;
			width: 3.5rem;
			height: 3.2rem;
		}

		.tl-leaf-blob:nth-of-type(3) {
			top: 0.1rem;
			width: 3.8rem;
			height: 3.5rem;
			margin-left: -1.9rem;
		}

		.tl-tree-apple {
			width: 0.66rem;
			height: 0.66rem;
		}

		.tl-canopy b:nth-of-type(1) {
			left: 1.3rem;
			top: 2.05rem;
		}

		.tl-canopy b:nth-of-type(2) {
			right: 1.6rem;
			top: 1.5rem;
		}

		.tl-canopy b:nth-of-type(3) {
			left: 3.2rem;
			top: 1.15rem;
		}

		.tl-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.33rem 0 -0.11rem #ffffff;
		}

		.tl-flower-3 {
			top: 4.55rem;
			right: 33%;
		}

		.ab-win-art {
			width: 10rem;
		}

		.ab-win-cue {
			width: 4rem;
			height: 4rem;
		}

		.ab-win h2 {
			font-size: 1.65rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ab-card :where(*),
		.ab-card :where(*)::before,
		.ab-card :where(*)::after,
		.ab-pip,
		.ab-win-art,
		.ab-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.ab-burst {
			display: none !important;
		}

		.ab-opt:not(:disabled):hover,
		.ab-opt:not(:disabled):active {
			transform: none;
		}
	}
</style>
