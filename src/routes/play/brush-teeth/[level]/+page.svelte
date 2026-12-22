<script lang="ts">
	/**
	 * Brush your teeth — Sunbeam sink shelf.
	 * A sunlit mint-tiled bathroom with a frosted window and LumiSun peeking in,
	 * sunbeams, an oval mirror, a ceramic sink with faucet drips, a toothbrush
	 * cup, a towel rail and Bunny. Shuffled step cards sit on the wooden shelf:
	 * tap the next step card or drag it onto the sink (ghost + hot green sink,
	 * cancel with Escape) in routine order. A right step closes a honey ring
	 * round the card with a step-number badge, six sparks fly, Bunny hops and
	 * the step hangs on the towel rail; localized "Yes!" holds for 1040 ms while
	 * the current honey pip waits empty, then fills and the round advances (or
	 * the win card shows). A wrong tap or drop wobbles coral, counts a miss and
	 * locks for 900 ms with localized "Try again!" (no fail state). Hints arrive
	 * after 20 s idle or "? Help": stage 1 explains the next step, stage 2
	 * honey/green-highlights the next card.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		MAX_BRUSH_LEVEL,
		dealBrushSteps,
		getBrushLevel,
		isNextBrushStep,
		type ToothStepId
	} from '#lib/brush-teeth.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BrushArt from '#lib/components/BrushArt.svelte';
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
		{ x: '-2.1rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	let order = $state<ToothStepId[]>([]);
	let deck = $state<ToothStepId[]>([]);
	let placed = $state(0);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<ToothStepId | null>(null);
	let wrongValue = $state<ToothStepId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let dragActive = $state(false);
	let dragStep = $state<ToothStepId | null>(null);
	let dragX = $state(0);
	let dragY = $state(0);
	let dragHoverSink = $state(false);
	let dragOrigin = { x: 0, y: 0, pointerId: -1, step: null as ToothStepId | null };
	let suppressClickUntil = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getBrushLevel(levelNumber));
	const expected = $derived<ToothStepId | undefined>(won ? undefined : order[placed]);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const pips = $derived(order.map((_, index) => index < placed));
	const remainingSteps = $derived(order.slice(placed));
	const shelfSteps = $derived(deck.filter((step) => remainingSteps.includes(step)));
	const hintStep = $derived(stage === 2 && !won && feedback === null && expected ? expected : null);
	const hintsVisible = $derived(stage >= 1 && !won && order.length > 0 && feedback === null);
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? m.tryAgain() : m.brush_sink_help()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/brush-teeth', { locale }));
	const nextHref = $derived(localizeHref(`/play/brush-teeth/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function stepWord(step: ToothStepId): string {
		return words(`tooth_${step}`);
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
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearAdvanceTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function cancelDrag(): void {
		dragActive = false;
		dragStep = null;
		dragHoverSink = false;
		dragOrigin = { x: 0, y: 0, pointerId: -1, step: null };
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		cancelDrag();
		suppressClickUntil = 0;
		alive = true;
		order = [...config.steps];
		deck = dealBrushSteps(config.steps);
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		poke();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		cancelDrag();
		suppressClickUntil = 0;
		alive = true;
		order = [];
		deck = [];
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		const cleared = loadProgress(localStorage)['brush-teeth'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config) {
			if (syncedLevel !== levelNumber) {
				syncedLevel = levelNumber;
				syncLevel();
			}
		} else if (syncedLevel !== 0) {
			syncedLevel = 0;
			alive = true;
			clearTimers();
			cancelDrag();
			order = [];
			deck = [];
			placed = 0;
			misses = 0;
			manualHints = 0;
			idleHint = false;
			feedback = null;
			picked = null;
			wrongValue = null;
			won = false;
			decided = false;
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
		if (won || order.length === 0 || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(step: ToothStepId): void {
		if (!alive || won || order.length === 0 || expected === undefined || feedback !== null) return;
		poke();
		cancelDrag();
		if (isNextBrushStep(order, placed, step)) {
			clearRoundTimers();
			feedback = 'correct';
			picked = step;
			wrongValue = null;
			playSfx('correct');
			const total = order.length;
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongValue = null;
				const nextPlaced = placed + 1;
				placed = nextPlaced;
				misses = 0;
				manualHints = 0;
				idleHint = false;
				deck = deck.filter((card) => card !== step);
				if (nextPlaced >= total) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'brush-teeth', levelNumber);
					saveProgress(progress, localStorage);
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			feedback = 'wrong';
			picked = null;
			wrongValue = step;
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	function isOverSink(x: number, y: number): boolean {
		const el = document.querySelector('.sa-sink');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 12 && y <= r.bottom + 16;
	}

	function onCardPointerDown(event: PointerEvent, step: ToothStepId): void {
		if (!alive || won || order.length === 0 || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		poke();
		dragOrigin = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, step };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		// Synthetic hover moves (no button held, e.g. page scroll under a stationary mouse) never move a drag.
		if (event.pointerType === 'mouse' && event.buttons === 0) return;
		if (!alive || won || order.length === 0 || feedback !== null) {
			cancelDrag();
			return;
		}
		if (!dragActive) {
			const distance = Math.hypot(event.clientX - dragOrigin.x, event.clientY - dragOrigin.y);
			if (distance < DRAG_THRESHOLD || !dragOrigin.step) return;
			dragActive = true;
			dragStep = dragOrigin.step;
			dragX = event.clientX;
			dragY = event.clientY;
		}
		dragX = event.clientX;
		dragY = event.clientY;
		dragHoverSink = isOverSink(event.clientX, event.clientY);
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		const wasDrag = dragActive;
		const step = dragStep;
		const overSink = dragHoverSink;
		dragOrigin = { x: 0, y: 0, pointerId: -1, step: null };
		if (!wasDrag) return;
		suppressClickUntil = performance.now() + 350;
		cancelDrag();
		if (step && overSink) answer(step);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		cancelDrag();
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (dragOrigin.pointerId === -1 && !dragActive) return;
		suppressClickUntil = performance.now() + 350;
		cancelDrag();
	}

	function onCardClick(step: ToothStepId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(step);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		cancelDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.brush_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="br-burst sa-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="br-spark"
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
		<p class="br-prompt">…</p>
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

		<div class="br-wrap" class:reduced data-reduced={reduced ? 'true' : 'false'}>
			{#if !won && order.length > 0}
				<div class="br-head">
					<div class="br-hud">
						<div class="br-hud-group">
							<div class="pips br-pips" aria-hidden="true">
								{#each pips as done, index (index)}
									<span
										class="pip br-pip"
										class:full={done}
										data-pip={index}
										data-full={done ? 'true' : 'false'}
									></span>
								{/each}
							</div>
						</div>
						<span class="br-hud-sep" aria-hidden="true"></span>
						<div class="br-hud-group">
							<div class="br-progress">
								<span class="br-steps" aria-hidden="true">
									{#each order as _, index (index)}
										<span
											class="br-step-dot"
											class:full={index < placed}
											data-step-dot={index}
											data-full={index < placed ? 'true' : 'false'}
										></span>
									{/each}
								</span>
								<span class="br-progress-text">
									{Math.min(placed + 1, order.length)} / {order.length}
								</span>
							</div>
						</div>
					</div>
					<div class="br-ask">
						<p class="br-prompt">{m.brush_prompt()}</p>
						<p class="br-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
					</div>
				</div>

				<div
					class="br-stage sa-stage"
					class:stage-good={correct}
					class:stage-wrong={wrongActive}
					data-variant="A"
					data-phase="answer"
					data-level={levelNumber}
					data-order={order.join('>')}
					data-answer={expected ?? ''}
					data-placed={placed}
					data-feedback={feedback ?? ''}
					data-picked={picked ?? ''}
					data-wrong={wrongValue ?? ''}
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
					data-drag={dragActive && dragStep ? dragStep : ''}
					data-drag-over={dragActive ? (dragHoverSink ? 'sink' : 'none') : ''}
				>
					<div class="sa-scene" aria-hidden="true">
						<span class="sa-tiles"></span>
						<span class="sa-beam sa-beam-1"></span>
						<span class="sa-beam sa-beam-2"></span>
						<span class="sa-window">
							<span class="sa-sky"></span>
							<span class="sa-cloud sa-cloud-1"></span>
							<span class="sa-cloud sa-cloud-2"></span>
							<span class="sa-sun-wrap"><LumiSun size="2.15rem" /></span>
							<span class="sa-mullion sa-mullion-v"></span>
							<span class="sa-mullion sa-mullion-h"></span>
							<span class="sa-sill"></span>
						</span>
						<span class="sa-mirror"><i></i></span>
						<span class="sa-towel"></span>
						<span class="sa-counter"></span>
						<i class="sa-bubble sa-bubble-1"></i>
						<i class="sa-bubble sa-bubble-2"></i>
						<i class="sa-bubble sa-bubble-3"></i>
						<i class="sa-bubble sa-bubble-4"></i>
						<i class="sa-bubble sa-bubble-5"></i>
					</div>
					<div class="sa-top">
						<div class="br-bunny sa-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={placed} />
						</div>
						<div class="sa-sink-wrap">
							<div
								class="sa-sink"
								class:hot={dragActive && dragHoverSink}
								data-drop={dragActive ? (dragHoverSink ? 'hot' : 'idle') : 'off'}
								aria-hidden="true"
							>
								<span class="sa-faucet"></span>
								<i class="sa-drip sa-drip-1"></i>
								<i class="sa-drip sa-drip-2"></i>
								<i class="sa-drip sa-drip-3"></i>
								<span class="sa-basin"><i class="sa-swirl"></i></span>
								<span class="sa-droptarget">{m.brush_drop_sink()}</span>
							</div>
							<span class="sa-cup" aria-hidden="true"><i></i></span>
						</div>
					</div>
					<div class="sa-rail" aria-hidden="true" data-rail-count={placed}>
						<span class="sa-rail-bar"></span>
						{#each order as step, index (step)}
							{@const isDone = index < placed}
							{@const isGood = index === placed && correct && picked === step}
							{#if isDone || isGood}
								<span
									class="sa-rail-item"
									class:good={isGood}
									data-rail-slot={index}
									data-done-step={isDone ? step : ''}
								>
									<i class="sa-rail-n">{index + 1}</i>
									<span class="sa-rail-art"><BrushArt {step} /></span>
								</span>
							{:else if index === placed}
								<span class="sa-rail-next" data-rail-next={index}><i>{index + 1}</i></span>
							{/if}
						{/each}
					</div>
					<div class="sa-shelf">
						<div class="sa-cards" role="group" aria-label={m.brush_prompt()}>
							{#each shelfSteps as step (step)}
								{@const isGood = correct && picked === step}
								{@const isBad = wrongActive && wrongValue === step}
								{@const isHint = hintStep === step}
								{@const isDragging = dragActive && dragStep === step}
								<button
									type="button"
									class="br-option sa-card"
									class:good={isGood}
									class:wrong={isBad}
									class:hint={isHint}
									class:dragging={isDragging}
									data-step={step}
									data-index={order.indexOf(step)}
									data-correct={step === expected ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={stepWord(step)}
									onclick={() => onCardClick(step)}
									onpointerdown={(event) => onCardPointerDown(event, step)}
								>
									<span class="sa-card-art"><BrushArt {step} /></span>
									<span class="br-option-label">{stepWord(step)}</span>
									{#if isGood}
										<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				</div>

				<p
					class="feedback br-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box br-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{expected === 'wet' ? m.brush_hint_first() : m.brush_hint_next()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			{:else if won}
				<div
					class="br-stage sa-stage"
					data-variant="A"
					data-phase="done"
					data-level={levelNumber}
					data-order={order.join('>')}
					data-answer=""
					data-placed={placed}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<div class="win br-done" data-mechanic="A">
						<Confetti />
						<span class="br-win-rays" aria-hidden="true"></span>
						<div class="br-win-art" aria-hidden="true">
							<span class="br-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="br-win-plus" aria-hidden="true">+</span>
							<span class="br-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="br-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_BRUSH_LEVEL}
							<p class="br-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions br-win-actions">
							{#if levelNumber < MAX_BRUSH_LEVEL}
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
				<p class="br-prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

{#if dragActive && dragStep && !won}
	<div
		class="sa-ghost"
		class:over={dragHoverSink}
		data-ghost={dragStep}
		data-over={dragHoverSink ? 'sink' : 'none'}
		style={`left:${dragX}px; top:${dragY}px;`}
		aria-hidden="true"
	>
		<span class="sa-ghost-art"><BrushArt step={dragStep} /></span>
		<span class="sa-ghost-label">{stepWord(dragStep)}</span>
	</div>
{/if}

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
	onkeydown={onKeydown}
/>

<style>
	.br-wrap {
		max-width: 43rem;
		min-width: 0;
		margin: 0.25rem auto 0;
	}

	/* ── Player header ───────────────────────────────────────────────────── */
	.br-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.32rem;
	}

	.br-hud {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		max-width: 100%;
		margin-top: 0.14rem;
		padding: 0.34rem 0.9rem;
		border-radius: 999px;
		background: #fff9ee;
		border: 1px solid #f0dfc4;
		box-shadow: inset 0 1px 0 #ffffff;
		box-sizing: border-box;
	}

	.br-hud-group {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.br-hud-sep {
		width: 1px;
		height: 1.3rem;
		background: #ecd9bd;
	}

	.br-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.36rem;
		margin: 0;
	}

	.br-pip {
		position: relative;
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #dfc9a4;
		box-shadow: inset 0 2px 3px rgba(120, 90, 50, 0.22);
		transition:
			background-color 120ms ease,
			border-color 120ms ease,
			transform 120ms ease,
			box-shadow 120ms ease;
	}

	.br-pip::after {
		content: '';
		position: absolute;
		left: 20%;
		top: 14%;
		width: 30%;
		height: 24%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.62);
	}

	.br-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.14);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.24),
			inset 0 2px 3px rgba(160, 90, 10, 0.26);
	}

	.br-progress {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0;
	}

	.br-steps {
		display: inline-flex;
		gap: 0.22rem;
		align-items: center;
	}

	.br-step-dot {
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 999px;
		background: #fff7e8;
		border: 2px solid #e6cda8;
		transition:
			background-color 120ms ease,
			border-color 120ms ease,
			transform 120ms ease;
	}

	.br-step-dot.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.14);
	}

	.br-progress-text {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		color: #a67b4a;
		white-space: nowrap;
	}

	.br-ask {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		margin-top: 0.12rem;
	}

	.br-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.br-ask .br-prompt {
		margin: 0;
	}

	.br-helper {
		margin: 0.1rem auto 0;
		max-width: 33rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.8rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.br-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.br-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ──────────────────────────────────────────── */
	.br-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		box-shadow: 0 0.4rem 0.9rem rgba(122, 84, 52, 0.1);
		-webkit-user-select: none;
		user-select: none;
	}

	.br-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff7e6 0%, #fffdf7 42%, #e9f6ff 100%);
		padding: 0.4rem;
		border-color: #f0d7ae;
	}

	.br-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: none;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			border-color 170ms ease,
			background 170ms ease,
			opacity 170ms ease;
	}

	.br-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.br-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sa-card-art {
		display: block;
		flex: none;
		pointer-events: none;
		width: 3rem;
		height: 3rem;
	}

	.sa-card-art :global(svg),
	.sa-rail-art :global(svg),
	.sa-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-option-label {
		display: block;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		color: var(--ink);
		pointer-events: none;
	}

	.br-option.good,
	.sa-rail-item.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.55rem 0.95rem rgba(140, 90, 20, 0.24);
		animation: br-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.br-option.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: br-wobble 420ms ease-in-out 1;
	}

	.br-option.hint {
		z-index: 4;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f6fcf3, #e2f3d9);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(80, 45, 15, 0.24);
		animation: br-hint-pulse 1s ease-in-out infinite;
	}

	.br-option.hint .br-option-label {
		color: #2d6b32;
	}

	@keyframes br-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes br-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.68rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes br-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.br-badge {
		position: absolute;
		top: -0.5rem;
		right: -0.48rem;
		z-index: 7;
		display: grid;
		place-items: center;
		min-width: 1.5rem;
		height: 1.5rem;
		padding: 0 0.26rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.br-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.br-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 1.5px rgba(255, 255, 255, 0.9),
			0 0 0.55rem rgba(255, 190, 70, 0.95);
		animation: br-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.br-spark:nth-child(2n) {
		background: #ffc53d;
	}

	.br-spark:nth-child(3n) {
		background: #ffe27a;
	}

	.br-spark:nth-child(4n) {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 0.14rem;
		background: #ff9d3c;
	}

	@keyframes br-spark-fly {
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

	.br-feedback {
		margin: 0.45rem 0 0.05rem;
		min-height: 2.1rem;
		font-size: 1.35rem;
	}

	.br-hint {
		margin-top: 0.85rem;
	}

	/* Shared bunny wrapper */
	.br-bunny {
		position: absolute;
		z-index: 4;
	}

	.br-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-bunny.hop {
		animation: br-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-bunny-hop {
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

	/* Drag ghost */
	.sa-ghost {
		position: fixed;
		z-index: 250;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		width: 5.6rem;
		padding: 0.5rem 0.4rem 0.45rem;
		border-radius: 1.1rem;
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff3da);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.28),
			0 1rem 1.6rem rgba(40, 25, 10, 0.38);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.06);
		pointer-events: none;
		transition:
			box-shadow 140ms ease,
			border-color 140ms ease;
	}

	.sa-ghost.over {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.34rem rgba(93, 168, 95, 0.36),
			0 0 1.4rem rgba(93, 168, 95, 0.55),
			0 1rem 1.6rem rgba(40, 25, 10, 0.38);
	}

	.sa-ghost-art {
		display: block;
		width: 3rem;
		height: 3rem;
	}

	.sa-ghost-label {
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
	}

	/* ── Sunbeam sink shelf stage ────────────────────────────────────────── */
	.sa-stage {
		background: linear-gradient(
			180deg,
			#b9e4fb 0%,
			#d6f0fb 22%,
			#e9f7f1 50%,
			#f9ecda 78%,
			#eed7ba 100%
		);
		padding: 0.5rem 0.6rem 1rem;
	}

	.sa-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sa-tiles {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 60%;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 1.9rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 1.9rem),
			linear-gradient(180deg, #a5daf4 0%, #c4eaf8 46%, #dff4ee 100%);
		box-shadow: inset 0 -0.6rem 1rem rgba(255, 255, 255, 0.6);
	}

	.sa-tiles::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.4rem;
		background: linear-gradient(180deg, #ffffff, #d7eef9);
		border-bottom: 2px solid rgba(120, 170, 200, 0.25);
	}

	.sa-beam {
		position: absolute;
		top: -12%;
		left: -6%;
		width: 46%;
		height: 132%;
		background: linear-gradient(
			100deg,
			rgba(255, 247, 214, 0) 0%,
			rgba(255, 244, 200, 0.62) 45%,
			rgba(255, 247, 214, 0) 100%
		);
		transform: rotate(18deg);
		transform-origin: top left;
		filter: blur(2px);
		animation: sa-beam-breathe 6.5s ease-in-out infinite;
	}

	.sa-beam-2 {
		left: 24%;
		width: 26%;
		opacity: 0.55;
		animation-delay: -2.8s;
	}

	@keyframes sa-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
			transform: rotate(18deg) scaleX(0.92);
		}
		50% {
			opacity: 0.9;
			transform: rotate(18deg) scaleX(1.06);
		}
	}

	.sa-window {
		position: absolute;
		left: 0.9rem;
		top: 0.55rem;
		width: 5.7rem;
		height: 4.2rem;
		border-radius: 1rem;
		border: 0.32rem solid #fffdf7;
		background: linear-gradient(180deg, #74bff0 0%, #b6e3fb 55%, #fdf2d2 100%);
		box-shadow:
			0 0.3rem 0.55rem rgba(70, 110, 140, 0.26),
			inset 0 0 0 2px #d6ecf8;
	}

	.sa-sky {
		position: absolute;
		inset: 0.3rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0) 40%, rgba(255, 246, 214, 0.7) 100%);
		overflow: hidden;
	}

	.sa-cloud {
		position: absolute;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			0.42rem -0.2rem 0 -0.05rem rgba(255, 255, 255, 0.94),
			-0.38rem 0.06rem 0 -0.08rem rgba(255, 255, 255, 0.86);
		animation: sa-cloud-drift 9s ease-in-out infinite alternate;
	}

	.sa-cloud-1 {
		left: 0.45rem;
		top: 0.95rem;
	}

	.sa-cloud-2 {
		right: 0.4rem;
		top: 1.85rem;
		width: 1.1rem;
		opacity: 0.85;
		animation-delay: -4.2s;
	}

	@keyframes sa-cloud-drift {
		from {
			transform: translateX(-0.22rem);
		}
		to {
			transform: translateX(0.3rem);
		}
	}

	.sa-sun-wrap {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		display: block;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		filter: drop-shadow(0 0 0.5rem rgba(255, 210, 90, 0.85));
		animation: sa-sun-pulse 4.2s ease-in-out infinite;
	}

	.sa-sun-wrap :global(.lumi-sun) {
		display: block;
	}

	@keyframes sa-sun-pulse {
		0%,
		100% {
			transform: scale(0.94) rotate(-6deg);
		}
		50% {
			transform: scale(1.08) rotate(6deg);
		}
	}

	.sa-mullion {
		position: absolute;
		background: #fffdf7;
		box-shadow: 0 0 0 1px rgba(190, 220, 236, 0.6);
	}

	.sa-mullion-v {
		left: 50%;
		top: 0.3rem;
		bottom: 0.3rem;
		width: 0.16rem;
		margin-left: -0.08rem;
	}

	.sa-mullion-h {
		left: 0.3rem;
		right: 0.3rem;
		top: 50%;
		height: 0.16rem;
		margin-top: -0.08rem;
	}

	.sa-sill {
		position: absolute;
		left: -0.42rem;
		right: -0.42rem;
		bottom: -0.46rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffdf7, #e7dcc9);
		box-shadow: 0 0.14rem 0.22rem rgba(70, 90, 110, 0.28);
	}

	.sa-mirror {
		position: absolute;
		top: 0.55rem;
		right: 1.05rem;
		width: 6rem;
		height: 3.4rem;
		border-radius: 1.8rem 1.8rem 0.7rem 0.7rem;
		border: 0.3rem solid #f0d9b8;
		background: linear-gradient(140deg, #dff3ff 0 38%, #ffffff 45% 55%, #cfeaff 62% 100%);
		box-shadow:
			0 0.3rem 0.5rem rgba(80, 60, 40, 0.2),
			inset 0 0 0 2px rgba(255, 255, 255, 0.72);
		overflow: hidden;
	}

	.sa-mirror i {
		position: absolute;
		top: -70%;
		left: -50%;
		width: 40%;
		height: 240%;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92), transparent);
		transform: rotate(24deg);
		animation: sa-shine 3.2s ease-in-out infinite;
	}

	@keyframes sa-shine {
		0% {
			left: -50%;
		}
		55%,
		100% {
			left: 125%;
		}
	}

	.sa-towel {
		position: absolute;
		left: 7.1rem;
		top: 1.15rem;
		width: 1.55rem;
		height: 2.7rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		background: linear-gradient(
			180deg,
			#ffd9dd 0 16%,
			#f4a3a3 16% 46%,
			#fff4f4 46% 56%,
			#f4a3a3 56% 100%
		);
		border: 2px solid #ffffff;
		box-shadow: 0 0.25rem 0.4rem rgba(80, 60, 40, 0.18);
	}

	.sa-towel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.5rem;
		height: 0.5rem;
		margin-left: -0.25rem;
		border-radius: 50%;
		border: 0.16rem solid #b9c9d4;
		background: #d9e6ee;
	}

	.sa-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 30%;
		background: linear-gradient(180deg, #f8ebd7 0%, #edd8bc 100%);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.sa-bubble {
		position: absolute;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.85);
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.5) 42%,
			rgba(126, 192, 240, 0.42) 100%
		);
		animation: sa-bubble-rise 4.4s ease-in-out infinite;
	}

	@keyframes sa-bubble-rise {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
			opacity: 0.7;
		}
		50% {
			transform: translate(0.28rem, -0.85rem) scale(1.08);
			opacity: 1;
		}
	}

	.sa-bubble-1 {
		left: 21%;
		top: 22%;
		width: 0.72rem;
		height: 0.72rem;
	}

	.sa-bubble-2 {
		left: 46%;
		top: 56%;
		width: 0.56rem;
		height: 0.56rem;
		animation-delay: -1.3s;
	}

	.sa-bubble-3 {
		right: 30%;
		top: 46%;
		width: 0.84rem;
		height: 0.84rem;
		animation-delay: -2.2s;
	}

	.sa-bubble-4 {
		right: 6%;
		top: 26%;
		width: 0.52rem;
		height: 0.52rem;
		animation-delay: -3.1s;
	}

	.sa-bubble-5 {
		left: 60%;
		top: 9%;
		width: 0.46rem;
		height: 0.46rem;
		animation-delay: -0.7s;
	}

	.sa-top {
		position: relative;
		z-index: 3;
		height: 8.6rem;
	}

	.sa-bunny {
		left: 0.5rem;
		bottom: 0.35rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sa-sink-wrap {
		position: absolute;
		right: 0.5rem;
		bottom: 0.15rem;
		width: 8.6rem;
		height: 6.4rem;
	}

	.sa-sink {
		--spout: 1.3rem;
		position: absolute;
		right: 0;
		bottom: 0;
		width: 6.6rem;
		height: 2.5rem;
		border-radius: 0.62rem 0.62rem 1.5rem 1.5rem / 0.5rem 0.5rem 1.7rem 1.7rem;
		background: linear-gradient(180deg, #ffffff 0%, #ecf6fb 52%, #cfe2ee 100%);
		border: 2px solid #c3dbe8;
		box-shadow:
			0 0.3rem 0 #a9c4d4,
			0 0.5rem 0.7rem rgba(70, 100, 120, 0.26),
			inset 0 2px 0 rgba(255, 255, 255, 0.9);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.sa-sink::after {
		content: '';
		position: absolute;
		inset: -0.42rem -0.36rem -0.36rem;
		border-radius: 1rem 1rem 1.9rem 1.9rem;
		border: 2px dashed #5da85f;
		opacity: 0;
		pointer-events: none;
		transition: opacity 150ms ease;
	}

	.sa-sink[data-drop='idle'] {
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0.3rem 0 #a9c4d4,
			0 0.5rem 0.7rem rgba(70, 100, 120, 0.26);
	}

	.sa-sink.hot {
		border-color: #5da85f;
		transform: translateY(-0.12rem) scale(1.05);
		box-shadow:
			0 0 0 0.3rem rgba(93, 168, 95, 0.38),
			0 0 1.4rem rgba(93, 168, 95, 0.6),
			0 0.4rem 0 #7fae86,
			0 0.6rem 0.8rem rgba(40, 80, 50, 0.3);
	}

	.sa-sink.hot::after {
		opacity: 1;
		animation: sa-drop-ring 0.9s ease-in-out infinite;
	}

	@keyframes sa-drop-ring {
		0%,
		100% {
			transform: scale(0.97);
		}
		50% {
			transform: scale(1.04);
		}
	}

	.sa-faucet {
		position: absolute;
		left: 50%;
		bottom: 2.3rem;
		width: 2.9rem;
		height: 2rem;
		transform: translateX(-50%);
		border: 0.38rem solid #a9c0cf;
		border-bottom: none;
		border-radius: 1.6rem 1.6rem 0 0;
		box-shadow:
			inset 0.12rem 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.2rem rgba(70, 100, 120, 0.22);
	}

	.sa-faucet::before {
		content: '';
		position: absolute;
		left: -1.12rem;
		bottom: -0.06rem;
		width: 0.72rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffc35a, #e08c0f);
		box-shadow: 0 0.1rem 0.16rem rgba(140, 90, 20, 0.3);
	}

	.sa-faucet::after {
		content: '';
		position: absolute;
		right: -0.66rem;
		bottom: -0.1rem;
		width: 0.78rem;
		height: 0.58rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #c7d8e3, #98b1c1);
	}

	.sa-drip {
		position: absolute;
		top: 0.42rem;
		width: 0.34rem;
		height: 0.56rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
		background: linear-gradient(180deg, #a9d9fb, #4f9fe0);
		opacity: 0;
		animation: sa-drip-fall 1.9s ease-in infinite;
	}

	.sa-drip-1 {
		left: calc(50% + var(--spout));
	}

	.sa-drip-2 {
		left: calc(50% + var(--spout) - 0.52rem);
		animation-delay: -0.65s;
	}

	.sa-drip-3 {
		left: calc(50% + var(--spout) + 0.36rem);
		animation-delay: -1.3s;
	}

	@keyframes sa-drip-fall {
		0% {
			transform: translateY(-0.5rem) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translateY(1.45rem) scale(1);
			opacity: 0;
		}
	}

	.sa-basin {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 0.26rem;
		height: 0.98rem;
		border-radius: 0.4rem 0.4rem 1.3rem 1.3rem / 0.3rem 0.3rem 1.1rem 1.1rem;
		background: radial-gradient(ellipse at 50% 18%, #d3ebf8 0%, #a8d3ea 68%, #bfe0f0 100%);
		box-shadow: inset 0 0.16rem 0.3rem rgba(70, 110, 140, 0.36);
	}

	.sa-swirl {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.15rem;
		height: 0.5rem;
		margin: -0.25rem 0 0 -0.58rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.88);
		border-left-color: transparent;
		border-right-color: transparent;
		animation: sa-swirl 2.8s linear infinite;
	}

	@keyframes sa-swirl {
		to {
			transform: rotate(360deg);
		}
	}

	.sa-droptarget {
		position: absolute;
		left: 50%;
		top: -2rem;
		transform: translateX(-50%) scale(0.84);
		padding: 0.14rem 0.6rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
		box-shadow: 0 0.2rem 0.4rem rgba(140, 90, 20, 0.3);
		opacity: 0;
		transition:
			opacity 150ms ease,
			transform 150ms ease,
			background-color 150ms ease;
	}

	.sa-sink[data-drop='idle'] .sa-droptarget,
	.sa-sink.hot .sa-droptarget {
		opacity: 1;
		transform: translateX(-50%) scale(1);
	}

	.sa-sink.hot .sa-droptarget {
		background: #5da85f;
	}

	.sa-cup {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.85rem;
		height: 2.15rem;
		border-radius: 0.25rem 0.25rem 0.78rem 0.78rem;
		background: linear-gradient(180deg, #a9d8f7 0%, #74b9ea 62%, #5aa4dc 100%);
		border: 2px solid #ffffff;
		box-shadow:
			0 0.24rem 0 #4d90c2,
			0 0.4rem 0.5rem rgba(70, 110, 140, 0.26),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6);
	}

	.sa-cup i {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 0.42rem;
		height: 2.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0 26%, #e4574f 26% 34%, #7ec0f0 34% 100%);
		border: 1px solid #d7e7f2;
		transform: translateX(-50%) translateY(-1.15rem) rotate(13deg);
		transform-origin: bottom center;
	}

	.sa-rail {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.25rem;
		margin: -0.35rem 0.55rem 0;
	}

	.sa-rail-bar {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		top: 0.42rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #d3dee6 45%, #9db3c2 100%);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 90, 110, 0.32);
	}

	.sa-rail-bar::before,
	.sa-rail-bar::after {
		content: '';
		position: absolute;
		top: -0.16rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff, #c3d2dc 60%, #8fa6b6 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 90, 110, 0.32);
	}

	.sa-rail-bar::before {
		left: -0.2rem;
	}

	.sa-rail-bar::after {
		right: -0.2rem;
	}

	.sa-rail-item,
	.sa-rail-next {
		position: relative;
		margin-top: 0.8rem;
	}

	.sa-rail-item {
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #fffefb, #fff2dc);
		border: 2px solid #f5a623;
		box-shadow:
			0 0.2rem 0 #d99b3a,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.26);
	}

	.sa-rail-item::before,
	.sa-rail-next::before {
		content: '';
		position: absolute;
		top: -0.68rem;
		left: 50%;
		width: 0.3rem;
		height: 0.68rem;
		margin-left: -0.15rem;
		border-radius: 999px;
		background: #b3c5d1;
	}

	.sa-rail-item.good {
		animation: sa-rail-pop 540ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes sa-rail-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.8rem) scale(0.6);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1.06);
		}
	}

	.sa-rail-art {
		display: block;
		width: 78%;
		height: 78%;
	}

	.sa-rail-n {
		position: absolute;
		top: -0.5rem;
		left: -0.45rem;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 1.2rem;
		height: 1.2rem;
		padding: 0 0.18rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.6rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.sa-rail-next {
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		border: 2px dashed rgba(170, 122, 72, 0.75);
		background: rgba(255, 253, 247, 0.6);
		animation: sa-next-pulse 1.7s ease-in-out infinite;
	}

	@keyframes sa-next-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.82;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	.sa-rail-next i {
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: rgba(245, 166, 35, 0.92);
		color: #ffffff;
		font-size: 0.64rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.sa-shelf {
		position: relative;
		z-index: 3;
		margin: 0.15rem 0.35rem 0;
		padding: 0.9rem 0.6rem 0.62rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #ecc48b 0%, #dba464 16%, #c58c4e 60%, #b0763d 100%);
		box-shadow:
			0 0.4rem 0 #8a5627,
			0 0.7rem 1rem rgba(80, 45, 15, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.sa-shelf::before {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 0.36rem;
		height: 0.42rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.2) 0 14px,
			transparent 14px 34px,
			rgba(120, 70, 30, 0.15) 34px 52px,
			transparent 52px 82px
		);
		pointer-events: none;
	}

	.sa-shelf::after {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: -0.38rem;
		height: 0.55rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #f9e0b5, #e5b579 58%, #cf9a5c);
		box-shadow:
			0 2px 0 rgba(255, 255, 255, 0.35),
			0 0.18rem 0.35rem rgba(80, 45, 15, 0.25);
		pointer-events: none;
	}

	.sa-cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		max-width: 40rem;
		margin: 0 auto;
	}

	.sa-card {
		flex: 1 1 5.5rem;
		max-width: 8.6rem;
		min-width: 4.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		min-height: 6.3rem;
		padding: 0.6rem 0.3rem 0.46rem;
		border-radius: 1rem;
		border: 2px solid #f3e2c8;
		background: linear-gradient(180deg, #fffefb 0%, #fff6e6 100%);
		box-shadow:
			0 0.24rem 0 #dcbf94,
			0 0.5rem 0.7rem rgba(80, 45, 15, 0.24);
		cursor: grab;
	}

	.sa-card::before {
		content: '';
		position: absolute;
		top: 0.26rem;
		left: 50%;
		width: 1.5rem;
		height: 0.24rem;
		margin-left: -0.75rem;
		border-radius: 999px;
		background: rgba(190, 150, 100, 0.3);
		pointer-events: none;
	}

	.sa-card:hover:not(:disabled) {
		transform: translateY(-4px) rotate(-1deg);
		border-color: #f5cf8e;
		box-shadow:
			0 0.5rem 0 #dcbf94,
			0 0.9rem 1.1rem rgba(80, 45, 15, 0.28);
	}

	.sa-card:active:not(:disabled) {
		transform: translateY(2px) scale(0.98);
		box-shadow:
			0 0.12rem 0 #dcbf94,
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.25);
	}

	.sa-card.dragging {
		opacity: 0.35;
		transform: scale(0.94);
		box-shadow: none;
	}

	.sa-card .br-option-label {
		font-size: 0.8rem;
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.br-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.3rem 0.8rem 1.4rem;
		overflow: hidden;
		border-radius: 1.1rem;
		color: var(--ink);
	}

	.br-win-rays {
		position: absolute;
		left: 50%;
		top: 38%;
		z-index: -1;
		width: 36rem;
		height: 36rem;
		margin: -18rem 0 0 -18rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 130, 0.34) 0 9deg,
			rgba(255, 214, 130, 0) 9deg 22deg
		);
		-webkit-mask-image: radial-gradient(circle, #000 0 28%, transparent 66%);
		mask-image: radial-gradient(circle, #000 0 28%, transparent 66%);
		animation: br-rays-turn 26s linear infinite;
		pointer-events: none;
	}

	@keyframes br-rays-turn {
		to {
			transform: rotate(360deg);
		}
	}

	.br-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.95rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.2rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.16);
		animation: br-win-art-pop 480ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes br-win-art-pop {
		0% {
			opacity: 0;
			transform: scale(0.72) translateY(0.6rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	.br-win-cue {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
	}

	.br-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-win-plus {
		font-size: 1.45rem;
		font-weight: 800;
		color: rgb(201, 154, 94);
	}

	.br-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0.2rem 0 0.7rem;
		color: #f5a623;
		font-size: 1.75rem;
		line-height: 1;
		text-shadow:
			0 0.15rem 0 #c4841a,
			0 0.3rem 0.6rem rgba(160, 100, 20, 0.3);
	}

	.br-win-stars span {
		display: inline-block;
		animation: br-star-pop 620ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.br-win-stars span:nth-child(2) {
		margin-top: -0.22rem;
		animation-delay: 110ms;
	}

	.br-win-stars span:nth-child(3) {
		animation-delay: 220ms;
	}

	@keyframes br-star-pop {
		0% {
			opacity: 0;
			transform: scale(0) rotate(-40deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.28) rotate(8deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.br-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.6rem;
		line-height: 1.15;
		color: var(--ink);
	}

	.br-done .cheer {
		margin: 0 0 0.85rem;
		color: var(--ink-soft);
		font-size: 1.1rem;
	}

	.br-finish {
		margin: 0 0 0.85rem;
		font-weight: 700;
		color: var(--ink);
	}

	.br-done .actions {
		margin-top: 0.4rem;
	}

	.br-win-actions :global(.btn) {
		min-height: 44px;
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.br-hud {
			gap: 0.42rem;
			padding: 0.26rem 0.5rem;
		}

		.br-hud-group {
			gap: 0.28rem;
		}

		.br-pips {
			gap: 0.22rem;
		}

		.br-pip {
			width: 0.9rem;
			height: 0.9rem;
		}

		.br-steps {
			gap: 0.15rem;
		}

		.br-step-dot {
			width: 0.5rem;
			height: 0.5rem;
		}

		.br-progress {
			gap: 0.28rem;
		}

		.br-progress-text {
			font-size: 0.58rem;
			letter-spacing: 0.02em;
		}

		.br-hud-sep {
			height: 1rem;
		}

		.br-prompt {
			font-size: 1.42rem;
		}

		.br-helper {
			font-size: 0.84rem;
		}

		.br-stage {
			border-radius: 1.15rem;
		}

		.br-feedback {
			font-size: 1.2rem;
		}

		.sa-stage {
			padding: 0.4rem 0.4rem 0.8rem;
		}

		.sa-top {
			height: 7.3rem;
		}

		.sa-bunny {
			left: 0.3rem;
			bottom: 0.25rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.sa-window {
			left: 0.45rem;
			top: 0.4rem;
			width: 4.3rem;
			height: 3.2rem;
			border-width: 0.24rem;
			border-radius: 0.8rem;
		}

		.sa-sun-wrap {
			right: 0.3rem;
			top: 0.32rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.sa-sun-wrap :global(.lumi-sun) {
			width: 1.7rem !important;
			height: 1.7rem !important;
		}

		.sa-towel {
			display: none;
		}

		.sa-mirror {
			top: 0.4rem;
			right: 0.65rem;
			width: 4.4rem;
			height: 2.7rem;
			border-width: 0.24rem;
			border-radius: 1.4rem 1.4rem 0.5rem 0.5rem;
		}

		.sa-sink-wrap {
			right: 0.25rem;
			bottom: 0.1rem;
			width: 7rem;
			height: 5.4rem;
		}

		.sa-sink {
			--spout: 0.98rem;
			width: 5.5rem;
			height: 2.1rem;
		}

		.sa-faucet {
			bottom: 1.92rem;
			width: 2.3rem;
			height: 1.6rem;
			border-width: 0.32rem;
		}

		.sa-faucet::before {
			left: -0.92rem;
			width: 0.6rem;
			height: 0.42rem;
		}

		.sa-faucet::after {
			right: -0.56rem;
			width: 0.62rem;
			height: 0.48rem;
		}

		.sa-droptarget {
			top: -1.72rem;
			font-size: 0.56rem;
			padding: 0.12rem 0.45rem;
			white-space: normal;
			width: max-content;
			max-width: 6.5rem;
			text-align: center;
			border-radius: 0.6rem;
		}

		.sa-cup {
			left: 0.1rem;
			width: 1.55rem;
			height: 1.85rem;
		}

		.sa-cup i {
			top: -0.42rem;
			width: 0.36rem;
			height: 1.9rem;
			transform: translateX(-50%) translateY(-0.98rem) rotate(13deg);
		}

		.sa-rail {
			min-height: 2.85rem;
			margin: -0.05rem 0.3rem 0;
			gap: 0.32rem;
		}

		.sa-rail-item,
		.sa-rail-next {
			width: 2.05rem;
			height: 2.05rem;
			margin-top: 0.7rem;
			border-radius: 0.7rem;
		}

		.sa-rail-n {
			min-width: 1.05rem;
			height: 1.05rem;
			font-size: 0.54rem;
			top: -0.42rem;
			left: -0.36rem;
		}

		.sa-rail-next i {
			width: 1.1rem;
			height: 1.1rem;
			font-size: 0.56rem;
		}

		.sa-shelf {
			margin: 0.2rem 0.1rem 0;
			padding: 0.72rem 0.4rem 0.45rem;
		}

		.sa-cards {
			gap: 0.42rem;
		}

		.sa-card {
			flex-basis: 4.8rem;
			min-height: 5.5rem;
			padding: 0.45rem 0.2rem 0.36rem;
			border-radius: 0.85rem;
			gap: 0.12rem;
		}

		.sa-card::before {
			display: none;
		}

		.sa-card-art {
			width: 2.45rem;
			height: 2.45rem;
		}

		.sa-card .br-option-label {
			font-size: 0.68rem;
		}

		.br-done {
			padding: 1.1rem 0.5rem 1.15rem;
		}

		.br-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.br-done h2 {
			font-size: 1.45rem;
		}
	}

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	.br-wrap.reduced :global(*),
	.br-wrap.reduced :global(*::before),
	.br-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.br-wrap.reduced .br-burst {
		display: none !important;
	}

	.br-wrap.reduced .br-option.good,
	.br-wrap.reduced .br-option.wrong,
	.br-wrap.reduced .br-option.hint,
	.br-wrap.reduced .sa-rail-item.good,
	.br-wrap.reduced .sa-rail-next,
	.br-wrap.reduced .br-bunny.hop,
	.br-wrap.reduced .sa-card.dragging,
	.br-wrap.reduced .sa-sink.hot {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.br-wrap :global(*),
		.br-wrap :global(*::before),
		.br-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.br-burst {
			display: none !important;
		}

		.br-option.good,
		.br-option.wrong,
		.br-option.hint,
		.sa-rail-item.good,
		.sa-rail-next,
		.br-bunny.hop,
		.sa-card.dragging,
		.sa-sink.hot {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
