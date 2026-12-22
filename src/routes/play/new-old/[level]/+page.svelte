<script lang="ts">
	/**
	 * New or old — Sunny storefront (round-2 A).
	 * A bright morning toy shop: red roof cap, striped awning and swaying
	 * valance, drifting clouds, a hanging sign, a bunny shopkeeper in an apron,
	 * a pendant lamp, pedestal, bushes and cobbles. The round's toy sits on the
	 * pedestal inside the display window and the two hanging New / Old price
	 * tags wait below in the round's option order. Drag a price tag up onto the
	 * shop window (the tag lifts, a honey drop ring lights the window and the
	 * toy shrinks ready) or just tap the tag. The correct tag fills honey with
	 * green border, 6 sparks fly, Bunny and the toy hop, the window glows with
	 * a ✓ and localized "Yes!" holds for 1040 ms while the current honey pip
	 * waits empty, then fills and the round advances (or the win card shows).
	 * A wrong tag wobbles coral with localized "Try again!" for a 900 ms lock
	 * that ignores taps (misses counted, no fail state). Hints arrive after
	 * 20 s idle or "? Help": stage 1 explains the hint, stage 2 highlights the
	 * answer tag.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_NEW_OLD_LEVEL,
		NEW_OLD_ROUNDS,
		getNewOldLevel,
		pickRounds,
		type NewOldId,
		type NewOldRound
	} from '#lib/new-old.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const VALANCE = Array.from({ length: 10 }, (_, index) => index);

	let rounds = $state<NewOldRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: NEW_OLD_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<NewOldId | null>(null);
	let wrongValue = $state<NewOldId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	// ── Drag state ───────────────────────────────────────────────────────────
	let dragKind = $state<'tag' | null>(null);
	let dragOption = $state<NewOldId | null>(null);
	let dragActive = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dropHover = $state<'window' | null>(null);
	let dragStartX = 0;
	let dragStartY = 0;
	let activePointerId: number | null = null;
	let ignoreClickUntil = 0;
	let swallowNextClick = false;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getNewOldLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);
	const swHot = $derived(dragActive && dragKind === 'tag' && dropHover === 'window');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/new-old', { locale }));
	const nextHref = $derived(localizeHref(`/play/new-old/${levelNumber + 1}`, { locale }));

	function labelFor(value: NewOldId): string {
		return value === 'new' ? m.newold_new() : m.newold_old();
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

	function canPlay(): boolean {
		return alive && !won && rounds !== null && current !== null && feedback === null;
	}

	function cancelDrag(): void {
		dragKind = null;
		dragOption = null;
		dragActive = false;
		dragX = 0;
		dragY = 0;
		dropHover = null;
		activePointerId = null;
	}

	function resetDrag(): void {
		if (dragKind !== null) {
			swallowNextClick = true;
			ignoreClickUntil = Date.now() + 400;
		}
		cancelDrag();
	}

	function startRound(): void {
		clearRoundTimers();
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		cancelDrag();
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		resetDrag();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: NEW_OLD_ROUNDS }, () => false);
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
		pips = Array.from({ length: NEW_OLD_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['new-old'].cleared, levelNumber);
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

	function answer(option: NewOldId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= NEW_OLD_ROUNDS;
		if (option === current.answer) {
			clearRoundTimers();
			picked = option;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			// The current honey pip waits empty through the 1040 ms hold, then
			// fills as the round advances (or the win card shows).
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
					clearLevel(progress, 'new-old', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = option;
			wrongValue = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	function handleClick(option: NewOldId): void {
		if (Date.now() < ignoreClickUntil) return;
		answer(option);
	}

	// ── Pointer drag: hanging price tag → shop window ────────────────────────
	function startDrag(event: PointerEvent, option: NewOldId): void {
		if (!canPlay()) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		swallowNextClick = false;
		dragKind = 'tag';
		dragOption = option;
		dragActive = false;
		dragX = 0;
		dragY = 0;
		dropHover = null;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		activePointerId = event.pointerId;
	}

	function pointIn(rect: DOMRect | null, x: number, y: number, pad = 12): boolean {
		return (
			!!rect &&
			x >= rect.left - pad &&
			x <= rect.right + pad &&
			y >= rect.top - pad &&
			y <= rect.bottom + pad
		);
	}

	function onPointerMove(event: PointerEvent): void {
		if (!dragKind || !dragOption) return;
		if (activePointerId !== null && event.pointerId !== activePointerId) return;
		const dx = event.clientX - dragStartX;
		const dy = event.clientY - dragStartY;
		if (!dragActive) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			if (!canPlay()) {
				cancelDrag();
				return;
			}
			dragActive = true;
		}
		dragX = dx;
		dragY = dy;
		const windowEl = document.querySelector('.sw-window');
		dropHover = pointIn(
			windowEl ? windowEl.getBoundingClientRect() : null,
			event.clientX,
			event.clientY,
			14
		)
			? 'window'
			: null;
	}

	function finishDrag(event: PointerEvent, cancelled = false): void {
		if (!dragKind || !dragOption) return;
		if (activePointerId !== null && event.pointerId !== activePointerId) return;
		const option = dragOption;
		const wasActive = dragActive;
		const hover = dropHover;
		cancelDrag();
		if (wasActive) ignoreClickUntil = Date.now() + 350;
		if (!wasActive || cancelled) return;
		// Dropped on the window → answer. Dropped anywhere else → calm drop-away.
		if (hover === 'window') answer(option);
	}

	function onPointerUp(event: PointerEvent): void {
		if (swallowNextClick) {
			swallowNextClick = false;
			ignoreClickUntil = Date.now() + 400;
		}
		finishDrag(event, false);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (swallowNextClick) {
			swallowNextClick = false;
			ignoreClickUntil = Date.now() + 400;
		}
		finishDrag(event, true);
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && dragKind !== null) {
			cancelDrag();
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		cancelDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.newold_name()}</title>
</svelte:head>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onKeydown}
/>

{#snippet sparks()}
	<span class="sw-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sw-prompt">…</p>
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
		{/if}

		{#if !won && current}
			<div class="sw-wrap" class:reduced>
				<p class="sw-prompt">{m.newold_prompt()}</p>
				<p class="sw-helper">{m.newold_shop_hint()}</p>
				<div class="pips sw-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip sw-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="sw-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-drag={dragActive && dragKind === 'tag' ? 'tag' : ''}
						data-drag-option={dragKind === 'tag' && dragOption ? dragOption : ''}
						data-drag-hover={dragActive && dragKind === 'tag' ? (dropHover ?? '') : ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="sw-scene" aria-hidden="true">
							<span class="sw-sky"></span>
							<span class="sw-sun"><LumiSun size="2.7rem" /></span>
							<span class="sw-cloud sw-cloud-1"></span>
							<span class="sw-cloud sw-cloud-2"></span>
							<span class="sw-cloud sw-cloud-3"></span>
						</div>
						<div class="sw-shop">
							<span class="sw-roof" aria-hidden="true"></span>
							<span class="sw-awning" aria-hidden="true"></span>
							<span class="sw-valance" aria-hidden="true">
								{#each VALANCE as scallop (scallop)}
									<i></i>
								{/each}
							</span>
							<span class="sw-sign" aria-hidden="true">
								<span class="sw-sign-chain"></span>
								<span class="sw-sign-board">
									<span class="sw-sign-star">✦</span>
									<span class="sw-sign-face">{m.newold_new()} · {m.newold_old()}</span>
								</span>
							</span>
							<div class="sw-bunny" class:hop={correct} aria-hidden="true">
								<span class="sw-bunny-shadow"></span>
								<BunnyFace emotion="happy" i={roundIndex} />
								<span class="sw-bunny-apron"></span>
							</div>
							<div
								class="sw-window"
								class:hot={swHot}
								class:good={correct}
								data-drop="window"
								aria-hidden="true"
							>
								<span class="sw-paper"></span>
								<span class="sw-pendant">
									<i class="sw-pendant-cord"></i>
									<i class="sw-pendant-shade"></i>
									<i class="sw-pendant-glow"></i>
								</span>
								<span class="sw-shelf"></span>
								<span class="sw-drop-ring"></span>
								<span class="sw-pedestal"></span>
								<div class="sw-item" class:hop={correct} class:shrink={swHot}>
									<BatchSceneArt game="new-old" scene={current.scene} />
								</div>
								<span class="sw-glass"></span>
								<span class="sw-glint sw-glint-1"></span>
								<span class="sw-glint sw-glint-2"></span>
								{#if correct}
									<span class="sw-window-check">✓</span>
								{/if}
							</div>
							<span class="sw-sill" aria-hidden="true"></span>
							<span class="sw-step" aria-hidden="true"></span>
							<span class="sw-bush sw-bush-1" aria-hidden="true"></span>
							<span class="sw-bush sw-bush-2" aria-hidden="true"></span>
						</div>
						<span class="sw-pavement" aria-hidden="true"></span>
						<div class="sw-tags" role="group" aria-label={m.newold_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrongPick = wrongActive && picked === option}
								{@const hinted = hintValue === option}
								{@const dragging = dragKind === 'tag' && dragOption === option}
								<button
									type="button"
									class="sw-tag"
									class:good={chosen}
									class:wrong={wrongPick}
									class:hint={hinted}
									class:lifted={dragging && dragActive}
									data-option={option}
									data-index={index}
									data-drag="tag"
									data-hint={hinted ? 'true' : 'false'}
									style={dragging ? `--dx:${dragX}px; --dy:${dragY}px;` : undefined}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onpointerdown={(event) => startDrag(event, option)}
									onclick={() => handleClick(option)}
								>
									<span class="sw-tag-string" aria-hidden="true"></span>
									<span class="sw-tag-hole" aria-hidden="true"></span>
									<span class="sw-tag-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="sw-tag-check" aria-hidden="true">✓</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback sw-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box sw-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.newold_shop_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="sw-wrap" class:reduced>
				<div
					class="sw-stage sw-done"
					data-variant="A"
					data-phase="done"
					data-board={NEW_OLD_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="sw-win-art" aria-hidden="true">
							<span class="sw-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="sw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="sw-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_NEW_OLD_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_NEW_OLD_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<p class="sw-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.sw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sw-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.sw-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.sw-pips .sw-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sw-pips .sw-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.sw-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sw-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage ─────────────────────────────────────────────────────────────── */
	.sw-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6c896;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background: linear-gradient(180deg, #7cc5f2 0%, #b5e2fb 24%, #fff0d2 50%, #ffd9a8 100%);
		padding: 0.5rem 0.7rem 0.9rem;
	}

	.sw-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.sw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.sw-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 88% 8%, rgba(255, 240, 170, 0.7), transparent 32%),
			linear-gradient(180deg, transparent 52%, rgba(180, 120, 60, 0.14));
	}

	.sw-sun {
		position: absolute;
		top: 0.5rem;
		left: 1.1rem;
		z-index: 1;
		filter: drop-shadow(0 0 0.7rem rgba(255, 224, 130, 0.85));
	}

	.sw-sun :global(.lumi-sun-rays) {
		animation: sw-sun-spin 16s linear infinite;
	}

	@keyframes sw-sun-spin {
		from {
			rotate: 0deg;
		}
		to {
			rotate: 360deg;
		}
	}

	.sw-cloud {
		position: absolute;
		z-index: 1;
		height: 1.1rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.18rem 0.35rem rgba(90, 140, 190, 0.16);
		animation: sw-cloud-drift 15s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.sw-cloud::before,
	.sw-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.sw-cloud::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 18%;
		bottom: 20%;
	}

	.sw-cloud::after {
		width: 1.05rem;
		height: 1.05rem;
		right: 18%;
		bottom: 28%;
	}

	.sw-cloud-1 {
		top: 2.1rem;
		left: 20%;
		width: 4.4rem;
	}

	.sw-cloud-2 {
		top: 1.5rem;
		right: 24%;
		width: 3.5rem;
		height: 0.9rem;
		animation-delay: -5s;
		animation-duration: 18s;
		opacity: 0.9;
	}

	.sw-cloud-3 {
		top: 3.3rem;
		left: 46%;
		width: 2.8rem;
		height: 0.75rem;
		animation-delay: -9s;
		animation-duration: 13s;
		opacity: 0.8;
	}

	@keyframes sw-cloud-drift {
		from {
			translate: -0.5rem 0;
		}
		to {
			translate: 0.7rem 0;
		}
	}

	.sw-shop {
		position: relative;
		z-index: 2;
		margin: 2.2rem 0 0;
		padding: 2.4rem 1rem 1.2rem;
		border-radius: 1.3rem 1.3rem 0.7rem 0.7rem;
		border: 3px solid #e0b074;
		background:
			repeating-linear-gradient(180deg, rgba(190, 130, 70, 0.09) 0 2px, transparent 2px 1.35rem),
			linear-gradient(180deg, #fff6e4 0%, #ffebcc 58%, #ffe0b6 100%);
		box-shadow:
			0 0.42rem 0 #c98f4d,
			0 0.75rem 1.3rem rgba(110, 65, 25, 0.28),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
	}

	.sw-roof {
		position: absolute;
		top: -0.82rem;
		left: -0.42rem;
		right: -0.42rem;
		height: 1.05rem;
		z-index: 6;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #f0655c, #cc423b 65%, #a8332e);
		border: 2px solid #8f2a26;
		box-shadow:
			0 0.16rem 0.3rem rgba(90, 40, 20, 0.28),
			inset 0 0.14rem 0 rgba(255, 200, 190, 0.5);
	}

	.sw-awning {
		position: absolute;
		top: 0.18rem;
		left: -0.36rem;
		right: -0.36rem;
		height: 1.6rem;
		z-index: 5;
		border-radius: 0.7rem 0.7rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 1.5rem, #fff7ec 1.5rem 3rem);
		border: 2px solid rgba(160, 100, 35, 0.35);
		box-shadow:
			inset 0 -0.34rem 0.4rem rgba(140, 85, 25, 0.22),
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.55),
			0 0.26rem 0.5rem rgba(110, 65, 25, 0.25);
	}

	.sw-valance {
		position: absolute;
		top: 1.72rem;
		left: -0.36rem;
		right: -0.36rem;
		z-index: 5;
		display: flex;
		height: 0.72rem;
	}

	.sw-valance i {
		flex: 1;
		height: 0.72rem;
		border-radius: 0 0 999px 999px;
		background: #f5a623;
		border: 1px solid rgba(160, 100, 35, 0.28);
		border-top: none;
		box-shadow: 0 0.14rem 0.22rem rgba(110, 65, 25, 0.18);
	}

	.sw-valance i:nth-child(2n) {
		background: #fff7ec;
	}

	.sw-sign {
		position: absolute;
		top: 2.55rem;
		right: 0.7rem;
		z-index: 6;
		animation: sw-sign-sway 3.6s ease-in-out infinite;
		transform-origin: 50% -1.15rem;
	}

	.sw-sign-chain {
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 2px;
		height: 1.1rem;
		background: #a67a4c;
		box-shadow:
			0.55rem 0 0 #a67a4c,
			-0.55rem 0 0 #a67a4c;
		transform: translateX(-50%);
	}

	.sw-sign-board {
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.22rem 0.58rem 0.24rem;
		border-radius: 0.5rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fffcf4, #ffeac8);
		box-shadow:
			0 0.18rem 0 #b97c42,
			0 0.34rem 0.55rem rgba(110, 65, 25, 0.22);
	}

	.sw-sign-star {
		color: #f5a623;
		font-size: 0.72rem;
		line-height: 1;
	}

	.sw-sign-face {
		display: block;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8f5a1e;
		white-space: nowrap;
	}

	@keyframes sw-sign-sway {
		0%,
		100% {
			rotate: -3.5deg;
		}
		50% {
			rotate: 3.5deg;
		}
	}

	.sw-bunny {
		position: absolute;
		top: 3.15rem;
		left: 0.85rem;
		z-index: 6;
		width: 4.2rem;
		height: 4.2rem;
	}

	.sw-bunny :global(svg) {
		display: block;
		position: relative;
		z-index: 2;
		width: 100%;
		height: 100%;
	}

	.sw-bunny.hop {
		animation: sw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-bunny-hop {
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

	.sw-bunny-shadow {
		position: absolute;
		left: 50%;
		bottom: -0.2rem;
		width: 3.2rem;
		height: 0.65rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(120, 70, 25, 0.22);
		filter: blur(2px);
	}

	.sw-bunny-apron {
		position: absolute;
		left: 50%;
		bottom: -0.05rem;
		z-index: 3;
		width: 2.2rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffaf0, #ffe0ae);
		border: 2px solid #d9a363;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8),
			0 0.12rem 0.2rem rgba(110, 65, 25, 0.25);
		pointer-events: none;
	}

	.sw-bunny-apron::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.28rem;
		width: 0.6rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.3rem 0.3rem;
		background: #f5a623;
		opacity: 0.85;
	}

	.sw-window {
		position: relative;
		z-index: 3;
		width: min(23rem, 100%);
		height: 11.4rem;
		margin: 2.95rem auto 0;
		border-radius: 1.55rem 1.55rem 1rem 1rem;
		border: 0.34rem solid #c98f4d;
		background: #ffeccd;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 244, 220, 0.6),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.sw-paper {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: 1.2rem 1.2rem 0.65rem 0.65rem;
		overflow: hidden;
		background:
			linear-gradient(180deg, rgba(255, 253, 247, 0.88), rgba(255, 230, 192, 0.5)),
			repeating-linear-gradient(90deg, #ffe6c2 0 1.25rem, #fff3dd 1.25rem 2.5rem);
		box-shadow:
			inset 0 0.5rem 0.9rem rgba(150, 95, 40, 0.22),
			inset 0 -1.4rem 1.6rem -0.9rem rgba(190, 120, 50, 0.3);
	}

	.sw-paper::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.9rem;
		height: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.sw-pendant {
		position: absolute;
		top: 0;
		left: 50%;
		z-index: 2;
		width: 3rem;
		height: 2.8rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.sw-pendant-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.75rem;
		background: #8a5726;
		transform: translateX(-50%);
	}

	.sw-pendant-shade {
		position: absolute;
		left: 50%;
		top: 0.65rem;
		width: 1.6rem;
		height: 0.72rem;
		margin-left: -0.8rem;
		border-radius: 0.8rem 0.8rem 0.22rem 0.22rem;
		background: linear-gradient(180deg, #f8b84a, #d9821c);
		border: 2px solid #b4651a;
		box-shadow: 0 0.12rem 0.25rem rgba(110, 65, 25, 0.3);
	}

	.sw-pendant-glow {
		position: absolute;
		left: 50%;
		top: 1.3rem;
		width: 2.6rem;
		height: 3rem;
		margin-left: -1.3rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 20%,
			rgba(255, 224, 120, 0.8),
			rgba(255, 224, 120, 0) 70%
		);
		animation: sw-glow-pulse 3.2s ease-in-out infinite;
	}

	@keyframes sw-glow-pulse {
		0%,
		100% {
			opacity: 0.75;
			scale: 0.96;
		}
		50% {
			opacity: 1;
			scale: 1.06;
		}
	}

	.sw-shelf {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		bottom: 2.35rem;
		z-index: 2;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.sw-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0;
		z-index: 3;
		width: 10.4rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #f8cd8b, #dd9a4e 60%, #c27f36);
		box-shadow:
			0 0.18rem 0 #9a642c,
			inset 0 0.14rem 0 rgba(255, 240, 210, 0.65);
	}

	.sw-pedestal::before {
		content: '';
		position: absolute;
		left: -0.35rem;
		right: -0.35rem;
		top: -0.16rem;
		height: 0.4rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffe0b0, #e8b271);
		box-shadow: 0 0.1rem 0 rgba(120, 70, 25, 0.3);
	}

	.sw-item {
		position: absolute;
		left: calc(50% - 4.4rem);
		bottom: 1.2rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 7.4rem;
		transform-origin: 50% 90%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(110, 65, 20, 0.3));
		transition: transform 160ms ease;
	}

	.sw-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sw-item.hop {
		animation: sw-item-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-item-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.68rem) scale(1.08) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
	}

	.sw-item.shrink {
		transform: scale(0.93) translateY(-0.1rem);
	}

	.sw-glass {
		position: absolute;
		inset: 0;
		z-index: 5;
		border-radius: 1.15rem 1.15rem 0.62rem 0.62rem;
		pointer-events: none;
		background: linear-gradient(
			118deg,
			rgba(255, 255, 255, 0.55) 0 13%,
			transparent 13% 22%,
			rgba(255, 255, 255, 0.28) 22% 27%,
			transparent 27% 100%
		);
		box-shadow: inset 0 0 0 0.14rem rgba(255, 255, 255, 0.35);
	}

	.sw-glint {
		position: absolute;
		z-index: 6;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 2px;
		background: #fff8d8;
		box-shadow: 0 0 0.6rem #ffe08a;
		rotate: 45deg;
		animation: sw-twinkle 2.6s ease-in-out infinite;
		pointer-events: none;
	}

	.sw-glint-1 {
		top: 2.7rem;
		left: 21%;
	}

	.sw-glint-2 {
		top: 5.6rem;
		right: 15%;
		animation-delay: -1.3s;
	}

	@keyframes sw-twinkle {
		0%,
		100% {
			opacity: 0.3;
			scale: 0.75;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	.sw-drop-ring {
		position: absolute;
		inset: 0.42rem;
		z-index: 7;
		border-radius: 1rem;
		border: 0.22rem dashed #f5a623;
		opacity: 0;
		scale: 0.96;
		box-shadow: inset 0 0 1.4rem rgba(245, 166, 35, 0.35);
		pointer-events: none;
		transition:
			opacity 160ms ease,
			scale 160ms ease;
	}

	.sw-window.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 1.5rem 0.2rem rgba(245, 166, 35, 0.55),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
	}

	.sw-window.hot .sw-drop-ring {
		opacity: 1;
		scale: 1;
		animation: sw-ring-pulse 0.9s ease-in-out infinite;
	}

	@keyframes sw-ring-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}

	.sw-window.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0 1.8rem 0.3rem rgba(255, 214, 110, 0.65),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
	}

	.sw-window-check {
		position: absolute;
		top: -0.72rem;
		right: -0.55rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.18rem 0.4rem rgba(40, 80, 40, 0.35);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-check-pop {
		from {
			opacity: 0;
			scale: 0.5;
			rotate: -14deg;
		}
		to {
			opacity: 1;
			scale: 1;
			rotate: 0deg;
		}
	}

	.sw-sill {
		position: relative;
		z-index: 5;
		display: block;
		width: min(25.2rem, 106%);
		height: 0.72rem;
		margin: -0.3rem auto 0;
		border-radius: 0.45rem;
		border: 2px solid #9a642c;
		background: linear-gradient(180deg, #e8b271, #c48745);
		box-shadow:
			0 0.22rem 0 #8a5726,
			0 0.4rem 0.6rem rgba(90, 55, 20, 0.25);
	}

	.sw-sill::before,
	.sw-sill::after {
		content: '';
		position: absolute;
		top: 100%;
		width: 0.55rem;
		height: 0.72rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(180deg, #b07436, #8a5726);
	}

	.sw-sill::before {
		left: 9%;
	}

	.sw-sill::after {
		right: 9%;
	}

	.sw-bush {
		position: absolute;
		bottom: 0.15rem;
		z-index: 4;
		width: 3.3rem;
		height: 2rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: radial-gradient(circle at 30% 35%, #8fd07b, #5da85f 55%, #3f8446);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.35),
			0 0.16rem 0 #356f3b;
	}

	.sw-bush::before {
		content: '';
		position: absolute;
		left: -0.6rem;
		bottom: 0;
		width: 1.6rem;
		height: 1.35rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: inherit;
	}

	.sw-bush::after {
		content: '';
		position: absolute;
		right: -0.6rem;
		bottom: 0;
		width: 1.5rem;
		height: 1.2rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: inherit;
	}

	.sw-bush-1 {
		left: -0.25rem;
	}

	.sw-bush-2 {
		right: -0.25rem;
		width: 2.7rem;
		height: 1.7rem;
	}

	.sw-step {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.36rem;
		height: 0.4rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e3bd8d, #c79a63);
		box-shadow: 0 0.14rem 0 #a67a4c;
	}

	.sw-pavement {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		height: 8.2rem;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(214, 168, 112, 0) 0%,
			#e2c59e 18%,
			#d4b085 60%,
			#c49a6c 100%
		);
	}

	.sw-pavement::before {
		content: '';
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(120, 80, 40, 0.12) 1px, transparent 1px),
			linear-gradient(90deg, rgba(120, 80, 40, 0.1) 1px, transparent 1px);
		background-size: 2.6rem 1.5rem;
	}

	/* ── Hanging price tags ────────────────────────────────────────────────── */
	.sw-tags {
		position: relative;
		z-index: 7;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.1rem;
		max-width: 25rem;
		margin: 2.2rem auto 0;
		padding: 0 0.15rem;
	}

	.sw-tag {
		--tilt: 0deg;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 4.5rem;
		padding: 0.55rem 1rem 0.6rem 2.15rem;
		border-radius: 0.75rem 1.2rem 1.2rem 0.75rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fffbf2 0%, #ffeac8 62%, #ffdfae 100%);
		color: #7a4a12;
		font: inherit;
		cursor: grab;
		touch-action: none;
		will-change: transform;
		rotate: var(--tilt);
		-webkit-tap-highlight-color: transparent;
		box-shadow:
			0 0.26rem 0 #b97c42,
			0 0.45rem 0.8rem rgba(120, 70, 20, 0.22),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.75);
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			rotate 180ms ease;
	}

	.sw-tag::before {
		content: '';
		position: absolute;
		inset: 0.3rem;
		border-radius: 0.5rem 0.95rem 0.95rem 0.5rem;
		border: 1.5px dashed rgba(185, 124, 66, 0.42);
		pointer-events: none;
	}

	.sw-tag:nth-child(1) {
		--tilt: -1.6deg;
	}

	.sw-tag:nth-child(2) {
		--tilt: 1.6deg;
	}

	.sw-tag:not(.lifted):hover:not(:disabled),
	.sw-tag:not(.lifted):focus-visible {
		transform: translateY(-0.3rem) scale(1.025);
		rotate: 0deg;
		border-color: #f5a623;
		box-shadow:
			0 0.36rem 0 #c98a2c,
			0 0.62rem 1rem rgba(120, 70, 20, 0.28),
			0 0 0 0.2rem rgba(245, 166, 35, 0.3);
	}

	.sw-tag:not(.lifted):active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.985);
		box-shadow:
			0 0.1rem 0 #b97c42,
			0 0.2rem 0.35rem rgba(120, 70, 20, 0.2);
	}

	.sw-tag:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sw-tag:disabled {
		cursor: default;
		opacity: 1;
	}

	.sw-tag.lifted {
		z-index: 30;
		cursor: grabbing;
		transition: none;
		rotate: 0deg;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(-3deg) scale(1.06);
		border-color: #f5a623;
		box-shadow:
			0 0.7rem 1.3rem rgba(90, 55, 20, 0.35),
			0 0 0 0.22rem rgba(245, 166, 35, 0.55);
		pointer-events: none;
	}

	.sw-tag.lifted .sw-tag-string {
		opacity: 0;
	}

	.sw-tag-string {
		position: absolute;
		left: 1.02rem;
		top: -2.2rem;
		width: 3px;
		height: 2.2rem;
		border-radius: 2px;
		background: linear-gradient(180deg, #b98a5a, #8a5f34);
		pointer-events: none;
		transition: opacity 140ms ease;
	}

	.sw-tag-string::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		top: 0.3rem;
		width: 2px;
		height: calc(100% - 0.3rem);
		background: #a0703f;
		transform-origin: top;
		rotate: 12deg;
	}

	.sw-tag-hole {
		position: absolute;
		left: 0.62rem;
		top: 50%;
		z-index: 2;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		transform: translateY(-50%);
		background: #f7e3c2;
		box-shadow:
			inset 0 0.09rem 0.16rem rgba(120, 70, 20, 0.45),
			0 0 0 2px rgba(255, 255, 255, 0.55);
		pointer-events: none;
	}

	.sw-tag-word {
		position: relative;
		z-index: 2;
		padding-left: 0.25rem;
		font-size: 1.45rem;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
	}

	.sw-tag.good {
		z-index: 10;
		border-color: #5fae62;
		background: linear-gradient(180deg, #fff3d0, #f8ca62 62%, #f0b545 100%);
		color: #6b3f0c;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
		animation: sw-tag-good 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-tag.good .sw-tag-hole {
		background: #fff7e0;
	}

	.sw-tag.wrong {
		z-index: 10;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #fde1de);
		color: #b93a34;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: sw-wobble 420ms ease-in-out 1;
	}

	.sw-tag.hint {
		z-index: 9;
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(120, 70, 20, 0.25);
		animation: sw-hint-pulse 1s ease-in-out infinite;
	}

	.sw-tag.hint .sw-tag-word {
		color: #2d6b32;
	}

	@keyframes sw-tag-good {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.62rem) rotate(-4deg) scale(1.07);
		}
		65% {
			transform: translateY(0.05rem) rotate(3deg) scale(1.02);
		}
		100% {
			transform: translateY(-0.14rem) rotate(-1deg) scale(1.035);
		}
	}

	@keyframes sw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes sw-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: translateY(-0.06rem) scale(1.025);
		}
	}

	.sw-tag-check {
		position: absolute;
		top: -0.6rem;
		right: -0.5rem;
		z-index: 12;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.16rem 0.35rem rgba(40, 80, 40, 0.3);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 14;
		pointer-events: none;
	}

	.sw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: sw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sw-spark-fly {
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

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.sw-done .win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.sw-win-art {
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
		animation: sw-check-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.sw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sw-done .win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.sw-done .win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.sw-done .win .cheer {
		color: var(--coral);
		font-weight: 800;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.sw-prompt {
			font-size: 1.45rem;
		}

		.sw-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.sw-stage {
			padding: 0.3rem 0.45rem 0.7rem;
			border-radius: 1.15rem;
		}

		.sw-sun {
			top: 0.35rem;
			left: 0.7rem;
		}

		.sw-sun :global(.lumi-sun) {
			width: 2rem !important;
			height: 2rem !important;
		}

		.sw-cloud-1 {
			top: 1.5rem;
			left: 24%;
			width: 3.4rem;
			height: 0.85rem;
		}

		.sw-cloud-2 {
			top: 1rem;
			right: 17%;
			width: 2.7rem;
			height: 0.7rem;
		}

		.sw-cloud-3 {
			display: none;
		}

		.sw-shop {
			margin-top: 1.9rem;
			padding: 2.05rem 0.55rem 0.95rem;
			border-radius: 1.05rem 1.05rem 0.6rem 0.6rem;
			border-width: 2px;
		}

		.sw-roof {
			top: -0.62rem;
			left: -0.3rem;
			right: -0.3rem;
			height: 0.82rem;
		}

		.sw-awning {
			top: 0.14rem;
			left: -0.26rem;
			right: -0.26rem;
			height: 1.3rem;
			background: repeating-linear-gradient(90deg, #f5a623 0 1.2rem, #fff7ec 1.2rem 2.4rem);
		}

		.sw-valance {
			top: 1.4rem;
			left: -0.26rem;
			right: -0.26rem;
			height: 0.6rem;
		}

		.sw-valance i {
			height: 0.6rem;
		}

		.sw-bunny {
			top: 1.62rem;
			left: 0.4rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.sw-bunny-apron {
			width: 1.55rem;
			height: 1rem;
			border-width: 1.5px;
		}

		.sw-bunny-apron::after {
			bottom: 0.18rem;
			width: 0.42rem;
			height: 0.3rem;
		}

		.sw-bunny-shadow {
			width: 2.2rem;
			height: 0.45rem;
		}

		.sw-sign {
			top: 1.82rem;
			right: 0.45rem;
		}

		.sw-sign-board {
			padding: 0.14rem 0.38rem 0.16rem;
			gap: 0.18rem;
		}

		.sw-sign-star {
			font-size: 0.56rem;
		}

		.sw-sign-face {
			font-size: 0.48rem;
			letter-spacing: 0.03em;
		}

		.sw-sign-chain {
			top: -0.8rem;
			height: 0.8rem;
			box-shadow:
				0.38rem 0 0 #a67a4c,
				-0.38rem 0 0 #a67a4c;
		}

		.sw-window {
			width: 100%;
			height: 8.6rem;
			margin-top: 3.9rem;
			border-width: 0.26rem;
			border-radius: 1.05rem 1.05rem 0.75rem 0.75rem;
		}

		.sw-paper {
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.sw-paper::after {
			bottom: 1.5rem;
		}

		.sw-pendant {
			height: 2.1rem;
		}

		.sw-pendant-shade {
			top: 0.5rem;
			width: 1.25rem;
			height: 0.56rem;
			margin-left: -0.625rem;
		}

		.sw-pendant-glow {
			top: 1rem;
			width: 2rem;
			height: 2.2rem;
			margin-left: -1rem;
		}

		.sw-shelf {
			left: 0.5rem;
			right: 0.5rem;
			bottom: 1.8rem;
			height: 0.24rem;
		}

		.sw-pedestal {
			width: 7.9rem;
			height: 1.12rem;
			border-radius: 0.4rem 0.4rem 0.25rem 0.25rem;
		}

		.sw-item {
			left: calc(50% - 3.3rem);
			bottom: 0.9rem;
			width: 6.6rem;
			height: 5.6rem;
		}

		.sw-glint-1 {
			top: 2.1rem;
			left: 18%;
		}

		.sw-glint-2 {
			top: 4.1rem;
			right: 12%;
		}

		.sw-sill {
			width: 106%;
			height: 0.58rem;
		}

		.sw-bush {
			width: 2.3rem;
			height: 1.45rem;
		}

		.sw-bush-1 {
			left: 0.05rem;
		}

		.sw-bush-1::before {
			left: -0.3rem;
		}

		.sw-bush-2 {
			right: 0.05rem;
			width: 1.9rem;
			height: 1.25rem;
		}

		.sw-bush-2::after {
			right: -0.3rem;
			width: 1.1rem;
			height: 0.9rem;
		}

		.sw-pavement {
			height: 6.6rem;
		}

		.sw-tags {
			gap: 0.6rem;
			margin-top: 1.85rem;
			padding: 0 0.05rem;
		}

		.sw-tag {
			min-height: 3.7rem;
			padding: 0.4rem 0.45rem 0.45rem 1.6rem;
			border-radius: 0.6rem 1rem 1rem 0.6rem;
		}

		.sw-tag-string {
			left: 0.78rem;
			top: -1.85rem;
			height: 1.85rem;
		}

		.sw-tag-hole {
			left: 0.42rem;
			width: 0.55rem;
			height: 0.55rem;
		}

		.sw-tag-word {
			font-size: 1.12rem;
			padding-left: 0.1rem;
		}

		.sw-tag-check {
			top: -0.5rem;
			right: -0.4rem;
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.8rem;
		}

		.sw-window-check {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.82rem;
			top: -0.55rem;
			right: -0.4rem;
		}

		.sw-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.sw-done .win h2 {
			font-size: 1.7rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.sw-wrap.reduced :global(*),
	.sw-wrap.reduced :global(*::before),
	.sw-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.sw-wrap.reduced .sw-burst {
		display: none !important;
	}

	.sw-wrap.reduced .sw-tag.good,
	.sw-wrap.reduced .sw-tag.wrong,
	.sw-wrap.reduced .sw-tag.hint,
	.sw-wrap.reduced .sw-bunny.hop,
	.sw-wrap.reduced .sw-item.hop {
		transform: none !important;
	}

	.sw-wrap.reduced .sw-tag.lifted {
		transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.03);
	}

	@media (prefers-reduced-motion: reduce) {
		.sw-burst {
			display: none !important;
		}

		.sw-tag.good,
		.sw-tag.wrong,
		.sw-tag.hint,
		.sw-bunny.hop,
		.sw-item.hop {
			animation: none !important;
			transform: none !important;
		}

		.sw-tag.lifted {
			transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.03);
		}
	}
</style>
