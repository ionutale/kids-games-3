<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One more redesign, round 2 (mechanics rework).
	 * Three genuinely new mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10), reusing only the approved shared realistic fruit.* stickers
	 * and the shared realistic bunny face.happy in B:
	 *   A Sunny kitchen bowl — act it out: drag or tap one loose fruit into the ceramic bowl so the
	 *     wooden numeral tags wake up, then tap the tag that shows how many fruit are in the bowl now.
	 *   B Bunny's toy phone  — production: type the number that is one more on the toy keypad
	 *     (⌫ deletes), then press Call; the phone rings and Bunny hops.
	 *   C Honey-dot counter  — build one more: tap 10 sockets to pop honey dots in or out until the
	 *     board shows one more, then press Done!.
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
	const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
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

	let alive = true;

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				if (!alive) return;
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!alive) return;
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
	const kbTimers = makeTimers();
	const bpTimers = makeTimers();
	const hdTimers = makeTimers();

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	// ── A — Sunny kitchen bowl ──────────────────────────────────────────────
	let kbBoard = $state(0);
	let kbPips = $state<boolean[]>([false, false, false]);
	let kbDone = $state(false);
	let kbFeedback = $state<'correct' | 'wrong' | null>(null);
	let kbWrong = $state<number | null>(null);
	let kbRight = $state<number | null>(null);
	let kbMisses = $state(0);
	let kbAdded = $state(false);
	let kbDragPointer = -1;
	let kbDragIndex = $state(-1);
	let kbStartX = 0;
	let kbStartY = 0;
	let kbMoved = false;
	let kbDragActive = $state(false);
	let kbHover = $state(false);
	let kbGhost = $state<{ x: number; y: number } | null>(null);
	let kbSuppressClick = false;

	const kbCurrent = $derived(DEMO_BOARDS[kbBoard] ?? DEMO_BOARDS[0]);
	const kbBusy = $derived(kbDone || kbFeedback !== null);
	const kbCorrect = $derived(kbFeedback === 'correct' && kbRight !== null);
	const kbBowlCount = $derived(kbCurrent.shown + (kbAdded ? 1 : 0));
	const kbLooseCount = $derived(kbAdded ? 2 : 3);
	const kbHelper = $derived.by(() => {
		if (kbFeedback === 'correct') return `One more than ${kbCurrent.shown} is ${kbCurrent.answer}!`;
		if (kbFeedback === 'wrong')
			return 'Count the fruit in the bowl — which wooden tag is one more?';
		if (!kbAdded) return 'Add one more fruit to the bowl — drag a fruit in or tap one.';
		return 'Now tap the wooden tag that shows how many fruit are in the bowl.';
	});

	function resetKbDrag(): void {
		kbDragPointer = -1;
		kbDragIndex = -1;
		kbMoved = false;
		kbDragActive = false;
		kbHover = false;
		kbGhost = null;
	}
	function kbStart(): void {
		kbTimers.clear();
		kbBoard = 0;
		kbPips = [false, false, false];
		kbDone = false;
		kbFeedback = null;
		kbWrong = null;
		kbRight = null;
		kbMisses = 0;
		kbAdded = false;
		kbSuppressClick = false;
		resetKbDrag();
	}
	function kbAdd(): void {
		if (kbDone || kbFeedback !== null || kbAdded) return;
		kbAdded = true;
	}
	function kbAnswer(value: number): void {
		if (kbDone || kbFeedback !== null || !kbAdded) return;
		if (value === kbCurrent.answer) {
			kbWrong = null;
			kbRight = value;
			kbFeedback = 'correct';
			kbTimers.later(ADVANCE_MS, () => {
				if (kbBoard < TOTAL_HONEY_PIPS) {
					kbPips = kbPips.map((done, index) => (index === kbBoard ? true : done));
				}
				kbFeedback = null;
				kbRight = null;
				kbAdded = false;
				resetKbDrag();
				if (kbBoard + 1 >= TOTAL_DEMO_BOARDS) kbDone = true;
				else kbBoard += 1;
			});
		} else {
			kbRight = null;
			kbWrong = value;
			kbFeedback = 'wrong';
			kbMisses += 1;
			kbTimers.later(WRONG_MS, () => {
				kbFeedback = null;
				kbWrong = null;
			});
		}
	}
	function kbDown(event: PointerEvent, index: number): void {
		if (kbDone || kbFeedback !== null || kbAdded) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		kbDragPointer = event.pointerId;
		kbStartX = event.clientX;
		kbStartY = event.clientY;
		kbDragIndex = index;
		kbMoved = false;
		kbDragActive = false;
		kbHover = false;
		kbGhost = null;
	}
	function kbMove(event: PointerEvent): void {
		if (kbDragPointer === -1 || event.pointerId !== kbDragPointer || kbDragIndex === -1) return;
		if (kbDone || kbFeedback !== null || kbAdded) return;
		if (!kbMoved) {
			if (Math.hypot(event.clientX - kbStartX, event.clientY - kbStartY) < 8) return;
			kbMoved = true;
			kbDragActive = true;
		}
		kbGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		kbHover = !!under?.closest?.('.kb-bowl');
	}
	function kbUp(event: PointerEvent): void {
		if (kbDragPointer === -1 || event.pointerId !== kbDragPointer) return;
		const wasMoved = kbMoved;
		const over = kbHover;
		resetKbDrag();
		if (wasMoved) {
			kbSuppressClick = true;
			kbTimers.later(0, () => {
				kbSuppressClick = false;
			});
			if (over && !kbDone && kbFeedback === null && !kbAdded) kbAdd();
		}
	}
	function kbCancel(event: PointerEvent): void {
		if (kbDragPointer === -1 || event.pointerId !== kbDragPointer) return;
		resetKbDrag();
	}
	function kbTap(): void {
		if (kbSuppressClick) return;
		kbAdd();
	}

	// ── B — Bunny's toy phone ───────────────────────────────────────────────
	let bpBoard = $state(0);
	let bpPips = $state<boolean[]>([false, false, false]);
	let bpDone = $state(false);
	let bpFeedback = $state<'correct' | 'wrong' | null>(null);
	let bpWrong = $state<number | null>(null);
	let bpRight = $state<number | null>(null);
	let bpMisses = $state(0);
	let bpDisplay = $state('');

	const bpCurrent = $derived(DEMO_BOARDS[bpBoard] ?? DEMO_BOARDS[0]);
	const bpBusy = $derived(bpDone || bpFeedback !== null);
	const bpCorrect = $derived(bpFeedback === 'correct' && bpRight !== null);
	const bpWrongShown = $derived(bpFeedback === 'wrong');
	const bpCallDisabled = $derived(bpBusy || bpDisplay.length === 0);
	const bpHelper = $derived.by(() => {
		if (bpFeedback === 'correct')
			return `You called it! One more than ${bpCurrent.shown} is ${bpCurrent.answer}!`;
		if (bpFeedback === 'wrong')
			return 'Count the fruit again — type the number that is one more, then press Call.';
		if (bpDisplay.length === 0) {
			return `How many fruit are on the card after one more? Type the number, then press Call.`;
		}
		return 'Press Call to check your number.';
	});

	function bpStart(): void {
		bpTimers.clear();
		bpBoard = 0;
		bpPips = [false, false, false];
		bpDone = false;
		bpFeedback = null;
		bpWrong = null;
		bpRight = null;
		bpMisses = 0;
		bpDisplay = '';
	}
	function bpDigit(digit: string): void {
		if (bpDone || bpFeedback !== null) return;
		if (bpDisplay.length >= 2) return;
		bpDisplay = bpDisplay + digit;
	}
	function bpBackspace(): void {
		if (bpDone || bpFeedback !== null) return;
		if (bpDisplay.length === 0) return;
		bpDisplay = bpDisplay.slice(0, -1);
	}
	function bpCall(): void {
		if (bpDone || bpFeedback !== null || bpDisplay.length === 0) return;
		const value = Number(bpDisplay);
		if (value === bpCurrent.answer) {
			bpWrong = null;
			bpRight = value;
			bpFeedback = 'correct';
			bpTimers.later(ADVANCE_MS, () => {
				if (bpBoard < TOTAL_HONEY_PIPS) {
					bpPips = bpPips.map((done, index) => (index === bpBoard ? true : done));
				}
				bpFeedback = null;
				bpRight = null;
				bpDisplay = '';
				if (bpBoard + 1 >= TOTAL_DEMO_BOARDS) bpDone = true;
				else bpBoard += 1;
			});
		} else {
			bpRight = null;
			bpWrong = value;
			bpFeedback = 'wrong';
			bpMisses += 1;
			bpTimers.later(WRONG_MS, () => {
				bpFeedback = null;
				bpWrong = null;
			});
		}
	}

	// ── C — Honey-dot counter ───────────────────────────────────────────────
	let hdBoard = $state(0);
	let hdPips = $state<boolean[]>([false, false, false]);
	let hdDone = $state(false);
	let hdFeedback = $state<'correct' | 'wrong' | null>(null);
	let hdWrongCount = $state<number | null>(null);
	let hdRightCount = $state<number | null>(null);
	let hdMisses = $state(0);
	let hdFilled = $state<boolean[]>(Array.from({ length: 10 }, () => false));

	const hdCurrent = $derived(DEMO_BOARDS[hdBoard] ?? DEMO_BOARDS[0]);
	const hdCount = $derived(hdFilled.filter(Boolean).length);
	const hdBusy = $derived(hdDone || hdFeedback !== null);
	const hdCorrect = $derived(hdFeedback === 'correct' && hdRightCount !== null);
	const hdWrongShown = $derived(hdFeedback === 'wrong');
	const hdHelper = $derived.by(() => {
		if (hdFeedback === 'correct')
			return `${hdCurrent.shown} and one more makes ${hdCurrent.answer}!`;
		if (hdFeedback === 'wrong') {
			return 'Count the fruit again — fill one dot for each fruit there would be, then press Done!';
		}
		return `Count the fruit on the plate. Tap the sockets to fill one dot for each fruit after one more, then press Done!`;
	});

	function emptyDots(): boolean[] {
		return Array.from({ length: 10 }, () => false);
	}
	function hdStart(): void {
		hdTimers.clear();
		hdBoard = 0;
		hdPips = [false, false, false];
		hdDone = false;
		hdFeedback = null;
		hdWrongCount = null;
		hdRightCount = null;
		hdMisses = 0;
		hdFilled = emptyDots();
	}
	function hdToggle(index: number): void {
		if (hdDone || hdFeedback !== null) return;
		hdFilled = hdFilled.map((filled, i) => (i === index ? !filled : filled));
	}
	function hdPressDone(): void {
		if (hdDone || hdFeedback !== null) return;
		const count = hdCount;
		if (count === hdCurrent.answer) {
			hdWrongCount = null;
			hdRightCount = count;
			hdFeedback = 'correct';
			hdTimers.later(ADVANCE_MS, () => {
				if (hdBoard < TOTAL_HONEY_PIPS) {
					hdPips = hdPips.map((done, index) => (index === hdBoard ? true : done));
				}
				hdFeedback = null;
				hdRightCount = null;
				hdFilled = emptyDots();
				if (hdBoard + 1 >= TOTAL_DEMO_BOARDS) hdDone = true;
				else hdBoard += 1;
			});
		} else {
			hdRightCount = null;
			hdWrongCount = count;
			hdFeedback = 'wrong';
			hdMisses += 1;
			hdTimers.later(WRONG_MS, () => {
				hdFeedback = null;
				hdWrongCount = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			kbTimers.clear();
			bpTimers.clear();
			hdTimers.clear();
			iteration = key;
			if (key === 'A') kbStart();
			else if (key === 'B') bpStart();
			else hdStart();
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
		if (iteration === 'A') kbStart();
		else if (iteration === 'B') bpStart();
		else hdStart();
	}
	function onWindowPointerMove(event: PointerEvent): void {
		kbMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		kbUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		kbCancel(event);
	}
	onDestroy(() => {
		alive = false;
		kbTimers.clear();
		bpTimers.clear();
		hdTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				progressLabel: 'Added',
				board: kbDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${kbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: kbDone ? '—' : `${kbCurrent.shown} + 1`,
				progress: kbDone ? '—' : kbAdded ? '1 / 1' : '0 / 1',
				honey: `${kbPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
				choice: kbDone
					? '—'
					: kbRight !== null
						? `Picked ${kbRight} ✓`
						: kbWrong !== null
							? `Picked ${kbWrong} · not one more`
							: '—',
				result: kbDone ? 'done' : (kbFeedback ?? 'idle'),
				misses: kbMisses
			};
		}
		if (iteration === 'B') {
			return {
				progressLabel: 'Typed',
				board: bpDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: bpDone ? '—' : `${bpCurrent.shown} + 1`,
				progress: bpDone ? '—' : bpDisplay.length > 0 ? '1 / 1' : '0 / 1',
				honey: `${bpPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
				choice: bpDone
					? '—'
					: bpRight !== null
						? `Typed ${bpRight} ✓`
						: bpWrong !== null
							? `Typed ${bpWrong} · not one more`
							: '—',
				result: bpDone ? 'done' : (bpFeedback ?? 'idle'),
				misses: bpMisses
			};
		}
		return {
			progressLabel: 'Filled',
			board: hdDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${hdBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: hdDone ? '—' : `${hdCurrent.shown} + 1`,
			progress: hdDone ? '—' : hdCount > 0 ? '1 / 1' : '0 / 1',
			honey: `${hdPips.filter(Boolean).length} / ${TOTAL_HONEY_PIPS}`,
			choice: hdDone
				? '—'
				: hdRightCount !== null
					? `Done with ${hdRightCount} ${hdRightCount === 1 ? 'dot' : 'dots'} ✓`
					: hdWrongCount !== null
						? `Done with ${hdWrongCount} ${hdWrongCount === 1 ? 'dot' : 'dots'} · not one more`
						: '—',
			result: hdDone ? 'done' : (hdFeedback ?? 'idle'),
			misses: hdMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — One more redesign round 2 rework (3 new mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

{#snippet doneCard(v: PrototypeMechanicKey)}
	<div class="proto-done">
		<Confetti />
		<div class="proto-win-art" aria-hidden="true">
			<span class="proto-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="proto-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{mechanicConfig(v).doneTitle}</h2>
		<p>{mechanicConfig(v).doneSubtitle}</p>
		<div class="proto-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button
			class="btn"
			type="button"
			onclick={() => (v === 'A' ? kbStart() : v === 'B' ? bpStart() : hdStart())}
		>
			Play again
		</button>
	</div>
{/snippet}

{#snippet pips(cls: string, pips: boolean[])}
	<div class={`${cls}-pips kb-pips`} aria-hidden="true">
		{#each pips as done, index (index)}
			<span class={`${cls}-pip kb-pip`} class:full={done}></span>
		{/each}
	</div>
{/snippet}

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (mechanics rework) · not shipped</span>
		<h1>One more — mechanics rework</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game shape: kind <code>choice</code> with
			native
			<code>fruitGroup</code>, prompt <code>omore_prompt_lead</code>/<code>
				omore_prompt_word
			</code>/<code>omore_prompt_tail</code>
			and hint <code>omore_hint</code>; this rework reuses only existing localized keys (<code>
				omore_name
			</code>, <code>allLevels</code>, <code>correctTap</code>, <code>tryAgain</code>,
			<code>omore_desc</code>). Same four demo boards mirror the level ladder — Board 1 Level 1 /
			apple / shown 1 → answer 2 (options 4, 2), Board 2 Level 4 / banana / shown 3 → answer 4
			(options 4, 1, 6), Board 3 Level 7 / lemon / shown 5 → answer 6 (options 8, 6, 7, tight),
			Board 4 Level 10 / watermelon / shown 7 → answer 8 (options 9, 8, 10, 6, tight) — with the 10
			approved shared realistic <code>fruit.*</code> stickers (no new stickers, art keys or
			messages; all 10 shared fruits in the tray) and B also reuses the shared realistic bunny
			<code>face.happy</code>
			sticker.
			<strong>A Sunny kitchen bowl</strong> — a warm morning farmhouse kitchen with a ceramic bowl
			on a blue/red gingham mat and a side saucer of 3 loose fruit: first act it out by adding one
			more fruit to the bowl (drag a loose fruit in or tap it) so the wooden numeral tags wake up,
			then tap the wooden tag that shows how many fruit are in the bowl now (bowl rim green, 6
			sparks).
			<strong>B Bunny's toy phone</strong> — a cozy playroom desk with the shared realistic Bunny
			peeking beside a chunky push-button toy phone and an easel card: type the number that is one
			more on the 3 × 4 keypad (<code>⌫</code> deletes a digit) and press Call — the phone rings,
			wiggles and Bunny hops. <strong>C Honey-dot counter</strong> — a sunny craft table with a
			wooden ten-socket counting board (2 × 5 dimpled sockets), a numeral window and a brass Done!
			button: tap sockets to pop honey dots in or out until the count is one more, then press Done!.
			Wrong answers always show coral + <code>tryAgain</code> “Try again!” with a 900 ms lock (no
			fail state, misses counted across the session); right answers give 6 sparkles,
			<code>correctTap</code>
			“Yes!”, a 1040 ms hold, then a filled honey pip (three pips fill after boards 1–3; board 4 completion
			shows the win card with Confetti, realistic apple + watermelon art and Play again). Reduced motion
			keeps all timing with static results; play all three, then pick one.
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
				{#if kbDone}
					{@render doneCard('A')}
				{:else}
					<p class="proto-kicker">Board {kbBoard + 1} of {TOTAL_DEMO_BOARDS} · {kbCurrent.label}</p>
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="kb-helper" class:good={kbCorrect}>{kbHelper}</p>
					{@render pips('kb', kbPips)}
					<div
						class="kb-stage"
						data-feedback={kbFeedback ?? ''}
						data-board={kbBoard + 1}
						data-phase={kbAdded ? 'choose' : 'add'}
					>
						<span class="kb-wall" aria-hidden="true"></span>
						<span class="kb-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="kb-window" aria-hidden="true">
							<span class="kb-sky">
								<span class="kb-sun"></span>
								<span class="kb-cloud c1"></span>
								<span class="kb-cloud c2"></span>
							</span>
							<span class="kb-mullion v"></span>
							<span class="kb-mullion h"></span>
						</span>
						<span class="kb-shelf" aria-hidden="true">
							<i class="kb-jar j1"></i>
							<i class="kb-jar j2"></i>
							<i class="kb-cup"></i>
							<i class="kb-teapot"><b></b></i>
							<i class="kb-shelf-board"></i>
						</span>
						<span class="kb-plant" aria-hidden="true">
							<i class="kb-leaf l1"></i>
							<i class="kb-leaf l2"></i>
							<i class="kb-leaf l3"></i>
							<i class="kb-pot"></i>
						</span>
						<span class="kb-counter" aria-hidden="true"></span>
						<div class="kb-scene">
							<div class="kb-counter-row">
								<div class="kb-mat" class:good={kbCorrect}>
									<div
										class="kb-bowl"
										class:hot={kbHover}
										class:added={kbAdded}
										class:good={kbCorrect}
										role="img"
										aria-label={kbAdded
											? `${kbBowlCount} ${kbCurrent.fruitPlural} in the bowl`
											: `${kbCurrent.shown} ${kbCurrent.fruitPlural} in the bowl`}
									>
										{#each range(kbBowlCount) as index (index)}
											<span
												class="kb-fruit"
												class:added={kbAdded && index === kbCurrent.shown}
												data-fruit-index={index}
												aria-hidden="true"
											>
												<FruitArt fruit={kbCurrent.fruit} i={index} happy={kbCorrect} />
											</span>
										{/each}
										{#if kbCorrect && kbRight !== null}
											<span class="kb-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="kb-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</div>
								</div>
								<div class="kb-saucer" role="group" aria-label={`Loose ${kbCurrent.fruitPlural}`}>
									<span class="kb-plus" aria-hidden="true">+1</span>
									{#each range(kbLooseCount) as index (index)}
										<button
											class="kb-loose"
											class:dragging={kbDragActive && kbDragIndex === index}
											type="button"
											data-loose={index}
											aria-label={`Add one ${kbCurrent.fruit}`}
											onclick={kbTap}
											onpointerdown={(event) => kbDown(event, index)}
										>
											<span class="kb-loose-art" aria-hidden="true">
												<FruitArt fruit={kbCurrent.fruit} i={index} />
											</span>
										</button>
									{/each}
								</div>
							</div>
							<div
								class="kb-tags"
								role="group"
								aria-label="Which number is one more? Tap the wooden tag that shows how many fruit are in the bowl."
							>
								{#each kbCurrent.options as option (option)}
									<button
										class="kb-tag"
										class:good={kbCorrect && kbRight === option}
										class:wrong={kbFeedback === 'wrong' && kbWrong === option}
										data-value={option}
										type="button"
										disabled={!kbAdded || kbBusy}
										aria-label={`Tag ${option}`}
										onclick={() => kbAnswer(option)}
									>
										<span class="kb-tag-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback kb-feedback"
						class:good={kbFeedback === 'correct'}
						class:retry={kbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if kbFeedback === 'correct'}{m.correctTap()}{:else if kbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if bpDone}
					{@render doneCard('B')}
				{:else}
					<p class="proto-kicker">Board {bpBoard + 1} of {TOTAL_DEMO_BOARDS} · {bpCurrent.label}</p>
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="bp-helper" class:good={bpCorrect}>{bpHelper}</p>
					{@render pips('bp', bpPips)}
					<div class="bp-stage" data-feedback={bpFeedback ?? ''} data-board={bpBoard + 1}>
						<span class="bp-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="bp-window" aria-hidden="true">
							<span class="bp-sky">
								<span class="bp-sun"></span>
								<span class="bp-cloud c1"></span>
								<span class="bp-cloud c2"></span>
							</span>
							<span class="bp-mullion v"></span>
							<span class="bp-mullion h"></span>
						</span>
						<span class="bp-shelf" aria-hidden="true">
							<i class="bp-lamp"><b></b></i>
							<i class="bp-book b1"></i>
							<i class="bp-book b2"></i>
							<i class="bp-book b3"></i>
							<i class="bp-plant"><b></b><em></em></i>
							<i class="bp-shelf-board"></i>
						</span>
						<span class="bp-desk" aria-hidden="true"></span>
						<div class="bp-scene">
							<div class="bp-easel">
								<div class="bp-card">
									<span class="bp-card-label">After +1?</span>
									<div
										class="bp-pile"
										role="img"
										aria-label={`${bpCurrent.shown} ${bpCurrent.fruitPlural} on the easel card`}
									>
										{#each range(bpCurrent.shown) as index (index)}
											<span class="bp-pile-fruit" data-fruit-index={index} aria-hidden="true">
												<FruitArt fruit={bpCurrent.fruit} i={index} happy={bpCorrect} />
											</span>
										{/each}
									</div>
								</div>
								<span class="bp-easel-leg l" aria-hidden="true"></span>
								<span class="bp-easel-leg r" aria-hidden="true"></span>
							</div>
							<div class="bp-phone" class:good={bpCorrect} class:ringing={bpCorrect}>
								<div class="bp-handset-row" aria-hidden="true">
									<span class="bp-handset">
										<i class="bp-ear left"></i>
										<i class="bp-grip"></i>
										<i class="bp-ear right"></i>
									</span>
									<svg class="bp-cord" viewBox="0 0 90 24" focusable="false">
										<path
											d="M3 12 q5 -11 10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0 t10 0"
											fill="none"
											stroke="#b9824a"
											stroke-width="4"
											stroke-linecap="round"
										/>
									</svg>
								</div>
								<div class="bp-body">
									<div
										class="bp-screen"
										class:good={bpCorrect}
										class:wrong={bpWrongShown}
										data-empty={bpDisplay.length === 0}
										aria-live="polite"
										aria-label="Phone screen"
									>
										<span class="bp-screen-value">{bpDisplay || '—'}</span>
									</div>
									<div class="bp-keypad" role="group" aria-label="Bunny's toy phone keypad">
										{#each KEYPAD_DIGITS as digit (digit)}
											<button
												class="bp-key"
												type="button"
												data-key={digit}
												disabled={bpBusy}
												onclick={() => bpDigit(digit)}
											>
												{digit}
											</button>
										{/each}
										<button
											class="bp-key bp-back"
											type="button"
											data-key="back"
											aria-label="Backspace"
											disabled={bpBusy}
											onclick={bpBackspace}
										>
											⌫
										</button>
										<button
											class="bp-key bp-zero"
											type="button"
											data-key="0"
											disabled={bpBusy}
											onclick={() => bpDigit('0')}
										>
											0
										</button>
										<button
											class="bp-call"
											type="button"
											disabled={bpCallDisabled}
											aria-label="Call"
											onclick={bpCall}
										>
											Call
										</button>
									</div>
								</div>
								{#if bpCorrect && bpRight !== null}
									<span class="bp-notes" aria-hidden="true">
										<i class="bp-note n1">♪</i>
										<i class="bp-note n2">♫</i>
										<i class="bp-note n3">♪</i>
									</span>
									<span class="bp-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="bp-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<div class="bp-bunny" class:good={bpCorrect}>
								<BunnyFace emotion="happy" label="Bunny" i={1} />
							</div>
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
				{#if hdDone}
					{@render doneCard('C')}
				{:else}
					<p class="proto-kicker">Board {hdBoard + 1} of {TOTAL_DEMO_BOARDS} · {hdCurrent.label}</p>
					<h2 class="proto-title">{m.omore_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="hd-helper" class:good={hdCorrect}>{hdHelper}</p>
					{@render pips('hd', hdPips)}
					<div class="hd-stage" data-feedback={hdFeedback ?? ''} data-board={hdBoard + 1}>
						<span class="hd-sunbeam" aria-hidden="true"></span>
						<span class="hd-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="hd-window" aria-hidden="true">
							<span class="hd-sky">
								<span class="hd-sun"></span>
								<span class="hd-cloud c1"></span>
								<span class="hd-cloud c2"></span>
							</span>
							<span class="hd-mullion v"></span>
							<span class="hd-mullion h"></span>
						</span>
						<span class="hd-stars" aria-hidden="true">
							<i class="hd-star s1">★</i>
							<i class="hd-star s2">★</i>
							<i class="hd-star s3">★</i>
						</span>
						<span class="hd-shelf" aria-hidden="true">
							<i class="hd-jar j1"></i>
							<i class="hd-jar j2"></i>
							<i class="hd-crayon-cup">
								<b class="hd-crayon c1"></b>
								<b class="hd-crayon c2"></b>
								<b class="hd-crayon c3"></b>
								<b class="hd-crayon c4"></b>
							</i>
							<i class="hd-plant"><b></b><em></em></i>
							<i class="hd-shelf-board"></i>
						</span>
						<span class="hd-cloth" aria-hidden="true"></span>
						<div class="hd-scene">
							<div class="hd-table-row">
								<div
									class="hd-plate"
									role="img"
									aria-label={`${hdCurrent.shown} ${hdCurrent.fruitPlural} on the plate`}
								>
									{#each range(hdCurrent.shown) as index (index)}
										<span class="hd-fruit" data-fruit-index={index} aria-hidden="true">
											<FruitArt fruit={hdCurrent.fruit} i={index} happy={hdCorrect} />
										</span>
									{/each}
								</div>
								<div
									class="hd-board"
									class:good={hdCorrect}
									class:wrong={hdWrongShown}
									role="group"
									aria-label="Honey-dot counting board"
								>
									<i class="hd-hinge l" aria-hidden="true"></i>
									<i class="hd-hinge r" aria-hidden="true"></i>
									<div class="hd-board-head">
										<span
											class="hd-window-num"
											class:good={hdCorrect}
											class:wrong={hdWrongShown}
											aria-live="polite"
										>
											<small>dots</small>
											<strong>{hdCount}</strong>
										</span>
									</div>
									<div class="hd-grid">
										{#each hdFilled as filled, index (index)}
											<button
												class="hd-socket"
												class:filled
												class:good={hdCorrect && filled}
												type="button"
												data-socket={index}
												disabled={hdBusy}
												aria-pressed={filled}
												aria-label={`Socket ${index + 1} ${filled ? 'filled' : 'empty'}`}
												onclick={() => hdToggle(index)}
											>
												{#if filled}
													<span class="hd-dot" class:good={hdCorrect} aria-hidden="true"></span>
												{/if}
											</button>
										{/each}
									</div>
									<button
										class="hd-done-btn"
										class:good={hdCorrect}
										class:wrong={hdWrongShown}
										type="button"
										disabled={hdBusy}
										onclick={hdPressDone}
									>
										Done!
									</button>
									{#if hdCorrect && hdRightCount !== null}
										<span class="hd-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="hd-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							</div>
						</div>
					</div>
					<p
						class="feedback hd-feedback"
						class:good={hdFeedback === 'correct'}
						class:retry={hdFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if hdFeedback === 'correct'}{m.correctTap()}{:else if hdFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt data-state="progress-label">{statePanel.progressLabel}</dt>
					<dd data-state="progress">{statePanel.progress}</dd>
				</div>
				<div>
					<dt>Honey pips</dt>
					<dd data-state="honey">{statePanel.honey}</dd>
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
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys, stickers or
				messages in this round); B also reuses the shared realistic bunny <code>face.happy</code>
				sticker — legacy <code>FruitArt</code> SVG stays as fallback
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

{#if iteration === 'A' && kbGhost && kbDragActive && kbDragIndex !== -1}
	<span class="kb-ghost" style={`left:${kbGhost.x}px; top:${kbGhost.y}px;`} aria-hidden="true">
		<span class="kb-ghost-art">
			<FruitArt fruit={kbCurrent.fruit} i={kbDragIndex} />
		</span>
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
		background-color: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		transition:
			border-color 140ms ease,
			background-color 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background-color: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background-color: #f5a623;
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
	.proto-reset:focus-visible,
	.kb-tag:focus-visible,
	.kb-loose:focus-visible,
	.bp-key:focus-visible,
	.bp-call:focus-visible,
	.hd-socket:focus-visible,
	.hd-done-btn:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	/* ── Done card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.proto-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background-color: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.proto-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.proto-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.proto-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.proto-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, sparks ─────────────────────────────────────── */
	.kb-helper,
	.bp-helper,
	.hd-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background-color: #fff7e6;
		border: 1.5px solid #f0dcba;
		color: #7a4a12;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		box-sizing: border-box;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.kb-helper.good,
	.bp-helper.good,
	.hd-helper.good {
		background-color: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.kb-pips,
	.bp-pips,
	.hd-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.26rem 0.48rem;
		border-radius: 0.55rem;
		background-color: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.kb-pip,
	.bp-pip,
	.hd-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background-color: #fffaf0;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.kb-pip.full,
	.bp-pip.full,
	.hd-pip.full {
		background-color: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.kb-pip.full::before,
	.bp-pip.full::before,
	.hd-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.kb-burst,
	.bp-burst,
	.hd-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.kb-spark,
	.bp-spark,
	.hd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background-color: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: one-more-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.kb-spark:nth-child(even),
	.bp-spark:nth-child(even),
	.hd-spark:nth-child(even) {
		background-color: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.kb-spark:nth-child(3n),
	.bp-spark:nth-child(3n),
	.hd-spark:nth-child(3n) {
		background-color: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.kb-tag.good,
	.hd-done-btn.good {
		animation: one-more-good-hop 520ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.kb-tag.wrong,
	.hd-done-btn.wrong {
		animation: one-more-shake 420ms ease;
	}

	.kb-feedback,
	.bp-feedback,
	.hd-feedback {
		position: relative;
		z-index: 3;
	}

	/* ── A — Sunny kitchen bowl ───────────────────────────────────────────── */
	.kb-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 28.5rem;
		padding: 6.3rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d2b4;
		overflow: hidden;
		overflow: clip;
		box-sizing: border-box;
		background-color: #fdeed6;
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.kb-stage[data-feedback='correct'] {
		border-color: #6fbf73;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.kb-stage[data-feedback='wrong'] {
		border-color: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.kb-wall {
		position: absolute;
		inset: 0 0 auto 0;
		height: 5.6rem;
		background-color: #ffe9c9;
		background-image: linear-gradient(180deg, #ffe6bf 0%, #fff3df 100%);
		pointer-events: none;
		z-index: 0;
	}

	.kb-counter {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background-color: #fff3e0;
		background-image:
			repeating-linear-gradient(90deg, rgba(217, 160, 91, 0.22) 0 14px, transparent 14px 28px),
			repeating-linear-gradient(0deg, rgba(217, 160, 91, 0.2) 0 14px, transparent 14px 28px);
		border-top: 4px solid #d9a05b;
		pointer-events: none;
		z-index: 0;
	}

	.kb-bunting {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.15rem;
		width: 8.4rem;
		justify-content: center;
		z-index: 1;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: kb-bunting-sway 3.6s ease-in-out infinite alternate;
	}

	.kb-bunting::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.1rem;
		height: 2px;
		background: #b9824a;
		border-radius: 2px;
	}

	.kb-bunting i {
		width: 0.72rem;
		height: 0.9rem;
		margin-top: 0.08rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background-color: #f5a623;
	}

	.kb-bunting i:nth-child(2n) {
		background-color: #5aa9e6;
	}

	.kb-bunting i:nth-child(3n) {
		background-color: #e4574f;
	}

	.kb-window {
		position: absolute;
		left: 0.7rem;
		top: 0.65rem;
		width: 30%;
		height: 4.4rem;
		border-radius: 0.6rem;
		border: 4px solid #fffaf0;
		background-color: #bfe4ff;
		box-shadow: 0 0.22rem 0.5rem rgba(120, 80, 40, 0.18);
		overflow: hidden;
		z-index: 1;
		pointer-events: none;
		box-sizing: border-box;
	}

	.kb-sky {
		position: absolute;
		inset: 0;
		background-color: #bfe4ff;
		background-image: linear-gradient(180deg, #a9d9ff 0%, #d8efff 68%, #ffeccd 100%);
	}

	.kb-sun {
		position: absolute;
		right: 0.45rem;
		top: 0.35rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background-color: #ffd45e;
		background-image: radial-gradient(circle at 40% 40%, #fff9d2 0 36%, #ffd45e 66%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 226, 130, 0.42),
			0 0 0 0.5rem rgba(255, 226, 130, 0.18);
	}

	.kb-cloud {
		position: absolute;
		width: 1.7rem;
		height: 0.62rem;
		border-radius: 999px;
		background-color: #ffffff;
		opacity: 0.94;
		animation: kb-cloud-drift 7s ease-in-out infinite alternate;
	}

	.kb-cloud::before,
	.kb-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background-color: #ffffff;
	}

	.kb-cloud::before {
		width: 0.8rem;
		height: 0.8rem;
		left: 0.25rem;
		top: -0.34rem;
	}

	.kb-cloud::after {
		width: 0.6rem;
		height: 0.6rem;
		left: 0.85rem;
		top: -0.22rem;
	}

	.kb-cloud.c1 {
		left: 0.6rem;
		top: 1.7rem;
	}

	.kb-cloud.c2 {
		left: 52%;
		top: 2.6rem;
		animation-duration: 9s;
		animation-direction: alternate-reverse;
		transform: scale(0.8);
	}

	.kb-mullion {
		position: absolute;
		background-color: #fffaf0;
		z-index: 2;
	}

	.kb-mullion.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 3px;
		transform: translateX(-50%);
	}

	.kb-mullion.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		transform: translateY(-50%);
	}

	.kb-shelf {
		position: absolute;
		right: 0.75rem;
		top: 0.85rem;
		width: 32%;
		height: 4.4rem;
		z-index: 1;
		pointer-events: none;
	}

	.kb-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.42rem;
		border-radius: 0.2rem;
		background-color: #c98f5a;
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.25);
	}

	.kb-jar {
		position: absolute;
		bottom: 0.42rem;
		width: 1.5rem;
		height: 2rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		border: 2px solid #d9b27c;
		box-sizing: border-box;
	}

	.kb-jar::before {
		content: '';
		position: absolute;
		left: 0.16rem;
		right: 0.16rem;
		top: -0.34rem;
		height: 0.34rem;
		border-radius: 0.18rem 0.18rem 0 0;
		background-color: #f5a623;
	}

	.kb-jar.j1 {
		left: 12%;
		background-color: #ffd9a0;
	}

	.kb-jar.j2 {
		left: 40%;
		height: 1.7rem;
		background-color: #f7a8a2;
	}

	.kb-cup {
		position: absolute;
		bottom: 0.42rem;
		right: 12%;
		width: 1.5rem;
		height: 1.55rem;
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		border: 2px solid #6fb0d8;
		background-color: #d8efff;
		box-sizing: border-box;
	}

	.kb-cup::after {
		content: '';
		position: absolute;
		right: -0.62rem;
		top: 0.25rem;
		width: 0.55rem;
		height: 0.8rem;
		border-radius: 50%;
		border: 2.5px solid #6fb0d8;
		border-left-color: transparent;
		box-sizing: border-box;
	}

	.kb-teapot {
		position: absolute;
		bottom: 0.42rem;
		right: 38%;
		width: 1.95rem;
		height: 1.55rem;
		border-radius: 45% 45% 50% 50%;
		background-color: #9ecfec;
		border: 2px solid #6fb0d8;
		box-sizing: border-box;
	}

	.kb-teapot::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: -0.34rem;
		width: 0.66rem;
		height: 0.3rem;
		border-radius: 0.3rem 0.3rem 0 0;
		background-color: #6fb0d8;
	}

	.kb-teapot b {
		position: absolute;
		right: -0.72rem;
		top: 0.25rem;
		width: 0.72rem;
		height: 0.42rem;
		border-radius: 0 0.3rem 0.3rem 0;
		background-color: #9ecfec;
		border: 2px solid #6fb0d8;
		border-left: none;
		transform: rotate(-16deg);
		box-sizing: border-box;
	}

	.kb-plant {
		position: absolute;
		left: 0.8rem;
		bottom: 0.7rem;
		width: 3.2rem;
		height: 4rem;
		z-index: 1;
		pointer-events: none;
	}

	.kb-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2rem;
		height: 1.4rem;
		border-radius: 0.25rem 0.25rem 0.7rem 0.7rem;
		background-color: #d9814f;
		border: 2px solid #b5623a;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.kb-leaf {
		position: absolute;
		bottom: 1.35rem;
		left: 50%;
		width: 1.05rem;
		height: 2.1rem;
		border-radius: 80% 0 80% 0;
		background-color: #6aa84f;
		border: 2px solid #4c8a3e;
		transform-origin: 50% 100%;
		box-sizing: border-box;
		animation: kb-leaf-sway 2.8s ease-in-out infinite alternate;
	}

	.kb-leaf.l1 {
		transform: translateX(-95%) rotate(-24deg);
	}

	.kb-leaf.l2 {
		transform: translateX(-5%) rotate(6deg);
		animation-delay: 0.4s;
		background-color: #7cbc5c;
	}

	.kb-leaf.l3 {
		transform: translateX(-50%) rotate(26deg);
		animation-delay: 0.8s;
		background-color: #5da85f;
	}

	.kb-scene {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		width: 100%;
		min-width: 0;
	}

	.kb-counter-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		max-width: 100%;
	}

	.kb-mat {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 1rem;
		border: 2px solid #e4c9a0;
		background-color: #ffffff;
		background-image:
			repeating-linear-gradient(0deg, rgba(90, 169, 230, 0.4) 0 8px, transparent 8px 18px),
			repeating-linear-gradient(90deg, rgba(90, 169, 230, 0.4) 0 8px, transparent 8px 18px),
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.26) 0 4px, transparent 4px 24px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.26) 0 4px, transparent 4px 24px);
		box-shadow: 0 0.25rem 0.6rem rgba(120, 80, 40, 0.16);
		box-sizing: border-box;
		transition: border-color 180ms ease;
	}

	.kb-mat.good {
		border-color: #6fbf73;
	}

	.kb-bowl {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		justify-content: center;
		gap: 0.28rem;
		width: 14.2rem;
		min-height: 9.2rem;
		padding: 0.95rem 1rem 0.75rem;
		border-radius: 46% 46% 42% 42% / 34% 34% 60% 60%;
		border: 3px solid #b9d2e0;
		background-color: #fffdf7;
		background-image: linear-gradient(180deg, #ffffff 0%, #f3f8fb 55%, #e3eef5 100%);
		box-shadow:
			inset 0 0.4rem 0.7rem rgba(255, 255, 255, 0.85),
			inset 0 -0.5rem 0.8rem rgba(120, 150, 170, 0.18),
			0 0.35rem 0.6rem rgba(90, 60, 30, 0.16);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background-color 180ms ease,
			box-shadow 180ms ease;
	}

	.kb-bowl.hot {
		border-color: #f5a623;
		background-color: #fff2cf;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.28),
			inset 0 -0.4rem 0.7rem rgba(200, 140, 40, 0.14);
	}

	.kb-bowl.added {
		animation: kb-bowl-wiggle 480ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.kb-bowl.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 4px rgba(111, 191, 115, 0.26),
			inset 0 -0.4rem 0.7rem rgba(90, 150, 95, 0.12);
	}

	.kb-fruit {
		display: block;
		width: 2.3rem;
		height: 2.3rem;
		flex: none;
		pointer-events: none;
	}

	.kb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.kb-fruit.added {
		animation: kb-fruit-drop 460ms cubic-bezier(0.3, 1.35, 0.5, 1);
	}

	.kb-saucer {
		position: relative;
		display: grid;
		grid-template-columns: repeat(3, auto);
		justify-items: center;
		align-items: center;
		gap: 0.12rem;
		padding: 0.55rem 0.45rem 0.45rem;
		border-radius: 46% / 42%;
		border: 2px solid #e4d6bf;
		background-color: #f8f4ec;
		background-image: radial-gradient(circle at 42% 36%, #ffffff, #f1ebdf 72%);
		box-shadow: 0 0.25rem 0.5rem rgba(90, 60, 30, 0.15);
		box-sizing: border-box;
	}

	.kb-plus {
		position: absolute;
		top: -0.72rem;
		right: -0.2rem;
		z-index: 3;
		padding: 0.08rem 0.44rem;
		border-radius: 999px;
		background-color: #f5a623;
		border: 2px solid #ffffff;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 900;
		line-height: 1.3;
		box-shadow: 0 0.15rem 0.3rem rgba(120, 70, 15, 0.28);
		pointer-events: none;
	}

	.kb-loose {
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		padding: 0.12rem;
		border-radius: 50%;
		border: 2px solid transparent;
		background-color: #fffdf7;
		box-shadow: 0 0.14rem 0.28rem rgba(110, 75, 35, 0.2);
		cursor: pointer;
		box-sizing: border-box;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.kb-loose:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.kb-loose:active:not(:disabled) {
		transform: scale(0.94);
	}

	.kb-loose:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.kb-loose.dragging {
		opacity: 0.32;
		border-color: #f5a623;
		box-shadow: none;
	}

	.kb-loose-art {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.kb-loose-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.kb-ghost {
		position: fixed;
		z-index: 96;
		width: 3.3rem;
		height: 3.3rem;
		display: grid;
		place-items: center;
		transform: translate(-50%, -50%) rotate(-8deg);
		border-radius: 50%;
		background-color: #fffdf7;
		border: 3px solid #f5a623;
		box-shadow: 0 0.4rem 0.7rem rgba(120, 70, 15, 0.32);
		pointer-events: none;
		box-sizing: border-box;
		animation: kb-ghost-tilt 640ms ease-in-out infinite alternate;
	}

	.kb-ghost-art {
		display: block;
		width: 2.4rem;
		height: 2.4rem;
		pointer-events: none;
	}

	.kb-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.kb-tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		padding: 0.35rem 0.55rem;
		border-radius: 0.9rem;
		background-color: rgba(255, 250, 240, 0.82);
		border: 1.5px dashed #e2c79b;
		box-sizing: border-box;
		max-width: 100%;
	}

	.kb-tag {
		display: grid;
		place-items: center;
		min-width: 3.5rem;
		height: 3.2rem;
		padding: 0 0.5rem;
		border-radius: 0.65rem;
		border: 3px solid #9c6a3c;
		background-color: #e0ad70;
		background-image: linear-gradient(180deg, #f0c58f 0%, #e0ad70 55%, #c99257 100%);
		color: #5a3415;
		font: inherit;
		font-size: 1.5rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.55),
			0 0.24rem 0 #8f5d31,
			0 0.4rem 0.55rem rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 140ms ease,
			box-shadow 140ms ease,
			opacity 160ms ease;
	}

	.kb-tag:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.kb-tag:active:not(:disabled) {
		transform: translateY(1px);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.55),
			0 0.1rem 0 #8f5d31;
	}

	.kb-tag:disabled {
		cursor: default;
		border-color: #cfc6b6;
		background-color: #e9e2d6;
		background-image: linear-gradient(180deg, #f2ede4 0%, #e9e2d6 55%, #d8cfc0 100%);
		color: #a79c8b;
		box-shadow: 0 0.16rem 0 #bdb3a2;
		opacity: 0.78;
	}

	.kb-tag.good {
		border-color: #6fbf73;
		background-color: #d5f0cf;
		background-image: linear-gradient(180deg, #ffffff 0%, #eef9ea 62%, #d5f0cf 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.24rem 0 #4f9a55,
			0 0.4rem 0.6rem rgba(50, 110, 60, 0.24);
	}

	.kb-tag.wrong {
		border-color: #e4574f;
		background-color: #f6c4be;
		background-image: linear-gradient(180deg, #ffffff 0%, #ffe9e7 62%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.24rem 0 #b93a34,
			0 0.4rem 0.6rem rgba(160, 60, 50, 0.24);
	}

	.kb-tag-num {
		display: block;
		pointer-events: none;
	}

	/* ── B — Bunny's toy phone ────────────────────────────────────────────── */
	.bp-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 32rem;
		padding: 7.2rem 0.8rem 1rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d2b4;
		overflow: hidden;
		overflow: clip;
		box-sizing: border-box;
		background-color: #fdeed6;
		background-image: linear-gradient(180deg, #fbe7c8 0%, #f7dfbb 100%);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.bp-stage[data-feedback='correct'] {
		border-color: #6fbf73;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.bp-stage[data-feedback='wrong'] {
		border-color: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.bp-bunting {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.15rem;
		width: 7.4rem;
		justify-content: center;
		z-index: 1;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: bp-bunting-sway 3.8s ease-in-out infinite alternate;
	}

	.bp-bunting::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.1rem;
		height: 2px;
		background: #b9824a;
		border-radius: 2px;
	}

	.bp-bunting i {
		width: 0.68rem;
		height: 0.86rem;
		margin-top: 0.08rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background-color: #9b7ed9;
	}

	.bp-bunting i:nth-child(2n) {
		background-color: #f5a623;
	}

	.bp-bunting i:nth-child(3n) {
		background-color: #5aa9e6;
	}

	.bp-window {
		position: absolute;
		left: 0.7rem;
		top: 0.65rem;
		width: 28%;
		height: 4.4rem;
		border-radius: 0.6rem;
		border: 4px solid #fffaf0;
		background-color: #bfe4ff;
		box-shadow: 0 0.22rem 0.5rem rgba(120, 80, 40, 0.18);
		overflow: hidden;
		z-index: 1;
		pointer-events: none;
		box-sizing: border-box;
	}

	.bp-sky {
		position: absolute;
		inset: 0;
		background-color: #bfe4ff;
		background-image: linear-gradient(180deg, #a9d9ff 0%, #d8efff 68%, #ffeccd 100%);
	}

	.bp-sun {
		position: absolute;
		right: 0.42rem;
		top: 0.32rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background-color: #ffd45e;
		background-image: radial-gradient(circle at 40% 40%, #fff9d2 0 36%, #ffd45e 66%);
		box-shadow:
			0 0 0 0.22rem rgba(255, 226, 130, 0.42),
			0 0 0 0.46rem rgba(255, 226, 130, 0.18);
	}

	.bp-cloud {
		position: absolute;
		width: 1.65rem;
		height: 0.6rem;
		border-radius: 999px;
		background-color: #ffffff;
		opacity: 0.94;
		animation: bp-cloud-drift 7.5s ease-in-out infinite alternate;
	}

	.bp-cloud::before,
	.bp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background-color: #ffffff;
	}

	.bp-cloud::before {
		width: 0.78rem;
		height: 0.78rem;
		left: 0.24rem;
		top: -0.33rem;
	}

	.bp-cloud::after {
		width: 0.58rem;
		height: 0.58rem;
		left: 0.82rem;
		top: -0.21rem;
	}

	.bp-cloud.c1 {
		left: 0.55rem;
		top: 1.75rem;
	}

	.bp-cloud.c2 {
		left: 52%;
		top: 2.6rem;
		animation-duration: 9.5s;
		animation-direction: alternate-reverse;
		transform: scale(0.8);
	}

	.bp-mullion {
		position: absolute;
		background-color: #fffaf0;
		z-index: 2;
	}

	.bp-mullion.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 3px;
		transform: translateX(-50%);
	}

	.bp-mullion.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		transform: translateY(-50%);
	}

	.bp-shelf {
		position: absolute;
		right: 0.75rem;
		top: 0.85rem;
		width: 34%;
		height: 4.4rem;
		z-index: 1;
		pointer-events: none;
	}

	.bp-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.42rem;
		border-radius: 0.2rem;
		background-color: #c98f5a;
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.25);
	}

	.bp-lamp {
		position: absolute;
		left: 8%;
		bottom: 0.42rem;
		width: 2.2rem;
		height: 2.9rem;
	}

	.bp-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.5rem;
		height: 0.34rem;
		border-radius: 999px;
		background-color: #7c6a9a;
		transform: translateX(-50%);
	}

	.bp-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.28rem;
		width: 0.22rem;
		height: 1.3rem;
		background-color: #7c6a9a;
		transform: translateX(-50%);
	}

	.bp-lamp b {
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.7rem;
		height: 1.25rem;
		border-radius: 50% 50% 0.3rem 0.3rem;
		background-color: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.bp-book {
		position: absolute;
		bottom: 0.42rem;
		width: 0.5rem;
		border-radius: 0.14rem 0.14rem 0 0;
		box-sizing: border-box;
	}

	.bp-book.b1 {
		left: 44%;
		height: 1.75rem;
		background-color: #e4574f;
	}

	.bp-book.b2 {
		left: 54%;
		height: 2.1rem;
		background-color: #5aa9e6;
	}

	.bp-book.b3 {
		left: 64%;
		height: 1.55rem;
		background-color: #6aa84f;
	}

	.bp-plant {
		position: absolute;
		right: 6%;
		bottom: 0.42rem;
		width: 1.7rem;
		height: 2.4rem;
	}

	.bp-plant::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.25rem;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background-color: #d9814f;
		border: 2px solid #b5623a;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.bp-plant b,
	.bp-plant em {
		position: absolute;
		bottom: 0.88rem;
		left: 50%;
		width: 0.8rem;
		height: 1.5rem;
		border-radius: 80% 0 80% 0;
		background-color: #6aa84f;
		border: 2px solid #4c8a3e;
		transform-origin: 50% 100%;
		box-sizing: border-box;
	}

	.bp-plant b {
		transform: translateX(-92%) rotate(-22deg);
	}

	.bp-plant em {
		transform: translateX(-8%) rotate(18deg);
		background-color: #7cbc5c;
	}

	.bp-desk {
		position: absolute;
		left: 0;
		right: 0;
		top: 6rem;
		bottom: 0;
		background-color: #d7a36c;
		background-image:
			repeating-linear-gradient(90deg, rgba(120, 75, 35, 0.16) 0 2px, transparent 2px 76px),
			linear-gradient(180deg, #e0ae78 0%, #d09a62 30%, #c58e57 100%);
		border-top: 4px solid #b9824a;
		z-index: 0;
		pointer-events: none;
	}

	.bp-scene {
		position: relative;
		z-index: 2;
		flex: 1;
		display: grid;
		grid-template-columns: auto auto auto;
		align-items: end;
		justify-content: center;
		justify-items: center;
		gap: 0.9rem;
		width: 100%;
		min-width: 0;
	}

	.bp-easel {
		position: relative;
		width: 8.6rem;
		padding-bottom: 1rem;
		box-sizing: border-box;
	}

	.bp-card {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		padding: 0.4rem 0.4rem 0.45rem;
		border-radius: 0.75rem;
		border: 3px solid #b9824a;
		background-color: #fffaf0;
		background-image: linear-gradient(180deg, #ffffff 0%, #fff6e4 100%);
		box-shadow: 0 0.3rem 0.5rem rgba(90, 55, 20, 0.2);
		box-sizing: border-box;
	}

	.bp-card-label {
		padding: 0.08rem 0.4rem;
		border-radius: 999px;
		background-color: #f5a623;
		color: #ffffff;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.35;
		white-space: nowrap;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		box-sizing: border-box;
	}

	.bp-pile {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		width: 100%;
		min-height: 5.6rem;
		padding: 0.3rem 0.15rem;
		border-radius: 0.5rem;
		background-color: #fdf3df;
		border: 1.5px dashed #e2c79b;
		box-sizing: border-box;
	}

	.bp-pile-fruit {
		display: block;
		width: 1.95rem;
		height: 1.95rem;
		flex: none;
		pointer-events: none;
	}

	.bp-pile-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bp-easel-leg {
		position: absolute;
		bottom: 0;
		width: 0.42rem;
		height: 1.15rem;
		border-radius: 0.16rem;
		background-color: #a8713f;
		z-index: 1;
	}

	.bp-easel-leg.l {
		left: 22%;
		transform: rotate(14deg);
		transform-origin: 50% 0;
	}

	.bp-easel-leg.r {
		right: 22%;
		transform: rotate(-14deg);
		transform-origin: 50% 0;
	}

	.bp-phone {
		position: relative;
		width: 14.6rem;
		box-sizing: border-box;
	}

	.bp-phone.good {
		animation: bp-phone-ring 440ms ease-in-out 2;
	}

	.bp-handset-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		height: 2.4rem;
		padding: 0 0.7rem;
		box-sizing: border-box;
	}

	.bp-handset {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.15rem;
		width: 6.4rem;
		height: 1.85rem;
		padding: 0 0.25rem;
		border-radius: 1rem 1rem 0.5rem 0.5rem;
		background-color: #f28a7a;
		background-image: linear-gradient(180deg, #ffb0a2 0%, #f28a7a 55%, #dd6f60 100%);
		border: 3px solid #b95345;
		box-shadow: 0 0.2rem 0.4rem rgba(110, 50, 30, 0.24);
		box-sizing: border-box;
	}

	.bp-ear {
		flex: none;
		display: block;
		width: 1.35rem;
		height: 1.75rem;
		border-radius: 0.6rem;
		background-color: #ffc3b7;
		border: 2.5px solid #b95345;
		margin-top: -0.35rem;
		box-sizing: border-box;
	}

	.bp-grip {
		flex: 1;
		display: block;
		height: 0.72rem;
		border-radius: 999px;
		background-color: #ffc3b7;
		border: 2.5px solid #b95345;
		box-sizing: border-box;
	}

	.bp-cord {
		display: block;
		width: 6.2rem;
		height: 1.7rem;
		margin-bottom: 0.05rem;
		flex: none;
	}

	.bp-body {
		position: relative;
		padding: 0.65rem;
		border-radius: 1.15rem;
		border: 3px solid #c98a2c;
		background-color: #f6c453;
		background-image: linear-gradient(180deg, #ffd978 0%, #f6c453 55%, #e6aa37 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55),
			0 0.35rem 0 #b57c2c,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.26);
		box-sizing: border-box;
	}

	.bp-screen {
		display: grid;
		place-items: center;
		width: 100%;
		height: 3.5rem;
		margin-bottom: 0.42rem;
		border-radius: 0.65rem;
		border: 3px solid #b9d3a8;
		background-color: #eef7e2;
		color: #2f4f2a;
		box-sizing: border-box;
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.bp-screen.good {
		background-color: #d5f0cf;
		border-color: #6fbf73;
		color: #23522a;
	}

	.bp-screen.wrong {
		background-color: #f6c4be;
		border-color: #e4574f;
		color: #6e1f1b;
		animation: one-more-shake 420ms ease;
	}

	.bp-screen-value {
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: 0.08em;
		font-variant-numeric: tabular-nums;
	}

	.bp-screen[data-empty='true'] .bp-screen-value {
		color: #9db08f;
		letter-spacing: 0;
	}

	.bp-keypad {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.35rem;
	}

	.bp-key {
		display: grid;
		place-items: center;
		min-width: 0;
		height: 2.85rem;
		padding: 0;
		border-radius: 0.6rem;
		border: 2px solid #d9b27c;
		background-color: #fffdf7;
		background-image: linear-gradient(180deg, #ffffff 0%, #fff6e6 100%);
		color: #5a3415;
		font: inherit;
		font-size: 1.2rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow: 0 0.18rem 0 #cfa76f;
		box-sizing: border-box;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			transform 100ms ease,
			box-shadow 100ms ease,
			opacity 140ms ease;
	}

	.bp-key:hover:not(:disabled) {
		transform: translateY(-1px);
		border-color: #f5a623;
	}

	.bp-key:active:not(:disabled) {
		transform: translateY(1px);
		box-shadow: 0 0.06rem 0 #cfa76f;
	}

	.bp-key:disabled {
		cursor: default;
		opacity: 0.62;
		box-shadow: 0 0.1rem 0 #cfa76f;
	}

	.bp-back {
		background-color: #ffe6c2;
		border-color: #e0ac3e;
		color: #8f5a1e;
		box-shadow: 0 0.18rem 0 #d09a3a;
	}

	.bp-zero {
		grid-column: span 2;
	}

	.bp-call {
		grid-column: 1 / -1;
		display: grid;
		place-items: center;
		min-height: 2.95rem;
		margin-top: 0.12rem;
		padding: 0 0.6rem;
		border-radius: 999px;
		border: 2px solid #3f8f42;
		background-color: #5da85f;
		background-image: linear-gradient(180deg, #7cc47f 0%, #5da85f 60%, #4a934d 100%);
		color: #ffffff;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		letter-spacing: 0.03em;
		line-height: 1;
		cursor: pointer;
		box-shadow: 0 0.22rem 0 #3a7d3e;
		box-sizing: border-box;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			transform 100ms ease,
			box-shadow 100ms ease,
			opacity 140ms ease;
	}

	.bp-call:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.bp-call:active:not(:disabled) {
		transform: translateY(1px);
		box-shadow: 0 0.06rem 0 #3a7d3e;
	}

	.bp-call:disabled {
		cursor: default;
		border-color: #a9b8a5;
		background-color: #c9d6c4;
		background-image: linear-gradient(180deg, #dbe5d7 0%, #c9d6c4 100%);
		color: #7d8a79;
		box-shadow: 0 0.14rem 0 #a9b8a5;
	}

	.bp-phone.good .bp-call:disabled {
		border-color: #3f8f42;
		background-color: #5da85f;
		background-image: linear-gradient(180deg, #7cc47f 0%, #5da85f 60%, #4a934d 100%);
		color: #ffffff;
		opacity: 1;
	}

	.bp-notes {
		position: absolute;
		right: -0.9rem;
		top: -0.4rem;
		display: flex;
		gap: 0.2rem;
		z-index: 10;
		pointer-events: none;
	}

	.bp-note {
		display: block;
		font-style: normal;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		color: #9b7ed9;
		text-shadow: 0 0.1rem 0 #ffffff;
		animation: bp-note-float 760ms ease-out infinite alternate;
	}

	.bp-note.n2 {
		color: #e4574f;
		animation-delay: 140ms;
		font-size: 1.55rem;
	}

	.bp-note.n3 {
		color: #f5a623;
		animation-delay: 280ms;
	}

	.bp-bunny {
		width: 8.2rem;
		height: 8.2rem;
		margin-bottom: 0.5rem;
	}

	.bp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-bunny.good {
		animation: bp-bunny-hop 560ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	/* ── C — Honey-dot counter ────────────────────────────────────────────── */
	.hd-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		min-height: 27.5rem;
		padding: 6.6rem 0.8rem 0.85rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d2b4;
		overflow: hidden;
		overflow: clip;
		box-sizing: border-box;
		background-color: #fdeed6;
		background-image: linear-gradient(180deg, #fdeed6 0%, #fbe4c4 100%);
		transition:
			border-color 200ms ease,
			box-shadow 200ms ease;
	}

	.hd-stage[data-feedback='correct'] {
		border-color: #6fbf73;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.hd-stage[data-feedback='wrong'] {
		border-color: #e4574f;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.16);
	}

	.hd-sunbeam {
		position: absolute;
		left: -12%;
		top: -18%;
		width: 58%;
		height: 90%;
		background-color: rgba(255, 236, 170, 0.5);
		background-image: linear-gradient(
			115deg,
			rgba(255, 241, 190, 0.65) 0%,
			rgba(255, 241, 190, 0.1) 70%
		);
		transform: rotate(18deg);
		pointer-events: none;
		z-index: 0;
		animation: hd-beam-glow 4.6s ease-in-out infinite alternate;
	}

	.hd-bunting {
		position: absolute;
		left: 50%;
		top: 0.15rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.15rem;
		width: 6.4rem;
		justify-content: center;
		z-index: 1;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: hd-bunting-sway 3.4s ease-in-out infinite alternate;
	}

	.hd-bunting::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.1rem;
		height: 2px;
		background: #b9824a;
		border-radius: 2px;
	}

	.hd-bunting i {
		width: 0.6rem;
		height: 0.78rem;
		margin-top: 0.08rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background-color: #f5a623;
	}

	.hd-bunting i:nth-child(2n) {
		background-color: #e4574f;
	}

	.hd-bunting i:nth-child(3n) {
		background-color: #5da85f;
	}

	.hd-window {
		position: absolute;
		left: 0.7rem;
		top: 0.65rem;
		width: 27%;
		height: 4.3rem;
		border-radius: 0.6rem;
		border: 4px solid #fffaf0;
		background-color: #bfe4ff;
		box-shadow: 0 0.22rem 0.5rem rgba(120, 80, 40, 0.18);
		overflow: hidden;
		z-index: 1;
		pointer-events: none;
		box-sizing: border-box;
	}

	.hd-sky {
		position: absolute;
		inset: 0;
		background-color: #bfe4ff;
		background-image: linear-gradient(180deg, #a9d9ff 0%, #d8efff 68%, #ffeccd 100%);
	}

	.hd-sun {
		position: absolute;
		right: 0.4rem;
		top: 0.3rem;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background-color: #ffd45e;
		background-image: radial-gradient(circle at 40% 40%, #fff9d2 0 36%, #ffd45e 66%);
		box-shadow:
			0 0 0 0.22rem rgba(255, 226, 130, 0.42),
			0 0 0 0.44rem rgba(255, 226, 130, 0.18);
	}

	.hd-cloud {
		position: absolute;
		width: 1.6rem;
		height: 0.58rem;
		border-radius: 999px;
		background-color: #ffffff;
		opacity: 0.94;
		animation: hd-cloud-drift 7.2s ease-in-out infinite alternate;
	}

	.hd-cloud::before,
	.hd-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background-color: #ffffff;
	}

	.hd-cloud::before {
		width: 0.76rem;
		height: 0.76rem;
		left: 0.22rem;
		top: -0.32rem;
	}

	.hd-cloud::after {
		width: 0.56rem;
		height: 0.56rem;
		left: 0.8rem;
		top: -0.2rem;
	}

	.hd-cloud.c1 {
		left: 0.5rem;
		top: 1.75rem;
	}

	.hd-cloud.c2 {
		left: 52%;
		top: 2.55rem;
		animation-duration: 9.2s;
		animation-direction: alternate-reverse;
		transform: scale(0.8);
	}

	.hd-mullion {
		position: absolute;
		background-color: #fffaf0;
		z-index: 2;
	}

	.hd-mullion.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 3px;
		transform: translateX(-50%);
	}

	.hd-mullion.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		transform: translateY(-50%);
	}

	.hd-stars {
		position: absolute;
		left: 38%;
		top: 1rem;
		display: flex;
		gap: 0.28rem;
		z-index: 1;
		pointer-events: none;
	}

	.hd-star {
		display: block;
		font-style: normal;
		font-size: 1.05rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.08rem 0 rgba(150, 90, 20, 0.25);
		animation: hd-star-sway 2.4s ease-in-out infinite alternate;
	}

	.hd-star.s2 {
		color: #e4574f;
		font-size: 1.25rem;
		animation-delay: 0.3s;
	}

	.hd-star.s3 {
		color: #9b7ed9;
		animation-delay: 0.6s;
	}

	.hd-shelf {
		position: absolute;
		right: 0.75rem;
		top: 0.85rem;
		width: 33%;
		height: 4.3rem;
		z-index: 1;
		pointer-events: none;
	}

	.hd-shelf-board {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.42rem;
		border-radius: 0.2rem;
		background-color: #c98f5a;
		box-shadow: 0 0.18rem 0.3rem rgba(90, 55, 20, 0.25);
	}

	.hd-jar {
		position: absolute;
		bottom: 0.42rem;
		width: 1.25rem;
		height: 1.65rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		border: 2px solid #d9b27c;
		box-sizing: border-box;
	}

	.hd-jar::before {
		content: '';
		position: absolute;
		left: 0.14rem;
		right: 0.14rem;
		top: -0.3rem;
		height: 0.3rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background-color: #9b7ed9;
	}

	.hd-jar.j1 {
		left: 6%;
		background-color: #cfe6fb;
	}

	.hd-jar.j2 {
		left: 26%;
		height: 1.4rem;
		background-color: #ffe0a0;
	}

	.hd-crayon-cup {
		position: absolute;
		left: 47%;
		bottom: 0.42rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background-color: #5aa9e6;
		border: 2px solid #3d7fb5;
		box-sizing: border-box;
	}

	.hd-crayon {
		position: absolute;
		bottom: 1rem;
		width: 0.32rem;
		height: 1.15rem;
		border-radius: 0.14rem 0.14rem 0 0;
	}

	.hd-crayon.c1 {
		left: 0.08rem;
		background-color: #e4574f;
		transform: rotate(-12deg);
	}

	.hd-crayon.c2 {
		left: 0.42rem;
		background-color: #f5a623;
		transform: rotate(4deg);
	}

	.hd-crayon.c3 {
		left: 0.76rem;
		background-color: #6aa84f;
		transform: rotate(14deg);
	}

	.hd-crayon.c4 {
		left: 1.06rem;
		background-color: #9b7ed9;
		transform: rotate(26deg);
	}

	.hd-plant {
		position: absolute;
		right: 4%;
		bottom: 0.42rem;
		width: 1.7rem;
		height: 2.5rem;
	}

	.hd-plant::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.25rem;
		height: 0.9rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background-color: #d9814f;
		border: 2px solid #b5623a;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.hd-plant b,
	.hd-plant em {
		position: absolute;
		bottom: 0.82rem;
		left: 50%;
		width: 0.78rem;
		height: 1.5rem;
		border-radius: 80% 0 80% 0;
		background-color: #6aa84f;
		border: 2px solid #4c8a3e;
		transform-origin: 50% 100%;
		box-sizing: border-box;
	}

	.hd-plant b {
		transform: translateX(-92%) rotate(-22deg);
	}

	.hd-plant em {
		transform: translateX(-8%) rotate(18deg);
		background-color: #7cbc5c;
	}

	.hd-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background-color: #fffaf4;
		background-image:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.22) 0 10px, transparent 10px 26px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.22) 0 10px, transparent 10px 26px);
		border-top: 4px solid #e9b8a6;
		pointer-events: none;
		z-index: 0;
	}

	.hd-scene {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-width: 0;
	}

	.hd-table-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.85rem;
		max-width: 100%;
	}

	.hd-plate {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		align-content: center;
		justify-content: center;
		gap: 0.25rem;
		width: 9.2rem;
		min-height: 9.2rem;
		padding: 0.6rem;
		border-radius: 50%;
		border: 3px solid #e6d6bd;
		background-color: #fffdf8;
		background-image: radial-gradient(circle at 42% 36%, #ffffff 0%, #f8f3e8 72%, #ece3d2 100%);
		box-shadow:
			inset 0 0 0 0.4rem #fbf7ee,
			0 0.3rem 0.6rem rgba(90, 60, 30, 0.16);
		box-sizing: border-box;
	}

	.hd-fruit {
		display: block;
		width: 2.05rem;
		height: 2.05rem;
		flex: none;
		pointer-events: none;
	}

	.hd-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.hd-board {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		padding: 0.7rem 0.75rem 0.7rem;
		border-radius: 1rem;
		border: 3px solid #9c6a3c;
		background-color: #cf9963;
		background-image: linear-gradient(180deg, #e2b27c 0%, #c98f5a 55%, #b57c48 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.35),
			0 0.35rem 0 #8f5d31,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			background-color 180ms ease,
			box-shadow 180ms ease;
	}

	.hd-board.good {
		border-color: #6fbf73;
		background-color: #eaf7e6;
		background-image: linear-gradient(180deg, #ffffff 0%, #e7f6e2 55%, #cdecc6 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.6),
			0 0.35rem 0 #4f9a55,
			0 0.55rem 0.8rem rgba(50, 110, 60, 0.24);
	}

	.hd-board.wrong {
		border-color: #e4574f;
		background-color: #ffe9e7;
		background-image: linear-gradient(180deg, #fff7f6 0%, #ffe9e7 55%, #f6c4be 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.6),
			0 0.35rem 0 #b93a34,
			0 0.55rem 0.8rem rgba(160, 60, 50, 0.24);
		animation: hd-wobble 420ms ease;
	}

	.hd-hinge {
		position: absolute;
		top: -0.5rem;
		width: 1.3rem;
		height: 0.7rem;
		border-radius: 0.25rem;
		background-color: #d9a93a;
		background-image: linear-gradient(180deg, #f6d477 0%, #d9a93a 60%, #b5862a 100%);
		border: 2px solid #9a6f1f;
		box-shadow: 0 0.1rem 0.2rem rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		z-index: 3;
	}

	.hd-hinge.l {
		left: 14%;
	}

	.hd-hinge.r {
		right: 14%;
	}

	.hd-board-head {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 100%;
		margin-top: 0.1rem;
	}

	.hd-window-num {
		display: inline-flex;
		align-items: baseline;
		justify-content: center;
		gap: 0.32rem;
		min-width: 4.4rem;
		padding: 0.08rem 0.6rem 0.12rem;
		border-radius: 0.55rem;
		border: 2.5px solid #d9bd8e;
		background-color: #f7efdd;
		color: #5a3415;
		box-sizing: border-box;
		box-shadow: inset 0 0.14rem 0.3rem rgba(120, 80, 40, 0.14);
		transition:
			background-color 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.hd-window-num small {
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		opacity: 0.75;
	}

	.hd-window-num strong {
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.hd-window-num.good {
		background-color: #d5f0cf;
		border-color: #6fbf73;
		color: #23522a;
	}

	.hd-window-num.wrong {
		background-color: #f6c4be;
		border-color: #e4574f;
		color: #6e1f1b;
	}

	.hd-grid {
		display: grid;
		grid-template-columns: repeat(5, auto);
		gap: 0.42rem;
		justify-content: center;
	}

	.hd-socket {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0;
		border-radius: 50%;
		border: 2.5px solid #c9a273;
		background-color: #f7ead2;
		box-shadow: inset 0 0.2rem 0.34rem rgba(120, 80, 40, 0.24);
		cursor: pointer;
		box-sizing: border-box;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			transform 120ms ease;
	}

	.hd-socket:hover:not(:disabled) {
		border-color: #f5a623;
		transform: translateY(-1px);
	}

	.hd-socket:active:not(:disabled) {
		transform: scale(0.95);
	}

	.hd-socket.filled {
		background-color: #fffaf0;
		border-color: #e0ac3e;
		box-shadow:
			inset 0 0.1rem 0.2rem rgba(120, 80, 40, 0.14),
			0 0.1rem 0 rgba(120, 70, 15, 0.16);
	}

	.hd-socket:disabled {
		cursor: default;
	}

	.hd-socket.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			inset 0 0.1rem 0.2rem rgba(120, 80, 40, 0.12);
	}

	.hd-dot {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background-color: #f5b326;
		background-image: radial-gradient(circle at 36% 32%, #ffe9a8 0 26%, #f5b326 62%, #dd9418 100%);
		box-shadow:
			inset 0 -0.14rem 0.22rem rgba(150, 90, 15, 0.3),
			0 0.12rem 0.22rem rgba(120, 70, 15, 0.26);
		pointer-events: none;
		animation: hd-dot-pop 240ms cubic-bezier(0.25, 1.5, 0.4, 1);
	}

	.hd-dot.good {
		box-shadow:
			0 0 0 2.5px rgba(111, 191, 115, 0.55),
			inset 0 -0.14rem 0.22rem rgba(150, 90, 15, 0.3);
	}

	.hd-done-btn {
		display: grid;
		place-items: center;
		min-width: 8.6rem;
		min-height: 2.95rem;
		padding: 0.2rem 1.3rem 0.26rem;
		border-radius: 0.75rem;
		border: 3px solid #9a6f1f;
		background-color: #e0b043;
		background-image: linear-gradient(180deg, #ffe08a 0%, #edc257 52%, #cf9c30 100%);
		color: #5a3415;
		font: inherit;
		font-size: 1.25rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6),
			0 0.26rem 0 #8f641c,
			0 0.42rem 0.6rem rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			transform 100ms ease,
			box-shadow 100ms ease,
			opacity 140ms ease;
	}

	.hd-done-btn:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.hd-done-btn:active:not(:disabled) {
		transform: translateY(1px);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6),
			0 0.1rem 0 #8f641c;
	}

	.hd-done-btn:disabled {
		cursor: default;
		opacity: 0.72;
	}

	.hd-done-btn.good {
		border-color: #6fbf73;
		background-color: #d5f0cf;
		background-image: linear-gradient(180deg, #ffffff 0%, #eef9ea 62%, #d5f0cf 100%);
		color: #23522a;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.26rem 0 #4f9a55;
		opacity: 1;
	}

	.hd-done-btn.wrong {
		border-color: #e4574f;
		background-color: #f6c4be;
		background-image: linear-gradient(180deg, #ffffff 0%, #ffe9e7 62%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.26rem 0 #b93a34;
	}

	/* ── Tray ─────────────────────────────────────────────────────────────── */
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
		background-color: #fff7e8;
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
		background-color: #e8f3fd;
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
		background-color: rgba(255, 251, 242, 0.96);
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
		background-color: #fff3d6;
		color: #7a4a12;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		transition:
			background-color 140ms ease,
			transform 140ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-switcher-arrow:hover {
		background-color: #ffe6b0;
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
		background-color: #f5a623;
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

	@keyframes kb-cloud-drift {
		from {
			margin-left: -0.35rem;
		}
		to {
			margin-left: 0.45rem;
		}
	}

	@keyframes bp-cloud-drift {
		from {
			margin-left: -0.35rem;
		}
		to {
			margin-left: 0.45rem;
		}
	}

	@keyframes hd-cloud-drift {
		from {
			margin-left: -0.35rem;
		}
		to {
			margin-left: 0.45rem;
		}
	}

	@keyframes kb-bunting-sway {
		from {
			transform: translateX(-50%) rotate(-1.8deg);
		}
		to {
			transform: translateX(-50%) rotate(1.8deg);
		}
	}

	@keyframes bp-bunting-sway {
		from {
			transform: translateX(-50%) rotate(-1.8deg);
		}
		to {
			transform: translateX(-50%) rotate(1.8deg);
		}
	}

	@keyframes hd-bunting-sway {
		from {
			transform: translateX(-50%) rotate(-1.8deg);
		}
		to {
			transform: translateX(-50%) rotate(1.8deg);
		}
	}

	@keyframes kb-leaf-sway {
		from {
			margin-left: -0.08rem;
		}
		to {
			margin-left: 0.08rem;
		}
	}

	@keyframes kb-bowl-wiggle {
		0% {
			transform: translateY(0) scale(1, 1);
		}
		35% {
			transform: translateY(-0.34rem) scale(1.03, 0.97);
		}
		70% {
			transform: translateY(0.1rem) scale(0.99, 1.01);
		}
		100% {
			transform: translateY(0) scale(1, 1);
		}
	}

	@keyframes kb-fruit-drop {
		0% {
			opacity: 0;
			transform: translate(3.4rem, -2.6rem) rotate(38deg) scale(0.55);
		}
		62% {
			opacity: 1;
			transform: translate(-0.12rem, 0.12rem) rotate(-6deg) scale(1.06);
		}
		100% {
			opacity: 1;
			transform: translate(0, 0) rotate(0deg) scale(1);
		}
	}

	@keyframes kb-ghost-tilt {
		from {
			transform: translate(-50%, -50%) rotate(-10deg);
		}
		to {
			transform: translate(-50%, -50%) rotate(-2deg);
		}
	}

	@keyframes bp-phone-ring {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		20% {
			transform: rotate(-3.4deg) translateY(-0.14rem);
		}
		40% {
			transform: rotate(3.2deg) translateY(0);
		}
		60% {
			transform: rotate(-2.4deg) translateY(-0.1rem);
		}
		80% {
			transform: rotate(2deg) translateY(0);
		}
	}

	@keyframes bp-note-float {
		from {
			opacity: 0.55;
			margin-top: 0.35rem;
		}
		to {
			opacity: 1;
			margin-top: -0.2rem;
		}
	}

	@keyframes bp-bunny-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		28% {
			transform: translateY(-0.95rem) scale(1.05, 0.97) rotate(-4deg);
		}
		52% {
			transform: translateY(0) scale(0.97, 1.04) rotate(2deg);
		}
		74% {
			transform: translateY(-0.38rem) scale(1.02, 0.99) rotate(-1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes hd-beam-glow {
		from {
			opacity: 0.72;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes hd-star-sway {
		from {
			margin-top: -0.06rem;
		}
		to {
			margin-top: 0.1rem;
		}
	}

	@keyframes hd-dot-pop {
		0% {
			opacity: 0;
			transform: scale(0.3);
		}
		68% {
			opacity: 1;
			transform: scale(1.16);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes hd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-1.6deg);
		}
		40% {
			transform: translateX(0.34rem) rotate(1.6deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-1deg);
		}
		80% {
			transform: translateX(0.22rem) rotate(1deg);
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

	@keyframes one-more-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, -1.5rem)) scale(1.2) rotate(var(--rot, 0deg));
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
			gap: 0.3rem 0.8rem;
		}

		.proto-banner {
			padding: 0.9rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.35rem;
		}

		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.45rem;
		}

		.proto-tab {
			padding: 0.5rem 0.6rem;
		}

		.proto-play-card {
			padding: 0.9rem 0.7rem 0.8rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.84rem;
		}

		.kb-helper,
		.bp-helper,
		.hd-helper {
			font-size: 0.78rem;
		}

		/* Mobile 390 layout */
		.kb-stage {
			min-height: 0;
			padding: 5.15rem 0.5rem 0.6rem;
		}

		.kb-wall {
			height: 4.6rem;
		}

		.kb-counter {
			top: 4.6rem;
		}

		.kb-window {
			left: 0.45rem;
			top: 0.45rem;
			height: 3.7rem;
			border-width: 3px;
		}

		.kb-sun {
			width: 1.1rem;
			height: 1.1rem;
			top: 0.3rem;
			right: 0.3rem;
		}

		.kb-cloud {
			transform: scale(0.78);
			transform-origin: 0 50%;
		}

		.kb-shelf {
			right: 0.4rem;
			top: 0.55rem;
			height: 3.8rem;
		}

		.kb-bunting {
			width: 4.7rem;
			gap: 0.08rem;
			top: 0.1rem;
		}

		.kb-bunting i {
			width: 0.5rem;
			height: 0.68rem;
		}

		.kb-jar {
			width: 1.15rem;
			height: 1.55rem;
		}

		.kb-jar.j2 {
			height: 1.35rem;
		}

		.kb-cup {
			width: 1.15rem;
			height: 1.2rem;
		}

		.kb-teapot {
			width: 1.55rem;
			height: 1.25rem;
		}

		.kb-plant {
			left: 0.35rem;
			bottom: 0.45rem;
			width: 2.5rem;
			height: 3.1rem;
			transform: scale(0.82);
			transform-origin: 0 100%;
		}

		.kb-counter-row {
			gap: 0.4rem;
		}

		.kb-mat {
			padding: 0.32rem;
		}

		.kb-bowl {
			width: 10.6rem;
			min-height: 6.6rem;
			padding: 0.7rem 0.55rem 0.5rem;
			gap: 0.16rem;
		}

		.kb-fruit {
			width: 1.8rem;
			height: 1.8rem;
		}

		.kb-saucer {
			grid-template-columns: repeat(2, auto);
			gap: 0.08rem;
			padding: 0.45rem 0.25rem 0.35rem;
		}

		.kb-loose {
			width: 2.85rem;
			height: 2.85rem;
			padding: 0.1rem;
		}

		.kb-plus {
			top: -0.66rem;
			right: -0.15rem;
			font-size: 0.72rem;
		}

		.kb-tags {
			gap: 0.4rem;
			padding: 0.3rem 0.4rem;
		}

		.kb-tag {
			min-width: 3.1rem;
			height: 3rem;
			font-size: 1.35rem;
		}

		.bp-stage {
			min-height: 0;
			padding: 5.75rem 0.5rem 0.8rem;
		}

		.bp-desk {
			top: 4.9rem;
		}

		.bp-window {
			left: 0.45rem;
			top: 0.45rem;
			width: 29%;
			height: 3.7rem;
			border-width: 3px;
		}

		.bp-sun {
			width: 1.1rem;
			height: 1.1rem;
			top: 0.3rem;
			right: 0.3rem;
		}

		.bp-cloud {
			transform: scale(0.78);
			transform-origin: 0 50%;
		}

		.bp-bunting {
			width: 4.4rem;
			gap: 0.08rem;
			top: 0.1rem;
		}

		.bp-bunting i {
			width: 0.46rem;
			height: 0.62rem;
		}

		.bp-shelf {
			right: 0.35rem;
			top: 0.55rem;
			height: 3.8rem;
		}

		.bp-book.b1 {
			height: 1.4rem;
		}

		.bp-book.b2 {
			height: 1.7rem;
		}

		.bp-book.b3 {
			height: 1.25rem;
		}

		.bp-lamp {
			transform: scale(0.86);
			transform-origin: 50% 100%;
		}

		.bp-plant {
			transform: scale(0.86);
			transform-origin: 50% 100%;
		}

		.bp-scene {
			grid-template-columns: auto auto;
			grid-template-areas:
				'easel bunny'
				'easel phone';
			align-items: end;
			justify-items: center;
			column-gap: 0.45rem;
			row-gap: 0.1rem;
		}

		.bp-easel {
			grid-area: easel;
			width: 5.7rem;
			align-self: center;
		}

		.bp-card {
			padding: 0.3rem 0.25rem 0.32rem;
		}

		.bp-card-label {
			font-size: 0.44rem;
			padding: 0.06rem 0.28rem;
		}

		.bp-pile {
			min-height: 4.4rem;
			padding: 0.2rem 0.1rem;
			gap: 0.06rem;
		}

		.bp-pile-fruit {
			width: 1.38rem;
			height: 1.38rem;
		}

		.bp-phone {
			grid-area: phone;
			width: 12.3rem;
		}

		.bp-bunny {
			grid-area: bunny;
			justify-self: end;
			width: 4.4rem;
			height: 4.4rem;
			margin-bottom: -0.15rem;
		}

		.bp-handset-row {
			height: 1.9rem;
			padding: 0 0.5rem;
		}

		.bp-handset {
			width: 5.3rem;
			height: 1.5rem;
		}

		.bp-ear {
			width: 1.1rem;
			height: 1.45rem;
		}

		.bp-cord {
			width: 5rem;
			height: 1.4rem;
		}

		.bp-body {
			padding: 0.5rem;
			border-radius: 1rem;
		}

		.bp-screen {
			height: 2.8rem;
			margin-bottom: 0.32rem;
		}

		.bp-screen-value {
			font-size: 1.6rem;
		}

		.bp-keypad {
			gap: 0.28rem;
		}

		.bp-key {
			height: 2.8rem;
		}

		.bp-call {
			min-height: 2.8rem;
		}

		.bp-notes {
			right: -0.5rem;
			top: -0.3rem;
		}

		.hd-stage {
			min-height: 0;
			padding: 5.15rem 0.4rem 0.65rem;
		}

		.hd-cloth {
			top: 4.6rem;
		}

		.hd-window {
			left: 0.45rem;
			top: 0.45rem;
			width: 28%;
			height: 3.7rem;
			border-width: 3px;
		}

		.hd-sun {
			width: 1.1rem;
			height: 1.1rem;
			top: 0.3rem;
			right: 0.3rem;
		}

		.hd-cloud {
			transform: scale(0.78);
			transform-origin: 0 50%;
		}

		.hd-stars {
			left: 37%;
			top: 0.7rem;
			gap: 0.18rem;
		}

		.hd-star {
			font-size: 0.85rem;
		}

		.hd-star.s2 {
			font-size: 1rem;
		}

		.hd-bunting {
			width: 3.6rem;
			gap: 0.06rem;
			display: none;
		}

		.hd-shelf {
			right: 0.35rem;
			top: 0.55rem;
			height: 3.8rem;
		}

		.hd-jar {
			width: 1rem;
			height: 1.4rem;
		}

		.hd-jar.j2 {
			height: 1.2rem;
		}

		.hd-crayon-cup {
			transform: scale(0.85);
			transform-origin: 50% 100%;
		}

		.hd-plant {
			transform: scale(0.86);
			transform-origin: 50% 100%;
		}

		.hd-table-row {
			flex-direction: column;
			gap: 0.35rem;
			width: 100%;
		}

		.hd-plate {
			flex-wrap: nowrap;
			width: auto;
			max-width: 100%;
			min-height: 0;
			padding: 0.3rem 0.55rem;
			border-radius: 999px;
			gap: 0.1rem;
		}

		.hd-fruit {
			width: 1.55rem;
			height: 1.55rem;
		}

		.hd-board {
			padding: 0.45rem 0.45rem 0.5rem;
			gap: 0.32rem;
		}

		.hd-grid {
			gap: 0.25rem;
		}

		.hd-socket {
			width: 2.85rem;
			height: 2.85rem;
		}

		.hd-dot {
			width: 1.55rem;
			height: 1.55rem;
		}

		.hd-done-btn {
			min-width: 7.6rem;
			min-height: 2.85rem;
			font-size: 1.15rem;
		}

		.hd-hinge {
			width: 1.1rem;
			height: 0.6rem;
			top: -0.42rem;
		}

		.hd-window-num {
			min-width: 3.9rem;
			padding: 0.04rem 0.5rem 0.08rem;
		}

		.hd-window-num strong {
			font-size: 1.2rem;
		}

		.proto-tray {
			padding: 0.85rem 0.7rem 0.9rem;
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
		.kb-helper,
		.bp-helper,
		.hd-helper {
			font-size: 0.74rem;
		}

		.proto-switcher-label {
			max-width: 11.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*),
		.proto-switcher :where(*)::before,
		.proto-switcher :where(*)::after,
		.kb-ghost,
		.kb-ghost :where(*) {
			animation: none !important;
			transition: none !important;
		}

		.kb-burst,
		.bp-burst,
		.hd-burst,
		.kb-spark,
		.bp-spark,
		.hd-spark {
			display: none !important;
		}

		.kb-ghost {
			transform: translate(-50%, -50%) !important;
		}

		.proto-tab:hover,
		.kb-tag:hover:not(:disabled),
		.kb-loose:hover:not(:disabled),
		.bp-key:hover:not(:disabled),
		.bp-call:hover:not(:disabled),
		.hd-socket:hover:not(:disabled),
		.hd-done-btn:hover:not(:disabled),
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
