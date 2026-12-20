<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Double it redesign, round 1 (3 mechanics).
	 * Three genuinely different mechanics over the same four demo boards:
	 *   A Butterfly wing mirror — tap a leaf; the butterfly's folded right wing unfolds and mirrors the fruit group.
	 *   B Twin orchard baskets — drag or tap a number tag onto the empty basket; it fills with the same fruit group.
	 *   C Bunny's bead-wire double — drag or tap the honey bead along the 0–20 wire to the number that is double.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		range,
		type DoubleNumberDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/double-number-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const BF_STAGGER = 60;
	const TB_STAGGER = 45;
	const BW_STAGGER = 45;
	const BW_MAX = 20;
	const BW_TICKS = Array.from({ length: BW_MAX + 1 }, (_, i) => i);
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/double-number', { locale }));

	type TimerHandle = ReturnType<typeof setTimeout>;
	interface TimerBag {
		after(ms: number, fn: () => void): TimerHandle;
		clear(): void;
	}
	function makeTimers(): TimerBag {
		const timers = new Set<TimerHandle>();
		return {
			after(ms, fn) {
				const timer = setTimeout(() => {
					timers.delete(timer);
					fn();
				}, ms);
				timers.add(timer);
				return timer;
			},
			clear() {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const bfTimers = makeTimers();
	const tbTimers = makeTimers();
	const bwTimers = makeTimers();
	let alive = true;

	// ── A — Butterfly wing mirror ──────────────────────────────────────────
	let bfBoard = $state(0);
	let bfPips = $state<boolean[]>([false, false, false]);
	let bfDone = $state(false);
	let bfFeedback = $state<'correct' | 'wrong' | null>(null);
	let bfWrongValue = $state<number | null>(null);
	let bfPicked = $state<number | null>(null);
	let bfMisses = $state(0);
	const bfCurrent = $derived(DEMO_BOARDS[bfBoard] ?? DEMO_BOARDS[0]);
	const bfBusy = $derived(bfFeedback !== null);
	const bfSolved = $derived(bfFeedback === 'correct' && bfPicked !== null);
	const bfHelper = $derived(
		bfSolved
			? mechanicConfig('A').goodHelper(bfCurrent.shown, bfCurrent.answer)
			: mechanicConfig('A').initialHelper
	);
	function resetBf(): void {
		bfTimers.clear();
		bfBoard = 0;
		bfPips = [false, false, false];
		bfDone = false;
		bfFeedback = null;
		bfWrongValue = null;
		bfPicked = null;
		bfMisses = 0;
	}
	function answerBf(value: number): void {
		if (bfDone || bfBusy) return;
		const snapshot = DEMO_BOARDS;
		const boardIndex = bfBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			bfFeedback = 'correct';
			bfPicked = value;
			bfWrongValue = null;
			bfTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				bfPips = bfPips.map((done, index) => (index === boardIndex ? true : done));
				bfFeedback = null;
				bfPicked = null;
				if (boardIndex + 1 >= snapshot.length) bfDone = true;
				else {
					bfBoard = boardIndex + 1;
					bfWrongValue = null;
				}
			});
		} else {
			bfFeedback = 'wrong';
			bfWrongValue = value;
			bfPicked = null;
			bfMisses += 1;
			bfTimers.after(WRONG_MS, () => {
				if (!alive) return;
				bfFeedback = null;
				bfWrongValue = null;
			});
		}
	}

	// ── B — Twin orchard baskets ───────────────────────────────────────────
	let tbBoard = $state(0);
	let tbPips = $state<boolean[]>([false, false, false]);
	let tbDone = $state(false);
	let tbFeedback = $state<'correct' | 'wrong' | null>(null);
	let tbWrongValue = $state<number | null>(null);
	let tbPicked = $state<number | null>(null);
	let tbMisses = $state(0);
	let tbDragValue = $state<number | null>(null);
	let tbDragActive = $state(false);
	let tbHover = $state(false);
	let tbGhost = $state<{ x: number; y: number } | null>(null);
	let tbPointerId = -1;
	let tbStartX = 0;
	let tbStartY = 0;
	let tbMoved = false;
	let tbSuppressClick = false;
	const tbCurrent = $derived(DEMO_BOARDS[tbBoard] ?? DEMO_BOARDS[0]);
	const tbBusy = $derived(tbFeedback !== null);
	const tbSolved = $derived(tbFeedback === 'correct' && tbPicked !== null);
	const tbHelper = $derived(
		tbSolved
			? mechanicConfig('B').goodHelper(tbCurrent.shown, tbCurrent.answer)
			: mechanicConfig('B').initialHelper
	);
	function resetTbDrag(): void {
		tbPointerId = -1;
		tbMoved = false;
		tbDragActive = false;
		tbDragValue = null;
		tbHover = false;
		tbGhost = null;
	}
	function resetTb(): void {
		tbTimers.clear();
		tbBoard = 0;
		tbPips = [false, false, false];
		tbDone = false;
		tbFeedback = null;
		tbWrongValue = null;
		tbPicked = null;
		tbMisses = 0;
		tbSuppressClick = false;
		resetTbDrag();
	}
	function answerTb(value: number): void {
		if (tbDone || tbFeedback !== null) return;
		resetTbDrag();
		const snapshot = DEMO_BOARDS;
		const boardIndex = tbBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			tbFeedback = 'correct';
			tbPicked = value;
			tbWrongValue = null;
			tbTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				tbPips = tbPips.map((done, index) => (index === boardIndex ? true : done));
				tbFeedback = null;
				tbPicked = null;
				if (boardIndex + 1 >= snapshot.length) tbDone = true;
				else {
					tbBoard = boardIndex + 1;
					tbWrongValue = null;
				}
			});
		} else {
			tbFeedback = 'wrong';
			tbWrongValue = value;
			tbPicked = null;
			tbMisses += 1;
			tbTimers.after(WRONG_MS, () => {
				if (!alive) return;
				tbFeedback = null;
				tbWrongValue = null;
			});
		}
	}
	function tbDown(event: PointerEvent, value: number): void {
		if (tbDone || tbBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		tbPointerId = event.pointerId;
		tbStartX = event.clientX;
		tbStartY = event.clientY;
		tbDragValue = value;
		tbMoved = false;
		tbDragActive = false;
		tbHover = false;
		tbGhost = null;
	}
	function tbMove(event: PointerEvent): void {
		if (tbPointerId === -1 || event.pointerId !== tbPointerId || tbDragValue === null) return;
		if (!tbMoved) {
			if (Math.hypot(event.clientX - tbStartX, event.clientY - tbStartY) < 8) return;
			tbMoved = true;
			tbDragActive = true;
		}
		tbGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		let hit = !!under?.closest?.('.tb-basket.right:not(.solved)');
		if (!hit) {
			const target = document.querySelector('.tb-basket.right:not(.solved)');
			const box = target?.getBoundingClientRect();
			if (box)
				hit =
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom;
		}
		tbHover = hit;
	}
	function tbUp(event: PointerEvent): void {
		if (tbPointerId === -1 || event.pointerId !== tbPointerId) return;
		const value = tbDragValue;
		const wasMoved = tbMoved;
		const over = tbHover;
		resetTbDrag();
		if (wasMoved) {
			tbSuppressClick = true;
			tbTimers.after(0, () => {
				tbSuppressClick = false;
			});
			if (over && value !== null) answerTb(value);
		}
	}
	function tbCancel(event: PointerEvent): void {
		if (tbPointerId === -1 || event.pointerId !== tbPointerId) return;
		resetTbDrag();
	}
	function tbClick(value: number): void {
		if (tbSuppressClick) return;
		answerTb(value);
	}

	// ── C — Bunny's bead-wire double ───────────────────────────────────────
	let bwBoard = $state(0);
	let bwPips = $state<boolean[]>([false, false, false]);
	let bwDone = $state(false);
	let bwFeedback = $state<'correct' | 'wrong' | null>(null);
	let bwWrongValue = $state<number | null>(null);
	let bwPicked = $state<number | null>(null);
	let bwMisses = $state(0);
	let bwPos = $state(0);
	let bwDragging = $state(false);
	let bwWireEl: HTMLDivElement | null = $state(null);
	let bwPointerId = -1;
	let bwStartX = 0;
	let bwStartY = 0;
	let bwStartPos = 0;
	let bwMoved = false;
	const bwCurrent = $derived(DEMO_BOARDS[bwBoard] ?? DEMO_BOARDS[0]);
	const bwBusy = $derived(bwFeedback !== null);
	const bwSolved = $derived(bwFeedback === 'correct' && bwPicked !== null);
	const bwHelper = $derived(
		bwSolved
			? mechanicConfig('C').goodHelper(bwCurrent.shown, bwCurrent.answer)
			: mechanicConfig('C').initialHelper
	);
	function resetBwDrag(): void {
		bwPointerId = -1;
		bwMoved = false;
		bwDragging = false;
	}
	function resetBw(): void {
		bwTimers.clear();
		bwBoard = 0;
		bwPips = [false, false, false];
		bwDone = false;
		bwFeedback = null;
		bwWrongValue = null;
		bwPicked = null;
		bwMisses = 0;
		bwPos = 0;
		resetBwDrag();
	}
	function answerBw(value: number): void {
		if (bwDone || bwFeedback !== null) return;
		resetBwDrag();
		const snapshot = DEMO_BOARDS;
		const boardIndex = bwBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			bwFeedback = 'correct';
			bwPicked = value;
			bwWrongValue = null;
			bwTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				bwPips = bwPips.map((done, index) => (index === boardIndex ? true : done));
				bwFeedback = null;
				bwPicked = null;
				if (boardIndex + 1 >= snapshot.length) bwDone = true;
				else {
					bwBoard = boardIndex + 1;
					bwWrongValue = null;
					bwPos = 0;
				}
			});
		} else {
			bwFeedback = 'wrong';
			bwWrongValue = value;
			bwPicked = null;
			bwMisses += 1;
			bwTimers.after(WRONG_MS, () => {
				if (!alive) return;
				bwFeedback = null;
				bwWrongValue = null;
				bwPos = 0;
			});
		}
	}
	function bwTickFromX(clientX: number): number {
		const el = bwWireEl;
		if (!el) return bwPos;
		const rect = el.getBoundingClientRect();
		const styles = getComputedStyle(el);
		const padL = parseFloat(styles.paddingLeft) || 0;
		const padR = parseFloat(styles.paddingRight) || 0;
		const span = Math.max(1, rect.width - padL - padR);
		const frac = (clientX - rect.left - padL) / span;
		const tick = Math.round(frac * BW_MAX);
		return Math.min(BW_MAX, Math.max(0, tick));
	}
	function bwBeadDown(event: PointerEvent): void {
		if (bwDone || bwBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.stopPropagation();
		bwPointerId = event.pointerId;
		bwStartX = event.clientX;
		bwStartY = event.clientY;
		bwStartPos = bwPos;
		bwMoved = false;
		bwDragging = true;
	}
	function bwBeadMove(event: PointerEvent): void {
		if (bwPointerId === -1 || event.pointerId !== bwPointerId || !bwDragging) return;
		if (!bwMoved) {
			if (Math.hypot(event.clientX - bwStartX, event.clientY - bwStartY) < 6) return;
			bwMoved = true;
		}
		bwPos = bwTickFromX(event.clientX);
	}
	function bwBeadUp(event: PointerEvent): void {
		if (bwPointerId === -1 || event.pointerId !== bwPointerId) return;
		const wasMoved = bwMoved;
		resetBwDrag();
		if (wasMoved) answerBw(bwPos);
	}
	function bwBeadCancel(event: PointerEvent): void {
		if (bwPointerId === -1 || event.pointerId !== bwPointerId) return;
		bwPos = bwStartPos;
		resetBwDrag();
	}
	function bwWireDown(event: PointerEvent): void {
		if (bwDone || bwBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if ((event.target as Element | null)?.closest?.('.bw-bead')) return;
		const tick = bwTickFromX(event.clientX);
		bwPos = tick;
		answerBw(tick);
	}
	function onWindowPointerMove(event: PointerEvent): void {
		tbMove(event);
		bwBeadMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		tbUp(event);
		bwBeadUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		tbCancel(event);
		bwBeadCancel(event);
	}

	// ── Switcher ───────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			bfTimers.clear();
			tbTimers.clear();
			bwTimers.clear();
			resetTbDrag();
			tbSuppressClick = false;
			resetBwDrag();
			iteration = key;
			if (key === 'A') resetBf();
			else if (key === 'B') resetTb();
			else resetBw();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
		)
			return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}
	function resetActive(): void {
		if (iteration === 'A') resetBf();
		else if (iteration === 'B') resetTb();
		else resetBw();
	}
	onDestroy(() => {
		alive = false;
		bfTimers.clear();
		tbTimers.clear();
		bwTimers.clear();
		resetTbDrag();
		resetBwDrag();
	});

	function buildPanel(
		board: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		wrongValue: number | null,
		picked: number | null,
		misses: number,
		cfg: ReturnType<typeof mechanicConfig>
	) {
		const current: DoubleNumberDemoBoard = DEMO_BOARDS[board] ?? DEMO_BOARDS[0];
		const choice =
			feedback === 'wrong' && wrongValue !== null
				? cfg.choiceWrong(wrongValue)
				: feedback === 'correct' && picked !== null
					? cfg.choiceRight(picked)
					: '—';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown} + ${current.shown} = ?`,
			progressLabel: cfg.progressLabel,
			progress: done ? '—' : `${feedback === 'correct' && picked !== null ? 1 : 0} / 1`,
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	}
	const statePanel = $derived.by(() => {
		if (iteration === 'A')
			return buildPanel(
				bfBoard,
				bfDone,
				bfFeedback,
				bfWrongValue,
				bfPicked,
				bfMisses,
				mechanicConfig('A')
			);
		if (iteration === 'B')
			return buildPanel(
				tbBoard,
				tbDone,
				tbFeedback,
				tbWrongValue,
				tbPicked,
				tbMisses,
				mechanicConfig('B')
			);
		return buildPanel(
			bwBoard,
			bwDone,
			bwFeedback,
			bwWrongValue,
			bwPicked,
			bwMisses,
			mechanicConfig('C')
		);
	});
</script>

<svelte:head>
	<title>Lumi — Double it redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Double it — mechanics</h1>
		<p>
			Learning goal: <strong>{m.doublenum_desc()}</strong> The existing game is kind
			<code>choice</code> with native <code>numberCard</code>, prompt <code>doublenum_prompt</code>
			({m.doublenum_prompt()}) and hint <code>doublenum_hint</code>
			({m.doublenum_hint()}). Four demo boards mirror levels 1, 4, 7 and 10 — Board 1 Level 1 /
			apple / 2 → 4 [options 4, 3]; Board 2 Level 4 / banana / 4 → 8 [6, 8, 9]; Board 3 Level 7 /
			lemon / 6 → 12 [10, 12, 14, 16]; Board 4 Level 10 / watermelon / 9 → 18 [14, 16, 18, 20, 12].
			Three mechanics over the same boards:
			<strong>A Butterfly wing mirror</strong>
			— a sunny flower meadow (sky, sun, 2 drifting clouds, hills, grass, flowers) with a big friendly
			CSS butterfly: its open left wing shows the numeral and that many fruit stickers, the right wing
			starts folded as a thin dashed outline, and the scattered meadow leaf cards are the answers. Tap
			the leaf with the double and the right wing unfolds to mirror the same fruit group (60 ms staggered
			pop), a honey total ribbon <code>shown + shown = answer</code> pops, the butterfly flutters
			and 6 sparks fly.
			<strong>B Twin orchard baskets</strong>
			— a sunny orchard table (sky, sun, clouds, hills, apple tree, wooden table) with two wicker baskets:
			the left holds the numeral tag and fruit group, the right is empty with a honey dashed tag slot,
			and the number tags wait in a tray. Drag a tag onto the empty basket (fixed rotated ghost, dimmed
			source, honey-hot slot, calm 8 px-threshold drop-away with no penalty) or tap it; the right tag
			snaps green, the second basket fills with the same fruit (45 ms stagger), a honey banner
			<code>shown + shown = answer</code> appears and 6 sparks pop.
			<strong>C Bunny's bead-wire double</strong>
			— a sunny garden with a wooden bead-wire number line from 0 to 20 (21 tick stops, prominent numerals
			at 0, 2, 4 … 20), a large honey bead with a chunky handle starting at 0, a card with the numeral
			and fruit group, and the shared bunny <code>face.happy</code> peeking near the wire end. Drag
			the bead (nearest-tick snapping, auto-check on release) or tap anywhere on the wire; the right
			tick turns the bead green, pops two equal groups of fruit with
			<code>shown + shown = answer</code>
			and 6 sparks. Wrong choices in every mechanic show coral + <code>tryAgain</code> “Try again!”
			with a 900 ms lock (all answer controls disabled or ignored, no fail state, misses counted; C
			springs the bead back to 0); right choices show 6 sparks, <code>correctTap</code> “Yes!”,
			green helper text, a 1040 ms hold, then a filled honey pip and advance. Done screens use
			<code>Confetti</code>
			+ Play again + 3 stars. Shared art only: the 10 approved realistic <code>fruit.*</code>
			stickers for both equal groups and the shared bunny <code>face.happy</code> sticker in C — no new
			art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Double it round 1 mechanics">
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
			{#if iteration === 'A'}
				{#if bfDone}
					<div class="proto-done">
						<Confetti />
						<div class="bf-win-art" aria-hidden="true">
							<span class="bf-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bf-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="bf-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetBf}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bfBoard + 1} of {TOTAL_DEMO_BOARDS} · {bfCurrent.label}</p>
					<h2 class="proto-title">{m.doublenum_name()}</h2>
					<p class="proto-prompt">{m.doublenum_prompt()}</p>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="proto-hint">{m.doublenum_hint()}</p>
					<p class="bf-helper" class:good={bfSolved}>{bfHelper}</p>
					<div class="bf-pips" aria-hidden="true">
						{#each bfPips as done, index (index)}
							<span class="bf-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="bf-stage"
						class:good={bfSolved}
						class:wrong={bfFeedback === 'wrong'}
						data-feedback={bfFeedback ?? ''}
						data-board={bfBoard + 1}
					>
						<span class="bf-sky" aria-hidden="true"></span>
						<span class="bf-sun" aria-hidden="true"></span>
						<span class="bf-cloud c1" aria-hidden="true"></span>
						<span class="bf-cloud c2" aria-hidden="true"></span>
						<span class="bf-hill back" aria-hidden="true"></span>
						<span class="bf-hill front" aria-hidden="true"></span>
						<span class="bf-grass" aria-hidden="true"></span>
						<i class="bf-flower f1" aria-hidden="true"></i>
						<i class="bf-flower f2" aria-hidden="true"></i>
						<i class="bf-flower f3" aria-hidden="true"></i>
						<i class="bf-flower f4" aria-hidden="true"></i>
						<div
							class="bf-butterfly"
							class:flutter={bfSolved}
							role="group"
							aria-label={m.doublenum_prompt()}
						>
							<div class="bf-wing left open" data-side="left">
								<strong class="bf-badge">{bfCurrent.shown}</strong>
								<span class="bf-fruits" aria-hidden="true">
									{#each range(bfCurrent.shown) as i (i)}
										<span class="bf-fruit" style={`--d:${i * BF_STAGGER}ms`}>
											<FruitArt fruit={bfCurrent.fruit} {i} />
										</span>
									{/each}
								</span>
							</div>
							<span class="bf-body" aria-hidden="true"></span>
							<div
								class="bf-wing right"
								class:open={bfSolved}
								data-side="right"
								aria-label={bfSolved ? `${bfCurrent.shown} fruit` : 'Folded wing'}
							>
								{#if bfSolved}
									<strong class="bf-badge">{bfCurrent.shown}</strong>
									<span class="bf-fruits" aria-hidden="true">
										{#each range(bfCurrent.shown) as i (i)}
											<span class="bf-fruit" style={`--d:${i * BF_STAGGER}ms`}>
												<FruitArt fruit={bfCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								{:else}
									<span class="bf-fold" aria-hidden="true">?</span>
								{/if}
							</div>
						</div>
						{#if bfSolved}
							<span class="bf-ribbon">
								{bfCurrent.shown} + {bfCurrent.shown} = {bfCurrent.answer}
							</span>
							<span class="bf-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="bf-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
						<div class="bf-leaves" role="group" aria-label="Leaf answers">
							{#each bfCurrent.options as option (option)}
								<button
									class="bf-leaf"
									class:good={bfSolved && bfPicked === option}
									class:wrong={bfFeedback === 'wrong' && bfWrongValue === option}
									data-value={option}
									type="button"
									disabled={bfBusy}
									aria-label={String(option)}
									onclick={() => answerBf(option)}
								>
									<span class="bf-leaf-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback bf-feedback"
						class:good={bfFeedback === 'correct'}
						class:retry={bfFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bfFeedback === 'correct'}{m.correctTap()}{:else if bfFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if tbDone}
					<div class="proto-done">
						<Confetti />
						<div class="tb-win-art" aria-hidden="true">
							<span class="tb-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tb-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="tb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetTb}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {tbBoard + 1} of {TOTAL_DEMO_BOARDS} · {tbCurrent.label}</p>
					<h2 class="proto-title">{m.doublenum_name()}</h2>
					<p class="proto-prompt">{m.doublenum_prompt()}</p>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="proto-hint">{m.doublenum_hint()}</p>
					<p class="tb-helper" class:good={tbSolved}>{tbHelper}</p>
					<div class="tb-pips" aria-hidden="true">
						{#each tbPips as done, index (index)}
							<span class="tb-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="tb-stage"
						class:good={tbSolved}
						class:wrong={tbFeedback === 'wrong'}
						data-feedback={tbFeedback ?? ''}
						data-board={tbBoard + 1}
					>
						<span class="tb-sky" aria-hidden="true"></span>
						<span class="tb-sun" aria-hidden="true"></span>
						<span class="tb-cloud c1" aria-hidden="true"></span>
						<span class="tb-cloud c2" aria-hidden="true"></span>
						<span class="tb-hill back" aria-hidden="true"></span>
						<span class="tb-hill front" aria-hidden="true"></span>
						<span class="tb-grass" aria-hidden="true"></span>
						<span class="tb-tree" aria-hidden="true">
							<i class="tb-trunk"></i><i class="tb-canopy c1"></i><i class="tb-canopy c2"></i><i
								class="tb-canopy c3"
							></i><i class="tb-tree-apple a1"></i><i class="tb-tree-apple a2"></i><i
								class="tb-tree-apple a3"
							></i><i class="tb-tree-apple a4"></i>
						</span>
						<span class="tb-table" aria-hidden="true"></span>
						<div class="tb-baskets" role="group" aria-label={m.doublenum_prompt()}>
							<div class="tb-basket left" data-side="left">
								<span class="tb-basket-num">{tbCurrent.shown}</span>
								<span class="tb-basket-body">
									<span class="tb-basket-fruits" aria-hidden="true">
										{#each range(tbCurrent.shown) as i (i)}
											<span class="tb-fruit" style={`--d:${i * TB_STAGGER}ms`}>
												<FruitArt fruit={tbCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</span>
								<span class="tb-basket-handle" aria-hidden="true"></span>
							</div>
							<div
								class="tb-basket right"
								class:solved={tbSolved}
								class:hot={tbDragActive && tbHover}
								data-side="right"
								aria-label="Empty basket"
							>
								{#if tbSolved}
									<span class="tb-basket-num good">{tbCurrent.answer}</span>
									<span class="tb-basket-body">
										<span class="tb-basket-fruits" aria-hidden="true">
											{#each range(tbCurrent.shown) as i (i)}
												<span class="tb-fruit" style={`--d:${i * TB_STAGGER}ms`}>
													<FruitArt fruit={tbCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
									</span>
								{:else}
									<span
										class="tb-slot"
										class:hot={tbDragActive && tbHover}
										aria-label="Empty tag slot"
									>
										?
									</span>
									<span class="tb-basket-body empty">
										<span class="tb-slot-hint" aria-hidden="true"></span>
									</span>
								{/if}
								<span class="tb-basket-handle" aria-hidden="true"></span>
								{#if tbSolved}
									<span class="tb-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="tb-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="tb-ribbon-row">
							{#if tbSolved}
								<span class="tb-ribbon">
									{tbCurrent.shown} + {tbCurrent.shown} = {tbCurrent.answer}
								</span>
							{/if}
						</div>
						<div class="tb-tray" role="group" aria-label="Number tags">
							{#each tbCurrent.options as option (option)}
								<button
									class="tb-tag"
									class:good={tbSolved && tbPicked === option}
									class:used={tbSolved && tbPicked === option}
									class:wrong={tbFeedback === 'wrong' && tbWrongValue === option}
									class:dim={tbDragActive && tbDragValue === option}
									data-value={option}
									type="button"
									disabled={tbBusy}
									aria-label={String(option)}
									onpointerdown={(event) => tbDown(event, option)}
									onclick={() => tbClick(option)}
								>
									<span class="tb-tag-hole" aria-hidden="true"></span>
									<span class="tb-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback tb-feedback"
						class:good={tbFeedback === 'correct'}
						class:retry={tbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if tbFeedback === 'correct'}{m.correctTap()}{:else if tbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if bwDone}
					<div class="proto-done">
						<Confetti />
						<div class="bw-win-art" aria-hidden="true">
							<span class="bw-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bw-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="bw-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetBw}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bwBoard + 1} of {TOTAL_DEMO_BOARDS} · {bwCurrent.label}</p>
					<h2 class="proto-title">{m.doublenum_name()}</h2>
					<p class="proto-prompt">{m.doublenum_prompt()}</p>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="proto-hint">{m.doublenum_hint()}</p>
					<p class="bw-helper" class:good={bwSolved}>{bwHelper}</p>
					<div class="bw-pips" aria-hidden="true">
						{#each bwPips as done, index (index)}
							<span class="bw-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="bw-stage"
						class:good={bwSolved}
						class:wrong={bwFeedback === 'wrong'}
						data-feedback={bwFeedback ?? ''}
						data-board={bwBoard + 1}
						data-mood={bwFeedback === 'correct'
							? 'hop'
							: bwFeedback === 'wrong'
								? 'wobble'
								: 'idle'}
					>
						<span class="bw-sky" aria-hidden="true"></span>
						<span class="bw-sun" aria-hidden="true"></span>
						<span class="bw-cloud c1" aria-hidden="true"></span>
						<span class="bw-cloud c2" aria-hidden="true"></span>
						<span class="bw-hill back" aria-hidden="true"></span>
						<span class="bw-hill front" aria-hidden="true"></span>
						<span class="bw-grass" aria-hidden="true"></span>
						<i class="bw-flower f1" aria-hidden="true"></i>
						<i class="bw-flower f2" aria-hidden="true"></i>
						<div class="bw-card" role="group" aria-label={m.doublenum_prompt()}>
							<div class="bw-card-head">
								<strong class="bw-card-num">{bwCurrent.shown}</strong>
								<span class="bw-card-prompt">{m.doublenum_prompt()}</span>
							</div>
							<span class="bw-card-fruits" aria-hidden="true">
								{#each range(bwCurrent.shown) as i (i)}
									<span class="bw-card-fruit" style={`--d:${i * BW_STAGGER}ms`}>
										<FruitArt fruit={bwCurrent.fruit} {i} />
									</span>
								{/each}
							</span>
						</div>
						<div class="bw-play">
							<div class="bw-bunny" class:hop={bwSolved} aria-hidden="true">
								<span class="bw-bunny-face"><BunnyFace emotion="happy" /></span>
							</div>
							<div
								class="bw-wire"
								bind:this={bwWireEl}
								role="group"
								aria-label="Bead wire from 0 to 20"
								data-value={bwPos}
								onpointerdown={bwWireDown}
							>
								<div class="bw-track">
									<span class="bw-rail" aria-hidden="true"></span>
									<div class="bw-ticks" aria-hidden="true">
										{#each BW_TICKS as tick (tick)}
											<span
												class="bw-tick"
												class:major={tick % 2 === 0}
												class:end={tick === 0 || tick === BW_MAX}
												class:wrong={bwFeedback === 'wrong' && bwWrongValue === tick}
												class:good={bwSolved && bwPicked === tick}
												data-value={tick}
												style={`left:${(tick / BW_MAX) * 100}%`}
											>
												<i class="bw-tick-mark"></i>
												{#if tick % 2 === 0}
													<span class="bw-tick-label" class:end={tick === 0 || tick === BW_MAX}>
														{tick}
													</span>
												{/if}
											</span>
										{/each}
									</div>
									<button
										class="bw-bead"
										class:good={bwSolved}
										class:wrong={bwFeedback === 'wrong'}
										class:dragging={bwDragging}
										style={`left:${(bwPos / BW_MAX) * 100}%`}
										type="button"
										disabled={bwBusy}
										aria-label={`Honey bead at ${bwPos}`}
										onpointerdown={bwBeadDown}
									>
										<span class="bw-bead-handle" aria-hidden="true"></span>
										<span class="bw-bead-num">{bwPos}</span>
									</button>
									{#if bwSolved}
										<span
											class="bw-burst"
											style={`left:${(bwPos / BW_MAX) * 100}%`}
											aria-hidden="true"
										>
											{#each SPARKS as spark, index (index)}
												<i
													class="bw-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							</div>
						</div>
						{#if bwSolved}
							<div class="bw-groups" aria-hidden="true">
								{#each [0, 1] as group (group)}
									<span
										class="bw-group"
										class:left={group === 0}
										class:right={group === 1}
										data-group={group}
									>
										{#each range(bwCurrent.shown) as i (i)}
											<span class="bw-fruit" style={`--d:${i * BW_STAGGER}ms`}>
												<FruitArt fruit={bwCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								{/each}
							</div>
							<span class="bw-ribbon">
								{bwCurrent.shown} + {bwCurrent.shown} = {bwCurrent.answer}
							</span>
						{/if}
					</div>
					<p
						class="feedback bw-feedback"
						class:good={bwFeedback === 'correct'}
						class:retry={bwFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bwFeedback === 'correct'}{m.correctTap()}{:else if bwFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
					<dd data-state="progress">{statePanel.progress}</dd>
				</div>
				<div>
					<dt>Last move</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in Double it">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys or messages in
				round 1) plus the shared realistic bunny <code>face.happy</code> sticker in C — legacy
				<code>FruitArt</code> SVG stays as fallback
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'B' && tbGhost && tbDragActive && tbDragValue !== null}
	<span class="tb-ghost" style={`left:${tbGhost.x}px; top:${tbGhost.y}px;`} aria-hidden="true">
		<span class="tb-ghost-num">{tbDragValue}</span>
	</span>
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
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.6rem;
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
		padding: 1.15rem 1.2rem 1.05rem;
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
		margin: 0.25rem 0 0.15rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-prompt {
		margin: 0 auto 0.15rem;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 800;
		color: #8f5a1e;
	}

	.proto-sub {
		margin: 0 auto 0.25rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.4;
	}

	.proto-hint {
		margin: 0 auto 0.4rem;
		max-width: 34rem;
		text-align: center;
		color: #7a6a5a;
		font-size: 0.78rem;
		font-weight: 600;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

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

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.bf-win-art,
	.tb-win-art,
	.bw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.bf-win-cue,
	.tb-win-cue,
	.bw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.bf-win-cue :global(svg),
	.tb-win-cue :global(svg),
	.bw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bf-win-stars,
	.tb-win-stars,
	.bw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.bf-win-stars span:nth-child(2),
	.tb-win-stars span:nth-child(2),
	.bw-win-stars span:nth-child(2) {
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
		box-sizing: border-box;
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

	/* ── Shared helpers, pips, sparks ──────────────────────────────────────── */
	.bf-helper,
	.tb-helper,
	.bw-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcba;
		color: #7a4a12;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		box-sizing: border-box;
	}

	.bf-helper.good,
	.tb-helper.good,
	.bw-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.bf-pips,
	.tb-pips,
	.bw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.bf-pip,
	.tb-pip,
	.bw-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.bf-pip.full,
	.tb-pip.full,
	.bw-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.bf-pip.full::before,
	.tb-pip.full::before,
	.bw-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.bf-spark,
	.tb-spark,
	.bw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: dn-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bf-spark:nth-child(even),
	.tb-spark:nth-child(even),
	.bw-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.bf-spark:nth-child(3n),
	.tb-spark:nth-child(3n),
	.bw-spark:nth-child(3n) {
		background: #7fc4f0;
		box-shadow: 0 0 0 2px #dff1fd;
	}

	.bf-burst,
	.tb-burst,
	.bw-burst {
		position: absolute;
		width: 0;
		height: 0;
		pointer-events: none;
	}

	/* ── Shared stage chrome ───────────────────────────────────────────────── */
	.bf-stage,
	.tb-stage,
	.bw-stage {
		position: relative;
		overflow: clip;
		min-height: 27rem;
		border-radius: 1.25rem;
		border: 1.5px solid #e2d4bd;
		box-shadow: inset 0 0.2rem 0.9rem rgba(90, 120, 60, 0.12);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.bf-stage.good,
	.tb-stage.good,
	.bw-stage.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px rgba(111, 191, 115, 0.38),
			inset 0 0.2rem 0.9rem rgba(90, 120, 60, 0.12);
	}

	.bf-stage.wrong,
	.tb-stage.wrong,
	.bw-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 2px rgba(228, 87, 79, 0.28),
			inset 0 0.2rem 0.9rem rgba(90, 120, 60, 0.12);
	}

	.bf-sky,
	.tb-sky,
	.bw-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		background: linear-gradient(180deg, #a9dcff 0%, #eaf7ff 42%, #f7f7dd 60%, #cdeaa9 100%);
	}

	.bf-sun,
	.tb-sun,
	.bw-sun {
		position: absolute;
		right: 1.4rem;
		top: 1rem;
		z-index: 1;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd34d 62%, #f5a623);
		box-shadow:
			0 0 0 0.5rem rgba(255, 221, 110, 0.35),
			0 0 1.4rem rgba(255, 200, 70, 0.75);
	}

	.bf-cloud,
	.tb-cloud,
	.bw-cloud {
		position: absolute;
		z-index: 1;
		width: 3.4rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem -0.42rem 0 -0.1rem #ffffff,
			-0.85rem -0.28rem 0 -0.18rem #ffffff;
		animation: dn-cloud-drift 7s ease-in-out infinite alternate;
	}

	.bf-cloud.c1,
	.tb-cloud.c1,
	.bw-cloud.c1 {
		left: 9%;
		top: 1.1rem;
	}

	.bf-cloud.c2,
	.tb-cloud.c2,
	.bw-cloud.c2 {
		right: 24%;
		top: 2.2rem;
		width: 2.6rem;
		height: 0.9rem;
		opacity: 0.82;
		animation-duration: 9s;
		animation-delay: -2.4s;
	}

	.bf-hill,
	.tb-hill,
	.bw-hill {
		position: absolute;
		z-index: 1;
		border-radius: 50% 50% 0 0;
	}

	.bf-hill.back,
	.tb-hill.back,
	.bw-hill.back {
		left: -8%;
		width: 64%;
		height: 8rem;
		background: #b6dd8f;
	}

	.bf-hill.front,
	.tb-hill.front,
	.bw-hill.front {
		right: -10%;
		width: 68%;
		height: 6.4rem;
		background: #9fd27b;
	}

	.bf-hill.back,
	.tb-hill.back,
	.bw-hill.back {
		bottom: 5.6rem;
	}

	.bf-hill.front,
	.tb-hill.front,
	.bw-hill.front {
		bottom: 4.6rem;
	}

	.bf-grass,
	.tb-grass,
	.bw-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 2;
	}

	.bf-grass {
		height: 9.4rem;
		background: linear-gradient(#a8d883, #7fbf60);
	}

	.tb-grass {
		height: 8.8rem;
		background: linear-gradient(#a8d883, #7fbf60);
	}

	.bw-grass {
		height: 6.6rem;
		background: linear-gradient(#b6e092, #8cc86b);
	}

	.bf-flower,
	.bw-flower {
		position: absolute;
		z-index: 3;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, #ff9fb8 31% 64%, transparent 66%);
		box-shadow: 0 0 0 0.2rem rgba(255, 179, 200, 0.55);
	}

	.bf-flower.f1,
	.bw-flower.f1 {
		left: 8%;
		bottom: 2.4rem;
	}

	.bf-flower.f2,
	.bw-flower.f2 {
		right: 9%;
		bottom: 2.1rem;
	}

	.bf-flower.f3 {
		left: 25%;
		bottom: 1.1rem;
		background: radial-gradient(circle, #ffd34d 0 28%, #fff7ec 31% 64%, transparent 66%);
	}

	.bf-flower.f4 {
		right: 27%;
		bottom: 1rem;
		background: radial-gradient(circle, #ffd34d 0 28%, #c9b7f2 31% 64%, transparent 66%);
	}

	/* ── A — Butterfly wing mirror ─────────────────────────────────────────── */
	.bf-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		background: #cdeaa9;
	}

	.bf-butterfly {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 10.5rem) 0.95rem minmax(0, 10.5rem);
		align-items: center;
		justify-content: center;
		width: 100%;
		margin-top: 2.2rem;
		animation: bf-idle 3.6s ease-in-out infinite;
	}

	.bf-butterfly.flutter {
		animation: bf-flutter 760ms ease;
	}

	.bf-wing {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-width: 0;
		min-height: 10.4rem;
		padding: 0.65rem 0.4rem 0.7rem;
		border-radius: 68% 32% 58% 42% / 58% 46% 54% 42%;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
	}

	.bf-wing.left {
		background: linear-gradient(140deg, #ffe1ec, #ffd0d9 55%, #ffc7b5);
		border: 2.5px solid #f097a8;
		box-shadow:
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.45),
			0 0.35rem 0.7rem rgba(150, 80, 90, 0.16);
	}

	.bf-wing.right {
		border-radius: 32% 68% 42% 58% / 46% 58% 42% 54%;
	}

	.bf-wing.right:not(.open) {
		background: rgba(255, 255, 255, 0.34);
		border: 2px dashed #b59f88;
		box-shadow: none;
	}

	.bf-wing.right.open {
		background: linear-gradient(220deg, #e9defc, #ffd0e2 55%, #ffd9b8);
		border: 2.5px solid #b58fd8;
		box-shadow:
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.45),
			0 0.35rem 0.7rem rgba(110, 80, 150, 0.16);
		transform-origin: 0 50%;
		animation: bf-unfold 620ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.bf-badge {
		display: grid;
		place-items: center;
		min-width: 2.2rem;
		height: 2.2rem;
		padding: 0 0.5rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2.5px solid #f5a623;
		color: #8f5a1e;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.15rem 0 rgba(143, 90, 30, 0.22);
	}

	.bf-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.14rem;
		width: 100%;
		max-width: 6.6rem;
		min-height: 2.2rem;
	}

	.bf-fruit {
		display: block;
		width: 1.42rem;
		height: 1.42rem;
	}

	.bf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bf-wing.right.open .bf-fruit {
		animation: bf-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		animation-delay: var(--d, 0ms);
	}

	.bf-fold {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px dashed #b59f88;
		color: #a38b73;
		font-size: 1.05rem;
		font-weight: 900;
	}

	.bf-body {
		position: relative;
		z-index: 2;
		align-self: stretch;
		min-height: 7.2rem;
		margin: 1.2rem 0;
		border-radius: 999px;
		background: linear-gradient(#6b4636, #4a2c2a);
	}

	.bf-body::before,
	.bf-body::after {
		content: '';
		position: absolute;
		top: -1.05rem;
		width: 1.1rem;
		height: 1.15rem;
		border-top: 2.5px solid #5a3a2e;
		border-radius: 60% 60% 0 0;
	}

	.bf-body::before {
		left: 0.14rem;
		transform: rotate(-22deg);
	}

	.bf-body::after {
		right: 0.14rem;
		transform: rotate(22deg);
	}

	.bf-ribbon {
		position: relative;
		z-index: 5;
		margin-top: 0.5rem;
		padding: 0.28rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.35rem 0.7rem rgba(160, 100, 20, 0.22);
		animation: bf-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.bf-burst {
		left: 50%;
		top: 42%;
		z-index: 6;
	}

	.bf-leaves {
		position: relative;
		z-index: 5;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		margin-top: auto;
		padding-top: 1rem;
	}

	.bf-leaf {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 3.6rem;
		height: 3.35rem;
		padding: 0 0.7rem;
		border-radius: 0.35rem 1.7rem 0.35rem 1.7rem;
		border: 2.5px solid #4f9450;
		background: linear-gradient(140deg, #e9f7cf, #bfe48f);
		color: #2f6231;
		font: inherit;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			0 0.22rem 0 #3d7a3f,
			0 0.35rem 0.6rem rgba(40, 80, 30, 0.18);
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
		touch-action: manipulation;
	}

	.bf-leaf:nth-child(odd) {
		transform: rotate(-4deg);
	}

	.bf-leaf:nth-child(even) {
		transform: rotate(3deg);
	}

	.bf-leaf:hover:not(:disabled) {
		transform: translateY(-3px) rotate(-2deg);
	}

	.bf-leaf:disabled {
		cursor: default;
	}

	.bf-leaf.good {
		background: linear-gradient(#66b85f, #4f9f4a);
		border-color: #3d7a3f;
		color: #fffdf7;
		box-shadow: 0 0.22rem 0 #33672f;
		animation: bf-good-hop 680ms ease;
	}

	.bf-leaf.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b23c36;
		box-shadow: 0 0.22rem 0 #b23c36;
		animation: bf-wrong-shake 680ms ease;
	}

	/* ── B — Twin orchard baskets ──────────────────────────────────────────── */
	.tb-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.1rem 0.8rem 0.9rem;
		background: #cdeaa9;
	}

	.tb-tree {
		position: absolute;
		left: 3%;
		top: 2.6rem;
		z-index: 1;
		width: 7.4rem;
		height: 8.4rem;
	}

	.tb-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 3.4rem;
		margin-left: -0.575rem;
		border-radius: 0.35rem;
		background: linear-gradient(#9a6a3c, #7a4f2a);
	}

	.tb-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #a7d97a, #6bb257 70%, #559a47);
		box-shadow: inset 0 -0.3rem 0.4rem rgba(40, 80, 30, 0.18);
	}

	.tb-canopy.c1 {
		left: 50%;
		top: 0.2rem;
		width: 4.4rem;
		height: 4.2rem;
		margin-left: -2.2rem;
	}

	.tb-canopy.c2 {
		left: 0.15rem;
		top: 1.7rem;
		width: 3.5rem;
		height: 3.4rem;
	}

	.tb-canopy.c3 {
		right: 0.15rem;
		top: 1.7rem;
		width: 3.5rem;
		height: 3.4rem;
	}

	.tb-tree-apple {
		position: absolute;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7a, #e4574f 70%);
		box-shadow: 0 1px 0 rgba(120, 40, 30, 0.3);
	}

	.tb-tree-apple.a1 {
		left: 2.6rem;
		top: 1.2rem;
	}

	.tb-tree-apple.a2 {
		right: 2.3rem;
		top: 2.1rem;
	}

	.tb-tree-apple.a3 {
		left: 1.4rem;
		top: 3.3rem;
	}

	.tb-tree-apple.a4 {
		right: 1.5rem;
		top: 3.7rem;
	}

	.tb-table {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 0;
		z-index: 2;
		height: 8.8rem;
		border-radius: 0.9rem 0.9rem 0 0;
		border-top: 0.55rem solid #e0b27a;
		background: linear-gradient(#c98f55, #a46a37);
		box-shadow: inset 0 0.5rem 0.9rem rgba(255, 255, 255, 0.16);
	}

	.tb-baskets {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1.6rem;
		margin-top: 8.4rem;
	}

	.tb-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 9.8rem;
		animation: tb-idle 3.8s ease-in-out infinite;
	}

	.tb-basket:nth-child(2) {
		animation-delay: -1.4s;
	}

	.tb-basket.right.solved {
		animation: tb-basket-pop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.tb-basket-num {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 2.6rem;
		height: 2.3rem;
		padding: 0 0.6rem;
		margin-bottom: -0.35rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		border: 2.5px solid #fff7e6;
		color: #fffdf7;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.3rem 0.5rem rgba(120, 70, 20, 0.22);
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.tb-basket-num.good {
		background: linear-gradient(#66b85f, #4f9f4a);
		box-shadow:
			0 0.2rem 0 #33672f,
			0 0.3rem 0.5rem rgba(40, 90, 40, 0.22);
	}

	.tb-slot {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 2.6rem;
		height: 2.3rem;
		padding: 0 0.55rem;
		margin-bottom: -0.35rem;
		border-radius: 0.8rem;
		border: 2px dashed #e0a93e;
		background: #fff8e8;
		color: #b07a3a;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.tb-slot.hot {
		border-color: #f5a623;
		background: #ffe9bd;
		color: #8f5a1e;
		box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.28);
	}

	.tb-basket-body {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 6.6rem;
		padding: 0.8rem 0.55rem 0.6rem;
		border-radius: 0.5rem 0.5rem 1.5rem 1.5rem;
		border: 2.5px solid #b07a3a;
		background-color: #d9a35b;
		background-image:
			repeating-linear-gradient(0deg, rgba(120, 70, 20, 0.22) 0 2px, transparent 2px 10px),
			repeating-linear-gradient(90deg, rgba(255, 235, 200, 0.24) 0 6px, transparent 6px 14px),
			linear-gradient(#e3b06a, #c98f4f);
		box-shadow:
			inset 0 0.25rem 0.45rem rgba(255, 255, 255, 0.28),
			0 0.3rem 0 #9a6a33,
			0 0.5rem 0.8rem rgba(90, 55, 20, 0.2);
		transition:
			border-color 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
	}

	.tb-basket-body::before {
		content: '';
		position: absolute;
		left: -0.45rem;
		right: -0.45rem;
		top: -0.55rem;
		height: 0.7rem;
		border-radius: 999px;
		border: 2.5px solid #a46a37;
		background: linear-gradient(#e9bb78, #c98f4f);
	}

	.tb-basket-body.empty {
		background-image:
			repeating-linear-gradient(0deg, rgba(120, 70, 20, 0.14) 0 2px, transparent 2px 12px),
			linear-gradient(#d8b17c, #bd905b);
		opacity: 0.94;
	}

	.tb-basket.right.hot .tb-basket-body {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.35),
			inset 0 0.2rem 0.4rem rgba(120, 70, 20, 0.18);
	}

	.tb-basket.right.solved .tb-basket-body {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.25rem 0.45rem rgba(255, 255, 255, 0.28),
			0 0.3rem 0 #33672f,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3);
	}

	.tb-basket.right.solved .tb-basket-body::before {
		border-color: #4f9f4a;
		background: linear-gradient(#8fd07f, #5da85f);
	}

	.tb-slot-hint {
		display: block;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 0.6rem;
		border: 2px dashed rgba(143, 90, 30, 0.45);
	}

	.tb-basket-handle {
		position: absolute;
		left: 50%;
		top: 0.5rem;
		z-index: 1;
		width: 5rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border: 3px solid #9a6a33;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		opacity: 0.85;
	}

	.tb-basket-fruits {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		align-content: center;
		gap: 0.14rem;
		width: 100%;
		max-width: 8rem;
		min-height: 3.2rem;
	}

	.tb-fruit {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
	}

	.tb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tb-basket.right .tb-fruit {
		animation: tb-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		animation-delay: var(--d, 0ms);
	}

	.tb-ribbon-row {
		position: relative;
		z-index: 5;
		display: grid;
		place-items: center;
		min-height: 2.2rem;
		margin-top: 0.45rem;
	}

	.tb-ribbon {
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.35rem 0.7rem rgba(160, 100, 20, 0.22);
		animation: tb-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.tb-tray {
		position: relative;
		z-index: 5;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.1rem;
		padding: 0.42rem 0.6rem;
		border-radius: 1rem;
		border: 2px solid #c99b5c;
		background: linear-gradient(#f3d8a8, #e2bc82);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(255, 255, 255, 0.45),
			0 0.25rem 0 #a97a3e;
	}

	.tb-tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
		padding: 0;
		border-radius: 0.7rem 0.7rem 0.9rem 0.9rem;
		border: 2.5px solid #c98213;
		background: linear-gradient(#ffd66e, #f5a623);
		color: #6b3c08;
		font: inherit;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		cursor: grab;
		touch-action: none;
		user-select: none;
		box-shadow:
			0 0.22rem 0 #b37412,
			0 0.35rem 0.5rem rgba(120, 70, 20, 0.2);
		transition:
			transform 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.tb-tag-hole {
		position: absolute;
		top: 0.24rem;
		left: 50%;
		width: 0.42rem;
		height: 0.42rem;
		margin-left: -0.21rem;
		border-radius: 50%;
		border: 1.5px solid #b37412;
		background: #fff8e8;
	}

	.tb-tag-num {
		position: relative;
		z-index: 1;
	}

	.tb-tag:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.tb-tag:disabled {
		cursor: default;
	}

	.tb-tag.dim {
		opacity: 0.38;
		transform: scale(0.94);
	}

	.tb-tag.good,
	.tb-tag.used {
		background: linear-gradient(#66b85f, #4f9f4a);
		border-color: #33672f;
		color: #fffdf7;
		box-shadow: 0 0.22rem 0 #33672f;
		animation: tb-good-hop 680ms ease;
		opacity: 1;
	}

	.tb-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b23c36;
		box-shadow: 0 0.22rem 0 #b23c36;
		animation: tb-wrong-shake 680ms ease;
		opacity: 1;
	}

	.tb-ghost {
		position: fixed;
		z-index: 90;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
		border-radius: 0.7rem 0.7rem 0.9rem 0.9rem;
		border: 2.5px solid #c98213;
		background: linear-gradient(#ffd66e, #f5a623);
		color: #6b3c08;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		pointer-events: none;
		box-shadow: 0 0.5rem 1rem rgba(90, 55, 20, 0.35);
		transform: translate(-50%, -50%) rotate(-7deg);
	}

	.tb-ghost-num {
		display: block;
	}

	.tb-burst {
		left: 50%;
		top: 46%;
		z-index: 7;
	}

	/* ── C — Bunny's bead-wire double ─────────────────────────────────────── */
	.bw-stage {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.1rem 0.7rem 1rem;
		background: #cdeaa9;
	}

	.bw-flower.f1 {
		left: 6%;
		bottom: 1.8rem;
	}

	.bw-flower.f2 {
		right: 7%;
		bottom: 2.3rem;
	}

	.bw-card {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		max-width: 100%;
		margin-top: 2.1rem;
		padding: 0.65rem 1.1rem 0.75rem;
		border-radius: 1.1rem;
		border: 2.5px solid #f0c98a;
		background: #fffdf7;
		box-shadow:
			0 0.35rem 0 #d9a45c,
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.16);
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.bw-card-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.bw-card-num {
		display: grid;
		place-items: center;
		min-width: 2.5rem;
		height: 2.4rem;
		padding: 0 0.55rem;
		border-radius: 999px;
		border: 2.5px solid #fff7e6;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0 #c98213;
	}

	.bw-card-prompt {
		font-size: 0.9rem;
		font-weight: 800;
		color: #7a4a12;
	}

	.bw-card-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.2rem;
		max-width: 12.5rem;
	}

	.bw-card-fruit {
		display: block;
		width: 1.75rem;
		height: 1.75rem;
	}

	.bw-card-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bw-play {
		position: relative;
		z-index: 4;
		width: 100%;
		margin-top: 0.55rem;
		padding-top: 2.75rem;
	}

	.bw-bunny {
		position: absolute;
		right: 0.45rem;
		top: -0.25rem;
		z-index: 5;
		width: 3.3rem;
		height: 3.3rem;
	}

	.bw-bunny.hop {
		animation: bw-bunny-hop 680ms ease;
	}

	.bw-bunny-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.25));
	}

	.bw-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bw-wire {
		--bw-pad: 26px;
		--bw-rail-top: 44%;
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		width: 100%;
		height: 4.8rem;
		padding: 0 var(--bw-pad);
		cursor: pointer;
		touch-action: none;
	}

	.bw-track {
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
		height: 100%;
	}

	.bw-rail {
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: var(--bw-rail-top);
		height: 0.62rem;
		transform: translateY(-50%);
		border-radius: 999px;
		border: 2px solid #8f5a1e;
		background: linear-gradient(#e3b06a, #b07a3a);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 50, 20, 0.25);
	}

	.bw-ticks {
		position: absolute;
		inset: 0;
	}

	.bw-tick {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
	}

	.bw-tick-mark {
		position: absolute;
		left: -1px;
		top: var(--bw-rail-top);
		width: 2px;
		height: 0.76rem;
		transform: translateY(-50%);
		border-radius: 2px;
		background: #8f5a1e;
		opacity: 0.55;
	}

	.bw-tick.major .bw-tick-mark {
		left: -1.5px;
		top: var(--bw-rail-top);
		width: 3px;
		height: 1.05rem;
		background: #7a4a12;
		opacity: 0.85;
	}

	.bw-tick.end .bw-tick-mark {
		top: var(--bw-rail-top);
		height: 1.3rem;
		background: #5a3410;
		opacity: 1;
	}

	.bw-tick-label {
		position: absolute;
		left: 0;
		top: calc(var(--bw-rail-top) + 1.8rem);
		transform: translateX(-50%);
		color: #5a3a22;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		white-space: nowrap;
	}

	.bw-tick-label.end {
		color: #4a2c2a;
		font-size: 0.8rem;
		font-weight: 900;
	}

	.bw-tick.wrong .bw-tick-mark {
		background: #e4574f;
		opacity: 1;
	}

	.bw-tick.wrong .bw-tick-label {
		color: #c0392b;
	}

	.bw-tick.good .bw-tick-mark {
		background: #3d7a3f;
		opacity: 1;
	}

	.bw-tick.good .bw-tick-label {
		color: #2d6b32;
	}

	.bw-bead {
		position: absolute;
		top: var(--bw-rail-top);
		z-index: 6;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #c98213;
		background: radial-gradient(
			circle at 34% 28%,
			#ffe9a8 0 18%,
			#ffc94d 32%,
			#f5a623 70%,
			#d98a1f 100%
		);
		color: #6b3c08;
		font: inherit;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0.28rem 0 #b37412,
			0 0.45rem 0.7rem rgba(90, 55, 20, 0.3);
		transform: translate(-50%, -50%);
		transition:
			left 180ms cubic-bezier(0.34, 1.3, 0.5, 1),
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.bw-bead-handle {
		position: absolute;
		inset: 0.05rem;
		border-radius: 50%;
		border: 2px dashed rgba(143, 90, 30, 0.5);
		pointer-events: none;
	}

	.bw-bead-num {
		position: relative;
		z-index: 1;
		pointer-events: none;
		text-shadow: 0 1px 0 rgba(255, 250, 225, 0.7);
	}

	.bw-bead.dragging {
		cursor: grabbing;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.bw-bead:disabled {
		cursor: default;
	}

	.bw-bead.good {
		border-color: #33672f;
		background: radial-gradient(
			circle at 34% 28%,
			#d9f5cf 0 18%,
			#7ccf6e 36%,
			#4f9f4a 74%,
			#3d7a3f 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #33672f,
			0 0 0 0.32rem rgba(111, 191, 115, 0.35),
			0 0 1.1rem rgba(111, 191, 115, 0.75);
		animation: bw-glow-pulse 560ms ease-in-out infinite alternate;
	}

	.bw-bead.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 34% 28%,
			#ffd9d4 0 18%,
			#f28a7a 36%,
			#e4574f 72%,
			#b93a34 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #b93a34,
			0 0 0 0.28rem rgba(228, 87, 79, 0.28);
		animation: bw-wobble 680ms ease;
	}

	.bw-burst {
		top: var(--bw-rail-top);
		z-index: 7;
	}

	.bw-groups {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.6rem;
		width: 100%;
		margin-top: 0.35rem;
	}

	.bw-group {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.16rem;
		min-width: 0;
		max-width: 13rem;
		min-height: 2.6rem;
		padding: 0.35rem 0.5rem;
		border-radius: 0.9rem;
		border: 2px solid #f0c98a;
		background: rgba(255, 253, 247, 0.86);
		box-shadow: 0 0.2rem 0 #d9a45c;
	}

	.bw-fruit {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
		animation: bw-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		animation-delay: var(--d, 0ms);
	}

	.bw-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bw-ribbon {
		position: relative;
		z-index: 4;
		margin-top: 0.45rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.35rem 0.7rem rgba(160, 100, 20, 0.22);
		animation: bw-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes dn-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(1.1rem);
		}
	}

	@keyframes dn-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
		}
	}

	@keyframes bf-idle {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.3rem);
		}
	}

	@keyframes bf-flutter {
		0% {
			transform: rotate(0deg) translateY(0) scale(1);
		}
		25% {
			transform: rotate(-4deg) translateY(-0.28rem) scale(1.03);
		}
		50% {
			transform: rotate(3deg) translateY(-0.1rem) scale(0.98);
		}
		75% {
			transform: rotate(-2deg) translateY(-0.22rem) scale(1.02);
		}
		100% {
			transform: rotate(0deg) translateY(0) scale(1);
		}
	}

	@keyframes bf-unfold {
		0% {
			opacity: 0.4;
			transform: scaleX(0.25) rotate(4deg);
		}
		70% {
			opacity: 1;
			transform: scaleX(1.06) rotate(-1deg);
		}
		100% {
			opacity: 1;
			transform: scaleX(1) rotate(0deg);
		}
	}

	@keyframes bf-pop {
		0% {
			opacity: 0;
			transform: scale(0.3);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes bf-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.32rem) scale(1.08);
		}
		70% {
			transform: translateY(0.06rem) scale(0.97);
		}
	}

	@keyframes bf-wrong-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes tb-idle {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.2rem);
		}
	}

	@keyframes tb-basket-pop {
		0% {
			transform: scale(1) rotate(0deg);
		}
		45% {
			transform: scale(1.06) rotate(-1.5deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes tb-pop {
		0% {
			opacity: 0;
			transform: scale(0.3);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes tb-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.32rem) scale(1.08);
		}
		70% {
			transform: translateY(0.06rem) scale(0.97);
		}
	}

	@keyframes tb-wrong-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
	}

	@keyframes bw-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(calc(-50% - 0.34rem), -50%) rotate(-6deg);
		}
		45% {
			transform: translate(calc(-50% + 0.34rem), -50%) rotate(6deg);
		}
		70% {
			transform: translate(calc(-50% - 0.2rem), -50%) rotate(-4deg);
		}
	}

	@keyframes bw-glow-pulse {
		from {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.28rem rgba(111, 191, 115, 0.3),
				0 0 0.8rem rgba(111, 191, 115, 0.55);
		}
		to {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.45rem rgba(111, 191, 115, 0.42),
				0 0 1.5rem rgba(111, 191, 115, 0.9);
		}
	}

	@keyframes bw-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.4rem) scale(1.08);
		}
		70% {
			transform: translateY(0.05rem) scale(0.97);
		}
	}

	@keyframes bw-pop {
		0% {
			opacity: 0;
			transform: scale(0.3);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	/* ── Floating prototype switcher (dev only) ────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.1rem;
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
		min-width: 13.5rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 1rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 11.5rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}
		.bf-helper,
		.tb-helper,
		.bw-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.bf-stage {
			min-height: 27rem;
			padding: 0.9rem 0.35rem 0.8rem;
		}
		.bf-sun,
		.tb-sun,
		.bw-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.bf-cloud.c1,
		.tb-cloud.c1,
		.bw-cloud.c1 {
			left: 20%;
			top: 0.7rem;
			width: 2.2rem;
			height: 0.8rem;
		}
		.bf-cloud.c2,
		.tb-cloud.c2,
		.bw-cloud.c2 {
			right: 24%;
			top: 1.3rem;
			width: 1.8rem;
			height: 0.62rem;
		}
		.bf-butterfly {
			margin-top: 1.8rem;
			grid-template-columns: minmax(0, 10.5rem) 0.7rem minmax(0, 10.5rem);
		}
		.bf-wing {
			min-height: 9.2rem;
			padding: 0.55rem 0.3rem 0.6rem;
			gap: 0.3rem;
		}
		.bf-badge {
			min-width: 1.9rem;
			height: 1.9rem;
			font-size: 1.1rem;
		}
		.bf-fruits {
			gap: 0.1rem;
			max-width: 5.6rem;
		}
		.bf-fruit {
			width: 1.15rem;
			height: 1.15rem;
		}
		.bf-body {
			min-height: 6rem;
			margin: 1rem 0;
		}
		.bf-ribbon {
			margin-top: 0.4rem;
			padding: 0.24rem 0.8rem;
			font-size: 0.95rem;
		}
		.bf-leaves {
			gap: 0.35rem;
			padding-top: 0.55rem;
		}
		.bf-leaf {
			min-width: 3.2rem;
			height: 3.2rem;
			padding: 0 0.45rem;
			font-size: 1.15rem;
		}
		.bf-flower.f3 {
			left: 17%;
		}
		.bf-flower.f4 {
			right: 18%;
		}

		/* B mobile */
		.tb-stage {
			min-height: 27rem;
			padding: 0.8rem 0.35rem 0.75rem;
		}
		.tb-tree {
			left: 0.1rem;
			top: 2.4rem;
			transform: scale(0.76);
			transform-origin: 0 100%;
		}
		.tb-table {
			left: 2%;
			right: 2%;
			height: 8.8rem;
		}
		.tb-baskets {
			gap: 0.75rem;
			margin-top: 7.8rem;
		}
		.tb-basket {
			width: 8.2rem;
		}
		.tb-basket-body {
			min-height: 6rem;
			padding: 0.7rem 0.35rem 0.5rem;
		}
		.tb-basket-fruits {
			max-width: 6.8rem;
			gap: 0.1rem;
		}
		.tb-fruit {
			width: 1.25rem;
			height: 1.25rem;
		}
		.tb-basket-num,
		.tb-slot {
			min-width: 2.3rem;
			height: 2.1rem;
			font-size: 1.15rem;
		}
		.tb-basket-handle {
			width: 4.2rem;
			top: 0.35rem;
		}
		.tb-ribbon-row {
			min-height: 2.1rem;
			margin-top: 0.35rem;
		}
		.tb-ribbon {
			padding: 0.22rem 0.8rem;
			font-size: 0.95rem;
		}
		.tb-tray {
			gap: 0.35rem;
			padding: 0.35rem 0.45rem;
		}
		.tb-tag {
			width: 3rem;
			height: 3rem;
			font-size: 1.2rem;
		}

		/* C mobile */
		.bw-stage {
			min-height: 27rem;
			padding: 0.9rem 0.35rem 0.85rem;
		}
		.bw-card {
			margin-top: 1.1rem;
			padding: 0.5rem 0.8rem 0.6rem;
			gap: 0.35rem;
		}
		.bw-card-num {
			min-width: 2.1rem;
			height: 2.05rem;
			font-size: 1.15rem;
		}
		.bw-card-prompt {
			font-size: 0.8rem;
		}
		.bw-card-fruits {
			max-width: 9.5rem;
			gap: 0.12rem;
		}
		.bw-card-fruit {
			width: 1.4rem;
			height: 1.4rem;
		}
		.bw-play {
			margin-top: 0.4rem;
			padding-top: 2.3rem;
		}
		.bw-bunny {
			right: 0.15rem;
			top: -0.15rem;
			width: 2.8rem;
			height: 2.8rem;
		}
		.bw-wire {
			--bw-pad: 24px;
			height: 5rem;
		}
		.bw-bead {
			width: 3.2rem;
			height: 3.2rem;
			font-size: 0.95rem;
		}
		.bw-bead-handle {
			inset: -0.05rem;
		}
		.bw-tick-label {
			top: calc(var(--bw-rail-top) + 1.7rem);
			font-size: 0.62rem;
		}
		.bw-tick-label.end {
			font-size: 0.7rem;
		}
		.bw-groups {
			gap: 0.45rem;
			margin-top: 0.3rem;
		}
		.bw-group {
			max-width: 8.4rem;
			gap: 0.1rem;
			padding: 0.3rem 0.35rem;
		}
		.bw-fruit {
			width: 1.2rem;
			height: 1.2rem;
		}
		.bw-ribbon {
			margin-top: 0.4rem;
			padding: 0.22rem 0.8rem;
			font-size: 0.95rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.bf-stage,
		.tb-stage,
		.bw-stage,
		.bf-pip,
		.tb-pip,
		.bw-pip,
		.bf-wing,
		.bf-wing.right.open,
		.bf-leaf,
		.bf-ribbon,
		.tb-basket,
		.tb-basket-body,
		.tb-basket-num,
		.tb-slot,
		.tb-tag,
		.tb-ribbon,
		.bw-card,
		.bw-bead,
		.bw-bead-handle,
		.bw-tick,
		.bw-tick-mark,
		.bw-fruit,
		.bw-ribbon {
			transition: none;
		}
		.bf-cloud,
		.tb-cloud,
		.bw-cloud,
		.bf-butterfly,
		.bf-butterfly.flutter,
		.bf-wing.right.open,
		.bf-wing.right.open .bf-fruit,
		.bf-ribbon,
		.bf-leaf.good,
		.bf-leaf.wrong,
		.tb-basket,
		.tb-basket.right.solved,
		.tb-basket.right .tb-fruit,
		.tb-ribbon,
		.tb-tag.good,
		.tb-tag.wrong,
		.bw-bead.good,
		.bw-bead.wrong,
		.bw-bunny.hop,
		.bw-fruit,
		.bw-ribbon,
		.bf-spark,
		.tb-spark,
		.bw-spark {
			animation: none;
		}
		.bf-burst,
		.tb-burst,
		.bw-burst {
			display: none;
		}
		.tb-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
