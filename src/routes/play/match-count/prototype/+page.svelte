<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Match the number redesign, round 1 (3 mechanics).
	 * Three genuinely different mechanics teaching "See a number. Tap the pile with that many fruit."
	 * over the same four demo boards (levels 1, 4, 7 and 10), using the 10 approved shared realistic
	 * fruit.* stickers (FruitArt):
	 *   A Market stall baskets      — read the hanging sign, tap the wicker basket holding that many fruit.
	 *   B Ten-frame garden plots    — drag the honey numeral onto the 5 × 2 ten-frame bed with that many fruit (or tap it).
	 *   C Picnic count-along plates — tap a plate; its fruit pop and count 1, 2, 3… one by one before matching.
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
	} from '#lib/match-count-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const COUNT_FIRST_MS = 170;
	const COUNT_STEP_MS = 210;
	const COUNT_SETTLE_MS = 300;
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
	const backHref = $derived(localizeHref('/play/match-count', { locale }));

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
	const mkTimers = makeTimers();
	const gpTimers = makeTimers();
	const pcTimers = makeTimers();

	// ── A — Market stall baskets ──────────────────────────────────────────────
	let mkBoard = $state(0);
	let mkPips = $state<boolean[]>([false, false, false]);
	let mkDone = $state(false);
	let mkFeedback = $state<'correct' | 'wrong' | null>(null);
	let mkWrong = $state<number | null>(null);
	let mkRight = $state<number | null>(null);
	let mkChoice = $state<number | null>(null);
	let mkMisses = $state(0);

	const mkCurrent = $derived(DEMO_BOARDS[mkBoard] ?? DEMO_BOARDS[0]);
	const mkPipsFull = $derived(mkPips.filter(Boolean).length);
	const mkTargetDots = $derived(Array.from({ length: mkCurrent.target }, (_, i) => i));
	const mkHelper = $derived(
		mkFeedback === 'correct'
			? `That's ${mkCurrent.target} fruit — it matches the stall sign!`
			: `Sign says ${mkCurrent.target}. Tap the basket with ${mkCurrent.target} fruit.`
	);

	function mkStart(): void {
		mkTimers.clear();
		mkBoard = 0;
		mkPips = [false, false, false];
		mkDone = false;
		mkFeedback = null;
		mkWrong = null;
		mkRight = null;
		mkChoice = null;
		mkMisses = 0;
	}
	function mkAnswer(index: number): void {
		if (mkDone || mkFeedback !== null) return;
		const count = mkCurrent.piles[index];
		if (count === undefined) return;
		mkChoice = count;
		if (count === mkCurrent.target) {
			mkWrong = null;
			mkRight = index;
			mkFeedback = 'correct';
			mkTimers.later(ADVANCE_MS, () => {
				mkPips = mkPips.map((done, i) => (i === mkBoard ? true : done));
				mkFeedback = null;
				mkRight = null;
				if (mkBoard + 1 >= DEMO_BOARDS.length) {
					mkDone = true;
					mkChoice = null;
				} else {
					mkBoard += 1;
					mkChoice = null;
				}
			});
		} else {
			mkRight = null;
			mkWrong = index;
			mkFeedback = 'wrong';
			mkMisses += 1;
			mkTimers.later(WRONG_MS, () => {
				mkFeedback = null;
				mkWrong = null;
				mkChoice = null;
			});
		}
	}

	// ── B — Ten-frame garden plots ────────────────────────────────────────────
	let gpBoard = $state(0);
	let gpPips = $state<boolean[]>([false, false, false]);
	let gpDone = $state(false);
	let gpFeedback = $state<'correct' | 'wrong' | null>(null);
	let gpWrong = $state<number | null>(null);
	let gpRight = $state<number | null>(null);
	let gpChoice = $state<number | null>(null);
	let gpMisses = $state(0);
	let gpDragActive = $state(false);
	let gpHover = $state<number | null>(null);
	let gpGhost = $state<{ x: number; y: number } | null>(null);
	let gpPointerId = -1;
	let gpStartX = 0;
	let gpStartY = 0;
	let gpMoved = false;
	let gpSuppressClick = false;

	const gpCurrent = $derived(DEMO_BOARDS[gpBoard] ?? DEMO_BOARDS[0]);
	const gpPipsFull = $derived(gpPips.filter(Boolean).length);
	const gpBusy = $derived(gpFeedback !== null);
	const gpTargetDots = $derived(Array.from({ length: gpCurrent.target }, (_, i) => i));
	const gpHelper = $derived(
		gpFeedback === 'correct'
			? `That's ${gpCurrent.target} fruit — it matches the signpost!`
			: `Signpost says ${gpCurrent.target}. Drag the honey ${gpCurrent.target} to the bed with ${gpCurrent.target} fruit — or tap it.`
	);
	const gpCells = $derived(
		gpCurrent.piles.map((count) =>
			Array.from({ length: 10 }, (_, cell) => ({ cell, filled: cell < count }))
		)
	);

	function resetGpDrag(): void {
		gpPointerId = -1;
		gpMoved = false;
		gpDragActive = false;
		gpHover = null;
		gpGhost = null;
	}
	function gpStart(): void {
		gpTimers.clear();
		gpBoard = 0;
		gpPips = [false, false, false];
		gpDone = false;
		gpFeedback = null;
		gpWrong = null;
		gpRight = null;
		gpChoice = null;
		gpMisses = 0;
		gpSuppressClick = false;
		resetGpDrag();
	}
	function gpAnswer(index: number): void {
		if (gpDone || gpFeedback !== null) return;
		const count = gpCurrent.piles[index];
		if (count === undefined) return;
		gpChoice = count;
		if (count === gpCurrent.target) {
			gpWrong = null;
			gpRight = index;
			gpFeedback = 'correct';
			gpTimers.later(ADVANCE_MS, () => {
				gpPips = gpPips.map((done, i) => (i === gpBoard ? true : done));
				gpFeedback = null;
				gpRight = null;
				if (gpBoard + 1 >= DEMO_BOARDS.length) {
					gpDone = true;
					gpChoice = null;
				} else {
					gpBoard += 1;
					gpChoice = null;
				}
			});
		} else {
			gpRight = null;
			gpWrong = index;
			gpFeedback = 'wrong';
			gpMisses += 1;
			gpTimers.later(WRONG_MS, () => {
				gpFeedback = null;
				gpWrong = null;
				gpChoice = null;
			});
		}
	}
	function gpDown(event: PointerEvent): void {
		if (gpDone || gpFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		gpPointerId = event.pointerId;
		gpStartX = event.clientX;
		gpStartY = event.clientY;
		gpMoved = false;
		gpDragActive = false;
		gpHover = null;
		gpGhost = null;
	}
	function gpMove(event: PointerEvent): void {
		if (gpPointerId === -1 || event.pointerId !== gpPointerId) return;
		if (gpDone || gpFeedback !== null) return;
		if (!gpMoved) {
			if (Math.hypot(event.clientX - gpStartX, event.clientY - gpStartY) < 8) return;
			gpMoved = true;
			gpDragActive = true;
		}
		gpGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const bed = under?.closest?.('.gp-bed') as HTMLElement | null;
		const raw = bed?.getAttribute('data-pile') ?? null;
		gpHover = raw !== null ? Number(raw) : null;
	}
	function gpUp(event: PointerEvent): void {
		if (gpPointerId === -1 || event.pointerId !== gpPointerId) return;
		const wasMoved = gpMoved;
		const over = gpHover;
		resetGpDrag();
		if (wasMoved) {
			gpSuppressClick = true;
			setTimeout(() => {
				gpSuppressClick = false;
			}, 0);
			if (over !== null && !gpDone && gpFeedback === null) gpAnswer(over);
		}
	}
	function gpCancel(event: PointerEvent): void {
		if (gpPointerId === -1 || event.pointerId !== gpPointerId) return;
		resetGpDrag();
	}
	function gpBedClick(index: number): void {
		if (gpSuppressClick) return;
		gpAnswer(index);
	}

	// ── C — Picnic count-along plates ─────────────────────────────────────────
	let pcBoard = $state(0);
	let pcPips = $state<boolean[]>([false, false, false]);
	let pcDone = $state(false);
	let pcFeedback = $state<'correct' | 'wrong' | null>(null);
	let pcWrong = $state<number | null>(null);
	let pcRight = $state<number | null>(null);
	let pcChoice = $state<number | null>(null);
	let pcMisses = $state(0);
	let pcActive = $state<number | null>(null);
	let pcCounted = $state(0);

	const pcCurrent = $derived(DEMO_BOARDS[pcBoard] ?? DEMO_BOARDS[0]);
	const pcPipsFull = $derived(pcPips.filter(Boolean).length);
	const pcBusy = $derived(pcFeedback !== null || pcActive !== null);
	const pcStageFeedback = $derived(pcFeedback ?? (pcActive !== null ? 'counting' : ''));
	const pcTargetDots = $derived(Array.from({ length: pcCurrent.target }, (_, i) => i));
	const pcLitDots = $derived(pcActive !== null ? Math.min(pcCounted, pcCurrent.target) : 0);
	const pcHelper = $derived.by(() => {
		if (pcFeedback === 'correct')
			return `Counting ${pcCurrent.target} — it matches the picnic card!`;
		if (pcFeedback === 'wrong') {
			return `That counted ${pcCounted} — the card says ${pcCurrent.target}. Try another plate.`;
		}
		if (pcActive !== null) {
			return pcCounted > 0
				? `Counting ${pcCounted}…`
				: `Counting… the card says ${pcCurrent.target}.`;
		}
		return `Card says ${pcCurrent.target}. Tap a plate to count its fruit.`;
	});

	function pcStart(): void {
		pcTimers.clear();
		pcBoard = 0;
		pcPips = [false, false, false];
		pcDone = false;
		pcFeedback = null;
		pcWrong = null;
		pcRight = null;
		pcChoice = null;
		pcMisses = 0;
		pcActive = null;
		pcCounted = 0;
	}
	function pcCountStep(index: number, count: number, next: number): void {
		pcCounted = next;
		if (next >= count) {
			pcTimers.later(COUNT_SETTLE_MS, () => pcResolve(index, count));
		} else {
			pcTimers.later(COUNT_STEP_MS, () => pcCountStep(index, count, next + 1));
		}
	}
	function pcResolve(index: number, count: number): void {
		if (pcDone) return;
		if (count === pcCurrent.target) {
			pcWrong = null;
			pcRight = index;
			pcFeedback = 'correct';
			pcTimers.later(ADVANCE_MS, () => {
				pcPips = pcPips.map((done, i) => (i === pcBoard ? true : done));
				pcFeedback = null;
				pcRight = null;
				pcActive = null;
				pcCounted = 0;
				if (pcBoard + 1 >= DEMO_BOARDS.length) {
					pcDone = true;
					pcChoice = null;
				} else {
					pcBoard += 1;
					pcChoice = null;
				}
			});
		} else {
			pcRight = null;
			pcWrong = index;
			pcFeedback = 'wrong';
			pcMisses += 1;
			pcTimers.later(WRONG_MS, () => {
				pcFeedback = null;
				pcWrong = null;
				pcActive = null;
				pcCounted = 0;
				pcChoice = null;
			});
		}
	}
	function pcAnswer(index: number): void {
		if (pcDone || pcFeedback !== null || pcActive !== null) return;
		const count = pcCurrent.piles[index];
		if (count === undefined) return;
		pcTimers.clear();
		pcChoice = count;
		pcActive = index;
		pcCounted = 0;
		pcWrong = null;
		pcRight = null;
		pcFeedback = null;
		pcTimers.later(COUNT_FIRST_MS, () => pcCountStep(index, count, 1));
	}

	// ── Switcher ──────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function startVariant(key: PrototypeMechanicKey): void {
		if (key === 'A') mkStart();
		else if (key === 'B') gpStart();
		else pcStart();
	}
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			mkTimers.clear();
			gpTimers.clear();
			pcTimers.clear();
			resetGpDrag();
			iteration = key;
			startVariant(key);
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
		if (event.altKey || event.ctrlKey || event.metaKey) return;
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
		mkTimers.clear();
		gpTimers.clear();
		pcTimers.clear();
		resetGpDrag();
		startVariant(iteration);
	}
	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration === 'B') gpMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		if (iteration === 'B') gpUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		if (iteration === 'B') gpCancel(event);
	}
	onDestroy(() => {
		mkTimers.clear();
		gpTimers.clear();
		pcTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: mkDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${mkBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: mkDone
					? '—'
					: mkFeedback === 'correct' && mkChoice !== null
						? `${mkCurrent.target} = ${mkChoice}`
						: mkFeedback === 'wrong' && mkChoice !== null
							? `${mkCurrent.target} ≠ ${mkChoice}`
							: `${mkCurrent.target} = ?`,
				progress: mkDone ? '—' : `${mkPipsFull} / 3`,
				choice: mkChoice !== null ? String(mkChoice) : '—',
				result: mkDone ? 'done' : (mkFeedback ?? 'idle'),
				misses: mkMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: gpDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${gpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: gpDone
					? '—'
					: gpFeedback === 'correct' && gpChoice !== null
						? `${gpCurrent.target} = ${gpChoice}`
						: gpFeedback === 'wrong' && gpChoice !== null
							? `${gpCurrent.target} ≠ ${gpChoice}`
							: `${gpCurrent.target} = ?`,
				progress: gpDone ? '—' : `${gpPipsFull} / 3`,
				choice: gpChoice !== null ? String(gpChoice) : '—',
				result: gpDone ? 'done' : (gpFeedback ?? 'idle'),
				misses: gpMisses
			};
		}
		return {
			board: pcDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${pcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: pcDone
				? '—'
				: pcFeedback === 'correct' && pcChoice !== null
					? `${pcCurrent.target} = ${pcChoice}`
					: pcFeedback === 'wrong' && pcChoice !== null
						? `${pcCurrent.target} ≠ ${pcChoice}`
						: `${pcCurrent.target} = ?`,
			progress: pcDone ? '—' : `${pcPipsFull} / 3`,
			choice: pcChoice !== null ? String(pcChoice) : '—',
			result: pcDone ? 'done' : pcActive !== null ? (pcFeedback ?? 'counting') : 'idle',
			misses: pcMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Match the number redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Match the number — redesign round 1 (3 mechanics)</h1>
		<p>
			Learning goal: <strong>{m.match_desc()}</strong> The existing game shows a number and the
			child taps the pile with that many fruit. Existing game: kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>&lt;number&gt; — match_tap</code>
			({m.match_tap()}) and hint <code>match_hint</code> ({m.match_hint()}). Same four demo boards
			mirror the level ladder — Board 1 Level 1 / apple / target 2 (piles 2, 1), Board 2 Level 4 /
			banana / target 4 (piles 2, 4, 1), Board 3 Level 7 / lemon / target 5 (piles 4, 5, 6), Board 4
			Level 10 / watermelon / target 6 (piles 5, 6, 4) — using the 10 approved shared realistic
			<code>fruit.*</code>
			stickers (no new stickers or art keys in this mechanics round; all 10 shared fruits sit in the tray
			below).
			<strong>A Market stall baskets</strong>
			— a sunny morning farmers' market (coral-and-cream scalloped awning, glowing sun, two drifting clouds,
			swinging paper lanterns, bunting flags, plank counter, coral gingham runner, corner flowers) with
			a twine-hung chalk sign showing the number and its honey dots; realistic fruit sit in 2–3 wicker
			baskets on the runner and the child taps the basket holding that many fruit.
			<strong>B Ten-frame garden plots</strong>
			— a fresh midday community garden (sky, glowing sun, two drifting clouds, layered hills, picket
			fence, grass, fluttering butterflies, flowers, wooden signpost) where each pile is a 5 × 2 ten-frame
			garden bed (fruit in cream cells, dashed empty cells) and the number is a draggable honey tile on
			the signpost; the child drags the honey number onto the bed holding that many fruit — or simply
			taps the bed.
			<strong>C Picnic count-along plates</strong>
			— a golden afternoon lakeside picnic (soft sky, warm sun, two drifting clouds, hills, sparkling
			lake with a bobbing sailboat, cattails, a garland of glowing paper lanterns, blue gingham blanket,
			folded picnic number card, wicker hamper and blanket flowers) where each pile is a round plate of
			realistic fruit; tapping a plate makes its fruit pop and count one by one with a honey count chip
			and lit target dots before it cheers or gently resets. Wrong choices always show coral +
			<code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state, misses counted); right
			choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip after the short hold;
			done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Match the number redesign mechanics">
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
				{#if mkDone}
					<div class="proto-done">
						<Confetti />
						<div class="mk-win-art" aria-hidden="true">
							<span class="mk-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mk-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="mk-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={mkStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {mkBoard + 1} of {TOTAL_DEMO_BOARDS} · {mkCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="mk-helper" class:good={mkFeedback === 'correct'}>{mkHelper}</p>
					<div class="mk-pips" aria-hidden="true">
						{#each mkPips as done, index (index)}
							<span class="mk-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="mk-stage" data-feedback={mkFeedback ?? ''} data-board={mkBoard + 1}>
						<span class="mk-sky" aria-hidden="true"></span>
						<span class="mk-sun" aria-hidden="true"></span>
						<span class="mk-cloud c1" aria-hidden="true"></span>
						<span class="mk-cloud c2" aria-hidden="true"></span>
						<span class="mk-awning" aria-hidden="true">
							{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
								<i class="mk-stripe"></i>
							{/each}
						</span>
						<span class="mk-bunting" aria-hidden="true">
							{#each Array.from({ length: 7 }, (_, i) => i) as i (i)}
								<i class="mk-flag"></i>
							{/each}
						</span>
						<span class="mk-lantern l1" aria-hidden="true"></span>
						<span class="mk-lantern l2" aria-hidden="true"></span>
						<div class="mk-sign">
							<span class="mk-sign-rope r1" aria-hidden="true"></span>
							<span class="mk-sign-rope r2" aria-hidden="true"></span>
							<span class="mk-sign-board">
								<strong class="mk-sign-num">{mkCurrent.target}</strong>
								<span class="mk-sign-dots" aria-hidden="true">
									{#each mkTargetDots as dot (dot)}
										<i class="mk-dot"></i>
									{/each}
								</span>
							</span>
						</div>
						<span class="mk-bunting low" aria-hidden="true">
							{#each Array.from({ length: 9 }, (_, i) => i) as i (i)}
								<i class="mk-flag"></i>
							{/each}
						</span>
						<span class="mk-counter" aria-hidden="true"></span>
						<span class="mk-cloth" aria-hidden="true"></span>
						<div class="mk-baskets" role="group" aria-label="Baskets of fruit">
							{#each mkCurrent.piles as count, index (index)}
								<button
									class="mk-basket"
									class:good={mkFeedback === 'correct' && mkRight === index}
									class:wrong={mkFeedback === 'wrong' && mkWrong === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={mkFeedback !== null}
									aria-label={`Basket with ${count} fruit`}
									onclick={() => mkAnswer(index)}
								>
									<span class="mk-basket-handle" aria-hidden="true"></span>
									<span class="mk-fruit-grid">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<span class="mk-fruit"><FruitArt fruit={mkCurrent.fruit} {i} /></span>
										{/each}
									</span>
									<span class="mk-basket-body" aria-hidden="true"></span>
									{#if mkFeedback === 'correct' && mkRight === index}
										<span class="mk-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="mk-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
						<i class="mk-flower f1" aria-hidden="true"></i>
						<i class="mk-flower f2" aria-hidden="true"></i>
						<i class="mk-flower f3" aria-hidden="true"></i>
						<i class="mk-flower f4" aria-hidden="true"></i>
					</div>
					<p
						class="feedback"
						class:good={mkFeedback === 'correct'}
						class:retry={mkFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if mkFeedback === 'correct'}{m.correctTap()}{:else if mkFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if gpDone}
					<div class="proto-done">
						<Confetti />
						<div class="gp-win-art" aria-hidden="true">
							<span class="gp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="gp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="gp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={gpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {gpBoard + 1} of {TOTAL_DEMO_BOARDS} · {gpCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="gp-helper" class:good={gpFeedback === 'correct'}>{gpHelper}</p>
					<div class="gp-pips" aria-hidden="true">
						{#each gpPips as done, index (index)}
							<span class="gp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="gp-stage" data-feedback={gpFeedback ?? ''} data-board={gpBoard + 1}>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true"></span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-hill back" aria-hidden="true"></span>
						<span class="gp-hill front" aria-hidden="true"></span>
						<span class="gp-grass" aria-hidden="true"></span>
						<span class="gp-fence" aria-hidden="true"></span>
						<i class="gp-butterfly b1" aria-hidden="true"></i>
						<i class="gp-butterfly b2" aria-hidden="true"></i>
						<div class="gp-signwrap">
							<span class="gp-post" aria-hidden="true"></span>
							<div class="gp-signboard">
								<span class="gp-sign-dots" aria-hidden="true">
									{#each gpTargetDots as dot (dot)}
										<i class="gp-dot"></i>
									{/each}
								</span>
								<button
									class="gp-tile"
									class:lifted={gpDragActive}
									type="button"
									disabled={gpBusy}
									aria-label={`Honey number ${gpCurrent.target} — drag onto a garden bed, or tap a bed`}
									onpointerdown={gpDown}
								>
									{gpCurrent.target}
								</button>
							</div>
						</div>
						<div class="gp-beds" role="group" aria-label="Ten-frame garden beds">
							{#each gpCurrent.piles as count, index (index)}
								{@const cells = gpCells[index] ?? []}
								<button
									class="gp-bed"
									class:hot={gpDragActive && gpHover === index && gpFeedback === null}
									class:good={gpFeedback === 'correct' && gpRight === index}
									class:wrong={gpFeedback === 'wrong' && gpWrong === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={gpBusy}
									aria-label={`Garden bed with ${count} fruit`}
									onclick={() => gpBedClick(index)}
								>
									<span class="gp-cells">
										{#each cells as cell (cell.cell)}
											<span
												class="gp-cell"
												class:filled={cell.filled}
												class:empty={!cell.filled}
												data-cell={cell.cell + 1}
											>
												{#if cell.filled}
													<span class="gp-fruit">
														<FruitArt fruit={gpCurrent.fruit} i={cell.cell} />
													</span>
												{/if}
											</span>
										{/each}
									</span>
									{#if gpFeedback === 'correct' && gpRight === index}
										<span class="gp-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="gp-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
						<span class="gp-stones" aria-hidden="true">
							{#each Array.from({ length: 5 }, (_, i) => i) as i (i)}
								<i class="gp-stone"></i>
							{/each}
						</span>
						<span class="gp-can" aria-hidden="true">
							<i class="gp-can-body"></i>
							<i class="gp-can-handle"></i>
							<i class="gp-can-spout"></i>
						</span>
						<i class="gp-flower f1" aria-hidden="true"></i>
						<i class="gp-flower f2" aria-hidden="true"></i>
						<i class="gp-flower f3" aria-hidden="true"></i>
						<i class="gp-flower f4" aria-hidden="true"></i>
					</div>
					<p
						class="feedback"
						class:good={gpFeedback === 'correct'}
						class:retry={gpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if gpFeedback === 'correct'}{m.correctTap()}{:else if gpFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if pcDone}
					<div class="proto-done">
						<Confetti />
						<div class="pc-win-art" aria-hidden="true">
							<span class="pc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="pc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {pcBoard + 1} of {TOTAL_DEMO_BOARDS} · {pcCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="pc-helper" class:good={pcFeedback === 'correct'} aria-live="polite">
						{pcHelper}
					</p>
					<div class="pc-pips" aria-hidden="true">
						{#each pcPips as done, index (index)}
							<span class="pc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pc-stage" data-feedback={pcStageFeedback} data-board={pcBoard + 1}>
						<span class="pc-sky" aria-hidden="true"></span>
						<span class="pc-sun" aria-hidden="true"></span>
						<span class="pc-cloud c1" aria-hidden="true"></span>
						<span class="pc-cloud c2" aria-hidden="true"></span>
						<span class="pc-hill back" aria-hidden="true"></span>
						<span class="pc-hill front" aria-hidden="true"></span>
						<span class="pc-lake" aria-hidden="true"></span>
						<span class="pc-boat" aria-hidden="true"></span>
						<i class="pc-reed r1" aria-hidden="true"></i>
						<i class="pc-reed r2" aria-hidden="true"></i>
						<i class="pc-reed r3" aria-hidden="true"></i>
						<span class="pc-lights" aria-hidden="true">
							{#each Array.from({ length: 5 }, (_, i) => i) as i (i)}
								<i class="pc-bulb"></i>
							{/each}
						</span>
						<span class="pc-blanket" aria-hidden="true"></span>
						<i class="pc-flower f1" aria-hidden="true"></i>
						<i class="pc-flower f2" aria-hidden="true"></i>
						<i class="pc-flower f3" aria-hidden="true"></i>
						<i class="pc-flower f4" aria-hidden="true"></i>
						<div class="pc-card">
							<strong class="pc-card-num">{pcCurrent.target}</strong>
							<span class="pc-card-dots" aria-hidden="true">
								{#each pcTargetDots as dot (dot)}
									<i class="pc-dot" class:lit={dot < pcLitDots}></i>
								{/each}
							</span>
						</div>
						<span class="pc-hamper" aria-hidden="true">
							<i class="pc-hamper-lid"></i><i class="pc-hamper-knot"></i>
						</span>
						<div class="pc-plates" role="group" aria-label="Plates of fruit">
							{#each pcCurrent.piles as count, index (index)}
								<button
									class="pc-plate"
									class:counting={pcActive === index && pcFeedback === null}
									class:good={pcFeedback === 'correct' && pcRight === index}
									class:wrong={pcFeedback === 'wrong' && pcWrong === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={pcBusy}
									aria-label={`Plate with ${count} fruit`}
									onclick={() => pcAnswer(index)}
								>
									<span class="pc-fruits">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<span class="pc-fruit" class:counted={pcActive === index && i < pcCounted}>
												<FruitArt fruit={pcCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									{#if pcActive === index && pcCounted > 0}
										{#key pcCounted}
											<span class="pc-chip" aria-hidden="true">{pcCounted}</span>
										{/key}
									{/if}
									{#if pcFeedback === 'correct' && pcRight === index}
										<span class="pc-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="pc-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={pcFeedback === 'correct'}
						class:retry={pcFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if pcFeedback === 'correct'}{m.correctTap()}{:else if pcFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Boards</dt>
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

	<section class="proto-tray" aria-label="Fruits in Match the number">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused through <code>FruitArt</code> (no new
				art keys in this mechanics round); legacy SVG stays as fallback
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

{#if iteration === 'B' && gpGhost && gpDragActive}
	<span class="gp-ghost" style={`left:${gpGhost.x}px; top:${gpGhost.y}px;`} aria-hidden="true">
		{gpCurrent.target}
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

	.mk-win-art,
	.gp-win-art,
	.pc-win-art {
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

	.mk-win-cue,
	.gp-win-cue,
	.pc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mk-win-cue :global(svg),
	.gp-win-cue :global(svg),
	.pc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mk-win-stars,
	.gp-win-stars,
	.pc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mk-win-stars span:nth-child(2),
	.gp-win-stars span:nth-child(2),
	.pc-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, sparks, ghosts ───────────────────────────────── */
	.mk-helper,
	.gp-helper,
	.pc-helper {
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

	.mk-helper.good,
	.gp-helper.good,
	.pc-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.mk-pips,
	.gp-pips,
	.pc-pips {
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

	.mk-pip,
	.gp-pip,
	.pc-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.mk-pip.full,
	.gp-pip.full,
	.pc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mk-pip.full::before,
	.gp-pip.full::before,
	.pc-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.mk-burst,
	.gp-burst,
	.pc-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.mk-spark,
	.gp-spark,
	.pc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: mk-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.mk-spark:nth-child(even),
	.gp-spark:nth-child(even),
	.pc-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.mk-spark:nth-child(3n),
	.gp-spark:nth-child(3n),
	.pc-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.gp-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3.25rem;
		height: 3.25rem;
		border-radius: 0.9rem;
		border: 3px solid #b97a1f;
		background: radial-gradient(circle at 35% 30%, #fff0b8, #ffcb52 58%, #f2a92f);
		color: #5a3b12;
		font-size: 1.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.24rem 0 #a3691c,
			0 0.45rem 0.6rem rgba(70, 45, 15, 0.3);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	/* ── A — Market stall baskets ───────────────────────────────────────────── */
	.mk-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #e8cfae;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #ffe3c4;
	}

	.mk-sky {
		position: absolute;
		inset: 0 0 42% 0;
		background: linear-gradient(180deg, #bfe5ff 0%, #ffe9cf 78%, #ffd9b4 100%);
		pointer-events: none;
		z-index: 0;
	}

	.mk-sun {
		position: absolute;
		left: 1.35rem;
		top: 3.5rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff8cc 0 34%, #ffd257 62%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 221, 130, 0.42),
			0 0 0 0.95rem rgba(255, 221, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.mk-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.98rem 0.14rem 0 -0.08rem #ffffff,
			-0.78rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: mk-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.mk-cloud.c1 {
		right: 2rem;
		top: 4.1rem;
	}

	.mk-cloud.c2 {
		left: 5.6rem;
		top: 5.2rem;
		width: 2.5rem;
		height: 1rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.mk-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.75rem;
		display: flex;
		z-index: 4;
		pointer-events: none;
		filter: drop-shadow(0 0.28rem 0.35rem rgba(120, 70, 30, 0.22));
	}

	.mk-stripe {
		flex: 1;
		border-radius: 0 0 1.05rem 1.05rem;
	}

	.mk-stripe:nth-child(odd) {
		background: linear-gradient(180deg, #f08a78, #dd5f52);
	}

	.mk-stripe:nth-child(even) {
		background: linear-gradient(180deg, #fffaf0, #ffebd0);
	}

	.mk-bunting {
		position: absolute;
		left: 2%;
		right: 2%;
		top: 3.15rem;
		height: 1.5rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(90deg, #b98548, #b98548) 0 0 / 100% 2px no-repeat;
	}

	.mk-flag {
		width: 0.78rem;
		height: 0.92rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #ffd66e;
	}

	.mk-flag:nth-child(2n) {
		background: #7fc8a9;
		margin-top: 0.3rem;
	}

	.mk-flag:nth-child(3n) {
		background: #f4a3a3;
		margin-top: 0.14rem;
	}

	.mk-flag:nth-child(5n) {
		background: #9bc9f2;
		margin-top: 0.4rem;
	}

	.mk-bunting.low {
		left: 6%;
		right: 6%;
		top: 43%;
	}

	.mk-bunting.low .mk-flag {
		width: 0.9rem;
		height: 1.05rem;
	}

	.mk-lantern {
		position: absolute;
		top: 2.85rem;
		width: 1.35rem;
		height: 1.65rem;
		border-radius: 46% 46% 50% 50%;
		background: radial-gradient(circle at 38% 34%, #fff6cf 0 24%, #ffc65e 58%, #f2913d 100%);
		box-shadow: 0 0 0.75rem rgba(255, 190, 95, 0.75);
		z-index: 3;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: mk-swing 4.8s ease-in-out infinite alternate;
	}

	.mk-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 2px;
		height: 0.62rem;
		margin-left: -1px;
		background: #a9713a;
	}

	.mk-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 0.34rem;
		height: 0.42rem;
		margin-left: -0.17rem;
		background: #d9773d;
		border-radius: 0 0 0.2rem 0.2rem;
	}

	.mk-lantern.l1 {
		left: 4.6rem;
	}

	.mk-lantern.l2 {
		right: 4.6rem;
		animation-delay: -2.2s;
	}

	.mk-sign {
		position: relative;
		z-index: 5;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2.3rem;
	}

	.mk-sign-rope {
		position: absolute;
		top: -0.95rem;
		width: 2px;
		height: 1.1rem;
		background: #9a6f45;
		border-radius: 1px;
	}

	.mk-sign-rope.r1 {
		left: 28%;
		transform: rotate(15deg);
	}

	.mk-sign-rope.r2 {
		right: 28%;
		transform: rotate(-15deg);
	}

	.mk-sign-board {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		min-width: 7.3rem;
		padding: 0.38rem 1.15rem 0.5rem;
		border-radius: 1rem;
		border: 4px solid #b97f43;
		background: linear-gradient(180deg, #fffdf6, #fff1d8);
		box-shadow:
			inset 0 0 0 2px #fffaf0,
			0 0.3rem 0 #96622f,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.22);
		color: #4a342e;
	}

	.mk-sign-board::before,
	.mk-sign-board::after {
		content: '';
		position: absolute;
		top: 0.42rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #c89355;
		box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.25);
	}

	.mk-sign-board::before {
		left: 0.38rem;
	}

	.mk-sign-board::after {
		right: 0.38rem;
	}

	.mk-sign-num {
		font-size: 3.3rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: 0.02em;
	}

	.mk-sign-dots {
		display: flex;
		gap: 0.22rem;
	}

	.mk-dot {
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.08rem 0 rgba(120, 70, 15, 0.2);
		box-sizing: border-box;
	}

	.mk-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 45%;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 3rem,
				rgba(96, 58, 24, 0.16) 3rem calc(3rem + 2px)
			),
			linear-gradient(180deg, #d9a56c 0 8%, #c48b52 8% 100%);
		border-top: 3px solid #edc493;
		z-index: 1;
		pointer-events: none;
	}

	.mk-cloth {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: 1.15rem;
		height: 9.75rem;
		border-radius: 1rem;
		background: repeating-conic-gradient(#f6d0c6 0 25%, #fff6ec 0 50%) 0 0 / 1.55rem 1.55rem;
		border: 2px solid #fff1e3;
		box-shadow: 0 0.35rem 0.75rem rgba(90, 55, 20, 0.2);
		transform: rotate(-1.1deg);
		z-index: 3;
		pointer-events: none;
		opacity: 0.97;
	}

	.mk-baskets {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.9rem;
		width: 100%;
		margin: auto 0 1.45rem;
	}

	.mk-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.5rem 0 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			transform 150ms ease,
			opacity 150ms ease;
	}

	.mk-basket::before {
		content: '';
		position: absolute;
		left: 10%;
		right: 10%;
		bottom: -0.25rem;
		height: 0.7rem;
		border-radius: 50%;
		background: rgba(80, 48, 20, 0.24);
		filter: blur(2px);
		z-index: 0;
	}

	.mk-basket:disabled {
		cursor: default;
	}

	.mk-basket:disabled:not(.good):not(.wrong) {
		opacity: 0.68;
	}

	.mk-basket:not(:disabled):hover {
		transform: translateY(-0.16rem);
	}

	.mk-basket:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 4px;
		border-radius: 1rem;
	}

	.mk-basket-handle {
		position: absolute;
		top: 1.85rem;
		left: 50%;
		width: 4.3rem;
		height: 3.8rem;
		margin-left: -2.15rem;
		border: 0.44rem solid #b77f43;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 1;
	}

	.mk-fruit-grid {
		position: relative;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-end;
		gap: 0.1rem;
		width: 7.7rem;
		min-height: 5.1rem;
	}

	.mk-fruit {
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
	}

	.mk-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mk-basket-body {
		position: relative;
		z-index: 4;
		width: 9.3rem;
		height: 4.25rem;
		margin-top: -0.95rem;
		border-radius: 0.6rem 0.6rem 1.9rem 1.9rem / 0.5rem 0.5rem 1.5rem 1.5rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(90deg, rgba(118, 72, 28, 0.3) 0 2px, transparent 2px 0.82rem),
			repeating-linear-gradient(0deg, rgba(255, 236, 200, 0.4) 0 2px, transparent 2px 0.6rem),
			linear-gradient(180deg, #e4b275, #c78e51 55%, #aa723b);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 240, 210, 0.4),
			0 0.28rem 0 #7d4d24,
			0 0.5rem 0.7rem rgba(80, 50, 20, 0.24);
		box-sizing: border-box;
		transition: box-shadow 160ms ease;
	}

	.mk-basket-body::before {
		content: '';
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		top: -0.34rem;
		height: 0.62rem;
		border-radius: 999px;
		border: 2.5px solid #8f5a2b;
		background: linear-gradient(180deg, #f2c98f, #d29c5e);
		box-shadow: inset 0 0.1rem 0 rgba(255, 245, 222, 0.6);
		box-sizing: border-box;
	}

	.mk-basket.good {
		animation: mk-hop 430ms ease;
	}

	.mk-basket.wrong {
		animation: mk-shake 430ms ease;
	}

	.mk-basket.good .mk-basket-body {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.24rem rgba(111, 191, 115, 0.42),
			0 0.28rem 0 #3f8a3b,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
	}

	.mk-basket.good .mk-basket-body::before {
		background: linear-gradient(180deg, #cdeec5, #8ad184);
		border-color: #4f9f4a;
	}

	.mk-basket.wrong .mk-basket-body {
		border-color: #d9534f;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.4),
			0 0 0 0.24rem rgba(228, 87, 79, 0.32),
			0 0.28rem 0 #b23f3a,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.24);
	}

	.mk-basket.wrong .mk-basket-body::before {
		background: linear-gradient(180deg, #ffd0ca, #f0948b);
		border-color: #d9534f;
	}

	.mk-flower {
		position: absolute;
		z-index: 7;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		pointer-events: none;
	}

	.mk-flower.f1 {
		left: 0.75rem;
		bottom: 0.22rem;
	}

	.mk-flower.f2 {
		right: 0.85rem;
		bottom: 0.2rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.mk-flower.f3 {
		left: 2.3rem;
		bottom: 0.3rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.mk-flower.f4 {
		right: 2.4rem;
		bottom: 0.28rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	/* ── B — Ten-frame garden plots ─────────────────────────────────────────── */
	.gp-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.3rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #c8e0bd;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #d9f1ff;
	}

	.gp-sky {
		position: absolute;
		inset: 0 0 40% 0;
		background: linear-gradient(180deg, #a9dcff 0%, #dff4ff 70%, #f4fbf0 100%);
		pointer-events: none;
		z-index: 0;
	}

	.gp-sun {
		position: absolute;
		right: 1.4rem;
		top: 0.85rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbd6 0 36%, #ffd75e 64%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 232, 140, 0.42),
			0 0 0 0.85rem rgba(255, 232, 140, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.gp-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.14rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.95;
		animation: mk-cloud-drift 9.4s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.gp-cloud.c1 {
		left: 1.3rem;
		top: 1.4rem;
	}

	.gp-cloud.c2 {
		right: 5.8rem;
		top: 2.5rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 11.6s;
		animation-direction: alternate-reverse;
	}

	.gp-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.gp-hill.back {
		top: 23%;
		height: 26%;
		background: linear-gradient(180deg, #b5e29a, #93d27c);
		z-index: 0;
	}

	.gp-hill.front {
		top: 30%;
		height: 24%;
		background: linear-gradient(180deg, #98d77f, #79c868);
		z-index: 0;
	}

	.gp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 58%;
		background: linear-gradient(180deg, #8fd27a 0%, #6dbe5c 55%, #5cab50 100%);
		z-index: 0;
		pointer-events: none;
	}

	.gp-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 36%;
		height: 2.3rem;
		background:
			repeating-linear-gradient(90deg, #fff8ea 0 0.6rem, transparent 0.6rem 1.25rem),
			linear-gradient(180deg, transparent 0 0.5rem, #ecd5af 0.5rem 0.76rem, transparent 0.76rem);
		opacity: 0.95;
		z-index: 1;
		pointer-events: none;
	}

	.gp-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.6rem;
		pointer-events: none;
		background:
			radial-gradient(circle at 26% 46%, #ffd66e 0 32%, transparent 34%),
			radial-gradient(circle at 74% 46%, #ffb45e 0 32%, transparent 34%);
		animation: gp-flutter 3.4s ease-in-out infinite alternate;
	}

	.gp-butterfly.b1 {
		left: 16%;
		top: 27%;
	}

	.gp-butterfly.b2 {
		right: 17%;
		top: 31%;
		transform: scale(0.82);
		animation-duration: 4.2s;
		animation-direction: alternate-reverse;
	}

	.gp-signwrap {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		width: 100%;
		margin-top: 0.3rem;
	}

	.gp-post {
		position: absolute;
		left: 50%;
		top: 55%;
		width: 0.72rem;
		height: 5rem;
		margin-left: -0.36rem;
		border-radius: 0.22rem;
		background: linear-gradient(90deg, #b77f43, #8a5a2b 60%, #6f451f);
		box-shadow: 0.15rem 0 0.3rem rgba(40, 60, 20, 0.18);
		z-index: 0;
	}

	.gp-signboard {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.3rem 0.55rem 0.3rem 0.65rem;
		border-radius: 0.85rem;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #dba368, #c1854a);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 240, 212, 0.45),
			0 0.28rem 0 #7d4d24,
			0 0.5rem 0.75rem rgba(50, 60, 20, 0.22);
	}

	.gp-sign-dots {
		display: flex;
		gap: 0.16rem;
	}

	.gp-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.06rem 0 rgba(100, 60, 10, 0.25);
		box-sizing: border-box;
	}

	.gp-tile {
		touch-action: none;
		display: grid;
		place-items: center;
		width: 3.25rem;
		height: 3.25rem;
		padding: 0;
		border-radius: 0.9rem;
		border: 3px solid #b97a1f;
		background: radial-gradient(circle at 35% 30%, #fff0b8, #ffcb52 58%, #f2a92f);
		color: #5a3b12;
		font: inherit;
		font-size: 1.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.65),
			0 0.24rem 0 #a3691c,
			0 0.4rem 0.5rem rgba(70, 45, 15, 0.25);
		cursor: grab;
		transition:
			opacity 140ms ease,
			transform 140ms ease;
	}

	.gp-tile.lifted {
		opacity: 0.3;
	}

	.gp-tile:disabled {
		cursor: default;
		opacity: 0.6;
	}

	.gp-tile:not(:disabled):hover {
		transform: translateY(-0.1rem) rotate(-2deg);
	}

	.gp-tile:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.gp-beds {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: stretch;
		gap: 0.3rem;
		margin: 5.9rem 0 auto;
	}

	.gp-bed {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.34rem 0.3rem 0.38rem;
		border-radius: 0.95rem;
		border: 3px solid #b98548;
		background: linear-gradient(180deg, #fff9ec, #f6e5c4);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0.3rem 0 #96622f,
			0 0.5rem 0.75rem rgba(60, 60, 20, 0.22);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.gp-bed:disabled {
		cursor: default;
	}

	.gp-bed:disabled:not(.good):not(.wrong) {
		opacity: 0.7;
	}

	.gp-bed:not(:disabled):hover {
		transform: translateY(-0.12rem);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.28),
			0 0.3rem 0 #96622f,
			0 0.5rem 0.8rem rgba(60, 60, 20, 0.22);
	}

	.gp-bed.hot {
		transform: translateY(-0.16rem);
		border-color: #e09a2c;
		background: #fff3d6;
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0 0 0.24rem rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #c4862b,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
	}

	.gp-bed:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.gp-bed.good {
		border-color: #5aa85a;
		background: #eef9ea;
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.42),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
		animation: mk-hop 430ms ease;
	}

	.gp-bed.wrong {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 #c0453e,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.22);
		animation: mk-shake 430ms ease;
	}

	.gp-cells {
		display: grid;
		grid-template-columns: repeat(5, 2.1rem);
		gap: 0.09rem;
	}

	.gp-cell {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.3rem;
		border-radius: 0.48rem;
		box-sizing: border-box;
	}

	.gp-cell.filled {
		background: #fff3d6;
		border: 2px solid #f0d29e;
	}

	.gp-cell.empty {
		border: 2px dashed #d9b27c;
		background: rgba(255, 250, 240, 0.6);
	}

	.gp-bed.good .gp-cell.empty {
		border-color: #9bd39a;
		background: rgba(238, 249, 234, 0.8);
	}

	.gp-bed.wrong .gp-cell.empty {
		border-color: #eba7a1;
		background: rgba(255, 233, 231, 0.7);
	}

	.gp-fruit {
		display: grid;
		place-items: center;
		width: 1.82rem;
		height: 1.82rem;
	}

	.gp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.gp-stones {
		position: absolute;
		left: 15%;
		right: 14%;
		bottom: 1.5rem;
		z-index: 3;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		pointer-events: none;
	}

	.gp-stone {
		width: 2.1rem;
		height: 0.78rem;
		border-radius: 50%;
		border: 2px solid #dcc7a2;
		background: #f3e6cc;
		box-shadow:
			inset 0 0.1rem 0 #fffaf0,
			0 0.15rem 0 #c7b08a;
		box-sizing: border-box;
	}

	.gp-stone:nth-child(even) {
		width: 1.8rem;
		height: 0.68rem;
		margin-bottom: 0.7rem;
	}

	.gp-stone:nth-child(3) {
		width: 2.3rem;
		margin-bottom: 0.9rem;
	}

	.gp-can {
		position: absolute;
		left: 1.1rem;
		bottom: 3.5rem;
		z-index: 4;
		width: 2.7rem;
		height: 2.4rem;
		pointer-events: none;
	}

	.gp-can-body {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 1.9rem;
		height: 1.65rem;
		border-radius: 0.4rem 0.4rem 0.6rem 0.6rem;
		border: 2.5px solid #3f8fa8;
		background: linear-gradient(180deg, #8fd3e6, #5ab2cd);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5),
			0 0.16rem 0 #2f7a92;
		box-sizing: border-box;
	}

	.gp-can-handle {
		position: absolute;
		right: 0.25rem;
		top: -0.35rem;
		width: 1.35rem;
		height: 1.1rem;
		border: 2.5px solid #3f8fa8;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
	}

	.gp-can-spout {
		position: absolute;
		left: 0;
		bottom: 0.5rem;
		width: 1.35rem;
		height: 0.5rem;
		border-radius: 0.2rem;
		background: #5ab2cd;
		border: 2.5px solid #3f8fa8;
		box-sizing: border-box;
		transform: rotate(-32deg);
		transform-origin: right center;
	}

	.gp-flower {
		position: absolute;
		z-index: 3;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#ffffff 0 28deg, transparent 28deg 56deg);
		pointer-events: none;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(40, 80, 30, 0.25));
	}

	.gp-flower.f1 {
		left: 1.2rem;
		bottom: 2.9rem;
	}

	.gp-flower.f2 {
		left: 3.7rem;
		bottom: 1.15rem;
		transform: scale(0.82);
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#ffd0d8 0 28deg, transparent 28deg 56deg);
	}

	.gp-flower.f3 {
		right: 1.4rem;
		bottom: 2.9rem;
		transform: scale(0.9);
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#fff3b0 0 28deg, transparent 28deg 56deg);
	}

	.gp-flower.f4 {
		right: 3.9rem;
		bottom: 1.15rem;
		transform: scale(0.76);
	}

	/* ── C — Picnic count-along plates ──────────────────────────────────────── */
	.pc-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #cbdfe3;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fdeccd;
	}

	.pc-sky {
		position: absolute;
		inset: 0 0 50% 0;
		background: linear-gradient(180deg, #b7e2f4 0%, #ffe8c4 72%, #ffd8a8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pc-sun {
		position: absolute;
		left: 1.4rem;
		top: 2.4rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fff6c8 0 34%, #ffc95a 64%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 208, 120, 0.4),
			0 0 0 1.05rem rgba(255, 208, 120, 0.17);
		z-index: 1;
		pointer-events: none;
	}

	.pc-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #fff7ec;
		box-shadow:
			1rem 0.14rem 0 -0.08rem #fff7ec,
			-0.8rem 0.2rem 0 -0.18rem #fff7ec;
		opacity: 0.9;
		animation: mk-cloud-drift 10.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.pc-cloud.c1 {
		left: 5.6rem;
		top: 1.5rem;
	}

	.pc-cloud.c2 {
		right: 1.8rem;
		top: 3.2rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.pc-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.pc-hill.back {
		top: 17%;
		height: 14%;
		background: linear-gradient(180deg, #a9d8c4, #86c4b1);
		z-index: 0;
	}

	.pc-hill.front {
		top: 22%;
		height: 12%;
		background: linear-gradient(180deg, #93cdb4, #6fb69d);
		z-index: 0;
	}

	.pc-lake {
		position: absolute;
		left: 0;
		right: 0;
		top: 34%;
		height: 16%;
		background: linear-gradient(180deg, #9fd8ec 0%, #6fbde0 55%, #8ad0e8 100%);
		z-index: 1;
		pointer-events: none;
	}

	.pc-lake::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			0deg,
			transparent 0 0.55rem,
			rgba(255, 255, 255, 0.3) 0.55rem 0.68rem
		);
		opacity: 0.8;
	}

	.pc-boat {
		position: absolute;
		left: 58%;
		top: 35%;
		width: 3rem;
		height: 1.75rem;
		z-index: 2;
		pointer-events: none;
		animation: pc-boat-rock 4.8s ease-in-out infinite alternate;
	}

	.pc-boat::before {
		content: '';
		position: absolute;
		left: 1.25rem;
		bottom: 0.62rem;
		width: 1.15rem;
		height: 1.15rem;
		background: linear-gradient(135deg, #fffaf0 0 50%, #f5e2c2 50% 100%);
		clip-path: polygon(0 0, 100% 100%, 0 100%);
	}

	.pc-boat::after {
		content: '';
		position: absolute;
		left: 0;
		bottom: 0;
		width: 3rem;
		height: 0.72rem;
		background: linear-gradient(180deg, #d9773d, #b85f2f);
		clip-path: polygon(6% 0, 94% 0, 80% 100%, 20% 100%);
	}

	.pc-reed {
		position: absolute;
		z-index: 2;
		width: 0.16rem;
		height: 2.5rem;
		top: 39%;
		border-radius: 999px;
		background: #5e9f63;
		pointer-events: none;
	}

	.pc-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.42rem;
		height: 1.1rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713a, #7d4d24);
	}

	.pc-reed.r1 {
		left: 1.1rem;
		transform: rotate(-5deg);
	}

	.pc-reed.r2 {
		left: 1.85rem;
		height: 2.1rem;
		transform: rotate(5deg);
	}

	.pc-reed.r3 {
		right: 1.2rem;
		height: 2.2rem;
		transform: rotate(4deg);
	}

	.pc-lights {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 0.45rem;
		height: 2.6rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 5;
		pointer-events: none;
	}

	.pc-lights::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 1.4rem;
		border-top: 2.5px solid #a9713a;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.pc-bulb {
		position: relative;
		width: 1.05rem;
		height: 1.35rem;
		margin-top: 0.2rem;
		border-radius: 46% 46% 50% 50%;
		background: radial-gradient(circle at 36% 32%, #fff7d0 0 26%, #ffc35a 60%, #f2953f);
		box-shadow: 0 0 0.65rem rgba(255, 190, 95, 0.75);
		animation: pc-twinkle 3.6s ease-in-out infinite alternate;
	}

	.pc-bulb:nth-child(2) {
		margin-top: 0.74rem;
		background: radial-gradient(circle at 36% 32%, #fff1f0 0 26%, #ff9d94 60%, #ef6f64);
		box-shadow: 0 0 0.65rem rgba(255, 150, 140, 0.7);
		animation-delay: -1.2s;
	}

	.pc-bulb:nth-child(3) {
		margin-top: 1.02rem;
		background: radial-gradient(circle at 36% 32%, #eefcff 0 26%, #8fd6ef 60%, #5bb6da);
		box-shadow: 0 0 0.65rem rgba(140, 215, 240, 0.7);
		animation-delay: -2.2s;
	}

	.pc-bulb:nth-child(4) {
		margin-top: 0.74rem;
	}

	.pc-blanket {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 47%;
		bottom: 3%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#b7d9ef 0 25%, #f2faff 0 50%) 0 0 / 1.55rem 1.55rem;
		border: 2.5px solid #fff8ee;
		box-shadow: 0 0.4rem 0.85rem rgba(60, 80, 90, 0.2);
		transform: rotate(-0.8deg);
		z-index: 3;
		pointer-events: none;
	}

	.pc-blanket::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px dashed rgba(255, 255, 255, 0.85);
		border-radius: 0.9rem;
	}

	.pc-flower {
		position: absolute;
		z-index: 5;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		pointer-events: none;
	}

	.pc-flower.f1 {
		left: 6%;
		bottom: 1.1rem;
	}

	.pc-flower.f2 {
		right: 6%;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.pc-flower.f3 {
		left: 9%;
		top: 52%;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.pc-flower.f4 {
		left: 31%;
		top: 47%;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.pc-card {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		min-width: 6.1rem;
		margin-top: 8.9rem;
		padding: 0.34rem 0.85rem 0.42rem;
		border-radius: 0.55rem 0.55rem 0.85rem 0.85rem;
		border: 2.5px solid #e3c79e;
		border-top-width: 0.62rem;
		border-top-color: #f3d9b0;
		background: linear-gradient(180deg, #fffdf7, #fff5e2);
		box-shadow: 0 0.3rem 0.65rem rgba(70, 60, 40, 0.22);
		transform: rotate(-1.2deg);
		color: #4a342e;
	}

	.pc-card-num {
		font-size: 2.45rem;
		font-weight: 900;
		line-height: 1;
	}

	.pc-card-dots {
		display: flex;
		gap: 0.16rem;
	}

	.pc-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.pc-dot.lit {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: scale(1.12);
	}

	.pc-hamper {
		position: absolute;
		right: 1rem;
		top: 46.5%;
		z-index: 5;
		width: 4.3rem;
		height: 3rem;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(90deg, rgba(118, 72, 28, 0.28) 0 2px, transparent 2px 0.55rem),
			repeating-linear-gradient(0deg, rgba(255, 236, 200, 0.35) 0 2px, transparent 2px 0.48rem),
			linear-gradient(180deg, #e0ac6c, #c48a4f);
		box-shadow:
			0 0.28rem 0 #7d4d24,
			0 0.45rem 0.7rem rgba(60, 40, 20, 0.22);
		pointer-events: none;
	}

	.pc-hamper-lid {
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.7rem;
		height: 0.72rem;
		border-radius: 0.55rem;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #efc38a, #d29c5e);
		box-sizing: border-box;
	}

	.pc-hamper-knot {
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 1.3rem;
		height: 0.75rem;
		margin-left: -0.65rem;
		border: 3px solid #a9713a;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
	}

	.pc-plates {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin: auto 0 1.5rem;
	}

	.pc-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.2rem;
		height: 8.2rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #e1d1ba;
		background: radial-gradient(
			circle at 50% 46%,
			#fffdf7 0 55%,
			#f6ead8 56% 69%,
			#fffaf0 70% 100%
		);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			inset 0 -0.18rem 0.35rem rgba(140, 110, 80, 0.16),
			0 0.3rem 0 #d3c0a6,
			0 0.5rem 0.75rem rgba(70, 50, 30, 0.24);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.pc-plate:disabled {
		cursor: default;
	}

	.pc-plate:disabled:not(.good):not(.wrong):not(.counting) {
		opacity: 0.66;
	}

	.pc-plate:not(:disabled):hover {
		transform: translateY(-0.12rem);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.28),
			0 0.3rem 0 #d3c0a6,
			0 0.5rem 0.75rem rgba(70, 50, 30, 0.24);
	}

	.pc-plate:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.pc-plate.counting {
		border-color: #f0b23f;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #d39a2e,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
	}

	.pc-plate.good {
		border-color: #5aa85a;
		background: radial-gradient(
			circle at 50% 46%,
			#f4fcf1 0 55%,
			#dff0da 56% 69%,
			#eef9ea 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(111, 191, 115, 0.42),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
		animation: mk-hop 430ms ease;
	}

	.pc-plate.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 50% 46%,
			#fff6f5 0 55%,
			#f6d3cf 56% 69%,
			#ffe9e7 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 #c0453e,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.22);
		animation: mk-shake 430ms ease;
	}

	.pc-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: 6.8rem;
	}

	.pc-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pc-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pc-fruit.counted {
		background: #fff1c9;
		box-shadow: 0 0 0 2px #f5b326;
		transform: translateY(-0.08rem) scale(1.05);
		z-index: 1;
		animation: pc-fruit-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.pc-chip {
		position: absolute;
		top: -0.45rem;
		right: -0.3rem;
		z-index: 8;
		display: grid;
		place-items: center;
		min-width: 1.9rem;
		height: 1.9rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #a3691c,
			0 0.32rem 0.5rem rgba(70, 45, 15, 0.25);
		box-sizing: border-box;
		animation: pc-chip-pop 260ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	/* ── Keyframes ──────────────────────────────────────────────────────────── */
	@keyframes mk-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes mk-swing {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes mk-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.06);
		}
	}

	@keyframes mk-shake {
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

	@keyframes mk-spark {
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

	@keyframes gp-flutter {
		from {
			translate: -0.35rem -0.1rem;
		}
		to {
			translate: 0.35rem 0.22rem;
		}
	}

	@keyframes pc-twinkle {
		from {
			opacity: 0.82;
			scale: 0.94;
		}
		to {
			opacity: 1;
			scale: 1.05;
		}
	}

	@keyframes pc-boat-rock {
		from {
			transform: translateY(0) rotate(-2.5deg);
		}
		to {
			transform: translateY(0.16rem) rotate(2.5deg);
		}
	}

	@keyframes pc-fruit-pop {
		0% {
			transform: translateY(0) scale(0.86);
		}
		60% {
			transform: translateY(-0.16rem) scale(1.16);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.05);
		}
	}

	@keyframes pc-chip-pop {
		0% {
			transform: scale(0.55) rotate(-8deg);
		}
		70% {
			transform: scale(1.12) rotate(3deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	/* ── Floating prototype switcher (dev only) ─────────────────────────────── */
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

	/* ── Responsive ─────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 700px) {
		.gp-beds {
			flex-direction: column;
			align-items: center;
			gap: 0.42rem;
			margin: auto 0 1.4rem;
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
		.mk-helper,
		.gp-helper,
		.pc-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.mk-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.mk-awning {
			height: 2.3rem;
		}
		.mk-stripe {
			border-radius: 0 0 0.8rem 0.8rem;
		}
		.mk-sun {
			left: 1rem;
			top: 2.9rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.mk-cloud.c1 {
			right: 0.8rem;
			top: 3.3rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.mk-cloud.c2 {
			left: 4.6rem;
			top: 3.6rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.mk-lantern {
			top: 2.35rem;
			width: 1.05rem;
			height: 1.3rem;
		}
		.mk-lantern.l1 {
			left: 2.3rem;
		}
		.mk-lantern.l2 {
			right: 2.3rem;
		}
		.mk-bunting {
			top: 2.75rem;
			height: 1.2rem;
		}
		.mk-flag {
			width: 0.6rem;
			height: 0.74rem;
		}
		.mk-sign {
			margin-top: 1.95rem;
		}
		.mk-sign-board {
			min-width: 5.8rem;
			padding: 0.26rem 0.8rem 0.36rem;
			border-width: 3px;
		}
		.mk-sign-num {
			font-size: 2.5rem;
		}
		.mk-sign-dots {
			gap: 0.18rem;
		}
		.mk-dot {
			width: 0.52rem;
			height: 0.52rem;
		}
		.mk-bunting.low {
			left: 8%;
			right: 8%;
			top: 41%;
		}
		.mk-bunting.low .mk-flag {
			width: 0.72rem;
			height: 0.84rem;
		}
		.mk-cloth {
			left: 4%;
			right: 4%;
			bottom: 1rem;
			height: 9.2rem;
			background-size: 1.3rem 1.3rem;
		}
		.mk-baskets {
			gap: 0.18rem;
			margin-bottom: 1.3rem;
		}
		.mk-basket {
			padding-top: 1.2rem;
		}
		.mk-basket-handle {
			top: 1.15rem;
			width: 2.85rem;
			height: 2.35rem;
			margin-left: -1.425rem;
			border-width: 0.32rem;
		}
		.mk-fruit-grid {
			width: 4.49rem;
			min-height: 3rem;
			gap: 0.07rem;
		}
		.mk-fruit {
			width: 1.45rem;
			height: 1.45rem;
		}
		.mk-basket-body {
			width: 5.7rem;
			height: 3.02rem;
			margin-top: -0.7rem;
			border-width: 2.5px;
		}
		.mk-basket-body::before {
			left: -0.22rem;
			right: -0.22rem;
			top: -0.28rem;
			height: 0.52rem;
			border-width: 2px;
		}
		.mk-flower {
			width: 0.34rem;
			height: 0.34rem;
		}
		.mk-flower.f1 {
			left: 0.5rem;
			bottom: 0.18rem;
		}
		.mk-flower.f2 {
			right: 0.55rem;
			bottom: 0.16rem;
		}
		.mk-flower.f3 {
			left: 1.6rem;
			bottom: 0.24rem;
		}
		.mk-flower.f4 {
			right: 1.65rem;
			bottom: 0.22rem;
		}

		/* B mobile */
		.gp-stage {
			min-height: 29rem;
			padding: 0.65rem 0.3rem 0.6rem;
		}
		.gp-sun {
			right: 0.9rem;
			top: 0.7rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.gp-cloud.c1 {
			left: 0.8rem;
			top: 1.1rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.gp-cloud.c2 {
			right: 3.7rem;
			top: 2rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.gp-fence {
			top: 33%;
			height: 2rem;
		}
		.gp-butterfly.b1 {
			left: 8%;
			top: 34%;
		}
		.gp-butterfly.b2 {
			right: 9%;
			top: 46%;
		}
		.gp-bed {
			padding: 0.32rem 0.38rem 0.36rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.gp-cells {
			grid-template-columns: repeat(5, 2.45rem);
			gap: 0.08rem;
		}
		.gp-cell {
			width: 2.45rem;
			height: 2.6rem;
			border-radius: 0.42rem;
		}
		.gp-fruit {
			width: 2.1rem;
			height: 2.1rem;
		}
		.gp-stones,
		.gp-can {
			display: none;
		}
		.gp-flower.f1 {
			left: 0.75rem;
			top: 35%;
			bottom: auto;
		}
		.gp-flower.f2 {
			left: 1.15rem;
			top: 47%;
			bottom: auto;
		}
		.gp-flower.f3 {
			right: 0.8rem;
			top: 38%;
			bottom: auto;
		}
		.gp-flower.f4 {
			right: 1.2rem;
			top: 52%;
			bottom: auto;
		}

		/* C mobile */
		.pc-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.pc-sun {
			left: 0.9rem;
			top: 2.2rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.pc-cloud.c1 {
			left: 4.4rem;
			top: 1.1rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.pc-cloud.c2 {
			right: 0.8rem;
			top: 3.8rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.pc-lights {
			left: 5%;
			right: 5%;
		}
		.pc-bulb {
			width: 0.86rem;
			height: 1.1rem;
		}
		.pc-bulb:nth-child(2),
		.pc-bulb:nth-child(4) {
			margin-top: 0.58rem;
		}
		.pc-bulb:nth-child(3) {
			margin-top: 0.82rem;
		}
		.pc-boat {
			left: 60%;
			top: 35%;
		}
		.pc-blanket {
			left: 3%;
			right: 3%;
			top: 46%;
			bottom: 2.8%;
			background-size: 1.25rem 1.25rem;
		}
		.pc-card {
			margin-top: 8.4rem;
			min-width: 5.4rem;
			padding: 0.28rem 0.7rem 0.34rem;
		}
		.pc-card-num {
			font-size: 2.1rem;
		}
		.pc-hamper {
			right: 0.5rem;
			top: 45%;
			width: 3.4rem;
			height: 2.4rem;
			border-width: 2.5px;
		}
		.pc-hamper-lid {
			left: -0.22rem;
			right: -0.22rem;
			top: -0.55rem;
			height: 0.58rem;
			border-width: 2.5px;
		}
		.pc-hamper-knot {
			top: -0.95rem;
			width: 1.05rem;
			height: 0.6rem;
			margin-left: -0.525rem;
			border-width: 2.5px;
		}
		.pc-flower.f1 {
			left: 5%;
			bottom: 1.05rem;
		}
		.pc-flower.f2 {
			right: 6%;
			bottom: 0.95rem;
		}
		.pc-flower.f3 {
			left: 7%;
			top: 51%;
		}
		.pc-flower.f4 {
			left: 27%;
			top: 46%;
		}
		.pc-plates {
			gap: 0.35rem;
			margin: auto 0 1.25rem;
		}
		.pc-plate {
			width: 6.2rem;
			height: 6.2rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.16rem #ffffff,
				inset 0 -0.14rem 0.28rem rgba(140, 110, 80, 0.16),
				0 0.24rem 0 #d3c0a6,
				0 0.4rem 0.6rem rgba(70, 50, 30, 0.24);
		}
		.pc-fruits {
			width: 5.12rem;
			gap: 0.07rem;
		}
		.pc-fruit {
			width: 1.66rem;
			height: 1.66rem;
		}
		.pc-chip {
			top: -0.3rem;
			right: -0.2rem;
			min-width: 1.55rem;
			height: 1.55rem;
			font-size: 0.85rem;
			border-width: 2px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mk-pip,
		.gp-pip,
		.pc-pip,
		.mk-basket,
		.mk-basket-body,
		.mk-basket-body::before,
		.gp-tile,
		.gp-bed,
		.pc-dot,
		.pc-plate,
		.pc-fruit {
			transition: none;
		}
		.mk-spark,
		.gp-spark,
		.pc-spark,
		.mk-cloud,
		.gp-cloud,
		.pc-cloud,
		.mk-lantern,
		.gp-butterfly,
		.pc-bulb,
		.pc-boat,
		.mk-basket.good,
		.mk-basket.wrong,
		.gp-bed.good,
		.gp-bed.wrong,
		.pc-plate.good,
		.pc-plate.wrong,
		.pc-fruit.counted,
		.pc-chip {
			animation: none;
		}
		.mk-burst,
		.gp-burst,
		.pc-burst {
			display: none;
		}
		.gp-ghost {
			transform: translate(-50%, -50%);
		}
		.mk-basket:not(:disabled):hover,
		.gp-tile:not(:disabled):hover,
		.gp-bed:not(:disabled):hover,
		.pc-plate:not(:disabled):hover {
			transform: none;
		}
		.mk-fruit :global(svg),
		.gp-fruit :global(svg),
		.pc-fruit :global(svg),
		.cue-art :global(svg),
		.mk-win-cue :global(svg),
		.gp-win-cue :global(svg),
		.pc-win-cue :global(svg) {
			animation: none;
		}
	}
</style>
