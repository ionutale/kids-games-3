<script lang="ts">
	/**
	 * Double it — Sunny garden bead-wire.
	 * In Bunny's sunny garden a wooden bead-wire runs from 0 to 20 with 21 tick
	 * stops. The prompt card shows the numeral and that many realistic fruit
	 * stickers; the honey bead starts at 0. Slide the bead along the wire to the
	 * number that is double — or tap the wire — and on a right tick the bead
	 * turns green, two leaf plates pop two equal groups of fruit (45 ms stagger),
	 * six sparks burst and Bunny hops. The honey pip waits through the 1040 ms
	 * hold, then fills and advances the round or wins the level. A wrong tick
	 * wobbles the bead coral for a 900 ms lock (no fail state, misses counted),
	 * then the bead springs back to 0 ready for another try.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_DOUBLE_NUMBER_LEVEL,
		DOUBLE_NUMBER_ROUNDS,
		getDoubleNumberLevel,
		pickRounds,
		type DoubleRound
	} from '#lib/double-number.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPRING_MS = 420;
	const FRUIT_STAGGER = 45;
	const WIRE_MAX = 20;
	const WIRE_TICKS = Array.from({ length: WIRE_MAX + 1 }, (_, tick) => tick);
	const GRAB_DISTANCE = 6;
	const FAR_MARGIN = 40;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [1, 2, 3, 4, 5, 6] as const;
	const LEVEL_FRUITS = [
		'apple',
		'banana',
		'cherry',
		'grapes',
		'lemon',
		'orange',
		'peach',
		'pear',
		'strawberry',
		'watermelon'
	] as const;

	let rounds = $state<DoubleRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: DOUBLE_NUMBER_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongValue = $state<number | null>(null);
	let pos = $state(0);
	let springing = $state(false);
	let dragging = $state(false);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let wireEl: HTMLDivElement | null = $state(null);
	let beadEl: HTMLButtonElement | null = $state(null);
	let motionQuery: MediaQueryList | null = null;
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let startPos = 0;
	let moved = false;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let springTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getDoubleNumberLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived(
		config && current
			? LEVEL_FRUITS[(levelNumber - 1 + roundIndex) % LEVEL_FRUITS.length]
			: LEVEL_FRUITS[0]
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && picked !== null);
	const phase = $derived(won ? 'done' : feedback === 'correct' ? 'answer' : 'slide');
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/double-number', { locale }));
	const nextHref = $derived(localizeHref(`/play/double-number/${levelNumber + 1}`, { locale }));

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	function onMotionChange(event: MediaQueryListEvent): void {
		reduced = event.matches;
	}

	onMount(() => {
		motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = motionQuery.matches;
		motionQuery.addEventListener('change', onMotionChange);
		return () => motionQuery?.removeEventListener('change', onMotionChange);
	});

	// ── Timers ───────────────────────────────────────────────────────────────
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
	function clearSpringTimer(): void {
		if (springTimer) {
			clearTimeout(springTimer);
			springTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearSpringTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	// ── Drag state ───────────────────────────────────────────────────────────
	function resetDrag(): void {
		const id = pointerId;
		pointerId = -1;
		moved = false;
		dragging = false;
		if (id !== -1 && beadEl) {
			try {
				if (beadEl.hasPointerCapture?.(id)) beadEl.releasePointerCapture(id);
			} catch {
				/* ignore */
			}
		}
	}

	function resetMarks(): void {
		feedback = null;
		picked = null;
		wrongValue = null;
	}

	function resetBoard(): void {
		clearRoundTimers();
		resetDrag();
		resetMarks();
		springing = false;
		pos = 0;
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
		resetBoard();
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
		pips = Array.from({ length: DOUBLE_NUMBER_ROUNDS }, () => false);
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
		pips = Array.from({ length: DOUBLE_NUMBER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		springing = false;
		pos = 0;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['double-number'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	// ── Geometry & answer ────────────────────────────────────────────────────
	function tickFromX(clientX: number): number {
		const el = wireEl;
		if (!el) return pos;
		const rect = el.getBoundingClientRect();
		const styles = getComputedStyle(el);
		const padL = Number.parseFloat(styles.paddingLeft) || 0;
		const padR = Number.parseFloat(styles.paddingRight) || 0;
		const span = Math.max(1, rect.width - padL - padR);
		const frac = (clientX - rect.left - padL) / span;
		return Math.min(WIRE_MAX, Math.max(0, Math.round(frac * WIRE_MAX)));
	}

	function farFromWire(clientX: number, clientY: number): boolean {
		const el = wireEl;
		if (!el) return false;
		const rect = el.getBoundingClientRect();
		return (
			clientX < rect.left - FAR_MARGIN ||
			clientX > rect.right + FAR_MARGIN ||
			clientY < rect.top - FAR_MARGIN ||
			clientY > rect.bottom + FAR_MARGIN
		);
	}

	function springBack(to = 0): void {
		clearSpringTimer();
		springing = true;
		pos = to;
		springTimer = setTimeout(() => {
			springTimer = null;
			if (!alive) return;
			springing = false;
		}, SPRING_MS);
	}

	function answer(value: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		clearSpringTimer();
		springing = false;
		resetDrag();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		pos = value;
		if (value === current.answer) {
			wrongValue = null;
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
				resetMarks();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'double-number', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = null;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
				springBack();
			}, WRONG_MS);
		}
	}

	// ── Pointer drag + wire tap ──────────────────────────────────────────────
	function beadDown(event: PointerEvent): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.stopPropagation();
		clearSpringTimer();
		springing = false;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		startPos = pos;
		moved = false;
		dragging = true;
		try {
			(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
		} catch {
			/* ignore */
		}
	}

	function beadMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || !dragging) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < GRAB_DISTANCE) return;
			moved = true;
		}
		if (farFromWire(event.clientX, event.clientY)) return;
		pos = tickFromX(event.clientX);
	}

	function beadUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		const fallback = startPos;
		// Touch hit-testing widens the bead box, so a tap meant for a neighbouring
		// tick can land on the bead. Treat an off-bead release as a wire tap.
		let retargeted = false;
		if (!wasMoved && beadEl) {
			const r = beadEl.getBoundingClientRect();
			retargeted =
				event.clientX < r.left - 0.5 ||
				event.clientX > r.right + 0.5 ||
				event.clientY < r.top - 0.5 ||
				event.clientY > r.bottom + 0.5;
		}
		const far = farFromWire(event.clientX, event.clientY);
		resetDrag();
		if (wasMoved) {
			if (far) {
				if (feedback === null && !won) springBack(fallback);
			} else {
				answer(pos);
			}
		} else if (retargeted && !far && feedback === null && !won) {
			const tick = tickFromX(event.clientX);
			if (tick !== pos) {
				pos = tick;
				answer(tick);
			}
		}
	}

	function beadCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const fallback = startPos;
		resetDrag();
		if (feedback === null && !won) springBack(fallback);
	}

	function wireDown(event: PointerEvent): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (dragging) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if ((event.target as Element | null)?.closest?.('.dw-bead')) return;
		answer(tickFromX(event.clientX));
	}

	function onWindowPointerMove(event: PointerEvent): void {
		beadMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		beadUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		beadCancel(event);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		resetDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.doublenum_name()}</title>
