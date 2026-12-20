<script lang="ts">
	/**
	 * How many sides? — Shape garden.
	 * In Bunny's sunny garden a wooden flower sign shows a shape. The child counts
	 * its straight sides and taps the matching number flower pot. On a right pot
	 * the sign glows green with a happy face, honey side markers pop around every
	 * side (120 ms stagger), six sparks fly and Bunny hops. The honey pip waits
	 * through the 1040 ms hold, then fills and advances the round or wins the
	 * level. A wrong pot wobbles coral for a 900 ms lock (pots ignored, misses
	 * counted, no fail state). Hints arrive after 20 s idle or ? Help.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SIDES_LEVEL,
		SIDES,
		SIDES_ROUNDS,
		getSidesLevel,
		pickRounds,
		type SideShape,
		type SidesRound
	} from '#lib/sides.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import SidesArt from '#lib/components/SidesArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const PETAL_COLORS = ['#f4a3a3', '#9b7ed9', '#f5a623'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const BLOOMS = [
		{ x: '5%', c: '#f4a3a3', d: '0s' },
		{ x: '15%', c: '#f5a623', d: '-1.2s' },
		{ x: '79%', c: '#9b7ed9', d: '-2s' },
		{ x: '91%', c: '#5aa9e6', d: '-0.7s' }
	] as const;

	interface SideMarker {
		index: number;
		/** Marker position in the SidesArt 64×64 viewBox, just outside the side midpoint. */
		x: number;
		y: number;
		/** Outward normal angle in degrees. */
		angle: number;
		/** Side midpoint in the 64×64 viewBox. */
		midX: number;
		midY: number;
	}

	/** One tick per straight side, placed just outside each side midpoint. */
	function sideMarkerGeometry(shape: SideShape, offset = 4.8): SideMarker[] {
		const sides = SIDES[shape];
		const cx = 32;
		const cy = shape === 'triangle' ? 34 : shape === 'pentagon' ? 33 : 32;
		const radius = 22;
		let vertices: { x: number; y: number }[];
		if (shape === 'square') {
			vertices = [
				{ x: 14, y: 14 },
				{ x: 50, y: 14 },
				{ x: 50, y: 50 },
				{ x: 14, y: 50 }
			];
		} else {
			const start = sides === 6 ? -Math.PI / 2 + Math.PI / 6 : -Math.PI / 2;
			vertices = Array.from({ length: sides }, (_, index) => {
				const angle = start + (index * 2 * Math.PI) / sides;
				return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
			});
		}
		return vertices.map((a, index) => {
			const b = vertices[(index + 1) % vertices.length];
			const midX = (a.x + b.x) / 2;
			const midY = (a.y + b.y) / 2;
			const dx = midX - cx;
			const dy = midY - cy;
			const length = Math.hypot(dx, dy) || 1;
			const nx = dx / length;
			const ny = dy / length;
			const angle = (Math.atan2(ny, nx) * 180) / Math.PI;
			return {
				index,
				x: Number((midX + nx * offset).toFixed(2)),
				y: Number((midY + ny * offset).toFixed(2)),
				angle: Number(angle.toFixed(1)),
				midX: Number(midX.toFixed(2)),
				midY: Number(midY.toFixed(2))
			};
		});
	}

	let rounds = $state<SidesRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: SIDES_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongValue = $state<number | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let motionQuery: MediaQueryList | null = null;
	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSidesLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const hint = $derived(hintStage(misses, manualHints, idleHint));
	const solved = $derived(feedback === 'correct' && picked !== null);
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const markers = $derived(current ? sideMarkerGeometry(current.shape) : []);
	const hintsVisible = $derived(hint >= 1 && current !== null && !won);
	const phase = $derived(won ? 'done' : 'answer');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/sides', { locale }));
	const nextHref = $derived(localizeHref(`/play/sides/${levelNumber + 1}`, { locale }));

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

	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}

	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function resetMarks(): void {
		feedback = null;
		picked = null;
		wrongValue = null;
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
		resetMarks();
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
		pips = Array.from({ length: SIDES_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SIDES_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['sides'].cleared, levelNumber);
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

	function answer(value: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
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
					clearLevel(progress, 'sides', levelNumber);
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
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.sides_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="sd-prompt">…</p>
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
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="sd-wrap">
				<p class="sd-prompt">{m.sides_prompt()}</p>
				<p class="sd-helper-line">{m.sides_garden_hint()}</p>
				<div class="sd-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span class="sd-pip" class:full={done} data-pip={index}></span>
					{/each}
				</div>
			</div>
		{/if}

		{#if won && !reduced}
			<Confetti />
		{/if}

		{#key roundIndex}
			<div
				class="sd-stage"
				class:good={solved}
				class:wrong={wrongActive}
				data-phase={phase}
				data-board={won ? SIDES_ROUNDS : roundIndex + 1}
				data-level={levelNumber}
				data-shape={current?.shape ?? ''}
				data-answer={current?.answer ?? ''}
				data-feedback={feedback ?? ''}
				data-misses={misses}
				data-hint={hint}
			>
				{#if won}
					<div class="win sd-win" data-win="true">
						<div class="win-art sd-win-art" aria-hidden="true">
							<span class="win-fruit sd-win-fruit"><FruitArt fruit="apple" i={0} /></span>
							<span class="win-fruit sd-win-fruit"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="win-stars sd-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_SIDES_LEVEL}
							<p class="sd-finish">{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_SIDES_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				{:else if current}
					<div class="sd-scene" aria-hidden="true">
						<span class="sd-sun"></span>
						<span class="sd-cloud c1"></span>
						<span class="sd-cloud c2"></span>
						<span class="sd-hill h1"></span>
						<span class="sd-hill h2"></span>
						<span class="sd-fence"></span>
						<span class="sd-grass"></span>
						{#each BLOOMS as bloom (bloom.x)}
							<span class="sd-bloom" style={`--x:${bloom.x}; --c:${bloom.c}; --d:${bloom.d};`}>
								<i></i><b></b>
							</span>
						{/each}
						<span class="sd-butterfly b1"><i></i><i></i></span>
						<span class="sd-butterfly b2"><i></i><i></i></span>
					</div>
					<div class="sd-garden">
						<div class="sd-bunny" class:hop={solved} class:oops={wrongActive} aria-hidden="true">
							<span class="sd-bunny-art"><BunnyFace emotion="happy" i={roundIndex} /></span>
							<span class="sd-bunny-hat"></span>
							<span class="sd-bunny-can"><i></i></span>
						</div>
						<div class="sd-sign-wrap">
							<span class="sd-post" aria-hidden="true"></span>
							<div class="shape-card sd-card" class:good={solved}>
								<div class="shape-frame">
									<SidesArt shape={current.shape} happy={solved} i={roundIndex} />
									{#if solved}
										<span class="side-marks sd-marks" aria-hidden="true">
											{#each markers as mark, i (i)}
												<span
													class="side-mark sd-mark"
													data-side-mark
													data-side-index={i}
													style={`left:${((mark.x / 64) * 100).toFixed(2)}%; top:${((mark.y / 64) * 100).toFixed(2)}%; --i:${i}; --rot:${(mark.angle + 90).toFixed(1)}deg;`}
												>
													<i></i>
												</span>
											{/each}
										</span>
										<span class="side-burst sd-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="side-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							</div>
						</div>
					</div>
					<div class="sd-pots" role="group" aria-label={m.sides_prompt()}>
						{#each current.options as option, index (option)}
							<button
								type="button"
								class="sd-option"
								class:good={solved && picked === option}
								class:wrong={wrongActive && wrongValue === option}
								data-value={option}
								disabled={feedback !== null}
								onclick={() => answer(option)}
							>
								<span
									class="sd-pot-bloom"
									aria-hidden="true"
									style={`--petal:${PETAL_COLORS[index % PETAL_COLORS.length]};`}
								>
									<i></i>
								</span>
								<b>{option}</b>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/key}

		{#if !won && current}
			<div class="sd-wrap">
				<p
					class="feedback sd-feedback"
					class:good={solved}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if solved}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
				{#if hintsVisible}
					<div class="hint-box sd-hint" data-hint-box>
						{#if hint === 1}
							{m.sides_garden_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>
{/if}

<style>
	.sd-wrap {
		max-width: 44rem;
		margin: 0.25rem auto 0;
	}

	.sd-prompt {
		margin: 0.35rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sd-helper-line {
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

	.sd-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.55rem auto 0.6rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.sd-pip {
		display: block;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background-color: #fffaf0;
		border: 2px solid #d9b27c;
		transition:
			background-color 100ms ease,
			border-color 100ms ease,
			transform 100ms ease;
	}

	.sd-pip.full {
		background-color: #ffd66e;
		border-color: #f5a623;
		transform: scale(1.06);
	}

	.sd-pip:not(.full) {
		animation: sd-pip-idle 2.4s ease-in-out infinite;
	}

	@keyframes sd-pip-idle {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	.sd-feedback {
		margin-top: 0.45rem;
		min-height: 2rem;
		font-size: 1.4rem;
	}

	.sd-hint {
		margin-top: 0.7rem;
		padding: 0.75rem 1.1rem;
		font-size: 1.1rem;
	}

	/* ── Shape card, marks, sparks ─────────────────────────────────────────── */
	.sd-stage {
		position: relative;
		overflow: hidden;
		isolation: isolate;
		border-radius: 1.25rem;
		min-height: 20.5rem;
		padding: 1.15rem 0.9rem 1.2rem;
		border: 3px solid #bfe0ae;
		background-color: #d7efff;
		background-image: linear-gradient(
			#bfe9ff 0%,
			#e9f8ff 40%,
			#d9f2c6 41%,
			#a8da86 76%,
			#83c669 100%
		);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
	}

	.shape-card {
		position: relative;
		z-index: 1;
	}

	.shape-frame {
		position: relative;
		display: grid;
		place-items: center;
		overflow: visible;
	}

	.shape-frame :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.side-marks {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.side-mark {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		transform: translate(-50%, -50%);
	}

	.side-mark i {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-mark i {
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #fff7ec 0 20%, #ffd66e 24% 56%, #f5a623 62%);
		border: 2px solid #a86412;
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.75);
	}

	.sd-mark {
		animation: sd-mark-in 360ms ease both;
		animation-delay: calc(var(--i) * 120ms);
	}

	@keyframes sd-mark-in {
		0% {
			transform: translate(-50%, -50%) scale(0.2);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.25);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	.side-burst {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 4;
	}

	.side-spark {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background-color: #f5a623;
		box-shadow: 0 0 0 2px #fff7ec;
		opacity: 0;
		animation: side-spark-fly 680ms ease-out both;
		animation-delay: var(--delay);
	}

	.side-spark:nth-child(2n) {
		background-color: #ffd66e;
	}

	.side-spark:nth-child(3n) {
		background-color: #5fae62;
	}

	@keyframes side-spark-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
			opacity: 0;
		}
	}

	/* ── Sunny garden scene ────────────────────────────────────────────────── */
	.sd-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.sd-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.1rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffd45c 62%, #f5a623);
		box-shadow: 0 0 1.7rem rgba(255, 206, 84, 0.8);
		animation: sd-sun-pulse 4s ease-in-out infinite alternate;
	}

	@keyframes sd-sun-pulse {
		0% {
			transform: scale(0.94);
			box-shadow: 0 0 1.2rem rgba(255, 206, 84, 0.65);
		}
		100% {
			transform: scale(1.06);
			box-shadow: 0 0 2rem rgba(255, 206, 84, 0.9);
		}
	}

	.sd-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: sd-cloud-drift 14s ease-in-out infinite alternate;
	}

	.sd-cloud::before,
	.sd-cloud::after {
		content: '';
		position: absolute;
		background: #ffffff;
		border-radius: 50%;
	}

	.sd-cloud::before {
		width: 2rem;
		height: 2rem;
		top: -0.95rem;
		left: 0.65rem;
	}

	.sd-cloud::after {
		width: 1.45rem;
		height: 1.45rem;
		top: -0.65rem;
		right: 0.55rem;
	}

	.sd-cloud.c1 {
		top: 1.2rem;
		left: 7%;
	}

	.sd-cloud.c2 {
		top: 2.2rem;
		right: 24%;
		transform: scale(0.82);
		animation-duration: 18s;
		animation-direction: alternate-reverse;
	}

	@keyframes sd-cloud-drift {
		from {
			translate: -0.8rem 0;
		}
		to {
			translate: 0.9rem 0;
		}
	}

	.sd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sd-hill.h1 {
		left: -10%;
		bottom: 22%;
		width: 70%;
		height: 19%;
		background: #8ccf73;
	}

	.sd-hill.h2 {
		right: -12%;
		bottom: 22%;
		width: 66%;
		height: 16%;
		background: #79c161;
	}

	.sd-fence {
		position: absolute;
		left: -2%;
		right: -2%;
		bottom: 21%;
		height: 2.3rem;
		background-image: repeating-linear-gradient(
			90deg,
			#fff8e8 0 0.52rem,
			rgba(255, 248, 232, 0) 0.52rem 1.22rem
		);
		opacity: 0.88;
	}

	.sd-fence::before,
	.sd-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.3rem;
		border-radius: 999px;
		background: #f1dfc0;
	}

	.sd-fence::before {
		top: 0.42rem;
	}

	.sd-fence::after {
		top: 1.35rem;
	}

	.sd-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 23%;
		background-color: #79c161;
		background-image: linear-gradient(#8ed075, #63b258);
		border-top: 3px solid #a9dd8f;
	}

	.sd-bloom {
		position: absolute;
		left: var(--x);
		bottom: 3%;
		width: 1.5rem;
		height: 2.7rem;
	}

	.sd-bloom i {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.18rem;
		height: 1.7rem;
		transform: translateX(-50%);
		background: #3f8f42;
	}

	.sd-bloom b {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow:
			0 -0.52rem 0 var(--c),
			0.5rem -0.16rem 0 var(--c),
			0.31rem 0.45rem 0 var(--c),
			-0.31rem 0.45rem 0 var(--c),
			-0.5rem -0.16rem 0 var(--c);
		transform: translateX(-50%);
		animation: sd-bloom-sway 3.2s ease-in-out infinite alternate;
		animation-delay: var(--d);
		transform-origin: 50% 2rem;
	}

	@keyframes sd-bloom-sway {
		from {
			rotate: -7deg;
		}
		to {
			rotate: 7deg;
		}
	}

	.sd-butterfly {
		position: absolute;
		width: 1.5rem;
		height: 1.1rem;
		animation: sd-butterfly-flit 5s ease-in-out infinite;
	}

	.sd-butterfly i {
		position: absolute;
		top: 0;
		width: 0.66rem;
		height: 0.95rem;
		border-radius: 65% 65% 50% 50%;
		background: #f7c948;
		border: 1.5px solid #c9932a;
		animation: sd-wing-flap 0.5s ease-in-out infinite alternate;
	}

	.sd-butterfly i:last-child {
		right: 0;
		background: #b79bea;
		border-color: #7e62b8;
	}

	.sd-butterfly i:first-child {
		left: 0;
		transform-origin: right center;
	}

	.sd-butterfly i:last-child {
		transform-origin: left center;
	}

	.sd-butterfly.b1 {
		top: 27%;
		left: 11%;
	}

	.sd-butterfly.b2 {
		top: 34%;
		right: 9%;
		animation-delay: -2.2s;
	}

	@keyframes sd-butterfly-flit {
		0%,
		100% {
			translate: 0 0;
			rotate: -6deg;
		}
		30% {
			translate: 0.5rem -0.55rem;
			rotate: 5deg;
		}
		65% {
			translate: -0.35rem -0.25rem;
			rotate: -3deg;
		}
	}

	@keyframes sd-wing-flap {
		from {
			transform: scaleX(1);
		}
		to {
			transform: scaleX(0.45);
		}
	}

	/* ── Bunny gardener + wooden sign ──────────────────────────────────────── */
	.sd-garden {
		position: relative;
		z-index: 1;
		width: 100%;
		min-height: 12.6rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.sd-bunny {
		position: absolute;
		left: 6%;
		bottom: 0.35rem;
		width: 4.9rem;
		height: 5.7rem;
	}

	.sd-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.sd-bunny-hat {
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 3.2rem;
		height: 0.48rem;
		transform: translateX(-50%) rotate(-6deg);
		border-radius: 999px;
		background: #e8c06a;
		border: 2px solid #b98d3a;
	}

	.sd-bunny-hat::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.92rem;
		width: 1.7rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		background: #e8c06a;
		border: 2px solid #b98d3a;
		border-bottom: 0;
	}

	.sd-bunny-can {
		position: absolute;
		right: -1.25rem;
		bottom: 0.25rem;
		width: 1.55rem;
		height: 1.35rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: #5aa9e6;
		border: 2px solid #3479b5;
	}

	.sd-bunny-can i {
		position: absolute;
		left: -0.85rem;
		top: 0.3rem;
		width: 0.95rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #5aa9e6;
		border: 2px solid #3479b5;
		transform: rotate(-24deg);
	}

	.sd-bunny.hop {
		animation: sd-bunny-hop 560ms ease;
	}

	.sd-bunny.oops {
		animation: sd-bunny-oops 460ms ease;
	}

	@keyframes sd-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.85rem) scale(1.05);
		}
		65% {
			transform: translateY(0.08rem) scale(0.98);
		}
	}

	@keyframes sd-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.35rem) rotate(-5deg);
		}
		55% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		80% {
			transform: translateX(-0.15rem) rotate(-2deg);
		}
	}

	.sd-sign-wrap {
		position: relative;
		padding-bottom: 1.9rem;
		margin-bottom: -1.9rem;
	}

	.sd-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.8rem;
		height: 2.3rem;
		transform: translateX(-50%);
		background: linear-gradient(#b3753d, #8d5225);
		border: 2px solid #7a4520;
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		z-index: 0;
	}

	.sd-card {
		width: 12.2rem;
		padding: 0.55rem;
		border: 4px solid #a8642e;
		border-radius: 1.1rem;
		background-color: #dfa15b;
		background-image: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.14) 0 0.5rem,
			rgba(120, 70, 25, 0.12) 0.5rem 1rem
		);
		box-shadow:
			0 0.45rem 0 #8d5225,
			0 0.7rem 1rem rgba(80, 50, 20, 0.22);
		transition:
			box-shadow 100ms ease,
			border-color 100ms ease,
			background-color 100ms ease;
	}

	.sd-card .shape-frame {
		width: 10.4rem;
		height: 10.4rem;
		border: 3px solid #f0dfc8;
		border-radius: 0.85rem;
		background-color: #fffaf0;
		transition:
			background-color 100ms ease,
			border-color 100ms ease;
	}

	.sd-card.good {
		border-color: #5fae62;
		box-shadow:
			0 0 0 0.25rem rgba(95, 174, 98, 0.35),
			0 0 1.5rem rgba(95, 174, 98, 0.75),
			0 0.45rem 0 #3f8f42;
	}

	.sd-card.good .shape-frame {
		background-color: #f0faea;
		border-color: #5fae62;
	}

	/* ── Number flower pots ────────────────────────────────────────────────── */
	.sd-pots {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1.35rem;
		padding-top: 1.85rem;
	}

	.sd-option {
		position: relative;
		width: 5.6rem;
		height: 5rem;
		padding: 0;
		display: grid;
		place-items: center;
		border: 3px solid #9b4a1f;
		border-radius: 0.55rem 0.55rem 1.3rem 1.3rem;
		background-color: #d9793f;
		background-image: linear-gradient(rgba(255, 255, 255, 0.18), rgba(0, 0, 0, 0.12));
		color: #fff7ec;
		box-shadow:
			0 0.4rem 0 #a8552a,
			0 0.65rem 0.9rem rgba(80, 45, 20, 0.25);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 100ms ease,
			box-shadow 100ms ease,
			background-color 100ms ease,
			border-color 100ms ease,
			color 100ms ease;
	}

	.sd-option b {
		font-size: 2.45rem;
		font-weight: 900;
		line-height: 1;
		text-shadow: 0 0.12rem 0 rgba(90, 40, 10, 0.5);
	}

	.sd-pot-bloom {
		position: absolute;
		top: -1.65rem;
		left: 50%;
		width: 1.5rem;
		height: 1.5rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.sd-pot-bloom::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.25rem;
		width: 0.18rem;
		height: 0.95rem;
		transform: translateX(-50%);
		background: #3f8f42;
		border-radius: 999px;
	}

	.sd-pot-bloom i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow:
			0 -0.5rem 0 var(--petal),
			0.48rem -0.15rem 0 var(--petal),
			0.3rem 0.42rem 0 var(--petal),
			-0.3rem 0.42rem 0 var(--petal),
			-0.48rem -0.15rem 0 var(--petal);
		transform: translate(-50%, -50%);
	}

	.sd-option.good {
		background-color: #e6f7df;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			0 0.4rem 0 #3f8f42,
			0 0 0 0.25rem rgba(95, 174, 98, 0.3);
		animation: sd-pot-hop 460ms ease;
	}

	.sd-option.good b {
		text-shadow: none;
	}

	.sd-option.wrong {
		background-color: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			0 0.4rem 0 #c94a44,
			0 0 0 0.25rem rgba(228, 87, 79, 0.25);
		animation: sd-pot-shake 460ms ease;
	}

	.sd-option.wrong b {
		text-shadow: none;
	}

	.sd-option:disabled {
		cursor: default;
	}

	.sd-option:disabled:not(.good):not(.wrong) {
		opacity: 0.58;
	}

	@keyframes sd-pot-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.45rem) scale(1.07);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sd-pot-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.sd-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		background-image: none;
		border-color: transparent;
	}

	.sd-win {
		position: relative;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.sd-win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.85rem;
	}

	.sd-win .cheer {
		margin: 0 0 0.4rem;
		font-size: 1.4rem;
	}

	.sd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		height: auto;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background-color: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sd-win-fruit {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.sd-win-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.35rem;
		line-height: 1;
	}

	.sd-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.sd-finish {
		margin: 0.25rem 0 0.6rem;
		color: var(--ink-soft);
		font-weight: 700;
	}

	.sd-win .actions {
		margin-top: 1rem;
	}

	/* ── Mobile ────────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.sd-prompt {
			font-size: 1.6rem;
		}
		.sd-helper-line {
			font-size: 0.8rem;
		}
		.sd-stage {
			min-height: 18.5rem;
			padding: 0.85rem 0.5rem 1rem;
			gap: 0.45rem;
		}
		.sd-sun {
			top: 0.5rem;
			right: 0.65rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.sd-cloud.c2 {
			right: 28%;
		}
		.sd-garden {
			min-height: 10.6rem;
		}
		.sd-bunny {
			left: 1%;
			bottom: 0.4rem;
			width: 4rem;
			height: 4.7rem;
		}
		.sd-bunny-hat {
			width: 2.7rem;
		}
		.sd-bunny-hat::before {
			width: 1.45rem;
			height: 0.9rem;
			top: -0.78rem;
		}
		.sd-bunny-can {
			display: none;
		}
		.sd-sign-wrap {
			padding-bottom: 1.6rem;
			margin-bottom: -1.6rem;
		}
		.sd-post {
			height: 1.9rem;
			width: 0.7rem;
		}
		.sd-card {
			width: 10.6rem;
			padding: 0.42rem;
			border-width: 3px;
		}
		.sd-card .shape-frame {
			width: 9.1rem;
			height: 9.1rem;
		}
		.sd-pots {
			gap: 0.85rem;
			padding-top: 1.6rem;
		}
		.sd-option {
			width: 4.7rem;
			height: 4.5rem;
		}
		.sd-option b {
			font-size: 2.1rem;
		}
		.sd-pot-bloom {
			top: -1.45rem;
			width: 1.3rem;
			height: 1.3rem;
		}
		.sd-pot-bloom i {
			box-shadow:
				0 -0.42rem 0 var(--petal),
				0.4rem -0.13rem 0 var(--petal),
				0.25rem 0.35rem 0 var(--petal),
				-0.25rem 0.35rem 0 var(--petal),
				-0.4rem -0.13rem 0 var(--petal);
		}
		.sd-pot-bloom::after {
			height: 0.7rem;
			top: 1.05rem;
		}
		.sd-hint {
			padding: 0.65rem 0.85rem;
			font-size: 1rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.sd-prompt,
		.sd-helper-line,
		.sd-pip,
		.sd-feedback,
		.sd-hint,
		.sd-stage,
		.sd-stage *,
		.sd-stage *::before,
		.sd-stage *::after {
			animation: none !important;
			transition: none !important;
		}
		.side-burst,
		.side-spark {
			display: none;
		}
		.side-mark {
			opacity: 1 !important;
			transform: translate(-50%, -50%) !important;
		}
	}
</style>
