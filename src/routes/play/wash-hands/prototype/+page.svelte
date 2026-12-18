<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Wash your hands redesign, round 1 (mechanics).
	 * Three genuinely different mechanics for "Tap the steps in the right order.":
	 *   A Sudsy sink  — tap or drag the next step card onto the sink; the sink acts it out.
	 *   B Bubble pop  — tap the floating step bubbles in order; popped steps fill a bead trail.
	 *   C Step poster — drag or tap shuffled step cards into the numbered poster slots, left to right.
	 * All three run the same four demo boards mirroring the 3 → 4 → 5 → 6 step ladder
	 * (Level 1, 3, 6, 10). Temporary legacy StepArt SVGs; realistic 3D film `wash.step.*`
	 * stickers are generated for the iteration round. Never merged.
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
		type PrototypeMechanicKey
	} from '#lib/wash-hands-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import StepArt from '#lib/components/StepArt.svelte';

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
	const aTimers = makeTimers();
	const bTimers = makeTimers();
	const cTimers = makeTimers();

	// ── A — Sudsy sink (tap or drag the next step card onto the sink) ────────
	let aBoard = $state(0);
	let aPlaced = $state(0);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aRight = $state<StepId | null>(null);
	let aWrong = $state<StepId | null>(null);
	let aMisses = $state(0);
	let aDragActive = $state(false);
	let aDragStep = $state<StepId | null>(null);
	let aHoverSink = $state(false);
	let aGhost = $state<{ x: number; y: number } | null>(null);
	let aPointerId = -1;
	let aStartX = 0;
	let aStartY = 0;
	let aMoved = false;
	let aSuppressClick = false;

	const aCurrent = $derived(DEMO_BOARDS[aBoard] ?? DEMO_BOARDS[0]);
	const aSteps = $derived(aCurrent.steps);
	const aDeck = $derived(aCurrent.deck);
	const aShown = $derived([
		...aSteps.slice(0, aPlaced),
		...(aFeedback === 'correct' && aRight !== null ? [aRight] : [])
	]);
	const aRemaining = $derived(aDeck.filter((step) => !aShown.includes(step)));
	const aExpected = $derived(aSteps[aPlaced] ?? null);

	function aResetDrag(): void {
		aPointerId = -1;
		aMoved = false;
		aDragActive = false;
		aDragStep = null;
		aHoverSink = false;
		aGhost = null;
	}
	function aStart(): void {
		aTimers.clear();
		aBoard = 0;
		aPlaced = 0;
		aDone = false;
		aFeedback = null;
		aRight = null;
		aWrong = null;
		aMisses = 0;
		aResetDrag();
		aSuppressClick = false;
	}
	function aAnswer(step: StepId): void {
		if (aDone || aFeedback !== null) return;
		if (step === aExpected) {
			aWrong = null;
			aRight = step;
			aFeedback = 'correct';
			const snapshotBoard = aBoard;
			const snapshotSteps = aSteps;
			aTimers.later(ADVANCE_MS, () => {
				if (aBoard !== snapshotBoard || aDone) return;
				const nextPlaced = aPlaced + 1;
				aFeedback = null;
				aRight = null;
				aPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						aDone = true;
					} else {
						aBoard = snapshotBoard + 1;
						aPlaced = 0;
					}
				}
			});
		} else {
			aRight = null;
			aWrong = step;
			aFeedback = 'wrong';
			aMisses += 1;
			aTimers.later(WRONG_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}
	function aCardDown(step: StepId, event: PointerEvent): void {
		if (iteration !== 'A' || aDone || aFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		aPointerId = event.pointerId;
		aStartX = event.clientX;
		aStartY = event.clientY;
		aMoved = false;
		aDragActive = false;
		aDragStep = step;
		aHoverSink = false;
		aGhost = null;
		aSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function aPointerMove(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		if (!aMoved) {
			if (Math.hypot(event.clientX - aStartX, event.clientY - aStartY) < 8) return;
			aMoved = true;
			aDragActive = true;
		}
		aGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		aHoverSink = !!under?.closest?.('.sk-sink');
	}
	function aPointerUp(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		const moved = aMoved;
		const over = aHoverSink;
		const step = aDragStep;
		aResetDrag();
		if (moved) {
			aSuppressClick = true;
			if (over && step) aAnswer(step);
		}
	}
	function aPointerCancel(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		aResetDrag();
	}
	function aCardClick(step: StepId): void {
		if (aSuppressClick) {
			aSuppressClick = false;
			return;
		}
		aAnswer(step);
	}

	// ── B — Bubble pop (tap floating step bubbles in order) ──────────────────
	let bBoard = $state(0);
	let bPlaced = $state(0);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bRight = $state<StepId | null>(null);
	let bWrong = $state<StepId | null>(null);
	let bMisses = $state(0);

	const bCurrent = $derived(DEMO_BOARDS[bBoard] ?? DEMO_BOARDS[0]);
	const bSteps = $derived(bCurrent.steps);
	const bDeck = $derived(bCurrent.deck);
	const bPlacedSteps = $derived(bSteps.slice(0, bPlaced));
	const bRemaining = $derived(bDeck.filter((step) => !bPlacedSteps.includes(step)));
	const bExpected = $derived(bSteps[bPlaced] ?? null);

	function bStart(): void {
		bTimers.clear();
		bBoard = 0;
		bPlaced = 0;
		bDone = false;
		bFeedback = null;
		bRight = null;
		bWrong = null;
		bMisses = 0;
	}
	function bAnswer(step: StepId): void {
		if (bDone || bFeedback !== null) return;
		if (step === bExpected) {
			bWrong = null;
			bRight = step;
			bFeedback = 'correct';
			const snapshotBoard = bBoard;
			const snapshotSteps = bSteps;
			bTimers.later(ADVANCE_MS, () => {
				if (bBoard !== snapshotBoard || bDone) return;
				const nextPlaced = bPlaced + 1;
				bFeedback = null;
				bRight = null;
				bPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						bDone = true;
					} else {
						bBoard = snapshotBoard + 1;
						bPlaced = 0;
					}
				}
			});
		} else {
			bRight = null;
			bWrong = step;
			bFeedback = 'wrong';
			bMisses += 1;
			bTimers.later(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Step poster (drag or tap cards into the numbered slots) ──────────
	let cBoard = $state(0);
	let cPlaced = $state(0);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cRight = $state<StepId | null>(null);
	let cWrong = $state<StepId | null>(null);
	let cMisses = $state(0);
	let cDragActive = $state(false);
	let cDragStep = $state<StepId | null>(null);
	let cHoverSlot = $state(false);
	let cGhost = $state<{ x: number; y: number } | null>(null);
	let cPointerId = -1;
	let cStartX = 0;
	let cStartY = 0;
	let cMoved = false;
	let cSuppressClick = false;

	const cCurrent = $derived(DEMO_BOARDS[cBoard] ?? DEMO_BOARDS[0]);
	const cSteps = $derived(cCurrent.steps);
	const cDeck = $derived(cCurrent.deck);
	const cShown = $derived([
		...cSteps.slice(0, cPlaced),
		...(cFeedback === 'correct' && cRight !== null ? [cRight] : [])
	]);
	const cRemaining = $derived(cDeck.filter((step) => !cShown.includes(step)));
	const cExpected = $derived(cSteps[cPlaced] ?? null);

	function cResetDrag(): void {
		cPointerId = -1;
		cMoved = false;
		cDragActive = false;
		cDragStep = null;
		cHoverSlot = false;
		cGhost = null;
	}
	function cStart(): void {
		cTimers.clear();
		cBoard = 0;
		cPlaced = 0;
		cDone = false;
		cFeedback = null;
		cRight = null;
		cWrong = null;
		cMisses = 0;
		cResetDrag();
		cSuppressClick = false;
	}
	function cAnswer(step: StepId): void {
		if (cDone || cFeedback !== null) return;
		if (step === cExpected) {
			cWrong = null;
			cRight = step;
			cFeedback = 'correct';
			const snapshotBoard = cBoard;
			const snapshotSteps = cSteps;
			cTimers.later(ADVANCE_MS, () => {
				if (cBoard !== snapshotBoard || cDone) return;
				const nextPlaced = cPlaced + 1;
				cFeedback = null;
				cRight = null;
				cPlaced = nextPlaced;
				if (nextPlaced >= snapshotSteps.length) {
					if (snapshotBoard + 1 >= DEMO_BOARDS.length) {
						cDone = true;
					} else {
						cBoard = snapshotBoard + 1;
						cPlaced = 0;
					}
				}
			});
		} else {
			cRight = null;
			cWrong = step;
			cFeedback = 'wrong';
			cMisses += 1;
			cTimers.later(WRONG_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}
	function cCardDown(step: StepId, event: PointerEvent): void {
		if (iteration !== 'C' || cDone || cFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		cPointerId = event.pointerId;
		cStartX = event.clientX;
		cStartY = event.clientY;
		cMoved = false;
		cDragActive = false;
		cDragStep = step;
		cHoverSlot = false;
		cGhost = null;
		cSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function cPointerMove(event: PointerEvent): void {
		if (iteration !== 'C' || cPointerId === -1 || event.pointerId !== cPointerId) return;
		if (!cMoved) {
			if (Math.hypot(event.clientX - cStartX, event.clientY - cStartY) < 8) return;
			cMoved = true;
			cDragActive = true;
		}
		cGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		cHoverSlot = !!under?.closest?.('.ws-slot.next');
	}
	function cPointerUp(event: PointerEvent): void {
		if (iteration !== 'C' || cPointerId === -1 || event.pointerId !== cPointerId) return;
		const moved = cMoved;
		const over = cHoverSlot;
		const step = cDragStep;
		cResetDrag();
		if (moved) {
			cSuppressClick = true;
			if (over && step) cAnswer(step);
		}
	}
	function cPointerCancel(event: PointerEvent): void {
		if (iteration !== 'C' || cPointerId === -1 || event.pointerId !== cPointerId) return;
		cResetDrag();
	}
	function cCardClick(step: StepId): void {
		if (cSuppressClick) {
			cSuppressClick = false;
			return;
		}
		cAnswer(step);
	}

	function onPointerMove(event: PointerEvent): void {
		if (iteration === 'A') aPointerMove(event);
		else if (iteration === 'C') cPointerMove(event);
	}
	function onPointerUp(event: PointerEvent): void {
		if (iteration === 'A') aPointerUp(event);
		else if (iteration === 'C') cPointerUp(event);
	}
	function onPointerCancel(event: PointerEvent): void {
		if (iteration === 'A') aPointerCancel(event);
		else if (iteration === 'C') cPointerCancel(event);
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') aStart();
			else if (key === 'B') bStart();
			else cStart();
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
		if (iteration === 'A') aStart();
		else if (iteration === 'B') bStart();
		else cStart();
	}

	onDestroy(() => {
		aTimers.clear();
		bTimers.clear();
		cTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			let choice = aRight ? stepLabel(aRight) : aWrong ? stepLabel(aWrong) : '—';
			let result: string = aDone ? 'done' : (aFeedback ?? 'idle');
			if (!aDone && aDragActive) {
				result = 'dragging';
				choice = aHoverSink ? 'drag → sink' : '—';
			}
			return {
				board: aDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${aBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				step: `${aPlaced} / ${aSteps.length}`,
				next: aDone || !aExpected ? '—' : stepLabel(aExpected),
				choice,
				result,
				misses: aMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: bDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				step: `${bPlaced} / ${bSteps.length}`,
				next: bDone || !bExpected ? '—' : stepLabel(bExpected),
				choice: bRight ? stepLabel(bRight) : bWrong ? stepLabel(bWrong) : '—',
				result: bDone ? 'done' : (bFeedback ?? 'idle'),
				misses: bMisses
			};
		}
		let choice = cRight ? stepLabel(cRight) : cWrong ? stepLabel(cWrong) : '—';
		let result: string = cDone ? 'done' : (cFeedback ?? 'idle');
		if (!cDone && cDragActive) {
			result = 'dragging';
			choice = cHoverSlot ? 'drag → slot' : '—';
		}
		return {
			board: cDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			step: `${cPlaced} / ${cSteps.length}`,
			next: cDone || !cExpected ? '—' : stepLabel(cExpected),
			choice,
			result,
			misses: cMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Wash your hands redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.wash_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Wash your hands — 3 mechanics</h1>
		<p>
			Learning goal: <strong>Tap the steps in the right order.</strong> Three genuinely different
			ways to put the six hand-washing steps in order, all over the same four demo boards that
			mirror the level ladder — Board 1 Level 1 / 3 steps / wet → soap → dry, Board 2 Level 3 / 4
			steps / wet → soap → rub → dry, Board 3 Level 6 / 5 steps / wet → soap → fingers → rinse →
			dry, Board 4 Level 10 / 6 steps / wet → soap → rub → fingers → rinse → dry — with the
			localized prompt (<code>wash_hint_first</code>, then <code>wash_prompt</code> “What comes
			next?”) and the six step labels (<code>step_wet|soap|rub|fingers|rinse|dry</code>).
			<strong>A Sudsy sink</strong>
			sets a sunny bathroom sink with kawaii hands; tap or drag the next step card from the tray onto
			the sink and the sink acts the step out (water, soap, rubbing bubbles, finger sparkles, rinse spray,
			fluffy towel). <strong>B Bubble pop</strong>
			floats 3–6 glossy step bubbles in a bubbly sky with a rubber duck; tap the bubbles in order to pop
			them and fill the bead trail. <strong>C Step poster</strong> pins a numbered poster strip with
			3–6 slots above a smiling soap-bar buddy; drag shuffled step cards into the glowing next slot
			(or tap a card) to build the whole sequence left to right. Wrong choices always show coral +
			<code>Try again!</code>
			with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>Yes!</code>, fill a pip/slot/bead and advance after a short hold; done screens have
			Confetti + Play again. Existing legacy <code>StepArt</code>
			SVG step art (<code>wash.step.*</code>) is used here; realistic 3D film stickers for the six
			<code>wash.step.*</code> keys (wet, soap, rub, fingers, rinse, dry) are generated for the iteration
			round once a mechanic is picked. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Wash your hands mechanics">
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
				{#if aDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<button class="btn" type="button" onclick={aStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}</p>
					<h2 class="proto-title">{aPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="sk-pips" aria-hidden="true">
						{#each aSteps as _, index (index)}
							<span class="sk-pip" class:full={index < aPlaced}></span>
						{/each}
					</div>
					<div class="sk-stage" data-feedback={aFeedback ?? ''}>
						<span class="sk-wall" aria-hidden="true"></span>
						<span class="sk-beam" aria-hidden="true"></span>
						<span class="sk-floor" aria-hidden="true"></span>
						<span class="sk-mirror" aria-hidden="true"><i></i></span>
						<span class="sk-shelf" aria-hidden="true">
							<i class="sk-bottle b1"></i><i class="sk-bottle b2"></i><i class="sk-towel"></i>
						</span>
						<div class="sk-basin">
							<div class="sk-faucet" aria-hidden="true">
								<i class="sk-spout"></i>
								<i class="sk-handle l"></i>
								<i class="sk-handle r"></i>
							</div>
							<div
								class="sk-sink"
								class:hot={aDragActive && aHoverSink}
								class:bad={aFeedback === 'wrong'}
								data-drop="sink"
							>
								<span class="sk-hands" aria-hidden="true">
									<i class="sk-hand l"></i><i class="sk-hand r"></i>
								</span>
								<span class="sk-bubbles" aria-hidden="true">
									<i class="sk-bub b1"></i>
									<i class="sk-bub b2"></i>
									<i class="sk-bub b3"></i>
								</span>
								<span class="sk-rim" aria-hidden="true"></span>
							</div>
							{#if aFeedback === 'correct' && aRight}
								<span class="sk-effect eff-{aRight}" data-effect={aRight} aria-hidden="true">
									{#if aRight === 'wet'}
										<i class="sk-bit sk-stream"></i>
										<i class="sk-bit sk-drop d1"></i>
										<i class="sk-bit sk-drop d2"></i>
										<i class="sk-bit sk-drop d3"></i>
									{:else if aRight === 'soap'}
										<i class="sk-bit sk-soapbar"></i>
										<i class="sk-bit sk-foam f1"></i>
										<i class="sk-bit sk-foam f2"></i>
										<i class="sk-bit sk-foam f3"></i>
									{:else if aRight === 'rub'}
										<i class="sk-bit sk-rub-ring"></i>
										<i class="sk-bit sk-rub-dot d1"></i>
										<i class="sk-bit sk-rub-dot d2"></i>
										<i class="sk-bit sk-rub-dot d3"></i>
									{:else if aRight === 'fingers'}
										<i class="sk-bit sk-fs f1"></i>
										<i class="sk-bit sk-fs f2"></i>
										<i class="sk-bit sk-fs f3"></i>
										<i class="sk-bit sk-fs f4"></i>
										<i class="sk-bit sk-fs f5"></i>
									{:else if aRight === 'rinse'}
										<i class="sk-bit sk-spray"></i>
										<i class="sk-bit sk-spray-drop d1"></i>
										<i class="sk-bit sk-spray-drop d2"></i>
										<i class="sk-bit sk-spray-drop d3"></i>
									{:else}
										<i class="sk-bit sk-fluff"></i>
										<i class="sk-bit sk-fuzz f1"></i>
										<i class="sk-bit sk-fuzz f2"></i>
										<i class="sk-bit sk-fuzz f3"></i>
									{/if}
								</span>
								<span class="sk-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="sk-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<ol class="sk-track" aria-label="Steps done">
							{#each aShown as step, index (index)}
								<li
									class="sk-done-item full"
									class:good={aFeedback === 'correct' && index === aShown.length - 1}
								>
									<span class="sk-done-art"><StepArt {step} /></span>
									<span class="sk-done-word">{stepLabel(step)}</span>
								</li>
							{/each}
						</ol>
					</div>
					<p
						class="feedback"
						class:good={aFeedback === 'correct'}
						class:retry={aFeedback === 'wrong'}
						data-feedback={aFeedback ?? ''}
						aria-live="polite"
					>
						{#if aFeedback === 'correct'}{m.correctTap()}{:else if aFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="sk-tray" role="group" aria-label="Step cards">
						{#each aRemaining as step (step)}
							<button
								class="sk-card"
								class:wrong={aFeedback === 'wrong' && aWrong === step}
								class:lifted={aDragActive && aDragStep === step}
								data-step={step}
								type="button"
								disabled={aFeedback !== null}
								aria-label={stepLabel(step)}
								onclick={() => aCardClick(step)}
								onpointerdown={(event) => aCardDown(step, event)}
							>
								<span class="sk-card-art"><StepArt {step} /></span>
								<span class="sk-word">{stepLabel(step)}</span>
							</button>
						{/each}
					</div>
				{/if}
			{:else if iteration === 'B'}
				{#if bDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<button class="btn" type="button" onclick={bStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}</p>
					<h2 class="proto-title">{bPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div class="wb-trail" aria-hidden="true">
						{#each bSteps as step, index (index)}
							<span class="wb-bead" class:full={index < bPlaced}>
								{#if index < bPlaced}
									<span class="wb-mini"><StepArt {step} /></span>
								{:else}
									<span class="wb-bead-n">{index + 1}</span>
								{/if}
							</span>
						{/each}
					</div>
					<div class="wb-stage" data-feedback={bFeedback ?? ''}>
						<span class="wb-glow" aria-hidden="true"></span>
						<span class="wb-dot d1" aria-hidden="true"></span>
						<span class="wb-dot d2" aria-hidden="true"></span>
						<span class="wb-dot d3" aria-hidden="true"></span>
						<span class="wb-dot d4" aria-hidden="true"></span>
						<span class="wb-dot d5" aria-hidden="true"></span>
						<span class="wb-dot d6" aria-hidden="true"></span>
						<span class="wb-dot d7" aria-hidden="true"></span>
						<div class="wb-field">
							{#each bRemaining as step, index (step)}
								<button
									class="wb-bubble"
									class:popped={bFeedback === 'correct' && bRight === step}
									class:wrong={bFeedback === 'wrong' && bWrong === step}
									data-step={step}
									type="button"
									disabled={bFeedback !== null}
									aria-label={stepLabel(step)}
									style={`--d:${index * 0.35}s`}
									onclick={() => bAnswer(step)}
								>
									<span class="wb-orb">
										<span class="wb-shine" aria-hidden="true"></span>
										<span class="wb-orb-art"><StepArt {step} /></span>
										{#if bFeedback === 'correct' && bRight === step}
											<span class="wb-ring" aria-hidden="true"></span>
											<span class="wb-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="wb-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</span>
									<span class="wb-word">{stepLabel(step)}</span>
								</button>
							{/each}
						</div>
						<span class="wb-band" aria-hidden="true"></span>
						<span class="wb-foam" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="wb-duck" aria-hidden="true">
							<i class="wb-duck-body"></i>
							<i class="wb-duck-head"></i>
							<i class="wb-duck-beak"></i>
							<i class="wb-duck-eye"></i>
						</span>
					</div>
					<p
						class="feedback"
						class:good={bFeedback === 'correct'}
						class:retry={bFeedback === 'wrong'}
						data-feedback={bFeedback ?? ''}
						aria-live="polite"
					>
						{#if bFeedback === 'correct'}{m.correctTap()}{:else if bFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if cDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<button class="btn" type="button" onclick={cStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}</p>
					<h2 class="proto-title">{cPlaced === 0 ? m.wash_hint_first() : m.wash_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<div class="ws-stage" data-feedback={cFeedback ?? ''}>
						<span class="ws-dots" aria-hidden="true"></span>
						<span class="ws-beam" aria-hidden="true"></span>
						<div class="ws-poster">
							<i class="ws-tape t1" aria-hidden="true"></i>
							<i class="ws-tape t2" aria-hidden="true"></i>
							<i class="ws-tape t3" aria-hidden="true"></i>
							<i class="ws-tape t4" aria-hidden="true"></i>
							<div class="ws-slots" data-count={cSteps.length}>
								{#each cSteps as step, index (index)}
									{@const shown =
										index < cPlaced ||
										(index === cPlaced && cFeedback === 'correct' && cRight !== null)}
									<div
										class="ws-slot"
										class:next={index === cPlaced && cFeedback === null}
										class:hot={index === cPlaced && cDragActive && cHoverSlot}
										class:full={shown}
										class:good={index === cPlaced && cFeedback === 'correct'}
										class:wrong={index === cPlaced && cFeedback === 'wrong'}
										data-slot={index}
									>
										<span class="ws-slot-num">{index + 1}</span>
										{#if shown}
											<span class="ws-check" aria-hidden="true">✓</span>
											<span class="ws-slot-art"><StepArt {step} /></span>
											<span class="ws-slot-word">{stepLabel(step)}</span>
										{:else}
											<span class="ws-slot-q" aria-hidden="true">?</span>
										{/if}
									</div>
								{/each}
							</div>
							{#if cFeedback === 'correct' && cRight !== null}
								<span class="ws-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="ws-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<div class="ws-shelf" aria-hidden="true">
							<span class="ws-soap">
								<i class="ws-soap-eye l"></i>
								<i class="ws-soap-eye r"></i>
								<i class="ws-soap-smile"></i>
								<i class="ws-soap-shine"></i>
							</span>
							<span class="ws-foam"><i></i><i></i><i></i></span>
						</div>
					</div>
					<p
						class="feedback"
						class:good={cFeedback === 'correct'}
						class:retry={cFeedback === 'wrong'}
						data-feedback={cFeedback ?? ''}
						aria-live="polite"
					>
						{#if cFeedback === 'correct'}{m.correctTap()}{:else if cFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="ws-crate" role="group" aria-label="Step cards">
						{#each cRemaining as step (step)}
							<button
								class="ws-card"
								class:wrong={cFeedback === 'wrong' && cWrong === step}
								class:lifted={cDragActive && cDragStep === step}
								data-step={step}
								type="button"
								disabled={cFeedback !== null}
								aria-label={stepLabel(step)}
								onclick={() => cCardClick(step)}
								onpointerdown={(event) => cCardDown(step, event)}
							>
								<span class="ws-card-art"><StepArt {step} /></span>
								<span class="ws-word">{stepLabel(step)}</span>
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
				6 legacy <code>wash.step.*</code> SVG placeholders — realistic 3D film stickers are generated
				for the iteration round
			</small>
		</h2>
		<div class="cue-grid">
			{#each ALL_STEPS as step (step)}
				<figure class="cue-item" data-step={step}>
					<span class="cue-art"><StepArt {step} /></span>
					<figcaption><code>{stepArtKey(step)}</code><small>legacy now</small></figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && aGhost && aDragActive && aDragStep}
	<span class="sk-ghost" style={`left:${aGhost.x}px; top:${aGhost.y}px;`} aria-hidden="true">
		<span class="sk-ghost-art"><StepArt step={aDragStep} /></span>
		<span class="sk-word">{stepLabel(aDragStep)}</span>
	</span>
{/if}

{#if iteration === 'C' && cGhost && cDragActive && cDragStep}
	<span class="ws-ghost" style={`left:${cGhost.x}px; top:${cGhost.y}px;`} aria-hidden="true">
		<span class="ws-ghost-art"><StepArt step={cDragStep} /></span>
		<span class="ws-word">{stepLabel(cDragStep)}</span>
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
		padding: 1.3rem 0.5rem 1rem;
	}

	.proto-done-mark {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		margin: 0 auto 0.5rem;
		border-radius: 999px;
		background: #e5f6e3;
		color: #3f8f42;
		font-size: 1.6rem;
		font-weight: 800;
		border: 2px solid #8bd08d;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.8rem;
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
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
	}

	.cue-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.68rem;
		text-align: center;
	}

	.cue-item figcaption small {
		color: var(--ink-soft);
		font-size: 0.62rem;
	}

	/* ── Shared step cards & ghost ─────────────────────────────────────────── */
	.sk-card,
	.ws-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		padding: 0.3rem 0.28rem 0.25rem;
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

	.sk-card:hover:not(:disabled),
	.ws-card:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #d9a75e;
	}

	.sk-card:disabled,
	.ws-card:disabled {
		cursor: default;
	}

	.sk-card:focus-visible,
	.ws-card:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.sk-card.lifted,
	.ws-card.lifted {
		opacity: 0.35;
		transform: scale(0.95);
	}

	.sk-card.wrong,
	.ws-card.wrong {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: wash-card-shake 420ms ease;
	}

	.sk-card-art,
	.ws-card-art {
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
	}

	.sk-card-art :global(svg),
	.ws-card-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.sk-ghost,
	.ws-ghost {
		position: fixed;
		z-index: 95;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		width: 4.4rem;
		padding: 0.35rem 0.3rem 0.25rem;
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

	.sk-ghost-art,
	.ws-ghost-art {
		display: grid;
		place-items: center;
		width: 2.7rem;
		height: 2.7rem;
	}

	.sk-ghost-art :global(svg),
	.ws-ghost-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.sk-word,
	.ws-word {
		display: block;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* ── A — Sudsy sink ────────────────────────────────────────────────────── */
	.sk-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.15rem auto 0.6rem;
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: #f2fbff;
		border: 1.5px dashed #a9d8ea;
	}

	.sk-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px dashed #a9d8ea;
		background: #ffffff;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.sk-pip.full {
		background: #8fd3e8;
		border: 2px solid #4fa8c9;
		box-shadow: 0 0.12rem 0 rgba(40, 95, 120, 0.24);
		transform: scale(1.06);
	}

	.sk-pip.full::before {
		content: '✓';
		color: #1f5c73;
		font-size: 0.85rem;
		font-weight: 900;
	}

	.sk-stage {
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
		background: #f3fbff;
	}

	.sk-wall {
		position: absolute;
		inset: 0 0 21% 0;
		background:
			linear-gradient(rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.2rem 2.4rem,
			linear-gradient(90deg, rgba(255, 255, 255, 0.55) 2px, transparent 2px) 0 0 / 3.2rem 2.4rem,
			linear-gradient(180deg, #e8f7fb 0%, #d9f1f8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.sk-beam {
		position: absolute;
		top: -15%;
		right: 2%;
		width: 44%;
		height: 105%;
		background: linear-gradient(125deg, rgba(255, 250, 214, 0.7), transparent 64%);
		transform: rotate(14deg);
		pointer-events: none;
		z-index: 0;
	}

	.sk-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 21%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 110, 60, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f4deba, #e5c48f);
		box-shadow: inset 0 0.18rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.sk-mirror {
		position: absolute;
		left: 1.1rem;
		top: 1rem;
		width: 4.4rem;
		height: 4.4rem;
		border-radius: 50%;
		border: 0.42rem solid #c98f4e;
		background: radial-gradient(circle at 36% 30%, #ffffff 0 18%, #d6eff8 42%, #b7dfee 100%);
		box-shadow:
			inset 0 0 0 2px #f3d9b0,
			0 0.25rem 0.5rem rgba(60, 95, 110, 0.2);
		box-sizing: border-box;
		pointer-events: none;
		z-index: 1;
	}

	.sk-mirror i {
		position: absolute;
		left: 0.7rem;
		top: 0.65rem;
		width: 1.1rem;
		height: 0.55rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		transform: rotate(-32deg);
	}

	.sk-shelf {
		position: absolute;
		right: 1rem;
		top: 2.9rem;
		width: 6.4rem;
		height: 0.5rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.sk-bottle {
		position: absolute;
		bottom: 0.42rem;
		width: 1.1rem;
		height: 2.15rem;
		border-radius: 0.35rem 0.35rem 0.25rem 0.25rem;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.sk-bottle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.6rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0.16rem 0.16rem 0 0;
		background: #f7f3e8;
		border: 1px solid #d8cdb8;
		box-sizing: border-box;
	}

	.sk-bottle.b1 {
		left: 0.55rem;
		background: linear-gradient(#9fe0d8, #5fbfb4);
	}

	.sk-bottle.b2 {
		left: 2rem;
		height: 1.8rem;
		background: linear-gradient(#f6c3d6, #e58fae);
	}

	.sk-towel {
		position: absolute;
		right: 0.6rem;
		bottom: 0.42rem;
		width: 2.3rem;
		height: 1.55rem;
		border-radius: 0.35rem;
		background:
			linear-gradient(180deg, transparent 0 40%, rgba(255, 255, 255, 0.7) 40% 52%, transparent 52%),
			linear-gradient(#ffe28a, #f4c652);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.sk-basin {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2.6rem;
		transform: scale(1.12);
		transform-origin: center center;
	}

	.sk-faucet {
		position: relative;
		width: 8.4rem;
		height: 4.6rem;
	}

	.sk-spout {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 5.4rem;
		height: 3.4rem;
		transform: translateX(-50%);
		border: 0.52rem solid #b9c6ce;
		border-bottom: 0;
		border-radius: 2.6rem 2.6rem 0 0;
		box-sizing: border-box;
		background: transparent;
		box-shadow: inset 0 0.15rem 0 #eef5f8;
	}

	.sk-spout::after {
		content: '';
		position: absolute;
		right: -0.28rem;
		bottom: -0.86rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#d7e2e8, #9fb0bb);
		box-shadow: inset 0 0.14rem 0 #f4fafd;
	}

	.sk-handle {
		position: absolute;
		bottom: 0.15rem;
		width: 1.55rem;
		height: 1.05rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(#d7e2e8, #a2b3be);
		box-shadow: inset 0 0.14rem 0 #f4fafd;
	}

	.sk-handle.l {
		left: 0.2rem;
	}

	.sk-handle.r {
		right: 0.2rem;
	}

	.sk-sink {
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

	.sk-sink.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.36),
			0 0.4rem 0 #c58a3c,
			0 0.7rem 1rem rgba(150, 100, 30, 0.26);
	}

	.sk-sink.bad {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b95a52;
	}

	.sk-hands {
		position: absolute;
		left: 50%;
		bottom: 0.85rem;
		display: flex;
		gap: 0.55rem;
		transform: translateX(-50%);
		z-index: 1;
	}

	.sk-hand {
		display: block;
		width: 2.55rem;
		height: 3.1rem;
		border-radius: 46% 46% 42% 42% / 52% 52% 40% 40%;
		border: 2px solid #e9b89f;
		background: linear-gradient(180deg, #fff0e2, #ffdfc8);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
		box-sizing: border-box;
	}

	.sk-hand.l {
		transform: rotate(-10deg);
	}

	.sk-hand.r {
		transform: rotate(10deg);
	}

	.sk-hand::before {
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

	.sk-hand {
		position: relative;
	}

	.sk-hand.l::before {
		left: -0.38rem;
		transform: rotate(-24deg);
	}

	.sk-hand.r::before {
		right: -0.38rem;
		transform: rotate(24deg);
	}

	.sk-bubbles {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.sk-bub {
		position: absolute;
		display: block;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: sk-bub-bob 3.2s ease-in-out infinite;
	}

	.sk-bub.b1 {
		left: 2.6rem;
		bottom: 1.15rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sk-bub.b2 {
		left: 4rem;
		bottom: 1.55rem;
		width: 0.66rem;
		height: 0.66rem;
		animation-delay: 0.6s;
	}

	.sk-bub.b3 {
		right: 2.4rem;
		bottom: 1.3rem;
		width: 0.82rem;
		height: 0.82rem;
		animation-delay: 1.1s;
	}

	.sk-rim {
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

	.sk-effect {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 5;
		pointer-events: none;
	}

	.sk-bit {
		position: absolute;
		display: block;
	}

	/* wet: water stream + drops from the spout */
	.sk-stream {
		left: -0.22rem;
		top: -3.7rem;
		width: 0.45rem;
		height: 4.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(126, 200, 240, 0.9), rgba(126, 200, 240, 0.35));
		animation: sk-stream 700ms ease-in-out infinite;
	}

	.sk-drop {
		top: -0.4rem;
		width: 0.55rem;
		height: 0.75rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: #6ec1ea;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.7);
		animation: sk-fall 720ms ease-in infinite;
	}

	.sk-drop.d1 {
		left: -1.6rem;
		animation-delay: 60ms;
	}

	.sk-drop.d2 {
		left: 0.1rem;
		animation-delay: 180ms;
	}

	.sk-drop.d3 {
		left: 1.5rem;
		animation-delay: 300ms;
	}

	/* soap: a little soap bar + rising foam */
	.sk-soapbar {
		left: -1.35rem;
		top: -0.35rem;
		width: 2.7rem;
		height: 1.55rem;
		border-radius: 0.65rem;
		border: 2px solid #dba92e;
		background: linear-gradient(180deg, #ffe686, #f5c84c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		animation: sk-soap-in 520ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.sk-foam {
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		border: 2px solid #b6e0f2;
		box-shadow: 0 0.14rem 0.3rem rgba(80, 140, 175, 0.2);
		animation: sk-bubble-rise 760ms ease-out infinite;
	}

	.sk-foam.f1 {
		left: -1.1rem;
		top: -1.5rem;
		width: 1.2rem;
		height: 1.2rem;
	}

	.sk-foam.f2 {
		left: 0.25rem;
		top: -2.2rem;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: 140ms;
	}

	.sk-foam.f3 {
		left: 1rem;
		top: -1.2rem;
		width: 1.05rem;
		height: 1.05rem;
		animation-delay: 260ms;
	}

	/* rub: concentric scrub ring + bubbles */
	.sk-rub-ring {
		left: -3.1rem;
		top: -3rem;
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 50%;
		border: 0.42rem dashed #7ec8e8;
		opacity: 0.85;
		animation: sk-rub-spin 1.1s linear infinite;
	}

	.sk-rub-dot {
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 40%, #d7f0fb 100%);
		animation: sk-rub-pop 700ms ease-in-out infinite;
	}

	.sk-rub-dot.d1 {
		left: -3.6rem;
		top: -1.6rem;
	}

	.sk-rub-dot.d2 {
		left: 2.7rem;
		top: -2.3rem;
		animation-delay: 160ms;
	}

	.sk-rub-dot.d3 {
		left: 1.6rem;
		top: 2.2rem;
		animation-delay: 300ms;
	}

	/* fingers: sparkly stars around the hands */
	.sk-fs {
		width: 0.8rem;
		height: 0.8rem;
		background: #ffd66e;
		clip-path: polygon(50% 0, 61% 38%, 100% 50%, 61% 62%, 50% 100%, 39% 62%, 0 50%, 39% 38%);
		animation: sk-twinkle 700ms ease-in-out infinite;
	}

	.sk-fs.f1 {
		left: -3.4rem;
		top: -2.6rem;
	}

	.sk-fs.f2 {
		left: 2.6rem;
		top: -2.9rem;
		animation-delay: 120ms;
	}

	.sk-fs.f3 {
		left: -2.2rem;
		top: 0.9rem;
		animation-delay: 220ms;
	}

	.sk-fs.f4 {
		left: 1.3rem;
		top: 0.8rem;
		animation-delay: 320ms;
	}

	.sk-fs.f5 {
		left: 0.2rem;
		top: -3.4rem;
		animation-delay: 420ms;
	}

	/* rinse: shower spray + drops */
	.sk-spray {
		left: -0.28rem;
		top: -3.6rem;
		width: 0.56rem;
		height: 4.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(125, 206, 246, 0.95), rgba(125, 206, 246, 0.25));
		animation: sk-stream 560ms ease-in-out infinite;
	}

	.sk-spray-drop {
		width: 0.48rem;
		height: 0.48rem;
		border-radius: 50%;
		background: #66bde9;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.65);
		animation: sk-spray 680ms ease-out infinite;
	}

	.sk-spray-drop.d1 {
		left: -1.9rem;
		top: -2.9rem;
		--sx: -0.9rem;
		animation-delay: 40ms;
	}

	.sk-spray-drop.d2 {
		left: 1.4rem;
		top: -2.9rem;
		--sx: 0.9rem;
		animation-delay: 170ms;
	}

	.sk-spray-drop.d3 {
		left: -0.24rem;
		top: -0.4rem;
		animation-delay: 280ms;
	}

	/* dry: fluffy towel + soft tufts */
	.sk-fluff {
		left: -1.7rem;
		top: -1.7rem;
		width: 3.4rem;
		height: 2.5rem;
		border-radius: 0.9rem 0.9rem 1.1rem 1.1rem;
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
		animation: sk-fluff 820ms ease-in-out infinite;
	}

	.sk-fuzz {
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #ffe6f0;
		border: 2px solid #f2a8bd;
		animation: sk-fuzz 760ms ease-out infinite;
	}

	.sk-fuzz.f1 {
		left: -2.6rem;
		top: -2.4rem;
	}

	.sk-fuzz.f2 {
		left: 2.1rem;
		top: -2.6rem;
		animation-delay: 160ms;
	}

	.sk-fuzz.f3 {
		left: 0.2rem;
		top: 1.6rem;
		animation-delay: 300ms;
	}

	.sk-burst,
	.ws-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.sk-spark,
	.ws-spark {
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

	.sk-spark:nth-child(even),
	.ws-spark:nth-child(even) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.sk-spark:nth-child(3n),
	.ws-spark:nth-child(3n) {
		background: #ff9f8a;
		box-shadow: 0 0 0 2px #ffe1da;
	}

	.sk-track {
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
		min-height: 4.3rem;
		box-sizing: border-box;
	}

	.sk-done-item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		width: 4.2rem;
		padding: 0.18rem 0.15rem 0.15rem;
		border-radius: 0.85rem;
		border: 2px solid #a9d8ea;
		background: #fffdf7;
		box-shadow: 0 0.16rem 0 rgba(60, 110, 130, 0.18);
		box-sizing: border-box;
	}

	.sk-done-item.good {
		border-color: #4f9f4a;
		background: #f2fbf0;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.sk-done-art {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
	}

	.sk-done-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.sk-done-word {
		font-size: 0.6rem;
		font-weight: 800;
		color: #3d5a66;
		line-height: 1.1;
		white-space: nowrap;
	}

	.sk-tray {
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

	.sk-tray .sk-card {
		width: 4.7rem;
	}

	/* ── B — Bubble pop ────────────────────────────────────────────────────── */
	.wb-trail {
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
		border: 1.5px dashed #a9d4ec;
		box-sizing: border-box;
	}

	.wb-bead {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		margin-left: 0.9rem;
		border-radius: 50%;
		border: 2px dashed #a9d4ec;
		background: #f2fbff;
		color: #5d8aa6;
		font-size: 0.8rem;
		font-weight: 800;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.wb-bead:first-child {
		margin-left: 0;
	}

	.wb-bead + .wb-bead::before {
		content: '';
		position: absolute;
		right: 100%;
		top: 50%;
		width: 0.9rem;
		height: 2px;
		background: repeating-linear-gradient(90deg, #9fd2ea 0 4px, transparent 4px 7px);
	}

	.wb-bead.full {
		background: #e9f8e6;
		border: 2px solid #6fbf73;
		box-shadow: 0 0.12rem 0 rgba(60, 120, 60, 0.22);
	}

	.wb-mini {
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.wb-mini :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.wb-stage {
		position: relative;
		min-height: 29rem;
		padding: 1.5rem 1rem 5.8rem;
		border-radius: 1.35rem;
		border: 1px solid #b9d9ee;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		background: linear-gradient(180deg, #dff4ff 0%, #cfeaff 38%, #e8dcff 68%, #fff0f7 100%);
	}

	.wb-glow {
		position: absolute;
		left: 50%;
		top: 38%;
		width: 28rem;
		height: 20rem;
		transform: translate(-50%, -50%);
		background: radial-gradient(ellipse at center, rgba(255, 255, 255, 0.7), transparent 68%);
		pointer-events: none;
		z-index: 0;
	}

	.wb-dot {
		position: absolute;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.8);
		background: radial-gradient(
			circle at 34% 28%,
			rgba(255, 255, 255, 0.9) 0 16%,
			rgba(190, 230, 255, 0.35) 42%,
			rgba(210, 190, 255, 0.3) 100%
		);
		pointer-events: none;
		z-index: 0;
		animation: wb-float 4.4s ease-in-out infinite;
	}

	.wb-dot.d1 {
		left: 7%;
		top: 22%;
		width: 2.2rem;
		height: 2.2rem;
	}

	.wb-dot.d2 {
		left: 14%;
		top: 62%;
		width: 1.2rem;
		height: 1.2rem;
		animation-delay: 0.7s;
	}

	.wb-dot.d3 {
		right: 8%;
		top: 18%;
		width: 1.6rem;
		height: 1.6rem;
		animation-delay: 1.1s;
	}

	.wb-dot.d4 {
		right: 12%;
		top: 56%;
		width: 2.4rem;
		height: 2.4rem;
		animation-delay: 0.4s;
	}

	.wb-dot.d5 {
		left: 44%;
		top: 7%;
		width: 1.05rem;
		height: 1.05rem;
		animation-delay: 1.6s;
	}

	.wb-dot.d6 {
		left: 5%;
		top: 42%;
		width: 0.8rem;
		height: 0.8rem;
		animation-delay: 2s;
	}

	.wb-dot.d7 {
		right: 4%;
		top: 38%;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: 1.3s;
	}

	.wb-field {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.7rem 2rem;
		max-width: 35rem;
	}

	.wb-bubble {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		width: 6.4rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: #33566b;
		cursor: pointer;
		position: relative;
		touch-action: manipulation;
	}

	.wb-bubble:nth-child(even) {
		margin-top: 1.35rem;
	}

	.wb-bubble:disabled {
		cursor: default;
	}

	.wb-bubble:focus-visible .wb-orb {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.wb-orb {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.88);
		background: radial-gradient(
			circle at 34% 28%,
			rgba(255, 255, 255, 0.95) 0 7%,
			rgba(255, 255, 255, 0.34) 12%,
			rgba(173, 224, 255, 0.58) 38%,
			rgba(154, 188, 255, 0.48) 65%,
			rgba(214, 181, 255, 0.52) 100%
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.34),
			0 0.38rem 0.85rem rgba(80, 130, 180, 0.24);
		box-sizing: border-box;
		animation: wb-bob 3.2s ease-in-out infinite;
		animation-delay: var(--d, 0s);
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.wb-shine {
		position: absolute;
		left: 0.85rem;
		top: 0.6rem;
		width: 1.2rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.88);
		transform: rotate(-28deg);
		pointer-events: none;
	}

	.wb-orb-art {
		display: grid;
		place-items: center;
		width: 3.15rem;
		height: 3.15rem;
		padding: 0.24rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.9);
		box-sizing: border-box;
	}

	.wb-orb-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.wb-word {
		padding: 0.12rem 0.52rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.93);
		border: 1.5px solid #bfe0f2;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 rgba(70, 120, 160, 0.16);
	}

	.wb-bubble.popped .wb-orb {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.32),
			0 0.38rem 0.85rem rgba(60, 140, 80, 0.2);
		animation: wb-pop 340ms ease forwards;
	}

	.wb-bubble.popped .wb-word {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.wb-bubble.wrong .wb-orb {
		border-color: #e4574f;
		background: radial-gradient(circle at 34% 28%, #ffffff 0 10%, #ffd9d5 55%, #f6a7a0 100%);
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.38rem 0.85rem rgba(170, 60, 50, 0.24);
		animation: wash-card-shake 420ms ease;
	}

	.wb-bubble.wrong .wb-word {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.wb-ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5.2rem;
		height: 5.2rem;
		margin: -2.6rem 0 0 -2.6rem;
		border-radius: 50%;
		border: 3px solid #6fbf73;
		pointer-events: none;
		animation: wb-ring 460ms ease-out forwards;
	}

	.wb-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.wb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.wb-spark:nth-child(even) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.wb-spark:nth-child(3n) {
		background: #f4a3c0;
		box-shadow: 0 0 0 2px #ffe3ee;
	}

	.wb-band {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: -1.2rem;
		height: 6.4rem;
		border-radius: 50% 50% 0 0 / 2.6rem 2.6rem 0 0;
		background: linear-gradient(180deg, #a5dcf5, #6fbfe6);
		box-shadow: inset 0 0.28rem 0 rgba(255, 255, 255, 0.5);
		pointer-events: none;
		z-index: 1;
	}

	.wb-foam {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 4.4rem;
		display: flex;
		justify-content: space-around;
		align-items: flex-end;
		padding: 0 1.2rem;
		pointer-events: none;
		z-index: 2;
	}

	.wb-foam i {
		display: block;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 46%, #eaf8fe 100%);
		border: 2px solid rgba(255, 255, 255, 0.9);
		box-shadow: 0 0.16rem 0.35rem rgba(70, 140, 180, 0.18);
		animation: wb-foam 3.6s ease-in-out infinite;
	}

	.wb-foam i:nth-child(1) {
		width: 1.8rem;
		height: 1.8rem;
	}

	.wb-foam i:nth-child(2) {
		width: 1.15rem;
		height: 1.15rem;
		animation-delay: 0.5s;
	}

	.wb-foam i:nth-child(3) {
		width: 2.15rem;
		height: 2.15rem;
		animation-delay: 1s;
	}

	.wb-foam i:nth-child(4) {
		width: 1.35rem;
		height: 1.35rem;
		animation-delay: 1.5s;
	}

	.wb-foam i:nth-child(5) {
		width: 1.65rem;
		height: 1.65rem;
		animation-delay: 0.8s;
	}

	.wb-duck {
		position: absolute;
		left: 1.15rem;
		bottom: 1.15rem;
		width: 3.6rem;
		height: 3rem;
		z-index: 3;
		pointer-events: none;
		animation: wb-duck-bob 2.8s ease-in-out infinite;
	}

	.wb-duck-body {
		position: absolute;
		left: 0.35rem;
		bottom: 0;
		width: 2.8rem;
		height: 1.8rem;
		border-radius: 50% 50% 46% 46%;
		background: linear-gradient(180deg, #ffe680, #f7c948);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
	}

	.wb-duck-head {
		position: absolute;
		left: 1.5rem;
		bottom: 1.2rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fff0a6, #f9d35a);
	}

	.wb-duck-beak {
		position: absolute;
		left: 2.75rem;
		bottom: 1.55rem;
		width: 0.7rem;
		height: 0.42rem;
		border-radius: 0 0.4rem 0.4rem 0;
		background: #f08a4b;
	}

	.wb-duck-eye {
		position: absolute;
		left: 2.35rem;
		bottom: 1.95rem;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #5a3b24;
	}

	/* ── C — Step poster ───────────────────────────────────────────────────── */
	.ws-stage {
		position: relative;
		min-height: 29rem;
		padding: 1.15rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #b6dcc4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		background: linear-gradient(180deg, #e9f7ee 0%, #d9f0e3 72%, #c8e8d2 100%);
	}

	.ws-dots {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle, rgba(255, 255, 255, 0.6) 0 0.28rem, transparent 0.34rem) 0
			0 / 2.6rem 2.6rem;
		pointer-events: none;
		z-index: 0;
	}

	.ws-beam {
		position: absolute;
		top: -20%;
		right: 4%;
		width: 42%;
		height: 110%;
		background: linear-gradient(125deg, rgba(255, 250, 214, 0.62), transparent 64%);
		transform: rotate(14deg);
		pointer-events: none;
		z-index: 0;
	}

	.ws-poster {
		position: relative;
		z-index: 2;
		width: 100%;
		max-width: 38rem;
		margin-top: 0.85rem;
		padding: 1.5rem 1rem 1.3rem;
		border-radius: 1rem;
		border: 1px solid #e7d6b4;
		background: linear-gradient(180deg, #fffdf7, #fff8e9);
		box-shadow:
			0 0.5rem 1rem rgba(70, 90, 60, 0.16),
			inset 0 0 0 3px #fffdf7;
		box-sizing: border-box;
		transform: rotate(-0.6deg);
	}

	.ws-tape {
		position: absolute;
		width: 3.3rem;
		height: 1.05rem;
		border-radius: 0.15rem;
		opacity: 0.82;
		box-shadow: 0 0.12rem 0.25rem rgba(90, 70, 40, 0.16);
		pointer-events: none;
	}

	.ws-tape.t1 {
		left: -0.7rem;
		top: 0.45rem;
		background: rgba(245, 166, 35, 0.62);
		transform: rotate(-38deg);
	}

	.ws-tape.t2 {
		right: -0.7rem;
		top: 0.45rem;
		background: rgba(111, 191, 115, 0.55);
		transform: rotate(38deg);
	}

	.ws-tape.t3 {
		left: -0.65rem;
		bottom: 0.5rem;
		background: rgba(233, 143, 174, 0.55);
		transform: rotate(35deg);
	}

	.ws-tape.t4 {
		right: -0.65rem;
		bottom: 0.5rem;
		background: rgba(156, 140, 224, 0.55);
		transform: rotate(-35deg);
	}

	.ws-slots {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.55rem;
		width: 100%;
	}

	.ws-slots[data-count='3'] {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.ws-slots[data-count='4'] {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}

	.ws-slots[data-count='5'] {
		grid-template-columns: repeat(5, minmax(0, 1fr));
	}

	.ws-slots[data-count='6'] {
		grid-template-columns: repeat(6, minmax(0, 1fr));
	}

	.ws-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		min-height: 6.4rem;
		padding: 0.55rem 0.22rem 0.35rem;
		border-radius: 0.9rem;
		border: 2px dashed #cfc0a0;
		background: #fbf6ea;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.ws-slots[data-count='3'] .ws-slot {
		min-height: 8.6rem;
	}

	.ws-slots[data-count='4'] .ws-slot {
		min-height: 7.6rem;
	}

	.ws-slots[data-count='3'] .ws-slot-art {
		width: 3.5rem;
		height: 3.5rem;
	}

	.ws-slots[data-count='3'] .ws-slot-word {
		font-size: 0.76rem;
	}

	.ws-slots[data-count='3'] .ws-slot-q {
		font-size: 2rem;
	}

	.ws-slots[data-count='4'] .ws-slot-art {
		width: 3rem;
		height: 3rem;
	}

	.ws-slot-num {
		position: absolute;
		top: 0.26rem;
		left: 0.36rem;
		font-size: 0.7rem;
		font-weight: 900;
		color: #b09162;
		line-height: 1;
	}

	.ws-slot-q {
		font-size: 1.45rem;
		font-weight: 900;
		color: #dcccad;
		line-height: 1;
	}

	.ws-slot.next {
		border: 2px dashed #f5a623;
		background: #fff7e6;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.2);
		animation: ws-next-pulse 1.4s ease-in-out infinite;
	}

	.ws-slot.next .ws-slot-num {
		color: #b9771c;
	}

	.ws-slot.next .ws-slot-q {
		color: #f0bf78;
	}

	.ws-slot.hot {
		border-style: solid;
		border-color: #f5a623;
		background: #fff0cf;
		box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.38);
		transform: translateY(-3px);
	}

	.ws-slot.full {
		border: 2px solid #7cc48a;
		background: #fffdf7;
		box-shadow: 0 0.2rem 0 rgba(90, 130, 90, 0.2);
	}

	.ws-slot.full .ws-slot-num {
		color: #3f8f5f;
	}

	.ws-slot.good {
		border-color: #4f9f4a;
		background: #eef9ea;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.36);
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.ws-slot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow: 0 0 0 0.26rem rgba(228, 87, 79, 0.3);
		animation: wash-card-shake 420ms ease;
	}

	.ws-slot.wrong .ws-slot-num {
		color: #b7372d;
	}

	.ws-check {
		position: absolute;
		top: 0.24rem;
		right: 0.32rem;
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: #6fbf73;
		color: #ffffff;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
	}

	.ws-slot-art {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
	}

	.ws-slot-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.ws-slot-word {
		max-width: 100%;
		font-size: 0.64rem;
		font-weight: 800;
		color: #3c5a45;
		line-height: 1.1;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.ws-shelf {
		position: relative;
		z-index: 2;
		margin-top: 1.7rem;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding-bottom: 0.35rem;
		border-bottom: 0.32rem solid #c39a63;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.ws-soap {
		position: relative;
		display: block;
		width: 4.1rem;
		height: 2.35rem;
		border-radius: 0.95rem;
		border: 2px solid #dba92e;
		background: linear-gradient(180deg, #ffe686, #f5c84c);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
	}

	.ws-soap-eye {
		position: absolute;
		top: 0.68rem;
		width: 0.24rem;
		height: 0.24rem;
		border-radius: 50%;
		background: #5a3b24;
	}

	.ws-soap-eye.l {
		left: 1.25rem;
	}

	.ws-soap-eye.r {
		right: 1.25rem;
	}

	.ws-soap-smile {
		position: absolute;
		left: 50%;
		top: 0.95rem;
		width: 0.85rem;
		height: 0.45rem;
		transform: translateX(-50%);
		border-bottom: 0.14rem solid #7a4a12;
		border-radius: 0 0 50% 50%;
	}

	.ws-soap-shine {
		position: absolute;
		left: 0.5rem;
		top: 0.32rem;
		width: 0.8rem;
		height: 0.34rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.65);
		transform: rotate(-18deg);
	}

	.ws-foam {
		display: flex;
		align-items: flex-end;
		gap: 0.16rem;
	}

	.ws-foam i {
		display: block;
		border-radius: 50%;
		border: 2px solid #b6e0f2;
		background: radial-gradient(circle at 34% 30%, #ffffff 0 42%, #d7f0fb 100%);
		animation: ws-foam-bob 2.8s ease-in-out infinite;
	}

	.ws-foam i:nth-child(1) {
		width: 1.35rem;
		height: 1.35rem;
	}

	.ws-foam i:nth-child(2) {
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: 0.5s;
	}

	.ws-foam i:nth-child(3) {
		width: 1.1rem;
		height: 1.1rem;
		animation-delay: 1s;
	}

	.ws-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.ws-spark:nth-child(even) {
		background: #7cc48a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	.ws-spark:nth-child(3n) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.ws-crate {
		margin-top: 0.55rem;
		padding: 0.55rem 0.6rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #be8a4c;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.08) 0 0.14rem,
				transparent 0.14rem 3.4rem
			),
			linear-gradient(180deg, #ecc994, #d9ac6c);
		box-shadow: inset 0 0.18rem 0 rgba(255, 242, 215, 0.55);
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
	}

	.ws-crate .ws-card {
		width: 4.55rem;
	}

	/* ── shared keyframes ──────────────────────────────────────────────────── */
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

	@keyframes sk-stream {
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

	@keyframes sk-fall {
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

	@keyframes sk-soap-in {
		0% {
			opacity: 0;
			transform: translateY(0.9rem) scale(0.5);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sk-bubble-rise {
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

	@keyframes sk-rub-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sk-rub-pop {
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

	@keyframes sk-twinkle {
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

	@keyframes sk-spray {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(var(--sx, 0rem)), 2.6rem) scale(1);
		}
	}

	@keyframes sk-bub-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-5px) scale(1.06);
		}
	}

	@keyframes sk-fluff {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.35rem) rotate(3deg);
		}
	}

	@keyframes sk-fuzz {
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

	@keyframes wb-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-6px);
		}
	}

	@keyframes wb-float {
		0%,
		100% {
			transform: translateY(0) translateX(0);
		}
		50% {
			transform: translateY(-9px) translateX(4px);
		}
	}

	@keyframes wb-pop {
		0% {
			transform: scale(1);
			opacity: 1;
		}
		55% {
			transform: scale(1.16);
			opacity: 1;
		}
		100% {
			transform: scale(0.92);
			opacity: 0.85;
		}
	}

	@keyframes wb-ring {
		0% {
			transform: scale(0.7);
			opacity: 0.95;
		}
		100% {
			transform: scale(1.55);
			opacity: 0;
		}
	}

	@keyframes wb-foam {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	@keyframes wb-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-4px) rotate(2deg);
		}
	}

	@keyframes ws-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.16);
		}
		50% {
			box-shadow: 0 0 0 0.34rem rgba(245, 166, 35, 0.34);
		}
	}

	@keyframes ws-foam-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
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
		.sk-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.sk-mirror {
			left: 0.55rem;
			top: 0.6rem;
			width: 3.2rem;
			height: 3.2rem;
			border-width: 0.32rem;
		}
		.sk-shelf {
			right: 0.5rem;
			top: 1.85rem;
			width: 5rem;
			transform: scale(0.86);
			transform-origin: right top;
		}
		.sk-basin {
			margin-top: 2.2rem;
			transform: none;
		}
		.sk-faucet {
			width: 6.8rem;
			height: 3.8rem;
			transform: scale(0.9);
			transform-origin: bottom center;
			margin-bottom: -0.3rem;
		}
		.sk-sink {
			width: 15.2rem;
			height: 5.2rem;
		}
		.sk-hand {
			width: 2.15rem;
			height: 2.65rem;
		}
		.sk-hands {
			bottom: 0.75rem;
		}
		.sk-track {
			padding: 0.3rem 0.15rem 0.1rem;
			gap: 0.22rem;
			min-height: 3.7rem;
		}
		.sk-done-item {
			width: 2.72rem;
			padding: 0.14rem 0.08rem 0.12rem;
			gap: 0.02rem;
			border-radius: 0.7rem;
		}
		.sk-done-art {
			width: 1.7rem;
			height: 1.7rem;
		}
		.sk-done-word {
			font-size: 0.52rem;
		}
		.sk-tray,
		.ws-crate {
			padding: 0.45rem 0.4rem 0.5rem;
			gap: 0.4rem;
		}
		.sk-tray .sk-card,
		.ws-crate .ws-card {
			width: 4.05rem;
			padding: 0.26rem 0.2rem 0.22rem;
			font-size: 0.68rem;
		}
		.sk-card-art,
		.ws-card-art {
			width: 2.5rem;
			height: 2.5rem;
		}

		/* B mobile */
		.wb-stage {
			min-height: 26rem;
			padding: 1.1rem 0.5rem 5.4rem;
		}
		.wb-trail {
			padding: 0.28rem 0.5rem;
		}
		.wb-bead {
			width: 1.9rem;
			height: 1.9rem;
			margin-left: 0.65rem;
			font-size: 0.72rem;
		}
		.wb-bead + .wb-bead::before {
			width: 0.65rem;
		}
		.wb-mini {
			width: 1.5rem;
			height: 1.5rem;
		}
		.wb-field {
			gap: 0.6rem 0.95rem;
		}
		.wb-bubble {
			width: 4.85rem;
		}
		.wb-bubble:nth-child(even) {
			margin-top: 1rem;
		}
		.wb-orb {
			width: 3.95rem;
			height: 3.95rem;
		}
		.wb-orb-art {
			width: 2.45rem;
			height: 2.45rem;
		}
		.wb-shine {
			left: 0.7rem;
			top: 0.5rem;
			width: 1rem;
			height: 0.62rem;
		}
		.wb-word {
			font-size: 0.7rem;
			padding: 0.1rem 0.42rem;
		}
		.wb-band {
			height: 5.6rem;
		}
		.wb-foam {
			bottom: 3.9rem;
		}
		.wb-duck {
			left: 0.7rem;
			bottom: 0.85rem;
			transform: scale(0.88);
			transform-origin: bottom left;
		}

		/* C mobile */
		.ws-stage {
			min-height: 27rem;
			padding: 0.95rem 0.5rem 0.7rem;
		}
		.ws-poster {
			margin-top: 0.75rem;
			padding: 1.2rem 0.5rem 0.95rem;
		}
		.ws-shelf {
			margin-top: 1.25rem;
		}
		.ws-slots[data-count='3'] .ws-slot,
		.ws-slots[data-count='4'] .ws-slot {
			min-height: 5.35rem;
		}
		.ws-slots[data-count='3'] .ws-slot-art,
		.ws-slots[data-count='4'] .ws-slot-art {
			width: 2.15rem;
			height: 2.15rem;
		}
		.ws-slots[data-count='3'] .ws-slot-word {
			font-size: 0.6rem;
		}
		.ws-slots[data-count='3'] .ws-slot-q {
			font-size: 1.45rem;
		}
		.ws-slots[data-count='4'] {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.ws-slots[data-count='5'],
		.ws-slots[data-count='6'] {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.ws-slots {
			gap: 0.42rem;
		}
		.ws-slot {
			min-height: 5.35rem;
			padding: 0.45rem 0.15rem 0.28rem;
		}
		.ws-slot-art {
			width: 2.15rem;
			height: 2.15rem;
		}
		.ws-slot-word {
			font-size: 0.6rem;
		}
		.ws-soap {
			width: 3.6rem;
			height: 2.1rem;
		}
		.ws-soap-eye.l {
			left: 1rem;
		}
		.ws-soap-eye.r {
			right: 1rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.sk-pip,
		.sk-sink,
		.sk-card,
		.ws-card,
		.ws-slot,
		.wb-bead,
		.wb-orb {
			transition: none;
		}
		.sk-pip.full,
		.sk-done-item.good,
		.sk-card.wrong,
		.sk-bit,
		.sk-spark,
		.ws-slot.next,
		.ws-slot.good,
		.ws-slot.wrong,
		.ws-card.wrong,
		.ws-spark,
		.wb-bubble.wrong .wb-orb,
		.wb-bubble.popped .wb-orb,
		.wb-spark,
		.wb-dot,
		.wb-mini,
		.wb-orb,
		.wb-foam i,
		.wb-duck,
		.wb-ring,
		.ws-foam i,
		.sk-bub {
			animation: none;
		}
		.sk-burst,
		.wb-burst,
		.ws-burst {
			display: none;
		}
		.wb-ring {
			display: none;
		}
		.sk-ghost,
		.ws-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
