<script lang="ts">
	/**
	 * Recycle sort — Meadow morning tap.
	 * A bright morning meadow sorting station with a high sun, drifting clouds,
	 * picket fence, hills, trees, flowers, butterflies and Bunny as park helper.
	 * Look at the item, then tap the big floor bin that matches it (or drag the
	 * item onto a bin). A right bin gets a honey ring with the lid popped, six
	 * sparks, a Bunny hop, localized "Yes!" and a 1040 ms hold: the item drops
	 * toward its bin, the current honey pip waits empty through the hold, then
	 * fills and the round advances (or the win card shows). A wrong bin wobbles
	 * coral and locks taps for 900 ms with localized "Try again!" (misses
	 * counted, no fail state). Hints arrive after 20 s idle or with "? Help":
	 * stage 1 explains how to sort, stage 2 honey-highlights the matching bin.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		ITEM_BIN,
		MAX_RECYCLE_LEVEL,
		RECYCLE_ROUNDS,
		getRecycleLevel,
		pickRounds,
		type BinId,
		type RecycleRound
	} from '#lib/recycle-sort.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import RecycleArt from '#lib/components/RecycleArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 10;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<RecycleRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: RECYCLE_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BinId | null>(null);
	let wrongValue = $state<BinId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	// Drag state (pointer events on the item, window move/up/cancel).
	let dragging = $state(false);
	let hoverBin = $state<BinId | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let dragMoved = false;
	let dragStartX = 0;
	let dragStartY = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getRecycleLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? ITEM_BIN[current.item] : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/recycle-sort', { locale }));
	const nextHref = $derived(localizeHref(`/play/recycle-sort/${levelNumber + 1}`, { locale }));

	function labelFor(value: BinId): string {
		if (value === 'paper') return m.recycle_paper();
		if (value === 'plastic') return m.recycle_plastic();
		return m.recycle_trash();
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

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function resetDrag(): void {
		pointerId = -1;
		dragMoved = false;
		dragging = false;
		hoverBin = null;
		ghost = null;
	}

	function binAtPoint(x: number, y: number): BinId | null {
		if (typeof document === 'undefined') return null;
		for (const el of document.querySelectorAll('.mg-stage .mg-option')) {
			const r = el.getBoundingClientRect();
			if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) {
				const bin = el.getAttribute('data-bin');
				if (bin === 'paper' || bin === 'plastic' || bin === 'trash') return bin;
			}
		}
		return null;
	}

	function itemPointerDown(event: PointerEvent): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		dragMoved = false;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragging = false;
		hoverBin = null;
		ghost = null;
	}

	function itemPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!dragMoved) {
			if (Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) < DRAG_THRESHOLD) {
				return;
			}
			dragMoved = true;
			dragging = true;
			playSfx('tap');
		}
		ghost = { x: event.clientX, y: event.clientY };
		hoverBin = binAtPoint(event.clientX, event.clientY);
	}

	function itemPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const moved = dragMoved;
		const target = binAtPoint(event.clientX, event.clientY) ?? hoverBin;
		resetDrag();
		if (moved && target) answer(target);
	}

	function itemPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}

	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && pointerId !== -1) resetDrag();
	}

	function startRound(): void {
		clearRoundTimers();
		resetDrag();
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		resetDrag();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: RECYCLE_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		resetDrag();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: RECYCLE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['recycle-sort'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: BinId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!current.options.includes(value)) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= (rounds?.length ?? RECYCLE_ROUNDS);
		if (value === current.answer) {
			clearRoundTimers();
			resetDrag();
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'recycle-sort', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			resetDrag();
			misses += 1;
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
				poke();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks()}
	<span class="rx-burst mg-burst" aria-hidden="true" data-burst>
		{#each SPARKS as spark, index (index)}
			<i
				class="rx-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.recycle_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="mg-prompt">…</p>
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
		class="card mg-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 class="mg-title">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current && rounds}
			<div class="rx-wrap" class:reduced>
				{#if !won}
					<p class="mg-prompt">{m.recycle_prompt()}</p>
					<p class="mg-helper">{m.recycle_meadow_hint()}</p>
					<div class="pips mg-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pip mg-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
				{/if}

				{#key roundIndex}
					<div
						class="rx-stage mg-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-phase={phase}
						data-board={boardNumber}
						data-level={levelNumber}
						data-item={won ? '' : current.item}
						data-answer={won ? '' : current.answer}
						data-options={current.options.join(',')}
						data-choice={won ? '' : (picked ?? '')}
						data-feedback={won ? '' : (feedback ?? '')}
						data-dragging={dragging ? 'true' : 'false'}
						data-hover-bin={hoverBin ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#if won}
							{#if !reduced}
								<Confetti />
							{/if}
							<div class="win mg-win">
								<div class="mg-win-art" aria-hidden="true">
									<span class="mg-win-cue"><FruitArt fruit="apple" i={0} /></span>
									<span class="mg-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
								</div>
								<h2>{m.levelComplete()}</h2>
								<p class="cheer">{m.cheer()}</p>
								<div class="mg-win-stars" aria-hidden="true">
									<span>★</span><span>★</span><span>★</span>
								</div>
								{#if levelNumber >= MAX_RECYCLE_LEVEL}
									<p class="mg-finish">{m.finishGame()}</p>
								{/if}
								<div class="actions">
									{#if levelNumber < MAX_RECYCLE_LEVEL}
										<a class="btn" href={nextHref}>{m.nextLevel()}</a>
									{/if}
									<button class="btn secondary" type="button" onclick={startLevel}>
										{m.replay()}
									</button>
									<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
								</div>
							</div>
						{:else}
							<div class="rx-scene mg-scene" aria-hidden="true">
								<span class="mg-sun"></span>
								<span class="mg-cloud mg-cloud-1"></span>
								<span class="mg-cloud mg-cloud-2"></span>
								<span class="mg-cloud mg-cloud-3"></span>
								<span class="mg-hill mg-hill-1"></span>
								<span class="mg-hill mg-hill-2"></span>
								<span class="mg-fence"></span>
								<span class="mg-grass"></span>
								<span class="mg-tree mg-tree-1">
									<i class="mg-canopy"></i><i class="mg-trunk"></i>
								</span>
								<span class="mg-tree mg-tree-2">
									<i class="mg-canopy"></i><i class="mg-trunk"></i>
								</span>
								<span class="mg-flower mg-flower-1"></span>
								<span class="mg-flower mg-flower-2"></span>
								<span class="mg-flower mg-flower-3"></span>
								<span class="mg-flower mg-flower-4"></span>
								<span class="mg-butterfly mg-butterfly-1"></span>
								<span class="mg-butterfly mg-butterfly-2"></span>
							</div>
							<div class="rx-bunny mg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div
								class="rx-item mg-item"
								class:dragging
								data-item={current.item}
								data-drag-source="item"
								data-dragging={dragging ? 'true' : 'false'}
								role="img"
								aria-label={m.recycle_desc()}
								onpointerdown={itemPointerDown}
							>
								<RecycleArt item={current.item} dropBin={correct ? current.answer : null} />
								<span class="mg-drag-cue" aria-hidden="true"><i></i><i></i><i></i></span>
							</div>
							<div
								class="rx-options mg-options"
								role="group"
								aria-label={m.recycle_prompt()}
								style={`--opt-count:${current.options.length}`}
							>
								{#each current.options as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const bad = wrongActive && option === wrongValue}
									{@const hot = dragging && hoverBin === option}
									{@const hinted = hintValue === option}
									<button
										type="button"
										class="rx-option mg-option"
										class:good={chosen}
										class:wrong={bad}
										class:hot
										class:hint={hinted}
										data-bin={option}
										data-index={index}
										data-hot={hot ? 'true' : 'false'}
										data-selected={picked === option ? 'true' : 'false'}
										data-correct={option === current.answer ? 'true' : 'false'}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="rx-shape mg-shape" aria-hidden="true">
											<span class="mg-lid"></span>
											<span class="mg-body"></span>
										</span>
										<span class="rx-option-word mg-option-word">{labelFor(option)}</span>
										{#if chosen && !reduced}
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{/key}

				{#if !won}
					<p
						class="feedback mg-feedback"
						class:good={correct}
						class:retry={wrongActive}
						data-feedback={feedback ?? ''}
						aria-live="polite"
					>
						{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box mg-hint" data-hint-stage={stage}>
							{#if stage === 1}
								{m.recycle_meadow_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="mg-prompt">…</p>
		{/if}
	</div>
{/if}

{#if dragging && ghost && current && !won}
	<div
		class="rx-ghost"
		class:reduced
		data-ghost-item={current.item}
		style={`left:${ghost.x}px; top:${ghost.y}px;`}
		aria-hidden="true"
	>
		<RecycleArt item={current.item} />
	</div>
{/if}

<svelte:window
	onpointermove={itemPointerMove}
	onpointerup={itemPointerUp}
	onpointercancel={itemPointerCancel}
	onkeydown={onWindowKeydown}
/>

<style>
	.rx-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.mg-title {
		margin: 0;
		font-size: 1.8rem;
	}

	.mg-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.mg-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
	}

	.mg-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.mg-pips .mg-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.mg-pips .mg-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.mg-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.mg-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + options ──────────────────────────────────────────── */
	.rx-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.35rem;
		border: 2.5px solid #a5d2e8;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		transition: box-shadow 160ms ease;
	}

	.rx-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.52);
	}

	.rx-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.42);
	}

	.rx-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.rx-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.rx-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(var(--opt-count, 3), minmax(0, 1fr));
		gap: clamp(0.32rem, 1.5vw, 0.65rem);
		width: 100%;
		max-width: 37rem;
		margin: 0.7rem auto 0;
		align-items: end;
	}

	.rx-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.32rem;
		min-width: 0;
		min-height: 8.4rem;
		padding: 0.55rem 0.35rem 0.6rem;
		border: 2px solid #e6d3b4;
		border-radius: 1.25rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease,
			opacity 180ms ease,
			background-color 180ms ease;
	}

	.rx-option:hover:not(:disabled) {
		transform: translateY(-4px);
		box-shadow: 0 0.55rem 1rem rgba(90, 60, 25, 0.18);
	}

	.rx-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.rx-option:active:not(:disabled) {
		transform: translateY(-1px) scale(0.985);
	}

	.rx-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.rx-option.hot,
	.rx-option.hot:not(:disabled):hover {
		transform: translateY(-0.35rem) scale(1.04);
		box-shadow:
			0 0 0 0.22rem #ffd66e,
			0 0 0 0.46rem rgba(255, 214, 110, 0.38),
			0 0.7rem 1.2rem rgba(120, 70, 10, 0.25);
	}

	.rx-option.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: rx-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rx-option.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.26);
		animation: rx-wobble 420ms ease-in-out 1;
	}

	.rx-option.hint {
		z-index: 5;
		border-color: #f5a623;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.4rem 0.8rem rgba(40, 90, 45, 0.18);
		animation: rx-hint-pulse 1s ease-in-out infinite;
	}

	.rx-option-word {
		position: relative;
		z-index: 2;
		display: block;
		max-width: 100%;
		font-size: clamp(0.88rem, 2.3vw, 1.08rem);
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.rx-shape {
		position: relative;
		display: block;
		flex: none;
		pointer-events: none;
	}

	.rx-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.rx-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: rx-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.rx-spark:nth-child(2n) {
		background: #ffd166;
	}

	.rx-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.rx-spark:nth-child(4n) {
		background: #9fd8ff;
	}

	/* ── Item source + bunny + ghost ─────────────────────────────────────── */
	.rx-item {
		position: relative;
		z-index: 4;
		display: block;
		width: fit-content;
		max-width: 100%;
		margin: 0.4rem auto 0;
		padding: 0.3rem 0.55rem 0.1rem;
		border-radius: 1.45rem;
		border: 2px solid #f1dfc5;
		background: rgba(255, 253, 247, 0.95);
		color: var(--ink);
		font: inherit;
		box-shadow: 0 0.45rem 1rem rgba(60, 80, 40, 0.18);
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			opacity 180ms ease,
			border-color 180ms ease;
	}

	.rx-item :global(.recycle-art-wrap) {
		margin: 0 auto;
	}

	.rx-item:hover {
		transform: translateY(-2px);
	}

	.rx-item:active {
		cursor: grabbing;
	}

	.rx-item.dragging {
		opacity: 0.35;
		cursor: grabbing;
	}

	.rx-item.dragging:hover {
		transform: none;
	}

	.rx-bunny {
		position: absolute;
		z-index: 3;
		pointer-events: none;
	}

	.rx-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rx-bunny.hop {
		animation: rx-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.rx-ghost {
		position: fixed;
		z-index: 300;
		width: 3.8rem;
		height: 3.8rem;
		overflow: hidden;
		border-radius: 50%;
		border: 2px solid #f5a623;
		background: rgba(255, 253, 247, 0.96);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.25),
			0 0.7rem 1.3rem rgba(40, 25, 10, 0.32);
		transform: translate(-50%, -55%) rotate(-5deg);
		pointer-events: none;
	}

	.rx-ghost :global(.recycle-art-wrap) {
		position: absolute;
		left: 50%;
		top: -0.12rem;
		margin: 0;
		transform: translateX(-50%) scale(1.02);
		transform-origin: 50% 10%;
	}

	/* ── Meadow morning tap (mg-) ────────────────────────────────────────── */
	.mg-card {
		overflow: hidden;
	}

	.mg-stage {
		background: linear-gradient(
			180deg,
			#7cc8ff 0%,
			#a9deff 24%,
			#dff3ff 42%,
			#c8ebc4 54%,
			#93d078 68%,
			#6bb35a 100%
		);
		border-color: #a5d2e8;
		padding: 0.4rem 0.6rem 0.85rem;
	}

	.mg-sun {
		position: absolute;
		top: 0.85rem;
		right: 17%;
		width: 4rem;
		height: 4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6bf, #ffd84f 58%, #f5a623);
		box-shadow:
			0 0 0 0.55rem rgba(255, 232, 140, 0.35),
			0 0 2.4rem 0.5rem rgba(255, 214, 90, 0.65);
		animation: rx-sun-pulse 4s ease-in-out infinite;
	}

	.mg-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			1.3rem 0.35rem 0 -0.18rem #ffffff,
			-1.2rem 0.38rem 0 -0.28rem #ffffff,
			0.2rem -0.4rem 0 -0.25rem #ffffff;
		animation: rx-cloud-drift 11s ease-in-out infinite alternate;
	}

	.mg-cloud-1 {
		top: 1.1rem;
		left: 21%;
	}

	.mg-cloud-2 {
		top: 2.5rem;
		left: 47%;
		width: 3.1rem;
		height: 0.86rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.mg-cloud-3 {
		top: 0.7rem;
		right: 32%;
		width: 2.6rem;
		height: 0.76rem;
		opacity: 0.8;
		animation-duration: 16s;
		animation-delay: -4s;
	}

	.mg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.mg-hill-1 {
		top: 2.9rem;
		left: -8%;
		width: 64%;
		height: 4.4rem;
		background: linear-gradient(180deg, #b6e08f, #96cc74);
	}

	.mg-hill-2 {
		top: 2.4rem;
		right: -10%;
		width: 70%;
		height: 4.8rem;
		background: linear-gradient(180deg, #a3d77d, #84bf66);
	}

	.mg-fence {
		position: absolute;
		top: 5.55rem;
		left: 8%;
		right: 8%;
		height: 1.05rem;
		background: repeating-linear-gradient(90deg, #fff8ea 0 0.36rem, transparent 0.36rem 0.82rem);
		border-radius: 0.3rem 0.3rem 0 0;
		opacity: 0.92;
	}

	.mg-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.34rem;
		height: 0.24rem;
		background: #f5e2c4;
		box-shadow: 0 0.3rem 0 #e7cda8;
	}

	.mg-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.2rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.08) 0 0.22rem,
				transparent 0.22rem 1.1rem
			),
			linear-gradient(180deg, #8fce72, #6bb35a 60%, #5a9f4d);
	}

	.mg-tree {
		position: absolute;
		top: 2rem;
		width: 3.4rem;
		height: 5.2rem;
		z-index: 1;
	}

	.mg-tree-1 {
		left: 7.5rem;
	}

	.mg-tree-2 {
		right: 7rem;
		top: 2.35rem;
		transform: scale(0.86);
	}

	.mg-canopy {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.3rem;
		height: 3.1rem;
		margin-left: -1.65rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #a6e08b, #5da85f 72%);
		box-shadow:
			0.95rem 0.6rem 0 -0.5rem #6ab66a,
			-0.9rem 0.65rem 0 -0.45rem #6ab66a,
			0 -0.25rem 0 -0.3rem #8fd07a;
		transform-origin: 50% 100%;
		animation: rx-tree-sway 3.6s ease-in-out infinite;
	}

	.mg-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.56rem;
		height: 2.5rem;
		margin-left: -0.28rem;
		border-radius: 0.24rem;
		background: linear-gradient(90deg, #b9824a, #8f5c2b);
	}

	.mg-flower {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.46rem 0 0 -0.13rem #ffffff,
			-0.46rem 0 0 -0.13rem #ffffff,
			0 0.46rem 0 -0.13rem #ffffff,
			0 -0.46rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.mg-flower-1 {
		left: 0.8rem;
		bottom: 0.7rem;
	}

	.mg-flower-2 {
		right: 0.9rem;
		bottom: 0.85rem;
	}

	.mg-flower-3 {
		top: 6.05rem;
		right: 28%;
	}

	.mg-flower-4 {
		top: 6.55rem;
		left: 31%;
		transform: scale(0.84);
	}

	.mg-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.5rem;
		animation: rx-butterfly 4.4s ease-in-out infinite alternate;
	}

	.mg-butterfly::before,
	.mg-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.5rem;
		border-radius: 60% 60% 50% 50%;
		background: #ffe27a;
		box-shadow: 0 0 0.25rem rgba(255, 226, 122, 0.7);
	}

	.mg-butterfly::before {
		left: -0.32rem;
		transform: rotate(-18deg);
		background: #ffb36b;
	}

	.mg-butterfly::after {
		right: -0.32rem;
		transform: rotate(18deg);
	}

	.mg-butterfly-1 {
		left: 28%;
		top: 4.5rem;
	}

	.mg-butterfly-2 {
		right: 26%;
		top: 3.9rem;
		animation-duration: 5.4s;
		animation-delay: -2s;
	}

	.mg-bunny {
		top: 1rem;
		left: 1.15rem;
		width: 4.6rem;
		height: 4.6rem;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(40, 80, 40, 0.28));
	}

	.mg-item {
		margin-top: 5.4rem;
		border-color: #d9ecc9;
		background: linear-gradient(180deg, rgba(255, 254, 249, 0.97), rgba(240, 250, 232, 0.95));
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.55rem 1.15rem rgba(40, 90, 50, 0.24);
	}

	.mg-drag-cue {
		position: absolute;
		right: 0.55rem;
		top: 0.5rem;
		display: flex;
		gap: 0.14rem;
		padding: 0.2rem 0.28rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.92);
		box-shadow: 0 0.1rem 0.28rem rgba(60, 80, 40, 0.2);
	}

	.mg-drag-cue i {
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #7aa86a;
	}

	.mg-options {
		margin-top: 0.75rem;
	}

	.mg-option {
		min-height: 8.6rem;
		border-color: #c4e0bc;
		background: linear-gradient(180deg, #fffef9, #ecf8e2);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			0 0.4rem 0.7rem rgba(40, 90, 45, 0.14);
	}

	.mg-shape {
		width: 5rem;
		height: 4.6rem;
	}

	.mg-lid {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		width: 5.5rem;
		height: 0.85rem;
		margin-left: -2.75rem;
		border-radius: 0.42rem;
		background: linear-gradient(180deg, #d5e2ea, #a9bccb);
		box-shadow:
			0 0.1rem 0 rgba(40, 70, 50, 0.25),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55);
		transform-origin: 7% 100%;
		transition: transform 200ms ease;
	}

	.mg-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 1.5rem;
		height: 0.32rem;
		margin-left: -0.75rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: inherit;
		border-top: 2px solid rgba(255, 255, 255, 0.45);
	}

	.mg-lid::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		bottom: -0.14rem;
		height: 0.16rem;
		border-radius: 0.1rem;
		background: rgba(30, 60, 40, 0.22);
	}

	.mg-body {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		top: 1.06rem;
		bottom: 0;
		border-radius: 0.32rem 0.32rem 0.8rem 0.8rem;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.34),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.14),
			0 0.4rem 0.6rem rgba(30, 60, 30, 0.24);
		transition: box-shadow 200ms ease;
	}

	.mg-body::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.55rem;
		height: 42%;
		border-radius: 0.22rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.2) 0 0.16rem,
			transparent 0.16rem 0.58rem
		);
	}

	.mg-body::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.36rem;
		width: 4.1rem;
		height: 0.5rem;
		margin-left: -2.05rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(30, 70, 35, 0.32), transparent 70%);
	}

	.mg-option[data-bin='paper'] .mg-body {
		background: linear-gradient(180deg, #5aa9e6 0%, #3f8cc9 100%);
	}

	.mg-option[data-bin='plastic'] .mg-body {
		background: linear-gradient(180deg, #f5c453 0%, #dea32b 100%);
	}

	.mg-option[data-bin='trash'] .mg-body {
		background: linear-gradient(180deg, #8b8b8b 0%, #666666 100%);
	}

	.mg-option[data-bin='paper'] .mg-lid {
		background: linear-gradient(180deg, #82c1f2, #4f97d6);
	}

	.mg-option[data-bin='plastic'] .mg-lid {
		background: linear-gradient(180deg, #ffd97a, #e9b23c);
	}

	.mg-option[data-bin='trash'] .mg-lid {
		background: linear-gradient(180deg, #a6a6a6, #7c7c7c);
	}

	.mg-option-word {
		color: #1f4a2a;
	}

	.mg-option.good .mg-lid {
		transform: rotate(-30deg) translateY(-0.14rem);
	}

	.mg-option.good .mg-body {
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.32rem 0 rgba(0, 0, 0, 0.12),
			0 0 0.95rem rgba(245, 166, 35, 0.7);
	}

	.mg-option.hot .mg-lid,
	.mg-option.hint .mg-lid {
		transform: rotate(-24deg) translateY(-0.1rem);
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.mg-win {
		position: relative;
		z-index: 3;
		padding: 1rem 0.7rem 1.2rem;
	}

	.mg-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.mg-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mg-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mg-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.mg-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.mg-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.mg-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.mg-win .cheer {
		margin: 0 0 0.6rem;
	}

	.mg-finish {
		margin: 0 0 0.5rem;
		font-weight: 700;
	}

	/* ── Keyframes ───────────────────────────────────────────────────────── */
	@keyframes rx-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes rx-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes rx-tree-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes rx-butterfly {
		from {
			transform: translate(-0.5rem, 0.15rem) rotate(-8deg);
		}
		to {
			transform: translate(0.7rem, -0.35rem) rotate(8deg);
		}
	}

	@keyframes rx-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.02);
		}
	}

	@keyframes rx-wobble {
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

	@keyframes rx-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes rx-spark-fly {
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

	@keyframes rx-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.mg-card {
			padding: 0.65rem 0.7rem;
		}

		.mg-title {
			font-size: 1.45rem;
		}

		.mg-card .help-btn {
			min-height: 2.75rem;
			padding: 0.35rem 1.1rem;
			font-size: 1.05rem;
		}

		.mg-prompt {
			margin: 0.2rem 0 0;
			font-size: 1.25rem;
		}

		.mg-helper {
			margin: 0.3rem auto 0;
			padding: 0.25rem 0.6rem;
			font-size: 0.72rem;
			line-height: 1.25;
			border-radius: 0.9rem;
		}

		.mg-pips {
			margin: 0.3rem 0 0.35rem;
		}

		.mg-feedback {
			min-height: 1.35rem;
			margin: 0.25rem 0 0.05rem;
			font-size: 1.1rem;
		}

		.rx-stage {
			border-radius: 1.15rem;
		}

		.rx-item {
			padding: 0.2rem 0.4rem 0.05rem;
			border-radius: 1.2rem;
		}

		.rx-option {
			min-height: 7.7rem;
			padding: 0.42rem 0.2rem 0.48rem;
			gap: 0.24rem;
			border-radius: 0.95rem;
		}

		.rx-option-word {
			font-size: 0.8rem;
		}

		.rx-bunny {
			width: 3.2rem;
			height: 3.2rem;
		}

		.mg-stage {
			padding: 0.25rem 0.35rem 0.4rem;
		}

		.mg-sun {
			top: 0.55rem;
			right: 19%;
			width: 2.6rem;
			height: 2.6rem;
		}

		.mg-cloud-1 {
			top: 0.9rem;
			left: 26%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.mg-cloud-2 {
			top: 2rem;
			left: 48%;
			width: 2.3rem;
			height: 0.68rem;
		}

		.mg-cloud-3 {
			top: 0.6rem;
			right: 30%;
			width: 2rem;
			height: 0.62rem;
		}

		.mg-hill-1 {
			top: 2.3rem;
			height: 3.3rem;
		}

		.mg-hill-2 {
			top: 2rem;
			height: 3.6rem;
		}

		.mg-fence {
			top: 4.55rem;
			height: 0.85rem;
		}

		.mg-grass {
			top: 5.1rem;
		}

		.mg-tree {
			top: 1.6rem;
			transform: scale(0.8);
		}

		.mg-tree-1 {
			left: 5.4rem;
		}

		.mg-tree-2 {
			right: 5rem;
			top: 1.85rem;
			transform: scale(0.68);
		}

		.mg-flower-3 {
			top: 4.95rem;
		}

		.mg-flower-4 {
			top: 5.35rem;
		}

		.mg-butterfly-1 {
			left: 30%;
			top: 3.7rem;
		}

		.mg-butterfly-2 {
			right: 28%;
			top: 3.2rem;
		}

		.mg-bunny {
			top: 0.8rem;
			left: 0.5rem;
		}

		.mg-item {
			margin-top: 3.2rem;
		}

		.mg-item :global(.recycle-art-wrap) {
			zoom: 0.65;
		}

		.mg-options {
			margin-top: 0.4rem;
		}

		.mg-option {
			min-height: 6rem;
			padding: 0.3rem 0.18rem 0.35rem;
		}

		.mg-shape {
			width: 4.15rem;
			height: 3.9rem;
		}

		.mg-lid {
			width: 4.6rem;
			height: 0.7rem;
			margin-left: -2.3rem;
			top: 0.1rem;
		}

		.mg-body {
			left: 0.22rem;
			right: 0.22rem;
			top: 0.88rem;
		}

		.mg-body::after {
			width: 3.4rem;
			margin-left: -1.7rem;
		}

		.mg-drag-cue {
			right: 0.35rem;
			top: 0.35rem;
		}

		.mg-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.mg-win h2 {
			font-size: 1.6rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	.rx-wrap.reduced :global(*),
	.rx-wrap.reduced :global(*::before),
	.rx-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.rx-wrap.reduced .rx-burst {
		display: none !important;
	}

	.rx-wrap.reduced .rx-option.good,
	.rx-wrap.reduced .rx-option.wrong,
	.rx-wrap.reduced .rx-option.hot,
	.rx-wrap.reduced .rx-option.hint,
	.rx-wrap.reduced .rx-item,
	.rx-wrap.reduced .rx-bunny.hop,
	.rx-wrap.reduced .mg-option.good .mg-lid,
	.rx-wrap.reduced .mg-option.hot .mg-lid,
	.rx-wrap.reduced .mg-option.hint .mg-lid {
		transform: none !important;
	}

	.rx-ghost.reduced {
		transform: none !important;
		margin-left: -1.9rem;
		margin-top: -2.1rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.rx-wrap :global(*),
		.rx-wrap :global(*::before),
		.rx-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.rx-burst {
			display: none !important;
		}

		.rx-option.good,
		.rx-option.wrong,
		.rx-option.hot,
		.rx-option.hint,
		.rx-item,
		.rx-bunny.hop,
		.rx-ghost,
		.mg-option.good .mg-lid,
		.mg-option.hot .mg-lid,
		.mg-option.hint .mg-lid {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
