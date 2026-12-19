<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 2 (Fruit count strip
	 * interaction + sticker/UI iterations).
	 * Three iterations of the chosen C Fruit count strip mechanic over the same
	 * four demo boards, using the 10 approved shared realistic fruit.* stickers:
	 *   A Sunny market stall        — drag or tap fruits from crates onto the strip (flying sticker clone lands with pop).
	 *   B Picnic blanket count-along — tap a fruit; it hops onto the next cloth spot and a honey tally badge keeps count.
	 *   C Fruit truck loading dock  — tap fruits onto numbered seats on the delivery truck bed; dust puffs + truck bump.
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
	const stTimers = makeTimers();
	const pcTimers = makeTimers();
	const trTimers = makeTimers();

	// ── A — Sunny market stall (drag or tap fruits onto the strip) ──────────
	let stBoard = $state(0);
	let stPips = $state<boolean[]>([false, false, false]);
	let stDone = $state(false);
	let stPlaced = $state<string[]>([]);
	let stLanded = $state<string[]>([]);
	let stFlies = $state<
		{
			id: number;
			token: string;
			left: number;
			top: number;
			mx: number;
			my: number;
			dx: number;
			dy: number;
		}[]
	>([]);
	let stNextFly = 0;
	let stFeedback = $state<'correct' | 'wrong' | null>(null);
	let stWrong = $state<number | null>(null);
	let stRight = $state<number | null>(null);
	let stMisses = $state(0);
	let stDragActive = $state(false);
	let stGhost = $state<{ x: number; y: number } | null>(null);
	let stHoverStrip = $state(false);
	let stDragToken = $state<string | null>(null);
	let stPointerId = -1;
	let stStartX = 0;
	let stStartY = 0;
	let stMoved = false;
	let stSuppressClick = false;
	const stCurrent = $derived(DEMO_BOARDS[stBoard] ?? DEMO_BOARDS[0]);
	const stReady = $derived(stPlaced.length >= stCurrent.total);
	const stHelper = $derived(
		stReady
			? 'All counted! Tap the number tile for how many altogether.'
			: stPlaced.length === 0
				? 'Drag a fruit onto the strip — or just tap it — to count it.'
				: `${stPlaced.length} counted — drag or tap the next fruit!`
	);

	function stResetDrag(): void {
		stPointerId = -1;
		stMoved = false;
		stDragActive = false;
		stHoverStrip = false;
		stDragToken = null;
		stGhost = null;
	}
	function stStart(): void {
		stTimers.clear();
		stBoard = 0;
		stPips = [false, false, false];
		stDone = false;
		stPlaced = [];
		stLanded = [];
		stFlies = [];
		stNextFly = 0;
		stFeedback = null;
		stWrong = null;
		stRight = null;
		stMisses = 0;
		stSuppressClick = false;
		stResetDrag();
	}
	function stRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? stCurrent.left : stCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!stPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function stCount(token: string, from: { x: number; y: number }): void {
		if (stDone || stFeedback !== null || stReady || stPlaced.includes(token)) return;
		const placeIdx = stPlaced.length;
		const slotEl = document.querySelector(`.st-slot[data-slot="${placeIdx + 1}"]`);
		const toRect = slotEl?.getBoundingClientRect();
		stPlaced = [...stPlaced, token];
		if (!toRect || prefersReduced()) {
			stLanded = [...stLanded, token];
			return;
		}
		const to = { x: toRect.left + toRect.width / 2, y: toRect.top + toRect.height / 2 };
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const id = stNextFly++;
		stFlies = [
			...stFlies,
			{ id, token, left: from.x, top: from.y, mx: dx * 0.5, my: dy * 0.5 - 36, dx, dy }
		];
		stTimers.later(FLY_MS, () => {
			stFlies = stFlies.filter((f) => f.id !== id);
			stLanded = [...stLanded, token];
		});
	}
	function stFruitTap(token: string, event: MouseEvent): void {
		if (stSuppressClick) {
			stSuppressClick = false;
			return;
		}
		if (stDone || stFeedback !== null || stReady) return;
		const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
		stCount(token, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
	}
	function stFruitDown(token: string, event: PointerEvent): void {
		if (stDone || stFeedback !== null || stReady) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
		stPointerId = event.pointerId;
		stStartX = event.clientX;
		stStartY = event.clientY;
		stMoved = false;
		stDragActive = false;
		stHoverStrip = false;
		stDragToken = token;
		stGhost = null;
		stSuppressClick = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function stPointerMove(event: PointerEvent): void {
		if (stPointerId === -1 || event.pointerId !== stPointerId) return;
		if (!stMoved) {
			if (Math.hypot(event.clientX - stStartX, event.clientY - stStartY) < 8) return;
			stMoved = true;
			stDragActive = true;
		}
		stGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		stHoverStrip = !!under?.closest?.('.st-strip');
	}
	function stPointerUp(event: PointerEvent): void {
		if (stPointerId === -1 || event.pointerId !== stPointerId) return;
		const wasMoved = stMoved;
		const over = stHoverStrip;
		const token = stDragToken;
		const at = { x: event.clientX, y: event.clientY };
		stResetDrag();
		if (wasMoved) {
			stSuppressClick = true;
			setTimeout(() => {
				stSuppressClick = false;
			}, 0);
			if (over && token) stCount(token, at);
		}
	}
	function stPointerCancel(event: PointerEvent): void {
		if (stPointerId === -1 || event.pointerId !== stPointerId) return;
		stResetDrag();
	}
	function stAnswer(value: number): void {
		if (stDone || stFeedback !== null || !stReady) return;
		if (value === stCurrent.total) {
			stWrong = null;
			stRight = value;
			stFeedback = 'correct';
			stTimers.later(ADVANCE_MS, () => {
				stPips = stPips.map((done, index) => (index === stBoard ? true : done));
				stFeedback = null;
				stRight = null;
				if (stBoard + 1 >= DEMO_BOARDS.length) {
					stDone = true;
				} else {
					stTimers.clear();
					stBoard += 1;
					stPlaced = [];
					stLanded = [];
					stFlies = [];
					stNextFly = 0;
				}
			});
		} else {
			stRight = null;
			stWrong = value;
			stFeedback = 'wrong';
			stMisses += 1;
			stTimers.later(WRONG_MS, () => {
				stFeedback = null;
				stWrong = null;
			});
		}
	}

	// ── B — Picnic blanket count-along (tap → hop + live tally badge) ───────
	let pcBoard = $state(0);
	let pcPips = $state<boolean[]>([false, false, false]);
	let pcDone = $state(false);
	let pcPlaced = $state<string[]>([]);
	let pcFeedback = $state<'correct' | 'wrong' | null>(null);
	let pcWrong = $state<number | null>(null);
	let pcRight = $state<number | null>(null);
	let pcMisses = $state(0);
	const pcCurrent = $derived(DEMO_BOARDS[pcBoard] ?? DEMO_BOARDS[0]);
	const pcReady = $derived(pcPlaced.length >= pcCurrent.total);
	const pcHelper = $derived(
		pcReady
			? 'All counted! Tap the number tag for how many altogether.'
			: pcPlaced.length === 0
				? 'Tap a fruit — it hops onto spot 1.'
				: `Counted ${pcPlaced.length} — tap another fruit!`
	);

	function pcStart(): void {
		pcTimers.clear();
		pcBoard = 0;
		pcPips = [false, false, false];
		pcDone = false;
		pcPlaced = [];
		pcFeedback = null;
		pcWrong = null;
		pcRight = null;
		pcMisses = 0;
	}
	function pcRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? pcCurrent.left : pcCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!pcPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function pcCount(token: string): void {
		if (pcDone || pcFeedback !== null || pcReady || pcPlaced.includes(token)) return;
		pcPlaced = [...pcPlaced, token];
	}
	function pcAnswer(value: number): void {
		if (pcDone || pcFeedback !== null || !pcReady) return;
		if (value === pcCurrent.total) {
			pcWrong = null;
			pcRight = value;
			pcFeedback = 'correct';
			pcTimers.later(ADVANCE_MS, () => {
				pcPips = pcPips.map((done, index) => (index === pcBoard ? true : done));
				pcFeedback = null;
				pcRight = null;
				if (pcBoard + 1 >= DEMO_BOARDS.length) {
					pcDone = true;
				} else {
					pcBoard += 1;
					pcPlaced = [];
				}
			});
		} else {
			pcRight = null;
			pcWrong = value;
			pcFeedback = 'wrong';
			pcMisses += 1;
			pcTimers.later(WRONG_MS, () => {
				pcFeedback = null;
				pcWrong = null;
			});
		}
	}

	// ── C — Fruit truck loading dock (tap → seat load + puffs + bump) ───────
	let trBoard = $state(0);
	let trPips = $state<boolean[]>([false, false, false]);
	let trDone = $state(false);
	let trPlaced = $state<string[]>([]);
	let trFeedback = $state<'correct' | 'wrong' | null>(null);
	let trWrong = $state<number | null>(null);
	let trRight = $state<number | null>(null);
	let trMisses = $state(0);
	let trBump = $state(false);
	let trBumpId = 0;
	const trCurrent = $derived(DEMO_BOARDS[trBoard] ?? DEMO_BOARDS[0]);
	const trReady = $derived(trPlaced.length >= trCurrent.total);
	const trHelper = $derived(
		trReady
			? 'All loaded! Tap the number sign for how many altogether.'
			: trPlaced.length === 0
				? 'Tap a fruit to load it onto the next seat of the truck.'
				: `${trPlaced.length} loaded — tap the next fruit!`
	);

	function trStart(): void {
		trTimers.clear();
		trBoard = 0;
		trPips = [false, false, false];
		trDone = false;
		trPlaced = [];
		trFeedback = null;
		trWrong = null;
		trRight = null;
		trMisses = 0;
		trBump = false;
		trBumpId = 0;
	}
	function trRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? trCurrent.left : trCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!trPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function trCount(token: string): void {
		if (trDone || trFeedback !== null || trReady || trPlaced.includes(token)) return;
		trPlaced = [...trPlaced, token];
		if (!prefersReduced()) {
			trBump = true;
			const id = ++trBumpId;
			trTimers.later(220, () => {
				if (trBumpId === id) trBump = false;
			});
		}
	}
	function trAnswer(value: number): void {
		if (trDone || trFeedback !== null || !trReady) return;
		if (value === trCurrent.total) {
			trWrong = null;
			trRight = value;
			trFeedback = 'correct';
			trTimers.later(ADVANCE_MS, () => {
				trPips = trPips.map((done, index) => (index === trBoard ? true : done));
				trFeedback = null;
				trRight = null;
				if (trBoard + 1 >= DEMO_BOARDS.length) {
					trDone = true;
				} else {
					trTimers.clear();
					trBoard += 1;
					trPlaced = [];
					trBump = false;
				}
			});
		} else {
			trRight = null;
			trWrong = value;
			trFeedback = 'wrong';
			trMisses += 1;
			trTimers.later(WRONG_MS, () => {
				trFeedback = null;
				trWrong = null;
			});
		}
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') stStart();
			else if (key === 'B') pcStart();
			else trStart();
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
		if (iteration === 'A') stStart();
		else if (iteration === 'B') pcStart();
		else trStart();
	}
	onDestroy(() => {
		stTimers.clear();
		pcTimers.clear();
		trTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: stDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${stBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: stDone ? '—' : `${stCurrent.left} + ${stCurrent.right}`,
				progressLabel: 'Counted',
				progress: stDone ? '—' : `${stPlaced.length} / ${stCurrent.total}`,
				choice: stRight !== null ? String(stRight) : stWrong !== null ? String(stWrong) : '—',
				result: stDone ? 'done' : (stFeedback ?? 'idle'),
				misses: stMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: pcDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${pcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: pcDone ? '—' : `${pcCurrent.left} + ${pcCurrent.right}`,
				progressLabel: 'Counted',
				progress: pcDone ? '—' : `${pcPlaced.length} / ${pcCurrent.total}`,
				choice: pcRight !== null ? String(pcRight) : pcWrong !== null ? String(pcWrong) : '—',
				result: pcDone ? 'done' : (pcFeedback ?? 'idle'),
				misses: pcMisses
			};
		}
		return {
			board: trDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${trBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: trDone ? '—' : `${trCurrent.left} + ${trCurrent.right}`,
			progressLabel: 'Counted',
			progress: trDone ? '—' : `${trPlaced.length} / ${trCurrent.total}`,
			choice: trRight !== null ? String(trRight) : trWrong !== null ? String(trWrong) : '—',
			result: trDone ? 'done' : (trFeedback ?? 'idle'),
			misses: trMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Add the fruit redesign round 2 (Fruit count strip iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">
			Prototype · round 2 (Fruit count strip iterations) · not shipped
		</span>
		<h1>Add the fruit — Fruit count strip iterations</h1>
		<p>
			Learning goal: <strong>{m.adding_desc()}</strong> The chosen mechanic is
			<strong>C — Fruit count strip</strong>: count every fruit onto the numbered strip, then tap
			the number for how many altogether. This round iterates the interaction + sticker/UI over the
			same four demo boards that mirror the level ladder — Board 1 Level 1 / apple / 1 + 3 = 4
			(options 2, 4, 3), Board 2 Level 4 / banana / 2 + 4 = 6 (options 6, 3, 5), Board 3 Level 7 /
			lemon / 4 + 5 = 9 (options 8, 9, 7), Board 4 Level 10 / watermelon / 4 + 6 = 10 (options 9,
			10, 8) — using the prompt <code>adding_name</code> ({m.adding_name()}), hint
			<code>adding_hint_count</code>
			({m.adding_hint_count()}), <code>correctTap</code> ({m.correctTap()}) and
			<code>tryAgain</code>
			({m.tryAgain()}), all with the 10 approved shared realistic <code>fruit.*</code> stickers (no
			new art keys). <strong>A Sunny market stall</strong> refines the chosen stall with bunting
			flags and a potted plant: drag a fruit from a crate onto the strip (a cream ghost fruit
			follows the pointer, the strip glows honey and the next slot pulses) or just tap it — the
			realistic fruit flies in an arc into the next numbered slot, lands with a pop, and the number
			tiles unlock once every fruit is counted. <strong>B Picnic blanket count-along</strong> moves
			the counting strip onto a sunlit gingham picnic blanket as stitched cream spots pinned with
			wooden pegs: tap a fruit and it hops onto the next spot, while a honey tally badge beside the
			strip pops the running count (1, 2, 3…) with each hop and the helper counts along — then tap
			the number tag.
			<strong>C Fruit truck loading dock</strong> turns the strip into the delivery truck's flatbed:
			tap a fruit and it drops into the next numbered seat on the truck bed with dust puffs and a
			springy truck bump, the headlight glows once everything is loaded, and you tap the number sign
			on the dock. Wrong tiles wobble coral with <code>tryAgain</code> “Try again!” and a 900 ms
			lock (no fail state, misses counted); right tiles hop green with 6 sparks,
			<code>correctTap</code>
			“Yes!”, a filled honey pip after the 1040 ms hold, and advance; done screens have Confetti, realistic
			apple + watermelon win art, 3 honey stars and Play again. All three reuse the 10 shared realistic
			fruits. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Fruit count strip iterations">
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
				{#if stDone}
					<div class="proto-done">
						<Confetti />
						<div class="st-win-art" aria-hidden="true">
							<span class="st-win-cue"><FruitArt fruit="apple" /></span>
							<span class="st-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="st-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={stStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {stBoard + 1} of {TOTAL_DEMO_BOARDS} · {stCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="st-helper" class:good={stReady}>{stHelper}</p>
					<div class="st-pips" aria-hidden="true">
						{#each stPips as done, index (index)}
							<span class="st-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="st-stage" data-feedback={stFeedback ?? ''} data-board={stBoard + 1}>
						<span class="st-wall" aria-hidden="true"></span>
						<span class="st-awning" aria-hidden="true"></span>
						<span class="st-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="st-counter" aria-hidden="true"></span>
						<span class="st-plant" aria-hidden="true">
							<i class="st-pot"></i>
							<i class="st-leaf l1"></i><i class="st-leaf l2"></i><i class="st-leaf l3"></i>
						</span>
						<div class="st-strip-wrap" style={`--n:${stCurrent.maxTotal}`}>
							<div
								class="st-strip"
								class:hot={stDragActive && stHoverStrip}
								class:good={stFeedback === 'correct'}
								aria-hidden="true"
							>
								{#each Array.from({ length: stCurrent.maxTotal }, (_, i) => i) as i (i)}
									{@const token = stPlaced[i]}
									<span
										class="st-slot"
										class:filled={!!token && stLanded.includes(token)}
										class:waiting={!!token && !stLanded.includes(token)}
										class:next={!token && i === stPlaced.length && !stReady}
										data-slot={i + 1}
									>
										<span class="st-slot-num">{i + 1}</span>
										{#if token && stLanded.includes(token)}
											<span class="st-slot-fruit"><FruitArt fruit={stCurrent.fruit} {i} /></span>
										{/if}
									</span>
								{/each}
							</div>
							{#if stFeedback === 'correct' && stRight !== null}
								<span class="st-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="st-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<div class="st-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="st-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? stCurrent.left : stCurrent.right}
								<div class="st-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !stPlaced.includes(token)}
											<button
												class="st-fruit"
												class:dim={stDragActive && stDragToken === token}
												data-token={token}
												type="button"
												disabled={stReady || stFeedback !== null}
												aria-label="Count this fruit"
												onclick={(event) => stFruitTap(token, event)}
												onpointerdown={(event) => stFruitDown(token, event)}
											>
												<FruitArt fruit={stCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if stRemaining(side) === 0}
										<span class="st-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="st-tiles" role="group" aria-label="Choose the total">
							{#each stCurrent.options as option (option)}
								<button
									class="st-tile"
									class:good={stFeedback === 'correct' && stRight === option}
									class:wrong={stFeedback === 'wrong' && stWrong === option}
									data-value={option}
									type="button"
									disabled={!stReady || stFeedback !== null}
									aria-label={String(option)}
									onclick={() => stAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={stFeedback === 'correct'}
						class:retry={stFeedback === 'wrong'}
						data-feedback={stFeedback ?? ''}
						aria-live="polite"
					>
						{#if stFeedback === 'correct'}{m.correctTap()}{:else if stFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if pcDone}
					<div class="proto-done">
						<Confetti />
						<div class="pc-win-art" aria-hidden="true">
							<span class="pc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="pc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {pcBoard + 1} of {TOTAL_DEMO_BOARDS} · {pcCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="pc-helper" class:good={pcReady} class:count={pcPlaced.length > 0 && !pcReady}>
						{pcHelper}
					</p>
					<div class="pc-pips" aria-hidden="true">
						{#each pcPips as done, index (index)}
							<span class="pc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pc-stage" data-feedback={pcFeedback ?? ''} data-board={pcBoard + 1}>
						<span class="pc-sky" aria-hidden="true"></span>
						<span class="pc-sun" aria-hidden="true"></span>
						<span class="pc-cloud c1" aria-hidden="true"></span>
						<span class="pc-cloud c2" aria-hidden="true"></span>
						<span class="pc-hill" aria-hidden="true"></span>
						<span class="pc-blanket" aria-hidden="true"></span>
						<div class="pc-trays">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="pc-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? pcCurrent.left : pcCurrent.right}
								<div class="pc-tray" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !pcPlaced.includes(token)}
											<button
												class="pc-fruit"
												data-token={token}
												type="button"
												disabled={pcReady || pcFeedback !== null}
												aria-label="Count this fruit"
												onclick={() => pcCount(token)}
											>
												<FruitArt fruit={pcCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if pcRemaining(side) === 0}
										<span class="pc-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="pc-strip-row" style={`--n:${pcCurrent.maxTotal}`}>
							<div class="pc-strip" class:good={pcFeedback === 'correct'} aria-hidden="true">
								{#each Array.from({ length: pcCurrent.maxTotal }, (_, i) => i) as i (i)}
									{@const token = pcPlaced[i]}
									<span
										class="pc-slot"
										class:filled={!!token}
										class:latest={!!token && i === pcPlaced.length - 1 && pcFeedback === null}
										class:next={!token && i === pcPlaced.length && !pcReady}
										data-slot={i + 1}
									>
										<i class="pc-peg"></i>
										<span class="pc-slot-num">{i + 1}</span>
										{#if token}
											<span class="pc-slot-fruit"><FruitArt fruit={pcCurrent.fruit} {i} /></span>
										{/if}
									</span>
								{/each}
								{#if pcFeedback === 'correct' && pcRight !== null}
									<span class="pc-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="pc-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<span class="pc-tally" class:good={pcReady} aria-hidden="true">
								<span class="pc-tally-label">counted</span>
								{#key pcPlaced.length}
									<span class="pc-tally-num">{pcPlaced.length}</span>
								{/key}
							</span>
						</div>
						<div class="pc-tags" role="group" aria-label="Choose the total">
							{#each pcCurrent.options as option (option)}
								<button
									class="pc-tag"
									class:good={pcFeedback === 'correct' && pcRight === option}
									class:wrong={pcFeedback === 'wrong' && pcWrong === option}
									data-value={option}
									type="button"
									disabled={!pcReady || pcFeedback !== null}
									aria-label={String(option)}
									onclick={() => pcAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={pcFeedback === 'correct'}
						class:retry={pcFeedback === 'wrong'}
						data-feedback={pcFeedback ?? ''}
						aria-live="polite"
					>
						{#if pcFeedback === 'correct'}{m.correctTap()}{:else if pcFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if trDone}
					<div class="proto-done">
						<Confetti />
						<div class="tr-win-art" aria-hidden="true">
							<span class="tr-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tr-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="tr-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={trStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {trBoard + 1} of {TOTAL_DEMO_BOARDS} · {trCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="tr-helper" class:good={trReady}>{trHelper}</p>
					<div class="tr-pips" aria-hidden="true">
						{#each trPips as done, index (index)}
							<span class="tr-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tr-stage" data-feedback={trFeedback ?? ''} data-board={trBoard + 1}>
						<span class="tr-sky" aria-hidden="true"></span>
						<span class="tr-sun" aria-hidden="true"></span>
						<span class="tr-cloud c1" aria-hidden="true"></span>
						<span class="tr-cloud c2" aria-hidden="true"></span>
						<span class="tr-hill" aria-hidden="true"></span>
						<span class="tr-dock" aria-hidden="true"></span>
						<div
							class="tr-truck"
							class:bump={trBump}
							class:good={trFeedback === 'correct' && trRight !== null}
							style={`--n:${trCurrent.maxTotal}`}
							aria-hidden="true"
						>
							<div class="tr-bed">
								<div class="tr-seats">
									{#each Array.from({ length: trCurrent.maxTotal }, (_, i) => i) as i (i)}
										{@const token = trPlaced[i]}
										<span
											class="tr-seat"
											class:filled={!!token}
											class:latest={!!token && i === trPlaced.length - 1 && trFeedback === null}
											class:next={!token && i === trPlaced.length && !trReady}
											data-slot={i + 1}
										>
											<span class="tr-seat-num">{i + 1}</span>
											{#if token}
												<span class="tr-seat-fruit"><FruitArt fruit={trCurrent.fruit} {i} /></span>
												<i class="tr-puff p1"></i>
												<i class="tr-puff p2"></i>
											{/if}
										</span>
									{/each}
								</div>
								<i class="tr-wheel w1"></i>
								<i class="tr-wheel w2"></i>
							</div>
							<div class="tr-cab">
								<span class="tr-cab-roof"></span>
								<span class="tr-cab-body"></span>
								<span class="tr-cab-window"></span>
								<span class="tr-cab-stripe"></span>
								<span
									class="tr-headlight"
									class:lit={trReady || (trFeedback === 'correct' && trRight !== null)}
								></span>
								<i class="tr-wheel wc"></i>
							</div>
							{#if trFeedback === 'correct' && trRight !== null}
								<span class="tr-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="tr-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
								<span class="tr-exhaust" aria-hidden="true"><i></i><i></i><i></i></span>
							{/if}
						</div>
						<div class="tr-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="tr-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? trCurrent.left : trCurrent.right}
								<div class="tr-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !trPlaced.includes(token)}
											<button
												class="tr-fruit"
												data-token={token}
												type="button"
												disabled={trReady || trFeedback !== null}
												aria-label="Count this fruit"
												onclick={() => trCount(token)}
											>
												<FruitArt fruit={trCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if trRemaining(side) === 0}
										<span class="tr-empty" aria-hidden="true">loaded!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="tr-tiles" role="group" aria-label="Choose the total">
							{#each trCurrent.options as option (option)}
								<button
									class="tr-tile"
									class:good={trFeedback === 'correct' && trRight === option}
									class:wrong={trFeedback === 'wrong' && trWrong === option}
									data-value={option}
									type="button"
									disabled={!trReady || trFeedback !== null}
									aria-label={String(option)}
									onclick={() => trAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={trFeedback === 'correct'}
						class:retry={trFeedback === 'wrong'}
						data-feedback={trFeedback ?? ''}
						aria-live="polite"
					>
						{#if trFeedback === 'correct'}{m.correctTap()}{:else if trFeedback === 'wrong'}{m.tryAgain()}{/if}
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

{#if iteration === 'A' && stGhost && stDragActive && stDragToken && !stDone}
	<span class="st-ghost" style={`left:${stGhost.x}px; top:${stGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={stCurrent.fruit} i={0} />
	</span>
{/if}

{#each stFlies as fly (fly.id)}
	<span
		class="st-fly"
		style={`left:${fly.left}px; top:${fly.top}px; --mx:${fly.mx}px; --my:${fly.my}px; --dx:${fly.dx}px; --dy:${fly.dy}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={stCurrent.fruit} i={0} />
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
	onpointermove={stPointerMove}
	onpointerup={stPointerUp}
	onpointercancel={stPointerCancel}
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

	.st-win-art,
	.pc-win-art,
	.tr-win-art {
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

	.st-win-cue,
	.pc-win-cue,
	.tr-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.st-win-cue :global(svg),
	.pc-win-cue :global(svg),
	.tr-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-win-stars,
	.pc-win-stars,
	.tr-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.st-win-stars span:nth-child(2),
	.pc-win-stars span:nth-child(2),
	.tr-win-stars span:nth-child(2) {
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
	.st-pips,
	.pc-pips,
	.tr-pips {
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

	.st-pip,
	.pc-pip,
	.tr-pip {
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

	.st-pip.full,
	.pc-pip.full,
	.tr-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.st-pip.full::before,
	.pc-pip.full::before,
	.tr-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 900;
	}

	.st-helper,
	.pc-helper,
	.tr-helper {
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

	.st-helper.good,
	.pc-helper.good,
	.tr-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		border-style: solid;
		color: #2d6b32;
	}

	.pc-helper.count {
		background: #fff3d6;
		border-color: #f5a623;
		border-style: solid;
		color: #a56612;
	}

	.st-burst,
	.pc-burst,
	.tr-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.st-spark,
	.pc-spark,
	.tr-spark {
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

	.st-spark:nth-child(even),
	.pc-spark:nth-child(even),
	.tr-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.st-spark:nth-child(3n),
	.pc-spark:nth-child(3n),
	.tr-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── Shared number tiles (A .st-tile, B .pc-tag, C .tr-tile) ───────────── */
	.st-tile,
	.pc-tag,
	.tr-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 3.95rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: linear-gradient(180deg, #fffdf7, #fff3da);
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

	.st-tile:disabled,
	.pc-tag:disabled,
	.tr-tile:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.st-tile:not(:disabled):hover,
	.pc-tag:not(:disabled):hover,
	.tr-tile:not(:disabled):hover {
		transform: translateY(-0.18rem);
	}

	.st-tile:focus-visible,
	.pc-tag:focus-visible,
	.tr-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.st-tile.good,
	.pc-tag.good,
	.tr-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.34),
			0 0.26rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.st-tile.wrong,
	.pc-tag.wrong,
	.tr-tile.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: ad-shake 420ms ease;
	}

	/* ── A — Sunny market stall ────────────────────────────────────────────── */
	.st-stage {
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

	.st-wall {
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

	.st-awning {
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

	.st-awning::after {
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

	.st-bunting {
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

	.st-bunting i {
		display: block;
		width: 1rem;
		height: 0.85rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f4a3a3;
		transform-origin: top center;
		animation: st-flag-sway 2.6s ease-in-out infinite;
	}

	.st-bunting i:nth-child(2) {
		background: #ffd66e;
		animation-delay: 0.3s;
	}

	.st-bunting i:nth-child(3) {
		background: #7fd0d8;
		animation-delay: 0.6s;
	}

	.st-bunting i:nth-child(4) {
		background: #9bd88a;
		animation-delay: 0.9s;
	}

	.st-bunting i:nth-child(5) {
		background: #ffd66e;
		animation-delay: 1.2s;
	}

	.st-bunting i:nth-child(6) {
		background: #f4a3a3;
		animation-delay: 1.5s;
	}

	.st-bunting i:nth-child(7) {
		background: #7fd0d8;
		animation-delay: 1.8s;
	}

	.st-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 31%;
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

	.st-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 0.7rem;
		width: 2.9rem;
		height: 3.6rem;
		pointer-events: none;
		z-index: 2;
	}

	.st-pot {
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

	.st-leaf {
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

	.st-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.st-leaf.l2 {
		height: 2.15rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.st-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.st-strip-wrap {
		position: relative;
		z-index: 3;
		width: min(100%, calc(var(--n) * 4.2rem + (var(--n) - 1) * 0.22rem));
		margin-top: 4.7rem;
	}

	.st-strip {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.22rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.8rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
		transition:
			box-shadow 170ms ease,
			border-color 170ms ease;
	}

	.st-strip.hot {
		border-color: #f5a623;
		box-shadow:
			inset 0 0 0 2px #fff6dc,
			0 0 0 0.3rem rgba(245, 166, 35, 0.38),
			0 0.3rem 0 #a06a36,
			0 0 1.1rem rgba(245, 166, 35, 0.55);
	}

	.st-strip.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px #eef9ea,
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.3rem 0 #4f9f4a;
		animation: st-strip-ok 460ms ease;
	}

	.st-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.85rem;
		border-radius: 0.55rem;
		border: 2px dashed #d9b889;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.st-slot-num {
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.st-slot.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		animation: st-next-pulse 1.35s ease-in-out infinite;
	}

	.st-strip.hot .st-slot.next {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.4),
			inset 0 0 0.5rem rgba(245, 166, 35, 0.22);
		animation: none;
	}

	.st-slot.waiting {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.32);
		animation: st-wait-pulse 0.55s ease-in-out infinite;
	}

	.st-slot.waiting .st-slot-num {
		color: #a56612;
	}

	.st-slot.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.st-slot.filled .st-slot-num {
		color: #7a4a12;
	}

	.st-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
	}

	.st-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.st-slot.filled .st-slot-fruit {
		animation: st-drop 320ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.st-burst {
		left: 50%;
		top: 50%;
	}

	.st-crates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 1.05rem;
		width: 100%;
	}

	.st-plus,
	.pc-plus,
	.tr-plus {
		font-size: 1.8rem;
		font-weight: 800;
		color: #e4574f;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.st-crate,
	.tr-crate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: min(10.4rem, 41%);
		min-height: 5.3rem;
		padding: 0.4rem 0.35rem 0.48rem;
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

	.st-fruit,
	.pc-fruit,
	.tr-fruit {
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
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

	.st-fruit:hover:not(:disabled),
	.pc-fruit:hover:not(:disabled),
	.tr-fruit:hover:not(:disabled) {
		transform: translateY(-0.18rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.st-fruit:focus-visible,
	.pc-fruit:focus-visible,
	.tr-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.st-fruit:disabled,
	.pc-fruit:disabled,
	.tr-fruit:disabled {
		cursor: default;
	}

	.st-fruit.dim {
		opacity: 0.3;
		transform: scale(0.9);
	}

	.st-fruit :global(svg),
	.pc-fruit :global(svg),
	.tr-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.st-empty,
	.pc-empty,
	.tr-empty {
		font-size: 0.7rem;
		font-weight: 800;
		color: #fff7e6;
		opacity: 0.85;
		text-shadow: 0 0.06rem 0 rgba(90, 55, 20, 0.3);
	}

	.st-tiles,
	.tr-tiles {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding: 0.55rem 0 0.35rem;
	}

	.st-tile,
	.tr-tile {
		border-color: #b9803f;
		background: linear-gradient(180deg, #fff8ea, #ffe8c2);
	}

	.st-fly {
		position: fixed;
		z-index: 96;
		width: 3rem;
		height: 3rem;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: st-fly 320ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
		will-change: transform;
	}

	.st-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(60, 45, 20, 0.28));
	}

	.st-ghost {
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

	.st-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── B — Picnic blanket count-along ────────────────────────────────────── */
	.pc-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.85rem 0.7rem;
		border-radius: 1.35rem;
		border: 1px solid #cfe6c0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff4ff;
	}

	.pc-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #b9e6fb 0%, #ddf4ff 62%, #eefbff 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pc-sun,
	.tr-sun {
		position: absolute;
		right: 2rem;
		top: 1.1rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff7c9 0 28%, #ffd45c 72%, #f7b93c 100%);
		box-shadow:
			0 0 0 0.46rem rgba(255, 220, 110, 0.28),
			0 0 1rem rgba(255, 211, 92, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.pc-cloud,
	.tr-cloud {
		position: absolute;
		display: block;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem -0.42rem 0 -0.1rem #ffffff,
			2rem 0.05rem 0 -0.24rem #ffffff;
		opacity: 0.95;
		animation: ad-cloud-drift 6s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.pc-cloud.c1,
	.tr-cloud.c1 {
		left: 2.2rem;
		top: 1.5rem;
		width: 2.3rem;
	}

	.pc-cloud.c2,
	.tr-cloud.c2 {
		right: 6.6rem;
		top: 3.5rem;
		width: 1.8rem;
		height: 0.88rem;
		animation-delay: 1.5s;
	}

	.pc-hill {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: 0;
		height: 56%;
		border-radius: 50% 50% 0 0 / 24% 24% 0 0;
		background: linear-gradient(180deg, #a9dd8b 0%, #7cc86c 55%, #63b45b 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pc-blanket {
		position: absolute;
		left: 50%;
		top: 4.2rem;
		bottom: 0.7rem;
		width: min(37rem, 95%);
		transform: translateX(-50%) rotate(-1deg);
		border-radius: 1.2rem;
		border: 3px solid rgba(228, 87, 79, 0.35);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.24) 0 1.35rem,
				transparent 1.35rem 2.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.24) 0 1.35rem,
				transparent 1.35rem 2.7rem
			),
			#fff7ea;
		box-shadow: 0 0.35rem 0.9rem rgba(60, 40, 20, 0.2);
		pointer-events: none;
		z-index: 1;
	}

	.pc-trays {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 4.6rem;
	}

	.pc-tray {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.08rem;
		min-width: 3.7rem;
		min-height: 5rem;
		max-width: 9.4rem;
		padding: 0.38rem 0.48rem 0.45rem;
		box-sizing: border-box;
		border-radius: 1rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.26) 0 0.2rem,
				transparent 0.2rem 0.66rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.18rem,
				transparent 0.18rem 0.56rem
			),
			linear-gradient(180deg, #f3d3a1, #dfa968);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 242, 215, 0.55),
			0 0.26rem 0 rgba(120, 75, 30, 0.24),
			0 0.4rem 0.7rem rgba(60, 40, 20, 0.18);
	}

	.pc-fruit {
		width: 2.1rem;
		height: 2.1rem;
	}

	.pc-fruit:hover:not(:disabled) {
		background: rgba(255, 253, 247, 0.45);
	}

	.pc-strip-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		width: min(100%, calc(var(--n) * 3.05rem + (var(--n) - 1) * 0.26rem + 3.3rem));
		margin-top: 1.15rem;
	}

	.pc-strip {
		position: relative;
		flex: 1;
		min-width: 0;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.26rem;
		padding: 0.5rem 0.45rem 0.42rem;
		border-radius: 0.9rem;
		border: 2px dashed #d9b889;
		background: #fffaf0;
		box-shadow: 0 0.22rem 0.6rem rgba(90, 55, 20, 0.16);
		box-sizing: border-box;
	}

	.pc-strip.good {
		border-color: #6fbf73;
		background: #f4fbf0;
		box-shadow:
			0 0 0 0.22rem rgba(111, 191, 115, 0.3),
			0 0.22rem 0.6rem rgba(90, 55, 20, 0.16);
		animation: pc-strip-wave 460ms ease;
	}

	.pc-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.35rem;
		border-radius: 0.55rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.pc-peg {
		position: absolute;
		top: -0.42rem;
		left: 50%;
		width: 0.32rem;
		height: 0.74rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 0.14rem;
		border: 1px solid #a66f38;
		background: linear-gradient(180deg, #e8b06c, #c98f4e);
		box-sizing: border-box;
		z-index: 2;
	}

	.pc-slot-num {
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.pc-slot.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		animation: pc-next-pulse 1.3s ease-in-out infinite;
	}

	.pc-slot.filled {
		border-color: #e0ac3e;
		border-style: solid;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.pc-slot.filled .pc-slot-num {
		color: #7a4a12;
	}

	.pc-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.8rem;
		height: 1.8rem;
	}

	.pc-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pc-slot.latest .pc-slot-fruit {
		animation: pc-hop 360ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.pc-slot.latest .pc-peg {
		animation: pc-peg-jiggle 360ms ease;
	}

	.pc-burst {
		left: 50%;
		top: 50%;
	}

	.pc-tally {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		border: 2.5px solid #e0ac3e;
		background: radial-gradient(circle at 40% 32%, #fff1bf 0 24%, #ffd66e 62%, #f5b73c 100%);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.6),
			0 0.2rem 0 rgba(120, 70, 15, 0.26);
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease;
	}

	.pc-tally.good {
		border-color: #6fbf73;
		background: radial-gradient(circle at 40% 32%, #f2fcef 0 24%, #cdeec6 62%, #a7dca0 100%);
	}

	.pc-tally-label {
		font-size: 0.38rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #7a4a12;
		line-height: 1;
	}

	.pc-tally.good .pc-tally-label {
		color: #2d6b32;
	}

	.pc-tally-num {
		font-size: 1.28rem;
		font-weight: 800;
		line-height: 1.02;
		color: #5a3520;
	}

	.pc-tally.good .pc-tally-num {
		color: #2d6b32;
	}

	.pc-tally-num {
		animation: pc-tally-pop 260ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.pc-tags {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: auto;
		padding: 0.5rem 0 0.35rem;
	}

	/* ── C — Fruit truck loading dock ──────────────────────────────────────── */
	.tr-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.85rem 0.7rem;
		border-radius: 1.35rem;
		border: 1px solid #cfe6c0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff4ff;
	}

	.tr-sky {
		position: absolute;
		inset: 0 0 40% 0;
		background: linear-gradient(180deg, #b9e6fb 0%, #ddf4ff 62%, #eefbff 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tr-hill {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: 0;
		height: 56%;
		border-radius: 50% 50% 0 0 / 24% 24% 0 0;
		background: linear-gradient(180deg, #a9dd8b 0%, #7cc86c 55%, #63b45b 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tr-dock {
		position: absolute;
		left: -2%;
		right: -2%;
		bottom: 0;
		height: 31%;
		border-radius: 0.8rem 0.8rem 0 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.16) 0 0.14rem,
				transparent 0.14rem 4rem
			),
			linear-gradient(180deg, #f1d5a8, #dfb87e);
		box-shadow:
			inset 0 0.2rem 0 #fff1d4,
			0 -0.2rem 0.5rem rgba(50, 70, 40, 0.16);
		pointer-events: none;
		z-index: 1;
	}

	.tr-truck {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: min(100%, calc(var(--n) * 3.05rem + 6.4rem));
		margin-top: 3.7rem;
	}

	.tr-truck.bump {
		animation: tr-truck-bump 220ms ease;
	}

	.tr-truck.good {
		animation: tr-truck-cheer 520ms cubic-bezier(0.3, 1.3, 0.55, 1);
	}

	.tr-bed {
		position: relative;
		flex: 1;
		min-width: 0;
		padding: 0 0.3rem 1.55rem 0;
	}

	.tr-seats {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.22rem;
		padding: 0.34rem 0.3rem 0.38rem;
		border-radius: 0.6rem 0.4rem 0.4rem 0.6rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.16) 0 0.14rem, transparent 0.14rem 2rem),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
	}

	.tr-seat {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		height: 3.5rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b889;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.tr-seat-num {
		font-size: 0.7rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.tr-seat.next {
		border-color: #e0ac3e;
		background: #fff7e6;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		animation: tr-seat-next 1.3s ease-in-out infinite;
	}

	.tr-seat.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.08rem 0 #ffffff;
	}

	.tr-seat.filled .tr-seat-num {
		color: #7a4a12;
	}

	.tr-seat-fruit {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
	}

	.tr-seat-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-seat.latest .tr-seat-fruit {
		animation: tr-load 320ms cubic-bezier(0.3, 1.45, 0.55, 1) both;
	}

	.tr-puff {
		position: absolute;
		bottom: 0.12rem;
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: rgba(255, 247, 230, 0.95);
		border: 1px solid rgba(201, 143, 78, 0.4);
		opacity: 0;
		pointer-events: none;
		z-index: 4;
	}

	.tr-puff.p1 {
		left: 0.4rem;
		animation: tr-puff 380ms ease-out both;
	}

	.tr-puff.p2 {
		right: 0.4rem;
		animation: tr-puff 420ms 40ms ease-out both;
	}

	.tr-wheel {
		position: absolute;
		bottom: 0;
		display: block;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		border: 2.5px solid #4a342e;
		background: radial-gradient(circle, #fff3d6 0 24%, #c88f4e 26% 56%, #96602c 58% 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 4;
	}

	.tr-bed .tr-wheel.w1 {
		left: 14%;
	}

	.tr-bed .tr-wheel.w2 {
		right: 12%;
	}

	.tr-cab {
		position: relative;
		flex: none;
		width: 5.3rem;
		height: 6.4rem;
		margin-left: 0.28rem;
	}

	.tr-cab-body {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.15rem;
		top: 0.75rem;
		display: block;
		border-radius: 0.5rem 1.15rem 0.5rem 0.55rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #9fe3e8, #57b7c2);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0.24rem 0 rgba(45, 105, 115, 0.3);
		box-sizing: border-box;
	}

	.tr-cab-roof {
		position: absolute;
		left: 0.32rem;
		right: 1.35rem;
		top: 0.1rem;
		height: 1.1rem;
		display: block;
		border-radius: 0.8rem 0.9rem 0.2rem 0.2rem;
		border: 3px solid #3f8f9a;
		border-bottom: 0;
		background: #7fd0d8;
		box-sizing: border-box;
	}

	.tr-cab-window {
		position: absolute;
		left: 0.55rem;
		top: 1.15rem;
		width: 2.4rem;
		height: 1.85rem;
		display: block;
		border-radius: 0.45rem;
		border: 2.5px solid #3f8f9a;
		background: linear-gradient(180deg, #d6f2ff, #eefaff 60%, #dff6ff);
		box-shadow: inset 0 0.1rem 0 #ffffff;
		box-sizing: border-box;
		z-index: 2;
	}

	.tr-cab-stripe {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.35rem;
		height: 0.55rem;
		display: block;
		border-top: 2px solid #3f8f9a;
		border-bottom: 2px solid #3f8f9a;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.7rem, #fff7ea 0.7rem 1.4rem);
		opacity: 0.92;
		z-index: 2;
	}

	.tr-headlight {
		position: absolute;
		right: 0.15rem;
		bottom: 1.9rem;
		display: block;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2px solid #c9982c;
		background: #ffe9a6;
		box-shadow: 0 0.08rem 0 rgba(90, 60, 10, 0.25);
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
		z-index: 3;
	}

	.tr-headlight.lit {
		background: #fff3a8;
		box-shadow:
			0 0 0 0.28rem rgba(255, 220, 110, 0.45),
			0 0 0.9rem rgba(255, 211, 92, 0.8);
	}

	.tr-cab .tr-wheel.wc {
		left: 0.35rem;
		bottom: 0;
		z-index: 4;
	}

	.tr-burst {
		left: 50%;
		top: 42%;
	}

	.tr-exhaust {
		position: absolute;
		left: -0.2rem;
		bottom: 0.9rem;
		display: flex;
		gap: 0.12rem;
		pointer-events: none;
		z-index: 5;
	}

	.tr-exhaust i {
		display: block;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0 1.5px rgba(180, 200, 210, 0.7);
		opacity: 0;
		animation: tr-toot 700ms ease-out both;
	}

	.tr-exhaust i:nth-child(2) {
		width: 0.46rem;
		height: 0.46rem;
		animation-delay: 130ms;
	}

	.tr-exhaust i:nth-child(3) {
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: 260ms;
	}

	.tr-crates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: 1.05rem;
		width: 100%;
	}

	.tr-crate {
		width: min(9.7rem, 41%);
		min-height: 5rem;
		padding: 0.34rem 0.3rem 0.42rem;
	}

	.tr-fruit {
		width: 2.15rem;
		height: 2.15rem;
	}

	.tr-tiles {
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

	@keyframes ad-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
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

	@keyframes st-flag-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	@keyframes st-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.4);
		}
	}

	@keyframes st-wait-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.32);
		}
		50% {
			box-shadow: 0 0 0 0.32rem rgba(245, 166, 35, 0.5);
		}
	}

	@keyframes st-drop {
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

	@keyframes st-strip-ok {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.22rem) rotate(-0.8deg);
		}
		65% {
			transform: translateY(-0.1rem) rotate(0.6deg);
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

	@keyframes pc-hop {
		0% {
			transform: translateY(-1rem) scale(0.6) rotate(-12deg);
			opacity: 0.3;
		}
		62% {
			transform: translateY(0.06rem) scale(1.08) rotate(3deg);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes pc-peg-jiggle {
		0%,
		100% {
			transform: translateX(-50%) rotate(-4deg);
		}
		40% {
			transform: translateX(-50%) rotate(10deg);
		}
		70% {
			transform: translateX(-50%) rotate(-9deg);
		}
	}

	@keyframes pc-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.42);
		}
	}

	@keyframes pc-tally-pop {
		0% {
			transform: scale(0.45);
			opacity: 0.5;
		}
		60% {
			transform: scale(1.22);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes pc-strip-wave {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.18rem) rotate(-0.6deg);
		}
		65% {
			transform: translateY(-0.08rem) rotate(0.5deg);
		}
	}

	@keyframes tr-truck-bump {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-0.12rem);
		}
	}

	@keyframes tr-truck-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.32rem) rotate(-1.2deg);
		}
		65% {
			transform: translateY(-0.16rem) rotate(0.8deg);
		}
	}

	@keyframes tr-load {
		0% {
			transform: translateY(-0.9rem) scale(0.5) rotate(-8deg);
			opacity: 0.3;
		}
		62% {
			transform: translateY(0.05rem) scale(1.08) rotate(2deg);
			opacity: 1;
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes tr-puff {
		0% {
			opacity: 0.9;
			transform: translate(0, 0) scale(0.4);
		}
		100% {
			opacity: 0;
			transform: translate(-0.5rem, -0.55rem) scale(1.15);
		}
	}

	@keyframes tr-toot {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.6);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(-1.3rem, -0.9rem) scale(1.25);
		}
	}

	@keyframes tr-seat-next {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.24);
		}
		50% {
			box-shadow: 0 0 0 0.3rem rgba(245, 166, 35, 0.44);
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
		min-width: 12.8rem;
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
		.st-helper,
		.pc-helper,
		.tr-helper {
			font-size: 0.74rem;
			padding: 0.2rem 0.55rem;
		}
		.st-tile,
		.pc-tag,
		.tr-tile {
			width: 3.6rem;
			height: 3.45rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}

		/* A mobile */
		.st-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.st-awning {
			height: 1.9rem;
		}
		.st-awning::after {
			height: 0.5rem;
		}
		.st-bunting {
			top: 2.32rem;
			padding: 0 1.1rem;
		}
		.st-bunting i {
			width: 0.78rem;
			height: 0.65rem;
		}
		.st-plant {
			left: 0.4rem;
			bottom: 0.35rem;
			transform: scale(0.74);
			transform-origin: bottom left;
		}
		.st-strip-wrap {
			margin-top: 3.55rem;
			width: min(100%, calc(var(--n) * 2.7rem + (var(--n) - 1) * 0.14rem));
		}
		.st-strip {
			gap: 0.14rem;
			padding: 0.3rem;
			border-width: 2.5px;
		}
		.st-slot {
			height: 2.9rem;
			border-radius: 0.42rem;
		}
		.st-slot-num {
			font-size: 0.56rem;
		}
		.st-slot-fruit {
			width: 1.42rem;
			height: 1.42rem;
		}
		.st-crates {
			gap: 0.45rem;
			margin-top: 0.8rem;
		}
		.st-crate,
		.tr-crate {
			width: min(8.6rem, 43%);
			min-height: 4.8rem;
			padding: 0.3rem 0.22rem 0.4rem;
			border-width: 2.5px;
		}
		.st-fruit,
		.tr-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.st-plus,
		.tr-plus {
			font-size: 1.45rem;
		}
		.st-tiles,
		.tr-tiles {
			gap: 0.55rem;
			padding: 0.35rem 0 0.25rem;
		}
		.st-ghost {
			width: 3.4rem;
			height: 3.4rem;
			padding: 0.34rem;
		}

		/* B mobile */
		.pc-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.pc-sun,
		.tr-sun {
			right: 1.1rem;
			top: 0.9rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.pc-cloud.c1,
		.tr-cloud.c1 {
			left: 1rem;
			top: 1.1rem;
			width: 1.75rem;
			height: 0.88rem;
		}
		.pc-cloud.c2,
		.tr-cloud.c2 {
			right: 3.9rem;
			top: 2.8rem;
			width: 1.4rem;
			height: 0.74rem;
		}
		.pc-blanket {
			top: 3.7rem;
			bottom: 0.55rem;
		}
		.pc-trays {
			margin-top: 3.85rem;
			gap: 0.55rem;
		}
		.pc-tray {
			min-width: 3.1rem;
			min-height: 4.2rem;
			max-width: 8rem;
			padding: 0.3rem 0.34rem 0.36rem;
			border-width: 2.5px;
		}
		.pc-fruit {
			width: 1.75rem;
			height: 1.75rem;
		}
		.pc-plus {
			font-size: 1.45rem;
		}
		.pc-strip-row {
			gap: 0.35rem;
			width: min(100%, calc(var(--n) * 2.7rem + (var(--n) - 1) * 0.16rem + 2.9rem));
			margin-top: 0.9rem;
		}
		.pc-strip {
			gap: 0.16rem;
			padding: 0.38rem 0.3rem 0.32rem;
			border-radius: 0.75rem;
		}
		.pc-slot {
			height: 2.95rem;
			border-radius: 0.45rem;
		}
		.pc-peg {
			width: 0.28rem;
			height: 0.62rem;
			top: -0.38rem;
		}
		.pc-slot-num {
			font-size: 0.52rem;
		}
		.pc-slot-fruit {
			width: 1.4rem;
			height: 1.4rem;
		}
		.pc-tally {
			width: 2.45rem;
			height: 2.45rem;
		}
		.pc-tally-num {
			font-size: 1.12rem;
		}
		.pc-tally-label {
			font-size: 0.34rem;
		}
		.pc-tags {
			gap: 0.55rem;
			padding: 0.4rem 0 0.3rem;
		}

		/* C mobile */
		.tr-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.tr-truck {
			margin-top: 2.9rem;
			width: min(100%, calc(var(--n) * 2.35rem + 4.6rem));
		}
		.tr-bed {
			padding: 0 0.2rem 1.25rem 0;
		}
		.tr-seats {
			gap: 0.14rem;
			padding: 0.26rem 0.18rem 0.3rem;
			border-width: 2.5px;
		}
		.tr-seat {
			height: 2.7rem;
			border-width: 1.5px;
			border-radius: 0.34rem;
		}
		.tr-seat-num {
			font-size: 0.5rem;
		}
		.tr-seat-fruit {
			width: 1.35rem;
			height: 1.35rem;
		}
		.tr-wheel {
			width: 1.35rem;
			height: 1.35rem;
			border-width: 2px;
		}
		.tr-cab {
			width: 3.8rem;
			height: 5.2rem;
			margin-left: 0.2rem;
		}
		.tr-cab-body {
			bottom: 0.95rem;
			top: 0.6rem;
			border-width: 2.5px;
			border-radius: 0.45rem 0.95rem 0.45rem 0.45rem;
		}
		.tr-cab-roof {
			left: 0.25rem;
			right: 1.05rem;
			top: 0.05rem;
			height: 0.95rem;
			border-width: 2.5px;
		}
		.tr-cab-window {
			left: 0.4rem;
			top: 0.9rem;
			width: 1.75rem;
			height: 1.4rem;
			border-width: 2px;
			border-radius: 0.35rem;
		}
		.tr-cab-stripe {
			bottom: 1.15rem;
			height: 0.42rem;
		}
		.tr-headlight {
			right: 0.08rem;
			bottom: 1.55rem;
			width: 0.58rem;
			height: 0.58rem;
		}
		.tr-cab .tr-wheel.wc {
			left: 0.18rem;
		}
		.tr-crates {
			gap: 0.45rem;
			margin-top: 0.8rem;
		}
		.tr-tiles {
			padding: 0.35rem 0 0.25rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.st-pip,
		.pc-pip,
		.tr-pip,
		.st-helper,
		.pc-helper,
		.tr-helper,
		.st-tile,
		.pc-tag,
		.tr-tile,
		.st-slot,
		.pc-slot,
		.tr-seat,
		.st-crate,
		.st-fruit,
		.pc-fruit,
		.tr-fruit,
		.st-strip,
		.pc-strip,
		.pc-tally,
		.tr-headlight {
			transition: none;
		}
		.st-spark,
		.pc-spark,
		.tr-spark,
		.pc-cloud,
		.tr-cloud,
		.st-bunting i,
		.st-slot.next,
		.st-slot.waiting,
		.st-slot.filled .st-slot-fruit,
		.st-strip.good,
		.st-tile.good,
		.pc-slot.next,
		.pc-slot.latest .pc-slot-fruit,
		.pc-slot.latest .pc-peg,
		.pc-strip.good,
		.pc-tally-num,
		.pc-tag.good,
		.tr-truck.bump,
		.tr-truck.good,
		.tr-seat.next,
		.tr-seat.latest .tr-seat-fruit,
		.tr-puff,
		.tr-exhaust i,
		.tr-tile.good {
			animation: none;
		}
		.st-tile.wrong,
		.pc-tag.wrong,
		.tr-tile.wrong {
			animation: none;
		}
		.st-burst,
		.pc-burst,
		.tr-burst,
		.st-fly,
		.tr-exhaust {
			display: none;
		}
		.tr-puff {
			display: none;
		}
		.st-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
