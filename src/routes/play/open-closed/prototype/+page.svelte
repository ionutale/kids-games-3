<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Open or closed redesign, round 2 (porch door
	 * interaction + sticker/UI iterations).
	 * Round 1 picked A Cozy porch doors. Three concrete iterations over the same
	 * four demo boards mirroring the level ladder (levels 1, 4, 7, 10), reusing
	 * only shared OpenClosedArt, BunnyFace (face.happy), FruitArt (apple +
	 * watermelon win frame) and Confetti:
	 *   A Golden-hour hinge doors (gh-) — golden-hour porch, tap + hover-peek hinged doors.
	 *   B Twilight lantern drag   (tl-) — blue-hour porch, drag the picture to a lantern door or tap.
	 *   C Sunrise knob-pull porch (sk-) — sunrise porch, pull a brass knob to unlatch a door or tap.
	 * No new art keys, stickers or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SUBJECTS,
		DRAG_THRESHOLD_PX,
		KNOB_CANCEL_PX,
		KNOB_PULL_PX,
		MIRROR_LEVELS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type OpenClosedDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/open-closed-prototype.js';
	import {
		MAX_OPEN_CLOSED_LEVEL,
		OPEN_CLOSED_LEVELS,
		OPEN_CLOSED_ROUNDS,
		type OpenClosedId
	} from '#lib/open-closed.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import OpenClosedArt from '#lib/components/OpenClosedArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const PICKETS = Array.from({ length: 11 }, (_, i) => i);
	const FLOWERBOX = Array.from({ length: 6 }, (_, i) => i);
	const BIRDS = [0, 1, 2];
	const FLAGS = [
		{ y: 2, d: 0 },
		{ y: 10, d: 120 },
		{ y: 22, d: 240 },
		{ y: 30, d: 360 },
		{ y: 34, d: 480 },
		{ y: 30, d: 600 },
		{ y: 22, d: 720 },
		{ y: 10, d: 840 },
		{ y: 2, d: 960 }
	];
	const STARS = [
		{ x: 5, y: 0.8, d: 0, s: 0.18 },
		{ x: 13, y: 2.5, d: 700, s: 0.14 },
		{ x: 21, y: 1.1, d: 1500, s: 0.2 },
		{ x: 29, y: 0.6, d: 400, s: 0.12 },
		{ x: 37, y: 2.2, d: 2000, s: 0.16 },
		{ x: 45, y: 0.9, d: 1100, s: 0.14 },
		{ x: 56, y: 1.7, d: 300, s: 0.18 },
		{ x: 65, y: 0.7, d: 1700, s: 0.14 },
		{ x: 74, y: 2.6, d: 900, s: 0.2 },
		{ x: 82, y: 1, d: 2400, s: 0.14 },
		{ x: 91, y: 2.3, d: 500, s: 0.18 },
		{ x: 96, y: 0.9, d: 1300, s: 0.12 }
	];
	const LIGHTS = [
		{ x: 6, y: 30, tone: 'honey', d: 0 },
		{ x: 17, y: 39, tone: 'coral', d: 260 },
		{ x: 28, y: 46, tone: 'cream', d: 520 },
		{ x: 39, y: 51, tone: 'honey', d: 780 },
		{ x: 50, y: 54, tone: 'coral', d: 1040 },
		{ x: 61, y: 51, tone: 'honey', d: 1300 },
		{ x: 72, y: 46, tone: 'cream', d: 1560 },
		{ x: 83, y: 39, tone: 'coral', d: 1820 },
		{ x: 94, y: 30, tone: 'honey', d: 2080 }
	];
	const FIREFLIES = [
		{ x: 8, y: 44, d: 0, dx: '1.2rem', dy: '-1.4rem' },
		{ x: 17, y: 58, d: 900, dx: '-0.8rem', dy: '-1.8rem' },
		{ x: 82, y: 42, d: 400, dx: '-1.3rem', dy: '-1.2rem' },
		{ x: 90, y: 57, d: 1300, dx: '0.9rem', dy: '-1.6rem' },
		{ x: 76, y: 31, d: 2100, dx: '-1rem', dy: '1rem' },
		{ x: 22, y: 32, d: 1700, dx: '1rem', dy: '0.9rem' }
	];

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/open-closed', { locale }));

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<OpenClosedId | null>(null);
	let wrongPick = $state<OpenClosedId | null>(null);
	let misses = $state(0);
	let alive = true;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: OpenClosedId): string {
		return value === 'open' ? m.openclosed_open() : m.openclosed_closed();
	}

	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);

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

	// ── Interaction extras: B card drag, C knob pull ─────────────────────────
	let dragMode = $state<'idle' | 'pending' | 'dragging'>('idle');
	let dragGhost = $state<{ x: number; y: number } | null>(null);
	let dragHover = $state<OpenClosedId | null>(null);
	let dragPointerId = -1;
	let dragStartX = 0;
	let dragStartY = 0;

	let pullValue = $state<OpenClosedId | null>(null);
	let pullPointerId = -1;
	let pullStartX = 0;
	let pullStartY = 0;
	let pullMoved = false;
	let pullPx = $state(0);

	let suppressClick = false;
	let suppressTimer: ReturnType<typeof setTimeout> | null = null;

	function suppressClicks(ms = 120): void {
		suppressClick = true;
		if (suppressTimer) clearTimeout(suppressTimer);
		suppressTimer = setTimeout(() => {
			suppressClick = false;
			suppressTimer = null;
		}, ms);
	}

	function cancelDrag(): void {
		dragMode = 'idle';
		dragGhost = null;
		dragHover = null;
		dragPointerId = -1;
	}

	function resetPull(): void {
		pullValue = null;
		pullPointerId = -1;
		pullPx = 0;
		pullMoved = false;
	}

	function start(): void {
		const hadGesture = dragMode !== 'idle' || pullValue !== null;
		clearTimers();
		alive = true;
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		misses = 0;
		if (suppressTimer) {
			clearTimeout(suppressTimer);
			suppressTimer = null;
		}
		suppressClick = false;
		cancelDrag();
		resetPull();
		// A Reset or tab switch mid-drag/mid-pull must swallow the trailing click.
		if (hadGesture) suppressClicks(600);
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: OpenClosedId): void {
		if (!alive || done || feedback !== null) return;
		cancelDrag();
		resetPull();
		if (value === current.answer) {
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongPick = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongPick = null;
			});
		}
	}

	function optionClick(value: OpenClosedId): void {
		if (suppressClick) return;
		answer(value);
	}

	// ── B: drag the window picture card onto a lantern door ─────────────────
	function onCardPointerDown(event: PointerEvent): void {
		if (iteration !== 'B' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (dragMode !== 'idle') return;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragMode = 'pending';
		dragGhost = null;
		dragHover = null;
	}

	// ── C: pull a brass knob before the door unlatches ──────────────────────
	function onKnobPointerDown(value: OpenClosedId, event: PointerEvent): void {
		if (iteration !== 'C' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.target as Element | null;
		if (!target?.closest?.('.oc-c-knob-wrap')) return;
		if (pullValue !== null) return;
		pullValue = value;
		pullPointerId = event.pointerId;
		pullStartX = event.clientX;
		pullStartY = event.clientY;
		pullPx = 0;
		pullMoved = false;
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (dragMode !== 'idle' && event.pointerId === dragPointerId) {
			const dist = Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY);
			if (dragMode === 'pending') {
				if (dist < DRAG_THRESHOLD_PX) return;
				dragMode = 'dragging';
			}
			dragGhost = { x: event.clientX, y: event.clientY };
			const under = document.elementFromPoint(event.clientX, event.clientY);
			const door = under?.closest?.('.oc-b-door') as HTMLElement | null;
			const value = door?.getAttribute('data-value');
			dragHover = value === 'open' || value === 'closed' ? value : null;
			if (event.cancelable) event.preventDefault();
			return;
		}
		if (pullValue !== null && event.pointerId === pullPointerId) {
			const dy = event.clientY - pullStartY;
			const dx = event.clientX - pullStartX;
			if (!pullMoved && Math.hypot(dx, dy) >= KNOB_CANCEL_PX) pullMoved = true;
			if (pullMoved) {
				pullPx = Math.max(0, Math.min(KNOB_PULL_PX, dy));
				if (event.cancelable) event.preventDefault();
			}
		}
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (dragMode !== 'idle' && event.pointerId === dragPointerId) {
			const wasDragging = dragMode === 'dragging';
			const target = dragHover;
			cancelDrag();
			if (wasDragging) {
				suppressClicks();
				if (target) answer(target);
			}
			return;
		}
		if (pullValue !== null && event.pointerId === pullPointerId) {
			const value = pullValue;
			const px = pullPx;
			const moved = pullMoved;
			resetPull();
			if (px >= KNOB_PULL_PX) {
				suppressClicks();
				answer(value);
			} else if (moved) {
				suppressClicks();
			}
		}
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (dragMode !== 'idle' && event.pointerId === dragPointerId) {
			cancelDrag();
			suppressClicks();
			return;
		}
		if (pullValue !== null && event.pointerId === pullPointerId) {
			const moved = pullMoved;
			resetPull();
			if (moved) suppressClicks();
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// History may be unavailable (sandboxed/prerender); switching still works.
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			if (dragMode !== 'idle') {
				event.preventDefault();
				cancelDrag();
				suppressClicks();
				return;
			}
			if (pullValue !== null) {
				event.preventDefault();
				const moved = pullMoved;
				resetPull();
				if (moved) suppressClicks();
				return;
			}
		}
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

	onMount(() => {
		document.documentElement.dataset.ocReady = 'true';
		try {
			const variant = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Defaults to A when the URL cannot be read.
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		if (suppressTimer) clearTimeout(suppressTimer);
		if (typeof document !== 'undefined') delete document.documentElement.dataset.ocReady;
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: OpenClosedDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.subject} → ${b.answer} / options ${b.options.join(', ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.subject} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `${labelFor(picked)} · not ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="oc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="oc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet subjectArt()}
	<div class="oc-subject-art" aria-hidden="true">
		<OpenClosedArt subject={current.subject} />
	</div>
{/snippet}

{#snippet optionsA()}
	<div class="oc-options oc-a-options" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			<button
				type="button"
				class="oc-option oc-a-option oc-a-door"
				class:good={chosen}
				class:wrong={bad}
				data-value={value}
				data-index={index}
				data-option={value}
				data-door={value}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => answer(value)}
			>
				<span class="oc-a-door-frame" aria-hidden="true">
					<span class="oc-a-door-light"></span>
					<span class="oc-a-door-face">
						<span class="oc-a-door-panel oc-a-door-panel-1"></span>
						<span class="oc-a-door-panel oc-a-door-panel-2"></span>
						<span class="oc-a-door-glass"></span>
						<span class="oc-a-knob"></span>
						<span class="oc-a-hinge oc-a-hinge-1"></span>
						<span class="oc-a-hinge oc-a-hinge-2"></span>
					</span>
				</span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-a-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet optionsB()}
	<div class="oc-options oc-b-options" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			{@const hovered = dragMode === 'dragging' && dragHover === value}
			<button
				type="button"
				class="oc-option oc-b-option oc-b-door"
				class:good={chosen}
				class:wrong={bad}
				class:drop-hover={hovered}
				data-value={value}
				data-index={index}
				data-option={value}
				data-drop={value}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => optionClick(value)}
			>
				<span class="oc-b-hang" aria-hidden="true">
					<i class="oc-b-hang-hook"></i>
					<i class="oc-b-hang-glow"></i>
					<i class="oc-b-hang-body"></i>
				</span>
				<span class="oc-b-door-frame" aria-hidden="true">
					<span class="oc-b-door-light"></span>
					<span class="oc-b-door-face">
						<span class="oc-b-door-panel oc-b-door-panel-1"></span>
						<span class="oc-b-door-panel oc-b-door-panel-2"></span>
						<span class="oc-b-door-look"></span>
						<span class="oc-b-knob"></span>
						<span class="oc-b-hinge oc-b-hinge-1"></span>
						<span class="oc-b-hinge oc-b-hinge-2"></span>
					</span>
				</span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-b-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet optionsC()}
	<div class="oc-options oc-c-options" role="group" aria-label={m.openclosed_prompt()}>
		{#each current.options as value, index (value)}
			{@const chosen = correct && value === current.answer}
			{@const bad = wrongActive && value === wrongPick}
			{@const pulling = pullValue === value}
			{@const pullPct = pulling ? Math.min(100, Math.round((pullPx / KNOB_PULL_PX) * 100)) : 0}
			<button
				type="button"
				class="oc-option oc-c-option oc-c-door"
				class:good={chosen}
				class:wrong={bad}
				class:pulling
				class:pull-ready={pulling && pullPx >= KNOB_PULL_PX}
				data-value={value}
				data-index={index}
				data-option={value}
				data-pull-option={value}
				style={`--pull-px:${pulling ? pullPx : 0}px; --pull-pct:${pullPct}%; --knob-shift:${pulling ? (pullPx * 0.4).toFixed(1) : '0'}px;`}
				disabled={feedback !== null}
				aria-label={labelFor(value)}
				onclick={() => optionClick(value)}
				onpointerdown={(event) => onKnobPointerDown(value, event)}
			>
				<span class="oc-c-door-frame" aria-hidden="true">
					<span class="oc-c-door-opening">
						<span class="oc-c-door-light"></span>
						<span class="oc-c-door-face">
							<span class="oc-c-door-panel oc-c-door-panel-1"></span>
							<span class="oc-c-door-panel oc-c-door-panel-2"></span>
							<span class="oc-c-hinge oc-c-hinge-1"></span>
							<span class="oc-c-hinge oc-c-hinge-2"></span>
						</span>
					</span>
					<span class="oc-c-knob-rail"></span>
					<span class="oc-c-knob-wrap" data-knob={value}>
						<span class="oc-c-knob-ring"></span>
						<span class="oc-c-knob"><i></i></span>
					</span>
				</span>
				<span class="oc-option-label">{labelFor(value)}</span>
				{#if chosen}{@render sparks('oc-c-burst')}{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done oc-done" data-variant={cfg.key}>
		<Confetti />
		<div class="oc-win-rays" aria-hidden="true"></div>
		<div class="oc-win-art" aria-hidden="true">
			<span class="oc-win-cue oc-win-cue-1"><FruitArt fruit="apple" i={0} /></span>
			<span class="oc-win-cue oc-win-cue-2"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="oc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn oc-win-btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Open or closed redesign round 2 (porch door iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Open or closed — porch door iterations</h1>
		<p>
			Round 1 picked <strong>A Cozy porch doors</strong>. Round 2 iterates three interaction +
			sticker/UI takes on that same porch-door mechanic over the same four demo boards mirroring the
			level ladder (levels
			{MIRROR_LEVELS.join(', ')}), derived from the real rules and validated at module load against
			<code>OPEN_CLOSED_LEVELS</code>/<code>pickRounds</code>/<code>SUBJECT_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			Learning goal: <strong>{m.openclosed_desc()}</strong> Existing shape: the shared
			<code>OpenClosedArt</code>
			draws a door, box or book, with the localized prompt <code>openclosed_prompt</code>
			(<strong class="proto-prompt">“{m.openclosed_prompt()}”</strong>), the labels
			<code>openclosed_open</code> / <code>openclosed_closed</code>
			(<strong>“{m.openclosed_open()}”</strong> / <strong>“{m.openclosed_closed()}”</strong>) and
			hint
			<code>openclosed_hint</code>
			(<strong class="proto-hint">“{m.openclosed_hint()}”</strong>). <code>OPEN_CLOSED_LEVELS</code>
			covers {OPEN_CLOSED_LEVELS.length} levels up to <code>MAX_OPEN_CLOSED_LEVEL</code>
			({MAX_OPEN_CLOSED_LEVEL}); <code>pickRounds</code> deals <code>OPEN_CLOSED_ROUNDS</code>
			({OPEN_CLOSED_ROUNDS}) rounds with shuffled <code>open</code>/<code>closed</code> options and
			<code>SUBJECT_ANSWER</code> maps each subject to its answer. All three iterations keep the
			same forgiving rules and existing localized copy (<code>openclosed_name</code>,
			<code>openclosed_prompt</code>, <code>openclosed_hint</code>,
			<code>openclosed_open</code>/<code>openclosed_closed</code>, <code>correctTap</code>
			“{m.correctTap()}”, <code>tryAgain</code> “{m.tryAgain()}”, <code>levelComplete</code>,
			<code>cheer</code>, <code>replay</code>) and reuse only shared art:
			<code>OpenClosedArt</code>,
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon
			win frame) and <code>Confetti</code> — no new art keys, stickers or messages.
			<strong>A Golden-hour hinge doors</strong>
			— warm golden-hour porch with a scalloped striped awning, shingled roof and chimney, round curtained
			window, flower box, picket fence, flowers, butterflies and Bunny; tap the oversized hinged honey/wood
			doors, hover peeks the door ajar and the right door swings open into golden light.
			<strong>B Twilight lantern drag</strong>
			— blue-hour porch with a crescent moon, twinkling stars, sagging string lights, fireflies, glowing
			wall lamps and a hanging lantern over each door; the picture is a draggable card in the arched window
			— drag it onto the Open or Closed door (drop-hover lights the lantern) or just tap a door.
			<strong>C Sunrise knob-pull porch</strong>
			— fresh sunrise porch with bunting flags, flapping birds, dewy hills, a watering can and a teal-trimmed
			house; pull the chunky brass knob down to unlatch the Open or Closed door (a honey ring fills as
			you pull) or just tap the door. Every right answer gives localized
			<code>correctTap</code> + 6 sparks, a bunny hop, a 1040 ms honey-pip hold (the hold pip waits
			empty, then fills 140 ms after the tap, and the board advances when the hold ends); every
			wrong answer gives localized <code>tryAgain</code> + a coral wobble and a 900 ms lock (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under
			reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and localized Play again.
			Play all three iterations, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Open or closed round 2 iterations">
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
				<h2 class="proto-title">{m.openclosed_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="oc-topline">
					<div class="pips oc-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip oc-pip" class:full={on} data-pip={index}><i></i></span>
						{/each}
					</div>
				</div>
				<p class="oc-prompt">
					<strong class="oc-prompt-text">{m.openclosed_prompt()}</strong>
				</p>
				<p class="oc-hint">{m.openclosed_hint()}</p>
				<p class="oc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Golden-hour hinge doors ──────────────────────────── -->
				<div
					class="oc-stage oc-a-stage"
					data-variant="A"
					data-mechanic={active.mechanicId}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-a-scene" aria-hidden="true">
							<span class="oc-a-sky-glow"></span>
							<span class="oc-a-sun"></span>
							<span class="oc-a-cloud oc-a-cloud-1"></span>
							<span class="oc-a-cloud oc-a-cloud-2"></span>
							<span class="oc-a-cloud oc-a-cloud-3"></span>
							<span class="oc-a-hills">
								<i class="oc-a-hill oc-a-hill-1"></i>
								<i class="oc-a-hill oc-a-hill-2"></i>
								<i class="oc-a-hill oc-a-hill-3"></i>
							</span>
							<span class="oc-a-bushes"></span>
							<span class="oc-a-grass"></span>
							<span class="oc-a-path"></span>
							<span class="oc-a-fence">
								{#each PICKETS as picket (picket)}<i></i>{/each}
							</span>
							<span class="oc-a-butterfly oc-a-butterfly-1"></span>
							<span class="oc-a-butterfly oc-a-butterfly-2"></span>
							<span class="oc-a-flower oc-a-flower-1"></span>
							<span class="oc-a-flower oc-a-flower-2"></span>
							<span class="oc-a-flower oc-a-flower-3"></span>
							<span class="oc-a-flower oc-a-flower-4"></span>
							<span class="oc-a-flower oc-a-flower-5"></span>
							<span class="oc-a-flower oc-a-flower-6"></span>
						</div>
						<div class="oc-a-bunny" class:hop={correct} aria-hidden="true">
							<span class="oc-a-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-a-house">
							<span class="oc-a-chimney" aria-hidden="true">
								<i class="oc-a-smoke oc-a-smoke-1"></i>
								<i class="oc-a-smoke oc-a-smoke-2"></i>
								<i class="oc-a-smoke oc-a-smoke-3"></i>
							</span>
							<span class="oc-a-roof" aria-hidden="true"></span>
							<span class="oc-a-awning" aria-hidden="true"></span>
							<div class="oc-a-wall">
								<span class="oc-a-lantern oc-a-lantern-l" aria-hidden="true"></span>
								<span class="oc-a-lantern oc-a-lantern-r" aria-hidden="true"></span>
								<div class="oc-a-window">
									<span class="oc-a-curtain oc-a-curtain-l" aria-hidden="true"></span>
									<span class="oc-a-curtain oc-a-curtain-r" aria-hidden="true"></span>
									<span class="oc-a-window-shine" aria-hidden="true"></span>
									{@render subjectArt()}
								</div>
								<span class="oc-a-flowerbox" aria-hidden="true">
									{#each FLOWERBOX as f (f)}<i></i>{/each}
								</span>
							</div>
							<span class="oc-a-porch" aria-hidden="true"></span>
							<span class="oc-a-step oc-a-step-1" aria-hidden="true"></span>
							<span class="oc-a-step oc-a-step-2" aria-hidden="true"></span>
							<span class="oc-a-mat" aria-hidden="true"></span>
						</div>
						{@render optionsA()}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Twilight lantern drag ────────────────────────────── -->
				<div
					class="oc-stage oc-b-stage"
					data-variant="B"
					data-mechanic={active.mechanicId}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-dragging={dragMode === 'dragging' ? 'true' : 'false'}
					data-drag-hover={dragHover ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-b-scene" aria-hidden="true">
							<span class="oc-b-sky-band"></span>
							<span class="oc-b-moon"></span>
							{#each STARS as star, index (index)}
								<i
									class="oc-b-star"
									style={`--x:${star.x}%; --y:${star.y}rem; --d:${star.d}ms; --s:${star.s}rem;`}
								></i>
							{/each}
							<span class="oc-b-cloud oc-b-cloud-1"></span>
							<span class="oc-b-cloud oc-b-cloud-2"></span>
							<span class="oc-b-hills"><i></i><i></i></span>
							<span class="oc-b-grass"></span>
							<span class="oc-b-path"></span>
							<span class="oc-b-fence">
								{#each PICKETS as picket (picket)}<i></i>{/each}
							</span>
							<span class="oc-b-wire"></span>
							{#each LIGHTS as light, index (index)}
								<i
									class="oc-b-bulb oc-b-bulb-{light.tone}"
									style={`--x:${light.x}%; --y:${light.y}px; --d:${light.d}ms;`}
								></i>
							{/each}
							{#each FIREFLIES as fly, index (index)}
								<i
									class="oc-b-firefly"
									style={`--x:${fly.x}%; --y:${fly.y}%; --d:${fly.d}ms; --dx:${fly.dx}; --dy:${fly.dy};`}
								></i>
							{/each}
						</div>
						<div class="oc-b-bunny" class:hop={correct} aria-hidden="true">
							<span class="oc-b-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-b-house">
							<span class="oc-b-chimney" aria-hidden="true">
								<i class="oc-b-smoke oc-b-smoke-1"></i>
								<i class="oc-b-smoke oc-b-smoke-2"></i>
							</span>
							<span class="oc-b-roof" aria-hidden="true"></span>
							<span class="oc-b-awning" aria-hidden="true"></span>
							<div class="oc-b-wall">
								<span class="oc-b-lamp oc-b-lamp-l" aria-hidden="true"></span>
								<span class="oc-b-lamp oc-b-lamp-r" aria-hidden="true"></span>
								<div class="oc-b-window">
									<span class="oc-b-window-glow" aria-hidden="true"></span>
									<span class="oc-b-curtain oc-b-curtain-l" aria-hidden="true"></span>
									<span class="oc-b-curtain oc-b-curtain-r" aria-hidden="true"></span>
									<div
										class="oc-b-card"
										class:dragging={dragMode === 'dragging'}
										data-drag="b-card"
										data-subject={current.subject}
										role="img"
										aria-label={m.openclosed_prompt()}
										onpointerdown={onCardPointerDown}
									>
										<span class="oc-b-card-tape oc-b-card-tape-1" aria-hidden="true"></span>
										<span class="oc-b-card-tape oc-b-card-tape-2" aria-hidden="true"></span>
										{@render subjectArt()}
									</div>
									<span class="oc-b-card-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								</div>
								<span class="oc-b-sill" aria-hidden="true"></span>
							</div>
							<span class="oc-b-porch" aria-hidden="true"></span>
							<span class="oc-b-step oc-b-step-1" aria-hidden="true"></span>
							<span class="oc-b-step oc-b-step-2" aria-hidden="true"></span>
						</div>
						{@render optionsB()}
					{/if}
				</div>
			{:else}
				<!-- ── C — Sunrise knob-pull porch ──────────────────────────── -->
				<div
					class="oc-stage oc-c-stage"
					data-variant="C"
					data-mechanic={active.mechanicId}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-subject={current.subject}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pulling={pullValue ?? ''}
					data-pull={pullValue ? Math.round((pullPx / KNOB_PULL_PX) * 100) : 0}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="oc-c-scene" aria-hidden="true">
							<span class="oc-c-sky-glow"></span>
							<span class="oc-c-sun"></span>
							<span class="oc-c-cloud oc-c-cloud-1"></span>
							<span class="oc-c-cloud oc-c-cloud-2"></span>
							<span class="oc-c-cloud oc-c-cloud-3"></span>
							{#each BIRDS as bird (bird)}
								<i class="oc-c-bird oc-c-bird-{bird + 1}"></i>
							{/each}
							<span class="oc-c-hills"><i></i><i></i></span>
							<span class="oc-c-grass"></span>
							<span class="oc-c-path"></span>
							<span class="oc-c-fence">
								{#each PICKETS as picket (picket)}<i></i>{/each}
							</span>
							<span class="oc-c-bunting">
								{#each FLAGS as flag, index (index)}
									<i style={`--y:${flag.y}; --d:${flag.d}ms;`}></i>
								{/each}
							</span>
							<span class="oc-c-butterfly oc-c-butterfly-1"></span>
							<span class="oc-c-butterfly oc-c-butterfly-2"></span>
							<span class="oc-c-flower oc-c-flower-1"></span>
							<span class="oc-c-flower oc-c-flower-2"></span>
							<span class="oc-c-flower oc-c-flower-3"></span>
							<span class="oc-c-flower oc-c-flower-4"></span>
							<span class="oc-c-wateringcan"></span>
						</div>
						<div class="oc-c-bunny" class:hop={correct} aria-hidden="true">
							<span class="oc-c-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="oc-c-house">
							<span class="oc-c-chimney" aria-hidden="true">
								<i class="oc-c-smoke oc-c-smoke-1"></i>
								<i class="oc-c-smoke oc-c-smoke-2"></i>
							</span>
							<span class="oc-c-roof" aria-hidden="true"></span>
							<span class="oc-c-awning" aria-hidden="true"></span>
							<div class="oc-c-wall">
								<span class="oc-c-lantern oc-c-lantern-l" aria-hidden="true"></span>
								<span class="oc-c-lantern oc-c-lantern-r" aria-hidden="true"></span>
								<div class="oc-c-window">
									<span class="oc-c-curtain oc-c-curtain-l" aria-hidden="true"></span>
									<span class="oc-c-curtain oc-c-curtain-r" aria-hidden="true"></span>
									<span class="oc-c-window-shine" aria-hidden="true"></span>
									{@render subjectArt()}
								</div>
								<span class="oc-c-flowerbox" aria-hidden="true">
									{#each FLOWERBOX as f (f)}<i></i>{/each}
								</span>
							</div>
							<span class="oc-c-porch" aria-hidden="true"></span>
							<span class="oc-c-step oc-c-step-1" aria-hidden="true"></span>
							<span class="oc-c-step oc-c-step-2" aria-hidden="true"></span>
							<span class="oc-c-mat" aria-hidden="true"></span>
						</div>
						{@render optionsC()}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback oc-feedback"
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
					<dd data-state="progress">{statePanel.progress}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Open or closed">
		<h2>
			Shared art reused
			<small>
				<code>OpenClosedArt</code> renders all 6 door/box/book subjects; <code>BunnyFace</code>
				(<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon win frame) and
				<code>Confetti</code> complete the porch scenes — existing shared art only, no new art keys, stickers
				or messages in this iteration round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SUBJECTS as subject (subject)}
				<figure class="cue-item" data-subject={subject}>
					<span class="cue-art"><OpenClosedArt {subject} /></span>
					<figcaption>
						<code>open-closed.{subject}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face-happy">
				<span class="cue-art"><BunnyFace emotion="happy" /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="apple">
				<span class="cue-art"><FruitArt fruit="apple" /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
		</div>
	</section>
</div>

{#if iteration === 'B' && dragMode === 'dragging' && dragGhost}
	<div
		class="oc-b-ghost"
		data-ghost="b"
		aria-hidden="true"
		style={`left:${dragGhost.x}px; top:${dragGhost.y}px;`}
	>
		<div class="oc-b-ghost-card">
			<OpenClosedArt subject={current.subject} />
		</div>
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 66rem;
		margin: 0 auto;
		padding: 0 clamp(0.65rem, 2.2vw, 1.3rem) 4.2rem;
	}

	.proto-banner {
		position: relative;
		margin: 2.75rem 0 0.9rem;
		padding: 1.15rem 1.4rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 94% 8%, rgba(255, 208, 126, 0.35), transparent 34%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.45rem 1.2rem rgba(150, 110, 60, 0.1);
		overflow: hidden;
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.42rem 0 0.38rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.55;
		font-size: 0.92rem;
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
		gap: 0.7rem;
		margin: 0.95rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding: 0.68rem 0.75rem;
		border-radius: 1.1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		box-shadow: 0 0.25rem 0.6rem rgba(150, 110, 60, 0.07);
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.45rem 0.9rem rgba(150, 110, 60, 0.13);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: linear-gradient(135deg, #fff6e2, #fff0d6);
		box-shadow: 0 0.35rem 0.9rem rgba(245, 166, 35, 0.24);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffbd4a, #f5a623);
		color: #ffffff;
		font-weight: 800;
		box-shadow: 0 0.16rem 0 #c4841a;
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
		margin-top: 0.18rem;
		font-size: 0.71rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 17rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1.1rem 1.2rem 0.9rem;
		min-width: 0;
		border-radius: 1.7rem;
		border-color: #f0dfc8;
		background:
			radial-gradient(circle at 50% -10%, rgba(255, 219, 160, 0.28), transparent 42%), var(--card);
		box-shadow: 0 0.5rem 1.5rem rgba(122, 84, 52, 0.12);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.22rem 0 0.18rem;
		text-align: center;
		font-size: 1.85rem;
		line-height: 1.12;
	}

	.proto-sub {
		margin: 0 auto 0.5rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.45;
	}

	.oc-topline {
		display: flex;
		justify-content: center;
		align-items: center;
		margin: 0.1rem 0 0.35rem;
	}

	.oc-pips {
		margin: 0;
		gap: 0.55rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		background: rgba(255, 243, 222, 0.85);
		border: 1px solid #f3e2c6;
	}

	.oc-pip {
		position: relative;
		display: block;
		width: 1.28rem;
		height: 1.28rem;
		padding: 0;
		border: 2px solid #e2cda9;
		background-color: rgb(234, 217, 189);
		box-shadow: inset 0 0.12rem 0.2rem rgba(130, 85, 30, 0.16);
		transition: background-color 180ms ease;
	}

	.oc-pip i {
		position: absolute;
		left: 24%;
		top: 16%;
		width: 30%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		opacity: 0.55;
	}

	.oc-pip.full {
		border-color: #d9921a;
		background-color: rgb(245, 166, 35);
		box-shadow:
			inset 0 0.12rem 0.2rem rgba(255, 255, 255, 0.35),
			0 0 0.55rem rgba(245, 166, 35, 0.5);
		transform: scale(1.12);
	}

	.oc-prompt {
		position: relative;
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 1.7rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.oc-prompt::before,
	.oc-prompt::after {
		content: '✦';
		display: inline-block;
		margin: 0 0.45rem;
		color: #f5a623;
		font-size: 0.72em;
		vertical-align: 0.12em;
		animation: oc-sparkle 2.8s ease-in-out infinite;
	}

	.oc-prompt::after {
		animation-delay: -1.4s;
	}

	.oc-prompt-text {
		color: #b4651a;
		background: linear-gradient(180deg, transparent 62%, rgba(255, 205, 110, 0.5) 62%);
		padding: 0 0.15rem;
		border-radius: 0.2rem;
	}

	.oc-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.oc-helper {
		margin: 0.42rem auto 0.1rem;
		max-width: 34rem;
		text-align: center;
		font-size: 0.87rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.36rem 0.75rem;
		border-radius: 999px;
		background-color: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		box-shadow: inset 0 0 0 1px rgba(214, 160, 90, 0.35);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.oc-helper.good {
		background-color: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		box-shadow: inset 0 0 0 1px rgba(93, 168, 95, 0.4);
	}

	.oc-helper.retry {
		background-color: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		box-shadow: inset 0 0 0 1px rgba(228, 87, 79, 0.4);
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.oc-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.55rem;
		border: 3px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.oc-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.oc-subject-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.oc-subject-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
	}

	.oc-options {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 27.5rem;
		margin-left: auto;
		margin-right: auto;
	}

	.oc-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.42rem;
		width: 100%;
		min-width: 44px;
		min-height: 44px;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			filter 180ms ease;
	}

	.oc-option:disabled {
		cursor: default;
	}

	.oc-option:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.oc-option.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.55rem 1rem rgba(140, 90, 20, 0.26) !important;
		animation: oc-good-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.oc-option.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28),
			0 0.5rem 0.9rem rgba(140, 50, 40, 0.24) !important;
		animation: oc-wobble 420ms ease-in-out 1;
	}

	.oc-option-label {
		display: inline-block;
		padding: 0.12rem 0.62rem;
		border-radius: 999px;
		background: #fff7ec;
		color: #7a3a12;
		font-size: 0.98rem;
		font-weight: 800;
		line-height: 1.3;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 55, 20, 0.18);
		pointer-events: none;
		transition: transform 180ms ease;
	}

	.oc-option:hover:not(:disabled) .oc-option-label,
	.oc-option:focus-visible .oc-option-label {
		transform: translateY(-1px) scale(1.04);
	}

	@keyframes oc-good-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.055) rotate(-1.6deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.2rem) scale(1.03);
		}
	}

	@keyframes oc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		18% {
			transform: translateX(-0.34rem) rotate(-4.5deg);
		}
		38% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		58% {
			transform: translateX(-0.25rem) rotate(-3deg);
		}
		78% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.oc-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.oc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.75),
			0 0 0.5rem rgba(255, 200, 90, 0.8);
		animation: oc-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.oc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.oc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.oc-spark:nth-child(4n) {
		width: 0.44rem;
		height: 0.44rem;
	}

	@keyframes oc-spark-fly {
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

	.oc-feedback {
		margin-bottom: 0.1rem;
		min-height: 2.7rem;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 1.55rem;
		letter-spacing: 0.01em;
	}

	.oc-feedback.good {
		text-shadow: 0 0.12rem 0 rgba(255, 255, 255, 0.6);
	}

	@keyframes oc-sparkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.85) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.15) rotate(18deg);
		}
	}

	/* ── Shared bunny ──────────────────────────────────────────────────────── */
	.oc-a-bunny,
	.oc-b-bunny,
	.oc-c-bunny {
		position: absolute;
		z-index: 4;
	}

	.oc-a-bunny :global(svg),
	.oc-b-bunny :global(svg),
	.oc-c-bunny :global(svg) {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.28rem 0.32rem rgba(70, 45, 20, 0.28));
	}

	.oc-a-bunny-shadow,
	.oc-b-bunny-shadow,
	.oc-c-bunny-shadow {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: -0.18rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(60, 40, 20, 0.22);
		filter: blur(1px);
	}

	.oc-a-bunny.hop,
	.oc-b-bunny.hop,
	.oc-c-bunny.hop {
		animation: oc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes oc-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		34% {
			transform: translateY(-0.9rem) rotate(-5deg);
		}
		64% {
			transform: translateY(0) rotate(3.5deg);
		}
		82% {
			transform: translateY(-0.32rem) rotate(-1.5deg);
		}
	}

	@keyframes oc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.07);
		}
	}

	@keyframes oc-sun-rays {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes oc-cloud-drift {
		from {
			transform: translateX(-0.8rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes oc-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.34rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes oc-lamp-flicker {
		0%,
		100% {
			opacity: 0.82;
		}
		45% {
			opacity: 1;
		}
		62% {
			opacity: 0.9;
		}
	}

	@keyframes oc-smoke-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		22% {
			opacity: 0.75;
		}
		100% {
			opacity: 0;
			transform: translate(var(--smoke-x, -0.5rem), -2.4rem) scale(1.55);
		}
	}

	/* ── A — Golden-hour hinge doors (gh-) ─────────────────────────────────── */
	.oc-a-stage {
		background: linear-gradient(
			180deg,
			#ffd9a0 0%,
			#ffe9c4 22%,
			#fff3da 40%,
			#f8dcaa 58%,
			#cfe1a0 58.2%,
			#b9d486 100%
		);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #e7c898;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.32),
			0 0.7rem 1.5rem rgba(150, 98, 40, 0.18);
	}

	.oc-a-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.oc-a-sky-glow {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(ellipse 70% 42% at 76% 12%, rgba(255, 224, 130, 0.72), transparent 72%),
			radial-gradient(ellipse 46% 28% at 10% 28%, rgba(255, 184, 140, 0.32), transparent 72%);
	}

	.oc-a-sun {
		position: absolute;
		top: 1.05rem;
		right: 10%;
		width: 4.1rem;
		height: 4.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 38% 32%,
			#fffbe0 0 18%,
			#ffe27a 42%,
			#ffb93e 78%,
			#f59a23 100%
		);
		box-shadow:
			0 0 0 0.5rem rgba(255, 226, 130, 0.3),
			0 0 2.6rem 0.9rem rgba(255, 200, 90, 0.55);
		animation: oc-sun-pulse 4.2s ease-in-out infinite;
		z-index: 1;
	}

	.oc-a-sun::before {
		content: '';
		position: absolute;
		inset: -1.25rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 232, 150, 0.62) 0 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		animation: oc-sun-rays 28s linear infinite;
	}

	.oc-a-cloud {
		position: absolute;
		width: 5.8rem;
		height: 2.2rem;
		background:
			radial-gradient(circle 0.85rem at 22% 64%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 1.12rem at 48% 44%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 0.78rem at 76% 68%, #fff 0 97%, transparent 100%),
			radial-gradient(ellipse 1.85rem 0.5rem at 50% 78%, #fff 0 97%, transparent 100%);
		opacity: 0.92;
		filter: drop-shadow(0 0.3rem 0.4rem rgba(230, 150, 80, 0.16));
		animation: oc-cloud-drift 12s ease-in-out infinite alternate;
		z-index: 1;
	}

	.oc-a-cloud-1 {
		top: 1.1rem;
		left: 12%;
	}

	.oc-a-cloud-2 {
		top: 2.4rem;
		left: 42%;
		scale: 0.72;
		opacity: 0.8;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.oc-a-cloud-3 {
		top: 0.5rem;
		right: 25%;
		scale: 0.56;
		opacity: 0.7;
		animation-duration: 17s;
	}

	.oc-a-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.2rem;
		height: 6.2rem;
		z-index: 1;
	}

	.oc-a-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.oc-a-hill-1 {
		left: -10%;
		width: 62%;
		height: 4.8rem;
		background: linear-gradient(180deg, #e9c987, #d8b168);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.22);
	}

	.oc-a-hill-2 {
		right: -12%;
		width: 66%;
		height: 5.4rem;
		background: linear-gradient(180deg, #dcb872, #c9a15c);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.18);
	}

	.oc-a-hill-3 {
		left: 28%;
		width: 48%;
		height: 3.5rem;
		background: #e7ca8e;
		opacity: 0.85;
	}

	.oc-a-bushes {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.9rem;
		height: 2.2rem;
		z-index: 1;
		background:
			radial-gradient(circle at 5% 100%, #8bbd61 0 1.65rem, transparent 1.7rem),
			radial-gradient(circle at 17% 100%, #9bcb6f 0 1.2rem, transparent 1.25rem),
			radial-gradient(circle at 86% 100%, #8bbd61 0 1.7rem, transparent 1.75rem),
			radial-gradient(circle at 96% 100%, #a3d076 0 1.15rem, transparent 1.2rem);
	}

	.oc-a-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.4rem;
		bottom: 0;
		background:
			radial-gradient(ellipse 54% 40% at 76% 0%, rgba(255, 236, 160, 0.5), transparent 72%),
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.09) 0 1.2rem,
				transparent 1.2rem 2.4rem
			),
			linear-gradient(180deg, #cfe3a2 0%, #b6d484 45%, #9cc56e 100%);
	}

	.oc-a-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 9rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 100%, rgba(255, 240, 205, 0.62), transparent 72%);
	}

	.oc-a-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.95rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.4rem;
		height: 1.9rem;
		z-index: 1;
	}

	.oc-a-fence::before,
	.oc-a-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffaef, #ecdcbe);
		box-shadow: 0 0.12rem 0.2rem rgba(120, 80, 35, 0.16);
	}

	.oc-a-fence::before {
		top: 0.55rem;
	}

	.oc-a-fence::after {
		top: 1.3rem;
	}

	.oc-a-fence i {
		display: block;
		width: 0.72rem;
		height: 2.25rem;
		margin-top: -0.15rem;
		background: linear-gradient(90deg, #fffaf0, #f1e2c8);
		clip-path: polygon(0 16%, 50% 0, 100% 16%, 100% 100%, 0 100%);
		box-shadow: 0 0.15rem 0.22rem rgba(120, 80, 35, 0.14);
	}

	.oc-a-butterfly,
	.oc-c-butterfly {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 0.78rem;
		animation: oc-butterfly-flutter 3s ease-in-out infinite;
	}

	.oc-a-butterfly-1 {
		top: 2.1rem;
		left: 31%;
	}

	.oc-a-butterfly-2 {
		top: 4.35rem;
		left: 21%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
		transform: scale(0.82);
	}

	.oc-a-butterfly::before,
	.oc-a-butterfly::after,
	.oc-c-butterfly::before,
	.oc-c-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.6rem;
		height: 0.72rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.13rem rgba(255, 255, 255, 0.38);
	}

	.oc-a-butterfly::before,
	.oc-c-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.oc-a-butterfly::after,
	.oc-c-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.oc-a-flower,
	.oc-c-flower {
		position: absolute;
		z-index: 3;
		width: 0.95rem;
		height: 1.75rem;
	}

	.oc-a-flower::before,
	.oc-c-flower::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.95rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 28%, #fff7ec 30% 100%);
		box-shadow:
			0.48rem 0 0 -0.15rem #ffffff,
			-0.48rem 0 0 -0.15rem #ffffff,
			0 0.48rem 0 -0.15rem #ffffff,
			0 -0.48rem 0 -0.15rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.oc-a-flower::after,
	.oc-c-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.82rem;
		width: 0.16rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #6aa84f, #4d8a3d);
	}

	.oc-a-flower-1 {
		left: 1rem;
		top: 8.15rem;
	}

	.oc-a-flower-2 {
		left: 3.3rem;
		top: 8.95rem;
		transform: scale(0.82);
	}

	.oc-a-flower-2::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #ffd9e2 30% 100%);
	}

	.oc-a-flower-3 {
		right: 1.1rem;
		top: 8.2rem;
	}

	.oc-a-flower-3::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #ffe6b8 30% 100%);
	}

	.oc-a-flower-4 {
		right: 3.4rem;
		top: 9rem;
		transform: scale(0.8);
	}

	.oc-a-flower-5 {
		left: 1.8rem;
		bottom: 1.5rem;
	}

	.oc-a-flower-6 {
		right: 1.9rem;
		bottom: 1.6rem;
	}

	.oc-a-bunny {
		top: 5.95rem;
		left: 3.2%;
		width: 4.7rem;
		height: 4.7rem;
	}

	.oc-a-house {
		position: relative;
		z-index: 2;
		width: min(88%, 23rem);
		margin: 8.35rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.oc-a-chimney {
		position: absolute;
		top: -1.45rem;
		right: 2.5rem;
		width: 1.4rem;
		height: 2.5rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: repeating-linear-gradient(180deg, #c9755a 0 0.4rem, #b5634c 0.4rem 0.48rem);
		box-shadow:
			inset -0.22rem 0 0 rgba(90, 40, 25, 0.18),
			0 0.15rem 0.2rem rgba(90, 50, 25, 0.2);
		z-index: 0;
	}

	.oc-a-chimney::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.34rem;
		border-radius: 0.16rem;
		background: #8f4a3a;
	}

	.oc-a-smoke {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.82);
		animation: oc-smoke-rise 4.4s ease-out infinite;
	}

	.oc-a-smoke-2 {
		animation-delay: -1.5s;
		--smoke-x: 0.55rem;
	}

	.oc-a-smoke-3 {
		animation-delay: -2.9s;
		--smoke-x: -0.2rem;
	}

	.oc-a-roof {
		position: relative;
		z-index: 1;
		display: block;
		width: 106%;
		height: 1.9rem;
		border-radius: 0.95rem 0.95rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.12) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			repeating-linear-gradient(
				180deg,
				transparent 0 0.5rem,
				rgba(90, 40, 25, 0.22) 0.5rem 0.56rem
			),
			linear-gradient(180deg, #b85c45 0%, #964634 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 220, 190, 0.35),
			0 0.25rem 0.45rem rgba(90, 45, 25, 0.26);
	}

	.oc-a-awning {
		position: relative;
		z-index: 3;
		display: block;
		width: 98%;
		height: 1.55rem;
		margin-top: 0.26rem;
		border-radius: 0.55rem 0.55rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.25rem, #fff7ec 1.25rem 2.5rem);
		box-shadow:
			0 0.28rem 0.5rem rgba(120, 60, 25, 0.25),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4);
	}

	.oc-a-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.25rem, #fff7ec 1.25rem 2.5rem);
		-webkit-mask-image: radial-gradient(circle at 0.625rem 0, #000 0 0.55rem, transparent 0.57rem);
		mask-image: radial-gradient(circle at 0.625rem 0, #000 0 0.55rem, transparent 0.57rem);
		-webkit-mask-size: 1.25rem 100%;
		mask-size: 1.25rem 100%;
		-webkit-mask-repeat: repeat-x;
		mask-repeat: repeat-x;
		filter: drop-shadow(0 0.18rem 0.16rem rgba(120, 60, 25, 0.22));
	}

	.oc-a-wall {
		position: relative;
		z-index: 1;
		width: 90%;
		margin-top: -0.1rem;
		padding: 0.85rem 0.8rem 1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		border-radius: 0 0 0.9rem 0.9rem;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 0.95rem,
				rgba(185, 130, 80, 0.16) 1rem 1.06rem
			),
			linear-gradient(180deg, #fff5e2 0%, #f8e4c5 100%);
		box-shadow:
			inset 0.22rem 0 0 rgba(255, 255, 255, 0.5),
			inset -0.35rem 0 0 rgba(150, 90, 40, 0.12),
			0 0.5rem 0.8rem rgba(100, 60, 25, 0.22);
	}

	.oc-a-lantern {
		position: absolute;
		top: 1.15rem;
		width: 1.15rem;
		height: 1.75rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid #7c5327;
		background: radial-gradient(circle at 50% 45%, #fff6c2 0 24%, #ffcf5e 56%, #d98f2a 100%);
		box-shadow:
			0 0 0.9rem rgba(255, 205, 90, 0.78),
			inset 0 0 0.25rem rgba(140, 80, 20, 0.4);
		animation: oc-lamp-flicker 3.6s ease-in-out infinite;
	}

	.oc-a-lantern::before {
		content: '';
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 0.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.18rem 0.18rem 0 0;
		background: #7c5327;
	}

	.oc-a-lantern-l {
		left: 0.95rem;
	}

	.oc-a-lantern-r {
		right: 0.95rem;
		animation-delay: -1.8s;
	}

	.oc-a-window {
		position: relative;
		z-index: 2;
		width: 9.6rem;
		height: 9.6rem;
		border-radius: 50%;
		border: 0.4rem solid #c58a4d;
		background: linear-gradient(180deg, #fffdf5 0%, #f7e7ca 100%);
		box-shadow:
			0 0 0 0.26rem #8a5726,
			inset 0 0 1.3rem rgba(255, 190, 90, 0.58),
			0 0.45rem 0.8rem rgba(90, 50, 20, 0.28);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.oc-a-window::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow: inset 0 0.3rem 0.7rem rgba(120, 70, 25, 0.25);
		pointer-events: none;
		z-index: 4;
	}

	.oc-a-window .oc-subject-art {
		width: 7.2rem;
		height: 7.2rem;
		border-radius: 50%;
		overflow: hidden;
	}

	.oc-a-window .oc-subject-art :global(svg) {
		border-radius: 50%;
	}

	.oc-a-window-shine {
		position: absolute;
		left: 12%;
		top: 10%;
		width: 2.6rem;
		height: 1.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.45);
		transform: rotate(-32deg);
		filter: blur(1px);
		z-index: 3;
		pointer-events: none;
	}

	.oc-a-curtain {
		position: absolute;
		top: -0.2rem;
		width: 3.1rem;
		height: 4.5rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.4rem, #ffe1e1 0.4rem 0.8rem);
		opacity: 0.96;
		z-index: 3;
		pointer-events: none;
		box-shadow: 0 0.25rem 0.4rem rgba(120, 60, 40, 0.18);
	}

	.oc-a-curtain::after {
		content: '';
		position: absolute;
		bottom: 0.4rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0.08rem 0.1rem rgba(255, 255, 255, 0.5);
	}

	.oc-a-curtain-l {
		left: -0.35rem;
		border-radius: 0 0 100% 0;
		transform: rotate(-4deg);
	}

	.oc-a-curtain-l::after {
		right: 0.38rem;
	}

	.oc-a-curtain-r {
		right: -0.35rem;
		border-radius: 0 0 0 100%;
		transform: rotate(4deg);
	}

	.oc-a-curtain-r::after {
		left: 0.38rem;
	}

	.oc-a-flowerbox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.32rem;
		width: 8rem;
		height: 1.35rem;
		margin-top: -0.55rem;
		padding: 0 0.6rem 0.24rem;
		border-radius: 0.22rem 0.22rem 0.65rem 0.65rem;
		border: 2px solid #7c4722;
		background: linear-gradient(180deg, #bd7a43 0%, #9c5d2e 100%);
		box-shadow:
			0 0.25rem 0.4rem rgba(80, 45, 20, 0.28),
			inset 0 0.16rem 0 rgba(255, 220, 170, 0.35);
	}

	.oc-a-flowerbox::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: -0.3rem;
		height: 0.42rem;
		border-radius: 999px;
		background:
			radial-gradient(circle at 10% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 30% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 50% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 70% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 90% 60%, #6aa84f 0 0.24rem, transparent 0.26rem);
	}

	.oc-a-flowerbox i {
		display: block;
		width: 0.9rem;
		height: 0.9rem;
		margin-bottom: 0.28rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 45, 20, 0.25);
	}

	.oc-a-flowerbox i:nth-child(2n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #ffd166 62% 100%);
	}

	.oc-a-flowerbox i:nth-child(3n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #ffb3c1 62% 100%);
	}

	.oc-a-porch {
		position: relative;
		z-index: 3;
		display: block;
		width: 100%;
		height: 0.95rem;
		border-radius: 0.4rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.4rem, rgba(70, 38, 12, 0.35) 2.4rem 2.5rem),
			linear-gradient(180deg, #c98a4e, #a86d34);
		box-shadow:
			0 0.24rem 0 #855222,
			0 0.5rem 0.6rem rgba(70, 40, 15, 0.25);
	}

	.oc-a-step {
		display: block;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #c98a4e, #a66b33);
		box-shadow: 0 0.16rem 0 #855222;
	}

	.oc-a-step-1 {
		width: 72%;
		height: 0.55rem;
		margin-top: 0.32rem;
	}

	.oc-a-step-2 {
		width: 50%;
		height: 0.45rem;
		margin-top: 0.28rem;
	}

	.oc-a-mat {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 5rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #d98a8a;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.45rem, #fff7ec 0.45rem 0.9rem);
		box-shadow: 0 0.12rem 0.25rem rgba(80, 45, 20, 0.2);
		z-index: 4;
	}

	.oc-a-options {
		margin-top: 0.8rem;
		gap: 0.85rem;
	}

	.oc-a-door {
		min-height: 6.95rem;
		padding: 0.42rem 0.42rem 0.5rem;
		border-radius: 1.1rem 1.1rem 0.65rem 0.65rem;
		border: 0.24rem solid #8a5726;
		background: linear-gradient(180deg, #c98a4e 0%, #a86d34 100%);
		box-shadow:
			0 0.34rem 0 #6f4620,
			0 0.55rem 0.8rem rgba(70, 40, 15, 0.28),
			inset 0 0.12rem 0 rgba(255, 225, 180, 0.35);
	}

	.oc-a-door:hover:not(:disabled) {
		transform: translateY(-0.28rem);
		box-shadow:
			0 0.44rem 0 #6f4620,
			0 0.8rem 1rem rgba(70, 40, 15, 0.3),
			0 0 0 0.18rem rgba(255, 205, 110, 0.55);
	}

	.oc-a-door:active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.985);
	}

	.oc-a-door-frame {
		position: relative;
		display: block;
		width: 100%;
		height: 4.35rem;
		border-radius: 0.72rem 0.72rem 0.42rem 0.42rem;
		background: linear-gradient(180deg, #3b2414 0%, #5a3a20 60%, #7a5228 100%);
		overflow: hidden;
		perspective: 380px;
		box-shadow: inset 0 0.18rem 0.4rem rgba(0, 0, 0, 0.45);
	}

	.oc-a-door-light {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 30% 50%, #fff0b8 0%, #ffc95c 45%, #e9962e 100%);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.oc-a-door-face {
		position: absolute;
		inset: 0;
		display: block;
		border-radius: 0.6rem 0.6rem 0.32rem 0.32rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.5rem,
				rgba(120, 70, 20, 0.18) 1.5rem 1.56rem
			),
			linear-gradient(180deg, #f6d38c 0%, #e0a850 100%);
		box-shadow:
			inset 0.14rem 0 0 rgba(255, 255, 255, 0.35),
			inset -0.2rem 0 0.3rem rgba(120, 70, 20, 0.25),
			0 0.2rem 0.4rem rgba(40, 20, 10, 0.35);
		transform-origin: left center;
		transition:
			transform 260ms cubic-bezier(0.3, 1.2, 0.5, 1),
			filter 200ms ease;
		will-change: transform;
	}

	.oc-a-door:hover:not(:disabled) .oc-a-door-face,
	.oc-a-door:focus-visible .oc-a-door-face {
		transform: perspective(420px) rotateY(-18deg);
	}

	.oc-a-door-panel {
		position: absolute;
		left: 17%;
		right: 30%;
		border-radius: 0.28rem;
		border: 2px solid rgba(140, 90, 35, 0.5);
		background: linear-gradient(180deg, rgba(255, 242, 205, 0.45), rgba(200, 140, 70, 0.24));
		box-shadow: inset 0 0.1rem 0.2rem rgba(100, 60, 20, 0.22);
	}

	.oc-a-door-panel-1 {
		top: 14%;
		height: 32%;
	}

	.oc-a-door-panel-2 {
		top: 54%;
		height: 34%;
	}

	.oc-a-door-glass {
		position: absolute;
		top: 18%;
		right: 13%;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #a86d34;
		background: radial-gradient(circle at 38% 32%, #fffbe0 0 20%, #ffca5c 62%, #d98f2a 100%);
		box-shadow:
			inset 0 0.1rem 0.2rem rgba(255, 255, 255, 0.5),
			0 0.12rem 0.2rem rgba(80, 45, 15, 0.25);
	}

	.oc-a-knob {
		position: absolute;
		right: 0.72rem;
		top: 54%;
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6c2, #ffd166 45%, #c4841a 100%);
		border: 1.5px solid #8a5726;
		box-shadow: 0 0.12rem 0.2rem rgba(60, 35, 10, 0.35);
	}

	.oc-a-hinge {
		position: absolute;
		left: 0.1rem;
		width: 0.26rem;
		height: 0.78rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #8a5726, #5f3a18);
		box-shadow: inset 0.06rem 0 0 rgba(255, 220, 170, 0.3);
	}

	.oc-a-hinge-1 {
		top: 18%;
	}

	.oc-a-hinge-2 {
		bottom: 18%;
	}

	.oc-a-door .oc-option-label {
		background: #fff7ec;
		color: #7a3a12;
		border: 1px solid rgba(138, 87, 38, 0.35);
	}

	.oc-a-door.good {
		border-color: #f5a623;
	}

	.oc-a-door.good .oc-a-door-face {
		transform: perspective(520px) rotateY(-62deg);
		background: linear-gradient(180deg, #ffe7a8 0%, #f5a623 100%);
	}

	.oc-a-door.good .oc-a-door-light {
		opacity: 1;
	}

	.oc-a-door.wrong {
		border-color: #e4574f;
	}

	.oc-a-door.wrong .oc-a-door-face {
		filter: saturate(0.62) brightness(0.92);
	}

	/* ── B — Twilight lantern drag (tl-) ──────────────────────────────────── */
	.oc-b-stage {
		background: linear-gradient(
			180deg,
			#1b1f45 0%,
			#2c2a5e 26%,
			#5a3f79 48%,
			#a55f80 64%,
			#e09578 74%,
			#f0b482 79%,
			#3a4a5c 79.2%,
			#2a3a4a 100%
		);
		padding: 0.55rem 0.75rem 1.05rem;
		border-color: #5a4a80;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.08),
			0 0.7rem 1.5rem rgba(30, 25, 70, 0.32);
	}

	.oc-b-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.oc-b-sky-band {
		position: absolute;
		left: 0;
		right: 0;
		top: 44%;
		height: 36%;
		background: radial-gradient(ellipse at 50% 100%, rgba(255, 190, 130, 0.42), transparent 70%);
	}

	.oc-b-moon {
		position: absolute;
		top: 1.15rem;
		right: 10%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		box-shadow: inset -0.76rem -0.2rem 0 0 #ffe9a8;
		transform: rotate(-20deg);
		filter: drop-shadow(0 0 0.9rem rgba(255, 233, 168, 0.65));
		animation: oc-sun-pulse 5.5s ease-in-out infinite;
		z-index: 1;
	}

	.oc-b-star {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--s, 0.18rem);
		height: var(--s, 0.18rem);
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.4rem rgba(255, 247, 214, 0.85);
		opacity: 0.85;
		animation: oc-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
		z-index: 1;
	}

	@keyframes oc-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.25);
		}
	}

	.oc-b-cloud {
		position: absolute;
		width: 6.4rem;
		height: 2rem;
		background:
			radial-gradient(circle 0.82rem at 22% 66%, rgba(186, 166, 232, 0.26) 0 97%, transparent 100%),
			radial-gradient(circle 1.05rem at 48% 48%, rgba(196, 176, 238, 0.3) 0 97%, transparent 100%),
			radial-gradient(circle 0.76rem at 76% 70%, rgba(176, 156, 224, 0.22) 0 97%, transparent 100%),
			radial-gradient(
				ellipse 1.8rem 0.46rem at 50% 80%,
				rgba(186, 166, 232, 0.24) 0 97%,
				transparent 100%
			);
		opacity: 0.9;
		animation: oc-cloud-drift 16s ease-in-out infinite alternate;
		z-index: 1;
	}

	.oc-b-cloud-1 {
		top: 2rem;
		left: 18%;
	}

	.oc-b-cloud-2 {
		top: 3.2rem;
		right: 19%;
		scale: 0.68;
		opacity: 0.72;
		animation-duration: 19s;
		animation-direction: alternate-reverse;
	}

	.oc-b-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.3rem;
		height: 6.6rem;
		z-index: 1;
	}

	.oc-b-hills i {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.oc-b-hills i:first-child {
		left: -12%;
		width: 66%;
		height: 5.2rem;
		background: linear-gradient(180deg, #3a3566, #2a2c4f);
	}

	.oc-b-hills i:last-child {
		right: -14%;
		width: 70%;
		height: 6rem;
		background: linear-gradient(180deg, #34335f, #232743);
	}

	.oc-b-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 10.5rem;
		bottom: 0;
		background:
			radial-gradient(ellipse 50% 34% at 50% 0%, rgba(255, 170, 120, 0.22), transparent 72%),
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.04) 0 1.2rem,
				transparent 1.2rem 2.4rem
			),
			linear-gradient(180deg, #3f5a55 0%, #2f4946 55%, #253b3a 100%);
	}

	.oc-b-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 9rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 100%, rgba(255, 205, 150, 0.16), transparent 72%);
	}

	.oc-b-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 10.65rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.4rem;
		height: 1.9rem;
		z-index: 1;
		opacity: 0.72;
	}

	.oc-b-fence::before,
	.oc-b-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.2rem;
		border-radius: 999px;
		background: #7a76a8;
	}

	.oc-b-fence::before {
		top: 0.55rem;
	}

	.oc-b-fence::after {
		top: 1.3rem;
	}

	.oc-b-fence i {
		display: block;
		width: 0.62rem;
		height: 2rem;
		margin-top: -0.1rem;
		background: linear-gradient(180deg, #9691c4, #6a6796);
		clip-path: polygon(0 16%, 50% 0, 100% 16%, 100% 100%, 0 100%);
	}

	.oc-b-wire {
		position: absolute;
		top: 0.55rem;
		left: 5%;
		right: 5%;
		height: 2.8rem;
		border-bottom: 2px solid rgba(255, 240, 210, 0.35);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
		z-index: 2;
	}

	.oc-b-bulb {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: 0.52rem;
		height: 0.7rem;
		border-radius: 45% 45% 55% 55%;
		transform: translate(-50%, 0);
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffcf5c 60%, #e89a2a);
		box-shadow: 0 0 0.6rem 0.14rem rgba(255, 207, 92, 0.55);
		animation: oc-bulb-glow 3.2s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
		z-index: 2;
	}

	.oc-b-bulb::before {
		content: '';
		position: absolute;
		top: -0.16rem;
		left: 50%;
		width: 0.26rem;
		height: 0.2rem;
		transform: translateX(-50%);
		border-radius: 0.08rem;
		background: #4a3a55;
	}

	.oc-b-bulb-coral {
		background: radial-gradient(circle at 40% 35%, #ffe6d8, #ff9a7a 58%, #d95f4a);
		box-shadow: 0 0 0.6rem 0.14rem rgba(255, 150, 110, 0.5);
	}

	.oc-b-bulb-cream {
		background: radial-gradient(circle at 40% 35%, #ffffff, #ffeec4 58%, #e8c489);
		box-shadow: 0 0 0.6rem 0.14rem rgba(255, 238, 196, 0.5);
	}

	@keyframes oc-bulb-glow {
		0%,
		100% {
			filter: brightness(0.92);
			opacity: 0.82;
		}
		50% {
			filter: brightness(1.18);
			opacity: 1;
		}
	}

	.oc-b-firefly {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #fff2a8;
		box-shadow: 0 0 0.65rem 0.2rem rgba(255, 225, 120, 0.82);
		animation: oc-firefly-float 5.6s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
		z-index: 3;
	}

	@keyframes oc-firefly-float {
		0%,
		100% {
			opacity: 0.25;
			transform: translate(0, 0) scale(0.8);
		}
		35% {
			opacity: 1;
			transform: translate(var(--dx, 0.6rem), var(--dy, -1rem)) scale(1.15);
		}
		70% {
			opacity: 0.65;
			transform: translate(calc(var(--dx, 0.6rem) * 0.45), calc(var(--dy, -1rem) * 1.25))
				scale(0.95);
		}
	}

	.oc-b-bunny {
		top: 7.1rem;
		left: 3.2%;
		width: 4.45rem;
		height: 4.45rem;
	}

	.oc-b-house {
		position: relative;
		z-index: 2;
		width: min(90%, 24rem);
		margin: 9.75rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.oc-b-chimney {
		position: absolute;
		top: -1.4rem;
		right: 2.6rem;
		width: 1.4rem;
		height: 2.45rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: repeating-linear-gradient(180deg, #56497d 0 0.4rem, #453a68 0.4rem 0.48rem);
		box-shadow:
			inset -0.22rem 0 0 rgba(20, 15, 45, 0.3),
			0 0.15rem 0.2rem rgba(10, 8, 30, 0.3);
		z-index: 0;
	}

	.oc-b-chimney::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.34rem;
		border-radius: 0.16rem;
		background: #2c2549;
	}

	.oc-b-smoke {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: rgba(205, 190, 240, 0.45);
		animation: oc-smoke-rise 5s ease-out infinite;
	}

	.oc-b-smoke-2 {
		animation-delay: -2.4s;
		--smoke-x: 0.55rem;
	}

	.oc-b-roof {
		position: relative;
		z-index: 1;
		display: block;
		width: 106%;
		height: 1.95rem;
		border-radius: 0.95rem 0.95rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.07) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			repeating-linear-gradient(180deg, transparent 0 0.5rem, rgba(10, 8, 35, 0.35) 0.5rem 0.56rem),
			linear-gradient(180deg, #46437a 0%, #2d2b55 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 200, 170, 0.26),
			0 0.28rem 0.5rem rgba(5, 5, 25, 0.45);
	}

	.oc-b-awning {
		position: relative;
		z-index: 3;
		display: block;
		width: 98%;
		height: 1.5rem;
		margin-top: 0.26rem;
		border-radius: 0.55rem 0.55rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #c9556b 0 1.2rem, #f3e4d6 1.2rem 2.4rem);
		box-shadow:
			0 0.3rem 0.5rem rgba(10, 8, 35, 0.4),
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.3);
	}

	.oc-b-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.6rem;
		background: repeating-linear-gradient(90deg, #c9556b 0 1.2rem, #f3e4d6 1.2rem 2.4rem);
		-webkit-mask-image: radial-gradient(circle at 0.6rem 0, #000 0 0.52rem, transparent 0.54rem);
		mask-image: radial-gradient(circle at 0.6rem 0, #000 0 0.52rem, transparent 0.54rem);
		-webkit-mask-size: 1.2rem 100%;
		mask-size: 1.2rem 100%;
		-webkit-mask-repeat: repeat-x;
		mask-repeat: repeat-x;
		filter: drop-shadow(0 0.18rem 0.16rem rgba(10, 8, 35, 0.35));
	}

	.oc-b-wall {
		position: relative;
		z-index: 1;
		width: 90%;
		margin-top: -0.1rem;
		padding: 0.95rem 0.8rem 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		border-radius: 0 0 0.9rem 0.9rem;
		background:
			repeating-linear-gradient(180deg, transparent 0 0.95rem, rgba(15, 12, 45, 0.28) 1rem 1.06rem),
			linear-gradient(180deg, #4f4779 0%, #37325d 100%);
		box-shadow:
			inset 0.2rem 0 0 rgba(255, 220, 200, 0.12),
			inset -0.35rem 0 0 rgba(10, 8, 35, 0.22),
			0 0.55rem 0.85rem rgba(5, 5, 25, 0.45);
	}

	.oc-b-lamp {
		position: absolute;
		top: 1.25rem;
		width: 1.2rem;
		height: 1.85rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid #241d3d;
		background: radial-gradient(circle at 50% 45%, #fff6c2 0 24%, #ffcf5e 56%, #d98f2a 100%);
		box-shadow:
			0 0 1.1rem 0.2rem rgba(255, 205, 90, 0.62),
			inset 0 0 0.25rem rgba(140, 80, 20, 0.4);
		animation: oc-lamp-flicker 4s ease-in-out infinite;
		z-index: 3;
	}

	.oc-b-lamp::before {
		content: '';
		position: absolute;
		top: -0.44rem;
		left: 50%;
		width: 0.52rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0 0;
		background: #241d3d;
	}

	.oc-b-lamp-l {
		left: 0.9rem;
	}

	.oc-b-lamp-r {
		right: 0.9rem;
		animation-delay: -2s;
	}

	.oc-b-window {
		position: relative;
		z-index: 2;
		width: 10.4rem;
		height: 11.4rem;
		border-radius: 5.2rem 5.2rem 1.2rem 1.2rem / 5.5rem 5.5rem 1.2rem 1.2rem;
		border: 0.4rem solid #b98a6a;
		background: radial-gradient(circle at 50% 45%, #ffe9b0 0 20%, #f6c273 48%, #c97f4a 100%);
		box-shadow:
			0 0 0 0.28rem #5a4566,
			0 0 2.8rem 0.7rem rgba(255, 190, 110, 0.42),
			inset 0 0 1.4rem rgba(255, 225, 150, 0.55),
			0 0.45rem 0.8rem rgba(5, 5, 25, 0.4);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.oc-b-window-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			circle at 50% 50%,
			rgba(255, 246, 210, 0.85) 0 26%,
			transparent 68%
		);
		animation: oc-window-glow 4.6s ease-in-out infinite;
		pointer-events: none;
	}

	@keyframes oc-window-glow {
		0%,
		100% {
			opacity: 0.65;
		}
		50% {
			opacity: 1;
		}
	}

	.oc-b-curtain {
		position: absolute;
		top: -0.2rem;
		width: 2.9rem;
		height: 4.6rem;
		background: repeating-linear-gradient(90deg, #c95b77 0 0.4rem, #f3b8c2 0.4rem 0.8rem);
		opacity: 0.95;
		z-index: 4;
		pointer-events: none;
		box-shadow: 0 0.25rem 0.4rem rgba(40, 20, 50, 0.32);
	}

	.oc-b-curtain-l {
		left: -0.3rem;
		border-radius: 0 0 100% 0;
		transform: rotate(-4deg);
	}

	.oc-b-curtain-r {
		right: -0.3rem;
		border-radius: 0 0 0 100%;
		transform: rotate(4deg);
	}

	.oc-b-card {
		position: relative;
		z-index: 5;
		width: 7.3rem;
		height: 7.3rem;
		padding: 0.42rem;
		border-radius: 1.05rem;
		border: 3px solid #fff7e8;
		background: #fffaf0;
		box-shadow:
			0 0.35rem 0 #d9bfa0,
			0 0.55rem 0.9rem rgba(30, 20, 50, 0.42),
			0 0 0 0.24rem rgba(255, 215, 130, 0.55);
		transform: rotate(-2.5deg);
		cursor: grab;
		touch-action: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			opacity 160ms ease;
	}

	.oc-b-card:hover {
		transform: rotate(0deg) translateY(-0.18rem) scale(1.03);
		box-shadow:
			0 0.4rem 0 #d9bfa0,
			0 0.75rem 1.05rem rgba(30, 20, 50, 0.46),
			0 0.55rem 0.25rem rgba(255, 205, 100, 0.62);
	}

	.oc-b-card:active {
		cursor: grabbing;
	}

	.oc-b-card.dragging {
		opacity: 0.32;
		transform: rotate(0deg) scale(0.94);
	}

	.oc-b-card .oc-subject-art {
		border-radius: 0.62rem;
		overflow: hidden;
	}

	.oc-b-card-tape {
		position: absolute;
		top: -0.34rem;
		width: 1.5rem;
		height: 0.62rem;
		border-radius: 0.12rem;
		background: rgba(255, 214, 130, 0.85);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 20, 0.22);
		z-index: 6;
		pointer-events: none;
	}

	.oc-b-card-tape-1 {
		left: -0.32rem;
		transform: rotate(-32deg);
	}

	.oc-b-card-tape-2 {
		right: -0.32rem;
		transform: rotate(32deg);
	}

	.oc-b-card-dots {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		display: flex;
		gap: 0.26rem;
		transform: translateX(-50%);
		z-index: 6;
		pointer-events: none;
	}

	.oc-b-card-dots i {
		display: block;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #fff3d4;
		box-shadow: 0 0 0.35rem rgba(255, 220, 140, 0.85);
		animation: oc-dot-pulse 1.8s ease-in-out infinite;
	}

	.oc-b-card-dots i:nth-child(2) {
		animation-delay: -0.3s;
	}

	.oc-b-card-dots i:nth-child(3) {
		animation-delay: -0.6s;
	}

	@keyframes oc-dot-pulse {
		0%,
		100% {
			transform: translateY(0);
			opacity: 0.6;
		}
		50% {
			transform: translateY(-0.2rem);
			opacity: 1;
		}
	}

	.oc-b-sill {
		position: relative;
		z-index: 3;
		display: block;
		width: 86%;
		height: 0.78rem;
		margin-top: 0.22rem;
		border-radius: 0.28rem;
		background: linear-gradient(180deg, #6f5a85, #4a3a60);
		box-shadow:
			0 0.22rem 0 #2a2040,
			0 0.4rem 0.5rem rgba(5, 5, 20, 0.35);
	}

	.oc-b-porch {
		position: relative;
		z-index: 3;
		display: block;
		width: 100%;
		height: 0.95rem;
		margin-top: 0.34rem;
		border-radius: 0.4rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.4rem, rgba(10, 8, 30, 0.45) 2.4rem 2.5rem),
			linear-gradient(180deg, #4a4168, #322b50);
		box-shadow:
			0 0.24rem 0 #1b1530,
			0 0.5rem 0.65rem rgba(5, 5, 20, 0.42);
	}

	.oc-b-step {
		display: block;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #453c62, #2c2648);
		box-shadow: 0 0.16rem 0 #1b1530;
	}

	.oc-b-step-1 {
		width: 72%;
		height: 0.55rem;
		margin-top: 0.32rem;
	}

	.oc-b-step-2 {
		width: 50%;
		height: 0.45rem;
		margin-top: 0.28rem;
	}

	.oc-b-options {
		margin-top: 1.75rem;
		gap: 0.95rem;
	}

	.oc-b-door {
		min-height: 7rem;
		padding: 0.48rem 0.45rem 0.55rem;
		border-radius: 1.05rem 1.05rem 0.65rem 0.65rem;
		border: 0.24rem solid #2a2140;
		background: linear-gradient(180deg, #4a3c6b 0%, #322850 100%);
		box-shadow:
			0 0.34rem 0 #1b1530,
			0 0.6rem 0.9rem rgba(5, 5, 20, 0.45),
			inset 0 0.12rem 0 rgba(255, 220, 200, 0.16);
		overflow: visible;
	}

	.oc-b-door:hover:not(:disabled),
	.oc-b-door.drop-hover {
		transform: translateY(-0.28rem);
		box-shadow:
			0 0.44rem 0 #1b1530,
			0 0.85rem 1.05rem rgba(5, 5, 20, 0.45),
			0 0 0 0.2rem rgba(255, 205, 110, 0.65),
			0 0 1.4rem 0.25rem rgba(255, 190, 95, 0.42);
	}

	.oc-b-door.drop-hover {
		border-color: #f5a623;
	}

	.oc-b-door.drop-hover .oc-option-label {
		transform: translateY(-2px) scale(1.07);
		background: #fff1cf;
	}

	.oc-b-hang {
		position: absolute;
		left: 50%;
		top: -1.2rem;
		width: 2.5rem;
		height: 1.7rem;
		transform: translateX(-50%);
		z-index: 7;
		pointer-events: none;
	}

	.oc-b-hang-hook {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.16rem;
		height: 0.68rem;
		transform: translateX(-50%);
		background: #c9a26a;
	}

	.oc-b-hang::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.05rem;
		width: 1.25rem;
		height: 0.26rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #c9a26a;
	}

	.oc-b-hang::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.55rem;
		height: 0.22rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #241d3d;
	}

	.oc-b-hang-body {
		position: absolute;
		left: 50%;
		top: 0.18rem;
		width: 1.25rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.52rem 0.52rem;
		border: 2px solid #241d3d;
		background: radial-gradient(circle at 50% 42%, #fff6c4 0 22%, #ffcf5c 52%, #e0902c 100%);
		box-shadow: inset 0 0 0.25rem rgba(120, 60, 10, 0.4);
		transition:
			box-shadow 220ms ease,
			filter 220ms ease;
	}

	.oc-b-hang-glow {
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 4.2rem;
		height: 4.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 205, 100, 0.55) 0%,
			rgba(255, 205, 100, 0.18) 45%,
			transparent 70%
		);
		animation: oc-lamp-flicker 3.6s ease-in-out infinite;
		opacity: 0.8;
		transition: opacity 200ms ease;
	}

	.oc-b-door:hover:not(:disabled) .oc-b-hang-body,
	.oc-b-door.drop-hover .oc-b-hang-body,
	.oc-b-door.good .oc-b-hang-body {
		box-shadow:
			0 0 1rem 0.22rem rgba(255, 210, 100, 0.85),
			inset 0 0 0.25rem rgba(120, 60, 10, 0.3);
		filter: brightness(1.14);
	}

	.oc-b-door:hover:not(:disabled) .oc-b-hang-glow,
	.oc-b-door.drop-hover .oc-b-hang-glow,
	.oc-b-door.good .oc-b-hang-glow {
		opacity: 1;
		animation: none;
	}

	.oc-b-door-frame {
		position: relative;
		display: block;
		width: 100%;
		height: 4.35rem;
		border-radius: 0.58rem 0.58rem 0.36rem 0.36rem;
		background: linear-gradient(180deg, #1a1228 0%, #2b1d3a 60%, #3b294a 100%);
		overflow: hidden;
		perspective: 380px;
		box-shadow: inset 0 0.2rem 0.45rem rgba(0, 0, 0, 0.55);
	}

	.oc-b-door-light {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 30% 50%, #fff0b8 0%, #ffc864 45%, #e08a32 100%);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.oc-b-door-face {
		position: absolute;
		inset: 0;
		display: block;
		border-radius: 0.46rem 0.46rem 0.28rem 0.28rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.5rem, rgba(40, 20, 15, 0.22) 1.5rem 1.56rem),
			linear-gradient(180deg, #b8764a 0%, #7f4a2e 100%);
		box-shadow:
			inset 0.14rem 0 0 rgba(255, 220, 190, 0.25),
			inset -0.2rem 0 0.3rem rgba(0, 0, 0, 0.3),
			0 0.2rem 0.4rem rgba(0, 0, 0, 0.4);
		transform-origin: left center;
		transition:
			transform 260ms cubic-bezier(0.3, 1.2, 0.5, 1),
			filter 200ms ease;
		will-change: transform;
	}

	.oc-b-door:hover:not(:disabled) .oc-b-door-face,
	.oc-b-door:focus-visible .oc-b-door-face,
	.oc-b-door.drop-hover .oc-b-door-face {
		transform: perspective(420px) rotateY(-18deg);
	}

	.oc-b-door-panel {
		position: absolute;
		left: 17%;
		right: 30%;
		border-radius: 0.28rem;
		border: 2px solid rgba(40, 18, 12, 0.42);
		background: linear-gradient(180deg, rgba(255, 220, 190, 0.16), rgba(20, 10, 15, 0.22));
		box-shadow: inset 0 0.1rem 0.2rem rgba(0, 0, 0, 0.22);
	}

	.oc-b-door-panel-1 {
		top: 14%;
		height: 32%;
	}

	.oc-b-door-panel-2 {
		top: 54%;
		height: 34%;
	}

	.oc-b-door-look {
		position: absolute;
		top: 18%;
		right: 13%;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #4a2b1d;
		background: radial-gradient(circle at 38% 32%, #fff6c2 0 20%, #ffb85c 62%, #c96f2a 100%);
		box-shadow:
			inset 0 0.1rem 0.2rem rgba(255, 255, 255, 0.35),
			0 0.12rem 0.2rem rgba(0, 0, 0, 0.35);
	}

	.oc-b-knob {
		position: absolute;
		right: 0.72rem;
		top: 54%;
		width: 0.64rem;
		height: 0.64rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff6c2, #ffd166 45%, #b87a1a 100%);
		border: 1.5px solid #3f2515;
		box-shadow: 0 0.12rem 0.2rem rgba(0, 0, 0, 0.4);
	}

	.oc-b-hinge {
		position: absolute;
		left: 0.1rem;
		width: 0.26rem;
		height: 0.78rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #3f2a1d, #24150e);
	}

	.oc-b-hinge-1 {
		top: 18%;
	}

	.oc-b-hinge-2 {
		bottom: 18%;
	}

	.oc-b-door .oc-option-label {
		background: #fff4e2;
		color: #432a3f;
		border: 1px solid rgba(255, 220, 180, 0.3);
	}

	.oc-b-door.good {
		border-color: #f5a623;
	}

	.oc-b-door.good .oc-b-door-face {
		transform: perspective(520px) rotateY(-62deg);
		background: linear-gradient(180deg, #ffe7a8 0%, #f5a623 100%);
	}

	.oc-b-door.good .oc-b-door-light {
		opacity: 1;
	}

	.oc-b-door.wrong {
		border-color: #e4574f;
	}

	.oc-b-door.wrong .oc-b-door-face {
		filter: saturate(0.6) brightness(0.86);
	}

	.oc-b-ghost {
		position: fixed;
		z-index: 220;
		pointer-events: none;
		transform: translate(-50%, -55%) rotate(-5deg) scale(1.08);
		filter: drop-shadow(0 0.9rem 1rem rgba(20, 15, 40, 0.45));
	}

	.oc-b-ghost-card {
		width: 6.4rem;
		height: 6.4rem;
		padding: 0.4rem;
		border-radius: 1.05rem;
		border: 3px solid #fff7e8;
		background: #fffaf0;
		box-shadow:
			0 0 0 0.28rem rgb(245, 166, 35),
			0 0.4rem 0.8rem rgba(40, 25, 60, 0.4);
	}

	.oc-b-ghost-card :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.62rem;
	}

	/* ── C — Sunrise knob-pull porch (sk-) ────────────────────────────────── */
	.oc-c-stage {
		background: linear-gradient(
			180deg,
			#8fd3f2 0%,
			#c5eafd 24%,
			#fde9cc 46%,
			#ffd7b0 58%,
			#c4e2a1 58.2%,
			#96c97a 100%
		);
		padding: 0.55rem 0.75rem 0.9rem;
		border-color: #a9d3bd;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.38),
			0 0.7rem 1.5rem rgba(60, 120, 110, 0.18);
	}

	.oc-c-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.oc-c-sky-glow {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(ellipse 60% 42% at 20% 12%, rgba(255, 222, 140, 0.6), transparent 72%),
			radial-gradient(ellipse 50% 30% at 88% 26%, rgba(255, 190, 200, 0.26), transparent 72%);
	}

	.oc-c-sun {
		position: absolute;
		top: 1.15rem;
		left: 14%;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 38% 32%,
			#fffde8 0 20%,
			#ffe98c 44%,
			#ffc44f 78%,
			#f5a623 100%
		);
		box-shadow:
			0 0 0 0.45rem rgba(255, 230, 140, 0.32),
			0 0 2.2rem 0.8rem rgba(255, 205, 105, 0.55);
		animation: oc-sun-pulse 4.8s ease-in-out infinite;
		z-index: 1;
	}

	.oc-c-sun::before {
		content: '';
		position: absolute;
		inset: -1.15rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 236, 160, 0.62) 0 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		mask-image: radial-gradient(circle, transparent 53%, #000 55% 68%, transparent 70%);
		animation: oc-sun-rays 30s linear infinite;
	}

	.oc-c-cloud {
		position: absolute;
		width: 5.4rem;
		height: 2.05rem;
		background:
			radial-gradient(circle 0.8rem at 22% 64%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 1.05rem at 48% 44%, #fff 0 97%, transparent 100%),
			radial-gradient(circle 0.74rem at 76% 68%, #ffe9e2 0 97%, transparent 100%),
			radial-gradient(ellipse 1.72rem 0.46rem at 50% 78%, #ffe9e2 0 97%, transparent 100%);
		opacity: 0.95;
		filter: drop-shadow(0 0.3rem 0.4rem rgba(150, 170, 190, 0.16));
		animation: oc-cloud-drift 13s ease-in-out infinite alternate;
		z-index: 1;
	}

	.oc-c-cloud-1 {
		top: 1.25rem;
		left: 33%;
	}

	.oc-c-cloud-2 {
		top: 2.65rem;
		left: 55%;
		scale: 0.7;
		opacity: 0.82;
		animation-duration: 16s;
		animation-direction: alternate-reverse;
	}

	.oc-c-cloud-3 {
		top: 0.55rem;
		right: 4%;
		scale: 0.58;
		opacity: 0.74;
		animation-duration: 18s;
	}

	.oc-c-bird {
		position: absolute;
		width: 1.35rem;
		height: 0.65rem;
		z-index: 2;
		animation: oc-bird-drift 11s ease-in-out infinite alternate;
	}

	.oc-c-bird::before,
	.oc-c-bird::after {
		content: '';
		position: absolute;
		top: 0.1rem;
		width: 0.7rem;
		height: 0.5rem;
		border-top: 0.17rem solid #53657a;
		border-radius: 50% 50% 0 0;
		transform-origin: bottom center;
		animation: oc-bird-wing 0.72s ease-in-out infinite alternate;
	}

	.oc-c-bird::before {
		left: 0;
		transform: rotate(14deg);
	}

	.oc-c-bird::after {
		right: 0;
		transform: rotate(-14deg);
		animation-name: oc-bird-wing-r;
	}

	@keyframes oc-bird-wing {
		from {
			transform: rotate(18deg);
		}
		to {
			transform: rotate(-16deg);
		}
	}

	@keyframes oc-bird-wing-r {
		from {
			transform: rotate(-18deg);
		}
		to {
			transform: rotate(16deg);
		}
	}

	@keyframes oc-bird-drift {
		from {
			translate: -0.7rem 0;
		}
		to {
			translate: 0.9rem -0.25rem;
		}
	}

	.oc-c-bird-1 {
		top: 1.9rem;
		left: 43%;
	}

	.oc-c-bird-2 {
		top: 3.1rem;
		left: 59%;
		scale: 0.78;
		animation-delay: -3s;
	}

	.oc-c-bird-3 {
		top: 2.35rem;
		right: 23%;
		scale: 0.66;
		animation-delay: -6s;
		animation-direction: alternate-reverse;
	}

	.oc-c-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.85rem;
		height: 5.7rem;
		z-index: 1;
	}

	.oc-c-hills i {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.oc-c-hills i:first-child {
		left: -10%;
		width: 60%;
		height: 4.6rem;
		background: linear-gradient(180deg, #b7e08f, #9ccf7c);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.28);
	}

	.oc-c-hills i:last-child {
		right: -12%;
		width: 64%;
		height: 5.1rem;
		background: linear-gradient(180deg, #a3d581, #86bf6a);
		box-shadow: inset 0 0.3rem 0 rgba(255, 255, 255, 0.22);
	}

	.oc-c-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.35rem;
		bottom: 0;
		background:
			radial-gradient(ellipse 50% 34% at 22% 0%, rgba(255, 246, 190, 0.55), transparent 72%),
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.1) 0 1.2rem,
				transparent 1.2rem 2.4rem
			),
			linear-gradient(180deg, #c1e69c 0%, #9bcf7f 48%, #86bd6c 100%);
	}

	.oc-c-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 9rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse at 50% 100%, rgba(255, 250, 220, 0.55), transparent 72%);
	}

	.oc-c-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.55rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.4rem;
		height: 1.9rem;
		z-index: 1;
	}

	.oc-c-fence::before,
	.oc-c-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff, #e8f2e4);
		box-shadow: 0 0.12rem 0.2rem rgba(60, 110, 90, 0.16);
	}

	.oc-c-fence::before {
		top: 0.55rem;
	}

	.oc-c-fence::after {
		top: 1.3rem;
	}

	.oc-c-fence i {
		display: block;
		width: 0.68rem;
		height: 2.15rem;
		margin-top: -0.15rem;
		background: linear-gradient(90deg, #ffffff, #e6f1e2);
		clip-path: polygon(0 16%, 50% 0, 100% 16%, 100% 100%, 0 100%);
		box-shadow: 0 0.15rem 0.22rem rgba(60, 110, 90, 0.16);
	}

	.oc-c-bunting {
		position: absolute;
		top: 0.05rem;
		left: 4%;
		right: 4%;
		height: 3rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 2;
	}

	.oc-c-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.4rem;
		border-bottom: 2px solid rgba(110, 85, 65, 0.55);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
	}

	.oc-c-bunting i {
		display: block;
		width: 1.05rem;
		height: 1.15rem;
		margin-top: calc(var(--y, 0) * 1px);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: oc-flag-sway 2.9s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
		filter: drop-shadow(0 0.14rem 0.14rem rgba(70, 60, 40, 0.18));
	}

	.oc-c-bunting i:nth-child(4n + 1) {
		background: #f5a623;
	}

	.oc-c-bunting i:nth-child(4n + 2) {
		background: #5fb3a1;
	}

	.oc-c-bunting i:nth-child(4n + 3) {
		background: #e4574f;
	}

	.oc-c-bunting i:nth-child(4n + 4) {
		background: #9b7ed9;
	}

	@keyframes oc-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg) scaleY(1);
		}
		50% {
			transform: rotate(5deg) scaleY(1.04);
		}
	}

	.oc-c-butterfly-1 {
		top: 3.6rem;
		left: 29%;
	}

	.oc-c-butterfly-2 {
		top: 5.1rem;
		right: 19%;
		animation-delay: -1.4s;
		animation-duration: 3.5s;
		scale: 0.82;
	}

	.oc-c-butterfly::before {
		background: #5fb3a1;
	}

	.oc-c-butterfly::after {
		background: #ffd166;
	}

	.oc-c-flower::before {
		box-shadow:
			0.48rem 0 0 -0.15rem #ffffff,
			-0.48rem 0 0 -0.15rem #ffffff,
			0 0.48rem 0 -0.15rem #ffffff,
			0 -0.48rem 0 -0.15rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
	}

	.oc-c-flower-1 {
		left: 1rem;
		top: 7.85rem;
	}

	.oc-c-flower-2 {
		left: 3.15rem;
		top: 8.7rem;
		scale: 0.82;
	}

	.oc-c-flower-2::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #ffd9e2 30% 100%);
	}

	.oc-c-flower-3 {
		right: 1.05rem;
		top: 7.95rem;
	}

	.oc-c-flower-3::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #fff0b8 30% 100%);
	}

	.oc-c-flower-4 {
		right: 3.2rem;
		top: 8.75rem;
		scale: 0.8;
	}

	.oc-c-flower-4::before {
		background: radial-gradient(circle, #ffd24a 0 28%, #d9e8ff 30% 100%);
	}

	.oc-c-wateringcan {
		position: absolute;
		left: 1.1%;
		bottom: 9.9rem;
		width: 2.5rem;
		height: 1.85rem;
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #6bbdb0, #3f8f8c);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.35),
			0 0.22rem 0.35rem rgba(30, 80, 75, 0.28);
		z-index: 2;
	}

	.oc-c-wateringcan::before {
		content: '';
		position: absolute;
		right: -1.2rem;
		top: 0.35rem;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #4f9a97, #7cc7bc);
		transform: rotate(-24deg);
		transform-origin: left center;
	}

	.oc-c-wateringcan::after {
		content: '';
		position: absolute;
		left: -0.75rem;
		top: 0.25rem;
		width: 1.1rem;
		height: 1.5rem;
		border: 0.28rem solid #3f8f8c;
		border-right: none;
		border-radius: 999px 0 0 999px;
	}

	.oc-c-bunny {
		top: 5.15rem;
		left: 3.2%;
		width: 4.4rem;
		height: 4.4rem;
	}

	.oc-c-house {
		position: relative;
		z-index: 2;
		width: min(88%, 23rem);
		margin: 9.05rem auto 0;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.oc-c-chimney {
		position: absolute;
		top: -1.45rem;
		right: 2.5rem;
		width: 1.4rem;
		height: 2.5rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background: repeating-linear-gradient(180deg, #f2e4cc 0 0.4rem, #e1d0b2 0.4rem 0.48rem);
		box-shadow:
			inset -0.22rem 0 0 rgba(120, 90, 55, 0.16),
			0 0.15rem 0.2rem rgba(80, 70, 45, 0.2);
		z-index: 0;
	}

	.oc-c-chimney::before {
		content: '';
		position: absolute;
		top: -0.22rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.34rem;
		border-radius: 0.16rem;
		background: #d97a5f;
	}

	.oc-c-smoke {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.86);
		animation: oc-smoke-rise 4.8s ease-out infinite;
	}

	.oc-c-smoke-2 {
		animation-delay: -2.3s;
		--smoke-x: 0.55rem;
	}

	.oc-c-roof {
		position: relative;
		z-index: 1;
		display: block;
		width: 106%;
		height: 1.85rem;
		border-radius: 0.95rem 0.95rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0 1rem, transparent 1rem 2rem),
			repeating-linear-gradient(
				180deg,
				transparent 0 0.5rem,
				rgba(20, 65, 70, 0.26) 0.5rem 0.56rem
			),
			linear-gradient(180deg, #63a4a3 0%, #417d83 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.34),
			0 0.25rem 0.45rem rgba(35, 85, 85, 0.26);
	}

	.oc-c-awning {
		position: relative;
		z-index: 3;
		display: block;
		width: 98%;
		height: 1.5rem;
		margin-top: 0.26rem;
		border-radius: 0.55rem 0.55rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #5fb3a1 0 1.22rem, #fff7ec 1.22rem 2.44rem);
		box-shadow:
			0 0.28rem 0.5rem rgba(35, 95, 85, 0.25),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.42);
	}

	.oc-c-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.6rem;
		background: repeating-linear-gradient(90deg, #5fb3a1 0 1.22rem, #fff7ec 1.22rem 2.44rem);
		-webkit-mask-image: radial-gradient(circle at 0.61rem 0, #000 0 0.54rem, transparent 0.56rem);
		mask-image: radial-gradient(circle at 0.61rem 0, #000 0 0.54rem, transparent 0.56rem);
		-webkit-mask-size: 1.22rem 100%;
		mask-size: 1.22rem 100%;
		-webkit-mask-repeat: repeat-x;
		mask-repeat: repeat-x;
		filter: drop-shadow(0 0.18rem 0.16rem rgba(35, 95, 85, 0.22));
	}

	.oc-c-wall {
		position: relative;
		z-index: 1;
		width: 90%;
		margin-top: -0.1rem;
		padding: 0.8rem 0.8rem 0.95rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		border-radius: 0 0 0.9rem 0.9rem;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 0.95rem,
				rgba(120, 150, 120, 0.16) 1rem 1.06rem
			),
			linear-gradient(180deg, #fff9e8 0%, #f6ecd2 100%);
		box-shadow:
			inset 0.22rem 0 0 rgba(255, 255, 255, 0.55),
			inset -0.35rem 0 0 rgba(90, 140, 125, 0.14),
			0 0.5rem 0.8rem rgba(60, 100, 90, 0.22);
	}

	.oc-c-lantern {
		position: absolute;
		top: 1.1rem;
		width: 1.1rem;
		height: 1.7rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid #2f6b6c;
		background: radial-gradient(circle at 50% 45%, #fff6c2 0 24%, #ffcf5e 56%, #d98f2a 100%);
		box-shadow:
			0 0 0.9rem rgba(255, 205, 90, 0.75),
			inset 0 0 0.25rem rgba(140, 80, 20, 0.4);
		animation: oc-lamp-flicker 3.8s ease-in-out infinite;
	}

	.oc-c-lantern::before {
		content: '';
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 0.5rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.18rem 0.18rem 0 0;
		background: #2f6b6c;
	}

	.oc-c-lantern-l {
		left: 0.95rem;
	}

	.oc-c-lantern-r {
		right: 0.95rem;
		animation-delay: -1.9s;
	}

	.oc-c-window {
		position: relative;
		z-index: 2;
		width: 9.2rem;
		height: 9.2rem;
		border-radius: 50%;
		border: 0.38rem solid #4f9a97;
		background: linear-gradient(180deg, #fffdf5 0%, #f2ecd6 100%);
		box-shadow:
			0 0 0 0.26rem #2f6f72,
			inset 0 0 1.2rem rgba(255, 196, 100, 0.5),
			0 0.45rem 0.8rem rgba(40, 85, 80, 0.28);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.oc-c-window::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		box-shadow: inset 0 0.3rem 0.7rem rgba(40, 85, 80, 0.22);
		pointer-events: none;
		z-index: 4;
	}

	.oc-c-window .oc-subject-art {
		width: 6.9rem;
		height: 6.9rem;
		border-radius: 50%;
		overflow: hidden;
	}

	.oc-c-window .oc-subject-art :global(svg) {
		border-radius: 50%;
	}

	.oc-c-window-shine {
		position: absolute;
		left: 13%;
		top: 11%;
		width: 2.5rem;
		height: 1.25rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.48);
		transform: rotate(-32deg);
		filter: blur(1px);
		z-index: 3;
		pointer-events: none;
	}

	.oc-c-curtain {
		position: absolute;
		top: -0.2rem;
		width: 3rem;
		height: 4.35rem;
		background: repeating-linear-gradient(90deg, #8fd0d8 0 0.4rem, #edfbfb 0.4rem 0.8rem);
		opacity: 0.96;
		z-index: 3;
		pointer-events: none;
		box-shadow: 0 0.25rem 0.4rem rgba(40, 90, 90, 0.18);
	}

	.oc-c-curtain::after {
		content: '';
		position: absolute;
		bottom: 0.38rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0.08rem 0.1rem rgba(255, 255, 255, 0.5);
	}

	.oc-c-curtain-l {
		left: -0.35rem;
		border-radius: 0 0 100% 0;
		transform: rotate(-4deg);
	}

	.oc-c-curtain-l::after {
		right: 0.36rem;
	}

	.oc-c-curtain-r {
		right: -0.35rem;
		border-radius: 0 0 0 100%;
		transform: rotate(4deg);
	}

	.oc-c-curtain-r::after {
		left: 0.36rem;
	}

	.oc-c-flowerbox {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.32rem;
		width: 7.8rem;
		height: 1.3rem;
		margin-top: -0.52rem;
		padding: 0 0.6rem 0.22rem;
		border-radius: 0.22rem 0.22rem 0.65rem 0.65rem;
		border: 2px solid #7c4722;
		background: linear-gradient(180deg, #d2a26c 0%, #b07a45 100%);
		box-shadow:
			0 0.25rem 0.4rem rgba(80, 55, 30, 0.26),
			inset 0 0.16rem 0 rgba(255, 230, 190, 0.4);
	}

	.oc-c-flowerbox::before {
		content: '';
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: -0.3rem;
		height: 0.42rem;
		border-radius: 999px;
		background:
			radial-gradient(circle at 10% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 30% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 50% 60%, #6aa84f 0 0.24rem, transparent 0.26rem),
			radial-gradient(circle at 70% 50%, #7ab85c 0 0.26rem, transparent 0.28rem),
			radial-gradient(circle at 90% 60%, #6aa84f 0 0.24rem, transparent 0.26rem);
	}

	.oc-c-flowerbox i {
		display: block;
		width: 0.88rem;
		height: 0.88rem;
		margin-bottom: 0.26rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #f4a3a3 62% 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(80, 50, 25, 0.24);
	}

	.oc-c-flowerbox i:nth-child(2n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #8fd0d8 62% 100%);
	}

	.oc-c-flowerbox i:nth-child(3n) {
		background: radial-gradient(circle, #ffd24a 0 26%, #fff7ec 28% 60%, #ffd166 62% 100%);
	}

	.oc-c-porch {
		position: relative;
		z-index: 3;
		display: block;
		width: 100%;
		height: 0.92rem;
		border-radius: 0.4rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 2.4rem, rgba(90, 60, 25, 0.3) 2.4rem 2.5rem),
			linear-gradient(180deg, #dcb27e, #bd8a54);
		box-shadow:
			0 0.24rem 0 #96683a,
			0 0.5rem 0.6rem rgba(70, 55, 25, 0.24);
	}

	.oc-c-step {
		display: block;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #dcb27e, #b98550);
		box-shadow: 0 0.16rem 0 #96683a;
	}

	.oc-c-step-1 {
		width: 72%;
		height: 0.55rem;
		margin-top: 0.32rem;
	}

	.oc-c-step-2 {
		width: 50%;
		height: 0.45rem;
		margin-top: 0.28rem;
	}

	.oc-c-mat {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 4.9rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #56a696;
		background: repeating-linear-gradient(90deg, #5fb3a1 0 0.45rem, #fff7ec 0.45rem 0.9rem);
		box-shadow: 0 0.12rem 0.25rem rgba(50, 80, 70, 0.22);
		z-index: 4;
	}

	.oc-c-options {
		margin-top: 0.85rem;
		gap: 0.85rem;
	}

	.oc-c-door {
		min-height: 7.25rem;
		padding: 0.45rem 0.45rem 0.52rem;
		border-radius: 1.05rem 1.05rem 0.65rem 0.65rem;
		border: 0.24rem solid #3f7d7c;
		background: linear-gradient(180deg, #9bd8cb 0%, #6fb9ac 100%);
		box-shadow:
			0 0.34rem 0 #2f6b6c,
			0 0.55rem 0.85rem rgba(35, 90, 85, 0.28),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.45);
		overflow: visible;
	}

	.oc-c-door:hover:not(:disabled) {
		transform: translateY(-0.28rem);
		box-shadow:
			0 0.44rem 0 #2f6b6c,
			0 0.8rem 1rem rgba(35, 90, 85, 0.3),
			0 0 0 0.18rem rgba(255, 215, 130, 0.6);
	}

	.oc-c-door:active:not(:disabled) {
		transform: translateY(0.05rem) scale(0.988);
	}

	.oc-c-door-frame {
		position: relative;
		display: block;
		width: 100%;
		height: 5rem;
		border-radius: 0.65rem 0.65rem 0.36rem 0.36rem;
		background: linear-gradient(180deg, #1f4042 0%, #2c5a5a 60%, #3d7773 100%);
		box-shadow: inset 0 0.18rem 0.4rem rgba(0, 0, 0, 0.42);
	}

	.oc-c-door-opening {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		overflow: hidden;
		perspective: 380px;
	}

	.oc-c-door-light {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 30% 50%, #fff3c0 0%, #ffd166 45%, #f09a2e 100%);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.oc-c-door-face {
		position: absolute;
		inset: 0;
		display: block;
		border-radius: 0.54rem 0.54rem 0.28rem 0.28rem;
		background:
			repeating-linear-gradient(90deg, transparent 0 1.5rem, rgba(30, 95, 85, 0.2) 1.5rem 1.56rem),
			linear-gradient(180deg, #b7e8dc 0%, #7cc4b4 100%);
		box-shadow:
			inset 0.14rem 0 0 rgba(255, 255, 255, 0.45),
			inset -0.2rem 0 0.3rem rgba(30, 90, 85, 0.22),
			0 0.2rem 0.4rem rgba(0, 0, 0, 0.3);
		transform-origin: left center;
		transition:
			transform 280ms cubic-bezier(0.3, 1.2, 0.5, 1),
			filter 200ms ease;
		will-change: transform;
	}

	.oc-c-door:hover:not(:disabled) .oc-c-door-face,
	.oc-c-door:focus-visible .oc-c-door-face {
		transform: perspective(420px) rotateY(-14deg);
	}

	.oc-c-door-panel {
		position: absolute;
		left: 17%;
		right: 34%;
		border-radius: 0.28rem;
		border: 2px solid rgba(50, 125, 115, 0.5);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.32), rgba(70, 150, 135, 0.18));
		box-shadow: inset 0 0.1rem 0.2rem rgba(40, 100, 90, 0.2);
	}

	.oc-c-door-panel-1 {
		top: 14%;
		height: 32%;
	}

	.oc-c-door-panel-2 {
		top: 54%;
		height: 34%;
	}

	.oc-c-hinge {
		position: absolute;
		left: 0.1rem;
		width: 0.26rem;
		height: 0.82rem;
		border-radius: 0.12rem;
		background: linear-gradient(180deg, #2f6b6c, #1d4849);
	}

	.oc-c-hinge-1 {
		top: 18%;
	}

	.oc-c-hinge-2 {
		bottom: 18%;
	}

	.oc-c-knob-rail {
		position: absolute;
		right: 2.05rem;
		top: 56%;
		width: 0.36rem;
		height: 1.82rem;
		background: radial-gradient(circle, rgba(255, 247, 236, 0.85) 0 0.095rem, transparent 0.108rem)
			center top / 0.36rem 0.45rem repeat-y;
		opacity: 0.78;
		z-index: 4;
		pointer-events: none;
	}

	.oc-c-knob-rail::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		border-right: 2px solid rgba(255, 247, 236, 0.85);
		border-bottom: 2px solid rgba(255, 247, 236, 0.85);
		transform: translateX(-50%) rotate(45deg);
		border-radius: 0 0 0.1rem 0;
	}

	.oc-c-knob-wrap {
		position: absolute;
		right: 0.85rem;
		top: 18%;
		width: 2.75rem;
		height: 2.75rem;
		z-index: 6;
		cursor: grab;
		touch-action: none;
		border-radius: 50%;
	}

	.oc-c-knob-wrap:active {
		cursor: grabbing;
	}

	.oc-c-knob-ring {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: conic-gradient(#f5a623 var(--pull-pct, 0%), rgba(255, 247, 236, 0.22) 0);
		-webkit-mask-image: radial-gradient(
			farthest-side,
			transparent calc(100% - 0.24rem),
			#000 calc(100% - 0.23rem)
		);
		mask-image: radial-gradient(
			farthest-side,
			transparent calc(100% - 0.24rem),
			#000 calc(100% - 0.23rem)
		);
		opacity: 0.92;
		pointer-events: none;
	}

	.oc-c-knob {
		position: absolute;
		inset: 0.28rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 2px solid #7c5216;
		background: radial-gradient(
			circle at 35% 30%,
			#fff6cc 0 12%,
			#ffd166 38%,
			#d99a2e 72%,
			#9a691c 100%
		);
		box-shadow:
			0 0.2rem 0 #7c5216,
			0 0.3rem 0.5rem rgba(40, 25, 10, 0.35),
			inset 0 0.1rem 0.15rem rgba(255, 255, 255, 0.5);
		transform: translateY(var(--knob-shift, 0px));
		transition:
			box-shadow 180ms ease,
			filter 180ms ease;
		pointer-events: none;
	}

	.oc-c-knob i {
		display: block;
		width: 0.72rem;
		height: 0.34rem;
		border-top: 2px solid rgba(110, 72, 18, 0.5);
		border-bottom: 2px solid rgba(110, 72, 18, 0.5);
		border-radius: 0.18rem;
	}

	.oc-c-door.pulling .oc-c-door-face {
		transform: perspective(420px) rotateY(-10deg);
	}

	.oc-c-door.pull-ready .oc-c-door-face {
		transform: perspective(420px) rotateY(-24deg);
	}

	.oc-c-door.pull-ready .oc-c-knob {
		box-shadow:
			0 0 0 0.18rem #f5a623,
			0 0 0 0.38rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0.5rem rgba(40, 25, 10, 0.35),
			inset 0 0.1rem 0.15rem rgba(255, 255, 255, 0.5);
		filter: brightness(1.08);
	}

	.oc-c-door .oc-option-label {
		background: #fffdf4;
		color: #235c59;
		border: 1px solid rgba(63, 125, 124, 0.35);
	}

	.oc-c-door.good {
		border-color: #f5a623;
	}

	.oc-c-door.good .oc-c-door-face {
		transform: perspective(520px) rotateY(-62deg);
		background: linear-gradient(180deg, #ffe7a8 0%, #f5a623 100%);
	}

	.oc-c-door.good .oc-c-door-light {
		opacity: 1;
	}

	.oc-c-door.wrong {
		border-color: #e4574f;
	}

	.oc-c-door.wrong .oc-c-door-face {
		filter: saturate(0.62) brightness(0.9);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.25rem 0.7rem 1.3rem;
		overflow: hidden;
		border-radius: 1.3rem;
	}

	.oc-win-rays {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 26rem;
		height: 26rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 205, 110, 0.22) 0 9deg,
			transparent 9deg 24deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 0 30%, #000 32% 60%, transparent 62%);
		mask-image: radial-gradient(circle, transparent 0 30%, #000 32% 60%, transparent 62%);
		animation: oc-sun-rays 36s linear infinite;
		pointer-events: none;
	}

	.oc-win-art {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.95rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.25rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 105, 50, 0.14);
	}

	.oc-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
	}

	.oc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-win-cue-1 :global(svg) {
		animation: oc-win-bob 2.4s ease-in-out infinite;
	}

	.oc-win-cue-2 :global(svg) {
		animation: oc-win-bob 2.4s ease-in-out -1.2s infinite;
	}

	@keyframes oc-win-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.28rem) rotate(2deg);
		}
	}

	.oc-win-stars {
		position: relative;
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.15rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.5rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 #c4841a;
	}

	.oc-win-stars span:nth-child(1) {
		transform: rotate(-10deg);
	}

	.oc-win-stars span:nth-child(2) {
		transform: translateY(-3px) scale(1.12);
	}

	.oc-win-stars span:nth-child(3) {
		transform: rotate(10deg);
	}

	.proto-done h2 {
		position: relative;
		margin: 0 0 0.3rem;
		font-size: 1.6rem;
	}

	.proto-done p {
		position: relative;
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
	}

	.oc-win-btn {
		position: relative;
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.95rem 1rem;
		border-radius: 1.15rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.9rem rgba(150, 110, 60, 0.09);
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
		padding-bottom: 0.24rem;
	}

	.proto-state dt {
		color: var(--ink-soft);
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
		padding: 1rem 1.15rem 1.05rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.4rem 0.9rem rgba(150, 110, 60, 0.09);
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
		gap: 0.6rem;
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
		border-radius: 0.9rem;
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
		font-size: 0.6rem;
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
	@media (max-width: 54rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-shell {
			padding: 0 0.6rem 4.4rem;
		}

		.proto-banner {
			margin-top: 2.4rem;
			padding: 0.95rem 1rem 1rem;
			border-radius: 1.1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-banner p {
			font-size: 0.84rem;
			line-height: 1.5;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
			border-radius: 0.9rem;
		}

		.proto-tab-key {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.85rem;
		}

		.proto-tab-copy strong {
			font-size: 0.77rem;
		}

		.proto-tab-copy small {
			font-size: 0.63rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.72rem 0.75rem;
			border-radius: 1.35rem;
		}

		.proto-kicker {
			font-size: 0.62rem;
			letter-spacing: 0.05em;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.77rem;
			line-height: 1.4;
		}

		.oc-pips {
			padding: 0.2rem 0.6rem;
		}

		.oc-pip {
			width: 1.12rem;
			height: 1.12rem;
		}

		.oc-prompt {
			font-size: 1.34rem;
		}

		.oc-prompt::before,
		.oc-prompt::after {
			margin: 0 0.25rem;
		}

		.oc-hint {
			font-size: 0.82rem;
		}

		.oc-helper {
			font-size: 0.79rem;
			padding: 0.3rem 0.6rem;
			margin-top: 0.36rem;
		}

		.oc-stage {
			border-radius: 1.2rem;
			border-width: 2.5px;
		}

		.oc-option {
			gap: 0.32rem;
		}

		.oc-option-label {
			font-size: 0.83rem;
			padding: 0.1rem 0.46rem;
		}

		.oc-feedback {
			min-height: 2.35rem;
			font-size: 1.35rem;
		}

		.oc-burst {
			top: 42%;
		}

		/* A mobile */
		.oc-a-stage {
			padding: 0.42rem 0.45rem 0.7rem;
		}

		.oc-a-sun {
			top: 0.7rem;
			right: 12%;
			width: 2.5rem;
			height: 2.5rem;
		}

		.oc-a-sun::before {
			inset: -0.8rem;
		}

		.oc-a-cloud-1 {
			top: 0.85rem;
			left: 21%;
			scale: 0.62;
		}

		.oc-a-cloud-2 {
			top: 1.85rem;
			left: 46%;
			scale: 0.46;
		}

		.oc-a-cloud-3 {
			display: none;
		}

		.oc-a-hills {
			top: 2.15rem;
			height: 4.2rem;
		}

		.oc-a-hill-1 {
			height: 3.1rem;
		}

		.oc-a-hill-2 {
			height: 3.5rem;
		}

		.oc-a-hill-3 {
			height: 2.3rem;
		}

		.oc-a-bushes {
			top: 3.95rem;
			height: 1.5rem;
			background:
				radial-gradient(circle at 5% 100%, #8bbd61 0 1.15rem, transparent 1.2rem),
				radial-gradient(circle at 17% 100%, #9bcb6f 0 0.85rem, transparent 0.9rem),
				radial-gradient(circle at 86% 100%, #8bbd61 0 1.2rem, transparent 1.25rem),
				radial-gradient(circle at 96% 100%, #a3d076 0 0.82rem, transparent 0.87rem);
		}

		.oc-a-grass {
			top: 5.65rem;
		}

		.oc-a-fence {
			top: 5.35rem;
			height: 1.35rem;
			padding: 0 0.25rem;
		}

		.oc-a-fence::before {
			top: 0.38rem;
			height: 0.18rem;
		}

		.oc-a-fence::after {
			top: 0.92rem;
			height: 0.18rem;
		}

		.oc-a-fence i {
			width: 0.46rem;
			height: 1.55rem;
			margin-top: -0.1rem;
		}

		.oc-a-butterfly-1 {
			top: 1.35rem;
			left: 34%;
			scale: 0.85;
		}

		.oc-a-butterfly-2 {
			top: 3.15rem;
			left: 21%;
			scale: 0.68;
		}

		.oc-a-flower {
			scale: 0.8;
		}

		.oc-a-flower-1 {
			left: 0.02rem;
			top: 5.72rem;
		}

		.oc-a-flower-2,
		.oc-a-flower-4,
		.oc-a-flower-5,
		.oc-a-flower-6 {
			display: none;
		}

		.oc-a-flower-3 {
			right: 0.02rem;
			top: 5.78rem;
		}

		.oc-a-bunny {
			top: 4.1rem;
			left: 0.35rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.oc-a-house {
			margin-top: 6.15rem;
		}

		.oc-a-chimney {
			top: -1rem;
			right: 1.7rem;
			width: 1rem;
			height: 1.85rem;
		}

		.oc-a-roof {
			height: 1.35rem;
			border-radius: 0.7rem 0.7rem 0.22rem 0.22rem;
		}

		.oc-a-awning {
			height: 1.12rem;
			margin-top: 0.2rem;
			border-radius: 0.4rem 0.4rem 0.15rem 0.15rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 0.95rem, #fff7ec 0.95rem 1.9rem);
		}

		.oc-a-awning::after {
			height: 0.46rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 0.95rem, #fff7ec 0.95rem 1.9rem);
			-webkit-mask-image: radial-gradient(
				circle at 0.475rem 0,
				#000 0 0.41rem,
				transparent 0.43rem
			);
			mask-image: radial-gradient(circle at 0.475rem 0, #000 0 0.41rem, transparent 0.43rem);
			-webkit-mask-size: 0.95rem 100%;
			mask-size: 0.95rem 100%;
		}

		.oc-a-wall {
			padding: 0.55rem 0.5rem 0.7rem;
			border-radius: 0 0 0.7rem 0.7rem;
		}

		.oc-a-lantern {
			top: 0.78rem;
			width: 0.85rem;
			height: 1.3rem;
		}

		.oc-a-lantern-l {
			left: 0.5rem;
		}

		.oc-a-lantern-r {
			right: 0.5rem;
		}

		.oc-a-window {
			width: 6.8rem;
			height: 6.8rem;
			border-width: 0.3rem;
			box-shadow:
				0 0 0 0.2rem #8a5726,
				inset 0 0 0.9rem rgba(255, 190, 90, 0.55),
				0 0.34rem 0.6rem rgba(90, 50, 20, 0.26);
		}

		.oc-a-window .oc-subject-art {
			width: 5.1rem;
			height: 5.1rem;
		}

		.oc-a-curtain {
			width: 2.2rem;
			height: 3.3rem;
		}

		.oc-a-curtain::after {
			width: 0.38rem;
			height: 0.38rem;
		}

		.oc-a-flowerbox {
			width: 5.9rem;
			height: 1.08rem;
			margin-top: -0.42rem;
			padding: 0 0.4rem 0.16rem;
			gap: 0.22rem;
			border-radius: 0.18rem 0.18rem 0.5rem 0.5rem;
		}

		.oc-a-flowerbox i {
			width: 0.72rem;
			height: 0.72rem;
			margin-bottom: 0.2rem;
		}

		.oc-a-porch {
			height: 0.72rem;
		}

		.oc-a-step-1 {
			height: 0.42rem;
			margin-top: 0.26rem;
		}

		.oc-a-step-2 {
			height: 0.36rem;
			margin-top: 0.22rem;
		}

		.oc-a-mat {
			width: 3.7rem;
			height: 0.44rem;
			bottom: 0.72rem;
		}

		.oc-a-options {
			margin-top: 0.62rem;
			gap: 0.5rem;
		}

		.oc-a-door {
			min-height: 5.85rem;
			padding: 0.32rem 0.3rem 0.4rem;
			border-width: 0.18rem;
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.oc-a-door-frame {
			height: 3.55rem;
			border-radius: 0.55rem 0.55rem 0.32rem 0.32rem;
		}

		.oc-a-door-panel {
			left: 14%;
			right: 32%;
			border-width: 1.5px;
		}

		.oc-a-door-glass {
			width: 1.1rem;
			height: 1.1rem;
			top: 16%;
		}

		.oc-a-knob {
			right: 0.5rem;
			width: 0.52rem;
			height: 0.52rem;
		}

		/* B mobile */
		.oc-b-stage {
			padding: 0.42rem 0.45rem 0.8rem;
		}

		.oc-b-moon {
			top: 0.8rem;
			right: 10%;
			width: 2.15rem;
			height: 2.15rem;
		}

		.oc-b-wire {
			top: 0.35rem;
			left: 4%;
			right: 4%;
		}

		.oc-b-cloud-1 {
			top: 1.8rem;
			left: 19%;
			scale: 0.68;
		}

		.oc-b-cloud-2 {
			top: 2.9rem;
			right: 20%;
			scale: 0.48;
		}

		.oc-b-hills {
			top: 4.35rem;
			height: 5rem;
		}

		.oc-b-hills i:first-child {
			height: 3.9rem;
		}

		.oc-b-hills i:last-child {
			height: 4.5rem;
		}

		.oc-b-grass {
			top: 7.85rem;
		}

		.oc-b-fence {
			top: 7.95rem;
			height: 1.3rem;
			padding: 0 0.25rem;
		}

		.oc-b-fence::before {
			top: 0.36rem;
			height: 0.16rem;
		}

		.oc-b-fence::after {
			top: 0.9rem;
			height: 0.16rem;
		}

		.oc-b-fence i {
			width: 0.45rem;
			height: 1.5rem;
		}

		.oc-b-bulb {
			width: 0.42rem;
			height: 0.56rem;
		}

		.oc-b-bunny {
			top: 5.05rem;
			left: 0.35rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.oc-b-house {
			margin-top: 7.35rem;
		}

		.oc-b-chimney {
			top: -1rem;
			right: 1.7rem;
			width: 1rem;
			height: 1.85rem;
		}

		.oc-b-roof {
			height: 1.35rem;
			border-radius: 0.7rem 0.7rem 0.22rem 0.22rem;
		}

		.oc-b-awning {
			height: 1.1rem;
			margin-top: 0.2rem;
			border-radius: 0.4rem 0.4rem 0.15rem 0.15rem;
			background: repeating-linear-gradient(90deg, #c9556b 0 0.95rem, #f3e4d6 0.95rem 1.9rem);
		}

		.oc-b-awning::after {
			height: 0.46rem;
			background: repeating-linear-gradient(90deg, #c9556b 0 0.95rem, #f3e4d6 0.95rem 1.9rem);
			-webkit-mask-image: radial-gradient(
				circle at 0.475rem 0,
				#000 0 0.41rem,
				transparent 0.43rem
			);
			mask-image: radial-gradient(circle at 0.475rem 0, #000 0 0.41rem, transparent 0.43rem);
			-webkit-mask-size: 0.95rem 100%;
			mask-size: 0.95rem 100%;
		}

		.oc-b-wall {
			padding: 0.6rem 0.5rem 0.62rem;
			border-radius: 0 0 0.7rem 0.7rem;
		}

		.oc-b-lamp {
			top: 0.85rem;
			width: 0.85rem;
			height: 1.3rem;
		}

		.oc-b-lamp-l {
			left: 0.5rem;
		}

		.oc-b-lamp-r {
			right: 0.5rem;
		}

		.oc-b-window {
			width: 7.8rem;
			height: 8.6rem;
			border-width: 0.32rem;
			border-radius: 3.9rem 3.9rem 0.9rem 0.9rem / 4.15rem 4.15rem 0.9rem 0.9rem;
			box-shadow:
				0 0 0 0.2rem #5a4566,
				0 0 1.9rem 0.45rem rgba(255, 190, 110, 0.42),
				inset 0 0 1rem rgba(255, 225, 150, 0.55),
				0 0.32rem 0.6rem rgba(5, 5, 25, 0.38);
		}

		.oc-b-curtain {
			width: 2.1rem;
			height: 3.35rem;
		}

		.oc-b-card {
			width: 5.5rem;
			height: 5.5rem;
			padding: 0.32rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}

		.oc-b-card .oc-subject-art {
			border-radius: 0.5rem;
		}

		.oc-b-card-tape {
			width: 1.1rem;
			height: 0.46rem;
			top: -0.26rem;
		}

		.oc-b-card-dots {
			bottom: 0.42rem;
			gap: 0.2rem;
		}

		.oc-b-card-dots i {
			width: 0.26rem;
			height: 0.26rem;
		}

		.oc-b-sill {
			height: 0.62rem;
			margin-top: 0.18rem;
		}

		.oc-b-porch {
			height: 0.72rem;
			margin-top: 0.28rem;
		}

		.oc-b-step-1 {
			height: 0.42rem;
			margin-top: 0.26rem;
		}

		.oc-b-step-2 {
			height: 0.36rem;
			margin-top: 0.22rem;
		}

		.oc-b-options {
			margin-top: 1.5rem;
			gap: 0.55rem;
		}

		.oc-b-door {
			min-height: 6.05rem;
			padding: 0.36rem 0.32rem 0.42rem;
			border-width: 0.18rem;
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.oc-b-hang {
			top: -1.02rem;
			transform: translateX(-50%) scale(0.84);
			transform-origin: 50% 100%;
		}

		.oc-b-door-frame {
			height: 3.6rem;
			border-radius: 0.46rem 0.46rem 0.28rem 0.28rem;
		}

		.oc-b-door-panel {
			left: 14%;
			right: 32%;
		}

		.oc-b-door-look {
			width: 1.1rem;
			height: 1.1rem;
			top: 16%;
		}

		.oc-b-knob {
			right: 0.5rem;
			width: 0.52rem;
			height: 0.52rem;
		}

		/* C mobile */
		.oc-c-stage {
			padding: 0.42rem 0.45rem 0.75rem;
		}

		.oc-c-sun {
			top: 0.8rem;
			left: 12%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.oc-c-sun::before {
			inset: -0.72rem;
		}

		.oc-c-cloud-1 {
			top: 1.05rem;
			left: 37%;
			scale: 0.58;
		}

		.oc-c-cloud-2 {
			top: 2.05rem;
			left: 58%;
			scale: 0.42;
		}

		.oc-c-cloud-3 {
			display: none;
		}

		.oc-c-bird-1 {
			top: 1.35rem;
			left: 48%;
			scale: 0.8;
		}

		.oc-c-bird-2 {
			top: 2.35rem;
			left: 62%;
			scale: 0.64;
		}

		.oc-c-bird-3 {
			top: 1.72rem;
			right: 19%;
			scale: 0.56;
		}

		.oc-c-bunting {
			top: 0;
			left: 3%;
			right: 3%;
			height: 2.2rem;
		}

		.oc-c-bunting::before {
			height: 1.75rem;
		}

		.oc-c-bunting i {
			width: 0.7rem;
			height: 0.78rem;
		}

		.oc-c-hills {
			top: 2.65rem;
			height: 4rem;
		}

		.oc-c-hills i:first-child {
			height: 3rem;
		}

		.oc-c-hills i:last-child {
			height: 3.45rem;
		}

		.oc-c-grass {
			top: 5.15rem;
		}

		.oc-c-fence {
			top: 5.35rem;
			height: 1.35rem;
			padding: 0 0.25rem;
		}

		.oc-c-fence::before {
			top: 0.38rem;
			height: 0.18rem;
		}

		.oc-c-fence::after {
			top: 0.92rem;
			height: 0.18rem;
		}

		.oc-c-fence i {
			width: 0.45rem;
			height: 1.55rem;
		}

		.oc-c-butterfly-1 {
			top: 2.55rem;
			left: 31%;
			scale: 0.78;
		}

		.oc-c-butterfly-2 {
			top: 3.7rem;
			right: 21%;
			scale: 0.66;
		}

		.oc-c-flower {
			scale: 0.78;
		}

		.oc-c-flower-1 {
			left: 0.02rem;
			top: 5.55rem;
		}

		.oc-c-flower-2,
		.oc-c-flower-4,
		.oc-c-wateringcan {
			display: none;
		}

		.oc-c-flower-3 {
			right: 0.02rem;
			top: 5.6rem;
		}

		.oc-c-bunny {
			top: 3.55rem;
			left: 0.3rem;
			width: 3rem;
			height: 3rem;
		}

		.oc-c-house {
			margin-top: 5.85rem;
		}

		.oc-c-chimney {
			top: -1rem;
			right: 1.7rem;
			width: 1rem;
			height: 1.85rem;
		}

		.oc-c-roof {
			height: 1.35rem;
			border-radius: 0.7rem 0.7rem 0.22rem 0.22rem;
		}

		.oc-c-awning {
			height: 1.12rem;
			margin-top: 0.2rem;
			border-radius: 0.4rem 0.4rem 0.15rem 0.15rem;
			background: repeating-linear-gradient(90deg, #5fb3a1 0 0.95rem, #fff7ec 0.95rem 1.9rem);
		}

		.oc-c-awning::after {
			height: 0.46rem;
			background: repeating-linear-gradient(90deg, #5fb3a1 0 0.95rem, #fff7ec 0.95rem 1.9rem);
			-webkit-mask-image: radial-gradient(
				circle at 0.475rem 0,
				#000 0 0.41rem,
				transparent 0.43rem
			);
			mask-image: radial-gradient(circle at 0.475rem 0, #000 0 0.41rem, transparent 0.43rem);
			-webkit-mask-size: 0.95rem 100%;
			mask-size: 0.95rem 100%;
		}

		.oc-c-wall {
			padding: 0.55rem 0.5rem 0.65rem;
			border-radius: 0 0 0.7rem 0.7rem;
		}

		.oc-c-lantern {
			top: 0.75rem;
			width: 0.82rem;
			height: 1.25rem;
		}

		.oc-c-lantern-l {
			left: 0.48rem;
		}

		.oc-c-lantern-r {
			right: 0.48rem;
		}

		.oc-c-window {
			width: 6.7rem;
			height: 6.7rem;
			border-width: 0.3rem;
			box-shadow:
				0 0 0 0.2rem #2f6f72,
				inset 0 0 0.9rem rgba(255, 196, 100, 0.5),
				0 0.32rem 0.6rem rgba(40, 85, 80, 0.26);
		}

		.oc-c-window .oc-subject-art {
			width: 5rem;
			height: 5rem;
		}

		.oc-c-curtain {
			width: 2.15rem;
			height: 3.2rem;
		}

		.oc-c-curtain::after {
			width: 0.38rem;
			height: 0.38rem;
		}

		.oc-c-flowerbox {
			width: 5.8rem;
			height: 1.05rem;
			margin-top: -0.4rem;
			padding: 0 0.4rem 0.15rem;
			gap: 0.22rem;
			border-radius: 0.18rem 0.18rem 0.5rem 0.5rem;
		}

		.oc-c-flowerbox i {
			width: 0.7rem;
			height: 0.7rem;
			margin-bottom: 0.19rem;
		}

		.oc-c-porch {
			height: 0.72rem;
		}

		.oc-c-step-1 {
			height: 0.42rem;
			margin-top: 0.26rem;
		}

		.oc-c-step-2 {
			height: 0.36rem;
			margin-top: 0.22rem;
		}

		.oc-c-mat {
			width: 3.7rem;
			height: 0.44rem;
			bottom: 0.72rem;
		}

		.oc-c-options {
			margin-top: 0.65rem;
			gap: 0.5rem;
		}

		.oc-c-door {
			min-height: 6.25rem;
			padding: 0.34rem 0.32rem 0.42rem;
			border-width: 0.18rem;
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.oc-c-door-frame {
			height: 4.05rem;
			border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		}

		.oc-c-door-panel {
			left: 14%;
			right: 36%;
		}

		.oc-c-knob-wrap {
			right: 0.48rem;
			top: 15%;
			width: 2.25rem;
			height: 2.25rem;
		}

		.oc-c-knob {
			inset: 0.24rem;
		}

		.oc-c-knob-rail {
			right: 1.42rem;
			top: 55%;
			height: 1.25rem;
		}

		/* Win + tray + switcher mobile */
		.proto-done {
			padding: 0.95rem 0.45rem 1.05rem;
		}

		.oc-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.oc-win-stars {
			font-size: 1.3rem;
		}

		.oc-win-btn {
			font-size: 1.15rem;
			padding: 0.75rem 1.7rem;
			min-height: 3.4rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.42rem;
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
			animation: none !important;
			transition-duration: 0s !important;
		}

		.proto-shell :global(.open-closed-art),
		.proto-shell :global(.open-closed-art *) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.oc-burst {
			display: none !important;
		}

		.oc-option.good,
		.oc-option.wrong,
		.oc-a-bunny.hop,
		.oc-b-bunny.hop,
		.oc-c-bunny.hop {
			transform: none !important;
		}

		.oc-win-art,
		.oc-win-cue :global(svg) {
			animation: none !important;
		}
	}
</style>
