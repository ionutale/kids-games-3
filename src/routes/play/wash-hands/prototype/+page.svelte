<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Wash your hands redesign, round 2 (Sudsy sink
	 * interaction + sticker/UI iterations).
	 * Three iterations of the chosen Sudsy sink mechanic over the same four demo
	 * boards mirroring the 3 → 4 → 5 → 6 step ladder (Level 1, 3, 6, 10), now with
	 * the 6 realistic 3D film `wash.step.*` stickers:
	 *   A Sunny morning sink — drag or tap a sticker onto the sink; it acts the step out.
	 *   B Bubble spa         — tap a sticker and it flies into a bubbling spa sink; bead shelf fills.
	 *   C Wash-day line      — pick a sticker, tap the sink (or drag); stickers peg on a clothesline.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { StepId } from '#lib/wash-hands.js';
	import {
		ALL_STEPS,
		DEMO_BOARDS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		isPrototypeKey,
		mechanicConfig,
		stepArtKey,
		stepSticker,
		type PrototypeMechanicKey
	} from '#lib/wash-hands-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';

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
	const backHref = $derived(localizeHref('/play/wash-hands', { locale }));

	function stepLabel(step: StepId): string {
		if (step === 'wet') return m.step_wet();
		if (step === 'soap') return m.step_soap();
		if (step === 'rub') return m.step_rub();
		if (step === 'fingers') return m.step_fingers();
		if (step === 'rinse') return m.step_rinse();
		return m.step_dry();
	}
	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}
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
	const snTimers = makeTimers();
	const spTimers = makeTimers();
	const wlTimers = makeTimers();

	interface FlyState {
		step: StepId;
		x: number;
		y: number;
		dx: number;
		dy: number;
	}
	function measureFly(sourceSelector: string, targetSelector: string) {
		const src = document.querySelector(sourceSelector)?.getBoundingClientRect();
		const dst = document.querySelector(targetSelector)?.getBoundingClientRect();
		if (!src || !dst) return null;
		const x = src.left + src.width / 2;
		const y = src.top + src.height / 2;
		return {
			x,
			y,
			dx: dst.left + dst.width / 2 - x,
			dy: dst.top + dst.height / 2 - y
		};
	}

	// ── A — Sunny morning sink (tap or drag a sticker onto the sink) ─────────
	let snBoard = $state(0);
	let snPlaced = $state(0);
	let snDone = $state(false);
	let snFeedback = $state<'correct' | 'wrong' | null>(null);
	let snRight = $state<StepId | null>(null);
	let snWrong = $state<StepId | null>(null);
	let snMisses = $state(0);
	let snDragActive = $state(false);
	let snDragStep = $state<StepId | null>(null);
	let snHoverSink = $state(false);
	let snGhost = $state<{ x: number; y: number } | null>(null);
	let snPointerId = -1;
	let snStartX = 0;
	let snStartY = 0;
	let snMoved = false;
	let snSuppressClick = false;

	const snCurrent = $derived(DEMO_BOARDS[snBoard] ?? DEMO_BOARDS[0]);
	const snSteps = $derived(snCurrent.steps);
	const snDeck = $derived(snCurrent.deck);
	const snShown = $derived([
		...snSteps.slice(0, snPlaced),
		...(snFeedback === 'correct' && snRight !== null ? [snRight] : [])
	]);
	const snRemaining = $derived(snDeck.filter((step) => !snShown.includes(step)));
	const snExpected = $derived(snSteps[snPlaced] ?? null);

	function snResetDrag(): void {
		snPointerId = -1;
		snMoved = false;
		snDragActive = false;
		snDragStep = null;
		snHoverSink = false;
		snGhost = null;
	}
	function snStart(): void {
		snTimers.clear();
		snBoard = 0;
		snPlaced = 0;
		snDone = false;
		snFeedback = null;
		snRight = null;
		snWrong = null;
		snMisses = 0;
		snResetDrag();
		snSuppressClick = false;
	}
	function snAnswer(step: StepId): void {
		if (snDone || snFeedback !== null) return;
		if (step === snExpected) {
			snWrong = null;
			snRight = step;
			snFeedback = 'correct';
			const snapshotBoard = snBoard;
			const snapshotSteps = snSteps;
			snTimers.later(ADVANCE_MS, () => {
				if (snBoard !== snapshotBoard || snDone) return;
				const nextPlaced = snPlaced + 1;
				snFeedback = null;
				snRight = null;
				snPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						snDone = true;
					} else {
						snBoard = snapshotBoard + 1;
						snPlaced = 0;
					}
				}
			});
		} else {
			snRight = null;
			snWrong = step;
			snFeedback = 'wrong';
			snMisses += 1;
			snTimers.later(WRONG_MS, () => {
				snFeedback = null;
				snWrong = null;
			});
		}
	}
	function snCardDown(step: StepId, event: PointerEvent): void {
		if (iteration !== 'A' || snDone || snFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		snPointerId = event.pointerId;
		snStartX = event.clientX;
		snStartY = event.clientY;
		snMoved = false;
		snDragActive = false;
		snDragStep = step;
		snHoverSink = false;
		snGhost = null;
		snSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function snPointerMove(event: PointerEvent): void {
		if (iteration !== 'A' || snPointerId === -1 || event.pointerId !== snPointerId) return;
		if (!snMoved) {
			if (Math.hypot(event.clientX - snStartX, event.clientY - snStartY) < 8) return;
			snMoved = true;
			snDragActive = true;
		}
		snGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		snHoverSink = !!under?.closest?.('.sn-sink');
	}
	function snPointerUp(event: PointerEvent): void {
		if (iteration !== 'A' || snPointerId === -1 || event.pointerId !== snPointerId) return;
		const moved = snMoved;
		const over = snHoverSink;
		const step = snDragStep;
		snResetDrag();
		if (moved) {
			snSuppressClick = true;
			if (over && step) snAnswer(step);
		}
	}
	function snPointerCancel(event: PointerEvent): void {
		if (iteration !== 'A' || snPointerId === -1 || event.pointerId !== snPointerId) return;
		snResetDrag();
	}
	function snCardClick(step: StepId): void {
		if (snSuppressClick) {
			snSuppressClick = false;
			return;
		}
		snAnswer(step);
	}

	// ── B — Bubble spa (tap a sticker, it flies into the spa sink) ───────────
	let spBoard = $state(0);
	let spPlaced = $state(0);
	let spDone = $state(false);
	let spFeedback = $state<'correct' | 'wrong' | null>(null);
	let spRight = $state<StepId | null>(null);
	let spWrong = $state<StepId | null>(null);
	let spMisses = $state(0);
	let spFly = $state<FlyState | null>(null);

	const spCurrent = $derived(DEMO_BOARDS[spBoard] ?? DEMO_BOARDS[0]);
	const spSteps = $derived(spCurrent.steps);
	const spDeck = $derived(spCurrent.deck);
	const spShown = $derived([
		...spSteps.slice(0, spPlaced),
		...(spFeedback === 'correct' && spRight !== null ? [spRight] : [])
	]);
	const spRemaining = $derived(spDeck.filter((step) => !spShown.includes(step)));
	const spExpected = $derived(spSteps[spPlaced] ?? null);

	function spStart(): void {
		spTimers.clear();
		spBoard = 0;
		spPlaced = 0;
		spDone = false;
		spFeedback = null;
		spRight = null;
		spWrong = null;
		spMisses = 0;
		spFly = null;
	}
	function spAnswer(step: StepId): void {
		if (spDone || spFeedback !== null) return;
		if (step === spExpected) {
			spWrong = null;
			spRight = step;
			spFeedback = 'correct';
			if (!prefersReduced()) {
				const fly = measureFly(`.sp-sticker[data-step="${step}"]`, '.sp-sink');
				if (fly) {
					spFly = { step, ...fly };
					spTimers.later(430, () => {
						spFly = null;
					});
				}
			}
			const snapshotBoard = spBoard;
			const snapshotSteps = spSteps;
			spTimers.later(ADVANCE_MS, () => {
				if (spBoard !== snapshotBoard || spDone) return;
				const nextPlaced = spPlaced + 1;
				spFeedback = null;
				spRight = null;
				spFly = null;
				spPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						spDone = true;
					} else {
						spBoard = snapshotBoard + 1;
						spPlaced = 0;
					}
				}
			});
		} else {
			spRight = null;
			spWrong = step;
			spFeedback = 'wrong';
			spMisses += 1;
			spTimers.later(WRONG_MS, () => {
				spFeedback = null;
				spWrong = null;
			});
		}
	}

	// ── C — Wash-day line (pick a sticker, tap the sink; or drag) ────────────
	let wlBoard = $state(0);
	let wlPlaced = $state(0);
	let wlDone = $state(false);
	let wlFeedback = $state<'correct' | 'wrong' | null>(null);
	let wlRight = $state<StepId | null>(null);
	let wlWrong = $state<StepId | null>(null);
	let wlMisses = $state(0);
	let wlPicked = $state<StepId | null>(null);
	let wlDragActive = $state(false);
	let wlDragStep = $state<StepId | null>(null);
	let wlHoverSink = $state(false);
	let wlGhost = $state<{ x: number; y: number } | null>(null);
	let wlFly = $state<FlyState | null>(null);
	let wlPointerId = -1;
	let wlStartX = 0;
	let wlStartY = 0;
	let wlMoved = false;
	let wlSuppressClick = false;

	const wlCurrent = $derived(DEMO_BOARDS[wlBoard] ?? DEMO_BOARDS[0]);
	const wlSteps = $derived(wlCurrent.steps);
	const wlDeck = $derived(wlCurrent.deck);
	const wlShown = $derived([
		...wlSteps.slice(0, wlPlaced),
		...(wlFeedback === 'correct' && wlRight !== null ? [wlRight] : [])
	]);
	const wlRemaining = $derived(wlDeck.filter((step) => !wlShown.includes(step)));
	const wlExpected = $derived(wlSteps[wlPlaced] ?? null);

	function wlResetDrag(): void {
		wlPointerId = -1;
		wlMoved = false;
		wlDragActive = false;
		wlDragStep = null;
		wlHoverSink = false;
		wlGhost = null;
	}
	function wlStart(): void {
		wlTimers.clear();
		wlBoard = 0;
		wlPlaced = 0;
		wlDone = false;
		wlFeedback = null;
		wlRight = null;
		wlWrong = null;
		wlMisses = 0;
		wlPicked = null;
		wlFly = null;
		wlResetDrag();
		wlSuppressClick = false;
	}
	function wlPick(step: StepId): void {
		if (iteration !== 'C' || wlDone || wlFeedback !== null) return;
		wlPicked = wlPicked === step ? null : step;
	}
	function wlTapSink(): void {
		if (iteration !== 'C' || wlDone || wlFeedback !== null || !wlPicked) return;
		wlAnswer(wlPicked);
	}
	function wlAnswer(step: StepId): void {
		if (wlDone || wlFeedback !== null) return;
		wlPicked = null;
		if (step === wlExpected) {
			wlWrong = null;
			wlRight = step;
			wlFeedback = 'correct';
			if (!prefersReduced()) {
				const fly = measureFly(`.wl-card[data-step="${step}"]`, '.wl-sink');
				if (fly) {
					wlFly = { step, ...fly };
					wlTimers.later(490, () => {
						wlFly = null;
					});
				}
			}
			const snapshotBoard = wlBoard;
			const snapshotSteps = wlSteps;
			wlTimers.later(ADVANCE_MS, () => {
				if (wlBoard !== snapshotBoard || wlDone) return;
				const nextPlaced = wlPlaced + 1;
				wlFeedback = null;
				wlRight = null;
				wlFly = null;
				wlPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						wlDone = true;
					} else {
						wlBoard = snapshotBoard + 1;
						wlPlaced = 0;
					}
				}
			});
		} else {
			wlRight = null;
			wlWrong = step;
			wlFeedback = 'wrong';
			wlMisses += 1;
			wlTimers.later(WRONG_MS, () => {
				wlFeedback = null;
				wlWrong = null;
			});
		}
	}
	function wlCardDown(step: StepId, event: PointerEvent): void {
		if (iteration !== 'C' || wlDone || wlFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		wlPointerId = event.pointerId;
		wlStartX = event.clientX;
		wlStartY = event.clientY;
		wlMoved = false;
		wlDragActive = false;
		wlDragStep = step;
		wlHoverSink = false;
		wlGhost = null;
		wlSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function wlPointerMove(event: PointerEvent): void {
		if (iteration !== 'C' || wlPointerId === -1 || event.pointerId !== wlPointerId) return;
		if (!wlMoved) {
			if (Math.hypot(event.clientX - wlStartX, event.clientY - wlStartY) < 8) return;
			wlMoved = true;
			wlDragActive = true;
		}
		wlGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		wlHoverSink = !!under?.closest?.('.wl-sink');
	}
	function wlPointerUp(event: PointerEvent): void {
		if (iteration !== 'C' || wlPointerId === -1 || event.pointerId !== wlPointerId) return;
		const moved = wlMoved;
		const over = wlHoverSink;
		const step = wlDragStep;
		wlResetDrag();
		if (moved) {
			wlSuppressClick = true;
			if (over && step) wlAnswer(step);
		}
	}
	function wlPointerCancel(event: PointerEvent): void {
		if (iteration !== 'C' || wlPointerId === -1 || event.pointerId !== wlPointerId) return;
		wlResetDrag();
	}
	function wlCardClick(step: StepId): void {
		if (wlSuppressClick) {
			wlSuppressClick = false;
			return;
		}
		wlPick(step);
	}

	function onPointerMove(event: PointerEvent): void {
		if (iteration === 'A') snPointerMove(event);
		else if (iteration === 'C') wlPointerMove(event);
	}
	function onPointerUp(event: PointerEvent): void {
		if (iteration === 'A') snPointerUp(event);
		else if (iteration === 'C') wlPointerUp(event);
	}
	function onPointerCancel(event: PointerEvent): void {
		if (iteration === 'A') snPointerCancel(event);
		else if (iteration === 'C') wlPointerCancel(event);
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') snStart();
			else if (key === 'B') spStart();
			else wlStart();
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
		if (iteration === 'A') snStart();
		else if (iteration === 'B') spStart();
		else wlStart();
	}
	onDestroy(() => {
		snTimers.clear();
		spTimers.clear();
		wlTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			let choice = snRight ? stepLabel(snRight) : snWrong ? stepLabel(snWrong) : '—';
			let result: string = snDone ? 'done' : (snFeedback ?? 'idle');
			if (!snDone && snDragActive) {
				result = 'dragging';
				choice = snHoverSink ? 'drag → sink' : '—';
			}
			return {
				board: snDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${snBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				step: `${snPlaced} / ${snSteps.length}`,
				next: snDone || !snExpected ? '—' : stepLabel(snExpected),
				choice,
				result,
				misses: snMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: spDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${spBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				step: `${spPlaced} / ${spSteps.length}`,
				next: spDone || !spExpected ? '—' : stepLabel(spExpected),
				choice: spRight ? stepLabel(spRight) : spWrong ? stepLabel(spWrong) : '—',
				result: spDone ? 'done' : (spFeedback ?? 'idle'),
				misses: spMisses
			};
		}
		let choice = wlRight ? stepLabel(wlRight) : wlWrong ? stepLabel(wlWrong) : '—';
		let result: string = wlDone ? 'done' : (wlFeedback ?? 'idle');
		if (!wlDone && wlDragActive) {
			result = 'dragging';
			choice = wlHoverSink ? 'drag → sink' : '—';
		}
		return {
			board: wlDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${wlBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			step: `${wlPlaced} / ${wlSteps.length}`,
			next: wlDone || !wlExpected ? '—' : stepLabel(wlExpected),
			choice,
			result,
			misses: wlMisses,
			picked: wlPicked ? stepLabel(wlPicked) : '—'
		};
	});
</script>

<svelte:head>
	<title>Lumi — Wash your hands redesign round 2 (Sudsy sink iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.wash_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (Sudsy sink iterations) · not shipped</span>
		<h1>Wash your hands — Sudsy sink iterations</h1>
		<p>
			Learning goal: <strong>Tap the steps in the right order.</strong> The chosen mechanic is
			<strong>A — Sudsy sink</strong>: tap or drag the next step onto the sink and the sink acts it
			out. This round iterates the interaction + sticker/UI over the same four demo boards that
			mirror the level ladder — Board 1 Level 1 / 3 steps / wet → soap → dry, Board 2 Level 3 / 4
			steps / wet → soap → rub → dry, Board 3 Level 6 / 5 steps / wet → soap → fingers → rinse →
			dry, Board 4 Level 10 / 6 steps / wet → soap → rub → fingers → rinse → dry — with the
			localized prompt (<code>wash_hint_first</code>, then <code>wash_prompt</code> “What comes
			next?”) and the six step labels (<code>step_wet|soap|rub|fingers|rinse|dry</code>), now using
			the 6 new <strong>realistic 3D film die-cut <code>wash.step.*</code> stickers</strong>
			(seeds 21101–21106; wet, soap, rub, fingers, rinse, dry; pending approval).
			<strong>A Sunny morning sink</strong>
			is a sunlit bathroom (window with sky and sun, shelf with bottles and towel, potted plant, braided
			mat, rubber duck) with realistic sticker cards in a wooden tray: drag or tap a sticker onto the
			porcelain sink and it acts the step out, while applied stickers collect on a wooden strip and honey
			pips fill. <strong>B Bubble spa</strong> is a dreamy lavender-aqua spa (arched glowing mirror,
			candle, plant, rolled towels, pedestal sink with brass faucet, foam and steam) where the
			realistic stickers lie on a striped fluffy towel — tap-only: a sticker flies in a 420 ms arc
			into the sink, and filled beads pop realistic mini stickers on a shimmering bubble shelf.
			<strong>C Wash-day line</strong>
			is a cozy laundry-bathroom (arched window, hanging plant, tiled floor, striped rag rug, farmhouse
			sink, twine clothesline with pegs): tap a sticker to pick it up, then tap the sink to apply it (or
			drag the sticker straight onto the sink); applied stickers peg onto the clothesline spots in order.
			Wrong choices always show coral + <code>Try again!</code> with a 900 ms lock (no fail state,
			misses counted); right choices give 6 sparkles, <code>Yes!</code>, fill a pip/bead/spot and
			advance after a short hold; done screens have Confetti + realistic win stickers + Play again.
			The legacy
			<code>StepArt</code>
			SVG step icons stay as the fallback in the real game. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Wash your hands Sudsy sink iterations">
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
				{#if snDone}
					<div class="proto-done">
						<Confetti />
						<div class="sn-win-art" aria-hidden="true">
							<img src={stepSticker('wet')} alt="" draggable="false" />
							<img src={stepSticker('dry')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="sn-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={snStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {snBoard + 1} of {TOTAL_DEMO_BOARDS} · {snCurrent.label}</p>
					<h2 class="proto-title">{snPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="sn-pips" aria-hidden="true">
						{#each snSteps as _, index (index)}
							<span class="sn-pip" class:full={index < snPlaced}></span>
						{/each}
					</div>
					<div class="sn-stage" data-feedback={snFeedback ?? ''}>
						<span class="sn-wall" aria-hidden="true"></span>
						<span class="sn-beam" aria-hidden="true"></span>
						<span class="sn-floor" aria-hidden="true"></span>
						<span class="sn-window" aria-hidden="true">
							<i class="sn-sky"></i>
							<i class="sn-sun"></i>
							<i class="sn-cloud c1"></i>
							<i class="sn-cloud c2"></i>
							<i class="sn-frame"></i>
						</span>
						<span class="sn-shelf" aria-hidden="true">
							<i class="sn-bottle b1"></i>
							<i class="sn-bottle b2"></i>
							<i class="sn-bottle b3"></i>
							<i class="sn-towel"></i>
						</span>
						<span class="sn-plant" aria-hidden="true">
							<i class="sn-pot"></i>
							<i class="sn-leaf l1"></i>
							<i class="sn-leaf l2"></i>
							<i class="sn-leaf l3"></i>
						</span>
						<span class="sn-duck" aria-hidden="true">
							<i class="sn-duck-body"></i>
							<i class="sn-duck-head"></i>
							<i class="sn-duck-beak"></i>
							<i class="sn-duck-eye"></i>
						</span>
						<span class="sn-mat" aria-hidden="true"></span>
						<div class="sn-basin">
							<div class="sn-faucet" aria-hidden="true">
								<i class="sn-spout"></i>
								<i class="sn-handle l"></i>
								<i class="sn-handle r"></i>
							</div>
							<div
								class="sn-sink"
								class:hot={snDragActive && snHoverSink}
								class:bad={snFeedback === 'wrong'}
								data-drop="sink"
							>
								<span class="sn-hands" aria-hidden="true">
									<i class="sn-hand l"></i><i class="sn-hand r"></i>
								</span>
								<span class="sn-bubbles" aria-hidden="true">
									<i class="sn-bub b1"></i><i class="sn-bub b2"></i><i class="sn-bub b3"></i>
								</span>
								<span class="sn-rim" aria-hidden="true"></span>
							</div>
							{#if snFeedback === 'correct' && snRight}
								<span class="sn-effect eff-{snRight}" data-effect={snRight} aria-hidden="true">
									{#if snRight === 'wet'}
										<i class="fx-bit fx-stream"></i>
										<i class="fx-bit fx-drop d1"></i>
										<i class="fx-bit fx-drop d2"></i>
										<i class="fx-bit fx-drop d3"></i>
									{:else if snRight === 'soap'}
										<i class="fx-bit fx-soapbar"></i>
										<i class="fx-bit fx-foam f1"></i>
										<i class="fx-bit fx-foam f2"></i>
										<i class="fx-bit fx-foam f3"></i>
									{:else if snRight === 'rub'}
										<i class="fx-bit fx-rub-ring"></i>
										<i class="fx-bit fx-rub-dot d1"></i>
										<i class="fx-bit fx-rub-dot d2"></i>
										<i class="fx-bit fx-rub-dot d3"></i>
									{:else if snRight === 'fingers'}
										<i class="fx-bit fx-fs f1"></i>
										<i class="fx-bit fx-fs f2"></i>
										<i class="fx-bit fx-fs f3"></i>
										<i class="fx-bit fx-fs f4"></i>
										<i class="fx-bit fx-fs f5"></i>
									{:else if snRight === 'rinse'}
										<i class="fx-bit fx-spray"></i>
										<i class="fx-bit fx-spray-drop d1"></i>
										<i class="fx-bit fx-spray-drop d2"></i>
										<i class="fx-bit fx-spray-drop d3"></i>
									{:else}
										<i class="fx-bit fx-fluff"></i>
										<i class="fx-bit fx-fuzz f1"></i>
										<i class="fx-bit fx-fuzz f2"></i>
										<i class="fx-bit fx-fuzz f3"></i>
									{/if}
								</span>
								<span class="sn-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="sn-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<ol class="sn-track" aria-label="Steps done">
							{#each snShown as step, index (index)}
								<li
									class="sn-done-item full"
									class:good={snFeedback === 'correct' && index === snShown.length - 1}
								>
									<span class="sn-done-art">
										<img src={stepSticker(step)} alt="" draggable="false" />
									</span>
									<span class="sn-done-word">{stepLabel(step)}</span>
								</li>
							{/each}
						</ol>
					</div>
					<p
						class="feedback"
						class:good={snFeedback === 'correct'}
						class:retry={snFeedback === 'wrong'}
						data-feedback={snFeedback ?? ''}
						aria-live="polite"
					>
						{#if snFeedback === 'correct'}{m.correctTap()}{:else if snFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="sn-tray" role="group" aria-label="Step stickers">
						{#each snRemaining as step (step)}
							<button
								class="sn-card"
								class:wrong={snFeedback === 'wrong' && snWrong === step}
								class:lifted={snDragActive && snDragStep === step}
								data-step={step}
								type="button"
								disabled={snFeedback !== null}
								aria-label={stepLabel(step)}
								onclick={() => snCardClick(step)}
								onpointerdown={(event) => snCardDown(step, event)}
							>
								<span class="sn-card-art">
									<img src={stepSticker(step)} alt="" draggable="false" />
								</span>
								<span class="sn-word">{stepLabel(step)}</span>
							</button>
						{/each}
					</div>
				{/if}
			{:else if iteration === 'B'}
				{#if spDone}
					<div class="proto-done">
						<Confetti />
						<div class="sp-win-art" aria-hidden="true">
							<img src={stepSticker('soap')} alt="" draggable="false" />
							<img src={stepSticker('rinse')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="sp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={spStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {spBoard + 1} of {TOTAL_DEMO_BOARDS} · {spCurrent.label}</p>
					<h2 class="proto-title">{spPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div class="sp-beads" aria-hidden="true">
						{#each spSteps as step, index (index)}
							<span class="sp-bead" class:full={index < spPlaced}>
								{#if index < spPlaced}
									<span class="sp-mini">
										<img src={stepSticker(step)} alt="" draggable="false" />
									</span>
								{:else}
									<span class="sp-bead-n">{index + 1}</span>
								{/if}
							</span>
						{/each}
					</div>
					<div class="sp-stage" data-feedback={spFeedback ?? ''}>
						<span class="sp-glow" aria-hidden="true"></span>
						<span class="sp-dots" aria-hidden="true"></span>
						<span class="sp-arch" aria-hidden="true"><i class="sp-arch-shine"></i></span>
						<span class="sp-shelf" aria-hidden="true">
							<i class="sp-candle"><i class="sp-flame"></i></i>
							<i class="sp-plant">
								<i class="sp-pot"></i>
								<i class="sp-leaf l1"></i>
								<i class="sp-leaf l2"></i>
								<i class="sp-leaf l3"></i>
							</i>
							<i class="sp-rolls"><i class="sp-roll r1"></i><i class="sp-roll r2"></i></i>
						</span>
						<span class="sp-floor" aria-hidden="true"></span>
						<span class="sp-steam s1" aria-hidden="true"></span>
						<span class="sp-steam s2" aria-hidden="true"></span>
						<span class="sp-steam s3" aria-hidden="true"></span>
						<div class="sp-basin">
							<div class="sp-faucet" aria-hidden="true">
								<i class="sp-spout"></i>
								<i class="sp-handle l"></i>
								<i class="sp-handle r"></i>
							</div>
							<span class="sp-pedestal" aria-hidden="true"></span>
							<div
								class="sp-sink"
								class:bad={spFeedback === 'wrong'}
								class:good={spFeedback === 'correct'}
							>
								<span class="sp-hands" aria-hidden="true">
									<i class="sp-hand l"></i><i class="sp-hand r"></i>
								</span>
								<span class="sp-bubbles" aria-hidden="true">
									<i class="sp-bub b1"></i><i class="sp-bub b2"></i><i class="sp-bub b3"></i><i
										class="sp-bub b4"
									></i>
								</span>
								<span class="sp-rim" aria-hidden="true"></span>
							</div>
							{#if spFeedback === 'correct' && spRight}
								<span class="sp-effect eff-{spRight}" data-effect={spRight} aria-hidden="true">
									{#if spRight === 'wet'}
										<i class="fx-bit fx-stream"></i>
										<i class="fx-bit fx-drop d1"></i>
										<i class="fx-bit fx-drop d2"></i>
										<i class="fx-bit fx-drop d3"></i>
									{:else if spRight === 'soap'}
										<i class="fx-bit fx-soapbar"></i>
										<i class="fx-bit fx-foam f1"></i>
										<i class="fx-bit fx-foam f2"></i>
										<i class="fx-bit fx-foam f3"></i>
									{:else if spRight === 'rub'}
										<i class="fx-bit fx-rub-ring"></i>
										<i class="fx-bit fx-rub-dot d1"></i>
										<i class="fx-bit fx-rub-dot d2"></i>
										<i class="fx-bit fx-rub-dot d3"></i>
									{:else if spRight === 'fingers'}
										<i class="fx-bit fx-fs f1"></i>
										<i class="fx-bit fx-fs f2"></i>
										<i class="fx-bit fx-fs f3"></i>
										<i class="fx-bit fx-fs f4"></i>
										<i class="fx-bit fx-fs f5"></i>
									{:else if spRight === 'rinse'}
										<i class="fx-bit fx-spray"></i>
										<i class="fx-bit fx-spray-drop d1"></i>
										<i class="fx-bit fx-spray-drop d2"></i>
										<i class="fx-bit fx-spray-drop d3"></i>
									{:else}
										<i class="fx-bit fx-fluff"></i>
										<i class="fx-bit fx-fuzz f1"></i>
										<i class="fx-bit fx-fuzz f2"></i>
										<i class="fx-bit fx-fuzz f3"></i>
									{/if}
								</span>
								<span class="sp-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="sp-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					</div>
					<p
						class="feedback"
						class:good={spFeedback === 'correct'}
						class:retry={spFeedback === 'wrong'}
						data-feedback={spFeedback ?? ''}
						aria-live="polite"
					>
						{#if spFeedback === 'correct'}{m.correctTap()}{:else if spFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="sp-towel" role="group" aria-label="Step stickers">
						{#each spRemaining as step (step)}
							<button
								class="sp-sticker"
								class:wrong={spFeedback === 'wrong' && spWrong === step}
								data-step={step}
								type="button"
								disabled={spFeedback !== null}
								aria-label={stepLabel(step)}
								onclick={() => spAnswer(step)}
							>
								<span class="sp-sticker-art">
									<img src={stepSticker(step)} alt="" draggable="false" />
								</span>
								<span class="sp-word">{stepLabel(step)}</span>
							</button>
						{/each}
					</div>
				{/if}
			{:else}
				{#if wlDone}
					<div class="proto-done">
						<Confetti />
						<div class="wl-win-art" aria-hidden="true">
							<img src={stepSticker('fingers')} alt="" draggable="false" />
							<img src={stepSticker('dry')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="wl-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={wlStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {wlBoard + 1} of {TOTAL_DEMO_BOARDS} · {wlCurrent.label}</p>
					<h2 class="proto-title">{wlPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="wl-helper" class:picked={wlPicked !== null}>
						{wlPicked ? 'Now tap the sink!' : 'Tap or drag a sticker'}
					</p>
					<div class="wl-stage" data-feedback={wlFeedback ?? ''}>
						<span class="wl-wall" aria-hidden="true"></span>
						<span class="wl-beam" aria-hidden="true"></span>
						<span class="wl-floor" aria-hidden="true"></span>
						<span class="wl-rug" aria-hidden="true"></span>
						<span class="wl-window" aria-hidden="true">
							<i class="wl-sky"></i>
							<i class="wl-sun"></i>
							<i class="wl-cloud c1"></i>
							<i class="wl-cloud c2"></i>
							<i class="wl-frame"></i>
						</span>
						<span class="wl-hanging" aria-hidden="true">
							<i class="wl-hang-rope"></i>
							<i class="wl-hang-pot"></i>
							<i class="wl-hleaf l1"></i>
							<i class="wl-hleaf l2"></i>
							<i class="wl-hleaf l3"></i>
						</span>
						<span class="wl-shelf" aria-hidden="true">
							<i class="wl-bottle"></i>
							<i class="wl-fold"></i>
						</span>
						<div class="wl-line" aria-hidden="true">
							<span class="wl-rope"></span>
							{#each wlSteps as step, index (index)}
								{@const wlShownSpot =
									index < wlPlaced ||
									(index === wlPlaced && wlFeedback === 'correct' && wlRight !== null)}
								<div
									class="wl-spot"
									class:next={index === wlPlaced && wlFeedback === null}
									class:full={wlShownSpot}
									class:good={index === wlPlaced && wlFeedback === 'correct'}
									class:wrong={index === wlPlaced && wlFeedback === 'wrong'}
									data-spot={index}
								>
									<span class="wl-peg" aria-hidden="true"></span>
									<span class="wl-spot-num">{index + 1}</span>
									{#if wlShownSpot}
										<span class="wl-spot-art">
											<img src={stepSticker(step)} alt="" draggable="false" />
										</span>
									{:else}
										<span class="wl-spot-q" aria-hidden="true">?</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="wl-basin">
							<div class="wl-faucet" aria-hidden="true">
								<i class="wl-spout"></i>
								<i class="wl-handle l"></i>
								<i class="wl-handle r"></i>
							</div>
							<button
								class="wl-sink"
								class:ready={wlPicked !== null && wlFeedback === null}
								class:hot={wlDragActive && wlHoverSink}
								class:bad={wlFeedback === 'wrong'}
								class:good={wlFeedback === 'correct'}
								type="button"
								data-drop="sink"
								aria-label="Sink"
								onclick={wlTapSink}
							>
								<span class="wl-hands" aria-hidden="true">
									<i class="wl-hand l"></i><i class="wl-hand r"></i>
								</span>
								<span class="wl-bubbles" aria-hidden="true">
									<i class="wl-bub b1"></i><i class="wl-bub b2"></i><i class="wl-bub b3"></i>
								</span>
								<span class="wl-rim" aria-hidden="true"></span>
							</button>
							{#if wlFeedback === 'correct' && wlRight}
								<span class="wl-effect eff-{wlRight}" data-effect={wlRight} aria-hidden="true">
									{#if wlRight === 'wet'}
										<i class="fx-bit fx-stream"></i>
										<i class="fx-bit fx-drop d1"></i>
										<i class="fx-bit fx-drop d2"></i>
										<i class="fx-bit fx-drop d3"></i>
									{:else if wlRight === 'soap'}
										<i class="fx-bit fx-soapbar"></i>
										<i class="fx-bit fx-foam f1"></i>
										<i class="fx-bit fx-foam f2"></i>
										<i class="fx-bit fx-foam f3"></i>
									{:else if wlRight === 'rub'}
										<i class="fx-bit fx-rub-ring"></i>
										<i class="fx-bit fx-rub-dot d1"></i>
										<i class="fx-bit fx-rub-dot d2"></i>
										<i class="fx-bit fx-rub-dot d3"></i>
									{:else if wlRight === 'fingers'}
										<i class="fx-bit fx-fs f1"></i>
										<i class="fx-bit fx-fs f2"></i>
										<i class="fx-bit fx-fs f3"></i>
										<i class="fx-bit fx-fs f4"></i>
										<i class="fx-bit fx-fs f5"></i>
									{:else if wlRight === 'rinse'}
										<i class="fx-bit fx-spray"></i>
										<i class="fx-bit fx-spray-drop d1"></i>
										<i class="fx-bit fx-spray-drop d2"></i>
										<i class="fx-bit fx-spray-drop d3"></i>
									{:else}
										<i class="fx-bit fx-fluff"></i>
										<i class="fx-bit fx-fuzz f1"></i>
										<i class="fx-bit fx-fuzz f2"></i>
										<i class="fx-bit fx-fuzz f3"></i>
									{/if}
								</span>
								<span class="wl-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="wl-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					</div>
					<p
						class="feedback"
						class:good={wlFeedback === 'correct'}
						class:retry={wlFeedback === 'wrong'}
						data-feedback={wlFeedback ?? ''}
						aria-live="polite"
					>
						{#if wlFeedback === 'correct'}{m.correctTap()}{:else if wlFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="wl-plate" role="group" aria-label="Step stickers">
						{#each wlRemaining as step (step)}
							<button
								class="wl-card"
								class:picked={wlPicked === step}
								class:wrong={wlFeedback === 'wrong' && wlWrong === step}
								class:lifted={wlDragActive && wlDragStep === step}
								data-step={step}
								type="button"
								disabled={wlFeedback !== null}
								aria-label={stepLabel(step)}
								onclick={() => wlCardClick(step)}
								onpointerdown={(event) => wlCardDown(step, event)}
							>
								<span class="wl-card-art">
									<img src={stepSticker(step)} alt="" draggable="false" />
								</span>
								<span class="wl-word">{stepLabel(step)}</span>
							</button>
						{/each}
					</div>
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
					<dt>Step</dt>
					<dd data-state="step">{statePanel.step}</dd>
				</div>
				<div>
					<dt>Next</dt>
					<dd data-state="next">{statePanel.next}</dd>
				</div>
				{#if iteration === 'C'}
					<div>
						<dt>Picked</dt>
						<dd data-state="picked">{statePanel.picked}</dd>
					</div>
				{/if}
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

	<section class="proto-tray" aria-label="Steps in Wash your hands">
		<h2>
			Steps in this game
			<small>
				6 new realistic <code>wash.step.*</code> stickers (seeds 21101–21106, pending approval) —
				legacy
				<code>StepArt</code> SVG stays as fallback
			</small>
		</h2>
		<div class="cue-grid">
			{#each ALL_STEPS as step (step)}
				<figure class="cue-item" data-step={step}>
					<span class="cue-art"><img src={stepSticker(step)} alt="" draggable="false" /></span>
					<figcaption>
						<code>{stepArtKey(step)}</code><small class="cue-new">NEW</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && snGhost && snDragActive && snDragStep}
	<span class="sn-ghost" style={`left:${snGhost.x}px; top:${snGhost.y}px;`} aria-hidden="true">
		<span class="sn-ghost-art"><img src={stepSticker(snDragStep)} alt="" draggable="false" /></span>
		<span class="sn-word">{stepLabel(snDragStep)}</span>
	</span>
{/if}

{#if iteration === 'B' && spFly}
	<span
		class="sp-fly"
		style={`left:${spFly.x}px; top:${spFly.y}px; --mx:${spFly.dx * 0.5}px; --my:${spFly.dy * 0.5 - 34}px; --dx:${spFly.dx}px; --dy:${spFly.dy}px;`}
		aria-hidden="true"
	>
		<img src={stepSticker(spFly.step)} alt="" draggable="false" />
	</span>
{/if}

{#if iteration === 'C' && wlGhost && wlDragActive && wlDragStep}
	<span class="wl-ghost" style={`left:${wlGhost.x}px; top:${wlGhost.y}px;`} aria-hidden="true">
		<span class="wl-ghost-art"><img src={stepSticker(wlDragStep)} alt="" draggable="false" /></span>
		<span class="wl-word">{stepLabel(wlDragStep)}</span>
	</span>
{/if}

{#if iteration === 'C' && wlFly}
	<span
		class="wl-fly"
		style={`left:${wlFly.x}px; top:${wlFly.y}px; --mx:${wlFly.dx * 0.5}px; --my:${wlFly.dy * 0.5 - 36}px; --dx:${wlFly.dx}px; --dy:${wlFly.dy}px;`}
		aria-hidden="true"
	>
		<img src={stepSticker(wlFly.step)} alt="" draggable="false" />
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
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onSwitcherKey}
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
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef8fb);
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
		margin: 0 auto 0.75rem;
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

	.sn-win-art,
	.sp-win-art,
	.wl-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.5rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sn-win-art img,
	.sp-win-art img,
	.wl-win-art img {
		display: block;
		width: 4.1rem;
		height: 4.1rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.sn-win-stars,
	.sp-win-stars,
	.wl-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.sn-win-stars span:nth-child(2),
	.sp-win-stars span:nth-child(2),
	.wl-win-stars span:nth-child(2) {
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

	/* ── Step tray ─────────────────────────────────────────────────────────── */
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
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

	.cue-art img {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.68rem;
		text-align: center;
	}

	.cue-item figcaption .cue-new {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #ffe6c2;
		border: 1px solid #f0b766;
		color: #8f5a1e;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	/* ── Shared cards, ghosts & fly clones ─────────────────────────────────── */
	.sn-card,
	.wl-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		padding: 0.3rem 0.28rem 0.24rem;
		border-radius: 0.95rem;
		border: 2px solid #e4c79b;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 rgba(96, 62, 30, 0.16);
		font: inherit;
		font-size: 0.74rem;
		font-weight: 800;
		color: var(--ink);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.sn-card:hover:not(:disabled),
	.wl-card:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #d9a75e;
	}

	.sn-card:disabled,
	.wl-card:disabled {
		cursor: default;
	}

	.sn-card:focus-visible,
	.wl-card:focus-visible,
	.sp-sticker:focus-visible,
	.wl-sink:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.sn-card.lifted,
	.wl-card.lifted {
		opacity: 0.35;
		transform: scale(0.95);
	}

	.sn-card.wrong,
	.wl-card.wrong {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: wash-card-shake 420ms ease;
	}

	.sn-card-art,
	.wl-card-art {
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 3.4rem;
		padding: 0.08rem;
		box-sizing: border-box;
	}

	.sn-card-art img,
	.wl-card-art img,
	.sn-done-art img,
	.sn-ghost-art img,
	.wl-ghost-art img,
	.sp-mini img,
	.wl-spot-art img,
	.wl-mini img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.sn-ghost,
	.wl-ghost {
		position: fixed;
		z-index: 95;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		width: 4.6rem;
		padding: 0.35rem 0.3rem 0.24rem;
		border-radius: 0.95rem;
		border: 2px solid #d9a75e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		font-size: 0.74rem;
		font-weight: 800;
		color: var(--ink);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sn-ghost-art,
	.wl-ghost-art {
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
	}

	.sn-word,
	.wl-word {
		display: block;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.sp-fly,
	.wl-fly {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
		padding: 0.4rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.95);
		background: #fffdf7;
		box-shadow: 0 0.6rem 1.2rem rgba(60, 80, 120, 0.3);
		box-sizing: border-box;
		pointer-events: none;
		transform: translate(-50%, -50%);
	}

	.sp-fly {
		animation: sp-fly 430ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
	}

	.wl-fly {
		animation: wl-fly 490ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
	}

	.sp-fly img,
	.wl-fly img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	/* ── Shared sink-effect bits ───────────────────────────────────────────── */
	.fx-bit {
		position: absolute;
		display: block;
	}

	.fx-stream {
		left: -0.24rem;
		top: -3.8rem;
		width: 0.5rem;
		height: 4.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(126, 200, 240, 0.92), rgba(126, 200, 240, 0.32));
		animation: step-stream 700ms ease-in-out infinite;
	}

	.fx-drop {
		top: -0.4rem;
		width: 0.62rem;
		height: 0.84rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: #6ec1ea;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.7);
		animation: step-fall 720ms ease-in infinite;
	}

	.fx-drop.d1 {
		left: -1.7rem;
		animation-delay: 60ms;
	}

	.fx-drop.d2 {
		left: 0.1rem;
		animation-delay: 180ms;
	}

	.fx-drop.d3 {
		left: 1.6rem;
		animation-delay: 300ms;
	}

	.fx-soapbar {
		left: -1.4rem;
		top: -0.4rem;
		width: 2.8rem;
		height: 1.65rem;
		border-radius: 0.68rem;
		border: 2px solid #dba92e;
		background: linear-gradient(180deg, #ffe686, #f5c84c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		animation: step-soap-in 520ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.fx-foam {
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		border: 2px solid #b6e0f2;
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: step-bubble-rise 760ms ease-out infinite;
	}

	.fx-foam.f1 {
		left: -1.15rem;
		top: -1.6rem;
		width: 1.3rem;
		height: 1.3rem;
	}

	.fx-foam.f2 {
		left: 0.25rem;
		top: -2.35rem;
		width: 0.95rem;
		height: 0.95rem;
		animation-delay: 140ms;
	}

	.fx-foam.f3 {
		left: 1.05rem;
		top: -1.3rem;
		width: 1.1rem;
		height: 1.1rem;
		animation-delay: 260ms;
	}

	.fx-rub-ring {
		left: -3.3rem;
		top: -3.2rem;
		width: 6.6rem;
		height: 6.6rem;
		border-radius: 50%;
		border: 0.44rem dashed #7ec8e8;
		opacity: 0.85;
		animation: step-rub-spin 1.1s linear infinite;
	}

	.fx-rub-dot {
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 40%, #d7f0fb 100%);
		animation: step-rub-pop 700ms ease-in-out infinite;
	}

	.fx-rub-dot.d1 {
		left: -3.8rem;
		top: -1.7rem;
	}

	.fx-rub-dot.d2 {
		left: 2.9rem;
		top: -2.4rem;
		animation-delay: 160ms;
	}

	.fx-rub-dot.d3 {
		left: 1.7rem;
		top: 2.3rem;
		animation-delay: 300ms;
	}

	.fx-fs {
		width: 0.86rem;
		height: 0.86rem;
		background: #ffd66e;
		clip-path: polygon(50% 0, 61% 38%, 100% 50%, 61% 62%, 50% 100%, 39% 62%, 0 50%, 39% 38%);
		animation: step-twinkle 700ms ease-in-out infinite;
	}

	.fx-fs.f1 {
		left: -3.6rem;
		top: -2.8rem;
	}

	.fx-fs.f2 {
		left: 2.75rem;
		top: -3.1rem;
		animation-delay: 120ms;
	}

	.fx-fs.f3 {
		left: -2.3rem;
		top: 1rem;
		animation-delay: 220ms;
	}

	.fx-fs.f4 {
		left: 1.4rem;
		top: 0.85rem;
		animation-delay: 320ms;
	}

	.fx-fs.f5 {
		left: 0.2rem;
		top: -3.6rem;
		animation-delay: 420ms;
	}

	.fx-spray {
		left: -0.28rem;
		top: -3.7rem;
		width: 0.56rem;
		height: 4.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(125, 206, 246, 0.95), rgba(125, 206, 246, 0.25));
		animation: step-stream 560ms ease-in-out infinite;
	}

	.fx-spray-drop {
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #66bde9;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.65);
		animation: step-spray 680ms ease-out infinite;
	}

	.fx-spray-drop.d1 {
		left: -2rem;
		top: -3rem;
		--sx: -0.9rem;
		animation-delay: 40ms;
	}

	.fx-spray-drop.d2 {
		left: 1.5rem;
		top: -3rem;
		--sx: 0.9rem;
		animation-delay: 170ms;
	}

	.fx-spray-drop.d3 {
		left: -0.26rem;
		top: -0.4rem;
		animation-delay: 280ms;
	}

	.fx-fluff {
		left: -1.8rem;
		top: -1.8rem;
		width: 3.6rem;
		height: 2.65rem;
		border-radius: 0.95rem 0.95rem 1.2rem 1.2rem;
		border: 2px solid #e58fae;
		background:
			linear-gradient(
				180deg,
				transparent 0 42%,
				rgba(255, 255, 255, 0.75) 42% 56%,
				transparent 56%
			),
			linear-gradient(180deg, #ffd3e3, #f4a3c0);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		animation: step-fluff 820ms ease-in-out infinite;
	}

	.fx-fuzz {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		background: #ffe6f0;
		border: 2px solid #f2a8bd;
		animation: step-fuzz 760ms ease-out infinite;
	}

	.fx-fuzz.f1 {
		left: -2.8rem;
		top: -2.5rem;
	}

	.fx-fuzz.f2 {
		left: 2.2rem;
		top: -2.8rem;
		animation-delay: 160ms;
	}

	.fx-fuzz.f3 {
		left: 0.2rem;
		top: 1.7rem;
		animation-delay: 300ms;
	}

	.sn-burst,
	.sp-burst,
	.wl-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sn-spark,
	.sp-spark,
	.wl-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.sn-spark:nth-child(even),
	.sp-spark:nth-child(even),
	.wl-spark:nth-child(even) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.sn-spark:nth-child(3n),
	.sp-spark:nth-child(3n),
	.wl-spark:nth-child(3n) {
		background: #ff9f8a;
		box-shadow: 0 0 0 2px #ffe1da;
	}

	/* ── A — Sunny morning sink ────────────────────────────────────────────── */
	.sn-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.15rem auto 0.6rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.sn-pip {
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

	.sn-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.sn-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.sn-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #b9dce9;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f5fbf3;
	}

	.sn-wall {
		position: absolute;
		inset: 0 0 22% 0;
		background:
			linear-gradient(rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.4rem 2.5rem,
			linear-gradient(90deg, rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.4rem 2.5rem,
			linear-gradient(180deg, #f5fbf0 0%, #e4f4f2 55%, #d9f0f5 100%);
		pointer-events: none;
		z-index: 0;
	}

	.sn-beam {
		position: absolute;
		top: -16%;
		left: 28%;
		width: 46%;
		height: 108%;
		background: linear-gradient(120deg, rgba(255, 247, 200, 0.72), transparent 64%);
		transform: rotate(17deg);
		pointer-events: none;
		z-index: 0;
	}

	.sn-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 22%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 110, 60, 0.14) 0 0.12rem,
				transparent 0.12rem 3.9rem
			),
			linear-gradient(180deg, #f6e0bc, #e6c590);
		box-shadow: inset 0 0.18rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.sn-window {
		position: absolute;
		left: 1.1rem;
		top: 1rem;
		width: 4.9rem;
		height: 5.6rem;
		border-radius: 2.4rem 2.4rem 0.55rem 0.55rem;
		overflow: hidden;
		border: 0.42rem solid #c98f4e;
		box-shadow:
			inset 0 0 0 2px #f6dfb9,
			0 0.25rem 0.5rem rgba(80, 90, 70, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.sn-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #8fd3f4 0%, #cdefff 68%, #e9f8ff 100%);
	}

	.sn-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.5rem;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
		box-shadow: 0 0 0.45rem rgba(255, 211, 92, 0.8);
	}

	.sn-cloud {
		position: absolute;
		display: block;
		height: 0.8rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.5rem -0.22rem 0 -0.08rem #ffffff;
		opacity: 0.92;
		animation: sn-cloud-drift 5.2s ease-in-out infinite;
	}

	.sn-cloud.c1 {
		left: 0.35rem;
		top: 2.2rem;
		width: 1.7rem;
	}

	.sn-cloud.c2 {
		left: 1.8rem;
		top: 3.35rem;
		width: 1.25rem;
		height: 0.65rem;
		animation-delay: 1.4s;
	}

	.sn-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.28rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c98f4e;
		opacity: 0.8;
	}

	.sn-frame::after {
		content: '';
		position: absolute;
		left: -2.6rem;
		top: 55%;
		width: 5.5rem;
		height: 0.28rem;
		background: #c98f4e;
	}

	.sn-shelf {
		position: absolute;
		right: 1rem;
		top: 3rem;
		width: 7.4rem;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.sn-bottle {
		position: absolute;
		bottom: 0.42rem;
		width: 1.05rem;
		height: 2.05rem;
		border-radius: 0.34rem 0.34rem 0.24rem 0.24rem;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.sn-bottle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 0.58rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 0.16rem 0.16rem 0 0;
		background: #f7f3e8;
		border: 1px solid #d8cdb8;
		box-sizing: border-box;
	}

	.sn-bottle.b1 {
		left: 0.45rem;
		background: linear-gradient(#9fe0d8, #5fbfb4);
	}

	.sn-bottle.b2 {
		left: 1.75rem;
		height: 1.75rem;
		background: linear-gradient(#f6c3d6, #e58fae);
	}

	.sn-bottle.b3 {
		left: 3rem;
		height: 2.25rem;
		background: linear-gradient(#ffe9a3, #f4c652);
	}

	.sn-towel {
		position: absolute;
		right: 0.45rem;
		bottom: 0.42rem;
		width: 2.35rem;
		height: 1.55rem;
		border-radius: 0.35rem;
		background:
			linear-gradient(180deg, transparent 0 40%, rgba(255, 255, 255, 0.7) 40% 52%, transparent 52%),
			linear-gradient(#ffd3e3, #f4a3c0);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.sn-plant {
		position: absolute;
		left: 1.15rem;
		bottom: 1.25rem;
		width: 3.6rem;
		height: 4.3rem;
		pointer-events: none;
		z-index: 1;
	}

	.sn-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 2.15rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 0.32rem 0.32rem 0.68rem 0.68rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
	}

	.sn-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.25rem;
		display: block;
		width: 1rem;
		height: 2.25rem;
		border-radius: 999px 999px 0.38rem 0.38rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.sn-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.sn-leaf.l2 {
		height: 2.6rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.sn-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.sn-duck {
		position: absolute;
		right: 1.35rem;
		bottom: 1.15rem;
		width: 3.4rem;
		height: 2.9rem;
		pointer-events: none;
		z-index: 1;
		animation: sn-duck-bob 2.9s ease-in-out infinite;
	}

	.sn-duck-body {
		position: absolute;
		left: 0.25rem;
		bottom: 0;
		display: block;
		width: 2.7rem;
		height: 1.7rem;
		border-radius: 50% 50% 46% 46%;
		background: linear-gradient(180deg, #ffe680, #f7c948);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.sn-duck-head {
		position: absolute;
		left: 1.4rem;
		bottom: 1.12rem;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fff0a6, #f9d35a);
	}

	.sn-duck-beak {
		position: absolute;
		left: 2.6rem;
		bottom: 1.45rem;
		display: block;
		width: 0.68rem;
		height: 0.4rem;
		border-radius: 0 0.4rem 0.4rem 0;
		background: #f08a4b;
	}

	.sn-duck-eye {
		position: absolute;
		left: 2.2rem;
		bottom: 1.85rem;
		display: block;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #5a3b24;
	}

	.sn-mat {
		position: absolute;
		left: 50%;
		bottom: 0.65rem;
		width: min(27rem, 82%);
		height: 5.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 44%,
				rgba(126, 200, 240, 0.3) 44% 52%,
				transparent 52% 64%,
				rgba(245, 166, 35, 0.28) 64% 70%,
				transparent 70%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.25) 0 12deg,
				transparent 12deg 24deg
			),
			#f9dcae;
		box-shadow: 0 0.25rem 0.45rem rgba(90, 60, 25, 0.16);
		pointer-events: none;
		z-index: 0;
	}

	.sn-basin {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2.4rem;
		transform: scale(1.1);
		transform-origin: center center;
	}

	.sn-faucet {
		position: relative;
		width: 8.4rem;
		height: 4.6rem;
	}

	.sn-spout {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 5.4rem;
		height: 3.4rem;
		transform: translateX(-50%);
		border: 0.52rem solid #c9b489;
		border-bottom: 0;
		border-radius: 2.6rem 2.6rem 0 0;
		box-sizing: border-box;
		background: transparent;
		box-shadow: inset 0 0.15rem 0 #f4ecd8;
	}

	.sn-spout::after {
		content: '';
		position: absolute;
		right: -0.28rem;
		bottom: -0.86rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#eadfbf, #b99c62);
		box-shadow: inset 0 0.14rem 0 #fbf5e3;
	}

	.sn-handle {
		position: absolute;
		bottom: 0.15rem;
		display: block;
		width: 1.55rem;
		height: 1.05rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(#eadfbf, #b99c62);
		box-shadow: inset 0 0.14rem 0 #fbf5e3;
	}

	.sn-handle.l {
		left: 0.2rem;
	}

	.sn-handle.r {
		right: 0.2rem;
	}

	.sn-sink {
		position: relative;
		width: 18rem;
		height: 6rem;
		border-radius: 1.2rem 1.2rem 2.8rem 2.8rem / 1rem 1rem 2.1rem 2.1rem;
		border: 3px solid #c3dfe9;
		background: linear-gradient(180deg, #ffffff 0%, #eef9fc 55%, #d8eef6 100%);
		box-shadow:
			inset 0 0.35rem 0 #ffffff,
			0 0.4rem 0 #a9cedc,
			0 0.7rem 1rem rgba(55, 95, 110, 0.22);
		overflow: hidden;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.sn-sink.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.36),
			0 0.4rem 0 #c58a3c,
			0 0.7rem 1rem rgba(150, 100, 30, 0.26);
	}

	.sn-sink.bad {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b95a52;
	}

	.sn-hands,
	.sp-hands,
	.wl-hands {
		position: absolute;
		left: 50%;
		bottom: 0.85rem;
		display: flex;
		gap: 0.55rem;
		transform: translateX(-50%);
		z-index: 1;
	}

	.sn-hand,
	.sp-hand,
	.wl-hand {
		position: relative;
		display: block;
		width: 2.55rem;
		height: 3.1rem;
		border-radius: 46% 46% 42% 42% / 52% 52% 40% 40%;
		border: 2px solid #e9b89f;
		background: linear-gradient(180deg, #fff0e2, #ffdfc8);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
		box-sizing: border-box;
	}

	.sn-hand.l,
	.sp-hand.l,
	.wl-hand.l {
		transform: rotate(-10deg);
	}

	.sn-hand.r,
	.sp-hand.r,
	.wl-hand.r {
		transform: rotate(10deg);
	}

	.sn-hand::before,
	.sp-hand::before,
	.wl-hand::before {
		content: '';
		position: absolute;
		top: 0.55rem;
		width: 0.8rem;
		height: 1.3rem;
		border-radius: 999px;
		background: inherit;
		border: 2px solid #e9b89f;
		box-sizing: border-box;
	}

	.sn-hand.l::before,
	.sp-hand.l::before,
	.wl-hand.l::before {
		left: -0.38rem;
		transform: rotate(-24deg);
	}

	.sn-hand.r::before,
	.sp-hand.r::before,
	.wl-hand.r::before {
		right: -0.38rem;
		transform: rotate(24deg);
	}

	.sn-rim,
	.sp-rim,
	.wl-rim {
		position: absolute;
		left: -3%;
		right: -3%;
		bottom: -0.35rem;
		height: 1.5rem;
		border-radius: 50% 50% 0 0 / 0.8rem 0.8rem 0 0;
		background: linear-gradient(180deg, #ffffff, #e2f2f8);
		border-top: 2px solid #cfe6ef;
		box-shadow: inset 0 0.2rem 0 #ffffff;
		z-index: 2;
	}

	.sn-bubbles,
	.sp-bubbles,
	.wl-bubbles {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.sn-bub,
	.sp-bub,
	.wl-bub {
		position: absolute;
		display: block;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: wash-bub-bob 3.2s ease-in-out infinite;
	}

	.sn-bub.b1 {
		left: 2.6rem;
		bottom: 1.15rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sn-bub.b2 {
		left: 4rem;
		bottom: 1.55rem;
		width: 0.66rem;
		height: 0.66rem;
		animation-delay: 0.6s;
	}

	.sn-bub.b3 {
		right: 2.4rem;
		bottom: 1.3rem;
		width: 0.82rem;
		height: 0.82rem;
		animation-delay: 1.1s;
	}

	.sn-effect {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.sn-track {
		position: relative;
		z-index: 3;
		list-style: none;
		margin: auto 0 0;
		padding: 0.35rem 0.4rem 0.2rem;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.32rem;
		width: 100%;
		min-height: 4.7rem;
		box-sizing: border-box;
	}

	.sn-done-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.02rem;
		width: 4.2rem;
		padding: 0.18rem 0.15rem 0.15rem;
		border-radius: 0.85rem;
		border: 2px solid #e6c389;
		background: #fffdf7;
		box-shadow: 0 0.16rem 0 rgba(130, 95, 45, 0.18);
		box-sizing: border-box;
	}

	.sn-done-item.good {
		border-color: #4f9f4a;
		background: #f2fbf0;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.sn-done-art {
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
	}

	.sn-done-word {
		font-size: 0.6rem;
		font-weight: 800;
		color: #5c4a30;
		line-height: 1.1;
		white-space: nowrap;
	}

	.sn-tray {
		margin-top: 0.55rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #cf9a5c;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.08) 0 0.14rem,
				transparent 0.14rem 3.4rem
			),
			linear-gradient(180deg, #f3d3a1, #e3b375);
		box-shadow: inset 0 0.18rem 0 rgba(255, 242, 215, 0.55);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
	}

	.sn-tray .sn-card {
		width: 4.9rem;
	}

	/* ── B — Bubble spa ────────────────────────────────────────────────────── */
	.sp-beads {
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		width: fit-content;
		max-width: 100%;
		margin: 0.15rem auto 0.65rem;
		padding: 0.32rem 0.7rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.85);
		border: 1.5px dashed #c7b8ee;
		box-sizing: border-box;
	}

	.sp-bead {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		margin-left: 0.9rem;
		border-radius: 50%;
		border: 2px dashed #b7d8f0;
		background: radial-gradient(circle at 34% 28%, #ffffff 0 20%, #e7f5ff 45%, #e7ddff 100%);
		color: #5f79a3;
		font-size: 0.8rem;
		font-weight: 800;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sp-bead:first-child {
		margin-left: 0;
	}

	.sp-bead + .sp-bead::before {
		content: '';
		position: absolute;
		right: 100%;
		top: 50%;
		width: 0.9rem;
		height: 2px;
		background: repeating-linear-gradient(90deg, #b7d8f0 0 4px, transparent 4px 7px);
	}

	.sp-bead.full {
		background: #eef9ea;
		border: 2px solid #6fbf73;
		box-shadow: 0 0.12rem 0 rgba(60, 120, 60, 0.22);
	}

	.sp-mini {
		display: grid;
		place-items: center;
		width: 1.78rem;
		height: 1.78rem;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.sp-stage {
		position: relative;
		min-height: 29rem;
		padding: 1.2rem 1rem 0.9rem;
		border-radius: 1.35rem;
		border: 1px solid #cfc0f0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: linear-gradient(165deg, #efe7ff 0%, #e2f3ff 46%, #f7e9ff 100%);
	}

	.sp-glow {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 28rem;
		height: 22rem;
		transform: translate(-50%, -50%);
		background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.72), transparent 68%);
		pointer-events: none;
		z-index: 0;
	}

	.sp-dots {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle, rgba(255, 255, 255, 0.55) 0 0.24rem, transparent 0.3rem) 0
			0 / 2.8rem 2.8rem;
		pointer-events: none;
		z-index: 0;
	}

	.sp-arch {
		position: absolute;
		left: 50%;
		top: 1.05rem;
		transform: translateX(-50%);
		width: 10.8rem;
		height: 12.2rem;
		border-radius: 50% 50% 0.65rem 0.65rem / 42% 42% 0.65rem 0.65rem;
		border: 0.42rem solid #e2c07a;
		background: linear-gradient(180deg, #b8e4ff 0%, #d9e6ff 52%, #ecdfff 100%);
		box-shadow:
			inset 0 0 0 2px #f8f0d6,
			0 0.3rem 0.7rem rgba(90, 80, 140, 0.18);
		box-sizing: border-box;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}

	.sp-arch-shine {
		position: absolute;
		left: 1.2rem;
		top: 1rem;
		display: block;
		width: 1.6rem;
		height: 5.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0));
		transform: rotate(22deg);
	}

	.sp-shelf {
		position: absolute;
		right: 0.95rem;
		top: 3.15rem;
		width: 7.6rem;
		height: 0.45rem;
		border-radius: 0.3rem;
		background: linear-gradient(#e0b98a, #bb8d5c);
		box-shadow: 0 0.2rem 0 rgba(90, 65, 35, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.sp-candle {
		position: absolute;
		left: 0.45rem;
		bottom: 0.38rem;
		display: block;
		width: 1.5rem;
		height: 1.75rem;
		border-radius: 0.35rem 0.35rem 0.45rem 0.45rem;
		border: 1.5px solid #d8b6e8;
		background: linear-gradient(180deg, #f7e6ff, #e2c4f2);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.7);
	}

	.sp-flame {
		position: absolute;
		left: 50%;
		bottom: 1.72rem;
		display: block;
		width: 0.62rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 68%, #fff3a8 0 35%, #ffb347 78%, #f08a4b);
		box-shadow: 0 0 0.5rem rgba(255, 179, 71, 0.75);
		animation: sp-flicker 1.4s ease-in-out infinite;
	}

	.sp-plant {
		position: absolute;
		left: 2.6rem;
		bottom: 0.38rem;
		display: block;
		width: 2.3rem;
		height: 2.6rem;
	}

	.sp-plant .sp-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 1.35rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.28rem 0.28rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #f0d2b0, #d9ae82);
		border: 1.5px solid #c99c70;
	}

	.sp-plant .sp-leaf {
		position: absolute;
		left: 50%;
		bottom: 0.85rem;
		display: block;
		width: 0.62rem;
		height: 1.55rem;
		border-radius: 999px 999px 0.26rem 0.26rem;
		background: linear-gradient(180deg, #9bdcb0, #58ad86);
		transform-origin: bottom center;
	}

	.sp-plant .sp-leaf.l1 {
		transform: translateX(-50%) rotate(-34deg);
	}

	.sp-plant .sp-leaf.l2 {
		height: 1.8rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.sp-plant .sp-leaf.l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.sp-rolls {
		position: absolute;
		right: 0.4rem;
		bottom: 0.38rem;
		display: flex;
		gap: 0.2rem;
	}

	.sp-roll {
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		border: 2px solid #c9d9f2;
		background: radial-gradient(circle at 50% 50%, #ffffff 0 26%, #e6f1fb 30% 58%, #d2e4f5 62%);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 100, 140, 0.2);
	}

	.sp-roll.r2 {
		margin-top: -0.35rem;
		width: 1.1rem;
		height: 1.1rem;
	}

	.sp-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 21%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 100, 160, 0.12) 0 0.14rem,
				transparent 0.14rem 4rem
			),
			linear-gradient(180deg, #e4d8f2, #cfbfe6);
		box-shadow: inset 0 0.18rem 0 #f6efff;
		pointer-events: none;
		z-index: 0;
	}

	.sp-steam {
		position: absolute;
		display: block;
		width: 0.55rem;
		height: 2.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.75));
		filter: blur(1px);
		opacity: 0.75;
		pointer-events: none;
		z-index: 1;
		animation: sp-steam 3.4s ease-in-out infinite;
	}

	.sp-steam.s1 {
		left: 11%;
		top: 46%;
	}

	.sp-steam.s2 {
		right: 10%;
		top: 40%;
		height: 3.1rem;
		animation-delay: 1.1s;
	}

	.sp-steam.s3 {
		right: 23%;
		top: 31%;
		height: 2.1rem;
		animation-delay: 2s;
	}

	.sp-basin {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 4.9rem;
	}

	.sp-faucet {
		position: relative;
		width: 8rem;
		height: 4.3rem;
		z-index: 2;
	}

	.sp-spout {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 4.9rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border: 0.48rem solid #d9b46b;
		border-bottom: 0;
		border-radius: 2.5rem 2.5rem 0 0;
		box-sizing: border-box;
		box-shadow: inset 0 0.14rem 0 #fff3d6;
	}

	.sp-spout::after {
		content: '';
		position: absolute;
		right: -0.26rem;
		bottom: -0.8rem;
		width: 0.98rem;
		height: 0.98rem;
		border-radius: 0.3rem;
		background: linear-gradient(#f4dfae, #bd944d);
		box-shadow: inset 0 0.13rem 0 #fff5df;
	}

	.sp-handle {
		position: absolute;
		bottom: 0.15rem;
		display: block;
		width: 1.45rem;
		height: 1rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(#f4dfae, #bd944d);
		box-shadow: inset 0 0.13rem 0 #fff5df;
	}

	.sp-handle.l {
		left: 0.25rem;
	}

	.sp-handle.r {
		right: 0.25rem;
	}

	.sp-pedestal {
		position: absolute;
		left: 50%;
		top: 8.6rem;
		display: block;
		width: 7.4rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 0 0 2.8rem 2.8rem / 0 0 1.6rem 1.6rem;
		border: 2px solid #bcdbe7;
		border-top: 0;
		background: linear-gradient(180deg, #eef9fc, #cfe6ef);
		box-sizing: border-box;
		z-index: 1;
	}

	.sp-sink {
		position: relative;
		z-index: 2;
		width: 16.6rem;
		height: 5.5rem;
		border-radius: 1.5rem 1.5rem 2.6rem 2.6rem / 1.2rem 1.2rem 2rem 2rem;
		border: 3px solid #c9e2ee;
		background: linear-gradient(180deg, #ffffff 0%, #f1fafd 55%, #dbeff8 100%);
		box-shadow:
			inset 0 0.32rem 0 #ffffff,
			0 0.4rem 0 #a9cedc,
			0 0.7rem 1rem rgba(75, 85, 140, 0.24);
		overflow: hidden;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.sp-sink.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 0.32rem rgba(111, 191, 115, 0.3),
			0 0.4rem 0 #8cbf90,
			0 0.7rem 1rem rgba(60, 140, 80, 0.22);
	}

	.sp-sink.bad {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b95a52;
	}

	.sp-hands {
		bottom: 0.75rem;
	}

	.sp-bub.b1 {
		left: 1.6rem;
		bottom: 1rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.sp-bub.b2 {
		left: 3.1rem;
		bottom: 1.85rem;
		width: 0.72rem;
		height: 0.72rem;
		animation-delay: 0.5s;
	}

	.sp-bub.b3 {
		right: 2.5rem;
		bottom: 1.2rem;
		width: 0.92rem;
		height: 0.92rem;
		animation-delay: 0.9s;
	}

	.sp-bub.b4 {
		right: 1rem;
		bottom: 2.15rem;
		width: 0.62rem;
		height: 0.62rem;
		animation-delay: 1.5s;
	}

	.sp-effect {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.sp-towel {
		margin-top: 0.6rem;
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.2rem;
		border: 2px solid #b9d3ea;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.95) 0 1.1rem,
				rgba(205, 230, 247, 0.85) 1.1rem 1.75rem,
				rgba(255, 255, 255, 0.95) 1.75rem 2.85rem,
				rgba(246, 216, 236, 0.8) 2.85rem 3.5rem
			),
			#f4fbff;
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 255, 255, 0.85),
			0 0.3rem 0 #b8d2e4,
			0 0.55rem 0.9rem rgba(80, 110, 160, 0.18);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem 0.7rem;
	}

	.sp-sticker {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		width: 5.1rem;
		padding: 0.15rem 0.2rem 0.1rem;
		border: 0;
		border-radius: 0.9rem;
		background: transparent;
		font: inherit;
		font-size: 0.75rem;
		font-weight: 800;
		color: #3d4f6b;
		cursor: pointer;
		touch-action: manipulation;
		transition: transform 140ms ease;
	}

	.sp-sticker:hover:not(:disabled) {
		transform: translateY(-3px);
	}

	.sp-sticker:disabled {
		cursor: default;
	}

	.sp-sticker-art {
		display: grid;
		place-items: center;
		width: 4.45rem;
		height: 4.45rem;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(60, 80, 120, 0.26));
	}

	.sp-sticker-art img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.sp-word {
		padding: 0.1rem 0.48rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		border: 1.5px solid #c3d8ef;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.1rem 0 rgba(80, 110, 150, 0.14);
	}

	.sp-sticker.wrong .sp-sticker-art {
		animation: wash-card-shake 420ms ease;
		filter: drop-shadow(0 0.1rem 0.35rem rgba(228, 87, 79, 0.75));
	}

	.sp-sticker.wrong .sp-word {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	/* ── C — Wash-day line ─────────────────────────────────────────────────── */
	.wl-helper {
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		border: 1.5px dashed #cbb98f;
		background: #fffaf0;
		color: #86683d;
		font-size: 0.8rem;
		font-weight: 800;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.wl-helper.picked {
		background: #fff1cf;
		border-color: #f5a623;
		border-style: solid;
		color: #a56612;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.2);
	}

	.wl-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #b6d6c6;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f0f7ee;
	}

	.wl-wall {
		position: absolute;
		inset: 0 0 21% 0;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.5) 0 2px, transparent 2px 9px),
			linear-gradient(180deg, #f8f5e9 0%, #eaf3e4 100%);
		pointer-events: none;
		z-index: 0;
	}

	.wl-beam {
		position: absolute;
		top: -16%;
		right: 8%;
		width: 40%;
		height: 108%;
		background: linear-gradient(122deg, rgba(255, 248, 204, 0.68), transparent 64%);
		transform: rotate(15deg);
		pointer-events: none;
		z-index: 0;
	}

	.wl-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 21%;
		background: repeating-conic-gradient(#d5e8da 0 25%, #f1f7ef 0 50%) 0 0 / 2.6rem 1.5rem;
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.wl-rug {
		position: absolute;
		left: 50%;
		bottom: 0.75rem;
		width: min(23rem, 76%);
		height: 4.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-linear-gradient(
			90deg,
			#f2b8b0 0 0.85rem,
			#fbe8c8 0.85rem 1.7rem,
			#a9d6c2 1.7rem 2.55rem,
			#fbe8c8 2.55rem 3.4rem
		);
		box-shadow: 0 0.22rem 0.4rem rgba(70, 90, 70, 0.18);
		opacity: 0.92;
		pointer-events: none;
		z-index: 0;
	}

	.wl-window {
		position: absolute;
		left: 1rem;
		top: 1rem;
		width: 4.5rem;
		height: 5.1rem;
		border-radius: 2.2rem 2.2rem 0.5rem 0.5rem;
		overflow: hidden;
		border: 0.4rem solid #c8a06c;
		box-shadow:
			inset 0 0 0 2px #f5e6cb,
			0 0.22rem 0.45rem rgba(80, 90, 70, 0.2);
		box-sizing: border-box;
		z-index: 1;
	}

	.wl-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #96d3ef 0%, #d3f0ff 68%, #eefaff 100%);
	}

	.wl-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		display: block;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
		box-shadow: 0 0 0.4rem rgba(255, 211, 92, 0.8);
	}

	.wl-cloud {
		position: absolute;
		display: block;
		height: 0.72rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem -0.2rem 0 -0.06rem #ffffff;
		opacity: 0.92;
		animation: wl-cloud-drift 5.6s ease-in-out infinite;
	}

	.wl-cloud.c1 {
		left: 0.3rem;
		top: 2rem;
		width: 1.5rem;
	}

	.wl-cloud.c2 {
		left: 1.6rem;
		top: 3.1rem;
		width: 1.1rem;
		height: 0.58rem;
		animation-delay: 1.5s;
	}

	.wl-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.25rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c8a06c;
		opacity: 0.8;
	}

	.wl-frame::after {
		content: '';
		position: absolute;
		left: -2.4rem;
		top: 55%;
		width: 5.05rem;
		height: 0.25rem;
		background: #c8a06c;
	}

	.wl-hanging {
		position: absolute;
		right: 1.35rem;
		top: 0.5rem;
		width: 3.4rem;
		height: 5.4rem;
		pointer-events: none;
		z-index: 1;
	}

	.wl-hang-rope {
		position: absolute;
		left: 50%;
		top: 0;
		display: block;
		width: 2px;
		height: 2.5rem;
		background: #b38c5e;
		transform: translateX(-50%);
	}

	.wl-hang-pot {
		position: absolute;
		left: 50%;
		top: 2.35rem;
		display: block;
		width: 1.65rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #e6b085, #c77c50);
		border: 1.5px solid #b46b42;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.3);
	}

	.wl-hleaf {
		position: absolute;
		left: 50%;
		top: 2.2rem;
		display: block;
		width: 0.8rem;
		height: 1.9rem;
		border-radius: 999px 999px 0.32rem 0.32rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
		animation: wl-leaf-sway 3.6s ease-in-out infinite;
	}

	.wl-hleaf.l1 {
		transform: translateX(-50%) rotate(-42deg);
	}

	.wl-hleaf.l2 {
		height: 2.1rem;
		transform: translateX(-50%) rotate(8deg);
		animation-delay: 0.5s;
	}

	.wl-hleaf.l3 {
		transform: translateX(-50%) rotate(46deg);
		animation-delay: 1.1s;
	}

	.wl-shelf {
		position: absolute;
		right: 0.95rem;
		top: 7.6rem;
		width: 4rem;
		height: 0.42rem;
		border-radius: 0.28rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.18rem 0 rgba(90, 55, 20, 0.2);
		pointer-events: none;
		z-index: 1;
	}

	.wl-bottle {
		position: absolute;
		left: 0.35rem;
		bottom: 0.36rem;
		display: block;
		width: 1.15rem;
		height: 2.05rem;
		border-radius: 0.36rem 0.36rem 0.5rem 0.5rem;
		background: linear-gradient(#c9f0e6, #7fceba);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.55);
	}

	.wl-bottle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.58rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0.15rem 0.15rem 0 0;
		background: #f6f1e4;
		border: 1px solid #d8cdb8;
		box-sizing: border-box;
	}

	.wl-fold {
		position: absolute;
		right: 0.3rem;
		bottom: 0.38rem;
		display: block;
		width: 1.6rem;
		height: 0.95rem;
		border-radius: 0.28rem;
		background:
			linear-gradient(180deg, transparent 0 44%, rgba(255, 255, 255, 0.7) 44% 58%, transparent 58%),
			linear-gradient(#f8dbe2, #ecb7c6);
	}

	.wl-line {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 0.55rem;
		width: 100%;
		margin-top: 1.1rem;
		padding-top: 0.45rem;
	}

	.wl-rope {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 0.35rem;
		height: 0.16rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #c9a672, #b08a58 50%, #c9a672);
		box-shadow: 0 0.08rem 0 rgba(120, 85, 45, 0.2);
		pointer-events: none;
	}

	.wl-spot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		width: 3.65rem;
		min-height: 4.35rem;
		padding: 0.55rem 0.18rem 0.2rem;
		border-radius: 0.5rem 0.5rem 0.75rem 0.75rem;
		border: 2px dashed #d3c3a0;
		background: #fcf7ea;
		box-shadow: 0 0.18rem 0 rgba(110, 85, 45, 0.16);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.wl-peg {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		display: block;
		width: 0.48rem;
		height: 0.95rem;
		transform: translateX(-50%) rotate(4deg);
		border-radius: 0.16rem;
		background: linear-gradient(90deg, #e6be86, #c88f52 55%, #b77c40);
		border: 1px solid #a66f38;
		box-shadow: 0 0.1rem 0.16rem rgba(90, 60, 25, 0.22);
		z-index: 2;
	}

	.wl-spot-num {
		position: absolute;
		top: 0.26rem;
		left: 0.32rem;
		font-size: 0.66rem;
		font-weight: 900;
		color: #b39160;
		line-height: 1;
	}

	.wl-spot-q {
		font-size: 1.35rem;
		font-weight: 900;
		color: #d9c8a7;
		line-height: 1;
	}

	.wl-spot.next {
		border: 2px dashed #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.2);
		animation: wl-next-pulse 1.4s ease-in-out infinite;
	}

	.wl-spot.next .wl-spot-num {
		color: #b9771c;
	}

	.wl-spot.next .wl-spot-q {
		color: #f0bf78;
	}

	.wl-spot.full {
		border: 2px solid #86c79a;
		background: #fffdf7;
		box-shadow: 0 0.18rem 0 rgba(80, 120, 90, 0.2);
	}

	.wl-spot.full .wl-spot-num {
		color: #3f8f5f;
	}

	.wl-spot.good {
		border-color: #4f9f4a;
		background: #eef9ea;
		box-shadow: 0 0 0 0.24rem rgba(111, 191, 115, 0.36);
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.wl-spot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.28);
	}

	.wl-spot.wrong .wl-spot-num {
		color: #b7372d;
	}

	.wl-spot-art {
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
		padding: 0.05rem;
		box-sizing: border-box;
	}

	.wl-basin {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 1.3rem;
		transform: scale(1.06);
		transform-origin: center center;
	}

	.wl-faucet {
		position: relative;
		width: 8rem;
		height: 4.2rem;
	}

	.wl-spout {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 4.6rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border: 0.5rem solid #d9b46b;
		border-bottom: 0;
		border-radius: 2.5rem 2.5rem 0 0;
		box-sizing: border-box;
		box-shadow: inset 0 0.14rem 0 #fff3d6;
	}

	.wl-spout::after {
		content: '';
		position: absolute;
		right: -0.26rem;
		bottom: -0.82rem;
		width: 1rem;
		height: 1rem;
		border-radius: 0.3rem;
		background: linear-gradient(#f4dfae, #bd944d);
		box-shadow: inset 0 0.13rem 0 #fff5df;
	}

	.wl-handle {
		position: absolute;
		bottom: 0.15rem;
		display: block;
		width: 1.45rem;
		height: 1rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(#f4dfae, #bd944d);
		box-shadow: inset 0 0.13rem 0 #fff5df;
	}

	.wl-handle.l {
		left: 0.25rem;
	}

	.wl-handle.r {
		right: 0.25rem;
	}

	.wl-sink {
		position: relative;
		width: 17.4rem;
		height: 5.5rem;
		padding: 0;
		border-radius: 1.1rem 1.1rem 2.4rem 2.4rem / 0.9rem 0.9rem 1.8rem 1.8rem;
		border: 3px solid #bfdccf;
		background: linear-gradient(180deg, #ffffff 0%, #f0faf4 55%, #d8eee2 100%);
		box-shadow:
			inset 0 0.32rem 0 #ffffff,
			0 0.4rem 0 #9fc7b3,
			0 0.65rem 0.9rem rgba(55, 100, 80, 0.22);
		font: inherit;
		appearance: none;
		overflow: hidden;
		box-sizing: border-box;
		cursor: default;
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.wl-sink.ready {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.34),
			0 0.4rem 0 #c58a3c,
			0 0.65rem 0.9rem rgba(150, 100, 30, 0.24);
		animation: wl-sink-ready 1.3s ease-in-out infinite;
	}

	.wl-sink.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.38rem rgba(245, 166, 35, 0.4),
			0 0.4rem 0 #c58a3c,
			0 0.65rem 0.9rem rgba(150, 100, 30, 0.26);
	}

	.wl-sink.good {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.32rem rgba(111, 191, 115, 0.36),
			0 0.4rem 0 #8cbf90,
			0 0.65rem 0.9rem rgba(60, 140, 80, 0.22);
	}

	.wl-sink.bad {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b95a52;
	}

	.wl-hands {
		bottom: 0.75rem;
	}

	.wl-bub.b1 {
		left: 2rem;
		bottom: 1.05rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.wl-bub.b2 {
		left: 3.4rem;
		bottom: 1.7rem;
		width: 0.68rem;
		height: 0.68rem;
		animation-delay: 0.6s;
	}

	.wl-bub.b3 {
		right: 2.3rem;
		bottom: 1.25rem;
		width: 0.85rem;
		height: 0.85rem;
		animation-delay: 1.1s;
	}

	.wl-effect {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.wl-plate {
		margin-top: 0.55rem;
		padding: 0.75rem 1.3rem 0.8rem;
		border-radius: 999px;
		border: 2px solid #bcd8cc;
		background: radial-gradient(ellipse at 50% 38%, #ffffff 0%, #eef7f3 68%, #dcece5 100%);
		box-shadow:
			inset 0 0.28rem 0 #ffffff,
			inset 0 0 0 0.36rem rgba(255, 255, 255, 0.65),
			0 0.32rem 0 #b7cfc4,
			0 0.6rem 0.9rem rgba(60, 95, 80, 0.18);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
	}

	.wl-plate .wl-card {
		width: 4.9rem;
		border-color: #c9d9cf;
		background: #fffefa;
	}

	.wl-card.picked {
		border-color: #f5a623;
		background: #fff4da;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.34),
			0 0.3rem 0 rgba(150, 100, 30, 0.22);
		transform: translateY(-4px) scale(1.04);
		animation: wl-picked-pulse 1.2s ease-in-out infinite;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes wash-spark {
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

	@keyframes wash-card-shake {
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

	@keyframes wash-mini-pop {
		0% {
			transform: scale(0.4);
			opacity: 0.4;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes step-stream {
		0%,
		100% {
			opacity: 0.75;
			transform: scaleY(0.92);
		}
		50% {
			opacity: 1;
			transform: scaleY(1.04);
		}
	}

	@keyframes step-fall {
		0% {
			opacity: 0;
			transform: translateY(-0.6rem) scale(0.8);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(3.6rem) scale(1);
		}
	}

	@keyframes step-soap-in {
		0% {
			opacity: 0;
			transform: translateY(0.9rem) scale(0.5);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes step-bubble-rise {
		0% {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.8rem) scale(1.05);
		}
	}

	@keyframes step-rub-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes step-rub-pop {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes step-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.75) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.2) rotate(25deg);
		}
	}

	@keyframes step-spray {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx, 0rem), 2.6rem) scale(1);
		}
	}

	@keyframes step-fluff {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.35rem) rotate(3deg);
		}
	}

	@keyframes step-fuzz {
		0% {
			opacity: 0;
			transform: translateY(0.4rem) scale(0.8);
		}
		40% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.6rem) scale(1.1);
		}
	}

	@keyframes wash-bub-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-5px) scale(1.06);
		}
	}

	@keyframes sn-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(4px);
		}
	}

	@keyframes sn-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-4px) rotate(2deg);
		}
	}

	@keyframes sp-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.86) rotate(-4deg);
			opacity: 0.96;
		}
		48% {
			transform: translate(calc(-50% + var(--mx)), calc(-50% + var(--my))) scale(1.1) rotate(3deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.68);
			opacity: 0.88;
		}
	}

	@keyframes wl-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.88) rotate(-3deg);
			opacity: 0.96;
		}
		48% {
			transform: translate(calc(-50% + var(--mx)), calc(-50% + var(--my))) scale(1.12) rotate(3deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.68);
			opacity: 0.88;
		}
	}

	@keyframes sp-bub-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-4px) scale(1.07);
		}
	}

	@keyframes sp-steam {
		0%,
		100% {
			transform: translateY(0) scaleY(0.92);
			opacity: 0.35;
		}
		50% {
			transform: translateY(-9px) scaleY(1.08);
			opacity: 0.8;
		}
	}

	@keyframes sp-flicker {
		0%,
		100% {
			transform: translateX(-50%) scale(1) rotate(-2deg);
		}
		50% {
			transform: translateX(-50%) scale(1.08, 0.94) rotate(3deg);
		}
	}

	@keyframes wl-bub-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-4px) scale(1.06);
		}
	}

	@keyframes wl-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(4px);
		}
	}

	@keyframes wl-leaf-sway {
		0%,
		100% {
			margin-top: 0;
		}
		50% {
			margin-top: -3px;
		}
	}

	@keyframes wl-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.16);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.34);
		}
	}

	@keyframes wl-sink-ready {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-4px);
		}
	}

	@keyframes wl-picked-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.24rem rgba(245, 166, 35, 0.3),
				0 0.3rem 0 rgba(150, 100, 30, 0.22);
		}
		50% {
			box-shadow:
				0 0 0 0.36rem rgba(245, 166, 35, 0.44),
				0 0.3rem 0 rgba(150, 100, 30, 0.22);
		}
	}

	/* floating prototype switcher (dev only) ------------------------------ */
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
		min-width: 11rem;
		text-align: center;
		line-height: 1.2;
	}

	/* responsive ---------------------------------------------------------- */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 720px) {
		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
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
			min-width: 10.1rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}

		/* A mobile */
		.sn-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.sn-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.5rem;
			height: 4.2rem;
			border-width: 0.32rem;
		}
		.sn-sun {
			right: 0.3rem;
			top: 0.35rem;
			width: 1rem;
			height: 1rem;
		}
		.sn-cloud.c1 {
			left: 0.2rem;
			top: 1.55rem;
			width: 1.25rem;
			height: 0.58rem;
		}
		.sn-cloud.c2 {
			left: 1.2rem;
			top: 2.45rem;
			width: 0.95rem;
			height: 0.5rem;
		}
		.sn-frame::after {
			left: -1.85rem;
			top: 55%;
			width: 4rem;
		}
		.sn-shelf {
			right: 0.45rem;
			top: 1.85rem;
			width: 6.2rem;
			transform: scale(0.84);
			transform-origin: right top;
		}
		.sn-plant {
			left: 0.55rem;
			bottom: 0.8rem;
			transform: scale(0.78);
			transform-origin: bottom left;
		}
		.sn-duck {
			right: 0.55rem;
			bottom: 0.7rem;
			transform: scale(0.84);
			transform-origin: bottom right;
		}
		.sn-mat {
			bottom: 0.4rem;
			height: 4rem;
		}
		.sn-basin {
			margin-top: 2.2rem;
			transform: none;
		}
		.sn-faucet {
			width: 6.8rem;
			height: 3.8rem;
			transform: scale(0.9);
			transform-origin: bottom center;
			margin-bottom: -0.3rem;
		}
		.sn-sink {
			width: 15.2rem;
			height: 5.2rem;
		}
		.sn-hand {
			width: 2.15rem;
			height: 2.65rem;
		}
		.sn-hands {
			bottom: 0.75rem;
		}
		.sn-track {
			padding: 0.3rem 0.15rem 0.1rem;
			gap: 0.22rem;
			min-height: 4.1rem;
		}
		.sn-done-item {
			width: 2.72rem;
			padding: 0.14rem 0.08rem 0.12rem;
			gap: 0.02rem;
			border-radius: 0.7rem;
		}
		.sn-done-art {
			width: 2rem;
			height: 2rem;
		}
		.sn-done-word {
			font-size: 0.52rem;
		}
		.sn-tray,
		.wl-plate {
			padding: 0.5rem 0.4rem;
			gap: 0.4rem;
		}
		.sn-tray .sn-card,
		.wl-plate .wl-card {
			width: 4.05rem;
			padding: 0.26rem 0.2rem 0.22rem;
			font-size: 0.68rem;
		}
		.sn-card-art,
		.wl-card-art {
			width: 2.9rem;
			height: 2.9rem;
		}

		/* B mobile */
		.sp-beads {
			padding: 0.28rem 0.5rem;
		}
		.sp-bead {
			width: 1.95rem;
			height: 1.95rem;
			margin-left: 0.68rem;
			font-size: 0.72rem;
		}
		.sp-bead + .sp-bead::before {
			width: 0.68rem;
		}
		.sp-mini {
			width: 1.55rem;
			height: 1.55rem;
		}
		.sp-stage {
			min-height: 26rem;
			padding: 1rem 0.5rem 0.7rem;
		}
		.sp-arch {
			width: 8.2rem;
			height: 9.6rem;
			top: 0.7rem;
			border-width: 0.34rem;
		}
		.sp-arch-shine {
			left: 0.8rem;
			top: 0.7rem;
			width: 1.2rem;
			height: 4.4rem;
		}
		.sp-shelf {
			right: 0.45rem;
			top: 2.5rem;
			width: 6.4rem;
			transform: scale(0.8);
			transform-origin: right top;
		}
		.sp-steam.s1 {
			left: 5%;
			top: 48%;
		}
		.sp-steam.s2 {
			right: 4%;
			top: 42%;
		}
		.sp-steam.s3 {
			right: 20%;
			top: 34%;
		}
		.sp-basin {
			margin-top: 3.7rem;
		}
		.sp-faucet {
			width: 6.6rem;
			height: 3.6rem;
		}
		.sp-spout {
			width: 4.2rem;
			height: 2.7rem;
			border-width: 0.4rem;
		}
		.sp-handle {
			width: 1.2rem;
			height: 0.86rem;
		}
		.sp-pedestal {
			top: 7.2rem;
			width: 6.2rem;
			height: 2.7rem;
		}
		.sp-sink {
			width: 14.8rem;
			height: 4.95rem;
		}
		.sp-hand {
			width: 2.1rem;
			height: 2.6rem;
		}
		.sp-hands {
			bottom: 0.68rem;
		}
		.sp-towel {
			padding: 0.5rem 0.45rem 0.55rem;
			gap: 0.35rem 0.45rem;
		}
		.sp-sticker {
			width: 4.15rem;
			font-size: 0.68rem;
		}
		.sp-sticker-art {
			width: 3.6rem;
			height: 3.6rem;
		}
		.sp-word {
			padding: 0.08rem 0.38rem;
		}

		/* C mobile */
		.wl-helper {
			font-size: 0.76rem;
			margin-bottom: 0.45rem;
		}
		.wl-stage {
			min-height: 27rem;
			padding: 0.9rem 0.4rem 0.75rem;
		}
		.wl-window {
			left: 0.45rem;
			top: 0.6rem;
			width: 3.2rem;
			height: 3.8rem;
			border-width: 0.3rem;
		}
		.wl-sun {
			right: 0.25rem;
			top: 0.3rem;
			width: 0.9rem;
			height: 0.9rem;
		}
		.wl-cloud.c1 {
			left: 0.15rem;
			top: 1.4rem;
			width: 1.1rem;
			height: 0.5rem;
		}
		.wl-cloud.c2 {
			left: 1rem;
			top: 2.2rem;
			width: 0.85rem;
			height: 0.42rem;
		}
		.wl-frame::after {
			left: -1.7rem;
			width: 3.6rem;
		}
		.wl-hanging {
			right: 0.55rem;
			top: 0.4rem;
			transform: scale(0.78);
			transform-origin: top right;
		}
		.wl-shelf {
			right: 0.45rem;
			top: 5.1rem;
			transform: scale(0.78);
			transform-origin: right top;
		}
		.wl-line {
			gap: 0.26rem;
			margin-top: 1.05rem;
			padding-top: 0.42rem;
		}
		.wl-spot {
			width: 2.68rem;
			min-height: 3.55rem;
			padding: 0.48rem 0.08rem 0.12rem;
			border-radius: 0.42rem 0.42rem 0.62rem 0.62rem;
		}
		.wl-peg {
			width: 0.4rem;
			height: 0.78rem;
			top: -0.42rem;
		}
		.wl-spot-num {
			top: 0.2rem;
			left: 0.22rem;
			font-size: 0.56rem;
		}
		.wl-spot-q {
			font-size: 1.1rem;
		}
		.wl-spot-art {
			width: 2.05rem;
			height: 2.05rem;
		}
		.wl-basin {
			margin-top: 1rem;
			transform: none;
		}
		.wl-faucet {
			width: 6.6rem;
			height: 3.6rem;
		}
		.wl-spout {
			width: 4.1rem;
			height: 2.7rem;
			border-width: 0.42rem;
		}
		.wl-handle {
			width: 1.2rem;
			height: 0.86rem;
		}
		.wl-sink {
			width: 14.9rem;
			height: 4.95rem;
		}
		.wl-hand {
			width: 2.1rem;
			height: 2.6rem;
		}
		.wl-hands {
			bottom: 0.68rem;
		}
		.wl-plate {
			padding: 0.55rem 0.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.sn-pip,
		.sn-sink,
		.sn-card,
		.sn-done-item,
		.wl-helper,
		.wl-sink,
		.wl-card,
		.wl-spot,
		.sp-bead,
		.sp-sticker,
		.sp-sink {
			transition: none;
		}
		.fx-bit,
		.sn-spark,
		.sn-bub,
		.sn-cloud,
		.sn-duck,
		.sn-done-item.good,
		.sn-card.wrong,
		.sp-spark,
		.sp-bub,
		.sp-steam,
		.sp-flame,
		.sp-sticker.wrong .sp-sticker-art,
		.sp-mini,
		.sp-fly,
		.wl-spark,
		.wl-bub,
		.wl-cloud,
		.wl-hleaf,
		.wl-spot.next,
		.wl-spot.good,
		.wl-card.wrong,
		.wl-card.picked,
		.wl-sink.ready,
		.wl-fly {
			animation: none;
		}
		.sn-burst,
		.sp-burst,
		.wl-burst,
		.sp-fly,
		.wl-fly {
			display: none;
		}
		.sn-ghost,
		.wl-ghost {
			transform: translate(-50%, -50%);
		}
		.wl-sink.ready {
			transform: none;
		}
		.wl-card.picked {
			transform: none;
		}
	}
</style>
