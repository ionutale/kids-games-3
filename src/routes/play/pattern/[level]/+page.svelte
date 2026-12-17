<script lang="ts">
	/**
	 * What comes next? — Golden meadow.
	 * A row of colors repeats on a sunny countryside train; the child taps the
	 * wooden crate with the color that comes next and the teal-and-brass gantry
	 * crane reaches, lifts, carries and lowers it into the empty car while the
	 * brass bell rings. Wrong crates wobble coral and stay put.
	 */
	import { onDestroy, tick } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId } from '#lib/color-shapes.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PATTERN_LEVEL,
		PATTERN_ROUNDS,
		getPatternLevel,
		pickRounds,
		type PatternRound
	} from '#lib/pattern.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const LIFT_MS = 290;
	const TRAVEL_MS = 540;
	const DROP_MS = 900;
	const LAND_MS = 1190;
	const REST_MS = 1480;
	const HOLD_MS = 500;
	const MINI_SPARKS = [
		{ x: '-1.9rem', y: '-1.5rem', r: '-30deg' },
		{ x: '1.7rem', y: '-1.7rem', r: '25deg' },
		{ x: '-1.8rem', y: '1.2rem', r: '15deg' },
		{ x: '1.9rem', y: '1rem', r: '-20deg' },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg' }
	] as const;

	let rounds = $state<PatternRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<ColorId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let dealKey = $state(0);

	// Golden meadow crane scene.
	let sceneEl = $state<HTMLDivElement | undefined>(undefined);
	let railY = $state(0);
	let crane = $state<{ x: number; depth: number; held: ColorId | null }>({
		x: 0,
		depth: 16,
		held: null
	});
	let solved = $state(false);
	let landed = $state(false);
	let picked = $state<ColorId | null>(null);
	let busy = $state(false);

	let alive = true;
	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let advanceTimer: ReturnType<typeof setTimeout> | null = null;
	const craneTimers = new Set<ReturnType<typeof setTimeout>>();

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPatternLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const hint = $derived(hintStage(misses, manualHints, idleHint));
	const trayLabel = $derived(
		landed ? m.pat_tray_loaded() : solved ? m.pat_tray_loading() : m.pat_tray_tap()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/pattern', { locale }));
	const nextHref = $derived(localizeHref(`/play/pattern/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function colorLabel(color: ColorId): string {
		return words(`color_${color}`);
	}

	function sequenceLabel(round: PatternRound, done: boolean): string {
		const items = round.shown.map((color) => colorLabel(color));
		items.push(done ? colorLabel(round.answer) : '?');
		return items.join(', ');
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
	function clearAdvanceTimer(): void {
		if (advanceTimer) {
			clearTimeout(advanceTimer);
			advanceTimer = null;
		}
	}
	function clearCraneTimers(): void {
		for (const timer of craneTimers) clearTimeout(timer);
		craneTimers.clear();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearWrongTimer();
		clearAdvanceTimer();
		clearCraneTimers();
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function measureBase(): { sceneRect: DOMRect; railY: number } | null {
		const el = sceneEl;
		if (!el) return null;
		const sceneRect = el.getBoundingClientRect();
		const rail = el.querySelector<HTMLElement>('.crane-rail');
		if (!rail) return null;
		const railRect = rail.getBoundingClientRect();
		return { sceneRect, railY: Math.max(10, railRect.bottom - sceneRect.top - 2) };
	}

	function restCrane(): void {
		const base = measureBase();
		if (!base) return;
		railY = base.railY;
		crane = { x: Math.max(30, base.sceneRect.width - 46), depth: 16, held: null };
	}

	$effect(() => {
		if (rounds === null || won || !decided || !unlocked) return;
		const idx = roundIndex;
		const deal = dealKey;
		const el = sceneEl;
		if (!el || idx < 0 || deal < 0) return;
		void tick().then(() => {
			if (!alive || busy || solved) return;
			restCrane();
		});
	});

	$effect(() => {
		const el = sceneEl;
		if (!el) return;
		const onResize = () => {
			if (!busy && !solved && !won) restCrane();
		};
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	});

	function startRound(): void {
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
		pips = Array.from({ length: PATTERN_ROUNDS }, () => false);
		feedback = null;
		wrongValue = null;
		won = false;
		solved = false;
		landed = false;
		picked = null;
		busy = false;
		crane = { x: 0, depth: 16, held: null };
		dealKey += 1;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = [false, false, false];
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		won = false;
		solved = false;
		landed = false;
		picked = null;
		busy = false;
		decided = true;
		const cleared = loadProgress(localStorage)['pattern'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || busy || solved) return;
		manualHints += 1;
		poke();
	}

	function finishLevel(): void {
		clearTimers();
		idleHint = false;
		won = true;
		playSfx('win');
		const progress = loadProgress(localStorage);
		clearLevel(progress, 'pattern', levelNumber);
		saveProgress(progress, localStorage);
	}

	function answer(color: ColorId): void {
		if (won || rounds === null || current === null || busy || solved || !unlocked) return;
		const snapshot = rounds;
		poke();
		if (color !== current.answer) {
			misses += 1;
			wrongValue = color;
			feedback = 'wrong';
			busy = true;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongValue = null;
				busy = false;
			}, WRONG_MS);
			return;
		}
		// Accepted: start the crane loading trip.
		clearWrongTimer();
		clearAdvanceTimer();
		clearCraneTimers();
		clearIdleTimer();
		busy = true;
		solved = true;
		landed = false;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongValue = null;
		picked = null;
		playSfx('tap');

		let crateX = 0;
		let slotX = 0;
		let reachDepth = 16;
		let dropDepth = 16;
		let restX = 378;
		const el = sceneEl;
		const base = measureBase();
		const crateEl = el?.querySelector<HTMLElement>(`.pat-crate[data-color="${color}"]`);
		const slotEl = el?.querySelector<HTMLElement>('.pat-slot');
		if (el && base && crateEl && slotEl) {
			const { sceneRect, railY: baseRailY } = base;
			const crateRect = crateEl.getBoundingClientRect();
			const slotRect = slotEl.getBoundingClientRect();
			restX = Math.max(30, sceneRect.width - 46);
			crateX = crateRect.left + crateRect.width / 2 - sceneRect.left;
			slotX = slotRect.left + slotRect.width / 2 - sceneRect.left;
			const crateCenterY = crateRect.top + crateRect.height / 2 - sceneRect.top;
			const slotCenterY = slotRect.top + slotRect.height / 2 - sceneRect.top;
			reachDepth = Math.max(8, crateCenterY - baseRailY - 33);
			dropDepth = Math.max(8, slotCenterY - baseRailY - 33);
			railY = baseRailY;
		}
		crane = { x: crateX, depth: reachDepth, held: null };

		const schedule = (delay: number, fn: () => void) => {
			const timer = setTimeout(() => {
				craneTimers.delete(timer);
				if (!alive) return;
				fn();
			}, delay);
			craneTimers.add(timer);
		};
		schedule(LIFT_MS, () => {
			picked = color;
			crane = { x: crateX, depth: 18, held: color };
		});
		schedule(TRAVEL_MS, () => {
			crane = { x: slotX, depth: 18, held: color };
		});
		schedule(DROP_MS, () => {
			crane = { x: slotX, depth: dropDepth, held: color };
		});
		schedule(LAND_MS, () => {
			landed = true;
			picked = null;
			feedback = 'correct';
			crane = { x: slotX, depth: 18, held: null };
			pips = pips.map((done, index) => (index === roundIndex ? true : done));
			playSfx('correct');
		});
		schedule(REST_MS, () => {
			crane = { x: restX, depth: 16, held: null };
			busy = false;
			clearAdvanceTimer();
			advanceTimer = setTimeout(() => {
				advanceTimer = null;
				if (!alive) return;
				feedback = null;
				if (roundIndex + 1 >= snapshot.length) {
					finishLevel();
				} else {
					roundIndex += 1;
					solved = false;
					landed = false;
					picked = null;
					dealKey += 1;
					startRound();
				}
			}, HOLD_MS);
		});
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet miniSparks()}
	<span class="mini-sparks" aria-hidden="true">
		{#each MINI_SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 35}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

{#snippet engine()}
	<span class="train-engine" aria-hidden="true">
		<i class="eng-cab"></i>
		<i class="eng-window"></i>
		<i class="eng-boiler"></i>
		<i class="eng-funnel"></i>
		<i class="eng-puff p1"></i>
		<i class="eng-puff p2"></i>
		<i class="eng-wheel w1"></i>
		<i class="eng-wheel w2"></i>
	</span>
{/snippet}

{#snippet craneRig(rig: { x: number; depth: number; held: ColorId | null })}
	<span class="crane-rail" aria-hidden="true"></span>
	<span class="crane-post l" aria-hidden="true"></span>
	<span class="crane-post r" aria-hidden="true"></span>
	<span
		class="crane-rig"
		style={`transform: translateX(${rig.x}px); --drop: ${rig.depth}px;`}
		aria-hidden="true"
	>
		<span class="crane-trolley"></span>
		<span class="pat-bell"></span>
		<span class="crane-cable"></span>
		<span class="crane-grabber"></span>
		{#if rig.held}
			<span class="crane-held">
				<span class="crane-held-sticker">
					<ShapeArt shape="circle" color={rig.held} i={0} />
				</span>
			</span>
		{/if}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.pat_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="prompt">…</p>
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

			<div class="pat-stage">
				<p class="pat-prompt">{m.pat_prompt()}</p>
				<p class="pat-help">{m.pat_meadow_help()}</p>
				<div class="pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="pip" class:full={done}></span>
					{/each}
				</div>

				{#if current}
					<div
						class="pat-scene"
						class:solved={landed}
						bind:this={sceneEl}
						style={`--rail-y: ${railY}px;`}
					>
						<span class="pat-sun" aria-hidden="true"></span>
						<span class="pat-cloud c1" aria-hidden="true"></span>
						<span class="pat-cloud c2" aria-hidden="true"></span>
						<span class="pat-cloud c3" aria-hidden="true"></span>
						<span class="pat-hills" aria-hidden="true"></span>
						<span class="pat-hut" aria-hidden="true"></span>
						<span class="pat-tree t1" aria-hidden="true"></span>
						<span class="pat-tree t2" aria-hidden="true"></span>
						<span class="pat-tree t3" aria-hidden="true"></span>
						<span class="pat-fence" aria-hidden="true"></span>
						<span class="pat-sign" aria-hidden="true">{m.pat_sign()}</span>
						<i class="pat-butterfly b1" aria-hidden="true"></i>
						<i class="pat-butterfly b2" aria-hidden="true"></i>
						<i class="pat-flower f1" aria-hidden="true"></i>
						<i class="pat-flower f2" aria-hidden="true"></i>
						<i class="pat-flower f3" aria-hidden="true"></i>
						<i class="pat-flower f4" aria-hidden="true"></i>
						<i class="pat-flower f5" aria-hidden="true"></i>
						<i class="pat-flower f6" aria-hidden="true"></i>

						{@render craneRig(crane)}

						<div class="train-row pat-row" role="img" aria-label={sequenceLabel(current, landed)}>
							{@render engine()}
							{#each current.shown as color, index (dealKey * 10 + index)}
								<span class="train-car">
									<span class="car-load">
										<ShapeArt shape="circle" {color} i={index} />
									</span>
									<i class="car-wheel w1"></i>
									<i class="car-wheel w2"></i>
								</span>
							{/each}
							<span
								class="train-car train-slot pat-slot"
								class:filled={landed}
								class:hint-pulse={hint === 1 && !won}
								data-slot="answer"
							>
								{#if landed}
									<span class="car-load slot-pop">
										<ShapeArt
											shape="circle"
											color={current.answer}
											happy={true}
											i={current.shown.length}
										/>
									</span>
									{@render miniSparks()}
								{:else}
									<span class="car-empty" aria-hidden="true">?</span>
								{/if}
								<i class="car-wheel w1"></i>
								<i class="car-wheel w2"></i>
							</span>
						</div>

						<div class="pat-platform">
							<span class="tray-label">{trayLabel}</span>
							<div class="pat-crates">
								{#each current.options as color, i (color)}
									<button
										class="crate-btn pat-crate"
										class:picked={picked === color}
										class:chosen={landed && color === current.answer}
										class:dim={landed && color !== current.answer}
										class:wrong={feedback === 'wrong' && wrongValue === color}
										class:glow={hint >= 2 && !solved && !landed && color === current.answer}
										type="button"
										data-color={color}
										disabled={busy || solved}
										aria-label={colorLabel(color)}
										onclick={() => answer(color)}
									>
										<span class="crate-sticker">
											<ShapeArt
												shape="circle"
												{color}
												happy={landed && color === current.answer}
												{i}
											/>
										</span>
									</button>
								{/each}
							</div>
						</div>
					</div>

					<p
						class="pat-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{feedback === 'correct' ? m.correctTap() : feedback === 'wrong' ? m.tryAgain() : ''}
					</p>

					{#if hint >= 1 && !solved && !landed}
						<div class="hint-box pat-hint">
							{#if hint === 1}
								{m.pat_hint()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<Confetti />
			<div class="win">
				<div class="win-rows" aria-hidden="true">
					{#each rounds ?? [] as round, r (r)}
						<div class="win-row">
							{#each [...round.shown, round.answer] as color, ci (ci)}
								<span class="win-sticker">
									<ShapeArt shape="circle" {color} happy={ci === round.shown.length} i={ci} />
								</span>
							{/each}
						</div>
					{/each}
				</div>
				<h2>{m.levelComplete()}</h2>
				<p class="cheer">{m.cheer()}</p>
				{#if levelNumber >= MAX_PATTERN_LEVEL}
					<p>{m.finishGame()}</p>
				{/if}
				<div class="actions">
					{#if levelNumber < MAX_PATTERN_LEVEL}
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
	.pat-stage {
		max-width: 27rem;
		margin: 0.25rem auto 0;
	}
	.pat-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.pat-help {
		margin: 0 auto 0.35rem;
		max-width: 26rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}
	.pat-stage .pips {
		margin: 0.2rem 0 0.55rem;
	}
	.pat-feedback {
		margin: 0.55rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.pat-feedback.good {
		color: #2f6b33;
	}
	.pat-feedback.retry {
		color: #a0483e;
	}
	.pat-hint {
		margin-top: 0.85rem;
	}
	.win-rows {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.35rem;
		margin: 0.25rem 0 0.65rem;
	}
	.win-row {
		display: flex;
		justify-content: center;
		gap: 0.22rem;
	}
	.win-sticker {
		display: block;
		width: 2rem;
		height: 2rem;
	}
	.win-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	/* Shared sparks */
	.mini-sparks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 4;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		font-style: normal;
		font-size: 1.25rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
		opacity: 0;
		animation: sparkle-burst 0.85s ease-out both;
	}
	.spark:nth-child(3n) {
		color: #f2d24b;
	}
	.spark:nth-child(3n + 1) {
		color: #6aa9e0;
	}
	.spark:nth-child(4n) {
		font-size: 0.95rem;
	}
	.mini-sparks .spark {
		font-size: 0.8rem;
		animation-duration: 0.78s;
	}
	.mini-sparks .spark:nth-child(2n) {
		font-size: 0.66rem;
	}

	/* ── Toy-train row, engine and freight cars ───────────────────────────── */
	.train-row {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.24rem;
		padding: 0.55rem 0.05rem 0.6rem;
	}
	.train-row::after {
		content: '';
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		bottom: 0.16rem;
		height: 0.26rem;
		border-radius: 0.16rem;
		background: repeating-linear-gradient(90deg, #b98a54 0 0.55rem, #8a5f34 0.55rem 0.78rem);
		box-shadow: 0 1px 0 rgba(96, 62, 30, 0.2);
		z-index: 0;
	}
	.train-engine {
		position: relative;
		flex: 0 0 2.05rem;
		width: 2.05rem;
		height: 2.2rem;
		margin-bottom: 0.2rem;
		z-index: 1;
	}
	.eng-cab {
		position: absolute;
		left: 0;
		bottom: 0.24rem;
		width: 0.95rem;
		height: 1.18rem;
		border-radius: 0.28rem 0.28rem 0.12rem 0.12rem;
		border: 2px solid #b55045;
		background: linear-gradient(180deg, #f08c7e, #d76155);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.35);
		z-index: 1;
	}
	.eng-window {
		position: absolute;
		left: 0.17rem;
		bottom: 0.82rem;
		width: 0.38rem;
		height: 0.34rem;
		border-radius: 0.1rem;
		border: 1.5px solid #8a4336;
		background: #cdeaf8;
		z-index: 2;
		transition:
			background 0.25s ease,
			box-shadow 0.25s ease;
	}
	.eng-boiler {
		position: absolute;
		left: 0.64rem;
		bottom: 0.24rem;
		width: 1.4rem;
		height: 0.78rem;
		border-radius: 0.16rem 0.65rem 0.65rem 0.16rem;
		border: 2px solid #b97c16;
		background: linear-gradient(180deg, #f7ce70, #e6a93d);
		z-index: 1;
	}
	.eng-funnel {
		position: absolute;
		left: 1.28rem;
		bottom: 1rem;
		width: 0.34rem;
		height: 0.54rem;
		border-radius: 0.13rem 0.13rem 0 0;
		border: 2px solid #43525f;
		background: #5f7384;
		z-index: 1;
	}
	.eng-funnel::before {
		content: '';
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: -0.16rem;
		height: 0.22rem;
		border-radius: 0.14rem;
		background: #4a5b6a;
		border: 1.5px solid #394854;
	}
	.eng-wheel {
		position: absolute;
		bottom: -0.36rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.eng-wheel.w1 {
		left: 0.1rem;
	}
	.eng-wheel.w2 {
		right: 0.14rem;
	}
	.eng-puff {
		position: absolute;
		left: 1.52rem;
		top: 0.02rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		opacity: 0.65;
		z-index: 0;
	}
	.eng-puff.p2 {
		left: 1.72rem;
		top: -0.26rem;
		width: 0.32rem;
		height: 0.32rem;
		opacity: 0.45;
	}
	.pat-scene.solved .eng-puff.p1 {
		animation: chuff 0.6s ease-out 2;
	}
	.pat-scene.solved .eng-puff.p2 {
		animation: chuff 0.6s ease-out 0.18s 2;
	}
	.pat-scene.solved .train-engine {
		animation: engine-bounce 0.5s ease 2;
	}
	.train-car {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 3.05rem;
		aspect-ratio: 1 / 0.9;
		margin-bottom: 0.2rem;
		border-radius: 0.5rem 0.5rem 0.36rem 0.36rem;
		border: 2.5px solid #b4834c;
		background: linear-gradient(180deg, #f7dda9, #e6bc80);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 2px 0 rgba(96, 62, 30, 0.18);
		display: grid;
		place-items: center;
		z-index: 1;
	}
	.car-load {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.car-load :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.car-wheel {
		position: absolute;
		bottom: -0.42rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8a99a6, #4a5865 60%, #333e48);
		border: 2px solid #2c353d;
		z-index: 2;
	}
	.car-wheel.w1 {
		left: 0.2rem;
	}
	.car-wheel.w2 {
		right: 0.2rem;
	}
	.train-slot {
		border-style: dashed;
		border-color: #b4834c;
		background: rgba(255, 251, 240, 0.74);
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.train-slot.filled {
		border-style: solid;
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.22),
			0 2px 0 rgba(96, 62, 30, 0.18);
	}
	.train-slot.hint-pulse {
		border-color: var(--honey);
		animation: pat-slot-pulse 1.1s ease-in-out infinite;
	}
	.car-empty {
		display: grid;
		place-items: center;
		width: 60%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px dashed #b4834c;
		color: #8a6a45;
		font-weight: 800;
		font-size: 1.05rem;
	}
	.train-slot .mini-sparks {
		inset: -1.4rem;
	}
	.slot-pop {
		animation: wagon-pop 0.45s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}

	/* ── Gantry crane ─────────────────────────────────────────────────────── */
	.crane-rail {
		position: absolute;
		left: 0.65rem;
		right: 0.65rem;
		top: 0.68rem;
		height: 0.42rem;
		z-index: 4;
		border-radius: 0.22rem;
		border: 2px solid #2f7a80;
		background: repeating-linear-gradient(90deg, #7fc3c0 0 0.8rem, #5fa9ab 0.8rem 1.6rem);
		box-shadow: 0 2px 0 rgba(40, 60, 80, 0.2);
	}
	.crane-rail::before,
	.crane-rail::after {
		content: '';
		position: absolute;
		top: -0.22rem;
		width: 0.34rem;
		height: 0.86rem;
		border-radius: 0.14rem;
		background: #e3ad4a;
		border: 2px solid #a97416;
	}
	.crane-rail::before {
		left: -0.05rem;
	}
	.crane-rail::after {
		right: -0.05rem;
	}
	.crane-post {
		position: absolute;
		top: 1.05rem;
		bottom: 0.5rem;
		z-index: 0;
		width: 0.34rem;
		border-radius: 0.15rem;
		border: 2px solid #3f6f72;
		background: linear-gradient(90deg, #8cc7c3, #5b9ea0);
	}
	.crane-post.l {
		left: 0.62rem;
	}
	.crane-post.r {
		right: 0.62rem;
	}
	.crane-rig {
		position: absolute;
		left: 0;
		top: var(--rail-y, 30px);
		z-index: 6;
		width: 0;
		height: 0;
		pointer-events: none;
		transition: transform 0.3s cubic-bezier(0.3, 0.8, 0.5, 1);
	}
	.crane-trolley {
		position: absolute;
		left: -0.78rem;
		top: -0.34rem;
		z-index: 2;
		width: 1.56rem;
		height: 0.66rem;
		border-radius: 0.28rem;
		border: 2px solid #a97416;
		background: linear-gradient(180deg, #ffe08a, #e6b04a);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.2);
	}
	.crane-trolley::before,
	.crane-trolley::after {
		content: '';
		position: absolute;
		top: 0.36rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #4a5865;
		border: 1.5px solid #2c353d;
	}
	.crane-trolley::before {
		left: 0.16rem;
	}
	.crane-trolley::after {
		right: 0.16rem;
	}
	.pat-bell {
		position: absolute;
		left: 0.52rem;
		top: 0.18rem;
		z-index: 3;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50% 50% 42% 42%;
		border: 1.5px solid #a97416;
		background: radial-gradient(circle at 36% 30%, #fff1b8, #f3c04f 58%, #cf9a2c);
		transform-origin: 50% 0;
	}
	.pat-bell::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.1rem;
		width: 0.14rem;
		height: 0.14rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #8a6421;
	}
	.pat-scene.solved .pat-bell {
		animation: bell-ring 0.55s ease-in-out 2;
	}
	.crane-cable {
		position: absolute;
		left: -1.5px;
		top: 0.2rem;
		z-index: 1;
		width: 3px;
		height: var(--drop, 16px);
		border-radius: 2px;
		background: linear-gradient(90deg, #8a99a6, #4a5865);
		transition: height 0.26s ease;
	}
	.crane-grabber {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px));
		z-index: 2;
		width: 1.4rem;
		height: 0.86rem;
		transform: translateX(-50%);
		transition: top 0.26s ease;
	}
	.crane-grabber::before,
	.crane-grabber::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.62rem;
		height: 0.8rem;
		border: 2.5px solid #52606c;
		border-top: none;
		border-radius: 0 0 0.45rem 0.45rem;
		background: rgba(170, 200, 216, 0.35);
	}
	.crane-grabber::before {
		left: 0;
		rotate: 12deg;
	}
	.crane-grabber::after {
		right: 0;
		rotate: -12deg;
	}
	.crane-held {
		position: absolute;
		left: 0;
		top: calc(0.2rem + var(--drop, 16px) + 0.78rem);
		z-index: 2;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		transform: translateX(-50%);
		border-radius: 0.45rem;
		border: 2px solid #b4834c;
		background: linear-gradient(180deg, #f4d39c, #e0b478);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.18);
		transition: top 0.26s ease;
	}
	.crane-held-sticker {
		display: block;
		width: 82%;
		aspect-ratio: 1;
	}
	.crane-held-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	/* ── Crate option buttons ─────────────────────────────────────────────── */
	.crate-btn {
		position: relative;
		width: 4.2rem;
		height: 4.05rem;
		padding: 0.42rem;
		border-radius: 0.65rem;
		border: 3px solid #b4834c;
		background:
			repeating-linear-gradient(90deg, transparent 0 1rem, rgba(96, 62, 30, 0.12) 1rem 1.06rem),
			linear-gradient(180deg, #f6d8a2, #e2b77a);
		box-shadow:
			0 4px 0 rgba(96, 62, 30, 0.18),
			inset 0 2px 0 rgba(255, 255, 255, 0.42);
		display: grid;
		place-items: center;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			border-color 0.2s ease,
			opacity 0.2s ease;
	}
	.crate-btn:hover:not(:disabled) {
		transform: translateY(-2px);
	}
	.crate-btn::before {
		content: '';
		position: absolute;
		inset: 0.16rem;
		border-radius: 0.35rem;
		border: 2px solid rgba(96, 62, 30, 0.18);
		pointer-events: none;
	}
	.pat-crate::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.22rem;
		width: 0.5rem;
		height: 0.16rem;
		transform: translateX(-50%);
		border-radius: 0.08rem;
		background: linear-gradient(180deg, #ffe08a, #d9a13a);
		border: 1px solid #a97416;
	}
	.crate-btn .crate-sticker {
		position: relative;
		z-index: 1;
		display: block;
		width: 2.55rem;
		aspect-ratio: 1;
		transition: opacity 0.15s ease;
	}
	.crate-sticker :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
	.crate-btn.picked {
		border-style: dashed;
		background: rgba(255, 253, 247, 0.35);
		box-shadow: none;
	}
	.crate-btn.picked .crate-sticker {
		opacity: 0;
	}
	.crate-btn.picked::after {
		opacity: 0;
	}
	.crate-btn.chosen {
		border-color: #6cab6f;
		background: linear-gradient(180deg, #fff8e6, #f2e0bd);
		box-shadow:
			0 0 0 3px rgba(93, 168, 95, 0.25),
			0 4px 0 rgba(96, 62, 30, 0.18);
	}
	.crate-btn.chosen .crate-sticker {
		opacity: 1;
	}
	.crate-btn.dim {
		opacity: 0.36;
	}
	.crate-btn.wrong {
		border-color: var(--coral);
		background: #fde8e5;
		animation: proto-shake 0.45s ease;
	}
	.crate-btn.glow {
		border-color: var(--honey);
		animation: crate-glow 1s ease-in-out infinite;
	}
	.crate-btn:disabled {
		cursor: default;
	}

	/* ── Golden meadow scene ──────────────────────────────────────────────── */
	.pat-scene {
		position: relative;
		overflow: hidden;
		padding: 2.55rem 0.75rem 0.8rem;
		border-radius: 1.5rem;
		border: 3px solid #eed9a8;
		background: linear-gradient(
			180deg,
			#ffe7b2 0%,
			#fff5dd 32%,
			#f5f3d4 48%,
			#c3e193 62%,
			#84bf6f 100%
		);
		box-shadow:
			0 6px 0 rgba(120, 86, 40, 0.12),
			0 12px 20px rgba(120, 86, 40, 0.12);
	}
	.pat-sun {
		position: absolute;
		top: 1.22rem;
		left: 1.32rem;
		z-index: 0;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff9d4, #ffd95e 58%, #f4b83a);
		box-shadow:
			0 0 0 0.34rem rgba(255, 221, 112, 0.32),
			0 0 0 0.7rem rgba(255, 224, 130, 0.16),
			0 0 1.1rem rgba(255, 208, 84, 0.55);
	}
	.pat-cloud {
		position: absolute;
		z-index: 0;
		width: 2.5rem;
		height: 0.76rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow: 0 0.38rem 0 -0.05rem rgba(255, 255, 255, 0.94);
		animation: cloud-drift 9s ease-in-out infinite alternate;
	}
	.pat-cloud::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		top: -0.5rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.pat-cloud::after {
		content: '';
		position: absolute;
		right: 0.45rem;
		top: -0.36rem;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.94);
	}
	.pat-cloud.c1 {
		top: 1.25rem;
		right: 16%;
	}
	.pat-cloud.c2 {
		top: 1.78rem;
		right: 3%;
		scale: 0.62;
		opacity: 0.82;
		animation-delay: -3.5s;
	}
	.pat-cloud.c3 {
		top: 1.86rem;
		left: 26%;
		scale: 0.46;
		opacity: 0.68;
		animation-delay: -6s;
	}
	.pat-hills {
		position: absolute;
		left: -4%;
		right: -4%;
		bottom: -0.5rem;
		height: 48%;
		z-index: 0;
		background:
			radial-gradient(95% 120% at 20% 100%, #c9e69f 0 70%, transparent 71%),
			radial-gradient(85% 115% at 78% 100%, #aadb8c 0 70%, transparent 71%),
			linear-gradient(180deg, #bfe59a, #92c977);
	}
	.pat-hut {
		position: absolute;
		left: 0.8rem;
		top: 3.2rem;
		z-index: 0;
		width: 2.3rem;
		height: 1.5rem;
		border-radius: 0.16rem;
		border: 2px solid #cfa878;
		background:
			linear-gradient(180deg, transparent 0 46%, #b17f5b 46% 100%) 0.32rem 50% / 0.4rem 0.92rem
				no-repeat,
			linear-gradient(180deg, #fff6e2, #f0dcb8);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.12);
	}
	.pat-hut::before {
		content: '';
		position: absolute;
		left: -0.34rem;
		right: -0.34rem;
		top: -0.58rem;
		height: 0.66rem;
		background: linear-gradient(180deg, #e08a5f, #c96f48);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}
	.pat-hut::after {
		content: '';
		position: absolute;
		right: 0.34rem;
		top: 0.36rem;
		width: 0.44rem;
		height: 0.42rem;
		border-radius: 0.06rem;
		border: 1.5px solid #a9745a;
		background: #cdeaf8;
	}
	.pat-tree {
		position: absolute;
		z-index: 0;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #8ecb7d, #5ba268 72%);
		box-shadow: inset -0.18rem -0.2rem 0 rgba(38, 92, 62, 0.2);
	}
	.pat-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.32rem;
		width: 0.2rem;
		height: 0.4rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.1rem 0.1rem;
		background: #8a5f34;
	}
	.pat-tree.t1 {
		left: 3.1rem;
		top: 2.95rem;
		scale: 0.8;
	}
	.pat-tree.t2 {
		right: 0.6rem;
		top: 3.05rem;
	}
	.pat-tree.t3 {
		right: 1.85rem;
		top: 3.45rem;
		scale: 0.68;
	}
	.pat-fence {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 2.12rem;
		height: 0.62rem;
		z-index: 0;
		background:
			linear-gradient(
				180deg,
				transparent 0 0.24rem,
				rgba(255, 253, 247, 0.95) 0.24rem 0.36rem,
				transparent 0.36rem
			),
			repeating-linear-gradient(90deg, #fffdf7 0 0.18rem, transparent 0.18rem 0.46rem);
		border-radius: 0.1rem;
		opacity: 0.92;
	}
	.pat-sign {
		position: absolute;
		left: 2.9rem;
		top: 1.28rem;
		z-index: 3;
		padding: 0.14rem 0.42rem;
		border-radius: 0.3rem;
		border: 2px solid #a97448;
		background: linear-gradient(180deg, #fff6dd, #f3ddb2);
		box-shadow: 0 2px 0 rgba(96, 62, 30, 0.18);
		font-size: 0.46rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		line-height: 1.2;
		color: #6d4a2f;
	}
	.pat-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.5rem;
		height: 0.36rem;
		pointer-events: none;
	}
	.pat-butterfly::before,
	.pat-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.25rem;
		height: 0.3rem;
		border-radius: 0.16rem 0.16rem 0.1rem 0.1rem;
		background: #ffcf5c;
		border: 1.5px solid #c98a2a;
	}
	.pat-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		animation: butterfly-flutter 0.42s ease-in-out infinite alternate;
	}
	.pat-butterfly::after {
		right: 0;
		background: #ffb35c;
		transform-origin: 0 50%;
		animation: butterfly-flutter 0.42s ease-in-out infinite alternate-reverse;
	}
	.pat-butterfly.b1 {
		left: 3.6rem;
		top: 2.4rem;
		animation: butterfly-drift 6s ease-in-out infinite alternate;
	}
	.pat-butterfly.b2 {
		right: 3.4rem;
		top: 2.75rem;
		scale: 0.8;
		animation: butterfly-drift 7.2s ease-in-out -2s infinite alternate-reverse;
	}
	.pat-flower {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd75e 0 30%, #fffdf7 33% 62%, transparent 65%);
		box-shadow: 0 0 0 1px rgba(214, 160, 90, 0.25);
	}
	.pat-flower.f1 {
		left: 0.75rem;
		bottom: 4.35rem;
	}
	.pat-flower.f2 {
		left: 1.35rem;
		bottom: 4.05rem;
		scale: 0.8;
	}
	.pat-flower.f3 {
		right: 0.8rem;
		bottom: 4.35rem;
	}
	.pat-flower.f4 {
		right: 1.4rem;
		bottom: 4.05rem;
		scale: 0.8;
	}
	.pat-flower.f5 {
		left: 2.25rem;
		bottom: 4.5rem;
		scale: 0.62;
	}
	.pat-flower.f6 {
		right: 2.25rem;
		bottom: 4.5rem;
		scale: 0.62;
	}
	.pat-platform {
		position: relative;
		z-index: 1;
		margin-top: 0.55rem;
		padding: 0.5rem 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #d8c3a0;
		background: linear-gradient(180deg, rgba(255, 253, 247, 0.9), rgba(249, 240, 224, 0.92));
		box-shadow: 0 4px 0 rgba(96, 62, 30, 0.1);
	}
	.tray-label {
		display: block;
		text-align: center;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #8a7356;
		margin-bottom: 0.42rem;
	}
	.pat-crates {
		display: flex;
		justify-content: center;
		gap: 0.95rem;
		flex-wrap: wrap;
	}

	@keyframes proto-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -5px 0;
		}
		75% {
			translate: 5px 0;
		}
	}
	@keyframes sparkle-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		22% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(20deg);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
		}
	}
	@keyframes wagon-pop {
		0% {
			scale: 0.55;
			translate: 0 -0.3rem;
			opacity: 0;
		}
		60% {
			opacity: 1;
		}
		100% {
			scale: 1;
			translate: 0 0;
			opacity: 1;
		}
	}
	@keyframes chuff {
		0% {
			opacity: 0.85;
			translate: 0 0;
			scale: 0.7;
		}
		100% {
			opacity: 0;
			translate: 0.45rem -1.1rem;
			scale: 1.45;
		}
	}
	@keyframes engine-bounce {
		0%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
		50% {
			translate: 0 -0.14rem;
			rotate: -2deg;
		}
	}
	@keyframes cloud-drift {
		0% {
			translate: -0.35rem 0;
		}
		100% {
			translate: 0.35rem 0.1rem;
		}
	}
	@keyframes bell-ring {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-16deg);
		}
		50% {
			transform: rotate(12deg);
		}
		75% {
			transform: rotate(-8deg);
		}
	}
	@keyframes butterfly-flutter {
		from {
			transform: scaleY(0.45) rotate(-8deg);
		}
		to {
			transform: scaleY(1) rotate(8deg);
		}
	}
	@keyframes butterfly-drift {
		from {
			translate: -0.5rem -0.2rem;
		}
		to {
			translate: 0.6rem 0.35rem;
		}
	}
	@keyframes pat-slot-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.3),
				0 2px 0 rgba(96, 62, 30, 0.18);
		}
		50% {
			box-shadow:
				0 0 0 8px rgba(245, 166, 35, 0.45),
				0 2px 0 rgba(96, 62, 30, 0.18);
		}
	}
	@keyframes crate-glow {
		0%,
		100% {
			box-shadow:
				0 0 0 4px rgba(245, 166, 35, 0.32),
				0 4px 0 rgba(96, 62, 30, 0.18);
		}
		50% {
			box-shadow:
				0 0 0 8px rgba(245, 166, 35, 0.5),
				0 4px 0 rgba(96, 62, 30, 0.18);
		}
	}

	@media (max-width: 760px) {
		.pat-prompt {
			font-size: 1.7rem;
		}
		.train-row {
			gap: 0.16rem;
			padding-left: 0;
			padding-right: 0;
		}
		.crate-btn {
			width: 3.85rem;
			height: 3.8rem;
		}
		.crate-btn .crate-sticker {
			width: 2.35rem;
		}
		.pat-crates {
			gap: 0.75rem;
		}
		.pat-scene {
			padding: 2.45rem 0.55rem 0.78rem;
			border-radius: 1.3rem;
		}
		.win-sticker {
			width: 1.55rem;
			height: 1.55rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pat-scene.solved .eng-puff.p1,
		.pat-scene.solved .eng-puff.p2,
		.pat-scene.solved .train-engine,
		.pat-scene.solved .pat-bell,
		.slot-pop,
		.pat-cloud,
		.pat-butterfly,
		.pat-butterfly.b1,
		.pat-butterfly.b2,
		.pat-butterfly::before,
		.pat-butterfly::after,
		.train-slot.hint-pulse,
		.crate-btn.wrong,
		.crate-btn.glow,
		.spark {
			animation: none;
		}
		.spark,
		.mini-sparks {
			display: none;
		}
		.crane-rig,
		.crane-cable,
		.crane-grabber,
		.crane-held,
		.eng-window,
		.train-slot,
		.crate-btn {
			transition: none;
		}
	}
</style>
