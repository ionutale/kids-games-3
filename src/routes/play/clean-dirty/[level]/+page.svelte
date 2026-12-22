<script lang="ts">
	/**
	 * Clean or dirty — Golden-morning yard.
	 * A sunlit late-morning yard with a glowing sun, drifting clouds, rolling
	 * hills, a white picket fence, four swaying linens on a clothesline,
	 * wildflowers, butterflies, a soap bucket and Bunny beside a wooden bench.
	 * The picture card lifts on hover and can be dragged as a honey-ringed
	 * ghost onto either open wicker basket — or just tap a basket. A right
	 * answer turns the basket honey-ringed (with a tick, 6 sparks and a bunny
	 * hop) and holds for 1040 ms while the current pip waits empty, then fills
	 * and advances (or shows the win card). A wrong basket wobbles coral and
	 * locks the choices for 900 ms with "Try again!" (misses counted, no fail
	 * state). Hints arrive after 20 s idle or "? Help": stage 1 explains the
	 * picture in the sunlit yard, stage 2 honey-highlights the answer basket.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_CLEAN_DIRTY_LEVEL,
		CLEAN_DIRTY_ROUNDS,
		getCleanDirtyLevel,
		pickRounds,
		type CleanDirtyId,
		type CleanDirtyRound
	} from '#lib/clean-dirty.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_START_PX = 8;
	const SNAP_MS = 260;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CLOUDS = [1, 2, 3];
	const CLOTHS = [1, 2, 3, 4];
	const PEGS = [1, 2, 3, 4];
	const FLOWERS = [1, 2, 3];
	const BUTTERFLIES = [1, 2];

	type DragState = {
		active: boolean;
		x: number;
		y: number;
		startX: number;
		startY: number;
		hover: number | null;
		pointerId: number;
	};

	let rounds = $state<CleanDirtyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: CLEAN_DIRTY_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<CleanDirtyId | null>(null);
	let wrongValue = $state<CleanDirtyId | null>(null);
	let drag = $state<DragState | null>(null);
	let pressing = $state(false);
	let snapBack = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let snapTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getCleanDirtyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);
	const dragDx = $derived(drag ? drag.x - drag.startX : 0);
	const dragTarget = $derived(drag?.active ? drag.hover : null);
	const dragTilt = $derived(Math.max(-14, Math.min(14, dragDx * 0.12)));
	const dropValue = $derived(
		current !== null && drag?.active && dragTarget !== null
			? (current.options[dragTarget] ?? null)
			: null
	);
	const helperState = $derived(
		correct ? 'good' : wrongActive ? 'retry' : drag?.active ? 'drag' : 'idle'
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/clean-dirty', { locale }));
	const nextHref = $derived(localizeHref(`/play/clean-dirty/${levelNumber + 1}`, { locale }));

	function labelFor(value: CleanDirtyId): string {
		return value === 'clean' ? m.cleandirty_clean() : m.cleandirty_dirty();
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
	function clearSnapTimer(): void {
		if (snapTimer) {
			clearTimeout(snapTimer);
			snapTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
		clearSnapTimer();
	}

	function cancelDrag(): void {
		drag = null;
		pressing = false;
	}
	function resetDrag(): void {
		cancelDrag();
		clearSnapTimer();
		snapBack = false;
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
		picked = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetDrag();
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: CLEAN_DIRTY_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		resetDrag();
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: CLEAN_DIRTY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['clean-dirty'].cleared, levelNumber);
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

	function answer(value: CleanDirtyId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		clearWrongTimer();
		clearHoldTimer();
		const round = current;
		const last = roundIndex + 1 >= rounds.length;
		if (value === round.answer) {
			clearRoundTimers();
			resetDrag();
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundIndex ? true : done));
				feedback = null;
				picked = null;
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'clean-dirty', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex += 1;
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
			}, WRONG_MS);
		}
	}

	// ── Drag the picture card onto a basket (tap baskets directly too) ─────
	function basketAt(x: number, y: number): number | null {
		if (typeof document === 'undefined') return null;
		const els = [...document.querySelectorAll<HTMLElement>('.cd-option')];
		for (let i = 0; i < els.length; i++) {
			const r = els[i].getBoundingClientRect();
			const pad = 14;
			if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
				const index = Number(els[i].dataset.index ?? i);
				return Number.isInteger(index) ? index : i;
			}
		}
		return null;
	}

	function onCardPointerDown(event: PointerEvent): void {
		if (!alive || won || feedback !== null || drag !== null || current === null) return;
		if (!event.isPrimary) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		clearSnapTimer();
		snapBack = false;
		pressing = true;
		const x = event.clientX;
		const y = event.clientY;
		drag = { active: false, x, y, startX: x, startY: y, hover: null, pointerId: event.pointerId };
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active && Math.hypot(dx, dy) < DRAG_START_PX) return;
		if (!drag.active) pressing = false;
		drag = {
			...drag,
			active: true,
			x: event.clientX,
			y: event.clientY,
			hover: basketAt(event.clientX, event.clientY)
		};
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const finished = drag;
		drag = null;
		pressing = false;
		if (!finished.active) return;
		const index = basketAt(event.clientX, event.clientY) ?? finished.hover;
		if (index === null) {
			clearSnapTimer();
			snapBack = true;
			snapTimer = setTimeout(() => {
				snapTimer = null;
				if (alive) snapBack = false;
			}, SNAP_MS);
			return;
		}
		const option = current?.options[index];
		if (option) answer(option);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		cancelDrag();
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag !== null) {
			event.preventDefault();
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.cleandirty_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="cd-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="cd-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pictureCard()}
	<div
		class="cd-scene-card wa-card"
		class:good={correct}
		class:wrong={wrongActive}
		class:pressing
		class:dragging={drag?.active ?? false}
		class:snap={snapBack}
		role="img"
		aria-label={`${m.cleandirty_prompt()} (${current?.scene ?? ''})`}
		data-card="wa"
		data-draggable="true"
		onpointerdown={onCardPointerDown}
	>
		<div class="cd-scene-art" aria-hidden="true">
			{#if current}
				<BatchSceneArt game="clean-dirty" scene={current.scene} />
			{/if}
		</div>
		<span class="cd-card-grip" aria-hidden="true">
			<i></i><i></i><i></i><i></i><i></i><i></i>
		</span>
		{#if correct}
			<span class="cd-card-check" aria-hidden="true">✓</span>
		{/if}
	</div>
{/snippet}

{#snippet bunny()}
	<div class="cd-bunny wa-bunny" class:hop={correct} aria-hidden="true">
		<span class="cd-bunny-ring"></span>
		<BunnyFace emotion="happy" i={roundIndex} />
	</div>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="cd-prompt">…</p>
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
	<div class="card cd-card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<div class="cd-wrap" class:reduced>
				<div class="cd-ask">
					<p class="cd-prompt">{m.cleandirty_prompt()}</p>
					<div class="pips cd-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pip cd-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
					<p class="cd-hint">{m.cleandirty_hint()}</p>
				</div>
				<p
					class="cd-helper"
					class:good={correct}
					class:retry={wrongActive}
					data-helper={helperState}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{:else}{m.cleandirty_yard_hint()}{/if}
				</p>

				{#if current}
					{#key roundIndex}
						<div
							class="cd-stage wa-stage"
							data-variant="A"
							data-phase="answer"
							data-board={roundIndex + 1}
							data-level={levelNumber}
							data-scene={current.scene}
							data-answer={current.answer}
							data-options={current.options.join(',')}
							data-feedback={feedback ?? ''}
							data-picked={picked ?? ''}
							data-dragging={drag?.active ? 'true' : 'false'}
							data-drop={dropValue ?? ''}
							data-stage={stage}
							data-misses={misses}
							data-reduced={reduced ? 'true' : 'false'}
						>
							<div class="wa-scene" aria-hidden="true">
								<span class="wa-sky-glow"></span>
								<span class="wa-sun"><i class="wa-rays"></i></span>
								{#each CLOUDS as cloud (cloud)}
									<span class="wa-cloud wa-cloud-{cloud}"></span>
								{/each}
								<span class="wa-hill wa-hill-1"></span>
								<span class="wa-hill wa-hill-2"></span>
								<span class="wa-fence"></span>
								<span class="wa-line"></span>
								{#each CLOTHS as cloth (cloth)}
									<span class="wa-cloth wa-cloth-{cloth}"></span>
								{/each}
								{#each PEGS as peg (peg)}
									<span class="wa-peg wa-peg-{peg}"></span>
								{/each}
								<span class="wa-grass"></span>
								{#each FLOWERS as flower (flower)}
									<span class="wa-flower wa-flower-{flower}"></span>
								{/each}
								{#each BUTTERFLIES as fly (fly)}
									<span class="wa-butterfly wa-butterfly-{fly}"></span>
								{/each}
								<span class="wa-bucket"><i class="wa-bucket-suds"></i></span>
							</div>
							{@render bunny()}
							<div class="wa-yard">
								<div class="wa-bench">
									<span class="wa-bench-top" aria-hidden="true"></span>
									{@render pictureCard()}
								</div>
							</div>
							<div class="wa-baskets" role="group" aria-label={m.cleandirty_prompt()}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const wrongPick = wrongActive && picked === option}
									{@const target = drag?.active === true && dragTarget === index}
									{@const hinted = hintValue === option}
									<button
										type="button"
										class="cd-option wa-basket wa-basket-{option}"
										class:good={chosen}
										class:wrong={wrongPick}
										class:hint={hinted}
										class:drag-hover={target}
										data-option={option}
										data-index={index}
										data-label={labelFor(option)}
										data-hinted={hinted ? 'true' : 'false'}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="wa-basket-art" aria-hidden="true">
											<span class="wa-drop-ring"></span>
											<span class="wa-handle"></span>
											<span class="wa-basket-body">
												<i class="wa-weave"></i>
												{#if option === 'clean'}
													<span class="wa-sparkle"></span>
													<span class="wa-bubbles"></span>
												{:else}
													<span class="wa-mud"></span>
													<span class="wa-mud-drip"></span>
												{/if}
											</span>
										</span>
										<span class="wa-basket-tag">
											<span class="cd-option-label">{labelFor(option)}</span>
										</span>
										{#if chosen}{@render sparks()}{/if}
									</button>
								{/each}
							</div>
						</div>
					{/key}
				{/if}

				<p
					class="feedback cd-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box cd-hintbox" data-hint-stage={stage}>
						{#if stage === 1}
							{m.cleandirty_yard_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else}
			<div class="cd-win-wrap" class:reduced>
				<Confetti />
				<div class="win cd-win" data-won="true">
					<div class="cd-win-art" aria-hidden="true">
						<span class="cd-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="cd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="cd-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_CLEAN_DIRTY_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_CLEAN_DIRTY_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if drag?.active && current}
	<div
		class="cd-ghost wa-ghost"
		style={`left:${drag.x}px; top:${drag.y}px; --tilt:${dragTilt}deg;`}
		data-option={dropValue ?? ''}
		aria-hidden="true"
	>
		<span class="cd-ghost-art">
			<BatchSceneArt game="clean-dirty" scene={current.scene} />
		</span>
	</div>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onKeydown}
/>

<style>
	.cd-card {
		max-width: 46rem;
		margin: 0 auto;
	}

	.cd-wrap,
	.cd-win-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.cd-ask {
		position: relative;
		margin: 0.5rem auto 0.4rem;
		max-width: 37rem;
		padding: 0.55rem 0.95rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #f2e2c8;
		background: linear-gradient(180deg, #fffaf0, #fff3dc);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.22rem 0.5rem rgba(140, 100, 50, 0.08);
		text-align: center;
	}

	.cd-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.16;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}

	.cd-pips {
		margin: 0.42rem 0 0.34rem !important;
		gap: 0.5rem;
	}

	.cd-pips .cd-pip {
		width: 1.05rem;
		height: 1.05rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.cd-pips .cd-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.14);
	}

	.cd-hint {
		margin: 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.cd-helper {
		margin: 0.4rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1px solid #f6e2c2;
		transition:
			background-color 180ms ease,
			color 180ms ease,
			border-color 180ms ease;
	}

	.cd-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: #bfe4bb;
	}

	.cd-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: #f3c4c0;
	}

	.cd-feedback {
		margin: 0.25rem 0 0;
		min-height: 2.1rem;
		font-size: 1.35rem;
		line-height: 1.35;
	}

	.cd-hintbox {
		margin-top: 0.85rem;
	}

	/* ── Shared stage, bunny, card, options, sparks, ghost ─────────────────── */
	.cd-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.cd-bunny {
		position: absolute;
		z-index: 3;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0.16rem;
		border-radius: 50%;
		border: 2px solid #f0dcb8;
		background: radial-gradient(circle at 38% 30%, #ffffff, #fff3dc);
		box-shadow: 0 0.28rem 0.6rem rgba(70, 45, 20, 0.2);
	}

	.cd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cd-bunny-ring {
		position: absolute;
		inset: -0.34rem;
		border-radius: 50%;
		border: 2px dashed rgba(245, 166, 35, 0.95);
		opacity: 0;
		transform: scale(0.86);
		transition:
			opacity 180ms ease,
			transform 180ms ease;
		pointer-events: none;
	}

	.cd-bunny.hop .cd-bunny-ring {
		opacity: 1;
		transform: scale(1);
	}

	.cd-bunny.hop {
		animation: cd-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-scene-card {
		position: relative;
		width: fit-content;
		margin: 0 auto;
		padding: 0.34rem 0.34rem 0.64rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.34rem 0.8rem rgba(122, 84, 52, 0.2);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 200ms ease,
			box-shadow 200ms ease,
			border-color 200ms ease,
			opacity 160ms ease;
	}

	.cd-scene-card:hover:where(:not(.good, .wrong, .dragging, .pressing, .snap)) {
		transform: translateY(-0.18rem) rotate(-0.7deg);
		border-color: #e7c88a;
		box-shadow:
			0 0 0 0.18rem rgba(245, 166, 35, 0.35),
			0 0.6rem 1rem rgba(122, 84, 52, 0.22);
	}

	.cd-scene-card.pressing {
		cursor: grabbing;
		transform: translateY(-0.1rem) scale(1.02);
		border-color: #edc17a;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.38),
			0 0.55rem 1rem rgba(122, 84, 52, 0.24);
	}

	.cd-scene-card.dragging {
		cursor: grabbing;
		opacity: 0.5;
		transform: scale(0.95) rotate(-1.6deg);
	}

	.cd-scene-card.snap {
		animation: cd-card-snap 260ms ease both;
	}

	.cd-scene-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-scene-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.24);
		animation: cd-card-shake 420ms ease-in-out 1;
	}

	.cd-scene-art {
		width: 7.3rem;
		height: 7.3rem;
		border-radius: 0.85rem;
		overflow: hidden;
	}

	.cd-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		border-radius: 0.85rem;
	}

	.cd-card-grip {
		position: absolute;
		left: 50%;
		bottom: 0.17rem;
		display: grid;
		grid-template-columns: repeat(3, 0.2rem);
		gap: 0.1rem 0.14rem;
		transform: translateX(-50%);
		opacity: 0.8;
		pointer-events: none;
	}

	.cd-card-grip i {
		display: block;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #dcc5a3;
		transition: background-color 160ms ease;
	}

	.cd-scene-card:hover .cd-card-grip i,
	.cd-scene-card.pressing .cd-card-grip i,
	.cd-scene-card.dragging .cd-card-grip i {
		background: #f5a623;
	}

	.cd-card-check {
		position: absolute;
		top: -0.5rem;
		right: -0.5rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.96rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.3);
		animation: cd-mark-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 0;
		min-height: 3.2rem;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.cd-option:not(:disabled):hover {
		transform: translateY(-0.24rem);
	}

	.cd-option:not(:disabled):active {
		transform: translateY(0.04rem) scale(0.985);
	}

	.cd-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.cd-option:disabled {
		cursor: default;
	}

	.cd-option-label {
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
	}

	.cd-option.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-opt-good 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: cd-wobble 420ms ease-in-out 1;
	}

	.cd-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.cd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: cd-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.cd-spark:nth-child(2n) {
		background: #ffd166;
	}

	.cd-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.cd-ghost {
		position: fixed;
		z-index: 90;
		width: 6.1rem;
		height: 6.1rem;
		padding: 0.3rem;
		border-radius: 1.1rem;
		border: 2px solid #f5a623;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.38),
			0 0.9rem 1.4rem rgba(60, 40, 20, 0.28);
		pointer-events: none;
		transform: translate(-50%, -62%) rotate(var(--tilt, 0deg)) scale(1.06);
	}

	.cd-ghost-art {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		overflow: hidden;
	}

	.cd-ghost-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		border-radius: 0.8rem;
	}

	/* ── A — Golden-morning yard (wa-) ─────────────────────────────────────── */
	.wa-stage {
		border-color: #d8c08f;
		background: #bfe6ff;
		padding: 0.55rem 0.65rem 0.95rem;
		min-height: 30rem;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
	}

	.wa-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#74c3f4 0%,
			#a6dbff 26%,
			#e3f5ff 50%,
			#cfeeaf 50%,
			#9bd57c 68%,
			#77bd5c 100%
		);
	}

	.wa-sky-glow {
		position: absolute;
		top: -5rem;
		right: -3rem;
		width: 22rem;
		height: 22rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 248, 200, 0.85) 0%,
			rgba(255, 244, 190, 0.35) 38%,
			transparent 70%
		);
	}

	.wa-sun {
		position: absolute;
		top: 1rem;
		right: 14%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 38% 34%,
			#fffbe0 0%,
			#ffe066 42%,
			#ffc233 72%,
			#f5a623 100%
		);
		box-shadow:
			0 0 1.4rem 0.35rem rgba(255, 214, 90, 0.75),
			0 0 3.2rem 1.2rem rgba(255, 224, 130, 0.35);
		animation: wa-sun-glow 4.2s ease-in-out infinite;
	}

	.wa-rays {
		position: absolute;
		inset: -1.45rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 245, 185, 0.9) 0deg 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 56%, #000 58% 82%, transparent 84%);
		mask: radial-gradient(circle, transparent 0 56%, #000 58% 82%, transparent 84%);
		animation: wa-rays-spin 26s linear infinite;
	}

	.wa-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.35rem 0.5rem rgba(80, 130, 170, 0.16);
		opacity: 0.95;
		animation: wa-cloud-drift 13s ease-in-out infinite alternate;
	}

	.wa-cloud::before,
	.wa-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.wa-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		top: -0.8rem;
		left: 0.7rem;
	}

	.wa-cloud::after {
		width: 1.4rem;
		height: 1.4rem;
		top: -0.5rem;
		left: 2.2rem;
	}

	.wa-cloud-1 {
		top: 1.5rem;
		left: 25%;
	}

	.wa-cloud-2 {
		top: 3.3rem;
		left: 50%;
		width: 3.4rem;
		height: 1rem;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.wa-cloud-3 {
		top: 5.9rem;
		left: 68%;
		width: 2.8rem;
		height: 0.85rem;
		opacity: 0.8;
		animation-duration: 15s;
		animation-delay: -4s;
	}

	.wa-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.wa-hill-1 {
		bottom: 27%;
		left: -20%;
		width: 74%;
		height: 28%;
		background: linear-gradient(180deg, #b7e59d, #86c96b);
	}

	.wa-hill-2 {
		bottom: 25%;
		right: -22%;
		width: 78%;
		height: 32%;
		background: linear-gradient(180deg, #a2db88, #73b95b);
	}

	.wa-fence {
		position: absolute;
		bottom: 38.5%;
		left: 5%;
		isolation: isolate;
		width: 10rem;
		height: 2rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background: repeating-linear-gradient(90deg, #fffdf7 0 0.42rem, transparent 0.42rem 0.88rem);
		filter: drop-shadow(0 0.14rem 0.16rem rgba(60, 90, 40, 0.16));
		opacity: 0.95;
	}

	.wa-fence::before,
	.wa-fence::after {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		z-index: -1;
		height: 0.24rem;
		border-radius: 999px;
		background: #f4e7d2;
		box-shadow: 0 0.08rem 0.12rem rgba(60, 90, 40, 0.14);
	}

	.wa-fence::before {
		top: 30%;
	}

	.wa-fence::after {
		top: 66%;
	}

	.wa-line {
		position: absolute;
		top: 5.45rem;
		left: -2%;
		right: -2%;
		height: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #b98a5a 5%, #b98a5a 95%, transparent);
		transform: rotate(-1deg);
	}

	.wa-cloth {
		position: absolute;
		top: 5.5rem;
		width: 2.5rem;
		height: 2.3rem;
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		box-shadow: 0 0.22rem 0.38rem rgba(60, 90, 130, 0.16);
		transform-origin: 50% 0%;
		animation: wa-cloth-sway 3.8s ease-in-out infinite;
	}

	.wa-cloth::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: 0.55rem;
		height: 0.1rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
		box-shadow: 0 0.45rem 0 rgba(255, 255, 255, 0.4);
	}

	.wa-cloth-1 {
		left: 27%;
		background: linear-gradient(180deg, #ffffff, #e8f4ff);
		animation-delay: -0.4s;
	}

	.wa-cloth-2 {
		left: 39%;
		background: repeating-linear-gradient(90deg, #ffb1b1 0 0.5rem, #ff9d9d 0.5rem 1rem);
		animation-delay: -1.2s;
	}

	.wa-cloth-3 {
		left: 51%;
		background: linear-gradient(180deg, #bfe3ff, #86c4f2);
		animation-delay: -0.8s;
	}

	.wa-cloth-4 {
		left: 63%;
		background: linear-gradient(180deg, #fff3c9, #ffdf8e);
		animation-delay: -1.7s;
		animation-duration: 4.3s;
	}

	.wa-peg {
		position: absolute;
		top: 5.26rem;
		z-index: 1;
		width: 0.28rem;
		height: 0.66rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d99a5c, #b97a42);
		box-shadow: 0 0.06rem 0.12rem rgba(80, 50, 20, 0.3);
	}

	.wa-peg-1 {
		left: calc(27% + 1rem);
	}

	.wa-peg-2 {
		left: calc(39% + 1rem);
	}

	.wa-peg-3 {
		left: calc(51% + 1rem);
	}

	.wa-peg-4 {
		left: calc(63% + 1rem);
	}

	.wa-grass {
		position: absolute;
		left: -5%;
		right: -5%;
		bottom: -1.6rem;
		height: 46%;
		border-radius: 50% 50% 0 0 / 2.2rem 2.2rem 0 0;
		border-top: 2px solid #b0e594;
		background:
			radial-gradient(ellipse at 22% 18%, rgba(255, 255, 255, 0.18) 0 12%, transparent 13%),
			linear-gradient(180deg, #8ed26d 0%, #75bd59 55%, #5fa94a 100%);
		box-shadow: inset 0 0.6rem 0.9rem rgba(255, 255, 255, 0.12);
	}

	.wa-flower {
		position: absolute;
		z-index: 1;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #ffd95e;
		box-shadow:
			0.3rem 0 0 -0.04rem #ffffff,
			-0.3rem 0 0 -0.04rem #ffffff,
			0 0.3rem 0 -0.04rem #ffffff,
			0 -0.3rem 0 -0.04rem #ffffff,
			0 0 0 2px rgba(245, 166, 35, 0.4);
		transform-origin: 50% 200%;
		animation: wa-flower-nod 3.4s ease-in-out infinite;
	}

	.wa-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.5rem;
		width: 2px;
		height: 0.9rem;
		margin-left: -1px;
		border-radius: 999px;
		background: #4f9a4a;
		z-index: -1;
	}

	.wa-flower-1 {
		left: 3%;
		bottom: 2.7rem;
	}

	.wa-flower-2 {
		right: 3.5%;
		bottom: 3.8rem;
		animation-delay: -1.1s;
	}

	.wa-flower-3 {
		left: 7%;
		bottom: 0.6rem;
		animation-delay: -2s;
		box-shadow:
			0.3rem 0 0 -0.04rem #ffe2ec,
			-0.3rem 0 0 -0.04rem #ffe2ec,
			0 0.3rem 0 -0.04rem #ffe2ec,
			0 -0.3rem 0 -0.04rem #ffe2ec,
			0 0 0 2px rgba(228, 87, 120, 0.35);
	}

	.wa-butterfly {
		position: absolute;
		z-index: 1;
		width: 0.3rem;
		height: 0.46rem;
		border-radius: 999px;
		background: #6b4a3a;
		animation: wa-flutter 5.6s ease-in-out infinite;
	}

	.wa-butterfly::before,
	.wa-butterfly::after {
		content: '';
		position: absolute;
		top: -0.04rem;
		width: 0.6rem;
		height: 0.48rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
	}

	.wa-butterfly::before {
		right: 0.14rem;
		background: linear-gradient(135deg, #ffc2d2, #ff8fab);
	}

	.wa-butterfly::after {
		left: 0.14rem;
		background: linear-gradient(225deg, #ffc2d2, #ff8fab);
	}

	.wa-butterfly-1 {
		top: 41%;
		left: 7%;
	}

	.wa-butterfly-2 {
		top: 33%;
		right: 8%;
		animation-delay: -2.4s;
	}

	.wa-butterfly-2::before,
	.wa-butterfly-2::after {
		background: linear-gradient(135deg, #ffe9a8, #ffd166);
	}

	.wa-bucket {
		position: absolute;
		z-index: 1;
		left: 4.5%;
		top: 45%;
		width: 2.9rem;
		height: 2.2rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		border: 2px solid #7fa9bd;
		background: linear-gradient(180deg, #cfeaf5, #9dc9dc 55%, #84b4ca);
		box-shadow:
			0 0.28rem 0.4rem rgba(40, 80, 100, 0.22),
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.45);
	}

	.wa-bucket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 0.2rem solid #7fa9bd;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.wa-bucket-suds {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 2.2rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.55rem -0.28rem 0 -0.06rem #ffffff,
			-0.5rem -0.2rem 0 -0.08rem #f2fbff,
			0.1rem -0.42rem 0 -0.1rem #ffffff;
		animation: wa-suds-bob 3.2s ease-in-out infinite;
		transform: translateX(-50%);
	}

	.wa-bunny {
		top: 0.85rem;
		left: 0.85rem;
	}

	.wa-yard {
		position: relative;
		z-index: 2;
		margin-top: 7.9rem;
		display: flex;
		justify-content: center;
	}

	.wa-bench {
		position: relative;
		padding: 0.6rem 0.55rem 0.62rem;
		border-radius: 1.1rem;
		border: 2px solid #b1763f;
		background: linear-gradient(180deg, #e8b883 0%, #d09660 45%, #bd8049 100%);
		box-shadow:
			0 0.36rem 0 #96602f,
			0 0.75rem 1rem rgba(60, 40, 20, 0.22),
			inset 0 1px 0 rgba(255, 255, 255, 0.45);
	}

	.wa-bench::before,
	.wa-bench::after {
		content: '';
		position: absolute;
		bottom: -0.54rem;
		width: 0.55rem;
		height: 0.58rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: #8a5a2c;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 25, 10, 0.25);
	}

	.wa-bench::before {
		left: 12%;
	}

	.wa-bench::after {
		right: 12%;
	}

	.wa-bench-top {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.22rem;
		height: 0.14rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.5) 0 0.8rem,
			transparent 0.8rem 1.5rem,
			rgba(110, 65, 25, 0.22) 1.5rem 1.9rem,
			transparent 1.9rem 2.4rem
		);
	}

	.wa-card {
		border-color: #f0dfc8;
	}

	.wa-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 30rem;
		margin: 1.1rem auto 0;
		padding: 0 0.1rem;
	}

	.wa-basket {
		min-height: 7.8rem;
		padding: 0.5rem 0.5rem 0.62rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf7 0%, #fff7e6 100%);
		box-shadow:
			0 0.34rem 0 rgba(122, 84, 52, 0.18),
			0 0.7rem 0.9rem rgba(122, 84, 52, 0.14);
	}

	.wa-basket-clean {
		border-color: #c9dceb;
		background: linear-gradient(180deg, #ffffff 0%, #eef8ff 55%, #e3f2fd 100%);
	}

	.wa-basket-dirty {
		border-color: #e3cba8;
		background: linear-gradient(180deg, #fffdf7 0%, #fdf2e3 55%, #f8e6d0 100%);
	}

	.wa-basket-art {
		position: relative;
		display: block;
		width: 5rem;
		height: 3.7rem;
	}

	.wa-drop-ring {
		position: absolute;
		inset: -0.45rem -0.6rem -0.35rem -0.6rem;
		border-radius: 1.2rem;
		border: 3px dashed #f5a623;
		background: rgba(255, 246, 214, 0.55);
		opacity: 0;
		transform: scale(0.92);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.wa-handle {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.9rem;
		height: 1.95rem;
		transform: translateX(-50%);
		border: 0.3rem solid #b97a42;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.35);
	}

	.wa-basket-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 4.6rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 1.35rem 1.35rem;
		border: 2px solid #96602f;
		background:
			repeating-linear-gradient(0deg, rgba(110, 65, 25, 0.28) 0 2px, transparent 2px 0.56rem),
			repeating-linear-gradient(90deg, #cf9458 0 0.54rem, #bd7d45 0.54rem 1.08rem);
		box-shadow:
			inset 0 0.28rem 0 rgba(255, 255, 255, 0.28),
			0 0.24rem 0 #8a5a2c,
			0 0.4rem 0.5rem rgba(60, 40, 20, 0.2);
	}

	.wa-basket-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.42rem;
		border-radius: 0.42rem 0.42rem 0 0;
		background: linear-gradient(180deg, #e2b57d, #c98f54);
		border-bottom: 1px solid rgba(110, 65, 25, 0.35);
	}

	.wa-weave {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 0.62rem;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.24);
		box-shadow:
			0 0.42rem 0 rgba(90, 55, 25, 0.22),
			0 0.84rem 0 rgba(255, 255, 255, 0.16);
	}

	.wa-sparkle {
		position: absolute;
		top: 0.52rem;
		left: 50%;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
	}

	.wa-sparkle::before,
	.wa-sparkle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		border-radius: 999px;
		background: #fffbe0;
		box-shadow: 0 0 0.4rem #fff3a8;
		transform: translate(-50%, -50%);
	}

	.wa-sparkle::before {
		width: 0.82rem;
		height: 0.2rem;
	}

	.wa-sparkle::after {
		width: 0.2rem;
		height: 0.82rem;
	}

	.wa-bubbles {
		position: absolute;
		right: 0.55rem;
		bottom: 0.45rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0.85;
		box-shadow:
			-0.3rem -0.2rem 0 -0.06rem #ffffff,
			0.15rem -0.34rem 0 -0.1rem #effaff;
	}

	.wa-mud {
		position: absolute;
		z-index: 1;
		top: 0.4rem;
		left: 50%;
		width: 1.3rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #6a4030;
		box-shadow:
			1rem -0.24rem 0 -0.2rem #8a5a3a,
			-0.95rem 0.18rem 0 -0.24rem #7a4a30,
			0.15rem 0.34rem 0 -0.26rem #5a3426;
	}

	.wa-mud-drip {
		position: absolute;
		left: 42%;
		top: 1rem;
		width: 0.3rem;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #6a4030;
		opacity: 0.85;
	}

	.wa-basket-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-top: 0.28rem;
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		border: 1.5px solid #efdcc0;
		background: rgba(255, 255, 255, 0.82);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.wa-basket .cd-option-label {
		font-size: 1.2rem;
	}

	.wa-basket-clean .wa-basket-tag {
		border-color: #c9dceb;
	}

	.wa-basket-dirty .wa-basket-tag {
		border-color: #e3cba8;
	}

	.wa-basket.good .wa-basket-tag {
		background: #f5a623;
		border-color: #e0961a;
	}

	.wa-basket.good .cd-option-label {
		color: #fffdf7;
	}

	.wa-basket.hint {
		z-index: 5;
		border-color: #5da85f;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: wa-hint-pulse 1s ease-in-out infinite;
	}

	.wa-basket.hint .cd-option-label {
		color: #2d6b32;
	}

	.cd-option.wa-basket.drag-hover {
		transform: translateY(-0.34rem) scale(1.03);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.42),
			0 0.55rem 0 rgba(122, 84, 52, 0.14),
			0 0.9rem 1.1rem rgba(140, 90, 20, 0.22);
	}

	.cd-option.wa-basket.drag-hover .wa-drop-ring {
		opacity: 1;
		transform: scale(1);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.cd-win {
		position: relative;
		z-index: 3;
		padding: 0.35rem 0.7rem 0.4rem;
	}

	.cd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.9rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.15rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.3rem 0.7rem rgba(150, 110, 60, 0.12);
	}

	.cd-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.cd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.3rem;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(150, 90, 20, 0.25);
	}

	.cd-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
	}

	.cd-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	.cd-win h2 {
		margin: 0 0 0.3rem;
		font-size: 2rem;
	}

	.cd-win .cheer {
		margin: 0 auto 0.8rem;
		max-width: 28rem;
		font-size: 1.4rem;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes cd-opt-good {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes cd-wobble {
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
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes cd-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.58rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes cd-card-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		50% {
			transform: translateX(0.28rem) rotate(2.5deg);
		}
		75% {
			transform: translateX(-0.18rem) rotate(-1.5deg);
		}
	}

	@keyframes cd-card-snap {
		0% {
			transform: translateY(-0.18rem) scale(1.03) rotate(1.5deg);
		}
		55% {
			transform: translateY(0.04rem) scale(0.99) rotate(-0.8deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0);
		}
	}

	@keyframes cd-mark-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: rotate(0deg);
		}
	}

	@keyframes cd-spark-fly {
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

	@keyframes cd-bunny-hop {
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

	@keyframes wa-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes wa-sun-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.08);
		}
	}

	@keyframes wa-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes wa-cloud-drift {
		from {
			transform: translateX(-1.1rem);
		}
		to {
			transform: translateX(1.3rem);
		}
	}

	@keyframes wa-cloth-sway {
		0%,
		100% {
			transform: rotate(-3.5deg) skewX(-1.5deg);
		}
		50% {
			transform: translateX(0.2rem) rotate(3.8deg) skewX(1.5deg);
		}
	}

	@keyframes wa-flower-nod {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes wa-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(0.5rem, -0.55rem) rotate(7deg);
		}
		50% {
			transform: translate(0.9rem, -0.1rem) rotate(-5deg);
		}
		75% {
			transform: translate(0.3rem, -0.7rem) rotate(6deg);
		}
	}

	@keyframes wa-suds-bob {
		0%,
		100% {
			transform: translateX(-50%) translateY(0);
		}
		50% {
			transform: translateX(-50%) translateY(-0.14rem);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.cd-prompt {
			font-size: 1.4rem;
		}

		.cd-helper {
			font-size: 0.82rem;
		}

		.cd-feedback {
			font-size: 1.25rem;
		}

		.cd-stage {
			border-radius: 1.15rem;
		}

		.cd-bunny {
			width: 3.55rem;
			height: 3.55rem;
		}

		.wa-bunny {
			top: 0.65rem;
			left: 0.6rem;
		}

		.cd-scene-art {
			width: 6rem;
			height: 6rem;
		}

		.cd-option-label {
			font-size: 1.05rem;
		}

		.wa-stage {
			min-height: 25.2rem;
			padding: 0.45rem 0.45rem 0.75rem;
		}

		.wa-sun {
			top: 0.7rem;
			right: 10%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.wa-rays {
			inset: -1rem;
		}

		.wa-cloud {
			width: 3rem;
			height: 0.85rem;
		}

		.wa-cloud::before {
			width: 1.3rem;
			height: 1.3rem;
			top: -0.5rem;
			left: 0.5rem;
		}

		.wa-cloud::after {
			width: 1rem;
			height: 1rem;
			top: -0.32rem;
			left: 1.5rem;
		}

		.wa-cloud-1 {
			top: 1.2rem;
			left: 31%;
		}

		.wa-cloud-2 {
			top: 2.5rem;
			left: 55%;
			width: 2.4rem;
			height: 0.7rem;
		}

		.wa-cloud-3 {
			top: 4.1rem;
			left: 70%;
			width: 2rem;
			height: 0.6rem;
		}

		.wa-fence {
			width: 6.8rem;
			height: 1.45rem;
			bottom: 39%;
			left: 3%;
		}

		.wa-fence::before,
		.wa-fence::after {
			height: 0.18rem;
		}

		.wa-line {
			top: 4.25rem;
		}

		.wa-cloth {
			top: 4.3rem;
			width: 1.75rem;
			height: 1.62rem;
		}

		.wa-cloth-1 {
			left: 28%;
		}

		.wa-cloth-2 {
			left: 40%;
		}

		.wa-cloth-3 {
			left: 52%;
		}

		.wa-cloth-4 {
			left: 64%;
		}

		.wa-peg {
			top: 4.1rem;
			width: 0.24rem;
			height: 0.5rem;
		}

		.wa-peg-1 {
			left: calc(28% + 0.65rem);
		}

		.wa-peg-2 {
			left: calc(40% + 0.65rem);
		}

		.wa-peg-3 {
			left: calc(52% + 0.65rem);
		}

		.wa-peg-4 {
			left: calc(64% + 0.65rem);
		}

		.wa-butterfly-1 {
			top: 46%;
			left: 4%;
		}

		.wa-butterfly-2 {
			top: 36%;
			right: 4%;
		}

		.wa-bucket {
			left: 2%;
			top: 46%;
			transform: scale(0.74);
			transform-origin: left center;
		}

		.wa-flower-1 {
			left: 3%;
			bottom: 1.6rem;
		}

		.wa-flower-2 {
			right: 4%;
			bottom: 4.6rem;
		}

		.wa-flower-3 {
			left: 6%;
			bottom: 0.4rem;
		}

		.wa-yard {
			margin-top: 5.65rem;
		}

		.wa-bench {
			padding: 0.46rem 0.4rem 0.5rem;
			border-radius: 1rem;
		}

		.wa-bench::before,
		.wa-bench::after {
			width: 0.44rem;
			height: 0.46rem;
			bottom: -0.42rem;
		}

		.wa-baskets {
			gap: 0.55rem;
			margin-top: 0.85rem;
		}

		.wa-basket {
			min-height: 6.5rem;
			padding: 0.4rem 0.3rem 0.5rem;
			border-radius: 1.1rem;
		}

		.wa-basket-art {
			width: 4.2rem;
			height: 3.15rem;
		}

		.wa-handle {
			width: 2.3rem;
			height: 1.5rem;
			border-width: 0.24rem;
		}

		.wa-basket-body {
			width: 3.75rem;
			height: 2.15rem;
			border-radius: 0.45rem 0.45rem 1.1rem 1.1rem;
		}

		.wa-basket-body::before {
			height: 0.34rem;
		}

		.wa-weave {
			top: 0.52rem;
		}

		.wa-basket-tag {
			margin-top: 0.22rem;
			padding: 0.08rem 0.55rem;
		}

		.wa-basket .cd-option-label {
			font-size: 1.06rem;
		}

		.wa-bench {
			padding: 0.46rem 0.4rem 0.5rem;
		}

		.cd-win h2 {
			font-size: 1.7rem;
		}

		.cd-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.cd-wrap.reduced :global(*),
	.cd-wrap.reduced :global(*::before),
	.cd-wrap.reduced :global(*::after),
	.cd-win-wrap.reduced :global(*),
	.cd-win-wrap.reduced :global(*::before),
	.cd-win-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.cd-wrap.reduced .cd-burst {
		display: none !important;
	}

	.cd-wrap.reduced .cd-option.good,
	.cd-wrap.reduced .cd-option.wrong,
	.cd-wrap.reduced .cd-option.hint,
	.cd-wrap.reduced .cd-scene-card.good,
	.cd-wrap.reduced .cd-scene-card.wrong,
	.cd-wrap.reduced .cd-scene-card.snap,
	.cd-wrap.reduced .cd-bunny.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.cd-wrap :global(*),
		.cd-wrap :global(*::before),
		.cd-wrap :global(*::after),
		.cd-win-wrap :global(*),
		.cd-win-wrap :global(*::before),
		.cd-win-wrap :global(*::after),
		.cd-bunny.hop,
		.cd-option.good,
		.cd-option.wrong,
		.cd-option.hint,
		.cd-scene-card.good,
		.cd-scene-card.wrong,
		.cd-scene-card.snap {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.cd-burst {
			display: none !important;
		}

		.cd-option.good,
		.cd-option.wrong,
		.cd-option.hint,
		.cd-scene-card.good,
		.cd-scene-card.wrong,
		.cd-scene-card.snap,
		.cd-bunny.hop {
			transform: none !important;
		}

		.cd-scene-card:hover,
		.cd-option:hover {
			transform: none !important;
		}
	}
</style>
