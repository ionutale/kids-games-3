<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What number is next? redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards:
	 *   A Orchard number trail — tap the wooden number coin that comes next on the orchard path.
	 *   B Counting train station — drag or tap the numbered crate that comes next onto the empty station crate.
	 *   C Bunny's block tower — tap the wooden number block that stacks next on top of the tower.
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
	const orpTimers = makeTimers();
	const trnTimers = makeTimers();
	const twrTimers = makeTimers();
	let alive = true;

	function range(count: number): number[] {
		return Array.from({ length: count }, (_, i) => i);
	}

	// ── A — Orchard number trail ────────────────────────────────────────────
	let orpBoard = $state(0);
	let orpPips = $state<boolean[]>([false, false, false]);
	let orpDone = $state(false);
	let orpFeedback = $state<'correct' | 'wrong' | null>(null);
	let orpWrongValue = $state<number | null>(null);
	let orpPicked = $state<number | null>(null);
	let orpMisses = $state(0);
	const orpCurrent = $derived(DEMO_BOARDS[orpBoard] ?? DEMO_BOARDS[0]);
	const orpBusy = $derived(orpFeedback !== null);
	const orpSolved = $derived(orpFeedback === 'correct' && orpPicked !== null);
	const orpHelper = $derived(
		orpSolved
			? `${orpCurrent.answer} comes next in the row!`
			: 'Count the numbers on the path. Tap the coin that shows what comes next.'
	);
	function resetOrp(): void {
		orpTimers.clear();
		orpBoard = 0;
		orpPips = [false, false, false];
		orpDone = false;
		orpFeedback = null;
		orpWrongValue = null;
		orpPicked = null;
		orpMisses = 0;
	}
	function answerOrp(value: number): void {
		if (orpDone || orpBusy) return;
		const snapshot = DEMO_BOARDS;
		if (value === orpCurrent.answer) {
			orpFeedback = 'correct';
			orpPicked = value;
			orpWrongValue = null;
			orpTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				orpPips = orpPips.map((done, index) => (index === orpBoard ? true : done));
				orpFeedback = null;
				orpPicked = null;
				if (orpBoard + 1 >= snapshot.length) orpDone = true;
				else {
					orpBoard += 1;
					orpWrongValue = null;
				}
			});
		} else {
			orpFeedback = 'wrong';
			orpWrongValue = value;
			orpPicked = null;
			orpMisses += 1;
			orpTimers.later(WRONG_MS, () => {
				if (!alive) return;
				orpFeedback = null;
				orpWrongValue = null;
			});
		}
	}

	// ── B — Counting train station ──────────────────────────────────────────
	let trnBoard = $state(0);
	let trnPips = $state<boolean[]>([false, false, false]);
	let trnDone = $state(false);
	let trnFeedback = $state<'correct' | 'wrong' | null>(null);
	let trnWrongValue = $state<number | null>(null);
	let trnPicked = $state<number | null>(null);
	let trnMisses = $state(0);
	let trnDragValue = $state<number | null>(null);
	let trnDragActive = $state(false);
	let trnHover = $state(false);
	let trnGhost = $state<{ x: number; y: number } | null>(null);
	let trnPointerId = -1;
	let trnStartX = 0;
	let trnStartY = 0;
	let trnMoved = false;
	let trnSuppressClick = false;
	const trnCurrent = $derived(DEMO_BOARDS[trnBoard] ?? DEMO_BOARDS[0]);
	const trnBusy = $derived(trnFeedback !== null);
	const trnSolved = $derived(trnFeedback === 'correct' && trnPicked !== null);
	const trnHelper = $derived(
		trnSolved
			? `${trnCurrent.answer} comes next in the row!`
			: 'Count the crates on the platform. Drag the crate that comes next onto the empty crate — or just tap it.'
	);
	function resetTrnDrag(): void {
		trnPointerId = -1;
		trnMoved = false;
		trnDragActive = false;
		trnDragValue = null;
		trnHover = false;
		trnGhost = null;
	}
	function resetTrn(): void {
		trnTimers.clear();
		trnBoard = 0;
		trnPips = [false, false, false];
		trnDone = false;
		trnFeedback = null;
		trnWrongValue = null;
		trnPicked = null;
		trnMisses = 0;
		resetTrnDrag();
	}
	function answerTrn(value: number): void {
		if (trnDone || trnBusy) return;
		resetTrnDrag();
		const snapshot = DEMO_BOARDS;
		if (value === trnCurrent.answer) {
			trnFeedback = 'correct';
			trnPicked = value;
			trnWrongValue = null;
			trnTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				trnPips = trnPips.map((done, index) => (index === trnBoard ? true : done));
				trnFeedback = null;
				trnPicked = null;
				if (trnBoard + 1 >= snapshot.length) trnDone = true;
				else {
					trnBoard += 1;
					trnWrongValue = null;
				}
			});
		} else {
			trnFeedback = 'wrong';
			trnWrongValue = value;
			trnPicked = null;
			trnMisses += 1;
			trnTimers.later(WRONG_MS, () => {
				if (!alive) return;
				trnFeedback = null;
				trnWrongValue = null;
			});
		}
	}
	function trnDown(event: PointerEvent, value: number): void {
		if (trnDone || trnBusy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		trnPointerId = event.pointerId;
		trnStartX = event.clientX;
		trnStartY = event.clientY;
		trnDragValue = value;
		trnMoved = false;
		trnDragActive = false;
		trnHover = false;
		trnGhost = null;
	}
	function trnMove(event: PointerEvent): void {
		if (trnPointerId === -1 || event.pointerId !== trnPointerId || trnDragValue === null) return;
		if (!trnMoved) {
			if (Math.hypot(event.clientX - trnStartX, event.clientY - trnStartY) < 8) return;
			trnMoved = true;
			trnDragActive = true;
		}
		trnGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		let hit = !!under?.closest?.('.trn-crate.target:not(.filled)');
		if (!hit) {
			const target = document.querySelector('.trn-crate.target:not(.filled)');
			const box = target?.getBoundingClientRect();
			if (box)
				hit =
					event.clientX >= box.left &&
					event.clientX <= box.right &&
					event.clientY >= box.top &&
					event.clientY <= box.bottom;
		}
		trnHover = hit;
	}
	function trnUp(event: PointerEvent): void {
		if (trnPointerId === -1 || event.pointerId !== trnPointerId) return;
		const value = trnDragValue;
		const wasMoved = trnMoved;
		const over = trnHover;
		resetTrnDrag();
		if (wasMoved) {
			trnSuppressClick = true;
			setTimeout(() => {
				trnSuppressClick = false;
			}, 0);
			if (over && value !== null) answerTrn(value);
		}
	}
	function trnCancel(event: PointerEvent): void {
		if (trnPointerId === -1 || event.pointerId !== trnPointerId) return;
		resetTrnDrag();
	}
	function trnClick(value: number): void {
		if (trnSuppressClick) return;
		answerTrn(value);
	}

	// ── C — Bunny's block tower ─────────────────────────────────────────────
	let twrBoard = $state(0);
	let twrPips = $state<boolean[]>([false, false, false]);
	let twrDone = $state(false);
	let twrFeedback = $state<'correct' | 'wrong' | null>(null);
	let twrWrongValue = $state<number | null>(null);
	let twrPicked = $state<number | null>(null);
	let twrMisses = $state(0);
	const twrCurrent = $derived(DEMO_BOARDS[twrBoard] ?? DEMO_BOARDS[0]);
	const twrBusy = $derived(twrFeedback !== null);
	const twrSolved = $derived(twrFeedback === 'correct' && twrPicked !== null);
	const twrHelper = $derived(
		twrSolved
			? `${twrCurrent.answer} comes next in the tower!`
			: 'Count the blocks in the tower. Tap the block that comes next on top.'
	);
	function resetTwr(): void {
		twrTimers.clear();
		twrBoard = 0;
		twrPips = [false, false, false];
		twrDone = false;
		twrFeedback = null;
		twrWrongValue = null;
		twrPicked = null;
		twrMisses = 0;
	}
	function answerTwr(value: number): void {
		if (twrDone || twrBusy) return;
		const snapshot = DEMO_BOARDS;
		if (value === twrCurrent.answer) {
			twrFeedback = 'correct';
			twrPicked = value;
			twrWrongValue = null;
			twrTimers.later(ADVANCE_MS, () => {
				if (!alive) return;
				twrPips = twrPips.map((done, index) => (index === twrBoard ? true : done));
				twrFeedback = null;
				twrPicked = null;
				if (twrBoard + 1 >= snapshot.length) twrDone = true;
				else {
					twrBoard += 1;
					twrWrongValue = null;
				}
			});
		} else {
			twrFeedback = 'wrong';
			twrWrongValue = value;
			twrPicked = null;
			twrMisses += 1;
			twrTimers.later(WRONG_MS, () => {
				if (!alive) return;
				twrFeedback = null;
				twrWrongValue = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			orpTimers.clear();
			trnTimers.clear();
			twrTimers.clear();
			iteration = key;
			if (key === 'A') resetOrp();
			else if (key === 'B') resetTrn();
			else resetTwr();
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
		if (iteration === 'A') resetOrp();
		else if (iteration === 'B') resetTrn();
		else resetTwr();
	}
	onDestroy(() => {
		alive = false;
		orpTimers.clear();
		trnTimers.clear();
		twrTimers.clear();
	});

	function panelFor(
		board: number,
		done: boolean,
		feedback: 'correct' | 'wrong' | null,
		wrongValue: number | null,
		picked: number | null,
		misses: number,
		label: string
	) {
		const current: NextNumberDemoBoard = DEMO_BOARDS[board] ?? DEMO_BOARDS[0];
		const choice =
			feedback === 'wrong' && wrongValue !== null
				? `Picked ${wrongValue} · not next`
				: feedback === 'correct' && picked !== null
					? `Picked ${picked} ✓`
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
				orpBoard,
				orpDone,
				orpFeedback,
				orpWrongValue,
				orpPicked,
				orpMisses,
				'Solved'
			);
		if (iteration === 'B')
			return panelFor(
				trnBoard,
				trnDone,
				trnFeedback,
				trnWrongValue,
				trnPicked,
				trnMisses,
				'Loaded'
			);
		return panelFor(twrBoard, twrDone, twrFeedback, twrWrongValue, twrPicked, twrMisses, 'Stacked');
	});
</script>

<svelte:head>
	<title>Lumi — What number is next? redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>What number is next? — mechanics</h1>
		<p>
			Learning goal: <strong>{m.next_desc()}</strong> The existing game is kind <code>choice</code>
			with native
			<code>numberRow</code>, prompt <code>next_prompt</code> ({m.next_prompt()}) and hint
			<code>next_hint</code>
			({m.next_hint()}). This round prototypes three genuinely different mechanics over the same
			four demo boards mirroring the level ladder — Board 1 Level 1 / apple / 1, 2 → 3 (options 3,
			5; 2 shown, 2 options), Board 2 Level 4 / banana / 4, 5, 6 → 7 (options 9, 7, 2), Board 3
			Level 7 / lemon / 2, 4, 6 → 8 (step 2, options 8, 10, 12), Board 4 Level 10 / watermelon / 6,
			7, 8, 9 → 10 (4 shown, tight, options 11, 10, 12) — using the 10 approved shared realistic
			<code>fruit.*</code>
			stickers (no new stickers or art keys in this mechanics round; all 10 shared fruits in the tray),
			and C reuses the shared realistic bunny <code>face.happy</code> sticker.
			<strong>A Orchard number trail</strong> — a sunny orchard path with sky, sun, clouds, hills,
			grass, 2 apple trees, a picket fence and flowers: the counting row is a trail of wooden tiles,
			each showing its numeral and that many fruit stickers, ending in a dashed “?” tile; three
			wooden number coins sit in a little tray below. Tap the coin that comes next and it hops onto
			the blank tile, turns green and fills with answer-many fruit popping in (45 ms stagger) with 6
			sparks; wrong coin coral shakes + 900 ms lock. <strong>B Counting train station</strong> — a
			sunny station with a striped awning, platform, rails, a teal toy engine with steam puffs and a
			row of numbered fruit crates ending in an empty dashed crate; numbered cargo crates sit on a
			trolley. Drag the numbered crate that comes next onto the empty crate (fixed rotated ghost
			crate, hot honey target, calm drop-away) or just tap it: right fills the empty crate green
			with answer fruit + engine toot + 6 sparks; wrong crate coral shake + lock.
			<strong>C Bunny's block tower</strong>
			— a cozy sunlit playroom with striped wallpaper, window, braided rug and toy shelf, the shared realistic
			Bunny peeking beside a tall wooden block tower: numbered fruit blocks stack upward in a row and
			the top slot is a dashed “?” block; chunky wooden number blocks wait on the shelf. Tap the block
			that comes next: it hops onto the tower top green with answer fruit, Bunny hops and 6 sparks burst;
			wrong block coral wobble + 900 ms lock. Wrong choices always show coral +
			<code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6
			sparkles, <code>correctTap</code> “Yes!”, a filled honey pip after the 1040 ms hold and advance;
			done screens have Confetti + Play again + 3 stars. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What number is next mechanics">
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
				{#if orpDone}
					<div class="proto-done">
						<Confetti />
						<div class="orp-win-art" aria-hidden="true">
							<span class="orp-win-cue"><FruitArt fruit="apple" /></span>
							<span class="orp-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="orp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetOrp}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {orpBoard + 1} of {TOTAL_DEMO_BOARDS} · {orpCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="orp-helper" class:good={orpSolved}>{orpHelper}</p>
					<div class="orp-pips" aria-hidden="true">
						{#each orpPips as done, index (index)}
							<span class="orp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="orp-stage" data-feedback={orpFeedback ?? ''} data-board={orpBoard + 1}>
						<span class="orp-sky" aria-hidden="true"></span>
						<span class="orp-sun" aria-hidden="true"></span>
						<span class="orp-cloud c1" aria-hidden="true"></span>
						<span class="orp-cloud c2" aria-hidden="true"></span>
						<span class="orp-hill back" aria-hidden="true"></span>
						<span class="orp-hill front" aria-hidden="true"></span>
						<span class="orp-grass" aria-hidden="true"></span>
						<span class="orp-tree left" aria-hidden="true">
							<i class="orp-trunk"></i><i class="orp-canopy c1"></i><i class="orp-canopy c2"></i><i
								class="orp-canopy c3"
							></i><i class="orp-apple a1"></i><i class="orp-apple a2"></i><i class="orp-apple a3"
							></i>
						</span>
						<span class="orp-tree right" aria-hidden="true">
							<i class="orp-trunk"></i><i class="orp-canopy c1"></i><i class="orp-canopy c2"></i><i
								class="orp-canopy c3"
							></i><i class="orp-apple a1"></i><i class="orp-apple a2"></i><i class="orp-apple a3"
							></i>
						</span>
						<span class="orp-fence" aria-hidden="true"></span>
						<i class="orp-flower f1" aria-hidden="true"></i>
						<i class="orp-flower f2" aria-hidden="true"></i>
						<i class="orp-flower f3" aria-hidden="true"></i>
						<i class="orp-flower f4" aria-hidden="true"></i>
						<span class="orp-path" aria-hidden="true"></span>
						<div class="orp-trail" role="group" aria-label={m.next_prompt()}>
							{#each orpCurrent.shown as value, index (index)}
								<div class="orp-tile" data-value={value}>
									<strong class="orp-num">{value}</strong>
									<span class="orp-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="orp-mini" style={`--d:${i * 30}ms`}>
												<FruitArt fruit={orpCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div class="orp-tile blank" class:correct={orpSolved} aria-label="?">
								{#if orpSolved}
									<strong class="orp-num">{orpCurrent.answer}</strong>
									<span class="orp-minis" aria-hidden="true">
										{#each range(orpCurrent.answer) as i (i)}
											<span class="orp-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt fruit={orpCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="orp-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="orp-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="orp-q">?</span>
								{/if}
							</div>
						</div>
						<div class="orp-coins" role="group" aria-label="Number coins">
							{#each orpCurrent.options as option (option)}
								<button
									class="orp-coin"
									class:good={orpSolved && orpPicked === option}
									class:wrong={orpFeedback === 'wrong' && orpWrongValue === option}
									data-value={option}
									type="button"
									disabled={orpBusy}
									aria-label={String(option)}
									onclick={() => answerOrp(option)}
								>
									<span class="orp-coin-rim" aria-hidden="true"></span>
									<span class="orp-coin-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback orp-feedback"
						class:good={orpFeedback === 'correct'}
						class:retry={orpFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if orpFeedback === 'correct'}{m.correctTap()}{:else if orpFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if trnDone}
					<div class="proto-done">
						<Confetti />
						<div class="trn-win-art" aria-hidden="true">
							<span class="trn-win-cue"><FruitArt fruit="apple" /></span>
							<span class="trn-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="trn-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetTrn}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {trnBoard + 1} of {TOTAL_DEMO_BOARDS} · {trnCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="trn-helper" class:good={trnSolved}>{trnHelper}</p>
					<div class="trn-pips" aria-hidden="true">
						{#each trnPips as done, index (index)}
							<span class="trn-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="trn-stage" data-feedback={trnFeedback ?? ''} data-board={trnBoard + 1}>
						<span class="trn-sky" aria-hidden="true"></span>
						<span class="trn-sun" aria-hidden="true"></span>
						<span class="trn-cloud c1" aria-hidden="true"></span>
						<span class="trn-cloud c2" aria-hidden="true"></span>
						<span class="trn-hill back" aria-hidden="true"></span>
						<span class="trn-hill front" aria-hidden="true"></span>
						<span class="trn-grass" aria-hidden="true"></span>
						<span class="trn-awning" aria-hidden="true"></span>
						<span class="trn-sign" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="trn-crates" role="group" aria-label={m.next_prompt()}>
							{#each trnCurrent.shown as value, index (index)}
								<div class="trn-crate" data-value={value}>
									<span class="trn-crate-num">{value}</span>
									<span class="trn-crate-minis" aria-hidden="true">
										{#each range(value) as i (i)}
											<span class="trn-mini" style={`--d:${i * 30}ms`}>
												<FruitArt fruit={trnCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
								</div>
							{/each}
							<div
								class="trn-crate target"
								class:filled={trnSolved}
								class:hot={trnDragActive && trnHover}
								data-value={trnSolved ? trnCurrent.answer : '?'}
								aria-label="Empty next crate"
							>
								{#if trnSolved}
									<span class="trn-crate-num">{trnCurrent.answer}</span>
									<span class="trn-crate-minis" aria-hidden="true">
										{#each range(trnCurrent.answer) as i (i)}
											<span class="trn-mini" style={`--d:${i * MINI_STAGGER}ms`}>
												<FruitArt fruit={trnCurrent.fruit} {i} />
											</span>
										{/each}
									</span>
									<span class="trn-burst" aria-hidden="true">
										{#each SPARKS as spark, index (index)}
											<i
												class="trn-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{:else}
									<span class="trn-q">?</span>
								{/if}
							</div>
						</div>
						<div class="trn-platform" aria-hidden="true"></div>
						<div class="trn-trolley" role="group" aria-label="Number crates">
							{#each trnCurrent.options as option (option)}
								<button
									class="trn-choice"
									class:wrong={trnFeedback === 'wrong' && trnWrongValue === option}
									class:used={trnSolved && trnPicked === option}
									class:dim={trnDragActive && trnDragValue === option}
									data-value={option}
									type="button"
									disabled={trnBusy}
									aria-label={String(option)}
									onpointerdown={(event) => trnDown(event, option)}
									onclick={() => trnClick(option)}
								>
									<span class="trn-choice-num">{option}</span>
									<span class="trn-choice-slat" aria-hidden="true"></span>
								</button>
							{/each}
						</div>
						<div class="trn-rail" aria-hidden="true"></div>
						<div class="trn-engine" class:toot={trnFeedback === 'correct'} aria-hidden="true">
							<span class="trn-engine-cab">
								<i class="trn-engine-window"></i>
								<i class="trn-engine-stripe"></i>
							</span>
							<span class="trn-engine-boiler">
								<i class="trn-funnel"></i>
								<i class="trn-dome"></i>
								<i class="trn-headlight"></i>
							</span>
							<i class="trn-steam s1"></i>
							<i class="trn-steam s2"></i>
							<span class="trn-wheel w1"></span>
							<span class="trn-wheel w2"></span>
							<span class="trn-wheel w3"></span>
						</div>
					</div>
					<p
						class="feedback trn-feedback"
						class:good={trnFeedback === 'correct'}
						class:retry={trnFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if trnFeedback === 'correct'}{m.correctTap()}{:else if trnFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if twrDone}
					<div class="proto-done">
						<Confetti />
						<div class="twr-win-art" aria-hidden="true">
							<span class="twr-win-cue"><FruitArt fruit="apple" /></span>
							<span class="twr-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="twr-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={resetTwr}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">
						Board {twrBoard + 1} of {TOTAL_DEMO_BOARDS} · {twrCurrent.label}
					</p>
					<h2 class="proto-title">{m.next_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="twr-helper" class:good={twrSolved}>{twrHelper}</p>
					<div class="twr-pips" aria-hidden="true">
						{#each twrPips as done, index (index)}
							<span class="twr-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="twr-stage" data-feedback={twrFeedback ?? ''} data-board={twrBoard + 1}>
						<span class="twr-wall" aria-hidden="true"></span>
						<span class="twr-window" aria-hidden="true">
							<i class="twr-window-sky"></i>
							<i class="twr-window-sun"></i>
							<i class="twr-window-cloud"></i>
							<i class="twr-window-bars"></i>
						</span>
						<span class="twr-floor" aria-hidden="true"></span>
						<span class="twr-rug" aria-hidden="true"></span>
						<span class="twr-shelf" aria-hidden="true"></span>
						<span class="twr-plant" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="twr-scene">
							<div
								class="twr-tower"
								class:bounce={twrFeedback === 'correct'}
								role="group"
								aria-label={m.next_prompt()}
							>
								{#each twrCurrent.shown as value, index (index)}
									<div class="twr-block" data-value={value}>
										<span class="twr-block-num">{value}</span>
										<span class="twr-block-minis" aria-hidden="true">
											{#each range(value) as i (i)}
												<span class="twr-mini" style={`--d:${i * 30}ms`}>
													<FruitArt fruit={twrCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
									</div>
								{/each}
								<div class="twr-slot" class:filled={twrSolved} aria-label="?">
									{#if twrSolved}
										<span class="twr-block-num">{twrCurrent.answer}</span>
										<span class="twr-block-minis" aria-hidden="true">
											{#each range(twrCurrent.answer) as i (i)}
												<span class="twr-mini" style={`--d:${i * MINI_STAGGER}ms`}>
													<FruitArt fruit={twrCurrent.fruit} {i} />
												</span>
											{/each}
										</span>
										<span class="twr-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="twr-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{:else}
										<span class="twr-q">?</span>
									{/if}
								</div>
							</div>
							<div
								class="twr-bunny"
								class:hop={twrFeedback === 'correct'}
								class:oops={twrFeedback === 'wrong'}
								aria-hidden="true"
							>
								<span class="twr-bunny-face"><BunnyFace emotion="happy" /></span>
								<span class="twr-bunny-tag">Bunny</span>
							</div>
						</div>
						<div class="twr-choices" role="group" aria-label="Number blocks">
							{#each twrCurrent.options as option (option)}
								<button
									class="twr-choice"
									class:wrong={twrFeedback === 'wrong' && twrWrongValue === option}
									class:used={twrSolved && twrPicked === option}
									data-value={option}
									type="button"
									disabled={twrBusy}
									aria-label={String(option)}
									onclick={() => answerTwr(option)}
								>
									<span class="twr-choice-num">{option}</span>
									<span class="twr-choice-dots" aria-hidden="true"><i></i><i></i><i></i></span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback twr-feedback"
						class:good={twrFeedback === 'correct'}
						class:retry={twrFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if twrFeedback === 'correct'}{m.correctTap()}{:else if twrFeedback === 'wrong'}{m.tryAgain()}{/if}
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
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys in this mechanics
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

{#if iteration === 'B' && trnGhost && trnDragActive && trnDragValue !== null}
	<span class="trn-ghost" style={`left:${trnGhost.x}px; top:${trnGhost.y}px;`} aria-hidden="true">
		<span class="trn-ghost-num">{trnDragValue}</span>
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
	onpointermove={trnMove}
	onpointerup={trnUp}
	onpointercancel={trnCancel}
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

	.orp-win-art,
	.trn-win-art,
	.twr-win-art {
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

	.orp-win-cue,
	.trn-win-cue,
	.twr-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.orp-win-cue :global(svg),
	.trn-win-cue :global(svg),
	.twr-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.orp-win-stars,
	.trn-win-stars,
	.twr-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.orp-win-stars span:nth-child(2),
	.trn-win-stars span:nth-child(2),
	.twr-win-stars span:nth-child(2) {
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
	.orp-helper,
	.trn-helper,
	.twr-helper {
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

	.orp-helper.good,
	.trn-helper.good,
	.twr-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.orp-pips,
	.trn-pips,
	.twr-pips {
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

	.orp-pip,
	.trn-pip,
	.twr-pip {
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

	.orp-pip.full,
	.trn-pip.full,
	.twr-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.orp-pip.full::before,
	.trn-pip.full::before,
	.twr-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.orp-spark,
	.trn-spark,
	.twr-spark {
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

	.orp-spark:nth-child(even),
	.trn-spark:nth-child(even),
	.twr-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.orp-spark:nth-child(3n),
	.trn-spark:nth-child(3n),
	.twr-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── A — Orchard number trail ──────────────────────────────────────────── */
	.orp-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.7rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.orp-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #bde8fc 0%, #fdf7e2 96%);
		pointer-events: none;
		z-index: 0;
	}

	.orp-sun {
		position: absolute;
		right: 1.3rem;
		top: 0.85rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.44rem rgba(255, 226, 130, 0.4),
			0 0 0 0.9rem rgba(255, 226, 130, 0.17);
		z-index: 1;
		pointer-events: none;
	}

	.orp-cloud {
		position: absolute;
		width: 3rem;
		height: 1.18rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.92rem 0.14rem 0 -0.08rem #ffffff,
			-0.72rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.92;
		animation: nx-cloud-drift 9.5s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.orp-cloud.c1 {
		left: 30%;
		top: 1.1rem;
	}

	.orp-cloud.c2 {
		right: 5.2rem;
		top: 1.9rem;
		width: 2.3rem;
		height: 0.92rem;
		animation-duration: 11.5s;
		animation-direction: alternate-reverse;
	}

	.orp-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.orp-hill.back {
		top: 26%;
		height: 24%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.orp-hill.front {
		top: 33%;
		height: 21%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.orp-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 49%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.orp-tree {
		position: absolute;
		bottom: 10.2rem;
		width: 5.6rem;
		height: 7.6rem;
		z-index: 1;
		pointer-events: none;
	}

	.orp-tree.left {
		left: 0.3rem;
	}

	.orp-tree.right {
		right: 0.3rem;
	}

	.orp-trunk {
		position: absolute;
		left: 2.2rem;
		bottom: 0;
		width: 1.1rem;
		height: 3.4rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: linear-gradient(90deg, #9b6a3f, #c98d55 45%, #8b5a32);
	}

	.orp-canopy {
		position: absolute;
		border-radius: 50%;
		box-shadow: inset 0 -0.2rem 0 rgba(50, 110, 40, 0.18);
	}

	.orp-canopy.c1 {
		left: 0.2rem;
		top: 0.3rem;
		width: 3.4rem;
		height: 3rem;
		background: #6fbb60;
	}

	.orp-canopy.c2 {
		left: 2rem;
		top: 1.3rem;
		width: 3.1rem;
		height: 2.7rem;
		background: #7fc76c;
	}

	.orp-canopy.c3 {
		left: 1.2rem;
		top: 0rem;
		width: 2.8rem;
		height: 2.5rem;
		background: #8fd47c;
	}

	.orp-apple {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: 0 0 0 1px rgba(255, 250, 240, 0.8);
	}

	.orp-apple.a1 {
		left: 1.1rem;
		top: 1.6rem;
	}

	.orp-apple.a2 {
		left: 2.9rem;
		top: 1.2rem;
	}

	.orp-apple.a3 {
		left: 3.3rem;
		top: 2.6rem;
	}

	.orp-fence {
		position: absolute;
		left: 0;
		right: 0;
		top: 42%;
		height: 1.6rem;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.7rem,
				#fff7e6 0.7rem 1.05rem,
				transparent 1.05rem 1.75rem
			),
			linear-gradient(180deg, transparent 0 38%, #f0dcba 38% 52%, transparent 52% 100%);
		opacity: 0.9;
		z-index: 2;
		pointer-events: none;
	}

	.orp-flower {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #fffdf7;
		box-shadow: 0 0 0 2px #ffd66e;
		z-index: 2;
		pointer-events: none;
	}

	.orp-flower.f1 {
		left: 1.2rem;
		bottom: 1.2rem;
	}

	.orp-flower.f2 {
		right: 1.4rem;
		bottom: 1rem;
		box-shadow: 0 0 0 2px #f4a3a3;
	}

	.orp-flower.f3 {
		left: 6.6rem;
		bottom: 0.7rem;
		box-shadow: 0 0 0 2px #a9d3e6;
	}

	.orp-flower.f4 {
		right: 6.4rem;
		bottom: 0.9rem;
	}

	.orp-path {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 4.3rem;
		height: 6.6rem;
		border-radius: 45% 55% 48% 52% / 42% 45% 55% 58%;
		background:
			repeating-radial-gradient(
				circle at 20% 40%,
				rgba(160, 110, 55, 0.18) 0 0.12rem,
				transparent 0.12rem 0.7rem
			),
			linear-gradient(180deg, #f3d7a4, #e3bb7c);
		border: 3px solid #d5a466;
		box-shadow: 0 0.28rem 0.5rem rgba(70, 50, 20, 0.16);
		z-index: 2;
		pointer-events: none;
		box-sizing: border-box;
	}

	.orp-trail {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		align-items: stretch;
		justify-content: center;
		gap: 0.38rem;
		width: 100%;
		margin-top: 3.7rem;
	}

	.orp-tile {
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
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.12) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #fff4dc, #f0cf9b);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6),
			0 0.22rem 0 rgba(90, 55, 20, 0.24);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.orp-num {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #a66f38;
		color: #fffaf0;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: inset 0 -0.12rem 0 rgba(60, 35, 10, 0.25);
		transition: background 150ms ease;
	}

	.orp-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.45rem;
	}

	.orp-mini {
		display: grid;
		place-items: center;
		width: 0.82rem;
		height: 0.82rem;
	}

	.orp-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.orp-tile.blank {
		border-style: dashed;
		border-color: #c99554;
		background: rgba(255, 247, 226, 0.72);
		align-items: center;
		justify-content: center;
	}

	.orp-tile.blank .orp-q {
		font-size: 2rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.orp-tile.blank.correct {
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 155, 85, 0.1) 0 0.12rem,
				transparent 0.12rem 1.3rem
			),
			linear-gradient(180deg, #e8f7dd, #c4e6ae);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.orp-tile.blank.correct .orp-num {
		background: #4f9f4a;
	}

	.orp-tile.blank.correct .orp-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.orp-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.orp-coins {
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

	.orp-coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.05rem;
		height: 3.05rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #b9761c;
		background: radial-gradient(circle at 38% 32%, #ffe7a3 0 28%, #f7c85a 55%, #dfa236 100%);
		color: #6b3d0a;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 230, 0.7),
			0 0.2rem 0 #a1651a,
			0 0.35rem 0.55rem rgba(70, 40, 10, 0.25);
		transition:
			transform 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.orp-coin:disabled {
		cursor: default;
	}

	.orp-coin:hover:not(:disabled) {
		transform: translateY(-0.12rem) scale(1.04);
	}

	.orp-coin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.orp-coin-rim {
		position: absolute;
		inset: 0.2rem;
		border-radius: 50%;
		border: 2px dashed rgba(120, 70, 15, 0.35);
		pointer-events: none;
	}

	.orp-coin-num {
		position: relative;
		z-index: 2;
		font-size: 1.3rem;
		font-weight: 900;
		line-height: 1;
	}

	.orp-coin.good {
		border-color: #4f9f4a;
		background: radial-gradient(circle at 38% 32%, #e5f7d5 0 28%, #b6e39c 55%, #7fc76c 100%);
		color: #235826;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 240, 0.7),
			0 0.2rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.orp-coin.wrong {
		border-color: #e4574f;
		background: radial-gradient(circle at 38% 32%, #ffe9e7 0 28%, #f7b6b1 55%, #e4574f 100%);
		color: #7a1f1a;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 245, 240, 0.7),
			0 0.2rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	/* ── B — Counting train station ────────────────────────────────────────── */
	.trn-stage {
		position: relative;
		min-height: 25rem;
		padding: 0.7rem 0.6rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff0fb;
	}

	.trn-sky {
		position: absolute;
		inset: 0 0 45% 0;
		background: linear-gradient(180deg, #bfe7fd 0%, #fff7e6 95%);
		pointer-events: none;
		z-index: 0;
	}

	.trn-sun {
		position: absolute;
		right: 1.25rem;
		top: 2.8rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
		box-shadow:
			0 0 0 0.38rem rgba(255, 226, 130, 0.4),
			0 0 0 0.8rem rgba(255, 226, 130, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.trn-cloud {
		position: absolute;
		width: 2.7rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.82rem 0.12rem 0 -0.08rem #ffffff,
			-0.65rem 0.16rem 0 -0.16rem #ffffff;
		opacity: 0.92;
		animation: nx-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.trn-cloud.c1 {
		left: 1rem;
		top: 3.1rem;
	}

	.trn-cloud.c2 {
		right: 5rem;
		top: 3.8rem;
		width: 2.1rem;
		height: 0.84rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.trn-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		pointer-events: none;
	}

	.trn-hill.back {
		top: 28%;
		height: 22%;
		background: linear-gradient(180deg, #b9e29c, #96d47e);
		z-index: 0;
	}

	.trn-hill.front {
		top: 34%;
		height: 19%;
		background: linear-gradient(180deg, #98d77f, #7cc96a);
		z-index: 0;
	}

	.trn-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 44%;
		background: linear-gradient(180deg, #8ed27a, #66b55a);
		z-index: 0;
		pointer-events: none;
	}

	.trn-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 1.9rem;
		background: repeating-linear-gradient(90deg, #f28a7a 0 2.4rem, #fff7ea 2.4rem 4.8rem);
		box-shadow: 0 0.16rem 0 #c9574e;
		z-index: 3;
		pointer-events: none;
	}

	.trn-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.5rem;
		background: radial-gradient(circle at 1.2rem 0, #f28a7a 0 1rem, transparent 1.05rem) 0 0 /
			4.8rem 0.5rem repeat-x;
	}

	.trn-sign {
		position: absolute;
		left: 50%;
		top: 1.55rem;
		transform: translateX(-50%);
		z-index: 4;
		display: flex;
		gap: 0.28rem;
		align-items: center;
		justify-content: center;
		padding: 0.18rem 0.6rem;
		border-radius: 0.55rem;
		border: 2px solid #8f5a2b;
		background: linear-gradient(180deg, #fff7e4, #f6dfb4);
		box-shadow: 0 0.14rem 0 rgba(80, 48, 18, 0.25);
		pointer-events: none;
	}

	.trn-sign i {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #f5a623;
	}

	.trn-sign i:nth-child(2) {
		background: #e4574f;
	}

	.trn-sign i:nth-child(3) {
		background: #6fbf73;
	}

	.trn-crates {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: stretch;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.36rem;
		width: 100%;
		margin-top: 3.5rem;
	}

	.trn-crate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		gap: 0.18rem;
		width: 3.85rem;
		min-height: 5.3rem;
		padding: 0.28rem 0.16rem 0.3rem;
		border-radius: 0.65rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 75, 30, 0.14) 0 0.11rem,
				transparent 0.11rem 1.15rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease,
			transform 150ms ease;
	}

	.trn-crate-num {
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 0.45rem;
		background: #fffaf0;
		border: 2px solid #a66f38;
		color: #6b3d0a;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease;
	}

	.trn-crate-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.02rem;
		width: 3.25rem;
	}

	.trn-mini {
		display: grid;
		place-items: center;
		width: 0.78rem;
		height: 0.78rem;
	}

	.trn-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.trn-crate.target {
		border-style: dashed;
		border-color: #b98548;
		background: rgba(255, 247, 226, 0.72);
		align-items: center;
		justify-content: center;
	}

	.trn-crate.target .trn-q {
		font-size: 2rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.trn-crate.target.hot {
		border-style: solid;
		border-color: #f5a623;
		background: #fff2cf;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.38),
			0 0.22rem 0 #c98f4e;
		transform: translateY(-0.14rem) scale(1.04);
	}

	.trn-crate.target.filled {
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(120, 155, 85, 0.1) 0 0.11rem,
				transparent 0.11rem 1.15rem
			),
			linear-gradient(180deg, #e8f7dd, #c4e6ae);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.22rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.trn-crate.target.filled .trn-crate-num {
		background: #4f9f4a;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.trn-crate.target.filled .trn-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.trn-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.trn-platform {
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 4.6rem;
		height: 2rem;
		border-radius: 0.5rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.14) 0 0.12rem,
				transparent 0.12rem 2.2rem
			),
			linear-gradient(180deg, #f1c489, #d9a05c);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 240, 210, 0.5),
			0 0.22rem 0 rgba(60, 45, 20, 0.18);
		z-index: 2;
		pointer-events: none;
		box-sizing: border-box;
	}

	.trn-trolley {
		position: relative;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.48rem;
		padding: 0.35rem 0.6rem;
		margin-top: 0.55rem;
		border-radius: 0.75rem;
		border: 3px solid #8f5a2b;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.22) 0 0.12rem,
				transparent 0.12rem 0.85rem
			),
			linear-gradient(180deg, #e9b26d, #bc7f3f);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 238, 205, 0.45),
			0 0.2rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.trn-choice {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.85rem;
		height: 3.15rem;
		padding: 0;
		border-radius: 0.5rem;
		border: 2.5px solid #a66f38;
		background: linear-gradient(180deg, #fff4dc, #f0cf9b);
		color: #5b3510;
		font-weight: 900;
		cursor: pointer;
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

	.trn-choice:disabled {
		cursor: default;
	}

	.trn-choice:hover:not(:disabled) {
		transform: translateY(-0.14rem);
		border-color: #f5a623;
	}

	.trn-choice:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.trn-choice-num {
		position: relative;
		z-index: 2;
		font-size: 1.15rem;
		line-height: 1;
	}

	.trn-choice-slat {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: 0.2rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(120, 75, 30, 0.38);
	}

	.trn-choice.dim {
		opacity: 0.28;
	}

	.trn-choice.used {
		opacity: 0.35;
	}

	.trn-choice.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffe9e7, #f7b6b1);
		color: #7a1f1a;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.16rem 0 #b83a34;
		animation: nx-shake 420ms ease;
	}

	.trn-rail {
		position: absolute;
		left: 2%;
		right: 2%;
		bottom: 0.65rem;
		height: 0.95rem;
		border-radius: 0.3rem;
		border-top: 0.2rem solid #d9a35c;
		border-bottom: 0.2rem solid #8f5a2b;
		background: repeating-linear-gradient(90deg, #b98548 0 0.32rem, #a66f38 0.32rem 0.64rem);
		z-index: 2;
		pointer-events: none;
	}

	.trn-engine {
		position: absolute;
		left: 1rem;
		bottom: 0.55rem;
		width: 4.7rem;
		height: 4.4rem;
		z-index: 4;
		pointer-events: none;
		transition: transform 180ms ease;
	}

	.trn-engine-cab {
		position: absolute;
		left: 0;
		bottom: 0.25rem;
		width: 2.4rem;
		height: 2.9rem;
		border-radius: 0.65rem 0.45rem 0.25rem 0.25rem;
		border: 3px solid #2f727c;
		background: linear-gradient(180deg, #7fd0d8, #42a7b3);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		z-index: 2;
	}

	.trn-engine-window {
		position: absolute;
		left: 22%;
		top: 15%;
		width: 58%;
		height: 38%;
		border-radius: 0.32rem 0.42rem 0.22rem 0.22rem;
		background: linear-gradient(180deg, #dff6ff, #9cdcf3);
		border: 2px solid #2f727c;
		box-sizing: border-box;
	}

	.trn-engine-stripe {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.3rem;
		height: 0.38rem;
		background: linear-gradient(90deg, #ffd66e 0 50%, #f28a7a 50% 100%);
	}

	.trn-engine-boiler {
		position: absolute;
		left: 2rem;
		bottom: 0.25rem;
		width: 2.7rem;
		height: 2.1rem;
		border-radius: 0.38rem 1rem 1rem 0.38rem;
		border: 3px solid #2f727c;
		background: linear-gradient(180deg, #7fd0d8, #42a7b3);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
		z-index: 2;
	}

	.trn-funnel {
		position: absolute;
		left: 0.68rem;
		top: -1.15rem;
		width: 0.74rem;
		height: 1.05rem;
		border-radius: 0.22rem 0.22rem 0.1rem 0.1rem;
		border: 2.5px solid #2f727c;
		background: linear-gradient(180deg, #5bc0ca, #3f8f9a);
		box-sizing: border-box;
	}

	.trn-funnel::before {
		content: '';
		position: absolute;
		left: -0.2rem;
		top: -0.18rem;
		width: 1rem;
		height: 0.32rem;
		border-radius: 0.22rem;
		background: #3f8f9a;
		border: 2px solid #2f727c;
		box-sizing: border-box;
	}

	.trn-dome {
		position: absolute;
		left: 0.62rem;
		top: -1.65rem;
		width: 0.82rem;
		height: 0.68rem;
		border-radius: 999px 999px 0 0;
		background: #ffd66e;
		border: 2.5px solid #c89355;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.trn-headlight {
		position: absolute;
		right: 0.12rem;
		bottom: 0.62rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #ffe08a;
		border: 2px solid #c89355;
		box-sizing: border-box;
	}

	.trn-steam {
		position: absolute;
		left: 3.7rem;
		top: -0.1rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0;
		box-shadow: 0.48rem 0.1rem 0 -0.08rem #ffffff;
		animation: nx-steam-rise 2.1s ease-out infinite;
		z-index: 4;
	}

	.trn-steam.s2 {
		left: 3.4rem;
		top: 0.1rem;
		animation-delay: 1.05s;
	}

	.trn-engine.toot .trn-steam {
		animation-duration: 720ms;
	}

	.trn-engine.toot {
		animation: nx-engine-toot 560ms ease;
	}

	.trn-wheel {
		position: absolute;
		bottom: -0.34rem;
		width: 1.24rem;
		height: 1.24rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff3d6 0 22%, #6b5a4a 24% 58%, #3f342b 60%);
		border: 2.5px solid #3a2f26;
		box-shadow: 0 0.12rem 0.2rem rgba(40, 25, 10, 0.28);
		box-sizing: border-box;
		z-index: 4;
	}

	.trn-wheel.w1 {
		left: 0.4rem;
	}

	.trn-wheel.w2 {
		left: 1.9rem;
	}

	.trn-wheel.w3 {
		right: 0.28rem;
	}

	.trn-ghost {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 0.55rem;
		border: 3px solid #a66f38;
		background: linear-gradient(180deg, #fff4dc, #f0cf9b);
		color: #5b3510;
		font-size: 1.1rem;
		font-weight: 900;
		box-shadow: 0 0.3rem 0.45rem rgba(60, 45, 20, 0.28);
		transform: translate(-50%, -50%) rotate(-3deg);
		pointer-events: none;
		box-sizing: border-box;
	}

	/* ── C — Bunny's block tower ───────────────────────────────────────────── */
	.twr-stage {
		position: relative;
		min-height: 30rem;
		padding: 0.7rem 0.65rem 0.65rem;
		border-radius: 1.3rem;
		border: 1px solid #e6d2b4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff2dd;
	}

	.twr-wall {
		position: absolute;
		inset: 0 0 27% 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(232, 170, 130, 0.2) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fff4e2 0%, #ffe6c8 100%);
		pointer-events: none;
		z-index: 0;
	}

	.twr-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 27%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f1d19a, #d9ae6e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		z-index: 0;
		pointer-events: none;
	}

	.twr-rug {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 3%;
		height: 19%;
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at center,
			#f7b7a8 0 0.5rem,
			#fff4e2 0.5rem 0.85rem,
			#a9d3e6 0.85rem 1.25rem,
			#ffe6c2 1.25rem 1.6rem
		);
		border: 3px solid #e2b27e;
		box-shadow: 0 0.24rem 0.4rem rgba(90, 55, 20, 0.18);
		z-index: 1;
		pointer-events: none;
		box-sizing: border-box;
	}

	.twr-window {
		position: absolute;
		right: 0.85rem;
		top: 0.85rem;
		width: 5.2rem;
		height: 3.9rem;
		border-radius: 0.8rem;
		border: 3px solid #a66f38;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 3px #fff8ea,
			0 0.2rem 0 rgba(90, 55, 20, 0.18);
		z-index: 1;
		box-sizing: border-box;
	}

	.twr-window-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #bfe6fb, #fff4d6);
	}

	.twr-window-sun {
		position: absolute;
		right: 0.45rem;
		top: 0.4rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff7c8 0 36%, #ffd45e 62%);
	}

	.twr-window-cloud {
		position: absolute;
		left: 0.5rem;
		top: 1.2rem;
		width: 1.6rem;
		height: 0.62rem;
		border-radius: 999px;
		background: #fff;
		box-shadow:
			0.5rem 0.1rem 0 -0.04rem #fff,
			-0.4rem 0.1rem 0 -0.1rem #fff;
		animation: nx-cloud-drift 9s ease-in-out infinite alternate;
	}

	.twr-window-bars {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(90deg, transparent 47%, #fff8ea 47% 53%, transparent 53%),
			linear-gradient(0deg, transparent 47%, #fff8ea 47% 53%, transparent 53%);
		opacity: 0.92;
	}

	.twr-shelf {
		position: absolute;
		left: 4%;
		top: 5.6rem;
		width: 6.2rem;
		height: 0.7rem;
		border-radius: 0.3rem;
		border: 2.5px solid #a66f38;
		background: linear-gradient(180deg, #e9b26d, #c98f4e);
		box-shadow: 0 0.18rem 0 rgba(80, 48, 18, 0.2);
		z-index: 1;
	}

	.twr-plant {
		position: absolute;
		left: 1.1rem;
		top: 3.3rem;
		width: 2rem;
		height: 2.4rem;
		z-index: 2;
	}

	.twr-plant i {
		position: absolute;
		bottom: 0;
		width: 0.7rem;
		height: 1rem;
		border-radius: 0.4rem;
		background: #6fbb60;
		transform-origin: 50% 100%;
	}

	.twr-plant i:nth-child(1) {
		left: 0.1rem;
		transform: rotate(-24deg);
		background: #7fc76c;
	}

	.twr-plant i:nth-child(2) {
		left: 0.65rem;
		height: 1.3rem;
		background: #8fd47c;
	}

	.twr-plant i:nth-child(3) {
		right: 0.1rem;
		transform: rotate(24deg);
	}

	.twr-scene {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		width: 100%;
		margin-top: 2.9rem;
		padding: 0 0.2rem;
		box-sizing: border-box;
	}

	.twr-tower {
		display: flex;
		flex-direction: column-reverse;
		align-items: center;
		gap: 0.28rem;
		width: 12.4rem;
		max-width: 70%;
	}

	.twr-block,
	.twr-slot {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		width: 100%;
		min-height: 2.85rem;
		padding: 0.24rem 0.45rem;
		border-radius: 0.55rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.1) 0 0.12rem,
				transparent 0.12rem 1.5rem
			),
			linear-gradient(180deg, #efbd7c, #d59a55);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 240, 210, 0.5),
			0 0.18rem 0 rgba(90, 55, 20, 0.22);
		box-sizing: border-box;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
	}

	.twr-tower.bounce {
		animation: nx-tower-bounce 480ms ease;
	}

	.twr-block-num {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 0.45rem;
		background: #fffaf0;
		border: 2px solid #a66f38;
		color: #6b3d0a;
		font-size: 1.02rem;
		font-weight: 900;
		line-height: 1;
		box-sizing: border-box;
		transition:
			background 150ms ease,
			border-color 150ms ease;
	}

	.twr-block-minis {
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: flex-start;
		gap: 0.02rem;
		flex: 1;
		min-width: 0;
	}

	.twr-mini {
		display: grid;
		place-items: center;
		width: 0.76rem;
		height: 0.76rem;
	}

	.twr-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.twr-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #c99554;
		background: rgba(255, 247, 226, 0.72);
	}

	.twr-slot .twr-q {
		font-size: 1.7rem;
		font-weight: 900;
		color: #b07a3a;
		line-height: 1;
	}

	.twr-slot.filled {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 155, 85, 0.1) 0 0.12rem,
				transparent 0.12rem 1.5rem
			),
			linear-gradient(180deg, #e8f7dd, #c4e6ae);
		box-shadow:
			0 0 0 0.24rem rgba(111, 191, 115, 0.36),
			0 0.18rem 0 #4f9f4a;
		animation: nx-good-hop 420ms ease;
	}

	.twr-slot.filled .twr-block-num {
		background: #4f9f4a;
		border-color: #3f8f42;
		color: #ffffff;
	}

	.twr-slot.filled .twr-mini {
		animation: nx-mini-pop 300ms ease both;
		animation-delay: var(--d, 0ms);
	}

	.twr-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.twr-bunny {
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 5.3rem;
		transform-origin: 50% 100%;
	}

	.twr-bunny-face {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.24));
	}

	.twr-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.twr-bunny-tag {
		margin-top: -0.16rem;
		padding: 0.06rem 0.42rem;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px solid #e2c79b;
		color: #6b4726;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.twr-bunny.hop {
		animation: nx-bunny-hop 560ms ease;
	}

	.twr-bunny.oops {
		animation: nx-bunny-oops 420ms ease;
	}

	.twr-choices {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.55rem;
		width: fit-content;
		max-width: 100%;
		margin-top: auto;
		margin-bottom: 1.6rem;
		padding: 0.34rem 0.55rem;
		border-radius: 0.8rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.12) 0 0.1rem, transparent 0.1rem 1.4rem),
			linear-gradient(180deg, #e9b26d, #c98f4e);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 238, 205, 0.45),
			0 0.22rem 0 rgba(80, 48, 18, 0.22);
		box-sizing: border-box;
	}

	.twr-choice {
		position: relative;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		padding: 0;
		border-radius: 0.5rem;
		border: 3px solid #a66f38;
		background: linear-gradient(180deg, #fff4dc, #f0cf9b);
		color: #5b3510;
		font-size: 1.25rem;
		font-weight: 900;
		cursor: pointer;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.6),
			0 0.18rem 0 rgba(80, 48, 18, 0.25);
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			border-color 150ms ease,
			background 150ms ease,
			box-shadow 150ms ease;
		box-sizing: border-box;
	}

	.twr-choice:disabled {
		cursor: default;
	}

	.twr-choice:hover:not(:disabled) {
		transform: translateY(-0.12rem);
		border-color: #f5a623;
	}

	.twr-choice:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.twr-choice-num {
		position: relative;
		z-index: 2;
		line-height: 1;
	}

	.twr-choice-dots {
		position: absolute;
		left: 50%;
		bottom: 0.28rem;
		display: flex;
		gap: 0.12rem;
		transform: translateX(-50%);
	}

	.twr-choice-dots i {
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: rgba(120, 75, 30, 0.45);
	}

	.twr-choice.used {
		opacity: 0.35;
	}

	.twr-choice.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffe9e7, #f7b6b1);
		color: #7a1f1a;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.18rem 0 #b83a34;
		animation: nx-shake 420ms ease;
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

	@keyframes nx-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.15rem) scale(0.5);
		}
		30% {
			opacity: 0.92;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.2rem) scale(1.3);
		}
	}

	@keyframes nx-engine-toot {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.2rem) rotate(-2deg);
		}
		65% {
			transform: translateY(-0.1rem) rotate(2deg);
		}
	}

	@keyframes nx-tower-bounce {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-0.22rem);
		}
		70% {
			transform: translateY(0.05rem);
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
		.orp-helper,
		.trn-helper,
		.twr-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		/* A mobile */
		.orp-stage {
			min-height: 28rem;
			padding: 0.55rem 0.25rem 0.5rem;
		}
		.orp-sun {
			right: 0.8rem;
			top: 0.6rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.orp-cloud.c1 {
			left: 26%;
			top: 0.7rem;
			width: 2.1rem;
			height: 0.84rem;
		}
		.orp-cloud.c2 {
			right: 3.2rem;
			top: 1.3rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.orp-tree {
			bottom: 8.2rem;
			width: 4rem;
			height: 5.4rem;
			transform: scale(0.72);
			transform-origin: 50% 100%;
		}
		.orp-tree.left {
			left: -0.4rem;
		}
		.orp-tree.right {
			right: -0.4rem;
		}
		.orp-path {
			left: 5%;
			right: 5%;
			top: 3.5rem;
			height: 5.8rem;
		}
		.orp-trail {
			gap: 0.2rem;
			margin-top: 2.4rem;
		}
		.orp-tile {
			width: 3.2rem;
			min-height: 4.55rem;
			padding: 0.25rem 0.1rem 0.28rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.orp-num {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.88rem;
		}
		.orp-minis {
			width: 2.75rem;
		}
		.orp-mini {
			width: 0.64rem;
			height: 0.64rem;
		}
		.orp-tile.blank .orp-q {
			font-size: 1.55rem;
		}
		.orp-coins {
			gap: 0.45rem;
			margin-bottom: 1rem;
			padding: 0.3rem 0.45rem;
		}
		.orp-coin {
			width: 2.88rem;
			height: 2.88rem;
			border-width: 2.5px;
		}
		.orp-coin-num {
			font-size: 1.1rem;
		}

		/* B mobile */
		.trn-stage {
			min-height: 24rem;
			padding: 0.55rem 0.2rem 0.5rem;
		}
		.trn-sun {
			right: 0.8rem;
			top: 2.4rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.trn-cloud.c1 {
			left: 0.8rem;
			top: 2.7rem;
			width: 2rem;
			height: 0.8rem;
		}
		.trn-cloud.c2 {
			right: 3.5rem;
			top: 3.3rem;
			width: 1.6rem;
			height: 0.62rem;
		}
		.trn-awning {
			height: 1.6rem;
			background: repeating-linear-gradient(90deg, #f28a7a 0 2rem, #fff7ea 2rem 4rem);
		}
		.trn-awning::after {
			height: 0.42rem;
			background-size: 4rem 0.42rem;
		}
		.trn-sign {
			top: 2.75rem;
		}
		.trn-crates {
			gap: 0.2rem;
			margin-top: 4.1rem;
		}
		.trn-crate {
			width: 3.15rem;
			min-height: 4.6rem;
			padding: 0.22rem 0.1rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.55rem;
		}
		.trn-crate-num {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.86rem;
			border-width: 1.5px;
		}
		.trn-crate-minis {
			width: 2.7rem;
		}
		.trn-mini {
			width: 0.62rem;
			height: 0.62rem;
		}
		.trn-crate.target .trn-q {
			font-size: 1.55rem;
		}
		.trn-platform {
			bottom: 4.1rem;
			height: 1.8rem;
		}
		.trn-trolley {
			gap: 0.35rem;
			padding: 0.28rem 0.4rem;
			margin-top: 0.4rem;
		}
		.trn-choice {
			width: 2.85rem;
			height: 2.9rem;
			border-width: 2.5px;
		}
		.trn-choice-num {
			font-size: 1rem;
		}
		.trn-engine {
			left: 0.45rem;
			bottom: 0.5rem;
			transform: scale(0.78);
			transform-origin: 0 100%;
		}
		.trn-engine.toot {
			animation: none;
		}
		.trn-rail {
			bottom: 0.6rem;
		}

		/* C mobile */
		.twr-stage {
			min-height: 28rem;
			padding: 0.5rem 0.25rem 0.5rem;
		}
		.twr-window {
			right: 0.45rem;
			top: 0.55rem;
			width: 4.1rem;
			height: 3.1rem;
			border-width: 2.5px;
		}
		.twr-window-sun {
			width: 0.9rem;
			height: 0.9rem;
		}
		.twr-shelf {
			left: 2%;
			top: 4.4rem;
			width: 4.4rem;
			height: 0.6rem;
		}
		.twr-plant {
			left: 0.5rem;
			top: 2.5rem;
			transform: scale(0.8);
			transform-origin: 50% 100%;
		}
		.twr-scene {
			gap: 0.4rem;
			margin-top: 2.9rem;
			padding: 0 0.1rem;
		}
		.twr-tower {
			width: 11.4rem;
			max-width: 74%;
			gap: 0.22rem;
		}
		.twr-block,
		.twr-slot {
			min-height: 2.45rem;
			padding: 0.2rem 0.32rem;
			gap: 0.3rem;
			border-width: 2.5px;
			border-radius: 0.45rem;
		}
		.twr-block-num {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.86rem;
			border-width: 1.5px;
		}
		.twr-mini {
			width: 0.62rem;
			height: 0.62rem;
		}
		.twr-slot .twr-q {
			font-size: 1.45rem;
		}
		.twr-bunny {
			width: 4.1rem;
		}
		.twr-bunny-face {
			width: 3.3rem;
			height: 3.3rem;
		}
		.twr-bunny-tag {
			font-size: 0.52rem;
			padding: 0.04rem 0.32rem;
		}
		.twr-choices {
			gap: 0.4rem;
			margin-bottom: 1rem;
			padding: 0.28rem 0.4rem;
		}
		.twr-choice {
			width: 2.9rem;
			height: 2.9rem;
			font-size: 1.1rem;
			border-width: 2.5px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.orp-pip,
		.trn-pip,
		.twr-pip,
		.orp-tile,
		.orp-num,
		.orp-coin,
		.trn-crate,
		.trn-crate-num,
		.trn-choice,
		.twr-block,
		.twr-slot,
		.twr-block-num,
		.twr-choice {
			transition: none;
		}
		.orp-cloud,
		.orp-tile.blank.correct,
		.orp-tile.blank.correct .orp-mini,
		.orp-coin.good,
		.orp-coin.wrong,
		.trn-cloud,
		.trn-crate.target.filled,
		.trn-crate.target.filled .trn-mini,
		.trn-engine.toot,
		.trn-steam,
		.trn-choice.wrong,
		.twr-window-cloud,
		.twr-tower.bounce,
		.twr-bunny.hop,
		.twr-bunny.oops,
		.twr-slot.filled,
		.twr-slot.filled .twr-mini,
		.twr-choice.wrong {
			animation: none;
		}
		.orp-spark,
		.trn-spark,
		.twr-spark {
			animation: none;
		}
		.orp-burst,
		.trn-burst,
		.twr-burst {
			display: none;
		}
		.trn-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
