<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What number is next? redesign, round 2 (mechanics rework).
	 * Round 1 was rejected, so three brand-new mechanics run over the same four demo boards:
	 *   A Bunny's number-line hop — hop along the ordered 1–10 stone path to the stone that comes next.
	 *   B Cozy radio number dial — tune the radio along stations 1–10; it auto-tunes after a short pause.
	 *   C Counting caterpillar — drag or tap the next numbered segment from all eight tray pieces.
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
		hopStonePosition,
		isPrototypeKey,
		mechanicConfig,
		range,
		type NextNumberDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/next-number-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const HOP_MS = 280;
	const TUNE_MS = 420;
	const MINI_STAGGER = 45;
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
	const backHref = $derived(localizeHref('/play/next-number', { locale }));

	type TimerHandle = ReturnType<typeof setTimeout>;
	interface TimerBag {
		after(ms: number, fn: () => void): TimerHandle;
		cancel(handle: TimerHandle | null | undefined): void;
		clear(): void;
	}
	function makeTimers(): TimerBag {
		const timers = new Set<TimerHandle>();
		return {
			after(ms, fn) {
				const timer = setTimeout(() => {
					timers.delete(timer);
					fn();
				}, ms);
				timers.add(timer);
				return timer;
			},
			cancel(handle) {
				if (handle === null || handle === undefined) return;
				clearTimeout(handle);
				timers.delete(handle);
			},
			clear() {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const hopTimers = makeTimers();
	const radTimers = makeTimers();
	const catTimers = makeTimers();
	let alive = true;

	// ── A — Bunny's number-line hop ─────────────────────────────────────────
	let hopBoard = $state(0);
	let hopPips = $state<boolean[]>([false, false, false]);
	let hopDone = $state(false);
	let hopFeedback = $state<'correct' | 'wrong' | null>(null);
	let hopWrongValue = $state<number | null>(null);
	let hopPicked = $state<number | null>(null);
	let hopMisses = $state(0);
	let hopBunny = $state(2);
	let hopHopping = $state(false);
	let hopBunnyMood = $state<'idle' | 'jump' | 'happy' | 'oops'>('idle');
	const hopCurrent = $derived(DEMO_BOARDS[hopBoard] ?? DEMO_BOARDS[0]);
	const hopSolved = $derived(hopFeedback === 'correct' && hopPicked !== null);
	const hopHelper = $derived(
		hopSolved
			? `${hopCurrent.answer} comes next on the path!`
			: 'Hop along the path. Tap the stone that shows what comes next.'
	);
	interface HopArc {
		d: string;
		label: string;
		x: number;
		y: number;
		diff: number;
	}
	function hopArcs(shown: number[]): HopArc[] {
		const arcs: HopArc[] = [];
		for (let i = 1; i < shown.length; i++) {
			const a = hopStonePosition(shown[i - 1]);
			const b = hopStonePosition(shown[i]);
			const mx = (a.x + b.x) / 2;
			const my = (a.y + b.y) / 2;
			const vertical = Math.abs(b.x - a.x) < 0.01;
			const cx = vertical ? mx - 9 : mx;
			const cy = vertical ? my : my - 12;
			const qx = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
			const qy = 0.25 * a.y + 0.5 * cy + 0.25 * b.y;
			arcs.push({
				d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
				label: `+${shown[i] - shown[i - 1]}`,
				x: qx,
				y: qy,
				diff: shown[i] - shown[i - 1]
			});
		}
		return arcs;
	}
	const hopArcList = $derived(hopArcs(hopCurrent.shown));
	const hopAnswerPos = $derived(hopStonePosition(hopCurrent.answer));
	function resetHop(): void {
		hopTimers.clear();
		hopBoard = 0;
		hopPips = [false, false, false];
		hopDone = false;
		hopFeedback = null;
		hopWrongValue = null;
		hopPicked = null;
		hopMisses = 0;
		hopHopping = false;
		hopBunnyMood = 'idle';
		hopBunny = (DEMO_BOARDS[0] ?? DEMO_BOARDS[0]).shown.at(-1) ?? 1;
	}
	function answerHop(value: number): void {
		if (hopDone || hopFeedback !== null || hopHopping) return;
		if (value === hopBunny) return;
		const snapshot = DEMO_BOARDS;
		const boardIndex = hopBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		hopHopping = true;
		hopBunnyMood = 'jump';
		hopBunny = value;
		hopTimers.after(HOP_MS, () => {
			if (!alive) return;
			hopHopping = false;
			if (value === current.answer) {
				hopFeedback = 'correct';
				hopPicked = value;
				hopWrongValue = null;
				hopBunnyMood = 'happy';
				hopTimers.after(ADVANCE_MS, () => {
					if (!alive) return;
					hopPips = hopPips.map((done, index) => (index === boardIndex ? true : done));
					hopFeedback = null;
					hopPicked = null;
					hopBunnyMood = 'idle';
					if (boardIndex + 1 >= snapshot.length) hopDone = true;
					else {
						hopBoard = boardIndex + 1;
						hopBunny = (snapshot[boardIndex + 1] ?? snapshot[0]).shown.at(-1) ?? 1;
					}
				});
			} else {
				hopFeedback = 'wrong';
				hopWrongValue = value;
				hopPicked = null;
				hopMisses += 1;
				hopBunnyMood = 'oops';
				hopTimers.after(WRONG_MS, () => {
					if (!alive) return;
					hopFeedback = null;
					hopWrongValue = null;
					hopBunnyMood = 'idle';
					hopBunny = current.shown.at(-1) ?? 1;
				});
			}
		});
	}

	// ── B — Cozy radio number dial ──────────────────────────────────────────
	let radBoard = $state(0);
	let radPips = $state<boolean[]>([false, false, false]);
	let radDone = $state(false);
	let radFeedback = $state<'correct' | 'wrong' | null>(null);
	let radWrongValue = $state<number | null>(null);
	let radPicked = $state<number | null>(null);
	let radMisses = $state(0);
	let radDial = $state(2);
	let radChecking = $state(false);
	let radCheckTimer: TimerHandle | null = null;
	const radCurrent = $derived(DEMO_BOARDS[radBoard] ?? DEMO_BOARDS[0]);
	const radSolved = $derived(radFeedback === 'correct' && radPicked !== null);
	const radHelper = $derived(
		radSolved
			? `${radCurrent.answer} comes next on the dial!`
			: 'Turn the knob to the station that comes next. Pause on a number and the radio tunes it in.'
	);
	const radNeedle = $derived(((radDial - 1) / 9) * 100);
	const radKnob = $derived((radDial - 1) * 36 - 30);
	const radPhase = $derived(radChecking ? 'checking' : (radFeedback ?? 'idle'));
	function resetRad(): void {
		radTimers.clear();
		radCheckTimer = null;
		radBoard = 0;
		radPips = [false, false, false];
		radDone = false;
		radFeedback = null;
		radWrongValue = null;
		radPicked = null;
		radMisses = 0;
		radChecking = false;
		radDial = (DEMO_BOARDS[0] ?? DEMO_BOARDS[0]).shown.at(-1) ?? 1;
	}
	function settleRad(): void {
		if (radDone || radFeedback !== null) return;
		radChecking = false;
		const snapshot = DEMO_BOARDS;
		const boardIndex = radBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		const tuned = radDial;
		if (tuned === current.answer) {
			radFeedback = 'correct';
			radPicked = tuned;
			radWrongValue = null;
			radTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				radPips = radPips.map((done, index) => (index === boardIndex ? true : done));
				radFeedback = null;
				radPicked = null;
				if (boardIndex + 1 >= snapshot.length) radDone = true;
				else {
					radBoard = boardIndex + 1;
					radDial = (snapshot[boardIndex + 1] ?? snapshot[0]).shown.at(-1) ?? 1;
					radWrongValue = null;
				}
			});
		} else {
			radFeedback = 'wrong';
			radWrongValue = tuned;
			radPicked = null;
			radMisses += 1;
			radTimers.after(WRONG_MS, () => {
				if (!alive) return;
				radFeedback = null;
				radWrongValue = null;
			});
		}
	}
	function tuneRad(delta: number): void {
		if (radDone || radFeedback !== null) return;
		const next = Math.min(10, Math.max(1, radDial + delta));
		if (next === radDial) return;
		radTimers.cancel(radCheckTimer);
		radCheckTimer = null;
		radDial = next;
		radChecking = true;
		radCheckTimer = radTimers.after(TUNE_MS, () => {
			radCheckTimer = null;
			if (!alive) return;
			settleRad();
		});
	}

	// ── C — Counting caterpillar ────────────────────────────────────────────
	let catBoard = $state(0);
	let catPips = $state<boolean[]>([false, false, false]);
	let catDone = $state(false);
	let catFeedback = $state<'correct' | 'wrong' | null>(null);
	let catWrongValue = $state<number | null>(null);
	let catPicked = $state<number | null>(null);
	let catMisses = $state(0);
	let catDragValue = $state<number | null>(null);
	let catDragActive = $state(false);
	let catHover = $state(false);
	let catGhost = $state<{ x: number; y: number } | null>(null);
	let catPointerId = -1;
	let catStartX = 0;
	let catStartY = 0;
	let catMoved = false;
	let catSuppressClick = false;
	const catCurrent = $derived(DEMO_BOARDS[catBoard] ?? DEMO_BOARDS[0]);
	const catBusy = $derived(catFeedback !== null);
	const catSolved = $derived(catFeedback === 'correct' && catPicked !== null);
	const catHelper = $derived(
		catSolved
			? `${catCurrent.answer} comes next in the row!`
			: 'Count the segments on the caterpillar. Drag or tap the numbered segment that comes next.'
	);
	function resetCatDrag(): void {
		catPointerId = -1;
		catMoved = false;
		catDragActive = false;
		catDragValue = null;
		catHover = false;
		catGhost = null;
	}
	function resetCat(): void {
		catTimers.clear();
		catBoard = 0;
		catPips = [false, false, false];
		catDone = false;
		catFeedback = null;
		catWrongValue = null;
		catPicked = null;
		catMisses = 0;
		resetCatDrag();
	}
	function answerCat(value: number): void {
		if (catDone || catFeedback !== null) return;
		resetCatDrag();
		const snapshot = DEMO_BOARDS;
		const boardIndex = catBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			catFeedback = 'correct';
			catPicked = value;
			catWrongValue = null;
			catTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				catPips = catPips.map((done, index) => (index === boardIndex ? true : done));
				catFeedback = null;
				catPicked = null;
				if (boardIndex + 1 >= snapshot.length) catDone = true;
				else {
					catBoard = boardIndex + 1;
					catWrongValue = null;
				}
			});
		} else {
			catFeedback = 'wrong';
			catWrongValue = value;
			catPicked = null;
			catMisses += 1;
			catTimers.after(WRONG_MS, () => {
				if (!alive) return;
				catFeedback = null;
				catWrongValue = null;
			});
		}
	}
	function catDown(event: PointerEvent, value: number): void {
		if (catDone || catBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		catPointerId = event.pointerId;
		catStartX = event.clientX;
		catStartY = event.clientY;
		catDragValue = value;
		catMoved = false;
		catDragActive = false;
		catHover = false;
		catGhost = null;
	}
	function catMove(event: PointerEvent): void {
		if (catPointerId === -1 || event.pointerId !== catPointerId || catDragValue === null) return;
		if (!catMoved) {
			if (Math.hypot(event.clientX - catStartX, event.clientY - catStartY) < 8) return;
			catMoved = true;
			catDragActive = true;
		}
		catGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		let hit = !!under?.closest?.('.cat-slot:not(.filled)');
		if (!hit) {
			const target = document.querySelector('.cat-slot:not(.filled)');
			const box = target?.getBoundingClientRect();
			if (box)
				hit =
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom;
		}
		catHover = hit;
	}
	function catUp(event: PointerEvent): void {
		if (catPointerId === -1 || event.pointerId !== catPointerId) return;
		const value = catDragValue;
		const wasMoved = catMoved;
		const over = catHover;
		resetCatDrag();
		if (wasMoved) {
			catSuppressClick = true;
			setTimeout(() => {
				catSuppressClick = false;
			}, 0);
			if (over && value !== null) answerCat(value);
		}
	}
	function catCancel(event: PointerEvent): void {
		if (catPointerId === -1 || event.pointerId !== catPointerId) return;
		resetCatDrag();
	}
	function catClick(value: number): void {
		if (catSuppressClick) return;
		answerCat(value);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			hopTimers.clear();
			radTimers.clear();
			catTimers.clear();
			radCheckTimer = null;
			iteration = key;
			if (key === 'A') resetHop();
			else if (key === 'B') resetRad();
			else resetCat();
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
		)
			return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}
	function resetActive(): void {
		if (iteration === 'A') resetHop();
		else if (iteration === 'B') resetRad();
		else resetCat();
	}
	onDestroy(() => {
		alive = false;
		hopTimers.clear();
		radTimers.clear();
		catTimers.clear();
		radCheckTimer = null;
	});

	function panelFor(
		board: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		wrongValue: number | null,
		picked: number | null,
		misses: number,
		label: string,
		verbs: { wrong: (v: number) => string; right: (v: number) => string }
	) {
		const current: NextNumberDemoBoard = DEMO_BOARDS[board] ?? DEMO_BOARDS[0];
		const choice =
			feedback === 'wrong' && wrongValue !== null
				? verbs.wrong(wrongValue)
				: feedback === 'correct' && picked !== null
					? verbs.right(picked)
					: '—';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown.join(' · ')} · ?`,
			progressLabel: label,
			progress: done ? '—' : `${feedback === 'correct' && picked !== null ? 1 : 0} / 1`,
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	}
	const statePanel = $derived.by(() => {
		if (iteration === 'A')
			return panelFor(
				hopBoard,
				hopDone,
				hopFeedback,
				hopWrongValue,
				hopPicked,
				hopMisses,
				'Hopped',
				{
					wrong: (v) => `Hopped to ${v} · not next`,
					right: (v) => `Hopped to ${v} ✓`
				}
			);
		if (iteration === 'B')
			return panelFor(
				radBoard,
				radDone,
				radFeedback,
				radWrongValue,
				radPicked,
				radMisses,
				'Tuned',
				{
					wrong: (v) => `Tuned to ${v} · not next`,
					right: (v) => `Tuned to ${v} ✓`
				}
			);
		return panelFor(
			catBoard,
			catDone,
			catFeedback,
			catWrongValue,
			catPicked,
			catMisses,
			'Attached',
			{
				wrong: (v) => `Snapped ${v} · not next`,
				right: (v) => `Snapped ${v} ✓`
			}
		);
	});
</script>

<svelte:head>
	<title>Lumi — What number is next? redesign round 2 rework (3 new mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (mechanics rework) · not shipped</span>
		<h1>What number is next? — mechanics rework</h1>
		<p>
			Learning goal: <strong>{m.next_desc()}</strong> The existing game is kind <code>choice</code>
			with native
			<code>numberRow</code>, prompt <code>next_prompt</code> ({m.next_prompt()}) and hint
			<code>next_hint</code>
			({m.next_hint()}). The round-1 trio (orchard trail, train station, bunny tower) was rejected
			as not appealing, so this round prototypes three brand-new mechanics over the same four demo
			boards mirroring the level ladder — Board 1 Level 1 / apple / 1, 2 → 3 (2 shown), Board 2
			Level 4 / banana / 4, 5, 6 → 7, Board 3 Level 7 / lemon / 2, 4, 6 → 8 (step 2), Board 4 Level
			10 / watermelon / 6, 7, 8, 9 → 10 (4 shown, tight) — reusing the 10 approved shared realistic
			<code>fruit.*</code>
			stickers and the shared realistic bunny
			<code>face.happy</code> sticker in A (no new stickers, art keys or messages).
			<strong>A Bunny's number-line hop</strong> — a sunny meadow with an ordered snake path of ten
			stepping stones 1–10; the shown numbers are honey-marked with dotted hop arcs labelled +1 or
			+2, and Bunny sits on the last shown number. Tap any stone: Bunny hops there in one measured
			hop; the right stone greens with 6 sparks, the wrong stone corals, Bunny oops-wobbles, locks
			900 ms and hops back. <strong>B Cozy radio number dial</strong>
			— a wooden tabletop radio in a warm living room with speaker slats, antenna, a 1–10 tuner scale,
			moving needle, readout window, turning honey knob and ‹ › station buttons (no answer buttons are
			shown — the sequence sits on the radio's wooden row strip). Step the dial; when it rests 420 ms
			the radio tunes by itself: the next station greens with floating musical notes and 6 sparks, a wrong
			station crackles coral and locks 900 ms. <strong>C Counting caterpillar</strong> — a storybook
			garden where the shown row grows into a caterpillar of numbered bead segments (each with its
			numeral and that many fruit minis) ending in a dashed “?” tail hook; all eight numbered tray
			pieces (1–10) sit on the leaf below. Drag the right segment onto the tail (fixed rotated
			ghost, dimmed source, hot honey tail, calm drop-away) or tap it: the right segment snaps
			green, the caterpillar wiggles, fruit minis pop in (45 ms stagger) with 6 sparks; a wrong
			segment wobbles coral + 900 ms lock. Wrong choices always show coral + <code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code> “Yes!”, a filled honey pip after the 1040 ms hold and advance; done screens
			have Confetti + Play again + 3 stars. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What number is next mechanics rework">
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
				{#if hopDone}
					<div class="proto-done">
						<Confetti />
						<div class="hop-win-art" aria-hidden="true">
							<span class="hop-win-cue"><FruitArt fruit="apple" /></span>
							<span class="hop-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="hop-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetHop}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {hopBoard + 1} of {TOTAL_DEMO_BOARDS} · {hopCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="hop-helper" class:good={hopSolved}>{hopHelper}</p>
					<div class="hop-pips" aria-hidden="true">
						{#each hopPips as done, index (index)}
							<span class="hop-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="hop-stage"
						class:good={hopSolved}
						class:wrong={hopFeedback === 'wrong'}
						data-feedback={hopFeedback ?? ''}
						data-board={hopBoard + 1}
						data-bunny={hopBunny}
						data-bunny-mood={hopBunnyMood}
					>
						<span class="hop-sky" aria-hidden="true"></span>
						<span class="hop-sun" aria-hidden="true"></span>
						<span class="hop-cloud c1" aria-hidden="true"></span>
						<span class="hop-cloud c2" aria-hidden="true"></span>
						<span class="hop-hill back" aria-hidden="true"></span>
						<span class="hop-hill front" aria-hidden="true"></span>
						<span class="hop-grass" aria-hidden="true"></span>
						<span class="hop-stream" aria-hidden="true"></span>
						<i class="hop-flower f1" aria-hidden="true"></i>
						<i class="hop-flower f2" aria-hidden="true"></i>
						<i class="hop-flower f3" aria-hidden="true"></i>
						<i class="hop-flower f4" aria-hidden="true"></i>
						<span class="hop-reed r1" aria-hidden="true"></span>
						<span class="hop-reed r2" aria-hidden="true"></span>
						<div class="hop-row" aria-label={m.next_prompt()}>
							{#each hopCurrent.shown as value, index (index)}
								<span class="hop-row-num">{value}</span>
							{/each}
							<span class="hop-row-q">?</span>
						</div>
						<div class="hop-board">
							<svg
								class="hop-arcs"
								viewBox="0 0 100 100"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								{#each hopArcList as arc, index (index)}
									<path class="hop-arc" d={arc.d} />
								{/each}
							</svg>
							{#each hopArcList as arc, index (index)}
								<span
									class="hop-arc-label"
									style={`left:${arc.x}%; top:${arc.y}%;`}
									data-diff={arc.diff}
									aria-hidden="true"
								>
									{arc.label}
								</span>
							{/each}
							{#each range(10) as offset (offset)}
								{@const stone = offset + 1}
								{@const pos = hopStonePosition(stone)}
								<button
									class="hop-stone"
									class:visited={hopCurrent.shown.includes(stone)}
									class:current={hopBunny === stone}
									class:correct={hopSolved && hopPicked === stone}
									class:wrong={hopFeedback === 'wrong' && hopWrongValue === stone}
									data-value={stone}
									type="button"
									disabled={hopDone || hopFeedback !== null || hopHopping}
									aria-label={`Stone ${stone}`}
									style={`grid-column:${pos.col + 1}; grid-row:${pos.row === 0 ? 1 : 2};`}
									onclick={() => answerHop(stone)}
								>
									<span class="hop-stone-num">{stone}</span>
									{#if hopCurrent.shown.includes(stone)}
										<span
											class="hop-stone-mark"
											class:done={stone !== hopCurrent.shown.at(-1)}
											aria-hidden="true"
										>
											✓
										</span>
									{/if}
								</button>
							{/each}
							{#key hopBoard}
								<span
									class="hop-bunny"
									style={`--x:${hopStonePosition(hopBunny).x}%; --y:${hopStonePosition(hopBunny).y}%;`}
									aria-hidden="true"
								>
									<span
										class="hop-bunny-inner"
										class:jump={hopBunnyMood === 'jump'}
										class:happy={hopBunnyMood === 'happy'}
										class:oops={hopBunnyMood === 'oops'}
									>
										<span class="hop-bunny-face"><BunnyFace emotion="happy" /></span>
									</span>
								</span>
							{/key}
							{#if hopSolved}
								<span
									class="hop-burst"
									style={`left:${hopAnswerPos.x}%; top:${hopAnswerPos.y}%;`}
									aria-hidden="true"
								>
									{#each SPARKS as spark, index (index)}
										<i
											class="hop-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
						</div>
					</div>
					<p
						class="feedback hop-feedback"
						class:good={hopFeedback === 'correct'}
						class:retry={hopFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if hopFeedback === 'correct'}{m.correctTap()}{:else if hopFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if radDone}
					<div class="proto-done">
						<Confetti />
						<div class="rad-win-art" aria-hidden="true">
							<span class="rad-win-cue"><FruitArt fruit="apple" /></span>
							<span class="rad-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="rad-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetRad}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {radBoard + 1} of {TOTAL_DEMO_BOARDS} · {radCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="rad-helper" class:good={radSolved}>{radHelper}</p>
					<div class="rad-pips" aria-hidden="true">
						{#each radPips as done, index (index)}
							<span class="rad-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="rad-stage"
						class:good={radSolved}
						class:wrong={radFeedback === 'wrong'}
						data-feedback={radFeedback ?? ''}
						data-board={radBoard + 1}
						data-dial={radDial}
						data-phase={radPhase}
					>
						<span class="rad-wall" aria-hidden="true"></span>
						<span class="rad-room-window" aria-hidden="true">
							<i class="rad-room-sky"></i><i class="rad-room-sun"></i><i class="rad-room-cloud"
							></i><i class="rad-room-bars"></i>
						</span>
						<span class="rad-plant" aria-hidden="true"><i></i><i></i><i></i></span>
						<span class="rad-books" aria-hidden="true"><i></i><i></i><i></i></span>
						<span class="rad-table" aria-hidden="true"></span>
						<div class="rad-radio" class:good={radSolved} class:wrong={radFeedback === 'wrong'}>
							<span class="rad-antenna" aria-hidden="true"></span>
							<span class="rad-cabinet-top" aria-hidden="true"></span>
							<div class="rad-speaker" aria-hidden="true">
								{#each range(6) as i (i)}
									<i></i>
								{/each}
							</div>
							<div class="rad-panel">
								<div class="rad-row" aria-label={m.next_prompt()}>
									{#each radCurrent.shown as value, index (index)}
										<span class="rad-row-num">{value}</span>
									{/each}
									<span class="rad-row-q">?</span>
								</div>
								<div class="rad-tuner" class:good={radSolved} class:wrong={radFeedback === 'wrong'}>
									<span class="rad-tuner-glow" aria-hidden="true"></span>
									<span
										class="rad-needle"
										style={`left:${(6 + radNeedle * 0.88).toFixed(2)}%`}
										data-needle
										aria-hidden="true"
									></span>
									<span class="rad-scale" aria-hidden="true">
										{#each range(10) as offset (offset)}
											{@const station = offset + 1}
											<span
												class="rad-tick"
												class:lit={station === radDial}
												style={`left:${(6 + (offset / 9) * 88).toFixed(2)}%`}
												data-tick={station}
											>
												<i></i><b>{station}</b>
											</span>
										{/each}
									</span>
								</div>
								<div
									class="rad-readout"
									class:good={radSolved}
									class:wrong={radFeedback === 'wrong'}
									aria-live="polite"
								>
									<span class="rad-readout-label">Station</span>
									<strong class="rad-readout-num" data-rad-dial>{radDial}</strong>
								</div>
							</div>
							<div class="rad-controls">
								<button
									class="rad-arrow rad-down"
									type="button"
									aria-label="Lower station"
									disabled={radDone || radFeedback !== null}
									onclick={() => tuneRad(-1)}
								>
									‹
								</button>
								<span
									class="rad-knob"
									class:checking={radChecking}
									style={`--rot:${radKnob}deg;`}
									aria-hidden="true"
								>
									<i></i>
								</span>
								<button
									class="rad-arrow rad-up"
									type="button"
									aria-label="Higher station"
									disabled={radDone || radFeedback !== null}
									onclick={() => tuneRad(1)}
								>
									›
								</button>
							</div>
							<span class="rad-feet" aria-hidden="true"></span>
							{#if radSolved}
								<span class="rad-notes" aria-hidden="true"><i>♪</i><i>♫</i><i>♪</i><i>♫</i></span>
								<span class="rad-burst" aria-hidden="true">
									{#each SPARKS as spark, index (index)}
										<i
											class="rad-spark"
											style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
										></i>
									{/each}
								</span>
							{/if}
							{#if radFeedback === 'wrong'}
								<span class="rad-static" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
							{/if}
						</div>
					</div>
					<p
						class="feedback rad-feedback"
						class:good={radFeedback === 'correct'}
						class:retry={radFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if radFeedback === 'correct'}{m.correctTap()}{:else if radFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if catDone}
					<div class="proto-done">
						<Confetti />
						<div class="cat-win-art" aria-hidden="true">
							<span class="cat-win-cue"><FruitArt fruit="apple" /></span>
							<span class="cat-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="cat-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetCat}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {catBoard + 1} of {TOTAL_DEMO_BOARDS} · {catCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="cat-helper" class:good={catSolved}>{catHelper}</p>
					<div class="cat-pips" aria-hidden="true">
						{#each catPips as done, index (index)}
							<span class="cat-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="cat-stage"
						class:good={catSolved}
						class:wrong={catFeedback === 'wrong'}
						data-feedback={catFeedback ?? ''}
						data-board={catBoard + 1}
					>
						<span class="cat-sky" aria-hidden="true"></span>
						<span class="cat-sun" aria-hidden="true"></span>
						<span class="cat-cloud c1" aria-hidden="true"></span>
						<span class="cat-cloud c2" aria-hidden="true"></span>
						<span class="cat-hill back" aria-hidden="true"></span>
						<span class="cat-hill front" aria-hidden="true"></span>
						<span class="cat-grass" aria-hidden="true"></span>
						<i class="cat-flower f1" aria-hidden="true"></i>
						<i class="cat-flower f2" aria-hidden="true"></i>
						<i class="cat-flower f3" aria-hidden="true"></i>
						<span class="cat-leaf" aria-hidden="true"></span>
						<div class="cat-scene">
							<div class="cat-critter" class:wiggle={catSolved}>
								<span class="cat-head" aria-hidden="true">
									<i class="cat-antenna a1"></i>
									<i class="cat-antenna a2"></i>
									<i class="cat-eye e1"></i>
									<i class="cat-eye e2"></i>
									<i class="cat-smile"></i>
								</span>
								{#each catCurrent.shown as value, index (index)}
									<div class="cat-seg" data-value={value}>
										<strong class="cat-seg-num">{value}</strong>
										<span class="cat-seg-minis" aria-hidden="true">
											{#each range(value) as i (i)}
												<span class="cat-mini" style={`--d:${i * 30}ms`}>
													<FruitArt fruit={catCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
									</div>
								{/each}
								<div
									class="cat-slot"
									class:filled={catSolved}
									class:hot={catDragActive && catHover}
									class:wrong={catFeedback === 'wrong'}
									data-value={catSolved ? catCurrent.answer : '?'}
									aria-label="Empty tail segment"
								>
									{#if catSolved}
										<strong class="cat-seg-num">{catCurrent.answer}</strong>
										<span class="cat-seg-minis" aria-hidden="true">
											{#each range(catCurrent.answer) as i (i)}
												<span class="cat-mini" style={`--d:${i * MINI_STAGGER}ms`}>
													<FruitArt fruit={catCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
										<span class="cat-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="cat-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{:else}
										<span class="cat-q">?</span>
									{/if}
								</div>
							</div>
						</div>
						<div class="cat-tray" role="group" aria-label="Numbered segments">
							{#each catCurrent.tray as option (option)}
								<button
									class="cat-tile"
									class:wrong={catFeedback === 'wrong' && catWrongValue === option}
									class:used={catSolved && catPicked === option}
									class:dim={catDragActive && catDragValue === option}
									data-value={option}
									type="button"
									disabled={catBusy || catDone}
									aria-label={String(option)}
									onpointerdown={(event) => catDown(event, option)}
									onclick={() => catClick(option)}
								>
									<span class="cat-tile-num">{option}</span>
									<span class="cat-tile-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback cat-feedback"
						class:good={catFeedback === 'correct'}
						class:retry={catFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if catFeedback === 'correct'}{m.correctTap()}{:else if catFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Row</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
					<dd data-state="progress">{statePanel.progress}</dd>
				</div>
				<div>
					<dt>Last move</dt>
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

	<section class="proto-tray" aria-label="Fruits in What number is next?">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys or messages in
				this mechanics rework) plus the shared realistic bunny <code>face.happy</code> sticker in A
				— legacy <code>FruitArt</code>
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

{#if iteration === 'C' && catGhost && catDragActive && catDragValue !== null}
	<span class="cat-ghost" style={`left:${catGhost.x}px; top:${catGhost.y}px;`} aria-hidden="true">
		<span class="cat-ghost-num">{catDragValue}</span>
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
	onpointermove={catMove}
	onpointerup={catUp}
	onpointercancel={catCancel}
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

	.hop-win-art,
	.rad-win-art,
	.cat-win-art {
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

	.hop-win-cue,
	.rad-win-cue,
	.cat-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hop-win-cue :global(svg),
	.rad-win-cue :global(svg),
	.cat-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hop-win-stars,
	.rad-win-stars,
	.cat-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.hop-win-stars span:nth-child(2),
	.rad-win-stars span:nth-child(2),
	.cat-win-stars span:nth-child(2) {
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
	.hop-helper,
	.rad-helper,
	.cat-helper {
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

	.hop-helper.good,
	.rad-helper.good,
	.cat-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.hop-pips,
	.rad-pips,
	.cat-pips {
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

	.hop-pip,
	.rad-pip,
	.cat-pip {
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

	.hop-pip.full,
	.rad-pip.full,
	.cat-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.hop-pip.full::before,
	.rad-pip.full::before,
	.cat-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.hop-spark,
	.rad-spark,
	.cat-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: nx-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.hop-spark:nth-child(even),
	.rad-spark:nth-child(even),
	.cat-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.hop-spark:nth-child(3n),
	.rad-spark:nth-child(3n),
	.cat-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Bunny's number-line hop ───────────────────────────────────────── */
	.hop-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.65rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
		transition: box-shadow 160ms ease;
	}

	.hop-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.hop-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.hop-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #bde8fc 0%, #fdf7e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.hop-sun {
		position: absolute;
		right: 1.2rem;
		top: 0.8rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.4),
			0 0 0 0.85rem rgba(255, 226, 130, 0.17);
		z-index: 1;
		pointer-events: none;
	}

	.hop-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.12rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.86rem 0.14rem 0 -0.08rem #ffffff,
			-0.68rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: nx-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.hop-cloud.c1 {
		left: 26%;
		top: 1rem;
	}

	.hop-cloud.c2 {
		right: 5.6rem;
		top: 1.7rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.hop-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.hop-hill.back {
		top: 21%;
		height: 19%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.hop-hill.front {
		top: 26%;
		height: 16%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.hop-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 68%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.hop-stream {
		position: absolute;
		left: 4%;
		right: 4%;
		top: 49%;
		height: 3.1rem;
		border-radius: 45% 55% 48% 52% / 42% 45% 55% 58%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.22) 0 0.2rem,
				transparent 0.2rem 1.4rem
			),
			linear-gradient(180deg, #bfe8fb, #86cdee);
		border: 2px solid #76bcdd;
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.5);
		z-index: 1;
		pointer-events: none;
	}

	.hop-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.hop-flower.f1 {
		left: 1.1rem;
		bottom: 1.1rem;
	}

	.hop-flower.f2 {
		right: 1.3rem;
		bottom: 0.9rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.hop-flower.f3 {
		left: 5.8rem;
		bottom: 0.65rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.hop-flower.f4 {
		right: 5.8rem;
		bottom: 0.8rem;
	}

	.hop-reed {
		position: absolute;
		top: 44%;
		width: 0.24rem;
		height: 2.3rem;
		border-radius: 999px;
		background: #6aa84f;
		z-index: 2;
		pointer-events: none;
	}

	.hop-reed::before {
		content: '';
		position: absolute;
		left: -0.09rem;
		top: -0.28rem;
		width: 0.42rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #a66f38;
	}

	.hop-reed.r1 {
		left: 5%;
		transform: rotate(-6deg);
	}

	.hop-reed.r2 {
		right: 5%;
		transform: rotate(7deg);
	}

	.hop-row {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.24rem;
		margin-top: 0.1rem;
		padding: 0.22rem 0.5rem;
		border-radius: 0.75rem;
		border: 2px solid #c99554;
		background: #fff8ea;
		box-shadow: 0 0.16rem 0 rgba(90, 55, 20, 0.18);
	}

	.hop-row-num,
	.hop-row-q {
		display: grid;
		place-items: center;
		min-width: 1.65rem;
		height: 1.65rem;
		padding: 0 0.25rem;
		border-radius: 0.45rem;
		background: #f3d7a4;
		border: 1.5px solid #b98548;
		color: #5b3510;
		font-size: 0.98rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
	}

	.hop-row-q {
		background: #fffdf7;
		border-style: dashed;
		color: #b07a3a;
	}

	.hop-board {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		grid-template-rows: 1fr 1fr;
		width: 100%;
		max-width: 39rem;
		height: 21.6rem;
		margin-top: 0.4rem;
		box-sizing: border-box;
	}

	.hop-arcs {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 1;
		pointer-events: none;
		overflow: visible;
	}

	.hop-arc {
		fill: none;
		stroke: #ffe08a;
		stroke-width: 0.9;
		stroke-linecap: round;
		stroke-dasharray: 2.4 2.6;
		vector-effect: non-scaling-stroke;
		filter: drop-shadow(0 0 2px rgba(120, 70, 10, 0.35));
	}

	.hop-arc-label {
		position: absolute;
		z-index: 3;
		transform: translate(-50%, -50%);
		padding: 0.02rem 0.34rem;
		border-radius: 999px;
		background: #fff8e6;
		border: 1.5px solid #e2b867;
		color: #7a4a12;
		font-size: 0.68rem;
		font-weight: 900;
		line-height: 1.25;
		box-shadow: 0 0.1rem 0 rgba(90, 55, 20, 0.16);
		pointer-events: none;
		box-sizing: border-box;
	}

	.hop-stone {
		position: relative;
		z-index: 2;
		justify-self: center;
		align-self: center;
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 3.7rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #9aa3a8;
		background: radial-gradient(circle at 38% 32%, #f3f5f5 0 26%, #cfd6d9 58%, #aeb8bd 100%);
		color: #3f4a50;
		cursor: pointer;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.2rem 0 #7f8a90,
			0 0.36rem 0.55rem rgba(50, 60, 70, 0.24);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.hop-stone:disabled {
		cursor: default;
	}

	.hop-stone:hover:not(:disabled) {
		transform: translateY(-0.1rem) scale(1.04);
	}

	.hop-stone:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.hop-stone-num {
		position: relative;
		z-index: 2;
		font-size: 1.45rem;
		font-weight: 900;
		line-height: 1;
	}

	.hop-stone-mark {
		position: absolute;
		right: -0.24rem;
		top: -0.2rem;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #f5a623;
		border: 1.5px solid #fff8ea;
		color: #fffdf7;
		font-size: 0.62rem;
		font-weight: 900;
		line-height: 1;
	}

	.hop-stone-mark.done {
		background: #e0ac3e;
	}

	.hop-stone.visited {
		border-color: #c98f4e;
		background: radial-gradient(circle at 38% 32%, #fff3d6 0 26%, #f3d7a4 58%, #e3bb7c 100%);
		color: #5b3510;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.2rem 0 #a66f38,
			0 0.36rem 0.55rem rgba(90, 55, 20, 0.22);
	}

	.hop-stone.visited .hop-stone-mark {
		background: #6fbf73;
	}

	.hop-stone.current {
		border-color: #d9932c;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.34),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.2rem 0 #a66f38;
	}

	.hop-stone.correct {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #e5f7d5 0 26%, #b6e39c 58%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.4),
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.2rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.hop-stone.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 32%, #ffe9e7 0 26%, #f7b6b1 58%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.32),
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.2rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.hop-bunny {
		position: absolute;
		z-index: 6;
		left: var(--x);
		top: var(--y);
		width: 3.1rem;
		height: 3.1rem;
		margin-top: -1.62rem;
		transform: translate(-50%, -100%);
		transition:
			left 280ms cubic-bezier(0.3, 1.15, 0.5, 1),
			top 280ms cubic-bezier(0.3, 1.15, 0.5, 1);
		pointer-events: none;
	}

	.hop-bunny-inner {
		display: block;
		width: 100%;
		height: 100%;
		transform-origin: 50% 100%;
	}

	.hop-bunny-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(60, 45, 30, 0.28));
	}

	.hop-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hop-bunny-inner.jump {
		animation: nx-hop-token-jump 280ms ease;
	}

	.hop-bunny-inner.happy {
		animation: nx-hop-token-happy 520ms ease;
	}

	.hop-bunny-inner.oops {
		animation: nx-hop-token-oops 420ms ease;
	}

	.hop-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	/* ── B — Cozy radio number dial ────────────────────────────────────────── */
	.rad-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		background: #fff2dd;
		transition: box-shadow 160ms ease;
	}

	.rad-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.rad-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.rad-wall {
		position: absolute;
		inset: 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(232, 170, 130, 0.16) 0 1.2rem,
				transparent 1.2rem 2.4rem
			),
			linear-gradient(180deg, #fff4e2 0%, #ffe6c8 62%, #f3d4a6 62% 100%);
		pointer-events: none;
		z-index: 0;
	}

	.rad-room-window {
		position: absolute;
		left: 1.05rem;
		top: 0.95rem;
		width: 6rem;
		height: 4.6rem;
		border-radius: 0.9rem;
		border: 3px solid #a66f38;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 3px #fff8ea,
			0 0.2rem 0 rgba(90, 55, 20, 0.18);
		z-index: 1;
		box-sizing: border-box;
	}

	.rad-room-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe6fb, #fff4d6);
	}

	.rad-room-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
	}

	.rad-room-cloud {
		position: absolute;
		left: 0.55rem;
		top: 1.4rem;
		width: 1.8rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #fff;
		box-shadow:
			0.56rem 0.1rem 0 -0.04rem #fff,
			-0.42rem 0.1rem 0 -0.1rem #fff;
		animation: nx-cloud-drift 9s ease-in-out infinite alternate;
	}

	.rad-room-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 47%, #fff8ea 47% 53%, transparent 53%),
			linear-gradient(0deg, transparent 47%, #fff8ea 47% 53%, transparent 53%);
		opacity: 0.92;
	}

	.rad-plant {
		position: absolute;
		right: 1.2rem;
		top: 1.1rem;
		width: 2.6rem;
		height: 3.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.rad-plant i {
		position: absolute;
		bottom: 0.7rem;
		width: 0.85rem;
		height: 1.55rem;
		border-radius: 0.5rem;
		background: #6fbb60;
		transform-origin: 50% 100%;
	}

	.rad-plant i:nth-child(1) {
		left: 0.05rem;
		transform: rotate(-26deg);
		background: #7fc76c;
	}

	.rad-plant i:nth-child(2) {
		left: 0.85rem;
		height: 1.9rem;
		background: #8fd47c;
	}

	.rad-plant i:nth-child(3) {
		right: 0.05rem;
		transform: rotate(26deg);
	}

	.rad-plant::after {
		content: '';
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.42rem 0.42rem;
		background: linear-gradient(180deg, #d68f5c, #b56a3c);
		border: 2px solid #8f5a2b;
		box-sizing: border-box;
	}

	.rad-books {
		position: absolute;
		left: 1.2rem;
		bottom: 6.3rem;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		z-index: 1;
		pointer-events: none;
	}

	.rad-books i {
		display: block;
		height: 0.55rem;
		border-radius: 0.16rem;
		border: 2px solid #8f5a2b;
		box-sizing: border-box;
	}

	.rad-books i:nth-child(1) {
		width: 3.6rem;
		background: #f28a7a;
	}

	.rad-books i:nth-child(2) {
		width: 3.1rem;
		background: #7ec8e8;
	}

	.rad-books i:nth-child(3) {
		width: 3.4rem;
		background: #ffd66e;
	}

	.rad-table {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 24%;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.14) 0 0.12rem, transparent 0.12rem 4rem),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		z-index: 1;
		pointer-events: none;
	}

	.rad-radio {
		position: relative;
		z-index: 3;
		width: 24rem;
		max-width: 100%;
		margin-top: 1.9rem;
		padding: 1.05rem 1.1rem 0.95rem;
		border-radius: 1.35rem 1.35rem 1.05rem 1.05rem;
		border: 4px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.08) 0 0.12rem,
				transparent 0.12rem 1.6rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.55),
			0 0.4rem 0 rgba(90, 55, 20, 0.22),
			0 0.8rem 1.2rem rgba(90, 55, 20, 0.2);
		display: grid;
		grid-template-columns: 6.1rem minmax(0, 1fr);
		gap: 0.7rem 0.8rem;
		align-items: stretch;
		box-sizing: border-box;
	}

	.rad-radio.good {
		border-color: #4f9f4a;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 250, 235, 0.55),
			0 0 0 0.28rem rgba(111, 191, 115, 0.35),
			0 0.4rem 0 #4f9f4a;
	}

	.rad-radio.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 235, 0.55),
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.4rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.rad-antenna {
		position: absolute;
		right: 1.9rem;
		top: -3.3rem;
		width: 0.24rem;
		height: 3.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #9aa3a8, #6f7a80);
		transform: rotate(24deg);
		transform-origin: 50% 100%;
		pointer-events: none;
	}

	.rad-antenna::before {
		content: '';
		position: absolute;
		left: -0.18rem;
		top: -0.3rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff7d6 0 30%, #f5a623 70%);
		border: 2px solid #c98f4e;
		box-sizing: border-box;
	}

	.rad-cabinet-top {
		position: absolute;
		left: 50%;
		top: -0.72rem;
		width: 9rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.6rem 0.6rem 0.2rem 0.2rem;
		border: 3px solid #8f5a2b;
		background: linear-gradient(180deg, #f7cf9a, #e3ab68);
		box-shadow: inset 0 0.12rem 0 rgba(255, 245, 220, 0.6);
		pointer-events: none;
		box-sizing: border-box;
	}

	.rad-speaker {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		padding: 0.55rem 0.4rem;
		border-radius: 0.8rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 240, 210, 0.18) 0 0.1rem,
				transparent 0.1rem 0.42rem
			),
			linear-gradient(180deg, #c98f4e, #a66f38);
		box-shadow: inset 0 0.14rem 0 rgba(255, 235, 205, 0.4);
		box-sizing: border-box;
	}

	.rad-speaker i {
		display: block;
		height: 0.22rem;
		border-radius: 999px;
		background: rgba(65, 38, 12, 0.5);
		box-shadow: 0 0.06rem 0 rgba(255, 235, 205, 0.25);
	}

	.rad-radio.wrong .rad-speaker i {
		background: rgba(140, 35, 28, 0.55);
	}

	.rad-panel {
		display: flex;
		flex-direction: column;
		gap: 0.42rem;
		min-width: 0;
	}

	.rad-row {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.22rem;
		padding: 0.18rem 0.35rem;
		border-radius: 0.55rem;
		border: 2px solid #8f5a2b;
		background: #fff8ea;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.6);
	}

	.rad-row-num,
	.rad-row-q {
		display: grid;
		place-items: center;
		min-width: 1.5rem;
		height: 1.5rem;
		padding: 0 0.22rem;
		border-radius: 0.4rem;
		background: #f3d7a4;
		border: 1.5px solid #b98548;
		color: #5b3510;
		font-size: 0.92rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
	}

	.rad-row-q {
		background: #fffdf7;
		border-style: dashed;
		color: #b07a3a;
	}

	.rad-tuner {
		position: relative;
		height: 3.2rem;
		padding: 0.2rem 0.3rem 0;
		border-radius: 0.65rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 240, 210, 0.08) 0 0.16rem,
				transparent 0.16rem 0.5rem
			),
			linear-gradient(180deg, #4b3a2c, #33261c);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(0, 0, 0, 0.35),
			0 0.1rem 0 rgba(255, 235, 205, 0.3);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			box-shadow 150ms ease;
	}

	.rad-tuner.good {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.2rem rgba(111, 191, 115, 0.4),
			inset 0 0.16rem 0.3rem rgba(0, 0, 0, 0.3);
	}

	.rad-tuner.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem rgba(228, 87, 79, 0.34),
			inset 0 0.16rem 0.3rem rgba(0, 0, 0, 0.3);
	}

	.rad-tuner-glow {
		position: absolute;
		inset: 0.25rem 0.4rem 0.85rem 0.4rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, rgba(255, 226, 150, 0.34), rgba(255, 196, 96, 0.12));
		opacity: 0;
		transition: opacity 160ms ease;
		pointer-events: none;
	}

	.rad-tuner.good .rad-tuner-glow {
		opacity: 1;
	}

	.rad-scale {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.28rem;
		bottom: 0.16rem;
	}

	.rad-tick {
		position: absolute;
		top: 0;
		bottom: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.rad-tick i {
		display: block;
		width: 2px;
		height: 0.55rem;
		border-radius: 999px;
		background: #c9a97e;
	}

	.rad-tick b {
		color: #f3dfc0;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1;
	}

	.rad-tick.lit i {
		background: #ffd66e;
		box-shadow: 0 0 0.3rem #ffd66e;
	}

	.rad-tick.lit b {
		color: #fff3d0;
	}

	.rad-needle {
		position: absolute;
		top: -0.12rem;
		bottom: -0.16rem;
		width: 0.22rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ff8f7e, #e4574f);
		box-shadow:
			0 0 0.4rem rgba(242, 138, 122, 0.75),
			0 0 0 1.5px rgba(255, 246, 235, 0.7);
		transform: translateX(-50%);
		transition: left 160ms ease;
		z-index: 2;
		pointer-events: none;
	}

	.rad-readout {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		padding: 0.16rem 0.55rem 0.16rem 0.65rem;
		border-radius: 0.55rem;
		border: 2.5px solid #8f5a2b;
		background: #fff6dc;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.6);
		transition:
			border-color 150ms ease,
			background 150ms ease;
	}

	.rad-readout.good {
		border-color: #4f9f4a;
		background: #eaf8df;
	}

	.rad-readout.wrong {
		border-color: #e4574f;
		background: #ffe7e4;
		animation: nx-shake 420ms ease;
	}

	.rad-readout-label {
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8f5a1e;
	}

	.rad-readout-num {
		font-size: 1.4rem;
		font-weight: 900;
		line-height: 1;
		color: #5b3510;
	}

	.rad-readout.good .rad-readout-num {
		color: #2d6b32;
	}

	.rad-readout.wrong .rad-readout-num {
		color: #a13128;
	}

	.rad-controls {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
	}

	.rad-arrow {
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		padding: 0 0 0.16rem;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #ffe7a3 0 26%, #f7c85a 56%, #dfa236 100%);
		color: #6b3d0a;
		font-size: 1.8rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0.2rem 0 #a1651a,
			0 0.32rem 0.5rem rgba(70, 40, 10, 0.22);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.rad-arrow:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.rad-arrow:hover:not(:disabled) {
		transform: translateY(-0.12rem);
	}

	.rad-arrow:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.rad-knob {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		border-radius: 50%;
		border: 4px solid #8f5a2b;
		background: radial-gradient(circle at 38% 32%, #ffe9b0 0 22%, #f5b94f 56%, #cf8f2c 100%);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 250, 235, 0.65),
			0 0.26rem 0 #8f5a2b,
			0 0.45rem 0.6rem rgba(70, 40, 10, 0.26);
		transform: rotate(var(--rot, 0deg));
		transition: transform 160ms ease;
		box-sizing: border-box;
	}

	.rad-knob i {
		width: 0.42rem;
		height: 1.5rem;
		border-radius: 999px;
		background: #7a4a12;
		box-shadow: 0 0 0 2px rgba(255, 246, 225, 0.6);
		transform: translateY(-0.55rem);
	}

	.rad-knob.checking {
		animation: nx-knob-hum 420ms linear infinite;
	}

	.rad-feet {
		position: absolute;
		left: 1.3rem;
		right: 1.3rem;
		bottom: -0.62rem;
		height: 0.55rem;
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		background: #7a4a12;
		box-shadow: inset 0 0.1rem 0 rgba(255, 235, 205, 0.35);
		pointer-events: none;
	}

	.rad-notes {
		position: absolute;
		left: 50%;
		top: -1.6rem;
		width: 0;
		height: 0;
		z-index: 7;
		pointer-events: none;
	}

	.rad-notes i {
		position: absolute;
		color: #4f9f4a;
		font-size: 1.35rem;
		font-weight: 900;
		font-style: normal;
		text-shadow: 0 0.12rem 0 rgba(255, 255, 255, 0.8);
		opacity: 0;
		animation: nx-note-float 1100ms ease-out infinite;
	}

	.rad-notes i:nth-child(1) {
		left: -5.6rem;
		top: -0.4rem;
		animation-delay: 0ms;
	}

	.rad-notes i:nth-child(2) {
		left: -2.2rem;
		top: -1.1rem;
		animation-delay: 140ms;
	}

	.rad-notes i:nth-child(3) {
		left: 2.1rem;
		top: -1rem;
		animation-delay: 70ms;
		color: #f5a623;
	}

	.rad-notes i:nth-child(4) {
		left: 5.2rem;
		top: -0.3rem;
		animation-delay: 210ms;
		color: #f5a623;
	}

	.rad-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.rad-static {
		position: absolute;
		left: 50%;
		top: -1.7rem;
		width: 5.4rem;
		height: 1.6rem;
		transform: translateX(-50%);
		z-index: 5;
		pointer-events: none;
	}

	.rad-static i {
		position: absolute;
		width: 1.1rem;
		height: 1.4rem;
		background: #e4574f;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		opacity: 0.9;
		animation: nx-static-jag 360ms steps(2, end) infinite;
	}

	.rad-static i:nth-child(1) {
		left: 0;
		top: 0.2rem;
	}

	.rad-static i:nth-child(2) {
		left: 1.35rem;
		top: -0.1rem;
		animation-delay: 120ms;
	}

	.rad-static i:nth-child(3) {
		left: 2.65rem;
		top: 0.15rem;
		animation-delay: 40ms;
	}

	.rad-static i:nth-child(4) {
		left: 4rem;
		top: -0.05rem;
		animation-delay: 180ms;
	}

	/* ── C — Counting caterpillar ──────────────────────────────────────────── */
	.cat-stage {
		position: relative;
		min-height: 27rem;
		padding: 0.65rem 0.65rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
		transition: box-shadow 160ms ease;
	}

	.cat-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.cat-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.cat-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #c3e9fc 0%, #fdf7e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.cat-sun {
		position: absolute;
		right: 1.2rem;
		top: 0.8rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.4),
			0 0 0 0.85rem rgba(255, 226, 130, 0.17);
		z-index: 1;
		pointer-events: none;
	}

	.cat-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.12rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.86rem 0.14rem 0 -0.08rem #ffffff,
			-0.68rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: nx-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.cat-cloud.c1 {
		left: 24%;
		top: 1rem;
	}

	.cat-cloud.c2 {
		right: 5.6rem;
		top: 1.6rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.cat-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.cat-hill.back {
		top: 24%;
		height: 17%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.cat-hill.front {
		top: 29%;
		height: 14%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.cat-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 64%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.cat-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.cat-flower.f1 {
		left: 1.1rem;
		bottom: 1.1rem;
	}

	.cat-flower.f2 {
		right: 1.3rem;
		bottom: 0.9rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.cat-flower.f3 {
		left: 6.4rem;
		bottom: 0.7rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.cat-leaf {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 36%;
		height: 10.2rem;
		border-radius: 48% 52% 46% 54% / 55% 48% 52% 45%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.12) 0 0.1rem,
				transparent 0.1rem 2.2rem
			),
			linear-gradient(180deg, #8ed27a, #66b55a);
		border: 3px solid #5aa64d;
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 255, 255, 0.25),
			0 0.3rem 0.5rem rgba(40, 90, 35, 0.2);
		z-index: 1;
		pointer-events: none;
		box-sizing: border-box;
	}

	.cat-scene {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		min-height: 11rem;
		margin-top: 1.6rem;
		box-sizing: border-box;
	}

	.cat-critter {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		max-width: 100%;
		transform-origin: 50% 60%;
	}

	.cat-critter.wiggle {
		animation: nx-cat-wiggle 520ms ease;
	}

	.cat-head {
		position: relative;
		flex: none;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe7a3 0 26%, #f7c85a 56%, #e3ad3f 100%);
		border: 3px solid #b9761c;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0.18rem 0 #a1651a;
		box-sizing: border-box;
	}

	.cat-antenna {
		position: absolute;
		top: -0.95rem;
		width: 0.2rem;
		height: 1rem;
		border-radius: 999px;
		background: #b9761c;
		transform-origin: 50% 100%;
	}

	.cat-antenna::before {
		content: '';
		position: absolute;
		left: -0.16rem;
		top: -0.3rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f28a7a;
		border: 2px solid #fff8ea;
		box-sizing: border-box;
	}

	.cat-antenna.a1 {
		left: 0.7rem;
		transform: rotate(-20deg);
	}

	.cat-antenna.a2 {
		right: 0.7rem;
		transform: rotate(20deg);
	}

	.cat-eye {
		position: absolute;
		top: 0.85rem;
		width: 0.42rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #4a2c2a;
	}

	.cat-eye::after {
		content: '';
		position: absolute;
		left: 0.1rem;
		top: 0.08rem;
		width: 0.14rem;
		height: 0.14rem;
		border-radius: 50%;
		background: #fffdf7;
	}

	.cat-eye.e1 {
		left: 0.72rem;
	}

	.cat-eye.e2 {
		right: 0.72rem;
	}

	.cat-smile {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		width: 0.9rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-bottom: 0.16rem solid #7a4a12;
		border-radius: 0 0 50% 50%;
	}

	.cat-seg,
	.cat-slot {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.14rem;
		width: 4.35rem;
		min-height: 4.6rem;
		padding: 0.26rem 0.14rem 0.3rem;
		border-radius: 0.95rem;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 26%, #ffe7a3 0 24%, #f7c85a 58%, #e3ad3f 100%);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.65),
			0 0.18rem 0 #a1651a,
			0 0.3rem 0.45rem rgba(70, 40, 10, 0.2);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.cat-seg::before,
	.cat-slot::before {
		content: '';
		position: absolute;
		left: -0.34rem;
		top: 50%;
		width: 0.42rem;
		height: 2.1rem;
		transform: translateY(-50%);
		border-radius: 0.3rem;
		background: #e3ad3f;
		border: 2.5px solid #b9761c;
		box-sizing: border-box;
		z-index: -1;
	}

	.cat-head + .cat-seg::before {
		display: none;
	}

	.cat-seg-num {
		display: grid;
		place-items: center;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 0.48rem;
		background: #fffaf0;
		border: 2px solid #b9761c;
		color: #6b3d0a;
		font-size: 1.08rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.cat-seg-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.01rem;
		width: 3.85rem;
	}

	.cat-mini {
		display: grid;
		place-items: center;
		width: 0.72rem;
		height: 0.72rem;
	}

	.cat-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cat-slot {
		justify-content: center;
		align-items: center;
		border-style: dashed;
		border-color: #ffffff;
		background: rgba(255, 250, 235, 0.34);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.45),
			0 0.16rem 0 rgba(40, 90, 35, 0.2);
	}

	.cat-slot::before {
		background: rgba(255, 250, 235, 0.45);
		border-color: rgba(255, 255, 255, 0.6);
	}

	.cat-slot .cat-q {
		font-size: 1.9rem;
		font-weight: 900;
		color: #ffffff;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(40, 90, 35, 0.35);
	}

	.cat-slot.hot {
		border-style: solid;
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.4),
			0 0.16rem 0 #c98f4e;
		transform: translateY(-0.12rem) scale(1.04);
	}

	.cat-slot.hot .cat-q {
		color: #b97a1c;
		text-shadow: none;
	}

	.cat-slot.filled {
		border-style: solid;
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 26%, #e5f7d5 0 24%, #b6e39c 58%, #7fc76c 100%);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.4),
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.65),
			0 0.18rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.cat-slot.filled::before {
		background: #7fc76c;
		border-color: #4f9f4a;
	}

	.cat-slot.filled .cat-seg-num {
		background: #4f9f4a;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.cat-slot.filled .cat-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.cat-slot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #ffe7e4;
		box-shadow:
			0 0 0 0.24rem rgba(228, 87, 79, 0.3),
			0 0.16rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.cat-slot.wrong .cat-q {
		color: #c0453d;
		text-shadow: none;
	}

	.cat-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.cat-tray {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.42rem;
		width: 100%;
		margin-top: auto;
		padding: 0.4rem 0.5rem;
		border-radius: 0.95rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.22) 0 0.12rem,
				transparent 0.12rem 0.95rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.cat-tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.05rem;
		height: 3.05rem;
		padding: 0;
		border-radius: 0.62rem;
		border: 2.5px solid #a66f38;
		background: linear-gradient(180deg, #fff4dc, #f0cf9b);
		color: #5b3510;
		font-weight: 900;
		cursor: grab;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.6),
			0 0.16rem 0 rgba(80, 48, 18, 0.25);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
		touch-action: none;
		box-sizing: border-box;
	}

	.cat-tile:disabled {
		cursor: default;
	}

	.cat-tile:hover:not(:disabled) {
		transform: translateY(-0.14rem);
		border-color: #f5a623;
	}

	.cat-tile:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.cat-tile-num {
		position: relative;
		z-index: 2;
		font-size: 1.2rem;
		line-height: 1;
	}

	.cat-tile-dots {
		position: absolute;
		left: 50%;
		bottom: 0.26rem;
		display: flex;
		gap: 0.12rem;
		transform: translateX(-50%);
	}

	.cat-tile-dots i {
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: rgba(120, 75, 30, 0.45);
	}

	.cat-tile.dim {
		opacity: 0.28;
	}

	.cat-tile.used {
		opacity: 0.35;
	}

	.cat-tile.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffe9e7, #f7b6b1);
		color: #7a1f1a;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.16rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.cat-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 0.62rem;
		border: 3px solid #a66f38;
		background: linear-gradient(180deg, #fff4dc, #f0cf9b);
		color: #5b3510;
		font-size: 1.2rem;
		font-weight: 900;
		box-shadow: 0 0.3rem 0.45rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-3deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.cat-ghost-num {
		position: relative;
		z-index: 2;
		line-height: 1;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes nx-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	@keyframes nx-spark {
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

	@keyframes nx-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.28rem) scale(1.06);
		}
	}

	@keyframes nx-shake {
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

	@keyframes nx-mini-pop {
		0% {
			opacity: 0;
			transform: scale(0.3) translateY(0.25rem);
		}
		70% {
			opacity: 1;
			transform: scale(1.15) translateY(-0.08rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	@keyframes nx-hop-token-jump {
		0%,
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.1) rotate(-5deg);
		}
	}

	@keyframes nx-hop-token-happy {
		0%,
		100% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		35% {
			transform: translateY(-0.34rem) scale(1.1) rotate(-4deg);
		}
		65% {
			transform: translateY(-0.12rem) scale(1.04) rotate(4deg);
		}
	}

	@keyframes nx-hop-token-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(0.08rem) rotate(-7deg);
		}
		60% {
			transform: translateY(0.08rem) rotate(7deg);
		}
		85% {
			transform: translateY(0.02rem) rotate(-3deg);
		}
	}

	@keyframes nx-knob-hum {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	@keyframes nx-note-float {
		0% {
			opacity: 0;
			transform: translateY(0.5rem) scale(0.7) rotate(-8deg);
		}
		35% {
			opacity: 1;
			transform: translateY(-0.4rem) scale(1.08) rotate(4deg);
		}
		100% {
			opacity: 0;
			transform: translateY(-1.8rem) scale(1.05) rotate(-4deg);
		}
	}

	@keyframes nx-static-jag {
		0% {
			opacity: 0.95;
			transform: translateY(0) scale(1);
		}
		50% {
			opacity: 0.55;
			transform: translateY(-0.12rem) scale(1.08);
		}
		100% {
			opacity: 0.95;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes nx-cat-wiggle {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		25% {
			transform: translateY(-0.16rem) rotate(-2deg) scale(1.03);
		}
		50% {
			transform: translateY(0) rotate(0deg) scale(1.01);
		}
		75% {
			transform: translateY(-0.12rem) rotate(2deg) scale(1.03);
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
		min-width: 13.5rem;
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
			min-width: 11.5rem;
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
		.hop-helper,
		.rad-helper,
		.cat-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.hop-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.hop-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.hop-cloud.c1 {
			left: 24%;
			top: 0.7rem;
			width: 2.1rem;
			height: 0.84rem;
		}
		.hop-cloud.c2 {
			right: 3.2rem;
			top: 1.2rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.hop-reed {
			transform: scale(0.8);
		}
		.hop-row {
			gap: 0.18rem;
			padding: 0.18rem 0.36rem;
		}
		.hop-row-num,
		.hop-row-q {
			min-width: 1.45rem;
			height: 1.45rem;
			font-size: 0.86rem;
		}
		.hop-board {
			height: 19.2rem;
			margin-top: 0.3rem;
		}
		.hop-stone {
			width: 3rem;
			height: 3rem;
			border-width: 2.5px;
		}
		.hop-stone-num {
			font-size: 1.16rem;
		}
		.hop-stone-mark {
			width: 0.9rem;
			height: 0.9rem;
			font-size: 0.54rem;
			right: -0.18rem;
			top: -0.16rem;
		}
		.hop-arc-label {
			font-size: 0.58rem;
			padding: 0.01rem 0.26rem;
		}
		.hop-bunny {
			width: 2.6rem;
			height: 2.6rem;
			margin-top: -1.34rem;
		}
		.hop-flower.f3 {
			left: 3.4rem;
		}
		.hop-flower.f4 {
			right: 3.4rem;
		}

		/* B mobile */
		.rad-stage {
			min-height: 27rem;
			padding: 0.55rem 0.35rem 0.6rem;
		}
		.rad-room-window {
			left: 0.6rem;
			top: 0.6rem;
			width: 4.4rem;
			height: 3.4rem;
		}
		.rad-room-sun {
			width: 0.95rem;
			height: 0.95rem;
		}
		.rad-plant {
			right: 0.6rem;
			top: 0.7rem;
			transform: scale(0.82);
			transform-origin: 50% 100%;
		}
		.rad-books {
			left: 0.7rem;
			bottom: 5.7rem;
			transform: scale(0.85);
			transform-origin: 0 100%;
		}
		.rad-radio {
			width: 100%;
			margin-top: 2.1rem;
			padding: 0.85rem 0.6rem 0.8rem;
			grid-template-columns: 4.2rem minmax(0, 1fr);
			gap: 0.55rem 0.5rem;
			border-width: 3px;
		}
		.rad-speaker {
			padding: 0.4rem 0.28rem;
			border-width: 2.5px;
		}
		.rad-antenna {
			right: 1.5rem;
			top: -2.9rem;
			height: 3.1rem;
		}
		.rad-cabinet-top {
			width: 6.5rem;
			top: -0.62rem;
			height: 0.9rem;
			border-width: 2.5px;
		}
		.rad-row-num,
		.rad-row-q {
			min-width: 1.3rem;
			height: 1.3rem;
			padding: 0 0.16rem;
			font-size: 0.8rem;
		}
		.rad-tuner {
			height: 3rem;
		}
		.rad-tick b {
			font-size: 0.68rem;
		}
		.rad-readout {
			padding: 0.12rem 0.45rem;
		}
		.rad-readout-num {
			font-size: 1.2rem;
		}
		.rad-arrow {
			width: 2.88rem;
			height: 2.88rem;
			font-size: 1.6rem;
		}
		.rad-knob {
			width: 3.7rem;
			height: 3.7rem;
		}
		.rad-controls {
			gap: 0.5rem;
		}

		/* C mobile */
		.cat-stage {
			min-height: 26.5rem;
			padding: 0.55rem 0.25rem 0.5rem;
		}
		.cat-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.cat-cloud.c1 {
			left: 22%;
			top: 0.7rem;
			width: 2.1rem;
			height: 0.84rem;
		}
		.cat-cloud.c2 {
			right: 3.2rem;
			top: 1.2rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.cat-leaf {
			left: 1.5%;
			right: 1.5%;
			top: 38%;
			height: 9.2rem;
		}
		.cat-scene {
			min-height: 9.6rem;
			margin-top: 1.35rem;
		}
		.cat-critter {
			gap: 0.06rem;
		}
		.cat-head {
			width: 2.1rem;
			height: 2.1rem;
			border-width: 2.5px;
		}
		.cat-eye {
			top: 0.56rem;
			width: 0.34rem;
			height: 0.38rem;
		}
		.cat-eye.e1 {
			left: 0.46rem;
		}
		.cat-eye.e2 {
			right: 0.46rem;
		}
		.cat-smile {
			bottom: 0.42rem;
			width: 0.72rem;
			height: 0.38rem;
			border-bottom-width: 0.14rem;
		}
		.cat-antenna {
			top: -0.72rem;
			height: 0.8rem;
		}
		.cat-antenna.a1 {
			left: 0.48rem;
		}
		.cat-antenna.a2 {
			right: 0.48rem;
		}
		.cat-antenna::before {
			width: 0.42rem;
			height: 0.42rem;
			left: -0.13rem;
			top: -0.24rem;
		}
		.cat-seg,
		.cat-slot {
			width: 2.86rem;
			min-height: 4.2rem;
			padding: 0.2rem 0.08rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.78rem;
			gap: 0.1rem;
		}
		.cat-seg::before,
		.cat-slot::before {
			left: -0.26rem;
			width: 0.34rem;
		}
		.cat-seg-num {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.88rem;
			border-width: 1.5px;
		}
		.cat-seg-minis {
			width: 2.5rem;
		}
		.cat-mini {
			width: 0.48rem;
			height: 0.48rem;
		}
		.cat-slot .cat-q {
			font-size: 1.55rem;
		}
		.cat-tray {
			gap: 0.3rem;
			padding: 0.32rem 0.32rem;
			border-width: 2.5px;
		}
		.cat-tile {
			width: 2.85rem;
			height: 2.85rem;
			font-size: 1.05rem;
			border-width: 2.5px;
		}
		.cat-tile-num {
			font-size: 1.08rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.hop-pip,
		.rad-pip,
		.cat-pip,
		.hop-stage,
		.hop-stone,
		.hop-bunny,
		.rad-stage,
		.rad-radio,
		.rad-tuner,
		.rad-tuner-glow,
		.rad-needle,
		.rad-readout,
		.rad-arrow,
		.rad-knob,
		.cat-stage,
		.cat-seg,
		.cat-slot,
		.cat-seg-num,
		.cat-tile {
			transition: none;
		}
		.hop-cloud,
		.hop-stone.correct,
		.hop-stone.wrong,
		.hop-bunny-inner.jump,
		.hop-bunny-inner.happy,
		.hop-bunny-inner.oops,
		.rad-room-cloud,
		.rad-radio.wrong,
		.rad-readout.wrong,
		.rad-knob.checking,
		.rad-notes i,
		.rad-static i,
		.cat-cloud,
		.cat-critter.wiggle,
		.cat-slot.filled,
		.cat-slot.filled .cat-mini,
		.cat-slot.wrong,
		.cat-tile.wrong {
			animation: none;
		}
		.hop-spark,
		.rad-spark,
		.cat-spark {
			animation: none;
		}
		.hop-burst,
		.rad-burst,
		.cat-burst,
		.rad-notes {
			display: none;
		}
		.rad-static {
			display: none;
		}
		.cat-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
