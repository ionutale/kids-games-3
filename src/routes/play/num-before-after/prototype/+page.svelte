<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Number before / after redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the 10 approved shared realistic fruit.* stickers and the shared
	 * realistic bunny face.happy via BunnyFace in all three:
	 *   A Bunny's number path   — sunny garden stepping-stone path; tap the wooden number card that fills the stone just before or after the anchor, then Bunny hops there.
	 *   B Missing-number train  — sunny countryside station; tap the platform ticket that fills the empty train wagon before or after the middle number.
	 *   C Neighbour lifts       — sunny toy building with floors 1–10 stacked vertically; press the call button for the floor just before or after the lift's floor.
	 * Stage phase hooks: A + B answer → done (done = correct answer placed, during the hold);
	 * C answer → travel → done (lift car travelling, then landed). The win panel is data-phase="done".
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		LIFT_FLOORS_TOP_DOWN,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		fruitArtKey,
		isPrototypeKey,
		liftTargetFloor,
		mechanicConfig,
		pathStoneRole,
		pathStones,
		ribbonText,
		trainWagons,
		type PrototypeMechanicKey
	} from '#lib/num-before-after-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const TRAVEL_MS = 640;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const PREFIX: Record<PrototypeMechanicKey, string> = { A: 'np', B: 'tr', C: 'lf' };
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];

	type Feedback = 'correct' | 'wrong' | null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(PREFIX[iteration]);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/num-before-after', { locale }));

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

	// ── Shared board state ───────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<Feedback>(null);
	let wrong = $state<number | null>(null);
	let right = $state<number | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const promptText = $derived(
		current.ask === 'before'
			? m.numba_ask_before({ n: current.anchor })
			: m.numba_ask_after({ n: current.anchor })
	);

	// ── A — Bunny's number path ──────────────────────────────────────────────
	const stones = $derived(pathStones(current.anchor));

	// ── B — Missing-number train ─────────────────────────────────────────────
	const wagons = $derived(trainWagons(current.ask, current.anchor));

	// ── C — Neighbour lifts ──────────────────────────────────────────────────
	// liftFloor moves to the answer the moment the right call button is pressed,
	// while data-phase="travel" lets the car transition one floor up or down.
	let liftFloor = $state(DEMO_BOARDS[0].anchor);
	let travelOn = $state(false);
	const liftTarget = $derived(liftTargetFloor(current.ask, current.anchor));

	const npPhase = $derived(feedback === 'correct' ? 'done' : 'answer');
	const trPhase = $derived(feedback === 'correct' ? 'done' : 'answer');
	const lfPhase = $derived(feedback === 'correct' ? (travelOn ? 'travel' : 'done') : 'answer');
	const npFilled = $derived(feedback === 'correct' ? current.ask : 'none');

	const helper = $derived.by(() => {
		const c = current;
		const a = c.ask;
		if (feedback === 'correct') {
			if (iteration === 'A') {
				return `Found it — ${c.answer} comes just ${a} ${c.anchor}! Bunny hops to ${c.answer}.`;
			}
			if (iteration === 'B') {
				return `All aboard! ${c.answer} comes just ${a} ${c.anchor}.`;
			}
			return `Ding! ${c.answer} comes just ${a} ${c.anchor}. The lift is on floor ${c.answer}.`;
		}
		if (iteration === 'A') {
			if (feedback === 'wrong')
				return `Not quite — find the card for the stone just ${a} ${c.anchor}.`;
			return `Tap the number card that belongs on the stone just ${a} ${c.anchor}.`;
		}
		if (iteration === 'B') {
			if (feedback === 'wrong')
				return `Not quite — find the ticket for the wagon just ${a} ${c.anchor}.`;
			return `Tap the ticket for the empty wagon just ${a} ${c.anchor}.`;
		}
		if (feedback === 'wrong')
			return `Not quite — find the button for the floor just ${a} ${c.anchor}.`;
		return `Press the call button for the floor just ${a} ${c.anchor}.`;
	});

	function resetVariant(idx: number): void {
		const b = DEMO_BOARDS[idx] ?? DEMO_BOARDS[0];
		travelOn = false;
		liftFloor = b.anchor;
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

	function pick(value: number): void {
		if (!alive || done || feedback !== null) return;
		const b = board;
		const c = current;
		if (value === c.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			if (iteration === 'C') {
				travelOn = true;
				liftFloor = c.answer;
				timers.later(TRAVEL_MS, () => {
					if (!alive) return;
					travelOn = false;
				});
			}
			timers.later(ADVANCE_MS, () => {
				if (!alive) return;
				pips = pips.map((filled, i) => (i === b ? true : filled));
				feedback = null;
				right = null;
				if (b + 1 >= DEMO_BOARDS.length) {
					done = true;
					travelOn = false;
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
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done
				? '—'
				: feedback === 'correct'
					? `${c.ask} ${c.anchor} = ${c.answer}`
					: `${c.ask} ${c.anchor}`,
			progress: done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: feedback === 'correct'
					? `Picked ${right} ✓`
					: feedback === 'wrong'
						? `Picked ${wrong} · not the neighbour`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet answerTiles()}
	<div class="nba-tiles-wrap {prefix}-tiles-wrap">
		<div class="nba-tiles {prefix}-tiles" role="group" aria-label="Answer numbers">
			{#each current.options as value (value)}
				<button
					class="nba-tile {prefix}-tile"
					class:good={feedback === 'correct' && right === value}
					class:wrong={feedback === 'wrong' && wrong === value}
					type="button"
					data-value={value}
					disabled={feedback !== null || done}
					aria-label={`${value}`}
					onclick={() => pick(value)}
				>
					<span class="nba-tile-num">{value}</span>
				</button>
			{/each}
		</div>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Number before / after redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Number before / after — mechanics</h1>
		<p>
			Learning goal: <strong>{m.numba_desc()}</strong> The existing game is kind
			<code>choice</code>
			with one anchor number and numeric answer tiles: prompt <code>numba_prompt</code>
			({m.numba_prompt()}), ask <code>numba_ask_before</code> ({m.numba_ask_before({ n: 6 })}) /
			<code>numba_ask_after</code> ({m.numba_ask_after({ n: 6 })}) and hint <code>numba_hint</code>
			({m.numba_hint()}). This round prototypes three genuinely different mechanics over the same
			four demo boards that mirror the level ladder — Board 1 Level 1 / ask after / anchor 3 → 4
			(options 5, 4), Board 2 Level 4 / ask before / anchor 6 → 5 (options 4, 5, 7), Board 3 Level 7
			/ ask after / anchor 9 → 10 (options 8, 10, 7), Board 4 Level 10 / ask before / anchor 5 → 4
			(options 3, 4, 6, 2) — using only the 10 approved shared realistic <code>fruit.*</code>
			stickers via <code>FruitArt</code> (tray, win art and small scene decor) and the shared bunny
			<code>face.happy</code> via <code>BunnyFace</code> in all three mechanics (no new art keys or
			messages; all 10 shared fruits in the tray). <strong>A Bunny's number path</strong> — a sunny
			garden with a pulsing sun, drifting clouds, hills, bushes, flowers and stepping stones 0–10 in
			a window around the anchor: the anchor stone is larger and highlighted with a wooden flag
			showing its numeral and Bunny sitting beside it, both neighbouring stones show <code>?</code>
			and the outer stones keep their numerals. Tap a wooden flower number card (<code>
				.nba-tile
			</code>) — the right card fills the target stone, turns it green with the answer, Bunny hops
			onto it with 6 sparks and a honey ribbon <code>9 → 10</code>, then the honey pip waits empty
			and fills after the 1040 ms hold; a wrong card wobbles coral and locks for 900 ms while Bunny
			stays.
			<strong>B Missing-number train</strong> — a sunny countryside station with a waving
			stationmaster Bunny, signal post, fence and platform: three numbered wagons show
			<code>[?] [anchor] [anchor+1]</code> for before and <code>[anchor−1] [anchor] [?]</code> for
			after, with the empty wagon dashed, marked <code>?</code> and tagged by a small ← / → pennant;
			tap the platform ticket that fills it, the wagon turns green, the train puffs and chugs one
			wheel-turn with 6 sparks and the ribbon, else it shakes and locks 900 ms.
			<strong>C Neighbour lifts</strong>
			— a sunny toy-building treehouse lift with ten numbered floors stacked vertically (1 at the bottom,
			10 at the top), a honey lift car carrying Bunny and the current floor numeral, and a wooden call
			panel of floor-number buttons: pressing the right call button sends the car smoothly one floor up
			(after) or down (before) to the target floor, which lights green with the answer (the car jumps
			there at once under reduced motion); a wrong button wobbles coral, jiggles the car in place and
			locks 900 ms. Every mechanic always asks the localized
			<code>numba_ask_before</code> / <code>numba_ask_after</code> prompt with the current anchor,
			shows
			<code>tryAgain</code> “Try again!” and counts misses without a fail state, gives
			<code>correctTap</code> “Yes!”, 6 sparkles and a 1040 ms hold that fills the honey pip before
			advancing, keeps phase hooks (<code>data-phase</code>: answer → done for A/B, answer → travel
			→ done for C), and ends with Confetti, realistic apple + watermelon in a dashed wooden frame,
			3 stars and Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Number before / after mechanics">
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
					<div class="nba-win-art {prefix}-win-art" aria-hidden="true">
						<span class="nba-win-cue"><FruitArt fruit="apple" /></span>
						<span class="nba-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="nba-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn play-again" type="button" onclick={startActive}>Play again</button>
				</div>
			{:else}
				<p class="nba-game-name" data-game-name>{m.numba_name()}</p>
				<p class="proto-kicker">
					Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
				</p>
				<h2 class="proto-title nba-prompt">{promptText}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p
					class="nba-helper helper {prefix}-helper"
					class:good={feedback === 'correct'}
					aria-live="polite"
				>
					{helper}
				</p>
				<div class="nba-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="nba-pip {prefix}-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="nba-stage np-stage"
						data-variant="A"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-phase={npPhase}
						data-feedback={feedback ?? ''}
						data-filled={npFilled}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="np-sun" aria-hidden="true"></span>
						<span class="np-cloud c1" aria-hidden="true"></span>
						<span class="np-cloud c2" aria-hidden="true"></span>
						<span class="np-hill h1" aria-hidden="true"></span>
						<span class="np-hill h2" aria-hidden="true"></span>
						<span class="np-bush b1" aria-hidden="true"></span>
						<span class="np-bush b2" aria-hidden="true"></span>
						<span class="np-flower f1" aria-hidden="true"></span>
						<span class="np-flower f2" aria-hidden="true"></span>
						<span class="np-flower f3" aria-hidden="true"></span>
						<span class="np-decor-fruit df1" aria-hidden="true"><FruitArt fruit="apple" /></span>
						<span class="np-decor-fruit df2" aria-hidden="true"><FruitArt fruit="cherry" /></span>

						<div class="np-scene">
							<div class="np-ribbon-row">
								{#if feedback === 'correct'}
									<span class="nba-ribbon np-ribbon" data-ribbon={ribbonText(current)}>
										{ribbonText(current)}
									</span>
								{/if}
							</div>
							<div class="np-path" role="group" aria-label={`Number path around ${current.anchor}`}>
								{#each stones as stone (stone)}
									{@const role = pathStoneRole(stone, current.anchor)}
									{@const isAnchor = role === 'anchor'}
									{@const isNeighbour = role === 'before' || role === 'after'}
									{@const filled = feedback === 'correct' && role === current.ask}
									<span class="np-stone-wrap" class:anchor={isAnchor}>
										<span
											class="np-stone"
											class:anchor={isAnchor}
											class:neighbour={isNeighbour}
											class:filled
											class:good={filled}
											data-stone={stone}
											data-role={role}
											data-state={isAnchor
												? 'anchor'
												: isNeighbour
													? filled
														? 'filled'
														: 'empty'
													: 'plain'}
										>
											{#if isAnchor}
												{stone}
											{:else if isNeighbour}
												{filled ? current.answer : '?'}
											{:else}
												{stone}
											{/if}
										</span>
										{#if isAnchor}
											<span class="np-crown" aria-hidden="true">
												{#if feedback !== 'correct'}
													<span
														class="np-bunny"
														data-bunny="anchor"
														data-bunny-stone={current.anchor}
													>
														<BunnyFace emotion="happy" label="Bunny" />
													</span>
												{/if}
												<span class="np-flag" data-flag={current.anchor}>
													<i class="np-flag-pole"></i>
													<i class="np-flag-cloth">{current.anchor}</i>
												</span>
											</span>
										{/if}
										{#if filled}
											<span
												class="np-bunny joy"
												data-bunny="target"
												data-bunny-stone={current.answer}
											>
												<BunnyFace emotion="happy" label="Bunny" />
											</span>
											<span class="nba-burst np-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="nba-spark np-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</span>
								{/each}
							</div>
						</div>

						{@render answerTiles()}
					</div>
				{:else if iteration === 'B'}
					<div
						class="nba-stage tr-stage"
						data-variant="B"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-phase={trPhase}
						data-feedback={feedback ?? ''}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="tr-sun" aria-hidden="true"></span>
						<span class="tr-cloud c1" aria-hidden="true"></span>
						<span class="tr-cloud c2" aria-hidden="true"></span>
						<span class="tr-hill h1" aria-hidden="true"></span>
						<span class="tr-hill h2" aria-hidden="true"></span>
						<span class="tr-fence" aria-hidden="true"></span>
						<span class="tr-flower f1" aria-hidden="true"></span>
						<span class="tr-flower f2" aria-hidden="true"></span>
						<span class="tr-signal" aria-hidden="true">
							<i class="tr-signal-lights"><i></i><i></i><i></i></i>
						</span>
						<span class="tr-platform" aria-hidden="true"></span>
						<span class="tr-decor-fruit df1" aria-hidden="true"><FruitArt fruit="orange" /></span>
						<span class="tr-decor-fruit df2" aria-hidden="true"><FruitArt fruit="pear" /></span>
						<div
							class="tr-bunny"
							class:wave={feedback === 'correct'}
							data-bunny="stationmaster"
							data-wave={feedback === 'correct' ? 'true' : 'false'}
						>
							<BunnyFace emotion="happy" label="Bunny the stationmaster" />
						</div>

						<div class="tr-scene">
							<div class="tr-ribbon-row">
								{#if feedback === 'correct'}
									<span class="nba-ribbon tr-ribbon" data-ribbon={ribbonText(current)}>
										{ribbonText(current)}
									</span>
								{/if}
							</div>
							<div class="tr-train-wrap">
								<div class="tr-train" class:chug={feedback === 'correct'}>
									{#each wagons as wagon (wagon.index)}
										{@const isEmpty = wagon.role === 'missing'}
										{@const filled = !isEmpty || feedback === 'correct'}
										{@const shown = isEmpty
											? feedback === 'correct'
												? current.answer
												: null
											: wagon.value}
										<span class="tr-wagon-slot">
											<span
												class="tr-wagon"
												class:anchor={wagon.role === 'anchor'}
												class:missing={isEmpty}
												class:good={isEmpty && feedback === 'correct'}
												data-wagon={wagon.index}
												data-role={wagon.role}
												data-filled={filled ? 'true' : 'false'}
												data-value={shown ?? ''}
											>
												<i class="tr-roof" aria-hidden="true"></i>
												<span class="tr-board">
													{#if shown === null}?{:else}{shown}{/if}
												</span>
											</span>
											<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
											{#if isEmpty && feedback !== 'correct'}
												<span class="tr-pennant" data-arrow={current.ask} aria-hidden="true">
													{current.ask === 'before' ? '←' : '→'}
												</span>
											{/if}
											{#if isEmpty && feedback === 'correct'}
												<span class="nba-burst tr-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="nba-spark tr-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										</span>
									{/each}
									<span class="tr-engine" aria-hidden="true">
										<i class="tr-engine-boiler"></i>
										<i class="tr-engine-cab"></i>
										<i class="tr-engine-funnel"></i>
										<i class="tr-puff p1"></i>
										<i class="tr-puff p2"></i>
										<i class="tr-puff p3"></i>
										<span class="tr-wheels"><i></i><i></i></span>
									</span>
								</div>
								<span class="tr-rail" aria-hidden="true"></span>
							</div>
						</div>

						{@render answerTiles()}
					</div>
				{:else}
					<div
						class="nba-stage lf-stage"
						data-variant="C"
						data-board={board + 1}
						data-ask={current.ask}
						data-anchor={current.anchor}
						data-answer={current.answer}
						data-floor={liftFloor}
						data-phase={lfPhase}
						data-feedback={feedback ?? ''}
						data-landed={lfPhase === 'done' ? 'true' : 'false'}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="lf-sun" aria-hidden="true"></span>
						<span class="lf-cloud c1" aria-hidden="true"></span>
						<span class="lf-cloud c2" aria-hidden="true"></span>
						<span class="lf-hill h1" aria-hidden="true"></span>
						<span class="lf-hill h2" aria-hidden="true"></span>
						<span class="lf-bush b1" aria-hidden="true"></span>
						<span class="lf-bush b2" aria-hidden="true"></span>
						<span class="lf-flower f1" aria-hidden="true"></span>
						<span class="lf-flower f2" aria-hidden="true"></span>
						<span class="lf-decor-fruit df1" aria-hidden="true">
							<FruitArt fruit="strawberry" />
						</span>
						<span class="lf-decor-fruit df2" aria-hidden="true"><FruitArt fruit="peach" /></span>

						<div class="lf-ribbon-row">
							{#if feedback === 'correct'}
								<span class="nba-ribbon lf-ribbon" data-ribbon={ribbonText(current)}>
									{ribbonText(current)}
								</span>
							{/if}
						</div>

						<div class="lf-scene">
							<div class="lf-building">
								<span class="lf-roof" aria-hidden="true"></span>
								<div class="lf-shaft">
									{#each LIFT_FLOORS_TOP_DOWN as floor (floor)}
										{@const lit = feedback === 'correct' && floor === current.answer}
										<div
											class="lf-floor"
											class:anchor-floor={floor === current.anchor}
											class:lit
											data-floor={floor}
											data-role={floor === current.anchor
												? 'anchor'
												: floor === liftTarget
													? 'target'
													: 'plain'}
											data-lit={lit ? 'true' : 'false'}
										>
											<span class="lf-floor-num">{floor}</span>
											<span class="lf-floor-hall" aria-hidden="true"></span>
										</div>
									{/each}
									<div
										class="lf-car"
										class:joy={lfPhase === 'done'}
										data-car
										data-floor={liftFloor}
										style={`bottom: calc(${liftFloor - 1} * var(--floor-h) + (var(--floor-h) - var(--car-h)) / 2);`}
									>
										<span class="lf-car-window" data-bunny="lift">
											<BunnyFace emotion="happy" label="Bunny" />
										</span>
										<span class="lf-car-num">{liftFloor}</span>
										{#if feedback === 'correct'}
											<span class="nba-burst lf-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="nba-spark lf-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</div>
								</div>
							</div>

							<div class="lf-panel" role="group" aria-label="Lift call buttons">
								<span class="lf-panel-lamp" aria-hidden="true"></span>
								<span class="lf-panel-screen" aria-hidden="true">{liftFloor}</span>
								<div class="lf-calls">
									{#each current.options as value (value)}
										<button
											class="nba-tile lf-tile lf-call"
											class:good={feedback === 'correct' && right === value}
											class:wrong={feedback === 'wrong' && wrong === value}
											type="button"
											data-value={value}
											disabled={feedback !== null || done}
											aria-label={`${value}`}
											onclick={() => pick(value)}
										>
											<span class="nba-tile-num">{value}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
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

	<section class="proto-tray" aria-label={`Fruits in ${m.numba_name()}`}>
		<h2>
			{m.numba_name()} — fruits in this game
			<small>
				10 approved shared realistic <code>fruit.*</code> stickers reused across all three mechanics
				via
				<code>FruitArt</code>
				(tray, win art and small scene decor) and the shared realistic bunny <code>face.happy</code>
				via
				<code>BunnyFace</code> in A, B and C — no new art keys or messages; legacy
				<code>FruitArt</code>
				SVG stays as fallback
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

	.nba-game-name {
		margin: 0 0 0.12rem;
		text-align: center;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: #b9533f;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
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
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.nba-helper {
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

	.nba-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.nba-pips {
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

	.nba-pip {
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

	.nba-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.nba-pip.full::before {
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

	.nba-win-art {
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

	.np-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.tr-win-art {
		background: linear-gradient(135deg, #eef9f0, #d9f0e0);
		border-color: #3f8f62;
	}

	.lf-win-art {
		background: linear-gradient(135deg, #eef4ff, #dbe8fb);
		border-color: #4b6e9e;
	}

	.nba-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.nba-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nba-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.nba-win-stars span:nth-child(2) {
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

	/* ── Shared stage, ribbon, sparks, answer tiles ────────────────────────── */
	.nba-stage {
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
		box-sizing: border-box;
	}

	.nba-ribbon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.16rem 0.85rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff3cf, #ffd66e);
		border: 2px solid #e0a03c;
		color: #7a4a12;
		font-size: 0.98rem;
		font-weight: 900;
		line-height: 1.3;
		letter-spacing: 0.02em;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #c58a3a,
			0 0.3rem 0.5rem rgba(150, 95, 25, 0.2);
		animation: nba-ribbon-pop 340ms ease;
	}

	@keyframes nba-ribbon-pop {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		60% {
			transform: scale(1.1);
			opacity: 1;
		}
		100% {
			transform: scale(1);
		}
	}

	.nba-burst {
		position: absolute;
		left: 50%;
		top: 35%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 8;
	}

	.nba-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3b0 0%, #ffd66e 45%, #f5a623 100%);
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: nba-spark 620ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes nba-spark {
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

	.nba-tiles-wrap {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
	}

	.nba-tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.6rem;
	}

	.nba-tile {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		font: inherit;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.nba-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.nba-tile:disabled {
		cursor: default;
		opacity: 0.5;
		filter: grayscale(0.4);
		box-shadow: none;
		transform: translateY(0.12rem);
	}

	.nba-tile.good,
	.nba-tile.good:disabled {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
		animation: nba-tile-pop 320ms ease;
	}

	.nba-tile.wrong,
	.nba-tile.wrong:disabled {
		border-color: #e4574f;
		background: #ffe9e7;
		color: #b7372d;
		opacity: 1;
		filter: none;
		box-shadow: 0 0 0 3px rgba(228, 87, 79, 0.2);
		animation: nba-tile-shake 360ms ease;
	}

	@keyframes nba-tile-pop {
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

	@keyframes nba-tile-shake {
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

	/* Shared sky decor (sun, drifting clouds, hills) across A, B and C */
	.np-sun,
	.tr-sun,
	.lf-sun {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff6bd, #ffd34d 58%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0 1.2rem rgba(245, 166, 35, 0.5);
		animation: nba-sun-pulse 2.8s ease-in-out infinite;
	}

	@keyframes nba-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.np-cloud,
	.tr-cloud,
	.lf-cloud {
		position: absolute;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		z-index: 1;
	}

	.np-cloud::before,
	.np-cloud::after,
	.tr-cloud::before,
	.tr-cloud::after,
	.lf-cloud::before,
	.lf-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.np-cloud::before,
	.tr-cloud::before,
	.lf-cloud::before {
		left: 18%;
		top: -58%;
		width: 44%;
		height: 130%;
	}

	.np-cloud::after,
	.tr-cloud::after,
	.lf-cloud::after {
		right: 16%;
		top: -34%;
		width: 34%;
		height: 100%;
	}

	.np-cloud.c1,
	.tr-cloud.c1,
	.lf-cloud.c1 {
		animation: nba-cloud-drift 9s ease-in-out infinite alternate;
	}

	.np-cloud.c2,
	.tr-cloud.c2,
	.lf-cloud.c2 {
		height: 1.05rem;
		animation: nba-cloud-drift 11.5s ease-in-out infinite alternate-reverse;
	}

	@keyframes nba-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.3rem);
		}
	}

	.np-hill,
	.tr-hill,
	.lf-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 0;
		-webkit-mask-image: linear-gradient(180deg, #000 38%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 38%, transparent 100%);
	}

	.np-flower,
	.tr-flower,
	.lf-flower {
		position: absolute;
		z-index: 1;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #f08a9b 34% 100%);
		box-shadow:
			0 -0.3rem 0 -0.06rem #f8b3bd,
			0 0.3rem 0 -0.06rem #f8b3bd,
			-0.3rem 0 0 -0.06rem #f8b3bd,
			0.3rem 0 0 -0.06rem #f8b3bd;
	}

	.np-decor-fruit,
	.tr-decor-fruit,
	.lf-decor-fruit {
		position: absolute;
		z-index: 2;
		display: block;
	}

	.np-decor-fruit :global(svg),
	.tr-decor-fruit :global(svg),
	.lf-decor-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── A — Bunny's number path ───────────────────────────────────────────── */
	.np-stage {
		--stone: 3.25rem;
		--anchor-stone: 4.45rem;
		min-height: 27rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		background: linear-gradient(
			180deg,
			#b9e6ff 0%,
			#e8f8ff 27%,
			#a7dd85 27%,
			#7cc862 56%,
			#5eb54e 100%
		);
	}

	.np-sun {
		top: 1rem;
		right: 1.25rem;
		width: 3.1rem;
		height: 3.1rem;
	}

	.np-cloud.c1 {
		left: 1.4rem;
		top: 1.35rem;
		width: 3.2rem;
	}

	.np-cloud.c2 {
		right: 6.4rem;
		top: 2.7rem;
		width: 2.3rem;
	}

	.np-hill.h1 {
		left: -3.5rem;
		top: 5.2rem;
		width: 17rem;
		height: 6rem;
		background: #a5dc82;
	}

	.np-hill.h2 {
		right: -4.5rem;
		top: 5.8rem;
		width: 20rem;
		height: 6rem;
		background: #90d273;
	}

	.np-bush {
		position: absolute;
		z-index: 1;
		border-radius: 50% 50% 42% 42%;
		background: radial-gradient(circle at 35% 30%, #86cc66, #5aa84a);
		box-shadow: inset 0 -0.2rem 0 rgba(40, 90, 30, 0.18);
	}

	.np-bush.b1 {
		left: 1.1rem;
		bottom: 7.2rem;
		width: 4.6rem;
		height: 2.1rem;
	}

	.np-bush.b2 {
		right: 1.4rem;
		bottom: 6.8rem;
		width: 3.6rem;
		height: 1.7rem;
	}

	.np-flower.f1 {
		left: 2.2rem;
		bottom: 1.3rem;
	}

	.np-flower.f2 {
		left: 4.4rem;
		bottom: 2.6rem;
		transform: scale(0.8);
	}

	.np-flower.f3 {
		right: 2.4rem;
		bottom: 1.4rem;
	}

	.np-decor-fruit.df1 {
		right: 1.1rem;
		bottom: 0.6rem;
		width: 2.4rem;
		height: 2.4rem;
		transform: rotate(6deg);
	}

	.np-decor-fruit.df2 {
		left: 1.2rem;
		bottom: 0.6rem;
		width: 2rem;
		height: 2rem;
		transform: rotate(-5deg);
	}

	.np-scene {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.np-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.np-path {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.45rem;
		width: 100%;
		padding: 2.65rem 0.15rem 0.35rem;
		box-sizing: border-box;
	}

	.np-stone-wrap {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 4.3rem;
		display: flex;
		justify-content: center;
	}

	.np-stone-wrap.anchor {
		flex: 1.2 1 0;
		max-width: 5.3rem;
	}

	.np-stone {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: var(--stone);
		border-radius: 1rem 1rem 1.15rem 1.15rem;
		background: radial-gradient(circle at 38% 28%, #fbf1df, #ecd9b8 62%, #d9bf95 100%);
		border: 2.5px solid #c2a377;
		box-shadow:
			inset 0 -0.28rem 0 rgba(150, 110, 60, 0.22),
			0 0.16rem 0 rgba(90, 60, 25, 0.22);
		color: #6b4a2a;
		font-weight: 900;
		font-size: 1.35rem;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.np-stone.anchor {
		height: var(--anchor-stone);
		background: radial-gradient(circle at 38% 28%, #fff3c4, #ffd66e 58%, #f0ad3c 100%);
		border: 3px solid #c58a3a;
		color: #5a3a16;
		font-size: 1.95rem;
		box-shadow:
			inset 0 -0.3rem 0 rgba(160, 95, 20, 0.25),
			0 0.2rem 0 #a86f2c,
			0 0 0 0.28rem rgba(255, 214, 110, 0.42),
			0 0.4rem 0.7rem rgba(90, 55, 20, 0.22);
		animation: np-anchor-bounce 1.7s ease-in-out infinite;
	}

	@keyframes np-anchor-bounce {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.2rem);
		}
	}

	.np-stone.neighbour {
		background: #fffaf0;
		border: 2.5px dashed #d3ae7d;
		color: #b08a5a;
		font-size: 1.5rem;
		box-shadow: inset 0 -0.2rem 0 rgba(150, 110, 60, 0.1);
	}

	.np-stone.neighbour.good,
	.np-stone.neighbour.filled {
		background: linear-gradient(180deg, #f2fbf0, #dcf3d6);
		border: 2.5px solid #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 -0.24rem 0 rgba(60, 130, 65, 0.18),
			0 0 0 0.2rem rgba(111, 191, 115, 0.28),
			0 0.2rem 0 #4f9e55;
		animation: np-stone-pop 340ms ease;
	}

	@keyframes np-stone-pop {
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

	.np-crown {
		position: absolute;
		left: 50%;
		bottom: calc(100% - 0.14rem);
		transform: translateX(-50%);
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.1rem;
		height: 2.5rem;
		z-index: 3;
		pointer-events: none;
	}

	.np-bunny {
		position: relative;
		display: block;
		width: 2.35rem;
		height: 2.35rem;
		flex: none;
		z-index: 4;
	}

	.np-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.np-stone-wrap > .np-bunny {
		position: absolute;
		left: 50%;
		bottom: calc(100% - 0.12rem);
		margin-left: -1.175rem;
	}

	.np-stone-wrap > .np-bunny.joy {
		animation: np-bunny-hop 480ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes np-bunny-hop {
		0% {
			transform: translateY(0.9rem) scale(0.92);
		}
		55% {
			transform: translateY(-0.45rem) scale(1.06);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	.np-flag {
		position: relative;
		display: block;
		width: 1.6rem;
		height: 2.4rem;
		flex: none;
	}

	.np-flag-pole {
		position: absolute;
		left: 0.1rem;
		bottom: 0;
		width: 0.19rem;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(180deg, #b07a44, #7d5027);
		box-shadow: 0 0 0 1px rgba(90, 55, 25, 0.22);
	}

	.np-flag-cloth {
		position: absolute;
		left: 0.22rem;
		top: 0.04rem;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.12rem;
		padding-right: 0.12rem;
		border-radius: 0.2rem 0.5rem 0.5rem 0.2rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.8rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(120, 75, 25, 0.3);
		box-sizing: border-box;
	}

	.np-burst {
		left: 50%;
		top: 25%;
	}

	.np-tiles-wrap {
		margin-top: 0.15rem;
		padding-top: 0.55rem;
	}

	.np-tiles {
		gap: 0.65rem;
	}

	.np-tile {
		width: 4.15rem;
		height: 3.95rem;
		border-radius: 1rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff8e8, #ffe9c2);
		color: #5a3a16;
		font-size: 1.9rem;
		box-shadow:
			0 0.22rem 0 #b07a3a,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.16);
	}

	.np-tile::before {
		content: '';
		position: absolute;
		top: -0.52rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		margin-left: -0.17rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 32%, #f08a9b 38% 100%);
		box-shadow:
			0 -0.27rem 0 -0.02rem #f08a9b,
			0 0.27rem 0 -0.02rem #f08a9b,
			-0.27rem 0 0 -0.02rem #f8b3bd,
			0.27rem 0 0 -0.02rem #f8b3bd;
		pointer-events: none;
	}

	/* ── B — Missing-number train ──────────────────────────────────────────── */
	.tr-stage {
		--wagon-h: 4.7rem;
		min-height: 26.5rem;
		padding: 1rem 0.65rem 0.85rem;
		justify-content: flex-end;
		background: linear-gradient(
			180deg,
			#b9e6ff 0%,
			#e8f8ff 30%,
			#a9de88 30%,
			#7cc862 58%,
			#62b753 100%
		);
	}

	.tr-sun {
		top: 1rem;
		right: 1.25rem;
		width: 3rem;
		height: 3rem;
	}

	.tr-cloud.c1 {
		left: 4.7rem;
		top: 1.25rem;
		width: 3rem;
	}

	.tr-cloud.c2 {
		right: 6.2rem;
		top: 2.7rem;
		width: 2.2rem;
	}

	.tr-hill.h1 {
		left: -3.5rem;
		top: 5.4rem;
		width: 17rem;
		height: 6rem;
		background: #a5dc82;
	}

	.tr-hill.h2 {
		right: -4.5rem;
		top: 6rem;
		width: 20rem;
		height: 6rem;
		background: #90d273;
	}

	.tr-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.4rem;
		height: 1.15rem;
		z-index: 1;
		opacity: 0.75;
		background: repeating-linear-gradient(90deg, #fff7e8 0 0.46rem, transparent 0.46rem 1rem);
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
		mask-image: linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent);
	}

	.tr-flower.f1 {
		left: 8%;
		top: 5.9rem;
	}

	.tr-flower.f2 {
		right: 10%;
		top: 6.2rem;
	}

	.tr-signal {
		position: absolute;
		top: 4.3rem;
		right: 1rem;
		width: 1.1rem;
		height: 3.3rem;
		z-index: 2;
	}

	.tr-signal::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.9rem;
		bottom: 0;
		width: 0.2rem;
		margin-left: -0.1rem;
		border-radius: 999px;
		background: #8a6a4a;
	}

	.tr-signal-lights {
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		gap: 0.13rem;
		padding: 0.15rem 0.17rem;
		border-radius: 999px;
		background: #4a3a30;
	}

	.tr-signal-lights i {
		display: block;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #7a6a60;
	}

	.tr-signal-lights i:first-child {
		background: #e4574f;
	}

	.tr-signal-lights i:last-child {
		background: #6fbf73;
	}

	.tr-platform {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 6rem;
		z-index: 1;
		background:
			repeating-linear-gradient(90deg, rgba(160, 110, 50, 0.07) 0 2px, transparent 2px 5.2rem),
			linear-gradient(180deg, #f6e3c2, #e5c793);
		border-top: 4px solid #c99a5c;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.4);
	}

	.tr-platform::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		height: 0.26rem;
		background: repeating-linear-gradient(90deg, #ffd66e 0 1.05rem, #dba64e 1.05rem 1.35rem);
		opacity: 0.85;
	}

	.tr-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.7rem;
		width: 3.2rem;
		height: 3.2rem;
		z-index: 3;
		transform-origin: 50% 90%;
	}

	.tr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-bunny.wave {
		animation: tr-bunny-wave 560ms ease;
	}

	@keyframes tr-bunny-wave {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-9deg) translateY(-0.12rem);
		}
		55% {
			transform: rotate(8deg);
		}
		80% {
			transform: rotate(-4deg);
		}
	}

	.tr-decor-fruit.df1 {
		left: 0.55rem;
		bottom: 0.5rem;
		width: 1.9rem;
		height: 1.9rem;
		z-index: 2;
		transform: rotate(-5deg);
	}

	.tr-decor-fruit.df2 {
		right: 0.55rem;
		bottom: 0.5rem;
		width: 1.7rem;
		height: 2rem;
		z-index: 2;
		transform: rotate(5deg);
	}

	.tr-scene {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
	}

	.tr-ribbon-row {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2rem;
	}

	.tr-train-wrap {
		position: relative;
		width: 100%;
		padding: 1.65rem 0 1.25rem;
		box-sizing: border-box;
	}

	.tr-rail {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 0.52rem;
		height: 0.24rem;
		z-index: 0;
		border-radius: 999px;
		background: linear-gradient(180deg, #6f4a2a, #56381f);
		pointer-events: none;
	}

	.tr-rail::before {
		content: '';
		position: absolute;
		left: 1%;
		right: 1%;
		top: 0.2rem;
		height: 0.34rem;
		background: repeating-linear-gradient(90deg, #8a5a2b 0 0.26rem, transparent 0.26rem 0.95rem);
	}

	.tr-train {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		transform-origin: 50% 100%;
	}

	.tr-train.chug {
		animation: tr-chug 460ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	@keyframes tr-chug {
		0% {
			transform: translateX(0);
		}
		35% {
			transform: translateX(0.32rem) rotate(-0.5deg);
		}
		68% {
			transform: translateX(0.14rem);
		}
		100% {
			transform: translateX(0);
		}
	}

	.tr-wagon-slot {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		max-width: 5.3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.tr-wagon {
		position: relative;
		width: 100%;
		height: var(--wagon-h);
		border-radius: 0.85rem 0.85rem 0.55rem 0.55rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #fff8e8, #ffe9c2);
		display: grid;
		place-items: center;
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.16),
			0 0.2rem 0 #b07a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.16);
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tr-wagon.anchor {
		background: linear-gradient(180deg, #fff3cf, #ffdf94);
		box-shadow:
			inset 0 -0.24rem 0 rgba(160, 100, 40, 0.2),
			0 0.2rem 0 #c58a3a,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.18),
			0 0 0 0.2rem rgba(255, 214, 110, 0.35);
	}

	.tr-wagon.missing {
		border-style: dashed;
		border-color: #b98548;
		background: #fffaf0;
		box-shadow:
			inset 0 -0.2rem 0 rgba(160, 100, 40, 0.08),
			0 0.2rem 0 rgba(185, 133, 72, 0.5);
	}

	.tr-wagon.good {
		border-style: solid;
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fbf0, #dcf3d6);
		box-shadow:
			inset 0 -0.24rem 0 rgba(60, 130, 65, 0.18),
			0 0 0 0.22rem rgba(111, 191, 115, 0.28),
			0 0.2rem 0 #4f9e55;
		animation: np-stone-pop 340ms ease;
	}

	.tr-roof {
		position: absolute;
		left: 12%;
		right: 12%;
		top: -0.62rem;
		height: 0.62rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: #f4a3a3;
		border: 2px solid rgba(120, 70, 40, 0.25);
		border-bottom: 0;
		box-sizing: border-box;
	}

	.tr-wagon[data-wagon='1'] .tr-roof,
	.tr-wagon.anchor .tr-roof {
		background: #f5a623;
	}

	.tr-wagon[data-wagon='2'] .tr-roof {
		background: #7fb5e6;
	}

	.tr-wagon.missing .tr-roof {
		background: #d9c3a4;
	}

	.tr-wagon.good .tr-roof {
		background: #8fd392;
	}

	.tr-board {
		display: grid;
		place-items: center;
		width: 3.05rem;
		height: 2.6rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		color: #5a3a16;
		font-size: 1.7rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 -0.12rem 0 rgba(160, 110, 50, 0.12);
		box-sizing: border-box;
	}

	.tr-wagon.anchor .tr-board {
		border-color: #d9a45a;
	}

	.tr-wagon.missing .tr-board {
		background: transparent;
		border-style: dashed;
		border-color: #d3ae7d;
		color: #b08a5a;
		box-shadow: none;
	}

	.tr-wagon.good .tr-board {
		background: #ffffff;
		border: 2px solid #6fbf73;
		color: #2d6b32;
	}

	.tr-pennant {
		position: absolute;
		left: 50%;
		top: -1.85rem;
		transform: translateX(-50%);
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.6rem;
		height: 1.2rem;
		padding: 0 0.32rem;
		border-radius: 0.6rem 0.6rem 0.6rem 0.15rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 2px solid #b98548;
		color: #5a3a16;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 rgba(120, 75, 25, 0.3);
		box-sizing: border-box;
	}

	.tr-pennant[data-arrow='after'] {
		border-radius: 0.55rem 0.55rem 0.15rem 0.55rem;
	}

	.tr-wheels {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.45rem;
		z-index: 1;
	}

	.tr-wheels i {
		display: block;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5d47a 0 24%, #4a3a30 30% 62%, #2f2622 68% 100%);
		border: 2px solid #3a2c24;
		box-sizing: border-box;
	}

	.tr-train.chug .tr-wheels i {
		animation: tr-wheel 460ms ease-in-out;
	}

	@keyframes tr-wheel {
		0% {
			transform: rotate(0deg);
		}
		100% {
			transform: rotate(180deg);
		}
	}

	.tr-engine {
		position: relative;
		flex: none;
		width: 3.1rem;
		height: 3.85rem;
		margin-left: 0.1rem;
		z-index: 1;
	}

	.tr-engine-boiler {
		position: absolute;
		right: 0;
		bottom: 0.42rem;
		width: 1.65rem;
		height: 1.75rem;
		border-radius: 0.45rem 1.05rem 1.05rem 0.45rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		border: 3px solid #c58a3a;
		box-shadow: inset 0 -0.2rem 0 rgba(150, 90, 20, 0.22);
		box-sizing: border-box;
	}

	.tr-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 1.85rem;
		height: 2.5rem;
		border-radius: 0.65rem 0.65rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #f58a6e, #e4574f);
		border: 3px solid #b6423c;
		box-shadow: inset 0 -0.2rem 0 rgba(120, 30, 25, 0.2);
		box-sizing: border-box;
	}

	.tr-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: 0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d8f0ff, #9bd3f5);
		border: 2px solid #ffffff;
		box-sizing: border-box;
	}

	.tr-engine-funnel {
		position: absolute;
		right: 0.42rem;
		bottom: 2.05rem;
		width: 0.7rem;
		height: 0.85rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: #4a3a30;
	}

	.tr-engine-funnel::before {
		content: '';
		position: absolute;
		left: -0.14rem;
		top: -0.16rem;
		width: 0.98rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #3a2c24;
	}

	.tr-engine > .tr-wheels {
		left: 52%;
		gap: 0.38rem;
	}

	.tr-puff {
		position: absolute;
		right: 0.42rem;
		bottom: 2.95rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.95);
		opacity: 0;
		pointer-events: none;
		z-index: 3;
	}

	.tr-train.chug .tr-puff {
		animation: tr-puff 760ms ease-out both;
		animation-delay: var(--pd, 0ms);
	}

	.tr-puff.p1 {
		--pd: 0ms;
	}

	.tr-puff.p2 {
		--pd: 130ms;
		right: 0.82rem;
	}

	.tr-puff.p3 {
		--pd: 260ms;
		right: 0.62rem;
	}

	@keyframes tr-puff {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.5);
		}
		25% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(0.75rem, -1.7rem) scale(1.45);
		}
	}

	.tr-burst {
		left: 50%;
		top: 28%;
	}

	.tr-tiles-wrap {
		margin-top: 0.15rem;
		padding-top: 0.3rem;
	}

	.tr-tiles {
		gap: 0.6rem;
	}

	.tr-tile {
		width: 4.2rem;
		height: 3.85rem;
		border-radius: 0.85rem;
		border: 3px solid #b98548;
		border-left-style: dashed;
		border-right-style: dashed;
		background: linear-gradient(180deg, #fffdf7, #fff3dc);
		color: #5a3a16;
		font-size: 1.85rem;
		box-shadow:
			0 0.22rem 0 #9c6a36,
			0 0.35rem 0.5rem rgba(90, 55, 20, 0.16);
	}

	.tr-tile::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		top: 0.3rem;
		height: 3px;
		background: repeating-linear-gradient(
			90deg,
			rgba(185, 133, 72, 0.45) 0 0.24rem,
			transparent 0.24rem 0.46rem
		);
		pointer-events: none;
	}

	/* ── C — Neighbour lifts ───────────────────────────────────────────────── */
	.lf-stage {
		--floor-h: 2.42rem;
		--car-h: 2.95rem;
		--call-w: 3.55rem;
		--num-w: 1.6rem;
		--floor-pad: 0.16rem;
		--floor-gap: 0.3rem;
		min-height: 33rem;
		padding: 0.85rem 0.65rem 0.85rem;
		justify-content: flex-end;
		background: linear-gradient(
			180deg,
			#b9e6ff 0%,
			#e8f8ff 30%,
			#a9de88 30%,
			#7cc862 58%,
			#62b753 100%
		);
	}

	.lf-sun {
		top: 0.9rem;
		right: 1.2rem;
		width: 2.9rem;
		height: 2.9rem;
	}

	.lf-cloud.c1 {
		left: 1.3rem;
		top: 1.2rem;
		width: 3rem;
	}

	.lf-cloud.c2 {
		right: 6rem;
		top: 2.6rem;
		width: 2.2rem;
	}

	.lf-hill.h1 {
		left: -3.5rem;
		top: 6.4rem;
		width: 17rem;
		height: 6rem;
		background: #a5dc82;
	}

	.lf-hill.h2 {
		right: -4.5rem;
		top: 7rem;
		width: 20rem;
		height: 6rem;
		background: #90d273;
	}

	.lf-bush {
		position: absolute;
		z-index: 1;
		border-radius: 50% 50% 42% 42%;
		background: radial-gradient(circle at 35% 30%, #86cc66, #5aa84a);
		box-shadow: inset 0 -0.2rem 0 rgba(40, 90, 30, 0.18);
	}

	.lf-bush.b1 {
		left: 0.9rem;
		bottom: 0.9rem;
		width: 4.2rem;
		height: 1.9rem;
	}

	.lf-bush.b2 {
		right: 1rem;
		bottom: 0.8rem;
		width: 3.4rem;
		height: 1.6rem;
	}

	.lf-flower.f1 {
		left: 6%;
		bottom: 1.2rem;
	}

	.lf-flower.f2 {
		right: 6%;
		bottom: 1.5rem;
	}

	.lf-decor-fruit.df1 {
		left: 10%;
		bottom: 2.3rem;
		width: 2.2rem;
		height: 2.2rem;
		transform: rotate(-6deg);
	}

	.lf-decor-fruit.df2 {
		right: 9%;
		bottom: 3.2rem;
		width: 2.1rem;
		height: 2.1rem;
		transform: rotate(5deg);
	}

	.lf-ribbon-row {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 2rem;
		margin-bottom: 1.18rem;
	}

	.lf-scene {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		width: 100%;
	}

	.lf-building {
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
		max-width: 16rem;
		padding: 0.55rem 0.42rem;
		border-radius: 0.95rem;
		border: 3px solid #b98548;
		background: linear-gradient(180deg, #fff3dc, #f5ddb6);
		box-shadow:
			0 0.28rem 0 #9c6a36,
			0 0.55rem 0.95rem rgba(90, 55, 20, 0.2);
		box-sizing: border-box;
	}

	.lf-roof {
		position: absolute;
		left: 7%;
		right: 7%;
		top: -1.02rem;
		height: 1.05rem;
		border-radius: 1rem 1rem 0.32rem 0.32rem;
		background: linear-gradient(180deg, #f07f70, #d9574c);
		border: 2.5px solid #b6423c;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.lf-roof::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.55rem;
		height: 0.55rem;
		margin-left: -0.275rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #b98548;
		box-sizing: border-box;
	}

	.lf-shaft {
		position: relative;
		width: 100%;
		height: calc(10 * var(--floor-h));
	}

	.lf-floor {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: var(--floor-gap);
		height: var(--floor-h);
		padding: 0 var(--floor-pad);
		border-radius: 0.5rem;
		box-sizing: border-box;
		transition:
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.lf-floor::after {
		content: '';
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0;
		height: 1.5px;
		background: repeating-linear-gradient(
			90deg,
			rgba(160, 110, 50, 0.24) 0 0.3rem,
			transparent 0.3rem 0.58rem
		);
	}

	.lf-floor-num {
		flex: none;
		display: grid;
		place-items: center;
		width: var(--num-w);
		height: 1.55rem;
		border-radius: 0.45rem;
		background: #fff7e6;
		border: 2px solid #e0c08a;
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease,
			transform 180ms ease;
	}

	.lf-floor.anchor-floor .lf-floor-num {
		background: #ffd66e;
		border-color: #c58a3a;
		color: #5a3a16;
	}

	.lf-floor-hall {
		position: relative;
		flex: 1 1 0;
		height: calc(var(--floor-h) - 0.34rem);
		border-radius: 0.5rem;
		background: linear-gradient(180deg, #fffaf0, #f8ecd6);
		border: 2px solid #ecd9bd;
		box-sizing: border-box;
		overflow: hidden;
	}

	.lf-floor-hall::before {
		content: '';
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		top: 50%;
		height: 2px;
		margin-top: -1px;
		background: repeating-linear-gradient(
			90deg,
			rgba(185, 133, 72, 0.25) 0 0.3rem,
			transparent 0.3rem 0.62rem
		);
	}

	.lf-floor.lit {
		z-index: 2;
		background: linear-gradient(180deg, rgba(214, 243, 208, 0.92), rgba(187, 233, 180, 0.92));
		box-shadow:
			inset 0 0 0 2.5px #6fbf73,
			0 0 0.7rem rgba(111, 191, 115, 0.55);
	}

	.lf-floor.lit .lf-floor-num {
		background: #6fbf73;
		border-color: #4f9e55;
		color: #ffffff;
		transform: scale(1.06);
	}

	.lf-floor.lit .lf-floor-hall {
		border-color: #8fd092;
		background: linear-gradient(180deg, #f4fcf2, #e1f5dc);
	}

	.lf-car {
		position: absolute;
		left: calc(var(--floor-pad) + var(--num-w) + var(--floor-gap));
		right: var(--floor-pad);
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		height: var(--car-h);
		border-radius: 0.7rem;
		border: 3px solid #c58a3a;
		background: linear-gradient(180deg, #ffe9b0, #ffcf6b);
		box-shadow:
			0 0.16rem 0 #b07a3a,
			0 0.28rem 0.45rem rgba(90, 55, 20, 0.24),
			inset 0 0 0 2px rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.lf-stage[data-phase='travel'] .lf-car {
		transition: bottom 640ms cubic-bezier(0.42, 0, 0.25, 1);
	}

	.lf-car.joy {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fbf0, #d6f0cf);
		box-shadow:
			0 0.16rem 0 #4f9e55,
			0 0 0 0.22rem rgba(111, 191, 115, 0.3),
			0 0.28rem 0.45rem rgba(60, 120, 60, 0.22);
	}

	.lf-car-window {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.9rem;
		border-radius: 0.5rem;
		background: #fffdf7;
		border: 2px solid #e2c79b;
		overflow: hidden;
		box-sizing: border-box;
	}

	.lf-car-window :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lf-car.joy .lf-car-window :global(svg) {
		animation: lf-bunny-cheer 420ms ease;
	}

	@keyframes lf-bunny-cheer {
		0%,
		100% {
			transform: translateY(0);
		}
		45% {
			transform: translateY(-0.26rem) scale(1.06);
		}
	}

	.lf-car-num {
		min-width: 0.9rem;
		text-align: center;
		font-size: 1.32rem;
		font-weight: 900;
		line-height: 1;
		color: #5a3a16;
	}

	.lf-car.joy .lf-car-num {
		color: #2d6b32;
	}

	.lf-burst {
		left: 50%;
		top: 28%;
	}

	.lf-panel {
		flex: none;
		align-self: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.34rem;
		width: max-content;
		padding: 0.5rem 0.4rem 0.48rem;
		border-radius: 0.9rem;
		border: 3px solid #9c6a36;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.08) 0 0.22rem,
				transparent 0.22rem 0.7rem
			),
			linear-gradient(180deg, #dba362, #c08745);
		box-shadow:
			0 0.25rem 0 #8a5a2c,
			0 0.45rem 0.8rem rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
	}

	.lf-panel-lamp {
		display: block;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 36%, #fff6bd, #ffd34d 55%, #f5a623);
		box-shadow:
			0 0 0 0.2rem rgba(255, 214, 110, 0.3),
			0 0 0.5rem rgba(245, 166, 35, 0.7);
	}

	.lf-panel-screen {
		display: grid;
		place-items: center;
		min-width: 2.2rem;
		height: 1.42rem;
		padding: 0 0.45rem;
		border-radius: 0.38rem;
		background: #3c2c22;
		color: #ffd66e;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 0.12rem 0.2rem rgba(0, 0, 0, 0.35);
		box-sizing: border-box;
	}

	.lf-calls {
		display: grid;
		grid-template-columns: repeat(2, var(--call-w));
		gap: 0.36rem;
		justify-content: center;
	}

	.lf-tile {
		width: var(--call-w);
		height: var(--call-w);
		border-radius: 0.72rem;
		border: 3px solid #8a5a2c;
		background: radial-gradient(circle at 40% 30%, #fff6d8, #ffd66e 60%, #f5b13f 100%);
		color: #5a3a16;
		font-size: 1.5rem;
		box-shadow:
			0 0.2rem 0 #7a4e26,
			0 0.32rem 0.45rem rgba(70, 40, 15, 0.25);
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

		/* A mobile */
		.np-stage {
			--stone: 2.95rem;
			--anchor-stone: 3.95rem;
			min-height: 24.5rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.np-sun {
			top: 0.75rem;
			right: 0.85rem;
			width: 2.3rem;
			height: 2.3rem;
		}
		.np-cloud.c1 {
			left: 0.8rem;
			top: 1rem;
			width: 2.1rem;
			height: 0.95rem;
		}
		.np-cloud.c2 {
			right: 4.9rem;
			top: 2.3rem;
			width: 1.6rem;
		}
		.np-hill.h1 {
			top: 4rem;
		}
		.np-hill.h2 {
			top: 4.5rem;
		}
		.np-bush.b1 {
			left: 0.5rem;
			bottom: 6.4rem;
			width: 3.4rem;
			height: 1.6rem;
		}
		.np-bush.b2 {
			right: 0.6rem;
			bottom: 6.1rem;
			width: 2.7rem;
			height: 1.3rem;
		}
		.np-flower.f1 {
			left: 3.5rem;
			bottom: 0.8rem;
		}
		.np-flower.f2 {
			display: none;
		}
		.np-flower.f3 {
			right: 3.6rem;
			bottom: 0.9rem;
		}
		.np-decor-fruit.df1 {
			right: 0.35rem;
			bottom: 0.45rem;
			width: 1.45rem;
			height: 1.45rem;
		}
		.np-decor-fruit.df2 {
			left: 0.35rem;
			bottom: 0.45rem;
			width: 1.4rem;
			height: 1.4rem;
		}
		.np-ribbon-row {
			min-height: 1.85rem;
		}
		.np-path {
			gap: 0.28rem;
			padding: 2.35rem 0.05rem 0.3rem;
		}
		.np-stone-wrap {
			max-width: 2.9rem;
		}
		.np-stone-wrap.anchor {
			max-width: 3.75rem;
		}
		.np-stone {
			font-size: 1.15rem;
			border-width: 2px;
			border-radius: 0.8rem;
		}
		.np-stone.anchor {
			font-size: 1.65rem;
			border-width: 2.5px;
		}
		.np-stone.neighbour {
			font-size: 1.25rem;
			border-width: 2px;
		}
		.np-crown {
			height: 2.15rem;
			gap: 0.06rem;
		}
		.np-bunny {
			width: 2rem;
			height: 2rem;
		}
		.np-stone-wrap > .np-bunny {
			margin-left: -1rem;
		}
		.np-flag {
			width: 1.35rem;
			height: 2.05rem;
		}
		.np-flag-pole {
			left: 0.08rem;
			width: 0.16rem;
		}
		.np-flag-cloth {
			left: 0.18rem;
			width: 1.15rem;
			height: 0.95rem;
			font-size: 0.7rem;
			border-width: 1.5px;
		}
		.np-tiles-wrap {
			padding-top: 0.5rem;
		}
		.np-tiles {
			gap: 0.5rem;
		}
		.np-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}

		/* B mobile */
		.tr-stage {
			--wagon-h: 4.2rem;
			min-height: 24.5rem;
			padding: 0.85rem 0.5rem 0.7rem;
		}
		.tr-sun {
			top: 0.75rem;
			right: 0.85rem;
			width: 2.3rem;
			height: 2.3rem;
		}
		.tr-cloud.c1 {
			left: 4.4rem;
			top: 0.95rem;
			width: 2rem;
			height: 0.9rem;
		}
		.tr-cloud.c2 {
			right: 4.9rem;
			top: 2.25rem;
			width: 1.5rem;
		}
		.tr-hill.h1 {
			top: 4rem;
		}
		.tr-hill.h2 {
			top: 4.5rem;
		}
		.tr-fence {
			top: 4rem;
			height: 0.95rem;
		}
		.tr-flower {
			display: none;
		}
		.tr-signal {
			top: 3.3rem;
			right: 0.7rem;
			transform: scale(0.85);
			transform-origin: top right;
		}
		.tr-platform {
			height: 5.55rem;
		}
		.tr-bunny {
			top: 0.5rem;
			left: 0.55rem;
			width: 2.7rem;
			height: 2.7rem;
		}
		.tr-decor-fruit.df1 {
			left: 0.3rem;
			bottom: 0.42rem;
			width: 1.45rem;
			height: 1.45rem;
		}
		.tr-decor-fruit.df2 {
			right: 0.3rem;
			bottom: 0.42rem;
			width: 1.3rem;
			height: 1.5rem;
		}
		.tr-ribbon-row {
			min-height: 1.85rem;
		}
		.tr-train-wrap {
			padding: 1.5rem 0 1.15rem;
		}
		.tr-train {
			gap: 0.2rem;
		}
		.tr-wagon-slot {
			max-width: 4.6rem;
		}
		.tr-wagon {
			border-width: 2.5px;
			border-radius: 0.7rem 0.7rem 0.45rem 0.45rem;
		}
		.tr-roof {
			top: -0.52rem;
			height: 0.52rem;
			border-width: 1.5px;
		}
		.tr-board {
			width: 2.5rem;
			height: 2.25rem;
			font-size: 1.45rem;
			border-radius: 0.55rem;
		}
		.tr-pennant {
			top: -1.66rem;
			min-width: 1.45rem;
			height: 1.08rem;
			padding: 0 0.24rem;
			font-size: 0.8rem;
			border-width: 1.5px;
		}
		.tr-wheels {
			gap: 0.36rem;
		}
		.tr-wheels i {
			width: 0.8rem;
			height: 0.8rem;
		}
		.tr-engine {
			width: 2.35rem;
			height: 3.25rem;
			margin-left: 0.02rem;
		}
		.tr-engine-cab {
			width: 1.45rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.tr-engine-cab::before {
			left: 0.22rem;
			top: 0.3rem;
			width: 0.56rem;
			height: 0.56rem;
		}
		.tr-engine-boiler {
			width: 1.25rem;
			height: 1.45rem;
			border-width: 2.5px;
			bottom: 0.36rem;
		}
		.tr-engine-funnel {
			right: 0.32rem;
			bottom: 1.72rem;
			width: 0.55rem;
			height: 0.68rem;
		}
		.tr-engine-funnel::before {
			left: -0.13rem;
			top: -0.14rem;
			width: 0.8rem;
			height: 0.25rem;
		}
		.tr-engine > .tr-wheels {
			gap: 0.26rem;
		}
		.tr-puff {
			right: 0.3rem;
			bottom: 2.5rem;
			width: 0.6rem;
			height: 0.6rem;
		}
		.tr-puff.p2 {
			right: 0.62rem;
		}
		.tr-puff.p3 {
			right: 0.48rem;
		}
		.tr-tiles-wrap {
			padding-top: 0.2rem;
		}
		.tr-tiles {
			gap: 0.5rem;
		}
		.tr-tile {
			width: 3.6rem;
			height: 3.5rem;
			font-size: 1.65rem;
			border-width: 2.5px;
		}

		/* C mobile */
		.lf-stage {
			--floor-h: 2.32rem;
			--car-h: 2.76rem;
			--call-w: 3.05rem;
			--num-w: 1.5rem;
			--floor-pad: 0.12rem;
			--floor-gap: 0.24rem;
			min-height: 30.5rem;
			padding: 0.75rem 0.45rem 0.75rem;
		}
		.lf-sun {
			top: 0.7rem;
			right: 0.8rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.lf-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2rem;
			height: 0.9rem;
		}
		.lf-cloud.c2 {
			right: 4.5rem;
			top: 2.15rem;
			width: 1.5rem;
		}
		.lf-hill.h1 {
			top: 4.6rem;
		}
		.lf-hill.h2 {
			top: 5.1rem;
		}
		.lf-bush,
		.lf-flower,
		.lf-decor-fruit {
			display: none;
		}
		.lf-ribbon-row {
			min-height: 1.85rem;
			margin-bottom: 0.95rem;
		}
		.lf-scene {
			gap: 0.5rem;
		}
		.lf-building {
			padding: 0.5rem 0.34rem;
			border-width: 2.5px;
			border-radius: 0.8rem;
		}
		.lf-roof {
			top: -0.86rem;
			height: 0.9rem;
			border-width: 2px;
		}
		.lf-roof::before {
			top: -0.36rem;
			width: 0.48rem;
			height: 0.48rem;
			margin-left: -0.24rem;
		}
		.lf-floor-num {
			height: 1.38rem;
			font-size: 0.8rem;
			border-width: 1.5px;
			border-radius: 0.38rem;
		}
		.lf-floor-hall {
			border-width: 1.5px;
			border-radius: 0.42rem;
		}
		.lf-car {
			gap: 0.1rem;
			border-width: 2.5px;
			border-radius: 0.58rem;
		}
		.lf-car-window {
			width: 1.56rem;
			height: 1.72rem;
			border-width: 1.5px;
			border-radius: 0.42rem;
		}
		.lf-car-num {
			font-size: 1.08rem;
			min-width: 0.8rem;
		}
		.lf-panel {
			gap: 0.28rem;
			padding: 0.4rem 0.3rem 0.38rem;
			border-width: 2.5px;
			border-radius: 0.78rem;
		}
		.lf-panel-lamp {
			width: 0.6rem;
			height: 0.6rem;
		}
		.lf-panel-screen {
			min-width: 1.95rem;
			height: 1.25rem;
			font-size: 0.84rem;
			padding: 0 0.35rem;
		}
		.lf-calls {
			gap: 0.28rem;
		}
		.lf-tile {
			font-size: 1.3rem;
			border-width: 2.5px;
			border-radius: 0.62rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher *,
		.proto-switcher *::before,
		.proto-switcher *::after,
		.np-bunny :global(svg),
		.tr-bunny :global(svg),
		.lf-car-window :global(svg),
		.cue-art :global(svg),
		.nba-win-cue :global(svg),
		.np-decor-fruit :global(svg),
		.tr-decor-fruit :global(svg),
		.lf-decor-fruit :global(svg) {
			animation: none !important;
			transition: none !important;
		}
		.nba-burst {
			display: none !important;
		}
	}
</style>
