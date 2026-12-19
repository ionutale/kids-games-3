<script lang="ts">
	/**
	 * Small to big — Golden orchard sorting shed.
	 * A warm storybook sorting shed with a picket window onto apple trees, bunting,
	 * swinging lanterns and three ascending wooden shelves with honey-dot plaques.
	 * Drag a fruit basket onto the shelf for its size — or tap a basket, then a shelf —
	 * putting the fewest fruit on shelf 1, the middle pile on shelf 2 and the most on
	 * shelf 3. Each placed basket hops green with six sparks; the third unfurls a
	 * golden "small → big" ribbon. A wrong shelf wobbles coral and locks for 900 ms;
	 * the honey pip fills after the 1040 ms hold.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SMALL_BIG_LEVEL,
		SMALL_BIG_ROUNDS,
		getSmallBigLevel,
		pickRounds,
		type SmallBigRound
	} from '#lib/small-big.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const PLACE_MS = 560;
	const ADVANCE_MS = 1040;
	const RANKS = [1, 2, 3] as const;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<SmallBigRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let slots = $state<Array<number | null>>([null, null, null]);
	let selPile = $state<number | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongShelf = $state<number | null>(null);
	let wrongPile = $state<number | null>(null);
	let lastShelf = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let alive = true;

	let dragPile = $state<number | null>(null);
	let dragActive = $state(false);
	let hoverShelf = $state<number | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;
	let suppressClick = false;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let stepTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSmallBigLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const order = $derived(
		current
			? current.counts
					.map((count, index) => ({ count, index }))
					.sort((a, b) => a.count - b.count)
					.map((entry) => entry.index)
			: []
	);
	const placedCount = $derived(slots.filter((value) => value !== null).length);
	const waiting = $derived([0, 1, 2].filter((index) => !slots.includes(index)));
	const busy = $derived(feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const look = $derived(stage === 1 && feedback === null && !won && current !== null);
	const hintPile = $derived(
		stage === 2 && feedback === null && !won && current !== null
			? (order.find((index) => !slots.includes(index)) ?? null)
			: null
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/small-big', { locale }));
	const nextHref = $derived(localizeHref(`/play/small-big/${levelNumber + 1}`, { locale }));

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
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
	function clearStepTimer(): void {
		if (stepTimer) {
			clearTimeout(stepTimer);
			stepTimer = null;
		}
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearStepTimer();
	}
	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		dragPile = null;
		hoverShelf = null;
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
	function startRound(): void {
		clearWrongTimer();
		clearStepTimer();
		resetDrag();
		slots = [null, null, null];
		selPile = null;
		feedback = null;
		wrongShelf = null;
		wrongPile = null;
		lastShelf = null;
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
		pips = Array.from({ length: SMALL_BIG_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = [false, false, false];
		slots = [null, null, null];
		selPile = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongShelf = null;
		wrongPile = null;
		lastShelf = null;
		won = false;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['small-big'].cleared, levelNumber);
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
	function basketClick(index: number): void {
		if (won || rounds === null || current === null || busy || slots.includes(index)) return;
		selPile = selPile === index ? null : index;
		poke();
	}
	function onBasketClick(index: number): void {
		if (suppressClick) return;
		basketClick(index);
	}
	function shelfClick(rank: number): void {
		if (won || rounds === null || current === null || busy || slots[rank - 1] !== null) return;
		if (selPile === null) return;
		attempt(selPile, rank);
	}
	function attempt(pile: number, rank: number): void {
		if (
			won ||
			rounds === null ||
			current === null ||
			busy ||
			slots.includes(pile) ||
			slots[rank - 1] !== null
		) {
			return;
		}
		poke();
		resetDrag();
		if (pile === order[rank - 1]) {
			clearWrongTimer();
			const nextSlots = slots.map((value, index) => (index === rank - 1 ? pile : value));
			slots = nextSlots;
			selPile = null;
			lastShelf = rank;
			wrongShelf = null;
			wrongPile = null;
			feedback = 'correct';
			playSfx('correct');
			const snapshot = rounds;
			const placedNow = nextSlots.filter((value) => value !== null).length;
			const isLast = placedNow >= current.counts.length;
			clearStepTimer();
			stepTimer = setTimeout(
				() => {
					stepTimer = null;
					if (!alive || !snapshot) return;
					if (isLast) {
						pips = pips.map((done, index) => (index === roundIndex ? true : done));
						feedback = null;
						lastShelf = null;
						if (roundIndex + 1 >= snapshot.length) {
							won = true;
							playSfx('win');
							clearIdleTimer();
							clearWrongTimer();
							clearStepTimer();
							const progress = loadProgress(localStorage);
							clearLevel(progress, 'small-big', levelNumber);
							saveProgress(progress, localStorage);
						} else {
							roundIndex += 1;
							startRound();
						}
					} else {
						feedback = null;
						lastShelf = null;
					}
				},
				isLast ? ADVANCE_MS : PLACE_MS
			);
		} else {
			clearWrongTimer();
			feedback = 'wrong';
			wrongShelf = rank;
			wrongPile = pile;
			selPile = null;
			misses += 1;
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongShelf = null;
				wrongPile = null;
			}, WRONG_MS);
		}
	}
	function onBasketDown(event: PointerEvent, index: number): void {
		if (won || rounds === null || current === null || busy || slots.includes(index)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		dragPile = index;
		moved = false;
		dragActive = false;
		hoverShelf = null;
		ghost = null;
	}
	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || dragPile === null) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const hit = under?.closest?.('.sb-slot:not(.filled)') as HTMLElement | null;
		let rank: number | null = hit ? Number(hit.getAttribute('data-rank')) : null;
		if (rank === null) {
			for (const el of document.querySelectorAll('.sb-slot:not(.filled)')) {
				const box = el.getBoundingClientRect();
				if (
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom
				) {
					rank = Number(el.getAttribute('data-rank'));
					break;
				}
			}
		}
		hoverShelf = rank;
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const pile = dragPile;
		const wasMoved = moved;
		const over = hoverShelf;
		resetDrag();
		if (wasMoved) {
			suppressClick = true;
			setTimeout(() => {
				suppressClick = false;
			}, 0);
			if (over !== null && pile !== null) attempt(pile, over);
		}
	}
	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}
	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.order_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sb-prompt">…</p>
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
				<div class="sb-wrap">
					<p class="sb-prompt">{m.order_name()}</p>
					<p class="sb-help-line">{m.order_shed_help()}</p>
					<div class="sb-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="sb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="sb-stage" data-feedback={feedback ?? ''} data-round={roundIndex + 1}>
						<span class="sb-wall" aria-hidden="true"></span>
						<span class="sb-floor" aria-hidden="true"></span>
						<span class="sb-window" aria-hidden="true">
							<i class="sb-window-sky"></i>
							<i class="sb-window-sun"></i>
							<i class="sb-window-cloud c1"></i>
							<i class="sb-window-cloud c2"></i>
							<i class="sb-window-tree t1"></i>
							<i class="sb-window-tree t2"></i>
							<i class="sb-window-bars"></i>
						</span>
						<span class="sb-bunting" aria-hidden="true">
							{#each range(8) as i (i)}<i class="sb-flag"></i>{/each}
						</span>
						{#each range(3) as i (i)}
							<i class="sb-lantern l{i}" aria-hidden="true"></i>
						{/each}
						{#if placedCount === 3 && feedback === 'correct'}
							<span class="sb-ribbon" aria-hidden="true"><span>{m.order_ribbon()}</span></span>
						{/if}
						<span class="sb-table" aria-hidden="true"></span>
						<div class="sb-shelf-row" class:look>
							{#each RANKS as rank (rank)}
								{@const pile = slots[rank - 1]}
								<div class="sb-step" data-rank={rank}>
									<button
										class="sb-slot"
										class:filled={pile !== null}
										class:ready={selPile !== null && pile === null && feedback === null}
										class:hot={dragActive && hoverShelf === rank}
										class:wrong={feedback === 'wrong' && wrongShelf === rank}
										class:correct={feedback === 'correct' && lastShelf === rank}
										data-rank={rank}
										type="button"
										disabled={pile !== null || busy}
										aria-label={String(rank)}
										onclick={() => shelfClick(rank)}
									>
										<span class="sb-plaque" aria-hidden="true">
											<b>{rank}</b>
											<span class="sb-dots">
												{#each range(rank) as dot (dot)}<i></i>{/each}
											</span>
										</span>
										{#if pile !== null}
											<span class="sb-slot-basket" aria-hidden="true">
												{#each range(current.counts[pile]) as i (i)}
													<span class="sb-slot-fruit"><FruitArt fruit={config.fruit} {i} /></span>
												{/each}
											</span>
										{:else}
											<span class="sb-slot-ghost" aria-hidden="true"></span>
										{/if}
										{#if pile !== null && feedback === 'correct' && lastShelf === rank}
											<span class="sb-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="sb-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
									<span class="sb-block" aria-hidden="true"></span>
								</div>
							{/each}
						</div>
						<div class="sb-piles-row" role="group" aria-label={m.order_name()}>
							{#each waiting as index (index)}
								<button
									class="sb-basket"
									class:selected={selPile === index}
									class:dim={dragActive && dragPile === index}
									class:wrong={feedback === 'wrong' && wrongPile === index}
									class:hint={hintPile === index}
									data-index={index}
									type="button"
									disabled={busy}
									aria-label={String(current.counts[index])}
									onpointerdown={(event) => onBasketDown(event, index)}
									onclick={() => onBasketClick(index)}
								>
									<span class="sb-basket-fruits" aria-hidden="true">
										{#each range(current.counts[index]) as i (i)}
											<span class="sb-basket-fruit"><FruitArt fruit={config.fruit} {i} /></span>
										{/each}
									</span>
									<span class="sb-basket-base" aria-hidden="true"></span>
									<span class="sb-basket-handle" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback sb-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if stage >= 1 && feedback !== 'correct'}
						<div class="hint-box sb-hint">
							{#if stage === 1}
								{m.order_shed_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="sb-prompt">…</p>
			{/if}
		{:else}
			<Confetti />
			<div class="win">
				<div class="sb-win-art" aria-hidden="true">
					<span class="sb-win-cue"><FruitArt fruit="apple" /></span>
					<span class="sb-win-cue"><FruitArt fruit="watermelon" /></span>
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				<div class="sb-win-stars" aria-hidden="true">
					<span>★</span><span>★</span><span>★</span>
				</div>
				{#if levelNumber >= MAX_SMALL_BIG_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_SMALL_BIG_LEVEL}
						<a class="btn" href={nextHref}>{m.nextLevel()}</a>
					{/if}
					<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
					<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if ghost && dragActive && dragPile !== null && config && current}
	<span class="sb-ghost" style={`left:${ghost.x}px; top:${ghost.y}px;`} aria-hidden="true">
		{#each range(current.counts[dragPile]) as i (i)}
			<span class="sb-ghost-fruit"><FruitArt fruit={config.fruit} {i} /></span>
		{/each}
	</span>
{/if}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	.sb-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.sb-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sb-help-line {
		margin: 0 auto 0.35rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.sb-pips {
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

	.sb-pip {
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

	.sb-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.sb-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.sb-feedback {
		margin: 0.55rem 0 0.15rem;
	}

	.sb-ribbon {
		position: absolute;
		left: 50%;
		top: 0.85rem;
		z-index: 9;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.26rem 1.05rem;
		border-radius: 0.55rem;
		border: 2px solid #b9761c;
		background: linear-gradient(180deg, #ffe08a, #ffc44d);
		color: #6b3d0a;
		font-size: 0.8rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #b9761c,
			0 0.42rem 0.7rem rgba(90, 55, 20, 0.22);
		pointer-events: none;
		transform: translateX(-50%);
		animation: sb-ribbon-unfurl 440ms ease both;
	}

	.sb-ghost {
		position: fixed;
		z-index: 96;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 3.7rem;
		min-height: 3.3rem;
		padding: 0.3rem;
		border-radius: 0.85rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.3rem 0.45rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-3deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sb-ghost-fruit {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
	}

	.sb-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.sb-win-art {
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

	.sb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sb-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sb-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sb-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.sb-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* Hint pulses: stage 1 glows empty shelves, stage 2 rings the smallest waiting basket. */
	.sb-shelf-row.look .sb-slot:not(.filled) {
		border-color: #efb54a;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.22);
		animation: sb-ready-pulse 1.3s ease-in-out infinite;
	}

	.sb-basket.hint .sb-basket-fruits {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.24rem rgba(245, 166, 35, 0.36);
		animation: sb-hint-pulse 1.2s ease-in-out infinite;
	}

	.sb-basket.hint .sb-basket-handle {
		border-color: #f5a623;
	}

	/* ── A — Golden orchard sorting shed ───────────────────────────────────── */
	.sb-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.8rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff0d2;
	}

	.sb-wall {
		position: absolute;
		inset: 0 0 28% 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(214, 164, 96, 0.22) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fff6e2 0%, #ffe8c2 100%);
		pointer-events: none;
		z-index: 0;
	}

	.sb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 32%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f1d19a, #d9ae6e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		z-index: 0;
		pointer-events: none;
	}

	.sb-window {
		position: absolute;
		left: 4%;
		top: 2.6rem;
		width: 7.4rem;
		height: 5.1rem;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 3px #fff8ea,
			0 0.22rem 0 rgba(90, 55, 20, 0.18);
		z-index: 1;
		box-sizing: border-box;
	}

	.sb-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe6fb, #fff4d6);
	}

	.sb-window-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.45rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 226, 130, 0.45),
			0 0 0 0.55rem rgba(255, 226, 130, 0.2);
	}

	.sb-window-cloud {
		position: absolute;
		width: 2rem;
		height: 0.78rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.62rem 0.1rem 0 -0.05rem #ffffff,
			-0.5rem 0.12rem 0 -0.12rem #ffffff;
		animation: sb-cloud-drift 9s ease-in-out infinite alternate;
	}

	.sb-window-cloud.c1 {
		left: 0.55rem;
		top: 1.15rem;
	}

	.sb-window-cloud.c2 {
		right: 1.9rem;
		top: 2.75rem;
		width: 1.6rem;
		height: 0.64rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.sb-window-tree {
		position: absolute;
		bottom: -0.25rem;
		width: 1.55rem;
		height: 2.1rem;
		border-radius: 50% 50% 0.35rem 0.35rem;
		background: radial-gradient(circle at 50% 35%, #8ed27a 0 48%, #5aa64e 50%);
		border-bottom: 0.5rem solid #8f5a2b;
		box-sizing: border-box;
	}

	.sb-window-tree.t1 {
		left: 0.65rem;
	}

	.sb-window-tree.t2 {
		left: 2.55rem;
		width: 1.25rem;
		height: 1.7rem;
	}

	.sb-window-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 47%, #fff8ea 47% 53%, transparent 53%),
			linear-gradient(0deg, transparent 47%, #fff8ea 47% 53%, transparent 53%);
		opacity: 0.92;
	}

	.sb-bunting {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0.35rem;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		border-top: 2px solid #b98250;
		padding-top: 0.1rem;
		pointer-events: none;
	}

	.sb-flag {
		width: 0;
		height: 0;
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-top: 0.72rem solid #f5a623;
		filter: drop-shadow(0 0.06rem 0 rgba(90, 55, 20, 0.2));
	}

	.sb-flag:nth-child(3n + 2) {
		border-top-color: #f28a7a;
	}

	.sb-flag:nth-child(3n) {
		border-top-color: #7ec8e8;
	}

	.sb-lantern {
		position: absolute;
		top: 0.45rem;
		width: 0.9rem;
		height: 1.15rem;
		border-radius: 45% 45% 40% 40%;
		background: radial-gradient(circle at 45% 40%, #fff6c8 0 28%, #ffc44d 62%, #e29a2e 100%);
		border: 2px solid #b9761c;
		box-shadow:
			0 0 0 0.28rem rgba(255, 214, 110, 0.32),
			0 0.55rem 0.7rem rgba(255, 190, 70, 0.35);
		transform-origin: 50% -0.4rem;
		animation: sb-lantern-swing 3.6s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.sb-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.9rem;
		background: #b9761c;
		transform: translateX(-50%);
	}

	.sb-lantern.l0 {
		left: 6.8rem;
	}

	.sb-lantern.l1 {
		left: 12.5rem;
		top: 0.6rem;
		animation-delay: 0.7s;
	}

	.sb-lantern.l2 {
		right: 2.2rem;
		top: 0.55rem;
		animation-delay: 1.3s;
	}

	.sb-table {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3%;
		height: 29%;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 2.2rem
			),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.25rem 0.7rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.sb-shelf-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		margin-top: 4.3rem;
	}

	.sb-step {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6rem;
	}

	.sb-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.5rem;
		padding: 0.15rem;
		border-radius: 0.8rem;
		border: 2.5px dashed #dec59f;
		background: rgba(255, 250, 240, 0.7);
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.sb-slot:disabled {
		cursor: default;
	}

	.sb-slot.ready {
		border-color: #efb54a;
		background: #fff6e2;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.2);
		animation: sb-ready-pulse 1.2s ease-in-out infinite;
	}

	.sb-slot.hot {
		transform: translateY(-0.18rem) scale(1.04);
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.24rem rgba(245, 166, 35, 0.34);
	}

	.sb-slot.filled {
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.13rem,
				transparent 0.13rem 1.5rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(90, 55, 20, 0.22);
	}

	.sb-slot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: sb-shake 420ms ease;
	}

	.sb-slot.correct {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: sb-good-hop 420ms ease;
	}

	.sb-slot.filled.correct {
		background: #eef9ea;
	}

	.sb-plaque {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		transform: translateX(-50%);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffaf0;
		color: #ffffff;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.25);
		line-height: 1;
		transition: background 150ms ease;
	}

	.sb-plaque b {
		font-size: 0.8rem;
		font-weight: 900;
	}

	.sb-dots {
		display: flex;
		gap: 0.1rem;
	}

	.sb-dots i {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff7e0;
	}

	.sb-slot.filled .sb-plaque {
		background: #4f9f4a;
	}

	.sb-slot.wrong .sb-plaque {
		background: #e4574f;
	}

	.sb-slot-basket {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.03rem;
		width: 4.85rem;
	}

	.sb-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.24rem;
		height: 1.24rem;
	}

	.sb-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-slot-ghost {
		width: 3.5rem;
		height: 2.5rem;
		border-radius: 0.45rem 0.45rem 1rem 1rem;
		border: 2.5px dashed #d9bf98;
		background: rgba(255, 255, 255, 0.28);
		box-sizing: border-box;
	}

	.sb-slot.ready .sb-slot-ghost {
		border-color: #e2a742;
	}

	.sb-block {
		width: 100%;
		height: 1.05rem;
		margin-top: -0.12rem;
		border: 3px solid #8f5a2b;
		border-top: 0;
		border-radius: 0 0 0.6rem 0.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 1.9rem
			),
			linear-gradient(180deg, #dc9c56, #a66f38);
		box-shadow: 0 0.22rem 0 rgba(60, 40, 20, 0.22);
		box-sizing: border-box;
	}

	.sb-step[data-rank='2'] .sb-block {
		height: 2.65rem;
	}

	.sb-step[data-rank='3'] .sb-block {
		height: 4.25rem;
	}

	.sb-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sb-piles-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1rem;
		width: 100%;
		min-height: 6.2rem;
		margin-top: auto;
		padding-bottom: 0.25rem;
		box-sizing: border-box;
	}

	.sb-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6.2rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.sb-basket:disabled {
		cursor: default;
	}

	.sb-basket-handle {
		position: absolute;
		left: 50%;
		bottom: 2.75rem;
		width: 3.4rem;
		height: 1.7rem;
		border-radius: 1.7rem 1.7rem 0 0;
		border: 0.32rem solid #a66f38;
		border-bottom: 0;
		transform: translateX(-50%);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.sb-basket-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 5rem;
		min-height: 2.85rem;
		padding: 0.25rem 0.15rem;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		border: 2.5px solid transparent;
		background: rgba(255, 250, 240, 0.45);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.sb-basket-fruit {
		display: grid;
		place-items: center;
		width: 1.32rem;
		height: 1.32rem;
	}

	.sb-basket-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sb-basket-base {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.35rem;
		height: 1.55rem;
		margin-top: -0.22rem;
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.28) 0 0.13rem,
				transparent 0.13rem 0.5rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.sb-basket.selected {
		transform: translateY(-0.2rem);
	}

	.sb-basket.selected .sb-basket-fruits {
		border-color: #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.34);
	}

	.sb-basket.selected .sb-basket-handle {
		border-color: #f5a623;
	}

	.sb-basket:hover:not(:disabled) .sb-basket-base {
		border-color: #f5a623;
	}

	.sb-basket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.sb-basket.dim {
		opacity: 0.28;
	}

	.sb-basket.wrong .sb-basket-base {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.sb-basket.wrong {
		animation: sb-shake 420ms ease;
	}

	@keyframes sb-hint-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.26);
		}
		50% {
			box-shadow: 0 0 0 0.36rem rgba(245, 166, 35, 0.5);
		}
	}

	@keyframes sb-spark {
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

	@keyframes sb-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes sb-shake {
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

	@keyframes sb-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes sb-lantern-swing {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes sb-ready-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.42);
		}
	}

	@keyframes sb-ribbon-unfurl {
		from {
			opacity: 0;
			transform: translateX(-50%) scaleX(0.2) translateY(-0.3rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scaleX(1) translateY(0);
		}
	}

	@media (max-width: 640px) {
		.sb-prompt {
			font-size: 1.55rem;
		}
		.sb-help-line {
			font-size: 0.82rem;
		}
		.sb-ribbon {
			font-size: 0.68rem;
			padding: 0.2rem 0.72rem;
		}

		/* A mobile */
		.sb-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.sb-window {
			left: 2%;
			top: 2.3rem;
			width: 5.2rem;
			height: 3.7rem;
			border-width: 2.5px;
		}
		.sb-window-sun {
			right: 0.35rem;
			top: 0.3rem;
			width: 1.05rem;
			height: 1.05rem;
		}
		.sb-window-cloud {
			width: 1.4rem;
			height: 0.55rem;
		}
		.sb-window-cloud.c1 {
			left: 0.35rem;
			top: 0.8rem;
		}
		.sb-window-cloud.c2 {
			right: 1.3rem;
			top: 1.85rem;
			width: 1.1rem;
			height: 0.44rem;
		}
		.sb-window-tree {
			width: 1.1rem;
			height: 1.5rem;
			border-bottom-width: 0.35rem;
		}
		.sb-window-tree.t1 {
			left: 0.45rem;
		}
		.sb-window-tree.t2 {
			left: 1.75rem;
			width: 0.9rem;
			height: 1.25rem;
		}
		.sb-lantern {
			width: 0.72rem;
			height: 0.92rem;
			top: 0.35rem;
		}
		.sb-lantern.l0 {
			left: 5.7rem;
		}
		.sb-lantern.l1 {
			left: 9.6rem;
		}
		.sb-lantern.l2 {
			right: 1.2rem;
		}
		.sb-shelf-row {
			gap: 0.25rem;
			margin-top: 4.1rem;
		}
		.sb-step {
			width: 5.08rem;
		}
		.sb-slot {
			height: 4.9rem;
			border-radius: 0.65rem;
			border-width: 2px;
		}
		.sb-slot-basket {
			width: 4.1rem;
			gap: 0.02rem;
		}
		.sb-slot-fruit {
			width: 1.08rem;
			height: 1.08rem;
		}
		.sb-slot-ghost {
			width: 2.9rem;
			height: 2rem;
		}
		.sb-plaque {
			top: -1.35rem;
			padding: 0.08rem 0.36rem;
			gap: 0.2rem;
		}
		.sb-plaque b {
			font-size: 0.72rem;
		}
		.sb-block {
			height: 0.82rem;
			border-width: 2.5px;
		}
		.sb-step[data-rank='2'] .sb-block {
			height: 2.1rem;
		}
		.sb-step[data-rank='3'] .sb-block {
			height: 3.4rem;
		}
		.sb-piles-row {
			gap: 0.4rem;
			min-height: 5.4rem;
		}
		.sb-basket {
			width: 5.35rem;
		}
		.sb-basket-handle {
			width: 3rem;
			height: 1.45rem;
			bottom: 2.45rem;
			border-width: 0.26rem;
		}
		.sb-basket-fruits {
			width: 4.55rem;
			min-height: 2.55rem;
			padding: 0.18rem 0.1rem;
			gap: 0.02rem;
		}
		.sb-basket-fruit {
			width: 1.16rem;
			height: 1.16rem;
		}
		.sb-basket-base {
			width: 4.85rem;
			height: 1.35rem;
			border-width: 2.5px;
		}
		.sb-ribbon,
		.pl-ribbon,
		.bm-ribbon {
			font-size: 0.68rem;
			padding: 0.2rem 0.72rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sb-pip,
		.sb-slot,
		.sb-plaque,
		.sb-basket,
		.sb-basket-fruits,
		.sb-basket-base {
			transition: none;
		}
		.sb-window-cloud,
		.sb-lantern,
		.sb-shelf-row.look .sb-slot:not(.filled),
		.sb-slot.ready,
		.sb-slot.wrong,
		.sb-slot.correct,
		.sb-basket.wrong,
		.sb-basket.hint .sb-basket-fruits,
		.sb-ribbon {
			animation: none;
		}
		.sb-spark {
			animation: none;
		}
		.sb-burst {
			display: none;
		}
		.sb-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
