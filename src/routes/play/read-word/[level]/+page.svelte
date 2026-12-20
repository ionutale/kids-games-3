<script lang="ts">
	/**
	 * Read the word — Sunny morning storybook.
	 * A bright sunlit reading nook turns reading into a storybook moment: the
	 * shared bunny reads beside an open storybook on a wooden stand. The left
	 * page shows the target word in large friendly serif type with a bobbing
	 * star pointer; the right page holds a dashed honey picture frame. Picture
	 * cards sit in a tray below. Tapping the matching card pops its picture
	 * into the right-page frame with a green ring and ✓, glows the word and
	 * underline green, flies six sparks, hops the bunny and holds for 1040 ms
	 * while the honey pip waits, then fills and advances. A wrong card wobbles
	 * coral for a 900 ms lock (no fail state, misses counted).
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId, ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import { WORDS, type WordLocale } from '#lib/letters.js';
	import {
		MAX_READ_LEVEL,
		READ_ROUNDS,
		getReadLevel,
		makeRounds,
		type ReadKind,
		type ReadRound
	} from '#lib/read-word.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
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
	const BOOKS = [
		{ h: '3.3rem', c: '#e4574f', t: '-2deg' },
		{ h: '2.7rem', c: '#5aa9e6', t: '1deg' },
		{ h: '3.6rem', c: '#f5a623', t: '-1deg' },
		{ h: '2.9rem', c: '#6aa84f', t: '2deg' },
		{ h: '3.4rem', c: '#9b7ed9', t: '-2deg' },
		{ h: '2.6rem', c: '#f4a3a3', t: '1deg' },
		{ h: '3.1rem', c: '#3f8f8a', t: '-1deg' },
		{ h: '2.8rem', c: '#ef8c3b', t: '2deg' }
	];

	let rounds = $state<ReadRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<string | null>(null);
	let rightValue = $state<string | null>(null);
	let placed = $state(false);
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
	const config = $derived(getReadLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct' && rightValue !== null);
	const wrongActive = $derived(feedback === 'wrong' && wrongValue !== null);
	const busy = $derived(feedback !== null);
	const look = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const hintsVisible = $derived(stage >= 1 && feedback !== 'wrong' && !won && current !== null);
	const hintAnswer = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/read-word', { locale }));
	const nextHref = $derived(localizeHref(`/play/read-word/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function titleWord(text: string): string {
		return text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;
	}

	function wordFor(kind: ReadKind, key: string): string {
		if (kind === 'fruit') return WORDS[locale as WordLocale][key as FruitId] ?? key;
		if (kind === 'shape') return titleWord(words(`shape_${key}`));
		return titleWord(words(`emotion_${key}`));
	}

	const targetWord = $derived(current ? wordFor(current.kind, current.answer) : '');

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
		wrongValue = null;
		rightValue = null;
		placed = false;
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
		rounds = makeRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: READ_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: READ_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['read-word'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(value: string): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			feedback = 'correct';
			placed = true;
			playSfx('correct');
			const lastRound = roundAt + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'read-word', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			wrongValue = value;
			feedback = 'wrong';
			placed = false;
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

{#snippet picture(kind: ReadKind, option: string, i: number, happy: boolean)}
	{#if kind === 'fruit'}
		<FruitArt fruit={option as FruitId} {happy} {i} />
	{:else if kind === 'shape'}
		<ShapeArt shape={option as ShapeId} color={'red' as ColorId} {happy} {i} />
	{:else}
		<BunnyFace emotion={option as EmotionId} {i} />
	{/if}
{/snippet}

{#snippet sparks()}
	<span class="rw-burst sm-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="rw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.read_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="rw-prompt">…</p>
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
		<div class="rw-wrap">
			{#if !won}
				<div class="game-top">
					<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
					<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
				</div>
			{/if}
			{#if current && rounds}
				{#if !won}
					<p class="rw-prompt">{m.read_name()}</p>
					<p class="rw-help-line">{m.read_storybook_hint()}</p>
					<div class="rw-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="rw-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}

				{#if won && !reduced}
					<Confetti />
				{/if}

				<div
					class="rw-stage sm-stage"
					class:good={correct}
					class:look
					data-phase={won ? 'done' : 'answer'}
					data-board={roundIndex + 1}
					data-kind={current.kind}
					data-answer={current.answer}
					data-answer-word={targetWord}
					data-feedback={feedback ?? ''}
					data-page-filled={placed ? 'true' : 'false'}
					data-level={levelNumber}
				>
					{#if won}
						<div class="win rw-win">
							<div class="rw-win-art" aria-hidden="true">
								<span class="rw-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="rw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="rw-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_READ_LEVEL}
								<p>{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_READ_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						<div class="sm-scene" aria-hidden="true">
							<span class="sm-sunbeam"></span>
							<span class="sm-window">
								<span class="sm-rays"></span>
								<span class="sm-sun"></span>
								<span class="sm-cloud c1"></span>
								<span class="sm-cloud c2"></span>
							</span>
							<span class="sm-shelf">
								{#each BOOKS as book, i (i)}
									<i
										class="sm-shelf-book"
										style={`--bh:${book.h}; --bc:${book.c}; --tilt:${book.t};`}
									></i>
								{/each}
								<span class="sm-shelf-board"></span>
							</span>
							<span class="sm-plant">
								<i class="sm-leaf l1"></i><i class="sm-leaf l2"></i><i class="sm-leaf l3"></i>
								<i class="sm-pot"></i>
							</span>
							<span class="sm-rug"></span>
						</div>
						<div class="sm-nook">
							<div class="sm-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sm-bow"><i></i><i></i></span>
								<span class="sm-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
								<span class="sm-bunny-book"></span>
							</div>
							<div class="sm-book-stand">
								<div class="sm-book" class:good={correct}>
									<span class="sm-page left">
										<span class="sm-word-wrap">
											<span
												class="sm-word"
												class:glow={correct}
												class:long={targetWord.length >= 9 && targetWord.length < 12}
												class:xlong={targetWord.length >= 12}
												data-word
											>
												{targetWord}
											</span>
											<span class="sm-underline" class:glow={correct}></span>
										</span>
										<span class="sm-pointer" aria-hidden="true">★</span>
									</span>
									<span class="sm-spine" aria-hidden="true"></span>
									<span class="sm-page right">
										{#if placed}
											<span class="sm-frame filled good" data-page-picture>
												<span class="sm-frame-art">
													{@render picture(current.kind, current.answer, roundIndex, true)}
												</span>
												<span class="sm-frame-check" aria-hidden="true">✓</span>
											</span>
										{:else}
											<span class="sm-frame empty" class:look aria-hidden="true">
												<i class="sm-frame-ghost">?</i>
											</span>
										{/if}
									</span>
								</div>
								<span class="sm-stand-wood" aria-hidden="true"></span>
								{#if correct && !reduced}
									{@render sparks()}
								{/if}
							</div>
						</div>
						<p class="rw-tap">{m.read_tap()}</p>
						<div class="sm-cards" role="group" aria-label={targetWord}>
							{#each current.options as option, index (option)}
								<button
									type="button"
									class="rw-tile sm-card rw-opt"
									class:good={correct && rightValue === option}
									class:wrong={feedback === 'wrong' && wrongValue === option}
									class:hint={hintAnswer === option}
									data-option={option}
									disabled={won || feedback !== null}
									aria-label={wordFor(current.kind, option)}
									onclick={() => answer(option)}
								>
									<span class="sm-card-art">
										{@render picture(current.kind, option, index, correct && rightValue === option)}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback rw-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box rw-hint">
							{#if stage === 1}
								{m.read_storybook_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			{:else}
				<p class="rw-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.rw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.rw-prompt {
		margin: 0.35rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.rw-help-line {
		margin: 0.4rem auto 0.1rem;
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

	.rw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.5rem auto 0.55rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.rw-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.rw-pip.full {
		background-color: #ffd66e;
	}

	.rw-feedback {
		margin: 0.55rem 0 0.1rem;
		min-height: 2rem;
		font-size: 1.35rem;
	}

	.rw-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.rw-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
		box-shadow: none;
	}

	.rw-win {
		position: relative;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.rw-win-art {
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

	.rw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.rw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.rw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.rw-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Shared stage, options, sparks ─────────────────────────────────────── */
	.rw-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.rw-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.rw-opt:disabled {
		cursor: default;
	}

	.rw-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.rw-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: rw-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rw-tile {
		display: grid;
		place-items: center;
		padding: 0.42rem;
		background: #fffdf7;
		-webkit-tap-highlight-color: transparent;
	}

	.sm-card-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sm-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	/* ── Sunny morning storybook ───────────────────────────────────────────── */
	.sm-stage {
		min-height: 31.5rem;
		padding: 1.1rem 0.9rem 0.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(180deg, #fff6df 0%, #ffeccd 44%, #f9e2c4 100%);
	}

	.sm-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.sm-sunbeam {
		position: absolute;
		left: 3%;
		top: 6%;
		width: 44%;
		height: 74%;
		transform: rotate(22deg);
		transform-origin: top left;
		background: linear-gradient(180deg, rgba(255, 236, 170, 0.58), rgba(255, 236, 170, 0));
		clip-path: polygon(0 0, 34% 0, 100% 100%, 44% 100%);
		filter: blur(3px);
		animation: sm-beam-breathe 5.2s ease-in-out infinite;
	}

	.sm-window {
		position: absolute;
		left: 0.9rem;
		top: 0.85rem;
		width: 8.4rem;
		height: 6.5rem;
		border-radius: 0.95rem;
		border: 4px solid #c98f58;
		background: linear-gradient(180deg, #7cc4ff 0%, #b9e4ff 58%, #e7f7d8 100%);
		box-shadow:
			inset 0 0 0 3px #fff7ec,
			0 0.25rem 0 #a86e3c;
		overflow: hidden;
	}

	.sm-window::before,
	.sm-window::after {
		content: '';
		position: absolute;
		background: #fff7ec;
		opacity: 0.92;
		z-index: 2;
	}

	.sm-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.28rem;
		transform: translateX(-50%);
	}

	.sm-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.28rem;
		transform: translateY(-50%);
	}

	.sm-rays {
		position: absolute;
		right: -0.78rem;
		top: -0.78rem;
		width: 4.3rem;
		height: 4.3rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 110, 0.92) 0 8deg,
			transparent 8deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 32%, #000 34%);
		mask: radial-gradient(circle, transparent 0 32%, #000 34%);
		animation: sm-rays-spin 20s linear infinite;
		z-index: 0;
	}

	.sm-sun {
		position: absolute;
		top: 0.62rem;
		right: 0.95rem;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fff3b0, #f9b02a 64%, #f08a1c 100%);
		box-shadow:
			0 0 0 0.26rem rgba(255, 225, 130, 0.5),
			0 0 0.9rem rgba(255, 196, 70, 0.85);
		animation: sm-sun-pulse 2.8s ease-in-out infinite;
		z-index: 1;
	}

	.sm-cloud {
		position: absolute;
		height: 0.82rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.96;
		animation: sm-cloud-drift 6.5s ease-in-out infinite alternate;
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
		left: 0.32rem;
		top: -0.38rem;
		width: 0.98rem;
		height: 0.98rem;
	}

	.sm-cloud::after {
		right: 0.32rem;
		top: -0.28rem;
		width: 0.8rem;
		height: 0.8rem;
	}

	.sm-cloud.c1 {
		left: 0.55rem;
		top: 2.55rem;
		width: 2.4rem;
	}

	.sm-cloud.c2 {
		right: 0.45rem;
		top: 4.45rem;
		width: 1.9rem;
		height: 0.68rem;
		animation-delay: -3.2s;
	}

	.sm-shelf {
		position: absolute;
		right: 0.85rem;
		top: 0.9rem;
		width: 7.4rem;
		height: 6.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.14rem;
		padding: 0 0.45rem 0.72rem;
		border-radius: 0.8rem 0.8rem 0.35rem 0.35rem;
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #a86e3c, #8a5628);
		box-shadow: 0 0.3rem 0 rgba(120, 75, 35, 0.35);
		overflow: hidden;
	}

	.sm-shelf-book {
		display: block;
		flex: none;
		width: 0.62rem;
		height: var(--bh, 3rem);
		background: var(--bc, #e4574f);
		border-radius: 0.16rem 0.16rem 0 0;
		border: 1.5px solid rgba(74, 44, 42, 0.35);
		box-shadow: inset -0.14rem 0 0 rgba(255, 255, 255, 0.22);
		transform: rotate(var(--tilt, 0deg));
		transform-origin: bottom center;
	}

	.sm-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.5rem;
		background: linear-gradient(#d59a5c, #bd8145);
		border-top: 2px solid #7a4a24;
	}

	.sm-plant {
		position: absolute;
		left: 1rem;
		bottom: 0.9rem;
		width: 3.2rem;
		height: 4.4rem;
	}

	.sm-leaf {
		position: absolute;
		display: block;
		width: 1.35rem;
		height: 2.5rem;
		border-radius: 999px 999px 999px 999px / 70% 70% 30% 30%;
		background: linear-gradient(160deg, #9bd07c, #5da85f);
		transform-origin: 50% 100%;
		animation: rw-leaf-sway 3.4s ease-in-out infinite;
	}

	.sm-leaf.l1 {
		left: 0.9rem;
		bottom: 1.2rem;
		transform: rotate(-26deg);
	}

	.sm-leaf.l2 {
		left: 1.05rem;
		bottom: 1.3rem;
		transform: rotate(4deg);
		animation-delay: -1.1s;
	}

	.sm-leaf.l3 {
		left: 1.15rem;
		bottom: 1.15rem;
		transform: rotate(32deg);
		animation-delay: -2.2s;
	}

	.sm-pot {
		position: absolute;
		left: 0.55rem;
		bottom: 0;
		display: block;
		width: 2.2rem;
		height: 1.75rem;
		border-radius: 0.25rem 0.25rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #e88d5c, #c96a3d);
		border: 2.5px solid #9b4a28;
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.25);
	}

	.sm-rug {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 88%;
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#e9a94f 0 8%,
			#f8d48f 8% 16%,
			#d98b3f 16% 24%,
			#f3c088 24% 32%,
			#e6a35c 32% 40%
		);
		opacity: 0.85;
	}

	.sm-nook {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		flex: 1;
		padding-top: 0.4rem;
	}

	.sm-bunny {
		position: relative;
		flex: none;
		width: 4.6rem;
		height: 5.7rem;
		margin-bottom: 0.2rem;
	}

	.sm-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 4.6rem;
		height: 4.6rem;
	}

	.sm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-bow {
		position: absolute;
		left: 50%;
		top: 3.42rem;
		width: 1.55rem;
		height: 0.8rem;
		transform: translateX(-50%);
		z-index: 2;
	}

	.sm-bow i {
		position: absolute;
		top: 0.05rem;
		width: 0.72rem;
		height: 0.72rem;
		background: #e4574f;
		border: 1.5px solid #b93a34;
		border-radius: 0.45rem 0.2rem 0.45rem 0.2rem;
	}

	.sm-bow i:first-child {
		left: 0;
		transform: rotate(-18deg);
	}

	.sm-bow i:last-child {
		right: 0;
		transform: rotate(18deg) scaleX(-1);
	}

	.sm-bow::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f5a623;
		border: 1.5px solid #c4841a;
	}

	.sm-bunny-book {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.9rem;
		height: 1.65rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(90deg, #fffdf4 0 47%, #c9a26a 47% 53%, #fffdf4 53% 100%);
		border: 2px solid #8f5a2c;
		box-shadow: 0 0.15rem 0 rgba(90, 55, 20, 0.25);
	}

	.sm-bunny.hop {
		animation: rw-hop 560ms ease;
	}

	.sm-bunny.oops {
		animation: rw-oops 460ms ease-in-out;
	}

	.sm-book-stand {
		position: relative;
		width: min(100%, 27rem);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.sm-book-stand > .sm-book {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 0.38rem minmax(0, 1fr);
		width: 100%;
		height: 9.8rem;
		padding: 0.42rem;
		border-radius: 0.8rem;
		border: 3px solid #8f5a2c;
		background: linear-gradient(180deg, #c98d4b, #a86e3c);
		box-shadow:
			0 0.42rem 0 #7a4a24,
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.24);
	}

	.sm-book.good {
		box-shadow:
			0 0.42rem 0 #7a4a24,
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.24),
			0 0 0 3px rgba(95, 174, 98, 0.26);
	}

	.sm-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem 0.35rem;
		background: #fffdf4;
		box-shadow: inset 0 0 0 1px #ecd9b8;
		min-width: 0;
	}

	.sm-page.left {
		border-radius: 0.5rem 0 0 0.5rem;
		background: linear-gradient(90deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sm-page.right {
		border-radius: 0 0.5rem 0.5rem 0;
		background: linear-gradient(270deg, #fffdf4 78%, #f4e8d0 100%);
	}

	.sm-spine {
		display: block;
		background: linear-gradient(90deg, #d9b888, #9b6a3a 50%, #d9b888);
	}

	.sm-word-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.26rem;
		max-width: 100%;
		min-width: 0;
	}

	.sm-word {
		display: block;
		max-width: 100%;
		font-family: Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif;
		font-size: clamp(1.55rem, 4vw, 2.4rem);
		font-weight: 700;
		line-height: 1.05;
		letter-spacing: 0.005em;
		color: #4a342e;
		text-align: center;
		white-space: nowrap;
		transition:
			color 120ms ease,
			text-shadow 120ms ease;
	}

	.sm-word.long {
		font-size: clamp(1.3rem, 3.2vw, 1.95rem);
	}

	.sm-word.xlong {
		font-size: clamp(1.1rem, 2.7vw, 1.7rem);
	}

	.sm-word.glow {
		color: #2d6b32;
		text-shadow: 0 0 0.65rem rgba(95, 174, 98, 0.6);
		animation: story-word-glow 700ms ease;
	}

	.sm-underline {
		display: block;
		width: 86%;
		max-width: 100%;
		height: 0.3rem;
		border-radius: 999px;
		background: #e2c69b;
		transition:
			background-color 120ms ease,
			box-shadow 120ms ease,
			width 120ms ease;
	}

	.sm-underline.glow {
		width: 100%;
		background: #5fae62;
		box-shadow: 0 0 0.7rem rgba(95, 174, 98, 0.8);
		animation: story-underline-glow 700ms ease;
	}

	.sm-pointer {
		position: absolute;
		right: 0.4rem;
		bottom: 0.3rem;
		font-size: 1.05rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.1rem 0 #c4841a;
		animation: story-pointer-bob 1.6s ease-in-out infinite;
	}

	.sm-frame {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.55rem;
	}

	.sm-frame.empty {
		border: 2.5px dashed #d9a441;
		background: #fff7e8;
	}

	.sm-frame.empty.look {
		border-color: #f5a623;
		background: #fff1cf;
		animation: rw-look-pulse 1.2s ease-in-out infinite;
	}

	.sm-frame-ghost {
		font-style: normal;
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1;
		color: #d9a441;
		opacity: 0.55;
	}

	.sm-frame.filled {
		border: 2.5px solid #5fae62;
		background: #f0faea;
		box-shadow:
			0 0 0 3px rgba(95, 174, 98, 0.35),
			0 0.25rem 0.7rem rgba(45, 107, 50, 0.22);
		animation: story-pop-in 460ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.sm-frame-art {
		width: 4.3rem;
		height: 4.3rem;
		max-width: 88%;
		max-height: 88%;
	}

	.sm-frame-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-frame-check {
		position: absolute;
		right: -0.45rem;
		top: -0.45rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.86rem;
		font-weight: 900;
		line-height: 1;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.15rem 0.35rem rgba(45, 107, 50, 0.35);
		animation: rw-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.sm-stand-wood {
		position: relative;
		z-index: 0;
		display: block;
		width: 104%;
		height: 0.72rem;
		margin-top: -0.38rem;
		border-radius: 0.4rem;
		border: 2px solid #7a4a24;
		background: repeating-linear-gradient(90deg, #d59a5c 0 2.2rem, #bd8145 2.2rem 2.3rem);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.28);
	}

	.sm-burst {
		left: 73%;
		top: 46%;
	}

	.rw-tap {
		position: relative;
		z-index: 1;
		margin: -0.15rem 0 -0.15rem;
		padding: 0.14rem 0.7rem;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.86);
		border: 1.5px dashed #e2c69b;
		color: #8a5a2a;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.25;
		text-align: center;
	}

	.sm-cards {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1rem;
		background: rgba(255, 250, 240, 0.86);
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.7rem rgba(120, 80, 40, 0.12);
	}

	.sm-card {
		position: relative;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 0.95rem;
		border: 2.5px solid #ecd4ad;
		box-shadow: 0 0.26rem 0 #d8b98c;
	}

	.sm-card:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.sm-card:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.sm-card.good {
		border-color: #5fae62;
		background: #e6f7df;
		box-shadow:
			0 0 0 3px #ffd66e,
			0 0.26rem 0 #3f8f42;
		animation: rw-good-pop 420ms ease;
	}

	.sm-card.wrong {
		border-color: #e4574f;
		background: #fde7e5;
		box-shadow: 0 0.26rem 0 #b93a34;
		animation: rw-wobble 440ms ease-in-out;
	}

	.sm-card.hint {
		border-color: #f5a623;
		background: #fff4d8;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.42),
			0 0.26rem 0 #d8a13c;
		animation: rw-hint-pulse 0.95s ease-in-out infinite;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes rw-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes rw-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		70% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes rw-wobble {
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
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes rw-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08) translateY(-0.2rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes rw-hop {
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

	@keyframes rw-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		55% {
			transform: translateX(0.22rem) rotate(3deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	@keyframes rw-leaf-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes sm-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes sm-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	@keyframes story-pointer-bob {
		0%,
		100% {
			transform: translate(0, 0) rotate(-8deg);
		}
		50% {
			transform: translate(-0.18rem, -0.22rem) rotate(4deg);
		}
	}

	@keyframes story-pop-in {
		0% {
			transform: scale(0.35) translateY(0.8rem) rotate(-6deg);
			opacity: 0;
		}
		70% {
			transform: scale(1.08) translateY(0) rotate(2deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0);
			opacity: 1;
		}
	}

	@keyframes story-word-glow {
		0% {
			text-shadow: 0 0 0 rgba(95, 174, 98, 0);
		}
		50% {
			text-shadow: 0 0 1.1rem rgba(95, 174, 98, 0.75);
		}
		100% {
			text-shadow: 0 0 0.65rem rgba(95, 174, 98, 0.6);
		}
	}

	@keyframes story-underline-glow {
		0% {
			box-shadow: 0 0 0 rgba(95, 174, 98, 0);
		}
		50% {
			box-shadow: 0 0 1rem rgba(95, 174, 98, 0.95);
		}
		100% {
			box-shadow: 0 0 0.7rem rgba(95, 174, 98, 0.8);
		}
	}

	@keyframes rw-look-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(245, 166, 35, 0.25);
		}
		50% {
			box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.35);
		}
	}

	@keyframes rw-hint-pulse {
		0%,
		100% {
			opacity: 0.82;
		}
		50% {
			opacity: 1;
		}
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.rw-prompt {
			font-size: 1.5rem;
		}
		.rw-help-line {
			font-size: 0.78rem;
			padding: 0.3rem 0.65rem;
		}
		.rw-feedback {
			font-size: 1.2rem;
		}
		.sm-stage {
			min-height: 29.5rem;
			padding: 0.85rem 0.5rem 0.65rem;
			gap: 0.5rem;
		}
		.sm-window {
			left: 0.5rem;
			top: 0.55rem;
			width: 5.6rem;
			height: 4.4rem;
			border-width: 3px;
		}
		.sm-rays {
			right: -0.58rem;
			top: -0.58rem;
			width: 3.1rem;
			height: 3.1rem;
		}
		.sm-sun {
			top: 0.42rem;
			right: 0.62rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.sm-cloud.c1 {
			left: 0.4rem;
			top: 1.85rem;
			width: 1.8rem;
			height: 0.64rem;
		}
		.sm-cloud.c2 {
			right: 0.34rem;
			top: 3.05rem;
			width: 1.45rem;
			height: 0.54rem;
		}
		.sm-shelf {
			right: 0.5rem;
			top: 0.55rem;
			width: 5.4rem;
			height: 4.6rem;
			padding: 0 0.25rem 0.5rem;
			gap: 0.08rem;
		}
		.sm-shelf-book {
			width: 0.42rem;
			height: calc(var(--bh, 3rem) * 0.68);
		}
		.sm-shelf-board {
			height: 0.36rem;
		}
		.sm-plant {
			left: 0.55rem;
			bottom: 0.55rem;
			width: 2.4rem;
			height: 3.3rem;
		}
		.sm-leaf {
			width: 1rem;
			height: 1.9rem;
		}
		.sm-leaf.l1 {
			left: 0.65rem;
			bottom: 0.9rem;
		}
		.sm-leaf.l2 {
			left: 0.8rem;
			bottom: 1rem;
		}
		.sm-leaf.l3 {
			left: 0.85rem;
			bottom: 0.85rem;
		}
		.sm-pot {
			left: 0.4rem;
			width: 1.65rem;
			height: 1.3rem;
			border-width: 2px;
		}
		.sm-rug {
			height: 4.2rem;
		}
		.sm-nook {
			padding-top: 4.6rem;
			gap: 0.15rem;
		}
		.sm-bunny {
			width: 3.1rem;
			height: 4rem;
			margin-bottom: 0.1rem;
		}
		.sm-bunny-art {
			width: 3.1rem;
			height: 3.1rem;
		}
		.sm-bow {
			top: 2.3rem;
			width: 1.1rem;
			height: 0.6rem;
		}
		.sm-bow i {
			width: 0.52rem;
			height: 0.52rem;
			border-width: 1.2px;
		}
		.sm-bow::after {
			top: 0.13rem;
			width: 0.32rem;
			height: 0.32rem;
			border-width: 1px;
		}
		.sm-bunny-book {
			width: 2rem;
			height: 1.15rem;
			border-width: 1.5px;
		}
		.sm-book-stand {
			width: calc(100% - 2.9rem);
		}
		.sm-book-stand > .sm-book {
			height: 8.4rem;
			padding: 0.32rem;
			grid-template-columns: minmax(0, 1fr) 0.28rem minmax(0, 1fr);
			border-width: 2.5px;
		}
		.sm-page {
			padding: 0.3rem 0.18rem;
		}
		.sm-word {
			font-size: clamp(1.3rem, 5.6vw, 1.85rem);
		}
		.sm-word.long {
			font-size: clamp(1.05rem, 4.3vw, 1.55rem);
		}
		.sm-word.xlong {
			font-size: clamp(0.7rem, 3.6vw, 1.35rem);
		}
		.sm-pointer {
			right: 0.25rem;
			bottom: 0.22rem;
			font-size: 0.82rem;
		}
		.sm-frame-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sm-frame-check {
			right: -0.35rem;
			top: -0.35rem;
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.7rem;
		}
		.sm-stand-wood {
			height: 0.55rem;
			width: 102%;
		}
		.rw-tap {
			font-size: 0.72rem;
			padding: 0.1rem 0.55rem;
		}
		.sm-cards {
			gap: 0.5rem;
			padding: 0.45rem 0.4rem 0.5rem;
		}
		.sm-card {
			width: 4.6rem;
			height: 4.6rem;
			padding: 0.34rem;
		}
		.rw-win-art {
			width: 10rem;
		}
		.rw-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sm-stage :where(*),
		.sm-stage :where(*)::before,
		.sm-stage :where(*)::after,
		.rw-pip,
		.rw-feedback,
		.rw-help-line,
		.rw-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.rw-burst {
			display: none !important;
		}
		.sm-card:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
