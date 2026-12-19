<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Small to big redesign, round 2 (interaction + sticker/UI iterations).
	 * Chosen round-1 mechanic: A — Orchard sorting shelves.
	 * Three concrete iterations over the same four demo boards, using the shared realistic fruit.*
	 * (and face.happy bunny) stickers:
	 *   A Golden orchard sorting shed — drag or tap baskets onto shelf 1–3 (fewest → most) in a golden shed; “small → big” ribbon unfurls.
	 *   B Orchard pulley shelves     — tap baskets from fewest to most; each is hoisted by rope to the next hanging shelf.
	 *   C Bunny's market shelves     — tap shelf 1, 2 or 3 then its matching basket (or drag a basket onto a shelf) at Bunny's market stand.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_ITERATIONS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIterationKey
	} from '#lib/small-big-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const PLACE_MS = 560;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const RANKS = [1, 2, 3] as const;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/small-big', { locale }));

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
	const go2Timers = makeTimers();
	const plTimers = makeTimers();
	const bmTimers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	// ── A — Golden orchard sorting shed ─────────────────────────────────────
	let go2Board = $state(0);
	let go2Pips = $state<boolean[]>([false, false, false]);
	let go2Done = $state(false);
	let go2Slots = $state<Array<number | null>>([null, null, null]);
	let go2SelPile = $state<number | null>(null);
	let go2Feedback = $state<'correct' | 'wrong' | null>(null);
	let go2WrongShelf = $state<number | null>(null);
	let go2WrongPile = $state<number | null>(null);
	let go2LastShelf = $state<number | null>(null);
	let go2Misses = $state(0);
	let go2DragPile = $state<number | null>(null);
	let go2DragActive = $state(false);
	let go2HoverShelf = $state<number | null>(null);
	let go2Ghost = $state<{ x: number; y: number } | null>(null);
	let go2PointerId = -1;
	let go2StartX = 0;
	let go2StartY = 0;
	let go2Moved = false;
	let go2SuppressClick = false;

	const go2Current = $derived(DEMO_BOARDS[go2Board] ?? DEMO_BOARDS[0]);
	const go2PlacedCount = $derived(go2Slots.filter((value) => value !== null).length);
	const go2Waiting = $derived([0, 1, 2].filter((index) => !go2Slots.includes(index)));
	const go2Busy = $derived(go2Feedback !== null);
	const go2Helper = $derived(
		go2PlacedCount === 3
			? 'All sorted! Shelf 1 has the fewest, shelf 3 the most.'
			: go2PlacedCount === 0
				? 'Drag a basket onto shelf 1, 2 or 3 — fewest on shelf 1, most on shelf 3 — or tap a basket, then a shelf.'
				: go2PlacedCount === 1
					? '1 shelf filled — place the next basket on the right shelf.'
					: '2 shelves filled — place the last basket on the right shelf.'
	);

	function resetGo2Drag(): void {
		go2PointerId = -1;
		go2Moved = false;
		go2DragActive = false;
		go2DragPile = null;
		go2HoverShelf = null;
		go2Ghost = null;
	}
	function go2Start(): void {
		go2Timers.clear();
		go2Board = 0;
		go2Pips = [false, false, false];
		go2Done = false;
		go2Slots = [null, null, null];
		go2SelPile = null;
		go2Feedback = null;
		go2WrongShelf = null;
		go2WrongPile = null;
		go2LastShelf = null;
		go2Misses = 0;
		resetGo2Drag();
	}
	function go2BasketClick(index: number): void {
		if (go2SuppressClick) return;
		if (go2Done || go2Busy || go2Slots.includes(index)) return;
		go2SelPile = go2SelPile === index ? null : index;
	}
	function go2ShelfClick(rank: number): void {
		if (go2Done || go2Busy || go2Slots[rank - 1] !== null) return;
		if (go2SelPile === null) return;
		go2Attempt(go2SelPile, rank);
	}
	function go2Attempt(pile: number, rank: number): void {
		if (go2Done || go2Busy || go2Slots.includes(pile) || go2Slots[rank - 1] !== null) return;
		resetGo2Drag();
		if (pile === go2Current.order[rank - 1]) {
			const nextSlots = go2Slots.map((value, index) => (index === rank - 1 ? pile : value));
			go2Slots = nextSlots;
			go2SelPile = null;
			go2LastShelf = rank;
			go2WrongShelf = null;
			go2WrongPile = null;
			go2Feedback = 'correct';
			const placedNow = nextSlots.filter((value) => value !== null).length;
			const isLast = placedNow >= 3;
			go2Timers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					go2Pips = go2Pips.map((done, index) => (index === go2Board ? true : done));
					go2Feedback = null;
					go2LastShelf = null;
					if (go2Board + 1 >= DEMO_BOARDS.length) {
						go2Done = true;
					} else {
						go2Board += 1;
						go2Slots = [null, null, null];
						go2SelPile = null;
						go2WrongShelf = null;
						go2WrongPile = null;
					}
				} else {
					go2Feedback = null;
					go2LastShelf = null;
				}
			});
		} else {
			go2Feedback = 'wrong';
			go2WrongShelf = rank;
			go2WrongPile = pile;
			go2SelPile = null;
			go2Misses += 1;
			go2Timers.later(WRONG_MS, () => {
				if (!alive) return;
				go2Feedback = null;
				go2WrongShelf = null;
				go2WrongPile = null;
			});
		}
	}
	function go2Down(event: PointerEvent, index: number): void {
		if (go2Done || go2Feedback !== null || go2Slots.includes(index)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		go2PointerId = event.pointerId;
		go2StartX = event.clientX;
		go2StartY = event.clientY;
		go2DragPile = index;
		go2Moved = false;
		go2DragActive = false;
		go2HoverShelf = null;
		go2Ghost = null;
	}
	function go2Move(event: PointerEvent): void {
		if (go2PointerId === -1 || event.pointerId !== go2PointerId || go2DragPile === null) return;
		if (!go2Moved) {
			if (Math.hypot(event.clientX - go2StartX, event.clientY - go2StartY) < 8) return;
			go2Moved = true;
			go2DragActive = true;
		}
		go2Ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const hit = under?.closest?.('.go2-slot:not(.filled)') as HTMLElement | null;
		let rank: number | null = hit ? Number(hit.getAttribute('data-rank')) : null;
		if (rank === null) {
			for (const el of document.querySelectorAll('.go2-slot:not(.filled)')) {
				const box = el.getBoundingClientRect();
				if (
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom
				) {
					rank = Number(el.getAttribute('data-rank'));
					break;
				}
			}
		}
		go2HoverShelf = rank;
	}
	function go2Up(event: PointerEvent): void {
		if (go2PointerId === -1 || event.pointerId !== go2PointerId) return;
		const pile = go2DragPile;
		const wasMoved = go2Moved;
		const over = go2HoverShelf;
		resetGo2Drag();
		if (wasMoved) {
			go2SuppressClick = true;
			setTimeout(() => {
				go2SuppressClick = false;
			}, 0);
			if (over !== null && pile !== null) go2Attempt(pile, over);
		}
	}
	function go2Cancel(event: PointerEvent): void {
		if (go2PointerId === -1 || event.pointerId !== go2PointerId) return;
		resetGo2Drag();
	}

	// ── B — Orchard pulley shelves ──────────────────────────────────────────
	let plBoard = $state(0);
	let plPips = $state<boolean[]>([false, false, false]);
	let plDone = $state(false);
	let plShelves = $state<Array<number | null>>([null, null, null]);
	let plFeedback = $state<'correct' | 'wrong' | null>(null);
	let plWrongPile = $state<number | null>(null);
	let plLastShelf = $state<number | null>(null);
	let plLastPile = $state<number | null>(null);
	let plMisses = $state(0);

	const plCurrent = $derived(DEMO_BOARDS[plBoard] ?? DEMO_BOARDS[0]);
	const plPlacedCount = $derived(plShelves.filter((value) => value !== null).length);
	const plWaiting = $derived([0, 1, 2].filter((index) => !plShelves.includes(index)));
	const plBusy = $derived(plFeedback !== null);
	const plHelper = $derived(
		plPlacedCount === 3
			? 'All three shelves are up — fewest on shelf 1, most on shelf 3.'
			: plPlacedCount === 0
				? 'Tap the basket with the fewest fruit — it will be hoisted to shelf 1.'
				: plPlacedCount === 1
					? 'Shelf 1 is up! Tap the fewest fruit left for shelf 2.'
					: 'Shelf 2 is up! Tap the last basket for shelf 3.'
	);

	function plStart(): void {
		plTimers.clear();
		plBoard = 0;
		plPips = [false, false, false];
		plDone = false;
		plShelves = [null, null, null];
		plFeedback = null;
		plWrongPile = null;
		plLastShelf = null;
		plLastPile = null;
		plMisses = 0;
	}
	function plBasketClick(index: number): void {
		if (plDone || plBusy || plShelves.includes(index)) return;
		const shelf = plPlacedCount + 1;
		if (shelf > 3) return;
		if (index === plCurrent.order[shelf - 1]) {
			const nextShelves = plShelves.map((value, i) => (i === shelf - 1 ? index : value));
			plShelves = nextShelves;
			plLastShelf = shelf;
			plLastPile = index;
			plWrongPile = null;
			plFeedback = 'correct';
			const placedNow = nextShelves.filter((value) => value !== null).length;
			const isLast = placedNow >= 3;
			plTimers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					plPips = plPips.map((done, i) => (i === plBoard ? true : done));
					plFeedback = null;
					plLastShelf = null;
					plLastPile = null;
					if (plBoard + 1 >= DEMO_BOARDS.length) {
						plDone = true;
					} else {
						plBoard += 1;
						plShelves = [null, null, null];
						plWrongPile = null;
					}
				} else {
					plFeedback = null;
					plLastShelf = null;
					plLastPile = null;
				}
			});
		} else {
			plFeedback = 'wrong';
			plWrongPile = index;
			plMisses += 1;
			plTimers.later(WRONG_MS, () => {
				if (!alive) return;
				plFeedback = null;
				plWrongPile = null;
			});
		}
	}

	// ── C — Bunny's market shelves ──────────────────────────────────────────
	let bmBoard = $state(0);
	let bmPips = $state<boolean[]>([false, false, false]);
	let bmDone = $state(false);
	let bmShelves = $state<Array<number | null>>([null, null, null]);
	let bmPickedShelf = $state<number | null>(null);
	let bmFeedback = $state<'correct' | 'wrong' | null>(null);
	let bmWrongShelf = $state<number | null>(null);
	let bmWrongPile = $state<number | null>(null);
	let bmLastShelf = $state<number | null>(null);
	let bmLastPile = $state<number | null>(null);
	let bmMisses = $state(0);
	let bmDragPile = $state<number | null>(null);
	let bmDragActive = $state(false);
	let bmHoverShelf = $state<number | null>(null);
	let bmGhost = $state<{ x: number; y: number } | null>(null);
	let bmPointerId = -1;
	let bmStartX = 0;
	let bmStartY = 0;
	let bmMoved = false;
	let bmSuppressClick = false;

	const bmCurrent = $derived(DEMO_BOARDS[bmBoard] ?? DEMO_BOARDS[0]);
	const bmFilledCount = $derived(bmShelves.filter((value) => value !== null).length);
	const bmWaiting = $derived([0, 1, 2].filter((index) => !bmShelves.includes(index)));
	const bmBusy = $derived(bmFeedback !== null);
	const bmHelper = $derived(
		bmFilledCount === 3
			? "All three shelves are set — Bunny's stand is sorted fewest to most!"
			: bmFilledCount === 0
				? 'Tap shelf 1, 2 or 3, then tap its basket — or drag a basket straight onto a shelf.'
				: bmFilledCount === 1
					? '1 shelf filled — tap an empty shelf, then give it the right basket.'
					: '2 shelves filled — tap the last empty shelf, then give it its basket.'
	);

	function resetBmDrag(): void {
		bmPointerId = -1;
		bmMoved = false;
		bmDragActive = false;
		bmDragPile = null;
		bmHoverShelf = null;
		bmGhost = null;
	}
	function bmStart(): void {
		bmTimers.clear();
		bmBoard = 0;
		bmPips = [false, false, false];
		bmDone = false;
		bmShelves = [null, null, null];
		bmPickedShelf = null;
		bmFeedback = null;
		bmWrongShelf = null;
		bmWrongPile = null;
		bmLastShelf = null;
		bmLastPile = null;
		bmMisses = 0;
		resetBmDrag();
	}
	function bmShelfClick(shelf: number): void {
		if (bmDone || bmBusy || bmShelves[shelf - 1] !== null) return;
		bmPickedShelf = bmPickedShelf === shelf ? null : shelf;
	}
	function bmBasketClick(index: number): void {
		if (bmSuppressClick) return;
		if (bmDone || bmBusy || bmShelves.includes(index)) return;
		if (bmPickedShelf === null) return;
		bmAttempt(index, bmPickedShelf);
	}
	function bmAttempt(pile: number, shelf: number): void {
		if (bmDone || bmBusy || bmShelves.includes(pile) || bmShelves[shelf - 1] !== null) return;
		resetBmDrag();
		bmPickedShelf = null;
		if (pile === bmCurrent.order[shelf - 1]) {
			const nextShelves = bmShelves.map((value, i) => (i === shelf - 1 ? pile : value));
			bmShelves = nextShelves;
			bmLastShelf = shelf;
			bmLastPile = pile;
			bmWrongShelf = null;
			bmWrongPile = null;
			bmFeedback = 'correct';
			const filledNow = nextShelves.filter((value) => value !== null).length;
			const isLast = filledNow >= 3;
			bmTimers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					bmPips = bmPips.map((done, i) => (i === bmBoard ? true : done));
					bmFeedback = null;
					bmLastShelf = null;
					bmLastPile = null;
					if (bmBoard + 1 >= DEMO_BOARDS.length) {
						bmDone = true;
					} else {
						bmBoard += 1;
						bmShelves = [null, null, null];
						bmPickedShelf = null;
						bmWrongShelf = null;
						bmWrongPile = null;
					}
				} else {
					bmFeedback = null;
					bmLastShelf = null;
					bmLastPile = null;
				}
			});
		} else {
			bmFeedback = 'wrong';
			bmWrongShelf = shelf;
			bmWrongPile = pile;
			bmMisses += 1;
			bmTimers.later(WRONG_MS, () => {
				if (!alive) return;
				bmFeedback = null;
				bmWrongShelf = null;
				bmWrongPile = null;
			});
		}
	}
	function bmDown(event: PointerEvent, index: number): void {
		if (bmDone || bmFeedback !== null || bmShelves.includes(index)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bmPointerId = event.pointerId;
		bmStartX = event.clientX;
		bmStartY = event.clientY;
		bmDragPile = index;
		bmMoved = false;
		bmDragActive = false;
		bmHoverShelf = null;
		bmGhost = null;
	}
	function bmMove(event: PointerEvent): void {
		if (bmPointerId === -1 || event.pointerId !== bmPointerId || bmDragPile === null) return;
		if (!bmMoved) {
			if (Math.hypot(event.clientX - bmStartX, event.clientY - bmStartY) < 8) return;
			bmMoved = true;
			bmDragActive = true;
		}
		bmGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const hit = under?.closest?.('.bm-shelf:not(.filled)') as HTMLElement | null;
		let shelf: number | null = hit ? Number(hit.getAttribute('data-shelf')) : null;
		if (shelf === null) {
			for (const el of document.querySelectorAll('.bm-shelf:not(.filled)')) {
				const box = el.getBoundingClientRect();
				if (
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom
				) {
					shelf = Number(el.getAttribute('data-shelf'));
					break;
				}
			}
		}
		bmHoverShelf = shelf;
	}
	function bmUp(event: PointerEvent): void {
		if (bmPointerId === -1 || event.pointerId !== bmPointerId) return;
		const pile = bmDragPile;
		const wasMoved = bmMoved;
		const over = bmHoverShelf;
		resetBmDrag();
		if (wasMoved) {
			bmSuppressClick = true;
			setTimeout(() => {
				bmSuppressClick = false;
			}, 0);
			if (over !== null && pile !== null) bmAttempt(pile, over);
		}
	}
	function bmCancel(event: PointerEvent): void {
		if (bmPointerId === -1 || event.pointerId !== bmPointerId) return;
		resetBmDrag();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) {
			go2Timers.clear();
			plTimers.clear();
			bmTimers.clear();
			iteration = key;
			if (key === 'A') go2Start();
			else if (key === 'B') plStart();
			else bmStart();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = ITERATION_ORDER.indexOf(iteration);
		const next = ITERATION_ORDER[(index + delta + ITERATION_ORDER.length) % ITERATION_ORDER.length];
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
		if (iteration === 'A') go2Start();
		else if (iteration === 'B') plStart();
		else bmStart();
	}
	onDestroy(() => {
		alive = false;
		go2Timers.clear();
		plTimers.clear();
		bmTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			const choice =
				go2Feedback === 'wrong' && go2WrongPile !== null && go2WrongShelf !== null
					? `Basket ${go2WrongPile + 1} → Shelf ${go2WrongShelf}`
					: go2LastShelf !== null && go2Slots[go2LastShelf - 1] !== null
						? `Basket ${(go2Slots[go2LastShelf - 1] as number) + 1} → Shelf ${go2LastShelf}`
						: '—';
			return {
				board: go2Done
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${go2Board + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: go2Done ? '—' : go2Current.counts.join(' · '),
				progressLabel: 'Sorted',
				progress: go2Done ? '—' : `${go2PlacedCount} / 3`,
				choice,
				result: go2Done ? 'done' : (go2Feedback ?? 'idle'),
				misses: go2Misses
			};
		}
		if (iteration === 'B') {
			const choice =
				plFeedback === 'wrong' && plWrongPile !== null
					? `Basket ${plWrongPile + 1} → Shelf ${plPlacedCount + 1}`
					: plLastShelf !== null && plLastPile !== null
						? `Basket ${plLastPile + 1} → Shelf ${plLastShelf}`
						: '—';
			return {
				board: plDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${plBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: plDone ? '—' : plCurrent.counts.join(' · '),
				progressLabel: 'Hoisted',
				progress: plDone ? '—' : `${plPlacedCount} / 3`,
				choice,
				result: plDone ? 'done' : (plFeedback ?? 'idle'),
				misses: plMisses
			};
		}
		const choice =
			bmFeedback === 'wrong' && bmWrongPile !== null && bmWrongShelf !== null
				? `Basket ${bmWrongPile + 1} → Shelf ${bmWrongShelf}`
				: bmLastShelf !== null && bmLastPile !== null
					? `Basket ${bmLastPile + 1} → Shelf ${bmLastShelf}`
					: '—';
		return {
			board: bmDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${bmBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: bmDone ? '—' : bmCurrent.counts.join(' · '),
			progressLabel: 'Filled',
			progress: bmDone ? '—' : `${bmFilledCount} / 3`,
			choice,
			result: bmDone ? 'done' : (bmFeedback ?? 'idle'),
			misses: bmMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Small to big redesign round 2 (3 iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Small to big — round 2 iterations</h1>
		<p>
			Learning goal: <strong>{m.order_desc()}</strong> The existing game is kind
			<code>sequence</code>
			with native <code>fruitGroup</code>, prompt <code>order_prompt</code> ({m.order_prompt()}) and
			hint
			<code>order_hint</code> ({m.order_hint()}). The round-1 pick was
			<strong>A — Orchard sorting shelves</strong>
			(drag or tap fruit baskets onto numbered shelves from fewest to most). This round prototypes three
			concrete interaction + sticker/UI iterations of that chosen mechanic over the same four demo boards
			mirroring the level ladder — Board 1 Level 1 / apple / 4 · 1 · 5 (fewest → most: 1, 4, 5), Board
			2 Level 4 / banana / 5 · 2 · 4, Board 3 Level 7 / lemon / 3 · 5 · 4, Board 4 Level 10 / watermelon
			/ 6 · 4 · 5 — reusing the 10 approved shared realistic <code>fruit.*</code> stickers (no new
			stickers or art keys; all 10 fruits in the tray) plus the shared realistic bunny
			<code>face.happy</code>
			sticker in C.
			<strong>A Golden orchard sorting shed</strong> enriches the sorting shed into a warm golden
			storybook room: window with apple trees, sun and clouds, bunting, 3 swinging lanterns,
			honey-dot shelf plaques and scalloped wood; drag a basket onto a shelf or tap a basket then a
			shelf — when all three are sorted a golden “small → big” ribbon unfurls with 6 sparks.
			<strong>B Orchard pulley shelves</strong>
			moves to a sunny orchard under a big apple tree: three rope-hung shelves step up from a wooden harvest
			cart; tap the baskets from fewest to most and each one is hoisted to the next shelf with a gentle
			sway, leaf rustle and bell-like bounce; a “small → big” ribbon unfurls under the branch when all
			three rise. <strong>C Bunny's market shelves</strong> sets the shelves on Bunny's sunny market
			stand under a striped awning: tap shelf 1, 2 or 3 (it glows honey) and then tap its matching
			basket — or drag a basket straight onto a shelf — while the shared realistic Bunny hops with
			every correct shelf and oops-wobbles on a wrong one. Wrong choices always show coral +
			<code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code> “Yes!”, a filled honey pip after the 1040 ms hold and advance; done screens
			have Confetti + Play again + 3 stars. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Small to big round 2 iterations">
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
			{#if iteration === 'A'}
				{#if go2Done}
					<div class="proto-done">
						<Confetti />
						<div class="go2-win-art" aria-hidden="true">
							<span class="go2-win-cue"><FruitArt fruit="apple" /></span>
							<span class="go2-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('A').doneTitle}</h2>
						<p>{iterationConfig('A').doneSubtitle}</p>
						<div class="go2-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={go2Start}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {go2Board + 1} of {TOTAL_DEMO_BOARDS} · {go2Current.label}
					</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{iterationConfig('A').subtitle}</p>
					<p class="go2-helper" class:good={go2PlacedCount === 3}>{go2Helper}</p>
					<div class="go2-pips" aria-hidden="true">
						{#each go2Pips as done, index (index)}
							<span class="go2-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="go2-stage" data-feedback={go2Feedback ?? ''} data-board={go2Board + 1}>
						<span class="go2-wall" aria-hidden="true"></span>
						<span class="go2-floor" aria-hidden="true"></span>
						<span class="go2-window" aria-hidden="true">
							<i class="go2-window-sky"></i>
							<i class="go2-window-sun"></i>
							<i class="go2-window-cloud c1"></i>
							<i class="go2-window-cloud c2"></i>
							<i class="go2-window-tree t1"></i>
							<i class="go2-window-tree t2"></i>
							<i class="go2-window-bars"></i>
						</span>
						<span class="go2-bunting" aria-hidden="true">
							{#each range(8) as i (i)}<i class="go2-flag"></i>{/each}
						</span>
						{#each range(3) as i (i)}
							<i class="go2-lantern l{i}" aria-hidden="true"></i>
						{/each}
						{#if go2PlacedCount === 3 && go2Feedback === 'correct'}
							<span class="go2-ribbon" aria-hidden="true"><span>small → big</span></span>
						{/if}
						<span class="go2-table" aria-hidden="true"></span>
						<div class="go2-shelf-row">
							{#each RANKS as rank (rank)}
								{@const pile = go2Slots[rank - 1]}
								<div class="go2-step" data-rank={rank}>
									<button
										class="go2-slot"
										class:filled={pile !== null}
										class:ready={go2SelPile !== null && pile === null && go2Feedback === null}
										class:hot={go2DragActive && go2HoverShelf === rank}
										class:wrong={go2Feedback === 'wrong' && go2WrongShelf === rank}
										class:correct={go2Feedback === 'correct' && go2LastShelf === rank}
										data-rank={rank}
										type="button"
										disabled={pile !== null || go2Busy}
										aria-label={`Shelf ${rank}`}
										onclick={() => go2ShelfClick(rank)}
									>
										<span class="go2-plaque" aria-hidden="true">
											<b>{rank}</b>
											<span class="go2-dots">
												{#each range(rank) as dot (dot)}<i></i>{/each}
											</span>
										</span>
										{#if pile !== null}
											<span class="go2-slot-basket" aria-hidden="true">
												{#each range(go2Current.counts[pile]) as i (i)}
													<span class="go2-slot-fruit">
														<FruitArt fruit={go2Current.fruit} {i} />
													</span>
												{/each}
											</span>
										{:else}
											<span class="go2-slot-ghost" aria-hidden="true"></span>
										{/if}
										{#if pile !== null && go2Feedback === 'correct' && go2LastShelf === rank}
											<span class="go2-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="go2-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
									<span class="go2-block" aria-hidden="true"></span>
								</div>
							{/each}
						</div>
						<div class="go2-piles-row" role="group" aria-label="Fruit baskets">
							{#each go2Waiting as index (index)}
								<button
									class="go2-basket"
									class:selected={go2SelPile === index}
									class:dim={go2DragActive && go2DragPile === index}
									class:wrong={go2Feedback === 'wrong' && go2WrongPile === index}
									data-index={index}
									type="button"
									disabled={go2Busy}
									aria-label={`Basket with ${go2Current.counts[index]} fruit`}
									onpointerdown={(event) => go2Down(event, index)}
									onclick={() => go2BasketClick(index)}
								>
									<span class="go2-basket-fruits" aria-hidden="true">
										{#each range(go2Current.counts[index]) as i (i)}
											<span class="go2-basket-fruit">
												<FruitArt fruit={go2Current.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="go2-basket-base" aria-hidden="true"></span>
									<span class="go2-basket-handle" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback go2-feedback"
						class:good={go2Feedback === 'correct'}
						class:retry={go2Feedback === 'wrong'}
						aria-live="polite"
					>
						{#if go2Feedback === 'correct'}{m.correctTap()}{:else if go2Feedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if plDone}
					<div class="proto-done">
						<Confetti />
						<div class="pl-win-art" aria-hidden="true">
							<span class="pl-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pl-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('B').doneTitle}</h2>
						<p>{iterationConfig('B').doneSubtitle}</p>
						<div class="pl-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={plStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {plBoard + 1} of {TOTAL_DEMO_BOARDS} · {plCurrent.label}</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{iterationConfig('B').subtitle}</p>
					<p class="pl-helper" class:good={plPlacedCount === 3}>{plHelper}</p>
					<div class="pl-pips" aria-hidden="true">
						{#each plPips as done, index (index)}
							<span class="pl-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pl-stage" data-feedback={plFeedback ?? ''} data-board={plBoard + 1}>
						<span class="pl-sky" aria-hidden="true"></span>
						<span class="pl-sun" aria-hidden="true"></span>
						<span class="pl-cloud c1" aria-hidden="true"></span>
						<span class="pl-cloud c2" aria-hidden="true"></span>
						<span class="pl-hill back" aria-hidden="true"></span>
						<span class="pl-hill front" aria-hidden="true"></span>
						<span class="pl-grass" aria-hidden="true"></span>
						<span class="pl-tree" aria-hidden="true">
							<i class="pl-trunk"></i>
							<i class="pl-canopy c1"></i>
							<i class="pl-canopy c2"></i>
							<i class="pl-canopy c3"></i>
							<i class="pl-tree-apple a1"></i>
							<i class="pl-tree-apple a2"></i>
							<i class="pl-tree-apple a3"></i>
							<i class="pl-tree-apple a4"></i>
						</span>
						<i class="pl-leaf l1" aria-hidden="true"></i>
						<i class="pl-leaf l2" aria-hidden="true"></i>
						<i class="pl-leaf l3" aria-hidden="true"></i>
						<span class="pl-branch" aria-hidden="true"></span>
						{#if plPlacedCount === 3 && plFeedback === 'correct'}
							<span class="pl-ribbon" aria-hidden="true"><span>small → big</span></span>
						{/if}
						<div class="pl-shelves">
							{#each RANKS as shelf (shelf)}
								{@const pile = plShelves[shelf - 1]}
								<div
									class="pl-hang"
									class:latest={plFeedback === 'correct' && plLastShelf === shelf}
									data-shelf={shelf}
								>
									<span class="pl-rope" aria-hidden="true"></span>
									<div
										class="pl-shelf-box"
										class:filled={pile !== null}
										class:correct={plFeedback === 'correct' && plLastShelf === shelf}
										data-shelf={shelf}
										role="group"
										aria-label={`Hanging shelf ${shelf}`}
									>
										<span class="pl-plaque" aria-hidden="true">
											<b>{shelf}</b>
											<span class="pl-dots">
												{#each range(shelf) as dot (dot)}<i></i>{/each}
											</span>
										</span>
										{#if pile !== null}
											<span class="pl-shelf-basket" aria-hidden="true">
												{#each range(plCurrent.counts[pile]) as i (i)}
													<span class="pl-shelf-fruit">
														<FruitArt fruit={plCurrent.fruit} {i} />
													</span>
												{/each}
											</span>
										{:else}
											<span class="pl-shelf-empty" aria-hidden="true"></span>
										{/if}
										{#if pile !== null && plFeedback === 'correct' && plLastShelf === shelf}
											<span class="pl-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="pl-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</div>
								</div>
							{/each}
						</div>
						<div class="pl-cart">
							<div class="pl-baskets" role="group" aria-label="Harvest cart baskets">
								{#each plWaiting as index (index)}
									<button
										class="pl-basket"
										class:wrong={plFeedback === 'wrong' && plWrongPile === index}
										data-index={index}
										type="button"
										disabled={plBusy}
										aria-label={`Basket with ${plCurrent.counts[index]} fruit`}
										onclick={() => plBasketClick(index)}
									>
										<span class="pl-basket-fruits" aria-hidden="true">
											{#each range(plCurrent.counts[index]) as i (i)}
												<span class="pl-basket-fruit">
													<FruitArt fruit={plCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
										<span class="pl-basket-base" aria-hidden="true"></span>
									</button>
								{/each}
							</div>
							<span class="pl-cart-base" aria-hidden="true"></span>
							<span class="pl-wheel w1" aria-hidden="true"></span>
							<span class="pl-wheel w2" aria-hidden="true"></span>
						</div>
					</div>
					<p
						class="feedback pl-feedback"
						class:good={plFeedback === 'correct'}
						class:retry={plFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if plFeedback === 'correct'}{m.correctTap()}{:else if plFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if bmDone}
					<div class="proto-done">
						<Confetti />
						<div class="bm-win-art" aria-hidden="true">
							<span class="bm-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bm-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('C').doneTitle}</h2>
						<p>{iterationConfig('C').doneSubtitle}</p>
						<div class="bm-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bmStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bmBoard + 1} of {TOTAL_DEMO_BOARDS} · {bmCurrent.label}</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{iterationConfig('C').subtitle}</p>
					<p class="bm-helper" class:good={bmFilledCount === 3}>{bmHelper}</p>
					<div class="bm-pips" aria-hidden="true">
						{#each bmPips as done, index (index)}
							<span class="bm-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bm-stage" data-feedback={bmFeedback ?? ''} data-board={bmBoard + 1}>
						<span class="bm-sky" aria-hidden="true"></span>
						<span class="bm-sun" aria-hidden="true"></span>
						<span class="bm-cloud c1" aria-hidden="true"></span>
						<span class="bm-cloud c2" aria-hidden="true"></span>
						<span class="bm-hill back" aria-hidden="true"></span>
						<span class="bm-hill front" aria-hidden="true"></span>
						<span class="bm-grass" aria-hidden="true"></span>
						<span class="bm-awning" aria-hidden="true"></span>
						<span class="bm-sign" aria-hidden="true">fewest → most</span>
						<div
							class="bm-bunny"
							class:hop={bmFeedback === 'correct'}
							class:oops={bmFeedback === 'wrong'}
						>
							<span class="bm-bunny-face"><BunnyFace emotion="happy" /></span>
							<span class="bm-bunny-tag">Bunny</span>
						</div>
						{#if bmFilledCount === 3 && bmFeedback === 'correct'}
							<span class="bm-ribbon" aria-hidden="true"><span>small → big</span></span>
						{/if}
						<span class="bm-counter" aria-hidden="true"></span>
						<div class="bm-shelf-row">
							{#each RANKS as shelf (shelf)}
								{@const pile = bmShelves[shelf - 1]}
								<div class="bm-step" data-shelf={shelf}>
									<button
										class="bm-shelf"
										class:filled={pile !== null}
										class:picked={bmPickedShelf === shelf}
										class:hot={bmDragActive && bmHoverShelf === shelf}
										class:wrong={bmFeedback === 'wrong' && bmWrongShelf === shelf}
										class:correct={bmFeedback === 'correct' && bmLastShelf === shelf}
										data-shelf={shelf}
										type="button"
										disabled={pile !== null || bmBusy}
										aria-label={`Shelf ${shelf}`}
										aria-pressed={bmPickedShelf === shelf}
										onclick={() => bmShelfClick(shelf)}
									>
										<span class="bm-plaque" aria-hidden="true">
											<b>{shelf}</b>
											<span class="bm-dots">
												{#each range(shelf) as dot (dot)}<i></i>{/each}
											</span>
										</span>
										{#if pile !== null}
											<span class="bm-shelf-basket" aria-hidden="true">
												{#each range(bmCurrent.counts[pile]) as i (i)}
													<span class="bm-shelf-fruit">
														<FruitArt fruit={bmCurrent.fruit} {i} />
													</span>
												{/each}
											</span>
										{:else}
											<span class="bm-shelf-ghost" aria-hidden="true"></span>
										{/if}
										{#if pile !== null && bmFeedback === 'correct' && bmLastShelf === shelf}
											<span class="bm-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="bm-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
									<span class="bm-block" aria-hidden="true"></span>
								</div>
							{/each}
						</div>
						<span class="bm-table" aria-hidden="true"></span>
						<div class="bm-baskets-row" role="group" aria-label="Fruit baskets">
							{#each bmWaiting as index (index)}
								<button
									class="bm-basket"
									class:dim={bmDragActive && bmDragPile === index}
									class:wrong={bmFeedback === 'wrong' && bmWrongPile === index}
									data-index={index}
									type="button"
									disabled={bmBusy}
									aria-label={`Basket with ${bmCurrent.counts[index]} fruit`}
									onpointerdown={(event) => bmDown(event, index)}
									onclick={() => bmBasketClick(index)}
								>
									<span class="bm-basket-fruits" aria-hidden="true">
										{#each range(bmCurrent.counts[index]) as i (i)}
											<span class="bm-basket-fruit"><FruitArt fruit={bmCurrent.fruit} {i} /></span>
										{/each}
									</span>
									<span class="bm-basket-base" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback bm-feedback"
						class:good={bmFeedback === 'correct'}
						class:retry={bmFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bmFeedback === 'correct'}{m.correctTap()}{:else if bmFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Groups</dt>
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

	<section class="proto-tray" aria-label="Fruits in Small to big">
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

{#if iteration === 'A' && go2Ghost && go2DragActive && go2DragPile !== null}
	<span class="go2-ghost" style={`left:${go2Ghost.x}px; top:${go2Ghost.y}px;`} aria-hidden="true">
		{#each range(go2Current.counts[go2DragPile]) as i (i)}
			<span class="go2-ghost-fruit"><FruitArt fruit={go2Current.fruit} {i} /></span>
		{/each}
	</span>
{/if}
{#if iteration === 'C' && bmGhost && bmDragActive && bmDragPile !== null}
	<span class="bm-ghost" style={`left:${bmGhost.x}px; top:${bmGhost.y}px;`} aria-hidden="true">
		{#each range(bmCurrent.counts[bmDragPile]) as i (i)}
			<span class="bm-ghost-fruit"><FruitArt fruit={bmCurrent.fruit} {i} /></span>
		{/each}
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
	onpointermove={(event) => {
		go2Move(event);
		bmMove(event);
	}}
	onpointerup={(event) => {
		go2Up(event);
		bmUp(event);
	}}
	onpointercancel={(event) => {
		go2Cancel(event);
		bmCancel(event);
	}}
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

	.go2-win-art,
	.pl-win-art,
	.bm-win-art {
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

	.go2-win-cue,
	.pl-win-cue,
	.bm-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.go2-win-cue :global(svg),
	.pl-win-cue :global(svg),
	.bm-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go2-win-stars,
	.pl-win-stars,
	.bm-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.go2-win-stars span:nth-child(2),
	.pl-win-stars span:nth-child(2),
	.bm-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, sparks, ribbons ─────────────────────────────── */
	.go2-helper,
	.pl-helper,
	.bm-helper {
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

	.go2-helper.good,
	.pl-helper.good,
	.bm-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.go2-pips,
	.pl-pips,
	.bm-pips {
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

	.go2-pip,
	.pl-pip,
	.bm-pip {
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

	.go2-pip.full,
	.pl-pip.full,
	.bm-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.go2-pip.full::before,
	.pl-pip.full::before,
	.bm-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.go2-spark,
	.pl-spark,
	.bm-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: r2-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.go2-spark:nth-child(even),
	.pl-spark:nth-child(even),
	.bm-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.go2-spark:nth-child(3n),
	.pl-spark:nth-child(3n),
	.bm-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.go2-ribbon,
	.pl-ribbon,
	.bm-ribbon {
		position: absolute;
		left: 50%;
		top: 0.85rem;
		z-index: 9;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.26rem 1.05rem;
		border-radius: 0.55rem;
		border: 2px solid #b9761c;
		background: linear-gradient(180deg, #ffe08a, #ffc44d);
		color: #6b3d0a;
		font-size: 0.8rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #b9761c,
			0 0.42rem 0.7rem rgba(90, 55, 20, 0.22);
		pointer-events: none;
		transform: translateX(-50%);
	}

	.go2-ribbon {
		animation: r2a-ribbon-unfurl 440ms ease both;
	}

	.pl-ribbon {
		top: 1.05rem;
		animation: r2b-ribbon-unfurl 440ms ease both;
	}

	.bm-ribbon {
		top: 2.65rem;
		animation: r2c-ribbon-unfurl 440ms ease both;
	}

	.go2-ghost,
	.bm-ghost {
		position: fixed;
		z-index: 96;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 3.7rem;
		min-height: 3.3rem;
		padding: 0.3rem;
		border-radius: 0.85rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.3rem 0.45rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-3deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.go2-ghost-fruit,
	.bm-ghost-fruit {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
	}

	.go2-ghost :global(svg),
	.bm-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.feedback {
		position: relative;
		z-index: 2;
	}

	/* ── A — Golden orchard sorting shed ───────────────────────────────────── */
	.go2-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.8rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff0d2;
	}

	.go2-wall {
		position: absolute;
		inset: 0 0 28% 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(214, 164, 96, 0.22) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fff6e2 0%, #ffe8c2 100%);
		pointer-events: none;
		z-index: 0;
	}

	.go2-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 32%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f1d19a, #d9ae6e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		z-index: 0;
		pointer-events: none;
	}

	.go2-window {
		position: absolute;
		left: 4%;
		top: 2.6rem;
		width: 7.4rem;
		height: 5.1rem;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 3px #fff8ea,
			0 0.22rem 0 rgba(90, 55, 20, 0.18);
		z-index: 1;
		box-sizing: border-box;
	}

	.go2-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe6fb, #fff4d6);
	}

	.go2-window-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.45rem;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 226, 130, 0.45),
			0 0 0 0.55rem rgba(255, 226, 130, 0.2);
	}

	.go2-window-cloud {
		position: absolute;
		width: 2rem;
		height: 0.78rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.62rem 0.1rem 0 -0.05rem #ffffff,
			-0.5rem 0.12rem 0 -0.12rem #ffffff;
		animation: r2a-cloud-drift 9s ease-in-out infinite alternate;
	}

	.go2-window-cloud.c1 {
		left: 0.55rem;
		top: 1.15rem;
	}

	.go2-window-cloud.c2 {
		right: 1.9rem;
		top: 2.75rem;
		width: 1.6rem;
		height: 0.64rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.go2-window-tree {
		position: absolute;
		bottom: -0.25rem;
		width: 1.55rem;
		height: 2.1rem;
		border-radius: 50% 50% 0.35rem 0.35rem;
		background: radial-gradient(circle at 50% 35%, #8ed27a 0 48%, #5aa64e 50%);
		border-bottom: 0.5rem solid #8f5a2b;
		box-sizing: border-box;
	}

	.go2-window-tree.t1 {
		left: 0.65rem;
	}

	.go2-window-tree.t2 {
		left: 2.55rem;
		width: 1.25rem;
		height: 1.7rem;
	}

	.go2-window-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 47%, #fff8ea 47% 53%, transparent 53%),
			linear-gradient(0deg, transparent 47%, #fff8ea 47% 53%, transparent 53%);
		opacity: 0.92;
	}

	.go2-bunting {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0.35rem;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		border-top: 2px solid #b98250;
		padding-top: 0.1rem;
		pointer-events: none;
	}

	.go2-flag {
		width: 0;
		height: 0;
		border-left: 0.42rem solid transparent;
		border-right: 0.42rem solid transparent;
		border-top: 0.72rem solid #f5a623;
		filter: drop-shadow(0 0.06rem 0 rgba(90, 55, 20, 0.2));
	}

	.go2-flag:nth-child(3n + 2) {
		border-top-color: #f28a7a;
	}

	.go2-flag:nth-child(3n) {
		border-top-color: #7ec8e8;
	}

	.go2-lantern {
		position: absolute;
		top: 0.45rem;
		width: 0.9rem;
		height: 1.15rem;
		border-radius: 45% 45% 40% 40%;
		background: radial-gradient(circle at 45% 40%, #fff6c8 0 28%, #ffc44d 62%, #e29a2e 100%);
		border: 2px solid #b9761c;
		box-shadow:
			0 0 0 0.28rem rgba(255, 214, 110, 0.32),
			0 0.55rem 0.7rem rgba(255, 190, 70, 0.35);
		transform-origin: 50% -0.4rem;
		animation: r2a-lantern-swing 3.6s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.go2-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.9rem;
		background: #b9761c;
		transform: translateX(-50%);
	}

	.go2-lantern.l0 {
		left: 6.8rem;
	}

	.go2-lantern.l1 {
		left: 12.5rem;
		top: 0.6rem;
		animation-delay: 0.7s;
	}

	.go2-lantern.l2 {
		right: 2.2rem;
		top: 0.55rem;
		animation-delay: 1.3s;
	}

	.go2-table {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3%;
		height: 29%;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 2.2rem
			),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.25rem 0.7rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.go2-shelf-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		margin-top: 4.3rem;
	}

	.go2-step {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6rem;
	}

	.go2-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.5rem;
		padding: 0.15rem;
		border-radius: 0.8rem;
		border: 2.5px dashed #dec59f;
		background: rgba(255, 250, 240, 0.7);
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.go2-slot:disabled {
		cursor: default;
	}

	.go2-slot.ready {
		border-color: #efb54a;
		background: #fff6e2;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.2);
		animation: r2a-ready-pulse 1.2s ease-in-out infinite;
	}

	.go2-slot.hot {
		transform: translateY(-0.18rem) scale(1.04);
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.24rem rgba(245, 166, 35, 0.34);
	}

	.go2-slot.filled {
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.13rem,
				transparent 0.13rem 1.5rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(90, 55, 20, 0.22);
	}

	.go2-slot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: r2-shake 420ms ease;
	}

	.go2-slot.correct {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: r2-good-hop 420ms ease;
	}

	.go2-slot.filled.correct {
		background: #eef9ea;
	}

	.go2-plaque {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		transform: translateX(-50%);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffaf0;
		color: #ffffff;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.25);
		line-height: 1;
		transition: background 150ms ease;
	}

	.go2-plaque b {
		font-size: 0.8rem;
		font-weight: 900;
	}

	.go2-dots {
		display: flex;
		gap: 0.1rem;
	}

	.go2-dots i {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff7e0;
	}

	.go2-slot.filled .go2-plaque {
		background: #4f9f4a;
	}

	.go2-slot.wrong .go2-plaque {
		background: #e4574f;
	}

	.go2-slot-basket {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.03rem;
		width: 4.85rem;
	}

	.go2-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.24rem;
		height: 1.24rem;
	}

	.go2-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go2-slot-ghost {
		width: 3.5rem;
		height: 2.5rem;
		border-radius: 0.45rem 0.45rem 1rem 1rem;
		border: 2.5px dashed #d9bf98;
		background: rgba(255, 255, 255, 0.28);
		box-sizing: border-box;
	}

	.go2-slot.ready .go2-slot-ghost {
		border-color: #e2a742;
	}

	.go2-block {
		width: 100%;
		height: 1.05rem;
		margin-top: -0.12rem;
		border: 3px solid #8f5a2b;
		border-top: 0;
		border-radius: 0 0 0.6rem 0.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 1.9rem
			),
			linear-gradient(180deg, #dc9c56, #a66f38);
		box-shadow: 0 0.22rem 0 rgba(60, 40, 20, 0.22);
		box-sizing: border-box;
	}

	.go2-step[data-rank='2'] .go2-block {
		height: 2.65rem;
	}

	.go2-step[data-rank='3'] .go2-block {
		height: 4.25rem;
	}

	.go2-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.go2-piles-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1rem;
		width: 100%;
		min-height: 6.2rem;
		margin-top: auto;
		padding-bottom: 0.25rem;
		box-sizing: border-box;
	}

	.go2-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6.2rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.go2-basket:disabled {
		cursor: default;
	}

	.go2-basket-handle {
		position: absolute;
		left: 50%;
		bottom: 2.75rem;
		width: 3.4rem;
		height: 1.7rem;
		border-radius: 1.7rem 1.7rem 0 0;
		border: 0.32rem solid #a66f38;
		border-bottom: 0;
		transform: translateX(-50%);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.go2-basket-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 5rem;
		min-height: 2.85rem;
		padding: 0.25rem 0.15rem;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		border: 2.5px solid transparent;
		background: rgba(255, 250, 240, 0.45);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.go2-basket-fruit {
		display: grid;
		place-items: center;
		width: 1.32rem;
		height: 1.32rem;
	}

	.go2-basket-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go2-basket-base {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.35rem;
		height: 1.55rem;
		margin-top: -0.22rem;
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.28) 0 0.13rem,
				transparent 0.13rem 0.5rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.go2-basket.selected {
		transform: translateY(-0.2rem);
	}

	.go2-basket.selected .go2-basket-fruits {
		border-color: #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.34);
	}

	.go2-basket.selected .go2-basket-handle {
		border-color: #f5a623;
	}

	.go2-basket:hover:not(:disabled) .go2-basket-base {
		border-color: #f5a623;
	}

	.go2-basket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.go2-basket.dim {
		opacity: 0.28;
	}

	.go2-basket.wrong .go2-basket-base {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.go2-basket.wrong {
		animation: r2-shake 420ms ease;
	}

	/* ── B — Orchard pulley shelves ────────────────────────────────────────── */
	.pl-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.6rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #d6e2c4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #d9f0fb;
	}

	.pl-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #b8e4fb 0%, #fdf6df 96%);
		pointer-events: none;
		z-index: 0;
	}

	.pl-sun {
		position: absolute;
		right: 1.2rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 226, 130, 0.4),
			0 0 0 0.9rem rgba(255, 226, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.pl-cloud {
		position: absolute;
		width: 3rem;
		height: 1.18rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.92rem 0.14rem 0 -0.08rem #ffffff,
			-0.72rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: r2-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.pl-cloud.c1 {
		left: 39%;
		top: 1rem;
	}

	.pl-cloud.c2 {
		right: 5.6rem;
		top: 1.9rem;
		width: 2.3rem;
		height: 0.92rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.pl-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.pl-hill.back {
		top: 28%;
		height: 26%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.pl-hill.front {
		top: 34%;
		height: 23%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.pl-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 50%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.pl-tree {
		position: absolute;
		left: -1.4rem;
		bottom: 1.2rem;
		width: 12.5rem;
		height: 22rem;
		z-index: 1;
		pointer-events: none;
	}

	.pl-trunk {
		position: absolute;
		left: 4.7rem;
		bottom: 0;
		width: 2.5rem;
		height: 16rem;
		border-radius: 1rem 1rem 0.4rem 0.4rem;
		background: linear-gradient(90deg, #9b6a3f, #c98d55 45%, #8b5a32);
		box-shadow: inset 0.25rem 0 0 rgba(255, 225, 180, 0.2);
	}

	.pl-canopy {
		position: absolute;
		border-radius: 50%;
		box-shadow: inset 0 -0.35rem 0 rgba(50, 110, 40, 0.18);
	}

	.pl-canopy.c1 {
		left: 1.2rem;
		top: 0.8rem;
		width: 7rem;
		height: 6.2rem;
		background: #6fbb60;
	}

	.pl-canopy.c2 {
		left: 5.6rem;
		top: 3.6rem;
		width: 6.3rem;
		height: 5.4rem;
		background: #7fc76c;
	}

	.pl-canopy.c3 {
		left: 4.2rem;
		top: 1.9rem;
		width: 5.2rem;
		height: 4.6rem;
		background: #8fd47c;
	}

	.pl-tree-apple {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: 0 0 0 1.5px rgba(255, 250, 240, 0.8);
	}

	.pl-tree-apple.a1 {
		left: 2.6rem;
		top: 3rem;
	}

	.pl-tree-apple.a2 {
		left: 5.2rem;
		top: 2.2rem;
	}

	.pl-tree-apple.a3 {
		left: 7.6rem;
		top: 5rem;
	}

	.pl-tree-apple.a4 {
		left: 4.4rem;
		top: 5.4rem;
	}

	.pl-leaf {
		position: absolute;
		width: 1.15rem;
		height: 0.58rem;
		border-radius: 0 100% 0 100%;
		background: linear-gradient(135deg, #8fd47c, #5aa64e);
		transform-origin: 0 50%;
		animation: r2b-leaf-sway 3.4s ease-in-out infinite alternate;
		z-index: 3;
		pointer-events: none;
	}

	.pl-leaf.l1 {
		left: 10.5rem;
		top: 3.35rem;
	}

	.pl-leaf.l2 {
		right: 1.7rem;
		top: 3.35rem;
		transform: scaleX(-1);
		animation-delay: 0.8s;
	}

	.pl-leaf.l3 {
		right: 4.2rem;
		top: 2.6rem;
		animation-delay: 1.4s;
	}

	.pl-branch {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 3.1rem;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #bd8753, #8b5a2e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 230, 190, 0.35),
			0 0.22rem 0.4rem rgba(60, 45, 20, 0.2);
		z-index: 3;
		pointer-events: none;
	}

	.pl-ribbon {
		z-index: 9;
	}

	.pl-shelves {
		position: relative;
		z-index: 4;
		width: 100%;
		max-width: 30rem;
		height: 13.2rem;
		margin-top: 3.7rem;
	}

	.pl-hang {
		position: absolute;
		top: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6rem;
		transform: translateX(-50%);
	}

	.pl-hang[data-shelf='1'] {
		left: 22%;
	}

	.pl-hang[data-shelf='2'] {
		left: 50%;
	}

	.pl-hang[data-shelf='3'] {
		left: 78%;
	}

	.pl-hang.latest {
		animation: r2b-sway 620ms ease;
	}

	.pl-rope {
		display: block;
		width: 3.8rem;
		background: linear-gradient(
			90deg,
			#c19a62 0 0.17rem,
			transparent 0.17rem calc(100% - 0.17rem),
			#c19a62 calc(100% - 0.17rem)
		);
	}

	.pl-hang[data-shelf='1'] .pl-rope {
		height: 7.2rem;
	}

	.pl-hang[data-shelf='2'] .pl-rope {
		height: 4.8rem;
	}

	.pl-hang[data-shelf='3'] .pl-rope {
		height: 2.4rem;
	}

	.pl-shelf-box {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.9rem;
		height: 6rem;
		border-radius: 0.8rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.13rem,
				transparent 0.13rem 1.45rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.5),
			0 0.24rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.pl-shelf-box.correct {
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 155, 85, 0.14) 0 0.13rem,
				transparent 0.13rem 1.45rem
			),
			linear-gradient(180deg, #e3f4d8, #bfe3aa);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.5),
			0 0 0 0.24rem rgba(111, 191, 115, 0.38),
			0 0.24rem 0 #4f9f4a;
		animation: r2b-box-pop 460ms ease;
	}

	.pl-plaque {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		transform: translateX(-50%);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.26rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffaf0;
		color: #ffffff;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.25);
		line-height: 1;
		transition: background 150ms ease;
	}

	.pl-plaque b {
		font-size: 0.8rem;
		font-weight: 900;
	}

	.pl-dots {
		display: flex;
		gap: 0.1rem;
	}

	.pl-dots i {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff7e0;
	}

	.pl-shelf-box.correct .pl-plaque {
		background: #4f9f4a;
	}

	.pl-shelf-empty {
		width: 4.1rem;
		height: 2.55rem;
		border-radius: 0.45rem 0.45rem 1rem 1rem;
		border: 2.5px dashed rgba(255, 250, 240, 0.85);
		background: rgba(255, 250, 240, 0.22);
		box-sizing: border-box;
	}

	.pl-shelf-basket {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.01rem;
		width: 4.5rem;
	}

	.pl-shelf-fruit {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
	}

	.pl-shelf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.pl-cart {
		position: relative;
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: min(100%, 22rem);
		margin-top: 0.35rem;
	}

	.pl-baskets {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.55rem;
		min-height: 5.1rem;
	}

	.pl-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 5.2rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.pl-basket:disabled {
		cursor: default;
	}

	.pl-basket-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.03rem;
		width: 4.3rem;
		min-height: 2.55rem;
		padding: 0.22rem 0.1rem;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		border: 2.5px solid transparent;
		background: rgba(255, 250, 240, 0.58);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.pl-basket-fruit {
		display: grid;
		place-items: center;
		width: 1.1rem;
		height: 1.1rem;
	}

	.pl-basket-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pl-basket-base {
		position: relative;
		z-index: 1;
		display: block;
		width: 4.85rem;
		height: 1.38rem;
		margin-top: -0.2rem;
		border-radius: 0.35rem 0.35rem 0.95rem 0.95rem;
		border: 2.5px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.28) 0 0.12rem,
				transparent 0.12rem 0.48rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.18rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.pl-basket:hover:not(:disabled) .pl-basket-base {
		border-color: #f5a623;
	}

	.pl-basket:hover:not(:disabled) .pl-basket-fruits {
		border-color: #f5a623;
		background: #fff7e6;
	}

	.pl-basket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.pl-basket.wrong .pl-basket-base {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.pl-basket.wrong .pl-basket-fruits {
		border-color: #e4574f;
		background: #ffe9e7;
	}

	.pl-basket.wrong {
		animation: r2-shake 420ms ease;
	}

	.pl-cart-base {
		position: relative;
		z-index: 1;
		display: block;
		width: 100%;
		height: 1.5rem;
		margin-top: -0.35rem;
		border-radius: 0.6rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.25) 0 0.14rem,
				transparent 0.14rem 0.9rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.pl-wheel {
		position: absolute;
		bottom: 0.12rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3d6 0 22%, #6b5a4a 24% 58%, #3f342b 60%);
		border: 3px solid #3a2f26;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 3;
	}

	.pl-wheel.w1 {
		left: 1.1rem;
	}

	.pl-wheel.w2 {
		right: 1.1rem;
	}

	/* ── C — Bunny's market shelves ────────────────────────────────────────── */
	.bm-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.bm-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #bfe7fd 0%, #fff8e6 95%);
		pointer-events: none;
		z-index: 0;
	}

	.bm-sun {
		position: absolute;
		right: 1.3rem;
		top: 2.7rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.38rem rgba(255, 226, 130, 0.4),
			0 0 0 0.8rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.bm-cloud {
		position: absolute;
		width: 2.7rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.82rem 0.12rem 0 -0.08rem #ffffff,
			-0.65rem 0.16rem 0 -0.16rem #ffffff;
		opacity: 0.92;
		animation: r2-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bm-cloud.c1 {
		left: 1.1rem;
		top: 3.1rem;
	}

	.bm-cloud.c2 {
		right: 5.4rem;
		top: 3.9rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.bm-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.bm-hill.back {
		top: 30%;
		height: 23%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.bm-hill.front {
		top: 36%;
		height: 20%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.bm-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.bm-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 2rem;
		background: repeating-linear-gradient(90deg, #f28a7a 0 2.5rem, #fff7ea 2.5rem 5rem);
		box-shadow: 0 0.18rem 0 #c9574e;
		z-index: 5;
		pointer-events: none;
	}

	.bm-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.55rem;
		background: radial-gradient(circle at 1.25rem 0, #f28a7a 0 1.05rem, transparent 1.1rem) 0 0 /
			5rem 0.55rem repeat-x;
	}

	.bm-sign {
		position: absolute;
		left: 0.85rem;
		top: 2.9rem;
		z-index: 4;
		padding: 0.24rem 0.6rem;
		border-radius: 0.55rem;
		border: 2px solid #a66f38;
		background: linear-gradient(180deg, #fff7e4, #f6dfb4);
		color: #7a4a12;
		font-size: 0.64rem;
		font-weight: 900;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		box-shadow: 0 0.16rem 0 rgba(90, 55, 20, 0.22);
		transform: rotate(-2deg);
		pointer-events: none;
	}

	.bm-bunny {
		position: absolute;
		right: 1.3rem;
		top: 2.75rem;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		pointer-events: none;
		transform-origin: 50% 100%;
	}

	.bm-bunny-face {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.24));
	}

	.bm-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bm-bunny-tag {
		margin-top: -0.2rem;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px solid #e2c79b;
		color: #6b4726;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.bm-bunny.hop {
		animation: r2c-bunny-hop 560ms ease;
	}

	.bm-bunny.oops {
		animation: r2c-bunny-oops 420ms ease;
	}

	.bm-counter {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3%;
		height: 29%;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 2.2rem
			),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.25rem 0.7rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.bm-shelf-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.6rem;
		margin-top: 5.6rem;
	}

	.bm-step {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 5.9rem;
	}

	.bm-shelf {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.4rem;
		padding: 0.15rem;
		border-radius: 0.8rem;
		border: 2.5px dashed #dec59f;
		background: rgba(255, 250, 240, 0.7);
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.bm-shelf:disabled {
		cursor: default;
	}

	.bm-shelf.picked {
		transform: translateY(-0.18rem) scale(1.04);
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.26rem rgba(245, 166, 35, 0.36);
		animation: r2c-pick-pulse 1.1s ease-in-out infinite;
	}

	.bm-shelf.picked .bm-shelf-ghost {
		border-color: #e2a742;
		background: rgba(255, 236, 190, 0.55);
	}

	.bm-shelf.hot {
		transform: translateY(-0.18rem) scale(1.04);
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.26rem rgba(245, 166, 35, 0.4);
	}

	.bm-shelf.filled {
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.13rem,
				transparent 0.13rem 1.5rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(90, 55, 20, 0.22);
	}

	.bm-shelf.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: r2-shake 420ms ease;
	}

	.bm-shelf.correct {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: r2-good-hop 420ms ease;
	}

	.bm-shelf.filled.correct {
		background: #eef9ea;
	}

	.bm-plaque {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		transform: translateX(-50%);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 0.26rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffaf0;
		color: #ffffff;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.25);
		line-height: 1;
		transition: background 150ms ease;
	}

	.bm-plaque b {
		font-size: 0.8rem;
		font-weight: 900;
	}

	.bm-dots {
		display: flex;
		gap: 0.1rem;
	}

	.bm-dots i {
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #fff7e0;
	}

	.bm-shelf.filled .bm-plaque {
		background: #4f9f4a;
	}

	.bm-shelf.wrong .bm-plaque {
		background: #e4574f;
	}

	.bm-shelf-ghost {
		width: 3.5rem;
		height: 2.45rem;
		border-radius: 0.45rem 0.45rem 1rem 1rem;
		border: 2.5px dashed #d9bf98;
		background: rgba(255, 255, 255, 0.28);
		box-sizing: border-box;
	}

	.bm-shelf-basket {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.03rem;
		width: 4.7rem;
	}

	.bm-shelf-fruit {
		display: grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
	}

	.bm-shelf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bm-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bm-block {
		width: 100%;
		height: 1.05rem;
		margin-top: -0.12rem;
		border: 3px solid #8f5a2b;
		border-top: 0;
		border-radius: 0 0 0.6rem 0.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 1.9rem
			),
			linear-gradient(180deg, #dc9c56, #a66f38);
		box-shadow: 0 0.22rem 0 rgba(60, 40, 20, 0.22);
		box-sizing: border-box;
	}

	.bm-step[data-shelf='2'] .bm-block {
		height: 2.55rem;
	}

	.bm-step[data-shelf='3'] .bm-block {
		height: 4.1rem;
	}

	.bm-table {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 3%;
		height: 25%;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 2.2rem
			),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.25rem 0.7rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.bm-baskets-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.85rem;
		width: 100%;
		min-height: 6.1rem;
		margin-top: auto;
		padding-bottom: 1.1rem;
		box-sizing: border-box;
	}

	.bm-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.bm-basket:disabled {
		cursor: default;
	}

	.bm-basket-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 4.95rem;
		min-height: 2.85rem;
		padding: 0.25rem 0.15rem;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		border: 2.5px solid transparent;
		background: rgba(255, 250, 240, 0.5);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.bm-basket-fruit {
		display: grid;
		place-items: center;
		width: 1.28rem;
		height: 1.28rem;
	}

	.bm-basket-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bm-basket-base {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.3rem;
		height: 1.5rem;
		margin-top: -0.22rem;
		border-radius: 0.35rem 0.35rem 1rem 1rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.28) 0 0.13rem,
				transparent 0.13rem 0.5rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.bm-basket:hover:not(:disabled) .bm-basket-base {
		border-color: #f5a623;
	}

	.bm-basket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.bm-basket.dim {
		opacity: 0.28;
	}

	.bm-basket.wrong .bm-basket-base {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.bm-basket.wrong {
		animation: r2-shake 420ms ease;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes r2-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes r2-spark {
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

	@keyframes r2-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes r2-shake {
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

	@keyframes r2a-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes r2a-lantern-swing {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes r2a-ready-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.42);
		}
	}

	@keyframes r2a-ribbon-unfurl {
		from {
			opacity: 0;
			transform: translateX(-50%) scaleX(0.2) translateY(-0.3rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scaleX(1) translateY(0);
		}
	}

	@keyframes r2b-leaf-sway {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(8deg);
		}
	}

	@keyframes r2b-ribbon-unfurl {
		from {
			opacity: 0;
			transform: translateX(-50%) scaleX(0.2) translateY(-0.3rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scaleX(1) translateY(0);
		}
	}

	@keyframes r2b-sway {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		30% {
			transform: translateX(-50%) rotate(-3.5deg);
		}
		65% {
			transform: translateX(-50%) rotate(2.8deg);
		}
	}

	@keyframes r2b-box-pop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.2rem) scale(1.05);
		}
	}

	@keyframes r2c-ribbon-unfurl {
		from {
			opacity: 0;
			transform: translateX(-50%) scaleX(0.2) translateY(-0.3rem);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) scaleX(1) translateY(0);
		}
	}

	@keyframes r2c-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) rotate(-6deg) scale(1.1);
		}
		65% {
			transform: translateY(-0.25rem) rotate(5deg) scale(1.05);
		}
	}

	@keyframes r2c-bunny-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(0.12rem) rotate(-5deg);
		}
		55% {
			transform: translateY(0.12rem) rotate(5deg);
		}
		80% {
			transform: translateY(0.05rem) rotate(-2deg);
		}
	}

	@keyframes r2c-pick-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.28);
		}
		50% {
			box-shadow: 0 0 0 0.4rem rgba(245, 166, 35, 0.48);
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
		min-width: 15rem;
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
			min-width: 12.4rem;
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
		.go2-helper,
		.pl-helper,
		.bm-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.go2-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.go2-window {
			left: 2%;
			top: 2.3rem;
			width: 5.2rem;
			height: 3.7rem;
			border-width: 2.5px;
		}
		.go2-window-sun {
			right: 0.35rem;
			top: 0.3rem;
			width: 1.05rem;
			height: 1.05rem;
		}
		.go2-window-cloud {
			width: 1.4rem;
			height: 0.55rem;
		}
		.go2-window-cloud.c1 {
			left: 0.35rem;
			top: 0.8rem;
		}
		.go2-window-cloud.c2 {
			right: 1.3rem;
			top: 1.85rem;
			width: 1.1rem;
			height: 0.44rem;
		}
		.go2-window-tree {
			width: 1.1rem;
			height: 1.5rem;
			border-bottom-width: 0.35rem;
		}
		.go2-window-tree.t1 {
			left: 0.45rem;
		}
		.go2-window-tree.t2 {
			left: 1.75rem;
			width: 0.9rem;
			height: 1.25rem;
		}
		.go2-lantern {
			width: 0.72rem;
			height: 0.92rem;
			top: 0.35rem;
		}
		.go2-lantern.l0 {
			left: 5.7rem;
		}
		.go2-lantern.l1 {
			left: 9.6rem;
		}
		.go2-lantern.l2 {
			right: 1.2rem;
		}
		.go2-shelf-row {
			gap: 0.25rem;
			margin-top: 4.1rem;
		}
		.go2-step {
			width: 5.08rem;
		}
		.go2-slot {
			height: 4.9rem;
			border-radius: 0.65rem;
			border-width: 2px;
		}
		.go2-slot-basket {
			width: 4.1rem;
			gap: 0.02rem;
		}
		.go2-slot-fruit {
			width: 1.08rem;
			height: 1.08rem;
		}
		.go2-slot-ghost {
			width: 2.9rem;
			height: 2rem;
		}
		.go2-plaque {
			top: -1.35rem;
			padding: 0.08rem 0.36rem;
			gap: 0.2rem;
		}
		.go2-plaque b {
			font-size: 0.72rem;
		}
		.go2-block {
			height: 0.82rem;
			border-width: 2.5px;
		}
		.go2-step[data-rank='2'] .go2-block {
			height: 2.1rem;
		}
		.go2-step[data-rank='3'] .go2-block {
			height: 3.4rem;
		}
		.go2-piles-row {
			gap: 0.4rem;
			min-height: 5.4rem;
		}
		.go2-basket {
			width: 5.35rem;
		}
		.go2-basket-handle {
			width: 3rem;
			height: 1.45rem;
			bottom: 2.45rem;
			border-width: 0.26rem;
		}
		.go2-basket-fruits {
			width: 4.55rem;
			min-height: 2.55rem;
			padding: 0.18rem 0.1rem;
			gap: 0.02rem;
		}
		.go2-basket-fruit {
			width: 1.16rem;
			height: 1.16rem;
		}
		.go2-basket-base {
			width: 4.85rem;
			height: 1.35rem;
			border-width: 2.5px;
		}
		.go2-ribbon,
		.pl-ribbon,
		.bm-ribbon {
			font-size: 0.68rem;
			padding: 0.2rem 0.72rem;
		}

		/* B mobile */
		.pl-stage {
			min-height: 28rem;
			padding: 0.6rem 0.2rem 0.5rem;
		}
		.pl-sun {
			right: 0.8rem;
			top: 0.65rem;
			width: 2rem;
			height: 2rem;
		}
		.pl-cloud.c1 {
			left: 38%;
			top: 0.8rem;
			width: 2.2rem;
			height: 0.88rem;
		}
		.pl-cloud.c2 {
			right: 3.8rem;
			top: 1.55rem;
			width: 1.8rem;
			height: 0.72rem;
		}
		.pl-tree {
			left: -2.5rem;
			bottom: 1rem;
			width: 10rem;
			height: 17rem;
		}
		.pl-trunk {
			left: 4.3rem;
			width: 2rem;
			height: 12.5rem;
		}
		.pl-canopy.c1 {
			left: 1.6rem;
			top: 0.5rem;
			width: 5.4rem;
			height: 4.8rem;
		}
		.pl-canopy.c2 {
			left: 4.9rem;
			top: 2.6rem;
			width: 4.8rem;
			height: 4.2rem;
		}
		.pl-canopy.c3 {
			left: 3.9rem;
			top: 1.4rem;
			width: 4rem;
			height: 3.6rem;
		}
		.pl-tree-apple {
			width: 0.55rem;
			height: 0.55rem;
		}
		.pl-tree-apple.a1 {
			left: 2.4rem;
			top: 2.3rem;
		}
		.pl-tree-apple.a2 {
			left: 4.4rem;
			top: 1.7rem;
		}
		.pl-tree-apple.a3 {
			left: 6.3rem;
			top: 3.6rem;
		}
		.pl-tree-apple.a4 {
			left: 3.8rem;
			top: 4rem;
		}
		.pl-leaf.l1 {
			left: 8rem;
			top: 3rem;
		}
		.pl-leaf.l2 {
			right: 1.1rem;
			top: 3rem;
		}
		.pl-leaf.l3 {
			right: 3.2rem;
			top: 2.35rem;
		}
		.pl-branch {
			top: 2.85rem;
			height: 0.9rem;
		}
		.pl-ribbon {
			top: 0.85rem;
		}
		.pl-shelves {
			height: 11.8rem;
			margin-top: 3.2rem;
		}
		.pl-hang {
			width: 5.3rem;
		}
		.pl-hang[data-shelf='1'] {
			left: 21%;
		}
		.pl-hang[data-shelf='2'] {
			left: 50%;
		}
		.pl-hang[data-shelf='3'] {
			left: 79%;
		}
		.pl-rope {
			width: 3.3rem;
		}
		.pl-hang[data-shelf='1'] .pl-rope {
			height: 6.4rem;
		}
		.pl-hang[data-shelf='2'] .pl-rope {
			height: 4.3rem;
		}
		.pl-hang[data-shelf='3'] .pl-rope {
			height: 2.2rem;
		}
		.pl-shelf-box {
			width: 5.1rem;
			height: 5.4rem;
			border-width: 2.5px;
		}
		.pl-shelf-empty {
			width: 3.4rem;
			height: 2.2rem;
		}
		.pl-shelf-basket {
			width: 4rem;
		}
		.pl-shelf-fruit {
			width: 0.9rem;
			height: 0.9rem;
		}
		.pl-plaque {
			top: -1.35rem;
			padding: 0.08rem 0.36rem;
		}
		.pl-plaque b {
			font-size: 0.72rem;
		}
		.pl-cart {
			width: min(100%, 20rem);
			margin-top: 0.2rem;
		}
		.pl-baskets {
			gap: 0.35rem;
			min-height: 4.7rem;
		}
		.pl-basket {
			width: 4.85rem;
		}
		.pl-basket-fruits {
			width: 4rem;
			min-height: 2.3rem;
			padding: 0.18rem 0.08rem;
		}
		.pl-basket-fruit {
			width: 1.02rem;
			height: 1.02rem;
		}
		.pl-basket-base {
			width: 4.55rem;
			height: 1.22rem;
			border-width: 2.5px;
		}
		.pl-cart-base {
			height: 1.35rem;
			border-width: 2.5px;
		}
		.pl-wheel {
			width: 1.32rem;
			height: 1.32rem;
			bottom: 0.1rem;
			border-width: 2.5px;
		}
		.pl-wheel.w1 {
			left: 0.9rem;
		}
		.pl-wheel.w2 {
			right: 0.9rem;
		}

		/* C mobile */
		.bm-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.bm-awning {
			height: 1.65rem;
			background: repeating-linear-gradient(90deg, #f28a7a 0 2rem, #fff7ea 2rem 4rem);
		}
		.bm-awning::after {
			height: 0.45rem;
			background-size: 4rem 0.45rem;
		}
		.bm-sign {
			left: 0.45rem;
			top: 2.35rem;
			font-size: 0.55rem;
			padding: 0.18rem 0.42rem;
		}
		.bm-bunny {
			right: 0.45rem;
			top: 2.2rem;
		}
		.bm-bunny-face {
			width: 3.2rem;
			height: 3.2rem;
		}
		.bm-bunny-tag {
			font-size: 0.52rem;
			padding: 0.04rem 0.32rem;
		}
		.bm-sun {
			right: 0.9rem;
			top: 2.4rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.bm-cloud.c1 {
			left: 0.7rem;
			top: 2.8rem;
			width: 1.9rem;
			height: 0.75rem;
		}
		.bm-cloud.c2 {
			right: 2.7rem;
			top: 3.4rem;
			width: 1.5rem;
			height: 0.6rem;
		}
		.bm-shelf-row {
			gap: 0.25rem;
			margin-top: 5.1rem;
		}
		.bm-step {
			width: 5.05rem;
		}
		.bm-shelf {
			height: 4.8rem;
			border-radius: 0.65rem;
			border-width: 2px;
		}
		.bm-shelf-ghost {
			width: 2.9rem;
			height: 2rem;
		}
		.bm-shelf-basket {
			width: 4.1rem;
		}
		.bm-shelf-fruit {
			width: 1.06rem;
			height: 1.06rem;
		}
		.bm-plaque {
			top: -1.35rem;
			padding: 0.08rem 0.36rem;
		}
		.bm-plaque b {
			font-size: 0.72rem;
		}
		.bm-block {
			height: 0.82rem;
			border-width: 2.5px;
		}
		.bm-step[data-shelf='2'] .bm-block {
			height: 2rem;
		}
		.bm-step[data-shelf='3'] .bm-block {
			height: 3.25rem;
		}
		.bm-baskets-row {
			gap: 0.35rem;
			min-height: 5.5rem;
			padding-bottom: 1rem;
		}
		.bm-basket {
			width: 5.3rem;
		}
		.bm-basket-fruits {
			width: 4.3rem;
			min-height: 2.45rem;
			padding: 0.18rem 0.1rem;
		}
		.bm-basket-fruit {
			width: 1.14rem;
			height: 1.14rem;
		}
		.bm-basket-base {
			width: 4.65rem;
			height: 1.3rem;
			border-width: 2.5px;
		}
		.bm-ribbon {
			top: 2.15rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.go2-pip,
		.pl-pip,
		.bm-pip,
		.go2-slot,
		.go2-plaque,
		.go2-basket,
		.go2-basket-fruits,
		.go2-basket-base,
		.pl-shelf-box,
		.pl-plaque,
		.pl-basket,
		.pl-basket-fruits,
		.pl-basket-base,
		.bm-shelf,
		.bm-plaque,
		.bm-basket,
		.bm-basket-fruits,
		.bm-basket-base {
			transition: none;
		}
		.go2-window-cloud,
		.go2-lantern,
		.go2-slot.ready,
		.go2-slot.wrong,
		.go2-slot.correct,
		.go2-basket.wrong,
		.go2-ribbon,
		.pl-cloud,
		.pl-leaf,
		.pl-hang.latest,
		.pl-shelf-box.correct,
		.pl-basket.wrong,
		.pl-ribbon,
		.bm-cloud,
		.bm-bunny.hop,
		.bm-bunny.oops,
		.bm-shelf.picked,
		.bm-shelf.wrong,
		.bm-shelf.correct,
		.bm-basket.wrong,
		.bm-ribbon {
			animation: none;
		}
		.go2-spark,
		.pl-spark,
		.bm-spark {
			animation: none;
		}
		.go2-burst,
		.pl-burst,
		.bm-burst {
			display: none;
		}
		.go2-ghost,
		.bm-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
