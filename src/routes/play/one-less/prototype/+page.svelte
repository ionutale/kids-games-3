<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One less redesign, round 4 (farm-shop iterations).
	 * New direction from the user: a crate of fruit → move one fruit into a
	 * basket → select how many fruit remain. Three farm-shop variations over
	 * the same four demo boards, using the shared realistic fruit.* stickers
	 * and (in A only) the shared realistic bunny face.happy:
	 *   A Farmer's market stall     — awning stall, FARM FRESH sign, produce, sunflowers, Bunny the farmer, wicker basket.
	 *   B Supermarket produce aisle — grocery shelves, FRESH PRODUCE sign, price strips, tiles, lights, shopping basket.
	 *   C Veggie-box packing bench  — timber barn bench, window, shelves, tools, chalkboard − 1, open delivery box stamped ✓.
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
		type OneLessDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/one-less-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const LAND_MS = 420;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8];
	const SM_ROW1 = ['jar', 'box', 'bottle', 'box', 'jar', 'bottle', 'box', 'jar'];
	const SM_ROW2 = ['box', 'bottle', 'jar', 'box', 'bottle', 'box', 'jar', 'bottle'];
	const PREFIX: Record<PrototypeMechanicKey, string> = { A: 'fm', B: 'sm', C: 'vb' };
	const BASKET_WORD: Record<PrototypeMechanicKey, string> = {
		A: 'wicker basket',
		B: 'shopping basket',
		C: 'delivery box'
	};

	type ShopFeedback = 'correct' | 'wrong' | null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(PREFIX[iteration]);
	const basketWord = $derived(BASKET_WORD[iteration]);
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
	const timers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}
	function equationFor(board: OneLessDemoBoard, feedback: ShopFeedback): string {
		return feedback === 'correct'
			? `${board.shown} − 1 = ${board.answer}`
			: `${board.shown} − 1 = ?`;
	}

	// ── Shared two-phase game state (move one fruit → choose how many remain) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<ShopFeedback>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);
	let moved = $state(false);
	let landing = $state(false);
	let tossing = $state(false);

	// Pointer drag state (move phase only)
	let dragActive = $state(false);
	let dragIndex = $state<number | null>(null);
	let hoverBasket = $state(false);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let dragged = false;
	let suppressClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const pipCount = $derived(pips.filter(Boolean).length);
	const basketLabel = $derived(
		moved ? `${basketWord} with 1 ${current.fruit}` : `Empty ${basketWord}`
	);
	const helper = $derived.by(() => {
		const c = current;
		if (feedback === 'correct') {
			if (iteration === 'A')
				return `One less than ${c.shown} is ${c.answer}! The crate has ${c.answer} left.`;
			if (iteration === 'B')
				return `One less than ${c.shown} is ${c.answer}! ${c.answer} fruit left at the special price.`;
			return `One less than ${c.shown} is ${c.answer}! ${c.answer} fruit packed for delivery.`;
		}
		if (feedback === 'wrong')
			return 'Not one less — count the fruit left in the crate, then tap the right number.';
		if (dragActive) {
			if (iteration === 'A')
				return hoverBasket
					? 'Release to drop it in the wicker basket!'
					: 'Drag the fruit into the wicker basket…';
			if (iteration === 'B')
				return hoverBasket
					? 'Release to drop it in the shopping basket!'
					: 'Drag the fruit into the shopping basket…';
			return hoverBasket
				? 'Release to pack it in the delivery box!'
				: 'Drag the fruit into the delivery box…';
		}
		if (moved) return 'How many fruit are left in the crate? Tap the number.';
		if (iteration === 'A')
			return 'Count the fruit in the crate. Move one fruit into the wicker basket — drag it or tap it.';
		if (iteration === 'B')
			return 'Count the fruit in the crate. Move one fruit into the shopping basket — drag it or tap it.';
		return 'Count the fruit in the crate. Pack one fruit into the delivery box — drag it or tap it.';
	});

	function resetDrag(): void {
		pointerId = -1;
		dragged = false;
		dragIndex = null;
		dragActive = false;
		hoverBasket = false;
		ghost = null;
	}
	function startActive(): void {
		timers.clear();
		resetDrag();
		suppressClick = false;
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
		moved = false;
		landing = false;
		tossing = false;
	}
	function moveOne(): void {
		if (!alive || done || moved || feedback !== null) return;
		resetDrag();
		moved = true;
		landing = true;
		tossing = true;
		timers.later(LAND_MS, () => {
			if (!alive) return;
			landing = false;
			tossing = false;
		});
	}
	function pick(value: number): void {
		if (!alive || done || !moved || feedback !== null) return;
		const b = board;
		const c = current;
		if (value === c.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			timers.later(ADVANCE_MS, () => {
				if (!alive) return;
				pips = pips.map((filled, index) => (index === b ? true : filled));
				feedback = null;
				right = null;
				landing = false;
				tossing = false;
				if (b + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board = b + 1;
					moved = false;
					wrong = null;
				}
			});
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				if (!alive) return;
				feedback = null;
				wrong = null;
			});
		}
	}

	function overBasket(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const under = document.elementFromPoint(x, y) as Element | null;
		return !!under?.closest?.('.basket[data-drop="basket"]');
	}
	function onFruitDown(event: PointerEvent, index: number): void {
		if (!alive || done || feedback !== null || moved || dragActive) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		dragged = false;
		dragActive = false;
		dragIndex = index;
		hoverBasket = false;
		ghost = null;
	}
	function onWindowMove(event: PointerEvent): void {
		if (!alive || pointerId === -1 || event.pointerId !== pointerId) return;
		if (done || feedback !== null || moved) {
			resetDrag();
			return;
		}
		if (!dragged) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_THRESHOLD) return;
			dragged = true;
			dragActive = true;
			landing = false;
		}
		ghost = { x: event.clientX, y: event.clientY };
		hoverBasket = overBasket(event.clientX, event.clientY);
	}
	function onWindowUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasDragged = dragged;
		const over = wasDragged && alive ? overBasket(event.clientX, event.clientY) : false;
		resetDrag();
		if (!wasDragged) return;
		suppressClick = true;
		timers.later(0, () => {
			suppressClick = false;
		});
		if (over && !done && feedback === null && !moved) moveOne();
	}
	function onWindowCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}
	function onFruitClick(): void {
		if (!alive || suppressClick || dragActive) return;
		moveOne();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
			resetDrag();
			suppressClick = false;
			iteration = key;
			startActive();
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
		startActive();
	}
	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	const statePanel = $derived.by(() => {
		const c = current;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : equationFor(c, feedback),
			progress: done ? '—' : `${feedback === 'correct' ? 1 : 0} / 1`,
			choice:
				done || feedback === null
					? '—'
					: feedback === 'correct'
						? `Picked ${c.answer} ✓`
						: `Picked ${wrong} · not one less`,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

<svelte:head>
	<title>Lumi — One less redesign round 4 (farm-shop iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 4 (farm-shop iterations) · not shipped</span>
		<h1>One less — farm-shop iterations</h1>
		<p>
			Learning goal: <strong>{m.oless_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>oless_prompt_lead</code>/<code>
				oless_prompt_word
			</code>/<code>oless_prompt_tail</code>
			({m.oless_prompt_lead()}{m.oless_prompt_word()}{m.oless_prompt_tail()}) and hint
			<code>oless_hint</code>
			({m.oless_hint()}). After the round-3 pond iterations, the user asked for a new direction:
			<strong>
				a crate of fruit → move one fruit into a basket → select how many fruit remain
			</strong>
			— a supermarket or a farmer selling fruit and vegetables. Round 4 prototypes three concrete farm-shop
			variations over the same four demo boards — Board 1 Level 1 / apple / shown 3 → one less 2 (options
			4, 2), Board 2 Level 4 / banana / shown 5 → one less 4 (options 2, 4, 6), Board 3 Level 7 / lemon
			/ shown 7 → one less 6 (options 5, 6, 8), Board 4 Level 10 / watermelon / shown 9 → one less 8 (options
			7, 10, 8, 6). Every iteration shares the same two-phase mechanic: a crate holds the shown fruit
			with a small count chip and an empty basket sits beside it, while the wooden numeral tags in a tray
			below are greyed out and disabled. The child moves exactly one fruit into the basket — drag (8 px
			lift, fruit ghost, dimmed source, honey-hot drop zone, calm drop-away cancels with no penalty) or
			tap (the fruit arcs into the basket and the basket wiggles). The crate then shows one less fruit
			with a dashed empty spot where it sat, the count chip shows “?”, the basket holds one fruit and
			the numeral tags wake up. Tapping the right tag (
			<code>shown − 1</code>) hops the tag green, greens the crate, bursts 6 sparks, plays
			<code>correctTap</code>
			“Yes!”, turns the helper green with <code>One less than shown is answer!</code>, holds 1040 ms
			with the honey pip still empty, then fills the pip and advances. A wrong tag corals and
			shakes, plays <code>tryAgain</code>
			“Try again!”, counts a miss and locks every tag for 900 ms while the crate stays at one less; after
			the lock the tags stay usable. There is no fail state.
			<strong>A Farmer's market stall</strong>
			— honey-wood and red-cream striped awning with bunting, a hanging FARM FRESH sign, produce baskets
			of extra fruit and vegetables, sunflowers, sunny sky with sun and two drifting clouds, a slatted
			farm crate on a trestle table, a round wicker basket with handle, wooden price tags on a tray, and
			the shared realistic bunny <code>face.happy</code> as the friendly farmer peeking behind the
			stall (hops on a right tag, oops-wobbles on a wrong one).
			<strong>B Supermarket produce aisle</strong>
			— bright grocery aisle with shelf rows of jars, bottles and boxes, a hanging FRESH PRODUCE sign,
			price strips, clean tiled floor, ceiling light bars and a soft sunbeam, a produce crate on a display
			table, a teal shopping basket with handles, red price-tag numerals on a checkout ledge, and a honey
			“SPECIAL” star sticker on a right tag; no bunny. <strong>C Veggie-box packing bench</strong>
			— cozy timber barn packing bench with a window onto sky, sun and clouds, shelves of seed packets
			and jars, hanging tools, straw and extra vegetables, a wooden crate, an open delivery box with tissue
			paper and flaps, and dark chalk tags on a twine tray beside a little chalkboard showing “− 1”; on
			a right tag the delivery box lid flaps wiggle, a honey ✓ stamp thumps onto the box and the crate
			greens; no bunny. Shared art only: the 10 approved shared realistic <code>fruit.*</code>
			stickers via <code>FruitArt</code> and the shared realistic bunny <code>face.happy</code> sticker
			in A only — no new stickers, art keys or messages. Every iteration ends with Confetti (skipped under
			reduced motion), a dashed wooden win frame with realistic apple + watermelon, 3 stars and Play again.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One less farm-shop iterations">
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
			{#if done}
				<div class="proto-done">
					<Confetti />
					<div class="win-art {prefix}-win-art" aria-hidden="true">
						<span class="win-cue"><FruitArt fruit="apple" /></span>
						<span class="win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn play-again" type="button" onclick={startActive}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.oless_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p
					class="{prefix}-helper helper"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					class:hint={dragActive && feedback === null}
					aria-live="polite"
				>
					{helper}
				</p>
				<div class="pips {prefix}-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="pip" class:full={filled}></span>
					{/each}
				</div>

				<div
					class="stage {prefix}-stage"
					data-variant={iteration}
					data-board={board + 1}
					data-phase={moved ? 'choose' : 'move'}
					data-feedback={feedback ?? ''}
					data-dragging={dragActive ? 'true' : 'false'}
					data-hover={dragActive && hoverBasket ? 'basket' : ''}
					role="group"
					aria-label={`${active.label} — board ${board + 1}`}
				>
					{#if iteration === 'A'}
						<span class="fm-sky" aria-hidden="true"></span>
						<span class="fm-sun-glow" aria-hidden="true"></span>
						<span class="fm-sun" aria-hidden="true"></span>
						<span class="fm-cloud c1" aria-hidden="true"></span>
						<span class="fm-cloud c2" aria-hidden="true"></span>
						<span class="fm-awning" aria-hidden="true"></span>
						<span class="fm-bunting" aria-hidden="true">
							{#each BUNTING as n (n)}<i></i>{/each}
						</span>
						<span class="fm-sign" aria-hidden="true">FARM FRESH</span>
						<div class="fm-produce" aria-hidden="true">
							<span class="fm-bg-basket b1">
								<FruitArt fruit="orange" i={0} /><FruitArt fruit="pear" i={1} /><FruitArt
									fruit="apple"
									i={2}
								/>
							</span>
							<span class="fm-veg">
								<i class="fm-carrot c1"></i><i class="fm-carrot c2"></i><i class="fm-tomato"></i><i
									class="fm-cabbage"
								></i>
							</span>
							<span class="fm-bg-basket b2">
								<FruitArt fruit="grapes" i={3} /><FruitArt fruit="strawberry" i={4} /><FruitArt
									fruit="peach"
									i={5}
								/>
							</span>
						</div>
						<span class="fm-sunflower s1" aria-hidden="true"><i></i></span>
						<span class="fm-sunflower s2" aria-hidden="true"><i></i></span>
						<div
							class="fm-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label="Bunny the stall farmer" />
						</div>
						<span class="fm-table" aria-hidden="true"></span>
					{:else if iteration === 'B'}
						<span class="sm-wall" aria-hidden="true"></span>
						<span class="sm-ceiling" aria-hidden="true"></span>
						<span class="sm-light l1" aria-hidden="true"></span>
						<span class="sm-light l2" aria-hidden="true"></span>
						<span class="sm-sunbeam" aria-hidden="true"></span>
						<span class="sm-sunbeam s2" aria-hidden="true"></span>
						<div class="sm-aisle-sign" aria-hidden="true">FRESH PRODUCE</div>
						<div class="sm-shelf row1" aria-hidden="true">
							{#each range(8) as n (n)}<i class="sm-item {SM_ROW1[n % SM_ROW1.length]}"></i>{/each}
							<span class="sm-price-strip"></span><span class="sm-price-strip p2"></span>
						</div>
						<div class="sm-shelf row2" aria-hidden="true">
							{#each range(8) as n (n)}<i class="sm-item {SM_ROW2[n % SM_ROW2.length]}"></i>{/each}
							<span class="sm-price-strip p3"></span>
						</div>
						<span class="sm-tiles" aria-hidden="true"></span>
						<span class="sm-table" aria-hidden="true"></span>
					{:else}
						<span class="vb-wall" aria-hidden="true"></span>
						<div class="vb-window" aria-hidden="true">
							<span class="vb-window-sun"></span>
							<span class="vb-window-cloud"></span>
						</div>
						<div class="vb-chalkboard" aria-hidden="true"><span class="vb-chalk">− 1</span></div>
						<span class="vb-tools" aria-hidden="true">
							<i class="vb-tool trowel"></i><i class="vb-tool rake"></i>
						</span>
						<div class="vb-shelf" aria-hidden="true">
							<i class="vb-seed s1"></i><i class="vb-seed s2"></i><i class="vb-jar j1"></i><i
								class="vb-jar j2"
							></i><i class="vb-seed s3"></i><i class="vb-jar j3"></i><i class="vb-seed s4"></i>
							<span class="vb-shelf-board"></span>
						</div>
						<span class="vb-straw left" aria-hidden="true"></span>
						<span class="vb-straw right" aria-hidden="true"></span>
						<div class="vb-produce" aria-hidden="true">
							<span class="vb-veg">
								<i class="vb-tomato v1"></i><i class="vb-cabbage v2"></i><i class="vb-carrot v3"
								></i>
							</span>
							<span class="vb-bg-basket">
								<FruitArt fruit="pear" i={0} /><FruitArt fruit="orange" i={1} />
							</span>
						</div>
						<span class="vb-bench" aria-hidden="true"></span>
					{/if}

					<div class="play-row {prefix}-row">
						<div class="crate-wrap">
							<div
								class="crate {prefix}-crate"
								class:one-less={moved}
								class:good={feedback === 'correct'}
								data-fruit={current.fruit}
								data-count={moved ? '?' : String(current.shown)}
								role="group"
								aria-label={`Crate with ${moved ? current.answer : current.shown} ${current.fruit}`}
							>
								<span class="crate-count" aria-hidden="true">{moved ? '?' : current.shown}</span>
								<span class="crate-slat s1" aria-hidden="true"></span>
								<span class="crate-slat s2" aria-hidden="true"></span>
								<div class="crate-fruits">
									{#if !moved}
										{#each range(current.shown) as i (i)}
											<button
												class="fruit-btn"
												class:source={dragActive && dragIndex === i}
												type="button"
												data-index={i}
												aria-label={`Move one ${current.fruit} into the ${basketWord}`}
												onpointerdown={(event) => onFruitDown(event, i)}
												onclick={onFruitClick}
											>
												<FruitArt fruit={current.fruit} {i} />
											</button>
										{/each}
									{:else}
										{#each range(current.answer) as i (i)}
											<span class="crate-fruit"><FruitArt fruit={current.fruit} {i} /></span>
										{/each}
										<span class="fruit-spot" aria-hidden="true"></span>
									{/if}
								</div>
								{#if feedback === 'correct'}
									<span class="burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							{#if iteration === 'B' && feedback === 'correct'}
								<span class="sm-special" aria-hidden="true">★ SPECIAL</span>
							{/if}
						</div>
						<div
							class="basket {prefix}-basket"
							class:hot={dragActive && hoverBasket}
							class:has-fruit={moved}
							class:landed={landing}
							class:good={feedback === 'correct'}
							data-drop="basket"
							role="img"
							aria-label={basketLabel}
						>
							<span class="basket-handle" aria-hidden="true"></span>
							<span class="basket-lid" aria-hidden="true"></span>
							<span class="basket-body" aria-hidden="true"></span>
							{#if moved}
								<span class="basket-fruit">
									<FruitArt fruit={current.fruit} i={current.shown - 1} />
								</span>
							{/if}
							{#if iteration === 'C' && feedback === 'correct'}
								<span class="vb-stamp" aria-hidden="true">✓</span>
							{/if}
						</div>
					</div>

					{#if tossing}
						<span class="toss-fruit {prefix}-toss" aria-hidden="true">
							<FruitArt fruit={current.fruit} />
						</span>
					{/if}

					<div
						class="tag-tray {prefix}-tags"
						role="group"
						aria-label={`One less than ${current.shown}`}
					>
						{#each current.options as value (value)}
							<button
								class="tag {prefix}-tag"
								class:awake={moved}
								class:good={feedback === 'correct' && right === value}
								class:wrong={feedback === 'wrong' && wrong === value}
								type="button"
								data-value={value}
								disabled={!moved || feedback !== null}
								aria-label={`Tag ${value}`}
								onclick={() => pick(value)}
							>
								<span class="tag-hole" aria-hidden="true"></span>
								<span class="tag-face">{value}</span>
							</button>
						{/each}
					</div>
				</div>

				<p
					class="feedback {prefix}-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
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
					<dt>Moved</dt>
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
				10 shared realistic <code>fruit.*</code> stickers reused across all three farm-shop
				iterations (no new stickers, art keys or messages) plus the shared realistic bunny
				<code>face.happy</code>
				sticker in A only — legacy <code>FruitArt</code> SVG stays as fallback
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

{#if ghost && dragActive}
	<span
		class="fruit-ghost {prefix}-ghost"
		class:over={hoverBasket}
		style={`left:${ghost.x}px; top:${ghost.y}px;`}
		data-hover={hoverBasket ? 'basket' : ''}
		aria-hidden="true"
	>
		<FruitArt fruit={current.fruit} />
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
	onpointermove={onWindowMove}
	onpointerup={onWindowUp}
	onpointercancel={onWindowCancel}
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
		border-color: #e0a03c;
		background: linear-gradient(135deg, #fff3d6, #ffe6c4);
		box-shadow: 0 0.3rem 0.8rem rgba(224, 160, 60, 0.28);
	}

	.proto-tab[data-tab='B'].active {
		border-color: #3ea5bd;
		background: linear-gradient(135deg, #e6f7fb, #d5eff6);
		box-shadow: 0 0.3rem 0.8rem rgba(62, 165, 189, 0.28);
	}

	.proto-tab[data-tab='C'].active {
		border-color: #a5763f;
		background: linear-gradient(135deg, #f8ecd8, #efdcc0);
		box-shadow: 0 0.3rem 0.8rem rgba(140, 95, 45, 0.28);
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
		background: #2b93ad;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #8a5f33;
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

	.helper {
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

	.fm-helper {
		background: #fff3dc;
		border-color: #ecc98f;
		color: #7a4a12;
	}

	.sm-helper {
		background: #e9f7fb;
		border-color: #a9d9e5;
		color: #1d6577;
	}

	.vb-helper {
		background: #f6ecdc;
		border-color: #d9bd93;
		color: #6b4a25;
	}

	.helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.helper.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.helper.hint {
		background: #fff4d6;
		border-color: #f5a623;
		color: #7a4a12;
	}

	.pips {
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

	.pip {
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

	.pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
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

	.win-art {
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

	.fm-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.sm-win-art {
		background: linear-gradient(135deg, #eaf8fc, #d8eff6);
		border-color: #3ea5bd;
	}

	.vb-win-art {
		background: linear-gradient(135deg, #f8ecd8, #eedcc1);
		border-color: #8a5f33;
	}

	.win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.win-stars span:nth-child(2) {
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

	/* ── Stage shell & shared play pieces ──────────────────────────────────── */
	.stage {
		position: relative;
		min-height: 29.5rem;
		padding: 0.75rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #ddb27c;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
	}

	.play-row {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		width: 100%;
	}

	.fm-row {
		margin-top: 8.5rem;
	}

	.sm-row {
		margin-top: 8.7rem;
	}

	.vb-row {
		margin-top: 8.9rem;
	}

	.crate-wrap {
		position: relative;
	}

	.crate {
		position: relative;
		padding: 0.42rem 0.42rem 0.5rem;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
	}

	.crate-fruits {
		display: grid;
		grid-template-columns: repeat(3, 2.95rem);
		gap: 0.1rem 0.08rem;
		justify-content: center;
		align-items: center;
	}

	.fruit-btn,
	.crate-fruit {
		display: grid;
		place-items: center;
		width: 2.95rem;
		height: 2.95rem;
		padding: 0;
		margin: 0;
		border: 0;
		border-radius: 0.7rem;
		background: transparent;
		box-sizing: border-box;
	}

	.fruit-btn {
		cursor: grab;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 120ms ease,
			opacity 120ms ease;
	}

	.fruit-btn:hover {
		transform: scale(1.07);
	}

	.fruit-btn:active {
		cursor: grabbing;
	}

	.fruit-btn:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 1px;
	}

	.fruit-btn.source {
		opacity: 0.28;
		transform: scale(0.9);
	}

	.fruit-btn :global(svg),
	.crate-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.fruit-spot {
		width: 2.95rem;
		height: 2.95rem;
		border-radius: 0.7rem;
		border: 2px dashed #b98a55;
		background: rgba(255, 255, 255, 0.28);
		box-sizing: border-box;
		animation: shop-pop 280ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
		transition:
			border-color 160ms ease,
			background 160ms ease;
	}

	.crate-count {
		position: absolute;
		left: -0.4rem;
		top: -0.7rem;
		z-index: 4;
		min-width: 1.6rem;
		height: 1.5rem;
		padding: 0 0.42rem;
		display: grid;
		place-items: center;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4210;
		font-size: 0.86rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		box-shadow: 0 0.16rem 0 rgba(120, 70, 15, 0.25);
	}

	.crate-slat {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		height: 0.22rem;
		border-radius: 999px;
		background: rgba(110, 70, 30, 0.22);
		pointer-events: none;
	}

	.crate-slat.s1 {
		top: 0.16rem;
	}

	.crate-slat.s2 {
		bottom: 0.16rem;
	}

	/* Basket / box shared geometry */
	.basket {
		position: relative;
		flex: none;
		width: 5.3rem;
		height: 4.1rem;
		margin-top: 1.7rem;
		z-index: 3;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.basket-handle {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		transform: translateX(-50%);
		width: 3.3rem;
		height: 2.9rem;
		border: 0.34rem solid #9a6327;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 0;
		pointer-events: none;
	}

	.basket-body {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 0.5rem 0.5rem 1.25rem 1.25rem / 0.4rem 0.4rem 0.9rem 0.9rem;
		box-sizing: border-box;
		border: 2.5px solid #9a6327;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.35),
			0 0.26rem 0 rgba(70, 40, 15, 0.35),
			0 0.45rem 0.6rem rgba(70, 40, 15, 0.22);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.basket-lid {
		display: none;
	}

	.basket-fruit {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		transform: translateX(-50%);
		width: 2.85rem;
		height: 2.85rem;
		z-index: 2;
		pointer-events: none;
		filter: drop-shadow(0 0.12rem 0.14rem rgba(70, 40, 15, 0.3));
	}

	.basket-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.basket.landed {
		animation: shop-basket-wiggle 420ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.basket.hot {
		transform: scale(1.06);
	}

	.basket.hot .basket-body {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.85),
			0 0 1rem rgba(245, 166, 35, 0.7),
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.45);
	}

	/* Tags tray */
	.tag-tray {
		position: relative;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
		margin-top: 1.05rem;
		padding: 0.5rem 0.85rem 0.62rem;
		border-radius: 0.95rem;
		box-sizing: border-box;
		max-width: 100%;
	}

	.tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
		padding: 0;
		margin: 0;
		border: 2.5px solid #a56d32;
		border-radius: 0.6rem;
		font: inherit;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			filter 140ms ease,
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.tag-hole {
		position: absolute;
		top: 0.28rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #5c3a1c;
		box-shadow: inset 0 0.08rem 0.1rem rgba(0, 0, 0, 0.35);
	}

	.tag-face {
		margin-top: 0.24rem;
	}

	.tag:disabled {
		opacity: 0.5;
		filter: grayscale(0.78);
		cursor: default;
		box-shadow: none;
	}

	.tag:not(:disabled):hover {
		transform: translateY(-2px) scale(1.04);
	}

	.tag:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.tag.awake:not(:disabled) {
		animation: shop-tag-wake 300ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.tag.good:disabled {
		opacity: 1;
		filter: none;
		background: linear-gradient(180deg, #c9efc0, #8fd486) !important;
		border-color: #3f8f42 !important;
		color: #1f5e23 !important;
		box-shadow: 0 0.22rem 0 #2f7232 !important;
		animation: shop-tag-hop 540ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.tag.wrong:disabled {
		opacity: 1;
		filter: none;
		background: linear-gradient(180deg, #ffd2ce, #f59a93) !important;
		border-color: #d9534f !important;
		color: #8f2a24 !important;
		box-shadow: 0 0.2rem 0 #b93a34 !important;
		animation: shop-tag-shake 420ms ease;
	}

	.tag.good .tag-hole,
	.tag.wrong .tag-hole {
		background: rgba(60, 40, 20, 0.55);
	}

	/* Sparks, toss overlay & ghost */
	.burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: shop-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.toss-fruit {
		position: absolute;
		left: 38%;
		top: 45%;
		width: 2.9rem;
		height: 2.9rem;
		z-index: 6;
		pointer-events: none;
		animation: shop-toss-arc 400ms ease-in both;
	}

	.toss-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fruit-ghost {
		position: fixed;
		left: 0;
		top: 0;
		width: 3.2rem;
		height: 3.2rem;
		transform: translate(-50%, -50%) rotate(-8deg) scale(1.16);
		transform-origin: 50% 50%;
		z-index: 300;
		pointer-events: none;
		cursor: grabbing;
		transition: none;
		filter: drop-shadow(0 0.3rem 0.3rem rgba(60, 40, 15, 0.35));
	}

	.fruit-ghost.over {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.95))
			drop-shadow(0 0.3rem 0.3rem rgba(60, 40, 15, 0.35));
	}

	.fruit-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ══ A — Farmer's market stall ══════════════════════════════════════════ */
	.fm-stage {
		background: #bfe6f7;
		border-color: #d9a05b;
	}

	.fm-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0f2 0%, #c6e9fb 42%, #fff4dc 62%, #f7e6c4 100%);
		z-index: 0;
	}

	.fm-sun-glow {
		position: absolute;
		right: 2rem;
		top: 2.4rem;
		width: 8.5rem;
		height: 8.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 150, 0.85) 0%,
			rgba(255, 220, 120, 0.35) 45%,
			rgba(255, 210, 110, 0) 72%
		);
		z-index: 1;
		pointer-events: none;
		animation: shop-sun-pulse 5.4s ease-in-out infinite alternate;
	}

	.fm-sun {
		position: absolute;
		right: 6.2rem;
		top: 4.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow:
			0 0 0 0.34rem rgba(255, 222, 134, 0.45),
			0 0 0 0.72rem rgba(255, 202, 112, 0.22);
		z-index: 1;
		pointer-events: none;
	}

	.fm-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
		pointer-events: none;
		animation: shop-cloud-drift 7s ease-in-out infinite alternate;
	}

	.fm-cloud::before,
	.fm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.fm-cloud::before {
		left: 22%;
		top: -58%;
		width: 55%;
		height: 130%;
	}

	.fm-cloud::after {
		right: 12%;
		top: -34%;
		width: 38%;
		height: 95%;
	}

	.fm-cloud.c1 {
		left: 5.5rem;
		top: 3.3rem;
		width: 3.6rem;
	}

	.fm-cloud.c2 {
		right: 9.5rem;
		top: 5.4rem;
		width: 2.8rem;
		height: 0.8rem;
		animation-delay: -3s;
	}

	.fm-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.5rem;
		background: repeating-linear-gradient(90deg, #d9534f 0 1.5rem, #fff4df 1.5rem 3rem);
		border-bottom: 0.28rem solid #b93a34;
		z-index: 3;
		pointer-events: none;
		box-shadow: 0 0.3rem 0.5rem rgba(90, 50, 30, 0.18);
	}

	.fm-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.62rem;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.5rem 0, #fff4df 0 0.33rem, transparent 0.35rem) 0 0 / 2rem 0.62rem
				repeat-x,
			radial-gradient(circle at 0.5rem 0, #d9534f 0 0.33rem, transparent 0.35rem) 1rem 0 / 2rem
				0.62rem repeat-x;
	}

	.fm-bunting {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 2.72rem;
		display: flex;
		justify-content: space-around;
		align-items: flex-start;
		z-index: 4;
		pointer-events: none;
		border-top: 2px solid #9a6327;
		padding-top: 0.04rem;
	}

	.fm-bunting i {
		display: block;
		width: 0.72rem;
		height: 0.8rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: shop-sway 2.8s ease-in-out infinite alternate;
	}

	.fm-bunting i:nth-child(3n + 1) {
		background: #e4574f;
	}

	.fm-bunting i:nth-child(3n + 2) {
		background: #5aa9e6;
	}

	.fm-bunting i:nth-child(3n) {
		background: #6aa84f;
	}

	.fm-bunting i:nth-child(even) {
		animation-delay: -1.2s;
	}

	.fm-sign {
		position: absolute;
		left: 50%;
		top: 3.9rem;
		transform: translateX(-50%) rotate(-1.5deg);
		z-index: 4;
		padding: 0.16rem 0.85rem 0.2rem;
		border-radius: 0.5rem;
		background: #fff6e2;
		border: 3px solid #a56d32;
		color: #8f3b2e;
		font-weight: 900;
		font-size: 0.95rem;
		letter-spacing: 0.09em;
		white-space: nowrap;
		box-shadow:
			0 0.22rem 0 #8d5a26,
			0 0.36rem 0.5rem rgba(80, 50, 20, 0.2);
		pointer-events: none;
	}

	.fm-sign::before,
	.fm-sign::after {
		content: '';
		position: absolute;
		top: -0.62rem;
		width: 2px;
		height: 0.62rem;
		background: #8d5a26;
	}

	.fm-sign::before {
		left: 18%;
	}

	.fm-sign::after {
		right: 18%;
	}

	.fm-produce {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		bottom: 13.3rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		z-index: 2;
		pointer-events: none;
	}

	.fm-bg-basket {
		display: flex;
		align-items: flex-end;
		gap: 0.05rem;
		padding: 0.15rem 0.3rem 0.1rem;
		border-radius: 0.4rem 0.4rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #c99257, #a56d32);
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.fm-bg-basket :global(svg) {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
	}

	.fm-veg {
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		padding: 0.12rem 0.35rem 0.08rem;
		border-radius: 0.35rem;
		background: #c99257;
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.fm-carrot {
		display: block;
		width: 0.62rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #f28a3a, #e06c22);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform: rotate(-8deg);
	}

	.fm-carrot.c2 {
		transform: rotate(9deg);
		height: 1.3rem;
	}

	.fm-tomato {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #ff8a7a, #d9403a);
		box-shadow: inset 0 -0.12rem 0.14rem rgba(120, 20, 15, 0.3);
	}

	.fm-cabbage {
		display: block;
		width: 1.25rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #c9e8a8, #7ab55c);
		box-shadow: inset 0 0 0 0.14rem rgba(80, 130, 60, 0.35);
	}

	.fm-sunflower {
		position: absolute;
		left: 1rem;
		bottom: 10.7rem;
		width: 0.28rem;
		height: 4.6rem;
		background: #5e9a45;
		z-index: 2;
		transform-origin: 50% 100%;
		pointer-events: none;
		animation: shop-sway 3.4s ease-in-out infinite alternate;
		border-radius: 999px;
	}

	.fm-sunflower::before {
		content: '';
		position: absolute;
		left: 0.18rem;
		top: 1.3rem;
		width: 0.85rem;
		height: 0.42rem;
		border-radius: 0 999px 999px 0;
		background: #6aa84f;
		transform: rotate(-24deg);
	}

	.fm-sunflower::after {
		content: '';
		position: absolute;
		left: -0.9rem;
		top: 1.9rem;
		width: 0.8rem;
		height: 0.4rem;
		border-radius: 999px 0 0 999px;
		background: #6aa84f;
		transform: rotate(22deg);
	}

	.fm-sunflower i {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.25rem;
		height: 2.25rem;
		margin-left: -1.125rem;
		transform: translateY(-72%);
		border-radius: 50%;
		background: radial-gradient(circle, #6b4210 0 26%, #f5b326 28% 60%, #ffd75e 62% 100%);
		box-shadow:
			0 0 0 0.16rem #f5a623,
			0 0 0 0.34rem #ffd75e;
	}

	.fm-sunflower i::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.86rem;
		height: 0.86rem;
		margin: -0.43rem 0 0 -0.43rem;
		border-radius: 50%;
		background: #7a4a12;
		box-shadow: inset 0 0 0 0.12rem #5c3612;
	}

	.fm-sunflower.s2 {
		left: 2.7rem;
		bottom: 10.1rem;
		height: 3.6rem;
		animation-delay: -1.4s;
	}

	.fm-sunflower.s2 i {
		width: 1.75rem;
		height: 1.75rem;
		margin-left: -0.875rem;
	}

	.fm-bunny {
		position: absolute;
		right: 1.1rem;
		top: 5.7rem;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 4;
		transform-origin: 50% 100%;
		pointer-events: none;
		filter: drop-shadow(0 0.18rem 0.2rem rgba(70, 40, 15, 0.28));
	}

	.fm-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fm-bunny.hop {
		animation: shop-bunny-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.fm-bunny.oops {
		animation: shop-bunny-oops 540ms ease;
	}

	.fm-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 11rem;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#e2b273 0 0.55rem,
			#b97f42 0.55rem 1.2rem,
			#a56d32 1.2rem 1.42rem,
			#fff6e6 1.42rem
		);
	}

	.fm-table::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 1.42rem;
		bottom: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 2.6rem,
			rgba(217, 83, 79, 0.22) 2.6rem 3.3rem
		);
	}

	.fm-crate {
		background: repeating-linear-gradient(
			180deg,
			#e0b073 0 1.05rem,
			#c08a4c 1.05rem 1.18rem,
			#d9a463 1.18rem 2.2rem
		);
		border: 3px solid #8a5a26;
		border-radius: 0.7rem;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4),
			0 0.3rem 0 #7a4d20,
			0 0.5rem 0.7rem rgba(70, 40, 15, 0.28);
	}

	.fm-crate .crate-slat {
		background: rgba(110, 70, 30, 0.32);
	}

	.fm-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.55);
	}

	.fm-crate {
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.fm-basket .basket-handle {
		border-color: #9a6327;
	}

	.fm-basket .basket-body {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.28) 0 0.12rem,
				transparent 0.12rem 0.62rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.22) 0 0.12rem,
				transparent 0.12rem 0.46rem
			),
			linear-gradient(180deg, #d9a05b, #bd8140);
		border-color: #9a6327;
	}

	.fm-tags {
		background: linear-gradient(180deg, #e9c088, #d3a05d);
		border: 2px solid #a56d32;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #8d5a26,
			0 0.4rem 0.6rem rgba(80, 50, 20, 0.2);
	}

	.fm-tag {
		background: linear-gradient(180deg, #f6dba9, #ddb06e);
		border-color: #a56d32;
		color: #5c3612;
		box-shadow:
			0 0.22rem 0 #8d5a26,
			0 0.34rem 0.45rem rgba(80, 50, 20, 0.22);
	}

	/* ══ B — Supermarket produce aisle ══════════════════════════════════════ */
	.sm-stage {
		background: #eaf6f9;
		border-color: #9fc9d4;
	}

	.sm-wall {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #e4f4f8 0%, #f7fcfd 55%, #e3f0f4 100%);
		z-index: 0;
	}

	.sm-ceiling {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.35rem;
		background: linear-gradient(180deg, #d3ebf1, #eef9fb);
		border-bottom: 1px solid #b7dbe3;
		z-index: 2;
		pointer-events: none;
	}

	.sm-light {
		position: absolute;
		top: 0.36rem;
		width: 5.6rem;
		height: 0.46rem;
		border-radius: 999px;
		background: #fffbe6;
		box-shadow:
			0 0 0.6rem 0.24rem rgba(255, 244, 186, 0.95),
			0 0 1.6rem 0.6rem rgba(255, 244, 186, 0.5);
		z-index: 3;
		pointer-events: none;
		animation: shop-light-buzz 4.2s ease-in-out infinite alternate;
	}

	.sm-light.l1 {
		left: 1.4rem;
	}

	.sm-light.l2 {
		right: 1.4rem;
		animation-delay: -2s;
	}

	.sm-sunbeam {
		position: absolute;
		top: 0;
		left: 16%;
		width: 8rem;
		height: 74%;
		background: linear-gradient(180deg, rgba(255, 248, 205, 0.58), rgba(255, 248, 205, 0));
		transform: skewX(-13deg);
		filter: blur(5px);
		z-index: 1;
		pointer-events: none;
		animation: shop-beam 6s ease-in-out infinite alternate;
	}

	.sm-sunbeam.s2 {
		left: auto;
		right: 20%;
		width: 5.5rem;
		opacity: 0.7;
		animation-delay: -3s;
	}

	.sm-aisle-sign {
		position: absolute;
		left: 50%;
		top: 1.35rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.2rem 0.95rem 0.24rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #35a3bd, #227f97);
		border: 2px solid #1b6b80;
		color: #ffffff;
		font-weight: 900;
		font-size: 0.92rem;
		letter-spacing: 0.08em;
		white-space: nowrap;
		box-shadow:
			0 0.2rem 0 #17596b,
			0 0.34rem 0.5rem rgba(25, 75, 90, 0.25);
		pointer-events: none;
	}

	.sm-aisle-sign::before,
	.sm-aisle-sign::after {
		content: '';
		position: absolute;
		top: -1.15rem;
		width: 2px;
		height: 1.15rem;
		background: #6f9aa5;
	}

	.sm-aisle-sign::before {
		left: 16%;
	}

	.sm-aisle-sign::after {
		right: 16%;
	}

	.sm-shelf {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		height: 2.15rem;
		display: flex;
		align-items: flex-end;
		justify-content: space-around;
		padding: 0 0.3rem;
		border-bottom: 0.34rem solid #b7d3da;
		box-sizing: border-box;
		z-index: 2;
		pointer-events: none;
	}

	.sm-shelf.row1 {
		top: 3.35rem;
	}

	.sm-shelf.row2 {
		top: 5.95rem;
	}

	.sm-item {
		display: block;
		flex: none;
		border-radius: 0.18rem 0.18rem 0.08rem 0.08rem;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.5);
	}

	.sm-item.jar {
		width: 0.95rem;
		height: 1.35rem;
		background: linear-gradient(180deg, #ffd98a 0 26%, #f6b0a8 26%);
		border: 1.5px solid #c98c6a;
		border-radius: 0.3rem 0.3rem 0.2rem 0.2rem;
	}

	.sm-item.box {
		width: 1.05rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #6fc3d8 0 32%, #e9f7fa 32%);
		border: 1.5px solid #3f9db5;
	}

	.sm-item.bottle {
		width: 0.72rem;
		height: 1.7rem;
		background: linear-gradient(180deg, #6aa84f 0 22%, #bfe3a8 22% 100%);
		border: 1.5px solid #4f8a3b;
		border-radius: 0.34rem 0.34rem 0.14rem 0.14rem;
	}

	.sm-item:nth-child(3n + 1).jar {
		background: linear-gradient(180deg, #b7a4ef 0 26%, #e6ddfb 26%);
		border-color: #8a76c9;
	}

	.sm-item:nth-child(3n + 2).box {
		background: linear-gradient(180deg, #f5a623 0 32%, #fff1d6 32%);
		border-color: #c9871a;
	}

	.sm-item:nth-child(4n).bottle {
		background: linear-gradient(180deg, #e4574f 0 22%, #ffd2ce 22% 100%);
		border-color: #b93a34;
	}

	.sm-price-strip {
		position: absolute;
		bottom: -0.3rem;
		left: 10%;
		width: 2.5rem;
		height: 0.42rem;
		border-radius: 2px;
		background: linear-gradient(90deg, #ffffff 0 34%, #e4574f 34% 46%, #ffffff 46%);
		border: 1px solid #d9534f;
		box-sizing: border-box;
	}

	.sm-price-strip.p2 {
		left: auto;
		right: 16%;
	}

	.sm-price-strip.p3 {
		left: 42%;
	}

	.sm-tiles {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.6rem;
		z-index: 1;
		pointer-events: none;
		background: conic-gradient(#e9f2f4 25%, #ffffff 0 50%, #e9f2f4 0 75%, #ffffff 0) 0 0 / 2.6rem
			2.6rem;
		border-top: 0.32rem solid #b7d3da;
		box-shadow: inset 0 0.6rem 0.8rem rgba(60, 120, 135, 0.08);
	}

	.sm-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 11rem;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#f8fcfd 0 0.5rem,
			#cfe4ea 0.5rem 0.92rem,
			#8fc0cc 0.92rem 1.14rem,
			#eaf4f7 1.14rem
		);
	}

	.sm-table::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 1.14rem;
		bottom: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 3rem,
			rgba(43, 143, 168, 0.12) 3rem 3.55rem
		);
	}

	.sm-crate {
		background: linear-gradient(180deg, #ffffff, #e8f6fa);
		border: 3px solid #4fa9c0;
		border-radius: 0.95rem;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.3rem 0 #2f8aa3,
			0 0.5rem 0.8rem rgba(30, 80, 95, 0.2);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sm-crate .crate-slat {
		background: rgba(79, 169, 192, 0.28);
	}

	.sm-crate .crate-count {
		background: #ffe2a0;
		border-color: #e0a83c;
		color: #8a4a12;
	}

	.sm-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.5);
	}

	.sm-special {
		position: absolute;
		left: 50%;
		top: -1.25rem;
		transform: translateX(-50%) rotate(-5deg);
		z-index: 5;
		padding: 0.1rem 0.5rem 0.12rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #7a4a12;
		font-size: 0.62rem;
		font-weight: 900;
		letter-spacing: 0.05em;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 rgba(120, 70, 15, 0.28);
		pointer-events: none;
		animation: shop-pop 320ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.sm-basket .basket-handle {
		border-color: #1f7f9c;
	}

	.sm-basket .basket-body {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.44) 0 0.12rem,
				transparent 0.12rem 0.55rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(20, 90, 115, 0.3) 0 0.12rem,
				transparent 0.12rem 0.46rem
			),
			linear-gradient(180deg, #8fdcf0, #3aabc9);
		border-color: #1f7f9c;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.55),
			0 0.26rem 0 #17596b,
			0 0.45rem 0.6rem rgba(25, 75, 90, 0.25);
	}

	.sm-tags {
		background: linear-gradient(180deg, #f6fbfd, #d9eef4);
		border: 2px solid #8fc4d3;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.8),
			0 0.26rem 0 #6fa9bb,
			0 0.4rem 0.6rem rgba(30, 80, 95, 0.18);
	}

	.sm-tag {
		background: linear-gradient(180deg, #fffdf6, #ffe9c9);
		border-color: #d9534f;
		color: #c0392b;
		box-shadow:
			0 0.22rem 0 #b93a34,
			0 0.34rem 0.45rem rgba(110, 45, 35, 0.22);
	}

	.sm-tag .tag-hole {
		background: #d9534f;
		box-shadow: inset 0 0.08rem 0.1rem rgba(90, 20, 15, 0.35);
	}

	/* ══ C — Veggie-box packing bench ═══════════════════════════════════════ */
	.vb-stage {
		background: #d9b384;
		border-color: #a5763f;
	}

	.vb-wall {
		position: absolute;
		inset: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 80, 40, 0.22) 0 2px, transparent 2px 3.4rem),
			repeating-linear-gradient(
				180deg,
				#dcb888 0 1.5rem,
				#d2ab7b 1.5rem 1.56rem,
				#e0bd8d 1.56rem 3.1rem,
				#cfa473 3.1rem 3.16rem
			);
		z-index: 0;
	}

	.vb-window {
		position: absolute;
		left: 1rem;
		top: 1rem;
		width: 6rem;
		height: 4.5rem;
		border: 0.34rem solid #8a5f33;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #8fd0f2 0%, #cdebfb 66%, #bfe09a 66%, #9fcc7c 100%);
		box-shadow:
			0 0.3rem 0 #6b4a2a,
			0 0.5rem 0.6rem rgba(60, 40, 20, 0.2);
		overflow: hidden;
		z-index: 2;
		pointer-events: none;
		box-sizing: border-box;
	}

	.vb-window::before,
	.vb-window::after {
		content: '';
		position: absolute;
		background: #8a5f33;
		z-index: 2;
	}

	.vb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.2rem;
		margin-left: -0.1rem;
	}

	.vb-window::after {
		left: 0;
		right: 0;
		top: 52%;
		height: 0.2rem;
	}

	.vb-window-sun {
		position: absolute;
		right: 0.55rem;
		top: 0.42rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow: 0 0 0 0.18rem rgba(255, 222, 134, 0.45);
		animation: shop-sun-pulse 5s ease-in-out infinite alternate;
	}

	.vb-window-cloud {
		position: absolute;
		left: 0.55rem;
		top: 0.72rem;
		width: 1.9rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: shop-cloud-drift 6s ease-in-out infinite alternate;
	}

	.vb-window-cloud::before {
		content: '';
		position: absolute;
		left: 24%;
		top: -55%;
		width: 50%;
		height: 125%;
		border-radius: 50%;
		background: #ffffff;
	}

	.vb-chalkboard {
		position: absolute;
		right: 1rem;
		top: 1.15rem;
		width: 4.3rem;
		height: 3.35rem;
		display: grid;
		place-items: center;
		border-radius: 0.4rem;
		background: linear-gradient(160deg, #3a4640, #2c3631);
		border: 0.3rem solid #a56d32;
		color: #f7f1df;
		font-weight: 900;
		font-size: 1.2rem;
		line-height: 1;
		transform: rotate(1.5deg);
		box-shadow:
			0 0.26rem 0 #6b4a2a,
			0 0.42rem 0.55rem rgba(60, 40, 20, 0.25);
		z-index: 4;
		pointer-events: none;
		box-sizing: border-box;
		text-shadow: 0 0 0.05rem rgba(255, 255, 255, 0.6);
	}

	.vb-chalkboard::before {
		content: '';
		position: absolute;
		inset: 0.22rem;
		border: 1px dashed rgba(247, 241, 223, 0.25);
		border-radius: 0.2rem;
	}

	.vb-tools {
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		display: flex;
		gap: 0.8rem;
		z-index: 3;
		pointer-events: none;
		animation: shop-tool-sway 3.8s ease-in-out infinite alternate;
		transform-origin: 50% 0;
	}

	.vb-tool {
		display: block;
		position: relative;
		width: 0.34rem;
		height: 2.3rem;
		margin-top: 0.6rem;
		border-radius: 999px;
		background: #b97f42;
		box-shadow: inset 0.08rem 0 0 rgba(255, 255, 255, 0.3);
	}

	.vb-tool::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 2px;
		height: 0.55rem;
		background: #6b4a2a;
		transform: translateX(-50%);
	}

	.vb-tool.trowel::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.85rem;
		width: 1.05rem;
		height: 1.3rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #c9d2d6, #8f9ea4);
		clip-path: polygon(50% 100%, 0 0, 100% 0);
		border-radius: 0 0 50% 50%;
	}

	.vb-tool.rake {
		height: 2.1rem;
	}

	.vb-tool.rake::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.32rem;
		width: 1.5rem;
		height: 0.5rem;
		transform: translateX(-50%);
		background:
			linear-gradient(
				90deg,
				#7c8a8f 0 0.2rem,
				transparent 0.2rem 0.65rem,
				#7c8a8f 0.65rem 0.85rem,
				transparent 0.85rem 1.3rem,
				#7c8a8f 1.3rem 1.5rem
			),
			linear-gradient(180deg, #8f9ea4, #7c8a8f);
		background-size:
			100% 100%,
			100% 0.2rem;
		background-position:
			0 0,
			0 0;
		background-repeat: no-repeat;
	}

	.vb-shelf {
		position: absolute;
		left: 1rem;
		right: 1rem;
		top: 6.15rem;
		height: 2.35rem;
		display: flex;
		align-items: flex-end;
		justify-content: space-around;
		z-index: 2;
		pointer-events: none;
	}

	.vb-shelf-board {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		bottom: -0.34rem;
		height: 0.34rem;
		border-radius: 0.14rem;
		background: linear-gradient(180deg, #b98b55, #8a5f33);
		box-shadow: 0 0.18rem 0.3rem rgba(60, 40, 20, 0.25);
	}

	.vb-seed {
		display: block;
		width: 1.05rem;
		height: 1.45rem;
		border-radius: 0.14rem;
		background: linear-gradient(180deg, #f6e2b0 0 22%, #9fcc7c 22% 70%, #f6e2b0 70%);
		border: 1.5px solid #a5763f;
		box-sizing: border-box;
		transform: rotate(-3deg);
	}

	.vb-seed.s2 {
		background: linear-gradient(180deg, #ffd9c9 0 22%, #f5a623 22% 70%, #ffd9c9 70%);
		transform: rotate(3deg);
	}

	.vb-seed.s3 {
		background: linear-gradient(180deg, #dbe8ff 0 22%, #7fa8e0 22% 70%, #dbe8ff 70%);
	}

	.vb-seed.s4 {
		background: linear-gradient(180deg, #ffe6b8 0 22%, #d9534f 22% 70%, #ffe6b8 70%);
		transform: rotate(-2deg);
	}

	.vb-jar {
		display: block;
		width: 1.35rem;
		height: 1.7rem;
		border-radius: 0.28rem 0.28rem 0.18rem 0.18rem;
		background: linear-gradient(180deg, #c98c6a 0 18%, #f6e7c8 18% 78%, #e0b27a 78%);
		border: 1.5px solid #a5763f;
		box-sizing: border-box;
	}

	.vb-jar.j2 {
		height: 1.5rem;
		background: linear-gradient(180deg, #b98b55 0 18%, #ffd98a 18% 78%, #e0b27a 78%);
	}

	.vb-jar.j3 {
		background: linear-gradient(180deg, #9a6a38 0 18%, #f5b0a8 18% 78%, #d9a05b 78%);
	}

	.vb-straw {
		position: absolute;
		bottom: 10.9rem;
		width: 3.4rem;
		height: 1.1rem;
		z-index: 1;
		pointer-events: none;
		background: repeating-linear-gradient(112deg, #f1cd6f 0 0.14rem, transparent 0.14rem 0.5rem);
		opacity: 0.9;
	}

	.vb-straw.left {
		left: 0.4rem;
	}

	.vb-straw.right {
		right: 0.4rem;
		transform: scaleX(-1);
	}

	.vb-produce {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		bottom: 13.1rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		z-index: 2;
		pointer-events: none;
	}

	.vb-veg {
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		padding: 0.14rem 0.4rem 0.1rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #d9b384, #b98b55);
		border: 2px solid #8a5f33;
		box-shadow: 0 0.18rem 0.3rem rgba(60, 40, 20, 0.22);
	}

	.vb-tomato {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #ff8a7a, #d9403a);
	}

	.vb-tomato.v1 {
		box-shadow: inset 0 -0.1rem 0.12rem rgba(120, 20, 15, 0.3);
	}

	.vb-cabbage {
		display: block;
		width: 1.25rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #c9e8a8, #7ab55c);
		box-shadow: inset 0 0 0 0.14rem rgba(80, 130, 60, 0.35);
	}

	.vb-carrot {
		display: block;
		width: 0.62rem;
		height: 1.4rem;
		background: linear-gradient(180deg, #f28a3a, #e06c22);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform: rotate(8deg);
	}

	.vb-bg-basket {
		display: flex;
		align-items: flex-end;
		gap: 0.05rem;
		padding: 0.14rem 0.3rem 0.1rem;
		border-radius: 0.4rem 0.4rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #d9b384, #b98b55);
		border: 2px solid #8a5f33;
		box-shadow: 0 0.18rem 0.3rem rgba(60, 40, 20, 0.22);
	}

	.vb-bg-basket :global(svg) {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
	}

	.vb-bench {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 11.2rem;
		z-index: 1;
		pointer-events: none;
		background:
			repeating-linear-gradient(90deg, rgba(110, 70, 35, 0.18) 0 2px, transparent 2px 4.2rem),
			linear-gradient(
				180deg,
				#e2bd8c 0 0.55rem,
				#b98b55 0.55rem 1rem,
				#8a5f33 1rem 1.26rem,
				#d6ae7c 1.26rem
			);
	}

	.vb-crate {
		background: repeating-linear-gradient(
			180deg,
			#e6c08e 0 1rem,
			#c39560 1rem 1.12rem,
			#dcb47f 1.12rem 2.1rem
		);
		border: 3px solid #8a5f33;
		border-radius: 0.5rem;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.4),
			0 0.3rem 0 #6b4a2a,
			0 0.5rem 0.7rem rgba(60, 40, 20, 0.28);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.vb-crate .crate-slat {
		background: rgba(110, 70, 35, 0.3);
	}

	.vb-crate .crate-count {
		background: #f7f1df;
		border-color: #a5763f;
		color: #4a342e;
	}

	.vb-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.55);
	}

	.vb-basket {
		width: 6rem;
		height: 4.3rem;
		margin-top: 1.5rem;
	}

	.vb-basket .basket-handle {
		display: none;
	}

	.vb-basket .basket-body {
		border-radius: 0.35rem;
		border-color: #9a6a38;
		background:
			linear-gradient(90deg, transparent 0 44%, rgba(255, 246, 226, 0.72) 44% 56%, transparent 56%),
			linear-gradient(180deg, #e4b882, #c9935a);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.4),
			0 0.26rem 0 #8a5f33,
			0 0.45rem 0.6rem rgba(60, 40, 20, 0.25);
	}

	.vb-basket .basket-body::after {
		content: '';
		position: absolute;
		left: 8%;
		right: 8%;
		top: -0.5rem;
		height: 0.9rem;
		background: linear-gradient(90deg, #ffd6e0, #fff3f6 45%, #ffd6e0);
		clip-path: polygon(
			0 100%,
			8% 22%,
			22% 72%,
			36% 8%,
			50% 68%,
			64% 14%,
			78% 72%,
			92% 26%,
			100% 100%
		);
		z-index: 0;
	}

	.vb-basket .basket-lid {
		display: block;
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.62rem;
		height: 0.78rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e9c08e, #cfa068);
		border: 2px solid #9a6a38;
		box-sizing: border-box;
		transform-origin: 50% 100%;
		z-index: 3;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.4);
		pointer-events: none;
	}

	.vb-basket.good .basket-lid {
		animation: shop-lid-flap 680ms ease;
	}

	.vb-basket .basket-fruit {
		top: -0.85rem;
		z-index: 4;
	}

	.vb-stamp {
		position: absolute;
		left: 50%;
		top: 40%;
		transform: translate(-50%, -50%) rotate(-12deg);
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.5rem;
		border: 0.22rem solid #c0392b;
		background: rgba(255, 246, 230, 0.88);
		color: #c0392b;
		font-size: 1.5rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 0.12rem rgba(192, 57, 43, 0.25);
		pointer-events: none;
		animation: shop-stamp-thump 480ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.vb-tags {
		background: linear-gradient(180deg, #d8b384, #b98b55);
		border: 2px solid #8a5f33;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 0.28rem 0 #6b4a2a,
			0 0.4rem 0.6rem rgba(60, 40, 20, 0.22);
	}

	.vb-tags::before {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.62rem;
		height: 2px;
		background: #efe0bd;
		box-shadow: 0 1px 0 rgba(60, 40, 20, 0.35);
		z-index: 0;
		pointer-events: none;
	}

	.vb-tags .tag {
		z-index: 1;
	}

	.vb-tag {
		background: linear-gradient(180deg, #414d47, #2e3833);
		border-color: #c9a26a;
		color: #f7f1df;
		box-shadow:
			0 0.22rem 0 #1f2824,
			0 0.34rem 0.45rem rgba(30, 25, 20, 0.3);
	}

	.vb-tag .tag-hole {
		background: #d8b384;
		box-shadow: inset 0 0.06rem 0.08rem rgba(0, 0, 0, 0.45);
	}

	/* ── Shared keyframes ─────────────────────────────────────────────────── */
	@keyframes shop-spark {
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

	@keyframes shop-pop {
		0% {
			opacity: 0;
			transform: scale(0.4);
		}
		65% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes shop-toss-arc {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		15% {
			opacity: 1;
		}
		50% {
			transform: translate(1.9rem, -2.5rem) scale(1.06) rotate(12deg);
		}
		100% {
			opacity: 1;
			transform: translate(3.7rem, 0.3rem) scale(0.92) rotate(24deg);
		}
	}

	@keyframes shop-basket-wiggle {
		0%,
		100% {
			transform: rotate(0deg) scale(1);
		}
		25% {
			transform: rotate(-5deg) scale(1.05);
		}
		50% {
			transform: rotate(4deg) scale(1.04);
		}
		75% {
			transform: rotate(-2deg) scale(1.02);
		}
	}

	@keyframes shop-tag-wake {
		0% {
			transform: scale(0.84) rotate(-5deg);
		}
		60% {
			transform: scale(1.1) rotate(3deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes shop-tag-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.42rem) scale(1.1) rotate(-4deg);
		}
		70% {
			transform: translateY(0.06rem) scale(1.04) rotate(2deg);
		}
	}

	@keyframes shop-tag-shake {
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

	@keyframes shop-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes shop-sun-pulse {
		from {
			opacity: 0.78;
			transform: scale(0.96);
		}
		to {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	@keyframes shop-sway {
		from {
			transform: rotate(-3deg);
		}
		to {
			transform: rotate(3deg);
		}
	}

	@keyframes shop-bunny-hop {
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

	@keyframes shop-bunny-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		25% {
			transform: translateY(0.1rem) rotate(-7deg);
		}
		55% {
			transform: translateY(0.1rem) rotate(6deg);
		}
		80% {
			transform: translateY(0.04rem) rotate(-3deg);
		}
	}

	@keyframes shop-light-buzz {
		from {
			opacity: 0.82;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes shop-beam {
		from {
			opacity: 0.65;
		}
		to {
			opacity: 0.95;
		}
	}

	@keyframes shop-tool-sway {
		from {
			transform: translateX(-50%) rotate(-2deg);
		}
		to {
			transform: translateX(-50%) rotate(2.5deg);
		}
	}

	@keyframes shop-lid-flap {
		0%,
		100% {
			transform: rotateX(0deg) rotate(0deg);
		}
		20% {
			transform: rotate(-9deg) translateY(-0.14rem);
		}
		45% {
			transform: rotate(8deg) translateY(-0.08rem);
		}
		70% {
			transform: rotate(-5deg);
		}
		85% {
			transform: rotate(3deg);
		}
	}

	@keyframes shop-stamp-thump {
		0% {
			opacity: 0;
			transform: translate(-50%, -110%) rotate(-18deg) scale(1.7);
		}
		60% {
			opacity: 1;
			transform: translate(-50%, -44%) rotate(-11deg) scale(0.92);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) rotate(-12deg) scale(1);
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
		.helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}
		.stage {
			min-height: 27rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.fm-row {
			margin-top: 7.3rem;
		}
		.sm-row {
			margin-top: 7.5rem;
		}
		.vb-row {
			margin-top: 7.8rem;
		}
		.play-row {
			gap: 0.35rem;
		}
		.crate {
			padding: 0.36rem 0.3rem 0.42rem;
		}
		.crate-fruits {
			grid-template-columns: repeat(3, 2.78rem);
			gap: 0.08rem 0.06rem;
		}
		.fruit-btn,
		.crate-fruit,
		.fruit-spot {
			width: 2.78rem;
			height: 2.78rem;
		}
		.basket {
			width: 4.6rem;
			height: 3.6rem;
			margin-top: 1.5rem;
		}
		.basket-handle {
			width: 2.9rem;
			height: 2.55rem;
			top: -1.35rem;
			border-width: 0.3rem;
		}
		.basket-fruit {
			width: 2.5rem;
			height: 2.5rem;
		}
		.vb-basket {
			width: 5.1rem;
			height: 3.8rem;
			margin-top: 1.4rem;
		}
		.vb-basket .basket-lid {
			top: -0.55rem;
			height: 0.68rem;
		}
		.vb-stamp {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.25rem;
		}
		.tag-tray {
			gap: 0.4rem;
			margin-top: 0.95rem;
			padding: 0.42rem 0.55rem 0.52rem;
		}
		.tag {
			width: 2.95rem;
			height: 2.95rem;
			font-size: 1.2rem;
		}
		.toss-fruit {
			left: 36%;
			top: 44%;
			width: 2.5rem;
			height: 2.5rem;
		}
		.fruit-ghost {
			width: 2.9rem;
			height: 2.9rem;
		}

		/* A mobile */
		.fm-awning {
			height: 2.1rem;
		}
		.fm-awning::after {
			bottom: -0.5rem;
			height: 0.5rem;
		}
		.fm-bunting {
			top: 2.28rem;
		}
		.fm-bunting i {
			width: 0.56rem;
			height: 0.62rem;
		}
		.fm-cloud.c1 {
			left: 3.2rem;
			top: 2.8rem;
			width: 2.6rem;
			height: 0.72rem;
		}
		.fm-cloud.c2 {
			right: 5.6rem;
			top: 4.6rem;
			width: 2.1rem;
			height: 0.6rem;
		}
		.fm-sun {
			right: 4.3rem;
			top: 3.3rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.fm-sun-glow {
			right: -0.6rem;
			top: 1.8rem;
			width: 6.5rem;
			height: 6.5rem;
		}
		.fm-sign {
			top: 3.4rem;
			font-size: 0.78rem;
			padding: 0.1rem 0.55rem 0.14rem;
			border-width: 2.5px;
		}
		.fm-produce {
			left: 0.3rem;
			right: 0.3rem;
			bottom: 12.4rem;
		}
		.fm-bg-basket {
			padding: 0.1rem 0.2rem 0.06rem;
		}
		.fm-bg-basket :global(svg) {
			width: 1.3rem;
			height: 1.3rem;
		}
		.fm-veg {
			padding: 0.08rem 0.25rem 0.06rem;
			gap: 0.16rem;
		}
		.fm-carrot {
			width: 0.5rem;
			height: 1.15rem;
		}
		.fm-carrot.c2 {
			height: 1rem;
		}
		.fm-tomato {
			width: 0.82rem;
			height: 0.82rem;
		}
		.fm-cabbage {
			width: 0.96rem;
			height: 0.92rem;
		}
		.fm-sunflower {
			left: 0.5rem;
			bottom: 9.9rem;
			height: 3.5rem;
		}
		.fm-sunflower i {
			width: 1.7rem;
			height: 1.7rem;
			margin-left: -0.85rem;
		}
		.fm-sunflower i::after {
			width: 0.64rem;
			height: 0.64rem;
			margin: -0.32rem 0 0 -0.32rem;
		}
		.fm-sunflower.s2 {
			left: 1.9rem;
			bottom: 9.4rem;
			height: 2.8rem;
		}
		.fm-sunflower.s2 i {
			width: 1.35rem;
			height: 1.35rem;
			margin-left: -0.675rem;
		}
		.fm-bunny {
			right: 0.5rem;
			top: 5rem;
			width: 3.4rem;
			height: 3.4rem;
		}
		.fm-table {
			height: 10rem;
		}

		/* B mobile */
		.sm-light {
			width: 3.5rem;
			height: 0.36rem;
		}
		.sm-light.l1 {
			left: 0.6rem;
		}
		.sm-light.l2 {
			right: 0.6rem;
		}
		.sm-aisle-sign {
			top: 1.15rem;
			font-size: 0.74rem;
			padding: 0.15rem 0.6rem 0.18rem;
		}
		.sm-shelf {
			left: 0.25rem;
			right: 0.25rem;
			height: 1.7rem;
		}
		.sm-shelf.row1 {
			top: 2.95rem;
		}
		.sm-shelf.row2 {
			top: 5.2rem;
		}
		.sm-item.jar {
			width: 0.78rem;
			height: 1.05rem;
		}
		.sm-item.box {
			width: 0.86rem;
			height: 1.2rem;
		}
		.sm-item.bottle {
			width: 0.6rem;
			height: 1.35rem;
		}
		.sm-price-strip {
			width: 1.8rem;
			height: 0.34rem;
		}
		.sm-tiles {
			height: 9.6rem;
			background-size: 2rem 2rem;
		}
		.sm-table {
			height: 10rem;
		}

		/* C mobile */
		.vb-window {
			left: 0.55rem;
			top: 0.75rem;
			width: 4.7rem;
			height: 3.5rem;
			border-width: 0.26rem;
		}
		.vb-window-sun {
			width: 0.95rem;
			height: 0.95rem;
		}
		.vb-window-cloud {
			width: 1.4rem;
			height: 0.42rem;
		}
		.vb-chalkboard {
			right: 0.55rem;
			top: 0.85rem;
			width: 3.3rem;
			height: 2.6rem;
			font-size: 0.98rem;
			border-width: 0.24rem;
		}
		.vb-tools {
			gap: 0.5rem;
		}
		.vb-tool {
			height: 1.7rem;
		}
		.vb-tool.rake {
			height: 1.55rem;
		}
		.vb-tool.trowel::after {
			width: 0.8rem;
			height: 0.95rem;
		}
		.vb-tool.rake::after {
			width: 1.1rem;
		}
		.vb-shelf {
			left: 0.55rem;
			right: 0.55rem;
			top: 4.75rem;
			height: 1.75rem;
		}
		.vb-seed {
			width: 0.82rem;
			height: 1.15rem;
		}
		.vb-jar {
			width: 1.05rem;
			height: 1.35rem;
		}
		.vb-jar.j2 {
			height: 1.2rem;
		}
		.vb-produce {
			left: 0.4rem;
			right: 0.4rem;
			bottom: 12.3rem;
		}
		.vb-bg-basket :global(svg) {
			width: 1.3rem;
			height: 1.3rem;
		}
		.vb-straw {
			bottom: 10.2rem;
		}
		.vb-tomato {
			width: 0.82rem;
			height: 0.82rem;
		}
		.vb-cabbage {
			width: 0.96rem;
			height: 0.92rem;
		}
		.vb-carrot {
			width: 0.5rem;
			height: 1.1rem;
		}
		.vb-bench {
			height: 10rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.helper,
		.pip,
		.tag,
		.crate,
		.fruit-btn,
		.fruit-spot,
		.basket,
		.basket-body,
		.fruit-ghost {
			transition: none;
		}
		.spark,
		.fm-cloud,
		.fm-sun-glow,
		.fm-sunflower,
		.fm-bunting i,
		.fm-bunny,
		.fm-bunny.hop,
		.fm-bunny.oops,
		.fm-bunny :global(svg),
		.sm-light,
		.sm-sunbeam,
		.vb-window-sun,
		.vb-window-cloud,
		.vb-tools,
		.fruit-spot,
		.toss-fruit,
		.sm-special,
		.basket.landed,
		.tag.awake,
		.tag.awake:not(:disabled),
		.tag.good:disabled,
		.tag.wrong:disabled,
		.vb-basket.good .basket-lid,
		.vb-stamp {
			animation: none;
		}
		.burst {
			display: none;
		}
		.toss-fruit {
			display: none;
		}
		.fruit-ghost {
			transform: translate(-50%, -50%) scale(1.1);
		}
		.tag:not(:disabled):hover {
			transform: none;
		}
		.sm-special {
			opacity: 1;
			transform: translateX(-50%) rotate(-5deg);
		}
		.vb-stamp {
			opacity: 1;
			transform: translate(-50%, -50%) rotate(-12deg);
		}
	}
</style>
