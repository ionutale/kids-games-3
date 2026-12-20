<script lang="ts">
	/**
	 * Capital and small — Twin doors.
	 * A sunny striped house wall with a window, a potted plant, a little bunny
	 * and a wooden doorplate holding the big shown letter. The options are
	 * little wooden doors with letter plates. Tap the door whose letter is the
	 * capital or small twin: the right door swings open green while its twin
	 * letter flies back along a honey dotted loop to the big letter with a
	 * heart, bursts six sparks, hops the bunny and shows Yes! before a 1040 ms
	 * hold fills the honey pip and advances (or wins). A wrong door wobbles
	 * coral, shows Try again! and locks the doors for 900 ms (no fail state,
	 * misses counted). Hints appear after 20 s idle or with ? Help: stage 1
	 * explains the twin, stage 2 rings the right door. Reduced motion keeps
	 * holds and results, drops the ambient loops, spark burst and confetti.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_CASE_LEVEL,
		CASE_ROUNDS,
		getCaseLevel,
		pickRounds,
		type CaseRound
	} from '#lib/letter-case.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DOOR_COLORS = ['#ec9a66', '#f2b650', '#74aeda', '#a98ce0'] as const;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	type LinkGeometry = {
		x1: number;
		y1: number;
		x2: number;
		y2: number;
		heartX: number;
		heartY: number;
	};

	/** Measure a honey link from one element's centre to another, in stage percentages. */
	function measureLink(
		stage: HTMLElement | undefined,
		from: Element | null | undefined,
		to: Element | null | undefined
	): LinkGeometry | null {
		if (!stage || !from || !to) return null;
		const s = stage.getBoundingClientRect();
		const f = from.getBoundingClientRect();
		const t = to.getBoundingClientRect();
		if (s.width <= 0 || s.height <= 0) return null;
		const x1 = ((f.left + f.width / 2 - s.left) / s.width) * 100;
		const y1 = ((f.top + f.height / 2 - s.top) / s.height) * 100;
		const x2 = ((t.left + t.width / 2 - s.left) / s.width) * 100;
		const y2 = ((t.top + t.height / 2 - s.top) / s.height) * 100;
		const c1y = y1 - 22;
		const c2y = y2 + 20;
		return {
			x1,
			y1,
			x2,
			y2,
			heartX: (x1 + 3 * x1 + 3 * x2 + x2) / 8,
			heartY: (y1 + 3 * c1y + 3 * c2y + y2) / 8
		};
	}

	let rounds = $state<CaseRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let rightValue = $state<string | null>(null);
	let wrongValue = $state<string | null>(null);
	let link = $state<LinkGeometry | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduceMotion = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let stageEl: HTMLDivElement | undefined = $state();

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getCaseLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && !won && feedback !== 'wrong' && current !== null);
	const hintDoor = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);
	const stageFeedback = $derived(won ? '' : (feedback ?? ''));

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/letter-case', { locale }));
	const nextHref = $derived(localizeHref(`/play/letter-case/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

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
		rightValue = null;
		wrongValue = null;
		link = null;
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
		pips = Array.from({ length: CASE_ROUNDS }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: CASE_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['letter-case'].cleared, levelNumber);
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

	function answer(value: string): void {
		if (won || rounds === null || current === null || feedback !== null) return;
		if (!current.options.includes(value)) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (value === current.answer) {
			wrongValue = null;
			rightValue = value;
			link = measureLink(
				stageEl,
				stageEl?.querySelector(`.lc-option[data-option="${value}"] .td-door-plate`),
				stageEl?.querySelector('.td-shown')
			);
			feedback = 'correct';
			playSfx('correct');
			const lastRound = roundAtAnswer + 1 >= snapshot.length;
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				pips = pips.map((done, i) => (i === roundAtAnswer ? true : done));
				feedback = null;
				rightValue = null;
				wrongValue = null;
				link = null;
				if (lastRound) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'letter-case', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAtAnswer + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			rightValue = null;
			link = null;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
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
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.case_name()}</title>
</svelte:head>

{#snippet burst()}
	<span class="lc-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="lc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet linkOverlay(geo: LinkGeometry, twin: string)}
	<span
		class="lc-link show"
		style={`--lc-x1:${geo.x1}%; --lc-y1:${geo.y1}%; --lc-x2:${geo.x2}%; --lc-y2:${geo.y2}%;`}
		aria-hidden="true"
	>
		<svg class="lc-link-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
			<path
				class="lc-link-path"
				d={`M ${geo.x1} ${geo.y1} C ${geo.x1} ${geo.y1 - 22}, ${geo.x2} ${geo.y2 + 20}, ${geo.x2} ${geo.y2}`}
				vector-effect="non-scaling-stroke"
			/>
		</svg>
		<span class="lc-link-flyer">{twin}</span>
		<span class="lc-link-heart" style={`left:${geo.heartX}%; top:${geo.heartY}%;`}>♥</span>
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
		{/if}
		<div
			class="td-root"
			data-phase={won ? 'done' : 'answer'}
			data-board={roundIndex + 1}
			data-ask={current?.ask ?? ''}
			data-shown={current?.shown ?? ''}
			data-answer={current?.answer ?? ''}
			data-feedback={stageFeedback}
		>
			{#if won}
				{#if !reduceMotion}
					<Confetti />
				{/if}
				<div class="win">
					<div class="lc-win-art" aria-hidden="true">
						<span class="lc-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="lc-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="lc-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_CASE_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_CASE_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			{:else if current}
				<div class="td-wrap">
					<p class="prompt td-prompt">
						{current.ask === 'toLower' ? m.case_prompt_lower() : m.case_prompt_upper()}
					</p>
					<p class="td-help-line">{m.case_doors_hint()}</p>
					<div class="lc-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="lc-pip" class:full={done}></span>
						{/each}
					</div>
					{#key roundIndex}
						<div
							class="td-stage"
							class:is-correct={feedback === 'correct'}
							class:look={stage === 1 && feedback === null}
							bind:this={stageEl}
							role="group"
							aria-label={m.case_name()}
						>
							<span class="td-stripes" aria-hidden="true"></span>
							<span class="td-eave" aria-hidden="true"></span>
							<span class="td-window" aria-hidden="true"><i></i><i></i><i></i><i></i><b></b></span>
							<span class="td-plant" aria-hidden="true"><i></i><i></i><i></i><b></b></span>
							<span class="td-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</span>
							<span class="td-baseboard" aria-hidden="true"></span>
							<div class="td-plate" aria-hidden="true">
								<span class="td-plate-nail n1"></span>
								<span class="td-plate-nail n2"></span>
								<span class="lc-show td-shown">
									<span class="lc-letter">{current.shown}</span>
								</span>
							</div>
							{#if link && feedback === 'correct' && rightValue !== null}
								{@render linkOverlay(link, rightValue)}
							{/if}
							<div class="td-doors" style={`--td-n:${current.options.length}`}>
								{#each current.options as option, index (option)}
									{@const isRight = feedback === 'correct' && rightValue === option}
									{@const isWrong = feedback === 'wrong' && wrongValue === option}
									<button
										class="lc-option td-door"
										class:good={isRight}
										class:open={isRight}
										class:wrong={isWrong}
										class:hint={hintDoor === option}
										data-option={option}
										type="button"
										aria-label={option}
										disabled={feedback === 'correct'}
										onclick={() => answer(option)}
										style={`--td-door:${DOOR_COLORS[index % DOOR_COLORS.length]};`}
									>
										<span class="td-doorway" aria-hidden="true">
											<span class="td-doorway-glow"></span>
										</span>
										<span class="td-door-leaf" aria-hidden="true">
											<span class="td-door-planks"></span>
											<span class="td-door-plate"><span class="lc-letter">{option}</span></span>
											<span class="td-knob"></span>
										</span>
										{#if isRight}{@render burst()}{/if}
									</button>
								{/each}
							</div>
						</div>
					{/key}
					<p
						class="feedback td-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box td-hint">
							{#if stage === 1}
								{m.case_doors_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="prompt">…</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.lc-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c99a5c;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.lc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.lc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.lc-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}
	/* ── Shared letter, pips, sparks, honey link ────────────────────────────── */
	.lc-letter {
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		font-family: inherit;
	}

	.lc-show {
		display: grid;
		place-items: center;
	}

	.lc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		margin: 0.35rem 0 0.6rem;
	}

	.lc-pip {
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.lc-pip.full {
		background: radial-gradient(circle at 36% 30%, #ffeda9, #ffd257 48%, #f5a623);
		border: 2px solid #d98a1f;
		transform: scale(1.08);
		box-shadow: 0 0 0 0.22rem rgba(255, 214, 110, 0.32);
	}

	.lc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.lc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: lc-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.lc-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.lc-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes lc-spark {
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

	.lc-link {
		position: absolute;
		inset: 0;
		z-index: 6;
		pointer-events: none;
		opacity: 0;
		transition: opacity 140ms ease;
	}

	.lc-link.show {
		opacity: 1;
	}

	.lc-link-svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.lc-link-path {
		fill: none;
		stroke: #f5a623;
		stroke-width: 4.5;
		stroke-linecap: round;
		stroke-dasharray: 0.6 4.2;
		filter: drop-shadow(0 1px 0 rgba(255, 246, 220, 0.9));
		animation: lc-dash 900ms linear infinite;
	}

	@keyframes lc-dash {
		to {
			stroke-dashoffset: -9.6;
		}
	}

	.lc-link-flyer {
		position: absolute;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #fff6df;
		border: 3px solid #f5a623;
		color: #7a4a12;
		font-weight: 900;
		font-size: 1.3rem;
		line-height: 1;
		box-shadow: 0 0.25rem 0.6rem rgba(150, 90, 20, 0.28);
		animation: lc-fly 860ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	@keyframes lc-fly {
		0% {
			left: var(--lc-x1);
			top: var(--lc-y1);
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.7) rotate(-8deg);
		}
		18% {
			opacity: 1;
		}
		78% {
			opacity: 1;
		}
		100% {
			left: var(--lc-x2);
			top: var(--lc-y2);
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.06) rotate(6deg);
		}
	}

	.lc-link-heart {
		position: absolute;
		transform: translate(-50%, -50%);
		width: 1.9rem;
		height: 1.9rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #f5a623;
		color: #e4574f;
		font-size: 1rem;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(150, 90, 20, 0.22);
		animation: lc-heart 520ms cubic-bezier(0.2, 1.5, 0.4, 1) 160ms both;
	}

	@keyframes lc-heart {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes lc-wobble {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-4deg);
		}
		40% {
			transform: rotate(4deg);
		}
		60% {
			transform: rotate(-3deg);
		}
		80% {
			transform: rotate(2deg);
		}
	}

	@keyframes lc-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-1.3rem) scale(1.04, 0.96);
		}
		65% {
			transform: translateY(0) scale(0.96, 1.04);
		}
	}

	/* ── A — Twin doors ─────────────────────────────────────────────────────── */
	.td-stage {
		position: relative;
		height: 25.5rem;
		border-radius: 1.25rem;
		overflow: hidden;
		border: 3px solid #e3bf8e;
		background: linear-gradient(180deg, #fff6e2 0%, #ffeacb 100%);
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.td-root {
		display: block;
	}

	.td-stripes {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.5) 0 1.35rem,
			rgba(243, 208, 158, 0.42) 1.35rem 2.7rem
		);
	}

	.td-eave {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.95rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #f39488 1.5rem 3rem);
		border-bottom: 3px solid rgba(120, 50, 30, 0.2);
		box-shadow: 0 0.25rem 0.5rem rgba(120, 60, 20, 0.14);
		z-index: 3;
	}

	.td-window {
		position: absolute;
		left: 1rem;
		top: 1.75rem;
		width: 5.4rem;
		height: 5rem;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1fr;
		gap: 3px;
		padding: 4px;
		border-radius: 0.7rem;
		background: #fffdf7;
		border: 3px solid #c99a63;
		box-shadow: 0 0.35rem 0.6rem rgba(120, 70, 25, 0.18);
		overflow: hidden;
	}

	.td-window i {
		display: block;
		background: linear-gradient(180deg, #bfe3ff, #e9f7ff);
		border-radius: 0.2rem;
		position: relative;
		z-index: 1;
	}

	.td-window b {
		position: absolute;
		right: 0.2rem;
		top: 0.2rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3a8, #ffd24a 65%, #f5a623);
		box-shadow: 0 0 0.8rem rgba(255, 214, 74, 0.9);
		z-index: 0;
	}

	.td-plant {
		position: absolute;
		right: 1rem;
		top: 1.5rem;
		width: 4.4rem;
		height: 5.8rem;
		z-index: 1;
	}

	.td-plant i {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		width: 1.5rem;
		height: 3rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(160deg, #8fd083, #5da85f);
		border: 2px solid #3f8f42;
		transform-origin: 50% 100%;
	}

	.td-plant i:nth-child(1) {
		transform: translateX(-88%) rotate(-32deg);
	}

	.td-plant i:nth-child(2) {
		transform: translateX(-12%) rotate(30deg);
	}

	.td-plant i:nth-child(3) {
		transform: translateX(-50%) rotate(-2deg);
		height: 3.5rem;
	}

	.td-plant b {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 3.1rem;
		height: 2.5rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #ec9862, #cf7240);
		border: 2px solid #a8572c;
		border-radius: 0.3rem 0.3rem 0.9rem 0.9rem;
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.28);
	}

	.td-baseboard {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.1rem;
		background: linear-gradient(180deg, #e6bd86, #d5a266);
		border-top: 3px solid #b97f44;
		box-shadow: inset 0 0.4rem 0 rgba(255, 255, 255, 0.25);
	}

	.td-plate {
		position: absolute;
		left: 50%;
		top: 1.55rem;
		transform: translateX(-50%);
		width: 7.6rem;
		height: 7rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		background: linear-gradient(180deg, #e3b071, #c68b4c);
		border: 3px solid #9a6633;
		box-shadow:
			0 0.4rem 0 #8a5a2b,
			0 0.75rem 1.2rem rgba(90, 55, 20, 0.25),
			inset 0 0 0 4px rgba(255, 255, 255, 0.22);
		z-index: 2;
	}

	.td-plate-nail {
		position: absolute;
		top: 0.4rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe9b8, #8a5a2b);
		border: 1px solid #6e451f;
	}

	.td-plate-nail.n1 {
		left: 0.45rem;
	}

	.td-plate-nail.n2 {
		right: 0.45rem;
	}

	.lc-show.td-shown {
		width: 100%;
		height: 100%;
	}

	.lc-show.td-shown .lc-letter {
		font-size: 4.1rem;
		color: #fff6df;
		text-shadow:
			0 3px 0 #7a4a1e,
			0 0 2px #7a4a1e;
	}

	.td-doors {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		bottom: 1.05rem;
		display: grid;
		grid-template-columns: repeat(var(--td-n), minmax(0, 1fr));
		justify-items: center;
		gap: 0.5rem;
		z-index: 3;
	}

	.td-door {
		position: relative;
		display: block;
		width: 100%;
		max-width: 6.8rem;
		height: 9.9rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		perspective: 420px;
		border-radius: 0.8rem;
	}

	.td-doorway {
		position: absolute;
		inset: 0.5rem 0.28rem 0.3rem;
		border-radius: 0.6rem 0.6rem 0.3rem 0.3rem;
		background: radial-gradient(circle at 50% 46%, #4f8453, #2f5738 75%);
		border: 3px solid #7a4a22;
		box-shadow: inset 0 6px 12px rgba(0, 0, 0, 0.38);
		overflow: hidden;
	}

	.td-doorway-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 50% 46%, rgba(214, 255, 196, 0.95), transparent 68%);
		opacity: 0;
		transition: opacity 220ms ease;
	}

	.td-door.open .td-doorway-glow {
		opacity: 1;
	}

	.td-doorway::after {
		content: '✓';
		position: absolute;
		right: 0.32rem;
		bottom: 0.25rem;
		color: #f0ffe8;
		font-size: 1.15rem;
		font-weight: 900;
		opacity: 0;
		transition: opacity 200ms ease;
		z-index: 2;
	}

	.td-door.open .td-doorway::after {
		opacity: 1;
	}

	.td-door-leaf {
		position: absolute;
		inset: 0.1rem 0 0.55rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 0.85rem;
		border-radius: 0.65rem 0.65rem 0.25rem 0.25rem;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.3), rgba(0, 0, 0, 0.12)), var(--td-door);
		border: 3px solid #7c4a22;
		box-shadow:
			0 0.28rem 0 #7c4a22,
			inset 0 0 0 4px rgba(255, 255, 255, 0.22);
		transform-origin: left center;
		transition:
			transform 380ms cubic-bezier(0.3, 1.25, 0.5, 1),
			background 200ms ease,
			border-color 200ms ease,
			box-shadow 200ms ease;
		overflow: hidden;
		z-index: 1;
	}

	.td-door-planks {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 1.1rem,
			rgba(90, 50, 20, 0.14) 1.1rem 1.18rem
		);
		pointer-events: none;
	}

	.td-door-plate {
		position: relative;
		min-width: 3.3rem;
		height: 3.2rem;
		padding: 0 0.45rem;
		display: grid;
		place-items: center;
		border-radius: 0.65rem;
		background: #fff6df;
		border: 3px solid #8a5a2b;
		box-shadow:
			0 2px 0 #8a5a2b,
			inset 0 0 0 2px #f6dfb6;
		z-index: 1;
	}

	.td-door-plate .lc-letter {
		font-size: 2.05rem;
		color: #5a3517;
	}

	.td-knob {
		position: absolute;
		right: 0.5rem;
		top: 58%;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe9a8, #d9a02b);
		border: 2px solid #8a5a2b;
		z-index: 1;
	}

	.td-door:hover .td-door-plate {
		background: #fffdf5;
	}

	.td-door.open .td-door-leaf {
		transform: rotateY(-62deg);
		background: linear-gradient(180deg, #a4e0a2, #5da85f);
		border-color: #3f8f42;
		box-shadow:
			0 0.28rem 0 #3f8f42,
			inset 0 0 0 4px rgba(255, 255, 255, 0.3);
	}

	.td-door.open .td-door-plate {
		background: #f2fff0;
		border-color: #3f8f42;
		box-shadow:
			0 2px 0 #3f8f42,
			inset 0 0 0 2px #c9efc6;
	}

	.td-door.open .td-door-plate .lc-letter {
		color: #2f6b33;
	}

	.td-door.open .td-knob {
		background: radial-gradient(circle at 35% 35%, #eaffe0, #67b96a);
		border-color: #2f6b33;
	}

	.td-door.wrong .td-door-leaf {
		background: linear-gradient(180deg, #f29b92, #e4574f);
		border-color: #b93a34;
		box-shadow:
			0 0.28rem 0 #b93a34,
			inset 0 0 0 4px rgba(255, 255, 255, 0.28);
		animation: lc-wobble 420ms ease;
	}

	.td-door.wrong .td-door-plate {
		background: #fff0ee;
		border-color: #b93a34;
		box-shadow:
			0 2px 0 #b93a34,
			inset 0 0 0 2px #ffd3cd;
	}

	.td-door.wrong .td-door-plate .lc-letter {
		color: #b93a34;
	}

	.td-door.wrong .td-knob {
		background: radial-gradient(circle at 35% 35%, #ffe3de, #e4574f);
		border-color: #b93a34;
	}

	.td-door .lc-burst {
		left: 50%;
		top: 46%;
	}

	/* ── Production shell ───────────────────────────────────────────────────── */
	.td-wrap {
		max-width: 38rem;
		margin: 0 auto;
	}

	.td-prompt {
		margin: 0.4rem 0 0.1rem;
	}

	.td-help-line {
		margin: 0 auto 0.45rem;
		max-width: 30rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.95rem;
		font-weight: 600;
	}

	.td-feedback {
		margin: 0.45rem 0 0.1rem;
	}

	.td-hint {
		margin-top: 0.75rem;
		font-size: 1.1rem;
	}

	.td-bunny {
		position: absolute;
		left: 1rem;
		top: 7.35rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 2;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(90, 55, 20, 0.22));
		pointer-events: none;
	}

	.td-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.td-bunny.hop {
		animation: lc-hop 560ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.td-door.hint .td-door-leaf {
		box-shadow:
			0 0.28rem 0 #7c4a22,
			inset 0 0 0 4px rgba(255, 255, 255, 0.22),
			0 0 0 4px rgba(245, 166, 35, 0.95),
			0 0 0 8px rgba(245, 166, 35, 0.28);
		animation: lc-hint-ring 1.1s ease-in-out infinite;
	}

	@keyframes lc-hint-ring {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.045);
		}
	}

	.td-stage.look .td-plate {
		animation: td-plate-pulse 1.4s ease-in-out infinite;
	}

	@keyframes td-plate-pulse {
		0%,
		100% {
			transform: translateX(-50%) scale(1);
		}
		50% {
			transform: translateX(-50%) scale(1.05);
		}
	}

	@media (max-width: 640px) {
		.td-bunny {
			left: 0.55rem;
			top: 6.2rem;
			width: 2.65rem;
			height: 2.65rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lc-pip,
		.td-door-leaf,
		.td-doorway-glow,
		.td-doorway::after,
		.lc-link {
			transition: none;
		}
		.lc-spark,
		.lc-link-path,
		.lc-link-flyer,
		.lc-link-heart,
		.td-door.wrong .td-door-leaf,
		.td-bunny.hop,
		.td-bunny :global(.idle-bob),
		.td-door.hint .td-door-leaf,
		.td-stage.look .td-plate,
		.lc-win-cue :global(.idle-bob) {
			animation: none;
		}
		.lc-burst {
			display: none;
		}
		.lc-link-flyer {
			display: none;
		}
	}
</style>
