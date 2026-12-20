<script lang="ts">
	/**
	 * Odd one out — Toy shelf.
	 * A sunny playroom wall with a window, a shelf of toys (plant, blocks, ball,
	 * books), a striped rug and the shared bunny. Four wooden toy tiles stand on
	 * the shelf (a row of four on desktop, 2 × 2 on phones) showing real
	 * FruitArt, ShapeArt or BunnyFace pictures for the level kind. Tap the odd
	 * toy: its tile glows green and lifts, the three matching tiles glow honey
	 * with a ✓ same badge, six sparks fly and bunny hops with Yes! during a
	 * 1040 ms hold while the honey pip waits empty, then fills and advances (or
	 * wins). A wrong tile wobbles coral with Try again! for a 900 ms lock
	 * (misses counted, no fail state). Hints arrive after 20 s idle or with
	 * ? Help: stage 1 describes the shelf, stage 2 rings the odd tile. Reduced
	 * motion keeps holds and locks, drops ambient loops, sparks and Confetti.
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
		MAX_ODD_LEVEL,
		ODD_ROUNDS,
		getOddLevel,
		isOddCard,
		makeBoards,
		type OddBoard,
		type OddCard,
		type OddKind
	} from '#lib/odd-one.js';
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
		{ x: '-2.1rem', y: '-1.5rem', r: '-28deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '16deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '12deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;

	let boards = $state<OddBoard[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongId = $state<string | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getOddLevel(levelNumber));
	const board = $derived(boards !== null ? (boards[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const promptText = $derived(m.odd_prompt());

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/odd-one', { locale }));
	const nextHref = $derived(localizeHref(`/play/odd-one/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(card: OddCard, current: OddBoard): string {
		if (current.kind === 'fruit')
			return WORDS[locale as WordLocale][card.key as FruitId] ?? card.key;
		if (current.kind === 'color') return words(`color_${card.key}`);
		if (current.kind === 'shape') return words(`shape_${card.key}`);
		return words(`emotion_${card.key}`);
	}

	function artKeyFor(current: OddBoard, key: string): string {
		if (current.kind === 'fruit') return `fruit.${key}`;
		if (current.kind === 'shape') return `shape.${current.color}.${key}`;
		if (current.kind === 'color') return `shape.${key}.${current.shape}`;
		return `face.${key}`;
	}

	function kindLabel(kind: OddKind): string {
		return kind;
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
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
		clearHoldTimer();
		clearWrongTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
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
		wrongId = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		boards = makeBoards(config);
		roundIndex = 0;
		pips = Array.from({ length: ODD_ROUNDS }, () => false);
		feedback = null;
		wrongId = null;
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		boards = null;
		roundIndex = 0;
		pips = Array.from({ length: ODD_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongId = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['odd-one'].cleared, levelNumber);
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
		if (won || boards === null || board === null) return;
		manualHints += 1;
		poke();
	}

	function pick(card: OddCard): void {
		if (!alive || won || boards === null || board === null || feedback !== null) return;
		const snapshot = boards;
		const roundAt = roundIndex;
		poke();
		if (isOddCard(board, card)) {
			clearWrongTimer();
			clearHoldTimer();
			feedback = 'correct';
			wrongId = null;
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				feedback = null;
				wrongId = null;
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					idleHint = false;
					clearIdleTimer();
					clearRoundTimers();
					playSfx('win');
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'odd-one', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearWrongTimer();
			feedback = 'wrong';
			wrongId = card.id;
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongId = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.odd_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="od-prompt">…</p>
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
		{#if !won && board}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>

			<p class="od-prompt">{promptText}</p>
			<p class="od-helper">{m.odd_shelf_hint()}</p>
			<div class="od-pips" aria-hidden="true">
				{#each pips as done, index (index)}
					<span class="pip od-pip" class:full={done}></span>
				{/each}
			</div>
		{/if}

		<div
			class="od-stage ts-stage"
			class:reduced
			data-phase={won ? 'done' : 'answer'}
			data-board={roundIndex + 1}
			data-kind={board ? kindLabel(board.kind) : ''}
			data-odd={board?.oddKey ?? ''}
			data-feedback={won ? '' : (feedback ?? '')}
			data-misses={misses}
			data-stage={stage}
			data-reduced={reduced ? 'true' : 'false'}
		>
			{#if won}
				<div class="od-done win">
					<Confetti />
					<div class="od-win-art" aria-hidden="true">
						<span class="od-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="od-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="od-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_ODD_LEVEL}
						<p class="od-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_ODD_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			{:else if board}
				{#key roundIndex}
					<div class="ts-scene" aria-hidden="true">
						<span class="ts-window"><i class="ts-window-sun"></i></span>
						<span class="ts-rug"></span>
						<span class="ts-moon-mobile"><i></i><i></i><i></i></span>
					</div>
					<div class="ts-room">
						<div class="ts-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="ts-shelf">
							<div class="ts-toys" aria-hidden="true">
								<span class="ts-plant">
									<i class="ts-leaf l1"></i>
									<i class="ts-leaf l2"></i>
									<i class="ts-leaf l3"></i>
									<i class="ts-pot"></i>
								</span>
								<span class="ts-blocks">
									<i class="b1"></i><i class="b2"></i><i class="b3"></i>
								</span>
								<span class="ts-ball"></span>
								<span class="ts-books"><i></i><i></i></span>
							</div>
							<div class="ts-tiles" role="group" aria-label={promptText}>
								{#each board.cards as card, i (card.id)}
									{@const isOdd = isOddCard(board, card)}
									{@const isCorrect = feedback === 'correct' && isOdd}
									<button
										type="button"
										class="od-card ts-card"
										class:odd={isOdd}
										class:same={!isOdd}
										class:match={feedback === 'correct' && !isOdd}
										class:good={isCorrect}
										class:wrong={feedback === 'wrong' && card.id === wrongId}
										class:glow={stage === 2 && isOdd && feedback === null}
										data-key={card.key}
										data-id={card.id}
										data-odd={isOdd ? 'true' : 'false'}
										data-art={artKeyFor(board, card.key)}
										disabled={feedback !== null}
										aria-label={labelFor(card, board)}
										onclick={() => pick(card)}
									>
										<span class="od-art">
											{#if board.kind === 'fruit'}
												<FruitArt fruit={card.key as FruitId} happy={isCorrect} {i} />
											{:else if board.kind === 'color'}
												<ShapeArt
													shape={board.shape}
													color={card.key as ColorId}
													happy={isCorrect}
													{i}
												/>
											{:else if board.kind === 'shape'}
												<ShapeArt
													shape={card.key as ShapeId}
													color={board.color}
													happy={isCorrect}
													{i}
												/>
											{:else}
												<BunnyFace emotion={card.key as EmotionId} {i} />
											{/if}
										</span>
										{#if feedback === 'correct' && !isOdd}
											<span class="od-same" aria-hidden="true">✓ same</span>
										{/if}
										{#if isCorrect}
											<span class="od-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="od-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
							</div>
							<div class="ts-plank" aria-hidden="true"></div>
						</div>
					</div>
				{/key}
			{:else}
				<p class="od-prompt">…</p>
			{/if}
		</div>

		{#if !won && board}
			<p
				class="feedback od-feedback"
				class:good={feedback === 'correct'}
				class:retry={feedback === 'wrong'}
				aria-live="polite"
			>
				{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
			</p>

			{#if stage >= 1}
				<div class="hint-box od-hint">
					{#if stage === 1}
						{m.odd_shelf_help()}
					{:else}
						{m.shapes_hint_this()}
					{/if}
				</div>
			{/if}
		{/if}
	</div>
{/if}

<style>
	.od-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.od-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.35rem 0.75rem;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 2px solid #f3ddb9;
	}

	.od-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		margin: 0.45rem 0 0.35rem;
	}

	.od-pips .od-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.od-pips .od-pip.full {
		transform: scale(1.12);
	}

	.od-stage {
		position: relative;
		margin-top: 0.75rem;
		border-radius: 1.35rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		background: #fff9ee;
	}

	.ts-stage {
		background: linear-gradient(#fff3d9 0%, #ffe9c4 62%, #ecc998 62%, #e2b983 100%);
	}

	.od-feedback {
		margin-top: 0.35rem;
		margin-bottom: 0;
		min-height: 2.3rem;
	}

	.od-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared toy tiles + feedback rings ───────────────────────────────── */
	.od-card {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		background: none;
		border: 0;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition: transform 160ms ease;
	}

	.od-card:disabled {
		cursor: default;
	}

	.od-card:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: 3px;
	}

	.od-art {
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.od-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.od-card.glow {
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.54rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.85rem rgba(140, 90, 20, 0.18);
		animation: od-hint-pulse 900ms ease-in-out infinite alternate;
	}

	.od-card.match {
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.54rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.85rem rgba(140, 90, 20, 0.18);
		animation: od-match-glow 900ms ease-in-out infinite alternate;
	}

	.od-card.good {
		box-shadow:
			0 0 0 0.3rem #5da85f,
			0 0 0 0.62rem rgba(93, 168, 95, 0.32),
			0 0.5rem 1rem rgba(40, 100, 50, 0.2);
	}

	.od-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem #e4574f,
			0 0 0 0.6rem rgba(228, 87, 79, 0.25),
			0 0.45rem 0.85rem rgba(140, 40, 35, 0.18);
		animation: od-wobble 460ms ease;
	}

	.od-same {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		z-index: 6;
		padding: 0.1rem 0.42rem;
		border-radius: 999px;
		background: #f5a623;
		color: #4a2c14;
		border: 2px solid #fff8ea;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1.35;
		letter-spacing: 0.01em;
		white-space: nowrap;
		pointer-events: none;
		box-shadow: 0 0.15rem 0.4rem rgba(120, 75, 20, 0.25);
		animation: od-badge-pop 280ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.od-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
		z-index: 7;
	}

	.od-spark {
		position: absolute;
		left: -0.22rem;
		top: -0.22rem;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px #fff8ea;
		animation: od-spark-fly 640ms ease-out var(--delay, 0ms) both;
	}

	.od-spark:nth-child(2n) {
		background: #e4574f;
	}

	.od-spark:nth-child(3n) {
		background: #5aa9e6;
	}

	/* ── Sunny playroom shelf ─────────────────────────────────────────────── */
	.ts-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.38) 0 1.7rem,
			transparent 1.7rem 3.4rem
		);
	}

	.ts-window {
		position: absolute;
		top: 0.75rem;
		right: 1rem;
		width: 4.2rem;
		height: 3.5rem;
		border-radius: 0.7rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(#a9defc, #e8f8ff);
		box-shadow: 0 0.25rem 0.5rem rgba(120, 90, 50, 0.16);
		overflow: hidden;
	}

	.ts-window-sun {
		position: absolute;
		top: 0.5rem;
		right: 0.55rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: #f7c948;
		box-shadow: 0 0 0 0.25rem rgba(255, 224, 130, 0.45);
		animation: od-sun-pulse 4s ease-in-out infinite;
	}

	.ts-window::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.18rem;
		background: #fffdf7;
		transform: translateX(-50%);
	}

	.ts-moon-mobile {
		position: absolute;
		top: 0.55rem;
		left: 38%;
		width: 3.2rem;
		height: 2.4rem;
		border-top: 0.16rem solid #c9995f;
		border-radius: 50%;
		transform-origin: 50% 0;
		animation: od-mobile-sway 3.8s ease-in-out infinite alternate;
	}

	.ts-moon-mobile i {
		position: absolute;
		top: 0;
		width: 0.16rem;
		height: 1.4rem;
		background: #c9995f;
		transform-origin: top center;
	}

	.ts-moon-mobile i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.62rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translateX(-50%);
	}

	.ts-moon-mobile i:nth-child(1) {
		left: 0.55rem;
		transform: rotate(14deg);
	}

	.ts-moon-mobile i:nth-child(2) {
		left: 1.55rem;
		height: 1.65rem;
	}

	.ts-moon-mobile i:nth-child(2)::after {
		background: #5aa9e6;
	}

	.ts-moon-mobile i:nth-child(3) {
		right: 0.55rem;
		transform: rotate(-14deg);
	}

	.ts-moon-mobile i:nth-child(3)::after {
		background: #9b7ed9;
	}

	.ts-rug {
		position: absolute;
		left: 50%;
		bottom: -1.5rem;
		width: 16rem;
		height: 4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.2rem solid #e08686;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.75rem, #fff1e6 0.75rem 1.5rem);
		opacity: 0.8;
	}

	.ts-room {
		position: relative;
		z-index: 1;
		max-width: 32rem;
		margin: 0 auto;
		padding: 4.5rem 0.75rem 1.55rem;
	}

	.ts-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.9rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 2;
		transform-origin: 50% 100%;
	}

	.ts-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ts-bunny.hop {
		animation: od-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.ts-shelf {
		position: relative;
		max-width: 28rem;
		margin: 0 auto;
		padding: 0.55rem 0.55rem 0;
		border: 0.22rem solid #c9995f;
		border-bottom: 0;
		border-radius: 1rem 1rem 0.2rem 0.2rem;
		background: linear-gradient(#f9e8cc, #edd3ab);
		box-shadow:
			0 0.5rem 1rem rgba(120, 80, 35, 0.15),
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.5);
	}

	.ts-toys {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.5rem;
		height: 2.45rem;
		padding: 0 0.45rem;
		margin-bottom: 0.35rem;
		position: relative;
		z-index: 2;
	}

	.ts-plant {
		position: relative;
		width: 2.3rem;
		height: 2.4rem;
	}

	.ts-pot {
		position: absolute;
		left: 0.5rem;
		bottom: 0;
		width: 1.3rem;
		height: 0.95rem;
		border-radius: 0.15rem 0.15rem 0.5rem 0.5rem;
		background: linear-gradient(#e09b6c, #c97a4d);
		border: 0.1rem solid #a9623a;
	}

	.ts-leaf {
		position: absolute;
		left: 0.95rem;
		bottom: 0.8rem;
		width: 0.62rem;
		height: 1.3rem;
		border-radius: 50%;
		background: #5da85f;
		border: 0.08rem solid #4a8c4c;
		transform-origin: 50% 100%;
	}

	.ts-leaf.l1 {
		transform: rotate(-30deg);
	}

	.ts-leaf.l2 {
		transform: rotate(2deg) scale(1.12);
		background: #6cb86c;
	}

	.ts-leaf.l3 {
		transform: rotate(34deg);
	}

	.ts-blocks {
		position: relative;
		width: 2.4rem;
		height: 2.2rem;
	}

	.ts-blocks i {
		position: absolute;
		bottom: 0;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.22rem;
		border: 0.1rem solid rgba(74, 44, 42, 0.25);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.35);
	}

	.ts-blocks .b1 {
		left: 0;
		background: #e4574f;
	}

	.ts-blocks .b2 {
		left: 1.15rem;
		background: #5aa9e6;
	}

	.ts-blocks .b3 {
		left: 0.59rem;
		bottom: 1.05rem;
		background: #f2c230;
	}

	.ts-ball {
		width: 1.75rem;
		height: 1.75rem;
		margin-bottom: 0.2rem;
		border-radius: 50%;
		border: 0.16rem solid #fffdf7;
		background: radial-gradient(
			circle at 34% 30%,
			#ffd0cc 0 12%,
			#e4574f 14% 45%,
			#fff7ec 47% 68%,
			#5aa9e6 70%
		);
		box-shadow: 0 0.15rem 0.3rem rgba(90, 55, 20, 0.2);
	}

	.ts-books {
		position: relative;
		width: 2.7rem;
		height: 1.25rem;
	}

	.ts-books i {
		position: absolute;
		left: 0;
		height: 0.5rem;
		border-radius: 0.14rem;
		border: 0.08rem solid rgba(74, 44, 42, 0.25);
	}

	.ts-books i:nth-child(1) {
		bottom: 0;
		width: 2.7rem;
		background: #9b7ed9;
	}

	.ts-books i:nth-child(2) {
		bottom: 0.5rem;
		left: 0.22rem;
		width: 2.2rem;
		background: #5da85f;
	}

	.ts-tiles {
		position: relative;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.42rem;
		align-items: end;
		padding: 0 0.15rem;
		z-index: 1;
	}

	.ts-card {
		z-index: 1;
		width: 100%;
		min-height: 2.75rem;
		padding: 0.32rem 0.26rem 0.36rem;
		border-radius: 0.75rem 0.75rem 0.35rem 0.35rem;
		border: 0.22rem solid #b97c42;
		background: linear-gradient(#f7dfb7 0%, #ebc68f 55%, #d8a765 100%);
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 248, 230, 0.6),
			0 0.25rem 0.45rem rgba(90, 55, 20, 0.2);
	}

	.ts-card:hover:not(:disabled) {
		transform: translateY(-0.12rem);
	}

	.ts-card .od-art {
		width: 100%;
		aspect-ratio: 1;
		padding: 0.16rem;
		border-radius: 0.55rem;
		border: 2px solid #ead6b4;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.ts-card.good {
		animation: od-tile-lift 660ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.ts-plank {
		height: 0.85rem;
		margin: 0 -0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(#b97c42, #935b29);
		box-shadow:
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.25),
			inset 0 0.14rem 0 rgba(255, 220, 170, 0.35);
	}

	/* ── Done panel ──────────────────────────────────────────────────────── */
	.od-done {
		position: relative;
		text-align: center;
		padding: 1.15rem 0.75rem 1.25rem;
	}

	.od-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
		box-sizing: border-box;
	}

	.od-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.od-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.od-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.od-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.od-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.od-finish {
		margin: 0 0 0.5rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	/* ── Keyframes ───────────────────────────────────────────────────────── */
	@keyframes od-hint-pulse {
		from {
			box-shadow:
				0 0 0 0.24rem #f5a623,
				0 0 0 0.46rem rgba(245, 166, 35, 0.24),
				0 0.4rem 0.75rem rgba(140, 90, 20, 0.18);
		}
		to {
			box-shadow:
				0 0 0 0.3rem #f5a623,
				0 0 0 0.68rem rgba(245, 166, 35, 0.42),
				0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		}
	}

	@keyframes od-match-glow {
		from {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.52rem rgba(245, 166, 35, 0.28),
				0 0.45rem 0.8rem rgba(140, 90, 20, 0.18);
		}
		to {
			box-shadow:
				0 0 0 0.32rem #f5a623,
				0 0 0 0.72rem rgba(245, 166, 35, 0.42),
				0 0.55rem 0.95rem rgba(140, 90, 20, 0.22);
		}
	}

	@keyframes od-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes od-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	@keyframes od-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-2deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(2deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-1.5deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1deg);
		}
	}

	@keyframes od-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.65rem) rotate(-5deg) scale(1.05);
		}
		65% {
			transform: translateY(0.05rem) rotate(4deg);
		}
	}

	@keyframes od-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes od-mobile-sway {
		from {
			rotate: -3.5deg;
		}
		to {
			rotate: 3.5deg;
		}
	}

	@keyframes od-tile-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.58rem) scale(1.05) rotate(2deg);
		}
		100% {
			transform: translateY(-0.32rem) scale(1.02);
		}
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.od-prompt {
			font-size: 1.32rem;
		}

		.od-helper {
			font-size: 0.84rem;
		}

		.ts-room {
			padding: 4.2rem 0.55rem 1.45rem;
		}

		.ts-bunny {
			top: 0.45rem;
			left: 0.65rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.ts-window {
			top: 0.65rem;
			right: 0.65rem;
			width: 3.5rem;
			height: 3rem;
		}

		.ts-moon-mobile {
			display: none;
		}

		.ts-shelf {
			padding: 0.5rem 0.5rem 0;
		}

		.ts-toys {
			padding: 0 0.35rem;
		}

		.ts-tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.75rem 0.6rem;
			max-width: 17rem;
			margin: 0 auto;
			padding: 0 0.15rem 0.15rem;
		}

		.ts-tiles::before {
			content: '';
			position: absolute;
			left: -0.3rem;
			right: -0.3rem;
			top: 50%;
			height: 0.55rem;
			z-index: 0;
			border-radius: 0.25rem;
			background: linear-gradient(#b97c42, #935b29);
			box-shadow: 0 0.2rem 0.35rem rgba(80, 45, 15, 0.22);
			transform: translateY(-50%);
		}

		.ts-card {
			padding: 0.5rem 0.45rem 0.42rem;
		}

		.ts-plank {
			margin: 0 -0.5rem;
		}

		.od-done {
			padding: 1rem 0.5rem 1.1rem;
		}

		.od-win-art {
			width: 9.6rem;
		}

		.od-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.od-stage *,
		.od-stage *::before,
		.od-stage *::after {
			transition-duration: 0s !important;
		}

		.od-pips .od-pip,
		.od-card,
		.od-same,
		.od-burst,
		.od-spark,
		.od-win-art,
		.od-win-cue {
			transition-duration: 0s !important;
			animation: none !important;
		}

		.od-stage :global(.idle-bob),
		.od-stage :global(.idle-sway),
		.ts-window-sun,
		.ts-moon-mobile,
		.ts-bunny.hop,
		.ts-card,
		.od-card,
		.od-same {
			animation: none !important;
		}

		.od-burst {
			display: none !important;
		}

		.ts-card.good {
			transform: none;
		}
	}
</style>
