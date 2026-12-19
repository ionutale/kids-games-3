<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One more redesign, round 1 (mechanics).
	 * Three genuinely different redesign mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10), reusing only the approved shared realistic fruit.* stickers:
	 *   A Orchard add-one basket — tap the number coin for one more; it hops into the tag and one fruit hops into the +1 basket.
	 *   B Ten-frame garden row   — drag (or tap) the number block for one more into the +1 slot; the next ten-frame cell fills with one more fruit.
	 *   C Bunny's next plate     — drag (or tap) the number card for one more onto Bunny's next plate (shared face.happy bunny); one more fruit hops on and Bunny hops.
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
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/one-more-prototype.js';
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
	const backHref = $derived(localizeHref('/play/one-more', { locale }));

	const goal = $derived(m.omore_desc());
	const promptText = $derived(
		m.omore_prompt_lead() + m.omore_prompt_word() + m.omore_prompt_tail()
	);
	const hint = $derived(m.omore_hint());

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

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	// ── A — Orchard add-one basket ──────────────────────────────────────────
	let goBoard = $state(0);
	let goPips = $state<boolean[]>([false, false, false]);
	let goDone = $state(false);
	let goFeedback = $state<'correct' | 'wrong' | null>(null);
	let goWrong = $state<number | null>(null);
	let goRight = $state<number | null>(null);
	let goMisses = $state(0);

	const goCurrent = $derived(DEMO_BOARDS[goBoard] ?? DEMO_BOARDS[0]);
	const goPile = $derived(range(goCurrent.shown));
	const goCorrect = $derived(goFeedback === 'correct' && goRight !== null);
	const goHelper = $derived.by(() => {
		if (goFeedback === 'correct') {
			return `One more! ${goCurrent.shown} + 1 = ${goCurrent.answer}`;
		}
		if (goFeedback === 'wrong') return 'Count again — which coin is one more?';
		return `Count the ${goCurrent.fruitPlural} in the tray. Tap the coin that is one more.`;
	});

	function goStart(): void {
		goTimers.clear();
		goBoard = 0;
		goPips = [false, false, false];
		goDone = false;
		goFeedback = null;
		goWrong = null;
		goRight = null;
		goMisses = 0;
	}
	function goAnswer(value: number): void {
		if (goDone || goFeedback !== null) return;
		if (value === goCurrent.answer) {
			goWrong = null;
			goRight = value;
			goFeedback = 'correct';
			goTimers.later(ADVANCE_MS, () => {
				if (goBoard < TOTAL_HONEY_PIPS) {
					goPips = goPips.map((done, index) => (index === goBoard ? true : done));
				}
				goFeedback = null;
				goRight = null;
				if (goBoard + 1 >= TOTAL_DEMO_BOARDS) goDone = true;
				else goBoard += 1;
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

	// ── B — Ten-frame garden row ────────────────────────────────────────────
	let tfBoard = $state(0);
	let tfPips = $state<boolean[]>([false, false, false]);
	let tfDone = $state(false);
	let tfFeedback = $state<'correct' | 'wrong' | null>(null);
	let tfWrong = $state<number | null>(null);
	let tfRight = $state<number | null>(null);
	let tfMisses = $state(0);
	let tfDragValue = $state<number | null>(null);
	let tfDragActive = $state(false);
	let tfHover = $state(false);
	let tfGhost = $state<{ x: number; y: number } | null>(null);
	let tfPointerId = -1;
	let tfStartX = 0;
	let tfStartY = 0;
	let tfMoved = false;
	let tfSuppressClick = false;

	const tfCurrent = $derived(DEMO_BOARDS[tfBoard] ?? DEMO_BOARDS[0]);
	const tfCorrect = $derived(tfFeedback === 'correct' && tfRight !== null);
	const tfCells = $derived(
		Array.from({ length: 10 }, (_, i) => {
			const n = i + 1;
			const filled = n <= tfCurrent.shown;
			const added = n === tfCurrent.shown + 1 && tfCorrect;
			const unused = n > tfCurrent.shown + 1;
			return { index: i, n, filled, added, unused, addCell: n === tfCurrent.shown + 1 };
		})
	);
	const tfHelper = $derived.by(() => {
		if (tfFeedback === 'correct') {
			return `One more! ${tfCurrent.shown} + 1 = ${tfCurrent.answer}`;
		}
		if (tfFeedback === 'wrong') return 'Count again — which block is one more?';
		return 'Count the fruit in the crate. Drag the block that is one more into the +1 slot — or just tap it.';
	});

	function resetTfDrag(): void {
		tfPointerId = -1;
		tfMoved = false;
		tfDragActive = false;
		tfDragValue = null;
		tfHover = false;
		tfGhost = null;
	}
	function tfStart(): void {
		tfTimers.clear();
		tfBoard = 0;
		tfPips = [false, false, false];
		tfDone = false;
		tfFeedback = null;
		tfWrong = null;
		tfRight = null;
		tfMisses = 0;
		resetTfDrag();
	}
	function tfAnswer(value: number): void {
		if (tfDone || tfFeedback !== null) return;
		if (value === tfCurrent.answer) {
			tfWrong = null;
			tfRight = value;
			tfFeedback = 'correct';
			tfTimers.later(ADVANCE_MS, () => {
				if (tfBoard < TOTAL_HONEY_PIPS) {
					tfPips = tfPips.map((done, index) => (index === tfBoard ? true : done));
				}
				tfFeedback = null;
				tfRight = null;
				if (tfBoard + 1 >= TOTAL_DEMO_BOARDS) tfDone = true;
				else tfBoard += 1;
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
	function tfDown(event: PointerEvent, value: number): void {
		if (tfDone || tfFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		tfPointerId = event.pointerId;
		tfStartX = event.clientX;
		tfStartY = event.clientY;
		tfDragValue = value;
		tfMoved = false;
		tfDragActive = false;
		tfHover = false;
		tfGhost = null;
	}
	function tfMove(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId || tfDragValue === null) return;
		if (!tfMoved) {
			if (Math.hypot(event.clientX - tfStartX, event.clientY - tfStartY) < 8) return;
			tfMoved = true;
			tfDragActive = true;
		}
		tfGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		tfHover = !!under?.closest?.('.tf-slot');
	}
	function tfUp(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId) return;
		const value = tfDragValue;
		const wasMoved = tfMoved;
		const over = tfHover;
		resetTfDrag();
		if (wasMoved) {
			tfSuppressClick = true;
			setTimeout(() => {
				tfSuppressClick = false;
			}, 0);
			if (over && value !== null && !tfDone && tfFeedback === null) tfAnswer(value);
		}
	}
	function tfCancel(event: PointerEvent): void {
		if (tfPointerId === -1 || event.pointerId !== tfPointerId) return;
		resetTfDrag();
	}
	function tfBlockClick(value: number): void {
		if (tfSuppressClick) return;
		tfAnswer(value);
	}

	// ── C — Bunny's next plate ──────────────────────────────────────────────
	let bnBoard = $state(0);
	let bnPips = $state<boolean[]>([false, false, false]);
	let bnDone = $state(false);
	let bnFeedback = $state<'correct' | 'wrong' | null>(null);
	let bnWrong = $state<number | null>(null);
	let bnRight = $state<number | null>(null);
	let bnMisses = $state(0);
	let bnCheer = $state(false);
	let bnDragValue = $state<number | null>(null);
	let bnDragActive = $state(false);
	let bnHover = $state(false);
	let bnGhost = $state<{ x: number; y: number } | null>(null);
	let bnPointerId = -1;
	let bnStartX = 0;
	let bnStartY = 0;
	let bnMoved = false;
	let bnSuppressClick = false;

	const bnCurrent = $derived(DEMO_BOARDS[bnBoard] ?? DEMO_BOARDS[0]);
	const bnPile = $derived(range(bnCurrent.shown));
	const bnCorrect = $derived(bnFeedback === 'correct' && bnRight !== null);
	const bnHelper = $derived.by(() => {
		if (bnFeedback === 'correct') {
			return `One more! ${bnCurrent.shown} + 1 = ${bnCurrent.answer}`;
		}
		if (bnFeedback === 'wrong') return 'Count again — which card is one more?';
		return "Count the fruit on the first plate. Drag the card that is one more onto Bunny's next plate — or just tap it.";
	});

	function resetBnDrag(): void {
		bnPointerId = -1;
		bnMoved = false;
		bnDragActive = false;
		bnDragValue = null;
		bnHover = false;
		bnGhost = null;
	}
	function bnStart(): void {
		bnTimers.clear();
		bnBoard = 0;
		bnPips = [false, false, false];
		bnDone = false;
		bnFeedback = null;
		bnWrong = null;
		bnRight = null;
		bnMisses = 0;
		bnCheer = false;
		resetBnDrag();
	}
	function bnAnswer(value: number): void {
		if (bnDone || bnFeedback !== null) return;
		if (value === bnCurrent.answer) {
			bnWrong = null;
			bnRight = value;
			bnFeedback = 'correct';
			bnCheer = true;
			bnTimers.later(650, () => {
				bnCheer = false;
			});
			bnTimers.later(ADVANCE_MS, () => {
				if (bnBoard < TOTAL_HONEY_PIPS) {
					bnPips = bnPips.map((done, index) => (index === bnBoard ? true : done));
				}
				bnFeedback = null;
				bnRight = null;
				bnCheer = false;
				if (bnBoard + 1 >= TOTAL_DEMO_BOARDS) bnDone = true;
				else bnBoard += 1;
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
	function bnDown(event: PointerEvent, value: number): void {
		if (bnDone || bnFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bnPointerId = event.pointerId;
		bnStartX = event.clientX;
		bnStartY = event.clientY;
		bnDragValue = value;
		bnMoved = false;
		bnDragActive = false;
		bnHover = false;
		bnGhost = null;
	}
	function bnMove(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId || bnDragValue === null) return;
		if (!bnMoved) {
			if (Math.hypot(event.clientX - bnStartX, event.clientY - bnStartY) < 8) return;
			bnMoved = true;
			bnDragActive = true;
		}
		bnGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		bnHover = !!under?.closest?.('.bn-plate.next');
	}
	function bnUp(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId) return;
		const value = bnDragValue;
		const wasMoved = bnMoved;
		const over = bnHover;
		resetBnDrag();
		if (wasMoved) {
			bnSuppressClick = true;
			setTimeout(() => {
				bnSuppressClick = false;
			}, 0);
			if (over && value !== null && !bnDone && bnFeedback === null) bnAnswer(value);
		}
	}
	function bnCancel(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId) return;
		resetBnDrag();
	}
	function bnCardClick(value: number): void {
		if (bnSuppressClick) return;
		bnAnswer(value);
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
		tfMove(event);
		bnMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		tfUp(event);
		bnUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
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
				equation: goDone ? '—' : `${goCurrent.shown} + 1`,
				progress: `${goPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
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
				equation: tfDone ? '—' : `${tfCurrent.shown} + 1`,
				progress: `${tfPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
				choice: tfRight !== null ? String(tfRight) : tfWrong !== null ? String(tfWrong) : '—',
				result: tfDone ? 'done' : (tfFeedback ?? 'idle'),
				misses: tfMisses
			};
		}
		return {
			board: bnDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${bnBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: bnDone ? '—' : `${bnCurrent.shown} + 1`,
			progress: `${bnPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
			choice: bnRight !== null ? String(bnRight) : bnWrong !== null ? String(bnWrong) : '—',
			result: bnDone ? 'done' : (bnFeedback ?? 'idle'),
			misses: bnMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — One more redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>One more — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>fruitGroup</code>, prompt <code>omore_prompt_lead</code>/<code>
				omore_prompt_word
			</code>/<code>omore_prompt_tail</code>
			( <strong class="proto-prompt">“{promptText}”</strong> ) and hint <code>omore_hint</code> (
			<strong class="proto-hint">“{hint}”</strong> ). Same four demo boards mirror the level ladder
			— Board 1 Level 1 / apple / shown 1 → answer 2 (options 4, 2), Board 2 Level 4 / banana /
			shown 3 → answer 4 (options 4, 1, 6), Board 3 Level 7 / lemon / shown 5 → answer 6 (options 8,
			6, 7, tight), Board 4 Level 10 / watermelon / shown 7 → answer 8 (options 9, 8, 10, 6, tight)
			— with the 10 approved shared realistic <code>fruit.*</code> stickers (no new stickers or art
			keys; all 10 shared fruits in the tray), and C also reuses the shared realistic bunny
			<code>face.happy</code> sticker. <strong>A Orchard add-one basket</strong> — a sunny orchard
			market stall with a wooden tray of fruit and a small empty “+1” wicker basket: tap the round
			number coin that is one more, the right coin hops into the wooden tag and one realistic fruit
			hops into the +1 basket with 6 sparks. <strong>B Ten-frame garden row</strong> — a cool
			morning garden with a wooden ten-frame crate (5 × 2 cells): drag the stone number block that
			is one more into the +1 slot — or just tap it — and a fruit pops into the next empty cell so
			the crate grows by one. <strong>C Bunny's next plate</strong> — a pastel picnic with the
			shared realistic Bunny host and two plates: drag or tap the number card that is one more onto
			Bunny's next plate, one extra fruit hops onto the plate and Bunny hops for joy. Wrong choices
			always show coral + <code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state,
			misses counted); right choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip
			after the short hold (three honey pips fill after boards 1–3; board 4 completion shows the win card
			with Confetti + Play again). Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One more mechanics">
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
							<span class="go-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="go-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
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
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="go-helper" class:good={goCorrect}>{goHelper}</p>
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
						<span class="go-ground" aria-hidden="true"></span>
						<span class="go-tree" aria-hidden="true">
							<i class="go-trunk"></i>
							<i class="go-canopy a"></i><i class="go-canopy b"></i><i class="go-canopy c"></i>
							<i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-fence" aria-hidden="true"></span>
						<span class="go-tuft t1" aria-hidden="true"></span>
						<span class="go-tuft t2" aria-hidden="true"></span>
						<span class="go-tuft t3" aria-hidden="true"></span>
						<i class="go-flower f1" aria-hidden="true"></i>
						<i class="go-flower f2" aria-hidden="true"></i>
						<i class="go-flower f3" aria-hidden="true"></i>
						<i class="go-flower f4" aria-hidden="true"></i>
						<span class="go-stall" aria-hidden="true">
							<i class="go-awning"></i>
							<i class="go-valance">
								<b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b>
							</i>
							<i class="go-pole left"></i>
							<i class="go-pole right"></i>
							<i class="go-counter"></i>
						</span>
						<div class="go-play">
							<div class="go-tray" class:good={goCorrect}>
								<span class="go-tray-label">In the tray</span>
								<div
									class="go-fruits"
									role="img"
									aria-label={`${goCurrent.shown} ${goCurrent.fruitPlural} in the tray`}
								>
									{#each goPile as index (index)}
										<span class="go-fruit" data-fruit-index={index}>
											<FruitArt fruit={goCurrent.fruit} i={index} happy={goCorrect} />
										</span>
									{/each}
								</div>
							</div>
							<span class="go-plus" aria-hidden="true">+1</span>
							<div
								class="go-basket"
								class:full={goCorrect}
								class:good={goCorrect}
								role="img"
								aria-label={goCorrect
									? `${goCurrent.shown + 1} ${goCurrent.fruitPlural} in the plus one basket`
									: 'Empty plus one basket'}
							>
								<span class="go-basket-handle" aria-hidden="true"></span>
								<span class="go-basket-body" aria-hidden="true"></span>
								<span class="go-basket-fruits" aria-hidden="true">
									{#if goCorrect && goRight !== null}
										<span class="go-mini">
											<FruitArt fruit={goCurrent.fruit} i={goCurrent.shown} happy />
										</span>
									{/if}
								</span>
								<span class="go-basket-rim" aria-hidden="true"></span>
								<span class="go-basket-tag" aria-hidden="true">
									{#if goCorrect && goRight !== null}
										<i class="go-tag-coin">{goRight}</i>
									{:else}
										<i class="go-tag-q">?</i>
									{/if}
								</span>
								{#if goCorrect && goRight !== null}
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
						<div class="go-coins" role="group" aria-label="Which number is one more?">
							{#each goCurrent.options as option (option)}
								<button
									class="go-coin"
									class:good={goCorrect && goRight === option}
									class:wrong={goFeedback === 'wrong' && goWrong === option}
									data-value={option}
									type="button"
									disabled={goFeedback !== null}
									aria-label={String(option)}
									onclick={() => goAnswer(option)}
								>
									<span class="go-coin-rim" aria-hidden="true"></span>
									<span class="go-coin-num">{option}</span>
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
							<span class="tf-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="tf-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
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
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="tf-helper" class:good={tfCorrect}>{tfHelper}</p>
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
						<span class="tf-ground" aria-hidden="true"></span>
						<span class="tf-bed" aria-hidden="true"></span>
						<span class="tf-trellis" aria-hidden="true"></span>
						<span class="tf-sprout s1" aria-hidden="true"></span>
						<span class="tf-sprout s2" aria-hidden="true"></span>
						<span class="tf-sprout s3" aria-hidden="true"></span>
						<span class="tf-sprout s4" aria-hidden="true"></span>
						<span class="tf-sprout s5" aria-hidden="true"></span>
						<i class="tf-flower f1" aria-hidden="true"></i>
						<i class="tf-flower f2" aria-hidden="true"></i>
						<i class="tf-flower f3" aria-hidden="true"></i>
						<div class="tf-play">
							<div class="tf-crate" class:good={tfCorrect}>
								<span class="tf-crate-label">Ten-frame crate</span>
								<div
									class="tf-tenframe"
									role="img"
									aria-label={`${tfCurrent.shown} fruit in the ten-frame crate`}
								>
									{#each tfCells as cell (cell.n)}
										<span
											class="tf-cell"
											class:filled={cell.filled}
											class:added={cell.added}
											class:unused={cell.unused}
											class:add-cell={cell.addCell && !cell.added}
											data-cell={cell.n}
										>
											{#if cell.filled}
												<span class="tf-fruit" data-fruit-index={cell.index}>
													<FruitArt fruit={tfCurrent.fruit} i={cell.index} happy={tfCorrect} />
												</span>
											{:else if cell.added}
												<span class="tf-mini" data-fruit-index={tfCurrent.shown}>
													<FruitArt fruit={tfCurrent.fruit} i={tfCurrent.shown} happy />
												</span>
											{:else if cell.addCell}
												<span class="tf-plus" aria-hidden="true">+1</span>
											{/if}
										</span>
									{/each}
								</div>
								<span class="tf-count" aria-hidden="true">
									{#if tfCorrect && tfRight !== null}
										{tfCurrent.shown} + 1 = {tfCurrent.answer}
									{:else}
										{tfCurrent.shown}
									{/if}
								</span>
							</div>
							<div class="tf-slot" class:hot={tfDragActive && tfHover} class:won={tfCorrect}>
								<span class="tf-slot-label">+1 slot</span>
								<span class="tf-slot-well" aria-hidden="true">
									{#if tfCorrect && tfRight !== null}
										<span class="tf-slot-num">{tfRight}</span>
									{:else}
										<span class="tf-slot-dash"></span>
									{/if}
								</span>
							</div>
						</div>
						<div class="tf-blocks" role="group" aria-label="Which number is one more?">
							{#each tfCurrent.options as option (option)}
								<button
									class="tf-block"
									class:good={tfCorrect && tfRight === option}
									class:wrong={tfFeedback === 'wrong' && tfWrong === option}
									data-value={option}
									type="button"
									disabled={tfFeedback !== null}
									aria-label={String(option)}
									onpointerdown={(event) => tfDown(event, option)}
									onclick={() => tfBlockClick(option)}
								>
									<span class="tf-block-face">{option}</span>
								</button>
							{/each}
						</div>
						{#if tfCorrect && tfRight !== null}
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
							<span class="bn-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="bn-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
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
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="bn-helper" class:good={bnCorrect}>{bnHelper}</p>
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
						<span class="bn-ground" aria-hidden="true"></span>
						<span class="bn-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="bn-blanket" aria-hidden="true"></span>
						<i class="bn-flower f1" aria-hidden="true"></i>
						<i class="bn-flower f2" aria-hidden="true"></i>
						<i class="bn-flower f3" aria-hidden="true"></i>
						<i class="bn-flower f4" aria-hidden="true"></i>
						<i class="bn-flower f5" aria-hidden="true"></i>
						<div class="bn-play">
							<div
								class="bn-bunny"
								class:cheer={bnCheer}
								class:happy={bnCorrect}
								role="img"
								aria-label="Bunny"
							>
								<span class="bn-bunny-glow" aria-hidden="true"></span>
								<span class="bn-bunny-face"><BunnyFace emotion="happy" i={2} /></span>
							</div>
							<div class="bn-plates">
								<div class="bn-plate first" class:good={bnCorrect}>
									<span class="bn-plate-label">First plate</span>
									<div
										class="bn-fruits"
										role="img"
										aria-label={`${bnCurrent.shown} ${bnCurrent.fruitPlural} on the first plate`}
									>
										{#each bnPile as index (index)}
											<span class="bn-fruit" data-fruit-index={index}>
												<FruitArt fruit={bnCurrent.fruit} i={index} happy={bnCorrect} />
											</span>
										{/each}
									</div>
								</div>
								<div
									class="bn-plate next"
									class:hot={bnDragActive && bnHover}
									class:filled={bnCorrect}
									class:good={bnCorrect}
									role="img"
									aria-label={bnCorrect
										? `Next plate with ${bnCurrent.shown + 1} ${bnCurrent.fruitPlural}`
										: 'Empty next plate for one more fruit'}
								>
									<span class="bn-plate-label">Next plate +1</span>
									<div class="bn-plate-well">
										{#if bnCorrect && bnRight !== null}
											<span class="bn-mini" data-fruit-index={bnCurrent.shown}>
												<FruitArt fruit={bnCurrent.fruit} i={bnCurrent.shown} happy />
											</span>
											<span class="bn-card-token" aria-hidden="true">{bnRight}</span>
										{:else}
											<span class="bn-empty-plus" aria-hidden="true">+1</span>
										{/if}
									</div>
								</div>
							</div>
						</div>
						{#if bnCorrect && bnRight !== null}
							<span class="bn-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="bn-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
						<div class="bn-cards" role="group" aria-label="Which number is one more?">
							{#each bnCurrent.options as option (option)}
								<button
									class="bn-card"
									class:good={bnCorrect && bnRight === option}
									class:wrong={bnFeedback === 'wrong' && bnWrong === option}
									data-value={option}
									type="button"
									disabled={bnFeedback !== null}
									aria-label={String(option)}
									onpointerdown={(event) => bnDown(event, option)}
									onclick={() => bnCardClick(option)}
								>
									<span class="bn-card-band" aria-hidden="true"></span>
									<span class="bn-card-num">{option}</span>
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
					<dt>Honey pips</dt>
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

	<section class="proto-tray" aria-label="Fruits in One more">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this mechanics
				round); C also reuses the shared realistic bunny <code>face.happy</code> sticker — legacy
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

{#if iteration === 'B' && tfGhost && tfDragActive && tfDragValue !== null}
	<span class="tf-ghost" style={`left:${tfGhost.x}px; top:${tfGhost.y}px;`} aria-hidden="true">
		<span>{tfDragValue}</span>
	</span>
{/if}
{#if iteration === 'C' && bnGhost && bnDragActive && bnDragValue !== null}
	<span class="bn-ghost" style={`left:${bnGhost.x}px; top:${bnGhost.y}px;`} aria-hidden="true">
		<span>{bnDragValue}</span>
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
		padding-bottom: 4.4rem;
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

	.proto-banner .proto-prompt {
		color: #6b4218;
	}

	.proto-banner .proto-hint {
		color: #5d4a7a;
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
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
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
		padding: 1.1rem 1.15rem 1rem;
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
		min-height: 3.2rem;
		font-size: 1.1rem;
		padding: 0.6rem 1rem;
	}

	.proto-tab:focus-visible,
	.proto-switcher-arrow:focus-visible,
	.proto-reset:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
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

	/* ── Shared helpers, pips, bursts, ghosts ─────────────────────────────── */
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
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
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
		z-index: 9;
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
		animation: one-more-spark 720ms ease-out forwards;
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

	.tf-ghost,
	.bn-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		transform: translate(-50%, -50%) rotate(-5deg);
		pointer-events: none;
		box-sizing: border-box;
		font-weight: 900;
		line-height: 1;
	}

	.tf-ghost {
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 0.85rem;
		background: linear-gradient(180deg, #e9f7f9 0%, #bfe6ec 55%, #9ed6df 100%);
		border: 3px solid #3c8e9b;
		color: #17525c;
		font-size: 1.6rem;
		box-shadow: 0 0.35rem 0.5rem rgba(30, 90, 100, 0.3);
	}

	.bn-ghost {
		width: 2.9rem;
		height: 3.3rem;
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #ffffff 0%, #fbf5ff 62%, #efe3ff 100%);
		border: 3px solid #cbb6ea;
		color: #5a3d86;
		font-size: 1.5rem;
		box-shadow: 0 0.35rem 0.5rem rgba(90, 60, 140, 0.28);
	}

	/* ── A — Orchard add-one basket ───────────────────────────────────────── */
	.go-stage {
		position: relative;
		min-height: 27.5rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #bfe4ff;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.go-stage[data-feedback='correct'] {
		border-color: #b9dcb1;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.go-stage[data-feedback='wrong'] {
		border-color: #efbdb6;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.go-sky {
		position: absolute;
		inset: 0 0 44% 0;
		background: linear-gradient(180deg, #bfe4ff 0%, #ffeccd 96%);
		pointer-events: none;
		z-index: 0;
	}

	.go-sun {
		position: absolute;
		right: 1.5rem;
		top: 1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff9d2 0 36%, #ffd45e 66%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 226, 130, 0.4),
			0 0 0 0.95rem rgba(255, 226, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud {
		position: absolute;
		z-index: 1;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: one-more-cloud-drift 9s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.go-cloud::before,
	.go-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.go-cloud::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 0.45rem;
		top: -0.65rem;
	}

	.go-cloud::after {
		width: 1.1rem;
		height: 1.1rem;
		left: 1.6rem;
		top: -0.42rem;
	}

	.go-cloud.c1 {
		left: 16%;
		top: 1.35rem;
	}

	.go-cloud.c2 {
		left: 58%;
		top: 2.9rem;
		width: 2.5rem;
		height: 1rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
		opacity: 0.85;
	}

	.go-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.go-hill.back {
		left: -5rem;
		right: -5rem;
		bottom: 30%;
		height: 42%;
		background: linear-gradient(180deg, #cfe9ae, #b6dc93);
	}

	.go-hill.front {
		left: -7rem;
		right: -3rem;
		bottom: 24%;
		height: 36%;
		background: linear-gradient(180deg, #b6df92, #9ccf7b);
	}

	.go-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #a6d584 0%, #92c873 100%);
		pointer-events: none;
		z-index: 0;
	}

	.go-tree {
		position: absolute;
		left: 0.5rem;
		top: 4.4rem;
		width: 5.4rem;
		height: 8.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.go-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.15rem;
		height: 3.5rem;
		margin-left: -0.575rem;
		border-radius: 0.4rem;
		background: linear-gradient(90deg, #a56d3c, #c98a52 55%, #9a6334);
		box-shadow: inset -0.18rem 0 0 rgba(90, 50, 20, 0.25);
	}

	.go-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #a8dc82 0 30%, #7dc25f 70%, #5fa64a 100%);
		box-shadow: inset -0.25rem -0.3rem 0 rgba(45, 110, 45, 0.22);
	}

	.go-canopy.a {
		width: 3.6rem;
		height: 3.4rem;
		left: 0;
		top: 1.7rem;
	}

	.go-canopy.b {
		width: 3.8rem;
		height: 3.6rem;
		right: 0;
		top: 1.9rem;
	}

	.go-canopy.c {
		width: 4rem;
		height: 3.7rem;
		left: 50%;
		margin-left: -2rem;
		top: 0.2rem;
	}

	.go-apple {
		position: absolute;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7e 0 25%, #e4574f 70%);
		box-shadow: 0 0.08rem 0 rgba(90, 30, 20, 0.3);
	}

	.go-apple.a1 {
		left: 1.15rem;
		top: 2.9rem;
	}

	.go-apple.a2 {
		right: 1.3rem;
		top: 3.2rem;
	}

	.go-apple.a3 {
		left: 2.5rem;
		top: 1.4rem;
	}

	.go-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 21%;
		height: 1.5rem;
		background:
			repeating-linear-gradient(90deg, #fff6e4 0 0.42rem, transparent 0.42rem 0.95rem),
			linear-gradient(
				180deg,
				transparent 0 0.42rem,
				#f1dfc0 0.42rem 0.6rem,
				transparent 0.6rem 1rem,
				#f1dfc0 1rem 1.18rem,
				transparent 1.18rem
			);
		opacity: 0.85;
		z-index: 1;
		pointer-events: none;
	}

	.go-tuft {
		position: absolute;
		width: 1.2rem;
		height: 0.7rem;
		z-index: 1;
		background:
			radial-gradient(ellipse at 20% 100%, #5fa64a 0 55%, transparent 58%),
			radial-gradient(ellipse at 55% 100%, #6fb556 0 55%, transparent 58%),
			radial-gradient(ellipse at 85% 100%, #5fa64a 0 55%, transparent 58%);
		pointer-events: none;
	}

	.go-tuft.t1 {
		left: 6%;
		bottom: 4%;
	}

	.go-tuft.t2 {
		right: 9%;
		bottom: 5%;
	}

	.go-tuft.t3 {
		right: 26%;
		bottom: 2.2%;
	}

	.go-flower {
		position: absolute;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ff9fb8 32% 68%, transparent 72%);
		z-index: 1;
		pointer-events: none;
	}

	.go-flower.f1 {
		left: 9%;
		bottom: 13%;
	}

	.go-flower.f2 {
		left: 22%;
		bottom: 8%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ffffff 32% 68%, transparent 72%);
	}

	.go-flower.f3 {
		right: 12%;
		bottom: 14%;
		background: radial-gradient(circle, #ffe07a 0 28%, #b9a2ea 32% 68%, transparent 72%);
	}

	.go-flower.f4 {
		right: 30%;
		bottom: 9%;
	}

	.go-stall {
		position: absolute;
		left: 50%;
		top: 5.1rem;
		width: min(86%, 32rem);
		height: 16.5rem;
		transform: translateX(-50%);
		z-index: 1;
		pointer-events: none;
	}

	.go-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.1rem;
		border-radius: 0.8rem 0.8rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(90deg, #f28b82 0 2rem, #fff7ea 2rem 4rem);
		box-shadow:
			0 0.28rem 0 rgba(150, 80, 60, 0.2),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.4);
	}

	.go-valance {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.02rem;
		display: flex;
		height: 0.75rem;
	}

	.go-valance b {
		flex: 1;
		border-radius: 0 0 999px 999px;
		background: #f28b82;
	}

	.go-valance b:nth-child(even) {
		background: #fff7ea;
		box-shadow: 0 0.12rem 0 rgba(150, 80, 60, 0.16);
	}

	.go-pole {
		position: absolute;
		top: 2.6rem;
		bottom: 0;
		width: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #c48d55, #e6b77e 55%, #b57c47);
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.go-pole.left {
		left: 0.55rem;
	}

	.go-pole.right {
		right: 0.55rem;
	}

	.go-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.6rem;
		height: 1.5rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #f0cb96 0%, #d8a567 45%, #b9824a 100%);
		border: 2px solid #a5713d;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.4),
			0 0.34rem 0 #8a5a2f,
			0 0.6rem 0.8rem rgba(80, 50, 20, 0.22);
		box-sizing: border-box;
	}

	.go-play {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: clamp(0.3rem, 1.2vw, 0.8rem);
		width: 100%;
		margin-top: auto;
		padding: 0 0.1rem 0.35rem;
		box-sizing: border-box;
	}

	.go-tray {
		position: relative;
		flex: 0 1 auto;
		min-width: min(7rem, 44%);
		max-width: min(17rem, 58%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		padding: 0.3rem 0.5rem 0.42rem;
		border-radius: 1rem;
		border: 2px solid #c99456;
		background: linear-gradient(180deg, #f8ddb0 0%, #ecc084 68%, #d3a064 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			0 0.38rem 0 #a9793f,
			0 0.62rem 0.85rem rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			box-shadow 220ms ease;
	}

	.go-tray.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #e7f7e1 0%, #c9ebc0 68%, #a8d99e 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.55),
			0 0.38rem 0 #5f9f63,
			0 0.62rem 0.85rem rgba(50, 110, 60, 0.24);
	}

	.go-tray-label {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8a5a2b;
		line-height: 1.1;
	}

	.go-tray.good .go-tray-label {
		color: #2f6b36;
	}

	.go-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: clamp(0.1rem, 0.7vw, 0.28rem);
		max-width: 100%;
	}

	.go-fruit {
		display: block;
		flex: none;
		width: clamp(2.3rem, 9vw, 3.55rem);
		height: clamp(2.3rem, 9vw, 3.55rem);
	}

	.go-fruit :global(svg),
	.go-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-plus {
		flex: none;
		align-self: center;
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 999px;
		background: #fff2d2;
		border: 2px solid #f2c56d;
		color: #b0651c;
		font-weight: 900;
		font-size: clamp(0.82rem, 2.8vw, 1.05rem);
		line-height: 1;
		box-shadow: 0 0.15rem 0 #dba444;
	}

	.go-basket {
		position: relative;
		flex: none;
		width: clamp(5.6rem, 17vw, 6.8rem);
		height: clamp(5.5rem, 16.6vw, 6.7rem);
		margin-bottom: 0.1rem;
		transition: filter 200ms ease;
	}

	.go-basket-handle {
		position: absolute;
		left: 24%;
		right: 24%;
		top: 3%;
		height: 44%;
		border: 0.4rem solid #c98f4c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.3);
		box-sizing: border-box;
	}

	.go-basket-body {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: 0;
		height: 72%;
		border-radius: 0.5rem 0.5rem 1.1rem 1.1rem;
		border: 2px solid #a86f36;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 95, 40, 0.28) 0 0.16rem,
				transparent 0.16rem 0.56rem
			),
			repeating-linear-gradient(0deg, rgba(150, 95, 40, 0.2) 0 0.14rem, transparent 0.14rem 0.5rem),
			linear-gradient(180deg, #e6b374 0%, #cf9755 55%, #b57c42 100%);
		box-shadow:
			inset 0 0.28rem 0 #f3d09f,
			0 0.32rem 0 #8d5c2c,
			0 0.56rem 0.8rem rgba(80, 50, 20, 0.26);
		box-sizing: border-box;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.go-basket-rim {
		position: absolute;
		left: -1%;
		right: -1%;
		top: 24%;
		height: 0.66rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f5d09c, #c98f4c);
		border: 2px solid #a86f36;
		box-shadow: 0 0.1rem 0 rgba(120, 70, 20, 0.24);
		z-index: 3;
		box-sizing: border-box;
		transition:
			border-color 200ms ease,
			background 200ms ease;
	}

	.go-basket-fruits {
		position: absolute;
		left: 13%;
		right: 13%;
		top: 17%;
		bottom: 16%;
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 2;
	}

	.go-mini {
		display: block;
		width: 76%;
		aspect-ratio: 1;
		animation: one-more-pop 440ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.go-basket-tag {
		position: absolute;
		left: 50%;
		top: -1.05rem;
		transform: translateX(-50%);
		z-index: 4;
		display: grid;
		place-items: center;
		min-width: 2.15rem;
		height: 1.95rem;
		padding: 0 0.4rem;
		border-radius: 0.55rem;
		background: #fff8e8;
		border: 2px dashed #d9a85a;
		color: #b0651c;
		font-weight: 900;
		font-size: 1rem;
		box-shadow: 0 0.15rem 0 #d9b27c;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			border-color 200ms ease;
	}

	.go-basket-tag::before {
		content: '';
		position: absolute;
		top: -0.5rem;
		left: 50%;
		width: 2px;
		height: 0.42rem;
		margin-left: -1px;
		background: #c99456;
	}

	.go-tag-q {
		font-style: normal;
		opacity: 0.65;
	}

	.go-tag-coin {
		font-style: normal;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #fff3c4, #f6c04f 55%, #d8962c);
		border: 2px solid #b97b1e;
		color: #5d3a0c;
		font-size: 0.98rem;
		line-height: 1;
		animation: one-more-tag-hop 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}

	.go-basket.good {
		animation: one-more-basket-bounce 380ms ease;
	}

	.go-basket.good .go-basket-body {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.28rem 0 #f3d09f,
			0 0.32rem 0 #5f9f63,
			0 0 0.95rem 0.2rem rgba(111, 191, 115, 0.55);
	}

	.go-basket.good .go-basket-rim {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #dcf5d4, #8fd08f);
	}

	.go-basket.good .go-basket-tag {
		border-style: solid;
		border-color: #e0ac3e;
		background: #ffe9b0;
		color: #7a4a12;
	}

	.go-coins {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: clamp(0.55rem, 2.6vw, 1rem);
		flex-wrap: wrap;
		width: 100%;
		margin-top: 0.55rem;
		padding: 0.15rem 0 0.1rem;
	}

	.go-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(3.7rem, 13vw, 4.5rem);
		height: clamp(3.7rem, 13vw, 4.5rem);
		min-width: 3.5rem;
		min-height: 3.5rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #c8892a;
		background: radial-gradient(
			circle at 36% 30%,
			#fff6cf 0 12%,
			#ffd978 34%,
			#f2b542 72%,
			#dc982c 100%
		);
		color: #5d3a0c;
		font: inherit;
		font-weight: 900;
		font-size: clamp(1.6rem, 6vw, 2.05rem);
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.35),
			inset 0 0 0 0.32rem rgba(201, 137, 42, 0.55),
			0 0.3rem 0 #a86c1f,
			0 0.55rem 0.8rem rgba(120, 70, 15, 0.25);
		transition:
			transform 150ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease,
			filter 160ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		box-sizing: border-box;
	}

	.go-coin-rim {
		position: absolute;
		inset: 0.22rem;
		border-radius: 50%;
		border: 2px dashed rgba(140, 85, 20, 0.45);
		pointer-events: none;
	}

	.go-coin-num {
		position: relative;
		z-index: 1;
		display: block;
		line-height: 1;
	}

	.go-coin:hover:not(:disabled) {
		transform: translateY(-2px) rotate(-2deg);
		filter: brightness(1.04);
	}

	.go-coin:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.35),
			inset 0 0 0 0.32rem rgba(201, 137, 42, 0.55),
			0 0.1rem 0 #a86c1f;
	}

	.go-coin:focus-visible,
	.tf-block:focus-visible,
	.bn-card:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.go-coin:disabled {
		cursor: default;
	}

	.go-coin.good {
		border-color: #6fbf73;
		background: radial-gradient(
			circle at 36% 30%,
			#ffffff 0 12%,
			#dcf5d4 34%,
			#9fd998 72%,
			#6fbf73 100%
		);
		color: #23522a;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.45),
			inset 0 0 0 0.32rem rgba(95, 159, 99, 0.55),
			0 0.3rem 0 #4f9a55,
			0 0.55rem 0.8rem rgba(50, 110, 60, 0.28);
		animation: one-more-good-hop 520ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.go-coin.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 36% 30%,
			#ffffff 0 12%,
			#ffe2df 34%,
			#f2a39c 72%,
			#e4574f 100%
		);
		color: #6e1f1b;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.4),
			inset 0 0 0 0.32rem rgba(190, 70, 60, 0.5),
			0 0.3rem 0 #b93a34,
			0 0.55rem 0.8rem rgba(160, 60, 50, 0.28);
		animation: one-more-shake 420ms ease;
	}

	/* ── B — Ten-frame garden row ─────────────────────────────────────────── */
	.tf-stage {
		position: relative;
		min-height: 27.5rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #c9ddd6;
		overflow: hidden;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #bfe8f2;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.tf-stage[data-feedback='correct'] {
		border-color: #b9dcb1;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.tf-stage[data-feedback='wrong'] {
		border-color: #efbdb6;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.tf-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #aee2ee 0%, #eaf9ef 96%);
		pointer-events: none;
		z-index: 0;
	}

	.tf-sun {
		position: absolute;
		left: 1.35rem;
		top: 1rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 45% 45%, #fffbe0 0 40%, #ffe38a 70%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 236, 160, 0.45),
			0 0 0 0.9rem rgba(255, 236, 160, 0.2);
		z-index: 1;
		pointer-events: none;
	}

	.tf-cloud {
		position: absolute;
		z-index: 1;
		width: 3rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: one-more-cloud-drift 10s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.tf-cloud::before,
	.tf-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.tf-cloud::before {
		width: 1.35rem;
		height: 1.35rem;
		left: 0.42rem;
		top: -0.58rem;
	}

	.tf-cloud::after {
		width: 1rem;
		height: 1rem;
		left: 1.45rem;
		top: -0.38rem;
	}

	.tf-cloud.c1 {
		left: 24%;
		top: 1.7rem;
	}

	.tf-cloud.c2 {
		right: 14%;
		top: 2.7rem;
		width: 2.4rem;
		height: 0.95rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
		opacity: 0.84;
	}

	.tf-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.tf-hill.back {
		left: -5rem;
		right: -4rem;
		bottom: 31%;
		height: 40%;
		background: linear-gradient(180deg, #c5e9d6, #a8dcc4);
	}

	.tf-hill.front {
		left: -3rem;
		right: -6rem;
		bottom: 25%;
		height: 34%;
		background: linear-gradient(180deg, #a5dcc6, #8bcdb6);
	}

	.tf-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 49%;
		background: linear-gradient(180deg, #a3d9a8 0%, #86c993 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tf-bed {
		position: absolute;
		left: -1rem;
		right: -1rem;
		bottom: 3%;
		height: 15%;
		border-radius: 50%;
		background:
			repeating-linear-gradient(90deg, rgba(120, 84, 50, 0.34) 0 0.5rem, transparent 0.5rem 1.4rem),
			linear-gradient(180deg, #c99b68 0%, #a87a4c 100%);
		opacity: 0.85;
		z-index: 1;
		pointer-events: none;
	}

	.tf-trellis {
		position: absolute;
		right: 0.7rem;
		top: 4.6rem;
		width: 3.2rem;
		height: 5.2rem;
		border-radius: 0.5rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.85) 0 0.24rem,
				transparent 0.24rem 0.8rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.8) 0 0.22rem,
				transparent 0.22rem 0.72rem
			);
		opacity: 0.75;
		z-index: 1;
		pointer-events: none;
	}

	.tf-sprout {
		position: absolute;
		width: 0.9rem;
		height: 0.9rem;
		z-index: 2;
		background:
			radial-gradient(ellipse at 18% 80%, #4f9a55 0 55%, transparent 58%),
			radial-gradient(ellipse at 82% 80%, #69b56b 0 55%, transparent 58%);
		pointer-events: none;
	}

	.tf-sprout.s1 {
		left: 8%;
		bottom: 11%;
	}

	.tf-sprout.s2 {
		left: 26%;
		bottom: 9%;
	}

	.tf-sprout.s3 {
		right: 34%;
		bottom: 12%;
	}

	.tf-sprout.s4 {
		right: 17%;
		bottom: 9%;
	}

	.tf-sprout.s5 {
		right: 5%;
		bottom: 12%;
	}

	.tf-flower {
		position: absolute;
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ffffff 32% 68%, transparent 72%);
		z-index: 1;
		pointer-events: none;
	}

	.tf-flower.f1 {
		left: 11%;
		bottom: 19%;
	}

	.tf-flower.f2 {
		right: 12%;
		bottom: 18%;
		background: radial-gradient(circle, #ffe07a 0 28%, #9ecdf2 32% 68%, transparent 72%);
	}

	.tf-flower.f3 {
		left: 38%;
		bottom: 21%;
		background: radial-gradient(circle, #ffe07a 0 28%, #f8b8c8 32% 68%, transparent 72%);
	}

	.tf-play {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		width: 100%;
		margin-top: auto;
	}

	.tf-crate {
		flex: 0 1 21rem;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.34rem 0.4rem 0.4rem;
		border-radius: 1.15rem;
		border: 2px solid #b7854e;
		background: linear-gradient(180deg, #f0d3a6 0%, #dcb37c 60%, #c99a60 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.45),
			0 0.36rem 0 #9c6d3c,
			0 0.62rem 0.85rem rgba(70, 50, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.tf-crate.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.45),
			0 0.36rem 0 #5f9f63,
			0 0 0 4px rgba(111, 191, 115, 0.28),
			0 0.62rem 0.85rem rgba(50, 110, 60, 0.24);
	}

	.tf-crate-label {
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7d5026;
		line-height: 1.1;
		transition: color 200ms ease;
	}

	.tf-crate.good .tf-crate-label {
		color: #2f6b36;
	}

	.tf-tenframe {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 0.9vw, 0.36rem);
		width: 100%;
		padding: clamp(0.26rem, 0.9vw, 0.4rem);
		border-radius: 0.85rem;
		border: 2px solid #b7854e;
		background: linear-gradient(180deg, #e8c797 0%, #d2a36a 100%);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.4);
		box-sizing: border-box;
		transition: border-color 200ms ease;
	}

	.tf-crate.good .tf-tenframe {
		border-color: #6fbf73;
	}

	.tf-cell {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 0.6rem;
		border: 2px dashed #e2cba4;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.tf-cell.filled {
		border-style: solid;
		border-color: #e7cfa8;
		background: #fffdf6;
	}

	.tf-cell.add-cell {
		border-color: #e3a83e;
		background: #fff2d2;
		box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.2);
	}

	.tf-cell.added {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.tf-cell.unused {
		border-color: #eadfc9;
		background: rgba(255, 250, 240, 0.5);
		opacity: 0.72;
	}

	.tf-plus {
		font-size: clamp(0.72rem, 2.6vw, 0.95rem);
		font-weight: 900;
		color: #b0651c;
		line-height: 1;
	}

	.tf-fruit,
	.tf-mini {
		display: block;
		width: 86%;
		height: 86%;
	}

	.tf-fruit :global(svg),
	.tf-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tf-mini {
		animation: one-more-pop 440ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.tf-count {
		font-size: 0.82rem;
		font-weight: 800;
		color: #6b4520;
		line-height: 1.1;
		letter-spacing: 0.02em;
		transition: color 200ms ease;
	}

	.tf-crate.good .tf-count {
		color: #2f6b36;
	}

	.tf-slot {
		flex: 0 0 5.6rem;
		align-self: stretch;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		padding: 0.4rem 0.3rem;
		border-radius: 1rem;
		border: 2.5px dashed #dfa84e;
		background: rgba(255, 250, 240, 0.86);
		box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.tf-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0 0 4px rgba(245, 166, 35, 0.28);
		transform: translateY(-2px);
	}

	.tf-slot.won {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0 0 4px rgba(111, 191, 115, 0.26);
	}

	.tf-slot-label {
		font-size: 0.68rem;
		font-weight: 900;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #a86a1c;
		line-height: 1.1;
		text-align: center;
	}

	.tf-slot.won .tf-slot-label {
		color: #2f6b36;
	}

	.tf-slot-well {
		display: grid;
		place-items: center;
		width: clamp(2.6rem, 9vw, 3.2rem);
		height: clamp(2.6rem, 9vw, 3.2rem);
		border-radius: 0.8rem;
		background: #fffdf7;
		border: 2px dashed #d9b27c;
		box-sizing: border-box;
	}

	.tf-slot.won .tf-slot-well {
		border-style: solid;
		border-color: #6fbf73;
		background: #ffffff;
	}

	.tf-slot-dash {
		width: 1.1rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #e0bd86;
	}

	.tf-slot-num {
		font-size: clamp(1.3rem, 4.6vw, 1.65rem);
		font-weight: 900;
		color: #23522a;
		line-height: 1;
		animation: one-more-tag-hop 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}

	.tf-blocks {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: clamp(0.5rem, 2.4vw, 0.85rem);
		flex-wrap: wrap;
		width: 100%;
		margin-top: 0.7rem;
		padding: 0.15rem 0 0.1rem;
	}

	.tf-block {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(3.6rem, 13vw, 4.4rem);
		height: clamp(3.6rem, 13vw, 4.4rem);
		min-width: 3.4rem;
		min-height: 3.4rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 3px solid #3c8e9b;
		background: linear-gradient(180deg, #eef9fb 0%, #c4e8ee 48%, #9fd7e0 100%);
		color: #17525c;
		font: inherit;
		font-weight: 900;
		font-size: clamp(1.6rem, 6vw, 2.05rem);
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.72),
			inset 0 -0.24rem 0 rgba(60, 142, 155, 0.22),
			0 0.32rem 0 #2f7c88,
			0 0.58rem 0.8rem rgba(30, 90, 100, 0.25);
		transition:
			transform 150ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease,
			filter 160ms ease;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		box-sizing: border-box;
	}

	.tf-block-face {
		position: relative;
		z-index: 1;
		display: block;
		line-height: 1;
	}

	.tf-block:hover:not(:disabled) {
		transform: translateY(-2px);
		filter: brightness(1.03);
	}

	.tf-block:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.72),
			0 0.1rem 0 #2f7c88;
	}

	.tf-block:disabled {
		cursor: default;
	}

	.tf-block.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #ffffff 0%, #dcf5d4 48%, #9fd998 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.75),
			0 0.32rem 0 #4f9a55,
			0 0.58rem 0.8rem rgba(50, 110, 60, 0.28);
		animation: one-more-good-hop 520ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.tf-block.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffffff 0%, #ffe2df 48%, #f2a39c 100%);
		color: #6e1f1b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7),
			0 0.32rem 0 #b93a34,
			0 0.58rem 0.8rem rgba(160, 60, 50, 0.28);
		animation: one-more-shake 420ms ease;
	}

	.tf-burst {
		top: 46%;
		left: 42%;
	}

	/* ── C — Bunny's next plate ───────────────────────────────────────────── */
	.bn-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e7d4e8;
		overflow: hidden;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #e9dcff;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.bn-stage[data-feedback='correct'] {
		border-color: #b9dcb1;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.bn-stage[data-feedback='wrong'] {
		border-color: #efbdb6;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.bn-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #d6ccff 0%, #ffe3ee 55%, #fff7e2 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bn-sun {
		position: absolute;
		right: 1.4rem;
		top: 1.6rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe2 0 38%, #ffe08a 70%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 232, 160, 0.45),
			0 0 0 0.9rem rgba(255, 232, 160, 0.2);
		z-index: 1;
		pointer-events: none;
	}

	.bn-cloud {
		position: absolute;
		z-index: 1;
		width: 3rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: one-more-cloud-drift 10.5s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.bn-cloud::before,
	.bn-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.bn-cloud::before {
		width: 1.35rem;
		height: 1.35rem;
		left: 0.42rem;
		top: -0.58rem;
	}

	.bn-cloud::after {
		width: 1rem;
		height: 1rem;
		left: 1.45rem;
		top: -0.38rem;
	}

	.bn-cloud.c1 {
		left: 12%;
		top: 2.4rem;
	}

	.bn-cloud.c2 {
		right: 22%;
		top: 3.4rem;
		width: 2.3rem;
		height: 0.9rem;
		animation-duration: 12.5s;
		animation-direction: alternate-reverse;
		opacity: 0.82;
	}

	.bn-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.bn-hill.back {
		left: -5rem;
		right: -4rem;
		bottom: 31%;
		height: 40%;
		background: linear-gradient(180deg, #d9d0f6, #c6b9ef);
	}

	.bn-hill.front {
		left: -3rem;
		right: -6rem;
		bottom: 25%;
		height: 34%;
		background: linear-gradient(180deg, #c3e3c4, #a9d8b4);
	}

	.bn-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 49%;
		background: linear-gradient(180deg, #b6e3b4 0%, #9bd5a4 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bn-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.34rem;
		display: flex;
		justify-content: center;
		gap: clamp(0.3rem, 1.6vw, 0.8rem);
		z-index: 1;
		pointer-events: none;
	}

	.bn-bunting::before {
		content: '';
		position: absolute;
		left: 6%;
		right: 6%;
		top: 0;
		height: 2px;
		background: rgba(120, 95, 160, 0.35);
		border-radius: 999px;
	}

	.bn-bunting i {
		width: clamp(0.72rem, 2.6vw, 1rem);
		height: clamp(1rem, 3.6vw, 1.32rem);
		background: #b9a2ea;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		animation: one-more-flag-sway 3.4s ease-in-out infinite alternate;
	}

	.bn-bunting i:nth-child(even) {
		background: #f6b3c8;
		animation-delay: 0.5s;
	}

	.bn-bunting i:nth-child(3n) {
		background: #f8cf7a;
		animation-delay: 0.9s;
	}

	.bn-bunting i:nth-child(4n) {
		background: #9fdcbf;
		animation-delay: 0.3s;
	}

	.bn-bunting i:nth-child(5n) {
		background: #9ecdf2;
		animation-delay: 0.7s;
	}

	.bn-blanket {
		position: absolute;
		left: 50%;
		bottom: 5.4rem;
		width: 94%;
		max-width: 34rem;
		height: 13.5rem;
		transform: translateX(-50%) perspective(30rem) rotateX(38deg);
		border-radius: 1.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.55) 0 1.6rem,
				transparent 1.6rem 3.2rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.45) 0 1.6rem,
				transparent 1.6rem 3.2rem
			),
			linear-gradient(135deg, #d9c8f6 0%, #c9b3f0 100%);
		box-shadow:
			0 0.5rem 0 rgba(120, 95, 160, 0.18),
			0 1rem 1.4rem rgba(90, 70, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.bn-flower {
		position: absolute;
		width: 0.68rem;
		height: 0.68rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ffffff 32% 68%, transparent 72%);
		z-index: 1;
		pointer-events: none;
	}

	.bn-flower.f1 {
		left: 5%;
		bottom: 18%;
	}

	.bn-flower.f2 {
		right: 7%;
		bottom: 19%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ffb3c8 32% 68%, transparent 72%);
	}

	.bn-flower.f3 {
		left: 13%;
		bottom: 9%;
		background: radial-gradient(circle, #ffe07a 0 28%, #ffb3c8 32% 68%, transparent 72%);
	}

	.bn-flower.f4 {
		right: 15%;
		bottom: 8%;
		background: radial-gradient(circle, #ffe07a 0 28%, #b9a2ea 32% 68%, transparent 72%);
	}

	.bn-flower.f5 {
		left: 4%;
		bottom: 30%;
		background: radial-gradient(circle, #ffe07a 0 28%, #b9a2ea 32% 68%, transparent 72%);
	}

	.bn-play {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		width: 100%;
		margin-top: auto;
	}

	.bn-bunny {
		position: relative;
		width: clamp(4.4rem, 15vw, 6.1rem);
		height: clamp(4.4rem, 15vw, 6.1rem);
		z-index: 3;
		transform-origin: 50% 92%;
	}

	.bn-bunny-glow {
		position: absolute;
		inset: 4%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.8) 0%, rgba(255, 214, 110, 0) 70%);
		opacity: 0;
		transition:
			opacity 220ms ease,
			transform 220ms ease;
		z-index: -1;
	}

	.bn-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bn-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.26rem 0.32rem rgba(110, 70, 100, 0.25));
	}

	.bn-bunny.cheer {
		animation: one-more-bunny-hop 620ms cubic-bezier(0.3, 1.25, 0.45, 1);
	}

	.bn-bunny.happy .bn-bunny-glow {
		opacity: 1;
		transform: scale(1.16);
	}

	.bn-plates {
		display: flex;
		align-items: stretch;
		justify-content: center;
		gap: clamp(0.35rem, 1.6vw, 0.6rem);
		width: 100%;
	}

	.bn-plate {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 14.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.34rem 0.4rem 0.5rem;
		border-radius: 1.7rem;
		border: 4px solid #e7dcf7;
		background: radial-gradient(ellipse at 50% 40%, #ffffff 0 58%, #f6f1ff 80%, #e6dcfa 100%);
		box-shadow:
			inset 0 0 0 3px #ffffff,
			inset 0 -0.3rem 0 rgba(160, 140, 200, 0.15),
			0 0.4rem 0 #d7c8ef,
			0 0.65rem 0.9rem rgba(90, 70, 130, 0.2);
		box-sizing: border-box;
		transition:
			border-color 200ms ease,
			background 200ms ease,
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.bn-plate.first.good {
		border-color: #6fbf73;
		background: radial-gradient(ellipse at 50% 40%, #ffffff 0 58%, #eef9ea 80%, #d5f0cf 100%);
		box-shadow:
			inset 0 0 0 3px #ffffff,
			0 0.4rem 0 #5f9f63,
			0 0 0 4px rgba(111, 191, 115, 0.22),
			0 0.65rem 0.9rem rgba(50, 110, 60, 0.2);
	}

	.bn-plate.next.hot {
		border-color: #f5a623;
		transform: translateY(-3px);
		box-shadow:
			inset 0 0 0 3px #ffffff,
			0 0.4rem 0 #e0ac3e,
			0 0 0 5px rgba(245, 166, 35, 0.28),
			0 0.65rem 0.9rem rgba(90, 70, 130, 0.2);
	}

	.bn-plate.next.filled {
		border-color: #6fbf73;
		background: radial-gradient(ellipse at 50% 40%, #ffffff 0 58%, #eef9ea 80%, #cfeecc 100%);
		box-shadow:
			inset 0 0 0 3px #ffffff,
			0 0.4rem 0 #5f9f63,
			0 0 0 4px rgba(111, 191, 115, 0.22),
			0 0.65rem 0.9rem rgba(50, 110, 60, 0.2);
	}

	.bn-plate-label {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #8b6fa8;
		line-height: 1.15;
		text-align: center;
		transition: color 200ms ease;
	}

	.bn-plate.good .bn-plate-label {
		color: #2f6b36;
	}

	.bn-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: clamp(0.08rem, 0.6vw, 0.24rem);
		width: 100%;
		min-height: clamp(3.3rem, 13vw, 4.7rem);
	}

	.bn-fruit {
		display: block;
		flex: none;
		width: clamp(2.25rem, 9vw, 3.45rem);
		height: clamp(2.25rem, 9vw, 3.45rem);
	}

	.bn-fruit :global(svg),
	.bn-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bn-plate-well {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-height: clamp(3.5rem, 13.5vw, 4.7rem);
		padding: 0.15rem;
		border-radius: 1rem;
		border: 2px dashed #d8c4f0;
		background: rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background 180ms ease;
	}

	.bn-plate.next.filled .bn-plate-well {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.bn-empty-plus {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 2px solid #efc26c;
		background: #fff3d6;
		color: #b0651c;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.14rem 0 #dba444;
	}

	.bn-mini {
		display: block;
		width: clamp(2.4rem, 9.2vw, 3.5rem);
		height: clamp(2.4rem, 9.2vw, 3.5rem);
		animation: one-more-pop 440ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.bn-card-token {
		position: absolute;
		top: -0.8rem;
		right: -0.3rem;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 1.95rem;
		height: 1.95rem;
		padding: 0 0.3rem;
		border-radius: 0.55rem;
		border: 2px solid #efc26c;
		background: #fff3d6;
		color: #7a4a12;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.15rem 0 #dba444;
		box-sizing: border-box;
		animation: one-more-tag-hop 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}

	.bn-cards {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: clamp(0.5rem, 2.4vw, 0.85rem);
		flex-wrap: wrap;
		width: 100%;
		margin-top: 0.75rem;
		padding: 0.15rem 0 0.1rem;
	}

	.bn-card {
		position: relative;
		display: grid;
		place-items: center;
		width: clamp(3.7rem, 13vw, 4.5rem);
		height: clamp(4.2rem, 14.5vw, 5rem);
		min-width: 3.5rem;
		min-height: 4rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 3px solid #cbb6ea;
		background: linear-gradient(180deg, #ffffff 0%, #fbf5ff 62%, #efe3ff 100%);
		color: #5a3d86;
		font: inherit;
		font-weight: 900;
		font-size: clamp(1.65rem, 6.2vw, 2.05rem);
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.2rem 0 #ffffff,
			0 0.32rem 0 #b9a2de,
			0 0.58rem 0.8rem rgba(90, 60, 140, 0.22);
		transition:
			transform 150ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease,
			filter 160ms ease;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		box-sizing: border-box;
	}

	.bn-card-band {
		position: absolute;
		left: 22%;
		right: 22%;
		top: 0.32rem;
		height: 0.24rem;
		border-radius: 999px;
		background: #f4a3a3;
		opacity: 0.8;
	}

	.bn-card:nth-child(2) .bn-card-band {
		background: #f5c56b;
	}

	.bn-card:nth-child(3) .bn-card-band {
		background: #8fd6b0;
	}

	.bn-card:nth-child(4) .bn-card-band {
		background: #8cc4ee;
	}

	.bn-card-num {
		position: relative;
		z-index: 1;
		display: block;
		line-height: 1;
	}

	.bn-card:hover:not(:disabled) {
		transform: translateY(-2px) rotate(-1.5deg);
		filter: brightness(1.02);
	}

	.bn-card:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow:
			inset 0 0.2rem 0 #ffffff,
			0 0.1rem 0 #b9a2de;
	}

	.bn-card:disabled {
		cursor: default;
	}

	.bn-card.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #ffffff 0%, #eef9ea 62%, #d5f0cf 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.2rem 0 #ffffff,
			0 0.32rem 0 #4f9a55,
			0 0.58rem 0.8rem rgba(50, 110, 60, 0.26);
		animation: one-more-good-hop 520ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.bn-card.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffffff 0%, #ffe9e7 62%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow:
			inset 0 0.2rem 0 #ffffff,
			0 0.32rem 0 #b93a34,
			0 0.58rem 0.8rem rgba(160, 60, 50, 0.26);
		animation: one-more-shake 420ms ease;
	}

	.bn-win-art {
		width: 10.8rem;
	}

	/* ── Scene tray ───────────────────────────────────────────────────────── */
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

	/* ── Fixed dev-only switcher ──────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.8rem;
		transform: translateX(-50%);
		z-index: 70;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		max-width: calc(100vw - 1rem);
		padding: 0.3rem 0.4rem;
		border-radius: 999px;
		border: 1.5px solid #e6cfa8;
		background: rgba(255, 251, 242, 0.96);
		box-shadow: 0 0.35rem 0.9rem rgba(90, 60, 25, 0.22);
		backdrop-filter: blur(6px);
		box-sizing: border-box;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 2px solid #e8c98d;
		background: #fff3d6;
		color: #7a4a12;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		transition:
			background 140ms ease,
			transform 140ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-switcher-arrow:hover {
		background: #ffe6b0;
		transform: translateY(-1px);
	}

	.proto-switcher-arrow:active {
		transform: translateY(1px);
	}

	.proto-switcher-label {
		min-width: 0;
		padding: 0 0.25rem;
		font-size: 0.78rem;
		font-weight: 700;
		color: #6b4a22;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-label strong {
		display: inline-grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		margin-right: 0.1rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.78rem;
		vertical-align: middle;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes one-more-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes one-more-flag-sway {
		from {
			transform: rotate(-4deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes one-more-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(0.45) rotate(var(--rot));
		}
	}

	@keyframes one-more-pop {
		0% {
			opacity: 0;
			transform: translateY(0.9rem) scale(0.25) rotate(-16deg);
		}
		62% {
			opacity: 1;
			transform: translateY(-0.24rem) scale(1.12) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes one-more-tag-hop {
		0% {
			opacity: 0;
			transform: translateY(1.2rem) scale(0.45) rotate(-18deg);
		}
		62% {
			opacity: 1;
			transform: translateY(-0.18rem) scale(1.1) rotate(3deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes one-more-basket-bounce {
		0% {
			transform: translateY(0) scale(1, 1);
		}
		35% {
			transform: translateY(-0.4rem) scale(1.03, 0.97);
		}
		70% {
			transform: translateY(0.12rem) scale(0.99, 1.01);
		}
		100% {
			transform: translateY(0) scale(1, 1);
		}
	}

	@keyframes one-more-good-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.55rem) scale(1.1) rotate(-4deg);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98) rotate(1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes one-more-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.38rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.38rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.26rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.26rem) rotate(2deg);
		}
	}

	@keyframes one-more-bunny-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		28% {
			transform: translateY(-0.9rem) scale(1.05, 0.97) rotate(-4deg);
		}
		52% {
			transform: translateY(0) scale(0.97, 1.04) rotate(2deg);
		}
		74% {
			transform: translateY(-0.35rem) scale(1.02, 0.99) rotate(-1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 900px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}

		.proto-state dl {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.3rem 0.9rem;
		}
	}

	@media (max-width: 680px) {
		.proto-banner {
			padding: 0.9rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			padding: 0.5rem 0.65rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.75rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.82rem;
		}

		.go-helper,
		.tf-helper,
		.bn-helper {
			font-size: 0.8rem;
			padding: 0.26rem 0.65rem;
		}

		.go-stage,
		.tf-stage,
		.bn-stage {
			min-height: 25rem;
			padding: 0.55rem 0.5rem 0.55rem;
		}

		.go-tree {
			left: 0.2rem;
			top: 4.2rem;
			width: 4.2rem;
			height: 6.4rem;
		}

		.go-trunk {
			height: 2.7rem;
			width: 0.95rem;
			margin-left: -0.475rem;
		}

		.go-stall {
			top: 4.9rem;
			height: 14.5rem;
			width: 92%;
		}

		.go-awning {
			height: 1.85rem;
			background: repeating-linear-gradient(90deg, #f28b82 0 1.5rem, #fff7ea 1.5rem 3rem);
		}

		.go-valance {
			top: 1.78rem;
		}

		.go-sun {
			right: 1rem;
			top: 0.9rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.go-fence,
		.tf-trellis {
			display: none;
		}

		.tf-play {
			flex-direction: column;
			gap: 0.5rem;
		}

		.tf-crate {
			flex: 0 1 auto;
			width: 100%;
			max-width: 21rem;
		}

		.tf-slot {
			flex: 0 0 auto;
			align-self: stretch;
			flex-direction: row;
			width: 100%;
			gap: 0.5rem;
			min-height: 3.3rem;
			padding: 0.3rem 0.5rem;
		}

		.tf-slot-well {
			width: 2.4rem;
			height: 2.4rem;
		}

		.bn-blanket {
			bottom: 5rem;
			height: 12rem;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.9rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.cue-item figcaption {
			font-size: 0.56rem;
		}

		.proto-switcher {
			bottom: 0.55rem;
			font-size: 0.74rem;
		}

		.proto-switcher-label {
			font-size: 0.72rem;
		}
	}

	@media (max-width: 370px) {
		.go-helper,
		.tf-helper,
		.bn-helper {
			font-size: 0.76rem;
		}

		.proto-switcher-label {
			max-width: 11.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after {
			animation: none !important;
			transition: none !important;
		}

		.go-burst,
		.tf-burst,
		.bn-burst,
		.go-spark,
		.tf-spark,
		.bn-spark {
			display: none !important;
		}

		.tf-ghost,
		.bn-ghost {
			transform: translate(-50%, -50%) !important;
		}

		.tf-ghost,
		.bn-ghost {
			animation: none !important;
		}

		.proto-tab:hover,
		.go-coin:hover:not(:disabled),
		.tf-block:hover:not(:disabled),
		.bn-card:hover:not(:disabled),
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
