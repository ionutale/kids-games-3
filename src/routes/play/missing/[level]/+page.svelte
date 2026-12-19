<script lang="ts">
	/**
	 * What is missing? — Storybook stall.
	 * A golden-morning storybook fruit stall turns the counting row into wooden
	 * crates: every crate shows its number and that many fruit, and the empty
	 * crate waits under a slatted flip lid marked "?". Tap the honey-gold
	 * wooden number coin that fits — the lid flips open, the crate greens and
	 * fills with answer-many fruit popping in one by one, the coin hops green,
	 * six sparks burst and the honey pip fills after the hold. A wrong coin
	 * wobbles coral and locks the coins for 900 ms (no fail screen, no
	 * placement); misses are counted and feed the hint stages.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen, type FruitId } from '#lib/count-fruit.js';
	import {
		MAX_MISSING_LEVEL,
		MISSING_ROUNDS,
		getMissingLevel,
		pickRounds,
		type MissingRound
	} from '#lib/missing.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DENSE_FRUIT = 9;
	const TWO_DIGITS = 10;
	/** One approved shared fruit sticker per level (mirrors the prototype ladder anchors). */
	const LEVEL_FRUITS: FruitId[] = [
		'apple',
		'pear',
		'orange',
		'banana',
		'grapes',
		'lemon',
		'peach',
		'cherry',
		'strawberry',
		'watermelon'
	];
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<MissingRound[] | null>(null);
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
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMissingLevel(levelNumber));
	const fruit = $derived<FruitId>(LEVEL_FRUITS[levelNumber - 1] ?? 'apple');
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const busy = $derived(feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintChoice = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const filled = $derived(feedback === 'correct' && rightValue !== null);
	const crates = $derived(
		current
			? current.slots.map((slot, index) => ({
					index,
					blank: slot === null,
					value: slot ?? (filled ? current.answer : null)
				}))
			: []
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/missing', { locale }));
	const nextHref = $derived(localizeHref(`/play/missing/${levelNumber + 1}`, { locale }));

	function countOf(n: number): number[] {
		return Array.from({ length: n }, (_, i) => i);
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
	function clearAdvanceTimer(): void {
		if (advanceTimer) {
			clearTimeout(advanceTimer);
			advanceTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearAdvanceTimer();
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
		pips = Array.from({ length: MISSING_ROUNDS }, () => false);
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MISSING_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		const cleared = loadProgress(localStorage)['missing'].cleared;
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

	function answer(value: number): void {
		if (won || rounds === null || current === null || busy) return;
		poke();
		const snapshot = rounds;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			playSfx('correct');
			clearAdvanceTimer();
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive || !snapshot) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				rightValue = null;
				if (roundIndex + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'missing', levelNumber);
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.miss_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ms-prompt">…</p>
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
				<div class="ms-wrap">
					<p class="ms-prompt">{m.miss_name()}</p>
					<p class="ms-help-line">{m.missing_stall_help()}</p>
					<div class="ms-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="ms-pip" class:full={done}></span>
						{/each}
					</div>

					<div class="ms-stage" data-feedback={feedback ?? ''} data-round={roundIndex + 1}>
						<span class="ms-sky" aria-hidden="true"></span>
						<span class="ms-sun" aria-hidden="true"></span>
						<span class="ms-cloud c1" aria-hidden="true"></span>
						<span class="ms-cloud c2" aria-hidden="true"></span>
						<span class="ms-hill back" aria-hidden="true"></span>
						<span class="ms-hill front" aria-hidden="true"></span>
						<span class="ms-ground" aria-hidden="true"></span>
						<span class="ms-awning" aria-hidden="true"></span>
						<span class="ms-sign" aria-hidden="true"><i></i></span>
						<span class="ms-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="ms-post left" aria-hidden="true"></span>
						<span class="ms-post right" aria-hidden="true"></span>
						<span class="ms-lantern l1" aria-hidden="true"><i></i></span>
						<span class="ms-lantern l2" aria-hidden="true"><i></i></span>
						<div class="ms-stall">
							<div class="ms-row" role="group" aria-label={m.miss_prompt()}>
								{#each crates as crate (crate.index)}
									<div
										class="ms-crate"
										class:blank-slot={crate.blank}
										class:good={crate.blank && filled}
										class:look={crate.blank && look}
										class:dense={crate.value !== null && crate.value >= DENSE_FRUIT}
										data-slot={crate.index + 1}
										data-kind={crate.blank ? 'blank' : 'filled'}
									>
										{#if crate.value !== null}
											<span class="ms-num" class:two={crate.value >= TWO_DIGITS}>
												{crate.value}
											</span>
											<span class="ms-fruits" aria-hidden="true">
												{#each countOf(crate.value) as k (k)}
													<span
														class="ms-mini"
														class:fill={crate.blank}
														style={`--d:${crate.blank ? k * 45 : 0}ms`}
													>
														<FruitArt {fruit} i={crate.index + k} />
													</span>
												{/each}
											</span>
											{#if crate.blank}
												<span class="ms-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="ms-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											<span class="ms-q" aria-hidden="true">?</span>
										{/if}
										{#if crate.blank}
											<span class="ms-lid" aria-hidden="true"><i></i></span>
										{/if}
									</div>
								{/each}
							</div>
							<div class="ms-coins" role="group" aria-label={m.miss_prompt()}>
								{#each current.options as option (option)}
									<button
										class="ms-coin"
										class:good={feedback === 'correct' && rightValue === option}
										class:wrong={feedback === 'wrong' && wrongValue === option}
										class:hint={hintChoice === option}
										class:two={option >= TWO_DIGITS}
										data-value={option}
										type="button"
										disabled={busy}
										aria-label={String(option)}
										onclick={() => answer(option)}
									>
										<span class="ms-coin-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>

					<p
						class="feedback ms-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box ms-hint">
							{#if stage === 1}
								{m.missing_stall_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="ms-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="ms-win-art" aria-hidden="true">
					<span class="ms-win-cue"><FruitArt fruit="apple" /></span>
					<span class="ms-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="ms-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_MISSING_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_MISSING_LEVEL}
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
	.ms-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.ms-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.ms-help-line {
		margin: 0 auto 0.35rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.ms-pips {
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

	.ms-pip {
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

	.ms-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.ms-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ── Golden storybook stall stage ─────────────────────────────────────── */
	.ms-stage {
		position: relative;
		min-height: 27rem;
		padding: 0.7rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #d9c8a8;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f6dfb2;
	}

	.ms-sky {
		position: absolute;
		inset: 0 0 44% 0;
		background: linear-gradient(180deg, #9fd6e6 0%, #ffe4b4 78%, #fff0d2 100%);
		z-index: 0;
		pointer-events: none;
	}

	.ms-sun {
		position: absolute;
		right: 2rem;
		top: 3.9rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff9d6 0 34%, #ffce5a 62%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 214, 110, 0.36),
			0 0 0 1rem rgba(255, 214, 110, 0.15);
		z-index: 1;
		pointer-events: none;
	}

	.ms-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #fffdf8;
		box-shadow:
			0.95rem 0.12rem 0 -0.08rem #fffdf8,
			-0.8rem 0.16rem 0 -0.16rem #fffdf8;
		opacity: 0.92;
		animation: ms-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.ms-cloud.c1 {
		left: 1.2rem;
		top: 5.1rem;
	}

	.ms-cloud.c2 {
		right: 5.6rem;
		top: 4.5rem;
		width: 2.4rem;
		height: 0.95rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.ms-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		z-index: 0;
		pointer-events: none;
	}

	.ms-hill.back {
		top: 29%;
		height: 25%;
		background: linear-gradient(180deg, #b5d596, #95c281);
	}

	.ms-hill.front {
		top: 36%;
		height: 22%;
		background: linear-gradient(180deg, #98c786, #79b373);
	}

	.ms-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		z-index: 0;
		background:
			radial-gradient(circle at 14% 34%, rgba(255, 246, 226, 0.5) 0 0.2rem, transparent 0.22rem),
			radial-gradient(circle at 84% 66%, rgba(170, 100, 50, 0.2) 0 0.18rem, transparent 0.2rem),
			linear-gradient(180deg, #f6d4a4, #e3a866);
		pointer-events: none;
	}

	.ms-awning {
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 2.35rem;
		z-index: 2;
		background: repeating-linear-gradient(90deg, #2f9184 0 2.3rem, #fff5e0 2.3rem 4.6rem);
		box-shadow: 0 0.24rem 0.4rem rgba(80, 55, 25, 0.2);
		pointer-events: none;
	}

	.ms-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 1.15rem;
		background:
			radial-gradient(circle at 25% 0, #2f9184 0 1.1rem, transparent 1.13rem) 0 0 / 4.6rem 1.15rem
				repeat-x,
			radial-gradient(circle at 75% 0, #fff5e0 0 1.1rem, transparent 1.13rem) 0 0 / 4.6rem 1.15rem
				repeat-x;
	}

	.ms-sign {
		position: absolute;
		z-index: 4;
		top: 0.42rem;
		left: 50%;
		transform: translateX(-50%);
		width: 4.3rem;
		height: 1.52rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fff3d8, #f4d7a4);
		border: 2.5px solid #8a5a30;
		box-shadow:
			0 0.16rem 0 #8a5a30,
			0 0.3rem 0.5rem rgba(60, 35, 10, 0.28);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		box-sizing: border-box;
		pointer-events: none;
	}

	.ms-sign i {
		position: relative;
		display: block;
		width: 0.82rem;
		height: 0.76rem;
		border-radius: 50% 50% 48% 48%;
		background: radial-gradient(circle at 35% 30%, #ff9a80, #dc4a40 72%);
		box-shadow: inset -0.1rem -0.12rem 0 rgba(120, 30, 25, 0.28);
	}

	.ms-sign i::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 0.46rem;
		height: 0.26rem;
		border-radius: 0.3rem 0 0.3rem 0;
		background: #5fa05a;
		transform: translateX(-10%) rotate(-24deg);
	}

	.ms-sign::after {
		content: '★ ★';
		color: #c98a2e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		line-height: 1;
	}

	.ms-bunting {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 3.72rem;
		display: flex;
		justify-content: space-between;
		z-index: 3;
		pointer-events: none;
	}

	.ms-bunting::before {
		content: '';
		position: absolute;
		left: -4%;
		right: -4%;
		top: -0.1rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(110, 72, 36, 0.55);
	}

	.ms-bunting i {
		display: block;
		width: 1rem;
		height: 1.02rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.ms-bunting i:nth-child(3n + 2) {
		background: #e0694f;
	}

	.ms-bunting i:nth-child(3n) {
		background: #5aa9c9;
	}

	.ms-bunting i:nth-child(4n) {
		background: #8f7bd0;
	}

	.ms-post {
		position: absolute;
		top: 3.3rem;
		bottom: 33%;
		width: 0.55rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #a06a3c, #7c4f2a);
		box-shadow: 0.1rem 0 0.2rem rgba(70, 45, 20, 0.2);
		z-index: 2;
		pointer-events: none;
	}

	.ms-post.left {
		left: 4%;
	}

	.ms-post.right {
		right: 4%;
	}

	.ms-lantern {
		position: absolute;
		top: 3.42rem;
		width: 1.25rem;
		height: 1.55rem;
		z-index: 3;
		transform-origin: 50% 0;
		animation: ms-lantern-sway 3.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.ms-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.44rem;
		margin-left: -1px;
		background: #7c4f2a;
	}

	.ms-lantern i {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		bottom: 0;
		border-radius: 0.38rem 0.38rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #ffe7a8, #ffc56a 60%, #f29a4a);
		border: 2px solid #8a5a30;
		box-shadow:
			0 0 0.7rem 0.22rem rgba(255, 205, 110, 0.6),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
	}

	.ms-lantern i::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 0.6rem;
		height: 0.24rem;
		margin-left: -0.3rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #8a5a30;
	}

	.ms-lantern i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.34rem;
		width: 0.34rem;
		height: 0.32rem;
		margin-left: -0.17rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #e0694f;
	}

	.ms-lantern.l1 {
		left: 7%;
		animation-delay: -1.2s;
	}

	.ms-lantern.l2 {
		right: 7%;
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.ms-stall {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2rem;
		margin-top: 4.7rem;
		padding-bottom: 0.25rem;
	}

	.ms-row {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: stretch;
		gap: 0.8rem;
		max-width: 100%;
		padding: 1rem 0.9rem 0.62rem;
		border-radius: 1.1rem;
		border: 3px solid #96602f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(110, 66, 26, 0.16) 0 0.14rem,
				transparent 0.14rem 2.1rem
			),
			linear-gradient(180deg, #dda45f, #c48846);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 204, 0.5),
			0 0.3rem 0 rgba(92, 56, 20, 0.26),
			0 0.6rem 0.9rem rgba(92, 56, 20, 0.18);
		box-sizing: border-box;
	}

	.ms-crate {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 7.1rem;
		min-height: 9.2rem;
		padding: 0.5rem 0.3rem 0.4rem;
		border-radius: 0.9rem;
		box-sizing: border-box;
	}

	.ms-crate:not(.blank-slot)::before {
		content: '';
		position: absolute;
		left: 10%;
		right: 10%;
		top: -0.36rem;
		height: 0.52rem;
		border-radius: 0.32rem 0.32rem 0 0;
		background: linear-gradient(180deg, #d59a5a, #bd7f42);
		border: 2px solid #9c642f;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.ms-crate.dense .ms-fruits {
		gap: 0.05rem;
	}

	.ms-crate.dense .ms-mini,
	.ms-crate.dense .ms-mini.fill {
		width: 1.02rem;
		height: 1.02rem;
	}

	.ms-crate.blank-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #c89355;
		background: rgba(255, 249, 236, 0.55);
		box-shadow: inset 0 0 0 0.22rem rgba(255, 249, 236, 0.6);
	}

	.ms-crate.blank-slot.good {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(111, 191, 115, 0.14) 0 0.12rem,
				transparent 0.12rem 1.55rem
			),
			linear-gradient(180deg, #f6fdf3 0%, #e3f4de 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3),
			0 0.22rem 0 #4f9f4a;
	}

	.ms-crate.blank-slot.look:not(.good) {
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 249, 236, 0.6),
			0 0 0 0.24rem rgba(245, 166, 35, 0.34);
		animation: ms-look-pulse 1.2s ease-in-out infinite;
	}

	.ms-num {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		border: 2.5px solid #c58a4a;
		background: #fffaf0;
		color: #573620;
		box-shadow: 0 0.14rem 0 #a96f36;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.ms-num.two {
		font-size: 1.48rem;
		letter-spacing: -0.02em;
	}

	.ms-crate.blank-slot.good .ms-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
		animation: ms-good-hop 420ms ease;
	}

	.ms-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-start;
		gap: 0.07rem;
		width: 100%;
		margin-top: 0.32rem;
		padding: 0 0.1rem;
		box-sizing: border-box;
	}

	.ms-mini {
		display: grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
	}

	.ms-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.ms-mini.fill {
		width: 1.3rem;
		height: 1.3rem;
		animation: ms-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.ms-q {
		display: grid;
		place-items: center;
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 50%;
		border: 2.5px dashed #c89355;
		color: #b3813f;
		background: rgba(255, 252, 244, 0.75);
		font-size: 2.2rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.ms-lid {
		position: absolute;
		z-index: 4;
		left: -2%;
		top: -0.66rem;
		width: 104%;
		height: 1.05rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #d39a5c 0 1.15rem, #bf8348 1.15rem 2.2rem);
		border: 2.5px solid #96602f;
		box-shadow:
			0 0.18rem 0.3rem rgba(80, 50, 20, 0.28),
			inset 0 0.1rem 0 rgba(255, 238, 210, 0.5);
		box-sizing: border-box;
		transform-origin: 12% 70%;
		transform: rotate(-2deg);
		transition:
			transform 220ms ease,
			opacity 220ms ease;
		pointer-events: none;
	}

	.ms-lid i {
		position: absolute;
		left: 50%;
		top: 0.14rem;
		width: 0.62rem;
		height: 0.34rem;
		margin-left: -0.31rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #ffe7a8, #d9a04a);
		border: 1.5px solid #8a5a30;
		box-sizing: border-box;
	}

	.ms-crate.blank-slot.good .ms-lid {
		transform: translate(-16%, -0.85rem) rotate(-28deg) scaleY(0.76);
		opacity: 0.96;
		animation: ms-lid-open 480ms cubic-bezier(0.3, 0.8, 0.4, 1) both;
	}

	.ms-burst {
		position: absolute;
		left: 50%;
		top: 56%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ms-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: ms-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.ms-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.ms-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.ms-coins {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.25rem;
	}

	.ms-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #c58a4a;
		background: radial-gradient(circle at 35% 30%, #fff0c4 0 30%, #ffd27a 58%, #e5a449 100%);
		color: #5a3b1f;
		font: inherit;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.85),
			0 0.28rem 0 #a96a2c,
			0 0.46rem 0.6rem rgba(70, 45, 20, 0.25);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.ms-coin::before {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(150, 96, 40, 0.7);
		pointer-events: none;
	}

	.ms-coin.two {
		font-size: 1.68rem;
		letter-spacing: -0.02em;
	}

	.ms-coin:disabled {
		cursor: default;
	}

	.ms-coin:disabled:not(.good):not(.wrong) {
		opacity: 0.55;
	}

	.ms-coin:not(:disabled):hover {
		transform: translateY(-0.18rem) rotate(-3deg);
	}

	.ms-coin:not(:disabled):active {
		transform: translateY(0.05rem) scale(0.97);
	}

	.ms-coin:focus-visible {
		outline: 3px solid #3d7ea6;
		outline-offset: 3px;
	}

	.ms-coin.hint {
		border-color: #f5a623;
		background: radial-gradient(circle at 35% 30%, #fff8e6 0 30%, #ffe8a8 58%, #f5b64a 100%);
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.28rem rgba(245, 166, 35, 0.38),
			0 0.28rem 0 #b97b3c;
		animation: ms-hint-pulse 0.95s ease-in-out infinite;
	}

	.ms-coin.hint::before {
		border-color: #c98a2e;
	}

	.ms-coin.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.28rem 0 #4f9f4a;
		animation: ms-good-hop 440ms ease;
	}

	.ms-coin.good::before {
		border-color: #6fbf73;
	}

	.ms-coin.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.28rem 0 #c0453e;
		animation: ms-shake 420ms ease;
	}

	.ms-coin.wrong::before {
		border-color: #e4574f;
	}

	.ms-coin-num {
		position: relative;
		z-index: 1;
	}

	.ms-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.ms-hint {
		margin-top: 0.85rem;
	}

	.ms-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: #fff7e6;
		border: 2px dashed #e6c896;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.ms-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.ms-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ms-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ms-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@keyframes ms-spark {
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

	@keyframes ms-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ms-lantern-sway {
		from {
			transform: rotate(-3.5deg);
		}
		to {
			transform: rotate(3.5deg);
		}
	}

	@keyframes ms-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes ms-shake {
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

	@keyframes ms-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes ms-lid-open {
		0% {
			transform: rotate(-2deg);
		}
		55% {
			transform: translate(-10%, -1.05rem) rotate(-38deg) scaleY(0.74);
		}
		100% {
			transform: translate(-16%, -0.85rem) rotate(-28deg) scaleY(0.76);
		}
	}

	@keyframes ms-look-pulse {
		0%,
		100% {
			filter: drop-shadow(0 0 0.12rem rgba(245, 166, 35, 0.35));
		}
		50% {
			filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
		}
	}

	@keyframes ms-hint-pulse {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.ms-prompt {
			font-size: 1.6rem;
		}
		.ms-help-line {
			font-size: 0.86rem;
		}
		.ms-stage {
			min-height: 21.4rem;
			padding: 0.62rem 0.3rem 0.55rem;
		}
		.ms-awning {
			height: 1.75rem;
			background: repeating-linear-gradient(90deg, #2f9184 0 1.5rem, #fff5e0 1.5rem 3rem);
		}
		.ms-awning::after {
			height: 0.8rem;
			background:
				radial-gradient(circle at 25% 0, #2f9184 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x,
				radial-gradient(circle at 75% 0, #fff5e0 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x;
		}
		.ms-sign {
			top: 0.34rem;
			width: 3.1rem;
			height: 1.08rem;
			border-width: 2px;
			gap: 0.18rem;
		}
		.ms-sign i {
			width: 0.6rem;
			height: 0.56rem;
		}
		.ms-sign::after {
			font-size: 0.54rem;
		}
		.ms-bunting {
			left: 9%;
			right: 9%;
			top: 2.72rem;
		}
		.ms-bunting i {
			width: 0.68rem;
			height: 0.68rem;
		}
		.ms-post {
			top: 2.5rem;
			width: 0.4rem;
		}
		.ms-sun {
			right: 0.9rem;
			top: 2.75rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.ms-cloud.c1 {
			left: 0.7rem;
			top: 3.75rem;
			width: 2.1rem;
			height: 0.8rem;
		}
		.ms-cloud.c2 {
			right: 3.3rem;
			top: 3.2rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.ms-lantern {
			top: 2.55rem;
			width: 0.86rem;
			height: 1.08rem;
		}
		.ms-lantern::before {
			height: 0.3rem;
		}
		.ms-lantern i {
			top: 0.28rem;
			border-width: 1.5px;
		}
		.ms-lantern.l1 {
			left: 6%;
		}
		.ms-lantern.l2 {
			right: 6%;
		}
		.ms-stall {
			margin-top: 3.95rem;
			gap: 1.5rem;
			padding-bottom: 0.2rem;
		}
		.ms-row {
			gap: 0.26rem;
			padding: 0.72rem 0.3rem 0.42rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.ms-crate {
			width: 4.05rem;
			min-height: 6.7rem;
			padding: 0.32rem 0.1rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.ms-num {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1.3rem;
			border-width: 2px;
		}
		.ms-num.two {
			font-size: 1.06rem;
		}
		.ms-fruits {
			gap: 0.05rem;
			margin-top: 0.18rem;
			padding: 0;
		}
		.ms-mini {
			width: 0.72rem;
			height: 0.72rem;
		}
		.ms-mini.fill {
			width: 0.78rem;
			height: 0.78rem;
		}
		.ms-crate.dense .ms-fruits {
			gap: 0.03rem;
		}
		.ms-crate.dense .ms-mini,
		.ms-crate.dense .ms-mini.fill {
			width: 0.64rem;
			height: 0.64rem;
		}
		.ms-q {
			width: 2.3rem;
			height: 2.3rem;
			font-size: 1.5rem;
			border-width: 2px;
		}
		.ms-lid {
			top: -0.5rem;
			height: 0.78rem;
			border-width: 2px;
		}
		.ms-lid i {
			top: 0.1rem;
			width: 0.44rem;
			height: 0.24rem;
			margin-left: -0.22rem;
		}
		.ms-coins {
			gap: 0.72rem;
		}
		.ms-coin {
			width: 3.5rem;
			height: 3.5rem;
			font-size: 1.62rem;
			border-width: 2.5px;
		}
		.ms-coin::before {
			inset: 0.22rem;
		}
		.ms-coin.two {
			font-size: 1.34rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ms-pip,
		.ms-crate,
		.ms-coin,
		.ms-lid {
			transition: none;
		}
		.ms-spark,
		.ms-cloud,
		.ms-lantern,
		.ms-mini.fill,
		.ms-crate.blank-slot.good .ms-num,
		.ms-crate.blank-slot.good .ms-lid,
		.ms-crate.blank-slot.look:not(.good),
		.ms-coin.good,
		.ms-coin.wrong,
		.ms-coin.hint {
			animation: none;
		}
		.ms-burst {
			display: none;
		}
	}
</style>
