<script lang="ts">
	/**
	 * Word or picture — Storybook match.
	 * A cozy reading nook with a window, potted plant, bookshelf and rug holds
	 * an open storybook on a wooden table beside the shared bunny reader. The
	 * target word or picture sits on the left page; the option cards sit on the
	 * right page / tray. Tap the matching card and a honey link joins the pair,
	 * both cards glow green, six sparks fly and the bunny hops. The honey pip
	 * waits through the 1040 ms hold, then fills and advances the round or wins
	 * the level. A wrong card wobbles coral for a 900 ms lock (no fail state,
	 * misses counted). Hints arrive after 20 s idle or the Help button: stage 1
	 * explains the match, stage 2 glows the matching card.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_WORD_OR_PICTURE_LEVEL,
		WORD_OR_PICTURE_ROUNDS,
		getWordOrPictureLevel,
		pickRounds,
		type WopItem,
		type WordOrPictureRound
	} from '#lib/word-or-picture.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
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
	/** Existing emoji picture mapping (same pictures as the syllable bank). */
	const WOP_PICTURES: Record<WopItem, string> = {
		cat: '🐱',
		dog: '🐶',
		sun: '☀️',
		ball: '⚽',
		fish: '🐟',
		cup: '☕'
	};

	let rounds = $state<WordOrPictureRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: WORD_OR_PICTURE_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<WopItem | null>(null);
	let wrongValue = $state<WopItem | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let viewportTick = $state(0);
	let link = $state<{
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		w: number;
		h: number;
	} | null>(null);
	let alive = true;

	let stageEl: HTMLDivElement | null = $state(null);
	let motionQuery: MediaQueryList | null = null;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getWordOrPictureLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && picked !== null);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/word-or-picture', { locale }));
	const nextHref = $derived(localizeHref(`/play/word-or-picture/${levelNumber + 1}`, { locale }));

	function onMotionChange(event: MediaQueryListEvent): void {
		reduced = event.matches;
	}

	function onResize(): void {
		viewportTick += 1;
	}

	onMount(() => {
		motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = motionQuery.matches;
		motionQuery.addEventListener('change', onMotionChange);
		return () => motionQuery?.removeEventListener('change', onMotionChange);
	});

	// ── Timers ───────────────────────────────────────────────────────────────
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
		picked = null;
		wrongValue = null;
		link = null;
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
		pips = Array.from({ length: WORD_OR_PICTURE_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: WORD_OR_PICTURE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		resetMarks();
		unlocked = isLevelOpen(loadProgress(localStorage)['word-or-picture'].cleared, levelNumber);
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

	function answer(value: WopItem): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'word-or-picture', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = null;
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

	// Measure the honey link between the target card and the chosen option card.
	$effect(() => {
		const isRight = feedback === 'correct';
		const chosenKey = picked;
		const roundAtEffect = roundIndex;
		const isDone = won;
		const tickValue = viewportTick;
		const stage = stageEl;
		void chosenKey;
		void roundAtEffect;
		void tickValue;
		if (!isRight || chosenKey === null || isDone || !stage) {
			link = null;
			return;
		}
		const stageRect = stage.getBoundingClientRect();
		const target = stage.querySelector<HTMLElement>('[data-target]');
		const chosen = stage.querySelector<HTMLElement>('.wp-option.good');
		if (!target || !chosen) {
			link = null;
			return;
		}
		const tr = target.getBoundingClientRect();
		const cr = chosen.getBoundingClientRect();
		const startX = tr.right - stageRect.left;
		const endX = (cr.left >= tr.right ? cr.left : cr.right) - stageRect.left;
		link = {
			x1: startX,
			y1: tr.top + tr.height / 2 - stageRect.top,
			x2: endX,
			y2: cr.top + cr.height / 2 - stageRect.top,
			w: stageRect.width,
			h: stageRect.height
		};
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.wop_name()}</title>
</svelte:head>

<svelte:window onresize={onResize} />

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="wp-prompt">…</p>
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
		{#if won}
			<div
				class="wp-stage sm-stage sm-done"
				data-phase="done"
				data-board={roundIndex + 1}
				data-level={levelNumber}
				data-mode={current?.mode ?? ''}
				data-item={current?.item ?? ''}
				data-answer={current?.answer ?? ''}
				data-feedback=""
				data-misses={misses}
				data-stage={stage}
			>
				{#if !reduced}<Confetti />{/if}
				<div class="win wp-win" data-phase="done">
					<div class="wp-win-art" aria-hidden="true">
						<span class="wp-win-cue"><FruitArt fruit="apple" /></span>
						<span class="wp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="wp-pips wp-win-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="wp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="wp-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_WORD_OR_PICTURE_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_WORD_OR_PICTURE_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{:else}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<div class="wp-wrap">
				{#if current && rounds}
					<p class="wp-prompt" data-mode={current.mode}>
						{current.mode === 'word-to-pic' ? m.wop_prompt_word() : m.wop_prompt_pic()}
					</p>
					<p class="wp-helper" class:good={solved} class:retry={feedback === 'wrong'}>
						{m.wop_story_hint()}
					</p>
					<div class="wp-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="wp-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="wp-stage sm-stage"
						class:good={solved}
						class:wrong={feedback === 'wrong'}
						bind:this={stageEl}
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-mode={current.mode}
						data-item={current.item}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-misses={misses}
						data-stage={stage}
					>
						{#key roundIndex}
							<div class="sm-room" aria-hidden="true">
								<span class="sm-window">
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
								<div
									class="sm-bunny"
									class:hop={solved}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<span class="sm-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
									<span class="sm-bunny-book"></span>
								</div>
								<div class="sm-table">
									<div class="sm-book" class:good={solved}>
										<div class="sm-page left">
											<div
												class="sm-target"
												class:good={solved}
												class:glow={hintsVisible && stage === 2}
												data-target
											>
												{#if current.mode === 'word-to-pic'}
													<span class="sm-target-word" data-word>{current.item}</span>
												{:else}
													<span class="sm-target-pic" aria-hidden="true">
														{WOP_PICTURES[current.item]}
													</span>
												{/if}
												<span class="sm-target-star" aria-hidden="true">★</span>
											</div>
										</div>
										<span class="sm-spine" aria-hidden="true"></span>
										<div class="sm-page right">
											<div class="sm-tray" role="group" aria-label={m.wop_name()}>
												{#each current.options as option, index (option)}
													<button
														type="button"
														class="wp-option sm-option"
														class:good={solved && picked === option}
														class:wrong={feedback === 'wrong' && wrongValue === option}
														class:glow={hintsVisible && stage === 2 && option === current.answer}
														data-option={option}
														data-kind={current.mode === 'word-to-pic' ? 'picture' : 'word'}
														disabled={busy}
														aria-label={option}
														onclick={() => answer(option)}
													>
														{#if current.mode === 'word-to-pic'}
															<span class="sm-option-pic" aria-hidden="true">
																{WOP_PICTURES[option]}
															</span>
														{:else}
															<span class="sm-option-word">{option}</span>
														{/if}
														{#if solved && picked === option}
															<span class="sm-option-check" aria-hidden="true">✓</span>
														{/if}
													</button>
												{/each}
											</div>
										</div>
									</div>
									<span class="sm-stand" aria-hidden="true"></span>
								</div>
							</div>
							{#if solved}
								<span class="wp-burst sm-burst" aria-hidden="true" style="left: 73%; top: 48%;">
									{#each SPARKS as spark, index (index)}
										<i
											class="wp-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						{/key}
						{#if link && !won}
							<svg
								class="wp-link sm-link"
								data-honey-link
								viewBox={`0 0 ${link.w} ${link.h}`}
								aria-hidden="true"
							>
								<line class="wp-link-line" x1={link.x1} y1={link.y1} x2={link.x2} y2={link.y2} />
								<circle cx={link.x1} cy={link.y1} r="6" />
								<circle cx={link.x2} cy={link.y2} r="6" />
							</svg>
						{/if}
					</div>

					<p
						class="feedback wp-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box wp-hint" data-hint-stage={stage}>
							{#if stage === 1}
								{m.wop_story_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{:else}
					<p class="wp-prompt">…</p>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.wp-wrap {
		max-width: 46rem;
		margin: 0.25rem auto 0;
	}

	.wp-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.wp-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared pips, prompt, helper ───────────────────────────────────────── */
	.wp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.45rem auto 0.5rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.wp-win-pips {
		margin: 0.15rem auto 0.45rem;
	}

	.wp-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.wp-pip.full {
		background-color: #ffd66e;
	}

	.wp-prompt {
		margin: 0.35rem auto 0.35rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: #7a4a12;
		line-height: 1.3;
	}

	.wp-helper {
		margin: 0 auto 0.55rem;
		max-width: 34rem;
		min-height: 2.35rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.3;
		padding: 0.28rem 0.75rem;
		border-radius: 0.8rem;
		background: #fff7e6;
		border: 1.5px solid #f2dfbe;
		color: #7a4a12;
		transition:
			background-color 140ms ease,
			color 140ms ease,
			border-color 140ms ease;
	}

	.wp-helper.good {
		background: #eef9ea;
		border-color: #bfe3bd;
		color: #2d6b32;
	}

	.wp-helper.retry {
		background: #fdeceb;
		border-color: #f4c3c0;
		color: #b93a34;
	}

	/* ── Stage base + shared option base ───────────────────────────────────── */
	.wp-stage {
		position: relative;
		margin-top: 0.35rem;
		padding: 0.9rem;
		border-radius: 1.25rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		isolation: isolate;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.wp-option {
		position: relative;
		display: inline-grid;
		place-items: center;
		flex: none;
		padding: 0;
		cursor: pointer;
		font-family: inherit;
		color: #4a342e;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			transform 140ms ease;
	}

	.wp-option:disabled {
		cursor: default;
	}

	.wp-option.good {
		background-color: #e6f7df;
		background-image: none;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.4rem 0.8rem rgba(95, 174, 98, 0.28);
	}

	.wp-option.wrong {
		background-color: #fde7e5;
		background-image: none;
		border-color: #e4574f;
		animation: wp-wobble 360ms ease;
	}

	.wp-link {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		z-index: 7;
	}

	.wp-link-line {
		stroke: #f5a623;
		stroke-width: 6;
		stroke-linecap: round;
		stroke-dasharray: 12 9;
		filter: drop-shadow(0 2px 2px rgba(150, 95, 10, 0.35));
	}

	.wp-link circle {
		fill: #ffd66e;
		stroke: #f5a623;
		stroke-width: 3;
	}

	.wp-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.wp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff6cf, #ffd66e 60%, #f5a623);
		box-shadow: 0 0 0 2px rgba(245, 166, 35, 0.25);
		animation: wp-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	/* ── Storybook match ───────────────────────────────────────────────────── */
	.sm-stage {
		min-height: 25.5rem;
		padding: 0.8rem 0.9rem 0.9rem;
		background: linear-gradient(#f8e8cf, #f1d7b2 62%, #e8c592);
		display: flex;
		flex-direction: column;
	}

	.sm-stage.good {
		border-color: #8ccf8e;
	}

	.sm-stage.wrong {
		border-color: #f0aaa5;
	}

	.sm-room {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		background-image: radial-gradient(rgba(200, 150, 90, 0.16) 1.2px, transparent 1.6px);
		background-size: 1rem 1rem;
	}

	.sm-window {
		position: absolute;
		left: 1.2rem;
		top: 1.1rem;
		width: 8rem;
		height: 6rem;
		border-radius: 50% 50% 0.7rem 0.7rem;
		border: 0.42rem solid #fffaf0;
		background: linear-gradient(#9fd3ff, #d9f0ff 72%, #e9f7ea);
		box-shadow: 0 0.35rem 0.8rem rgba(110, 80, 40, 0.18);
		overflow: hidden;
	}

	.sm-window::before,
	.sm-window::after {
		content: '';
		position: absolute;
		background: #fffaf0;
		z-index: 2;
	}

	.sm-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.sm-window::after {
		left: 0;
		right: 0;
		top: 52%;
		height: 0.22rem;
	}

	.sm-sun {
		position: absolute;
		right: 0.75rem;
		top: 0.65rem;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3a8, #ffd23e 68%, #f5a623);
		box-shadow: 0 0 0 0.32rem rgba(255, 220, 110, 0.35);
		animation: sm-sun-pulse 3.2s ease-in-out infinite;
	}

	.sm-cloud {
		position: absolute;
		height: 0.72rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: sm-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.sm-cloud::before,
	.sm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sm-cloud::before {
		width: 0.8rem;
		height: 0.8rem;
		top: -0.34rem;
		left: 0.35rem;
	}

	.sm-cloud::after {
		width: 1rem;
		height: 1rem;
		top: -0.5rem;
		right: 0.32rem;
	}

	.sm-cloud.c1 {
		left: 0.55rem;
		top: 3.35rem;
		width: 2.4rem;
	}

	.sm-cloud.c2 {
		right: 0.5rem;
		top: 2.1rem;
		width: 2rem;
		animation-delay: -2s;
	}

	.sm-shelf {
		position: absolute;
		right: 1.2rem;
		top: 1.2rem;
		width: 8rem;
		height: 6.2rem;
		padding: 0 0.38rem 0.5rem;
		display: flex;
		align-items: flex-end;
		gap: 0.16rem;
		border-radius: 0.4rem;
		background: linear-gradient(#c98f56, #a66a38);
		box-shadow:
			0 0.35rem 0.8rem rgba(110, 70, 30, 0.25),
			inset 0 0 0 0.18rem #b87a43;
	}

	.sm-shelf-book {
		display: block;
		flex: 1;
		min-width: 0;
		height: var(--bh, 3rem);
		border-radius: 3px 3px 1px 1px;
		background: var(--bc, #e4574f);
		transform: rotate(var(--tilt, 0deg));
		box-shadow: inset -2px 0 0 rgba(0, 0, 0, 0.12);
	}

	.sm-shelf-board {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.2rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #7a4a2a;
	}

	.sm-plant {
		position: absolute;
		left: 1.2rem;
		bottom: 1rem;
		width: 4.2rem;
		height: 5.2rem;
	}

	.sm-leaf {
		position: absolute;
		display: block;
		width: 1.35rem;
		height: 2.7rem;
		border-radius: 70% 20% 70% 20%;
		background: linear-gradient(#7cc47c, #4b9b56);
		transform-origin: bottom center;
		animation: sm-leaf-sway 3.6s ease-in-out infinite alternate;
	}

	.sm-leaf.l1 {
		left: 0.35rem;
		bottom: 1.9rem;
		transform: rotate(-28deg);
	}

	.sm-leaf.l2 {
		left: 1.45rem;
		bottom: 2.05rem;
		height: 3.1rem;
		transform: rotate(4deg);
		animation-delay: -1.1s;
	}

	.sm-leaf.l3 {
		right: 0.45rem;
		bottom: 1.9rem;
		transform: rotate(32deg);
		animation-delay: -2.1s;
	}

	.sm-pot {
		position: absolute;
		left: 1rem;
		bottom: 0;
		width: 2.2rem;
		height: 1.55rem;
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background: linear-gradient(#e08a5a, #c2663b);
		border: 2px solid #9e4c2a;
	}

	.sm-rug {
		position: absolute;
		left: 50%;
		bottom: 0.9rem;
		width: 72%;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#d9a66a 0 0.36rem,
			#c98a52 0.36rem 0.68rem,
			#f1d6a8 0.68rem 0.9rem
		);
		opacity: 0.75;
	}

	.sm-nook {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.8rem;
		padding-top: 4.6rem;
		margin-top: auto;
	}

	.sm-bunny {
		position: relative;
		flex: none;
		width: 5rem;
		height: 5.6rem;
		margin-bottom: 0.6rem;
	}

	.sm-bunny-art {
		display: block;
		width: 5rem;
		height: 5rem;
	}

	.sm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-bunny-book {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 3.1rem;
		height: 1.7rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(90deg, #5aa9e6 0 48%, #fffdf7 48% 52%, #f5a623 52%);
		border: 2px solid #7a4a2a;
		box-shadow: 0 2px 0 rgba(110, 70, 30, 0.25);
	}

	.sm-bunny.hop {
		animation: sm-hop 520ms ease;
	}

	.sm-bunny.oops {
		animation: sm-oops 360ms ease;
	}

	.sm-table {
		position: relative;
		flex: 1;
		min-width: 0;
		max-width: 38rem;
		padding-bottom: 0.75rem;
	}

	.sm-table::after {
		content: '';
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		bottom: 0;
		height: 0.72rem;
		border-radius: 0.4rem;
		background: linear-gradient(#c98f56, #9c6130);
		box-shadow: 0 0.3rem 0 rgba(90, 55, 25, 0.2);
	}

	.sm-book {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) 0.55rem minmax(0, 1.2fr);
		align-items: stretch;
		padding: 0.45rem;
		border-radius: 1rem;
		background: linear-gradient(#8a4f2b, #6e3b1d);
		box-shadow:
			0 0.6rem 1.1rem rgba(90, 50, 20, 0.32),
			inset 0 0 0 2px rgba(255, 236, 200, 0.22);
		transition: box-shadow 160ms ease;
	}

	.sm-book.good {
		box-shadow:
			0 0 0 3px rgba(95, 174, 98, 0.65),
			0 0 0 7px rgba(255, 214, 110, 0.5),
			0 0.6rem 1.1rem rgba(70, 120, 50, 0.32);
	}

	.sm-page {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 10.6rem;
		padding: 0.75rem 0.7rem;
		background:
			repeating-linear-gradient(
				to bottom,
				transparent 0 1.5rem,
				rgba(190, 160, 120, 0.22) 1.5rem calc(1.5rem + 1px)
			),
			#fffaf0;
	}

	.sm-page.left {
		border-radius: 0.65rem 0.15rem 0.15rem 0.65rem;
		background-color: #fff6e4;
	}

	.sm-page.right {
		border-radius: 0.15rem 0.65rem 0.65rem 0.15rem;
		background-color: #fffdf7;
	}

	.sm-spine {
		display: block;
		background: linear-gradient(90deg, #d8bd96, #f6e7cf 45%, #c9aa80);
		box-shadow: inset 0 0 0.45rem rgba(120, 80, 40, 0.28);
	}

	.sm-target {
		position: relative;
		display: grid;
		place-items: center;
		width: min(8.4rem, 100%);
		min-height: 6.4rem;
		padding: 0.55rem 0.5rem;
		border-radius: 1rem;
		border: 3px solid #e7c58f;
		background: #fff7e2;
		box-shadow:
			0 0.32rem 0 #d9b075,
			0 0.55rem 0.8rem rgba(130, 90, 40, 0.18);
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.sm-target.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.32rem 0 #8ccf8e;
		animation: sm-good-pop 360ms ease;
	}

	.sm-target.glow {
		border-color: #5fae62;
		background-color: #f0f9ea;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.85),
			0 0 0 6px rgba(245, 166, 35, 0.35),
			0 0.32rem 0 #b6dca8;
	}

	.sm-target-word {
		font-size: clamp(2.1rem, 4.3vw, 3.1rem);
		font-weight: 900;
		line-height: 1.05;
		letter-spacing: 0.01em;
		text-transform: capitalize;
		color: #4a342e;
		transition: color 140ms ease;
	}

	.sm-target.good .sm-target-word {
		color: #2d6b32;
	}

	.sm-target-pic {
		font-size: clamp(3rem, 6vw, 4.3rem);
		line-height: 1;
	}

	.sm-target-star {
		position: absolute;
		right: 0.32rem;
		bottom: 0.2rem;
		font-size: 0.88rem;
		color: #f5a623;
		animation: sm-pointer-bob 1.6s ease-in-out infinite;
	}

	.sm-tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
	}

	.sm-option {
		width: 3.55rem;
		height: 3.55rem;
		min-width: 2.75rem;
		min-height: 2.75rem;
		border-radius: 0.85rem;
		border: 3px solid #e0bd8a;
		background: #fffdf7;
		box-shadow: 0 0.24rem 0 #d3ab74;
	}

	.sm-option.good {
		animation: sm-good-pop 360ms ease;
	}

	.sm-option.glow {
		background-color: #e6f7df;
		border-color: #5fae62;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.9),
			0 0 0 6px rgba(245, 166, 35, 0.4),
			0 0.24rem 0 #8ccf8e;
	}

	.sm-option-pic {
		font-size: 2rem;
		line-height: 1;
	}

	.sm-option-word {
		font-size: 1.12rem;
		font-weight: 900;
		line-height: 1.05;
		text-transform: capitalize;
		color: #4a342e;
		overflow-wrap: anywhere;
		text-align: center;
	}

	.sm-option.good .sm-option-word {
		color: #2d6b32;
	}

	.sm-option-check {
		position: absolute;
		right: -0.35rem;
		top: -0.4rem;
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.68rem;
		font-weight: 900;
		animation: wp-pop 300ms ease;
	}

	.sm-burst {
		transform: translate(-50%, -50%);
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.wp-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
		overflow: visible;
	}

	.wp-win {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.wp-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		width: fit-content;
		margin: 0 auto 0.5rem;
		padding: 0.55rem 1.1rem;
		border-radius: 1.1rem;
		border: 3px dashed #d9a441;
		background: #fffaf0;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.12);
	}

	.wp-win-cue {
		display: block;
		width: 3.6rem;
		height: 3.6rem;
	}

	.wp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.wp-win h2 {
		margin: 0.2rem 0 0.25rem;
		font-size: 1.75rem;
	}

	.wp-win p {
		margin: 0 0 0.45rem;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.wp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin-bottom: 0.55rem;
		color: #f5a623;
		font-size: 1.75rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c47b12;
	}

	.wp-win-stars span:nth-child(2) {
		transform: translateY(-0.2rem) scale(1.12);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes wp-spark-fly {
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

	@keyframes wp-pop {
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

	@keyframes wp-wobble {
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

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes sm-leaf-sway {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes sm-pointer-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.18rem);
		}
	}

	@keyframes sm-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.09) translateY(-0.16rem);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes sm-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes sm-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.24rem) rotate(-4deg);
		}
		55% {
			transform: translateX(0.24rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.1rem);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.wp-prompt {
			font-size: 1.08rem;
		}
		.wp-helper {
			font-size: 0.78rem;
		}
		.sm-stage {
			min-height: 0;
			padding: 0.55rem 0.4rem 0.55rem;
		}
		.sm-window {
			left: 0.5rem;
			top: 0.5rem;
			width: 5.6rem;
			height: 4.2rem;
			border-width: 3px;
		}
		.sm-sun {
			right: 0.5rem;
			top: 0.4rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.sm-shelf {
			right: 0.5rem;
			top: 0.5rem;
			width: 5.6rem;
			height: 4.4rem;
			padding: 0 0.22rem 0.42rem;
			gap: 0.08rem;
		}
		.sm-shelf-book {
			height: calc(var(--bh, 3rem) * 0.66);
		}
		.sm-plant {
			left: 0.55rem;
			bottom: 0.5rem;
			width: 2.6rem;
			height: 3.4rem;
		}
		.sm-leaf {
			width: 0.95rem;
			height: 1.85rem;
		}
		.sm-leaf.l1 {
			left: 0.3rem;
			bottom: 1.2rem;
		}
		.sm-leaf.l2 {
			left: 0.9rem;
			bottom: 1.35rem;
			height: 2.1rem;
		}
		.sm-leaf.l3 {
			right: 0.32rem;
			bottom: 1.2rem;
		}
		.sm-pot {
			left: 0.55rem;
			width: 1.6rem;
			height: 1.15rem;
		}
		.sm-rug {
			height: 1.8rem;
			bottom: 0.55rem;
		}
		.sm-nook {
			padding-top: 4.35rem;
			display: block;
		}
		.sm-bunny {
			position: absolute;
			left: 0.15rem;
			bottom: 0.15rem;
			width: 3.2rem;
			height: 3.7rem;
			margin: 0;
			z-index: 3;
		}
		.sm-bunny-art {
			width: 3.2rem;
			height: 3.2rem;
		}
		.sm-bunny-book {
			width: 2rem;
			height: 1.15rem;
		}
		.sm-table {
			max-width: none;
			padding-left: 2.85rem;
		}
		.sm-book {
			grid-template-columns: minmax(0, 0.84fr) 0.36rem minmax(0, 1.16fr);
			padding: 0.3rem;
		}
		.sm-page {
			min-height: 8.3rem;
			padding: 0.4rem 0.3rem;
		}
		.sm-target {
			width: min(6.5rem, 100%);
			min-height: 4.8rem;
			padding: 0.35rem 0.25rem;
		}
		.sm-target-word {
			font-size: clamp(1.65rem, 7.2vw, 2.1rem);
		}
		.sm-target-pic {
			font-size: 2.8rem;
		}
		.sm-target-star {
			font-size: 0.7rem;
			right: 0.2rem;
			bottom: 0.12rem;
		}
		.sm-tray {
			gap: 0.3rem;
		}
		.sm-option {
			width: 3rem;
			height: 3rem;
			border-width: 2.5px;
			border-radius: 0.7rem;
		}
		.sm-option-pic {
			font-size: 1.7rem;
		}
		.sm-option-word {
			font-size: 0.98rem;
		}
		.sm-option-check {
			width: 1.1rem;
			height: 1.1rem;
			font-size: 0.6rem;
		}
		.wp-win h2 {
			font-size: 1.5rem;
		}
		.wp-win-cue {
			width: 3rem;
			height: 3rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.wp-wrap *,
		.wp-wrap *::before,
		.wp-wrap *::after,
		.win *,
		.win *::before,
		.win *::after {
			animation: none !important;
			transition: none !important;
		}
		.wp-burst {
			display: none !important;
		}
	}
</style>
