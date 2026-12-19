<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — One less redesign, round 2 (mechanics rework).
	 * Three genuinely new mechanics over the same four demo boards, using the
	 * shared realistic fruit.* stickers (and the shared face.happy bunny in A):
	 *   A Bunny's snack       — act it out: give one fruit to Bunny (drag or tap), then tap the wooden tag for one less.
	 *   B One-less lift       — tower lift: ride down one floor (▼/▲) to the one-less floor, then ring the bell.
	 *   C One-less stamp card — 3 × 3 number card: find the tile that is one less and stamp it with a honey star.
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
		stampLayout,
		type OneLessDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/one-less-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const TRAVEL_MS = 240;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
	const STAMP_BUNTING = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const SHEET_STARS = [0, 1, 2, 3, 4, 5];
	const FLOORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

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
	const bsTimers = makeTimers();
	const llTimers = makeTimers();
	const scTimers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}
	function equationFor(board: OneLessDemoBoard, feedback: 'correct' | 'wrong' | null): string {
		return feedback === 'correct'
			? `${board.shown} − 1 = ${board.answer}`
			: `${board.shown} − 1 = ?`;
	}

	// ── A — Bunny's snack ────────────────────────────────────────────────────
	let bsBoard = $state(0);
	let bsPips = $state<boolean[]>([false, false, false]);
	let bsDone = $state(false);
	let bsFeedback = $state<'correct' | 'wrong' | null>(null);
	let bsWrong = $state<number | null>(null);
	let bsRight = $state<number | null>(null);
	let bsMisses = $state(0);
	let bsGiven = $state(false);
	let bsDragIndex = $state<number | null>(null);
	let bsDragActive = $state(false);
	let bsHover = $state(false);
	let bsGhost = $state<{ x: number; y: number } | null>(null);
	let bsPointerId = -1;
	let bsStartX = 0;
	let bsStartY = 0;
	let bsMoved = false;
	let bsSuppressClick = false;

	const bsCurrent = $derived(DEMO_BOARDS[bsBoard] ?? DEMO_BOARDS[0]);
	const bsPipCount = $derived(bsPips.filter(Boolean).length);
	const bsHelper = $derived.by(() => {
		const c = bsCurrent;
		if (bsFeedback === 'correct' && bsRight !== null)
			return `One less than ${c.shown} is ${c.answer}!`;
		if (bsGiven)
			return `One ${c.fruit} is gone — how many are left? Tap the wooden tag for one less.`;
		return `Count the ${c.shown} ${pluralFruit(c.fruit)} on the plate. Then give one to Bunny — drag it or tap it!`;
	});

	function resetBsDrag(): void {
		bsPointerId = -1;
		bsMoved = false;
		bsDragActive = false;
		bsDragIndex = null;
		bsHover = false;
		bsGhost = null;
	}
	function bsStart(): void {
		bsTimers.clear();
		bsBoard = 0;
		bsPips = [false, false, false];
		bsDone = false;
		bsFeedback = null;
		bsWrong = null;
		bsRight = null;
		bsMisses = 0;
		bsGiven = false;
		bsSuppressClick = false;
		resetBsDrag();
	}
	function giveFruit(): void {
		if (bsDone || bsGiven || bsFeedback !== null) return;
		resetBsDrag();
		bsGiven = true;
	}
	function bsFruitClick(): void {
		if (bsSuppressClick) return;
		giveFruit();
	}
	function bsDown(event: PointerEvent, index: number): void {
		if (bsDone || bsGiven || bsFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		bsPointerId = event.pointerId;
		bsStartX = event.clientX;
		bsStartY = event.clientY;
		bsDragIndex = index;
		bsMoved = false;
		bsDragActive = false;
		bsHover = false;
		bsGhost = null;
	}
	function bsMove(event: PointerEvent): void {
		if (bsPointerId === -1 || event.pointerId !== bsPointerId || bsDragIndex === null) return;
		if (bsMoved === false) {
			if (Math.hypot(event.clientX - bsStartX, event.clientY - bsStartY) < 8) return;
			bsMoved = true;
			bsDragActive = true;
		}
		bsGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		bsHover = !!under?.closest?.('.bs-drop');
	}
	function bsUp(event: PointerEvent): void {
		if (bsPointerId === -1 || event.pointerId !== bsPointerId) return;
		const wasMoved = bsMoved;
		const over = bsHover;
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const droppedOn = !!under?.closest?.('.bs-drop');
		resetBsDrag();
		if (wasMoved) {
			bsSuppressClick = true;
			setTimeout(() => {
				bsSuppressClick = false;
			}, 0);
			if ((over || droppedOn) && !bsDone && !bsGiven && bsFeedback === null) giveFruit();
		}
	}
	function bsCancel(event: PointerEvent): void {
		if (bsPointerId === -1 || event.pointerId !== bsPointerId) return;
		resetBsDrag();
	}
	function bsAnswer(value: number): void {
		if (bsDone || bsFeedback !== null || !bsGiven) return;
		const board = bsBoard;
		if (value === bsCurrent.answer) {
			bsWrong = null;
			bsRight = value;
			bsFeedback = 'correct';
			bsTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				bsPips = bsPips.map((done, index) => (index === board ? true : done));
				bsFeedback = null;
				bsRight = null;
				bsGiven = false;
				if (board + 1 >= DEMO_BOARDS.length) {
					bsDone = true;
				} else {
					bsBoard = board + 1;
				}
			});
		} else {
			bsRight = null;
			bsWrong = value;
			bsFeedback = 'wrong';
			bsMisses += 1;
			bsTimers.later(WRONG_MS, () => {
				if (!alive) return;
				bsFeedback = null;
				bsWrong = null;
			});
		}
	}

	// ── B — One-less lift ────────────────────────────────────────────────────
	let llBoard = $state(0);
	let llPips = $state<boolean[]>([false, false, false]);
	let llDone = $state(false);
	let llFeedback = $state<'correct' | 'wrong' | null>(null);
	let llWrongFloor = $state<number | null>(null);
	let llRightFloor = $state<number | null>(null);
	let llMisses = $state(0);
	let llFloor = $state(DEMO_BOARDS[0].shown);
	let llMoving = $state(false);
	let llBellTries = $state(0);

	const llCurrent = $derived(DEMO_BOARDS[llBoard] ?? DEMO_BOARDS[0]);
	const llPipCount = $derived(llPips.filter(Boolean).length);
	const llLocked = $derived(llDone || llFeedback !== null || llMoving);
	const llHelper = $derived.by(() => {
		const c = llCurrent;
		if (llFeedback === 'correct' && llRightFloor !== null)
			return `${c.answer} is one floor down — one less!`;
		return `The lift holds ${c.shown} ${pluralFruit(c.fruit)} on floor ${c.shown}. Move it down one floor, then ring the bell!`;
	});

	function llStart(): void {
		llTimers.clear();
		llBoard = 0;
		llPips = [false, false, false];
		llDone = false;
		llFeedback = null;
		llWrongFloor = null;
		llRightFloor = null;
		llMisses = 0;
		llFloor = DEMO_BOARDS[0].shown;
		llMoving = false;
		llBellTries = 0;
	}
	function llMove(delta: number): void {
		if (llDone || llFeedback !== null || llMoving) return;
		const next = Math.min(10, Math.max(1, llFloor + delta));
		if (next === llFloor) return;
		llFloor = next;
		llMoving = true;
		llTimers.later(TRAVEL_MS, () => {
			if (!alive) return;
			llMoving = false;
		});
	}
	function llRing(): void {
		if (llDone || llFeedback !== null || llMoving) return;
		llBellTries += 1;
		const board = llBoard;
		const c = llCurrent;
		if (llFloor === c.answer) {
			llWrongFloor = null;
			llRightFloor = llFloor;
			llFeedback = 'correct';
			llTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				llPips = llPips.map((done, index) => (index === board ? true : done));
				llFeedback = null;
				llRightFloor = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					llDone = true;
				} else {
					llBoard = board + 1;
					llFloor = DEMO_BOARDS[board + 1].shown;
				}
			});
		} else {
			llRightFloor = null;
			llWrongFloor = llFloor;
			llFeedback = 'wrong';
			llMisses += 1;
			llTimers.later(WRONG_MS, () => {
				if (!alive) return;
				llFeedback = null;
				llWrongFloor = null;
			});
		}
	}

	// ── C — One-less stamp card ──────────────────────────────────────────────
	let scBoard = $state(0);
	let scPips = $state<boolean[]>([false, false, false]);
	let scDone = $state(false);
	let scFeedback = $state<'correct' | 'wrong' | null>(null);
	let scWrong = $state<number | null>(null);
	let scRight = $state<number | null>(null);
	let scMisses = $state(0);

	const scCurrent = $derived(DEMO_BOARDS[scBoard] ?? DEMO_BOARDS[0]);
	const scPipCount = $derived(scPips.filter(Boolean).length);
	const scTiles = $derived(
		stampLayout(scCurrent.id).map((value, index) => ({
			value,
			index,
			slot: index + 1,
			good: scFeedback === 'correct' && scRight === value,
			wrong: scFeedback === 'wrong' && scWrong === value,
			stamped: scFeedback === 'correct' && scRight === value
		}))
	);
	const scHelper = $derived.by(() => {
		const c = scCurrent;
		if (scFeedback === 'correct' && scRight !== null)
			return `Stamped! One less than ${c.shown} is ${c.answer}.`;
		return `The order card shows ${c.shown} ${pluralFruit(c.fruit)}. Find the tile that is one less and stamp it!`;
	});

	function scStart(): void {
		scTimers.clear();
		scBoard = 0;
		scPips = [false, false, false];
		scDone = false;
		scFeedback = null;
		scWrong = null;
		scRight = null;
		scMisses = 0;
	}
	function scAnswer(value: number): void {
		if (scDone || scFeedback !== null) return;
		const board = scBoard;
		if (value === scCurrent.answer) {
			scWrong = null;
			scRight = value;
			scFeedback = 'correct';
			scTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				scPips = scPips.map((done, index) => (index === board ? true : done));
				scFeedback = null;
				scRight = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					scDone = true;
				} else {
					scBoard = board + 1;
				}
			});
		} else {
			scRight = null;
			scWrong = value;
			scFeedback = 'wrong';
			scMisses += 1;
			scTimers.later(WRONG_MS, () => {
				if (!alive) return;
				scFeedback = null;
				scWrong = null;
			});
		}
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			bsTimers.clear();
			llTimers.clear();
			scTimers.clear();
			iteration = key;
			if (key === 'A') bsStart();
			else if (key === 'B') llStart();
			else scStart();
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
		if (iteration === 'A') bsStart();
		else if (iteration === 'B') llStart();
		else scStart();
	}
	function onWindowPointerMove(event: PointerEvent): void {
		bsMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		bsUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		bsCancel(event);
	}
	onDestroy(() => {
		alive = false;
		bsTimers.clear();
		llTimers.clear();
		scTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			const choice = bsDone
				? '—'
				: bsFeedback === 'correct' && bsRight !== null
					? `Picked ${bsRight} ✓`
					: bsFeedback === 'wrong' && bsWrong !== null
						? `Picked ${bsWrong} · not one less`
						: '—';
			return {
				board: bsDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bsBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: bsDone ? '—' : equationFor(bsCurrent, bsFeedback),
				progressLabel: 'Given',
				progress: bsDone ? '—' : `${bsGiven ? 1 : 0} / 1`,
				choice,
				result: bsDone ? 'done' : (bsFeedback ?? 'idle'),
				misses: bsMisses,
				floor: '—',
				bell: '—'
			};
		}
		if (iteration === 'B') {
			const choice = llDone
				? '—'
				: llFeedback === 'correct' && llRightFloor !== null
					? `Floor ${llRightFloor} ✓`
					: llFeedback === 'wrong' && llWrongFloor !== null
						? `Floor ${llWrongFloor} · not one less`
						: '—';
			return {
				board: llDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${llBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: llDone ? '—' : equationFor(llCurrent, llFeedback),
				progressLabel: 'Moved',
				progress: llDone ? '—' : `${llFloor === llCurrent.answer ? 1 : 0} / 1`,
				choice,
				result: llDone ? 'done' : (llFeedback ?? 'idle'),
				misses: llMisses,
				floor: llDone ? '—' : String(llFloor),
				bell: String(llBellTries)
			};
		}
		const choice = scDone
			? '—'
			: scFeedback === 'correct' && scRight !== null
				? `Stamped ${scRight} ✓`
				: scFeedback === 'wrong' && scWrong !== null
					? `Stamped ${scWrong} · not one less`
					: '—';
		return {
			board: scDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${scBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: scDone ? '—' : equationFor(scCurrent, scFeedback),
			progressLabel: 'Stamped',
			progress: scDone ? '—' : `${scFeedback === 'correct' ? 1 : 0} / 1`,
			choice,
			result: scDone ? 'done' : (scFeedback ?? 'idle'),
			misses: scMisses,
			floor: '—',
			bell: '—'
		};
	});
</script>

<svelte:head>
	<title>Lumi — One less redesign round 2 rework (3 new mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (mechanics rework) · not shipped</span>
		<h1>One less — mechanics rework</h1>
		<p>
			Learning goal: <strong>{m.oless_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>oless_prompt_lead</code>/<code>
				oless_prompt_word
			</code>/<code>oless_prompt_tail</code>
			({m.oless_prompt_lead()}{m.oless_prompt_word()}{m.oless_prompt_tail()}) and hint
			<code>oless_hint</code>
			({m.oless_hint()}). Round 1's cart/stall/pond trio was rejected as not appealing, so this
			rework prototypes three genuinely new mechanics over the same four demo boards that mirror the
			level ladder — Board 1 Level 1 / apple / shown 3 → one less 2 (options 4, 2), Board 2 Level 4
			/ banana / shown 5 → one less 4 (options 2, 4, 6), Board 3 Level 7 / lemon / shown 7 → one
			less 6 (options 5, 6, 8, tight), Board 4 Level 10 / watermelon / shown 9 → one less 8 (options
			7, 10, 8, 6, tight) — reusing only the 10 approved shared realistic
			<code>fruit.*</code> stickers (no new art keys or messages; all 10 shared fruits in the tray)
			plus the shared realistic bunny
			<code>face.happy</code> sticker in A.
			<strong>A Bunny's snack</strong>
			— a sunny garden picnic table with a gingham mat, a wooden plate of fruit and Bunny peeking beside
			it: give one fruit to Bunny by dragging it onto Bunny (honey-hot drop zone, calm cancel when dropped
			away) or just tapping it; the plate leaves one dashed empty spot, the wooden number tags wake up
			from grey, and you tap the tag for one less.
			<strong>B One-less lift</strong>
			— a cozy treehouse timber tower with a cross-section shaft of floors 1–10, a pulley and cable, and
			a wooden cabin holding the fruit pile: press ▼/▲ to move exactly one floor (240 ms travel), then
			ring the brass bell on the one-less floor; the doors open with a green glow on cabin, doors and
			indicator.
			<strong>C One-less stamp card</strong>
			— a sunny craft room with a wooden 3 × 3 card of numbered tiles and an order card of fruit with
			“−1 / ?”: tap the tile that is one less and a honey star stamp thumps onto it, the order card stamps
			green. Right choices always give
			<code>correctTap</code> “Yes!”, 6 sparkles, a filled honey pip after the 1040 ms hold and
			advance; wrong actions shake coral with <code>tryAgain</code> and a 900 ms lock; done screens
			have
			<code>&lt;Confetti /&gt;</code> + Play again. Play all three, then pick one.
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
				{#if bsDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art bs-win-art" aria-hidden="true">
							<span class="proto-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="proto-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bsStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bsBoard + 1} of {TOTAL_DEMO_BOARDS} · {bsCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="bs-helper" class:good={bsFeedback === 'correct'}>{bsHelper}</p>
					<div class="bs-pips" aria-hidden="true">
						{#each bsPips as done, index (index)}
							<span class="bs-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="bs-stage"
						data-feedback={bsFeedback ?? ''}
						data-board={bsBoard + 1}
						data-given={bsGiven ? 'true' : 'false'}
					>
						<span class="bs-sky" aria-hidden="true"></span>
						<span class="bs-sun" aria-hidden="true"></span>
						<span class="bs-cloud c1" aria-hidden="true"></span>
						<span class="bs-cloud c2" aria-hidden="true"></span>
						<span class="bs-hill back" aria-hidden="true"></span>
						<span class="bs-hill front" aria-hidden="true"></span>
						<span class="bs-grass" aria-hidden="true"></span>
						<span class="bs-fence" aria-hidden="true"></span>
						<i class="bs-flower f1" aria-hidden="true"></i>
						<i class="bs-flower f2" aria-hidden="true"></i>
						<i class="bs-flower f3" aria-hidden="true"></i>
						<div class="bs-play">
							<div class="bs-table">
								<span class="bs-mat" aria-hidden="true"></span>
								<span class="bs-crumbs" aria-hidden="true">
									<i class="bs-crumb"></i><i class="bs-crumb"></i><i class="bs-crumb"></i>
								</span>
								<div
									class="bs-plate"
									class:given={bsGiven}
									class:good={bsFeedback === 'correct'}
									data-given={bsGiven ? 'true' : 'false'}
								>
									<div class="bs-fruits">
										{#if bsGiven}
											{#each range(bsCurrent.shown - 1) as i (i)}
												<span class="bs-fruit done" data-index={i}>
													<FruitArt fruit={bsCurrent.fruit} {i} />
												</span>
											{/each}
											<span class="bs-fruit-spot" data-spot="empty" aria-hidden="true"></span>
										{:else}
											{#each range(bsCurrent.shown) as i (i)}
												<button
													class="bs-fruit"
													class:dragging={bsDragActive && bsDragIndex === i}
													data-index={i}
													type="button"
													aria-label={`Give ${bsCurrent.fruit} ${i + 1}`}
													onclick={bsFruitClick}
													onpointerdown={(event) => bsDown(event, i)}
												>
													<FruitArt fruit={bsCurrent.fruit} {i} />
												</button>
											{/each}
										{/if}
									</div>
									<span class="bs-plate-count">{bsGiven ? bsCurrent.answer : bsCurrent.shown}</span>
									{#if bsFeedback === 'correct' && bsRight !== null}
										<span class="bs-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="bs-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							</div>
							<div
								class="bs-bunny bs-drop"
								class:hot={bsHover && bsDragActive}
								class:munch={bsGiven}
							>
								<span class="bs-bunny-face">
									<BunnyFace emotion="happy" />
								</span>
								<span class="bs-bowl" class:got={bsGiven} aria-hidden="true">
									{#if bsGiven}
										<span class="bs-bowl-mini"><FruitArt fruit={bsCurrent.fruit} i={0} /></span>
									{/if}
								</span>
							</div>
						</div>
						<div class="bs-tags" role="group" aria-label={`One less than ${bsCurrent.shown}`}>
							{#each bsCurrent.options as option (option)}
								<button
									class="bs-tag"
									class:dim={!bsGiven}
									class:good={bsFeedback === 'correct' && bsRight === option}
									class:wrong={bsFeedback === 'wrong' && bsWrong === option}
									data-value={option}
									type="button"
									disabled={!bsGiven || bsFeedback !== null || bsDone}
									aria-label={String(option)}
									onclick={() => bsAnswer(option)}
								>
									<span class="bs-tag-hole" aria-hidden="true"></span>
									<span class="bs-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback bs-feedback"
						class:good={bsFeedback === 'correct'}
						class:retry={bsFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bsFeedback === 'correct'}{m.correctTap()}{:else if bsFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if llDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art ll-win-art" aria-hidden="true">
							<span class="proto-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="proto-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={llStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {llBoard + 1} of {TOTAL_DEMO_BOARDS} · {llCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="ll-helper" class:good={llFeedback === 'correct'}>{llHelper}</p>
					<div class="ll-pips" aria-hidden="true">
						{#each llPips as done, index (index)}
							<span class="ll-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="ll-stage"
						data-feedback={llFeedback ?? ''}
						data-board={llBoard + 1}
						data-floor={llFloor}
						data-moving={llMoving ? 'true' : 'false'}
					>
						<span class="ll-sky" aria-hidden="true"></span>
						<span class="ll-sun" aria-hidden="true"></span>
						<span class="ll-cloud c1" aria-hidden="true"></span>
						<span class="ll-cloud c2" aria-hidden="true"></span>
						<span class="ll-hill back" aria-hidden="true"></span>
						<span class="ll-hill front" aria-hidden="true"></span>
						<span class="ll-grass" aria-hidden="true"></span>
						<span class="ll-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}
								<i></i>
							{/each}
						</span>
						<span class="ll-lamp" aria-hidden="true">
							<span class="ll-lamp-cord"></span>
							<span class="ll-lamp-shade"></span>
							<span class="ll-lamp-bulb"></span>
						</span>
						<div class="ll-play">
							<div class="ll-tower">
								<span class="ll-pulley" aria-hidden="true"></span>
								<div class="ll-shaft" style={`--lift:${((llFloor - 1) / 9).toFixed(4)};`}>
									{#each FLOORS as k (k)}
										<span
											class="ll-floor"
											data-floor={k}
											aria-hidden="true"
											style={`--lift:${((k - 1) / 9).toFixed(4)};`}
										>
											<span class="ll-floor-num">{k}</span>
											<span class="ll-platform"></span>
										</span>
									{/each}
									<span class="ll-cable" aria-hidden="true"></span>
									<div
										class="ll-cabin"
										class:good={llFeedback === 'correct'}
										class:wrong={llFeedback === 'wrong'}
										class:moving={llMoving}
										data-floor={llFloor}
									>
										<span
											class="ll-indicator"
											class:good={llFeedback === 'correct'}
											class:wrong={llFeedback === 'wrong'}
										>
											{llFloor}
										</span>
										<span class="ll-cabin-pile" aria-hidden="true">
											{#each range(llCurrent.shown) as i (i)}
												<span class="ll-fruit"><FruitArt fruit={llCurrent.fruit} {i} /></span>
											{/each}
										</span>
										<span class="ll-doors" class:open={llFeedback === 'correct'} aria-hidden="true">
											<span class="ll-door left"></span>
											<span class="ll-door right"></span>
										</span>
										{#if llFeedback === 'correct' && llRightFloor !== null}
											<span class="ll-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="ll-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</div>
								</div>
							</div>
							<div class="ll-side">
								<div class="ll-board" class:good={llFeedback === 'correct'}>
									<span class="ll-board-label">one floor down</span>
									<span class="ll-board-eq">
										{llFeedback === 'correct'
											? `${llCurrent.shown} − 1 = ${llCurrent.answer}`
											: `${llCurrent.shown} − 1 = ?`}
									</span>
								</div>
								<div class="ll-controls" role="group" aria-label="Lift controls">
									<div class="ll-arrows">
										<button
											class="ll-arrow ll-down"
											type="button"
											aria-label="One floor down"
											disabled={llLocked}
											onclick={() => llMove(-1)}
										>
											▼
										</button>
										<button
											class="ll-arrow ll-up"
											type="button"
											aria-label="One floor up"
											disabled={llLocked}
											onclick={() => llMove(1)}
										>
											▲
										</button>
									</div>
									<button
										class="ll-bell"
										class:good={llFeedback === 'correct'}
										class:wrong={llFeedback === 'wrong'}
										type="button"
										aria-label="Ring the bell"
										disabled={llLocked}
										onclick={llRing}
									>
										<span class="ll-bell-dome" aria-hidden="true"></span>
										<span class="ll-bell-label">Ding!</span>
									</button>
								</div>
								<span class="ll-plant" aria-hidden="true">
									<span class="ll-leaf l1"></span>
									<span class="ll-leaf l2"></span>
									<span class="ll-leaf l3"></span>
									<span class="ll-pot"></span>
								</span>
							</div>
						</div>
						<i class="ll-flower f1" aria-hidden="true"></i>
						<i class="ll-flower f2" aria-hidden="true"></i>
						<i class="ll-flower f3" aria-hidden="true"></i>
					</div>
					<p
						class="feedback ll-feedback"
						class:good={llFeedback === 'correct'}
						class:retry={llFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if llFeedback === 'correct'}{m.correctTap()}{:else if llFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if scDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art sc-win-art" aria-hidden="true">
							<span class="proto-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="proto-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={scStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {scBoard + 1} of {TOTAL_DEMO_BOARDS} · {scCurrent.label}</p>
					<h2 class="proto-title">{m.oless_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="sc-helper" class:good={scFeedback === 'correct'}>{scHelper}</p>
					<div class="sc-pips" aria-hidden="true">
						{#each scPips as done, index (index)}
							<span class="sc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="sc-stage" data-feedback={scFeedback ?? ''} data-board={scBoard + 1}>
						<span class="sc-wall" aria-hidden="true"></span>
						<span class="sc-beam" aria-hidden="true"></span>
						<span class="sc-window" aria-hidden="true"></span>
						<span class="sc-shelf" aria-hidden="true"></span>
						<span class="sc-plant" aria-hidden="true">
							<span class="sc-leaf l1"></span>
							<span class="sc-leaf l2"></span>
							<span class="sc-leaf l3"></span>
							<span class="sc-pot"></span>
						</span>
						<span class="sc-bunting" aria-hidden="true">
							{#each STAMP_BUNTING as i (i)}
								<i></i>
							{/each}
						</span>
						<span class="sc-lamp" aria-hidden="true">
							<span class="sc-lamp-cord"></span>
							<span class="sc-lamp-shade"></span>
							<span class="sc-lamp-glow"></span>
						</span>
						<span class="sc-cloth" aria-hidden="true"></span>
						<div class="sc-play">
							<div class="sc-order" class:good={scFeedback === 'correct'} data-order>
								<span class="sc-order-label">order card</span>
								<div class="sc-order-fruits">
									{#each range(scCurrent.shown) as i (i)}
										<span class="sc-order-fruit"><FruitArt fruit={scCurrent.fruit} {i} /></span>
									{/each}
								</div>
								<div class="sc-order-marks">
									<span class="sc-order-minus">−1</span>
									<span class="sc-order-q">?</span>
								</div>
								{#if scFeedback === 'correct' && scRight !== null}
									<span class="sc-order-stamp" aria-hidden="true">★</span>
									<span class="sc-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="sc-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
							<div class="sc-card" role="group" aria-label="Stamp card">
								{#each scTiles as tile (tile.index)}
									<button
										class="sc-tile"
										class:good={tile.good}
										class:wrong={tile.wrong}
										data-value={tile.value}
										data-index={tile.index}
										data-slot={tile.slot}
										type="button"
										disabled={scFeedback !== null || scDone}
										aria-label={String(tile.value)}
										onclick={() => scAnswer(tile.value)}
									>
										<span class="sc-tile-num">{tile.value}</span>
										{#if tile.stamped}
											<span class="sc-star" data-stamp="star" aria-hidden="true">★</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<div class="sc-desk" aria-hidden="true">
							<span class="sc-inkpad"><span class="sc-ink"></span></span>
							<span class="sc-glue"><span class="sc-glue-cap"></span></span>
							<span class="sc-sheet">
								{#each SHEET_STARS as s (s)}
									<span class="sc-sheet-star">★</span>
								{/each}
							</span>
						</div>
					</div>
					<p
						class="feedback sc-feedback"
						class:good={scFeedback === 'correct'}
						class:retry={scFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if scFeedback === 'correct'}{m.correctTap()}{:else if scFeedback === 'wrong'}{m.tryAgain()}{/if}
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
				{#if iteration === 'B'}
					<div>
						<dt>Floor</dt>
						<dd data-state="floor">{statePanel.floor}</dd>
					</div>
					<div>
						<dt>Bell tries</dt>
						<dd data-state="bell">{statePanel.bell}</dd>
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

	<section class="proto-tray" aria-label="Fruits in One less">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys or messages in
				this rework round) plus the shared realistic bunny <code>face.happy</code> sticker in A —
				legacy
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

{#if iteration === 'A' && bsGhost && bsDragActive && bsDragIndex !== null}
	<span
		class="bs-ghost"
		data-fruit={bsCurrent.fruit}
		style={`left:${bsGhost.x}px; top:${bsGhost.y}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={bsCurrent.fruit} i={bsDragIndex} />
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
	.bs-helper,
	.ll-helper,
	.sc-helper {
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

	.bs-helper.good,
	.ll-helper.good,
	.sc-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.bs-pips,
	.ll-pips,
	.sc-pips {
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

	.bs-pip,
	.ll-pip,
	.sc-pip {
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

	.bs-pip.full,
	.ll-pip.full,
	.sc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.bs-burst,
	.ll-burst,
	.sc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		z-index: 6;
		pointer-events: none;
	}

	.bs-spark,
	.ll-spark,
	.sc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 0.12rem #fff3c4;
		animation: bs-spark-fly 640ms ease-out both;
		animation-delay: var(--delay);
	}

	/* ── A — Bunny's snack ─────────────────────────────────────────────────── */
	.bs-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		min-height: 28rem;
		padding: 0.8rem 0.9rem 0.9rem;
		border-radius: 1.15rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #b7e4ff 0%, #e4f5ff 40%, #a9d978 40.5%, #86c65b 100%);
		box-shadow: inset 0 0.2rem 0.6rem rgba(120, 80, 30, 0.1);
	}

	.bs-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 42%;
		background: linear-gradient(180deg, #9dd7ff, #e6f6ff);
		z-index: 0;
	}

	.bs-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.8rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #ffd34e 62%, #f5b52a);
		box-shadow: 0 0 0 0.45rem rgba(255, 226, 130, 0.35);
		z-index: 1;
	}

	.bs-cloud {
		position: absolute;
		height: 1.7rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
		animation: bs-cloud-drift 10s ease-in-out infinite alternate;
	}

	.bs-cloud::before,
	.bs-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.bs-cloud::before {
		width: 2.2rem;
		height: 2.2rem;
		left: 0.7rem;
		top: -1rem;
	}

	.bs-cloud::after {
		width: 1.5rem;
		height: 1.5rem;
		left: 2.5rem;
		top: -0.65rem;
	}

	.bs-cloud.c1 {
		left: 1.2rem;
		top: 1rem;
		width: 5rem;
	}

	.bs-cloud.c2 {
		left: 8.6rem;
		top: 2.2rem;
		width: 3.8rem;
		height: 1.35rem;
		animation-duration: 12s;
		animation-delay: -3s;
	}

	.bs-hill {
		position: absolute;
		bottom: 43%;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.bs-hill.back {
		left: -8%;
		width: 62%;
		height: 7.5rem;
		background: #a6d994;
	}

	.bs-hill.front {
		right: -10%;
		width: 66%;
		height: 6rem;
		background: #8ccc7c;
	}

	.bs-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #a3d873 0%, #86c65b 45%, #74b84d 100%);
		z-index: 0;
	}

	.bs-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 40%;
		height: 2rem;
		background: repeating-linear-gradient(90deg, #fffaf0 0 0.62rem, transparent 0.62rem 1.32rem);
		z-index: 1;
		opacity: 0.94;
	}

	.bs-fence::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 34%;
		height: 0.24rem;
		background: #fffaf0;
	}

	.bs-flower {
		position: absolute;
		bottom: 0.7rem;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe066 0 28%, #ff8fa3 30% 72%, #f56d8b 74%);
		box-shadow: 0 0 0 0.12rem #ffd0d8;
		z-index: 2;
	}

	.bs-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 1.1rem;
		margin-left: -1px;
		background: #4f9f4a;
	}

	.bs-flower.f1 {
		left: 1.1rem;
	}

	.bs-flower.f2 {
		left: 46%;
		bottom: 0.45rem;
	}

	.bs-flower.f3 {
		right: 1.2rem;
	}

	.bs-play {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		margin-top: 7.4rem;
		padding: 0 0.35rem;
	}

	.bs-table {
		position: relative;
		flex: 0 1 21rem;
		min-width: 0;
		padding: 1rem 0.9rem 1.15rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #c98f52, #a86b36);
		border: 3px solid #8c5628;
		box-shadow:
			0 0.42rem 0 #7c4a20,
			0 0.8rem 1rem rgba(40, 20, 5, 0.24);
	}

	.bs-mat {
		position: absolute;
		inset: 0.5rem 0.55rem;
		border-radius: 0.75rem;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.26) 0 0.55rem,
				transparent 0.55rem 1.1rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.26) 0 0.55rem,
				transparent 0.55rem 1.1rem
			),
			#fff8ec;
		border: 2px solid #f0c9b0;
	}

	.bs-crumbs {
		position: absolute;
		right: 1.1rem;
		top: 0.85rem;
		width: 1.6rem;
		height: 1rem;
		z-index: 2;
	}

	.bs-crumb {
		position: absolute;
		width: 0.3rem;
		height: 0.24rem;
		border-radius: 50%;
		background: #e9c07c;
		box-shadow: 0 0 0 1px #c9934a;
	}

	.bs-crumb:nth-child(1) {
		left: 0.1rem;
		top: 0.15rem;
		transform: rotate(18deg);
	}

	.bs-crumb:nth-child(2) {
		left: 0.8rem;
		top: 0.42rem;
		transform: rotate(-22deg);
	}

	.bs-crumb:nth-child(3) {
		left: 1.2rem;
		top: 0.05rem;
		transform: rotate(34deg);
	}

	.bs-plate {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 9.6rem;
		padding: 0.8rem 0.7rem 1.75rem;
		border-radius: 2.2rem;
		border: 3px solid #c9a06a;
		background: radial-gradient(circle at 50% 38%, #ffffff, #f6eddb 68%, #e8d8bb);
		box-shadow:
			inset 0 0 0 0.28rem #fffdf7,
			0 0.3rem 0.5rem rgba(90, 55, 20, 0.18);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.bs-plate.given {
		border-color: #e0b06a;
	}

	.bs-plate.good {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0 0 0.28rem #eaf7e4,
			0 0 0 0.2rem rgba(111, 191, 115, 0.45),
			0 0.3rem 0.6rem rgba(60, 120, 50, 0.25);
	}

	.bs-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.25rem;
		width: 100%;
		max-width: 16.6rem;
		min-height: 5.95rem;
	}

	.bs-fruit {
		display: grid;
		place-items: center;
		width: 2.85rem;
		height: 2.85rem;
		padding: 0;
		border: 0;
		border-radius: 0.8rem;
		background: transparent;
		cursor: grab;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			filter 140ms ease;
	}

	.bs-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	button.bs-fruit:hover {
		transform: translateY(-2px) scale(1.05);
	}

	.bs-fruit.done {
		pointer-events: none;
	}

	.bs-fruit.dragging {
		opacity: 0.32;
		filter: grayscale(0.25);
		transform: scale(0.92);
	}

	.bs-fruit-spot {
		width: 2.85rem;
		height: 2.85rem;
		border-radius: 0.85rem;
		border: 2.5px dashed #d9a05c;
		background: rgba(255, 250, 240, 0.58);
		box-sizing: border-box;
		animation: bs-pop 260ms ease;
	}

	.bs-plate-count {
		position: absolute;
		left: 50%;
		bottom: 0.4rem;
		transform: translateX(-50%);
		padding: 0.08rem 0.6rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 2px solid #e7c28a;
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.2;
		z-index: 2;
	}

	.bs-bunny {
		position: relative;
		flex: 0 0 8.8rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 0.3rem 0.3rem 0.45rem;
		border-radius: 1.1rem;
		border: 3px solid transparent;
		z-index: 4;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.bs-bunny.hot {
		border-color: #f5a623;
		background: rgba(255, 244, 214, 0.88);
		box-shadow:
			0 0 0 0.25rem rgba(245, 166, 35, 0.28),
			0 0.4rem 0.9rem rgba(150, 90, 10, 0.22);
		transform: scale(1.04);
	}

	.bs-bunny-face {
		display: grid;
		place-items: center;
		width: 6.4rem;
		height: 6.4rem;
	}

	.bs-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bs-bunny.munch {
		animation: bs-munch 560ms ease;
	}

	.bs-bowl {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 2.4rem;
		margin-top: 0.1rem;
		border-radius: 0.35rem 0.35rem 2.2rem 2.2rem;
		background: linear-gradient(180deg, #f7c873, #d9953e);
		border: 3px solid #b9782f;
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			background 160ms ease;
	}

	.bs-bowl.got {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #dff2d2, #a9d98f);
	}

	.bs-bowl-mini {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		margin-top: -0.45rem;
		animation: bs-pop 280ms ease;
	}

	.bs-bowl-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bs-tags {
		position: relative;
		z-index: 3;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.7rem;
		margin: 1.2rem 0 0.35rem;
	}

	.bs-tag {
		position: relative;
		display: grid;
		place-items: center;
		min-width: 3.9rem;
		height: 3.7rem;
		padding: 0.3rem 0.35rem 0;
		border-radius: 0.75rem 0.75rem 0.95rem 0.95rem;
		border: 3px solid #b9781f;
		background: linear-gradient(180deg, #f6cd8a, #e2a95a);
		color: #5a3212;
		font-weight: 800;
		font-size: 1.75rem;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.65),
			0 0.26rem 0 #9c6120,
			0 0.4rem 0.5rem rgba(80, 45, 10, 0.22);
		cursor: pointer;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease,
			filter 140ms ease;
	}

	.bs-tag:disabled {
		cursor: default;
	}

	.bs-tag.dim {
		background: #e9e3d8;
		border-color: #bdb4a5;
		color: #9b9386;
		box-shadow: none;
		opacity: 0.78;
		filter: grayscale(0.72);
		cursor: not-allowed;
	}

	.bs-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8),
			0 0.26rem 0 #4f9f4a;
		animation: bs-tag-hop 380ms ease;
	}

	.bs-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.7),
			0 0.26rem 0 #c2453d;
		animation: bs-shake 360ms ease;
	}

	.bs-tag-hole {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 0.56rem;
		height: 0.56rem;
		margin-left: -0.28rem;
		border-radius: 50%;
		background: rgba(90, 50, 15, 0.32);
		box-shadow: inset 0 0.08rem 0.1rem rgba(0, 0, 0, 0.28);
	}

	.bs-tag-num {
		margin-top: 0.32rem;
	}

	.bs-ghost {
		position: fixed;
		left: 0;
		top: 0;
		width: 3.5rem;
		height: 3.5rem;
		margin: 0;
		pointer-events: none;
		z-index: 90;
		transform: translate(-50%, -50%) rotate(-8deg);
		filter: drop-shadow(0 0.4rem 0.5rem rgba(70, 40, 10, 0.32));
		opacity: 0.96;
	}

	.bs-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── B — One-less lift ─────────────────────────────────────────────────── */
	.ll-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		min-height: 31rem;
		padding: 0.8rem 0.9rem 1.6rem;
		border-radius: 1.15rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #b7e4ff 0%, #e4f5ff 37%, #a9d978 37.5%, #86c65b 100%);
		box-shadow: inset 0 0.2rem 0.6rem rgba(120, 80, 30, 0.1);
	}

	.ll-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 38%;
		background: linear-gradient(180deg, #9dd7ff, #e6f6ff);
		z-index: 0;
	}

	.ll-sun {
		position: absolute;
		left: 1rem;
		top: 0.85rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7c2, #ffd34e 62%, #f5b52a);
		box-shadow: 0 0 0 0.42rem rgba(255, 226, 130, 0.35);
		z-index: 1;
	}

	.ll-cloud {
		position: absolute;
		height: 1.55rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
		animation: ll-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ll-cloud::before,
	.ll-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.ll-cloud::before {
		width: 2rem;
		height: 2rem;
		left: 0.6rem;
		top: -0.9rem;
	}

	.ll-cloud::after {
		width: 1.4rem;
		height: 1.4rem;
		left: 2.2rem;
		top: -0.6rem;
	}

	.ll-cloud.c1 {
		left: 4.4rem;
		top: 1rem;
		width: 4.4rem;
	}

	.ll-cloud.c2 {
		right: 5.6rem;
		top: 1.7rem;
		width: 3.4rem;
		height: 1.25rem;
		animation-duration: 13s;
		animation-delay: -4s;
	}

	.ll-hill {
		position: absolute;
		bottom: 62%;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.ll-hill.back {
		left: -8%;
		width: 58%;
		height: 5.4rem;
		background: #a6d994;
	}

	.ll-hill.front {
		right: -8%;
		width: 62%;
		height: 4.4rem;
		background: #8ccc7c;
	}

	.ll-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 62.5%;
		background: linear-gradient(180deg, #a3d873 0%, #86c65b 40%, #74b84d 100%);
		z-index: 0;
	}

	.ll-bunting {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 0.3rem;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.ll-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		background: #8c6b47;
	}

	.ll-bunting i {
		width: 0.66rem;
		height: 0.7rem;
		margin-top: 0.08rem;
		transform: rotate(45deg);
		border-radius: 0.1rem;
		background: #e4574f;
	}

	.ll-bunting i:nth-child(3n + 2) {
		background: #f5a623;
	}

	.ll-bunting i:nth-child(3n + 3) {
		background: #5aa9e6;
	}

	.ll-lamp {
		position: absolute;
		right: 1rem;
		top: 0;
		width: 1.9rem;
		height: 3.2rem;
		z-index: 2;
	}

	.ll-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.15rem;
		margin-left: -1px;
		background: #6b4a2f;
	}

	.ll-lamp-shade {
		position: absolute;
		left: 0;
		top: 1.1rem;
		width: 1.9rem;
		height: 0.85rem;
		border-radius: 0.9rem 0.9rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #f5a623, #d98a1f);
		border: 2px solid #a9772a;
		box-sizing: border-box;
	}

	.ll-lamp-bulb {
		position: absolute;
		left: 50%;
		top: 1.9rem;
		width: 0.7rem;
		height: 0.7rem;
		margin-left: -0.35rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff7c2, #ffd34e);
		box-shadow: 0 0 0.55rem rgba(255, 220, 110, 0.9);
	}

	.ll-play {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 1rem;
		margin-top: 1.5rem;
	}

	.ll-tower {
		position: relative;
		flex: 0 0 16rem;
		padding-top: 2.1rem;
	}

	.ll-pulley {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.4rem;
		height: 2.4rem;
		margin-left: -1.2rem;
		border-radius: 50%;
		border: 3px solid #6b421f;
		background: radial-gradient(circle, #fff7e6 0 18%, #c98f52 20% 38%, #8c5628 40% 100%);
		box-shadow: 0 0.15rem 0.3rem rgba(60, 35, 10, 0.3);
		box-sizing: border-box;
		z-index: 4;
	}

	.ll-pulley::before {
		content: '';
		position: absolute;
		inset: 20%;
		border-radius: 50%;
		background:
			linear-gradient(90deg, transparent 44%, #6b421f 46% 54%, transparent 56%),
			linear-gradient(0deg, transparent 44%, #6b421f 46% 54%, transparent 56%);
	}

	.ll-pulley::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.45rem;
		height: 0.45rem;
		margin: -0.225rem 0 0 -0.225rem;
		border-radius: 50%;
		background: #6b421f;
	}

	.ll-shaft {
		--cabin-h: 5.2rem;
		--floor-h: 1.55rem;
		position: relative;
		height: 29rem;
		border-radius: 1rem;
		border: 3px solid #a86b36;
		background: linear-gradient(180deg, rgba(255, 250, 238, 0.94), rgba(255, 243, 222, 0.92));
		box-shadow:
			inset 0 0 0 0.3rem #f3dcb8,
			0 0.4rem 0.7rem rgba(70, 40, 10, 0.2);
		box-sizing: border-box;
	}

	.ll-floor {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		display: flex;
		align-items: center;
		gap: 0.22rem;
		height: var(--floor-h);
		bottom: calc((100% - var(--floor-h)) * var(--lift));
		z-index: 1;
		pointer-events: none;
	}

	.ll-floor-num {
		flex: none;
		width: 0.92rem;
		text-align: center;
		font-size: 0.62rem;
		font-weight: 800;
		color: #8a5a2b;
		line-height: 1;
	}

	.ll-platform {
		flex: 1 1 auto;
		height: 0.16rem;
		border-radius: 999px;
		background: #c9a06a;
		box-shadow: 0 0.08rem 0 #e7cfae;
	}

	.ll-cable {
		position: absolute;
		left: 50%;
		top: -1.25rem;
		width: 0.2rem;
		margin-left: -0.1rem;
		bottom: calc((100% - var(--cabin-h)) * var(--lift) + var(--cabin-h));
		border-radius: 999px;
		background: linear-gradient(90deg, #6b4a2f, #9a7650, #6b4a2f);
		transition: bottom 240ms ease;
		z-index: 2;
	}

	.ll-cabin {
		position: absolute;
		left: 1.85rem;
		right: 0.45rem;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		height: var(--cabin-h);
		bottom: calc((100% - var(--cabin-h)) * var(--lift));
		padding: 0.38rem 0.45rem 1.15rem;
		border-radius: 0.7rem;
		border: 3px solid #b9781f;
		background: linear-gradient(180deg, #f6cd8a, #e2a95a);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.6),
			0 0.26rem 0.45rem rgba(80, 45, 10, 0.25);
		box-sizing: border-box;
		transition:
			bottom 240ms ease,
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
		z-index: 3;
	}

	.ll-cabin.good {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #eef9ea, #cdecc4);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			0 0 0 0.24rem rgba(111, 191, 115, 0.48),
			0 0 1.1rem rgba(111, 191, 115, 0.78);
		animation: ll-good-hop 380ms ease;
	}

	.ll-cabin.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffe9e7, #f7c9c4);
		animation: ll-shake 360ms ease;
	}

	.ll-indicator {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 0.6rem;
		border: 2.5px solid #b9781f;
		background: #fff7e6;
		color: #5a3212;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}

	.ll-indicator.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		animation: ll-pop 320ms ease;
	}

	.ll-indicator.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		animation: ll-shake 360ms ease;
	}

	.ll-cabin-pile {
		flex: 1 1 auto;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.07rem;
		min-width: 0;
	}

	.ll-fruit {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
	}

	.ll-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.ll-doors {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		bottom: 0.22rem;
		display: flex;
		height: 0.95rem;
		border-radius: 0.3rem;
		overflow: hidden;
		background: #b98a4f;
		box-shadow: inset 0 0.08rem 0.16rem rgba(60, 35, 10, 0.35);
		transition: background 160ms ease;
	}

	.ll-doors.open {
		background: #d9f0d0;
		box-shadow:
			inset 0 0 0.4rem rgba(111, 191, 115, 0.75),
			0 0 0.5rem rgba(111, 191, 115, 0.7);
	}

	.ll-door {
		flex: 1 1 50%;
		background: linear-gradient(180deg, #c98f52, #a86b36);
		border: 1.5px solid #8c5628;
		box-sizing: border-box;
		transition: transform 260ms ease;
	}

	.ll-doors.open .ll-door.left {
		transform: translateX(-86%);
	}

	.ll-doors.open .ll-door.right {
		transform: translateX(86%);
	}

	.ll-side {
		position: relative;
		align-self: stretch;
		flex: 0 1 12.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.8rem;
		padding-top: 2.1rem;
		min-width: 0;
	}

	.ll-board {
		width: 100%;
		max-width: 12.5rem;
		padding: 0.55rem 0.6rem 0.62rem;
		border-radius: 0.9rem;
		border: 3px solid #b9781f;
		background: #fffaf0;
		box-shadow:
			0 0.24rem 0 #9c6120,
			0 0.4rem 0.6rem rgba(80, 45, 10, 0.2);
		text-align: center;
		box-sizing: border-box;
		transition:
			border-color 140ms ease,
			background 140ms ease;
	}

	.ll-board.good {
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.ll-board-label {
		display: block;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.ll-board-eq {
		display: block;
		margin-top: 0.1rem;
		font-size: 1.55rem;
		font-weight: 800;
		color: #7a4a12;
		line-height: 1.15;
		white-space: nowrap;
	}

	.ll-board.good .ll-board-eq {
		color: #2d6b32;
	}

	.ll-controls {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.6rem;
	}

	.ll-arrows {
		display: flex;
		gap: 0.55rem;
	}

	.ll-arrow {
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 3.7rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #b9781f;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		color: #5a3212;
		font: inherit;
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.6),
			0 0.26rem 0 #b9781f;
		cursor: pointer;
		transition:
			transform 120ms ease,
			box-shadow 120ms ease,
			background 140ms ease,
			border-color 140ms ease,
			opacity 140ms ease,
			filter 140ms ease;
	}

	.ll-arrow:disabled {
		opacity: 0.45;
		filter: grayscale(0.55);
		cursor: not-allowed;
		box-shadow: 0 0.14rem 0 #b9781f;
		transform: translateY(0.12rem);
	}

	.ll-bell {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		width: 5.3rem;
		height: 5.3rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #a9772a;
		background: radial-gradient(circle at 34% 28%, #fff3c4, #f0c15a 45%, #c8912f 100%);
		color: #5a3a10;
		font: inherit;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.7),
			0 0.3rem 0 #9c6a22,
			0 0.5rem 0.7rem rgba(80, 45, 10, 0.25);
		cursor: pointer;
		transition:
			transform 120ms ease,
			box-shadow 120ms ease,
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			opacity 140ms ease,
			filter 140ms ease;
	}

	.ll-bell:disabled {
		cursor: not-allowed;
	}

	.ll-bell:disabled:not(.good):not(.wrong) {
		opacity: 0.62;
		filter: grayscale(0.3);
	}

	.ll-bell-dome {
		width: 1.55rem;
		height: 1.3rem;
		border-radius: 50% 50% 18% 18%;
		border: 2px solid #a9772a;
		border-bottom: none;
		background: linear-gradient(180deg, #fff2b8, #d99a2e);
		box-sizing: border-box;
	}

	.ll-bell-label {
		font-size: 0.8rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1;
	}

	.ll-bell.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		animation: ll-ring 520ms ease;
	}

	.ll-bell.good .ll-bell-dome {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #dff2d2, #6fbf73);
	}

	.ll-bell.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		animation: ll-shake 360ms ease;
	}

	.ll-bell.wrong .ll-bell-dome {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff0ee, #f0a39c);
	}

	.ll-plant {
		position: absolute;
		right: 0.3rem;
		bottom: 0;
		width: 2.8rem;
		height: 3.3rem;
		z-index: 2;
	}

	.ll-plant .ll-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.85rem;
		height: 1.3rem;
		margin-left: -0.925rem;
		border-radius: 0.25rem 0.25rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e58b63, #c2663f);
		border: 2px solid #9c4e2e;
		box-sizing: border-box;
	}

	.ll-plant .ll-leaf {
		position: absolute;
		width: 1.05rem;
		height: 1.75rem;
		border-radius: 50% 50% 50% 0;
		background: linear-gradient(180deg, #8fd07a, #5da85f);
		border: 2px solid #4c8a4e;
		box-sizing: border-box;
		transform-origin: 50% 100%;
	}

	.ll-plant .ll-leaf.l1 {
		left: 0.42rem;
		bottom: 1.15rem;
		transform: rotate(-28deg);
	}

	.ll-plant .ll-leaf.l2 {
		left: 0.95rem;
		bottom: 1.25rem;
		transform: rotate(4deg);
	}

	.ll-plant .ll-leaf.l3 {
		left: 1.45rem;
		bottom: 1.1rem;
		transform: rotate(32deg);
	}

	.ll-flower {
		position: absolute;
		bottom: 0.3rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe066 0 28%, #ff8fa3 30% 72%, #f56d8b 74%);
		box-shadow: 0 0 0 0.1rem #ffd0d8;
		z-index: 4;
	}

	.ll-flower.f1 {
		left: 8%;
	}

	.ll-flower.f2 {
		left: 46%;
	}

	.ll-flower.f3 {
		right: 9%;
	}

	/* ── C — One-less stamp card ───────────────────────────────────────────── */
	.sc-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		min-height: 30rem;
		padding: 0.9rem 0.95rem 0.85rem;
		border-radius: 1.15rem;
		border: 2px solid #ecd9bd;
		background: #fdf3e0;
		box-shadow: inset 0 0.2rem 0.6rem rgba(120, 80, 30, 0.1);
	}

	.sc-wall {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.42), transparent 42%),
			repeating-linear-gradient(90deg, #fff4e2 0 1.6rem, #ffe9cf 1.6rem 3.2rem);
		z-index: 0;
	}

	.sc-beam {
		position: absolute;
		left: 22%;
		top: 0;
		width: 50%;
		height: 60%;
		clip-path: polygon(8% 0, 52% 0, 100% 100%, 30% 100%);
		background: linear-gradient(180deg, rgba(255, 240, 170, 0.58), rgba(255, 240, 170, 0));
		z-index: 0;
		pointer-events: none;
	}

	.sc-window {
		position: absolute;
		left: 1rem;
		top: 0.8rem;
		width: 5.2rem;
		height: 4.6rem;
		border-radius: 0.6rem;
		border: 0.34rem solid #fffaf0;
		background:
			radial-gradient(circle at 74% 28%, #ffe066 0 0.5rem, transparent 0.53rem),
			linear-gradient(180deg, #a9dcff 0%, #e8f7ff 68%, #bfe39a 68%);
		box-shadow:
			0 0 0 2px #c9a06a,
			0 0.28rem 0.5rem rgba(90, 60, 20, 0.18);
		box-sizing: border-box;
		z-index: 1;
	}

	.sc-window::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.1rem;
		bottom: -0.1rem;
		width: 0.2rem;
		margin-left: -0.1rem;
		background: #fffaf0;
		z-index: 1;
	}

	.sc-window::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 0.2rem;
		background: #fffaf0;
		z-index: 1;
	}

	.sc-shelf {
		position: absolute;
		right: 0.9rem;
		top: 5.8rem;
		width: 7.5rem;
		height: 0.45rem;
		border-radius: 0.25rem;
		border: 2px solid #8c5628;
		background: linear-gradient(180deg, #c98f52, #a86b36);
		box-shadow: 0 0.2rem 0.3rem rgba(60, 35, 10, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.sc-plant {
		position: absolute;
		right: 2.1rem;
		top: 3.35rem;
		width: 3.3rem;
		height: 2.5rem;
		z-index: 2;
	}

	.sc-plant .sc-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.7rem;
		height: 1.15rem;
		margin-left: -0.85rem;
		border-radius: 0.22rem 0.22rem 0.6rem 0.6rem;
		border: 2px solid #9c4e2e;
		background: linear-gradient(180deg, #e58b63, #c2663f);
		box-sizing: border-box;
	}

	.sc-plant .sc-leaf {
		position: absolute;
		width: 0.95rem;
		height: 1.55rem;
		border-radius: 50% 50% 50% 0;
		border: 2px solid #4c8a4e;
		background: linear-gradient(180deg, #8fd07a, #5da85f);
		box-sizing: border-box;
		transform-origin: 50% 100%;
	}

	.sc-plant .sc-leaf.l1 {
		left: 0.45rem;
		bottom: 1rem;
		transform: rotate(-30deg);
	}

	.sc-plant .sc-leaf.l2 {
		left: 1.08rem;
		bottom: 1.12rem;
		transform: rotate(2deg);
	}

	.sc-plant .sc-leaf.l3 {
		left: 1.72rem;
		bottom: 0.98rem;
		transform: rotate(30deg);
	}

	.sc-bunting {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 0.3rem;
		display: flex;
		justify-content: space-between;
		z-index: 1;
	}

	.sc-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		background: #8c6b47;
	}

	.sc-bunting i {
		width: 0.62rem;
		height: 0.66rem;
		margin-top: 0.08rem;
		transform: rotate(45deg);
		border-radius: 0.1rem;
		background: #e4574f;
	}

	.sc-bunting i:nth-child(3n + 2) {
		background: #f5a623;
	}

	.sc-bunting i:nth-child(3n + 3) {
		background: #79cfbf;
	}

	.sc-lamp {
		position: absolute;
		left: 49%;
		top: 0;
		width: 2.4rem;
		height: 3.4rem;
		z-index: 2;
	}

	.sc-lamp-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.4rem;
		margin-left: -1px;
		background: #6b4a2f;
	}

	.sc-lamp-shade {
		position: absolute;
		left: 0;
		top: 1.35rem;
		width: 2.4rem;
		height: 0.95rem;
		border-radius: 1.1rem 1.1rem 0.25rem 0.25rem;
		border: 2px solid #b9782f;
		background: linear-gradient(180deg, #9fe0cf, #5dbbaa);
		box-sizing: border-box;
	}

	.sc-lamp-glow {
		position: absolute;
		left: 50%;
		top: 2.25rem;
		width: 0.9rem;
		height: 0.9rem;
		margin-left: -0.45rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff7c2, #ffd34e);
		box-shadow: 0 0 0.7rem rgba(255, 220, 110, 0.9);
		animation: sc-lamp-glow 3.2s ease-in-out infinite alternate;
	}

	.sc-cloth {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.6rem;
		bottom: 0;
		border-top: 3px solid #f0c9b0;
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.22) 0 1.1rem, transparent 1.1rem 2.2rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.22) 0 1.1rem, transparent 1.1rem 2.2rem),
			linear-gradient(180deg, #fffaf0, #fbeedd);
		box-shadow: inset 0 0.35rem 0.6rem rgba(160, 110, 60, 0.12);
		z-index: 0;
	}

	.sc-play {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		margin-top: 5.7rem;
	}

	.sc-order {
		position: relative;
		flex: 0 0 12.5rem;
		padding: 0.55rem 0.65rem 0.65rem;
		border-radius: 1rem;
		border: 3px solid #e2c69b;
		background: #fffaf0;
		box-shadow:
			0 0.3rem 0 #d9bd92,
			0 0.5rem 0.8rem rgba(90, 60, 20, 0.18);
		text-align: center;
		box-sizing: border-box;
		transition:
			border-color 140ms ease,
			background 140ms ease;
	}

	.sc-order.good {
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.sc-order-label {
		display: block;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
		line-height: 1.1;
	}

	.sc-order-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.14rem;
		max-width: 10.8rem;
		min-height: 4.25rem;
		margin: 0.12rem auto 0.22rem;
	}

	.sc-order-fruit {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
	}

	.sc-order-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sc-order-marks {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
	}

	.sc-order-minus {
		padding: 0.04rem 0.45rem;
		border-radius: 0.5rem;
		border: 2px solid #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.sc-order-q {
		display: grid;
		place-items: center;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 0.55rem;
		border: 2px dashed #d9a05c;
		background: #fff7e6;
		color: #7a4a12;
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.sc-order-stamp {
		position: absolute;
		right: -0.55rem;
		top: -0.6rem;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		border: 2.5px solid #e0ac3e;
		background: #ffd66e;
		color: #8f5a1e;
		font-size: 1.2rem;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(120, 70, 15, 0.25);
		animation: sc-star-pop 280ms ease;
		z-index: 3;
	}

	.sc-card {
		flex: 0 0 19.5rem;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.45rem;
		padding: 0.5rem;
		border-radius: 1.1rem;
		border: 3px solid #8c5628;
		background: linear-gradient(180deg, #c98f52, #b0763d);
		box-shadow:
			0 0.4rem 0 #7c4a20,
			0 0.75rem 1rem rgba(50, 25, 5, 0.25);
		box-sizing: border-box;
	}

	.sc-tile {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		min-width: 0;
		padding: 0;
		border-radius: 0.7rem;
		border: 2.5px solid #b9781f;
		background: linear-gradient(180deg, #fff7e6, #f7e6c8);
		color: #5a3212;
		font: inherit;
		font-size: 1.65rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85),
			0 0.2rem 0 #b9781f;
		cursor: pointer;
		touch-action: manipulation;
		transition:
			transform 120ms ease,
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			box-shadow 140ms ease;
	}

	.sc-tile:disabled {
		cursor: default;
	}

	.sc-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.2rem rgba(111, 191, 115, 0.45),
			0 0.2rem 0 #4f9f4a;
		animation: sc-stamp 340ms ease;
	}

	.sc-tile.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.14rem rgba(228, 87, 79, 0.3),
			0 0.2rem 0 #c2453d;
		animation: sc-wobble 360ms ease;
	}

	.sc-tile-num {
		position: relative;
		z-index: 1;
	}

	.sc-star {
		position: absolute;
		right: 0.28rem;
		bottom: 0.16rem;
		font-size: 1.2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow:
			0 0 0.14rem #fff8dc,
			0 0.06rem 0 #b9781f;
		z-index: 2;
		animation: sc-star-pop 280ms ease;
	}

	.sc-desk {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.85rem;
		margin-top: 0.75rem;
	}

	.sc-inkpad {
		position: relative;
		display: block;
		width: 3.1rem;
		height: 1.55rem;
		border-radius: 0.4rem;
		border: 2px solid #6b421f;
		background: linear-gradient(180deg, #a86b36, #8c5628);
		box-sizing: border-box;
	}

	.sc-ink {
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		top: 0.2rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: radial-gradient(circle at 40% 40%, #f47a72, #c93345);
	}

	.sc-glue {
		position: relative;
		display: block;
		width: 1.5rem;
		height: 2.1rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		border: 2px solid #7fa9c4;
		background: linear-gradient(180deg, #e8f5fb, #b9d9ee);
		box-sizing: border-box;
	}

	.sc-glue-cap {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 0.9rem;
		height: 0.5rem;
		margin-left: -0.45rem;
		border-radius: 0.2rem 0.2rem 0 0;
		border: 2px solid #7fa9c4;
		border-bottom: none;
		background: #f5a623;
		box-sizing: border-box;
	}

	.sc-sheet {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		place-items: center;
		width: 2.8rem;
		height: 2.1rem;
		padding: 0.12rem 0.18rem;
		border-radius: 0.3rem;
		border: 2px solid #d9c3a0;
		background: #fffdf7;
		color: #f5a623;
		font-size: 0.56rem;
		line-height: 1;
		box-sizing: border-box;
	}

	.sc-sheet-star {
		display: block;
		line-height: 1;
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

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes bs-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes bs-pop {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		70% {
			transform: scale(1.06);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes bs-spark-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes bs-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-2deg);
		}
		40% {
			transform: translateX(0.35rem) rotate(2deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-1deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1deg);
		}
	}

	@keyframes bs-tag-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.5rem) scale(1.06);
		}
	}

	@keyframes bs-munch {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.55rem) scale(1.03);
		}
		55% {
			transform: translateY(0) scale(1.02, 0.97);
		}
		75% {
			transform: translateY(-0.2rem) scale(1);
		}
	}

	@keyframes ll-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes ll-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-1.6deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(1.6deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-1deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(0.8deg);
		}
	}

	@keyframes ll-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.03);
		}
	}

	@keyframes ll-pop {
		0% {
			transform: scale(0.8);
		}
		65% {
			transform: scale(1.1);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes ll-ring {
		0%,
		100% {
			transform: rotate(0deg);
		}
		20% {
			transform: rotate(-10deg);
		}
		40% {
			transform: rotate(9deg);
		}
		60% {
			transform: rotate(-6deg);
		}
		80% {
			transform: rotate(4deg);
		}
	}

	@keyframes ll-spark-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes sc-lamp-glow {
		from {
			opacity: 0.72;
			transform: scale(0.94);
		}
		to {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	@keyframes sc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1.5deg);
		}
	}

	@keyframes sc-stamp {
		0% {
			transform: scale(1.14) rotate(-2deg);
		}
		55% {
			transform: scale(0.95) rotate(1deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes sc-star-pop {
		0% {
			transform: scale(0.2) rotate(-25deg);
			opacity: 0;
		}
		70% {
			transform: scale(1.18) rotate(8deg);
			opacity: 1;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes sc-spark-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
			opacity: 0;
		}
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
		.bs-helper,
		.ll-helper,
		.sc-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.bs-stage {
			min-height: 26rem;
			padding: 0.55rem 0.35rem 0.65rem;
		}
		.bs-sun {
			right: 0.8rem;
			top: 0.7rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.bs-cloud.c1 {
			left: 0.8rem;
			top: 0.9rem;
			width: 2.4rem;
			height: 0.9rem;
		}
		.bs-cloud.c2 {
			left: 4.2rem;
			top: 1.85rem;
			width: 1.9rem;
			height: 0.74rem;
		}
		.bs-hill.back {
			height: 5rem;
		}
		.bs-hill.front {
			height: 4rem;
		}
		.bs-fence {
			height: 1.5rem;
			background: repeating-linear-gradient(90deg, #fffaf0 0 0.44rem, transparent 0.44rem 0.94rem);
		}
		.bs-flower.f1 {
			left: 0.5rem;
		}
		.bs-flower.f3 {
			right: 0.5rem;
		}
		.bs-play {
			gap: 0.35rem;
			margin-top: 6.2rem;
			padding: 0;
		}
		.bs-table {
			flex: 1 1 auto;
			padding: 0.45rem 0.3rem 0.75rem;
			border-width: 2.5px;
			border-radius: 0.9rem;
		}
		.bs-mat {
			inset: 0.35rem 0.35rem;
		}
		.bs-crumbs {
			right: 0.5rem;
			top: 0.4rem;
			transform: scale(0.8);
		}
		.bs-plate {
			min-height: 8.2rem;
			padding: 0.45rem 0.18rem 1.35rem;
			border-width: 2.5px;
			border-radius: 1.4rem;
			box-shadow:
				inset 0 0 0 0.18rem #fffdf7,
				0 0.2rem 0.35rem rgba(90, 55, 20, 0.18);
		}
		.bs-plate.good {
			box-shadow:
				inset 0 0 0 0.18rem #eaf7e4,
				0 0 0 0.16rem rgba(111, 191, 115, 0.45),
				0 0.2rem 0.4rem rgba(60, 120, 50, 0.25);
		}
		.bs-fruits {
			max-width: 12.4rem;
			min-height: 4.4rem;
			gap: 0.08rem;
		}
		.bs-fruit,
		.bs-fruit-spot {
			width: 2.8rem;
			height: 2.8rem;
		}
		.bs-fruit-spot {
			border-radius: 0.65rem;
		}
		.bs-plate-count {
			bottom: 0.3rem;
			font-size: 0.68rem;
			padding: 0.04rem 0.46rem;
			border-width: 1.5px;
		}
		.bs-bunny {
			flex: 0 0 5.5rem;
			padding: 0.25rem 0.15rem 0.35rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.bs-bunny-face {
			width: 4.6rem;
			height: 4.6rem;
		}
		.bs-bowl {
			width: 3.4rem;
			height: 1.9rem;
			border-width: 2.5px;
		}
		.bs-bowl-mini {
			width: 1.5rem;
			height: 1.5rem;
		}
		.bs-tags {
			gap: 0.5rem;
			margin: 1rem 0 0.3rem;
		}
		.bs-tag {
			min-width: 3.4rem;
			height: 3.4rem;
			font-size: 1.5rem;
			border-width: 2.5px;
		}
		.bs-tag-hole {
			top: 0.24rem;
			width: 0.46rem;
			height: 0.46rem;
			margin-left: -0.23rem;
		}
		.bs-ghost {
			width: 3.1rem;
			height: 3.1rem;
		}

		/* B mobile */
		.ll-stage {
			min-height: 25.5rem;
			padding: 0.5rem 0.4rem 1.35rem;
		}
		.ll-sun {
			left: 0.7rem;
			top: 0.65rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.ll-cloud.c1 {
			left: 3.2rem;
			top: 0.8rem;
			width: 2.2rem;
			height: 0.82rem;
		}
		.ll-cloud.c2 {
			right: 2.4rem;
			top: 1.25rem;
			width: 1.8rem;
			height: 0.68rem;
		}
		.ll-bunting {
			top: 0.22rem;
		}
		.ll-bunting i {
			width: 0.48rem;
			height: 0.52rem;
		}
		.ll-lamp {
			right: 0.35rem;
			transform: scale(0.78);
			transform-origin: top right;
		}
		.ll-hill.back {
			height: 3.6rem;
		}
		.ll-hill.front {
			height: 2.9rem;
		}
		.ll-play {
			gap: 0.4rem;
			margin-top: 1.15rem;
		}
		.ll-tower {
			flex: 0 0 10.35rem;
			padding-top: 1.55rem;
		}
		.ll-pulley {
			width: 1.7rem;
			height: 1.7rem;
			margin-left: -0.85rem;
			border-width: 2.5px;
		}
		.ll-shaft {
			--cabin-h: 3.95rem;
			--floor-h: 1.12rem;
			height: 21.4rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.2rem #f3dcb8,
				0 0.3rem 0.5rem rgba(70, 40, 10, 0.2);
		}
		.ll-floor {
			left: 0.2rem;
			right: 0.2rem;
			gap: 0.1rem;
		}
		.ll-floor-num {
			width: 0.68rem;
			font-size: 0.52rem;
		}
		.ll-platform {
			height: 0.12rem;
		}
		.ll-cable {
			top: -0.9rem;
			width: 0.15rem;
			margin-left: -0.075rem;
		}
		.ll-cabin {
			left: 1.05rem;
			right: 0.22rem;
			gap: 0.2rem;
			padding: 0.26rem 0.26rem 0.86rem;
			border-width: 2.5px;
			border-radius: 0.55rem;
		}
		.ll-indicator {
			width: 1.6rem;
			height: 1.6rem;
			border-width: 2px;
			border-radius: 0.45rem;
			font-size: 0.95rem;
		}
		.ll-cabin-pile {
			gap: 0.05rem;
		}
		.ll-fruit {
			width: 0.98rem;
			height: 0.98rem;
		}
		.ll-doors {
			left: 0.26rem;
			right: 0.26rem;
			bottom: 0.16rem;
			height: 0.68rem;
			border-radius: 0.22rem;
		}
		.ll-side {
			flex: 1 1 0;
			min-width: 0;
			gap: 0.5rem;
			padding-top: 1.55rem;
		}
		.ll-board {
			padding: 0.35rem 0.3rem 0.42rem;
			border-width: 2.5px;
			border-radius: 0.75rem;
			box-shadow:
				0 0.18rem 0 #9c6120,
				0 0.3rem 0.45rem rgba(80, 45, 10, 0.2);
		}
		.ll-board-label {
			font-size: 0.5rem;
			letter-spacing: 0.04em;
		}
		.ll-board-eq {
			font-size: 1.12rem;
		}
		.ll-controls {
			gap: 0.45rem;
		}
		.ll-arrows {
			gap: 0.36rem;
		}
		.ll-arrow {
			width: 3rem;
			height: 3rem;
			border-width: 2.5px;
			border-radius: 0.8rem;
			font-size: 1.2rem;
		}
		.ll-bell {
			width: 3.9rem;
			height: 3.9rem;
			border-width: 2.5px;
			gap: 0.06rem;
		}
		.ll-bell-dome {
			width: 1.1rem;
			height: 0.92rem;
		}
		.ll-bell-label {
			font-size: 0.64rem;
		}
		.ll-plant {
			right: 0.1rem;
			transform: scale(0.82);
			transform-origin: bottom right;
		}
		.ll-flower {
			width: 0.6rem;
			height: 0.6rem;
			bottom: 0.25rem;
		}

		/* C mobile */
		.sc-stage {
			min-height: 29.5rem;
			padding: 0.55rem 0.45rem 0.65rem;
		}
		.sc-window {
			left: 0.55rem;
			top: 0.65rem;
			width: 4.1rem;
			height: 3.5rem;
			border-width: 0.26rem;
		}
		.sc-shelf {
			right: 0.55rem;
			top: 4.25rem;
			width: 5.6rem;
			height: 0.38rem;
		}
		.sc-plant {
			right: 1.05rem;
			top: 2.2rem;
			transform: scale(0.82);
			transform-origin: bottom right;
		}
		.sc-bunting {
			top: 0.2rem;
		}
		.sc-bunting i {
			width: 0.48rem;
			height: 0.52rem;
		}
		.sc-lamp {
			left: 56%;
			transform: scale(0.82);
			transform-origin: top left;
		}
		.sc-cloth {
			top: 5.05rem;
		}
		.sc-play {
			flex-direction: column;
			align-items: center;
			gap: 0.5rem;
			margin-top: 4.75rem;
		}
		.sc-order {
			flex: none;
			width: 100%;
			max-width: 16.5rem;
			padding: 0.4rem 0.45rem 0.45rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.sc-order-label {
			font-size: 0.52rem;
		}
		.sc-order-fruits {
			max-width: 11.8rem;
			min-height: 2.2rem;
			gap: 0.08rem;
			margin: 0.08rem auto 0.16rem;
		}
		.sc-order-fruit {
			width: 1.8rem;
			height: 1.8rem;
		}
		.sc-order-minus {
			font-size: 0.98rem;
			padding: 0.02rem 0.38rem;
		}
		.sc-order-q {
			width: 1.75rem;
			height: 1.75rem;
			font-size: 1rem;
		}
		.sc-order-stamp {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
			right: -0.45rem;
			top: -0.5rem;
		}
		.sc-card {
			flex: none;
			width: 100%;
			max-width: 16rem;
			gap: 0.36rem;
			padding: 0.4rem;
			border-width: 2.5px;
			border-radius: 0.9rem;
		}
		.sc-tile {
			border-width: 2px;
			border-radius: 0.6rem;
			font-size: 1.45rem;
		}
		.sc-star {
			right: 0.2rem;
			bottom: 0.1rem;
			font-size: 1rem;
		}
		.sc-desk {
			gap: 0.65rem;
			margin-top: 0.55rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher,
		.proto-switcher-arrow,
		.proto-banner,
		.proto-tray,
		.proto-state,
		.bs-ghost,
		.proto-shell :global(*),
		.proto-shell :global(*)::before,
		.proto-shell :global(*)::after,
		.bs-ghost :global(*),
		.bs-ghost :global(*)::before,
		.bs-ghost :global(*)::after {
			animation: none !important;
			transition: none !important;
			scroll-behavior: auto !important;
		}

		.bs-burst,
		.ll-burst,
		.sc-burst {
			display: none;
		}

		.bs-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
