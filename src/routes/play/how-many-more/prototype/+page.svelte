<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — How many more redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the shared realistic fruit.* stickers and the shared realistic
	 * bunny face.happy in B and C:
	 *   A Picnic pair-up          — sunny picnic meadow; pair fruit one-for-one from the bigger plate, then tap how many are left over.
	 *   B Bunny's fill-up baskets — sunny market table; move extra fruit from the bigger basket onto the wooden Moved tray until both baskets match, then tap how many moved.
	 *   C Bunny's hop-line        — sunny garden path number line 0–10; hop Bunny from the smaller pile's stone to the bigger pile's stone, then tap how many hops.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		HOP_LINE_MAX,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		biggerCount,
		biggerSide,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		moreSentence,
		smallerCount,
		type PrototypeMechanicKey
	} from '#lib/how-many-more-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const PAIR_BUSY_MS = 120;
	const FLIGHT_MS = 160;
	const HOP_MS = 180;
	const SIDES = ['left', 'right'] as const;
	const STONES = Array.from({ length: HOP_LINE_MAX + 1 }, (_, i) => i);
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const PREFIX: Record<PrototypeMechanicKey, string> = { A: 'pp', B: 'fb', C: 'hl' };
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

	type Feedback = 'correct' | 'wrong' | null;
	type Side = 'left' | 'right';

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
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

	// ── A — Picnic pair-up ───────────────────────────────────────────────────
	let ppMatchedBig = $state<number[]>([]);
	let ppBusy = $state(false);
	const ppPaired = $derived(ppMatchedBig.length);
	const ppLeft = $derived(bigCount - ppPaired);
	const ppPhase = $derived<'match' | 'answer'>(ppPaired >= smallCount ? 'answer' : 'match');

	// ── B — Bunny's fill-up baskets ──────────────────────────────────────────
	let fbMovedIds = $state<string[]>([]);
	let fbBusy = $state(false);
	let fbFlying = $state(false);
	const fbBigSide = $derived(currentBigSide);
	const fbMoved = $derived(fbMovedIds.length);
	// Each move takes one extra fruit out of the bigger basket and sets it on the
	// separate wooden Moved tray, so the two base baskets match exactly when
	// moved === answer (bigger − moved === smaller).
	const fbCounts = $derived.by(() => {
		const small = smallCount;
		const big = bigCount;
		return fbBigSide === 'left'
			? { left: big - fbMoved, right: small }
			: { left: small, right: big - fbMoved };
	});
	const fbPhase = $derived<'fill' | 'answer'>(fbCounts.left === fbCounts.right ? 'answer' : 'fill');

	// ── C — Bunny's hop-line ─────────────────────────────────────────────────
	let hlPos = $state(smallerCount(DEMO_BOARDS[0]));
	let hlHops = $state(0);
	let hlHopping = $state(false);
	const hlFrom = $derived(smallCount);
	const hlTo = $derived(bigCount);
	const hlPhase = $derived<'hop' | 'answer'>(hlPos === hlTo && !hlHopping ? 'answer' : 'hop');

	const tilesAwake = $derived(
		iteration === 'A'
			? ppPhase === 'answer'
			: iteration === 'B'
				? fbPhase === 'answer'
				: hlPhase === 'answer'
	);

	const helper = $derived.by(() => {
		const c = current;
		if (feedback === 'correct') return moreSentence(c);
		if (iteration === 'A') {
			if (feedback === 'wrong')
				return 'Not quite — count the leftover fruit, then tap how many more.';
			if (ppPhase === 'answer') return 'Now tap how many fruit are left on the bigger plate.';
			if (ppPaired > 0) return 'Keep pairing — tap another fruit on the bigger plate.';
			return active.initialHelper;
		}
		if (iteration === 'B') {
			if (feedback === 'wrong')
				return 'Not quite — count the fruit that moved, then tap how many more.';
			if (fbPhase === 'answer') return 'Same! Both baskets match — tap how many fruit moved.';
			if (fbMoved > 0) return 'Keep moving extra fruit until both baskets match.';
			return active.initialHelper;
		}
		if (feedback === 'wrong') return "Not quite — count Bunny's hops, then tap how many more.";
		if (hlPhase === 'answer') return 'Bunny reached the bigger pile — tap how many hops!';
		if (hlHops > 0) return 'Keep tapping Bunny until you reach the bigger pile.';
		return active.initialHelper;
	});

	function resetVariant(idx: number): void {
		const b = DEMO_BOARDS[idx] ?? DEMO_BOARDS[0];
		ppMatchedBig = [];
		ppBusy = false;
		fbMovedIds = [];
		fbBusy = false;
		fbFlying = false;
		hlPos = smallerCount(b);
		hlHops = 0;
		hlHopping = false;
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
		resetVariant(0);
	}

	function ppTap(side: Side, index: number): void {
		if (!alive || done || feedback !== null || ppPhase !== 'match' || ppBusy) return;
		if (side !== currentBigSide) return;
		if (ppMatchedBig.includes(index)) return;
		ppMatchedBig = [...ppMatchedBig, index];
		ppBusy = true;
		timers.later(PAIR_BUSY_MS, () => {
			if (!alive) return;
			ppBusy = false;
		});
	}

	function fbTap(side: Side, id: string): void {
		if (!alive || done || feedback !== null || fbPhase !== 'fill' || fbBusy) return;
		if (side !== fbBigSide) return;
		if (fbMovedIds.includes(id)) return;
		fbMovedIds = [...fbMovedIds, id];
		fbBusy = true;
		fbFlying = true;
		timers.later(FLIGHT_MS, () => {
			if (!alive) return;
			fbBusy = false;
			fbFlying = false;
		});
	}

	function hlTap(): void {
		if (!alive || done || feedback !== null || hlPhase !== 'hop' || hlHopping) return;
		if (hlPos >= hlTo) return;
		hlPos += 1;
		hlHops += 1;
		hlHopping = true;
		timers.later(HOP_MS, () => {
			if (!alive) return;
			hlHopping = false;
		});
	}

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
				if (b + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board = b + 1;
					wrong = null;
					resetVariant(b + 1);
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
	function goVariant(key: PrototypeMechanicKey): void {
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
	<title>Lumi — How many more redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>How many more — mechanics</h1>
		<p>
			Learning goal: <strong>{m.howmore_desc()}</strong> The existing game is kind
			<code>choice</code>
			with two fruit piles and numeric answer tiles: prompt <code>howmore_prompt</code>
			({m.howmore_prompt()}) and hint <code>howmore_hint</code> ({m.howmore_hint()}). This round
			prototypes three genuinely different mechanics over the same four demo boards that mirror the
			level ladder — Board 1 Level 1 / apple / left 3, right 2 → 1 more (options 1, 2), Board 2
			Level 4 / banana / left 3, right 5 → 2 more (options 3, 2, 1), Board 3 Level 7 / lemon / left
			8, right 5 → 3 more (options 2, 3, 4, 1), Board 4 Level 10 / watermelon / left 9, right 4 → 5
			more (options 4, 5, 3, 2) — using only the 10 shared realistic <code>fruit.*</code> stickers
			via <code>FruitArt</code> and the shared realistic bunny <code>face.happy</code> in B and C
			(no new art keys or messages in this mechanics round; all 10 shared fruits in the tray).
			<strong>A Picnic pair-up</strong>
			— a sunny picnic meadow with a pulsing sun, drifting clouds, hills, grass, a red gingham blanket,
			a wicker hamper, flowers and butterflies: two wooden plates hold the fruit piles. Tap any fruit
			on the bigger plate (whichever side it is) to pair it one-for-one with the next unmatched fruit
			on the smaller plate; when every smaller-plate fruit is paired, the leftover fruit on the bigger
			plate pulse with honey halos and the number tiles wake — tap how many are left over.
			<strong>B Bunny's fill-up baskets</strong>
			— a sunny market table with sky, sun, clouds, hills, a wooden table and the shared bunny
			<code>face.happy</code> peeking as helper: two wicker baskets hold the fruit piles with small
			wooden count plaques, and a separate wooden <code>Moved</code> tray sits on the table below.
			Tap a fruit in the bigger basket to move the extra fruit onto the <code>Moved</code> tray
			until both baskets match (bigger −1, smaller pile unchanged, both plaques show the same count,
			the tray holds the moved fruit with a honey glow); both baskets glow honey with a
			<code>Same!</code>
			badge and the number tiles wake — tap how many fruit moved.
			<strong>C Bunny's hop-line</strong>
			— a sunny garden path with a wooden stepping-stone number line 0–10, the two fruit piles on grassy
			mounds, and wooden flags above the smaller and bigger stones. Tap Bunny to hop one stone at a time
			from the smaller pile's stone to the bigger pile's stone; the honey trail lights and the number
			tiles wake — tap how many hops it took. Wrong choices always show coral +
			<code>tryAgain</code> “Try again!” with a 900 ms lock (no fail state, misses counted); right
			choices give 6 sparkles, <code>correctTap</code> “Yes!”, a filled honey pip and advance after a
			1040 ms hold; done screens have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="How many more mechanics">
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
						class="hm-stage pp-stage"
						data-board={board + 1}
						data-phase={ppPhase}
						data-feedback={feedback ?? ''}
						data-paired={ppPaired}
						data-needed={smallCount}
						data-left={ppLeft}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="pp-sky" aria-hidden="true"></span>
						<span class="pp-grass" aria-hidden="true"></span>
						<span class="pp-sun" aria-hidden="true"></span>
						<span class="pp-cloud c1" aria-hidden="true"></span>
						<span class="pp-cloud c2" aria-hidden="true"></span>
						<span class="pp-hill h1" aria-hidden="true"></span>
						<span class="pp-hill h2" aria-hidden="true"></span>
						<span class="pp-blanket" aria-hidden="true"></span>
						<span class="pp-hamper" aria-hidden="true">
							<i class="pp-hamper-handle"></i>
							<i class="pp-hamper-lid"></i>
							<i class="pp-hamper-body"></i>
						</span>
						<span class="pp-flower f1" aria-hidden="true"></span>
						<span class="pp-flower f2" aria-hidden="true"></span>
						<span class="pp-flower f3" aria-hidden="true"></span>
						<span class="pp-flower f4" aria-hidden="true"></span>
						<span class="pp-butterfly bf1" aria-hidden="true"></span>
						<span class="pp-butterfly bf2" aria-hidden="true"></span>

						<div class="pp-plates">
							{#each SIDES as side (side)}
								{@const count = side === 'left' ? current.left : current.right}
								{@const isBig = side === currentBigSide}
								<div
									class="pp-plate"
									class:bigger={isBig}
									data-plate={side}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} plate of ${current.fruit}`}
								>
									<div class="hm-fruits">
										{#each range(count) as i (i)}
											{@const matched = isBig ? ppMatchedBig.includes(i) : i < ppPaired}
											{@const leftover = isBig && ppPhase === 'answer' && !matched}
											<button
												type="button"
												class="pp-fruit"
												class:matched
												class:leftover
												data-fruit={current.fruit}
												data-index={i}
												data-matched={matched ? 'true' : 'false'}
												aria-label={matched
													? `Paired ${current.fruit}`
													: isBig
														? `Pair a ${current.fruit} on the bigger plate`
														: `${current.fruit} on the smaller plate`}
												onclick={() => ppTap(side, i)}
											>
												<FruitArt fruit={current.fruit} {i} />
												{#if matched}
													<span class="pp-check" aria-hidden="true">✓</span>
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
						class="hm-stage fb-stage"
						data-board={board + 1}
						data-phase={fbPhase}
						data-feedback={feedback ?? ''}
						data-big-side={fbBigSide}
						data-big-left={fbCounts.left}
						data-big-right={fbCounts.right}
						data-moved={fbMoved}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="fb-sky" aria-hidden="true"></span>
						<span class="fb-sun" aria-hidden="true"></span>
						<span class="fb-cloud c1" aria-hidden="true"></span>
						<span class="fb-cloud c2" aria-hidden="true"></span>
						<span class="fb-hill h1" aria-hidden="true"></span>
						<span class="fb-hill h2" aria-hidden="true"></span>
						<span class="fb-table" aria-hidden="true"></span>
						<span class="fb-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="fb-flower f1" aria-hidden="true"></span>
						<span class="fb-flower f2" aria-hidden="true"></span>
						<span class="fb-butterfly bf1" aria-hidden="true"></span>
						<div
							class="fb-bunny"
							class:hop={feedback === 'correct'}
							class:oops={feedback === 'wrong'}
						>
							<BunnyFace emotion="happy" label="Bunny the helper" />
						</div>

						<div class="fb-baskets">
							{#if fbPhase === 'answer'}
								<span class="fb-same" aria-hidden="true">Same!</span>
							{/if}
							{#if fbFlying}
								<span class="fb-fly" aria-hidden="true"><FruitArt fruit={current.fruit} /></span>
							{/if}
							{#each SIDES as side (side)}
								{@const original = side === 'left' ? current.left : current.right}
								<div
									class="fb-basket"
									class:equal={fbPhase === 'answer'}
									class:good={feedback === 'correct'}
									data-basket={side}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} basket with ${side === 'left' ? fbCounts.left : fbCounts.right} ${current.fruit}`}
								>
									<span class="fb-handle" aria-hidden="true"></span>
									<span class="fb-rim" aria-hidden="true"></span>
									<div class="hm-fruits">
										{#if side === fbBigSide}
											{#each range(original) as i (i)}
												{@const id = `${side}-${i}`}
												{#if !fbMovedIds.includes(id)}
													<button
														type="button"
														class="fb-fruit"
														data-fruit={current.fruit}
														data-index={id}
														data-side={side}
														aria-label={`Move a ${current.fruit} to the Moved tray`}
														onclick={() => fbTap(side, id)}
													>
														<FruitArt fruit={current.fruit} {i} />
													</button>
												{/if}
											{/each}
										{:else}
											{#each range(original) as i (i)}
												{@const id = `${side}-${i}`}
												<button
													type="button"
													class="fb-fruit"
													data-fruit={current.fruit}
													data-index={id}
													data-side={side}
													aria-label={`${current.fruit} in the smaller basket`}
													onclick={() => fbTap(side, id)}
												>
													<FruitArt fruit={current.fruit} {i} />
												</button>
											{/each}
										{/if}
									</div>
									<span class="fb-plaque" aria-hidden="true">
										<b class="fb-plaque-num">{side === 'left' ? fbCounts.left : fbCounts.right}</b>
									</span>
								</div>
							{/each}
						</div>

						<div
							class="fb-moved-tray"
							class:has-moved={fbMoved > 0}
							class:good={feedback === 'correct'}
							data-moved-tray
							role="group"
							aria-label="Moved tray"
						>
							<span class="fb-tray-label" aria-hidden="true">Moved</span>
							<span class="fb-tray-tokens" aria-hidden="true">
								{#if fbMovedIds.length === 0}
									<i class="fb-tray-empty"></i>
								{/if}
								{#each fbMovedIds as id, mi (id)}
									<span class="fb-moved-fruit moved" data-moved-fruit="true">
										<FruitArt fruit={current.fruit} i={mi + 4} />
									</span>
								{/each}
							</span>
						</div>

						{@render answerTiles()}
					</div>
				{:else}
					<div
						class="hm-stage hl-stage"
						data-board={board + 1}
						data-phase={hlPhase}
						data-feedback={feedback ?? ''}
						data-pos={hlPos}
						data-from={hlFrom}
						data-to={hlTo}
						data-hops={hlHops}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="hl-sky" aria-hidden="true"></span>
						<span class="hl-sun" aria-hidden="true"></span>
						<span class="hl-cloud c1" aria-hidden="true"></span>
						<span class="hl-cloud c2" aria-hidden="true"></span>
						<span class="hl-hill h1" aria-hidden="true"></span>
						<span class="hl-hill h2" aria-hidden="true"></span>
						<span class="hl-bush b1" aria-hidden="true"></span>
						<span class="hl-bush b2" aria-hidden="true"></span>
						<span class="hl-flower f1" aria-hidden="true"></span>
						<span class="hl-flower f2" aria-hidden="true"></span>
						<span class="hl-flower f3" aria-hidden="true"></span>
						<span class="hl-butterfly bf1" aria-hidden="true"></span>
						<span class="hl-butterfly bf2" aria-hidden="true"></span>

						<div class="hl-piles">
							{#each SIDES as side (side)}
								{@const count = side === 'left' ? current.left : current.right}
								<div
									class="hl-pile"
									data-pile={side}
									role="group"
									aria-label={`${side === 'left' ? 'Left' : 'Right'} pile of ${current.fruit}`}
								>
									<div class="hm-fruits">
										{#each range(count) as i (i)}
											<span class="hl-fruit" data-fruit={current.fruit}>
												<FruitArt fruit={current.fruit} {i} />
											</span>
										{/each}
									</div>
								</div>
							{/each}
						</div>

						<div class="hl-track">
							<div class="hl-flags" aria-hidden="true">
								<span class="hl-flag smaller" data-flag="smaller" style={`--at:${hlFrom}`}>
									<i class="hl-flag-pole"></i><i class="hl-flag-cloth"></i>
								</span>
								<span class="hl-flag bigger" data-flag="bigger" style={`--at:${hlTo}`}>
									<i class="hl-flag-pole"></i><i class="hl-flag-cloth"></i>
								</span>
							</div>
							<button
								type="button"
								class="hm-bunny"
								class:hopping={hlHopping}
								class:joy={feedback === 'correct'}
								class:oops={feedback === 'wrong'}
								style={`--pos:${hlPos}`}
								aria-label="Tap Bunny to hop one stone"
								onclick={hlTap}
							>
								<BunnyFace emotion="happy" label="Bunny" />
							</button>
							<div class="hl-line" role="group" aria-label="Number line from 0 to 10">
								{#each STONES as stone (stone)}
									<span
										class="hm-stone"
										class:trail={stone > hlFrom && stone <= hlPos}
										class:good={feedback === 'correct' && stone > hlFrom && stone <= hlPos}
										data-stone={stone}
									>
										{stone}
									</span>
								{/each}
							</div>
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
				10 shared realistic <code>fruit.*</code> stickers reused across all three mechanics via
				<code>FruitArt</code>
				and the shared realistic bunny <code>face.happy</code> in B and C only — no new art keys or
				messages; legacy <code>FruitArt</code> SVG stays as fallback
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

<svelte:window onkeydown={onSwitcherKey} />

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

	.pp-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.fb-win-art {
		background: linear-gradient(135deg, #eef9f0, #d9f0e0);
		border-color: #3f8f62;
	}

	.hl-win-art {
		background: linear-gradient(135deg, #eef4ff, #dbe8fb);
		border-color: #4b6e9e;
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

	/* ── Shared stage + tiles + sparks ─────────────────────────────────────── */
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

	/* ── A — Picnic pair-up ────────────────────────────────────────────────── */
	.pp-stage {
		min-height: 27.5rem;
		padding: 5.1rem 0.6rem 0.85rem;
		background: linear-gradient(180deg, #bfe9ff 0%, #e7f7ff 30%, #bfe8a2 30%, #8bd26b 100%);
	}

	.pp-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 30%;
		background: linear-gradient(180deg, #b7e5ff, #e9f8ff);
		z-index: 0;
	}

	.pp-grass {
		position: absolute;
		inset: auto 0 0 0;
		height: 56%;
		background:
			repeating-linear-gradient(100deg, rgba(255, 255, 255, 0.08) 0 6px, transparent 6px 22px),
			linear-gradient(180deg, #9cd97b, #67bd55);
		z-index: 0;
	}

	.pp-sun {
		position: absolute;
		top: 1rem;
		right: 1.4rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff6bd, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		z-index: 1;
		animation: pp-sun-pulse 2.8s ease-in-out infinite;
	}

	.pp-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		z-index: 1;
	}

	.pp-cloud::before,
	.pp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pp-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.pp-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.pp-cloud.c1 {
		left: 1.3rem;
		top: 1.35rem;
		width: 3.2rem;
		animation: pp-cloud-drift 9s ease-in-out infinite alternate;
	}

	.pp-cloud.c2 {
		right: 5.6rem;
		top: 2.7rem;
		width: 2.3rem;
		height: 1.05rem;
		animation: pp-cloud-drift 11.5s ease-in-out infinite alternate-reverse;
	}

	.pp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.pp-hill.h1 {
		left: -3.5rem;
		top: 4rem;
		width: 17rem;
		height: 6.8rem;
		background: #a8dd84;
	}

	.pp-hill.h2 {
		right: -4.5rem;
		top: 4.6rem;
		width: 20rem;
		height: 7.2rem;
		background: #93d374;
	}

	.pp-blanket {
		position: absolute;
		left: 4.5%;
		right: 4.5%;
		top: 5rem;
		bottom: 0.55rem;
		border-radius: 1.3rem;
		border: 2px solid rgba(185, 60, 55, 0.35);
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.3) 0 16px, transparent 16px 32px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.3) 0 16px, transparent 16px 32px),
			#fff4e4;
		box-shadow: 0 0.35rem 0.7rem rgba(90, 55, 20, 0.16);
		z-index: 1;
	}

	.pp-plates {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 0.6rem;
		margin-top: 0.35rem;
		width: 100%;
	}

	.pp-plate {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.4rem;
		border-radius: 1.5rem;
		border: 5px solid #c58a3a;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0%, #f9edd6 58%, #e6c795 100%);
		box-shadow:
			0 0.3rem 0 #a86f2c,
			0 0.55rem 0.8rem rgba(80, 45, 15, 0.24),
			inset 0 0 0 3px rgba(255, 255, 255, 0.55);
		box-sizing: border-box;
		transition: box-shadow 180ms ease;
	}

	.pp-fruit {
		position: relative;
		width: var(--fruit);
		height: var(--fruit);
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		line-height: 0;
		cursor: pointer;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pp-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.pp-fruit.matched {
		background: rgba(255, 214, 110, 0.36);
		box-shadow:
			0 0 0 3px #f5a623,
			0 0 0 6px rgba(255, 214, 110, 0.45);
	}

	.pp-fruit.leftover {
		box-shadow:
			0 0 0 3px #f5a623,
			0 0 0 7px rgba(255, 214, 110, 0.45);
		animation: pp-halo 1.15s ease-in-out infinite;
	}

	.pp-check {
		position: absolute;
		right: -0.18rem;
		bottom: -0.18rem;
		display: grid;
		place-items: center;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #6fbf73;
		color: #ffffff;
		font-size: 0.68rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.24);
		z-index: 3;
	}

	.pp-hamper {
		position: absolute;
		left: 0.7rem;
		bottom: 0.7rem;
		width: 3.6rem;
		height: 2.9rem;
		z-index: 2;
		pointer-events: none;
	}

	.pp-hamper-body {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2rem;
		border-radius: 0.4rem 0.4rem 0.9rem 0.9rem;
		border: 2px solid #9a6526;
		background: repeating-linear-gradient(90deg, #d8a35b 0 6px, #c28a43 6px 12px);
	}

	.pp-hamper-lid {
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		bottom: 1.82rem;
		height: 0.5rem;
		border-radius: 0.35rem;
		border: 2px solid #9a6526;
		background: #e3b56c;
		z-index: 2;
	}

	.pp-hamper-handle {
		position: absolute;
		left: 50%;
		bottom: 2.1rem;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 3px solid #9a6526;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
	}

	.pp-flower {
		position: absolute;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #ffd34d 0 22%, transparent 24%),
			radial-gradient(circle at 50% 18%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 82% 50%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 50% 82%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 18% 50%, #fff 0 26%, transparent 28%);
		z-index: 2;
		pointer-events: none;
	}

	.pp-flower.f1 {
		left: 4.4rem;
		bottom: 0.7rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd34d 0 22%, transparent 24%),
			radial-gradient(circle at 50% 18%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 82% 50%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 50% 82%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 18% 50%, #ffb3c1 0 26%, transparent 28%);
	}

	.pp-flower.f2 {
		left: 1.4rem;
		bottom: 3.7rem;
		transform: scale(0.82);
	}

	.pp-flower.f3 {
		right: 1rem;
		bottom: 0.65rem;
		background:
			radial-gradient(circle at 50% 50%, #ffd34d 0 22%, transparent 24%),
			radial-gradient(circle at 50% 18%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 82% 50%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 50% 82%, #ffb3c1 0 26%, transparent 28%),
			radial-gradient(circle at 18% 50%, #ffb3c1 0 26%, transparent 28%);
	}

	.pp-flower.f4 {
		right: 2.7rem;
		bottom: 2.9rem;
		transform: scale(0.78);
	}

	.pp-butterfly {
		position: absolute;
		width: 1.15rem;
		height: 0.9rem;
		z-index: 3;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 28% 40%, #f5a623 0 42%, transparent 45%),
			radial-gradient(ellipse at 72% 40%, #f5a623 0 42%, transparent 45%),
			radial-gradient(ellipse at 30% 78%, #ffd66e 0 36%, transparent 40%),
			radial-gradient(ellipse at 70% 78%, #ffd66e 0 36%, transparent 40%);
		animation: pp-flutter 2.4s ease-in-out infinite;
	}

	.pp-butterfly.bf1 {
		left: 16%;
		top: 3.4rem;
	}

	.pp-butterfly.bf2 {
		right: 20%;
		top: 3.1rem;
		animation-delay: 0.7s;
	}

	/* ── B — Bunny's fill-up baskets ───────────────────────────────────────── */
	.fb-stage {
		min-height: 27.5rem;
		padding: 4.9rem 0.6rem 0.85rem;
		background: linear-gradient(180deg, #c3ebff 0%, #ecf9ff 34%, #c6eca7 34%, #93d473 100%);
	}

	.fb-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 34%;
		background: linear-gradient(180deg, #bde8ff, #edf9ff);
		z-index: 0;
	}

	.fb-sun {
		position: absolute;
		top: 1rem;
		right: 1.4rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff6bd, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		z-index: 1;
		animation: fb-sun-pulse 2.9s ease-in-out infinite;
	}

	.fb-cloud {
		position: absolute;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		z-index: 1;
	}

	.fb-cloud::before,
	.fb-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.fb-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.fb-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.fb-cloud.c1 {
		left: 5.4rem;
		top: 1.5rem;
		width: 2.8rem;
		animation: fb-cloud-drift 10s ease-in-out infinite alternate;
	}

	.fb-cloud.c2 {
		right: 5.6rem;
		top: 2.8rem;
		width: 2.1rem;
		height: 1rem;
		animation: fb-cloud-drift 12s ease-in-out infinite alternate-reverse;
	}

	.fb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.fb-hill.h1 {
		left: -3.5rem;
		top: 4.2rem;
		width: 17rem;
		height: 6.4rem;
		background: #a8dd84;
	}

	.fb-hill.h2 {
		right: -4rem;
		top: 4.7rem;
		width: 19rem;
		height: 6.8rem;
		background: #93d374;
	}

	.fb-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 66%;
		z-index: 1;
		background:
			repeating-linear-gradient(90deg, rgba(120, 74, 32, 0.24) 0 2px, transparent 2px 74px),
			repeating-linear-gradient(0deg, rgba(120, 74, 32, 0.08) 0 26px, transparent 26px 52px),
			linear-gradient(180deg, #e6be86, #c99355);
		border-top: 5px solid #a86f2c;
		box-shadow: inset 0 0.4rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.fb-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.25rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.6rem;
		z-index: 2;
		pointer-events: none;
	}

	.fb-bunting i {
		width: 0.8rem;
		height: 0.95rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #e4574f;
	}

	.fb-bunting i:nth-child(2n) {
		background: #f5a623;
	}

	.fb-bunting i:nth-child(3n) {
		background: #5aa9e6;
	}

	.fb-bunting i:nth-child(4n) {
		background: #6aa84f;
	}

	.fb-bunny {
		position: absolute;
		top: 0.5rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 4;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(80, 50, 20, 0.2));
	}

	.fb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-bunny.hop {
		animation: hm-bunny-hop 0.5s ease;
	}

	.fb-bunny.oops {
		animation: hm-bunny-shake 0.45s ease;
	}

	.fb-flower {
		position: absolute;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(circle at 50% 50%, #ffd34d 0 22%, transparent 24%),
			radial-gradient(circle at 50% 18%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 82% 50%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 50% 82%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 18% 50%, #fff 0 26%, transparent 28%);
	}

	.fb-flower.f1 {
		left: 0.8rem;
		bottom: 0.6rem;
	}

	.fb-flower.f2 {
		right: 1rem;
		bottom: 0.7rem;
	}

	.fb-butterfly {
		position: absolute;
		right: 15%;
		top: 3.6rem;
		width: 1.1rem;
		height: 0.85rem;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 28% 40%, #f4a3a3 0 42%, transparent 45%),
			radial-gradient(ellipse at 72% 40%, #f4a3a3 0 42%, transparent 45%),
			radial-gradient(ellipse at 30% 78%, #ffd1d1 0 36%, transparent 40%),
			radial-gradient(ellipse at 70% 78%, #ffd1d1 0 36%, transparent 40%);
		animation: fb-flutter 2.6s ease-in-out infinite;
	}

	.fb-baskets {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 0.65rem;
		margin-top: 1.7rem;
		width: 100%;
	}

	.fb-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.62rem 0.4rem 0.38rem;
		border-radius: 0.85rem 0.85rem 1.7rem 1.7rem;
		border: 4px solid #a86a2a;
		background: repeating-linear-gradient(45deg, #d7a35d 0 6px, #c68f48 6px 12px);
		box-shadow:
			inset 0 -0.4rem 0.6rem rgba(90, 50, 15, 0.25),
			0 0.32rem 0 #8f5a22,
			0 0.5rem 0.7rem rgba(80, 45, 15, 0.22);
		box-sizing: border-box;
		transition:
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.fb-handle {
		position: absolute;
		left: 50%;
		top: -0.95rem;
		width: 58%;
		height: 1.15rem;
		transform: translateX(-50%);
		border: 4px solid #a86a2a;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 0;
	}

	.fb-rim {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.35rem;
		height: 0.65rem;
		border-radius: 0.45rem;
		border: 2px solid #8f5a22;
		background: linear-gradient(180deg, #e8b973, #c48c45);
		z-index: 3;
	}

	.fb-basket.equal {
		box-shadow:
			0 0 0 4px #f5a623,
			0 0 1.1rem rgba(245, 166, 35, 0.65),
			inset 0 -0.4rem 0.6rem rgba(90, 50, 15, 0.25);
		animation: fb-basket-glow 1.15s ease-in-out infinite;
	}

	.fb-basket.good {
		box-shadow:
			0 0 0 4px #6fbf73,
			0 0 1.15rem rgba(111, 191, 115, 0.65),
			inset 0 -0.4rem 0.6rem rgba(90, 50, 15, 0.25);
		animation: none;
	}

	.fb-fruit {
		position: relative;
		width: var(--fruit);
		height: var(--fruit);
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		line-height: 0;
		cursor: pointer;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.fb-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.fb-moved-tray {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 2.35rem;
		margin-top: 0.75rem;
		padding: 0.28rem 0.6rem;
		border-radius: 0.85rem;
		border: 2px solid #a86a2a;
		background: linear-gradient(180deg, #f2ca8e, #d9a35c);
		box-shadow:
			0 0.22rem 0 #8f5a22,
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.36);
		box-sizing: border-box;
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.fb-moved-tray.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #e9f7ea, #cfe9c9);
		box-shadow:
			0 0 0 3px rgba(111, 191, 115, 0.4),
			0 0 1rem rgba(111, 191, 115, 0.5);
	}

	.fb-tray-label {
		flex: none;
		padding: 0.08rem 0.52rem;
		border-radius: 999px;
		border: 1.5px solid #e0ac3e;
		background: #ffe6a8;
		color: #6b3f12;
		font-size: 0.7rem;
		font-weight: 900;
		letter-spacing: 0.06em;
		line-height: 1.25;
		text-transform: uppercase;
	}

	.fb-moved-tray.good .fb-tray-label {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
	}

	.fb-tray-tokens {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		min-width: 1.4rem;
		min-height: 1.5rem;
	}

	.fb-tray-empty {
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 0.35rem;
		border: 2px dashed #a86a2a;
		opacity: 0.55;
		box-sizing: border-box;
	}

	.fb-moved-fruit {
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: rgba(255, 214, 110, 0.45);
		box-shadow:
			0 0 0 2px #f5a623,
			0 0 0 4px rgba(255, 214, 110, 0.32);
		animation: fb-moved-glow 1.3s ease-in-out infinite;
	}

	.fb-moved-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fb-plaque {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 1.3rem;
		margin-top: 0.36rem;
		border-radius: 0.35rem;
		border: 2px solid #8f5a22;
		background: linear-gradient(180deg, #fff3d6, #f1d9ac);
		box-shadow: 0 0.14rem 0 rgba(120, 74, 32, 0.35);
		position: relative;
		z-index: 3;
	}

	.fb-plaque-num {
		color: #6b4423;
		font-size: 0.82rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}

	.fb-same {
		position: absolute;
		left: 50%;
		top: -1.45rem;
		transform: translateX(-50%);
		z-index: 6;
		padding: 0.12rem 0.62rem;
		border-radius: 999px;
		border: 2px solid #e0ac3e;
		background: #ffd66e;
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0 rgba(120, 70, 15, 0.25);
		animation: fb-same-pop 280ms ease;
	}

	.fb-fly {
		position: absolute;
		left: 50%;
		top: 30%;
		width: 2.5rem;
		height: 2.5rem;
		margin-left: -1.25rem;
		z-index: 5;
		pointer-events: none;
		border-radius: 50%;
		background: rgba(255, 214, 110, 0.4);
		box-shadow: 0 0 0.8rem rgba(245, 166, 35, 0.6);
		animation: fb-fly 160ms ease-out both;
	}

	.fb-stage[data-big-side='left'] .fb-fly {
		animation-name: fb-fly-right;
	}

	.fb-stage[data-big-side='right'] .fb-fly {
		animation-name: fb-fly-left;
	}

	.fb-fly :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── C — Bunny's hop-line ──────────────────────────────────────────────── */
	.hl-stage {
		min-height: 28.5rem;
		padding: 4.9rem 0.6rem 0.85rem;
		background: linear-gradient(
			180deg,
			#c3ebff 0%,
			#eaf8ff 26%,
			#bde59c 26%,
			#8ed26e 70%,
			#dcc48f 70%,
			#c9ad74 100%
		);
	}

	.hl-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 26%;
		background: linear-gradient(180deg, #bde8ff, #edf9ff);
		z-index: 0;
	}

	.hl-sun {
		position: absolute;
		top: 1rem;
		right: 1.4rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff6bd, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		z-index: 1;
		animation: hl-sun-pulse 2.9s ease-in-out infinite;
	}

	.hl-cloud {
		position: absolute;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		z-index: 1;
	}

	.hl-cloud::before,
	.hl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.hl-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.hl-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.hl-cloud.c1 {
		left: 1.4rem;
		top: 1.4rem;
		width: 2.9rem;
		animation: hl-cloud-drift 10s ease-in-out infinite alternate;
	}

	.hl-cloud.c2 {
		right: 5.4rem;
		top: 2.7rem;
		width: 2.1rem;
		height: 1rem;
		animation: hl-cloud-drift 12s ease-in-out infinite alternate-reverse;
	}

	.hl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
	}

	.hl-hill.h1 {
		left: -3.5rem;
		top: 3.7rem;
		width: 16rem;
		height: 5.4rem;
		background: #a8dd84;
	}

	.hl-hill.h2 {
		right: -4rem;
		top: 4.1rem;
		width: 18rem;
		height: 5.8rem;
		background: #93d374;
	}

	.hl-bush {
		position: absolute;
		width: 3.4rem;
		height: 2rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: radial-gradient(circle at 30% 40%, #7fc964, #5da84a);
		z-index: 1;
		pointer-events: none;
	}

	.hl-bush.b1 {
		left: -0.7rem;
		top: 6rem;
	}

	.hl-bush.b2 {
		right: -0.9rem;
		top: 6.4rem;
		width: 4rem;
		height: 2.2rem;
	}

	.hl-flower {
		position: absolute;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(circle at 50% 50%, #ffd34d 0 22%, transparent 24%),
			radial-gradient(circle at 50% 18%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 82% 50%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 50% 82%, #fff 0 26%, transparent 28%),
			radial-gradient(circle at 18% 50%, #fff 0 26%, transparent 28%);
	}

	.hl-flower.f1 {
		left: 0.8rem;
		top: 7.4rem;
	}

	.hl-flower.f2 {
		right: 1.1rem;
		top: 8.2rem;
	}

	.hl-flower.f3 {
		left: 2.4rem;
		top: 8.4rem;
		transform: scale(0.8);
	}

	.hl-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 0.82rem;
		z-index: 2;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 28% 40%, #9b7ed9 0 42%, transparent 45%),
			radial-gradient(ellipse at 72% 40%, #9b7ed9 0 42%, transparent 45%),
			radial-gradient(ellipse at 30% 78%, #c9b4f0 0 36%, transparent 40%),
			radial-gradient(ellipse at 70% 78%, #c9b4f0 0 36%, transparent 40%);
		animation: hl-flutter 2.5s ease-in-out infinite;
	}

	.hl-butterfly.bf1 {
		left: 14%;
		top: 3.5rem;
	}

	.hl-butterfly.bf2 {
		right: 18%;
		top: 3.2rem;
		animation-delay: 0.6s;
	}

	.hl-piles {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.55rem;
		width: 100%;
	}

	.hl-pile {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.42rem;
		border-radius: 45% 45% 1.25rem 1.25rem / 26% 26% 0.9rem 0.9rem;
		border: 3px solid #5da84a;
		background: radial-gradient(circle at 50% 24%, #abe07f, #79c75e 70%);
		box-shadow:
			inset 0 -0.3rem 0.5rem rgba(40, 90, 30, 0.18),
			0 0.28rem 0.5rem rgba(40, 90, 30, 0.2);
		box-sizing: border-box;
	}

	.hl-fruit {
		display: block;
		width: var(--fruit);
		height: var(--fruit);
	}

	.hl-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hl-track {
		position: relative;
		z-index: 4;
		width: 100%;
		height: 7rem;
		margin-top: 0.65rem;
	}

	.hl-flags {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.15rem;
		z-index: 6;
		pointer-events: none;
	}

	.hl-flag {
		position: absolute;
		left: calc((var(--at) + 0.5) * 100% / 11);
		top: 0;
		width: 1.1rem;
		height: 1.15rem;
		transform: translateX(-50%);
	}

	.hl-flag-pole {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 100%;
		transform: translateX(-50%);
		background: #8a5a3b;
		border-radius: 2px;
	}

	.hl-flag-cloth {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.92rem;
		height: 0.62rem;
		background: linear-gradient(135deg, #ffd66e, #f5a623);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		border-radius: 2px;
	}

	.hl-flag.bigger .hl-flag-cloth {
		background: linear-gradient(135deg, #f07a70, #e4574f);
	}

	.hm-bunny {
		position: absolute;
		left: calc((var(--pos) + 0.5) * 100% / 11);
		bottom: calc(2.6rem + 0.05rem);
		width: 3rem;
		height: 3rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: transparent;
		transform: translateX(-50%);
		cursor: pointer;
		line-height: 0;
		z-index: 7;
		transition: none;
		filter: drop-shadow(0 0.18rem 0.2rem rgba(70, 45, 20, 0.28));
	}

	.hm-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hm-bunny:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.hm-bunny.hopping {
		animation: hl-hop-arc 180ms ease;
		transition: left 180ms ease;
	}

	.hm-bunny.joy {
		animation: hl-joy 0.5s ease 2;
	}

	.hm-bunny.oops {
		animation: hl-oops 0.45s ease;
	}

	.hl-line {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.6rem;
		display: grid;
		grid-template-columns: repeat(11, minmax(0, 1fr));
		gap: 3px;
		z-index: 5;
	}

	.hm-stone {
		display: grid;
		place-items: center;
		height: 100%;
		border-radius: 0.55rem;
		border: 2px solid #b98548;
		background: linear-gradient(180deg, #f7ecd8, #e3cfa9);
		color: #6b4423;
		font-size: 0.95rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		box-sizing: border-box;
		box-shadow: 0 0.18rem 0 rgba(120, 80, 35, 0.35);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease;
	}

	.hm-stone.trail {
		background: #ffd66e;
		border-color: #e0ac3e;
		color: #7a4a12;
		box-shadow: 0 0.18rem 0 rgba(160, 110, 35, 0.45);
	}

	.hm-stone.trail.good {
		background: #dff5db;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	/* ── Ambient keyframes ─────────────────────────────────────────────────── */
	@keyframes pp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.42rem rgba(255, 214, 110, 0.4),
				0 0 1.1rem rgba(245, 166, 35, 0.45);
		}
		50% {
			transform: scale(1.07);
			box-shadow:
				0 0 0 0.6rem rgba(255, 214, 110, 0.28),
				0 0 1.5rem rgba(245, 166, 35, 0.6);
		}
	}

	@keyframes fb-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes hl-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes pp-cloud-drift {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(14px);
		}
	}

	@keyframes fb-cloud-drift {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(13px);
		}
	}

	@keyframes hl-cloud-drift {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(13px);
		}
	}

	@keyframes pp-flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg);
		}
		50% {
			transform: translateY(-7px) rotate(7deg);
		}
	}

	@keyframes fb-flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg);
		}
		50% {
			transform: translateY(-6px) rotate(7deg);
		}
	}

	@keyframes hl-flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg);
		}
		50% {
			transform: translateY(-6px) rotate(7deg);
		}
	}

	@keyframes pp-halo {
		0%,
		100% {
			box-shadow:
				0 0 0 3px #f5a623,
				0 0 0 7px rgba(255, 214, 110, 0.4);
			transform: scale(1);
		}
		50% {
			box-shadow:
				0 0 0 3px #f5a623,
				0 0 0 10px rgba(255, 214, 110, 0.14);
			transform: scale(1.05);
		}
	}

	@keyframes fb-basket-glow {
		0%,
		100% {
			box-shadow:
				0 0 0 4px #f5a623,
				0 0 1rem rgba(245, 166, 35, 0.5),
				inset 0 -0.4rem 0.6rem rgba(90, 50, 15, 0.25);
		}
		50% {
			box-shadow:
				0 0 0 4px #f5a623,
				0 0 1.5rem rgba(245, 166, 35, 0.8),
				inset 0 -0.4rem 0.6rem rgba(90, 50, 15, 0.25);
		}
	}

	@keyframes fb-moved-glow {
		0%,
		100% {
			box-shadow:
				0 0 0 3px #f5a623,
				0 0 0 6px rgba(255, 214, 110, 0.36);
		}
		50% {
			box-shadow:
				0 0 0 3px #f5a623,
				0 0 0 9px rgba(255, 214, 110, 0.12);
		}
	}

	@keyframes fb-same-pop {
		0% {
			opacity: 0;
			transform: translateX(-50%) scale(0.6);
		}
		65% {
			opacity: 1;
			transform: translateX(-50%) scale(1.12);
		}
		100% {
			transform: translateX(-50%) scale(1);
		}
	}

	@keyframes fb-fly {
		0% {
			opacity: 0.35;
			transform: translateY(0.6rem) scale(0.72) rotate(-10deg);
		}
		100% {
			opacity: 1;
			transform: translateY(-0.4rem) scale(1.08) rotate(6deg);
		}
	}

	@keyframes fb-fly-right {
		0% {
			opacity: 0.4;
			transform: translateX(-2.8rem) translateY(0) scale(0.7) rotate(-10deg);
		}
		100% {
			opacity: 1;
			transform: translateX(0) translateY(2.6rem) scale(1.05) rotate(6deg);
		}
	}

	@keyframes fb-fly-left {
		0% {
			opacity: 0.4;
			transform: translateX(2.8rem) translateY(0) scale(0.7) rotate(10deg);
		}
		100% {
			opacity: 1;
			transform: translateX(0) translateY(2.6rem) scale(1.05) rotate(-6deg);
		}
	}

	@keyframes hl-hop-arc {
		0% {
			transform: translateX(-50%) translateY(0);
		}
		50% {
			transform: translateX(-50%) translateY(-14px) scale(1.04);
		}
		100% {
			transform: translateX(-50%) translateY(0);
		}
	}

	@keyframes hl-joy {
		0%,
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
		}
		50% {
			transform: translateX(-50%) translateY(-16px) scale(1.08);
		}
	}

	@keyframes hl-oops {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		25% {
			transform: translateX(-50%) rotate(-9deg);
		}
		75% {
			transform: translateX(-50%) rotate(9deg);
		}
	}

	@keyframes hm-bunny-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-12px) scale(1.05);
		}
	}

	@keyframes hm-bunny-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		30% {
			transform: translateX(-5px) rotate(-5deg);
		}
		65% {
			transform: translateX(5px) rotate(5deg);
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
		.cue-art {
			width: 2.6rem;
			height: 2.6rem;
		}
		.hm-stage {
			--fruit: 44px;
			--fgap: 3px;
		}
		.hm-tile {
			width: 3.6rem;
			height: 3.45rem;
			font-size: 1.65rem;
		}
		.hm-tiles {
			gap: 0.55rem;
		}

		/* A mobile */
		.pp-stage {
			min-height: 26.5rem;
			padding: 4.7rem 0.35rem 0.7rem;
		}
		.pp-sun {
			top: 0.8rem;
			right: 0.9rem;
			width: 2.3rem;
			height: 2.3rem;
		}
		.pp-cloud.c1 {
			left: 0.8rem;
			top: 1.1rem;
			width: 2rem;
			height: 0.95rem;
		}
		.pp-cloud.c2 {
			right: 4.2rem;
			top: 2.5rem;
			width: 1.6rem;
			height: 0.8rem;
		}
		.pp-blanket {
			top: 4.3rem;
			left: 2.5%;
			right: 2.5%;
		}
		.pp-plates {
			gap: 0.35rem;
			margin-top: 0.3rem;
		}
		.pp-plate {
			padding: 0.26rem;
			border-width: 3px;
			border-radius: 1.15rem;
		}
		.pp-butterfly.bf1 {
			left: 12%;
			top: 3rem;
		}
		.pp-butterfly.bf2 {
			right: 16%;
			top: 2.9rem;
		}
		.pp-hamper {
			left: 0.4rem;
			bottom: 0.5rem;
			width: 3rem;
			height: 2.4rem;
			transform: scale(0.85);
			transform-origin: bottom left;
		}
		.pp-flower.f1 {
			left: 3.6rem;
			bottom: 0.5rem;
			transform: scale(0.8);
		}
		.pp-flower.f2 {
			left: 0.5rem;
			bottom: 3rem;
			transform: scale(0.7);
		}
		.pp-flower.f3 {
			right: 0.5rem;
			bottom: 0.5rem;
			transform: scale(0.8);
		}
		.pp-flower.f4 {
			right: 2.2rem;
			bottom: 2.3rem;
			transform: scale(0.68);
		}

		/* B mobile */
		.fb-stage {
			min-height: 26.5rem;
			padding: 4.5rem 0.35rem 0.7rem;
		}
		.fb-sun {
			top: 0.8rem;
			right: 0.9rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.fb-cloud.c1 {
			left: 4.6rem;
			top: 1.2rem;
			width: 1.9rem;
			height: 0.9rem;
		}
		.fb-cloud.c2 {
			right: 4rem;
			top: 2.5rem;
			width: 1.5rem;
			height: 0.76rem;
		}
		.fb-bunny {
			top: 0.5rem;
			left: 0.6rem;
			width: 3.1rem;
			height: 3.1rem;
		}
		.fb-baskets {
			gap: 0.35rem;
			margin-top: 1.6rem;
		}
		.fb-basket {
			padding: 0.52rem 0.26rem 0.32rem;
			border-width: 3px;
		}
		.fb-bunting i {
			width: 0.62rem;
			height: 0.75rem;
		}
		.fb-butterfly {
			right: 10%;
			top: 3.1rem;
		}
		.fb-moved-tray {
			margin-top: 0.55rem;
			min-height: 2.1rem;
			padding: 0.22rem 0.45rem;
			gap: 0.35rem;
		}
		.fb-tray-label {
			font-size: 0.62rem;
			padding: 0.06rem 0.42rem;
		}
		.fb-tray-tokens {
			gap: 0.18rem;
			min-height: 1.3rem;
		}
		.fb-moved-fruit {
			width: 1.15rem;
			height: 1.15rem;
		}
		.fb-plaque {
			width: 1.95rem;
			height: 1.2rem;
		}
		.fb-plaque-num {
			font-size: 0.76rem;
		}

		/* C mobile */
		.hl-stage {
			min-height: 27.5rem;
			padding: 4.5rem 0.35rem 0.7rem;
		}
		.hl-sun {
			top: 0.8rem;
			right: 0.9rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.hl-cloud.c1 {
			left: 0.9rem;
			top: 1.2rem;
			width: 1.9rem;
			height: 0.9rem;
		}
		.hl-cloud.c2 {
			right: 4rem;
			top: 2.5rem;
			width: 1.5rem;
			height: 0.76rem;
		}
		.hl-piles {
			gap: 0.3rem;
		}
		.hl-pile {
			padding: 0.3rem;
			border-width: 2.5px;
		}
		.hl-track {
			height: 6.6rem;
			margin-top: 0.5rem;
		}
		.hl-line {
			height: 2.35rem;
			gap: 2px;
		}
		.hm-stone {
			font-size: 0.8rem;
			border-radius: 0.45rem;
			border-width: 2px;
		}
		.hm-bunny {
			width: 2.85rem;
			height: 2.85rem;
			bottom: calc(2.35rem + 0.05rem);
		}
		.hl-flag.smaller {
			left: calc((var(--at) + 0.5) * 100% / 11);
		}
		.hl-flags {
			height: 1.05rem;
		}
		.hl-flag {
			height: 1.05rem;
		}
		.hl-butterfly.bf1 {
			left: 10%;
			top: 3.1rem;
		}
		.hl-butterfly.bf2 {
			right: 14%;
			top: 2.9rem;
		}
		.hl-bush.b1,
		.hl-bush.b2 {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.hm-pip,
		.hm-helper,
		.hm-tile,
		.pp-fruit,
		.pp-plate,
		.fb-fruit,
		.fb-basket,
		.hm-bunny,
		.hm-bunny.hopping,
		.hm-stone {
			transition: none;
		}
		.pp-sun,
		.pp-cloud,
		.pp-cloud.c1,
		.pp-cloud.c2,
		.pp-butterfly,
		.fb-sun,
		.fb-cloud,
		.fb-cloud.c1,
		.fb-cloud.c2,
		.fb-butterfly,
		.fb-bunny.hop,
		.fb-bunny.oops,
		.fb-basket.equal,
		.fb-moved-fruit,
		.fb-same,
		.fb-fly,
		.fb-stage[data-big-side='left'] .fb-fly,
		.fb-stage[data-big-side='right'] .fb-fly,
		.hl-sun,
		.hl-cloud,
		.hl-cloud.c1,
		.hl-cloud.c2,
		.hl-butterfly,
		.hm-bunny.hopping,
		.hm-bunny.joy,
		.hm-bunny.oops,
		.pp-fruit.leftover,
		.hm-tile.good,
		.hm-tile.good:disabled,
		.hm-tile.wrong,
		.hm-tile.wrong:disabled {
			animation: none;
		}
		.hm-burst {
			display: none;
		}
		.hm-spark {
			animation: none;
		}
	}
</style>
