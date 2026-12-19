<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One less redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the shared realistic fruit.* (and face.happy bunny) stickers:
	 *   A Orchard one-less cart  — tap the wooden number coin; one fruit hops off the crate into a −1 basket.
	 *   B Bunny's garden stall   — drag or tap the pastel number card for Bunny; the last fruit leaves a dashed spot.
	 *   C Pond stepping stones   — tap a stone on the numbered path; the frog hops back one stone to it.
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
	const HOP_MS = 320;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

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
	const ocTimers = makeTimers();
	const bnTimers = makeTimers();
	const pdTimers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}
	function equationFor(board: OneLessDemoBoard, feedback: 'correct' | 'wrong' | null): string {
		return feedback === 'correct'
			? `${board.shown} − 1 = ${board.answer}`
			: `${board.shown} − 1 = ?`;
	}

	// ── A — Orchard one-less cart ───────────────────────────────────────────
	let ocBoard = $state(0);
	let ocPips = $state<boolean[]>([false, false, false]);
	let ocDone = $state(false);
	let ocFeedback = $state<'correct' | 'wrong' | null>(null);
	let ocWrong = $state<number | null>(null);
	let ocRight = $state<number | null>(null);
	let ocMisses = $state(0);
	let ocHop = $state(false);

	const ocCurrent = $derived(DEMO_BOARDS[ocBoard] ?? DEMO_BOARDS[0]);
	const ocPipCount = $derived(ocPips.filter(Boolean).length);
	const ocHelper = $derived.by(() => {
		const c = ocCurrent;
		if (ocFeedback === 'correct')
			return `One less than ${c.shown} is ${c.answer}! One ${c.fruit} hopped into the −1 basket.`;
		return `Count the ${c.shown} ${pluralFruit(c.fruit)} in the crate, then tap the wooden coin for one less.`;
	});

	function ocStart(): void {
		ocTimers.clear();
		ocBoard = 0;
		ocPips = [false, false, false];
		ocDone = false;
		ocFeedback = null;
		ocWrong = null;
		ocRight = null;
		ocMisses = 0;
		ocHop = false;
	}
	function ocAnswer(value: number): void {
		if (ocDone || ocFeedback !== null) return;
		const board = ocBoard;
		if (value === ocCurrent.answer) {
			ocWrong = null;
			ocRight = value;
			ocFeedback = 'correct';
			ocHop = true;
			ocTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				ocPips = ocPips.map((done, index) => (index === board ? true : done));
				ocFeedback = null;
				ocRight = null;
				ocHop = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					ocDone = true;
				} else {
					ocBoard = board + 1;
				}
			});
		} else {
			ocRight = null;
			ocWrong = value;
			ocFeedback = 'wrong';
			ocMisses += 1;
			ocTimers.later(WRONG_MS, () => {
				if (!alive) return;
				ocFeedback = null;
				ocWrong = null;
			});
		}
	}

	// ── B — Bunny's garden stall ────────────────────────────────────────────
	let bnBoard = $state(0);
	let bnPips = $state<boolean[]>([false, false, false]);
	let bnDone = $state(false);
	let bnFeedback = $state<'correct' | 'wrong' | null>(null);
	let bnWrong = $state<number | null>(null);
	let bnRight = $state<number | null>(null);
	let bnMisses = $state(0);
	let bnHop = $state(false);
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
	const bnPipCount = $derived(bnPips.filter(Boolean).length);
	const bnTaken = $derived(bnFeedback === 'correct' && bnRight !== null);
	const bnHelper = $derived.by(() => {
		const c = bnCurrent;
		if (bnFeedback === 'correct')
			return `One less than ${c.shown} is ${c.answer}! Bunny hopped for joy.`;
		return `Count the ${c.shown} ${pluralFruit(c.fruit)} on Bunny's plate. Drag the card for one less to Bunny's board — or just tap it.`;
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
		bnHop = false;
		resetBnDrag();
	}
	function bnAnswer(value: number): void {
		if (bnDone || bnFeedback !== null) return;
		resetBnDrag();
		const board = bnBoard;
		if (value === bnCurrent.answer) {
			bnWrong = null;
			bnRight = value;
			bnFeedback = 'correct';
			bnHop = true;
			bnTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				bnPips = bnPips.map((done, index) => (index === board ? true : done));
				bnFeedback = null;
				bnRight = null;
				bnHop = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					bnDone = true;
				} else {
					bnBoard = board + 1;
				}
			});
		} else {
			bnRight = null;
			bnWrong = value;
			bnFeedback = 'wrong';
			bnMisses += 1;
			bnTimers.later(WRONG_MS, () => {
				if (!alive) return;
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
		bnHover = !!under?.closest?.('.bn-drop');
	}
	function bnUp(event: PointerEvent): void {
		if (bnPointerId === -1 || event.pointerId !== bnPointerId) return;
		const value = bnDragValue;
		const wasMoved = bnMoved;
		const over = bnHover;
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const droppedOn = !!under?.closest?.('.bn-drop');
		resetBnDrag();
		if (wasMoved) {
			bnSuppressClick = true;
			setTimeout(() => {
				bnSuppressClick = false;
			}, 0);
			if (value !== null && (over || droppedOn) && !bnDone && bnFeedback === null) bnAnswer(value);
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

	// ── C — Pond stepping stones ────────────────────────────────────────────
	let pdBoard = $state(0);
	let pdPips = $state<boolean[]>([false, false, false]);
	let pdDone = $state(false);
	let pdFeedback = $state<'correct' | 'wrong' | null>(null);
	let pdWrong = $state<number | null>(null);
	let pdRight = $state<number | null>(null);
	let pdMisses = $state(0);
	let pdFrogAt = $state(DEMO_BOARDS[0].shown);
	let pdHopping = $state(false);
	let pdLanded = $state(false);

	const pdCurrent = $derived(DEMO_BOARDS[pdBoard] ?? DEMO_BOARDS[0]);
	const pdPipCount = $derived(pdPips.filter(Boolean).length);
	const pdStones = $derived.by(() => {
		const c = pdCurrent;
		return Array.from({ length: c.maxOption }, (_, index) => {
			const value = index + 1;
			const landed = pdLanded && value === c.answer && pdFeedback !== null;
			return {
				value,
				option: c.options.includes(value),
				frog: pdFrogAt === value,
				landed,
				good: landed && pdFeedback === 'correct',
				wrong: pdFeedback === 'wrong' && pdWrong === value
			};
		});
	});
	const pdShownLess = $derived(pdLanded && pdFeedback !== null);
	const pdHelper = $derived.by(() => {
		const c = pdCurrent;
		if (pdFeedback === 'correct')
			return `The frog hopped back to ${c.answer}! One less than ${c.shown} is ${c.answer}.`;
		if (pdFeedback === 'wrong') {
			return pdLanded
				? `The frog hopped back one stone to ${c.answer}. Tap ${c.answer}!`
				: 'Hop! The frog is hopping back one stone…';
		}
		return `The frog sits on ${c.shown}. Count the ${c.shown} ${pluralFruit(c.fruit)}, then tap the stone one step back for one less.`;
	});

	function pdStart(): void {
		pdTimers.clear();
		pdBoard = 0;
		pdPips = [false, false, false];
		pdDone = false;
		pdFeedback = null;
		pdWrong = null;
		pdRight = null;
		pdMisses = 0;
		pdFrogAt = DEMO_BOARDS[0].shown;
		pdHopping = false;
		pdLanded = false;
	}
	function pdAnswer(value: number): void {
		if (pdDone || pdFeedback !== null) return;
		const board = pdBoard;
		const c = pdCurrent;
		if (value === c.answer) {
			pdWrong = null;
			pdRight = value;
			pdFeedback = 'correct';
			pdFrogAt = c.answer;
			pdHopping = true;
			pdLanded = false;
			pdTimers.later(HOP_MS, () => {
				if (!alive) return;
				pdHopping = false;
				pdLanded = true;
			});
			pdTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				pdPips = pdPips.map((done, index) => (index === board ? true : done));
				pdFeedback = null;
				pdRight = null;
				pdHopping = false;
				pdLanded = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					pdDone = true;
				} else {
					pdBoard = board + 1;
					pdFrogAt = DEMO_BOARDS[board + 1].shown;
				}
			});
		} else {
			pdRight = null;
			pdWrong = value;
			pdFeedback = 'wrong';
			pdMisses += 1;
			pdFrogAt = c.answer;
			pdHopping = true;
			pdLanded = false;
			pdTimers.later(HOP_MS, () => {
				if (!alive) return;
				pdHopping = false;
				pdLanded = true;
			});
			pdTimers.later(WRONG_MS, () => {
				if (!alive) return;
				pdFeedback = null;
				pdWrong = null;
				pdLanded = false;
				pdHopping = false;
				pdFrogAt = c.shown;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			ocTimers.clear();
			bnTimers.clear();
			pdTimers.clear();
			iteration = key;
			if (key === 'A') ocStart();
			else if (key === 'B') bnStart();
			else pdStart();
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
		if (iteration === 'A') ocStart();
		else if (iteration === 'B') bnStart();
		else pdStart();
	}
	function onWindowPointerMove(event: PointerEvent): void {
		bnMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		bnUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		bnCancel(event);
	}
	onDestroy(() => {
		alive = false;
		ocTimers.clear();
		bnTimers.clear();
		pdTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: ocDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${ocBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: ocDone ? '—' : equationFor(ocCurrent, ocFeedback),
				progress: ocDone ? '—' : `${ocPipCount} / 3`,
				choice:
					ocDone || ocRight === null
						? ocDone || ocWrong === null
							? '—'
							: String(ocWrong)
						: String(ocRight),
				result: ocDone ? 'done' : (ocFeedback ?? 'idle'),
				misses: ocMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: bnDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bnBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: bnDone ? '—' : equationFor(bnCurrent, bnFeedback),
				progress: bnDone ? '—' : `${bnPipCount} / 3`,
				choice:
					bnDone || bnRight === null
						? bnDone || bnWrong === null
							? '—'
							: String(bnWrong)
						: String(bnRight),
				result: bnDone ? 'done' : (bnFeedback ?? 'idle'),
				misses: bnMisses
			};
		}
		return {
			board: pdDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${pdBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: pdDone ? '—' : equationFor(pdCurrent, pdFeedback),
			progress: pdDone ? '—' : `${pdPipCount} / 3`,
			choice:
				pdDone || pdRight === null
					? pdDone || pdWrong === null
						? '—'
						: String(pdWrong)
					: String(pdRight),
			result: pdDone ? 'done' : (pdFeedback ?? 'idle'),
			misses: pdMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — One less redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>One less — mechanics</h1>
		<p>
			Learning goal: <strong>{m.oless_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>oless_prompt_lead</code>/<code>
				oless_prompt_word
			</code>/<code>oless_prompt_tail</code>
			({m.oless_prompt_lead()}{m.oless_prompt_word()}{m.oless_prompt_tail()}) and hint
			<code>oless_hint</code>
			({m.oless_hint()}). This mechanics round prototypes three genuinely different mechanics over
			the same four demo boards that mirror the level ladder — Board 1 Level 1 / apple / shown 3 →
			one less 2 (options 4, 2), Board 2 Level 4 / banana / shown 5 → one less 4 (options 2, 4, 6),
			Board 3 Level 7 / lemon / shown 7 → one less 6 (options 5, 6, 8, tight), Board 4 Level 10 /
			watermelon / shown 9 → one less 8 (options 7, 10, 8, 6, tight) — using the 10 approved shared
			realistic <code>fruit.*</code> stickers (no new stickers or art keys in this mechanics round;
			all 10 shared fruits in the tray), and B also reuses the shared realistic bunny
			<code>face.happy</code> sticker.
			<strong>A Orchard one-less cart</strong>
			— a sunny orchard market cart with a striped awning, a wooden crate holding the shown pile, a hanging
			“−1” sign and a little wicker “−1” basket: tap the wooden number coin for one less; the right coin
			hops green, the crate greens, the last fruit hops off into the −1 basket and 6 sparkles burst; wrong
			coins show coral + <code>tryAgain</code> with a 900 ms lock.
			<strong>B Bunny's garden stall</strong>
			— a mint garden stall hosted by the shared realistic happy Bunny sticker, with a big ceramic plate
			of fruit and a wooden chalkboard: drag the pastel number card for one less onto Bunny's board —
			or just tap it — and the plate turns green, the last fruit leaves a dashed “−1” spot while Bunny
			hops.
			<strong>C Pond stepping stones</strong>
			— a sunny lily pond with the shown pile on a wooden dock and a numbered stepping-stone path 1..10
			where a green frog sits on the shown number: tap the stone that is one less and the frog hops back
			one stone to it (one fruit hops onto a “−1” lily pad); wrong stones hop the frog to the true one-less
			stone with a honey ring before the lock clears. Right choices always give
			<code>correctTap</code> “Yes!”, 6 sparkles, a filled honey pip after the 1040 ms hold and advance;
			done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One less mechanics">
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
				{#if ocDone}
					<div class="proto-done">
						<Confetti />
						<div class="oc-win-art" aria-hidden="true">
							<span class="oc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="oc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="oc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ocStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ocBoard + 1} of {TOTAL_DEMO_BOARDS} · {ocCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="oc-helper" class:good={ocFeedback === 'correct'}>{ocHelper}</p>
					<div class="oc-pips" aria-hidden="true">
						{#each ocPips as done, index (index)}
							<span class="oc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="oc-stage" data-feedback={ocFeedback ?? ''} data-board={ocBoard + 1}>
						<span class="oc-sky" aria-hidden="true"></span>
						<span class="oc-sun" aria-hidden="true"></span>
						<span class="oc-cloud c1" aria-hidden="true"></span>
						<span class="oc-cloud c2" aria-hidden="true"></span>
						<span class="oc-hill back" aria-hidden="true"></span>
						<span class="oc-hill front" aria-hidden="true"></span>
						<span class="oc-grass" aria-hidden="true"></span>
						<span class="oc-tuft t1" aria-hidden="true"></span>
						<span class="oc-tuft t2" aria-hidden="true"></span>
						<span class="oc-tuft t3" aria-hidden="true"></span>
						<i class="oc-flower f1" aria-hidden="true"></i>
						<i class="oc-flower f2" aria-hidden="true"></i>
						<i class="oc-flower f3" aria-hidden="true"></i>
						<span class="oc-counter" aria-hidden="true"></span>
						<span class="oc-post left" aria-hidden="true"></span>
						<span class="oc-post right" aria-hidden="true"></span>
						<span class="oc-wheel w1" aria-hidden="true"></span>
						<span class="oc-wheel w2" aria-hidden="true"></span>
						<span class="oc-awning" aria-hidden="true"></span>
						<span class="oc-sign" aria-hidden="true">
							<span class="oc-sign-minus">−1</span>
							<span class="oc-sign-label">one less</span>
						</span>
						<div class="oc-play">
							<div class="oc-crate" class:gone-one={ocHop}>
								<div class="oc-fruits" aria-hidden="true">
									{#each range(ocCurrent.shown) as i (i)}
										{#if ocHop && i === ocCurrent.shown - 1}
											<span class="oc-fruit-spot"></span>
										{:else}
											<span class="oc-fruit"><FruitArt fruit={ocCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="oc-crate-count">{ocHop ? ocCurrent.answer : ocCurrent.shown}</span>
								<span class="oc-tag" class:good={ocHop} aria-hidden="true">
									<span class="oc-tag-hole"></span>
									<span class="oc-tag-num">{ocHop ? ocCurrent.answer : '?'}</span>
								</span>
								{#if ocFeedback === 'correct' && ocRight !== null}
									<span class="oc-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="oc-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<div class="oc-minus-basket" class:got={ocHop} aria-hidden="true">
								<span class="oc-basket-handle"></span>
								<span class="oc-basket-body"></span>
								<span class="oc-basket-rim"></span>
								<span class="oc-basket-plaque">−1</span>
								{#if ocHop}
									<span class="oc-basket-mini">
										<FruitArt fruit={ocCurrent.fruit} i={ocCurrent.shown - 1} />
									</span>
								{/if}
							</div>
						</div>
						<div class="oc-coins" role="group" aria-label={`One less than ${ocCurrent.shown}`}>
							{#each ocCurrent.options as option (option)}
								<button
									class="oc-coin"
									class:good={ocFeedback === 'correct' && ocRight === option}
									class:wrong={ocFeedback === 'wrong' && ocWrong === option}
									data-value={option}
									type="button"
									disabled={ocFeedback !== null}
									aria-label={String(option)}
									onclick={() => ocAnswer(option)}
								>
									<span class="oc-coin-ring" aria-hidden="true"></span>
									<span class="oc-coin-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback oc-feedback"
						class:good={ocFeedback === 'correct'}
						class:retry={ocFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ocFeedback === 'correct'}{m.correctTap()}{:else if ocFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if bnDone}
					<div class="proto-done">
						<Confetti />
						<div class="bn-win-art" aria-hidden="true">
							<span class="bn-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bn-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="bn-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bnStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bnBoard + 1} of {TOTAL_DEMO_BOARDS} · {bnCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="bn-helper" class:good={bnFeedback === 'correct'}>{bnHelper}</p>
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
						<span class="bn-fence" aria-hidden="true"></span>
						<i class="bn-flower f1" aria-hidden="true"></i>
						<i class="bn-flower f2" aria-hidden="true"></i>
						<i class="bn-flower f3" aria-hidden="true"></i>
						<i class="bn-flower f4" aria-hidden="true"></i>
						<i class="bn-flower f5" aria-hidden="true"></i>
						<span class="bn-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}
								<i></i>
							{/each}
						</span>
						<span class="bn-post left" aria-hidden="true"></span>
						<span class="bn-post right" aria-hidden="true"></span>
						<span class="bn-counter" aria-hidden="true"></span>
						<span class="bn-awning" aria-hidden="true"></span>
						<div
							class="bn-bunny bn-drop"
							class:hot={bnDragActive && bnHover}
							class:hop={bnHop}
							class:happy={bnFeedback === 'correct'}
						>
							<BunnyFace emotion="happy" />
						</div>
						<div class="bn-play">
							<div class="bn-plate" class:taken={bnTaken}>
								<div class="bn-fruits" aria-hidden="true">
									{#each range(bnCurrent.shown) as i (i)}
										{#if bnTaken && i === bnCurrent.shown - 1}
											<span class="bn-fruit-spot"></span>
										{:else}
											<span class="bn-fruit"><FruitArt fruit={bnCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="bn-plate-count">{bnTaken ? bnCurrent.answer : bnCurrent.shown}</span>
								{#if bnTaken}
									<span class="bn-minus-tag" aria-hidden="true">−1</span>
								{/if}
							</div>
							<div
								class="bn-board bn-drop"
								class:hot={bnDragActive && bnHover}
								class:good={bnFeedback === 'correct' && bnRight !== null}
								class:wrong={bnFeedback === 'wrong' && bnWrong !== null}
								aria-hidden="true"
							>
								<span class="bn-board-top">one less</span>
								<strong class="bn-board-num" class:bad={bnFeedback === 'wrong'}>
									{#if bnFeedback === 'correct' && bnRight !== null}{bnRight}{:else if bnFeedback === 'wrong' && bnWrong !== null}{bnWrong}{:else}?{/if}
								</strong>
								{#if bnFeedback === 'correct' && bnRight !== null}
									<span class="bn-burst">
										{#each SPARKS as spark, index (index)}
											<i
												class="bn-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="bn-cards" role="group" aria-label={`One less than ${bnCurrent.shown}`}>
							{#each bnCurrent.options as option (option)}
								<button
									class="bn-card"
									class:good={bnFeedback === 'correct' && bnRight === option}
									class:wrong={bnFeedback === 'wrong' && bnWrong === option}
									class:dim={bnDragActive && bnDragValue === option}
									data-value={option}
									type="button"
									disabled={bnFeedback !== null}
									aria-label={String(option)}
									onpointerdown={(event) => bnDown(event, option)}
									onclick={() => bnCardClick(option)}
								>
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
			{:else}
				{#if pdDone}
					<div class="proto-done">
						<Confetti />
						<div class="pd-win-art" aria-hidden="true">
							<span class="pd-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pd-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="pd-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pdStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {pdBoard + 1} of {TOTAL_DEMO_BOARDS} · {pdCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p
						class="pd-helper"
						class:good={pdFeedback === 'correct'}
						class:retry={pdFeedback === 'wrong' && pdLanded}
					>
						{pdHelper}
					</p>
					<div class="pd-pips" aria-hidden="true">
						{#each pdPips as done, index (index)}
							<span class="pd-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pd-stage" data-feedback={pdFeedback ?? ''} data-board={pdBoard + 1}>
						<span class="pd-sky" aria-hidden="true"></span>
						<span class="pd-sun" aria-hidden="true"></span>
						<span class="pd-cloud c1" aria-hidden="true"></span>
						<span class="pd-cloud c2" aria-hidden="true"></span>
						<span class="pd-reeds left" aria-hidden="true"></span>
						<span class="pd-reeds right" aria-hidden="true"></span>
						<span class="pd-water" aria-hidden="true"></span>
						<span class="pd-shimmer s1" aria-hidden="true"></span>
						<span class="pd-shimmer s2" aria-hidden="true"></span>
						<span class="pd-shimmer s3" aria-hidden="true"></span>
						<span class="pd-lily l1" aria-hidden="true"></span>
						<span class="pd-lily l2" aria-hidden="true"></span>
						<span class="pd-lily l3" aria-hidden="true"></span>
						<span class="pd-lily l4" aria-hidden="true"></span>
						<span class="pd-lily l5" aria-hidden="true"></span>
						<i class="pd-bloom b1" aria-hidden="true"></i>
						<i class="pd-bloom b2" aria-hidden="true"></i>
						<i class="pd-bloom b3" aria-hidden="true"></i>
						<i class="pd-bloom b4" aria-hidden="true"></i>
						<div class="pd-dock">
							<div class="pd-tray" class:one-less={pdShownLess}>
								<div class="pd-fruits" aria-hidden="true">
									{#each range(pdCurrent.shown) as i (i)}
										{#if pdShownLess && i === pdCurrent.shown - 1}
											<span class="pd-fruit-spot"></span>
										{:else}
											<span class="pd-fruit"><FruitArt fruit={pdCurrent.fruit} {i} /></span>
										{/if}
									{/each}
								</div>
								<span class="pd-tray-count">
									{pdShownLess ? pdCurrent.answer : pdCurrent.shown}
								</span>
							</div>
							<div class="pd-pad" class:got={pdShownLess} aria-hidden="true">
								<span class="pd-pad-leaf"></span>
								<span class="pd-pad-minus">−1</span>
								{#if pdShownLess}
									<span class="pd-pad-mini">
										<FruitArt fruit={pdCurrent.fruit} i={pdCurrent.shown - 1} />
									</span>
								{/if}
							</div>
						</div>
						<div class="pd-path" role="group" aria-label={`One less than ${pdCurrent.shown}`}>
							{#each pdStones as stone (stone.value)}
								{#if stone.option}
									<button
										class="pd-stone option"
										class:landed={stone.landed}
										class:good={stone.good}
										class:wrong={stone.wrong}
										data-value={stone.value}
										type="button"
										disabled={pdFeedback !== null}
										aria-label={`Stone ${stone.value}`}
										onclick={() => pdAnswer(stone.value)}
									>
										<span class="pd-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="pd-frog" class:hop={pdHopping} aria-hidden="true">
												<svg viewBox="0 0 64 56">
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
													<ellipse
														cx="14"
														cy="34"
														rx="3.4"
														ry="2.2"
														fill="#f4a3a3"
														opacity="0.75"
													/>
													<ellipse
														cx="50"
														cy="34"
														rx="3.4"
														ry="2.2"
														fill="#f4a3a3"
														opacity="0.75"
													/>
													<path
														d="M22,29 Q32,38 42,29"
														stroke="#2f4a2a"
														stroke-width="2.6"
														fill="none"
														stroke-linecap="round"
													/>
												</svg>
											</span>
										{/if}
										{#if stone.good}
											<span class="pd-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="pd-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{:else}
									<span class="pd-stone decor" data-value={stone.value}>
										<span class="pd-stone-face" aria-hidden="true">{stone.value}</span>
										{#if stone.frog}
											<span class="pd-frog" class:hop={pdHopping} aria-hidden="true">
												<svg viewBox="0 0 64 56">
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
													<ellipse
														cx="14"
														cy="34"
														rx="3.4"
														ry="2.2"
														fill="#f4a3a3"
														opacity="0.75"
													/>
													<ellipse
														cx="50"
														cy="34"
														rx="3.4"
														ry="2.2"
														fill="#f4a3a3"
														opacity="0.75"
													/>
													<path
														d="M22,29 Q32,38 42,29"
														stroke="#2f4a2a"
														stroke-width="2.6"
														fill="none"
														stroke-linecap="round"
													/>
												</svg>
											</span>
										{/if}
									</span>
								{/if}
							{/each}
						</div>
					</div>
					<p
						class="feedback pd-feedback"
						class:good={pdFeedback === 'correct'}
						class:retry={pdFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if pdFeedback === 'correct'}{m.correctTap()}{:else if pdFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Pips</dt>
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

{#if iteration === 'B' && bnGhost && bnDragActive && bnDragValue !== null}
	<span class="bn-ghost" style={`left:${bnGhost.x}px; top:${bnGhost.y}px;`} aria-hidden="true">
		{bnDragValue}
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

	.oc-win-art,
	.bn-win-art,
	.pd-win-art {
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

	.oc-win-cue,
	.bn-win-cue,
	.pd-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.oc-win-cue :global(svg),
	.bn-win-cue :global(svg),
	.pd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-win-stars,
	.bn-win-stars,
	.pd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.oc-win-stars span:nth-child(2),
	.bn-win-stars span:nth-child(2),
	.pd-win-stars span:nth-child(2) {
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
	.oc-helper,
	.bn-helper,
	.pd-helper {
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

	.oc-helper.good,
	.bn-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pd-helper {
		background: #eef8fd;
		border-color: #b9d9ee;
		color: #2f5b74;
	}

	.pd-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pd-helper.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.oc-pips,
	.bn-pips,
	.pd-pips {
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

	.oc-pip,
	.bn-pip,
	.pd-pip {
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

	.oc-pip.full,
	.bn-pip.full,
	.pd-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.oc-pip.full::before,
	.bn-pip.full::before,
	.pd-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.oc-burst,
	.bn-burst,
	.pd-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.oc-spark,
	.bn-spark,
	.pd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: ol-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.oc-spark:nth-child(even),
	.bn-spark:nth-child(even),
	.pd-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.oc-spark:nth-child(3n),
	.bn-spark:nth-child(3n),
	.pd-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ══ A — Orchard one-less cart ══════════════════════════════════════════ */
	.oc-stage {
		position: relative;
		min-height: 29rem;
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

	.oc-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #c7e8fb 0%, #ffeccd 92%);
		pointer-events: none;
		z-index: 0;
	}

	.oc-sun {
		position: absolute;
		right: 1.5rem;
		top: 0.85rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 226, 130, 0.4),
			0 0 0 0.9rem rgba(255, 226, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.oc-cloud {
		position: absolute;
		width: 3rem;
		height: 1.18rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.92rem 0.14rem 0 -0.08rem #ffffff,
			-0.74rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: ol-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.oc-cloud.c1 {
		left: 1.3rem;
		top: 1.15rem;
	}

	.oc-cloud.c2 {
		left: 5.3rem;
		top: 2.25rem;
		width: 2.3rem;
		height: 0.92rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.oc-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.oc-hill.back {
		top: 27%;
		height: 26%;
		background: linear-gradient(180deg, #bfe5a3, #9bd683);
		z-index: 0;
	}

	.oc-hill.front {
		top: 33%;
		height: 22%;
		background: linear-gradient(180deg, #9fd888, #82c96e);
		z-index: 0;
	}

	.oc-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.oc-tuft {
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

	.oc-tuft.t1 {
		left: 1.1rem;
		bottom: 2.2rem;
	}

	.oc-tuft.t2 {
		right: 1.2rem;
		bottom: 1.5rem;
	}

	.oc-tuft.t3 {
		left: 2.6rem;
		bottom: 5.4rem;
	}

	.oc-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.oc-flower.f1 {
		left: 3.8rem;
		bottom: 1.4rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.oc-flower.f2 {
		right: 3.6rem;
		bottom: 2.6rem;
	}

	.oc-flower.f3 {
		right: 2.2rem;
		bottom: 6.2rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.oc-counter {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 55%;
		bottom: 5%;
		z-index: 2;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.14rem,
				transparent 0.14rem 3.2rem
			),
			linear-gradient(180deg, #f0c084, #d49a55);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 242, 214, 0.55),
			0 0.35rem 0 rgba(90, 55, 20, 0.22),
			0 0.6rem 1rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		pointer-events: none;
	}

	.oc-counter::after {
		content: '';
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: 2rem;
		height: 0.5rem;
		border-radius: 999px;
		border: 1.5px solid #a66f38;
		background: linear-gradient(180deg, #f8d8a8, #c98f4e);
		box-shadow: 0 0.14rem 0 rgba(90, 55, 20, 0.25);
		opacity: 0.9;
	}

	.oc-post {
		position: absolute;
		top: 6.15rem;
		bottom: 24%;
		width: 0.5rem;
		background: linear-gradient(90deg, #c08a4f, #8f5a2b);
		z-index: 2;
		border-radius: 0.2rem;
		pointer-events: none;
	}

	.oc-post.left {
		left: 5%;
	}

	.oc-post.right {
		right: 5%;
	}

	.oc-wheel {
		position: absolute;
		bottom: 1.2%;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		z-index: 3;
		background: radial-gradient(
			circle at 50% 50%,
			#f6d9a8 0 16%,
			#8f5a2b 18% 44%,
			#f2c589 46% 58%,
			#6f451f 60% 100%
		);
		border: 2px solid #5f3a1b;
		box-shadow: 0 0.2rem 0.35rem rgba(40, 25, 10, 0.25);
		box-sizing: border-box;
		pointer-events: none;
	}

	.oc-wheel.w1 {
		left: 8%;
	}

	.oc-wheel.w2 {
		right: 8%;
	}

	.oc-awning {
		position: absolute;
		left: 2%;
		right: 2%;
		top: 4.15rem;
		height: 2rem;
		z-index: 3;
		border-radius: 0.95rem 0.95rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.55rem, #fff6e8 1.55rem 3.1rem);
		box-shadow: 0 0.22rem 0.4rem rgba(90, 55, 20, 0.2);
		pointer-events: none;
	}

	.oc-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.775rem 0, #e4574f 0 0.774rem, transparent 0.778rem) 0 0 / 3.1rem
				0.64rem repeat-x,
			radial-gradient(circle at 0.775rem 0, #fff6e8 0 0.774rem, transparent 0.778rem) 1.55rem 0 /
				3.1rem 0.64rem repeat-x;
	}

	.oc-sign {
		position: absolute;
		left: 50%;
		top: 6.68rem;
		transform: translateX(-50%);
		z-index: 6;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.14rem 0.58rem 0.14rem 0.18rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #c89355;
		box-shadow:
			0 0.18rem 0 #a66f38,
			0 0.28rem 0.45rem rgba(90, 55, 20, 0.18);
		pointer-events: none;
	}

	.oc-sign::before,
	.oc-sign::after {
		content: '';
		position: absolute;
		top: -0.56rem;
		width: 2px;
		height: 0.56rem;
		background: #b07a3a;
	}

	.oc-sign::before {
		left: 24%;
	}

	.oc-sign::after {
		right: 24%;
	}

	.oc-sign-minus {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.82rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.oc-sign-label {
		font-size: 0.72rem;
		font-weight: 800;
		color: #6b4726;
		line-height: 1;
	}

	.oc-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.95rem;
		width: 100%;
		margin-top: 7.75rem;
	}

	.oc-crate {
		position: relative;
		z-index: 4;
		flex: none;
		padding: 0.8rem 0.65rem 1.85rem;
		min-width: 10.4rem;
		max-width: 15.6rem;
		border-radius: 0.95rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.12) 0 0.13rem,
				transparent 0.13rem 2.2rem
			),
			linear-gradient(180deg, #f4c98f, #dba35e);
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 244, 222, 0.6),
			0 0.3rem 0 rgba(90, 55, 20, 0.24),
			0 0.5rem 0.8rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.oc-crate.gone-one {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 244, 222, 0.6),
			0 0 0 0.22rem rgba(111, 191, 115, 0.35),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.9rem rgba(60, 120, 50, 0.22);
	}

	.oc-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.14rem;
		max-width: 12.6rem;
		min-height: 4.6rem;
		transition: opacity 160ms ease;
	}

	.oc-fruit,
	.oc-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.65rem;
		height: 2.65rem;
	}

	.oc-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.oc-fruit-spot,
	.bn-fruit-spot,
	.pd-fruit-spot {
		border-radius: 0.7rem;
		border: 2px dashed #c99a5d;
		background: rgba(255, 250, 240, 0.45);
		box-sizing: border-box;
		animation: ol-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.oc-fruit-spot::after,
	.bn-fruit-spot::after,
	.pd-fruit-spot::after {
		content: '';
		width: 0.62rem;
		height: 0.95rem;
		border-radius: 0 100% 0 100%;
		background: #cfa36c;
		opacity: 0.8;
		transform: rotate(-28deg);
	}

	.bn-fruit-spot {
		border-radius: 50%;
		border-color: #d8a7b2;
		background: rgba(255, 246, 248, 0.8);
	}

	.bn-fruit-spot::after {
		background: #d79aa8;
	}

	.oc-crate-count {
		position: absolute;
		left: 0.55rem;
		bottom: 0.48rem;
		z-index: 5;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.oc-tag {
		position: absolute;
		right: 0.5rem;
		bottom: 0.36rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.55rem;
		border-radius: 0.4rem 0.4rem 0.5rem 0.5rem;
		border: 2px solid #b98548;
		background: linear-gradient(180deg, #f8d8a6, #e7b572);
		color: #6b4726;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			inset 0 0.1rem 0 rgba(255, 248, 235, 0.7),
			0 0.16rem 0 #9c642f;
		box-sizing: border-box;
	}

	.oc-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.1rem 0 #ffffff,
			0 0 0 0.2rem rgba(111, 191, 115, 0.3),
			0 0.16rem 0 #4f9f4a;
		animation: ol-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.oc-tag-hole {
		position: absolute;
		top: 0.14rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #9c642f;
	}

	.oc-tag-num {
		margin-top: 0.2rem;
	}

	.oc-burst {
		left: 50%;
		top: 42%;
	}

	.oc-minus-basket {
		position: relative;
		flex: none;
		width: 7.8rem;
		height: 6.2rem;
		margin-bottom: 0.25rem;
		z-index: 4;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.oc-minus-basket.got {
		filter: drop-shadow(0 0 0.45rem rgba(111, 191, 115, 0.6));
		transform: translateY(-0.1rem);
	}

	.oc-basket-handle {
		position: absolute;
		left: 26%;
		right: 26%;
		top: 0;
		height: 2.7rem;
		border: 0.3rem solid #9c642f;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 1;
		box-sizing: border-box;
	}

	.oc-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 34%;
		bottom: 4%;
		border-radius: 0.65rem 0.65rem 1.3rem 1.3rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.25) 0 0.14rem,
				transparent 0.14rem 0.85rem
			),
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.2) 0 0.12rem, transparent 0.12rem 0.7rem),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 238, 205, 0.55),
			0 0.28rem 0 rgba(80, 48, 18, 0.25);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.oc-basket-rim {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 29%;
		height: 0.95rem;
		border-radius: 999px;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #f2c589, #cf9653);
		box-sizing: border-box;
		z-index: 2;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.oc-minus-basket.got .oc-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
		box-shadow: 0 0 0 0.2rem rgba(111, 191, 115, 0.35);
	}

	.oc-minus-basket.got .oc-basket-body {
		border-color: #4f9f4a;
	}

	.oc-basket-plaque {
		position: absolute;
		left: 50%;
		bottom: 14%;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.08rem 0.42rem;
		border-radius: 0.45rem;
		background: #fffaf0;
		border: 2px solid #e0ac3e;
		color: #7a4a12;
		font-size: 0.78rem;
		font-weight: 900;
		line-height: 1.1;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.oc-minus-basket.got .oc-basket-plaque {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.oc-basket-mini {
		position: absolute;
		left: 50%;
		top: 3%;
		transform: translateX(-50%);
		width: 2.1rem;
		height: 2.1rem;
		z-index: 4;
		animation: ol-pop 320ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.oc-basket-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.oc-coins {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: auto;
		margin-bottom: 3.15rem;
	}

	.oc-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 3.7rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b98548;
		background: radial-gradient(
			circle at 36% 30%,
			#fff3c9 0 18%,
			#ffd873 40%,
			#f0ad3a 78%,
			#d99228 100%
		);
		color: #5a3b24;
		font: inherit;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 250, 235, 0.75),
			inset 0 -0.18rem 0 rgba(150, 95, 25, 0.28),
			0 0.28rem 0 #9c642f,
			0 0.45rem 0.6rem rgba(70, 45, 20, 0.24);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.oc-coin-ring {
		position: absolute;
		inset: 0.26rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(156, 100, 47, 0.55);
		pointer-events: none;
	}

	.oc-coin-num {
		position: relative;
		z-index: 1;
	}

	.oc-coin:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.oc-coin:not(:disabled):hover {
		transform: translateY(-0.16rem) scale(1.04);
	}

	.oc-coin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.oc-coin.good {
		opacity: 1;
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.28rem 0 #4f9f4a;
		animation: ol-good-hop 420ms ease;
	}

	.oc-coin.wrong {
		opacity: 1;
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.28rem 0 #c0453e;
		animation: ol-shake 420ms ease;
	}

	/* ══ B — Bunny's garden stall ═══════════════════════════════════════════ */
	.bn-stage {
		position: relative;
		min-height: 25.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #cfe6da;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #e8fbf4;
	}

	.bn-sky {
		position: absolute;
		inset: 0 0 50% 0;
		background: linear-gradient(180deg, #c9f0fb 0%, #f3f0ff 55%, #fff5f8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bn-sun {
		position: absolute;
		left: 1.5rem;
		top: 0.85rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.38),
			0 0 0 0.85rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.bn-cloud {
		position: absolute;
		width: 2.8rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.86rem 0.13rem 0 -0.08rem #ffffff,
			-0.7rem 0.17rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: ol-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bn-cloud.c1 {
		left: 5.4rem;
		top: 1.25rem;
	}

	.bn-cloud.c2 {
		right: 6.8rem;
		top: 1.55rem;
		width: 2.2rem;
		height: 0.86rem;
		animation-duration: 12s;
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
		top: 26%;
		height: 25%;
		background: linear-gradient(180deg, #b9e9d4, #97dbba);
		z-index: 0;
	}

	.bn-hill.front {
		top: 31%;
		height: 22%;
		background: linear-gradient(180deg, #a6e4c3, #86d4ae);
		z-index: 0;
	}

	.bn-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #9fe0b6, #6ec694);
		z-index: 0;
		pointer-events: none;
	}

	.bn-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 40%;
		height: 2rem;
		background:
			repeating-linear-gradient(90deg, #fffdf8 0 0.52rem, transparent 0.52rem 1.08rem),
			linear-gradient(180deg, transparent 0 0.4rem, #f1e2cf 0.4rem 0.63rem, transparent 0.63rem);
		opacity: 0.95;
		z-index: 1;
		pointer-events: none;
	}

	.bn-flower {
		position: absolute;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #f7a8c4;
		z-index: 2;
		pointer-events: none;
	}

	.bn-flower.f1 {
		left: 2.2rem;
		bottom: 2.4rem;
	}

	.bn-flower.f2 {
		right: 2.5rem;
		bottom: 2.8rem;
		box-shadow: 0 0 0 2px #ffd66e;
	}

	.bn-flower.f3 {
		left: 4.6rem;
		bottom: 5.8rem;
		box-shadow: 0 0 0 2px #b3a4e0;
	}

	.bn-flower.f4 {
		right: 4.2rem;
		bottom: 6rem;
		box-shadow: 0 0 0 2px #8fd8c8;
	}

	.bn-flower.f5 {
		left: 1.9rem;
		bottom: 8.4rem;
		box-shadow: 0 0 0 2px #8fd8c8;
	}

	.bn-bunting {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 2.35rem;
		height: 0.92rem;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		pointer-events: none;
	}

	.bn-bunting::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: 0;
		height: 2px;
		background: #c99a6b;
		border-radius: 2px;
	}

	.bn-bunting i {
		position: relative;
		width: 0.74rem;
		height: 0.8rem;
		margin-top: 1px;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f7a8c4;
	}

	.bn-bunting i:nth-child(3n + 2) {
		background: #ffd66e;
	}

	.bn-bunting i:nth-child(3n) {
		background: #8fd8c8;
	}

	.bn-counter {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 47%;
		bottom: 7%;
		z-index: 1;
		border-radius: 1rem;
		border: 3px solid #c99a6b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 110, 70, 0.12) 0 0.13rem,
				transparent 0.13rem 3rem
			),
			linear-gradient(180deg, #f8e6cb, #e8c99f);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 250, 240, 0.75),
			0 0.35rem 0 rgba(140, 100, 60, 0.22),
			0 0.6rem 1rem rgba(60, 50, 30, 0.14);
		box-sizing: border-box;
		pointer-events: none;
	}

	.bn-counter::after {
		content: '';
		position: absolute;
		left: 9%;
		right: 9%;
		bottom: 4.6rem;
		height: 0.46rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(247, 168, 196, 0.6) 0 0.9rem,
			rgba(255, 255, 255, 0.7) 0.9rem 1.8rem
		);
		opacity: 0.85;
	}

	.bn-post {
		position: absolute;
		top: 6rem;
		bottom: 17%;
		width: 0.46rem;
		background: linear-gradient(90deg, #fffaf2, #d9bfa0);
		border: 1.5px solid #c99a6b;
		z-index: 2;
		border-radius: 0.2rem;
		box-sizing: border-box;
		pointer-events: none;
	}

	.bn-post.left {
		left: 6%;
	}

	.bn-post.right {
		right: 6%;
	}

	.bn-awning {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 4.1rem;
		height: 1.95rem;
		z-index: 5;
		border-radius: 0.95rem 0.95rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #79cfbf 0 1.5rem, #fffaf0 1.5rem 3rem);
		box-shadow: 0 0.22rem 0.4rem rgba(40, 80, 70, 0.2);
		pointer-events: none;
	}

	.bn-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.6rem;
		background:
			radial-gradient(circle at 0.75rem 0, #79cfbf 0 0.748rem, transparent 0.752rem) 0 0 / 3rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fffaf0 0 0.748rem, transparent 0.752rem) 1.5rem 0 / 3rem
				0.62rem repeat-x;
	}

	.bn-bunny {
		position: absolute;
		right: 1rem;
		top: 2.15rem;
		z-index: 4;
		width: 5.3rem;
		height: 5.3rem;
		transform: rotate(3deg);
		filter: drop-shadow(0 0.22rem 0.22rem rgba(70, 50, 30, 0.22));
		transition: filter 160ms ease;
	}

	.bn-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bn-bunny.happy {
		filter: drop-shadow(0 0 0.55rem rgba(255, 214, 110, 0.92));
	}

	.bn-bunny.hop {
		animation: bn-bunny-hop 620ms ease;
	}

	.bn-play {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		width: 100%;
		margin-top: 6.45rem;
	}

	.bn-plate {
		position: relative;
		flex: none;
		width: 12.2rem;
		min-height: 8.9rem;
		padding: 0.85rem 0.55rem 1.2rem;
		border-radius: 46% 46% 48% 48% / 26% 26% 40% 40%;
		border: 3px solid #e7cfd5;
		background: linear-gradient(180deg, #fffdfb, #fff2f5);
		box-shadow:
			inset 0 0.24rem 0 #ffffff,
			inset 0 -0.3rem 0 #f6dde2,
			0 0.3rem 0 #cdb3bb,
			0 0.5rem 0.8rem rgba(70, 50, 60, 0.18);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.bn-plate.taken {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.24rem 0 #ffffff,
			inset 0 -0.3rem 0 #dff2dc,
			0 0 0 0.22rem rgba(111, 191, 115, 0.3),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 110, 50, 0.2);
	}

	.bn-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		max-width: 9.8rem;
		min-height: 4.4rem;
	}

	.bn-fruit,
	.bn-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
	}

	.bn-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bn-plate-count {
		position: absolute;
		left: 50%;
		bottom: -0.72rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.08rem 0.55rem;
		border-radius: 999px;
		background: #fffaf5;
		border: 2px solid #d8a7b2;
		color: #6b4150;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.bn-minus-tag {
		position: absolute;
		right: 0.55rem;
		top: -0.7rem;
		z-index: 6;
		padding: 0.1rem 0.44rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #7a4a12;
		font-size: 0.78rem;
		font-weight: 900;
		line-height: 1.1;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.22);
		animation: ol-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.bn-board {
		position: relative;
		flex: none;
		width: 7.6rem;
		height: 7.4rem;
		border-radius: 0.85rem;
		border: 4px solid #c99a6b;
		background: radial-gradient(circle at 30% 20%, #3d625b, #2b4742 75%);
		box-shadow:
			inset 0 0.16rem 0.4rem rgba(0, 0, 0, 0.28),
			0 0.28rem 0 #a67c52,
			0 0.45rem 0.7rem rgba(60, 40, 20, 0.22);
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.bn-board-top {
		font-size: 0.56rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #d9f2e6;
		opacity: 0.85;
		line-height: 1;
	}

	.bn-board-num {
		font-size: 2.25rem;
		font-weight: 800;
		line-height: 1;
		color: #fffaf0;
	}

	.bn-board-num.bad {
		color: #ffc9c2;
	}

	.bn-board.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.42),
			inset 0 0.16rem 0.4rem rgba(0, 0, 0, 0.28),
			0 0.28rem 0 #a67c52;
		transform: translateY(-0.14rem) scale(1.04);
	}

	.bn-board.good {
		border-color: #6fbf73;
		background: radial-gradient(circle at 30% 20%, #3f7a55, #2c5b40 78%);
		box-shadow:
			0 0 0 0.26rem rgba(111, 191, 115, 0.35),
			inset 0 0.16rem 0.4rem rgba(0, 0, 0, 0.22),
			0 0.28rem 0 #4f9f4a;
		animation: ol-good-hop 420ms ease;
	}

	.bn-board.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 30% 20%, #7a4744, #5a332f 78%);
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			inset 0 0.16rem 0.4rem rgba(0, 0, 0, 0.22),
			0 0.28rem 0 #c0453e;
		animation: ol-shake 420ms ease;
	}

	.bn-burst {
		left: 50%;
		top: 50%;
	}

	.bn-cards {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: auto;
		padding-bottom: 0.1rem;
	}

	.bn-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 3.6rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 3px solid #8ecfbf;
		background: linear-gradient(180deg, #e9fbf5, #c8f0e4);
		color: #2f5a52;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #6fb7a5,
			0 0.42rem 0.6rem rgba(40, 80, 70, 0.2);
		cursor: grab;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.bn-card::before {
		content: '';
		position: absolute;
		top: 0.24rem;
		left: 0.24rem;
		right: 0.24rem;
		bottom: 0.24rem;
		border-radius: 0.6rem;
		border: 1.5px dashed rgba(111, 183, 165, 0.6);
		pointer-events: none;
	}

	.bn-card:nth-child(2) {
		border-color: #e8c36a;
		background: linear-gradient(180deg, #fff8e3, #ffeab4);
		color: #6b5220;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #d3aa4b,
			0 0.42rem 0.6rem rgba(80, 70, 30, 0.18);
	}

	.bn-card:nth-child(2)::before {
		border-color: rgba(211, 170, 75, 0.6);
	}

	.bn-card:nth-child(3) {
		border-color: #e3a0b0;
		background: linear-gradient(180deg, #fff3f6, #ffd9e1);
		color: #7a3d4c;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #c98597,
			0 0.42rem 0.6rem rgba(90, 50, 60, 0.18);
	}

	.bn-card:nth-child(3)::before {
		border-color: rgba(201, 133, 151, 0.6);
	}

	.bn-card:nth-child(4) {
		border-color: #b3a4e0;
		background: linear-gradient(180deg, #f6f2ff, #e4dbfb);
		color: #4b3d7a;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.3rem 0 #9787cc,
			0 0.42rem 0.6rem rgba(60, 50, 90, 0.18);
	}

	.bn-card:nth-child(4)::before {
		border-color: rgba(151, 135, 204, 0.6);
	}

	.bn-card:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.bn-card.dim {
		opacity: 0.28;
	}

	.bn-card:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.bn-card:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.bn-card.good {
		opacity: 1;
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: ol-good-hop 420ms ease;
	}

	.bn-card.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: ol-shake 420ms ease;
	}

	.bn-card.good::before,
	.bn-card.wrong::before {
		display: none;
	}

	.bn-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 0.9rem;
		background: #fffaf0;
		border: 3px solid #f5a623;
		color: #6b4726;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.3rem 0.45rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	/* ══ C — Pond stepping stones ═══════════════════════════════════════════ */
	.pd-stage {
		position: relative;
		min-height: 27.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #b9dcec;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #bfe8fb;
	}

	.pd-sky {
		position: absolute;
		inset: 0 0 60% 0;
		background: linear-gradient(180deg, #b6e4fb 0%, #eefbff 96%);
		pointer-events: none;
		z-index: 0;
	}

	.pd-sun {
		position: absolute;
		right: 1.4rem;
		top: 0.8rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 226, 130, 0.38),
			0 0 0 0.88rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.pd-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.14rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.9rem 0.14rem 0 -0.08rem #ffffff,
			-0.72rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: ol-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.pd-cloud.c1 {
		left: 1.3rem;
		top: 1.15rem;
	}

	.pd-cloud.c2 {
		left: 6.2rem;
		top: 2rem;
		width: 2.2rem;
		height: 0.86rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.pd-reeds {
		position: absolute;
		top: 3.4rem;
		width: 2.5rem;
		height: 3.8rem;
		z-index: 1;
		opacity: 0.92;
		pointer-events: none;
		background:
			radial-gradient(ellipse 0.16rem 0.5rem at 20% 14%, #9c642f 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 55% 26%, #9c642f 0 100%, transparent 0),
			radial-gradient(ellipse 0.16rem 0.5rem at 85% 8%, #9c642f 0 100%, transparent 0),
			linear-gradient(
				90deg,
				transparent 0 18%,
				#4f9f6a 18% 22%,
				transparent 22% 53%,
				#4f9f6a 53% 57%,
				transparent 57% 83%,
				#4f9f6a 83% 87%,
				transparent 87%
			);
	}

	.pd-reeds.left {
		left: 1.6%;
	}

	.pd-reeds.right {
		right: 1.6%;
		transform: scaleX(-1);
	}

	.pd-water {
		position: absolute;
		left: -12%;
		right: -12%;
		top: 29%;
		bottom: 0;
		border-radius: 50% 50% 0 0 / 1.5rem 1.5rem 0 0;
		background: linear-gradient(180deg, #8ed8ee 0%, #4aa9d3 55%, #2f86b5 100%);
		z-index: 0;
		pointer-events: none;
	}

	.pd-water::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 1.2rem,
			rgba(255, 255, 255, 0.14) 1.2rem 1.3rem
		);
	}

	.pd-shimmer {
		position: absolute;
		height: 0.16rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.6);
		z-index: 1;
		pointer-events: none;
		animation: ol-water-drift 4.5s ease-in-out infinite alternate;
	}

	.pd-shimmer.s1 {
		left: 12%;
		top: 39%;
		width: 2.4rem;
	}

	.pd-shimmer.s2 {
		right: 14%;
		top: 47%;
		width: 1.8rem;
		animation-duration: 5.5s;
		animation-direction: alternate-reverse;
	}

	.pd-shimmer.s3 {
		left: 40%;
		bottom: 27%;
		width: 2rem;
		animation-duration: 6s;
	}

	.pd-lily {
		position: absolute;
		width: 2.2rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 45%, #8ed987 0 58%, #57b062 62% 100%);
		box-shadow: inset 0 -0.12rem 0 rgba(30, 90, 50, 0.25);
		z-index: 1;
		pointer-events: none;
		opacity: 0.95;
	}

	.pd-lily::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.8rem;
		height: 2px;
		background: #3f9fc9;
		transform: translate(-50%, -50%) rotate(35deg);
	}

	.pd-lily.l1 {
		left: 6%;
		top: 52%;
	}

	.pd-lily.l2 {
		right: 7%;
		top: 61%;
		width: 1.7rem;
		height: 0.75rem;
	}

	.pd-lily.l3 {
		left: 9%;
		bottom: 9%;
		width: 2.5rem;
		height: 1.05rem;
	}

	.pd-lily.l4 {
		left: 28%;
		top: 46%;
		width: 2.6rem;
		height: 1.05rem;
		opacity: 0.88;
	}

	.pd-lily.l5 {
		right: 24%;
		bottom: 21%;
		width: 2.1rem;
		height: 0.9rem;
		opacity: 0.88;
	}

	.pd-bloom {
		position: absolute;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 50%, #ffe08a 0 24%, #fff 26% 44%, #f7a8c4 46% 100%);
		box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.55);
		z-index: 2;
		pointer-events: none;
		animation: ol-bloom-bob 3.2s ease-in-out infinite alternate;
	}

	.pd-bloom.b1 {
		left: 7.6%;
		top: 50%;
	}

	.pd-bloom.b2 {
		right: 6.4%;
		top: 62.5%;
		animation-delay: -1.4s;
	}

	.pd-bloom.b3 {
		left: 25.4%;
		top: 51.5%;
		animation-delay: -2.2s;
	}

	.pd-bloom.b4 {
		right: 21.2%;
		bottom: 20.5%;
		animation-delay: -0.7s;
	}

	.pd-dock {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		width: 100%;
		margin-top: 5rem;
	}

	.pd-tray {
		position: relative;
		flex: none;
		padding: 0.7rem 0.55rem 1.6rem;
		min-width: 9.6rem;
		max-width: 13.6rem;
		border-radius: 0.95rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(60, 40, 20, 0.16) 0 0.13rem,
				transparent 0.13rem 2.2rem
			),
			linear-gradient(180deg, #ecc18a, #cf9a62);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 244, 222, 0.5),
			0 0.28rem 0 rgba(60, 40, 20, 0.28),
			0 0.5rem 0.8rem rgba(20, 60, 90, 0.25);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.pd-tray.one-less {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 244, 222, 0.5),
			0 0 0 0.2rem rgba(111, 191, 115, 0.32),
			0 0.28rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(20, 80, 60, 0.25);
	}

	.pd-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		max-width: 11.2rem;
		min-height: 4.3rem;
	}

	.pd-fruit,
	.pd-fruit-spot {
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
	}

	.pd-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pd-tray-count {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		transform: translateX(-50%);
		z-index: 5;
		padding: 0.06rem 0.46rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.pd-pad {
		position: relative;
		flex: none;
		width: 6.4rem;
		height: 4.7rem;
		margin-bottom: 0.15rem;
		z-index: 4;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.pd-pad-leaf {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px solid #4a9a58;
		background: radial-gradient(circle at 50% 40%, #9be08f 0 56%, #5cb567 60% 100%);
		box-shadow: 0 0.2rem 0.35rem rgba(20, 70, 80, 0.28);
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.pd-pad-leaf::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 20%;
		width: 1.5rem;
		height: 0.16rem;
		background: #5fb8dd;
		transform: translateX(-50%) rotate(28deg);
	}

	.pd-pad-minus {
		position: absolute;
		left: 50%;
		bottom: 0.32rem;
		transform: translateX(-50%);
		z-index: 2;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #7a4a12;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1.15;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.pd-pad.got {
		filter: drop-shadow(0 0 0.45rem rgba(111, 191, 115, 0.55));
	}

	.pd-pad.got .pd-pad-leaf {
		background: radial-gradient(circle at 50% 40%, #c9efbf 0 56%, #86d18d 60% 100%);
		border-color: #4f9f4a;
	}

	.pd-pad.got .pd-pad-minus {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pd-pad-mini {
		position: absolute;
		left: 50%;
		bottom: 1.42rem;
		transform: translateX(-50%);
		width: 2.1rem;
		height: 2.1rem;
		z-index: 3;
		animation: ol-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.pd-pad-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-path {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(5, 3.25rem);
		gap: 0.42rem 0.36rem;
		justify-content: center;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.pd-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.25rem;
		height: 3.1rem;
		padding: 0;
		border-radius: 50% 50% 46% 46% / 58% 58% 42% 42%;
		border: 3px solid #7d99b0;
		background: radial-gradient(circle at 38% 28%, #dcebf5 0 22%, #b9cee0 52%, #94aec5 100%);
		color: #3c566d;
		font: inherit;
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.7),
			0 0.22rem 0 #5b7892,
			0 0.36rem 0.5rem rgba(20, 60, 90, 0.25);
		box-sizing: border-box;
	}

	.pd-stone.decor {
		opacity: 0.84;
	}

	.pd-stone.option {
		cursor: pointer;
		border-color: #b98548;
		background: radial-gradient(circle at 38% 28%, #fff8e2 0 22%, #ffe1a0 50%, #f6bd55 100%);
		color: #6b411c;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.9),
			0 0 0 0.16rem rgba(255, 214, 110, 0.6),
			0 0.24rem 0 #b9781f,
			0 0.4rem 0.5rem rgba(60, 60, 20, 0.25);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 140ms ease;
	}

	.pd-stone.option:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.pd-stone.option:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.pd-stone.option:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.pd-stone.landed {
		opacity: 1;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0 0 0.42rem rgba(255, 214, 110, 0.3),
			0 0.24rem 0 #b9781f;
	}

	.pd-stone.good {
		opacity: 1;
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 28%, #f4fdf1 0 22%, #bfe8b8 52%, #7fcf7f 100%);
		color: #245a2a;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.22rem rgba(111, 191, 115, 0.36),
			0 0.24rem 0 #3f8f42,
			0 0.4rem 0.5rem rgba(30, 90, 40, 0.25);
		animation: ol-good-hop 420ms ease;
	}

	.pd-stone.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 28%, #fff1ef 0 22%, #ffc9c3 52%, #f29389 100%);
		color: #8f2a22;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: ol-shake 420ms ease;
	}

	.pd-stone-face {
		position: relative;
		z-index: 1;
	}

	.pd-frog {
		position: absolute;
		left: 50%;
		bottom: 76%;
		transform: translateX(-50%);
		width: 2.7rem;
		height: 2.45rem;
		z-index: 6;
		pointer-events: none;
		filter: drop-shadow(0 0.16rem 0.14rem rgba(30, 60, 40, 0.28));
	}

	.pd-frog :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pd-frog.hop {
		animation: ol-frog-hop 320ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.pd-burst {
		left: 50%;
		top: 36%;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes ol-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ol-spark {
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

	@keyframes ol-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes ol-shake {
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

	@keyframes ol-pop {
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

	@keyframes bn-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(3deg) scale(1);
		}
		35% {
			transform: translateY(-0.6rem) rotate(-5deg) scale(1.1);
		}
		65% {
			transform: translateY(-0.24rem) rotate(6deg) scale(1.04);
		}
	}

	@keyframes ol-frog-hop {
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

	@keyframes ol-water-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	@keyframes ol-bloom-bob {
		from {
			transform: translateY(0) rotate(-6deg);
		}
		to {
			transform: translateY(-0.18rem) rotate(8deg);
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
		.oc-helper,
		.bn-helper,
		.pd-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.oc-stage {
			min-height: 27.5rem;
			padding: 0.65rem 0.3rem 0.55rem;
		}
		.oc-sun {
			right: 0.9rem;
			top: 0.7rem;
			width: 2.05rem;
			height: 2.05rem;
		}
		.oc-cloud.c1 {
			left: 0.8rem;
			top: 1rem;
			width: 2.2rem;
			height: 0.86rem;
		}
		.oc-cloud.c2 {
			left: 3.9rem;
			top: 1.95rem;
			width: 1.8rem;
			height: 0.72rem;
		}
		.oc-awning {
			top: 3.6rem;
			height: 1.75rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.35rem, #fff6e8 1.35rem 2.7rem);
		}
		.oc-awning::after {
			height: 0.52rem;
			background:
				radial-gradient(circle at 0.675rem 0, #e4574f 0 0.674rem, transparent 0.678rem) 0 0 / 2.7rem
					0.54rem repeat-x,
				radial-gradient(circle at 0.675rem 0, #fff6e8 0 0.674rem, transparent 0.678rem) 1.35rem 0 /
					2.7rem 0.54rem repeat-x;
		}
		.oc-post {
			top: 5.3rem;
			width: 0.4rem;
		}
		.oc-sign {
			top: 5.82rem;
			padding: 0.1rem 0.48rem 0.1rem 0.14rem;
			gap: 0.24rem;
		}
		.oc-sign-minus {
			width: 1.28rem;
			height: 1.28rem;
			font-size: 0.72rem;
		}
		.oc-sign-label {
			font-size: 0.64rem;
		}
		.oc-play {
			gap: 0.45rem;
			margin-top: 6.6rem;
		}
		.oc-crate {
			min-width: 8.4rem;
			max-width: 10.3rem;
			padding: 0.6rem 0.3rem 1.55rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.oc-fruits {
			max-width: 9.1rem;
			min-height: 3.8rem;
			gap: 0.09rem;
		}
		.oc-fruit,
		.oc-fruit-spot {
			width: 2.12rem;
			height: 2.12rem;
		}
		.oc-fruit-spot {
			border-radius: 0.55rem;
		}
		.oc-crate-count {
			left: 0.36rem;
			bottom: 0.38rem;
			font-size: 0.68rem;
			padding: 0.03rem 0.34rem;
			border-width: 1.5px;
		}
		.oc-tag {
			right: 0.36rem;
			bottom: 0.3rem;
			width: 1.5rem;
			height: 1.36rem;
			font-size: 0.82rem;
			border-width: 1.5px;
		}
		.oc-minus-basket {
			width: 6.5rem;
			height: 5.3rem;
			margin-bottom: 0.2rem;
		}
		.oc-basket-handle {
			height: 2.25rem;
			border-width: 0.26rem;
		}
		.oc-basket-body,
		.oc-basket-rim {
			border-width: 2.5px;
		}
		.oc-basket-rim {
			height: 0.82rem;
		}
		.oc-basket-plaque {
			font-size: 0.68rem;
			padding: 0.05rem 0.34rem;
		}
		.oc-basket-mini {
			width: 1.8rem;
			height: 1.8rem;
		}
		.oc-counter {
			border-width: 2.5px;
		}
		.oc-wheel {
			width: 1.95rem;
			height: 1.95rem;
		}
		.oc-wheel.w1 {
			left: 4%;
		}
		.oc-wheel.w2 {
			right: 4%;
		}
		.oc-coins {
			gap: 0.55rem;
			margin-bottom: 2.75rem;
		}
		.oc-coin {
			width: 3.3rem;
			height: 3.3rem;
			font-size: 1.6rem;
			border-width: 2.5px;
		}
		.oc-coin-ring {
			inset: 0.22rem;
		}

		/* B mobile */
		.bn-stage {
			min-height: 23rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.bn-counter::after {
			bottom: 4rem;
		}
		.bn-sun {
			left: 0.9rem;
			top: 0.7rem;
			width: 2rem;
			height: 2rem;
		}
		.bn-cloud.c1 {
			left: 3.6rem;
			top: 0.95rem;
			width: 2.1rem;
			height: 0.82rem;
		}
		.bn-cloud.c2 {
			right: 5rem;
			top: 1.2rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.bn-awning {
			top: 3.55rem;
			height: 1.72rem;
			background: repeating-linear-gradient(90deg, #79cfbf 0 1.32rem, #fffaf0 1.32rem 2.64rem);
		}
		.bn-awning::after {
			height: 0.52rem;
			background:
				radial-gradient(circle at 0.66rem 0, #79cfbf 0 0.654rem, transparent 0.658rem) 0 0 / 2.64rem
					0.54rem repeat-x,
				radial-gradient(circle at 0.66rem 0, #fffaf0 0 0.654rem, transparent 0.658rem) 1.32rem 0 /
					2.64rem 0.54rem repeat-x;
		}
		.bn-post {
			top: 5.2rem;
			width: 0.36rem;
		}
		.bn-bunting {
			top: 2.02rem;
			left: 6%;
			right: 6%;
		}
		.bn-bunting i {
			width: 0.6rem;
			height: 0.66rem;
		}
		.bn-bunny {
			right: 0.5rem;
			top: 1.86rem;
			width: 4.15rem;
			height: 4.15rem;
		}
		.bn-play {
			gap: 0.36rem;
			margin-top: 5.35rem;
		}
		.bn-plate {
			width: 10.2rem;
			min-height: 7.4rem;
			padding: 0.55rem 0.3rem 1.05rem;
			border-width: 2.5px;
		}
		.bn-fruits {
			max-width: 8.3rem;
			min-height: 3.5rem;
			gap: 0.08rem;
		}
		.bn-fruit,
		.bn-fruit-spot {
			width: 1.82rem;
			height: 1.82rem;
		}
		.bn-plate-count {
			font-size: 0.68rem;
			bottom: -0.62rem;
			border-width: 1.5px;
			padding: 0.04rem 0.42rem;
		}
		.bn-minus-tag {
			font-size: 0.68rem;
			right: 0.2rem;
			top: -0.62rem;
		}
		.bn-board {
			width: 6.15rem;
			height: 6.2rem;
			border-width: 3px;
			border-radius: 0.75rem;
		}
		.bn-board-top {
			font-size: 0.48rem;
		}
		.bn-board-num {
			font-size: 1.85rem;
		}
		.bn-counter {
			border-width: 2.5px;
		}
		.bn-cards {
			gap: 0.5rem;
		}
		.bn-card {
			width: 3.15rem;
			height: 3.05rem;
			font-size: 1.55rem;
			border-width: 2.5px;
			border-radius: 0.8rem;
		}

		/* C mobile */
		.pd-stage {
			min-height: 25.5rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.pd-sun {
			right: 0.9rem;
			top: 0.7rem;
			width: 2rem;
			height: 2rem;
		}
		.pd-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2.1rem;
			height: 0.82rem;
		}
		.pd-cloud.c2 {
			left: 4.6rem;
			top: 1.7rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.pd-reeds {
			top: 3rem;
			width: 1.9rem;
			height: 3rem;
		}
		.pd-dock {
			gap: 0.35rem;
			margin-top: 4.5rem;
		}
		.pd-tray {
			min-width: 8.4rem;
			max-width: 9.9rem;
			padding: 0.55rem 0.3rem 1.4rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.pd-fruits {
			max-width: 8.9rem;
			min-height: 3.8rem;
			gap: 0.08rem;
		}
		.pd-fruit,
		.pd-fruit-spot {
			width: 2.1rem;
			height: 2.1rem;
		}
		.pd-fruit-spot {
			border-radius: 0.55rem;
		}
		.pd-tray-count {
			font-size: 0.68rem;
			bottom: 0.34rem;
			border-width: 1.5px;
			padding: 0.03rem 0.38rem;
		}
		.pd-pad {
			width: 5.5rem;
			height: 4.1rem;
		}
		.pd-pad-leaf {
			height: 1.95rem;
		}
		.pd-pad-minus {
			font-size: 0.66rem;
			padding: 0.04rem 0.34rem;
			bottom: 0.28rem;
		}
		.pd-pad-mini {
			width: 1.8rem;
			height: 1.8rem;
			bottom: 1.22rem;
		}
		.pd-path {
			grid-template-columns: repeat(5, 2.85rem);
			gap: 0.32rem 0.26rem;
		}
		.pd-stone {
			width: 2.85rem;
			height: 2.8rem;
			font-size: 1.25rem;
			border-width: 2.5px;
		}
		.pd-stone.option {
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 255, 255, 0.9),
				0 0 0 0.14rem rgba(255, 214, 110, 0.6),
				0 0.2rem 0 #b9781f,
				0 0.3rem 0.4rem rgba(60, 60, 20, 0.25);
		}
		.pd-frog {
			width: 2.3rem;
			height: 2.1rem;
			bottom: 74%;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.oc-pip,
		.bn-pip,
		.pd-pip,
		.oc-coin,
		.oc-crate,
		.oc-minus-basket,
		.oc-basket-rim,
		.oc-basket-body,
		.oc-basket-plaque,
		.bn-card,
		.bn-board,
		.bn-plate,
		.bn-bunny,
		.pd-stone,
		.pd-stone.option,
		.pd-tray,
		.pd-pad,
		.pd-pad-leaf,
		.pd-pad-minus,
		.pd-frog {
			transition: none;
		}
		.oc-spark,
		.bn-spark,
		.pd-spark,
		.oc-cloud,
		.bn-cloud,
		.pd-cloud,
		.oc-fruit-spot,
		.oc-basket-mini,
		.oc-tag.good,
		.oc-coin.good,
		.oc-coin.wrong,
		.bn-fruit-spot,
		.bn-minus-tag,
		.bn-bunny.hop,
		.bn-board.good,
		.bn-board.wrong,
		.bn-card.good,
		.bn-card.wrong,
		.pd-fruit-spot,
		.pd-pad-mini,
		.pd-frog.hop,
		.pd-stone.good,
		.pd-stone.wrong,
		.pd-shimmer,
		.pd-bloom {
			animation: none;
		}
		.oc-burst,
		.bn-burst,
		.pd-burst {
			display: none;
		}
		.bn-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
