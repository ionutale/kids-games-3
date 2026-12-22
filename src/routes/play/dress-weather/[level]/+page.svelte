<script lang="ts">
	/**
	 * Dress for weather — Sunbeam dressing room.
	 * A bright morning dressing room with streaming sunbeams, drifting dust
	 * motes, tie-back curtains, bunting, a pendant lamp, framed prints, a
	 * three-drawer dresser with perfumes, an oval mirror, a braided rug and
	 * Bunny on a try-on mat. The weather shows in the window. Drag an outfit
	 * from the rail onto Bunny's mat — or just tap it: the right outfit turns
	 * honey + green with a ✓, 6 sparks fly, Bunny hops, the mirror and mat
	 * glow, and localized "Yes!" holds for 1040 ms while the current pip waits
	 * empty, then fills and the round advances (or the win card shows). A wrong
	 * outfit wobbles coral with localized "Try again!" and a 900 ms lock that
	 * ignores taps (misses counted, no fail state). Hints arrive after 20 s
	 * idle or "? Help": stage 1 explains the weather rule, stage 2 highlights
	 * the answer in honey + green.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_DRESS_LEVEL,
		DRESS_ROUNDS,
		getDressLevel,
		pickRounds,
		type ClothesId,
		type DressRound
	} from '#lib/dress-weather.js';
	import type { WeatherId } from '#lib/weather.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import ClothesArt from '#lib/components/ClothesArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import WeatherArt from '#lib/components/WeatherArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD_PX = 10;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 6 }, (_, index) => index);
	const MOTES = Array.from({ length: 6 }, (_, index) => index);

	let rounds = $state<DressRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: DRESS_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongPick = $state<ClothesId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	// ── Drag state (threshold, hover, drop, cancel) ──────────────────────────
	let dragOption = $state<ClothesId | null>(null);
	let dragActive = $state(false);
	let dragHover = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dragPointerId = -1;
	let dragStartX = 0;
	let dragStartY = 0;
	let suppressClickUntil = 0;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getDressLevel(levelNumber));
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

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/dress-weather', { locale }));
	const nextHref = $derived(localizeHref(`/play/dress-weather/${levelNumber + 1}`, { locale }));

	function weatherLabel(weather: WeatherId): string {
		if (weather === 'sunny') return m.weather_sunny();
		if (weather === 'cloudy') return m.weather_cloudy();
		if (weather === 'rainy') return m.weather_rainy();
		return m.weather_snowy();
	}

	function clothesLabel(clothes: ClothesId): string {
		if (clothes === 'hat') return m.dress_hat();
		if (clothes === 'coat') return m.dress_coat();
		if (clothes === 'raincoat') return m.dress_raincoat();
		if (clothes === 'boots') return m.dress_boots();
		if (clothes === 'scarf') return m.dress_scarf();
		return m.dress_sunglasses();
	}

	const promptText = $derived(
		m.dress_prompt({ weather: current ? weatherLabel(current.weather) : '' })
	);
	const helperText = $derived(
		correct
			? m.correctTap()
			: wrongActive
				? m.tryAgain()
				: dragActive
					? m.dress_room_drag()
					: m.dress_room_hint()
	);

	function isChosen(option: ClothesId): boolean {
		return correct && current !== null && option === current.answer;
	}

	function isWrongPick(option: ClothesId): boolean {
		return wrongActive && option === wrongPick;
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
		dragOption = null;
		dragActive = false;
		dragHover = false;
		dragPointerId = -1;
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
		feedback = null;
		wrongPick = null;
		resetDrag();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = pickRounds(config);
		roundIndex = 0;
		pips = Array.from({ length: DRESS_ROUNDS }, () => false);
		won = false;
		feedback = null;
		wrongPick = null;
		suppressClickUntil = 0;
		resetDrag();
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: DRESS_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongPick = null;
		won = false;
		suppressClickUntil = 0;
		resetDrag();
		unlocked = isLevelOpen(loadProgress(localStorage)['dress-weather'].cleared, levelNumber);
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

	function choose(option: ClothesId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!current.options.includes(option)) return;
		resetDrag();
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= DRESS_ROUNDS;
		if (option === current.answer) {
			clearRoundTimers();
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
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'dress-weather', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongPick = option;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongPick = null;
			}, WRONG_MS);
		}
	}

	// ── Drag: pointerdown on an outfit, move past threshold, drop on mat ─────
	function overDropTarget(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const el = document.querySelector('.dr-tryon') as HTMLElement | null;
		if (!el) return false;
		const rect = el.getBoundingClientRect();
		return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
	}

	function onOptionPointerDown(event: PointerEvent, option: ClothesId): void {
		if (!alive || won || feedback !== null || current === null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (!current.options.includes(option)) return;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragX = event.clientX;
		dragY = event.clientY;
		dragOption = option;
		dragActive = false;
		dragHover = false;
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		if (!dragActive) {
			const dx = event.clientX - dragStartX;
			const dy = event.clientY - dragStartY;
			if (Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) dragActive = true;
		}
		if (!dragActive) return;
		dragX = event.clientX;
		dragY = event.clientY;
		dragHover = overDropTarget(event.clientX, event.clientY);
		if (event.cancelable) event.preventDefault();
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		const option = dragOption;
		const wasActive = dragActive;
		const hit = wasActive && (dragHover || overDropTarget(event.clientX, event.clientY));
		resetDrag();
		if (wasActive) suppressClickUntil = performance.now() + 400;
		if (hit) choose(option);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (dragOption === null || event.pointerId !== dragPointerId) return;
		resetDrag();
	}

	function onWindowKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && dragOption !== null) {
			event.preventDefault();
			if (dragActive) suppressClickUntil = performance.now() + 400;
			resetDrag();
		}
	}

	function optionClick(option: ClothesId): void {
		if (performance.now() < suppressClickUntil) return;
		choose(option);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		resetDrag();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.dress_name()}</title>
</svelte:head>

{#snippet sparks()}
	<span class="dr-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dr-spark"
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
	<div class="card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}

		{#if !won && current}
			<div class="dr-wrap" class:reduced>
				<div class="dr-head">
					<div class="dr-hud">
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
						<div class="dr-prompt-row">
							<span class="dr-prompt-chip" aria-hidden="true">
								<WeatherArt weather={current.weather} />
							</span>
							<p class="dr-prompt">{promptText}</p>
						</div>
						<p
							class="dr-helper"
							class:good={correct}
							class:retry={wrongActive}
							data-helper={dragActive ? 'drag' : correct ? 'good' : wrongActive ? 'retry' : 'idle'}
						>
							{helperText}
						</p>
					</div>
				</div>

				{#key roundIndex}
					<div
						class="dr-stage"
						class:reduced
						data-variant="A"
						data-mechanic="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-level={levelNumber}
						data-weather={current.weather}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-reduced={reduced ? 'true' : 'false'}
						data-drag-active={dragActive ? 'true' : 'false'}
						data-drag-hover={dragHover ? 'true' : 'false'}
						data-dragging={dragActive ? (dragOption ?? '') : ''}
					>
						<div class="dr-room" aria-hidden="true">
							<span class="dr-floor"></span>
							<span class="dr-skirt"></span>
							<span class="dr-sunbeam dr-sunbeam-1"></span>
							<span class="dr-sunbeam dr-sunbeam-2"></span>
							<span class="dr-motes">
								{#each MOTES as mote (mote)}<i class="dr-mote"></i>{/each}
							</span>
							<span class="dr-bunting">
								{#each BUNTING as flag (flag)}<i class="dr-bunting-flag"></i>{/each}
							</span>
							<span class="dr-frame dr-frame-1"></span>
							<span class="dr-frame dr-frame-2"></span>
							<div class="dr-window">
								<span class="dr-window-rod"></span>
								<span class="dr-window-frame">
									<span class="dr-window-sky"><WeatherArt weather={current.weather} /></span>
									<span class="dr-mullion-v"></span>
									<span class="dr-mullion-h"></span>
								</span>
								<span class="dr-curtain dr-curtain-l"></span>
								<span class="dr-curtain dr-curtain-r"></span>
								<span class="dr-sill"><i class="dr-sill-plant"></i></span>
							</div>
							<div class="dr-lamp">
								<span class="dr-lamp-cord"></span>
								<span class="dr-lamp-shade"></span>
								<span class="dr-lamp-glow"></span>
							</div>
							<div class="dr-mirror" class:glow={correct}>
								<span class="dr-mirror-glass"></span>
								<span class="dr-mirror-shine"></span>
							</div>
							<div class="dr-dresser">
								<span class="dr-dresser-top"></span>
								<i></i><i></i><i></i>
								<span class="dr-perfume dr-perfume-1"></span>
								<span class="dr-perfume dr-perfume-2"></span>
							</div>
							<span class="dr-plant">
								<i class="dr-leaf dr-leaf-1"></i>
								<i class="dr-leaf dr-leaf-2"></i>
								<i class="dr-leaf dr-leaf-3"></i>
								<span class="dr-pot"></span>
							</span>
							<span class="dr-rug"></span>
						</div>
						<div
							class="dr-tryon"
							class:hot={dragActive && dragHover}
							class:glow={correct}
							data-drop="tryon"
							aria-hidden="true"
						>
							<span class="dr-tryon-ring"></span>
							<span class="dr-tryon-spot"></span>
							<span class="dr-tryon-arrow">↓</span>
						</div>
						<div class="dr-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="dr-rail">
							<span class="dr-rail-frame" aria-hidden="true"></span>
							<span class="dr-rail-bar" aria-hidden="true"></span>
							<span class="dr-rail-finial dr-rail-finial-l" aria-hidden="true"></span>
							<span class="dr-rail-finial dr-rail-finial-r" aria-hidden="true"></span>
							<div
								class="dr-options"
								role="group"
								aria-label={promptText}
								style={`--opt:${current.options.length}`}
							>
								{#each current.options as option, i (option)}
									{@const chosen = isChosen(option)}
									{@const wrongOpt = isWrongPick(option)}
									{@const hinted = hintValue === option}
									<button
										type="button"
										class="dr-option"
										class:good={chosen}
										class:wrong={wrongOpt}
										class:hint={hinted}
										class:dragging={dragActive && dragOption === option}
										data-clothes={option}
										data-index={i}
										data-correct={option === current.answer ? 'true' : 'false'}
										disabled={feedback !== null}
										aria-label={clothesLabel(option)}
										onpointerdown={(event) => onOptionPointerDown(event, option)}
										onclick={() => optionClick(option)}
									>
										<span class="dr-hook" aria-hidden="true"></span>
										<span class="dr-option-art" aria-hidden="true">
											<ClothesArt clothes={option} {i} />
										</span>
										<span class="dr-option-label">{clothesLabel(option)}</span>
										{#if chosen}
											<span class="dr-good-mark" aria-hidden="true">✓</span>
											{@render sparks()}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/key}

				<p
					class="feedback dr-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box dr-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.dress_hint()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="dr-wrap" class:reduced>
				<div
					class="dr-stage dr-done"
					class:reduced
					data-variant="A"
					data-mechanic="A"
					data-phase="done"
					data-board={DRESS_ROUNDS}
					data-level={levelNumber}
					data-weather={lastRound.weather}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="dr-win-art" aria-hidden="true">
							<span class="dr-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="dr-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="dr-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_DRESS_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_DRESS_LEVEL}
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
			<p class="dr-prompt">…</p>
		{/if}
	</div>
{/if}

{#if dragActive && dragOption}
	<div
		class="dr-ghost"
		data-clothes={dragOption}
		style={`left:${dragX}px; top:${dragY}px;`}
		aria-hidden="true"
	>
		<span class="dr-ghost-art"><ClothesArt clothes={dragOption} i={1} /></span>
		<span class="dr-ghost-label">{clothesLabel(dragOption)}</span>
	</div>
{/if}

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
	onkeydown={onWindowKeydown}
/>

<style>
	.dr-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.dr-head {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.dr-hud {
		width: 100%;
		max-width: 36rem;
		margin: 0.1rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.5rem 0.75rem 0.5rem;
		border-radius: 1.15rem;
		border: 1px solid #f1e0c8;
		background: linear-gradient(180deg, rgba(255, 247, 230, 0.9), rgba(255, 252, 246, 0.7));
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.85);
	}

	.dr-pips {
		margin: 0;
		gap: 0.5rem;
	}

	.dr-pips .dr-pip {
		width: 1.1rem;
		height: 1.1rem;
		background: #ead9bd;
		border: 2px solid var(--line);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dr-pips .dr-pip.full {
		background: var(--honey);
		border-color: var(--honey);
		transform: scale(1.1);
	}

	.dr-prompt-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-width: 0;
	}

	.dr-prompt-chip {
		flex: none;
		width: 2.65rem;
		height: 2.65rem;
		border-radius: 0.85rem;
		border: 2px solid #ffffff;
		background: #e6f3ff;
		box-shadow:
			0 0.16rem 0.4rem rgba(90, 60, 30, 0.18),
			0 0 0 1px #e6d3b4;
		overflow: hidden;
	}

	.dr-prompt-chip :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-prompt {
		margin: 0;
		text-align: left;
		font-size: 1.42rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
		min-width: 0;
	}

	.dr-helper {
		margin: 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 700;
		line-height: 1.32;
		padding: 0.28rem 0.65rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.dr-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dr-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.dr-feedback {
		margin: 0.55rem 0 0.05rem;
		min-height: 2.2rem;
		line-height: 1.2;
	}

	.dr-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage + options ───────────────────────────────────────────────────── */
	.dr-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		min-width: 0;
	}

	.dr-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.dr-options {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--opt, 3), minmax(0, 1fr));
		gap: clamp(0.3rem, 1.1vw, 0.58rem);
		align-items: stretch;
		width: 100%;
		max-width: calc(var(--opt, 3) * 8.8rem);
		margin: 0 auto;
	}

	.dr-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.14rem;
		width: 100%;
		min-width: 0;
		min-height: 6.4rem;
		padding: 0.6rem 0.32rem 0.42rem;
		border: 2px solid transparent;
		border-radius: 1.05rem;
		background: transparent;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		user-select: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			opacity 180ms ease;
	}

	.dr-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.dr-option-art {
		display: block;
		width: 100%;
		max-width: 4.1rem;
		aspect-ratio: 1;
		pointer-events: none;
	}

	.dr-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-option-label {
		display: block;
		max-width: 100%;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: none;
	}

	.dr-option.dragging {
		opacity: 0.42;
	}

	.dr-option.good {
		z-index: 6;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.95rem rgba(140, 90, 20, 0.24);
		animation: dr-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dr-option.good .dr-option-label {
		color: #2d6b32;
	}

	.dr-option.wrong {
		z-index: 6;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #fde1de);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: dr-wobble 420ms ease-in-out 1;
	}

	.dr-option.wrong .dr-option-label {
		color: #b93a34;
	}

	.dr-option.hint {
		z-index: 5;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #dff2d6);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.35rem 0.6rem rgba(90, 55, 20, 0.2);
		animation: dr-hint-pulse 1s ease-in-out infinite;
	}

	@keyframes dr-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes dr-wobble {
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
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes dr-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.025);
		}
	}

	.dr-good-mark {
		position: absolute;
		top: -0.42rem;
		right: -0.3rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 999px;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.28);
		pointer-events: none;
		animation: dr-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dr-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.dr-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.dr-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dr-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dr-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dr-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dr-spark-fly {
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

	.dr-bunny {
		position: absolute;
		z-index: 4;
	}

	.dr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop {
		animation: dr-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dr-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.82rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* ── Ambient keyframes ─────────────────────────────────────────────────── */
	@keyframes dr-curtain-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes dr-lamp-pulse {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes dr-leaf-sway {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(8deg);
		}
	}

	@keyframes dr-flag-flutter {
		0%,
		100% {
			transform: skewY(-3deg) scaleX(1);
		}
		50% {
			transform: skewY(3deg) scaleX(0.94);
		}
	}

	@keyframes dr-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.5rem, -0.95rem);
			opacity: 0.9;
		}
	}

	@keyframes dr-sunbeam {
		0%,
		100% {
			opacity: 0.5;
			scale: 1 1;
		}
		50% {
			opacity: 0.86;
			scale: 1.06 1;
		}
	}

	@keyframes dr-target-pulse {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(0.16rem) scale(1.08);
		}
	}

	/* ── Drag ghost ────────────────────────────────────────────────────────── */
	.dr-ghost {
		position: fixed;
		z-index: 130;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		width: 6.4rem;
		padding: 0.42rem 0.35rem 0.34rem;
		border-radius: 1.05rem;
		background: #fffdf7;
		border: 2px solid #f5a623;
		box-shadow:
			0 0.7rem 1.3rem rgba(90, 55, 20, 0.3),
			0 0 0 0.24rem rgba(245, 166, 35, 0.26);
		pointer-events: none;
		transform: translate(-50%, -58%) rotate(-5deg) scale(1.06);
	}

	.dr-ghost-art {
		display: block;
		width: 3.5rem;
		height: 3.5rem;
	}

	.dr-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-ghost-label {
		font-size: 0.72rem;
		font-weight: 800;
		color: var(--ink);
		text-align: center;
		line-height: 1.1;
	}

	/* ── Sunbeam dressing room ─────────────────────────────────────────────── */
	.dr-stage:not(.dr-done) {
		background: linear-gradient(180deg, #fdf3e1 0%, #f7e2c4 61%, #f2d5ae 100%);
		padding: 0.6rem 0.7rem 0.85rem;
		min-height: 27.6rem;
	}

	.dr-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dr-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.6rem;
		background:
			repeating-linear-gradient(0deg, rgba(120, 76, 36, 0.14) 0 2px, transparent 2px 1.35rem),
			linear-gradient(180deg, #e9c093, #d6a271);
	}

	.dr-skirt {
		position: absolute;
		left: 0;
		right: 0;
		top: 16.5rem;
		height: 0.48rem;
		background: linear-gradient(180deg, #fffaf0, #ecd9bc);
		box-shadow: 0 0.14rem 0 rgba(120, 80, 40, 0.18);
	}

	.dr-sunbeam {
		position: absolute;
		top: 1rem;
		left: 11%;
		width: 18%;
		height: 21rem;
		background: linear-gradient(180deg, rgba(255, 236, 170, 0.55), rgba(255, 236, 170, 0));
		border-radius: 40% 40% 50% 50%;
		filter: blur(0.28rem);
		transform-origin: 50% 0;
		transform: rotate(24deg);
		animation: dr-sunbeam 5.5s ease-in-out infinite;
	}

	.dr-sunbeam-2 {
		left: 20%;
		width: 10%;
		transform: rotate(28deg);
		opacity: 0.65;
		animation-delay: -2.2s;
	}

	.dr-motes {
		position: absolute;
		inset: 0;
	}

	.dr-mote {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 246, 205, 0.95);
		box-shadow: 0 0 0.45rem rgba(255, 226, 150, 0.85);
		animation: dr-mote-float 7s ease-in-out infinite;
	}

	.dr-mote:nth-child(1) {
		left: 16%;
		top: 24%;
	}
	.dr-mote:nth-child(2) {
		left: 24%;
		top: 44%;
		animation-delay: -1.6s;
	}
	.dr-mote:nth-child(3) {
		left: 36%;
		top: 19%;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -3s;
	}
	.dr-mote:nth-child(4) {
		left: 47%;
		top: 37%;
		animation-delay: -4.4s;
	}
	.dr-mote:nth-child(5) {
		left: 61%;
		top: 16%;
		animation-delay: -2.2s;
	}
	.dr-mote:nth-child(6) {
		left: 69%;
		top: 41%;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -5.2s;
	}

	.dr-bunting {
		position: absolute;
		top: 0.1rem;
		left: 32%;
		width: 31%;
		height: 1.6rem;
		display: flex;
		justify-content: space-around;
		align-items: flex-start;
		padding-top: 0.2rem;
		border-top: 2px solid #b07436;
		border-radius: 50% 50% 0 0 / 0.7rem 0.7rem 0 0;
	}

	.dr-bunting-flag {
		width: 0;
		height: 0;
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-top: 0.72rem solid #e98b8b;
		transform-origin: 50% 0;
		animation: dr-flag-flutter 2.8s ease-in-out infinite;
	}

	.dr-bunting-flag:nth-child(2n) {
		border-top-color: #ffd166;
		animation-delay: -0.6s;
	}
	.dr-bunting-flag:nth-child(3n) {
		border-top-color: #8cc9f0;
		animation-delay: -1.2s;
	}
	.dr-bunting-flag:nth-child(4n) {
		border-top-color: #8fbf8a;
		animation-delay: -1.8s;
	}

	.dr-frame {
		position: absolute;
		border: 0.22rem solid #c58a4d;
		border-radius: 0.35rem;
		background: #fff6e6;
		box-shadow: 0 0.2rem 0.4rem rgba(90, 55, 20, 0.16);
	}

	.dr-frame::after {
		content: '';
		position: absolute;
		inset: 16%;
		border-radius: 0.2rem;
		background: linear-gradient(160deg, #bfe3fb, #e8f3f2 60%, #b8d8a8);
	}

	.dr-frame-1 {
		top: 1.5rem;
		left: 34%;
		width: 2.6rem;
		height: 3rem;
		transform: rotate(-2deg);
	}

	.dr-frame-2 {
		top: 1.75rem;
		left: 38.8%;
		width: 1.9rem;
		height: 2.2rem;
		transform: rotate(2.5deg);
	}

	.dr-window {
		position: absolute;
		top: 1rem;
		left: 3.5%;
		width: 27%;
		max-width: 11.4rem;
		height: 9.2rem;
		z-index: 1;
	}

	.dr-window-rod {
		position: absolute;
		top: -0.35rem;
		left: -0.8rem;
		right: -0.8rem;
		height: 0.26rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #9a6a3a);
		box-shadow: 0 0.08rem 0 #7a4f28;
	}

	.dr-window-frame {
		position: absolute;
		inset: 0;
		border-radius: 0.95rem;
		border: 0.4rem solid #fffaf0;
		background: #bfe3fb;
		box-shadow:
			0 0.35rem 0.7rem rgba(110, 70, 35, 0.2),
			0 0 0 2px #d9c2a2,
			inset 0 0 0 2px rgba(150, 110, 70, 0.18);
		overflow: hidden;
	}

	.dr-window-sky {
		position: absolute;
		inset: 0;
		border-radius: 0.5rem;
		overflow: hidden;
	}

	.dr-window-sky :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-mullion-v {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 50%;
		width: 0.2rem;
		background: #fffaf0;
		transform: translateX(-50%);
		box-shadow: 0 0 0 1px rgba(150, 110, 70, 0.15);
	}

	.dr-mullion-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 48%;
		height: 0.2rem;
		background: #fffaf0;
		box-shadow: 0 0 0 1px rgba(150, 110, 70, 0.15);
	}

	.dr-curtain {
		position: absolute;
		top: -0.42rem;
		width: 1.75rem;
		height: 10.2rem;
		z-index: 2;
		border-radius: 0.85rem 0.85rem 0.55rem 0.55rem;
		background: repeating-linear-gradient(90deg, #e98b8b 0 0.36rem, #f4a3a3 0.36rem 0.72rem);
		box-shadow: 0 0.22rem 0.42rem rgba(120, 60, 40, 0.18);
		transform-origin: 50% 0;
		animation: dr-curtain-sway 4.4s ease-in-out infinite;
		pointer-events: none;
	}

	.dr-curtain::after {
		content: '';
		position: absolute;
		left: -0.05rem;
		right: -0.05rem;
		top: 55%;
		height: 0.28rem;
		border-radius: 999px;
		background: #f5c84c;
		box-shadow: 0 0.06rem 0 rgba(160, 110, 20, 0.4);
	}

	.dr-curtain-l {
		left: -0.9rem;
	}

	.dr-curtain-r {
		right: -0.9rem;
		animation-delay: -2.2s;
	}

	.dr-sill {
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: -0.5rem;
		height: 0.44rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e2b376, #c58a4d);
		box-shadow: 0 0.14rem 0 #9a6a3a;
	}

	.dr-sill-plant {
		position: absolute;
		right: 0.7rem;
		bottom: 0.34rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		background: radial-gradient(circle at 35% 30%, #7cc47e, #4f9a55 70%);
		box-shadow: inset 0 -0.15rem 0 rgba(40, 90, 45, 0.35);
	}

	.dr-lamp {
		position: absolute;
		top: 0.05rem;
		right: 4.5%;
		width: 4rem;
		height: 5.2rem;
		z-index: 2;
		pointer-events: none;
	}

	.dr-lamp-cord {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 1.3rem;
		background: #8a5726;
		transform: translateX(-50%);
	}

	.dr-lamp-shade {
		position: absolute;
		top: 1.15rem;
		left: 50%;
		width: 3.3rem;
		height: 1.75rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ffe08a, #f5a623 72%, #e08f12);
		clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%);
		border-radius: 0.3rem;
		box-shadow: 0 0.22rem 0.4rem rgba(120, 80, 20, 0.22);
	}

	.dr-lamp-shade::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.2rem;
		width: 0.5rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fff6cf;
		box-shadow: 0 0 0.5rem rgba(255, 240, 180, 0.9);
	}

	.dr-lamp-glow {
		position: absolute;
		top: 2.4rem;
		left: 50%;
		width: 3.4rem;
		height: 3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 20%,
			rgba(255, 222, 128, 0.85),
			rgba(255, 222, 128, 0) 72%
		);
		animation: dr-lamp-pulse 3.2s ease-in-out infinite;
	}

	.dr-mirror {
		position: absolute;
		top: 6.35rem;
		right: 9%;
		width: 4.1rem;
		height: 5.7rem;
		z-index: 2;
		border-radius: 50% 50% 0.7rem 0.7rem / 42% 42% 0.7rem 0.7rem;
		border: 0.32rem solid #c58a4d;
		background: linear-gradient(160deg, #d8f0ff, #f8fcff 45%, #cfe7f7);
		box-shadow:
			0 0.25rem 0.5rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.dr-mirror.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.6),
			0 0 1.6rem 0.35rem rgba(245, 166, 35, 0.6),
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.8);
		transform: translateY(-0.1rem) scale(1.03);
	}

	.dr-mirror-glass {
		position: absolute;
		inset: 0.28rem;
		border-radius: inherit;
		background: linear-gradient(130deg, rgba(255, 255, 255, 0.8), transparent 46%);
		pointer-events: none;
	}

	.dr-mirror-shine {
		position: absolute;
		top: 0.7rem;
		left: 0.6rem;
		width: 0.36rem;
		height: 1.7rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		transform: rotate(18deg);
	}

	.dr-dresser {
		position: absolute;
		top: 12.15rem;
		right: 5%;
		width: 6.4rem;
		height: 4.15rem;
		z-index: 3;
		display: flex;
		flex-direction: column;
		justify-content: space-evenly;
		padding: 0.3rem 0.42rem;
		border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.3rem 0.55rem rgba(90, 55, 20, 0.25),
			inset 0 0.14rem 0 rgba(255, 235, 205, 0.55);
	}

	.dr-dresser-top {
		position: absolute;
		top: -0.26rem;
		left: -0.22rem;
		right: -0.22rem;
		height: 0.34rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #f0c78e, #cf9355);
		box-shadow: 0 0.08rem 0 rgba(120, 75, 30, 0.35);
	}

	.dr-dresser i {
		position: relative;
		display: block;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f8e6c8, #efd4ad);
		box-shadow: inset 0 0 0 1px rgba(140, 90, 40, 0.22);
	}

	.dr-dresser i::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: #b07436;
		box-shadow: inset 0 0.05rem 0 rgba(255, 235, 200, 0.5);
	}

	.dr-perfume {
		position: absolute;
		top: -0.85rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 0.18rem 0.18rem 0.24rem 0.24rem;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.4);
	}

	.dr-perfume::before {
		content: '';
		position: absolute;
		top: -0.2rem;
		left: 50%;
		width: 0.24rem;
		height: 0.22rem;
		transform: translateX(-50%);
		border-radius: 0.1rem 0.1rem 0 0;
		background: #f5c84c;
	}

	.dr-perfume-1 {
		left: 0.9rem;
		background: linear-gradient(180deg, #f4a3a3, #e07070);
	}

	.dr-perfume-2 {
		left: 1.75rem;
		top: -0.7rem;
		height: 0.48rem;
		background: linear-gradient(180deg, #a9dcff, #5aa9e6);
	}

	.dr-plant {
		position: absolute;
		top: 11.25rem;
		left: 29.5%;
		width: 3.2rem;
		height: 5.1rem;
		z-index: 2;
		pointer-events: none;
	}

	.dr-leaf {
		position: absolute;
		width: 1.5rem;
		height: 0.72rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
		transform-origin: left center;
		animation: dr-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		top: 0.25rem;
		left: 1.45rem;
		transform: rotate(-38deg);
	}

	.dr-leaf-2 {
		top: 0.85rem;
		left: 1.55rem;
		background: #6bb86c;
		transform: rotate(16deg) scaleX(-1);
		animation-delay: -1.1s;
	}

	.dr-leaf-3 {
		top: 1.45rem;
		left: 1.4rem;
		background: #4f9a55;
		transform: rotate(-12deg) scale(0.9);
		animation-delay: -2.1s;
	}

	.dr-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.8rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e98b8b, #c96a6a);
		box-shadow:
			0 0.18rem 0.32rem rgba(100, 50, 40, 0.22),
			inset 0 0.14rem 0 rgba(255, 220, 220, 0.45);
	}

	.dr-pot::before {
		content: '';
		position: absolute;
		top: -0.18rem;
		left: -0.12rem;
		right: -0.12rem;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: #f4a3a3;
	}

	.dr-rug {
		position: absolute;
		top: 15.35rem;
		left: 17%;
		width: 27%;
		height: 2.3rem;
		z-index: 1;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#f4a3a3 0 0.34rem,
			#fff3dd 0.34rem 0.6rem,
			#e98b8b 0.6rem 0.9rem
		);
		opacity: 0.92;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 70, 40, 0.18);
	}

	.dr-tryon {
		position: absolute;
		top: 6.35rem;
		left: 50%;
		width: 11.6rem;
		height: 6.8rem;
		z-index: 2;
		transform: translateX(-50%);
		display: flex;
		align-items: flex-end;
		justify-content: center;
		pointer-events: none;
		transition:
			transform 200ms ease,
			filter 200ms ease;
	}

	.dr-tryon-ring {
		position: absolute;
		bottom: 0.1rem;
		left: 50%;
		width: 9.8rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.22rem dashed rgba(224, 143, 18, 0.55);
		background: radial-gradient(
			ellipse at center,
			rgba(255, 236, 180, 0.82) 0 52%,
			rgba(245, 166, 35, 0.2) 54% 100%
		);
		box-shadow: inset 0 0 0 0.18rem rgba(255, 248, 225, 0.65);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.dr-tryon-spot {
		position: absolute;
		bottom: 0.55rem;
		left: 50%;
		width: 7.2rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.55), transparent 70%);
	}

	.dr-tryon-arrow {
		position: absolute;
		bottom: 0.45rem;
		right: 0.35rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #fff7e6;
		border: 2px solid #f5a623;
		color: #b9740f;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(120, 80, 20, 0.2);
		animation: dr-target-pulse 1.6s ease-in-out infinite;
	}

	.dr-tryon.hot {
		filter: brightness(1.04);
		transform: translateX(-50%) scale(1.04);
	}

	.dr-tryon.hot .dr-tryon-ring,
	.dr-tryon.glow .dr-tryon-ring {
		border-style: solid;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0 1.4rem rgba(245, 166, 35, 0.55);
		background: radial-gradient(
			ellipse at center,
			rgba(255, 236, 180, 0.95) 0 56%,
			rgba(245, 166, 35, 0.34) 58% 100%
		);
	}

	.dr-tryon.glow .dr-tryon-arrow {
		background: #f5a623;
		color: #ffffff;
	}

	.dr-bunny {
		top: 5.1rem;
		left: 50%;
		margin-left: -2.7rem;
		width: 5.4rem;
		height: 5.4rem;
	}

	.dr-rail {
		position: relative;
		z-index: 5;
		margin-top: 17.15rem;
		padding: 1.3rem 0.55rem 0.5rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #f7e8d2);
		box-shadow:
			0 0.38rem 0.85rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 1px #efdcc0,
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
	}

	.dr-rail-frame {
		position: absolute;
		top: 0.26rem;
		bottom: 0.3rem;
		left: 0.22rem;
		right: 0.22rem;
		border-radius: 0.95rem;
		border: 0.16rem solid rgba(196, 148, 92, 0.45);
		border-top: none;
		pointer-events: none;
	}

	.dr-rail-bar {
		position: absolute;
		top: 0.46rem;
		left: 0.6rem;
		right: 0.6rem;
		height: 0.36rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		box-shadow: 0 0.12rem 0 #7a4f28;
	}

	.dr-rail-finial {
		position: absolute;
		top: 0.26rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe08a, #d9a363 60%, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 50, 20, 0.3);
	}

	.dr-rail-finial-l {
		left: 0.05rem;
	}

	.dr-rail-finial-r {
		right: 0.05rem;
	}

	.dr-option {
		background: linear-gradient(180deg, #fffdf7, #f8ecd8);
		border-color: #ecd9bd;
		box-shadow:
			0 0.2rem 0.36rem rgba(90, 55, 20, 0.16),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.dr-option:hover:not(:disabled) {
		transform: translateY(-0.42rem) rotate(-1.2deg);
		box-shadow:
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.2),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.85);
	}

	.dr-hook {
		position: absolute;
		top: -0.92rem;
		left: 50%;
		width: 0.5rem;
		height: 0.92rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.dr-hook::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.2rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #c58a4d;
	}

	.dr-hook::after {
		content: '';
		position: absolute;
		top: 0.02rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f5c84c;
		box-shadow: 0 0.05rem 0 rgba(140, 95, 20, 0.5);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.dr-win-art {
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

	.dr-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.dr-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.dr-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.dr-done .win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.dr-done .win p {
		margin: 0 0 0.65rem;
		color: var(--ink-soft);
	}

	.dr-done .win .actions {
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.dr-hud {
			padding: 0.42rem 0.45rem 0.42rem;
		}

		.dr-pips .dr-pip {
			width: 1rem;
			height: 1rem;
		}

		.dr-prompt-chip {
			width: 2.1rem;
			height: 2.1rem;
			border-radius: 0.65rem;
		}

		.dr-prompt {
			font-size: 1.12rem;
		}

		.dr-helper {
			font-size: 0.78rem;
			padding: 0.24rem 0.5rem;
		}

		.dr-feedback {
			font-size: 1.3rem;
			min-height: 1.9rem;
			margin-top: 0.42rem;
		}

		.dr-stage {
			border-radius: 1.15rem;
			margin-top: 0.5rem;
		}

		.dr-options {
			gap: 0.3rem;
		}

		.dr-option {
			min-height: 5.2rem;
			padding: 0.46rem 0.14rem 0.28rem;
			border-radius: 0.8rem;
		}

		.dr-option-art {
			max-width: 3rem;
		}

		.dr-option-label {
			font-size: 0.65rem;
			line-height: 1.12;
		}

		.dr-good-mark {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.8rem;
			top: -0.32rem;
			right: -0.22rem;
		}

		.dr-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.dr-done .win h2 {
			font-size: 1.35rem;
		}

		.dr-stage:not(.dr-done) {
			padding: 0.36rem 0.42rem 0.62rem;
			min-height: 22.4rem;
		}

		.dr-floor {
			height: 8.2rem;
		}

		.dr-skirt {
			top: 13.55rem;
			height: 0.36rem;
		}

		.dr-sunbeam-2 {
			display: none;
		}

		.dr-sunbeam {
			top: 0.7rem;
			left: 9%;
			width: 22%;
			height: 15rem;
		}

		.dr-window {
			top: 0.62rem;
			left: 2.6%;
			width: 31%;
			max-width: none;
			height: 6.5rem;
		}

		.dr-window-frame {
			border-width: 0.26rem;
			border-radius: 0.7rem;
		}

		.dr-curtain {
			width: 1.05rem;
			height: 7.2rem;
			top: -0.35rem;
		}

		.dr-curtain-l {
			left: -0.62rem;
		}

		.dr-curtain-r {
			right: -0.62rem;
		}

		.dr-sill {
			left: -0.4rem;
			right: -0.4rem;
			bottom: -0.36rem;
			height: 0.32rem;
		}

		.dr-sill-plant {
			width: 0.8rem;
			height: 0.8rem;
			right: 0.4rem;
			bottom: 0.24rem;
		}

		.dr-lamp {
			top: 0.1rem;
			right: 3%;
			width: 2.9rem;
			height: 3.9rem;
		}

		.dr-lamp-cord {
			height: 0.8rem;
		}

		.dr-lamp-shade {
			top: 0.72rem;
			width: 2.35rem;
			height: 1.25rem;
		}

		.dr-lamp-glow {
			top: 1.65rem;
			width: 2.4rem;
			height: 2rem;
		}

		.dr-frame-1 {
			top: 1.1rem;
			left: 35%;
			width: 1.8rem;
			height: 2.1rem;
			border-width: 0.16rem;
		}

		.dr-frame-2 {
			top: 1.25rem;
			left: 42%;
			width: 1.3rem;
			height: 1.5rem;
			border-width: 0.14rem;
		}

		.dr-bunting {
			left: 36%;
			width: 26%;
			height: 1.1rem;
		}

		.dr-bunting-flag {
			border-left-width: 0.28rem;
			border-right-width: 0.28rem;
			border-top-width: 0.5rem;
		}

		.dr-mirror {
			top: 5.2rem;
			right: 7%;
			width: 2.9rem;
			height: 4rem;
			border-width: 0.24rem;
		}

		.dr-dresser {
			top: 9.8rem;
			right: 4%;
			width: 4.8rem;
			height: 3.1rem;
			padding: 0.22rem 0.3rem;
		}

		.dr-dresser i {
			height: 0.34rem;
		}

		.dr-perfume {
			display: none;
		}

		.dr-plant {
			top: 9.05rem;
			left: 28.5%;
			width: 2.4rem;
			height: 3.85rem;
		}

		.dr-leaf {
			width: 1.1rem;
			height: 0.54rem;
		}

		.dr-leaf-1 {
			top: 0.18rem;
			left: 1.05rem;
		}

		.dr-leaf-2 {
			top: 0.62rem;
			left: 1.14rem;
		}

		.dr-leaf-3 {
			top: 1.05rem;
			left: 1.02rem;
		}

		.dr-pot {
			width: 1.35rem;
			height: 1.15rem;
		}

		.dr-rug {
			top: 12.35rem;
			left: 14%;
			width: 29%;
			height: 1.75rem;
		}

		.dr-tryon {
			top: 5.05rem;
			width: 9.4rem;
			height: 5.35rem;
		}

		.dr-tryon-ring {
			width: 8rem;
			height: 2.15rem;
			bottom: 0.05rem;
			border-width: 0.18rem;
		}

		.dr-tryon-spot {
			width: 5.8rem;
			height: 1.5rem;
			bottom: 0.4rem;
		}

		.dr-tryon-arrow {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.8rem;
			right: 0.1rem;
			bottom: 0.35rem;
		}

		.dr-bunny {
			top: 4.05rem;
			width: 4.15rem;
			height: 4.15rem;
			margin-left: -2.08rem;
		}

		.dr-rail {
			margin-top: 13.55rem;
			padding: 1.12rem 0.28rem 0.34rem;
			border-radius: 0.95rem;
		}

		.dr-rail-bar {
			top: 0.36rem;
			height: 0.3rem;
			left: 0.45rem;
			right: 0.45rem;
		}

		.dr-rail-finial {
			width: 0.52rem;
			height: 0.52rem;
			top: 0.22rem;
		}

		.dr-hook {
			top: -0.8rem;
			height: 0.8rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.dr-wrap.reduced :global(*),
	.dr-wrap.reduced :global(*::before),
	.dr-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.dr-wrap.reduced .dr-burst {
		display: none !important;
	}

	.dr-wrap.reduced .dr-option.good,
	.dr-wrap.reduced .dr-option.wrong,
	.dr-wrap.reduced .dr-option.hint,
	.dr-wrap.reduced .dr-bunny.hop {
		transform: none !important;
	}

	@media (prefers-reduced-motion: reduce) {
		.dr-sunbeam,
		.dr-mote,
		.dr-bunting-flag,
		.dr-curtain,
		.dr-lamp-glow,
		.dr-leaf,
		.dr-tryon-arrow,
		.dr-option.good,
		.dr-option.wrong,
		.dr-option.hint,
		.dr-good-mark,
		.dr-burst,
		.dr-spark,
		.dr-bunny.hop {
			animation: none !important;
		}

		.dr-burst {
			display: none !important;
		}

		.dr-option.good,
		.dr-option.wrong,
		.dr-option.hint,
		.dr-bunny.hop {
			transform: none !important;
		}
	}
</style>
