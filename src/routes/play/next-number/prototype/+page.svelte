<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What number is next? redesign, round 3
	 * (interaction + sticker/UI iterations of the chosen Orchard number trail mechanic).
	 * The user restored the round-1 trios and the main agent picked A Orchard number trail.
	 * Three iterations over the same four demo boards:
	 *   A Golden afternoon orchard trail — tap the coin; it arcs into the blank tile, which pops answer fruit.
	 *   B Riverbank stepping-stone row — drag or tap the number coin onto the blank river stone; ripple rings.
	 *   C Bunny's greenhouse seed pots — tap the seed token; it plants into the pot, a sprout grows, Bunny hops.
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
			clear() {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const goTimers = makeTimers();
	const rvTimers = makeTimers();
	const ghTimers = makeTimers();
	let alive = true;

	// ── A — Golden afternoon orchard trail ─────────────────────────────────
	let goBoard = $state(0);
	let goPips = $state<boolean[]>([false, false, false]);
	let goDone = $state(false);
	let goFeedback = $state<'correct' | 'wrong' | null>(null);
	let goWrongValue = $state<number | null>(null);
	let goPicked = $state<number | null>(null);
	let goMisses = $state(0);
	const goCurrent = $derived(DEMO_BOARDS[goBoard] ?? DEMO_BOARDS[0]);
	const goBusy = $derived(goFeedback !== null);
	const goSolved = $derived(goFeedback === 'correct' && goPicked !== null);
	const goHelper = $derived(
		goSolved ? mechanicConfig('A').goodHelper(goCurrent.answer) : mechanicConfig('A').initialHelper
	);
	function resetGo(): void {
		goTimers.clear();
		goBoard = 0;
		goPips = [false, false, false];
		goDone = false;
		goFeedback = null;
		goWrongValue = null;
		goPicked = null;
		goMisses = 0;
	}
	function answerGo(value: number): void {
		if (goDone || goBusy) return;
		const snapshot = DEMO_BOARDS;
		const boardIndex = goBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			goFeedback = 'correct';
			goPicked = value;
			goWrongValue = null;
			goTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				goPips = goPips.map((done, index) => (index === boardIndex ? true : done));
				goFeedback = null;
				goPicked = null;
				if (boardIndex + 1 >= snapshot.length) goDone = true;
				else {
					goBoard = boardIndex + 1;
					goWrongValue = null;
				}
			});
		} else {
			goFeedback = 'wrong';
			goWrongValue = value;
			goPicked = null;
			goMisses += 1;
			goTimers.after(WRONG_MS, () => {
				if (!alive) return;
				goFeedback = null;
				goWrongValue = null;
			});
		}
	}

	// ── B — Riverbank stepping-stone row ───────────────────────────────────
	let rvBoard = $state(0);
	let rvPips = $state<boolean[]>([false, false, false]);
	let rvDone = $state(false);
	let rvFeedback = $state<'correct' | 'wrong' | null>(null);
	let rvWrongValue = $state<number | null>(null);
	let rvPicked = $state<number | null>(null);
	let rvMisses = $state(0);
	let rvDragValue = $state<number | null>(null);
	let rvDragActive = $state(false);
	let rvHover = $state(false);
	let rvGhost = $state<{ x: number; y: number } | null>(null);
	let rvPointerId = -1;
	let rvStartX = 0;
	let rvStartY = 0;
	let rvMoved = false;
	let rvSuppressClick = false;
	const rvCurrent = $derived(DEMO_BOARDS[rvBoard] ?? DEMO_BOARDS[0]);
	const rvBusy = $derived(rvFeedback !== null);
	const rvSolved = $derived(rvFeedback === 'correct' && rvPicked !== null);
	const rvHelper = $derived(
		rvSolved ? mechanicConfig('B').goodHelper(rvCurrent.answer) : mechanicConfig('B').initialHelper
	);
	function resetRvDrag(): void {
		rvPointerId = -1;
		rvMoved = false;
		rvDragActive = false;
		rvDragValue = null;
		rvHover = false;
		rvGhost = null;
	}
	function resetRv(): void {
		rvTimers.clear();
		rvBoard = 0;
		rvPips = [false, false, false];
		rvDone = false;
		rvFeedback = null;
		rvWrongValue = null;
		rvPicked = null;
		rvMisses = 0;
		resetRvDrag();
	}
	function answerRv(value: number): void {
		if (rvDone || rvFeedback !== null) return;
		resetRvDrag();
		const snapshot = DEMO_BOARDS;
		const boardIndex = rvBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			rvFeedback = 'correct';
			rvPicked = value;
			rvWrongValue = null;
			rvTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				rvPips = rvPips.map((done, index) => (index === boardIndex ? true : done));
				rvFeedback = null;
				rvPicked = null;
				if (boardIndex + 1 >= snapshot.length) rvDone = true;
				else {
					rvBoard = boardIndex + 1;
					rvWrongValue = null;
				}
			});
		} else {
			rvFeedback = 'wrong';
			rvWrongValue = value;
			rvPicked = null;
			rvMisses += 1;
			rvTimers.after(WRONG_MS, () => {
				if (!alive) return;
				rvFeedback = null;
				rvWrongValue = null;
			});
		}
	}
	function rvDown(event: PointerEvent, value: number): void {
		if (rvDone || rvBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		rvPointerId = event.pointerId;
		rvStartX = event.clientX;
		rvStartY = event.clientY;
		rvDragValue = value;
		rvMoved = false;
		rvDragActive = false;
		rvHover = false;
		rvGhost = null;
	}
	function rvMove(event: PointerEvent): void {
		if (rvPointerId === -1 || event.pointerId !== rvPointerId || rvDragValue === null) return;
		if (!rvMoved) {
			if (Math.hypot(event.clientX - rvStartX, event.clientY - rvStartY) < 8) return;
			rvMoved = true;
			rvDragActive = true;
		}
		rvGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		let hit = !!under?.closest?.('.rv-stone.blank:not(.correct)');
		if (!hit) {
			const target = document.querySelector('.rv-stone.blank:not(.correct)');
			const box = target?.getBoundingClientRect();
			if (box)
				hit =
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom;
		}
		rvHover = hit;
	}
	function rvUp(event: PointerEvent): void {
		if (rvPointerId === -1 || event.pointerId !== rvPointerId) return;
		const value = rvDragValue;
		const wasMoved = rvMoved;
		const over = rvHover;
		resetRvDrag();
		if (wasMoved) {
			rvSuppressClick = true;
			setTimeout(() => {
				rvSuppressClick = false;
			}, 0);
			if (over && value !== null) answerRv(value);
		}
	}
	function rvCancel(event: PointerEvent): void {
		if (rvPointerId === -1 || event.pointerId !== rvPointerId) return;
		resetRvDrag();
	}
	function rvClick(value: number): void {
		if (rvSuppressClick) return;
		answerRv(value);
	}

	// ── C — Bunny's greenhouse seed pots ───────────────────────────────────
	let ghBoard = $state(0);
	let ghPips = $state<boolean[]>([false, false, false]);
	let ghDone = $state(false);
	let ghFeedback = $state<'correct' | 'wrong' | null>(null);
	let ghWrongValue = $state<number | null>(null);
	let ghPicked = $state<number | null>(null);
	let ghMisses = $state(0);
	const ghCurrent = $derived(DEMO_BOARDS[ghBoard] ?? DEMO_BOARDS[0]);
	const ghBusy = $derived(ghFeedback !== null);
	const ghSolved = $derived(ghFeedback === 'correct' && ghPicked !== null);
	const ghHelper = $derived(
		ghSolved ? mechanicConfig('C').goodHelper(ghCurrent.answer) : mechanicConfig('C').initialHelper
	);
	function resetGh(): void {
		ghTimers.clear();
		ghBoard = 0;
		ghPips = [false, false, false];
		ghDone = false;
		ghFeedback = null;
		ghWrongValue = null;
		ghPicked = null;
		ghMisses = 0;
	}
	function answerGh(value: number): void {
		if (ghDone || ghBusy) return;
		const snapshot = DEMO_BOARDS;
		const boardIndex = ghBoard;
		const current = snapshot[boardIndex] ?? snapshot[0];
		if (value === current.answer) {
			ghFeedback = 'correct';
			ghPicked = value;
			ghWrongValue = null;
			ghTimers.after(ADVANCE_MS, () => {
				if (!alive) return;
				ghPips = ghPips.map((done, index) => (index === boardIndex ? true : done));
				ghFeedback = null;
				ghPicked = null;
				if (boardIndex + 1 >= snapshot.length) ghDone = true;
				else {
					ghBoard = boardIndex + 1;
					ghWrongValue = null;
				}
			});
		} else {
			ghFeedback = 'wrong';
			ghWrongValue = value;
			ghPicked = null;
			ghMisses += 1;
			ghTimers.after(WRONG_MS, () => {
				if (!alive) return;
				ghFeedback = null;
				ghWrongValue = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			goTimers.clear();
			rvTimers.clear();
			ghTimers.clear();
			resetRvDrag();
			iteration = key;
			if (key === 'A') resetGo();
			else if (key === 'B') resetRv();
			else resetGh();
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
		if (iteration === 'A') resetGo();
		else if (iteration === 'B') resetRv();
		else resetGh();
	}
	onDestroy(() => {
		alive = false;
		goTimers.clear();
		rvTimers.clear();
		ghTimers.clear();
	});

	function buildPanel(
		board: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		wrongValue: number | null,
		picked: number | null,
		misses: number,
		cfg: ReturnType<typeof mechanicConfig>
	) {
		const current: NextNumberDemoBoard = DEMO_BOARDS[board] ?? DEMO_BOARDS[0];
		const choice =
			feedback === 'wrong' && wrongValue !== null
				? cfg.choiceWrong(wrongValue)
				: feedback === 'correct' && picked !== null
					? cfg.choiceRight(picked)
					: '—';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.shown.join(' · ')} · ?`,
			progressLabel: cfg.progressLabel,
			progress: done ? '—' : `${feedback === 'correct' && picked !== null ? 1 : 0} / 1`,
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	}
	const statePanel = $derived.by(() => {
		if (iteration === 'A')
			return buildPanel(
				goBoard,
				goDone,
				goFeedback,
				goWrongValue,
				goPicked,
				goMisses,
				mechanicConfig('A')
			);
		if (iteration === 'B')
			return buildPanel(
				rvBoard,
				rvDone,
				rvFeedback,
				rvWrongValue,
				rvPicked,
				rvMisses,
				mechanicConfig('B')
			);
		return buildPanel(
			ghBoard,
			ghDone,
			ghFeedback,
			ghWrongValue,
			ghPicked,
			ghMisses,
			mechanicConfig('C')
		);
	});
</script>

<svelte:head>
	<title
		>Lumi — What number is next? redesign round 3 iterations (3 Orchard number trail iterations)</title
	>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 3 (iterations) · not shipped</span>
		<h1>What number is next? — Orchard number trail iterations</h1>
		<p>
			Learning goal: <strong>{m.next_desc()}</strong> The existing game is kind <code>choice</code>
			with native
			<code>numberRow</code>, prompt <code>next_prompt</code> ({m.next_prompt()}) and hint
			<code>next_hint</code>
			({m.next_hint()}). After the round-2 rework detour, the user chose to go back to the round-1
			trios and the main agent picked the strongest variant —
			<strong>A Orchard number trail</strong>
			(a row of wooden tiles, each showing its numeral and that many fruit stickers, ending in a dashed
			“?” tile; tap the wooden number coin that comes next and the blank tile flips green and pops in
			the answer numeral and answer-many fruit with 6 sparks). This round proposes three concrete interaction
			+ sticker/UI iterations of that chosen mechanic over the same four demo boards (Board 1 Level 1
			/ apple / 1, 2 → 3 [options 3, 5]; Board 2 Level 4 / banana / 4, 5, 6 → 7 [9, 7, 2]; Board 3 Level
			7 / lemon / 2, 4, 6 → 8 [8, 10, 12]; Board 4 Level 10 / watermelon / 6, 7, 8, 9 → 10 [11, 10, 12]),
			reusing the 10 approved shared realistic
			<code>fruit.*</code>
			stickers and the shared realistic bunny <code>face.happy</code> sticker in C (no new stickers,
			art keys or messages).
			<strong>A Golden afternoon orchard trail</strong> — a richer golden-hour storybook orchard:
			glowing amber sun, 3 drifting clouds, golden hills, golden-olive apple trees with 6 red
			apples, picket fence, boardwalk of honey planks, fluttering butterflies and flowers; cream
			seed-card tiles with honey numeral badges; tapping the right embossed honey coin sends a coin
			<strong>arc-flying into the blank tile</strong>
			before the tile flips green and staggered fruit minis pop in with 6 sparks.
			<strong>B Riverbank stepping-stone row</strong>
			— the trail becomes a row of rounded pebble stones floating on a shimmering blue river (reeds, lily
			pads, dragonflies, drifting clouds, sun and hills), and the coins ride on a little wooden raft tray:
			drag the right coin onto the blank stone (fixed rotated coin ghost, dimmed source, honey-hot blank
			stone, calm drop-away) or just tap it — the stone turns wet green with the answer numeral and fruit
			minis, <strong>ripple rings</strong> spread below it and 6 sparks pop.
			<strong>C Bunny's greenhouse seed pots</strong>
			— a warm glass greenhouse with timber window panes onto sky/sun/clouds, a plant shelf and hanging
			vine; the row grows in terracotta pots with numeral plant-markers and fruit minis, ending in a dashed
			empty pot; tap the right seed token, it plants into the pot, a
			<strong>leafy sprout grows</strong>
			with the answer numeral and fruit minis, 6 sparks pop and the shared realistic Bunny hops with joy
			(wrong token → Bunny oops-wobbles). Wrong choices always show coral +
			<code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code> “Yes!”, a filled honey pip after the 1040 ms hold and advance; done screens
			have Confetti + Play again + 3 stars. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What number is next orchard trail iterations">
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
				{#if goDone}
					<div class="proto-done">
						<Confetti />
						<div class="go-win-art" aria-hidden="true">
							<span class="go-win-cue"><FruitArt fruit="apple" /></span>
							<span class="go-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="go-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetGo}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {goBoard + 1} of {TOTAL_DEMO_BOARDS} · {goCurrent.label}</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="go-helper" class:good={goSolved}>{goHelper}</p>
					<div class="go-pips" aria-hidden="true">
						{#each goPips as done, index (index)}
							<span class="go-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="go-stage"
						class:good={goSolved}
						class:wrong={goFeedback === 'wrong'}
						data-feedback={goFeedback ?? ''}
						data-board={goBoard + 1}
					>
						<span class="go-sky" aria-hidden="true"></span>
						<span class="go-sun" aria-hidden="true"></span>
						<span class="go-cloud c1" aria-hidden="true"></span>
						<span class="go-cloud c2" aria-hidden="true"></span>
						<span class="go-cloud c3" aria-hidden="true"></span>
						<span class="go-hill back" aria-hidden="true"></span>
						<span class="go-hill front" aria-hidden="true"></span>
						<span class="go-grass" aria-hidden="true"></span>
						<span class="go-tree left" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-tree right" aria-hidden="true">
							<i class="go-trunk"></i><i class="go-canopy c1"></i><i class="go-canopy c2"></i><i
								class="go-canopy c3"
							></i><i class="go-apple a1"></i><i class="go-apple a2"></i><i class="go-apple a3"></i>
						</span>
						<span class="go-fence" aria-hidden="true"></span>
						<i class="go-flower f1" aria-hidden="true"></i>
						<i class="go-flower f2" aria-hidden="true"></i>
						<i class="go-flower f3" aria-hidden="true"></i>
						<i class="go-flower f4" aria-hidden="true"></i>
						<span class="go-butterfly b1" aria-hidden="true"></span>
						<span class="go-butterfly b2" aria-hidden="true"></span>
						<span class="go-butterfly b3" aria-hidden="true"></span>
						<span class="go-path" aria-hidden="true"></span>
						<div class="go-trail" role="group" aria-label={m.next_prompt()}>
							{#each goCurrent.shown as value, index (index)}
								<div class="go-tile" data-value={value}>
									<strong class="go-num">{value}</strong>
									<span class="go-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="go-mini" style={`--d:${i * 30}ms`}>
												<FruitArt fruit={goCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div class="go-tile blank" class:correct={goSolved} aria-label="?">
								{#if goSolved}
									<strong class="go-num">{goCurrent.answer}</strong>
									<span class="go-minis" aria-hidden="true">
										{#each range(goCurrent.answer) as i (i)}
											<span class="go-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt fruit={goCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="go-fly-coin" aria-hidden="true">
										<span class="go-fly-coin-num">{goCurrent.answer}</span>
									</span>
									<span class="go-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="go-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="go-q">?</span>
								{/if}
							</div>
						</div>
						<div class="go-coins" role="group" aria-label="Number coins">
							{#each goCurrent.options as option (option)}
								<button
									class="go-coin"
									class:good={goSolved && goPicked === option}
									class:wrong={goFeedback === 'wrong' && goWrongValue === option}
									data-value={option}
									type="button"
									disabled={goBusy}
									aria-label={String(option)}
									onclick={() => answerGo(option)}
								>
									<span class="go-coin-rim" aria-hidden="true"></span>
									<span class="go-coin-shine" aria-hidden="true"></span>
									<span class="go-coin-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback go-feedback"
						class:good={goFeedback === 'correct'}
						class:retry={goFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if goFeedback === 'correct'}{m.correctTap()}{:else if goFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if rvDone}
					<div class="proto-done">
						<Confetti />
						<div class="rv-win-art" aria-hidden="true">
							<span class="rv-win-cue"><FruitArt fruit="apple" /></span>
							<span class="rv-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="rv-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetRv}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {rvBoard + 1} of {TOTAL_DEMO_BOARDS} · {rvCurrent.label}</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="rv-helper" class:good={rvSolved}>{rvHelper}</p>
					<div class="rv-pips" aria-hidden="true">
						{#each rvPips as done, index (index)}
							<span class="rv-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="rv-stage"
						class:good={rvSolved}
						class:wrong={rvFeedback === 'wrong'}
						data-feedback={rvFeedback ?? ''}
						data-board={rvBoard + 1}
					>
						<span class="rv-sky" aria-hidden="true"></span>
						<span class="rv-sun" aria-hidden="true"></span>
						<span class="rv-cloud c1" aria-hidden="true"></span>
						<span class="rv-cloud c2" aria-hidden="true"></span>
						<span class="rv-hill back" aria-hidden="true"></span>
						<span class="rv-hill front" aria-hidden="true"></span>
						<span class="rv-water" aria-hidden="true"></span>
						<span class="rv-shimmer s1" aria-hidden="true"></span>
						<span class="rv-shimmer s2" aria-hidden="true"></span>
						<span class="rv-shimmer s3" aria-hidden="true"></span>
						<span class="rv-reeds left" aria-hidden="true"></span>
						<span class="rv-reeds right" aria-hidden="true"></span>
						<span class="rv-lily l1" aria-hidden="true"></span>
						<span class="rv-lily l2" aria-hidden="true"></span>
						<span class="rv-lily l3" aria-hidden="true"></span>
						<span class="rv-lily l4" aria-hidden="true"></span>
						<span class="rv-bloom b1" aria-hidden="true"></span>
						<span class="rv-bloom b2" aria-hidden="true"></span>
						<span class="rv-dragonfly d1" aria-hidden="true"></span>
						<span class="rv-dragonfly d2" aria-hidden="true"></span>
						<div class="rv-trail" role="group" aria-label={m.next_prompt()}>
							{#each rvCurrent.shown as value, index (index)}
								<div class="rv-stone" data-value={value}>
									<strong class="rv-num">{value}</strong>
									<span class="rv-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="rv-mini" style={`--d:${i * 30}ms`}>
												<FruitArt fruit={rvCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div
								class="rv-stone blank"
								class:correct={rvSolved}
								class:hot={rvDragActive && rvHover}
								data-value={rvSolved ? rvCurrent.answer : '?'}
								aria-label="Blank river stone"
							>
								{#if rvSolved}
									<strong class="rv-num">{rvCurrent.answer}</strong>
									<span class="rv-minis" aria-hidden="true">
										{#each range(rvCurrent.answer) as i (i)}
											<span class="rv-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt fruit={rvCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="rv-ripples" aria-hidden="true"><i></i><i></i><i></i></span>
									<span class="rv-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="rv-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="rv-q">?</span>
								{/if}
							</div>
						</div>
						<div class="rv-raft">
							<span class="rv-post left" aria-hidden="true"></span>
							<span class="rv-post right" aria-hidden="true"></span>
							<div class="rv-tray" role="group" aria-label="Number coins">
								{#each rvCurrent.options as option (option)}
									<button
										class="rv-coin"
										class:good={rvSolved && rvPicked === option}
										class:wrong={rvFeedback === 'wrong' && rvWrongValue === option}
										class:dim={rvDragActive && rvDragValue === option}
										data-value={option}
										type="button"
										disabled={rvBusy}
										aria-label={String(option)}
										onpointerdown={(event) => rvDown(event, option)}
										onclick={() => rvClick(option)}
									>
										<span class="rv-coin-rim" aria-hidden="true"></span>
										<span class="rv-coin-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback rv-feedback"
						class:good={rvFeedback === 'correct'}
						class:retry={rvFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if rvFeedback === 'correct'}{m.correctTap()}{:else if rvFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if ghDone}
					<div class="proto-done">
						<Confetti />
						<div class="gh-win-art" aria-hidden="true">
							<span class="gh-win-cue"><FruitArt fruit="apple" /></span>
							<span class="gh-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="gh-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetGh}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ghBoard + 1} of {TOTAL_DEMO_BOARDS} · {ghCurrent.label}</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="gh-helper" class:good={ghSolved}>{ghHelper}</p>
					<div class="gh-pips" aria-hidden="true">
						{#each ghPips as done, index (index)}
							<span class="gh-pip" class:full={done}></span>
						{/each}
					</div>
					<div
						class="gh-stage"
						class:good={ghSolved}
						class:wrong={ghFeedback === 'wrong'}
						data-feedback={ghFeedback ?? ''}
						data-board={ghBoard + 1}
						data-mood={ghFeedback === 'correct' ? 'hop' : ghFeedback === 'wrong' ? 'oops' : 'idle'}
					>
						<span class="gh-sky" aria-hidden="true"></span>
						<span class="gh-sun" aria-hidden="true"></span>
						<span class="gh-cloud c1" aria-hidden="true"></span>
						<span class="gh-cloud c2" aria-hidden="true"></span>
						<span class="gh-panes" aria-hidden="true"></span>
						<span class="gh-beam" aria-hidden="true"></span>
						<span class="gh-bench" aria-hidden="true"></span>
						<span class="gh-shelf" aria-hidden="true">
							<i class="gh-jar j1"></i><i class="gh-jar j2"></i><i class="gh-jar j3"></i>
						</span>
						<span class="gh-hang" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
						<span class="gh-can" aria-hidden="true"><i></i></span>
						<i class="gh-flower f1" aria-hidden="true"></i>
						<i class="gh-flower f2" aria-hidden="true"></i>
						<i class="gh-flower f3" aria-hidden="true"></i>
						<div class="gh-trail" role="group" aria-label={m.next_prompt()}>
							{#each ghCurrent.shown as value, index (index)}
								<div class="gh-pot" data-value={value}>
									<strong class="gh-num">{value}</strong>
									<span class="gh-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="gh-mini" style={`--d:${i * 30}ms`}>
												<FruitArt fruit={ghCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div class="gh-pot blank" class:correct={ghSolved} aria-label="Empty seed pot">
								{#if ghSolved}
									<span class="gh-sprout" aria-hidden="true">
										<i class="l1"></i><i class="l2"></i>
									</span>
									<strong class="gh-num">{ghCurrent.answer}</strong>
									<span class="gh-minis" aria-hidden="true">
										{#each range(ghCurrent.answer) as i (i)}
											<span class="gh-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt fruit={ghCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="gh-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="gh-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="gh-q">?</span>
								{/if}
							</div>
						</div>
						<div class="gh-tray" role="group" aria-label="Seed tokens">
							{#each ghCurrent.options as option (option)}
								<button
									class="gh-token"
									class:good={ghSolved && ghPicked === option}
									class:wrong={ghFeedback === 'wrong' && ghWrongValue === option}
									data-value={option}
									type="button"
									disabled={ghBusy}
									aria-label={String(option)}
									onclick={() => answerGh(option)}
								>
									<span class="gh-token-leaf" aria-hidden="true"></span>
									<span class="gh-token-num">{option}</span>
								</button>
							{/each}
						</div>
						<div
							class="gh-bunny"
							class:hop={ghFeedback === 'correct'}
							class:oops={ghFeedback === 'wrong'}
							aria-hidden="true"
						>
							<span class="gh-bunny-face"><BunnyFace emotion="happy" /></span>
						</div>
					</div>
					<p
						class="feedback gh-feedback"
						class:good={ghFeedback === 'correct'}
						class:retry={ghFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if ghFeedback === 'correct'}{m.correctTap()}{:else if ghFeedback === 'wrong'}{m.tryAgain()}{/if}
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
				these iterations) plus the shared realistic bunny <code>face.happy</code> sticker in C —
				legacy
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

{#if iteration === 'B' && rvGhost && rvDragActive && rvDragValue !== null}
	<span class="rv-ghost" style={`left:${rvGhost.x}px; top:${rvGhost.y}px;`} aria-hidden="true">
		<span class="rv-ghost-num">{rvDragValue}</span>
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
	onpointermove={rvMove}
	onpointerup={rvUp}
	onpointercancel={rvCancel}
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

	.go-win-art,
	.rv-win-art,
	.gh-win-art {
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

	.go-win-cue,
	.rv-win-cue,
	.gh-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.go-win-cue :global(svg),
	.rv-win-cue :global(svg),
	.gh-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-win-stars,
	.rv-win-stars,
	.gh-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.go-win-stars span:nth-child(2),
	.rv-win-stars span:nth-child(2),
	.gh-win-stars span:nth-child(2) {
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
	.go-helper,
	.rv-helper,
	.gh-helper {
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

	.go-helper.good,
	.rv-helper.good,
	.gh-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.go-pips,
	.rv-pips,
	.gh-pips {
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

	.go-pip,
	.rv-pip,
	.gh-pip {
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

	.go-pip.full,
	.rv-pip.full,
	.gh-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.go-pip.full::before,
	.rv-pip.full::before,
	.gh-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.go-spark,
	.rv-spark,
	.gh-spark {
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

	.go-spark:nth-child(even),
	.rv-spark:nth-child(even),
	.gh-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.go-spark:nth-child(3n),
	.rv-spark:nth-child(3n),
	.gh-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Golden afternoon orchard trail ───────────────────────────────── */
	.go-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #ffe6b8;
		transition: box-shadow 160ms ease;
	}

	.go-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.go-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.go-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #ffd88f 0%, #ffe9b8 52%, #fff7e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.go-sun {
		position: absolute;
		right: 1.5rem;
		top: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0 0 32%, #ffc75e 64%, #f6a93b 100%);
		box-shadow:
			0 0 0 0.46rem rgba(255, 214, 130, 0.42),
			0 0 0 1rem rgba(255, 204, 110, 0.18),
			0 0 1.8rem 0.6rem rgba(255, 190, 80, 0.35);
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud {
		position: absolute;
		width: 2.9rem;
		height: 1.12rem;
		border-radius: 999px;
		background: #fffaf0;
		box-shadow:
			0.86rem 0.14rem 0 -0.08rem #fffaf0,
			-0.68rem 0.18rem 0 -0.18rem #fffaf0;
		opacity: 0.92;
		animation: nx-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.go-cloud.c1 {
		left: 22%;
		top: 1.05rem;
	}

	.go-cloud.c2 {
		right: 6.2rem;
		top: 1.8rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.go-cloud.c3 {
		left: 4.5rem;
		top: 2.2rem;
		width: 1.7rem;
		height: 0.68rem;
		animation-duration: 13s;
	}

	.go-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.go-hill.back {
		top: 25%;
		height: 21%;
		background: linear-gradient(180deg, #e8d27e, #cdbf62);
		z-index: 0;
	}

	.go-hill.front {
		top: 31%;
		height: 18%;
		background: linear-gradient(180deg, #c9c963, #a8b74e);
		z-index: 0;
	}

	.go-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 62%;
		background: linear-gradient(180deg, #b7c95a, #86a944);
		z-index: 0;
		pointer-events: none;
	}

	.go-tree {
		position: absolute;
		bottom: 9.2rem;
		width: 5.6rem;
		height: 7.8rem;
		z-index: 1;
		pointer-events: none;
	}

	.go-tree.left {
		left: 0.25rem;
	}

	.go-tree.right {
		right: 0.25rem;
		transform: scaleX(-1);
	}

	.go-trunk {
		position: absolute;
		left: 2.2rem;
		bottom: 0;
		width: 1.1rem;
		height: 3.4rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: linear-gradient(90deg, #8b5a32, #bd844c 45%, #7c4f2b);
	}

	.go-canopy {
		position: absolute;
		border-radius: 50%;
		box-shadow: inset 0 -0.22rem 0 rgba(90, 95, 25, 0.2);
	}

	.go-canopy.c1 {
		left: 0.2rem;
		top: 0.3rem;
		width: 3.4rem;
		height: 3rem;
		background: #b8b447;
	}

	.go-canopy.c2 {
		left: 2rem;
		top: 1.3rem;
		width: 3.1rem;
		height: 2.7rem;
		background: #ccc45a;
	}

	.go-canopy.c3 {
		left: 1.2rem;
		top: 0;
		width: 2.8rem;
		height: 2.5rem;
		background: #ddd06a;
	}

	.go-apple {
		position: absolute;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 32%, #ff8a7e 0 22%, #e4574f 60%, #c23c35 100%);
		box-shadow: 0 0 0 1px rgba(255, 250, 240, 0.75);
	}

	.go-apple.a1 {
		left: 1.05rem;
		top: 1.6rem;
	}

	.go-apple.a2 {
		left: 2.85rem;
		top: 1.2rem;
	}

	.go-apple.a3 {
		left: 3.25rem;
		top: 2.6rem;
	}

	.go-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 40%;
		height: 1.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.7rem,
				#fff3d6 0.7rem 1.05rem,
				transparent 1.05rem 1.75rem
			),
			linear-gradient(180deg, transparent 0 38%, #e8cf9e 38% 52%, transparent 52% 100%);
		opacity: 0.9;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower {
		position: absolute;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.go-flower.f1 {
		left: 1.1rem;
		bottom: 1.1rem;
	}

	.go-flower.f2 {
		right: 1.3rem;
		bottom: 0.95rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.go-flower.f3 {
		left: 6.2rem;
		bottom: 0.7rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.go-flower.f4 {
		right: 6.2rem;
		bottom: 0.8rem;
	}

	.go-butterfly {
		position: absolute;
		width: 0.72rem;
		height: 0.56rem;
		z-index: 3;
		pointer-events: none;
		animation: go-butterfly-drift 7.5s ease-in-out infinite alternate;
	}

	.go-butterfly::before,
	.go-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.54rem;
		border-radius: 60% 40% 60% 40%;
		background: #ffb347;
		box-shadow: inset 0 0 0 1.5px rgba(255, 250, 235, 0.7);
		transform-origin: 100% 50%;
		animation: go-flutter 320ms ease-in-out infinite alternate;
	}

	.go-butterfly::before {
		left: 0;
	}

	.go-butterfly::after {
		right: 0;
		background: #ff8f7e;
		transform-origin: 0 50%;
		animation-direction: alternate-reverse;
	}

	.go-butterfly.b1 {
		left: 7.5rem;
		top: 6.1rem;
	}

	.go-butterfly.b2 {
		right: 8.4rem;
		top: 5.4rem;
		animation-delay: 1.2s;
	}

	.go-butterfly.b3 {
		left: 45%;
		top: 8.4rem;
		animation-delay: 2.1s;
		transform: scale(0.82);
	}

	.go-path {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 4rem;
		height: 6.8rem;
		border-radius: 1.5rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(130, 80, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 1.9rem
			),
			linear-gradient(180deg, #f6dba8, #dfb170);
		border: 3px solid #cfa05f;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 246, 224, 0.6),
			0 0.28rem 0 #b98548,
			0 0.5rem 0.7rem rgba(70, 50, 20, 0.2);
		z-index: 2;
		pointer-events: none;
		box-sizing: border-box;
	}

	.go-trail {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		margin-top: 3.8rem;
	}

	.go-tile {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.2rem;
		width: 4.05rem;
		min-height: 5.3rem;
		padding: 0.32rem 0.18rem 0.35rem;
		border-radius: 0.8rem;
		border: 3px solid #b07a3a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 95, 35, 0.09) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #fff9e8, #f4ddb0);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.65),
			0 0.22rem 0 #b07a3a,
			0 0.36rem 0.5rem rgba(110, 70, 25, 0.2);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.go-num {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffd67a 0 26%, #f5a623 62%, #db8a16 100%);
		border: 2px solid #b9761c;
		color: #4a2c0a;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 0.1rem 0 rgba(255, 248, 225, 0.65);
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.go-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.45rem;
	}

	.go-mini {
		display: grid;
		place-items: center;
		width: 0.82rem;
		height: 0.82rem;
	}

	.go-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.go-tile.blank {
		border-style: dashed;
		border-color: #c99554;
		background: rgba(255, 249, 232, 0.55);
		align-items: center;
		justify-content: center;
	}

	.go-tile.blank .go-q {
		font-size: 2rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.go-tile.blank.correct {
		border-style: solid;
		border-color: #4f9f4a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 155, 85, 0.1) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #eaf8df, #c8e7b2);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.38),
			0 0.22rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.go-tile.blank.correct .go-num {
		background: radial-gradient(circle at 38% 32%, #d6f2c4 0 26%, #7fc76c 62%, #4f9f4a 100%);
		border-color: #3f8f42;
		color: #ffffff;
	}

	.go-tile.blank.correct .go-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.go-fly-coin {
		position: absolute;
		left: 50%;
		top: 46%;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		margin: -1.3rem 0 0 -1.3rem;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #fff2c4 0 26%, #f7c85a 56%, #dfa236 100%);
		color: #6b3d0a;
		box-shadow:
			0 0 0 0.24rem rgba(255, 214, 120, 0.5),
			0 0.26rem 0.5rem rgba(70, 40, 10, 0.3);
		z-index: 6;
		pointer-events: none;
		animation: go-coin-fly 420ms cubic-bezier(0.22, 0.85, 0.32, 1.12) both;
	}

	.go-fly-coin-num {
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
	}

	.go-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.go-coins {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.65rem;
		width: 100%;
		padding: 0.38rem 0.55rem;
		margin-top: auto;
		margin-bottom: 1.2rem;
		border-radius: 0.85rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.12) 0 0.1rem, transparent 0.1rem 1.4rem),
			linear-gradient(180deg, #e9b26d, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.45),
			0 0.24rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.go-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #fff3c9 0 24%, #f9cb5e 56%, #e0a137 100%);
		color: #6b3d0a;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0.2rem 0 #a1651a,
			0 0.36rem 0.55rem rgba(70, 40, 10, 0.26);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.go-coin:disabled {
		cursor: default;
	}

	.go-coin:hover:not(:disabled) {
		transform: translateY(-0.12rem) scale(1.04);
	}

	.go-coin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.go-coin-rim {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		border: 2px dashed rgba(120, 70, 15, 0.35);
		pointer-events: none;
	}

	.go-coin-shine {
		position: absolute;
		left: 0.62rem;
		top: 0.5rem;
		width: 0.55rem;
		height: 0.32rem;
		border-radius: 50%;
		background: rgba(255, 252, 235, 0.8);
		transform: rotate(-32deg);
		pointer-events: none;
	}

	.go-coin-num {
		position: relative;
		z-index: 2;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
	}

	.go-coin.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #e5f7d5 0 24%, #b6e39c 56%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.2rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.go-coin.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 32%, #ffe9e7 0 24%, #f7b6b1 56%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.2rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	/* ── B — Riverbank stepping-stone row ─────────────────────────────────── */
	.rv-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.6rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #cfe3ee;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #7ec8e8;
		transition: box-shadow 160ms ease;
	}

	.rv-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.rv-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.rv-sky {
		position: absolute;
		inset: 0 0 58% 0;
		background: linear-gradient(180deg, #b3e4fb 0%, #e6f7ee 78%, #fdfbe9 100%);
		pointer-events: none;
		z-index: 0;
	}

	.rv-sun {
		position: absolute;
		right: 1.4rem;
		top: 0.85rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0 0 32%, #ffd45e 64%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 226, 130, 0.4),
			0 0 0 0.85rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.rv-cloud {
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

	.rv-cloud.c1 {
		left: 24%;
		top: 1rem;
	}

	.rv-cloud.c2 {
		right: 5.6rem;
		top: 1.7rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.rv-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.rv-hill.back {
		top: 17%;
		height: 17%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.rv-hill.front {
		top: 22%;
		height: 14%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.rv-water {
		position: absolute;
		left: 0;
		right: 0;
		top: 33%;
		bottom: 0;
		background:
			repeating-linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.14) 0 0.14rem,
				transparent 0.14rem 2.6rem
			),
			linear-gradient(180deg, #9bdaf3 0%, #66bfe6 30%, #45a6d6 68%, #378fc4 100%);
		border-top: 3px solid #d9f3fe;
		box-shadow: inset 0 0.35rem 0 rgba(255, 255, 255, 0.25);
		z-index: 0;
		pointer-events: none;
		box-sizing: border-box;
	}

	.rv-shimmer {
		position: absolute;
		height: 0.28rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
		z-index: 1;
		pointer-events: none;
		animation: rv-shimmer 6s ease-in-out infinite alternate;
	}

	.rv-shimmer.s1 {
		left: 12%;
		top: 37%;
		width: 3.2rem;
	}

	.rv-shimmer.s2 {
		right: 16%;
		top: 41%;
		width: 2.4rem;
		animation-delay: 1.4s;
	}

	.rv-shimmer.s3 {
		left: 38%;
		top: 88%;
		width: 2.8rem;
		animation-delay: 2.6s;
	}

	.rv-reeds {
		position: absolute;
		top: 27%;
		width: 2.4rem;
		height: 5.4rem;
		z-index: 2;
		pointer-events: none;
	}

	.rv-reeds::before,
	.rv-reeds::after {
		content: '';
		position: absolute;
		bottom: 0;
		width: 0.24rem;
		border-radius: 999px;
		background: #5aa64d;
	}

	.rv-reeds::before {
		left: 0.5rem;
		height: 4.6rem;
		transform: rotate(-5deg);
		box-shadow: 0.56rem 0.2rem 0 0 #6fbb60;
	}

	.rv-reeds::after {
		left: 1.3rem;
		height: 5.1rem;
		transform: rotate(6deg);
		box-shadow: 0.42rem -0.1rem 0 0 #7fc76c;
	}

	.rv-reeds.left {
		left: 0.4rem;
	}

	.rv-reeds.right {
		right: 0.4rem;
		transform: scaleX(-1);
	}

	.rv-lily {
		position: absolute;
		width: 2.3rem;
		height: 1.05rem;
		border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
		background: linear-gradient(180deg, #9fdd8b, #66b55a);
		border: 2px solid #4f9f4a;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.35);
		z-index: 1;
		pointer-events: none;
		animation: rv-lily-bob 5.5s ease-in-out infinite alternate;
	}

	.rv-lily::after {
		content: '';
		position: absolute;
		right: -0.18rem;
		top: 48%;
		width: 0.7rem;
		height: 0.16rem;
		background: #66bfe6;
		transform: rotate(28deg);
	}

	.rv-lily.l1 {
		left: 3.2rem;
		top: 85%;
	}

	.rv-lily.l2 {
		right: 4.1rem;
		top: 83%;
		animation-delay: 1.3s;
	}

	.rv-lily.l3 {
		left: 49%;
		top: 60%;
		width: 1.8rem;
		height: 0.84rem;
		animation-delay: 2.2s;
	}

	.rv-lily.l4 {
		right: 8.6rem;
		top: 93%;
		width: 1.7rem;
		height: 0.8rem;
		animation-delay: 0.6s;
	}

	.rv-bloom {
		position: absolute;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 38%, #fff2f6 0 28%, #f7a8b8 60%, #e87f97 100%);
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.5);
		z-index: 2;
		pointer-events: none;
	}

	.rv-bloom.b1 {
		left: 4.4rem;
		top: 84.4%;
	}

	.rv-bloom.b2 {
		right: 5.1rem;
		top: 82.4%;
		width: 0.52rem;
		height: 0.52rem;
	}

	.rv-dragonfly {
		position: absolute;
		width: 1.5rem;
		height: 0.62rem;
		z-index: 3;
		pointer-events: none;
		animation: rv-dragonfly-fly 9s ease-in-out infinite alternate;
	}

	.rv-dragonfly::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: 0.24rem;
		width: 1.1rem;
		height: 0.14rem;
		border-radius: 999px;
		background: #3e7f9a;
	}

	.rv-dragonfly::after {
		content: '';
		position: absolute;
		left: 0.36rem;
		top: 0.2rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #5aa9c6;
		box-shadow:
			-0.3rem -0.26rem 0 -0.04rem rgba(230, 248, 255, 0.9),
			-0.3rem 0.3rem 0 -0.04rem rgba(230, 248, 255, 0.9);
	}

	.rv-dragonfly.d1 {
		left: 7.2rem;
		top: 4.4rem;
	}

	.rv-dragonfly.d2 {
		right: 8.2rem;
		top: 7.4rem;
		animation-delay: 1.8s;
		transform: scaleX(-1);
	}

	.rv-trail {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
		margin-top: 9.4rem;
	}

	.rv-stone {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.2rem;
		width: 4.05rem;
		min-height: 5.3rem;
		padding: 0.42rem 0.16rem 0.34rem;
		border-radius: 46% 54% 48% 52% / 52% 46% 54% 48%;
		border: 3px solid #97a2a8;
		background:
			radial-gradient(circle at 34% 24%, rgba(255, 255, 255, 0.75) 0 18%, transparent 40%),
			linear-gradient(180deg, #f3f0e6, #c9c1ae);
		box-shadow:
			inset 0 -0.2rem 0 rgba(90, 95, 100, 0.18),
			0 0.22rem 0 #7f8a90,
			0 0.42rem 0.5rem rgba(20, 60, 90, 0.26);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.rv-num {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 0.6rem;
		background: #fffaf0;
		border: 2px solid #8f9aa0;
		color: #3f4a50;
		font-size: 1.04rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.rv-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.45rem;
	}

	.rv-mini {
		display: grid;
		place-items: center;
		width: 0.82rem;
		height: 0.82rem;
	}

	.rv-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.rv-stone.blank {
		border-style: dashed;
		border-color: #fff8ea;
		background: rgba(255, 250, 235, 0.32);
		align-items: center;
		justify-content: center;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.32),
			0 0.3rem 0.5rem rgba(20, 60, 90, 0.2);
	}

	.rv-stone.blank .rv-q {
		font-size: 2rem;
		font-weight: 900;
		color: #ffffff;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(30, 80, 110, 0.4);
	}

	.rv-stone.blank.hot {
		border-style: solid;
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.42),
			0 0.3rem 0.5rem rgba(20, 60, 90, 0.22);
		transform: translateY(-0.12rem) scale(1.04);
	}

	.rv-stone.blank.hot .rv-q {
		color: #b97a1c;
		text-shadow: none;
	}

	.rv-stone.blank.correct {
		border-style: solid;
		border-color: #4f9f4a;
		background:
			radial-gradient(circle at 34% 24%, rgba(255, 255, 255, 0.7) 0 18%, transparent 40%),
			linear-gradient(180deg, #eaf8df, #b6e39c);
		box-shadow:
			0 0 0 0.26rem rgba(111, 191, 115, 0.4),
			0 0.22rem 0 #4f9f4a,
			0 0.42rem 0.5rem rgba(20, 60, 90, 0.22);
		animation: nx-good-hop 420ms ease;
	}

	.rv-stone.blank.correct .rv-num {
		background: #4f9f4a;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.rv-stone.blank.correct .rv-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.rv-ripples {
		position: absolute;
		left: 50%;
		bottom: -0.55rem;
		width: 0.5rem;
		height: 0.5rem;
		transform: translateX(-50%);
		z-index: 5;
		pointer-events: none;
	}

	.rv-ripples i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 3.4rem;
		height: 1.15rem;
		margin: -0.58rem 0 0 -1.7rem;
		border-radius: 50%;
		border: 2.5px solid rgba(230, 248, 255, 0.9);
		opacity: 0;
		animation: rv-ripple 1100ms ease-out infinite;
	}

	.rv-ripples i:nth-child(2) {
		animation-delay: 240ms;
	}

	.rv-ripples i:nth-child(3) {
		animation-delay: 480ms;
	}

	.rv-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.rv-raft {
		position: relative;
		z-index: 5;
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		margin-top: auto;
		margin-bottom: 1.35rem;
		padding-top: 0.5rem;
	}

	.rv-post {
		position: absolute;
		top: 0.1rem;
		width: 0.5rem;
		height: 1.2rem;
		border-radius: 0.22rem 0.22rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #b98548, #8f5a2b);
		border: 2px solid #734520;
		z-index: 1;
		pointer-events: none;
	}

	.rv-post.left {
		left: calc(50% - 6.4rem);
	}

	.rv-post.right {
		right: calc(50% - 6.4rem);
	}

	.rv-tray {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.55rem;
		padding: 0.42rem 0.75rem;
		border-radius: 0.95rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.16) 0 0.1rem, transparent 0.1rem 1.25rem),
			linear-gradient(180deg, #efc082, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.5),
			0 0.26rem 0 rgba(70, 42, 14, 0.28),
			0 0.6rem 0.8rem rgba(20, 60, 90, 0.24);
		box-sizing: border-box;
	}

	.rv-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.95rem;
		height: 2.95rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #a66f38;
		background: radial-gradient(circle at 38% 32%, #fff8e4 0 24%, #f3d59e 56%, #ddb06b 100%);
		color: #5b3510;
		font-weight: 900;
		cursor: grab;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 252, 240, 0.75),
			0 0.16rem 0 #8f5a2b,
			0 0.3rem 0.45rem rgba(40, 25, 10, 0.24);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
		touch-action: none;
		box-sizing: border-box;
	}

	.rv-coin:disabled {
		cursor: default;
	}

	.rv-coin:hover:not(:disabled) {
		transform: translateY(-0.12rem);
		border-color: #f5a623;
	}

	.rv-coin:focus-visible {
		outline: 3px solid #256b8a;
		outline-offset: 3px;
	}

	.rv-coin-rim {
		position: absolute;
		inset: 0.18rem;
		border-radius: 50%;
		border: 2px dashed rgba(120, 75, 30, 0.36);
		pointer-events: none;
	}

	.rv-coin-num {
		position: relative;
		z-index: 2;
		font-size: 1.24rem;
		line-height: 1;
	}

	.rv-coin.dim {
		opacity: 0.26;
	}

	.rv-coin.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #e5f7d5 0 24%, #b6e39c 56%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.16rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.rv-coin.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 32%, #ffe9e7 0 24%, #f7b6b1 56%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.16rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.rv-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		border: 3px solid #a66f38;
		background: radial-gradient(circle at 38% 32%, #fff8e4 0 24%, #f3d59e 56%, #ddb06b 100%);
		color: #5b3510;
		font-size: 1.2rem;
		font-weight: 900;
		box-shadow: 0 0.3rem 0.45rem rgba(40, 25, 10, 0.3);
		transform: translate(-50%, -50%) rotate(-3deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	.rv-ghost-num {
		position: relative;
		z-index: 2;
		line-height: 1;
	}

	/* ── C — Bunny's greenhouse seed pots ─────────────────────────────────── */
	.gh-stage {
		position: relative;
		min-height: 29rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #cfe3cf;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #e6f4e0;
		transition: box-shadow 160ms ease;
	}

	.gh-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.gh-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
	}

	.gh-sky {
		position: absolute;
		inset: 0 0 54% 0;
		background: linear-gradient(180deg, #bfe9fc 0%, #e8f7e8 70%, #fdf9e8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.gh-sun {
		position: absolute;
		right: 2.2rem;
		top: 0.9rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0 0 32%, #ffd45e 64%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 226, 130, 0.36),
			0 0 0 0.8rem rgba(255, 226, 130, 0.14);
		z-index: 1;
		pointer-events: none;
	}

	.gh-cloud {
		position: absolute;
		width: 2.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.78rem 0.12rem 0 -0.08rem #ffffff,
			-0.62rem 0.16rem 0 -0.16rem #ffffff;
		opacity: 0.92;
		animation: nx-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.gh-cloud.c1 {
		left: 26%;
		top: 1.2rem;
	}

	.gh-cloud.c2 {
		right: 6.6rem;
		top: 2.3rem;
		width: 1.9rem;
		height: 0.76rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.gh-panes {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 46%;
		background:
			linear-gradient(
				90deg,
				transparent calc(25% - 2px),
				#c99554 calc(25% - 2px) calc(25% + 2px),
				transparent 0
			),
			linear-gradient(
				90deg,
				transparent calc(50% - 2px),
				#c99554 calc(50% - 2px) calc(50% + 2px),
				transparent 0
			),
			linear-gradient(
				90deg,
				transparent calc(75% - 2px),
				#c99554 calc(75% - 2px) calc(75% + 2px),
				transparent 0
			),
			linear-gradient(
				0deg,
				transparent calc(50% - 2px),
				#c99554 calc(50% - 2px) calc(50% + 2px),
				transparent 0
			);
		box-shadow:
			inset 0 0 0 3px rgba(185, 133, 72, 0.55),
			inset 0 0 2.4rem rgba(255, 255, 255, 0.35);
		z-index: 1;
		pointer-events: none;
	}

	.gh-beam {
		position: absolute;
		left: 0;
		right: 0;
		top: calc(46% - 0.28rem);
		height: 0.56rem;
		background: linear-gradient(180deg, #d6a566, #a9743c);
		border-top: 2px solid #e8c493;
		border-bottom: 2px solid #8a5a2c;
		z-index: 3;
		pointer-events: none;
	}

	.gh-bench {
		position: absolute;
		left: 0;
		right: 0;
		top: 46%;
		bottom: 0;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.12) 0 0.12rem, transparent 0.12rem 4rem),
			linear-gradient(180deg, #efd29c 0%, #e3bb7f 52%, #d0a166 100%);
		box-shadow: inset 0 0.2rem 0 rgba(255, 248, 232, 0.55);
		z-index: 2;
		pointer-events: none;
	}

	.gh-shelf {
		position: absolute;
		left: 1.6rem;
		top: 6.4rem;
		display: flex;
		align-items: flex-end;
		gap: 0.22rem;
		padding: 0 0.35rem 0.26rem;
		border-bottom: 0.42rem solid #b98548;
		border-radius: 0.2rem;
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		z-index: 4;
		pointer-events: none;
		box-sizing: border-box;
	}

	.gh-jar {
		display: block;
		width: 1.05rem;
		height: 1.35rem;
		border-radius: 0.26rem 0.26rem 0.34rem 0.34rem;
		border: 2px solid #8f5a2b;
		background: linear-gradient(180deg, #fff3d6, #f3d59e);
		box-sizing: border-box;
	}

	.gh-jar.j1 {
		height: 1.15rem;
		background: linear-gradient(180deg, #ffe9c0, #f5b96a);
	}

	.gh-jar.j2 {
		background: linear-gradient(180deg, #e9f7d8, #a9d68c);
	}

	.gh-jar.j3 {
		height: 1.5rem;
		background: linear-gradient(180deg, #fff6dd, #f0cb8c);
	}

	.gh-hang {
		position: absolute;
		left: 46%;
		top: 0;
		width: 3.2rem;
		height: 3.6rem;
		z-index: 4;
		pointer-events: none;
	}

	.gh-hang::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.5px;
		height: 1.5rem;
		background: #8a6a44;
	}

	.gh-hang::after {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: 1.45rem;
		width: 2.1rem;
		height: 1.15rem;
		border-radius: 0.2rem 0.2rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #e3a06b, #c97a4a);
		border: 2px solid #9c5a33;
		box-sizing: border-box;
	}

	.gh-hang i {
		position: absolute;
		top: 2.3rem;
		width: 0.7rem;
		height: 1.1rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 20% 20%;
		background: #6fbb60;
		box-shadow: inset 0 -0.16rem 0 rgba(40, 90, 35, 0.2);
	}

	.gh-hang i:nth-child(1) {
		left: 0.3rem;
		transform: rotate(-28deg);
		background: #7fc76c;
	}

	.gh-hang i:nth-child(2) {
		left: 0.8rem;
		top: 2.5rem;
		height: 1.3rem;
	}

	.gh-hang i:nth-child(3) {
		left: 1.4rem;
		transform: rotate(26deg);
		background: #8fd47c;
	}

	.gh-hang i:nth-child(4) {
		left: 1.95rem;
		transform: rotate(52deg);
	}

	.gh-can {
		position: absolute;
		right: 1.3rem;
		top: 6.6rem;
		width: 2.5rem;
		height: 2.1rem;
		z-index: 4;
		pointer-events: none;
	}

	.gh-can::before {
		content: '';
		position: absolute;
		right: 0;
		bottom: 0;
		width: 1.75rem;
		height: 1.45rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #8ed6c4, #56ac9c);
		border: 2.5px solid #2f727c;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.45);
		box-sizing: border-box;
	}

	.gh-can::after {
		content: '';
		position: absolute;
		left: 0.1rem;
		top: 0.45rem;
		width: 0.95rem;
		height: 0.3rem;
		border-radius: 999px;
		background: #56ac9c;
		border: 2px solid #2f727c;
		transform: rotate(-28deg);
		box-sizing: border-box;
	}

	.gh-can i {
		position: absolute;
		right: 0.5rem;
		top: 0;
		width: 1.1rem;
		height: 0.8rem;
		border-radius: 999px 999px 0 0;
		border: 2.5px solid #2f727c;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.gh-flower {
		position: absolute;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 3;
		pointer-events: none;
	}

	.gh-flower.f1 {
		left: 1.4rem;
		bottom: 1.2rem;
	}

	.gh-flower.f2 {
		right: 1.5rem;
		bottom: 0.9rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.gh-flower.f3 {
		left: 8.2rem;
		bottom: 0.6rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.gh-trail {
		position: relative;
		z-index: 5;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 0.42rem;
		width: 100%;
		margin-top: 11.3rem;
		padding-top: 0.55rem;
	}

	.gh-pot {
		position: relative;
		flex: 0 0 auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.18rem;
		width: 4.05rem;
		min-height: 5rem;
		padding: 0.55rem 0.16rem 0.3rem;
		border-radius: 0.5rem 0.5rem 1.1rem 1.1rem;
		border: 3px solid #9c5a33;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 55, 20, 0.1) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #e8a672, #ca7c4c);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 230, 205, 0.45),
			0 0.24rem 0 rgba(110, 60, 25, 0.26);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.gh-pot::before {
		content: '';
		position: absolute;
		left: -0.24rem;
		right: -0.24rem;
		top: -0.4rem;
		height: 0.72rem;
		border-radius: 0.42rem;
		border: 3px solid #9c5a33;
		background: linear-gradient(180deg, #f4bd8d, #dc9964);
		box-shadow: inset 0 0.1rem 0 rgba(255, 240, 220, 0.5);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease;
	}

	.gh-num {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 0.42rem;
		background: #fffaf0;
		border: 2px solid #b07a3a;
		color: #5b3510;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
	}

	.gh-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.35rem;
	}

	.gh-mini {
		display: grid;
		place-items: center;
		width: 0.8rem;
		height: 0.8rem;
	}

	.gh-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gh-pot.blank {
		border-style: dashed;
		border-color: #b88a5a;
		background: rgba(255, 248, 232, 0.55);
		box-shadow: inset 0 0 0 2px rgba(255, 252, 242, 0.4);
		align-items: center;
		justify-content: center;
	}

	.gh-pot.blank::before {
		border-style: dashed;
		border-color: #b88a5a;
		background: rgba(255, 246, 226, 0.6);
	}

	.gh-pot.blank .gh-q {
		font-size: 1.95rem;
		font-weight: 900;
		color: #a9794a;
		line-height: 1;
	}

	.gh-pot.blank.correct {
		border-style: solid;
		border-color: #4f9f4a;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(90, 140, 60, 0.1) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #e9f7dc, #b3de9e);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.4),
			0 0.24rem 0 #4f9f4a;
		justify-content: flex-start;
		animation: nx-good-hop 420ms ease;
	}

	.gh-pot.blank.correct::before {
		border-style: solid;
		border-color: #4f9f4a;
		background: linear-gradient(180deg, #d3efc0, #8fcb7c);
	}

	.gh-pot.blank.correct .gh-num {
		background: #4f9f4a;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.gh-pot.blank.correct .gh-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.gh-sprout {
		position: absolute;
		left: 50%;
		top: -1.7rem;
		width: 1.9rem;
		height: 2.1rem;
		transform: translateX(-50%);
		transform-origin: 50% 100%;
		z-index: 3;
		animation: gh-sprout-grow 480ms cubic-bezier(0.25, 1.3, 0.45, 1) both;
		pointer-events: none;
	}

	.gh-sprout::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.22rem;
		height: 1.6rem;
		margin-left: -0.11rem;
		border-radius: 999px;
		background: #4f9f4a;
	}

	.gh-sprout i {
		position: absolute;
		bottom: 0.92rem;
		width: 1rem;
		height: 0.62rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 20% 20%;
		background: linear-gradient(180deg, #9fdd8b, #5aa64d);
		box-shadow: inset 0 -0.12rem 0 rgba(40, 90, 35, 0.25);
	}

	.gh-sprout i.l1 {
		left: -0.04rem;
		transform: rotate(-24deg);
	}

	.gh-sprout i.l2 {
		right: -0.04rem;
		transform: rotate(24deg);
		background: linear-gradient(180deg, #b4e6a1, #6fbb60);
	}

	.gh-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.gh-tray {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.55rem;
		width: fit-content;
		max-width: 100%;
		margin-top: auto;
		margin-bottom: 0.45rem;
		padding: 0.36rem 0.65rem;
		border-radius: 0.85rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.14) 0 0.1rem, transparent 0.1rem 1.3rem),
			linear-gradient(180deg, #e9b26d, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.45),
			0 0.24rem 0 rgba(80, 48, 18, 0.24);
		box-sizing: border-box;
	}

	.gh-token {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.95rem;
		height: 2.95rem;
		padding: 0;
		border-radius: 0.7rem;
		border: 3px solid #a66f38;
		background: radial-gradient(circle at 38% 30%, #fff9e6 0 26%, #f3dba9 60%, #e0bd7c 100%);
		color: #5b3510;
		font-weight: 900;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 252, 240, 0.75),
			0 0.18rem 0 #8f5a2b,
			0 0.3rem 0.45rem rgba(40, 25, 10, 0.24);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
		box-sizing: border-box;
	}

	.gh-token:disabled {
		cursor: default;
	}

	.gh-token:hover:not(:disabled) {
		transform: translateY(-0.12rem);
		border-color: #6fbb60;
	}

	.gh-token:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.gh-token-leaf {
		position: absolute;
		right: 0.28rem;
		top: 0.26rem;
		width: 0.62rem;
		height: 0.36rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 20% 20%;
		background: #8fd47c;
		border: 1.5px solid #4f9f4a;
		transform: rotate(28deg);
		box-sizing: border-box;
		pointer-events: none;
	}

	.gh-token-num {
		position: relative;
		z-index: 2;
		font-size: 1.24rem;
		line-height: 1;
	}

	.gh-token.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 30%, #e5f7d5 0 26%, #b6e39c 60%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.18rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.gh-token.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 30%, #ffe9e7 0 26%, #f7b6b1 60%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.18rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.gh-token.wrong .gh-token-leaf {
		background: #f7b6b1;
		border-color: #b83a34;
	}

	.gh-bunny {
		position: absolute;
		right: 0.45rem;
		bottom: 0.55rem;
		z-index: 6;
		width: 4rem;
		height: 4rem;
		pointer-events: none;
		transform-origin: 50% 100%;
	}

	.gh-bunny-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.26));
	}

	.gh-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gh-bunny.hop {
		animation: nx-bunny-hop 560ms ease;
	}

	.gh-bunny.oops {
		animation: nx-bunny-oops 420ms ease;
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

	@keyframes nx-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) rotate(-6deg) scale(1.1);
		}
		65% {
			transform: translateY(-0.25rem) rotate(5deg) scale(1.05);
		}
	}

	@keyframes nx-bunny-oops {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(0.1rem) rotate(-5deg);
		}
		60% {
			transform: translateY(0.1rem) rotate(5deg);
		}
		85% {
			transform: translateY(0.04rem) rotate(-2deg);
		}
	}

	@keyframes go-coin-fly {
		0% {
			opacity: 0;
			transform: translateY(11rem) scale(0.66) rotate(-48deg);
		}
		18% {
			opacity: 1;
		}
		62% {
			opacity: 1;
			transform: translateY(-1.9rem) scale(1.06) rotate(8deg);
		}
		82% {
			opacity: 1;
			transform: translateY(0.12rem) scale(1) rotate(0deg);
		}
		100% {
			opacity: 0;
			transform: translateY(0) scale(0.82);
		}
	}

	@keyframes go-flutter {
		from {
			transform: rotateY(0deg) scaleY(1);
		}
		to {
			transform: rotateY(62deg) scaleY(0.72);
		}
	}

	@keyframes go-butterfly-drift {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(1.2rem, -0.7rem);
		}
	}

	@keyframes rv-shimmer {
		from {
			transform: translateX(-0.5rem);
			opacity: 0.45;
		}
		to {
			transform: translateX(0.7rem);
			opacity: 0.85;
		}
	}

	@keyframes rv-lily-bob {
		from {
			transform: translateY(0);
		}
		to {
			transform: translateY(0.16rem);
		}
	}

	@keyframes rv-dragonfly-fly {
		0% {
			transform: translate(0, 0);
		}
		50% {
			transform: translate(1.8rem, 0.5rem);
		}
		100% {
			transform: translate(-0.6rem, 1.2rem);
		}
	}

	@keyframes rv-ripple {
		0% {
			opacity: 0.9;
			transform: scale(0.35);
		}
		100% {
			opacity: 0;
			transform: scale(1.15);
		}
	}

	@keyframes gh-sprout-grow {
		0% {
			opacity: 0;
			transform: translateX(-50%) scaleY(0.1) scaleX(0.5);
		}
		65% {
			opacity: 1;
			transform: translateX(-50%) scaleY(1.16) scaleX(1.05);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) scaleY(1) scaleX(1);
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
		.go-helper,
		.rv-helper,
		.gh-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.go-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.go-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.go-cloud.c1 {
			left: 24%;
			top: 0.7rem;
			width: 2rem;
			height: 0.8rem;
		}
		.go-cloud.c2 {
			right: 3rem;
			top: 1.2rem;
			width: 1.6rem;
			height: 0.64rem;
		}
		.go-cloud.c3 {
			left: 2.6rem;
			top: 1.5rem;
			width: 1.4rem;
			height: 0.56rem;
		}
		.go-tree {
			bottom: 9.4rem;
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}
		.go-tree.left {
			left: -0.3rem;
		}
		.go-tree.right {
			right: -0.3rem;
			transform: scale(-0.72, 0.72);
			transform-origin: 50% 100%;
		}
		.go-butterfly.b1 {
			left: 3.2rem;
			top: 5.2rem;
		}
		.go-butterfly.b2 {
			right: 3.8rem;
			top: 4.8rem;
		}
		.go-butterfly.b3 {
			left: 45%;
			top: 6.9rem;
		}
		.go-path {
			left: 6%;
			right: 6%;
			top: 3.4rem;
			height: 6rem;
			border-radius: 1.2rem;
		}
		.go-trail {
			gap: 0.2rem;
			margin-top: 2.6rem;
		}
		.go-tile {
			width: 3.2rem;
			min-height: 4.5rem;
			padding: 0.25rem 0.08rem 0.28rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.go-num {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.9rem;
			border-width: 1.5px;
		}
		.go-minis {
			width: 2.75rem;
		}
		.go-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.go-tile.blank .go-q {
			font-size: 1.55rem;
		}
		.go-fly-coin {
			width: 2.2rem;
			height: 2.2rem;
			margin: -1.1rem 0 0 -1.1rem;
			border-width: 2.5px;
		}
		.go-fly-coin-num {
			font-size: 0.95rem;
		}
		.go-coins {
			gap: 0.45rem;
			margin-bottom: 1rem;
			padding: 0.3rem 0.45rem;
		}
		.go-coin {
			width: 2.9rem;
			height: 2.9rem;
			border-width: 2.5px;
		}
		.go-coin-num {
			font-size: 1.16rem;
		}
		.go-flower.f3 {
			left: 3.6rem;
		}
		.go-flower.f4 {
			right: 3.6rem;
		}

		/* B mobile */
		.rv-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.rv-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.rv-cloud.c1 {
			left: 24%;
			top: 0.7rem;
			width: 2rem;
			height: 0.8rem;
		}
		.rv-cloud.c2 {
			right: 3rem;
			top: 1.2rem;
			width: 1.6rem;
			height: 0.64rem;
		}
		.rv-reeds {
			transform: scale(0.78);
			transform-origin: 50% 100%;
		}
		.rv-reeds.left {
			left: -0.1rem;
		}
		.rv-reeds.right {
			right: -0.1rem;
			transform: scale(-0.78, 0.78);
			transform-origin: 50% 100%;
		}
		.rv-dragonfly.d1 {
			left: 3.4rem;
			top: 4.4rem;
		}
		.rv-dragonfly.d2 {
			right: 4.2rem;
			top: 6.2rem;
		}
		.rv-trail {
			gap: 0.2rem;
			margin-top: 9rem;
		}
		.rv-stone {
			width: 3.25rem;
			min-height: 4.55rem;
			padding: 0.3rem 0.08rem 0.26rem;
			border-width: 2.5px;
		}
		.rv-num {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.9rem;
			border-width: 1.5px;
		}
		.rv-minis {
			width: 2.75rem;
		}
		.rv-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.rv-stone.blank .rv-q {
			font-size: 1.55rem;
		}
		.rv-lily.l1 {
			left: 1.2rem;
			top: 82%;
			transform: scale(0.8);
		}
		.rv-lily.l2 {
			right: 1.6rem;
			top: 86%;
			transform: scale(0.8);
		}
		.rv-lily.l3 {
			left: 52%;
			top: 92%;
			transform: scale(0.8);
		}
		.rv-lily.l4 {
			display: none;
		}
		.rv-bloom.b1 {
			left: 2.1rem;
			top: 81%;
		}
		.rv-bloom.b2 {
			right: 2.4rem;
			top: 85%;
		}
		.rv-raft {
			margin-bottom: 1.2rem;
		}
		.rv-tray {
			gap: 0.4rem;
			padding: 0.34rem 0.5rem;
		}
		.rv-coin {
			width: 2.85rem;
			height: 2.85rem;
			border-width: 2.5px;
		}
		.rv-coin-num {
			font-size: 1.15rem;
		}
		.rv-post.left {
			left: calc(50% - 5.6rem);
		}
		.rv-post.right {
			right: calc(50% - 5.6rem);
		}

		/* C mobile */
		.gh-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.gh-sun {
			right: 1.1rem;
			top: 0.6rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.gh-cloud.c1 {
			left: 24%;
			top: 0.7rem;
			width: 1.9rem;
			height: 0.76rem;
		}
		.gh-cloud.c2 {
			right: 3.4rem;
			top: 1.4rem;
			width: 1.5rem;
			height: 0.6rem;
		}
		.gh-shelf {
			left: 0.5rem;
			top: 5.2rem;
			transform: scale(0.8);
			transform-origin: 0 100%;
		}
		.gh-hang {
			left: 40%;
			transform: scale(0.8);
			transform-origin: 50% 0;
		}
		.gh-can {
			right: 0.4rem;
			top: 5.2rem;
			transform: scale(0.8);
			transform-origin: 100% 100%;
		}
		.gh-trail {
			gap: 0.18rem;
			margin-top: 11.4rem;
		}
		.gh-pot {
			width: 3.25rem;
			min-height: 4.45rem;
			padding: 0.45rem 0.08rem 0.26rem;
			border-width: 2.5px;
			border-radius: 0.42rem 0.42rem 0.9rem 0.9rem;
		}
		.gh-pot::before {
			left: -0.2rem;
			right: -0.2rem;
			top: -0.34rem;
			height: 0.6rem;
			border-width: 2.5px;
		}
		.gh-num {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.86rem;
			border-width: 1.5px;
		}
		.gh-minis {
			width: 2.75rem;
		}
		.gh-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.gh-pot.blank .gh-q {
			font-size: 1.55rem;
		}
		.gh-sprout {
			top: -1.5rem;
			transform: translateX(-50%) scale(0.82);
		}
		.gh-tray {
			gap: 0.4rem;
			padding: 0.3rem 0.45rem;
			margin-bottom: 0.35rem;
		}
		.gh-token {
			width: 2.85rem;
			height: 2.85rem;
			border-width: 2.5px;
		}
		.gh-token-num {
			font-size: 1.15rem;
		}
		.gh-bunny {
			right: 0.15rem;
			bottom: 3.5rem;
			width: 3.1rem;
			height: 3.1rem;
		}
		.gh-flower.f3 {
			left: 4.2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.go-pip,
		.rv-pip,
		.gh-pip,
		.go-stage,
		.go-tile,
		.go-num,
		.go-coin,
		.rv-stage,
		.rv-stone,
		.rv-num,
		.rv-coin,
		.gh-stage,
		.gh-pot,
		.gh-pot::before,
		.gh-num,
		.gh-token {
			transition: none;
		}
		.go-cloud,
		.go-sun,
		.go-butterfly,
		.go-butterfly::before,
		.go-butterfly::after,
		.go-tile.blank.correct,
		.go-tile.blank.correct .go-mini,
		.go-coin.good,
		.go-coin.wrong,
		.go-fly-coin,
		.rv-cloud,
		.rv-shimmer,
		.rv-lily,
		.rv-dragonfly,
		.rv-stone.blank.correct,
		.rv-stone.blank.correct .rv-mini,
		.rv-ripples i,
		.rv-coin.good,
		.rv-coin.wrong,
		.gh-cloud,
		.gh-pot.blank.correct,
		.gh-pot.blank.correct .gh-mini,
		.gh-sprout,
		.gh-token.good,
		.gh-token.wrong,
		.gh-bunny.hop,
		.gh-bunny.oops {
			animation: none;
		}
		.go-spark,
		.rv-spark,
		.gh-spark {
			animation: none;
		}
		.go-burst,
		.rv-burst,
		.gh-burst,
		.go-fly-coin,
		.rv-ripples {
			display: none;
		}
		.go-butterfly {
			display: none;
		}
		.rv-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
