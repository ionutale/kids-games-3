<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Day jobs redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared DayJobsArt (6 scenes),
	 * FruitArt (apple + watermelon), BunnyFace (face.happy) and Confetti:
	 *   A Helper board (hb-)    — cork help station, wooden frame, badge rail.
	 *   B Helper delivery (hd-) — porch drop pad, drag or tap helper tokens.
	 *   C Helper ring (hr-)     — garden medallion with helper badges around it.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { JobId } from '#lib/day-jobs.js';
	import {
		DEMO_BOARDS,
		JOB_IDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SCENE_IDS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		demoBoardSummary,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	let hydrated = $state(false);

	// ── Variant (default A; ?variant= read on mount inside try/catch) ──────
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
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

	// ── Shared round state (all three mechanics use the same four demo boards) ─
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
	const topCount = $derived(Math.ceil(current.options.length / 2));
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

	// ── Drag state (variant B helper delivery) ─────────────────────────────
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
	let dropPadEl: HTMLElement | null = $state(null);
	let suppressClickUntil = 0;

	function overDrop(x: number, y: number): boolean {
		const rect = dropPadEl?.getBoundingClientRect();
		if (!rect) return false;
		return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
	}

	function dragStart(event: PointerEvent, index: number): void {
		if (!alive || done || feedback !== null) return;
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

	function tokenClick(index: number): void {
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
	function syncUrl(key: PrototypeMechanicKey): void {
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// replaceState can be refused in sandboxed contexts; state still changes.
		}
	}

	function goVariant(key: PrototypeMechanicKey): void {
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
		class="dj-option hb-badge"
		class:good={chosen}
		class:wrong
		data-index={index}
		data-job={option}
		disabled={feedback !== null}
		onclick={() => answer(index)}
	>
		<span class="hb-clip" aria-hidden="true"></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}{@render sparks('hb-burst')}{/if}
	</button>
{/snippet}

{#snippet tokenB(option: JobId, index: number)}
	{@const chosen = correct && index === current.answerIndex}
	{@const wrong = wrongActive && index === wrongIndex}
	<button
		type="button"
		class="dj-option hd-token"
		class:good={chosen}
		class:wrong
		data-index={index}
		data-job={option}
		disabled={feedback !== null}
		onpointerdown={(event) => dragStart(event, index)}
		onpointermove={dragMove}
		onpointerup={dragEnd}
		onpointercancel={dragCancel}
		onclick={() => tokenClick(index)}
	>
		<span class="hd-grip" aria-hidden="true"><i></i><i></i><i></i></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}
			<span class="hd-arrow" data-arrow="drop" aria-hidden="true">↓</span>
			{@render sparks('hd-burst')}
		{/if}
	</button>
{/snippet}

{#snippet badgeC(option: JobId, index: number, ring: 'top' | 'bottom')}
	{@const chosen = correct && index === current.answerIndex}
	{@const wrong = wrongActive && index === wrongIndex}
	<button
		type="button"
		class="dj-option hr-badge"
		class:good={chosen}
		class:wrong
		data-index={index}
		data-job={option}
		data-ring={ring}
		disabled={feedback !== null}
		onclick={() => answer(index)}
	>
		<span class="hr-bead" aria-hidden="true"></span>
		<span class="dj-option-label">{jobLabel(option)}</span>
		{#if chosen}
			<span class="hr-dir" data-dir={ring === 'top' ? 'down' : 'up'} aria-hidden="true">
				{ring === 'top' ? '↓' : '↑'}
			</span>
			{@render sparks('hr-burst')}
		{/if}
	</button>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done dj-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="dj-win-art" aria-hidden="true">
			<span class="dj-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="dj-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="dj-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Day jobs redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Day jobs — mechanics</h1>
		<p>
			Learning goal: <strong>{m.dayjobs_desc()}</strong> Existing shape: a scene picture with the
			localized prompt <code>dayjobs_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>), hint
			<code>dayjobs_hint</code> (<strong class="proto-hint">“{m.dayjobs_hint()}”</strong>) and
			helper name buttons <code>dayjobs_doctor</code> … <code>dayjobs_builder</code> ({JOB_IDS.map(
				jobLabel
			).join(', ')}).
			<code>DAY_JOBS_LEVELS</code> sets the scene pool and <code>optionCount</code>;
			<code>pickRounds</code>
			deals <code>DAY_JOBS_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) rounds per level, each a single step (one scene → one helper). This round
			prototypes three genuinely different mechanics over the same four demo boards mirroring the
			level ladder (levels 1, 4, 7, 10) and validated against <code>DAY_JOBS_LEVELS</code>/<code>
				getDayJobsLevel
			</code>/<code>pickRounds</code>/<code>SCENE_JOB</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{demoBoardSummary(b)}{/each}.
			<strong>A Helper board</strong>
			— a sunny help station with a cork board, bunting, a shelf plant and the shared Bunny as supervisor;
			the scene sits in a wooden frame above a wooden rail of helper name badges. Tap the helper: a honey
			ring closes round the badge, it hops, 6 sparks fly, the frame glows and Bunny hops.
			<strong>B Helper delivery</strong>
			— a sunny street with a help-needed porch, a dashed drop pad holding the scene and the shared Bunny
			as dispatcher; helper tokens wait on the dispatch tray. Drag the right token onto the drop pad (or
			tap the helper): the token docks with a honey ring, 6 sparks, the pad glows and Bunny hops.
			<strong>C Helper ring</strong>
			— a sunny garden with the shared Bunny as gardener; the scene sits in a honey medallion with helper
			badges in a dashed ring above and below it. Tap the helper: honey ring, inward arrow, 6 sparks,
			medallion glow and Bunny hop. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, <code>playSfx('correct')</code>, a
			1040 ms honey-pip hold (the hold pip waits empty, fills after 140 ms and the board advances
			when the hold ends); every wrong answer gives localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted, taps ignored synchronously while locked). The
			4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play
			again. Shared art only: <code>DayJobsArt</code>
			(the six scenes), <code>FruitArt</code> (apple + watermelon), <code>BunnyFace</code> (<code>
				face.happy
			</code>) and <code>Confetti</code> — existing shared components and art keys, no new art keys or
			messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Day jobs mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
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
				<p class="dj-prompt">{promptText}</p>
				<p class="dj-hint">{m.dayjobs_hint()}</p>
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
					<!-- ── A — Helper board ─────────────────────────────────────── -->
					<div class="hb-room" aria-hidden="true">
						<span class="hb-sun"></span>
						<span class="hb-cloud hb-cloud-1"></span>
						<span class="hb-cloud hb-cloud-2"></span>
					</div>
					<div class="hb-bunting" aria-hidden="true">
						{#each BUNTING as flag (flag)}<i></i>{/each}
					</div>
					<div class="hb-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="hb-plant" aria-hidden="true">
						<span class="hb-pot"></span>
						<span class="hb-leaf hb-leaf-1"></span>
						<span class="hb-leaf hb-leaf-2"></span>
						<span class="hb-leaf hb-leaf-3"></span>
					</div>
					<div class="hb-board">
						<span class="hb-pin" aria-hidden="true"></span>
						<div class="hb-frame" class:good={correct}>
							<span class="dj-scene-art hb-scene-art" aria-hidden="true">
								<DayJobsArt scene={current.scene} />
							</span>
							<span class="hb-scene-tag" data-scene={current.scene}>{current.scene}</span>
						</div>
						<div class="hb-rail">
							<div class="dj-options hb-badges" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@render badgeA(option, index)}
								{/each}
							</div>
						</div>
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Helper delivery ──────────────────────────────────── -->
					<div class="hd-street" aria-hidden="true">
						<span class="hd-sun"></span>
						<span class="hd-cloud hd-cloud-1"></span>
						<span class="hd-cloud hd-cloud-2"></span>
						<span class="hd-road"></span>
						<span class="hd-line hd-line-1"></span>
						<span class="hd-line hd-line-2"></span>
						<span class="hd-line hd-line-3"></span>
					</div>
					<div class="hd-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="hd-house">
						<span class="hd-chimney" aria-hidden="true"></span>
						<span class="hd-roof" aria-hidden="true"></span>
						<div
							class="hd-drop"
							class:good={correct}
							class:over={dropOver}
							bind:this={dropPadEl}
							data-drop="scene"
						>
							<span class="dj-scene-art hd-scene-art" aria-hidden="true">
								<DayJobsArt scene={current.scene} />
							</span>
							<span class="hd-scene-tag" data-scene={current.scene}>{current.scene}</span>
						</div>
					</div>
					<div class="hd-dispatch">
						<span class="hd-van" aria-hidden="true">
							<i class="hd-van-body"></i>
							<i class="hd-van-cab"></i>
							<i class="hd-van-wheel hd-van-wheel-1"></i>
							<i class="hd-van-wheel hd-van-wheel-2"></i>
						</span>
						<div class="dj-options hd-tokens" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@render tokenB(option, index)}
							{/each}
						</div>
					</div>
				{:else}
					<!-- ── C — Helper ring ──────────────────────────────────────── -->
					<div class="hr-garden" aria-hidden="true">
						<span class="hr-sun"></span>
						<span class="hr-cloud"></span>
						<span class="hr-butterfly hr-butterfly-1"></span>
						<span class="hr-butterfly hr-butterfly-2"></span>
						<span class="hr-hill hr-hill-1"></span>
						<span class="hr-hill hr-hill-2"></span>
					</div>
					<div class="hr-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="hr-ring" role="group" aria-label={promptText}>
						<span class="hr-orbit" aria-hidden="true"></span>
						<div class="hr-row hr-top">
							{#each current.options as option, index (option)}
								{#if index < topCount}{@render badgeC(option, index, 'top')}{/if}
							{/each}
						</div>
						<div class="hr-center" class:good={correct}>
							<span class="hr-medallion">
								<span class="dj-scene-art hr-scene-art" aria-hidden="true">
									<DayJobsArt scene={current.scene} />
								</span>
							</span>
							<span class="hr-scene-tag" data-scene={current.scene}>{current.scene}</span>
						</div>
						<div class="hr-row hr-bottom">
							{#each current.options as option, index (option)}
								{#if index >= topCount}{@render badgeC(option, index, 'bottom')}{/if}
							{/each}
						</div>
					</div>
					<span class="hr-bloom hr-bloom-1" aria-hidden="true"></span>
					<span class="hr-bloom hr-bloom-2" aria-hidden="true"></span>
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
				fill the help scenes and win card — no new art keys or messages in this mechanics round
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
		class="hd-ghost dj-ghost"
		style={`left:${drag.x}px; top:${drag.y}px;`}
		aria-hidden="true"
		data-drag-index={drag.index}
	>
		<span class="hd-grip"><i></i><i></i><i></i></span>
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
			{#each PROTOTYPE_MECHANICS as item (item.key)}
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
		max-width: 64rem;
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
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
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
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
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
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.05rem 1.15rem 0.9rem;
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
		font-size: 1.75rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	/* ── Shared gameplay ───────────────────────────────────────────────────── */
	.dj-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.dj-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.dj-pip.full {
		transform: scale(1.12);
	}

	.dj-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.dj-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.dj-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.dj-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.dj-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.dj-feedback {
		margin: 0.35rem 0 0;
		min-height: 2.2rem;
		font-size: 1.35rem;
	}

	.dj-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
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
		min-height: 2.75rem;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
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
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: dj-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dj-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff1ef, #ffd9d5);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.24),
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

	.hb-scene-tag,
	.hd-scene-tag,
	.hr-scene-tag {
		display: inline-block;
		padding: 0.08rem 0.45rem;
		border-radius: 999px;
		background: #fff7ec;
		border: 1px solid #efdcc0;
		color: #8f5a1e;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		line-height: 1.4;
		text-transform: uppercase;
	}

	/* ── Sparks ────────────────────────────────────────────────────────────── */
	.dj-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.dj-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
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

	/* ── Shared bunny + ambient keyframes ─────────────────────────────────── */
	.hb-bunny,
	.hd-bunny,
	.hr-bunny {
		position: absolute;
		z-index: 3;
	}

	.hb-bunny :global(svg),
	.hd-bunny :global(svg),
	.hr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hb-bunny.hop,
	.hd-bunny.hop,
	.hr-bunny.hop {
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

	@keyframes dj-sun-pulse {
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

	@keyframes dj-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes dj-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes dj-butterfly-flutter {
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

	@keyframes dj-arrow-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes dj-dir-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) scale(0.5);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scale(1);
		}
	}

	/* ── A — Helper board (hb-) ────────────────────────────────────────────── */
	.hb-stage {
		background: linear-gradient(180deg, #ffe9c4 0%, #fff3dc 34%, #ffe2c2 100%);
		padding: 0.45rem 0.55rem 0.7rem;
	}

	.hb-room {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hb-sun {
		position: absolute;
		top: 1.45rem;
		right: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: dj-sun-pulse 3.6s ease-in-out infinite;
	}

	.hb-cloud {
		position: absolute;
		width: 3.4rem;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.3rem #ffffff;
		animation: dj-cloud-drift 11s ease-in-out infinite alternate;
	}

	.hb-cloud-1 {
		top: 1.55rem;
		left: 27%;
	}

	.hb-cloud-2 {
		top: 2.65rem;
		right: 31%;
		width: 2.6rem;
		height: 0.75rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.hb-bunting {
		position: absolute;
		top: 0.15rem;
		left: 2%;
		right: 2%;
		display: flex;
		justify-content: space-between;
		z-index: 4;
		pointer-events: none;
	}

	.hb-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.08rem;
		height: 2px;
		background: #b98a5a;
	}

	.hb-bunting i {
		position: relative;
		width: 1rem;
		height: 1.1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: dj-bunting-sway 2.8s ease-in-out infinite;
	}

	.hb-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.hb-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.hb-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.hb-bunny {
		top: 1.5rem;
		left: 0.85rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	.hb-plant {
		position: absolute;
		top: 1.75rem;
		left: 4.7rem;
		width: 2.1rem;
		height: 2.15rem;
		z-index: 3;
		pointer-events: none;
	}

	.hb-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 0.82rem;
		transform: translateX(-50%);
		border-radius: 0.15rem 0.15rem 0.42rem 0.42rem;
		background: linear-gradient(180deg, #e4574f, #c9463f);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 45, 20, 0.25);
	}

	.hb-leaf {
		position: absolute;
		width: 0.95rem;
		height: 0.55rem;
		border-radius: 999px 0 999px 0;
		background: #5da85f;
	}

	.hb-leaf-1 {
		top: 0.2rem;
		left: 0.85rem;
		transform: rotate(-48deg);
	}

	.hb-leaf-2 {
		top: 0.55rem;
		left: 0.25rem;
		transform: rotate(28deg) scaleX(-1);
		background: #6bb86c;
	}

	.hb-leaf-3 {
		top: 0.05rem;
		left: 0.35rem;
		transform: rotate(-8deg) scale(0.85);
		background: #6bb86c;
	}

	.hb-board {
		position: relative;
		z-index: 2;
		margin: 4.9rem 0.45rem 0;
		padding: 0.35rem 0.5rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #d9a363;
		background:
			radial-gradient(circle at 20% 30%, rgba(255, 245, 225, 0.5) 0 2px, transparent 3px),
			radial-gradient(circle at 70% 60%, rgba(150, 95, 40, 0.18) 0 2px, transparent 3px),
			linear-gradient(180deg, #ecc793, #dfb27a);
		background-size:
			1.1rem 1.1rem,
			1.35rem 1.35rem,
			auto;
		box-shadow:
			0 0.32rem 0 #b97c42,
			0 0.6rem 0.9rem rgba(90, 55, 20, 0.2);
	}

	.hb-pin {
		position: absolute;
		top: -0.38rem;
		left: 50%;
		width: 0.9rem;
		height: 0.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9a94, #e4574f 60%, #b93a34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 30, 20, 0.3);
		z-index: 3;
	}

	.hb-frame {
		margin: 0.5rem auto 0;
		width: fit-content;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0.4rem 0.5rem 0.35rem;
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #dcae74, #b97c42);
		box-shadow:
			0 0.25rem 0 #8f5b28,
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.45);
		transition:
			box-shadow 200ms ease,
			background 200ms ease,
			transform 180ms ease;
	}

	.hb-frame.good {
		background: linear-gradient(180deg, #ffe3a0, #f5b23c);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 1.4rem 0.3rem rgba(245, 166, 35, 0.55),
			0 0.25rem 0 #8f5b28;
		transform: scale(1.03);
	}

	.hb-scene-art {
		width: 7.2rem;
		height: 7.2rem;
		padding: 0.22rem;
		border-radius: 0.6rem;
		background: #fbf3e3;
	}

	.hb-frame.good .hb-scene-art {
		background: #f1fbe7;
	}

	.hb-rail {
		position: relative;
		margin: 0.7rem auto 0.1rem;
		padding: 0.5rem 0.4rem 0.42rem;
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #d9a363, #b97c42);
		box-shadow:
			0 0.26rem 0 #8a5726,
			inset 0 0.12rem 0 rgba(255, 240, 215, 0.4);
	}

	.hb-badge {
		gap: 0.35rem;
		padding: 0.5rem 0.95rem 0.5rem 1.55rem;
		border-radius: 999px;
		border: 2px solid #efdcc0;
		background: linear-gradient(180deg, #fffdf7, #fff3dc);
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.hb-badge.good {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
	}

	.hb-clip {
		position: absolute;
		left: 0.55rem;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		transform: translateY(-50%);
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 2px #fff7ec;
		pointer-events: none;
	}

	/* ── B — Helper delivery (hd-) ─────────────────────────────────────────── */
	.hd-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 24%,
			#d9effd 46%,
			#cfe6f5 58%,
			#f0e3cc 58.2%,
			#f6ead4 100%
		);
		padding: 0.45rem 0.55rem 0.65rem;
	}

	.hd-street {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hd-sun {
		position: absolute;
		top: 0.85rem;
		right: 4.8rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.3rem rgba(255, 210, 74, 0.65);
		animation: dj-sun-pulse 3.6s ease-in-out infinite;
	}

	.hd-cloud {
		position: absolute;
		width: 3.1rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.28rem 0 -0.2rem #ffffff,
			-0.85rem 0.28rem 0 -0.3rem #ffffff;
		animation: dj-cloud-drift 12s ease-in-out infinite alternate;
	}

	.hd-cloud-1 {
		top: 1.3rem;
		left: 30%;
	}

	.hd-cloud-2 {
		top: 2.5rem;
		right: 34%;
		width: 2.4rem;
		height: 0.7rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.hd-road {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 34%;
		background: linear-gradient(180deg, #ecdcc0, #dfcfb2);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.55);
	}

	.hd-line {
		position: absolute;
		bottom: 0.42rem;
		width: 1.9rem;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 247, 236, 0.85);
	}

	.hd-line-1 {
		left: 7%;
	}

	.hd-line-2 {
		left: 43%;
	}

	.hd-line-3 {
		left: 78%;
	}

	.hd-bunny {
		top: 0.72rem;
		left: 0.85rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 4;
	}

	.hd-house {
		position: relative;
		z-index: 2;
		margin: 5.05rem auto 0;
		width: fit-content;
		max-width: 100%;
		padding: 0.45rem;
		border-radius: 1rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fff7ec, #ffe6cc);
		box-shadow: 0 0.32rem 0.7rem rgba(90, 55, 20, 0.18);
	}

	.hd-chimney {
		position: absolute;
		top: -1.2rem;
		right: 2rem;
		width: 0.7rem;
		height: 1.1rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
	}

	.hd-roof {
		position: absolute;
		top: -0.82rem;
		left: 0.9rem;
		right: 0.9rem;
		height: 0.95rem;
		background: linear-gradient(180deg, #e4574f, #c9463f);
		clip-path: polygon(0 100%, 14% 0, 86% 0, 100% 100%);
	}

	.hd-drop {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0.5rem 0.65rem 0.45rem;
		border-radius: 0.9rem;
		border: 3px dashed #c58a4d;
		background: linear-gradient(180deg, #fffdf7, #fff3dc);
		box-shadow: inset 0 0.14rem 0.35rem rgba(140, 90, 20, 0.14);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease,
			background 200ms ease;
	}

	.hd-drop.over {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #fff0cf);
		box-shadow:
			inset 0 0.14rem 0.35rem rgba(140, 90, 20, 0.14),
			0 0 0 0.24rem rgba(245, 166, 35, 0.45),
			0 0 1.3rem 0.25rem rgba(245, 166, 35, 0.45);
	}

	.hd-drop.good {
		border-style: solid;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e2, #ffe7b2);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.5),
			inset 0 0.14rem 0.35rem rgba(140, 90, 20, 0.12);
	}

	.hd-scene-art {
		width: 6.1rem;
		height: 6.1rem;
		padding: 0.2rem;
		border-radius: 0.65rem;
		background: #fbf3e3;
	}

	.hd-drop.good .hd-scene-art {
		background: #f1fbe7;
	}

	.hd-dispatch {
		position: relative;
		z-index: 3;
		margin: 0.95rem auto 0;
		max-width: 30rem;
		padding: 0.5rem 0.55rem;
		border-radius: 1rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fff9ef, #ffedcf);
		box-shadow:
			0 0.28rem 0 #d9a363,
			0 0.5rem 0.8rem rgba(90, 55, 20, 0.18);
	}

	.hd-van {
		position: absolute;
		top: -0.98rem;
		left: 0.85rem;
		width: 3.1rem;
		height: 1.35rem;
		pointer-events: none;
	}

	.hd-van-body {
		position: absolute;
		left: 0;
		top: 0.18rem;
		width: 2.15rem;
		height: 0.95rem;
		box-sizing: border-box;
		border: 2px solid #d9a363;
		border-radius: 0.3rem 0.2rem 0.2rem 0.3rem;
		background: #fffdf7;
	}

	.hd-van-cab {
		position: absolute;
		left: 2rem;
		top: 0.45rem;
		width: 1.05rem;
		height: 0.68rem;
		border-radius: 0.18rem 0.45rem 0.18rem 0.18rem;
		background: #5aa9e6;
	}

	.hd-van-wheel {
		position: absolute;
		bottom: -0.08rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #4a342e;
		border: 2px solid #d9a363;
		box-sizing: border-box;
	}

	.hd-van-wheel-1 {
		left: 0.45rem;
	}

	.hd-van-wheel-2 {
		left: 2.05rem;
	}

	.hd-token {
		gap: 0.4rem;
		padding: 0.48rem 0.95rem 0.48rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px solid #efdcc0;
		background: linear-gradient(180deg, #fffdf7, #fff3dc);
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.18);
		cursor: grab;
		touch-action: none;
	}

	.hd-token:active {
		cursor: grabbing;
	}

	.hd-grip {
		display: inline-flex;
		flex-direction: column;
		gap: 2px;
		width: 0.5rem;
		flex: none;
	}

	.hd-grip i {
		display: block;
		height: 2px;
		border-radius: 2px;
		background: #c58a4d;
	}

	.hd-arrow {
		position: absolute;
		right: -0.35rem;
		top: -0.5rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: dj-arrow-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hd-ghost {
		position: fixed;
		z-index: 200;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.48rem 0.95rem 0.48rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px solid #f5a623;
		background: #fff8e2;
		color: var(--ink);
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.3),
			0 0 0 0.22rem rgba(245, 166, 35, 0.35);
		transform: translate(-50%, -135%) rotate(-3deg);
		pointer-events: none;
	}

	/* ── C — Helper ring (hr-) ─────────────────────────────────────────────── */
	.hr-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 20%,
			#e9f7de 44%,
			#cfeda9 68%,
			#a9d888 100%
		);
		padding: 0.45rem 0.5rem 0.7rem;
	}

	.hr-garden {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.hr-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.5rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.65);
		animation: dj-sun-pulse 3.6s ease-in-out infinite;
	}

	.hr-cloud {
		position: absolute;
		top: 1.5rem;
		left: 33%;
		width: 3.3rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1rem 0.28rem 0 -0.2rem #ffffff,
			-0.85rem 0.28rem 0 -0.3rem #ffffff;
		animation: dj-cloud-drift 12s ease-in-out infinite alternate;
	}

	.hr-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: dj-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.hr-butterfly-1 {
		top: 2.2rem;
		left: 34%;
	}

	.hr-butterfly-2 {
		top: 1.25rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.hr-butterfly::before,
	.hr-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.hr-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hr-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.hr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hr-hill-1 {
		top: 3.4rem;
		left: -8%;
		width: 60%;
		height: 4.6rem;
		background: #b4dd8c;
	}

	.hr-hill-2 {
		top: 3.1rem;
		right: -10%;
		width: 66%;
		height: 5rem;
		background: #9fd175;
	}

	.hr-bunny {
		top: 0.85rem;
		left: 0.95rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 4;
	}

	.hr-ring {
		position: relative;
		z-index: 2;
		margin-top: 4.55rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}

	.hr-orbit {
		position: absolute;
		left: 50%;
		top: 50%;
		width: min(17rem, 86%);
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 2px dashed rgba(176, 116, 54, 0.5);
		pointer-events: none;
		z-index: 0;
	}

	.hr-row {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		width: 100%;
	}

	.hr-center {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.25rem 0;
	}

	.hr-medallion {
		display: grid;
		place-items: center;
		width: 8.3rem;
		height: 8.3rem;
		border-radius: 50%;
		border: 4px solid #d9a363;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 62%, #ffe6b6 100%);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0.35rem 0.75rem rgba(90, 55, 20, 0.22),
			inset 0 -0.2rem 0 rgba(180, 130, 70, 0.25);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			background 200ms ease,
			transform 180ms ease;
	}

	.hr-center.good .hr-medallion {
		border-color: #f5a623;
		background: radial-gradient(circle at 50% 42%, #f8ffef 0 62%, #ffe9bb 100%);
		box-shadow:
			0 0 0 0.3rem #5da85f,
			0 0 0 0.48rem rgba(245, 166, 35, 0.42),
			0 0 1.5rem 0.35rem rgba(245, 166, 35, 0.55);
		transform: scale(1.03);
	}

	.hr-scene-art {
		width: 5rem;
		height: 5rem;
		border-radius: 0.85rem;
	}

	.hr-badge {
		gap: 0.35rem;
		padding: 0.48rem 0.9rem 0.48rem 0.6rem;
		border-radius: 999px;
		border: 2px solid #efdcc0;
		background: linear-gradient(180deg, #fffdf7, #fff3dc);
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.hr-bead {
		flex: none;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 2px #fff7ec;
	}

	.hr-dir {
		position: absolute;
		left: 50%;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		transform: translateX(-50%);
		pointer-events: none;
		animation: dj-dir-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hr-badge[data-ring='top'] .hr-dir {
		top: calc(100% + 0.1rem);
	}

	.hr-badge[data-ring='bottom'] .hr-dir {
		bottom: calc(100% + 0.1rem);
	}

	.hr-bloom {
		position: absolute;
		z-index: 4;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.42rem 0 0 -0.12rem #ffffff,
			-0.42rem 0 0 -0.12rem #ffffff,
			0 0.42rem 0 -0.12rem #ffffff,
			0 -0.42rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.hr-bloom-1 {
		left: 0.85rem;
		bottom: 0.5rem;
	}

	.hr-bloom-2 {
		right: 0.85rem;
		bottom: 0.55rem;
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
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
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
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.dj-prompt {
			font-size: 1.32rem;
		}

		.dj-helper {
			font-size: 0.84rem;
		}

		.dj-stage {
			border-radius: 1.15rem;
		}

		.dj-options {
			gap: 0.35rem;
		}

		.dj-option {
			font-size: 0.85rem;
		}

		.hb-stage {
			padding: 0.35rem 0.4rem 0.6rem;
		}

		.hb-bunting i {
			width: 0.8rem;
			height: 0.9rem;
		}

		.hb-bunny {
			top: 1.4rem;
			left: 0.55rem;
			width: 2.85rem;
			height: 2.85rem;
		}

		.hb-plant {
			top: 1.62rem;
			left: 3.85rem;
			width: 1.85rem;
			height: 1.9rem;
		}

		.hb-sun {
			top: 1.35rem;
			right: 0.8rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.hb-cloud-1 {
			top: 1.45rem;
			left: 32%;
			width: 2.6rem;
			height: 0.75rem;
		}

		.hb-cloud-2 {
			top: 2.35rem;
			right: 34%;
			width: 2rem;
			height: 0.6rem;
		}

		.hb-board {
			margin: 4.65rem 0.15rem 0;
			padding: 0.3rem 0.32rem 0.42rem;
		}

		.hb-frame {
			padding: 0.32rem 0.4rem 0.28rem;
			margin-top: 0.42rem;
		}

		.hb-scene-art {
			width: 5.9rem;
			height: 5.9rem;
		}

		.hb-rail {
			margin-top: 0.55rem;
			padding: 0.42rem 0.28rem 0.36rem;
		}

		.hb-badge {
			padding: 0.42rem 0.72rem 0.42rem 1.25rem;
		}

		.hd-stage {
			padding: 0.35rem 0.4rem 0.55rem;
		}

		.hd-bunny {
			top: 0.6rem;
			left: 0.6rem;
			width: 2.85rem;
			height: 2.85rem;
		}

		.hd-sun {
			top: 0.75rem;
			right: 1rem;
			width: 2rem;
			height: 2rem;
		}

		.hd-cloud-1 {
			top: 1.2rem;
			left: 30%;
			width: 2.5rem;
			height: 0.72rem;
		}

		.hd-cloud-2 {
			top: 2.3rem;
			right: 34%;
			width: 2rem;
			height: 0.6rem;
		}

		.hd-house {
			margin-top: 4.75rem;
			padding: 0.38rem;
		}

		.hd-roof {
			left: 0.6rem;
			right: 0.6rem;
		}

		.hd-chimney {
			right: 1.3rem;
		}

		.hd-drop {
			padding: 0.42rem 0.5rem 0.38rem;
		}

		.hd-scene-art {
			width: 5.1rem;
			height: 5.1rem;
		}

		.hd-dispatch {
			margin-top: 0.9rem;
			padding: 0.45rem 0.32rem;
		}

		.hd-token {
			padding: 0.42rem 0.72rem 0.42rem 0.5rem;
		}

		.hr-stage {
			padding: 0.35rem 0.35rem 0.6rem;
		}

		.hr-bunny {
			top: 0.72rem;
			left: 0.62rem;
			width: 2.95rem;
			height: 2.95rem;
		}

		.hr-sun {
			top: 0.6rem;
			right: 0.85rem;
			width: 2.05rem;
			height: 2.05rem;
		}

		.hr-cloud {
			top: 1.3rem;
			left: 33%;
			width: 2.5rem;
			height: 0.7rem;
		}

		.hr-butterfly-1 {
			top: 2.1rem;
			left: 36%;
		}

		.hr-butterfly-2 {
			top: 1.2rem;
			left: 62%;
		}

		.hr-hill-1 {
			top: 3.2rem;
			height: 3.8rem;
		}

		.hr-hill-2 {
			top: 3rem;
			height: 4.1rem;
		}

		.hr-ring {
			margin-top: 4.25rem;
			gap: 0.42rem;
		}

		.hr-medallion {
			width: 7.1rem;
			height: 7.1rem;
		}

		.hr-scene-art {
			width: 4.25rem;
			height: 4.25rem;
		}

		.hr-badge {
			padding: 0.42rem 0.72rem 0.42rem 0.5rem;
		}

		.hr-orbit {
			width: min(15rem, 88%);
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
		.hb-sun,
		.hb-cloud,
		.hb-bunting i,
		.hb-bunny.hop,
		.hd-sun,
		.hd-cloud,
		.hd-bunny.hop,
		.hd-arrow,
		.hr-sun,
		.hr-cloud,
		.hr-butterfly,
		.hr-bunny.hop,
		.hr-dir,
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
		.hb-bunny.hop,
		.hd-bunny.hop,
		.hr-bunny.hop,
		.hb-frame.good,
		.hr-center.good .hr-medallion {
			transform: none !important;
		}
	}
</style>
