<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — How many more redesign, round 2 (iterations).
	 * Three interaction + sticker/UI iterations of the round-1 pick "A Picnic pair-up"
	 * over the same four demo boards, using the shared realistic fruit.* stickers and the
	 * shared realistic bunny face.happy in all three scenes:
	 *   A Golden afternoon picnic (gp-) — on-plate honey pairs with rings + ✓ badges; leftovers glow.
	 *   B Bunny's garden tea party (tp-)  — buddy pair cards fly into a central "Paired treats" tray.
	 *   C Moonlit lantern picnic (lp-)    — drag OR tap fruit to pair under the lanterns.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_ITERATIONS,
		TOTAL_DEMO_BOARDS,
		biggerCount,
		biggerSide,
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		moreSentence,
		smallerCount,
		type PrototypeIterationKey
	} from '#lib/how-many-more-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const GP_BUSY_MS = 120;
	const TP_BUSY_MS = 260;
	const TP_FLIGHT_MS = 240;
	const LP_BUSY_MS = 160;
	const LP_DRAG_THRESHOLD = 7;
	const LP_DROP_MS = 180;
	const SIDES = ['left', 'right'] as const;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const PREFIX: Record<PrototypeIterationKey, string> = { A: 'gp', B: 'tp', C: 'lp' };
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];

	type Feedback = 'correct' | 'wrong' | null;
	type Side = 'left' | 'right';
	interface LpDrag {
		pointerId: number;
		index: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		dragging: boolean;
		over: boolean;
	}

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const prefix = $derived(PREFIX[iteration]);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/how-many-more', { locale }));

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

	// ── Shared board state ───────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<Feedback>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const smallCount = $derived(smallerCount(current));
	const bigCount = $derived(biggerCount(current));
	const currentBigSide = $derived(biggerSide(current));

	// ── A — Golden afternoon picnic (on-plate honey pairs) ───────────────────
	let gpMatchedBig = $state<number[]>([]);
	let gpBusy = $state(false);
	const gpPaired = $derived(gpMatchedBig.length);
	const gpLeft = $derived(bigCount - gpPaired);
	const gpPhase = $derived<'match' | 'answer'>(gpPaired >= smallCount ? 'answer' : 'match');

	// ── B — Bunny's garden tea party (pair cards fly to the tea tray) ────────
	let tpTaken = $state<number[]>([]);
	let tpBusy = $state(false);
	let tpFlying = $state<number | null>(null);
	const tpPaired = $derived(tpTaken.length);
	const tpLeft = $derived(bigCount - tpPaired);
	const tpPhase = $derived<'match' | 'answer'>(tpPaired >= smallCount ? 'answer' : 'match');
	const tpCards = $derived(range(tpPaired));

	// ── C — Moonlit lantern picnic (drag OR tap pairs under the lanterns) ────
	let lpMatchedBig = $state<number[]>([]);
	let lpBusy = $state(false);
	let lpDrag = $state<LpDrag | null>(null);
	let lpCancelGhost = $state<{ x: number; y: number } | null>(null);
	let lpSuppressUntil = 0;
	let lpGhostToken = 0;
	const lpPaired = $derived(lpMatchedBig.length);
	const lpLeft = $derived(bigCount - lpPaired);
	const lpPhase = $derived<'match' | 'answer'>(lpPaired >= smallCount ? 'answer' : 'match');
	const lpDraggingNow = $derived(lpDrag?.dragging ?? false);
	const lpHotNow = $derived(lpDrag?.dragging && lpDrag.over ? true : false);

	const phase = $derived(iteration === 'A' ? gpPhase : iteration === 'B' ? tpPhase : lpPhase);
	const tilesAwake = $derived(phase === 'answer');

	const helper = $derived.by(() => {
		if (feedback === 'correct') return moreSentence(current);
		if (feedback === 'wrong') return active.helperWrong;
		if (phase === 'answer') return active.helperAnswer;
		const paired = iteration === 'A' ? gpPaired : iteration === 'B' ? tpPaired : lpPaired;
		if (paired > 0) return active.helperPaired;
		return active.helperInitial;
	});

	function resetVariant(): void {
		gpMatchedBig = [];
		gpBusy = false;
		tpTaken = [];
		tpBusy = false;
		tpFlying = null;
		lpMatchedBig = [];
		lpBusy = false;
		lpGhostToken += 1;
		lpDrag = null;
		lpCancelGhost = null;
		lpSuppressUntil = 0;
	}

	function startActive(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
		resetVariant();
	}

	// ── A pairing ────────────────────────────────────────────────────────────
	function gpTap(side: Side, index: number): void {
		if (!alive || done || feedback !== null || gpPhase !== 'match' || gpBusy) return;
		if (side !== currentBigSide || gpMatchedBig.includes(index)) return;
		gpMatchedBig = [...gpMatchedBig, index];
		gpBusy = true;
		timers.later(GP_BUSY_MS, () => {
			if (!alive) return;
			gpBusy = false;
		});
	}

	// ── B pairing + buddy pair card flight ───────────────────────────────────
	function tpTap(side: Side, index: number): void {
		if (!alive || done || feedback !== null || tpPhase !== 'match' || tpBusy) return;
		if (side !== currentBigSide || tpTaken.includes(index)) return;
		const cardIndex = tpTaken.length;
		tpTaken = [...tpTaken, index];
		tpBusy = true;
		tpFlying = cardIndex;
		timers.later(TP_FLIGHT_MS, () => {
			if (!alive) return;
			tpFlying = null;
		});
		timers.later(TP_BUSY_MS, () => {
			if (!alive) return;
			tpBusy = false;
		});
	}

	// ── C pairing: drag OR tap ───────────────────────────────────────────────
	function lpCanPair(): boolean {
		return alive && !done && feedback === null && lpPhase === 'match' && !lpBusy;
	}

	function lpOverSmaller(x: number, y: number): boolean {
		if (typeof document === 'undefined') return false;
		const el = document.querySelector('.lp-stage .lp-plate.smaller');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		const pad = 10;
		return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
	}

	function lpPair(index: number): void {
		if (!lpCanPair()) return;
		lpMatchedBig = [...lpMatchedBig, index];
		lpBusy = true;
		timers.later(LP_BUSY_MS, () => {
			if (!alive) return;
			lpBusy = false;
		});
	}

	function lpTap(side: Side, index: number): void {
		if (typeof performance !== 'undefined' && performance.now() < lpSuppressUntil) return;
		if (!lpCanPair()) return;
		if (side !== currentBigSide || lpMatchedBig.includes(index)) return;
		lpPair(index);
	}

	function lpPointerDown(event: PointerEvent, side: Side, index: number): void {
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		lpCancelGhost = null;
		if (!lpCanPair()) return;
		if (side !== currentBigSide || lpMatchedBig.includes(index)) return;
		lpDrag = {
			pointerId: event.pointerId,
			index,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			dragging: false,
			over: false
		};
	}

	function onLpPointerMove(event: PointerEvent): void {
		const d = lpDrag;
		if (!d || event.pointerId !== d.pointerId) return;
		const moved =
			d.dragging ||
			Math.hypot(event.clientX - d.startX, event.clientY - d.startY) >= LP_DRAG_THRESHOLD;
		if (!moved) return;
		lpDrag = {
			...d,
			x: event.clientX,
			y: event.clientY,
			dragging: true,
			over: lpOverSmaller(event.clientX, event.clientY)
		};
	}

	function lpCancelCalm(x: number, y: number): void {
		lpCancelGhost = { x, y };
		const token = ++lpGhostToken;
		timers.later(LP_DROP_MS, () => {
			if (!alive || token !== lpGhostToken) return;
			lpCancelGhost = null;
		});
	}

	function onLpPointerUp(event: PointerEvent): void {
		const d = lpDrag;
		if (!d || event.pointerId !== d.pointerId) return;
		if (!d.dragging) {
			// A plain tap: the button's click handler pairs it (click fires right after pointerup).
			lpDrag = null;
			return;
		}
		lpDrag = null;
		lpSuppressUntil = performance.now() + 160;
		if (lpOverSmaller(event.clientX, event.clientY) && lpCanPair() && d.index >= 0) {
			lpPair(d.index);
		} else {
			// Calm drop-away: the ghost settles 8 px and fades — no penalty, no miss.
			lpCancelCalm(event.clientX, event.clientY);
		}
	}

	function onLpPointerCancel(event: PointerEvent): void {
		const d = lpDrag;
		if (!d || event.pointerId !== d.pointerId) return;
		lpDrag = null;
	}

	function lpIsDragging(side: Side, index: number): boolean {
		return !!lpDrag && lpDrag.dragging && side === currentBigSide && lpDrag.index === index;
	}

	// ── Answer tiles, hold, lock ─────────────────────────────────────────────
	function pick(value: number): void {
		if (!alive || done || feedback !== null || !tilesAwake) return;
		const b = board;
		const c = current;
		if (value === c.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			timers.later(ADVANCE_MS, () => {
				if (!alive) return;
				pips = pips.map((filled, i) => (i === b ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				lpDrag = null;
				lpCancelGhost = null;
				if (b + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board = b + 1;
					resetVariant();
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

	// ── Switcher ─────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) {
			timers.clear();
			iteration = key;
			startActive();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = ITERATION_ORDER.indexOf(iteration);
		const next = ITERATION_ORDER[(index + delta + ITERATION_ORDER.length) % ITERATION_ORDER.length];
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
		const lo = Math.min(c.left, c.right);
		const hi = Math.max(c.left, c.right);
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done
				? '—'
				: feedback === 'correct'
					? `${hi} − ${lo} = ${c.answer}`
					: `${hi} − ${lo} = ?`,
			progress: done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: feedback === 'correct'
					? `Picked ${right} ✓`
					: feedback === 'wrong'
						? `Picked ${wrong} · not how many more`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet answerTiles()}
	<div class="hm-tiles-wrap">
		<div class="hm-tiles" role="group" aria-label="How many more?">
			{#each current.options as value (value)}
				<button
					class="hm-tile {prefix}-tile"
					class:awake={tilesAwake}
					class:good={feedback === 'correct' && right === value}
					class:wrong={feedback === 'wrong' && wrong === value}
					type="button"
					data-answer={value}
					disabled={!tilesAwake || feedback !== null || done}
					aria-label={`${value}`}
					onclick={() => pick(value)}
				>
					{value}
				</button>
			{/each}
		</div>
		{#if feedback === 'correct'}
			<span class="hm-burst {prefix}-burst" aria-hidden="true">
				{#each SPARKS as spark, index (index)}
					<i
						class="hm-spark {prefix}-spark"
						style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
					></i>
				{/each}
			</span>
		{/if}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — How many more redesign round 2 (picnic pair-up iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>How many more — picnic pair-up iterations</h1>
		<p>
			Learning goal: <strong>{m.howmore_desc()}</strong> The existing game is kind
			<code>choice</code>
			with two fruit piles and numeric answer tiles: prompt <code>howmore_prompt</code>
			({m.howmore_prompt()}) and hint <code>howmore_hint</code> ({m.howmore_hint()}). Round 1
			prototyped three mechanics; the pick was <strong>A Picnic pair-up</strong>. This round applies
			that chosen mechanic to three interaction + sticker/UI iterations over the same four demo
			boards that mirror the level ladder — Board 1 Level 1 / apple / left 3, right 2 → 1 more
			(options 1, 2), Board 2 Level 4 / banana / left 3, right 5 → 2 more (options 3, 2, 1), Board 3
			Level 7 / lemon / left 8, right 5 → 3 more (options 2, 3, 4, 1), Board 4 Level 10 / watermelon
			/ left 9, right 4 → 5 more (options 4, 5, 3, 2). In all three, two plates hold the two
			realistic fruit piles; tap unmatched fruit on the bigger plate (whichever side it is) to pair
			it one-for-one with the next unmatched fruit on the smaller plate; when every smaller-plate
			fruit is paired, the leftover fruit on the bigger plate glow and the number tiles wake — tap
			how many are left over.
			<strong>A Golden afternoon picnic</strong>
			— a warm golden afternoon with a pulsing sun and soft rays, drifting clouds, golden hills, grass,
			a red gingham blanket, a wicker hamper, lemonade jar and picnic spread, swaying flowers, two butterflies
			and the shared bunny <code>face.happy</code> peeking near the hamper: paired fruit stay on
			their plates with honey pairing rings and little ✓ badges, the leftovers pulse honey halos and
			gently wiggle when the tiles wake, and a right answer turns rings and leftovers green with 6
			sparks and a bunny hop.
			<strong>B Bunny's garden tea party</strong>
			— a sunny garden tea table with sky, sun, clouds, hills, grass and flowers, a teal-and-cream floral
			tablecloth, teapot, two teacups, a cake stand with treats and the shared bunny
			<code>face.happy</code> as host wearing a bow: tapping an unmatched bigger-plate fruit sends
			it and the next unmatched smaller fruit as a honey buddy pair card flying into a central
			wooden
			<code>Paired treats</code> tea tray, so the plated fruit shrink away (the smaller plate
			empties) and only the leftover bigger-plate fruit stay with honey halos — a right answer makes
			the pair cards glow and hops the host.
			<strong>C Moonlit lantern picnic</strong>
			— a deep indigo-violet dusk picnic under 10 twinkling stars, a glowing crescent moon, soft clouds,
			dark hills and grass, an indigo gingham blanket, a wicker hamper, a sagging string of 5 glowing
			lanterns, 4 drifting fireflies, 2 night moths and the shared bunny <code>face.happy</code>
			with a cozy scarf: drag a bigger-plate fruit with a ghost under your pointer (the smaller plate
			glows honey-hot on hover; dropping away cancels calmly with no penalty) or simply tap it, and paired
			fruit stay on their plates with glowing moon-honey rings and tiny star badges while the leftovers
			glow like little lanterns — a right answer lights rings and leftovers green-gold and gathers the
			fireflies around the leftovers. Uses only the 10 shared realistic <code>fruit.*</code>
			stickers via <code>FruitArt</code> and the shared realistic bunny <code>face.happy</code> in
			all three iterations (no new art keys or messages; all 10 shared fruits in the tray). Wrong
			choices always show coral + <code>tryAgain</code> “Try again!” with a 900 ms lock (no fail
			state, misses counted); right choices give 6 sparkles, <code>correctTap</code> “Yes!”, the green
			helper “bigger is answer more than smaller!”, a filled honey pip and advance after a 1040 ms hold;
			done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="How many more picnic pair-up iterations">
		{#each PROTOTYPE_ITERATIONS as item (item.key)}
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
				<div class="proto-done" data-phase="done" data-board={TOTAL_DEMO_BOARDS}>
					<Confetti />
					<div class="hm-win-art {prefix}-win-art" aria-hidden="true">
						<span class="hm-win-cue"><FruitArt fruit="apple" /></span>
						<span class="hm-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="hm-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn play-again" type="button" onclick={startActive}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
				</p>
				<h2 class="proto-title hm-prompt">{m.howmore_prompt()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p
					class="hm-helper helper {prefix}-helper"
					class:good={feedback === 'correct'}
					aria-live="polite"
				>
					{helper}
				</p>
				<div class="hm-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="hm-pip {prefix}-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="hm-stage gp-stage"
						data-board={board + 1}
						data-phase={gpPhase}
						data-feedback={feedback ?? ''}
						data-big-side={currentBigSide}
						data-paired={gpPaired}
						data-needed={smallCount}
						data-left={gpLeft}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="gp-sky" aria-hidden="true"></span>
						<span class="gp-soft-rays" aria-hidden="true"></span>
						<span class="gp-sun" aria-hidden="true">
							<i class="gp-sun-core"></i>
							<i class="gp-rays"></i>
						</span>
						<span class="gp-cloud c1" aria-hidden="true"></span>
						<span class="gp-cloud c2" aria-hidden="true"></span>
						<span class="gp-cloud c3" aria-hidden="true"></span>
						<span class="gp-hill h1" aria-hidden="true"></span>
						<span class="gp-hill h2" aria-hidden="true"></span>
						<span class="gp-grass" aria-hidden="true"></span>
						<span class="gp-blanket" aria-hidden="true"></span>
						<span class="gp-flower f1" aria-hidden="true"></span>
						<span class="gp-flower f2" aria-hidden="true"></span>
						<span class="gp-flower f3" aria-hidden="true"></span>
						<span class="gp-flower f4" aria-hidden="true"></span>
						<span class="gp-butterfly bf1" aria-hidden="true"></span>
						<span class="gp-butterfly bf2" aria-hidden="true"></span>

						<span class="gp-hamper" aria-hidden="true">
							<i class="gp-hamper-handle"></i>
							<i class="gp-hamper-lid"></i>
							<i class="gp-hamper-body"></i>
						</span>
						<span class="gp-lemonade" aria-hidden="true">
							<i class="gp-lemonade-straw"></i>
							<i class="gp-lemonade-lid"></i>
							<i class="gp-lemonade-jar"></i>
							<i class="gp-lemonade-slice"></i>
						</span>
						<span class="gp-spread" aria-hidden="true">
							<i class="gp-spread-plate"></i>
							<i class="gp-spread-tart"></i>
							<i class="gp-spread-berry"></i>
						</span>
						<div
							class="gp-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label="Bunny picnic guest" />
						</div>

						<div class="gp-plates">
							{#each SIDES as side (side)}
								{@const count = side === 'left' ? current.left : current.right}
								{@const isBig = side === currentBigSide}
								<div
									class="gp-plate"
									class:bigger={isBig}
									class:smaller={!isBig}
									data-plate={side}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} plate of ${current.fruit}`}
								>
									<span class="gp-plate-rim" aria-hidden="true"></span>
									<div class="hm-fruits">
										{#each range(count) as i (i)}
											{@const matched = isBig ? gpMatchedBig.includes(i) : i < gpPaired}
											{@const leftover = isBig && gpPhase === 'answer' && !matched}
											<button
												type="button"
												class="gp-fruit"
												class:matched
												class:leftover
												class:good={feedback === 'correct' && (matched || leftover)}
												data-fruit={current.fruit}
												data-index={i}
												data-matched={matched ? 'true' : 'false'}
												aria-label={matched
													? `Paired ${current.fruit}`
													: isBig
														? `Pair a ${current.fruit} on the bigger plate`
														: `${current.fruit} on the smaller plate`}
												onclick={() => gpTap(side, i)}
											>
												<FruitArt fruit={current.fruit} {i} />
												{#if matched}
													<span class="gp-ring" aria-hidden="true"></span>
													<span class="gp-check" aria-hidden="true">✓</span>
												{/if}
												{#if leftover}
													<span class="gp-halo" aria-hidden="true"></span>
												{/if}
											</button>
										{/each}
									</div>
								</div>
							{/each}
						</div>

						{@render answerTiles()}
					</div>
				{:else if iteration === 'B'}
					<div
						class="hm-stage tp-stage"
						data-board={board + 1}
						data-phase={tpPhase}
						data-feedback={feedback ?? ''}
						data-big-side={currentBigSide}
						data-paired={tpPaired}
						data-needed={smallCount}
						data-left={tpLeft}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="tp-scene" aria-hidden="true">
							<span class="tp-sky"></span>
							<span class="tp-sun"></span>
							<span class="tp-cloud c1"></span>
							<span class="tp-cloud c2"></span>
							<span class="tp-hill h1"></span>
							<span class="tp-hill h2"></span>
							<span class="tp-grass"></span>
							<span class="tp-butterfly bf1"></span>
						</span>
						<span class="tp-cloth" aria-hidden="true"></span>
						<span class="tp-flower f1" aria-hidden="true"></span>
						<span class="tp-flower f2" aria-hidden="true"></span>
						<span class="tp-flower f3" aria-hidden="true"></span>

						<div
							class="tp-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<span class="tp-bow" aria-hidden="true"><i></i><i></i><b></b></span>
							<BunnyFace emotion="happy" label="Bunny tea party host" />
						</div>

						<span class="tp-teapot" aria-hidden="true">
							<i class="tp-teapot-lid"></i>
							<i class="tp-teapot-spout"></i>
							<i class="tp-teapot-handle"></i>
							<i class="tp-teapot-body"></i>
							<i class="tp-steam s1"></i>
							<i class="tp-steam s2"></i>
						</span>
						<span class="tp-teacup c1" aria-hidden="true">
							<i class="tp-cup-body"></i>
							<i class="tp-cup-handle"></i>
							<i class="tp-cup-saucer"></i>
						</span>
						<span class="tp-teacup c2" aria-hidden="true">
							<i class="tp-cup-body"></i>
							<i class="tp-cup-handle"></i>
							<i class="tp-cup-saucer"></i>
						</span>
						<span class="tp-cake" aria-hidden="true">
							<i class="tp-cake-tier t1"></i>
							<i class="tp-cake-tier t2"></i>
							<i class="tp-cake-berry b1"></i>
							<i class="tp-cake-berry b2"></i>
							<i class="tp-cake-berry b3"></i>
							<i class="tp-cake-stand"></i>
							<i class="tp-cake-foot"></i>
						</span>

						<div class="tp-plates">
							{#each SIDES as side (side)}
								{@const original = side === 'left' ? current.left : current.right}
								{@const isBig = side === currentBigSide}
								{@const remaining = isBig
									? range(original).filter((i) => !tpTaken.includes(i))
									: range(original).filter((i) => i >= tpPaired)}
								<div
									class="tp-plate"
									class:bigger={isBig}
									class:smaller={!isBig}
									class:empty={remaining.length === 0}
									data-plate={side}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} plate with ${remaining.length} ${current.fruit}`}
								>
									<span class="tp-plate-rim" aria-hidden="true"></span>
									<div class="hm-fruits">
										{#each remaining as i (i)}
											{@const leftover = isBig && tpPhase === 'answer'}
											<button
												type="button"
												class="tp-fruit"
												class:leftover
												class:good={feedback === 'correct' && leftover}
												data-fruit={current.fruit}
												data-index={i}
												data-side={side}
												data-matched="false"
												aria-label={isBig
													? leftover
														? `Leftover ${current.fruit} on the bigger plate`
														: `Send a ${current.fruit} to the tea tray as a buddy pair card`
													: `${current.fruit} waiting on the smaller plate`}
												onclick={() => tpTap(side, i)}
											>
												<FruitArt fruit={current.fruit} {i} />
												{#if leftover}
													<span class="tp-halo" aria-hidden="true"></span>
												{/if}
											</button>
										{/each}
										{#if remaining.length === 0}
											<span class="tp-plate-empty" aria-hidden="true">all paired</span>
										{/if}
									</div>
								</div>
							{/each}
						</div>

						<div
							class="tp-pair-tray"
							class:has-cards={tpPaired > 0}
							class:good={feedback === 'correct'}
							data-pair-tray
							role="group"
							aria-label={`Paired treats tray with ${tpPaired} pair cards`}
						>
							<span class="tp-tray-label" aria-hidden="true">Paired treats</span>
							<span class="tp-tray-cards" aria-hidden="true">
								{#if tpCards.length === 0}
									<i class="tp-tray-empty"></i>
								{/if}
								{#each tpCards as pi (pi)}
									<span
										class="tp-pair-card"
										class:flying={tpFlying === pi}
										class:good={feedback === 'correct'}
										data-pair-card={pi}
									>
										<span class="tp-card-fruit"><FruitArt fruit={current.fruit} i={pi} /></span>
										<span class="tp-card-heart">♥</span>
										<span class="tp-card-fruit"><FruitArt fruit={current.fruit} i={pi + 3} /></span>
									</span>
								{/each}
							</span>
						</div>

						{@render answerTiles()}
					</div>
				{:else}
					<div
						class="hm-stage lp-stage"
						class:dragging={lpDraggingNow}
						class:hot={lpHotNow}
						data-board={board + 1}
						data-phase={lpPhase}
						data-feedback={feedback ?? ''}
						data-big-side={currentBigSide}
						data-dragging={lpDraggingNow ? 'true' : 'false'}
						data-paired={lpPaired}
						data-needed={smallCount}
						data-left={lpLeft}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="lp-sky" aria-hidden="true"></span>
						<span class="lp-horizon" aria-hidden="true"></span>
						{#each range(10) as si (si)}
							<span class={`lp-star s${si + 1}`} aria-hidden="true"></span>
						{/each}
						<span class="lp-moon" aria-hidden="true">
							<i class="lp-moon-glow"></i>
							<i class="lp-moon-core"></i>
						</span>
						<span class="lp-cloud c1" aria-hidden="true"></span>
						<span class="lp-cloud c2" aria-hidden="true"></span>
						<span class="lp-cloud c3" aria-hidden="true"></span>
						<span class="lp-string" aria-hidden="true">
							<svg
								class="lp-wire"
								viewBox="0 0 300 64"
								preserveAspectRatio="none"
								focusable="false"
							>
								<path d="M0 4 Q150 78 300 4" fill="none" stroke="#2a2140" stroke-width="2" />
							</svg>
							{#each range(5) as li (li)}
								<i class={`lp-lantern l${li + 1}`}>
									<b class="lp-lantern-cap"></b>
									<b class="lp-lantern-glow"></b>
									<b class="lp-lantern-core"></b>
								</i>
							{/each}
						</span>
						<span class="lp-hill h1" aria-hidden="true"></span>
						<span class="lp-hill h2" aria-hidden="true"></span>
						<span class="lp-grass" aria-hidden="true"></span>
						<span class="lp-blanket" aria-hidden="true"></span>
						<span class="lp-flower f1" aria-hidden="true"></span>
						<span class="lp-flower f2" aria-hidden="true"></span>
						<span class="lp-flower f3" aria-hidden="true"></span>
						<span class="lp-flower f4" aria-hidden="true"></span>
						<span class="lp-moth m1" aria-hidden="true"></span>
						<span class="lp-moth m2" aria-hidden="true"></span>
						<span
							class="lp-fireflies"
							class:gather={feedback === 'correct'}
							data-gather={feedback === 'correct' ? 'true' : 'false'}
							aria-hidden="true"
						>
							{#each range(4) as fi (fi)}
								<i class={`lp-firefly q${fi + 1}`}></i>
							{/each}
						</span>

						<span class="lp-hamper" aria-hidden="true">
							<i class="lp-hamper-handle"></i>
							<i class="lp-hamper-lid"></i>
							<i class="lp-hamper-body"></i>
						</span>
						<div
							class="lp-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<span class="lp-scarf" aria-hidden="true"><i></i></span>
							<BunnyFace emotion="happy" label="Bunny under the lanterns" />
						</div>

						<div class="lp-plates">
							{#each SIDES as side (side)}
								{@const count = side === 'left' ? current.left : current.right}
								{@const isBig = side === currentBigSide}
								<div
									class="lp-plate"
									class:bigger={isBig}
									class:smaller={!isBig}
									class:hot={!isBig && lpHotNow}
									data-plate={side}
									data-hot={!isBig && lpHotNow ? 'true' : 'false'}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} plate of ${current.fruit}`}
								>
									<span class="lp-plate-rim" aria-hidden="true"></span>
									<div class="hm-fruits">
										{#each range(count) as i (i)}
											{@const matched = isBig ? lpMatchedBig.includes(i) : i < lpPaired}
											{@const leftover = isBig && lpPhase === 'answer' && !matched}
											<button
												type="button"
												class="lp-fruit"
												class:matched
												class:leftover
												class:good={feedback === 'correct' && (matched || leftover)}
												class:dragging={lpIsDragging(side, i)}
												data-fruit={current.fruit}
												data-index={i}
												data-side={side}
												data-matched={matched ? 'true' : 'false'}
												aria-label={matched
													? `Paired ${current.fruit}`
													: isBig
														? `Drag or tap a ${current.fruit} on the bigger plate to pair it`
														: `${current.fruit} on the smaller plate`}
												onpointerdown={(event) => lpPointerDown(event, side, i)}
												onclick={() => lpTap(side, i)}
											>
												<FruitArt fruit={current.fruit} {i} />
												{#if matched}
													<span class="lp-ring" aria-hidden="true"></span>
													<span class="lp-star-badge" aria-hidden="true">✦</span>
												{/if}
												{#if leftover}
													<span class="lp-halo" aria-hidden="true"></span>
												{/if}
											</button>
										{/each}
									</div>
								</div>
							{/each}
						</div>

						{@render answerTiles()}
					</div>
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
					<dt>{active.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in How many more">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused across all three iterations via
				<code>FruitArt</code>
				and the shared realistic bunny <code>face.happy</code> in all three scenes — no new art keys
				or messages; legacy <code>FruitArt</code> SVG stays as fallback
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

{#if iteration === 'C' && lpDrag?.dragging}
	<div
		class="lp-ghost"
		data-drag-ghost
		style={`left:${lpDrag.x}px; top:${lpDrag.y}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={current.fruit} i={lpDrag.index} />
	</div>
{:else if iteration === 'C' && lpCancelGhost}
	<div
		class="lp-ghost cancel"
		data-drag-ghost-cancel
		style={`left:${lpCancelGhost.x}px; top:${lpCancelGhost.y}px;`}
		aria-hidden="true"
	>
		<FruitArt fruit={current.fruit} />
	</div>
{/if}

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onLpPointerMove}
	onpointerup={onLpPointerUp}
	onpointercancel={onLpPointerCancel}
/>

<style>
	/* ── Shell, banner, tabs, state panel ─────────────────────────────────── */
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
		border-color: #2f8f7a;
		background: linear-gradient(135deg, #e6f7f2, #cfeee3);
		box-shadow: 0 0.3rem 0.8rem rgba(47, 143, 122, 0.26);
	}

	.proto-tab[data-tab='C'].active {
		border-color: #5b4bb8;
		background: linear-gradient(135deg, #edeafb, #dad3f5);
		box-shadow: 0 0.3rem 0.8rem rgba(91, 75, 184, 0.28);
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
		background: #2f8f7a;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #5b4bb8;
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

	.hm-helper {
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

	.hm-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.hm-pips {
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

	.hm-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #e0ac3e;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.hm-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.hm-pip.full::before {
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

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.hm-win-art {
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

	.gp-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.tp-win-art {
		background: linear-gradient(135deg, #e8f7f2, #d2eee4);
		border-color: #2f8f7a;
	}

	.lp-win-art {
		background: linear-gradient(135deg, #eceafb, #d8d2f4);
		border-color: #5b4bb8;
	}

	.hm-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hm-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hm-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.hm-win-stars span:nth-child(2) {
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

	/* ── Shared fruit tray ────────────────────────────────────────────────── */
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

	/* ── Shared stage, fruit grid, tiles, sparks ──────────────────────────── */
	.hm-stage {
		--fruit: 46px;
		--fgap: 5px;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: clip;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		box-shadow: inset 0 0.2rem 0.6rem rgba(80, 60, 30, 0.08);
		isolation: isolate;
		user-select: none;
		-webkit-user-select: none;
	}

	.hm-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: var(--fgap);
		width: calc(3 * var(--fruit) + 2 * var(--fgap));
		position: relative;
		z-index: 2;
	}

	.hm-fruits :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hm-tiles-wrap {
		position: relative;
		z-index: 6;
		margin-top: auto;
		padding-top: 0.7rem;
		display: flex;
		justify-content: center;
	}

	.hm-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.65rem;
	}

	.hm-tile {
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 3.8rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff7e6, #ffe9c2);
		color: #5a3a16;
		font: inherit;
		font-size: 1.9rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			0 0.22rem 0 #b07a3a,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.16);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.hm-tile:disabled {
		cursor: default;
		opacity: 0.48;
		filter: grayscale(0.45);
		box-shadow: none;
		transform: translateY(0.12rem);
	}

	.hm-tile.awake:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.hm-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.hm-tile.good,
	.hm-tile.good:disabled {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
		animation: hm-tile-pop 320ms ease;
	}

	.hm-tile.wrong,
	.hm-tile.wrong:disabled {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.2);
		animation: hm-tile-shake 360ms ease;
	}

	.hm-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 7;
	}

	.hm-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3b0 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: hm-spark 620ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes hm-spark {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		28% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	@keyframes hm-tile-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.14) rotate(-2deg);
		}
		100% {
			transform: scale(1);
		}
	}

	@keyframes hm-tile-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-2deg);
		}
		55% {
			transform: translateX(0.26rem) rotate(2deg);
		}
		80% {
			transform: translateX(-0.14rem) rotate(-1deg);
		}
	}

	@keyframes hm-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.8rem) scale(1.06) rotate(-3deg);
		}
		70% {
			transform: translateY(0.1rem) scale(0.98);
		}
	}

	@keyframes hm-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		30% {
			transform: translateX(-0.2rem) rotate(-6deg);
		}
		65% {
			transform: translateX(0.2rem) rotate(6deg);
		}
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
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Pairing + leftover result keyframes (shared names) ───────────────── */
	@keyframes hm-leftover-glow {
		0%,
		100% {
			transform: rotate(0deg) translateY(0) scale(1);
		}
		25% {
			transform: rotate(-4deg) translateY(-2px) scale(1.05);
		}
		50% {
			transform: rotate(3deg) translateY(0) scale(1.02);
		}
		75% {
			transform: rotate(-2deg) translateY(-1px) scale(1.04);
		}
	}

	@keyframes hm-halo-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes hm-good-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.12) rotate(-3deg);
		}
		100% {
			transform: scale(1);
		}
	}

	/* ── Shared fruit button base ─────────────────────────────────────────── */
	.gp-fruit,
	.tp-fruit,
	.lp-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--fruit);
		height: var(--fruit);
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		cursor: pointer;
		box-shadow: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			filter 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-fruit:focus-visible,
	.tp-fruit:focus-visible,
	.lp-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	/* ══════════════════════════════════════════════════════════════════════
	   A — Golden afternoon picnic (gp-)
	   ══════════════════════════════════════════════════════════════════════ */
	.gp-stage {
		min-height: 29rem;
		padding: 5.3rem 0.6rem 0.85rem;
		background: linear-gradient(180deg, #f7d493 0%, #d9e19b 46%, #a8d27b 62%, #7fbd60 100%);
		border-color: #e6c07a;
	}

	.gp-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 46%;
		background: linear-gradient(180deg, #ffcb73 0%, #ffe2a0 52%, #fff1cd 100%);
		z-index: 0;
	}

	.gp-soft-rays {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		opacity: 0.5;
		background: repeating-conic-gradient(
			from 188deg at 89% 9%,
			rgba(255, 247, 214, 0.72) 0deg 5deg,
			rgba(255, 247, 214, 0) 5deg 15deg
		);
	}

	.gp-sun {
		position: absolute;
		top: 0.85rem;
		right: 1.15rem;
		width: 4.5rem;
		height: 4.5rem;
		z-index: 1;
		pointer-events: none;
		animation: gp-sun-pulse 3.8s ease-in-out infinite;
	}

	.gp-sun-core {
		position: absolute;
		inset: 20%;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fffbe2, #ffd257 58%, #f6a92b);
		box-shadow:
			0 0 0.9rem rgba(255, 214, 110, 0.9),
			0 0 2rem rgba(255, 190, 70, 0.5);
	}

	.gp-rays {
		position: absolute;
		inset: -10%;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 244, 200, 0.95) 0deg 8deg,
			transparent 8deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 46%, #000 48% 70%, transparent 72%);
		mask: radial-gradient(circle, transparent 0 46%, #000 48% 70%, transparent 72%);
		animation: gp-rays-spin 28s linear infinite;
	}

	@keyframes gp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes gp-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	.gp-cloud {
		position: absolute;
		height: 1.2rem;
		border-radius: 999px;
		background: rgba(255, 252, 240, 0.94);
		box-shadow: 0 0.16rem 0.35rem rgba(190, 130, 60, 0.14);
		z-index: 1;
		pointer-events: none;
		animation: gp-cloud-drift 24s ease-in-out infinite alternate;
	}

	.gp-cloud::before,
	.gp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.gp-cloud::before {
		left: 16%;
		top: -52%;
		width: 46%;
		height: 110%;
	}

	.gp-cloud::after {
		right: 14%;
		top: -36%;
		width: 36%;
		height: 86%;
	}

	.gp-cloud.c1 {
		left: 7%;
		top: 2.55rem;
		width: 3.7rem;
	}

	.gp-cloud.c2 {
		left: 33%;
		top: 1.25rem;
		width: 2.9rem;
		height: 1rem;
		animation-duration: 31s;
		animation-direction: alternate-reverse;
	}

	.gp-cloud.c3 {
		right: 25%;
		top: 3.05rem;
		width: 2.8rem;
		height: 0.98rem;
		animation-duration: 27s;
	}

	@keyframes gp-cloud-drift {
		from {
			transform: translateX(-1.2rem);
		}
		to {
			transform: translateX(1.5rem);
		}
	}

	.gp-hill {
		position: absolute;
		z-index: 0;
		pointer-events: none;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gp-hill.h1 {
		left: -14%;
		width: 68%;
		top: 33%;
		height: 22%;
		background: linear-gradient(180deg, #f2c675, #dfae5c);
	}

	.gp-hill.h2 {
		right: -12%;
		width: 60%;
		top: 37%;
		height: 20%;
		background: linear-gradient(180deg, #eabb67, #d3a151);
	}

	.gp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36%;
		z-index: 0;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(159, 208, 110, 0) 0%,
			#9fd072 26%,
			#85c462 62%,
			#70b354 100%
		);
	}

	.gp-grass::before {
		content: '';
		position: absolute;
		inset: 24% 0 0 0;
		background-image: repeating-linear-gradient(
			100deg,
			transparent 0 14px,
			rgba(55, 115, 45, 0.15) 14px 15px
		);
		opacity: 0.7;
	}

	.gp-blanket {
		--check: 0.82rem;
		position: absolute;
		left: 3.5%;
		right: 3.5%;
		top: 5.15rem;
		bottom: 5.1rem;
		z-index: 1;
		pointer-events: none;
		border-radius: 1.6rem;
		border: 3px solid rgba(186, 58, 56, 0.5);
		background-color: #f8e6d6;
		background-image:
			repeating-linear-gradient(
				0deg,
				rgba(217, 74, 70, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			),
			repeating-linear-gradient(
				90deg,
				rgba(217, 74, 70, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			);
		background-position: -0.2rem -0.2rem;
		box-shadow: 0 0.4rem 0.8rem rgba(120, 70, 20, 0.18);
		transform: rotate(-0.5deg);
	}

	.gp-flower,
	.tp-flower,
	.lp-flower {
		position: absolute;
		width: 1.35rem;
		height: 1.35rem;
		z-index: 3;
		pointer-events: none;
		transform-origin: 50% 100%;
		background:
			radial-gradient(circle at 50% 50%, var(--flower-core, #ffd05c) 0 20%, transparent 21%),
			radial-gradient(circle at 50% 10%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 90% 50%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 50% 90%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%),
			radial-gradient(circle at 10% 50%, var(--flower-petal, #ff9aa8) 0 24%, transparent 25%);
		animation: gp-flower-sway 3.4s ease-in-out infinite alternate;
	}

	.gp-flower::after,
	.tp-flower::after,
	.lp-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 90%;
		width: 0.15rem;
		height: 1.05rem;
		border-radius: 999px;
		background: var(--flower-stem, #4f9a4a);
		transform: translateX(-50%);
		z-index: -1;
	}

	@keyframes gp-flower-sway {
		from {
			transform: rotate(-6deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	.gp-flower.f1 {
		left: 4rem;
		bottom: 0.45rem;
	}

	.gp-flower.f2 {
		left: 0.55rem;
		bottom: 3.7rem;
		--flower-petal: #fff3c2;
	}

	.gp-flower.f3 {
		right: 0.7rem;
		bottom: 0.5rem;
		--flower-petal: #ffb0c2;
	}

	.gp-flower.f4 {
		right: 2.6rem;
		bottom: 3.5rem;
		--flower-petal: #fff3c2;
	}

	.gp-butterfly,
	.tp-butterfly {
		position: absolute;
		width: 1.35rem;
		height: 1.05rem;
		z-index: 2;
		pointer-events: none;
		animation: gp-butterfly-flutter 7s ease-in-out infinite alternate;
	}

	.gp-butterfly::before,
	.gp-butterfly::after,
	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0.06rem;
		width: 0.62rem;
		height: 0.7rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(135deg, #ffb3c7, #f58fb0);
		animation: gp-wing-flap 0.42s ease-in-out infinite alternate;
	}

	.gp-butterfly::before,
	.tp-butterfly::before {
		left: 0.04rem;
		transform-origin: right center;
	}

	.gp-butterfly::after,
	.tp-butterfly::after {
		right: 0.04rem;
		transform-origin: left center;
		transform: scaleX(-1);
		background: linear-gradient(225deg, #ffb3c7, #f58fb0);
	}

	.gp-butterfly.bf1 {
		left: 17%;
		top: 4.45rem;
	}

	.gp-butterfly.bf2 {
		right: 21%;
		top: 5.6rem;
		animation-delay: -2.6s;
	}

	.gp-butterfly.bf2::before,
	.gp-butterfly.bf2::after {
		background: linear-gradient(135deg, #ffe08a, #f6b23c);
	}

	@keyframes gp-butterfly-flutter {
		0% {
			transform: translate(0, 0) rotate(-8deg);
		}
		35% {
			transform: translate(0.9rem, -0.55rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.4rem, -0.95rem) rotate(-4deg);
		}
		100% {
			transform: translate(0.5rem, -0.2rem) rotate(8deg);
		}
	}

	@keyframes gp-wing-flap {
		from {
			transform: rotateY(0deg);
		}
		to {
			transform: rotateY(62deg);
		}
	}

	.gp-butterfly::before,
	.gp-butterfly::after,
	.tp-butterfly::before,
	.tp-butterfly::after {
		backface-visibility: visible;
	}

	.gp-bunny,
	.tp-bunny,
	.lp-bunny {
		position: absolute;
		z-index: 4;
	}

	.gp-bunny {
		left: 0.9rem;
		bottom: 2.75rem;
		width: 3.1rem;
		height: 3.1rem;
	}

	.gp-bunny :global(svg),
	.tp-bunny :global(svg),
	.lp-bunny :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.gp-bunny.hop,
	.tp-bunny.hop,
	.lp-bunny.hop {
		animation: hm-bunny-hop 620ms ease;
	}

	.gp-bunny.oops,
	.tp-bunny.oops,
	.lp-bunny.oops {
		animation: hm-bunny-oops 420ms ease;
	}

	/* Golden afternoon still-life props (all decorative, pointer-events none) */
	.gp-hamper,
	.lp-hamper {
		position: absolute;
		left: 0.7rem;
		bottom: 0.6rem;
		width: 4rem;
		height: 3.1rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-hamper-handle,
	.lp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 2.2rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 0.28rem solid #a8703a;
		border-bottom: 0;
		border-radius: 1.2rem 1.2rem 0 0;
	}

	.gp-hamper-lid,
	.lp-hamper-lid {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: 0.55rem;
		height: 0.75rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #d7a05e, #b47a3c);
		box-shadow: 0 0.12rem 0 rgba(90, 50, 15, 0.25);
		z-index: 2;
	}

	.gp-hamper-body,
	.lp-hamper-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.2rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.8rem 0.8rem;
		background:
			repeating-linear-gradient(90deg, rgba(90, 50, 15, 0.22) 0 0.1rem, transparent 0.1rem 0.48rem),
			linear-gradient(180deg, #c98f4f, #a86f35);
		box-shadow: inset 0 -0.25rem 0.35rem rgba(80, 45, 10, 0.25);
	}

	.gp-lemonade {
		position: absolute;
		right: 0.75rem;
		bottom: 0.65rem;
		width: 2rem;
		height: 2.95rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-lemonade-straw {
		position: absolute;
		left: 1.16rem;
		top: -0.35rem;
		width: 0.16rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #e4574f;
		transform: rotate(18deg);
	}

	.gp-lemonade-lid {
		position: absolute;
		left: 0.22rem;
		right: 0.22rem;
		top: 0.28rem;
		height: 0.32rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #ffd66e, #e0a03c);
		z-index: 2;
	}

	.gp-lemonade-jar {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0.55rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		border: 2px solid rgba(255, 255, 255, 0.82);
		background: linear-gradient(180deg, rgba(255, 250, 214, 0.9) 0 15%, #ffd95e 15% 100%);
		box-shadow:
			inset 0.2rem 0 0 rgba(255, 255, 255, 0.45),
			0 0.2rem 0.35rem rgba(120, 80, 20, 0.22);
	}

	.gp-lemonade-slice {
		position: absolute;
		left: 0.4rem;
		top: 1.4rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff6c8 0 30%, #ffd04a 32% 72%, #f2b23a 74% 100%);
		border: 1.5px solid #fff1a8;
		z-index: 2;
	}

	.gp-spread {
		position: absolute;
		left: 5.2rem;
		bottom: 0.7rem;
		width: 2.7rem;
		height: 1.55rem;
		z-index: 3;
		pointer-events: none;
	}

	.gp-spread-plate {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.72rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #fffdf7, #e7d9c2);
		border: 1.5px solid #cbb391;
		box-shadow: 0 0.12rem 0.22rem rgba(90, 55, 20, 0.2);
	}

	.gp-spread-tart {
		position: absolute;
		left: 0.36rem;
		bottom: 0.42rem;
		width: 1.1rem;
		height: 0.72rem;
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #f6d27a, #d99b45);
		border: 1.5px solid #b97c32;
	}

	.gp-spread-tart::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.18rem;
		width: 0.56rem;
		height: 0.32rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #e4574f;
	}

	.gp-spread-berry {
		position: absolute;
		right: 0.34rem;
		bottom: 0.5rem;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9aa8, #d63d4e);
		box-shadow: 0.36rem -0.12rem 0 -0.06rem #8a5cc9;
	}

	/* Plates (A + C share geometry) */
	.gp-plates,
	.lp-plates {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 0.9rem;
		width: 100%;
		margin: auto 0;
	}

	.gp-plate,
	.lp-plate {
		position: relative;
		padding: 0.52rem 0.58rem 0.58rem;
		border-radius: 1.5rem;
		border: 4px solid #a96c35;
		background: radial-gradient(circle at 50% 42%, #f8e3bd 0%, #ecc994 68%, #dcae70 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(120, 70, 20, 0.18),
			0 0.32rem 0 rgba(120, 70, 20, 0.28),
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.gp-plate.bigger {
		border-color: #e0a03c;
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(120, 70, 20, 0.16),
			0 0 0 2px rgba(224, 160, 60, 0.28),
			0 0.32rem 0 rgba(160, 100, 30, 0.28),
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.22);
	}

	.gp-plate-rim,
	.tp-plate-rim,
	.lp-plate-rim {
		position: absolute;
		inset: 0.3rem;
		border-radius: 1.12rem;
		border: 2px dashed rgba(160, 105, 50, 0.32);
		pointer-events: none;
	}

	/* A on-plate pairs: honey rings, ✓ badges, leftover glow */
	.gp-fruit.matched {
		cursor: default;
	}

	.gp-ring {
		position: absolute;
		inset: -2px;
		border-radius: 50%;
		border: 2.5px solid #e0a03c;
		box-shadow:
			0 0 0 3px rgba(224, 160, 60, 0.28),
			0 0 0.6rem rgba(245, 166, 35, 0.6);
		pointer-events: none;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.gp-check {
		position: absolute;
		top: -3px;
		right: -3px;
		display: grid;
		place-items: center;
		width: 0.98rem;
		height: 0.98rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #c58a3a;
		color: #7a4a12;
		font-size: 0.6rem;
		font-weight: 900;
		line-height: 1;
		pointer-events: none;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.gp-fruit.leftover {
		cursor: default;
		z-index: 3;
		animation: hm-leftover-glow 1.5s ease-in-out infinite;
	}

	.gp-halo {
		position: absolute;
		inset: -5px;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 110, 0.92),
			rgba(245, 166, 35, 0.3) 60%,
			transparent 74%
		);
		animation: hm-halo-pulse 1.2s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.gp-fruit.leftover :global(svg),
	.gp-fruit.matched :global(svg) {
		position: relative;
		z-index: 1;
	}

	.gp-fruit.good {
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			0 0 0.7rem rgba(111, 191, 115, 0.55);
		animation: hm-good-pop 380ms ease;
	}

	.gp-fruit.good .gp-ring {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.34),
			0 0 0.65rem rgba(111, 191, 115, 0.72);
	}

	.gp-fruit.good .gp-check {
		background: #6fbf73;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.gp-fruit.leftover.good .gp-halo {
		background: radial-gradient(
			circle,
			rgba(167, 224, 139, 0.95),
			rgba(255, 214, 110, 0.36) 60%,
			transparent 74%
		);
	}

	/* ══════════════════════════════════════════════════════════════════════
	   B — Bunny's garden tea party (tp-)
	   ══════════════════════════════════════════════════════════════════════ */
	.tp-stage {
		min-height: 30.5rem;
		padding: 7.15rem 0.6rem 0.85rem;
		background: linear-gradient(180deg, #bfe9ff 0%, #d8f3ff 20%, #b9e3a2 20%, #8ccb70 100%);
		border-color: #b9dfd2;
	}

	.tp-scene {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 6.8rem;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.tp-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #9fdcff 0%, #d4f1ff 58%, #eaf9e4 100%);
	}

	.tp-sun {
		position: absolute;
		top: 0.75rem;
		right: 1.1rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fffbe0, #ffd45c 58%, #f6a92b);
		box-shadow:
			0 0 0.85rem rgba(255, 205, 90, 0.8),
			0 0 1.7rem rgba(255, 190, 70, 0.45);
		z-index: 1;
		animation: tp-sun-pulse 3.8s ease-in-out infinite;
	}

	@keyframes tp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	.tp-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.95);
		box-shadow: 0 0.14rem 0.3rem rgba(90, 150, 180, 0.16);
		z-index: 1;
		animation: tp-cloud-drift 26s ease-in-out infinite alternate;
	}

	.tp-cloud::before,
	.tp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.tp-cloud::before {
		left: 16%;
		top: -52%;
		width: 46%;
		height: 110%;
	}

	.tp-cloud::after {
		right: 14%;
		top: -36%;
		width: 36%;
		height: 86%;
	}

	.tp-cloud.c1 {
		left: 27%;
		top: 1.05rem;
		width: 3.1rem;
	}

	.tp-cloud.c2 {
		left: 47%;
		top: 2.25rem;
		width: 2.3rem;
		height: 0.85rem;
		animation-duration: 32s;
		animation-direction: alternate-reverse;
	}

	@keyframes tp-cloud-drift {
		from {
			transform: translateX(-0.9rem);
		}
		to {
			transform: translateX(1.1rem);
		}
	}

	.tp-hill {
		position: absolute;
		bottom: 0.95rem;
		height: 3.2rem;
		z-index: 0;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.tp-hill.h1 {
		left: -8%;
		width: 62%;
		background: linear-gradient(180deg, #a8dc8f, #84c66e);
	}

	.tp-hill.h2 {
		right: -8%;
		width: 56%;
		height: 2.6rem;
		background: linear-gradient(180deg, #95d27d, #76bb62);
	}

	.tp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.15rem;
		z-index: 1;
		background:
			repeating-linear-gradient(100deg, transparent 0 16px, rgba(40, 100, 45, 0.16) 16px 17px),
			linear-gradient(180deg, #8fd074, #6fb85c);
	}

	.tp-butterfly {
		left: 41%;
		top: 1.15rem;
		z-index: 2;
		width: 1.2rem;
		height: 0.95rem;
		animation-duration: 8s;
	}

	.tp-cloth {
		--tcheck: 0.78rem;
		position: absolute;
		left: 0;
		right: 0;
		top: 6.8rem;
		bottom: 0;
		z-index: 0;
		pointer-events: none;
		border-top: 3px solid #2f8f7a;
		background-color: #effaf5;
		background-image:
			radial-gradient(circle at 50% 50%, rgba(47, 143, 122, 0.62) 0 0.27rem, transparent 0.29rem),
			radial-gradient(circle at 50% 50%, rgba(255, 205, 92, 0.95) 0 0.12rem, transparent 0.14rem),
			repeating-linear-gradient(
				0deg,
				rgba(47, 143, 122, 0.32) 0 var(--tcheck),
				transparent var(--tcheck) calc(var(--tcheck) * 2)
			),
			repeating-linear-gradient(
				90deg,
				rgba(47, 143, 122, 0.32) 0 var(--tcheck),
				transparent var(--tcheck) calc(var(--tcheck) * 2)
			);
		background-size:
			1.9rem 1.9rem,
			1.9rem 1.9rem,
			auto,
			auto;
		background-position:
			0.95rem 0.95rem,
			0 0,
			0 0,
			0 0;
		box-shadow: inset 0 0.45rem 0.5rem -0.3rem rgba(20, 80, 65, 0.25);
	}

	.tp-bunny {
		left: 1.05rem;
		top: 1.95rem;
		width: 3.7rem;
		height: 3.7rem;
		z-index: 4;
	}

	.tp-bow {
		position: absolute;
		top: 0;
		left: 50%;
		width: 1.7rem;
		height: 0.95rem;
		transform: translateX(-50%);
		z-index: 2;
		pointer-events: none;
	}

	.tp-bow i {
		position: absolute;
		top: 0;
		width: 0.78rem;
		height: 0.9rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(135deg, #ff8fa3, #e4576b);
	}

	.tp-bow i:first-child {
		left: 0;
		transform: rotate(-18deg);
	}

	.tp-bow i:last-child {
		right: 0;
		transform: rotate(18deg) scaleX(-1);
	}

	.tp-bow b {
		position: absolute;
		left: 50%;
		top: 0.28rem;
		width: 0.5rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #d98b2b;
		z-index: 1;
	}

	.tp-teapot {
		position: absolute;
		right: 1.05rem;
		top: 3.3rem;
		width: 3.6rem;
		height: 2.95rem;
		z-index: 3;
		pointer-events: none;
	}

	.tp-teapot-body {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 1.05rem;
		height: 1.7rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 34% 62%, rgba(255, 255, 255, 0.75) 0 0.12rem, transparent 0.14rem),
			radial-gradient(circle at 58% 74%, rgba(255, 255, 255, 0.75) 0 0.12rem, transparent 0.14rem),
			radial-gradient(circle at 36% 30%, #7fd3bf, #2f8f7a 72%);
		box-shadow:
			inset -0.25rem -0.3rem 0.4rem rgba(15, 70, 58, 0.28),
			0 0.2rem 0.35rem rgba(20, 70, 60, 0.22);
	}

	.tp-teapot-lid {
		position: absolute;
		left: 1.05rem;
		right: 1.05rem;
		top: 0.72rem;
		height: 0.48rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a7e6d7, #4aa892);
		z-index: 2;
	}

	.tp-teapot-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.44rem;
		height: 0.44rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #c58a3a;
	}

	.tp-teapot-spout {
		position: absolute;
		right: -0.24rem;
		top: 1.25rem;
		width: 1.05rem;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5fbba5, #2f8f7a);
		transform: rotate(-32deg);
		transform-origin: left center;
	}

	.tp-teapot-handle {
		position: absolute;
		left: -0.28rem;
		top: 1.22rem;
		width: 1rem;
		height: 1.25rem;
		border: 0.26rem solid #3c9a84;
		border-right-color: transparent;
		border-radius: 50%;
	}

	.tp-steam {
		position: absolute;
		top: -0.15rem;
		width: 0.2rem;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.92), transparent);
		opacity: 0;
		animation: tp-steam-rise 2.8s ease-in-out infinite;
	}

	.tp-steam.s1 {
		left: 1.42rem;
		animation-delay: 0.2s;
	}

	.tp-steam.s2 {
		left: 1.98rem;
		animation-delay: 1.4s;
	}

	@keyframes tp-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.2rem) scaleX(0.8);
		}
		40% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.6rem) scaleX(1.2);
		}
	}

	.tp-teacup {
		position: absolute;
		width: 1.9rem;
		height: 1.95rem;
		z-index: 3;
		pointer-events: none;
	}

	.tp-teacup.c1 {
		right: 5.15rem;
		top: 4.5rem;
	}

	.tp-teacup.c2 {
		right: 7.3rem;
		top: 4.15rem;
	}

	.tp-cup-body {
		position: absolute;
		left: 0.15rem;
		top: 0.5rem;
		width: 1.25rem;
		height: 0.9rem;
		border-radius: 0.2rem 0.2rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #fffdf7 0 30%, #4aa892 30% 48%, #fffdf7 48% 100%);
		border: 1.5px solid #2f8f7a;
	}

	.tp-cup-handle {
		position: absolute;
		right: 0.02rem;
		top: 0.6rem;
		width: 0.55rem;
		height: 0.62rem;
		border: 2px solid #2f8f7a;
		border-left-color: transparent;
		border-radius: 50%;
	}

	.tp-cup-saucer {
		position: absolute;
		left: 0;
		right: 0.2rem;
		bottom: 0.05rem;
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e9f7f2, #b9e0d3);
		border: 1px solid #2f8f7a;
	}

	.tp-cake {
		position: absolute;
		left: 5.9rem;
		top: 3.15rem;
		width: 3rem;
		height: 3.35rem;
		z-index: 3;
		pointer-events: none;
	}

	.tp-cake-tier {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		border-radius: 0.45rem 0.45rem 0.3rem 0.3rem;
		border: 1.5px solid #d9a25c;
		background: linear-gradient(180deg, #ffe6c2 0 38%, #f5b3c0 38% 62%, #fff3dd 62% 100%);
		box-shadow: 0 0.12rem 0.2rem rgba(120, 70, 20, 0.18);
	}

	.tp-cake-tier.t1 {
		bottom: 0.74rem;
		width: 2.6rem;
		height: 0.95rem;
	}

	.tp-cake-tier.t2 {
		bottom: 1.64rem;
		width: 1.9rem;
		height: 0.85rem;
	}

	.tp-cake-berry {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9aa8, #e4576b);
		z-index: 2;
	}

	.tp-cake-berry.b1 {
		left: 0.75rem;
		bottom: 2.44rem;
	}

	.tp-cake-berry.b2 {
		left: 1.45rem;
		bottom: 2.56rem;
	}

	.tp-cake-berry.b3 {
		right: 0.7rem;
		bottom: 2.44rem;
	}

	.tp-cake-stand {
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		bottom: 0.36rem;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f7e1b8, #c58a3a);
		box-shadow: 0 0.1rem 0.2rem rgba(90, 55, 20, 0.2);
		z-index: 1;
	}

	.tp-cake-stand::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.34rem;
		width: 0.32rem;
		height: 0.62rem;
		transform: translateX(-50%);
		background: linear-gradient(90deg, #c58a3a, #f1cf9a, #c58a3a);
	}

	.tp-cake-foot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.25rem;
		height: 0.3rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #f1cf9a, #c58a3a);
		z-index: 2;
	}

	.tp-flower {
		--flower-petal: #ffffff;
		--flower-core: #ffd05c;
	}

	.tp-flower.f1 {
		left: 0.6rem;
		bottom: 0.45rem;
		width: 1.15rem;
		height: 1.15rem;
	}

	.tp-flower.f2 {
		right: 0.6rem;
		bottom: 0.55rem;
		width: 1.15rem;
		height: 1.15rem;
		--flower-petal: #ffe6a8;
	}

	.tp-flower.f3 {
		right: 0.5rem;
		bottom: 8.9rem;
		width: 1rem;
		height: 1rem;
	}

	/* B plates */
	.tp-plates {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		gap: 0.9rem;
		width: 100%;
		margin: auto 0 0.55rem;
	}

	.tp-plate {
		position: relative;
		padding: 0.5rem 0.58rem 0.56rem;
		border-radius: 1.5rem;
		border: 4px solid #b4773a;
		background: radial-gradient(circle at 50% 42%, #fffaf0 0 52%, #f3e2c4 72%, #e2c79c 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(120, 70, 20, 0.14),
			0 0.32rem 0 rgba(130, 80, 30, 0.26),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.2);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.tp-plate.bigger {
		border-color: #2f8f7a;
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(20, 80, 65, 0.12),
			0 0 0 2px rgba(47, 143, 122, 0.24),
			0 0.32rem 0 rgba(30, 100, 85, 0.28),
			0 0.55rem 0.85rem rgba(90, 55, 20, 0.2);
	}

	.tp-plate.empty {
		background: radial-gradient(circle at 50% 42%, #fbf3e4 0 60%, #eddfc6 100%);
		box-shadow: inset 0 0.2rem 0.4rem rgba(120, 70, 20, 0.1);
	}

	.tp-plate-empty {
		display: block;
		width: 100%;
		padding: 0.85rem 0.3rem;
		text-align: center;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #b08a5a;
	}

	.tp-fruit.leftover {
		cursor: default;
		z-index: 3;
		animation: hm-leftover-glow 1.5s ease-in-out infinite;
	}

	.tp-halo {
		position: absolute;
		inset: -5px;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 110, 0.92),
			rgba(245, 166, 35, 0.3) 60%,
			transparent 74%
		);
		animation: hm-halo-pulse 1.2s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.tp-fruit.leftover :global(svg) {
		position: relative;
		z-index: 1;
	}

	.tp-fruit.good {
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.32),
			0 0 0.7rem rgba(111, 191, 115, 0.55);
		animation: hm-good-pop 380ms ease;
	}

	.tp-fruit.leftover.good .tp-halo {
		background: radial-gradient(
			circle,
			rgba(167, 224, 139, 0.95),
			rgba(255, 214, 110, 0.36) 60%,
			transparent 74%
		);
	}

	/* B central "Paired treats" wooden tea tray with buddy pair cards */
	.tp-pair-tray {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		width: min(100%, 24rem);
		min-height: 3.7rem;
		margin: 0 0 0.1rem;
		padding: 0.68rem 0.6rem 0.44rem;
		border-radius: 1rem;
		border: 3px solid #a96c35;
		background:
			repeating-linear-gradient(90deg, rgba(110, 65, 25, 0.12) 0 2px, transparent 2px 22px),
			linear-gradient(180deg, #d79c5e 0%, #c1854a 55%, #b0743c 100%);
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(255, 234, 200, 0.35),
			inset 0 -0.22rem 0.35rem rgba(90, 50, 15, 0.25),
			0 0.22rem 0 #8f5c2c,
			0 0.4rem 0.6rem rgba(80, 50, 20, 0.2);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tp-pair-tray.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0.4rem rgba(255, 234, 200, 0.35),
			inset 0 -0.22rem 0.35rem rgba(90, 50, 15, 0.25),
			0 0 0 3px rgba(111, 191, 115, 0.3),
			0 0.22rem 0 #5f9a62,
			0 0.4rem 0.6rem rgba(80, 50, 20, 0.16);
	}

	.tp-tray-label {
		position: absolute;
		top: -0.72rem;
		left: 0.8rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #c58a3a;
		color: #7a4a12;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		white-space: nowrap;
		z-index: 2;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 20, 0.18);
		pointer-events: none;
	}

	.tp-tray-cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 2.1rem;
	}

	.tp-tray-empty {
		display: block;
		width: 4.8rem;
		height: 1.35rem;
		border-radius: 999px;
		border: 2px dashed rgba(255, 242, 220, 0.68);
	}

	.tp-pair-card {
		display: inline-flex;
		align-items: center;
		gap: 0.08rem;
		padding: 0.1rem 0.28rem;
		border-radius: 0.62rem;
		background: linear-gradient(180deg, #fff6dd, #ffe2a8);
		border: 2px solid #e0ac3e;
		box-shadow:
			0 0.12rem 0 #c58a3a,
			0 0.2rem 0.3rem rgba(90, 55, 20, 0.18);
	}

	.tp-card-fruit {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
	}

	.tp-card-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-card-heart {
		margin: 0 0.02rem;
		color: #d9534f;
		font-size: 0.62rem;
		line-height: 1;
	}

	.tp-pair-card.flying {
		animation: tp-card-flight 240ms ease-out both;
	}

	@keyframes tp-card-flight {
		0% {
			opacity: 0.15;
			transform: translateY(-4.9rem) scale(0.55) rotate(6deg);
		}
		60% {
			opacity: 1;
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	.tp-pair-card.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f1fbee, #d9f2d2);
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.3),
			0 0 0.6rem rgba(111, 191, 115, 0.5);
		animation: hm-good-pop 380ms ease;
	}

	/* ══════════════════════════════════════════════════════════════════════
	   C — Moonlit lantern picnic (lp-)
	   ══════════════════════════════════════════════════════════════════════ */
	.lp-stage {
		min-height: 29.5rem;
		padding: 5.7rem 0.6rem 0.85rem;
		background: linear-gradient(
			180deg,
			#1d1850 0%,
			#2f2874 34%,
			#3f3784 52%,
			#34457a 68%,
			#283158 100%
		);
		border-color: #5b4bb8;
		box-shadow: inset 0 0.2rem 0.7rem rgba(8, 6, 36, 0.4);
	}

	.lp-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 50%;
		background: linear-gradient(180deg, #16123f 0%, #282168 46%, #563e96 100%);
		z-index: 0;
	}

	.lp-horizon {
		position: absolute;
		left: 0;
		right: 0;
		top: 42%;
		height: 16%;
		z-index: 0;
		pointer-events: none;
		background: radial-gradient(ellipse at 50% 100%, rgba(240, 176, 196, 0.34), transparent 70%);
	}

	.lp-star {
		position: absolute;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.36rem rgba(255, 246, 216, 0.9);
		z-index: 1;
		pointer-events: none;
		animation: lp-star-twinkle 2.8s ease-in-out infinite;
	}

	.lp-star.s3,
	.lp-star.s7 {
		width: 0.34rem;
		height: 0.34rem;
	}

	.lp-star.s1 {
		left: 21%;
		top: 0.55rem;
		animation-delay: -0.3s;
	}

	.lp-star.s2 {
		left: 37%;
		top: 1.15rem;
		animation-delay: -1.2s;
	}

	.lp-star.s3 {
		left: 57%;
		top: 0.5rem;
		animation-delay: -2s;
	}

	.lp-star.s4 {
		left: 71%;
		top: 1.05rem;
		animation-delay: -0.8s;
	}

	.lp-star.s5 {
		left: 12%;
		top: 2.7rem;
		animation-delay: -1.7s;
	}

	.lp-star.s6 {
		left: 33%;
		top: 3.75rem;
		animation-delay: -2.4s;
	}

	.lp-star.s7 {
		left: 65%;
		top: 4.5rem;
		animation-delay: -0.5s;
	}

	.lp-star.s8 {
		left: 78%;
		top: 4.9rem;
		animation-delay: -1.4s;
	}

	.lp-star.s9 {
		left: 5%;
		top: 5.1rem;
		animation-delay: -2.1s;
	}

	.lp-star.s10 {
		left: 92%;
		top: 5.6rem;
		animation-delay: -0.9s;
	}

	@keyframes lp-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.18);
		}
	}

	.lp-moon {
		position: absolute;
		top: 0.9rem;
		right: 15%;
		width: 3.5rem;
		height: 3.5rem;
		z-index: 1;
		pointer-events: none;
		animation: lp-moon-glow 4.2s ease-in-out infinite;
	}

	.lp-moon-glow {
		position: absolute;
		inset: -48%;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 232, 160, 0.42),
			rgba(200, 170, 255, 0.16) 52%,
			transparent 72%
		);
	}

	.lp-moon-core {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 36%, #fffbe6, #ffe38f 70%);
		-webkit-mask: radial-gradient(circle at 66% 42%, transparent 0 56%, #000 57%);
		mask: radial-gradient(circle at 66% 42%, transparent 0 56%, #000 57%);
		filter: drop-shadow(0 0 0.4rem rgba(255, 224, 140, 0.85));
	}

	@keyframes lp-moon-glow {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
	}

	.lp-cloud {
		position: absolute;
		height: 1.1rem;
		border-radius: 999px;
		background: rgba(126, 108, 190, 0.34);
		box-shadow: 0 0 0.8rem rgba(120, 100, 190, 0.18);
		z-index: 1;
		pointer-events: none;
		animation: lp-cloud-drift 30s ease-in-out infinite alternate;
	}

	.lp-cloud::before,
	.lp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.lp-cloud::before {
		left: 16%;
		top: -52%;
		width: 46%;
		height: 110%;
	}

	.lp-cloud::after {
		right: 14%;
		top: -36%;
		width: 36%;
		height: 86%;
	}

	.lp-cloud.c1 {
		left: 6%;
		top: 5.8rem;
		width: 3.2rem;
	}

	.lp-cloud.c2 {
		left: 36%;
		top: 6.7rem;
		width: 2.4rem;
		height: 0.86rem;
		animation-duration: 36s;
		animation-direction: alternate-reverse;
	}

	.lp-cloud.c3 {
		right: 8%;
		top: 7.2rem;
		width: 2.1rem;
		height: 0.78rem;
		animation-duration: 33s;
	}

	@keyframes lp-cloud-drift {
		from {
			transform: translateX(-1rem);
		}
		to {
			transform: translateX(1.2rem);
		}
	}

	.lp-string {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 4.6rem;
		z-index: 2;
		pointer-events: none;
	}

	.lp-wire {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
	}

	.lp-lantern {
		position: absolute;
		display: block;
		width: 1.45rem;
		height: 1.95rem;
		animation: lp-lantern-flicker 2.6s ease-in-out infinite;
	}

	.lp-lantern.l1 {
		left: 7%;
		top: 0.85rem;
	}

	.lp-lantern.l2 {
		left: 27%;
		top: 2.2rem;
		animation-delay: -0.7s;
	}

	.lp-lantern.l3 {
		left: 50%;
		top: 2.78rem;
		margin-left: -0.725rem;
		animation-delay: -1.4s;
	}

	.lp-lantern.l4 {
		right: 27%;
		top: 2.2rem;
		animation-delay: -1.9s;
	}

	.lp-lantern.l5 {
		right: 7%;
		top: 0.85rem;
		animation-delay: -0.4s;
	}

	.lp-lantern-cap {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.62rem;
		height: 0.26rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0 0;
		background: #241c3e;
		z-index: 2;
	}

	.lp-lantern-glow {
		position: absolute;
		left: -0.8rem;
		right: -0.8rem;
		top: -0.4rem;
		bottom: -0.7rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 196, 110, 0.55),
			rgba(255, 160, 90, 0.18) 55%,
			transparent 72%
		);
	}

	.lp-lantern-core {
		position: absolute;
		left: 0.14rem;
		right: 0.14rem;
		top: 0.24rem;
		bottom: 0.2rem;
		border-radius: 42% 42% 46% 46%;
		border: 1.5px solid #6b3a3f;
		background: radial-gradient(circle at 38% 34%, #fff3c2, #ffb45c 52%, #f07a4a 100%);
		box-shadow: 0 0 0.55rem rgba(255, 176, 96, 0.85);
	}

	.lp-lantern-core::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.08rem;
		bottom: 0.08rem;
		width: 1.5px;
		transform: translateX(-50%);
		background: rgba(120, 55, 45, 0.4);
	}

	@keyframes lp-lantern-flicker {
		0%,
		100% {
			transform: rotate(-2deg) scale(1);
		}
		50% {
			transform: rotate(2deg) scale(1.045);
		}
	}

	.lp-hill {
		position: absolute;
		z-index: 0;
		pointer-events: none;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.lp-hill.h1 {
		left: -14%;
		width: 68%;
		top: 46%;
		height: 26%;
		background: linear-gradient(180deg, #2f2a66, #221f52);
	}

	.lp-hill.h2 {
		right: -12%;
		width: 60%;
		top: 50%;
		height: 24%;
		background: linear-gradient(180deg, #29255c, #1c1a47);
	}

	.lp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36%;
		z-index: 0;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(40, 42, 88, 0) 0%,
			#2c3464 24%,
			#242c58 62%,
			#1b2244 100%
		);
	}

	.lp-grass::before {
		content: '';
		position: absolute;
		inset: 24% 0 0 0;
		background-image: repeating-linear-gradient(
			100deg,
			transparent 0 14px,
			rgba(150, 162, 255, 0.09) 14px 15px
		);
	}

	.lp-blanket {
		--check: 0.82rem;
		position: absolute;
		left: 3.5%;
		right: 3.5%;
		top: 5.6rem;
		bottom: 5.1rem;
		z-index: 1;
		pointer-events: none;
		border-radius: 1.6rem;
		border: 3px solid rgba(166, 154, 240, 0.42);
		background-color: #d3cdf4;
		background-image:
			repeating-linear-gradient(
				0deg,
				rgba(74, 62, 160, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			),
			repeating-linear-gradient(
				90deg,
				rgba(74, 62, 160, 0.56) 0 var(--check),
				transparent var(--check) calc(var(--check) * 2)
			);
		background-position: -0.2rem -0.2rem;
		box-shadow: 0 0.4rem 0.9rem rgba(4, 4, 28, 0.42);
		transform: rotate(0.5deg);
	}

	.lp-flower {
		--flower-petal: #9287dc;
		--flower-core: #ffe08a;
		--flower-stem: #46508a;
	}

	.lp-flower.f1 {
		left: 4rem;
		bottom: 0.45rem;
	}

	.lp-flower.f2 {
		left: 0.55rem;
		bottom: 3.7rem;
		--flower-petal: #b7aef0;
	}

	.lp-flower.f3 {
		right: 0.7rem;
		bottom: 0.5rem;
		--flower-petal: #8d9bea;
	}

	.lp-flower.f4 {
		right: 2.6rem;
		bottom: 3.5rem;
		--flower-petal: #b7aef0;
	}

	.lp-moth {
		position: absolute;
		width: 1.05rem;
		height: 0.9rem;
		z-index: 3;
		pointer-events: none;
		animation: lp-moth-flutter 6.5s ease-in-out infinite alternate;
	}

	.lp-moth::before,
	.lp-moth::after {
		content: '';
		position: absolute;
		top: 0.05rem;
		width: 0.5rem;
		height: 0.6rem;
		border-radius: 70% 30% 60% 40%;
		background: linear-gradient(135deg, #efe6ff, #b8a6ee);
		animation: gp-wing-flap 0.38s ease-in-out infinite alternate;
	}

	.lp-moth::before {
		left: 0.03rem;
		transform-origin: right center;
	}

	.lp-moth::after {
		right: 0.03rem;
		transform-origin: left center;
		transform: scaleX(-1);
		background: linear-gradient(225deg, #efe6ff, #b8a6ee);
	}

	.lp-moth.m1 {
		left: 15%;
		top: 4.85rem;
	}

	.lp-moth.m2 {
		right: 14%;
		top: 5.35rem;
		animation-delay: -3.1s;
	}

	@keyframes lp-moth-flutter {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		40% {
			transform: translate(0.7rem, -0.5rem) rotate(7deg);
		}
		75% {
			transform: translate(-0.3rem, -0.85rem) rotate(-5deg);
		}
		100% {
			transform: translate(0.4rem, -0.15rem) rotate(6deg);
		}
	}

	.lp-fireflies {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
		transition: transform 320ms ease;
	}

	.lp-fireflies.gather {
		transform: translateX(-21%);
	}

	.lp-stage[data-big-side='right'] .lp-fireflies.gather {
		transform: translateX(21%);
	}

	.lp-firefly {
		position: absolute;
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fffbe0, #ffe27a 55%, #f7b24a);
		box-shadow:
			0 0 0.45rem 0.12rem rgba(255, 226, 122, 0.85),
			0 0 1rem rgba(255, 200, 100, 0.45);
		animation: lp-firefly-drift 5.5s ease-in-out infinite alternate;
		transition:
			left 320ms ease,
			top 320ms ease;
	}

	.lp-firefly.q1 {
		left: 8%;
		top: 44%;
	}

	.lp-firefly.q2 {
		left: 21%;
		top: 61%;
		animation-delay: -1.8s;
	}

	.lp-firefly.q3 {
		left: 79%;
		top: 47%;
		animation-delay: -3.2s;
	}

	.lp-firefly.q4 {
		left: 67%;
		top: 64%;
		animation-delay: -4.4s;
	}

	.lp-fireflies.gather .lp-firefly.q1 {
		left: 38%;
		top: 42%;
	}

	.lp-fireflies.gather .lp-firefly.q2 {
		left: 44%;
		top: 63%;
	}

	.lp-fireflies.gather .lp-firefly.q3 {
		left: 62%;
		top: 43%;
	}

	.lp-fireflies.gather .lp-firefly.q4 {
		left: 56%;
		top: 65%;
	}

	@keyframes lp-firefly-drift {
		0% {
			opacity: 0.5;
			transform: translate(-0.45rem, 0.35rem) scale(0.88);
		}
		100% {
			opacity: 1;
			transform: translate(0.5rem, -0.6rem) scale(1.12);
		}
	}

	.lp-bunny {
		left: 0.85rem;
		bottom: 2.85rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	.lp-scarf {
		position: absolute;
		left: 50%;
		bottom: -0.15rem;
		width: 2.5rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 1.5px solid #9c3530;
		background: repeating-linear-gradient(45deg, #e4574f 0 0.3rem, #ffe0a8 0.3rem 0.6rem);
		box-shadow: 0 0.12rem 0.2rem rgba(8, 5, 36, 0.35);
		z-index: 3;
		pointer-events: none;
	}

	.lp-scarf i {
		position: absolute;
		right: 0.28rem;
		top: 0.44rem;
		width: 0.52rem;
		height: 1.05rem;
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		border: 1.5px solid #9c3530;
		background: repeating-linear-gradient(45deg, #e4574f 0 0.26rem, #ffe0a8 0.26rem 0.52rem);
		transform: rotate(-10deg);
	}

	.lp-hamper-lid {
		filter: brightness(0.72) saturate(0.85);
	}

	.lp-hamper-body {
		filter: brightness(0.72) saturate(0.85);
	}

	.lp-hamper-handle {
		border-color: #7e5a3c;
	}

	/* C plates + moon-honey pairs + draggable fruit */
	.lp-plate {
		border-color: #6a5aa8;
		background: radial-gradient(circle at 50% 42%, #4a4490 0%, #3a3478 68%, #2c2862 100%);
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(8, 6, 35, 0.4),
			0 0.32rem 0 rgba(14, 12, 50, 0.6),
			0 0.55rem 0.9rem rgba(5, 5, 25, 0.45);
	}

	.lp-plate-rim {
		border-color: rgba(200, 190, 255, 0.24);
	}

	.lp-plate.bigger {
		border-color: #ffd66e;
		box-shadow:
			inset 0 0.2rem 0.5rem rgba(8, 6, 35, 0.36),
			0 0 0 2px rgba(255, 214, 110, 0.26),
			0 0 0.9rem rgba(255, 196, 100, 0.3),
			0 0.32rem 0 rgba(14, 12, 50, 0.6),
			0 0.55rem 0.9rem rgba(5, 5, 25, 0.45);
	}

	.lp-plate.hot {
		border-color: #ffb84d;
		box-shadow:
			inset 0 0 0.9rem rgba(255, 190, 90, 0.3),
			0 0 0 3px rgba(255, 190, 90, 0.55),
			0 0 1.25rem rgba(255, 180, 80, 0.68),
			0 0.32rem 0 rgba(120, 70, 25, 0.45);
	}

	.lp-plate.hot .lp-plate-rim {
		border-color: rgba(255, 214, 110, 0.88);
	}

	.lp-fruit {
		touch-action: none;
	}

	.lp-fruit.matched {
		cursor: default;
	}

	.lp-fruit.dragging {
		opacity: 0.32;
		filter: saturate(0.6);
		transform: scale(0.9);
	}

	.lp-ring {
		position: absolute;
		inset: -2px;
		border-radius: 50%;
		border: 2.5px solid #ffd66e;
		box-shadow:
			0 0 0 3px rgba(255, 214, 110, 0.3),
			0 0 0.7rem rgba(255, 205, 110, 0.75);
		pointer-events: none;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.lp-star-badge {
		position: absolute;
		top: -4px;
		right: -4px;
		display: grid;
		place-items: center;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #2b2660;
		border: 1.5px solid #ffd66e;
		color: #ffd66e;
		font-size: 0.58rem;
		line-height: 1;
		pointer-events: none;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.lp-fruit.leftover {
		cursor: default;
		z-index: 3;
		animation: hm-leftover-glow 1.6s ease-in-out infinite;
	}

	.lp-halo {
		position: absolute;
		inset: -5px;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 208, 120, 0.95),
			rgba(255, 160, 90, 0.32) 60%,
			transparent 74%
		);
		animation: hm-halo-pulse 1.25s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.lp-fruit.leftover :global(svg),
	.lp-fruit.matched :global(svg) {
		position: relative;
		z-index: 1;
	}

	.lp-fruit.good {
		box-shadow:
			0 0 0 3px rgba(190, 230, 150, 0.4),
			0 0 0.85rem rgba(200, 235, 150, 0.7);
		animation: hm-good-pop 380ms ease;
	}

	.lp-fruit.good .lp-ring {
		border-color: #b6e08a;
		box-shadow:
			0 0 0 3px rgba(190, 230, 150, 0.36),
			0 0 0.75rem rgba(215, 235, 150, 0.8);
	}

	.lp-fruit.good .lp-star-badge {
		background: #b6e08a;
		border-color: #6fbf73;
		color: #234a2a;
	}

	.lp-fruit.leftover.good .lp-halo {
		background: radial-gradient(
			circle,
			rgba(200, 235, 150, 0.95),
			rgba(255, 224, 140, 0.4) 60%,
			transparent 74%
		);
	}

	/* C drag ghost (fixed under the pointer; calm 8 px drop-away on cancel) */
	.lp-ghost {
		position: fixed;
		z-index: 90;
		width: 3.4rem;
		height: 3.4rem;
		margin-left: -1.7rem;
		margin-top: -1.7rem;
		pointer-events: none;
		filter: drop-shadow(0 0.5rem 0.55rem rgba(8, 6, 36, 0.45))
			drop-shadow(0 0 0.6rem rgba(255, 214, 110, 0.55));
		animation: lp-ghost-lift 160ms ease-out;
		will-change: left, top;
	}

	.lp-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lp-ghost.cancel {
		animation: lp-ghost-drop 180ms ease-out both;
	}

	@keyframes lp-ghost-lift {
		from {
			opacity: 0.65;
			transform: scale(0.84);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes lp-ghost-drop {
		from {
			opacity: 0.78;
			transform: translateY(0) scale(1);
		}
		to {
			opacity: 0;
			transform: translateY(8px) scale(0.82);
		}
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
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 10.2rem;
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
		.cue-art {
			width: 2.6rem;
			height: 2.6rem;
		}
		.hm-stage {
			--fruit: 44px;
			--fgap: 3px;
		}
		.hm-tile {
			width: 3.55rem;
			height: 3.4rem;
			font-size: 1.6rem;
		}
		.hm-tiles {
			gap: 0.5rem;
		}
		.hm-tiles-wrap {
			padding-top: 0.55rem;
		}

		/* A mobile */
		.gp-stage {
			min-height: 27.4rem;
			padding: 4.85rem 0.35rem 0.7rem;
		}
		.gp-sun {
			top: 0.75rem;
			right: 0.8rem;
			width: 2.5rem;
			height: 2.5rem;
		}
		.gp-cloud.c1 {
			left: 6%;
			top: 2.15rem;
			width: 2.5rem;
			height: 0.86rem;
		}
		.gp-cloud.c2 {
			left: 36%;
			top: 1.1rem;
			width: 2rem;
			height: 0.72rem;
		}
		.gp-cloud.c3 {
			right: 28%;
			top: 3.35rem;
			width: 1.9rem;
			height: 0.7rem;
		}
		.gp-blanket {
			--check: 0.6rem;
			left: 2.5%;
			right: 2.5%;
			top: 4.7rem;
			bottom: 5rem;
		}
		.gp-plates,
		.lp-plates {
			gap: 0.4rem;
		}
		.gp-plate,
		.lp-plate,
		.tp-plate {
			padding: 0.3rem 0.34rem 0.34rem;
			border-width: 3px;
			border-radius: 1.15rem;
		}
		.gp-bunny {
			left: 0.45rem;
			bottom: 5.35rem;
			width: 2.4rem;
			height: 2.4rem;
		}
		.gp-hamper {
			left: 0.42rem;
			bottom: 0.45rem;
			width: 3.1rem;
			height: 2.5rem;
			transform: scale(0.84);
			transform-origin: bottom left;
		}
		.gp-lemonade {
			right: 0.45rem;
			bottom: 0.5rem;
			width: 1.7rem;
			height: 2.45rem;
		}
		.gp-lemonade-straw {
			left: 0.98rem;
			height: 0.95rem;
			top: -0.25rem;
		}
		.gp-lemonade-slice {
			left: 0.33rem;
			top: 1.15rem;
			width: 0.86rem;
			height: 0.86rem;
		}
		.gp-spread {
			left: auto;
			right: 1.4rem;
			bottom: 4.1rem;
			width: 2.3rem;
			height: 1.35rem;
		}
		.gp-flower.f1 {
			left: 2.95rem;
			bottom: 0.3rem;
			width: 1rem;
			height: 1rem;
		}
		.gp-flower.f2 {
			left: 0.35rem;
			bottom: 2.75rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.gp-flower.f3 {
			right: 0.4rem;
			bottom: 0.35rem;
			width: 1rem;
			height: 1rem;
		}
		.gp-flower.f4 {
			right: 1.55rem;
			bottom: 2.2rem;
			width: 0.9rem;
			height: 0.9rem;
		}
		.gp-butterfly.bf1 {
			left: 30%;
			top: 4.15rem;
		}
		.gp-butterfly.bf2 {
			right: 31%;
			top: 4.55rem;
		}

		/* B mobile */
		.tp-stage {
			min-height: 29rem;
			padding: 6.9rem 0.35rem 0.7rem;
		}
		.tp-scene {
			height: 6.5rem;
		}
		.tp-cloth {
			top: 6.5rem;
			--tcheck: 0.56rem;
			background-size:
				1.35rem 1.35rem,
				1.35rem 1.35rem,
				auto,
				auto;
			background-position:
				0.675rem 0.675rem,
				0 0,
				0 0,
				0 0;
		}
		.tp-sun {
			top: 0.6rem;
			right: 0.75rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.tp-cloud.c1 {
			left: 31%;
			top: 0.95rem;
			width: 2.2rem;
			height: 0.8rem;
		}
		.tp-cloud.c2 {
			left: 48%;
			top: 2.3rem;
			width: 1.7rem;
			height: 0.66rem;
		}
		.tp-butterfly {
			left: 44%;
			top: 3.35rem;
			width: 1rem;
			height: 0.8rem;
		}
		.tp-bunny {
			left: 0.55rem;
			top: 1.65rem;
			width: 2.75rem;
			height: 2.75rem;
		}
		.tp-bow {
			width: 1.3rem;
			height: 0.75rem;
		}
		.tp-bow i {
			width: 0.6rem;
			height: 0.7rem;
		}
		.tp-bow b {
			top: 0.2rem;
			width: 0.4rem;
			height: 0.4rem;
			border-width: 1px;
		}
		.tp-cake {
			left: 4.2rem;
			top: 3.4rem;
			transform: scale(0.78);
			transform-origin: top left;
		}
		.tp-teapot {
			right: 0.5rem;
			top: 3.4rem;
			transform: scale(0.84);
			transform-origin: top right;
		}
		.tp-teacup.c1 {
			right: 3.65rem;
			top: 4.55rem;
			transform: scale(0.88);
			transform-origin: top right;
		}
		.tp-teacup.c2 {
			right: 5.6rem;
			top: 4.25rem;
			transform: scale(0.84);
			transform-origin: top right;
		}
		.tp-plates {
			gap: 0.4rem;
			margin-bottom: 0.45rem;
		}
		.tp-pair-tray {
			min-height: 3.45rem;
			padding: 0.62rem 0.36rem 0.36rem;
			border-width: 2.5px;
			border-radius: 0.9rem;
		}
		.tp-tray-label {
			top: -0.68rem;
			left: 0.55rem;
			font-size: 0.6rem;
			padding: 0.08rem 0.42rem;
		}
		.tp-tray-cards {
			gap: 0.22rem;
			min-height: 1.9rem;
		}
		.tp-pair-card {
			padding: 0.06rem 0.22rem;
			border-radius: 0.55rem;
		}
		.tp-card-fruit {
			width: 1.24rem;
			height: 1.24rem;
		}
		.tp-card-heart {
			font-size: 0.55rem;
		}
		.tp-flower.f3 {
			right: 0.35rem;
			bottom: 8.35rem;
			width: 0.85rem;
			height: 0.85rem;
		}

		/* C mobile */
		.lp-stage {
			min-height: 28rem;
			padding: 5.45rem 0.35rem 0.7rem;
		}
		.lp-string {
			height: 4.1rem;
		}
		.lp-lantern {
			width: 1.12rem;
			height: 1.55rem;
		}
		.lp-lantern.l1 {
			top: 0.8rem;
		}
		.lp-lantern.l2 {
			top: 1.85rem;
		}
		.lp-lantern.l3 {
			top: 2.32rem;
			margin-left: -0.56rem;
		}
		.lp-lantern.l4 {
			top: 1.85rem;
		}
		.lp-lantern.l5 {
			top: 0.8rem;
		}
		.lp-moon {
			top: 0.72rem;
			right: 16%;
			width: 2.45rem;
			height: 2.45rem;
		}
		.lp-cloud.c1 {
			left: 5%;
			top: 4.9rem;
			width: 2.2rem;
			height: 0.8rem;
		}
		.lp-cloud.c2 {
			left: 36%;
			top: 5.7rem;
			width: 1.7rem;
			height: 0.66rem;
		}
		.lp-cloud.c3 {
			right: 7%;
			top: 6.1rem;
			width: 1.5rem;
			height: 0.6rem;
		}
		.lp-blanket {
			--check: 0.6rem;
			left: 2.5%;
			right: 2.5%;
			top: 4.85rem;
			bottom: 5rem;
		}
		.lp-bunny {
			left: 0.45rem;
			bottom: 5.4rem;
			width: 2.4rem;
			height: 2.4rem;
		}
		.lp-scarf {
			width: 1.95rem;
			height: 0.5rem;
			bottom: -0.14rem;
		}
		.lp-scarf i {
			right: 0.2rem;
			top: 0.34rem;
			width: 0.4rem;
			height: 0.8rem;
		}
		.lp-hamper {
			left: 0.42rem;
			bottom: 0.45rem;
			width: 3.1rem;
			height: 2.5rem;
			transform: scale(0.84);
			transform-origin: bottom left;
		}
		.lp-flower.f1 {
			left: 2.95rem;
			bottom: 0.3rem;
			width: 1rem;
			height: 1rem;
		}
		.lp-flower.f2 {
			left: 0.35rem;
			bottom: 2.75rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.lp-flower.f3 {
			right: 0.4rem;
			bottom: 0.35rem;
			width: 1rem;
			height: 1rem;
		}
		.lp-flower.f4 {
			right: 1.55rem;
			bottom: 2.2rem;
			width: 0.9rem;
			height: 0.9rem;
		}
		.lp-moth.m1 {
			left: 13%;
			top: 4.35rem;
			width: 0.9rem;
			height: 0.78rem;
		}
		.lp-moth.m2 {
			right: 12%;
			top: 4.8rem;
			width: 0.9rem;
			height: 0.78rem;
		}
		.lp-star.s5 {
			top: 2.5rem;
		}
		.lp-star.s6 {
			top: 3.4rem;
		}
		.lp-star.s7 {
			top: 4.15rem;
		}
		.lp-star.s8 {
			top: 4.45rem;
		}
		.lp-star.s9 {
			top: 2.4rem;
		}
		.lp-star.s10 {
			top: 5.1rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.hm-pip,
		.hm-helper,
		.hm-tile,
		.gp-fruit,
		.tp-fruit,
		.lp-fruit,
		.gp-ring,
		.gp-check,
		.lp-ring,
		.lp-star-badge,
		.gp-plate,
		.tp-plate,
		.lp-plate,
		.tp-pair-tray,
		.tp-pair-card,
		.lp-fireflies,
		.lp-firefly,
		.lp-ghost {
			transition: none;
		}
		.gp-sun,
		.gp-rays,
		.gp-cloud,
		.gp-cloud.c1,
		.gp-cloud.c2,
		.gp-cloud.c3,
		.gp-flower,
		.gp-butterfly,
		.gp-butterfly::before,
		.gp-butterfly::after,
		.gp-bunny.hop,
		.gp-bunny.oops,
		.tp-sun,
		.tp-cloud,
		.tp-cloud.c1,
		.tp-cloud.c2,
		.tp-flower,
		.tp-butterfly,
		.tp-butterfly::before,
		.tp-butterfly::after,
		.tp-steam,
		.tp-bunny.hop,
		.tp-bunny.oops,
		.tp-pair-card.flying,
		.tp-pair-card.good,
		.lp-star,
		.lp-moon,
		.lp-cloud,
		.lp-cloud.c1,
		.lp-cloud.c2,
		.lp-cloud.c3,
		.lp-lantern,
		.lp-moth,
		.lp-moth::before,
		.lp-moth::after,
		.lp-flower,
		.lp-firefly,
		.lp-bunny.hop,
		.lp-bunny.oops,
		.lp-ghost,
		.lp-ghost.cancel,
		.gp-fruit.leftover,
		.gp-fruit.good,
		.gp-halo,
		.tp-fruit.leftover,
		.tp-fruit.good,
		.tp-halo,
		.lp-fruit.leftover,
		.lp-fruit.good,
		.lp-halo,
		.hm-tile.good,
		.hm-tile.good:disabled,
		.hm-tile.wrong,
		.hm-tile.wrong:disabled,
		.hm-spark {
			animation: none;
		}
		.gp-halo,
		.tp-halo,
		.lp-halo {
			opacity: 0.85;
		}
		.hm-burst {
			display: none;
		}
		.lp-ghost.cancel {
			display: none;
		}
	}
</style>
