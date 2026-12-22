<script lang="ts">
	/**
	 * Morning or evening — Sunny kitchen toss.
	 * A golden-morning kitchen (sunlit 4-pane window, bunting, shelf, pendant
	 * lamp, gingham tablecloth, mug, jam, cookies and Bunny) with the routine
	 * on an easel polaroid card. Drag the card onto the honey sunrise felt tray
	 * (Morning) or indigo twilight felt tray (Evening) — or simply tap a tray.
	 * A right answer tucks the card toward the tray, glows honey and green,
	 * badges ✓, hops Bunny, sends 6 sparks and holds the localized "Yes!" for
	 * 1040 ms while the pip waits empty, then fills and advances (or shows the
	 * win card). A wrong tray turns coral, wobbles, shows localized "Try again!"
	 * and locks the trays for 900 ms (misses counted, no fail state). Hints
	 * arrive after 20 s idle or "? Help": stage 1 explains the routines,
	 * stage 2 highlights the answer tray.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_MORNING_EVENING_LEVEL,
		MORNING_EVENING_ROUNDS,
		getMorningEveningLevel,
		pickRounds,
		type MorningEveningId,
		type MorningEveningRound,
		type MorningEveningScene
	} from '#lib/morning-evening.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD_PX = 8;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const WIN_FRUITS = [
		{ fruit: 'apple', i: 0 },
		{ fruit: 'watermelon', i: 2 }
	] as const;

	let rounds = $state<MorningEveningRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: MORNING_EVENING_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<MorningEveningId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	// Drag state (pointer events on the routine card, hit-testing the felt trays)
	let dragging = $state(false);
	let hoverOption = $state<MorningEveningId | null>(null);
	let dragX = $state(0);
	let dragY = $state(0);
	let tuckX = $state(0);
	let tuckY = $state(0);
	let stageEl = $state<HTMLDivElement | undefined>();
	let cardEl = $state<HTMLDivElement | undefined>();
	interface DragRecord {
		pointerId: number;
		startX: number;
		startY: number;
		moved: boolean;
	}
	let dragState: DragRecord | null = null;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMorningEveningLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const cardStyle = $derived(
		correct
			? `--tuck-x:${tuckX}px; --tuck-y:${tuckY}px;`
			: dragging
				? `--drag-x:${dragX}px; --drag-y:${dragY}px;`
				: ''
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/morning-evening', { locale }));
	const nextHref = $derived(localizeHref(`/play/morning-evening/${levelNumber + 1}`, { locale }));

	function labelFor(value: MorningEveningId): string {
		return value === 'morning' ? m.morneve_morning() : m.morneve_evening();
	}

	function optionScene(value: MorningEveningId): MorningEveningScene {
		return value === 'morning' ? 'sunrise' : 'sunset';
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

	function resetDrag(): void {
		dragState = null;
		dragging = false;
		hoverOption = null;
		dragX = 0;
		dragY = 0;
	}

	function releaseCapture(pointerId: number): void {
		if (!cardEl) return;
		try {
			cardEl.releasePointerCapture(pointerId);
		} catch {
			// capture may already be released (pointercancel / element swap)
		}
	}

	function cancelDrag(): void {
		if (!dragState) return;
		releaseCapture(dragState.pointerId);
		resetDrag();
	}

	function trayAtPoint(x: number, y: number): MorningEveningId | null {
		const trays = stageEl?.querySelectorAll<HTMLElement>('.me-tray') ?? [];
		for (const tray of trays) {
			const r = tray.getBoundingClientRect();
			if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
				const option = tray.getAttribute('data-option');
				if (option === 'morning' || option === 'evening') return option;
			}
		}
		return null;
	}

	function measureTuck(value: MorningEveningId): void {
		const card = cardEl;
		const tray = stageEl?.querySelector<HTMLElement>(`.me-tray[data-option="${value}"]`);
		if (!card || !tray) {
			tuckX = 0;
			tuckY = 0;
			return;
		}
		const c = card.getBoundingClientRect();
		const t = tray.getBoundingClientRect();
		const dx = t.left + t.width / 2 - (c.left + c.width / 2);
		const dy = t.top + t.height * 0.55 - (c.top + c.height / 2);
		const stageW = stageEl?.clientWidth ?? 600;
		tuckX = Math.round(Math.max(-(stageW / 2 - 24), Math.min(stageW / 2 - 24, dx * 0.72)));
		tuckY = Math.round(Math.max(-24, Math.min(280, dy * 0.62)));
	}

	function startRound(): void {
		clearRoundTimers();
		cancelDrag();
		feedback = null;
		picked = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		tuckX = 0;
		tuckY = 0;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		cancelDrag();
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: MORNING_EVENING_ROUNDS }, () => false);
		won = false;
		feedback = null;
		picked = null;
		tuckX = 0;
		tuckY = 0;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		cancelDrag();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MORNING_EVENING_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		picked = null;
		won = false;
		tuckX = 0;
		tuckY = 0;
		unlocked = isLevelOpen(loadProgress(localStorage)['morning-evening'].cleared, levelNumber);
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

	onDestroy(() => {
		alive = false;
		clearTimers();
		dragState = null;
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		manualHints += 1;
		poke();
	}

	function answer(value: MorningEveningId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!current.options.includes(value)) return;
		cancelDrag();
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= MORNING_EVENING_ROUNDS;
		if (value === current.answer) {
			clearRoundTimers();
			picked = value;
			measureTuck(value);
			feedback = 'correct';
			playSfx('correct');
			if (reduced) pips = pips.map((done, index) => (index === roundAt ? true : done));
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (last) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'morning-evening', levelNumber);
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
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				picked = null;
			}, WRONG_MS);
		}
	}

	// ── Drag: pointer capture on the routine card, pointer hit-test on trays ──
	function cardPointerDown(event: PointerEvent): void {
		if (!alive || won || feedback !== null || dragState) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragState = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			moved: false
		};
		dragX = 0;
		dragY = 0;
		hoverOption = null;
		dragging = false;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// synthetic pointers may not support capture
		}
	}

	function cardPointerMove(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		if (feedback !== null || won) {
			cancelDrag();
			return;
		}
		const dx = event.clientX - dragState.startX;
		const dy = event.clientY - dragState.startY;
		if (!dragState.moved) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
			dragState.moved = true;
			dragging = true;
			playSfx('tap');
		}
		dragX = Math.round(dx);
		dragY = Math.round(dy);
		const over = trayAtPoint(event.clientX, event.clientY);
		if (over !== hoverOption) hoverOption = over;
	}

	function cardPointerUp(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		const wasDrag = dragState.moved;
		const target = wasDrag ? trayAtPoint(event.clientX, event.clientY) : null;
		releaseCapture(event.pointerId);
		resetDrag();
		if (wasDrag && target) answer(target);
	}

	function cardPointerCancel(event: PointerEvent): void {
		if (!dragState || event.pointerId !== dragState.pointerId) return;
		releaseCapture(event.pointerId);
		resetDrag();
	}

	function onWindowKey(event: KeyboardEvent): void {
		if (event.key === 'Escape' && dragState) {
			event.preventDefault();
			cancelDrag();
		}
	}
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.morneve_name()}</title>
</svelte:head>

<svelte:window onkeydown={onWindowKey} />

{#snippet sparks()}
	<span class="me-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="me-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="me-prompt">{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="me-prompt">…</p>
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
		{#if !won && current}
			<div class="game-top">
				<h2 class="me-title">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			<div class="me-wrap" class:reduced>
				<p class="me-prompt">{m.morneve_prompt()}</p>
				<p class="me-helper">{m.morneve_tray_hint()}</p>
				<div class="pips me-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip me-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="me-stage stage-A"
						class:is-dragging={dragging}
						class:good={correct}
						class:wrong={wrongActive}
						bind:this={stageEl}
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
						data-dragging={dragging ? 'true' : 'false'}
						data-hover-option={hoverOption ?? ''}
						data-drag-threshold={DRAG_THRESHOLD_PX}
					>
						<div class="me-scene scene-A" aria-hidden="true">
							<span class="a-wall"></span>
							<span class="a-sunbeam a-sunbeam-1"></span>
							<span class="a-sunbeam a-sunbeam-2"></span>
							<span class="a-bunting"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
							<span class="a-window">
								<span class="a-sky">
									<i class="a-sun"></i>
									<i class="a-cloud a-cloud-1"></i>
									<i class="a-cloud a-cloud-2"></i>
									<i class="a-hill"></i>
								</span>
								<span class="a-mullion a-mullion-v"></span>
								<span class="a-mullion a-mullion-h"></span>
							</span>
							<span class="a-pot"><i></i><i></i><i></i><i></i><i></i></span>
							<span class="a-sill"></span>
							<span class="a-shelf">
								<i class="a-book a-book-1"></i><i class="a-book a-book-2"></i>
								<i class="a-book a-book-3"></i><i class="a-book a-book-4"></i>
								<i class="a-jar"></i>
								<i class="a-bracket a-bracket-l"></i><i class="a-bracket a-bracket-r"></i>
							</span>
							<span class="a-lamp">
								<i class="a-lamp-cord"></i><i class="a-lamp-shade"></i><i class="a-lamp-glow"></i>
							</span>
							<span class="a-table"><i class="a-lace"></i><i class="a-cloth"></i></span>
							<span class="a-mug">
								<i class="a-mug-handle"></i><i class="a-mug-coffee"></i>
								<i class="a-steam a-steam-1"></i><i class="a-steam a-steam-2"></i>
								<i class="a-steam a-steam-3"></i>
							</span>
							<span class="a-jam"><i class="a-jam-lid"></i><i class="a-jam-label"></i></span>
							<span class="a-spoon"></span>
							<span class="a-cookie a-cookie-1"></span><span class="a-cookie a-cookie-2"></span>
						</div>
						<div
							class="me-bunny bunny-A"
							class:hop={correct}
							class:dip={wrongActive}
							aria-hidden="true"
						>
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="me-card-zone zone-A">
							<span class="a-easel" aria-hidden="true">
								<i class="a-easel-leg a-easel-leg-l"></i>
								<i class="a-easel-leg a-easel-leg-r"></i>
								<i class="a-easel-ledge"></i>
							</span>
							<div
								class="me-drag-card card-A"
								class:dragging
								class:good={correct}
								class:wrong={wrongActive}
								bind:this={cardEl}
								style={cardStyle}
								aria-hidden="true"
								data-drag-card="A"
								data-dragging={dragging ? 'true' : 'false'}
								data-scene={current.scene}
								onpointerdown={cardPointerDown}
								onpointermove={cardPointerMove}
								onpointerup={cardPointerUp}
								onpointercancel={cardPointerCancel}
							>
								<span class="a-tape"></span>
								<span class="me-card-art">
									<BatchSceneArt game="morning-evening" scene={current.scene} />
								</span>
								<span class="a-card-caption" aria-hidden="true"><i></i><i></i><i></i></span>
								<span class="me-card-grip" aria-hidden="true"><i></i><i></i><i></i></span>
							</div>
						</div>
						<div class="me-trays trays-A" role="group" aria-label={m.morneve_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && option === current.answer}
								{@const bad = wrongActive && option === picked}
								{@const over = dragging && hoverOption === option}
								{@const hinted =
									stage === 2 && option === current.answer && !correct && !wrongActive}
								<button
									type="button"
									class="me-tray tray-A tray-{option === 'morning' ? 'am' : 'pm'}"
									class:good={chosen}
									class:wrong={bad}
									class:over
									class:hint={hinted}
									data-option={option}
									data-index={index}
									data-side={option === 'morning' ? 'am' : 'pm'}
									data-kind="felt-tray"
									data-hover={hoverOption === option ? 'true' : 'false'}
									data-hint={hinted ? 'true' : 'false'}
									aria-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="me-tray-stitch" aria-hidden="true"></span>
									<span
										class="me-tray-ico ico-{option === 'morning' ? 'sun' : 'moon'}"
										aria-hidden="true"
									></span>
									<span class="me-tray-art" aria-hidden="true">
										<BatchSceneArt game="morning-evening" scene={optionScene(option)} />
									</span>
									<span class="me-label">{labelFor(option)}</span>
									{#if chosen}
										<span class="me-check" aria-hidden="true">✓</span>
										{#if !reduced}{@render sparks()}{/if}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/key}

				<p
					class="feedback me-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box me-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.morneve_tray_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="me-wrap" class:reduced>
				<div
					class="me-stage me-done stage-A"
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-board={MORNING_EVENING_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}<Confetti />{/if}
					<div class="win me-win">
						<div class="me-win-art" aria-hidden="true">
							{#each WIN_FRUITS as item (item.fruit)}
								<span class="me-win-cue"><FruitArt fruit={item.fruit} i={item.i} /></span>
							{/each}
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="me-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_MORNING_EVENING_LEVEL}
							<p class="me-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_MORNING_EVENING_LEVEL}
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
			<p class="me-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.me-title {
		margin: 0;
		font-size: 1.8rem;
	}

	.me-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.me-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.me-helper {
		margin: 0.4rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		border: 1.5px solid rgb(240, 220, 184);
		color: rgb(122, 74, 18);
		font-size: 0.9rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.me-pips {
		margin: 0.5rem 0 0.55rem;
		gap: 0.55rem;
	}

	.me-pips .me-pip {
		width: 1.2rem;
		height: 1.2rem;
		border-width: 2px;
		border-color: #dcc39b;
		background-color: rgb(234, 217, 189);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.me-pips .me-pip.full {
		background-color: #f5a623;
		border-color: #f5a623;
		transform: scale(1.12);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.22),
			inset 0 0 0 1.5px rgba(255, 255, 255, 0.55);
	}

	.me-feedback {
		margin: 0.4rem 0 0.1rem;
	}

	.me-hint {
		margin-top: 0.75rem;
	}

	/* ── Shared stage + interaction primitives ───────────────────────────── */
	.me-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
	}

	.me-stage[data-phase='done'] {
		padding: 0.5rem;
	}

	.stage-A[data-phase='done'] {
		background: linear-gradient(180deg, #ffe7bd, #f7c98c);
		border-color: #d9a870;
	}

	.me-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.me-card-zone {
		position: relative;
		z-index: 5;
		display: grid;
		place-items: center;
	}

	.me-bunny {
		position: absolute;
		z-index: 3;
		pointer-events: none;
	}

	.me-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.me-bunny.hop {
		animation: me-bunny-hop 740ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.me-bunny.dip {
		animation: me-bunny-dip 520ms ease-in-out both;
	}

	@keyframes me-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		32% {
			transform: translateY(-0.85rem) rotate(-5deg) scale(1.04);
		}
		62% {
			transform: translateY(0) rotate(4deg) scale(0.98);
		}
		82% {
			transform: translateY(-0.32rem) rotate(-2deg);
		}
	}

	@keyframes me-bunny-dip {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(0.18rem) rotate(-5deg);
		}
		70% {
			transform: translateY(0.1rem) rotate(4deg);
		}
	}

	/* Draggable routine card */
	.me-drag-card {
		position: relative;
		z-index: 2;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		cursor: grab;
		will-change: transform;
		transition:
			transform 240ms cubic-bezier(0.2, 1.5, 0.45, 1),
			box-shadow 200ms ease,
			filter 200ms ease;
	}

	.me-drag-card.dragging {
		z-index: 9;
		cursor: grabbing;
		transition:
			box-shadow 140ms ease,
			filter 140ms ease;
	}

	.me-card-art {
		display: block;
		overflow: hidden;
		position: relative;
	}

	.me-card-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.me-card-grip {
		position: absolute;
		left: 50%;
		bottom: -0.4rem;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.16rem 0.36rem;
		border-radius: 999px;
		border: 1.5px solid #e6d3b4;
		background: #fffdf7;
		box-shadow: 0 0.12rem 0.2rem rgba(70, 40, 10, 0.2);
		z-index: 3;
	}

	.me-card-grip i {
		display: block;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #d9b98c;
	}

	.me-card-grip i:nth-child(2) {
		width: 0.34rem;
		height: 0.34rem;
		background: #f5a623;
	}

	/* Trays (shared base) */
	.me-trays {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		margin: 0 auto;
		align-items: stretch;
	}

	.me-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-width: 0;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 190ms cubic-bezier(0.3, 1.4, 0.5, 1),
			box-shadow 190ms ease,
			border-color 190ms ease,
			filter 190ms ease;
	}

	.me-tray:disabled {
		cursor: default;
		opacity: 1;
	}

	.me-tray:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.me-tray-art {
		display: block;
		overflow: hidden;
		flex: none;
		transition: transform 190ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.me-tray-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		display: block;
	}

	.me-label {
		font-weight: 800;
		line-height: 1.12;
		text-align: center;
	}

	.me-tray-ico {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		pointer-events: none;
	}

	.ico-sun {
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 0.45rem rgba(255, 190, 70, 0.75);
	}

	.ico-sun::before,
	.ico-sun::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.62rem;
		height: 0.15rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent 0 17%, #f5a623 17% 83%, transparent 83% 100%);
		transform: translate(-50%, -50%);
	}

	.ico-sun::after {
		transform: translate(-50%, -50%) rotate(90deg);
	}

	.ico-moon {
		background: transparent;
		width: 1.1rem;
		height: 1.1rem;
		box-shadow: inset -0.32rem 0.08rem 0 0 #ffe9b0;
		transform: rotate(-18deg);
		filter: drop-shadow(0 0 0.28rem rgba(255, 230, 170, 0.7));
	}

	/* Sparks */
	.me-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 6;
		pointer-events: none;
	}

	.me-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: me-spark-fly 700ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.me-spark:nth-child(2n) {
		background: #ffd166;
	}

	.me-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.me-spark:nth-child(4n) {
		width: 0.42rem;
		height: 0.42rem;
		background: #ffb347;
	}

	@keyframes me-spark-fly {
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

	/* ── A — Sunny kitchen toss ───────────────────────────────────────────── */
	.stage-A {
		background: linear-gradient(180deg, #ffe9c4 0%, #ffdfae 46%, #d9a363 46.1%, #c4894c 100%);
		border-color: #d9a870;
		padding: 0.55rem 0.7rem 0.95rem;
	}

	.a-wall {
		position: absolute;
		inset: 0 0 42% 0;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.24) 0 2px, transparent 2px 2.3rem),
			linear-gradient(180deg, #ffe8bf 0%, #ffe0ac 58%, #f8cc91 100%);
	}

	.a-sunbeam {
		position: absolute;
		top: 0.2rem;
		left: 5.4rem;
		width: 6.4rem;
		height: 56%;
		background: linear-gradient(180deg, rgba(255, 250, 214, 0.62), rgba(255, 250, 214, 0));
		clip-path: polygon(16% 0, 62% 0, 100% 100%, 0 78%);
		transform-origin: 50% 0;
		animation: a-beam-breathe 5.6s ease-in-out infinite;
	}

	.a-sunbeam-2 {
		left: 8.6rem;
		width: 4.4rem;
		opacity: 0.65;
		animation-delay: -2.4s;
	}

	@keyframes a-beam-breathe {
		0%,
		100% {
			opacity: 0.45;
			transform: translateX(0) skewX(0deg);
		}
		50% {
			opacity: 0.85;
			transform: translateX(0.25rem) skewX(-2deg);
		}
	}

	.a-window {
		position: absolute;
		top: 1.05rem;
		left: 1.05rem;
		width: 8rem;
		height: 5.8rem;
		border-radius: 0.8rem 0.8rem 0.45rem 0.45rem;
		border: 0.36rem solid #b97c42;
		background: #bfe4ff;
		overflow: hidden;
		box-shadow:
			0 0.3rem 0 #8f5b28,
			inset 0 0 0 0.12rem rgba(255, 255, 255, 0.6),
			0 0.55rem 1rem rgba(120, 75, 25, 0.24);
	}

	.a-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0fb 0%, #cdeeff 55%, #f3fbff 100%);
	}

	.a-sun {
		position: absolute;
		top: 0.42rem;
		left: 0.58rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.9rem rgba(255, 210, 74, 0.7);
		animation: a-sun-pulse 3.8s ease-in-out infinite;
	}

	@keyframes a-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 0.8rem rgba(255, 210, 74, 0.55);
		}
		50% {
			transform: scale(1.08);
			box-shadow: 0 0 1.25rem rgba(255, 210, 74, 0.85);
		}
	}

	.a-cloud {
		position: absolute;
		width: 2.1rem;
		height: 0.6rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			0.62rem 0.16rem 0 -0.08rem #ffffff,
			-0.52rem 0.18rem 0 -0.1rem #ffffff;
		animation: a-cloud-drift 9s ease-in-out infinite alternate;
	}

	.a-cloud-1 {
		top: 1rem;
		right: 0.9rem;
	}

	.a-cloud-2 {
		top: 2.4rem;
		left: 3.3rem;
		width: 1.6rem;
		height: 0.46rem;
		opacity: 0.85;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	@keyframes a-cloud-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	.a-hill {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: 0;
		height: 1.3rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: linear-gradient(180deg, #a8d88f, #86c46c);
	}

	.a-mullion {
		position: absolute;
		background: #b97c42;
		box-shadow: 0 0 0 1px rgba(143, 91, 40, 0.35);
	}

	.a-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.a-mullion-h {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.22rem;
		transform: translateY(-50%);
	}

	.a-pot {
		position: absolute;
		top: 4.55rem;
		left: 6.85rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 2;
	}

	.a-pot::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.45rem;
		height: 1rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #f08a5d, #d4603c);
		border-radius: 0.18rem 0.18rem 0.5rem 0.5rem;
		border: 2px solid #fff7e8;
		box-shadow: 0 0.16rem 0.25rem rgba(100, 55, 20, 0.25);
	}

	.a-pot i {
		position: absolute;
		left: 50%;
		bottom: 0.88rem;
		width: 0.5rem;
		height: 1.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8fd17f, #4f9a52);
		transform-origin: 50% 100%;
		animation: a-leaf-sway 4.2s ease-in-out infinite;
	}

	.a-pot i:nth-child(1) {
		transform: translateX(-50%) rotate(-52deg);
		animation-delay: -0.4s;
	}

	.a-pot i:nth-child(2) {
		transform: translateX(-50%) rotate(-27deg);
		background: linear-gradient(180deg, #a2dd90, #5da85f);
		animation-delay: -1.2s;
	}

	.a-pot i:nth-child(3) {
		height: 1.45rem;
		transform: translateX(-50%) rotate(0deg);
		z-index: 1;
		animation-delay: -2s;
	}

	.a-pot i:nth-child(4) {
		transform: translateX(-50%) rotate(27deg);
		background: linear-gradient(180deg, #a2dd90, #5da85f);
		animation-delay: -2.8s;
	}

	.a-pot i:nth-child(5) {
		transform: translateX(-50%) rotate(52deg);
		animation-delay: -3.4s;
	}

	@keyframes a-leaf-sway {
		0%,
		100% {
			opacity: 0.92;
			filter: brightness(1);
		}
		50% {
			opacity: 1;
			filter: brightness(1.12);
		}
	}

	.a-sill {
		position: absolute;
		top: 7.08rem;
		left: 0.62rem;
		width: 8.86rem;
		height: 0.46rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow:
			0 0.2rem 0 #8f5b28,
			0 0.36rem 0.45rem rgba(100, 60, 20, 0.22);
		z-index: 1;
	}

	.a-shelf {
		position: absolute;
		top: 1.55rem;
		right: 1rem;
		width: 6.3rem;
		height: 2.7rem;
		display: flex;
		align-items: flex-end;
		gap: 0.16rem;
		padding: 0 0.42rem 0.32rem;
		border-bottom: 0.34rem solid #b97c42;
		box-shadow:
			0 0.24rem 0 #8f5b28,
			0 0.5rem 0.75rem rgba(120, 75, 25, 0.22);
	}

	.a-book {
		display: block;
		width: 0.84rem;
		border-radius: 0.16rem 0.16rem 0.06rem 0.06rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #ef7d70, #d05a50);
		box-shadow: inset -0.16rem 0 0 rgba(80, 30, 20, 0.16);
	}

	.a-book-1 {
		height: 1.8rem;
	}

	.a-book-2 {
		height: 2.15rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #7cbdf0, #4a92cf);
	}

	.a-book-3 {
		height: 1.5rem;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #8fd1a8, #5aa985);
	}

	.a-book-4 {
		height: 1.95rem;
		transform: rotate(-8deg);
		transform-origin: 50% 100%;
		background:
			linear-gradient(
				180deg,
				transparent 0 14%,
				rgba(255, 255, 255, 0.45) 14% 20%,
				transparent 20%
			),
			linear-gradient(180deg, #f8cf72, #e4a62f);
	}

	.a-jar {
		display: block;
		position: relative;
		width: 1.05rem;
		height: 1.32rem;
		margin-left: 0.24rem;
		border-radius: 0.34rem 0.34rem 0.3rem 0.3rem;
		border: 2px solid rgba(165, 115, 65, 0.65);
		background:
			radial-gradient(circle at 34% 62%, #e4574f 0 0.11rem, transparent 0.13rem),
			radial-gradient(circle at 66% 48%, #f5a623 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 62% 76%, #e4574f 0 0.1rem, transparent 0.12rem),
			rgba(255, 255, 255, 0.62);
		box-shadow: inset 0.16rem 0 0 rgba(255, 255, 255, 0.4);
	}

	.a-jar::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.98rem;
		height: 0.28rem;
		transform: translateX(-50%);
		border-radius: 0.14rem;
		background: #c58a4d;
	}

	.a-bracket {
		position: absolute;
		bottom: -0.86rem;
		width: 0.26rem;
		height: 0.62rem;
		background: #a86d34;
		border-radius: 0 0 0.14rem 0.14rem;
		transform-origin: 50% 0;
	}

	.a-bracket-l {
		left: 0.55rem;
		transform: rotate(24deg);
	}

	.a-bracket-r {
		right: 0.55rem;
		transform: rotate(-24deg);
	}

	.a-bunting {
		position: absolute;
		top: 0.22rem;
		left: 9.7rem;
		right: 8.1rem;
		height: 1.45rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 1;
	}

	.a-bunting::before {
		content: '';
		position: absolute;
		left: -0.5rem;
		right: -0.5rem;
		top: 0.05rem;
		height: 0.8rem;
		border-bottom: 2px solid rgba(150, 100, 55, 0.5);
		border-radius: 0 0 50% 50% / 100% 100%;
	}

	.a-bunting i {
		display: block;
		width: 0.74rem;
		height: 0.86rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: a-flag-sway 3.4s ease-in-out infinite;
	}

	.a-bunting i:nth-child(1) {
		margin-top: 0.24rem;
		animation-delay: -0.2s;
	}

	.a-bunting i:nth-child(2) {
		margin-top: 0.56rem;
		background: #f5a623;
		animation-delay: -0.7s;
	}

	.a-bunting i:nth-child(3) {
		margin-top: 0.78rem;
		background: #6bbf7a;
		animation-delay: -1.2s;
	}

	.a-bunting i:nth-child(4) {
		margin-top: 0.88rem;
		background: #5aa9e6;
		animation-delay: -1.7s;
	}

	.a-bunting i:nth-child(5) {
		margin-top: 0.78rem;
		background: #9b7ed9;
		animation-delay: -2.2s;
	}

	.a-bunting i:nth-child(6) {
		margin-top: 0.56rem;
		background: #f5a623;
		animation-delay: -2.7s;
	}

	.a-bunting i:nth-child(7) {
		margin-top: 0.24rem;
		background: #e4574f;
		animation-delay: -3.2s;
	}

	@keyframes a-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.a-lamp {
		position: absolute;
		top: 0;
		left: 50%;
		width: 5.2rem;
		height: 4.6rem;
		transform: translateX(-50%);
		z-index: 1;
	}

	.a-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.2rem;
		background: #8f5b28;
		transform: translateX(-50%);
	}

	.a-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1.08rem;
		width: 4.1rem;
		height: 1.85rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffe08e 0%, #f9bd4b 45%, #f0962a 100%);
		clip-path: polygon(24% 0, 76% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 0.14rem 0 #c4841a);
	}

	.a-lamp-shade::after {
		content: '';
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 0.06rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #c4841a;
	}

	.a-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.9rem;
		width: 9rem;
		height: 5.4rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 10%, rgba(255, 226, 140, 0.62), transparent 66%);
		animation: a-lamp-breathe 4.4s ease-in-out infinite;
	}

	@keyframes a-lamp-breathe {
		0%,
		100% {
			opacity: 0.62;
		}
		50% {
			opacity: 1;
		}
	}

	.a-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		bottom: 0;
		background: linear-gradient(180deg, #d39a5d 0, #c4894c 0.4rem, #a9723c 0.45rem, #94612f 100%);
	}

	.a-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(217, 99, 78, 0.24) 0 1.45rem,
				transparent 1.45rem 2.9rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(217, 99, 78, 0.22) 0 1.45rem,
				transparent 1.45rem 2.9rem
			),
			linear-gradient(180deg, #fdeacb 0%, #f8dcb0 46%, #efc98f 100%);
		box-shadow: inset 0 0.4rem 0.6rem rgba(255, 255, 255, 0.35);
	}

	.a-lace {
		position: absolute;
		top: 0.42rem;
		left: 0;
		right: 0;
		height: 0.62rem;
		z-index: 1;
		background: radial-gradient(circle at 0.5rem 0, #fff8ea 0 0.42rem, transparent 0.45rem) repeat-x;
		background-size: 1rem 0.62rem;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(110, 65, 25, 0.25));
	}

	.a-mug {
		position: absolute;
		top: 54%;
		left: 1.05rem;
		width: 2.25rem;
		height: 2.45rem;
		z-index: 2;
		border-radius: 0.28rem 0.28rem 0.65rem 0.65rem;
		border: 3px solid #b97c42;
		background: linear-gradient(90deg, #fffdf7 0%, #f6e7cc 62%, #e8d2ac 100%);
		box-shadow:
			inset -0.3rem 0 0 rgba(190, 150, 95, 0.28),
			0 0.28rem 0 rgba(120, 70, 30, 0.28),
			0 0.42rem 0.55rem rgba(90, 55, 20, 0.2);
	}

	.a-mug-handle {
		position: absolute;
		right: -0.82rem;
		top: 0.5rem;
		width: 0.86rem;
		height: 1.05rem;
		border: 0.24rem solid #b97c42;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.a-mug-coffee {
		position: absolute;
		top: 0.24rem;
		left: 0.28rem;
		right: 0.28rem;
		height: 0.34rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 40%, #a9713f, #6f421f);
	}

	.a-steam {
		position: absolute;
		bottom: calc(100% + 0.05rem);
		width: 0.17rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.9);
		filter: blur(0.6px);
		animation: a-steam-rise 2.8s ease-in-out infinite;
	}

	.a-steam-1 {
		left: 0.42rem;
	}

	.a-steam-2 {
		left: 0.95rem;
		height: 1.15rem;
		animation-delay: -0.9s;
	}

	.a-steam-3 {
		left: 1.45rem;
		height: 0.8rem;
		animation-delay: -1.7s;
	}

	@keyframes a-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scaleX(0.8);
		}
		35% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.05rem) translateX(0.14rem) scaleX(1.15);
		}
	}

	.a-jam {
		position: absolute;
		top: 54%;
		right: 1.35rem;
		width: 1.95rem;
		height: 1.95rem;
		z-index: 2;
		border-radius: 0.4rem 0.4rem 0.68rem 0.68rem;
		border: 3px solid #fffdf7;
		background:
			linear-gradient(180deg, transparent 0 72%, rgba(120, 30, 30, 0.25) 72% 100%),
			linear-gradient(180deg, #ff9a86, #e4574f);
		box-shadow:
			inset 0.24rem 0 0 rgba(255, 255, 255, 0.28),
			0 0.28rem 0 rgba(120, 70, 30, 0.28),
			0 0.42rem 0.55rem rgba(90, 55, 20, 0.2);
	}

	.a-jam-lid {
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.42rem;
		height: 0.5rem;
		border-radius: 0.24rem;
		background: linear-gradient(180deg, #fbe6bd, #e6bd86);
		border: 2px solid #b97c42;
	}

	.a-jam-label {
		position: absolute;
		left: 16%;
		right: 16%;
		top: 38%;
		height: 0.74rem;
		border-radius: 0.24rem;
		background: #fff7e8;
		box-shadow: inset 0 -0.2rem 0 #f5a623;
	}

	.a-spoon {
		position: absolute;
		top: 55%;
		left: 5.1rem;
		width: 2.5rem;
		height: 0.3rem;
		z-index: 2;
		border-radius: 999px;
		background: linear-gradient(180deg, #f7f3ea, #b6ad9c);
		box-shadow: 0 0.14rem 0.2rem rgba(90, 55, 25, 0.25);
		transform: rotate(22deg);
	}

	.a-spoon::before {
		content: '';
		position: absolute;
		left: -0.4rem;
		top: -0.13rem;
		width: 0.8rem;
		height: 0.55rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fbf8f0, #c9c0ad);
	}

	.a-cookie {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 34% 38%, #6f421f 0 0.1rem, transparent 0.12rem),
			radial-gradient(circle at 66% 60%, #6f421f 0 0.09rem, transparent 0.11rem),
			radial-gradient(circle at 42% 72%, #6f421f 0 0.08rem, transparent 0.1rem),
			radial-gradient(circle at 40% 30%, #f3cc8a, #d9a05c 70%, #b97c42);
		box-shadow: 0 0.16rem 0.25rem rgba(90, 55, 20, 0.28);
		transform: rotate(-12deg);
	}

	.a-cookie-1 {
		right: 4.4rem;
		top: 54.5%;
	}

	.a-cookie-2 {
		right: 5.35rem;
		top: 54.2%;
		width: 0.86rem;
		height: 0.86rem;
		transform: rotate(28deg);
	}

	.bunny-A {
		left: 17%;
		bottom: 43%;
		width: 4.1rem;
		height: 4.1rem;
		filter: drop-shadow(0 0.26rem 0.28rem rgba(95, 58, 22, 0.28));
	}

	.zone-A {
		margin: 3.5rem auto 0.95rem;
	}

	.a-easel {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.a-easel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 4%;
		width: 4.4rem;
		height: 0.3rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow: 0 0.14rem 0.2rem rgba(85, 50, 15, 0.24);
		transform: translateX(-50%);
	}

	.a-easel-leg {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 0.32rem;
		height: 52%;
		border-radius: 0.16rem;
		background: linear-gradient(90deg, #e2b172, #b97c42 70%, #9a662f);
		box-shadow: 0.08rem 0.1rem 0.18rem rgba(85, 50, 15, 0.25);
		transform-origin: 50% 0;
	}

	.a-easel-leg-l {
		transform: translateX(-300%) rotate(19deg);
	}

	.a-easel-leg-r {
		transform: translateX(200%) rotate(-19deg);
	}

	.a-easel-ledge {
		position: absolute;
		left: 50%;
		top: calc(100% + 0.5rem);
		width: 7.7rem;
		height: 0.4rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #e2b172, #b97c42);
		box-shadow:
			0 0.18rem 0 #8f5b28,
			0 0.3rem 0.42rem rgba(85, 50, 15, 0.28);
		transform: translateX(-50%);
	}

	.card-A {
		--rest-transform: rotate(-1.6deg);
		width: fit-content;
		padding: 0.42rem 0.42rem 0.44rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bb;
		background: linear-gradient(180deg, #fffefb, #fff5e4);
		box-shadow:
			0 0.4rem 0 #cfa66f,
			0 0.72rem 1.15rem rgba(85, 48, 12, 0.32),
			inset 0 0 0 0.14rem #ffffff;
		transform: rotate(-1.6deg);
	}

	.card-A:hover:not(.dragging):not(.good):not(.wrong) {
		transform: translateY(-0.22rem) rotate(0.8deg);
		box-shadow:
			0 0.52rem 0 #cfa66f,
			0 0.95rem 1.4rem rgba(85, 48, 12, 0.34),
			inset 0 0 0 0.14rem #ffffff;
	}

	.card-A.dragging {
		transform: translate(var(--drag-x), var(--drag-y)) rotate(-3deg) scale(1.07);
		box-shadow:
			0 1.1rem 1.7rem rgba(60, 30, 5, 0.42),
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			inset 0 0 0 0.14rem #ffffff;
	}

	.card-A.good {
		animation: a-card-tuck 820ms cubic-bezier(0.3, 1.2, 0.5, 1) both;
	}

	.card-A.wrong {
		animation: a-card-shake 460ms ease-in-out 1;
	}

	@keyframes a-card-tuck {
		0% {
			transform: translate(0, 0) rotate(-1.6deg) scale(1);
			opacity: 1;
		}
		45% {
			transform: translate(calc(var(--tuck-x) * 0.55), calc(var(--tuck-y) * 0.42)) rotate(5deg)
				scale(0.93);
			opacity: 1;
		}
		100% {
			transform: translate(var(--tuck-x), var(--tuck-y)) rotate(-4deg) scale(0.66);
			opacity: 0.86;
		}
	}

	@keyframes a-card-shake {
		0%,
		100% {
			transform: rotate(-1.6deg);
		}
		22% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		68% {
			transform: translateX(-0.18rem) rotate(-2.5deg);
		}
		85% {
			transform: translateX(0.12rem) rotate(1.5deg);
		}
	}

	.card-A .me-card-art {
		width: 5.3rem;
		height: 5.3rem;
		border-radius: 0.72rem;
		background: #ffe9c9;
		box-shadow: inset 0 0 0 1px rgba(140, 95, 45, 0.18);
	}

	.a-tape {
		position: absolute;
		top: -0.58rem;
		left: 50%;
		width: 2.7rem;
		height: 0.82rem;
		border-radius: 0.12rem;
		background:
			repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.32) 0 4px, transparent 4px 8px),
			#f6c97e;
		box-shadow: 0 1px 2px rgba(90, 50, 10, 0.18);
		transform: translateX(-50%) rotate(-3deg);
		z-index: 4;
	}

	.a-card-caption {
		display: flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.26rem 0.24rem 0.02rem;
	}

	.a-card-caption i {
		display: block;
		height: 0.24rem;
		border-radius: 999px;
		background: #ebd9bc;
	}

	.a-card-caption i:nth-child(1) {
		width: 1.25rem;
	}

	.a-card-caption i:nth-child(2) {
		width: 0.8rem;
	}

	.a-card-caption i:nth-child(3) {
		width: 0.46rem;
		background: #f5c47a;
	}

	.trays-A {
		gap: 0.85rem;
		max-width: 26.5rem;
	}

	.tray-A {
		gap: 0.16rem;
		min-height: 6.85rem;
		padding: 0.52rem 0.55rem 0.56rem;
		border-radius: 1.3rem;
		border: 2.5px solid #e2a45a;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.55), transparent 62%),
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.16) 0 0.42rem,
				rgba(255, 255, 255, 0) 0.42rem 0.84rem
			),
			linear-gradient(180deg, #ffe7b8 0%, #f6c680 58%, #eda956 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.22),
			inset 0 -0.2rem 0.35rem rgba(150, 85, 20, 0.16),
			0 0.35rem 0 #c98a45,
			0 0.6rem 0.85rem rgba(85, 48, 12, 0.25);
	}

	.tray-A.tray-pm {
		border-color: #8a84c9;
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 255, 255, 0.22), transparent 62%),
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.07) 0 0.42rem,
				rgba(255, 255, 255, 0) 0.42rem 0.84rem
			),
			linear-gradient(180deg, #6a63a8 0%, #4f488a 55%, #3b3470 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(20, 15, 60, 0.35),
			inset 0 -0.2rem 0.35rem rgba(20, 15, 60, 0.3),
			0 0.35rem 0 #2a2456,
			0 0.6rem 0.85rem rgba(30, 22, 70, 0.34);
	}

	.tray-A .me-tray-stitch {
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.98rem;
		border: 2px dashed rgba(180, 100, 30, 0.48);
		pointer-events: none;
	}

	.tray-A.tray-pm .me-tray-stitch {
		border-color: rgba(225, 215, 255, 0.42);
	}

	.tray-A .me-tray-ico {
		top: 0.72rem;
		right: 0.8rem;
	}

	.tray-A .me-tray-art {
		width: 3.05rem;
		height: 3.05rem;
		border-radius: 50%;
		border: 3px solid #fffaf0;
		box-shadow:
			0 0.2rem 0.4rem rgba(60, 30, 10, 0.28),
			0 0 0 0.18rem rgba(255, 255, 255, 0.28);
	}

	.tray-A .me-label {
		margin-top: 0.18rem;
		font-size: 1.2rem;
		color: var(--ink);
	}

	.tray-A.tray-pm .me-label {
		color: #fff7ec;
		text-shadow: 0 1px 0 rgba(20, 12, 50, 0.45);
	}

	@media (hover: hover) {
		.tray-A:hover:not(:disabled) {
			transform: translateY(-0.22rem) scale(1.015);
			border-color: #f5a623;
		}

		.tray-A.tray-pm:hover:not(:disabled) {
			border-color: #b9b2f2;
		}
	}

	.tray-A.over {
		transform: translateY(-0.32rem) scale(1.045);
		border-color: #f5a623;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.2),
			0 0 0 0.22rem #f5a623,
			0 0 1.4rem rgba(245, 177, 70, 0.9),
			0 0.52rem 0 #c98a45,
			0 0.75rem 1rem rgba(85, 48, 12, 0.28);
	}

	.tray-A.tray-pm.over {
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(20, 15, 60, 0.3),
			0 0 0 0.22rem #ffd166,
			0 0 1.5rem rgba(255, 196, 100, 0.85),
			0 0.52rem 0 #2a2456,
			0 0.75rem 1rem rgba(20, 14, 55, 0.4);
	}

	.tray-A.over .me-tray-stitch {
		border-color: #fffdf7;
		animation: a-stitch-blink 0.55s ease-in-out infinite alternate;
	}

	.tray-A.over .me-tray-art {
		transform: scale(1.09) rotate(-3deg);
	}

	@keyframes a-stitch-blink {
		from {
			opacity: 0.45;
		}
		to {
			opacity: 1;
		}
	}

	.tray-A.good {
		z-index: 6;
		border-color: #5fae62;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.18),
			0 0 0 0.28rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(245, 177, 70, 0.62),
			0 0.5rem 0.9rem rgba(60, 30, 10, 0.3);
		animation: a-tray-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tray-A.wrong {
		z-index: 6;
		border-color: #ffd9d4;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(120, 50, 20, 0.16),
			0 0 0 0.26rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.5rem 0.9rem rgba(60, 30, 10, 0.28);
		animation: a-tray-wobble 440ms ease-in-out 1;
	}

	.tray-A.hint {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(150, 85, 20, 0.18),
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(93, 168, 95, 0.55),
			0 0 1.3rem rgba(245, 166, 35, 0.6),
			0 0.35rem 0 #c98a45,
			0 0.6rem 0.85rem rgba(85, 48, 12, 0.25);
		animation: a-tray-hint 1s ease-in-out infinite;
	}

	.tray-A.tray-pm.hint {
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(20, 15, 60, 0.3),
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(93, 168, 95, 0.55),
			0 0 1.4rem rgba(245, 166, 35, 0.65),
			0 0.35rem 0 #2a2456,
			0 0.6rem 0.85rem rgba(20, 14, 55, 0.36);
	}

	.me-check {
		position: absolute;
		top: -0.55rem;
		left: -0.45rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		background: #5fae62;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(40, 90, 40, 0.3);
		pointer-events: none;
		animation: a-check-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes a-check-pop {
		from {
			opacity: 0;
			transform: scale(0.45) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes a-tray-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		36% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.2deg);
		}
		68% {
			transform: translateY(0.08rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.025);
		}
	}

	@keyframes a-tray-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-2.5deg);
		}
		42% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		62% {
			transform: translateX(-0.22rem) rotate(-1.8deg);
		}
		82% {
			transform: translateX(0.15rem) rotate(1.2deg);
		}
	}

	@keyframes a-tray-hint {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.me-done {
		margin-top: 0.55rem;
	}

	.me-win {
		position: relative;
		z-index: 5;
		text-align: center;
		padding: 1.05rem 0.8rem 1.25rem;
		border-radius: 1.3rem;
		border: 2px solid #efdcc0;
		background: #fffaf0;
		box-shadow: inset 0 0 0 0.3rem rgba(255, 255, 255, 0.65);
	}

	.me-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.15rem;
		background: rgb(255, 250, 240);
	}

	.me-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.me-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.me-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.me-win-stars span:nth-child(1) {
		transform: translateY(1px) rotate(-10deg);
	}

	.me-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(8deg);
	}

	.me-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-6deg);
	}

	.me-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.me-win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	.me-win .cheer {
		color: var(--coral);
		font-size: 1.3rem;
		font-weight: 800;
	}

	.me-win .me-finish {
		color: var(--ink);
		font-weight: 700;
	}

	.me-win .actions {
		display: flex;
		justify-content: center;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin-top: 1.1rem;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.me-title {
			font-size: 1.55rem;
		}

		.me-prompt {
			font-size: 1.38rem;
		}

		.me-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.me-stage {
			border-radius: 1.2rem;
		}

		.stage-A {
			padding: 0.4rem 0.45rem 0.72rem;
		}

		.a-window {
			top: 0.75rem;
			left: 0.65rem;
			width: 4.7rem;
			height: 3.7rem;
			border-width: 0.28rem;
			border-radius: 0.62rem;
		}

		.a-sun {
			top: 0.3rem;
			left: 0.4rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.a-cloud-1 {
			top: 0.7rem;
			right: 0.5rem;
			width: 1.4rem;
			height: 0.42rem;
		}

		.a-cloud-2 {
			top: 1.7rem;
			left: 2.2rem;
			width: 1.2rem;
			height: 0.36rem;
		}

		.a-hill {
			height: 0.85rem;
		}

		.a-pot {
			top: 3.05rem;
			left: 3.95rem;
			width: 1.35rem;
			height: 1.45rem;
		}

		.a-pot::before {
			width: 1.1rem;
			height: 0.76rem;
		}

		.a-pot i {
			bottom: 0.68rem;
			height: 0.86rem;
			width: 0.4rem;
		}

		.a-pot i:nth-child(3) {
			height: 1.08rem;
		}

		.a-sill {
			top: 4.42rem;
			left: 0.35rem;
			width: 5.3rem;
			height: 0.34rem;
		}

		.a-shelf {
			top: 1.1rem;
			right: 0.7rem;
			width: 4.4rem;
			height: 2.1rem;
			gap: 0.12rem;
			padding: 0 0.3rem 0.24rem;
		}

		.a-book {
			width: 0.62rem;
		}

		.a-book-1 {
			height: 1.35rem;
		}

		.a-book-2 {
			height: 1.65rem;
		}

		.a-book-3 {
			height: 1.1rem;
		}

		.a-book-4 {
			height: 1.45rem;
		}

		.a-jar {
			width: 0.82rem;
			height: 1.02rem;
			margin-left: 0.14rem;
		}

		.a-bunting {
			display: none;
		}

		.a-lamp {
			display: none;
		}

		.bunny-A {
			left: 6%;
			bottom: 45%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.a-mug,
		.a-jam,
		.a-spoon,
		.a-cookie {
			display: none;
		}

		.zone-A {
			margin: 2.55rem auto 0.8rem;
		}

		.a-easel-ledge {
			width: 6.4rem;
			height: 0.34rem;
		}

		.card-A {
			padding: 0.34rem 0.34rem 0.36rem;
			border-radius: 0.9rem;
		}

		.card-A .me-card-art {
			width: 4.15rem;
			height: 4.15rem;
			border-radius: 0.6rem;
		}

		.a-card-caption {
			padding: 0.2rem 0.18rem 0.02rem;
		}

		.trays-A {
			gap: 0.55rem;
			max-width: 100%;
		}

		.tray-A {
			min-height: 6rem;
			padding: 0.44rem 0.35rem 0.48rem;
			border-radius: 1.05rem;
		}

		.tray-A .me-tray-stitch {
			inset: 0.26rem;
			border-radius: 0.8rem;
		}

		.tray-A .me-tray-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		.tray-A .me-tray-ico {
			top: 0.56rem;
			right: 0.56rem;
		}

		.tray-A .me-label {
			font-size: 1.04rem;
		}

		.me-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.me-win h2 {
			font-size: 1.65rem;
		}

		.me-win .actions {
			gap: 0.6rem;
		}
	}

	/* ── Reduced motion: static scene, instant pip, holds/locks kept ──────── */
	.me-wrap.reduced :global(*),
	.me-wrap.reduced :global(*::before),
	.me-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
		transition-delay: 0s !important;
	}

	.me-wrap.reduced .me-burst {
		display: none !important;
	}

	.me-wrap.reduced .card-A,
	.me-wrap.reduced .card-A.good,
	.me-wrap.reduced .card-A.wrong,
	.me-wrap.reduced .tray-A.good,
	.me-wrap.reduced .tray-A.wrong,
	.me-wrap.reduced .tray-A.hint,
	.me-wrap.reduced .me-bunny.hop,
	.me-wrap.reduced .me-bunny.dip {
		transform: var(--rest-transform, none) !important;
	}

	.me-wrap.reduced .card-A.good,
	.me-wrap.reduced .card-A.wrong {
		opacity: 1 !important;
	}

	.me-wrap.reduced .card-A.dragging {
		transform: translate(var(--drag-x), var(--drag-y)) !important;
	}

	.me-wrap.reduced .card-A:hover {
		transform: var(--rest-transform, none) !important;
	}

	.me-wrap.reduced .tray-A.over .me-tray-art,
	.me-wrap.reduced .tray-A:hover .me-tray-art {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.me-wrap :global(.batch-scene-art),
		.me-wrap :global(.batch-scene-art *),
		.me-wrap :global(.idle-bob),
		.me-wrap :global(.idle-sway) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.me-burst {
			display: none !important;
		}

		.card-A,
		.card-A.good,
		.card-A.wrong,
		.tray-A.good,
		.tray-A.wrong,
		.tray-A.hint,
		.me-bunny.hop,
		.me-bunny.dip {
			animation: none !important;
			transform: var(--rest-transform, none) !important;
		}

		.tray-A.over .me-tray-art,
		.tray-A:hover .me-tray-art {
			transform: none !important;
		}
	}
</style>
