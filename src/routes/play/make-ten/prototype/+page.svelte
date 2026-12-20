<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Make 10 redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the shared realistic fruit.* stickers in A and the shared
	 * realistic bunny face.happy in B and C:
	 *   A Ten-frame orchard — sunny apple-orchard stall with a wooden 2 × 5
	 *     ten-frame: shown fruit fill the first cells, empty dashed honey cells
	 *     wait for the answer; tap the chunky wooden number tile and the rest
	 *     pop in at a 45 ms stagger.
	 *   B Bunny's hop to 10 — sunny garden stepping-stone path 0–10 with the
	 *     bunny on the shown stone and honey dots toward 10; tap the floating
	 *     number balloon and Bunny hops that many stones one at a time.
	 *   C Make-ten balance — sunny market garden with a wooden two-pan balance
	 *     on a table and the bunny watching: tap the number tag, the answer
	 *     fruit drop into the right pan at a 45 ms stagger and the beam levels;
	 *     wrong tags tip the scale and fade away during the 900 ms lock.
	 * Wrong choices always show coral + tryAgain “Try again!” + 900 ms lock
	 * (no fail state, misses counted); right choices give 6 sparks,
	 * correctTap “Yes!”, a honey ribbon, a 1040 ms hold while the honey pip
	 * waits empty, then the pip fills and the board advances. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		HOLD_MS,
		LOCK_MS,
		MAX_STONE,
		PIP_COUNT,
		PROTOTYPE_MECHANICS,
		SHARED_TRAY_FRUITS,
		STONES,
		TOTAL_DEMO_BOARDS,
		equationText,
		expectedTilt,
		fruitArtKey,
		hopStepMs,
		hopStones,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/make-ten-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const PREFIX: Record<PrototypeMechanicKey, string> = { A: 'tf', B: 'hb', C: 'mb' };
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const CELLS = Array.from({ length: 10 }, (_, i) => i);

	type Feedback = 'correct' | 'wrong' | null;
	type Phase = 'answer' | 'done';
	type HopPhase = 'answer' | 'hopping' | 'done';
	type Tilt = 'none' | 'level' | 'left' | 'right';

	const variantParam = page.url.searchParams.get('variant')?.trim().toUpperCase() ?? null;
	let tab = $state<PrototypeMechanicKey>(isPrototypeKey(variantParam) ? variantParam : 'A');
	const active = $derived(mechanicConfig(tab));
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
	let hopPhase = $state<HopPhase>('answer');
	let hopPos = $state(DEMO_BOARDS[0].shown);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const optionsLocked = $derived(
		won || feedback !== null || phase !== 'answer' || hopPhase !== 'answer'
	);
	const tilt = $derived<Tilt>(
		won
			? 'none'
			: feedback === 'correct' && phase === 'done'
				? 'level'
				: feedback === 'wrong' && chosen !== null
					? expectedTilt(current.shown, chosen)
					: 'none'
	);

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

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
		hopPhase = 'answer';
		hopPos = DEMO_BOARDS[board]?.shown ?? 0;
	}

	function startActive(): void {
		epoch += 1;
		timers.clear();
		board = 0;
		pips = Array.from({ length: PIP_COUNT }, () => false);
		won = false;
		misses = 0;
		resetRound();
	}

	function pick(value: number): void {
		if (!alive || won || optionsLocked) return;
		const atBoard = board;
		const c = current;
		if (value === c.answer) {
			chosen = value;
			feedback = 'correct';
			if (tab === 'B') {
				hopPhase = 'hopping';
				const stones = hopStones(c.shown, c.answer);
				if (reduceMotion || stones.length === 0) {
					hopPos = c.shown + c.answer;
					hopPhase = 'done';
				} else {
					const step = hopStepMs(c.answer);
					stones.forEach((stone, index) => {
						timers.later(step * (index + 1), () => {
							hopPos = stone;
							if (index === stones.length - 1) hopPhase = 'done';
						});
					});
				}
			} else {
				phase = 'done';
			}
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

	// ── Switcher ─────────────────────────────────────────────────────────────
	function goTab(key: PrototypeMechanicKey): void {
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
		const index = MECHANIC_ORDER.indexOf(tab);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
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
		startActive();
	}
	onDestroy(() => {
		alive = false;
		timers.clear();
	});
</script>

<svelte:head>
	<title>Lumi — Make 10 redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Make 10 — mechanics</h1>
		<p>
			<strong>{m.maketen_name()}</strong>
			— learning goal: <strong>{m.maketen_desc()}</strong> The existing game is kind
			<code>choice</code>
			with numeric number choices: prompt <code>maketen_prompt</code>
			({m.maketen_prompt()}) and hint <code>maketen_hint</code> ({m.maketen_hint()}). This round
			prototypes three genuinely different mechanics over the same four demo boards that mirror the
			level ladder — Board 1 Level 1 / apple / shown 9 → 1 (options 1, 2), Board 2 Level 4 / banana
			/ shown 7 → 3 (options 8, 3, 4), Board 3 Level 7 / lemon / shown 4 → 6 (options 6, 7, 5, 9),
			Board 4 Level 10 / watermelon / shown 6 → 4 (options 5, 4, 6, 3, 8) — using only the 10 shared
			realistic <code>fruit.*</code> stickers via <code>FruitArt</code> and the shared realistic
			bunny
			<code>face.happy</code> in B and C (no new art keys or messages in this mechanics round; all
			10 shared fruits in the tray).
			<strong>A Ten-frame orchard</strong>
			— a sunny apple-orchard stall/garden with sky, a pulsing sun, two drifting clouds, hills, grass,
			an apple tree and fence, flowers, butterflies and a wicker basket: a big wooden two-row ten-frame
			(2 × 5 cells) shows the starting fruit in the first cells and leaves the rest as empty dashed honey
			outlines; tap the chunky wooden number tile that fills the remaining cells to 10 — the empty cells
			fill with the answer fruit popping in at a 45 ms stagger, the frame and honey ribbon (<code>
				shown + answer = 10
			</code>) turn green, 6 sparks burst and the helper says Yes!
			<strong>B Bunny's hop to 10</strong>
			— a sunny garden stepping-stone number path 0–10 (11 stones, each labeled 0..10) with the shared
			bunny <code>face.happy</code> starting on the shown stone and empty honey dots along the path
			toward 10: tap the floating number balloon for the hops to 10 — Bunny hops that many stones
			one at a time (65 ms per hop), stone 10 glows green, the honey ribbon
			<code>shown + answer = 10</code>
			appears, 6 sparks burst and Bunny does a joy-hop.
			<strong>C Make-ten balance</strong>
			— a sunny market garden with a wooden two-pan balance scale on a table and the shared bunny
			<code>face.happy</code> watching: the left pan holds the shown realistic fruit stickers and
			the right pan is empty; tap the paper produce tag / wooden tile for the number that balances
			the scale at 10 — that many fruit drop into the right pan at a 45 ms stagger, the beam levels,
			the honey ribbon <code>shown + answer = 10</code>
			appears and the helper goes green; a wrong tag tips the scale toward the heavier pan (left pan dips
			when the total is under 10, right pan dips when over 10), the chosen fruit fade away and the card
			shakes coral + <code>tryAgain</code> “Try again!” for a 900 ms lock (tiles ignored, misses
			counted, no fail state). Right choices always give 6 sparkles, <code>correctTap</code> “Yes!”, a
			1040 ms hold with the honey pip waiting empty, then the pip fills and advances. Done screens have
			Confetti + realistic apple and watermelon in a dashed wooden frame + 3 stars + Play again. Play
			all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Make 10 mechanics">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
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
					<div class="proto-win-art mt-win-art {prefix}-win-art" aria-hidden="true">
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
						class="mt-stage {prefix}-stage"
						data-board={board + 1}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="tf-sky" aria-hidden="true"></span>
						<span class="tf-sun" aria-hidden="true"></span>
						<span class="tf-cloud c1" aria-hidden="true"></span>
						<span class="tf-cloud c2" aria-hidden="true"></span>
						<span class="tf-hill h1" aria-hidden="true"></span>
						<span class="tf-hill h2" aria-hidden="true"></span>
						<span class="tf-grass" aria-hidden="true"></span>
						<span class="tf-fence" aria-hidden="true"></span>
						<span class="tf-tree" aria-hidden="true">
							<i class="tf-trunk"></i>
							<i class="tf-canopy c1"></i>
							<i class="tf-canopy c2"></i>
							<i class="tf-canopy c3"></i>
							<i class="tf-apple a1"></i>
							<i class="tf-apple a2"></i>
							<i class="tf-apple a3"></i>
						</span>
						<span class="tf-flower f1" aria-hidden="true"></span>
						<span class="tf-flower f2" aria-hidden="true"></span>
						<span class="tf-flower f3" aria-hidden="true"></span>
						<span class="tf-flower f4" aria-hidden="true"></span>
						<span class="tf-butterfly bf1" aria-hidden="true"></span>
						<span class="tf-butterfly bf2" aria-hidden="true"></span>
						<span class="tf-basket" aria-hidden="true"></span>

						{#if phase === 'done'}
							<div class="proto-ribbon {prefix}-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="tf-content">
							<div class="tf-frame" class:good={phase === 'done'}>
								{#each CELLS as cell (cell)}
									{@const state =
										cell < current.shown ? 'shown' : phase === 'done' ? 'added' : 'empty'}
									<div
										class="tf-cell"
										class:shown={state === 'shown'}
										class:empty={state === 'empty'}
										class:added={state === 'added'}
										data-cell={cell}
										data-state={state}
									>
										{#if state === 'shown'}
											<span class="tf-fruit" data-fruit={current.fruit} data-fill="shown">
												<FruitArt fruit={current.fruit} i={cell} />
											</span>
										{:else if state === 'added'}
											<span
												class="tf-fruit tf-added"
												data-fruit={current.fruit}
												data-fill="answer"
												style={`--fill-i:${cell - current.shown}`}
											>
												<FruitArt fruit={current.fruit} i={cell} />
											</span>
										{:else}
											<span class="tf-empty-dot" aria-hidden="true"></span>
										{/if}
									</div>
								{/each}
							</div>

							{#if feedback === 'correct'}
								<span class="mt-burst {prefix}-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark {prefix}-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="proto-tiles tf-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile {prefix}-tile"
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
						class="mt-stage {prefix}-stage"
						data-board={board + 1}
						data-phase={hopPhase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						data-pos={hopPos}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="hb-sky" aria-hidden="true"></span>
						<span class="hb-sun" aria-hidden="true"></span>
						<span class="hb-cloud c1" aria-hidden="true"></span>
						<span class="hb-cloud c2" aria-hidden="true"></span>
						<span class="hb-hill h1" aria-hidden="true"></span>
						<span class="hb-hill h2" aria-hidden="true"></span>
						<span class="hb-grass" aria-hidden="true"></span>
						<span class="hb-bush b1" aria-hidden="true"></span>
						<span class="hb-bush b2" aria-hidden="true"></span>
						<span class="hb-flower f1" aria-hidden="true"></span>
						<span class="hb-flower f2" aria-hidden="true"></span>
						<span class="hb-flower f3" aria-hidden="true"></span>
						<span class="hb-butterfly bf1" aria-hidden="true"></span>
						<span class="hb-butterfly bf2" aria-hidden="true"></span>

						{#if hopPhase === 'done'}
							<div class="proto-ribbon {prefix}-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="hb-content">
							<div class="hb-path-wrap">
								<div
									class="hb-bunny"
									class:hopping={hopPhase === 'hopping'}
									class:joy={hopPhase === 'done'}
									class:oops={feedback === 'wrong'}
									style={`left:${((hopPos + 0.5) / (MAX_STONE + 1)) * 100}%`}
									aria-hidden="true"
								>
									<span class="hb-bunny-in"><BunnyFace emotion="happy" i={0} /></span>
								</div>
								<div class="hb-path" role="group" aria-label="Number path 0 to 10">
									{#each STONES as stone (stone)}
										{@const future = stone > current.shown && hopPhase === 'answer'}
										{@const reached =
											hopPhase !== 'answer' && stone > current.shown && stone <= hopPos}
										{@const landed = hopPhase === 'done' && stone === MAX_STONE}
										<div
											class="hb-stone"
											class:past={stone < current.shown}
											class:start={stone === current.shown && hopPhase === 'answer'}
											class:future
											class:reached
											class:landed
											class:good={landed}
											data-stone={stone}
											data-stone-state={landed
												? 'landed'
												: reached
													? 'reached'
													: future
														? 'future'
														: stone === current.shown
															? 'start'
															: 'past'}
										>
											<span class="hb-stone-num">{stone}</span>
											{#if stone > current.shown}
												<span
													class="hb-dot"
													class:filled={hopPhase !== 'answer' && stone <= hopPos}
													data-dot={stone}
													aria-hidden="true"
												></span>
											{/if}
										</div>
									{/each}
								</div>
							</div>

							{#if hopPhase === 'done'}
								<span class="mt-burst {prefix}-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark {prefix}-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="proto-tiles hb-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile {prefix}-tile"
										class:good={feedback === 'correct' && chosen === option}
										class:wrong={feedback === 'wrong' && chosen === option}
										type="button"
										data-value={option}
										disabled={optionsLocked}
										aria-label={`${option}`}
										onclick={() => pick(option)}
									>
										<span class="hb-balloon"><span class="hb-balloon-num">{option}</span></span>
										<span class="hb-string" aria-hidden="true"></span>
									</button>
								{/each}
							</div>
						</div>
					</div>
				{:else}
					<div
						class="mt-stage {prefix}-stage"
						data-board={board + 1}
						data-phase={phase}
						data-feedback={feedback ?? ''}
						data-shown={current.shown}
						data-answer={current.answer}
						role="group"
						aria-label={`${active.label} — board ${board + 1}`}
					>
						<span class="mb-sky" aria-hidden="true"></span>
						<span class="mb-sun" aria-hidden="true"></span>
						<span class="mb-cloud c1" aria-hidden="true"></span>
						<span class="mb-cloud c2" aria-hidden="true"></span>
						<span class="mb-hill h1" aria-hidden="true"></span>
						<span class="mb-hill h2" aria-hidden="true"></span>
						<span class="mb-grass" aria-hidden="true"></span>
						<span class="mb-awning" aria-hidden="true"></span>
						<span class="mb-flower f1" aria-hidden="true"></span>
						<span class="mb-flower f2" aria-hidden="true"></span>
						<span class="mb-flower f3" aria-hidden="true"></span>
						<span class="mb-butterfly bf1" aria-hidden="true"></span>
						<span class="mb-butterfly bf2" aria-hidden="true"></span>

						{#if phase === 'done'}
							<div class="proto-ribbon {prefix}-ribbon">
								{current.shown} + {current.answer} = 10
							</div>
						{/if}

						<div class="mb-content">
							<div class="mb-market">
								<div class="mb-scale" data-tilt={tilt}>
									<span class="mb-post" aria-hidden="true"></span>
									<span class="mb-base" aria-hidden="true"></span>
									<div class="mb-beam">
										<span class="mb-beam-wood" aria-hidden="true"></span>
										<span class="mb-pivot" aria-hidden="true"></span>
										<div class="mb-hang left">
											<div class="mb-pan mb-pan-left" class:good={phase === 'done'}>
												<div class="mb-bowl">
													<div class="mb-fruits" data-pan="left">
														{#each range(current.shown) as i (i)}
															<span class="mb-fruit" data-fruit={current.fruit} data-fill="shown">
																<FruitArt fruit={current.fruit} {i} />
															</span>
														{/each}
													</div>
												</div>
											</div>
										</div>
										<div class="mb-hang right">
											<div class="mb-pan mb-pan-right" class:good={phase === 'done'}>
												<div class="mb-bowl">
													<div class="mb-fruits" data-pan="right">
														{#if phase === 'done'}
															{#each range(current.answer) as i (i)}
																<span
																	class="mb-fruit mb-drop"
																	data-fruit={current.fruit}
																	data-fill="answer"
																	style={`--fill-i:${i}`}
																>
																	<FruitArt fruit={current.fruit} {i} />
																</span>
															{/each}
														{:else if feedback === 'wrong' && chosen !== null}
															{#each range(chosen) as i (i)}
																<span
																	class="mb-fruit mb-ghost"
																	data-fruit={current.fruit}
																	data-ghost="true"
																>
																	<FruitArt fruit={current.fruit} {i} />
																</span>
															{/each}
														{/if}
													</div>
												</div>
											</div>
										</div>
									</div>
								</div>
								<div class="mb-table" aria-hidden="true"></div>
								<span
									class="mb-bunny"
									class:joy={phase === 'done'}
									class:oops={feedback === 'wrong'}
									aria-hidden="true"
								>
									<BunnyFace emotion="happy" i={1} />
								</span>
							</div>

							{#if feedback === 'correct'}
								<span class="mt-burst {prefix}-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="mt-spark {prefix}-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}

							<div class="proto-tiles mb-tiles" role="group" aria-label={m.maketen_prompt()}>
								{#each current.options as option (option)}
									<button
										class="mt-tile {prefix}-tile"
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
				10 shared realistic <code>fruit.*</code> stickers reused across all three mechanics via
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
			{#each PROTOTYPE_MECHANICS as item (item.key)}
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

<svelte:window onkeydown={onSwitcherKey} />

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
		padding: 1.05rem 1.1rem 0.95rem;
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

	.tf-win-art {
		background: linear-gradient(135deg, #fff4d8, #ffe9c8);
		border-color: #b98548;
	}

	.hb-win-art {
		background: linear-gradient(135deg, #eef9f0, #d9f0e0);
		border-color: #3f8f62;
	}

	.mb-win-art {
		background: linear-gradient(135deg, #fbefe3, #f6dcc9);
		border-color: #b9533f;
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
		gap: clamp(0.42rem, 1.8vw, 0.85rem);
		position: relative;
		z-index: 6;
		width: 100%;
		max-width: 100%;
	}

	.mt-tile {
		position: relative;
		display: grid;
		place-items: center;
		min-width: clamp(3.4rem, 10vw, 3.9rem);
		min-height: clamp(3.4rem, 10vw, 3.9rem);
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
			color 140ms ease;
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

	/* ── A — Ten-frame orchard ─────────────────────────────────────────────── */
	.tf-stage {
		background: linear-gradient(#b7e3ff 0%, #e4f5ff 26%, #f6fbf0 26%, #eef8e2 100%);
	}

	.tf-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 42%;
		background: linear-gradient(#a9dcff, #dff3ff);
		z-index: 0;
	}

	.tf-sun {
		position: absolute;
		top: 0.55rem;
		left: 5%;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffc94d 68%, #f5a623);
		box-shadow:
			0 0 0 0.28rem rgba(255, 214, 110, 0.42),
			0 0 0.9rem rgba(255, 201, 77, 0.55);
		z-index: 1;
		animation: mt-sun-pulse 3.2s ease-in-out infinite;
	}

	@keyframes mt-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	.tf-cloud,
	.hb-cloud,
	.mb-cloud {
		position: absolute;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		z-index: 1;
	}

	.tf-cloud::before,
	.tf-cloud::after,
	.hb-cloud::before,
	.hb-cloud::after,
	.mb-cloud::before,
	.mb-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.tf-cloud.c1,
	.hb-cloud.c1,
	.mb-cloud.c1 {
		top: 1.25rem;
		left: 24%;
		width: 2.9rem;
		height: 0.95rem;
		animation: mt-cloud-drift 8s ease-in-out infinite alternate;
	}

	.tf-cloud.c2,
	.hb-cloud.c2,
	.mb-cloud.c2 {
		top: 0.55rem;
		right: 24%;
		width: 2.1rem;
		height: 0.78rem;
		animation: mt-cloud-drift 10s ease-in-out infinite alternate-reverse;
	}

	.tf-cloud::before,
	.hb-cloud::before,
	.mb-cloud::before {
		left: 18%;
		top: -48%;
		width: 48%;
		height: 100%;
	}

	.tf-cloud::after,
	.hb-cloud::after,
	.mb-cloud::after {
		right: 16%;
		top: -32%;
		width: 38%;
		height: 86%;
	}

	@keyframes mt-cloud-drift {
		from {
			transform: translateX(-0.35rem);
		}
		to {
			transform: translateX(0.45rem);
		}
	}

	.tf-hill,
	.hb-hill,
	.mb-hill {
		position: absolute;
		border-radius: 50%;
		z-index: 0;
	}

	.tf-hill.h1 {
		top: 2.1rem;
		left: -12%;
		width: 64%;
		height: 4.2rem;
		background: #b8e0a1;
	}

	.tf-hill.h2 {
		top: 2.3rem;
		right: -10%;
		width: 58%;
		height: 3.7rem;
		background: #a8d68f;
	}

	.tf-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.7rem;
		background: linear-gradient(#9bcf7e, #7fbd68);
		z-index: 0;
	}

	.tf-fence {
		position: absolute;
		top: 3.15rem;
		left: 0;
		right: 0;
		height: 0.95rem;
		z-index: 1;
		opacity: 0.85;
		background:
			linear-gradient(
				to bottom,
				transparent 0 24%,
				#d9a66b 24% 42%,
				transparent 42% 58%,
				#d9a66b 58% 76%,
				transparent 76%
			),
			repeating-linear-gradient(90deg, #e2b47f 0 0.34rem, transparent 0.34rem 1.35rem);
	}

	.tf-tree {
		position: absolute;
		top: 1.25rem;
		right: 2%;
		width: 2.7rem;
		height: 3.3rem;
		z-index: 2;
	}

	.tf-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(#a86d3c, #85512a);
	}

	.tf-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #9fd688, #69ad5f 72%);
	}

	.tf-canopy.c1 {
		left: 0.1rem;
		top: 0.85rem;
		width: 1.55rem;
		height: 1.5rem;
	}

	.tf-canopy.c2 {
		right: 0.05rem;
		top: 0.7rem;
		width: 1.6rem;
		height: 1.55rem;
	}

	.tf-canopy.c3 {
		left: 50%;
		top: 0.15rem;
		width: 1.75rem;
		height: 1.65rem;
		transform: translateX(-50%);
	}

	.tf-apple {
		position: absolute;
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: inset -1px -1px 0 rgba(120, 30, 25, 0.3);
	}

	.tf-apple.a1 {
		left: 0.65rem;
		top: 1.45rem;
	}

	.tf-apple.a2 {
		right: 0.55rem;
		top: 1.3rem;
	}

	.tf-apple.a3 {
		left: 1.2rem;
		top: 0.55rem;
	}

	.tf-flower,
	.hb-flower,
	.mb-flower {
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

	.tf-flower.f1 {
		left: 4%;
		bottom: 0.55rem;
	}

	.tf-flower.f2 {
		left: 12%;
		bottom: 0.95rem;
		transform: scale(0.8);
		background: #f4a3a3;
	}

	.tf-flower.f3 {
		right: 5%;
		bottom: 0.6rem;
		background: #b99be6;
	}

	.tf-flower.f4 {
		right: 14%;
		bottom: 1rem;
		transform: scale(0.78);
	}

	.tf-butterfly,
	.hb-butterfly,
	.mb-butterfly {
		position: absolute;
		width: 0.72rem;
		height: 0.56rem;
		z-index: 3;
		animation: mt-flutter 2.7s ease-in-out infinite;
	}

	.tf-butterfly::before,
	.tf-butterfly::after,
	.hb-butterfly::before,
	.hb-butterfly::after,
	.mb-butterfly::before,
	.mb-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.54rem;
		border-radius: 60% 60% 60% 60%;
		background: #f7c95c;
		box-shadow: inset 0 0 0 1.5px rgba(170, 110, 20, 0.25);
	}

	.tf-butterfly::before,
	.hb-butterfly::before,
	.mb-butterfly::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.tf-butterfly::after,
	.hb-butterfly::after,
	.mb-butterfly::after {
		right: 0;
		transform: rotate(18deg);
		background: #f4a3a3;
	}

	.tf-butterfly.bf1 {
		left: 38%;
		top: 2.15rem;
	}

	.tf-butterfly.bf2 {
		right: 38%;
		top: 0.9rem;
		animation-delay: -1.2s;
	}

	@keyframes mt-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		50% {
			transform: translate(0.3rem, -0.28rem) rotate(8deg);
		}
	}

	.tf-basket {
		position: absolute;
		top: 2.75rem;
		left: 30%;
		width: 1.9rem;
		height: 1.1rem;
		border-radius: 0 0 0.65rem 0.65rem;
		background: repeating-linear-gradient(90deg, #c98a4c 0 0.26rem, #b3763c 0.26rem 0.52rem);
		border: 1.5px solid #9a6231;
		z-index: 2;
	}

	.tf-basket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.62rem;
		width: 1.1rem;
		height: 0.72rem;
		transform: translateX(-50%);
		border: 2px solid #b3763c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.tf-content {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		padding: 4.35rem 0.65rem 1rem;
	}

	.tf-frame {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: clamp(0.2rem, 1vw, 0.34rem);
		width: min(100%, 19rem);
		padding: clamp(0.32rem, 1.2vw, 0.5rem);
		border-radius: 1.1rem;
		background: linear-gradient(135deg, #d99a5a, #bd7a3d);
		border: 3px solid #9a6231;
		box-shadow:
			0 0.35rem 0 #8a5426,
			inset 0 2px 0 rgba(255, 255, 255, 0.25);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.tf-frame.good {
		border-color: #6fbf73;
		background: linear-gradient(135deg, #d9f0d4, #bfe4b8);
		box-shadow:
			0 0.35rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.24);
	}

	.tf-cell {
		position: relative;
		aspect-ratio: 1;
		min-width: 0;
		display: grid;
		place-items: center;
		border-radius: clamp(0.38rem, 1.6vw, 0.6rem);
		background: #fffaf0;
		border: 2px solid #e7c9a0;
		box-shadow: inset 0 0.12rem 0.25rem rgba(122, 84, 52, 0.12);
		transition:
			border-color 180ms ease,
			background 180ms ease;
	}

	.tf-cell.empty {
		border: 2px dashed #e0ac3e;
		background: #fffdf7;
		box-shadow: none;
	}

	.tf-frame.good .tf-cell {
		border-color: #a8d6a0;
		border-style: solid;
		background: #fffaf0;
	}

	.tf-fruit {
		display: grid;
		place-items: center;
		width: 86%;
		height: 86%;
	}

	.tf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tf-added {
		animation: tf-fill-pop 320ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes tf-fill-pop {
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

	.tf-empty-dot {
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: rgba(224, 172, 62, 0.24);
	}

	.tf-tile {
		border-radius: 0.9rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.08) 0 6px, transparent 6px 13px),
			linear-gradient(#e0a468, #c98548);
		border: 2px solid #9c6230;
		box-shadow:
			0 0.28rem 0 #8a5426,
			inset 0 2px 0 rgba(255, 255, 255, 0.32);
		color: #fffdf7;
		font-size: clamp(1.55rem, 5vw, 1.85rem);
		text-shadow: 0 1px 0 rgba(110, 70, 30, 0.4);
	}

	.tf-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.28rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.25);
		color: #2d6b32;
		text-shadow: none;
	}

	.tf-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.28rem 0 #b93a34;
		color: #b93a34;
		text-shadow: none;
		animation: mt-shake 380ms ease;
	}

	/* ── B — Bunny's hop to 10 ─────────────────────────────────────────────── */
	.hb-stage {
		background: linear-gradient(#b7e3ff 0%, #e4f5ff 25%, #f4fbf0 25%, #e7f6dd 100%);
	}

	.hb-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 41%;
		background: linear-gradient(#a9dcff, #dff3ff);
		z-index: 0;
	}

	.hb-sun {
		position: absolute;
		top: 0.5rem;
		left: 4%;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffc94d 68%, #f5a623);
		box-shadow:
			0 0 0 0.24rem rgba(255, 214, 110, 0.42),
			0 0 0.8rem rgba(255, 201, 77, 0.5);
		z-index: 1;
		animation: mt-sun-pulse 3.4s ease-in-out infinite;
	}

	.hb-cloud.c1 {
		top: 0.95rem;
		left: 20%;
		width: 2.5rem;
		height: 0.85rem;
	}

	.hb-cloud.c2 {
		top: 0.42rem;
		right: 22%;
		width: 1.9rem;
		height: 0.7rem;
	}

	.hb-hill.h1 {
		top: 2rem;
		left: -10%;
		width: 62%;
		height: 3.8rem;
		background: #b8e0a1;
	}

	.hb-hill.h2 {
		top: 2.15rem;
		right: -8%;
		width: 56%;
		height: 3.5rem;
		background: #a8d68f;
	}

	.hb-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 44%;
		background: linear-gradient(#9bcf7e, #7fbd68);
		z-index: 0;
	}

	.hb-bush {
		position: absolute;
		bottom: 1.1rem;
		width: 2.6rem;
		height: 1.5rem;
		border-radius: 50% 50% 42% 42%;
		background: radial-gradient(circle at 35% 30%, #9fd688, #69ad5f 75%);
		z-index: 1;
	}

	.hb-bush.b1 {
		left: 2%;
	}

	.hb-bush.b2 {
		right: 2%;
		transform: scale(0.86);
	}

	.hb-flower.f1 {
		left: 16%;
		bottom: 0.55rem;
		background: #f4a3a3;
	}

	.hb-flower.f2 {
		right: 17%;
		bottom: 0.75rem;
		transform: scale(0.82);
	}

	.hb-flower.f3 {
		left: 46%;
		bottom: 0.35rem;
		transform: scale(0.72);
		background: #b99be6;
	}

	.hb-butterfly.bf1 {
		left: 36%;
		top: 2.3rem;
	}

	.hb-butterfly.bf2 {
		right: 34%;
		top: 1.55rem;
		animation-delay: -1.1s;
	}

	.hb-content {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		padding: 2.95rem 0.55rem 0.9rem;
	}

	.hb-path-wrap {
		--bunny: clamp(2.35rem, 7.5vw, 3.05rem);
		position: relative;
		width: 100%;
		padding-top: calc(var(--bunny) + 0.2rem);
		z-index: 3;
	}

	.hb-bunny {
		position: absolute;
		top: 0;
		width: var(--bunny);
		height: var(--bunny);
		transform: translateX(-50%);
		transition: left 65ms linear;
		z-index: 5;
		pointer-events: none;
	}

	.hb-bunny-in {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hb-bunny-in :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hb-bunny.hopping .hb-bunny-in {
		animation: hb-hop-bounce 130ms ease-in-out infinite;
	}

	.hb-bunny.joy .hb-bunny-in {
		animation: hb-joy-hop 480ms cubic-bezier(0.3, 1.4, 0.5, 1) 1;
	}

	.hb-bunny.oops .hb-bunny-in {
		animation: hb-oops 420ms ease;
	}

	@keyframes hb-hop-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1, 1);
		}
		45% {
			transform: translateY(-0.38rem) scale(0.96, 1.04);
		}
	}

	@keyframes hb-joy-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-0.65rem) rotate(-6deg);
		}
		60% {
			transform: translateY(0) rotate(4deg);
		}
		80% {
			transform: translateY(-0.25rem) rotate(-2deg);
		}
	}

	@keyframes hb-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-6deg) translateY(1px);
		}
		55% {
			transform: rotate(5deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	.hb-path {
		position: relative;
		display: grid;
		grid-template-columns: repeat(11, minmax(0, 1fr));
		align-items: center;
		width: 100%;
		z-index: 3;
	}

	.hb-stone {
		position: relative;
		margin: 0 clamp(1px, 0.35vw, 2.5px);
		aspect-ratio: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 28%, #f3efe6, #d8d2c4 70%);
		border: 2px solid #b9b2a3;
		box-shadow:
			0 0.16rem 0 #a49c8e,
			inset 0 1px 0 rgba(255, 255, 255, 0.7);
		color: #5d5548;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			color 160ms ease,
			transform 160ms ease;
	}

	.hb-stone-num {
		font-size: clamp(0.64rem, 2.15vw, 1rem);
		font-weight: 900;
		line-height: 1;
	}

	.hb-stone.past {
		opacity: 0.78;
	}

	.hb-stone.start {
		background: radial-gradient(circle at 35% 28%, #fff3cf, #ffd66e 75%);
		border-color: #d99a2b;
		box-shadow:
			0 0.16rem 0 #c4841a,
			0 0 0 3px rgba(245, 166, 35, 0.22);
		color: #6b3f0a;
	}

	.hb-stone.future {
		background: #fffaf0;
		border: 2px dashed #e0ac3e;
		box-shadow: none;
		color: #7a5a2a;
	}

	.hb-stone.reached {
		background: radial-gradient(circle at 35% 28%, #fff3cf, #ffd66e 80%);
		border: 2px solid #d99a2b;
		box-shadow: 0 0.16rem 0 #c4841a;
		color: #6b3f0a;
	}

	.hb-stone.landed {
		background: radial-gradient(circle at 35% 28%, #f4fcf1, #cdeec8 75%);
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0.16rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.3),
			0 0 0.9rem rgba(111, 191, 115, 0.5);
		transform: scale(1.06);
	}

	.hb-dot {
		width: clamp(5px, 1.5vw, 8px);
		height: clamp(5px, 1.5vw, 8px);
		border-radius: 50%;
		border: 1.5px dashed #d99a2b;
		background: #fff7e6;
		flex: none;
	}

	.hb-dot.filled {
		background: #f5a623;
		border-style: solid;
		border-color: #c4841a;
	}

	.hb-stone.landed .hb-dot {
		background: #6fbf73;
		border-color: #4f9a54;
	}

	.hb-tiles {
		margin-top: 0.2rem;
	}

	.hb-tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		min-width: clamp(3.35rem, 5.2vw, 3.7rem);
		min-height: 4.15rem;
		padding: 0.15rem 0.1rem 0;
		border: none;
		background: transparent;
		box-shadow: none;
		border-radius: 0;
	}

	.hb-tile:active:not(:disabled) {
		transform: translateY(2px);
	}

	.hb-balloon {
		display: grid;
		place-items: center;
		width: clamp(3.15rem, 5vw, 3.5rem);
		height: clamp(3.3rem, 5.2vw, 3.65rem);
		border-radius: 50% 50% 48% 48%;
		border: 2.5px solid #d9a03a;
		background: #ffd66e;
		color: #5b3a12;
		font-size: clamp(1.45rem, 5vw, 1.65rem);
		font-weight: 900;
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.42),
			0 0.22rem 0 rgba(120, 70, 15, 0.22);
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			color 140ms ease;
		animation: hb-balloon-float 2.8s ease-in-out infinite;
	}

	.hb-tile:nth-child(2n) .hb-balloon {
		background: #cfe8fb;
		border-color: #7bb7e3;
		animation-delay: -0.9s;
	}

	.hb-tile:nth-child(3n) .hb-balloon {
		background: #d9f0d4;
		border-color: #8cc48a;
		animation-delay: -1.6s;
	}

	.hb-tile:nth-child(4n) .hb-balloon {
		background: #eadff8;
		border-color: #b49be0;
		animation-delay: -0.4s;
	}

	.hb-tile:nth-child(5n) .hb-balloon {
		background: #ffe0dc;
		border-color: #e9a19b;
		animation-delay: -2s;
	}

	@keyframes hb-balloon-float {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.22rem);
		}
	}

	.hb-string {
		width: 1.5px;
		height: 0.62rem;
		border-radius: 999px;
		background: #b98a55;
	}

	.hb-tile.good .hb-balloon {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0 4px rgba(111, 191, 115, 0.26),
			0 0.22rem 0 #4f9a54;
		animation: none;
	}

	.hb-tile.good .hb-balloon-num {
		animation: mt-tile-pop 300ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.hb-tile.wrong .hb-balloon {
		background: #fdecea;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0.22rem 0 #b93a34;
		animation: mt-shake 380ms ease;
	}

	/* ── C — Make-ten balance ──────────────────────────────────────────────── */
	.mb-stage {
		background: linear-gradient(#b7e3ff 0%, #e4f5ff 20%, #f6fbf0 20%, #ecf7e0 100%);
	}

	.mb-sky {
		position: absolute;
		inset: 0 0 auto 0;
		height: 38%;
		background: linear-gradient(#a9dcff, #dff3ff);
		z-index: 0;
	}

	.mb-sun {
		position: absolute;
		top: 0.55rem;
		left: 5%;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffc94d 68%, #f5a623);
		box-shadow:
			0 0 0 0.22rem rgba(255, 214, 110, 0.42),
			0 0 0.8rem rgba(255, 201, 77, 0.5);
		z-index: 2;
		animation: mt-sun-pulse 3.1s ease-in-out infinite;
	}

	.mb-cloud.c1 {
		top: 1.25rem;
		left: 22%;
		width: 2.3rem;
		height: 0.8rem;
	}

	.mb-cloud.c2 {
		top: 0.5rem;
		right: 10%;
		width: 1.75rem;
		height: 0.64rem;
	}

	.mb-hill.h1 {
		top: 1.8rem;
		left: -8%;
		width: 60%;
		height: 3.4rem;
		background: #b8e0a1;
	}

	.mb-hill.h2 {
		top: 2rem;
		right: -8%;
		width: 54%;
		height: 3.2rem;
		background: #a8d68f;
	}

	.mb-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 50%;
		background: linear-gradient(#9bcf7e, #7fbd68);
		z-index: 0;
	}

	.mb-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 0.5rem;
		background: repeating-linear-gradient(90deg, #f2a99d 0 1.05rem, #fff6e0 1.05rem 2.1rem);
		z-index: 2;
	}

	.mb-flower.f1 {
		left: 3%;
		bottom: 0.5rem;
	}

	.mb-flower.f2 {
		right: 4%;
		bottom: 0.65rem;
		transform: scale(0.8);
		background: #f4a3a3;
	}

	.mb-flower.f3 {
		left: 11%;
		bottom: 0.95rem;
		transform: scale(0.72);
		background: #b99be6;
	}

	.mb-butterfly.bf1 {
		left: 8%;
		top: 2.55rem;
	}

	.mb-butterfly.bf2 {
		right: 12%;
		top: 2.3rem;
		animation-delay: -1.3s;
	}

	.mb-content {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
		width: 100%;
		padding: 3rem 0.55rem 0.9rem;
	}

	.mb-market {
		position: relative;
		width: 100%;
		z-index: 2;
	}

	.mb-scale {
		--mb-edge: 21%;
		--mb-cell: clamp(19px, 5.2vw, 25px);
		--beam-top: clamp(2.9rem, 8vw, 3.5rem);
		position: relative;
		width: 100%;
		height: clamp(232px, 40vw, 258px);
		z-index: 3;
	}

	.mb-post {
		position: absolute;
		left: 50%;
		top: calc(var(--beam-top) + 0.35rem);
		bottom: 0.6rem;
		width: 0.6rem;
		transform: translateX(-50%);
		border-radius: 0.35rem;
		background: linear-gradient(90deg, #b3763c, #d99a5a 45%, #9a6231);
		box-shadow: 0 0.1rem 0.25rem rgba(90, 55, 20, 0.25);
		z-index: 1;
	}

	.mb-base {
		position: absolute;
		left: 50%;
		bottom: 0.15rem;
		width: 44%;
		height: 0.9rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
		background: linear-gradient(#c98548, #9a6231);
		border: 2px solid #8a5426;
		box-shadow: 0 0.2rem 0 rgba(110, 70, 35, 0.32);
		z-index: 1;
	}

	.mb-beam {
		position: absolute;
		left: var(--mb-edge);
		right: var(--mb-edge);
		top: var(--beam-top);
		height: 0.8rem;
		transform-origin: 50% 50%;
		transform: rotate(var(--beam-rot, 0deg));
		transition: transform 280ms cubic-bezier(0.34, 1.2, 0.64, 1);
		z-index: 4;
	}

	.mb-scale[data-tilt='left'] {
		--beam-rot: -9deg;
		--pan-rot: 9deg;
	}

	.mb-scale[data-tilt='right'] {
		--beam-rot: 9deg;
		--pan-rot: -9deg;
	}

	.mb-scale[data-tilt='level'],
	.mb-scale[data-tilt='none'] {
		--beam-rot: 0deg;
		--pan-rot: 0deg;
	}

	.mb-beam-wood {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		background: linear-gradient(#e0a468, #b3763c);
		border: 2px solid #8a5426;
		box-shadow: 0 0.12rem 0 rgba(100, 60, 25, 0.3);
		transition:
			background 180ms ease,
			border-color 180ms ease;
	}

	.mb-scale[data-tilt='level'] .mb-beam-wood {
		border-color: #4f9a54;
		background: linear-gradient(#cfeecb, #a8dca3);
	}

	.mb-pivot {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1rem;
		height: 1rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe3a3, #f5a623);
		border: 2px solid #c4841a;
		z-index: 5;
	}

	.mb-scale[data-tilt='level'] .mb-pivot {
		border-color: #4f9a54;
		background: radial-gradient(circle at 35% 30%, #e4f9e0, #8fd18d);
	}

	.mb-hang {
		position: absolute;
		top: 100%;
		width: 0;
		height: 0;
	}

	.mb-hang.left {
		left: 0;
	}

	.mb-hang.right {
		left: 100%;
	}

	.mb-pan {
		position: absolute;
		left: 0;
		top: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 1.55rem;
		transform: translateX(-50%) rotate(var(--pan-rot, 0deg));
		transform-origin: 50% 0;
		transition: transform 280ms cubic-bezier(0.34, 1.2, 0.64, 1);
		z-index: 4;
	}

	.mb-pan::before,
	.mb-pan::after {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 2px;
		height: 3.6rem;
		background: linear-gradient(#c9a06c, #9a784c);
		border-radius: 2px;
		transform-origin: 50% 0;
		z-index: -1;
	}

	.mb-pan::before {
		transform: rotate(62deg);
	}

	.mb-pan::after {
		transform: rotate(-62deg);
	}

	.mb-bowl {
		padding: 0.32rem 0.35rem 0.4rem;
		border-radius: 0.55rem 0.55rem 1.35rem 1.35rem;
		background: linear-gradient(#f1c78e, #d79b5c);
		border: 2.5px solid #a96c33;
		box-shadow:
			0 0.22rem 0 #8a5426,
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
		transition:
			border-color 180ms ease,
			box-shadow 180ms ease;
	}

	.mb-pan.good .mb-bowl {
		border-color: #6fbf73;
		box-shadow:
			0 0.22rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.24);
	}

	.mb-fruits {
		display: grid;
		grid-template-columns: repeat(5, var(--mb-cell));
		grid-auto-rows: var(--mb-cell);
		gap: 2px;
		justify-content: center;
		align-content: center;
		min-height: calc(2 * var(--mb-cell) + 2px);
	}

	.mb-fruit {
		display: grid;
		place-items: center;
		width: var(--mb-cell);
		height: var(--mb-cell);
	}

	.mb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mb-drop {
		animation: mb-drop-in 320ms cubic-bezier(0.2, 1.35, 0.4, 1) both;
		animation-delay: calc(var(--fill-i, 0) * 45ms);
	}

	@keyframes mb-drop-in {
		0% {
			opacity: 0;
			transform: translateY(-1.05rem) scale(0.55) rotate(-12deg);
		}
		70% {
			opacity: 1;
			transform: translateY(0.08rem) scale(1.06) rotate(3deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1) rotate(0deg);
		}
	}

	.mb-ghost {
		border-radius: 50%;
		box-shadow: 0 0 0 1.5px rgba(228, 87, 79, 0.7);
		filter: saturate(0.65);
		opacity: 0.55;
		animation: mb-ghost-fade 900ms ease forwards;
	}

	@keyframes mb-ghost-fade {
		0% {
			opacity: 0.72;
		}
		70% {
			opacity: 0.45;
		}
		100% {
			opacity: 0;
		}
	}

	.mb-table {
		position: relative;
		z-index: 2;
		height: 1.35rem;
		margin: -0.2rem -0.55rem 0;
		border-radius: 0.55rem;
		background: linear-gradient(#d99a5a 0 0.55rem, #b3763c 0.55rem 100%);
		border: 2px solid #9a6231;
		box-shadow: 0 0.24rem 0 rgba(120, 75, 35, 0.28);
	}

	.mb-bunny {
		position: absolute;
		right: 0.35rem;
		top: -0.35rem;
		width: clamp(2.35rem, 7vw, 3rem);
		height: clamp(2.35rem, 7vw, 3rem);
		z-index: 6;
		pointer-events: none;
	}

	.mb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mb-bunny.joy {
		animation: hb-joy-hop 480ms cubic-bezier(0.3, 1.4, 0.5, 1) 1;
	}

	.mb-bunny.oops {
		animation: hb-oops 420ms ease;
	}

	.mb-tile {
		border-radius: 0.75rem;
		background: #fffaf0;
		border: 2.5px solid #d6a05a;
		box-shadow: 0 0.25rem 0 #c98548;
		color: #5b3a12;
		font-size: clamp(1.5rem, 5vw, 1.8rem);
		padding-top: 0.55rem;
	}

	.mb-tile::before {
		content: '';
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 0.34rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #f3e4cd;
		border: 1.5px solid #c9975a;
	}

	.mb-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		box-shadow:
			0 0.25rem 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.25);
		color: #2d6b32;
	}

	.mb-tile.wrong {
		background: #fdecea;
		border-color: #e4574f;
		box-shadow: 0 0.25rem 0 #b93a34;
		color: #b93a34;
		animation: mt-shake 380ms ease;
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
		.tf-content {
			padding: 3.7rem 0.45rem 0.85rem;
			gap: 0.6rem;
		}
		.tf-basket {
			left: 27%;
			top: 2.5rem;
			transform: scale(0.85);
		}
		.tf-tree {
			transform: scale(0.86);
			transform-origin: 100% 100%;
		}
		.tf-fence {
			top: 2.75rem;
		}
		.tf-butterfly.bf1 {
			top: 2rem;
		}
		.hb-content {
			padding: 2.75rem 0.35rem 0.8rem;
		}
		.hb-bunny {
			--bunny: clamp(2.1rem, 8.6vw, 2.5rem);
			width: var(--bunny);
			height: var(--bunny);
		}
		.hb-path-wrap {
			padding-top: calc(2.35rem + 0.2rem);
		}
		.hb-bush {
			display: none;
		}
		.hb-butterfly.bf1 {
			top: 2.1rem;
		}
		.mb-content {
			padding: 2.85rem 0.35rem 0.8rem;
		}
		.mb-scale {
			--mb-cell: clamp(18px, 5.1vw, 22px);
			--beam-top: 2.85rem;
			height: 226px;
		}
		.mb-table {
			margin-left: -0.35rem;
			margin-right: -0.35rem;
		}
		.mb-bunny {
			right: 0.1rem;
			top: -0.25rem;
			width: 2.25rem;
			height: 2.25rem;
		}
		.feedback {
			font-size: 1.2rem;
			min-height: 1.7rem;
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
		.hb-stone.landed {
			transform: none;
		}
		.mt-tile.good,
		.hb-tile.good .hb-balloon-num {
			animation: none !important;
			transform: none;
		}
		.proto-ribbon {
			opacity: 1;
			transform: translateX(-50%);
		}
		.mb-ghost {
			opacity: 0.55;
		}
	}
</style>
