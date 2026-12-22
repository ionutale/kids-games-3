<script lang="ts">
	/**
	 * Push or pull — Sunny porch doorway (Round-2 pick A).
	 * A bright morning porch with an awning, sun rays, birds, fence, cottage
	 * window/flower box, plant, doormat and brass crest around a magic doorway
	 * that plays the round's real PushPullArt scene. Drag a wooden Push / Pull
	 * plate onto the doorway (24 px threshold, ghost, honey drop highlight,
	 * cancel with Escape) or tap it. A wrong plate wobbles coral and locks for
	 * 900 ms ignoring taps; the right plate turns honey + green with 6 sparks,
	 * Bunny hops, and localized "Yes!" holds for 1040 ms while the current pip
	 * waits empty, then the pip fills and the round advances (or the win card
	 * with Confetti, apple + watermelon in a dashed frame, 3 stars and Next /
	 * Play again / All levels shows). Hints arrive after 20 s idle or "? Help":
	 * stage 1 explains the motion, stage 2 honey-highlights the answer plate.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PUSH_PULL_LEVEL,
		PUSH_PULL_ROUNDS,
		getPushPullLevel,
		pickRounds,
		type PushPullId,
		type PushPullRound
	} from '#lib/push-pull.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SIGN_DRAG_PX = 24;
	const SIGN_GLYPH: Record<PushPullId, string> = { push: '→', pull: '←' };
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const DONE_DOTS = [0, 1, 2, 3, 4, 5];
	const EMPTY_PIPS = (): boolean[] => Array.from({ length: PUSH_PULL_ROUNDS }, () => false);

	let rounds = $state<PushPullRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(EMPTY_PIPS());
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PushPullId | null>(null);
	let wrongPick = $state<PushPullId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let suppressTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPushPullLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const hintStep = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(hintStep >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && hintStep === 2 && current !== null ? current.answer : null
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/push-pull', { locale }));
	const nextHref = $derived(localizeHref(`/play/push-pull/${levelNumber + 1}`, { locale }));

	// ── Drag & drop: wooden sign plate → magic doorway ─────────────────────
	interface SignDrag {
		option: PushPullId;
		x: number;
		y: number;
		over: boolean;
	}
	let stageEl = $state<HTMLDivElement | null>(null);
	let doorwayEl = $state<HTMLDivElement | null>(null);
	let drag = $state<SignDrag | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let escapedDrag = false;
	let dragOption: PushPullId | null = null;
	let stageBox: DOMRect | null = null;
	let dropBox: DOMRect | null = null;
	let suppressClick = false;

	function insideBox(box: DOMRect | null, x: number, y: number, pad: number): boolean {
		if (!box) return false;
		return (
			x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad
		);
	}

	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		escapedDrag = false;
		dragOption = null;
		stageBox = null;
		dropBox = null;
		drag = null;
	}

	function clearSuppress(): void {
		if (suppressTimer) {
			clearTimeout(suppressTimer);
			suppressTimer = null;
		}
		suppressClick = false;
	}

	function suppressNextClick(): void {
		clearSuppress();
		suppressClick = true;
		suppressTimer = setTimeout(() => {
			suppressTimer = null;
			suppressClick = false;
		}, 0);
	}

	function cancelDrag(): void {
		if (pointerId === -1 && drag === null && dragOption === null) return;
		if (pointerId !== -1) {
			// Keep the pointer id until release so the trailing click is swallowed.
			escapedDrag = true;
			moved = false;
			dragOption = null;
			stageBox = null;
			dropBox = null;
			drag = null;
		} else {
			resetDrag();
			suppressNextClick();
		}
	}

	function signDown(option: PushPullId, event: PointerEvent): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		poke();
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		moved = false;
		escapedDrag = false;
		dragOption = option;
		clearSuppress();
		drag = null;
		stageBox = stageEl?.getBoundingClientRect() ?? null;
		dropBox = doorwayEl?.getBoundingClientRect() ?? null;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		} catch {
			// pointer capture is a progressive enhancement; window listeners still track the drag
		}
	}

	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || !dragOption) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < SIGN_DRAG_PX) return;
			moved = true;
		}
		const over = insideBox(dropBox, event.clientX, event.clientY, 10);
		drag = {
			option: dragOption,
			x: event.clientX - (stageBox?.left ?? 0),
			y: event.clientY - (stageBox?.top ?? 0),
			over
		};
	}

	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const option = dragOption;
		const wasMoved = moved && !escapedDrag;
		const didEscape = escapedDrag;
		const dropped = drag;
		resetDrag();
		if (wasMoved) {
			suppressNextClick();
			if (dropped?.over && option) answer(option);
		} else if (didEscape) {
			suppressNextClick();
		}
	}

	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasActive = pointerId !== -1 || drag !== null;
		resetDrag();
		if (wasActive) suppressNextClick();
	}

	function onWindowKeyDown(event: KeyboardEvent): void {
		if (event.key !== 'Escape') return;
		if (pointerId === -1 && drag === null && dragOption === null) return;
		event.preventDefault();
		cancelDrag();
	}

	function signClick(option: PushPullId): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(option);
	}

	// ── Round / level flow ─────────────────────────────────────────────────
	function labelFor(value: PushPullId): string {
		return value === 'push' ? m.pushpull_push() : m.pushpull_pull();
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
		clearSuppress();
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
		resetDrag();
		feedback = null;
		picked = null;
		wrongPick = null;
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
		pips = EMPTY_PIPS();
		won = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		resetDrag();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = EMPTY_PIPS();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['push-pull'].cleared, levelNumber);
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

	function answer(value: PushPullId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= rounds.length;
		if (value === current.answer) {
			clearRoundTimers();
			picked = value;
			wrongPick = null;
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
					resetDrag();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'push-pull', levelNumber);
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
			wrongPick = value;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				wrongPick = null;
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		resetDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.pushpull_name()}</title>
</svelte:head>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onWindowKeyDown}
/>

{#snippet sparks()}
	<span class="pp-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pp-spark"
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
		<p class="dr-prompt">…</p>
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
	<div class="card dr-card">
		{#if !won && current}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>

			<div class="dr-wrap" class:reduced>
				<div class="dr-ask">
					<p class="dr-prompt">{m.pushpull_prompt()}</p>
					<p class="dr-sub">{m.pushpull_hint()}</p>
				</div>
				<p class="dr-helper">{m.pushpull_porch_hint()}</p>

				<div class="pips dr-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip dr-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="pp-stage dr-stage"
						bind:this={stageEl}
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-rounds={rounds?.length ?? PUSH_PULL_ROUNDS}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-pips={pips.filter(Boolean).length}
						data-stage={hintStep}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
						data-drag={drag ? (drag.over ? 'over' : 'carry') : ''}
						data-dragging={drag ? 'true' : 'false'}
					>
						<p
							class="feedback pp-feedback"
							class:good={correct}
							class:retry={wrongActive}
							data-feedback={feedback ?? ''}
							aria-live="polite"
						>
							{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
						</p>

						<div class="dr-sky" aria-hidden="true">
							<span class="dr-sun"></span>
							<span class="dr-cloud dr-cloud-1"></span>
							<span class="dr-cloud dr-cloud-2"></span>
							<span class="dr-cloud dr-cloud-3"></span>
							<span class="dr-bird dr-bird-1"></span>
							<span class="dr-bird dr-bird-2"></span>
						</div>
						<div class="dr-hills" aria-hidden="true">
							<span class="dr-hill dr-hill-1"></span>
							<span class="dr-hill dr-hill-2"></span>
							<span class="dr-hill dr-hill-3"></span>
							<span class="dr-fence"></span>
						</div>

						<div class="dr-house">
							<div class="dr-roof" aria-hidden="true">
								<span class="dr-awning"></span>
								<span class="dr-eave"></span>
								<span class="dr-lantern"></span>
							</div>
							<div class="dr-row">
								<div class="dr-side dr-side-left" aria-hidden="true">
									<div class="dr-plant">
										<span class="dr-pot"></span>
										<span class="dr-leaf dr-leaf-1"></span>
										<span class="dr-leaf dr-leaf-2"></span>
										<span class="dr-leaf dr-leaf-3"></span>
										<span class="dr-bloom"></span>
									</div>
									<div class="dr-bunny" class:hop={correct}>
										<BunnyFace emotion="happy" i={roundIndex} />
									</div>
								</div>

								<div
									class="dr-doorway"
									bind:this={doorwayEl}
									class:glow={correct}
									class:drop={!!drag && drag.over}
									data-drop={drag ? (drag.over ? 'over' : 'armed') : 'idle'}
								>
									<span class="dr-aura" aria-hidden="true"></span>
									<span class="dr-crest" aria-hidden="true"><i></i><i></i><i></i></span>
									<div class="dr-frame" class:glow={correct}>
										<span class="dr-nail dr-nail-1"></span>
										<span class="dr-nail dr-nail-2"></span>
										<span class="dr-nail dr-nail-3"></span>
										<span class="dr-nail dr-nail-4"></span>
										<div class="dr-scene">
											<BatchSceneArt game="push-pull" scene={current.scene} />
										</div>
									</div>
									<span class="dr-threshold" aria-hidden="true"></span>
									<span class="dr-mat" aria-hidden="true"></span>
									{#if correct}
										<span class="dr-beams" aria-hidden="true">
											<i></i><i></i><i></i><i></i><i></i><i></i>
										</span>
									{/if}
								</div>

								<div class="dr-side dr-side-right" aria-hidden="true">
									<div class="dr-cottage">
										<span class="dr-window"><i></i></span>
										<span class="dr-door-arch"></span>
										<span class="dr-door">
											<i class="dr-door-panel dr-door-panel-1"></i>
											<i class="dr-door-panel dr-door-panel-2"></i>
											<i class="dr-knob"></i>
										</span>
										<span class="dr-flowerbox"><i></i><i></i><i></i></span>
										<span class="dr-step"></span>
									</div>
								</div>
							</div>
							<div class="dr-deck" aria-hidden="true">
								<span class="dr-rail"></span>
								<span class="dr-blossom dr-blossom-1"></span>
								<span class="dr-blossom dr-blossom-2"></span>
								<span class="dr-blossom dr-blossom-3"></span>
							</div>
						</div>

						<div class="dr-signs" role="group" aria-label={m.pushpull_prompt()}>
							{#each current.options as option, oi (option)}
								{@const chosen = correct && picked === option}
								{@const carried = !!drag && drag.option === option && drag.over}
								{@const lifted = !!drag && drag.option === option && !drag.over}
								{@const hinted = hintValue === option}
								<button
									type="button"
									class="pp-opt dr-sign"
									class:good={chosen}
									class:wrong={wrongActive && wrongPick === option}
									class:hint={hinted}
									class:lifted
									class:carried
									data-option={option}
									data-dir={SIGN_GLYPH[option]}
									data-slot={oi === 0 ? 'left' : 'right'}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-hint={hinted ? 'true' : 'false'}
									data-drag={lifted ? 'carry' : carried ? 'over' : 'idle'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => signClick(option)}
									onpointerdown={(event) => signDown(option, event)}
								>
									<span class="dr-rope" aria-hidden="true"><i></i><i></i></span>
									<span class="dr-plank">
										<span class="pp-opt-glyph dr-arrow" aria-hidden="true">
											{SIGN_GLYPH[option]}
										</span>
										<span class="pp-opt-word dr-word">{labelFor(option)}</span>
									</span>
									{#if chosen}{@render sparks()}{/if}
								</button>
							{/each}
						</div>

						{#if drag}
							<span
								class="dr-ghost"
								class:over={drag.over}
								style={`left:${drag.x}px; top:${drag.y}px;`}
								aria-hidden="true"
							>
								<span class="dr-ghost-arrow">{SIGN_GLYPH[drag.option]}</span>
								<span class="dr-ghost-word">{labelFor(drag.option)}</span>
							</span>
						{/if}
					</div>
				{/key}

				{#if hintsVisible}
					<div class="hint-box dr-hint" data-hint-stage={hintStep}>
						{#if hintStep === 1}
							{m.pushpull_porch_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="dr-wrap" class:reduced>
				<div
					class="pp-stage dr-stage dr-done pp-done"
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-board={PUSH_PULL_ROUNDS}
					data-rounds={PUSH_PULL_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-choice={lastRound.answer}
					data-feedback="correct"
					data-pips={PUSH_PULL_ROUNDS}
					data-stage={hintStep}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<span class="pp-done-glow" aria-hidden="true"></span>
					<span class="pp-done-dots" aria-hidden="true">
						{#each DONE_DOTS as dot (dot)}
							<i class={`pp-done-dot pp-done-dot-${dot + 1}`}></i>
						{/each}
					</span>
					<div class="pp-win-art" aria-hidden="true">
						<span class="pp-win-star pp-win-star-1">✦</span>
						<span class="pp-win-star pp-win-star-2">✦</span>
						<span class="pp-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="pp-win-cue pp-win-cue-melon"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="pp-done-cheer">{m.cheer()}</p>
					<div class="pp-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_PUSH_PULL_LEVEL}
						<p class="pp-done-finish">{m.finishGame()}</p>
					{/if}
					<div class="actions pp-done-actions">
						{#if levelNumber < MAX_PUSH_PULL_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary pp-play-again" type="button" onclick={startLevel}>
							{m.replay()}
						</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{:else}
			<p class="dr-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.dr-card {
		padding: 0.9rem 1.05rem 0.9rem;
		border-color: #f0d9b5;
		background: linear-gradient(180deg, #fffdf8, #fffaf0);
	}

	.dr-wrap {
		max-width: 43rem;
		margin: 0.35rem auto 0;
	}

	.dr-ask {
		max-width: 31rem;
		margin: 0.45rem auto 0.35rem;
		padding: 0.5rem 1.05rem 0.55rem;
		border-radius: 1.05rem;
		text-align: center;
		background: linear-gradient(180deg, #fff4dc, #ffe8c0);
		border: 2px solid #f1cf94;
		box-shadow:
			0 0.22rem 0 #e4c083,
			0 0.45rem 0.8rem rgba(150, 100, 30, 0.12);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.dr-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 900;
		line-height: 1.15;
		letter-spacing: 0.005em;
	}

	.dr-sub {
		margin: 0.2rem 0 0;
		font-size: 0.82rem;
		font-weight: 600;
		line-height: 1.35;
		opacity: 0.85;
	}

	.dr-helper {
		margin: 0.38rem auto 0;
		max-width: 31rem;
		text-align: center;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.dr-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.dr-pips .dr-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.55);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.dr-pips .dr-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			0 0 0.6rem rgba(245, 166, 35, 0.45);
	}

	.dr-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + option mechanics ──────────────────────────────────── */
	.pp-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.3),
			0 0.5rem 1rem rgba(120, 80, 30, 0.12);
	}

	.pp-stage[data-phase='done'] {
		padding: 0.4rem;
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
	}

	.pp-opt {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-width: 0;
		min-height: 3.9rem;
		padding: 0.45rem 0.7rem;
		border: 3px solid transparent;
		background: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1.1;
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			opacity 160ms ease,
			filter 160ms ease;
	}

	.pp-opt:disabled {
		cursor: default;
	}

	.pp-opt:focus-visible {
		outline: 3px solid #3f7fd6;
		outline-offset: 3px;
	}

	.pp-opt > * {
		pointer-events: none;
	}

	.pp-opt-word {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.pp-opt-glyph {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 999px;
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
	}

	.pp-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 9;
		pointer-events: none;
	}

	.pp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: pp-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.pp-spark:nth-child(4n) {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 2px;
		transform: rotate(35deg);
	}

	.pp-feedback {
		position: absolute;
		z-index: 30;
		left: 50%;
		top: 0.85rem;
		transform: translateX(-50%);
		margin: 0;
		padding: 0;
		min-height: 0;
		border-radius: 999px;
		font-size: 1rem;
		font-weight: 900;
		letter-spacing: 0.01em;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
		color: transparent;
		background: transparent;
		box-shadow: none;
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.pp-feedback:empty {
		display: none;
	}

	.pp-feedback.good {
		padding: 0.34rem 1.05rem;
		color: #ffffff;
		background: #5da85f;
		box-shadow:
			0 0 0 3px rgba(255, 255, 255, 0.85),
			0 0.35rem 0.7rem rgba(30, 80, 35, 0.35);
		animation: pp-feedback-pop 480ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.pp-feedback.retry {
		padding: 0.34rem 1.05rem;
		color: #ffffff;
		background: #e4574f;
		box-shadow:
			0 0 0 3px rgba(255, 255, 255, 0.85),
			0 0.35rem 0.7rem rgba(120, 30, 25, 0.35);
		animation: pp-feedback-shake 420ms ease-in-out both;
	}

	/* ── Sunny porch doorway (dr-) ────────────────────────────────────────── */
	.dr-stage {
		background: linear-gradient(
			180deg,
			#74c4ff 0%,
			#b3e2ff 28%,
			#e8f6ff 50%,
			#c6e9b4 60%,
			#93cc74 100%
		);
		padding: 0 0 0.85rem;
	}

	.dr-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.dr-sun {
		position: absolute;
		top: 1.75rem;
		left: 7%;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffe066 55%, #f7b733);
		box-shadow: 0 0 2.2rem 0.55rem rgba(255, 224, 102, 0.65);
		animation: pp-sun-pulse 3.6s ease-in-out infinite;
	}

	.dr-sun::before {
		content: '';
		position: absolute;
		inset: -1.8rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 224, 102, 0.6) 0deg 7deg,
			transparent 7deg 22deg
		);
		mask-image: radial-gradient(circle, transparent 0 36%, #000 42%, transparent 74%);
		-webkit-mask-image: radial-gradient(circle, transparent 0 36%, #000 42%, transparent 74%);
		animation: pp-sun-rays 32s linear infinite;
	}

	.dr-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			1.2rem 0.25rem 0 -0.15rem #ffffff,
			-1rem 0.3rem 0 -0.2rem #ffffff,
			0.2rem -0.5rem 0 -0.15rem #ffffff;
		animation: pp-cloud-drift 13s ease-in-out infinite alternate;
	}

	.dr-cloud-1 {
		top: 2.3rem;
		left: 27%;
	}

	.dr-cloud-2 {
		top: 3.6rem;
		left: 62%;
		width: 3.1rem;
		height: 0.8rem;
		opacity: 0.85;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.dr-cloud-3 {
		top: 1.35rem;
		left: 47%;
		width: 2.5rem;
		height: 0.65rem;
		opacity: 0.75;
		animation-duration: 21s;
	}

	.dr-bird {
		position: absolute;
		width: 1rem;
		height: 0.5rem;
		opacity: 0.55;
	}

	.dr-bird::before,
	.dr-bird::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.5rem;
		border-top: 2px solid #6b5a48;
		border-radius: 50%;
	}

	.dr-bird::before {
		left: 0;
		rotate: -12deg;
	}

	.dr-bird::after {
		right: 0;
		rotate: 12deg;
	}

	.dr-bird-1 {
		top: 3.9rem;
		left: 36%;
	}

	.dr-bird-2 {
		top: 4.5rem;
		left: 73%;
		scale: 0.8;
	}

	.dr-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.5rem;
		height: 6rem;
		z-index: 1;
		pointer-events: none;
	}

	.dr-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.dr-hill-1 {
		left: -6%;
		width: 46%;
		height: 5.2rem;
		background: linear-gradient(180deg, #b6e08f, #8cc66a);
	}

	.dr-hill-2 {
		right: -8%;
		width: 52%;
		height: 6rem;
		background: linear-gradient(180deg, #a5d67e, #7fbd5c);
	}

	.dr-hill-3 {
		left: 30%;
		width: 44%;
		height: 3.4rem;
		background: #93cb70;
		opacity: 0.85;
	}

	.dr-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.2rem;
		height: 1.5rem;
		background:
			linear-gradient(180deg, transparent 0 40%, #f7ead4 40% 56%, transparent 56%),
			repeating-linear-gradient(90deg, #fbf1df 0 0.42rem, transparent 0.42rem 0.95rem);
		opacity: 0.88;
	}

	.dr-house {
		position: relative;
		z-index: 2;
	}

	.dr-roof {
		position: relative;
		height: 2.95rem;
	}

	.dr-awning {
		position: absolute;
		left: 1rem;
		right: 1rem;
		top: 0.8rem;
		height: 1.5rem;
		border-radius: 0.7rem 0.7rem 0.9rem 0.9rem;
		background: repeating-linear-gradient(90deg, #ec7a55 0 1.05rem, #fff3df 1.05rem 2.1rem);
		box-shadow:
			0 0.25rem 0 #c65d3f,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.22);
	}

	.dr-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.55rem;
		background:
			radial-gradient(circle at 50% 0, #ec7a55 0 0.44rem, transparent 0.47rem) 0 0 / 2.1rem 0.55rem
				repeat-x,
			radial-gradient(circle at 50% 0, #fff3df 0 0.44rem, transparent 0.47rem) 1.05rem 0 / 2.1rem
				0.55rem repeat-x;
	}

	.dr-eave {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 2.42rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a86b3b, #7d4a22);
		box-shadow: 0 0.2rem 0.35rem rgba(60, 35, 10, 0.25);
	}

	.dr-lantern {
		position: absolute;
		top: 2.25rem;
		right: 6.2rem;
		width: 1.1rem;
		height: 1.5rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		border: 2px solid #8f5a1e;
		background: radial-gradient(circle at 50% 55%, #fff8d6 0 22%, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.9rem 0.2rem rgba(255, 214, 102, 0.65);
		transform-origin: 50% -0.5rem;
		animation: pp-lantern-sway 3.4s ease-in-out infinite;
	}

	.dr-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.55rem;
		background: #7d4a22;
		transform: translateX(-50%);
	}

	.dr-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.5rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #7d4a22;
		transform: translateX(-50%);
	}

	.dr-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 0.5rem 0.85rem 0;
	}

	.dr-side {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.dr-side-left {
		position: relative;
		width: 6.6rem;
		height: 11.6rem;
		gap: 0.12rem;
		padding-bottom: 0.25rem;
	}

	.dr-bunny {
		position: relative;
		z-index: 3;
		width: 4.25rem;
		height: 4.25rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 0.35rem 0.35rem rgba(60, 35, 10, 0.28));
	}

	.dr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dr-plant {
		position: relative;
		width: 2.2rem;
		height: 2.9rem;
		margin-bottom: 0.15rem;
	}

	.dr-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.6rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #d98a5a, #b96a3e);
		box-shadow:
			inset 0 2px 0 rgba(255, 220, 190, 0.5),
			0 0.18rem 0.3rem rgba(80, 45, 15, 0.25);
	}

	.dr-pot::before {
		content: '';
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.18rem;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: #c97a4c;
	}

	.dr-leaf {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 0.42rem;
		height: 1.5rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #7ac26c, #4f9a52);
		transform-origin: 50% 100%;
		animation: pp-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		transform: translateX(-50%) rotate(-32deg);
	}

	.dr-leaf-2 {
		transform: translateX(-50%) rotate(28deg);
		background: linear-gradient(180deg, #6bb86c, #448c47);
		animation-delay: -1.1s;
	}

	.dr-leaf-3 {
		bottom: 1.15rem;
		transform: translateX(-50%) rotate(-2deg);
		background: linear-gradient(180deg, #8ad07a, #5aa85a);
		animation-delay: -0.6s;
	}

	.dr-bloom {
		position: absolute;
		left: 50%;
		bottom: 2.45rem;
		width: 0.58rem;
		height: 0.58rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 35%, #ff8fa3 40% 100%);
		box-shadow:
			0.3rem 0.18rem 0 -0.05rem #ff8fa3,
			-0.3rem 0.18rem 0 -0.05rem #ff8fa3;
	}

	.dr-doorway {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 1.5rem;
		margin: 0 0.15rem;
	}

	.dr-aura {
		position: absolute;
		left: 50%;
		top: 53%;
		width: 16rem;
		height: 14rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 240, 190, 0.85) 0 28%,
			rgba(255, 214, 120, 0.35) 52%,
			transparent 72%
		);
		filter: blur(2px);
		z-index: 0;
		pointer-events: none;
		animation: pp-aura-pulse 3.8s ease-in-out infinite;
	}

	.dr-crest {
		position: absolute;
		top: 0;
		z-index: 3;
		display: flex;
		gap: 0.2rem;
		padding: 0.26rem 0.6rem;
		border-radius: 999px;
		border: 2px solid #c98a3a;
		background: linear-gradient(180deg, #fff3d0, #ffd98a);
		box-shadow: 0 0.18rem 0 #a5692a;
	}

	.dr-crest i {
		width: 0.42rem;
		height: 0.42rem;
		rotate: 45deg;
		border-radius: 1px;
		background: #f5a623;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
	}

	.dr-crest i:nth-child(2) {
		background: #ffffff;
		width: 0.52rem;
		height: 0.52rem;
	}

	.dr-frame {
		position: relative;
		z-index: 2;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1.35rem;
		border: 3px solid #b0703a;
		background: linear-gradient(180deg, #f6d9a8 0%, #d9a363 45%, #b97c42 100%);
		box-shadow:
			0 0.42rem 0 #7d4a21,
			0 0.85rem 1.2rem rgba(60, 35, 10, 0.3),
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.65);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.dr-frame::before {
		content: '';
		position: absolute;
		inset: 0.22rem;
		border-radius: 1.05rem;
		border: 1.5px dashed rgba(120, 70, 25, 0.35);
		pointer-events: none;
	}

	.dr-scene {
		width: 11rem;
		height: 11rem;
		max-width: 100%;
		display: grid;
		place-items: center;
		border-radius: 0.95rem;
		background: #fff7e8;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 2px rgba(169, 106, 51, 0.35),
			inset 0 0.4rem 0.8rem rgba(80, 45, 15, 0.18);
	}

	.dr-scene :global(.batch-scene-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		max-width: 100%;
		margin: 0;
	}

	.dr-nail {
		position: absolute;
		z-index: 3;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #d99a2b 70%);
		box-shadow: 0 1px 1px rgba(60, 35, 10, 0.45);
	}

	.dr-nail-1 {
		top: 0.34rem;
		left: 0.36rem;
	}

	.dr-nail-2 {
		top: 0.34rem;
		right: 0.36rem;
	}

	.dr-nail-3 {
		bottom: 0.36rem;
		left: 0.36rem;
	}

	.dr-nail-4 {
		bottom: 0.36rem;
		right: 0.36rem;
	}

	.dr-threshold {
		width: 12.6rem;
		max-width: 100%;
		height: 0.55rem;
		margin-top: -0.05rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: linear-gradient(180deg, #b98a5c, #8f5f38);
		box-shadow: 0 0.18rem 0.35rem rgba(60, 35, 10, 0.3);
		z-index: 1;
	}

	.dr-mat {
		width: 6.2rem;
		height: 0.6rem;
		margin-top: 0.28rem;
		border-radius: 999px;
		border: 2px solid #b5523c;
		background: repeating-linear-gradient(90deg, #e07a5f 0 0.5rem, #fff1d6 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 35, 10, 0.25);
	}

	.dr-doorway.drop .dr-frame {
		border-color: #f5a623;
		transform: translateY(-0.18rem) scale(1.04);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.42rem 0 #7d4a21,
			0 1rem 1.6rem rgba(245, 166, 35, 0.45);
		animation: pp-drop-pulse 0.8s ease-in-out infinite alternate;
	}

	.dr-doorway.drop .dr-aura {
		background: radial-gradient(
			circle,
			rgba(255, 236, 170, 0.95) 0 34%,
			rgba(245, 166, 35, 0.45) 58%,
			transparent 74%
		);
	}

	.dr-frame.glow {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.42rem #f5a623,
			0 0.42rem 0 #7d4a21,
			0 1rem 1.7rem rgba(245, 166, 35, 0.5);
	}

	.dr-doorway.glow .dr-aura {
		background: radial-gradient(
			circle,
			rgba(210, 245, 190, 0.95) 0 30%,
			rgba(255, 220, 120, 0.6) 55%,
			transparent 75%
		);
		animation: pp-aura-pulse 1.6s ease-in-out infinite;
	}

	.dr-beams {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0;
		height: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dr-beams i {
		position: absolute;
		left: -0.25rem;
		bottom: 0;
		width: 0.5rem;
		height: 12.5rem;
		border-radius: 999px;
		background: linear-gradient(0deg, rgba(255, 236, 160, 0.9), rgba(255, 236, 160, 0));
		filter: blur(1px);
		transform-origin: 50% 100%;
		animation: pp-beam-pulse 0.9s ease-in-out infinite alternate;
	}

	.dr-beams i:nth-child(1) {
		rotate: -72deg;
	}

	.dr-beams i:nth-child(2) {
		rotate: -42deg;
		animation-delay: -0.2s;
	}

	.dr-beams i:nth-child(3) {
		rotate: -14deg;
		animation-delay: -0.4s;
	}

	.dr-beams i:nth-child(4) {
		rotate: 14deg;
		animation-delay: -0.1s;
	}

	.dr-beams i:nth-child(5) {
		rotate: 42deg;
		animation-delay: -0.3s;
	}

	.dr-beams i:nth-child(6) {
		rotate: 72deg;
		animation-delay: -0.5s;
	}

	.dr-side-right {
		width: 5.6rem;
		height: 11.6rem;
	}

	.dr-cottage {
		position: relative;
		width: 5.2rem;
		height: 10rem;
		border-radius: 0.7rem 0.7rem 0.25rem 0.25rem;
		border: 2.5px solid #c58a4d;
		background: linear-gradient(180deg, #ffe8c4 0%, #f6cd9a 55%, #e6b57c 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 248, 230, 0.6),
			0 0.3rem 0.5rem rgba(60, 35, 10, 0.22);
		overflow: hidden;
	}

	.dr-window {
		position: absolute;
		top: 0.65rem;
		left: 0.55rem;
		width: 1.85rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		border: 2px solid #a86d34;
		background: linear-gradient(135deg, #cfefff 0 45%, #eaf8ff 46% 100%);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.8);
	}

	.dr-window::before,
	.dr-window::after {
		content: '';
		position: absolute;
		background: #a86d34;
	}

	.dr-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 2px;
		transform: translateX(-50%);
	}

	.dr-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 2px;
		transform: translateY(-50%);
	}

	.dr-door-arch {
		position: absolute;
		right: 0.45rem;
		top: 0.45rem;
		width: 2rem;
		height: 2.2rem;
		border-radius: 999px 999px 0 0;
		border: 2px solid #a86d34;
		border-bottom: none;
		background: #d9a363;
	}

	.dr-door {
		position: absolute;
		right: 0.45rem;
		bottom: 0.45rem;
		width: 2rem;
		height: 6.1rem;
		border-radius: 1rem 1rem 0.15rem 0.15rem;
		border: 2px solid #8f5a2a;
		background: linear-gradient(180deg, #c98546, #9c5f2c);
		box-shadow: inset 0 0.12rem 0 rgba(255, 225, 190, 0.4);
	}

	.dr-door-panel {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		border-radius: 0.3rem;
		background: rgba(110, 65, 25, 0.32);
		box-shadow: inset 0 0 0 1.5px rgba(255, 225, 190, 0.25);
	}

	.dr-door-panel-1 {
		top: 1rem;
		height: 1.6rem;
	}

	.dr-door-panel-2 {
		top: 3rem;
		height: 2.2rem;
	}

	.dr-knob {
		position: absolute;
		left: 0.25rem;
		top: 3.1rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		border: 1.5px solid #7d4a1f;
		background: #ffd166;
	}

	.dr-flowerbox {
		position: absolute;
		left: 0.5rem;
		top: 2.6rem;
		width: 2.1rem;
		height: 0.68rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #c97a4c, #9c5a33);
		box-shadow: 0 0.15rem 0.2rem rgba(60, 35, 10, 0.25);
	}

	.dr-flowerbox i {
		position: absolute;
		top: -0.55rem;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #ff8fa3 35% 100%);
	}

	.dr-flowerbox i:nth-child(1) {
		left: 0.08rem;
	}

	.dr-flowerbox i:nth-child(2) {
		left: 0.74rem;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 35% 100%);
	}

	.dr-flowerbox i:nth-child(3) {
		right: 0.1rem;
		background: radial-gradient(circle, #ffd24a 0 30%, #ff8fa3 35% 100%);
	}

	.dr-step {
		position: absolute;
		left: -0.25rem;
		right: 0.45rem;
		bottom: 0;
		height: 0.45rem;
		border-radius: 0.25rem;
		background: #cdb592;
		box-shadow: 0 0.15rem 0.2rem rgba(60, 35, 10, 0.2);
	}

	.dr-deck {
		position: relative;
		height: 6.8rem;
		border-top: 3px solid #8a5726;
		background-image:
			repeating-linear-gradient(90deg, rgba(80, 45, 15, 0.18) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #d39c62 0%, #b97f48 40%, #a06a38 100%);
		box-shadow: inset 0 0.25rem 0 rgba(255, 230, 190, 0.35);
	}

	.dr-rail {
		position: absolute;
		left: 1.2rem;
		right: 1.2rem;
		top: 0.3rem;
		height: 1.45rem;
		border-top: 3px solid #f6e4c4;
		background: repeating-linear-gradient(90deg, #f0d9b2 0 0.34rem, transparent 0.34rem 1.3rem);
		border-radius: 0.2rem;
		opacity: 0.62;
	}

	.dr-blossom {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 36% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff;
		opacity: 0.9;
	}

	.dr-blossom-1 {
		left: 0.6rem;
		bottom: 0.55rem;
	}

	.dr-blossom-2 {
		right: 0.7rem;
		bottom: 0.75rem;
	}

	.dr-blossom-3 {
		right: 2.2rem;
		bottom: 0.35rem;
		scale: 0.7;
	}

	.dr-signs {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		margin: -5.6rem 0.95rem 0;
		padding: 0 0.1rem;
	}

	.dr-sign {
		min-height: 5.4rem;
		padding: 0.55rem 0 0;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		color: #3f2a1c;
		box-shadow: none;
	}

	.dr-rope {
		position: absolute;
		top: -0.05rem;
		left: 50%;
		display: flex;
		justify-content: space-between;
		width: 5.4rem;
		height: 1.1rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.dr-rope i {
		width: 0.22rem;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(180deg, #8f6a44, #c9a06a);
		box-shadow: inset 0 0 0 1px rgba(60, 35, 10, 0.25);
	}

	.dr-rope i:first-child {
		rotate: -12deg;
	}

	.dr-rope i:last-child {
		rotate: 12deg;
	}

	.dr-plank {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		width: 100%;
		min-height: 4.8rem;
		padding: 0.42rem 0.7rem;
		border-radius: 1.05rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #f3c98c 0%, #dea564 48%, #c98b4a 100%);
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0.55rem 0.85rem rgba(60, 35, 10, 0.28),
			inset 0 0.14rem 0 rgba(255, 244, 220, 0.65);
		overflow: hidden;
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			filter 160ms ease;
	}

	.dr-plank::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			8deg,
			rgba(110, 65, 25, 0.1) 0 2px,
			transparent 2px 0.6rem
		);
		pointer-events: none;
	}

	.dr-arrow {
		width: 2.5rem;
		height: 2.5rem;
		border: 2.5px solid #a86d34;
		background: linear-gradient(180deg, #fffaf0, #ffe8bf);
		color: #8f5a1e;
		font-size: 1.45rem;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8),
			0 0.16rem 0 rgba(120, 70, 25, 0.35);
		animation: pp-sign-bob 2.8s ease-in-out infinite;
	}

	.dr-sign:nth-child(2) .dr-arrow {
		animation-delay: -1.4s;
	}

	.dr-word {
		font-size: 1.45rem;
		letter-spacing: 0.01em;
		text-shadow: 0 1px 0 rgba(255, 240, 215, 0.6);
	}

	.dr-sign:hover:not(:disabled) {
		transform: translateY(-0.22rem) rotate(-0.4deg);
	}

	.dr-sign:hover:not(:disabled) .dr-plank {
		filter: brightness(1.05);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.75rem 1rem rgba(60, 35, 10, 0.32),
			inset 0 0.14rem 0 rgba(255, 244, 220, 0.7);
	}

	.dr-sign:active:not(:disabled) {
		transform: translateY(0.05rem) scale(0.99);
	}

	.dr-sign.lifted {
		opacity: 0.42;
		transform: scale(0.97);
	}

	.dr-sign.lifted .dr-plank {
		border-style: dashed;
		box-shadow: 0 0.15rem 0 #8a5726;
	}

	.dr-sign.carried {
		opacity: 0.55;
		transform: scale(0.97);
	}

	.dr-sign.carried .dr-plank {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.4);
	}

	.dr-sign.good {
		z-index: 6;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.6rem 1rem rgba(140, 90, 20, 0.35);
		animation: pp-opt-pop 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dr-sign.good .dr-plank {
		border-color: #4f9a52;
		background: linear-gradient(180deg, #f1fbec 0%, #cdeec6 55%, #a9dc9f 100%);
		color: #235a29;
	}

	.dr-sign.good .dr-arrow {
		border-color: #c4841a;
		background: linear-gradient(180deg, #ffe9a8, #f5a623);
		color: #ffffff;
	}

	.dr-sign.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: pp-wobble 420ms ease-in-out 1;
	}

	.dr-sign.wrong .dr-plank {
		border-color: #d14a43;
		background: linear-gradient(180deg, #fff3f1 0%, #f8cfcb 100%);
		color: #9c342e;
	}

	.dr-sign.hint {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(60, 35, 10, 0.25);
		animation: pp-hint-pulse 1s ease-in-out infinite;
	}

	.dr-sign.hint .dr-plank {
		border-color: #c4841a;
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0 0.9rem rgba(245, 166, 35, 0.35),
			inset 0 0.14rem 0 rgba(255, 244, 220, 0.65);
	}

	.dr-ghost {
		position: absolute;
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.45rem 0.95rem 0.45rem 0.5rem;
		border-radius: 1rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #f6cf95, #d99c58);
		color: #3f2a1c;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1;
		box-shadow: 0 0.55rem 0.9rem rgba(40, 25, 10, 0.35);
		transform: translate(-50%, -72%) rotate(-4deg);
		pointer-events: none;
		animation: pp-ghost-wiggle 0.6s ease-in-out infinite alternate;
	}

	.dr-ghost.over {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f1fbec, #cdeec6);
		color: #235a29;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.55rem 0.9rem rgba(40, 25, 10, 0.3);
		transform: translate(-50%, -78%) scale(1.08) rotate(0deg);
	}

	.dr-ghost-arrow {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px solid #a86d34;
		background: #fffaf0;
		color: #8f5a1e;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.pp-done {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.1rem 1rem 1.15rem;
		border-radius: 1.3rem;
		border: 2px solid #f0d9b5;
		background: linear-gradient(180deg, #fff7e4 0%, #f2fbe8 100%);
		overflow: hidden;
		isolation: isolate;
		animation: pp-win-pop 380ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.pp-done-glow {
		position: absolute;
		left: 50%;
		top: 4.6rem;
		width: 18rem;
		height: 12rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 228, 150, 0.45) 0 26%, transparent 68%);
		z-index: -1;
		pointer-events: none;
	}

	.pp-done-dots {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}

	.pp-done-dot {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffd166;
		opacity: 0.55;
		animation: pp-float 3.2s ease-in-out infinite;
	}

	.pp-done-dot-1 {
		left: 10%;
		top: 18%;
	}

	.pp-done-dot-2 {
		left: 22%;
		top: 62%;
		animation-delay: -0.8s;
		background: #ff9f8f;
	}

	.pp-done-dot-3 {
		left: 84%;
		top: 24%;
		animation-delay: -1.4s;
		background: #9fd6ff;
	}

	.pp-done-dot-4 {
		left: 90%;
		top: 68%;
		animation-delay: -2s;
	}

	.pp-done-dot-5 {
		left: 6%;
		top: 44%;
		animation-delay: -2.6s;
		background: #b6e3a8;
	}

	.pp-done-dot-6 {
		left: 74%;
		top: 86%;
		animation-delay: -1.1s;
		background: #ffb5c9;
	}

	.pp-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		padding: 0.7rem 1.25rem;
		border-radius: 1.3rem;
		border: 3px dashed rgb(201, 154, 94);
		background: rgb(255, 250, 240);
		box-shadow: 0 0.4rem 0.9rem rgba(60, 35, 10, 0.16);
	}

	.pp-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
		animation: pp-float 3s ease-in-out infinite;
	}

	.pp-win-cue-melon {
		animation-delay: -1.4s;
	}

	.pp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-win-star {
		position: absolute;
		color: #f5a623;
		font-size: 1rem;
		line-height: 1;
	}

	.pp-win-star-1 {
		left: 0.35rem;
		top: 0.3rem;
	}

	.pp-win-star-2 {
		right: 0.4rem;
		bottom: 0.3rem;
		font-size: 0.72rem;
		color: #5da85f;
	}

	.pp-done h2 {
		margin: 0.7rem 0 0.1rem;
		font-size: 1.6rem;
		text-align: center;
		line-height: 1.15;
	}

	.pp-done p {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 600;
	}

	.pp-done-cheer {
		color: var(--ink-soft);
	}

	.pp-win-stars {
		display: flex;
		gap: 0.5rem;
		margin: 0.45rem 0 0.65rem 0;
		font-size: 1.95rem;
		line-height: 1;
		color: #f5a623;
		text-shadow:
			0 0 0.7rem rgba(245, 166, 35, 0.55),
			0 0.14rem 0 #c4841a;
	}

	.pp-win-stars span {
		display: inline-block;
		animation: pp-star-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.pp-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.pp-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.pp-done-finish {
		margin: 0 0 0.35rem;
		text-align: center;
		color: var(--ink-soft);
	}

	.pp-done-actions {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin-top: 0.3rem;
	}

	.pp-done .pp-play-again {
		min-height: 3.2rem;
		padding: 0.65rem 1.8rem;
		font-size: 1.15rem;
	}

	.pp-done-actions .btn {
		min-height: 44px;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes pp-sign-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -3px;
		}
	}

	@keyframes pp-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.4rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes pp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1deg);
		}
	}

	@keyframes pp-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.9rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes pp-spark-fly {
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

	@keyframes pp-feedback-pop {
		0% {
			transform: translateX(-50%) scale(0.6);
			opacity: 0;
		}
		60% {
			transform: translateX(-50%) scale(1.08);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes pp-feedback-shake {
		0%,
		100% {
			transform: translateX(-50%);
		}
		25% {
			transform: translateX(calc(-50% - 0.35rem)) rotate(-1.5deg);
		}
		75% {
			transform: translateX(calc(-50% + 0.35rem)) rotate(1.5deg);
		}
	}

	@keyframes pp-sun-pulse {
		0%,
		100% {
			filter: brightness(1) saturate(1);
		}
		50% {
			filter: brightness(1.13) saturate(1.15);
		}
	}

	@keyframes pp-sun-rays {
		to {
			rotate: 360deg;
		}
	}

	@keyframes pp-cloud-drift {
		0% {
			transform: translateX(-0.5rem);
		}
		100% {
			transform: translateX(1.1rem);
		}
	}

	@keyframes pp-leaf-sway {
		0%,
		100% {
			rotate: -4deg;
		}
		50% {
			rotate: 4deg;
		}
	}

	@keyframes pp-lantern-sway {
		0%,
		100% {
			rotate: -5deg;
		}
		50% {
			rotate: 5deg;
		}
	}

	@keyframes pp-aura-pulse {
		0%,
		100% {
			opacity: 0.85;
			scale: 1;
		}
		50% {
			opacity: 1;
			scale: 1.05;
		}
	}

	@keyframes pp-drop-pulse {
		from {
			scale: 1;
		}
		to {
			scale: 1.02;
		}
	}

	@keyframes pp-beam-pulse {
		from {
			opacity: 0.45;
		}
		to {
			opacity: 0.95;
		}
	}

	@keyframes pp-ghost-wiggle {
		from {
			translate: 0 0;
		}
		to {
			translate: 0 -0.16rem;
		}
	}

	@keyframes pp-win-pop {
		0% {
			opacity: 0;
			scale: 0.92;
		}
		100% {
			opacity: 1;
			scale: 1;
		}
	}

	@keyframes pp-star-pop {
		0% {
			scale: 0;
			rotate: -30deg;
		}
		70% {
			scale: 1.25;
			rotate: 6deg;
		}
		100% {
			scale: 1;
			rotate: 0deg;
		}
	}

	@keyframes pp-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.3rem;
		}
	}

	@keyframes pp-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.dr-card {
			padding: 0.75rem 0.65rem 0.75rem;
		}

		.dr-ask {
			padding: 0.42rem 0.7rem 0.45rem;
		}

		.dr-prompt {
			font-size: 1.35rem;
		}

		.dr-sub {
			font-size: 0.76rem;
		}

		.dr-helper {
			font-size: 0.74rem;
			padding: 0.26rem 0.65rem;
		}

		.pp-feedback {
			top: 0.6rem;
			font-size: 0.88rem;
		}

		.pp-feedback.good,
		.pp-feedback.retry {
			padding: 0.28rem 0.8rem;
		}

		.dr-roof {
			height: 2.7rem;
		}

		.dr-awning {
			left: 0.6rem;
			right: 0.6rem;
			top: 0.75rem;
			height: 1.15rem;
			border-radius: 0.55rem 0.55rem 0.7rem 0.7rem;
			background: repeating-linear-gradient(90deg, #ec7a55 0 0.7rem, #fff3df 0.7rem 1.4rem);
		}

		.dr-awning::after {
			height: 0.42rem;
			background:
				radial-gradient(circle at 50% 0, #ec7a55 0 0.34rem, transparent 0.36rem) 0 0 / 1.4rem
					0.42rem repeat-x,
				radial-gradient(circle at 50% 0, #fff3df 0 0.34rem, transparent 0.36rem) 0.7rem 0 / 1.4rem
					0.42rem repeat-x;
		}

		.dr-eave {
			top: 2.2rem;
			height: 0.4rem;
		}

		.dr-lantern {
			top: 2.05rem;
			right: 4.2rem;
			width: 0.85rem;
			height: 1.2rem;
		}

		.dr-row {
			gap: 0.3rem;
			padding: 0.4rem 0.45rem 0;
		}

		.dr-side-left {
			width: 4.7rem;
			height: 9.2rem;
		}

		.dr-bunny {
			width: 3.25rem;
			height: 3.25rem;
		}

		.dr-plant {
			width: 1.7rem;
			height: 2.7rem;
		}

		.dr-pot {
			width: 1.25rem;
			height: 0.95rem;
		}

		.dr-leaf {
			bottom: 0.85rem;
			width: 0.34rem;
			height: 1.25rem;
		}

		.dr-leaf-3 {
			bottom: 1rem;
		}

		.dr-bloom {
			bottom: 2.05rem;
			width: 0.48rem;
			height: 0.48rem;
		}

		.dr-scene {
			width: 8.5rem;
			height: 8.5rem;
		}

		.dr-scene :global(.batch-scene-art) {
			width: 8rem;
			height: 8rem;
		}

		.dr-frame {
			padding: 0.4rem 0.4rem 0.45rem;
			border-radius: 1.1rem;
		}

		.dr-doorway {
			padding-top: 1.25rem;
		}

		.dr-threshold {
			width: 9.8rem;
		}

		.dr-mat {
			width: 4.6rem;
			height: 0.5rem;
		}

		.dr-side-right {
			width: 3.6rem;
			height: 9.2rem;
		}

		.dr-cottage {
			width: 3.4rem;
			height: 8rem;
			scale: 1;
		}

		.dr-cottage > * {
			scale: 0.66;
			transform-origin: top left;
		}

		.dr-window {
			left: 0.15rem;
		}

		.dr-door-arch,
		.dr-door {
			right: 0.12rem;
		}

		.dr-flowerbox {
			left: 0.12rem;
		}

		.dr-step {
			left: 0;
			right: 0;
		}

		.dr-deck {
			height: 5.9rem;
		}

		.dr-rail {
			left: 0.6rem;
			right: 0.6rem;
		}

		.dr-signs {
			gap: 0.5rem;
			margin: -4.9rem 0.55rem 0;
		}

		.dr-sign {
			min-height: 4.9rem;
			padding-top: 0.45rem;
		}

		.dr-plank {
			min-height: 4.4rem;
			gap: 0.4rem;
			padding: 0.35rem 0.45rem;
			border-radius: 0.9rem;
		}

		.dr-arrow {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.2rem;
		}

		.dr-word {
			font-size: 1.2rem;
		}

		.dr-rope {
			width: 4.2rem;
			height: 0.9rem;
		}

		.pp-done {
			padding: 0.9rem 0.7rem 0.95rem;
		}

		.pp-win-art {
			gap: 0.5rem;
			padding: 0.55rem 0.9rem;
		}

		.pp-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.pp-done h2 {
			font-size: 1.35rem;
		}

		.pp-win-stars {
			font-size: 1.7rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	.dr-wrap.reduced :global(*),
	.dr-wrap.reduced :global(*::before),
	.dr-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.dr-wrap.reduced .pp-burst {
		display: none !important;
	}

	.dr-wrap.reduced .dr-sign.good,
	.dr-wrap.reduced .dr-sign.wrong,
	.dr-wrap.reduced .dr-sign.hint,
	.dr-wrap.reduced .dr-bunny.hop {
		transform: none !important;
	}

	.dr-wrap.reduced .dr-ghost {
		transform: translate(-50%, -72%) !important;
	}

	.dr-wrap.reduced .dr-ghost.over {
		transform: translate(-50%, -78%) scale(1.08) !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.dr-wrap :global(*),
		.dr-wrap :global(*::before),
		.dr-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.pp-burst {
			display: none !important;
		}

		.dr-sign.good,
		.dr-sign.wrong,
		.dr-sign.hint,
		.dr-bunny.hop {
			transform: none !important;
		}

		.dr-ghost {
			transform: translate(-50%, -72%) !important;
		}

		.dr-ghost.over {
			transform: translate(-50%, -78%) scale(1.08) !important;
		}

		.pp-done,
		.pp-win-cue,
		.pp-win-stars span,
		.pp-done-dot {
			animation: none !important;
		}
	}
</style>
