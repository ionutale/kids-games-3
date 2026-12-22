<script lang="ts">
	/**
	 * Ask or grab — Sunny slide.
	 * A morning playground with LumiSun, drifting clouds, a slide, a swing,
	 * hopscotch, flowers, butterflies, an easel picture and Bunny as playmate.
	 * The round's scene sits on a wooden easel above two chunky icon cards
	 * (Ask / Grab) in the round's option order. Tap a card, or drag it up onto
	 * the easel (44 px threshold, dragged card ghost, hot easel, Escape cancels).
	 * A right answer turns honey + green with a ✓, sends 6 sparks, hops Bunny,
	 * bounces the card and holds localized "Yes!" for 1040 ms while the current
	 * pip waits empty, then fills and advances (or shows the win card with
	 * realistic apple + watermelon in a dashed frame, 3 stars and Next level /
	 * Play again / All levels). A wrong answer wobbles coral and locks taps for
	 * 900 ms with localized "Try again!" (misses counted, no fail state). Hints
	 * arrive after 20 s idle or "? Help": stage 1 explains the picture, stage 2
	 * honey-highlights the answer card.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_ASK_GRAB_LEVEL,
		ASK_GRAB_ROUNDS,
		getAskGrabLevel,
		pickRounds,
		type AskGrabId,
		type AskGrabRound
	} from '#lib/ask-grab.js';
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
	const DRAG_DISTANCE = 44;
	const DRAG_SLOP = 8;

	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	interface DragState {
		option: AskGrabId;
		dx: number;
		dy: number;
		gx: number;
		gy: number;
		ready: boolean;
		pull: number;
	}

	let rounds = $state<AskGrabRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: ASK_GRAB_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<AskGrabId | null>(null);
	let wrongValue = $state<AskGrabId | null>(null);
	let drag = $state<DragState | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let stageEl = $state<HTMLDivElement | null>(null);
	let pointer: {
		id: number;
		option: AskGrabId;
		x: number;
		y: number;
		moved: boolean;
	} | null = null;
	let suppressClickUntil = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getAskGrabLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const chosenValue = $derived(picked);
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/ask-grab', { locale }));
	const nextHref = $derived(localizeHref(`/play/ask-grab/${levelNumber + 1}`, { locale }));

	function labelFor(value: AskGrabId): string {
		return value === 'ask' ? m.askgrab_ask() : m.askgrab_grab();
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
		pointer = null;
		drag = null;
		suppressClickUntil = 0;
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won && feedback === null) idleHint = true;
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
		pips = Array.from({ length: ASK_GRAB_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: ASK_GRAB_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['ask-grab'].cleared, levelNumber);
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
		window.addEventListener('keydown', onWindowKeydown);
		return () => {
			query.removeEventListener('change', onChange);
			window.removeEventListener('keydown', onWindowKeydown);
		};
	});

	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (!pointer && !drag) return;
		pointer = null;
		drag = null;
		suppressClickUntil = performance.now() + 400;
	}

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: AskGrabId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		pointer = null;
		drag = null;
		const roundAt = roundIndex;
		const last = roundAt + 1 >= ASK_GRAB_ROUNDS;
		if (value === current.answer) {
			clearRoundTimers();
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
					clearLevel(progress, 'ask-grab', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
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

	// ── Drag a card up onto the easel (tap always works) ──────────────────────
	function inZone(selector: string, x: number, y: number, margin: number): boolean {
		const el = stageEl?.querySelector(selector);
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return (
			x >= r.left - margin && x <= r.right + margin && y >= r.top - margin && y <= r.bottom + margin
		);
	}

	function evaluateDrag(
		dx: number,
		dy: number,
		x: number,
		y: number
	): { ready: boolean; pull: number } {
		const pull = Math.max(0, Math.min(1, -dy / DRAG_DISTANCE));
		const overEasel = inZone('.pl-frame', x, y, 14);
		return { ready: overEasel || dy <= -DRAG_DISTANCE, pull };
	}

	function dragStyle(option: AskGrabId): string | undefined {
		if (!drag || drag.option !== option) return undefined;
		return `--dx:${drag.dx.toFixed(1)}px; --dy:${drag.dy.toFixed(1)}px; --pull:${drag.pull.toFixed(3)};`;
	}

	function onOptionDown(event: PointerEvent, option: AskGrabId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointer = { id: event.pointerId, option, x: event.clientX, y: event.clientY, moved: false };
		suppressClickUntil = 0;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
	}

	function onOptionMove(event: PointerEvent, option: AskGrabId): void {
		if (!pointer || pointer.id !== event.pointerId || pointer.option !== option) return;
		if (won || feedback !== null) return;
		const dx = event.clientX - pointer.x;
		const dy = event.clientY - pointer.y;
		if (!pointer.moved) {
			if (Math.hypot(dx, dy) < DRAG_SLOP) return;
			pointer.moved = true;
		}
		const verdict = evaluateDrag(dx, dy, event.clientX, event.clientY);
		const stageRect = stageEl?.getBoundingClientRect();
		const gx = stageRect ? event.clientX - stageRect.left : 0;
		const gy = stageRect ? event.clientY - stageRect.top : 0;
		drag = { option, dx, dy, gx, gy, ready: verdict.ready, pull: verdict.pull };
		if (event.cancelable) event.preventDefault();
	}

	function onOptionUp(event: PointerEvent, option: AskGrabId): void {
		if (!pointer) {
			// Escape, cancel or a level reset cleared the drag while the pointer was
			// down: swallow the synthetic click that follows this release.
			suppressClickUntil = performance.now() + 400;
			return;
		}
		if (pointer.id !== event.pointerId || pointer.option !== option) return;
		const p = pointer;
		const dx = event.clientX - p.x;
		const dy = event.clientY - p.y;
		pointer = null;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
		if (!p.moved) {
			drag = null;
			return;
		}
		const verdict = evaluateDrag(dx, dy, event.clientX, event.clientY);
		drag = null;
		suppressClickUntil = performance.now() + 400;
		if (verdict.ready) answer(option);
	}

	function onOptionCancel(event: PointerEvent): void {
		if (!pointer || pointer.id !== event.pointerId) return;
		pointer = null;
		drag = null;
		suppressClickUntil = performance.now() + 400;
	}

	function onOptionClick(event: MouseEvent, option: AskGrabId): void {
		if (suppressClickUntil > performance.now()) {
			suppressClickUntil = 0;
			event.preventDefault();
			return;
		}
		answer(option);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.askgrab_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="pl-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pl-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optIcon()}
	<span class="pl-opt-icon" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="pl-prompt">…</p>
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
			<div class="pl-wrap" class:reduced>
				<p class="pl-prompt">{m.askgrab_prompt()}</p>
				<p class="pl-helper">{m.askgrab_easel_hint()}</p>
				<div class="pips pl-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip pl-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						bind:this={stageEl}
						class="pl-stage"
						class:reduced
						data-variant="A"
						data-gesture="tap-or-drag-up"
						data-drag-target="easel"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={chosenValue ?? ''}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
						data-dragging={drag?.option ?? ''}
						data-drag-ready={drag?.ready ? 'true' : 'false'}
					>
						<div class="pl-scene" aria-hidden="true">
							<span class="pl-sky-glow"></span>
							<span class="pl-lumi"><LumiSun size="3.6rem" /></span>
							<span class="pl-cloud pl-cloud-1"></span>
							<span class="pl-cloud pl-cloud-2"></span>
							<span class="pl-cloud pl-cloud-3"></span>
							<span class="pl-hill pl-hill-1"></span>
							<span class="pl-hill pl-hill-2"></span>
							<span class="pl-hill pl-hill-3"></span>
							<span class="pl-ground"></span>
							<span class="pl-tree pl-tree-1"></span>
							<span class="pl-tree pl-tree-2"></span>
							<span class="pl-butterfly pl-butterfly-1"></span>
							<span class="pl-butterfly pl-butterfly-2"></span>
						</div>
						<div class="pl-top">
							<span class="pl-swing" aria-hidden="true">
								<i class="pl-swing-top"></i>
								<i class="pl-swing-rope"></i>
								<i class="pl-swing-seat"></i>
							</span>
							<span class="pl-slide" aria-hidden="true">
								<i class="pl-slide-ladder"></i>
								<i class="pl-slide-top"></i>
								<i class="pl-slide-chute"></i>
								<i class="pl-slide-foot"></i>
							</span>
							<span class="pl-flower pl-flower-1" aria-hidden="true"></span>
							<span class="pl-flower pl-flower-2" aria-hidden="true"></span>
							<span class="pl-flower pl-flower-3" aria-hidden="true"></span>
							<span class="pl-hopscotch" aria-hidden="true"><i>1</i><i>2</i><i>3</i><i>4</i></span>
							<div class="pl-easel">
								<span class="pl-easel-leg pl-easel-leg-l" aria-hidden="true"></span>
								<span class="pl-easel-leg pl-easel-leg-r" aria-hidden="true"></span>
								<span class="pl-easel-tray" aria-hidden="true"></span>
								<div
									class="pl-frame"
									class:good={correct}
									class:drop-hot={drag !== null}
									class:drop-ready={drag?.ready === true}
									data-dropzone="easel"
								>
									<span class="pl-tape" aria-hidden="true"></span>
									<div class="pl-art">
										<BatchSceneArt game="ask-grab" scene={current.scene} />
									</div>
									<span class="pl-frame-tag">{m.shapes_hint_this()}</span>
									{#if correct}<span class="pl-ribbon" aria-hidden="true"></span>{/if}
								</div>
							</div>
							<div class="pl-bunny" class:hop={correct} aria-hidden="true">
								<span class="pl-bunny-shadow"></span>
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
						</div>
						<div class="pl-options" role="group" aria-label={m.askgrab_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === wrongValue}
								{@const hinted = hintValue === option}
								<button
									type="button"
									class="pl-card"
									class:good={chosen}
									class:wrong={bad}
									class:hint={hinted}
									class:dragging={drag?.option === option}
									class:drag-ready={drag?.option === option && drag.ready}
									data-option={option}
									data-kind={option}
									data-index={index}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-drag-state={drag?.option === option
										? drag.ready
											? 'ready'
											: 'dragging'
										: 'idle'}
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									style={dragStyle(option)}
									onpointerdown={(e) => onOptionDown(e, option)}
									onpointermove={(e) => onOptionMove(e, option)}
									onpointerup={(e) => onOptionUp(e, option)}
									onpointercancel={onOptionCancel}
									onclick={(e) => onOptionClick(e, option)}
								>
									<span class="pl-grip" aria-hidden="true"><i></i><i></i><i></i></span>
									{@render optIcon()}
									<span class="pl-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="pl-tick" aria-hidden="true">✓</span>
										{@render sparks()}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback pl-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box pl-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.askgrab_easel_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="pl-wrap" class:reduced>
				<div
					class="pl-stage pl-done"
					data-variant="A"
					data-phase="done"
					data-board={ASK_GRAB_ROUNDS}
					data-level={levelNumber}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win pl-win">
						<div class="pl-win-art" aria-hidden="true">
							<span class="pl-win-cue" data-fruit="apple"><FruitArt fruit="apple" i={0} /></span>
							<span class="pl-win-cue" data-fruit="watermelon">
								<FruitArt fruit="watermelon" i={2} />
							</span>
						</div>
						<div class="pl-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						{#if levelNumber >= MAX_ASK_GRAB_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_ASK_GRAB_LEVEL}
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
			<p class="pl-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.pl-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.pl-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.pl-helper {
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

	.pl-pips {
		margin: 0.45rem 0 0.5rem;
		gap: 0.5rem;
	}

	.pl-pips .pl-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.pl-pips .pl-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.pl-feedback {
		margin: 0.5rem 0 0.1rem;
	}

	.pl-hint {
		margin-top: 0.8rem;
	}

	/* ── Sunny slide stage ─────────────────────────────────────────────────── */
	.pl-stage {
		--ask-1: #7cc4f2;
		--ask-2: #3f93d8;
		--ask-glow: rgba(90, 169, 230, 0.5);
		--grab-1: #ff8e6e;
		--grab-2: #e4574f;
		--grab-glow: rgba(228, 87, 79, 0.45);
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background: linear-gradient(
			180deg,
			#8fd0ff 0%,
			#c4e7ff 34%,
			#e6f6ff 55%,
			#b7e28f 55.2%,
			#8ecb68 100%
		);
		padding: 0.45rem 0.65rem 0.9rem;
	}

	.pl-stage[data-phase='done'] {
		background:
			radial-gradient(circle at 50% 0%, #fff3c4 0%, transparent 55%),
			linear-gradient(180deg, #cdeaff, #fff6e2 60%, #ffeccb);
		border-color: #e6d3b4;
		padding: 0.45rem;
	}

	.pl-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.pl-frame-tag {
		position: absolute;
		left: 50%;
		bottom: -0.66rem;
		transform: translateX(-50%);
		z-index: 8;
		padding: 0.08rem 0.58rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9a363;
		color: #8f5a1e;
		font-size: 0.63rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		line-height: 1.35;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
		pointer-events: none;
	}

	.pl-ribbon {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0.45rem;
		height: 0.62rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #f5a623, #ffd166 45%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 200, 80, 0.85);
		transform-origin: left center;
		animation: pl-ribbon-sweep 640ms cubic-bezier(0.25, 1, 0.4, 1) both;
		pointer-events: none;
		z-index: 6;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.pl-sky-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 86% 12%, rgba(255, 244, 180, 0.75) 0%, transparent 34%);
	}

	.pl-lumi {
		position: absolute;
		top: 0.3rem;
		right: 7%;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 1;
		display: grid;
		place-items: center;
		filter: drop-shadow(0 0 0.85rem rgba(255, 210, 74, 0.8));
	}

	.pl-lumi :global(svg) {
		width: 100% !important;
		height: 100% !important;
	}

	.pl-cloud {
		position: absolute;
		width: 4.5rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.3rem 0.5rem rgba(90, 150, 200, 0.16);
		animation: pl-cloud-drift 12s ease-in-out infinite alternate;
	}

	.pl-cloud::before,
	.pl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pl-cloud::before {
		left: 0.7rem;
		top: -0.62rem;
		width: 1.8rem;
		height: 1.5rem;
	}

	.pl-cloud::after {
		left: 2.2rem;
		top: -0.4rem;
		width: 1.4rem;
		height: 1.2rem;
	}

	.pl-cloud-1 {
		top: 1.15rem;
		left: 6%;
	}

	.pl-cloud-2 {
		top: 2.55rem;
		left: 27%;
		transform: scale(0.72);
		opacity: 0.92;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.pl-cloud-3 {
		top: 0.85rem;
		left: 46%;
		transform: scale(0.55);
		opacity: 0.85;
		animation-duration: 18s;
		animation-delay: -4s;
	}

	.pl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pl-hill-1 {
		top: 7.6rem;
		left: -10%;
		width: 58%;
		height: 6.2rem;
		background: linear-gradient(180deg, #b4e18e, #98cf73);
	}

	.pl-hill-2 {
		top: 8rem;
		right: -12%;
		width: 66%;
		height: 6.4rem;
		background: linear-gradient(180deg, #9fd67a, #84c261);
	}

	.pl-hill-3 {
		top: 9.1rem;
		left: 22%;
		width: 44%;
		height: 4.8rem;
		background: #8cc868;
		opacity: 0.9;
	}

	.pl-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.9rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.07) 0 1.4rem,
				transparent 1.4rem 3rem
			),
			linear-gradient(180deg, #97d276 0%, #7dbb5e 46%, #68a84d 100%);
		border-top: 3px solid rgba(255, 255, 255, 0.22);
	}

	.pl-tree {
		position: absolute;
		width: 2.3rem;
		height: 3rem;
		z-index: 1;
	}

	.pl-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #b98450, #946336);
		transform: translateX(-50%);
	}

	.pl-tree::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 2.3rem;
		height: 2.2rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 35% 30%, #9bd874, #6fb656 65%, #5aa048);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 90, 40, 0.15),
			0 0.2rem 0.3rem rgba(40, 80, 30, 0.18);
	}

	.pl-tree-1 {
		top: 5.1rem;
		left: 3.4rem;
	}

	.pl-tree-2 {
		top: 5.5rem;
		right: 4.1rem;
		transform: scale(0.86);
	}

	.pl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.72rem;
		animation: pl-butterfly-flutter 3s ease-in-out infinite;
	}

	.pl-butterfly-1 {
		top: 3.4rem;
		left: 15%;
	}

	.pl-butterfly-2 {
		top: 2.5rem;
		right: 12.5%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
	}

	.pl-butterfly::before,
	.pl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pl-top {
		position: relative;
		z-index: 2;
		height: 9.4rem;
	}

	.pl-swing {
		position: absolute;
		top: 0.55rem;
		left: 0.95rem;
		width: 3.3rem;
		height: 4.9rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: pl-swing-sway 3.4s ease-in-out infinite;
	}

	.pl-swing-top {
		position: absolute;
		top: 0.1rem;
		left: 0;
		right: 0;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #ffcf7a, #e79a2a);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.25);
	}

	.pl-swing-top::before,
	.pl-swing-top::after {
		content: '';
		position: absolute;
		top: 0.26rem;
		width: 0.3rem;
		height: 2.4rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		transform-origin: top center;
	}

	.pl-swing-top::before {
		left: 0.16rem;
		transform: rotate(17deg);
	}

	.pl-swing-top::after {
		right: 0.16rem;
		transform: rotate(-17deg);
	}

	.pl-swing-rope {
		position: absolute;
		left: 0.82rem;
		top: 0.42rem;
		width: 1.66rem;
		height: 2.35rem;
		border-left: 2px solid #9a6a3a;
		border-right: 2px solid #9a6a3a;
	}

	.pl-swing-seat {
		position: absolute;
		left: 0.52rem;
		top: 2.66rem;
		width: 2.26rem;
		height: 0.52rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffcf7a, #e79a2a);
		box-shadow:
			0 0.15rem 0 #b97c42,
			0 0.28rem 0.4rem rgba(80, 45, 15, 0.25);
	}

	.pl-slide {
		position: absolute;
		top: 1.55rem;
		right: 0.75rem;
		width: 4.4rem;
		height: 6.7rem;
		z-index: 1;
	}

	.pl-slide-ladder {
		position: absolute;
		right: 0.3rem;
		top: 0.45rem;
		width: 0.64rem;
		height: 4.9rem;
		border-radius: 0.25rem;
		background: repeating-linear-gradient(0deg, #f0c07c 0 0.46rem, #b97c42 0.46rem 0.62rem);
		box-shadow:
			inset 2px 0 0 #b97c42,
			inset -2px 0 0 #b97c42,
			0 0.15rem 0.25rem rgba(80, 45, 15, 0.22);
	}

	.pl-slide-top {
		position: absolute;
		right: 0.08rem;
		top: 0.22rem;
		width: 2rem;
		height: 0.56rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffd27a, #f5a623);
		box-shadow:
			0 0.15rem 0 #c4841a,
			0 0.25rem 0.35rem rgba(80, 45, 15, 0.22);
	}

	.pl-slide-chute {
		position: absolute;
		left: 1.6rem;
		top: 0.78rem;
		width: 0.72rem;
		height: 3.95rem;
		border-radius: 0.65rem;
		background: linear-gradient(180deg, #ffc078, #ff8a5c 55%, #e4574f);
		transform: rotate(26deg);
		transform-origin: top center;
		box-shadow:
			inset 0.18rem 0 0 rgba(255, 255, 255, 0.45),
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.28);
	}

	.pl-slide-foot {
		position: absolute;
		left: 0.15rem;
		top: 4.55rem;
		width: 1.9rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(40, 80, 30, 0.28);
		filter: blur(1px);
	}

	.pl-flower {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 34%, #fffdf7 36% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff,
			0 -0.34rem 0 -0.1rem #ffffff,
			0 0 0.25rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
		animation: pl-flower-sway 3.4s ease-in-out infinite;
	}

	.pl-flower-1 {
		left: 5.9rem;
		bottom: 0.55rem;
	}

	.pl-flower-2 {
		right: 7.6rem;
		bottom: 0.35rem;
		animation-delay: -1.1s;
	}

	.pl-flower-3 {
		right: 1.1rem;
		bottom: 0.6rem;
		animation-delay: -2s;
	}

	.pl-hopscotch {
		position: absolute;
		right: 5.3rem;
		bottom: 0.35rem;
		z-index: 2;
		display: flex;
		gap: 0.24rem;
		align-items: flex-end;
	}

	.pl-hopscotch i {
		display: grid;
		place-items: center;
		width: 1.22rem;
		height: 1.22rem;
		border-radius: 0.32rem;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(255, 255, 255, 0.16);
		color: rgba(255, 255, 255, 0.92);
		font-style: normal;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1;
	}

	.pl-hopscotch i:nth-child(2) {
		transform: translateY(-0.4rem);
		background: rgba(245, 166, 35, 0.38);
	}

	.pl-hopscotch i:nth-child(4) {
		transform: translateY(-0.4rem);
		background: rgba(255, 255, 255, 0.26);
	}

	.pl-easel {
		position: absolute;
		left: 50%;
		top: 0.4rem;
		transform: translateX(-50%);
		width: 11.8rem;
		height: 8.6rem;
		z-index: 3;
	}

	.pl-easel-leg {
		position: absolute;
		bottom: -0.75rem;
		width: 0.5rem;
		height: 2.1rem;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #d9a363, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.2);
		transform-origin: top center;
	}

	.pl-easel-leg-l {
		left: 1.5rem;
		transform: rotate(-13deg);
	}

	.pl-easel-leg-r {
		right: 1.5rem;
		transform: rotate(13deg);
	}

	.pl-easel-tray {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: -0.2rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e8bc80, #b97c42);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.25);
		z-index: 3;
	}

	.pl-frame {
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		width: 10.9rem;
		height: 8.35rem;
		padding: 0.48rem;
		border-radius: 1.15rem;
		border: 4px solid #d9a363;
		background: linear-gradient(180deg, #fffefb, #fff0d4);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.42rem 0 #b97c42,
			0 0.78rem 1.1rem rgba(60, 35, 10, 0.3);
		z-index: 2;
		transition: box-shadow 180ms ease;
	}

	.pl-frame > .pl-art {
		border-radius: 0.72rem;
		overflow: hidden;
		background: #eaf6ff;
	}

	.pl-tape {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 2.4rem;
		height: 0.72rem;
		border-radius: 0.15rem;
		background: rgba(255, 246, 214, 0.86);
		border-left: 1px dashed rgba(180, 140, 80, 0.45);
		border-right: 1px dashed rgba(180, 140, 80, 0.45);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.16);
		transform: translateX(-50%) rotate(-2deg);
		z-index: 4;
	}

	.pl-frame.drop-hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.52rem rgba(245, 166, 35, 0.35),
			0 0 1.7rem rgba(255, 210, 74, 0.9),
			0 0.42rem 0 #b97c42;
	}

	.pl-frame.drop-ready {
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.28rem #5fae62,
			0 0 0 0.52rem rgba(245, 166, 35, 0.55),
			0 0 1.9rem rgba(255, 210, 74, 0.95),
			0 0.42rem 0 #b97c42;
	}

	.pl-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(255, 210, 74, 0.85),
			0 0.42rem 0 #b97c42;
		animation: pl-frame-pop 640ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-frame .pl-frame-tag {
		bottom: auto;
		top: -0.82rem;
		left: -0.3rem;
		transform: rotate(-6deg);
	}

	.pl-bunny {
		position: absolute;
		left: 0.5rem;
		bottom: 0.05rem;
		width: 4.8rem;
		height: 4.8rem;
		z-index: 4;
		filter: drop-shadow(0 0.35rem 0.45rem rgba(40, 70, 20, 0.28));
	}

	.pl-bunny-shadow {
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 0.05rem;
		height: 0.55rem;
		border-radius: 50%;
		background: rgba(40, 80, 30, 0.26);
		filter: blur(1px);
	}

	.pl-bunny :global(svg) {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-bunny.hop {
		animation: pl-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Cards ─────────────────────────────────────────────────────────────── */
	.pl-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 34rem;
		margin: 0.15rem auto 0;
	}

	.pl-card {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		width: 100%;
		min-width: 0;
		min-height: 5.4rem;
		padding: 0.85rem 0.85rem 0.7rem;
		border: 3px solid #e6cfab;
		border-radius: 1.35rem;
		background: linear-gradient(180deg, #fffefb 0%, #fff5e2 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.42rem 0 #d8bd94,
			0 0.72rem 1rem rgba(70, 45, 15, 0.22);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.85rem;
		line-height: 1.12;
		text-align: center;
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			filter 180ms ease;
	}

	.pl-card:disabled {
		cursor: default;
		opacity: 1;
	}

	.pl-card:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.pl-card[data-kind='ask'] {
		--k1: var(--ask-1);
		--k2: var(--ask-2);
		--k-glow: var(--ask-glow);
	}

	.pl-card[data-kind='grab'] {
		--k1: var(--grab-1);
		--k2: var(--grab-2);
		--k-glow: var(--grab-glow);
	}

	.pl-card:hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.3rem) rotate(-0.6deg);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.55rem 0 #d8bd94,
			0 0.95rem 1.3rem rgba(70, 45, 15, 0.24);
	}

	.pl-card:nth-child(2):hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.3rem) rotate(0.6deg);
	}

	.pl-card:active:not(:disabled):not(.dragging) {
		transform: translateY(0.14rem) scale(0.985);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.2rem 0 #d8bd94,
			0 0.4rem 0.6rem rgba(70, 45, 15, 0.2);
	}

	.pl-grip {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		display: flex;
		gap: 0.2rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.pl-grip i {
		width: 0.24rem;
		height: 0.24rem;
		border-radius: 50%;
		background: rgba(154, 106, 58, 0.42);
	}

	.pl-grip i:nth-child(2) {
		background: rgba(245, 166, 35, 0.9);
	}

	.pl-opt-icon {
		position: relative;
		flex: none;
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.85rem;
		background: linear-gradient(180deg, var(--k1), var(--k2));
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.2rem 0 rgba(20, 30, 60, 0.16),
			0 0.2rem 0.35rem rgba(40, 25, 10, 0.25);
		pointer-events: none;
	}

	.pl-opt-icon i {
		display: none;
		position: absolute;
		width: 13%;
		height: 34%;
		border-radius: 999px;
		background: #fff;
	}

	.pl-card[data-kind='grab'] .pl-opt-icon i {
		display: block;
	}

	.pl-card[data-kind='grab'] .pl-opt-icon i:nth-child(1) {
		left: 24%;
		top: 19%;
	}

	.pl-card[data-kind='grab'] .pl-opt-icon i:nth-child(2) {
		left: 40%;
		top: 13%;
		height: 38%;
	}

	.pl-card[data-kind='grab'] .pl-opt-icon i:nth-child(3) {
		left: 56%;
		top: 15%;
		height: 36%;
	}

	.pl-card[data-kind='grab'] .pl-opt-icon i:nth-child(4) {
		left: 72%;
		top: 23%;
		height: 28%;
	}

	.pl-card[data-kind='ask'] .pl-opt-icon::before {
		content: '';
		position: absolute;
		left: 15%;
		top: 19%;
		width: 70%;
		height: 48%;
		border-radius: 34% / 44%;
		background:
			radial-gradient(circle at 30% 52%, var(--k2) 0 8%, transparent 9%),
			radial-gradient(circle at 50% 52%, var(--k2) 0 8%, transparent 9%),
			radial-gradient(circle at 70% 52%, var(--k2) 0 8%, transparent 9%), #fff;
		box-shadow: 0 0.1rem 0.15rem rgba(20, 30, 60, 0.18);
	}

	.pl-card[data-kind='ask'] .pl-opt-icon::after {
		content: '';
		position: absolute;
		left: 28%;
		top: 63%;
		width: 20%;
		height: 18%;
		background: #fff;
		clip-path: polygon(0 0, 100% 0, 8% 100%);
	}

	.pl-card[data-kind='grab'] .pl-opt-icon::before {
		content: '';
		position: absolute;
		left: 22%;
		top: 44%;
		width: 56%;
		height: 40%;
		border-radius: 26% 26% 42% 42% / 32% 32% 48% 48%;
		background: #fff;
		box-shadow: 0 0.08rem 0.12rem rgba(20, 30, 60, 0.16);
	}

	.pl-card[data-kind='grab'] .pl-opt-icon::after {
		content: '';
		position: absolute;
		left: 4%;
		top: 47%;
		width: 24%;
		height: 17%;
		border-radius: 999px;
		background: #fff;
		transform: rotate(-28deg);
	}

	.pl-word {
		position: relative;
		z-index: 2;
		pointer-events: none;
	}

	.pl-tick {
		position: absolute;
		top: -0.42rem;
		right: -0.36rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.32);
		pointer-events: none;
		animation: pl-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.pl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: pl-spark-fly 700ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pl-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pl-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.pl-card.good {
		z-index: 7;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.95rem rgba(140, 90, 20, 0.26);
		animation: pl-opt-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-card.good .pl-word {
		color: #2d6b32;
	}

	.pl-card.wrong {
		z-index: 6;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #fde1de);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.25),
			0 0.42rem 0.8rem rgba(120, 40, 30, 0.22);
		animation: pl-opt-wobble 420ms ease-in-out 1;
	}

	.pl-card.wrong .pl-word {
		color: #b93a34;
	}

	.pl-card.hint {
		z-index: 5;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(70, 45, 15, 0.25);
		animation: pl-hint-pulse 1s ease-in-out infinite;
	}

	.pl-card.dragging {
		z-index: 8;
		cursor: grabbing;
		border-color: #f5a623;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.05) rotate(-1.5deg);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.9rem 1.6rem rgba(60, 35, 10, 0.32);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.pl-card.drag-ready {
		border-color: #5fae62;
		background: linear-gradient(180deg, #fff9ea, #ffe9bd);
		box-shadow:
			0 0 0 0.25rem #5fae62,
			0 0 0 0.5rem rgba(245, 166, 35, 0.45),
			0 0.9rem 1.6rem rgba(140, 90, 20, 0.32);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.pl-done {
		padding: 0.45rem;
	}

	.pl-win {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.15rem;
	}

	.pl-win-art {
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

	.pl-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pl-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 rgba(160, 100, 20, 0.35);
	}

	.pl-win-stars span {
		display: inline-block;
		animation: pl-star-pop 560ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.pl-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
		animation-delay: 110ms;
	}

	.pl-win-stars span:nth-child(3) {
		animation-delay: 220ms;
	}

	.pl-win h2 {
		margin: 0 0 0.3rem;
		font-size: 2rem;
	}

	.pl-win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes pl-cloud-drift {
		from {
			translate: -0.6rem 0;
		}
		to {
			translate: 0.9rem 0;
		}
	}

	@keyframes pl-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.25rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes pl-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	@keyframes pl-frame-pop {
		0% {
			transform: translateX(-50%) scale(1);
		}
		45% {
			transform: translateX(-50%) scale(1.05) rotate(-1.5deg);
		}
		100% {
			transform: translateX(-50%) scale(1.025) rotate(0deg);
		}
	}

	@keyframes pl-swing-sway {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes pl-bunny-hop {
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

	@keyframes pl-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes pl-opt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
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

	@keyframes pl-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes pl-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes pl-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1)
				rotate(var(--rot));
		}
	}

	@keyframes pl-ribbon-sweep {
		from {
			opacity: 0;
			transform: scaleX(0);
		}
		to {
			opacity: 1;
			transform: scaleX(1);
		}
	}

	@keyframes pl-star-pop {
		from {
			opacity: 0;
			transform: scale(0.3) rotate(-25deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.pl-prompt {
			font-size: 1.45rem;
		}

		.pl-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.pl-stage {
			border-radius: 1.15rem;
			padding: 0.4rem 0.5rem 0.8rem;
		}

		.pl-top {
			height: 8.1rem;
		}

		.pl-lumi {
			top: 0.2rem;
			right: 5%;
			width: 2.7rem;
			height: 2.7rem;
		}

		.pl-cloud-1 {
			top: 0.85rem;
			left: 5%;
			transform: scale(0.76);
		}

		.pl-cloud-2 {
			top: 1.9rem;
			left: 24%;
			transform: scale(0.55);
		}

		.pl-cloud-3 {
			display: none;
		}

		.pl-easel {
			top: 0.3rem;
			width: 9.2rem;
			height: 7.2rem;
		}

		.pl-frame {
			width: 8.8rem;
			height: 6.8rem;
			padding: 0.34rem;
			border-width: 3px;
			border-radius: 0.95rem;
		}

		.pl-easel-leg-l {
			left: 1rem;
		}

		.pl-easel-leg-r {
			right: 1rem;
		}

		.pl-easel-tray {
			left: 0.2rem;
			right: 0.2rem;
		}

		.pl-bunny {
			left: 0.25rem;
			bottom: 0.05rem;
			width: 3.8rem;
			height: 3.8rem;
		}

		.pl-swing {
			top: 0.75rem;
			left: 0.35rem;
			width: 2.6rem;
			height: 3.9rem;
		}

		.pl-swing-rope {
			left: 0.64rem;
			width: 1.32rem;
			height: 1.85rem;
		}

		.pl-swing-seat {
			left: 0.4rem;
			top: 2.12rem;
			width: 1.8rem;
			height: 0.44rem;
		}

		.pl-swing-top::before,
		.pl-swing-top::after {
			height: 1.8rem;
		}

		.pl-slide {
			top: 1.2rem;
			right: 0.3rem;
			width: 3.2rem;
			height: 5.2rem;
			transform: scale(0.8);
			transform-origin: top right;
		}

		.pl-flower-1 {
			left: 4.9rem;
			bottom: 0.3rem;
			transform: scale(0.8);
		}

		.pl-flower-2 {
			display: none;
		}

		.pl-flower-3 {
			right: 0.6rem;
			bottom: 0.3rem;
			transform: scale(0.8);
		}

		.pl-hopscotch {
			right: 0.3rem;
			bottom: 0.35rem;
			transform: scale(0.62);
			transform-origin: right bottom;
		}

		.pl-tree-1 {
			top: 4.6rem;
			left: 2.2rem;
			transform: scale(0.74);
		}

		.pl-tree-2 {
			top: 4.9rem;
			right: 2.4rem;
			transform: scale(0.64);
		}

		.pl-butterfly-1 {
			top: 3rem;
			left: 12%;
			transform: scale(0.8);
		}

		.pl-butterfly-2 {
			top: 2rem;
			right: 10%;
			transform: scale(0.8);
		}

		.pl-hopscotch i {
			width: 1.1rem;
			height: 1.1rem;
		}

		.pl-options {
			gap: 0.6rem;
		}

		.pl-card {
			gap: 0.45rem;
			min-height: 4.8rem;
			padding: 0.75rem 0.5rem 0.6rem;
			border-radius: 1.15rem;
			font-size: 1.45rem;
		}

		.pl-opt-icon {
			width: 2.1rem;
			height: 2.1rem;
			border-radius: 0.7rem;
		}

		.pl-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.pl-win h2 {
			font-size: 1.7rem;
		}

		.pl-hint {
			margin-top: 0.65rem;
			padding: 0.7rem 0.9rem;
			font-size: 1.05rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.pl-wrap.reduced :global(*),
	.pl-wrap.reduced :global(*::before),
	.pl-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.pl-wrap.reduced .pl-burst {
		display: none !important;
	}

	.pl-wrap.reduced .pl-card.good,
	.pl-wrap.reduced .pl-card.wrong,
	.pl-wrap.reduced .pl-card.hint,
	.pl-wrap.reduced .pl-bunny.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.pl-burst {
			display: none !important;
		}

		.pl-cloud,
		.pl-swing,
		.pl-butterfly,
		.pl-flower,
		.pl-frame,
		.pl-bunny.hop,
		.pl-card.good,
		.pl-card.wrong,
		.pl-card.hint,
		.pl-tick,
		.pl-spark,
		.pl-ribbon,
		.pl-win-stars span {
			animation: none !important;
		}

		.pl-card.good,
		.pl-card.wrong,
		.pl-card.hint,
		.pl-bunny.hop {
			transform: none !important;
		}
	}
</style>
