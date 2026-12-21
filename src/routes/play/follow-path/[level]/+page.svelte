<script lang="ts">
	/**
	 * Follow the path — Blueprint signpost garden.
	 * A sunny garden crossroad with the shared PathArt map on a big wooden map
	 * board: a loud blue START badge and ring at the start dot, a green ★ GOAL
	 * badge and ring at the goal dot, and a dotted trail from start to goal. Big
	 * wooden arrow signposts (arrow + localized direction word) are the answers.
	 * A right answer lights the trail honey, runs a guide light from START to
	 * GOAL, sends 6 sparks, hops Bunny and shows "Yes!" inside a 1040 ms hold:
	 * the pip waits empty through the hold, then fills and the round advances
	 * (or the win card shows). A wrong signpost wobbles coral with "Try again!"
	 * and locks the answers for 900 ms (misses counted, no fail state). Hints
	 * arrive after 20 s idle or with "? Help": stage 1 shows path_trail_help,
	 * stage 2 shows shapes_hint_this with a honey highlight on the right signpost.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_PATH_LEVEL,
		PATH_ROUNDS,
		getPathLevel,
		pickRounds,
		type PathDir,
		type PathLayout,
		type PathRound
	} from '#lib/follow-path.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import PathArt from '#lib/components/PathArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	/** Arrow glyph shown on each wooden signpost. */
	const PATH_ARROW: Record<PathDir, string> = {
		up: '↑',
		down: '↓',
		left: '←',
		right: '→'
	};

	// ── Map guidance geometry (in shared PathArt 160×160 viewBox units) ─────
	type RouteAxis = 'h' | 'v';
	type RouteOrigin = 'left' | 'right' | 'top' | 'bottom';
	type BadgeTip = 'up' | 'down' | 'left' | 'right';

	interface RouteSegment {
		axis: RouteAxis;
		left: number;
		top: number;
		width: number;
		height: number;
		origin: RouteOrigin;
		delay: number;
		tile: number;
	}

	interface MapBadgePlacement {
		x: number;
		y: number;
		tip: BadgeTip;
	}

	interface PathBoardGeo {
		startPct: [number, number];
		goalPct: [number, number];
		startBadge: MapBadgePlacement;
		goalBadge: MapBadgePlacement;
		trace: RouteSegment[];
		dots: RouteSegment[];
	}

	const MAP_UNITS = 160;
	const ROUTE_LINE_UNITS = 7;
	const DOT_SPACING_UNITS = 8;

	function pct(units: number): number {
		return Math.round((units / MAP_UNITS) * 10000) / 100;
	}

	function unitsToPct(units: number): number {
		return Math.round((units / MAP_UNITS) * 1000) / 10;
	}

	function hBar(fromX: number, toX: number, y: number, delay = 0): RouteSegment {
		return {
			axis: 'h',
			left: Math.min(fromX, toX),
			top: y - ROUTE_LINE_UNITS / 2,
			width: Math.abs(toX - fromX),
			height: ROUTE_LINE_UNITS,
			origin: toX >= fromX ? 'left' : 'right',
			delay,
			tile: 0
		};
	}

	function vBar(fromY: number, toY: number, x: number, delay = 0): RouteSegment {
		return {
			axis: 'v',
			left: x - ROUTE_LINE_UNITS / 2,
			top: Math.min(fromY, toY),
			width: ROUTE_LINE_UNITS,
			height: Math.abs(toY - fromY),
			origin: toY >= fromY ? 'top' : 'bottom',
			delay,
			tile: 0
		};
	}

	function withDotSpacing(segments: RouteSegment[]): RouteSegment[] {
		return segments.map((segment) => {
			const length = segment.axis === 'h' ? segment.width : segment.height;
			return {
				...segment,
				delay: 0,
				tile: Math.round((DOT_SPACING_UNITS / length) * 10000) / 100
			};
		});
	}

	function boardGeo(
		start: [number, number],
		goal: [number, number],
		startBadge: MapBadgePlacement,
		goalBadge: MapBadgePlacement,
		trace: RouteSegment[],
		dots: RouteSegment[]
	): PathBoardGeo {
		return {
			startPct: [unitsToPct(start[0]), unitsToPct(start[1])],
			goalPct: [unitsToPct(goal[0]), unitsToPct(goal[1])],
			startBadge,
			goalBadge,
			trace,
			dots: withDotSpacing(dots)
		};
	}

	/** Start/goal markers and trail for all six shared PathArt layouts. */
	const PATH_BOARD_GEO: Record<PathLayout, PathBoardGeo> = {
		'straight-right': boardGeo(
			[36, 80],
			[124, 80],
			{ x: 22.5, y: 31, tip: 'down' },
			{ x: 77.5, y: 31, tip: 'down' },
			[hBar(36, 124, 80)],
			[hBar(48, 112, 80)]
		),
		'straight-left': boardGeo(
			[124, 80],
			[36, 80],
			{ x: 77.5, y: 31, tip: 'down' },
			{ x: 22.5, y: 31, tip: 'down' },
			[hBar(124, 36, 80)],
			[hBar(112, 48, 80)]
		),
		'straight-down': boardGeo(
			[80, 36],
			[80, 124],
			{ x: 21, y: 22.5, tip: 'right' },
			{ x: 79, y: 78, tip: 'left' },
			[vBar(36, 124, 80)],
			[vBar(48, 112, 80)]
		),
		'turn-right': boardGeo(
			[80, 34],
			[126, 92],
			{ x: 21, y: 20, tip: 'right' },
			{ x: 78.75, y: 83, tip: 'up' },
			[vBar(34, 92, 80, 0), hBar(80, 126, 92, 360)],
			[vBar(46, 92, 80), hBar(80, 114, 92)]
		),
		'turn-left': boardGeo(
			[80, 34],
			[34, 92],
			{ x: 79, y: 20, tip: 'left' },
			{ x: 21.25, y: 83, tip: 'up' },
			[vBar(34, 92, 80, 0), hBar(80, 34, 92, 360)],
			[vBar(46, 92, 80), hBar(80, 46, 92)]
		),
		'T-pick-right': boardGeo(
			[36, 80],
			[124, 80],
			{ x: 21, y: 31, tip: 'down' },
			{ x: 79, y: 31, tip: 'down' },
			[hBar(36, 124, 80)],
			[hBar(48, 112, 80)]
		)
	};

	const FALLBACK_GEO = PATH_BOARD_GEO['straight-right'];

	let rounds = $state<PathRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: PATH_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongDir = $state<PathDir | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getPathLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const geo = $derived<PathBoardGeo>(
		current !== null ? (PATH_BOARD_GEO[current.layout] ?? FALLBACK_GEO) : FALLBACK_GEO
	);
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		rounds !== null ? (won ? rounds.length : Math.min(roundIndex + 1, rounds.length)) : 1
	);
	const hintsVisible = $derived(stage >= 1 && !won && current !== null && feedback === null);
	const hintDir = $derived(
		stage === 2 && feedback === null && !won && current !== null ? current.answer : null
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/follow-path', { locale }));
	const nextHref = $derived(localizeHref(`/play/follow-path/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(dir: PathDir): string {
		if (dir === 'up') return m.path_up();
		if (dir === 'down') return m.path_down();
		if (dir === 'left') return m.path_left();
		return m.path_right();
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
	function resetMarks(): void {
		feedback = null;
		wrongDir = null;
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
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}
	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: PATH_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		resetMarks();
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['follow-path'].cleared, levelNumber);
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

	function answer(dir: PathDir): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const snapshot = rounds;
		const roundAt = roundIndex;
		if (dir === current.answer) {
			wrongDir = null;
			feedback = 'correct';
			playSfx('correct');
			clearHoldTimer();
			holdTimer = setTimeout(() => {
				holdTimer = null;
				if (!alive) return;
				feedback = null;
				wrongDir = null;
				pips = pips.map((done, index) => (index === roundAt ? true : done));
				if (roundAt + 1 >= snapshot.length) {
					won = true;
					playSfx('win');
					clearIdleTimer();
					clearRoundTimers();
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'follow-path', levelNumber);
					saveProgress(progress, localStorage);
				} else {
					roundIndex = roundAt + 1;
					startRound();
				}
			}, ADVANCE_MS);
		} else {
			wrongDir = dir;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongDir = null;
				poke();
			}, WRONG_MS);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks(extra: string)}
	<span class="fp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="fp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet mapBoard(round: PathRound, isCorrect: boolean, boardGeo: PathBoardGeo)}
	<div class="fp-map-wrap sg-board" class:lit={isCorrect}>
		<div
			class="fp-map sg-map"
			class:lit={isCorrect}
			data-layout={round.layout}
			data-guidance={round.answer}
			aria-hidden="true"
		>
			<PathArt layout={round.layout} />
			<span
				class="fp-ring fp-ring-start"
				style={`left:${boardGeo.startPct[0]}%;top:${boardGeo.startPct[1]}%`}
			></span>
			<span
				class="fp-ring fp-ring-goal"
				style={`left:${boardGeo.goalPct[0]}%;top:${boardGeo.goalPct[1]}%`}
			></span>
			{#each boardGeo.dots as seg, index (index)}
				<span
					class="fp-dots fp-dots-{seg.axis} fp-dots-{seg.origin} sg-dots"
					style={`left:${pct(seg.left)}%;top:${pct(seg.top)}%;width:${pct(
						seg.width
					)}%;height:${pct(seg.height)}%;--tile:${seg.tile}%`}
				></span>
			{/each}
			{#each boardGeo.trace as seg, index (index)}
				<span
					class="fp-trace fp-trace-{seg.axis} fp-trace-{seg.origin} sg-trace"
					style={`left:${pct(seg.left)}%;top:${pct(seg.top)}%;width:${pct(
						seg.width
					)}%;height:${pct(seg.height)}%;--seg-delay:${seg.delay}ms`}
				></span>
			{/each}
			<span
				class="fp-guide sg-guide"
				style={`--goal-x:${boardGeo.goalPct[0]}%;--goal-y:${boardGeo.goalPct[1]}%`}
			></span>
			<span
				class="fp-badge fp-badge-start map-tip-{boardGeo.startBadge.tip}"
				style={`--bx:${boardGeo.startBadge.x}%;--by:${boardGeo.startBadge.y}%`}
			>
				<i aria-hidden="true"></i> START
			</span>
			<span
				class="fp-badge fp-badge-goal map-tip-{boardGeo.goalBadge.tip}"
				style={`--bx:${boardGeo.goalBadge.x}%;--by:${boardGeo.goalBadge.y}%`}
			>
				<b aria-hidden="true">★</b> GOAL
			</span>
		</div>
	</div>
{/snippet}

{#snippet answers(
	round: PathRound,
	isCorrect: boolean,
	isWrong: boolean,
	wrong: PathDir | null,
	hinted: PathDir | null,
	busy: boolean
)}
	<div
		class="fp-answers sg-answers"
		role="group"
		aria-label={m.path_prompt()}
		style={`--opts:${round.options.length}`}
	>
		{#each round.options as option, index (option)}
			{@const chosen = isCorrect && option === round.answer}
			<button
				class="path-opt fp-opt sg-opt"
				class:good={chosen}
				class:wrong={isWrong && option === wrong}
				class:hint={hinted === option}
				type="button"
				data-dir={option}
				data-option={index}
				disabled={busy}
				aria-label={labelFor(option)}
				onclick={() => answer(option)}
			>
				<span class="fp-opt-arrow" aria-hidden="true">{PATH_ARROW[option]}</span>
				<span class="fp-opt-label">{labelFor(option)}</span>
				{#if chosen && !reduced}
					{#key roundIndex}
						{@render sparks('sg-burst')}
					{/key}
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.path_name()}</title>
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
	<div
		class="card fp-card"
		data-phase={phase}
		data-board={boardNumber}
		data-feedback={won ? '' : (feedback ?? '')}
	>
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current && rounds}
			<div class="fp-wrap">
				{#if !won}
					<p class="prompt fp-prompt">{m.path_prompt()}</p>
					<p class="fp-helper">{m.path_trail_hint()}</p>
					<div class="pips fp-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="pip fp-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
				{/if}

				<div
					class="fp-stage sg-stage"
					class:good={correct}
					class:wrong={wrongActive}
					data-phase={phase}
					data-board={boardNumber}
					data-round={roundIndex + 1}
					data-total={rounds.length}
					data-level={levelNumber}
					data-layout={current.layout}
					data-answer={current.answer}
					data-options={current.options.join('|')}
					data-feedback={won ? '' : (feedback ?? '')}
					data-wrong={won ? '' : (wrongDir ?? '')}
					data-misses={misses}
					data-stage={stage}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if won}
						{#if !reduced}
							<Confetti />
						{/if}
						<div class="win fp-win">
							<div class="fp-win-art" aria-hidden="true">
								<span class="fp-win-cue"><FruitArt fruit="apple" /></span>
								<span class="fp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="fp-win-goal" aria-hidden="true">
								<span class="fp-chip fp-chip-start"><i></i> START</span>
								<span class="fp-win-arrow">→</span>
								<span class="fp-chip fp-chip-goal"><b>★</b> GOAL</span>
							</div>
							<div class="fp-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_PATH_LEVEL}
								<p class="fp-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_PATH_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						<div class="fp-scene sg-scene" aria-hidden="true">
							<span class="sg-sun"></span>
							<span class="sg-cloud sg-cloud-1"></span>
							<span class="sg-cloud sg-cloud-2"></span>
							<span class="sg-hill sg-hill-1"></span>
							<span class="sg-hill sg-hill-2"></span>
							<span class="sg-tree sg-tree-1"></span>
							<span class="sg-tree sg-tree-2"></span>
							<span class="sg-flower sg-flower-1"></span>
							<span class="sg-flower sg-flower-2"></span>
							<span class="sg-flower sg-flower-3"></span>
							<span class="sg-butterfly"></span>
						</div>
						<div class="sg-bunny fp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="fp-board-row">
							{@render mapBoard(current, correct, geo)}
						</div>
						{@render answers(current, correct, wrongActive, wrongDir, hintDir, feedback !== null)}
					{/if}
				</div>

				{#if !won}
					<p
						class="feedback fp-feedback"
						class:good={correct}
						class:retry={wrongActive}
						aria-live="polite"
					>
						{#if correct}
							{m.correctTap()}
						{:else if wrongActive}
							{m.tryAgain()}
						{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box fp-hint">
							{#if stage === 1}
								{m.path_trail_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="prompt fp-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.fp-card {
		padding: 1rem 1.1rem 0.85rem;
	}

	.fp-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.fp-prompt {
		margin: 0.4rem 0 0;
		font-size: 1.9rem;
		line-height: 1.15;
	}

	.fp-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0.4rem auto 0;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.3;
		text-align: center;
	}

	.fp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.45rem auto 0.55rem;
		padding: 0.26rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.fp-pip {
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 180ms ease;
	}

	.fp-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.1);
	}

	.fp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.78rem;
		font-weight: 900;
	}

	.fp-feedback {
		margin: 0.5rem 0 0;
	}

	.fp-hint {
		margin-top: 0.85rem;
	}

	/* ── Shared stage + answers ────────────────────────────────────────────── */
	.fp-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.fp-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #eef7ff);
		padding: 0.35rem;
	}

	.fp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.fp-bunny {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		left: 0.9rem;
		width: 3.6rem;
		height: 3.6rem;
		pointer-events: none;
	}

	.fp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-bunny.hop {
		animation: fp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes fp-bunny-hop {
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

	.fp-answers {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem 0.75rem;
		max-width: 27rem;
		margin: 0.95rem auto 0;
	}

	.fp-answers > .fp-opt:last-child:nth-child(odd) {
		grid-column: 1 / -1;
		justify-self: center;
		width: calc(50% - 0.375rem);
	}

	.path-opt {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 44px;
		min-height: 44px;
		color: inherit;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			background-color 180ms ease;
	}

	.path-opt:disabled {
		cursor: default;
	}

	.fp-opt-arrow {
		display: block;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
	}

	.fp-opt-label {
		display: block;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.1;
		pointer-events: none;
	}

	.path-opt.good {
		z-index: 5;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(93, 168, 95, 0.48),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
	}

	.path-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: fp-wobble 420ms ease-in-out 1;
	}

	@keyframes fp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.fp-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.fp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: fp-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.fp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.fp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes fp-spark-fly {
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

	/* ── Map board: big map, START/GOAL badges, trail + honey guide ───────── */
	.fp-board-row {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		padding: 3.85rem 0.2rem 0;
	}

	.fp-map-wrap {
		position: relative;
		width: min(100%, 22rem);
		padding: 0.5rem;
		border-radius: 1.3rem;
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			background-color 200ms ease;
	}

	.fp-map {
		position: relative;
		width: 100%;
		aspect-ratio: 1 / 1;
		border-radius: 0.8rem;
		overflow: hidden;
		container-type: inline-size;
		background: #d8ecc8;
		transition: filter 200ms ease;
	}

	.fp-map :global(svg.path-art) {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-map-wrap .fp-map.lit {
		filter: saturate(1.1) brightness(1.04);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(93, 168, 95, 0.45),
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.65);
	}

	.fp-ring {
		position: absolute;
		z-index: 3;
		width: 21%;
		aspect-ratio: 1;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		pointer-events: none;
	}

	.fp-ring-start {
		border: 0.22rem solid #1b7fd4;
		box-shadow:
			0 0 0 0.11rem rgba(255, 255, 255, 0.9),
			0 0 0.7rem rgba(27, 127, 212, 0.6);
	}

	.fp-ring-goal {
		border: 0.22rem solid #2f9e44;
		background: radial-gradient(circle, rgba(47, 158, 68, 0.18), transparent 68%);
		box-shadow:
			0 0 0 0.11rem rgba(255, 255, 255, 0.9),
			0 0 0.8rem rgba(47, 158, 68, 0.65);
	}

	.fp-map.lit .fp-ring {
		animation: fp-ring-pop 700ms ease-out both;
	}

	@keyframes fp-ring-pop {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		40% {
			transform: translate(-50%, -50%) scale(1.18);
		}
		100% {
			transform: translate(-50%, -50%) scale(1.06);
		}
	}

	.fp-dots {
		position: absolute;
		z-index: 2;
		pointer-events: none;
		background-image: radial-gradient(
			circle closest-side at center,
			#fffaf0 0 56%,
			rgba(255, 250, 240, 0) 64%
		);
	}

	.fp-dots-h {
		background-repeat: repeat-x;
		background-size: var(--tile) 100%;
		background-position: left center;
	}

	.fp-dots-h.fp-dots-right {
		background-position: right center;
	}

	.fp-dots-v {
		background-repeat: repeat-y;
		background-size: 100% var(--tile);
		background-position: center top;
	}

	.fp-dots-v.fp-dots-bottom {
		background-position: center bottom;
	}

	.fp-trace {
		position: absolute;
		z-index: 1;
		border-radius: 999px;
		background: linear-gradient(90deg, #ffc94d, #f5a623);
		box-shadow:
			0 0 0 0.1rem rgba(255, 250, 240, 0.85),
			0 0 0.55rem rgba(245, 166, 35, 0.85);
		opacity: 0;
		pointer-events: none;
	}

	.fp-trace-h {
		transform: scaleX(0);
	}

	.fp-trace-v {
		transform: scaleY(0);
	}

	.fp-trace-left {
		transform-origin: left center;
	}

	.fp-trace-right {
		transform-origin: right center;
	}

	.fp-trace-top {
		transform-origin: center top;
	}

	.fp-trace-bottom {
		transform-origin: center bottom;
	}

	.fp-map.lit .fp-trace {
		opacity: 1;
		animation-duration: 520ms;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
		animation-delay: var(--seg-delay, 0ms);
	}

	.fp-map.lit .fp-trace-h {
		animation-name: fp-trace-h;
	}

	.fp-map.lit .fp-trace-v {
		animation-name: fp-trace-v;
	}

	@keyframes fp-trace-h {
		from {
			transform: scaleX(0);
		}
		to {
			transform: scaleX(1);
		}
	}

	@keyframes fp-trace-v {
		from {
			transform: scaleY(0);
		}
		to {
			transform: scaleY(1);
		}
	}

	.fp-guide {
		position: absolute;
		z-index: 4;
		left: var(--goal-x);
		top: var(--goal-y);
		width: 10.5%;
		aspect-ratio: 1;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		opacity: 0;
		pointer-events: none;
		background: radial-gradient(
			circle at 38% 35%,
			#fffbe6 0 18%,
			#ffd166 32%,
			#f5a623 72%,
			#d9820b 100%
		);
		border: 0.16rem solid #fffaf0;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.35),
			0 0 0.9rem rgba(245, 166, 35, 0.9);
	}

	.fp-map.lit .fp-guide {
		opacity: 1;
	}

	.fp-map.lit[data-layout='straight-right'] .fp-guide {
		animation: fp-guide-straight-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='straight-left'] .fp-guide {
		animation: fp-guide-straight-left 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='straight-down'] .fp-guide {
		animation: fp-guide-straight-down 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='turn-right'] .fp-guide {
		animation: fp-guide-turn-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='turn-left'] .fp-guide {
		animation: fp-guide-turn-left 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	.fp-map.lit[data-layout='T-pick-right'] .fp-guide {
		animation: fp-guide-t-pick-right 760ms cubic-bezier(0.35, 0, 0.25, 1) both;
	}

	@keyframes fp-guide-straight-right {
		from {
			left: 22.5%;
			top: 50%;
		}
		to {
			left: 77.5%;
			top: 50%;
		}
	}

	@keyframes fp-guide-straight-left {
		from {
			left: 77.5%;
			top: 50%;
		}
		to {
			left: 22.5%;
			top: 50%;
		}
	}

	@keyframes fp-guide-straight-down {
		from {
			left: 50%;
			top: 22.5%;
		}
		to {
			left: 50%;
			top: 77.5%;
		}
	}

	@keyframes fp-guide-turn-right {
		0% {
			left: 50%;
			top: 21.25%;
		}
		55% {
			left: 50%;
			top: 57.5%;
		}
		100% {
			left: 78.75%;
			top: 57.5%;
		}
	}

	@keyframes fp-guide-turn-left {
		0% {
			left: 50%;
			top: 21.25%;
		}
		55% {
			left: 50%;
			top: 57.5%;
		}
		100% {
			left: 21.25%;
			top: 57.5%;
		}
	}

	@keyframes fp-guide-t-pick-right {
		from {
			left: 22.5%;
			top: 50%;
		}
		to {
			left: 77.5%;
			top: 50%;
		}
	}

	.fp-badge {
		position: absolute;
		z-index: 5;
		left: var(--bx);
		top: var(--by);
		transform: translate(-50%, -50%);
		display: inline-flex;
		align-items: center;
		gap: 0.22em;
		padding: 0.2em 0.55em 0.22em;
		border-radius: 999px;
		border: 2px solid #ffffff;
		color: #ffffff;
		font-size: clamp(0.6rem, 3.6cqw, 0.95rem);
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1;
		white-space: nowrap;
		pointer-events: none;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.25);
	}

	.fp-badge-start {
		--tip: #1677d2;
		background: linear-gradient(180deg, #3aa0f0, #1677d2);
		box-shadow:
			0 0.16rem 0 #0f5aa3,
			0 0.3rem 0.55rem rgba(10, 60, 110, 0.35);
	}

	.fp-badge-goal {
		--tip: #2f9e44;
		background: linear-gradient(180deg, #57bf62, #2f9e44);
		box-shadow:
			0 0.16rem 0 #1f7a33,
			0 0.3rem 0.55rem rgba(20, 80, 30, 0.35);
	}

	.fp-badge i {
		display: block;
		width: 0.62em;
		height: 0.62em;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #f4fbff, #bfe3ff);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
	}

	.fp-badge b {
		font-size: 1.05em;
		line-height: 1;
		color: #fff7c2;
	}

	.fp-badge::after {
		content: '';
		position: absolute;
		width: 0;
		height: 0;
		border-style: solid;
		border-color: transparent;
		pointer-events: none;
	}

	.map-tip-down::after {
		top: calc(100% + 1px);
		left: 50%;
		transform: translateX(-50%);
		border-width: 0.32em 0.28em 0 0.28em;
		border-top-color: var(--tip);
	}

	.map-tip-up::after {
		bottom: calc(100% + 1px);
		left: 50%;
		transform: translateX(-50%);
		border-width: 0 0.28em 0.32em 0.28em;
		border-bottom-color: var(--tip);
	}

	.map-tip-right::after {
		left: calc(100% + 1px);
		top: 50%;
		transform: translateY(-50%);
		border-width: 0.28em 0 0.28em 0.32em;
		border-left-color: var(--tip);
	}

	.map-tip-left::after {
		right: calc(100% + 1px);
		top: 50%;
		transform: translateY(-50%);
		border-width: 0.28em 0.32em 0.28em 0;
		border-right-color: var(--tip);
	}

	/* ── Ambient garden keyframes ─────────────────────────────────────────── */
	@keyframes fp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes fp-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes fp-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	/* ── Blueprint signpost garden (sg-) ──────────────────────────────────── */
	.sg-stage {
		background: linear-gradient(
			180deg,
			#b9e2fb 0%,
			#dff1ff 22%,
			#d5efc2 42%,
			#a9d888 70%,
			#8fc46e 100%
		);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.sg-sun {
		position: absolute;
		top: 0.55rem;
		right: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: fp-sun-pulse 3.6s ease-in-out infinite;
	}

	.sg-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.16rem #ffffff,
			-0.95rem 0.3rem 0 -0.26rem #ffffff;
		animation: fp-cloud-drift 11s ease-in-out infinite alternate;
	}

	.sg-cloud-1 {
		top: 0.75rem;
		left: 30%;
	}

	.sg-cloud-2 {
		top: 1.9rem;
		left: 54%;
		width: 2.6rem;
		height: 0.76rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.sg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sg-hill-1 {
		top: 2.7rem;
		left: -8%;
		width: 62%;
		height: 4.3rem;
		background: #b4dd8c;
	}

	.sg-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4.7rem;
		background: #9fd175;
	}

	.sg-tree {
		position: absolute;
		width: 1.7rem;
		height: 3rem;
		z-index: 2;
	}

	.sg-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.44rem;
		height: 1rem;
		border-radius: 0.2rem;
		background: #a86d34;
		transform: translateX(-50%);
	}

	.sg-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.7rem;
		height: 2rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 38% 30%, #8fce7f, #5da85f 65%, #4b944f);
		box-shadow:
			-0.42rem 0.55rem 0 -0.28rem #67b469,
			0.42rem 0.55rem 0 -0.28rem #67b469;
		transform: translateX(-50%);
	}

	.sg-tree-1 {
		top: 4.4rem;
		left: 4%;
	}

	.sg-tree-2 {
		top: 4.6rem;
		right: 4%;
		transform: scale(0.86);
	}

	.sg-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.45rem 0 0 -0.13rem #ffffff,
			-0.45rem 0 0 -0.13rem #ffffff,
			0 0.45rem 0 -0.13rem #ffffff,
			0 -0.45rem 0 -0.13rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.sg-flower-1 {
		left: 0.8rem;
		bottom: 0.6rem;
	}

	.sg-flower-2 {
		right: 0.9rem;
		bottom: 0.65rem;
	}

	.sg-flower-3 {
		top: 4.8rem;
		right: 17%;
	}

	.sg-butterfly {
		position: absolute;
		z-index: 2;
		top: 1.35rem;
		left: 62%;
		width: 0.95rem;
		height: 0.7rem;
		animation: fp-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.sg-butterfly::before,
	.sg-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.sg-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.sg-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.sg-board {
		border: 3px solid #8f5b28;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 236, 200, 0.26) 0 0.6rem,
				transparent 0.6rem 1.2rem
			),
			linear-gradient(180deg, #edc084, #bf8246);
		box-shadow:
			0 0.42rem 0 #7e4f22,
			0 0.72rem 1rem rgba(80, 50, 20, 0.24);
	}

	.sg-board::before,
	.sg-board::after {
		content: '';
		position: absolute;
		top: 0.16rem;
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #7e4f22;
		box-shadow: inset 0 1px 0 rgba(255, 236, 200, 0.5);
		pointer-events: none;
	}

	.sg-board::before {
		left: 0.5rem;
	}

	.sg-board::after {
		right: 0.5rem;
	}

	.sg-board .fp-map {
		box-shadow: 0 0 0 2px rgba(255, 247, 230, 0.92);
	}

	.sg-board.lit {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.3rem 0.25rem rgba(245, 166, 35, 0.6),
			0 0.42rem 0 #7e4f22,
			0 0.72rem 1rem rgba(80, 50, 20, 0.24);
	}

	.sg-answers {
		gap: 0.65rem 0.75rem;
		max-width: 28rem;
		margin-top: 1rem;
	}

	.sg-opt {
		min-height: 4.15rem;
		padding: 0.42rem 0.55rem;
		border-radius: 0.8rem;
		border: 2px solid #8f5b28;
		background:
			repeating-linear-gradient(90deg, rgba(255, 240, 210, 0.25) 0 0.5rem, transparent 0.5rem 1rem),
			linear-gradient(180deg, #e2b376, #b97c42);
		color: #fffaf0;
		text-shadow: 0 1px 0 rgba(90, 52, 20, 0.55);
		box-shadow:
			0 0.3rem 0 #7e4f22,
			0 0.5rem 0.75rem rgba(80, 45, 15, 0.24);
	}

	.sg-opt.good {
		animation: sg-sign-hop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sg-opt.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.38),
			0 0.3rem 0 #7e4f22;
		animation: sg-hint-pulse 1.2s ease-in-out infinite;
	}

	@keyframes sg-sign-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.04rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.04);
		}
	}

	@keyframes sg-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.22rem #f5a623,
				0 0 0 0.4rem rgba(245, 166, 35, 0.3),
				0 0.3rem 0 #7e4f22;
		}
		50% {
			box-shadow:
				0 0 0 0.3rem #f5a623,
				0 0 0.6rem 0.28rem rgba(245, 166, 35, 0.55),
				0 0.3rem 0 #7e4f22;
		}
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.fp-win {
		position: relative;
		z-index: 3;
		padding: 0.95rem 0.7rem 1.05rem;
	}

	.fp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.5rem 0.95rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.fp-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
	}

	.fp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fp-win h2 {
		margin: 0 0 0.25rem;
		font-size: 2rem;
	}

	.fp-win .cheer {
		margin: 0 0 0.55rem;
	}

	.fp-win-goal {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.1rem 0 0.35rem;
	}

	.fp-chip {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		padding: 0.18em 0.62em;
		border-radius: 999px;
		border: 2px solid #ffffff;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1.15;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.25);
	}

	.fp-chip-start {
		background: linear-gradient(180deg, #3aa0f0, #1677d2);
		box-shadow: 0 0.16rem 0 #0f5aa3;
	}

	.fp-chip-goal {
		background: linear-gradient(180deg, #57bf62, #2f9e44);
		box-shadow: 0 0.16rem 0 #1f7a33;
	}

	.fp-chip i {
		display: block;
		width: 0.62em;
		height: 0.62em;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #f4fbff, #bfe3ff);
	}

	.fp-chip b {
		color: #fff7c2;
	}

	.fp-win-arrow {
		color: #b4651a;
		font-size: 1.15rem;
		font-weight: 900;
	}

	.fp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
	}

	.fp-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.fp-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.fp-finish {
		margin: 0 0 0.5rem;
		font-weight: 700;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.fp-card {
			padding: 0.9rem 0.75rem 0.7rem;
		}

		.fp-prompt {
			font-size: 1.5rem;
		}

		.fp-helper {
			font-size: 0.82rem;
			padding: 0.24rem 0.62rem;
		}

		.fp-pips {
			margin: 0.4rem auto 0.5rem;
			padding: 0.22rem 0.45rem;
		}

		.fp-pip {
			width: 1.15rem;
			height: 1.15rem;
		}

		.fp-pip.full::before {
			font-size: 0.68rem;
		}

		.fp-stage {
			border-radius: 1.15rem;
		}

		.sg-stage {
			padding: 0.35rem 0.5rem 0.8rem;
		}

		.fp-bunny {
			top: 0.42rem;
			left: 0.55rem;
			width: 3rem;
			height: 3rem;
		}

		.fp-board-row {
			padding-top: 3.2rem;
		}

		.fp-map-wrap {
			width: min(100%, 16.4rem);
			padding: 0.4rem;
			border-radius: 1.1rem;
		}

		.fp-badge {
			font-size: clamp(0.58rem, 3.6cqw, 0.84rem);
		}

		.fp-answers {
			gap: 0.55rem 0.55rem;
			margin-top: 0.8rem;
		}

		.fp-answers > .fp-opt:last-child:nth-child(odd) {
			width: calc(50% - 0.275rem);
		}

		.fp-opt-arrow {
			font-size: 1.7rem;
		}

		.fp-opt-label {
			font-size: 0.95rem;
		}

		.sg-sun {
			top: 0.45rem;
			right: 0.85rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.sg-cloud-1 {
			top: 0.7rem;
			left: 29%;
			width: 2.9rem;
			height: 0.82rem;
		}

		.sg-cloud-2 {
			top: 1.75rem;
			left: 55%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.sg-hill-1 {
			top: 2.2rem;
			height: 3.6rem;
		}

		.sg-hill-2 {
			top: 1.9rem;
			height: 3.9rem;
		}

		.sg-tree-1 {
			top: 4.15rem;
			left: 3%;
			transform: scale(0.74);
		}

		.sg-tree-2 {
			top: 4.35rem;
			right: 3%;
			transform: scale(0.64);
		}

		.sg-flower {
			display: none;
		}

		.sg-butterfly {
			top: 1.15rem;
			left: 60%;
		}

		.sg-opt {
			min-height: 3.9rem;
			padding: 0.35rem 0.4rem;
		}

		.fp-win-art {
			gap: 0.45rem;
			padding: 0.4rem 0.65rem;
		}

		.fp-win-cue {
			width: 3.7rem;
			height: 3.7rem;
		}

		.fp-win h2 {
			font-size: 1.55rem;
		}

		.fp-win-stars {
			font-size: 1.25rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.fp-card *,
		.fp-card *::before,
		.fp-card *::after {
			transition-duration: 0s !important;
		}

		.fp-card :global(.idle-bob),
		.fp-card :global(.idle-bob-btn),
		.fp-card :global(.idle-pulse),
		.sg-sun,
		.sg-cloud,
		.sg-tree,
		.sg-flower,
		.sg-butterfly,
		.sg-bunny.hop,
		.sg-board.lit,
		.sg-opt.good,
		.sg-opt.hint,
		.path-opt.wrong,
		.fp-ring,
		.fp-trace,
		.fp-guide,
		.fp-feedback,
		.fp-burst,
		.fp-spark,
		.fp-win-art,
		.fp-win-cue :global(svg) {
			animation: none !important;
		}

		.sg-opt.good,
		.sg-opt.hint,
		.path-opt.wrong,
		.sg-bunny.hop,
		.fp-spark {
			transform: none !important;
		}

		.fp-burst {
			display: none !important;
		}

		.fp-map.lit .fp-trace {
			opacity: 1;
			transform: none !important;
		}

		.fp-map.lit .fp-guide {
			left: var(--goal-x);
			top: var(--goal-y);
			opacity: 1;
		}
	}
</style>
