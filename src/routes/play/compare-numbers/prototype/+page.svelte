<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Compare numbers redesign, round 2 (3 snail speed-race iterations).
	 * In every iteration the two numbers ARE the snails' speeds (a honey "SPEED n" plate on each
	 * shell) and the race is real: the bigger number runs faster and finishes first.
	 * Flow per board: pick → racing → verdict (verdict only AFTER the race completes).
	 *   A Garden derby (gd-) — tap a snail, 3 start lamps light honey/honey/green, race, ribbon verdict.
	 *   B Moonlit lantern race (ml-) — tap to start under lanterns, light trails, lantern arch, glowing verdict.
	 *   C Snail Speedway stadium (sw-) — select a snail, press GO!, scoreboard flips to the verdict.
	 * Reuses only the 10 approved shared realistic fruit.* stickers (tray + win art). Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		PROTOTYPE_ORDER,
		PROTOTYPE_SIDES,
		RACE_HOLD_MS,
		RACE_LAMP_2_MS,
		RACE_LAMP_3_MS,
		RACE_WRONG_MS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		raceTiming,
		verdictCopy,
		type PrototypeMechanicKey,
		type PrototypePhase,
		type PrototypeSide
	} from '#lib/compare-numbers-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [0, 1, 2, 3, 4, 5];
	const BUTTERFLIES = [0, 1];
	const LANTERNS = [0, 1, 2, 3, 4];
	const ARCH_LANTERNS = [0, 1, 2];
	const STARS = [
		{ x: '5%', y: '12%', s: '0.24rem', d: 0 },
		{ x: '15%', y: '24%', s: '0.3rem', d: 300 },
		{ x: '26%', y: '8%', s: '0.22rem', d: 600 },
		{ x: '36%', y: '20%', s: '0.28rem', d: 150 },
		{ x: '46%', y: '10%', s: '0.22rem', d: 450 },
		{ x: '57%', y: '25%', s: '0.26rem', d: 750 },
		{ x: '67%', y: '9%', s: '0.3rem', d: 250 },
		{ x: '75%', y: '21%', s: '0.22rem', d: 900 },
		{ x: '94%', y: '9%', s: '0.26rem', d: 520 },
		{ x: '30%', y: '15%', s: '0.22rem', d: 80 }
	] as const;
	const FLIES = [
		{ x: '9%', y: '64%', d: 0 },
		{ x: '37%', y: '30%', d: 700 },
		{ x: '73%', y: '58%', d: 1400 },
		{ x: '27%', y: '88%', d: 2100 }
	] as const;
	const CROWD = Array.from({ length: 28 }, (_, index) => index);
	const BUNTING = Array.from({ length: 14 }, (_, index) => index);
	const BULBS = Array.from({ length: 10 }, (_, index) => index);
	const BUNTING_COLORS = ['#e4574f', '#ffd66e', '#5aa9e6', '#8fd18b', '#c7b0f5'];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'gd' : iteration === 'B' ? 'ml' : 'sw');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/compare-numbers', { locale }));

	const goal = $derived(m.cmp_desc());
	const promptBigger = $derived(m.cmp_prompt_lead() + m.cmp_prompt_bigger() + m.cmp_prompt_tail());
	const promptSmaller = $derived(
		m.cmp_prompt_lead() + m.cmp_prompt_smaller() + m.cmp_prompt_tail()
	);
	const hintBigger = $derived(m.cmp_hint_bigger());
	const hintSmaller = $derived(m.cmp_hint_smaller());

	// ── Reduced motion ──────────────────────────────────────────────────────
	let reduced = $state(false);
	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	// ── Tracked timers + alive flag (every timer cleared on reset / destroy) ─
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
	const timers = makeTimers();

	// ── Game state ──────────────────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let misses = $state(0);
	let phase = $state<PrototypePhase>('pick');
	let selected = $state<PrototypeSide | null>(null);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let winnerShown = $state<PrototypeSide | null>(null);
	let travelStarted = $state(false);
	let finished = $state<{ left: boolean; right: boolean }>({ left: false, right: false });
	let lampsLit = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const bigger = $derived(Math.max(current.left, current.right));
	const smaller = $derived(Math.min(current.left, current.right));
	const other = $derived(current.left === current.answer ? current.right : current.left);
	const biggerSide = $derived<PrototypeSide>(current.left > current.right ? 'left' : 'right');
	const answerSide = $derived<PrototypeSide>(
		current.ask === 'bigger' ? biggerSide : biggerSide === 'left' ? 'right' : 'left'
	);
	const chosenValue = $derived(
		selected === null ? null : selected === 'left' ? current.left : current.right
	);
	const race = $derived(raceTiming(current.left, current.right, iteration, reduced));
	const verdict = $derived(selected === null ? null : verdictCopy(current, selected));
	const travelling = $derived(travelStarted || phase === 'verdict');
	const promptText = $derived(current.ask === 'smaller' ? promptSmaller : promptBigger);

	function clearRace(): void {
		phase = 'pick';
		selected = null;
		feedback = null;
		winnerShown = null;
		travelStarted = false;
		finished = { left: false, right: false };
		lampsLit = 0;
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		clearRace();
	}
	function advanceBoard(): void {
		pips = pips.map((filled, index) => (index === board ? true : filled));
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			clearRace();
			done = true;
		} else {
			board += 1;
			clearRace();
		}
	}
	function finishRace(): void {
		if (!alive || selected === null) return;
		phase = 'verdict';
		lampsLit = 0;
		if (selected === answerSide) {
			feedback = 'correct';
			timers.later(RACE_HOLD_MS, advanceBoard);
		} else {
			feedback = 'wrong';
			misses += 1;
			timers.later(RACE_WRONG_MS, clearRace);
		}
	}
	function beginRace(): void {
		if (!alive || done || phase !== 'pick' || selected === null) return;
		const timing = race;
		const fastSide = biggerSide;
		const slowSide: PrototypeSide = fastSide === 'left' ? 'right' : 'left';
		feedback = null;
		winnerShown = null;
		finished = { left: false, right: false };
		travelStarted = false;
		phase = 'racing';
		if (timing.reduced) {
			// Reduced motion: no animated travel — snails settle at the finish at once
			// (bigger at the line, smaller just behind) and the verdict arrives after 120 ms.
			lampsLit = iteration === 'A' ? 3 : 0;
			travelStarted = true;
			timers.later(timing.settleMs, () => {
				finished = { left: true, right: true };
				winnerShown = fastSide;
				finishRace();
			});
			return;
		}
		const startTravel = () => {
			travelStarted = true;
			timers.later(timing.fastMs, () => {
				finished = { ...finished, [fastSide]: true };
				winnerShown = fastSide;
			});
			timers.later(timing.slowMs, () => {
				finished = { ...finished, [slowSide]: true };
			});
			timers.later(timing.slowMs + timing.gapMs, finishRace);
		};
		if (timing.lightsMs > 0) {
			lampsLit = 1;
			timers.later(RACE_LAMP_2_MS, () => {
				lampsLit = 2;
			});
			timers.later(RACE_LAMP_3_MS, () => {
				lampsLit = 3;
			});
			timers.later(timing.lightsMs, startTravel);
		} else {
			startTravel();
		}
	}
	function pickSnail(side: PrototypeSide): void {
		if (!alive || done || phase !== 'pick') return;
		if (iteration === 'C') {
			// Speedway two-step: first tap only selects (or switches) — GO! starts the race.
			selected = side;
			return;
		}
		// A and B: tapping a snail picks it and starts the race; no verdict is revealed yet.
		selected = side;
		beginRace();
	}
	function pressGo(): void {
		if (!alive || done || iteration !== 'C') return;
		if (phase !== 'pick' || selected === null) return;
		beginRace();
	}

	// ── Switcher / tabs ─────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_ORDER.indexOf(iteration);
		const next = PROTOTYPE_ORDER[(index + delta + PROTOTYPE_ORDER.length) % PROTOTYPE_ORDER.length];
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
		start();
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	// ── Derived copy ────────────────────────────────────────────────────────
	const helper = $derived.by(() => {
		if (done) return '';
		if (verdict !== null && feedback !== null && phase === 'verdict') return verdict.helper;
		if (phase === 'racing') {
			if (iteration === 'A' && !travelStarted && !reduced) {
				return 'Watch the start lamps… Ready, set, GO! The bigger number is the faster speed.';
			}
			return 'They’re off! The bigger number is the faster speed — watch the race!';
		}
		if (iteration === 'A') {
			return current.ask === 'bigger'
				? 'Look at both speeds. Tap the bigger-number snail — the start lamps will set the race going!'
				: 'Look at both speeds. Tap the smaller-number snail — the bigger number still runs faster!';
		}
		if (iteration === 'B') {
			return current.ask === 'bigger'
				? 'Look at both glowing speeds. Tap the bigger-number snail to start the lantern race!'
				: 'Look at both glowing speeds. Tap the smaller-number snail — the bigger number still runs faster!';
		}
		if (selected === null) {
			return current.ask === 'bigger'
				? 'Look at both speeds. Tap the bigger-number snail to select it, then press GO!'
				: 'Look at both speeds. Tap the smaller-number snail to select it, then press GO!';
		}
		return 'Snail selected! Press GO! to start the race — the bigger number is the faster speed.';
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'racing' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (phase === 'racing') {
			result = 'racing';
		} else if (phase === 'verdict' && feedback === 'correct' && chosenValue !== null) {
			result = 'correct';
			choice = `Raced ${chosenValue} ✓`;
		} else if (phase === 'verdict' && feedback === 'wrong' && chosenValue !== null) {
			result = 'wrong';
			choice = `Raced ${chosenValue} · not ${current.ask}`;
		}
		const progress = done ? '—' : result === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: `${Math.min(board + 1, TOTAL_DEMO_BOARDS)} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.left} ? ${current.right}`,
			progress,
			choice,
			result,
			misses
		};
	});

	function goNote(): { key: string; text: string } {
		if (phase === 'racing') return { key: 'racing', text: 'Racing…' };
		if (phase === 'verdict') {
			return {
				key: 'verdict',
				text: feedback === 'correct' ? 'Finished — you got it!' : 'Finished — try again!'
			};
		}
		if (selected === null) return { key: 'empty', text: 'Tap a snail, then press GO!' };
		return { key: 'ready', text: 'Ready — press GO!' };
	}
	const goState = $derived(goNote());
</script>

