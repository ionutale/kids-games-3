<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Skip count redesign, round 1 (mechanics).
	 * Three genuinely different redesign mechanics over the same four demo boards
	 * (levels 1, 4, 7, 10), reusing only the approved shared realistic fruit.* stickers:
	 *   A Kangaroo's skip-count trail — tap the next multiple post on the outback trail; the CSS kangaroo hops there.
	 *   B Honeycomb number chart    — find and tap the next skip-count number on the 5 × 10 chart of 1–50.
	 *   C Skip-count fruit crates   — drag (or tap) the next crate of step fruit onto the empty spot at the market stall.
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
		chartCells,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		trailPosts,
		type PrototypeMechanicKey
	} from '#lib/skip-count-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const KEYS: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const CELLS = chartCells();
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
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
	const ktTimers = makeTimers();
	const hcTimers = makeTimers();
	const fcTimers = makeTimers();

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/skip-count', { locale }));

	const goal = $derived(m.skip_desc());
	const promptText = $derived(m.skip_prompt({ n: 2 }));
	const hintText = $derived(m.skip_hint({ n: 2 }));

	// ── A — Kangaroo's skip-count trail ─────────────────────────────────────
	let ktBoard = $state(0);
	let ktPips = $state<boolean[]>([false, false, false]);
	let ktDone = $state(false);
	let ktFeedback = $state<'correct' | 'wrong' | null>(null);
	let ktWrong = $state<number | null>(null);
	let ktRight = $state<number | null>(null);
	let ktMisses = $state(0);

	const ktCurrent = $derived(DEMO_BOARDS[ktBoard] ?? DEMO_BOARDS[0]);
	const ktPosts = $derived(trailPosts(ktCurrent));
	const ktLastShown = $derived(ktCurrent.shown[ktCurrent.shown.length - 1]);
	const ktCorrect = $derived(ktFeedback === 'correct' && ktRight !== null);
	const ktRooPos = $derived(ktCorrect && ktRight !== null ? ktRight : ktLastShown);
	const ktHelper = $derived.by(() => {
		if (ktCorrect) return `${ktCurrent.answer} comes next — count by ${ktCurrent.step}s!`;
		return `Hop along the trail and count by ${ktCurrent.step}s. Tap the post that comes next.`;
	});

	function ktStart(): void {
		ktTimers.clear();
		ktBoard = 0;
		ktPips = [false, false, false];
		ktDone = false;
		ktFeedback = null;
		ktWrong = null;
		ktRight = null;
		ktMisses = 0;
	}
	function ktAnswer(value: number): void {
		if (ktDone || ktFeedback !== null) return;
		if (value <= ktLastShown) return;
		if (value === ktCurrent.answer) {
			ktWrong = null;
			ktRight = value;
			ktFeedback = 'correct';
			ktTimers.later(ADVANCE_MS, () => {
				if (ktBoard < TOTAL_HONEY_PIPS) {
					ktPips = ktPips.map((done, index) => (index === ktBoard ? true : done));
				}
				ktFeedback = null;
				ktRight = null;
				if (ktBoard + 1 >= TOTAL_DEMO_BOARDS) ktDone = true;
				else ktBoard += 1;
			});
		} else {
			ktRight = null;
			ktWrong = value;
			ktFeedback = 'wrong';
			ktMisses += 1;
			ktTimers.later(WRONG_MS, () => {
				ktFeedback = null;
				ktWrong = null;
			});
		}
	}

	// ── B — Honeycomb number chart ──────────────────────────────────────────
	let hcBoard = $state(0);
	let hcPips = $state<boolean[]>([false, false, false]);
	let hcDone = $state(false);
	let hcFeedback = $state<'correct' | 'wrong' | null>(null);
	let hcWrong = $state<number | null>(null);
	let hcRight = $state<number | null>(null);
	let hcMisses = $state(0);

	const hcCurrent = $derived(DEMO_BOARDS[hcBoard] ?? DEMO_BOARDS[0]);
	const hcLastShown = $derived(hcCurrent.shown[hcCurrent.shown.length - 1]);
	const hcCorrect = $derived(hcFeedback === 'correct' && hcRight !== null);
	const hcHelper = $derived.by(() => {
		if (hcCorrect)
			return `${hcCurrent.answer} comes next — count by ${hcCurrent.step}s on the chart!`;
		return `Find the next number on the number chart — count by ${hcCurrent.step}s from ${hcLastShown}.`;
	});

	function hcStart(): void {
		hcTimers.clear();
		hcBoard = 0;
		hcPips = [false, false, false];
		hcDone = false;
		hcFeedback = null;
		hcWrong = null;
		hcRight = null;
		hcMisses = 0;
	}
	function hcAnswer(value: number): void {
		if (hcDone || hcFeedback !== null) return;
		if (value <= hcLastShown) return;
		if (value === hcCurrent.answer) {
			hcWrong = null;
			hcRight = value;
			hcFeedback = 'correct';
			hcTimers.later(ADVANCE_MS, () => {
				if (hcBoard < TOTAL_HONEY_PIPS) {
					hcPips = hcPips.map((done, index) => (index === hcBoard ? true : done));
				}
				hcFeedback = null;
				hcRight = null;
				if (hcBoard + 1 >= TOTAL_DEMO_BOARDS) hcDone = true;
				else hcBoard += 1;
			});
		} else {
			hcRight = null;
			hcWrong = value;
			hcFeedback = 'wrong';
			hcMisses += 1;
			hcTimers.later(WRONG_MS, () => {
				hcFeedback = null;
				hcWrong = null;
			});
		}
	}

	// ── C — Skip-count fruit crates ─────────────────────────────────────────
	let fcBoard = $state(0);
	let fcPips = $state<boolean[]>([false, false, false]);
	let fcDone = $state(false);
	let fcFeedback = $state<'correct' | 'wrong' | null>(null);
	let fcWrong = $state<number | null>(null);
	let fcRight = $state<number | null>(null);
	let fcMisses = $state(0);
	let fcDragValue = $state<number | null>(null);
	let fcDragActive = $state(false);
	let fcHover = $state(false);
	let fcGhost = $state<{ x: number; y: number } | null>(null);
	let fcPointerId = -1;
	let fcStartX = 0;
	let fcStartY = 0;
	let fcMoved = false;
	let fcSuppressClick = false;

	const fcCurrent = $derived(DEMO_BOARDS[fcBoard] ?? DEMO_BOARDS[0]);
	const fcCorrect = $derived(fcFeedback === 'correct' && fcRight !== null);
	const fcMinis = $derived(Array.from({ length: fcCurrent.step }, (_, index) => index));
	const fcHelper = $derived.by(() => {
		if (fcCorrect) return `${fcCurrent.answer} — one more crate of ${fcCurrent.step}s!`;
		return `Count the fruit crates by ${fcCurrent.step}s. Drag the next crate onto the empty spot — or just tap it.`;
	});

	function resetFcDrag(): void {
		fcPointerId = -1;
		fcMoved = false;
		fcSuppressClick = false;
		fcDragActive = false;
		fcDragValue = null;
		fcHover = false;
		fcGhost = null;
	}
	function fcStart(): void {
		fcTimers.clear();
		fcBoard = 0;
		fcPips = [false, false, false];
		fcDone = false;
		fcFeedback = null;
		fcWrong = null;
		fcRight = null;
		fcMisses = 0;
		resetFcDrag();
	}
	function fcAnswer(value: number): void {
		if (fcDone || fcFeedback !== null) return;
		if (value === fcCurrent.answer) {
			fcWrong = null;
			fcRight = value;
			fcFeedback = 'correct';
			fcTimers.later(ADVANCE_MS, () => {
				if (fcBoard < TOTAL_HONEY_PIPS) {
					fcPips = fcPips.map((done, index) => (index === fcBoard ? true : done));
				}
				fcFeedback = null;
				fcRight = null;
				if (fcBoard + 1 >= TOTAL_DEMO_BOARDS) fcDone = true;
				else fcBoard += 1;
			});
		} else {
			fcRight = null;
			fcWrong = value;
			fcFeedback = 'wrong';
			fcMisses += 1;
			fcTimers.later(WRONG_MS, () => {
				fcFeedback = null;
				fcWrong = null;
			});
		}
	}
	function fcDown(event: PointerEvent, value: number): void {
		if (fcDone || fcFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		resetFcDrag();
		if (fcDone || fcFeedback !== null) return;
		fcPointerId = event.pointerId;
		fcStartX = event.clientX;
		fcStartY = event.clientY;
		fcDragValue = value;
	}
	function fcMove(event: PointerEvent): void {
		if (fcDragValue === null || event.pointerId !== fcPointerId) return;
		if (fcDone || fcFeedback !== null) {
			resetFcDrag();
			return;
		}
		if (!fcMoved) {
			const dx = event.clientX - fcStartX;
			const dy = event.clientY - fcStartY;
			if (Math.hypot(dx, dy) <= 8) return;
			fcMoved = true;
			fcDragActive = true;
			fcSuppressClick = true;
		}
		fcGhost = { x: event.clientX, y: event.clientY };
		const slot = document.querySelector('.fc-slot');
		if (slot) {
			const rect = slot.getBoundingClientRect();
			fcHover =
				event.clientX >= rect.left &&
				event.clientX <= rect.right &&
				event.clientY >= rect.top &&
				event.clientY <= rect.bottom;
		}
	}
	function fcUp(event: PointerEvent): void {
		if (fcDragValue === null || event.pointerId !== fcPointerId) return;
		const value = fcDragValue;
		const wasDrag = fcDragActive;
		const slot = document.querySelector('.fc-slot');
		let overSlot = false;
		if (slot) {
			const rect = slot.getBoundingClientRect();
			overSlot =
				event.clientX >= rect.left &&
				event.clientX <= rect.right &&
				event.clientY >= rect.top &&
				event.clientY <= rect.bottom;
		}
		resetFcDrag();
		if (wasDrag) {
			fcSuppressClick = true;
			if (overSlot) fcAnswer(value);
		}
	}
	function fcCancel(event: PointerEvent): void {
		if (fcDragValue === null || event.pointerId !== fcPointerId) return;
		resetFcDrag();
	}
	function fcClick(value: number): void {
		if (fcSuppressClick) {
			fcSuppressClick = false;
			return;
		}
		fcAnswer(value);
	}
	function onWindowPointerMove(event: PointerEvent): void {
		if (iteration === 'C') fcMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		if (iteration === 'C') fcUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		if (iteration === 'C') fcCancel(event);
	}

	// ── Variant switching, reset, state panel ───────────────────────────────
	function resetActive(): void {
		if (iteration === 'A') ktStart();
		else if (iteration === 'B') hcStart();
		else fcStart();
	}
	function resetAll(): void {
		ktStart();
		hcStart();
		fcStart();
	}
	function goVariant(next: PrototypeMechanicKey): void {
		resetAll();
		iteration = next;
		if (typeof window !== 'undefined') {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', next);
			history.replaceState(history.state, '', url);
		}
	}
	function cycleVariant(delta: number): void {
		const index = KEYS.indexOf(iteration);
		const next = KEYS[(index + delta + KEYS.length) % KEYS.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		const tag = (event.target as HTMLElement | null)?.tagName ?? '';
		if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		ktTimers.clear();
		hcTimers.clear();
		fcTimers.clear();
		resetFcDrag();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				label: 'Hopped',
				board: ktDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${ktBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: ktDone ? '—' : `${ktCurrent.shown.join(' · ')} · ?`,
				progress: ktDone ? '—' : ktCorrect ? '1 / 1' : '0 / 1',
				choice: ktDone
					? '—'
					: ktCorrect && ktRight !== null
						? `Hopped to ${ktRight} ✓`
						: ktWrong !== null
							? `Hopped to ${ktWrong} · not next`
							: '—',
				result: ktDone ? 'done' : (ktFeedback ?? 'idle'),
				misses: ktMisses
			};
		}
		if (iteration === 'B') {
			return {
				label: 'Found',
				board: hcDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${hcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: hcDone ? '—' : `${hcCurrent.shown.join(' · ')} · ?`,
				progress: hcDone ? '—' : hcCorrect ? '1 / 1' : '0 / 1',
				choice: hcDone
					? '—'
					: hcCorrect && hcRight !== null
						? `Found ${hcRight} ✓`
						: hcWrong !== null
							? `Found ${hcWrong} · not next`
							: '—',
				result: hcDone ? 'done' : (hcFeedback ?? 'idle'),
				misses: hcMisses
			};
		}
		return {
			label: 'Stacked',
			board: fcDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${fcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: fcDone ? '—' : `${fcCurrent.shown.join(' · ')} · ?`,
			progress: fcDone ? '—' : fcCorrect ? '1 / 1' : '0 / 1',
			choice: fcDone
				? '—'
				: fcCorrect && fcRight !== null
					? `Stacked ${fcRight} ✓`
					: fcWrong !== null
						? `Stacked ${fcWrong} · not next`
						: '—',
			result: fcDone ? 'done' : (fcFeedback ?? 'idle'),
			misses: fcMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Skip count redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Skip count — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: <code>skip_name</code> “
			<strong>{m.skip_name()}</strong>”, <code>choice</code> / <code>numberRow</code>, prompt
			<code>skip_prompt</code> (
			<strong class="proto-prompt">“{promptText}”</strong> for n=2) and hint <code>skip_hint</code>
			( <strong class="proto-hint">“{hintText}”</strong> for n=2). Same four demo boards mirror the
			level ladder — Board 1 Level 1 / step 2 / apple / shown [2, 4] → answer 6 (options 8, 6) ·
			trail 0–10, Board 2 Level 4 / step 5 / banana / shown [15, 20] → answer 25 (options 30, 25) ·
			trail 0–35, Board 3 Level 7 / step 10 / lemon / shown [30, 40] → answer 50 (options 60, 50) ·
			trail 0–70, Board 4 Level 10 mixed / step 5 / watermelon / shown [5, 10, 15] → answer 20
			(options 25, 18, 20) · trail 0–30 — with the 10 approved shared realistic <code>fruit.*</code>
			stickers (no new stickers, art keys or messages; the optional shared bunny
			<code>face.happy</code>
			is not used in this round). <strong>A Kangaroo's skip-count trail</strong> — a warm sunny
			Australian meadow/outback trail with glowing sun, drifting clouds, layered hills, grass, a
			curving red-earth trail, gum trees, bushes, flowers and a wooden sign showing <code>+2</code>
			/
			<code>+5</code> / <code>+10</code>: the trail is a row of stepping posts for every multiple of
			the step from 0 to trailMax, shown posts are honey-marked ✓ with dotted <code>+step</code>
			arcs and a cute CSS kangaroo (ears, snout, tail, feet, pouch) sits on the last shown post. Tap the
			next post — the kangaroo hops there with a bounce, landing post greens with 6 sparks.
			<strong>B Honeycomb number chart</strong> — a sunny garden/classroom corner with a
			wooden-framed 5 × 10 number chart of 1–50 on an easel, honeycomb/beehive motifs and little CSS
			bees drifting: the current skip-count row shows on a small top strip, shown numbers are
			honey-lit ✓ and cells past the last shown are tappable. Tap the next skip-count number — that
			cell flips green with ✓, a honey <code>+step</code> ribbon appears and 6 sparks pop.
			<strong>C Skip-count fruit crates</strong> — a market stall with striped scalloped awning,
			bunting, wooden counter, sunny sky/clouds and a chalkboard showing <code>+step</code>: each
			shown number is a crate holding <code>step</code> realistic fruit minis with a wooden numeral
			plaque beside an empty dashed next-crate spot. Drag or tap an option crate onto the spot — its
			<code>step</code> fruit minis pop in staggered 45 ms, the plaque greens, a <code>+step</code>
			honey badge and 6 sparks appear. Wrong attempts always show coral + <code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right answers give 6 sparks,
			<code>correctTap</code> “Yes!”, a 1040 ms hold before the honey pip fills (three honey pips fill
			after boards 1–3; board 4 shows the win card with Confetti, apple + watermelon and Play again).
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Skip count mechanics">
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
				{#if ktDone}
					<div class="proto-done">
						<Confetti />
						<div class="kt-win-art" aria-hidden="true">
							<span class="kt-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="kt-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="kt-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ktStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {ktBoard + 1} of {TOTAL_DEMO_BOARDS} · {ktCurrent.label}
					</p>
					<h2 class="proto-title">{m.skip_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="kt-helper" class:good={ktCorrect}>{ktHelper}</p>
					<div class="kt-pips" aria-hidden="true">
						{#each ktPips as done, index (index)}
							<span class="kt-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="kt-stage" data-feedback={ktFeedback ?? ''} data-board={ktBoard + 1}>
						<span class="kt-sky" aria-hidden="true"></span>
						<span class="kt-sun" aria-hidden="true"></span>
						<span class="kt-cloud c1" aria-hidden="true"></span>
						<span class="kt-cloud c2" aria-hidden="true"></span>
						<span class="kt-hill back" aria-hidden="true"></span>
						<span class="kt-hill front" aria-hidden="true"></span>
						<svg
							class="kt-trail"
							viewBox="0 0 600 140"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							<path
								d="M-10,110 C110,35 210,128 310,62 C410,0 500,110 610,48"
								fill="none"
								stroke="#c98550"
								stroke-width="34"
								stroke-linecap="round"
							></path>
							<path
								d="M-10,110 C110,35 210,128 310,62 C410,0 500,110 610,48"
								fill="none"
								stroke="#e2a873"
								stroke-width="22"
								stroke-linecap="round"
								stroke-dasharray="2 14"
							></path>
						</svg>
						<span class="kt-ground" aria-hidden="true"></span>
						<span class="kt-tree t1" aria-hidden="true">
							<i class="kt-trunk"></i>
							<i class="kt-canopy a"></i><i class="kt-canopy b"></i><i class="kt-canopy c"></i>
						</span>
						<span class="kt-tree t2" aria-hidden="true">
							<i class="kt-trunk"></i>
							<i class="kt-canopy a"></i><i class="kt-canopy b"></i><i class="kt-canopy c"></i>
						</span>
						<span class="kt-bush b1" aria-hidden="true"></span>
						<span class="kt-bush b2" aria-hidden="true"></span>
						<i class="kt-flower f1" aria-hidden="true"></i>
						<i class="kt-flower f2" aria-hidden="true"></i>
						<i class="kt-flower f3" aria-hidden="true"></i>
						<i class="kt-flower f4" aria-hidden="true"></i>
						<span class="kt-sign" aria-hidden="true">+{ktCurrent.step}</span>
						<div class="kt-posts" role="group" aria-label="Skip-count trail posts">
							{#each ktPosts as value (value)}
								{@const shown = ktCurrent.shown.includes(value)}
								{@const isAnswer = ktCorrect && ktRight === value}
								{@const isWrong = ktFeedback === 'wrong' && ktWrong === value}
								{@const rooHere = value === ktRooPos}
								{@const shownIndex = ktCurrent.shown.indexOf(value)}
								<div class="kt-post-slot" data-post={value}>
									{#if shownIndex > 0}
										<span
											class="kt-arc"
											data-from={ktCurrent.shown[shownIndex - 1]}
											data-to={value}
											aria-hidden="true"
										>
											<span class="kt-arc-label">+{ktCurrent.step}</span>
										</span>
									{/if}
									{#if rooHere}
										<span class="kt-kangaroo" class:hop={ktCorrect} aria-hidden="true">
											<i class="kt-tail"></i>
											<i class="kt-foot l"></i>
											<i class="kt-foot r"></i>
											<i class="kt-body"></i>
											<i class="kt-pouch"></i>
											<i class="kt-ear l"></i>
											<i class="kt-ear r"></i>
											<i class="kt-head"></i>
											<i class="kt-eye"></i>
											<i class="kt-snout"></i>
											<i class="kt-nose"></i>
										</span>
									{/if}
									<button
										class="kt-post"
										class:visited={shown}
										class:history={value <= ktLastShown && !shown}
										class:good={isAnswer}
										class:wrong={isWrong}
										class:roo-post={rooHere}
										type="button"
										data-value={value}
										data-post={value}
										aria-label={`Post ${value}`}
										disabled={ktFeedback !== null || value <= ktLastShown}
										onclick={() => ktAnswer(value)}
									>
										<span class="kt-post-num">{value}</span>
										{#if shown || isAnswer}
											<span class="kt-tick" aria-hidden="true">✓</span>
										{/if}
									</button>
									{#if isAnswer}
										<span class="kt-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="kt-spark"
													style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
							{/each}
						</div>
					</div>
					<p
						class="feedback kt-feedback"
						class:good={ktFeedback === 'correct'}
						class:retry={ktFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ktFeedback === 'correct'}{m.correctTap()}{:else if ktFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if hcDone}
					<div class="proto-done">
						<Confetti />
						<div class="hc-win-art" aria-hidden="true">
							<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="hc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="hc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={hcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {hcBoard + 1} of {TOTAL_DEMO_BOARDS} · {hcCurrent.label}
					</p>
					<h2 class="proto-title">{m.skip_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="hc-helper" class:good={hcCorrect}>{hcHelper}</p>
					<div class="hc-pips" aria-hidden="true">
						{#each hcPips as done, index (index)}
							<span class="hc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="hc-stage" data-feedback={hcFeedback ?? ''} data-board={hcBoard + 1}>
						<span class="hc-sky" aria-hidden="true"></span>
						<span class="hc-sun" aria-hidden="true"></span>
						<span class="hc-cloud c1" aria-hidden="true"></span>
						<span class="hc-cloud c2" aria-hidden="true"></span>
						<span class="hc-hill back" aria-hidden="true"></span>
						<span class="hc-hill front" aria-hidden="true"></span>
						<span class="hc-ground" aria-hidden="true"></span>
						<span class="hc-shelf" aria-hidden="true"></span>
						<span class="hc-hive" aria-hidden="true">
							<i class="hc-hive-top"></i>
							<i class="hc-hive-door"></i>
						</span>
						<span class="hc-comb c1" aria-hidden="true"></span>
						<span class="hc-comb c2" aria-hidden="true"></span>
						<span class="hc-comb c3" aria-hidden="true"></span>
						<span class="hc-bee b1" aria-hidden="true"><i></i></span>
						<span class="hc-bee b2" aria-hidden="true"><i></i></span>
						<span class="hc-bee b3" aria-hidden="true"><i></i></span>
						<div class="hc-top">
							<div class="hc-strip" aria-label="Current skip-count row">
								{hcCurrent.shown.join(' · ')} · ?
							</div>
							{#if hcCorrect && hcRight !== null}
								<span class="hc-chip">+{hcCurrent.step}</span>
							{/if}
						</div>
						<div class="hc-board">
							<div class="hc-chart" role="group" aria-label={`Number chart 1 to ${CELLS.length}`}>
								{#each CELLS as n (n)}
									{@const lit = hcCurrent.shown.includes(n)}
									{@const isRight = hcCorrect && hcRight === n}
									{@const isWrong = hcFeedback === 'wrong' && hcWrong === n}
									<button
										class="hc-cell"
										class:lit
										class:history={n <= hcLastShown && !lit}
										class:good={isRight}
										class:wrong={isWrong}
										type="button"
										data-cell={n}
										data-value={n}
										aria-label={`Number ${n}`}
										disabled={hcFeedback !== null || n <= hcLastShown}
										onclick={() => hcAnswer(n)}
									>
										<span class="hc-cell-num">{n}</span>
										{#if lit || isRight}
											<span class="hc-tick" aria-hidden="true">✓</span>
										{/if}
										{#if isRight}
											<span class="hc-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="hc-spark"
														style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback hc-feedback"
						class:good={hcFeedback === 'correct'}
						class:retry={hcFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if hcFeedback === 'correct'}{m.correctTap()}{:else if hcFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'C'}
				{#if fcDone}
					<div class="proto-done">
						<Confetti />
						<div class="fc-win-art" aria-hidden="true">
							<span class="fc-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="fc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="fc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={fcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {fcBoard + 1} of {TOTAL_DEMO_BOARDS} · {fcCurrent.label}
					</p>
					<h2 class="proto-title">{m.skip_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="fc-helper" class:good={fcCorrect}>{fcHelper}</p>
					<div class="fc-pips" aria-hidden="true">
						{#each fcPips as done, index (index)}
							<span class="fc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="fc-stage" data-feedback={fcFeedback ?? ''} data-board={fcBoard + 1}>
						<span class="fc-sky" aria-hidden="true"></span>
						<span class="fc-sun" aria-hidden="true"></span>
						<span class="fc-cloud c1" aria-hidden="true"></span>
						<span class="fc-cloud c2" aria-hidden="true"></span>
						<span class="fc-hill back" aria-hidden="true"></span>
						<span class="fc-hill front" aria-hidden="true"></span>
						<span class="fc-ground" aria-hidden="true"></span>
						<div class="fc-stall" aria-hidden="true">
							<i class="fc-awning"></i>
							<i class="fc-valance">
								<b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b>
							</i>
							<i class="fc-pole left"></i>
							<i class="fc-pole right"></i>
							<span class="fc-bunting">
								<i></i><i></i><i></i><i></i><i></i><i></i>
							</span>
							<span class="fc-sign">+{fcCurrent.step}</span>
							<i class="fc-counter"></i>
						</div>
						<div class="fc-play">
							<div class="fc-stack" role="group" aria-label="Fruit crates counted so far">
								{#each fcCurrent.shown as value (value)}
									<div class="fc-crate shown" data-value={value}>
										<div
											class="fc-fruit-grid"
											role="img"
											aria-label={`${fcCurrent.step} ${fcCurrent.fruitPlural} in the crate for ${value}`}
										>
											{#each fcMinis as fi (fi)}
												<span class="fc-mini" data-mini-index={fi}>
													<FruitArt fruit={fcCurrent.fruit} i={fi} />
												</span>
											{/each}
										</div>
										<span class="fc-plaque">{value}</span>
									</div>
								{/each}
								<div
									class="fc-slot"
									class:hot={fcDragActive && fcHover}
									class:won={fcCorrect}
									class:good={fcCorrect}
									class:filled={fcCorrect}
									data-value={fcCorrect && fcRight !== null ? fcRight : ''}
									aria-label={fcCorrect && fcRight !== null
										? `Next crate spot: ${fcRight}`
										: 'Empty next crate spot'}
								>
									{#if fcCorrect && fcRight !== null}
										<div class="fc-crate landed good" data-value={fcRight}>
											<div
												class="fc-fruit-grid"
												role="img"
												aria-label={`${fcCurrent.step} ${fcCurrent.fruitPlural} in the next crate`}
											>
												{#each fcMinis as fi (fi)}
													<span
														class="fc-mini"
														data-mini-index={fi}
														data-delay={fi * 45}
														style={`animation-delay:${fi * 45}ms;--fc-delay:${fi * 45}ms`}
													>
														<FruitArt fruit={fcCurrent.fruit} i={fi} />
													</span>
												{/each}
											</div>
											<span class="fc-plaque">{fcRight}</span>
										</div>
										<span class="fc-badge" aria-hidden="true">+{fcCurrent.step}</span>
										<span class="fc-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="fc-spark"
													style={`--sx:${spark.x};--sy:${spark.y};--sr:${spark.r};--sd:${spark.d}ms`}
												></i>
											{/each}
										</span>
									{:else}
										<span class="fc-slot-empty" aria-hidden="true">+</span>
										<span class="fc-slot-label">Next crate</span>
									{/if}
								</div>
							</div>
							<div class="fc-options" role="group" aria-label="Choose the next fruit crate">
								{#each fcCurrent.options as option (option)}
									<button
										class="fc-option"
										class:good={fcCorrect && fcRight === option}
										class:wrong={fcFeedback === 'wrong' && fcWrong === option}
										class:dimmed={fcDragActive && fcDragValue === option}
										type="button"
										data-value={option}
										aria-label={`Crate ${option}`}
										disabled={fcFeedback !== null}
										onpointerdown={(event) => fcDown(event, option)}
										onclick={() => fcClick(option)}
									>
										<span class="fc-option-lid" aria-hidden="true"></span>
										<span class="fc-plaque">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback fc-feedback"
						class:good={fcFeedback === 'correct'}
						class:retry={fcFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if fcFeedback === 'correct'}{m.correctTap()}{:else if fcFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt data-state="progress-label">{statePanel.label}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Skip count">
		<h2>
			Fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused (no new stickers, art keys
				or messages in this mechanics round); the optional shared bunny <code>face.happy</code> is
				not used — legacy <code>FruitArt</code> SVG stays as fallback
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

{#if iteration === 'C' && fcGhost && fcDragActive && fcDragValue !== null}
	<span class="fc-ghost" style={`left:${fcGhost.x}px; top:${fcGhost.y}px;`} aria-hidden="true">
		<span>{fcDragValue}</span>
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

	.proto-banner .proto-prompt {
		color: #6b4218;
	}

	.proto-banner .proto-hint {
		color: #5d4a7a;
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
		font: inherit;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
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
	.proto-reset:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.kt-win-art,
	.hc-win-art,
	.fc-win-art {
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

	.kt-win-cue,
	.hc-win-cue,
	.fc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.kt-win-cue :global(svg),
	.hc-win-cue :global(svg),
	.fc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kt-win-stars,
	.hc-win-stars,
	.fc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.kt-win-stars span:nth-child(2),
	.hc-win-stars span:nth-child(2),
	.fc-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, bursts ─────────────────────────────────────── */
	.kt-helper,
	.hc-helper,
	.fc-helper {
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
		line-height: 1.3;
		text-align: center;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.kt-helper.good,
	.hc-helper.good,
	.fc-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.kt-pips,
	.hc-pips,
	.fc-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0 0 0.45rem;
	}

	.kt-pip,
	.hc-pip,
	.fc-pip {
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #e6cfa8;
		box-sizing: border-box;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.kt-pip.full,
	.hc-pip.full,
	.fc-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.kt-burst,
	.hc-burst,
	.fc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 6;
	}

	.kt-spark,
	.hc-spark,
	.fc-spark {
		position: absolute;
		left: -0.22rem;
		top: -0.22rem;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 1px #e0ac3e;
		animation: skip-spark 620ms ease-out both;
		animation-delay: var(--sd, 0ms);
	}

	.kt-spark:nth-child(2n),
	.hc-spark:nth-child(2n),
	.fc-spark:nth-child(2n) {
		background: #f5a623;
	}

	.kt-spark:nth-child(3n),
	.hc-spark:nth-child(3n),
	.fc-spark:nth-child(3n) {
		background: #6fbf73;
		box-shadow: 0 0 0 1px #4f9a55;
	}

	/* ── A — Kangaroo's skip-count trail ──────────────────────────────────── */
	.kt-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		min-height: 24rem;
		padding: 0.8rem 0.55rem 0.9rem;
		border-radius: 1.25rem;
		border: 2px solid #eddcc0;
		background: linear-gradient(180deg, #bfe6ff 0%, #e3f4ff 46%, #d6efb7 64%, #9fd07c 100%);
		box-sizing: border-box;
	}

	.kt-sky,
	.hc-sky,
	.fc-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #8fd0f7 0%, #cdeeff 52%, transparent 75%);
		pointer-events: none;
	}

	.kt-sun,
	.hc-sun,
	.fc-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.9rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0 0%, #ffd66e 58%, #f5a623 100%);
		box-shadow: 0 0 1.3rem rgba(255, 206, 92, 0.85);
		pointer-events: none;
		animation: skip-sun-glow 3.4s ease-in-out infinite;
	}

	.kt-cloud,
	.hc-cloud,
	.fc-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow: 0.9rem -0.45rem 0 0.05rem #ffffff;
		pointer-events: none;
		animation: skip-cloud-drift 7s ease-in-out infinite alternate;
	}

	.kt-cloud.c1,
	.hc-cloud.c1,
	.fc-cloud.c1 {
		left: 1.2rem;
		top: 1.5rem;
	}

	.kt-cloud.c2,
	.hc-cloud.c2,
	.fc-cloud.c2 {
		left: 42%;
		top: 3.2rem;
		width: 3.4rem;
		height: 1.2rem;
		opacity: 0.8;
		animation-duration: 9s;
		animation-direction: alternate-reverse;
	}

	.kt-hill,
	.hc-hill,
	.fc-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0;
		pointer-events: none;
	}

	.kt-hill.back {
		bottom: 30%;
		height: 38%;
		background: #b9dc9a;
	}

	.kt-hill.front {
		bottom: 26%;
		left: -24%;
		right: 32%;
		height: 22%;
		background: #97c877;
	}

	.kt-trail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 15%;
		width: 100%;
		height: 46%;
		pointer-events: none;
	}

	.kt-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background: linear-gradient(180deg, #a9d886, #86bd63);
		pointer-events: none;
	}

	.kt-tree {
		position: absolute;
		width: 4.6rem;
		height: 8.2rem;
		pointer-events: none;
	}

	.kt-tree.t1 {
		left: 0.5rem;
		top: 5.2rem;
	}

	.kt-tree.t2 {
		right: 0.6rem;
		top: 6.4rem;
		transform: scale(0.8);
		transform-origin: bottom center;
	}

	.kt-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.95rem;
		height: 4.3rem;
		margin-left: -0.475rem;
		border-radius: 0.4rem;
		background: linear-gradient(90deg, #b98a5c, #e6c59c 55%, #b98a5c);
	}

	.kt-canopy {
		position: absolute;
		border-radius: 50%;
		background: linear-gradient(160deg, #8ec779, #5fa35f);
		opacity: 0.95;
	}

	.kt-canopy.a {
		left: 0.1rem;
		top: 1.4rem;
		width: 2.6rem;
		height: 1.8rem;
		transform: rotate(-12deg);
	}

	.kt-canopy.b {
		right: 0.1rem;
		top: 0.9rem;
		width: 2.7rem;
		height: 1.9rem;
		transform: rotate(10deg);
	}

	.kt-canopy.c {
		left: 1.1rem;
		top: 0.1rem;
		width: 2.5rem;
		height: 1.7rem;
	}

	.kt-bush {
		position: absolute;
		bottom: 23%;
		width: 2.7rem;
		height: 1.5rem;
		border-radius: 999px 999px 0.5rem 0.5rem;
		background: #6fa95f;
		pointer-events: none;
	}

	.kt-bush.b1 {
		left: 6%;
		box-shadow: 0.9rem 0.15rem 0 -0.15rem #7cb769;
	}

	.kt-bush.b2 {
		right: 7%;
		box-shadow: -0.9rem 0.1rem 0 -0.2rem #7cb769;
	}

	.kt-flower {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #fff3b0;
		box-shadow:
			0 0 0 2px #f5a623,
			0 0.45rem 0 -0.1rem #4f9a55;
		pointer-events: none;
	}

	.kt-flower.f1 {
		left: 17%;
		bottom: 9%;
	}

	.kt-flower.f2 {
		left: 31%;
		bottom: 5%;
		background: #f4a3a3;
		box-shadow:
			0 0 0 2px #e4574f,
			0 0.45rem 0 -0.1rem #4f9a55;
	}

	.kt-flower.f3 {
		right: 27%;
		bottom: 8%;
	}

	.kt-flower.f4 {
		right: 13%;
		bottom: 4%;
		background: #d9c7f5;
		box-shadow:
			0 0 0 2px #9b7ed9,
			0 0.45rem 0 -0.1rem #4f9a55;
	}

	.kt-sign {
		position: absolute;
		left: 0.75rem;
		top: 0.65rem;
		z-index: 3;
		padding: 0.16rem 0.55rem;
		border-radius: 0.55rem;
		border: 2px solid #c79a63;
		background: linear-gradient(180deg, #f3d3a5, #d9a96f);
		color: #5c3a16;
		font-size: 0.92rem;
		font-weight: 900;
		box-shadow: 0 0.18rem 0 #a97a45;
	}

	.kt-posts {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: nowrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
	}

	.kt-post-slot {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		width: 2.9rem;
	}

	.kt-post {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border-radius: 0.85rem;
		border: 3px solid #c79a63;
		background: linear-gradient(180deg, #f8e3c4 0%, #e9c493 100%);
		color: #5c3a16;
		font: inherit;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.22rem 0 #b38755;
		cursor: pointer;
		box-sizing: border-box;
		touch-action: manipulation;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.kt-post:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.kt-post:disabled {
		cursor: default;
	}

	.kt-post.history {
		border-color: #d8c6aa;
		background: #f5ecdd;
		color: #a08e7a;
		box-shadow: 0 0.16rem 0 #d2bfa2;
	}

	.kt-post.visited {
		border-color: #e0ac3e;
		background: linear-gradient(180deg, #fff0c2 0%, #ffd66e 100%);
		color: #6b4218;
		box-shadow: 0 0.22rem 0 #c98f2e;
	}

	.kt-post.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fcf0 0%, #bfe6bd 100%);
		color: #23522a;
		box-shadow: 0 0.22rem 0 #4f9a55;
		animation: skip-post-land 480ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.kt-post.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff0ee 0%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow: 0 0.22rem 0 #b93a34;
		animation: skip-wrong-shake 420ms ease;
	}

	.kt-post-num {
		position: relative;
		z-index: 1;
	}

	.kt-tick {
		position: absolute;
		right: 0.1rem;
		top: 0.02rem;
		font-size: 0.58rem;
		font-weight: 900;
		line-height: 1;
	}

	.kt-arc {
		position: absolute;
		left: -50%;
		bottom: 3.05rem;
		width: 100%;
		height: 1.8rem;
		border-top: 2.5px dotted #f5a623;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		pointer-events: none;
		z-index: 1;
	}

	.kt-arc-label {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		transform: translateX(-50%);
		padding: 0.01rem 0.32rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px solid #f0c574;
		color: #a56a16;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1.2;
		white-space: nowrap;
	}

	.kt-kangaroo {
		position: relative;
		z-index: 2;
		display: block;
		width: 2.8rem;
		height: 2.7rem;
		margin-bottom: 0.08rem;
		pointer-events: none;
	}

	.kt-kangaroo.hop {
		animation: skip-kangaroo-hop 640ms cubic-bezier(0.25, 1.25, 0.4, 1);
	}

	.kt-body {
		position: absolute;
		left: 0.72rem;
		bottom: 0.5rem;
		width: 1.3rem;
		height: 1.25rem;
		border-radius: 52% 48% 46% 54%;
		background: linear-gradient(160deg, #e8a35a, #c97c3a);
		box-shadow: inset -0.12rem -0.15rem 0 rgba(120, 60, 20, 0.18);
	}

	.kt-pouch {
		position: absolute;
		left: 0.92rem;
		bottom: 0.6rem;
		width: 0.76rem;
		height: 0.62rem;
		border-radius: 40% 40% 55% 55%;
		background: #f6c58e;
		border: 1.5px solid #b97435;
	}

	.kt-head {
		position: absolute;
		left: 1.36rem;
		bottom: 1.38rem;
		width: 1.02rem;
		height: 0.92rem;
		border-radius: 50% 55% 45% 50%;
		background: #e8a35a;
	}

	.kt-snout {
		position: absolute;
		left: 2.06rem;
		bottom: 1.42rem;
		width: 0.6rem;
		height: 0.46rem;
		border-radius: 40% 60% 60% 40%;
		background: #f6c58e;
	}

	.kt-nose {
		position: absolute;
		left: 2.52rem;
		bottom: 1.65rem;
		width: 0.24rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #4a2c2a;
	}

	.kt-eye {
		position: absolute;
		left: 1.88rem;
		bottom: 1.95rem;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #3a2418;
	}

	.kt-ear {
		position: absolute;
		width: 0.42rem;
		height: 0.98rem;
		border-radius: 999px 999px 40% 40%;
		background: linear-gradient(180deg, #e8a35a, #d18a49);
		transform-origin: bottom center;
	}

	.kt-ear.l {
		left: 1.36rem;
		bottom: 2.12rem;
		transform: rotate(-16deg);
	}

	.kt-ear.r {
		left: 1.76rem;
		bottom: 2.16rem;
		transform: rotate(12deg);
	}

	.kt-tail {
		position: absolute;
		left: 0.05rem;
		bottom: 0.44rem;
		width: 1.05rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #d18a49;
		transform-origin: right center;
		transform: rotate(12deg);
		animation: skip-tail-wag 1.6s ease-in-out infinite alternate;
	}

	.kt-foot {
		position: absolute;
		bottom: 0.1rem;
		width: 0.72rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #b97435;
	}

	.kt-foot.l {
		left: 0.9rem;
	}

	.kt-foot.r {
		left: 1.62rem;
	}

	/* ── B — Honeycomb number chart ───────────────────────────────────────── */
	.hc-stage {
		position: relative;
		overflow: clip;
		min-height: 37.5rem;
		padding: 0.8rem 0.55rem 0.9rem;
		border-radius: 1.25rem;
		border: 2px solid #eddcc0;
		background: linear-gradient(180deg, #cdefff 0%, #e9f8ff 44%, #dff2c4 62%, #b6dd94 100%);
		box-sizing: border-box;
	}

	.hc-hill.back {
		bottom: 14%;
		height: 34%;
		background: #b9dc9a;
	}

	.hc-hill.front {
		bottom: 10%;
		left: -26%;
		right: 34%;
		height: 20%;
		background: #97c877;
	}

	.hc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 16%;
		background: linear-gradient(180deg, #a9d886, #86bd63);
		pointer-events: none;
	}

	.hc-shelf {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 2.6%;
		height: 0.8rem;
		border-radius: 0.4rem;
		background: linear-gradient(180deg, #d3a36e, #a97a45);
		box-shadow: 0 0.25rem 0 #8e6436;
		pointer-events: none;
	}

	.hc-hive {
		position: absolute;
		left: 0.8rem;
		bottom: 7%;
		width: 2.9rem;
		height: 2.5rem;
		border-radius: 50% 50% 42% 42%;
		background: repeating-linear-gradient(180deg, #ffd66e 0 0.42rem, #f0b544 0.42rem 0.56rem);
		border: 2px solid #d79a2c;
		pointer-events: none;
	}

	.hc-hive-top {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 1.3rem;
		height: 0.6rem;
		margin-left: -0.65rem;
		border-radius: 50% 50% 0 0;
		background: #d79a2c;
	}

	.hc-hive-door {
		position: absolute;
		left: 50%;
		bottom: 0.05rem;
		width: 0.72rem;
		height: 0.72rem;
		margin-left: -0.36rem;
		border-radius: 50%;
		background: #6b4218;
	}

	.hc-comb {
		position: absolute;
		width: 1.15rem;
		height: 1rem;
		background: #ffd66e;
		clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
		border: 0;
		opacity: 0.9;
		pointer-events: none;
	}

	.hc-comb.c1 {
		right: 1rem;
		top: 4.3rem;
	}

	.hc-comb.c2 {
		right: 2rem;
		top: 5.2rem;
		opacity: 0.7;
	}

	.hc-comb.c3 {
		left: 1.2rem;
		top: 4.4rem;
		opacity: 0.65;
	}

	.hc-bee {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.52rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #ffd66e 0 0.22rem, #4a342e 0.22rem 0.36rem);
		box-shadow: 0 -0.16rem 0 -0rem rgba(255, 255, 255, 0.85);
		pointer-events: none;
		animation: skip-bee-drift 5.5s ease-in-out infinite alternate;
	}

	.hc-bee i {
		position: absolute;
		left: 0.1rem;
		top: -0.22rem;
		width: 0.42rem;
		height: 0.3rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		border: 1px solid #b9d9ee;
	}

	.hc-bee.b1 {
		left: 1.6rem;
		top: 3.2rem;
	}

	.hc-bee.b2 {
		right: 3.4rem;
		top: 6.3rem;
		animation-duration: 6.8s;
		animation-direction: alternate-reverse;
	}

	.hc-bee.b3 {
		right: 1.1rem;
		top: 8.9rem;
		animation-duration: 7.4s;
	}

	.hc-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 2.1rem;
		margin: 2.4rem 0 0.45rem;
	}

	.hc-strip {
		display: inline-flex;
		align-items: center;
		padding: 0.2rem 0.7rem;
		border-radius: 999px;
		border: 1.5px solid #f0c574;
		background: #fffaf0;
		color: #6b4218;
		font-size: 0.86rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		box-shadow: 0 0.14rem 0 #e6cfa8;
	}

	.hc-chip {
		display: inline-flex;
		align-items: center;
		padding: 0.18rem 0.55rem;
		border-radius: 999px;
		border: 2px solid #e0ac3e;
		background: linear-gradient(180deg, #fff0c2, #ffd66e);
		color: #6b4218;
		font-size: 0.82rem;
		font-weight: 900;
		box-shadow: 0 0.14rem 0 #c98f2e;
		animation: skip-chip-pop 420ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.hc-board {
		position: relative;
		z-index: 3;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 4px solid #b98a5c;
		background: linear-gradient(160deg, #e8c59a, #cf9f6b);
		box-shadow:
			inset 0 0 0 2px #f3d9b6,
			0 0.4rem 0 #9d7041,
			0 0.6rem 1rem rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
	}

	.hc-chart {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		grid-template-rows: repeat(10, auto);
		gap: 0.24rem;
		width: 21.5rem;
		max-width: 100%;
		padding: 0.36rem;
		border-radius: 0.65rem;
		background: #fffaf0;
		box-shadow: inset 0 0.15rem 0.35rem rgba(120, 80, 30, 0.14);
		box-sizing: border-box;
	}

	.hc-cell {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-width: 44px;
		min-height: 2.85rem;
		height: 2.85rem;
		padding: 0;
		border-radius: 0.55rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #ffffff 0%, #fff6e4 100%);
		color: #4a342e;
		font: inherit;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		box-sizing: border-box;
		touch-action: manipulation;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.hc-cell:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.hc-cell:disabled {
		cursor: default;
	}

	.hc-cell.history {
		border-color: #efe4d4;
		background: #faf4ea;
		color: #b3a391;
	}

	.hc-cell.lit {
		border-color: #e0ac3e;
		background: linear-gradient(180deg, #fff3cc 0%, #ffd66e 100%);
		color: #6b4218;
		box-shadow: 0 0.16rem 0 #c98f2e;
	}

	.hc-cell.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fcf0 0%, #bfe6bd 100%);
		color: #23522a;
		box-shadow: 0 0.16rem 0 #4f9a55;
		animation: skip-cell-pop 480ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.hc-cell.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff0ee 0%, #f6c4be 100%);
		color: #6e1f1b;
		box-shadow: 0 0.16rem 0 #b93a34;
		animation: skip-wrong-shake 420ms ease;
	}

	.hc-cell-num {
		position: relative;
		z-index: 1;
	}

	.hc-tick {
		position: absolute;
		right: 0.16rem;
		top: 0.06rem;
		font-size: 0.56rem;
		font-weight: 900;
		line-height: 1;
	}

	/* ── C — Skip-count fruit crates ──────────────────────────────────────── */
	.fc-stage {
		position: relative;
		overflow: clip;
		min-height: 27.5rem;
		padding: 0.8rem 0.5rem 0.8rem;
		border-radius: 1.25rem;
		border: 2px solid #eddcc0;
		background: linear-gradient(180deg, #bfe6ff 0%, #e7f6ff 42%, #ddf0c0 58%, #b6dd94 100%);
		box-sizing: border-box;
	}

	.fc-hill.back {
		bottom: 22%;
		height: 32%;
		background: #b9dc9a;
	}

	.fc-hill.front {
		bottom: 18%;
		left: -25%;
		right: 36%;
		height: 19%;
		background: #97c877;
	}

	.fc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 28%;
		background: linear-gradient(180deg, #a9d886, #86bd63);
		pointer-events: none;
	}

	.fc-stall {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.fc-awning {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0.55rem;
		height: 2.2rem;
		border-radius: 0.75rem 0.75rem 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #f28b82 0 1.45rem, #fff7ea 1.45rem 2.9rem);
		box-shadow: 0 0.22rem 0 rgba(120, 60, 40, 0.18);
		overflow: hidden;
	}

	.fc-valance {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 2.58rem;
		display: flex;
		height: 1rem;
		overflow: hidden;
	}

	.fc-valance b {
		flex: 1;
		border-radius: 0 0 999px 999px;
		background: #fff7ea;
	}

	.fc-valance b:nth-child(odd) {
		background: #f28b82;
	}

	.fc-pole {
		position: absolute;
		top: 3.1rem;
		width: 0.5rem;
		height: 12.4rem;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #b98a5c, #e6c59c 50%, #b98a5c);
	}

	.fc-pole.left {
		left: 5.5%;
	}

	.fc-pole.right {
		right: 5.5%;
	}

	.fc-bunting {
		position: absolute;
		left: 1.1rem;
		right: 1.1rem;
		top: 3.9rem;
		display: flex;
		justify-content: space-between;
		height: 1rem;
		border-top: 2px solid #c79a63;
	}

	.fc-bunting i {
		display: block;
		width: 1.1rem;
		height: 0.95rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: top center;
		animation: skip-flag-sway 2.6s ease-in-out infinite alternate;
	}

	.fc-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: 0.3s;
	}

	.fc-bunting i:nth-child(3n) {
		background: #6fbf73;
		animation-delay: 0.6s;
	}

	.fc-bunting i:nth-child(4n) {
		background: #e4574f;
		animation-delay: 0.9s;
	}

	.fc-sign {
		position: absolute;
		right: 1.1rem;
		top: 5.2rem;
		padding: 0.16rem 0.55rem;
		border-radius: 0.5rem;
		border: 2px solid #8a6238;
		background: #3f4a3f;
		color: #fff7ea;
		font-size: 0.92rem;
		font-weight: 900;
		box-shadow: 0 0.18rem 0 #253024;
	}

	.fc-counter {
		position: absolute;
		left: 4.5%;
		right: 4.5%;
		top: 11.4rem;
		height: 6.1rem;
		border-radius: 0.7rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 80, 40, 0.14) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #e6c59c 0%, #cf9f6b 55%, #b98a5c 100%);
		box-shadow:
			inset 0 0.25rem 0 #f3d9b6,
			0 0.4rem 0 #9d7041;
	}

	.fc-play {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.fc-stack {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.34rem;
		width: 100%;
		margin-top: 7.6rem;
		min-height: 6.4rem;
	}

	.fc-crate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		width: 4.4rem;
		padding: 0.28rem 0.24rem 0.22rem;
		border-radius: 0.45rem;
		border: 2.5px solid #a97a45;
		background:
			repeating-linear-gradient(90deg, rgba(150, 100, 55, 0.18) 0 1.5px, transparent 1.5px 0.72rem),
			linear-gradient(180deg, #f0d2a6 0%, #d9a96f 55%, #c28f57 100%);
		box-shadow:
			inset 0 0.16rem 0 #f8e3c4,
			0 0.22rem 0 #8e6436,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.18);
		box-sizing: border-box;
	}

	.fc-fruit-grid {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 1px;
		width: 100%;
		min-height: 2.55rem;
		padding: 0.1rem 0.05rem;
		border-radius: 0.3rem;
		background: rgba(255, 250, 240, 0.55);
		box-sizing: border-box;
	}

	.fc-mini {
		display: block;
		width: 0.74rem;
		height: 0.74rem;
		flex: none;
	}

	.fc-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.fc-crate.landed .fc-mini {
		animation: skip-mini-pop 320ms cubic-bezier(0.25, 1.3, 0.4, 1) both;
	}

	.fc-plaque {
		display: block;
		min-width: 2.6rem;
		padding: 0.02rem 0.34rem;
		border-radius: 0.35rem;
		border: 1.5px solid #b98a5c;
		background: #fffaf0;
		color: #5c3a16;
		font-size: 0.92rem;
		font-weight: 900;
		line-height: 1.35;
		text-align: center;
		box-shadow: 0 0.1rem 0 rgba(120, 80, 40, 0.35);
		box-sizing: border-box;
		transition:
			background 200ms ease,
			border-color 200ms ease,
			color 200ms ease;
	}

	.fc-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: 4.4rem;
		min-height: 6.35rem;
		padding: 0.24rem;
		border-radius: 0.55rem;
		border: 2.5px dashed #c79a63;
		background: rgba(255, 250, 240, 0.55);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.fc-slot.hot {
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow: 0 0 0 0.22rem rgba(245, 166, 35, 0.28);
	}

	.fc-slot.won {
		border-style: solid;
		border-color: #6fbf73;
		background: #eef9ea;
		overflow: visible;
	}

	.fc-slot .fc-crate.landed {
		width: 3.75rem;
		margin: -0.1rem auto;
		animation: skip-crate-land 420ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.fc-slot.won .fc-plaque {
		border-color: #6fbf73;
		background: #d5f0cf;
		color: #23522a;
	}

	.fc-slot.hot .fc-plaque {
		border-color: #f5a623;
	}

	.fc-slot-empty {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 2px dashed #c79a63;
		color: #a97a45;
		font-size: 1.25rem;
		font-weight: 900;
		line-height: 1;
	}

	.fc-slot-label {
		color: #8a6a4a;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		line-height: 1.1;
		text-align: center;
	}

	.fc-badge {
		position: absolute;
		right: -0.45rem;
		top: -0.55rem;
		z-index: 5;
		padding: 0.08rem 0.42rem;
		border-radius: 999px;
		border: 2px solid #e0ac3e;
		background: linear-gradient(180deg, #fff0c2, #ffd66e);
		color: #6b4218;
		font-size: 0.72rem;
		font-weight: 900;
		line-height: 1.25;
		box-shadow: 0 0.12rem 0 #c98f2e;
		animation: skip-chip-pop 420ms cubic-bezier(0.25, 1.3, 0.4, 1);
	}

	.fc-options {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		margin-top: 4.7rem;
		padding: 0.42rem 0.55rem;
		border-radius: 0.9rem;
		border: 2px solid #b98a5c;
		background: rgba(255, 247, 234, 0.88);
		box-shadow: 0 0.24rem 0 #9d7041;
		box-sizing: border-box;
		max-width: 100%;
	}

	.fc-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		width: 4.15rem;
		min-width: 44px;
		min-height: 3.6rem;
		padding: 0.24rem 0.24rem 0.2rem;
		border-radius: 0.45rem;
		border: 2.5px solid #a97a45;
		background:
			repeating-linear-gradient(90deg, rgba(150, 100, 55, 0.18) 0 1.5px, transparent 1.5px 0.72rem),
			linear-gradient(180deg, #f0d2a6 0%, #d9a96f 55%, #c28f57 100%);
		color: #5c3a16;
		font: inherit;
		box-shadow:
			inset 0 0.16rem 0 #f8e3c4,
			0 0.22rem 0 #8e6436,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.18);
		cursor: grab;
		box-sizing: border-box;
		touch-action: none;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.fc-option:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.fc-option:disabled {
		cursor: default;
	}

	.fc-option-lid {
		width: 78%;
		height: 0.42rem;
		border-radius: 0.28rem;
		border: 1.5px solid #a97a45;
		background: linear-gradient(180deg, #f8e3c4, #e6c59c);
		box-sizing: border-box;
	}

	.fc-option .fc-plaque {
		min-width: 2.4rem;
		font-size: 0.95rem;
	}

	.fc-option.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fcf0 0%, #bfe6bd 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.22rem 0 #4f9a55;
	}

	.fc-option.good .fc-plaque {
		border-color: #6fbf73;
		background: #d5f0cf;
		color: #23522a;
	}

	.fc-option.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff0ee 0%, #f6c4be 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.22rem 0 #b93a34;
		animation: skip-wrong-shake 420ms ease;
	}

	.fc-option.wrong .fc-plaque {
		border-color: #e4574f;
		background: #ffe0dc;
		color: #6e1f1b;
	}

	.fc-option.dimmed {
		opacity: 0.35;
	}

	.fc-ghost {
		position: fixed;
		z-index: 80;
		display: grid;
		place-items: center;
		width: 4.15rem;
		height: 3.6rem;
		border-radius: 0.45rem;
		border: 2.5px solid #a97a45;
		background: linear-gradient(180deg, #f0d2a6 0%, #d9a96f 55%, #c28f57 100%);
		color: #5c3a16;
		font-size: 1rem;
		font-weight: 900;
		box-shadow: 0 0.5rem 1rem rgba(90, 55, 20, 0.3);
		transform: translate(-50%, -50%) rotate(-6deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	/* ── Scene tray ───────────────────────────────────────────────────────── */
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
		background: rgba(255, 251, 242, 0.96);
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
		background: #fff3d6;
		color: #7a4a12;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		transition:
			background 140ms ease,
			transform 140ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-switcher-arrow:hover {
		background: #ffe6b0;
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
		background: #f5a623;
		color: #ffffff;
		font-size: 0.78rem;
		vertical-align: middle;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes skip-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes skip-sun-glow {
		0%,
		100% {
			box-shadow: 0 0 1.1rem rgba(255, 206, 92, 0.75);
		}
		50% {
			box-shadow: 0 0 1.8rem rgba(255, 206, 92, 0.95);
		}
	}

	@keyframes skip-bee-drift {
		from {
			transform: translate(-0.5rem, 0.35rem) rotate(-4deg);
		}
		to {
			transform: translate(0.85rem, -0.55rem) rotate(5deg);
		}
	}

	@keyframes skip-flag-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(6deg);
		}
	}

	@keyframes skip-tail-wag {
		from {
			transform: rotate(4deg);
		}
		to {
			transform: rotate(18deg);
		}
	}

	@keyframes skip-spark {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translate(var(--sx), var(--sy)) scale(0.45) rotate(var(--sr));
		}
	}

	@keyframes skip-post-land {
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

	@keyframes skip-cell-pop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.4rem) scale(1.1) rotate(-3deg);
		}
		70% {
			transform: translateY(0.08rem) scale(0.98) rotate(1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes skip-kangaroo-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		30% {
			transform: translateY(-0.85rem) scale(1.06, 0.95) rotate(-5deg);
		}
		55% {
			transform: translateY(0) scale(0.96, 1.05) rotate(2deg);
		}
		76% {
			transform: translateY(-0.28rem) scale(1.02, 0.99) rotate(-1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes skip-mini-pop {
		0% {
			opacity: 0;
			transform: translateY(0.55rem) scale(0.25) rotate(-14deg);
		}
		62% {
			opacity: 1;
			transform: translateY(-0.16rem) scale(1.12) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes skip-crate-land {
		0% {
			transform: translateY(-0.55rem) scale(0.9) rotate(-4deg);
		}
		58% {
			transform: translateY(0.12rem) scale(1.04) rotate(1deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes skip-chip-pop {
		0% {
			opacity: 0;
			transform: translateY(0.55rem) scale(0.45) rotate(-12deg);
		}
		62% {
			opacity: 1;
			transform: translateY(-0.14rem) scale(1.1) rotate(3deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	@keyframes skip-wrong-shake {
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
			gap: 0.3rem 0.9rem;
		}
	}

	@media (max-width: 680px) {
		.proto-banner {
			padding: 0.9rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			padding: 0.5rem 0.65rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.75rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.82rem;
		}

		.kt-helper,
		.hc-helper,
		.fc-helper {
			font-size: 0.8rem;
			padding: 0.26rem 0.65rem;
		}

		.kt-stage {
			min-height: 25rem;
			padding: 0.55rem 0.35rem 0.7rem;
		}

		.kt-posts {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			justify-items: center;
			row-gap: 0.5rem;
			column-gap: 0.2rem;
		}

		.kt-post-slot {
			width: 100%;
			max-width: 4.3rem;
		}

		.kt-tree.t1 {
			left: 0.1rem;
			top: 5.6rem;
			transform: scale(0.82);
			transform-origin: top left;
		}

		.kt-tree.t2 {
			right: 0.1rem;
			top: 6.5rem;
			transform: scale(0.68);
		}

		.kt-sun,
		.hc-sun,
		.fc-sun {
			width: 2.5rem;
			height: 2.5rem;
			right: 0.8rem;
			top: 0.75rem;
		}

		.kt-cloud.c1,
		.hc-cloud.c1,
		.fc-cloud.c1 {
			left: 0.7rem;
			top: 1.5rem;
			width: 3.4rem;
			height: 1.2rem;
		}

		.kt-cloud.c2,
		.hc-cloud.c2,
		.fc-cloud.c2 {
			left: 38%;
			top: 3rem;
			width: 2.8rem;
			height: 1rem;
		}

		.hc-stage {
			min-height: 38.5rem;
			padding: 0.55rem 0.35rem 0.7rem;
		}

		.hc-top {
			margin-top: 2.5rem;
		}

		.hc-chart {
			width: 100%;
			gap: 0.2rem;
			padding: 0.28rem;
		}

		.hc-board {
			padding: 0.32rem;
			width: 100%;
		}

		.hc-hive {
			left: 0.5rem;
			bottom: 3.2%;
		}

		.hc-comb.c1,
		.hc-comb.c2,
		.hc-comb.c3 {
			display: none;
		}

		.fc-stage {
			min-height: 28.5rem;
			padding: 0.55rem 0.3rem 0.7rem;
		}

		.fc-awning {
			left: 2%;
			right: 2%;
		}

		.fc-valance {
			left: 2%;
			right: 2%;
		}

		.fc-pole {
			height: 12rem;
		}

		.fc-pole.left {
			left: 3.5%;
		}

		.fc-pole.right {
			right: 3.5%;
		}

		.fc-sign {
			right: 0.7rem;
			top: 5.1rem;
			font-size: 0.82rem;
		}

		.fc-stack {
			gap: 0.28rem;
			margin-top: 8.1rem;
		}

		.fc-crate,
		.fc-slot {
			width: 4.25rem;
		}

		.fc-mini {
			width: 0.68rem;
			height: 0.68rem;
		}

		.fc-options {
			gap: 0.42rem;
			padding: 0.38rem 0.4rem;
			margin-top: 4.5rem;
		}

		.fc-option {
			width: 4.05rem;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.9rem;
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
		.kt-helper,
		.hc-helper,
		.fc-helper {
			font-size: 0.76rem;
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
		.proto-switcher :where(*)::after {
			animation: none !important;
			transition: none !important;
		}

		.kt-burst,
		.hc-burst,
		.fc-burst,
		.kt-spark,
		.hc-spark,
		.fc-spark {
			display: none !important;
		}

		.fc-ghost {
			transform: translate(-50%, -50%) !important;
			animation: none !important;
		}

		.proto-tab:hover,
		.kt-post:hover:not(:disabled),
		.hc-cell:hover:not(:disabled),
		.fc-option:hover:not(:disabled),
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
