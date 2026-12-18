<script lang="ts">
	/**
	 * Wash your hands — Sudsy sink / Sunny morning sink.
	 * A sunlit bathroom holds the step stickers in a wooden tray below a
	 * porcelain sink with kawaii soapy hands. Drag a sticker onto the sink (or
	 * tap it) in the right order: the sticker joins the applied strip, the sink
	 * acts the step out, six sparks burst and a honey pip fills. A wrong sticker
	 * wobbles coral with a coral sink ring and locks briefly.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { MAX_WASH_LEVEL, dealSteps, getWashLevel, type StepId } from '#lib/wash-hands.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import StepArt from '#lib/components/StepArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let order = $state<StepId[]>([]);
	let deck = $state<StepId[]>([]);
	let placed = $state(0);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<StepId | null>(null);
	let rightValue = $state<StepId | null>(null);
	let won = $state(false);
	let dragActive = $state(false);
	let dragStep = $state<StepId | null>(null);
	let hoverSink = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let suppressClick = false;
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getWashLevel(levelNumber));
	const shown = $derived([
		...order.slice(0, placed),
		...(feedback === 'correct' && rightValue !== null ? [rightValue] : [])
	]);
	const remaining = $derived(deck.filter((step) => !shown.includes(step)));
	const expected = $derived(order[placed] ?? null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const look = $derived(stage === 1 && feedback === null && !won && expected !== null);
	const hintStep = $derived(stage === 2 && feedback === null && !won ? expected : null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/wash-hands', { locale }));
	const nextHref = $derived(localizeHref(`/play/wash-hands/${levelNumber + 1}`, { locale }));

	function stepLabel(step: StepId): string {
		if (step === 'wet') return m.step_wet();
		if (step === 'soap') return m.step_soap();
		if (step === 'rub') return m.step_rub();
		if (step === 'fingers') return m.step_fingers();
		if (step === 'rinse') return m.step_rinse();
		return m.step_dry();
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
	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		dragStep = null;
		hoverSink = false;
		ghost = null;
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
		order = [...config.steps];
		deck = dealSteps(config.steps);
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		suppressClick = false;
		resetDrag();
		poke();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		order = [];
		deck = [];
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		rightValue = null;
		won = false;
		suppressClick = false;
		resetDrag();
		const cleared = loadProgress(localStorage)['wash-hands'].cleared;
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
		if (won || order.length === 0 || busy) return;
		manualHints += 1;
		poke();
	}

	function answer(step: StepId): void {
		if (won || order.length === 0 || expected === null || busy) return;
		poke();
		resetDrag();
		if (step === expected) {
			wrongValue = null;
			rightValue = step;
			feedback = 'correct';
			playSfx('correct');
			clearAdvanceTimer();
			const snapshotOrder = order;
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive) return;
				const nextPlaced = placed + 1;
				feedback = null;
				rightValue = null;
				placed = nextPlaced;
				misses = 0;
				manualHints = 0;
				idleHint = false;
				if (nextPlaced >= snapshotOrder.length) {
					won = true;
					playSfx('win');
					clearTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'wash-hands', levelNumber);
					saveProgress(progress, localStorage);
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			wrongValue = step;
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

	function onPointerDown(step: StepId, event: PointerEvent): void {
		if (won || order.length === 0 || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		poke();
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		moved = false;
		dragActive = false;
		dragStep = step;
		hoverSink = false;
		ghost = null;
		suppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		hoverSink = !!under?.closest?.('.sn-sink');
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		const over = hoverSink;
		const step = dragStep;
		resetDrag();
		if (wasMoved) {
			suppressClick = true;
			if (over && step) answer(step);
		}
	}
	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}
	function onCardClick(step: StepId): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(step);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.wash_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sn-prompt">…</p>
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
			{#if order.length > 0}
				<div class="sn-wrap">
					<p class="sn-prompt">{placed === 0 ? m.wash_hint_first() : m.wash_prompt()}</p>
					<p class="sn-help-line">{m.wash_sink_help()}</p>
					<div class="sn-pips" aria-hidden="true">
						{#each order as _, index (index)}
							<span class="sn-pip" class:full={index < placed}></span>
						{/each}
					</div>

					<div class="sn-stage" data-feedback={feedback ?? ''} data-round={placed + 1}>
						<span class="sn-wall" aria-hidden="true"></span>
						<span class="sn-beam" aria-hidden="true"></span>
						<span class="sn-floor" aria-hidden="true"></span>
						<span class="sn-window" aria-hidden="true">
							<i class="sn-sky"></i>
							<i class="sn-sun"></i>
							<i class="sn-cloud c1"></i>
							<i class="sn-cloud c2"></i>
							<i class="sn-frame"></i>
						</span>
						<span class="sn-shelf" aria-hidden="true">
							<i class="sn-bottle b1"></i>
							<i class="sn-bottle b2"></i>
							<i class="sn-bottle b3"></i>
							<i class="sn-towel"></i>
						</span>
						<span class="sn-plant" aria-hidden="true">
							<i class="sn-pot"></i>
							<i class="sn-leaf l1"></i>
							<i class="sn-leaf l2"></i>
							<i class="sn-leaf l3"></i>
						</span>
						<span class="sn-duck" aria-hidden="true">
							<i class="sn-duck-body"></i>
							<i class="sn-duck-head"></i>
							<i class="sn-duck-beak"></i>
							<i class="sn-duck-eye"></i>
						</span>
						<span class="sn-mat" aria-hidden="true"></span>
						<div class="sn-basin">
							<div class="sn-faucet" aria-hidden="true">
								<i class="sn-spout"></i>
								<i class="sn-handle l"></i>
								<i class="sn-handle r"></i>
							</div>
							<div
								class="sn-sink"
								class:hot={dragActive && hoverSink}
								class:bad={feedback === 'wrong'}
								data-drop="sink"
							>
								<span class="sn-hands" aria-hidden="true">
									<i class="sn-hand l"></i><i class="sn-hand r"></i>
								</span>
								<span class="sn-bubbles" aria-hidden="true">
									<i class="sn-bub b1"></i><i class="sn-bub b2"></i><i class="sn-bub b3"></i>
								</span>
								<span class="sn-rim" aria-hidden="true"></span>
							</div>
							{#if feedback === 'correct' && rightValue}
								<span
									class="sn-effect eff-{rightValue}"
									data-effect={rightValue}
									aria-hidden="true"
								>
									{#if rightValue === 'wet'}
										<i class="fx-bit fx-stream"></i>
										<i class="fx-bit fx-drop d1"></i>
										<i class="fx-bit fx-drop d2"></i>
										<i class="fx-bit fx-drop d3"></i>
									{:else if rightValue === 'soap'}
										<i class="fx-bit fx-soapbar"></i>
										<i class="fx-bit fx-foam f1"></i>
										<i class="fx-bit fx-foam f2"></i>
										<i class="fx-bit fx-foam f3"></i>
									{:else if rightValue === 'rub'}
										<i class="fx-bit fx-rub-ring"></i>
										<i class="fx-bit fx-rub-dot d1"></i>
										<i class="fx-bit fx-rub-dot d2"></i>
										<i class="fx-bit fx-rub-dot d3"></i>
									{:else if rightValue === 'fingers'}
										<i class="fx-bit fx-fs f1"></i>
										<i class="fx-bit fx-fs f2"></i>
										<i class="fx-bit fx-fs f3"></i>
										<i class="fx-bit fx-fs f4"></i>
										<i class="fx-bit fx-fs f5"></i>
									{:else if rightValue === 'rinse'}
										<i class="fx-bit fx-spray"></i>
										<i class="fx-bit fx-spray-drop d1"></i>
										<i class="fx-bit fx-spray-drop d2"></i>
										<i class="fx-bit fx-spray-drop d3"></i>
									{:else}
										<i class="fx-bit fx-fluff"></i>
										<i class="fx-bit fx-fuzz f1"></i>
										<i class="fx-bit fx-fuzz f2"></i>
										<i class="fx-bit fx-fuzz f3"></i>
									{/if}
								</span>
								<span class="sn-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="sn-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<ol class="sn-track" aria-label="Steps done">
							{#each shown as step, index (index)}
								<li
									class="sn-done-item full"
									class:good={feedback === 'correct' && index === shown.length - 1}
								>
									<span class="sn-done-art"><StepArt {step} /></span>
									<span class="sn-done-word">{stepLabel(step)}</span>
								</li>
							{/each}
						</ol>
					</div>

					<p
						class="feedback sn-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					<div class="sn-tray" class:look role="group" aria-label="Step stickers">
						{#each remaining as step (step)}
							<button
								class="sn-card"
								class:wrong={feedback === 'wrong' && wrongValue === step}
								class:lifted={dragActive && dragStep === step}
								class:hint={hintStep === step}
								data-step={step}
								type="button"
								disabled={busy}
								aria-label={stepLabel(step)}
								onclick={() => onCardClick(step)}
								onpointerdown={(event) => onPointerDown(step, event)}
							>
								<span class="sn-card-art"><StepArt {step} /></span>
								<span class="sn-word">{stepLabel(step)}</span>
							</button>
						{/each}
					</div>

					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box sn-hint">
							{#if stage === 1}
								{placed === 0 ? m.wash_hint_first() : m.wash_hint_next()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sn-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="sn-win-art" aria-hidden="true">
					<span class="sn-win-cue"><StepArt step="wet" /></span>
					<span class="sn-win-cue"><StepArt step="dry" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sn-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_WASH_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_WASH_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if ghost && dragActive && dragStep && !won && order.length > 0}
	<span class="sn-ghost" style={`left:${ghost.x}px; top:${ghost.y}px;`} aria-hidden="true">
		<span class="sn-ghost-art"><StepArt step={dragStep} /></span>
		<span class="sn-word">{stepLabel(dragStep)}</span>
	</span>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.sn-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sn-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sn-help-line {
		margin: 0 auto 0.35rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.sn-pips {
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

	.sn-pip {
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

	.sn-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.sn-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.sn-stage {
		position: relative;
		min-height: 30rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #b9dce9;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f5fbf3;
	}

	.sn-wall {
		position: absolute;
		inset: 0 0 22% 0;
		background:
			linear-gradient(rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.4rem 2.5rem,
			linear-gradient(90deg, rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.4rem 2.5rem,
			linear-gradient(180deg, #f5fbf0 0%, #e4f4f2 55%, #d9f0f5 100%);
		pointer-events: none;
		z-index: 0;
	}

	.sn-beam {
		position: absolute;
		top: -16%;
		left: 28%;
		width: 46%;
		height: 108%;
		background: linear-gradient(120deg, rgba(255, 247, 200, 0.72), transparent 64%);
		transform: rotate(17deg);
		pointer-events: none;
		z-index: 0;
	}

	.sn-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 22%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 110, 60, 0.14) 0 0.12rem,
				transparent 0.12rem 3.9rem
			),
			linear-gradient(180deg, #f6e0bc, #e6c590);
		box-shadow: inset 0 0.18rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.sn-window {
		position: absolute;
		left: 1.1rem;
		top: 1rem;
		width: 4.9rem;
		height: 5.6rem;
		border-radius: 2.4rem 2.4rem 0.55rem 0.55rem;
		overflow: hidden;
		border: 0.42rem solid #c98f4e;
		box-shadow:
			inset 0 0 0 2px #f6dfb9,
			0 0.25rem 0.5rem rgba(80, 90, 70, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.sn-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #8fd3f4 0%, #cdefff 68%, #e9f8ff 100%);
	}

	.sn-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.5rem;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
		box-shadow: 0 0 0.45rem rgba(255, 211, 92, 0.8);
	}

	.sn-cloud {
		position: absolute;
		display: block;
		height: 0.8rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.5rem -0.22rem 0 -0.08rem #ffffff;
		opacity: 0.92;
		animation: sn-cloud-drift 5.2s ease-in-out infinite;
	}

	.sn-cloud.c1 {
		left: 0.35rem;
		top: 2.2rem;
		width: 1.7rem;
	}

	.sn-cloud.c2 {
		left: 1.8rem;
		top: 3.35rem;
		width: 1.25rem;
		height: 0.65rem;
		animation-delay: 1.4s;
	}

	.sn-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.28rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c98f4e;
		opacity: 0.8;
	}

	.sn-frame::after {
		content: '';
		position: absolute;
		left: -2.6rem;
		top: 55%;
		width: 5.5rem;
		height: 0.28rem;
		background: #c98f4e;
	}

	.sn-shelf {
		position: absolute;
		right: 1rem;
		top: 3rem;
		width: 7.4rem;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.sn-bottle {
		position: absolute;
		bottom: 0.42rem;
		width: 1.05rem;
		height: 2.05rem;
		border-radius: 0.34rem 0.34rem 0.24rem 0.24rem;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.sn-bottle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 0.58rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 0.16rem 0.16rem 0 0;
		background: #f7f3e8;
		border: 1px solid #d8cdb8;
		box-sizing: border-box;
	}

	.sn-bottle.b1 {
		left: 0.45rem;
		background: linear-gradient(#9fe0d8, #5fbfb4);
	}

	.sn-bottle.b2 {
		left: 1.75rem;
		height: 1.75rem;
		background: linear-gradient(#f6c3d6, #e58fae);
	}

	.sn-bottle.b3 {
		left: 3rem;
		height: 2.25rem;
		background: linear-gradient(#ffe9a3, #f4c652);
	}

	.sn-towel {
		position: absolute;
		right: 0.45rem;
		bottom: 0.42rem;
		width: 2.35rem;
		height: 1.55rem;
		border-radius: 0.35rem;
		background:
			linear-gradient(180deg, transparent 0 40%, rgba(255, 255, 255, 0.7) 40% 52%, transparent 52%),
			linear-gradient(#ffd3e3, #f4a3c0);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.sn-plant {
		position: absolute;
		left: 1.15rem;
		bottom: 1.25rem;
		width: 3.6rem;
		height: 4.3rem;
		pointer-events: none;
		z-index: 1;
	}

	.sn-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 2.15rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 0.32rem 0.32rem 0.68rem 0.68rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
	}

	.sn-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.25rem;
		display: block;
		width: 1rem;
		height: 2.25rem;
		border-radius: 999px 999px 0.38rem 0.38rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.sn-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.sn-leaf.l2 {
		height: 2.6rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.sn-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.sn-duck {
		position: absolute;
		right: 1.35rem;
		bottom: 1.15rem;
		width: 3.4rem;
		height: 2.9rem;
		pointer-events: none;
		z-index: 1;
		animation: sn-duck-bob 2.9s ease-in-out infinite;
	}

	.sn-duck-body {
		position: absolute;
		left: 0.25rem;
		bottom: 0;
		display: block;
		width: 2.7rem;
		height: 1.7rem;
		border-radius: 50% 50% 46% 46%;
		background: linear-gradient(180deg, #ffe680, #f7c948);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.sn-duck-head {
		position: absolute;
		left: 1.4rem;
		bottom: 1.12rem;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fff0a6, #f9d35a);
	}

	.sn-duck-beak {
		position: absolute;
		left: 2.6rem;
		bottom: 1.45rem;
		display: block;
		width: 0.68rem;
		height: 0.4rem;
		border-radius: 0 0.4rem 0.4rem 0;
		background: #f08a4b;
	}

	.sn-duck-eye {
		position: absolute;
		left: 2.2rem;
		bottom: 1.85rem;
		display: block;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #5a3b24;
	}

	.sn-mat {
		position: absolute;
		left: 50%;
		bottom: 0.65rem;
		width: min(27rem, 82%);
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 44%,
				rgba(126, 200, 240, 0.3) 44% 52%,
				transparent 52% 64%,
				rgba(245, 166, 35, 0.28) 64% 70%,
				transparent 70%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.25) 0 12deg,
				transparent 12deg 24deg
			),
			#f9dcae;
		box-shadow: 0 0.25rem 0.45rem rgba(90, 60, 25, 0.16);
		pointer-events: none;
		z-index: 0;
	}

	.sn-basin {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2.6rem;
		transform: scale(1.1);
		transform-origin: center center;
	}

	.sn-faucet {
		position: relative;
		width: 8.4rem;
		height: 4.6rem;
	}

	.sn-spout {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 5.4rem;
		height: 3.4rem;
		transform: translateX(-50%);
		border: 0.52rem solid #c9b489;
		border-bottom: 0;
		border-radius: 2.6rem 2.6rem 0 0;
		box-sizing: border-box;
		background: transparent;
		box-shadow: inset 0 0.15rem 0 #f4ecd8;
	}

	.sn-spout::after {
		content: '';
		position: absolute;
		right: -0.28rem;
		bottom: -0.86rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#eadfbf, #b99c62);
		box-shadow: inset 0 0.14rem 0 #fbf5e3;
	}

	.sn-handle {
		position: absolute;
		bottom: 0.15rem;
		display: block;
		width: 1.55rem;
		height: 1.05rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(#eadfbf, #b99c62);
		box-shadow: inset 0 0.14rem 0 #fbf5e3;
	}

	.sn-handle.l {
		left: 0.2rem;
	}

	.sn-handle.r {
		right: 0.2rem;
	}

	.sn-sink {
		position: relative;
		width: 18rem;
		height: 6rem;
		border-radius: 1.2rem 1.2rem 2.8rem 2.8rem / 1rem 1rem 2.1rem 2.1rem;
		border: 3px solid #c3dfe9;
		background: linear-gradient(180deg, #ffffff 0%, #eef9fc 55%, #d8eef6 100%);
		box-shadow:
			inset 0 0.35rem 0 #ffffff,
			0 0.4rem 0 #a9cedc,
			0 0.7rem 1rem rgba(55, 95, 110, 0.22);
		overflow: hidden;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.sn-sink.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.36),
			0 0.4rem 0 #c58a3c,
			0 0.7rem 1rem rgba(150, 100, 30, 0.26);
	}

	.sn-sink.bad {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b95a52;
	}

	.sn-hands {
		position: absolute;
		left: 50%;
		bottom: 0.85rem;
		display: flex;
		gap: 0.55rem;
		transform: translateX(-50%);
		z-index: 1;
	}

	.sn-hand {
		position: relative;
		display: block;
		width: 2.55rem;
		height: 3.1rem;
		border-radius: 46% 46% 42% 42% / 52% 52% 40% 40%;
		border: 2px solid #e9b89f;
		background: linear-gradient(180deg, #fff0e2, #ffdfc8);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
		box-sizing: border-box;
	}

	.sn-hand.l {
		transform: rotate(-10deg);
	}

	.sn-hand.r {
		transform: rotate(10deg);
	}

	.sn-hand::before {
		content: '';
		position: absolute;
		top: 0.55rem;
		width: 0.8rem;
		height: 1.3rem;
		border-radius: 999px;
		background: inherit;
		border: 2px solid #e9b89f;
		box-sizing: border-box;
	}

	.sn-hand.l::before {
		left: -0.38rem;
		transform: rotate(-24deg);
	}

	.sn-hand.r::before {
		right: -0.38rem;
		transform: rotate(24deg);
	}

	.sn-rim {
		position: absolute;
		left: -3%;
		right: -3%;
		bottom: -0.35rem;
		height: 1.5rem;
		border-radius: 50% 50% 0 0 / 0.8rem 0.8rem 0 0;
		background: linear-gradient(180deg, #ffffff, #e2f2f8);
		border-top: 2px solid #cfe6ef;
		box-shadow: inset 0 0.2rem 0 #ffffff;
		z-index: 2;
	}

	.sn-bubbles {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.sn-bub {
		position: absolute;
		display: block;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: wash-bub-bob 3.2s ease-in-out infinite;
	}

	.sn-bub.b1 {
		left: 2.6rem;
		bottom: 1.15rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sn-bub.b2 {
		left: 4rem;
		bottom: 1.55rem;
		width: 0.66rem;
		height: 0.66rem;
		animation-delay: 0.6s;
	}

	.sn-bub.b3 {
		right: 2.4rem;
		bottom: 1.3rem;
		width: 0.82rem;
		height: 0.82rem;
		animation-delay: 1.1s;
	}

	.sn-effect {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.fx-bit {
		position: absolute;
		display: block;
	}

	.fx-stream {
		left: -0.24rem;
		top: -3.8rem;
		width: 0.5rem;
		height: 4.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(126, 200, 240, 0.92), rgba(126, 200, 240, 0.32));
		animation: step-stream 700ms ease-in-out infinite;
	}

	.fx-drop {
		top: -0.4rem;
		width: 0.62rem;
		height: 0.84rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: #6ec1ea;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.7);
		animation: step-fall 720ms ease-in infinite;
	}

	.fx-drop.d1 {
		left: -1.7rem;
		animation-delay: 60ms;
	}

	.fx-drop.d2 {
		left: 0.1rem;
		animation-delay: 180ms;
	}

	.fx-drop.d3 {
		left: 1.6rem;
		animation-delay: 300ms;
	}

	.fx-soapbar {
		left: -1.4rem;
		top: -0.4rem;
		width: 2.8rem;
		height: 1.65rem;
		border-radius: 0.68rem;
		border: 2px solid #dba92e;
		background: linear-gradient(180deg, #ffe686, #f5c84c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		animation: step-soap-in 520ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.fx-foam {
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		border: 2px solid #b6e0f2;
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: step-bubble-rise 760ms ease-out infinite;
	}

	.fx-foam.f1 {
		left: -1.15rem;
		top: -1.6rem;
		width: 1.3rem;
		height: 1.3rem;
	}

	.fx-foam.f2 {
		left: 0.25rem;
		top: -2.35rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 140ms;
	}

	.fx-foam.f3 {
		left: 1.05rem;
		top: -1.3rem;
		width: 1.1rem;
		height: 1.1rem;
		animation-delay: 260ms;
	}

	.fx-rub-ring {
		left: -3.3rem;
		top: -3.2rem;
		width: 6.6rem;
		height: 6.6rem;
		border-radius: 50%;
		border: 0.44rem dashed #7ec8e8;
		opacity: 0.85;
		animation: step-rub-spin 1.1s linear infinite;
	}

	.fx-rub-dot {
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 40%, #d7f0fb 100%);
		animation: step-rub-pop 700ms ease-in-out infinite;
	}

	.fx-rub-dot.d1 {
		left: -3.8rem;
		top: -1.7rem;
	}

	.fx-rub-dot.d2 {
		left: 2.9rem;
		top: -2.4rem;
		animation-delay: 160ms;
	}

	.fx-rub-dot.d3 {
		left: 1.7rem;
		top: 2.3rem;
		animation-delay: 300ms;
	}

	.fx-fs {
		width: 0.86rem;
		height: 0.86rem;
		background: #ffd66e;
		clip-path: polygon(50% 0, 61% 38%, 100% 50%, 61% 62%, 50% 100%, 39% 62%, 0 50%, 39% 38%);
		animation: step-twinkle 700ms ease-in-out infinite;
	}

	.fx-fs.f1 {
		left: -3.6rem;
		top: -2.8rem;
	}

	.fx-fs.f2 {
		left: 2.75rem;
		top: -3.1rem;
		animation-delay: 120ms;
	}

	.fx-fs.f3 {
		left: -2.3rem;
		top: 1rem;
		animation-delay: 220ms;
	}

	.fx-fs.f4 {
		left: 1.4rem;
		top: 0.85rem;
		animation-delay: 320ms;
	}

	.fx-fs.f5 {
		left: 0.2rem;
		top: -3.6rem;
		animation-delay: 420ms;
	}

	.fx-spray {
		left: -0.28rem;
		top: -3.7rem;
		width: 0.56rem;
		height: 4.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(125, 206, 246, 0.95), rgba(125, 206, 246, 0.25));
		animation: step-stream 560ms ease-in-out infinite;
	}

	.fx-spray-drop {
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #66bde9;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.65);
		animation: step-spray 680ms ease-out infinite;
	}

	.fx-spray-drop.d1 {
		left: -2rem;
		top: -3rem;
		--sx: -0.9rem;
		animation-delay: 40ms;
	}

	.fx-spray-drop.d2 {
		left: 1.5rem;
		top: -3rem;
		--sx: 0.9rem;
		animation-delay: 170ms;
	}

	.fx-spray-drop.d3 {
		left: -0.26rem;
		top: -0.4rem;
		animation-delay: 280ms;
	}

	.fx-fluff {
		left: -1.8rem;
		top: -1.8rem;
		width: 3.6rem;
		height: 2.65rem;
		border-radius: 0.95rem 0.95rem 1.2rem 1.2rem;
		border: 2px solid #e58fae;
		background:
			linear-gradient(
				180deg,
				transparent 0 42%,
				rgba(255, 255, 255, 0.75) 42% 56%,
				transparent 56%
			),
			linear-gradient(180deg, #ffd3e3, #f4a3c0);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		animation: step-fluff 820ms ease-in-out infinite;
	}

	.fx-fuzz {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: #ffe6f0;
		border: 2px solid #f2a8bd;
		animation: step-fuzz 760ms ease-out infinite;
	}

	.fx-fuzz.f1 {
		left: -2.8rem;
		top: -2.5rem;
	}

	.fx-fuzz.f2 {
		left: 2.2rem;
		top: -2.8rem;
		animation-delay: 160ms;
	}

	.fx-fuzz.f3 {
		left: 0.2rem;
		top: 1.7rem;
		animation-delay: 300ms;
	}

	.sn-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sn-spark:nth-child(even) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.sn-spark:nth-child(3n) {
		background: #ff9f8a;
		box-shadow: 0 0 0 2px #ffe1da;
	}

	.sn-track {
		position: relative;
		z-index: 3;
		list-style: none;
		margin: auto 0 0;
		padding: 0.35rem 0.4rem 0.2rem;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.32rem;
		width: 100%;
		min-height: 4.7rem;
		box-sizing: border-box;
	}

	.sn-done-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		width: 4.2rem;
		padding: 0.18rem 0.15rem 0.15rem;
		border-radius: 0.85rem;
		border: 2px solid #e6c389;
		background: #fffdf7;
		box-shadow: 0 0.16rem 0 rgba(130, 95, 45, 0.18);
		box-sizing: border-box;
	}

	.sn-done-item.good {
		border-color: #4f9f4a;
		background: #f2fbf0;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.sn-done-art {
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
	}

	.sn-done-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sn-done-word {
		font-size: 0.6rem;
		font-weight: 800;
		color: #5c4a30;
		line-height: 1.1;
		white-space: nowrap;
	}

	.sn-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.sn-tray {
		margin-top: 0.35rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #cf9a5c;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.08) 0 0.14rem,
				transparent 0.14rem 3.4rem
			),
			linear-gradient(180deg, #f3d3a1, #e3b375);
		box-shadow: inset 0 0.18rem 0 rgba(255, 242, 215, 0.55);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.sn-tray.look {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.32rem rgba(245, 166, 35, 0.32),
			inset 0 0.18rem 0 rgba(255, 242, 215, 0.55);
		animation: sn-look-pulse 1.1s ease-in-out infinite;
	}

	.sn-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		width: 4.9rem;
		padding: 0.3rem 0.28rem 0.24rem;
		border-radius: 0.95rem;
		border: 2px solid #e4c79b;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 rgba(96, 62, 30, 0.16);
		font: inherit;
		font-size: 0.74rem;
		font-weight: 800;
		color: var(--ink);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.sn-card:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #d9a75e;
	}

	.sn-card:disabled {
		cursor: default;
	}

	.sn-card:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.sn-card.lifted {
		opacity: 0.35;
		transform: scale(0.95);
	}

	.sn-card.wrong {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: wash-card-shake 420ms ease;
	}

	.sn-card.hint {
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.38),
			0 0.2rem 0 rgba(96, 62, 30, 0.16);
		animation: sn-hint-pulse 1.1s ease-in-out infinite;
	}

	.sn-card-art {
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 3.4rem;
		padding: 0.08rem;
		box-sizing: border-box;
	}

	.sn-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sn-word {
		display: block;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sn-ghost {
		position: fixed;
		z-index: 95;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		width: 4.6rem;
		padding: 0.35rem 0.3rem 0.24rem;
		border-radius: 0.95rem;
		border: 2px solid #d9a75e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		font-size: 0.74rem;
		font-weight: 800;
		color: var(--ink);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sn-ghost-art {
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
	}

	.sn-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sn-hint {
		margin-top: 0.85rem;
	}

	.sn-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.sn-win-cue {
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sn-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sn-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	@keyframes wash-bub-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-5px) scale(1.06);
		}
	}

	@keyframes sn-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(4px);
		}
	}

	@keyframes sn-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-4px) rotate(2deg);
		}
	}

	@keyframes wash-spark {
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

	@keyframes wash-card-shake {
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

	@keyframes wash-mini-pop {
		0% {
			transform: scale(0.4);
			opacity: 0.4;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes step-stream {
		0%,
		100% {
			opacity: 0.75;
			transform: scaleY(0.92);
		}
		50% {
			opacity: 1;
			transform: scaleY(1.04);
		}
	}

	@keyframes step-fall {
		0% {
			opacity: 0;
			transform: translateY(-0.6rem) scale(0.8);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(3.6rem) scale(1);
		}
	}

	@keyframes step-soap-in {
		0% {
			opacity: 0;
			transform: translateY(0.9rem) scale(0.5);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes step-bubble-rise {
		0% {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.8rem) scale(1.05);
		}
	}

	@keyframes step-rub-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes step-rub-pop {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes step-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.75) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.2) rotate(25deg);
		}
	}

	@keyframes step-spray {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx, 0rem), 2.6rem) scale(1);
		}
	}

	@keyframes step-fluff {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.35rem) rotate(3deg);
		}
	}

	@keyframes step-fuzz {
		0% {
			opacity: 0;
			transform: translateY(0.4rem) scale(0.8);
		}
		40% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.6rem) scale(1.1);
		}
	}

	@keyframes sn-look-pulse {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes sn-hint-pulse {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	@media (max-width: 640px) {
		.sn-prompt {
			font-size: 1.6rem;
		}
		.sn-help-line {
			font-size: 0.86rem;
		}
		.sn-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.sn-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.5rem;
			height: 4.2rem;
			border-width: 0.32rem;
		}
		.sn-sun {
			right: 0.3rem;
			top: 0.35rem;
			width: 1rem;
			height: 1rem;
		}
		.sn-cloud.c1 {
			left: 0.2rem;
			top: 1.55rem;
			width: 1.25rem;
			height: 0.58rem;
		}
		.sn-cloud.c2 {
			left: 1.2rem;
			top: 2.45rem;
			width: 0.95rem;
			height: 0.5rem;
		}
		.sn-frame::after {
			left: -1.85rem;
			top: 55%;
			width: 4rem;
		}
		.sn-shelf {
			right: 0.45rem;
			top: 1.85rem;
			width: 6.2rem;
			transform: scale(0.84);
			transform-origin: right top;
		}
		.sn-plant {
			left: 0.55rem;
			bottom: 0.8rem;
			transform: scale(0.78);
			transform-origin: bottom left;
		}
		.sn-duck {
			right: 0.55rem;
			bottom: 0.7rem;
			transform: scale(0.84);
			transform-origin: bottom right;
		}
		.sn-mat {
			bottom: 0.4rem;
			height: 4rem;
		}
		.sn-basin {
			margin-top: 2.2rem;
			transform: none;
		}
		.sn-faucet {
			width: 6.8rem;
			height: 3.8rem;
			transform: scale(0.9);
			transform-origin: bottom center;
			margin-bottom: -0.3rem;
		}
		.sn-sink {
			width: 15.2rem;
			height: 5.2rem;
		}
		.sn-hand {
			width: 2.15rem;
			height: 2.65rem;
		}
		.sn-hands {
			bottom: 0.75rem;
		}
		.sn-track {
			padding: 0.3rem 0.15rem 0.1rem;
			gap: 0.22rem;
			min-height: 4.1rem;
		}
		.sn-done-item {
			width: 2.72rem;
			padding: 0.14rem 0.08rem 0.12rem;
			gap: 0.02rem;
			border-radius: 0.7rem;
		}
		.sn-done-art {
			width: 2rem;
			height: 2rem;
		}
		.sn-done-word {
			font-size: 0.52rem;
		}
		.sn-tray {
			padding: 0.5rem 0.4rem;
			gap: 0.4rem;
		}
		.sn-card {
			width: 4.05rem;
			padding: 0.26rem 0.2rem 0.22rem;
			font-size: 0.68rem;
		}
		.sn-card-art {
			width: 2.9rem;
			height: 2.9rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sn-pip,
		.sn-sink,
		.sn-card,
		.sn-tray,
		.sn-done-item {
			transition: none;
		}
		.fx-bit,
		.sn-spark,
		.sn-bub,
		.sn-cloud,
		.sn-duck,
		.sn-done-item.good,
		.sn-card.wrong,
		.sn-card.hint,
		.sn-tray.look {
			animation: none;
		}
		.sn-burst {
			display: none;
		}
		.sn-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
