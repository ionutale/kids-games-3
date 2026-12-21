<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Day jobs redesign, round 2 (helper board iterations).
	 * Round 1 picked A — Helper board. This round keeps the helper-board mechanic
	 * (scene in a frame above a rail of helper name badges) over the same four
	 * demo boards mirroring the level ladder (levels 1, 4, 7, 10), reusing only
	 * shared DayJobsArt (6 scenes), FruitArt (apple + watermelon), BunnyFace
	 * (face.happy) and Confetti:
	 *   A Sunny cork station (hc-)      — morning cork station, tap or drag a badge onto the frame.
	 *   B Twilight lantern board (hl-)  — dusk lantern board, tap a glowing brass tag.
	 *   C Paper-pop garden stage (hp-)  — midday paper-craft stage, tap or drag a felt button.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { JobId } from '#lib/day-jobs.js';
	import {
		DEMO_BOARDS,
		JOB_IDS,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		SCENE_IDS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		demoBoardSummary,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/day-jobs-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import DayJobsArt from '#lib/components/DayJobsArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = Array.from({ length: 9 }, (_, i) => i);
	const GARLAND = Array.from({ length: 8 }, (_, i) => i);
	const STARS = [
		{ x: 7, y: 24, s: 0.32, d: 0 },
		{ x: 16, y: 13, s: 0.24, d: 600 },
		{ x: 25, y: 31, s: 0.28, d: 1200 },
		{ x: 34, y: 14, s: 0.2, d: 300 },
		{ x: 43, y: 27, s: 0.3, d: 900 },
		{ x: 52, y: 12, s: 0.22, d: 1500 },
		{ x: 61, y: 29, s: 0.26, d: 450 },
		{ x: 70, y: 15, s: 0.2, d: 1050 },
		{ x: 78, y: 25, s: 0.3, d: 750 },
		{ x: 86, y: 12, s: 0.24, d: 200 },
		{ x: 93, y: 32, s: 0.22, d: 1350 },
		{ x: 48, y: 39, s: 0.18, d: 1650 }
	] as const;
	const LIGHTS = [
		{ d: 0 },
		{ d: 300 },
		{ d: 600 },
		{ d: 900 },
		{ d: 150 },
		{ d: 450 },
		{ d: 750 },
		{ d: 1050 },
		{ d: 250 }
	] as const;
	const [iterA, iterB, iterC] = PROTOTYPE_ITERATIONS;
	let hydrated = $state(false);

	// ── Variant (default A; ?variant= read on mount inside try/catch) ──────
	let iteration = $state<PrototypeIterationKey>('A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/day-jobs', { locale }));

	onMount(() => {
		hydrated = true;
		try {
			const requested = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(requested) && requested !== iteration) iteration = requested;
		} catch {
			// No URL access (prerender / restricted): stay on A.
		}
	});

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.dayjobs_prompt());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function jobLabel(job: JobId): string {
		if (job === 'doctor') return m.dayjobs_doctor();
		if (job === 'teacher') return m.dayjobs_teacher();
		if (job === 'firefighter') return m.dayjobs_firefighter();
		if (job === 'cook') return m.dayjobs_cook();
		if (job === 'farmer') return m.dayjobs_farmer();
		return m.dayjobs_builder();
	}

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (alive) fn();
		}, ms);
		timers.add(timer);
	}

	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	function isReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	// ── Drag state (variants A and C: tap OR drag a helper badge/button) ────
	interface DragState {
		index: number;
		label: string;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		id: number;
	}
	let drag = $state<DragState | null>(null);
	let dropOver = $state(false);
	let dropEl: HTMLElement | null = $state(null);
	let suppressClickUntil = 0;

	function overDrop(x: number, y: number): boolean {
		const rect = dropEl?.getBoundingClientRect();
		if (!rect) return false;
		return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
	}

	function dragStart(event: PointerEvent, index: number): void {
		if (!alive || done || feedback !== null || !active.drag) return;
		if (event.button !== undefined && event.button !== 0) return;
		drag = {
			index,
			label: jobLabel(current.options[index]),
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
		if (overDrop(event.clientX, event.clientY)) answer(finished.index);
	}

	function dragCancel(): void {
		drag = null;
		dropOver = false;
	}

	function optionClick(index: number): void {
		if (typeof performance !== 'undefined' && performance.now() < suppressClickUntil) return;
		answer(index);
	}

	// ── Round flow ─────────────────────────────────────────────────────────
	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongIndex = null;
		misses = 0;
		drag = null;
		dropOver = false;
		suppressClickUntil = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (!Number.isInteger(index) || index < 0 || index >= current.options.length) return;
		if (index === current.answerIndex) {
			picked = index;
			wrongIndex = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = index;
			wrongIndex = index;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
			});
		}
	}

	// ── Switcher ───────────────────────────────────────────────────────────
	function syncUrl(key: PrototypeIterationKey): void {
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// replaceState can be refused in sandboxed contexts; state still changes.
		}
	}

	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) iteration = key;
		start();
		syncUrl(key);
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ─────────────────────────────────────────────────
	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${m.dayjobs_prompt()} · ${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked #${picked + 1} ✓`
				: wrongActive && picked !== null
					? `Picked #${picked + 1} · not ${jobLabel(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="dj-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="dj-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet badgeA(option: JobId, index: number)}
	{@const chosen = correct && index === current.answerIndex}
	{@const wrong = wrongActive && index === wrongIndex}
	<button
		type="button"
		class="dj-option hc-badge"
		class:good={chosen}
		class:wrong
		class:dragging={!!drag && drag.moved && drag.index === index}
		data-index={index}
		data-job={option}
		disabled={feedback !== null}
		onpointerdown={(event) => dragStart(event, index)}
		onpointermove={dragMove}
		onpointerup={dragEnd}
		onpointercancel={dragCancel}
		onclick={() => optionClick(index)}
	>
		<span class="hc-seal" aria-hidden="true"></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}
			<span class="hc-check" aria-hidden="true">✓</span>
			{@render sparks('hc-burst')}
		{/if}
	</button>
{/snippet}

{#snippet badgeB(option: JobId, index: number)}
	{@const chosen = correct && index === current.answerIndex}
	{@const wrong = wrongActive && index === wrongIndex}
	<button
		type="button"
		class="dj-option hl-tag"
		class:good={chosen}
		class:wrong
		data-index={index}
		data-job={option}
		disabled={feedback !== null}
		onclick={() => answer(index)}
	>
		<span class="hl-bulb" aria-hidden="true"></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}
			<span class="hl-flare" aria-hidden="true">✓</span>
			{@render sparks('hl-burst')}
		{/if}
	</button>
{/snippet}

{#snippet badgeC(option: JobId, index: number)}
	{@const chosen = correct && index === current.answerIndex}
	{@const wrong = wrongActive && index === wrongIndex}
	<button
		type="button"
		class="dj-option hp-button"
		class:good={chosen}
		class:wrong
		class:dragging={!!drag && drag.moved && drag.index === index}
		data-index={index}
		data-job={option}
		disabled={feedback !== null}
		onpointerdown={(event) => dragStart(event, index)}
		onpointermove={dragMove}
		onpointerup={dragEnd}
		onpointercancel={dragCancel}
		onclick={() => optionClick(index)}
	>
		<span class="hp-peg" aria-hidden="true"></span>
		<span class="hp-stitch" aria-hidden="true"></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}
			<span class="hp-check" aria-hidden="true">✓</span>
			{@render sparks('hp-burst')}
		{/if}
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done dj-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="dj-win-art" aria-hidden="true">
			<span class="dj-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dj-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<p class="dj-done-kicker">Board 4 of 4 · {cfg.label} · {cfg.timeOfDay}</p>
		<h2>{cfg.doneTitle}</h2>
		<p class="dj-done-sub">{cfg.doneSubtitle}</p>
		<div class="dj-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Day jobs redesign round 2 (helper board iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Day jobs — helper board iterations</h1>
		<p>
			Chosen in round 1: <strong>A Helper board</strong>. Learning goal:
			<strong>
				{m.dayjobs_desc()}
			</strong>. Existing shape: a scene picture with the localized prompt
			<code>dayjobs_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>dayjobs_hint</code>
			(<strong class="proto-hint">“{m.dayjobs_hint()}”</strong>) and helper name buttons
			<code>dayjobs_doctor</code>
			… <code>dayjobs_builder</code> ({JOB_IDS.map(jobLabel).join(', ')}). Round 2 keeps the helper
			board and iterates three interaction + sticker/UI takes over the same four demo boards
			mirroring the level ladder (levels 1, 4, 7, 10), derived from
			<code>DAY_JOBS_LEVELS</code>/<code>getDayJobsLevel</code>/<code>pickRounds</code>/<code>
				SCENE_JOB
			</code>
			and validated at module load:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{demoBoardSummary(b)}{/each}.
			<strong>A {iterA.label}</strong>
			— a sunlit morning cork help station with bunting, a shelf plant and Bunny as supervisor; tap a
			wax-seal helper badge on the wooden rail or drag it onto the pinned scene frame (honey ring, spring
			hop, 6 sparks, frame glow, glass sheen, Bunny hop).
			<strong>B {iterB.label}</strong>
			— a cozy twilight help station with a crescent moon, twinkling stars, hanging paper lanterns, string
			lights and fireflies; tap a glowing brass helper tag on the dark rail to light the window frame
			(amber halo, lantern hop, 6 sparks, frame glow, Bunny hop).
			<strong>C {iterC.label}</strong>
			— a bright midday paper-craft garden stage with layered paper hills, a striped awning, butterflies
			and a felt clothesline; tap a stitched felt helper button or drag it onto the pop-up scene (stitched
			honey ring, pop ring, spring bounce, 6 sparks, stage pop, Bunny hop). Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, <code>playSfx('correct')</code>, a
			1040 ms honey-pip hold (the hold pip waits empty, fills after 140 ms and the board advances
			when the hold ends); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted, taps ignored synchronously while locked). The
			4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>DayJobsArt</code> (the six scenes), <code>FruitArt</code> (apple
			+ watermelon), <code>BunnyFace</code> (<code>face.happy</code>) and <code>Confetti</code> — existing
			shared components and art keys, no new art keys or messages in this round. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Day jobs helper board iterations">
		{#each PROTOTYPE_ITERATIONS as item (item.key)}
			<button
				class="proto-tab"
				class:active={iteration === item.key}
				type="button"
				role="tab"
				aria-selected={iteration === item.key}
				data-tab={item.key}
				onclick={() => goVariant(item.key)}
			>
				<span class="proto-tab-key">{item.key}</span>
				<span class="proto-tab-copy">
					<strong>{item.label}</strong><small>{item.tagline}</small>
				</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div class="card proto-play-card">
			{#if !done}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.dayjobs_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips dj-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip dj-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<div class="dj-ask">
					<p class="dj-prompt">{promptText}</p>
					<p class="dj-hint">{m.dayjobs_hint()}</p>
				</div>
				<p class="dj-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			<div
				class="dj-stage {active.prefix}-stage"
				data-variant={iteration}
				data-mechanic={iteration}
				data-phase={done ? 'done' : 'answer'}
				data-board={board + 1}
				data-scene={current.scene}
				data-answer={current.answerIndex}
				data-answer-job={current.answer}
				data-option-count={current.options.length}
				data-feedback={done ? '' : (feedback ?? '')}
				data-dragging={drag && drag.moved ? 'true' : 'false'}
				data-hydrated={hydrated}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if iteration === 'A'}
					<!-- ── A — Sunny cork station ───────────────────────────────── -->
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
						<BunnyFace emotion="happy" i={board} />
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
						>
							<span class="hc-view">
								<span class="dj-scene-art hc-scene-art" aria-hidden="true">
									<DayJobsArt scene={current.scene} />
								</span>
								<span class="hc-glass" aria-hidden="true"></span>
							</span>
							<span class="hc-scene-tag" data-scene={current.scene}>{current.scene}</span>
							{#if correct}<span class="hc-stamp" aria-hidden="true">✓</span>{/if}
						</div>
						<div class="hc-rail">
							<span class="hc-rail-peg hc-rail-peg-1" aria-hidden="true"></span>
							<span class="hc-rail-peg hc-rail-peg-2" aria-hidden="true"></span>
							<div class="dj-options hc-badges" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render badgeA(option, index)}
								{/each}
							</div>
						</div>
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Twilight lantern board ───────────────────────────── -->
					<div class="hl-night" aria-hidden="true">
						<span class="hl-stars">
							{#each STARS as star, index (index)}
								<i style={`left:${star.x}%; top:${star.y}%; --ss:${star.s}rem; --td:${star.d}ms;`}
								></i>
							{/each}
						</span>
						<span class="hl-moon"><i></i></span>
						<span class="hl-cloud hl-cloud-1"></span>
						<span class="hl-cloud hl-cloud-2"></span>
						<span class="hl-hill hl-hill-1"></span>
						<span class="hl-hill hl-hill-2"></span>
						<span class="hl-firefly hl-firefly-1"></span>
						<span class="hl-firefly hl-firefly-2"></span>
						<span class="hl-firefly hl-firefly-3"></span>
						<span class="hl-firefly hl-firefly-4"></span>
						<span class="hl-firefly hl-firefly-5"></span>
					</div>
					<div class="hl-lights" aria-hidden="true">
						{#each LIGHTS as bulb, index (index)}
							<i style={`--bd:${bulb.d}ms;`}></i>
						{/each}
					</div>
					<span class="hl-lantern hl-lantern-1" aria-hidden="true">
						<i class="hl-cap"></i><i class="hl-body"></i><i class="hl-tassel"></i>
					</span>
					<span class="hl-lantern hl-lantern-2" aria-hidden="true">
						<i class="hl-cap"></i><i class="hl-body"></i><i class="hl-tassel"></i>
					</span>
					<div class="hl-bunny" class:hop={correct} aria-hidden="true">
						<span class="hl-bunny-glow" aria-hidden="true"></span>
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="hl-board">
						<span class="hl-stud hl-stud-1" aria-hidden="true"></span>
						<span class="hl-stud hl-stud-2" aria-hidden="true"></span>
						<span class="hl-stud hl-stud-3" aria-hidden="true"></span>
						<span class="hl-stud hl-stud-4" aria-hidden="true"></span>
						<div class="hl-frame" class:good={correct} data-drop="scene">
							<span class="hl-frame-glow" aria-hidden="true"></span>
							<span class="hl-view">
								<span class="dj-scene-art hl-scene-art" aria-hidden="true">
									<DayJobsArt scene={current.scene} />
								</span>
								<span class="hl-glow-sheen" aria-hidden="true"></span>
							</span>
							<span class="hl-scene-tag" data-scene={current.scene}>{current.scene}</span>
							{#if correct}<span class="hl-flare" aria-hidden="true">✓</span>{/if}
						</div>
						<div class="hl-rail">
							<span class="hl-gem hl-gem-1" aria-hidden="true"></span>
							<span class="hl-gem hl-gem-2" aria-hidden="true"></span>
							<div class="dj-options hl-tags" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render badgeB(option, index)}
								{/each}
							</div>
						</div>
					</div>
				{:else}
					<!-- ── C — Paper-pop garden stage ───────────────────────────── -->
					<div class="hp-garden" aria-hidden="true">
						<span class="hp-sun"></span>
						<span class="hp-cloud hp-cloud-1"></span>
						<span class="hp-cloud hp-cloud-2"></span>
						<span class="hp-cloud hp-cloud-3"></span>
						<span class="hp-hill hp-hill-1"></span>
						<span class="hp-hill hp-hill-2"></span>
						<span class="hp-flower hp-flower-1"><i></i></span>
						<span class="hp-flower hp-flower-2"><i></i></span>
						<span class="hp-flower hp-flower-3"><i></i></span>
						<span class="hp-butterfly hp-butterfly-1"></span>
						<span class="hp-butterfly hp-butterfly-2"></span>
					</div>
					<div class="hp-garland" aria-hidden="true">
						{#each GARLAND as flag (flag)}<i></i>{/each}
					</div>
					<div class="hp-bunny" class:hop={correct} aria-hidden="true">
						<span class="hp-bunny-disc" aria-hidden="true"></span>
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="hp-card">
						<span class="hp-awning" aria-hidden="true"></span>
						<div
							class="hp-pop-stage"
							class:good={correct}
							class:over={dropOver}
							bind:this={dropEl}
							data-drop="scene"
						>
							<span class="hp-tape hp-tape-l" aria-hidden="true"></span>
							<span class="hp-tape hp-tape-r" aria-hidden="true"></span>
							<span class="dj-scene-art hp-scene-art" aria-hidden="true">
								<DayJobsArt scene={current.scene} />
							</span>
							<span class="hp-scene-tag" data-scene={current.scene}>{current.scene}</span>
							{#if correct}
								<span class="hp-pop" aria-hidden="true"></span>
								<span class="hp-stamp" aria-hidden="true">✓</span>
							{/if}
						</div>
						<div class="hp-clothesline">
							<span class="hp-rope" aria-hidden="true"></span>
							<div class="dj-options hp-buttons" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render badgeC(option, index)}
								{/each}
							</div>
						</div>
					</div>
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback dj-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Mechanic</dt>
					<dd data-state="mechanic">{active.label}</dd>
				</div>
				<div>
					<dt>Board</dt>
					<dd data-state="board">{statePanel.board}</dd>
				</div>
				<div>
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
				</div>
				<div>
					<dt>Completed</dt>
					<dd data-state="completed">{statePanel.completed}</dd>
				</div>
				<div>
					<dt>Choice</dt>
					<dd data-state="choice">{statePanel.choice}</dd>
				</div>
				<div>
					<dt>Result</dt>
					<dd data-state="result">{statePanel.result}</dd>
				</div>
				<div>
					<dt>Misses</dt>
					<dd data-state="misses">{statePanel.misses}</dd>
				</div>
			</dl>
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Day jobs">
		<h2>
			Shared art reused
			<small>
				<code>DayJobsArt</code> fills all six scenes; <code>BunnyFace</code> (<code>
					face.happy
				</code>),
				<code>FruitArt</code> (<code>fruit.apple</code> + <code>fruit.watermelon</code>) and
				<code>Confetti</code>
				fill the help scenes and win card — no new art keys or messages in this iterations round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SCENE_IDS as scene, index (scene)}
				<figure class="cue-item" data-scene={scene} data-kind="scene">
					<span class="cue-art"><DayJobsArt {scene} /></span>
					<figcaption>
						<code>{scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-kind="face" data-face="happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={6} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-kind="fruit" data-fruit="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={7} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-kind="fruit" data-fruit="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={8} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
		</div>
	</section>
</div>

{#if drag && drag.moved}
	<div
		class="dj-ghost {active.prefix}-ghost"
		style={`left:${drag.x}px; top:${drag.y}px;`}
		aria-hidden="true"
		data-drag-index={drag.index}
	>
		<span class="dj-ghost-dot" aria-hidden="true"></span>
		<span>{drag.label}</span>
	</div>
{/if}

{#if SHOW_SWITCHER}
	<div class="proto-switcher" role="group" aria-label="Prototype variant switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Previous variant"
			onclick={() => cycleVariant(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{iteration}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_ITERATIONS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					onclick={() => goVariant(item.key)}
				>
					{item.key}
				</button>
			{/each}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			aria-label="Next variant"
			onclick={() => cycleVariant(1)}
		>
			→
		</button>
	</div>
{/if}

<svelte:window onkeydown={onSwitcherKey} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 68rem;
		margin: 0 auto;
		padding-bottom: 3.8rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.2rem 0.6rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.4rem 0 0.35rem;
		font-size: 1.65rem;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.5;
		font-size: 0.93rem;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt,
	.proto-banner .proto-hint {
		color: var(--ink);
	}

	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.9rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.62rem 0.7rem;
		border-radius: 1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.4rem;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.3rem 0.7rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
		box-shadow: 0 0.14rem 0 #c9841a;
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #5b467e;
		box-shadow: 0 0.14rem 0 #35265a;
	}

	.proto-tab[data-tab='B'].active {
		border-color: #7d63a8;
		background: #f4effc;
		box-shadow: 0 0.3rem 0.8rem rgba(91, 70, 126, 0.22);
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #f2705b;
		box-shadow: 0 0.14rem 0 #c94836;
	}

	.proto-tab[data-tab='C'].active {
		border-color: #f2705b;
		background: #fff3ea;
		box-shadow: 0 0.3rem 0.8rem rgba(242, 112, 91, 0.22);
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 17.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.05rem 1.2rem 0.9rem;
		min-width: 0;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.2rem 0 0.15rem;
		text-align: center;
		font-size: 1.8rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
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

	.dj-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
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

	.dj-option:disabled {
		cursor: default;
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

	.hc-scene-tag,
	.hl-scene-tag,
	.hp-scene-tag {
		display: inline-block;
		padding: 0.08rem 0.5rem;
		border-radius: 999px;
		background: #fff7ec;
		border: 1px solid #efdcc0;
		color: #8f5a1e;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		line-height: 1.45;
		text-transform: uppercase;
	}

	.hc-bunny,
	.hl-bunny,
	.hp-bunny {
		position: absolute;
		z-index: 5;
	}

	.hc-bunny :global(svg),
	.hl-bunny :global(svg),
	.hp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		position: relative;
		z-index: 1;
	}

	.hc-bunny.hop,
	.hl-bunny.hop,
	.hp-bunny.hop {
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

	.hc-stamp,
	.hl-flare,
	.hp-stamp {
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
	}

	.hc-stamp {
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

	.hc-check,
	.hp-check {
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
	}

	.hc-check {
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

	/* ── B — Twilight lantern board (hl-) ──────────────────────────────────── */
	.hl-stage {
		background: linear-gradient(180deg, #1f1a44 0%, #342a63 34%, #5a3d7a 68%, #8a5486 100%);
		padding: 0.5rem 0.55rem 0.78rem;
		border-color: #3a2d5c;
	}

	.hl-night {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.hl-stars {
		position: absolute;
		inset: 0;
	}

	.hl-stars i {
		position: absolute;
		width: var(--ss, 0.26rem);
		height: var(--ss, 0.26rem);
		border-radius: 50%;
		background: #fff6d6;
		box-shadow: 0 0 0.4rem rgba(255, 240, 190, 0.85);
		animation: hl-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--td, 0ms);
	}

	.hl-moon {
		position: absolute;
		top: 0.95rem;
		right: 1.45rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff8d8, #ffe39a 62%, #f5c76a);
		box-shadow:
			0 0 1.6rem 0.25rem rgba(255, 220, 140, 0.55),
			inset -0.4rem -0.3rem 0 rgba(214, 168, 96, 0.35);
	}

	.hl-moon i {
		position: absolute;
		top: -0.25rem;
		right: -0.45rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: #221c48;
	}

	.hl-cloud {
		position: absolute;
		width: 4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(206, 190, 242, 0.2);
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem rgba(206, 190, 242, 0.2),
			-0.9rem 0.28rem 0 -0.28rem rgba(206, 190, 242, 0.2);
		animation: hl-cloud-drift 16s ease-in-out infinite alternate;
	}

	.hl-cloud-1 {
		top: 2.1rem;
		left: 28%;
	}

	.hl-cloud-2 {
		top: 3.2rem;
		right: 30%;
		width: 2.8rem;
		height: 0.7rem;
		animation-duration: 19s;
		animation-direction: alternate-reverse;
	}

	.hl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hl-hill-1 {
		bottom: -1.4rem;
		left: -10%;
		width: 64%;
		height: 5rem;
		background: #2a2150;
	}

	.hl-hill-2 {
		bottom: -1.6rem;
		right: -12%;
		width: 70%;
		height: 5.6rem;
		background: #241c47;
	}

	.hl-firefly {
		position: absolute;
		z-index: 3;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #fff3a6;
		box-shadow: 0 0 0.6rem 0.2rem rgba(255, 228, 120, 0.75);
		animation: hl-firefly 6s ease-in-out infinite;
	}

	.hl-firefly-1 {
		left: 20%;
		top: 44%;
	}

	.hl-firefly-2 {
		left: 76%;
		top: 38%;
		animation-delay: -1.4s;
	}

	.hl-firefly-3 {
		left: 58%;
		top: 13%;
		animation-delay: -2.6s;
	}

	.hl-firefly-4 {
		left: 7%;
		top: 68%;
		animation-delay: -3.4s;
	}

	.hl-firefly-5 {
		left: 89%;
		top: 58%;
		animation-delay: -4.1s;
		animation-duration: 7.2s;
	}

	.hl-lights {
		position: absolute;
		top: 0.12rem;
		left: 2%;
		right: 2%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 0 0.25rem;
		pointer-events: none;
	}

	.hl-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.38rem;
		height: 2px;
		background: linear-gradient(
			90deg,
			rgba(255, 230, 190, 0),
			rgba(255, 230, 190, 0.55) 12%,
			rgba(255, 230, 190, 0.55) 88%,
			rgba(255, 230, 190, 0)
		);
	}

	.hl-lights i {
		position: relative;
		width: 0.5rem;
		height: 0.62rem;
		margin-top: 0.56rem;
		border-radius: 45% 45% 50% 50%;
		background: radial-gradient(circle at 40% 30%, #fff6cf, #ffcf6e 60%, #e89a2e);
		box-shadow: 0 0 0.55rem 0.16rem rgba(255, 200, 90, 0.65);
		animation: hl-bulb-glow 2.6s ease-in-out infinite alternate;
		animation-delay: var(--bd, 0ms);
	}

	.hl-lantern {
		position: absolute;
		top: 1.05rem;
		left: 5.2rem;
		z-index: 5;
		width: 1.55rem;
		height: 2.35rem;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: hl-lantern-sway 4.2s ease-in-out infinite;
	}

	.hl-lantern-2 {
		left: auto;
		right: 6.1rem;
		top: 0.95rem;
		width: 1.4rem;
		height: 2.05rem;
		animation-delay: -1.6s;
	}

	.hl-lantern .hl-cap {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.62rem;
		height: 0.24rem;
		transform: translateX(-50%);
		border-radius: 0.12rem;
		background: #c99a4b;
	}

	.hl-lantern .hl-body {
		position: absolute;
		top: 0.2rem;
		left: 0;
		right: 0;
		bottom: 0.45rem;
		border-radius: 44% 44% 46% 46% / 34% 34% 58% 58%;
		background: radial-gradient(
			circle at 50% 42%,
			#fff7cf 0 18%,
			#ffd97e 46%,
			#f0a63c 78%,
			#c97b26 100%
		);
		box-shadow:
			0 0 1.1rem 0.22rem rgba(255, 200, 96, 0.55),
			inset 0 0 0 1px rgba(255, 240, 200, 0.5);
		overflow: hidden;
	}

	.hl-lantern .hl-body::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 0.26rem,
			rgba(150, 85, 25, 0.2) 0.26rem 0.3rem
		);
	}

	.hl-lantern .hl-tassel {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 2px;
		height: 0.5rem;
		transform: translateX(-50%);
		background: #e9b25a;
		box-shadow: 0 0 0.2rem rgba(255, 200, 100, 0.6);
	}

	.hl-bunny {
		top: 1.42rem;
		left: 1rem;
		width: 3.05rem;
		height: 3.05rem;
	}

	.hl-bunny-glow {
		position: absolute;
		inset: 8%;
		z-index: 0;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 130, 0.6), transparent 70%);
		filter: blur(0.22rem);
		pointer-events: none;
	}

	.hl-board {
		position: relative;
		z-index: 2;
		margin: 5.15rem 0.45rem 0;
		padding: 0.45rem 0.55rem 0.62rem;
		border-radius: 1.2rem;
		border: 2px solid #5b467e;
		background:
			radial-gradient(circle at 50% 34%, rgba(255, 214, 130, 0.3), transparent 56%),
			linear-gradient(180deg, #3d2e5e, #2a2047);
		box-shadow:
			0 0.35rem 0 #191331,
			0 0.72rem 1.15rem rgba(8, 6, 24, 0.5),
			inset 0 0.12rem 0 rgba(255, 232, 190, 0.16);
	}

	.hl-stud {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7b0, #c99a4b 62%, #8a6528);
		box-shadow: 0 0.08rem 0.14rem rgba(8, 6, 22, 0.5);
		z-index: 4;
	}

	.hl-stud-1 {
		top: 0.42rem;
		left: 0.45rem;
	}

	.hl-stud-2 {
		top: 0.42rem;
		right: 0.45rem;
	}

	.hl-stud-3 {
		bottom: 0.46rem;
		left: 0.45rem;
	}

	.hl-stud-4 {
		bottom: 0.46rem;
		right: 0.45rem;
	}

	.hl-frame {
		position: relative;
		margin: 0.48rem auto 0;
		width: fit-content;
		max-width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1.05rem;
		background: linear-gradient(180deg, #6d4a63, #3e2a47);
		border: 2px solid #c99a4b;
		box-shadow:
			0 0.28rem 0 #190f2b,
			inset 0 0.12rem 0 rgba(255, 238, 205, 0.22),
			inset 0 0 0 0.18rem rgba(61, 40, 72, 0.6);
		transition:
			box-shadow 220ms ease,
			background 220ms ease,
			transform 180ms ease,
			border-color 220ms ease;
	}

	.hl-frame.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #ffdf9a, #f0ac3c);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(255, 207, 110, 0.4),
			0 0 1.7rem 0.4rem rgba(255, 190, 80, 0.6),
			0 0.28rem 0 #190f2b;
		transform: scale(1.04);
	}

	.hl-frame-glow {
		position: absolute;
		inset: -0.55rem;
		z-index: 0;
		border-radius: 1.3rem;
		background: radial-gradient(circle, rgba(255, 214, 130, 0.7), transparent 72%);
		opacity: 0;
		pointer-events: none;
	}

	.hl-frame.good .hl-frame-glow {
		opacity: 1;
	}

	.hl-view {
		position: relative;
		display: block;
		z-index: 1;
		border-radius: 0.7rem;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 1px rgba(255, 240, 210, 0.3),
			0 0.1rem 0.35rem rgba(0, 0, 0, 0.35);
	}

	.hl-scene-art {
		width: 8.4rem;
		height: 8.4rem;
		padding: 0.2rem;
		border-radius: 0.7rem;
		background: #fbf3e3;
	}

	.hl-frame.good .hl-scene-art {
		background: #f1fbe7;
	}

	.hl-glow-sheen {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(circle at 50% 45%, rgba(255, 230, 160, 0.55), transparent 68%);
		opacity: 0;
	}

	.hl-frame.good .hl-glow-sheen {
		opacity: 1;
		animation: hl-sheen-glow 1s ease-in-out infinite alternate;
	}

	.hl-scene-tag {
		position: relative;
		z-index: 1;
		background: linear-gradient(180deg, #f4d28c, #c99a4b);
		border-color: #8a6528;
		color: #35233f;
	}

	.hl-flare {
		top: -0.6rem;
		right: -0.55rem;
		border-color: #fff6dc;
		animation: hl-flare-pop 420ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hl-rail {
		position: relative;
		margin: 0.78rem auto 0.1rem;
		padding: 0.52rem 0.48rem 0.46rem;
		border-radius: 0.95rem;
		background: linear-gradient(180deg, #4d3866, #2e2248);
		box-shadow:
			0 0.28rem 0 #17102c,
			inset 0 0.12rem 0 rgba(255, 224, 170, 0.22),
			inset 0 0 0 1px rgba(201, 154, 75, 0.35);
	}

	.hl-gem {
		position: absolute;
		top: 50%;
		width: 0.36rem;
		height: 0.36rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe7b0, #c99a4b 62%, #8a6528);
	}

	.hl-gem-1 {
		left: 0.38rem;
	}

	.hl-gem-2 {
		right: 0.38rem;
	}

	.hl-tags {
		gap: 0.5rem;
	}

	.hl-tag {
		gap: 0.35rem;
		padding: 0.62rem 1.05rem 0.62rem 1.95rem;
		border-radius: 0.95rem;
		border: 2px solid #8068a3;
		background: linear-gradient(180deg, #5e4a86, #3c2e60);
		color: #fff3d6;
		box-shadow:
			0 0.22rem 0 #1f163c,
			0 0.36rem 0.55rem rgba(8, 6, 25, 0.42),
			inset 0 0.1rem 0 rgba(255, 235, 200, 0.22);
		cursor: pointer;
		min-height: 2.9rem;
	}

	.hl-tag:hover:not(:disabled) {
		transform: translateY(-0.2rem);
		border-color: #ffcf6e;
		background: linear-gradient(180deg, #70599c, #4b3975);
		box-shadow:
			0 0 0 0.18rem rgba(255, 207, 110, 0.4),
			0 0.52rem 0.9rem rgba(255, 180, 80, 0.26),
			0 0.22rem 0 #1f163c;
	}

	.hl-tag:active:not(:disabled) {
		transform: translateY(0.08rem) scale(0.98);
	}

	.hl-bulb {
		position: absolute;
		left: 0.58rem;
		top: 50%;
		width: 1.05rem;
		height: 1.05rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6cf, #ffcf6e 55%, #e89a2e);
		box-shadow:
			0 0 0.6rem 0.15rem rgba(255, 200, 90, 0.65),
			inset 0 0 0 2px rgba(255, 246, 214, 0.5);
		pointer-events: none;
		animation: hl-bulb-glow 2.6s ease-in-out infinite alternate;
	}

	.hl-tag.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff1c4, #ffd27a);
		color: #4a2b12;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(255, 207, 110, 0.38),
			0 0 1.5rem 0.35rem rgba(255, 190, 80, 0.55);
	}

	.hl-tag.good .hl-bulb {
		box-shadow:
			0 0 0.9rem 0.3rem rgba(255, 224, 140, 0.95),
			inset 0 0 0 2px #fffdf2;
		animation: none;
	}

	.hl-tag.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffd9d2, #f2a49c);
		color: #6d1f1a;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.32),
			0 0 1.1rem 0.2rem rgba(228, 87, 79, 0.45);
	}

	.hl-flare {
		right: -0.4rem;
		top: -0.55rem;
	}

	@keyframes hl-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes hl-bulb-glow {
		from {
			filter: brightness(0.92);
		}
		to {
			filter: brightness(1.14);
		}
	}

	@keyframes hl-lantern-sway {
		0%,
		100% {
			transform: rotate(-3.5deg);
		}
		50% {
			transform: rotate(3.5deg);
		}
	}

	@keyframes hl-firefly {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.25;
		}
		30% {
			transform: translate(0.5rem, -0.6rem);
			opacity: 1;
		}
		65% {
			transform: translate(-0.35rem, -1.05rem);
			opacity: 0.6;
		}
	}

	@keyframes hl-cloud-drift {
		from {
			transform: translateX(-0.8rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes hl-sheen-glow {
		from {
			opacity: 0.55;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes hl-flare-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-18deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── C — Paper-pop garden stage (hp-) ──────────────────────────────────── */
	.hp-stage {
		background: linear-gradient(
			180deg,
			#8fd3f4 0%,
			#cdeeff 34%,
			#e8f8df 56%,
			#c4eb9f 80%,
			#a9dd87 100%
		);
		padding: 0.5rem 0.55rem 0.75rem;
	}

	.hp-garden {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.hp-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.35rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: repeating-conic-gradient(from 0deg, #ffd45e 0deg 15deg, #ffe9a6 15deg 30deg);
		box-shadow: 0 0 1.3rem rgba(255, 210, 90, 0.55);
		animation: hp-sun-spin 26s linear infinite;
	}

	.hp-sun::after {
		content: '';
		position: absolute;
		inset: 22%;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff8cf, #ffd45e 70%);
		box-shadow: 0 0 0 2px rgba(255, 249, 224, 0.7);
	}

	.hp-cloud {
		position: absolute;
		width: 3rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			0.95rem 0.26rem 0 -0.18rem #ffffff,
			-0.8rem 0.24rem 0 -0.24rem #ffffff;
		animation: hp-cloud-drift 12s ease-in-out infinite alternate;
	}

	.hp-cloud-1 {
		top: 1.25rem;
		left: 28%;
	}

	.hp-cloud-2 {
		top: 2.4rem;
		right: 30%;
		width: 2.3rem;
		height: 0.68rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.hp-cloud-3 {
		top: 1.1rem;
		left: 56%;
		width: 1.8rem;
		height: 0.54rem;
		animation-duration: 17s;
	}

	.hp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hp-hill-1 {
		top: 3.9rem;
		left: -10%;
		width: 62%;
		height: 4.6rem;
		background: #b4e38f;
	}

	.hp-hill-2 {
		top: 3.55rem;
		right: -12%;
		width: 68%;
		height: 5rem;
		background: #96d47a;
	}

	.hp-flower {
		position: absolute;
		z-index: 4;
		width: 0.72rem;
		height: 1.55rem;
		transform-origin: 50% 100%;
		animation: hp-flower-sway 3.6s ease-in-out infinite;
	}

	.hp-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 3px;
		height: 100%;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #4f9e5a;
	}

	.hp-flower i {
		position: absolute;
		top: 0;
		left: 50%;
		width: 0.72rem;
		height: 0.72rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 46% 46%;
		background: #f2705b;
		box-shadow:
			inset 0 -0.12rem 0 rgba(180, 60, 45, 0.3),
			0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.hp-flower-1 {
		left: 1rem;
		bottom: 0.42rem;
	}

	.hp-flower-2 {
		right: 1.2rem;
		bottom: 0.52rem;
		animation-delay: -1.2s;
	}

	.hp-flower-2 i {
		background: #ffd45e;
		box-shadow:
			inset 0 -0.12rem 0 rgba(190, 140, 30, 0.3),
			0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.hp-flower-3 {
		left: 3rem;
		bottom: 0.3rem;
		height: 1.25rem;
		animation-delay: -2.3s;
	}

	.hp-flower-3 i {
		width: 0.6rem;
		height: 0.6rem;
		background: #f4a3a3;
	}

	.hp-butterfly {
		position: absolute;
		z-index: 3;
		width: 1rem;
		height: 0.75rem;
		animation: hp-butterfly 3.2s ease-in-out infinite;
	}

	.hp-butterfly-1 {
		top: 2.35rem;
		left: 30%;
	}

	.hp-butterfly-2 {
		top: 1.35rem;
		left: 62%;
		animation-delay: -1.2s;
		animation-duration: 3.8s;
	}

	.hp-butterfly::before,
	.hp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.58rem;
		height: 0.7rem;
		border-radius: 62% 62% 48% 48%;
		background: #f2705b;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.4);
	}

	.hp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd45e;
	}

	.hp-garland {
		position: absolute;
		top: 0.14rem;
		left: 2%;
		right: 2%;
		z-index: 6;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.hp-garland::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.08rem;
		height: 2px;
		background: #b98a5a;
	}

	.hp-garland i {
		position: relative;
		width: 0.95rem;
		height: 1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f2705b;
		transform-origin: 50% 0;
		animation: hp-flag-wave 2.9s ease-in-out infinite;
	}

	.hp-garland i:nth-child(2n) {
		background: #ffd45e;
		animation-delay: -0.4s;
	}

	.hp-garland i:nth-child(3n) {
		background: #5aa9e6;
		animation-delay: -1s;
	}

	.hp-garland i:nth-child(4n) {
		background: #6aa84f;
		animation-delay: -1.6s;
	}

	.hp-bunny {
		top: 1.22rem;
		left: 0.95rem;
		width: 3.1rem;
		height: 3.1rem;
	}

	.hp-bunny-disc {
		position: absolute;
		inset: -0.22rem;
		z-index: 0;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow:
			0 0.2rem 0 #e2c69e,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.18);
	}

	.hp-card {
		position: relative;
		z-index: 2;
		margin: 4.9rem 0.4rem 0;
		padding: 0.9rem 0.55rem 0.6rem;
		border-radius: 1.2rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fff9ec, #ffefd4);
		box-shadow:
			0 0.34rem 0 #c58a4d,
			0 0.66rem 0.95rem rgba(90, 55, 20, 0.2);
	}

	.hp-awning {
		position: absolute;
		top: -0.62rem;
		left: 0.75rem;
		right: 0.75rem;
		height: 1.02rem;
		border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		border: 1.5px solid #e6cba4;
		background: repeating-linear-gradient(90deg, #f2705b 0 0.72rem, #fff7ea 0.72rem 1.44rem);
		box-shadow:
			0 0.2rem 0 rgba(90, 55, 20, 0.2),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.4);
	}

	.hp-pop-stage {
		position: relative;
		margin: 0.4rem auto 0;
		width: fit-content;
		max-width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1.05rem;
		border: 3px dashed #c58a4d;
		background: linear-gradient(180deg, #fffefa, #fff8ea);
		box-shadow:
			inset 0 0.12rem 0.35rem rgba(140, 90, 20, 0.14),
			0 0.18rem 0 #e6cba4;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease,
			transform 180ms ease;
	}

	.hp-pop-stage.over {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #fff0cf);
		box-shadow:
			inset 0 0.12rem 0.35rem rgba(140, 90, 20, 0.12),
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0 1.35rem 0.28rem rgba(245, 166, 35, 0.45);
		transform: scale(1.03) rotate(-0.6deg);
	}

	.hp-pop-stage.good {
		border-style: solid;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e2, #ffe7b2);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.5),
			inset 0 0.14rem 0.35rem rgba(140, 90, 20, 0.12);
		animation: hp-stage-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hp-scene-art {
		position: relative;
		z-index: 1;
		width: 8.3rem;
		height: 8.3rem;
		padding: 0.22rem;
		border-radius: 0.75rem;
		background: #fbf3e3;
		box-shadow: inset 0 0.12rem 0.35rem rgba(120, 80, 30, 0.14);
	}

	.hp-pop-stage.good .hp-scene-art {
		background: #f1fbe7;
	}

	.hp-tape {
		position: absolute;
		z-index: 3;
		top: -0.36rem;
		width: 1.35rem;
		height: 0.55rem;
		background: rgba(255, 214, 120, 0.78);
		border-left: 1px dashed rgba(160, 110, 40, 0.35);
		border-right: 1px dashed rgba(160, 110, 40, 0.35);
		box-shadow: 0 0.08rem 0.15rem rgba(90, 55, 20, 0.15);
	}

	.hp-tape-l {
		left: 0.7rem;
		transform: rotate(-9deg);
	}

	.hp-tape-r {
		right: 0.7rem;
		transform: rotate(8deg);
	}

	.hp-pop {
		position: absolute;
		inset: -0.4rem;
		z-index: 0;
		border-radius: 1.3rem;
		border: 3px solid rgba(245, 166, 35, 0.75);
		pointer-events: none;
		animation: hp-pop-ring 620ms ease-out both;
	}

	.hp-stamp {
		top: -0.62rem;
		right: -0.62rem;
		animation: hc-stamp-pop 420ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hp-clothesline {
		position: relative;
		margin: 0.85rem auto 0.05rem;
		padding: 0.85rem 0.35rem 0.35rem;
		max-width: 36rem;
	}

	.hp-rope {
		position: absolute;
		top: 0.42rem;
		left: 2%;
		right: 2%;
		height: 3px;
		border-radius: 999px;
		background: linear-gradient(90deg, #b97c42, #e0b07a 30%, #e0b07a 70%, #b97c42);
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.4),
			0 -1px 0 rgba(120, 80, 40, 0.25);
	}

	.hp-buttons {
		gap: 0.95rem 0.65rem;
	}

	.hp-button {
		gap: 0.35rem;
		padding: 0.62rem 1.05rem;
		border-radius: 1rem;
		border: 2px solid #f0dcc0;
		background: linear-gradient(180deg, #fffaf0, #ffeed4);
		box-shadow:
			0 0.24rem 0 #e2c69e,
			0 0.38rem 0.55rem rgba(90, 55, 20, 0.2);
		cursor: grab;
		touch-action: none;
		min-height: 2.95rem;
	}

	.hp-stitch {
		position: absolute;
		inset: 0.22rem;
		border-radius: 0.8rem;
		border: 1.5px dashed #e2b784;
		pointer-events: none;
		transition: border-color 180ms ease;
	}

	.hp-peg {
		position: absolute;
		top: -0.72rem;
		left: 50%;
		z-index: 2;
		width: 0.32rem;
		height: 0.72rem;
		transform: translateX(-50%);
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #f0b85c, #c58a4d);
		box-shadow:
			0 2px 2px rgba(90, 55, 20, 0.25),
			inset 0 0.2rem 0 #fff3d6;
		pointer-events: none;
	}

	.hp-button:hover:not(:disabled) {
		transform: translateY(-0.22rem) rotate(-1.5deg);
		border-color: #f3c57b;
		box-shadow:
			0 0.46rem 0 #e2c69e,
			0 0.66rem 0.9rem rgba(90, 55, 20, 0.24);
	}

	.hp-button:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(0.08rem) scale(0.98);
	}

	.hp-button.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e2, #ffe6ad);
	}

	.hp-button.good .hp-stitch {
		border-color: #f5a623;
	}

	.hp-button.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #ffd9d5);
	}

	.hp-button.wrong .hp-stitch {
		border-color: #e4574f;
	}

	.hp-button.dragging {
		opacity: 0.45;
		transform: scale(0.95);
	}

	.hp-check {
		right: -0.35rem;
		top: -0.55rem;
	}

	.hp-ghost {
		border-radius: 1rem;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9c4);
	}

	@keyframes hp-sun-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes hp-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hp-flag-wave {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hp-butterfly {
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

	@keyframes hp-flower-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hp-stage-pop {
		0% {
			transform: scale(1);
		}
		42% {
			transform: scale(1.07) rotate(-1deg);
		}
		72% {
			transform: scale(0.99) rotate(0.5deg);
		}
		100% {
			transform: scale(1.03);
		}
	}

	@keyframes hp-pop-ring {
		0% {
			opacity: 0.9;
			transform: scale(0.92);
		}
		100% {
			opacity: 0;
			transform: scale(1.22);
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
	.proto-done {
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

	.dj-done-kicker {
		margin: 0 0 0.25rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.9rem 0.95rem;
		border-radius: 1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		font-size: 1rem;
	}

	.proto-state dl {
		margin: 0;
		display: grid;
		gap: 0.32rem;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.8rem;
		border-bottom: 1px dashed #f0e2cc;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
		flex: none;
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1rem;
		padding: 1rem 1.1rem 1.05rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-tray h2 {
		margin: 0 0 0.65rem;
		font-size: 1.05rem;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.45rem;
	}

	.proto-tray h2 small {
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.03rem 0.25rem;
		border-radius: 0.25rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		min-height: 0;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		overflow: hidden;
	}

	.cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		pointer-events: none;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.62rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	/* ── Dev switcher ──────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: #f5a623;
		color: #2c2420;
		outline: none;
	}

	.proto-switcher-label {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 56rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 36rem) {
		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.64rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.75rem 0.8rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.dj-ask {
			padding: 0.42rem 0.5rem 0.36rem;
		}

		.dj-prompt {
			font-size: 1.32rem;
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

		/* A mobile */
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

		/* B mobile */
		.hl-stage {
			padding: 0.35rem 0.4rem 0.6rem;
		}

		.hl-moon {
			top: 0.8rem;
			right: 0.75rem;
			width: 2rem;
			height: 2rem;
		}

		.hl-moon i {
			width: 1.7rem;
			height: 1.7rem;
			top: -0.2rem;
			right: -0.32rem;
		}

		.hl-lights i {
			width: 0.4rem;
			height: 0.5rem;
			margin-top: 0.5rem;
		}

		.hl-lantern {
			top: 0.95rem;
			width: 1.25rem;
			height: 1.95rem;
		}

		.hl-lantern-1 {
			left: 3.6rem;
		}

		.hl-lantern-2 {
			left: auto;
			right: 4.2rem;
			top: 0.88rem;
			width: 1.1rem;
			height: 1.7rem;
		}

		.hl-bunny {
			top: 1.32rem;
			left: 0.72rem;
			width: 2.65rem;
			height: 2.65rem;
		}

		.hl-board {
			margin: 4.52rem 0.1rem 0;
			padding: 0.34rem 0.34rem 0.44rem;
		}

		.hl-frame {
			margin-top: 0.42rem;
			padding: 0.34rem 0.42rem 0.3rem;
			gap: 0.2rem;
		}

		.hl-scene-art {
			width: 6.1rem;
			height: 6.1rem;
		}

		.hl-rail {
			margin-top: 0.62rem;
			padding: 0.44rem 0.3rem 0.38rem;
		}

		.hl-tags {
			gap: 0.38rem;
		}

		.hl-tag {
			padding: 0.48rem 0.78rem 0.48rem 1.6rem;
			min-height: 2.75rem;
		}

		.hl-bulb {
			left: 0.44rem;
			width: 0.86rem;
			height: 0.86rem;
		}

		/* C mobile */
		.hp-stage {
			padding: 0.35rem 0.4rem 0.6rem;
		}

		.hp-sun {
			top: 0.7rem;
			right: 0.8rem;
			width: 2rem;
			height: 2rem;
		}

		.hp-cloud-1 {
			top: 1.1rem;
			left: 30%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.hp-cloud-2 {
			top: 2.05rem;
			right: 32%;
			width: 1.7rem;
			height: 0.48rem;
		}

		.hp-cloud-3 {
			display: none;
		}

		.hp-garland i {
			width: 0.72rem;
			height: 0.8rem;
		}

		.hp-bunny {
			top: 1.05rem;
			left: 0.68rem;
			width: 2.65rem;
			height: 2.65rem;
		}

		.hp-butterfly-1 {
			top: 2rem;
			left: 33%;
		}

		.hp-butterfly-2 {
			top: 1.2rem;
			left: 62%;
		}

		.hp-hill-1 {
			top: 3.4rem;
			height: 4rem;
		}

		.hp-hill-2 {
			top: 3.1rem;
			height: 4.3rem;
		}

		.hp-card {
			margin: 4.45rem 0.1rem 0;
			padding: 0.76rem 0.3rem 0.5rem;
		}

		.hp-awning {
			top: -0.52rem;
			left: 0.55rem;
			right: 0.55rem;
			height: 0.82rem;
		}

		.hp-pop-stage {
			margin-top: 0.32rem;
			padding: 0.38rem 0.45rem 0.34rem;
			gap: 0.2rem;
		}

		.hp-scene-art {
			width: 6.1rem;
			height: 6.1rem;
		}

		.hp-clothesline {
			margin-top: 0.72rem;
			padding: 0.74rem 0.15rem 0.2rem;
		}

		.hp-buttons {
			gap: 0.8rem 0.42rem;
		}

		.hp-button {
			padding: 0.48rem 0.74rem;
			min-height: 2.75rem;
		}

		.hp-stitch {
			inset: 0.18rem;
		}

		.hp-peg {
			top: -0.62rem;
			height: 0.62rem;
		}

		.dj-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}

		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-bob-btn),
		.hc-sun,
		.hc-cloud,
		.hc-beam,
		.hc-mote,
		.hc-bunting i,
		.hc-plant,
		.hc-glass,
		.hc-stamp,
		.hc-check,
		.hl-stars i,
		.hl-lights i,
		.hl-cloud,
		.hl-firefly,
		.hl-lantern,
		.hl-bulb,
		.hl-frame-glow,
		.hl-glow-sheen,
		.hl-flare,
		.hp-sun,
		.hp-cloud,
		.hp-garland i,
		.hp-butterfly,
		.hp-flower,
		.hp-pop-stage.good,
		.hp-pop,
		.hp-stamp,
		.hp-check,
		.hc-bunny.hop,
		.hl-bunny.hop,
		.hp-bunny.hop,
		.dj-option.good,
		.dj-option.wrong,
		.dj-burst,
		.dj-spark,
		.dj-win-art,
		.dj-win-cue :global(svg) {
			animation: none !important;
		}

		.dj-burst {
			display: none !important;
		}

		.dj-option.good,
		.dj-option.wrong,
		.hc-bunny.hop,
		.hl-bunny.hop,
		.hp-bunny.hop,
		.hc-frame.good,
		.hc-frame.over,
		.hl-frame.good,
		.hp-pop-stage.good,
		.hp-pop-stage.over {
			transform: none !important;
		}

		.hc-badge:hover:not(:disabled),
		.hp-button:hover:not(:disabled),
		.hl-tag:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
