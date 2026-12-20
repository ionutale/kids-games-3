<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One less redesign, round 5 (farm-stall iterations).
	 * Evolves the round-4 pick A (Farmer's market stall) into three concrete
	 * interaction + sticker/UI iterations over the same four demo boards, using
	 * the shared realistic fruit.* stickers and the shared realistic bunny
	 * face.happy in A and B only:
	 *   A Golden morning farm stall   — warm golden-morning light, red/cream awning, bunting, FARM FRESH sign, tiered produce stand, sunflowers, bees, butterflies, honey-wood table, round wicker basket, wooden price tags, Bunny the stall farmer with a little apron; a honey ★ SOLD sticker stamps onto the crate on a right tag.
	 *   B Farm-shop checkout          — striped/cream stall, produce crates, FARM SHOP sign, warm morning sky, honey-wood counter, crate + shopping basket + chunky toy cash register (display ?, keys grid, cash drawer, receipt), Bunny the cashier; option tags are big cream/honey price-ticket keys.
	 *   C Market cart with twine line — wooden market cart with red/cream canopy, two big wagon wheels, produce basket + veg, MARKET CART sign, crate + cart basket, wooden tags hanging from a swaying twine line; a right tag swings wide, flips green and a − 1 honey pennant unfurls across the cart. No bunny.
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
	const PREFIX: Record<PrototypeMechanicKey, string> = { A: 'gm', B: 'fc', C: 'mc' };

	type StallFeedback = 'correct' | 'wrong' | null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(PREFIX[iteration]);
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
	function equationFor(boardData: OneLessDemoBoard, state: StallFeedback): string {
		return state === 'correct'
			? `${boardData.shown} − 1 = ${boardData.answer}`
			: `${boardData.shown} − 1 = ?`;
	}

	// ── Shared two-phase game state (move one fruit → choose how many remain) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<StallFeedback>(null);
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
		moved ? `${active.basketWord} with 1 ${current.fruit}` : `Empty ${active.basketWord}`
	);
	const helper = $derived.by(() => {
		const c = current;
		if (feedback === 'correct') return `One less than ${c.shown} is ${c.answer}!`;
		if (feedback === 'wrong') return active.wrongHelper;
		if (dragActive) return hoverBasket ? active.dragHotHelper : active.dragIdleHelper;
		if (moved) return active.afterMoveHelper;
		return active.initialHelper;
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
	<title>Lumi — One less redesign round 5 (farm-stall iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 5 (iterations) · not shipped</span>
		<h1>One less — farm-stall iterations</h1>
		<p>
			Learning goal: <strong>{m.oless_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>oless_prompt_lead</code>/<code>
				oless_prompt_word
			</code>/<code>oless_prompt_tail</code>
			({m.oless_prompt_lead()}{m.oless_prompt_word()}{m.oless_prompt_tail()}) and hint
			<code>oless_hint</code>
			({m.oless_hint()}). After the round-1–3 pond iterations, the user asked for a new direction —
			<strong>
				a crate of fruit → move one fruit into a basket → select how many fruit remain
			</strong>
			— and in round 4 picked <strong>A Farmer's market stall</strong> from the farm-shop
			prototypes. Round 5 iterates on that chosen stall concept with three concrete interaction +
			sticker/UI variations over the same four demo boards — Board 1 Level 1 / apple / shown 3 → one
			less 2 (options 4, 2), Board 2 Level 4 / banana / shown 5 → one less 4 (options 2, 4, 6),
			Board 3 Level 7 / lemon / shown 7 → one less 6 (options 5, 6, 8), Board 4 Level 10 /
			watermelon / shown 9 → one less 8 (options 7, 10, 8, 6). Every iteration shares the same
			two-phase mechanic: a crate holds the shown fruit with a small count chip and an empty basket
			sits beside it, while the numeral tags in a tray below are greyed out and disabled. The child
			moves exactly one fruit into the basket — drag (8 px lift, fixed fruit ghost, dimmed source,
			honey-hot drop zone, calm drop-away cancels with no penalty) or tap (the fruit arcs into the
			basket and the basket wiggles). The crate then shows one less fruit with one dashed empty
			spot, the count chip shows “?”, the basket holds one fruit and the tags wake up. Tapping the
			right tag (<code>shown − 1</code>) hops/flips it green, greens the crate, bursts 6 sparks,
			plays <code>correctTap</code>
			“Yes!”, turns the helper green with <code>One less than shown is answer!</code>, holds 1040 ms
			with the honey pip still empty, then fills the pip and advances. A wrong tag corals and
			shakes/wobbles, plays <code>tryAgain</code>
			“Try again!”, counts a miss and locks every tag for 900 ms while the crate stays at one less; after
			the lock the tags stay usable. There is no fail state.
			<strong>A Golden morning farm stall</strong>
			— warm golden-morning light (pulsing golden sun glow, spinning sun rays, warm sky gradient), red/cream
			striped awning with scalloped edge and bunting, a hanging FARM FRESH sign, tiered produce stands
			with extra fruit and CSS vegetables, swaying sunflowers, drifting bees and butterflies, a honey-wood
			trestle table, a slatted farm crate, a large round wicker basket with handle, wooden price tags
			on a tray, and the shared realistic bunny <code>face.happy</code> as the friendly stall farmer
			with a little apron peeking behind the stall. <strong>Twist:</strong>
			on a right price tag a honey “SOLD” star sticker stamps onto the crate with a little bounce, the
			crate greens, 6 sparks burst and Bunny hops; a wrong tag corals and Bunny oops-wobbles.
			<strong>B Farm-shop checkout</strong>
			— striped/cream market stall with produce crates behind, a hanging FARM SHOP sign and warm morning
			sky; the crate of fruit and wicker basket sit on a honey-wood counter beside a chunky wooden
			<strong>toy cash register</strong>
			with a decorative keys grid, a display window (showing “?” before choosing) and a cash drawer; the
			option tags are big cream/honey price-ticket keys on the counter, and the shared bunny
			<code>face.happy</code>
			is the cashier. <strong>Twist:</strong>
			tapping the right price key dings and wiggles the register, the display greens showing the answer
			numeral, the cash drawer slides open with a paper receipt reading the answer, the crate greens,
			6 sparks burst, the helper turns green and Bunny hops; a wrong key corals and shakes the register
			and display. <strong>C Market cart with twine price line</strong> (no bunny) — a wooden market
			cart with a red/cream canopy roof, two big wagon wheels, produce crates and a hanging MARKET
			CART sign; the crate of fruit and wicker basket sit on the cart counter, and the option tags
			are wooden price tags hanging from a twine line stretched across the cart with a gentle sway
			(off under reduced motion). <strong>Twist:</strong> the right hanging tag swings wide and
			flips green, a “− 1” honey pennant/ribbon unfurls across the cart, the crate greens, 6 sparks
			burst and the helper turns green; a wrong tag wobbles coral before the 900 ms lock. Shared art
			only: the 10 approved shared realistic <code>fruit.*</code> stickers via <code>FruitArt</code>
			and the shared realistic bunny <code>face.happy</code> sticker in A and B only — no new stickers,
			art keys or messages. Every iteration ends with Confetti (skipped under reduced motion), a dashed
			wooden win frame with realistic apple + watermelon, 3 stars and Play again.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="One less farm-stall iterations">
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
						<span class="gm-sky" aria-hidden="true"></span>
						<span class="gm-sun-rays" aria-hidden="true"></span>
						<span class="gm-sun-glow" aria-hidden="true"></span>
						<span class="gm-sun" aria-hidden="true"></span>
						<span class="gm-cloud c1" aria-hidden="true"></span>
						<span class="gm-cloud c2" aria-hidden="true"></span>
						<span class="gm-awning" aria-hidden="true"></span>
						<span class="gm-bunting" aria-hidden="true">
							{#each BUNTING as n (n)}<i></i>{/each}
						</span>
						<span class="gm-sign" aria-hidden="true">FARM FRESH</span>
						<div class="gm-stand" aria-hidden="true">
							<div class="gm-tier left">
								<span class="gm-bg-basket top">
									<FruitArt fruit="orange" i={0} /><FruitArt fruit="pear" i={1} /><FruitArt
										fruit="apple"
										i={2}
									/>
								</span>
								<span class="gm-tier-shelf"></span>
								<span class="gm-veg">
									<i class="gm-carrot c1"></i><i class="gm-carrot c2"></i><i class="gm-tomato"
									></i><i class="gm-cabbage"></i>
								</span>
								<span class="gm-tier-shelf low"></span>
							</div>
							<div class="gm-tier right">
								<span class="gm-bg-basket">
									<FruitArt fruit="grapes" i={3} /><FruitArt fruit="strawberry" i={4} /><FruitArt
										fruit="peach"
										i={5}
									/>
								</span>
								<span class="gm-tier-shelf"></span>
							</div>
						</div>
						<span class="gm-sunflower s1" aria-hidden="true"><i></i></span>
						<span class="gm-sunflower s2" aria-hidden="true"><i></i></span>
						<span class="gm-bee b1" aria-hidden="true"></span>
						<span class="gm-bee b2" aria-hidden="true"></span>
						<span class="gm-butterfly f1" aria-hidden="true"></span>
						<span class="gm-butterfly f2" aria-hidden="true"></span>
						<div
							class="gm-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label="Bunny the stall farmer" />
							<span class="gm-apron" aria-hidden="true"></span>
						</div>
						<span class="gm-table" aria-hidden="true"></span>
					{:else if iteration === 'B'}
						<span class="fc-sky" aria-hidden="true"></span>
						<span class="fc-sun-glow" aria-hidden="true"></span>
						<span class="fc-sun" aria-hidden="true"></span>
						<span class="fc-cloud c1" aria-hidden="true"></span>
						<span class="fc-cloud c2" aria-hidden="true"></span>
						<span class="fc-awning" aria-hidden="true"></span>
						<span class="fc-bunting" aria-hidden="true">
							{#each BUNTING as n (n)}<i></i>{/each}
						</span>
						<span class="fc-sign" aria-hidden="true">FARM SHOP</span>
						<div class="fc-bg-crates" aria-hidden="true">
							<span class="fc-bg-crate">
								<FruitArt fruit="apple" i={0} /><FruitArt fruit="orange" i={1} />
							</span>
							<span class="fc-bg-crate">
								<FruitArt fruit="pear" i={2} /><FruitArt fruit="grapes" i={3} />
							</span>
						</div>
						<div
							class="fc-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label="Bunny the shop cashier" />
							<span class="fc-bow" aria-hidden="true"></span>
						</div>
						<span class="fc-floor" aria-hidden="true"></span>
						<span class="fc-counter" aria-hidden="true"></span>
					{:else}
						<span class="mc-sky" aria-hidden="true"></span>
						<span class="mc-sun-glow" aria-hidden="true"></span>
						<span class="mc-sun" aria-hidden="true"></span>
						<span class="mc-cloud c1" aria-hidden="true"></span>
						<span class="mc-cloud c2" aria-hidden="true"></span>
						<span class="mc-poles" aria-hidden="true"></span>
						<span class="mc-canopy" aria-hidden="true"></span>
						<span class="mc-canopy-trim" aria-hidden="true"></span>
						<span class="mc-sign" aria-hidden="true">MARKET CART</span>
						<div class="mc-produce" aria-hidden="true">
							<span class="mc-bg-basket">
								<FruitArt fruit="orange" i={0} /><FruitArt fruit="pear" i={1} />
							</span>
							<span class="mc-veg">
								<i class="mc-carrot"></i><i class="mc-tomato"></i><i class="mc-cabbage"></i>
							</span>
						</div>
						<span class="mc-cart-body" aria-hidden="true"></span>
						<span class="mc-wheel left" aria-hidden="true"><i></i></span>
						<span class="mc-wheel right" aria-hidden="true"><i></i></span>
						<span class="mc-counter" aria-hidden="true"></span>
					{/if}

					{#if iteration === 'C' && feedback === 'correct'}
						<span class="mc-pennant" aria-hidden="true"><span>− 1</span></span>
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
												aria-label={`Move one ${current.fruit} into the ${active.basketWord}`}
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
								{#if iteration === 'A' && feedback === 'correct'}
									<span class="gm-sold" aria-hidden="true">
										<span class="gm-sold-star">★</span> SOLD
									</span>
								{/if}
							</div>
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
						</div>
						{#if iteration === 'B'}
							<div
								class="fc-register"
								class:ding={feedback === 'correct'}
								class:error={feedback === 'wrong'}
								role="img"
								aria-label="Toy cash register"
							>
								<span class="fc-reg-top" aria-hidden="true"></span>
								<span
									class="fc-reg-display"
									class:good={feedback === 'correct'}
									class:wrong={feedback === 'wrong'}
									aria-hidden="true"
								>
									{feedback === 'correct' ? current.answer : '?'}
								</span>
								<span class="fc-reg-keys" aria-hidden="true">
									{#each range(9) as k (k)}<i></i>{/each}
								</span>
								<span class="fc-reg-drawer" class:open={feedback === 'correct'} aria-hidden="true"
								></span>
								{#if feedback === 'correct'}
									<span class="fc-receipt" aria-hidden="true">{current.answer}</span>
								{/if}
							</div>
						{/if}
					</div>

					{#if tossing}
						<span class="toss-fruit {prefix}-toss" aria-hidden="true">
							<FruitArt fruit={current.fruit} />
						</span>
					{/if}

					{#if iteration === 'C'}
						<div
							class="tag-tray {prefix}-tags"
							role="group"
							aria-label={`One less than ${current.shown}`}
						>
							<span class="mc-twine" aria-hidden="true"></span>
							{#each current.options as value, index (value)}
								<span class="mc-hang" style={`--sway-delay:${index * -0.62}s;`}>
									<i class="mc-string" aria-hidden="true"></i>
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
								</span>
							{/each}
						</div>
					{:else}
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
					{/if}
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
				10 shared realistic <code>fruit.*</code> stickers reused across all three round-5 farm-stall
				iterations (no new stickers, art keys or messages) plus the shared realistic bunny
				<code>face.happy</code>
				sticker in A and B only — legacy <code>FruitArt</code> SVG stays as fallback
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
		border-color: #3f8f62;
		background: linear-gradient(135deg, #e9f7ee, #d5eedd);
		box-shadow: 0 0.3rem 0.8rem rgba(63, 143, 98, 0.26);
	}

	.proto-tab[data-tab='C'].active {
		border-color: #b9533f;
		background: linear-gradient(135deg, #fbebe3, #f5d9cc);
		box-shadow: 0 0.3rem 0.8rem rgba(185, 83, 63, 0.26);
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
		background: #b9533f;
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

	.gm-helper {
		background: #fff3dc;
		border-color: #ecc98f;
		color: #7a4a12;
	}

	.fc-helper {
		background: #e9f6ec;
		border-color: #a9d9b8;
		color: #1d6b3f;
	}

	.mc-helper {
		background: #fbeae3;
		border-color: #e6b9a6;
		color: #8a3b2a;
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

	.gm-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.fc-win-art {
		background: linear-gradient(135deg, #eef9f0, #d9f0e0);
		border-color: #3f8f62;
	}

	.mc-win-art {
		background: linear-gradient(135deg, #fbeee6, #f6dccf);
		border-color: #b9533f;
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
		min-height: 30rem;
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
		min-height: 10rem;
	}

	.gm-row,
	.fc-row,
	.mc-row {
		margin-top: 8.05rem;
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

	/* Basket shared geometry */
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

	/* ══ A — Golden morning farm stall ═══════════════════════════════════════ */
	.gm-stage {
		background: #ffe1a3;
		border-color: #d9a05b;
	}

	.gm-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #ffd27a 0%, #ffe3a6 30%, #fff1cf 56%, #f6dfae 100%);
		z-index: 0;
	}

	.gm-sun-rays {
		position: absolute;
		right: 3.1rem;
		top: 1rem;
		width: 9.4rem;
		height: 9.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 205, 96, 0.72) 0 5deg,
			transparent 5deg 18deg
		);
		-webkit-mask-image: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
		mask-image: radial-gradient(circle, transparent 0 24%, #000 30% 62%, transparent 72%);
		z-index: 1;
		pointer-events: none;
		animation: gm-rays-spin 26s linear infinite;
	}

	.gm-sun-glow {
		position: absolute;
		right: 2rem;
		top: 2.4rem;
		width: 8.5rem;
		height: 8.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 150, 0.9) 0%,
			rgba(255, 220, 120, 0.38) 45%,
			rgba(255, 210, 110, 0) 72%
		);
		z-index: 1;
		pointer-events: none;
		animation: shop-sun-pulse 5.4s ease-in-out infinite alternate;
	}

	.gm-sun {
		position: absolute;
		right: 6.2rem;
		top: 4.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow:
			0 0 0 0.34rem rgba(255, 222, 134, 0.5),
			0 0 0 0.72rem rgba(255, 202, 112, 0.26);
		z-index: 1;
		pointer-events: none;
	}

	.gm-cloud,
	.fc-cloud,
	.mc-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
		pointer-events: none;
		animation: shop-cloud-drift 7s ease-in-out infinite alternate;
	}

	.gm-cloud::before,
	.gm-cloud::after,
	.fc-cloud::before,
	.fc-cloud::after,
	.mc-cloud::before,
	.mc-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.gm-cloud::before,
	.fc-cloud::before,
	.mc-cloud::before {
		left: 22%;
		top: -58%;
		width: 55%;
		height: 130%;
	}

	.gm-cloud::after,
	.fc-cloud::after,
	.mc-cloud::after {
		right: 12%;
		top: -34%;
		width: 38%;
		height: 95%;
	}

	.gm-cloud.c1 {
		left: 5.5rem;
		top: 3.3rem;
		width: 3.6rem;
		background: #fff7e6;
	}

	.gm-cloud.c1::before,
	.gm-cloud.c1::after {
		background: #fff7e6;
	}

	.gm-cloud.c2 {
		right: 9.5rem;
		top: 5.4rem;
		width: 2.8rem;
		height: 0.8rem;
		animation-delay: -3s;
	}

	.gm-awning {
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

	.gm-awning::after {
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

	.gm-bunting,
	.fc-bunting {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 2.86rem;
		display: flex;
		justify-content: space-around;
		align-items: flex-start;
		z-index: 4;
		pointer-events: none;
		border-top: 2px solid #9a6327;
		padding-top: 0.04rem;
	}

	.gm-bunting i,
	.fc-bunting i {
		display: block;
		width: 0.72rem;
		height: 0.8rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: shop-sway 2.8s ease-in-out infinite alternate;
	}

	.gm-bunting i:nth-child(3n + 1) {
		background: #e4574f;
	}

	.gm-bunting i:nth-child(3n + 2) {
		background: #5aa9e6;
	}

	.gm-bunting i:nth-child(3n) {
		background: #6aa84f;
	}

	.gm-bunting i:nth-child(even),
	.fc-bunting i:nth-child(even) {
		animation-delay: -1.2s;
	}

	.fc-bunting i:nth-child(3n + 1) {
		background: #3f8f62;
	}

	.fc-bunting i:nth-child(3n + 2) {
		background: #f5a623;
	}

	.fc-bunting i:nth-child(3n) {
		background: #fff4df;
		border: 1px solid #d9b27c;
		box-sizing: border-box;
	}

	.gm-sign {
		position: absolute;
		left: 50%;
		top: 4.05rem;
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

	.gm-sign::before,
	.gm-sign::after {
		content: '';
		position: absolute;
		top: -0.78rem;
		width: 2px;
		height: 0.78rem;
		background: #8d5a26;
	}

	.gm-sign::before {
		left: 18%;
	}

	.gm-sign::after {
		right: 18%;
	}

	.gm-stand {
		position: absolute;
		left: 0.65rem;
		right: 0.65rem;
		bottom: 11.2rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		z-index: 2;
		pointer-events: none;
	}

	.gm-tier {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
	}

	.gm-tier-shelf {
		display: block;
		width: calc(100% + 0.55rem);
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a05b, #8a5a26);
		box-shadow: 0 0.16rem 0.25rem rgba(70, 40, 15, 0.25);
	}

	.gm-tier-shelf.low {
		width: calc(100% + 0.3rem);
	}

	.gm-bg-basket {
		display: flex;
		align-items: flex-end;
		gap: 0.04rem;
		padding: 0.15rem 0.3rem 0.1rem;
		border-radius: 0.4rem 0.4rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #c99257, #a56d32);
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.gm-bg-basket :global(svg) {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
	}

	.gm-veg {
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		padding: 0.12rem 0.35rem 0.08rem;
		border-radius: 0.35rem;
		background: #c99257;
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.gm-carrot,
	.mc-carrot {
		display: block;
		width: 0.62rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #f28a3a, #e06c22);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform: rotate(-8deg);
	}

	.gm-carrot.c2 {
		transform: rotate(9deg);
		height: 1.3rem;
	}

	.gm-tomato,
	.mc-tomato {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #ff8a7a, #d9403a);
		box-shadow: inset 0 -0.12rem 0.14rem rgba(120, 20, 15, 0.3);
	}

	.gm-cabbage,
	.mc-cabbage {
		display: block;
		width: 1.25rem;
		height: 1.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #c9e8a8, #7ab55c);
		box-shadow: inset 0 0 0 0.14rem rgba(80, 130, 60, 0.35);
	}

	.gm-sunflower {
		position: absolute;
		left: 1rem;
		bottom: 10.95rem;
		width: 0.28rem;
		height: 4.6rem;
		background: #5e9a45;
		z-index: 2;
		transform-origin: 50% 100%;
		pointer-events: none;
		animation: shop-sway 3.4s ease-in-out infinite alternate;
		border-radius: 999px;
	}

	.gm-sunflower::before {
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

	.gm-sunflower::after {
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

	.gm-sunflower i {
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

	.gm-sunflower i::after {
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

	.gm-sunflower.s2 {
		left: 2.7rem;
		bottom: 10.45rem;
		height: 3.6rem;
		animation-delay: -1.4s;
	}

	.gm-sunflower.s2 i {
		width: 1.75rem;
		height: 1.75rem;
		margin-left: -0.875rem;
	}

	.gm-bee {
		position: absolute;
		width: 0.85rem;
		height: 0.56rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #f5b326 0 0.2rem, #4a2c2a 0.2rem 0.34rem);
		z-index: 2;
		pointer-events: none;
		box-shadow: 0 0.08rem 0.12rem rgba(70, 40, 15, 0.25);
	}

	.gm-bee::before,
	.gm-bee::after {
		content: '';
		position: absolute;
		top: -0.3rem;
		width: 0.46rem;
		height: 0.36rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		border: 1px solid rgba(180, 150, 90, 0.45);
	}

	.gm-bee::before {
		left: 0.08rem;
		transform: rotate(-24deg);
	}

	.gm-bee::after {
		right: 0.08rem;
		transform: rotate(24deg);
	}

	.gm-bee.b1 {
		left: 6.6rem;
		top: 6.4rem;
		animation: gm-fly-a 6.5s ease-in-out infinite alternate;
	}

	.gm-bee.b2 {
		right: 9.8rem;
		top: 2.95rem;
		animation: gm-fly-b 7.4s ease-in-out infinite alternate;
	}

	.gm-butterfly {
		position: absolute;
		width: 0.95rem;
		height: 0.8rem;
		z-index: 2;
		pointer-events: none;
	}

	.gm-butterfly::before,
	.gm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.5rem;
		height: 0.72rem;
		border-radius: 70% 70% 60% 60%;
		background: linear-gradient(180deg, #ffb0c8, #f27a9a);
		box-shadow: inset 0 0 0 0.08rem rgba(255, 255, 255, 0.45);
	}

	.gm-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		transform: rotate(-14deg);
	}

	.gm-butterfly::after {
		right: 0;
		transform-origin: 0 50%;
		transform: rotate(14deg);
	}

	.gm-butterfly.f1 {
		right: 2.6rem;
		top: 6.8rem;
		animation: gm-flutter-a 7s ease-in-out infinite alternate;
	}

	.gm-butterfly.f2 {
		left: 12.5rem;
		top: 2.6rem;
		animation: gm-flutter-b 8.2s ease-in-out infinite alternate;
	}

	.gm-bunny,
	.fc-bunny {
		position: absolute;
		width: 4.3rem;
		height: 4.3rem;
		z-index: 4;
		transform-origin: 50% 100%;
		pointer-events: none;
		filter: drop-shadow(0 0.18rem 0.2rem rgba(70, 40, 15, 0.28));
	}

	.gm-bunny {
		right: 1rem;
		top: 5.15rem;
	}

	.gm-bunny :global(svg),
	.fc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gm-bunny.hop,
	.fc-bunny.hop {
		animation: shop-bunny-hop 640ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.gm-bunny.oops,
	.fc-bunny.oops {
		animation: shop-bunny-oops 540ms ease;
	}

	.gm-apron {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		width: 2.4rem;
		height: 1.1rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #fff6e2, #ffe6b4);
		border: 2px solid #d9a05b;
		box-sizing: border-box;
		box-shadow: inset 0 -0.2rem 0 rgba(217, 160, 91, 0.25);
	}

	.gm-apron::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.24rem;
		width: 0.9rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.3rem 0.3rem;
		border: 1.5px solid #d9a05b;
		border-top: 0;
		box-sizing: border-box;
	}

	.gm-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 11.2rem;
		z-index: 1;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#eec084 0 0.6rem,
			#c08a4c 0.6rem 1.25rem,
			#a56d32 1.25rem 1.5rem,
			#fff6e6 1.5rem
		);
	}

	.gm-table::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 1.5rem;
		bottom: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 2.6rem,
			rgba(217, 83, 79, 0.22) 2.6rem 3.3rem
		);
	}

	.gm-crate {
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

	.gm-crate .crate-slat {
		background: rgba(110, 70, 30, 0.32);
	}

	.gm-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.55);
	}

	.gm-sold {
		position: absolute;
		right: -0.8rem;
		top: -1.05rem;
		z-index: 6;
		display: inline-flex;
		align-items: center;
		gap: 0.16rem;
		padding: 0.14rem 0.5rem 0.17rem 0.4rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #ffe49a, #ffc94d);
		border: 2.5px solid #e0a03c;
		color: #7a4a12;
		font-size: 0.72rem;
		font-weight: 900;
		letter-spacing: 0.07em;
		line-height: 1;
		white-space: nowrap;
		box-shadow:
			0 0.2rem 0 #c6862a,
			0 0.34rem 0.5rem rgba(120, 70, 15, 0.3);
		pointer-events: none;
		animation: gm-sold-stamp 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gm-sold-star {
		font-size: 0.9rem;
		line-height: 1;
		color: #c0392b;
	}

	.gm-basket {
		width: 5.8rem;
		height: 4.4rem;
	}

	.gm-basket .basket-handle {
		width: 3.7rem;
		height: 3.1rem;
		top: -1.75rem;
		border-width: 0.36rem;
		border-color: #9a6327;
	}

	.gm-basket .basket-body {
		border-radius: 44% 44% 46% 46% / 34% 34% 62% 62%;
		border-color: #9a6327;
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
	}

	.gm-tags {
		background: linear-gradient(180deg, #e9c088, #d3a05d);
		border: 2px solid #a56d32;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #8d5a26,
			0 0.4rem 0.6rem rgba(80, 50, 20, 0.2);
	}

	.gm-tag {
		background: linear-gradient(180deg, #f6dba9, #ddb06e);
		border-color: #a56d32;
		color: #5c3612;
		box-shadow:
			0 0.22rem 0 #8d5a26,
			0 0.34rem 0.45rem rgba(80, 50, 20, 0.22);
	}

	/* ══ B — Farm-shop checkout ═════════════════════════════════════════════ */
	.fc-stage {
		background: #ffe8b5;
		border-color: #7fb08a;
	}

	.fc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0f2 0%, #cdeaf8 28%, #ffe8b0 58%, #ffdb9e 100%);
		z-index: 0;
	}

	.fc-sun-glow {
		position: absolute;
		left: 1.4rem;
		top: 2.4rem;
		width: 8rem;
		height: 8rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 150, 0.88) 0%,
			rgba(255, 220, 120, 0.34) 45%,
			rgba(255, 210, 110, 0) 72%
		);
		z-index: 1;
		pointer-events: none;
		animation: shop-sun-pulse 5.6s ease-in-out infinite alternate;
	}

	.fc-sun {
		position: absolute;
		left: 4.1rem;
		top: 4.6rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow:
			0 0 0 0.3rem rgba(255, 222, 134, 0.5),
			0 0 0 0.62rem rgba(255, 202, 112, 0.26);
		z-index: 1;
		pointer-events: none;
	}

	.fc-cloud.c1 {
		left: 8.2rem;
		top: 3.2rem;
		width: 3.1rem;
	}

	.fc-cloud.c2 {
		right: 8.6rem;
		top: 5.2rem;
		width: 2.5rem;
		height: 0.78rem;
		animation-delay: -3s;
	}

	.fc-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #3f8f62 0 1.5rem, #fff6e4 1.5rem 3rem);
		border-bottom: 0.28rem solid #2f7250;
		z-index: 3;
		pointer-events: none;
		box-shadow: 0 0.3rem 0.5rem rgba(40, 70, 45, 0.2);
	}

	.fc-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -0.58rem;
		height: 0.58rem;
		background:
			radial-gradient(circle at 0.5rem 0, #fff6e4 0 0.3rem, transparent 0.32rem) 0 0 / 2rem 0.58rem
				repeat-x,
			radial-gradient(circle at 0.5rem 0, #3f8f62 0 0.3rem, transparent 0.32rem) 1rem 0 / 2rem
				0.58rem repeat-x;
	}

	.fc-bunting {
		top: 2.62rem;
		border-top-color: #2f7250;
	}

	.fc-sign {
		position: absolute;
		left: 50%;
		top: 3.72rem;
		transform: translateX(-50%) rotate(1.5deg);
		z-index: 4;
		padding: 0.16rem 0.85rem 0.2rem;
		border-radius: 0.5rem;
		background: #fff6e2;
		border: 3px solid #2f7250;
		color: #235c3e;
		font-weight: 900;
		font-size: 0.95rem;
		letter-spacing: 0.09em;
		white-space: nowrap;
		box-shadow:
			0 0.22rem 0 #1f5238,
			0 0.36rem 0.5rem rgba(30, 70, 45, 0.22);
		pointer-events: none;
	}

	.fc-sign::before,
	.fc-sign::after {
		content: '';
		position: absolute;
		top: -0.78rem;
		width: 2px;
		height: 0.78rem;
		background: #2f7250;
	}

	.fc-sign::before {
		left: 18%;
	}

	.fc-sign::after {
		right: 18%;
	}

	.fc-bg-crates {
		position: absolute;
		right: 0.7rem;
		top: 5.15rem;
		display: flex;
		gap: 0.4rem;
		z-index: 2;
		pointer-events: none;
	}

	.fc-bg-crate {
		display: flex;
		align-items: flex-end;
		gap: 0.02rem;
		padding: 0.14rem 0.24rem 0.12rem;
		border-radius: 0.4rem;
		background: repeating-linear-gradient(
			180deg,
			#e9c48d 0 0.7rem,
			#c99a5f 0.7rem 0.8rem,
			#dfb47c 0.8rem 1.45rem
		);
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.22);
	}

	.fc-bg-crate :global(svg) {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
	}

	.fc-bunny {
		left: 1rem;
		top: 5.1rem;
	}

	.fc-bow {
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 1.5rem;
		height: 0.62rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #5fb583, #2f8a5b);
		clip-path: polygon(
			0 0,
			42% 32%,
			50% 50%,
			58% 32%,
			100% 0,
			100% 100%,
			58% 68%,
			50% 50%,
			42% 68%,
			0 100%
		);
		filter: drop-shadow(0 0.08rem 0 rgba(30, 70, 45, 0.35));
	}

	.fc-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 10.4rem;
		z-index: 1;
		pointer-events: none;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 4.2rem,
				rgba(120, 80, 40, 0.16) 4.2rem 4.32rem
			),
			linear-gradient(180deg, #e8c591 0%, #d9b076 100%);
		border-top: 0.26rem solid #b98b55;
	}

	.fc-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 11.2rem;
		z-index: 2;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#f3cf9a 0 0.55rem,
			#cf9a5b 0.55rem 1.15rem,
			#a56d32 1.15rem 1.4rem,
			#fff3dc 1.4rem
		);
	}

	.fc-counter::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 1.4rem;
		bottom: 0;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 3.2rem,
			rgba(165, 109, 50, 0.16) 3.2rem 3.5rem
		);
	}

	.fc-crate {
		background: repeating-linear-gradient(
			180deg,
			#e9c48d 0 1.05rem,
			#c99a5f 1.05rem 1.18rem,
			#dfb47c 1.18rem 2.2rem
		);
		border: 3px solid #7a4d20;
		border-radius: 0.7rem;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.42),
			0 0.3rem 0 #6b4210,
			0 0.5rem 0.7rem rgba(70, 40, 15, 0.26);
	}

	.fc-crate .crate-slat {
		background: rgba(110, 65, 25, 0.3);
	}

	.fc-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.55);
	}

	.fc-basket {
		width: 5.5rem;
		height: 4.2rem;
	}

	.fc-basket .basket-handle {
		border-color: #9a6327;
	}

	.fc-basket .basket-body {
		border-color: #9a6327;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.26) 0 0.12rem,
				transparent 0.12rem 0.58rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.22) 0 0.12rem,
				transparent 0.12rem 0.44rem
			),
			linear-gradient(180deg, #e0b073, #bd8140);
	}

	.fc-register {
		position: relative;
		flex: none;
		width: 5.3rem;
		height: 5.2rem;
		margin-top: 1.5rem;
		z-index: 4;
		box-sizing: border-box;
		border-radius: 0.7rem 0.7rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #d9a05b 0%, #b97f42 60%, #9a6327 100%);
		border: 3px solid #7a4d20;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.38),
			0 0.28rem 0 #6b4210,
			0 0.45rem 0.65rem rgba(60, 40, 15, 0.3);
		transform-origin: 50% 100%;
	}

	.fc-reg-top {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: -0.42rem;
		height: 0.62rem;
		border-radius: 0.3rem 0.3rem 0.16rem 0.16rem;
		background: linear-gradient(180deg, #f3cf9a, #c98f4c);
		border: 2px solid #7a4d20;
		box-sizing: border-box;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.fc-reg-display {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 0.5rem;
		height: 1.3rem;
		display: grid;
		place-items: center;
		border-radius: 0.32rem;
		background: linear-gradient(180deg, #e7f2dc, #cfe3c2);
		border: 2px solid #6f8a5f;
		color: #3f5a33;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 0.12rem 0.2rem rgba(40, 60, 30, 0.25);
		box-sizing: border-box;
	}

	.fc-reg-display.good {
		background: linear-gradient(180deg, #d7f2cc, #a8e09a);
		border-color: #3f8f42;
		color: #1f5e23;
	}

	.fc-reg-display.wrong {
		background: linear-gradient(180deg, #ffd9d4, #f59a93);
		border-color: #d9534f;
		color: #8f2a24;
	}

	.fc-reg-keys {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 2.05rem;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.16rem;
	}

	.fc-reg-keys i {
		display: block;
		height: 0.56rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #fff6e2, #ffd66e);
		border: 1.5px solid #a56d32;
		box-sizing: border-box;
		box-shadow: 0 0.08rem 0 rgba(120, 70, 15, 0.35);
	}

	.fc-reg-keys i:nth-child(3n) {
		background: linear-gradient(180deg, #ffe6e0, #f5a79a);
		border-color: #c0392b;
	}

	.fc-reg-keys i:nth-child(9) {
		background: linear-gradient(180deg, #e2f4dc, #9fd694);
		border-color: #3f8f42;
	}

	.fc-reg-drawer {
		position: absolute;
		left: 0.22rem;
		right: 0.22rem;
		bottom: 0.2rem;
		height: 0.86rem;
		border-radius: 0.28rem;
		background: linear-gradient(180deg, #e9bd82, #c98f4c);
		border: 2px solid #7a4d20;
		box-sizing: border-box;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.35);
		transition: transform 160ms ease;
	}

	.fc-reg-drawer::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.15rem;
		height: 0.22rem;
		margin: -0.11rem 0 0 -0.575rem;
		border-radius: 999px;
		background: #7a4d20;
	}

	.fc-reg-drawer.open {
		transform: translateY(0.5rem);
		animation: fc-drawer-slide 460ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.fc-register.ding {
		animation: fc-register-ding 600ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.fc-register.error {
		animation: fc-register-error 460ms ease;
	}

	.fc-receipt {
		position: absolute;
		left: 50%;
		top: 1.85rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.5rem;
		padding-bottom: 0.55rem;
		box-sizing: border-box;
		border-radius: 0.16rem 0.16rem 0.22rem 0.22rem;
		background:
			repeating-linear-gradient(
					180deg,
					transparent 0 0.3rem,
					rgba(165, 109, 50, 0.24) 0.3rem 0.34rem
				)
				0 1.55rem / 100% 0.85rem no-repeat,
			linear-gradient(180deg, #fffef8, #fff3dc);
		border: 1.5px solid #c9a26a;
		border-bottom: 0.28rem dashed #c9a26a;
		color: #5c3612;
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.3rem rgba(60, 40, 15, 0.28);
		transform: translate(-50%, -1.25rem) rotate(-4deg);
		animation: fc-receipt-slide 520ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
		pointer-events: none;
	}

	.fc-tags {
		background: linear-gradient(180deg, #f6dfb6, #e2bd82);
		border: 2px solid #b98548;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.55),
			0 0.26rem 0 #8d5a26,
			0 0.4rem 0.6rem rgba(80, 50, 20, 0.2);
	}

	.fc-tag {
		width: 3.7rem;
		height: 3.3rem;
		background: linear-gradient(180deg, #fffdf4, #ffe4ad);
		border-color: #c98a2e;
		color: #7a4a12;
		border-radius: 0.55rem;
		box-shadow:
			0 0.22rem 0 #b07a2a,
			0 0.36rem 0.45rem rgba(110, 70, 20, 0.25);
	}

	.fc-tag::after {
		content: '';
		position: absolute;
		inset: 0.24rem;
		border: 1.5px dashed rgba(201, 138, 46, 0.55);
		border-radius: 0.36rem;
		pointer-events: none;
	}

	.fc-tag .tag-hole {
		top: 0.3rem;
		background: #c98a2e;
	}

	.fc-tag .tag-face {
		margin-top: 0.34rem;
	}

	/* ══ C — Market cart with twine price line ══════════════════════════════ */
	.mc-stage {
		background: #cfe8f5;
		border-color: #b9533f;
	}

	.mc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #86cbef 0%, #c4e7f8 34%, #ffe9bd 66%, #f7d9a4 100%);
		z-index: 0;
	}

	.mc-sun-glow {
		position: absolute;
		right: 2.2rem;
		top: 2.2rem;
		width: 7.5rem;
		height: 7.5rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 236, 150, 0.88) 0%,
			rgba(255, 220, 120, 0.34) 45%,
			rgba(255, 210, 110, 0) 72%
		);
		z-index: 1;
		pointer-events: none;
		animation: shop-sun-pulse 5.2s ease-in-out infinite alternate;
	}

	.mc-sun {
		position: absolute;
		right: 5.6rem;
		top: 3.6rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbe0 0 30%, #ffd65e 58%, #ffb033 100%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 222, 134, 0.5),
			0 0 0 0.66rem rgba(255, 202, 112, 0.26);
		z-index: 1;
		pointer-events: none;
	}

	.mc-cloud.c1 {
		left: 4.5rem;
		top: 3.5rem;
		width: 3.1rem;
	}

	.mc-cloud.c2 {
		right: 9rem;
		top: 5.5rem;
		width: 2.4rem;
		height: 0.76rem;
		animation-delay: -2.6s;
	}

	.mc-poles {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		top: 2.4rem;
		bottom: 1.2rem;
		z-index: 2;
		pointer-events: none;
	}

	.mc-poles::before,
	.mc-poles::after {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.38rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #d9a05b, #8a5a26);
		box-shadow: 0 0.16rem 0.24rem rgba(70, 40, 15, 0.22);
	}

	.mc-poles::before {
		left: 0;
	}

	.mc-poles::after {
		right: 0;
	}

	.mc-canopy {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.4rem;
		height: 2.1rem;
		z-index: 3;
		box-sizing: border-box;
		border-radius: 1.2rem 1.2rem 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #d9534f 0 1.35rem, #fff4df 1.35rem 2.7rem);
		border: 0.28rem solid #a56d32;
		border-bottom-color: #b93a34;
		box-shadow: 0 0.28rem 0.45rem rgba(80, 50, 20, 0.22);
		pointer-events: none;
	}

	.mc-canopy-trim {
		position: absolute;
		left: 0.82rem;
		right: 0.82rem;
		top: 2.38rem;
		height: 0.56rem;
		z-index: 3;
		pointer-events: none;
		background:
			radial-gradient(circle at 0.5rem 0, #fff4df 0 0.3rem, transparent 0.32rem) 0 0 / 2rem 0.56rem
				repeat-x,
			radial-gradient(circle at 0.5rem 0, #d9534f 0 0.3rem, transparent 0.32rem) 1rem 0 / 2rem
				0.56rem repeat-x;
	}

	.mc-sign {
		position: absolute;
		left: 50%;
		top: 3.2rem;
		transform: translateX(-50%) rotate(-1.5deg);
		z-index: 4;
		padding: 0.16rem 0.85rem 0.2rem;
		border-radius: 0.5rem;
		background: #fff6e2;
		border: 3px solid #a56d32;
		color: #8f3b2e;
		font-weight: 900;
		font-size: 0.92rem;
		letter-spacing: 0.09em;
		white-space: nowrap;
		box-shadow:
			0 0.22rem 0 #8d5a26,
			0 0.36rem 0.5rem rgba(80, 50, 20, 0.2);
		pointer-events: none;
	}

	.mc-sign::before,
	.mc-sign::after {
		content: '';
		position: absolute;
		top: -0.86rem;
		width: 2px;
		height: 0.86rem;
		background: #8d5a26;
	}

	.mc-sign::before {
		left: 18%;
	}

	.mc-sign::after {
		right: 18%;
	}

	.mc-produce {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		bottom: 11.2rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		z-index: 2;
		pointer-events: none;
	}

	.mc-bg-basket {
		display: flex;
		align-items: flex-end;
		gap: 0.05rem;
		padding: 0.15rem 0.3rem 0.1rem;
		border-radius: 0.4rem 0.4rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #c99257, #a56d32);
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.mc-bg-basket :global(svg) {
		display: block;
		width: 1.7rem;
		height: 1.7rem;
	}

	.mc-veg {
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		padding: 0.12rem 0.35rem 0.08rem;
		border-radius: 0.35rem;
		background: #c99257;
		border: 2px solid #8a5a26;
		box-shadow: 0 0.18rem 0.3rem rgba(70, 40, 15, 0.2);
	}

	.mc-cart-body {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 8.3rem;
		bottom: 1.1rem;
		z-index: 1;
		border-radius: 0.8rem;
		background: repeating-linear-gradient(
			180deg,
			#e2b273 0 1.4rem,
			#c08a4c 1.4rem 1.56rem,
			#d9a05b 1.56rem 2.9rem
		);
		border: 3px solid #8a5a26;
		box-sizing: border-box;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.35),
			0 0.4rem 0.8rem rgba(70, 40, 15, 0.25);
		pointer-events: none;
	}

	.mc-counter {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 8.9rem;
		height: 1rem;
		z-index: 2;
		border-radius: 0.5rem;
		background: linear-gradient(180deg, #f0c98e, #b97f42);
		border: 2px solid #8a5a26;
		box-sizing: border-box;
		box-shadow:
			0 0.28rem 0 #7a4d20,
			0 0.4rem 0.6rem rgba(70, 40, 15, 0.25);
		pointer-events: none;
	}

	.mc-wheel {
		position: absolute;
		bottom: 0.25rem;
		width: 4.9rem;
		height: 4.9rem;
		border-radius: 50%;
		z-index: 2;
		border: 0.42rem solid #7a4d20;
		box-sizing: border-box;
		background:
			radial-gradient(circle, #ffd66e 0 16%, #c98f4c 17% 26%, transparent 27%),
			repeating-conic-gradient(from 0deg, #c99257 0 13deg, #8a5a26 13deg 26deg);
		box-shadow:
			inset 0 0 0 0.2rem #e0b073,
			0 0.24rem 0 rgba(70, 40, 15, 0.3);
		pointer-events: none;
		animation: mc-wheel-roll 5.5s ease-in-out infinite alternate;
	}

	.mc-wheel.left {
		left: 0.6rem;
	}

	.mc-wheel.right {
		right: 0.6rem;
		animation-direction: alternate-reverse;
	}

	.mc-wheel i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.8rem;
		height: 0.8rem;
		margin: -0.4rem 0 0 -0.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff0c0, #e0a03c);
		border: 2px solid #7a4d20;
		box-sizing: border-box;
	}

	.mc-crate {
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

	.mc-crate .crate-slat {
		background: rgba(110, 70, 35, 0.3);
	}

	.mc-crate .crate-count {
		background: #fff3d6;
		border-color: #a5763f;
		color: #5c3612;
	}

	.mc-crate.good {
		border-color: #3f8f42;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.45),
			0 0 0 0.2rem rgba(111, 191, 115, 0.7),
			0 0.3rem 0 #2f7232,
			0 0 1.1rem rgba(111, 191, 115, 0.55);
	}

	.mc-basket {
		width: 5.4rem;
		height: 4.15rem;
	}

	.mc-basket .basket-handle {
		border-color: #9a6327;
	}

	.mc-basket .basket-body {
		border-color: #9a6327;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.26) 0 0.12rem,
				transparent 0.12rem 0.6rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.22) 0 0.12rem,
				transparent 0.12rem 0.45rem
			),
			linear-gradient(180deg, #d9a05b, #b97c3c);
	}

	.mc-tags {
		align-items: flex-start;
		padding-top: 0.46rem;
		background: linear-gradient(180deg, #f4dfbc, #dfb985);
		border: 2px solid #a5763f;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #7c552b,
			0 0.4rem 0.6rem rgba(60, 40, 20, 0.22);
		overflow: visible;
	}

	.mc-twine {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		top: 0.52rem;
		height: 3px;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #b98548 0 0.3rem, #8a5f33 0.3rem 0.46rem);
		z-index: 2;
		pointer-events: none;
		box-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
	}

	.mc-twine::before,
	.mc-twine::after {
		content: '';
		position: absolute;
		top: -0.16rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #8a5f33;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.3);
	}

	.mc-twine::before {
		left: -0.2rem;
	}

	.mc-twine::after {
		right: -0.2rem;
	}

	.mc-hang {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 3.2rem;
		transform-origin: 50% 0;
		animation: mc-hang-sway 2.6s ease-in-out infinite alternate;
		animation-delay: var(--sway-delay, 0s);
	}

	.mc-string {
		display: block;
		width: 2px;
		height: 0.66rem;
		background: repeating-linear-gradient(180deg, #b98548 0 0.2rem, #8a5f33 0.2rem 0.34rem);
	}

	.mc-tag {
		width: 3.15rem;
		height: 3.15rem;
		background: linear-gradient(180deg, #f6dba9, #ddb06e);
		border-color: #a56d32;
		color: #5c3612;
		border-radius: 0.5rem 0.5rem 0.7rem 0.7rem;
		box-shadow:
			0 0.22rem 0 #8d5a26,
			0 0.34rem 0.45rem rgba(80, 50, 20, 0.22);
	}

	.mc-tag.good:disabled {
		animation: mc-tag-flip 700ms cubic-bezier(0.3, 1.3, 0.5, 1) both;
	}

	.mc-tag.wrong:disabled {
		animation: mc-tag-wobble 480ms ease;
	}

	.mc-pennant {
		position: absolute;
		left: 50%;
		top: 5.05rem;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 8.4rem;
		height: 1.75rem;
		margin-left: -4.2rem;
		padding-right: 0.8rem;
		box-sizing: border-box;
		transform-origin: 0 50%;
		background: linear-gradient(180deg, #ffe49a, #ffc94d);
		border: 2.5px solid #e0a03c;
		clip-path: polygon(0 0, 100% 0, calc(100% - 0.9rem) 50%, 100% 100%, 0 100%);
		color: #7a4a12;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.05em;
		line-height: 1;
		box-shadow: 0 0.2rem 0 #c6862a;
		animation: mc-pennant-unfurl 620ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
		pointer-events: none;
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

	@keyframes gm-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes gm-fly-a {
		0% {
			transform: translate(0, 0) rotate(-8deg);
		}
		50% {
			transform: translate(1.6rem, -0.7rem) rotate(6deg);
		}
		100% {
			transform: translate(-0.6rem, 0.6rem) rotate(-4deg);
		}
	}

	@keyframes gm-fly-b {
		0% {
			transform: translate(0, 0) rotate(6deg) scale(0.86);
		}
		50% {
			transform: translate(-1.4rem, 0.8rem) rotate(-8deg) scale(0.86);
		}
		100% {
			transform: translate(0.5rem, 1.4rem) rotate(4deg) scale(0.86);
		}
	}

	@keyframes gm-flutter-a {
		0% {
			transform: translate(0, 0) rotate(-8deg);
		}
		50% {
			transform: translate(-1.3rem, -1rem) rotate(10deg);
		}
		100% {
			transform: translate(0.7rem, 0.8rem) rotate(-5deg);
		}
	}

	@keyframes gm-flutter-b {
		0% {
			transform: translate(0, 0) rotate(8deg) scale(0.9);
		}
		50% {
			transform: translate(1.5rem, 0.9rem) rotate(-10deg) scale(0.9);
		}
		100% {
			transform: translate(-0.6rem, -0.8rem) rotate(6deg) scale(0.9);
		}
	}

	@keyframes gm-sold-stamp {
		0% {
			opacity: 0;
			transform: scale(1.9) rotate(14deg);
		}
		55% {
			opacity: 1;
			transform: scale(0.88) rotate(-10deg);
		}
		75% {
			transform: scale(1.12) rotate(-6deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(-8deg);
		}
	}

	@keyframes fc-register-ding {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		25% {
			transform: translateY(-0.32rem) rotate(-4deg) scale(1.06);
		}
		50% {
			transform: translateY(0.06rem) rotate(3deg) scale(0.98);
		}
		75% {
			transform: translateY(-0.14rem) rotate(-2deg) scale(1.03);
		}
	}

	@keyframes fc-register-error {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-4px) rotate(-2deg);
		}
		40% {
			transform: translateX(4px) rotate(2deg);
		}
		60% {
			transform: translateX(-3px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(2px) rotate(1deg);
		}
	}

	@keyframes fc-drawer-slide {
		0% {
			transform: translateY(0);
		}
		55% {
			transform: translateY(0.68rem);
		}
		100% {
			transform: translateY(0.5rem);
		}
	}

	@keyframes fc-receipt-slide {
		0% {
			opacity: 0;
			transform: translate(-50%, 1.3rem) rotate(6deg) scale(0.5);
		}
		60% {
			opacity: 1;
			transform: translate(-50%, -1.45rem) rotate(-5deg) scale(1.06);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -1.25rem) rotate(-4deg) scale(1);
		}
	}

	@keyframes mc-hang-sway {
		from {
			transform: rotate(-2.6deg);
		}
		to {
			transform: rotate(2.6deg);
		}
	}

	@keyframes mc-tag-flip {
		0% {
			transform: rotate(0deg) scale(1) scaleX(1);
		}
		25% {
			transform: rotate(-18deg) scale(1.12) scaleX(1);
		}
		55% {
			transform: rotate(14deg) scale(1.12) scaleX(0.18);
		}
		75% {
			transform: rotate(-6deg) scale(1.08) scaleX(1.06);
		}
		100% {
			transform: rotate(0deg) scale(1) scaleX(1);
		}
	}

	@keyframes mc-tag-wobble {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		20% {
			transform: rotate(-9deg) translateX(-4px);
		}
		45% {
			transform: rotate(8deg) translateX(4px);
		}
		70% {
			transform: rotate(-5deg) translateX(-3px);
		}
		85% {
			transform: rotate(3deg) translateX(2px);
		}
	}

	@keyframes mc-wheel-roll {
		from {
			transform: rotate(-2.5deg);
		}
		to {
			transform: rotate(2.5deg);
		}
	}

	@keyframes mc-pennant-unfurl {
		0% {
			opacity: 0;
			transform: scaleX(0.05) rotate(-3deg);
		}
		55% {
			opacity: 1;
			transform: scaleX(1.08) rotate(1.5deg);
		}
		100% {
			opacity: 1;
			transform: scaleX(1) rotate(0deg);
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
		min-width: 15rem;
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
			min-width: 13rem;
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
		.gm-row,
		.fc-row,
		.mc-row {
			margin-top: 7.05rem;
		}
		.play-row {
			min-height: 9.3rem;
			gap: 0.35rem;
		}
		.fc-row {
			gap: 0.3rem;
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
		.gm-awning {
			height: 2.1rem;
		}
		.gm-awning::after {
			bottom: -0.5rem;
			height: 0.5rem;
		}
		.gm-bunting {
			top: 2.28rem;
		}
		.gm-bunting i,
		.fc-bunting i {
			width: 0.56rem;
			height: 0.62rem;
		}
		.gm-sun-rays {
			right: 2.4rem;
			top: 1.4rem;
			width: 6.2rem;
			height: 6.2rem;
		}
		.gm-cloud.c1 {
			left: 3.2rem;
			top: 2.8rem;
			width: 2.6rem;
			height: 0.72rem;
		}
		.gm-cloud.c2 {
			right: 5.6rem;
			top: 4.6rem;
			width: 2.1rem;
			height: 0.6rem;
		}
		.gm-sun {
			right: 4.3rem;
			top: 3.3rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.gm-sun-glow {
			right: -0.6rem;
			top: 1.8rem;
			width: 6.5rem;
			height: 6.5rem;
		}
		.gm-sign {
			top: 3.45rem;
			font-size: 0.78rem;
			padding: 0.1rem 0.55rem 0.14rem;
			border-width: 2.5px;
		}
		.gm-stand {
			left: 0.25rem;
			right: 0.25rem;
			bottom: 10.25rem;
		}
		.gm-bg-basket {
			padding: 0.1rem 0.2rem 0.06rem;
		}
		.gm-bg-basket :global(svg) {
			width: 1.25rem;
			height: 1.25rem;
		}
		.gm-veg {
			padding: 0.08rem 0.22rem 0.06rem;
			gap: 0.16rem;
		}
		.gm-carrot,
		.mc-carrot {
			width: 0.5rem;
			height: 1.15rem;
		}
		.gm-carrot.c2 {
			height: 1rem;
		}
		.gm-tomato,
		.mc-tomato {
			width: 0.82rem;
			height: 0.82rem;
		}
		.gm-cabbage,
		.mc-cabbage {
			width: 0.96rem;
			height: 0.92rem;
		}
		.gm-sunflower {
			left: 0.5rem;
			bottom: 9.85rem;
			height: 3.5rem;
		}
		.gm-sunflower i {
			width: 1.7rem;
			height: 1.7rem;
			margin-left: -0.85rem;
		}
		.gm-sunflower i::after {
			width: 0.64rem;
			height: 0.64rem;
			margin: -0.32rem 0 0 -0.32rem;
		}
		.gm-sunflower.s2 {
			left: 1.9rem;
			bottom: 9.35rem;
			height: 2.8rem;
		}
		.gm-sunflower.s2 i {
			width: 1.35rem;
			height: 1.35rem;
			margin-left: -0.675rem;
		}
		.gm-bee.b1 {
			left: 4.4rem;
			top: 5.5rem;
		}
		.gm-bee.b2 {
			right: 6.6rem;
			top: 2.7rem;
		}
		.gm-butterfly.f1 {
			right: 1.5rem;
			top: 6.1rem;
		}
		.gm-butterfly.f2 {
			left: 8.6rem;
			top: 2.35rem;
		}
		.gm-bunny {
			right: 0.45rem;
			top: 4.75rem;
			width: 3.1rem;
			height: 3.1rem;
		}
		.gm-apron {
			bottom: -0.4rem;
			width: 1.8rem;
			height: 0.85rem;
		}
		.gm-table {
			height: 10rem;
		}
		.gm-basket {
			width: 5rem;
			height: 3.85rem;
			margin-top: 1.45rem;
		}
		.gm-basket .basket-handle {
			width: 3.15rem;
			height: 2.7rem;
			top: -1.5rem;
			border-width: 0.3rem;
		}

		/* B mobile */
		.fc-awning {
			height: 1.95rem;
		}
		.fc-awning::after {
			bottom: -0.48rem;
			height: 0.48rem;
		}
		.fc-bunting {
			top: 2.12rem;
		}
		.fc-sign {
			top: 2.98rem;
			font-size: 0.74rem;
			padding: 0.1rem 0.55rem 0.14rem;
			border-width: 2.5px;
		}
		.fc-sun-glow {
			left: 0.2rem;
			top: 2.1rem;
			width: 5.6rem;
			height: 5.6rem;
		}
		.fc-sun {
			left: 2.35rem;
			top: 3.95rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.fc-cloud.c1 {
			left: 5.6rem;
			top: 2.5rem;
			width: 2.2rem;
			height: 0.62rem;
		}
		.fc-cloud.c2 {
			right: 5.8rem;
			top: 4.35rem;
			width: 1.9rem;
			height: 0.56rem;
		}
		.fc-bg-crates {
			right: 0.35rem;
			top: 4.35rem;
			gap: 0.25rem;
		}
		.fc-bg-crate {
			padding: 0.08rem 0.16rem 0.08rem;
		}
		.fc-bg-crate :global(svg) {
			width: 1.05rem;
			height: 1.05rem;
		}
		.fc-bunny {
			left: 0.4rem;
			top: 4.5rem;
			width: 2.9rem;
			height: 2.9rem;
		}
		.fc-floor {
			height: 9.4rem;
		}
		.fc-counter {
			height: 10rem;
		}
		.fc-basket {
			width: 4.35rem;
			height: 3.6rem;
			margin-top: 1.45rem;
		}
		.fc-register {
			width: 4.35rem;
			height: 4.7rem;
			margin-top: 1.4rem;
			border-width: 2.5px;
		}
		.fc-reg-top {
			left: 0.32rem;
			right: 0.32rem;
			top: -0.32rem;
			height: 0.48rem;
			border-width: 2px;
		}
		.fc-reg-display {
			left: 0.34rem;
			right: 0.34rem;
			top: 0.42rem;
			height: 1.1rem;
			font-size: 0.86rem;
			border-width: 2px;
		}
		.fc-reg-keys {
			left: 0.38rem;
			right: 0.38rem;
			top: 1.76rem;
			gap: 0.12rem;
		}
		.fc-reg-keys i {
			height: 0.44rem;
		}
		.fc-reg-drawer {
			left: 0.16rem;
			right: 0.16rem;
			bottom: 0.16rem;
			height: 0.76rem;
		}
		.fc-receipt {
			top: 1.65rem;
			width: 1.95rem;
			height: 2.2rem;
			font-size: 0.95rem;
		}
		.fc-tag {
			width: 3.05rem;
			height: 3.05rem;
		}

		/* C mobile */
		.mc-canopy {
			left: 0.3rem;
			right: 0.3rem;
			top: 0.3rem;
			height: 1.8rem;
			border-width: 0.22rem;
		}
		.mc-canopy-trim {
			left: 0.5rem;
			right: 0.5rem;
			top: 1.88rem;
			height: 0.46rem;
			background-size: 1.7rem 0.46rem;
		}
		.mc-poles {
			left: 0.55rem;
			right: 0.55rem;
			top: 2.1rem;
			bottom: 0.9rem;
		}
		.mc-poles::before,
		.mc-poles::after {
			width: 0.28rem;
		}
		.mc-sign {
			top: 2.72rem;
			font-size: 0.72rem;
			padding: 0.1rem 0.55rem 0.14rem;
			border-width: 2.5px;
		}
		.mc-sign::before,
		.mc-sign::after {
			top: -0.7rem;
			height: 0.7rem;
		}
		.mc-sun-glow {
			right: 1.2rem;
			top: 2.3rem;
			width: 5.4rem;
			height: 5.4rem;
		}
		.mc-sun {
			right: 3.55rem;
			top: 3.45rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.mc-cloud.c1 {
			left: 2.6rem;
			top: 2.8rem;
			width: 2.2rem;
			height: 0.62rem;
		}
		.mc-cloud.c2 {
			right: 5.6rem;
			top: 5.1rem;
			width: 1.9rem;
			height: 0.56rem;
		}
		.mc-produce {
			left: 0.35rem;
			right: 0.35rem;
			bottom: 10.25rem;
		}
		.mc-bg-basket {
			padding: 0.1rem 0.2rem 0.06rem;
		}
		.mc-bg-basket :global(svg) {
			width: 1.25rem;
			height: 1.25rem;
		}
		.mc-veg {
			padding: 0.08rem 0.22rem 0.06rem;
			gap: 0.16rem;
		}
		.mc-cart-body {
			left: 0.3rem;
			right: 0.3rem;
			top: 6.9rem;
			bottom: 0.8rem;
			border-width: 2.5px;
		}
		.mc-counter {
			left: 0.2rem;
			right: 0.2rem;
			bottom: 8.05rem;
			height: 0.82rem;
		}
		.mc-wheel {
			width: 3.4rem;
			height: 3.4rem;
			bottom: 0.15rem;
			border-width: 0.3rem;
		}
		.mc-wheel.left {
			left: 0.25rem;
		}
		.mc-wheel.right {
			right: 0.25rem;
		}
		.mc-wheel i {
			width: 0.58rem;
			height: 0.58rem;
			margin: -0.29rem 0 0 -0.29rem;
		}
		.mc-basket {
			width: 4.9rem;
			height: 3.85rem;
			margin-top: 1.45rem;
		}
		.mc-basket .basket-handle {
			width: 3.1rem;
			height: 2.65rem;
			top: -1.5rem;
			border-width: 0.3rem;
		}
		.mc-tags {
			padding: 0.4rem 0.5rem 0.5rem;
			gap: 0.4rem;
		}
		.mc-twine {
			left: 0.55rem;
			right: 0.55rem;
			top: 0.42rem;
		}
		.mc-hang {
			width: 3.02rem;
		}
		.mc-string {
			height: 0.5rem;
		}
		.mc-tag {
			width: 3rem;
			height: 3rem;
		}
		.mc-pennant {
			top: 4.35rem;
			width: 6.6rem;
			height: 1.45rem;
			margin-left: -3.3rem;
			font-size: 0.9rem;
			padding-right: 0.6rem;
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
		.fruit-ghost,
		.fc-reg-drawer,
		.gm-sold,
		.mc-pennant,
		.fc-receipt,
		.fc-register,
		.mc-hang,
		.mc-wheel {
			transition: none;
		}
		.spark,
		.gm-cloud,
		.fc-cloud,
		.mc-cloud,
		.gm-sun-glow,
		.gm-sun-rays,
		.gm-sunflower,
		.gm-bunting i,
		.fc-bunting i,
		.gm-bee,
		.gm-bee.b1,
		.gm-bee.b2,
		.gm-butterfly,
		.gm-butterfly.f1,
		.gm-butterfly.f2,
		.gm-bunny,
		.gm-bunny.hop,
		.gm-bunny.oops,
		.gm-bunny :global(svg),
		.fc-sun-glow,
		.fc-bunny,
		.fc-bunny.hop,
		.fc-bunny.oops,
		.fc-bunny :global(svg),
		.fc-register.ding,
		.fc-register.error,
		.fc-reg-drawer.open,
		.fc-receipt,
		.mc-sun-glow,
		.mc-hang,
		.mc-wheel,
		.mc-pennant,
		.fruit-spot,
		.toss-fruit,
		.basket.landed,
		.tag.awake,
		.tag.awake:not(:disabled),
		.tag.good:disabled,
		.tag.wrong:disabled,
		.mc-tag.good:disabled,
		.mc-tag.wrong:disabled,
		.gm-sold,
		.gm-sun-rays {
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
		.gm-sold {
			opacity: 1;
			transform: rotate(-8deg);
		}
		.fc-reg-drawer.open {
			transform: translateY(0.5rem);
		}
		.fc-receipt {
			opacity: 1;
			transform: translate(-50%, -1.25rem) rotate(-4deg);
		}
		.mc-pennant {
			opacity: 1;
			transform: none;
		}
		.mc-hang {
			transform: none;
		}
	}
</style>
