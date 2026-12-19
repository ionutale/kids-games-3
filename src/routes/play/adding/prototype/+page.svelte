<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 3 (Sunny market stall
	 * interaction + sticker/UI iterations).
	 * Three iterations of the chosen C Fruit count strip / Sunny market stall
	 * over the same four demo boards, using the 10 approved shared realistic
	 * fruit.* stickers:
	 *   A Morning crate        — two-row wooden counting crate (ten-frame), drag or tap fruits in with fly clones.
	 *   B Conveyor & register  — tap fruits along a conveyor belt, ring up the total on a toy cash register.
	 *   C Chalkboard stall     — teal-awning stall with a chalkboard of numbered chalk squares and wicker baskets.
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
	} from '#lib/adding-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const FLY_MS = 320;
	const SIDES = ['left', 'right'] as const;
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
	const backHref = $derived(localizeHref('/play/adding', { locale }));
	const prefersReduced = (): boolean =>
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
	const mcTimers = makeTimers();
	const cvTimers = makeTimers();
	const cbTimers = makeTimers();

	// ── A — Morning crate (two-row counting crate, drag or tap) ────────────
	let mcBoard = $state(0);
	let mcPips = $state<boolean[]>([false, false, false]);
	let mcDone = $state(false);
	let mcPlaced = $state<string[]>([]);
	let mcLanded = $state<string[]>([]);
	let mcFlies = $state<
		{ id: number; left: number; top: number; mx: number; my: number; dx: number; dy: number }[]
	>([]);
	let mcNextFly = 0;
	let mcFeedback = $state<'correct' | 'wrong' | null>(null);
	let mcWrong = $state<number | null>(null);
	let mcRight = $state<number | null>(null);
	let mcMisses = $state(0);
	let mcDragActive = $state(false);
	let mcGhost = $state<{ x: number; y: number } | null>(null);
	let mcHoverCrate = $state(false);
	let mcDragToken = $state<string | null>(null);
	let mcPointerId = -1;
	let mcStartX = 0;
	let mcStartY = 0;
	let mcMoved = false;
	let mcSuppressClick = false;
	const mcCurrent = $derived(DEMO_BOARDS[mcBoard] ?? DEMO_BOARDS[0]);
	const mcRows = $derived(mcCurrent.maxTotal <= 5 ? 1 : 2);
	const mcCols = $derived(Math.ceil(mcCurrent.maxTotal / mcRows));
	const mcReady = $derived(mcPlaced.length >= mcCurrent.total);
	const mcHelper = $derived(
		mcReady
			? 'All counted! Tap the number tile for how many altogether.'
			: mcPlaced.length === 0
				? 'Drag a fruit into the counting crate — or just tap it — to count it.'
				: `${mcPlaced.length} counted — drag or tap the next fruit!`
	);

	function mcResetDrag(): void {
		mcPointerId = -1;
		mcMoved = false;
		mcDragActive = false;
		mcHoverCrate = false;
		mcDragToken = null;
		mcGhost = null;
	}
	function mcStart(): void {
		mcTimers.clear();
		mcBoard = 0;
		mcPips = [false, false, false];
		mcDone = false;
		mcPlaced = [];
		mcLanded = [];
		mcFlies = [];
		mcNextFly = 0;
		mcFeedback = null;
		mcWrong = null;
		mcRight = null;
		mcMisses = 0;
		mcSuppressClick = false;
		mcResetDrag();
	}
	function mcRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? mcCurrent.left : mcCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!mcPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function mcCount(token: string, from: { x: number; y: number }): void {
		if (mcDone || mcFeedback !== null || mcReady || mcPlaced.includes(token)) return;
		const placeIdx = mcPlaced.length;
		const cellEl = document.querySelector(`.mc-cell[data-slot="${placeIdx + 1}"]`);
		const toRect = cellEl?.getBoundingClientRect();
		mcPlaced = [...mcPlaced, token];
		if (!toRect || prefersReduced()) {
			mcLanded = [...mcLanded, token];
			return;
		}
		const to = { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 };
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const id = mcNextFly++;
		mcFlies = [
			...mcFlies,
			{ id, left: from.x, top: from.y, mx: dx * 0.5, my: dy * 0.5 - 36, dx, dy }
		];
		mcTimers.later(FLY_MS, () => {
			mcFlies = mcFlies.filter((f) => f.id !== id);
			mcLanded = [...mcLanded, token];
		});
	}
	function mcFruitTap(token: string, event: MouseEvent): void {
		if (mcSuppressClick) {
			mcSuppressClick = false;
			return;
		}
		if (mcDone || mcFeedback !== null || mcReady) return;
		const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
		mcCount(token, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
	}
	function mcFruitDown(token: string, event: PointerEvent): void {
		if (mcDone || mcFeedback !== null || mcReady) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		mcPointerId = event.pointerId;
		mcStartX = event.clientX;
		mcStartY = event.clientY;
		mcMoved = false;
		mcDragActive = false;
		mcHoverCrate = false;
		mcDragToken = token;
		mcGhost = null;
		mcSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function mcPointerMove(event: PointerEvent): void {
		if (mcPointerId === -1 || event.pointerId !== mcPointerId) return;
		if (!mcMoved) {
			if (Math.hypot(event.clientX - mcStartX, event.clientY - mcStartY) < 8) return;
			mcMoved = true;
			mcDragActive = true;
		}
		mcGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		mcHoverCrate = !!under?.closest?.('.mc-frame');
	}
	function mcPointerUp(event: PointerEvent): void {
		if (mcPointerId === -1 || event.pointerId !== mcPointerId) return;
		const wasMoved = mcMoved;
		const over = mcHoverCrate;
		const token = mcDragToken;
		const at = { x: event.clientX, y: event.clientY };
		mcResetDrag();
		if (wasMoved) {
			mcSuppressClick = true;
			setTimeout(() => {
				mcSuppressClick = false;
			}, 0);
			if (over && token) mcCount(token, at);
		}
	}
	function mcPointerCancel(event: PointerEvent): void {
		if (mcPointerId === -1 || event.pointerId !== mcPointerId) return;
		mcResetDrag();
	}
	function mcAnswer(value: number): void {
		if (mcDone || mcFeedback !== null || !mcReady) return;
		if (value === mcCurrent.total) {
			mcWrong = null;
			mcRight = value;
			mcFeedback = 'correct';
			mcTimers.later(ADVANCE_MS, () => {
				mcPips = mcPips.map((done, index) => (index === mcBoard ? true : done));
				mcFeedback = null;
				mcRight = null;
				if (mcBoard + 1 >= DEMO_BOARDS.length) {
					mcDone = true;
				} else {
					mcTimers.clear();
					mcBoard += 1;
					mcPlaced = [];
					mcLanded = [];
					mcFlies = [];
					mcNextFly = 0;
				}
			});
		} else {
			mcRight = null;
			mcWrong = value;
			mcFeedback = 'wrong';
			mcMisses += 1;
			mcTimers.later(WRONG_MS, () => {
				mcFeedback = null;
				mcWrong = null;
			});
		}
	}

	// ── B — Conveyor & register (tap fruit → belt, register keys) ──────────
	let cvBoard = $state(0);
	let cvPips = $state<boolean[]>([false, false, false]);
	let cvDone = $state(false);
	let cvPlaced = $state<string[]>([]);
	let cvFlies = $state<
		{ id: number; left: number; top: number; mx: number; my: number; dx: number; dy: number }[]
	>([]);
	let cvNextFly = 0;
	let cvFeedback = $state<'correct' | 'wrong' | null>(null);
	let cvWrong = $state<number | null>(null);
	let cvRight = $state<number | null>(null);
	let cvMisses = $state(0);
	let cvNudge = $state(false);
	let cvNudgeId = 0;
	let cvSpinKey = $state(0);
	const cvCurrent = $derived(DEMO_BOARDS[cvBoard] ?? DEMO_BOARDS[0]);
	const cvReady = $derived(cvPlaced.length >= cvCurrent.total);
	const cvHelper = $derived(
		cvReady
			? 'All counted! Tap the register key for how many altogether.'
			: cvPlaced.length === 0
				? 'Tap a fruit — it rides the belt into the next spot to count it.'
				: `${cvPlaced.length} counted — tap the next fruit!`
	);
	const cvDisplay = $derived(
		cvDone
			? '—'
			: cvFeedback === 'correct' && cvRight !== null
				? String(cvRight)
				: cvFeedback === 'wrong' && cvWrong !== null
					? String(cvWrong)
					: '?'
	);

	function cvStart(): void {
		cvTimers.clear();
		cvBoard = 0;
		cvPips = [false, false, false];
		cvDone = false;
		cvPlaced = [];
		cvFlies = [];
		cvNextFly = 0;
		cvFeedback = null;
		cvWrong = null;
		cvRight = null;
		cvMisses = 0;
		cvNudge = false;
		cvNudgeId = 0;
		cvSpinKey = 0;
	}
	function cvRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? cvCurrent.left : cvCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!cvPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function cvCount(token: string): void {
		if (cvDone || cvFeedback !== null || cvReady || cvPlaced.includes(token)) return;
		const placeIdx = cvPlaced.length;
		const srcEl = document.querySelector(`.cv-fruit[data-token="${token}"]`);
		const plateEl = document.querySelector(`.cv-plate[data-slot="${placeIdx + 1}"]`);
		const srcRect = srcEl?.getBoundingClientRect();
		const toRect = plateEl?.getBoundingClientRect();
		cvPlaced = [...cvPlaced, token];
		if (prefersReduced()) return;
		if (srcRect && toRect) {
			const from = { x: srcRect.left + srcRect.width / 2, y: srcRect.top + srcRect.height / 2 };
			const to = { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 };
			const dx = to.x - from.x;
			const dy = to.y - from.y;
			const id = cvNextFly++;
			cvFlies = [
				...cvFlies,
				{ id, left: from.x, top: from.y, mx: dx * 0.5, my: dy * 0.5 - 34, dx, dy }
			];
			cvTimers.later(FLY_MS, () => {
				cvFlies = cvFlies.filter((f) => f.id !== id);
			});
		}
		cvSpinKey += 1;
		cvNudge = true;
		const id = ++cvNudgeId;
		cvTimers.later(230, () => {
			if (cvNudgeId === id) cvNudge = false;
		});
	}
	function cvAnswer(value: number): void {
		if (cvDone || cvFeedback !== null || !cvReady) return;
		if (value === cvCurrent.total) {
			cvWrong = null;
			cvRight = value;
			cvFeedback = 'correct';
			cvTimers.later(ADVANCE_MS, () => {
				cvPips = cvPips.map((done, index) => (index === cvBoard ? true : done));
				cvFeedback = null;
				cvRight = null;
				if (cvBoard + 1 >= DEMO_BOARDS.length) {
					cvDone = true;
				} else {
					cvTimers.clear();
					cvBoard += 1;
					cvPlaced = [];
					cvFlies = [];
					cvNextFly = 0;
					cvNudge = false;
				}
			});
		} else {
			cvRight = null;
			cvWrong = value;
			cvFeedback = 'wrong';
			cvMisses += 1;
			cvTimers.later(WRONG_MS, () => {
				cvFeedback = null;
				cvWrong = null;
			});
		}
	}

	// ── C — Chalkboard stall (tap fruit → chalk squares, wooden blocks) ────
	let cbBoard = $state(0);
	let cbPips = $state<boolean[]>([false, false, false]);
	let cbDone = $state(false);
	let cbPlaced = $state<string[]>([]);
	let cbFeedback = $state<'correct' | 'wrong' | null>(null);
	let cbWrong = $state<number | null>(null);
	let cbRight = $state<number | null>(null);
	let cbMisses = $state(0);
	const cbCurrent = $derived(DEMO_BOARDS[cbBoard] ?? DEMO_BOARDS[0]);
	const cbReady = $derived(cbPlaced.length >= cbCurrent.total);
	const cbHelper = $derived(
		cbReady
			? 'All counted! Tap the wooden block for how many altogether.'
			: cbPlaced.length === 0
				? 'Tap a fruit — it pops onto the next chalk square to count it.'
				: `${cbPlaced.length} counted — tap the next fruit!`
	);

	function cbStart(): void {
		cbTimers.clear();
		cbBoard = 0;
		cbPips = [false, false, false];
		cbDone = false;
		cbPlaced = [];
		cbFeedback = null;
		cbWrong = null;
		cbRight = null;
		cbMisses = 0;
	}
	function cbRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? cbCurrent.left : cbCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!cbPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function cbCount(token: string): void {
		if (cbDone || cbFeedback !== null || cbReady || cbPlaced.includes(token)) return;
		cbPlaced = [...cbPlaced, token];
	}
	function cbAnswer(value: number): void {
		if (cbDone || cbFeedback !== null || !cbReady) return;
		if (value === cbCurrent.total) {
			cbWrong = null;
			cbRight = value;
			cbFeedback = 'correct';
			cbTimers.later(ADVANCE_MS, () => {
				cbPips = cbPips.map((done, index) => (index === cbBoard ? true : done));
				cbFeedback = null;
				cbRight = null;
				if (cbBoard + 1 >= DEMO_BOARDS.length) {
					cbDone = true;
				} else {
					cbBoard += 1;
					cbPlaced = [];
				}
			});
		} else {
			cbRight = null;
			cbWrong = value;
			cbFeedback = 'wrong';
			cbMisses += 1;
			cbTimers.later(WRONG_MS, () => {
				cbFeedback = null;
				cbWrong = null;
			});
		}
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') mcStart();
			else if (key === 'B') cvStart();
			else cbStart();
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
		if (iteration === 'A') mcStart();
		else if (iteration === 'B') cvStart();
		else cbStart();
	}
	onDestroy(() => {
		mcTimers.clear();
		cvTimers.clear();
		cbTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: mcDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${mcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: mcDone ? '—' : `${mcCurrent.left} + ${mcCurrent.right}`,
				progressLabel: 'Counted',
				progress: mcDone ? '—' : `${mcPlaced.length} / ${mcCurrent.total}`,
				choice: mcRight !== null ? String(mcRight) : mcWrong !== null ? String(mcWrong) : '—',
				result: mcDone ? 'done' : (mcFeedback ?? 'idle'),
				misses: mcMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: cvDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${cvBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: cvDone ? '—' : `${cvCurrent.left} + ${cvCurrent.right}`,
				progressLabel: 'Counted',
				progress: cvDone ? '—' : `${cvPlaced.length} / ${cvCurrent.total}`,
				choice: cvRight !== null ? String(cvRight) : cvWrong !== null ? String(cvWrong) : '—',
				result: cvDone ? 'done' : (cvFeedback ?? 'idle'),
				misses: cvMisses
			};
		}
		return {
			board: cbDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: cbDone ? '—' : `${cbCurrent.left} + ${cbCurrent.right}`,
			progressLabel: 'Counted',
			progress: cbDone ? '—' : `${cbPlaced.length} / ${cbCurrent.total}`,
			choice: cbRight !== null ? String(cbRight) : cbWrong !== null ? String(cbWrong) : '—',
			result: cbDone ? 'done' : (cbFeedback ?? 'idle'),
			misses: cbMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Add the fruit redesign round 3 (Sunny market stall iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">
			Prototype · round 3 (Sunny market stall iterations) · not shipped
		</span>
		<h1>Add the fruit — Sunny market stall iterations</h1>
		<p>
			Learning goal: <strong>{m.adding_desc()}</strong> The chosen iteration is
			<strong>A — Sunny market stall</strong> (Fruit count strip): count every fruit onto the
			numbered spots, then tap the number for how many altogether. This round iterates the
			interaction + sticker/UI three more ways over the same four demo boards that mirror the level
			ladder — Board 1 Level 1 / apple / 1 + 3 = 4 (options 2, 4, 3), Board 2 Level 4 / banana / 2 +
			4 = 6 (options 6, 3, 5), Board 3 Level 7 / lemon / 4 + 5 = 9 (options 8, 9, 7), Board 4 Level
			10 / watermelon / 4 + 6 = 10 (options 9, 10, 8) — using the prompt <code>adding_name</code>
			({m.adding_name()}), hint <code>adding_hint_count</code> ({m.adding_hint_count()}),
			<code>correctTap</code> ({m.correctTap()}), <code>tryAgain</code> ({m.tryAgain()}) and the 10
			approved shared realistic <code>fruit.*</code> stickers (no new art keys).
			<strong>A Morning crate</strong>
			packs the counting strip into a compact two-row wooden crate (a ten-frame: 4 / 3+3 / 5+4 / 5+5 compartments)
			with big fruit stickers, so it fits phones and shows fives; drag a fruit into the crate (cream ghost
			tag, hot honey crate, pulsing next compartment) or tap it to send a realistic sticker fly clone
			arcing into the next compartment with a drop pop, then tap the wooden number tile.
			<strong>B Conveyor &amp; register</strong>
			runs the strip as a slatted conveyor belt with turning rollers: tap a fruit, it rides the belt into
			the next plate (belts nudge, rollers spin), and the answer choices become chunky keys on a toy cash
			register with a display window and a coin drawer that pops open on the right answer.
			<strong>C Chalkboard stall</strong> swaps the awning to teal and hangs a framed chalkboard of
			numbered chalk squares above two wicker baskets: tap a fruit and it pops onto the next square
			with a chalk check mark and dust puffs, then tap a wooden block for the total. Wrong answers
			wobble coral with <code>tryAgain</code> “Try again!” and a 900 ms lock (no fail state, misses
			counted); right answers hop green with 6 sparks, <code>correctTap</code> “Yes!”, a filled honey
			pip after the 1040 ms hold, and advance; done screens have Confetti, realistic apple + watermelon
			win art, 3 honey stars and Play again. All three reuse the 10 shared realistic fruits. Play all
			three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Sunny market stall iterations">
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
				{#if mcDone}
					<div class="proto-done">
						<Confetti />
						<div class="mc-win-art" aria-hidden="true">
							<span class="mc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="mc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={mcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {mcBoard + 1} of {TOTAL_DEMO_BOARDS} · {mcCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="mc-helper" class:good={mcReady}>{mcHelper}</p>
					<div class="mc-pips" aria-hidden="true">
						{#each mcPips as done, index (index)}
							<span class="mc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="mc-stage" data-feedback={mcFeedback ?? ''} data-board={mcBoard + 1}>
						<span class="mc-wall" aria-hidden="true"></span>
						<span class="mc-awning" aria-hidden="true"></span>
						<span class="mc-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="mc-counter" aria-hidden="true"></span>
						<span class="mc-plant" aria-hidden="true">
							<i class="mc-pot"></i>
							<i class="mc-leaf l1"></i><i class="mc-leaf l2"></i><i class="mc-leaf l3"></i>
						</span>
						<div class="mc-frame-wrap" style={`--cols:${mcCols}; --rows:${mcRows}`}>
							<div
								class="mc-frame"
								class:hot={mcDragActive && mcHoverCrate}
								class:good={mcFeedback === 'correct'}
								aria-hidden="true"
							>
								<div class="mc-cells">
									{#each Array.from({ length: mcCurrent.maxTotal }, (_, i) => i) as i (i)}
										{@const token = mcPlaced[i]}
										<span
											class="mc-cell"
											class:filled={!!token && mcLanded.includes(token)}
											class:waiting={!!token && !mcLanded.includes(token)}
											class:next={!token && i === mcPlaced.length && !mcReady}
											data-slot={i + 1}
										>
											<span class="mc-cell-num">{i + 1}</span>
											{#if token && mcLanded.includes(token)}
												<span class="mc-cell-fruit"><FruitArt fruit={mcCurrent.fruit} {i} /></span>
											{/if}
										</span>
									{/each}
								</div>
							</div>
							{#if mcFeedback === 'correct' && mcRight !== null}
								<span class="mc-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mc-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<div class="mc-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="mc-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? mcCurrent.left : mcCurrent.right}
								<div class="mc-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !mcPlaced.includes(token)}
											<button
												class="mc-fruit"
												class:dim={mcDragActive && mcDragToken === token}
												data-token={token}
												type="button"
												disabled={mcReady || mcFeedback !== null}
												aria-label="Count this fruit"
												onclick={(event) => mcFruitTap(token, event)}
												onpointerdown={(event) => mcFruitDown(token, event)}
											>
												<FruitArt fruit={mcCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if mcRemaining(side) === 0}
										<span class="mc-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="mc-tiles" role="group" aria-label="Choose the total">
							{#each mcCurrent.options as option (option)}
								<button
									class="mc-tile"
									class:good={mcFeedback === 'correct' && mcRight === option}
									class:wrong={mcFeedback === 'wrong' && mcWrong === option}
									data-value={option}
									type="button"
									disabled={!mcReady || mcFeedback !== null}
									aria-label={String(option)}
									onclick={() => mcAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={mcFeedback === 'correct'}
						class:retry={mcFeedback === 'wrong'}
						data-feedback={mcFeedback ?? ''}
						aria-live="polite"
					>
						{#if mcFeedback === 'correct'}{m.correctTap()}{:else if mcFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if cvDone}
					<div class="proto-done">
						<Confetti />
						<div class="cv-win-art" aria-hidden="true">
							<span class="cv-win-cue"><FruitArt fruit="apple" /></span>
							<span class="cv-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="cv-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={cvStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {cvBoard + 1} of {TOTAL_DEMO_BOARDS} · {cvCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="cv-helper" class:good={cvReady}>{cvHelper}</p>
					<div class="cv-pips" aria-hidden="true">
						{#each cvPips as done, index (index)}
							<span class="cv-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="cv-stage" data-feedback={cvFeedback ?? ''} data-board={cvBoard + 1}>
						<span class="cv-wall" aria-hidden="true"></span>
						<span class="cv-awning" aria-hidden="true"></span>
						<span class="cv-counter" aria-hidden="true"></span>
						<div class="cv-belt-row" style={`--n:${cvCurrent.maxTotal}`}>
							<span class="cv-roller left" aria-hidden="true">
								{#key cvSpinKey}<i></i>{/key}
							</span>
							<div
								class="cv-belt"
								class:nudge={cvNudge}
								class:good={cvFeedback === 'correct'}
								aria-hidden="true"
							>
								{#each Array.from({ length: cvCurrent.maxTotal }, (_, i) => i) as i (i)}
									{@const token = cvPlaced[i]}
									<span
										class="cv-plate"
										class:filled={!!token}
										class:latest={!!token && i === cvPlaced.length - 1 && cvFeedback === null}
										class:next={!token && i === cvPlaced.length && !cvReady}
										data-slot={i + 1}
									>
										<span class="cv-plate-num">{i + 1}</span>
										{#if token}
											<span class="cv-plate-fruit"><FruitArt fruit={cvCurrent.fruit} {i} /></span>
										{/if}
									</span>
								{/each}
								{#if cvFeedback === 'correct' && cvRight !== null}
									<span class="cv-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="cv-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<span class="cv-roller right" aria-hidden="true">
								{#key cvSpinKey}<i></i>{/key}
							</span>
						</div>
						<div class="cv-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="cv-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? cvCurrent.left : cvCurrent.right}
								<div class="cv-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !cvPlaced.includes(token)}
											<button
												class="cv-fruit"
												data-token={token}
												type="button"
												disabled={cvReady || cvFeedback !== null}
												aria-label="Count this fruit"
												onclick={() => cvCount(token)}
											>
												<FruitArt fruit={cvCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if cvRemaining(side) === 0}
										<span class="cv-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div
							class="cv-register"
							class:good={cvFeedback === 'correct' && cvRight !== null}
							class:wrong={cvFeedback === 'wrong' && cvWrong !== null}
						>
							<div class="cv-reg-body">
								<span
									class="cv-display"
									class:good={cvFeedback === 'correct' && cvRight !== null}
									class:retry={cvFeedback === 'wrong' && cvWrong !== null}
									aria-hidden="true"
								>
									{cvDisplay}
								</span>
								<div class="cv-keys" role="group" aria-label="Choose the total">
									{#each cvCurrent.options as option (option)}
										<button
											class="cv-key"
											class:good={cvFeedback === 'correct' && cvRight === option}
											class:wrong={cvFeedback === 'wrong' && cvWrong === option}
											data-value={option}
											type="button"
											disabled={!cvReady || cvFeedback !== null}
											aria-label={String(option)}
											onclick={() => cvAnswer(option)}
										>
											{option}
										</button>
									{/each}
								</div>
							</div>
							<span
								class="cv-drawer"
								class:open={cvFeedback === 'correct' && cvRight !== null}
								aria-hidden="true"
							>
								<i></i>
							</span>
						</div>
					</div>
					<p
						class="feedback"
						class:good={cvFeedback === 'correct'}
						class:retry={cvFeedback === 'wrong'}
						data-feedback={cvFeedback ?? ''}
						aria-live="polite"
					>
						{#if cvFeedback === 'correct'}{m.correctTap()}{:else if cvFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if cbDone}
					<div class="proto-done">
						<Confetti />
						<div class="cb-win-art" aria-hidden="true">
							<span class="cb-win-cue"><FruitArt fruit="apple" /></span>
							<span class="cb-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="cb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={cbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {cbBoard + 1} of {TOTAL_DEMO_BOARDS} · {cbCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="cb-helper" class:good={cbReady}>{cbHelper}</p>
					<div class="cb-pips" aria-hidden="true">
						{#each cbPips as done, index (index)}
							<span class="cb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="cb-stage" data-feedback={cbFeedback ?? ''} data-board={cbBoard + 1}>
						<span class="cb-wall" aria-hidden="true"></span>
						<span class="cb-awning" aria-hidden="true"></span>
						<span class="cb-counter" aria-hidden="true"></span>
						<div class="cb-board-wrap" style={`--n:${cbCurrent.maxTotal}`}>
							<div
								class="cb-board"
								class:good={cbFeedback === 'correct' && cbRight !== null}
								aria-hidden="true"
							>
								{#each Array.from({ length: cbCurrent.maxTotal }, (_, i) => i) as i (i)}
									{@const token = cbPlaced[i]}
									<span
										class="cb-cell"
										class:filled={!!token}
										class:latest={!!token && i === cbPlaced.length - 1 && cbFeedback === null}
										class:next={!token && i === cbPlaced.length && !cbReady}
										data-slot={i + 1}
									>
										<span class="cb-cell-num">{i + 1}</span>
										{#if token}
											<span class="cb-cell-fruit"><FruitArt fruit={cbCurrent.fruit} {i} /></span>
											<span class="cb-check">✓</span>
											<i class="cb-puff p1"></i>
											<i class="cb-puff p2"></i>
										{/if}
									</span>
								{/each}
								{#if cbFeedback === 'correct' && cbRight !== null}
									<span class="cb-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="cb-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="cb-baskets">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="cb-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? cbCurrent.left : cbCurrent.right}
								<div class="cb-basket" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !cbPlaced.includes(token)}
											<button
												class="cb-fruit"
												data-token={token}
												type="button"
												disabled={cbReady || cbFeedback !== null}
												aria-label="Count this fruit"
												onclick={() => cbCount(token)}
											>
												<FruitArt fruit={cbCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if cbRemaining(side) === 0}
										<span class="cb-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="cb-blocks" role="group" aria-label="Choose the total">
							{#each cbCurrent.options as option (option)}
								<button
									class="cb-block"
									class:good={cbFeedback === 'correct' && cbRight === option}
									class:wrong={cbFeedback === 'wrong' && cbWrong === option}
									data-value={option}
									type="button"
									disabled={!cbReady || cbFeedback !== null}
									aria-label={String(option)}
									onclick={() => cbAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={cbFeedback === 'correct'}
						class:retry={cbFeedback === 'wrong'}
						data-feedback={cbFeedback ?? ''}
						aria-live="polite"
					>
						{#if cbFeedback === 'correct'}{m.correctTap()}{:else if cbFeedback === 'wrong'}{m.tryAgain()}{/if}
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

	<section class="proto-tray" aria-label="Fruits in Add the fruit">
		<h2>
			Fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused across all three
				iterations — no new art keys; legacy <code>FruitArt</code> SVG stays as fallback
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

{#if iteration === 'A' && mcGhost && mcDragActive && mcDragToken && !mcDone}
	<span class="mc-ghost" style={`left:${mcGhost.x}px; top:${mcGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={mcCurrent.fruit} i={0} />
	</span>
{/if}

{#each mcFlies as fly (fly.id)}
	<span
		class="mc-fly"
		style={`left:${fly.left}px; top:${fly.top}px; --mx:${fly.mx}px; --my:${fly.my}px; --dx:${fly.dx}px; --dy:${fly.dy}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={mcCurrent.fruit} i={0} />
	</span>
{/each}

{#each cvFlies as fly (fly.id)}
	<span
		class="cv-fly"
		style={`left:${fly.left}px; top:${fly.top}px; --mx:${fly.mx}px; --my:${fly.my}px; --dx:${fly.dx}px; --dy:${fly.dy}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={cvCurrent.fruit} i={0} />
	</span>
{/each}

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
	onpointermove={mcPointerMove}
	onpointerup={mcPointerUp}
	onpointercancel={mcPointerCancel}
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

	.mc-win-art,
	.cv-win-art,
	.cb-win-art {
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

	.mc-win-cue,
	.cv-win-cue,
	.cb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mc-win-cue :global(svg),
	.cv-win-cue :global(svg),
	.cb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-stars,
	.cv-win-stars,
	.cb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mc-win-stars span:nth-child(2),
	.cv-win-stars span:nth-child(2),
	.cb-win-stars span:nth-child(2) {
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

	/* ── Shared pips, helpers, bursts, sparks ──────────────────────────────── */
	.mc-pips,
	.cv-pips,
	.cb-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.15rem auto 0.55rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.mc-pip,
	.cv-pip,
	.cb-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.mc-pip.full,
	.cv-pip.full,
	.cb-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mc-pip.full::before,
	.cv-pip.full::before,
	.cb-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 900;
	}

	.mc-helper,
	.cv-helper,
	.cb-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.4rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		border: 1.5px dashed #cbb98f;
		background: #fffaf0;
		color: #86683d;
		font-size: 0.8rem;
		font-weight: 800;
		text-align: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.mc-helper.good,
	.cv-helper.good,
	.cb-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		border-style: solid;
		color: #2d6b32;
	}

	.mc-burst,
	.cv-burst,
	.cb-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.mc-spark,
	.cv-spark,
	.cb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: ad-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.mc-spark:nth-child(even),
	.cv-spark:nth-child(even),
	.cb-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.mc-spark:nth-child(3n),
	.cv-spark:nth-child(3n),
	.cb-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── Shared wooden number tiles/blocks (A .mc-tile, C .cb-block) ───────── */
	.mc-tile,
	.cb-block {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.05rem;
		height: 3.9rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 3px solid #b9803f;
		background: linear-gradient(180deg, #fff8ea, #ffe8c2);
		color: #5a3520;
		font: inherit;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #a06a36,
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 150ms ease,
			opacity 150ms ease;
	}

	.mc-tile:disabled,
	.cb-block:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.mc-tile:not(:disabled):hover,
	.cb-block:not(:disabled):hover {
		transform: translateY(-0.18rem);
	}

	.mc-tile:focus-visible,
	.cb-block:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.mc-tile.good,
	.cb-block.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.34),
			0 0.26rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.mc-tile.wrong,
	.cb-block.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: ad-shake 420ms ease;
	}

	.cb-block {
		border-radius: 0.75rem;
		background: linear-gradient(180deg, #f8e2b6, #e7bb7b);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.26rem 0 #9b6a36,
			0 0.4rem 0.7rem rgba(70, 45, 20, 0.2);
	}

	/* ── A — Morning crate ─────────────────────────────────────────────────── */
	.mc-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff8ea;
	}

	.mc-wall {
		position: absolute;
		inset: 0 0 30% 0;
		background:
			radial-gradient(circle at 14% 30%, rgba(255, 255, 255, 0.7) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.26) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffefdc 100%);
		pointer-events: none;
		z-index: 0;
	}

	.mc-awning,
	.cv-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 1.5rem, #fff7ea 1.5rem 3rem);
		box-shadow: 0 0.2rem 0.35rem rgba(90, 55, 25, 0.16);
		pointer-events: none;
		z-index: 1;
	}

	.mc-awning::after,
	.cv-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.75rem 0, #f4a3a3 0 0.75rem, transparent 0.78rem) 0 0 / 1.5rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff7ea 0 0.75rem, transparent 0.78rem) 0.75rem 0 /
				1.5rem 0.62rem repeat-x;
	}

	.cv-awning {
		background: repeating-linear-gradient(90deg, #ffd66e 0 1.5rem, #fff7ea 1.5rem 3rem);
	}

	.cv-awning::after {
		background:
			radial-gradient(circle at 0.75rem 0, #ffd66e 0 0.75rem, transparent 0.78rem) 0 0 / 1.5rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff7ea 0 0.75rem, transparent 0.78rem) 0.75rem 0 /
				1.5rem 0.62rem repeat-x;
	}

	.mc-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.85rem;
		display: flex;
		justify-content: space-between;
		padding: 0 2.2rem;
		height: 1.1rem;
		pointer-events: none;
		z-index: 2;
	}

	.mc-bunting i {
		display: block;
		width: 1rem;
		height: 0.85rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f4a3a3;
		transform-origin: top center;
		animation: mc-flag-sway 2.6s ease-in-out infinite;
	}

	.mc-bunting i:nth-child(2) {
		background: #ffd66e;
		animation-delay: 0.3s;
	}

	.mc-bunting i:nth-child(3) {
		background: #7fd0d8;
		animation-delay: 0.6s;
	}

	.mc-bunting i:nth-child(4) {
		background: #9bd88a;
		animation-delay: 0.9s;
	}

	.mc-bunting i:nth-child(5) {
		background: #ffd66e;
		animation-delay: 1.2s;
	}

	.mc-bunting i:nth-child(6) {
		background: #f4a3a3;
		animation-delay: 1.5s;
	}

	.mc-bunting i:nth-child(7) {
		background: #7fd0d8;
		animation-delay: 1.8s;
	}

	.mc-counter,
	.cv-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 29%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.mc-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 0.7rem;
		width: 2.9rem;
		height: 3.6rem;
		pointer-events: none;
		z-index: 2;
	}

	.mc-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 1.8rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.28rem 0.28rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.28);
	}

	.mc-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.05rem;
		display: block;
		width: 0.82rem;
		height: 1.9rem;
		border-radius: 999px 999px 0.32rem 0.32rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.mc-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.mc-leaf.l2 {
		height: 2.15rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.mc-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.mc-frame-wrap {
		position: relative;
		z-index: 3;
		width: min(100%, calc(var(--cols) * 4.3rem + (var(--cols) - 1) * 0.3rem + 1.1rem));
		margin-top: 4.7rem;
	}

	.mc-frame {
		padding: 0.5rem;
		border-radius: 1rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.14rem,
				transparent 0.14rem 2.1rem
			),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.8rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
		transition:
			box-shadow 170ms ease,
			border-color 170ms ease;
	}

	.mc-frame.hot {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.6),
			0 0 0 0.3rem rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #a06a36,
			0 0 1.1rem rgba(245, 166, 35, 0.55);
	}

	.mc-frame.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.6),
			0 0 0 0.26rem rgba(111, 191, 115, 0.4),
			0 0.3rem 0 #4f9f4a;
		animation: mc-frame-ok 460ms ease;
	}

	.mc-cells {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.3rem;
	}

	.mc-cell {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.7rem;
		border-radius: 0.55rem;
		border: 2px dashed #d9b889;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.mc-cell-num {
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.mc-cell.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		animation: mc-next-pulse 1.35s ease-in-out infinite;
	}

	.mc-frame.hot .mc-cell.next {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.42),
			inset 0 0 0.5rem rgba(245, 166, 35, 0.22);
		animation: none;
	}

	.mc-cell.waiting {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.34);
		animation: mc-wait-pulse 0.55s ease-in-out infinite;
	}

	.mc-cell.waiting .mc-cell-num {
		color: #a56612;
	}

	.mc-cell.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.mc-cell.filled .mc-cell-num {
		color: #7a4a12;
	}

	.mc-cell-fruit {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
	}

	.mc-cell-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-cell.filled .mc-cell-fruit {
		animation: mc-drop 320ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.mc-burst {
		left: 50%;
		top: 50%;
	}

	.mc-crates,
	.cv-crates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 1rem;
		width: 100%;
	}

	.mc-plus,
	.cv-plus,
	.cb-plus {
		font-size: 1.8rem;
		font-weight: 800;
		color: #e4574f;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.mc-crate,
	.cv-crate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: min(10.4rem, 41%);
		min-height: 5.1rem;
		padding: 0.38rem 0.34rem 0.45rem;
		box-sizing: border-box;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.14rem,
				transparent 0.14rem 2.2rem
			),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.26);
	}

	.mc-fruit,
	.cv-fruit,
	.cb-fruit {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 0;
		border-radius: 0.55rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 130ms ease,
			opacity 130ms ease,
			background 130ms ease;
	}

	.mc-fruit:hover:not(:disabled),
	.cv-fruit:hover:not(:disabled),
	.cb-fruit:hover:not(:disabled) {
		transform: translateY(-0.18rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.mc-fruit:focus-visible,
	.cv-fruit:focus-visible,
	.cb-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.mc-fruit:disabled,
	.cv-fruit:disabled,
	.cb-fruit:disabled {
		cursor: default;
	}

	.mc-fruit.dim {
		opacity: 0.3;
		transform: scale(0.9);
	}

	.mc-fruit :global(svg),
	.cv-fruit :global(svg),
	.cb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mc-empty,
	.cv-empty,
	.cb-empty {
		font-size: 0.7rem;
		font-weight: 800;
		color: #fff7e6;
		opacity: 0.85;
		text-shadow: 0 0.06rem 0 rgba(90, 55, 20, 0.3);
	}

	.mc-tiles {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding: 0.55rem 0 0.35rem;
	}

	.mc-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 4rem;
		height: 4rem;
		padding: 0.42rem;
		border-radius: 50%;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.6rem 1.1rem rgba(50, 35, 15, 0.3);
		transform: translate(-50%, -50%) rotate(-6deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.mc-ghost :global(svg),
	.mc-fly :global(svg),
	.cv-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	.mc-ghost :global(svg) {
		width: 100%;
		height: 100%;
	}

	.mc-fly,
	.cv-fly {
		position: fixed;
		z-index: 96;
		width: 3rem;
		height: 3rem;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: st-fly 320ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
		will-change: transform;
	}

	.mc-fly :global(svg),
	.cv-fly :global(svg) {
		filter: drop-shadow(0 0.25rem 0.3rem rgba(60, 45, 20, 0.28));
	}

	.cv-fly {
		width: 2.7rem;
		height: 2.7rem;
	}

	/* ── B — Conveyor & register ───────────────────────────────────────────── */
	.cv-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff8ea;
	}

	.cv-wall {
		position: absolute;
		inset: 0 0 30% 0;
		background:
			radial-gradient(circle at 14% 30%, rgba(255, 255, 255, 0.7) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.26) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffefdc 100%);
		pointer-events: none;
		z-index: 0;
	}

	.cv-belt-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		width: min(100%, calc(var(--n) * 3.05rem + (var(--n) - 1) * 0.22rem + 2.2rem));
		margin-top: 4.4rem;
	}

	.cv-roller {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		border: 2.5px solid #7d4f24;
		background: radial-gradient(circle, #fff3d6 0 22%, #c88f4e 24% 58%, #96602c 60%);
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		overflow: hidden;
	}

	.cv-roller i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
		background:
			linear-gradient(90deg, transparent 45%, #7d4f24 45% 55%, transparent 55%),
			linear-gradient(0deg, transparent 45%, #7d4f24 45% 55%, transparent 55%);
		animation: cv-roll 420ms linear;
	}

	.cv-belt {
		position: relative;
		flex: 1;
		min-width: 0;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.22rem;
		padding: 0.38rem 0.36rem;
		border-radius: 0.75rem;
		border: 3px solid #a66f38;
		background: repeating-linear-gradient(90deg, #d9a35c 0 1.1rem, #c98f4e 1.1rem 2.2rem);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.4),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
	}

	.cv-belt.nudge {
		animation: cv-belt-nudge 220ms ease;
	}

	.cv-belt.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.4),
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.26rem 0 #4f9f4a;
		animation: cv-belt-ok 460ms ease;
	}

	.cv-plate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.2rem;
		border-radius: 0.5rem;
		border: 2px dashed #ecd9bd;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.cv-plate-num {
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.cv-plate.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		animation: cv-next-pulse 1.3s ease-in-out infinite;
	}

	.cv-plate.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.cv-plate.filled .cv-plate-num {
		color: #7a4a12;
	}

	.cv-plate-fruit {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
	}

	.cv-plate-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cv-plate.latest .cv-plate-fruit {
		animation: cv-load 300ms cubic-bezier(0.3, 1.45, 0.55, 1) both;
	}

	.cv-burst {
		left: 50%;
		top: 50%;
	}

	.cv-crates {
		margin-top: 1.05rem;
	}

	.cv-register {
		position: relative;
		z-index: 2;
		margin-top: auto;
		margin-bottom: 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.cv-register.wrong {
		animation: ad-shake 420ms ease;
	}

	.cv-reg-body {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		width: 17rem;
		padding: 0.55rem 0.7rem 0.7rem;
		border-radius: 0.95rem 0.95rem 0.55rem 0.55rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #9fe3e8, #57b7c2);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0.3rem 0 rgba(45, 105, 115, 0.32),
			0 0.5rem 0.8rem rgba(40, 60, 60, 0.24);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.cv-register.good .cv-reg-body {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0 0 0.26rem rgba(111, 191, 115, 0.35),
			0 0.3rem 0 #3f8f4a;
	}

	.cv-register.wrong .cv-reg-body {
		border-color: #e4574f;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0 #c0453e;
	}

	.cv-display {
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 2.05rem;
		border-radius: 0.45rem;
		border: 2.5px solid #3f8f9a;
		background: #e9fbff;
		box-shadow: inset 0 0.14rem 0.24rem rgba(30, 70, 80, 0.25);
		color: #2d5a62;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.cv-display.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.cv-display.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.cv-keys {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
	}

	.cv-key {
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.25rem;
		padding: 0;
		border-radius: 0.7rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #fffdf7, #fff1d6);
		color: #4a342e;
		font: inherit;
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.24rem 0 #2f727c,
			0 0.4rem 0.55rem rgba(30, 60, 65, 0.24);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.cv-key:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.cv-key:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.cv-key:not(:disabled):active {
		transform: translateY(0.12rem);
	}

	.cv-key:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.cv-key.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.cv-key.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: ad-shake 420ms ease;
	}

	.cv-drawer {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 14rem;
		height: 1.3rem;
		margin-top: -0.24rem;
		border-radius: 0 0 0.55rem 0.55rem;
		border: 3px solid #3f8f9a;
		border-top: 0;
		background: linear-gradient(180deg, #7fd0d8, #4fb0bb);
		box-shadow: 0 0.22rem 0 rgba(45, 105, 115, 0.28);
		box-sizing: border-box;
		transition:
			transform 200ms cubic-bezier(0.3, 1.4, 0.55, 1),
			background 180ms ease,
			border-color 180ms ease;
	}

	.cv-drawer i {
		display: block;
		width: 1.8rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #2f727c;
	}

	.cv-drawer.open {
		transform: translateY(0.42rem);
		background: linear-gradient(180deg, #cdeec6, #9cd694);
		border-color: #4f9f4a;
	}

	.cv-drawer.open i {
		background: #2d6b32;
	}

	/* ── C — Chalkboard stall ──────────────────────────────────────────────── */
	.cb-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #cfe6e0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f2fbfb;
	}

	.cb-wall {
		position: absolute;
		inset: 0 0 30% 0;
		background:
			radial-gradient(circle at 14% 30%, rgba(255, 255, 255, 0.75) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(160, 215, 210, 0.24) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #f4fdfc 0%, #e3f4f1 100%);
		pointer-events: none;
		z-index: 0;
	}

	.cb-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #7fd0d8 0 1.5rem, #fff7ea 1.5rem 3rem);
		box-shadow: 0 0.2rem 0.35rem rgba(40, 80, 80, 0.16);
		pointer-events: none;
		z-index: 1;
	}

	.cb-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.75rem 0, #7fd0d8 0 0.75rem, transparent 0.78rem) 0 0 / 1.5rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff7ea 0 0.75rem, transparent 0.78rem) 0.75rem 0 /
				1.5rem 0.62rem repeat-x;
	}

	.cb-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.cb-board-wrap {
		position: relative;
		z-index: 2;
		width: min(100%, calc(var(--n) * 3.4rem + (var(--n) - 1) * 0.3rem + 1.7rem));
		margin-top: 4.5rem;
	}

	.cb-board {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.3rem;
		padding: 0.55rem;
		border-radius: 1rem;
		border: 3px solid #b9803f;
		background:
			radial-gradient(circle at 20% 25%, rgba(255, 255, 255, 0.07), transparent 42%),
			radial-gradient(circle at 80% 72%, rgba(255, 255, 255, 0.05), transparent 46%), #33544a;
		box-shadow:
			inset 0 0 1rem rgba(0, 0, 0, 0.28),
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.85rem rgba(50, 40, 25, 0.26);
		box-sizing: border-box;
		transition:
			box-shadow 170ms ease,
			border-color 170ms ease;
	}

	.cb-board.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 1rem rgba(0, 0, 0, 0.24),
			0 0 0 0.26rem rgba(111, 191, 115, 0.38),
			0 0.3rem 0 #4f9f4a;
		animation: cb-board-ok 460ms ease;
	}

	.cb-cell {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.8rem;
		border-radius: 0.55rem;
		border: 2.5px dashed rgba(255, 250, 232, 0.5);
		background: rgba(255, 255, 255, 0.04);
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.cb-cell-num {
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		color: rgba(255, 249, 224, 0.82);
	}

	.cb-cell.next {
		border-color: #ffe28a;
		background: rgba(255, 226, 138, 0.12);
		box-shadow: 0 0 0 0.16rem rgba(255, 226, 138, 0.24);
		animation: cb-next-pulse 1.35s ease-in-out infinite;
	}

	.cb-cell.filled {
		border-style: solid;
		border-color: rgba(255, 252, 238, 0.9);
		background: rgba(255, 255, 255, 0.1);
		box-shadow: inset 0 0 0.5rem rgba(255, 255, 255, 0.16);
	}

	.cb-cell.filled .cb-cell-num {
		color: rgba(255, 249, 224, 0.95);
	}

	.cb-cell-fruit {
		display: grid;
		place-items: center;
		width: 2.05rem;
		height: 2.05rem;
	}

	.cb-cell-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cb-cell.filled .cb-cell-fruit {
		animation: cb-pop 320ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.cb-check {
		position: absolute;
		top: 0.08rem;
		right: 0.18rem;
		font-size: 0.8rem;
		font-weight: 900;
		line-height: 1;
		color: #ffe28a;
		text-shadow: 0 0 0.22rem rgba(255, 226, 138, 0.65);
		animation: cb-check-pop 280ms 110ms ease both;
	}

	.cb-puff {
		position: absolute;
		bottom: 0.16rem;
		display: block;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: rgba(255, 249, 231, 0.92);
		opacity: 0;
		pointer-events: none;
	}

	.cb-puff.p1 {
		left: 0.32rem;
		animation: cb-puff 360ms ease-out both;
	}

	.cb-puff.p2 {
		right: 0.32rem;
		animation: cb-puff 400ms 40ms ease-out both;
	}

	.cb-burst {
		left: 50%;
		top: 50%;
	}

	.cb-baskets {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 1.45rem;
		width: 100%;
	}

	.cb-basket {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.08rem;
		width: min(10.3rem, 41%);
		min-height: 5.1rem;
		padding: 0.42rem 0.34rem 0.5rem;
		box-sizing: border-box;
		border-radius: 0.6rem 0.6rem 1.3rem 1.3rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.26) 0 0.2rem,
				transparent 0.2rem 0.68rem
			),
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.22) 0 0.2rem, transparent 0.2rem 0.6rem),
			linear-gradient(180deg, #f3d3a1, #dfa968);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 242, 215, 0.55),
			0 0.26rem 0 rgba(120, 75, 30, 0.24);
	}

	.cb-basket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 5.4rem;
		height: 1.85rem;
		transform: translateX(-50%);
		border: 0.34rem solid #c08a4a;
		border-bottom: 0;
		border-radius: 50% 50% 0 0 / 80% 80% 0 0;
		box-shadow: inset 0 0.1rem 0 #f3d3a1;
		box-sizing: border-box;
		z-index: 0;
		pointer-events: none;
	}

	.cb-fruit {
		position: relative;
		width: 2.2rem;
		height: 2.2rem;
		z-index: 1;
	}

	.cb-empty {
		position: relative;
		z-index: 1;
		padding: 0.1rem 0;
	}

	.cb-blocks {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding: 0.55rem 0 0.35rem;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes ad-spark {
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

	@keyframes ad-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes ad-shake {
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

	@keyframes mc-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes mc-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.42);
		}
	}

	@keyframes mc-wait-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.34);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.5);
		}
	}

	@keyframes mc-drop {
		0% {
			transform: translateY(-0.5rem) scale(0.45);
			opacity: 0.4;
		}
		65% {
			transform: translateY(0.04rem) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes mc-frame-ok {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.22rem) rotate(-0.7deg);
		}
		65% {
			transform: translateY(-0.1rem) rotate(0.5deg);
		}
	}

	@keyframes st-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.92) rotate(-3deg);
		}
		48% {
			transform: translate(calc(-50% + var(--mx)), calc(-50% + var(--my))) scale(1.16) rotate(5deg);
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.72) rotate(0deg);
		}
	}

	@keyframes cv-roll {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes cv-belt-nudge {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-0.12rem);
		}
	}

	@keyframes cv-belt-ok {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.2rem) rotate(-0.5deg);
		}
		65% {
			transform: translateY(-0.08rem) rotate(0.4deg);
		}
	}

	@keyframes cv-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.44);
		}
	}

	@keyframes cv-load {
		0% {
			transform: translateY(-0.5rem) scale(0.45);
			opacity: 0.4;
		}
		65% {
			transform: translateY(0.04rem) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes cb-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(255, 226, 138, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(255, 226, 138, 0.44);
		}
	}

	@keyframes cb-pop {
		0% {
			transform: scale(0.35) rotate(-12deg);
			opacity: 0;
		}
		62% {
			transform: scale(1.14) rotate(4deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes cb-check-pop {
		0% {
			transform: scale(0.3) rotate(-18deg);
			opacity: 0;
		}
		70% {
			transform: scale(1.2) rotate(4deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes cb-puff {
		0% {
			opacity: 0.9;
			transform: translate(0, 0) scale(0.4);
		}
		100% {
			opacity: 0;
			transform: translate(-0.42rem, -0.45rem) scale(1.1);
		}
	}

	@keyframes cb-board-ok {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.18rem) rotate(-0.5deg);
		}
		65% {
			transform: translateY(-0.08rem) rotate(0.4deg);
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
		min-width: 13.4rem;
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
			min-width: 11.4rem;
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
		.mc-helper,
		.cv-helper,
		.cb-helper {
			font-size: 0.74rem;
			padding: 0.2rem 0.55rem;
		}
		.mc-tile,
		.cb-block {
			width: 3.55rem;
			height: 3.4rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}

		/* A mobile */
		.mc-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.mc-awning,
		.cv-awning,
		.cb-awning {
			height: 1.9rem;
		}
		.mc-awning::after,
		.cv-awning::after,
		.cb-awning::after {
			height: 0.5rem;
		}
		.mc-bunting {
			top: 2.32rem;
			padding: 0 1.1rem;
		}
		.mc-bunting i {
			width: 0.78rem;
			height: 0.65rem;
		}
		.mc-plant {
			left: 0.4rem;
			bottom: 0.35rem;
			transform: scale(0.74);
			transform-origin: bottom left;
		}
		.mc-frame-wrap {
			margin-top: 3.55rem;
			width: min(100%, calc(var(--cols) * 3.05rem + (var(--cols) - 1) * 0.2rem + 0.9rem));
		}
		.mc-frame {
			padding: 0.36rem;
			border-width: 2.5px;
			border-radius: 0.8rem;
		}
		.mc-cells {
			gap: 0.2rem;
		}
		.mc-cell {
			height: 3rem;
			border-radius: 0.42rem;
		}
		.mc-cell-num {
			font-size: 0.56rem;
		}
		.mc-cell-fruit {
			width: 1.7rem;
			height: 1.7rem;
		}
		.mc-crates,
		.cv-crates {
			gap: 0.45rem;
			margin-top: 0.8rem;
		}
		.mc-crate,
		.cv-crate {
			width: min(8.6rem, 43%);
			min-height: 4.8rem;
			padding: 0.3rem 0.22rem 0.4rem;
			border-width: 2.5px;
		}
		.mc-fruit,
		.cv-fruit,
		.cb-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.mc-plus,
		.cv-plus,
		.cb-plus {
			font-size: 1.45rem;
		}
		.mc-tiles,
		.cb-blocks {
			gap: 0.55rem;
			padding: 0.35rem 0 0.25rem;
		}
		.mc-ghost {
			width: 3.4rem;
			height: 3.4rem;
			padding: 0.34rem;
		}

		/* B mobile */
		.cv-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.cv-belt-row {
			gap: 0.18rem;
			width: min(100%, calc(var(--n) * 2.3rem + (var(--n) - 1) * 0.14rem + 1.9rem));
			margin-top: 3.4rem;
		}
		.cv-roller {
			width: 1.45rem;
			height: 1.45rem;
			border-width: 2px;
		}
		.cv-belt {
			gap: 0.14rem;
			padding: 0.28rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.6rem;
		}
		.cv-plate {
			height: 2.85rem;
			border-radius: 0.4rem;
		}
		.cv-plate-num {
			font-size: 0.54rem;
		}
		.cv-plate-fruit {
			width: 1.45rem;
			height: 1.45rem;
		}
		.cv-crates {
			margin-top: 0.8rem;
		}
		.cv-register {
			margin-bottom: 0.75rem;
		}
		.cv-reg-body {
			width: 14.6rem;
			padding: 0.45rem 0.55rem 0.6rem;
			gap: 0.32rem;
			border-width: 2.5px;
		}
		.cv-display {
			width: 4.6rem;
			height: 1.8rem;
			font-size: 1.1rem;
			border-width: 2px;
		}
		.cv-keys {
			gap: 0.4rem;
		}
		.cv-key {
			width: 3.35rem;
			height: 2.85rem;
			font-size: 1.5rem;
			border-width: 2.5px;
			border-radius: 0.6rem;
		}
		.cv-drawer {
			width: 12.2rem;
			height: 1.1rem;
			border-width: 2.5px;
		}

		/* C mobile */
		.cb-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.cb-board-wrap {
			margin-top: 3.4rem;
			width: min(100%, calc(var(--n) * 2.35rem + (var(--n) - 1) * 0.16rem + 1rem));
		}
		.cb-board {
			gap: 0.16rem;
			padding: 0.32rem;
			border-width: 2.5px;
			border-radius: 0.75rem;
		}
		.cb-cell {
			height: 3rem;
			border-radius: 0.42rem;
			border-width: 2px;
		}
		.cb-cell-num {
			font-size: 0.56rem;
		}
		.cb-cell-fruit {
			width: 1.5rem;
			height: 1.5rem;
		}
		.cb-check {
			top: 0.04rem;
			right: 0.1rem;
			font-size: 0.6rem;
		}
		.cb-baskets {
			gap: 0.45rem;
			margin-top: 1.25rem;
		}
		.cb-basket {
			width: min(8.5rem, 43%);
			min-height: 4.7rem;
			padding: 0.32rem 0.22rem 0.4rem;
			border-width: 2.5px;
		}
		.cb-basket::before {
			top: -0.78rem;
			width: 4.2rem;
			height: 1.5rem;
			border-width: 0.28rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mc-pip,
		.cv-pip,
		.cb-pip,
		.mc-helper,
		.cv-helper,
		.cb-helper,
		.mc-tile,
		.cb-block,
		.cv-key,
		.mc-cell,
		.cv-plate,
		.cb-cell,
		.mc-frame,
		.cv-belt,
		.cv-reg-body,
		.cv-display,
		.cv-drawer,
		.cb-board,
		.mc-crate,
		.cv-crate,
		.mc-fruit,
		.cv-fruit,
		.cb-fruit {
			transition: none;
		}
		.mc-spark,
		.cv-spark,
		.cb-spark,
		.mc-bunting i,
		.mc-cell.next,
		.mc-cell.waiting,
		.mc-cell.filled .mc-cell-fruit,
		.mc-frame.good,
		.mc-tile.good,
		.cv-roller i,
		.cv-belt.nudge,
		.cv-belt.good,
		.cv-plate.next,
		.cv-plate.latest .cv-plate-fruit,
		.cv-register.wrong,
		.cv-key.good,
		.cb-cell.next,
		.cb-cell.filled .cb-cell-fruit,
		.cb-check,
		.cb-puff,
		.cb-puff.p1,
		.cb-puff.p2,
		.cb-board.good,
		.cb-block.good {
			animation: none;
		}
		.mc-tile.wrong,
		.cv-key.wrong,
		.cb-block.wrong {
			animation: none;
		}
		.mc-burst,
		.cv-burst,
		.cb-burst,
		.mc-fly,
		.cv-fly {
			display: none;
		}
		.mc-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
