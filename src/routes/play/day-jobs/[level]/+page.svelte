<script lang="ts">
	/**
	 * Day jobs — Sunny cork station.
	 * A sunlit morning cork pinboard: window, sunbeams, dust motes, bunting, a
	 * shelf plant and pencil jar, and Bunny as supervisor. The scene is pinned in
	 * a wooden frame above a rail of wax-seal helper badges. Tap a badge or drag
	 * it onto the frame: the right helper gets a honey ring, ✓, 6 sparks, glass
	 * sheen and a Bunny hop while localized "Yes!" holds for 1040 ms with the
	 * current pip waiting empty, then fills and the round advances (or the win
	 * card shows). A wrong helper wobbles coral for a 900 ms lock with localized
	 * "Try again!" (misses counted, no fail state). Hints arrive after 20 s idle
	 * or "? Help": stage 1 explains the station, stage 2 honey-highlights the
	 * answer badge.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MAX_DAY_JOBS_LEVEL,
		DAY_JOBS_ROUNDS,
		getDayJobsLevel,
		pickRounds,
		type JobId,
		type DayJobsRound
	} from '#lib/day-jobs.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import DayJobsArt from '#lib/components/DayJobsArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 9 }, (_, index) => index);

	interface DragState {
		index: number;
		job: JobId;
		label: string;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		id: number;
	}

	let rounds = $state<DayJobsRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: DAY_JOBS_ROUNDS }, () => false));
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let pickedIndex = $state<number | null>(null);
	let wrongValue = $state<JobId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let drag = $state<DragState | null>(null);
	let dropOver = $state(false);
	let dropEl: HTMLElement | null = $state(null);
	let suppressClickUntil = 0;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const syncKey = $derived(Number.isFinite(levelNumber) ? levelNumber : -1);
	const config = $derived(getDayJobsLevel(levelNumber));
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
	const chosenValue = $derived(
		pickedIndex !== null && current !== null ? (current.options[pickedIndex] ?? null) : null
	);
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? m.tryAgain() : m.dayjobs_helper()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/day-jobs', { locale }));
	const nextHref = $derived(localizeHref(`/play/day-jobs/${levelNumber + 1}`, { locale }));

	function labelFor(value: JobId): string {
		if (value === 'doctor') return m.dayjobs_doctor();
		if (value === 'teacher') return m.dayjobs_teacher();
		if (value === 'firefighter') return m.dayjobs_firefighter();
		if (value === 'cook') return m.dayjobs_cook();
		if (value === 'farmer') return m.dayjobs_farmer();
		return m.dayjobs_builder();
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

	function startRound(): void {
		clearRoundTimers();
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		drag = null;
		dropOver = false;
		suppressClickUntil = 0;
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
		pips = Array.from({ length: DAY_JOBS_ROUNDS }, () => false);
		won = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		drag = null;
		dropOver = false;
		suppressClickUntil = 0;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: DAY_JOBS_ROUNDS }, () => false);
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		pickedIndex = null;
		wrongValue = null;
		won = false;
		drag = null;
		dropOver = false;
		suppressClickUntil = 0;
		unlocked = isLevelOpen(loadProgress(localStorage)['day-jobs'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		const key = syncKey;
		if (syncedLevel === key) return;
		syncedLevel = key;
		if (config) {
			syncLevel();
		} else {
			clearTimers();
			alive = false;
			rounds = null;
			roundIndex = 0;
			pips = Array.from({ length: DAY_JOBS_ROUNDS }, () => false);
			misses = 0;
			manualHints = 0;
			idleHint = false;
			feedback = null;
			pickedIndex = null;
			wrongValue = null;
			won = false;
			decided = false;
			drag = null;
			dropOver = false;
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

	function overDrop(x: number, y: number): boolean {
		const rect = dropEl?.getBoundingClientRect();
		if (!rect) return false;
		return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
	}

	function dragStart(event: PointerEvent, index: number, job: JobId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (drag !== null) return;
		if (event.button !== undefined && event.button !== 0) return;
		if (!Number.isInteger(index) || index < 0 || index >= current.options.length) return;
		if (current.options[index] !== job) return;
		drag = {
			index,
			job,
			label: labelFor(job),
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			id: event.pointerId
		};
		dropOver = false;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Pointer capture is a nicety; the drag still works without it.
		}
	}

	function dragMove(event: PointerEvent): void {
		if (!drag || drag.id !== event.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) > DRAG_THRESHOLD;
		drag = { ...drag, x: event.clientX, y: event.clientY, moved };
		dropOver = moved && overDrop(event.clientX, event.clientY);
	}

	function dragEnd(event: PointerEvent): void {
		if (!drag || drag.id !== event.pointerId) return;
		const finished = drag;
		drag = null;
		dropOver = false;
		if (!finished.moved) return;
		event.preventDefault();
		suppressClickUntil = performance.now() + 450;
		if (overDrop(event.clientX, event.clientY)) answer(finished.job, finished.index);
	}

	function dragCancel(): void {
		if (drag && drag.moved) suppressClickUntil = performance.now() + 450;
		drag = null;
		dropOver = false;
	}

	function onKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			event.preventDefault();
			dragCancel();
		}
	}

	function optionClick(index: number): void {
		if (typeof performance !== 'undefined' && performance.now() < suppressClickUntil) return;
		if (rounds === null || current === null) return;
		const option = current.options[index];
		if (option !== undefined) answer(option, index);
	}

	function answer(option: JobId, index: number): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!Number.isInteger(index) || index < 0 || index >= current.options.length) return;
		if (current.options[index] !== option) return;
		drag = null;
		dropOver = false;
		poke();
		const roundAt = roundIndex;
		const last = roundAt + 1 >= DAY_JOBS_ROUNDS;
		if (option === current.answer) {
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
					const progress = loadProgress(localStorage);
					clearLevel(progress, 'day-jobs', levelNumber);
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
			wrongValue = option;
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

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.dayjobs_name()}</title>
</svelte:head>

<svelte:window onkeydown={onKeydown} />

{#snippet sparks()}
	<span class="dj-burst hc-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dj-spark"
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
		<p class="dj-prompt">…</p>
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
			<div class="dj-wrap" class:reduced>
				<div class="pips dj-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="pip dj-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>
				<div class="dj-ask">
					<p class="dj-prompt">{m.dayjobs_prompt()}</p>
					<p class="dj-hint">{m.dayjobs_hint()}</p>
				</div>
				<p class="dj-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>

				{#key roundIndex}
					<div
						class="dj-stage hc-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-variant="A"
						data-phase="answer"
						data-board={roundIndex + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-choice={chosenValue ?? ''}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-dragging={drag && drag.moved ? 'true' : 'false'}
						data-over={dropOver ? 'true' : 'false'}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="hc-wall" aria-hidden="true">
							<span class="hc-window">
								<i class="hc-sky"></i>
								<i class="hc-sun"></i>
								<i class="hc-cloud hc-cloud-1"></i>
								<i class="hc-cloud hc-cloud-2"></i>
								<i class="hc-mullion hc-mullion-v"></i>
								<i class="hc-mullion hc-mullion-h"></i>
							</span>
							<span class="hc-beam hc-beam-1"></span>
							<span class="hc-beam hc-beam-2"></span>
							<span class="hc-mote hc-mote-1"></span>
							<span class="hc-mote hc-mote-2"></span>
							<span class="hc-mote hc-mote-3"></span>
							<span class="hc-mote hc-mote-4"></span>
							<span class="hc-shelf"></span>
							<span class="hc-plant">
								<i class="hc-pot"></i>
								<i class="hc-leaf hc-leaf-1"></i>
								<i class="hc-leaf hc-leaf-2"></i>
								<i class="hc-leaf hc-leaf-3"></i>
								<i class="hc-leaf hc-leaf-4"></i>
							</span>
							<span class="hc-jar"><i></i><i></i><i></i></span>
						</div>
						<div class="hc-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}<i></i>{/each}
						</div>
						<div class="hc-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={roundIndex} />
						</div>
						<div class="hc-board">
							<span class="hc-pin" aria-hidden="true"></span>
							<span class="hc-note" aria-hidden="true"><i></i><i></i></span>
							<span class="hc-rosette" aria-hidden="true"></span>
							<div
								class="hc-frame"
								class:good={correct}
								class:over={dropOver}
								bind:this={dropEl}
								data-drop="scene"
								data-scene={current.scene}
							>
								<span class="hc-view">
									<span class="dj-scene-art hc-scene-art" aria-hidden="true">
										<DayJobsArt scene={current.scene} />
									</span>
									<span class="hc-glass" aria-hidden="true"></span>
								</span>
								{#if correct}<span class="hc-stamp" aria-hidden="true">✓</span>{/if}
							</div>
							<div class="hc-rail">
								<span class="hc-rail-peg hc-rail-peg-1" aria-hidden="true"></span>
								<span class="hc-rail-peg hc-rail-peg-2" aria-hidden="true"></span>
								<div class="dj-options hc-badges" role="group" aria-label={m.dayjobs_prompt()}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && option === current.answer}
										{@const wrong = wrongActive && option === wrongValue}
										{@const hinted = hintValue === option}
										<button
											type="button"
											class="dj-option hc-badge"
											class:good={chosen}
											class:wrong
											class:hint={hinted}
											class:dragging={!!drag && drag.moved && drag.index === index}
											data-index={index}
											data-job={option}
											data-correct={option === current.answer ? 'true' : 'false'}
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onpointerdown={(event) => dragStart(event, index, option)}
											onpointermove={dragMove}
											onpointerup={dragEnd}
											onpointercancel={dragCancel}
											onclick={() => optionClick(index)}
										>
											<span class="hc-seal" aria-hidden="true"></span>
											<span class="dj-option-label">{labelFor(option)}</span>
											{#if chosen}
												<span class="hc-check" aria-hidden="true">✓</span>
												{@render sparks()}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{/key}

				<p
					class="feedback dj-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box dj-hint-box" data-hint-stage={stage}>
						{#if stage === 1}
							{m.dayjobs_board_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="dj-wrap" class:reduced>
				<div
					class="dj-stage dj-done"
					data-variant="A"
					data-phase="done"
					data-board={DAY_JOBS_ROUNDS}
					data-scene={lastRound.scene}
					data-answer={lastRound.answer}
					data-options={lastRound.options.join(',')}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					<Confetti />
					<div class="win">
						<div class="dj-win-art" aria-hidden="true">
							<span class="dj-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="dj-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="dj-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_DAY_JOBS_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_DAY_JOBS_LEVEL}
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
			<p class="dj-prompt">…</p>
		{/if}
	</div>
{/if}

{#if drag && drag.moved}
	<div
		class="dj-ghost hc-ghost"
		style={`left:${drag.x}px; top:${drag.y}px;`}
		aria-hidden="true"
		data-drag-index={drag.index}
	>
		<span class="dj-ghost-dot" aria-hidden="true"></span>
		<span>{drag.label}</span>
	</div>
{/if}

<style>
	.dj-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	/* ── Shared gameplay ───────────────────────────────────────────────────── */
	.dj-pips {
		margin: 0.45rem 0 0.35rem;
		gap: 0.5rem;
	}

	.dj-pip {
		width: 1.2rem;
		height: 1.2rem;
		border: 2px solid #d9b98a;
		background: rgb(234, 217, 189);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.dj-pip.full {
		background: rgb(245, 166, 35);
		border-color: #c9841a;
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.55);
		transform: scale(1.14);
	}

	.dj-ask {
		margin: 0 auto;
		max-width: 38rem;
		padding: 0.5rem 0.8rem 0.42rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, rgba(255, 247, 230, 0.85), rgba(255, 253, 247, 0.6));
		border: 1px dashed #efdcc0;
	}

	.dj-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.75rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.dj-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.dj-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		margin: 0.42rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.7rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		box-shadow: inset 0 0 0 1px rgba(214, 168, 96, 0.35);
		transition:
			background-color 180ms ease,
			color 180ms ease,
			box-shadow 180ms ease;
	}

	.dj-helper::before {
		content: '';
		flex: none;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.24);
	}

	.dj-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		box-shadow: inset 0 0 0 1px rgba(93, 168, 95, 0.4);
	}

	.dj-helper.good::before {
		background: #5da85f;
		box-shadow: 0 0 0 3px rgba(93, 168, 95, 0.24);
	}

	.dj-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow: inset 0 0 0 1px rgba(228, 87, 79, 0.36);
	}

	.dj-helper.retry::before {
		background: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.24);
	}

	.dj-feedback {
		margin: 0.35rem 0 0;
		min-height: 2.2rem;
		font-size: 1.4rem;
		line-height: 1.3;
	}

	.dj-feedback.good {
		color: rgb(93, 168, 95);
	}

	.dj-feedback.retry {
		color: rgb(228, 87, 79);
	}

	.dj-hint-box {
		margin-top: 0.85rem;
	}

	.dj-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		overflow: clip;
		isolation: isolate;
		box-shadow: 0 0.35rem 0.9rem rgba(90, 55, 20, 0.12);
	}

	.dj-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.dj-options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
	}

	.dj-option {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 2.9rem;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1rem;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease,
			color 180ms ease;
	}

	.dj-option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.dj-option:disabled {
		cursor: default;
		opacity: 1;
	}

	.dj-option.good {
		z-index: 5;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e2, #ffe6ad);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: dj-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dj-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #ffd9d5);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.24),
			0 0.4rem 0.7rem rgba(140, 50, 40, 0.2);
		animation: dj-wobble 420ms ease-in-out 1;
	}

	@keyframes dj-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes dj-wobble {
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

	.dj-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.dj-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: dj-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.dj-spark:nth-child(2n) {
		background: #ffd166;
	}

	.dj-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes dj-spark-fly {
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

	.dj-scene-art {
		display: grid;
		place-items: center;
		overflow: hidden;
		transition: background-color 200ms ease;
	}

	.dj-scene-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-bunny {
		position: absolute;
		z-index: 5;
	}

	.hc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		position: relative;
		z-index: 1;
	}

	.hc-bunny.hop {
		animation: dj-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes dj-bunny-hop {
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

	/* ── A — Sunny cork station (hc-) ──────────────────────────────────────── */
	.hc-stage {
		background:
			radial-gradient(circle at 86% 8%, rgba(255, 246, 205, 0.95) 0 16%, transparent 42%),
			linear-gradient(180deg, #ffe7b8 0%, #fff2d6 42%, #f6dfb8 100%);
		padding: 0.5rem 0.55rem 0.75rem;
	}

	.hc-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.hc-window {
		position: absolute;
		top: 1.15rem;
		right: 1.15rem;
		width: 7.4rem;
		height: 3.15rem;
		border-radius: 0.85rem;
		border: 0.28rem solid #fffaf0;
		background: linear-gradient(180deg, #bfe3fb, #e8f6ff 70%, #fff3d6);
		box-shadow:
			0 0.25rem 0.5rem rgba(90, 55, 20, 0.18),
			0 0 0 1px #e2c69e,
			inset 0 0 0 2px #e2c69e;
		overflow: hidden;
	}

	.hc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe3fb, #e8f6ff 72%, #fff3d6);
	}

	.hc-sun {
		position: absolute;
		top: 0.42rem;
		right: 0.6rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6bf, #ffd24a 58%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.9);
		animation: hc-sun-pulse 3.8s ease-in-out infinite;
	}

	.hc-cloud {
		position: absolute;
		width: 2.4rem;
		height: 0.6rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			0.8rem 0.2rem 0 -0.15rem #ffffff,
			-0.65rem 0.18rem 0 -0.2rem #ffffff;
		animation: hc-cloud-drift 11s ease-in-out infinite alternate;
	}

	.hc-cloud-1 {
		top: 1rem;
		left: 0.55rem;
	}

	.hc-cloud-2 {
		top: 1.9rem;
		left: 36%;
		width: 1.8rem;
		height: 0.46rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.hc-mullion {
		position: absolute;
		background: #fffaf0;
		opacity: 0.9;
	}

	.hc-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		transform: translateX(-50%);
	}

	.hc-mullion-h {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.16rem;
	}

	.hc-beam {
		position: absolute;
		top: 0.7rem;
		right: 4.4rem;
		width: 8rem;
		height: 13.5rem;
		background: linear-gradient(180deg, rgba(255, 246, 205, 0.55), rgba(255, 246, 205, 0));
		filter: blur(0.12rem);
		transform: skewX(-24deg);
		animation: hc-beam-breathe 6s ease-in-out infinite;
	}

	.hc-beam-2 {
		right: 1.2rem;
		width: 4.6rem;
		transform: skewX(-18deg);
		animation-delay: -2.2s;
		opacity: 0.7;
	}

	.hc-mote {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fffdf2, #ffe6a6);
		box-shadow: 0 0 0.35rem rgba(255, 236, 170, 0.9);
		opacity: 0.75;
		animation: hc-mote-float 7s ease-in-out infinite;
	}

	.hc-mote-1 {
		left: 30%;
		top: 38%;
	}

	.hc-mote-2 {
		left: 64%;
		top: 22%;
		animation-delay: -2.1s;
		animation-duration: 8s;
	}

	.hc-mote-3 {
		left: 82%;
		top: 54%;
		animation-delay: -3.4s;
	}

	.hc-mote-4 {
		left: 16%;
		top: 60%;
		animation-delay: -4.6s;
		animation-duration: 9s;
	}

	.hc-shelf {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 4.12rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #dcae74, #b97c42);
		box-shadow:
			0 0.22rem 0 #8f5b28,
			0 0.42rem 0.5rem rgba(90, 55, 20, 0.2);
	}

	.hc-plant {
		position: absolute;
		top: 2.05rem;
		left: 4.65rem;
		width: 2.1rem;
		height: 2.1rem;
		z-index: 4;
		transform-origin: 50% 100%;
		animation: hc-plant-sway 4.6s ease-in-out infinite;
	}

	.hc-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.2rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 0.15rem 0.15rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #ef6f66, #c9463f);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 45, 20, 0.25);
	}

	.hc-leaf {
		position: absolute;
		width: 0.95rem;
		height: 0.55rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
	}

	.hc-leaf-1 {
		top: 0.15rem;
		left: 0.95rem;
		transform: rotate(-46deg);
	}

	.hc-leaf-2 {
		top: 0.5rem;
		left: 0.18rem;
		transform: rotate(26deg) scaleX(-1);
		background: #6bb86c;
	}

	.hc-leaf-3 {
		top: 0.02rem;
		left: 0.3rem;
		transform: rotate(-6deg) scale(0.85);
		background: #6bb86c;
	}

	.hc-leaf-4 {
		top: 0.42rem;
		left: 1.12rem;
		transform: rotate(12deg) scale(0.82);
		background: #79c479;
	}

	.hc-jar {
		position: absolute;
		top: 2.95rem;
		left: 7.25rem;
		width: 1.25rem;
		height: 1.2rem;
		z-index: 4;
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		border: 1.5px solid #c9841a;
		background: linear-gradient(180deg, #ffe3a0, #f5b23c);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 45, 20, 0.22);
	}

	.hc-jar::before {
		content: '';
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		top: -0.24rem;
		height: 0.28rem;
		border-radius: 0.14rem;
		background: linear-gradient(180deg, #fff7e6, #e9cfa4);
		box-shadow: 0 0.08rem 0.12rem rgba(90, 45, 20, 0.2);
	}

	.hc-jar i {
		position: absolute;
		top: -0.78rem;
		width: 0.14rem;
		height: 0.62rem;
		border-radius: 0.08rem;
		background: #e4574f;
	}

	.hc-jar i:nth-child(1) {
		left: 0.24rem;
		transform: rotate(-8deg);
	}

	.hc-jar i:nth-child(2) {
		left: 0.52rem;
		background: #5aa9e6;
	}

	.hc-jar i:nth-child(3) {
		left: 0.8rem;
		background: #6aa84f;
		transform: rotate(8deg);
	}

	.hc-bunting {
		position: absolute;
		top: 0.14rem;
		left: 2%;
		right: 2%;
		display: flex;
		justify-content: space-between;
		z-index: 6;
		pointer-events: none;
	}

	.hc-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.08rem;
		height: 2px;
		background: #b98a5a;
	}

	.hc-bunting i {
		position: relative;
		width: 1rem;
		height: 1.08rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: hc-bunting-sway 2.8s ease-in-out infinite;
	}

	.hc-bunting i:nth-child(3n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.hc-bunting i:nth-child(3n + 1) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.hc-bunting i:nth-child(4n) {
		background: #e4574f;
		animation-delay: -1.7s;
	}

	.hc-bunting i:nth-child(5n) {
		background: #9b7ed9;
		animation-delay: -0.9s;
	}

	.hc-bunny {
		top: 1.28rem;
		left: 0.95rem;
		width: 3.05rem;
		height: 3.05rem;
	}

	.hc-board {
		position: relative;
		z-index: 2;
		margin: 4.85rem 0.4rem 0;
		padding: 0.4rem 0.5rem 0.55rem;
		border-radius: 1.15rem;
		border: 2px solid #d9a363;
		background:
			radial-gradient(circle at 20% 30%, rgba(255, 245, 225, 0.5) 0 2px, transparent 3px),
			radial-gradient(circle at 70% 60%, rgba(150, 95, 40, 0.18) 0 2px, transparent 3px),
			repeating-linear-gradient(92deg, rgba(160, 105, 50, 0.08) 0 2px, transparent 2px 11px),
			linear-gradient(180deg, #ecc793, #dfb27a);
		background-size:
			1.1rem 1.1rem,
			1.35rem 1.35rem,
			auto,
			auto;
		box-shadow:
			0 0.34rem 0 #b97c42,
			0 0.65rem 0.95rem rgba(90, 55, 20, 0.22),
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.5);
	}

	.hc-pin {
		position: absolute;
		top: -0.36rem;
		left: 50%;
		width: 0.9rem;
		height: 0.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9a94, #e4574f 60%, #b93a34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 30, 20, 0.3);
		z-index: 4;
	}

	.hc-note {
		position: absolute;
		left: 0.85rem;
		top: 1.15rem;
		width: 3.1rem;
		height: 2.15rem;
		transform: rotate(-5deg);
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #fffdf7, #ffeccd);
		box-shadow: 0 0.16rem 0.3rem rgba(90, 55, 20, 0.22);
		padding: 0.52rem 0.36rem 0.3rem;
		display: flex;
		flex-direction: column;
		gap: 0.22rem;
	}

	.hc-note::before {
		content: '';
		position: absolute;
		top: -0.24rem;
		left: 50%;
		width: 1.3rem;
		height: 0.45rem;
		transform: translateX(-50%) rotate(3deg);
		background: rgba(255, 214, 120, 0.8);
		box-shadow: 0 0.06rem 0.12rem rgba(90, 55, 20, 0.14);
	}

	.hc-note i {
		display: block;
		height: 0.16rem;
		border-radius: 999px;
		background: #c58a4d;
	}

	.hc-note i:last-child {
		width: 64%;
	}

	.hc-rosette {
		position: absolute;
		right: 0.95rem;
		top: 1.35rem;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fff2c2, #f5a623 62%, #d9861f);
		box-shadow:
			0 0 0 0.22rem #fff7ec,
			0 0 0 0.34rem #f5a623,
			0 0.18rem 0.3rem rgba(90, 55, 20, 0.25);
	}

	.hc-rosette::before,
	.hc-rosette::after {
		content: '';
		position: absolute;
		bottom: -0.52rem;
		width: 0.52rem;
		height: 0.72rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
	}

	.hc-rosette::before {
		left: 0.2rem;
		transform: rotate(12deg);
	}

	.hc-rosette::after {
		right: 0.2rem;
		transform: rotate(-12deg);
		background: #f28b4b;
	}

	.hc-frame {
		position: relative;
		margin: 0.42rem auto 0;
		width: fit-content;
		max-width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.45rem 0.55rem 0.4rem;
		border-radius: 0.95rem;
		border: 2px solid transparent;
		background: linear-gradient(180deg, #dcae74, #b97c42);
		box-shadow:
			0 0.26rem 0 #8f5b28,
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.45);
		transition:
			box-shadow 200ms ease,
			background 200ms ease,
			transform 180ms ease,
			border-color 180ms ease;
	}

	.hc-frame.over {
		border-color: #f5a623;
		background: linear-gradient(180deg, #ffe9b8, #e8b25c);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0 1.4rem 0.25rem rgba(245, 166, 35, 0.45),
			0 0.26rem 0 #8f5b28;
		transform: scale(1.03);
	}

	.hc-frame.good {
		background: linear-gradient(180deg, #ffe3a0, #f5b23c);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.5rem 0.32rem rgba(245, 166, 35, 0.55),
			0 0.26rem 0 #8f5b28;
		transform: scale(1.04);
	}

	.hc-view {
		position: relative;
		display: block;
		border-radius: 0.65rem;
		overflow: hidden;
		box-shadow: inset 0 0.12rem 0.4rem rgba(120, 80, 30, 0.16);
	}

	.hc-scene-art {
		width: 8.5rem;
		height: 8.5rem;
		padding: 0.22rem;
		border-radius: 0.65rem;
		background: #fbf3e3;
	}

	.hc-frame.good .hc-scene-art {
		background: #f1fbe7;
	}

	.hc-glass {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: linear-gradient(
			115deg,
			transparent 30%,
			rgba(255, 255, 255, 0.6) 45%,
			transparent 60%
		);
		opacity: 0;
		transform: translateX(-130%);
	}

	.hc-frame.good .hc-glass {
		animation: hc-sheen-sweep 900ms ease-out both;
	}

	.hc-stamp {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.8rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		top: -0.55rem;
		right: -0.55rem;
		animation: hc-stamp-pop 420ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hc-rail {
		position: relative;
		margin: 0.72rem auto 0.1rem;
		padding: 0.5rem 0.45rem 0.45rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.26rem 0 #8a5726,
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.4);
	}

	.hc-rail-peg {
		position: absolute;
		top: -0.26rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe3ad, #c58a4d);
		box-shadow: 0 0.1rem 0.16rem rgba(70, 40, 10, 0.3);
	}

	.hc-rail-peg-1 {
		left: 0.7rem;
	}

	.hc-rail-peg-2 {
		right: 0.7rem;
	}

	.hc-badges {
		gap: 0.5rem;
	}

	.hc-badge {
		gap: 0.35rem;
		padding: 0.62rem 1.05rem 0.62rem 1.85rem;
		border-radius: 999px;
		border: 2px solid #ecd3ae;
		background: linear-gradient(180deg, #fffdf7, #ffefd2);
		box-shadow:
			0 0.22rem 0 #e2c69e,
			0 0.34rem 0.5rem rgba(90, 55, 20, 0.2);
		cursor: grab;
		touch-action: none;
		min-height: 2.9rem;
	}

	@media (hover: hover) {
		.hc-badge:hover:not(:disabled) {
			transform: translateY(-0.2rem) rotate(-1deg);
			border-color: #f3c57b;
			box-shadow:
				0 0.42rem 0 #e2c69e,
				0 0.62rem 0.9rem rgba(90, 55, 20, 0.24);
		}

		.hc-badge:hover:not(:disabled) .hc-seal {
			transform: translateY(-50%) scale(1.1) rotate(12deg);
		}
	}

	.hc-badge:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(0.08rem) scale(0.98);
	}

	.hc-badge.good {
		background: linear-gradient(180deg, #fff8e2, #ffe6ad);
	}

	.hc-badge.wrong {
		background: linear-gradient(180deg, #fff1ef, #ffd9d5);
	}

	.hc-badge.hint {
		z-index: 4;
		border-color: #5fae62;
		background: linear-gradient(180deg, #f3fbef, #ffe6ad);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.34rem 0.5rem rgba(90, 55, 20, 0.2);
		animation: hc-hint-pulse 1s ease-in-out infinite;
	}

	@keyframes hc-hint-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.035);
		}
	}

	.hc-badge.dragging {
		opacity: 0.45;
		transform: scale(0.96);
	}

	.hc-seal {
		position: absolute;
		left: 0.52rem;
		top: 50%;
		width: 1rem;
		height: 1rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd77a, #f5a623 62%, #d9861f);
		box-shadow:
			inset 0 0 0 2px #fff7ec,
			0 0.1rem 0.16rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		transition: transform 180ms ease;
	}

	.hc-seal::after {
		content: '';
		position: absolute;
		inset: 27%;
		background: #fff7ec;
		clip-path: polygon(
			50% 0,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
	}

	.hc-check {
		position: absolute;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.72rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: hc-stamp-pop 380ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
		right: -0.4rem;
		top: -0.55rem;
	}

	.hc-ghost {
		border-radius: 999px;
		padding: 0.5rem 1rem 0.5rem 1.85rem;
	}

	@keyframes hc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.45rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes hc-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hc-plant-sway {
		0%,
		100% {
			transform: rotate(-2.4deg);
		}
		50% {
			transform: rotate(2.8deg);
		}
	}

	@keyframes hc-beam-breathe {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes hc-mote-float {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.35rem, -0.7rem);
			opacity: 0.9;
		}
	}

	@keyframes hc-sheen-sweep {
		0% {
			opacity: 0;
			transform: translateX(-130%);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateX(130%);
		}
	}

	@keyframes hc-stamp-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-18deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── Drag ghost ────────────────────────────────────────────────────────── */
	.dj-ghost {
		position: fixed;
		z-index: 200;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.5rem 1rem;
		border-radius: 0.95rem;
		border: 2px solid #f5a623;
		background: #fff8e2;
		color: var(--ink);
		font-weight: 800;
		font-size: 0.98rem;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.3),
			0 0 0 0.22rem rgba(245, 166, 35, 0.35);
		transform: translate(-50%, -135%) rotate(-3deg);
		pointer-events: none;
	}

	.dj-ghost-dot {
		flex: none;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd77a, #f5a623 62%, #d9861f);
		box-shadow: inset 0 0 0 2px #fff7ec;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.dj-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.dj-win-art {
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

	.dj-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.dj-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dj-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.dj-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.dj-done .win h2 {
		margin: 0 0 0.3rem;
		font-size: 1.9rem;
	}

	.dj-done .win p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.dj-ask {
			padding: 0.42rem 0.5rem 0.36rem;
		}

		.dj-prompt {
			font-size: 1.32rem;
		}

		.dj-hint {
			font-size: 0.84rem;
		}

		.dj-helper {
			font-size: 0.82rem;
		}

		.dj-stage {
			border-radius: 1.15rem;
		}

		.dj-options {
			gap: 0.35rem;
		}

		.dj-option {
			font-size: 0.84rem;
		}

		.hc-stage {
			padding: 0.35rem 0.4rem 0.6rem;
		}

		.hc-bunting i {
			width: 0.76rem;
			height: 0.84rem;
		}

		.hc-window {
			top: 0.95rem;
			right: 0.65rem;
			width: 4.5rem;
			height: 2.15rem;
			border-width: 0.2rem;
		}

		.hc-sun {
			top: 0.3rem;
			right: 0.36rem;
			width: 0.95rem;
			height: 0.95rem;
		}

		.hc-cloud {
			width: 1.5rem;
			height: 0.4rem;
		}

		.hc-cloud-1 {
			top: 0.78rem;
			left: 0.32rem;
		}

		.hc-cloud-2 {
			top: 1.5rem;
			left: 38%;
			width: 1.15rem;
			height: 0.3rem;
		}

		.hc-beam {
			display: none;
		}

		.hc-shelf {
			top: 3.7rem;
		}

		.hc-bunny {
			top: 1.05rem;
			left: 0.6rem;
			width: 2.65rem;
			height: 2.65rem;
		}

		.hc-plant {
			top: 1.86rem;
			left: 3.6rem;
			width: 1.75rem;
			height: 1.85rem;
		}

		.hc-jar {
			display: none;
		}

		.hc-board {
			margin: 4.42rem 0.1rem 0;
			padding: 0.32rem 0.32rem 0.42rem;
		}

		.hc-note {
			left: 0.45rem;
			top: 0.95rem;
			width: 2rem;
			height: 1.55rem;
			padding: 0.4rem 0.25rem 0.2rem;
			gap: 0.16rem;
		}

		.hc-note::before {
			width: 0.9rem;
			height: 0.32rem;
		}

		.hc-rosette {
			display: none;
		}

		.hc-frame {
			margin-top: 0.4rem;
			padding: 0.32rem 0.4rem 0.28rem;
			gap: 0.2rem;
		}

		.hc-scene-art {
			width: 6.1rem;
			height: 6.1rem;
		}

		.hc-rail {
			margin-top: 0.58rem;
			padding: 0.42rem 0.28rem 0.36rem;
		}

		.hc-badges {
			gap: 0.38rem;
		}

		.hc-badge {
			padding: 0.48rem 0.78rem 0.48rem 1.5rem;
			min-height: 2.75rem;
		}

		.hc-seal {
			left: 0.42rem;
			width: 0.85rem;
			height: 0.85rem;
		}

		.dj-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.dj-done .win h2 {
			font-size: 1.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.dj-wrap.reduced :global(*),
	.dj-wrap.reduced :global(*::before),
	.dj-wrap.reduced :global(*::after) {
		animation: none !important;
		transition-duration: 0s !important;
	}

	.dj-wrap.reduced .dj-burst {
		display: none !important;
	}

	.dj-wrap.reduced .dj-option.good,
	.dj-wrap.reduced .dj-option.wrong,
	.dj-wrap.reduced .dj-option.hint,
	.dj-wrap.reduced .hc-bunny.hop,
	.dj-wrap.reduced .hc-frame.good,
	.dj-wrap.reduced .hc-frame.over {
		transform: none !important;
	}

	.dj-wrap.reduced .hc-badge:hover:not(:disabled) {
		transform: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.dj-wrap :global(*),
		.dj-wrap :global(*::before),
		.dj-wrap :global(*::after) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.dj-burst {
			display: none !important;
		}

		.dj-option.good,
		.dj-option.wrong,
		.dj-option.hint,
		.hc-bunny.hop,
		.hc-frame.good,
		.hc-frame.over {
			animation: none !important;
			transform: none !important;
		}
	}
</style>
