<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Small to big redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the shared realistic fruit.* (and face.happy bunny) stickers:
	 *   A Orchard sorting shelves — drag each fruit basket onto the numbered shelf for its size (or tap basket, then shelf).
	 *   B Bunny family picnic     — tap a fruit bowl, then the bunny it belongs to (or drag it over).
	 *   C Fruit train loading     — tap the fruit crates from fewest to most; each hops into the next numbered wagon.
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
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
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
	const ssTimers = makeTimers();
	const bpTimers = makeTimers();
	const ftTimers = makeTimers();
	let alive = true;

	function bunnyName(rank: number): string {
		return rank === 1 ? 'Tiny' : rank === 2 ? 'Middle' : 'Big';
	}
	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	// ── A — Orchard sorting shelves ─────────────────────────────────────────
	let ssBoard = $state(0);
	let ssPips = $state<boolean[]>([false, false, false]);
	let ssDone = $state(false);
	let ssSlots = $state<Array<number | null>>([null, null, null]);
	let ssSelPile = $state<number | null>(null);
	let ssFeedback = $state<'correct' | 'wrong' | null>(null);
	let ssWrongSlot = $state<number | null>(null);
	let ssWrongPile = $state<number | null>(null);
	let ssLastSlot = $state<number | null>(null);
	let ssMisses = $state(0);
	let ssDragPile = $state<number | null>(null);
	let ssDragActive = $state(false);
	let ssHoverSlot = $state<number | null>(null);
	let ssGhost = $state<{ x: number; y: number } | null>(null);
	let ssPointerId = -1;
	let ssStartX = 0;
	let ssStartY = 0;
	let ssMoved = false;
	let ssSuppressClick = false;

	const ssCurrent = $derived(DEMO_BOARDS[ssBoard] ?? DEMO_BOARDS[0]);
	const ssPlacedCount = $derived(ssSlots.filter((value) => value !== null).length);
	const ssWaiting = $derived([0, 1, 2].filter((index) => !ssSlots.includes(index)));
	const ssBusy = $derived(ssFeedback !== null);
	const ssHelper = $derived(
		ssPlacedCount === 3
			? 'All sorted! Shelf 1 has the fewest, shelf 3 the most.'
			: ssPlacedCount === 0
				? 'Put the fewest fruit on shelf 1, the middle pile on shelf 2 and the most on shelf 3.'
				: `${ssPlacedCount} sorted — place the next basket on the right shelf.`
	);

	function resetSsDrag(): void {
		ssPointerId = -1;
		ssMoved = false;
		ssDragActive = false;
		ssDragPile = null;
		ssHoverSlot = null;
		ssGhost = null;
	}
	function ssStart(): void {
		ssTimers.clear();
		ssBoard = 0;
		ssPips = [false, false, false];
		ssDone = false;
		ssSlots = [null, null, null];
		ssSelPile = null;
		ssFeedback = null;
		ssWrongSlot = null;
		ssWrongPile = null;
		ssLastSlot = null;
		ssMisses = 0;
		resetSsDrag();
	}
	function ssPileClick(index: number): void {
		if (ssSuppressClick) return;
		if (ssDone || ssBusy || ssSlots.includes(index)) return;
		ssSelPile = ssSelPile === index ? null : index;
	}
	function ssSlotClick(rank: number): void {
		if (ssDone || ssBusy || ssSlots[rank - 1] !== null) return;
		if (ssSelPile === null) return;
		ssAttempt(ssSelPile, rank);
	}
	function ssAttempt(pile: number, rank: number): void {
		if (ssDone || ssBusy || ssSlots.includes(pile) || ssSlots[rank - 1] !== null) return;
		resetSsDrag();
		if (pile === ssCurrent.order[rank - 1]) {
			const nextSlots = ssSlots.map((value, index) => (index === rank - 1 ? pile : value));
			ssSlots = nextSlots;
			ssSelPile = null;
			ssLastSlot = rank;
			ssWrongSlot = null;
			ssWrongPile = null;
			ssFeedback = 'correct';
			const placedNow = nextSlots.filter((value) => value !== null).length;
			const isLast = placedNow >= 3;
			ssTimers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					ssPips = ssPips.map((done, index) => (index === ssBoard ? true : done));
					ssFeedback = null;
					ssLastSlot = null;
					if (ssBoard + 1 >= DEMO_BOARDS.length) {
						ssDone = true;
					} else {
						ssBoard += 1;
						ssSlots = [null, null, null];
						ssSelPile = null;
						ssWrongSlot = null;
						ssWrongPile = null;
					}
				} else {
					ssFeedback = null;
					ssLastSlot = null;
				}
			});
		} else {
			ssFeedback = 'wrong';
			ssWrongSlot = rank;
			ssWrongPile = pile;
			ssSelPile = null;
			ssMisses += 1;
			ssTimers.later(WRONG_MS, () => {
				if (!alive) return;
				ssFeedback = null;
				ssWrongSlot = null;
				ssWrongPile = null;
			});
		}
	}
	function ssDown(event: PointerEvent, index: number): void {
		if (ssDone || ssFeedback !== null || ssSlots.includes(index)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		ssPointerId = event.pointerId;
		ssStartX = event.clientX;
		ssStartY = event.clientY;
		ssDragPile = index;
		ssMoved = false;
		ssDragActive = false;
		ssHoverSlot = null;
		ssGhost = null;
	}
	function ssMove(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId || ssDragPile === null) return;
		if (!ssMoved) {
			if (Math.hypot(event.clientX - ssStartX, event.clientY - ssStartY) < 8) return;
			ssMoved = true;
			ssDragActive = true;
		}
		ssGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const slotEl = under?.closest?.('.ss-slot:not(.filled)') as HTMLElement | null;
		ssHoverSlot = slotEl ? Number(slotEl.getAttribute('data-rank')) : null;
	}
	function ssUp(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId) return;
		const pile = ssDragPile;
		const wasMoved = ssMoved;
		const over = ssHoverSlot;
		resetSsDrag();
		if (wasMoved) {
			ssSuppressClick = true;
			setTimeout(() => {
				ssSuppressClick = false;
			}, 0);
			if (over !== null && pile !== null) ssAttempt(pile, over);
		}
	}
	function ssCancel(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId) return;
		resetSsDrag();
	}

	// ── B — Bunny family picnic ─────────────────────────────────────────────
	let bpBoard = $state(0);
	let bpPips = $state<boolean[]>([false, false, false]);
	let bpDone = $state(false);
	let bpGiven = $state<Array<number | null>>([null, null, null]);
	let bpSelBowl = $state<number | null>(null);
	let bpFeedback = $state<'correct' | 'wrong' | null>(null);
	let bpWrongBunny = $state<number | null>(null);
	let bpWrongBowl = $state<number | null>(null);
	let bpLastBunny = $state<number | null>(null);
	let bpMisses = $state(0);
	let bpDragBowl = $state<number | null>(null);
	let bpDragActive = $state(false);
	let bpHoverBunny = $state<number | null>(null);
	let bpGhost = $state<{ x: number; y: number } | null>(null);
	let bpPointerId = -1;
	let bpStartX = 0;
	let bpStartY = 0;
	let bpMoved = false;
	let bpSuppressClick = false;

	const bpCurrent = $derived(DEMO_BOARDS[bpBoard] ?? DEMO_BOARDS[0]);
	const bpGivenCount = $derived(bpGiven.filter((value) => value !== null).length);
	const bpWaiting = $derived([0, 1, 2].filter((index) => !bpGiven.includes(index)));
	const bpBusy = $derived(bpFeedback !== null);
	const bpHelper = $derived(
		bpGivenCount === 3
			? 'All three bunnies are happy!'
			: bpGivenCount === 0
				? 'Pick a fruit bowl, then give it to the bunny that matches — Tiny (1), Middle (2) or Big (3).'
				: bpGivenCount === 1
					? '1 bunny fed — pick another bowl and find the right bunny.'
					: '2 bunnies fed — pick the last bowl and find the right bunny.'
	);

	function resetBpDrag(): void {
		bpPointerId = -1;
		bpMoved = false;
		bpDragActive = false;
		bpDragBowl = null;
		bpHoverBunny = null;
		bpGhost = null;
	}
	function bpStart(): void {
		bpTimers.clear();
		bpBoard = 0;
		bpPips = [false, false, false];
		bpDone = false;
		bpGiven = [null, null, null];
		bpSelBowl = null;
		bpFeedback = null;
		bpWrongBunny = null;
		bpWrongBowl = null;
		bpLastBunny = null;
		bpMisses = 0;
		resetBpDrag();
	}
	function bpBowlClick(index: number): void {
		if (bpSuppressClick) return;
		if (bpDone || bpBusy || bpGiven.includes(index)) return;
		bpSelBowl = bpSelBowl === index ? null : index;
	}
	function bpBunnyClick(rank: number): void {
		if (bpDone || bpBusy || bpGiven[rank - 1] !== null) return;
		if (bpSelBowl === null) return;
		bpAttempt(bpSelBowl, rank);
	}
	function bpAttempt(pile: number, rank: number): void {
		if (bpDone || bpBusy || bpGiven.includes(pile) || bpGiven[rank - 1] !== null) return;
		resetBpDrag();
		if (pile === bpCurrent.order[rank - 1]) {
			const nextGiven = bpGiven.map((value, index) => (index === rank - 1 ? pile : value));
			bpGiven = nextGiven;
			bpSelBowl = null;
			bpLastBunny = rank;
			bpWrongBunny = null;
			bpWrongBowl = null;
			bpFeedback = 'correct';
			const givenNow = nextGiven.filter((value) => value !== null).length;
			const isLast = givenNow >= 3;
			bpTimers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					bpPips = bpPips.map((done, index) => (index === bpBoard ? true : done));
					bpFeedback = null;
					bpLastBunny = null;
					if (bpBoard + 1 >= DEMO_BOARDS.length) {
						bpDone = true;
					} else {
						bpBoard += 1;
						bpGiven = [null, null, null];
						bpSelBowl = null;
						bpWrongBunny = null;
						bpWrongBowl = null;
					}
				} else {
					bpFeedback = null;
					bpLastBunny = null;
				}
			});
		} else {
			bpFeedback = 'wrong';
			bpWrongBunny = rank;
			bpWrongBowl = pile;
			bpSelBowl = pile;
			bpMisses += 1;
			bpTimers.later(WRONG_MS, () => {
				if (!alive) return;
				bpFeedback = null;
				bpWrongBunny = null;
				bpWrongBowl = null;
			});
		}
	}
	function bpDown(event: PointerEvent, index: number): void {
		if (bpDone || bpFeedback !== null || bpGiven.includes(index)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bpPointerId = event.pointerId;
		bpStartX = event.clientX;
		bpStartY = event.clientY;
		bpDragBowl = index;
		bpMoved = false;
		bpDragActive = false;
		bpHoverBunny = null;
		bpGhost = null;
	}
	function bpMove(event: PointerEvent): void {
		if (bpPointerId === -1 || event.pointerId !== bpPointerId || bpDragBowl === null) return;
		if (!bpMoved) {
			if (Math.hypot(event.clientX - bpStartX, event.clientY - bpStartY) < 8) return;
			bpMoved = true;
			bpDragActive = true;
		}
		bpGhost = { x: event.clientX, y: event.clientY };
		let rank: number | null = null;
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const hit = under?.closest?.('.bp-bunny') as HTMLElement | null;
		if (hit) {
			rank = Number(hit.getAttribute('data-rank'));
		} else {
			for (const el of document.querySelectorAll('.bp-bunny')) {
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
		bpHoverBunny = rank !== null && bpGiven[rank - 1] === null ? rank : null;
	}
	function bpUp(event: PointerEvent): void {
		if (bpPointerId === -1 || event.pointerId !== bpPointerId) return;
		const bowl = bpDragBowl;
		const wasMoved = bpMoved;
		const over = bpHoverBunny;
		resetBpDrag();
		if (wasMoved) {
			bpSuppressClick = true;
			setTimeout(() => {
				bpSuppressClick = false;
			}, 0);
			if (over !== null && bowl !== null) bpAttempt(bowl, over);
		}
	}
	function bpCancel(event: PointerEvent): void {
		if (bpPointerId === -1 || event.pointerId !== bpPointerId) return;
		resetBpDrag();
	}

	// ── C — Fruit train loading ─────────────────────────────────────────────
	let ftBoard = $state(0);
	let ftPips = $state<boolean[]>([false, false, false]);
	let ftDone = $state(false);
	let ftLoaded = $state<number[]>([]);
	let ftFeedback = $state<'correct' | 'wrong' | null>(null);
	let ftWrongPile = $state<number | null>(null);
	let ftLastWagon = $state<number | null>(null);
	let ftLastPile = $state<number | null>(null);
	let ftMisses = $state(0);

	const ftCurrent = $derived(DEMO_BOARDS[ftBoard] ?? DEMO_BOARDS[0]);
	const ftLoadedCount = $derived(ftLoaded.length);
	const ftBusy = $derived(ftFeedback !== null);
	const ftHelper = $derived(
		ftLoadedCount === 3
			? 'All three crates are on the train!'
			: ftLoadedCount === 0
				? 'Tap the crate with the fewest fruit first — it hops into wagon 1.'
				: `Wagon ${ftLoadedCount} is loaded! Tap the crate with the fewest fruit left.`
	);

	function ftStart(): void {
		ftTimers.clear();
		ftBoard = 0;
		ftPips = [false, false, false];
		ftDone = false;
		ftLoaded = [];
		ftFeedback = null;
		ftWrongPile = null;
		ftLastWagon = null;
		ftLastPile = null;
		ftMisses = 0;
	}
	function ftPileClick(index: number): void {
		if (ftDone || ftBusy || ftLoaded.includes(index)) return;
		const wagon = ftLoaded.length + 1;
		if (index === ftCurrent.order[ftLoaded.length]) {
			ftLoaded = [...ftLoaded, index];
			ftLastWagon = wagon;
			ftLastPile = index;
			ftWrongPile = null;
			ftFeedback = 'correct';
			const isLast = ftLoaded.length >= 3;
			ftTimers.later(isLast ? ADVANCE_MS : PLACE_MS, () => {
				if (!alive) return;
				if (isLast) {
					ftPips = ftPips.map((done, i) => (i === ftBoard ? true : done));
					ftFeedback = null;
					ftLastWagon = null;
					ftLastPile = null;
					if (ftBoard + 1 >= DEMO_BOARDS.length) {
						ftDone = true;
					} else {
						ftBoard += 1;
						ftLoaded = [];
						ftWrongPile = null;
					}
				} else {
					ftFeedback = null;
					ftLastWagon = null;
					ftLastPile = null;
				}
			});
		} else {
			ftFeedback = 'wrong';
			ftWrongPile = index;
			ftMisses += 1;
			ftTimers.later(WRONG_MS, () => {
				if (!alive) return;
				ftFeedback = null;
				ftWrongPile = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			ssTimers.clear();
			bpTimers.clear();
			ftTimers.clear();
			iteration = key;
			if (key === 'A') ssStart();
			else if (key === 'B') bpStart();
			else ftStart();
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
		if (iteration === 'A') ssStart();
		else if (iteration === 'B') bpStart();
		else ftStart();
	}
	onDestroy(() => {
		alive = false;
		ssTimers.clear();
		bpTimers.clear();
		ftTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			const choice =
				ssFeedback === 'wrong' && ssWrongPile !== null && ssWrongSlot !== null
					? `Basket ${ssWrongPile + 1} → Shelf ${ssWrongSlot}`
					: ssLastSlot !== null && ssSlots[ssLastSlot - 1] !== null
						? `Basket ${(ssSlots[ssLastSlot - 1] as number) + 1} → Shelf ${ssLastSlot}`
						: '—';
			return {
				board: ssDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${ssBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: ssDone ? '—' : ssCurrent.counts.join(' · '),
				progressLabel: 'Sorted',
				progress: ssDone ? '—' : `${ssPlacedCount} / 3`,
				choice,
				result: ssDone ? 'done' : (ssFeedback ?? 'idle'),
				misses: ssMisses
			};
		}
		if (iteration === 'B') {
			const choice =
				bpFeedback === 'wrong' && bpWrongBowl !== null && bpWrongBunny !== null
					? `Bowl ${bpWrongBowl + 1} → ${bunnyName(bpWrongBunny)}`
					: bpLastBunny !== null && bpGiven[bpLastBunny - 1] !== null
						? `Bowl ${(bpGiven[bpLastBunny - 1] as number) + 1} → ${bunnyName(bpLastBunny)}`
						: '—';
			return {
				board: bpDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: bpDone ? '—' : bpCurrent.counts.join(' · '),
				progressLabel: 'Given',
				progress: bpDone ? '—' : `${bpGivenCount} / 3`,
				choice,
				result: bpDone ? 'done' : (bpFeedback ?? 'idle'),
				misses: bpMisses
			};
		}
		const choice =
			ftFeedback === 'wrong' && ftWrongPile !== null
				? `Crate ${ftWrongPile + 1} → Wagon ${ftLoadedCount + 1}`
				: ftLastWagon !== null && ftLastPile !== null
					? `Crate ${ftLastPile + 1} → Wagon ${ftLastWagon}`
					: '—';
		return {
			board: ftDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${ftBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: ftDone ? '—' : ftCurrent.counts.join(' · '),
			progressLabel: 'Loaded',
			progress: ftDone ? '—' : `${ftLoadedCount} / 3`,
			choice,
			result: ftDone ? 'done' : (ftFeedback ?? 'idle'),
			misses: ftMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Small to big redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Small to big — mechanics</h1>
		<p>
			Learning goal: <strong>{m.order_desc()}</strong> The existing game is kind
			<code>sequence</code>
			with native <code>fruitGroup</code>, prompt <code>order_prompt</code> ({m.order_prompt()}) and
			hint <code>order_hint</code> ({m.order_hint()}). This round prototypes three genuinely
			different mechanics over the same four demo boards that mirror the level ladder — Board 1
			Level 1 / apple / 4 · 1 · 5 (fewest → most: 1, 4, 5), Board 2 Level 4 / banana / 5 · 2 · 4 (2,
			4, 5), Board 3 Level 7 / lemon / 3 · 5 · 4 (3, 4, 5), Board 4 Level 10 / watermelon / 6 · 4 ·
			5 (4, 5, 6) — using the 10 approved shared realistic <code>fruit.*</code> stickers (no new
			stickers or art keys in this mechanics round; all 10 shared fruits in the tray), and B also
			reuses the shared realistic bunny <code>face.happy</code> sticker.
			<strong>A Orchard sorting shelves</strong>
			— a sunny orchard sorting shed with a picket window, three ascending wooden shelves numbered 1–3
			and three fruit baskets waiting on the table: drag a basket onto the shelf for its size — or tap
			a basket, then tap a shelf — putting fewest on shelf 1, middle on shelf 2, most on shelf 3; each
			placed basket hops onto its step with green sparks.
			<strong>B Bunny family picnic</strong>
			— a sunny meadow picnic with three cheerful bunnies (Tiny / Middle / Big, ranked 1–3, faces from
			the shared realistic bunny sticker) and three fruit bowls: tap a bowl, then tap the bunny that matches
			— or drag the bowl over — Tiny gets the fewest, Middle the middle pile, Big the most; each fed bunny
			hops and shows its fruit. <strong>C Fruit train loading</strong> — a sunny station with a teal
			toy engine and three numbered empty wagons: tap the fruit crates from fewest to most; each
			correct crate hops aboard the next wagon with its fruit and green sparks. Wrong choices always
			show coral + <code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state, misses
			counted); right choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip after
			the hold and advance; done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Small to big mechanics">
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
				{#if ssDone}
					<div class="proto-done">
						<Confetti />
						<div class="ss-win-art" aria-hidden="true">
							<span class="ss-win-cue"><FruitArt fruit="apple" /></span>
							<span class="ss-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="ss-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ssStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ssBoard + 1} of {TOTAL_DEMO_BOARDS} · {ssCurrent.label}</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="ss-helper" class:good={ssPlacedCount === 3}>{ssHelper}</p>
					<div class="ss-pips" aria-hidden="true">
						{#each ssPips as done, index (index)}
							<span class="ss-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="ss-stage" data-feedback={ssFeedback ?? ''} data-board={ssBoard + 1}>
						<span class="ss-wall" aria-hidden="true"></span>
						<span class="ss-floor" aria-hidden="true"></span>
						<span class="ss-window" aria-hidden="true">
							<i class="ss-window-sky"></i>
							<i class="ss-window-sun"></i>
							<i class="ss-window-cloud c1"></i>
							<i class="ss-window-cloud c2"></i>
							<i class="ss-window-bars"></i>
						</span>
						<span class="ss-table" aria-hidden="true"></span>
						<div class="ss-shelf-row">
							{#each RANKS as rank (rank)}
								{@const pile = ssSlots[rank - 1]}
								<div class="ss-step" data-rank={rank}>
									<button
										class="ss-slot"
										class:filled={pile !== null}
										class:ready={ssSelPile !== null && pile === null && ssFeedback === null}
										class:hot={ssDragActive && ssHoverSlot === rank}
										class:wrong={ssFeedback === 'wrong' && ssWrongSlot === rank}
										class:correct={ssFeedback === 'correct' && ssLastSlot === rank}
										data-rank={rank}
										type="button"
										disabled={pile !== null || ssBusy}
										aria-label={`Shelf ${rank}`}
										onclick={() => ssSlotClick(rank)}
									>
										{#if pile !== null}
											<span class="ss-slot-basket" aria-hidden="true">
												{#each range(ssCurrent.counts[pile]) as i (i)}
													<span class="ss-slot-fruit">
														<FruitArt fruit={ssCurrent.fruit} {i} />
													</span>
												{/each}
											</span>
										{:else}
											<span class="ss-slot-plate" aria-hidden="true"></span>
										{/if}
										<span class="ss-slot-num" aria-hidden="true">{rank}</span>
										{#if pile !== null && ssFeedback === 'correct' && ssLastSlot === rank}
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
									<span class="ss-block" aria-hidden="true"></span>
								</div>
							{/each}
						</div>
						<div class="ss-piles-row" role="group" aria-label="Fruit baskets">
							{#each ssWaiting as index (index)}
								<button
									class="ss-pile"
									class:selected={ssSelPile === index}
									class:dim={ssDragActive && ssDragPile === index}
									class:wrong={ssFeedback === 'wrong' && ssWrongPile === index}
									data-index={index}
									type="button"
									disabled={ssBusy}
									aria-label={`Basket with ${ssCurrent.counts[index]} fruit`}
									onpointerdown={(event) => ssDown(event, index)}
									onclick={() => ssPileClick(index)}
								>
									<span class="ss-pile-fruits" aria-hidden="true">
										{#each range(ssCurrent.counts[index]) as i (i)}
											<span class="ss-pile-fruit"><FruitArt fruit={ssCurrent.fruit} {i} /></span>
										{/each}
									</span>
									<span class="ss-pile-base" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback ss-feedback"
						class:good={ssFeedback === 'correct'}
						class:retry={ssFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ssFeedback === 'correct'}{m.correctTap()}{:else if ssFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if bpDone}
					<div class="proto-done">
						<Confetti />
						<div class="bp-win-art" aria-hidden="true">
							<span class="bp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="bp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bpBoard + 1} of {TOTAL_DEMO_BOARDS} · {bpCurrent.label}</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="bp-helper" class:good={bpGivenCount === 3}>{bpHelper}</p>
					<div class="bp-pips" aria-hidden="true">
						{#each bpPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bp-stage" data-feedback={bpFeedback ?? ''} data-board={bpBoard + 1}>
						<span class="bp-sky" aria-hidden="true"></span>
						<span class="bp-sun" aria-hidden="true"></span>
						<span class="bp-cloud c1" aria-hidden="true"></span>
						<span class="bp-cloud c2" aria-hidden="true"></span>
						<span class="bp-hill back" aria-hidden="true"></span>
						<span class="bp-hill front" aria-hidden="true"></span>
						<span class="bp-grass" aria-hidden="true"></span>
						<span class="bp-blanket" aria-hidden="true"></span>
						<i class="bp-flower f1" aria-hidden="true"></i>
						<i class="bp-flower f2" aria-hidden="true"></i>
						<i class="bp-flower f3" aria-hidden="true"></i>
						<i class="bp-flower f4" aria-hidden="true"></i>
						<div class="bp-bunnies">
							{#each RANKS as rank (rank)}
								{@const pile = bpGiven[rank - 1]}
								<button
									class="bp-bunny rank-{rank}"
									class:ready-target={bpSelBowl !== null && pile === null && !bpBusy}
									class:hot={bpDragActive && bpHoverBunny === rank}
									class:wrong={bpFeedback === 'wrong' && bpWrongBunny === rank}
									class:correct={bpFeedback === 'correct' && bpLastBunny === rank}
									class:fed={pile !== null}
									data-rank={rank}
									type="button"
									disabled={bpBusy || pile !== null}
									aria-label={`${bunnyName(rank)} Bunny — rank ${rank}`}
									onclick={() => bpBunnyClick(rank)}
								>
									<span class="bp-bunny-rank" aria-hidden="true">{rank}</span>
									<span class="bp-bunny-face"><BunnyFace emotion="happy" /></span>
									<span class="bp-plate" aria-hidden="true">
										{#if pile !== null}
											{#each range(bpCurrent.counts[pile]) as i (i)}
												<span class="bp-plate-fruit"><FruitArt fruit={bpCurrent.fruit} {i} /></span>
											{/each}
										{/if}
									</span>
									<span class="bp-bunny-name">{bunnyName(rank)}</span>
									{#if pile !== null && bpFeedback === 'correct' && bpLastBunny === rank}
										<span class="bp-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="bp-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
						<div class="bp-bowls" role="group" aria-label="Fruit bowls">
							{#each bpWaiting as index (index)}
								<button
									class="bp-bowl"
									class:selected={bpSelBowl === index}
									class:dim={bpDragActive && bpDragBowl === index}
									class:wrong={bpFeedback === 'wrong' && bpWrongBowl === index}
									data-index={index}
									type="button"
									disabled={bpBusy}
									aria-label={`Bowl with ${bpCurrent.counts[index]} fruit`}
									onpointerdown={(event) => bpDown(event, index)}
									onclick={() => bpBowlClick(index)}
								>
									<span class="bp-bowl-fruits" aria-hidden="true">
										{#each range(bpCurrent.counts[index]) as i (i)}
											<span class="bp-bowl-fruit"><FruitArt fruit={bpCurrent.fruit} {i} /></span>
										{/each}
									</span>
									<span class="bp-bowl-dish" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback bp-feedback"
						class:good={bpFeedback === 'correct'}
						class:retry={bpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bpFeedback === 'correct'}{m.correctTap()}{:else if bpFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if ftDone}
					<div class="proto-done">
						<Confetti />
						<div class="ft-win-art" aria-hidden="true">
							<span class="ft-win-cue"><FruitArt fruit="apple" /></span>
							<span class="ft-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="ft-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ftStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ftBoard + 1} of {TOTAL_DEMO_BOARDS} · {ftCurrent.label}</p>
					<h2 class="proto-title">{m.order_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="ft-helper" class:good={ftLoadedCount === 3}>{ftHelper}</p>
					<div class="ft-pips" aria-hidden="true">
						{#each ftPips as done, index (index)}
							<span class="ft-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="ft-stage" data-feedback={ftFeedback ?? ''} data-board={ftBoard + 1}>
						<span class="ft-sky" aria-hidden="true"></span>
						<span class="ft-sun" aria-hidden="true"></span>
						<span class="ft-cloud c1" aria-hidden="true"></span>
						<span class="ft-cloud c2" aria-hidden="true"></span>
						<span class="ft-hill back" aria-hidden="true"></span>
						<span class="ft-hill front" aria-hidden="true"></span>
						<span class="ft-grass" aria-hidden="true"></span>
						<span class="ft-platform" aria-hidden="true"></span>
						<div class="ft-train" class:cheer={ftFeedback === 'correct' && ftLastWagon === 3}>
							<div class="ft-engine" aria-hidden="true">
								<span class="ft-engine-cab">
									<i class="ft-engine-window"></i>
									<i class="ft-engine-stripe"></i>
								</span>
								<span class="ft-engine-boiler">
									<i class="ft-funnel"></i>
									<i class="ft-dome"></i>
									<i class="ft-headlight"></i>
								</span>
								<i class="ft-steam s1"></i>
								<i class="ft-steam s2"></i>
								<span class="ft-wheel w1"></span>
								<span class="ft-wheel w2"></span>
								<span class="ft-wheel w3"></span>
							</div>
							{#each RANKS as wagon (wagon)}
								{@const pile = ftLoaded[wagon - 1]}
								<div
									class="ft-wagon"
									class:loaded={pile !== undefined}
									class:latest={ftFeedback === 'correct' && ftLastWagon === wagon}
									class:good={ftFeedback === 'correct' && ftLastWagon === wagon}
									data-wagon={wagon}
								>
									<span class="ft-wagon-num" aria-hidden="true">{wagon}</span>
									<span class="ft-wagon-bed" aria-hidden="true">
										{#if pile !== undefined}
											{#each range(ftCurrent.counts[pile]) as i (i)}
												<span class="ft-wagon-fruit"><FruitArt fruit={ftCurrent.fruit} {i} /></span>
											{/each}
										{/if}
									</span>
									<span class="ft-wheel w1" aria-hidden="true"></span>
									<span class="ft-wheel w2" aria-hidden="true"></span>
									{#if pile !== undefined && ftFeedback === 'correct' && ftLastWagon === wagon}
										<span class="ft-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="ft-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							{/each}
						</div>
						<span class="ft-rail" aria-hidden="true"></span>
						<div class="ft-piles" role="group" aria-label="Fruit crates">
							{#each [0, 1, 2] as index (index)}
								{@const loadedAt = ftLoaded.indexOf(index)}
								{#if loadedAt === -1}
									<button
										class="ft-pile"
										class:wrong={ftFeedback === 'wrong' && ftWrongPile === index}
										data-index={index}
										type="button"
										disabled={ftBusy}
										aria-label={`Crate with ${ftCurrent.counts[index]} fruit`}
										onclick={() => ftPileClick(index)}
									>
										<span class="ft-pile-fruits" aria-hidden="true">
											{#each range(ftCurrent.counts[index]) as i (i)}
												<span class="ft-pile-fruit"><FruitArt fruit={ftCurrent.fruit} {i} /></span>
											{/each}
										</span>
										<span class="ft-pile-slat" aria-hidden="true"></span>
									</button>
								{:else}
									<span class="ft-pile-done" data-index={index} aria-hidden="true">✓</span>
								{/if}
							{/each}
						</div>
					</div>
					<p
						class="feedback ft-feedback"
						class:good={ftFeedback === 'correct'}
						class:retry={ftFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ftFeedback === 'correct'}{m.correctTap()}{:else if ftFeedback === 'wrong'}{m.tryAgain()}{/if}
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
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this mechanics
				round) plus the shared realistic bunny <code>face.happy</code> sticker in B — legacy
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

{#if iteration === 'A' && ssGhost && ssDragActive && ssDragPile !== null}
	<span class="ss-ghost" style={`left:${ssGhost.x}px; top:${ssGhost.y}px;`} aria-hidden="true">
		{#each range(ssCurrent.counts[ssDragPile]) as i (i)}
			<span class="ss-ghost-fruit"><FruitArt fruit={ssCurrent.fruit} {i} /></span>
		{/each}
	</span>
{/if}
{#if iteration === 'B' && bpGhost && bpDragActive && bpDragBowl !== null}
	<span class="bp-ghost" style={`left:${bpGhost.x}px; top:${bpGhost.y}px;`} aria-hidden="true">
		{#each range(bpCurrent.counts[bpDragBowl]) as i (i)}
			<span class="bp-ghost-fruit"><FruitArt fruit={bpCurrent.fruit} {i} /></span>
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
		ssMove(event);
		bpMove(event);
	}}
	onpointerup={(event) => {
		ssUp(event);
		bpUp(event);
	}}
	onpointercancel={(event) => {
		ssCancel(event);
		bpCancel(event);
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

	.ss-win-art,
	.bp-win-art,
	.ft-win-art {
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

	.ss-win-cue,
	.bp-win-cue,
	.ft-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ss-win-cue :global(svg),
	.bp-win-cue :global(svg),
	.ft-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-win-stars,
	.bp-win-stars,
	.ft-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.ss-win-stars span:nth-child(2),
	.bp-win-stars span:nth-child(2),
	.ft-win-stars span:nth-child(2) {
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
	.ss-helper,
	.bp-helper,
	.ft-helper {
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

	.ss-helper.good,
	.bp-helper.good,
	.ft-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.ss-pips,
	.bp-pips,
	.ft-pips {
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

	.ss-pip,
	.bp-pip,
	.ft-pip {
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

	.ss-pip.full,
	.bp-pip.full,
	.ft-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.ss-pip.full::before,
	.bp-pip.full::before,
	.ft-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.ss-burst,
	.bp-burst,
	.ft-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ss-spark,
	.bp-spark,
	.ft-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sb-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.ss-spark:nth-child(even),
	.bp-spark:nth-child(even),
	.ft-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.ss-spark:nth-child(3n),
	.bp-spark:nth-child(3n),
	.ft-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.ss-ghost,
	.bp-ghost {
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

	.ss-ghost-fruit,
	.bp-ghost-fruit {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
	}

	.ss-ghost :global(svg),
	.bp-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── A — Orchard sorting shelves ───────────────────────────────────────── */
	.ss-stage {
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
		background: #fff3df;
	}

	.ss-wall {
		position: absolute;
		inset: 0 0 28% 0;
		background:
			radial-gradient(circle at 14% 34%, rgba(255, 250, 240, 0.85) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(232, 193, 146, 0.26) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fff9ef 0%, #ffeed8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.ss-floor {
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
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		z-index: 0;
		pointer-events: none;
	}

	.ss-window {
		position: absolute;
		left: 4%;
		top: 3.1rem;
		width: 6.8rem;
		height: 4.6rem;
		border-radius: 0.8rem;
		border: 3px solid #a66f38;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 3px #fff8ea,
			0 0.22rem 0 rgba(90, 55, 20, 0.18);
		z-index: 1;
		box-sizing: border-box;
	}

	.ss-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe6fb, #f4fbff);
	}

	.ss-window-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.45rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow: 0 0 0 0.24rem rgba(255, 226, 130, 0.4);
	}

	.ss-window-cloud {
		position: absolute;
		width: 2rem;
		height: 0.78rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.62rem 0.1rem 0 -0.05rem #ffffff,
			-0.5rem 0.12rem 0 -0.12rem #ffffff;
		animation: sb-cloud-drift 9s ease-in-out infinite alternate;
	}

	.ss-window-cloud.c1 {
		left: 0.55rem;
		top: 1.15rem;
	}

	.ss-window-cloud.c2 {
		right: 2.1rem;
		top: 2.5rem;
		width: 1.6rem;
		height: 0.64rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.ss-window-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 47%, #fff8ea 47% 53%, transparent 53%),
			linear-gradient(0deg, transparent 47%, #fff8ea 47% 53%, transparent 53%);
		opacity: 0.92;
	}

	.ss-table {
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

	.ss-shelf-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 3.1rem;
	}

	.ss-step {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6.1rem;
	}

	.ss-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 5.4rem;
		padding: 0.15rem;
		border-radius: 0.8rem;
		border: 2.5px dashed #dec59f;
		background: rgba(255, 250, 240, 0.66);
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 150ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.ss-slot:disabled {
		cursor: default;
	}

	.ss-slot.ready {
		border-color: #efb54a;
		background: #fff6e2;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.2);
		animation: ss-ready-pulse 1.2s ease-in-out infinite;
	}

	.ss-slot.hot {
		transform: translateY(-0.18rem) scale(1.04);
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.24rem rgba(245, 166, 35, 0.34);
	}

	.ss-slot.filled {
		opacity: 1;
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

	.ss-slot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: sb-shake 420ms ease;
	}

	.ss-slot.correct {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: sb-good-hop 420ms ease;
	}

	.ss-slot.filled.correct {
		background: #eef9ea;
	}

	.ss-slot-basket {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.04rem;
		width: 4.8rem;
	}

	.ss-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.28rem;
		height: 1.28rem;
	}

	.ss-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-slot-plate {
		width: 3.6rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2px dashed #d9c09a;
		background: rgba(255, 255, 255, 0.35);
	}

	.ss-slot-num {
		position: absolute;
		left: -0.45rem;
		top: -0.45rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.84rem;
		font-weight: 900;
		line-height: 1;
		border: 2px solid #fffaf0;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		box-sizing: border-box;
		transition: background 150ms ease;
	}

	.ss-slot.filled .ss-slot-num {
		background: #4f9f4a;
	}

	.ss-slot.wrong .ss-slot-num {
		background: #e4574f;
	}

	.ss-block {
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

	.ss-step[data-rank='2'] .ss-block {
		height: 2.65rem;
	}

	.ss-step[data-rank='3'] .ss-block {
		height: 4.25rem;
	}

	.ss-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ss-piles-row {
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

	.ss-pile {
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

	.ss-pile:disabled {
		cursor: default;
	}

	.ss-pile-fruits {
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
		background: rgba(255, 250, 240, 0.42);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.ss-pile-fruit {
		display: grid;
		place-items: center;
		width: 1.32rem;
		height: 1.32rem;
	}

	.ss-pile-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-pile-base {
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
				rgba(120, 75, 30, 0.25) 0 0.13rem,
				transparent 0.13rem 0.7rem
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

	.ss-pile.selected {
		transform: translateY(-0.2rem);
	}

	.ss-pile.selected .ss-pile-fruits {
		border-color: #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.34);
	}

	.ss-pile:hover:not(:disabled) .ss-pile-base {
		border-color: #f5a623;
	}

	.ss-pile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.ss-pile.dim {
		opacity: 0.28;
	}

	.ss-pile.wrong .ss-pile-base {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.ss-pile.wrong {
		animation: sb-shake 420ms ease;
	}

	/* ── B — Bunny family picnic ───────────────────────────────────────────── */
	.bp-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.55rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.bp-sky {
		position: absolute;
		inset: 0 0 50% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #f6fbff 92%);
		pointer-events: none;
		z-index: 0;
	}

	.bp-sun {
		position: absolute;
		right: 1.3rem;
		top: 0.8rem;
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

	.bp-cloud {
		position: absolute;
		width: 3rem;
		height: 1.18rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.92rem 0.14rem 0 -0.08rem #ffffff,
			-0.72rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sb-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bp-cloud.c1 {
		left: 1.1rem;
		top: 1.1rem;
	}

	.bp-cloud.c2 {
		right: 5.3rem;
		top: 2rem;
		width: 2.4rem;
		height: 0.96rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.bp-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.bp-hill.back {
		top: 32%;
		height: 27%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.bp-hill.front {
		top: 38%;
		height: 24%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.bp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.bp-blanket {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 40%;
		bottom: 18%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#f6e3a6 0% 25%, #fffaf0 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #fff6df;
		box-shadow: 0 0.4rem 0.9rem rgba(60, 80, 40, 0.18);
		transform: rotate(1deg);
		opacity: 0.97;
		z-index: 1;
		pointer-events: none;
	}

	.bp-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.bp-flower.f1 {
		left: 2.3rem;
		bottom: 2.1rem;
	}

	.bp-flower.f2 {
		right: 2.5rem;
		bottom: 2.6rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.bp-flower.f3 {
		left: 5.6rem;
		bottom: 1.3rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.bp-flower.f4 {
		right: 5.2rem;
		bottom: 1.5rem;
	}

	.bp-bunnies {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.2rem;
		width: 100%;
		margin-top: 4.3rem;
		padding: 0 0.45rem;
		box-sizing: border-box;
	}

	.bp-bunny {
		position: relative;
		flex: 1;
		max-width: 6rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.25rem 0.1rem 0.3rem;
		border: 0;
		border-radius: 0.9rem;
		background: transparent;
		cursor: pointer;
		font: inherit;
		color: inherit;
		touch-action: none;
		transition:
			transform 150ms ease,
			filter 150ms ease;
	}

	.bp-bunny:disabled {
		cursor: default;
	}

	.bp-bunny.ready-target {
		filter: drop-shadow(0 0 0.32rem rgba(245, 166, 35, 0.55));
	}

	.bp-bunny.ready-target .bp-bunny-face {
		animation: bp-ready-bob 1.2s ease-in-out infinite;
	}

	.bp-bunny.hot {
		transform: translateY(-0.22rem) scale(1.05);
		filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.85));
	}

	.bp-bunny.wrong {
		animation: sb-shake 420ms ease;
		filter: drop-shadow(0 0 0.35rem rgba(228, 87, 79, 0.65));
	}

	.bp-bunny.correct {
		animation: bp-bunny-hop 560ms ease;
	}

	.bp-bunny:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.bp-bunny-rank {
		position: absolute;
		left: 0.05rem;
		top: 0.1rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.84rem;
		font-weight: 900;
		line-height: 1;
		border: 2px solid #fffaf0;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		box-sizing: border-box;
		transition: background 150ms ease;
	}

	.bp-bunny.fed .bp-bunny-rank,
	.bp-bunny.correct .bp-bunny-rank {
		background: #4f9f4a;
	}

	.bp-bunny.wrong .bp-bunny-rank {
		background: #e4574f;
	}

	.bp-bunny-face {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 3.4rem;
		pointer-events: none;
	}

	.bp-bunny.rank-2 .bp-bunny-face {
		width: 4.25rem;
		height: 4.25rem;
	}

	.bp-bunny.rank-3 .bp-bunny-face {
		width: 5.05rem;
		height: 5.05rem;
	}

	.bp-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.18rem 0.16rem rgba(70, 50, 30, 0.22));
	}

	.bp-plate {
		position: relative;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.02rem;
		width: 4.15rem;
		min-height: 1.08rem;
		margin-top: -0.18rem;
		padding: 0.06rem 0.28rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2.5px solid #e2c79b;
		box-shadow: 0 0.14rem 0 rgba(90, 55, 20, 0.16);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease;
	}

	.bp-bunny.fed .bp-plate {
		border-color: #6fbf73;
		background: #f2fbf0;
	}

	.bp-plate-fruit {
		display: grid;
		place-items: center;
		width: 0.82rem;
		height: 0.82rem;
	}

	.bp-plate-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-bunny-name {
		position: relative;
		z-index: 3;
		margin-top: 0.16rem;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px solid #e2c79b;
		color: #6b4726;
		font-size: 0.64rem;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
	}

	.bp-burst {
		position: absolute;
		left: 50%;
		top: 38%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bp-bowls {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
		min-height: 6.3rem;
		margin-top: auto;
		padding-bottom: 0.2rem;
		box-sizing: border-box;
	}

	.bp-bowl {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 5.9rem;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.bp-bowl:disabled {
		cursor: default;
	}

	.bp-bowl-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.03rem;
		width: 4.5rem;
		min-height: 2.7rem;
		padding: 0.22rem 0.1rem;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		border: 2.5px solid transparent;
		background: rgba(255, 250, 240, 0.45);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.bp-bowl-fruit {
		display: grid;
		place-items: center;
		width: 1.22rem;
		height: 1.22rem;
	}

	.bp-bowl-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-bowl-dish {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.1rem;
		height: 1.55rem;
		margin-top: -0.22rem;
		border-radius: 0.35rem 0.35rem 50% 50% / 0.35rem 0.35rem 1.45rem 1.45rem;
		border: 3px solid #9c642f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.24) 0 0.13rem,
				transparent 0.13rem 0.68rem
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

	.bp-bowl.selected {
		transform: translateY(-0.2rem);
	}

	.bp-bowl.selected .bp-bowl-fruits {
		border-color: #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.34);
	}

	.bp-bowl:hover:not(:disabled) .bp-bowl-dish {
		border-color: #f5a623;
	}

	.bp-bowl:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 0.8rem;
	}

	.bp-bowl.dim {
		opacity: 0.28;
	}

	.bp-bowl.wrong .bp-bowl-dish {
		border-color: #e4574f;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
	}

	.bp-bowl.wrong {
		animation: sb-shake 420ms ease;
	}

	/* ── C — Fruit train loading ───────────────────────────────────────────── */
	.ft-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.6rem 0.6rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.ft-sky {
		position: absolute;
		inset: 0 0 50% 0;
		background: linear-gradient(180deg, #cbe9fc 0%, #f4fbff 92%);
		pointer-events: none;
		z-index: 0;
	}

	.ft-sun {
		position: absolute;
		right: 1.3rem;
		top: 0.8rem;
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

	.ft-cloud {
		position: absolute;
		width: 3rem;
		height: 1.18rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.92rem 0.14rem 0 -0.08rem #ffffff,
			-0.72rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sb-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.ft-cloud.c1 {
		left: 1.1rem;
		top: 1.2rem;
	}

	.ft-cloud.c2 {
		right: 5.3rem;
		top: 2.15rem;
		width: 2.4rem;
		height: 0.96rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.ft-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.ft-hill.back {
		top: 27%;
		height: 25%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.ft-hill.front {
		top: 33%;
		height: 22%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.ft-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 50%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.ft-platform {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 44%;
		bottom: 4%;
		border-radius: 1.1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 2.3rem
			),
			linear-gradient(180deg, #f1c489, #d49b57);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.25rem 0.7rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.ft-train {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
		margin-top: 2.8rem;
		padding-bottom: 0.55rem;
		box-sizing: border-box;
	}

	.ft-engine {
		position: relative;
		flex: none;
		width: 5rem;
		height: 4.6rem;
		margin-right: 0.1rem;
		margin-bottom: 0.1rem;
	}

	.ft-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0.25rem;
		width: 2.55rem;
		height: 3.05rem;
		border-radius: 0.7rem 0.5rem 0.3rem 0.3rem;
		border: 3px solid #2f727c;
		background: linear-gradient(180deg, #7fd0d8, #42a7b3);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		z-index: 2;
	}

	.ft-engine-window {
		position: absolute;
		left: 22%;
		top: 16%;
		width: 58%;
		height: 38%;
		border-radius: 0.35rem 0.45rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #dff6ff, #9cdcf3);
		border: 2px solid #2f727c;
		box-sizing: border-box;
	}

	.ft-engine-stripe {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.32rem;
		height: 0.42rem;
		background: linear-gradient(90deg, #ffd66e 0 50%, #f28a7a 50% 100%);
	}

	.ft-engine-boiler {
		position: absolute;
		left: 2.15rem;
		bottom: 0.25rem;
		width: 2.85rem;
		height: 2.25rem;
		border-radius: 0.4rem 1.05rem 1.05rem 0.4rem;
		border: 3px solid #2f727c;
		background: linear-gradient(180deg, #7fd0d8, #42a7b3);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		z-index: 2;
	}

	.ft-funnel {
		position: absolute;
		left: 0.72rem;
		top: -1.22rem;
		width: 0.78rem;
		height: 1.15rem;
		border-radius: 0.24rem 0.24rem 0.1rem 0.1rem;
		border: 2.5px solid #2f727c;
		background: linear-gradient(180deg, #5bc0ca, #3f8f9a);
		box-sizing: border-box;
	}

	.ft-funnel::before {
		content: '';
		position: absolute;
		left: -0.22rem;
		top: -0.2rem;
		width: 1.05rem;
		height: 0.34rem;
		border-radius: 0.24rem;
		background: #3f8f9a;
		border: 2px solid #2f727c;
		box-sizing: border-box;
	}

	.ft-dome {
		position: absolute;
		left: 0.68rem;
		top: -1.75rem;
		width: 0.86rem;
		height: 0.72rem;
		border-radius: 999px 999px 0 0;
		background: #ffd66e;
		border: 2.5px solid #c89355;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.ft-headlight {
		position: absolute;
		right: 0.12rem;
		bottom: 0.68rem;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffe08a;
		border: 2px solid #c89355;
		box-sizing: border-box;
	}

	.ft-steam {
		position: absolute;
		left: 3.9rem;
		top: -0.1rem;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0;
		box-shadow: 0.5rem 0.1rem 0 -0.08rem #ffffff;
		animation: ft-steam-rise 2.1s ease-out infinite;
		z-index: 4;
		pointer-events: none;
	}

	.ft-steam.s1 {
		animation-delay: 0s;
	}

	.ft-steam.s2 {
		left: 3.65rem;
		top: 0.1rem;
		animation-delay: 1.05s;
	}

	.ft-engine .ft-wheel {
		position: absolute;
		bottom: -0.4rem;
		width: 1.32rem;
		height: 1.32rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3d6 0 22%, #6b5a4a 24% 58%, #3f342b 60%);
		border: 2.5px solid #3a2f26;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 4;
	}

	.ft-engine .ft-wheel.w1 {
		left: 0.45rem;
	}

	.ft-engine .ft-wheel.w2 {
		left: 2.05rem;
	}

	.ft-engine .ft-wheel.w3 {
		right: 0.3rem;
	}

	.ft-wagon {
		position: relative;
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 4.2rem;
		height: 4.15rem;
		margin-bottom: 0.1rem;
		border-radius: 0.55rem 0.55rem 0.8rem 0.8rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.12rem,
				transparent 0.12rem 1.45rem
			),
			linear-gradient(180deg, #e9b36e, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.ft-wagon.latest {
		animation: ft-wagon-bounce 460ms ease;
	}

	.ft-wagon.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.22rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
	}

	.ft-wagon-num {
		position: absolute;
		left: -0.4rem;
		top: -0.45rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 1.42rem;
		height: 1.42rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 900;
		line-height: 1;
		border: 2px solid #fffaf0;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		box-sizing: border-box;
		transition: background 150ms ease;
	}

	.ft-wagon.loaded .ft-wagon-num {
		background: #4f9f4a;
	}

	.ft-wagon-bed {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.02rem;
		width: 3.35rem;
		height: 2.6rem;
		margin-top: 0.15rem;
		border-radius: 0.35rem;
		border: 2px dashed rgba(255, 250, 240, 0.78);
		background: rgba(255, 250, 240, 0.38);
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease;
	}

	.ft-wagon.loaded .ft-wagon-bed {
		border-style: solid;
		border-color: #e6cf9d;
		background: #fff7e8;
	}

	.ft-wagon-fruit {
		display: grid;
		place-items: center;
		width: 1.02rem;
		height: 1.02rem;
	}

	.ft-wagon-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ft-wagon .ft-wheel {
		position: absolute;
		bottom: -0.44rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3d6 0 22%, #6b5a4a 24% 58%, #3f342b 60%);
		border: 2.5px solid #3a2f26;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 4;
	}

	.ft-wagon .ft-wheel.w1 {
		left: 0.35rem;
	}

	.ft-wagon .ft-wheel.w2 {
		right: 0.35rem;
	}

	.ft-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ft-rail {
		position: relative;
		z-index: 2;
		display: block;
		flex: none;
		width: min(100%, 22rem);
		height: 1.15rem;
		margin-top: -0.3rem;
		border-radius: 0.3rem;
		border-top: 0.22rem solid #d9a35c;
		border-bottom: 0.22rem solid #8f5a2b;
		background: repeating-linear-gradient(90deg, #b98548 0 0.34rem, #a66f38 0.34rem 0.68rem);
		box-shadow: 0 0.18rem 0 rgba(60, 40, 20, 0.18);
		box-sizing: border-box;
	}

	.ft-piles {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.75rem;
		width: 100%;
		margin-top: 1.55rem;
		box-sizing: border-box;
	}

	.ft-pile {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6rem;
		min-height: 4.8rem;
		padding: 0.38rem 0.3rem 0.6rem;
		border-radius: 0.75rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.15) 0 0.13rem,
				transparent 0.13rem 1.9rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.5),
			0 0.24rem 0 rgba(90, 55, 20, 0.22);
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 150ms ease,
			background 150ms ease;
	}

	.ft-pile:disabled {
		cursor: default;
		opacity: 0.75;
	}

	.ft-pile:hover:not(:disabled) {
		transform: translateY(-0.16rem) scale(1.03);
		border-color: #f5a623;
	}

	.ft-pile:active:not(:disabled) {
		transform: translateY(0.08rem) scale(0.99);
	}

	.ft-pile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ft-pile.wrong {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: sb-shake 420ms ease;
	}

	.ft-pile-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 4.6rem;
		min-height: 2.9rem;
	}

	.ft-pile-fruit {
		display: grid;
		place-items: center;
		width: 1.28rem;
		height: 1.28rem;
	}

	.ft-pile-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ft-pile-slat {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.22rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #8f5a2b;
		opacity: 0.45;
	}

	.ft-pile-done {
		display: grid;
		place-items: center;
		width: 6rem;
		height: 4.8rem;
		border-radius: 0.75rem;
		border: 2.5px dashed #84be82;
		background: rgba(238, 249, 234, 0.6);
		color: #2d6b32;
		font-size: 1.4rem;
		font-weight: 900;
		box-sizing: border-box;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes sb-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes sb-spark {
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

	@keyframes sb-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes sb-shake {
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

	@keyframes ss-ready-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.42);
		}
	}

	@keyframes bp-ready-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.14rem) scale(1.04);
		}
	}

	@keyframes bp-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.5rem) rotate(-6deg) scale(1.1);
		}
		65% {
			transform: translateY(-0.24rem) rotate(5deg) scale(1.05);
		}
	}

	@keyframes ft-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.15rem) scale(0.5);
		}
		28% {
			opacity: 0.92;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.25rem) scale(1.3);
		}
	}

	@keyframes ft-wagon-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.24rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.98);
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
			min-width: 11rem;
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
		.ss-helper,
		.bp-helper,
		.ft-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.ss-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.ss-window {
			left: 2%;
			top: 2.6rem;
			width: 4.9rem;
			height: 3.4rem;
			border-width: 2.5px;
		}
		.ss-window-sun {
			right: 0.35rem;
			top: 0.3rem;
			width: 1.05rem;
			height: 1.05rem;
		}
		.ss-window-cloud {
			width: 1.5rem;
			height: 0.58rem;
		}
		.ss-window-cloud.c1 {
			left: 0.35rem;
			top: 0.8rem;
		}
		.ss-window-cloud.c2 {
			right: 1.4rem;
			top: 1.75rem;
			width: 1.2rem;
			height: 0.48rem;
		}
		.ss-shelf-row {
			gap: 0.25rem;
			margin-top: 2.5rem;
		}
		.ss-step {
			width: 5.08rem;
		}
		.ss-slot {
			height: 4.8rem;
			border-radius: 0.65rem;
			border-width: 2px;
		}
		.ss-slot-basket {
			width: 4.1rem;
			gap: 0.02rem;
		}
		.ss-slot-fruit {
			width: 1.12rem;
			height: 1.12rem;
		}
		.ss-slot-num {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.76rem;
			left: -0.32rem;
			top: -0.32rem;
			border-width: 1.5px;
		}
		.ss-block {
			height: 0.82rem;
			border-width: 2.5px;
		}
		.ss-step[data-rank='2'] .ss-block {
			height: 2.15rem;
		}
		.ss-step[data-rank='3'] .ss-block {
			height: 3.5rem;
		}
		.ss-piles-row {
			gap: 0.4rem;
			min-height: 5.4rem;
		}
		.ss-pile {
			width: 5.35rem;
		}
		.ss-pile-fruits {
			width: 4.55rem;
			min-height: 2.55rem;
			padding: 0.18rem 0.1rem;
			gap: 0.02rem;
		}
		.ss-pile-fruit {
			width: 1.18rem;
			height: 1.18rem;
		}
		.ss-pile-base {
			width: 4.85rem;
			height: 1.35rem;
			border-width: 2.5px;
		}

		/* B mobile */
		.bp-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.bp-sun {
			right: 0.9rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.bp-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.bp-cloud.c2 {
			right: 3.9rem;
			top: 2.05rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.bp-blanket {
			left: 3%;
			right: 3%;
			top: 41%;
			bottom: 17%;
			background-size: 1.45rem 1.45rem;
		}
		.bp-bunnies {
			gap: 0.1rem;
			margin-top: 3.25rem;
			padding: 0 0.15rem;
		}
		.bp-bunny {
			max-width: 5.2rem;
			padding: 0.2rem 0.05rem 0.25rem;
		}
		.bp-bunny-rank {
			width: 1.32rem;
			height: 1.32rem;
			font-size: 0.74rem;
			left: 0;
			top: 0.05rem;
			border-width: 1.5px;
		}
		.bp-bunny-face {
			width: 2.75rem;
			height: 2.75rem;
		}
		.bp-bunny.rank-2 .bp-bunny-face {
			width: 3.4rem;
			height: 3.4rem;
		}
		.bp-bunny.rank-3 .bp-bunny-face {
			width: 4.05rem;
			height: 4.05rem;
		}
		.bp-plate {
			width: 3.55rem;
			min-height: 0.96rem;
			padding: 0.04rem 0.18rem;
			border-width: 2px;
		}
		.bp-plate-fruit {
			width: 0.68rem;
			height: 0.68rem;
		}
		.bp-bunny-name {
			font-size: 0.55rem;
			padding: 0.06rem 0.32rem;
			margin-top: 0.12rem;
		}
		.bp-bowls {
			gap: 0.25rem;
			min-height: 5.5rem;
		}
		.bp-bowl {
			width: 4.85rem;
		}
		.bp-bowl-fruits {
			width: 3.9rem;
			min-height: 2.4rem;
			padding: 0.16rem 0.08rem;
			gap: 0.02rem;
		}
		.bp-bowl-fruit {
			width: 1.08rem;
			height: 1.08rem;
		}
		.bp-bowl-dish {
			width: 4.35rem;
			height: 1.3rem;
			border-width: 2.5px;
		}

		/* C mobile */
		.ft-stage {
			min-height: 27rem;
			padding: 0.6rem 0.2rem 0.55rem;
		}
		.ft-sun {
			right: 0.9rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.ft-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.ft-cloud.c2 {
			right: 3.9rem;
			top: 2.05rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.ft-platform {
			left: 2.5%;
			right: 2.5%;
			top: 45%;
			bottom: 3%;
			border-width: 2.5px;
		}
		.ft-train {
			gap: 0.26rem;
			margin-top: 2.35rem;
			padding-bottom: 0.45rem;
		}
		.ft-engine {
			width: 4.05rem;
			height: 3.85rem;
			margin-right: 0.05rem;
		}
		.ft-engine-cab {
			width: 2.05rem;
			height: 2.55rem;
			border-width: 2.5px;
		}
		.ft-engine-boiler {
			left: 1.72rem;
			width: 2.3rem;
			height: 1.9rem;
			border-width: 2.5px;
		}
		.ft-funnel {
			left: 0.55rem;
			top: -1.05rem;
			width: 0.66rem;
			height: 1rem;
			border-width: 2px;
		}
		.ft-dome {
			left: 0.5rem;
			top: -1.55rem;
			width: 0.74rem;
			height: 0.64rem;
			border-width: 2px;
		}
		.ft-steam {
			left: 3.1rem;
			top: -0.1rem;
		}
		.ft-steam.s2 {
			left: 2.9rem;
		}
		.ft-engine .ft-wheel {
			width: 1.08rem;
			height: 1.08rem;
			bottom: -0.34rem;
			border-width: 2px;
		}
		.ft-engine .ft-wheel.w1 {
			left: 0.3rem;
		}
		.ft-engine .ft-wheel.w2 {
			left: 1.6rem;
		}
		.ft-engine .ft-wheel.w3 {
			right: 0.2rem;
		}
		.ft-wagon {
			width: 3.3rem;
			height: 3.55rem;
			border-width: 2.5px;
		}
		.ft-wagon-num {
			width: 1.25rem;
			height: 1.25rem;
			font-size: 0.72rem;
			left: -0.3rem;
			top: -0.36rem;
			border-width: 1.5px;
		}
		.ft-wagon-bed {
			width: 2.7rem;
			height: 2.2rem;
			gap: 0.01rem;
		}
		.ft-wagon-fruit {
			width: 0.84rem;
			height: 0.84rem;
		}
		.ft-wagon .ft-wheel {
			width: 0.95rem;
			height: 0.95rem;
			bottom: -0.36rem;
			border-width: 2px;
		}
		.ft-wagon .ft-wheel.w1 {
			left: 0.25rem;
		}
		.ft-wagon .ft-wheel.w2 {
			right: 0.25rem;
		}
		.ft-rail {
			width: 94%;
			height: 0.95rem;
			margin-top: -0.25rem;
		}
		.ft-piles {
			gap: 0.35rem;
			margin-top: 1.25rem;
		}
		.ft-pile {
			width: 5rem;
			min-height: 4.35rem;
			padding: 0.28rem 0.2rem 0.5rem;
			border-width: 2.5px;
		}
		.ft-pile-fruits {
			width: 4.05rem;
			min-height: 2.55rem;
			gap: 0.02rem;
		}
		.ft-pile-fruit {
			width: 1.1rem;
			height: 1.1rem;
		}
		.ft-pile-done {
			width: 5rem;
			height: 4.35rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.ss-pip,
		.bp-pip,
		.ft-pip,
		.ss-slot,
		.ss-slot-num,
		.ss-pile,
		.ss-pile-fruits,
		.ss-pile-base,
		.bp-bunny,
		.bp-bunny-rank,
		.bp-plate,
		.bp-bowl,
		.bp-bowl-fruits,
		.bp-bowl-dish,
		.ft-wagon,
		.ft-wagon-num,
		.ft-wagon-bed,
		.ft-pile {
			transition: none;
		}
		.ss-spark,
		.bp-spark,
		.ft-spark,
		.ss-window-cloud,
		.bp-cloud,
		.ft-cloud,
		.ss-slot.ready,
		.ss-slot.wrong,
		.ss-slot.correct,
		.ss-pile.wrong,
		.bp-bunny.ready-target .bp-bunny-face,
		.bp-bunny.wrong,
		.bp-bunny.correct,
		.bp-bowl.wrong,
		.ft-steam,
		.ft-wagon.latest,
		.ft-pile.wrong {
			animation: none;
		}
		.ss-burst,
		.bp-burst,
		.ft-burst {
			display: none;
		}
		.ss-ghost,
		.bp-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
