<script lang="ts">
	/**
	 * Take a bath — Sunrise caddy.
	 * Morning sunbeams over mint tiles, an arched window with sun and clouds, a
	 * round mirror, a shelf of bottles and towels, a hanging plant, a claw-foot
	 * tub with faucet, water, foam, steam and duck, and Bunny on the mat.
	 * The round's remaining steps sit as porcelain cards on the wooden caddy
	 * across the tub. Drag a card up onto the glowing tub-rim tray or simply tap
	 * it: the right step hops with a honey ring, 6 sparks, Bunny hops, and the
	 * localized "Yes!" holds for 1040 ms while the pip and slot wait empty, then
	 * fill and advance (or the win card shows). A wrong card wobbles coral with
	 * "Try again!" and locks for 900 ms where taps are ignored (misses counted,
	 * no fail state). Hints arrive after 20 s idle or "? Help": stage 1 explains
	 * the drag-or-tap helper, stage 2 honey-highlights the next step.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		MAX_BATH_LEVEL,
		dealBathSteps,
		getBathLevel,
		isNextBathStep,
		type BathStepId
	} from '#lib/bath.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BathArt from '#lib/components/BathArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	let order = $state<BathStepId[]>([]);
	let deck = $state<BathStepId[]>([]);
	let pips = $state<boolean[]>([]);
	let placed = $state(0);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BathStepId | null>(null);
	let wrongValue = $state<BathStepId | null>(null);
	let hoverStep = $state<BathStepId | null>(null);
	let drag = $state<{ step: BathStepId; x: number; y: number; over: boolean } | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let dragStart: { id: number; step: BathStepId; x: number; y: number } | null = null;
	let suppressClick = false;
	let dragCancelled = false;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getBathLevel(levelNumber));
	const expected = $derived<BathStepId | null>(
		won || order.length === 0 ? null : (order[placed] ?? null)
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const locked = $derived(feedback !== null || won);
	const hintsVisible = $derived(stage >= 1 && !won && order.length > 0 && feedback === null);
	const hintStep = $derived(
		stage === 2 && feedback === null && !won && expected !== null ? expected : null
	);
	const dropHot = $derived(drag !== null && drag.over);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/bath', { locale }));
	const nextHref = $derived(localizeHref(`/play/bath/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const pipState = $derived(pips.map((on) => (on ? '1' : '0')).join(''));

	function stepWord(step: BathStepId): string {
		return words(`bath_${step}`);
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
	function resetDrag(): void {
		drag = null;
		dragStart = null;
		dragCancelled = false;
		hoverStep = null;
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
		deck = dealBathSteps(config.steps);
		pips = Array.from({ length: order.length }, () => false);
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		suppressClick = false;
		resetDrag();
		poke();
	}

	function syncLevel(): void {
		clearTimers();
		alive = true;
		order = [];
		deck = [];
		pips = [];
		placed = 0;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		suppressClick = false;
		resetDrag();
		if (!config) {
			decided = false;
			return;
		}
		unlocked = isLevelOpen(loadProgress(localStorage)['bath'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (syncedLevel !== levelNumber) {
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
		if (won || order.length === 0 || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(step: BathStepId): void {
		if (!alive || won || order.length === 0 || feedback !== null) return;
		poke();
		resetDrag();
		const placedAt = placed;
		const last = placedAt + 1 >= order.length;
		if (isNextBathStep(order, placedAt, step)) {
			clearRoundTimers();
			feedback = 'correct';
			picked = step;
			wrongValue = null;
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				hoverStep = null;
				pips = pips.map((on, slot) => (slot === placedAt ? true : on));
				placed = placedAt + 1;
				deck = deck.filter((item) => item !== step);
				misses = 0;
				manualHints = 0;
				idleHint = false;
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'bath', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					poke();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			picked = step;
			wrongValue = step;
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

	function overDrop(x: number, y: number): boolean {
		const el = document.querySelector('.sr-drop');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		const pad = 12;
		return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
	}

	function suppressNextClick(): void {
		suppressClick = true;
		setTimeout(() => {
			suppressClick = false;
		}, 0);
	}

	function onCardPointerDown(event: PointerEvent, step: BathStepId): void {
		if (!alive || won || order.length === 0 || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		poke();
		suppressClick = false;
		dragCancelled = false;
		dragStart = { id: event.pointerId, step, x: event.clientX, y: event.clientY };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id) return;
		if (won || feedback !== null) {
			dragStart = null;
			drag = null;
			return;
		}
		const dx = event.clientX - dragStart.x;
		const dy = event.clientY - dragStart.y;
		if (!drag && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
		const over = overDrop(event.clientX, event.clientY);
		if (!drag) {
			drag = { step: dragStart.step, x: event.clientX, y: event.clientY, over };
			hoverStep = null;
			playSfx('tap');
		} else if (drag.x !== event.clientX || drag.y !== event.clientY || drag.over !== over) {
			drag = { step: drag.step, x: event.clientX, y: event.clientY, over };
		}
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id) {
			if (dragCancelled) {
				dragCancelled = false;
				suppressNextClick();
			}
			return;
		}
		const draggingNow = drag;
		dragStart = null;
		dragCancelled = false;
		if (!draggingNow) return;
		const over = overDrop(event.clientX, event.clientY) || draggingNow.over;
		drag = null;
		suppressNextClick();
		if (over) answer(draggingNow.step);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id) return;
		const wasDragging = drag !== null;
		dragStart = null;
		dragCancelled = false;
		drag = null;
		if (wasDragging) suppressNextClick();
	}

	function onCardClick(step: BathStepId): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(step);
	}

	function onWindowKey(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (dragStart || drag) {
			dragStart = null;
			drag = null;
			dragCancelled = true;
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.bath_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="bath-burst sr-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bath-spark"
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
		<p class="bath-prompt">…</p>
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

		{#if !won && order.length > 0}
			<div class="sr-wrap" class:reduced>
				<div class="bath-head">
					<div class="pips bath-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span
								class="pip bath-pip sr-pip"
								class:full={on}
								data-pip={index}
								data-full={on ? 'true' : 'false'}
							></span>
						{/each}
					</div>
				</div>

				<div class="bath-mission">
					<p class="bath-prompt">
						<span class="bath-prompt-q">{m.bath_prompt()}</span>
						<span class="bath-step-count">{placed + 1} / {order.length}</span>
					</p>
					<p class="bath-hint">{placed === 0 ? m.bath_hint_first() : m.bath_hint_next()}</p>
				</div>
				<p class="sr-helper">{m.bath_caddy_hint()}</p>

				<div
					class="bath-stage sr-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-variant="A"
					data-mechanic="A"
					data-phase="answer"
					data-level={levelNumber}
					data-order={order.join(',')}
					data-answer={expected ?? ''}
					data-placed={placed}
					data-step-index={placed}
					data-total={order.length}
					data-feedback={feedback ?? ''}
					data-stage={stage}
					data-misses={misses}
					data-pips={pipState}
					data-drag={drag?.step ?? ''}
					data-drag-over={dropHot ? 'true' : 'false'}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<p class="bath-scene-tag sr-tag">
						<span class="bath-scene-dot"></span>{m.bath_name()}
					</p>
					<div class="sr-world">
						<div class="sr-scene" aria-hidden="true">
							<span class="sr-border"></span>
							<span class="sr-beam sr-beam-1"></span>
							<span class="sr-beam sr-beam-2"></span>
							<span class="sr-window">
								<i class="sr-sky"></i>
								<i class="sr-sun"></i>
								<i class="sr-cloud sr-cloud-1"></i>
								<i class="sr-cloud sr-cloud-2"></i>
								<i class="sr-muntin-v"></i>
								<i class="sr-muntin-h"></i>
							</span>
							<span class="sr-sill">
								<i class="sr-pot"><b></b><b></b><b></b></i>
							</span>
							<span class="sr-mirror"><i class="sr-shine"></i></span>
							<span class="sr-shelf">
								<i class="sr-bottle sr-bottle-1"></i>
								<i class="sr-bottle sr-bottle-2"></i>
								<i class="sr-bottle sr-bottle-3"></i>
								<i class="sr-bottle sr-bottle-4"></i>
								<i class="sr-towels"></i>
							</span>
							<span class="sr-hang">
								<i class="sr-rope"></i>
								<i class="sr-hang-pot"></i>
								<i class="sr-leaf sr-leaf-1"></i>
								<i class="sr-leaf sr-leaf-2"></i>
								<i class="sr-leaf sr-leaf-3"></i>
							</span>
							<span class="sr-rug"></span>
							<span class="sr-tub">
								<span class="sr-faucet">
									<i class="sr-spout"></i>
									<i class="sr-knob sr-knob-l"></i>
									<i class="sr-knob sr-knob-r"></i>
								</span>
								<span class="sr-tub-shadow"></span>
								<span class="sr-body"></span>
								<span class="sr-water"></span>
								<span class="sr-rim"></span>
								<span class="sr-foot sr-foot-l"></span>
								<span class="sr-foot sr-foot-r"></span>
							</span>
							<span class="sr-foam sr-foam-1"></span>
							<span class="sr-foam sr-foam-2"></span>
							<span class="sr-foam sr-foam-3"></span>
							<span class="sr-foam sr-foam-4"></span>
							<span class="sr-steam sr-steam-1"></span>
							<span class="sr-steam sr-steam-2"></span>
							<span class="sr-steam sr-steam-3"></span>
							<span class="sr-duck"><i></i></span>
							<span class="sr-drip sr-drip-1"></span>
							<span class="sr-drip sr-drip-2"></span>
							<span class="sr-mat"></span>
							<span
								class="sr-drop"
								class:hot={dropHot}
								class:waiting={!drag && !locked}
								data-drop="tub-rim"
								data-hot={dropHot ? 'true' : 'false'}
								data-next={expected ?? ''}
							>
								<span class="sr-drop-badge">{placed + 1}</span>
								<span class="sr-drop-copy">
									<strong>{m.bath_prompt()}</strong>
									<small>{placed + 1} / {order.length}</small>
								</span>
								<span class="sr-drop-arrow">↓</span>
							</span>
						</div>
						<div class="sr-bunny-wrap" aria-hidden="true">
							<span class="sr-bunny-shadow"></span>
							<div class="sr-bunny" class:hop={correct}>
								<BunnyFace emotion="happy" i={levelNumber} />
							</div>
						</div>
					</div>

					<ol class="bath-seq sr-seq" aria-label={m.bath_desc()} style={`--len:${order.length}`}>
						{#each order as step, index (step)}
							<li
								class="seq-slot sr-slot"
								class:full={index < placed}
								class:next={index === placed && !won}
								data-index={index}
								data-step={step}
								data-filled={index < placed ? 'true' : 'false'}
								data-next={index === placed ? 'true' : 'false'}
							>
								{#if index < placed}
									<span class="seq-art sr-slot-art"><BathArt {step} /></span>
								{:else}
									<span class="seq-n">{index + 1}</span>
								{/if}
							</li>
						{/each}
					</ol>

					<div class="sr-caddy">
						<span class="sr-caddy-rope sr-caddy-rope-l" aria-hidden="true"></span>
						<span class="sr-caddy-rope sr-caddy-rope-r" aria-hidden="true"></span>
						<span class="sr-caddy-lip" aria-hidden="true"></span>
						<div class="bath-options sr-options" role="group" aria-label={m.bath_prompt()}>
							{#each deck as step (step)}
								{@const chosen = correct && step === picked}
								{@const bad = wrongActive && step === wrongValue}
								{@const hinted = hintStep === step}
								{@const lifted = hoverStep === step && !locked && !drag}
								{@const isDragged = drag?.step === step}
								<button
									type="button"
									class="bath-option sr-card"
									class:good={chosen}
									class:wrong={bad}
									class:hint={hinted}
									class:lift={lifted}
									class:dragging={isDragged}
									data-step={step}
									data-expected={expected === step ? 'true' : 'false'}
									data-hint={hinted ? 'true' : 'false'}
									data-lifted={lifted ? 'true' : 'false'}
									data-dragging={isDragged ? 'true' : 'false'}
									disabled={locked}
									aria-label={stepWord(step)}
									onclick={() => onCardClick(step)}
									onpointerdown={(event) => onCardPointerDown(event, step)}
									onpointerenter={() => {
										if (!locked) hoverStep = step;
									}}
									onpointerleave={() => {
										if (hoverStep === step) hoverStep = null;
									}}
								>
									<span class="sr-grip" aria-hidden="true"></span>
									<span class="bath-option-art sr-card-art"><BathArt {step} /></span>
									<span class="bath-option-word sr-card-word">{stepWord(step)}</span>
									{#if chosen}
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				</div>

				<p
					class="feedback bath-feedback sr-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box sr-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.bath_caddy_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won}
			<div class="sr-wrap" class:reduced>
				<div
					class="bath-stage sr-stage sr-done"
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-level={levelNumber}
					data-order={order.join(',')}
					data-placed={order.length}
					data-total={order.length}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-pips={pipState}
					data-reduced={reduced ? 'true' : 'false'}
					data-win="true"
				>
					<Confetti />
					<span class="bath-win-glow" aria-hidden="true"></span>
					<div class="bath-done">
						<div class="bath-win-art" aria-hidden="true">
							<span class="bath-win-cue" data-cue="apple"><FruitArt fruit="apple" i={0} /></span>
							<span class="bath-win-cue" data-cue="watermelon">
								<FruitArt fruit="watermelon" i={2} />
							</span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="bath-done-sub">{m.cheer()}</p>
						<div class="bath-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_BATH_LEVEL}
							<p class="bath-done-extra">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_BATH_LEVEL}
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
			<p class="bath-prompt">…</p>
		{/if}
	</div>
{/if}

{#if drag && !won}
	<span
		class="sr-ghost"
		class:reduced
		style={`left:${drag.x}px; top:${drag.y}px;`}
		data-ghost={drag.step}
		aria-hidden="true"
	>
		<span class="sr-ghost-card">
			<span class="sr-ghost-art"><BathArt step={drag.step} /></span>
			<span class="sr-ghost-word">{stepWord(drag.step)}</span>
		</span>
	</span>
{/if}

<svelte:window
	onkeydown={onWindowKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<style>
	.sr-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.bath-head {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 0.7rem;
		flex-wrap: wrap;
	}

	.bath-pips {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0.4rem 0 0;
	}

	.bath-pips .bath-pip {
		width: 1.2rem;
		height: 1.2rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.bath-pips .bath-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.15);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.22);
	}

	.bath-mission {
		position: relative;
		margin: 0.5rem auto 0;
		max-width: 36rem;
		padding: 0.5rem 0.9rem 0.45rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #fff4e0);
		border: 1.5px solid #f2dfc2;
		box-shadow:
			inset 0 0.1rem 0 #ffffff,
			0 0.18rem 0.4rem rgba(150, 110, 60, 0.08);
	}

	.bath-prompt {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.35rem 0.55rem;
		margin: 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.bath-step-count {
		padding: 0.1rem 0.6rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.78rem;
		font-weight: 800;
		white-space: nowrap;
	}

	.bath-hint {
		margin: 0.18rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.sr-helper {
		margin: 0.5rem auto 0;
		max-width: 36rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.36rem 0.7rem;
		border-radius: 0.9rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1px solid rgba(200, 150, 80, 0.22);
	}

	/* ── Shared bath gameplay ──────────────────────────────────────────────── */
	.bath-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe2ea;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		box-shadow: 0 0.7rem 1.4rem rgba(90, 60, 30, 0.14);
	}

	.bath-stage[data-phase='done'] {
		padding: 0.45rem;
	}

	.bath-scene-tag {
		position: relative;
		z-index: 9;
		margin: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.1rem 0.38rem;
		padding: 0.32rem 0.7rem 0.3rem;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.045em;
		text-transform: uppercase;
		border-bottom: 1px solid rgba(255, 255, 255, 0.35);
	}

	.bath-scene-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.14rem rgba(245, 166, 35, 0.25);
	}

	.sr-tag {
		background: linear-gradient(180deg, rgba(255, 252, 240, 0.92), rgba(240, 250, 246, 0.86));
		color: #4f7a6c;
	}

	.bath-seq {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.32rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.seq-slot {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px dashed #a9c6d6;
		background: rgba(255, 255, 255, 0.74);
		color: #6b8fa5;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.seq-slot.next:not(.full) {
		border-color: #f5a623;
		color: #b0702a;
		background: #fff8ea;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.2);
		animation: bath-next-pulse 2s ease-in-out infinite;
	}

	.seq-slot.full {
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.25);
		animation: bath-slot-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.seq-art {
		display: block;
		width: 76%;
		height: 76%;
		pointer-events: none;
	}

	.seq-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes bath-slot-pop {
		from {
			transform: scale(0.6);
		}
		to {
			transform: scale(1);
		}
	}

	@keyframes bath-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 0.34rem rgba(245, 166, 35, 0.32);
		}
	}

	.bath-options {
		position: relative;
		z-index: 5;
	}

	.bath-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			opacity 180ms ease;
	}

	.bath-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.bath-option-art {
		display: block;
		pointer-events: none;
	}

	.bath-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bath-option-word {
		display: block;
		font-weight: 800;
		line-height: 1.12;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.bath-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 12;
		pointer-events: none;
	}

	.bath-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: bath-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.bath-spark:nth-child(2n) {
		background: #ffd166;
		border-radius: 2px;
	}

	.bath-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes bath-spark-fly {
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

	.bath-feedback {
		margin: 0.45rem 0 0.1rem;
		min-height: 2.2rem;
	}

	.sr-hint {
		margin-top: 0.6rem;
	}

	.sr-bunny {
		pointer-events: none;
	}

	.sr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sr-bunny.hop {
		animation: bath-bunny-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes bath-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-5deg) scale(1.06);
		}
		65% {
			transform: translateY(0) rotate(4deg) scale(1.02);
		}
		82% {
			transform: translateY(-0.36rem) rotate(-1deg) scale(1.01);
		}
	}

	/* ── Win panel ─────────────────────────────────────────────────────────── */
	.bath-done {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 1.25rem 1rem 1.2rem;
		border-radius: 1.2rem;
		text-align: center;
		overflow: hidden;
		isolation: isolate;
		animation: bath-win-in 420ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.bath-win-glow {
		position: absolute;
		inset: -25% -10%;
		z-index: -1;
		pointer-events: none;
		background: radial-gradient(circle at 50% 34%, rgba(255, 255, 255, 0.85), transparent 62%);
	}

	.bath-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		margin-top: 0.15rem;
		padding: 0.55rem 1.35rem;
		border-radius: 1.4rem;
		border: 2px dashed #c99a5e;
		background-color: #fffaf0;
		box-shadow:
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.7),
			0 0.35rem 0.8rem rgba(120, 80, 30, 0.18);
	}

	.bath-win-cue {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
		animation: bath-cue-bob 2.6s ease-in-out infinite;
	}

	.bath-win-cue:nth-child(2) {
		animation-delay: -1.2s;
	}

	.bath-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bath-done h2 {
		margin: 0.2rem 0 0;
		font-size: 1.7rem;
		line-height: 1.15;
	}

	.bath-done-sub {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 700;
		opacity: 0.82;
	}

	.bath-done-extra {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 600;
		opacity: 0.8;
	}

	.bath-win-stars {
		display: flex;
		gap: 0.3rem;
		margin-top: 0.15rem;
		font-size: 1.85rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.12rem 0 rgba(160, 95, 10, 0.35);
	}

	.bath-win-stars span {
		display: inline-block;
		animation: bath-star-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.bath-win-stars span:nth-child(1) {
		transform: rotate(-12deg);
		animation-delay: 80ms;
	}

	.bath-win-stars span:nth-child(2) {
		transform: translateY(-0.2rem) scale(1.15);
		animation-delay: 180ms;
	}

	.bath-win-stars span:nth-child(3) {
		transform: rotate(12deg);
		animation-delay: 280ms;
	}

	@keyframes bath-win-in {
		from {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	@keyframes bath-cue-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.25rem) rotate(3deg);
		}
	}

	@keyframes bath-star-pop {
		from {
			opacity: 0;
			scale: 0.3;
		}
		to {
			opacity: 1;
			scale: 1;
		}
	}

	/* ── Shared option keyframes ───────────────────────────────────────────── */
	@keyframes bath-option-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.6rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.08rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateY(-0.2rem) scale(1.04) rotate(0deg);
		}
	}

	@keyframes bath-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes bath-ring-ripple {
		0% {
			opacity: 0.9;
			transform: scale(0.86);
		}
		100% {
			opacity: 0;
			transform: scale(1.28);
		}
	}

	/* ── A — Sunrise caddy (sr-) ───────────────────────────────────────────── */
	.sr-stage {
		background: linear-gradient(180deg, #cdece6, #e3f5f0);
		border-color: #9fd8cc;
	}

	.sr-world {
		position: relative;
	}

	.sr-scene {
		position: relative;
		height: 14rem;
		overflow: hidden;
		pointer-events: none;
		background:
			linear-gradient(
				180deg,
				transparent 0 9.55rem,
				rgba(255, 255, 255, 0.9) 9.55rem 9.75rem,
				transparent 9.75rem
			),
			linear-gradient(
				180deg,
				transparent 0 9.75rem,
				#f4e2c3 9.75rem 10.05rem,
				#e8cfa8 10.05rem 100%
			),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.78) 0 2px, transparent 2px 2.4rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #bfe7df 0%, #d8f1eb 50%, #e8f7f2 68%);
	}

	.sr-border {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 0.95rem;
		background:
			radial-gradient(circle at 50% 50%, #f5a623 0 0.17rem, transparent 0.19rem) 0 50% / 1.3rem
				0.95rem repeat-x,
			linear-gradient(180deg, #ffffff, #eaf6f2);
		border-bottom: 1px solid rgba(120, 170, 160, 0.35);
		box-shadow: 0 0.14rem 0.3rem rgba(70, 120, 110, 0.14);
	}

	.sr-beam {
		position: absolute;
		top: -2.5rem;
		left: 1.8rem;
		width: 5.2rem;
		height: 17rem;
		background: linear-gradient(180deg, rgba(255, 246, 200, 0.62), rgba(255, 246, 200, 0));
		transform: rotate(26deg);
		filter: blur(0.3rem);
		z-index: 1;
		animation: sr-beam-breathe 6.5s ease-in-out infinite;
	}

	.sr-beam-2 {
		left: 6rem;
		width: 3rem;
		transform: rotate(31deg);
		opacity: 0.65;
		animation-delay: -3.2s;
	}

	@keyframes sr-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	.sr-window {
		position: absolute;
		top: 1.55rem;
		left: 1.25rem;
		width: 5.2rem;
		height: 5.6rem;
		border-radius: 2.6rem 2.6rem 0.45rem 0.45rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(180deg, #97d4f6 0%, #c9ebff 62%, #eef9ff 100%);
		box-shadow:
			0 0 0 1px #a9cfc9,
			0 0.3rem 0.6rem rgba(70, 110, 110, 0.28),
			inset 0 0.2rem 0.5rem rgba(255, 255, 255, 0.6);
		overflow: hidden;
		z-index: 2;
	}

	.sr-sky {
		position: absolute;
		inset: 0;
		display: block;
	}

	.sr-sun {
		position: absolute;
		top: 0.9rem;
		right: 0.62rem;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c2, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 1.3rem 0.3rem rgba(255, 210, 74, 0.85);
		animation: sr-sun-pulse 4.2s ease-in-out infinite;
	}

	@keyframes sr-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 1.1rem 0.2rem rgba(255, 210, 74, 0.75);
		}
		50% {
			transform: scale(1.08);
			box-shadow: 0 0 1.7rem 0.45rem rgba(255, 210, 74, 0.95);
		}
	}

	.sr-cloud {
		position: absolute;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
	}

	.sr-cloud-1 {
		top: 2.5rem;
		left: 0.45rem;
		width: 1.8rem;
		box-shadow: 0.55rem 0.2rem 0 -0.06rem #ffffff;
		animation: sr-cloud-drift 9s ease-in-out infinite alternate;
	}

	.sr-cloud-2 {
		top: 3.7rem;
		left: 1.6rem;
		width: 1.3rem;
		box-shadow: 0.42rem 0.16rem 0 -0.06rem #ffffff;
		opacity: 0.8;
		animation: sr-cloud-drift 11s ease-in-out -4s infinite alternate-reverse;
	}

	@keyframes sr-cloud-drift {
		from {
			transform: translateX(-0.25rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	.sr-muntin-v {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		margin-left: -0.08rem;
		background: #fffdf7;
	}

	.sr-muntin-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		height: 0.16rem;
		background: #fffdf7;
	}

	.sr-sill {
		position: absolute;
		top: 7.1rem;
		left: 0.75rem;
		width: 6.2rem;
		height: 0.46rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #f2c88f, #d0955a);
		box-shadow: 0 0.22rem 0.36rem rgba(80, 50, 20, 0.26);
		z-index: 3;
	}

	.sr-pot {
		position: absolute;
		left: 0.75rem;
		bottom: 0.42rem;
		width: 1.6rem;
		height: 1.15rem;
		border-radius: 0.22rem 0.22rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #e99362, #c2603a);
		box-shadow: inset 0 0.14rem 0 rgba(255, 220, 190, 0.5);
	}

	.sr-pot b {
		position: absolute;
		left: 0.62rem;
		bottom: 1rem;
		width: 0.42rem;
		height: 1.15rem;
		border-radius: 999px 999px 0 0;
		background: linear-gradient(180deg, #7cc27a, #4c9655);
		transform-origin: 50% 100%;
		animation: bath-sway 3.4s ease-in-out infinite;
	}

	.sr-pot b:nth-child(1) {
		transform: rotate(-26deg);
	}

	.sr-pot b:nth-child(2) {
		height: 1.4rem;
		animation-delay: -1.2s;
	}

	.sr-pot b:nth-child(3) {
		transform: rotate(26deg);
		animation-delay: -2s;
	}

	@keyframes bath-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.sr-mirror {
		position: absolute;
		top: 1.35rem;
		left: 6.9rem;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		border: 0.36rem solid #f0b25c;
		background: radial-gradient(circle at 34% 28%, #ffffff 0%, #ddf1fa 52%, #b5d9ea 100%);
		box-shadow:
			0 0 0 0.14rem #fff6e4,
			0 0.3rem 0.6rem rgba(110, 80, 40, 0.26),
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.85);
		z-index: 2;
	}

	.sr-shine {
		position: absolute;
		top: 0.95rem;
		left: 0.85rem;
		width: 1.9rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.88);
		transform: rotate(-38deg);
		box-shadow: 0.55rem 0.95rem 0 -0.12rem rgba(255, 255, 255, 0.6);
	}

	.sr-shelf {
		position: absolute;
		top: 5.55rem;
		left: calc(50% + 3.2rem);
		width: 9.6rem;
		height: 0.5rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #e7b679, #b97c42);
		box-shadow:
			0 0.24rem 0.42rem rgba(80, 45, 15, 0.3),
			inset 0 0.1rem 0 rgba(255, 240, 215, 0.5);
		z-index: 3;
	}

	.sr-bottle {
		position: absolute;
		bottom: 0.46rem;
		display: block;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.24rem rgba(70, 45, 20, 0.24);
	}

	.sr-bottle::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: 38%;
		height: 0.34rem;
		border-radius: 0.1rem;
		background: rgba(255, 255, 255, 0.7);
	}

	.sr-bottle-1 {
		left: 0.6rem;
		width: 1.2rem;
		height: 2.5rem;
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #9bd8f4, #4fa6dd);
	}

	.sr-bottle-1::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: -0.42rem;
		width: 0.7rem;
		height: 0.46rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background: #3d8fc6;
		box-shadow: 0.42rem 0.08rem 0 -0.06rem #3d8fc6;
	}

	.sr-bottle-2 {
		left: 2.1rem;
		width: 1.55rem;
		height: 1.95rem;
		border-radius: 0.55rem 0.55rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #f9cdd5, #ee94a8);
	}

	.sr-bottle-2::before {
		content: '';
		position: absolute;
		left: 0.48rem;
		top: -0.32rem;
		width: 0.6rem;
		height: 0.36rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: #d97a90;
	}

	.sr-bottle-3 {
		left: 4rem;
		width: 1.3rem;
		height: 2.25rem;
		border-radius: 0.4rem 0.4rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #ffe9b0, #f5a623);
	}

	.sr-bottle-3::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: -0.3rem;
		width: 0.9rem;
		height: 0.34rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: #d98a10;
	}

	.sr-bottle-4 {
		left: 5.65rem;
		width: 1.15rem;
		height: 1.5rem;
		border-radius: 50% 50% 0.3rem 0.3rem;
		background: linear-gradient(180deg, #c9b6f0, #9b7ed9);
	}

	.sr-towels {
		position: absolute;
		right: 0.35rem;
		bottom: 0.46rem;
		width: 2.2rem;
		height: 1.3rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff7ec 0 48%, #f4a3a3 48% 62%, #fff7ec 62% 100%);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0.16rem 0.26rem rgba(70, 45, 20, 0.24);
	}

	.sr-hang {
		position: absolute;
		right: 0.55rem;
		top: 0.95rem;
		width: 4.2rem;
		height: 7rem;
		z-index: 2;
	}

	.sr-rope {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.16rem;
		height: 2.2rem;
		margin-left: -0.08rem;
		background: repeating-linear-gradient(180deg, #c89a5e 0 0.18rem, #a3763f 0.18rem 0.32rem);
	}

	.sr-hang-pot {
		position: absolute;
		left: 1.05rem;
		top: 2.05rem;
		width: 2.1rem;
		height: 1.75rem;
		border-radius: 0.4rem 0.4rem 1rem 1rem;
		background: linear-gradient(180deg, #fff8ea 0 28%, #f5c56f 28% 46%, #fff8ea 46% 100%);
		box-shadow: 0 0.22rem 0.4rem rgba(80, 55, 25, 0.26);
	}

	.sr-leaf {
		position: absolute;
		top: 2.6rem;
		left: 2rem;
		width: 0.56rem;
		height: 3.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7cc27a, #4c9655);
		transform-origin: 50% 0;
		animation: sr-leaf-sway 4s ease-in-out infinite;
	}

	.sr-leaf-1 {
		transform: rotate(-42deg);
	}

	.sr-leaf-2 {
		height: 4rem;
		background: linear-gradient(180deg, #5da85f, #3f8448);
		animation-delay: -1.4s;
	}

	.sr-leaf-3 {
		transform: rotate(40deg);
		animation-delay: -2.6s;
	}

	@keyframes sr-leaf-sway {
		0%,
		100% {
			margin-left: -0.12rem;
		}
		50% {
			margin-left: 0.16rem;
		}
	}

	.sr-rug {
		position: absolute;
		left: 50%;
		bottom: 0.1rem;
		width: 30rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(140, 100, 55, 0.26), transparent 70%);
		z-index: 1;
	}

	.sr-tub {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 19.5rem;
		height: 7rem;
		transform: translateX(-50%);
		z-index: 2;
	}

	.sr-tub-shadow {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: -0.2rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(100, 70, 32, 0.34), transparent 70%);
	}

	.sr-body {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 2.05rem;
		bottom: 0.9rem;
		border-radius: 0.7rem 0.7rem 4.6rem 4.6rem / 0.7rem 0.7rem 2.9rem 2.9rem;
		background: linear-gradient(180deg, #ffffff 0%, #f3f9fa 42%, #d5e4e8 100%);
		border: 2px solid #a9cbd2;
		box-shadow:
			inset 0 -0.75rem 0.9rem rgba(105, 140, 155, 0.24),
			inset 0 0.45rem 0.55rem rgba(255, 255, 255, 0.95),
			inset 0.6rem 0 0.8rem rgba(255, 255, 255, 0.6),
			0 0.45rem 0.8rem rgba(60, 100, 120, 0.22);
		z-index: 2;
	}

	.sr-body::before {
		content: '';
		position: absolute;
		left: 16%;
		top: 24%;
		width: 3.2rem;
		height: 0.6rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		transform: rotate(-4deg);
	}

	.sr-body::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		width: 2.4rem;
		height: 0.5rem;
		margin-left: -1.2rem;
		border-radius: 999px;
		background: radial-gradient(circle at 50% 50%, #f5c56f 0 55%, transparent 58%);
		opacity: 0.75;
	}

	.sr-water {
		position: absolute;
		left: 1.05rem;
		right: 1.05rem;
		top: 1.72rem;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #a5def5, #dcf4fe 25%, #86cdee 50%, #dcf4fe 75%, #a5def5);
		background-size: 200% 100%;
		z-index: 3;
		animation: sr-water-shimmer 5s linear infinite;
	}

	@keyframes sr-water-shimmer {
		from {
			background-position: 0% 50%;
		}
		to {
			background-position: 200% 50%;
		}
	}

	.sr-rim {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.12rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #eef5f6 60%, #dbe8eb 100%);
		border: 2px solid #a9cbd2;
		box-shadow:
			0 0.26rem 0.45rem rgba(70, 105, 115, 0.26),
			inset 0 0.2rem 0 #ffffff;
		z-index: 4;
	}

	.sr-foot {
		position: absolute;
		bottom: 0;
		width: 1.5rem;
		height: 1.45rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #f2c878, #c88f3a 55%, #a56d24);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 50, 10, 0.32);
		z-index: 3;
	}

	.sr-foot::after {
		content: '';
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: -0.12rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #b27a2a;
	}

	.sr-foot-l {
		left: 2.6rem;
	}

	.sr-foot-r {
		right: 2.6rem;
	}

	.sr-faucet {
		position: absolute;
		right: 1.05rem;
		top: 0.15rem;
		width: 3rem;
		height: 3.2rem;
		z-index: 6;
	}

	.sr-spout {
		position: absolute;
		left: 0.1rem;
		top: 0;
		width: 2.1rem;
		height: 1.5rem;
		border: 0.3rem solid #e3b25d;
		border-bottom: none;
		border-radius: 1.1rem 1.1rem 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 245, 210, 0.6);
	}

	.sr-spout::after {
		content: '';
		position: absolute;
		right: -0.32rem;
		top: 1.1rem;
		width: 0.62rem;
		height: 0.56rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: #d9a24d;
	}

	.sr-knob {
		position: absolute;
		bottom: 0.1rem;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background:
			linear-gradient(90deg, transparent 40%, rgba(120, 70, 15, 0.5) 40% 60%, transparent 60%),
			linear-gradient(0deg, transparent 40%, rgba(120, 70, 15, 0.5) 40% 60%, transparent 60%),
			radial-gradient(circle at 35% 30%, #ffe7ad, #e3b25d 60%, #b9802f);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 55, 15, 0.32);
	}

	.sr-knob-l {
		left: 0;
	}

	.sr-knob-r {
		left: 1.05rem;
	}

	.sr-foam {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff 0 45%, #e4f4fd 72%, #b9e0f2 100%);
		border: 1.5px solid #9fd0e6;
		box-shadow: 0 0.12rem 0.25rem rgba(90, 130, 150, 0.2);
		z-index: 6;
		animation: sr-foam-bob 4s ease-in-out infinite;
	}

	.sr-foam::before {
		content: '';
		position: absolute;
		left: 20%;
		top: 20%;
		width: 26%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
	}

	.sr-foam-1 {
		bottom: 6.35rem;
		left: calc(50% - 5.9rem);
		width: 1.75rem;
		height: 1.75rem;
	}

	.sr-foam-2 {
		bottom: 6.95rem;
		left: calc(50% - 4.5rem);
		width: 1.15rem;
		height: 1.15rem;
		animation-delay: -1.4s;
	}

	.sr-foam-3 {
		bottom: 6.45rem;
		left: calc(50% + 4.5rem);
		width: 1.65rem;
		height: 1.65rem;
		animation-delay: -2.2s;
	}

	.sr-foam-4 {
		bottom: 6.1rem;
		left: calc(50% + 5.9rem);
		width: 1.05rem;
		height: 1.05rem;
		animation-delay: -0.7s;
	}

	@keyframes sr-foam-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.14rem) scale(1.04);
		}
	}

	.sr-steam {
		position: absolute;
		bottom: 8.1rem;
		width: 0.95rem;
		height: 2.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.92));
		filter: blur(1px);
		z-index: 7;
		animation: sr-steam-rise 3.8s ease-in-out infinite;
	}

	.sr-steam-1 {
		left: calc(50% - 3.4rem);
	}

	.sr-steam-2 {
		left: calc(50% + 0.1rem);
		height: 3rem;
		animation-delay: -1.3s;
	}

	.sr-steam-3 {
		left: calc(50% + 3.1rem);
		animation-delay: -2.5s;
	}

	@keyframes sr-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.85);
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.9rem) scale(1.18);
		}
	}

	.sr-duck {
		position: absolute;
		left: calc(50% - 8.95rem);
		bottom: 6.6rem;
		width: 2.55rem;
		height: 1.85rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 70% 30%, #4a342e 0 0.075rem, transparent 0.085rem),
			radial-gradient(circle at 36% 28%, #fff3b0, #ffd24a 58%, #f5a623 95%);
		box-shadow: 0 0.16rem 0.32rem rgba(140, 90, 20, 0.28);
		z-index: 8;
		animation: sr-duck-bob 3s ease-in-out infinite;
	}

	.sr-duck::after {
		content: '';
		position: absolute;
		left: 22%;
		top: 46%;
		width: 42%;
		height: 36%;
		border-radius: 50%;
		background: rgba(255, 244, 190, 0.75);
	}

	.sr-duck i {
		position: absolute;
		top: 0.32rem;
		right: -0.42rem;
		width: 0.8rem;
		height: 0.46rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
		z-index: 2;
	}

	@keyframes sr-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.22rem) rotate(3deg);
		}
	}

	.sr-drip {
		position: absolute;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
		background: #8fd0f0;
		z-index: 7;
		animation: sr-drip-fall 2.6s ease-in infinite;
	}

	.sr-drip-1 {
		left: calc(50% - 8.55rem);
		bottom: 7.5rem;
	}

	.sr-drip-2 {
		left: calc(50% - 8.55rem);
		bottom: 8.4rem;
		animation-delay: -1.3s;
	}

	@keyframes sr-drip-fall {
		0% {
			opacity: 0;
			transform: translateY(0) scale(0.7);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(1.1rem) scale(1);
		}
	}

	.sr-mat {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		bottom: 0.32rem;
		height: 0.82rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #f7c7cf 0 0.9rem, #fff7ec 0.9rem 1.8rem);
		border: 1.5px solid #e6aebb;
		box-shadow: 0 0.2rem 0.35rem rgba(90, 50, 30, 0.2);
		z-index: 5;
	}

	.sr-drop {
		position: absolute;
		left: 50%;
		bottom: 2.7rem;
		z-index: 9;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 10.4rem;
		padding: 0.36rem 0.95rem 0.36rem 0.42rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffefb, #fff3dd);
		border: 2px dashed #e0a24a;
		box-shadow:
			0 0.26rem 0 #c88f4f,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
			inset 0 0.12rem 0 #ffffff;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.sr-drop.waiting {
		animation: sr-drop-pulse 2.4s ease-in-out infinite;
	}

	.sr-drop.hot {
		border-style: solid;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf4, #ffe2a8);
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.42),
			0 0 1.4rem rgba(255, 205, 95, 0.75),
			0 0.5rem 0.9rem rgba(110, 70, 20, 0.32);
		animation: none;
		transform: translateX(-50%) scale(1.07);
	}

	@keyframes sr-drop-pulse {
		0%,
		100% {
			transform: translateX(-50%) scale(1);
			box-shadow:
				0 0.26rem 0 #c88f4f,
				0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
				0 0 0 0 rgba(245, 166, 35, 0);
		}
		50% {
			transform: translateX(-50%) scale(1.03);
			box-shadow:
				0 0.26rem 0 #c88f4f,
				0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
				0 0 0 0.34rem rgba(245, 166, 35, 0.24);
		}
	}

	.sr-drop-badge {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd67a, #f5a623 62%, #d98a10);
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5),
			0 0.18rem 0.3rem rgba(130, 80, 10, 0.35);
	}

	.sr-drop-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.12;
		text-align: left;
	}

	.sr-drop-copy strong {
		font-size: 0.84rem;
		color: #6a4527;
	}

	.sr-drop-copy small {
		font-size: 0.62rem;
		font-weight: 700;
		color: #9a6a2a;
	}

	.sr-drop-arrow {
		font-size: 1.05rem;
		font-weight: 800;
		color: #e08d16;
		animation: sr-arrow-bob 1.4s ease-in-out infinite;
	}

	@keyframes sr-arrow-bob {
		0%,
		100% {
			transform: translateY(-0.1rem);
		}
		50% {
			transform: translateY(0.14rem);
		}
	}

	.sr-bunny-wrap {
		position: absolute;
		left: max(0.5rem, calc(50% - 14.9rem));
		bottom: 0.95rem;
		width: 5.4rem;
		height: 5.4rem;
		z-index: 8;
		pointer-events: none;
	}

	.sr-bunny-shadow {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.05rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(90, 60, 30, 0.32), transparent 70%);
	}

	.sr-bunny {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.sr-seq {
		margin: 0.55rem auto 0.5rem;
		width: fit-content;
		max-width: calc(100% - 1.4rem);
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f3d3a2, #d9a15e);
		border: 2px solid #b9803f;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 244, 220, 0.6),
			0 0.22rem 0.4rem rgba(90, 55, 20, 0.22);
	}

	.sr-caddy {
		position: relative;
		margin: 0 0.7rem 0.7rem;
		padding: 0.8rem 0.6rem 0.75rem;
		border-radius: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 238, 210, 0.12) 0 0.3rem,
				transparent 0.3rem 1.5rem
			),
			linear-gradient(180deg, #dfa96b 0%, #c58a4c 45%, #a86d35 100%);
		border: 2px solid #96602c;
		box-shadow:
			0 0.36rem 0 #7f4f22,
			0 0.65rem 0.9rem rgba(80, 45, 15, 0.28),
			inset 0 0.18rem 0 rgba(255, 240, 215, 0.45);
	}

	.sr-caddy-lip {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0.22rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b87b42, #8f5a2a);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.3);
	}

	.sr-caddy-rope {
		position: absolute;
		top: 50%;
		width: 0.85rem;
		height: 2.6rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(0deg, #ecd6ae 0 0.2rem, #b99057 0.2rem 0.4rem);
		box-shadow: inset 0 0 0 2px rgba(110, 70, 30, 0.22);
		z-index: 0;
	}

	.sr-caddy-rope-l {
		left: -0.5rem;
	}

	.sr-caddy-rope-r {
		right: -0.5rem;
	}

	.sr-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		max-width: 40rem;
		margin: 0 auto;
	}

	.sr-card {
		flex: 1 1 5.2rem;
		max-width: 7.4rem;
		min-height: 6.7rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		padding: 0.62rem 0.3rem 0.45rem;
		border-radius: 1.05rem;
		border: 2px solid #e7d6b9;
		background: linear-gradient(180deg, #fffefb 0%, #fff8ea 62%, #f6e9d4 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(190, 160, 115, 0.35),
			0 0.3rem 0 #cfb28a,
			0 0.5rem 0.7rem rgba(70, 40, 10, 0.28);
		cursor: grab;
		touch-action: none;
	}

	.sr-card:hover:not(:disabled),
	.sr-card.lift {
		transform: translateY(-0.36rem) rotate(-1.5deg) scale(1.03);
		border-color: #f0c98a;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(190, 160, 115, 0.35),
			0 0.42rem 0 #cfb28a,
			0 0.8rem 1.1rem rgba(70, 40, 10, 0.32);
		z-index: 7;
	}

	.sr-card:active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.98);
		cursor: grabbing;
	}

	.sr-card.dragging {
		opacity: 0.32;
		border-style: dashed;
		border-color: #f5a623;
		box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.35);
		transform: scale(0.96);
	}

	.sr-card.good {
		z-index: 9;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffe9be);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0 1.4rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.3);
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sr-card.good::after {
		content: '';
		position: absolute;
		inset: -0.55rem;
		border-radius: 1.5rem;
		border: 3px solid rgba(245, 166, 35, 0.6);
		animation: bath-ring-ripple 760ms ease-out both;
		pointer-events: none;
	}

	.sr-card.wrong {
		z-index: 9;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fffefb, #ffe3e0);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.4rem 0.8rem rgba(120, 40, 35, 0.26);
		animation: bath-option-wobble 440ms ease-in-out 1;
	}

	.sr-card.hint {
		z-index: 8;
		border-color: #f5a623;
		background: linear-gradient(180deg, #f6fcf2, #dff2d6);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(93, 168, 95, 0.35),
			0 0 1.2rem rgba(255, 200, 90, 0.6),
			0 0.4rem 0.8rem rgba(120, 90, 20, 0.26);
		animation: sr-hint-pulse 1s ease-in-out infinite;
	}

	.sr-card.hint .sr-card-word {
		color: #2d6b32;
	}

	@keyframes sr-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	.sr-grip {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 1.5rem;
		height: 0.34rem;
		margin-left: -0.75rem;
		background: radial-gradient(circle, #d8bb92 0 0.07rem, transparent 0.08rem) 0 50% / 0.38rem
			0.34rem repeat-x;
		opacity: 0.9;
	}

	.sr-card-art {
		width: 3.3rem;
		height: 3.3rem;
		padding: 0.16rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f6fcff, #dbeff8 68%, #c3e2f0);
		box-shadow:
			inset 0 0.14rem 0.25rem rgba(110, 150, 170, 0.28),
			0 0.1rem 0 #ffffff;
	}

	.sr-card .sr-card-word {
		font-size: 0.72rem;
		color: #6a4527;
		letter-spacing: 0.01em;
	}

	.sr-ghost {
		position: fixed;
		z-index: 200;
		pointer-events: none;
		transform: translate(-50%, -62%);
	}

	.sr-ghost-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		width: 5.6rem;
		padding: 0.45rem 0.3rem 0.4rem;
		border-radius: 1.05rem;
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff1d8);
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.35),
			0 0.8rem 1.2rem rgba(70, 40, 10, 0.35);
		transform: rotate(-5deg) scale(1.08);
	}

	.sr-ghost-art {
		display: block;
		width: 3.2rem;
		height: 3.2rem;
		padding: 0.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f6fcff, #dbeff8 68%, #c3e2f0);
	}

	.sr-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sr-ghost-word {
		font-size: 0.72rem;
		font-weight: 800;
		color: #6a4527;
	}

	.sr-done {
		background: linear-gradient(180deg, #e4f6f0 0%, #fff8e6 55%, #ffe9d6 100%);
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.bath-pips {
			margin-top: 0.15rem;
		}

		.bath-mission {
			margin-top: 0.25rem;
			padding: 0.26rem 0.55rem 0.24rem;
		}

		.bath-prompt {
			font-size: 1.32rem;
		}

		.bath-step-count {
			font-size: 0.72rem;
		}

		.bath-hint {
			font-size: 0.82rem;
		}

		.sr-helper {
			margin-top: 0.25rem;
			font-size: 0.78rem;
			line-height: 1.22;
			padding: 0.24rem 0.5rem;
		}

		.bath-stage {
			margin-top: 0.35rem;
			border-radius: 1.15rem;
			border-width: 2px;
		}

		.sr-feedback {
			margin-top: 0.25rem;
			min-height: 1.9rem;
		}

		.bath-scene-tag {
			font-size: 0.56rem;
			padding: 0.24rem 0.45rem;
		}

		.seq-slot {
			width: 1.75rem;
			height: 1.75rem;
			font-size: 0.64rem;
		}

		.sr-scene {
			height: 12.4rem;
		}

		.sr-beam {
			left: 0.4rem;
			width: 3.6rem;
		}

		.sr-beam-2 {
			left: 3.6rem;
			width: 2rem;
		}

		.sr-window {
			top: 1.3rem;
			left: 0.45rem;
			width: 4rem;
			height: 4.5rem;
			border-width: 0.24rem;
			border-radius: 2rem 2rem 0.35rem 0.35rem;
		}

		.sr-sun {
			top: 0.7rem;
			right: 0.45rem;
			width: 1.25rem;
			height: 1.25rem;
		}

		.sr-cloud-1 {
			top: 2rem;
			left: 0.3rem;
			width: 1.3rem;
		}

		.sr-cloud-2 {
			top: 3rem;
			left: 1.1rem;
			width: 1rem;
		}

		.sr-sill {
			top: 5.7rem;
			left: 0.15rem;
			width: 4.7rem;
			height: 0.38rem;
		}

		.sr-pot {
			left: 0.6rem;
			bottom: 0.34rem;
			width: 1.3rem;
			height: 0.95rem;
		}

		.sr-pot b {
			left: 0.5rem;
			bottom: 0.82rem;
			width: 0.34rem;
			height: 0.9rem;
		}

		.sr-pot b:nth-child(2) {
			height: 1.1rem;
		}

		.sr-mirror {
			top: 1.05rem;
			left: 5.05rem;
			width: 4.1rem;
			height: 4.1rem;
			border-width: 0.28rem;
		}

		.sr-shine {
			top: 0.7rem;
			left: 0.65rem;
			width: 1.4rem;
			height: 0.38rem;
		}

		.sr-shelf {
			top: 4.55rem;
			left: calc(50% + 1.4rem);
			width: 7.5rem;
			height: 0.4rem;
		}

		.sr-bottle-1 {
			left: 0.35rem;
			width: 1rem;
			height: 2.1rem;
		}

		.sr-bottle-2 {
			left: 1.6rem;
			width: 1.3rem;
			height: 1.65rem;
		}

		.sr-bottle-3 {
			left: 3.15rem;
			width: 1.1rem;
			height: 1.9rem;
		}

		.sr-bottle-4,
		.sr-towels {
			display: none;
		}

		.sr-hang {
			right: 0.15rem;
			top: 0.55rem;
			width: 3.3rem;
			height: 6rem;
		}

		.sr-rope {
			height: 1.9rem;
		}

		.sr-hang-pot {
			left: 0.75rem;
			top: 1.8rem;
			width: 1.8rem;
			height: 1.5rem;
		}

		.sr-leaf {
			top: 2.25rem;
			left: 1.62rem;
			width: 0.48rem;
			height: 2.7rem;
		}

		.sr-leaf-2 {
			height: 3.2rem;
		}

		.sr-rug {
			width: 21rem;
			height: 2rem;
		}

		.sr-tub {
			bottom: 0.7rem;
			width: 15.2rem;
			height: 5.7rem;
		}

		.sr-foot {
			width: 1.2rem;
			height: 1.2rem;
		}

		.sr-foot-l {
			left: 1.9rem;
		}

		.sr-foot-r {
			right: 1.9rem;
		}

		.sr-faucet {
			left: auto;
			right: 0.65rem;
			top: 0.1rem;
			transform: scale(0.84);
			transform-origin: 100% 0;
		}

		.sr-foam-1 {
			bottom: 4.9rem;
			left: calc(50% - 4.95rem);
			width: 1.35rem;
			height: 1.35rem;
		}

		.sr-foam-2 {
			bottom: 5.35rem;
			left: calc(50% - 3.95rem);
			width: 0.9rem;
			height: 0.9rem;
		}

		.sr-foam-3 {
			bottom: 4.95rem;
			left: calc(50% + 3.9rem);
			width: 1.25rem;
			height: 1.25rem;
		}

		.sr-foam-4 {
			bottom: 4.75rem;
			left: calc(50% + 4.95rem);
			width: 0.8rem;
			height: 0.8rem;
		}

		.sr-steam {
			bottom: 6.3rem;
			width: 0.8rem;
			height: 2.1rem;
		}

		.sr-steam-1 {
			left: calc(50% - 2.8rem);
		}

		.sr-steam-2 {
			left: calc(50% - 0.1rem);
			height: 2.4rem;
		}

		.sr-steam-3 {
			left: calc(50% + 2.5rem);
		}

		.sr-duck {
			left: calc(50% - 6.85rem);
			bottom: 5.05rem;
			width: 2rem;
			height: 1.45rem;
		}

		.sr-duck i {
			top: 0.25rem;
			right: -0.33rem;
			width: 0.62rem;
			height: 0.36rem;
		}

		.sr-drip-1 {
			left: calc(50% - 6.35rem);
			bottom: 5.75rem;
		}

		.sr-drip-2 {
			left: calc(50% - 6.35rem);
			bottom: 6.55rem;
		}

		.sr-mat {
			left: 0.4rem;
			right: 0.4rem;
			bottom: 0.25rem;
			height: 0.66rem;
			background-size: auto 100%;
		}

		.sr-bunny-wrap {
			left: 0.5rem;
			bottom: 0.75rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.sr-drop {
			bottom: 1.55rem;
			width: 9.6rem;
			min-width: 0;
			gap: 0.36rem;
			padding: 0.26rem 0.6rem 0.26rem 0.3rem;
			border-radius: 0.95rem;
		}

		.sr-drop-badge {
			width: 1.85rem;
			height: 1.85rem;
			font-size: 0.82rem;
		}

		.sr-drop-copy strong {
			font-size: 0.74rem;
		}

		.sr-drop-copy small {
			font-size: 0.54rem;
		}

		.sr-drop-arrow {
			font-size: 0.9rem;
		}

		.sr-seq {
			margin: 0.2rem auto 0.2rem;
			padding: 0.2rem 0.4rem;
			gap: 0.24rem;
		}

		.sr-caddy {
			margin: 0 0.42rem 0.32rem;
			padding: 0.22rem 0.4rem 0.2rem;
			border-radius: 0.95rem;
		}

		.sr-caddy-rope {
			display: none;
		}

		.sr-options {
			gap: 0.42rem;
		}

		.sr-card {
			flex: 1 1 4.3rem;
			min-height: 4.4rem;
			padding: 0.36rem 0.2rem 0.24rem;
			border-radius: 0.9rem;
			gap: 0.08rem;
		}

		.sr-grip {
			top: 0.22rem;
			width: 1.2rem;
			margin-left: -0.6rem;
		}

		.sr-card-art {
			width: 2.75rem;
			height: 2.75rem;
			padding: 0.12rem;
		}

		.sr-card .sr-card-word {
			font-size: 0.64rem;
		}

		.bath-done {
			padding: 0.95rem 0.65rem 0.95rem;
		}

		.bath-win-art {
			gap: 0.8rem;
			padding: 0.42rem 0.95rem;
			border-radius: 1.15rem;
		}

		.bath-win-cue {
			width: 3.4rem;
			height: 3.4rem;
		}

		.bath-done h2 {
			font-size: 1.38rem;
		}

		.bath-done-sub {
			font-size: 0.95rem;
		}

		.bath-done-extra {
			font-size: 0.74rem;
		}

		.bath-win-stars {
			font-size: 1.55rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.sr-wrap.reduced :global(*),
	.sr-wrap.reduced :global(*::before),
	.sr-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.sr-wrap.reduced .bath-burst {
		display: none !important;
	}

	.sr-wrap.reduced .sr-card.good,
	.sr-wrap.reduced .sr-card.wrong,
	.sr-wrap.reduced .sr-card.hint,
	.sr-wrap.reduced .sr-card.lift,
	.sr-wrap.reduced .sr-bunny.hop,
	.sr-wrap.reduced .seq-slot.full,
	.sr-wrap.reduced .seq-slot.next {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.sr-wrap :global(*),
		.sr-wrap :global(*::before),
		.sr-wrap :global(*::after),
		.sr-ghost,
		.sr-ghost * {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.sr-wrap .bath-burst {
			display: none !important;
		}

		.sr-wrap .sr-card.good,
		.sr-wrap .sr-card.wrong,
		.sr-wrap .sr-card.hint,
		.sr-wrap .sr-card.lift,
		.sr-wrap .sr-bunny.hop,
		.sr-wrap .seq-slot.full,
		.sr-wrap .seq-slot.next,
		.sr-ghost-card {
			transform: none !important;
		}
	}
</style>
