<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What is missing? redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards, using shared realistic
	 * fruit.* stickers (and the shared realistic bunny face.happy sticker as hop guide in B):
	 *   A Market crate row        — fruit-market stall; the number row is a row of fruit crates; tap a
	 *                               wooden number coin and the empty crate fills with that many fruit.
	 *   B Bunny's stepping stones — pond with lily pads and reeds; the number row is stepping stones with
	 *                               one gap; drag or tap a pebble into the gap and Bunny hops the whole path.
	 *   C Twilight picnic baskets — lantern-lit twilight picnic; the number row is plates of fruit; tap the
	 *                               wicker basket whose fruit pours onto the empty plate.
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
		blankIndexOf,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		rowText,
		type MissingDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/missing-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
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
	const backHref = $derived(localizeHref('/play/missing', { locale }));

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
	const mcTimers = makeTimers();
	const ssTimers = makeTimers();
	const tpTimers = makeTimers();

	function countOf(n: number): number[] {
		return Array.from({ length: n }, (_, i) => i);
	}
	function slotProgress(board: MissingDemoBoard): string {
		return `${blankIndexOf(board.round) + 1} / ${board.round.slots.length}`;
	}

	// ── A — Market crate row ────────────────────────────────────────────────
	let mcBoard = $state(0);
	let mcPips = $state<boolean[]>([false, false, false]);
	let mcDone = $state(false);
	let mcFeedback = $state<'correct' | 'wrong' | null>(null);
	let mcWrong = $state<number | null>(null);
	let mcRight = $state<number | null>(null);
	let mcMisses = $state(0);

	const mcCurrent = $derived(DEMO_BOARDS[mcBoard] ?? DEMO_BOARDS[0]);
	const mcBusy = $derived(mcFeedback !== null);
	const mcFilled = $derived(mcFeedback === 'correct' && mcRight !== null);
	const mcLabel = $derived(rowText(mcCurrent.round));
	const mcHelper = $derived(
		mcFilled
			? `The empty crate is full — ${mcCurrent.round.answer} fruit fit the row!`
			: 'The empty crate needs a number. Tap a wooden number coin that fits!'
	);
	const mcCrates = $derived(
		mcCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (mcFilled ? mcCurrent.round.answer : null)
		}))
	);

	function mcStart(): void {
		mcTimers.clear();
		mcBoard = 0;
		mcPips = [false, false, false];
		mcDone = false;
		mcFeedback = null;
		mcWrong = null;
		mcRight = null;
		mcMisses = 0;
	}
	function mcAnswer(value: number): void {
		if (mcDone || mcFeedback !== null) return;
		if (value === mcCurrent.round.answer) {
			mcWrong = null;
			mcRight = value;
			mcFeedback = 'correct';
			mcTimers.later(ADVANCE_MS, () => {
				mcPips = mcPips.map((done, index) => (index === mcBoard ? true : done));
				mcFeedback = null;
				mcRight = null;
				if (mcBoard + 1 >= DEMO_BOARDS.length) mcDone = true;
				else mcBoard += 1;
			});
		} else {
			mcRight = null;
			mcWrong = value;
			mcFeedback = 'wrong';
			mcMisses += 1;
			mcTimers.later(WRONG_MS, () => {
				mcFeedback = null;
				mcWrong = null;
			});
		}
	}

	// ── B — Bunny's stepping stones ─────────────────────────────────────────
	let ssBoard = $state(0);
	let ssPips = $state<boolean[]>([false, false, false]);
	let ssDone = $state(false);
	let ssFeedback = $state<'correct' | 'wrong' | null>(null);
	let ssWrong = $state<number | null>(null);
	let ssRight = $state<number | null>(null);
	let ssMisses = $state(0);
	let ssDragValue = $state<number | null>(null);
	let ssDragActive = $state(false);
	let ssHover = $state(false);
	let ssGhost = $state<{ x: number; y: number } | null>(null);
	let ssPointerId = -1;
	let ssStartX = 0;
	let ssStartY = 0;
	let ssMoved = false;
	let ssSuppressClick = false;

	const ssCurrent = $derived(DEMO_BOARDS[ssBoard] ?? DEMO_BOARDS[0]);
	const ssBusy = $derived(ssFeedback !== null);
	const ssFilled = $derived(ssFeedback === 'correct' && ssRight !== null);
	const ssLabel = $derived(rowText(ssCurrent.round));
	const ssHelper = $derived(
		ssFilled
			? `Bunny hopped across and counted ${ssCurrent.round.answer}!`
			: 'One stepping stone is missing. Drag a pebble into the gap — or just tap it.'
	);
	const ssStones = $derived(
		ssCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (ssFilled ? ssCurrent.round.answer : null)
		}))
	);

	function resetSsDrag(): void {
		ssPointerId = -1;
		ssMoved = false;
		ssDragActive = false;
		ssDragValue = null;
		ssHover = false;
		ssGhost = null;
	}
	function ssStart(): void {
		ssTimers.clear();
		ssBoard = 0;
		ssPips = [false, false, false];
		ssDone = false;
		ssFeedback = null;
		ssWrong = null;
		ssRight = null;
		ssMisses = 0;
		resetSsDrag();
	}
	function ssChoose(value: number): void {
		if (ssDone || ssFeedback !== null) return;
		resetSsDrag();
		if (value === ssCurrent.round.answer) {
			ssWrong = null;
			ssRight = value;
			ssFeedback = 'correct';
			ssTimers.later(ADVANCE_MS, () => {
				ssPips = ssPips.map((done, index) => (index === ssBoard ? true : done));
				ssFeedback = null;
				ssRight = null;
				if (ssBoard + 1 >= DEMO_BOARDS.length) ssDone = true;
				else ssBoard += 1;
			});
		} else {
			ssRight = null;
			ssWrong = value;
			ssFeedback = 'wrong';
			ssMisses += 1;
			ssTimers.later(WRONG_MS, () => {
				ssFeedback = null;
				ssWrong = null;
			});
		}
	}
	function ssDown(event: PointerEvent, value: number): void {
		if (ssDone || ssFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		ssPointerId = event.pointerId;
		ssStartX = event.clientX;
		ssStartY = event.clientY;
		ssDragValue = value;
		ssMoved = false;
		ssDragActive = false;
		ssHover = false;
		ssGhost = null;
	}
	function ssMove(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId || ssDragValue === null) return;
		if (!ssMoved) {
			if (Math.hypot(event.clientX - ssStartX, event.clientY - ssStartY) < 8) return;
			ssMoved = true;
			ssDragActive = true;
		}
		ssGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		ssHover = !!under?.closest?.('.ss-gap');
	}
	function ssUp(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId) return;
		const value = ssDragValue;
		const wasMoved = ssMoved;
		const over = ssHover;
		resetSsDrag();
		if (wasMoved) {
			ssSuppressClick = true;
			setTimeout(() => {
				ssSuppressClick = false;
			}, 0);
			if (over && value !== null && !ssDone && ssFeedback === null) ssChoose(value);
		}
	}
	function ssCancel(event: PointerEvent): void {
		if (ssPointerId === -1 || event.pointerId !== ssPointerId) return;
		resetSsDrag();
	}
	function ssClick(value: number): void {
		if (ssSuppressClick) return;
		ssChoose(value);
	}

	// ── C — Twilight picnic baskets ─────────────────────────────────────────
	let tpBoard = $state(0);
	let tpPips = $state<boolean[]>([false, false, false]);
	let tpDone = $state(false);
	let tpFeedback = $state<'correct' | 'wrong' | null>(null);
	let tpWrong = $state<number | null>(null);
	let tpRight = $state<number | null>(null);
	let tpMisses = $state(0);

	const tpCurrent = $derived(DEMO_BOARDS[tpBoard] ?? DEMO_BOARDS[0]);
	const tpBusy = $derived(tpFeedback !== null);
	const tpFilled = $derived(tpFeedback === 'correct' && tpRight !== null);
	const tpLabel = $derived(rowText(tpCurrent.round));
	const tpHelper = $derived(
		tpFilled
			? `Count them: 1 to ${tpCurrent.round.answer} — ${tpCurrent.round.answer} fruit fill the plate!`
			: 'The empty plate needs fruit. Tap the wicker basket that fits!'
	);
	const tpPlates = $derived(
		tpCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (tpFilled ? tpCurrent.round.answer : null)
		}))
	);

	function tpStart(): void {
		tpTimers.clear();
		tpBoard = 0;
		tpPips = [false, false, false];
		tpDone = false;
		tpFeedback = null;
		tpWrong = null;
		tpRight = null;
		tpMisses = 0;
	}
	function tpAnswer(value: number): void {
		if (tpDone || tpFeedback !== null) return;
		if (value === tpCurrent.round.answer) {
			tpWrong = null;
			tpRight = value;
			tpFeedback = 'correct';
			tpTimers.later(ADVANCE_MS, () => {
				tpPips = tpPips.map((done, index) => (index === tpBoard ? true : done));
				tpFeedback = null;
				tpRight = null;
				if (tpBoard + 1 >= DEMO_BOARDS.length) tpDone = true;
				else tpBoard += 1;
			});
		} else {
			tpRight = null;
			tpWrong = value;
			tpFeedback = 'wrong';
			tpMisses += 1;
			tpTimers.later(WRONG_MS, () => {
				tpFeedback = null;
				tpWrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			mcTimers.clear();
			ssTimers.clear();
			tpTimers.clear();
			mcStart();
			ssStart();
			tpStart();
			iteration = key;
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
		if (iteration === 'A') mcStart();
		else if (iteration === 'B') ssStart();
		else tpStart();
	}
	onDestroy(() => {
		mcTimers.clear();
		ssTimers.clear();
		tpTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: mcDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${mcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: mcDone ? '—' : rowText(mcCurrent.round),
				progressLabel: 'Slot',
				progress: mcDone ? '—' : slotProgress(mcCurrent),
				choice: mcRight !== null ? String(mcRight) : mcWrong !== null ? String(mcWrong) : '—',
				result: mcDone ? 'done' : (mcFeedback ?? 'idle'),
				misses: mcMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: ssDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${ssBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: ssDone ? '—' : rowText(ssCurrent.round),
				progressLabel: 'Slot',
				progress: ssDone ? '—' : slotProgress(ssCurrent),
				choice: ssRight !== null ? String(ssRight) : ssWrong !== null ? String(ssWrong) : '—',
				result: ssDone ? 'done' : (ssFeedback ?? 'idle'),
				misses: ssMisses
			};
		}
		return {
			board: tpDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${tpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: tpDone ? '—' : rowText(tpCurrent.round),
			progressLabel: 'Slot',
			progress: tpDone ? '—' : slotProgress(tpCurrent),
			choice: tpRight !== null ? String(tpRight) : tpWrong !== null ? String(tpWrong) : '—',
			result: tpDone ? 'done' : (tpFeedback ?? 'idle'),
			misses: tpMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — What is missing? redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>What is missing? — round 1 mechanics</h1>
		<p>
			Learning goal: <strong>{m.miss_desc()}</strong> Existing game: kind
			<code>choice</code>
			with native <code>numberRow</code>, prompt <code>miss_prompt</code>
			({m.miss_prompt()}) and hint <code>miss_hint</code> ({m.miss_hint()}). Same four demo boards
			for all three mechanics mirror the level ladder — Board 1 Level 1 / 1, ?, 3 → 2 / apple
			(options 4, 2, 5; 3 slots, step 1, middle blank), Board 2 Level 4 / 3, 4, ?, 6 → 5 / banana
			(options 7, 5, 2; 4 slots, step 1), Board 3 Level 9 / 4, ?, 8, 10 → 6 / strawberry (options 7,
			6, 5; 4 slots, step 2, tight), Board 4 Level 10 / ?, 10, 12, 14 → 8 / watermelon (options 9,
			7, 8; 4 slots, step 2, tight, numbers up to 14).
			<strong>A Market crate row</strong>
			— a sunny fruit-market stall (striped awning, bunting, hills, awning posts and wooden shelf) where
			the number row is a row of fruit crates: every crate shows its numeral and that many realistic fruit
			stickers, the empty crate shows "?", and three wooden number coins hang below. Tap the coin that
			fits: it drops into the crate, which fills with that many fruit stickers that pop in one by one.
			<strong>B Bunny's stepping stones</strong>
			— a mint pond (sun, clouds, hills, shimmering water, lily pads, reeds, a dragonfly) where the number
			row is stepping stones across the water, the blank is an open gap, and three pebbles wait on a little
			wooden dock. Drag a pebble into the gap (or just tap it): the pebble settles into the gap and Bunny
			(shared realistic <code>face.happy</code> sticker) hops stone to stone counting the whole path
			while each stone lights up in turn.
			<strong>C Twilight picnic baskets</strong>
			— a lantern-lit twilight meadow (dusky sky, crescent moon, twinkling stars, glowing lanterns on
			a string, tree, fireflies, lavender gingham blanket) where the number row is a line of picnic plates,
			each with a numeral pick and that many realistic fruit stickers, and the blank plate is empty. Tap
			one of three wicker picnic baskets, each already holding its own pile of fruit with a number tag:
			the fruit pour onto the blank plate one by one. Wrong choices always show coral +
			<code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state, misses counted); right
			choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip after the 1040 ms
			hold; done screens have Confetti + Play again. No new stickers or art keys: all three
			mechanics reuse the 10 approved shared realistic <code>fruit.*</code> stickers (plus the
			shared realistic bunny
			<code>face.happy</code> sticker in B). Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What is missing redesign mechanics">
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
				{#if mcDone}
					<div class="proto-done">
						<Confetti />
						<div class="mc-win-art" aria-hidden="true">
							<span class="mc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="mc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="mc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={mcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {mcBoard + 1} of {TOTAL_DEMO_BOARDS} · {mcCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="mc-helper" class:good={mcFilled}>{mcHelper}</p>
					<div class="mc-pips" aria-hidden="true">
						{#each mcPips as done, index (index)}
							<span class="mc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="mc-stage" data-feedback={mcFeedback ?? ''} data-board={mcBoard + 1}>
						<span class="mc-sky" aria-hidden="true"></span>
						<span class="mc-sun" aria-hidden="true"></span>
						<span class="mc-cloud c1" aria-hidden="true"></span>
						<span class="mc-cloud c2" aria-hidden="true"></span>
						<span class="mc-hill back" aria-hidden="true"></span>
						<span class="mc-hill front" aria-hidden="true"></span>
						<span class="mc-ground" aria-hidden="true"></span>
						<span class="mc-awning" aria-hidden="true"></span>
						<span class="mc-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="mc-post left" aria-hidden="true"></span>
						<span class="mc-post right" aria-hidden="true"></span>
						<div class="mc-stall">
							<div class="mc-row" role="group" aria-label={`Number row ${mcLabel}`}>
								{#each mcCrates as crate (crate.index)}
									<div
										class="mc-crate"
										class:blank-slot={crate.blank}
										class:good={crate.blank && mcFilled}
										data-slot={crate.index + 1}
										data-kind={crate.blank ? 'blank' : 'filled'}
									>
										{#if crate.value !== null}
											<span class="mc-num">{crate.value}</span>
											<span class="mc-fruits" aria-hidden="true">
												{#each countOf(crate.value ?? 0) as k (k)}
													<span
														class="mc-mini"
														class:fill={crate.blank}
														style={`--d:${crate.blank ? k * 45 : 0}ms`}
													>
														<FruitArt fruit={mcCurrent.fruit} i={crate.index + k} />
													</span>
												{/each}
											</span>
											{#if crate.blank}
												<span class="mc-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="mc-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											<span class="mc-q">?</span>
										{/if}
									</div>
								{/each}
							</div>
							<div class="mc-coins" role="group" aria-label="Which number fills the empty crate?">
								{#each mcCurrent.round.options as option (option)}
									<button
										class="mc-coin"
										class:good={mcFeedback === 'correct' && mcRight === option}
										class:wrong={mcFeedback === 'wrong' && mcWrong === option}
										data-value={option}
										type="button"
										disabled={mcBusy}
										aria-label={String(option)}
										onclick={() => mcAnswer(option)}
									>
										<span class="mc-coin-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback mc-feedback"
						class:good={mcFeedback === 'correct'}
						class:retry={mcFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if mcFeedback === 'correct'}{m.correctTap()}{:else if mcFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if ssDone}
					<div class="proto-done">
						<Confetti />
						<div class="ss-win-art" aria-hidden="true">
							<span class="ss-win-cue"><FruitArt fruit="apple" /></span>
							<span class="ss-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="ss-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ssStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ssBoard + 1} of {TOTAL_DEMO_BOARDS} · {ssCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="ss-helper" class:good={ssFilled}>{ssHelper}</p>
					<div class="ss-pips" aria-hidden="true">
						{#each ssPips as done, index (index)}
							<span class="ss-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="ss-stage" data-feedback={ssFeedback ?? ''} data-board={ssBoard + 1}>
						<span class="ss-sky" aria-hidden="true"></span>
						<span class="ss-sun" aria-hidden="true"></span>
						<span class="ss-cloud c1" aria-hidden="true"></span>
						<span class="ss-cloud c2" aria-hidden="true"></span>
						<span class="ss-hill back" aria-hidden="true"></span>
						<span class="ss-hill front" aria-hidden="true"></span>
						<span class="ss-bank" aria-hidden="true"></span>
						<span class="ss-pond" aria-hidden="true"></span>
						<span class="ss-shimmer" aria-hidden="true"></span>
						<i class="ss-lily l1" aria-hidden="true"></i>
						<i class="ss-lily l2" aria-hidden="true"></i>
						<i class="ss-lily l3" aria-hidden="true"></i>
						<i class="ss-reed r1" aria-hidden="true"></i>
						<i class="ss-reed r2" aria-hidden="true"></i>
						<i class="ss-reed r3" aria-hidden="true"></i>
						<i class="ss-reed r4" aria-hidden="true"></i>
						<i class="ss-dragonfly" aria-hidden="true"></i>
						<div class="ss-play">
							<div class="ss-path">
								<div class="ss-bunny" class:hop={ssFilled}>
									<BunnyFace emotion="happy" />
								</div>
								<div class="ss-row" role="group" aria-label={`Stepping stones ${ssLabel}`}>
									{#each ssStones as stone (stone.index)}
										{@const lit = !stone.blank && ssFilled}
										<span
											class="ss-stone"
											class:ss-gap={stone.blank}
											class:blank-slot={stone.blank}
											class:hot={stone.blank && ssDragActive && ssHover}
											class:good={stone.blank && ssFilled}
											class:lit
											data-slot={stone.index + 1}
											data-kind={stone.blank ? 'blank' : 'filled'}
											style={`--i:${stone.index}`}
										>
											{#if stone.value !== null}
												<span class="ss-num">{stone.value}</span>
											{:else}
												<span class="ss-q">?</span>
											{/if}
											{#if stone.blank && ssFilled}
												<span class="ss-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="ss-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</span>
									{/each}
								</div>
							</div>
							<div class="ss-tray" role="group" aria-label="Which pebble fills the gap?">
								{#each ssCurrent.round.options as option (option)}
									<button
										class="ss-pebble"
										class:good={ssFeedback === 'correct' && ssRight === option}
										class:wrong={ssFeedback === 'wrong' && ssWrong === option}
										data-value={option}
										type="button"
										disabled={ssBusy}
										aria-label={String(option)}
										onpointerdown={(event) => ssDown(event, option)}
										onclick={() => ssClick(option)}
									>
										{option}
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback ss-feedback"
						class:good={ssFeedback === 'correct'}
						class:retry={ssFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ssFeedback === 'correct'}{m.correctTap()}{:else if ssFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if tpDone}
					<div class="proto-done">
						<Confetti />
						<div class="tp-win-art" aria-hidden="true">
							<span class="tp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="tp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={tpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {tpBoard + 1} of {TOTAL_DEMO_BOARDS} · {tpCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="tp-helper" class:good={tpFilled}>{tpHelper}</p>
					<div class="tp-pips" aria-hidden="true">
						{#each tpPips as done, index (index)}
							<span class="tp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tp-stage" data-feedback={tpFeedback ?? ''} data-board={tpBoard + 1}>
						<span class="tp-sky" aria-hidden="true"></span>
						<span class="tp-moon" aria-hidden="true"></span>
						<i class="tp-star s1" aria-hidden="true"></i>
						<i class="tp-star s2" aria-hidden="true"></i>
						<i class="tp-star s3" aria-hidden="true"></i>
						<i class="tp-star s4" aria-hidden="true"></i>
						<i class="tp-star s5" aria-hidden="true"></i>
						<i class="tp-star s6" aria-hidden="true"></i>
						<span class="tp-hill back" aria-hidden="true"></span>
						<span class="tp-hill front" aria-hidden="true"></span>
						<span class="tp-meadow" aria-hidden="true"></span>
						<span class="tp-tree" aria-hidden="true">
							<i class="tp-trunk"></i><i class="tp-canopy c1"></i><i class="tp-canopy c2"></i><i
								class="tp-canopy c3"
							></i>
						</span>
						<span class="tp-string" aria-hidden="true"></span>
						<i class="tp-lantern l1" aria-hidden="true"></i>
						<i class="tp-lantern l2" aria-hidden="true"></i>
						<i class="tp-lantern l3" aria-hidden="true"></i>
						<span class="tp-blanket" aria-hidden="true"></span>
						<i class="tp-fly f1" aria-hidden="true"></i>
						<i class="tp-fly f2" aria-hidden="true"></i>
						<i class="tp-fly f3" aria-hidden="true"></i>
						<i class="tp-fly f4" aria-hidden="true"></i>
						<div class="tp-play">
							<div class="tp-row" role="group" aria-label={`Picnic plates ${tpLabel}`}>
								{#each tpPlates as cell (cell.index)}
									<div
										class="tp-plate"
										class:blank-slot={cell.blank}
										class:good={cell.blank && tpFilled}
										data-slot={cell.index + 1}
										data-kind={cell.blank ? 'blank' : 'filled'}
									>
										{#if cell.value !== null}
											<span class="tp-num">{cell.value}</span>
											<span class="tp-dish">
												<span class="tp-fruits" aria-hidden="true">
													{#each countOf(cell.value ?? 0) as k (k)}
														<span
															class="tp-mini"
															class:fill={cell.blank}
															style={`--d:${cell.blank ? k * 45 : 0}ms`}
														>
															<FruitArt fruit={tpCurrent.fruit} i={cell.index + k} />
														</span>
													{/each}
												</span>
											</span>
											{#if cell.blank}
												<span class="tp-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="tp-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											<span class="tp-q" aria-hidden="true">?</span>
											<span class="tp-dish empty" aria-hidden="true"></span>
										{/if}
									</div>
								{/each}
							</div>
							<div class="tp-baskets" role="group" aria-label="Which basket fills the empty plate?">
								{#each tpCurrent.round.options as option (option)}
									<button
										class="tp-basket"
										class:good={tpFeedback === 'correct' && tpRight === option}
										class:wrong={tpFeedback === 'wrong' && tpWrong === option}
										data-value={option}
										type="button"
										disabled={tpBusy}
										aria-label={`Basket with ${option}`}
										onclick={() => tpAnswer(option)}
									>
										<span class="tp-basket-fruits" aria-hidden="true">
											{#each countOf(option) as k (k)}
												<span class="tp-bmini"><FruitArt fruit={tpCurrent.fruit} i={k} /></span>
											{/each}
										</span>
										<span class="tp-basket-body" aria-hidden="true"></span>
										<span class="tp-tag" aria-hidden="true">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback tp-feedback"
						class:good={tpFeedback === 'correct'}
						class:retry={tpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if tpFeedback === 'correct'}{m.correctTap()}{:else if tpFeedback === 'wrong'}{m.tryAgain()}{/if}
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

	<section class="proto-tray" aria-label="Fruits in What is missing?">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this mechanics
				round) plus the shared realistic bunny <code>face.happy</code> sticker in B — legacy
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

{#if iteration === 'B' && ssGhost && ssDragActive && ssDragValue !== null}
	<span class="ss-ghost" style={`left:${ssGhost.x}px; top:${ssGhost.y}px;`} aria-hidden="true">
		{ssDragValue}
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
	onpointermove={ssMove}
	onpointerup={ssUp}
	onpointercancel={ssCancel}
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

	.mc-win-art,
	.ss-win-art,
	.tp-win-art {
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

	.mc-win-cue,
	.ss-win-cue,
	.tp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mc-win-cue :global(svg),
	.ss-win-cue :global(svg),
	.tp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-stars,
	.ss-win-stars,
	.tp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mc-win-stars span:nth-child(2),
	.ss-win-stars span:nth-child(2),
	.tp-win-stars span:nth-child(2) {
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
	.mc-helper,
	.ss-helper,
	.tp-helper {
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

	.mc-helper.good,
	.ss-helper.good,
	.tp-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.mc-pips,
	.ss-pips,
	.tp-pips {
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

	.mc-pip,
	.ss-pip,
	.tp-pip {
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

	.mc-pip.full,
	.ss-pip.full,
	.tp-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.mc-pip.full::before,
	.ss-pip.full::before,
	.tp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.mc-burst,
	.ss-burst,
	.tp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.mc-spark,
	.ss-spark,
	.tp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: miss-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.mc-spark:nth-child(even),
	.ss-spark:nth-child(even),
	.tp-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.mc-spark:nth-child(3n),
	.ss-spark:nth-child(3n),
	.tp-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Market crate row ──────────────────────────────────────────────── */
	.mc-stage {
		position: relative;
		min-height: 25.6rem;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #cfeafc;
	}

	.mc-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #bfe6fc 0%, #fff1d8 94%);
		pointer-events: none;
		z-index: 0;
	}

	.mc-sun {
		position: absolute;
		right: 1.9rem;
		top: 4.15rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.38),
			0 0 0 0.9rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.mc-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.98rem 0.14rem 0 -0.08rem #ffffff,
			-0.78rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: miss-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.mc-cloud.c1 {
		left: 1.3rem;
		top: 5.55rem;
	}

	.mc-cloud.c2 {
		right: 5.7rem;
		top: 4.85rem;
		width: 2.5rem;
		height: 1rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.mc-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.mc-hill.back {
		top: 31%;
		height: 24%;
		background: linear-gradient(180deg, #b7e2a0, #97d284);
		z-index: 0;
	}

	.mc-hill.front {
		top: 37%;
		height: 21%;
		background: linear-gradient(180deg, #9cd688, #80c66e);
		z-index: 0;
	}

	.mc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background:
			radial-gradient(circle at 12% 30%, rgba(255, 244, 224, 0.4) 0 0.22rem, transparent 0.24rem),
			radial-gradient(circle at 82% 62%, rgba(190, 120, 60, 0.22) 0 0.2rem, transparent 0.22rem),
			linear-gradient(180deg, #f7d3a3, #e8aa68);
		z-index: 0;
		pointer-events: none;
	}

	.mc-awning {
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 2.25rem;
		z-index: 2;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.2rem, #fff6e8 2.2rem 4.4rem);
		box-shadow: 0 0.22rem 0.35rem rgba(120, 70, 30, 0.18);
		pointer-events: none;
	}

	.mc-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 1.1rem;
		background:
			radial-gradient(circle at 25% 0, #e4574f 0 1.05rem, transparent 1.08rem) 0 0 / 4.4rem 1.1rem
				repeat-x,
			radial-gradient(circle at 75% 0, #fff6e8 0 1.05rem, transparent 1.08rem) 0 0 / 4.4rem 1.1rem
				repeat-x;
	}

	.mc-bunting {
		position: absolute;
		left: 13%;
		right: 13%;
		top: 3.62rem;
		display: flex;
		justify-content: space-between;
		z-index: 3;
		pointer-events: none;
	}

	.mc-bunting::before {
		content: '';
		position: absolute;
		left: -5%;
		right: -5%;
		top: -0.12rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(160, 110, 60, 0.55);
	}

	.mc-bunting i {
		display: block;
		width: 1rem;
		height: 1.05rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.mc-bunting i:nth-child(3n + 2) {
		background: #6fb7e8;
	}

	.mc-bunting i:nth-child(3n) {
		background: #f28a7a;
	}

	.mc-post {
		position: absolute;
		top: 3.3rem;
		bottom: 34%;
		width: 0.55rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #b98548, #8f5a2b);
		box-shadow: 0.1rem 0 0.2rem rgba(80, 50, 20, 0.18);
		z-index: 2;
		pointer-events: none;
	}

	.mc-post.left {
		left: 4%;
	}

	.mc-post.right {
		right: 4%;
	}

	.mc-stall {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2.15rem;
		margin-top: 4.2rem;
		padding-bottom: 0.3rem;
	}

	.mc-row {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.65rem;
		padding: 0.9rem 0.85rem 0.55rem;
		border-radius: 1.05rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 2.1rem
			),
			linear-gradient(180deg, #e9b26d, #cf9552);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.3rem 0 rgba(90, 55, 20, 0.24),
			0 0.55rem 0.9rem rgba(90, 55, 20, 0.16);
		box-sizing: border-box;
	}

	.mc-crate {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6.5rem;
		height: 8.3rem;
		padding: 0.45rem 0.25rem 0.35rem;
		border-radius: 0.85rem;
		border: 3px solid #b98548;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(185, 133, 72, 0.14) 0 0.12rem,
				transparent 0.12rem 1.55rem
			),
			linear-gradient(180deg, #fff8ea 0%, #fbe8c9 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.22rem 0 rgba(120, 75, 30, 0.18);
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.mc-crate.blank-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #c89355;
		background: rgba(255, 250, 240, 0.5);
		box-shadow: inset 0 0 0 0.22rem rgba(255, 250, 240, 0.55);
	}

	.mc-crate.blank-slot.good {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(111, 191, 115, 0.14) 0 0.12rem,
				transparent 0.12rem 1.55rem
			),
			linear-gradient(180deg, #f6fdf3 0%, #e4f5df 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3),
			0 0.22rem 0 #4f9f4a;
	}

	.mc-num {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2.5px solid #b98548;
		color: #5a3b24;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.14rem 0 #9c642f;
		box-sizing: border-box;
	}

	.mc-crate.blank-slot.good .mc-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
		animation: miss-good-hop 420ms ease;
	}

	.mc-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-start;
		gap: 0.08rem;
		width: 100%;
		margin-top: 0.34rem;
		padding: 0 0.12rem;
		box-sizing: border-box;
	}

	.mc-mini {
		display: grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
	}

	.mc-mini.fill {
		animation: miss-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.mc-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.mc-q {
		display: grid;
		place-items: center;
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 50%;
		border: 2.5px dashed #c89355;
		color: #b98548;
		font-size: 2.2rem;
		font-weight: 800;
		line-height: 1;
		background: rgba(255, 253, 247, 0.7);
	}

	.mc-burst {
		left: 50%;
		top: 58%;
	}

	.mc-coins {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.15rem;
	}

	.mc-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.05rem;
		height: 4.05rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b98548;
		background: radial-gradient(circle at 35% 30%, #ffe7bd 0 32%, #f0c07e 60%, #dca35f 100%);
		color: #5a3b24;
		font: inherit;
		font-size: 1.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 240, 0.8),
			0 0.26rem 0 #9c642f,
			0 0.42rem 0.6rem rgba(70, 45, 20, 0.22);
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.mc-coin::before {
		content: '';
		position: absolute;
		inset: 0.27rem;
		border-radius: 50%;
		border: 1.5px dashed #b98548;
		opacity: 0.65;
		pointer-events: none;
	}

	.mc-coin:disabled {
		cursor: default;
	}

	.mc-coin:disabled:not(.good):not(.wrong) {
		opacity: 0.6;
	}

	.mc-coin:not(:disabled):hover {
		transform: translateY(-0.16rem) rotate(-3deg);
	}

	.mc-coin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.mc-coin.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.26rem 0 #4f9f4a;
		animation: miss-good-hop 420ms ease;
	}

	.mc-coin.good::before {
		border-color: #6fbf73;
	}

	.mc-coin.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: miss-shake 420ms ease;
	}

	.mc-coin.wrong::before {
		border-color: #e4574f;
	}

	.mc-coin-num {
		position: relative;
		z-index: 1;
	}

	/* ── B — Bunny's stepping stones ───────────────────────────────────────── */
	.ss-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #cfe4dc;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #d8f1ec;
	}

	.ss-sky {
		position: absolute;
		inset: 0 0 40% 0;
		background: linear-gradient(180deg, #bfe9f5 0%, #e9f8ee 78%, #d8f1ec 100%);
		pointer-events: none;
		z-index: 0;
	}

	.ss-sun {
		position: absolute;
		left: 1.5rem;
		top: 0.9rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.38),
			0 0 0 0.85rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.ss-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.98rem 0.14rem 0 -0.08rem #ffffff,
			-0.78rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: miss-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.ss-cloud.c1 {
		right: 1.4rem;
		top: 1.1rem;
	}

	.ss-cloud.c2 {
		left: 6.4rem;
		top: 2.3rem;
		width: 2.4rem;
		height: 0.96rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.ss-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.ss-hill.back {
		left: -18%;
		right: 35%;
		top: 14%;
		height: 26%;
		background: linear-gradient(180deg, #a9dfc4, #7fc9ae);
		z-index: 0;
	}

	.ss-hill.front {
		left: 38%;
		right: -18%;
		top: 17%;
		height: 24%;
		background: linear-gradient(180deg, #8ed2b4, #68b99e);
		z-index: 0;
	}

	.ss-bank {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background: linear-gradient(180deg, #93d68f, #69b86c);
		z-index: 0;
		pointer-events: none;
	}

	.ss-pond {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 25%;
		bottom: 9%;
		border-radius: 48% 52% 46% 54% / 40% 44% 56% 60%;
		background: radial-gradient(ellipse at 30% 22%, #aee6e0 0%, #82d1d2 44%, #5fb9c2 100%);
		border: 4px solid #eef9ec;
		box-shadow:
			inset 0 0.4rem 0.9rem rgba(20, 90, 100, 0.18),
			0 0.35rem 0.9rem rgba(40, 90, 80, 0.14);
		box-sizing: border-box;
		z-index: 1;
		pointer-events: none;
	}

	.ss-shimmer {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 29%;
		bottom: 14%;
		border-radius: 46% 52% 48% 54% / 44% 46% 54% 56%;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 0.95rem,
			rgba(255, 255, 255, 0.3) 0.95rem 1.02rem,
			transparent 1.02rem 1.5rem
		);
		animation: ss-water-shimmer 6s linear infinite;
		z-index: 1;
		pointer-events: none;
	}

	.ss-lily {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #8fd48e 0%, #5cb56b 70%);
		box-shadow: 0 0.14rem 0.2rem rgba(20, 80, 80, 0.22);
		z-index: 2;
		pointer-events: none;
	}

	.ss-lily::after {
		content: '';
		position: absolute;
		right: 16%;
		top: 12%;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fff8ea;
		box-shadow: 0 0 0 1.5px #ffd66e;
	}

	.ss-lily.l1 {
		left: 6%;
		bottom: 19%;
		width: 1.9rem;
		height: 1.05rem;
	}

	.ss-lily.l2 {
		right: 6%;
		top: 48%;
		width: 1.65rem;
		height: 0.95rem;
	}

	.ss-lily.l3 {
		left: 12%;
		top: 54%;
		width: 1.3rem;
		height: 0.76rem;
	}

	.ss-lily.l3::after {
		display: none;
	}

	.ss-reed {
		position: absolute;
		bottom: 7%;
		width: 0.28rem;
		height: 4.1rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #6fb56b, #4b9a56);
		transform-origin: 50% 100%;
		animation: ss-reed-sway 4s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.ss-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.45rem;
		width: 0.62rem;
		height: 1.55rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713f, #7c4e27);
	}

	.ss-reed.r1 {
		left: 1.5rem;
		bottom: 9%;
	}

	.ss-reed.r2 {
		left: 3.1rem;
		bottom: 6%;
		height: 3.3rem;
		animation-duration: 4.8s;
		animation-direction: alternate-reverse;
	}

	.ss-reed.r3 {
		right: 1.5rem;
		bottom: 9%;
		height: 3.8rem;
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.ss-reed.r4 {
		right: 3.2rem;
		bottom: 6%;
		height: 3rem;
		animation-duration: 5.2s;
	}

	.ss-dragonfly {
		position: absolute;
		right: 14%;
		top: 33%;
		width: 1.9rem;
		height: 0.7rem;
		z-index: 3;
		animation: ss-dragonfly-hover 3.6s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.ss-dragonfly::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		right: 0.15rem;
		top: 50%;
		height: 0.2rem;
		margin-top: -0.1rem;
		border-radius: 999px;
		background: #2f6d74;
	}

	.ss-dragonfly::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.1rem;
		width: 0.9rem;
		height: 0.78rem;
		border-radius: 70% 30% 60% 40%;
		background: rgba(255, 255, 255, 0.85);
		box-shadow:
			0.32rem 0.14rem 0 rgba(214, 242, 246, 0.9),
			-0.2rem 0.2rem 0 rgba(214, 242, 246, 0.75);
	}

	.ss-play {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2.2rem;
		margin-top: 2.4rem;
		padding-bottom: 0.3rem;
	}

	.ss-path {
		position: relative;
		padding-top: 4.05rem;
	}

	.ss-bunny {
		position: absolute;
		left: 0.4rem;
		top: 0;
		z-index: 3;
		width: 3.6rem;
		height: 3.6rem;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(40, 80, 80, 0.25));
	}

	.ss-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ss-bunny.hop {
		animation: ss-bunny-hop 900ms cubic-bezier(0.3, 0.7, 0.4, 1) both;
	}

	.ss-row {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.6rem;
	}

	.ss-stone {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.05rem;
		border-radius: 50% 48% 46% 52% / 56% 52% 48% 44%;
		border: 3px solid #9c8f77;
		background: radial-gradient(circle at 35% 28%, #f6f1e6 0%, #d9d0be 48%, #b3a891 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.3rem 0 rgba(40, 90, 90, 0.28);
		color: #5d503b;
		font-size: 1.95rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.ss-stone.ss-gap {
		border-style: dashed;
		border-color: #e0a64e;
		background: rgba(233, 250, 246, 0.55);
		box-shadow: inset 0 0 0 0.2rem rgba(255, 252, 244, 0.45);
		color: #b07a3a;
	}

	.ss-stone.ss-gap .ss-q {
		display: block;
	}

	.ss-stone.ss-gap .ss-num {
		animation: miss-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.ss-stone.ss-gap.hot {
		border-color: #f5a623;
		background: rgba(255, 244, 214, 0.75);
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.42),
			0 0 0.8rem rgba(245, 166, 35, 0.5);
		transform: scale(1.05);
	}

	.ss-stone.ss-gap.good {
		border-style: solid;
		border-color: #4f9f4a;
		background: radial-gradient(circle at 35% 28%, #eaf8e4 0%, #b9e3ae 55%, #8fd085 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.7),
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.3rem 0 #4f9f4a;
		color: #2d6b32;
	}

	.ss-stone.lit {
		animation: ss-stone-glow 640ms ease both;
		animation-delay: calc(var(--i, 0) * 150ms);
	}

	.ss-burst {
		left: 50%;
		top: 50%;
	}

	.ss-tray {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		padding: 0.5rem 0.8rem 0.45rem;
		border-radius: 1.1rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.13rem,
				transparent 0.13rem 1.45rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.24);
	}

	.ss-pebble {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.8rem;
		height: 3.4rem;
		padding: 0;
		border-radius: 50% 48% 46% 52% / 56% 52% 48% 44%;
		border: 3px solid #9c8f77;
		background: radial-gradient(circle at 35% 28%, #ffffff 0%, #e4dccb 45%, #bfb49c 100%);
		color: #5d503b;
		font: inherit;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.8),
			0 0.24rem 0 #8a7d66,
			0 0.4rem 0.5rem rgba(50, 55, 45, 0.24);
		cursor: pointer;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}

	.ss-pebble:disabled {
		cursor: default;
	}

	.ss-pebble:disabled:not(.good):not(.wrong) {
		opacity: 0.6;
	}

	.ss-pebble:not(:disabled):hover {
		transform: translateY(-0.14rem) rotate(-2deg);
	}

	.ss-pebble:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ss-pebble.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.24rem 0 #4f9f4a;
		animation: miss-good-hop 420ms ease;
	}

	.ss-pebble.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
		animation: miss-shake 420ms ease;
	}

	.ss-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.1rem;
		border-radius: 50% 48% 46% 52% / 56% 52% 48% 44%;
		border: 2px solid #8a7d66;
		background: radial-gradient(circle at 35% 28%, #ffffff 0%, #e4dccb 45%, #bfb49c 100%);
		color: #5d503b;
		font-size: 1.6rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.3rem 0.45rem rgba(40, 70, 70, 0.32);
		transform: translate(-50%, -50%) rotate(-4deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	/* ── C — Twilight picnic baskets ───────────────────────────────────────── */
	.tp-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.75rem 0.7rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #d8c4e0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #6a63a5;
	}

	.tp-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			180deg,
			#56589c 0%,
			#7d6fb2 30%,
			#c88db4 58%,
			#efb8a6 82%,
			#f9d2ad 100%
		);
		pointer-events: none;
		z-index: 0;
	}

	.tp-moon {
		position: absolute;
		right: 1.9rem;
		top: 1rem;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: transparent;
		box-shadow: 0.4rem 0.26rem 0 0 #fff3c4;
		transform: rotate(-10deg);
		filter: drop-shadow(0 0 0.5rem rgba(255, 240, 180, 0.55));
		z-index: 1;
		pointer-events: none;
	}

	.tp-star {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff8dc;
		box-shadow: 0 0 0.3rem 0.08rem rgba(255, 248, 220, 0.7);
		animation: tp-twinkle 2.8s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.tp-star.s1 {
		left: 8%;
		top: 1.1rem;
	}

	.tp-star.s2 {
		left: 30%;
		top: 0.7rem;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -0.9s;
	}

	.tp-star.s3 {
		left: 52%;
		top: 1.5rem;
		animation-delay: -1.6s;
	}

	.tp-star.s4 {
		right: 22%;
		top: 0.9rem;
		width: 0.2rem;
		height: 0.2rem;
		animation-delay: -2.1s;
	}

	.tp-star.s5 {
		right: 6%;
		top: 2.5rem;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -0.4s;
	}

	.tp-star.s6 {
		left: 15%;
		top: 2.3rem;
		width: 0.2rem;
		height: 0.2rem;
		animation-delay: -1.3s;
	}

	.tp-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.tp-hill.back {
		top: 39%;
		height: 22%;
		background: linear-gradient(180deg, #7a6aa8, #625691);
		z-index: 0;
	}

	.tp-hill.front {
		top: 45%;
		height: 19%;
		background: linear-gradient(180deg, #5f7f8f, #4a6c78);
		z-index: 0;
	}

	.tp-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 44%;
		background: linear-gradient(180deg, #5c9a86, #3f7668);
		z-index: 0;
		pointer-events: none;
	}

	.tp-tree {
		position: absolute;
		left: 0.3rem;
		top: 4.4rem;
		width: 6.2rem;
		height: 8.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.tp-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.05rem;
		height: 3.6rem;
		margin-left: -0.52rem;
		border-radius: 0.3rem 0.3rem 0.1rem 0.1rem;
		background: linear-gradient(90deg, #4c3a5c, #382a47 62%, #2b2038);
	}

	.tp-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #3f7d7c 0 34%, #2f6367 70%, #254f56 100%);
		box-shadow: inset -0.2rem -0.25rem 0 rgba(20, 50, 55, 0.22);
	}

	.tp-canopy.c1 {
		left: 0.4rem;
		top: 0.2rem;
		width: 3.9rem;
		height: 3.6rem;
	}

	.tp-canopy.c2 {
		right: 0.2rem;
		top: 1.2rem;
		width: 3.1rem;
		height: 2.9rem;
	}

	.tp-canopy.c3 {
		left: 1.6rem;
		top: 2.7rem;
		width: 3.1rem;
		height: 2.7rem;
	}

	.tp-string {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 2.15rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(255, 240, 214, 0.4);
		z-index: 2;
		pointer-events: none;
	}

	.tp-lantern {
		position: absolute;
		width: 1.4rem;
		height: 1.8rem;
		border-radius: 42% 42% 46% 46%;
		border: 2px solid #b9782f;
		background: radial-gradient(circle at 40% 35%, #fff4c2 0 30%, #ffd166 70%, #f2a93b 100%);
		box-shadow:
			0 0 0.85rem 0.32rem rgba(255, 205, 110, 0.55),
			0 0.2rem 0.3rem rgba(40, 20, 60, 0.32);
		animation: tp-lantern-glow 3.4s ease-in-out infinite alternate;
		z-index: 2;
		pointer-events: none;
	}

	.tp-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 2px;
		height: 0.55rem;
		transform: translateX(-50%);
		background: rgba(255, 240, 214, 0.6);
	}

	.tp-lantern.l1 {
		left: 16%;
		top: 2.45rem;
	}

	.tp-lantern.l2 {
		left: 48%;
		top: 3.1rem;
		animation-delay: -1.2s;
	}

	.tp-lantern.l3 {
		right: 17%;
		top: 2.5rem;
		animation-delay: -2.2s;
	}

	.tp-blanket {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 27%;
		bottom: 7%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#c7b2e6 0% 25%, #f5eefc 0% 50%) 0 0 / 1.9rem 1.9rem;
		border: 3px solid #fbf5ff;
		box-shadow: 0 0.4rem 0.9rem rgba(25, 20, 55, 0.32);
		transform: rotate(-1.2deg);
		opacity: 0.96;
		z-index: 1;
		pointer-events: none;
	}

	.tp-fly {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff2a8;
		box-shadow:
			0 0 0.4rem 0.16rem rgba(255, 226, 120, 0.75),
			0 0 1rem 0.3rem rgba(255, 210, 90, 0.35);
		animation: tp-firefly 4.2s ease-in-out infinite alternate;
		z-index: 3;
		pointer-events: none;
	}

	.tp-fly.f1 {
		left: 7%;
		top: 44%;
	}

	.tp-fly.f2 {
		right: 8%;
		top: 38%;
		animation-delay: -1.4s;
	}

	.tp-fly.f3 {
		left: 12%;
		bottom: 12%;
		animation-delay: -2.3s;
	}

	.tp-fly.f4 {
		right: 11%;
		bottom: 9%;
		animation-delay: -3.1s;
	}

	.tp-play {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2.3rem;
		margin-top: 4.5rem;
		padding-bottom: 0.3rem;
	}

	.tp-row {
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 0.7rem;
	}

	.tp-plate {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 6.1rem;
		height: 8.1rem;
	}

	.tp-num {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		margin-bottom: -0.75rem;
		border-radius: 50%;
		border: 2.5px solid #b98548;
		background: #fffaf0;
		color: #5a3b24;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.16rem 0 #9c642f;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tp-dish {
		position: relative;
		z-index: 1;
		flex: none;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 5.6rem;
		height: 5.6rem;
		padding: 0.45rem;
		border-radius: 50%;
		border: 3px solid #d9bf9a;
		background: radial-gradient(circle at 38% 30%, #fffdf8 0%, #fdf3e2 55%, #efdcc0 100%);
		box-shadow:
			inset 0 0 0 0.24rem #fffaf0,
			inset 0 0 0 0.34rem #e9d5b4,
			0 0.24rem 0.5rem rgba(30, 18, 60, 0.3);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tp-dish.empty {
		border-style: dashed;
		border-color: #b98548;
		background: rgba(255, 250, 245, 0.5);
		box-shadow: inset 0 0 0 0.2rem rgba(255, 252, 246, 0.5);
	}

	.tp-plate.blank-slot.good .tp-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.16rem 0 #4f9f4a;
		animation: miss-good-hop 420ms ease;
	}

	.tp-plate.blank-slot.good .tp-dish {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 0.24rem #fffaf0,
			inset 0 0 0 0.34rem #bfe3b8,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3),
			0 0.24rem 0.5rem rgba(30, 18, 60, 0.3);
	}

	.tp-q {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		margin-bottom: -0.75rem;
		border-radius: 50%;
		border: 2.5px dashed #b98548;
		background: rgba(255, 250, 240, 0.82);
		color: #a66f38;
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.tp-fruits {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.04rem;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.tp-mini {
		display: grid;
		place-items: center;
		width: 0.9rem;
		height: 0.9rem;
	}

	.tp-mini.fill {
		animation: miss-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.tp-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.tp-burst {
		left: 50%;
		top: 58%;
	}

	.tp-baskets {
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1rem;
	}

	.tp-basket {
		position: relative;
		display: block;
		width: 6.1rem;
		height: 7rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		transition:
			transform 150ms ease,
			opacity 150ms ease;
	}

	.tp-basket:disabled {
		cursor: default;
	}

	.tp-basket:disabled:not(.good):not(.wrong) {
		opacity: 0.6;
	}

	.tp-basket:not(:disabled):hover {
		transform: translateY(-0.16rem);
	}

	.tp-basket:focus-visible {
		outline: 3px solid #ffd66e;
		outline-offset: 4px;
		border-radius: 0.9rem;
	}

	.tp-basket-fruits {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 0;
		height: 3.7rem;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-end;
		justify-content: center;
		gap: 0.04rem;
		padding: 0 0.05rem;
		box-sizing: border-box;
		pointer-events: none;
	}

	.tp-bmini {
		display: grid;
		place-items: center;
		width: 0.9rem;
		height: 0.9rem;
	}

	.tp-bmini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tp-basket-body {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 3.45rem;
		bottom: 0.7rem;
		z-index: 3;
		border-radius: 0.7rem 0.7rem 1.35rem 1.35rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.25) 0 0.14rem,
				transparent 0.14rem 0.9rem
			),
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.2) 0 0.12rem,
				transparent 0.12rem 0.72rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.55),
			0 0.24rem 0 rgba(80, 48, 18, 0.28);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
	}

	.tp-tag {
		position: absolute;
		left: 50%;
		bottom: 0.05rem;
		transform: translateX(-50%);
		z-index: 4;
		display: grid;
		place-items: center;
		min-width: 1.95rem;
		height: 1.65rem;
		padding: 0 0.42rem;
		border-radius: 999px;
		border: 2px solid #b98548;
		background: #fffaf0;
		color: #5a3b24;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.14rem 0 #9c642f;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.tp-basket.good {
		animation: miss-good-hop 420ms ease;
	}

	.tp-basket.good .tp-basket-body {
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(70, 130, 70, 0.2) 0 0.14rem,
				transparent 0.14rem 0.9rem
			),
			linear-gradient(180deg, #d6efcf, #a9d9a0);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6),
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
	}

	.tp-basket.good .tp-tag {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
	}

	.tp-basket.wrong {
		animation: miss-shake 420ms ease;
	}

	.tp-basket.wrong .tp-basket-body {
		border-color: #e4574f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 50, 40, 0.18) 0 0.14rem,
				transparent 0.14rem 0.9rem
			),
			linear-gradient(180deg, #ffd7d3, #f3aaa4);
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.24rem 0 #c0453e;
	}

	.tp-basket.wrong .tp-tag {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		box-shadow: 0 0.14rem 0 #c0453e;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes miss-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes miss-spark {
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

	@keyframes miss-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes miss-shake {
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

	@keyframes miss-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.4);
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

	@keyframes ss-water-shimmer {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 0 1.5rem;
		}
	}

	@keyframes ss-reed-sway {
		from {
			transform: rotate(-3deg);
		}
		to {
			transform: rotate(4deg);
		}
	}

	@keyframes ss-dragonfly-hover {
		from {
			transform: translate(0, 0) rotate(-4deg);
		}
		to {
			transform: translate(-0.7rem, -0.45rem) rotate(4deg);
		}
	}

	@keyframes ss-bunny-hop {
		0% {
			left: 0.4rem;
			transform: translateY(0) scale(1);
		}
		18% {
			transform: translateY(-0.9rem) scale(1.06);
		}
		36% {
			transform: translateY(0) scale(0.98);
		}
		54% {
			transform: translateY(-0.9rem) scale(1.06);
		}
		72% {
			transform: translateY(0) scale(0.98);
		}
		90% {
			left: calc(100% - 4rem);
			transform: translateY(-0.75rem) scale(1.05);
		}
		100% {
			left: calc(100% - 4rem);
			transform: translateY(0) scale(1);
		}
	}

	@keyframes ss-stone-glow {
		0%,
		100% {
			box-shadow:
				inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
				0 0.3rem 0 rgba(40, 90, 90, 0.28),
				0 0 0 0 rgba(245, 166, 35, 0);
		}
		45% {
			box-shadow:
				inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
				0 0.3rem 0 rgba(40, 90, 90, 0.28),
				0 0 0 0.3rem rgba(245, 166, 35, 0.6);
		}
	}

	@keyframes tp-twinkle {
		from {
			opacity: 0.45;
			transform: scale(0.85);
		}
		to {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes tp-lantern-glow {
		from {
			box-shadow:
				0 0 0.6rem 0.2rem rgba(255, 205, 110, 0.42),
				0 0.2rem 0.3rem rgba(40, 20, 60, 0.32);
		}
		to {
			box-shadow:
				0 0 1.1rem 0.45rem rgba(255, 214, 120, 0.68),
				0 0.2rem 0.3rem rgba(40, 20, 60, 0.32);
		}
	}

	@keyframes tp-firefly {
		0% {
			opacity: 0.25;
			transform: translate(0, 0);
		}
		50% {
			opacity: 1;
		}
		100% {
			opacity: 0.45;
			transform: translate(0.7rem, -0.6rem);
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
		.mc-helper,
		.ss-helper,
		.tp-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.mc-stage {
			min-height: 20.8rem;
			padding: 0.65rem 0.3rem 0.55rem;
		}
		.mc-awning {
			height: 1.7rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff6e8 1.5rem 3rem);
		}
		.mc-awning::after {
			height: 0.8rem;
			background:
				radial-gradient(circle at 25% 0, #e4574f 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x,
				radial-gradient(circle at 75% 0, #fff6e8 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x;
		}
		.mc-bunting {
			left: 10%;
			right: 10%;
			top: 2.8rem;
		}
		.mc-bunting i {
			width: 0.72rem;
			height: 0.76rem;
		}
		.mc-post {
			top: 2.55rem;
			width: 0.4rem;
		}
		.mc-sun {
			right: 1rem;
			top: 3rem;
			width: 2rem;
			height: 2rem;
		}
		.mc-cloud.c1 {
			left: 0.8rem;
			top: 4.6rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.mc-cloud.c2 {
			right: 3.9rem;
			top: 4rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.mc-stall {
			gap: 1.45rem;
			margin-top: 3.7rem;
		}
		.mc-row {
			gap: 0.3rem;
			padding: 0.6rem 0.4rem 0.4rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.mc-crate {
			width: 4.1rem;
			height: 6.5rem;
			padding: 0.3rem 0.1rem 0.22rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.mc-num {
			width: 2rem;
			height: 2rem;
			font-size: 1.35rem;
			border-width: 2px;
			box-shadow: 0 0.1rem 0 #9c642f;
		}
		.mc-fruits {
			gap: 0.06rem;
			margin-top: 0.2rem;
			padding: 0;
		}
		.mc-mini {
			width: 0.68rem;
			height: 0.68rem;
		}
		.mc-q {
			width: 2.4rem;
			height: 2.4rem;
			font-size: 1.6rem;
			border-width: 2px;
		}
		.mc-coins {
			gap: 0.7rem;
		}
		.mc-coin {
			width: 3.4rem;
			height: 3.4rem;
			font-size: 1.6rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 250, 240, 0.8),
				0 0.22rem 0 #9c642f,
				0 0.36rem 0.5rem rgba(70, 45, 20, 0.22);
		}
		.mc-coin::before {
			inset: 0.22rem;
		}

		/* B mobile */
		.ss-stage {
			min-height: 25rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.ss-sun {
			left: 0.9rem;
			top: 0.7rem;
			width: 2rem;
			height: 2rem;
		}
		.ss-cloud.c1 {
			right: 0.8rem;
			top: 0.9rem;
			width: 2.2rem;
			height: 0.88rem;
		}
		.ss-cloud.c2 {
			left: 3.9rem;
			top: 1.9rem;
			width: 1.8rem;
			height: 0.74rem;
		}
		.ss-pond {
			border-width: 3px;
		}
		.ss-lily.l1 {
			left: 4%;
			bottom: 16%;
			width: 1.45rem;
			height: 0.82rem;
		}
		.ss-lily.l2 {
			right: 4%;
			top: 44%;
			width: 1.3rem;
			height: 0.74rem;
		}
		.ss-lily.l3 {
			display: none;
		}
		.ss-reed {
			width: 0.22rem;
			height: 3rem;
			bottom: 5%;
		}
		.ss-reed::before {
			width: 0.48rem;
			height: 1.15rem;
			top: -0.35rem;
		}
		.ss-reed.r1 {
			left: 0.9rem;
		}
		.ss-reed.r2 {
			left: 2.1rem;
			height: 2.35rem;
		}
		.ss-reed.r3 {
			right: 0.9rem;
			height: 2.75rem;
		}
		.ss-reed.r4 {
			right: 2.1rem;
			height: 2.2rem;
		}
		.ss-dragonfly {
			right: 13%;
			top: 29%;
			transform: scale(0.85);
		}
		.ss-play {
			gap: 1.5rem;
			margin-top: 2rem;
		}
		.ss-path {
			padding-top: 3.35rem;
		}
		.ss-bunny {
			left: 0.2rem;
			width: 3rem;
			height: 3rem;
		}
		.ss-row {
			gap: 0.34rem;
		}
		.ss-stone {
			width: 3.6rem;
			height: 3.2rem;
			font-size: 1.55rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0.12rem 0 rgba(255, 255, 255, 0.65),
				0 0.24rem 0 rgba(40, 90, 90, 0.28);
		}
		.ss-tray {
			gap: 0.55rem;
			padding: 0.4rem 0.55rem 0.36rem;
			border-width: 2.5px;
			border-radius: 0.95rem;
		}
		.ss-pebble {
			width: 3.35rem;
			height: 3.05rem;
			font-size: 1.55rem;
			border-width: 2.5px;
		}
		.ss-ghost {
			width: 3rem;
			height: 2.7rem;
			font-size: 1.4rem;
		}

		/* C mobile */
		.tp-stage {
			min-height: 25rem;
			padding: 0.65rem 0.25rem 0.55rem;
		}
		.tp-moon {
			right: 1.2rem;
			top: 0.75rem;
			width: 1.5rem;
			height: 1.5rem;
			box-shadow: 0.3rem 0.2rem 0 0 #fff3c4;
		}
		.tp-string {
			top: 1.7rem;
		}
		.tp-lantern {
			width: 1.05rem;
			height: 1.35rem;
			border-width: 1.5px;
		}
		.tp-lantern.l1 {
			left: 11%;
			top: 1.95rem;
		}
		.tp-lantern.l2 {
			left: 48%;
			top: 2.4rem;
		}
		.tp-lantern.l3 {
			right: 12%;
			top: 1.95rem;
		}
		.tp-tree {
			display: none;
		}
		.tp-star.s1 {
			left: 10%;
			top: 0.8rem;
		}
		.tp-star.s2 {
			left: 32%;
			top: 0.55rem;
		}
		.tp-star.s3 {
			left: 60%;
			top: 1.1rem;
		}
		.tp-star.s4 {
			right: 24%;
			top: 0.65rem;
		}
		.tp-blanket {
			left: 3%;
			right: 3%;
			top: 26%;
			bottom: 6%;
			background-size: 1.45rem 1.45rem;
		}
		.tp-fly.f1 {
			left: 5%;
			top: 42%;
		}
		.tp-fly.f2 {
			right: 5%;
			top: 36%;
		}
		.tp-play {
			gap: 1.55rem;
			margin-top: 4rem;
		}
		.tp-row {
			gap: 0.32rem;
		}
		.tp-plate {
			width: 4.1rem;
			height: 6.1rem;
		}
		.tp-num {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1.35rem;
			border-width: 2px;
			margin-bottom: -0.55rem;
			box-shadow: 0 0.1rem 0 #9c642f;
		}
		.tp-dish {
			width: 4rem;
			height: 4rem;
			padding: 0.28rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.16rem #fffaf0,
				inset 0 0 0 0.24rem #e9d5b4,
				0 0.2rem 0.4rem rgba(30, 18, 60, 0.3);
		}
		.tp-q {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1.2rem;
			border-width: 2px;
			margin-bottom: -0.55rem;
		}
		.tp-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.tp-baskets {
			gap: 0.5rem;
		}
		.tp-basket {
			width: 4.5rem;
			height: 5.8rem;
		}
		.tp-basket-fruits {
			height: 2.9rem;
			padding: 0 0.04rem;
		}
		.tp-bmini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.tp-basket-body {
			top: 2.72rem;
			bottom: 0.6rem;
			border-width: 2.5px;
			border-radius: 0.5rem 0.5rem 1rem 1rem;
		}
		.tp-tag {
			min-width: 1.6rem;
			height: 1.4rem;
			font-size: 0.88rem;
			border-width: 1.5px;
			bottom: 0.02rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mc-pip,
		.ss-pip,
		.tp-pip,
		.mc-crate,
		.mc-coin,
		.ss-stone,
		.ss-pebble,
		.tp-num,
		.tp-dish,
		.tp-basket,
		.tp-basket-body,
		.tp-tag {
			transition: none;
		}
		.mc-spark,
		.ss-spark,
		.tp-spark,
		.mc-cloud,
		.ss-cloud,
		.ss-shimmer,
		.ss-reed,
		.ss-dragonfly,
		.ss-stone.lit,
		.ss-bunny.hop,
		.ss-stone.ss-gap .ss-num,
		.mc-crate.blank-slot.good .mc-num,
		.mc-mini.fill,
		.tp-mini.fill,
		.tp-plate.blank-slot.good .tp-num,
		.tp-star,
		.tp-lantern,
		.tp-fly,
		.mc-coin.good,
		.mc-coin.wrong,
		.ss-pebble.good,
		.ss-pebble.wrong,
		.tp-basket.good,
		.tp-basket.wrong {
			animation: none;
		}
		.mc-burst,
		.ss-burst,
		.tp-burst {
			display: none;
		}
		.ss-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
