<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Add the fruit redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards,
	 * using the shared realistic fruit.* stickers:
	 *   A Picnic basket      — tap plates (or the basket) to pour both groups into one basket, then tap the total tag.
	 *   B Hopscotch count-on — tap a number card; a frog hops on along the 1..N stones to the total.
	 *   C Fruit count strip  — tap every fruit to count it onto the numbered strip, then tap the total tile.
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
	} from '#lib/adding-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const HOP_MS = 110;
	const SIDES = ['left', 'right'] as const;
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
	const backHref = $derived(localizeHref('/play/adding', { locale }));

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
	const paTimers = makeTimers();
	const hbTimers = makeTimers();
	const tcTimers = makeTimers();

	function plateCols(n: number): number {
		if (n <= 3) return Math.max(1, n);
		if (n === 4) return 2;
		return 3;
	}

	// ── A — Picnic basket ───────────────────────────────────────────────────
	let paBoard = $state(0);
	let paPips = $state<boolean[]>([false, false, false]);
	let paDone = $state(false);
	let paPoured = $state<{ left: boolean; right: boolean }>({ left: false, right: false });
	let paCollected = $state<{ side: 'left' | 'right'; index: number }[]>([]);
	let paBounce = $state(false);
	let paFeedback = $state<'correct' | 'wrong' | null>(null);
	let paWrong = $state<number | null>(null);
	let paRight = $state<number | null>(null);
	let paMisses = $state(0);
	const paCurrent = $derived(DEMO_BOARDS[paBoard] ?? DEMO_BOARDS[0]);
	const paPouredCount = $derived(Number(paPoured.left) + Number(paPoured.right));
	const paReady = $derived(paPoured.left && paPoured.right);
	const paHelper = $derived(
		paPouredCount === 0
			? 'Tap a plate to pour its fruit — or tap the basket to pour both.'
			: paPouredCount === 1
				? 'Pour the other plate into the basket too!'
				: 'Now tap the number tag that shows how many altogether.'
	);

	function paStart(): void {
		paTimers.clear();
		paBoard = 0;
		paPips = [false, false, false];
		paDone = false;
		paPoured = { left: false, right: false };
		paCollected = [];
		paBounce = false;
		paFeedback = null;
		paWrong = null;
		paRight = null;
		paMisses = 0;
	}
	function paPour(side: 'left' | 'right'): void {
		if (paDone || paFeedback !== null || paPoured[side]) return;
		const count = side === 'left' ? paCurrent.left : paCurrent.right;
		paPoured = { ...paPoured, [side]: true };
		paCollected = [
			...paCollected,
			...Array.from({ length: count }, (_, index) => ({ side, index }))
		];
		paBounce = true;
		paTimers.later(430, () => {
			paBounce = false;
		});
	}
	function paPourBoth(): void {
		if (paDone || paFeedback !== null || paReady) return;
		if (!paPoured.left) paPour('left');
		if (!paPoured.right) paPour('right');
	}
	function paAnswer(value: number): void {
		if (paDone || paFeedback !== null || !paReady) return;
		if (value === paCurrent.total) {
			paWrong = null;
			paRight = value;
			paFeedback = 'correct';
			paTimers.later(ADVANCE_MS, () => {
				paPips = paPips.map((done, index) => (index === paBoard ? true : done));
				paFeedback = null;
				paRight = null;
				if (paBoard + 1 >= DEMO_BOARDS.length) {
					paDone = true;
				} else {
					paBoard += 1;
					paPoured = { left: false, right: false };
					paCollected = [];
					paBounce = false;
				}
			});
		} else {
			paRight = null;
			paWrong = value;
			paFeedback = 'wrong';
			paMisses += 1;
			paTimers.later(WRONG_MS, () => {
				paFeedback = null;
				paWrong = null;
			});
		}
	}

	// ── B — Hopscotch count-on ──────────────────────────────────────────────
	let hbBoard = $state(0);
	let hbPips = $state<boolean[]>([false, false, false]);
	let hbDone = $state(false);
	let hbHopping = $state(false);
	let hbHopStone = $state(0);
	let hbLanding = $state(false);
	let hbChoice = $state<number | null>(null);
	let hbWrong = $state<number | null>(null);
	let hbRight = $state<number | null>(null);
	let hbFeedback = $state<'correct' | 'wrong' | null>(null);
	let hbMisses = $state(0);
	const hbCurrent = $derived(DEMO_BOARDS[hbBoard] ?? DEMO_BOARDS[0]);
	const hbFrogLeft = $derived(
		((hbHopStone === 0 ? 0.3 : hbHopStone - 0.5) / hbCurrent.maxTotal) * 100
	);
	const hbLandingLeft = $derived(((hbCurrent.total - 0.5) / hbCurrent.maxTotal) * 100);
	const hbHelper = $derived.by(() => {
		if (hbHopping) return hbHopStone === 0 ? 'Hop!' : `Hop! ${hbHopStone}…`;
		if (hbFeedback === 'wrong')
			return `The frog landed on ${hbCurrent.total}. Count on and tap the total!`;
		if (hbFeedback === 'correct') return `Landed on ${hbCurrent.total}!`;
		return 'Tap a number card — the frog hops to count on!';
	});

	function hbStart(): void {
		hbTimers.clear();
		hbBoard = 0;
		hbPips = [false, false, false];
		hbDone = false;
		hbHopping = false;
		hbHopStone = 0;
		hbLanding = false;
		hbChoice = null;
		hbWrong = null;
		hbRight = null;
		hbFeedback = null;
		hbMisses = 0;
	}
	function hbAttempt(value: number): void {
		if (hbDone || hbHopping || hbFeedback !== null) return;
		hbTimers.clear();
		hbChoice = value;
		hbWrong = null;
		hbRight = null;
		hbFeedback = null;
		hbHopping = true;
		hbHopStone = 0;
		hbLanding = false;
		const total = hbCurrent.total;
		for (let i = 1; i <= total; i++) {
			hbTimers.later(i * HOP_MS, () => {
				hbHopStone = i;
			});
		}
		hbTimers.later(total * HOP_MS + 160, () => {
			hbHopping = false;
			hbLanding = true;
			if (value === total) {
				hbRight = value;
				hbFeedback = 'correct';
				hbTimers.later(ADVANCE_MS, () => {
					hbPips = hbPips.map((done, index) => (index === hbBoard ? true : done));
					hbFeedback = null;
					hbRight = null;
					hbChoice = null;
					hbHopStone = 0;
					hbLanding = false;
					if (hbBoard + 1 >= DEMO_BOARDS.length) hbDone = true;
					else hbBoard += 1;
				});
			} else {
				hbWrong = value;
				hbFeedback = 'wrong';
				hbMisses += 1;
				hbTimers.later(WRONG_MS, () => {
					hbFeedback = null;
					hbWrong = null;
					hbChoice = null;
					hbHopStone = 0;
					hbLanding = false;
				});
			}
		});
	}

	// ── C — Fruit count strip ───────────────────────────────────────────────
	let tcBoard = $state(0);
	let tcPips = $state<boolean[]>([false, false, false]);
	let tcDone = $state(false);
	let tcPlaced = $state<string[]>([]);
	let tcFeedback = $state<'correct' | 'wrong' | null>(null);
	let tcWrong = $state<number | null>(null);
	let tcRight = $state<number | null>(null);
	let tcMisses = $state(0);
	const tcCurrent = $derived(DEMO_BOARDS[tcBoard] ?? DEMO_BOARDS[0]);
	const tcReady = $derived(tcPlaced.length >= tcCurrent.total);
	const tcHelper = $derived(
		tcReady
			? 'All counted! Tap the number tile for how many altogether.'
			: 'Tap each fruit to count it onto the strip.'
	);

	function tcStart(): void {
		tcTimers.clear();
		tcBoard = 0;
		tcPips = [false, false, false];
		tcDone = false;
		tcPlaced = [];
		tcFeedback = null;
		tcWrong = null;
		tcRight = null;
		tcMisses = 0;
	}
	function tcRemaining(side: 'left' | 'right'): number {
		const count = side === 'left' ? tcCurrent.left : tcCurrent.right;
		const prefix = side === 'left' ? 'L' : 'R';
		let n = 0;
		for (let i = 0; i < count; i++) {
			if (!tcPlaced.includes(`${prefix}${i}`)) n += 1;
		}
		return n;
	}
	function tcCount(token: string): void {
		if (tcDone || tcFeedback !== null || tcReady || tcPlaced.includes(token)) return;
		tcPlaced = [...tcPlaced, token];
	}
	function tcAnswer(value: number): void {
		if (tcDone || tcFeedback !== null || !tcReady) return;
		if (value === tcCurrent.total) {
			tcWrong = null;
			tcRight = value;
			tcFeedback = 'correct';
			tcTimers.later(ADVANCE_MS, () => {
				tcPips = tcPips.map((done, index) => (index === tcBoard ? true : done));
				tcFeedback = null;
				tcRight = null;
				if (tcBoard + 1 >= DEMO_BOARDS.length) {
					tcDone = true;
				} else {
					tcBoard += 1;
					tcPlaced = [];
				}
			});
		} else {
			tcRight = null;
			tcWrong = value;
			tcFeedback = 'wrong';
			tcMisses += 1;
			tcTimers.later(WRONG_MS, () => {
				tcFeedback = null;
				tcWrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') paStart();
			else if (key === 'B') hbStart();
			else tcStart();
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
		if (iteration === 'A') paStart();
		else if (iteration === 'B') hbStart();
		else tcStart();
	}
	onDestroy(() => {
		paTimers.clear();
		hbTimers.clear();
		tcTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: paDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${paBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: paDone ? '—' : `${paCurrent.left} + ${paCurrent.right}`,
				progressLabel: 'Poured',
				progress: paDone ? '—' : `${paPouredCount} / 2`,
				choice: paRight !== null ? String(paRight) : paWrong !== null ? String(paWrong) : '—',
				result: paDone ? 'done' : (paFeedback ?? 'idle'),
				misses: paMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: hbDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${hbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: hbDone ? '—' : `${hbCurrent.left} + ${hbCurrent.right}`,
				progressLabel: 'Hop',
				progress: hbDone ? '—' : String(hbHopStone),
				choice:
					hbRight !== null
						? String(hbRight)
						: hbWrong !== null
							? String(hbWrong)
							: hbChoice !== null
								? String(hbChoice)
								: '—',
				result: hbDone ? 'done' : hbHopping ? 'hopping' : (hbFeedback ?? 'idle'),
				misses: hbMisses
			};
		}
		return {
			board: tcDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${tcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: tcDone ? '—' : `${tcCurrent.left} + ${tcCurrent.right}`,
			progressLabel: 'Counted',
			progress: tcDone ? '—' : `${tcPlaced.length} / ${tcCurrent.total}`,
			choice: tcRight !== null ? String(tcRight) : tcWrong !== null ? String(tcWrong) : '—',
			result: tcDone ? 'done' : (tcFeedback ?? 'idle'),
			misses: tcMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Add the fruit redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Add the fruit — mechanics</h1>
		<p>
			Learning goal: <strong>{m.adding_desc()}</strong> The existing game is kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>adding_name</code> ({m.adding_name()}) and
			hint <code>adding_hint_count</code> ({m.adding_hint_count()}). This round prototypes three
			genuinely different mechanics over the same four demo boards that mirror the level ladder —
			Board 1 Level 1 / apple / 1 + 3 = 4 (options 2, 4, 3), Board 2 Level 4 / banana / 2 + 4 = 6
			(options 6, 3, 5), Board 3 Level 7 / lemon / 4 + 5 = 9 (options 8, 9, 7), Board 4 Level 10 /
			watermelon / 4 + 6 = 10 (options 9, 10, 8) — using the shared realistic <code>fruit.*</code>
			stickers (no new stickers or art keys in this mechanics round; all 10 shared fruits in the tray).
			<strong>A Picnic basket</strong>
			— a sunlit picnic blanket with two plates of fruit and a woven basket: tap a plate to pour its fruits
			into the basket (or tap the basket to pour both); the fruits collect in the basket, then tap the
			wooden number tag that shows how many altogether.
			<strong>B Hopscotch count-on</strong>
			— a sunny playground hopscotch path numbered 1 to the level total: two fruit groups sit above the
			stones; tap a number card and a little frog hops on along the numbered stones — first the left group,
			then the right group — landing on the total; a wrong card wobbles coral while the frog still lands
			on the true total (showing the count-on answer). <strong>C Fruit count strip</strong> — a
			fruit stall with an awning, two wooden crates of fruit and a numbered counting strip: tap
			every fruit to count it onto the next strip slot, then tap the wooden number tile for how many
			altogether. Wrong choices always show coral + <code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code> “Yes!”, a filled honey pip and advance after a short hold; done screens
			have Confetti + Play again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Add the fruit mechanics">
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
				{#if paDone}
					<div class="proto-done">
						<Confetti />
						<div class="pa-win-art" aria-hidden="true">
							<span class="pa-win-cue"><FruitArt fruit="apple" /></span>
							<span class="pa-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="pa-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={paStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {paBoard + 1} of {TOTAL_DEMO_BOARDS} · {paCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="pa-helper">{paHelper}</p>
					<div class="pa-pips" aria-hidden="true">
						{#each paPips as done, index (index)}
							<span class="pa-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pa-stage" data-feedback={paFeedback ?? ''} data-board={paBoard + 1}>
						<span class="pa-sky" aria-hidden="true"></span>
						<span class="pa-sun" aria-hidden="true"></span>
						<span class="pa-cloud c1" aria-hidden="true"></span>
						<span class="pa-cloud c2" aria-hidden="true"></span>
						<span class="pa-hill" aria-hidden="true"></span>
						<span class="pa-blanket" aria-hidden="true"></span>
						<div class="pa-plates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="pa-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? paCurrent.left : paCurrent.right}
								<button
									class="pa-plate"
									class:poured={paPoured[side]}
									data-side={side}
									type="button"
									disabled={paPoured[side] || paFeedback !== null}
									aria-label={side === 'left'
										? 'Pour plate 1 into the basket'
										: 'Pour plate 2 into the basket'}
									onclick={() => paPour(side)}
								>
									<span class="pa-dish" style={`--cols:${plateCols(count)}`} aria-hidden="true">
										{#if !paPoured[side]}
											{#each Array.from({ length: count }, (_, i) => i) as i (i)}
												<span class="pa-fruit"><FruitArt fruit={paCurrent.fruit} {i} /></span>
											{/each}
										{/if}
									</span>
									<span class="pa-plate-pill">
										{paPoured[side]
											? 'Poured ✓'
											: `${side === 'left' ? 'Plate 1' : 'Plate 2'} · pour`}
									</span>
								</button>
							{/each}
						</div>
						<button
							class="pa-basket"
							class:bounce={paBounce}
							class:good={paFeedback === 'correct' && paRight !== null}
							type="button"
							disabled={paReady || paFeedback !== null}
							aria-label="Pour both plates into the basket"
							onclick={paPourBoth}
						>
							<span class="pa-basket-handles" aria-hidden="true"><i></i></span>
							<span class="pa-basket-fruits" aria-hidden="true">
								{#each paCollected as item, index (`${item.side}-${item.index}`)}
									<span class="pa-mini" style={`--d:${index * 45}ms`}>
										<FruitArt fruit={paCurrent.fruit} i={index} />
									</span>
								{/each}
							</span>
							<span class="pa-basket-body" aria-hidden="true"></span>
							<span class="pa-basket-rim" aria-hidden="true"></span>
							<span
								class="pa-basket-q"
								class:good={paFeedback === 'correct' && paRight !== null}
								aria-hidden="true"
							>
								{paFeedback === 'correct' && paRight !== null ? paRight : '?'}
							</span>
							{#if paFeedback === 'correct' && paRight !== null}
								<span class="pa-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="pa-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</button>
						<div class="pa-tags" role="group" aria-label="Choose the total">
							{#each paCurrent.options as option (option)}
								<button
									class="pa-tag"
									class:good={paFeedback === 'correct' && paRight === option}
									class:wrong={paFeedback === 'wrong' && paWrong === option}
									data-value={option}
									type="button"
									disabled={!paReady || paFeedback !== null}
									aria-label={String(option)}
									onclick={() => paAnswer(option)}
								>
									<span class="pa-tag-hole" aria-hidden="true"></span>
									<span class="pa-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={paFeedback === 'correct'}
						class:retry={paFeedback === 'wrong'}
						data-feedback={paFeedback ?? ''}
						aria-live="polite"
					>
						{#if paFeedback === 'correct'}{m.correctTap()}{:else if paFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if hbDone}
					<div class="proto-done">
						<Confetti />
						<div class="hb-win-art" aria-hidden="true">
							<span class="hb-win-cue"><FruitArt fruit="apple" /></span>
							<span class="hb-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="hb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={hbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {hbBoard + 1} of {TOTAL_DEMO_BOARDS} · {hbCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p
						class="hb-helper"
						class:hop={hbHopping}
						class:good={hbFeedback === 'correct'}
						class:retry={hbFeedback === 'wrong'}
					>
						{hbHelper}
					</p>
					<div class="hb-pips" aria-hidden="true">
						{#each hbPips as done, index (index)}
							<span class="hb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="hb-stage" data-feedback={hbFeedback ?? ''} data-board={hbBoard + 1}>
						<span class="hb-sky" aria-hidden="true"></span>
						<span class="hb-sun" aria-hidden="true"></span>
						<span class="hb-cloud c1" aria-hidden="true"></span>
						<span class="hb-cloud c2" aria-hidden="true"></span>
						<span class="hb-grass" aria-hidden="true"></span>
						<div class="hb-groups" aria-hidden="true">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="hb-plus">+</span>{/if}
								{@const count = side === 'left' ? hbCurrent.left : hbCurrent.right}
								<span class="hb-group" data-side={side} style={`--cols:${plateCols(count)}`}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										<span class="hb-fruit"><FruitArt fruit={hbCurrent.fruit} {i} /></span>
									{/each}
								</span>
							{/each}
						</div>
						<div class="hb-strip-wrap" style={`--n:${hbCurrent.maxTotal}`}>
							<span
								class="hb-frog"
								class:hopping={hbHopping}
								class:landed={hbLanding && hbFeedback === 'correct'}
								class:oops={hbFeedback === 'wrong'}
								style={`left:${hbFrogLeft}%`}
								aria-hidden="true"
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
									<ellipse cx="13" cy="34" rx="4.5" ry="2.8" fill="#f4a3a3" opacity="0.85" />
									<ellipse cx="51" cy="34" rx="4.5" ry="2.8" fill="#f4a3a3" opacity="0.85" />
									<path
										d="M22 35 Q32 44 42 35"
										fill="none"
										stroke="#3f8f4a"
										stroke-width="3"
										stroke-linecap="round"
									/>
								</svg>
							</span>
							<div class="hb-strip" aria-hidden="true">
								{#each Array.from({ length: hbCurrent.maxTotal }, (_, i) => i) as i (i)}
									<span
										class="hb-stone"
										class:filled={i + 1 <= hbHopStone}
										class:current={hbHopping && i + 1 === hbHopStone}
										class:land={hbLanding && hbFeedback === 'wrong' && i + 1 === hbCurrent.total}
										class:good={hbFeedback === 'correct' &&
											hbRight !== null &&
											i + 1 === hbCurrent.total}
										data-n={i + 1}
									>
										{i + 1}
									</span>
								{/each}
								{#if hbFeedback === 'correct' && hbRight !== null}
									<span class="hb-burst" style={`left:${hbLandingLeft}%`} aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="hb-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
						<div class="hb-cards" role="group" aria-label="Choose the total">
							{#each hbCurrent.options as option (option)}
								<button
									class="hb-card"
									class:chosen={hbHopping && hbChoice === option}
									class:good={hbFeedback === 'correct' && hbRight === option}
									class:wrong={hbFeedback === 'wrong' && hbWrong === option}
									data-value={option}
									type="button"
									disabled={hbHopping || hbFeedback !== null}
									aria-label={String(option)}
									onclick={() => hbAttempt(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={hbFeedback === 'correct'}
						class:retry={hbFeedback === 'wrong'}
						data-feedback={hbFeedback ?? ''}
						aria-live="polite"
					>
						{#if hbFeedback === 'correct'}{m.correctTap()}{:else if hbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if tcDone}
					<div class="proto-done">
						<Confetti />
						<div class="tc-win-art" aria-hidden="true">
							<span class="tc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="tc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="tc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={tcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {tcBoard + 1} of {TOTAL_DEMO_BOARDS} · {tcCurrent.label}</p>
					<h2 class="proto-title">{m.adding_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="tc-helper" class:good={tcReady}>{tcHelper}</p>
					<div class="tc-pips" aria-hidden="true">
						{#each tcPips as done, index (index)}
							<span class="tc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tc-stage" data-feedback={tcFeedback ?? ''} data-board={tcBoard + 1}>
						<span class="tc-wall" aria-hidden="true"></span>
						<span class="tc-awning" aria-hidden="true"></span>
						<span class="tc-counter" aria-hidden="true"></span>
						<div class="tc-strip-wrap" style={`--n:${tcCurrent.maxTotal}`}>
							<div class="tc-strip" class:good={tcFeedback === 'correct'} aria-hidden="true">
								{#each Array.from({ length: tcCurrent.maxTotal }, (_, i) => i) as i (i)}
									{@const token = tcPlaced[i]}
									<span
										class="tc-slot"
										class:filled={!!token}
										class:latest={!!token && i === tcPlaced.length - 1 && tcFeedback === null}
										data-slot={i + 1}
									>
										<span class="tc-slot-num">{i + 1}</span>
										{#if token}
											<span class="tc-slot-fruit"><FruitArt fruit={tcCurrent.fruit} {i} /></span>
										{/if}
									</span>
								{/each}
							</div>
							{#if tcFeedback === 'correct' && tcRight !== null}
								<span class="tc-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="tc-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
						<div class="tc-crates">
							{#each SIDES as side, idx (side)}
								{#if idx === 1}<span class="tc-plus" aria-hidden="true">+</span>{/if}
								{@const count = side === 'left' ? tcCurrent.left : tcCurrent.right}
								<div class="tc-crate" data-side={side}>
									{#each Array.from({ length: count }, (_, i) => i) as i (i)}
										{@const token = `${side === 'left' ? 'L' : 'R'}${i}`}
										{#if !tcPlaced.includes(token)}
											<button
												class="tc-fruit"
												data-token={token}
												type="button"
												disabled={tcReady || tcFeedback !== null}
												aria-label="Count this fruit"
												onclick={() => tcCount(token)}
											>
												<FruitArt fruit={tcCurrent.fruit} {i} />
											</button>
										{/if}
									{/each}
									{#if tcRemaining(side) === 0}
										<span class="tc-empty" aria-hidden="true">counted!</span>
									{/if}
								</div>
							{/each}
						</div>
						<div class="tc-tags" role="group" aria-label="Choose the total">
							{#each tcCurrent.options as option (option)}
								<button
									class="tc-tile"
									class:good={tcFeedback === 'correct' && tcRight === option}
									class:wrong={tcFeedback === 'wrong' && tcWrong === option}
									data-value={option}
									type="button"
									disabled={!tcReady || tcFeedback !== null}
									aria-label={String(option)}
									onclick={() => tcAnswer(option)}
								>
									{option}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={tcFeedback === 'correct'}
						class:retry={tcFeedback === 'wrong'}
						data-feedback={tcFeedback ?? ''}
						aria-live="polite"
					>
						{#if tcFeedback === 'correct'}{m.correctTap()}{:else if tcFeedback === 'wrong'}{m.tryAgain()}{/if}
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

	<section class="proto-tray" aria-label="Fruits in Add the fruit">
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

	.pa-win-art,
	.hb-win-art,
	.tc-win-art {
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

	.pa-win-cue,
	.hb-win-cue,
	.tc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.pa-win-cue :global(svg),
	.hb-win-cue :global(svg),
	.tc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pa-win-stars,
	.hb-win-stars,
	.tc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pa-win-stars span:nth-child(2),
	.hb-win-stars span:nth-child(2),
	.tc-win-stars span:nth-child(2) {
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

	/* ── Shared pips, bursts ───────────────────────────────────────────────── */
	.pa-pips,
	.hb-pips,
	.tc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.15rem auto 0.55rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.pa-pip,
	.hb-pip,
	.tc-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.pa-pip.full,
	.hb-pip.full,
	.tc-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.pa-pip.full::before,
	.hb-pip.full::before,
	.tc-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 900;
	}

	.pa-burst,
	.hb-burst,
	.tc-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.pa-spark,
	.hb-spark,
	.tc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: ad-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.pa-spark:nth-child(even),
	.hb-spark:nth-child(even),
	.tc-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.pa-spark:nth-child(3n),
	.hb-spark:nth-child(3n),
	.tc-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Picnic basket ────────────────────────────────────────────────── */
	.pa-helper,
	.hb-helper,
	.tc-helper {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.4rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		border: 1.5px dashed #cbb98f;
		background: #fffaf0;
		color: #86683d;
		font-size: 0.8rem;
		font-weight: 800;
		text-align: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.hb-helper.hop,
	.hb-helper.good,
	.tc-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		border-style: solid;
		color: #2d6b32;
	}

	.hb-helper.hop {
		background: #fff1cf;
		border-color: #f5a623;
		color: #a56612;
	}

	.hb-helper.retry {
		background: #ffe9e7;
		border-color: #e4574f;
		border-style: solid;
		color: #b7372d;
	}

	.pa-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #cfe6c0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff4ff;
	}

	.pa-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #b9e6fb 0%, #ddf4ff 62%, #eefbff 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pa-sun {
		position: absolute;
		right: 2.2rem;
		top: 1.1rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff7c9 0 28%, #ffd45c 72%, #f7b93c 100%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 220, 110, 0.28),
			0 0 1.1rem rgba(255, 211, 92, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.pa-cloud {
		position: absolute;
		display: block;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem -0.45rem 0 -0.1rem #ffffff,
			2.1rem 0.05rem 0 -0.24rem #ffffff;
		opacity: 0.95;
		animation: ad-cloud-drift 6s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.pa-cloud.c1 {
		left: 2.4rem;
		top: 1.5rem;
		width: 2.4rem;
	}

	.pa-cloud.c2 {
		right: 7rem;
		top: 3.3rem;
		width: 1.85rem;
		height: 0.92rem;
		animation-delay: 1.5s;
	}

	.pa-hill {
		position: absolute;
		left: -8%;
		right: -8%;
		bottom: 0;
		height: 58%;
		border-radius: 50% 50% 0 0 / 22% 22% 0 0;
		background: linear-gradient(180deg, #a9dd8b 0%, #7cc86c 55%, #63b45b 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pa-blanket {
		position: absolute;
		left: 50%;
		top: 4.5rem;
		bottom: 0.75rem;
		width: min(37rem, 94%);
		transform: translateX(-50%) rotate(-1.1deg);
		border-radius: 1.2rem;
		border: 3px solid rgba(228, 87, 79, 0.35);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.24) 0 1.35rem,
				transparent 1.35rem 2.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.24) 0 1.35rem,
				transparent 1.35rem 2.7rem
			),
			#fff7ea;
		box-shadow: 0 0.35rem 0.9rem rgba(60, 40, 20, 0.2);
		pointer-events: none;
		z-index: 1;
	}

	.pa-plates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.1rem;
		margin-top: 5rem;
	}

	.pa-plus,
	.hb-plus,
	.tc-plus {
		font-size: 1.9rem;
		font-weight: 800;
		color: #e4574f;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(255, 255, 255, 0.8);
	}

	.pa-plate {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		border-radius: 1rem;
	}

	.pa-plate:disabled {
		cursor: default;
	}

	.pa-plate:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 4px;
	}

	.pa-dish {
		display: grid;
		grid-template-columns: repeat(var(--cols, 3), 1fr);
		place-items: center;
		align-content: center;
		gap: 0.04rem;
		width: 7.4rem;
		height: 7.4rem;
		padding: 0.55rem;
		box-sizing: border-box;
		border-radius: 50%;
		border: 2px solid #cddde4;
		background: radial-gradient(
			circle at 50% 42%,
			#fffdf7 0 62%,
			#eaf5f9 64% 71%,
			#ffffff 73% 87%,
			#d8e6ec 89% 100%
		);
		box-shadow:
			0 0.32rem 0 #b8cbd3,
			0 0.55rem 0.8rem rgba(50, 60, 50, 0.24);
		transition:
			opacity 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.pa-plate:hover:not(:disabled) .pa-dish {
		transform: translateY(-0.18rem) scale(1.02);
	}

	.pa-plate.poured .pa-dish {
		opacity: 0.5;
		border-style: dashed;
		border-color: #c3b7a3;
		box-shadow: none;
	}

	.pa-fruit,
	.hb-fruit {
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
	}

	.pa-fruit :global(svg),
	.hb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pa-plate-pill {
		display: inline-block;
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #6b4a2c;
		font-size: 0.72rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 rgba(90, 60, 25, 0.16);
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.pa-plate:not(:disabled) .pa-plate-pill {
		background: #fff3d6;
		border-color: #f5a623;
		color: #a56612;
		animation: ad-pill-pulse 1.3s ease-in-out infinite;
	}

	.pa-plate.poured .pa-plate-pill {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pa-basket {
		position: relative;
		z-index: 2;
		display: block;
		width: 14rem;
		height: 9.4rem;
		margin-top: 0.35rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		cursor: pointer;
		flex: none;
	}

	.pa-basket:disabled {
		cursor: default;
	}

	.pa-basket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 4px;
		border-radius: 1.2rem;
	}

	.pa-basket.bounce {
		animation: pa-basket-bounce 430ms cubic-bezier(0.3, 1.4, 0.55, 1);
	}

	.pa-basket-handles i {
		position: absolute;
		left: 50%;
		bottom: 4.4rem;
		width: 9.6rem;
		height: 5.9rem;
		transform: translateX(-50%);
		border: 0.42rem solid #c08a4a;
		border-bottom: 0;
		border-radius: 50% 50% 0 0 / 78% 78% 0 0;
		box-sizing: border-box;
		box-shadow: inset 0 0.12rem 0 #f3d3a1;
		z-index: 0;
	}

	.pa-basket-fruits {
		position: absolute;
		left: 50%;
		bottom: 4.35rem;
		transform: translateX(-50%);
		display: grid;
		grid-template-columns: repeat(5, 1.45rem);
		justify-content: center;
		align-content: end;
		gap: 0.04rem;
		width: 8rem;
		min-height: 1.5rem;
		z-index: 5;
		pointer-events: none;
	}

	.pa-mini {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		animation: pa-drop 380ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.pa-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pa-basket-body {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 11.6rem;
		height: 4.4rem;
		border-radius: 0.6rem 0.6rem 2.4rem 2.4rem / 0.5rem 0.5rem 2.8rem 2.8rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.28) 0 0.22rem,
				transparent 0.22rem 0.7rem
			),
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.22) 0 0.2rem, transparent 0.2rem 0.6rem),
			linear-gradient(180deg, #f3d3a1, #dfa968);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.55),
			0 0.26rem 0 rgba(120, 75, 30, 0.26);
		box-sizing: border-box;
		z-index: 2;
	}

	.pa-basket-rim {
		position: absolute;
		left: 50%;
		bottom: 3.85rem;
		transform: translateX(-50%);
		width: 12.6rem;
		height: 1.45rem;
		border-radius: 1rem 1rem 0.5rem 0.5rem;
		border: 3px solid #b9803f;
		background: linear-gradient(180deg, #f6d9a8, #dba565);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 246, 225, 0.7),
			0 0.2rem 0 rgba(120, 75, 30, 0.22);
		box-sizing: border-box;
		z-index: 4;
	}

	.pa-basket-q {
		position: absolute;
		left: 50%;
		bottom: 1.15rem;
		transform: translateX(-50%);
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0.3rem rgba(90, 55, 15, 0.25);
		z-index: 6;
	}

	.pa-basket-q.good {
		background: #4f9f4a;
		font-size: 1.1rem;
	}

	.pa-burst {
		left: 50%;
		top: 46%;
	}

	.pa-basket.good .pa-basket-fruits {
		animation: pa-wave 480ms ease;
	}

	.pa-tags {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		margin-top: auto;
		padding: 0.55rem 0 0.35rem;
	}

	.pa-tag,
	.hb-card,
	.tc-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4rem;
		padding: 0;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: linear-gradient(180deg, #fffdf7, #fff3da);
		color: #5a3520;
		font: inherit;
		font-size: 1.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0.26rem 0 #a06a36,
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.2);
		cursor: pointer;
		transition:
			transform 150ms ease,
			opacity 150ms ease;
	}

	.pa-tag:disabled,
	.hb-card:disabled,
	.tc-tile:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.pa-tag:not(:disabled):hover,
	.hb-card:not(:disabled):hover,
	.tc-tile:not(:disabled):hover {
		transform: translateY(-0.18rem);
	}

	.pa-tag:focus-visible,
	.hb-card:focus-visible,
	.tc-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.pa-tag-hole {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #d9b889;
		box-shadow: inset 0 0.06rem 0 rgba(90, 55, 20, 0.4);
	}

	.pa-tag.good,
	.hb-card.good,
	.tc-tile.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			0 0 0 0.28rem rgba(111, 191, 115, 0.34),
			0 0.26rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.pa-tag.wrong,
	.hb-card.wrong,
	.tc-tile.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.26rem 0 #c0453e;
		animation: ad-shake 420ms ease;
	}

	/* ── B — Hopscotch count-on ───────────────────────────────────────────── */
	.hb-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.8rem;
		border-radius: 1.35rem;
		border: 1px solid #b9d9ee;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff4ff;
	}

	.hb-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe8fb 0%, #e3f6ff 44%, #f4fce9 62%, #cdeebb 100%);
		pointer-events: none;
		z-index: 0;
	}

	.hb-sun {
		position: absolute;
		right: 2.2rem;
		top: 1.3rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff7c9 0 28%, #ffd45c 72%, #f7b93c 100%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 220, 110, 0.28),
			0 0 1.1rem rgba(255, 211, 92, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.hb-cloud {
		position: absolute;
		display: block;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem -0.45rem 0 -0.1rem #ffffff,
			2.1rem 0.05rem 0 -0.24rem #ffffff;
		opacity: 0.95;
		animation: ad-cloud-drift 6s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.hb-cloud.c1 {
		left: 2.2rem;
		top: 1.7rem;
		width: 2.3rem;
	}

	.hb-cloud.c2 {
		right: 6.8rem;
		top: 3.7rem;
		width: 1.8rem;
		height: 0.9rem;
		animation-delay: 1.5s;
	}

	.hb-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 30%;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.14) 0 0.3rem,
				transparent 0.3rem 1.6rem
			),
			linear-gradient(180deg, #9bd88a, #70bd66);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
		pointer-events: none;
		z-index: 0;
	}

	.hb-groups {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.75rem;
		margin-top: 4rem;
	}

	.hb-group {
		display: grid;
		grid-template-columns: repeat(var(--cols, 3), 1fr);
		place-items: center;
		gap: 0.06rem;
		min-width: 3.2rem;
		padding: 0.32rem 0.5rem;
		border-radius: 1rem;
		background: #fffdf7;
		border: 2px solid #e2c69b;
		box-shadow:
			0 0.22rem 0 rgba(120, 85, 45, 0.18),
			0 0.4rem 0.6rem rgba(70, 55, 25, 0.14);
	}

	.hb-strip-wrap {
		position: relative;
		z-index: 2;
		width: min(100%, calc(var(--n) * 3.5rem + (var(--n) - 1) * 0.32rem));
		margin-top: 1.9rem;
		padding-top: 2.9rem;
	}

	.hb-strip {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.32rem;
		width: 100%;
	}

	.hb-stone {
		position: relative;
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 0.75rem;
		border: 2px solid #e6cf9d;
		background: #fff3d6;
		color: #5a3b24;
		font-size: 1.5rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0 rgba(90, 60, 25, 0.18);
		transition:
			transform 110ms ease,
			box-shadow 110ms ease;
	}

	.hb-stone:nth-child(4n + 2) {
		background: #ffe6df;
		border-color: #f0b5a9;
	}

	.hb-stone:nth-child(4n + 3) {
		background: #e3f4fb;
		border-color: #a9d3e6;
	}

	.hb-stone:nth-child(4n + 4) {
		background: #e8f6e1;
		border-color: #b4d9a7;
	}

	.hb-stone.filled {
		background: #ffe6ae;
		border-color: #e0ac3e;
		box-shadow:
			inset 0 0 0 2px #fff5d6,
			0 0.18rem 0 rgba(120, 80, 20, 0.26);
	}

	.hb-stone.current {
		transform: translateY(-0.22rem) scale(1.08);
		z-index: 3;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.38),
			0 0.24rem 0 rgba(120, 80, 20, 0.26);
		animation: hb-stone-bounce 110ms ease;
	}

	.hb-stone.land {
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0.18rem 0 rgba(120, 80, 20, 0.26);
	}

	.hb-stone.good {
		background: #dff5db;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 2px #f2fcef,
			0 0 0 0.24rem rgba(111, 191, 115, 0.4),
			0 0.18rem 0 #4f9f4a;
		animation: ad-good-hop 420ms ease;
	}

	.hb-frog {
		position: absolute;
		top: 0.1rem;
		width: 2.55rem;
		height: 2.25rem;
		transform: translateX(-50%);
		transition: left 110ms cubic-bezier(0.3, 1.25, 0.55, 1);
		z-index: 6;
		pointer-events: none;
	}

	.hb-frog svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		filter: drop-shadow(0 0.16rem 0.16rem rgba(40, 60, 30, 0.25));
	}

	.hb-frog.hopping {
		animation: hb-frog-hop 110ms ease-in-out infinite;
	}

	.hb-frog.landed {
		animation: hb-frog-cheer 520ms ease;
	}

	.hb-frog.oops {
		animation: ad-shake 420ms ease;
	}

	.hb-cards {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		margin-top: auto;
		padding-bottom: 0.35rem;
	}

	.hb-card {
		border-radius: 1.05rem;
	}

	.hb-card:nth-child(1) {
		transform: rotate(-1.6deg);
	}

	.hb-card:nth-child(2) {
		transform: rotate(1.2deg);
	}

	.hb-card:nth-child(3) {
		transform: rotate(-1.1deg);
	}

	.hb-card:nth-child(1):hover:not(:disabled) {
		transform: translateY(-0.18rem) rotate(-1.6deg);
	}

	.hb-card:nth-child(2):hover:not(:disabled) {
		transform: translateY(-0.18rem) rotate(1.2deg);
	}

	.hb-card:nth-child(3):hover:not(:disabled) {
		transform: translateY(-0.18rem) rotate(-1.1deg);
	}

	.hb-card.chosen {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffecc4);
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.36),
			0 0.26rem 0 #a06a36;
	}

	.hb-card.good,
	.hb-card.wrong {
		animation: none;
	}

	.hb-card.good {
		animation: hb-card-good 420ms ease;
	}

	.hb-card.wrong {
		animation: ad-shake 420ms ease;
	}

	.hb-burst {
		top: 50%;
	}

	/* ── C — Fruit count strip ────────────────────────────────────────────── */
	.tc-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.75rem;
		border-radius: 1.35rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff8ea;
	}

	.tc-wall {
		position: absolute;
		inset: 0 0 30% 0;
		background:
			radial-gradient(circle at 14% 30%, rgba(255, 255, 255, 0.7) 0 0.26rem, transparent 0.32rem) 0
				0 / 3rem 3rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.26) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffefdc 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tc-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.3rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 1.5rem, #fff7ea 1.5rem 3rem);
		box-shadow: 0 0.2rem 0.35rem rgba(90, 55, 25, 0.16);
		pointer-events: none;
		z-index: 1;
	}

	.tc-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 0.75rem 0, #f4a3a3 0 0.75rem, transparent 0.78rem) 0 0 / 1.5rem
				0.62rem repeat-x,
			radial-gradient(circle at 0.75rem 0, #fff7ea 0 0.75rem, transparent 0.78rem) 0.75rem 0 /
				1.5rem 0.62rem repeat-x;
	}

	.tc-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 31%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.tc-strip-wrap {
		position: relative;
		z-index: 2;
		width: min(100%, calc(var(--n) * 4.2rem + (var(--n) - 1) * 0.22rem));
		margin-top: 3.3rem;
	}

	.tc-strip {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 0.22rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.8rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
	}

	.tc-slot {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		height: 3.75rem;
		border-radius: 0.55rem;
		border: 2px dashed #d9b889;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.tc-slot-num {
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1;
		color: #b07a3a;
	}

	.tc-slot-fruit {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
	}

	.tc-slot-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tc-slot.filled {
		border-style: solid;
		border-color: #e0ac3e;
		background: #fff5e0;
		box-shadow: inset 0 0.1rem 0 #ffffff;
	}

	.tc-slot.filled .tc-slot-num {
		color: #7a4a12;
	}

	.tc-slot.latest .tc-slot-fruit {
		animation: tc-drop 340ms cubic-bezier(0.3, 1.5, 0.55, 1) both;
	}

	.tc-strip.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px #eef9ea,
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.3rem 0 #4f9f4a;
	}

	.tc-crates {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin-top: 1.2rem;
		width: 100%;
	}

	.tc-crate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: min(10.6rem, 41%);
		min-height: 5.5rem;
		padding: 0.42rem 0.35rem 0.5rem;
		box-sizing: border-box;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.18) 0 0.14rem,
				transparent 0.14rem 2.2rem
			),
			linear-gradient(180deg, #e8b06c, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.5),
			0 0.28rem 0 rgba(90, 55, 20, 0.26);
	}

	.tc-fruit {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		padding: 0;
		border: 0;
		border-radius: 0.55rem;
		background: transparent;
		cursor: pointer;
		transition:
			transform 130ms ease,
			background 130ms ease;
	}

	.tc-fruit:hover:not(:disabled) {
		transform: translateY(-0.18rem) scale(1.06);
		background: rgba(255, 253, 247, 0.35);
	}

	.tc-fruit:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.tc-fruit:disabled {
		cursor: default;
	}

	.tc-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.tc-empty {
		font-size: 0.7rem;
		font-weight: 800;
		color: #fff7e6;
		opacity: 0.85;
		text-shadow: 0 0.06rem 0 rgba(90, 55, 20, 0.3);
	}

	.tc-tags {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		margin-top: auto;
		padding: 0.6rem 0 0.4rem;
	}

	.tc-tile {
		border-color: #b9803f;
		background: linear-gradient(180deg, #fff8ea, #ffe8c2);
	}

	.tc-strip.good {
		animation: tc-strip-wiggle 460ms ease;
	}

	.tc-burst {
		left: 50%;
		top: 50%;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes ad-spark {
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

	@keyframes ad-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
		}
	}

	@keyframes ad-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes ad-shake {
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

	@keyframes ad-pill-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(245, 166, 35, 0);
		}
		50% {
			box-shadow: 0 0 0 0.24rem rgba(245, 166, 35, 0.32);
		}
	}

	@keyframes pa-basket-bounce {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.28rem) scale(1.03);
		}
	}

	@keyframes pa-drop {
		0% {
			opacity: 0;
			transform: translateY(-0.9rem) scale(0.45);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes pa-wave {
		0%,
		100% {
			transform: translateX(-50%) translateY(0);
		}
		35% {
			transform: translateX(-50%) translateY(-0.32rem) scale(1.06);
		}
		70% {
			transform: translateX(-50%) translateY(0.05rem);
		}
	}

	@keyframes hb-stone-bounce {
		0% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.32rem) scale(1.1);
		}
		100% {
			transform: translateY(-0.22rem) scale(1.08);
		}
	}

	@keyframes hb-frog-hop {
		0%,
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
		}
		50% {
			transform: translateX(-50%) translateY(-0.42rem) scale(1.08);
		}
	}

	@keyframes hb-frog-cheer {
		0%,
		100% {
			transform: translateX(-50%) translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateX(-50%) translateY(-0.5rem) rotate(-8deg) scale(1.12);
		}
		65% {
			transform: translateX(-50%) translateY(-0.28rem) rotate(6deg) scale(1.06);
		}
	}

	@keyframes hb-card-good {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes tc-drop {
		0% {
			opacity: 0;
			transform: translateY(-0.7rem) scale(0.35);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes tc-strip-wiggle {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.22rem) rotate(-0.8deg);
		}
		65% {
			transform: translateY(-0.1rem) rotate(0.6deg);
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

		/* A mobile */
		.pa-stage {
			min-height: 26rem;
			padding: 0.85rem 0.45rem 0.65rem;
		}
		.pa-sun {
			right: 1.1rem;
			top: 0.85rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.pa-cloud.c1 {
			left: 1rem;
			top: 1.1rem;
			width: 1.8rem;
			height: 0.92rem;
		}
		.pa-cloud.c2 {
			right: 4.6rem;
			top: 3rem;
			width: 1.45rem;
			height: 0.78rem;
		}
		.pa-blanket {
			top: 3.9rem;
			bottom: 0.6rem;
		}
		.pa-plates {
			gap: 0.55rem;
			margin-top: 4.3rem;
		}
		.pa-plus {
			font-size: 1.5rem;
		}
		.pa-dish {
			width: 6rem;
			height: 6rem;
			padding: 0.4rem;
		}
		.pa-fruit {
			width: 1.62rem;
			height: 1.62rem;
		}
		.pa-plate-pill {
			font-size: 0.62rem;
			padding: 0.1rem 0.42rem;
		}
		.pa-basket {
			width: 12rem;
			height: 8.2rem;
			transform: scale(0.92);
			transform-origin: bottom center;
			margin-top: 0.15rem;
		}
		.pa-basket.bounce {
			animation: none;
		}
		.pa-basket-fruits {
			grid-template-columns: repeat(5, 1.25rem);
			width: 6.9rem;
		}
		.pa-mini {
			width: 1.25rem;
			height: 1.25rem;
		}
		.pa-basket-body {
			width: 10.6rem;
			height: 4.1rem;
		}
		.pa-basket-rim {
			width: 11.6rem;
			bottom: 3.6rem;
		}
		.pa-basket-handles i {
			width: 8.8rem;
			height: 5.4rem;
			bottom: 4.1rem;
		}
		.pa-basket-fruits {
			bottom: 4.05rem;
		}
		.pa-tags {
			gap: 0.6rem;
			padding: 0.35rem 0 0.25rem;
		}
		.tc-tile,
		.pa-tag {
			width: 3.6rem;
			height: 3.45rem;
			font-size: 1.65rem;
		}

		/* B mobile */
		.hb-stage {
			min-height: 26rem;
			padding: 0.85rem 0.45rem 0.65rem;
		}
		.hb-sun {
			right: 1.1rem;
			top: 0.95rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.hb-cloud.c1 {
			left: 1rem;
			top: 1.2rem;
			width: 1.8rem;
			height: 0.92rem;
		}
		.hb-cloud.c2 {
			right: 4.2rem;
			top: 3rem;
			width: 1.45rem;
			height: 0.78rem;
		}
		.hb-groups {
			gap: 0.45rem;
			margin-top: 2.9rem;
		}
		.hb-group {
			min-width: 2.7rem;
			padding: 0.24rem 0.35rem;
		}
		.hb-fruit {
			width: 1.55rem;
			height: 1.55rem;
		}
		.hb-plus {
			font-size: 1.5rem;
		}
		.hb-strip-wrap {
			width: min(100%, calc(var(--n) * 2.15rem + (var(--n) - 1) * 0.2rem));
			margin-top: 1.15rem;
			padding-top: 2.45rem;
		}
		.hb-strip {
			gap: 0.2rem;
		}
		.hb-stone {
			border-radius: 0.5rem;
			font-size: 0.98rem;
			border-width: 2px;
		}
		.hb-frog {
			width: 2.2rem;
			height: 1.95rem;
		}
		.hb-cards {
			gap: 0.55rem;
			padding-bottom: 0.35rem;
		}
		.hb-card {
			width: 3.6rem;
			height: 3.45rem;
			font-size: 1.65rem;
		}

		/* C mobile */
		.tc-stage {
			min-height: 27rem;
			padding: 0.75rem 0.35rem 0.6rem;
		}
		.tc-awning {
			height: 1.9rem;
		}
		.tc-awning::after {
			height: 0.5rem;
		}
		.tc-strip-wrap {
			margin-top: 2.9rem;
			width: min(100%, calc(var(--n) * 2.6rem + (var(--n) - 1) * 0.14rem));
		}
		.tc-strip {
			gap: 0.14rem;
			padding: 0.3rem;
			border-width: 2.5px;
		}
		.tc-slot {
			height: 2.85rem;
			border-radius: 0.42rem;
		}
		.tc-slot-num {
			font-size: 0.58rem;
		}
		.tc-slot-fruit {
			width: 1.42rem;
			height: 1.42rem;
		}
		.tc-crates {
			gap: 0.45rem;
			margin-top: 0.85rem;
		}
		.tc-crate {
			width: min(8.6rem, 43%);
			min-height: 4.8rem;
			padding: 0.3rem 0.22rem 0.4rem;
			border-width: 2.5px;
		}
		.tc-fruit {
			width: 1.95rem;
			height: 1.95rem;
		}
		.tc-plus {
			font-size: 1.5rem;
		}
		.tc-tags {
			gap: 0.55rem;
			padding: 0.35rem 0 0.25rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.pa-pip,
		.hb-pip,
		.tc-pip,
		.pa-plate-pill,
		.pa-dish,
		.pa-basket,
		.pa-tag,
		.hb-card,
		.tc-tile,
		.hb-stone,
		.hb-frog,
		.tc-slot {
			transition: none;
		}
		.pa-spark,
		.hb-spark,
		.tc-spark,
		.pa-cloud,
		.hb-cloud,
		.pa-basket.bounce,
		.pa-mini,
		.pa-basket.good .pa-basket-fruits,
		.pa-plate:not(:disabled) .pa-plate-pill,
		.pa-tag.good,
		.hb-card.good,
		.hb-helper.hop,
		.hb-stone.current,
		.hb-stone.good,
		.hb-frog.hopping,
		.hb-frog.landed,
		.hb-frog.oops,
		.tc-slot.latest .tc-slot-fruit,
		.tc-strip.good,
		.tc-tile.good {
			animation: none;
		}
		.pa-tag.wrong,
		.hb-card.wrong,
		.tc-tile.wrong {
			animation: none;
		}
		.pa-burst,
		.hb-burst,
		.tc-burst {
			display: none;
		}
	}
</style>
