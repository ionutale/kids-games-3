<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Make 10 redesign, round 2 (ten-frame iterations).
	 * Round 1 picked A Ten-frame orchard; this round iterates that chosen
	 * wooden 2 × 5 ten-frame mechanic three ways over the same four demo boards
	 * (levels 1, 4, 7 and 10) using only the shared realistic fruit.* stickers
	 * via FruitArt and the shared realistic bunny face.happy in B and C:
	 *   A Golden morning orchard — refined golden-morning orchard with pulsing
	 *     amber sun + soft rays, clouds, golden hills, apple-heavy trees, white
	 *     picket fence, flowers, butterflies and a wicker basket; a wooden
	 *     ten-frame on a trestle table, shown fruit + dashed empty cells, chunky
	 *     wooden number tiles (tap only); right fills the rest at a 45 ms stagger.
	 *   B Bunny's packing crate — cozy packing shed with window, plank wall/floor,
	 *     jar shelf, bunting, straw, stacked crates, and the shared bunny in an
	 *     apron beside the table; the ten-frame is a slatted apple crate and the
	 *     number tags can be dragged (fixed rotated ghost, dimmed source, honey-hot
	 *     crate, calm drop-away cancels, 140 ms busy guard) or tapped; right sticks
	 *     the tag with ✓, fills the rest at 45 ms, bunny hops.
	 *   C Moonlit lantern ten-frame — indigo evening orchard with 10 stars, a
	 *     glowing crescent moon, clouds, dark hills, silhouetted trees, a string of
	 *     5 flickering lanterns, 4 fireflies and the shared bunny in a nightcap;
	 *     the ten-frame is a honey-wood lantern board, empty cells unlit lantern
	 *     frames; right lights each cell with answer fruit at 45 ms, fireflies
	 *     gather, frame + ribbon glow green-gold, bunny hops.
	 * Wrong choices always show coral + tryAgain “Try again!” + 900 ms lock
	 * (input ignored, misses counted, no fail state); right choices give 6 sparks,
	 * correctTap “Yes!”, a honey ribbon, a 1040 ms hold while the honey pip waits
	 * empty, then the pip fills and the board advances. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DRAG_BUSY_MS,
		DRAG_THRESHOLD_PX,
		DROP_TOLERANCE_PX,
		FILL_STAGGER_MS,
		HOLD_MS,
		LOCK_MS,
		PIP_COUNT,
		PROTOTYPE_VARIANTS,
		SHARED_TRAY_FRUITS,
		SPARK_COUNT,
		TEN_CELLS,
		TOTAL_DEMO_BOARDS,
		dragExceededThreshold,
		equationText,
		fruitArtKey,
		isDropOnTarget,
		isPrototypeKey,
		variantConfig,
		type PrototypeVariantKey
	} from '#lib/make-ten-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const PREFIX: Record<PrototypeVariantKey, string> = { A: 'gm', B: 'pc', C: 'ml' };
	const VARIANT_ORDER: PrototypeVariantKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const CELLS = TEN_CELLS;
	const BUNTING_FLAGS = [
		'#e4574f',
		'#f5a623',
		'#6fbf73',
		'#5aa9e6',
		'#f4a3a3',
		'#9b7ed9',
		'#f5d154',
		'#e4574f',
		'#6fbf73',
		'#f5a623',
		'#9b7ed9',
		'#5aa9e6'
	].map((color, i) => ({ color, drop: [0, 4, 1, 5, 2, 6, 0, 4, 1, 5, 2, 6][i] }));
	const JARS = [
		{ color: '#e4574f', h: 1.05 },
		{ color: '#f5a623', h: 1.32 },
		{ color: '#9b7ed9', h: 0.98 }
	];
	const STARS = [
		{ x: '5%', y: '0.55rem', s: 0.2, d: 0 },
		{ x: '13%', y: '1.55rem', s: 0.16, d: 400 },
		{ x: '22%', y: '0.4rem', s: 0.22, d: 820 },
		{ x: '31%', y: '1.2rem', s: 0.15, d: 210 },
		{ x: '40%', y: '0.55rem', s: 0.19, d: 640 },
		{ x: '49%', y: '1.7rem', s: 0.14, d: 1010 },
		{ x: '58%', y: '0.35rem', s: 0.21, d: 330 },
		{ x: '67%', y: '1.35rem', s: 0.16, d: 760 },
		{ x: '76%', y: '0.5rem', s: 0.18, d: 150 },
		{ x: '88%', y: '3.1rem', s: 0.15, d: 560 }
	];
	const LANTERNS = [
		{ x: '18%', y: '1.65rem', d: 0 },
		{ x: '34%', y: '2.2rem', d: 220 },
		{ x: '50%', y: '2.45rem', d: 120 },
		{ x: '66%', y: '2.2rem', d: 320 },
		{ x: '81%', y: '1.65rem', d: 60 }
	];
	const FIREFLIES = [
		{ x: '7%', y: '6.2rem', d: 0, gx: '5.5rem', gy: '-3.4rem' },
		{ x: '20%', y: '4.6rem', d: 700, gx: '3rem', gy: '-2rem' },
		{ x: '80%', y: '5.8rem', d: 350, gx: '-5rem', gy: '-3rem' },
		{ x: '92%', y: '7.6rem', d: 1050, gx: '-6.5rem', gy: '-4rem' }
	];

	type Feedback = 'correct' | 'wrong' | null;
	type Phase = 'answer' | 'done';
	type DropBox = { l: number; t: number; r: number; b: number };

	interface DragState {
		pointerId: number;
		value: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		hot: boolean;
		crate: DropBox | null;
	}

	const variantParam = page.url.searchParams.get('variant')?.trim().toUpperCase() ?? null;
	let tab = $state<PrototypeVariantKey>(isPrototypeKey(variantParam) ? variantParam : 'A');
	const active = $derived(variantConfig(tab));
	const prefix = $derived(PREFIX[tab]);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/make-ten', { locale }));

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const stamp = epoch;
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!alive || stamp !== epoch) return;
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
	const timers = makeTimers();
	let alive = true;
	let epoch = 0;

	let reduceMotion = $state(false);
	onMount(() => {
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduceMotion = mq.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduceMotion = event.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	// ── Shared board state ───────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: PIP_COUNT }, () => false));
	let won = $state(false);
	let feedback = $state<Feedback>(null);
	let chosen = $state<number | null>(null);
	let misses = $state(0);
	let phase = $state<Phase>('answer');

	// ── B drag state (pointer drag OR tap) ───────────────────────────────────
	let crateEl = $state<HTMLDivElement | null>(null);
	let drag = $state<DragState | null>(null);
	let dragBusyUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const optionsLocked = $derived(won || feedback !== null || phase !== 'answer');
	const dragActive = $derived(drag !== null && drag.moved);
	const crateHot = $derived(tab === 'B' && drag !== null && drag.moved && drag.hot);

	const statePanel = $derived.by(() => {
		const c = current;
		return {
			board: won
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: won ? '—' : equationText(c.shown, feedback === 'correct' ? c.answer : null),
			progress: won ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: won
				? '—'
				: feedback === 'correct' && chosen !== null
					? `Made 10 with ${chosen} ✓`
					: feedback === 'wrong' && chosen !== null
						? `Picked ${chosen} · not 10`
						: '—',
			result: won
				? 'done'
				: feedback === 'correct'
					? 'correct'
					: feedback === 'wrong'
						? 'wrong'
						: 'idle',
			misses
		};
	});

	function resetRound(): void {
		feedback = null;
		chosen = null;
		phase = 'answer';
		drag = null;
	}

	function startActive(): void {
		epoch += 1;
		timers.clear();
		board = 0;
		pips = Array.from({ length: PIP_COUNT }, () => false);
		won = false;
		misses = 0;
		dragBusyUntil = 0;
		resetRound();
	}

	function pick(value: number): void {
		if (!alive || won || optionsLocked) return;
		const atBoard = board;
		const c = current;
		if (value === c.answer) {
			chosen = value;
			feedback = 'correct';
			phase = 'done';
			timers.later(HOLD_MS, () => {
				pips = pips.map((filled, i) => (i === atBoard ? true : filled));
				if (atBoard + 1 >= TOTAL_DEMO_BOARDS) {
					won = true;
				} else {
					board = atBoard + 1;
					resetRound();
				}
			});
		} else {
			chosen = value;
			feedback = 'wrong';
			misses += 1;
			timers.later(LOCK_MS, () => {
				feedback = null;
				chosen = null;
			});
		}
	}

	// ── B: pointer drag a tag into the crate, or tap it ─────────────────────
	function onTagPointerDown(event: PointerEvent, value: number): void {
		if (!alive || tab !== 'B') return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (optionsLocked || won) return;
		if (performance.now() < dragBusyUntil) return;
		const rect = crateEl?.getBoundingClientRect();
		drag = {
			pointerId: event.pointerId,
			value,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			hot: false,
			crate: rect ? { l: rect.left, t: rect.top, r: rect.right, b: rect.bottom } : null
		};
		event.preventDefault();
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || dragExceededThreshold(dx, dy, DRAG_THRESHOLD_PX);
		drag.x = event.clientX;
		drag.y = event.clientY;
		drag.moved = moved;
		drag.hot =
			moved &&
			isDropOnTarget({ x: event.clientX, y: event.clientY }, drag.crate, DROP_TOLERANCE_PX);
	}

	function finishDrag(event: PointerEvent, cancelled: boolean): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const d = drag;
		drag = null;
		dragBusyUntil = performance.now() + DRAG_BUSY_MS;
		if (cancelled) return;
		if (!d.moved) {
			// A press that stayed within the 8 px threshold is a tap.
			pick(d.value);
			return;
		}
		const inside = isDropOnTarget(
			{ x: event.clientX, y: event.clientY },
			d.crate,
			DROP_TOLERANCE_PX
		);
		if (inside) pick(d.value);
		// Dropped away from the crate: calm cancel, no penalty, no miss.
	}

	function onWindowPointerUp(event: PointerEvent): void {
		finishDrag(event, false);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		finishDrag(event, true);
	}

	function onWindowBlur(): void {
		if (!drag) return;
		drag = null;
		dragBusyUntil = performance.now() + DRAG_BUSY_MS;
	}

	function onTagClick(event: MouseEvent, value: number): void {
		if (tab !== 'B') return;
		// Pointer taps/drags resolve on pointerup; this path is keyboard or synthetic click().
		if (event.detail !== 0) return;
		if (performance.now() < dragBusyUntil) return;
		pick(value);
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	function goTab(key: PrototypeVariantKey): void {
		if (key !== tab) {
			tab = key;
			startActive();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleTab(delta: number): void {
		const index = VARIANT_ORDER.indexOf(tab);
		const next = VARIANT_ORDER[(index + delta + VARIANT_ORDER.length) % VARIANT_ORDER.length];
		goTab(next);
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
			cycleTab(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleTab(1);
		}
	}
	function resetActive(): void {
		dragBusyUntil = 0;
		startActive();
	}
	onDestroy(() => {
		alive = false;
		drag = null;
		timers.clear();
	});
</script>

<svelte:head>
	<title>Lumi — Make 10 redesign round 2 (ten-frame iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Make 10 — ten-frame iterations</h1>
		<p>
			<strong>{m.maketen_name()}</strong>
			— learning goal: <strong>{m.maketen_desc()}</strong> The existing game is kind
			<code>choice</code>
			with numeric number choices: prompt <code>maketen_prompt</code>
			({m.maketen_prompt()}) and hint <code>maketen_hint</code> ({m.maketen_hint()}). Round 1
			explored three mechanics and picked <strong>A Ten-frame orchard</strong>: a wooden 2 × 5
			ten-frame holds the shown fruit in its first cells and leaves the rest as empty dashed cells,
			and the child taps the number that fills the rest to 10. Round 2 iterates that chosen mechanic
			three concrete ways over the same four demo boards — Board 1 Level 1 / apple / shown 9 → 1
			(options 1, 2), Board 2 Level 4 / banana / shown 7 → 3 (options 8, 3, 4), Board 3 Level 7 /
			lemon / shown 4 → 6 (options 6, 7, 5, 9), Board 4 Level 10 / watermelon / shown 6 → 4 (options
			5, 4, 6, 3, 8) — using only the 10 shared realistic <code>fruit.*</code> stickers via
			<code>FruitArt</code>
			and the shared realistic bunny
			<code>face.happy</code>
			in B and C (no new art keys or messages in this round; all 10 shared fruits in the tray).
			<strong>A Golden morning orchard</strong>
			— the refined chosen scene: a warm golden-morning sky with a pulsing amber sun and soft rays, two
			drifting clouds, golden hills, grass, orchard trees heavy with apples, a white picket fence, flowers,
			two butterflies and a wicker basket; a wooden ten-frame sits on a trestle table with chunky wooden
			number tiles below (tap only) — the remaining cells fill with the answer fruit at a 45 ms stagger,
			the frame and honey ribbon (<code>shown + answer = 10</code>) turn green, 6 sparks burst and
			the helper says Yes!
			<strong>B Bunny's packing crate</strong>
			— a cozy packing shed/porch in sunny morning light (window with sun and sky, wooden plank wall and
			floor, shelf with jars, bunting, packing straw, stacked crates, and the shared bunny
			<code>face.happy</code>
			in an apron beside the table): the ten-frame is a slatted wooden apple crate on the table; drag
			the answer number tag into the crate (8 px drag threshold, fixed rotated tag ghost, dimmed source,
			honey-hot crate glow; a calm drop-away from the crate cancels with no penalty; 140 ms busy guard;
			taps/drags ignored during lock and hold) or simply tap the tag — right sticks the tag to the crate
			with ✓, fills the remaining slots with answer fruit at a 45 ms stagger, ribbon, 6 sparks, bunny
			hop, hold; wrong wobbles the tag coral + bunny oops + 900 ms lock, then the tag is ready to retry.
			<strong>C Moonlit lantern ten-frame</strong>
			— a deep indigo-violet evening orchard/garden with 10 twinkling stars, a glowing crescent moon,
			soft clouds, dark hills, grass, tree silhouettes, a string of 5 flickering glowing lanterns, 4 drifting
			fireflies and the shared bunny <code>face.happy</code> in a nightcap: the ten-frame is a
			honey-wood lantern-light board where the shown fruit glow warm and the empty cells look like
			unlit dashed lantern frames; tap the glowing honey number tile and every empty cell lights up
			with the answer fruit at a 45 ms stagger, the frame and ribbon glow green-gold, fireflies
			gather, 6 sparks burst and Bunny hops. Wrong choices always show coral + <code>tryAgain</code>
			“Try again!” for a 900 ms lock (tiles and pointer ignored, misses counted, no fail state). Right
			choices always give 6 sparkles, <code>correctTap</code>
			“Yes!”, a 1040 ms hold with the honey pip waiting empty, then the pip fills and the board advances.
			Done screens have Confetti + realistic apple and watermelon in a dashed wooden frame + 3 stars +
			Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Make 10 ten-frame iterations">
		{#each PROTOTYPE_VARIANTS as item (item.key)}
			<button
				class="proto-tab"
				class:active={tab === item.key}
				type="button"
				role="tab"
				aria-selected={tab === item.key}
				data-tab={item.key}
				onclick={() => goTab(item.key)}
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
			{#if won}
				<div class="proto-done" data-phase="done" data-board={TOTAL_DEMO_BOARDS}>
					<Confetti />
					<div class="proto-win-art {prefix}-win-art" aria-hidden="true">
						<span class="mt-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="mt-win-cue"><FruitArt fruit="watermelon" i={1} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p class="proto-done-sub">{active.doneSubtitle}</p>
					<div class="proto-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<div class="actions">
						<button class="btn play-again" type="button" onclick={resetActive}>Play again</button>
					</div>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.maketen_prompt()}</h2>
				<div class="proto-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="proto-pip" class:full={filled} data-pip={index}></span>
					{/each}
				</div>

				{#if tab === 'A'}
					<div
						class="mt-stage gm-stage"
						data-board={board + 1}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="gm-sky" aria-hidden="true"></span>
						<span class="gm-sunwrap" aria-hidden="true">
							<span class="gm-rays"></span>
							<span class="gm-sun"></span>
						</span>
						<span class="gm-cloud c1" aria-hidden="true"></span>
						<span class="gm-cloud c2" aria-hidden="true"></span>
						<span class="gm-hill h1" aria-hidden="true"></span>
						<span class="gm-hill h2" aria-hidden="true"></span>
						<span class="gm-tree t1" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-tree t2" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-tree t3" aria-hidden="true">
							<i class="gm-trunk"></i>
							<i class="gm-canopy c1"></i>
							<i class="gm-canopy c2"></i>
							<i class="gm-canopy c3"></i>
							<i class="gm-apple a1"></i>
							<i class="gm-apple a2"></i>
							<i class="gm-apple a3"></i>
							<i class="gm-apple a4"></i>
							<i class="gm-apple a5"></i>
						</span>
						<span class="gm-grass" aria-hidden="true"></span>
						<span class="gm-fence" aria-hidden="true">
							<i class="gm-rail r1"></i>
							<i class="gm-rail r2"></i>
							{#each Array.from({ length: 22 }) as _, i (i)}
								<i class="gm-picket" style={`left:${(i / 22) * 100}%`}></i>
							{/each}
						</span>
						<span class="gm-flower f1" aria-hidden="true"></span>
						<span class="gm-flower f2" aria-hidden="true"></span>
						<span class="gm-flower f3" aria-hidden="true"></span>
						<span class="gm-flower f4" aria-hidden="true"></span>
						<span class="gm-butterfly bf1" aria-hidden="true"></span>
						<span class="gm-butterfly bf2" aria-hidden="true"></span>
						<span class="gm-basket" aria-hidden="true"></span>

						{#if phase === 'done'}
							<div class="proto-ribbon gm-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="gm-content">
							<div class="gm-table">
								<div class="gm-table-top">
									<div class="gm-frame" class:good={phase === 'done'}>
										{#each CELLS as cell (cell)}
											{@const state =
												cell < current.shown ? 'shown' : phase === 'done' ? 'added' : 'empty'}
											<div
												class="gm-cell"
												class:shown={state === 'shown'}
												class:empty={state === 'empty'}
												class:added={state === 'added'}
												data-cell={cell}
												data-state={state}
												data-filled={state !== 'empty' ? 'true' : 'false'}
											>
												{#if state === 'shown'}
													<span
														class="gm-fruit"
														data-fruit={current.fruit}
														data-fill="shown"
														data-cell-fruit="shown"
													>
														<FruitArt fruit={current.fruit} i={cell} />
													</span>
												{:else if state === 'added'}
													<span
														class="gm-fruit gm-added"
														data-fruit={current.fruit}
														data-fill="answer"
														data-cell-fruit="answer"
														style={`--fill-i:${cell - current.shown}`}
													>
														<FruitArt fruit={current.fruit} i={cell} />
													</span>
												{:else}
													<span class="gm-empty-dot" aria-hidden="true"></span>
												{/if}
											</div>
										{/each}
									</div>
								</div>
								<span class="gm-table-legs" aria-hidden="true">
									<i class="l1"></i>
									<i class="l2"></i>
								</span>
							</div>

							{#if feedback === 'correct'}
								<span class="mt-burst gm-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark gm-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="proto-tiles gm-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile gm-tile"
										class:good={feedback === 'correct' && chosen === option}
										class:wrong={feedback === 'wrong' && chosen === option}
										type="button"
										data-value={option}
										disabled={optionsLocked}
										aria-label={`${option}`}
										onclick={() => pick(option)}
									>
										{option}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{:else if tab === 'B'}
					<div
						class="mt-stage pc-stage"
						class:lit={phase === 'done'}
						data-board={board + 1}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						data-dragging={dragActive ? 'true' : 'false'}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="pc-wall" aria-hidden="true"></span>
						<span class="pc-sunbeam" aria-hidden="true"></span>
						<span class="pc-window" aria-hidden="true">
							<i class="pc-window-sun"></i>
							<i class="pc-window-hill"></i>
						</span>
						<span class="pc-bunting" aria-hidden="true">
							{#each BUNTING_FLAGS as flag, i (i)}
								<i class="pc-flag" style={`--flag:${flag.color}; --drop:${flag.drop}px;`}></i>
							{/each}
						</span>
						<span class="pc-shelf" aria-hidden="true">
							{#each JARS as jar, i (i)}
								<i class="pc-jar" style={`--jam:${jar.color}; --jh:${jar.h}rem;`}></i>
							{/each}
						</span>
						<span
							class="pc-bunny"
							class:hop={phase === 'done'}
							class:oops={feedback === 'wrong'}
							aria-hidden="true"
						>
							<span class="pc-bunny-in"><BunnyFace emotion="happy" i={0} /></span>
							<span class="pc-apron"></span>
						</span>
						<span class="pc-floor" aria-hidden="true"></span>
						<span class="pc-stack" aria-hidden="true">
							<i class="pc-mini-crate m1"></i>
							<i class="pc-mini-crate m2"></i>
							<i class="pc-mini-crate m3"></i>
						</span>
						<span class="pc-straw" aria-hidden="true"></span>
						<span class="pc-tuft t1" aria-hidden="true"></span>
						<span class="pc-tuft t2" aria-hidden="true"></span>

						{#if phase === 'done'}
							<div class="proto-ribbon pc-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="pc-content">
							<div class="pc-table">
								<div
									class="pc-crate"
									class:hot={crateHot}
									class:good={phase === 'done'}
									data-hot={crateHot ? 'true' : 'false'}
									bind:this={crateEl}
								>
									{#each CELLS as cell (cell)}
										{@const state =
											cell < current.shown ? 'shown' : phase === 'done' ? 'added' : 'empty'}
										<div
											class="pc-cell"
											class:shown={state === 'shown'}
											class:empty={state === 'empty'}
											class:added={state === 'added'}
											data-cell={cell}
											data-state={state}
											data-filled={state !== 'empty' ? 'true' : 'false'}
										>
											{#if state === 'shown'}
												<span
													class="pc-fruit"
													data-fruit={current.fruit}
													data-fill="shown"
													data-cell-fruit="shown"
												>
													<FruitArt fruit={current.fruit} i={cell} />
												</span>
											{:else if state === 'added'}
												<span
													class="pc-fruit pc-added"
													data-fruit={current.fruit}
													data-fill="answer"
													data-cell-fruit="answer"
													style={`--fill-i:${cell - current.shown}`}
												>
													<FruitArt fruit={current.fruit} i={cell} />
												</span>
											{:else}
												<span class="pc-empty-dot" aria-hidden="true"></span>
											{/if}
										</div>
									{/each}
									{#if phase === 'done'}
										<span
											class="pc-stuck-tag"
											data-stuck-tag
											data-value={current.answer}
											aria-hidden="true"
										>
											✓ {current.answer}
										</span>
									{/if}
								</div>

								{#if feedback === 'correct'}
									<span class="mt-burst pc-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="mt-spark pc-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}

								<div class="proto-tiles pc-tags" role="group" aria-label={m.maketen_prompt()}>
									{#each current.options as option (option)}
										<button
											class="mt-tile pc-tile"
											class:good={feedback === 'correct' && chosen === option}
											class:wrong={feedback === 'wrong' && chosen === option}
											type="button"
											data-value={option}
											data-dragging={dragActive && drag?.value === option ? 'true' : 'false'}
											data-hot={dragActive && drag?.value === option && drag?.hot
												? 'true'
												: 'false'}
											disabled={optionsLocked}
											aria-label={`${option}`}
											onpointerdown={(event) => onTagPointerDown(event, option)}
											onclick={(event) => onTagClick(event, option)}
										>
											{option}
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
				{:else}
					<div
						class="mt-stage ml-stage"
						class:lit={phase === 'done'}
						data-board={board + 1}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="ml-sky" aria-hidden="true"></span>
						{#each STARS as star, i (i)}
							<span
								class="ml-star"
								style={`--sx:${star.x}; --sy:${star.y}; --ss:${star.s}rem; --sd:${star.d}ms;`}
								aria-hidden="true"
							></span>
						{/each}
						<span class="ml-moonwrap" aria-hidden="true">
							<span class="ml-moon"></span>
						</span>
						<span class="ml-cloud c1" aria-hidden="true"></span>
						<span class="ml-cloud c2" aria-hidden="true"></span>
						<span class="ml-cloud c3" aria-hidden="true"></span>
						<span class="ml-hill h1" aria-hidden="true"></span>
						<span class="ml-hill h2" aria-hidden="true"></span>
						<span class="ml-tree t1" aria-hidden="true">
							<i class="ml-trunk"></i>
							<i class="ml-canopy c1"></i>
							<i class="ml-canopy c2"></i>
							<i class="ml-canopy c3"></i>
						</span>
						<span class="ml-tree t2" aria-hidden="true">
							<i class="ml-trunk"></i>
							<i class="ml-canopy c1"></i>
							<i class="ml-canopy c2"></i>
							<i class="ml-canopy c3"></i>
						</span>
						<span class="ml-grass" aria-hidden="true"></span>
						<span class="ml-lanterns" aria-hidden="true">
							<i class="ml-lantern-string"></i>
							{#each LANTERNS as lantern, i (i)}
								<i
									class="ml-lantern"
									style={`--lx:${lantern.x}; --ly:${lantern.y}; --ld:${lantern.d}ms;`}
								></i>
							{/each}
						</span>
						<span
							class="ml-bunny"
							class:joy={phase === 'done'}
							class:oops={feedback === 'wrong'}
							aria-hidden="true"
						>
							<span class="ml-bunny-in"><BunnyFace emotion="happy" i={2} /></span>
							<span class="ml-nightcap"></span>
						</span>
						<span class="ml-fireflies" aria-hidden="true">
							{#each FIREFLIES as fly, i (i)}
								<i
									class="ml-firefly"
									style={`--fx:${fly.x}; --fy:${fly.y}; --fd:${fly.d}ms; --gx:${fly.gx}; --gy:${fly.gy};`}
								></i>
							{/each}
						</span>

						{#if phase === 'done'}
							<div class="proto-ribbon ml-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="ml-content">
							<div class="ml-board">
								<span class="ml-board-glow" aria-hidden="true"></span>
								<div class="ml-frame" class:good={phase === 'done'}>
									{#each CELLS as cell (cell)}
										{@const state =
											cell < current.shown ? 'shown' : phase === 'done' ? 'added' : 'empty'}
										<div
											class="ml-cell"
											class:shown={state === 'shown'}
											class:empty={state === 'empty'}
											class:added={state === 'added'}
											data-cell={cell}
											data-state={state}
											data-filled={state !== 'empty' ? 'true' : 'false'}
										>
											{#if state === 'shown'}
												<span
													class="ml-fruit"
													data-fruit={current.fruit}
													data-fill="shown"
													data-cell-fruit="shown"
												>
													<FruitArt fruit={current.fruit} i={cell} />
												</span>
											{:else if state === 'added'}
												<span
													class="ml-fruit ml-added"
													data-fruit={current.fruit}
													data-fill="answer"
													data-cell-fruit="answer"
													style={`--fill-i:${cell - current.shown}`}
												>
													<FruitArt fruit={current.fruit} i={cell} />
												</span>
											{:else}
												<span class="ml-empty-lantern" aria-hidden="true"></span>
											{/if}
										</div>
									{/each}
								</div>
							</div>

							{#if feedback === 'correct'}
								<span class="mt-burst ml-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark ml-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="proto-tiles ml-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile ml-tile"
										class:good={feedback === 'correct' && chosen === option}
										class:wrong={feedback === 'wrong' && chosen === option}
										type="button"
										data-value={option}
										disabled={optionsLocked}
										aria-label={`${option}`}
										onclick={() => pick(option)}
									>
										{option}
									</button>
								{/each}
							</div>
						</div>
					</div>
				{/if}

				{#if tab === 'B' && drag && drag.moved}
					<span
						class="pc-drag-ghost"
						class:hot={drag.hot}
						data-drag-ghost
						data-value={drag.value}
						data-hot={drag.hot ? 'true' : 'false'}
						style={`left:${drag.x}px; top:${drag.y}px;`}
						aria-hidden="true"
					>
						<span class="pc-drag-ghost-hole"></span>
						{drag.value}
					</span>
				{/if}

				<p
					class="feedback {prefix}-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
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
					<dt>Made</dt>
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

	<section class="proto-tray" aria-label="Fruits in Make 10">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused across all three ten-frame
				iterations via
				<code>FruitArt</code>
				and the shared realistic bunny <code>face.happy</code> in B and C only — no new art keys or
				messages; legacy <code>FruitArt</code> SVG stays as fallback
			</small>
		</h2>
		<div class="cue-grid">
			{#each SHARED_TRAY_FRUITS as fruit, index (fruit)}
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

{#if SHOW_SWITCHER}
	<div class="proto-switcher" role="group" aria-label="Prototype variant switcher">
		<button
			class="proto-switcher-arrow"
			type="button"
			data-arrow="prev"
			aria-label="Previous variant"
			onclick={() => cycleTab(-1)}
		>
			←
		</button>
		<span class="proto-switcher-label">
			<strong>{tab}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_VARIANTS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={tab === item.key}
					type="button"
					data-switch-tab={item.key}
					aria-pressed={tab === item.key}
					aria-label={`Variant ${item.key} · ${item.label}`}
					onclick={() => goTab(item.key)}
				>
					{item.key}
				</button>
			{/each}
		</span>
		<button
			class="proto-switcher-arrow"
			type="button"
			data-arrow="next"
			aria-label="Next variant"
			onclick={() => cycleTab(1)}
		>
			→
		</button>
	</div>
{/if}

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
	onblur={onWindowBlur}
	onkeydown={onSwitcherKey}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.6rem;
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
		border-color: #e0a03c;
		background: linear-gradient(135deg, #fff3d6, #ffe6c4);
		box-shadow: 0 0.3rem 0.8rem rgba(224, 160, 60, 0.28);
	}

	.proto-tab[data-tab='B'].active {
		border-color: #3f8f62;
		background: linear-gradient(135deg, #e9f7ee, #d5eedd);
		box-shadow: 0 0.3rem 0.8rem rgba(63, 143, 98, 0.26);
	}

	.proto-tab[data-tab='C'].active {
		border-color: #6d5bd0;
		background: linear-gradient(135deg, #efebff, #ddd4fb);
		box-shadow: 0 0.3rem 0.8rem rgba(109, 91, 208, 0.28);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: #d98b2b;
		color: #ffffff;
		font-weight: 800;
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #2f8a5b;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #5b49b8;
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
		padding: 1.05rem 1.1rem 0.95rem;
		min-width: 0;
		position: relative;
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
		margin: 0.25rem 0 0.35rem;
		text-align: center;
		font-size: 1.8rem;
		line-height: 1.15;
	}

	.proto-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.26rem 0.55rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.proto-pip {
		display: grid;
		place-items: center;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		border: 2px dashed #e0ac3e;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.proto-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.08);
	}

	.proto-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.72rem;
		font-weight: 900;
		line-height: 1;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.1rem;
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

	.proto-win-art {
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

	.gm-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
	}

	.pc-win-art {
		background: linear-gradient(135deg, #eef9f0, #d9f0e0);
	}

	.ml-win-art {
		background: linear-gradient(135deg, #ece7fa, #d9d0f5);
	}

	.mt-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mt-win-cue :global(svg) {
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
		font-size: 1.45rem;
		line-height: 1;
	}

	.proto-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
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
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		padding: 0.45rem 0.35rem 0.4rem;
		border-radius: 0.85rem;
		border: 1px solid #f0e0c8;
		background: #fffaf0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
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
		gap: 0.1rem;
		font-size: 0.72rem;
	}

	.cue-item code {
		font-size: 0.68rem;
		color: #6b4a2a;
	}

	.cue-shared {
		font-size: 0.62rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #2f8a5b;
	}

	/* ── Shared stage, ribbons, tiles, sparks ──────────────────────────────── */
	.mt-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: clip;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.2rem 0.6rem rgba(80, 60, 30, 0.08);
		isolation: isolate;
		width: 100%;
	}

	.proto-ribbon {
		position: absolute;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		z-index: 9;
		padding: 0.28rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(135deg, #ffe3a3, #ffcf6b);
		border: 2px solid #d99a2b;
		color: #6b3f0a;
		font-size: clamp(1rem, 3.6vw, 1.22rem);
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1.25;
		box-shadow: 0 0.18rem 0 rgba(160, 100, 22, 0.35);
		white-space: nowrap;
		pointer-events: none;
		animation: mt-ribbon-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes mt-ribbon-pop {
		0% {
			opacity: 0;
			transform: translateX(-50%) translateY(-0.35rem) scale(0.8);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	.proto-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: clamp(0.35rem, 1.8vw, 0.8rem);
		position: relative;
		z-index: 6;
		width: 100%;
		max-width: 100%;
	}

	.mt-tile {
		position: relative;
		display: grid;
		place-items: center;
		min-width: clamp(3.3rem, 10vw, 3.8rem);
		min-height: clamp(3.3rem, 10vw, 3.8rem);
		padding: 0.25rem 0.45rem;
		border: 2px solid transparent;
		font: inherit;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			opacity 140ms ease;
	}

	.mt-tile:disabled {
		cursor: default;
	}

	.mt-tile.good {
		animation: mt-tile-pop 300ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes mt-tile-pop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes mt-shake {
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
			transform: translateX(-3px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1.5deg);
		}
	}

	.mt-burst {
		position: absolute;
		left: 50%;
		top: 47%;
		width: 0;
		height: 0;
		z-index: 14;
		pointer-events: none;
	}

	.mt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.78);
		animation: mt-spark 640ms ease-out var(--delay, 0ms) both;
		opacity: 0;
	}

	.mt-spark:nth-child(2n) {
		background: #6fbf73;
	}

	.mt-spark:nth-child(3n) {
		background: #e4574f;
	}

	.mt-spark:nth-child(4n) {
		background: #5aa9e6;
	}

	@keyframes mt-spark {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	/* ── A — Golden morning orchard ────────────────────────────────────────── */
	.gm-stage {
		background: linear-gradient(#ffe0a0 0%, #ffefc4 24%, #fff6dc 44%, #f8edc8 100%);
		border-color: #e2c48e;
	}

	.gm-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 48%;
		background:
			radial-gradient(
				circle at 11% 20%,
				rgba(255, 244, 196, 0.95),
				rgba(255, 232, 170, 0.55) 30%,
				rgba(255, 236, 190, 0) 62%
			),
			linear-gradient(#ffd489 0%, #ffe7ae 52%, #fff3d6 100%);
		z-index: 0;
	}

	.gm-sunwrap {
		position: absolute;
		top: 0.35rem;
		left: 12.5%;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.gm-rays {
		position: absolute;
		inset: -0.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 208, 104, 0.85) 0deg 5deg,
			rgba(255, 208, 104, 0) 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 44%, #000 50% 100%);
		mask: radial-gradient(circle, transparent 0 44%, #000 50% 100%);
		animation: gm-rays-turn 26s linear infinite;
	}

	.gm-sun {
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6c4, #ffcb52 66%, #f5a623);
		box-shadow:
			0 0 0 0.3rem rgba(255, 214, 110, 0.42),
			0 0 1.1rem rgba(255, 201, 77, 0.7);
		animation: gm-sun-pulse 3.2s ease-in-out infinite;
	}

	@keyframes gm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes gm-rays-turn {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.gm-cloud {
		position: absolute;
		border-radius: 999px;
		background: #fffdf8;
		opacity: 0.92;
		z-index: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(190, 130, 60, 0.12);
	}

	.gm-cloud::before,
	.gm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #fffdf8;
	}

	.gm-cloud.c1 {
		top: 1.35rem;
		left: 27%;
		width: 3.1rem;
		height: 0.95rem;
		animation: gm-cloud-drift 8s ease-in-out infinite alternate;
	}

	.gm-cloud.c2 {
		top: 0.55rem;
		right: 23%;
		width: 2.2rem;
		height: 0.78rem;
		animation: gm-cloud-drift 10s ease-in-out infinite alternate-reverse;
	}

	.gm-cloud::before {
		left: 18%;
		top: -48%;
		width: 48%;
		height: 100%;
	}

	.gm-cloud::after {
		right: 16%;
		top: -32%;
		width: 38%;
		height: 86%;
	}

	@keyframes gm-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	.gm-hill {
		position: absolute;
		border-radius: 50%;
		z-index: 0;
	}

	.gm-hill.h1 {
		top: 2.3rem;
		left: -12%;
		width: 66%;
		height: 4.6rem;
		background: linear-gradient(#f0cc78, #dfb258);
	}

	.gm-hill.h2 {
		top: 2.55rem;
		right: -10%;
		width: 60%;
		height: 4.1rem;
		background: linear-gradient(#e6bd64, #d3a248);
	}

	.gm-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.2rem;
		background: linear-gradient(#a8d06f, #7fb357 80%, #74a84e);
		z-index: 0;
	}

	.gm-grass::before {
		content: '';
		position: absolute;
		left: -5%;
		right: -5%;
		top: -0.5rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #a8d06f;
	}

	.gm-tree {
		position: absolute;
		width: 3.4rem;
		height: 4.1rem;
		z-index: 2;
	}

	.gm-tree.t1 {
		left: 4%;
		top: 1.05rem;
		transform: scale(0.94);
	}

	.gm-tree.t2 {
		left: 22%;
		top: 1.55rem;
		transform: scale(0.72);
	}

	.gm-tree.t3 {
		right: 3%;
		top: 0.9rem;
		transform: scale(1.02);
	}

	.gm-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.46rem;
		height: 1.75rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(#a86d3c, #7d4c24);
	}

	.gm-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #a6db82, #66ab5c 74%);
		box-shadow: inset -0.2rem -0.28rem 0 rgba(40, 100, 45, 0.18);
	}

	.gm-canopy.c1 {
		left: 0;
		top: 1rem;
		width: 1.85rem;
		height: 1.8rem;
	}

	.gm-canopy.c2 {
		right: 0;
		top: 0.85rem;
		width: 1.9rem;
		height: 1.85rem;
	}

	.gm-canopy.c3 {
		left: 50%;
		top: 0.1rem;
		width: 2.1rem;
		height: 1.95rem;
		transform: translateX(-50%);
	}

	.gm-apple {
		position: absolute;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9a8a, #e4574f 62%, #c53a35);
		box-shadow: 0 0.06rem 0.1rem rgba(90, 30, 20, 0.3);
	}

	.gm-apple.a1 {
		left: 0.72rem;
		top: 1.8rem;
	}

	.gm-apple.a2 {
		right: 0.75rem;
		top: 1.62rem;
	}

	.gm-apple.a3 {
		left: 1.42rem;
		top: 0.72rem;
	}

	.gm-apple.a4 {
		left: 1.18rem;
		top: 2.32rem;
	}

	.gm-apple.a5 {
		right: 1.02rem;
		top: 2.26rem;
	}

	.gm-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.3rem;
		height: 1.08rem;
		z-index: 1;
		pointer-events: none;
	}

	.gm-rail {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.2rem;
		background: linear-gradient(#fffdf8, #f3e4ca);
		border-radius: 999px;
		box-shadow: 0 0.08rem 0 rgba(150, 110, 60, 0.18);
	}

	.gm-rail.r1 {
		top: 0.26rem;
	}

	.gm-rail.r2 {
		top: 0.68rem;
	}

	.gm-picket {
		position: absolute;
		top: 0;
		width: 0.44rem;
		height: 1.08rem;
		background: linear-gradient(#fffdf8, #f6e8d0);
		clip-path: polygon(50% 0, 100% 24%, 100% 100%, 0 100%, 0 24%);
	}

	.gm-flower {
		position: absolute;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f6a56b;
		box-shadow:
			0 -0.24rem 0 #fff6d8,
			0 0.24rem 0 #fff6d8,
			-0.24rem 0 0 #fff6d8,
			0.24rem 0 0 #fff6d8;
		z-index: 1;
	}

	.gm-flower.f1 {
		left: 4%;
		bottom: 0.55rem;
	}

	.gm-flower.f2 {
		left: 12%;
		bottom: 1.15rem;
		transform: scale(0.8);
		background: #f4a3a3;
	}

	.gm-flower.f3 {
		right: 5%;
		bottom: 0.6rem;
		background: #b99be6;
	}

	.gm-flower.f4 {
		right: 13%;
		bottom: 1.2rem;
		transform: scale(0.78);
	}

	.gm-butterfly {
		position: absolute;
		width: 0.74rem;
		height: 0.58rem;
		z-index: 3;
		animation: gm-flutter 2.7s ease-in-out infinite;
	}

	.gm-butterfly::before,
	.gm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.44rem;
		height: 0.56rem;
		border-radius: 60%;
		background: #f7c95c;
		box-shadow: inset 0 0 0 1.5px rgba(170, 110, 20, 0.25);
	}

	.gm-butterfly::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.gm-butterfly::after {
		right: 0;
		transform: rotate(18deg);
		background: #f4a3a3;
	}

	.gm-butterfly.bf1 {
		left: 38%;
		top: 2.05rem;
	}

	.gm-butterfly.bf2 {
		right: 36%;
		top: 0.95rem;
		animation-delay: -1.2s;
	}

	@keyframes gm-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.32rem, -0.3rem) rotate(8deg);
		}
	}

	.gm-basket {
		position: absolute;
		left: 6%;
		bottom: 0.95rem;
		width: 2.15rem;
		height: 1.2rem;
		border-radius: 0.2rem 0.2rem 0.8rem 0.8rem;
		background: repeating-linear-gradient(90deg, #cf9352 0 0.26rem, #b3763c 0.26rem 0.52rem);
		border: 1.5px solid #9a6231;
		box-shadow: 0 0.18rem 0 rgba(110, 70, 30, 0.3);
		z-index: 1;
	}

	.gm-basket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.66rem;
		width: 1.25rem;
		height: 0.78rem;
		transform: translateX(-50%);
		border: 2px solid #b3763c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.gm-basket::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.3rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow:
			0.55rem 0.06rem 0 #e4574f,
			1.05rem -0.04rem 0 #f0b23e,
			0.28rem 0.16rem 0 #e4574f;
		z-index: 1;
	}

	.gm-content {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.7rem;
		width: 100%;
		padding: clamp(4.5rem, 9vw, 5.3rem) 0.6rem 0.95rem;
	}

	.gm-table {
		position: relative;
		width: min(100%, 25rem);
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.gm-table-top {
		width: 100%;
		display: flex;
		justify-content: center;
		padding: clamp(0.42rem, 1.4vw, 0.75rem);
		border-radius: 1.05rem;
		border: 2px solid #9a6231;
		background: linear-gradient(#e2a86c, #c98548 55%, #b06f36);
		box-shadow:
			0 0.4rem 0 #8a5426,
			0 0.85rem 1.1rem rgba(110, 70, 30, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.32);
	}

	.gm-frame {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 1vw, 0.34rem);
		width: 100%;
		max-width: 22.4rem;
		padding: clamp(0.32rem, 1.2vw, 0.52rem);
		border-radius: 0.85rem;
		background: linear-gradient(135deg, #c78346, #a5652f);
		border: 3px solid #7d4c22;
		box-shadow: inset 0 0.18rem 0.4rem rgba(70, 35, 10, 0.32);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.gm-frame.good {
		border-color: #6fbf73;
		background: linear-gradient(135deg, #bfe4b8, #8fcf8a);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(40, 90, 45, 0.25),
			0 0 0 4px rgba(111, 191, 115, 0.24);
	}

	.gm-cell {
		position: relative;
		aspect-ratio: 1;
		min-width: 0;
		display: grid;
		place-items: center;
		border-radius: clamp(0.35rem, 1.4vw, 0.55rem);
		background: #fffaf0;
		border: 2px solid #e7c9a0;
		box-shadow: inset 0 0.12rem 0.25rem rgba(122, 84, 52, 0.12);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.gm-cell.empty {
		border: 2px dashed #e0ac3e;
		background: #fffdf7;
		box-shadow: none;
	}

	.gm-frame.good .gm-cell {
		border-color: #a8d6a0;
		border-style: solid;
		background: #fffaf0;
	}

	.gm-fruit {
		display: grid;
		place-items: center;
		width: 94%;
		height: 94%;
	}

	.gm-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gm-added {
		animation: gm-fill-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes gm-fill-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-14deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.12) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.gm-empty-dot {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(224, 172, 62, 0.3);
		box-shadow: 0 0 0 0.2rem rgba(224, 172, 62, 0.1);
	}

	.gm-table-legs {
		position: relative;
		width: calc(100% - 2.3rem);
		height: 0.88rem;
	}

	.gm-table-legs .l1,
	.gm-table-legs .l2 {
		position: absolute;
		top: 0;
		width: 0.9rem;
		height: 0.9rem;
		background: linear-gradient(#8f5a2b, #74441c);
		border-radius: 0 0 0.22rem 0.22rem;
		box-shadow: 0 0.14rem 0.16rem rgba(60, 35, 10, 0.2);
	}

	.gm-table-legs .l1 {
		left: 0.5rem;
	}

	.gm-table-legs .l2 {
		right: 0.5rem;
	}

	.gm-table-legs::before {
		content: '';
		position: absolute;
		left: 1.1rem;
		right: 1.1rem;
		top: 0.28rem;
		height: 0.22rem;
		background: #93602f;
		border-radius: 999px;
	}

	.gm-tile {
		border-radius: 0.9rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.08) 0 6px, transparent 6px 13px),
			linear-gradient(#e3a96e, #c98548);
		border: 2px solid #9c6230;
		box-shadow:
			0 0.28rem 0 #8a5426,
			inset 0 2px 0 rgba(255, 255, 255, 0.32);
		color: #fffdf7;
		font-size: clamp(1.55rem, 5vw, 1.85rem);
		text-shadow: 0 1px 0 rgba(110, 70, 30, 0.4);
	}

	.gm-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.28rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.25);
		color: #2d6b32;
		text-shadow: none;
	}

	.gm-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.28rem 0 #b93a34;
		color: #b93a34;
		text-shadow: none;
		animation: mt-shake 380ms ease;
	}

	/* ── B — Bunny's packing crate ─────────────────────────────────────────── */
	.pc-stage {
		background: linear-gradient(#f8e6c6 0%, #f1d8ae 100%);
		border-color: #d9b98a;
	}

	.pc-wall {
		position: absolute;
		inset: 0 0 42% 0;
		background:
			repeating-linear-gradient(to bottom, #f5e0bb 0 1.3rem, #e2c594 1.3rem calc(1.3rem + 2px)),
			linear-gradient(#f8e8ca, #eed4a9);
		z-index: 0;
	}

	.pc-sunbeam {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			112deg,
			rgba(255, 238, 178, 0) 26%,
			rgba(255, 238, 178, 0.34) 40%,
			rgba(255, 238, 178, 0) 56%
		);
		z-index: 1;
		pointer-events: none;
		animation: pc-beam 6s ease-in-out infinite alternate;
	}

	@keyframes pc-beam {
		from {
			opacity: 0.55;
		}
		to {
			opacity: 1;
		}
	}

	.pc-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 43%;
		background:
			repeating-linear-gradient(90deg, #c88f56 0 3.4rem, #b37b45 3.4rem calc(3.4rem + 2px)),
			linear-gradient(#c98f55, #a86c37);
		box-shadow: inset 0 0.22rem 0 rgba(90, 50, 20, 0.25);
		z-index: 0;
	}

	.pc-window {
		position: absolute;
		right: 4%;
		top: 0.8rem;
		width: clamp(3.6rem, 7.4vw, 5.2rem);
		height: clamp(2.9rem, 6vw, 3.9rem);
		border-radius: 0.55rem;
		border: 0.28rem solid #9a6231;
		background: linear-gradient(#bfe6ff 0%, #e8f7ff 60%, #d7efc0 60%, #bfe3a4 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.2rem 0 rgba(60, 35, 10, 0.25);
		z-index: 2;
		overflow: hidden;
	}

	.pc-window::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		transform: translateX(-50%);
		background: #b9834d;
		z-index: 2;
	}

	.pc-window::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 0;
		right: 0;
		height: 0.16rem;
		transform: translateY(-50%);
		background: #b9834d;
		z-index: 2;
	}

	.pc-window-sun {
		position: absolute;
		top: 0.42rem;
		right: 0.8rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffc94d 68%, #f5a623);
		box-shadow: 0 0 0.45rem rgba(255, 201, 77, 0.85);
		z-index: 1;
	}

	.pc-window-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		bottom: -24%;
		height: 56%;
		border-radius: 50% 50% 0 0;
		background: #9ecf84;
		z-index: 1;
	}

	.pc-bunting {
		position: absolute;
		top: 0.2rem;
		left: 0.45rem;
		right: 0.45rem;
		height: 1.3rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
		pointer-events: none;
	}

	.pc-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.16rem;
		border-radius: 999px;
		background: #8a5a2b;
	}

	.pc-flag {
		flex: 1 1 0;
		max-width: 1.7rem;
		height: 0.95rem;
		margin-top: var(--drop, 0px);
		background: var(--flag, #e4574f);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0;
		opacity: 0.96;
		animation: pc-flag-sway 3.4s ease-in-out infinite alternate;
	}

	.pc-flag:nth-child(2n) {
		animation-delay: -0.9s;
	}

	.pc-flag:nth-child(3n) {
		animation-delay: -1.7s;
	}

	@keyframes pc-flag-sway {
		from {
			transform: rotate(-3.5deg);
		}
		to {
			transform: rotate(3.5deg);
		}
	}

	.pc-shelf {
		position: absolute;
		left: 23%;
		top: 3.25rem;
		width: 6.2rem;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: linear-gradient(#b5783f, #8a5426);
		box-shadow: 0 0.16rem 0 rgba(60, 35, 10, 0.3);
		z-index: 2;
	}

	.pc-jar {
		position: absolute;
		bottom: 100%;
		width: clamp(0.85rem, 2.4vw, 1.05rem);
		height: var(--jh, 1.15rem);
		border-radius: 0.26rem 0.26rem 0.38rem 0.38rem;
		background: linear-gradient(
			180deg,
			rgba(255, 255, 255, 0.38) 0 22%,
			var(--jam, #e4574f) 22% 100%
		);
		border: 1.5px solid rgba(60, 35, 10, 0.35);
		box-shadow: inset 0.12rem 0 0 rgba(255, 255, 255, 0.22);
	}

	.pc-jar::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.8rem;
		height: 0.26rem;
		transform: translateX(-50%);
		border-radius: 0.14rem;
		background: #d9b98a;
		border: 1px solid rgba(110, 70, 30, 0.35);
	}

	.pc-jar:nth-child(1) {
		left: 6%;
	}

	.pc-jar:nth-child(2) {
		left: 38%;
	}

	.pc-jar:nth-child(3) {
		left: 70%;
	}

	.pc-bunny {
		position: absolute;
		left: 4%;
		top: 0.8rem;
		width: clamp(3rem, 9vw, 4.3rem);
		height: clamp(3rem, 9vw, 4.3rem);
		z-index: 2;
		transform-origin: 50% 90%;
	}

	.pc-bunny.hop {
		animation: pc-bunny-hop 520ms cubic-bezier(0.3, 1.4, 0.5, 1) 2 both;
	}

	@keyframes pc-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.7rem) rotate(-5deg);
		}
		70% {
			transform: translateY(0) rotate(2deg);
		}
	}

	.pc-bunny.oops {
		animation: pc-bunny-oops 420ms ease both;
	}

	@keyframes pc-bunny-oops {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		25% {
			transform: rotate(-6deg) translateX(-0.2rem);
		}
		60% {
			transform: rotate(5deg) translateX(0.2rem);
		}
	}

	.pc-bunny-in,
	.ml-bunny-in {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pc-bunny-in :global(svg),
	.ml-bunny-in :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pc-apron {
		position: absolute;
		left: 50%;
		bottom: -7%;
		width: 60%;
		height: 27%;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background:
			linear-gradient(#fdf3e3 0 24%, transparent 24%),
			repeating-linear-gradient(90deg, #f4a3a3 0 6px, #fbd7d0 6px 12px);
		border: 1.5px solid #d98b8b;
		box-shadow: 0 0.15rem 0 rgba(120, 60, 40, 0.2);
	}

	.pc-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 38%;
		width: 44%;
		height: 30%;
		transform: translateX(-50%);
		border-radius: 0.12rem 0.12rem 0.28rem 0.28rem;
		background: rgba(255, 255, 255, 0.5);
		border: 1px solid rgba(217, 139, 139, 0.6);
	}

	.pc-apron::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -22%;
		width: 72%;
		height: 30%;
		transform: translateX(-50%);
		border: 2px solid #e8a0a0;
		border-bottom: 0;
		border-radius: 0.4rem 0.4rem 0 0;
	}

	.pc-stack {
		position: absolute;
		left: 4%;
		bottom: 1rem;
		width: 4.6rem;
		height: 3.3rem;
		z-index: 2;
	}

	.pc-mini-crate {
		position: absolute;
		border-radius: 0.28rem;
		border: 2px solid #7d5228;
		background: repeating-linear-gradient(to bottom, #c98a4c 0 0.34rem, #9a6231 0.34rem 0.44rem);
		box-shadow:
			0 0.18rem 0 rgba(60, 35, 10, 0.3),
			inset 0 2px 0 rgba(255, 255, 255, 0.2);
	}

	.pc-mini-crate.m1 {
		left: 0;
		bottom: 0;
		width: 3rem;
		height: 1.5rem;
	}

	.pc-mini-crate.m2 {
		left: 0.45rem;
		bottom: 1.5rem;
		width: 2.3rem;
		height: 1.25rem;
		transform: rotate(-3deg);
	}

	.pc-mini-crate.m3 {
		left: 3.15rem;
		bottom: 0;
		width: 1.55rem;
		height: 1.15rem;
		transform: rotate(2deg);
	}

	.pc-straw {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.3rem;
		z-index: 1;
		background:
			repeating-linear-gradient(
				104deg,
				transparent 0 0.55rem,
				rgba(240, 210, 130, 0.7) 0.55rem 0.62rem,
				transparent 0.62rem 1.2rem
			),
			repeating-linear-gradient(
				76deg,
				transparent 0 0.8rem,
				rgba(226, 188, 102, 0.6) 0.8rem 0.86rem,
				transparent 0.86rem 1.6rem
			);
		pointer-events: none;
	}

	.pc-tuft {
		position: absolute;
		bottom: 0.55rem;
		width: 2.4rem;
		height: 0.8rem;
		z-index: 1;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(
			82deg,
			transparent 0 3px,
			#ecc97e 3px 4.5px,
			transparent 4.5px 7px
		);
		opacity: 0.9;
	}

	.pc-tuft.t1 {
		left: 14%;
	}

	.pc-tuft.t2 {
		right: 16%;
		transform: scaleX(-1);
	}

	.pc-content {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		padding: clamp(4.5rem, 9vw, 5.2rem) 0.6rem 1rem;
	}

	.pc-table {
		position: relative;
		width: min(100%, 24.6rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.7rem;
		padding: clamp(0.45rem, 1.5vw, 0.65rem) clamp(0.45rem, 1.5vw, 0.65rem)
			clamp(0.55rem, 1.8vw, 0.8rem);
		border-radius: 1.05rem;
		border: 2px solid #8a5426;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 3.1rem,
				rgba(90, 50, 15, 0.16) 3.1rem calc(3.1rem + 2px)
			),
			linear-gradient(#dba569, #c2854b 55%, #ab6f38);
		box-shadow:
			0 0.42rem 0 #74441c,
			0 0.9rem 1.2rem rgba(60, 35, 10, 0.32),
			inset 0 2px 0 rgba(255, 255, 255, 0.28);
	}

	.pc-crate {
		position: relative;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 1vw, 0.34rem);
		width: 100%;
		max-width: 22.2rem;
		padding: clamp(0.36rem, 1.4vw, 0.6rem);
		border-radius: 0.72rem;
		border: 3px solid #8a5426;
		background: repeating-linear-gradient(to bottom, #bd8044 0 0.42rem, #8e5c2d 0.42rem 0.56rem);
		box-shadow:
			0 0.32rem 0 #6f4620,
			inset 0 2px 0 rgba(255, 255, 255, 0.24);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.pc-crate.hot {
		border-color: #f5a623;
		box-shadow:
			0 0.32rem 0 #c9821f,
			0 0 0 4px rgba(245, 166, 35, 0.55),
			0 0 1.25rem 0.3rem rgba(245, 166, 35, 0.55),
			inset 0 0 1rem rgba(255, 214, 110, 0.55);
	}

	.pc-crate.good {
		border-color: #6fbf73;
		box-shadow:
			0 0.32rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.3),
			inset 0 2px 0 rgba(255, 255, 255, 0.24);
	}

	.pc-cell {
		position: relative;
		aspect-ratio: 1;
		min-width: 0;
		display: grid;
		place-items: center;
		border-radius: clamp(0.34rem, 1.4vw, 0.5rem);
		background: #fffaf0;
		border: 2px solid #e7c9a0;
		box-shadow: inset 0 0.12rem 0.25rem rgba(122, 84, 52, 0.12);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.pc-cell.empty {
		border: 2px dashed #e0ac3e;
		background: #fffdf7;
		box-shadow: none;
	}

	.pc-crate.hot .pc-cell.empty {
		border-color: #f5a623;
		background: #fff4d6;
		box-shadow: inset 0 0 0.6rem rgba(245, 166, 35, 0.35);
	}

	.pc-crate.good .pc-cell {
		border-color: #a8d6a0;
		border-style: solid;
		background: #fffaf0;
	}

	.pc-fruit {
		display: grid;
		place-items: center;
		width: 94%;
		height: 94%;
	}

	.pc-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pc-added {
		animation: pc-fill-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes pc-fill-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-14deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.12) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.pc-empty-dot {
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		border: 1.5px dashed #e0ac3e;
		background: rgba(224, 172, 62, 0.16);
	}

	.pc-stuck-tag {
		position: absolute;
		top: -0.72rem;
		right: 0.7rem;
		z-index: 5;
		padding: 0.14rem 0.55rem;
		border-radius: 0.5rem;
		background: #eef9ea;
		border: 2px solid #6fbf73;
		color: #2d6b32;
		font-size: 0.86rem;
		font-weight: 900;
		line-height: 1.25;
		transform: rotate(6deg);
		box-shadow: 0 0.16rem 0 #4f9a54;
		animation: pc-tag-stick 260ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		pointer-events: none;
	}

	@keyframes pc-tag-stick {
		0% {
			opacity: 0;
			transform: rotate(6deg) translateY(-0.5rem) scale(0.7);
		}
		100% {
			opacity: 1;
			transform: rotate(6deg) translateY(0) scale(1);
		}
	}

	.pc-tags {
		gap: clamp(0.35rem, 2vw, 0.85rem);
	}

	.pc-tile {
		min-width: clamp(3.2rem, 9vw, 3.6rem);
		min-height: clamp(3.2rem, 9vw, 3.6rem);
		border-radius: 0.72rem;
		background: linear-gradient(#f8e6bf, #eccd95);
		border: 2px solid #c69a58;
		box-shadow:
			0 0.26rem 0 #b48748,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		color: #6b4a2a;
		font-size: clamp(1.45rem, 4.6vw, 1.75rem);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
		touch-action: none;
	}

	.pc-tile::before {
		content: '';
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 0.42rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #b98b54;
		box-shadow: inset 0 0.1rem 0.12rem rgba(60, 35, 10, 0.45);
	}

	.pc-tile:nth-child(1) {
		transform: rotate(-3deg);
	}

	.pc-tile:nth-child(2) {
		transform: rotate(2.4deg);
	}

	.pc-tile:nth-child(3) {
		transform: rotate(-1.6deg);
	}

	.pc-tile:nth-child(4) {
		transform: rotate(2deg);
	}

	.pc-tile:nth-child(5) {
		transform: rotate(-2.2deg);
	}

	.pc-tile[data-dragging='true'] {
		opacity: 0.3;
	}

	.pc-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.26rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.25);
		color: #2d6b32;
		text-shadow: none;
		animation: pc-tag-pop 300ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes pc-tag-pop {
		0% {
			transform: scale(0.94) rotate(-4deg);
		}
		55% {
			transform: scale(1.08) rotate(2deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	.pc-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.26rem 0 #b93a34;
		color: #b93a34;
		text-shadow: none;
		animation: pc-tag-wobble 420ms ease both;
	}

	@keyframes pc-tag-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-6deg);
		}
		40% {
			transform: translateX(6px) rotate(5deg);
		}
		60% {
			transform: translateX(-4px) rotate(-4deg);
		}
		80% {
			transform: translateX(3px) rotate(3deg);
		}
	}

	.pc-drag-ghost {
		position: fixed;
		z-index: 200;
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.9rem;
		padding-top: 0.45rem;
		border-radius: 0.8rem;
		background: linear-gradient(#f8e6bf, #eccd95);
		border: 2px solid #c69a58;
		box-shadow:
			0 0.28rem 0 #b48748,
			0 0.6rem 1.1rem rgba(60, 35, 10, 0.32);
		color: #6b4a2a;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		pointer-events: none;
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.06);
	}

	.pc-drag-ghost.hot {
		background: linear-gradient(#fff1cf, #ffd98a);
		border-color: #f5a623;
		box-shadow:
			0 0.28rem 0 #c9821f,
			0 0 0 4px rgba(245, 166, 35, 0.45),
			0 0 1.15rem rgba(245, 166, 35, 0.7),
			0 0.6rem 1.1rem rgba(60, 35, 10, 0.28);
	}

	.pc-drag-ghost-hole {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		width: 0.5rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #b98b54;
		box-shadow: inset 0 0.1rem 0.12rem rgba(60, 35, 10, 0.45);
	}

	/* ── C — Moonlit lantern ten-frame ─────────────────────────────────────── */
	.ml-stage {
		background: linear-gradient(#3d2c70 0%, #2a214e 44%, #1a2238 62%, #14222d 100%);
		border-color: #3a2c66;
		box-shadow: inset 0 0.2rem 0.8rem rgba(0, 0, 0, 0.35);
	}

	.ml-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 64%;
		background:
			radial-gradient(circle at 86% 16%, rgba(255, 232, 160, 0.34), rgba(255, 232, 160, 0) 42%),
			linear-gradient(#12102f 0%, #1e174d 30%, #34246c 58%, #53377f 82%, #6b4788 100%);
		z-index: 0;
	}

	.ml-star {
		position: absolute;
		left: var(--sx, 10%);
		top: var(--sy, 1rem);
		width: var(--ss, 0.2rem);
		height: var(--ss, 0.2rem);
		border-radius: 50%;
		background: #fff6cf;
		box-shadow: 0 0 0.35rem 0.12rem rgba(255, 240, 180, 0.8);
		z-index: 1;
		animation: ml-twinkle 2.6s ease-in-out infinite;
		animation-delay: var(--sd, 0ms);
	}

	@keyframes ml-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.75);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	.ml-moonwrap {
		position: absolute;
		top: 0.55rem;
		right: 3.5%;
		width: clamp(2rem, 6vw, 2.6rem);
		height: clamp(2rem, 6vw, 2.6rem);
		z-index: 2;
	}

	.ml-moon {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 32%, #fffbe0, #ffe89a 55%, #f5c95c);
		box-shadow:
			0 0 0 0.3rem rgba(255, 232, 154, 0.16),
			0 0 1.3rem 0.35rem rgba(255, 226, 150, 0.55);
		animation: ml-moon-glow 3.8s ease-in-out infinite;
	}

	.ml-moon::after {
		content: '';
		position: absolute;
		top: 0.08rem;
		right: -0.16rem;
		width: 82%;
		height: 82%;
		border-radius: 50%;
		background: #221a52;
	}

	@keyframes ml-moon-glow {
		0%,
		100% {
			filter: brightness(1);
			transform: scale(1);
		}
		50% {
			filter: brightness(1.14);
			transform: scale(1.04);
		}
	}

	.ml-cloud {
		position: absolute;
		border-radius: 999px;
		background: rgba(136, 116, 206, 0.32);
		z-index: 1;
		animation: ml-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ml-cloud::before,
	.ml-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: rgba(136, 116, 206, 0.32);
	}

	.ml-cloud.c1 {
		top: 3.9rem;
		left: 18%;
		width: 3.4rem;
		height: 0.85rem;
	}

	.ml-cloud.c2 {
		top: 2.6rem;
		right: 20%;
		width: 2.6rem;
		height: 0.72rem;
		animation-duration: 13s;
		animation-delay: -2s;
	}

	.ml-cloud.c3 {
		top: 4.7rem;
		left: 56%;
		width: 2.2rem;
		height: 0.6rem;
		animation-duration: 9s;
		animation-delay: -1s;
	}

	.ml-cloud::before {
		left: 16%;
		top: -55%;
		width: 46%;
		height: 110%;
	}

	.ml-cloud::after {
		right: 14%;
		top: -36%;
		width: 36%;
		height: 90%;
	}

	@keyframes ml-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	.ml-hill {
		position: absolute;
		border-radius: 50%;
		z-index: 1;
	}

	.ml-hill.h1 {
		top: 2.9rem;
		left: -12%;
		width: 66%;
		height: 4.4rem;
		background: linear-gradient(#231c52, #1a1542);
	}

	.ml-hill.h2 {
		top: 3.1rem;
		right: -10%;
		width: 60%;
		height: 4rem;
		background: linear-gradient(#2a225c, #1e1848);
	}

	.ml-tree {
		position: absolute;
		width: 3.2rem;
		height: 3.9rem;
		z-index: 1;
	}

	.ml-tree.t1 {
		left: 10%;
		top: 1.95rem;
		transform: scale(0.95);
	}

	.ml-tree.t2 {
		right: 12%;
		top: 2.05rem;
		transform: scale(0.85);
	}

	.ml-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 1.65rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: #16122f;
	}

	.ml-canopy {
		position: absolute;
		border-radius: 50%;
		background: #181435;
		box-shadow: inset -0.18rem -0.22rem 0 rgba(8, 6, 24, 0.4);
	}

	.ml-canopy.c1 {
		left: 0;
		top: 1rem;
		width: 1.75rem;
		height: 1.7rem;
	}

	.ml-canopy.c2 {
		right: 0;
		top: 0.85rem;
		width: 1.8rem;
		height: 1.75rem;
	}

	.ml-canopy.c3 {
		left: 50%;
		top: 0.08rem;
		width: 2rem;
		height: 1.85rem;
		transform: translateX(-50%);
	}

	.ml-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 5.4rem;
		background: linear-gradient(#1d3140, #12222d 75%, #0f1c26);
		z-index: 1;
	}

	.ml-grass::before {
		content: '';
		position: absolute;
		left: -5%;
		right: -5%;
		top: -0.45rem;
		height: 1rem;
		border-radius: 50%;
		background: #1d3140;
	}

	.ml-lanterns {
		position: absolute;
		inset: 0 0 auto 0;
		height: 4.2rem;
		z-index: 3;
		pointer-events: none;
	}

	.ml-lantern-string {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 0.25rem;
		height: 2.2rem;
		border-bottom: 2px solid rgba(255, 226, 170, 0.45);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
	}

	.ml-lantern {
		position: absolute;
		left: var(--lx, 50%);
		top: var(--ly, 2rem);
		width: 0.8rem;
		height: 1rem;
		margin-left: -0.4rem;
		border-radius: 0.32rem 0.32rem 0.42rem 0.42rem;
		background: radial-gradient(circle at 50% 45%, #fff6c2, #ffcf5c 45%, #f59a1f 88%);
		box-shadow:
			0 0 0.5rem 0.16rem rgba(255, 196, 80, 0.65),
			0 0 1.35rem 0.32rem rgba(255, 160, 50, 0.32);
		animation: ml-lantern-flicker 2.8s ease-in-out infinite;
		animation-delay: var(--ld, 0ms);
	}

	.ml-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.56rem;
		height: 0.24rem;
		transform: translateX(-50%);
		border-radius: 0.12rem 0.12rem 0 0;
		background: #6b4a2a;
	}

	.ml-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.18rem;
		width: 0.24rem;
		height: 0.2rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.12rem 0.12rem;
		background: #6b4a2a;
	}

	@keyframes ml-lantern-flicker {
		0%,
		100% {
			opacity: 0.82;
			transform: scale(0.97);
			filter: brightness(0.95);
		}
		35% {
			opacity: 1;
			transform: scale(1.05);
			filter: brightness(1.18);
		}
		65% {
			opacity: 0.92;
			transform: scale(1);
			filter: brightness(1.04);
		}
	}

	.ml-bunny {
		position: absolute;
		left: 3.5%;
		top: 2.45rem;
		width: clamp(2.9rem, 7.4vw, 3.8rem);
		height: clamp(2.9rem, 7.4vw, 3.8rem);
		z-index: 3;
		transform-origin: 50% 90%;
	}

	.ml-bunny.joy {
		animation: ml-bunny-hop 520ms cubic-bezier(0.3, 1.4, 0.5, 1) 2 both;
	}

	.ml-bunny.oops {
		animation: pc-bunny-oops 420ms ease both;
	}

	@keyframes ml-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.65rem) rotate(-6deg);
		}
		70% {
			transform: translateY(0) rotate(2deg);
		}
	}

	.ml-nightcap {
		position: absolute;
		top: -20%;
		left: 50%;
		width: 62%;
		height: 44%;
		transform: translateX(-50%) rotate(-8deg);
		border-radius: 60% 60% 40% 40% / 80% 80% 30% 30%;
		background: linear-gradient(135deg, #7c6ae0, #45358f);
		border-bottom: 0.2rem solid #fff4d6;
		box-shadow: 0 0.12rem 0.3rem rgba(10, 8, 30, 0.45);
	}

	.ml-nightcap::after {
		content: '';
		position: absolute;
		right: -8%;
		top: -10%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #fff4d6;
		box-shadow: 0 0 0.35rem rgba(255, 240, 200, 0.75);
	}

	.ml-fireflies {
		position: absolute;
		inset: 0;
		z-index: 5;
		pointer-events: none;
	}

	.ml-firefly {
		position: absolute;
		left: var(--fx, 10%);
		top: var(--fy, 6rem);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbd0, #ffd66e 55%, #f5a623);
		box-shadow: 0 0 0.55rem 0.2rem rgba(255, 214, 110, 0.75);
		animation: ml-firefly-drift 4.2s ease-in-out infinite;
		animation-delay: var(--fd, 0ms);
	}

	.ml-stage.lit .ml-firefly {
		animation-name: ml-firefly-gather;
		animation-duration: 1.25s;
	}

	@keyframes ml-firefly-drift {
		0%,
		100% {
			transform: translate(0, 0) scale(0.85);
			opacity: 0.55;
		}
		50% {
			transform: translate(0.5rem, -0.6rem) scale(1.15);
			opacity: 1;
		}
	}

	@keyframes ml-firefly-gather {
		0% {
			transform: translate(0, 0) scale(1);
			opacity: 0.9;
		}
		100% {
			transform: translate(var(--gx), var(--gy)) scale(1.25);
			opacity: 1;
		}
	}

	.ml-content {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: clamp(5.4rem, 9vw, 6.1rem) 0.6rem 1rem;
	}

	.ml-board {
		position: relative;
		display: flex;
		justify-content: center;
		width: min(100%, 24.2rem);
	}

	.ml-board-glow {
		position: absolute;
		inset: -1.1rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 50%,
			rgba(255, 196, 90, 0.3),
			rgba(255, 196, 90, 0) 68%
		);
		z-index: 0;
		filter: blur(4px);
	}

	.ml-frame {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.22rem, 1vw, 0.38rem);
		width: 100%;
		max-width: 21.8rem;
		padding: clamp(0.36rem, 1.3vw, 0.56rem);
		border-radius: 1.05rem;
		background: linear-gradient(135deg, #6a4a22, #4a3218 55%, #3a2712);
		border: 3px solid #a8783a;
		box-shadow:
			0 0.4rem 0 #23160a,
			0 0 1.6rem rgba(255, 190, 80, 0.2),
			inset 0 0 1.2rem rgba(255, 196, 90, 0.14);
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease;
	}

	.ml-frame.good {
		border-color: #6fbf73;
		background: linear-gradient(135deg, #575a2c, #3d4a22 55%, #2f3a1a);
		box-shadow:
			0 0.4rem 0 #1f2a12,
			0 0 0 4px rgba(111, 191, 115, 0.35),
			0 0 1.8rem rgba(255, 214, 110, 0.55);
	}

	.ml-cell {
		position: relative;
		aspect-ratio: 1;
		min-width: 0;
		display: grid;
		place-items: center;
		border-radius: clamp(0.42rem, 1.8vw, 0.62rem);
		background: radial-gradient(circle at 50% 42%, #4a3a6e, #2a2148 75%);
		border: 2px solid #7a5a36;
		box-shadow: inset 0 0.1rem 0.4rem rgba(10, 8, 30, 0.5);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.ml-cell.shown {
		background: radial-gradient(circle at 50% 45%, #7a5a3a, #4b361f 78%);
		border-color: #c99852;
	}

	.ml-cell.empty {
		border: 2px dashed #e0ac3e;
		background: radial-gradient(circle at 50% 45%, rgba(40, 32, 78, 0.9), rgba(20, 16, 46, 0.92));
		box-shadow: inset 0 0 0.6rem rgba(10, 8, 30, 0.7);
	}

	.ml-cell.added {
		background: radial-gradient(circle at 50% 45%, #fff3c4, #ffd166 58%, #f5a623 100%);
		border-color: #ffe08a;
		box-shadow:
			0 0 0 2px rgba(255, 214, 110, 0.5),
			0 0 1rem rgba(255, 196, 80, 0.7);
	}

	.ml-frame.good .ml-cell {
		border-color: #a8d6a0;
	}

	.ml-frame.good .ml-cell.added {
		border-color: #ffe08a;
	}

	.ml-fruit {
		display: grid;
		place-items: center;
		width: 90%;
		height: 90%;
	}

	.ml-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ml-cell.shown .ml-fruit {
		filter: drop-shadow(0 0 0.3rem rgba(255, 200, 100, 0.65));
	}

	.ml-added {
		animation: ml-light-up 360ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes ml-light-up {
		0% {
			opacity: 0;
			transform: scale(0.3) rotate(-10deg);
			filter: brightness(2.2);
		}
		60% {
			opacity: 1;
			transform: scale(1.12) rotate(3deg);
			filter: brightness(1.45);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
			filter: brightness(1) drop-shadow(0 0 0.25rem rgba(120, 70, 10, 0.4));
		}
	}

	.ml-empty-lantern {
		position: relative;
		width: 0.68rem;
		height: 0.86rem;
		border-radius: 0.28rem 0.28rem 0.36rem 0.36rem;
		border: 2px dashed #c9973e;
		opacity: 0.72;
	}

	.ml-empty-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.34rem;
		height: 0.2rem;
		transform: translateX(-50%);
		border-radius: 0.12rem 0.12rem 0 0;
		background: #c9973e;
	}

	.ml-tile {
		border-radius: 0.9rem;
		background: linear-gradient(#ffe08a, #f5b43c 55%, #e59426);
		border: 2px solid #c9821f;
		box-shadow:
			0 0.28rem 0 #9a6320,
			0 0 0.85rem rgba(255, 196, 80, 0.55),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
		color: #4a2a08;
		font-size: clamp(1.55rem, 5vw, 1.85rem);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
	}

	.ml-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.28rem 0 #4f9a54,
			0 0 0.9rem rgba(111, 191, 115, 0.6);
		color: #2d6b32;
		text-shadow: none;
		animation: ml-tile-pop 300ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	@keyframes ml-tile-pop {
		0% {
			transform: scale(0.94);
		}
		55% {
			transform: scale(1.06);
		}
		100% {
			transform: scale(1);
		}
	}

	.ml-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.28rem 0 #b93a34;
		color: #b93a34;
		text-shadow: none;
		animation: ml-tile-wobble 380ms ease both;
	}

	@keyframes ml-tile-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-3deg);
		}
		40% {
			transform: translateX(5px) rotate(3deg);
		}
		60% {
			transform: translateX(-3px) rotate(-2deg);
		}
		80% {
			transform: translateX(3px) rotate(2deg);
		}
	}

	.ml-ribbon {
		background: linear-gradient(135deg, #fff0b0, #c9edb4);
		border-color: #6fbf73;
		color: #2d5a1e;
		box-shadow:
			0 0 0.9rem rgba(255, 214, 110, 0.65),
			0 0.18rem 0 rgba(60, 110, 40, 0.35);
	}

	/* ── Floating prototype switcher (dev only) ───────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		max-width: calc(100vw - 1rem);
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
		flex: none;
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

	.proto-switcher-tabs {
		display: flex;
		align-items: center;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0;
		border: 0;
		border-radius: 999px;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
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
			padding: 0.85rem 0.6rem 0.8rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.proto-kicker {
			font-size: 0.68rem;
		}
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.32rem;
			padding: 0.28rem 0.34rem;
		}
		.proto-switcher-label {
			min-width: 7.6rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.7rem;
		}
		.cue-grid {
			gap: 0.35rem;
		}
		.cue-item {
			padding: 0.38rem 0.2rem 0.34rem;
		}
		.cue-art {
			width: 2.6rem;
			height: 2.6rem;
		}
		.cue-item code {
			font-size: 0.58rem;
		}
		.cue-shared {
			font-size: 0.55rem;
		}
		.feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
		}
		/* A */
		.gm-sunwrap {
			top: 0.3rem;
			left: 15%;
			width: 2.6rem;
			height: 2.6rem;
		}
		.gm-tree.t1 {
			left: 0.5%;
			transform: scale(0.74);
			transform-origin: 0 100%;
		}
		.gm-tree.t2 {
			display: none;
		}
		.gm-tree.t3 {
			transform: scale(0.86);
			transform-origin: 100% 100%;
		}
		.gm-fence {
			top: 2.8rem;
		}
		.gm-butterfly.bf1 {
			top: 1.75rem;
		}
		.gm-butterfly.bf2 {
			top: 0.75rem;
		}
		.gm-cloud.c1 {
			left: 34%;
			top: 1.05rem;
		}
		.gm-cloud.c2 {
			right: 30%;
			top: 0.35rem;
		}
		.gm-basket {
			left: 3%;
			bottom: 0.6rem;
			transform: scale(0.86);
			transform-origin: 0 100%;
		}
		.gm-flower.f1 {
			bottom: 0.3rem;
		}
		.gm-flower.f3 {
			bottom: 0.35rem;
		}
		.gm-content {
			gap: 0.55rem;
		}
		.gm-picket {
			width: 0.34rem;
		}
		/* B */
		.pc-bunting {
			top: 0.15rem;
			left: 0.35rem;
			right: 0.35rem;
		}
		.pc-shelf {
			left: 21%;
			top: 2.95rem;
			width: 4.5rem;
		}
		.pc-jar {
			height: calc(var(--jh, 1.15rem) * 0.76);
		}
		.pc-window {
			top: 0.7rem;
		}
		.pc-bunny {
			top: 0.72rem;
		}
		.pc-stack {
			left: 1%;
			bottom: 0.35rem;
			transform: scale(0.72);
			transform-origin: 0 100%;
		}
		.pc-content {
			padding-bottom: 0.85rem;
		}
		.pc-table {
			gap: 0.55rem;
		}
		.pc-drag-ghost {
			width: 3.5rem;
			height: 3.5rem;
			font-size: 1.7rem;
		}
		/* C */
		.ml-tree.t1 {
			left: 5%;
			transform: scale(0.74);
			transform-origin: 0 100%;
		}
		.ml-tree.t2 {
			right: 5%;
			transform: scale(0.7);
			transform-origin: 100% 100%;
		}
		.ml-cloud.c1 {
			left: 26%;
			top: 3.7rem;
		}
		.ml-cloud.c2 {
			right: 24%;
			top: 2.5rem;
		}
		.ml-cloud.c3 {
			display: none;
		}
		.ml-lantern {
			width: 0.68rem;
			height: 0.86rem;
			margin-left: -0.34rem;
		}
		.ml-bunny {
			left: 3%;
			top: 2.5rem;
		}
		.ml-moonwrap {
			right: 3%;
		}
		.ml-board-glow {
			inset: -0.7rem;
		}
		.ml-content {
			gap: 0.6rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*),
		.proto-switcher :where(*)::before,
		.proto-switcher :where(*)::after {
			animation: none !important;
			transition: none !important;
		}
		.mt-burst {
			display: none !important;
		}
		.mt-spark {
			animation: none !important;
		}
		.mt-tile.good,
		.gm-added,
		.pc-added,
		.ml-added,
		.gm-tile.wrong,
		.pc-tile.wrong,
		.ml-tile.wrong,
		.pc-stuck-tag {
			animation: none !important;
		}
		.pc-stuck-tag {
			opacity: 1;
			transform: rotate(6deg);
		}
		.proto-ribbon {
			opacity: 1;
			transform: translateX(-50%);
		}
		.pc-bunny.hop,
		.pc-bunny.oops,
		.ml-bunny.joy,
		.ml-bunny.oops {
			transform: none;
		}
		.pc-tile[data-dragging='true'] {
			opacity: 0.3;
		}
	}
</style>
