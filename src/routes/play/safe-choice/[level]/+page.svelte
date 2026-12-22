<script lang="ts">
	/**
	 * Safe or not — Sunny crossing drop.
	 * A bright morning kerb with LumiSun, drifting clouds, birds, layered hills,
	 * houses, a picket fence, bunting, a zebra crossing, flowers, a butterfly and
	 * a crossing lamp. The round's street scene sits in a wooden easel frame
	 * above a glowing kerb socket, with the localized prompt "Is this safe?"
	 * and two road signs (localized Safe / Not safe in the round's option order).
	 * Drag a sign onto the kerb socket — lift ghost, hover/hot socket, drop back
	 * or Escape to cancel — or just tap it: the matching sign gets a honey ring,
	 * 6 sparks fly, Bunny hops and the crossing lamp lights. The current pip
	 * waits empty during the 1040 ms hold, then fills and the round advances (or
	 * the win card shows with Confetti, realistic apple + watermelon stickers in
	 * a dashed frame, 3 stars and Next level / Play again / All levels).
	 * A wrong sign wobbles coral for a 900 ms lock ignoring taps, with localized
	 * "Try again!" (misses counted, no fail state). Hints arrive after 20 s idle
	 * or "? Help": stage 1 shows the crossing helper, stage 2 shows this-one
	 * copy and honey/green-highlights the answer sign.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SAFE_CHOICE_LEVEL,
		SAFE_CHOICE_ROUNDS,
		getSafeChoiceLevel,
		pickRounds,
		type SafeChoiceId,
		type SafeChoiceRound
	} from '#lib/safe-choice.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import SafeChoiceArt from '#lib/components/SafeChoiceArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 12;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 7 }, (_, index) => index);
	const FENCE = Array.from({ length: 9 }, (_, index) => index);
	const ZEBRA = Array.from({ length: 5 }, (_, index) => index);
	const FLOWERS = [
		{ x: '5%', y: '50%', c: '#f4a3a3' },
		{ x: '15%', y: '54%', c: '#ffd166' },
		{ x: '84%', y: '51%', c: '#f4a3a3' },
		{ x: '93%', y: '56%', c: '#fff3c4' },
		{ x: '72%', y: '48%', c: '#ffd166' }
	] as const;

	const freshPips = () => Array.from({ length: SAFE_CHOICE_ROUNDS }, () => false);

	let rounds = $state<SafeChoiceRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(freshPips());
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SafeChoiceId | null>(null);
	let wrongValue = $state<SafeChoiceId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	// Sign → kerb socket drag state.
	let dragKind = $state<'none' | 'sign'>('none');
	let dragOption = $state<SafeChoiceId | null>(null);
	let dragX = $state(0);
	let dragY = $state(0);
	let dropHover = $state(false);
	let suppressClickUntil = 0;
	let stageEl = $state<HTMLElement | null>(null);

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSafeChoiceLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintedValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/safe-choice', { locale }));
	const nextHref = $derived(localizeHref(`/play/safe-choice/${levelNumber + 1}`, { locale }));

	function labelFor(value: SafeChoiceId): string {
		return value === 'safe' ? m.safe_safe() : m.safe_unsafe();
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

	function startRound(): void {
		clearRoundTimers();
		endDrag();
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
		endDrag();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = freshPips();
		won = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		endDrag();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = freshPips();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['safe-choice'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	// ── Pointer drag: road sign → kerb socket (or plain tap/click) ───────────
	interface DragSession {
		pointerId: number;
		option: SafeChoiceId;
		moved: boolean;
		onMove: (event: PointerEvent) => void;
		onUp: (event: PointerEvent) => void;
		onCancel: (event: PointerEvent) => void;
	}

	let session: DragSession | null = null;

	function detachSession(): void {
		if (!session) return;
		window.removeEventListener('pointermove', session.onMove);
		window.removeEventListener('pointerup', session.onUp);
		window.removeEventListener('pointercancel', session.onCancel);
		session = null;
	}

	function resetDrag(): void {
		dragKind = 'none';
		dragOption = null;
		dropHover = false;
	}

	function endDrag(): void {
		detachSession();
		resetDrag();
	}

	function canInteract(): boolean {
		return alive && !won && feedback === null && rounds !== null && current !== null;
	}

	function socketAt(x: number, y: number): boolean {
		const el =
			stageEl?.querySelector<HTMLElement>('.sun-socket') ??
			document.querySelector<HTMLElement>('.sun-socket');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 14 && y <= r.bottom + 14;
	}

	function beginDrag(event: PointerEvent, option: SafeChoiceId): void {
		if (!canInteract()) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		detachSession();
		resetDrag();
		suppressClickUntil = 0;
		const startX = event.clientX;
		const startY = event.clientY;
		const pointerId = event.pointerId;

		const onMove = (e: PointerEvent) => {
			if (e.pointerId !== pointerId || !session) return;
			const dx = e.clientX - startX;
			const dy = e.clientY - startY;
			if (!session.moved) {
				if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
				session.moved = true;
				dragKind = 'sign';
				dragOption = option;
				dragX = e.clientX;
				dragY = e.clientY;
				if (e.cancelable) e.preventDefault();
			}
			dragX = e.clientX;
			dragY = e.clientY;
			dropHover = socketAt(e.clientX, e.clientY);
		};

		const finish = (e: PointerEvent, cancelled: boolean) => {
			if (e.pointerId !== pointerId) return;
			const wasMoved = session?.moved ?? false;
			const hoverSocket = socketAt(e.clientX, e.clientY);
			detachSession();
			if (!wasMoved) {
				resetDrag();
				return;
			}
			suppressClickUntil = performance.now() + 250;
			resetDrag();
			if (cancelled || !canInteract()) return;
			if (hoverSocket) answer(option);
		};

		const onUp = (e: PointerEvent) => finish(e, false);
		const onCancel = (e: PointerEvent) => {
			if (e.pointerId !== pointerId) return;
			suppressClickUntil = performance.now() + 250;
			endDrag();
		};

		session = { pointerId, option, moved: false, onMove, onUp, onCancel };
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function startSignDrag(event: PointerEvent, option: SafeChoiceId): void {
		beginDrag(event, option);
	}

	function onOptionClick(option: SafeChoiceId): void {
		if (performance.now() < suppressClickUntil) {
			suppressClickUntil = 0;
			return;
		}
		answer(option);
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !session) return;
		suppressClickUntil = performance.now() + 250;
		endDrag();
	}

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(option: SafeChoiceId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		endDrag();
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		const levelAt = levelNumber;
		const round = current;
		if (option === round.answer) {
			clearRoundTimers();
			picked = option;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive || rounds !== snapshot || won) return;
				pips = pips.map((done, slot) => (slot === roundAt ? true : done));
				if (roundAt + 1 >= snapshot.length) {
					feedback = null;
					picked = null;
					wrongValue = null;
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					endDrag();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'safe-choice', levelAt);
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
				if (!alive || rounds !== snapshot) return;
				feedback = null;
				picked = null;
				wrongValue = null;
				endDrag();
			}, WRONG_MS);
		}
	}

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		window.addEventListener('keydown', onKeyDown);
		return () => {
			query.removeEventListener('change', onChange);
			window.removeEventListener('keydown', onKeyDown);
		};
	});

	onDestroy(() => {
		alive = false;
		endDrag();
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.safe_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="sc-burst sun-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="sc-spark"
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
		<p class="sun-prompt">…</p>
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
			<div class="sun-wrap" class:reduced>
				<p class="sun-prompt">{m.safe_prompt()}</p>
				<p class="sun-helper">{m.safe_crossing_hint()}</p>
				<div class="pips sun-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip sun-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						bind:this={stageEl}
						class="sc-stage sun-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-answer-index={current.options.indexOf(current.answer)}
						data-options={current.options.join(',')}
						data-picked={picked ?? ''}
						data-feedback={feedback ?? ''}
						data-drag-kind={dragKind}
						data-drag-option={dragOption ?? ''}
						data-drop-hover={dropHover && dragKind === 'sign' ? 'true' : 'false'}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="sun-scene" aria-hidden="true">
							<div class="sun-sky">
								<span class="sun-sun"><LumiSun size="3.4rem" /></span>
								<span class="sun-cloud sun-cloud-1"></span>
								<span class="sun-cloud sun-cloud-2"></span>
								<span class="sun-cloud sun-cloud-3"></span>
								<span class="sun-birds">
									<i></i><i></i><i></i>
								</span>
							</div>
							<div class="sun-hills">
								<i class="sun-hill-1"></i>
								<i class="sun-hill-2"></i>
								<i class="sun-hill-3"></i>
							</div>
							<div class="sun-houses">
								<span class="sun-house sun-house-1"><i></i><i></i></span>
								<span class="sun-house sun-house-2"><i></i><i></i><i></i></span>
								<span class="sun-house sun-house-3"><i></i><i></i></span>
							</div>
							<div class="sun-fence">
								{#each FENCE as rail (rail)}
									<i></i>
								{/each}
							</div>
							<div class="sun-bunting">
								{#each BUNTING as flag (flag)}
									<i></i>
								{/each}
							</div>
							<div class="sun-road">
								<span class="sun-kerb"></span>
								<span class="sun-zebra">
									{#each ZEBRA as stripe (stripe)}
										<i></i>
									{/each}
								</span>
								<span class="sun-road-dash"></span>
							</div>
							{#each FLOWERS as flower, fi (fi)}
								<span
									class="sun-flower"
									style={`left:${flower.x}; top:${flower.y}; --petal:${flower.c}; --fd:${fi * 320}ms;`}
								></span>
							{/each}
							<span class="sun-butterfly"></span>
						</div>

						<div class="sun-top">
							<div class="sun-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="sun-frame" class:good={correct}>
								<span class="sun-frame-tape" aria-hidden="true"></span>
								<span class="sun-frame-badge" aria-hidden="true">★</span>
								<span class="sun-photo" data-scene-art="A">
									<SafeChoiceArt scene={current.scene} />
								</span>
							</div>
							<div class="sun-lamp" class:lit={correct} aria-hidden="true">
								<span class="sun-lamp-glow"></span>
								<span class="sun-lamp-head">
									<i class="sun-lamp-red"></i>
									<i class="sun-lamp-amber"></i>
									<i class="sun-lamp-green"></i>
								</span>
								<span class="sun-lamp-pole"></span>
							</div>
						</div>

						<div class="sun-kerb-zone">
							<div
								class="sun-socket"
								class:hot={dropHover && dragKind === 'sign'}
								class:filled={correct}
								data-dropzone="kerb"
								data-hover={dropHover && dragKind === 'sign' ? 'true' : 'false'}
								data-filled={correct ? 'true' : 'false'}
								aria-hidden="true"
							>
								<span class="sun-socket-ring"></span>
								<span class="sun-socket-pin"></span>
								<span class="sun-socket-hint">↓</span>
							</div>
						</div>

						<div class="sun-signs" role="group" aria-label={m.safe_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const wrongPick = wrongActive && picked === option}
								{@const dragging = dragKind === 'sign' && dragOption === option}
								{@const hinted = hintedValue === option}
								<button
									type="button"
									class="sc-option sun-sign"
									class:sun-sign-safe={option === 'safe'}
									class:sun-sign-unsafe={option === 'unsafe'}
									class:good={chosen}
									class:wrong={wrongPick}
									class:dragging
									class:hint={hinted}
									data-option={option}
									data-index={index}
									data-answer={current.answer}
									data-correct={option === current.answer ? 'true' : 'false'}
									data-drag="sign"
									data-dragging={dragging ? 'true' : 'false'}
									data-hinted={hinted ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => onOptionClick(option)}
									onpointerdown={(event) => startSignDrag(event, option)}
								>
									<span class="sun-sign-sticker" aria-hidden="true">★</span>
									<span class="sun-sign-board" aria-hidden="true">
										<span class="sun-sign-face">
											<span class="sun-sign-shine"></span>
											<span class="sun-sign-bolts"><i></i><i></i></span>
											<span class="sun-sign-glyph">{option === 'safe' ? '✓' : '✕'}</span>
										</span>
									</span>
									<span class="sun-sign-post" aria-hidden="true"></span>
									<span class="sun-sign-label">{labelFor(option)}</span>
									{#if chosen}{@render sparks()}{/if}
								</button>
							{/each}
						</div>

						{#if dragKind === 'sign' && dragOption}
							<div
								class="sun-ghost"
								class:sun-ghost-safe={dragOption === 'safe'}
								class:sun-ghost-unsafe={dragOption === 'unsafe'}
								style={`left:${dragX}px; top:${dragY}px;`}
								data-ghost="sign"
								data-option={dragOption}
								aria-hidden="true"
							>
								<span class="sun-ghost-board">{dragOption === 'safe' ? '✓' : '✕'}</span>
								<span class="sun-ghost-label">{labelFor(dragOption)}</span>
							</div>
						{/if}
					</div>
				{/key}

				<p
					class="feedback sun-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box sun-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.safe_crossing_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="sun-wrap" class:reduced>
				<div
					class="sc-stage sun-stage sun-done"
					class:good={true}
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-board={SAFE_CHOICE_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-answer-index={lastRound.options.indexOf(lastRound.answer)}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win sun-done-inner">
						<div class="sun-win-art" aria-hidden="true">
							<span class="sun-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="sun-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="sun-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_SAFE_CHOICE_LEVEL}
							<p class="sun-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_SAFE_CHOICE_LEVEL}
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
			<p class="sun-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.sun-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sun-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sun-helper {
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

	.sun-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.5rem;
	}

	.sun-pips .sun-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.sun-pips .sun-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.12);
	}

	.sun-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.sun-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + option mechanics ───────────────────────────────────── */
	.sc-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.sc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3) !important;
		border-color: #e6d3b4 !important;
		color: var(--ink);
		padding: 0.35rem;
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.14);
	}

	.sc-option {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.25rem;
		min-height: 4.4rem;
		padding: 0.5rem 0.5rem 0.6rem;
		border: none;
		border-radius: 1.15rem;
		background-color: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		-webkit-user-select: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			color 180ms ease;
	}

	.sc-option:disabled {
		cursor: default;
	}

	.sc-option:focus-visible {
		outline: 4px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sc-option.good {
		z-index: 5;
		background-color: rgb(255, 243, 214);
		color: var(--ink);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: sc-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sc-option.wrong {
		z-index: 5;
		background-color: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: sc-wobble 420ms ease-in-out 1;
	}

	@keyframes sc-good-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.42rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes sc-wobble {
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
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	.sc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.sc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.6),
			0 0 0.55rem rgba(245, 166, 35, 0.85);
		animation: sc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.sc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.sc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes sc-spark-fly {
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

	.sun-bunny {
		position: relative;
		z-index: 3;
		flex: none;
	}

	.sun-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sun-bunny.hop {
		animation: sc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sc-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes sc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes sc-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	/* ── Sunny crossing drop (sun-) ────────────────────────────────────────── */
	.sun-stage {
		background: linear-gradient(
			180deg,
			#6fbcf0 0%,
			#a5d8fa 28%,
			#dff2ff 46%,
			#ffe9c6 47%,
			#ffdca8 100%
		);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.sun-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sun-sky {
		position: absolute;
		inset: 0;
	}

	.sun-sun {
		position: absolute;
		top: 0.6rem;
		right: 8%;
		width: 3.4rem;
		height: 3.4rem;
		display: block;
		filter: drop-shadow(0 0 1.1rem rgba(255, 205, 80, 0.75));
		animation: sc-sun-pulse 3.8s ease-in-out infinite;
	}

	.sun-sun :global(.lumi-sun) {
		display: block;
		width: 100% !important;
		height: 100% !important;
	}

	.sun-sun :global(.lumi-sun-rays) {
		animation: sc-sun-spin 16s linear infinite;
	}

	@keyframes sc-sun-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.sun-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.35rem 0.35rem 0 -0.25rem #ffffff,
			-1.1rem 0.32rem 0 -0.34rem #ffffff;
		animation: sc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sun-cloud-1 {
		top: 1.25rem;
		left: 20%;
	}

	.sun-cloud-2 {
		top: 2.55rem;
		left: 43%;
		width: 3.1rem;
		height: 0.85rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.sun-cloud-3 {
		top: 0.95rem;
		right: 27%;
		width: 2.5rem;
		height: 0.7rem;
		opacity: 0.82;
		animation-duration: 13s;
	}

	.sun-birds {
		position: absolute;
		top: 3.4rem;
		left: 9%;
		display: flex;
		gap: 0.5rem;
	}

	.sun-birds i {
		display: block;
		width: 0.7rem;
		height: 0.32rem;
		border-top: 2px solid #5b7b98;
		border-radius: 50% 50% 0 0;
		opacity: 0.65;
		animation: sun-bird-float 5.6s ease-in-out infinite;
	}

	.sun-birds i:nth-child(2) {
		transform: translateY(-0.28rem) scale(0.8);
		animation-delay: 0.7s;
	}

	.sun-birds i:nth-child(3) {
		animation-delay: 1.3s;
	}

	@keyframes sun-bird-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0.35rem -0.22rem;
		}
	}

	.sun-hills {
		position: absolute;
		inset: 0;
	}

	.sun-hills i {
		position: absolute;
		display: block;
		border-radius: 50% 50% 0 0;
	}

	.sun-hill-1 {
		top: 26%;
		left: -12%;
		width: 62%;
		height: 30%;
		background: linear-gradient(180deg, #b8e08f, #9ccf76);
	}

	.sun-hill-2 {
		top: 23%;
		right: -14%;
		width: 68%;
		height: 34%;
		background: linear-gradient(180deg, #a6d77f, #86bd62);
	}

	.sun-hill-3 {
		top: 32%;
		left: 28%;
		width: 46%;
		height: 22%;
		background: #c4e69d;
		opacity: 0.85;
	}

	.sun-houses {
		position: absolute;
		top: 27%;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.sun-house {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		height: 2.2rem;
		padding-top: 0.5rem;
		border-radius: 0.2rem 0.2rem 0 0;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 50, 20, 0.14);
	}

	.sun-house::before {
		content: '';
		position: absolute;
		top: -0.62rem;
		left: -8%;
		right: -8%;
		height: 0.7rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.sun-house-1 {
		width: 3.4rem;
		background: linear-gradient(180deg, #fff2dc, #f5ddbd);
	}

	.sun-house-1::before {
		background: #d9775a;
	}

	.sun-house-2 {
		width: 4.1rem;
		height: 2.7rem;
		background: linear-gradient(180deg, #ffe9d2, #f2d2b4);
	}

	.sun-house-2::before {
		background: #c0644f;
	}

	.sun-house-3 {
		width: 3rem;
		height: 1.9rem;
		background: linear-gradient(180deg, #fff4e2, #f6e0c6);
	}

	.sun-house-3::before {
		background: #e08a62;
	}

	.sun-house i {
		display: block;
		width: 0.55rem;
		height: 0.65rem;
		border-radius: 0.12rem;
		background: #7fb6e0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.55);
	}

	.sun-fence {
		position: absolute;
		top: 42%;
		left: 3%;
		right: 3%;
		height: 1.15rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.sun-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.32rem;
		height: 0.22rem;
		background: #fffdf7;
		box-shadow: 0 0.12rem 0.18rem rgba(90, 60, 25, 0.16);
	}

	.sun-fence i {
		display: block;
		width: 0.46rem;
		height: 1.05rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: linear-gradient(180deg, #fffdf7, #f1e2ca);
		clip-path: polygon(50% 0, 100% 22%, 100% 100%, 0 100%, 0 22%);
	}

	.sun-bunting {
		position: absolute;
		top: 0.34rem;
		left: 5%;
		right: 5%;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.sun-bunting::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: -0.16rem;
		height: 1.05rem;
		border-bottom: 2px solid #a97848;
		border-radius: 0 0 50% 50%;
	}

	.sun-bunting i {
		position: relative;
		width: 1rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: sun-bunting-sway 2.9s ease-in-out infinite;
		box-shadow: 0 2px 4px rgba(60, 40, 15, 0.18);
	}

	.sun-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.sun-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.sun-bunting i:nth-child(4n) {
		background: #e4574f;
		animation-delay: -1.6s;
	}

	.sun-bunting i:nth-child(5n) {
		background: #9b7ed9;
		animation-delay: -2s;
	}

	@keyframes sun-bunting-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	.sun-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 47%;
		background: linear-gradient(180deg, #9ba1a8 0%, #878d95 48%, #7b8189 100%);
		border-top: 0.45rem solid #f6e6cb;
		box-shadow: inset 0 0.3rem 0.4rem rgba(50, 40, 30, 0.18);
	}

	.sun-kerb {
		position: absolute;
		left: 0;
		right: 0;
		top: -0.45rem;
		height: 0.45rem;
		background: repeating-linear-gradient(90deg, #f6e6cb 0 2.4rem, #e5d2b3 2.4rem 4.8rem);
	}

	.sun-zebra {
		position: absolute;
		left: 5%;
		bottom: 0.5rem;
		display: flex;
		gap: 0.6rem;
		opacity: 0.93;
	}

	.sun-zebra i {
		display: block;
		width: 1.5rem;
		height: 3.2rem;
		border-radius: 0.16rem;
		background: #fffdf7;
		transform: skewX(-16deg);
		box-shadow: 0 0.1rem 0.2rem rgba(40, 40, 50, 0.2);
	}

	.sun-road-dash {
		position: absolute;
		right: 5%;
		bottom: 2.2rem;
		width: 30%;
		height: 0.24rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 233, 180, 0.92) 0 1.1rem,
			transparent 1.1rem 2rem
		);
		opacity: 0.85;
	}

	.sun-flower {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--petal, #f4a3a3);
		box-shadow:
			0 0 0 0.14rem #fffdf7,
			0 0.44rem 0 -0.05rem #5da85f;
		animation: sun-flower-sway 3.4s ease-in-out infinite;
		animation-delay: var(--fd, 0ms);
	}

	@keyframes sun-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	.sun-butterfly {
		position: absolute;
		top: 44%;
		right: 15%;
		width: 0.62rem;
		height: 0.46rem;
		border-radius: 60% 60% 40% 40%;
		background: linear-gradient(90deg, #ffd166 0 45%, #f5a623 45% 55%, #f4a3a3 55% 100%);
		box-shadow: 0 0 0.3rem rgba(255, 209, 102, 0.55);
		animation: sun-butterfly-flit 7s ease-in-out infinite;
	}

	@keyframes sun-butterfly-flit {
		0%,
		100% {
			transform: translate(0, 0) rotate(-12deg);
		}
		30% {
			transform: translate(-1.6rem, -0.9rem) rotate(10deg);
		}
		60% {
			transform: translate(-0.6rem, 0.5rem) rotate(-8deg);
		}
	}

	.sun-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 1.35rem 0.45rem 0.15rem;
	}

	.sun-bunny {
		width: 4rem;
		height: 4rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 0.35rem 0.3rem rgba(60, 40, 20, 0.28));
	}

	.sun-frame {
		position: relative;
		flex: none;
		padding: 0.38rem 0.38rem 0.62rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #fffdf8, #fdf2df);
		border: 2px solid #e8d2ae;
		box-shadow:
			0 0.45rem 0.9rem rgba(80, 50, 20, 0.3),
			inset 0 0 0 2px rgba(255, 255, 255, 0.85);
		transform: rotate(-1.5deg);
		transition:
			transform 260ms ease,
			box-shadow 260ms ease;
	}

	.sun-frame.good {
		transform: rotate(0deg) translateY(-0.2rem) scale(1.03);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0.5rem 1rem rgba(140, 90, 20, 0.32);
	}

	.sun-frame-tape {
		position: absolute;
		top: -0.5rem;
		left: 50%;
		width: 3.1rem;
		height: 0.95rem;
		transform: translateX(-50%) rotate(-2deg);
		background: repeating-linear-gradient(
			45deg,
			rgba(255, 214, 140, 0.92) 0 0.3rem,
			rgba(255, 240, 205, 0.92) 0.3rem 0.6rem
		);
		border-radius: 0.12rem;
		box-shadow: 0 0.1rem 0.2rem rgba(90, 60, 20, 0.18);
	}

	.sun-frame-badge {
		position: absolute;
		top: -0.62rem;
		right: -0.55rem;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 0.16rem solid #fffdf7;
		color: #fffdf7;
		font-size: 0.82rem;
		line-height: 1;
		box-shadow: 0 0.16rem 0.3rem rgba(90, 55, 15, 0.28);
		z-index: 2;
	}

	.sun-photo {
		display: block;
		width: clamp(7.8rem, 23vw, 9.7rem);
		aspect-ratio: 1;
		border-radius: 0.62rem;
		overflow: hidden;
		background: #d8e8f0;
		box-shadow: inset 0 0 0 2px rgba(120, 90, 50, 0.14);
	}

	.sun-photo :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sun-lamp {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-bottom: 0.2rem;
	}

	.sun-lamp-glow {
		position: absolute;
		top: -0.4rem;
		left: 50%;
		width: 3.2rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(122, 210, 122, 0.5), transparent 68%);
		opacity: 0.55;
		pointer-events: none;
		transition: opacity 220ms ease;
	}

	.sun-lamp.lit .sun-lamp-glow {
		opacity: 1;
	}

	.sun-lamp-head {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.18rem;
		padding: 0.24rem;
		border-radius: 0.62rem;
		background: linear-gradient(180deg, #4b4640, #322e2a);
		box-shadow:
			0 0.22rem 0.42rem rgba(40, 30, 20, 0.3),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.14);
	}

	.sun-lamp-head i {
		display: block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		opacity: 0.32;
	}

	.sun-lamp-red {
		background: #e4574f;
	}

	.sun-lamp-amber {
		background: #f5a623;
	}

	.sun-lamp-green {
		background: #6fc276;
		opacity: 0.95 !important;
		box-shadow: 0 0 0.5rem rgba(111, 194, 118, 0.8);
		animation: sun-lamp-blink 2.6s ease-in-out infinite;
	}

	.sun-lamp.lit .sun-lamp-green {
		box-shadow: 0 0 0.85rem rgba(111, 194, 118, 1);
	}

	@keyframes sun-lamp-blink {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 1;
		}
	}

	.sun-lamp-pole {
		width: 0.34rem;
		height: 1.85rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #9aa0a8, #6d727a);
		box-shadow: 0 0.14rem 0.2rem rgba(40, 30, 20, 0.22);
	}

	.sun-kerb-zone {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding: 0.35rem 0 0.4rem;
	}

	.sun-socket {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 3.55rem;
		border-radius: 1.15rem;
		border: 0.22rem dashed #f5a623;
		background: rgba(255, 253, 247, 0.88);
		box-shadow:
			0 0.28rem 0 rgba(160, 105, 30, 0.26),
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.82);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			border-color 180ms ease;
	}

	.sun-socket-ring {
		position: absolute;
		inset: 0.42rem;
		border-radius: 0.72rem;
		border: 2px dotted rgba(201, 130, 31, 0.42);
		pointer-events: none;
	}

	.sun-socket-pin {
		position: absolute;
		bottom: -0.42rem;
		left: 50%;
		width: 2.6rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: rgba(60, 45, 30, 0.22);
		pointer-events: none;
	}

	.sun-socket-hint {
		position: relative;
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1;
		color: #c9821f;
		transform: translateY(-0.05rem);
	}

	.sun-socket.hot {
		transform: scale(1.13) translateY(-0.12rem);
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 1.5rem rgba(245, 166, 35, 0.72),
			0 0.34rem 0 rgba(160, 105, 30, 0.3);
	}

	.sun-socket.hot .sun-socket-hint {
		color: #a3600f;
		transform: translateY(0.14rem) scale(1.1);
	}

	.sun-socket.filled {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.85),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
	}

	.sun-signs {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
		align-items: end;
	}

	.sun-sign {
		padding: 0.42rem 0.45rem 0.52rem;
		border-radius: 1.2rem;
		background: rgba(255, 253, 247, 0.86);
		border: 2px solid rgba(255, 255, 255, 0.92);
		box-shadow:
			0 0.34rem 0 rgba(86, 62, 34, 0.24),
			0 0.55rem 0.95rem rgba(60, 40, 20, 0.2);
		gap: 0.2rem;
		touch-action: none;
		cursor: grab;
		min-width: 44px;
		min-height: 44px;
	}

	.sun-sign:not(:disabled):not(.good):not(.wrong):not(.dragging):hover {
		transform: translateY(-0.22rem) scale(1.015);
		box-shadow:
			0 0.5rem 0 rgba(86, 62, 34, 0.24),
			0 0.8rem 1.2rem rgba(60, 40, 20, 0.22);
	}

	.sun-sign:not(:disabled):active {
		cursor: grabbing;
		transform: translateY(0.06rem) scale(0.985);
	}

	.sun-sign.dragging {
		opacity: 0.38;
		transform: scale(0.96);
		cursor: grabbing;
	}

	.sun-sign.hint {
		z-index: 5;
		border-color: rgb(95, 174, 98);
		background: linear-gradient(180deg, rgb(243, 251, 239), rgb(223, 242, 214));
		box-shadow:
			0 0 0 0.26rem rgb(245, 166, 35),
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.2rem rgba(245, 166, 35, 0.5),
			0 0.34rem 0 rgba(86, 62, 34, 0.24);
		animation: sun-hint-pulse 1s ease-in-out infinite;
	}

	.sun-sign.hint .sun-sign-label {
		color: rgb(45, 107, 50);
		background: rgb(238, 249, 234);
		border-color: rgb(95, 174, 98);
	}

	@keyframes sun-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	.sun-sign-sticker {
		position: absolute;
		top: -0.48rem;
		left: -0.32rem;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 0.15rem solid #fffdf7;
		color: #fffdf7;
		font-size: 0.76rem;
		line-height: 1;
		box-shadow: 0 0.14rem 0.28rem rgba(90, 55, 15, 0.26);
		z-index: 2;
	}

	.sun-sign-board {
		position: relative;
		display: block;
		width: clamp(6rem, 19.5vw, 8.1rem);
		height: clamp(3.9rem, 12.6vw, 5.15rem);
	}

	.sun-sign-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.sun-sign-safe .sun-sign-board {
		border-radius: 1.15rem;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.16rem #fffdf7,
			0 0.3rem 0.5rem rgba(40, 60, 30, 0.24);
	}

	.sun-sign-safe .sun-sign-face {
		inset: 0.17rem;
		border-radius: 0.98rem;
		background: linear-gradient(180deg, #80d085 0%, #58ad63 55%, #3e8f4b 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.24rem 0 rgba(20, 70, 30, 0.28);
	}

	.sun-sign-unsafe .sun-sign-board {
		background: #fffdf7;
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
		filter: drop-shadow(0 0.28rem 0.42rem rgba(60, 25, 20, 0.26));
	}

	.sun-sign-unsafe .sun-sign-face {
		inset: 0.2rem;
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
		background: linear-gradient(180deg, #f4857b 0%, #e4574f 55%, #c43f38 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.24rem 0 rgba(110, 25, 20, 0.28);
	}

	.sun-sign-shine {
		position: absolute;
		top: 0.18rem;
		left: 12%;
		right: 12%;
		height: 32%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.4), rgba(255, 255, 255, 0));
		pointer-events: none;
	}

	.sun-sign-bolts {
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.sun-sign-bolts i {
		display: block;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.72);
		box-shadow: inset 0 0.05rem 0.05rem rgba(0, 0, 0, 0.2);
	}

	.sun-sign-glyph {
		position: relative;
		font-size: clamp(1.65rem, 5vw, 2.15rem);
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0.14rem 0 rgba(30, 50, 25, 0.32);
	}

	.sun-sign-post {
		display: block;
		width: 0.5rem;
		height: 1.05rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: linear-gradient(90deg, #d0995a, #a86d34 60%, #8f5a28);
		box-shadow: 0 0.14rem 0.24rem rgba(60, 40, 20, 0.24);
	}

	.sun-sign-label {
		font-size: clamp(1rem, 2.6vw, 1.18rem);
		font-weight: 800;
		line-height: 1.18;
		padding: 0.14rem 0.68rem;
		border-radius: 999px;
		background: #fffdf7;
		color: #4a342e;
		border: 2px solid rgba(255, 255, 255, 0.9);
		box-shadow: 0 0.14rem 0.3rem rgba(60, 40, 20, 0.18);
		text-align: center;
	}

	.sun-sign.good .sun-sign-board,
	.sun-sign.good .sun-sign-label {
		filter: drop-shadow(0 0 0.35rem rgba(245, 166, 35, 0.55));
	}

	.sun-ghost {
		position: fixed;
		z-index: 60;
		display: grid;
		justify-items: center;
		gap: 0.22rem;
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.08);
		pointer-events: none;
		filter: drop-shadow(0 0.7rem 0.9rem rgba(40, 25, 10, 0.36));
	}

	.sun-ghost-board {
		display: grid;
		place-items: center;
		width: 5.8rem;
		height: 3.7rem;
		border: 0.2rem solid #fffdf7;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		color: #fffdf7;
		text-shadow: 0 0.12rem 0 rgba(30, 50, 25, 0.3);
	}

	.sun-ghost-safe .sun-ghost-board {
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #80d085, #469a52);
	}

	.sun-ghost-unsafe .sun-ghost-board {
		background: linear-gradient(180deg, #f4857b, #c8433c);
		clip-path: polygon(18% 0, 82% 0, 100% 18%, 100% 82%, 82% 100%, 18% 100%, 0 82%, 0 18%);
	}

	.sun-ghost-label {
		padding: 0.1rem 0.62rem;
		border-radius: 999px;
		background: #fffdf7;
		font-size: 0.95rem;
		font-weight: 800;
		color: #4a342e;
		box-shadow: 0 0.14rem 0.3rem rgba(60, 40, 20, 0.2);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.sun-done-inner {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.7rem 0.4rem 0.8rem;
	}

	.sun-win-art {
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
		box-shadow: 0 0.3rem 0.7rem rgba(160, 120, 60, 0.16);
	}

	.sun-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sun-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sun-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0.2rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.6rem;
		line-height: 1;
		text-shadow: 0 0.14rem 0 rgba(190, 120, 20, 0.3);
	}

	.sun-win-stars span {
		display: inline-block;
		animation: sc-star-bounce 1.8s ease-in-out infinite;
	}

	.sun-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
		animation-delay: 0.24s;
	}

	.sun-win-stars span:nth-child(3) {
		animation-delay: 0.48s;
	}

	@keyframes sc-star-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.2rem) scale(1.12);
		}
	}

	.sun-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.75rem;
	}

	.sun-done p {
		margin: 0 0 0.65rem;
		color: var(--ink-soft);
	}

	.sun-done .sun-finish {
		font-weight: 800;
		color: var(--ink);
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.back-link {
			min-height: 44px;
			padding: 0.5rem 1.5rem;
			font-size: 1.2rem;
			margin-bottom: 0.4rem;
		}

		.game-top .help-btn {
			min-height: 44px;
			padding: 0.4rem 1.15rem;
			font-size: 1.1rem;
		}

		.sun-wrap {
			margin-top: 0;
		}

		.sun-prompt {
			font-size: 1.38rem;
			margin-top: 0.2rem;
		}

		.sun-helper {
			font-size: 0.78rem;
			padding: 0.2rem 0.5rem;
			margin-top: 0.28rem;
		}

		.sun-pips {
			margin: 0.24rem 0 0.28rem;
		}

		.sun-hint {
			margin-top: 0.4rem;
			padding: 0.34rem 0.55rem;
			font-size: 0.84rem;
			border-width: 2px;
		}

		.sc-stage {
			border-radius: 1.15rem;
		}

		.sun-stage {
			padding: 0.22rem 0.38rem 0.36rem;
		}

		.sun-top {
			padding: 0.7rem 0.28rem 0.04rem;
		}

		.sun-bunny {
			width: 2.9rem;
			height: 2.9rem;
		}

		.sun-photo {
			width: 6.3rem;
		}

		.sun-frame {
			padding: 0.24rem 0.24rem 0.4rem;
		}

		.sun-lamp-head i {
			width: 0.58rem;
			height: 0.58rem;
		}

		.sun-lamp-pole {
			height: 1.45rem;
		}

		.sun-sun {
			top: 0.5rem;
			right: 6%;
			width: 2.7rem;
			height: 2.7rem;
		}

		.sun-cloud-1 {
			left: 24%;
			width: 3.1rem;
		}

		.sun-cloud-2 {
			display: none;
		}

		.sun-cloud-3 {
			right: 30%;
			width: 2.1rem;
		}

		.sun-bunting i {
			width: 0.72rem;
			height: 0.8rem;
		}

		.sun-house-1 {
			width: 2.5rem;
		}

		.sun-house-2 {
			width: 3rem;
		}

		.sun-house-3 {
			width: 2.2rem;
		}

		.sun-zebra {
			gap: 0.4rem;
		}

		.sun-zebra i {
			width: 1rem;
			height: 2.5rem;
		}

		.sun-socket {
			width: 3.9rem;
			height: 2.72rem;
		}

		.sun-kerb-zone {
			padding: 0.16rem 0 0.22rem;
		}

		.sun-signs {
			gap: 0.45rem;
		}

		.sun-sign {
			padding: 0.22rem 0.28rem 0.28rem;
			border-radius: 1rem;
		}

		.sun-sign-board {
			width: clamp(4.9rem, 23vw, 6rem);
			height: clamp(2.75rem, 12.5vw, 3.3rem);
		}

		.sun-sign-glyph {
			font-size: 1.4rem;
		}

		.sun-sign-post {
			height: 0.58rem;
			width: 0.42rem;
		}

		.sun-sign-label {
			font-size: 0.9rem;
			padding: 0.04rem 0.42rem;
		}

		.sun-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.sun-done h2 {
			font-size: 1.4rem;
		}

		.sun-done .cheer {
			font-size: 1.3rem;
			margin-bottom: 0.35rem;
		}

		.sun-win-stars {
			font-size: 1.3rem;
			margin-bottom: 0.45rem;
		}

		.sun-done .actions {
			gap: 0.6rem;
			margin-top: 0.75rem;
		}

		.sun-done .actions :global(.btn) {
			font-size: 1.1rem;
			padding: 0.6rem 1.25rem;
			min-height: 3rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.sun-wrap.reduced :global(*),
	.sun-wrap.reduced :global(*::before),
	.sun-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.sun-wrap.reduced .sun-burst {
		display: none !important;
	}

	.sun-wrap.reduced .sun-bunny.hop,
	.sun-wrap.reduced .sun-frame,
	.sun-wrap.reduced .sun-sign.hint,
	.sun-wrap.reduced .sc-option.good,
	.sun-wrap.reduced .sc-option.wrong {
		transform: none !important;
	}

	.sun-wrap.reduced .sun-sign:not(:disabled):hover {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.sun-wrap :global(*),
		.sun-wrap :global(*::before),
		.sun-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.sun-burst {
			display: none !important;
		}

		.sun-bunny.hop,
		.sun-frame,
		.sun-sign.hint,
		.sc-option.good,
		.sc-option.wrong,
		.sun-sign:not(:disabled):hover {
			transform: none !important;
		}
	}
</style>
