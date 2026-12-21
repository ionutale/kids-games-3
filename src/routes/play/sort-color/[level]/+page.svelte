<script lang="ts">
	/**
	 * Sort by color — Sorting station (Bunny's workshop).
	 * The next loose shape rides the conveyor to the star pad and the child taps
	 * the matching color chute directly (one tap per item). A right chute turns
	 * green and honey, six sparks burst, Bunny hops and "Yes!" appears while the
	 * shape snaps into the chute tray and the next one is presented. On the last
	 * shape of a round the current pip waits empty through the 1040 ms hold, then
	 * fills and advances the round or wins the level. A wrong chute wobbles coral
	 * with "Try again!" and locks the chutes for 900 ms (misses counted, no fail
	 * state). Hints arrive after 20 s idle or with "? Help": stage 1 shows the
	 * short helper and stage 2 highlights the matching chute.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId } from '#lib/color-shapes.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_SORT_LEVEL,
		SORT_ROUNDS,
		getSortLevel,
		pickRounds,
		type SortItem,
		type SortRound
	} from '#lib/sort-color.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const SNAP_MS = 560;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const ROLLERS = [0, 1, 2, 3];

	let rounds = $state<SortRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: SORT_ROUNDS }, () => false));
	let placed = $state<Record<string, boolean>>({});
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongBucket = $state<ColorId | null>(null);
	let lastPick = $state<{ item: SortItem; bucket: ColorId } | null>(null);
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
	let snapTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getSortLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const loose = $derived(current?.items.filter((item) => !placed[item.id]) ?? []);
	const placedCount = $derived(current ? current.items.length - loose.length : 0);
	// During feedback the shape on the pad stays the one just answered.
	const shownItem = $derived(feedback !== null && lastPick ? lastPick.item : (loose[0] ?? null));
	const answerColor = $derived<ColorId>(
		shownItem?.color ?? lastPick?.item.color ?? current?.buckets[0] ?? 'red'
	);
	const queueItems = $derived(feedback === 'correct' && lastPick ? loose : loose.slice(1));
	const busy = $derived(feedback !== null);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const phase = $derived(won ? 'done' : 'answer');

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/sort-color', { locale }));
	const nextHref = $derived(localizeHref(`/play/sort-color/${levelNumber + 1}`, { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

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
	function clearSnapTimer(): void {
		if (snapTimer) {
			clearTimeout(snapTimer);
			snapTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
		clearSnapTimer();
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

	function startRound(): void {
		clearRoundTimers();
		placed = {};
		lastPick = null;
		wrongBucket = null;
		feedback = null;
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
		pips = Array.from({ length: SORT_ROUNDS }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: SORT_ROUNDS }, () => false);
		placed = {};
		lastPick = null;
		wrongBucket = null;
		feedback = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		const cleared = loadProgress(localStorage)['sort-color'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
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

	function pickChute(bucket: ColorId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		const item = loose[0];
		if (!item) return;
		poke();
		const snapshot = rounds;
		const roundAtPick = roundIndex;
		lastPick = { item, bucket };
		if (item.color === bucket) {
			wrongBucket = null;
			feedback = 'correct';
			playSfx('correct');
			const nextPlaced = { ...placed, [item.id]: true };
			placed = nextPlaced;
			const allDone = current.items.every((entry) => nextPlaced[entry.id]);
			if (allDone) {
				const lastRound = roundAtPick + 1 >= snapshot.length;
				clearHoldTimer();
				holdTimer = setTimeout(() => {
					holdTimer = null;
					if (!alive) return;
					pips = pips.map((done, index) => (index === roundAtPick ? true : done));
					feedback = null;
					lastPick = null;
					wrongBucket = null;
					if (lastRound) {
						won = true;
						playSfx('win');
						clearIdleTimer();
						clearRoundTimers();
						const progress = loadProgress(localStorage);
						clearLevel(progress, 'sort-color', levelNumber);
						saveProgress(progress, localStorage);
					} else {
						roundIndex = roundAtPick + 1;
						startRound();
					}
				}, ADVANCE_MS);
			} else {
				clearSnapTimer();
				snapTimer = setTimeout(() => {
					snapTimer = null;
					if (!alive) return;
					feedback = null;
					lastPick = null;
					wrongBucket = null;
				}, SNAP_MS);
			}
		} else {
			misses += 1;
			wrongBucket = bucket;
			feedback = 'wrong';
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongBucket = null;
				lastPick = null;
			}, WRONG_MS);
		}
	}

	function inChute(bucket: ColorId): SortItem[] {
		if (!current) return [];
		return current.items.filter((item) => placed[item.id] && item.color === bucket);
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.sort_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="ss-prompt">…</p>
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
		{#if won && !reduced}
			<Confetti />
		{/if}
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
		{/if}
		{#if current}
			<div class="ss-wrap">
				{#if !won}
					<div class="pips ss-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span class="pip ss-pip" class:full={done} data-pip={index}></span>
						{/each}
					</div>
					<p class="ss-prompt">{m.sort_prompt()}</p>
					<p class="ss-helper">{m.sort_station_hint()}</p>
				{/if}
				<div
					class="ss-stage"
					class:good={feedback === 'correct'}
					class:wrong={feedback === 'wrong'}
					data-phase={phase}
					data-board={roundIndex + 1}
					data-round={roundIndex + 1}
					data-level={levelNumber}
					data-items={current.items.length}
					data-placed={placedCount}
					data-remaining={loose.length}
					data-answer={answerColor}
					data-answer-id={shownItem?.id ?? ''}
					data-answer-shape={shownItem?.shape ?? ''}
					data-feedback={feedback ?? ''}
					data-misses={misses}
					data-stage={stage}
				>
					{#if won}
						<div class="win ss-win" data-phase="done">
							<div class="ss-win-art" aria-hidden="true">
								<span class="ss-win-cue"><FruitArt fruit="apple" i={0} /></span>
								<span class="ss-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
							</div>
							<h2>{m.levelComplete()}</h2>
							<p class="cheer">{m.cheer()}</p>
							<div class="ss-win-stars" aria-hidden="true">
								<span>★</span><span>★</span><span>★</span>
							</div>
							{#if levelNumber >= MAX_SORT_LEVEL}
								<p class="ss-finish">{m.finishGame()}</p>
							{/if}
							<div class="actions">
								{#if levelNumber < MAX_SORT_LEVEL}
									<a class="btn" href={nextHref}>{m.nextLevel()}</a>
								{/if}
								<button class="btn secondary" type="button" onclick={startLevel}>
									{m.replay()}
								</button>
								<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
							</div>
						</div>
					{:else}
						<div class="ss-room" aria-hidden="true">
							<span class="ss-lamp-beam"></span>
							<span class="ss-gear ss-gear-1"></span>
							<span class="ss-gear ss-gear-2"></span>
							<span class="ss-wall-trim"></span>
							<span class="ss-floor"></span>
							<span class="ss-lamp">
								<i class="ss-lamp-cord"></i><i class="ss-lamp-shade"></i><i class="ss-lamp-glow"
								></i>
							</span>
						</div>
						<div class="ss-bunny" class:hop={feedback === 'correct'} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="ss-top">
							<div
								class="ss-pad"
								class:good={feedback === 'correct'}
								class:wrong={feedback === 'wrong'}
							>
								{#if shownItem}
									<span class="ss-pad-flag" aria-hidden="true">{m.shapes_next()}</span>
									<span
										class="ss-focus"
										class:wrong={feedback === 'wrong'}
										class:good={feedback === 'correct'}
										data-focus-item={shownItem.id}
										data-focus={shownItem.id}
										data-color={shownItem.color}
										data-shape={shownItem.shape}
									>
										<ShapeArt
											shape={shownItem.shape}
											color={shownItem.color}
											happy={feedback === 'correct'}
											label={words(`color_${shownItem.color}`)}
											i={0}
										/>
									</span>
								{/if}
							</div>
							<div class="ss-queue" aria-hidden="true">
								{#each queueItems as item, i (item.id)}
									<span class="ss-queue-item" data-queue-item={item.id}>
										<ShapeArt shape={item.shape} color={item.color} i={i + 1} />
									</span>
								{/each}
							</div>
						</div>
						<div class="ss-belt" aria-hidden="true">
							{#each ROLLERS as roller (roller)}
								<i class={`ss-roller ss-roller-${roller + 1}`}></i>
							{/each}
						</div>
						<div
							class="ss-chutes"
							role="group"
							aria-label={m.sort_prompt()}
							style={`--cols:${current.buckets.length}`}
						>
							{#each current.buckets as bucket (bucket)}
								<button
									type="button"
									class="ss-chute"
									class:good={feedback === 'correct' && lastPick?.bucket === bucket}
									class:wrong={feedback === 'wrong' && wrongBucket === bucket}
									class:glow={stage === 2 && feedback === null && shownItem?.color === bucket}
									data-color={bucket}
									aria-label={words(`color_${bucket}`)}
									disabled={busy}
									onclick={() => pickChute(bucket)}
								>
									<span class="ss-chute-mouth" aria-hidden="true"></span>
									<span class="ss-chute-label">{words(`color_${bucket}`)}</span>
									<span class="ss-chute-tray" aria-hidden="true">
										{#each inChute(bucket) as item, i (item.id)}
											<span
												class="ss-placed"
												data-placed-item={item.id}
												data-placed-color={item.color}
											>
												<ShapeArt shape={item.shape} color={item.color} happy={true} {i} />
											</span>
										{/each}
									</span>
									{#if feedback === 'correct' && lastPick?.bucket === bucket}
										<span class="ss-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="ss-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if !won}
					<p
						class="feedback ss-feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					{#if hintsVisible}
						<div class="hint-box ss-hint">
							{#if stage === 1}
								{m.sort_station_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				{/if}
			</div>
		{:else}
			<p class="ss-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.ss-wrap {
		max-width: 44rem;
		margin: 0.15rem auto 0;
	}

	.ss-pips {
		margin: 0.55rem 0 0.15rem;
	}

	.ss-pips .ss-pip {
		width: 1.2rem;
		height: 1.2rem;
		background: #fffaf0;
		border: 2px dashed #d9b27c;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.ss-pips .ss-pip.full {
		background: radial-gradient(circle at 36% 30%, #ffe9a8, #f5a623 70%);
		border: 2px solid #c98213;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.1);
	}

	.ss-prompt {
		margin: 0.35rem 0 0;
		text-align: center;
		font-size: 1.75rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.ss-helper {
		margin: 0.4rem auto 0;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
	}

	.ss-stage {
		position: relative;
		margin-top: 0.55rem;
		padding: 0.45rem 0.55rem 0.8rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		background:
			radial-gradient(circle at 78% 70%, rgba(255, 228, 150, 0.38), transparent 34%),
			linear-gradient(180deg, #cfe7f8 0%, #e6f2fa 32%, #f7e6c8 62%, #eccb9c 100%);
		box-shadow: inset 0 0.2rem 0.9rem rgba(70, 95, 115, 0.12);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-stage.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px rgba(111, 191, 115, 0.35),
			inset 0 0.2rem 0.9rem rgba(70, 95, 115, 0.1);
	}

	.ss-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 2px rgba(228, 87, 79, 0.28),
			inset 0 0.2rem 0.9rem rgba(70, 95, 115, 0.1);
	}

	.ss-stage[data-phase='done'] {
		padding: 0.35rem;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
	}

	/* ── Workshop room ────────────────────────────────────────────────────── */
	.ss-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.ss-room::before {
		content: '';
		position: absolute;
		inset: 0 0 3.6rem 0;
		background-image: radial-gradient(rgba(122, 153, 173, 0.22) 1.2px, transparent 1.4px);
		background-size: 1.15rem 1.15rem;
		opacity: 0.75;
	}

	.ss-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.6rem;
		border-top: 0.2rem solid #a86d34;
		background:
			repeating-linear-gradient(90deg, #d9a363 0 4.5rem, #c98f4d 4.5rem 4.66rem),
			linear-gradient(180deg, #d9a363, #bd8145);
		box-shadow: inset 0 0.2rem 0 rgba(255, 240, 210, 0.35);
	}

	.ss-wall-trim {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 3.55rem;
		height: 0.42rem;
		background: linear-gradient(180deg, #e7bc82, #b07436);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.2);
	}

	.ss-gear {
		position: absolute;
		border-radius: 50%;
		border: 0.34rem dashed #7f99ab;
		background: repeating-conic-gradient(#9fb7c8 0 16deg, #c6d8e4 16deg 32deg);
		box-shadow: 0 0.25rem 0.45rem rgba(50, 70, 85, 0.2);
		animation: ss-gear-spin 16s linear infinite;
	}

	.ss-gear::after {
		content: '';
		position: absolute;
		inset: 28%;
		border-radius: 50%;
		border: 0.16rem solid #7f99ab;
		background: radial-gradient(circle at 36% 32%, #f2f7fa, #b7cad8 70%);
	}

	.ss-gear-1 {
		top: 1rem;
		right: 1rem;
		width: 4.5rem;
		height: 4.5rem;
	}

	.ss-gear-2 {
		top: 2.55rem;
		right: 4.7rem;
		width: 2.7rem;
		height: 2.7rem;
		border-width: 0.26rem;
		animation-duration: 11s;
		animation-direction: reverse;
	}

	.ss-lamp {
		position: absolute;
		top: 0;
		left: 44%;
		width: 3.4rem;
		height: 3.5rem;
		transform-origin: 50% 0;
		animation: ss-lamp-sway 4.2s ease-in-out infinite;
	}

	.ss-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.14rem;
		height: 1.2rem;
		margin-left: -0.07rem;
		background: #8a6a4a;
	}

	.ss-lamp-shade {
		position: absolute;
		left: 50%;
		top: 1.1rem;
		width: 2.8rem;
		height: 1.25rem;
		margin-left: -1.4rem;
		clip-path: polygon(24% 0, 76% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		border-radius: 0.2rem;
	}

	.ss-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.2rem;
		width: 4.2rem;
		height: 2rem;
		margin-left: -2.1rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at top, rgba(255, 226, 130, 0.85), transparent 72%);
	}

	.ss-lamp-beam {
		position: absolute;
		top: 2.1rem;
		left: 44%;
		width: 10.6rem;
		height: 8.5rem;
		margin-left: -3.6rem;
		clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, rgba(255, 228, 140, 0.34), rgba(255, 228, 140, 0));
		transform-origin: 50% 0;
		animation: ss-lamp-sway 4.2s ease-in-out infinite;
		filter: blur(1px);
	}

	.ss-bunny {
		position: absolute;
		top: 1.05rem;
		left: 1.15rem;
		z-index: 3;
		width: 4rem;
		height: 4rem;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(70, 50, 30, 0.22));
	}

	.ss-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-bunny.hop {
		animation: ss-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Star pad + conveyor queue ────────────────────────────────────────── */
	.ss-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		min-height: 5.6rem;
		margin: 3.35rem auto 0;
	}

	.ss-pad {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		border: 2px solid #e2b78a;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 50%, #ffe9b8 74%, #f2c067 100%);
		box-shadow:
			0 0.35rem 0.7rem rgba(90, 55, 20, 0.2),
			inset 0 0 0 0.28rem rgba(255, 255, 255, 0.55);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ss-pad::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border-radius: 50%;
		border: 2px dashed rgba(201, 154, 94, 0.55);
		pointer-events: none;
	}

	.ss-pad.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: ss-pad-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-pad.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
	}

	.ss-pad-flag {
		position: absolute;
		top: -0.55rem;
		left: 50%;
		z-index: 3;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		background: #4a342e;
		color: #fff7ec;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(40, 25, 10, 0.25);
		transform: translateX(-50%);
	}

	.ss-focus {
		position: relative;
		z-index: 1;
		display: block;
		width: 4.2rem;
		height: 4.2rem;
	}

	.ss-focus :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-focus.wrong {
		animation: ss-wobble 420ms ease-in-out 1;
	}

	.ss-queue {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		min-width: 4.2rem;
		max-width: 13.5rem;
		min-height: 3.2rem;
		padding: 0.3rem 0.5rem;
		border-radius: 999px;
		border: 2px solid #495963;
		background: repeating-linear-gradient(90deg, #6b7d8a 0 0.55rem, #566772 0.55rem 1.1rem);
		box-shadow:
			inset 0 0.16rem 0.25rem rgba(255, 255, 255, 0.18),
			0 0.25rem 0.45rem rgba(50, 40, 30, 0.22);
		overflow: hidden;
	}

	.ss-queue:empty::before {
		content: '';
		display: block;
		width: 3rem;
		height: 0.38rem;
		margin: auto;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.24);
	}

	.ss-queue-item {
		display: block;
		flex: none;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0.14rem;
		border-radius: 0.65rem;
		border: 1.5px solid #e2cba8;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #f1e2c9 100%);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 30, 20, 0.2);
	}

	.ss-queue-item :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-belt {
		position: relative;
		z-index: 3;
		height: 1.55rem;
		margin: 0.55rem 1.1rem 0;
		border-radius: 999px;
		border: 2px solid #46545f;
		background: repeating-linear-gradient(90deg, #6b7d8a 0 0.8rem, #566772 0.8rem 1.6rem);
		background-size: 1.6rem 100%;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.18),
			0 0.3rem 0.5rem rgba(60, 40, 20, 0.22);
		animation: ss-belt-move 1.8s linear infinite;
	}

	.ss-roller {
		position: absolute;
		bottom: -0.62rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px solid #46545f;
		background: radial-gradient(circle at 38% 34%, #e8eef2 0 24%, #9fb2bf 26% 62%, #5d707d 100%);
		animation: ss-roller-spin 1.8s linear infinite;
	}

	.ss-roller::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.34rem;
		height: 0.12rem;
		margin: -0.06rem 0 0 -0.17rem;
		border-radius: 999px;
		background: #4b5d69;
	}

	.ss-roller-1 {
		left: 6%;
	}

	.ss-roller-2 {
		left: 34%;
	}

	.ss-roller-3 {
		left: 61%;
	}

	.ss-roller-4 {
		left: 86%;
	}

	/* ── Color chutes ─────────────────────────────────────────────────────── */
	.ss-chute[data-color='red'] {
		--bc: #e4574f;
		--bc-dark: #b93a34;
	}

	.ss-chute[data-color='blue'] {
		--bc: #5aa9e6;
		--bc-dark: #3d7fb5;
	}

	.ss-chute[data-color='yellow'] {
		--bc: #f2c230;
		--bc-dark: #c99a1a;
	}

	.ss-chute[data-color='green'] {
		--bc: #5da85f;
		--bc-dark: #3f7d42;
	}

	.ss-chute[data-color='orange'] {
		--bc: #ef8c3b;
		--bc-dark: #c96f22;
	}

	.ss-chute[data-color='purple'] {
		--bc: #9b7ed9;
		--bc-dark: #7258b4;
	}

	.ss-chutes {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr));
		gap: 0.45rem;
		align-items: end;
		max-width: 34rem;
		margin: 1.05rem auto 0;
	}

	.ss-chute {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		min-width: 0;
		min-height: 5.9rem;
		padding: 0.32rem 0.26rem 0.35rem;
		border-radius: 0.8rem 0.8rem 1rem 1rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #e7bc82, #c98f4d);
		box-shadow:
			0 0.3rem 0 #a86d34,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.2),
			inset 0 0.14rem 0 rgba(255, 244, 225, 0.5);
		color: #4a342e;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ss-chute:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ss-chute:active:not(:disabled) {
		transform: translateY(1px);
	}

	.ss-chute:disabled {
		cursor: default;
	}

	.ss-chute-mouth {
		display: block;
		width: 82%;
		height: 1.05rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 253, 247, 0.72);
		background: linear-gradient(180deg, var(--bc), var(--bc-dark));
		box-shadow:
			inset 0 0.16rem 0.28rem rgba(0, 0, 0, 0.22),
			0 0.08rem 0.16rem rgba(255, 255, 255, 0.25);
	}

	.ss-chute-label {
		max-width: 100%;
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.94);
		color: #4a342e;
		font-size: clamp(0.56rem, 1.7vw, 0.74rem);
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 20, 5, 0.18);
	}

	.ss-chute-tray {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		width: 100%;
		min-height: 1.55rem;
		padding: 0.08rem 0.1rem;
		border-radius: 0.45rem;
		background: rgba(255, 253, 247, 0.42);
		box-shadow: inset 0 0.1rem 0.2rem rgba(40, 25, 10, 0.18);
	}

	.ss-chute .ss-placed {
		width: 1.35rem;
		height: 1.35rem;
	}

	.ss-placed {
		display: block;
		flex: none;
	}

	.ss-placed :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-chute.good {
		z-index: 6;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: ss-chute-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ss-chute.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ss-wobble 420ms ease-in-out 1;
	}

	.ss-chute.glow {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: ss-hint-pulse 1s ease-in-out infinite;
	}

	.ss-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.ss-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ss-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ss-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ss-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Feedback, hint, win card ─────────────────────────────────────────── */
	.ss-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.ss-hint {
		margin-top: 0.85rem;
	}

	.ss-win {
		position: relative;
		z-index: 3;
		padding: 1rem 0.5rem 1.1rem;
	}

	.ss-win h2 {
		margin: 0.25rem 0;
	}

	.ss-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed #c99a5e;
		border-radius: 1.1rem;
		background: #fffaf0;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.ss-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ss-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.ss-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ss-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	.ss-finish {
		margin: 0.15rem 0 0.25rem;
		font-weight: 700;
		color: #7a4a12;
	}

	.ss-win .actions {
		margin-top: 1rem;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes ss-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes ss-lamp-sway {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.4deg);
		}
	}

	@keyframes ss-belt-move {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 1.6rem 0;
		}
	}

	@keyframes ss-roller-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes ss-bunny-hop {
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

	@keyframes ss-pad-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.08) rotate(-2deg);
		}
		100% {
			transform: scale(1.03);
		}
	}

	@keyframes ss-chute-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.32rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.99);
		}
		100% {
			transform: translateY(-0.06rem) scale(1.02);
		}
	}

	@keyframes ss-wobble {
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

	@keyframes ss-hint-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.34rem rgba(245, 166, 35, 0.3),
				0 0.5rem 0.8rem rgba(140, 90, 20, 0.2);
		}
		50% {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.56rem rgba(245, 166, 35, 0.16),
				0 0.5rem 0.8rem rgba(140, 90, 20, 0.2);
		}
	}

	@keyframes ss-spark-fly {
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 40rem) {
		.ss-prompt {
			font-size: 1.55rem;
		}

		.ss-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}

		.ss-pips .ss-pip {
			width: 1.1rem;
			height: 1.1rem;
		}

		.ss-stage {
			padding: 0.35rem 0.3rem 0.7rem;
			border-radius: 1.15rem;
		}

		.ss-bunny {
			top: 0.7rem;
			left: 0.75rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.ss-gear-1 {
			top: 0.8rem;
			right: 0.7rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.ss-gear-2 {
			top: 2.15rem;
			right: 3.45rem;
			width: 2rem;
			height: 2rem;
		}

		.ss-lamp {
			left: 40%;
			width: 2.8rem;
			height: 3rem;
		}

		.ss-lamp-cord {
			height: 1rem;
		}

		.ss-lamp-shade {
			top: 0.95rem;
			width: 2.3rem;
			height: 1.05rem;
			margin-left: -1.15rem;
		}

		.ss-lamp-glow {
			top: 1.9rem;
			width: 3.4rem;
			margin-left: -1.7rem;
		}

		.ss-lamp-beam {
			top: 1.85rem;
			left: 40%;
			width: 8rem;
			height: 7rem;
			margin-left: -2.6rem;
		}

		.ss-top {
			gap: 0.45rem;
			min-height: 4.8rem;
			margin: 3.95rem auto 0;
		}

		.ss-pad {
			width: 4.7rem;
			height: 4.7rem;
		}

		.ss-focus {
			width: 3.6rem;
			height: 3.6rem;
		}

		.ss-pad-flag {
			top: -0.5rem;
			padding: 0.04rem 0.34rem;
			font-size: 0.5rem;
		}

		.ss-queue {
			gap: 0.2rem;
			min-width: 3rem;
			max-width: 12rem;
			min-height: 2.7rem;
			padding: 0.22rem 0.32rem;
		}

		.ss-queue-item {
			width: 1.85rem;
			height: 1.85rem;
			padding: 0.1rem;
			border-radius: 0.5rem;
		}

		.ss-belt {
			height: 1.25rem;
			margin: 0.5rem 0.5rem 0;
		}

		.ss-roller {
			bottom: -0.56rem;
			width: 1rem;
			height: 1rem;
		}

		.ss-chutes {
			gap: 0.2rem;
			margin-top: 0.95rem;
		}

		.ss-chute {
			gap: 0.15rem;
			min-height: 5.15rem;
			padding: 0.28rem 0.1rem;
			border-radius: 0.65rem 0.65rem 0.85rem 0.85rem;
		}

		.ss-chute-mouth {
			width: 88%;
			height: 0.85rem;
		}

		.ss-chute-label {
			padding: 0.04rem 0.18rem;
			font-size: clamp(0.56rem, 2.2vw, 0.72rem);
		}

		.ss-chute-tray {
			min-height: 1.35rem;
			padding: 0.06rem 0.04rem;
		}

		.ss-chute .ss-placed {
			width: 1.15rem;
			height: 1.15rem;
		}

		.ss-burst,
		.ss-spark {
			width: 0.42rem;
			height: 0.42rem;
		}

		.ss-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.ss-win h2 {
			font-size: 1.9rem;
		}

		.ss-win-art {
			padding: 0.35rem 0.6rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.ss-wrap :global(.idle-bob),
		.ss-wrap :global(.idle-sway),
		.ss-wrap :global(.idle-wiggle),
		.ss-bunny.hop,
		.ss-gear,
		.ss-lamp,
		.ss-lamp-beam,
		.ss-belt,
		.ss-roller,
		.ss-pad.good,
		.ss-pad.wrong,
		.ss-focus.wrong,
		.ss-chute.good,
		.ss-chute.wrong,
		.ss-chute.glow,
		.ss-win-art,
		.ss-win-cue :global(svg) {
			animation: none !important;
		}

		.ss-wrap,
		.ss-wrap *,
		.ss-wrap *::before,
		.ss-wrap *::after {
			transition-duration: 0s !important;
		}

		.ss-burst {
			display: none !important;
		}

		.ss-chute:hover:not(:disabled),
		.ss-chute:active:not(:disabled),
		.ss-focus.wrong,
		.ss-pad.good,
		.ss-pad.wrong,
		.ss-bunny.hop,
		.ss-chute.good,
		.ss-chute.wrong {
			transform: none !important;
		}
	}
</style>
