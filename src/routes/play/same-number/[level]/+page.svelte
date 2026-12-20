<script lang="ts">
	/**
	 * Same number? — Bunny's garden tea party.
	 * A sunny garden tea table turns comparing two piles into a tea party:
	 * two tiered cake-stand plates hold piles of the same realistic fruit while
	 * the shared bunny host watches over the teapot, cups and treat stand. Two
	 * honey tea tokens labelled Same / Different sit on a tray with a central
	 * honey slot between the plates. The child drags a token onto the slot (or
	 * simply taps it): the token becomes the held answer while the round waits
	 * 1040 ms and the current honey pip stays empty, then the pip fills and the
	 * round advances. Right answers draw staggered honey links between matching
	 * fruit (minimum of the two piles), mark leftover fruit glow coral/honey on
	 * different, puff little hearts from the teapot, burst six sparks and make
	 * the bunny hop. Wrong answers wobble coral, keep the board intact and lock
	 * for 900 ms with no fail state (misses counted for hints).
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SAME_NUMBER_LEVEL,
		SAME_NUMBER_ROUNDS,
		getSameNumberLevel,
		pickRounds,
		type SameNumberId,
		type SameNumberRound
	} from '#lib/same-number.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 8;
	const DROP_PAD = 10;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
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
	const FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];

	type LinkPath = { x1: number; y1: number; x2: number; y2: number };

	let rounds = $state<SameNumberRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SameNumberId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	// Measured one-to-one link coordinates (relative to the plates wrapper).
	let linkPaths = $state<LinkPath[]>([]);
	let linkW = $state(0);
	let linkH = $state(0);

	// Tea-token drag state.
	let drag = $state({
		answer: null as SameNumberId | null,
		pointerId: -1,
		startX: 0,
		startY: 0,
		x: 0,
		y: 0,
		active: false,
		over: false
	});
	let suppressClick = false;
	let stageEl: HTMLDivElement | null = $state(null);
	let slotEl: HTMLSpanElement | null = $state(null);

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let clickTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSameNumberLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const fruit = $derived(
		LEVEL_FRUITS[(levelNumber - 1 + roundIndex) % LEVEL_FRUITS.length] ?? 'apple'
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(
		feedback === 'correct' && picked !== null && current !== null && picked === current.answer
	);
	const busy = $derived(feedback !== null || won || rounds === null || current === null);
	const linkCount = $derived(current ? Math.min(current.left, current.right) : 0);
	const phase = $derived(feedback === 'correct' ? ('done' as const) : ('answer' as const));
	const lookCue = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/same-number', { locale }));
	const nextHref = $derived(localizeHref(`/play/same-number/${levelNumber + 1}`, { locale }));

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}
	function labelFor(value: SameNumberId): string {
		return value === 'same' ? m.samenum_same() : m.samenum_different();
	}
	function isLinked(i: number): boolean {
		return correct && i < linkCount;
	}
	function isLeftover(side: 'left' | 'right', i: number): boolean {
		if (!correct || current === null || i < linkCount) return false;
		return side === 'left' ? current.left > current.right : current.right > current.left;
	}

	function clearClickTimer(): void {
		if (clickTimer) {
			clearTimeout(clickTimer);
			clickTimer = null;
		}
	}
	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearHoldTimer();
		clearWrongTimer();
		clearClickTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function removePointerListeners(): void {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', onWinPointerMove);
		window.removeEventListener('pointerup', onWinPointerUp);
		window.removeEventListener('pointercancel', onWinPointerCancel);
	}
	function clearDrag(): void {
		removePointerListeners();
		drag.answer = null;
		drag.pointerId = -1;
		drag.active = false;
		drag.over = false;
	}
	function resetRoundState(): void {
		clearRoundTimers();
		clearDrag();
		feedback = null;
		picked = null;
		linkPaths = [];
		linkW = 0;
		linkH = 0;
		suppressClick = false;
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
		resetRoundState();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}
	function startLevel(): void {
		if (!config) return;
		clearTimers();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: SAME_NUMBER_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SAME_NUMBER_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetRoundState();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['same-number'].cleared, levelNumber);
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
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: SameNumberId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (drag.active) return;
		poke();
		const snapshot = rounds;
		const roundAtResolve = roundIndex;
		if (value === current.answer) {
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtResolve + 1 >= snapshot.length;
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAtResolve ? true : done));
				resetRoundState();
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'same-number', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtResolve + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			picked = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
				clearDrag();
			}, WRONG_MS);
		}
	}

	// ── Tea-token drag (or tap) onto the central honey tray slot ─────────────
	function slotHit(x: number, y: number): boolean {
		if (!slotEl) return false;
		const r = slotEl.getBoundingClientRect();
		return (
			x >= r.left - DROP_PAD &&
			x <= r.right + DROP_PAD &&
			y >= r.top - DROP_PAD &&
			y <= r.bottom + DROP_PAD
		);
	}
	function onWinPointerMove(event: PointerEvent): void {
		if (drag.answer === null || drag.pointerId !== event.pointerId) return;
		if (!alive || won || rounds === null || current === null || feedback !== null) {
			clearDrag();
			return;
		}
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag.active = true;
		}
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.over = slotHit(event.clientX, event.clientY);
	}
	function onWinPointerUp(event: PointerEvent): void {
		if (drag.answer === null || drag.pointerId !== event.pointerId) return;
		const opt = drag.answer;
		const wasActive = drag.active;
		const over = wasActive && slotHit(event.clientX, event.clientY);
		clearDrag();
		if (wasActive) {
			suppressClick = true;
			clearClickTimer();
			clickTimer = setTimeout(() => {
				clickTimer = null;
				suppressClick = false;
			}, 0);
			if (over) answer(opt);
		}
	}
	function onWinPointerCancel(event: PointerEvent): void {
		if (drag.answer === null || drag.pointerId !== event.pointerId) return;
		clearDrag();
	}
	function tokenDown(event: PointerEvent, opt: SameNumberId): void {
		if (!alive || busy || (event.pointerType === 'mouse' && event.button !== 0)) return;
		removePointerListeners();
		clearClickTimer();
		suppressClick = false;
		drag.answer = opt;
		drag.pointerId = event.pointerId;
		drag.startX = event.clientX;
		drag.startY = event.clientY;
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.active = false;
		drag.over = false;
		window.addEventListener('pointermove', onWinPointerMove, { passive: true });
		window.addEventListener('pointerup', onWinPointerUp);
		window.addEventListener('pointercancel', onWinPointerCancel);
	}
	function tokenClick(event: MouseEvent, opt: SameNumberId): void {
		if (suppressClick) {
			suppressClick = false;
			clearClickTimer();
			event.preventDefault();
			return;
		}
		answer(opt);
	}

	// Measure one-to-one link lines once the correct fruit are in the DOM.
	$effect(() => {
		const isCorrect = feedback === 'correct';
		const boardIndex = roundIndex;
		void picked;
		void boardIndex;
		if (!isCorrect) {
			linkPaths = [];
			return;
		}
		const wrap = stageEl?.querySelector('.tp-plates') ?? null;
		if (!wrap) {
			linkPaths = [];
			return;
		}
		const groupA = [...wrap.querySelectorAll<HTMLElement>('[data-plate="left"] [data-fruit]')];
		const groupB = [...wrap.querySelectorAll<HTMLElement>('[data-plate="right"] [data-fruit]')];
		if (groupA.length === 0 || groupB.length === 0) {
			linkPaths = [];
			return;
		}
		const wb = wrap.getBoundingClientRect();
		const n = Math.min(groupA.length, groupB.length);
		const next: LinkPath[] = [];
		for (let i = 0; i < n; i++) {
			const a = groupA[i].getBoundingClientRect();
			const c = groupB[i].getBoundingClientRect();
			next.push({
				x1: Math.round((a.left + a.width / 2 - wb.left) * 10) / 10,
				y1: Math.round((a.top + a.height / 2 - wb.top) * 10) / 10,
				x2: Math.round((c.left + c.width / 2 - wb.left) * 10) / 10,
				y2: Math.round((c.top + c.height / 2 - wb.top) * 10) / 10
			});
		}
		linkW = Math.round(wb.width * 10) / 10;
		linkH = Math.round(wb.height * 10) / 10;
		linkPaths = next;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		clearDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.samenum_name()}</title>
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
			{#if current && rounds}
				<div class="sn-wrap">
					<p class="sn-prompt">{m.samenum_prompt()}</p>
					<p class="sn-helper" class:good={correct}>{m.samenum_tea_hint()}</p>
					<div class="sn-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sn-pip" class:full={done}></span>
						{/each}
					</div>

					<div
						class="sn-stage tp-stage"
						bind:this={stageEl}
						data-phase={phase}
						data-board={roundIndex + 1}
						data-left={current.left}
						data-right={current.right}
						data-answer={current.answer}
						data-feedback={feedback ?? ''}
						data-misses={misses}
						data-links={correct ? linkCount : 0}
						data-dragging={drag.active ? 'true' : 'false'}
						data-drag-over={drag.over ? 'true' : 'false'}
					>
						<span class="tp-sky" aria-hidden="true"></span>
						<span class="tp-sun" aria-hidden="true"></span>
						<span class="tp-cloud c1" aria-hidden="true"></span>
						<span class="tp-cloud c2" aria-hidden="true"></span>
						<span class="tp-hill back" aria-hidden="true"></span>
						<span class="tp-hill front" aria-hidden="true"></span>
						<span class="tp-grass" aria-hidden="true"></span>
						<span class="tp-cloth" aria-hidden="true"></span>
						<span class="tp-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="tp-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="tp-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span
							class="tp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							aria-hidden="true"
						>
							<BunnyFace emotion="happy" i={1} />
							<i class="tp-bow"></i>
						</span>
						<span class="tp-teapot" class:puff={correct} aria-hidden="true">
							<i class="tp-pot-handle"></i>
							<i class="tp-pot-spout"></i>
							<i class="tp-pot-lid"></i>
							<span class="tp-steam"><i></i><i></i><i></i></span>
							<span class="tp-hearts"><i>♥</i><i>♥</i><i>♥</i></span>
						</span>
						<span class="tp-cup c1" aria-hidden="true"><i></i></span>
						<span class="tp-cup c2" aria-hidden="true"><i></i></span>
						<span class="tp-treats" aria-hidden="true">
							<i class="tp-tier t1"></i>
							<i class="tp-tier t2"></i>
							<i class="tp-tier t3"></i>
							<i class="tp-standstem"></i>
							<i class="tp-standbase"></i>
						</span>
						{#key roundIndex}
							<div class="sn-plates tp-plates">
								<div
									class="sn-plate tp-stand left"
									class:good={correct}
									class:look={lookCue}
									data-plate="left"
								>
									{#each range(current.left) as i (i)}
										<span
											class="sn-fruit tp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('left', i)}
											data-fruit={i}
											data-leftover={isLeftover('left', i) ? '' : undefined}
										>
											<FruitArt {fruit} {i} />
										</span>
									{/each}
								</div>
								<span
									class="tp-slot"
									class:hot={drag.over}
									class:good={correct}
									class:bad={feedback === 'wrong' && picked !== null}
									bind:this={slotEl}
									data-token-slot
									data-hot={drag.over ? 'true' : 'false'}
									data-filled={correct ? 'true' : 'false'}
									aria-hidden="true"
								>
									{#if correct && picked}
										<span class="tp-slot-glyph">{labelFor(picked)}</span>
									{:else}
										<span class="tp-slot-drop"></span>
									{/if}
								</span>
								<div
									class="sn-plate tp-stand right"
									class:good={correct}
									class:look={lookCue}
									data-plate="right"
								>
									{#each range(current.right) as i (i)}
										<span
											class="sn-fruit tp-fruit"
											class:linked={isLinked(i)}
											class:leftover={isLeftover('right', i)}
											data-fruit={i}
											data-leftover={isLeftover('right', i) ? '' : undefined}
										>
											<FruitArt {fruit} {i} />
										</span>
									{/each}
								</div>
								{#if correct && linkPaths.length > 0}
									<svg
										class="sn-links tp-links"
										data-links-svg
										viewBox={`0 0 ${linkW} ${linkH}`}
										width={linkW}
										height={linkH}
										aria-hidden="true"
									>
										{#each linkPaths as link, i (i)}
											<line
												class="sn-link tp-link"
												data-link
												x1={link.x1}
												y1={link.y1}
												x2={link.x2}
												y2={link.y2}
												pathLength="1"
												style={`--i:${i}`}
											/>
										{/each}
									</svg>
								{/if}
							</div>
						{/key}
						<div class="tp-token-tray" role="group" aria-label={m.samenum_prompt()}>
							{#each current.options as opt (opt)}
								<button
									class="sn-opt tp-token {opt}"
									class:dragging={drag.active && drag.answer === opt}
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									class:hint={hintOption === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onpointerdown={(event) => tokenDown(event, opt)}
									onclick={(event) => tokenClick(event, opt)}
								>
									{labelFor(opt)}
								</button>
							{/each}
						</div>
						{#if correct}
							<span class="sn-burst tp-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="sn-spark tp-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
					</div>

					<p
						class="feedback sn-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>

					{#if hintsVisible}
						<div class="hint-box sn-hint">
							{#if stage === 1}
								{m.samenum_tea_help()}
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
					<span class="sn-win-cue"><FruitArt fruit="apple" /></span>
					<span class="sn-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sn-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SAME_NUMBER_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SAME_NUMBER_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if drag.active && drag.answer !== null}
	<div
		class="tp-ghost"
		data-drag-ghost
		data-answer={drag.answer}
		style={`left:${drag.x}px;top:${drag.y}px;`}
		aria-hidden="true"
	>
		<span>{labelFor(drag.answer)}</span>
	</div>
{/if}

<style>
	.sn-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sn-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1.2;
		color: #6b4218;
	}

	.sn-helper {
		box-sizing: border-box;
		display: block;
		max-width: 38rem;
		margin: 0.3rem auto 0.1rem;
		padding: 0.36rem 0.85rem;
		text-align: center;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-weight: 700;
		font-size: 0.86rem;
		line-height: 1.35;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.sn-helper.good {
		background: #eef9ea;
		border-color: #bfe0b8;
		color: #2d6b32;
	}

	.sn-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.55rem;
		min-height: 1.2rem;
	}

	.sn-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ecd9bd;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.sn-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.sn-feedback {
		min-height: 1.9rem;
		margin: 0.5rem 0 0.1rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.sn-feedback.good {
		color: #3f8f42;
	}

	.sn-feedback.retry {
		color: #d9534f;
	}

	.sn-hint {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.sn-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fff9e8;
		border: 2px dashed #d9b478;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sn-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		min-width: 0;
		overflow: hidden;
	}

	.sn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sn-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.15rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	.sn-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sn-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Stage base ───────────────────────────────────────────────────────── */
	.sn-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		user-select: none;
	}

	.sn-stage button {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sn-stage button:disabled {
		cursor: default;
	}

	/* ── Shared sparks & keyframes ────────────────────────────────────────── */
	.sn-burst {
		position: absolute;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.sn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: sn-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes sn-spark-burst {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(var(--rot, 0deg));
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1.05) rotate(var(--rot, 0deg));
		}
	}

	@keyframes sn-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes sn-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	@keyframes sn-wobble {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		20% {
			transform: rotate(-4deg) translateX(-0.28rem);
		}
		45% {
			transform: rotate(4deg) translateX(0.26rem);
		}
		70% {
			transform: rotate(-2deg) translateX(-0.16rem);
		}
		88% {
			transform: rotate(1deg) translateX(0.1rem);
		}
	}

	@keyframes sn-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-6deg);
		}
		65% {
			transform: translateY(-0.35rem) rotate(5deg);
		}
	}

	@keyframes sn-bunny-oops {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-8deg);
		}
		60% {
			transform: rotate(7deg);
		}
		85% {
			transform: rotate(-3deg);
		}
	}

	@keyframes sn-leftover-bounce {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes sn-link-draw {
		from {
			stroke-dashoffset: 1;
			opacity: 0.35;
		}
		to {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}

	@keyframes flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg) scaleY(1);
		}
		50% {
			transform: translateY(-0.45rem) rotate(8deg) scaleY(0.72);
		}
	}

	/* ── Shared twin-plate building blocks ────────────────────────────────── */
	.sn-plates {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.6rem;
		padding: 0 0.35rem;
	}

	.sn-plate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.sn-fruit {
		position: relative;
		display: block;
		flex: none;
		border-radius: 50%;
		transition:
			transform 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.sn-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sn-fruit.linked {
		background: radial-gradient(circle, rgba(255, 226, 140, 0.75) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2px rgba(245, 166, 35, 0.9),
			0 0 0.55rem rgba(255, 214, 110, 0.9);
	}

	.sn-fruit.linked::after {
		position: absolute;
		right: -0.18rem;
		top: -0.18rem;
		width: 1.02rem;
		height: 1.02rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 1.5px #fff;
		z-index: 2;
	}

	.tp-fruit.linked::after {
		content: '♥';
		background: #e4574f;
		color: #ffffff;
		font-size: 0.56rem;
	}

	.sn-fruit.leftover {
		z-index: 2;
		background: radial-gradient(circle, rgba(255, 196, 150, 0.9) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2.5px #f08a3c,
			0 0 0.7rem rgba(245, 166, 35, 0.95);
		animation: sn-leftover-bounce 560ms ease-in-out infinite alternate;
	}

	.sn-links {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		z-index: 6;
	}

	.sn-link {
		stroke: #f5a623;
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 0;
		filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.75));
		animation: sn-link-draw 300ms ease-out both;
		animation-delay: calc(var(--i, 0) * 55ms);
	}

	/* ── B — Bunny's garden tea party ─────────────────────────────────────── */
	.tp-stage {
		background: linear-gradient(180deg, #b6e1f8 0%, #e2f5ff 36%, #fff8e8 52%, #f8ead0 100%);
		padding: 0.55rem 0.45rem 0.75rem;
		min-height: 24rem;
	}

	.tp-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 90% 8%, rgba(255, 250, 214, 0.8) 0, transparent 30%),
			linear-gradient(180deg, #aedcf6 0%, #dff4ff 36%, #fff8e8 52%, #f8ead0 100%);
		z-index: 0;
	}

	.tp-sun {
		position: absolute;
		top: 0.5rem;
		right: 0.65rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.38rem rgba(255, 224, 130, 0.32),
			0 0 1.3rem rgba(255, 208, 90, 0.6);
		z-index: 1;
		animation: sn-sun-pulse 2.8s ease-in-out infinite;
	}

	.tp-sun::before {
		content: '';
		position: absolute;
		inset: -0.8rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 110, 0.7) 0deg 10deg,
			transparent 10deg 45deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 44%, #000 48% 68%, transparent 72%);
		mask: radial-gradient(circle, transparent 0 44%, #000 48% 68%, transparent 72%);
		z-index: -1;
		pointer-events: none;
	}

	.tp-cloud {
		position: absolute;
		width: 5.2rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #fffaf0;
		box-shadow: 0 0.25rem 0.5rem rgba(140, 130, 100, 0.18);
		z-index: 1;
		animation: sn-cloud-drift 9s ease-in-out infinite alternate;
	}

	.tp-cloud::before,
	.tp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fffaf0;
	}

	.tp-cloud::before {
		left: 0.8rem;
		top: -0.6rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.tp-cloud::after {
		left: 2.4rem;
		top: -0.9rem;
		width: 2.5rem;
		height: 2.5rem;
	}

	.tp-cloud.c1 {
		left: 29%;
		top: 0.5rem;
	}

	.tp-cloud.c2 {
		left: 52%;
		top: 1.55rem;
		width: 3.8rem;
		height: 1.25rem;
		animation-duration: 11s;
		animation-delay: 0.8s;
	}

	.tp-cloud.c2::before {
		left: 0.5rem;
		top: -0.42rem;
		width: 1.5rem;
		height: 1.5rem;
	}

	.tp-cloud.c2::after {
		left: 1.6rem;
		top: -0.62rem;
		width: 1.75rem;
		height: 1.75rem;
	}

	.tp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.tp-hill.back {
		left: -8%;
		top: 21%;
		width: 60%;
		height: 24%;
		background: #bfe3a8;
	}

	.tp-hill.front {
		right: -10%;
		top: 24%;
		width: 62%;
		height: 23%;
		background: #a7d88f;
	}

	.tp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 32%;
		bottom: 0;
		background: linear-gradient(180deg, #b6e295 0%, #97d27b 45%, #7fc268 100%);
		z-index: 1;
	}

	.tp-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 40%;
		bottom: 0;
		z-index: 1;
		border-top: 4px solid #58b3b1;
		background:
			radial-gradient(
					circle at 0.42rem 0.42rem,
					rgba(255, 255, 255, 0.92) 0 0.11rem,
					transparent 0.15rem
				)
				0 0 / 3.1rem 3.1rem,
			radial-gradient(
					circle at 0.3rem 0.3rem,
					rgba(47, 148, 150, 0.2) 0 0.09rem,
					transparent 0.13rem
				)
				1.5rem 1.4rem / 2.7rem 2.7rem,
			repeating-linear-gradient(
				90deg,
				rgba(47, 148, 150, 0.24) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(47, 148, 150, 0.2) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #f8fdfb 0%, #e3f6f2 100%);
		box-shadow: inset 0 0.5rem 0.8rem rgba(255, 255, 255, 0.55);
	}

	.tp-cloth::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: -0.6rem;
		height: 0.62rem;
		background: radial-gradient(circle at 0.45rem 0.3rem, #58b3b1 0 0.3rem, transparent 0.34rem) 0
			0 / 0.9rem 0.62rem repeat-x;
	}

	.tp-bow {
		position: absolute;
		right: -0.42rem;
		top: 0.72rem;
		width: 1.1rem;
		height: 0.7rem;
		z-index: 3;
	}

	.tp-bow::before,
	.tp-bow::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.7rem;
		background: #f48fb1;
		border: 2px solid #c2185b;
		border-radius: 70% 30% 60% 40% / 60% 50% 50% 50%;
	}

	.tp-bow::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.tp-bow::after {
		right: 0;
		transform: rotate(18deg);
	}

	.tp-bunny {
		position: absolute;
		left: 0.7rem;
		top: 0.5rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 7;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(60, 40, 20, 0.28));
	}

	.tp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-bunny.hop {
		animation: sn-bunny-hop 640ms ease;
	}

	.tp-bunny.oops {
		animation: sn-bunny-oops 520ms ease;
	}

	.tp-teapot {
		position: absolute;
		left: 5.1rem;
		top: 1.05rem;
		width: 3.3rem;
		height: 2.2rem;
		z-index: 3;
		border-radius: 1.1rem 1.1rem 1.5rem 1.5rem;
		border: 2.5px solid #2f8d8c;
		background: radial-gradient(circle at 35% 28%, #9fe3dd 0%, #4db3ae 48%, #2f8d8c 100%);
		box-shadow:
			0 0.22rem 0 #226b6a,
			0 0.35rem 0.5rem rgba(30, 70, 70, 0.2);
	}

	.tp-pot-handle {
		position: absolute;
		left: -0.72rem;
		top: 0.3rem;
		width: 0.95rem;
		height: 1.2rem;
		border: 2.5px solid #2f8d8c;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.tp-pot-spout {
		position: absolute;
		right: -0.9rem;
		top: 0.42rem;
		width: 1.05rem;
		height: 0.62rem;
		background: linear-gradient(180deg, #6ec6c1, #2f8d8c);
		border: 2px solid #2f8d8c;
		border-radius: 0 0.55rem 0.55rem 0.2rem;
		transform: rotate(-18deg);
	}

	.tp-pot-lid {
		position: absolute;
		left: 50%;
		top: -0.48rem;
		width: 1.65rem;
		height: 0.52rem;
		margin-left: -0.825rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		border: 2.5px solid #2f8d8c;
		background: #6ec6c1;
	}

	.tp-pot-lid::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.42rem;
		height: 0.42rem;
		margin-left: -0.21rem;
		border-radius: 50%;
		border: 2px solid #b9771f;
		background: #ffd66e;
	}

	.tp-steam {
		position: absolute;
		left: 50%;
		top: -1.75rem;
		width: 2.2rem;
		height: 1.6rem;
		margin-left: -1.1rem;
		pointer-events: none;
	}

	.tp-steam i,
	.tp-cup i {
		position: absolute;
		bottom: 0;
		width: 0.3rem;
		height: 0.9rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		filter: blur(1px);
		animation: tp-steam-rise 2.2s ease-in-out infinite;
	}

	.tp-steam i:nth-child(1) {
		left: 0.45rem;
	}

	.tp-steam i:nth-child(2) {
		left: 0.95rem;
		animation-delay: 0.5s;
		height: 1.1rem;
	}

	.tp-steam i:nth-child(3) {
		left: 1.45rem;
		animation-delay: 1s;
	}

	@keyframes tp-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scaleY(0.6);
		}
		40% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.1rem) scaleY(1.15);
		}
	}

	.tp-hearts {
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0;
		height: 0;
		opacity: 0;
		pointer-events: none;
	}

	.tp-hearts i {
		position: absolute;
		font-style: normal;
		font-size: 0.9rem;
		line-height: 1;
		color: #f06292;
		text-shadow: 0 1px 0 #fff;
	}

	.tp-teapot.puff .tp-hearts {
		opacity: 1;
	}

	.tp-teapot.puff .tp-hearts i {
		animation: tp-heart-rise 820ms ease-out both;
	}

	.tp-hearts i:nth-child(1) {
		left: -1.15rem;
		--hx: -0.9rem;
	}

	.tp-hearts i:nth-child(2) {
		left: -0.2rem;
		--hx: 0.15rem;
		animation-delay: 90ms !important;
	}

	.tp-hearts i:nth-child(3) {
		left: 0.75rem;
		--hx: 0.95rem;
		animation-delay: 170ms !important;
	}

	@keyframes tp-heart-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--hx, 0), -2.1rem) scale(1.1);
		}
	}

	.tp-cup {
		position: absolute;
		width: 1.75rem;
		height: 1.25rem;
		z-index: 3;
		border-radius: 0.25rem 0.25rem 0.85rem 0.85rem;
		border: 2px solid #2f8d8c;
		background: linear-gradient(180deg, #fffdf7 0%, #d9f1ee 100%);
		box-shadow: 0 0.18rem 0 #9eccc8;
	}

	.tp-cup::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 2.3rem;
		height: 0.42rem;
		margin-left: -1.15rem;
		border-radius: 50%;
		background: #e9f8f5;
		border: 2px solid #2f8d8c;
		box-shadow: 0 0.12rem 0 #9eccc8;
		z-index: -1;
	}

	.tp-cup::after {
		content: '';
		position: absolute;
		right: -0.58rem;
		top: 0.16rem;
		width: 0.56rem;
		height: 0.64rem;
		border: 2px solid #2f8d8c;
		border-left: none;
		border-radius: 0 50% 50% 0;
	}

	.tp-cup i {
		left: 50%;
		bottom: auto;
		top: -0.92rem;
		height: 0.62rem;
		margin-left: -0.15rem;
		animation-duration: 2.4s;
	}

	.tp-cup.c1 {
		left: 9.7rem;
		top: 2.35rem;
	}

	.tp-cup.c2 {
		left: 12.45rem;
		top: 1.95rem;
	}

	.tp-cup.c2 i {
		animation-delay: 0.7s;
	}

	.tp-treats {
		position: absolute;
		right: 3.3rem;
		top: 0.72rem;
		width: 4rem;
		height: 3.4rem;
		z-index: 3;
	}

	.tp-tier {
		position: absolute;
		left: 50%;
		height: 0.62rem;
		border-radius: 50%;
		border: 2px solid #3a7f80;
		background:
			radial-gradient(circle at 18% 46%, #f7a8b8 0 0.15rem, transparent 0.18rem),
			radial-gradient(circle at 46% 42%, #ffd66e 0 0.14rem, transparent 0.17rem),
			radial-gradient(circle at 74% 48%, #b9a7f0 0 0.15rem, transparent 0.18rem),
			linear-gradient(#f8fdfb, #d3eeea);
		background-size:
			1.15rem 100%,
			1.15rem 100%,
			1.15rem 100%,
			auto;
		transform: translateX(-50%);
	}

	.tp-tier.t1 {
		bottom: 0.55rem;
		width: 3.9rem;
	}

	.tp-tier.t2 {
		bottom: 1.45rem;
		width: 2.8rem;
	}

	.tp-tier.t3 {
		bottom: 2.3rem;
		width: 1.8rem;
	}

	.tp-standstem {
		position: absolute;
		left: 50%;
		bottom: 0.12rem;
		width: 0.45rem;
		height: 1.2rem;
		margin-left: -0.225rem;
		background: #9ed4cf;
		border: 2px solid #3a7f80;
		border-radius: 0.2rem;
	}

	.tp-standbase {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.4rem;
		height: 0.4rem;
		margin-left: -1.2rem;
		border-radius: 50%;
		background: #d3eeea;
		border: 2px solid #3a7f80;
	}

	.tp-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.tp-flower {
		position: absolute;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#f7a8b8 37% 100%
		);
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.6);
	}

	.tp-flower.f1 {
		left: 1.4%;
		top: 45.5%;
	}

	.tp-flower.f2 {
		left: 1.4%;
		bottom: 0.6rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.tp-flower.f3 {
		right: 1.4%;
		top: 46%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.tp-flower.f4 {
		right: 1.4%;
		bottom: 0.65rem;
	}

	.tp-butterfly {
		position: absolute;
		width: 1.45rem;
		height: 0.95rem;
		z-index: 3;
		animation: flutter 1.9s ease-in-out infinite;
		pointer-events: none;
	}

	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.76rem;
		height: 0.74rem;
		border: 2px solid #c47c12;
	}

	.tp-butterfly::before {
		left: 0;
		border-radius: 70% 34% 62% 42% / 62% 42% 62% 42%;
		background: #ffd34d;
		transform-origin: 100% 50%;
	}

	.tp-butterfly::after {
		right: 0;
		border-radius: 34% 70% 42% 62% / 42% 62% 42% 62%;
		background: #f7a8b8;
		transform-origin: 0 50%;
	}

	.tp-butterfly.b1 {
		left: 47%;
		top: 0.55rem;
	}

	.tp-butterfly.b2 {
		left: 58%;
		top: 1.25rem;
		animation-delay: 0.6s;
		width: 1.2rem;
		height: 0.8rem;
	}

	.tp-butterfly.b2::before,
	.tp-butterfly.b2::after {
		width: 0.62rem;
		height: 0.62rem;
	}

	.tp-plates {
		margin-top: 4.4rem;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.25rem;
	}

	.tp-stand {
		gap: 0.26rem;
		min-height: 7.9rem;
		padding: 0.5rem 0.35rem;
		margin-bottom: 1.05rem;
		border-radius: 1.3rem;
		border: 3px solid #3a8687;
		background: radial-gradient(ellipse at 50% 34%, #ffffff 0%, #e9f8f5 55%, #cdebe7 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.65),
			0 0.36rem 0 #2c6b6c,
			0 0.55rem 0.8rem rgba(25, 70, 70, 0.22);
	}

	.tp-stand::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.68rem;
		width: 1.5rem;
		height: 0.62rem;
		margin-left: -0.75rem;
		background: linear-gradient(#d9f1ee, #8ec9c5);
		border: 2px solid #2c6b6c;
		border-radius: 0 0 0.4rem 0.4rem;
		z-index: -1;
	}

	.tp-stand::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.95rem;
		width: 3rem;
		height: 0.42rem;
		margin-left: -1.5rem;
		border-radius: 50%;
		background: #d3eeea;
		border: 2px solid #2c6b6c;
		z-index: -1;
	}

	.tp-stand.look {
		border-color: #e8a12a;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.65),
			0 0 0 3px rgba(245, 166, 35, 0.35),
			0 0.36rem 0 #2c6b6c,
			0 0.55rem 0.9rem rgba(245, 166, 35, 0.35);
	}

	.tp-stand.good {
		border-color: #4f9f54;
		background: radial-gradient(ellipse at 50% 34%, #f6fdf3 0%, #d8f2d2 55%, #b7e4b0 100%);
		box-shadow:
			inset 0 0 0 4px rgba(244, 255, 236, 0.7),
			0 0 0 3px rgba(79, 159, 84, 0.28),
			0 0.36rem 0 #3f8f42,
			0 0.55rem 1rem rgba(63, 143, 66, 0.3);
	}

	.tp-fruit {
		width: 2.75rem;
		height: 2.75rem;
	}

	.tp-slot {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.9rem;
		margin-bottom: 1.05rem;
		border-radius: 50%;
		border: 3px dashed #d99a2b;
		background: radial-gradient(circle at 40% 32%, #fffaf0 0%, #ffedc4 60%, #ffd98a 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #c98f2a;
		color: #8f5a1e;
		transition:
			transform 160ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
		pointer-events: none;
	}

	.tp-slot-drop {
		display: block;
		width: 1rem;
		height: 1rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		border: 2px solid #d99a2b;
		background: linear-gradient(180deg, #fff3b0, #f5a623);
	}

	.tp-slot-glyph {
		display: block;
		padding: 0 0.12rem;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.tp-slot.hot {
		border-style: solid;
		border-color: #e08a1e;
		background: radial-gradient(circle at 40% 32%, #fff3c4 0%, #ffd66e 60%, #f5a623 100%);
		box-shadow:
			inset 0 0 0 4px rgba(255, 250, 225, 0.7),
			0 0 0 5px rgba(245, 166, 35, 0.3),
			0 0 1.2rem rgba(245, 166, 35, 0.75);
		transform: scale(1.1);
	}

	.tp-slot.good {
		border-style: solid;
		border-color: #4f9f54;
		background: radial-gradient(circle at 40% 32%, #f2fcef 0%, #c6edbf 70%, #9fdc97 100%);
		color: #1f5e24;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.65),
			0 0 0 4px rgba(79, 159, 84, 0.25),
			0 0.22rem 0 #3f8f42;
		transform: scale(1.06);
	}

	.tp-slot.bad {
		border-style: solid;
		border-color: #c9433c;
		background: radial-gradient(circle at 40% 32%, #fff1ee 0%, #ffd3cd 70%, #f4b0a9 100%);
		color: #8f2722;
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.6),
			0 0 0 4px rgba(201, 67, 60, 0.22),
			0 0.22rem 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.tp-token-tray {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		gap: 0.85rem;
		max-width: 24rem;
		margin: 0.75rem auto 0;
		padding: 0.55rem 0.65rem 0.6rem;
		border-radius: 1.2rem;
		border: 2px solid #3a8687;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(47, 148, 150, 0.12) 0 0.6rem,
				transparent 0.6rem 1.2rem
			),
			linear-gradient(180deg, #fffdf7, #e8f7f4);
		box-shadow:
			0 0.28rem 0 #2c6b6c,
			0 0.45rem 0.7rem rgba(25, 70, 70, 0.18);
	}

	.tp-token {
		position: relative;
		flex: 1 1 0;
		max-width: 11rem;
		min-width: 5.6rem;
		min-height: 3.4rem;
		padding: 0.4rem 1rem;
		border-radius: 1.3rem;
		border: 3px solid #b9771f;
		background: radial-gradient(circle at 32% 26%, #fff3c4 0%, #ffd66e 42%, #f5b035 100%);
		box-shadow:
			0 0.32rem 0 #9a5f16,
			0 0.5rem 0.7rem rgba(120, 80, 20, 0.22),
			inset 0 0 0 3px rgba(255, 248, 220, 0.55);
		color: #5b3414;
		font: inherit;
		font-weight: 800;
		font-size: 1.22rem;
		line-height: 1.15;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			filter 160ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease;
	}

	.tp-token::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		margin-top: -0.25rem;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0 2px rgba(185, 119, 31, 0.5);
	}

	.tp-token:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.tp-token:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.tp-token:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(2px);
		box-shadow: 0 0.1rem 0 #9a5f16;
	}

	.tp-token.dragging {
		opacity: 0.32;
		filter: saturate(0.4);
		border-style: dashed;
		box-shadow: none;
		transform: none;
		cursor: grabbing;
	}

	.tp-token.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.5),
			0 0 0.9rem rgba(245, 166, 35, 0.7),
			inset 0 0 0 3px rgba(255, 248, 220, 0.55);
		animation: tp-hint-pulse 0.95s ease-in-out infinite;
	}

	@keyframes tp-hint-pulse {
		0%,
		100% {
			opacity: 0.8;
		}
		50% {
			opacity: 1;
		}
	}

	.tp-token.good {
		border-color: #4f9f54;
		background: radial-gradient(circle at 32% 26%, #f2fcef 0%, #c6edbf 48%, #9fdc97 100%);
		color: #1f5e24;
		box-shadow:
			0 0.32rem 0 #3f8f42,
			0 0.5rem 0.8rem rgba(63, 143, 66, 0.25),
			inset 0 0 0 3px rgba(240, 255, 236, 0.6);
	}

	.tp-token.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow: 0 0.32rem 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.tp-ghost {
		position: fixed;
		z-index: 80;
		pointer-events: none;
		min-width: 6.2rem;
		padding: 0.55rem 1.1rem;
		border-radius: 1.3rem;
		border: 3px solid #b9771f;
		background: radial-gradient(circle at 32% 26%, #fff3c4 0%, #ffd66e 42%, #f5b035 100%);
		box-shadow:
			0 0.45rem 0 #9a5f16,
			0 0.7rem 1.1rem rgba(90, 55, 10, 0.3);
		color: #5b3414;
		font-weight: 800;
		font-size: 1.2rem;
		line-height: 1.15;
		text-align: center;
		transform: translate(-50%, -50%) rotate(-7deg);
	}

	.tp-ghost span {
		display: block;
	}

	.tp-burst {
		left: 50%;
		top: 52%;
	}

	@media (max-width: 680px) {
		.sn-prompt {
			font-size: 1.3rem;
		}
		.sn-helper {
			font-size: 0.78rem;
			padding: 0.3rem 0.65rem;
			border-radius: 0.85rem;
		}
		.sn-pip {
			width: 0.95rem;
			height: 0.95rem;
		}
		.sn-feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}

		.tp-stage {
			padding: 0.45rem 0.3rem 0.65rem;
			min-height: 23rem;
		}

		.tp-sun {
			top: 0.4rem;
			right: 0.55rem;
			width: 2.05rem;
			height: 2.05rem;
		}

		.tp-cloud.c1 {
			left: 29%;
			top: 0.5rem;
		}

		.tp-cloud.c2 {
			left: 50%;
			top: 1.3rem;
		}

		.tp-bunny {
			left: 0.35rem;
			top: 0.4rem;
			width: 2.95rem;
			height: 2.95rem;
		}

		.tp-bow {
			right: -0.4rem;
			top: 0.58rem;
			transform: scale(0.85);
		}

		.tp-teapot {
			left: 3.5rem;
			top: 0.9rem;
			width: 2.6rem;
			height: 1.8rem;
		}

		.tp-pot-handle {
			left: -0.55rem;
			top: 0.25rem;
			width: 0.75rem;
			height: 0.95rem;
		}

		.tp-pot-spout {
			right: -0.68rem;
			top: 0.36rem;
			width: 0.8rem;
			height: 0.5rem;
		}

		.tp-pot-lid {
			top: -0.42rem;
			width: 1.3rem;
			height: 0.46rem;
			margin-left: -0.65rem;
		}

		.tp-steam {
			top: -1.3rem;
			transform: scale(0.85);
		}

		.tp-cup {
			transform: scale(0.82);
			transform-origin: top left;
		}

		.tp-cup.c1 {
			left: 6.75rem;
			top: 1.95rem;
		}

		.tp-cup.c2 {
			left: 8.55rem;
			top: 1.65rem;
		}

		.tp-treats {
			right: 3.1rem;
			top: 0.62rem;
			transform: scale(0.8);
			transform-origin: top right;
		}

		.tp-plates {
			margin-top: 3.65rem;
			gap: 0.3rem;
			padding: 0 0.1rem;
		}

		.tp-stand {
			gap: 0.1rem;
			min-height: 6.8rem;
			padding: 0.4rem 0.18rem;
			margin-bottom: 0.95rem;
			border-width: 2px;
			border-radius: 1rem;
			box-shadow:
				inset 0 0 0 3px rgba(255, 255, 255, 0.65),
				0 0.28rem 0 #2c6b6c,
				0 0.4rem 0.6rem rgba(25, 70, 70, 0.2);
		}

		.tp-stand.look {
			box-shadow:
				inset 0 0 0 3px rgba(255, 255, 255, 0.65),
				0 0 0 3px rgba(245, 166, 35, 0.35),
				0 0.28rem 0 #2c6b6c,
				0 0.4rem 0.7rem rgba(245, 166, 35, 0.35);
		}

		.tp-stand::before {
			bottom: -0.52rem;
			width: 1.1rem;
			height: 0.48rem;
			margin-left: -0.55rem;
		}

		.tp-stand::after {
			bottom: -0.78rem;
			width: 2.3rem;
			height: 0.34rem;
			margin-left: -1.15rem;
		}

		.tp-fruit {
			width: 2.75rem;
			height: 2.75rem;
		}

		.tp-fruit.linked::after {
			right: -0.14rem;
			top: -0.14rem;
			width: 0.85rem;
			height: 0.85rem;
			font-size: 0.5rem;
		}

		.tp-slot {
			width: 3.1rem;
			height: 3.1rem;
			margin-bottom: 0.95rem;
			border-width: 2px;
			box-shadow:
				inset 0 0 0 3px rgba(255, 255, 255, 0.55),
				0 0.18rem 0 #c98f2a;
		}

		.tp-slot-glyph {
			padding: 0 0.08rem;
			font-size: 0.56rem;
		}

		.tp-slot-drop {
			width: 0.8rem;
			height: 0.8rem;
		}

		.tp-token-tray {
			gap: 0.5rem;
			margin-top: 0.55rem;
			padding: 0.45rem 0.45rem 0.5rem;
			max-width: none;
			border-radius: 1rem;
		}

		.tp-token {
			min-width: 0;
			min-height: 3.25rem;
			padding: 0.35rem 0.6rem;
			border-radius: 1.05rem;
			font-size: 1.08rem;
		}

		.tp-token::before {
			left: 0.35rem;
			width: 0.4rem;
			height: 0.4rem;
			margin-top: -0.2rem;
		}

		.tp-burst {
			top: 50%;
		}

		.sn-win-art {
			width: 10rem;
		}
		.sn-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sn-wrap :where(*),
		.sn-wrap :where(*)::before,
		.sn-wrap :where(*)::after,
		.sn-pip,
		.sn-win-art,
		.sn-win-cue :global(svg) {
			animation: none !important;
			transition: none !important;
		}

		.sn-burst,
		.sn-spark {
			display: none !important;
		}

		.sn-link {
			stroke-dashoffset: 0 !important;
			opacity: 1 !important;
		}

		.tp-ghost {
			animation: none !important;
			transition: none !important;
		}

		.tp-token:hover:not(:disabled) {
			transform: none !important;
		}
	}
</style>
