<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One less redesign, round 3 (Pond stepping stones
	 * interaction + sticker/UI iterations).
	 * Three iterations of the chosen round-1 mechanic C Pond stepping stones
	 * over the same four demo boards, using the shared realistic fruit.* and
	 * shared realistic bunny face.happy stickers:
	 *   A Golden afternoon pond — golden-hour pond; tap the back-one pebble and a golden lotus blooms where the frog lands.
	 *   B Bunny's backyard pond — sunny backyard pond with Bunny watching; drag the frog onto an option stone or tap it.
	 *   C Moonlit firefly pond   — moonlit night pond; tap the back-one moonlit pebble and fireflies gather over the landing stone.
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
		pluralFruit,
		type OneLessDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/one-less-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const HOP_MS = 280;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const WISPS = [
		{ x: '-3.2rem', y: '-1.6rem', gx: '-1.25rem', gy: '-1.15rem', d: 0 },
		{ x: '3.3rem', y: '-1.4rem', gx: '1.25rem', gy: '-1.2rem', d: 60 },
		{ x: '-3.6rem', y: '0.7rem', gx: '-1.5rem', gy: '0.1rem', d: 30 },
		{ x: '3.5rem', y: '0.9rem', gx: '1.45rem', gy: '0.15rem', d: 90 },
		{ x: '-1.4rem', y: '2.8rem', gx: '-0.55rem', gy: '0.95rem', d: 120 },
		{ x: '1.6rem', y: '2.9rem', gx: '0.6rem', gy: '1rem', d: 45 }
	] as const;
	const WILLOW_LEAVES = [0, 1, 2, 3, 4, 5, 6, 7];
	const STARS = [
		{ l: '6%', t: '10%', s: 0.16, d: 0 },
		{ l: '15%', t: '21%', s: 0.11, d: 600 },
		{ l: '24%', t: '7%', s: 0.18, d: 1200 },
		{ l: '33%', t: '16%', s: 0.12, d: 300 },
		{ l: '43%', t: '6%', s: 0.15, d: 900 },
		{ l: '52%', t: '19%', s: 0.11, d: 1500 },
		{ l: '60%', t: '9%', s: 0.17, d: 450 },
		{ l: '70%', t: '22%', s: 0.12, d: 1050 },
		{ l: '78%', t: '6%', s: 0.14, d: 250 },
		{ l: '88%', t: '25%', s: 0.16, d: 750 },
		{ l: '94%', t: '34%', s: 0.12, d: 1350 }
	];
	const FIREFLIES = [
		{ l: '9%', t: '46%', d: 0, dur: 2.8 },
		{ l: '19%', t: '58%', d: 500, dur: 3.4 },
		{ l: '31%', t: '67%', d: 1200, dur: 2.6 },
		{ l: '47%', t: '52%', d: 800, dur: 3.2 },
		{ l: '62%', t: '63%', d: 300, dur: 2.9 },
		{ l: '76%', t: '49%', d: 1000, dur: 3.5 },
		{ l: '86%', t: '70%', d: 1600, dur: 3.1 }
	];
	const PETALS = [0, 1, 2, 3, 4, 5];

	type PondFeedback = 'correct' | 'wrong' | null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/one-less', { locale }));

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
	const gpTimers = makeTimers();
	const bpTimers = makeTimers();
	const mpTimers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}
	function equationFor(board: OneLessDemoBoard, feedback: PondFeedback): string {
		return feedback === 'correct'
			? `${board.shown} − 1 = ${board.answer}`
			: `${board.shown} − 1 = ?`;
	}

	// ── A — Golden afternoon pond ───────────────────────────────────────────
	let gpBoard = $state(0);
	let gpPips = $state<boolean[]>([false, false, false]);
	let gpDone = $state(false);
	let gpFeedback = $state<PondFeedback>(null);
	let gpWrong = $state<number | null>(null);
	let gpRight = $state<number | null>(null);
	let gpMisses = $state(0);
	let gpFrogAt = $state(DEMO_BOARDS[0].shown);
	let gpHopping = $state(false);
	let gpLanded = $state(false);

	const gpCurrent = $derived(DEMO_BOARDS[gpBoard] ?? DEMO_BOARDS[0]);
	const gpPipCount = $derived(gpPips.filter(Boolean).length);
	const gpStones = $derived.by(() => {
		const c = gpCurrent;
		return Array.from({ length: c.maxOption }, (_, index) => {
			const value = index + 1;
			const landed = gpLanded && value === c.answer && gpFeedback !== null;
			return {
				value,
				option: c.options.includes(value),
				frog: gpFrogAt === value,
				landed,
				good: landed && gpFeedback === 'correct',
				wrong: gpFeedback === 'wrong' && gpWrong === value
			};
		});
	});
	const gpShownLess = $derived(gpLanded && gpFeedback !== null);
	const gpHelper = $derived.by(() => {
		const c = gpCurrent;
		if (gpFeedback === 'correct')
			return `The frog hopped back to ${c.answer}! One less than ${c.shown} is ${c.answer}, and a golden lotus blooms.`;
		if (gpFeedback === 'wrong') {
			return gpLanded
				? `The frog hopped back one stone to ${c.answer}. Tap ${c.answer}!`
				: 'Hop! The frog is hopping back one stone…';
		}
		return `The frog sits on ${c.shown}. Count the ${c.shown} ${pluralFruit(c.fruit)} on the dock, then tap the stone one step back for one less.`;
	});

	function gpStart(): void {
		gpTimers.clear();
		gpBoard = 0;
		gpPips = [false, false, false];
		gpDone = false;
		gpFeedback = null;
		gpWrong = null;
		gpRight = null;
		gpMisses = 0;
		gpFrogAt = DEMO_BOARDS[0].shown;
		gpHopping = false;
		gpLanded = false;
	}
	function gpAnswer(value: number): void {
		if (gpDone || gpFeedback !== null) return;
		const board = gpBoard;
		const c = gpCurrent;
		if (value === c.answer) {
			gpWrong = null;
			gpRight = value;
			gpFeedback = 'correct';
			gpFrogAt = c.answer;
			gpHopping = true;
			gpLanded = false;
			gpTimers.later(HOP_MS, () => {
				if (!alive) return;
				gpHopping = false;
				gpLanded = true;
			});
			gpTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				gpPips = gpPips.map((done, index) => (index === board ? true : done));
				gpFeedback = null;
				gpRight = null;
				gpHopping = false;
				gpLanded = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					gpDone = true;
				} else {
					gpBoard = board + 1;
					gpFrogAt = DEMO_BOARDS[board + 1].shown;
				}
			});
		} else {
			gpRight = null;
			gpWrong = value;
			gpFeedback = 'wrong';
			gpMisses += 1;
			gpFrogAt = c.answer;
			gpHopping = true;
			gpLanded = false;
			gpTimers.later(HOP_MS, () => {
				if (!alive) return;
				gpHopping = false;
				gpLanded = true;
			});
			gpTimers.later(WRONG_MS, () => {
				if (!alive) return;
				gpFeedback = null;
				gpWrong = null;
				gpLanded = false;
				gpHopping = false;
				gpFrogAt = c.shown;
			});
		}
	}

	// ── B — Bunny's backyard pond ───────────────────────────────────────────
	let bpBoard = $state(0);
	let bpPips = $state<boolean[]>([false, false, false]);
	let bpDone = $state(false);
	let bpFeedback = $state<PondFeedback>(null);
	let bpWrong = $state<number | null>(null);
	let bpRight = $state<number | null>(null);
	let bpMisses = $state(0);
	let bpFrogAt = $state(DEMO_BOARDS[0].shown);
	let bpHopping = $state(false);
	let bpLanded = $state(false);
	let bpDragActive = $state(false);
	let bpHoverValue = $state<number | null>(null);
	let bpGhost = $state<{ x: number; y: number } | null>(null);
	let bpSpring = $state(false);
	let bpPointerId = -1;
	let bpStartX = 0;
	let bpStartY = 0;
	let bpMoved = false;
	let bpSuppressClick = false;

	const bpCurrent = $derived(DEMO_BOARDS[bpBoard] ?? DEMO_BOARDS[0]);
	const bpPipCount = $derived(bpPips.filter(Boolean).length);
	const bpStones = $derived.by(() => {
		const c = bpCurrent;
		return Array.from({ length: c.maxOption }, (_, index) => {
			const value = index + 1;
			const landed = bpLanded && value === c.answer && bpFeedback !== null;
			return {
				value,
				option: c.options.includes(value),
				frog: bpFrogAt === value,
				landed,
				good: landed && bpFeedback === 'correct',
				wrong: bpFeedback === 'wrong' && bpWrong === value
			};
		});
	});
	const bpShownLess = $derived(bpLanded && bpFeedback !== null);
	const bpHelper = $derived.by(() => {
		const c = bpCurrent;
		if (bpFeedback === 'correct')
			return `The frog hopped back to ${c.answer}! One less than ${c.shown} is ${c.answer}.`;
		if (bpFeedback === 'wrong') {
			return bpLanded
				? `The frog hopped back one stone to ${c.answer}. Tap ${c.answer}!`
				: 'Hop! The frog is hopping back one stone…';
		}
		if (bpDragActive) {
			return bpHoverValue !== null
				? `Release to hop to stone ${bpHoverValue}!`
				: 'Drop the frog on the stone that is one less…';
		}
		return `The frog sits on ${c.shown}. Count the ${c.shown} ${pluralFruit(c.fruit)} on the dock, then drag the frog — or tap the stone — one step back for one less.`;
	});

	function resetBpDrag(): void {
		bpPointerId = -1;
		bpMoved = false;
		bpDragActive = false;
		bpHoverValue = null;
		bpGhost = null;
	}
	function bpStart(): void {
		bpTimers.clear();
		bpBoard = 0;
		bpPips = [false, false, false];
		bpDone = false;
		bpFeedback = null;
		bpWrong = null;
		bpRight = null;
		bpMisses = 0;
		bpFrogAt = DEMO_BOARDS[0].shown;
		bpHopping = false;
		bpLanded = false;
		bpSpring = false;
		bpSuppressClick = false;
		resetBpDrag();
	}
	function bpAnswer(value: number): void {
		if (bpDone || bpFeedback !== null) return;
		resetBpDrag();
		bpSpring = false;
		const board = bpBoard;
		const c = bpCurrent;
		if (value === c.answer) {
			bpWrong = null;
			bpRight = value;
			bpFeedback = 'correct';
			bpFrogAt = c.answer;
			bpHopping = true;
			bpLanded = false;
			bpTimers.later(HOP_MS, () => {
				if (!alive) return;
				bpHopping = false;
				bpLanded = true;
			});
			bpTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				bpPips = bpPips.map((done, index) => (index === board ? true : done));
				bpFeedback = null;
				bpRight = null;
				bpHopping = false;
				bpLanded = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					bpDone = true;
				} else {
					bpBoard = board + 1;
					bpFrogAt = DEMO_BOARDS[board + 1].shown;
				}
			});
		} else {
			bpRight = null;
			bpWrong = value;
			bpFeedback = 'wrong';
			bpMisses += 1;
			bpFrogAt = c.answer;
			bpHopping = true;
			bpLanded = false;
			bpTimers.later(HOP_MS, () => {
				if (!alive) return;
				bpHopping = false;
				bpLanded = true;
			});
			bpTimers.later(WRONG_MS, () => {
				if (!alive) return;
				bpFeedback = null;
				bpWrong = null;
				bpLanded = false;
				bpHopping = false;
				bpFrogAt = c.shown;
			});
		}
	}
	function bpDropValueAt(x: number, y: number): number | null {
		const under = document.elementFromPoint(x, y) as Element | null;
		const stone = under?.closest?.('.bp-stone.option') as HTMLElement | null;
		if (!stone || stone.hasAttribute('disabled')) return null;
		const value = Number(stone.getAttribute('data-value'));
		return Number.isFinite(value) && value > 0 ? value : null;
	}
	function bpDown(event: PointerEvent): void {
		if (!alive || bpDone || bpFeedback !== null || bpDragActive) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bpPointerId = event.pointerId;
		bpStartX = event.clientX;
		bpStartY = event.clientY;
		bpMoved = false;
		bpDragActive = false;
		bpHoverValue = null;
		bpGhost = null;
	}
	function bpMove(event: PointerEvent): void {
		if (!alive || bpPointerId === -1 || event.pointerId !== bpPointerId) return;
		if (bpDone || bpFeedback !== null) {
			resetBpDrag();
			return;
		}
		if (!bpMoved) {
			if (Math.hypot(event.clientX - bpStartX, event.clientY - bpStartY) < DRAG_THRESHOLD) return;
			bpMoved = true;
			bpDragActive = true;
			bpSpring = false;
		}
		bpGhost = { x: event.clientX, y: event.clientY };
		bpHoverValue = bpDropValueAt(event.clientX, event.clientY);
	}
	function bpUp(event: PointerEvent): void {
		if (bpPointerId === -1 || event.pointerId !== bpPointerId) return;
		const wasMoved = bpMoved;
		const hovered = bpHoverValue;
		const dropValue = wasMoved && alive ? bpDropValueAt(event.clientX, event.clientY) : null;
		resetBpDrag();
		if (!wasMoved) return;
		bpSuppressClick = true;
		bpTimers.later(0, () => {
			bpSuppressClick = false;
		});
		const value = dropValue ?? hovered;
		if (value !== null && !bpDone && bpFeedback === null) {
			bpAnswer(value);
		} else if (!bpDone && bpFeedback === null) {
			bpSpring = true;
			bpTimers.later(300, () => {
				if (!alive) return;
				bpSpring = false;
			});
		}
	}
	function bpCancel(event: PointerEvent): void {
		if (bpPointerId === -1 || event.pointerId !== bpPointerId) return;
		const wasMoved = bpMoved;
		resetBpDrag();
		if (wasMoved && !bpDone && bpFeedback === null) {
			bpSpring = true;
			bpTimers.later(300, () => {
				if (!alive) return;
				bpSpring = false;
			});
		}
	}
	function bpClick(value: number): void {
		if (bpSuppressClick || bpDragActive) return;
		bpAnswer(value);
	}

	// ── C — Moonlit firefly pond ────────────────────────────────────────────
	let mpBoard = $state(0);
	let mpPips = $state<boolean[]>([false, false, false]);
	let mpDone = $state(false);
	let mpFeedback = $state<PondFeedback>(null);
	let mpWrong = $state<number | null>(null);
	let mpRight = $state<number | null>(null);
	let mpMisses = $state(0);
	let mpFrogAt = $state(DEMO_BOARDS[0].shown);
	let mpHopping = $state(false);
	let mpLanded = $state(false);

	const mpCurrent = $derived(DEMO_BOARDS[mpBoard] ?? DEMO_BOARDS[0]);
	const mpPipCount = $derived(mpPips.filter(Boolean).length);
	const mpStones = $derived.by(() => {
		const c = mpCurrent;
		return Array.from({ length: c.maxOption }, (_, index) => {
			const value = index + 1;
			const landed = mpLanded && value === c.answer && mpFeedback !== null;
			return {
				value,
				option: c.options.includes(value),
				frog: mpFrogAt === value,
				landed,
				good: landed && mpFeedback === 'correct',
				wrong: mpFeedback === 'wrong' && mpWrong === value
			};
		});
	});
	const mpShownLess = $derived(mpLanded && mpFeedback !== null);
	const mpHelper = $derived.by(() => {
		const c = mpCurrent;
		if (mpFeedback === 'correct')
			return `The frog hopped back to ${c.answer}! One less than ${c.shown} is ${c.answer}, and fireflies gather round.`;
		if (mpFeedback === 'wrong') {
			return mpLanded
				? `The frog hopped back one stone to ${c.answer}. Tap ${c.answer}!`
				: 'Hop! The frog is hopping back one stone…';
		}
		return `The frog sits on ${c.shown}. Count the ${c.shown} ${pluralFruit(c.fruit)} on the dock, then tap the moonlit stone one step back for one less.`;
	});

	function mpStart(): void {
		mpTimers.clear();
		mpBoard = 0;
		mpPips = [false, false, false];
		mpDone = false;
		mpFeedback = null;
		mpWrong = null;
		mpRight = null;
		mpMisses = 0;
		mpFrogAt = DEMO_BOARDS[0].shown;
		mpHopping = false;
		mpLanded = false;
	}
	function mpAnswer(value: number): void {
		if (mpDone || mpFeedback !== null) return;
		const board = mpBoard;
		const c = mpCurrent;
		if (value === c.answer) {
			mpWrong = null;
			mpRight = value;
			mpFeedback = 'correct';
			mpFrogAt = c.answer;
			mpHopping = true;
			mpLanded = false;
			mpTimers.later(HOP_MS, () => {
				if (!alive) return;
				mpHopping = false;
				mpLanded = true;
			});
			mpTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				mpPips = mpPips.map((done, index) => (index === board ? true : done));
				mpFeedback = null;
				mpRight = null;
				mpHopping = false;
				mpLanded = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					mpDone = true;
				} else {
					mpBoard = board + 1;
					mpFrogAt = DEMO_BOARDS[board + 1].shown;
				}
			});
		} else {
			mpRight = null;
			mpWrong = value;
			mpFeedback = 'wrong';
			mpMisses += 1;
			mpFrogAt = c.answer;
			mpHopping = true;
			mpLanded = false;
			mpTimers.later(HOP_MS, () => {
				if (!alive) return;
				mpHopping = false;
				mpLanded = true;
			});
			mpTimers.later(WRONG_MS, () => {
				if (!alive) return;
				mpFeedback = null;
				mpWrong = null;
				mpLanded = false;
				mpHopping = false;
				mpFrogAt = c.shown;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			gpTimers.clear();
			bpTimers.clear();
			mpTimers.clear();
			iteration = key;
			if (key === 'A') gpStart();
			else if (key === 'B') bpStart();
			else mpStart();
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
		if (iteration === 'A') gpStart();
		else if (iteration === 'B') bpStart();
		else mpStart();
	}
	function onWindowPointerDown(event: PointerEvent): void {
		if (iteration !== 'B' || bpDone || bpFeedback !== null || bpDragActive) return;
		const target = event.target as Element | null;
		const frogEl = target?.closest?.('.bp-frog.grabbable') ?? null;
		const stoneEl = target?.closest?.('.bp-stone') ?? null;
		const holder = (frogEl ?? stoneEl)?.closest('.bp-stone') ?? null;
		if (!holder || !holder.querySelector('.bp-frog.grabbable')) return;
		bpDown(event);
	}
	function onWindowPointerMove(event: PointerEvent): void {
		bpMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		bpUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		bpCancel(event);
	}
	onDestroy(() => {
		alive = false;
		gpTimers.clear();
		bpTimers.clear();
		mpTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: gpDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${gpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: gpDone ? '—' : equationFor(gpCurrent, gpFeedback),
				progress: gpDone ? '—' : `${gpFeedback === 'correct' ? 1 : 0} / 1`,
				choice:
					gpDone || gpFeedback === null
						? '—'
						: gpFeedback === 'correct'
							? `Hopped to ${gpCurrent.answer} ✓`
							: `Hopped to ${gpWrong} · not one less`,
				result: gpDone ? 'done' : (gpFeedback ?? 'idle'),
				misses: gpMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: bpDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: bpDone ? '—' : equationFor(bpCurrent, bpFeedback),
				progress: bpDone ? '—' : `${bpFeedback === 'correct' ? 1 : 0} / 1`,
				choice:
					bpDone || bpFeedback === null
						? '—'
						: bpFeedback === 'correct'
							? `Hopped to ${bpCurrent.answer} ✓`
							: `Hopped to ${bpWrong} · not one less`,
				result: bpDone ? 'done' : (bpFeedback ?? 'idle'),
				misses: bpMisses
			};
		}
		return {
			board: mpDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${mpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: mpDone ? '—' : equationFor(mpCurrent, mpFeedback),
			progress: mpDone ? '—' : `${mpFeedback === 'correct' ? 1 : 0} / 1`,
			choice:
				mpDone || mpFeedback === null
					? '—'
					: mpFeedback === 'correct'
						? `Hopped to ${mpCurrent.answer} ✓`
						: `Hopped to ${mpWrong} · not one less`,
			result: mpDone ? 'done' : (mpFeedback ?? 'idle'),
			misses: mpMisses
		};
	});
</script>

{#snippet frogSvg()}
	<svg viewBox="0 0 64 56" aria-hidden="true" focusable="false">
		<ellipse cx="14" cy="48" rx="10" ry="5" fill="#4f9f4a" />
		<ellipse cx="50" cy="48" rx="10" ry="5" fill="#4f9f4a" />
		<ellipse cx="32" cy="36" rx="22" ry="16" fill="#7fc95b" />
		<ellipse cx="32" cy="43" rx="13" ry="8" fill="#d7f2b8" />
		<circle cx="21" cy="19" r="10" fill="#7fc95b" />
		<circle cx="43" cy="19" r="10" fill="#7fc95b" />
		<circle cx="21" cy="18" r="6.4" fill="#ffffff" />
		<circle cx="43" cy="18" r="6.4" fill="#ffffff" />
		<circle cx="22.6" cy="19" r="3.2" fill="#2f4a2a" />
		<circle cx="44.6" cy="19" r="3.2" fill="#2f4a2a" />
		<circle cx="23.7" cy="17.6" r="1.1" fill="#ffffff" />
		<circle cx="45.7" cy="17.6" r="1.1" fill="#ffffff" />
		<ellipse cx="14" cy="34" rx="3.4" ry="2.2" fill="#f4a3a3" opacity="0.75" />
		<ellipse cx="50" cy="34" rx="3.4" ry="2.2" fill="#f4a3a3" opacity="0.75" />
		<path
			d="M22,29 Q32,38 42,29"
			stroke="#2f4a2a"
			stroke-width="2.6"
			fill="none"
			stroke-linecap="round"
		/>
	</svg>
{/snippet}

<svelte:head>
	<title>Lumi — One less redesign round 3 (Pond stepping stones iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 3 (iterations) · not shipped</span>
		<h1>One less — Pond stepping stones iterations</h1>
		<p>
			Learning goal: <strong>{m.oless_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>oless_prompt_lead</code>/<code>
				oless_prompt_word
			</code>/<code>oless_prompt_tail</code>
			({m.oless_prompt_lead()}{m.oless_prompt_word()}{m.oless_prompt_tail()}) and hint
			<code>oless_hint</code>
			({m.oless_hint()}). Round 3 iterates the chosen round-1 mechanic
			<strong>C Pond stepping stones</strong>
			(main-picked after the user chose to go back to the round-1 trios) over the same four demo boards
			— Board 1 Level 1 / apple / shown 3 → one less 2 (options 4, 2), Board 2 Level 4 / banana / shown
			5 → one less 4 (options 2, 4, 6), Board 3 Level 7 / lemon / shown 7 → one less 6 (options 5, 6,
			8), Board 4 Level 10 / watermelon / shown 9 → one less 8 (options 7, 10, 8, 6). All three keep the
			core: the shown fruit pile sits on a wooden dock tray with a count chip beside a green-rimmed wicker
			“−1” lily pad, stepping stones numbered 1..maxOption run across the water, and the frog sits on
			the shown stone. Tap the right option stone and the frog hops back one stone to it, the landing
			stone blooms green, 6 sparks burst, the helper turns green with <code>correctTap</code>
			“Yes!”, the tray shows one less with a dashed spot and one fruit hops onto the −1 pad, a honey pip
			fills after the 1040 ms hold and the board advances; a wrong stone hops the frog to the true one-less
			stone with a honey ring and
			<code>Tap N!</code>, corals the tapped stone and locks every stone for 900 ms before the frog
			returns. <strong>A Golden afternoon pond</strong>
			— a rich golden-hour storybook pond: amber low sun with glow, warm rose-gold sky, drifting soft
			clouds, layered golden hills, a drooping willow branch and cattails, 5 lily pads, 4 blooms, water
			shimmer, 3 butterflies and tiny flowers, a wooden dock with slatted tray and −1 lily pad; smooth
			river-pebble stones with carved honey numerals and a honey lotus-bud badge on option stones; on
			a right landing a golden lotus flower blooms open on the stone.
			<strong>B Bunny's backyard pond</strong>
			— a sunny backyard pond with a picket fence, sunflowers, daisies, a watering can, a terracotta pot,
			reeds, lily pads and blooms, a wooden dock with slatted fruit tray and −1 pad, and the shared realistic
			bunny <code>face.happy</code> sticker sitting on the bank beside the tray watching; you can
			drag the frog off the shown stone onto an option stone (8 px lift, grabbed frog follows the
			pointer, hover glow, release away springs back with no penalty) or simply tap the option
			stone. <strong>C Moonlit firefly pond</strong>
			— a deep indigo and violet night sky with stars, a glowing crescent moon, silhouetted hills, dark
			teal water with a moon reflection and shimmer streaks, reeds, 5 lily pads, 4 glowing night blooms
			and 7 blinking fireflies, wooden dock tray and −1 pad; pale moonlit pebbles with honey-lit numerals
			and a subtle glow on option stones; on a right landing the stone lights green-gold, a night lotus
			blooms and fireflies swirl and gather over the landing stone. Shared art only: the 10 approved shared
			realistic <code>fruit.*</code> stickers, the shared bunny
			<code>face.happy</code> sticker in B, and no new stickers, art keys or messages. Every iteration
			ends with Confetti and Play again.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One less pond iterations">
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
				{#if gpDone}
					<div class="proto-done">
						<Confetti />
						<div class="gp-win-art" aria-hidden="true">
							<span class="gp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="gp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="gp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={gpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {gpBoard + 1} of {TOTAL_DEMO_BOARDS} · {gpCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p
						class="gp-helper"
						class:good={gpFeedback === 'correct'}
						class:retry={gpFeedback === 'wrong' && gpLanded}
						aria-live="polite"
					>
						{gpHelper}
					</p>
					<div class="gp-pips" aria-hidden="true">
						{#each gpPips as done, index (index)}
							<span class="gp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="gp-stage" data-feedback={gpFeedback ?? ''} data-board={gpBoard + 1}>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-sun-glow" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true"></span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-cloud c3" aria-hidden="true"></span>
						<span class="gp-hill back" aria-hidden="true"></span>
						<span class="gp-hill mid" aria-hidden="true"></span>
						<span class="gp-hill front" aria-hidden="true"></span>
						<span class="gp-willow" aria-hidden="true">
							{#each WILLOW_LEAVES as leaf (leaf)}<i></i>{/each}
						</span>
						<span class="gp-reeds left" aria-hidden="true"></span>
						<span class="gp-reeds right" aria-hidden="true"></span>
						<span class="gp-water" aria-hidden="true"></span>
						<span class="gp-shimmer s1" aria-hidden="true"></span>
						<span class="gp-shimmer s2" aria-hidden="true"></span>
						<span class="gp-shimmer s3" aria-hidden="true"></span>
						<span class="gp-lily l1" aria-hidden="true"><i class="gp-bloom"></i></span>
						<span class="gp-lily l2" aria-hidden="true"><i class="gp-bloom"></i></span>
						<span class="gp-lily l3" aria-hidden="true"></span>
						<span class="gp-lily l4" aria-hidden="true"><i class="gp-bloom"></i></span>
						<span class="gp-lily l5" aria-hidden="true"><i class="gp-bloom"></i></span>
						<span class="gp-butterfly f1" aria-hidden="true"></span>
						<span class="gp-butterfly f2" aria-hidden="true"></span>
						<span class="gp-butterfly f3" aria-hidden="true"></span>
						<div class="gp-dock">
							<div class="gp-tray" class:one-less={gpShownLess}>
								<div class="gp-fruits" aria-hidden="true">
									{#each range(gpCurrent.shown) as i (i)}
										{#if gpShownLess && i === gpCurrent.shown - 1}
											<span class="gp-fruit-spot"></span>
										{:else}
											<span class="gp-fruit"><FruitArt fruit={gpCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="gp-tray-count">
									{gpShownLess ? gpCurrent.answer : gpCurrent.shown}
								</span>
							</div>
							<div class="gp-pad" class:got={gpShownLess} aria-hidden="true">
								<span class="gp-pad-leaf"></span>
								<span class="gp-pad-minus">−1</span>
								{#if gpShownLess}
									<span class="gp-pad-mini">
										<FruitArt fruit={gpCurrent.fruit} i={gpCurrent.shown - 1} />
									</span>
								{/if}
							</div>
						</div>
						<div class="gp-path" role="group" aria-label={`One less than ${gpCurrent.shown}`}>
							{#each gpStones as stone (stone.value)}
								{#if stone.option}
									<button
										class="gp-stone option"
										class:landed={stone.landed}
										class:good={stone.good}
										class:wrong={stone.wrong}
										data-value={stone.value}
										type="button"
										disabled={gpFeedback !== null}
										aria-label={`Stone ${stone.value}`}
										onclick={() => gpAnswer(stone.value)}
									>
										<span class="gp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if !stone.good}
											<span class="gp-bud" aria-hidden="true"></span>
										{/if}
										{#if stone.frog}
											<span class="gp-frog" class:hop={gpHopping} aria-hidden="true">
												{@render frogSvg()}
											</span>
										{/if}
										{#if stone.good}
											<span class="gp-lotus" aria-hidden="true">
												{#each PETALS as petal (petal)}<i></i>{/each}
												<b></b>
											</span>
											<span class="gp-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="gp-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{:else}
									<span class="gp-stone decor" data-value={stone.value}>
										<span class="gp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="gp-frog" class:hop={gpHopping} aria-hidden="true">
												{@render frogSvg()}
											</span>
										{/if}
									</span>
								{/if}
							{/each}
						</div>
					</div>
					<p
						class="feedback gp-feedback"
						class:good={gpFeedback === 'correct'}
						class:retry={gpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if gpFeedback === 'correct'}{m.correctTap()}{:else if gpFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p
						class="bp-helper"
						class:good={bpFeedback === 'correct'}
						class:retry={bpFeedback === 'wrong' && bpLanded}
						class:hint={bpDragActive && bpFeedback === null}
						aria-live="polite"
					>
						{bpHelper}
					</p>
					<div class="bp-pips" aria-hidden="true">
						{#each bpPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="bp-stage"
						data-feedback={bpFeedback ?? ''}
						data-board={bpBoard + 1}
						data-dragging={bpDragActive ? 'true' : 'false'}
						data-hover={bpHoverValue ?? ''}
					>
						<span class="bp-sky" aria-hidden="true"></span>
						<span class="bp-sun" aria-hidden="true"></span>
						<span class="bp-cloud c1" aria-hidden="true"></span>
						<span class="bp-cloud c2" aria-hidden="true"></span>
						<span class="bp-hill back" aria-hidden="true"></span>
						<span class="bp-hill front" aria-hidden="true"></span>
						<span class="bp-bank" aria-hidden="true"></span>
						<span class="bp-fence" aria-hidden="true"></span>
						<span class="bp-grass" aria-hidden="true"></span>
						<span class="bp-sunflower s1" aria-hidden="true"><i></i></span>
						<span class="bp-sunflower s2" aria-hidden="true"><i></i></span>
						<span class="bp-daisy d1" aria-hidden="true"></span>
						<span class="bp-daisy d2" aria-hidden="true"></span>
						<span class="bp-daisy d3" aria-hidden="true"></span>
						<span class="bp-can" aria-hidden="true"><i></i></span>
						<span class="bp-pot" aria-hidden="true"><i></i></span>
						<span class="bp-reeds left" aria-hidden="true"></span>
						<span class="bp-reeds right" aria-hidden="true"></span>
						<span class="bp-water" aria-hidden="true"></span>
						<span class="bp-shimmer s1" aria-hidden="true"></span>
						<span class="bp-shimmer s2" aria-hidden="true"></span>
						<span class="bp-shimmer s3" aria-hidden="true"></span>
						<span class="bp-lily l1" aria-hidden="true"><i class="bp-bloom"></i></span>
						<span class="bp-lily l2" aria-hidden="true"><i class="bp-bloom"></i></span>
						<span class="bp-lily l3" aria-hidden="true"></span>
						<span class="bp-lily l4" aria-hidden="true"><i class="bp-bloom"></i></span>
						<span class="bp-lily l5" aria-hidden="true"><i class="bp-bloom"></i></span>
						<div class="bp-bunny" class:cheer={bpFeedback === 'correct'}>
							<BunnyFace emotion="happy" />
						</div>
						<div class="bp-dock">
							<div class="bp-tray" class:one-less={bpShownLess}>
								<div class="bp-fruits" aria-hidden="true">
									{#each range(bpCurrent.shown) as i (i)}
										{#if bpShownLess && i === bpCurrent.shown - 1}
											<span class="bp-fruit-spot"></span>
										{:else}
											<span class="bp-fruit"><FruitArt fruit={bpCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="bp-tray-count">
									{bpShownLess ? bpCurrent.answer : bpCurrent.shown}
								</span>
							</div>
							<div class="bp-pad" class:got={bpShownLess} aria-hidden="true">
								<span class="bp-pad-leaf"></span>
								<span class="bp-pad-minus">−1</span>
								{#if bpShownLess}
									<span class="bp-pad-mini">
										<FruitArt fruit={bpCurrent.fruit} i={bpCurrent.shown - 1} />
									</span>
								{/if}
							</div>
						</div>
						<div class="bp-path" role="group" aria-label={`One less than ${bpCurrent.shown}`}>
							{#each bpStones as stone (stone.value)}
								{#if stone.option}
									<button
										class="bp-stone option"
										class:landed={stone.landed}
										class:good={stone.good}
										class:wrong={stone.wrong}
										class:hot={bpDragActive && bpHoverValue === stone.value}
										data-value={stone.value}
										type="button"
										disabled={bpFeedback !== null}
										aria-label={`Stone ${stone.value}`}
										onclick={() => bpClick(stone.value)}
									>
										<span class="bp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="bp-frog" class:hop={bpHopping} aria-hidden="true">
												{@render frogSvg()}
											</span>
										{/if}
										{#if stone.good}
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
								{:else}
									<span
										class="bp-stone decor"
										class:source={bpDragActive && stone.frog}
										class:grabbable={stone.frog && bpFeedback === null}
										data-value={stone.value}
									>
										<span class="bp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											{#if bpFeedback === null}
												<span
													class="bp-frog grabbable"
													class:hop={bpHopping}
													class:lifted={bpDragActive}
													class:spring={bpSpring}
													role="img"
													aria-label={`Frog on stone ${stone.value}`}
													data-grabbed={bpDragActive ? 'true' : 'false'}
												>
													{@render frogSvg()}
												</span>
											{:else}
												<span class="bp-frog" class:hop={bpHopping} aria-hidden="true">
													{@render frogSvg()}
												</span>
											{/if}
										{/if}
									</span>
								{/if}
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
				{#if mpDone}
					<div class="proto-done">
						<Confetti />
						<div class="mp-win-art" aria-hidden="true">
							<span class="mp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="mp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={mpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {mpBoard + 1} of {TOTAL_DEMO_BOARDS} · {mpCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p
						class="mp-helper"
						class:good={mpFeedback === 'correct'}
						class:retry={mpFeedback === 'wrong' && mpLanded}
						aria-live="polite"
					>
						{mpHelper}
					</p>
					<div class="mp-pips" aria-hidden="true">
						{#each mpPips as done, index (index)}
							<span class="mp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="mp-stage" data-feedback={mpFeedback ?? ''} data-board={mpBoard + 1}>
						<span class="mp-sky" aria-hidden="true"></span>
						{#each STARS as star, index (index)}
							<i
								class="mp-star"
								style={`left:${star.l}; top:${star.t}; width:${star.s}rem; height:${star.s}rem; animation-delay:-${star.d}ms;`}
								aria-hidden="true"
							></i>
						{/each}
						<span class="mp-moon-glow" aria-hidden="true"></span>
						<span class="mp-moon" aria-hidden="true"></span>
						<span class="mp-hill back" aria-hidden="true"></span>
						<span class="mp-hill front" aria-hidden="true"></span>
						<span class="mp-reeds left" aria-hidden="true"></span>
						<span class="mp-reeds right" aria-hidden="true"></span>
						<span class="mp-water" aria-hidden="true"></span>
						<span class="mp-reflection" aria-hidden="true"></span>
						<span class="mp-shimmer s1" aria-hidden="true"></span>
						<span class="mp-shimmer s2" aria-hidden="true"></span>
						<span class="mp-shimmer s3" aria-hidden="true"></span>
						<span class="mp-lily l1" aria-hidden="true"><i class="mp-bloom"></i></span>
						<span class="mp-lily l2" aria-hidden="true"><i class="mp-bloom"></i></span>
						<span class="mp-lily l3" aria-hidden="true"></span>
						<span class="mp-lily l4" aria-hidden="true"><i class="mp-bloom"></i></span>
						<span class="mp-lily l5" aria-hidden="true"><i class="mp-bloom"></i></span>
						{#each FIREFLIES as fly, index (index)}
							<i
								class="mp-firefly"
								style={`left:${fly.l}; top:${fly.t}; animation-delay:-${fly.d}ms, -${fly.d}ms; animation-duration:${fly.dur}s, ${(fly.dur * 2.1).toFixed(1)}s;`}
								aria-hidden="true"
							></i>
						{/each}
						<div class="mp-dock">
							<div class="mp-tray" class:one-less={mpShownLess}>
								<div class="mp-fruits" aria-hidden="true">
									{#each range(mpCurrent.shown) as i (i)}
										{#if mpShownLess && i === mpCurrent.shown - 1}
											<span class="mp-fruit-spot"></span>
										{:else}
											<span class="mp-fruit"><FruitArt fruit={mpCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="mp-tray-count">
									{mpShownLess ? mpCurrent.answer : mpCurrent.shown}
								</span>
							</div>
							<div class="mp-pad" class:got={mpShownLess} aria-hidden="true">
								<span class="mp-pad-leaf"></span>
								<span class="mp-pad-minus">−1</span>
								{#if mpShownLess}
									<span class="mp-pad-mini">
										<FruitArt fruit={mpCurrent.fruit} i={mpCurrent.shown - 1} />
									</span>
								{/if}
							</div>
						</div>
						<div class="mp-path" role="group" aria-label={`One less than ${mpCurrent.shown}`}>
							{#each mpStones as stone (stone.value)}
								{#if stone.option}
									<button
										class="mp-stone option"
										class:landed={stone.landed}
										class:good={stone.good}
										class:wrong={stone.wrong}
										data-value={stone.value}
										type="button"
										disabled={mpFeedback !== null}
										aria-label={`Stone ${stone.value}`}
										onclick={() => mpAnswer(stone.value)}
									>
										<span class="mp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="mp-frog" class:hop={mpHopping} aria-hidden="true">
												{@render frogSvg()}
											</span>
										{/if}
										{#if stone.good}
											<span class="mp-lotus" aria-hidden="true">
												{#each PETALS as petal (petal)}<i></i>{/each}
												<b></b>
											</span>
											<span class="mp-swirl" aria-hidden="true">
												{#each WISPS as wisp, index (index)}
													<i
														class="mp-wisp"
														style={`--wx:${wisp.x}; --wy:${wisp.y}; --gx:${wisp.gx}; --gy:${wisp.gy}; --wd:${wisp.d}ms;`}
													></i>
												{/each}
											</span>
											<span class="mp-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="mp-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{:else}
									<span class="mp-stone decor" data-value={stone.value}>
										<span class="mp-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="mp-frog" class:hop={mpHopping} aria-hidden="true">
												{@render frogSvg()}
											</span>
										{/if}
									</span>
								{/if}
							{/each}
						</div>
					</div>
					<p
						class="feedback mp-feedback"
						class:good={mpFeedback === 'correct'}
						class:retry={mpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if mpFeedback === 'correct'}{m.correctTap()}{:else if mpFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Hopped</dt>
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

	<section class="proto-tray" aria-label="Fruits in One less">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused across all three pond iterations
				(no new stickers, art keys or messages) plus the shared realistic bunny
				<code>face.happy</code>
				sticker in B — legacy <code>FruitArt</code> SVG stays as fallback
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

{#if iteration === 'B' && bpGhost && bpDragActive}
	<span
		class="bp-ghost"
		class:over={bpHoverValue !== null}
		style={`left:${bpGhost.x}px; top:${bpGhost.y}px;`}
		data-value={bpHoverValue ?? ''}
		aria-hidden="true"
	>
		{@render frogSvg()}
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
	onpointerdown={onWindowPointerDown}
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
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.proto-tab[data-tab='A'].active {
		border-color: #f0a23a;
		background: linear-gradient(135deg, #fff3d6, #ffe9c4);
		box-shadow: 0 0.3rem 0.8rem rgba(240, 162, 58, 0.28);
	}

	.proto-tab[data-tab='B'].active {
		border-color: #58b79a;
		background: linear-gradient(135deg, #e9faf0, #d9f4e4);
		box-shadow: 0 0.3rem 0.8rem rgba(88, 183, 154, 0.28);
	}

	.proto-tab[data-tab='C'].active {
		border-color: #6f6bc9;
		background: linear-gradient(135deg, #ecebff, #e0dcfb);
		box-shadow: 0 0.3rem 0.8rem rgba(95, 90, 190, 0.3);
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

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #3fa98a;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #5d59b8;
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
		white-space: nowrap;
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

	.gp-win-art,
	.bp-win-art,
	.mp-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #c9975a;
		box-shadow:
			0 0.28rem 0 #c9975a,
			0 0.5rem 0.7rem rgba(90, 55, 20, 0.16);
	}

	.gp-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.bp-win-art {
		background: linear-gradient(135deg, #f2fbf1, #e3f6ea);
		border-color: #58b79a;
	}

	.mp-win-art {
		background: linear-gradient(135deg, #efedff, #e2e0fb);
		border-color: #7a76c9;
	}

	.gp-win-cue,
	.bp-win-cue,
	.mp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.gp-win-cue :global(svg),
	.bp-win-cue :global(svg),
	.mp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-win-stars,
	.bp-win-stars,
	.mp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.gp-win-stars span:nth-child(2),
	.bp-win-stars span:nth-child(2),
	.mp-win-stars span:nth-child(2) {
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

	/* ── Shared fruit tray ─────────────────────────────────────────────────── */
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
	.gp-helper,
	.bp-helper,
	.mp-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		min-height: 1.9rem;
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
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.gp-helper {
		background: #fff3dc;
		border-color: #ecc98f;
		color: #7a4a12;
	}

	.bp-helper {
		background: #eefaf2;
		border-color: #b5e0c8;
		color: #24614f;
	}

	.mp-helper {
		background: #efeeff;
		border-color: #c6c2ef;
		color: #3c3878;
	}

	.gp-helper.good,
	.bp-helper.good,
	.mp-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.gp-helper.retry,
	.bp-helper.retry,
	.mp-helper.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.bp-helper.hint {
		background: #fff4d6;
		border-color: #f5a623;
		color: #7a4a12;
	}

	.gp-pips,
	.bp-pips,
	.mp-pips {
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

	.gp-pip,
	.bp-pip,
	.mp-pip {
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

	.gp-pip.full,
	.bp-pip.full,
	.mp-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.gp-pip.full::before,
	.bp-pip.full::before,
	.mp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.gp-burst,
	.bp-burst,
	.mp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.gp-spark,
	.bp-spark,
	.mp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: pond-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.gp-spark:nth-child(even),
	.bp-spark:nth-child(even),
	.mp-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.gp-spark:nth-child(3n),
	.bp-spark:nth-child(3n),
	.mp-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.mp-spark {
		background: #ffe36a;
		box-shadow: 0 0 0 2px #fff6cc;
	}

	.mp-spark:nth-child(even) {
		background: #cfc2ff;
		box-shadow: 0 0 0 2px #ece7ff;
	}

	.mp-spark:nth-child(3n) {
		background: #9fe0ff;
		box-shadow: 0 0 0 2px #e2f6ff;
	}

	.bp-ghost {
		position: fixed;
		left: 0;
		top: 0;
		width: 3.15rem;
		height: 3.05rem;
		transform: translate(-50%, -50%) scale(1.18);
		transform-origin: 50% 50%;
		z-index: 300;
		pointer-events: none;
		cursor: grabbing;
		transition: none;
		filter: drop-shadow(0 0.3rem 0.3rem rgba(40, 60, 20, 0.35));
	}

	.bp-ghost.over {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.95))
			drop-shadow(0 0.3rem 0.3rem rgba(40, 60, 20, 0.35));
	}

	.bp-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── Shared keyframes ─────────────────────────────────────────────────── */
	@keyframes pond-spark {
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

	@keyframes pond-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes pond-shake {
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

	@keyframes pond-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.4);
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

	@keyframes pond-frog-hop {
		0% {
			transform: translateX(-50%) translateY(0.45rem) scale(0.9, 1.08);
		}
		45% {
			transform: translateX(-50%) translateY(-1.5rem) scale(1.08, 0.94);
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes pond-frog-spring {
		0%,
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
		}
		35% {
			transform: translateX(-50%) translateY(-0.5rem) scale(0.94, 1.1);
		}
		70% {
			transform: translateX(-50%) translateY(0.1rem) scale(1.08, 0.92);
		}
	}

	@keyframes pond-lotus-open {
		from {
			opacity: 0;
			transform: scale(0.2) rotate(-40deg);
		}
		60% {
			opacity: 1;
			transform: scale(1.15) rotate(6deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes pond-bunny-hop {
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

	@keyframes pond-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.65rem);
		}
	}

	@keyframes pond-water-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes pond-bloom-bob {
		from {
			transform: translateY(0) rotate(-6deg);
		}
		to {
			transform: translateY(-0.18rem) rotate(8deg);
		}
	}

	@keyframes pond-sun-pulse {
		from {
			opacity: 0.78;
			transform: scale(0.96);
		}
		to {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	@keyframes pond-sway {
		from {
			transform: rotate(-2.5deg);
		}
		to {
			transform: rotate(3deg);
		}
	}

	@keyframes pond-butterfly-fly {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.5rem, -0.45rem) rotate(6deg);
		}
		100% {
			transform: translate(-0.3rem, 0.3rem) rotate(-4deg);
		}
	}

	@keyframes pond-flap-l {
		from {
			transform: rotateY(0deg) rotate(-6deg);
		}
		to {
			transform: rotateY(62deg) rotate(-6deg);
		}
	}

	@keyframes pond-flap-r {
		from {
			transform: rotateY(0deg) rotate(6deg);
		}
		to {
			transform: rotateY(-62deg) rotate(6deg);
		}
	}

	@keyframes pond-moon-pulse {
		from {
			opacity: 0.7;
			transform: scale(0.95);
		}
		to {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	@keyframes pond-twinkle {
		from {
			opacity: 0.35;
			transform: scale(0.8);
		}
		to {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes pond-reflection {
		from {
			opacity: 0.62;
			transform: scaleX(0.9) translateX(-0.2rem);
		}
		to {
			opacity: 0.95;
			transform: scaleX(1.06) translateX(0.2rem);
		}
	}

	@keyframes pond-firefly-blink {
		from {
			opacity: 0.15;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes pond-firefly-drift {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(0.55rem, -0.5rem);
		}
	}

	@keyframes pond-wisp-gather {
		from {
			opacity: 0;
			transform: translate(var(--wx, 0), var(--wy, 0)) scale(0.4);
		}
		30% {
			opacity: 1;
		}
		to {
			opacity: 1;
			transform: translate(var(--gx, 0), var(--gy, 0)) scale(1.05);
		}
	}

	@keyframes pond-wisp-float {
		from {
			opacity: 0.55;
		}
		to {
			opacity: 1;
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

	/* ══ A — Golden afternoon pond ═════════════════════════════════════════ */
	.gp-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #dd9f6a;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f4bb74;
	}

	.gp-sky {
		position: absolute;
		inset: 0 0 58% 0;
		background: linear-gradient(180deg, #c2627f 0%, #e58477 30%, #f6ac6f 62%, #ffd998 100%);
		pointer-events: none;
		z-index: 0;
	}

	.gp-sun-glow {
		position: absolute;
		right: -2.6rem;
		top: -1.8rem;
		width: 13rem;
		height: 13rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 226, 132, 0.8) 0%,
			rgba(255, 200, 108, 0.38) 38%,
			rgba(255, 190, 108, 0) 70%
		);
		z-index: 1;
		pointer-events: none;
		animation: pond-sun-pulse 5.4s ease-in-out infinite alternate;
	}

	.gp-sun {
		position: absolute;
		right: 1.7rem;
		top: 4.5rem;
		width: 3.8rem;
		height: 3.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 222, 134, 0.45),
			0 0 0 0.86rem rgba(255, 202, 112, 0.22),
			0 0 1.7rem 0.5rem rgba(255, 190, 90, 0.55);
		z-index: 1;
		pointer-events: none;
	}

	.gp-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.08rem;
		border-radius: 999px;
		background: #ffe8d0;
		box-shadow:
			0.9rem 0.14rem 0 -0.06rem #ffe8d0,
			-0.72rem 0.18rem 0 -0.16rem #ffe8d0;
		opacity: 0.86;
		animation: pond-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.gp-cloud.c1 {
		left: 1.6rem;
		top: 1.3rem;
	}

	.gp-cloud.c2 {
		left: 7rem;
		top: 2.7rem;
		width: 2.2rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.gp-cloud.c3 {
		right: 7.6rem;
		top: 1.4rem;
		width: 2.3rem;
		height: 0.86rem;
		opacity: 0.68;
		animation-duration: 12.5s;
	}

	.gp-hill {
		position: absolute;
		bottom: 67.5%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.gp-hill.back {
		left: -10%;
		width: 66%;
		height: 7.2rem;
		background: linear-gradient(180deg, #f3b662, #e19a4a);
	}

	.gp-hill.mid {
		right: -9%;
		width: 56%;
		height: 5.4rem;
		background: linear-gradient(180deg, #dd9748, #c07c38);
	}

	.gp-hill.front {
		left: 16%;
		width: 48%;
		height: 3.5rem;
		background: linear-gradient(180deg, #c98340, #a5642c);
	}

	.gp-willow {
		position: absolute;
		left: 0.1rem;
		top: 0;
		width: 5.4rem;
		height: 6.6rem;
		z-index: 3;
		pointer-events: none;
		transform-origin: 18% 0;
		animation: pond-sway 6s ease-in-out infinite alternate;
	}

	.gp-willow::before {
		content: '';
		position: absolute;
		left: 0.9rem;
		top: -0.3rem;
		width: 3.5rem;
		height: 2.7rem;
		border-left: 3px solid #8a5a2b;
		border-bottom: 3px solid #8a5a2b;
		border-bottom-left-radius: 100% 100%;
		transform: rotate(-5deg);
	}

	.gp-willow::after {
		content: '';
		position: absolute;
		left: 2.5rem;
		top: -0.3rem;
		width: 2.5rem;
		height: 4rem;
		border-right: 2px solid #9a6a34;
		border-bottom: 2px solid #9a6a34;
		border-bottom-right-radius: 100% 100%;
		transform: rotate(4deg);
	}

	.gp-willow i {
		position: absolute;
		width: 0.36rem;
		height: 0.78rem;
		border-radius: 50% 50% 50% 50% / 68% 68% 32% 32%;
		background: linear-gradient(180deg, #f0c25a, #c98a2f);
		box-shadow: 0 1px 1px rgba(110, 70, 20, 0.25);
	}

	.gp-willow i:nth-child(1) {
		left: 1.3rem;
		top: 1.9rem;
		transform: rotate(20deg);
	}

	.gp-willow i:nth-child(2) {
		left: 1.9rem;
		top: 3rem;
		transform: rotate(8deg);
	}

	.gp-willow i:nth-child(3) {
		left: 2.5rem;
		top: 1.4rem;
		transform: rotate(32deg);
	}

	.gp-willow i:nth-child(4) {
		left: 3rem;
		top: 2.5rem;
		transform: rotate(-4deg);
	}

	.gp-willow i:nth-child(5) {
		left: 3.6rem;
		top: 1.7rem;
		transform: rotate(24deg);
	}

	.gp-willow i:nth-child(6) {
		left: 4rem;
		top: 3rem;
		transform: rotate(12deg);
	}

	.gp-willow i:nth-child(7) {
		left: 4.4rem;
		top: 2rem;
		transform: rotate(28deg);
	}

	.gp-willow i:nth-child(8) {
		left: 2.2rem;
		top: 4.1rem;
		transform: rotate(4deg);
	}

	.gp-reeds {
		position: absolute;
		top: 4.7rem;
		width: 2.5rem;
		height: 3.9rem;
		z-index: 3;
		opacity: 0.95;
		pointer-events: none;
		background:
			radial-gradient(ellipse 0.16rem 0.5rem at 20% 14%, #8f5a2b 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 55% 26%, #8f5a2b 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 85% 8%, #8f5a2b 0 100%, transparent 0),
			linear-gradient(
				90deg,
				transparent 0 18%,
				#4f8f5a 18% 22%,
				transparent 22% 53%,
				#4f8f5a 53% 57%,
				transparent 57% 83%,
				#4f8f5a 83% 87%,
				transparent 87%
			);
	}

	.gp-reeds.left {
		left: 1.8%;
	}

	.gp-reeds.right {
		right: 1.8%;
		transform: scaleX(-1);
	}

	.gp-water {
		position: absolute;
		left: -12%;
		right: -12%;
		top: 29%;
		bottom: 0;
		border-radius: 50% 50% 0 0 / 1.5rem 1.5rem 0 0;
		background: linear-gradient(
			180deg,
			#ffd27e 0%,
			#f3a35f 13%,
			#c88a6c 27%,
			#5d9f96 55%,
			#35818c 82%,
			#2a6d7b 100%
		);
		z-index: 2;
		pointer-events: none;
	}

	.gp-water::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 1.2rem,
			rgba(255, 244, 214, 0.16) 1.2rem 1.3rem
		);
	}

	.gp-shimmer {
		position: absolute;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 246, 220, 0.68);
		z-index: 3;
		pointer-events: none;
		animation: pond-water-drift 4.5s ease-in-out infinite alternate;
	}

	.gp-shimmer.s1 {
		left: 12%;
		top: 39%;
		width: 2.4rem;
	}

	.gp-shimmer.s2 {
		right: 14%;
		top: 47%;
		width: 1.8rem;
		animation-duration: 5.5s;
		animation-direction: alternate-reverse;
	}

	.gp-shimmer.s3 {
		left: 40%;
		bottom: 27%;
		width: 2rem;
		animation-duration: 6s;
	}

	.gp-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #9fe08b 0 58%, #59b565 62% 100%);
		box-shadow: inset 0 -0.12rem 0 rgba(30, 90, 50, 0.25);
		z-index: 3;
		pointer-events: none;
		opacity: 0.95;
	}

	.gp-lily::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.8rem;
		height: 2px;
		background: #3d8f8f;
		transform: translate(-50%, -50%) rotate(35deg);
	}

	.gp-lily.l1 {
		left: 5%;
		top: 52%;
	}

	.gp-lily.l2 {
		right: 6%;
		top: 60%;
		width: 1.7rem;
		height: 0.75rem;
	}

	.gp-lily.l3 {
		left: 8%;
		bottom: 8%;
		width: 2.5rem;
		height: 1.05rem;
	}

	.gp-lily.l4 {
		left: 27%;
		top: 47%;
		width: 2.6rem;
		height: 1.05rem;
		opacity: 0.88;
	}

	.gp-lily.l5 {
		right: 5%;
		bottom: 22%;
		width: 2.1rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.gp-bloom {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
		border-radius: 50%;
		z-index: 2;
		background: radial-gradient(
			circle at 50% 50%,
			#fff3c4 0 20%,
			#ffe08a 22% 44%,
			#ffb85c 46% 70%,
			#f78fb3 72% 100%
		);
		box-shadow: 0 0 0 1.5px rgba(255, 250, 235, 0.6);
		z-index: 3;
		pointer-events: none;
		animation: pond-bloom-bob 3.2s ease-in-out infinite alternate;
	}

	.gp-butterfly {
		position: absolute;
		width: 0.95rem;
		height: 0.7rem;
		z-index: 3;
		pointer-events: none;
		animation: pond-butterfly-fly 7s ease-in-out infinite alternate;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.5rem;
		height: 0.44rem;
		border-radius: 72% 28% 62% 38%;
		background: linear-gradient(135deg, #fff0b8, #f5a623 70%, #e8872c);
		box-shadow: 0 0 0 1px rgba(160, 95, 25, 0.45);
		backface-visibility: hidden;
	}

	.gp-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		animation: pond-flap-l 0.45s ease-in-out infinite alternate;
	}

	.gp-butterfly::after {
		right: 0;
		transform-origin: 0 50%;
		border-radius: 28% 72% 38% 62%;
		animation: pond-flap-r 0.45s ease-in-out infinite alternate;
	}

	.gp-butterfly.f1 {
		left: 13%;
		top: 43%;
	}

	.gp-butterfly.f2 {
		right: 15%;
		top: 37%;
		animation-delay: -2.4s;
		animation-duration: 8.2s;
	}

	.gp-butterfly.f3 {
		left: 38%;
		bottom: 35%;
		animation-delay: -4.1s;
		animation-duration: 6.4s;
	}

	.gp-dock {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		width: fit-content;
		max-width: 100%;
		margin: 5.2rem auto 0;
	}

	.gp-dock::before {
		content: '';
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.5rem;
		height: 1.05rem;
		border-radius: 0.45rem;
		border: 2px solid #6f431e;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(60, 35, 12, 0.22) 0 0.12rem,
				transparent 0.12rem 1.6rem
			),
			linear-gradient(180deg, #c98b4d, #9a6030);
		box-shadow:
			0 0.24rem 0 #6f431e,
			0 0.4rem 0.7rem rgba(20, 40, 60, 0.4);
		z-index: -1;
		box-sizing: border-box;
	}

	.gp-tray {
		position: relative;
		flex: none;
		padding: 0.7rem 0.55rem 1.6rem;
		min-width: 9.6rem;
		max-width: 13.8rem;
		border-radius: 0.95rem;
		border: 3px solid #7c4a1e;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(70, 40, 15, 0.16) 0 0.13rem,
				transparent 0.13rem 2.15rem
			),
			linear-gradient(180deg, #f3c682, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 246, 224, 0.5),
			0 0.28rem 0 rgba(70, 40, 15, 0.3),
			0 0.5rem 0.9rem rgba(30, 50, 70, 0.3);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-tray.one-less {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 246, 224, 0.5),
			0 0 0 0.2rem rgba(111, 191, 115, 0.34),
			0 0.28rem 0 #4f9f4a,
			0 0.5rem 0.9rem rgba(20, 80, 60, 0.28);
	}

	.gp-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		max-width: 11.2rem;
		min-height: 4.3rem;
	}

	.gp-fruit,
	.gp-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
	}

	.gp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.gp-fruit-spot {
		border-radius: 0.6rem;
		border: 2px dashed #a06a34;
		background: rgba(255, 244, 222, 0.45);
		box-sizing: border-box;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.gp-tray-count {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #7c4a1e;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.gp-pad {
		position: relative;
		flex: none;
		width: 6.5rem;
		height: 4.8rem;
		margin-bottom: 0.15rem;
		z-index: 4;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.gp-pad::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		bottom: -0.1rem;
		height: 2.55rem;
		border-radius: 50%;
		border: 2px solid #6f431e;
		background: repeating-linear-gradient(55deg, #c08a48 0 0.26rem, #8f5a2b 0.26rem 0.52rem);
		box-shadow: 0 0.2rem 0.35rem rgba(20, 60, 70, 0.3);
		box-sizing: border-box;
	}

	.gp-pad-leaf {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		bottom: 0.12rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2px solid #3f8f52;
		background: radial-gradient(circle at 50% 40%, #a4e091 0 56%, #5fb56a 60% 100%);
		z-index: 1;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.gp-pad-leaf::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 24%;
		width: 1.35rem;
		height: 0.16rem;
		background: #4aa3a3;
		transform: translateX(-50%) rotate(28deg);
	}

	.gp-pad-minus {
		position: absolute;
		left: 50%;
		bottom: 0.36rem;
		transform: translateX(-50%);
		z-index: 2;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #d99a2b;
		color: #7a4a12;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1.15;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.gp-pad.got {
		filter: drop-shadow(0 0 0.45rem rgba(111, 191, 115, 0.6));
	}

	.gp-pad.got::before {
		background: repeating-linear-gradient(55deg, #c9b072 0 0.26rem, #a3884a 0.26rem 0.52rem);
		border-color: #4f8f52;
	}

	.gp-pad.got .gp-pad-leaf {
		background: radial-gradient(circle at 50% 40%, #c9efbf 0 56%, #86d18d 60% 100%);
		border-color: #4f9f4a;
	}

	.gp-pad.got .gp-pad-minus {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.gp-pad-mini {
		position: absolute;
		left: 50%;
		bottom: 1.42rem;
		transform: translateX(-50%);
		width: 2.1rem;
		height: 2.1rem;
		z-index: 3;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.gp-pad-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-path {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(5, 3.3rem);
		gap: 0.44rem 0.4rem;
		justify-content: center;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.gp-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.15rem;
		padding: 0;
		border-radius: 48% 52% 46% 54% / 57% 55% 45% 43%;
		border: 3px solid #8a6a4e;
		background: radial-gradient(circle at 36% 26%, #f4e7d2 0 20%, #d8bfa0 48%, #a8876a 100%);
		color: #5c3b1e;
		font: inherit;
		font-size: 1.42rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(255, 249, 235, 0.75);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #6f543d,
			0 0.36rem 0.5rem rgba(40, 40, 30, 0.28);
		box-sizing: border-box;
	}

	.gp-stone.decor {
		opacity: 0.88;
	}

	.gp-stone.option {
		cursor: pointer;
		border-color: #b9781f;
		background: radial-gradient(circle at 36% 26%, #fff8e3 0 20%, #ffe0a0 50%, #f2b153 100%);
		color: #6b3d10;
		text-shadow: 0 1px 0 rgba(255, 250, 232, 0.85);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
			0 0 0 0.14rem rgba(255, 214, 110, 0.62),
			0 0.24rem 0 #a8681c,
			0 0.4rem 0.55rem rgba(60, 50, 20, 0.28);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
	}

	.gp-stone.option:disabled {
		cursor: default;
		opacity: 0.58;
	}

	.gp-stone.option:not(:disabled):hover {
		transform: translateY(-0.16rem) scale(1.04);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.16rem rgba(255, 214, 110, 0.85),
			0 0 0.85rem rgba(255, 196, 92, 0.65),
			0 0.24rem 0 #a8681c,
			0 0.45rem 0.6rem rgba(60, 50, 20, 0.3);
	}

	.gp-stone.option:focus-visible {
		outline: 3px solid #2f7fae;
		outline-offset: 3px;
	}

	.gp-stone.landed {
		opacity: 1;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 0 0.4rem rgba(255, 214, 110, 0.32),
			0 0.24rem 0 #a8681c;
	}

	.gp-stone.good {
		opacity: 1;
		border-color: #4f9f4a;
		background: radial-gradient(circle at 36% 26%, #f6fdf2 0 20%, #c2e9ba 52%, #84cf82 100%);
		color: #245a2a;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.8);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.22rem rgba(111, 191, 115, 0.42),
			0 0 0.9rem rgba(255, 206, 102, 0.5),
			0 0.24rem 0 #3f8f42,
			0 0.4rem 0.55rem rgba(30, 90, 40, 0.28);
		animation: pond-good-hop 420ms ease;
	}

	.gp-stone.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: radial-gradient(circle at 36% 26%, #fff1ef 0 20%, #ffc9c3 52%, #f29389 100%);
		color: #8f2a22;
		text-shadow: none;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: pond-shake 420ms ease;
	}

	.gp-stone-face {
		position: relative;
		z-index: 2;
	}

	.gp-bud {
		position: absolute;
		right: -0.18rem;
		top: -0.26rem;
		width: 0.64rem;
		height: 0.84rem;
		z-index: 4;
		border-radius: 50% 50% 50% 50% / 66% 66% 34% 34%;
		background: radial-gradient(circle at 50% 72%, #fff0b8 0 38%, #ffc24f 62%, #e8872c 100%);
		border: 1.5px solid #b9781f;
		transform: rotate(20deg);
		box-shadow: 0 1px 2px rgba(90, 50, 10, 0.25);
		transition:
			opacity 140ms ease,
			transform 140ms ease;
	}

	.gp-bud::after {
		content: '';
		position: absolute;
		left: -0.22rem;
		bottom: -0.14rem;
		width: 0.36rem;
		height: 0.24rem;
		border-radius: 50%;
		background: #5fae58;
		transform: rotate(-32deg);
	}

	.gp-stone.option:disabled .gp-bud {
		opacity: 0.55;
	}

	.gp-lotus {
		position: absolute;
		left: -0.55rem;
		top: -0.66rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 5;
		pointer-events: none;
		filter: drop-shadow(0 0.1rem 0.16rem rgba(120, 70, 10, 0.3))
			drop-shadow(0 0 0.32rem rgba(255, 200, 90, 0.65));
		animation: pond-lotus-open 520ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.gp-lotus i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.62rem;
		height: 0.95rem;
		margin: -0.78rem 0 0 -0.31rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: linear-gradient(180deg, #fff6cf 0%, #ffd76a 55%, #f5a623 100%);
		border: 1px solid rgba(190, 120, 25, 0.55);
		box-shadow: inset 0.12rem 0 0.16rem rgba(255, 255, 255, 0.55);
		transform-origin: 50% 82%;
	}

	.gp-lotus i:nth-child(1) {
		transform: rotate(0deg);
	}

	.gp-lotus i:nth-child(2) {
		transform: rotate(60deg);
	}

	.gp-lotus i:nth-child(3) {
		transform: rotate(120deg);
	}

	.gp-lotus i:nth-child(4) {
		transform: rotate(180deg);
	}

	.gp-lotus i:nth-child(5) {
		transform: rotate(240deg);
	}

	.gp-lotus i:nth-child(6) {
		transform: rotate(300deg);
	}

	.gp-lotus b {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 40%, #fffbe0 0 35%, #ffcf4f 70%, #e08a1f 100%);
		border: 1.5px solid #b9781f;
		z-index: 2;
	}

	.gp-burst {
		left: 50%;
		top: 34%;
	}

	.gp-frog {
		position: absolute;
		left: 50%;
		bottom: 68%;
		transform: translateX(-50%);
		width: 2.9rem;
		height: 2.8rem;
		z-index: 6;
		pointer-events: none;
		filter: drop-shadow(0 0.16rem 0.14rem rgba(60, 40, 20, 0.3));
	}

	.gp-frog :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-frog.hop {
		animation: pond-frog-hop 280ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	/* ══ B — Bunny's backyard pond ══════════════════════════════════════════ */
	.bp-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #96cfe6;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #bfe9fb;
	}

	.bp-sky {
		position: absolute;
		inset: 0 0 58% 0;
		background: linear-gradient(180deg, #79cdf7 0%, #b1e6fc 46%, #eafaff 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bp-sun {
		position: absolute;
		left: 1.5rem;
		top: 1rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffde0 0 34%, #ffe066 62%, #ffc233 100%);
		box-shadow:
			0 0 0 0.34rem rgba(255, 236, 150, 0.45),
			0 0 0 0.76rem rgba(255, 230, 130, 0.2),
			0 0 1.4rem 0.4rem rgba(255, 220, 110, 0.5);
		z-index: 1;
		pointer-events: none;
	}

	.bp-sun::before {
		content: '';
		position: absolute;
		inset: -1rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 224, 110, 0.75) 0 7deg,
			transparent 7deg 24deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 58%, #000 60% 84%, transparent 86%);
		mask: radial-gradient(circle, transparent 0 58%, #000 60% 84%, transparent 86%);
		animation: pond-sun-spin 22s linear infinite;
		z-index: -1;
	}

	.bp-cloud {
		position: absolute;
		width: 2.8rem;
		height: 1.06rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.9rem 0.14rem 0 -0.06rem #ffffff,
			-0.7rem 0.18rem 0 -0.16rem #ffffff;
		opacity: 0.95;
		animation: pond-cloud-drift 10.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bp-cloud.c1 {
		left: 6.6rem;
		top: 1.15rem;
	}

	.bp-cloud.c2 {
		right: 5.2rem;
		top: 2.15rem;
		width: 2rem;
		height: 0.76rem;
		opacity: 0.85;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.bp-hill {
		position: absolute;
		bottom: 66%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		pointer-events: none;
		z-index: 1;
	}

	.bp-hill.back {
		left: -8%;
		width: 62%;
		height: 6.4rem;
		background: linear-gradient(180deg, #bfe99b, #93d276);
	}

	.bp-hill.front {
		right: -6%;
		width: 54%;
		height: 4.5rem;
		background: linear-gradient(180deg, #a2dd80, #74be60);
	}

	.bp-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 66%;
		height: 2.8rem;
		z-index: 2;
		pointer-events: none;
		background:
			repeating-linear-gradient(
				90deg,
				#fffdf7 0 0.62rem,
				#ead8bd 0.62rem 0.7rem,
				transparent 0.7rem 1.24rem
			),
			linear-gradient(
				180deg,
				transparent 0 26%,
				#fffdf7 26% 38%,
				transparent 38% 60%,
				#fffdf7 60% 72%,
				transparent 72%
			);
		filter: drop-shadow(0 2px 0 rgba(90, 130, 90, 0.22));
	}

	.bp-bank {
		position: absolute;
		left: 0;
		right: 0;
		top: 22%;
		height: 13%;
		background: linear-gradient(180deg, #a8e082 0%, #84cc68 60%, #6dbb58 100%);
		z-index: 2;
		pointer-events: none;
	}

	.bp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 31.6%;
		height: 0.7rem;
		z-index: 3;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 0.5rem,
			#57a84c 0.5rem 0.58rem,
			transparent 0.58rem 1.05rem,
			#6fc25a 1.05rem 1.13rem,
			transparent 1.13rem 1.7rem
		);
		border-radius: 999px;
		opacity: 0.85;
	}

	.bp-sunflower {
		position: absolute;
		width: 0.42rem;
		height: 4.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #58a85a, #3d8a46);
		z-index: 3;
		pointer-events: none;
		transform-origin: 50% 100%;
		animation: pond-sway 5.5s ease-in-out infinite alternate;
	}

	.bp-sunflower::before {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: 1.9rem;
		width: 1.05rem;
		height: 0.46rem;
		border-radius: 0 60% 0 60%;
		background: #5cb567;
		transform: rotate(-16deg);
	}

	.bp-sunflower::after {
		content: '';
		position: absolute;
		right: 0.3rem;
		top: 2.7rem;
		width: 0.95rem;
		height: 0.42rem;
		border-radius: 60% 0 60% 0;
		background: #4fa85c;
		transform: rotate(14deg);
	}

	.bp-sunflower i {
		position: absolute;
		left: 50%;
		top: -0.9rem;
		width: 2.1rem;
		height: 2.1rem;
		margin-left: -1.05rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 14%, #ffd23f 0 15%, transparent 16%),
			radial-gradient(circle at 85% 34%, #ffc42e 0 15%, transparent 16%),
			radial-gradient(circle at 86% 68%, #ffd23f 0 15%, transparent 16%),
			radial-gradient(circle at 50% 86%, #ffc42e 0 15%, transparent 16%),
			radial-gradient(circle at 14% 68%, #ffd23f 0 15%, transparent 16%),
			radial-gradient(circle at 15% 34%, #ffc42e 0 15%, transparent 16%),
			radial-gradient(circle at 30% 28%, #ffe27a 0 14%, transparent 15%),
			radial-gradient(circle at 70% 28%, #ffe27a 0 14%, transparent 15%);
		z-index: 1;
	}

	.bp-sunflower i::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.82rem;
		height: 0.82rem;
		margin: -0.41rem 0 0 -0.41rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #a8743f 0 24%, #6b411c 56%, #4a2a10 100%);
		border: 2px solid #8a5a2b;
		box-shadow: inset 0 0 0 0.1rem rgba(176, 122, 58, 0.55);
		box-sizing: border-box;
	}

	.bp-sunflower.s1 {
		left: 1.1rem;
		top: 3.5rem;
	}

	.bp-sunflower.s2 {
		left: 3.4rem;
		top: 4.2rem;
		height: 3.7rem;
		animation-delay: -2.1s;
	}

	.bp-sunflower.s2 i {
		width: 1.75rem;
		height: 1.75rem;
		margin-left: -0.875rem;
		top: -0.72rem;
	}

	.bp-sunflower.s2 i::after {
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
	}

	.bp-daisy {
		position: absolute;
		width: 0.82rem;
		height: 0.82rem;
		z-index: 3;
		pointer-events: none;
		animation: pond-bloom-bob 3.8s ease-in-out infinite alternate;
		background:
			radial-gradient(circle at 50% 16%, #ffffff 0 16%, transparent 17%),
			radial-gradient(circle at 84% 50%, #ffffff 0 16%, transparent 17%),
			radial-gradient(circle at 50% 84%, #ffffff 0 16%, transparent 17%),
			radial-gradient(circle at 16% 50%, #ffffff 0 16%, transparent 17%),
			radial-gradient(circle at 28% 28%, #fffdf5 0 15%, transparent 16%),
			radial-gradient(circle at 72% 28%, #fffdf5 0 15%, transparent 16%),
			radial-gradient(circle at 72% 72%, #fffdf5 0 15%, transparent 16%),
			radial-gradient(circle at 28% 72%, #fffdf5 0 15%, transparent 16%);
	}

	.bp-daisy::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.32rem;
		height: 0.32rem;
		margin: -0.16rem 0 0 -0.16rem;
		border-radius: 50%;
		background: #ffd23f;
		border: 1px solid #dba52a;
		box-sizing: border-box;
	}

	.bp-daisy.d1 {
		left: 2.2rem;
		top: 6.2rem;
	}

	.bp-daisy.d2 {
		left: 6.2rem;
		top: 6.35rem;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: -1.6s;
	}

	.bp-daisy.d3 {
		left: 0.7rem;
		top: 6.9rem;
		width: 0.74rem;
		height: 0.74rem;
		animation-delay: -0.8s;
	}

	.bp-can {
		position: absolute;
		left: 4.9rem;
		top: 7.1rem;
		width: 2.1rem;
		height: 1.65rem;
		z-index: 3;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		border: 2px solid #2f7fae;
		background: linear-gradient(180deg, #8fd2ec, #4fa3d4);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.55),
			0 0.18rem 0.3rem rgba(30, 70, 100, 0.25);
		box-sizing: border-box;
		pointer-events: none;
	}

	.bp-can::before {
		content: '';
		position: absolute;
		right: -0.85rem;
		top: 0.08rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 0.24rem solid #2f7fae;
		border-left-color: transparent;
		box-sizing: border-box;
	}

	.bp-can::after {
		content: '';
		position: absolute;
		left: -1.45rem;
		top: 0.42rem;
		width: 1.5rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #4fa3d4;
		border: 2px solid #2f7fae;
		transform: rotate(-24deg);
		transform-origin: 100% 50%;
		box-sizing: border-box;
	}

	.bp-can i {
		position: absolute;
		left: -1.95rem;
		top: -0.12rem;
		width: 0.62rem;
		height: 0.82rem;
		border-radius: 46%;
		border: 2px solid #2f7fae;
		background:
			radial-gradient(circle, #2f7fae 1.5px, transparent 2px) 0 0 / 0.24rem 0.24rem,
			#c4e9f8;
		transform: rotate(28deg);
		box-sizing: border-box;
	}

	.bp-pot {
		position: absolute;
		left: 0.9rem;
		top: 8.3rem;
		width: 2.1rem;
		height: 2.05rem;
		z-index: 3;
		pointer-events: none;
	}

	.bp-pot::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.55rem;
		border-radius: 0.15rem 0.15rem 0.55rem 0.55rem;
		border: 2px solid #9a4522;
		background: linear-gradient(180deg, #e58352, #c05c31);
		box-shadow: inset 0 0.16rem 0 rgba(255, 214, 190, 0.45);
		box-sizing: border-box;
	}

	.bp-pot::after {
		content: '';
		position: absolute;
		left: -0.14rem;
		right: -0.14rem;
		bottom: 1.2rem;
		height: 0.52rem;
		border-radius: 0.26rem;
		border: 2px solid #9a4522;
		background: linear-gradient(180deg, #f09a6a, #d5703f);
		box-shadow: 0 0.14rem 0.2rem rgba(90, 40, 15, 0.25);
		box-sizing: border-box;
		z-index: 1;
	}

	.bp-pot i {
		position: absolute;
		left: 50%;
		bottom: 1.6rem;
		width: 0.42rem;
		height: 1.05rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #58a85a, #3d8a46);
		z-index: 0;
	}

	.bp-pot i::before,
	.bp-pot i::after {
		content: '';
		position: absolute;
		width: 0.9rem;
		height: 0.46rem;
		border-radius: 0 70% 0 70%;
		background: #5cb567;
	}

	.bp-pot i::before {
		left: 0.16rem;
		top: 0.04rem;
		transform: rotate(-18deg);
	}

	.bp-pot i::after {
		right: 0.16rem;
		top: 0.36rem;
		transform: scaleX(-1) rotate(-18deg);
	}

	.bp-reeds {
		position: absolute;
		top: 4.9rem;
		width: 2.4rem;
		height: 3.8rem;
		z-index: 3;
		opacity: 0.95;
		pointer-events: none;
		background:
			radial-gradient(ellipse 0.16rem 0.5rem at 20% 14%, #8f5a2b 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 55% 26%, #8f5a2b 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 85% 8%, #8f5a2b 0 100%, transparent 0),
			linear-gradient(
				90deg,
				transparent 0 18%,
				#4f8f5a 18% 22%,
				transparent 22% 53%,
				#4f8f5a 53% 57%,
				transparent 57% 83%,
				#4f8f5a 83% 87%,
				transparent 87%
			);
	}

	.bp-reeds.left {
		left: 0.4%;
	}

	.bp-reeds.right {
		right: 0.4%;
		transform: scaleX(-1);
	}

	.bp-water {
		position: absolute;
		left: -12%;
		right: -12%;
		top: 33%;
		bottom: 0;
		border-radius: 50% 50% 0 0 / 1.5rem 1.5rem 0 0;
		background: linear-gradient(180deg, #9fe7e2 0%, #57c5d8 46%, #2f9cbe 100%);
		z-index: 2;
		pointer-events: none;
	}

	.bp-water::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 1.2rem,
			rgba(255, 255, 255, 0.15) 1.2rem 1.3rem
		);
	}

	.bp-shimmer {
		position: absolute;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.66);
		z-index: 3;
		pointer-events: none;
		animation: pond-water-drift 4.6s ease-in-out infinite alternate;
	}

	.bp-shimmer.s1 {
		left: 12%;
		top: 43%;
		width: 2.4rem;
	}

	.bp-shimmer.s2 {
		right: 14%;
		top: 51%;
		width: 1.8rem;
		animation-duration: 5.4s;
		animation-direction: alternate-reverse;
	}

	.bp-shimmer.s3 {
		left: 40%;
		bottom: 27%;
		width: 2rem;
		animation-duration: 6s;
	}

	.bp-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #9fe08b 0 58%, #59b565 62% 100%);
		box-shadow: inset 0 -0.12rem 0 rgba(30, 90, 50, 0.25);
		z-index: 3;
		pointer-events: none;
		opacity: 0.95;
	}

	.bp-lily::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.8rem;
		height: 2px;
		background: #3fa9c9;
		transform: translate(-50%, -50%) rotate(35deg);
	}

	.bp-lily.l1 {
		left: 5%;
		top: 55%;
	}

	.bp-lily.l2 {
		right: 6%;
		top: 63%;
		width: 1.7rem;
		height: 0.75rem;
	}

	.bp-lily.l3 {
		left: 8%;
		bottom: 8%;
		width: 2.5rem;
		height: 1.05rem;
	}

	.bp-lily.l4 {
		left: 27%;
		top: 50%;
		width: 2.6rem;
		height: 1.05rem;
		opacity: 0.88;
	}

	.bp-lily.l5 {
		right: 5%;
		bottom: 22%;
		width: 2.1rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.bp-bloom {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
		border-radius: 50%;
		z-index: 2;
		background: radial-gradient(
			circle at 50% 50%,
			#ffe27a 0 24%,
			#ffffff 26% 52%,
			#ffc7dd 54% 86%,
			#f78fb3 88% 100%
		);
		box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.6);
		z-index: 3;
		pointer-events: none;
		animation: pond-bloom-bob 3.4s ease-in-out infinite alternate;
	}

	.bp-bunny {
		position: absolute;
		right: 1.2rem;
		top: 4.4rem;
		width: 5.1rem;
		height: 5.1rem;
		z-index: 4;
		pointer-events: none;
		transform: rotate(3deg);
		transform-origin: 50% 90%;
		filter: drop-shadow(0 0.22rem 0.22rem rgba(60, 80, 40, 0.28));
	}

	.bp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: bp-bunny-watch 3.4s ease-in-out infinite;
	}

	.bp-bunny.cheer {
		animation: pond-bunny-hop 620ms ease;
	}

	.bp-dock {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		width: fit-content;
		max-width: 100%;
		margin: 5.1rem auto 0;
	}

	.bp-dock::before {
		content: '';
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.5rem;
		height: 1.05rem;
		border-radius: 0.45rem;
		border: 2px solid #7a4a1e;
		background:
			repeating-linear-gradient(90deg, rgba(70, 40, 12, 0.2) 0 0.12rem, transparent 0.12rem 1.6rem),
			linear-gradient(180deg, #d8a25e, #a8743c);
		box-shadow:
			0 0.24rem 0 #7a4a1e,
			0 0.4rem 0.7rem rgba(20, 60, 80, 0.38);
		z-index: -1;
		box-sizing: border-box;
	}

	.bp-tray {
		position: relative;
		flex: none;
		padding: 0.7rem 0.55rem 1.6rem;
		min-width: 9.6rem;
		max-width: 13.8rem;
		border-radius: 0.95rem;
		border: 3px solid #8a5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(80, 45, 15, 0.15) 0 0.13rem,
				transparent 0.13rem 2.15rem
			),
			linear-gradient(180deg, #f6d6a2, #d9a86a);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 250, 236, 0.55),
			0 0.28rem 0 rgba(80, 45, 15, 0.3),
			0 0.5rem 0.9rem rgba(30, 70, 90, 0.28);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.bp-tray.one-less {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 250, 236, 0.55),
			0 0 0 0.2rem rgba(111, 191, 115, 0.34),
			0 0.28rem 0 #4f9f4a,
			0 0.5rem 0.9rem rgba(20, 80, 60, 0.28);
	}

	.bp-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		max-width: 11.2rem;
		min-height: 4.3rem;
	}

	.bp-fruit,
	.bp-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
	}

	.bp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bp-fruit-spot {
		border-radius: 0.6rem;
		border: 2px dashed #a06a34;
		background: rgba(255, 248, 230, 0.5);
		box-sizing: border-box;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.bp-tray-count {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #8a5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.bp-pad {
		position: relative;
		flex: none;
		width: 6.5rem;
		height: 4.8rem;
		margin-bottom: 0.15rem;
		z-index: 4;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.bp-pad::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		bottom: -0.1rem;
		height: 2.55rem;
		border-radius: 50%;
		border: 2px solid #2f806c;
		background: repeating-linear-gradient(55deg, #9ad6b6 0 0.26rem, #4f9f8a 0.26rem 0.52rem);
		box-shadow: 0 0.2rem 0.35rem rgba(20, 70, 80, 0.3);
		box-sizing: border-box;
	}

	.bp-pad-leaf {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		bottom: 0.12rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2px solid #3f8f52;
		background: radial-gradient(circle at 50% 40%, #a4e091 0 56%, #5fb56a 60% 100%);
		z-index: 1;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.bp-pad-leaf::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 24%;
		width: 1.35rem;
		height: 0.16rem;
		background: #4ab3c9;
		transform: translateX(-50%) rotate(28deg);
	}

	.bp-pad-minus {
		position: absolute;
		left: 50%;
		bottom: 0.36rem;
		transform: translateX(-50%);
		z-index: 2;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #d99a2b;
		color: #7a4a12;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1.15;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.bp-pad.got {
		filter: drop-shadow(0 0 0.45rem rgba(111, 191, 115, 0.6));
	}

	.bp-pad.got::before {
		background: repeating-linear-gradient(55deg, #b0dcc0 0 0.26rem, #6fb89a 0.26rem 0.52rem);
		border-color: #2f806c;
	}

	.bp-pad.got .bp-pad-leaf {
		background: radial-gradient(circle at 50% 40%, #c9efbf 0 56%, #86d18d 60% 100%);
		border-color: #4f9f4a;
	}

	.bp-pad.got .bp-pad-minus {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.bp-pad-mini {
		position: absolute;
		left: 50%;
		bottom: 1.42rem;
		transform: translateX(-50%);
		width: 2.1rem;
		height: 2.1rem;
		z-index: 3;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.bp-pad-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-path {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(5, 3.3rem);
		gap: 0.44rem 0.4rem;
		justify-content: center;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.bp-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.15rem;
		padding: 0;
		border-radius: 52% 48% 50% 50% / 55% 52% 48% 45%;
		border: 3px solid #6f8f66;
		background: radial-gradient(circle at 36% 26%, #f7f6e6 0 20%, #d6e3c2 48%, #a4bd8e 100%);
		color: #4f5a2c;
		font: inherit;
		font-size: 1.42rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(255, 255, 245, 0.75);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #55744f,
			0 0.36rem 0.5rem rgba(30, 60, 40, 0.28);
		box-sizing: border-box;
		transition:
			opacity 140ms ease,
			filter 140ms ease,
			transform 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
	}

	.bp-stone.decor {
		opacity: 0.9;
	}

	.bp-stone.decor.grabbable {
		cursor: grab;
	}

	.bp-stone.source {
		opacity: 0.5;
		filter: saturate(0.55) brightness(0.96);
	}

	.bp-stone.option {
		cursor: pointer;
		border-color: #3f9a82;
		background: radial-gradient(circle at 36% 26%, #fffbe6 0 20%, #ffe6a8 50%, #f3ba5c 100%);
		color: #6b3d10;
		text-shadow: 0 1px 0 rgba(255, 252, 236, 0.85);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
			0 0 0 0.14rem rgba(245, 166, 35, 0.6),
			0 0 0 0.3rem rgba(63, 154, 130, 0.28),
			0 0.24rem 0 #2f806c,
			0 0.4rem 0.55rem rgba(40, 70, 50, 0.28);
	}

	.bp-stone.option:disabled {
		cursor: default;
		opacity: 0.58;
	}

	.bp-stone.option:not(:disabled):hover {
		transform: translateY(-0.16rem) scale(1.04);
		border-color: #f5a623;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.16rem rgba(245, 166, 35, 0.85),
			0 0 0.85rem rgba(255, 196, 92, 0.65),
			0 0.24rem 0 #2f806c,
			0 0.45rem 0.6rem rgba(40, 70, 50, 0.3);
	}

	.bp-stone.option.hot {
		transform: translateY(-0.2rem) scale(1.07);
		border-color: #f5a623;
		background: radial-gradient(circle at 36% 26%, #fffdf0 0 22%, #ffe9b0 50%, #ffc966 100%);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.22rem rgba(245, 166, 35, 0.85),
			0 0 1.05rem rgba(255, 196, 90, 0.85),
			0 0.24rem 0 #c98a2a,
			0 0.45rem 0.6rem rgba(40, 70, 30, 0.3);
	}

	.bp-stone.option:focus-visible {
		outline: 3px solid #2f7fae;
		outline-offset: 3px;
	}

	.bp-stone.landed {
		opacity: 1;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 0 0.4rem rgba(255, 214, 110, 0.32),
			0 0.24rem 0 #c98a2a;
	}

	.bp-stone.good {
		opacity: 1;
		border-color: #4f9f4a;
		background: radial-gradient(circle at 36% 26%, #f6fdf2 0 20%, #c2e9ba 52%, #84cf82 100%);
		color: #245a2a;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.8);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.22rem rgba(111, 191, 115, 0.42),
			0 0 0.9rem rgba(111, 191, 115, 0.5),
			0 0.24rem 0 #3f8f42,
			0 0.4rem 0.55rem rgba(30, 90, 40, 0.28);
		animation: pond-good-hop 420ms ease;
	}

	.bp-stone.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: radial-gradient(circle at 36% 26%, #fff1ef 0 20%, #ffc9c3 52%, #f29389 100%);
		color: #8f2a22;
		text-shadow: none;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: pond-shake 420ms ease;
	}

	.bp-stone-face {
		position: relative;
		z-index: 2;
	}

	.bp-burst {
		left: 50%;
		top: 34%;
	}

	.bp-frog {
		position: absolute;
		left: 50%;
		bottom: 68%;
		transform: translateX(-50%);
		width: 2.9rem;
		height: 2.8rem;
		z-index: 6;
		pointer-events: none;
		filter: drop-shadow(0 0.16rem 0.14rem rgba(40, 70, 30, 0.32));
	}

	.bp-frog :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-frog.grabbable {
		pointer-events: auto;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.bp-stage[data-dragging='true'] .bp-frog.grabbable {
		cursor: grabbing;
	}

	.bp-frog.lifted {
		opacity: 0;
		transform: translateX(-50%) scale(1.3);
		pointer-events: none;
	}

	.bp-frog.hop {
		animation: pond-frog-hop 280ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.bp-frog.spring {
		animation: pond-frog-spring 280ms ease;
	}

	@keyframes pond-sun-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes bp-bunny-watch {
		0%,
		100% {
			transform: rotate(-3deg) translateY(0);
		}
		50% {
			transform: rotate(3deg) translateY(-0.16rem);
		}
	}

	/* ══ C — Moonlit firefly pond ═══════════════════════════════════════════ */
	.mp-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #3b3a78;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #171643;
	}

	.mp-sky {
		position: absolute;
		inset: 0 0 58% 0;
		background: linear-gradient(
			180deg,
			#0c0f2d 0%,
			#1a1a4d 32%,
			#32216c 60%,
			#563283 82%,
			#7a3f8e 100%
		);
		pointer-events: none;
		z-index: 0;
	}

	.mp-star {
		position: absolute;
		border-radius: 50%;
		background: #fff6d6;
		box-shadow: 0 0 0.3rem 0.06rem rgba(255, 240, 190, 0.75);
		z-index: 1;
		pointer-events: none;
		animation: pond-twinkle 2.8s ease-in-out infinite alternate;
	}

	.mp-moon-glow {
		position: absolute;
		right: 1.2rem;
		top: 0.2rem;
		width: 7rem;
		height: 7rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 240, 180, 0.42) 0%,
			rgba(255, 230, 160, 0.16) 42%,
			rgba(255, 230, 160, 0) 70%
		);
		z-index: 1;
		pointer-events: none;
		animation: pond-moon-pulse 5s ease-in-out infinite alternate;
	}

	.mp-moon {
		position: absolute;
		right: 2.9rem;
		top: 1.5rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		box-shadow: inset -0.7rem 0.2rem 0 0 #fff2bd;
		filter: drop-shadow(0 0 0.5rem rgba(255, 236, 170, 0.75));
		transform: rotate(-18deg);
		z-index: 1;
		pointer-events: none;
	}

	.mp-hill {
		position: absolute;
		bottom: 67.5%;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		pointer-events: none;
		z-index: 1;
	}

	.mp-hill.back {
		left: -10%;
		width: 68%;
		height: 6.6rem;
		background: linear-gradient(180deg, #241e5a, #191645);
	}

	.mp-hill.front {
		right: -8%;
		width: 56%;
		height: 4.7rem;
		background: linear-gradient(180deg, #171440, #100e2f);
	}

	.mp-reeds {
		position: absolute;
		top: 4.3rem;
		width: 2.5rem;
		height: 4.1rem;
		z-index: 3;
		opacity: 0.96;
		pointer-events: none;
		background:
			radial-gradient(ellipse 0.16rem 0.52rem at 20% 14%, #1c1846 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.52rem at 55% 26%, #1c1846 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.52rem at 85% 8%, #1c1846 0 100%, transparent 0),
			linear-gradient(
				90deg,
				transparent 0 18%,
				#143a4c 18% 22%,
				transparent 22% 53%,
				#143a4c 53% 57%,
				transparent 57% 83%,
				#143a4c 83% 87%,
				transparent 87%
			);
	}

	.mp-reeds.left {
		left: 1.8%;
	}

	.mp-reeds.right {
		right: 1.8%;
		transform: scaleX(-1);
	}

	.mp-water {
		position: absolute;
		left: -12%;
		right: -12%;
		top: 29%;
		bottom: 0;
		border-radius: 50% 50% 0 0 / 1.5rem 1.5rem 0 0;
		background: linear-gradient(180deg, #1f576b 0%, #164459 46%, #0d2c40 100%);
		z-index: 2;
		pointer-events: none;
	}

	.mp-water::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 1.2rem,
			rgba(180, 230, 255, 0.07) 1.2rem 1.3rem
		);
	}

	.mp-reflection {
		position: absolute;
		right: 3rem;
		top: 30.5%;
		width: 3.1rem;
		height: 33%;
		z-index: 3;
		pointer-events: none;
		background:
			radial-gradient(
				ellipse 1.2rem 0.24rem at 50% 5%,
				rgba(255, 240, 185, 0.85) 0 60%,
				transparent 62%
			),
			radial-gradient(
				ellipse 1.6rem 0.26rem at 46% 22%,
				rgba(255, 240, 185, 0.7) 0 60%,
				transparent 62%
			),
			radial-gradient(
				ellipse 1.1rem 0.22rem at 54% 40%,
				rgba(255, 240, 185, 0.62) 0 60%,
				transparent 62%
			),
			radial-gradient(
				ellipse 1.7rem 0.26rem at 48% 58%,
				rgba(255, 240, 185, 0.5) 0 60%,
				transparent 62%
			),
			radial-gradient(
				ellipse 1rem 0.22rem at 52% 76%,
				rgba(255, 240, 185, 0.42) 0 60%,
				transparent 62%
			),
			radial-gradient(
				ellipse 1.3rem 0.22rem at 50% 92%,
				rgba(255, 240, 185, 0.3) 0 60%,
				transparent 62%
			);
		animation: pond-reflection 4.6s ease-in-out infinite alternate;
	}

	.mp-shimmer {
		position: absolute;
		height: 0.15rem;
		border-radius: 999px;
		background: rgba(180, 226, 255, 0.42);
		z-index: 3;
		pointer-events: none;
		animation: pond-water-drift 4.8s ease-in-out infinite alternate;
	}

	.mp-shimmer.s1 {
		left: 12%;
		top: 40%;
		width: 2.4rem;
	}

	.mp-shimmer.s2 {
		right: 16%;
		top: 50%;
		width: 1.8rem;
		animation-duration: 5.6s;
		animation-direction: alternate-reverse;
	}

	.mp-shimmer.s3 {
		left: 40%;
		bottom: 27%;
		width: 2rem;
		animation-duration: 6.2s;
	}

	.mp-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #3a9384 0 58%, #22646a 62% 100%);
		box-shadow:
			inset 0 -0.12rem 0 rgba(5, 30, 40, 0.4),
			0 0 0.3rem rgba(120, 220, 220, 0.18);
		z-index: 3;
		pointer-events: none;
		opacity: 0.95;
	}

	.mp-lily::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.8rem;
		height: 2px;
		background: #103246;
		transform: translate(-50%, -50%) rotate(35deg);
	}

	.mp-lily.l1 {
		left: 5%;
		top: 52%;
	}

	.mp-lily.l2 {
		right: 6%;
		top: 60%;
		width: 1.7rem;
		height: 0.75rem;
	}

	.mp-lily.l3 {
		left: 8%;
		bottom: 8%;
		width: 2.5rem;
		height: 1.05rem;
	}

	.mp-lily.l4 {
		left: 27%;
		top: 47%;
		width: 2.6rem;
		height: 1.05rem;
		opacity: 0.88;
	}

	.mp-lily.l5 {
		right: 5%;
		bottom: 22%;
		width: 2.1rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.mp-bloom {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
		border-radius: 50%;
		z-index: 2;
		background: radial-gradient(
			circle at 50% 50%,
			#fff3c4 0 22%,
			#d9d0ff 26% 52%,
			#9c8bea 56% 100%
		);
		box-shadow:
			0 0 0 1.5px rgba(220, 214, 255, 0.5),
			0 0 0.55rem rgba(190, 170, 255, 0.85);
		z-index: 3;
		pointer-events: none;
		animation: pond-bloom-bob 3.6s ease-in-out infinite alternate;
	}

	.mp-firefly {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fffbd0 0 30%, #ffe36a 55%, rgba(255, 220, 90, 0) 75%);
		box-shadow: 0 0 0.5rem 0.16rem rgba(255, 228, 120, 0.75);
		z-index: 3;
		pointer-events: none;
		animation:
			pond-firefly-blink 2.8s ease-in-out infinite alternate,
			pond-firefly-drift 6s ease-in-out infinite alternate;
	}

	.mp-dock {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		width: fit-content;
		max-width: 100%;
		margin: 5.2rem auto 0;
	}

	.mp-dock::before {
		content: '';
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.5rem;
		height: 1.05rem;
		border-radius: 0.45rem;
		border: 2px solid #2c1c12;
		background:
			repeating-linear-gradient(90deg, rgba(10, 8, 20, 0.3) 0 0.12rem, transparent 0.12rem 1.6rem),
			linear-gradient(180deg, #8c6644, #5d4028);
		box-shadow:
			0 0.24rem 0 #2c1c12,
			0 0.4rem 0.8rem rgba(0, 0, 20, 0.55);
		z-index: -1;
		box-sizing: border-box;
	}

	.mp-tray {
		position: relative;
		flex: none;
		padding: 0.7rem 0.55rem 1.6rem;
		min-width: 9.6rem;
		max-width: 13.8rem;
		border-radius: 0.95rem;
		border: 3px solid #3d2716;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(15, 10, 25, 0.24) 0 0.13rem,
				transparent 0.13rem 2.15rem
			),
			linear-gradient(180deg, #b48758, #805a38);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 236, 200, 0.25),
			0 0.28rem 0 rgba(15, 10, 25, 0.5),
			0 0.5rem 0.9rem rgba(0, 0, 20, 0.55);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.mp-tray.one-less {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 236, 200, 0.25),
			0 0 0 0.2rem rgba(111, 191, 115, 0.34),
			0 0 0.9rem rgba(111, 191, 115, 0.45),
			0 0.28rem 0 #3f8f42,
			0 0.5rem 0.9rem rgba(0, 0, 20, 0.5);
	}

	.mp-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		max-width: 11.2rem;
		min-height: 4.3rem;
	}

	.mp-fruit,
	.mp-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
	}

	.mp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mp-fruit-spot {
		border-radius: 0.6rem;
		border: 2px dashed #d9c9a8;
		background: rgba(20, 16, 44, 0.35);
		box-sizing: border-box;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.mp-tray-count {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #f6eccf;
		border: 2px solid #3d2716;
		color: #2a2238;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.mp-pad {
		position: relative;
		flex: none;
		width: 6.5rem;
		height: 4.8rem;
		margin-bottom: 0.15rem;
		z-index: 4;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.mp-pad::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		bottom: -0.1rem;
		height: 2.55rem;
		border-radius: 50%;
		border: 2px solid #1c2a2c;
		background: repeating-linear-gradient(55deg, #5f7a70 0 0.26rem, #354a48 0.26rem 0.52rem);
		box-shadow: 0 0.2rem 0.4rem rgba(0, 0, 20, 0.5);
		box-sizing: border-box;
	}

	.mp-pad-leaf {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		bottom: 0.12rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2px solid #2a6a70;
		background: radial-gradient(circle at 50% 40%, #33907f 0 56%, #226670 60% 100%);
		z-index: 1;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.mp-pad-leaf::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 24%;
		width: 1.35rem;
		height: 0.16rem;
		background: #123448;
		transform: translateX(-50%) rotate(28deg);
	}

	.mp-pad-minus {
		position: absolute;
		left: 50%;
		bottom: 0.36rem;
		transform: translateX(-50%);
		z-index: 2;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #c9922c;
		color: #6b3d10;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1.15;
		box-shadow: 0 0 0.45rem rgba(255, 214, 110, 0.45);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.mp-pad.got {
		filter: drop-shadow(0 0 0.5rem rgba(255, 214, 110, 0.5));
	}

	.mp-pad.got::before {
		background: repeating-linear-gradient(55deg, #86b394 0 0.26rem, #4f7f72 0.26rem 0.52rem);
		border-color: #2f6a52;
	}

	.mp-pad.got .mp-pad-leaf {
		background: radial-gradient(circle at 50% 40%, #4fb08f 0 56%, #2f8478 60% 100%);
		border-color: #4f9f4a;
	}

	.mp-pad.got .mp-pad-minus {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.mp-pad-mini {
		position: absolute;
		left: 50%;
		bottom: 1.42rem;
		transform: translateX(-50%);
		width: 2.1rem;
		height: 2.1rem;
		z-index: 3;
		animation: pond-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.mp-pad-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mp-path {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(5, 3.3rem);
		gap: 0.44rem 0.4rem;
		justify-content: center;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.mp-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.15rem;
		padding: 0;
		border-radius: 50% 50% 47% 53% / 56% 54% 46% 44%;
		border: 3px solid #56649a;
		background: radial-gradient(circle at 36% 26%, #eef3ff 0 20%, #b8c4e6 50%, #7f8dba 100%);
		color: #ffe08a;
		font: inherit;
		font-size: 1.42rem;
		font-weight: 800;
		line-height: 1;
		text-shadow:
			0 0 0.42rem rgba(255, 196, 92, 0.85),
			0 1px 0 rgba(30, 30, 70, 0.6);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.22rem 0 #3d4a7c,
			0 0.36rem 0.5rem rgba(5, 10, 35, 0.45);
		box-sizing: border-box;
	}

	.mp-stone.decor {
		opacity: 0.86;
	}

	.mp-stone.option {
		cursor: pointer;
		border-color: #c99a3f;
		background: radial-gradient(circle at 36% 26%, #f6f9ff 0 20%, #c9d6f2 48%, #94a4d2 100%);
		color: #ffe08a;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.7),
			0 0 0 0.14rem rgba(255, 214, 110, 0.45),
			0 0 0.8rem rgba(255, 200, 90, 0.38),
			0 0.24rem 0 #3d4a7c,
			0 0.4rem 0.55rem rgba(5, 10, 35, 0.45);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
	}

	.mp-stone.option:disabled {
		cursor: default;
		opacity: 0.58;
	}

	.mp-stone.option:not(:disabled):hover {
		transform: translateY(-0.16rem) scale(1.04);
		border-color: #ffd66e;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.16rem rgba(255, 214, 110, 0.75),
			0 0 1.05rem rgba(255, 200, 90, 0.72),
			0 0.24rem 0 #3d4a7c,
			0 0.45rem 0.6rem rgba(5, 10, 35, 0.5);
	}

	.mp-stone.option:focus-visible {
		outline: 3px solid #9fe0ff;
		outline-offset: 3px;
	}

	.mp-stone.landed {
		opacity: 1;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 0 0.4rem rgba(255, 214, 110, 0.3),
			0 0.24rem 0 #3d4a7c;
	}

	.mp-stone.good {
		opacity: 1;
		border-color: #79c46a;
		background: radial-gradient(circle at 36% 26%, #fbffe9 0 20%, #cdeba6 50%, #8fd07f 100%);
		color: #7a4a12;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.75);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.22rem rgba(160, 220, 130, 0.45),
			0 0 1.05rem rgba(255, 214, 110, 0.8),
			0 0.24rem 0 #3f8f42,
			0 0.4rem 0.55rem rgba(5, 20, 35, 0.45);
		animation: pond-good-hop 420ms ease;
	}

	.mp-stone.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: radial-gradient(circle at 36% 26%, #fff1ef 0 20%, #ffc9c3 52%, #f29389 100%);
		color: #8f2a22;
		text-shadow: none;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.34),
			0 0.24rem 0 #c0453e;
		animation: pond-shake 420ms ease;
	}

	.mp-stone-face {
		position: relative;
		z-index: 2;
	}

	.mp-lotus {
		position: absolute;
		left: -0.55rem;
		top: -0.66rem;
		width: 1.7rem;
		height: 1.7rem;
		z-index: 5;
		pointer-events: none;
		filter: drop-shadow(0 0.1rem 0.16rem rgba(20, 16, 60, 0.4))
			drop-shadow(0 0 0.4rem rgba(200, 184, 255, 0.85));
		animation: pond-lotus-open 520ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.mp-lotus i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.62rem;
		height: 0.95rem;
		margin: -0.78rem 0 0 -0.31rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: linear-gradient(180deg, #ffffff 0%, #dcd4ff 52%, #a28fea 100%);
		border: 1px solid rgba(104, 86, 176, 0.62);
		box-shadow: inset 0.12rem 0 0.16rem rgba(255, 255, 255, 0.6);
		transform-origin: 50% 82%;
	}

	.mp-lotus i:nth-child(1) {
		transform: rotate(0deg);
	}

	.mp-lotus i:nth-child(2) {
		transform: rotate(60deg);
	}

	.mp-lotus i:nth-child(3) {
		transform: rotate(120deg);
	}

	.mp-lotus i:nth-child(4) {
		transform: rotate(180deg);
	}

	.mp-lotus i:nth-child(5) {
		transform: rotate(240deg);
	}

	.mp-lotus i:nth-child(6) {
		transform: rotate(300deg);
	}

	.mp-lotus b {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.68rem;
		height: 0.68rem;
		margin: -0.34rem 0 0 -0.34rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 40%, #fffbe0 0 35%, #ffd66e 72%, #e09a2a 100%);
		border: 1.5px solid #9a7a2a;
		z-index: 2;
	}

	.mp-burst {
		left: 50%;
		top: 34%;
	}

	.mp-swirl {
		position: absolute;
		left: 50%;
		top: 38%;
		width: 0;
		height: 0;
		z-index: 7;
		pointer-events: none;
	}

	.mp-wisp {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.34rem;
		height: 0.34rem;
		margin: -0.17rem 0 0 -0.17rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fffbd0 0 35%, #ffe36a 62%, rgba(255, 220, 90, 0) 80%);
		box-shadow: 0 0 0.5rem 0.18rem rgba(255, 228, 120, 0.8);
		transform: translate(var(--gx, 0), var(--gy, 0));
		animation:
			pond-wisp-gather 900ms ease-out both,
			pond-wisp-float 1.6s ease-in-out 900ms infinite alternate;
		animation-delay: var(--wd, 0ms), calc(var(--wd, 0ms) + 900ms);
	}

	.mp-frog {
		position: absolute;
		left: 50%;
		bottom: 68%;
		transform: translateX(-50%);
		width: 2.9rem;
		height: 2.8rem;
		z-index: 6;
		pointer-events: none;
		filter: drop-shadow(0 0.14rem 0.16rem rgba(5, 10, 30, 0.5))
			drop-shadow(0 0 0.3rem rgba(170, 220, 255, 0.35));
	}

	.mp-frog :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mp-frog.hop {
		animation: pond-frog-hop 280ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.gp-stone.option.landed:disabled,
	.gp-stone.option.good:disabled,
	.gp-stone.option.wrong:disabled,
	.bp-stone.option.landed:disabled,
	.bp-stone.option.good:disabled,
	.bp-stone.option.wrong:disabled,
	.mp-stone.option.landed:disabled,
	.mp-stone.option.good:disabled,
	.mp-stone.option.wrong:disabled {
		opacity: 1;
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
			font-size: 0.72rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 11.2rem;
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
		.gp-helper,
		.bp-helper,
		.mp-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* shared pond pieces */
		.gp-stage,
		.bp-stage,
		.mp-stage {
			min-height: 25.8rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.gp-dock,
		.bp-dock,
		.mp-dock {
			margin-top: 4.6rem;
			gap: 0.35rem;
		}
		.bp-dock {
			margin-top: 4.5rem;
		}
		.gp-dock::before,
		.bp-dock::before,
		.mp-dock::before {
			left: -0.4rem;
			right: -0.4rem;
			bottom: -0.45rem;
			height: 0.9rem;
			border-radius: 0.4rem;
		}
		.gp-tray,
		.bp-tray,
		.mp-tray {
			min-width: 8.4rem;
			max-width: 9.9rem;
			padding: 0.55rem 0.3rem 1.4rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.gp-fruits,
		.bp-fruits,
		.mp-fruits {
			max-width: 8.9rem;
			min-height: 3.8rem;
			gap: 0.08rem;
		}
		.gp-fruit,
		.gp-fruit-spot,
		.bp-fruit,
		.bp-fruit-spot,
		.mp-fruit,
		.mp-fruit-spot {
			width: 2.1rem;
			height: 2.1rem;
		}
		.gp-fruit-spot,
		.bp-fruit-spot,
		.mp-fruit-spot {
			border-radius: 0.55rem;
		}
		.gp-tray-count,
		.bp-tray-count,
		.mp-tray-count {
			font-size: 0.68rem;
			bottom: 0.34rem;
			border-width: 1.5px;
			padding: 0.03rem 0.38rem;
		}
		.gp-pad,
		.bp-pad,
		.mp-pad {
			width: 5.5rem;
			height: 4.1rem;
		}
		.gp-pad::before,
		.bp-pad::before,
		.mp-pad::before {
			height: 2.15rem;
		}
		.gp-pad-leaf,
		.bp-pad-leaf,
		.mp-pad-leaf {
			height: 1.85rem;
		}
		.gp-pad-leaf::after,
		.bp-pad-leaf::after,
		.mp-pad-leaf::after {
			width: 1.1rem;
		}
		.gp-pad-minus,
		.bp-pad-minus,
		.mp-pad-minus {
			font-size: 0.66rem;
			padding: 0.04rem 0.34rem;
			bottom: 0.26rem;
		}
		.gp-pad-mini,
		.bp-pad-mini,
		.mp-pad-mini {
			width: 1.8rem;
			height: 1.8rem;
			bottom: 1.2rem;
		}
		.gp-path,
		.bp-path,
		.mp-path {
			grid-template-columns: repeat(5, 2.9rem);
			gap: 0.38rem 0.3rem;
		}
		.gp-stone,
		.bp-stone,
		.mp-stone {
			width: 2.9rem;
			height: 2.86rem;
			font-size: 1.3rem;
			border-width: 2.5px;
		}
		.gp-stone.option:where(:not(.good):not(.wrong):not(.landed)) {
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
				0 0 0 0.12rem rgba(255, 214, 110, 0.6),
				0 0.2rem 0 #a8681c,
				0 0.3rem 0.4rem rgba(60, 50, 20, 0.25);
		}
		.bp-stone.option:where(:not(.good):not(.wrong):not(.landed)) {
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
				0 0 0 0.12rem rgba(245, 166, 35, 0.6),
				0 0 0 0.26rem rgba(63, 154, 130, 0.26),
				0 0.2rem 0 #2f806c,
				0 0.3rem 0.4rem rgba(40, 70, 50, 0.25);
		}
		.mp-stone.option:where(:not(.good):not(.wrong):not(.landed)) {
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 255, 255, 0.7),
				0 0 0 0.12rem rgba(255, 214, 110, 0.45),
				0 0 0.7rem rgba(255, 200, 90, 0.38),
				0 0.2rem 0 #3d4a7c,
				0 0.3rem 0.4rem rgba(5, 10, 35, 0.45);
		}
		.gp-frog,
		.bp-frog,
		.mp-frog {
			width: 2.9rem;
			height: 2.8rem;
		}
		.gp-lotus,
		.mp-lotus {
			left: -0.42rem;
			top: -0.58rem;
		}

		/* A mobile */
		.gp-sun-glow {
			right: -3rem;
			top: -2.6rem;
			width: 10rem;
			height: 10rem;
		}
		.gp-sun {
			right: 1rem;
			top: 3.45rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.gp-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2.1rem;
			height: 0.82rem;
		}
		.gp-cloud.c2 {
			left: 4.4rem;
			top: 1.85rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.gp-cloud.c3 {
			right: 5.2rem;
			top: 0.9rem;
			width: 1.6rem;
			height: 0.64rem;
		}
		.gp-hill.back {
			height: 5.6rem;
		}
		.gp-hill.mid {
			height: 4.3rem;
		}
		.gp-hill.front {
			height: 2.8rem;
		}
		.gp-willow {
			left: -0.55rem;
		}
		.gp-reeds {
			top: 3.1rem;
			width: 1.8rem;
			height: 2.8rem;
		}
		.gp-reeds.left {
			left: 5.3rem;
		}
		.gp-reeds.right {
			right: 4.2rem;
		}
		.gp-lily.l1 {
			left: 4%;
			top: 50%;
		}
		.gp-lily.l3 {
			left: -0.4rem;
			bottom: 12%;
		}
		.gp-lily.l4 {
			left: 27%;
			top: 45%;
		}

		.gp-lily.l5 {
			right: 1%;
			bottom: 26.5%;
			width: 1.9rem;
			height: 0.82rem;
		}
		.gp-butterfly.f1 {
			left: 17%;
			top: 40%;
		}
		.gp-butterfly.f2 {
			right: 17%;
			top: 34%;
		}
		.gp-butterfly.f3 {
			left: 38%;
			bottom: 33%;
		}

		/* B mobile */
		.bp-sun {
			left: 0.6rem;
			top: 0.55rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.bp-sun::before {
			inset: -0.62rem;
		}
		.bp-cloud.c1 {
			left: 3.4rem;
			top: 0.8rem;
			width: 1.9rem;
			height: 0.74rem;
		}
		.bp-cloud.c2 {
			right: 6.4rem;
			top: 1.05rem;
			width: 1.5rem;
			height: 0.6rem;
		}
		.bp-hill.back {
			height: 5rem;
		}
		.bp-hill.front {
			height: 3.6rem;
		}
		.bp-fence {
			height: 2.3rem;
		}
		.bp-grass {
			top: 31.4%;
		}
		.bp-sunflower.s1 {
			left: 0.65rem;
			top: 3.25rem;
			height: 3.1rem;
		}
		.bp-sunflower.s1 i {
			width: 1.65rem;
			height: 1.65rem;
			margin-left: -0.825rem;
			top: -0.72rem;
		}
		.bp-sunflower.s1 i::after {
			width: 0.66rem;
			height: 0.66rem;
			margin: -0.33rem 0 0 -0.33rem;
		}
		.bp-sunflower.s2 {
			left: 2.75rem;
			top: 3.6rem;
			height: 2.6rem;
		}
		.bp-sunflower.s2 i {
			width: 1.35rem;
			height: 1.35rem;
			margin-left: -0.675rem;
			top: -0.56rem;
		}
		.bp-sunflower.s2 i::after {
			width: 0.54rem;
			height: 0.54rem;
			margin: -0.27rem 0 0 -0.27rem;
		}
		.bp-sunflower::before {
			top: 1.3rem;
			width: 0.8rem;
			height: 0.36rem;
		}
		.bp-sunflower::after {
			top: 1.9rem;
			width: 0.72rem;
			height: 0.32rem;
		}
		.bp-daisy.d1 {
			left: 4.95rem;
			top: 4.3rem;
			width: 0.7rem;
			height: 0.7rem;
		}
		.bp-daisy.d2 {
			left: 6.6rem;
			top: 4.05rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.bp-daisy.d3 {
			left: 0.5rem;
			top: 4.5rem;
			width: 0.62rem;
			height: 0.62rem;
		}
		.bp-can {
			left: 8.5rem;
			top: 3.3rem;
			transform: scale(0.82);
			transform-origin: 50% 100%;
		}
		.bp-pot {
			left: 12.9rem;
			top: 3.25rem;
			transform: scale(0.85);
			transform-origin: 50% 100%;
		}
		.bp-reeds {
			top: 3.1rem;
			width: 1.7rem;
			height: 2.7rem;
		}
		.bp-reeds.left {
			left: 0.2rem;
		}
		.bp-reeds.right {
			right: 0.2rem;
		}
		.bp-lily.l1 {
			left: 4%;
			top: 52%;
		}
		.bp-lily.l3 {
			left: -0.4rem;
			bottom: 12%;
		}
		.bp-lily.l4 {
			left: 27%;
			top: 47%;
		}

		.bp-lily.l5 {
			right: 1%;
			bottom: 26.5%;
			width: 1.9rem;
			height: 0.82rem;
		}
		.bp-bunny {
			right: 0.45rem;
			top: 2.1rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		/* C mobile */
		.mp-moon-glow {
			right: 0.3rem;
			top: -0.6rem;
			width: 5.4rem;
			height: 5.4rem;
		}
		.mp-moon {
			right: 1.8rem;
			top: 0.95rem;
			width: 2.5rem;
			height: 2.5rem;
			box-shadow: inset -0.56rem 0.16rem 0 0 #fff2bd;
		}
		.mp-hill.back {
			height: 5.2rem;
		}
		.mp-hill.front {
			height: 3.8rem;
		}
		.mp-reeds {
			top: 3.3rem;
			width: 1.9rem;
			height: 3rem;
		}
		.mp-reflection {
			right: 1.5rem;
			width: 2.4rem;
			height: 28%;
		}
		.mp-shimmer.s1 {
			left: 8%;
			top: 38%;
		}
		.mp-shimmer.s2 {
			right: 10%;
			top: 46%;
		}
		.mp-shimmer.s3 {
			left: 38%;
			bottom: 27%;
		}
		.mp-lily.l1 {
			left: 4%;
			top: 50%;
		}
		.mp-lily.l3 {
			left: -0.4rem;
			bottom: 12%;
		}
		.mp-lily.l4 {
			left: 27%;
			top: 45%;
		}

		.mp-lily.l5 {
			right: 1%;
			bottom: 26.5%;
			width: 1.9rem;
			height: 0.82rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.gp-helper,
		.bp-helper,
		.mp-helper,
		.gp-pip,
		.bp-pip,
		.mp-pip,
		.gp-stone,
		.gp-stone.option,
		.bp-stone,
		.bp-stone.option,
		.mp-stone,
		.mp-stone.option,
		.gp-tray,
		.bp-tray,
		.mp-tray,
		.gp-pad,
		.bp-pad,
		.mp-pad,
		.gp-pad-leaf,
		.bp-pad-leaf,
		.mp-pad-leaf,
		.gp-pad-minus,
		.bp-pad-minus,
		.mp-pad-minus,
		.gp-frog,
		.bp-frog,
		.mp-frog,
		.bp-frog.grabbable,
		.bp-ghost,
		.gp-bud,
		.bp-bunny,
		.gp-lotus,
		.mp-lotus {
			transition: none;
		}
		.gp-spark,
		.bp-spark,
		.mp-spark,
		.gp-cloud,
		.bp-cloud,
		.gp-sun-glow,
		.bp-sun::before,
		.gp-willow,
		.gp-butterfly,
		.gp-butterfly::before,
		.gp-butterfly::after,
		.gp-shimmer,
		.bp-shimmer,
		.mp-shimmer,
		.gp-bloom,
		.bp-bloom,
		.mp-bloom,
		.bp-sunflower,
		.bp-daisy,
		.mp-star,
		.mp-moon-glow,
		.mp-reflection,
		.mp-firefly,
		.gp-fruit-spot,
		.bp-fruit-spot,
		.mp-fruit-spot,
		.gp-pad-mini,
		.bp-pad-mini,
		.mp-pad-mini,
		.gp-frog.hop,
		.bp-frog.hop,
		.bp-frog.spring,
		.mp-frog.hop,
		.gp-stone.good,
		.gp-stone.wrong,
		.bp-stone.good,
		.bp-stone.wrong,
		.mp-stone.good,
		.mp-stone.wrong,
		.gp-lotus,
		.mp-lotus,
		.bp-bunny.cheer,
		.mp-wisp {
			animation: none;
		}
		.bp-bunny :global(svg) {
			animation: none;
		}
		.gp-burst,
		.bp-burst,
		.mp-burst {
			display: none;
		}
	}
</style>
