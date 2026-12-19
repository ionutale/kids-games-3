<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Match the number redesign, round 2 (Picnic count-along plates iterations).
	 * Three interaction + sticker/UI iterations of the chosen round-1 mechanic C over the same four
	 * demo boards (levels 1, 4, 7 and 10), using the 10 approved shared realistic fruit.* stickers:
	 *   A Golden lakeside count-along — richer golden-hour lake picnic, ceramic plates, honey chip + rings.
	 *   B Orchard counting stand      — morning orchard, plates on a wooden stand, twig sign with flip dots,
	 *                                   honey-bee on a bead rail + number badges on every counted fruit.
	 *   C Bunny's blanket picnic      — lilac-and-blush picnic hosted by the shared face.happy bunny;
	 *                                   Bunny hops at every count with a speech bubble and cheers on a match.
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
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		type PrototypeMechanicKey
	} from '#lib/match-count-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const COUNT_FIRST_MS = 170;
	const COUNT_STEP_MS = 210;
	const COUNT_SETTLE_MS = 300;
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
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/match-count', { locale }));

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
	const glTimers = makeTimers();
	const osTimers = makeTimers();
	const bpTimers = makeTimers();

	// ── A — Golden lakeside count-along ───────────────────────────────────────
	let glBoard = $state(0);
	let glPips = $state<boolean[]>([false, false, false]);
	let glDone = $state(false);
	let glFeedback = $state<'correct' | 'wrong' | null>(null);
	let glWrong = $state<number | null>(null);
	let glRight = $state<number | null>(null);
	let glChoice = $state<number | null>(null);
	let glMisses = $state(0);
	let glActive = $state<number | null>(null);
	let glCounted = $state(0);

	const glCurrent = $derived(DEMO_BOARDS[glBoard] ?? DEMO_BOARDS[0]);
	const glPipsFull = $derived(glPips.filter(Boolean).length);
	const glBusy = $derived(glFeedback !== null || glActive !== null);
	const glStageFeedback = $derived(glFeedback ?? (glActive !== null ? 'counting' : ''));
	const glTargetDots = $derived(Array.from({ length: glCurrent.target }, (_, i) => i));
	const glLitDots = $derived(glActive !== null ? Math.min(glCounted, glCurrent.target) : 0);
	const glHelper = $derived.by(() => {
		if (glFeedback === 'correct')
			return `Counting ${glCurrent.target} — it matches the picnic card!`;
		if (glFeedback === 'wrong') {
			return `That counted ${glCounted} — the card says ${glCurrent.target}. Try another plate.`;
		}
		if (glActive !== null) {
			return glCounted > 0
				? `Counting ${glCounted}…`
				: `Counting… the card says ${glCurrent.target}.`;
		}
		return `Card says ${glCurrent.target}. Tap a plate to count its fruit.`;
	});

	function glStart(): void {
		glTimers.clear();
		glBoard = 0;
		glPips = [false, false, false];
		glDone = false;
		glFeedback = null;
		glWrong = null;
		glRight = null;
		glChoice = null;
		glMisses = 0;
		glActive = null;
		glCounted = 0;
	}
	function glCountStep(index: number, count: number, next: number): void {
		glCounted = next;
		if (next >= count) {
			glTimers.later(COUNT_SETTLE_MS, () => glResolve(index, count));
		} else {
			glTimers.later(COUNT_STEP_MS, () => glCountStep(index, count, next + 1));
		}
	}
	function glResolve(index: number, count: number): void {
		if (glDone) return;
		if (count === glCurrent.target) {
			glWrong = null;
			glRight = index;
			glFeedback = 'correct';
			glTimers.later(ADVANCE_MS, () => {
				glPips = glPips.map((done, i) => (i === glBoard ? true : done));
				glFeedback = null;
				glRight = null;
				glActive = null;
				glCounted = 0;
				if (glBoard + 1 >= DEMO_BOARDS.length) {
					glDone = true;
					glChoice = null;
				} else {
					glBoard += 1;
					glChoice = null;
				}
			});
		} else {
			glRight = null;
			glWrong = index;
			glFeedback = 'wrong';
			glMisses += 1;
			glTimers.later(WRONG_MS, () => {
				glFeedback = null;
				glWrong = null;
				glActive = null;
				glCounted = 0;
				glChoice = null;
			});
		}
	}
	function glAnswer(index: number): void {
		if (glDone || glFeedback !== null || glActive !== null) return;
		const count = glCurrent.piles[index];
		if (count === undefined) return;
		glTimers.clear();
		glChoice = count;
		glActive = index;
		glCounted = 0;
		glWrong = null;
		glRight = null;
		glFeedback = null;
		glTimers.later(COUNT_FIRST_MS, () => glCountStep(index, count, 1));
	}

	// ── B — Orchard counting stand ────────────────────────────────────────────
	let osBoard = $state(0);
	let osPips = $state<boolean[]>([false, false, false]);
	let osDone = $state(false);
	let osFeedback = $state<'correct' | 'wrong' | null>(null);
	let osWrong = $state<number | null>(null);
	let osRight = $state<number | null>(null);
	let osChoice = $state<number | null>(null);
	let osMisses = $state(0);
	let osActive = $state<number | null>(null);
	let osCounted = $state(0);

	const osCurrent = $derived(DEMO_BOARDS[osBoard] ?? DEMO_BOARDS[0]);
	const osPipsFull = $derived(osPips.filter(Boolean).length);
	const osBusy = $derived(osFeedback !== null || osActive !== null);
	const osStageFeedback = $derived(osFeedback ?? (osActive !== null ? 'counting' : ''));
	const osTargetDots = $derived(Array.from({ length: osCurrent.target }, (_, i) => i));
	const osLitDots = $derived(osActive !== null ? Math.min(osCounted, osCurrent.target) : 0);
	const osMaxPile = $derived(Math.max(...osCurrent.piles));
	const osBeadSlots = $derived(
		Array.from({ length: osMaxPile }, (_, i) => ({
			i,
			pos: ((i + 0.5) / osMaxPile) * 100,
			on: osActive !== null && i < osCounted
		}))
	);
	const osBeePos = $derived(
		osActive !== null && osCounted > 0 ? ((osCounted - 0.5) / osMaxPile) * 100 : 4
	);
	const osHelper = $derived.by(() => {
		if (osFeedback === 'correct') return `Counting ${osCurrent.target} — it matches the sign!`;
		if (osFeedback === 'wrong') {
			return `That counted ${osCounted} — the sign says ${osCurrent.target}. Try another plate.`;
		}
		if (osActive !== null) {
			return osCounted > 0
				? `Bee counts ${osCounted}…`
				: `Counting… the sign says ${osCurrent.target}.`;
		}
		return `Sign says ${osCurrent.target}. Tap a plate — the bee adds a bead for each fruit.`;
	});

	function osStart(): void {
		osTimers.clear();
		osBoard = 0;
		osPips = [false, false, false];
		osDone = false;
		osFeedback = null;
		osWrong = null;
		osRight = null;
		osChoice = null;
		osMisses = 0;
		osActive = null;
		osCounted = 0;
	}
	function osCountStep(index: number, count: number, next: number): void {
		osCounted = next;
		if (next >= count) {
			osTimers.later(COUNT_SETTLE_MS, () => osResolve(index, count));
		} else {
			osTimers.later(COUNT_STEP_MS, () => osCountStep(index, count, next + 1));
		}
	}
	function osResolve(index: number, count: number): void {
		if (osDone) return;
		if (count === osCurrent.target) {
			osWrong = null;
			osRight = index;
			osFeedback = 'correct';
			osTimers.later(ADVANCE_MS, () => {
				osPips = osPips.map((done, i) => (i === osBoard ? true : done));
				osFeedback = null;
				osRight = null;
				osActive = null;
				osCounted = 0;
				if (osBoard + 1 >= DEMO_BOARDS.length) {
					osDone = true;
					osChoice = null;
				} else {
					osBoard += 1;
					osChoice = null;
				}
			});
		} else {
			osRight = null;
			osWrong = index;
			osFeedback = 'wrong';
			osMisses += 1;
			osTimers.later(WRONG_MS, () => {
				osFeedback = null;
				osWrong = null;
				osActive = null;
				osCounted = 0;
				osChoice = null;
			});
		}
	}
	function osAnswer(index: number): void {
		if (osDone || osFeedback !== null || osActive !== null) return;
		const count = osCurrent.piles[index];
		if (count === undefined) return;
		osTimers.clear();
		osChoice = count;
		osActive = index;
		osCounted = 0;
		osWrong = null;
		osRight = null;
		osFeedback = null;
		osTimers.later(COUNT_FIRST_MS, () => osCountStep(index, count, 1));
	}

	// ── C — Bunny's blanket picnic ────────────────────────────────────────────
	let bpBoard = $state(0);
	let bpPips = $state<boolean[]>([false, false, false]);
	let bpDone = $state(false);
	let bpFeedback = $state<'correct' | 'wrong' | null>(null);
	let bpWrong = $state<number | null>(null);
	let bpRight = $state<number | null>(null);
	let bpChoice = $state<number | null>(null);
	let bpMisses = $state(0);
	let bpActive = $state<number | null>(null);
	let bpCounted = $state(0);

	const bpCurrent = $derived(DEMO_BOARDS[bpBoard] ?? DEMO_BOARDS[0]);
	const bpPipsFull = $derived(bpPips.filter(Boolean).length);
	const bpBusy = $derived(bpFeedback !== null || bpActive !== null);
	const bpStageFeedback = $derived(bpFeedback ?? (bpActive !== null ? 'counting' : ''));
	const bpTargetDots = $derived(Array.from({ length: bpCurrent.target }, (_, i) => i));
	const bpLitDots = $derived(bpActive !== null ? Math.min(bpCounted, bpCurrent.target) : 0);
	const bpBunnyKey = $derived(`${bpActive ?? 'idle'}-${bpCounted}-${bpFeedback ?? 'calm'}`);
	const bpHop = $derived(bpActive !== null && bpCounted > 0 && bpFeedback === null);
	const bpCheer = $derived(bpFeedback === 'correct' && bpRight !== null);
	const bpOops = $derived(bpFeedback === 'wrong' && bpWrong !== null);
	const bpHelper = $derived.by(() => {
		if (bpFeedback === 'correct') return `Bunny counted ${bpCurrent.target} — it matches the card!`;
		if (bpFeedback === 'wrong') {
			return `That counted ${bpCounted} — the card says ${bpCurrent.target}. Try another plate.`;
		}
		if (bpActive !== null) {
			return bpCounted > 0
				? `Bunny counts ${bpCounted}…`
				: `Bunny is counting… the card says ${bpCurrent.target}.`;
		}
		return `Card says ${bpCurrent.target}. Tap a plate and count along with Bunny.`;
	});

	function bpStart(): void {
		bpTimers.clear();
		bpBoard = 0;
		bpPips = [false, false, false];
		bpDone = false;
		bpFeedback = null;
		bpWrong = null;
		bpRight = null;
		bpChoice = null;
		bpMisses = 0;
		bpActive = null;
		bpCounted = 0;
	}
	function bpCountStep(index: number, count: number, next: number): void {
		bpCounted = next;
		if (next >= count) {
			bpTimers.later(COUNT_SETTLE_MS, () => bpResolve(index, count));
		} else {
			bpTimers.later(COUNT_STEP_MS, () => bpCountStep(index, count, next + 1));
		}
	}
	function bpResolve(index: number, count: number): void {
		if (bpDone) return;
		if (count === bpCurrent.target) {
			bpWrong = null;
			bpRight = index;
			bpFeedback = 'correct';
			bpTimers.later(ADVANCE_MS, () => {
				bpPips = bpPips.map((done, i) => (i === bpBoard ? true : done));
				bpFeedback = null;
				bpRight = null;
				bpActive = null;
				bpCounted = 0;
				if (bpBoard + 1 >= DEMO_BOARDS.length) {
					bpDone = true;
					bpChoice = null;
				} else {
					bpBoard += 1;
					bpChoice = null;
				}
			});
		} else {
			bpRight = null;
			bpWrong = index;
			bpFeedback = 'wrong';
			bpMisses += 1;
			bpTimers.later(WRONG_MS, () => {
				bpFeedback = null;
				bpWrong = null;
				bpActive = null;
				bpCounted = 0;
				bpChoice = null;
			});
		}
	}
	function bpAnswer(index: number): void {
		if (bpDone || bpFeedback !== null || bpActive !== null) return;
		const count = bpCurrent.piles[index];
		if (count === undefined) return;
		bpTimers.clear();
		bpChoice = count;
		bpActive = index;
		bpCounted = 0;
		bpWrong = null;
		bpRight = null;
		bpFeedback = null;
		bpTimers.later(COUNT_FIRST_MS, () => bpCountStep(index, count, 1));
	}

	// ── Switcher ──────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function startVariant(key: PrototypeMechanicKey): void {
		if (key === 'A') glStart();
		else if (key === 'B') osStart();
		else bpStart();
	}
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			glTimers.clear();
			osTimers.clear();
			bpTimers.clear();
			iteration = key;
			startVariant(key);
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
		if (event.altKey || event.ctrlKey || event.metaKey) return;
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
		glTimers.clear();
		osTimers.clear();
		bpTimers.clear();
		startVariant(iteration);
	}
	onDestroy(() => {
		glTimers.clear();
		osTimers.clear();
		bpTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: glDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${glBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: glDone
					? '—'
					: glFeedback === 'correct' && glChoice !== null
						? `${glCurrent.target} = ${glChoice}`
						: glFeedback === 'wrong' && glChoice !== null
							? `${glCurrent.target} ≠ ${glChoice}`
							: `${glCurrent.target} = ?`,
				progress: glDone ? '—' : `${glPipsFull} / 3`,
				choice: glChoice !== null ? String(glChoice) : '—',
				result: glDone ? 'done' : glActive !== null ? (glFeedback ?? 'counting') : 'idle',
				misses: glMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: osDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${osBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: osDone
					? '—'
					: osFeedback === 'correct' && osChoice !== null
						? `${osCurrent.target} = ${osChoice}`
						: osFeedback === 'wrong' && osChoice !== null
							? `${osCurrent.target} ≠ ${osChoice}`
							: `${osCurrent.target} = ?`,
				progress: osDone ? '—' : `${osPipsFull} / 3`,
				choice: osChoice !== null ? String(osChoice) : '—',
				result: osDone ? 'done' : osActive !== null ? (osFeedback ?? 'counting') : 'idle',
				misses: osMisses
			};
		}
		return {
			board: bpDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${bpBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: bpDone
				? '—'
				: bpFeedback === 'correct' && bpChoice !== null
					? `${bpCurrent.target} = ${bpChoice}`
					: bpFeedback === 'wrong' && bpChoice !== null
						? `${bpCurrent.target} ≠ ${bpChoice}`
						: `${bpCurrent.target} = ?`,
			progress: bpDone ? '—' : `${bpPipsFull} / 3`,
			choice: bpChoice !== null ? String(bpChoice) : '—',
			result: bpDone ? 'done' : bpActive !== null ? (bpFeedback ?? 'counting') : 'idle',
			misses: bpMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Match the number redesign round 2 (3 iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Match the number — round 2 iterations</h1>
		<p>
			Learning goal: <strong>{m.match_desc()}</strong> The existing game shows a number and the
			child taps the pile with that many fruit. Existing game: kind
			<code>choice</code>
			with native <code>fruitGroup</code>, prompt <code>&lt;number&gt; — match_tap</code>
			({m.match_tap()}) and hint <code>match_hint</code> ({m.match_hint()}). Round 1 picked
			<strong>C — Picnic count-along plates</strong>: tap a plate and its fruit count up one by one
			with a honey count chip 1…n, counted rings and lit target dots while every plate stays locked;
			green + 6 sparks + <code>correctTap</code> or coral + helper + 900 ms lock, honey pip after
			the 1040 ms hold. Same four demo boards mirror the level ladder — Board 1 Level 1 / apple /
			target 2 (piles 2, 1), Board 2 Level 4 / banana / target 4 (piles 2, 4, 1), Board 3 Level 7 /
			lemon / target 5 (piles 4, 5, 6), Board 4 Level 10 / watermelon / target 6 (piles 5, 6, 4) —
			using the 10 approved shared realistic <code>fruit.*</code>
			stickers (no new stickers or art keys in this iteration round; all 10 shared fruits in the tray
			below), and C reuses the shared realistic <code>face.happy</code> bunny. Three interaction +
			sticker/UI iterations of the chosen picnic plates:
			<strong>A Golden lakeside count-along</strong>
			— the round-1 lakeside enriched into a golden-hour storybook picnic (low amber sun, drifting clouds,
			golden hills, teal lake with a two-sail boat, lily pads, four cattails, seven twinkling lantern
			bulbs, butterflies, blue gingham blanket, wicker hamper with peeking cloth, honey jar, folded “Picnic
			number” card) with ceramic honey-rim plates; tapping a plate runs the automatic count-along with
			a honey chip 1…n, counted rings, lit card dots and a honey pip per board.
			<strong>B Orchard counting stand</strong>
			— a fresh morning orchard meadow (sun, clouds, layered green hills, picket fence, apple trees, fluttering
			butterflies, grass tufts, daisies, red gingham blanket) where plates sit on a wooden counting stand:
			the number hangs on a twig sign with flip dots, a honey-bee slides along a bead rail adding one
			bead per counted fruit, and every counted fruit carries its own number badge 1…n.
			<strong>C Bunny's blanket picnic</strong>
			— a soft lilac-and-blush garden picnic (pastel bunting, glowing sun, clouds, lilac hills, meadow,
			daisies, butterflies, pink gingham blanket, polka teapot, scalloped invitation card) hosted by the
			shared realistic smiling bunny sticker sitting on the blanket: as a plate counts, Bunny hops at
			every step with a speech bubble showing the running number, counted fruit wear honey-petal rings
			and lit dots, and a right match sends Bunny cheering. All three keep the same calm loop: wrong plates
			show coral + <code>tryAgain</code> “Try again!” with an explanatory helper and a 900 ms lock
			(no fail state, misses counted); right plates show green + 6 sparkles +
			<code>correctTap</code> “Yes!”, and the honey pip waits through the 1040 ms hold before filling
			and advancing; done screens have Confetti + realistic apple &amp; watermelon cues + 3 stars + Play
			again. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Match the number round 2 iterations">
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
			{#if iteration === 'A'}
				{#if glDone}
					<div class="proto-done">
						<Confetti />
						<div class="gl-win-art" aria-hidden="true">
							<span class="gl-win-cue"><FruitArt fruit="apple" /></span>
							<span class="gl-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('A').doneTitle}</h2>
						<p>{iterationConfig('A').doneSubtitle}</p>
						<div class="gl-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={glStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {glBoard + 1} of {TOTAL_DEMO_BOARDS} · {glCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{iterationConfig('A').subtitle}</p>
					<p class="gl-helper" class:good={glFeedback === 'correct'} aria-live="polite">
						{glHelper}
					</p>
					<div class="gl-pips" aria-hidden="true">
						{#each glPips as done, index (index)}
							<span class="gl-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="gl-stage" data-feedback={glStageFeedback} data-board={glBoard + 1}>
						<span class="gl-sky" aria-hidden="true"></span>
						<span class="gl-sun" aria-hidden="true"></span>
						<span class="gl-cloud c1" aria-hidden="true"></span>
						<span class="gl-cloud c2" aria-hidden="true"></span>
						<span class="gl-hill back" aria-hidden="true"></span>
						<span class="gl-hill front" aria-hidden="true"></span>
						<span class="gl-lake" aria-hidden="true"></span>
						<span class="gl-boat" aria-hidden="true">
							<i class="gl-boat-hull"></i>
							<i class="gl-boat-mast"></i>
							<i class="gl-boat-sail main"></i>
							<i class="gl-boat-sail jib"></i>
						</span>
						<i class="gl-pad p1" aria-hidden="true"></i>
						<i class="gl-pad p2" aria-hidden="true"></i>
						<i class="gl-reed r1" aria-hidden="true"></i>
						<i class="gl-reed r2" aria-hidden="true"></i>
						<i class="gl-reed r3" aria-hidden="true"></i>
						<i class="gl-reed r4" aria-hidden="true"></i>
						<i class="gl-butterfly b1" aria-hidden="true"></i>
						<i class="gl-butterfly b2" aria-hidden="true"></i>
						<span class="gl-lights" aria-hidden="true">
							{#each Array.from({ length: 7 }, (_, i) => i) as i (i)}
								<i class="gl-bulb"></i>
							{/each}
						</span>
						<span class="gl-blanket" aria-hidden="true"></span>
						<i class="gl-flower f1" aria-hidden="true"></i>
						<i class="gl-flower f2" aria-hidden="true"></i>
						<i class="gl-flower f3" aria-hidden="true"></i>
						<i class="gl-flower f4" aria-hidden="true"></i>
						<div class="gl-card">
							<span class="gl-card-tag" aria-hidden="true">Picnic number</span>
							<strong class="gl-card-num">{glCurrent.target}</strong>
							<span class="gl-card-dots" aria-hidden="true">
								{#each glTargetDots as dot (dot)}
									<i class="gl-dot" class:lit={dot < glLitDots}></i>
								{/each}
							</span>
						</div>
						<span class="gl-hamper" aria-hidden="true">
							<i class="gl-hamper-cloth"></i>
							<i class="gl-hamper-handle"></i>
							<i class="gl-hamper-lid"></i>
						</span>
						<span class="gl-jar" aria-hidden="true">
							<i class="gl-jar-body"></i>
							<i class="gl-jar-lid"></i>
						</span>
						<div class="gl-plates" role="group" aria-label="Plates of fruit">
							{#each glCurrent.piles as count, index (index)}
								<button
									class="gl-plate"
									class:counting={glActive === index && glFeedback === null}
									class:good={glFeedback === 'correct' && glRight === index}
									class:wrong={glFeedback === 'wrong' && glWrong === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={glBusy}
									aria-label={`Plate with ${count} fruit`}
									onclick={() => glAnswer(index)}
								>
									<span class="gl-fruits">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<span class="gl-fruit" class:counted={glActive === index && i < glCounted}>
												<FruitArt fruit={glCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									{#if glActive === index && glCounted > 0}
										{#key glCounted}
											<span class="gl-chip" aria-hidden="true">{glCounted}</span>
										{/key}
									{/if}
									{#if glFeedback === 'correct' && glRight === index}
										<span class="gl-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="gl-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={glFeedback === 'correct'}
						class:retry={glFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if glFeedback === 'correct'}{m.correctTap()}{:else if glFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if osDone}
					<div class="proto-done">
						<Confetti />
						<div class="os-win-art" aria-hidden="true">
							<span class="os-win-cue"><FruitArt fruit="apple" /></span>
							<span class="os-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('B').doneTitle}</h2>
						<p>{iterationConfig('B').doneSubtitle}</p>
						<div class="os-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={osStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {osBoard + 1} of {TOTAL_DEMO_BOARDS} · {osCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{iterationConfig('B').subtitle}</p>
					<p class="os-helper" class:good={osFeedback === 'correct'} aria-live="polite">
						{osHelper}
					</p>
					<div class="os-pips" aria-hidden="true">
						{#each osPips as done, index (index)}
							<span class="os-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="os-stage" data-feedback={osStageFeedback} data-board={osBoard + 1}>
						<span class="os-sky" aria-hidden="true"></span>
						<span class="os-sun" aria-hidden="true"></span>
						<span class="os-cloud c1" aria-hidden="true"></span>
						<span class="os-cloud c2" aria-hidden="true"></span>
						<span class="os-hill back" aria-hidden="true"></span>
						<span class="os-hill front" aria-hidden="true"></span>
						<span class="os-grass" aria-hidden="true"></span>
						<span class="os-fence" aria-hidden="true"></span>
						<span class="os-tree left" aria-hidden="true">
							<i class="os-trunk"></i>
							<i class="os-canopy c1"></i>
							<i class="os-canopy c2"></i>
							<i class="os-canopy c3"></i>
							<i class="os-apple a1"></i>
							<i class="os-apple a2"></i>
							<i class="os-apple a3"></i>
						</span>
						<span class="os-tree right" aria-hidden="true">
							<i class="os-trunk"></i>
							<i class="os-canopy c1"></i>
							<i class="os-canopy c2"></i>
							<i class="os-canopy c3"></i>
							<i class="os-apple a1"></i>
							<i class="os-apple a2"></i>
							<i class="os-apple a3"></i>
							<i class="os-apple a4"></i>
						</span>
						<i class="os-butterfly b1" aria-hidden="true"></i>
						<i class="os-butterfly b2" aria-hidden="true"></i>
						<i class="os-tuft t1" aria-hidden="true"></i>
						<i class="os-tuft t2" aria-hidden="true"></i>
						<i class="os-tuft t3" aria-hidden="true"></i>
						<i class="os-flower f1" aria-hidden="true"></i>
						<i class="os-flower f2" aria-hidden="true"></i>
						<i class="os-flower f3" aria-hidden="true"></i>
						<i class="os-flower f4" aria-hidden="true"></i>
						<span class="os-blanket" aria-hidden="true"></span>
						<div class="os-sign">
							<span class="os-rope r1" aria-hidden="true"></span>
							<span class="os-rope r2" aria-hidden="true"></span>
							<span class="os-sign-board">
								<span class="os-sign-tag" aria-hidden="true">Orchard number</span>
								<strong class="os-sign-num">{osCurrent.target}</strong>
								<span class="os-sign-dots" aria-hidden="true">
									{#each osTargetDots as dot (dot)}
										<i class="os-dot" class:lit={dot < osLitDots}></i>
									{/each}
								</span>
							</span>
						</div>
						<div class="os-stand">
							<span class="os-rail" aria-hidden="true">
								<i class="os-rail-wire"></i>
								{#each osBeadSlots as slot (slot.i)}
									<i class="os-bead" class:on={slot.on} style={`--pos:${slot.pos}%`}></i>
								{/each}
								<span class="os-bee" class:flying={osActive !== null} style={`--pos:${osBeePos}%`}>
									<i class="os-bee-wing w1"></i>
									<i class="os-bee-wing w2"></i>
								</span>
							</span>
							<div class="os-plates" role="group" aria-label="Plates of fruit">
								{#each osCurrent.piles as count, index (index)}
									<button
										class="os-plate"
										class:counting={osActive === index && osFeedback === null}
										class:good={osFeedback === 'correct' && osRight === index}
										class:wrong={osFeedback === 'wrong' && osWrong === index}
										data-count={count}
										data-pile={index}
										type="button"
										disabled={osBusy}
										aria-label={`Plate with ${count} fruit`}
										onclick={() => osAnswer(index)}
									>
										<span class="os-fruits">
											{#each Array.from({ length: count }, (_, i) => i) as i (i)}
												<span class="os-fruit" class:counted={osActive === index && i < osCounted}>
													<FruitArt fruit={osCurrent.fruit} {i} />
													{#if osActive === index && i < osCounted}
														<span class="os-badge" aria-hidden="true">{i + 1}</span>
													{/if}
												</span>
											{/each}
										</span>
										{#if osFeedback === 'correct' && osRight === index}
											<span class="os-burst" aria-hidden="true">
												{#each SPARKS as spark, i (i)}
													<i
														class="os-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
							</div>
							<i class="os-stand-leg l" aria-hidden="true"></i>
							<i class="os-stand-leg r" aria-hidden="true"></i>
						</div>
					</div>
					<p
						class="feedback"
						class:good={osFeedback === 'correct'}
						class:retry={osFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if osFeedback === 'correct'}{m.correctTap()}{:else if osFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if bpDone}
					<div class="proto-done">
						<Confetti />
						<div class="bp-win-art" aria-hidden="true">
							<span class="bp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="bp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{iterationConfig('C').doneTitle}</h2>
						<p>{iterationConfig('C').doneSubtitle}</p>
						<div class="bp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={bpStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bpBoard + 1} of {TOTAL_DEMO_BOARDS} · {bpCurrent.label}</p>
					<h2 class="proto-title">{m.match_name()}</h2>
					<p class="proto-sub">{iterationConfig('C').subtitle}</p>
					<p class="bp-helper" class:good={bpFeedback === 'correct'} aria-live="polite">
						{bpHelper}
					</p>
					<div class="bp-pips" aria-hidden="true">
						{#each bpPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bp-stage" data-feedback={bpStageFeedback} data-board={bpBoard + 1}>
						<span class="bp-sky" aria-hidden="true"></span>
						<span class="bp-sun" aria-hidden="true"></span>
						<span class="bp-cloud c1" aria-hidden="true"></span>
						<span class="bp-cloud c2" aria-hidden="true"></span>
						<span class="bp-hill back" aria-hidden="true"></span>
						<span class="bp-hill front" aria-hidden="true"></span>
						<span class="bp-grass" aria-hidden="true"></span>
						<span class="bp-bunting" aria-hidden="true">
							{#each Array.from({ length: 9 }, (_, i) => i) as i (i)}
								<i class="bp-flag"></i>
							{/each}
						</span>
						<i class="bp-butterfly b1" aria-hidden="true"></i>
						<i class="bp-butterfly b2" aria-hidden="true"></i>
						<span class="bp-blanket" aria-hidden="true"></span>
						<i class="bp-flower f1" aria-hidden="true"></i>
						<i class="bp-flower f2" aria-hidden="true"></i>
						<i class="bp-flower f3" aria-hidden="true"></i>
						<i class="bp-flower f4" aria-hidden="true"></i>
						<div class="bp-card">
							<span class="bp-card-tag" aria-hidden="true">Bunny's number</span>
							<strong class="bp-card-num">{bpCurrent.target}</strong>
							<span class="bp-card-dots" aria-hidden="true">
								{#each bpTargetDots as dot (dot)}
									<i class="bp-dot" class:lit={dot < bpLitDots}></i>
								{/each}
							</span>
						</div>
						<span class="bp-teapot" aria-hidden="true">
							<i class="bp-teapot-handle"></i>
							<i class="bp-teapot-spout"></i>
							<i class="bp-teapot-body"></i>
							<i class="bp-teapot-lid"></i>
						</span>
						{#key bpBunnyKey}
							<div class="bp-bunny" class:hop={bpHop} class:cheer={bpCheer} class:oops={bpOops}>
								{#if bpActive !== null && bpCounted > 0}
									<span
										class="bp-bubble"
										class:good={bpFeedback === 'correct'}
										class:retry={bpFeedback === 'wrong'}
										aria-hidden="true"
									>
										{bpCounted}
									</span>
								{/if}
								<BunnyFace emotion="happy" />
							</div>
						{/key}
						<div class="bp-plates" role="group" aria-label="Plates of fruit">
							{#each bpCurrent.piles as count, index (index)}
								<button
									class="bp-plate"
									class:counting={bpActive === index && bpFeedback === null}
									class:good={bpFeedback === 'correct' && bpRight === index}
									class:wrong={bpFeedback === 'wrong' && bpWrong === index}
									data-count={count}
									data-pile={index}
									type="button"
									disabled={bpBusy}
									aria-label={`Plate with ${count} fruit`}
									onclick={() => bpAnswer(index)}
								>
									<span class="bp-fruits">
										{#each Array.from({ length: count }, (_, i) => i) as i (i)}
											<span class="bp-fruit" class:counted={bpActive === index && i < bpCounted}>
												<FruitArt fruit={bpCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									{#if bpFeedback === 'correct' && bpRight === index}
										<span class="bp-burst" aria-hidden="true">
											{#each SPARKS as spark, i (i)}
												<i
													class="bp-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={bpFeedback === 'correct'}
						class:retry={bpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if bpFeedback === 'correct'}{m.correctTap()}{:else if bpFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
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
					<dt>Boards</dt>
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

	<section class="proto-tray" aria-label="Fruits in Match the number">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this iteration
				round) plus the shared realistic bunny <code>face.happy</code> sticker in C — legacy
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

	.gl-win-art,
	.os-win-art,
	.bp-win-art {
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

	.gl-win-art {
		border-color: #e3c07f;
		background: linear-gradient(180deg, #fffdf6, #fff3dc);
	}

	.os-win-art {
		border-color: #b98548;
		background: linear-gradient(180deg, #fffdf6, #f8ecd6);
	}

	.bp-win-art {
		border-color: #f0a9b8;
		background: linear-gradient(180deg, #fffdfb, #ffeef3);
	}

	.gl-win-cue,
	.os-win-cue,
	.bp-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.gl-win-cue :global(svg),
	.os-win-cue :global(svg),
	.bp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gl-win-stars,
	.os-win-stars,
	.bp-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.gl-win-stars span:nth-child(2),
	.os-win-stars span:nth-child(2),
	.bp-win-stars span:nth-child(2) {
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

	/* ── Shared helpers, pips, bursts, sparks ───────────────────────────────── */
	.gl-helper,
	.os-helper,
	.bp-helper {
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

	.gl-helper.good,
	.os-helper.good,
	.bp-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.gl-pips,
	.os-pips,
	.bp-pips {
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

	.gl-pip,
	.os-pip,
	.bp-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.gl-pip.full,
	.os-pip.full,
	.bp-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.gl-pip.full::before,
	.os-pip.full::before,
	.bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.gl-burst,
	.os-burst,
	.bp-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 9;
		pointer-events: none;
	}

	.gl-spark,
	.os-spark,
	.bp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.gl-spark {
		background: #f5b326;
		animation-name: gl-spark;
	}

	.os-spark {
		background: #f5b326;
		animation-name: os-spark;
	}

	.bp-spark {
		background: #f5b326;
		animation-name: bp-spark;
	}

	.gl-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.gl-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.os-spark:nth-child(even) {
		background: #e4574f;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.os-spark:nth-child(3n) {
		background: #7ec8a8;
		box-shadow: 0 0 0 2px #dff5ea;
	}

	.bp-spark:nth-child(even) {
		background: #ff9db0;
		box-shadow: 0 0 0 2px #ffe4ea;
	}

	.bp-spark:nth-child(3n) {
		background: #b8a4f0;
		box-shadow: 0 0 0 2px #ece5ff;
	}

	/* ══ A — Golden lakeside count-along ════════════════════════════════════ */
	.gl-stage {
		position: relative;
		min-height: 31rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #e6c48e;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fde3b8;
	}

	.gl-sky {
		position: absolute;
		inset: 0 0 52% 0;
		background: linear-gradient(180deg, #f4c28a 0%, #ffe1b4 60%, #ffeccb 100%);
		pointer-events: none;
		z-index: 0;
	}

	.gl-sun {
		position: absolute;
		left: 1.5rem;
		top: 2.35rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fff7cf 0 34%, #ffc65a 64%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 212, 130, 0.42),
			0 0 0 1.05rem rgba(255, 212, 130, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.gl-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #fff7ea;
		box-shadow:
			1rem 0.14rem 0 -0.08rem #fff7ea,
			-0.8rem 0.2rem 0 -0.18rem #fff7ea;
		opacity: 0.92;
		animation: gl-cloud-drift 10.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.gl-cloud.c1 {
		left: 5.9rem;
		top: 1.35rem;
	}

	.gl-cloud.c2 {
		right: 1.8rem;
		top: 2.95rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.gl-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.gl-hill.back {
		top: 15.5%;
		height: 15%;
		background: linear-gradient(180deg, #dcc58b, #c0a468);
		z-index: 0;
	}

	.gl-hill.front {
		top: 21%;
		height: 12%;
		background: linear-gradient(180deg, #c6b175, #a3935b);
		z-index: 0;
	}

	.gl-lake {
		position: absolute;
		left: 0;
		right: 0;
		top: 33%;
		height: 17%;
		background: linear-gradient(180deg, #6fb6d0 0%, #458fb0 55%, #6cc0d8 100%);
		z-index: 1;
		pointer-events: none;
	}

	.gl-lake::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			0deg,
			transparent 0 0.55rem,
			rgba(255, 255, 255, 0.28) 0.55rem 0.68rem
		);
		opacity: 0.8;
	}

	.gl-boat {
		position: absolute;
		left: 61%;
		top: 33.2%;
		width: 3.6rem;
		height: 2.3rem;
		z-index: 2;
		pointer-events: none;
		animation: gl-boat-rock 5.2s ease-in-out infinite alternate;
	}

	.gl-boat-hull {
		position: absolute;
		left: 0;
		bottom: 0;
		width: 3.6rem;
		height: 0.78rem;
		background: linear-gradient(180deg, #d9773d, #b85f2f);
		clip-path: polygon(5% 0, 95% 0, 82% 100%, 18% 100%);
	}

	.gl-boat-mast {
		position: absolute;
		left: 1.7rem;
		bottom: 0.72rem;
		width: 0.14rem;
		height: 1.55rem;
		border-radius: 2px;
		background: #8a5a2b;
	}

	.gl-boat-sail {
		position: absolute;
		bottom: 0.78rem;
	}

	.gl-boat-sail.main {
		left: 1.86rem;
		width: 1.3rem;
		height: 1.42rem;
		background: linear-gradient(180deg, #fffaf0, #f4dfbd);
		clip-path: polygon(0 0, 86% 100%, 0 100%);
	}

	.gl-boat-sail.jib {
		left: 0.7rem;
		width: 0.98rem;
		height: 1.08rem;
		background: linear-gradient(180deg, #f6a08e, #e57a6a);
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
	}

	.gl-pad {
		position: absolute;
		width: 1.1rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #6fbf8a;
		border: 1.5px solid #4f9f6b;
		box-shadow: inset 0 0.06rem 0 rgba(255, 255, 255, 0.4);
		z-index: 2;
		pointer-events: none;
	}

	.gl-pad.p1 {
		left: 27%;
		top: 43.2%;
	}

	.gl-pad.p2 {
		left: 43%;
		top: 45.2%;
		width: 0.84rem;
	}

	.gl-pad.p2::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.42rem;
		height: 0.42rem;
		margin-left: -0.21rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd66e 0 30%, #ff9db0 34% 100%);
	}

	.gl-reed {
		position: absolute;
		z-index: 2;
		width: 0.16rem;
		height: 2.5rem;
		top: 38.6%;
		border-radius: 999px;
		background: #5e9f63;
		pointer-events: none;
	}

	.gl-reed::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.42rem;
		height: 1.1rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713a, #7d4d24);
	}

	.gl-reed.r1 {
		left: 1.05rem;
		transform: rotate(-5deg);
	}

	.gl-reed.r2 {
		left: 1.75rem;
		height: 2.1rem;
		top: 40%;
		transform: rotate(5deg);
	}

	.gl-reed.r3 {
		right: 1.1rem;
		height: 2.2rem;
		top: 39.6%;
		transform: rotate(4deg);
	}

	.gl-reed.r4 {
		right: 1.85rem;
		height: 1.9rem;
		top: 41%;
		transform: rotate(-4deg);
	}

	.gl-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.6rem;
		pointer-events: none;
		background:
			radial-gradient(circle at 26% 46%, #ffd66e 0 32%, transparent 34%),
			radial-gradient(circle at 74% 46%, #ff9db0 0 32%, transparent 34%);
		animation: gl-flutter 3.8s ease-in-out infinite alternate;
	}

	.gl-butterfly.b1 {
		right: 22%;
		top: 27%;
	}

	.gl-butterfly.b2 {
		left: 23%;
		top: 24.5%;
		transform: scale(0.82);
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.gl-lights {
		position: absolute;
		left: 6%;
		right: 6%;
		top: 0.42rem;
		height: 2.6rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 5;
		pointer-events: none;
	}

	.gl-lights::before {
		content: '';
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 1.4rem;
		border-top: 2.5px solid #a9713a;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gl-bulb {
		position: relative;
		width: 1.02rem;
		height: 1.3rem;
		margin-top: 0.2rem;
		border-radius: 46% 46% 50% 50%;
		background: radial-gradient(circle at 36% 32%, #fff7d0 0 26%, #ffc35a 60%, #f2953f);
		box-shadow: 0 0 0.65rem rgba(255, 190, 95, 0.75);
		animation: gl-twinkle 3.6s ease-in-out infinite alternate;
	}

	.gl-bulb:nth-child(2),
	.gl-bulb:nth-child(5) {
		margin-top: 0.7rem;
		background: radial-gradient(circle at 36% 32%, #fff1f0 0 26%, #ff9d94 60%, #ef6f64);
		box-shadow: 0 0 0.65rem rgba(255, 150, 140, 0.7);
		animation-delay: -1.2s;
	}

	.gl-bulb:nth-child(3),
	.gl-bulb:nth-child(6) {
		margin-top: 0.95rem;
		background: radial-gradient(circle at 36% 32%, #eefcff 0 26%, #8fd6ef 60%, #5bb6da);
		box-shadow: 0 0 0.65rem rgba(140, 215, 240, 0.7);
		animation-delay: -2.2s;
	}

	.gl-bulb:nth-child(4) {
		margin-top: 1.05rem;
		animation-delay: -0.6s;
	}

	.gl-bulb:nth-child(7) {
		animation-delay: -2.8s;
	}

	.gl-blanket {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 47.5%;
		bottom: 3%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#b7d9ef 0 25%, #f2faff 0 50%) 0 0 / 1.55rem 1.55rem;
		border: 2.5px solid #fff8ee;
		box-shadow: 0 0.4rem 0.85rem rgba(60, 80, 90, 0.2);
		transform: rotate(-0.7deg);
		z-index: 3;
		pointer-events: none;
	}

	.gl-blanket::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px dashed rgba(255, 255, 255, 0.85);
		border-radius: 0.9rem;
	}

	.gl-flower {
		position: absolute;
		z-index: 5;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		pointer-events: none;
	}

	.gl-flower.f1 {
		left: 7%;
		bottom: 1.1rem;
	}

	.gl-flower.f2 {
		right: 6%;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.gl-flower.f3 {
		left: 8.5%;
		top: 58%;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.gl-flower.f4 {
		left: 31%;
		top: 47.6%;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.gl-card {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		min-width: 6.4rem;
		margin-top: 9.1rem;
		padding: 0.62rem 1.05rem 0.48rem;
		border-radius: 0.55rem 0.55rem 0.85rem 0.85rem;
		border: 2.5px solid #e3c79e;
		border-top-width: 0.62rem;
		border-top-color: #f3d9b0;
		background: linear-gradient(180deg, #fffdf7, #fff5e2);
		box-shadow: 0 0.3rem 0.65rem rgba(70, 60, 40, 0.22);
		transform: rotate(-1.2deg);
		color: #4a342e;
	}

	.gl-card-tag {
		position: absolute;
		top: -0.92rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.16rem 0.55rem;
		border-radius: 999px;
		background: #f5a623;
		border: 1.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 0.55rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1.25;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 #a3691c;
	}

	.gl-card-num {
		font-size: 2.55rem;
		font-weight: 900;
		line-height: 1;
	}

	.gl-card-dots {
		display: flex;
		gap: 0.16rem;
	}

	.gl-dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 1.5px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.gl-dot.lit {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: scale(1.12);
	}

	.gl-hamper {
		position: absolute;
		right: 0.95rem;
		top: 46.2%;
		z-index: 5;
		width: 4.5rem;
		height: 3.05rem;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(90deg, rgba(118, 72, 28, 0.28) 0 2px, transparent 2px 0.55rem),
			repeating-linear-gradient(0deg, rgba(255, 236, 200, 0.35) 0 2px, transparent 2px 0.48rem),
			linear-gradient(180deg, #e0ac6c, #c48a4f);
		box-shadow:
			0 0.28rem 0 #7d4d24,
			0 0.45rem 0.7rem rgba(60, 40, 20, 0.22);
		pointer-events: none;
	}

	.gl-hamper-cloth {
		position: absolute;
		left: -0.34rem;
		top: -0.86rem;
		width: 1.7rem;
		height: 0.95rem;
		border-radius: 0.2rem;
		background: repeating-conic-gradient(#f08a78 0 25%, #fff1e3 0 50%) 0 0 / 0.42rem 0.42rem;
		border: 2px solid #d97768;
		transform: rotate(-9deg);
		clip-path: polygon(0 0, 100% 0, 82% 100%, 0 86%);
		z-index: 3;
	}

	.gl-hamper-handle {
		position: absolute;
		left: 50%;
		top: -1.66rem;
		width: 1.9rem;
		height: 1.15rem;
		margin-left: -0.95rem;
		border: 3px solid #a9713a;
		border-bottom: 0;
		border-radius: 999px 999px 0 0;
		box-sizing: border-box;
		z-index: 1;
	}

	.gl-hamper-lid {
		position: absolute;
		left: -0.28rem;
		right: -0.28rem;
		top: -0.68rem;
		height: 0.72rem;
		border-radius: 0.55rem;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #efc38a, #d29c5e);
		box-sizing: border-box;
		z-index: 2;
	}

	.gl-jar {
		position: absolute;
		left: 1.15rem;
		top: 46.4%;
		z-index: 5;
		width: 2.1rem;
		height: 2.75rem;
		pointer-events: none;
	}

	.gl-jar-body {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.8rem;
		height: 1.95rem;
		border-radius: 0.32rem 0.32rem 0.6rem 0.6rem;
		border: 2.5px solid #c89a52;
		background: linear-gradient(180deg, rgba(255, 244, 214, 0.85), #ffd66e 58%, #f2b64a);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.55),
			0 0.16rem 0 #a3691c,
			0 0.3rem 0.4rem rgba(70, 45, 15, 0.22);
		box-sizing: border-box;
	}

	.gl-jar-body::before {
		content: '';
		position: absolute;
		left: 0.22rem;
		top: 0.42rem;
		width: 1.05rem;
		height: 0.7rem;
		border-radius: 0.28rem;
		background: #fff8e6;
		border: 1.5px solid #e3c07f;
		box-sizing: border-box;
	}

	.gl-jar-lid {
		position: absolute;
		left: 0.27rem;
		top: 0;
		width: 1.56rem;
		height: 0.62rem;
		border-radius: 0.3rem 0.3rem 0.15rem 0.15rem;
		background: repeating-linear-gradient(90deg, #f08a78 0 0.3rem, #fff1e3 0.3rem 0.6rem);
		border: 2px solid #c9653a;
		box-sizing: border-box;
		z-index: 2;
	}

	.gl-plates {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		margin: auto 0 1.55rem;
	}

	.gl-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.4rem;
		height: 8.4rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #e2c184;
		background: radial-gradient(
			circle at 50% 46%,
			#fffdf7 0 55%,
			#f7ecd6 56% 69%,
			#fffaf0 70% 100%
		);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			inset 0 -0.18rem 0.35rem rgba(140, 110, 80, 0.16),
			0 0.3rem 0 #d3b47c,
			0 0.5rem 0.75rem rgba(70, 50, 30, 0.24);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.gl-plate::after {
		content: '';
		position: absolute;
		inset: 0.5rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(214, 168, 92, 0.5);
		pointer-events: none;
	}

	.gl-plate:disabled {
		cursor: default;
	}

	.gl-plate:disabled:not(.good):not(.wrong):not(.counting) {
		opacity: 0.66;
	}

	.gl-plate:not(:disabled):hover {
		transform: translateY(-0.12rem);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.28),
			0 0.3rem 0 #d3b47c,
			0 0.5rem 0.75rem rgba(70, 50, 30, 0.24);
	}

	.gl-plate:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.gl-plate.counting {
		border-color: #f0b23f;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(245, 166, 35, 0.4),
			0 0.3rem 0 #d39a2e,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
	}

	.gl-plate.good {
		border-color: #5aa85a;
		background: radial-gradient(
			circle at 50% 46%,
			#f4fcf1 0 55%,
			#dff0da 56% 69%,
			#eef9ea 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(111, 191, 115, 0.42),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
		animation: gl-hop 430ms ease;
	}

	.gl-plate.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 50% 46%,
			#fff6f5 0 55%,
			#f6d3cf 56% 69%,
			#ffe9e7 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 #c0453e,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.22);
		animation: gl-shake 430ms ease;
	}

	.gl-fruits {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: 6.8rem;
	}

	.gl-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.gl-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.gl-fruit.counted {
		background: #fff1c9;
		box-shadow: 0 0 0 2px #f5b326;
		transform: translateY(-0.08rem) scale(1.05);
		z-index: 1;
		animation: gl-fruit-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.gl-chip {
		position: absolute;
		top: -0.45rem;
		right: -0.3rem;
		z-index: 8;
		display: grid;
		place-items: center;
		min-width: 1.9rem;
		height: 1.9rem;
		padding: 0 0.3rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.2rem 0 #a3691c,
			0 0.32rem 0.5rem rgba(70, 45, 15, 0.25);
		box-sizing: border-box;
		animation: gl-chip-pop 260ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	/* ══ B — Orchard counting stand ═══════════════════════════════════════════ */
	.os-stage {
		position: relative;
		min-height: 30.5rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #bfe0b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #d6effa;
	}

	.os-sky {
		position: absolute;
		inset: 0 0 46% 0;
		background: linear-gradient(180deg, #a9dcff 0%, #dff4ff 68%, #f4fbf0 100%);
		pointer-events: none;
		z-index: 0;
	}

	.os-sun {
		position: absolute;
		right: 8.4rem;
		top: 0.8rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fffbd6 0 36%, #ffd75e 64%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 232, 140, 0.42),
			0 0 0 0.85rem rgba(255, 232, 140, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.os-cloud {
		position: absolute;
		width: 3.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1rem 0.14rem 0 -0.08rem #ffffff,
			-0.8rem 0.2rem 0 -0.18rem #ffffff;
		opacity: 0.95;
		animation: os-cloud-drift 9.6s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.os-cloud.c1 {
		left: 1.25rem;
		top: 1.15rem;
	}

	.os-cloud.c2 {
		left: 9rem;
		top: 2.85rem;
		width: 2.6rem;
		height: 1rem;
		animation-duration: 11.6s;
		animation-direction: alternate-reverse;
	}

	.os-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.os-hill.back {
		top: 19%;
		height: 22%;
		background: linear-gradient(180deg, #b5e29a, #93d27c);
		z-index: 0;
	}

	.os-hill.front {
		top: 26%;
		height: 20%;
		background: linear-gradient(180deg, #98d77f, #79c868);
		z-index: 0;
	}

	.os-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 58%;
		background: linear-gradient(180deg, #8fd27a 0%, #6dbe5c 55%, #5cab50 100%);
		z-index: 0;
		pointer-events: none;
	}

	.os-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 36%;
		height: 2.3rem;
		background:
			repeating-linear-gradient(90deg, #fff8ea 0 0.6rem, transparent 0.6rem 1.25rem),
			linear-gradient(180deg, transparent 0 0.5rem, #ecd5af 0.5rem 0.76rem, transparent 0.76rem);
		opacity: 0.95;
		z-index: 1;
		pointer-events: none;
	}

	.os-tree {
		position: absolute;
		z-index: 2;
		pointer-events: none;
	}

	.os-tree.right {
		right: 0.45rem;
		top: 0.95rem;
		width: 6.2rem;
		height: 8.6rem;
	}

	.os-tree.left {
		left: 0.55rem;
		top: 2.3rem;
		width: 4.4rem;
		height: 6.1rem;
	}

	.os-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.72rem;
		height: 56%;
		margin-left: -0.36rem;
		border-radius: 0.22rem;
		background: linear-gradient(90deg, #b77f43, #8a5a2b 60%, #6f451f);
		box-shadow: 0.14rem 0 0.28rem rgba(40, 60, 20, 0.18);
	}

	.os-canopy {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #9fdc86, #6cbd62 62%, #4f9f4d);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.25),
			0 0.25rem 0.4rem rgba(40, 80, 30, 0.18);
	}

	.os-canopy.c1 {
		left: 0;
		top: 7%;
		width: 62%;
		height: 56%;
	}

	.os-canopy.c2 {
		right: 0;
		top: 13%;
		width: 58%;
		height: 52%;
	}

	.os-canopy.c3 {
		left: 18%;
		top: 0;
		width: 64%;
		height: 54%;
	}

	.os-apple {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8d84, #e4574f 62%, #c73f3a);
		box-shadow: inset 0 0.07rem 0 rgba(255, 255, 255, 0.45);
	}

	.os-apple.a1 {
		left: 24%;
		top: 22%;
	}

	.os-apple.a2 {
		left: 52%;
		top: 13%;
	}

	.os-apple.a3 {
		left: 70%;
		top: 37%;
	}

	.os-apple.a4 {
		left: 37%;
		top: 46%;
	}

	.os-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.6rem;
		pointer-events: none;
		background:
			radial-gradient(circle at 26% 46%, #ffd66e 0 32%, transparent 34%),
			radial-gradient(circle at 74% 46%, #ffb45e 0 32%, transparent 34%);
		animation: os-flutter 3.4s ease-in-out infinite alternate;
	}

	.os-butterfly.b1 {
		left: 21%;
		top: 33%;
	}

	.os-butterfly.b2 {
		right: 23%;
		top: 39%;
		transform: scale(0.82);
		animation-duration: 4.2s;
		animation-direction: alternate-reverse;
	}

	.os-tuft {
		position: absolute;
		z-index: 3;
		width: 1.1rem;
		height: 0.75rem;
		background: #3f8f44;
		clip-path: polygon(0 100%, 15% 30%, 30% 100%, 48% 0, 62% 100%, 80% 35%, 100% 100%);
		opacity: 0.85;
		pointer-events: none;
	}

	.os-tuft.t1 {
		left: 6.4rem;
		bottom: 3.3rem;
	}

	.os-tuft.t2 {
		right: 6.8rem;
		bottom: 3.6rem;
	}

	.os-tuft.t3 {
		left: 2.4rem;
		bottom: 1.4rem;
	}

	.os-flower {
		position: absolute;
		z-index: 3;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#ffffff 0 28deg, transparent 28deg 56deg);
		pointer-events: none;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(40, 80, 30, 0.25));
	}

	.os-flower.f1 {
		left: 1.2rem;
		bottom: 3.4rem;
	}

	.os-flower.f2 {
		left: 3.7rem;
		bottom: 0.95rem;
		transform: scale(0.82);
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#ffd0d8 0 28deg, transparent 28deg 56deg);
	}

	.os-flower.f3 {
		right: 1.4rem;
		bottom: 3.3rem;
		transform: scale(0.9);
		background:
			radial-gradient(circle, #ffd45e 0 26%, transparent 28%),
			repeating-conic-gradient(#fff3b0 0 28deg, transparent 28deg 56deg);
	}

	.os-flower.f4 {
		right: 3.9rem;
		bottom: 0.95rem;
		transform: scale(0.76);
	}

	.os-blanket {
		position: absolute;
		left: 5%;
		right: 5%;
		top: 45%;
		bottom: 4%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#f6c9bf 0 25%, #fff6ee 0 50%) 0 0 / 1.5rem 1.5rem;
		border: 2.5px solid #fff5ec;
		box-shadow: 0 0.4rem 0.85rem rgba(60, 70, 40, 0.2);
		transform: rotate(0.6deg);
		z-index: 3;
		pointer-events: none;
	}

	.os-blanket::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px dashed rgba(255, 255, 255, 0.85);
		border-radius: 0.9rem;
	}

	.os-sign {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 2.35rem;
	}

	.os-rope {
		position: absolute;
		top: -1.95rem;
		width: 2px;
		height: 2rem;
		border-radius: 1px;
		background: #9a6f45;
		transform-origin: bottom center;
	}

	.os-rope.r1 {
		left: 27%;
		transform: rotate(14deg);
	}

	.os-rope.r2 {
		right: 27%;
		transform: rotate(-14deg);
	}

	.os-sign-board {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		min-width: 6.2rem;
		padding: 0.6rem 1.05rem 0.46rem;
		border-radius: 0.95rem;
		border: 3.5px solid #b97f43;
		background: linear-gradient(180deg, #fffdf6, #fff1d8);
		box-shadow:
			inset 0 0 0 2px #fffaf0,
			0 0.28rem 0 #96622f,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.22);
		transform: rotate(-1.6deg);
		color: #4a342e;
	}

	.os-sign-tag {
		position: absolute;
		top: -0.78rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.15rem 0.55rem;
		border-radius: 0.4rem;
		background: #f5a623;
		border: 1.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 0.55rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1.25;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 #a3691c;
	}

	.os-sign-num {
		font-size: 2.7rem;
		font-weight: 900;
		line-height: 1;
	}

	.os-sign-dots {
		display: flex;
		gap: 0.24rem;
	}

	.os-dot {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		border: 1.5px dashed #d9a35c;
		background: #fffaf0;
		box-sizing: border-box;
	}

	.os-dot.lit {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		animation: os-flip 320ms ease both;
	}

	.os-stand {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		max-width: 100%;
		margin: auto 0 1.95rem;
		padding: 0.5rem 0.85rem 0.7rem;
		border-radius: 1.05rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(90deg, rgba(118, 72, 28, 0.16) 0 2px, transparent 2px 2.6rem),
			linear-gradient(180deg, #e2b175, #cf9860 55%, #b98048);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 212, 0.45),
			0 0.32rem 0 #7d4d24,
			0 0.6rem 0.8rem rgba(60, 40, 15, 0.28);
		box-sizing: border-box;
	}

	.os-stand-leg {
		position: absolute;
		bottom: -0.94rem;
		width: 1.05rem;
		height: 1rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(180deg, #a3693a, #7d4d24);
		box-shadow: 0 0.14rem 0.2rem rgba(50, 35, 10, 0.3);
		z-index: -1;
	}

	.os-stand-leg.l {
		left: 1.3rem;
	}

	.os-stand-leg.r {
		right: 1.3rem;
	}

	.os-rail {
		position: relative;
		width: calc(100% - 0.9rem);
		height: 2.1rem;
		margin: 0.1rem 0 0.12rem;
		z-index: 2;
	}

	.os-rail-wire {
		position: absolute;
		left: 0;
		right: 0;
		top: 64%;
		height: 3px;
		margin-top: -1.5px;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff3d6, #d9b27c);
		box-shadow: 0 1px 0 rgba(90, 50, 15, 0.35);
	}

	.os-bead {
		position: absolute;
		left: var(--pos);
		top: 64%;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		border: 2px solid #c9a36a;
		background: #f3dfbd;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
		transform: translate(-50%, -50%);
	}

	.os-bead.on {
		border-color: #b97a1f;
		background: radial-gradient(circle at 35% 30%, #fff2ba, #ffd05a 60%, #f2a92f);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.65),
			0 0.1rem 0 #a3691c;
		animation: os-bead-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.os-bee {
		position: absolute;
		left: var(--pos);
		top: 64%;
		width: 1.05rem;
		height: 0.82rem;
		border-radius: 50% 45% 45% 50%;
		border: 1.5px solid #5a3b12;
		background: linear-gradient(
			90deg,
			#ffd66e 0 28%,
			#5a3b12 28% 42%,
			#ffd66e 42% 62%,
			#5a3b12 62% 76%,
			#ffd66e 76% 100%
		);
		box-shadow: 0 0.12rem 0.22rem rgba(60, 40, 15, 0.28);
		box-sizing: border-box;
		transform: translate(-50%, -165%);
		transition: left 160ms ease;
		z-index: 3;
	}

	.os-bee-wing {
		position: absolute;
		top: -0.4rem;
		width: 0.54rem;
		height: 0.46rem;
		border-radius: 60% 60% 50% 50%;
		background: rgba(255, 255, 255, 0.85);
		border: 1px solid rgba(160, 200, 230, 0.9);
		transform-origin: bottom center;
	}

	.os-bee-wing.w1 {
		left: 0.12rem;
		transform: rotate(-26deg);
	}

	.os-bee-wing.w2 {
		right: 0.08rem;
		transform: rotate(20deg);
	}

	.os-bee.flying .os-bee-wing.w1 {
		animation: os-wing-l 130ms ease-in-out infinite alternate;
	}

	.os-bee.flying .os-bee-wing.w2 {
		animation: os-wing-r 130ms ease-in-out infinite alternate;
	}

	.os-plates {
		position: relative;
		z-index: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.7rem;
		padding: 0.08rem 0.12rem 0.04rem;
	}

	.os-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 7.5rem;
		height: 7.5rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b98548;
		background: radial-gradient(
			circle at 50% 46%,
			#fffdf7 0 52%,
			#f3c7bd 53% 60%,
			#fffaf0 61% 100%
		);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.2rem #ffffff,
			inset 0 -0.16rem 0.32rem rgba(140, 110, 80, 0.16),
			0 0.24rem 0 #8f5a2b,
			0 0.42rem 0.6rem rgba(60, 40, 15, 0.3);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.os-plate:disabled {
		cursor: default;
	}

	.os-plate:disabled:not(.good):not(.wrong):not(.counting) {
		opacity: 0.62;
	}

	.os-plate:not(:disabled):hover {
		transform: translateY(-0.12rem);
		box-shadow:
			inset 0 0 0 0.2rem #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.3),
			0 0.24rem 0 #8f5a2b,
			0 0.42rem 0.6rem rgba(60, 40, 15, 0.3);
	}

	.os-plate:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.os-plate.counting {
		border-color: #f0b23f;
		box-shadow:
			inset 0 0 0 0.2rem #ffffff,
			0 0 0 0.26rem rgba(245, 166, 35, 0.42),
			0 0.24rem 0 #d39a2e,
			0 0.42rem 0.65rem rgba(120, 80, 20, 0.24);
	}

	.os-plate.good {
		border-color: #5aa85a;
		background: radial-gradient(
			circle at 50% 46%,
			#f4fcf1 0 52%,
			#c4e6be 53% 60%,
			#eef9ea 61% 100%
		);
		box-shadow:
			inset 0 0 0 0.2rem #ffffff,
			0 0 0 0.26rem rgba(111, 191, 115, 0.42),
			0 0.24rem 0 #4f9f4a,
			0 0.42rem 0.65rem rgba(60, 130, 60, 0.25);
		animation: os-hop 430ms ease;
	}

	.os-plate.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 50% 46%,
			#fff6f5 0 52%,
			#f0b9b4 53% 60%,
			#ffe9e7 61% 100%
		);
		box-shadow:
			inset 0 0 0 0.2rem #ffffff,
			0 0 0 0.26rem rgba(228, 87, 79, 0.32),
			0 0.24rem 0 #c0453e,
			0 0.42rem 0.65rem rgba(150, 50, 40, 0.22);
		animation: os-shake 430ms ease;
	}

	.os-fruits {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.08rem;
		width: 6.2rem;
	}

	.os-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.os-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.os-fruit.counted {
		background: #fff1c9;
		box-shadow: 0 0 0 2px #f5b326;
		transform: translateY(-0.06rem) scale(1.04);
		z-index: 2;
		animation: os-fruit-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.os-badge {
		position: absolute;
		top: -0.3rem;
		right: -0.32rem;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 0.98rem;
		height: 0.98rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #b97a1f;
		color: #5a3b12;
		font-size: 0.6rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.1rem 0 #a3691c;
		box-sizing: border-box;
		animation: os-badge-pop 260ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		pointer-events: none;
	}

	/* ══ C — Bunny's blanket picnic ═══════════════════════════════════════════ */
	.bp-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #e3cdea;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fbe3e8;
	}

	.bp-sky {
		position: absolute;
		inset: 0 0 52% 0;
		background: linear-gradient(180deg, #cbc2f6 0%, #efd9f7 55%, #ffe7dc 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bp-sun {
		position: absolute;
		right: 1.6rem;
		top: 2.2rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 40%, #fff8d8 0 34%, #ffd27a 64%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 220, 150, 0.42),
			0 0 0 1.05rem rgba(255, 220, 150, 0.18);
		z-index: 1;
		pointer-events: none;
	}

	.bp-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #fff8fb;
		box-shadow:
			0.98rem 0.14rem 0 -0.08rem #fff8fb,
			-0.78rem 0.2rem 0 -0.18rem #fff8fb;
		opacity: 0.92;
		animation: bp-cloud-drift 11s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.bp-cloud.c1 {
		left: 5.4rem;
		top: 1.5rem;
	}

	.bp-cloud.c2 {
		right: 6.2rem;
		top: 3.5rem;
		width: 2.5rem;
		height: 0.98rem;
		animation-duration: 12.4s;
		animation-direction: alternate-reverse;
	}

	.bp-hill {
		position: absolute;
		left: -12%;
		right: -12%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.bp-hill.back {
		top: 15%;
		height: 16%;
		background: linear-gradient(180deg, #cdbff2, #b3a2e8);
		z-index: 0;
	}

	.bp-hill.front {
		top: 21%;
		height: 12%;
		background: linear-gradient(180deg, #a9dc9c, #8bd07f);
		z-index: 0;
	}

	.bp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 60%;
		background: linear-gradient(180deg, #9bd68d 0%, #7ac66e 55%, #68b75f 100%);
		z-index: 0;
		pointer-events: none;
	}

	.bp-bunting {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 0.4rem;
		height: 2rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		z-index: 5;
		pointer-events: none;
		background: linear-gradient(90deg, #b98548, #b98548) 0 0 / 100% 2px no-repeat;
	}

	.bp-flag {
		width: 1.05rem;
		height: 1.25rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #ffd66e;
	}

	.bp-flag:nth-child(2n) {
		background: #ff9db0;
		margin-top: 0.24rem;
	}

	.bp-flag:nth-child(3n) {
		background: #b8a4f0;
		margin-top: 0.1rem;
	}

	.bp-flag:nth-child(5n) {
		background: #8fd9c0;
		margin-top: 0.32rem;
	}

	.bp-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.6rem;
		pointer-events: none;
		background:
			radial-gradient(circle at 26% 46%, #ff9db0 0 32%, transparent 34%),
			radial-gradient(circle at 74% 46%, #ffd66e 0 32%, transparent 34%);
		animation: bp-flutter 3.6s ease-in-out infinite alternate;
	}

	.bp-butterfly.b1 {
		left: 15%;
		top: 30%;
	}

	.bp-butterfly.b2 {
		right: 14%;
		top: 34%;
		transform: scale(0.82);
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.bp-blanket {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 45.5%;
		bottom: 3%;
		border-radius: 1.2rem;
		background: repeating-conic-gradient(#ffc9d8 0 25%, #fff6f9 0 50%) 0 0 / 1.5rem 1.5rem;
		border: 2.5px solid #fffaf6;
		box-shadow: 0 0.4rem 0.85rem rgba(100, 70, 90, 0.2);
		transform: rotate(0.7deg);
		z-index: 3;
		pointer-events: none;
	}

	.bp-blanket::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border: 2px dashed rgba(255, 255, 255, 0.88);
		border-radius: 0.9rem;
	}

	.bp-flower {
		position: absolute;
		z-index: 5;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		pointer-events: none;
	}

	.bp-flower.f1 {
		left: 6.5%;
		bottom: 1.05rem;
	}

	.bp-flower.f2 {
		right: 6%;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #ff9db0;
	}

	.bp-flower.f3 {
		left: 8%;
		top: 52.5%;
		box-shadow: 0 0 0 2px #b8a4f0;
	}

	.bp-flower.f4 {
		left: 30%;
		top: 47.5%;
		box-shadow: 0 0 0 2px #ff9db0;
	}

	.bp-card {
		position: relative;
		z-index: 6;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		min-width: 6.2rem;
		margin-top: 6.3rem;
		padding: 0.62rem 1.1rem 0.46rem;
		border-radius: 1.1rem;
		border: 3px solid #f0a9b8;
		background: linear-gradient(180deg, #fffefb, #fff2f5);
		box-shadow:
			inset 0 0 0 0.18rem #ffffff,
			0 0.28rem 0 #d98ea1,
			0 0.5rem 0.75rem rgba(110, 60, 90, 0.2);
		transform: rotate(1.2deg);
		color: #5a3b52;
	}

	.bp-card-tag {
		position: absolute;
		top: -0.86rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.15rem 0.58rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 1.5px solid #c98a2a;
		color: #5a3b12;
		font-size: 0.55rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		line-height: 1.25;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 #b97a1f;
	}

	.bp-card-num {
		font-size: 2.5rem;
		font-weight: 900;
		line-height: 1;
	}

	.bp-card-dots {
		display: flex;
		gap: 0.16rem;
	}

	.bp-dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		border: 1.5px dashed #f0a9b8;
		background: #fffafb;
		box-sizing: border-box;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			transform 140ms ease;
	}

	.bp-dot.lit {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: scale(1.12);
	}

	.bp-teapot {
		position: absolute;
		right: 1.05rem;
		top: 45.3%;
		z-index: 5;
		width: 4.1rem;
		height: 2.75rem;
		font-size: 1rem;
		pointer-events: none;
	}

	.bp-teapot-body {
		position: absolute;
		left: 0.65em;
		bottom: 0;
		width: 2.5em;
		height: 2.15em;
		border-radius: 50% 50% 46% 46% / 58% 58% 42% 42%;
		border: 2.5px solid #d98ea1;
		background:
			radial-gradient(circle at 30% 26%, #ffffff 0 14%, transparent 15%),
			radial-gradient(circle at 70% 40%, #ffd66e 0 9%, transparent 10%),
			radial-gradient(circle at 34% 66%, #b8a4f0 0 9%, transparent 10%),
			linear-gradient(180deg, #fff8fa, #ffd9e3);
		box-shadow:
			inset 0 -0.18rem 0.2rem rgba(217, 142, 161, 0.28),
			0 0.22rem 0 #d98ea1,
			0 0.4rem 0.5rem rgba(110, 60, 90, 0.2);
		box-sizing: border-box;
		z-index: 1;
	}

	.bp-teapot-spout {
		position: absolute;
		right: 0.1em;
		bottom: 0.42em;
		width: 1.1em;
		height: 0.42em;
		border-radius: 0.3em;
		background: #ffd9e3;
		border: 2.5px solid #d98ea1;
		box-sizing: border-box;
		transform: rotate(-28deg);
		transform-origin: right center;
		z-index: 0;
	}

	.bp-teapot-handle {
		position: absolute;
		left: 0.05em;
		bottom: 0.55em;
		width: 0.95em;
		height: 1.15em;
		border: 2.5px solid #d98ea1;
		border-right: 0;
		border-radius: 999px 0 0 999px;
		box-sizing: border-box;
		z-index: 0;
	}

	.bp-teapot-lid {
		position: absolute;
		left: 1.5em;
		bottom: 2.05em;
		width: 0.8em;
		height: 0.42em;
		border-radius: 50% 50% 30% 30%;
		background: #ffd66e;
		border: 2px solid #c98a2a;
		box-sizing: border-box;
		z-index: 2;
	}

	.bp-teapot-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34em;
		width: 0.3em;
		height: 0.3em;
		margin-left: -0.15em;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #c98a2a;
		box-sizing: border-box;
	}

	.bp-bunny {
		position: absolute;
		left: 1rem;
		top: 41%;
		z-index: 7;
		width: 5.6rem;
		height: 5.6rem;
		transform-origin: 50% 85%;
		pointer-events: none;
		filter: drop-shadow(0 0.22rem 0.22rem rgba(70, 50, 30, 0.25));
	}

	.bp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bp-bunny.hop {
		animation: bp-bunny-hop 320ms ease;
	}

	.bp-bunny.cheer {
		animation: bp-bunny-cheer 620ms ease;
		filter: drop-shadow(0 0 0.5rem rgba(255, 214, 110, 0.85));
	}

	.bp-bunny.oops {
		animation: bp-bunny-oops 430ms ease;
	}

	.bp-bubble {
		position: absolute;
		right: -0.7rem;
		top: -0.75rem;
		z-index: 8;
		display: grid;
		place-items: center;
		min-width: 2rem;
		height: 2rem;
		padding: 0 0.35rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2.5px solid #f0a9b8;
		color: #7a3d52;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.18rem 0 #d98ea1,
			0 0.3rem 0.45rem rgba(110, 60, 90, 0.22);
		box-sizing: border-box;
		animation: bp-bubble-pop 260ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	.bp-bubble::after {
		content: '';
		position: absolute;
		left: 0.42rem;
		bottom: -0.38rem;
		width: 0.56rem;
		height: 0.56rem;
		background: #fffdf7;
		border-right: 2.5px solid #f0a9b8;
		border-bottom: 2.5px solid #f0a9b8;
		border-radius: 0 0 0.14rem 0;
		transform: rotate(45deg);
		z-index: -1;
	}

	.bp-bubble.good {
		border-color: #5aa85a;
		color: #2d6b32;
		box-shadow:
			0 0.18rem 0 #4f9f4a,
			0 0.3rem 0.45rem rgba(60, 130, 60, 0.22);
	}

	.bp-bubble.good::after {
		border-color: #5aa85a;
	}

	.bp-bubble.retry {
		border-color: #e4574f;
		color: #b23f3a;
		box-shadow:
			0 0.18rem 0 #c0453e,
			0 0.3rem 0.45rem rgba(150, 50, 40, 0.22);
	}

	.bp-bubble.retry::after {
		border-color: #e4574f;
	}

	.bp-plates {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		margin: auto 0 1.5rem;
	}

	.bp-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.2rem;
		height: 8.2rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #f0a9b8;
		background: radial-gradient(
			circle at 50% 46%,
			#fffdf9 0 55%,
			#fbe3e8 56% 69%,
			#fff8f9 70% 100%
		);
		font: inherit;
		color: inherit;
		cursor: pointer;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			inset 0 -0.18rem 0.35rem rgba(150, 90, 110, 0.16),
			0 0.3rem 0 #d98ea1,
			0 0.5rem 0.75rem rgba(90, 50, 70, 0.24);
		transition:
			transform 140ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease;
	}

	.bp-plate:disabled {
		cursor: default;
	}

	.bp-plate:disabled:not(.good):not(.wrong):not(.counting) {
		opacity: 0.66;
	}

	.bp-plate:not(:disabled):hover {
		transform: translateY(-0.12rem);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.2rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #d98ea1,
			0 0.5rem 0.75rem rgba(90, 50, 70, 0.24);
	}

	.bp-plate:focus-visible {
		outline: 3px solid #2c7fb8;
		outline-offset: 3px;
	}

	.bp-plate.counting {
		border-color: #f0b23f;
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(245, 166, 35, 0.42),
			0 0.3rem 0 #d39a2e,
			0 0.5rem 0.8rem rgba(120, 80, 20, 0.24);
	}

	.bp-plate.good {
		border-color: #5aa85a;
		background: radial-gradient(
			circle at 50% 46%,
			#f4fcf1 0 55%,
			#dff0da 56% 69%,
			#eef9ea 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(111, 191, 115, 0.42),
			0 0.3rem 0 #4f9f4a,
			0 0.5rem 0.8rem rgba(60, 130, 60, 0.25);
		animation: bp-hop 430ms ease;
	}

	.bp-plate.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 50% 46%,
			#fff6f5 0 55%,
			#f6d3cf 56% 69%,
			#ffe9e7 70% 100%
		);
		box-shadow:
			inset 0 0 0 0.22rem #ffffff,
			0 0 0 0.26rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 #c0453e,
			0 0.5rem 0.8rem rgba(150, 50, 40, 0.22);
		animation: bp-shake 430ms ease;
	}

	.bp-fruits {
		position: relative;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.1rem;
		width: 6.8rem;
	}

	.bp-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50% 50% 50% 50% / 58% 58% 42% 42%;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.bp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bp-fruit.counted {
		background: #fff1c9;
		box-shadow: 0 0 0 2px #f5b326;
		transform: translateY(-0.08rem) scale(1.05);
		z-index: 1;
		animation: bp-fruit-pop 280ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
	}

	/* ── Keyframes ──────────────────────────────────────────────────────────── */
	@keyframes gl-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes gl-boat-rock {
		from {
			transform: translateY(0) rotate(-2.5deg);
		}
		to {
			transform: translateY(0.16rem) rotate(2.5deg);
		}
	}

	@keyframes gl-flutter {
		from {
			translate: -0.35rem -0.1rem;
		}
		to {
			translate: 0.35rem 0.22rem;
		}
	}

	@keyframes gl-twinkle {
		from {
			opacity: 0.82;
			scale: 0.94;
		}
		to {
			opacity: 1;
			scale: 1.05;
		}
	}

	@keyframes gl-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.06);
		}
	}

	@keyframes gl-shake {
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

	@keyframes gl-spark {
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

	@keyframes gl-fruit-pop {
		0% {
			transform: translateY(0) scale(0.86);
		}
		60% {
			transform: translateY(-0.16rem) scale(1.16);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.05);
		}
	}

	@keyframes gl-chip-pop {
		0% {
			transform: scale(0.55) rotate(-8deg);
		}
		70% {
			transform: scale(1.12) rotate(3deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes os-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	@keyframes os-flutter {
		from {
			translate: -0.32rem -0.08rem;
		}
		to {
			translate: 0.32rem 0.2rem;
		}
	}

	@keyframes os-flip {
		0% {
			transform: rotateY(0deg) scale(1);
		}
		50% {
			transform: rotateY(88deg) scale(1.18);
		}
		100% {
			transform: rotateY(0deg) scale(1.1);
		}
	}

	@keyframes os-bead-pop {
		0% {
			transform: translate(-50%, -50%) scale(0.4);
		}
		65% {
			transform: translate(-50%, -50%) scale(1.22);
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes os-fruit-pop {
		0% {
			transform: translateY(0) scale(0.86);
		}
		60% {
			transform: translateY(-0.14rem) scale(1.14);
		}
		100% {
			transform: translateY(-0.06rem) scale(1.04);
		}
	}

	@keyframes os-badge-pop {
		0% {
			transform: scale(0.4) rotate(-10deg);
		}
		70% {
			transform: scale(1.16) rotate(4deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes os-wing-l {
		from {
			transform: rotate(-34deg) scaleY(0.7);
		}
		to {
			transform: rotate(-10deg) scaleY(1.06);
		}
	}

	@keyframes os-wing-r {
		from {
			transform: rotate(28deg) scaleY(0.7);
		}
		to {
			transform: rotate(6deg) scaleY(1.06);
		}
	}

	@keyframes os-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.05);
		}
	}

	@keyframes os-shake {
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

	@keyframes os-spark {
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

	@keyframes bp-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.58rem);
		}
	}

	@keyframes bp-flutter {
		from {
			translate: -0.34rem -0.1rem;
		}
		to {
			translate: 0.34rem 0.22rem;
		}
	}

	@keyframes bp-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.5rem) scale(1.07);
		}
	}

	@keyframes bp-bunny-cheer {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		30% {
			transform: translateY(-0.62rem) rotate(-6deg) scale(1.1);
		}
		62% {
			transform: translateY(-0.24rem) rotate(5deg) scale(1.05);
		}
	}

	@keyframes bp-bunny-oops {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-4px) rotate(-4deg);
		}
		50% {
			transform: translateX(4px) rotate(4deg);
		}
		75% {
			transform: translateX(-2px) rotate(-2deg);
		}
	}

	@keyframes bp-bubble-pop {
		0% {
			transform: scale(0.5) rotate(-8deg);
		}
		70% {
			transform: scale(1.14) rotate(3deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes bp-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.06);
		}
	}

	@keyframes bp-shake {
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

	@keyframes bp-fruit-pop {
		0% {
			transform: translateY(0) scale(0.86);
		}
		60% {
			transform: translateY(-0.16rem) scale(1.16);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.05);
		}
	}

	@keyframes bp-spark {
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

	/* ── Floating prototype switcher (dev only) ─────────────────────────────── */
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

	/* ── Responsive ─────────────────────────────────────────────────────────── */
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
		.gl-helper,
		.os-helper,
		.bp-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.gl-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.gl-sun {
			left: 0.9rem;
			top: 2.2rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.gl-cloud.c1 {
			left: 4.4rem;
			top: 1.1rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.gl-cloud.c2 {
			right: 0.8rem;
			top: 3.9rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.gl-lights {
			left: 5%;
			right: 5%;
		}
		.gl-bulb {
			width: 0.78rem;
			height: 1rem;
		}
		.gl-bulb:nth-child(2),
		.gl-bulb:nth-child(5) {
			margin-top: 0.56rem;
		}
		.gl-bulb:nth-child(3),
		.gl-bulb:nth-child(6) {
			margin-top: 0.78rem;
		}
		.gl-bulb:nth-child(4) {
			margin-top: 0.86rem;
		}
		.gl-boat {
			left: 60%;
			top: 33.4%;
		}
		.gl-reed {
			top: 39.5%;
		}
		.gl-reed.r1 {
			left: 0.6rem;
		}
		.gl-reed.r2 {
			left: 1.2rem;
			top: 41%;
		}
		.gl-reed.r3 {
			right: 0.65rem;
			top: 40.5%;
		}
		.gl-reed.r4 {
			right: 1.25rem;
			top: 41.5%;
		}
		.gl-blanket {
			left: 3%;
			right: 3%;
			top: 46%;
			bottom: 2.8%;
			background-size: 1.25rem 1.25rem;
		}
		.gl-card {
			margin-top: 8.5rem;
			min-width: 5.5rem;
			padding: 0.58rem 0.8rem 0.36rem;
		}
		.gl-card-tag {
			top: -0.84rem;
			font-size: 0.5rem;
		}
		.gl-card-num {
			font-size: 2.2rem;
		}
		.gl-hamper {
			right: 0.5rem;
			top: 45.1%;
			width: 3.35rem;
			height: 2.35rem;
			border-width: 2.5px;
		}
		.gl-hamper-cloth {
			left: -0.26rem;
			top: -0.68rem;
			width: 1.3rem;
			height: 0.72rem;
			border-width: 1.5px;
			background-size: 0.34rem 0.34rem;
		}
		.gl-hamper-handle {
			top: -1.32rem;
			width: 1.5rem;
			height: 0.92rem;
			margin-left: -0.75rem;
			border-width: 2.5px;
		}
		.gl-hamper-lid {
			left: -0.22rem;
			right: -0.22rem;
			top: -0.55rem;
			height: 0.58rem;
			border-width: 2.5px;
		}
		.gl-jar {
			left: 0.5rem;
			top: 45.5%;
			width: 1.7rem;
			height: 2.2rem;
		}
		.gl-jar-body {
			left: 0.1rem;
			width: 1.5rem;
			height: 1.6rem;
			border-width: 2px;
		}
		.gl-jar-body::before {
			left: 0.18rem;
			top: 0.34rem;
			width: 0.86rem;
			height: 0.56rem;
		}
		.gl-jar-lid {
			left: 0.22rem;
			width: 1.26rem;
			height: 0.5rem;
			border-width: 1.5px;
			background-size: 0.24rem 0.24rem;
		}
		.gl-flower.f1 {
			left: 5%;
			bottom: 1.05rem;
		}
		.gl-flower.f2 {
			right: 6%;
			bottom: 0.95rem;
		}
		.gl-flower.f3 {
			left: 7%;
			top: 56%;
		}
		.gl-flower.f4 {
			left: 27%;
			top: 46%;
		}
		.gl-plates {
			gap: 0.35rem;
			margin: auto 0 1.25rem;
		}
		.gl-plate {
			width: 6.2rem;
			height: 6.2rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.16rem #ffffff,
				inset 0 -0.14rem 0.28rem rgba(140, 110, 80, 0.16),
				0 0.24rem 0 #d3b47c,
				0 0.4rem 0.6rem rgba(70, 50, 30, 0.24);
		}
		.gl-plate::after {
			inset: 0.36rem;
		}
		.gl-fruits {
			width: 5.12rem;
			gap: 0.07rem;
		}
		.gl-fruit {
			width: 1.66rem;
			height: 1.66rem;
		}
		.gl-chip {
			top: -0.3rem;
			right: -0.2rem;
			min-width: 1.55rem;
			height: 1.55rem;
			font-size: 0.85rem;
			border-width: 2px;
		}

		/* B mobile */
		.os-stage {
			min-height: 29rem;
			padding: 0.55rem 0.2rem 0.55rem;
		}
		.os-sun {
			right: 4.3rem;
			top: 0.55rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.os-cloud.c1 {
			left: 0.8rem;
			top: 0.95rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.os-cloud.c2 {
			left: 5.3rem;
			top: 2.15rem;
			width: 1.9rem;
			height: 0.78rem;
		}
		.os-tree.right {
			right: 0.15rem;
			top: 0.85rem;
			width: 3.5rem;
			height: 5rem;
		}
		.os-tree.left {
			left: 0.2rem;
			top: 2.5rem;
			width: 2.9rem;
			height: 4.2rem;
		}
		.os-trunk {
			width: 0.48rem;
			margin-left: -0.24rem;
		}
		.os-apple {
			width: 0.36rem;
			height: 0.36rem;
		}
		.os-fence {
			top: 33.5%;
			height: 1.9rem;
		}
		.os-butterfly.b1 {
			left: 12%;
			top: 36%;
		}
		.os-butterfly.b2 {
			right: 12%;
			top: 42%;
		}
		.os-tuft.t1 {
			left: 0.7rem;
			bottom: 3.6rem;
		}
		.os-tuft.t2 {
			right: 0.7rem;
			bottom: 1.3rem;
		}
		.os-tuft.t3 {
			left: 1.6rem;
			bottom: 0.9rem;
		}
		.os-flower.f1 {
			left: 0.6rem;
			bottom: 5.2rem;
		}
		.os-flower.f2 {
			left: 1.7rem;
			bottom: 0.5rem;
			transform: scale(0.78);
		}
		.os-flower.f3 {
			right: 0.7rem;
			bottom: 4rem;
			transform: scale(0.86);
		}
		.os-flower.f4 {
			right: 1.9rem;
			bottom: 0.5rem;
			transform: scale(0.72);
		}
		.os-blanket {
			left: 3%;
			right: 3%;
			top: 44.5%;
			bottom: 3%;
			background-size: 1.25rem 1.25rem;
		}
		.os-sign {
			margin-top: 2.25rem;
		}
		.os-rope {
			top: -1.72rem;
			height: 1.8rem;
		}
		.os-sign-board {
			min-width: 5.2rem;
			padding: 0.56rem 0.82rem 0.36rem;
			border-width: 3px;
			border-radius: 0.85rem;
		}
		.os-sign-tag {
			top: -0.74rem;
			font-size: 0.48rem;
			padding: 0.13rem 0.42rem;
		}
		.os-sign-num {
			font-size: 2.2rem;
		}
		.os-sign-dots {
			gap: 0.18rem;
		}
		.os-dot {
			width: 0.5rem;
			height: 0.5rem;
		}
		.os-stand {
			margin: auto 0 1.55rem;
			padding: 0.3rem 0.42rem 0.5rem;
			border-radius: 0.9rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0.16rem 0 rgba(255, 240, 212, 0.45),
				0 0.26rem 0 #7d4d24,
				0 0.5rem 0.65rem rgba(60, 40, 15, 0.28);
		}
		.os-stand-leg {
			bottom: -0.76rem;
			width: 0.85rem;
			height: 0.8rem;
		}
		.os-stand-leg.l {
			left: 0.8rem;
		}
		.os-stand-leg.r {
			right: 0.8rem;
		}
		.os-rail {
			height: 1.55rem;
			margin: 0.08rem 0 0.05rem;
		}
		.os-bead {
			width: 0.62rem;
			height: 0.62rem;
			border-width: 1.5px;
		}
		.os-bee {
			width: 0.88rem;
			height: 0.68rem;
			border-width: 1.2px;
		}
		.os-bee-wing {
			top: -0.32rem;
			width: 0.44rem;
			height: 0.36rem;
		}
		.os-plates {
			gap: 0.32rem;
			padding: 0.06rem 0.08rem 0.02rem;
		}
		.os-plate {
			width: 5.6rem;
			height: 5.6rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.14rem #ffffff,
				inset 0 -0.12rem 0.24rem rgba(140, 110, 80, 0.16),
				0 0.2rem 0 #8f5a2b,
				0 0.34rem 0.5rem rgba(60, 40, 15, 0.3);
		}
		.os-fruits {
			width: 4.46rem;
			gap: 0.06rem;
		}
		.os-fruit {
			width: 1.42rem;
			height: 1.42rem;
		}
		.os-badge {
			top: -0.24rem;
			right: -0.26rem;
			width: 0.8rem;
			height: 0.8rem;
			font-size: 0.5rem;
			border-width: 1.2px;
		}

		/* C mobile */
		.bp-stage {
			min-height: 28rem;
			padding: 0.6rem 0.25rem 0.55rem;
		}
		.bp-sun {
			right: 0.9rem;
			top: 1.9rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.bp-cloud.c1 {
			left: 0.9rem;
			top: 1.15rem;
			width: 2.2rem;
			height: 0.88rem;
		}
		.bp-cloud.c2 {
			right: 4.2rem;
			top: 2.5rem;
			width: 1.8rem;
			height: 0.72rem;
		}
		.bp-bunting {
			left: 3%;
			right: 3%;
			top: 0.35rem;
			height: 1.5rem;
		}
		.bp-flag {
			width: 0.72rem;
			height: 0.86rem;
		}
		.bp-butterfly.b1 {
			left: 8%;
			top: 33%;
		}
		.bp-butterfly.b2 {
			right: 8%;
			top: 37%;
		}
		.bp-blanket {
			left: 3%;
			right: 3%;
			top: 46.5%;
			bottom: 2.8%;
			background-size: 1.25rem 1.25rem;
		}
		.bp-card {
			margin-top: 5.3rem;
			min-width: 5.5rem;
			padding: 0.56rem 0.85rem 0.36rem;
			border-width: 2.5px;
			border-radius: 1rem;
		}
		.bp-card-tag {
			top: -0.8rem;
			font-size: 0.5rem;
			padding: 0.13rem 0.46rem;
		}
		.bp-card-num {
			font-size: 2.15rem;
		}
		.bp-teapot {
			right: 0.42rem;
			top: 44.4%;
			width: 3.1rem;
			height: 2.15rem;
			font-size: 0.78rem;
		}
		.bp-bunny {
			left: 0.3rem;
			top: 40.5%;
			width: 3.9rem;
			height: 3.9rem;
		}
		.bp-bubble {
			right: -0.5rem;
			top: -0.55rem;
			min-width: 1.62rem;
			height: 1.62rem;
			font-size: 0.86rem;
			border-width: 2px;
			box-shadow:
				0 0.14rem 0 #d98ea1,
				0 0.24rem 0.36rem rgba(110, 60, 90, 0.22);
		}
		.bp-bubble::after {
			left: 0.32rem;
			bottom: -0.3rem;
			width: 0.44rem;
			height: 0.44rem;
			border-width: 2px;
		}
		.bp-flower.f1 {
			left: 5%;
			bottom: 1.05rem;
		}
		.bp-flower.f2 {
			right: 6%;
			bottom: 0.95rem;
		}
		.bp-flower.f3 {
			left: 7%;
			top: 57%;
		}
		.bp-flower.f4 {
			left: 27%;
			top: 47%;
		}
		.bp-plates {
			gap: 0.35rem;
			margin: auto 0 1.25rem;
		}
		.bp-plate {
			width: 6.15rem;
			height: 6.15rem;
			border-width: 2.5px;
			box-shadow:
				inset 0 0 0 0.16rem #ffffff,
				inset 0 -0.14rem 0.28rem rgba(150, 90, 110, 0.16),
				0 0.24rem 0 #d98ea1,
				0 0.4rem 0.6rem rgba(90, 50, 70, 0.24);
		}
		.bp-fruits {
			width: 5.06rem;
			gap: 0.07rem;
		}
		.bp-fruit {
			width: 1.64rem;
			height: 1.64rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.gl-pip,
		.os-pip,
		.bp-pip,
		.gl-plate,
		.gl-fruit,
		.gl-dot,
		.os-plate,
		.os-fruit,
		.os-bee,
		.bp-plate,
		.bp-fruit,
		.bp-dot {
			transition: none;
		}
		.gl-spark,
		.os-spark,
		.bp-spark,
		.gl-cloud,
		.gl-boat,
		.gl-butterfly,
		.gl-bulb,
		.gl-plate.good,
		.gl-plate.wrong,
		.gl-fruit.counted,
		.gl-chip,
		.os-cloud,
		.os-butterfly,
		.os-bee.flying .os-bee-wing.w1,
		.os-bee.flying .os-bee-wing.w2,
		.os-dot.lit,
		.os-bead.on,
		.os-fruit.counted,
		.os-badge,
		.os-plate.good,
		.os-plate.wrong,
		.bp-cloud,
		.bp-butterfly,
		.bp-bunny.hop,
		.bp-bunny.cheer,
		.bp-bunny.oops,
		.bp-bubble,
		.bp-plate.good,
		.bp-plate.wrong,
		.bp-fruit.counted {
			animation: none;
		}
		.gl-burst,
		.os-burst,
		.bp-burst {
			display: none;
		}
		.gl-plate:not(:disabled):hover,
		.os-plate:not(:disabled):hover,
		.bp-plate:not(:disabled):hover {
			transform: none;
		}
		.gl-fruit :global(svg),
		.os-fruit :global(svg),
		.bp-fruit :global(svg),
		.bp-bunny :global(svg),
		.cue-art :global(svg),
		.gl-win-cue :global(svg),
		.os-win-cue :global(svg),
		.bp-win-cue :global(svg) {
			animation: none;
		}
	}
</style>