</svelte:head>

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="dw-prompt">…</p>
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
			{#if current && rounds}
				<div class="dw-wrap">
					<p class="dw-prompt">{m.doublenum_prompt()}</p>
					<p class="dw-help-line">{m.doublenum_wire_hint()}</p>
					<div class="dw-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="dw-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="dw-stage"
						class:good={solved}
						class:wrong={feedback === 'wrong'}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-bead={pos}
						data-start="0"
						data-target={current.answer}
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-shown={current.shown}
						data-fruit={fruit}
						data-misses={misses}
						data-stage={stage}
					>
						<span class="dw-sun" aria-hidden="true"><i class="dw-sun-rays"></i></span>
						<span class="dw-cloud c1" aria-hidden="true"></span>
						<span class="dw-cloud c2" aria-hidden="true"></span>
						<span class="dw-hill back" aria-hidden="true"></span>
						<span class="dw-hill front" aria-hidden="true"></span>
						<span class="dw-fence" aria-hidden="true"></span>
						<span class="dw-grass" aria-hidden="true"></span>
						{#each FLOWERS as f (f)}
							<i class={`dw-flower f${f}`} aria-hidden="true"></i>
						{/each}
						<span class="dw-butterfly b1" aria-hidden="true"></span>
						<span class="dw-butterfly b2" aria-hidden="true"></span>

						<div class="dw-card" role="group" aria-label={m.doublenum_prompt()}>
							<div class="dw-card-head">
								<strong class="dw-card-num">{current.shown}</strong>
							</div>
							<span class="dw-card-fruits" aria-hidden="true">
								{#each range(current.shown) as i (i)}
									<span class="dw-card-fruit" data-card-fruit={i}>
										<FruitArt {fruit} {i} />
									</span>
								{/each}
							</span>
						</div>

						<div class="dw-play">
							<div class="dw-bunny" class:hop={solved} aria-hidden="true">
								<span class="dw-bunny-face"><BunnyFace emotion="happy" /></span>
							</div>
							<div
								class="dw-wire"
								bind:this={wireEl}
								role="group"
								aria-label={m.doublenum_prompt()}
								data-wire="true"
								onpointerdown={wireDown}
							>
								<div class="dw-track">
									<span class="dw-rail" aria-hidden="true"></span>
									<div class="dw-ticks" aria-hidden="true">
										{#each WIRE_TICKS as tick (tick)}
											<span
												class="dw-tick"
												class:major={tick % 2 === 0}
												class:end={tick === 0 || tick === WIRE_MAX}
												class:good={solved && picked === tick}
												class:wrong={feedback === 'wrong' && wrongValue === tick}
												data-tick={tick}
												style={`left:${(tick / WIRE_MAX) * 100}%;`}
											>
												<i class="dw-tick-mark"></i>
												{#if tick % 2 === 0}
													<span class="dw-tick-label" class:end={tick === 0 || tick === WIRE_MAX}>
														{tick}
													</span>
												{/if}
											</span>
										{/each}
									</div>
									<button
										class="dw-bead"
										class:good={solved}
										class:spin={solved}
										class:wrong={feedback === 'wrong'}
										class:dragging
										class:springing
										style={`left:${(pos / WIRE_MAX) * 100}%`}
										type="button"
										disabled={busy}
										aria-label={String(pos)}
										data-bead-handle="true"
										data-dragging={dragging ? 'true' : 'false'}
										bind:this={beadEl}
										onpointerdown={beadDown}
									>
										<span class="dw-bead-handle" aria-hidden="true"></span>
										<span class="dw-bead-num">{pos}</span>
									</button>
									{#if solved}
										<span
											class="dw-burst"
											style={`left:${(pos / WIRE_MAX) * 100}%`}
											aria-hidden="true"
										>
											{#each SPARKS as spark, index (index)}
												<i
													class="dw-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							</div>
						</div>

						{#if solved}
							<div class="dw-groups">
								{#each [0, 1] as group (group)}
									<span class="dw-group" class:right={group === 1} data-group={group}>
										{#each range(current.shown) as i (i)}
											<span
												class="dw-fruit"
												data-group-fruit={group}
												style={`--d:${i * FRUIT_STAGGER}ms`}
											>
												<FruitArt {fruit} {i} />
											</span>
										{/each}
									</span>
								{/each}
							</div>
							<span class="dw-ribbon">
								{current.shown} + {current.shown} = {current.answer}
							</span>
						{/if}
					</div>

					<p
						class="feedback dw-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box dw-hint">
							{#if stage === 1}
								{m.doublenum_wire_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="dw-prompt">…</p>
			{/if}
		{:else}
			{#if !reduced}<Confetti />{/if}
			<div class="win" data-phase="done">
				<div class="dw-win-art" aria-hidden="true">
					<span class="dw-win-cue"><FruitArt fruit="apple" /></span>
					<span class="dw-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="dw-pips dw-win-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="dw-pip" class:full={done}></span>
					{/each}
				</div>
				<div class="dw-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_DOUBLE_NUMBER_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_DOUBLE_NUMBER_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.dw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.dw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.dw-help-line {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
	}

	.dw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.55rem auto;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.dw-win-pips {
		margin: 0.15rem auto 0.45rem;
	}

	.dw-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.dw-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.dw-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.dw-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.dw-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.dw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.dw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.dw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.dw-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Sunny garden stage ──────────────────────────────────────────────── */
	.dw-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		min-height: 27rem;
		padding: 1.05rem 0.75rem 1rem;
		border-radius: 1.25rem;
		border: 1.5px solid #cfe3c4;
		box-sizing: border-box;
		background:
			radial-gradient(circle at 88% 9%, rgba(255, 245, 200, 0.85), transparent 20%),
			linear-gradient(180deg, #9fd8ff 0%, #d9f1ff 34%, #e9f8dc 45%, #cdeaa9 46%, #b6e08c 100%);
		box-shadow: inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.14);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.dw-stage.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px rgba(111, 191, 115, 0.4),
			inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.12);
	}

	.dw-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 2px rgba(228, 87, 79, 0.3),
			inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.12);
	}

	.dw-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.95rem;
		z-index: 1;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd34d 62%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 221, 110, 0.32),
			0 0 1.3rem rgba(255, 200, 70, 0.75);
		animation: dw-sun-pulse 2.6s ease-in-out infinite alternate;
	}

	.dw-sun-rays {
		position: absolute;
		inset: -0.62rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 196, 64, 0.9) 0 5deg,
			transparent 5deg 24deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 60%, #000 63% 100%);
		mask: radial-gradient(circle, transparent 0 60%, #000 63% 100%);
		animation: dw-sun-spin 22s linear infinite;
	}

	.dw-cloud {
		position: absolute;
		z-index: 1;
		width: 3.3rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem -0.42rem 0 -0.1rem #ffffff,
			-0.85rem -0.28rem 0 -0.18rem #ffffff;
		animation: dw-cloud-drift 7s ease-in-out infinite alternate;
	}

	.dw-cloud.c1 {
		left: 7%;
		top: 1rem;
	}

	.dw-cloud.c2 {
		right: 24%;
		top: 1.65rem;
		width: 2.7rem;
		height: 0.9rem;
		opacity: 0.82;
		animation-delay: -3.2s;
	}

	.dw-hill {
		position: absolute;
		z-index: 0;
		border-radius: 50%;
		pointer-events: none;
	}

	.dw-hill.back {
		left: -14%;
		right: 24%;
		bottom: 18%;
		height: 46%;
		background: #a9d98b;
		opacity: 0.9;
	}

	.dw-hill.front {
		right: -18%;
		left: 32%;
		bottom: 10%;
		height: 42%;
		background: #93cd78;
		opacity: 0.92;
	}

	.dw-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 34%;
		z-index: 0;
		border-radius: 50% 50% 0 0 / 14% 14% 0 0;
		background: linear-gradient(#a5d874, #7dbb55);
		pointer-events: none;
	}

	.dw-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 45%;
		height: 1.55rem;
		z-index: 1;
		opacity: 0.95;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			#fbf0dd 0 0.34rem,
			rgba(214, 178, 132, 0.55) 0.34rem 0.4rem,
			transparent 0.4rem 1.15rem
		);
	}

	.dw-fence::before,
	.dw-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.2rem;
		border-radius: 999px;
		background: #f8e9d2;
		box-shadow: 0 1px 0 rgba(150, 100, 50, 0.25);
	}

	.dw-fence::before {
		top: 0.28rem;
	}

	.dw-fence::after {
		top: 0.86rem;
	}

	.dw-flower {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 26%, #fffdf7 28% 58%, #f4a3a3 60% 100%);
		box-shadow: 0 0 0 1px rgba(180, 110, 120, 0.25);
		transform-origin: 50% 100%;
		animation: dw-flower-sway 2.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.dw-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 92%;
		width: 2px;
		height: 0.62rem;
		border-radius: 2px;
		background: #4c8a4e;
		transform: translateX(-50%);
		z-index: -1;
	}

	.dw-flower.f1 {
		left: 4%;
		bottom: 3.4rem;
	}

	.dw-flower.f2 {
		left: 13%;
		bottom: 4.1rem;
		animation-delay: -0.8s;
	}

	.dw-flower.f3 {
		right: 5%;
		bottom: 3.6rem;
		animation-delay: -1.4s;
	}

	.dw-flower.f4 {
		right: 15%;
		bottom: 4.6rem;
		animation-delay: -0.4s;
	}

	.dw-flower.f5 {
		left: 30%;
		bottom: 2.3rem;
		animation-delay: -1.9s;
	}

	.dw-flower.f6 {
		right: 31%;
		bottom: 2.2rem;
		animation-delay: -1.1s;
	}

	.dw-butterfly {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 0.85rem;
		animation: dw-butterfly-flit 5.5s ease-in-out infinite;
		pointer-events: none;
	}

	.dw-butterfly.b1 {
		left: 9%;
		top: 4.9rem;
	}

	.dw-butterfly.b2 {
		right: 11%;
		top: 5.6rem;
		animation-delay: -2.4s;
	}

	.dw-butterfly::before,
	.dw-butterfly::after {
		content: '';
		position: absolute;
		top: 0.05rem;
		width: 0.56rem;
		height: 0.66rem;
		border-radius: 62% 62% 48% 48%;
		border: 1.5px solid #c98213;
		background: linear-gradient(135deg, #ffe08a, #f5a623);
	}

	.dw-butterfly::before {
		left: -0.04rem;
		transform-origin: 100% 50%;
		animation: dw-wing-flap-l 0.42s ease-in-out infinite alternate;
	}

	.dw-butterfly::after {
		right: -0.04rem;
		border-color: #d45a7a;
		background: linear-gradient(225deg, #ffb3c2, #f2789a);
		transform-origin: 0 50%;
		animation: dw-wing-flap-r 0.42s ease-in-out infinite alternate;
	}

	/* ── Prompt card ─────────────────────────────────────────────────────── */
	.dw-card {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.42rem;
		max-width: calc(100% - 0.5rem);
		margin-top: 2.35rem;
		padding: 0.62rem 1.05rem 0.72rem;
		border-radius: 1.1rem;
		border: 2.5px solid #f0c98a;
		background: #fffdf7;
		box-shadow:
			0 0.35rem 0 #d9a45c,
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.16);
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.dw-card-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.dw-card-num {
		display: grid;
		place-items: center;
		min-width: 2.5rem;
		height: 2.4rem;
		padding: 0 0.55rem;
		border-radius: 999px;
		border: 2.5px solid #fff7e6;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0 #c98213;
	}

	.dw-card-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.2rem;
		max-width: 13rem;
	}

	.dw-card-fruit {
		display: block;
		width: 1.75rem;
		height: 1.75rem;
	}

	.dw-card-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── Play row: bunny + wire ──────────────────────────────────────────── */
	.dw-play {
		position: relative;
		z-index: 4;
		width: 100%;
		margin-top: 0.45rem;
		padding-top: 3.35rem;
		box-sizing: border-box;
	}

	.dw-bunny {
		position: absolute;
		right: 0.45rem;
		top: 0.05rem;
		z-index: 5;
		width: 3.2rem;
		height: 3.2rem;
	}

	.dw-bunny.hop {
		animation: dw-bunny-hop 680ms ease;
	}

	.dw-bunny-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.25));
	}

	.dw-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-wire {
		--dw-pad: 26px;
		--dw-rail-top: 44%;
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		width: 100%;
		height: 6.2rem;
		padding: 0 var(--dw-pad);
		box-sizing: border-box;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-track {
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
		height: 100%;
	}

	.dw-rail {
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: var(--dw-rail-top);
		height: 0.66rem;
		transform: translateY(-50%);
		border-radius: 999px;
		border: 2px solid #8f5a1e;
		background: linear-gradient(#f0c27b, #d29a52 55%, #b07a3a);
		box-shadow:
			0 0.18rem 0.3rem rgba(80, 50, 20, 0.25),
			inset 0 0.12rem 0 rgba(255, 240, 200, 0.55);
		pointer-events: none;
	}

	.dw-ticks {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.dw-tick {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
	}

	.dw-tick-mark {
		position: absolute;
		left: -1px;
		top: var(--dw-rail-top);
		width: 2px;
		height: 0.72rem;
		transform: translateY(-50%);
		border-radius: 2px;
		background: #7a4a12;
		opacity: 0.6;
	}

	.dw-tick.major .dw-tick-mark {
		left: -1.5px;
		width: 3px;
		height: 1rem;
		background: #6b3f0e;
		opacity: 0.9;
	}

	.dw-tick.end .dw-tick-mark {
		height: 1.28rem;
		background: #4f2e08;
		opacity: 1;
	}

	.dw-tick-label {
		position: absolute;
		left: 0;
		top: calc(var(--dw-rail-top) + 1.72rem);
		transform: translateX(-50%);
		color: #5a3a22;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1;
		white-space: nowrap;
	}

	.dw-tick-label.end {
		color: #4a2c2a;
		font-size: 0.84rem;
		font-weight: 900;
	}

	.dw-tick.wrong .dw-tick-mark {
		background: #e4574f;
		opacity: 1;
	}

	.dw-tick.wrong .dw-tick-label {
		color: #c0392b;
	}

	.dw-tick.good .dw-tick-mark {
		background: #3d7a3f;
		opacity: 1;
	}

	.dw-tick.good .dw-tick-label {
		color: #2d6b32;
	}

	/* ── The honey bead ──────────────────────────────────────────────────── */
	.dw-bead {
		position: absolute;
		top: var(--dw-rail-top);
		z-index: 6;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #c98213;
		background: radial-gradient(
			circle at 34% 28%,
			#ffe9a8 0 18%,
			#ffc94d 32%,
			#f5a623 70%,
			#d98a1f 100%
		);
		color: #6b3c08;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0.28rem 0 #b37412,
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.3);
		transform: translate(-50%, -50%);
		transition:
			left 200ms cubic-bezier(0.34, 1.3, 0.5, 1),
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-bead-handle {
		position: absolute;
		inset: -0.32rem;
		border-radius: 50%;
		border: 2.5px dashed rgba(255, 246, 214, 0.9);
		pointer-events: none;
		box-sizing: border-box;
	}

	.dw-bead-num {
		position: relative;
		z-index: 1;
		pointer-events: none;
		text-shadow: 0 1px 0 rgba(255, 250, 225, 0.7);
	}

	.dw-bead.dragging {
		cursor: grabbing;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.dw-bead:disabled {
		cursor: default;
	}

	.dw-bead.good {
		border-color: #33672f;
		background: radial-gradient(
			circle at 34% 28%,
			#d9f5cf 0 18%,
			#7ccf6e 36%,
			#4f9f4a 74%,
			#3d7a3f 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #33672f,
			0 0 0 0.32rem rgba(111, 191, 115, 0.35),
			0 0 1.1rem rgba(111, 191, 115, 0.75);
		animation: dw-bead-glow-pulse 560ms ease-in-out infinite alternate;
	}

	.dw-bead.spin {
		animation:
			dw-bead-spin 580ms cubic-bezier(0.3, 1.35, 0.5, 1),
			dw-bead-glow-pulse 560ms ease-in-out 620ms infinite alternate;
	}

	.dw-bead.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 34% 28%,
			#ffd9d4 0 18%,
			#f28a7a 36%,
			#e4574f 72%,
			#b93a34 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #b93a34,
			0 0 0 0.28rem rgba(228, 87, 79, 0.28);
		animation: dw-wobble 680ms ease;
	}

	.dw-bead.springing {
		transition:
			left 420ms cubic-bezier(0.34, 1.5, 0.64, 1),
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
		animation: dw-bead-spring 420ms ease;
	}

	.dw-burst {
		position: absolute;
		top: var(--dw-rail-top);
		z-index: 7;
		width: 0;
		height: 0;
		pointer-events: none;
	}

	.dw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: dw-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.dw-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.dw-spark:nth-child(3n) {
		background: #7fc4f0;
		box-shadow: 0 0 0 2px #dff1fd;
	}

	/* ── Equal fruit groups + ribbon ─────────────────────────────────────── */
	.dw-groups {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.65rem;
		width: 100%;
		margin-top: 0.45rem;
	}

	.dw-group {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.18rem;
		min-width: 4rem;
		max-width: 13rem;
		min-height: 3.15rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1.1rem;
		border: 2.5px solid #6aa84f;
		background: linear-gradient(#eef8d8, #cfe9a4);
		box-shadow:
			0 0.24rem 0 #4c8a4e,
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.55);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.dw-group::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -2.5px;
		width: 1.5rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 0 0 999px 999px;
		background: #6aa84f;
		opacity: 0.65;
	}

	.dw-stage.good .dw-group {
		border-color: #3d7a3f;
		box-shadow:
			0 0.24rem 0 #2f6332,
			0 0 0.75rem rgba(111, 191, 115, 0.55),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.55);
	}

	.dw-stage.good .dw-group::before {
		background: #3d7a3f;
	}

	.dw-fruit {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
		animation: dw-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		animation-delay: var(--d, 0ms);
	}

	.dw-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-ribbon {
		position: relative;
		z-index: 4;
		margin-top: 0.55rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.35rem 0.7rem rgba(160, 100, 20, 0.22);
		animation: dw-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	/* ── Keyframes ───────────────────────────────────────────────────────── */
	@keyframes dw-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(1.1rem);
		}
	}

	@keyframes dw-sun-pulse {
		from {
			transform: scale(0.96);
			box-shadow:
				0 0 0 0.36rem rgba(255, 221, 110, 0.28),
				0 0 1.1rem rgba(255, 200, 70, 0.65);
		}
		to {
			transform: scale(1.05);
			box-shadow:
				0 0 0 0.55rem rgba(255, 221, 110, 0.4),
				0 0 1.55rem rgba(255, 200, 70, 0.85);
		}
	}

	@keyframes dw-sun-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes dw-flower-sway {
		from {
			transform: rotate(-7deg);
		}
		to {
			transform: rotate(7deg);
		}
	}

	@keyframes dw-butterfly-flit {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(0.55rem, -0.5rem) rotate(5deg);
		}
		50% {
			transform: translate(1.1rem, 0.1rem) rotate(-3deg);
		}
		75% {
			transform: translate(0.45rem, 0.45rem) rotate(6deg);
		}
	}

	@keyframes dw-wing-flap-l {
		from {
			transform: scaleX(1) rotate(0deg);
		}
		to {
			transform: scaleX(0.55) rotate(-12deg);
		}
	}

	@keyframes dw-wing-flap-r {
		from {
			transform: scaleX(1) rotate(0deg);
		}
		to {
			transform: scaleX(0.55) rotate(12deg);
		}
	}

	@keyframes dw-bead-glow-pulse {
		from {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.26rem rgba(111, 191, 115, 0.3),
				0 0 0.8rem rgba(111, 191, 115, 0.6);
		}
		to {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.4rem rgba(111, 191, 115, 0.45),
				0 0 1.4rem rgba(111, 191, 115, 0.92);
		}
	}

	@keyframes dw-bead-spin {
		0% {
			transform: translate(-50%, -50%) rotate(0deg) scale(1.16);
		}
		60% {
			transform: translate(-50%, -50%) rotate(210deg) scale(1.08);
		}
		100% {
			transform: translate(-50%, -50%) rotate(360deg) scale(1);
		}
	}

	@keyframes dw-bead-spring {
		0% {
			transform: translate(-50%, -50%) scale(1.08, 0.9);
		}
		45% {
			transform: translate(-50%, -50%) scale(0.94, 1.07);
		}
		75% {
			transform: translate(-50%, -50%) scale(1.03, 0.97);
		}
		100% {
			transform: translate(-50%, -50%) scale(1, 1);
		}
	}

	@keyframes dw-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.75rem) scale(1.07) rotate(-5deg);
		}
		60% {
			transform: translateY(-0.2rem) scale(0.97) rotate(3deg);
		}
	}

	@keyframes dw-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(-50%, -50%) rotate(-12deg);
		}
		40% {
			transform: translate(-50%, -50%) rotate(10deg);
		}
		60% {
			transform: translate(-50%, -50%) rotate(-7deg);
		}
		80% {
			transform: translate(-50%, -50%) rotate(4deg);
		}
	}

	@keyframes dw-pop {
		0% {
			opacity: 0;
			transform: scale(0.35);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes dw-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
		}
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.dw-prompt {
			font-size: 1.6rem;
		}
		.dw-help-line {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}
		.dw-stage {
			min-height: 26rem;
			padding: 0.9rem 0.4rem 0.85rem;
		}
		.dw-sun {
			right: 0.75rem;
			top: 0.6rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.dw-sun-rays {
			inset: -0.45rem;
		}
		.dw-cloud {
			width: 2.2rem;
			height: 0.78rem;
		}
		.dw-cloud.c1 {
			left: 7%;
			top: 0.6rem;
		}
		.dw-cloud.c2 {
			right: 27%;
			top: 1.15rem;
			width: 1.85rem;
			height: 0.64rem;
		}
		.dw-fence {
			height: 1rem;
			bottom: 49%;
		}
		.dw-fence::before {
			top: 0.16rem;
		}
		.dw-fence::after {
			top: 0.54rem;
		}
		.dw-fence::before,
		.dw-fence::after {
			height: 0.15rem;
		}
		.dw-flower {
			width: 0.62rem;
			height: 0.62rem;
		}
		.dw-flower::after {
			height: 0.42rem;
		}
		.dw-flower.f1 {
			left: 3%;
			bottom: 3rem;
		}
		.dw-flower.f2 {
			left: 12%;
			bottom: 3.7rem;
		}
		.dw-flower.f3 {
			right: 3%;
			bottom: 3.2rem;
		}
		.dw-flower.f4 {
			right: 12%;
			bottom: 4rem;
		}
		.dw-flower.f5 {
			left: 24%;
			bottom: 1.9rem;
		}
		.dw-flower.f6 {
			right: 25%;
			bottom: 1.8rem;
		}
		.dw-butterfly {
			width: 0.9rem;
			height: 0.72rem;
		}
		.dw-butterfly.b1 {
			left: 5%;
			top: 4.7rem;
		}
		.dw-butterfly.b2 {
			right: 6%;
			top: 5.2rem;
		}
		.dw-butterfly::before,
		.dw-butterfly::after {
			width: 0.48rem;
			height: 0.56rem;
		}
		.dw-card {
			margin-top: 2.15rem;
			padding: 0.5rem 0.75rem 0.6rem;
			gap: 0.32rem;
		}
		.dw-card-num {
			min-width: 2.1rem;
			height: 2.05rem;
			font-size: 1.15rem;
		}
		.dw-card-fruits {
			max-width: 10.5rem;
			gap: 0.13rem;
		}
		.dw-card-fruit {
			width: 1.45rem;
			height: 1.45rem;
		}
		.dw-play {
			margin-top: 0.35rem;
			padding-top: 3.05rem;
		}
		.dw-bunny {
			right: 0.1rem;
			top: 0.05rem;
			width: 2.85rem;
			height: 2.85rem;
		}
		.dw-wire {
			--dw-pad: 21px;
			height: 5.9rem;
		}
		.dw-rail {
			height: 0.56rem;
		}
		.dw-bead {
			width: 2.9rem;
			height: 2.9rem;
			font-size: 0.95rem;
		}
		.dw-bead-handle {
			inset: -0.3rem;
		}
		.dw-tick-mark {
			height: 0.56rem;
		}
		.dw-tick.major .dw-tick-mark {
			height: 0.82rem;
		}
		.dw-tick.end .dw-tick-mark {
			height: 1.02rem;
		}
		.dw-tick-label {
			top: calc(var(--dw-rail-top) + 1.56rem);
			font-size: 0.66rem;
		}
		.dw-tick-label.end {
			font-size: 0.72rem;
		}
		.dw-groups {
			gap: 0.5rem;
			margin-top: 0.4rem;
		}
		.dw-group {
			max-width: 8.7rem;
			gap: 0.12rem;
			min-height: 2.7rem;
			padding: 0.42rem 0.36rem 0.38rem;
		}
		.dw-fruit {
			width: 1.25rem;
			height: 1.25rem;
		}
		.dw-ribbon {
			margin-top: 0.42rem;
			padding: 0.22rem 0.8rem;
			font-size: 0.95rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dw-stage,
		.dw-help-line,
		.dw-pip,
		.dw-card,
		.dw-bead,
		.dw-bead-handle,
		.dw-group {
			transition: none;
		}
		.dw-sun,
		.dw-sun-rays,
		.dw-cloud,
		.dw-flower,
		.dw-butterfly,
		.dw-butterfly::before,
		.dw-butterfly::after,
		.dw-bead.good,
		.dw-bead.spin,
		.dw-bead.wrong,
		.dw-bead.springing,
		.dw-bunny.hop,
		.dw-fruit,
		.dw-ribbon,
		.dw-spark {
			animation: none;
		}
		.dw-burst {
			display: none;
		}
		.dw-bead.springing {
			transition: none;
		}
		.dw-bead.dragging,
		.dw-bead.good,
		.dw-bead.wrong {
			animation: none;
		}
	}
</style>