{#snippet snail(p: string, value: number)}
	<span class="{p}-bob">
		<span class="{p}-trail" aria-hidden="true"></span>
		<span class="{p}-body" aria-hidden="true">
			<span class="{p}-foot"></span>
			<span class="{p}-head">
				<span class="{p}-stalk s1"><i class="{p}-eye"></i></span>
				<span class="{p}-stalk s2"><i class="{p}-eye"></i></span>
				<span class="{p}-smile"></span>
			</span>
		</span>
		<span class="{p}-shell" aria-hidden="true">
			<span class="{p}-swirl"></span>
			<span class="{p}-plate">
				<span class="{p}-plate-tag">SPEED</span>
				<span class="{p}-plate-num" class:two={value > 9}>{value}</span>
				<span class="{p}-gauge"><i></i><i></i><i></i></span>
			</span>
		</span>
	</span>
{/snippet}

{#snippet burst(p: string)}
	<span class="cmp-burst {p}-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="cmp-spark {p}-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet snailButton(p: string, side: PrototypeSide, value: number)}
	<button
		class="{p}-snail {side}"
		class:behind={side !== biggerSide}
		class:chosen={selected === side}
		class:racing={phase === 'racing'}
		class:travel={travelling}
		class:finished={finished[side]}
		class:winner={winnerShown === side}
		class:good={feedback === 'correct' && selected === side}
		class:wrong={feedback === 'wrong' && selected === side}
		data-side={side}
		data-value={value}
		data-speed={value}
		data-plate={`SPEED ${value}`}
		data-chosen={selected === side ? 'true' : 'false'}
		data-winner={winnerShown === side ? 'true' : 'false'}
		data-finished={finished[side] ? 'true' : 'false'}
		style={`--travel-ms:${side === biggerSide ? race.fastMs : race.slowMs}ms;`}
		type="button"
		disabled={phase !== 'pick'}
		aria-pressed={selected === side}
		aria-label={`Snail speed ${value}`}
		onclick={() => pickSnail(side)}
	>
		<span class="{p}-tag" aria-hidden="true">
			{iteration === 'C' && phase === 'pick' ? 'Selected' : 'Your pick'}
		</span>
		{@render snail(p, value)}
		{#if feedback === 'correct' && selected === side}
			{@render burst(p)}
		{/if}
		{#if p === 'sw' && feedback !== null && selected === side}
			<span class="sw-mark {feedback}" aria-hidden="true">
				{feedback === 'correct' ? '✓' : '✗'}
			</span>
		{/if}
	</button>
{/snippet}

{#snippet pipsBlock(p: string)}
	<div class="cmp-pips {p}-pips" aria-hidden="true">
		{#each pips as filled, index (index)}
			<span class="cmp-pip {p}-pip" class:full={filled}></span>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Compare numbers redesign round 2 (snail speed-race iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Compare numbers — snail speed-race iterations</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>numberCard</code>; prompt composed from <code>cmp_prompt_lead</code> +
			<code>cmp_prompt_bigger</code>/<code>cmp_prompt_smaller</code> + <code>cmp_prompt_tail</code>
			( <strong class="proto-prompt" data-prompt="bigger">“{promptBigger}”</strong> /
			<strong class="proto-prompt" data-prompt="smaller">“{promptSmaller}”</strong> ) with hints
			<code>cmp_hint_bigger</code> (
			<strong class="proto-hint" data-hint="bigger">“{hintBigger}”</strong> ) and
			<code>cmp_hint_smaller</code> (
			<strong class="proto-hint" data-hint="smaller">“{hintSmaller}”</strong> ). Round 1 prototyped
			three mechanics — A Bunny's see-saw meadow, B Hungry crocodile river and C Snail garden race —
			and the user picked <strong>C Snail garden race</strong>. The direction for this iteration:
			<em>
				“make the 2 snail race with the speed written on them, when race is over, then show which is
				correct and which is wrong.”
			</em>
			So in every iteration below the two numbers <strong>are</strong> the snails' speeds: a honey
			<strong>SPEED n</strong> plate sits on each shell with a big numeral and small speedometer
			bars. Flow per board: show the localized prompt → the child <strong>taps one snail</strong>
			(their pick; no right or wrong is shown yet) → the two snails <strong>race</strong> along two
			lanes while the bigger number genuinely runs faster (the bigger speed finishes in 1300 ms; the
			smaller speed takes 1300 ms × bigger ÷ smaller, capped at 2800 ms, so 2 vs 4 is a clear win,
			14 vs 18 a solid win and 63 vs 58 a narrow win) → <strong>only after the race is over</strong>
			does the verdict appear. If the pick answers the ask, the chosen snail greens, bursts 6 sparks and
			the helper says “Yes! 18 is bigger than 14.” with a 1040 ms hold before the honey pip fills; if
			not, the chosen snail corals and wobbles, the helper explains the race (e.g. “18 raced faster —
			18 is bigger than 14. Try again!”), localized <code>tryAgain</code> shows and after a 900 ms
			lock the race resets to the start line (same board, misses counted). When
			<em>smaller</em>
			is asked and the child correctly picks the smaller snail, the bigger snail still wins the race —
			the chosen slower snail is the right answer (it greens) while the race shows which number is bigger,
			and the helper and scoreboard say so out loud. The three iterations:
			<strong>A Garden derby</strong> — a sunny garden racetrack (sky, pulsing sun, 2 drifting
			clouds, hills, grass, flowers, butterflies, start posts, checkered finish flags); tap a snail
			to pick it, three overhead start lamps light honey, honey, green, the snails race and a ribbon
			badge (green ✓ on a right pick, coral ✗ on a wrong one) pops at the chosen snail.
			<strong>B Moonlit lantern race</strong> — a twilight meadow (deep indigo-violet sky, 10
			twinkling stars, glowing crescent moon, hills, dark grass, a sagging string of 5 hanging
			lanterns, fireflies, glowing lane borders); the honey speed plates glow, racers trail soft
			light streaks, the winner crosses under a glowing lantern arch and fireflies gather on a
			correct pick.
			<strong>C Snail Speedway stadium</strong> — a toy stadium (stands with bunting and 28 crowd
			dots, two floodlights with beams, a big honey scoreboard showing each lane's SPEED, start gate
			lamps that flip red→green, a checkered finish arch); two-step: tap a snail to select it (tap
			the other one to change your mind), press the big honey <strong>GO!</strong> button (disabled
			until a snail is selected) and when the race ends the scoreboard flips over to the verdict
			panel (“✓ Yes! 4 is bigger than 2.” / “✗ Try again! 4 raced faster — 4 is bigger than 2.”).
			Four demo boards in every iteration mirror the level ladder (levels 1, 4, 7, 10): Board 1
			Level 1 / ask bigger / 2 vs 4 → 4; Board 2 Level 4 / ask smaller / 7 vs 5 → 5; Board 3 Level 7
			/ ask bigger / 14 vs 18 → 18; Board 4 Level 10 / ask smaller / 63 vs 58 → 58. The 4th-board
			win shows three stars, realistic apple + watermelon art in a dashed wooden frame, Confetti and
			Play again. Shared art only: the 10 approved shared realistic <code>fruit.*</code> stickers (tray
			+ win art) — no new stickers, art keys or messages; prototype helper and banner copy is plain English
			by design. Reduced motion skips the animated race (snails settle at the finish in a 120 ms static
			phase, ambient motion off, sparks hidden, Confetti skipped) while still enforcing the 900 ms wrong
			lock and the 1040 ms correct hold.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Compare numbers round 2 iterations">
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
				<div class="proto-done" data-iteration={iteration}>
					<Confetti />
					<div class="cmp-win-art {prefix}-win-art" aria-hidden="true">
						<span class="cmp-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="cmp-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="cmp-win-stars {prefix}-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.cmp_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="cmp-ask" data-ask={current.ask}>{promptText}</p>
				<p
					class="cmp-helper {prefix}-helper"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
				>
					{helper}
				</p>
				{@render pipsBlock(prefix)}

				{#if iteration === 'A'}
					<!-- ── A — Garden derby (gd-) ─────────────────────────────── -->
					<div
						class="cmp-stage gd-stage"
						class:reduced
						data-iteration="A"
						data-board={board + 1}
						data-phase={phase}
						data-selected={selected ?? 'none'}
						data-winner={winnerShown ?? ''}
						data-feedback={feedback ?? ''}
						data-fast-ms={race.fastMs}
						data-slow-ms={race.slowMs}
						data-lights-ms={race.lightsMs}
						data-settle-ms={race.settleMs}
						data-reduced={reduced ? 'true' : 'false'}
						data-answer-side={answerSide}
						data-bigger-side={biggerSide}
					>
						<span class="gd-sky" aria-hidden="true"></span>
						<span class="gd-grass" aria-hidden="true"></span>
						<span class="gd-hill back" aria-hidden="true"></span>
						<span class="gd-hill front" aria-hidden="true"></span>
						<span class="gd-sun" aria-hidden="true"></span>
						<span class="gd-cloud c1" aria-hidden="true"></span>
						<span class="gd-cloud c2" aria-hidden="true"></span>
						<span class="gd-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="gd-flower f{i + 1}"></i>{/each}
						</span>
						<span class="gd-butterflies" aria-hidden="true">
							{#each BUTTERFLIES as i (i)}<i class="gd-butterfly b{i + 1}"></i>{/each}
						</span>
						<span class="gd-gantry" aria-hidden="true"></span>
						<span
							class="gd-lamps"
							class:lit-1={lampsLit >= 1}
							class:lit-2={lampsLit >= 2}
							class:lit-3={lampsLit >= 3}
							data-lamps={lampsLit}
							aria-hidden="true"
						>
							<i class="gd-lamp l1"></i><i class="gd-lamp l2"></i><i class="gd-lamp l3"></i>
						</span>
						{#key board}
							<div class="gd-lanes">
								{#each PROTOTYPE_SIDES as side (side)}
									{@const value = side === 'left' ? current.left : current.right}
									<div class="gd-lane {side}" data-lane={side}>
										<span class="gd-start" aria-hidden="true"></span>
										<span class="gd-finish" aria-hidden="true">
											<i class="gd-finish-check"></i>
											<i class="gd-finish-pole"></i>
											<i class="gd-finish-flag"></i>
											<i class="gd-finish-flower"></i>
										</span>
										{@render snailButton('gd', side, value)}
										{#if verdict !== null && feedback !== null && selected === side}
											<span class="gd-verdict {feedback}" data-verdict={feedback}>
												<b aria-hidden="true">{feedback === 'correct' ? '✓' : '✗'}</b>
												<span>{verdict.badge}</span>
											</span>
										{/if}
									</div>
								{/each}
							</div>
						{/key}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Moonlit lantern race (ml-) ─────────────────────── -->
					<div
						class="cmp-stage ml-stage"
						class:reduced
						data-iteration="B"
						data-board={board + 1}
						data-phase={phase}
						data-selected={selected ?? 'none'}
						data-winner={winnerShown ?? ''}
						data-feedback={feedback ?? ''}
						data-fast-ms={race.fastMs}
						data-slow-ms={race.slowMs}
						data-lights-ms={race.lightsMs}
						data-settle-ms={race.settleMs}
						data-reduced={reduced ? 'true' : 'false'}
						data-answer-side={answerSide}
						data-bigger-side={biggerSide}
					>
						<span class="ml-sky" aria-hidden="true"></span>
						<span class="ml-stars" aria-hidden="true">
							{#each STARS as star, i (i)}
								<i
									class="ml-star"
									style={`--x:${star.x}; --y:${star.y}; --sz:${star.s}; --d:${star.d}ms;`}
								></i>
							{/each}
						</span>
						<span class="ml-moon" aria-hidden="true"></span>
						<span class="ml-grass" aria-hidden="true"></span>
						<span class="ml-hill back" aria-hidden="true"></span>
						<span class="ml-hill front" aria-hidden="true"></span>
						<span class="ml-string" aria-hidden="true"></span>
						<span class="ml-lanterns" aria-hidden="true">
							{#each LANTERNS as i (i)}<i class="ml-lantern l{i + 1}"></i>{/each}
						</span>
						<span class="ml-flies" aria-hidden="true">
							{#each FLIES as fly, i (i)}
								<i class="ml-fly" style={`--x:${fly.x}; --y:${fly.y}; --d:${fly.d}ms`}></i>
							{/each}
						</span>
						{#key board}
							<div class="ml-lanes">
								{#each PROTOTYPE_SIDES as side (side)}
									{@const value = side === 'left' ? current.left : current.right}
									<div class="ml-lane {side}" data-lane={side}>
										<span class="ml-start" aria-hidden="true"></span>
										<span class="ml-finish" aria-hidden="true"></span>
										{@render snailButton('ml', side, value)}
										{#if feedback === 'correct' && selected === side}
											<span class="ml-gather" aria-hidden="true">
												<i></i><i></i><i></i><i></i>
											</span>
										{/if}
										{#if verdict !== null && feedback !== null && selected === side}
											<span class="ml-verdict {feedback}" data-verdict={feedback}>
												<b aria-hidden="true">{feedback === 'correct' ? '✓' : '✗'}</b>
												<span>{verdict.badge}</span>
											</span>
										{/if}
									</div>
								{/each}
								<span class="ml-arch" aria-hidden="true">
									<i class="ml-arch-post p1"></i>
									<i class="ml-arch-post p2"></i>
									<i class="ml-arch-beam"></i>
									{#each ARCH_LANTERNS as i (i)}
										<i class="ml-lantern arch l{i + 1}"></i>
									{/each}
								</span>
							</div>
						{/key}
					</div>
				{:else}
					<!-- ── C — Snail Speedway stadium (sw-) ───────────────────── -->
					<div
						class="cmp-stage sw-stage"
						class:reduced
						data-iteration="C"
						data-board={board + 1}
						data-phase={phase}
						data-selected={selected ?? 'none'}
						data-winner={winnerShown ?? ''}
						data-feedback={feedback ?? ''}
						data-fast-ms={race.fastMs}
						data-slow-ms={race.slowMs}
						data-lights-ms={race.lightsMs}
						data-settle-ms={race.settleMs}
						data-reduced={reduced ? 'true' : 'false'}
						data-answer-side={answerSide}
						data-bigger-side={biggerSide}
					>
						<span class="sw-sky" aria-hidden="true"></span>
						<span class="sw-stands" aria-hidden="true">
							<i class="sw-stand-rows"></i>
						</span>
						<span class="sw-flood left" aria-hidden="true">
							<i class="sw-flood-pole"></i>
							<i class="sw-flood-beam"></i>
							<i class="sw-flood-head"></i>
						</span>
						<span class="sw-flood right" aria-hidden="true">
							<i class="sw-flood-pole"></i>
							<i class="sw-flood-beam"></i>
							<i class="sw-flood-head"></i>
						</span>
						<span class="sw-bunting" aria-hidden="true">
							{#each BUNTING as i (i)}
								<i class="sw-tri" style={`--c:${BUNTING_COLORS[i % BUNTING_COLORS.length]}`}></i>
							{/each}
						</span>
						<span class="sw-crowd" class:cheer={phase !== 'pick'} aria-hidden="true">
							{#each CROWD as i (i)}<i class="sw-fan"></i>{/each}
						</span>
						<div
							class="sw-scoreboard"
							class:flipped={phase === 'verdict'}
							class:good={phase === 'verdict' && feedback === 'correct'}
							class:wrong={phase === 'verdict' && feedback === 'wrong'}
							data-flipped={phase === 'verdict' ? 'true' : 'false'}
							role="status"
							aria-live="polite"
						>
							<span class="sw-bulbs" aria-hidden="true">
								{#each BULBS as i (i)}<i class="sw-bulb"></i>{/each}
							</span>
							<div class="sw-board-face sw-board-front" aria-hidden={phase === 'verdict'}>
								<span class="sw-score-lane left" data-score-side="left">
									<i class="sw-score-dot left" aria-hidden="true"></i>
									<small>SPEED</small><b>{current.left}</b>
								</span>
								<span class="sw-score-vs" aria-hidden="true">VS</span>
								<span class="sw-score-lane right" data-score-side="right">
									<i class="sw-score-dot right" aria-hidden="true"></i>
									<small>SPEED</small><b>{current.right}</b>
								</span>
							</div>
							<div
								class="sw-board-face sw-board-verdict {feedback ?? ''}"
								aria-hidden={phase !== 'verdict'}
							>
								{#if verdict !== null && feedback !== null && phase === 'verdict'}
									<span class="sw-verdict-icon {feedback}" aria-hidden="true">
										{feedback === 'correct' ? '✓' : '✗'}
									</span>
									<span class="sw-verdict-copy">
										<strong class="sw-board-primary">{verdict.boardPrimary}</strong>
										{#if verdict.boardNote}
											<small class="sw-board-note">{verdict.boardNote}</small>
										{/if}
									</span>
								{/if}
							</div>
						</div>
						{#key board}
							<div class="sw-lanes">
								{#each PROTOTYPE_SIDES as side (side)}
									{@const value = side === 'left' ? current.left : current.right}
									<div class="sw-lane {side}" data-lane={side}>
										<span class="sw-gate" aria-hidden="true">
											<i class="sw-lamp red" class:on={phase === 'pick'}></i>
											<i class="sw-lamp green" class:on={phase !== 'pick'}></i>
										</span>
										<span class="sw-finish-strip" aria-hidden="true"></span>
										{@render snailButton('sw', side, value)}
									</div>
								{/each}
								<span class="sw-arch" aria-hidden="true">
									<i class="sw-arch-post left"></i>
									<i class="sw-arch-post right"></i>
									<i class="sw-arch-beam"></i>
									<i class="sw-arch-flag left"></i>
									<i class="sw-arch-flag right"></i>
								</span>
							</div>
						{/key}
					</div>
					<div class="sw-go-row">
						<button
							class="sw-go"
							type="button"
							disabled={phase !== 'pick' || selected === null}
							aria-label="GO! Start the race"
							onclick={pressGo}
						>
							<span class="sw-go-label">GO!</span>
						</button>
						<span class="sw-go-note {goState.key}" data-go-note={goState.key}>{goState.text}</span>
					</div>
				{/if}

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
					<dt>Iteration</dt>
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
					<dt>Raced</dt>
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

	<section class="proto-tray" aria-label="Fruits in Compare numbers">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in the tray and on the win card — no
				new stickers, art keys or messages in this round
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

	.proto-banner em {
		color: #6b4218;
		font-weight: 700;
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
		padding: 1.05rem 1.15rem 0.9rem;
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
		margin: 0.2rem 0 0.15rem;
		text-align: center;
		font-size: 1.7rem;
	}

	.proto-sub {
		margin: 0 auto 0.4rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.38;
	}

	.cmp-ask {
		margin: 0 auto 0.4rem;
		text-align: center;
		font-size: 1.3rem;
		font-weight: 800;
		line-height: 1.25;
		color: #6b4218;
	}

	.cmp-helper {
		box-sizing: border-box;
		display: block;
		max-width: 38rem;
		min-height: 2.7rem;
		margin: 0 auto 0.3rem;
		padding: 0.36rem 0.8rem;
		text-align: center;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		font-weight: 700;
		font-size: 0.86rem;
		line-height: 1.35;
	}

	.cmp-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.cmp-helper.retry {
		background: #fdeeec;
		color: #9a3b36;
	}

	.cmp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.5rem;
		min-height: 1.2rem;
	}

	.cmp-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ecd9bd;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.cmp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.5rem 0 0.1rem;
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

	/* ── Shared stage, snails, sparks ─────────────────────────────────────── */
	.cmp-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		background: #ffffff;
		user-select: none;
		-webkit-user-select: none;
	}

	.gd-snail,
	.ml-snail,
	.sw-snail {
		position: absolute;
		left: var(--start-x);
		bottom: var(--snail-bottom);
		width: var(--snail-w);
		height: var(--snail-h);
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: inherit;
		cursor: pointer;
		z-index: 4;
		transform: translateX(0);
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		--finish-x: calc(100cqw - var(--start-x) - var(--snail-w) - var(--finish-pad));
		--travel-ms: 1300ms;
	}

	.gd-snail:disabled,
	.ml-snail:disabled,
	.sw-snail:disabled {
		cursor: default;
	}

	.gd-snail.travel,
	.ml-snail.travel,
	.sw-snail.travel {
		transform: translateX(var(--finish-x));
		transition: transform var(--travel-ms) linear;
		z-index: 6;
	}

	.gd-stage.reduced .gd-snail.travel,
	.ml-stage.reduced .ml-snail.travel,
	.sw-stage.reduced .sw-snail.travel {
		transition: none !important;
	}

	.gd-stage.reduced .gd-snail.travel.behind,
	.ml-stage.reduced .ml-snail.travel.behind,
	.sw-stage.reduced .sw-snail.travel.behind {
		transform: translateX(calc(var(--finish-x) * 0.8));
	}

	.gd-snail:focus-visible,
	.ml-snail:focus-visible,
	.sw-snail:focus-visible {
		outline: 4px solid var(--ring);
		outline-offset: 4px;
		border-radius: 1.2rem;
	}

	.gd-bob,
	.ml-bob,
	.sw-bob {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		animation: cmp-snail-bob 2.6s ease-in-out infinite;
	}

	.gd-lane.right .gd-bob,
	.ml-lane.right .ml-bob,
	.sw-lane.right .sw-bob {
		animation-delay: -1.2s;
	}

	.gd-snail.travel:not(.finished) .gd-bob,
	.ml-snail.travel:not(.finished) .ml-bob,
	.sw-snail.travel:not(.finished) .sw-bob {
		animation: cmp-race-bob 280ms ease-in-out infinite alternate;
	}

	.gd-snail.good .gd-bob,
	.ml-snail.good .ml-bob,
	.sw-snail.good .sw-bob {
		animation: cmp-good-hop 560ms ease-in-out 1 both;
	}

	.gd-snail.wrong .gd-bob,
	.ml-snail.wrong .ml-bob,
	.sw-snail.wrong .sw-bob {
		animation: cmp-shake 420ms ease-in-out 2 both;
	}

	.gd-trail,
	.sw-trail {
		display: none;
	}

	.ml-trail {
		display: block;
		position: absolute;
		left: -2.9rem;
		top: 1.85rem;
		width: 4rem;
		height: 1.25rem;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(255, 214, 120, 0) 0%,
			rgba(255, 214, 120, 0.5) 55%,
			rgba(255, 238, 186, 0.9) 100%
		);
		filter: blur(0.16rem);
		opacity: 0;
		transition: opacity 160ms ease;
		pointer-events: none;
		z-index: 0;
	}

	.ml-snail.racing.travel:not(.finished) .ml-trail {
		opacity: 0.9;
	}

	.gd-body,
	.ml-body,
	.sw-body {
		position: absolute;
		inset: 0;
		display: block;
		pointer-events: none;
	}

	.gd-foot,
	.ml-foot,
	.sw-foot {
		position: absolute;
		left: 0.05rem;
		right: 0.1rem;
		bottom: 0.1rem;
		height: 1.5rem;
		border-radius: 999px;
		border: 3px solid var(--snail-line);
		background: var(--snail-skin);
		box-shadow: 0 0.16rem 0 rgba(40, 30, 20, 0.18);
		z-index: 1;
	}

	.gd-head,
	.ml-head,
	.sw-head {
		position: absolute;
		right: 0.12rem;
		bottom: 0.85rem;
		width: 2.25rem;
		height: 2.2rem;
		border-radius: 48% 52% 46% 54%;
		border: 3px solid var(--snail-line);
		background: var(--snail-skin);
		z-index: 2;
	}

	.gd-stalk,
	.ml-stalk,
	.sw-stalk {
		position: absolute;
		bottom: calc(100% - 0.32rem);
		width: 0.26rem;
		height: 1.02rem;
		border-radius: 999px;
		background: var(--snail-line);
		transform-origin: 50% 100%;
	}

	.gd-stalk.s1,
	.ml-stalk.s1,
	.sw-stalk.s1 {
		right: 0.9rem;
		transform: rotate(-12deg);
	}

	.gd-stalk.s2,
	.ml-stalk.s2,
	.sw-stalk.s2 {
		right: 0.22rem;
		transform: rotate(12deg);
	}

	.gd-eye,
	.ml-eye,
	.sw-eye {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.58rem;
		height: 0.58rem;
		margin-left: -0.29rem;
		border-radius: 50%;
		border: 2.5px solid #3b2a3f;
		background: #fffdf7;
	}

	.gd-eye::after,
	.ml-eye::after,
	.sw-eye::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.24rem;
		margin: -0.12rem 0 0 -0.1rem;
		border-radius: 50%;
		background: #3b2a3f;
	}

	.gd-smile,
	.ml-smile,
	.sw-smile {
		position: absolute;
		right: 0.22rem;
		bottom: 0.52rem;
		width: 0.7rem;
		height: 0.38rem;
		border-bottom: 2.5px solid #3b2a3f;
		border-radius: 0 0 50% 50%;
	}

	.gd-smile::before,
	.ml-smile::before,
	.sw-smile::before {
		content: '';
		position: absolute;
		left: -0.32rem;
		top: 0.02rem;
		width: 0.32rem;
		height: 0.2rem;
		border-radius: 50%;
		background: var(--blush);
	}

	.gd-shell,
	.ml-shell,
	.sw-shell {
		position: absolute;
		left: 0.42rem;
		bottom: 1.15rem;
		width: 4.55rem;
		height: 4.55rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 4px solid var(--shell-line);
		background: var(--shell-bg);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 20, 10, 0.2),
			0 0.25rem 0.45rem rgba(30, 20, 10, 0.28);
		z-index: 3;
		transition: filter 160ms ease;
	}

	.gd-swirl,
	.ml-swirl,
	.sw-swirl {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		border: 3px dashed var(--swirl);
		pointer-events: none;
	}

	.gd-plate,
	.ml-plate,
	.sw-plate {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		width: 3.9rem;
		padding: 0.2rem 0.14rem 0.22rem;
		border-radius: 0.72rem;
		border: 2.5px solid var(--plate-line);
		background: var(--plate-bg);
		box-shadow:
			0 0.14rem 0 rgba(70, 40, 10, 0.3),
			inset 0 1px 0 rgba(255, 255, 255, 0.7);
		transform: rotate(-3deg);
	}

	.gd-plate-tag,
	.ml-plate-tag,
	.sw-plate-tag {
		font-size: 0.46rem;
		font-weight: 900;
		letter-spacing: 0.1em;
		line-height: 1;
		color: var(--plate-tag);
		text-transform: uppercase;
	}

	.gd-plate-num,
	.ml-plate-num,
	.sw-plate-num {
		font-size: 2.05rem;
		font-weight: 900;
		line-height: 1.02;
		letter-spacing: -0.03em;
		color: var(--plate-num);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.5);
	}

	.gd-plate-num.two,
	.ml-plate-num.two,
	.sw-plate-num.two {
		font-size: 1.66rem;
		letter-spacing: -0.05em;
	}

	.gd-gauge,
	.ml-gauge,
	.sw-gauge {
		display: flex;
		align-items: flex-end;
		gap: 0.12rem;
		height: 0.26rem;
		margin-top: 0.08rem;
	}

	.gd-gauge i,
	.ml-gauge i,
	.sw-gauge i {
		display: block;
		width: 0.3rem;
		border-radius: 999px;
		background: var(--gauge);
	}

	.gd-gauge i:nth-child(1),
	.ml-gauge i:nth-child(1),
	.sw-gauge i:nth-child(1) {
		height: 0.12rem;
		opacity: 0.65;
	}

	.gd-gauge i:nth-child(2),
	.ml-gauge i:nth-child(2),
	.sw-gauge i:nth-child(2) {
		height: 0.19rem;
		opacity: 0.82;
	}

	.gd-gauge i:nth-child(3),
	.ml-gauge i:nth-child(3),
	.sw-gauge i:nth-child(3) {
		height: 0.26rem;
	}

	.gd-tag,
	.ml-tag,
	.sw-tag {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		transform: translate(-50%, 0.3rem) scale(0.85);
		z-index: 7;
		padding: 0.1rem 0.48rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.6rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1.2;
		white-space: nowrap;
		box-shadow:
			0 0.12rem 0 #b97614,
			0 0.2rem 0.4rem rgba(80, 50, 10, 0.25);
		opacity: 0;
		pointer-events: none;
	}

	.gd-snail.chosen .gd-tag,
	.ml-snail.chosen .ml-tag,
	.sw-snail.chosen .sw-tag {
		opacity: 1;
		transform: translate(-50%, 0) scale(1);
	}

	.cmp-stage[data-phase='verdict'] .gd-tag,
	.cmp-stage[data-phase='verdict'] .ml-tag,
	.cmp-stage[data-phase='verdict'] .sw-tag {
		opacity: 0;
	}

	.gd-snail:not(:disabled):hover .gd-shell,
	.ml-snail:not(:disabled):hover .ml-shell,
	.sw-snail:not(:disabled):hover .sw-shell {
		filter: brightness(1.08);
	}

	/* Chosen honey glow (state shadows below win when the verdict lands). */
	.gd-snail.chosen .gd-shell,
	.ml-snail.chosen .ml-shell,
	.sw-snail.chosen .sw-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 20, 10, 0.2),
			0 0 0 4px rgba(245, 166, 35, 0.62),
			0 0 1rem rgba(245, 166, 35, 0.55),
			0 0.25rem 0.45rem rgba(30, 20, 10, 0.25);
	}

	/* Good (right pick): the chosen snail and its speed plate green. */
	.gd-snail.good,
	.ml-snail.good,
	.sw-snail.good {
		--snail-line: #5f9f58;
		--snail-skin: linear-gradient(180deg, #eefae4, #c8e9b8);
		--shell-line: #4f9f4a;
		--shell-bg: radial-gradient(circle at 35% 30%, #f2fbe9 0%, #bde6a9 55%, #8bcb7e 100%);
		--swirl: rgba(47, 107, 52, 0.45);
		--plate-bg: linear-gradient(180deg, #f4fded, #c9ecb8);
		--plate-line: #4f9f4a;
		--plate-tag: #2f6b34;
		--plate-num: #23592a;
		--gauge: #3f8f42;
	}

	.gd-stage .gd-snail.good .gd-shell,
	.ml-stage .ml-snail.good .ml-shell,
	.sw-stage .sw-snail.good .sw-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(63, 140, 70, 0.2),
			0 0 0 5px rgba(111, 191, 115, 0.5),
			0 0 1.5rem rgba(111, 191, 115, 0.72),
			0 0.25rem 0.45rem rgba(40, 60, 30, 0.22);
	}

	.gd-stage .gd-snail.good .gd-plate,
	.ml-stage .ml-snail.good .ml-plate,
	.sw-stage .sw-snail.good .sw-plate {
		box-shadow:
			0 0 0.95rem rgba(111, 191, 115, 0.65),
			0 0.14rem 0 rgba(40, 90, 45, 0.3);
	}

	/* Wrong (wrong pick): the chosen snail and its speed plate coral. */
	.gd-snail.wrong,
	.ml-snail.wrong,
	.sw-snail.wrong {
		--snail-line: #cf5a52;
		--snail-skin: linear-gradient(180deg, #fff0ec, #f7c7c0);
		--shell-line: #c9453e;
		--shell-bg: radial-gradient(circle at 35% 30%, #fff0ec 0%, #f7b6ad 55%, #e78c82 100%);
		--swirl: rgba(160, 55, 48, 0.45);
		--plate-bg: linear-gradient(180deg, #fff3ef, #f9c9c1);
		--plate-line: #d9534f;
		--plate-tag: #a3352f;
		--plate-num: #8c2a25;
		--gauge: #d9534f;
	}

	.gd-stage .gd-snail.wrong .gd-shell,
	.ml-stage .ml-snail.wrong .ml-shell,
	.sw-stage .sw-snail.wrong .sw-shell {
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(160, 60, 50, 0.2),
			0 0 0 5px rgba(228, 87, 79, 0.42),
			0 0 1.2rem rgba(228, 87, 79, 0.55),
			0 0.25rem 0.45rem rgba(60, 30, 25, 0.22);
	}

	.gd-stage .gd-snail.wrong .gd-plate,
	.ml-stage .ml-snail.wrong .ml-plate,
	.sw-stage .sw-snail.wrong .sw-plate {
		box-shadow:
			0 0 0.8rem rgba(228, 87, 79, 0.5),
			0 0.14rem 0 rgba(120, 45, 40, 0.3);
	}

	/* ── Shared sparks ────────────────────────────────────────────────────── */
	.cmp-burst {
		position: absolute;
		left: 42%;
		top: 40%;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.cmp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: cmp-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes cmp-spark-burst {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(var(--rot, 0deg));
		}
		14% {
			opacity: 1;
		}
		70% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1.05) rotate(var(--rot, 0deg));
		}
	}

	@keyframes cmp-snail-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-1deg);
		}
		50% {
			transform: translateY(-0.14rem) rotate(1deg);
		}
	}

	@keyframes cmp-race-bob {
		from {
			transform: translateY(0) rotate(-1.6deg);
		}
		to {
			transform: translateY(-0.13rem) rotate(1.6deg);
		}
	}

	@keyframes cmp-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.6rem) scale(1.06);
		}
		62% {
			transform: translateY(0.08rem) scale(0.97);
		}
		82% {
			transform: translateY(-0.22rem) scale(1.02);
		}
	}

	@keyframes cmp-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-4deg);
		}
		45% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		70% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		88% {
			transform: translateX(0.12rem) rotate(1deg);
		}
	}

	@keyframes cmp-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	@keyframes cmp-badge-pop {
		0% {
			opacity: 0;
			transform: scale(0.5) translateY(0.4rem) rotate(-4deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0) rotate(0deg);
		}
	}

	/* ── A — Garden derby (gd-) ───────────────────────────────────────────── */
	.gd-stage {
		height: 25rem;
		--ring: #3d7fb5;
		--blush: #f4a3a3;
		--snail-line: #5d8f47;
		--snail-skin: linear-gradient(180deg, #dcf2c8 0%, #b7de9c 100%);
		--shell-line: #a8621c;
		--shell-bg: radial-gradient(circle at 35% 30%, #ffe7a8 0%, #f8bd50 55%, #e2912b 100%);
		--swirl: rgba(138, 78, 22, 0.5);
		--plate-bg: linear-gradient(180deg, #fffaf0 0%, #ffeac6 100%);
		--plate-line: #c98a2b;
		--plate-tag: #a8621c;
		--plate-num: #5a3412;
		--gauge: #d99427;
		background: linear-gradient(180deg, #bfe4fb 0%, #e6f5ff 34%, #cdecc0 34%, #9cd486 100%);
	}

	.gd-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 34%;
		background: linear-gradient(180deg, #b4dffb 0%, #dff2ff 62%, #fff6df 100%);
	}

	.gd-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 25%;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.5rem,
				rgba(255, 255, 255, 0.08) 1.5rem 1.62rem
			),
			linear-gradient(180deg, #a9da8f 0%, #86c76f 45%, #69b158 100%);
		z-index: 0;
	}

	.gd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.gd-hill.back {
		left: -8%;
		width: 62%;
		height: 4.6rem;
		top: 3.3rem;
		background: linear-gradient(180deg, #b9e2a0, #8fcb7c);
	}

	.gd-hill.front {
		right: -10%;
		width: 66%;
		height: 4rem;
		top: 4.3rem;
		background: linear-gradient(180deg, #a6d88c, #7fc06c);
	}

	.gd-sun {
		position: absolute;
		top: 2.35rem;
		right: 1.2rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 130, 0.32),
			0 0 1.6rem rgba(255, 208, 90, 0.6);
		z-index: 2;
		animation: gd-sun-pulse 3.4s ease-in-out infinite;
	}

	@keyframes gd-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 224, 130, 0.32),
				0 0 1.6rem rgba(255, 208, 90, 0.6);
		}
		50% {
			transform: scale(1.07);
			box-shadow:
				0 0 0 0.78rem rgba(255, 224, 130, 0.42),
				0 0 2.2rem rgba(255, 208, 90, 0.8);
		}
	}

	.gd-cloud {
		position: absolute;
		width: 4.6rem;
		height: 1.45rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 2;
		animation: cmp-cloud-drift 9.5s ease-in-out infinite alternate;
	}

	.gd-cloud::before,
	.gd-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.gd-cloud::before {
		left: 0.68rem;
		top: -0.5rem;
		width: 1.85rem;
		height: 1.85rem;
	}

	.gd-cloud::after {
		left: 2.1rem;
		top: -0.78rem;
		width: 2.25rem;
		height: 2.25rem;
	}

	.gd-cloud.c1 {
		left: 5%;
		top: 3.15rem;
	}

	.gd-cloud.c2 {
		right: 25%;
		top: 4.05rem;
		width: 3.5rem;
		height: 1.15rem;
		animation-duration: 11.5s;
		animation-delay: 0.7s;
	}

	.gd-cloud.c2::before {
		left: 0.48rem;
		top: -0.4rem;
		width: 1.4rem;
		height: 1.4rem;
	}

	.gd-cloud.c2::after {
		left: 1.7rem;
		top: -0.58rem;
		width: 1.65rem;
		height: 1.65rem;
	}

	.gd-flowers {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.gd-flower {
		position: absolute;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, var(--petal, #ffffff) 29% 100%);
		box-shadow:
			0 0 0 2px rgba(255, 255, 255, 0.35),
			0 0.15rem 0.25rem rgba(60, 60, 20, 0.25);
		animation: gd-sway 3.2s ease-in-out infinite alternate;
		transform-origin: 50% 100%;
	}

	.gd-flower.f1 {
		left: 2.2%;
		top: 5.5rem;
		--petal: #ffffff;
	}

	.gd-flower.f2 {
		left: 11%;
		top: 5.95rem;
		--petal: #ffd9e2;
		animation-delay: -0.8s;
	}

	.gd-flower.f3 {
		left: 44%;
		top: 6.02rem;
		--petal: #fff3b0;
		animation-delay: -1.5s;
	}

	.gd-flower.f4 {
		right: 31%;
		top: 5.7rem;
		--petal: #ffffff;
		animation-delay: -2.1s;
	}

	.gd-flower.f5 {
		right: 10.5%;
		top: 5.95rem;
		--petal: #ffd9e2;
		animation-delay: -0.4s;
	}

	.gd-flower.f6 {
		right: 2%;
		top: 5.5rem;
		--petal: #fff3b0;
		animation-delay: -1.2s;
	}

	@keyframes gd-sway {
		from {
			transform: rotate(-8deg);
		}
		to {
			transform: rotate(8deg);
		}
	}

	.gd-butterflies {
		position: absolute;
		inset: 0;
		z-index: 3;
		pointer-events: none;
	}

	.gd-butterfly {
		position: absolute;
		width: 1.05rem;
		height: 0.76rem;
		animation: gd-flutter 5.4s ease-in-out infinite;
	}

	.gd-butterfly::before,
	.gd-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.72rem;
		border-radius: 70% 70% 60% 60%;
		border: 1.5px solid #b97614;
		background: linear-gradient(180deg, #ffe27a, #ffb84d);
	}

	.gd-butterfly::before {
		left: 0;
		transform-origin: 100% 50%;
		transform: rotate(-18deg);
	}

	.gd-butterfly::after {
		right: 0;
		transform-origin: 0 50%;
		transform: rotate(18deg);
		border-color: #c65d7a;
		background: linear-gradient(180deg, #ffd0dc, #ff9fb6);
	}

	.gd-butterfly.b1 {
		left: 32%;
		top: 2.9rem;
	}

	.gd-butterfly.b2 {
		left: 56%;
		top: 2.35rem;
		animation-delay: -2.6s;
		animation-duration: 6.2s;
	}

	@keyframes gd-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(1.3rem, -0.5rem) rotate(7deg);
		}
		50% {
			transform: translate(2.1rem, 0.25rem) rotate(-4deg);
		}
		75% {
			transform: translate(0.8rem, 0.65rem) rotate(6deg);
		}
	}

	.gd-gantry {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: 0.55rem;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a35c, #b17733);
		box-shadow:
			0 0.15rem 0 #8e5a22,
			0 0.3rem 0.5rem rgba(90, 55, 20, 0.25);
		z-index: 4;
	}

	.gd-gantry::before,
	.gd-gantry::after {
		content: '';
		position: absolute;
		top: 0.2rem;
		width: 0.42rem;
		height: 0.78rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #9c6628;
	}

	.gd-gantry::before {
		left: 0.9rem;
	}

	.gd-gantry::after {
		right: 0.9rem;
	}

	.gd-lamps {
		position: absolute;
		left: 50%;
		top: 0.48rem;
		transform: translateX(-50%);
		z-index: 6;
		display: flex;
		gap: 0.42rem;
		padding: 0.3rem 0.55rem;
		border-radius: 999px;
		background: #3d2c2a;
		border: 2.5px solid #5f463a;
		box-shadow:
			0 0.25rem 0.5rem rgba(40, 25, 15, 0.3),
			inset 0 2px 3px rgba(255, 255, 255, 0.12);
	}

	.gd-lamp {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #6a5551;
		box-shadow: inset 0 2px 2px rgba(0, 0, 0, 0.35);
		transition:
			background 120ms ease,
			box-shadow 120ms ease;
	}

	.gd-lamp.l1,
	.gd-lamp.l2 {
		--lamp-on: radial-gradient(circle at 35% 32%, #fff6c8 0%, #ffd35e 48%, #f5a623 100%);
		--lamp-glow: 0 0 0.65rem 0.15rem rgba(255, 196, 70, 0.85);
	}

	.gd-lamp.l3 {
		--lamp-on: radial-gradient(circle at 35% 32%, #e9ffdc 0%, #7fdd76 48%, #3fae4a 100%);
		--lamp-glow: 0 0 0.7rem 0.18rem rgba(94, 220, 110, 0.9);
	}

	.gd-lamps.lit-1 .gd-lamp.l1,
	.gd-lamps.lit-2 .gd-lamp.l1,
	.gd-lamps.lit-2 .gd-lamp.l2,
	.gd-lamps.lit-3 .gd-lamp {
		background: var(--lamp-on);
		box-shadow: var(--lamp-glow);
	}

	.gd-lanes {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 6.4rem;
		bottom: 0.55rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 5;
	}

	.gd-lane {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		container-type: inline-size;
		border-radius: 1rem;
		border: 3px solid #d7a45c;
		background:
			repeating-linear-gradient(90deg, transparent 0 2rem, rgba(190, 128, 52, 0.14) 2rem 2.14rem),
			linear-gradient(180deg, #fbeccd 0%, #f0d59f 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55),
			inset 0 -0.3rem 0 rgba(160, 105, 40, 0.18),
			0 0.2rem 0.5rem rgba(70, 50, 20, 0.14);
		--snail-w: 7.4rem;
		--snail-h: 6.1rem;
		--start-x: 1.8rem;
		--snail-bottom: 0.28rem;
		--finish-pad: 2.6rem;
	}

	.gd-start {
		position: absolute;
		left: 0.5rem;
		top: 0.42rem;
		bottom: 0.42rem;
		width: 0.52rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(180deg, #4a342e 0 0.36rem, #fffdf7 0.36rem 0.72rem);
		box-shadow: 0 0 0 1.5px #c99555;
		z-index: 1;
	}

	.gd-finish {
		position: absolute;
		right: 0.5rem;
		top: 0.3rem;
		bottom: 0.3rem;
		width: 1.95rem;
		z-index: 1;
		pointer-events: none;
	}

	.gd-finish-check {
		position: absolute;
		right: 0.25rem;
		top: 0.2rem;
		bottom: 0.2rem;
		width: 0.62rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(#4a342e 0 25%, #fffdf7 0 50%) 0 0 / 0.62rem 0.62rem;
		box-shadow: 0 0 0 1.5px #c99555;
	}

	.gd-finish-pole {
		position: absolute;
		right: 1.05rem;
		top: -0.1rem;
		bottom: 0.35rem;
		width: 0.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #c98a2b, #8a531a);
	}

	.gd-finish-flag {
		position: absolute;
		right: 0.08rem;
		top: -0.08rem;
		width: 1.15rem;
		height: 0.8rem;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		filter: drop-shadow(0 1.5px 0 #8a531a);
	}

	.gd-finish-flower {
		position: absolute;
		right: 1.48rem;
		bottom: 0.12rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd34d 0 28%, #ffffff 29% 100%);
		box-shadow:
			0.6rem 0.08rem 0 -0.14rem #f7a8b8,
			-0.46rem 0.16rem 0 -0.18rem #fff3b0;
	}

	.gd-verdict {
		position: absolute;
		right: 2.2rem;
		top: 0.28rem;
		z-index: 8;
		display: inline-flex;
		align-items: center;
		gap: 0.32rem;
		padding: 0.18rem 0.72rem 0.18rem 0.28rem;
		border-radius: 999px;
		border: 2.5px solid #ffffff;
		background: linear-gradient(180deg, #56b25a, #3f8f42);
		color: #ffffff;
		font-weight: 900;
		font-size: 0.86rem;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.25rem 0.6rem rgba(40, 80, 40, 0.3),
			0.55rem 0.5rem 0 -0.2rem #2f7233,
			-0.55rem 0.5rem 0 -0.2rem #2f7233;
		animation: cmp-badge-pop 360ms cubic-bezier(0.2, 1.4, 0.45, 1) both;
		pointer-events: none;
	}

	.gd-verdict b {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: #ffffff;
		color: #3f8f42;
		font-size: 0.95rem;
		line-height: 1;
	}

	.gd-verdict.wrong {
		background: linear-gradient(180deg, #ec6d66, #d9534f);
		box-shadow:
			0 0.25rem 0.6rem rgba(110, 40, 35, 0.3),
			0.55rem 0.5rem 0 -0.2rem #b93a34,
			-0.55rem 0.5rem 0 -0.2rem #b93a34;
	}

	.gd-verdict.wrong b {
		color: #d9534f;
	}

	/* ── B — Moonlit lantern race (ml-) ───────────────────────────────────── */
	.ml-stage {
		height: 25rem;
		--ring: #ffd66e;
		--blush: #e9a9c4;
		--snail-line: #4b4386;
		--snail-skin: linear-gradient(180deg, #e2defa 0%, #b9b1ea 100%);
		--shell-line: #2c2560;
		--shell-bg: radial-gradient(circle at 35% 30%, #8f7fe6 0%, #5b4aa8 55%, #3b2f7a 100%);
		--swirl: rgba(255, 214, 130, 0.42);
		--plate-bg: linear-gradient(180deg, #ffe79c 0%, #f8b53c 100%);
		--plate-line: #8a531a;
		--plate-tag: #5a3412;
		--plate-num: #3b2208;
		--gauge: #7a4a12;
		background: linear-gradient(
			180deg,
			#141033 0%,
			#241b57 34%,
			#3a2b6f 42%,
			#1b2a3c 60%,
			#12222b 100%
		);
	}

	.ml-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 84% 20%, rgba(255, 224, 150, 0.2) 0, transparent 32%),
			linear-gradient(180deg, #100c2e 0%, #1d1650 34%, #3a2c74 56%, #2a2350 100%);
	}

	.ml-stars {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.ml-star {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--sz);
		height: var(--sz);
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.42rem rgba(255, 240, 190, 0.85);
		animation: ml-twinkle 2.6s ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
	}

	@keyframes ml-twinkle {
		from {
			opacity: 0.32;
			transform: scale(0.75);
		}
		to {
			opacity: 1;
			transform: scale(1.18);
		}
	}

	.ml-moon {
		position: absolute;
		top: 2.25rem;
		right: 1.2rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fffbe0 0%, #ffe9a3 55%, #f6cf6a 100%);
		box-shadow:
			0 0 1.2rem 0.25rem rgba(255, 224, 150, 0.55),
			0 0 3rem 0.6rem rgba(255, 210, 120, 0.25);
		z-index: 2;
	}

	.ml-moon::after {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: -0.5rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: #1b1549;
		box-shadow: 0 0 0.5rem rgba(27, 21, 73, 0.6);
	}

	.ml-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 26%;
		bottom: 0;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 1.5rem,
				rgba(180, 230, 220, 0.05) 1.5rem 1.62rem
			),
			linear-gradient(180deg, #21424a 0%, #17323c 45%, #0f2530 100%);
		z-index: 0;
	}

	.ml-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.ml-hill.back {
		left: -10%;
		width: 64%;
		height: 4.8rem;
		top: 3.3rem;
		background: linear-gradient(180deg, #2c2a66, #1c1a48);
	}

	.ml-hill.front {
		right: -12%;
		width: 68%;
		height: 4.3rem;
		top: 4.2rem;
		background: linear-gradient(180deg, #26405c, #16283f);
	}

	.ml-string {
		position: absolute;
		left: -3%;
		right: -3%;
		top: 0.45rem;
		height: 2.5rem;
		border-bottom: 2.5px solid rgba(255, 226, 160, 0.6);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
		z-index: 4;
		pointer-events: none;
	}

	.ml-lanterns {
		position: absolute;
		inset: 0;
		z-index: 5;
		pointer-events: none;
	}

	.ml-lantern {
		position: absolute;
		width: 1.25rem;
		height: 1.65rem;
		border-radius: 45% 45% 42% 42%;
		border: 1.5px solid #8a4b16;
		background: radial-gradient(circle at 40% 35%, #fff3c4 0%, #ffc24d 46%, #e8892a 100%);
		box-shadow:
			0 0 0.8rem 0.2rem rgba(255, 190, 80, 0.55),
			inset -0.15rem -0.2rem 0 rgba(150, 70, 15, 0.25);
		transform-origin: 50% -0.35rem;
		animation: ml-sway 3.8s ease-in-out infinite alternate;
	}

	.ml-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.62rem;
		height: 0.32rem;
		margin-left: -0.31rem;
		border-radius: 0.14rem 0.14rem 0.2rem 0.2rem;
		background: #7a4318;
		box-shadow: 0 -0.2rem 0 -0.07rem rgba(255, 226, 160, 0.75);
	}

	.ml-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.36rem;
		width: 0.16rem;
		height: 0.36rem;
		margin-left: -0.08rem;
		border-radius: 999px;
		background: #c98a2b;
	}

	.ml-lantern.l1 {
		left: 8%;
		top: 1.35rem;
		animation-delay: -0.4s;
	}

	.ml-lantern.l2 {
		left: 25.5%;
		top: 2.42rem;
		animation-delay: -1.6s;
	}

	.ml-lantern.l3 {
		left: 43%;
		top: 2.78rem;
		animation-delay: -2.4s;
	}

	.ml-lantern.l4 {
		left: 60.5%;
		top: 2.42rem;
		animation-delay: -0.9s;
	}

	.ml-lantern.l5 {
		left: 78%;
		top: 1.35rem;
		animation-delay: -2.9s;
	}

	@keyframes ml-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	.ml-flies {
		position: absolute;
		inset: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ml-fly {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0, #ffd35e 55%, #f5a623);
		box-shadow: 0 0 0.6rem 0.2rem rgba(255, 214, 102, 0.8);
		animation: ml-fly-drift 5.8s ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
	}

	@keyframes ml-fly-drift {
		0% {
			opacity: 0.25;
			transform: translate(0, 0) scale(0.8);
		}
		35% {
			opacity: 1;
			transform: translate(1.4rem, -0.9rem) scale(1.1);
		}
		70% {
			opacity: 0.55;
			transform: translate(2.3rem, 0.5rem) scale(0.9);
		}
		100% {
			opacity: 1;
			transform: translate(0.7rem, 1.1rem) scale(1.05);
		}
	}

	.ml-lanes {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 6.5rem;
		bottom: 0.55rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 5;
	}

	.ml-lane {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		container-type: inline-size;
		border-radius: 1rem;
		border: 2.5px solid rgba(255, 216, 130, 0.72);
		background:
			repeating-linear-gradient(90deg, transparent 0 2rem, rgba(255, 214, 130, 0.11) 2rem 2.14rem),
			linear-gradient(180deg, rgba(60, 50, 120, 0.92) 0%, rgba(31, 31, 80, 0.95) 100%);
		box-shadow:
			0 0 0.9rem rgba(255, 200, 96, 0.32),
			inset 0 0 1.1rem rgba(120, 100, 220, 0.35),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.1);
		--snail-w: 7.4rem;
		--snail-h: 6.1rem;
		--start-x: 1.8rem;
		--snail-bottom: 0.28rem;
		--finish-pad: 2.9rem;
	}

	.ml-start {
		position: absolute;
		left: 0.5rem;
		top: 0.42rem;
		bottom: 0.42rem;
		width: 0.5rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(
			180deg,
			rgba(255, 226, 160, 0.9) 0 0.34rem,
			rgba(52, 44, 118, 0.92) 0.34rem 0.68rem
		);
		box-shadow: 0 0 0.5rem rgba(255, 214, 130, 0.45);
		z-index: 1;
	}

	.ml-finish {
		position: absolute;
		right: 2.5rem;
		top: 0.36rem;
		bottom: 0.36rem;
		width: 0.6rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(
				rgba(255, 236, 190, 0.95) 0 25%,
				rgba(40, 32, 92, 0.95) 0 50%
			)
			0 0 / 0.6rem 0.6rem;
		box-shadow: 0 0 0.7rem rgba(255, 214, 130, 0.55);
		z-index: 1;
	}

	.ml-arch {
		position: absolute;
		right: 0.05rem;
		top: -0.5rem;
		bottom: -0.05rem;
		width: 3.95rem;
		z-index: 7;
		pointer-events: none;
	}

	.ml-arch-post {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a35c, #6d4322);
		box-shadow: 0 0 0.6rem rgba(255, 206, 110, 0.5);
	}

	.ml-arch-post.p1 {
		right: 0.42rem;
	}

	.ml-arch-post.p2 {
		right: 3.55rem;
	}

	.ml-arch-beam {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 0;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a35c, #8a5630);
		box-shadow: 0 0 0.7rem rgba(255, 206, 110, 0.5);
	}

	.ml-arch .ml-lantern {
		width: 0.95rem;
		height: 1.25rem;
		animation-duration: 3.2s;
	}

	.ml-arch .ml-lantern.arch.l1 {
		left: 0.42rem;
		top: 0.42rem;
	}

	.ml-arch .ml-lantern.arch.l2 {
		left: 50%;
		top: 0.5rem;
		margin-left: -0.475rem;
	}

	.ml-arch .ml-lantern.arch.l3 {
		left: auto;
		right: 0.42rem;
		top: 0.42rem;
	}

	.ml-plate {
		box-shadow:
			0 0 0.9rem rgba(255, 204, 96, 0.82),
			0 0.14rem 0 rgba(70, 40, 10, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.65);
	}

	.ml-gather {
		position: absolute;
		right: 7.6rem;
		bottom: 3.7rem;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.ml-gather i {
		position: absolute;
		left: -0.17rem;
		top: -0.17rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0, #ffd35e 55%, #f5a623);
		box-shadow: 0 0 0.6rem 0.2rem rgba(255, 214, 102, 0.85);
		animation: ml-gather-in 900ms ease-out both;
	}

	.ml-gather i:nth-child(1) {
		--gx: -2.6rem;
		--gy: -2.2rem;
	}

	.ml-gather i:nth-child(2) {
		--gx: 2.4rem;
		--gy: -2.4rem;
		animation-delay: 70ms;
	}

	.ml-gather i:nth-child(3) {
		--gx: -2.2rem;
		--gy: 2rem;
		animation-delay: 140ms;
	}

	.ml-gather i:nth-child(4) {
		--gx: 2.6rem;
		--gy: 1.8rem;
		animation-delay: 210ms;
	}

	@keyframes ml-gather-in {
		0% {
			opacity: 0;
			transform: translate(var(--gx), var(--gy)) scale(0.6);
		}
		30% {
			opacity: 1;
		}
		100% {
			opacity: 1;
			transform: translate(0, 0) scale(1.05);
		}
	}

	.ml-verdict {
		position: absolute;
		right: 4.2rem;
		top: 0.14rem;
		z-index: 8;
		display: inline-flex;
		align-items: center;
		gap: 0.32rem;
		padding: 0.18rem 0.75rem 0.18rem 0.28rem;
		border-radius: 999px;
		border: 2px solid rgba(255, 246, 216, 0.9);
		background: linear-gradient(180deg, #4aa64f, #2f7a35);
		color: #fffbe8;
		font-weight: 900;
		font-size: 0.86rem;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0 1.1rem rgba(111, 191, 115, 0.9),
			0 0 0 4px rgba(111, 191, 115, 0.28),
			0 0.2rem 0.5rem rgba(20, 40, 20, 0.4);
		animation: cmp-badge-pop 360ms cubic-bezier(0.2, 1.4, 0.45, 1) both;
		pointer-events: none;
	}

	.ml-verdict b {
		display: grid;
		place-items: center;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: #fffbe8;
		color: #2f7a35;
		font-size: 0.95rem;
		line-height: 1;
	}

	.ml-verdict.wrong {
		background: linear-gradient(180deg, #e0655e, #c23c37);
		box-shadow:
			0 0 1.1rem rgba(228, 87, 79, 0.85),
			0 0 0 4px rgba(228, 87, 79, 0.28),
			0 0.2rem 0.5rem rgba(40, 20, 20, 0.4);
	}

	.ml-verdict.wrong b {
		color: #c23c37;
	}

	/* ── C — Snail Speedway stadium (sw-) ─────────────────────────────────── */
	.sw-stage {
		height: 26.8rem;
		--ring: #c47c12;
		--blush: #f4a3a3;
		--snail-line: #3e78ad;
		--snail-skin: linear-gradient(180deg, #e6f3ff 0%, #b9dbf8 100%);
		--shell-line: #9e3a33;
		--shell-bg: radial-gradient(circle at 35% 30%, #ffb6a7 0%, #ef7f70 55%, #d4564c 100%);
		--swirl: rgba(255, 228, 180, 0.45);
		--plate-bg: linear-gradient(180deg, #ffe79c 0%, #ffc24d 100%);
		--plate-line: #8a531a;
		--plate-tag: #5a3412;
		--plate-num: #3b2208;
		--gauge: #7a4a12;
		background: linear-gradient(180deg, #a9d4f5 0%, #d9ecfb 12%, #6a5aa8 12%, #4f4388 100%);
	}

	.sw-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.4rem;
		background: linear-gradient(180deg, #9fd0f4, #d6ecfc);
	}

	.sw-stands {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 9.5rem;
		overflow: hidden;
		background: linear-gradient(180deg, #8f7fd8 0%, #6b5bb4 38%, #55479a 100%);
		z-index: 1;
	}

	.sw-stand-rows {
		position: absolute;
		inset: 0;
		display: block;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 1.5rem,
			rgba(40, 30, 90, 0.34) 1.5rem 1.64rem,
			rgba(255, 255, 255, 0.07) 1.64rem 1.95rem
		);
	}

	.sw-stands::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.62rem;
		background: linear-gradient(180deg, #3f3476, #2f2762);
		box-shadow: 0 -0.15rem 0 rgba(255, 255, 255, 0.12);
	}

	.sw-flood {
		position: absolute;
		top: 0.55rem;
		width: 3.4rem;
		height: 3rem;
		z-index: 3;
		pointer-events: none;
	}

	.sw-flood.left {
		left: 0.45rem;
	}

	.sw-flood.right {
		right: 0.45rem;
	}

	.sw-flood-pole {
		position: absolute;
		left: 50%;
		top: 1.05rem;
		bottom: -6.6rem;
		width: 0.28rem;
		margin-left: -0.14rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d3daeb, #8c94ab);
	}

	.sw-flood-head {
		position: absolute;
		left: 0;
		top: 0;
		width: 3.2rem;
		height: 1.35rem;
		border-radius: 0.45rem;
		border: 2px solid #222739;
		background: linear-gradient(180deg, #48506b, #2f3549);
		box-shadow: 0 0.2rem 0.5rem rgba(20, 20, 40, 0.35);
	}

	.sw-flood-head::before {
		content: '';
		position: absolute;
		left: 0.42rem;
		top: 0.4rem;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffde8, #ffe27a 55%, #ffc24d);
		box-shadow:
			0.86rem 0 0 #ffe98f,
			1.72rem 0 0 #ffe98f,
			0 0 0.7rem rgba(255, 228, 140, 0.9);
	}

	.sw-flood-beam {
		position: absolute;
		left: 50%;
		top: 1.2rem;
		width: 6.6rem;
		height: 6.2rem;
		margin-left: -3.3rem;
		background: linear-gradient(180deg, rgba(255, 240, 170, 0.4), rgba(255, 240, 170, 0));
		clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%);
		pointer-events: none;
	}

	.sw-flood.left .sw-flood-beam {
		transform: rotate(9deg);
		transform-origin: 50% 0;
	}

	.sw-flood.right .sw-flood-beam {
		transform: rotate(-9deg);
		transform-origin: 50% 0;
	}

	.sw-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.55rem;
		height: 0.9rem;
		display: flex;
		justify-content: space-between;
		padding: 0 0.5rem;
		z-index: 3;
		pointer-events: none;
	}

	.sw-bunting::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2px;
		background: rgba(255, 255, 255, 0.55);
	}

	.sw-tri {
		display: block;
		width: 0.8rem;
		height: 0.85rem;
		background: var(--c, #ffd66e);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		filter: drop-shadow(0 1.5px 0 rgba(30, 20, 70, 0.35));
	}

	.sw-crowd {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: 6.62rem;
		height: 2.5rem;
		display: grid;
		grid-template-columns: repeat(14, minmax(0, 1fr));
		grid-auto-rows: 1fr;
		align-items: center;
		justify-items: center;
		z-index: 2;
		pointer-events: none;
	}

	.sw-fan {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50% 50% 42% 42%;
		border: 2px solid rgba(30, 22, 70, 0.55);
		background: #ffd66e;
	}

	.sw-fan:nth-child(7n + 1) {
		background: #ffd66e;
	}

	.sw-fan:nth-child(7n + 2) {
		background: #ff9f95;
	}

	.sw-fan:nth-child(7n + 3) {
		background: #8fd0f5;
	}

	.sw-fan:nth-child(7n + 4) {
		background: #b9e6a6;
	}

	.sw-fan:nth-child(7n + 5) {
		background: #fff1d6;
	}

	.sw-fan:nth-child(7n + 6) {
		background: #ffc2d4;
	}

	.sw-fan:nth-child(7n + 7) {
		background: #cdbcf7;
	}

	.sw-crowd.cheer .sw-fan {
		animation: sw-cheer 420ms ease-in-out infinite alternate;
	}

	.sw-crowd.cheer .sw-fan:nth-child(2n) {
		animation-delay: -210ms;
	}

	.sw-crowd.cheer .sw-fan:nth-child(3n) {
		animation-delay: -110ms;
	}

	@keyframes sw-cheer {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	.sw-scoreboard {
		position: absolute;
		left: 50%;
		top: 0.72rem;
		transform: translateX(-50%);
		width: min(66%, 29rem);
		height: 4.7rem;
		z-index: 4;
		border-radius: 1rem;
		border: 4px solid #8a531a;
		background: linear-gradient(180deg, #ffe28a 0%, #ffc44f 55%, #f3a52c 100%);
		box-shadow:
			0 0.35rem 0 #6f400f,
			0 0.6rem 1rem rgba(40, 25, 10, 0.35),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		perspective: 700px;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			box-shadow 220ms ease;
	}

	.sw-scoreboard.flipped.good {
		border-color: #3f8f42;
		background: linear-gradient(180deg, #f1fbe6 0%, #cdeec0 100%);
		box-shadow:
			0 0.35rem 0 #2f7233,
			0 0.6rem 1rem rgba(30, 80, 35, 0.3),
			0 0 1.4rem rgba(111, 191, 115, 0.65),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}

	.sw-scoreboard.flipped.wrong {
		border-color: #b93a34;
		background: linear-gradient(180deg, #fff1ec 0%, #f9c9c1 100%);
		box-shadow:
			0 0.35rem 0 #8f2e29,
			0 0.6rem 1rem rgba(110, 40, 35, 0.3),
			0 0 1.2rem rgba(228, 87, 79, 0.55),
			inset 0 2px 0 rgba(255, 255, 255, 0.6);
	}

	.sw-bulbs {
		position: absolute;
		left: 0.7rem;
		right: 0.7rem;
		top: -0.36rem;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.sw-bulb {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		border: 1.5px solid #8a531a;
		background: radial-gradient(circle at 35% 35%, #fffbe0, #ffe27a 50%, #f5a623);
		box-shadow: 0 0 0.4rem rgba(255, 224, 130, 0.9);
	}

	.sw-bulb:nth-child(odd) {
		animation: sw-bulb-blink 1.5s ease-in-out infinite alternate;
	}

	@keyframes sw-bulb-blink {
		from {
			opacity: 1;
		}
		to {
			opacity: 0.45;
		}
	}

	.sw-board-face {
		position: absolute;
		inset: 0.12rem 0.85rem 0.12rem 0.85rem;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		backface-visibility: hidden;
		transition:
			transform 300ms ease,
			opacity 300ms ease;
	}

	.sw-board-front {
		justify-content: space-around;
		transform: rotateX(0deg);
		opacity: 1;
	}

	.sw-board-verdict {
		transform: rotateX(-90deg);
		opacity: 0;
		justify-content: center;
		gap: 0.5rem;
		text-align: left;
	}

	.sw-scoreboard.flipped .sw-board-front {
		transform: rotateX(90deg);
		opacity: 0;
	}

	.sw-scoreboard.flipped .sw-board-verdict {
		transform: rotateX(0deg);
		opacity: 1;
	}

	.sw-score-lane {
		display: inline-flex;
		align-items: center;
		gap: 0.36rem;
		color: #4a2a0e;
	}

	.sw-score-lane small {
		font-size: 0.6rem;
		font-weight: 900;
		letter-spacing: 0.1em;
		line-height: 1;
	}

	.sw-score-lane b {
		font-size: 2.1rem;
		font-weight: 900;
		line-height: 1;
		letter-spacing: -0.02em;
		text-shadow: 0 1.5px 0 rgba(255, 250, 220, 0.55);
	}

	.sw-score-dot {
		width: 0.86rem;
		height: 0.86rem;
		border-radius: 50%;
		border: 2.5px solid #fffaf0;
		box-shadow: 0 1px 0 rgba(90, 50, 10, 0.4);
	}

	.sw-score-dot.left {
		background: #5aa9e6;
	}

	.sw-score-dot.right {
		background: #e4574f;
	}

	.sw-score-vs {
		padding: 0.1rem 0.4rem;
		border-radius: 0.5rem;
		background: #8a531a;
		color: #ffe27a;
		font-weight: 900;
		font-size: 0.76rem;
		letter-spacing: 0.06em;
		line-height: 1.2;
	}

	.sw-verdict-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: #fffaf0;
		font-weight: 900;
		font-size: 1.15rem;
		line-height: 1;
		box-shadow: 0 0.12rem 0 rgba(90, 50, 10, 0.35);
	}

	.sw-verdict-icon.correct {
		color: #2f7a35;
	}

	.sw-verdict-icon.wrong {
		color: #c23c37;
	}

	.sw-verdict-copy {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		line-height: 1.16;
		color: #4a2a0e;
		min-width: 0;
	}

	.sw-verdict-copy .sw-board-primary {
		font-size: 0.92rem;
		font-weight: 900;
	}

	.sw-verdict-copy .sw-board-note {
		margin-top: 0.1rem;
		font-size: 0.68rem;
		font-weight: 800;
		color: #7a4a12;
	}

	.sw-lanes {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 9.95rem;
		bottom: 0.6rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		z-index: 5;
	}

	.sw-lane {
		position: relative;
		flex: 1 1 0;
		min-height: 0;
		container-type: inline-size;
		border-radius: 0.95rem;
		border: 3px solid #b96a45;
		background: linear-gradient(180deg, #ffe0c2 0%, #f7bf98 55%, #eeaa80 100%);
		box-shadow:
			inset 0 0.22rem 0 rgba(255, 255, 255, 0.55),
			inset 0 -0.3rem 0 rgba(160, 85, 50, 0.18),
			0 0.22rem 0.5rem rgba(70, 35, 15, 0.18);
		--snail-w: 7.4rem;
		--snail-h: 6.1rem;
		--start-x: 2.05rem;
		--snail-bottom: 0.25rem;
		--finish-pad: 2.85rem;
	}

	.sw-lane::before {
		content: '';
		position: absolute;
		left: 1.1rem;
		right: 1.2rem;
		top: 50%;
		height: 0.16rem;
		margin-top: -0.08rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.75) 0 0.7rem,
			transparent 0.7rem 1.4rem
		);
		opacity: 0.6;
		z-index: 0;
	}

	.sw-gate {
		position: absolute;
		left: 0.4rem;
		top: 0.42rem;
		bottom: 0.42rem;
		width: 1rem;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 999px;
		border: 2px solid #1e1838;
		background: linear-gradient(180deg, #3f355f, #2a2246);
		box-shadow:
			0 0.15rem 0.35rem rgba(30, 20, 50, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.15);
	}

	.sw-lamp {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #5a5273;
		box-shadow: inset 0 2px 2px rgba(0, 0, 0, 0.4);
		transition:
			background 140ms ease,
			box-shadow 140ms ease;
	}

	.sw-lamp.red.on {
		background: radial-gradient(circle at 35% 32%, #ffd0c8 0%, #ff6b5e 48%, #d93a31 100%);
		box-shadow: 0 0 0.55rem 0.12rem rgba(255, 100, 85, 0.85);
	}

	.sw-lamp.green.on {
		background: radial-gradient(circle at 35% 32%, #e3ffd6 0%, #7fdd76 48%, #3fae4a 100%);
		box-shadow: 0 0 0.55rem 0.14rem rgba(94, 220, 110, 0.9);
	}

	.sw-finish-strip {
		position: absolute;
		right: 2.5rem;
		top: 0.36rem;
		bottom: 0.36rem;
		width: 0.6rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(#3d2c2a 0 25%, #fffdf7 0 50%) 0 0 / 0.6rem 0.6rem;
		box-shadow: 0 0 0 1.5px #b96a45;
		z-index: 1;
	}

	.sw-arch {
		position: absolute;
		right: 0.05rem;
		top: -0.45rem;
		bottom: -0.05rem;
		width: 3.9rem;
		z-index: 7;
		pointer-events: none;
	}

	.sw-arch-post {
		position: absolute;
		top: 0.35rem;
		bottom: 0;
		width: 0.42rem;
		border-radius: 0.18rem;
		background: repeating-conic-gradient(#3d2c2a 0 25%, #fffdf7 0 50%) 0 0 / 0.42rem 0.42rem;
		box-shadow:
			0 0 0 2px #8a531a,
			0 0.2rem 0.4rem rgba(40, 25, 15, 0.3);
	}

	.sw-arch-post.left {
		left: 0.2rem;
	}

	.sw-arch-post.right {
		right: 0.2rem;
	}

	.sw-arch-beam {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.62rem;
		border-radius: 0.32rem;
		background: repeating-conic-gradient(#3d2c2a 0 25%, #fffdf7 0 50%) 0 0 / 0.5rem 0.5rem;
		box-shadow:
			0 0 0 2.5px #8a531a,
			0 0.25rem 0.5rem rgba(40, 25, 15, 0.3);
	}

	.sw-arch-flag {
		position: absolute;
		top: -0.72rem;
		width: 1rem;
		height: 0.7rem;
		border: 2px solid #8a531a;
		background: linear-gradient(180deg, #ffd66e, #f5a623);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%);
	}

	.sw-arch-flag.left {
		left: 0.02rem;
	}

	.sw-arch-flag.right {
		right: 0.02rem;
	}

	.sw-mark {
		position: absolute;
		left: 0.12rem;
		right: auto;
		top: -0.35rem;
		z-index: 8;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		border: 3px solid #ffffff;
		background: #3f8f42;
		color: #ffffff;
		font-weight: 900;
		font-size: 1.05rem;
		line-height: 1;
		box-shadow: 0 0.2rem 0.5rem rgba(30, 50, 30, 0.3);
		animation: cmp-badge-pop 360ms cubic-bezier(0.2, 1.4, 0.45, 1) both;
		pointer-events: none;
	}

	.sw-mark.wrong {
		background: #d9534f;
	}

	.sw-go-row {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.7rem;
		margin-top: 0.55rem;
	}

	.sw-go {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 3.2rem;
		min-width: 8rem;
		padding: 0.45rem 1.9rem;
		border-radius: 999px;
		border: 3px solid #b97614;
		background: linear-gradient(180deg, #ffd35e 0%, #f5a623 55%, #e59412 100%);
		color: #ffffff;
		font: inherit;
		font-weight: 900;
		font-size: 1.55rem;
		letter-spacing: 0.04em;
		line-height: 1;
		text-shadow: 0 2px 0 #b97614;
		box-shadow:
			0 0.28rem 0 #a8680f,
			0 0.45rem 0.8rem rgba(150, 100, 25, 0.3),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		cursor: pointer;
		transition:
			transform 120ms ease,
			filter 120ms ease,
			box-shadow 120ms ease,
			opacity 120ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sw-go:hover:not(:disabled) {
		filter: brightness(1.05);
		transform: translateY(-1px);
	}

	.sw-go:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow:
			0 0.1rem 0 #a8680f,
			0 0.2rem 0.4rem rgba(150, 100, 25, 0.3),
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
	}

	.sw-go:disabled {
		cursor: not-allowed;
		filter: grayscale(0.6) brightness(0.95);
		opacity: 0.62;
		box-shadow:
			0 0.2rem 0 #9a8a70,
			inset 0 2px 0 rgba(255, 255, 255, 0.4);
	}

	.sw-go-label {
		display: block;
		transform: translateY(-1px);
	}

	.sw-go-note {
		font-size: 0.82rem;
		font-weight: 800;
		color: #8a6a44;
	}

	.sw-go-note.ready {
		color: #2d6b32;
	}

	.sw-go-note.verdict {
		color: #6b4218;
	}

	/* ── State panel ──────────────────────────────────────────────────────── */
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
	.proto-reset:focus-visible,
	.sw-go:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	/* ── Done card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.cmp-win-art {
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

	.cmp-win-cue {
		display: grid;
		place-items: center;
		width: 4.35rem;
		height: 4.35rem;
		min-width: 0;
		overflow: hidden;
	}

	.cmp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.cmp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.15rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	.proto-done h2 {
		margin: 0.3rem 0 0.2rem;
		font-size: 1.75rem;
	}

	.proto-done p {
		margin: 0 0 0.35rem;
		color: var(--ink-soft);
		font-weight: 700;
	}

	/* ── Tray ─────────────────────────────────────────────────────────────── */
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
		color: #fff;
		font-size: 0.78rem;
	}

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
			padding: 0.9rem 0.55rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.cmp-ask {
			font-size: 1.12rem;
			margin-bottom: 0.3rem;
		}

		.cmp-helper {
			max-width: 22rem;
			min-height: 2.9rem;
			font-size: 0.78rem;
			padding: 0.3rem 0.6rem;
		}

		.feedback {
			min-height: 1.5rem;
			margin: 0.35rem 0 0;
			font-size: 1.2rem;
		}

		.cmp-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* Smaller snails on phones (still ≥ 44 px tap targets: 5.6 × 4.75 rem). */
		.gd-foot,
		.ml-foot,
		.sw-foot {
			right: 0.06rem;
			bottom: 0.08rem;
			height: 1.12rem;
			border-width: 2.5px;
		}

		.gd-head,
		.ml-head,
		.sw-head {
			right: 0.08rem;
			bottom: 0.62rem;
			width: 1.72rem;
			height: 1.7rem;
			border-width: 2.5px;
		}

		.gd-stalk,
		.ml-stalk,
		.sw-stalk {
			bottom: calc(100% - 0.26rem);
			width: 0.2rem;
			height: 0.8rem;
		}

		.gd-stalk.s1,
		.ml-stalk.s1,
		.sw-stalk.s1 {
			right: 0.68rem;
		}

		.gd-stalk.s2,
		.ml-stalk.s2,
		.sw-stalk.s2 {
			right: 0.16rem;
		}

		.gd-eye,
		.ml-eye,
		.sw-eye {
			top: -0.26rem;
			width: 0.44rem;
			height: 0.44rem;
			margin-left: -0.22rem;
			border-width: 2px;
		}

		.gd-eye::after,
		.ml-eye::after,
		.sw-eye::after {
			width: 0.16rem;
			height: 0.19rem;
			margin: -0.095rem 0 0 -0.08rem;
		}

		.gd-smile,
		.ml-smile,
		.sw-smile {
			right: 0.16rem;
			bottom: 0.38rem;
			width: 0.54rem;
			height: 0.3rem;
			border-bottom-width: 2px;
		}

		.gd-smile::before,
		.ml-smile::before,
		.sw-smile::before {
			left: -0.24rem;
			width: 0.24rem;
			height: 0.15rem;
		}

		.gd-shell,
		.ml-shell,
		.sw-shell {
			left: 0.3rem;
			bottom: 0.86rem;
			width: 3.42rem;
			height: 3.42rem;
			border-width: 3px;
		}

		.gd-swirl,
		.ml-swirl,
		.sw-swirl {
			inset: 0.15rem;
			border-width: 2px;
		}

		.gd-plate,
		.ml-plate,
		.sw-plate {
			width: 2.98rem;
			padding: 0.13rem 0.1rem 0.15rem;
			border-radius: 0.56rem;
			border-width: 2px;
		}

		.gd-plate-tag,
		.ml-plate-tag,
		.sw-plate-tag {
			font-size: 0.36rem;
			letter-spacing: 0.08em;
		}

		.gd-plate-num,
		.ml-plate-num,
		.sw-plate-num {
			font-size: 1.58rem;
		}

		.gd-plate-num.two,
		.ml-plate-num.two,
		.sw-plate-num.two {
			font-size: 1.28rem;
		}

		.gd-gauge,
		.ml-gauge,
		.sw-gauge {
			height: 0.2rem;
			gap: 0.09rem;
			margin-top: 0.05rem;
		}

		.gd-gauge i,
		.ml-gauge i,
		.sw-gauge i {
			width: 0.24rem;
		}

		.gd-gauge i:nth-child(1),
		.ml-gauge i:nth-child(1),
		.sw-gauge i:nth-child(1) {
			height: 0.09rem;
		}

		.gd-gauge i:nth-child(2),
		.ml-gauge i:nth-child(2),
		.sw-gauge i:nth-child(2) {
			height: 0.145rem;
		}

		.gd-gauge i:nth-child(3),
		.ml-gauge i:nth-child(3),
		.sw-gauge i:nth-child(3) {
			height: 0.2rem;
		}

		.gd-tag,
		.ml-tag,
		.sw-tag {
			top: -0.42rem;
			padding: 0.07rem 0.38rem;
			font-size: 0.52rem;
		}

		.cmp-spark {
			width: 0.56rem;
			height: 0.56rem;
			margin: -0.28rem 0 0 -0.28rem;
		}

		/* A mobile */
		.gd-stage {
			height: 22.4rem;
		}

		.gd-gantry {
			left: 0.5rem;
			right: 0.5rem;
			top: 0.45rem;
			height: 0.38rem;
		}

		.gd-gantry::before,
		.gd-gantry::after {
			top: 0.16rem;
			width: 0.34rem;
			height: 0.6rem;
		}

		.gd-lamps {
			top: 0.4rem;
			gap: 0.3rem;
			padding: 0.22rem 0.4rem;
			border-width: 2px;
		}

		.gd-lamp {
			width: 0.78rem;
			height: 0.78rem;
		}

		.gd-sun {
			top: 2.1rem;
			right: 0.65rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.gd-cloud {
			width: 3.4rem;
			height: 1.05rem;
		}

		.gd-cloud::before {
			left: 0.5rem;
			top: -0.38rem;
			width: 1.36rem;
			height: 1.36rem;
		}

		.gd-cloud::after {
			left: 1.55rem;
			top: -0.58rem;
			width: 1.66rem;
			height: 1.66rem;
		}

		.gd-cloud.c1 {
			left: 4%;
			top: 2.7rem;
		}

		.gd-cloud.c2 {
			right: 22%;
			top: 3.35rem;
			width: 2.7rem;
			height: 0.9rem;
		}

		.gd-cloud.c2::before {
			left: 0.38rem;
			top: -0.3rem;
			width: 1.06rem;
			height: 1.06rem;
		}

		.gd-cloud.c2::after {
			left: 1.28rem;
			top: -0.45rem;
			width: 1.26rem;
			height: 1.26rem;
		}

		.gd-hill.back {
			top: 3.5rem;
			height: 3.4rem;
		}

		.gd-hill.front {
			top: 4.2rem;
			height: 3rem;
		}

		.gd-grass {
			top: 26%;
		}

		.gd-butterfly.b1 {
			left: 31%;
			top: 2.55rem;
		}

		.gd-butterfly.b2 {
			left: 54%;
			top: 2.15rem;
		}

		.gd-flower {
			width: 0.66rem;
			height: 0.66rem;
		}

		.gd-flower.f1 {
			top: 5.2rem;
			left: 3%;
		}

		.gd-flower.f2 {
			top: 5.5rem;
			left: 12%;
		}

		.gd-flower.f3 {
			top: 5.55rem;
			left: 45%;
		}

		.gd-flower.f4 {
			top: 5.3rem;
			right: 32%;
		}

		.gd-flower.f5 {
			top: 5.5rem;
			right: 11%;
		}

		.gd-flower.f6 {
			top: 5.2rem;
			right: 2.5%;
		}

		.gd-lanes {
			left: 0.42rem;
			right: 0.42rem;
			top: 6rem;
			bottom: 0.45rem;
			gap: 0.42rem;
		}

		.gd-lane {
			border-width: 2.5px;
			border-radius: 0.85rem;
			--snail-w: 5.6rem;
			--snail-h: 4.75rem;
			--start-x: 1.25rem;
			--snail-bottom: 0.2rem;
			--finish-pad: 2.15rem;
		}

		.gd-start {
			left: 0.35rem;
			top: 0.32rem;
			bottom: 0.32rem;
			width: 0.4rem;
			background: repeating-linear-gradient(180deg, #4a342e 0 0.26rem, #fffdf7 0.26rem 0.52rem);
		}

		.gd-finish {
			right: 0.35rem;
			top: 0.22rem;
			bottom: 0.22rem;
			width: 1.6rem;
		}

		.gd-finish-check {
			right: 0.18rem;
			width: 0.5rem;
			background-size: 0.5rem 0.5rem;
		}

		.gd-finish-pole {
			right: 0.86rem;
			width: 0.16rem;
		}

		.gd-finish-flag {
			right: 0.02rem;
			width: 0.95rem;
			height: 0.64rem;
		}

		.gd-finish-flower {
			right: 1.2rem;
			bottom: 0.08rem;
			width: 0.62rem;
			height: 0.62rem;
		}

		.gd-verdict {
			right: 1.75rem;
			top: 0.16rem;
			gap: 0.24rem;
			padding: 0.12rem 0.52rem 0.12rem 0.2rem;
			border-width: 2px;
			font-size: 0.7rem;
			box-shadow:
				0 0.18rem 0.4rem rgba(40, 80, 40, 0.3),
				0.38rem 0.36rem 0 -0.14rem #2f7233,
				-0.38rem 0.36rem 0 -0.14rem #2f7233;
		}

		.gd-verdict.wrong {
			box-shadow:
				0 0.18rem 0.4rem rgba(110, 40, 35, 0.3),
				0.38rem 0.36rem 0 -0.14rem #b93a34,
				-0.38rem 0.36rem 0 -0.14rem #b93a34;
		}

		.gd-verdict b {
			width: 1.05rem;
			height: 1.05rem;
			font-size: 0.74rem;
		}

		/* B mobile */
		.ml-stage {
			height: 22.4rem;
		}

		.ml-string {
			top: 0.35rem;
			height: 2rem;
		}

		.ml-lantern {
			width: 1rem;
			height: 1.32rem;
		}

		.ml-lantern.l1 {
			left: 6%;
			top: 1.05rem;
		}

		.ml-lantern.l2 {
			left: 24%;
			top: 1.92rem;
		}

		.ml-lantern.l3 {
			left: 42%;
			top: 2.22rem;
		}

		.ml-lantern.l4 {
			left: 60%;
			top: 1.92rem;
		}

		.ml-lantern.l5 {
			left: 78%;
			top: 1.05rem;
		}

		.ml-moon {
			top: 1.85rem;
			right: 0.65rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.ml-moon::after {
			left: 0.4rem;
			top: -0.36rem;
			width: 1.92rem;
			height: 1.92rem;
		}

		.ml-hill.back {
			top: 3.5rem;
			height: 3.4rem;
		}

		.ml-hill.front {
			top: 4.2rem;
			height: 3rem;
		}

		.ml-grass {
			top: 26%;
		}

		.ml-trail {
			left: -2.3rem;
			top: 1.4rem;
			width: 3.2rem;
			height: 1rem;
		}

		.ml-lanes {
			left: 0.42rem;
			right: 0.42rem;
			top: 5.95rem;
			bottom: 0.45rem;
			gap: 0.42rem;
		}

		.ml-lane {
			border-width: 2px;
			border-radius: 0.85rem;
			--snail-w: 5.6rem;
			--snail-h: 4.75rem;
			--start-x: 1.25rem;
			--snail-bottom: 0.2rem;
			--finish-pad: 2.35rem;
		}

		.ml-start {
			left: 0.32rem;
			top: 0.32rem;
			bottom: 0.32rem;
			width: 0.4rem;
			background: repeating-linear-gradient(
				180deg,
				rgba(255, 226, 160, 0.9) 0 0.26rem,
				rgba(52, 44, 118, 0.92) 0.26rem 0.52rem
			);
		}

		.ml-finish {
			right: 2.02rem;
			top: 0.28rem;
			bottom: 0.28rem;
			width: 0.48rem;
			background-size: 0.48rem 0.48rem;
		}

		.ml-arch {
			right: 0.02rem;
			top: -0.42rem;
			bottom: -0.04rem;
			width: 3.2rem;
		}

		.ml-arch-post {
			width: 0.26rem;
		}

		.ml-arch-post.p1 {
			right: 0.32rem;
		}

		.ml-arch-post.p2 {
			right: 2.86rem;
		}

		.ml-arch-beam {
			left: 0.05rem;
			right: 0.05rem;
			height: 0.38rem;
		}

		.ml-arch .ml-lantern {
			width: 0.76rem;
			height: 1rem;
		}

		.ml-arch .ml-lantern.arch.l1 {
			left: 0.32rem;
			top: 0.34rem;
		}

		.ml-arch .ml-lantern.arch.l2 {
			top: 0.4rem;
			margin-left: -0.38rem;
		}

		.ml-arch .ml-lantern.arch.l3 {
			right: 0.32rem;
			top: 0.34rem;
		}

		.ml-gather {
			right: 5.9rem;
			bottom: 2.8rem;
		}

		.ml-gather i {
			left: -0.15rem;
			top: -0.15rem;
			width: 0.3rem;
			height: 0.3rem;
		}

		.ml-verdict {
			right: 3.3rem;
			top: 0.12rem;
			gap: 0.24rem;
			padding: 0.12rem 0.52rem 0.12rem 0.2rem;
			font-size: 0.7rem;
		}

		.ml-verdict b {
			width: 1.05rem;
			height: 1.05rem;
			font-size: 0.74rem;
		}

		/* C mobile */
		.sw-stage {
			height: 24.2rem;
		}

		.sw-sky {
			height: 1.5rem;
		}

		.sw-stands {
			height: 8.25rem;
		}

		.sw-stand-rows {
			background: repeating-linear-gradient(
				180deg,
				transparent 0 1.25rem,
				rgba(40, 30, 90, 0.34) 1.25rem 1.36rem,
				rgba(255, 255, 255, 0.07) 1.36rem 1.62rem
			);
		}

		.sw-stands::after {
			height: 0.48rem;
		}

		.sw-flood {
			top: 0.45rem;
			width: 2.6rem;
			height: 2.4rem;
		}

		.sw-flood.left {
			left: 0.25rem;
		}

		.sw-flood.right {
			right: 0.25rem;
		}

		.sw-flood-head {
			width: 2.35rem;
			height: 1.05rem;
			border-width: 1.5px;
			border-radius: 0.36rem;
		}

		.sw-flood-head::before {
			left: 0.3rem;
			top: 0.3rem;
			width: 0.4rem;
			height: 0.4rem;
			box-shadow:
				0.62rem 0 0 #ffe98f,
				1.24rem 0 0 #ffe98f,
				0 0 0.5rem rgba(255, 228, 140, 0.9);
		}

		.sw-flood-pole {
			top: 0.86rem;
			width: 0.24rem;
			margin-left: -0.12rem;
		}

		.sw-flood-beam {
			top: 0.95rem;
			width: 4.6rem;
			height: 5rem;
			margin-left: -2.3rem;
		}

		.sw-scoreboard {
			top: 0.55rem;
			width: 73%;
			height: 4.25rem;
			border-width: 3px;
			border-radius: 0.8rem;
		}

		.sw-bulbs {
			left: 0.5rem;
			right: 0.5rem;
			top: -0.26rem;
		}

		.sw-bulb {
			width: 0.32rem;
			height: 0.32rem;
			border-width: 1px;
		}

		.sw-board-face {
			inset: 0.1rem 0.45rem 0.1rem 0.45rem;
			gap: 0.3rem;
		}

		.sw-score-lane {
			gap: 0.26rem;
		}

		.sw-score-lane small {
			font-size: 0.5rem;
			letter-spacing: 0.06em;
		}

		.sw-score-lane b {
			font-size: 1.5rem;
		}

		.sw-score-dot {
			width: 0.62rem;
			height: 0.62rem;
			border-width: 2px;
		}

		.sw-score-vs {
			padding: 0.06rem 0.26rem;
			font-size: 0.6rem;
		}

		.sw-verdict-icon {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.85rem;
		}

		.sw-verdict-copy .sw-board-primary {
			font-size: 0.7rem;
			line-height: 1.16;
		}

		.sw-verdict-copy .sw-board-note {
			margin-top: 0.08rem;
			font-size: 0.55rem;
			line-height: 1.14;
		}

		.sw-bunting {
			top: 4.9rem;
			height: 0.66rem;
			padding: 0 0.35rem;
		}

		.sw-tri {
			width: 0.56rem;
			height: 0.62rem;
		}

		.sw-crowd {
			left: 0.45rem;
			right: 0.45rem;
			top: 5.72rem;
			height: 2rem;
		}

		.sw-fan {
			width: 0.74rem;
			height: 0.74rem;
			border-width: 1.5px;
		}

		.sw-lanes {
			left: 0.42rem;
			right: 0.42rem;
			top: 8.55rem;
			bottom: 0.5rem;
			gap: 0.42rem;
		}

		.sw-lane {
			border-width: 2.5px;
			border-radius: 0.85rem;
			--snail-w: 5.6rem;
			--snail-h: 4.75rem;
			--start-x: 1.72rem;
			--snail-bottom: 0.2rem;
			--finish-pad: 2.3rem;
		}

		.sw-gate {
			left: 0.32rem;
			top: 0.3rem;
			bottom: 0.3rem;
			width: 0.82rem;
			gap: 0.24rem;
			border-width: 1.5px;
		}

		.sw-lamp {
			width: 0.5rem;
			height: 0.5rem;
		}

		.sw-finish-strip {
			right: 2.02rem;
			top: 0.28rem;
			bottom: 0.28rem;
			width: 0.48rem;
			background-size: 0.48rem 0.48rem;
		}

		.sw-arch {
			right: 0.02rem;
			top: -0.38rem;
			bottom: -0.04rem;
			width: 3.15rem;
		}

		.sw-arch-post {
			top: 0.26rem;
			width: 0.34rem;
			background-size: 0.34rem 0.34rem;
		}

		.sw-arch-post.left {
			left: 0.16rem;
		}

		.sw-arch-post.right {
			right: 0.16rem;
		}

		.sw-arch-beam {
			height: 0.5rem;
			background-size: 0.4rem 0.4rem;
		}

		.sw-arch-flag {
			top: -0.56rem;
			width: 0.8rem;
			height: 0.56rem;
			border-width: 1.5px;
		}

		.sw-mark {
			left: 0.08rem;
			top: -0.35rem;
			width: 1.5rem;
			height: 1.5rem;
			border-width: 2.5px;
			font-size: 0.86rem;
		}

		.sw-go-row {
			gap: 0.45rem;
			margin-top: 0.45rem;
		}

		.sw-go {
			min-height: 3.05rem;
			min-width: 6.8rem;
			padding: 0.4rem 1.5rem;
			font-size: 1.35rem;
		}

		.sw-go-note {
			font-size: 0.72rem;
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
		.proto-switcher-label {
			max-width: 11.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*) {
			animation: none !important;
			transition: none !important;
		}

		.cmp-burst,
		.cmp-spark,
		.ml-gather,
		.ml-fly,
		.ml-trail {
			display: none !important;
		}

		.gd-stage.reduced .gd-snail.travel,
		.ml-stage.reduced .ml-snail.travel,
		.sw-stage.reduced .sw-snail.travel {
			transition: none !important;
		}

		.gd-stage.reduced .gd-snail.travel.behind,
		.ml-stage.reduced .ml-snail.travel.behind,
		.sw-stage.reduced .sw-snail.travel.behind {
			transform: translateX(calc(var(--finish-x) * 0.8));
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover,
		.sw-go:hover:not(:disabled) {
			transform: none !important;
		}
	}
</style>
