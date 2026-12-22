<script lang="ts">
	/**
	 * Healthy choice — Sunny meadow drag & tap.
	 * A bright morning meadow with LumiSun over rolling hills, drifting clouds,
	 * butterflies, a gingham blanket, a hot-glowing wicker basket drop zone and
	 * Bunny as picnic guest. Drag a snack from its plate onto the basket — or
	 * simply tap its plate — to pick the one that helps your body grow.
	 * A correct pick turns honey + green with a ✓, hops, sends 6 sparks, hops
	 * Bunny and packs the basket while localized "Yes!" holds for 1040 ms and
	 * the current pip waits empty; then the pip fills and the round advances
	 * (or the win card shows). A wrong pick wobbles coral with "Try again!" and
	 * locks input for 900 ms (misses counted, no fail state). Hints arrive after
	 * 20 s idle or "? Help": stage 1 explains dragging or tapping, stage 2
	 * honey-highlights the grow snack.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_HEALTHY_LEVEL,
		HEALTHY_ROUNDS,
		getHealthyLevel,
		pickRounds,
		type FoodId,
		type HealthyRound
	} from '#lib/healthy-choice.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FoodArt from '#lib/components/FoodArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_START_PX = 8;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let rounds = $state<HealthyRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: HEALTHY_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedIndex = $state<number | null>(null);
	let wrongValue = $state<FoodId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	// Drag state: dragCandidate is the pressed plate before the threshold is crossed.
	let dragCandidate: number | null = null;
	let dragPointerId: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragIndex = $state<number | null>(null);
	let dragPos = $state<{ x: number; y: number } | null>(null);
	let dragHot = $state(false);
	let suppressClick = false;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let suppressTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getHealthyLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintValue = $derived(
		hintsVisible && stage === 2 && current !== null ? current.answer : null
	);
	const answerIndex = $derived(current !== null ? current.options.indexOf(current.answer) : -1);
	const growth = $derived(pips.filter(Boolean).length);
	const draggingFood = $derived(
		dragIndex !== null && feedback === null && !won && current !== null
			? (current.options[dragIndex] ?? undefined)
			: undefined
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/healthy-choice', { locale }));
	const nextHref = $derived(localizeHref(`/play/healthy-choice/${levelNumber + 1}`, { locale }));

	function labelFor(food: FoodId): string {
		if (food === 'apple') return m.healthy_apple();
		if (food === 'banana') return m.healthy_banana();
		if (food === 'carrot') return m.healthy_carrot();
		if (food === 'water') return m.healthy_water();
		if (food === 'milk') return m.healthy_milk();
		if (food === 'broccoli') return m.healthy_broccoli();
		if (food === 'grapes') return m.healthy_grapes();
		if (food === 'pear') return m.healthy_pear();
		if (food === 'candy') return m.healthy_candy();
		if (food === 'cookie') return m.healthy_cookie();
		if (food === 'soda') return m.healthy_soda();
		if (food === 'chips') return m.healthy_chips();
		if (food === 'donut') return m.healthy_donut();
		if (food === 'ice-cream') return m.healthy_icecream();
		if (food === 'cake') return m.healthy_cake();
		return m.healthy_lollipop();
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
	function clearSuppressTimer(): void {
		if (suppressTimer) {
			clearTimeout(suppressTimer);
			suppressTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
		clearSuppressTimer();
	}

	function suppressNextClick(): void {
		suppressClick = true;
		clearSuppressTimer();
		suppressTimer = setTimeout(() => {
			suppressTimer = null;
			suppressClick = false;
		}, 0);
	}

	function clearDragListeners(): void {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', onDragMove);
		window.removeEventListener('pointerup', onDragEnd);
		window.removeEventListener('pointercancel', onDragCancel);
		window.removeEventListener('keydown', onDragKey);
	}

	function clearInteractions(): void {
		clearDragListeners();
		clearSuppressTimer();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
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
		clearInteractions();
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		clearInteractions();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: HEALTHY_ROUNDS }, () => false);
		won = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		clearInteractions();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: HEALTHY_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['healthy-choice'].cleared, levelNumber);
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

	function answer(food: FoodId, index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (food !== current.options[index]) return;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= HEALTHY_ROUNDS;
		if (food === current.answer) {
			clearRoundTimers();
			pickedIndex = index;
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
					clearInteractions();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'healthy-choice', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			pickedIndex = index;
			wrongValue = food;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				pickedIndex = null;
				wrongValue = null;
			}, WRONG_MS);
		}
	}

	function isOverBasket(x: number, y: number): boolean {
		const basket = document.querySelector('.mm-basket');
		if (!basket) return false;
		const r = basket.getBoundingClientRect();
		const pad = 14;
		return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
	}

	function beginDrag(event: PointerEvent, index: number): void {
		if (!alive || won || feedback !== null || current === null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		clearDragListeners();
		dragCandidate = index;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		window.addEventListener('pointermove', onDragMove);
		window.addEventListener('pointerup', onDragEnd);
		window.addEventListener('pointercancel', onDragCancel);
		window.addEventListener('keydown', onDragKey);
	}

	function onDragMove(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId || dragCandidate === null) return;
		if (event.pointerType === 'mouse' && event.buttons === 0) {
			cancelDrag();
			return;
		}
		if (dragIndex === null) {
			const dist = Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY);
			if (dist < DRAG_START_PX) return;
			dragIndex = dragCandidate;
		}
		const x = Math.min(Math.max(event.clientX, 44), Math.max(44, window.innerWidth - 44));
		const y = Math.min(Math.max(event.clientY, 44), Math.max(44, window.innerHeight - 44));
		dragPos = { x, y };
		dragHot = isOverBasket(event.clientX, event.clientY);
	}

	function cancelDrag(): void {
		const wasDragging = dragIndex !== null;
		clearDragListeners();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		if (wasDragging) suppressNextClick();
	}

	function onDragEnd(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId) return;
		const index = dragIndex;
		const hot = dragHot;
		const wasDragging = index !== null;
		clearDragListeners();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		if (wasDragging) {
			suppressNextClick();
			if (hot && index !== null && current !== null) {
				const food = current.options[index];
				if (food) answer(food, index);
			}
		}
	}

	function onDragCancel(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId) return;
		cancelDrag();
	}

	function onDragKey(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || dragCandidate === null) return;
		event.preventDefault();
		cancelDrag();
	}

	function handlePickClick(index: number): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		if (!current) return;
		const food = current.options[index];
		if (food) answer(food, index);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		clearInteractions();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.healthy_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="hc-burst mm-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hc-spark"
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
		<p class="hc-prompt">…</p>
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
			<div class="mm-wrap" class:reduced>
				<div class="pips hc-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip hc-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>
				<div class="hc-quest">
					<p class="hc-prompt">{m.healthy_prompt()}</p>
					<p class="hc-hint">{m.healthy_hint()}</p>
				</div>
				<p class="hc-helper" class:good={correct} class:retry={wrongActive}>
					{m.healthy_meadow_hint()}
				</p>

				{#key roundIndex}
					<div
						class="hc-stage mm-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-answer={current.answer}
						data-answer-index={answerIndex}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-selected=""
						data-growth={growth}
						data-dragging={draggingFood ?? ''}
						data-drag-hot={dragHot ? 'true' : 'false'}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="mm-sky" aria-hidden="true">
							<span class="mm-sun"><LumiSun size="3.4rem" /></span>
							<span class="mm-cloud mm-cloud-1"></span>
							<span class="mm-cloud mm-cloud-2"></span>
							<span class="mm-cloud mm-cloud-3"></span>
							<span class="mm-hill mm-hill-1"></span>
							<span class="mm-hill mm-hill-2"></span>
							<span class="mm-hill mm-hill-3"></span>
							<span class="mm-meadow"></span>
							<span class="mm-butterfly mm-butterfly-1"></span>
							<span class="mm-butterfly mm-butterfly-2"></span>
							<span class="mm-butterfly mm-butterfly-3"></span>
						</div>
						<div class="mm-top">
							<div class="mm-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
								<span class="mm-bunny-bib"></span>
							</div>
							<div
								class="mm-basket"
								class:packed={correct}
								class:hot={dragHot}
								data-drop="basket"
								aria-hidden="true"
							>
								<span class="mm-basket-handle"></span>
								<span class="mm-basket-cloth"></span>
								<span class="mm-basket-body"></span>
								<span class="mm-basket-treat">
									{#if correct}<FoodArt food={current.answer} i={roundIndex} />{/if}
								</span>
								<span class="mm-basket-check">✓</span>
								<span class="mm-basket-target">↓</span>
							</div>
						</div>
						<div class="mm-blanket">
							<div class="mm-plates" role="group" aria-label={m.healthy_prompt()}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === pickedIndex}
									{@const hitWrong = wrongActive && i === pickedIndex}
									{@const hinted = hintValue === option}
									{@const isDragging = dragIndex === i && feedback === null}
									<button
										type="button"
										class="mm-pick"
										class:good={chosen}
										class:wrong={hitWrong}
										class:hint={hinted}
										class:dragging={isDragging}
										data-index={i}
										data-food={option}
										data-correct={option === current.answer ? 'true' : 'false'}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onpointerdown={(event) => beginDrag(event, i)}
										onclick={() => handlePickClick(i)}
									>
										<span class="mm-plate" aria-hidden="true">
											<span class="mm-plate-rim"></span>
											<span class="mm-plate-shine"></span>
										</span>
										<span class="mm-grab" aria-hidden="true">⋮⋮</span>
										<span class="mm-food"><FoodArt food={option} {i} /></span>
										<span class="mm-label">{labelFor(option)}</span>
										{#if chosen}
											<span class="mm-check" aria-hidden="true">✓</span>
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="mm-flower mm-flower-1" aria-hidden="true"></span>
						<span class="mm-flower mm-flower-2" aria-hidden="true"></span>
						<span class="mm-flower mm-flower-3" aria-hidden="true"></span>
						<span class="mm-tuft mm-tuft-1" aria-hidden="true"></span>
						<span class="mm-tuft mm-tuft-2" aria-hidden="true"></span>
					</div>
				{/key}

				<p
					class="feedback hc-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box hc-hintbox" data-hint-stage={stage}>
						{#if stage === 1}
							{m.healthy_meadow_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="mm-wrap" class:reduced>
				<div
					class="hc-stage mm-stage hc-done"
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-board={HEALTHY_ROUNDS}
					data-level={levelNumber}
					data-answer={lastRound.answer}
					data-answer-index={lastRound.options.indexOf(lastRound.answer)}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-selected=""
					data-growth={HEALTHY_ROUNDS}
					data-dragging=""
					data-drag-hot="false"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win hc-win">
						<div class="hc-win-art" aria-hidden="true">
							<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="hc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="hc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_HEALTHY_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_HEALTHY_LEVEL}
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
			<p class="hc-prompt">…</p>
		{/if}
	</div>
{/if}

{#if draggingFood && dragPos && !won && feedback === null}
	<div
		class="mm-ghost"
		style={`left:${dragPos.x}px; top:${dragPos.y}px;`}
		aria-hidden="true"
		data-food={draggingFood}
	>
		<span class="mm-ghost-art"><FoodArt food={draggingFood} i={dragIndex ?? 0} /></span>
		<span class="mm-ghost-label">{labelFor(draggingFood)}</span>
	</div>
{/if}

<style>
	.mm-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	/* ── Header / quest / helper ──────────────────────────────────────────── */
	.hc-pips {
		margin: 0.35rem 0 0.45rem;
	}

	.hc-pips .hc-pip {
		width: 1.15rem;
		height: 1.15rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.hc-pips .hc-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.14);
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.55);
	}

	.hc-quest {
		margin: 0.3rem auto 0.35rem;
		max-width: 37rem;
		padding: 0.62rem 1rem 0.58rem;
		border-radius: 1.2rem;
		border: 2px solid #f4dfbd;
		background:
			radial-gradient(circle at 8% 20%, rgba(245, 166, 35, 0.18) 0, transparent 32%),
			linear-gradient(180deg, #fff8e8, #fff3dd);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.22rem 0.5rem rgba(160, 110, 40, 0.08);
	}

	.hc-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.48rem;
		font-weight: 900;
		color: var(--ink);
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.hc-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 600;
		color: #87684a;
		line-height: 1.35;
	}

	.hc-helper {
		margin: 0.35rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1.5px dashed rgba(196, 132, 26, 0.35);
		transition: 180ms ease;
	}

	.hc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: rgba(93, 168, 95, 0.45);
		border-style: solid;
	}

	.hc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: rgba(228, 87, 79, 0.45);
		border-style: solid;
	}

	.hc-feedback {
		min-height: 2.4rem;
		margin: 0.55rem 0 0.1rem;
		transition: 180ms ease;
	}

	.hc-hintbox {
		margin-top: 0.85rem;
	}

	/* ── Shared mechanics chrome ──────────────────────────────────────────── */
	.hc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.hc-stage button {
		-webkit-tap-highlight-color: transparent;
		font-family: inherit;
	}

	.hc-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		display: block;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 9;
		pointer-events: none;
	}

	.hc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.75),
			0 0 0.45rem rgba(255, 214, 74, 0.8);
		animation: hc-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hc-spark-fly {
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

	.mm-bunny {
		position: relative;
		flex: none;
	}

	.mm-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-bunny.hop {
		animation: hc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-bunny-hop {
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

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hc-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.36rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.25rem, -0.58rem) rotate(-4deg);
		}
	}

	@keyframes hc-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.02);
		}
	}

	@keyframes hc-wobble {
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
			transform: translateX(-0.26rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(2deg);
		}
	}

	@keyframes hc-basket-pop {
		0% {
			transform: scale(1) rotate(0);
		}
		35% {
			transform: scale(1.1) rotate(-4deg);
		}
		65% {
			transform: scale(1.04) rotate(3deg);
		}
		100% {
			transform: scale(1.05) rotate(0);
		}
	}

	@keyframes hc-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	@keyframes hc-star-pop {
		0% {
			opacity: 0;
			transform: scale(0.2) rotate(-30deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.25) rotate(8deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0);
		}
	}

	/* ── A — Sunny meadow drag & tap (mm-) ────────────────────────────────── */
	.hc-stage.mm-stage {
		background:
			radial-gradient(circle at 30% 4%, rgba(255, 255, 255, 0.5) 0, transparent 26%),
			linear-gradient(
				180deg,
				#6fbdf0 0,
				#9bd5f8 1.6rem,
				#d6efff 3.4rem,
				#c4e6b0 5.2rem,
				#8fc86b 7.6rem,
				#6fae52 100%
			);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #cfe3bd;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.3),
			0 0.6rem 1.4rem rgba(70, 110, 50, 0.18);
		min-height: 25rem;
	}

	.mm-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.mm-sun {
		position: absolute;
		top: 0.6rem;
		right: 25%;
		width: 3.4rem;
		height: 3.4rem;
		display: block;
		filter: drop-shadow(0 0 0.8rem rgba(255, 220, 110, 0.9));
	}

	.mm-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.2rem 0.3rem 0 -0.15rem #ffffff,
			-1rem 0.32rem 0 -0.22rem #ffffff;
		animation: hc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mm-cloud-1 {
		top: 1.05rem;
		left: 25%;
		width: 3.7rem;
	}

	.mm-cloud-2 {
		top: 2.25rem;
		left: 47%;
		width: 2.6rem;
		height: 0.8rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.mm-cloud-3 {
		top: 0.72rem;
		left: 58%;
		width: 2.1rem;
		height: 0.7rem;
		opacity: 0.85;
		animation-duration: 17s;
		animation-delay: -4s;
	}

	.mm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.mm-hill-1 {
		top: 3.3rem;
		left: -10%;
		width: 62%;
		height: 4.4rem;
		background: linear-gradient(180deg, #b9e08f, #a4d47c);
	}

	.mm-hill-2 {
		top: 2.85rem;
		right: -12%;
		width: 68%;
		height: 5rem;
		background: linear-gradient(180deg, #a6d77e, #8cc466);
	}

	.mm-hill-3 {
		top: 4rem;
		left: 30%;
		width: 52%;
		height: 3.7rem;
		background: #97ce72;
	}

	.mm-meadow {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.1rem;
		bottom: 0;
		background:
			radial-gradient(circle at 20% 80%, rgba(255, 255, 255, 0.16) 0 2px, transparent 3px) 0 0 /
				1.7rem 1.7rem,
			linear-gradient(180deg, #95cd70, #78b65a 58%, #63a049);
	}

	.mm-butterfly {
		position: absolute;
		width: 0.95rem;
		height: 0.7rem;
		animation: hc-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.mm-butterfly::before,
	.mm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.mm-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.mm-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #fff3dd;
	}

	.mm-butterfly-1 {
		top: 4.9rem;
		left: 35%;
	}

	.mm-butterfly-2 {
		top: 5.5rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.mm-butterfly-3 {
		top: 5.15rem;
		left: 12%;
		animation-delay: -2s;
		animation-duration: 3.1s;
	}

	.mm-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		height: 6.9rem;
		padding: 0.05rem 0.7rem 0;
		pointer-events: none;
	}

	.mm-bunny {
		width: 5rem;
		height: 5rem;
		margin-top: 0.15rem;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(40, 70, 25, 0.28));
	}

	.mm-bunny-bib {
		position: absolute;
		left: 50%;
		bottom: -0.12rem;
		width: 2.2rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.7rem 0.7rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.28rem, #fff7ec 0.28rem 0.56rem);
		border: 1px solid rgba(120, 60, 30, 0.25);
		box-shadow: 0 0.12rem 0.2rem rgba(60, 60, 20, 0.2);
	}

	.mm-basket {
		position: relative;
		width: 6.2rem;
		height: 5.1rem;
		margin-top: 0.1rem;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(80, 45, 15, 0.3));
		transition: 180ms ease;
	}

	.mm-basket-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.2rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border: 0.36rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		transition: 180ms ease;
	}

	.mm-basket-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.5rem;
		height: 0.95rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.25);
		z-index: 2;
	}

	.mm-basket-body {
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		top: 2.1rem;
		bottom: 0;
		border-radius: 0.45rem 0.45rem 1.05rem 1.05rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.18) 0 0.42rem,
				transparent 0.42rem 0.84rem
			),
			repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 230, 190, 0.3),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.3);
		transition: 180ms ease;
	}

	.mm-basket-treat {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		width: 2.9rem;
		height: 2.9rem;
		transform: translateX(-50%);
		z-index: 3;
		opacity: 0;
		transition: 180ms ease;
	}

	.mm-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-basket-check {
		position: absolute;
		right: -0.35rem;
		bottom: -0.3rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.3);
		opacity: 0;
		transform: scale(0.5);
		transition: 180ms ease;
	}

	.mm-basket-target {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		transform: translateX(-50%);
		font-size: 0.8rem;
		font-weight: 900;
		line-height: 1;
		color: #7a4a12;
		background: rgba(255, 246, 226, 0.95);
		border: 1.5px dashed #f5a623;
		border-radius: 999px;
		opacity: 0.95;
		transition: 180ms ease;
	}

	.mm-basket.hot {
		transform: scale(1.1);
		filter: drop-shadow(0 0 0.7rem rgba(245, 166, 35, 0.95))
			drop-shadow(0 0.35rem 0.4rem rgba(80, 45, 15, 0.3));
	}

	.mm-basket.hot .mm-basket-body {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.3);
	}

	.mm-basket.hot .mm-basket-handle {
		border-color: #f5a623;
	}

	.mm-basket.hot .mm-basket-target,
	.mm-basket.packed .mm-basket-target {
		opacity: 0;
	}

	.mm-basket.packed {
		animation: hc-basket-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mm-basket.packed .mm-basket-treat {
		opacity: 1;
	}

	.mm-basket.packed .mm-basket-check {
		opacity: 1;
		transform: scale(1);
	}

	.mm-blanket {
		position: relative;
		z-index: 2;
		margin: 0.5rem 0.55rem 0.35rem;
		padding: 0.95rem 0.7rem 0.85rem;
		border-radius: 1.35rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.24) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.24) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow:
			0 0.4rem 0.85rem rgba(50, 80, 25, 0.26),
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.35);
	}

	.mm-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.55rem, 2vw, 0.9rem);
		max-width: 31rem;
		margin: 0 auto;
	}

	.mm-pick {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 10.6rem;
		padding: 0.7rem 0.5rem 0.6rem;
		border: 3px solid #ead9bd;
		border-radius: 1.4rem;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.3rem 0 #d9c2a0,
			0 0.5rem 0.75rem rgba(90, 55, 20, 0.2);
		color: inherit;
		cursor: grab;
		touch-action: none;
		transition: 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.mm-pick:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.mm-pick:not(.dragging):hover:not(:disabled) {
		transform: translateY(-4px);
		border-color: #f0c890;
		box-shadow:
			0 0.42rem 0 #d9c2a0,
			0 0.75rem 1.05rem rgba(90, 55, 20, 0.24);
	}

	.mm-pick:not(.dragging):hover:not(:disabled) .mm-food {
		transform: translateY(-0.18rem) scale(1.05);
	}

	.mm-pick:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(-1px) scale(0.99);
	}

	.mm-pick:disabled {
		cursor: default;
		opacity: 1;
	}

	.mm-plate {
		position: absolute;
		inset: 0.36rem;
		border-radius: 1.05rem;
		pointer-events: none;
	}

	.mm-plate-rim {
		position: absolute;
		inset: 0;
		border-radius: 1.05rem;
		border: 2px solid #f2e4cf;
		box-shadow: inset 0 0 0.6rem rgba(255, 255, 255, 0.85);
	}

	.mm-plate-shine {
		position: absolute;
		left: 14%;
		top: 12%;
		width: 32%;
		height: 18%;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 255, 255, 0.9), transparent 70%);
		opacity: 0.8;
	}

	.mm-grab {
		position: absolute;
		top: 0.52rem;
		right: 0.62rem;
		font-size: 0.72rem;
		letter-spacing: -0.12em;
		color: #c2a27a;
		z-index: 2;
		pointer-events: none;
	}

	.mm-food {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		pointer-events: none;
		transition: 180ms ease;
	}

	.mm-food :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-label {
		position: relative;
		z-index: 2;
		padding: 0.1rem 0.62rem;
		border-radius: 999px;
		background: #fff3dd;
		border: 2px solid #f0dfc8;
		color: var(--ink);
		font-size: 1.02rem;
		font-weight: 800;
		line-height: 1.3;
		text-align: center;
		transition: 180ms ease;
	}

	.mm-pick.dragging {
		opacity: 0.42;
		transform: scale(0.95);
		border-style: dashed;
		cursor: grabbing;
	}

	.mm-pick.good {
		z-index: 5;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mm-pick.good .mm-label {
		background: #5fae62;
		border-color: #5fae62;
		color: #ffffff;
	}

	.mm-pick.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #fde1de);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.mm-pick.wrong .mm-label {
		color: #b93a34;
	}

	.mm-pick.hint {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: hc-hint-pulse 1s ease-in-out infinite;
	}

	.mm-pick.hint .mm-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.mm-check {
		position: absolute;
		top: 0.5rem;
		left: 0.55rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(45, 107, 50, 0.3);
	}

	.mm-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.46rem 0 0 -0.14rem #ffffff,
			-0.46rem 0 0 -0.14rem #ffffff,
			0 0.46rem 0 -0.14rem #ffffff,
			0 -0.46rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.mm-flower-1 {
		left: 0.75rem;
		bottom: 0.65rem;
	}

	.mm-flower-2 {
		right: 0.85rem;
		bottom: 0.7rem;
	}

	.mm-flower-3 {
		top: 5.05rem;
		right: 30%;
		background: radial-gradient(circle, #fff3dd 0 30%, #f5a623 32% 100%);
	}

	.mm-tuft {
		position: absolute;
		z-index: 1;
		bottom: 0.25rem;
		width: 1.3rem;
		height: 1rem;
		border-radius: 50% 50% 0 0;
		border-top: 3px solid #4f8a3c;
		opacity: 0.7;
		pointer-events: none;
	}

	.mm-tuft-1 {
		left: 22%;
	}

	.mm-tuft-2 {
		right: 24%;
	}

	.mm-ghost {
		position: fixed;
		z-index: 90;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 5.4rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1.1rem;
		border: 3px solid #f5a623;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 58%, #ffe7bd 100%);
		box-shadow:
			0 0.6rem 1.1rem rgba(80, 50, 20, 0.3),
			0 0 0 0.35rem rgba(245, 166, 35, 0.25);
		pointer-events: none;
		transform: translate(-50%, -72%) rotate(-6deg) scale(1.06);
		opacity: 0.96;
	}

	.mm-ghost-art {
		display: block;
		width: 3.7rem;
		height: 3.7rem;
	}

	.mm-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-ghost-label {
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.1;
	}

	/* ── Done panel + win card ─────────────────────────────────────────────── */
	.hc-stage[data-phase='done'] {
		padding: 0.55rem;
		min-height: 0;
		border-color: #ecd9bd;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		box-shadow: 0 0.5rem 1.2rem rgba(122, 84, 52, 0.12);
	}

	.hc-done {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.3rem;
		padding: 0.75rem 0.6rem 0.85rem;
	}

	.hc-win {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
	}

	.hc-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.3rem;
		width: min(21rem, 100%);
		padding: 0.7rem 1rem 0.6rem;
		border: 3px dashed #c99a5e;
		border-radius: 1.35rem;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 0.3rem #fff3dd,
			0 0.35rem 0.7rem rgba(120, 80, 30, 0.12);
	}

	.hc-win-cue {
		display: block;
		width: 5rem;
		height: 5rem;
	}

	.hc-win-cue:nth-child(2) {
		transform: translateY(0.25rem);
	}

	.hc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-done h2 {
		margin: 0.25rem 0 0;
		font-size: 1.65rem;
		line-height: 1.15;
	}

	.hc-done p {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	.hc-win-stars {
		display: flex;
		gap: 0.45rem;
		font-size: 1.9rem;
		line-height: 1;
		color: #f5a623;
		text-shadow:
			0 0.15rem 0 #c4841a,
			0 0.3rem 0.5rem rgba(196, 132, 26, 0.35);
	}

	.hc-win-stars span {
		animation: hc-star-pop 560ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hc-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.hc-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.hc-done .actions {
		margin-top: 0.35rem;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.hc-quest {
			padding: 0.55rem 0.7rem 0.5rem;
			border-radius: 1.05rem;
		}

		.hc-prompt {
			font-size: 1.24rem;
		}

		.hc-hint {
			font-size: 0.8rem;
		}

		.hc-helper {
			font-size: 0.8rem;
			padding: 0.34rem 0.6rem;
			border-radius: 1rem;
		}

		.hc-stage.mm-stage {
			min-height: 27rem;
			padding: 0.5rem 0.5rem 0.75rem;
		}

		.mm-top {
			height: 6.7rem;
			padding-inline: 0.35rem;
		}

		.mm-basket {
			width: 5.9rem;
			height: 5rem;
		}

		.mm-bunny {
			width: 4.6rem;
			height: 4.6rem;
		}

		.mm-blanket {
			margin: 0.5rem 0.25rem 0.3rem;
			padding: 0.9rem 0.5rem 0.85rem;
			border-radius: 1.15rem;
		}

		.mm-plates {
			gap: 0.5rem;
		}

		.mm-pick {
			min-height: 11.2rem;
			padding: 0.6rem 0.3rem 0.55rem;
			border-radius: 1.2rem;
		}

		.mm-food {
			width: 4.6rem;
			height: 4.6rem;
		}

		.mm-label {
			font-size: 0.96rem;
			padding: 0.08rem 0.5rem;
		}

		.mm-flower-3 {
			top: 4.95rem;
		}

		.mm-ghost {
			width: 4.8rem;
		}

		.mm-ghost-art {
			width: 3.2rem;
			height: 3.2rem;
		}

		.hc-win-cue {
			width: 4rem;
			height: 4rem;
		}

		.hc-done h2 {
			font-size: 1.5rem;
		}
	}

	@media (max-width: 380px) {
		.hc-stage.mm-stage {
			min-height: 28rem;
		}

		.mm-food {
			width: 4.1rem;
			height: 4.1rem;
		}

		.mm-pick {
			min-height: 10.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.mm-wrap.reduced :global(*),
	.mm-wrap.reduced :global(*::before),
	.mm-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.mm-wrap.reduced .hc-burst,
	.mm-wrap.reduced .mm-check {
		display: none !important;
	}

	.mm-wrap.reduced .mm-pick.good,
	.mm-wrap.reduced .mm-pick.wrong,
	.mm-wrap.reduced .mm-pick.hint,
	.mm-wrap.reduced .mm-bunny.hop,
	.mm-wrap.reduced .mm-basket.packed {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.mm-wrap :global(*),
		.mm-wrap :global(*::before),
		.mm-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.hc-burst,
		.mm-check {
			display: none !important;
		}

		.mm-pick.good,
		.mm-pick.wrong,
		.mm-pick.hint,
		.mm-bunny.hop,
		.mm-basket.packed {
			animation: none !important;
			transform: none !important;
		}

		.mm-ghost {
			transform: translate(-50%, -72%);
		}

		.mm-pick:not(.dragging):hover:not(:disabled) {
			transform: none;
		}
	}
</style>
