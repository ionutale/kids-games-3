<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Take some away redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the 10 approved shared realistic fruit.* stickers:
	 *   A Orchard take-away      — drag or tap exactly N fruit into the take-away basket, then tap how many are left.
	 *   B Fruit truck delivery   — tap Deliver N so those fruit ride down the ramp into the crate; count what is left on the truck, then tap the sign.
	 *   C Pond count-back        — tap a number card; a frog hops back N stones from Start along the numbered pond path to how many are left.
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
	} from '#lib/subtract-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const HOP_MS = 140;
	const DROP_MS = 260;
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
	const backHref = $derived(localizeHref('/play/subtract', { locale }));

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
	const mtTimers = makeTimers();
	const tvTimers = makeTimers();
	const pbTimers = makeTimers();

	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}
	function tokensOf(count: number): string[] {
		return Array.from({ length: count }, (_, i) => `F${i}`);
	}
	function storyCols(count: number): number {
		if (count <= 5) return Math.max(1, count);
		if (count === 6) return 3;
		return 5;
	}
	function pathCols(count: number): number {
		return count <= 6 ? count : Math.ceil(count / 2);
	}
	function tokenIndex(token: string): number {
		return Number(token.slice(1));
	}

	// ── A — Orchard take-away ───────────────────────────────────────────────
	let mtBoard = $state(0);
	let mtPips = $state<boolean[]>([false, false, false]);
	let mtDone = $state(false);
	let mtTaken = $state<string[]>([]);
	let mtFeedback = $state<'correct' | 'wrong' | null>(null);
	let mtWrong = $state<number | null>(null);
	let mtRight = $state<number | null>(null);
	let mtMisses = $state(0);
	let mtBounce = $state(false);
	let mtDragToken = $state<string | null>(null);
	let mtDragActive = $state(false);
	let mtHover = $state(false);
	let mtGhost = $state<{ x: number; y: number } | null>(null);
	let mtPointerId = -1;
	let mtStartX = 0;
	let mtStartY = 0;
	let mtMoved = false;
	let mtSuppressClick = false;

	const mtCurrent = $derived(DEMO_BOARDS[mtBoard] ?? DEMO_BOARDS[0]);
	const mtTakenCount = $derived(mtTaken.length);
	const mtReady = $derived(mtTakenCount >= mtCurrent.taken);
	const mtBusy = $derived(mtFeedback !== null);
	const mtAvailable = $derived(
		tokensOf(mtCurrent.start).filter((token) => !mtTaken.includes(token))
	);
	const mtHelper = $derived(
		mtReady
			? 'All taken! Tap the number tag for how many are left.'
			: mtTakenCount === 0
				? `Drag a fruit into the take-away basket — or just tap it — to take away ${mtCurrent.taken}.`
				: `${mtTakenCount} taken — take away ${mtCurrent.taken - mtTakenCount} more.`
	);

	function resetMtDrag(): void {
		mtPointerId = -1;
		mtMoved = false;
		mtDragActive = false;
		mtDragToken = null;
		mtHover = false;
		mtGhost = null;
	}
	function mtStart(): void {
		mtTimers.clear();
		mtBoard = 0;
		mtPips = [false, false, false];
		mtDone = false;
		mtTaken = [];
		mtFeedback = null;
		mtWrong = null;
		mtRight = null;
		mtMisses = 0;
		mtBounce = false;
		resetMtDrag();
	}
	function mtTake(token: string): void {
		if (mtDone || mtFeedback !== null || mtReady || mtTaken.includes(token)) return;
		mtTaken = [...mtTaken, token];
		mtBounce = true;
		mtTimers.later(330, () => {
			mtBounce = false;
		});
	}
	function mtDown(event: PointerEvent, token: string): void {
		if (mtDone || mtFeedback !== null || mtReady || mtTaken.includes(token)) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		mtPointerId = event.pointerId;
		mtStartX = event.clientX;
		mtStartY = event.clientY;
		mtDragToken = token;
		mtMoved = false;
		mtDragActive = false;
		mtHover = false;
		mtGhost = null;
	}
	function mtMove(event: PointerEvent): void {
		if (mtPointerId === -1 || event.pointerId !== mtPointerId || !mtDragToken) return;
		if (!mtMoved) {
			if (Math.hypot(event.clientX - mtStartX, event.clientY - mtStartY) < 8) return;
			mtMoved = true;
			mtDragActive = true;
		}
		mtGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		mtHover = !!under?.closest?.('.mt-basket');
	}
	function mtUp(event: PointerEvent): void {
		if (mtPointerId === -1 || event.pointerId !== mtPointerId) return;
		const token = mtDragToken;
		const wasMoved = mtMoved;
		const over = mtHover;
		resetMtDrag();
		if (wasMoved) {
			mtSuppressClick = true;
			setTimeout(() => {
				mtSuppressClick = false;
			}, 0);
			if (over && token && !mtDone && mtFeedback === null && !mtReady) mtTake(token);
		}
	}
	function mtCancel(event: PointerEvent): void {
		if (mtPointerId === -1 || event.pointerId !== mtPointerId) return;
		resetMtDrag();
	}
	function mtFruitClick(token: string): void {
		if (mtSuppressClick) return;
		mtTake(token);
	}
	function mtAnswer(value: number): void {
		if (mtDone || mtFeedback !== null || !mtReady) return;
		if (value === mtCurrent.remain) {
			mtWrong = null;
			mtRight = value;
			mtFeedback = 'correct';
			mtTimers.later(ADVANCE_MS, () => {
				mtPips = mtPips.map((done, index) => (index === mtBoard ? true : done));
				mtFeedback = null;
				mtRight = null;
				if (mtBoard + 1 >= DEMO_BOARDS.length) {
					mtDone = true;
				} else {
					mtBoard += 1;
					mtTaken = [];
					mtBounce = false;
				}
			});
		} else {
			mtRight = null;
			mtWrong = value;
			mtFeedback = 'wrong';
			mtMisses += 1;
			mtTimers.later(WRONG_MS, () => {
				mtFeedback = null;
				mtWrong = null;
			});
		}
	}

	// ── B — Fruit truck delivery ────────────────────────────────────────────
	let tvBoard = $state(0);
	let tvPips = $state<boolean[]>([false, false, false]);
	let tvDone = $state(false);
	let tvDelivered = $state<string[]>([]);
	let tvDelivering = $state(false);
	let tvDeliveryDone = $state(false);
	let tvCounted = $state<string[]>([]);
	let tvBump = $state(false);
	let tvDropTick = $state(0);
	let tvFeedback = $state<'correct' | 'wrong' | null>(null);
	let tvWrong = $state<number | null>(null);
	let tvRight = $state<number | null>(null);
	let tvMisses = $state(0);

	const tvCurrent = $derived(DEMO_BOARDS[tvBoard] ?? DEMO_BOARDS[0]);
	const tvTakenTokens = $derived(
		tokensOf(tvCurrent.start).slice(tvCurrent.start - tvCurrent.taken)
	);
	const tvOnTruck = $derived(
		tokensOf(tvCurrent.start).filter((token) => !tvDelivered.includes(token))
	);
	const tvDeliveredCount = $derived(tvDelivered.length);
	const tvLeverText = $derived(
		tvDelivering ? 'Delivering…' : tvDeliveryDone ? 'Delivered ✓' : `Deliver ${tvCurrent.taken}`
	);
	const tvHelper = $derived.by(() => {
		if (tvDelivering) return `Delivering ${tvCurrent.taken} fruit…`;
		if (!tvDeliveryDone)
			return `Tap Deliver ${tvCurrent.taken} — watch the fruit ride down the ramp into the crate.`;
		if (tvCounted.length >= tvCurrent.remain)
			return 'All counted! Tap the road sign for how many are left.';
		if (tvCounted.length === 0)
			return 'Count the fruit left on the truck — tap each one — then tap the road sign.';
		return `${tvCounted.length} counted — tap the rest, or tap the road sign.`;
	});

	function tvStart(): void {
		tvTimers.clear();
		tvBoard = 0;
		tvPips = [false, false, false];
		tvDone = false;
		tvDelivered = [];
		tvDelivering = false;
		tvDeliveryDone = false;
		tvCounted = [];
		tvBump = false;
		tvDropTick = 0;
		tvFeedback = null;
		tvWrong = null;
		tvRight = null;
		tvMisses = 0;
	}
	function tvDeliver(): void {
		if (tvDone || tvFeedback !== null || tvDelivering || tvDeliveryDone) return;
		const targets = tvTakenTokens;
		tvCounted = [];
		if (prefersReduced()) {
			tvDelivered = [...targets];
			tvDelivering = false;
			tvDeliveryDone = true;
			tvBump = false;
			tvDropTick = 0;
			return;
		}
		tvDelivering = true;
		tvBump = false;
		targets.forEach((token, index) => {
			tvTimers.later((index + 1) * DROP_MS, () => {
				tvDelivered = [...tvDelivered, token];
				tvDropTick += 1;
				tvBump = true;
				tvTimers.later(200, () => {
					tvBump = false;
				});
			});
		});
		tvTimers.later(targets.length * DROP_MS + 220, () => {
			tvDelivering = false;
			tvDeliveryDone = true;
			tvBump = false;
		});
	}
	function tvCount(token: string): void {
		if (
			tvDone ||
			tvFeedback !== null ||
			!tvDeliveryDone ||
			tvDelivering ||
			tvCounted.includes(token) ||
			!tvOnTruck.includes(token)
		) {
			return;
		}
		tvCounted = [...tvCounted, token];
	}
	function tvAnswer(value: number): void {
		if (tvDone || tvFeedback !== null || !tvDeliveryDone || tvDelivering) return;
		if (value === tvCurrent.remain) {
			tvWrong = null;
			tvRight = value;
			tvFeedback = 'correct';
			tvTimers.later(ADVANCE_MS, () => {
				tvPips = tvPips.map((done, index) => (index === tvBoard ? true : done));
				tvFeedback = null;
				tvRight = null;
				if (tvBoard + 1 >= DEMO_BOARDS.length) {
					tvDone = true;
				} else {
					tvBoard += 1;
					tvDelivered = [];
					tvDeliveryDone = false;
					tvCounted = [];
					tvBump = false;
					tvDropTick = 0;
				}
			});
		} else {
			tvRight = null;
			tvWrong = value;
			tvFeedback = 'wrong';
			tvMisses += 1;
			tvTimers.later(WRONG_MS, () => {
				tvFeedback = null;
				tvWrong = null;
			});
		}
	}

	// ── C — Pond count-back ─────────────────────────────────────────────────
	let pbBoard = $state(0);
	let pbPips = $state<boolean[]>([false, false, false]);
	let pbDone = $state(false);
	let pbHopping = $state(false);
	let pbHopStone = $state(0);
	let pbLanded = $state(false);
	let pbChoice = $state<number | null>(null);
	let pbWrong = $state<number | null>(null);
	let pbRight = $state<number | null>(null);
	let pbFeedback = $state<'correct' | 'wrong' | null>(null);
	let pbMisses = $state(0);

	const pbCurrent = $derived(DEMO_BOARDS[pbBoard] ?? DEMO_BOARDS[0]);
	const pbFrogStone = $derived(pbHopStone === 0 ? pbCurrent.start : pbHopStone);
	const pbHelper = $derived.by(() => {
		if (pbHopping) return `Hop back! ${pbFrogStone}…`;
		if (pbFeedback === 'wrong')
			return `The frog landed on ${pbCurrent.remain}. Tap ${pbCurrent.remain}!`;
		if (pbFeedback === 'correct') return `Landed on ${pbCurrent.remain}!`;
		return `Tap a number card — the frog hops back ${pbCurrent.taken} from ${pbCurrent.start}.`;
	});

	function pbStart(): void {
		pbTimers.clear();
		pbBoard = 0;
		pbPips = [false, false, false];
		pbDone = false;
		pbHopping = false;
		pbHopStone = 0;
		pbLanded = false;
		pbChoice = null;
		pbWrong = null;
		pbRight = null;
		pbFeedback = null;
		pbMisses = 0;
	}
	function pbAttempt(value: number): void {
		if (pbDone || pbHopping || pbFeedback !== null) return;
		pbTimers.clear();
		pbChoice = value;
		pbWrong = null;
		pbRight = null;
		pbFeedback = null;
		pbHopping = true;
		pbHopStone = 0;
		pbLanded = false;
		const { start, taken, remain } = pbCurrent;
		for (let i = 1; i <= taken; i++) {
			pbTimers.later(i * HOP_MS, () => {
				pbHopStone = start - i;
			});
		}
		pbTimers.later(taken * HOP_MS + 170, () => {
			pbHopping = false;
			pbLanded = true;
			if (value === remain) {
				pbRight = value;
				pbFeedback = 'correct';
				pbTimers.later(ADVANCE_MS, () => {
					pbPips = pbPips.map((done, index) => (index === pbBoard ? true : done));
					pbFeedback = null;
					pbRight = null;
					pbChoice = null;
					pbHopStone = 0;
					pbLanded = false;
					if (pbBoard + 1 >= DEMO_BOARDS.length) pbDone = true;
					else pbBoard += 1;
				});
			} else {
				pbWrong = value;
				pbFeedback = 'wrong';
				pbMisses += 1;
				pbTimers.later(WRONG_MS, () => {
					pbFeedback = null;
					pbWrong = null;
					pbChoice = null;
					pbHopStone = 0;
					pbLanded = false;
				});
			}
		});
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			mtTimers.clear();
			tvTimers.clear();
			pbTimers.clear();
			iteration = key;
			if (key === 'A') mtStart();
			else if (key === 'B') tvStart();
			else pbStart();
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
		if (iteration === 'A') mtStart();
		else if (iteration === 'B') tvStart();
		else pbStart();
	}
	onDestroy(() => {
		mtTimers.clear();
		tvTimers.clear();
		pbTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: mtDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${mtBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: mtDone ? '—' : `${mtCurrent.start} − ${mtCurrent.taken}`,
				progressLabel: 'Taken',
				progress: mtDone ? '—' : `${mtTakenCount} / ${mtCurrent.taken}`,
				choice: mtRight !== null ? String(mtRight) : mtWrong !== null ? String(mtWrong) : '—',
				result: mtDone ? 'done' : (mtFeedback ?? 'idle'),
				misses: mtMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: tvDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${tvBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: tvDone ? '—' : `${tvCurrent.start} − ${tvCurrent.taken}`,
				progressLabel: 'Delivered',
				progress: tvDone ? '—' : `${tvDeliveredCount} / ${tvCurrent.taken}`,
				choice: tvRight !== null ? String(tvRight) : tvWrong !== null ? String(tvWrong) : '—',
				result: tvDone ? 'done' : tvDelivering ? 'delivering' : (tvFeedback ?? 'idle'),
				misses: tvMisses
			};
		}
		return {
			board: pbDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${pbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: pbDone ? '—' : `${pbCurrent.start} − ${pbCurrent.taken}`,
			progressLabel: 'Hopped back',
			progress: pbDone ? '—' : String(pbHopStone === 0 ? 0 : pbCurrent.start - pbHopStone),
			choice:
				pbRight !== null
					? String(pbRight)
					: pbWrong !== null
						? String(pbWrong)
						: pbChoice !== null
							? String(pbChoice)
							: '—',
			result: pbDone ? 'done' : pbHopping ? 'hopping' : (pbFeedback ?? 'idle'),
			misses: pbMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Take some away redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Take some away — mechanics</h1>
		<p>
			Learning goal: <strong>{m.subtract_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>subtract_prompt</code>
			({m.subtract_prompt()}) and hint <code>subtract_hint</code> ({m.subtract_hint()}). This round
			prototypes three genuinely different mechanics over the same four demo boards that mirror the
			level ladder — Board 1 Level 1 / apple / 4 − 1 = 3 (options 1, 3, 4), Board 2 Level 4 / banana
			/ 6 − 2 = 4 (options 4, 6, 2), Board 3 Level 7 / lemon / 8 − 3 = 5 (options 6, 4, 5), Board 4
			Level 10 / watermelon / 9 − 3 = 6 (options 7, 5, 6) — using the 10 approved shared realistic
			<code>fruit.*</code>
			stickers (no new stickers or art keys in this mechanics round; all 10 shared fruits in the tray).
			<strong>A Orchard take-away</strong>
			— a sunny orchard picnic blanket with a wooden tray of fruit, a take-away order pill (Take away
			1/2/3) and a wicker basket: drag or tap exactly that many fruit into the basket (ghost tag, hot
			honey basket, calm drop-away); once the basket is full, tap the wooden number tag for how many are
			left.
			<strong>B Fruit truck delivery</strong>
			— a sunny farm road with a teal delivery truck loaded with fruit, a delivery crate at the bottom
			of a wooden ramp and a chunky Deliver button: tap Deliver so the fruit ride into the crate one by
			one with dust puffs, then tap the fruit left on the truck to count them and tap the road sign for
			how many are left. <strong>C Pond count-back</strong> — a sunny pond with Start and pale Gone
			story cards and a numbered stepping-stone path 1..start: tap a number card and a frog hops
			back one stone per gone fruit to land on how many are left; a wrong card wobbles coral while
			the frog still lands on the true number (showing the count-back answer). Wrong choices always
			show coral + <code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code> “Yes!”, a filled honey pip and advance after a short hold; done screens
			have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Take some away mechanics">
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
				{#if mtDone}
					<div class="proto-done">
						<Confetti />
						<div class="mt-win-art" aria-hidden="true">
							<span class="mt-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mt-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="mt-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={mtStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {mtBoard + 1} of {TOTAL_DEMO_BOARDS} · {mtCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="mt-helper" class:good={mtReady && mtFeedback === null}>{mtHelper}</p>
					<div class="mt-pips" aria-hidden="true">
						{#each mtPips as done, index (index)}
							<span class="mt-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="mt-stage" data-feedback={mtFeedback ?? ''} data-board={mtBoard + 1}>
						<span class="mt-sky" aria-hidden="true"></span>
						<span class="mt-sun" aria-hidden="true"></span>
						<span class="mt-cloud c1" aria-hidden="true"></span>
						<span class="mt-cloud c2" aria-hidden="true"></span>
						<span class="mt-hill" aria-hidden="true"></span>
						<span class="mt-grass" aria-hidden="true"></span>
						<span class="mt-blanket" aria-hidden="true"></span>
						<div class="mt-order">
							<span class="mt-order-label">Take away</span>
							<strong class="mt-order-num">{mtCurrent.taken}</strong>
							<span class="mt-order-dots" aria-hidden="true">
								{#each Array.from({ length: mtCurrent.taken }, (_, i) => i) as i (i)}
									<i class="mt-order-dot" class:full={i < mtTakenCount}></i>
								{/each}
							</span>
						</div>
						<div class="mt-play">
							<div class="mt-tray">
								<div class="mt-fruits">
									{#each mtAvailable as token (token)}
										{@const idx = tokenIndex(token)}
										<button
											class="mt-fruit"
											class:dim={mtDragActive && mtDragToken === token}
											data-token={token}
											type="button"
											disabled={mtReady || mtBusy}
											aria-label="Take this fruit away"
											onpointerdown={(event) => mtDown(event, token)}
											onclick={() => mtFruitClick(token)}
										>
											<FruitArt fruit={mtCurrent.fruit} i={idx} />
										</button>
									{/each}
								</div>
							</div>
							<div
								class="mt-basket"
								class:hot={mtDragActive && mtHover}
								class:bounce={mtBounce}
								class:full={mtReady}
								class:good={mtFeedback === 'correct' && mtRight !== null}
							>
								<span class="mt-basket-handle" aria-hidden="true"></span>
								<span class="mt-basket-body" aria-hidden="true"></span>
								<span class="mt-basket-fruits" aria-hidden="true">
									{#each mtTaken as token, index (token)}
										<span class="mt-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={mtCurrent.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="mt-basket-rim" aria-hidden="true"></span>
								<span class="mt-basket-count">{mtTakenCount} / {mtCurrent.taken}</span>
								{#if mtFeedback === 'correct' && mtRight !== null}
									<span class="mt-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="mt-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="mt-tags" role="group" aria-label="How many are left?">
							{#each mtCurrent.options as option (option)}
								<button
									class="mt-tag"
									class:good={mtFeedback === 'correct' && mtRight === option}
									class:wrong={mtFeedback === 'wrong' && mtWrong === option}
									data-value={option}
									type="button"
									disabled={!mtReady || mtFeedback !== null}
									aria-label={String(option)}
									onclick={() => mtAnswer(option)}
								>
									<span class="mt-tag-hole" aria-hidden="true"></span>
									<span class="mt-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback mt-feedback"
						class:good={mtFeedback === 'correct'}
						class:retry={mtFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if mtFeedback === 'correct'}{m.correctTap()}{:else if mtFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if tvDone}
					<div class="proto-done">
						<Confetti />
						<div class="tv-win-art" aria-hidden="true">
							<span class="tv-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tv-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="tv-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={tvStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {tvBoard + 1} of {TOTAL_DEMO_BOARDS} · {tvCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p
						class="tv-helper"
						class:good={tvDeliveryDone &&
							tvCounted.length >= tvCurrent.remain &&
							tvFeedback === null}
					>
						{tvHelper}
					</p>
					<div class="tv-pips" aria-hidden="true">
						{#each tvPips as done, index (index)}
							<span class="tv-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tv-stage" data-feedback={tvFeedback ?? ''} data-board={tvBoard + 1}>
						<span class="tv-sky" aria-hidden="true"></span>
						<span class="tv-sun" aria-hidden="true"></span>
						<span class="tv-cloud c1" aria-hidden="true"></span>
						<span class="tv-cloud c2" aria-hidden="true"></span>
						<span class="tv-hill" aria-hidden="true"></span>
						<span class="tv-grass" aria-hidden="true"></span>
						<span class="tv-road" aria-hidden="true"></span>
						<button
							class="tv-lever"
							class:done={tvDeliveryDone}
							type="button"
							disabled={tvDelivering || tvDeliveryDone || tvFeedback !== null}
							onclick={tvDeliver}
						>
							<span class="tv-lever-icon" aria-hidden="true">↓</span>
							<span class="tv-lever-text">{tvLeverText}</span>
						</button>
						<div class="tv-yard">
							<div
								class="tv-truck"
								class:bump={tvBump}
								class:good={tvFeedback === 'correct' && tvRight !== null}
							>
								<div class="tv-cab" aria-hidden="true">
									<span class="tv-cab-window"></span>
									<span class="tv-headlight"></span>
									<span class="tv-bumper"></span>
								</div>
								<div class="tv-bed">
									<div class="tv-fruits">
										{#each tvOnTruck as token (token)}
											{@const idx = tokenIndex(token)}
											{@const cIdx = tvCounted.indexOf(token)}
											<button
												class="tv-fruit"
												class:counted={cIdx >= 0}
												data-token={token}
												type="button"
												disabled={!tvDeliveryDone ||
													tvDelivering ||
													tvFeedback !== null ||
													cIdx >= 0}
												aria-label="Count this fruit on the truck"
												onclick={() => tvCount(token)}
											>
												<FruitArt fruit={tvCurrent.fruit} i={idx} />
												{#if cIdx >= 0}
													<span class="tv-count" aria-hidden="true">{cIdx + 1}</span>
												{/if}
											</button>
										{/each}
									</div>
									<span class="tv-bed-rail" aria-hidden="true"></span>
								</div>
								<span class="tv-wheel w1" aria-hidden="true"></span>
								<span class="tv-wheel w2" aria-hidden="true"></span>
							</div>
							<span class="tv-ramp" aria-hidden="true"></span>
							<div class="tv-crate" class:bump={tvBump} class:full={tvDeliveryDone}>
								<span class="tv-crate-fruits" aria-hidden="true">
									{#each tvDelivered as token, index (token)}
										<span class="tv-mini" style={`--d:${index * 45}ms`}>
											<FruitArt fruit={tvCurrent.fruit} i={tokenIndex(token)} />
										</span>
									{/each}
								</span>
								<span class="tv-crate-front" aria-hidden="true"></span>
								<span class="tv-crate-count">{tvDeliveredCount} / {tvCurrent.taken}</span>
								{#if tvDropTick > 0}
									{#key tvDropTick}
										<span class="tv-puff" aria-hidden="true"></span>
									{/key}
								{/if}
							</div>
						</div>
						{#if tvFeedback === 'correct' && tvRight !== null}
							<span class="tv-burst" aria-hidden="true">
								{#each SPARKS as spark, index (index)}
									<i
										class="tv-spark"
										style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
									></i>
								{/each}
							</span>
						{/if}
						<div class="tv-signs" role="group" aria-label="How many are left?">
							{#each tvCurrent.options as option (option)}
								<button
									class="tv-sign"
									class:good={tvFeedback === 'correct' && tvRight === option}
									class:wrong={tvFeedback === 'wrong' && tvWrong === option}
									data-value={option}
									type="button"
									disabled={!tvDeliveryDone || tvDelivering || tvFeedback !== null}
									aria-label={String(option)}
									onclick={() => tvAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback tv-feedback"
						class:good={tvFeedback === 'correct'}
						class:retry={tvFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if tvFeedback === 'correct'}{m.correctTap()}{:else if tvFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if pbDone}
					<div class="proto-done">
						<Confetti />
						<div class="pb-win-art" aria-hidden="true">
							<span class="pb-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pb-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="pb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {pbBoard + 1} of {TOTAL_DEMO_BOARDS} · {pbCurrent.label}</p>
					<h2 class="proto-title">{m.subtract_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p
						class="pb-helper"
						class:hop={pbHopping}
						class:good={pbFeedback === 'correct'}
						class:retry={pbFeedback === 'wrong'}
					>
						{pbHelper}
					</p>
					<div class="pb-pips" aria-hidden="true">
						{#each pbPips as done, index (index)}
							<span class="pb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pb-stage" data-feedback={pbFeedback ?? ''} data-board={pbBoard + 1}>
						<span class="pb-sky" aria-hidden="true"></span>
						<span class="pb-sun" aria-hidden="true"></span>
						<span class="pb-cloud c1" aria-hidden="true"></span>
						<span class="pb-cloud c2" aria-hidden="true"></span>
						<span class="pb-hill" aria-hidden="true"></span>
						<span class="pb-grass" aria-hidden="true"></span>
						<span class="pb-pond" aria-hidden="true"></span>
						<div class="pb-story" aria-hidden="true">
							<div class="pb-story-card pb-start">
								<span class="pb-story-label">Start</span>
								<span class="pb-story-fruits" style={`--cols:${storyCols(pbCurrent.start)}`}>
									{#each Array.from({ length: pbCurrent.start }, (_, i) => i) as i (i)}
										<span class="pb-story-fruit">
											<FruitArt fruit={pbCurrent.fruit} {i} />
										</span>
									{/each}
								</span>
							</div>
							<span class="pb-minus">−</span>
							<div class="pb-story-card pb-gone">
								<span class="pb-story-label">Gone</span>
								<span class="pb-story-fruits" style={`--cols:${storyCols(pbCurrent.taken)}`}>
									{#each Array.from({ length: pbCurrent.taken }, (_, i) => i) as i (i)}
										<span class="pb-story-fruit ghost">
											<FruitArt fruit={pbCurrent.fruit} {i} />
										</span>
									{/each}
								</span>
							</div>
						</div>
						<div class="pb-path-wrap" aria-hidden="true">
							<div class="pb-path" style={`--cols:${pathCols(pbCurrent.start)}`}>
								{#each Array.from({ length: pbCurrent.start }, (_, i) => i + 1) as n (n)}
									{@const isFrog = n === pbFrogStone}
									<span
										class="pb-stone"
										class:active={isFrog}
										class:current={pbHopping && isFrog}
										class:trail={pbHopStone > 0 && n >= pbFrogStone && n < pbCurrent.start}
										class:land={pbLanded && pbFeedback === 'wrong' && n === pbCurrent.remain}
										class:good={pbFeedback === 'correct' && n === pbCurrent.remain}
										data-n={n}
									>
										<span class="pb-stone-num">{n}</span>
										{#if isFrog}
											<span
												class="pb-frog"
												class:hopping={pbHopping}
												class:landed={pbLanded && pbFeedback === 'correct'}
												class:oops={pbFeedback === 'wrong'}
												data-frog={n}
											>
												<svg viewBox="0 0 64 56" role="presentation">
													<ellipse cx="14" cy="48" rx="8" ry="4.5" fill="#6ab85f" />
													<ellipse cx="50" cy="48" rx="8" ry="4.5" fill="#6ab85f" />
													<ellipse
														cx="32"
														cy="35"
														rx="22"
														ry="15"
														fill="#8ed27a"
														stroke="#3f8f4a"
														stroke-width="3"
													/>
													<circle
														cx="18"
														cy="16"
														r="9.5"
														fill="#8ed27a"
														stroke="#3f8f4a"
														stroke-width="3"
													/>
													<circle
														cx="46"
														cy="16"
														r="9.5"
														fill="#8ed27a"
														stroke="#3f8f4a"
														stroke-width="3"
													/>
													<circle cx="18" cy="15" r="4.6" fill="#fffdf7" />
													<circle cx="46" cy="15" r="4.6" fill="#fffdf7" />
													<circle cx="19" cy="15.5" r="2.2" fill="#3a2a22" />
													<circle cx="45" cy="15.5" r="2.2" fill="#3a2a22" />
													<ellipse
														cx="13"
														cy="34"
														rx="4.5"
														ry="2.8"
														fill="#f4a3a3"
														opacity="0.85"
													/>
													<ellipse
														cx="51"
														cy="34"
														rx="4.5"
														ry="2.8"
														fill="#f4a3a3"
														opacity="0.85"
													/>
													<path
														d="M22 35 Q32 44 42 35"
														fill="none"
														stroke="#3f8f4a"
														stroke-width="3"
														stroke-linecap="round"
													/>
												</svg>
											</span>
										{/if}
										{#if pbFeedback === 'correct' && n === pbCurrent.remain}
											<span class="pb-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="pb-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</span>
								{/each}
							</div>
						</div>
						<div class="pb-cards" role="group" aria-label="How many are left?">
							{#each pbCurrent.options as option (option)}
								<button
									class="pb-card"
									class:chosen={pbHopping && pbChoice === option}
									class:good={pbFeedback === 'correct' && pbRight === option}
									class:wrong={pbFeedback === 'wrong' && pbWrong === option}
									data-value={option}
									type="button"
									disabled={pbHopping || pbFeedback !== null}
									aria-label={String(option)}
									onclick={() => pbAttempt(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback pb-feedback"
						class:good={pbFeedback === 'correct'}
						class:retry={pbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if pbFeedback === 'correct'}{m.correctTap()}{:else if pbFeedback === 'wrong'}{m.tryAgain()}{/if}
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

	<section class="proto-tray" aria-label="Fruits in Take some away">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this mechanics
				round) — legacy <code>FruitArt</code> SVG stays as fallback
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

{#if mtGhost && mtDragActive && mtDragToken}
	<span class="mt-ghost" style={`left:${mtGhost.x}px; top:${mtGhost.y}px;`} aria-hidden="true">
		<FruitArt fruit={mtCurrent.fruit} i={tokenIndex(mtDragToken)} />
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
	onpointermove={mtMove}
	onpointerup={mtUp}
	onpointercancel={mtCancel}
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

	.mt-win-art,
	.tv-win-art,
	.pb-win-art {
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

	.mt-win-cue,
	.tv-win-cue,
	.pb-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mt-win-cue :global(svg),
	.tv-win-cue :global(svg),
	.pb-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mt-win-stars,
	.tv-win-stars,
	.pb-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mt-win-stars span:nth-child(2),
	.tv-win-stars span:nth-child(2),
	.pb-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, sparks ──────────────────────────────────────── */
	.mt-helper,
	.tv-helper,
	.pb-helper {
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

	.mt-helper.good,
	.tv-helper.good,
	.pb-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pb-helper.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.pb-helper.hop {
		background: #fff3d6;
		border-color: #f0c36a;
		color: #8a5416;
	}

	.mt-pips,
	.tv-pips,
	.pb-pips {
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

	.mt-pip,
	.tv-pip,
	.pb-pip {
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

	.mt-pip.full,
	.tv-pip.full,
	.pb-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mt-pip.full::before,
	.tv-pip.full::before,
	.pb-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.mt-burst,
	.tv-burst,
	.pb-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.mt-spark,
	.tv-spark,
	.pb-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: sub-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.mt-spark:nth-child(even),
	.tv-spark:nth-child(even),
	.pb-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.mt-spark:nth-child(3n),
	.tv-spark:nth-child(3n),
	.pb-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Orchard take-away ─────────────────────────────────────────────── */
	.mt-stage {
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
		background: #eaf6ff;
	}

	.mt-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #bfe6fb 0%, #eaf7ff 88%);
		pointer-events: none;
		z-index: 0;
	}

	.mt-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0 0 38%, #ffd45e 62%);
		box-shadow: 0 0 0 0.45rem rgba(255, 222, 120, 0.32);
		z-index: 1;
		pointer-events: none;
	}

	.mt-cloud {
		position: absolute;
		width: 3.4rem;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1.05rem 0.15rem 0 -0.08rem #ffffff,
			-0.85rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.mt-cloud.c1 {
		left: 1.2rem;
		top: 1.1rem;
	}

	.mt-cloud.c2 {
		right: 5.6rem;
		top: 2.1rem;
		width: 2.7rem;
		height: 1.1rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.mt-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		top: 31%;
		height: 42%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		background: linear-gradient(180deg, #a9dd8f, #7cc96a);
		z-index: 0;
		pointer-events: none;
	}

	.mt-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 45%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.mt-blanket {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 36%;
		bottom: 25%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#f7d9d2 0% 25%, #fff6ee 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #fff1e4;
		box-shadow: 0 0.4rem 0.9rem rgba(60, 80, 40, 0.18);
		transform: rotate(-1.2deg);
		opacity: 0.95;
		z-index: 1;
		pointer-events: none;
	}

	.mt-order {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.15rem;
		padding: 0.24rem 0.7rem 0.24rem 0.8rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.18);
		color: #6b4726;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
	}

	.mt-order-num {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.05rem;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
	}

	.mt-order-dots {
		display: flex;
		gap: 0.22rem;
	}

	.mt-order-dot {
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.mt-order-dot.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
	}

	.mt-play {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		width: 100%;
		margin-top: 2rem;
	}

	.mt-tray {
		position: relative;
		flex: none;
		min-width: 9rem;
		max-width: 14.5rem;
		min-height: 7rem;
		padding: 0.7rem 0.6rem 0.6rem;
		border-radius: 1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.1rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.mt-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.16rem;
		max-width: 12.4rem;
		min-height: 4.6rem;
	}

	.mt-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0;
		border: 0;
		border-radius: 0.6rem;
		background: transparent;
		cursor: pointer;
		touch-action: none;
		transition:
			transform 130ms ease,
			background 130ms ease,
			opacity 130ms ease;
	}

	.mt-fruit:hover:not(:disabled) {
		transform: translateY(-0.16rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.mt-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.mt-fruit:disabled {
		cursor: default;
	}

	.mt-fruit.dim {
		opacity: 0.28;
	}

	.mt-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mt-basket {
		position: relative;
		z-index: 3;
		flex: none;
		width: 11.2rem;
		height: 8.4rem;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	.mt-basket.hot {
		transform: translateY(-0.2rem) scale(1.04);
		filter: drop-shadow(0 0 0.4rem rgba(245, 166, 35, 0.65));
	}

	.mt-basket.hot .mt-basket-rim {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.42);
	}

	.mt-basket.bounce {
		animation: sub-basket-bounce 330ms ease;
	}

	.mt-basket.full .mt-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.mt-basket.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.mt-basket.good .mt-basket-rim {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
	}

	.mt-basket-handle {
		position: absolute;
		left: 24%;
		right: 24%;
		top: 1%;
		height: 3.6rem;
		border: 0.32rem solid #9c642f;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		z-index: 1;
		box-sizing: border-box;
	}

	.mt-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 25%;
		bottom: 3%;
		border-radius: 0.7rem 0.7rem 1.6rem 1.6rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.25) 0 0.16rem, transparent 0.16rem 1rem),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.14rem,
				transparent 0.14rem 0.82rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		border: 3px solid #8f5a2b;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 205, 0.55),
			0 0.35rem 0 rgba(80, 48, 18, 0.25);
		box-sizing: border-box;
		z-index: 0;
	}

	.mt-basket-rim {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 21%;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f2c589, #cf9653);
		border: 3px solid #8f5a2b;
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
		z-index: 2;
	}

	.mt-basket-fruits {
		position: absolute;
		left: 10%;
		right: 10%;
		top: 3%;
		height: 50%;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.04rem;
		z-index: 3;
		pointer-events: none;
	}

	.mt-mini {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.mt-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mt-basket-count {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.1rem 0.55rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
	}

	.mt-tags {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.mt-tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.9rem;
		height: 3.55rem;
		padding: 0.2rem 0 0;
		border-radius: 0.9rem;
		border: 3px solid #c89355;
		background: linear-gradient(180deg, #fff8ea, #ffe7bd);
		color: #5a3b24;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #a66f38,
			0 0.4rem 0.55rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.mt-tag:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.mt-tag:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.mt-tag:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.mt-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.mt-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	.mt-tag-hole {
		position: absolute;
		top: 0.32rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #b07a3a;
		box-shadow: inset 0 0.08rem 0.12rem rgba(60, 35, 10, 0.45);
	}

	.mt-tag-num {
		margin-top: 0.28rem;
	}

	.mt-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		padding: 0.22rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.3rem 0.4rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.mt-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── B — Fruit truck delivery ──────────────────────────────────────────── */
	.tv-stage {
		position: relative;
		min-height: 29rem;
		padding: 3.05rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #eaf6ff;
	}

	.tv-sky {
		position: absolute;
		inset: 0 0 50% 0;
		background: linear-gradient(180deg, #bfe6fb 0%, #eaf7ff 88%);
		pointer-events: none;
		z-index: 0;
	}

	.tv-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0 0 38%, #ffd45e 62%);
		box-shadow: 0 0 0 0.45rem rgba(255, 222, 120, 0.32);
		z-index: 1;
		pointer-events: none;
	}

	.tv-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.15rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.tv-cloud.c1 {
		left: 1.2rem;
		top: 1.15rem;
	}

	.tv-cloud.c2 {
		right: 5.6rem;
		top: 2.1rem;
		width: 2.6rem;
		height: 1.05rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.tv-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		top: 34%;
		height: 37%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		background: linear-gradient(180deg, #a9dd8f, #7cc96a);
		z-index: 0;
		pointer-events: none;
	}

	.tv-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 42%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.tv-road {
		position: absolute;
		left: 0;
		right: 0;
		top: 56%;
		height: 2.6rem;
		background:
			repeating-linear-gradient(
					90deg,
					rgba(255, 250, 240, 0.55) 0 1.2rem,
					transparent 1.2rem 2.6rem
				)
				50% 55% / 100% 0.22rem no-repeat,
			linear-gradient(180deg, #cdbaa2, #a89175);
		border-top: 3px solid #e6d6bf;
		border-bottom: 3px solid #8f7a61;
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.tv-lever {
		position: relative;
		z-index: 5;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.36rem 0.95rem 0.36rem 0.5rem;
		border-radius: 999px;
		border: 3px solid #2f727c;
		background: linear-gradient(180deg, #9fe3e8, #57b7c2);
		color: #1f4f56;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.55),
			0 0.26rem 0 #2f727c,
			0 0.4rem 0.55rem rgba(30, 60, 65, 0.22);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.tv-lever:disabled {
		cursor: default;
		opacity: 0.62;
	}

	.tv-lever:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.tv-lever:not(:disabled):active {
		transform: translateY(0.12rem);
	}

	.tv-lever:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.tv-lever.done {
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #cdeec6, #9cd694);
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.55),
			0 0.26rem 0 #3f8f4a;
		opacity: 1;
	}

	.tv-lever-icon {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #3f8f9a;
		color: #2d6a72;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
	}

	.tv-lever.done .tv-lever-icon {
		border-color: #4f9f4a;
		color: #2d6b32;
	}

	.tv-yard {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 100%;
		margin-top: 1.55rem;
	}

	.tv-truck {
		position: relative;
		display: flex;
		align-items: flex-end;
		flex: none;
		padding-bottom: 0.6rem;
		transition: transform 150ms ease;
	}

	.tv-truck.bump {
		animation: sub-truck-bump 240ms ease;
	}

	.tv-truck.good {
		filter: drop-shadow(0 0 0.4rem rgba(111, 191, 115, 0.6));
	}

	.tv-cab {
		position: relative;
		flex: none;
		width: 4.3rem;
		height: 4.4rem;
		margin-right: -0.2rem;
		margin-bottom: 0.2rem;
		border-radius: 1.2rem 0.9rem 0.45rem 0.45rem;
		border: 3px solid #2f727c;
		border-right: 0;
		background: linear-gradient(180deg, #7fd0d8, #42a7b3);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		z-index: 2;
	}

	.tv-cab-window {
		position: absolute;
		left: 22%;
		top: 16%;
		width: 56%;
		height: 38%;
		border-radius: 0.4rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #dff6ff, #9cdcf3);
		border: 2px solid #2f727c;
		box-sizing: border-box;
	}

	.tv-headlight {
		position: absolute;
		right: 0.15rem;
		bottom: 0.6rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffe08a;
		border: 2px solid #c89355;
		box-sizing: border-box;
	}

	.tv-bumper {
		position: absolute;
		right: -0.3rem;
		bottom: -0.28rem;
		width: 0.7rem;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #5b5148;
	}

	.tv-bed {
		position: relative;
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 11.2rem;
		min-height: 5.6rem;
		padding: 0.38rem 0.42rem 1rem;
		border-radius: 0.55rem 0.55rem 0.5rem 0.5rem;
		border: 3px solid #a66f38;
		background: repeating-linear-gradient(90deg, #dca65f 0 1rem, #c98f4e 1rem 2rem);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.45),
			0 0.24rem 0 rgba(90, 55, 20, 0.2);
		box-sizing: border-box;
		z-index: 2;
	}

	.tv-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.12rem;
		width: 100%;
		min-height: 3.5rem;
	}

	.tv-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.05rem;
		height: 2.05rem;
		padding: 0;
		border: 0;
		border-radius: 0.55rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 130ms ease,
			background 130ms ease;
	}

	.tv-fruit:disabled {
		cursor: default;
	}

	.tv-fruit.counted {
		background: rgba(255, 247, 230, 0.9);
		box-shadow: inset 0 0 0 2px #e0ac3e;
	}

	.tv-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.tv-count {
		position: absolute;
		right: -0.25rem;
		top: -0.28rem;
		display: grid;
		place-items: center;
		min-width: 1.05rem;
		height: 1.05rem;
		padding: 0 0.15rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
		border: 1.5px solid #fffaf0;
		box-sizing: border-box;
	}

	.tv-bed-rail {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.42rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #8f5a2b;
		opacity: 0.5;
	}

	.tv-wheel {
		position: absolute;
		bottom: 0;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3d6 0 22%, #6b5a4a 24% 58%, #3f342b 60%);
		border: 2.5px solid #3a2f26;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 4;
	}

	.tv-wheel.w1 {
		left: 0.9rem;
	}

	.tv-wheel.w2 {
		right: 1.3rem;
	}

	.tv-ramp {
		display: block;
		flex: none;
		width: 2rem;
		height: 0.44rem;
		margin: 0 -0.35rem 0.85rem;
		border-radius: 0.3rem;
		border: 2px solid #8f5a2b;
		background: linear-gradient(180deg, #e0ad65, #a66f38);
		box-shadow: 0 0.12rem 0 rgba(90, 55, 20, 0.2);
		transform: rotate(18deg);
		box-sizing: border-box;
		z-index: 3;
	}

	.tv-crate {
		position: relative;
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 6.1rem;
		height: 5.7rem;
		border-radius: 0.65rem 0.65rem 0.8rem 0.8rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.12rem,
				transparent 0.12rem 1.45rem
			),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.26rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
		z-index: 2;
	}

	.tv-crate.bump {
		animation: sub-crate-bump 240ms ease;
	}

	.tv-crate.full {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0 0 0.2rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
	}

	.tv-crate-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.03rem;
		width: 86%;
	}

	.tv-mini {
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		animation: sub-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.tv-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tv-crate-front {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.46rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #8f5a2b;
		opacity: 0.5;
		z-index: 3;
	}

	.tv-crate-count {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.08rem 0.45rem;
		border-radius: 999px;
		background: #fff7ea;
		border: 2px solid #8f5a2b;
		color: #6b411c;
		font-size: 0.7rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
	}

	.tv-puff {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		z-index: 5;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow:
			0.6rem 0.2rem 0 -0.08rem #fffdf7,
			-0.55rem 0.26rem 0 -0.12rem #fffdf7;
		opacity: 0;
		animation: sub-puff 420ms ease-out forwards;
		pointer-events: none;
	}

	.tv-signs {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1rem;
		width: 100%;
		margin-top: auto;
		padding-bottom: 1.05rem;
	}

	.tv-sign {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 3.2rem;
		padding: 0 0 0.35rem;
		border-radius: 0.8rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #fffdf7, #e9f8fb);
		color: #28545c;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.24rem 0 #2f727c,
			0 0.4rem 0.55rem rgba(30, 60, 65, 0.2);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.tv-sign::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 1.05rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #8f5a2b;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.15);
	}

	.tv-sign:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.tv-sign:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.tv-sign:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.tv-sign.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.tv-sign.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	/* ── C — Pond count-back ───────────────────────────────────────────────── */
	.pb-stage {
		position: relative;
		min-height: 30rem;
		padding: 3.05rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #eaf7ff;
	}

	.pb-sky {
		position: absolute;
		inset: 0 0 48% 0;
		background: linear-gradient(180deg, #bfe6fb 0%, #eaf7ff 88%);
		pointer-events: none;
		z-index: 0;
	}

	.pb-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff3b0 0 38%, #ffd45e 62%);
		box-shadow: 0 0 0 0.45rem rgba(255, 222, 120, 0.32);
		z-index: 1;
		pointer-events: none;
	}

	.pb-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.15rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: sub-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.pb-cloud.c1 {
		left: 1.2rem;
		top: 1.1rem;
	}

	.pb-cloud.c2 {
		right: 5.6rem;
		top: 2.1rem;
		width: 2.6rem;
		height: 1.05rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.pb-hill {
		position: absolute;
		left: -10%;
		right: -10%;
		top: 31%;
		height: 38%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		background: linear-gradient(180deg, #a9dd8f, #7cc96a);
		z-index: 0;
		pointer-events: none;
	}

	.pb-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.pb-pond {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 4.6rem;
		height: 7rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #bfeaf2, #7bcfe0);
		border: 3px solid #e9fbfd;
		box-shadow: inset 0 0.2rem 0.5rem rgba(40, 110, 130, 0.25);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.pb-story {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 0.1rem;
	}

	.pb-story-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.18rem;
		min-width: 5.4rem;
		padding: 0.28rem 0.5rem 0.35rem;
		border-radius: 0.9rem;
		background: #fffaf0;
		border: 2px solid #e2c79b;
		box-shadow: 0 0.22rem 0 rgba(90, 55, 20, 0.15);
		box-sizing: border-box;
	}

	.pb-story-label {
		font-size: 0.58rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8a6a48;
		line-height: 1;
	}

	.pb-story-fruits {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1.25rem));
		gap: 0.08rem;
		justify-content: center;
	}

	.pb-story-fruit {
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
	}

	.pb-story-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-story-fruit.ghost {
		opacity: 0.32;
		filter: grayscale(0.45);
	}

	.pb-gone {
		border-style: dashed;
		background: #fff5f0;
	}

	.pb-gone .pb-story-label {
		color: #b06a5e;
	}

	.pb-minus {
		font-size: 1.6rem;
		font-weight: 900;
		color: #e4574f;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.pb-path-wrap {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		width: 100%;
		margin-top: 1.35rem;
	}

	.pb-path {
		display: grid;
		grid-template-columns: repeat(var(--cols), 2.9rem);
		justify-content: center;
		gap: 0.3rem;
	}

	.pb-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		border: 2.5px solid #e6cf9d;
		background: #fff3d6;
		color: #5a3b24;
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0 rgba(90, 60, 25, 0.18);
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease;
		z-index: 1;
	}

	.pb-stone:nth-child(4n + 2) {
		background: #ffe6df;
		border-color: #f0b5a9;
	}

	.pb-stone:nth-child(4n + 3) {
		background: #e3f4fb;
		border-color: #a9d3e6;
	}

	.pb-stone:nth-child(4n + 4) {
		background: #e8f6e1;
		border-color: #b4d9a7;
	}

	.pb-stone.trail {
		background: #ffe6ae;
		border-color: #e0ac3e;
		box-shadow:
			inset 0 0 0 2px #fff5d6,
			0 0.18rem 0 rgba(120, 80, 20, 0.24);
	}

	.pb-stone.current {
		z-index: 4;
		transform: translateY(-0.18rem) scale(1.08);
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.38),
			0 0.24rem 0 rgba(120, 80, 20, 0.24);
		animation: sub-stone-bounce 140ms ease;
	}

	.pb-stone.land {
		z-index: 4;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0.18rem 0 rgba(120, 80, 20, 0.26);
	}

	.pb-stone.good {
		z-index: 4;
		background: #dff5db;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 2px #f2fcef,
			0 0 0 0.24rem rgba(111, 191, 115, 0.4),
			0 0.18rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.pb-stone-num {
		position: relative;
		z-index: 1;
		line-height: 1;
	}

	.pb-frog {
		position: absolute;
		right: -0.55rem;
		bottom: -0.55rem;
		z-index: 5;
		width: 2.25rem;
		height: 1.95rem;
		pointer-events: none;
		filter: drop-shadow(0 0.12rem 0.14rem rgba(40, 60, 30, 0.25));
	}

	.pb-frog svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.pb-frog.hopping {
		animation: sub-frog-hop 140ms ease-in-out infinite;
	}

	.pb-frog.landed {
		animation: sub-frog-cheer 520ms ease;
	}

	.pb-frog.oops {
		animation: sub-shake 420ms ease;
	}

	.pb-cards {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin-top: auto;
		padding-bottom: 0.15rem;
	}

	.pb-card {
		display: grid;
		place-items: center;
		width: 4rem;
		height: 3.4rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #3f8f9a;
		background: linear-gradient(180deg, #fffdf7, #e9f8fb);
		color: #28545c;
		font: inherit;
		font-size: 1.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.24rem 0 #2f727c,
			0 0.4rem 0.55rem rgba(30, 60, 65, 0.18);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.pb-card:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.pb-card:not(:disabled):hover {
		transform: translateY(-0.14rem);
	}

	.pb-card:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.pb-card.chosen {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(245, 166, 35, 0.35),
			0 0.24rem 0 #b97b3c;
	}

	.pb-card.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
		animation: sub-good-hop 420ms ease;
	}

	.pb-card.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: sub-shake 420ms ease;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes sub-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes sub-spark {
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

	@keyframes sub-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes sub-shake {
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

	@keyframes sub-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.45rem) scale(0.4);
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

	@keyframes sub-basket-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		40% {
			transform: translateY(-0.25rem) scale(1.06);
		}
		70% {
			transform: translateY(0.04rem) scale(0.98);
		}
	}

	@keyframes sub-truck-bump {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-0.16rem);
		}
	}

	@keyframes sub-crate-bump {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.14rem) scale(1.04);
		}
	}

	@keyframes sub-puff {
		0% {
			opacity: 0.95;
			transform: translate(-50%, 0) scale(0.6);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -0.75rem) scale(1.2);
		}
	}

	@keyframes sub-stone-bounce {
		0% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.24rem) scale(1.1);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.08);
		}
	}

	@keyframes sub-frog-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.4rem) scale(1.08);
		}
	}

	@keyframes sub-frog-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.5rem) rotate(-8deg) scale(1.12);
		}
		65% {
			transform: translateY(-0.26rem) rotate(6deg) scale(1.06);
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
		min-width: 12rem;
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
		.mt-helper,
		.tv-helper,
		.pb-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.mt-stage {
			min-height: 27rem;
			padding: 0.65rem 0.35rem 0.6rem;
		}
		.mt-sun {
			right: 1rem;
			top: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.mt-cloud.c1 {
			left: 0.9rem;
			top: 1rem;
			width: 2.7rem;
			height: 1.05rem;
		}
		.mt-cloud.c2 {
			right: 4.2rem;
			top: 2.3rem;
			width: 2.2rem;
			height: 0.9rem;
		}
		.mt-blanket {
			left: 3%;
			right: 3%;
			top: 34%;
			bottom: 24%;
			background-size: 1.45rem 1.45rem;
		}
		.mt-order {
			font-size: 0.72rem;
			padding: 0.18rem 0.55rem;
			gap: 0.3rem;
		}
		.mt-order-num {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.9rem;
		}
		.mt-order-dot {
			width: 0.6rem;
			height: 0.6rem;
		}
		.mt-play {
			gap: 0.45rem;
			margin-top: 1.95rem;
		}
		.mt-tray {
			min-width: 7.2rem;
			max-width: 10.4rem;
			min-height: 6rem;
			padding: 0.5rem 0.35rem 0.45rem;
			border-width: 2.5px;
		}
		.mt-fruits {
			max-width: 9.3rem;
			min-height: 4rem;
			gap: 0.1rem;
		}
		.mt-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.mt-basket {
			width: 8.9rem;
			height: 7rem;
		}
		.mt-basket-body {
			border-width: 2.5px;
		}
		.mt-basket-rim {
			height: 0.9rem;
			border-width: 2.5px;
		}
		.mt-mini {
			width: 1.6rem;
			height: 1.6rem;
		}
		.mt-basket-count {
			font-size: 0.68rem;
			bottom: 0.4rem;
			border-width: 1.5px;
		}
		.mt-tags {
			gap: 0.55rem;
		}
		.mt-tag {
			width: 3.45rem;
			height: 3.1rem;
			font-size: 1.55rem;
			border-width: 2.5px;
		}
		.mt-tag-hole {
			top: 0.25rem;
			width: 0.38rem;
			height: 0.38rem;
		}

		/* B mobile */
		.tv-stage {
			min-height: 27rem;
			padding: 2.95rem 0.3rem 0.55rem;
		}
		.tv-sun {
			right: 1rem;
			top: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.tv-cloud.c1 {
			left: 0.9rem;
			top: 1rem;
			width: 2.7rem;
			height: 1.05rem;
		}
		.tv-cloud.c2 {
			right: 4.2rem;
			top: 2.3rem;
			width: 2.2rem;
			height: 0.9rem;
		}
		.tv-lever {
			font-size: 0.9rem;
			padding: 0.28rem 0.75rem 0.28rem 0.38rem;
			gap: 0.3rem;
			border-width: 2.5px;
		}
		.tv-lever-icon {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.85rem;
		}
		.tv-yard {
			margin-top: 1.15rem;
		}
		.tv-cab {
			width: 3.1rem;
			height: 3.5rem;
			border-width: 2.5px;
		}
		.tv-bed {
			width: 8.1rem;
			min-height: 4.6rem;
			padding: 0.3rem 0.26rem 0.82rem;
			border-width: 2.5px;
		}
		.tv-fruits {
			min-height: 2.7rem;
			gap: 0.08rem;
		}
		.tv-fruit {
			width: 1.5rem;
			height: 1.5rem;
		}
		.tv-count {
			min-width: 0.85rem;
			height: 0.85rem;
			font-size: 0.52rem;
			right: -0.2rem;
			top: -0.22rem;
		}
		.tv-bed-rail {
			bottom: 0.32rem;
			height: 0.24rem;
		}
		.tv-wheel {
			width: 1.15rem;
			height: 1.15rem;
			border-width: 2px;
		}
		.tv-wheel.w1 {
			left: 0.45rem;
		}
		.tv-wheel.w2 {
			right: 0.65rem;
		}
		.tv-truck {
			padding-bottom: 0.45rem;
		}
		.tv-ramp {
			width: 1.3rem;
			height: 0.34rem;
			margin: 0 -0.25rem 0.65rem;
			border-width: 1.5px;
		}
		.tv-crate {
			width: 4.55rem;
			height: 4.5rem;
			border-width: 2.5px;
		}
		.tv-mini {
			width: 1.22rem;
			height: 1.22rem;
		}
		.tv-crate-front {
			bottom: 0.36rem;
			height: 0.25rem;
		}
		.tv-crate-count {
			font-size: 0.6rem;
			bottom: 0.46rem;
			padding: 0.05rem 0.3rem;
			border-width: 1.5px;
		}
		.tv-signs {
			gap: 0.65rem;
			padding-bottom: 0.95rem;
		}
		.tv-sign {
			width: 3.35rem;
			height: 2.65rem;
			font-size: 1.5rem;
			border-width: 2.5px;
		}
		.tv-sign::after {
			width: 0.34rem;
			height: 0.85rem;
		}
		.tv-road {
			top: 54%;
			height: 2.2rem;
		}

		/* C mobile */
		.pb-stage {
			min-height: 27rem;
			padding: 2.95rem 0.3rem 0.55rem;
		}
		.pb-sun {
			right: 1rem;
			top: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.pb-cloud.c1 {
			left: 0.9rem;
			top: 1rem;
			width: 2.7rem;
			height: 1.05rem;
		}
		.pb-cloud.c2 {
			right: 4.2rem;
			top: 2.3rem;
			width: 2.2rem;
			height: 0.9rem;
		}
		.pb-story {
			gap: 0.35rem;
		}
		.pb-story-card {
			min-width: 4.5rem;
			padding: 0.22rem 0.32rem 0.28rem;
		}
		.pb-story-fruits {
			grid-template-columns: repeat(var(--cols), minmax(0, 1.05rem));
			gap: 0.05rem;
		}
		.pb-story-fruit {
			width: 1.05rem;
			height: 1.05rem;
		}
		.pb-minus {
			font-size: 1.3rem;
		}
		.pb-pond {
			bottom: 4rem;
			height: 8.4rem;
		}
		.pb-path-wrap {
			margin-top: 1rem;
		}
		.pb-path {
			grid-template-columns: repeat(var(--cols), 2.35rem);
			gap: 0.2rem;
		}
		.pb-stone {
			width: 2.35rem;
			height: 2.35rem;
			font-size: 1rem;
			border-width: 2px;
		}
		.pb-frog {
			width: 1.75rem;
			height: 1.55rem;
			right: -0.42rem;
			bottom: -0.42rem;
		}
		.pb-cards {
			gap: 0.5rem;
		}
		.pb-card {
			width: 3.35rem;
			height: 2.8rem;
			font-size: 1.5rem;
			border-width: 2.5px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mt-pip,
		.tv-pip,
		.pb-pip,
		.mt-fruit,
		.mt-basket,
		.mt-basket-rim,
		.mt-tag,
		.tv-lever,
		.tv-fruit,
		.tv-sign,
		.tv-truck,
		.tv-crate,
		.pb-stone,
		.pb-frog,
		.pb-card {
			transition: none;
		}
		.mt-spark,
		.tv-spark,
		.pb-spark,
		.mt-cloud,
		.tv-cloud,
		.pb-cloud,
		.mt-basket.bounce,
		.mt-mini,
		.tv-truck.bump,
		.tv-crate.bump,
		.tv-mini,
		.tv-puff,
		.mt-tag.good,
		.mt-tag.wrong,
		.tv-sign.good,
		.tv-sign.wrong,
		.pb-stone.current,
		.pb-stone.good,
		.pb-frog.hopping,
		.pb-frog.landed,
		.pb-frog.oops,
		.pb-card.good,
		.pb-card.wrong {
			animation: none;
		}
		.mt-burst,
		.tv-burst,
		.pb-burst,
		.tv-puff {
			display: none;
		}
		.mt-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
