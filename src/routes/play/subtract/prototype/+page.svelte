<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Take some away redesign, round 2 (Orchard take-away iterations).
	 * Three interaction + sticker/UI iterations of the chosen Orchard take-away mechanic
	 * over the same four demo boards, using shared realistic fruit.* stickers:
	 *   A Golden orchard basket — richer orchard (apple trees, fence, flowers), wicker basket with flip lid + ribbon, wooden tags.
	 *   B Ten-frame harvest     — ten-frame tray whose taken fruit leave empty spots, take-away crate with plaque, wooden blocks.
	 *   C Bunny's take-away     — Bunny (shared realistic face.happy sticker) orders N fruit; after the basket is full tap each fruit left to count it, then tap a number card.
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
		type PrototypeMechanicKey
	} from '#lib/subtract-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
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
	const backHref = $derived(localizeHref('/play/subtract', { locale }));

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const goTimers = makeTimers();
	const tfTimers = makeTimers();
	const bnTimers = makeTimers();

	function tokensOf(count: number): string[] {
		return Array.from({ length: count }, (_, i) => `F${i}`);
	}
	function tokenIndex(token: string): number {
		return Number(token.slice(1));
	}

	// ── A — Golden orchard basket ───────────────────────────────────────────
	let goBoard = $state(0);
	let goPips = $state<boolean[]>([false, false, false]);
	let goDone = $state(false);
	let goTaken = $state<string[]>([]);
	let goFeedback = $state<'correct' | 'wrong' | null>(null);
	let goWrong = $state<number | null>(null);
	let goRight = $state<number | null>(null);
	let goMisses = $state(0);
	let goBounce = $state(false);
	let goDragToken = $state<string | null>(null);
	let goDragActive = $state(false);
	let goHover = $state(false);
	let goGhost = $state<{ x: number; y: number } | null>(null);
	let goPointerId = -1;
	let goStartX = 0;
	let goStartY = 0;
	let goMoved = false;
	let goSuppressClick = false;

	const goCurrent = $derived(DEMO_BOARDS[goBoard] ?? DEMO_BOARDS[0]);
	const goTakenCount = $derived(goTaken.length);
	const goReady = $derived(goTakenCount >= goCurrent.taken);
	const goBusy = $derived(goFeedback !== null);
	const goAvailable = $derived(
		tokensOf(goCurrent.start).filter((token) => !goTaken.includes(token))
	);
	const goHelper = $derived(
		goReady
			? 'All taken! Tap the wooden tag for how many are left.'
			: goTakenCount === 0
				? `Drag a fruit into the wicker basket — or just tap it — to take away ${goCurrent.taken}.`
				: `${goTakenCount} taken — take away ${goCurrent.taken - goTakenCount} more.`
	);

	function resetGoDrag(): void {
		goPointerId = -1;
		goMoved = false;
		goDragActive = false;
		goDragToken = null;
		goHover = false;
		goGhost = null;
	}
	function goStart(): void {
		goTimers.clear();
		goBoard = 0;
		goPips = [false, false, false];
		goDone = false;
		goTaken = [];
		goFeedback = null;
		goWrong = null;
		goRight = null;
		goMisses = 0;
		goBounce = false;
		resetGoDrag();
	}
	function goTake(token: string): void {
		if (goDone || goFeedback !== null || goReady || goTaken.includes(token)) return;
		goTaken = [...goTaken, token];
		goBounce = true;
		goTimers.later(330, () => {
			goBounce = false;
		});
	}
	function goDown(event: PointerEvent, token: string): void {
		if (goDone || goFeedback !== null || goReady || goTaken.includes(token)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		goPointerId = event.pointerId;
		goStartX = event.clientX;
		goStartY = event.clientY;
		goDragToken = token;
		goMoved = false;
		goDragActive = false;
		goHover = false;
		goGhost = null;
	}
	function goMove(event: PointerEvent): void {
		if (goPointerId === -1 || event.pointerId !== goPointerId || !goDragToken) return;
		if (!goMoved) {
			if (Math.hypot(event.clientX - goStartX, event.clientY - goStartY) < 8) return;
			goMoved = true;
			goDragActive = true;
		}
		goGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		goHover = !!under?.closest?.('.go-basket');
	}
	function goUp(event: PointerEvent): void {
		if (goPointerId === -1 || event.pointerId !== goPointerId) return;
		const token = goDragToken;
		const wasMoved = goMoved;
		const over = goHover;
		resetGoDrag();
		if (wasMoved) {
			goSuppressClick = true;
			setTimeout(() => {
				goSuppressClick = false;
			}, 0);
			if (over && token && !goDone && goFeedback === null && !goReady) goTake(token);
		}
	}
	function goCancel(event: PointerEvent): void {
		if (goPointerId === -1 || event.pointerId !== goPointerId) return;
		resetGoDrag();
	}
	function goFruitClick(token: string): void {
		if (goSuppressClick) return;
		goTake(token);
	}
	function goAnswer(value: number): void {
		if (goDone || goFeedback !== null || !goReady) return;
		if (value === goCurrent.remain) {
			goWrong = null;
			goRight = value;
			goFeedback = 'correct';
			goTimers.later(ADVANCE_MS, () => {
				goPips = goPips.map((done, index) => (index === goBoard ? true : done));
				goFeedback = null;
				goRight = null;
				if (goBoard + 1 >= DEMO_BOARDS.length) {
					goDone = true;
				} else {
					goBoard += 1;
					goTaken = [];
					goBounce = false;
				}
			});
		} else {
			goRight = null;
			goWrong = value;
			goFeedback = 'wrong';
			goMisses += 1;
			goTimers.later(WRONG_MS, () => {
				goFeedback = null;
				goWrong = null;
			});
		}
	}

	// ── B — Ten-frame harvest ───────────────────────────────────────────────
	let tfBoard = $state(0);
	let tfPips = $state<boolean[]>([false, false, false]);
	let tfDone = $state(false);
	let tfTaken = $state<string[]>([]);
	let tfFeedback = $state<'correct' | 'wrong' | null>(null);
	let tfWrong = $state<number | null>(null);
	let tfRight = $state<number | null>(null);
	let tfMisses = $state(0);
	let tfBounce = $state(false);
	let tfDragToken = $state<string | null>(null);
	let tfDragActive = $state(false);
	let tfHover = $state(false);
	let tfGhost = $state<{ x: number; y: number } | null>(null);
	let tfPointerId = -1;
	let tfStartX = 0;
	let tfStartY = 0;
	let tfMoved = false;
	let tfSuppressClick = false;

	const tfCurrent = $derived(DEMO_BOARDS[tfBoard] ?? DEMO_BOARDS[0]);
	const tfTakenCount = $derived(tfTaken.length);
	const tfReady = $derived(tfTakenCount >= tfCurrent.taken);
	const tfBusy = $derived(tfFeedback !== null);
	const tfHelper = $derived(
		tfReady
			? 'All taken! Tap the wooden block for how many are left.'
			: tfTakenCount === 0
				? `Drag a fruit from the ten-frame tray into the crate — or just tap it — to take away ${tfCurrent.taken}.`
				: `${tfTakenCount} taken — take away ${tfCurrent.taken - tfTakenCount} more.`
	);
	const tfCells = $derived(
		Array.from({ length: 10 }, (_, i) => {
			const token = `F${i}`;
			const inStart = i < tfCurrent.start;
			const gone = inStart && tfTaken.includes(token);
			return {
				index: i,
				cell: i + 1,
				token,
				inStart,
				gone,
				inFrame: inStart && !gone
			};
		})
	);

	function resetTfDrag(): void {
		tfPointerId = -1;
		tfMoved = false;
		tfDragActive = false;
		tfDragToken = null;
		tfHover = false;
		tfGhost = null;
	}
	function tfStart(): void {
		tfTimers.clear();
		tfBoard = 0;
		tfPips = [false, false, false];
		tfDone = false;
		tfTaken = [];
		tfFeedback = null;
		tfWrong = null;
		tfRight = null;
		tfMisses = 0;
		tfBounce = false;
		resetTfDrag();
	}
	function tfTake(token: string): void {
		if (tfDone || tfFeedback !== null || tfReady || tfTaken.includes(token)) return;
		tfTaken = [...tfTaken, token];
		tfBounce = true;
		tfTimers.later(330, () => {
			tfBounce = false;
		});
	}
	function tfDown(event: PointerEvent, token: string): void {
		if (tfDone || tfFeedback !== null || tfReady || tfTaken.includes(token)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		tfPointerId = event.pointerId;
		tfStartX = event.clientX;
		tfStartY = event.clientY;
		tfDragToken = token;
		tfMoved = false;
		tfDragActive = false;
		tfHover = false;
		tfGhost = null;
	}
	function tfMove(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId || !tfDragToken) return;
		if (!tfMoved) {
			if (Math.hypot(event.clientX - tfStartX, event.clientY - tfStartY) < 8) return;
			tfMoved = true;
			tfDragActive = true;
		}
		tfGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		tfHover = !!under?.closest?.('.tf-crate');
	}
	function tfUp(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId) return;
		const token = tfDragToken;
		const wasMoved = tfMoved;
		const over = tfHover;
		resetTfDrag();
		if (wasMoved) {
			tfSuppressClick = true;
			setTimeout(() => {
				tfSuppressClick = false;
			}, 0);
			if (over && token && !tfDone && tfFeedback === null && !tfReady) tfTake(token);
		}
	}
	function tfCancel(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId) return;
		resetTfDrag();
	}
	function tfFruitClick(token: string): void {
		if (tfSuppressClick) return;
		tfTake(token);
	}
	function tfAnswer(value: number): void {
		if (tfDone || tfFeedback !== null || !tfReady) return;
		if (value === tfCurrent.remain) {
			tfWrong = null;
			tfRight = value;
			tfFeedback = 'correct';
			tfTimers.later(ADVANCE_MS, () => {
				tfPips = tfPips.map((done, index) => (index === tfBoard ? true : done));
				tfFeedback = null;
				tfRight = null;
				if (tfBoard + 1 >= DEMO_BOARDS.length) {
					tfDone = true;
				} else {
					tfBoard += 1;
					tfTaken = [];
					tfBounce = false;
				}
			});
		} else {
			tfRight = null;
			tfWrong = value;
			tfFeedback = 'wrong';
			tfMisses += 1;
			tfTimers.later(WRONG_MS, () => {
				tfFeedback = null;
				tfWrong = null;
			});
		}
	}

	// ── C — Bunny's take-away ───────────────────────────────────────────────
	let bnBoard = $state(0);
	let bnPips = $state<boolean[]>([false, false, false]);
	let bnDone = $state(false);
	let bnTaken = $state<string[]>([]);
	let bnCounted = $state<string[]>([]);
	let bnFeedback = $state<'correct' | 'wrong' | null>(null);
	let bnWrong = $state<number | null>(null);
	let bnRight = $state<number | null>(null);
	let bnMisses = $state(0);
	let bnBounce = $state(false);
	let bnCheer = $state(false);
	let bnDragToken = $state<string | null>(null);
	let bnDragActive = $state(false);
	let bnHover = $state(false);
	let bnGhost = $state<{ x: number; y: number } | null>(null);
	let bnPointerId = -1;
	let bnStartX = 0;
	let bnStartY = 0;
	let bnMoved = false;
	let bnSuppressClick = false;

	const bnCurrent = $derived(DEMO_BOARDS[bnBoard] ?? DEMO_BOARDS[0]);
	const bnTakenCount = $derived(bnTaken.length);
	const bnReady = $derived(bnTakenCount >= bnCurrent.taken);
	const bnBusy = $derived(bnFeedback !== null);
	const bnAvailable = $derived(
		tokensOf(bnCurrent.start).filter((token) => !bnTaken.includes(token))
	);
	const bnCountedCount = $derived(bnCounted.length);
	const bnAllCounted = $derived(bnReady && bnCountedCount >= bnCurrent.remain);
	const bnHelper = $derived.by(() => {
		if (!bnReady) {
			if (bnTakenCount === 0)
				return `Take away ${bnCurrent.taken} for Bunny — drag fruit into the basket, or just tap it.`;
			return `${bnTakenCount} taken — take away ${bnCurrent.taken - bnTakenCount} more for Bunny.`;
		}
		if (bnCountedCount >= bnCurrent.remain)
			return 'All counted! Tap the number card for how many are left.';
		if (bnCountedCount === 0)
			return "Bunny's basket is full! Tap each fruit left in the tray to count them.";
		return `${bnCountedCount} counted — tap ${bnCurrent.remain - bnCountedCount} more, or tap the number card.`;
	});

	function resetBnDrag(): void {
		bnPointerId = -1;
		bnMoved = false;
		bnDragActive = false;
		bnDragToken = null;
		bnHover = false;
		bnGhost = null;
	}
	function bnStart(): void {
		bnTimers.clear();
		bnBoard = 0;
		bnPips = [false, false, false];
		bnDone = false;
		bnTaken = [];
		bnCounted = [];
		bnFeedback = null;
		bnWrong = null;
		bnRight = null;
		bnMisses = 0;
		bnBounce = false;
		bnCheer = false;
		resetBnDrag();
	}
	function bnTake(token: string): void {
		if (bnDone || bnFeedback !== null || bnReady || bnTaken.includes(token)) return;
		const next = [...bnTaken, token];
		bnTaken = next;
		bnBounce = true;
		bnTimers.later(330, () => {
			bnBounce = false;
		});
		if (next.length >= bnCurrent.taken) {
			bnCheer = true;
			bnTimers.later(650, () => {
				bnCheer = false;
			});
		}
	}
	function bnCount(token: string): void {
		if (
			bnDone ||
			bnFeedback !== null ||
			!bnReady ||
			bnCounted.includes(token) ||
			!bnAvailable.includes(token)
		) {
			return;
		}
		bnCounted = [...bnCounted, token];
	}
	function bnDown(event: PointerEvent, token: string): void {
		if (bnDone || bnFeedback !== null || bnReady || bnTaken.includes(token)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bnPointerId = event.pointerId;
		bnStartX = event.clientX;
		bnStartY = event.clientY;
		bnDragToken = token;
		bnMoved = false;
		bnDragActive = false;
		bnHover = false;
		bnGhost = null;
	}
	function bnMove(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId || !bnDragToken) return;
		if (!bnMoved) {
			if (Math.hypot(event.clientX - bnStartX, event.clientY - bnStartY) < 8) return;
			bnMoved = true;
			bnDragActive = true;
		}
		bnGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		bnHover = !!under?.closest?.('.bn-basket');
	}
	function bnUp(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId) return;
		const token = bnDragToken;
		const wasMoved = bnMoved;
		const over = bnHover;
		resetBnDrag();
		if (wasMoved) {
			bnSuppressClick = true;
			setTimeout(() => {
				bnSuppressClick = false;
			}, 0);
			if (over && token && !bnDone && bnFeedback === null && !bnReady && !bnTaken.includes(token)) {
				bnTake(token);
			}
		}
	}
	function bnCancel(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId) return;
		resetBnDrag();
	}
	function bnFruitClick(token: string): void {
		if (bnSuppressClick) return;
		if (!bnReady) bnTake(token);
		else bnCount(token);
	}
	function bnAnswer(value: number): void {
		if (bnDone || bnFeedback !== null || !bnReady) return;
		if (value === bnCurrent.remain) {
			bnWrong = null;
			bnRight = value;
			bnFeedback = 'correct';
			bnTimers.later(ADVANCE_MS, () => {
				bnPips = bnPips.map((done, index) => (index === bnBoard ? true : done));
				bnFeedback = null;
				bnRight = null;
				if (bnBoard + 1 >= DEMO_BOARDS.length) {
					bnDone = true;
				} else {
					bnBoard += 1;
					bnTaken = [];
					bnCounted = [];
					bnBounce = false;
					bnCheer = false;
				}
			});
		} else {
			bnRight = null;
			bnWrong = value;
			bnFeedback = 'wrong';
			bnMisses += 1;
			bnTimers.later(WRONG_MS, () => {
				bnFeedback = null;
				bnWrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			goTimers.clear();
			tfTimers.clear();
			bnTimers.clear();
			iteration = key;
			if (key === 'A') goStart();
			else if (key === 'B') tfStart();
			else bnStart();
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
	function resetActive(): void {
		if (iteration === 'A') goStart();
		else if (iteration === 'B') tfStart();
		else bnStart();
	}
	function onWindowPointerMove(event: PointerEvent): void {
		goMove(event);
		tfMove(event);
		bnMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		goUp(event);
		tfUp(event);
		bnUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		goCancel(event);
		tfCancel(event);
		bnCancel(event);
	}
	onDestroy(() => {
		goTimers.clear();
		tfTimers.clear();
		bnTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: goDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${goBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: goDone ? '—' : `${goCurrent.start} − ${goCurrent.taken}`,
				progressLabel: 'Taken',
				progress: goDone ? '—' : `${goTakenCount} / ${goCurrent.taken}`,
				choice: goRight !== null ? String(goRight) : goWrong !== null ? String(goWrong) : '—',
				result: goDone ? 'done' : (goFeedback ?? 'idle'),
				misses: goMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: tfDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${tfBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: tfDone ? '—' : `${tfCurrent.start} − ${tfCurrent.taken}`,
				progressLabel: 'Taken',
				progress: tfDone ? '—' : `${tfTakenCount} / ${tfCurrent.taken}`,
				choice: tfRight !== null ? String(tfRight) : tfWrong !== null ? String(tfWrong) : '—',
				result: tfDone ? 'done' : (tfFeedback ?? 'idle'),
				misses: tfMisses
			};
		}
		return {
			board: bnDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${bnBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: bnDone ? '—' : `${bnCurrent.start} − ${bnCurrent.taken}`,
			progressLabel: 'Taken',
			progress: bnDone ? '—' : `${bnTakenCount} / ${bnCurrent.taken}`,
			choice: bnRight !== null ? String(bnRight) : bnWrong !== null ? String(bnWrong) : '—',
			result: bnDone ? 'done' : (bnFeedback ?? 'idle'),
			misses: bnMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Take some away redesign round 2 (Orchard take-away iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">
			Prototype · round 2 (Orchard take-away iterations) · not shipped
		</span>
		<h1>Take some away — Orchard take-away iterations</h1>
		<p>
			Learning goal: <strong>{m.subtract_desc()}</strong> The chosen mechanic is
			<strong>A — Orchard take-away</strong>: take fruit into a take-away container, then say how
			many are left. Existing game: kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>subtract_prompt</code>
			({m.subtract_prompt()}) and hint <code>subtract_hint</code> ({m.subtract_hint()}). Same four
			demo boards mirror the level ladder — Board 1 Level 1 / apple / 4 − 1 = 3 (options 1, 3, 4),
			Board 2 Level 4 / banana / 6 − 2 = 4 (options 4, 6, 2), Board 3 Level 7 / lemon / 8 − 3 = 5
			(options 6, 4, 5), Board 4 Level 10 / watermelon / 9 − 3 = 6 (options 7, 5, 6) — using the 10
			approved shared realistic <code>fruit.*</code>
			stickers (no new stickers or art keys in this iteration round; all 10 shared fruits in the tray),
			and C also reuses the shared realistic bunny <code>face.happy</code> sticker.
			<strong>A Golden orchard basket</strong>
			— the round-1 orchard enriched into a golden storybook picnic (sun glow, two drifting clouds, layered
			hills, two apple trees, picket fence, grass tufts, flowers, swaying leaves and a warm red gingham
			blanket) with a wicker take-away basket whose woven lid flips open while taking fruit, closes with
			a honey ✓ ribbon when the basket is full, realistic fruit minis pile up, and wooden price tags answer.
			<strong>B Ten-frame harvest</strong> — a sunny packing bench with a wooden ten-frame tray (5 ×
			2 cells): take fruit out into a slatted take-away crate and every taken fruit leaves its
			dashed empty spot behind in the tray, so the fives layout shows start − gone = left; the crate
			plaque shows “Take away N” with honey dots and wooden number blocks answer.
			<strong>C Bunny's take-away</strong>
			— a meadow picnic with Bunny (shared realistic smiling bunny sticker) waiting beside a blue gingham
			blanket: take N fruit for Bunny into the basket, Bunny hops, then tap each fruit left in the tray
			to count it (honey ring + numbered count badges + helper tally) before tapping a pastel number card.
			Wrong choices always show coral +
			<code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state, misses counted); right
			choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip after the short hold;
			done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Orchard take-away iterations">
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
				{#if goDone}
					<div class="proto-done">
						<Confetti />
						<div class="go-win-art" aria-hidden="true">
							<span class="go-win-cue"><FruitArt fruit="apple" /></span>
							<span class="go-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="go-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={goStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {goBoard + 1} of {TOTAL_DEMO_BOARDS} · {goCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="go-helper" class:good={goReady && goFeedback === null}>{goHelper}</p>
					<div class="go-pips" aria-hidden="true">
						{#each goPips as done, index (index)}
							<span class="go-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="go-stage" data-feedback={goFeedback ?? ''} data-board={goBoard + 1}>
						<span class="go-sky" aria-hidden="true"></span>
						<span class="go-sun" aria-hidden="true"></span>
						<span class="go-cloud c1" aria-hidden="true"></span>
						<span class="go-cloud c2" aria-hidden="true"></span>
						<span class="go-hill back" aria-hidden="true"></span>
						<span class="go-hill front" aria-hidden="true"></span>
						<span class="go-grass" aria-hidden="true"></span>
						<span class="go-tree left" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-tree right" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-fence" aria-hidden="true"></span>
						<span class="go-tuft t1" aria-hidden="true"></span>
						<span class="go-tuft t2" aria-hidden="true"></span>
						<span class="go-tuft t3" aria-hidden="true"></span>
						<span class="go-tuft t4" aria-hidden="true"></span>
						<i class="go-flower f1" aria-hidden="true"></i>
						<i class="go-flower f2" aria-hidden="true"></i>
						<i class="go-flower f3" aria-hidden="true"></i>
						<i class="go-flower f4" aria-hidden="true"></i>
						<i class="go-flower f5" aria-hidden="true"></i>
						<span class="go-leaf l1" aria-hidden="true"></span>
						<span class="go-leaf l2" aria-hidden="true"></span>
						<span class="go-blanket" aria-hidden="true"></span>
						<div class="go-order">
							<span class="go-order-label">Take away</span>
							<strong class="go-order-num">{goCurrent.taken}</strong>
							<span class="go-order-dots" aria-hidden="true">
								{#each Array.from({ length: goCurrent.taken }, (_, i) => i) as i (i)}
									<i class="go-order-dot" class:full={i < goTakenCount}></i>
								{/each}
							</span>
						</div>
						<div class="go-play">
							<div class="go-tray">
								<div class="go-fruits">
									{#each goAvailable as token (token)}
										{@const idx = tokenIndex(token)}
										<button
											class="go-fruit"
											class:dim={goDragActive && goDragToken === token}
											data-token={token}
											type="button"
											disabled={goReady || goBusy}
											aria-label="Take this fruit away"
											onpointerdown={(event) => goDown(event, token)}
											onclick={() => goFruitClick(token)}
										>
											<FruitArt fruit={goCurrent.fruit} i={idx} />
										</button>
									{/each}
								</div>
							</div>
							<div
								class="go-basket"
								class:hot={goDragActive && goHover}
								class:bounce={goBounce}
								class:full={goReady}
								class:good={goFeedback === 'correct' && goRight !== null}
							>
								<span class="go-basket-handle" aria-hidden="true"></span>
								<span class="go-basket-body" aria-hidden="true"></span>
								<span class="go-basket-fruits" aria-hidden="true">
									{#each goTaken as token, index (token)}
										<span class="go-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={goCurrent.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="go-basket-rim" aria-hidden="true"></span>
								<span class="go-lid" class:open={!goReady} aria-hidden="true"></span>
								{#if goReady}
									<span class="go-ribbon" aria-hidden="true">✓</span>
								{/if}
								<span class="go-basket-count">{goTakenCount} / {goCurrent.taken}</span>
								{#if goFeedback === 'correct' && goRight !== null}
									<span class="go-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="go-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="go-tags" role="group" aria-label="How many are left?">
							{#each goCurrent.options as option (option)}
								<button
									class="go-tag"
									class:good={goFeedback === 'correct' && goRight === option}
									class:wrong={goFeedback === 'wrong' && goWrong === option}
									data-value={option}
									type="button"
									disabled={!goReady || goFeedback !== null}
									aria-label={String(option)}
									onclick={() => goAnswer(option)}
								>
									<span class="go-tag-hole" aria-hidden="true"></span>
									<span class="go-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback go-feedback"
						class:good={goFeedback === 'correct'}
						class:retry={goFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if goFeedback === 'correct'}{m.correctTap()}{:else if goFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if tfDone}
					<div class="proto-done">
						<Confetti />
						<div class="tf-win-art" aria-hidden="true">
							<span class="tf-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tf-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="tf-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={tfStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {tfBoard + 1} of {TOTAL_DEMO_BOARDS} · {tfCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="tf-helper" class:good={tfReady && tfFeedback === null}>{tfHelper}</p>
					<div class="tf-pips" aria-hidden="true">
						{#each tfPips as done, index (index)}
							<span class="tf-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tf-stage" data-feedback={tfFeedback ?? ''} data-board={tfBoard + 1}>
						<span class="tf-sky" aria-hidden="true"></span>
						<span class="tf-sun" aria-hidden="true"></span>
						<span class="tf-cloud c1" aria-hidden="true"></span>
						<span class="tf-cloud c2" aria-hidden="true"></span>
						<span class="tf-hill back" aria-hidden="true"></span>
						<span class="tf-hill front" aria-hidden="true"></span>
						<span class="tf-grass" aria-hidden="true"></span>
						<span class="tf-table" aria-hidden="true"></span>
						<div class="tf-play">
							<div class="tf-frame">
								<div class="tf-cells">
									{#each tfCells as cell (cell.cell)}
										<span
											class="tf-cell"
											class:fruit-cell={cell.inFrame}
											class:gone={cell.gone}
											class:unused={!cell.inStart}
											data-cell={cell.cell}
										>
											{#if cell.inFrame}
												<button
													class="tf-fruit"
													class:dim={tfDragActive && tfDragToken === cell.token}
													data-token={cell.token}
													type="button"
													disabled={tfReady || tfBusy}
													aria-label="Take this fruit away"
													onpointerdown={(event) => tfDown(event, cell.token)}
													onclick={() => tfFruitClick(cell.token)}
												>
													<FruitArt fruit={tfCurrent.fruit} i={cell.index} />
												</button>
											{:else if cell.gone}
												<span class="tf-gone-mark" aria-hidden="true"></span>
											{/if}
										</span>
									{/each}
								</div>
							</div>
							<div
								class="tf-crate"
								class:hot={tfDragActive && tfHover}
								class:bounce={tfBounce}
								class:full={tfReady}
								class:good={tfFeedback === 'correct' && tfRight !== null}
							>
								<span class="tf-crate-body" aria-hidden="true"></span>
								<span class="tf-crate-fruits" aria-hidden="true">
									{#each tfTaken as token, index (token)}
										<span class="tf-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={tfCurrent.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="tf-crate-plaque">
									<span class="tf-crate-label">Take away</span>
									<strong class="tf-crate-target">{tfCurrent.taken}</strong>
									<span class="tf-crate-dots" aria-hidden="true">
										{#each Array.from({ length: tfCurrent.taken }, (_, i) => i) as i (i)}
											<i class="tf-dot" class:full={i < tfTakenCount}></i>
										{/each}
									</span>
								</span>
								<span class="tf-crate-count">{tfTakenCount} / {tfCurrent.taken}</span>
								{#if tfFeedback === 'correct' && tfRight !== null}
									<span class="tf-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="tf-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="tf-blocks" role="group" aria-label="How many are left?">
							{#each tfCurrent.options as option (option)}
								<button
									class="tf-block"
									class:good={tfFeedback === 'correct' && tfRight === option}
									class:wrong={tfFeedback === 'wrong' && tfWrong === option}
									data-value={option}
									type="button"
									disabled={!tfReady || tfFeedback !== null}
									aria-label={String(option)}
									onclick={() => tfAnswer(option)}
								>
									<span class="tf-block-face">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback tf-feedback"
						class:good={tfFeedback === 'correct'}
						class:retry={tfFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if tfFeedback === 'correct'}{m.correctTap()}{:else if tfFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if bnDone}
					<div class="proto-done">
						<Confetti />
						<div class="bn-win-art" aria-hidden="true">
							<span class="bn-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bn-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="bn-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bnStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bnBoard + 1} of {TOTAL_DEMO_BOARDS} · {bnCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="bn-helper" class:good={bnAllCounted && bnFeedback === null}>{bnHelper}</p>
					<div class="bn-pips" aria-hidden="true">
						{#each bnPips as done, index (index)}
							<span class="bn-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bn-stage" data-feedback={bnFeedback ?? ''} data-board={bnBoard + 1}>
						<span class="bn-sky" aria-hidden="true"></span>
						<span class="bn-sun" aria-hidden="true"></span>
						<span class="bn-cloud c1" aria-hidden="true"></span>
						<span class="bn-cloud c2" aria-hidden="true"></span>
						<span class="bn-hill back" aria-hidden="true"></span>
						<span class="bn-hill front" aria-hidden="true"></span>
						<span class="bn-grass" aria-hidden="true"></span>
						<span class="bn-blanket" aria-hidden="true"></span>
						<i class="bn-flower f1" aria-hidden="true"></i>
						<i class="bn-flower f2" aria-hidden="true"></i>
						<i class="bn-flower f3" aria-hidden="true"></i>
						<i class="bn-flower f4" aria-hidden="true"></i>
						<div class="bn-order">
							<span class="bn-order-label">For Bunny</span>
							<strong class="bn-order-num">{bnCurrent.taken}</strong>
							<span class="bn-order-dots" aria-hidden="true">
								{#each Array.from({ length: bnCurrent.taken }, (_, i) => i) as i (i)}
									<i class="bn-order-dot" class:full={i < bnTakenCount}></i>
								{/each}
							</span>
						</div>
						<div class="bn-play">
							<div class="bn-tray">
								<div class="bn-fruits">
									{#each bnAvailable as token (token)}
										{@const idx = tokenIndex(token)}
										{@const cIdx = bnCounted.indexOf(token)}
										<button
											class="bn-fruit"
											class:dim={bnDragActive && bnDragToken === token}
											class:countable={bnReady && cIdx < 0}
											class:counted={cIdx >= 0}
											data-token={token}
											type="button"
											disabled={bnBusy || (bnReady && cIdx >= 0)}
											aria-label={bnReady ? 'Count this fruit' : 'Take this fruit away'}
											onpointerdown={(event) => bnDown(event, token)}
											onclick={() => bnFruitClick(token)}
										>
											<FruitArt fruit={bnCurrent.fruit} i={idx} />
											{#if cIdx >= 0}
												<span class="bn-badge" aria-hidden="true">{cIdx + 1}</span>
											{/if}
										</button>
									{/each}
								</div>
							</div>
							<div
								class="bn-basket"
								class:hot={bnDragActive && bnHover}
								class:bounce={bnBounce}
								class:full={bnReady}
								class:good={bnFeedback === 'correct' && bnRight !== null}
							>
								<span class="bn-basket-handle" aria-hidden="true"></span>
								<span class="bn-basket-body" aria-hidden="true"></span>
								<span class="bn-basket-fruits" aria-hidden="true">
									{#each bnTaken as token, index (token)}
										<span class="bn-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={bnCurrent.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="bn-basket-rim" aria-hidden="true"></span>
								<span class="bn-basket-count">{bnTakenCount} / {bnCurrent.taken}</span>
							</div>
							<div
								class="bn-bunny"
								class:cheer={bnCheer}
								class:happy={bnFeedback === 'correct' && bnRight !== null}
							>
								<BunnyFace emotion="happy" />
							</div>
						</div>
						{#if bnFeedback === 'correct' && bnRight !== null}
							<span class="bn-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="bn-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
						<div class="bn-cards" role="group" aria-label="How many are left?">
							{#each bnCurrent.options as option (option)}
								<button
									class="bn-card"
									class:good={bnFeedback === 'correct' && bnRight === option}
									class:wrong={bnFeedback === 'wrong' && bnWrong === option}
									data-value={option}
									type="button"
									disabled={!bnReady || bnFeedback !== null}
									aria-label={String(option)}
									onclick={() => bnAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback bn-feedback"
						class:good={bnFeedback === 'correct'}
						class:retry={bnFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bnFeedback === 'correct'}{m.correctTap()}{:else if bnFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Iteration</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in Take some away">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this iteration
				round) plus the shared realistic bunny <code>face.happy</code> sticker in C — legacy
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

{#if iteration === 'A' && goGhost && goDragActive && goDragToken}
	<span class="go-ghost" style={`left:${goGhost.x}px; top:${goGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={goCurrent.fruit} i={tokenIndex(goDragToken)} />
	</span>
{/if}
{#if iteration === 'B' && tfGhost && tfDragActive && tfDragToken}
	<span class="tf-ghost" style={`left:${tfGhost.x}px; top:${tfGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={tfCurrent.fruit} i={tokenIndex(tfDragToken)} />
	</span>
{/if}
{#if iteration === 'C' && bnGhost && bnDragActive && bnDragToken}
	<span class="bn-ghost" style={`left:${bnGhost.x}px; top:${bnGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={bnCurrent.fruit} i={tokenIndex(bnDragToken)} />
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
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.6rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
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

	.go-win-art,
	.tf-win-art,
	.bn-win-art {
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

	.go-win-cue,
	.tf-win-cue,
	.bn-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.go-win-cue :global(svg),
	.tf-win-cue :global(svg),
	.bn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-win-stars,
	.tf-win-stars,
	.bn-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.go-win-stars span:nth-child(2),
	.tf-win-stars span:nth-child(2),
	.bn-win-stars span:nth-child(2) {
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

	/* ── Scene tray ─────────────────────────────────────────────────────────── */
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

	/* ── Shared helpers, pips, sparks, ghosts ─────────────────────────────── */
	.go-helper,
	.tf-helper,
	.bn-helper {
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

	.go-helper.good,
	.tf-helper.good,
	.bn-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.go-pips,
	.tf-pips,
	.bn-pips {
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

	.go-pip,
	.tf-pip,
	.bn-pip {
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

	.go-pip.full,
	.tf-pip.full,
	.bn-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.go-pip.full::before,
	.tf-pip.full::before,
	.bn-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.go-burst,
	.tf-burst,
	.bn-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.go-spark,
	.tf-spark,
	.bn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sub-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.go-spark:nth-child(even),
	.tf-spark:nth-child(even),
	.bn-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.go-spark:nth-child(3n),
	.tf-spark:nth-child(3n),
	.bn-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.go-ghost,
	.tf-ghost,
	.bn-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		padding: 0.22rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.3rem 0.4rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.go-ghost :global(svg),
	.tf-ghost :global(svg),
	.bn-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── A — Golden orchard basket ─────────────────────────────────────────── */
	.go-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.go-sky {
		position: absolute;
		inset: 0 0 48% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #fff2dd 92%);
		pointer-events: none;
		z-index: 0;
	}

	.go-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.8rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 226, 130, 0.4),
			0 0 0 0.95rem rgba(255, 226, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.15rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud.c1 {
		left: 1.2rem;
		top: 3.2rem;
	}

	.go-cloud.c2 {
		right: 5.6rem;
		top: 2.1rem;
		width: 2.6rem;
		height: 1.05rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.go-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.go-hill.back {
		top: 31%;
		height: 27%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.go-hill.front {
		top: 37%;
		height: 24%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.go-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.go-tree {
		position: absolute;
		width: 4.6rem;
		height: 7.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.go-tree.left {
		left: 0.35rem;
		top: 3.9rem;
	}

	.go-tree.right {
		right: 0.35rem;
		top: 4.1rem;
		transform: scaleX(-1);
	}

	.go-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.72rem;
		height: 2.7rem;
		margin-left: -0.36rem;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #b07a45, #8a5a2b 60%, #6f451f);
	}

	.go-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #a9e08d 0 35%, #6fc45f 70%, #56aa4c 100%);
		box-shadow: inset -0.2rem -0.25rem 0 rgba(50, 120, 45, 0.18);
	}

	.go-canopy.c1 {
		left: 0.35rem;
		top: 0.2rem;
		width: 3.2rem;
		height: 3rem;
	}

	.go-canopy.c2 {
		right: 0.15rem;
		top: 0.9rem;
		width: 2.6rem;
		height: 2.5rem;
	}

	.go-canopy.c3 {
		left: 1.15rem;
		top: 2.2rem;
		width: 2.6rem;
		height: 2.3rem;
	}

	.go-apple {
		position: absolute;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7c, #e4574f 70%);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55);
	}

	.go-apple.a1 {
		left: 1.1rem;
		top: 1.1rem;
	}

	.go-apple.a2 {
		right: 1.15rem;
		top: 1.9rem;
	}

	.go-apple.a3 {
		left: 2.2rem;
		top: 3.15rem;
	}

	.go-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 46%;
		height: 2.2rem;
		background:
			repeating-linear-gradient(90deg, #fff8ea 0 0.56rem, transparent 0.56rem 1.14rem),
			linear-gradient(180deg, transparent 0 0.42rem, #ecd5af 0.42rem 0.66rem, transparent 0.66rem);
		opacity: 0.94;
		z-index: 1;
		pointer-events: none;
	}

	.go-blanket {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 40%;
		bottom: 22%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#f4cfc7 0% 25%, #fff6ee 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #fff1e4;
		box-shadow: 0 0.4rem 0.9rem rgba(60, 80, 40, 0.18);
		transform: rotate(-1.2deg);
		opacity: 0.97;
		z-index: 1;
		pointer-events: none;
	}

	.go-tuft {
		position: absolute;
		width: 1.25rem;
		height: 0.72rem;
		background:
			radial-gradient(circle at 24% 100%, #4f9f4a 0 46%, transparent 47%),
			radial-gradient(circle at 55% 100%, #5fb158 0 56%, transparent 57%),
			radial-gradient(circle at 82% 100%, #4f9f4a 0 42%, transparent 43%);
		z-index: 2;
		pointer-events: none;
	}

	.go-tuft.t1 {
		left: 0.9rem;
		bottom: 1.1rem;
	}

	.go-tuft.t2 {
		right: 1.1rem;
		bottom: 1.6rem;
	}

	.go-tuft.t3 {
		left: 3.4rem;
		bottom: 4.3rem;
	}

	.go-tuft.t4 {
		right: 3.6rem;
		bottom: 4.8rem;
	}

	.go-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower.f1 {
		left: 2.2rem;
		bottom: 2.6rem;
	}

	.go-flower.f2 {
		right: 2.6rem;
		bottom: 3.2rem;
	}

	.go-flower.f3 {
		left: 5.4rem;
		bottom: 1.5rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-flower.f4 {
		right: 5.8rem;
		bottom: 1.8rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.go-flower.f5 {
		left: 1.6rem;
		bottom: 5.4rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-leaf {
		position: absolute;
		width: 1.05rem;
		height: 0.52rem;
		border-radius: 0 100% 0 100%;
		background: linear-gradient(135deg, #ffd06a, #e6962d);
		opacity: 0.9;
		animation: go-leaf-sway 3.6s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.go-leaf.l1 {
		right: 6.4rem;
		top: 6.4rem;
		transform: rotate(24deg);
	}

	.go-leaf.l2 {
		left: 6.2rem;
		top: 10.4rem;
		transform: rotate(-32deg);
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.go-order {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.1rem;
		padding: 0.24rem 0.7rem 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #c89355;
		box-shadow:
			0 0.2rem 0 #a66f38,
			0 0.3rem 0.5rem rgba(90, 55, 20, 0.18);
		color: #6b4726;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
	}

	.go-order::before,
	.go-order::after {
		content: '';
		position: absolute;
		top: -0.7rem;
		width: 2px;
		height: 0.7rem;
		background: #b07a3a;
	}

	.go-order::before {
		left: 22%;
		transform: rotate(16deg);
	}

	.go-order::after {
		right: 22%;
		transform: rotate(-16deg);
	}

	.go-order-num {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.05rem;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.go-order-dots {
		display: flex;
		gap: 0.22rem;
	}

	.go-order-dot {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.go-order-dot.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
	}

	.go-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.95rem;
		width: 100%;
		margin-top: 3.1rem;
	}

	.go-tray {
		position: relative;
		flex: none;
		min-width: 8.8rem;
		max-width: 14.5rem;
		min-height: 7rem;
		padding: 0.7rem 0.6rem 0.6rem;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.1rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.go-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.16rem;
		max-width: 12.4rem;
		min-height: 4.6rem;
	}

	.go-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0;
		border: 0;
		border-radius: 0.6rem;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 130ms ease,
			background 130ms ease,
			opacity 130ms ease;
	}

	.go-fruit:hover:not(:disabled) {
		transform: translateY(-0.16rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.go-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.go-fruit:disabled {
		cursor: default;
	}

	.go-fruit.dim {
		opacity: 0.28;
	}

	.go-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.go-basket {
		position: relative;
		z-index: 4;
		flex: none;
		width: 11.2rem;
		height: 8.5rem;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.go-basket.hot {
		transform: translateY(-0.2rem) scale(1.04);
		filter: drop-shadow(0 0 0.45rem rgba(245, 166, 35, 0.65));
	}

	.go-basket.hot .go-basket-rim {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.42);
	}

	.go-basket.bounce {
		animation: sub-basket-bounce 330ms ease;
	}

	.go-basket.full .go-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.go-basket.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.go-basket-handle {
		position: absolute;
		left: 24%;
		right: 24%;
		top: 1%;
		height: 3.6rem;
		border: 0.32rem solid #9c642f;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 1;
		box-sizing: border-box;
	}

	.go-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 25%;
		bottom: 3%;
		border-radius: 0.7rem 0.7rem 1.6rem 1.6rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.25) 0 0.16rem, transparent 0.16rem 1rem),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.14rem,
				transparent 0.14rem 0.82rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		border: 3px solid #8f5a2b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 205, 0.55),
			0 0.35rem 0 rgba(80, 48, 18, 0.25);
		box-sizing: border-box;
		z-index: 0;
	}

	.go-basket-rim {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 21%;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f2c589, #cf9653);
		border: 3px solid #8f5a2b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
		z-index: 2;
	}

	.go-basket-fruits {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 3%;
		height: 50%;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.04rem;
		z-index: 3;
		pointer-events: none;
	}

	.go-mini {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.go-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-lid {
		position: absolute;
		left: 11%;
		right: 11%;
		top: 12%;
		height: 1.55rem;
		z-index: 4;
		border-radius: 50%;
		border: 3px solid #8f5a2b;
		background: repeating-linear-gradient(90deg, #efc386 0 0.38rem, #cf9653 0.38rem 0.76rem);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.5),
			0 0.14rem 0 rgba(80, 48, 18, 0.2);
		transform-origin: 50% 85%;
		transition:
			transform 220ms cubic-bezier(0.3, 1.35, 0.55, 1),
			opacity 160ms ease;
		box-sizing: border-box;
		pointer-events: none;
	}

	.go-lid.open {
		opacity: 0;
		transform: translateY(-1.15rem) scale(0.7);
	}

	.go-basket.hot .go-lid.open {
		opacity: 0;
		transform: translateY(-1.3rem) scale(0.72) rotate(-8deg);
	}

	.go-ribbon {
		position: absolute;
		left: 50%;
		top: 2%;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2.5px solid #e0ac3e;
		color: #7a4a12;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0 rgba(120, 70, 15, 0.25);
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	.go-basket-count {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.go-burst {
		left: 50%;
		top: 46%;
	}

	.go-tags {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding-bottom: 0.1rem;
	}

	.go-tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.75rem;
		height: 3.6rem;
		padding: 0.2rem 0 0;
		border-radius: 46% 46% 42% 42% / 38% 38% 56% 56%;
		border: 3px solid #b98548;
		background: linear-gradient(180deg, #f6cf98, #e2aa66);
		color: #5a3b24;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 246, 230, 0.7),
			0 0.26rem 0 #9c642f,
			0 0.4rem 0.55rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.go-tag:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.go-tag:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.go-tag:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.go-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.go-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	.go-tag-hole {
		position: absolute;
		top: 0.34rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #9c642f;
		box-shadow: inset 0 0.08rem 0.12rem rgba(60, 35, 10, 0.5);
	}

	.go-tag-num {
		margin-top: 0.3rem;
	}

	/* ── B — Ten-frame harvest ─────────────────────────────────────────────── */
	.tf-stage {
		position: relative;
		min-height: 25.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.tf-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #f4fbff 92%);
		pointer-events: none;
		z-index: 0;
	}

	.tf-sun {
		position: absolute;
		right: 1.4rem;
		top: 0.8rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.36),
			0 0 0 0.85rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.tf-cloud {
		position: absolute;
		width: 3.1rem;
		height: 1.22rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.95rem 0.14rem 0 -0.08rem #ffffff,
			-0.75rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.tf-cloud.c1 {
		left: 1.2rem;
		top: 1.25rem;
	}

	.tf-cloud.c2 {
		right: 5.4rem;
		top: 2.1rem;
		width: 2.5rem;
		height: 1rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.tf-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.tf-hill.back {
		top: 26%;
		height: 24%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.tf-hill.front {
		top: 31%;
		height: 22%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.tf-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.tf-table {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 21%;
		bottom: 11%;
		border-radius: 1.2rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.5rem
			),
			linear-gradient(180deg, #f2c488, #d9a05c);
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 240, 210, 0.5),
			0 0.3rem 0.8rem rgba(60, 45, 20, 0.18);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.tf-play {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.8rem;
		width: 100%;
		margin-top: 4.5rem;
	}

	.tf-frame {
		position: relative;
		flex: none;
		padding: 0.55rem 0.6rem;
		border-radius: 0.95rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.16) 0 0.12rem, transparent 0.12rem 2rem),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.26rem 0 rgba(90, 55, 20, 0.24),
			0 0.4rem 0.7rem rgba(70, 45, 20, 0.16);
		box-sizing: border-box;
	}

	.tf-cells {
		display: grid;
		grid-template-columns: repeat(5, 2.3rem);
		gap: 0.22rem;
	}

	.tf-cell {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 0.45rem;
		box-sizing: border-box;
	}

	.tf-cell.fruit-cell {
		background: #fff7e8;
		border: 2px solid #e6cf9d;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.85);
	}

	.tf-cell.gone {
		border: 2px dashed #c99a5d;
		background: rgba(255, 250, 240, 0.35);
	}

	.tf-cell.unused {
		border: 2px dashed rgba(236, 213, 175, 0.62);
		background: rgba(255, 250, 240, 0.12);
		opacity: 0.55;
	}

	.tf-gone-mark {
		width: 0.62rem;
		height: 1rem;
		border-radius: 0 100% 0 100%;
		background: #cfa36c;
		opacity: 0.72;
		transform: rotate(-28deg);
	}

	.tf-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		padding: 0.12rem;
		border: 0;
		border-radius: 0.42rem;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		box-sizing: border-box;
		transition:
			transform 130ms ease,
			background 130ms ease,
			opacity 130ms ease;
	}

	.tf-fruit:hover:not(:disabled) {
		transform: translateY(-0.14rem) scale(1.05);
		background: rgba(255, 253, 247, 0.6);
	}

	.tf-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.tf-fruit:disabled {
		cursor: default;
	}

	.tf-fruit.dim {
		opacity: 0.28;
	}

	.tf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.tf-crate {
		position: relative;
		z-index: 3;
		flex: none;
		width: 7rem;
		height: 8.9rem;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.tf-crate.hot {
		transform: translateY(-0.2rem) scale(1.04);
		filter: drop-shadow(0 0 0.45rem rgba(245, 166, 35, 0.65));
	}

	.tf-crate.hot .tf-crate-body {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.58),
			0 0 0 0.22rem rgba(245, 166, 35, 0.4),
			0 0.26rem 0 rgba(90, 55, 20, 0.22);
	}

	.tf-crate.bounce {
		animation: sub-basket-bounce 330ms ease;
	}

	.tf-crate.full .tf-crate-body {
		border-color: #4f9f4a;
	}

	.tf-crate.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.tf-crate.good .tf-crate-body {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 242, 215, 0.58),
			0 0 0 0.22rem rgba(111, 191, 115, 0.36),
			0 0.26rem 0 #4f9f4a;
	}

	.tf-crate-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 24%;
		bottom: 0;
		border-radius: 0.65rem 0.65rem 0.85rem 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.13rem,
				transparent 0.13rem 1.45rem
			),
			linear-gradient(180deg, #e9b36e, #c98f4e);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
		z-index: 1;
	}

	.tf-crate-fruits {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 0;
		height: 43%;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.03rem;
		pointer-events: none;
	}

	.tf-mini {
		display: grid;
		place-items: center;
		width: 1.72rem;
		height: 1.72rem;
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.tf-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tf-crate-plaque {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 42%;
		bottom: 25%;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 2px solid #e2c79b;
		box-shadow: inset 0 0.1rem 0 #ffffff;
		box-sizing: border-box;
		color: #6b4726;
	}

	.tf-crate-label {
		font-size: 0.48rem;
		font-weight: 900;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		line-height: 1;
	}

	.tf-crate-target {
		font-size: 1.25rem;
		line-height: 1;
		font-weight: 800;
	}

	.tf-crate-dots {
		display: flex;
		gap: 0.16rem;
	}

	.tf-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.tf-dot.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
	}

	.tf-crate-count {
		position: absolute;
		left: 50%;
		bottom: 7%;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.05rem 0.42rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 1.5px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.64rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
	}

	.tf-burst {
		left: 50%;
		top: 40%;
	}

	.tf-blocks {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: 1.6rem;
	}

	.tf-block {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.65rem;
		height: 3.45rem;
		padding: 0;
		border-radius: 0.65rem;
		border: 3px solid #b98548;
		background: linear-gradient(160deg, #ffe8bf 0 28%, #f0bd7c 30% 100%);
		color: #5a3b24;
		font: inherit;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 250, 240, 0.8),
			inset -0.16rem -0.2rem 0 rgba(140, 90, 40, 0.22),
			0 0.28rem 0 #9c642f,
			0 0.42rem 0.55rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.tf-block:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.tf-block:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.tf-block:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.tf-block.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.tf-block.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	.tf-block-face {
		position: relative;
		z-index: 1;
	}

	/* ── C — Bunny's take-away ─────────────────────────────────────────────── */
	.bn-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.bn-sky {
		position: absolute;
		inset: 0 0 48% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #f6fbff 92%);
		pointer-events: none;
		z-index: 0;
	}

	.bn-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 226, 130, 0.38),
			0 0 0 0.9rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.bn-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.98rem 0.14rem 0 -0.08rem #ffffff,
			-0.78rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bn-cloud.c1 {
		left: 1.2rem;
		top: 1.15rem;
	}

	.bn-cloud.c2 {
		right: 5.5rem;
		top: 2.15rem;
		width: 2.55rem;
		height: 1.02rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.bn-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.bn-hill.back {
		top: 31%;
		height: 27%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.bn-hill.front {
		top: 37%;
		height: 24%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.bn-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.bn-blanket {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 40%;
		bottom: 22%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#cfe3f4 0% 25%, #f8fcff 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #eef7ff;
		box-shadow: 0 0.4rem 0.9rem rgba(50, 80, 50, 0.18);
		transform: rotate(1.1deg);
		opacity: 0.97;
		z-index: 1;
		pointer-events: none;
	}

	.bn-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.bn-flower.f1 {
		left: 2.4rem;
		bottom: 2.3rem;
	}

	.bn-flower.f2 {
		right: 2.7rem;
		bottom: 2.8rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.bn-flower.f3 {
		left: 5.8rem;
		bottom: 1.4rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.bn-flower.f4 {
		right: 5.2rem;
		bottom: 1.7rem;
	}

	.bn-order {
		position: relative;
		z-index: 6;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.12rem;
		padding: 0.24rem 0.7rem 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #9fc6dd;
		box-shadow:
			0 0.2rem 0 #7aa9c6,
			0 0.3rem 0.5rem rgba(40, 70, 90, 0.16);
		color: #35596f;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
	}

	.bn-order::after {
		content: '♥';
		color: #f08a8a;
		font-size: 0.8rem;
		line-height: 1;
	}

	.bn-order-num {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.05rem;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.bn-order-dots {
		display: flex;
		gap: 0.22rem;
	}

	.bn-order-dot {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.bn-order-dot.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
	}

	.bn-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		width: 100%;
		margin-top: 4.1rem;
	}

	.bn-tray {
		position: relative;
		flex: none;
		min-width: 8.7rem;
		max-width: 13.5rem;
		min-height: 7rem;
		padding: 0.7rem 0.55rem 0.6rem;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.1rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.bn-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.14rem;
		max-width: 11.6rem;
		min-height: 4.6rem;
	}

	.bn-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0;
		border: 0;
		border-radius: 0.6rem;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 130ms ease,
			background 130ms ease,
			opacity 130ms ease,
			box-shadow 140ms ease;
	}

	.bn-fruit:hover:not(:disabled) {
		transform: translateY(-0.16rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.bn-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.bn-fruit:disabled {
		cursor: default;
	}

	.bn-fruit.dim {
		opacity: 0.28;
	}

	.bn-fruit.countable {
		background: rgba(255, 247, 230, 0.55);
		box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.5);
		animation: bn-count-pulse 1.1s ease-in-out infinite;
	}

	.bn-fruit.counted {
		background: #fff7e6;
		box-shadow: inset 0 0 0 2.5px #e0ac3e;
		opacity: 1;
	}

	.bn-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bn-badge {
		position: absolute;
		right: -0.22rem;
		top: -0.26rem;
		display: grid;
		place-items: center;
		min-width: 1.08rem;
		height: 1.08rem;
		padding: 0 0.15rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.64rem;
		font-weight: 900;
		line-height: 1;
		border: 1.5px solid #fffaf0;
		box-sizing: border-box;
	}

	.bn-basket {
		position: relative;
		z-index: 4;
		flex: none;
		width: 9.6rem;
		height: 7.6rem;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.bn-basket.hot {
		transform: translateY(-0.2rem) scale(1.04);
		filter: drop-shadow(0 0 0.45rem rgba(245, 166, 35, 0.65));
	}

	.bn-basket.hot .bn-basket-rim {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.42);
	}

	.bn-basket.bounce {
		animation: sub-basket-bounce 330ms ease;
	}

	.bn-basket.full .bn-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.bn-basket.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.bn-basket-handle {
		position: absolute;
		left: 24%;
		right: 24%;
		top: 1%;
		height: 3.2rem;
		border: 0.3rem solid #9c642f;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 1;
		box-sizing: border-box;
	}

	.bn-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 25%;
		bottom: 3%;
		border-radius: 0.7rem 0.7rem 1.5rem 1.5rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.25) 0 0.15rem,
				transparent 0.15rem 0.92rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.13rem,
				transparent 0.13rem 0.76rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		border: 3px solid #8f5a2b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 205, 0.55),
			0 0.35rem 0 rgba(80, 48, 18, 0.25);
		box-sizing: border-box;
		z-index: 0;
	}

	.bn-basket-rim {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 21%;
		height: 1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f2c589, #cf9653);
		border: 3px solid #8f5a2b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
		z-index: 2;
	}

	.bn-basket-fruits {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 3%;
		height: 50%;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.04rem;
		z-index: 3;
		pointer-events: none;
	}

	.bn-mini {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.bn-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bn-basket-count {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.08rem 0.5rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.bn-bunny {
		position: absolute;
		right: 1.1rem;
		top: -3.95rem;
		z-index: 5;
		width: 5.7rem;
		height: 5.7rem;
		transform: rotate(3deg);
		pointer-events: none;
		filter: drop-shadow(0 0.22rem 0.22rem rgba(70, 50, 30, 0.25));
	}

	.bn-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bn-bunny.cheer {
		animation: bn-bunny-hop 620ms ease;
	}

	.bn-bunny.happy {
		filter: drop-shadow(0 0 0.5rem rgba(255, 214, 110, 0.85));
	}

	.bn-burst {
		left: 50%;
		top: 46%;
	}

	.bn-cards {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		margin-top: auto;
		padding-bottom: 0.1rem;
	}

	.bn-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.85rem;
		height: 3.4rem;
		padding: 0;
		border-radius: 0.9rem;
		border: 3px solid #7fb1cf;
		background: linear-gradient(180deg, #fffdf7, #e9f6fd);
		color: #2f5b74;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.24rem 0 #5f95b6,
			0 0.4rem 0.55rem rgba(30, 60, 80, 0.18);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.bn-card::before {
		content: '';
		position: absolute;
		top: 0.22rem;
		left: 0.22rem;
		right: 0.22rem;
		bottom: 0.22rem;
		border-radius: 0.55rem;
		border: 1.5px dashed rgba(127, 177, 207, 0.55);
		pointer-events: none;
	}

	.bn-card:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.bn-card:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.bn-card:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.bn-card.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.24rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.bn-card.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes sub-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes go-leaf-sway {
		from {
			translate: 0 0;
		}
		to {
			translate: 0.45rem 0.55rem;
			rotate: 18deg;
		}
	}

	@keyframes sub-spark {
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

	@keyframes sub-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes sub-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes sub-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.45rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sub-basket-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.25rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.98);
		}
	}

	@keyframes bn-count-pulse {
		0%,
		100% {
			box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.42);
		}
		50% {
			box-shadow: inset 0 0 0 2.5px rgba(245, 166, 35, 0.78);
		}
	}

	@keyframes bn-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(3deg) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) rotate(-5deg) scale(1.1);
		}
		65% {
			transform: translateY(-0.22rem) rotate(6deg) scale(1.04);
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
		min-width: 13rem;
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
			min-width: 10.6rem;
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
		.go-helper,
		.tf-helper,
		.bn-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.go-stage {
			min-height: 28rem;
			padding: 0.65rem 0.3rem 0.55rem;
		}
		.go-sun {
			right: 0.9rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.go-cloud.c1 {
			left: 0.8rem;
			top: 2.5rem;
			width: 2.4rem;
			height: 0.95rem;
		}
		.go-cloud.c2 {
			right: 3.9rem;
			top: 2rem;
			width: 2rem;
			height: 0.82rem;
		}
		.go-tree {
			width: 3.2rem;
			height: 5.1rem;
		}
		.go-tree.left {
			left: 0.1rem;
			top: 3.6rem;
		}
		.go-tree.right {
			right: 0.1rem;
			top: 3.8rem;
		}
		.go-trunk {
			width: 0.5rem;
			height: 1.9rem;
			margin-left: -0.25rem;
		}
		.go-canopy.c1 {
			left: 0.2rem;
			top: 0.1rem;
			width: 2.25rem;
			height: 2.1rem;
		}
		.go-canopy.c2 {
			right: 0.1rem;
			top: 0.65rem;
			width: 1.8rem;
			height: 1.75rem;
		}
		.go-canopy.c3 {
			left: 0.8rem;
			top: 1.55rem;
			width: 1.8rem;
			height: 1.6rem;
		}
		.go-apple {
			width: 0.32rem;
			height: 0.32rem;
		}
		.go-apple.a1 {
			left: 0.75rem;
			top: 0.75rem;
		}
		.go-apple.a2 {
			right: 0.8rem;
			top: 1.3rem;
		}
		.go-apple.a3 {
			left: 1.5rem;
			top: 2.2rem;
		}
		.go-fence {
			top: 45%;
			height: 1.7rem;
			background:
				repeating-linear-gradient(90deg, #fff8ea 0 0.44rem, transparent 0.44rem 0.9rem),
				linear-gradient(180deg, transparent 0 0.32rem, #ecd5af 0.32rem 0.52rem, transparent 0.52rem);
		}
		.go-blanket {
			left: 3%;
			right: 3%;
			top: 41%;
			bottom: 22%;
			background-size: 1.45rem 1.45rem;
		}
		.go-leaf.l1 {
			right: 4.4rem;
			top: 5.4rem;
			width: 0.8rem;
			height: 0.4rem;
		}
		.go-leaf.l2 {
			left: 4.2rem;
			top: 8.8rem;
			width: 0.8rem;
			height: 0.4rem;
		}
		.go-order {
			font-size: 0.72rem;
			padding: 0.18rem 0.55rem;
			gap: 0.3rem;
		}
		.go-order-num {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.9rem;
		}
		.go-order-dot {
			width: 0.6rem;
			height: 0.6rem;
		}
		.go-play {
			gap: 0.4rem;
			margin-top: 2.75rem;
		}
		.go-tray {
			min-width: 7rem;
			max-width: 10.1rem;
			min-height: 6rem;
			padding: 0.5rem 0.3rem 0.45rem;
			border-width: 2.5px;
		}
		.go-fruits {
			max-width: 9rem;
			min-height: 4rem;
			gap: 0.1rem;
		}
		.go-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.go-basket {
			width: 8.7rem;
			height: 6.9rem;
		}
		.go-basket-body,
		.go-basket-rim,
		.go-lid {
			border-width: 2.5px;
		}
		.go-mini {
			width: 1.6rem;
			height: 1.6rem;
		}
		.go-basket-count {
			font-size: 0.68rem;
			bottom: 0.4rem;
			border-width: 1.5px;
		}
		.go-ribbon {
			width: 1.65rem;
			height: 1.65rem;
			font-size: 0.9rem;
		}
		.go-tags {
			gap: 0.55rem;
		}
		.go-tag {
			width: 3.3rem;
			height: 3.15rem;
			font-size: 1.55rem;
			border-width: 2.5px;
		}
		.go-tag-hole {
			top: 0.26rem;
			width: 0.38rem;
			height: 0.38rem;
		}

		/* B mobile */
		.tf-stage {
			min-height: 23.5rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.tf-sun {
			right: 1rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.tf-cloud.c1 {
			left: 0.8rem;
			top: 0.9rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.tf-cloud.c2 {
			right: 3.9rem;
			top: 2.1rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.tf-table {
			left: 2.5%;
			right: 2.5%;
			top: 22%;
			bottom: 9%;
			border-width: 2.5px;
		}
		.tf-play {
			gap: 0.45rem;
			margin-top: 3.8rem;
		}
		.tf-frame {
			padding: 0.4rem 0.4rem;
			border-width: 2.5px;
			border-radius: 0.8rem;
		}
		.tf-cells {
			grid-template-columns: repeat(5, 1.82rem);
			gap: 0.16rem;
		}
		.tf-cell {
			width: 1.82rem;
			height: 1.82rem;
			border-radius: 0.36rem;
		}
		.tf-gone-mark {
			width: 0.5rem;
			height: 0.8rem;
		}
		.tf-crate {
			width: 5.25rem;
			height: 7.2rem;
		}
		.tf-mini {
			width: 1.32rem;
			height: 1.32rem;
		}
		.tf-crate-label {
			font-size: 0.42rem;
		}
		.tf-crate-target {
			font-size: 1.05rem;
		}
		.tf-dot {
			width: 0.42rem;
			height: 0.42rem;
		}
		.tf-crate-count {
			font-size: 0.56rem;
			padding: 0.03rem 0.3rem;
		}
		.tf-blocks {
			gap: 0.55rem;
			margin-top: 1.25rem;
		}
		.tf-block {
			width: 3.15rem;
			height: 3rem;
			font-size: 1.5rem;
			border-width: 2.5px;
		}

		/* C mobile */
		.bn-stage {
			min-height: 28rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.bn-sun {
			right: 1rem;
			top: 0.8rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.bn-cloud.c1 {
			left: 0.8rem;
			top: 1rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.bn-cloud.c2 {
			right: 3.9rem;
			top: 2.2rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.bn-blanket {
			left: 3%;
			right: 3%;
			top: 41%;
			bottom: 22%;
			background-size: 1.45rem 1.45rem;
		}
		.bn-order {
			font-size: 0.72rem;
			padding: 0.18rem 0.55rem;
			gap: 0.3rem;
		}
		.bn-order-num {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.9rem;
		}
		.bn-order-dot {
			width: 0.6rem;
			height: 0.6rem;
		}
		.bn-play {
			gap: 0.4rem;
			margin-top: 3.15rem;
		}
		.bn-tray {
			min-width: 7rem;
			max-width: 9.6rem;
			min-height: 5.9rem;
			padding: 0.45rem 0.25rem 0.4rem;
			border-width: 2.5px;
		}
		.bn-fruits {
			max-width: 8.5rem;
			min-height: 3.9rem;
			gap: 0.08rem;
		}
		.bn-fruit {
			width: 1.9rem;
			height: 1.9rem;
		}
		.bn-badge {
			min-width: 0.92rem;
			height: 0.92rem;
			font-size: 0.55rem;
			right: -0.18rem;
			top: -0.2rem;
		}
		.bn-basket {
			width: 8rem;
			height: 6.35rem;
		}
		.bn-basket-body,
		.bn-basket-rim {
			border-width: 2.5px;
		}
		.bn-mini {
			width: 1.52rem;
			height: 1.52rem;
		}
		.bn-basket-count {
			font-size: 0.66rem;
			bottom: 0.38rem;
			border-width: 1.5px;
		}
		.bn-bunny {
			width: 4.4rem;
			height: 4.4rem;
			right: 0.35rem;
			top: -2.95rem;
		}
		.bn-cards {
			gap: 0.5rem;
		}
		.bn-card {
			width: 3.35rem;
			height: 2.95rem;
			font-size: 1.5rem;
			border-width: 2.5px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.go-pip,
		.tf-pip,
		.bn-pip,
		.go-fruit,
		.go-basket,
		.go-basket-rim,
		.go-lid,
		.go-tag,
		.tf-fruit,
		.tf-crate,
		.tf-crate-body,
		.tf-block,
		.bn-fruit,
		.bn-basket,
		.bn-basket-rim,
		.bn-card {
			transition: none;
		}
		.go-spark,
		.tf-spark,
		.bn-spark,
		.go-cloud,
		.tf-cloud,
		.bn-cloud,
		.go-leaf,
		.go-basket.bounce,
		.go-mini,
		.go-ribbon,
		.go-tag.good,
		.go-tag.wrong,
		.tf-crate.bounce,
		.tf-mini,
		.tf-block.good,
		.tf-block.wrong,
		.bn-basket.bounce,
		.bn-mini,
		.bn-fruit.countable,
		.bn-bunny.cheer,
		.bn-card.good,
		.bn-card.wrong {
			animation: none;
		}
		.go-burst,
		.tf-burst,
		.bn-burst {
			display: none;
		}
		.go-ghost,
		.tf-ghost,
		.bn-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
