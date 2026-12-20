<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Double it redesign, round 2 (bead-wire iterations).
	 * Three interaction + sticker/UI iterations of the chosen round-1 mechanic
	 * (C Bunny's bead-wire double) over the same four demo boards:
	 *   A Sunny garden bead-wire — bead starts at 0; drag along the 0–20 wire or tap the wire.
	 *   B Twilight lantern bead-wire — dusk garden, 21 tick lanterns, glowing moon-bead + drag trail.
	 *   C Bunny's hop-wire picnic — bead starts on `shown`; slide it forward by `shown` to double,
	 *     a honey jump arc `+shown` draws from the start tick to the landing tick.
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
		WIRE_MAX,
		WIRE_TICKS,
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		range,
		startTickFor,
		type PrototypeIterationKey
	} from '#lib/double-number-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const SPRING_MS = 420;
	const FRUIT_STAGGER = 45;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const STARS = [
		{ x: 5, y: 9, d: 0, s: 0.5 },
		{ x: 14, y: 22, d: 300, s: 0.38 },
		{ x: 23, y: 5, d: 600, s: 0.44 },
		{ x: 34, y: 13, d: 150, s: 0.34 },
		{ x: 46, y: 5, d: 450, s: 0.42 },
		{ x: 58, y: 10, d: 750, s: 0.36 },
		{ x: 70, y: 5, d: 220, s: 0.5 },
		{ x: 80, y: 16, d: 520, s: 0.4 },
		{ x: 90, y: 8, d: 90, s: 0.46 },
		{ x: 95, y: 25, d: 640, s: 0.36 }
	] as const;
	const FIREFLIES = [
		{ x: 7, y: 55, d: 0 },
		{ x: 19, y: 43, d: 500 },
		{ x: 30, y: 62, d: 250 },
		{ x: 70, y: 40, d: 150 },
		{ x: 83, y: 47, d: 700 },
		{ x: 92, y: 66, d: 400 },
		{ x: 12, y: 78, d: 850 }
	] as const;
	const FLOWERS = [1, 2, 3, 4, 5, 6] as const;
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];

	const variant = page.url.searchParams.get('variant');
	const initialKey: PrototypeIterationKey = isPrototypeKey(variant) ? variant : 'A';
	let iteration = $state<PrototypeIterationKey>(initialKey);
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/double-number', { locale }));

	// ── Timers (single tracked bag, cleared on reset / switch / destroy) ────
	type TimerHandle = ReturnType<typeof setTimeout>;
	const timers = new Set<TimerHandle>();
	let alive = true;
	function after(ms: number, fn: () => void): TimerHandle {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (!alive) return;
			fn();
		}, ms);
		timers.add(timer);
		return timer;
	}
	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	// ── Round state (one active iteration at a time) ────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongValue = $state<number | null>(null);
	let picked = $state<number | null>(null);
	let misses = $state(0);
	let pos = $state(startTickFor(initialKey, DEMO_BOARDS[0]));
	let springing = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const roundStart = $derived(startTickFor(iteration, current));
	const busy = $derived(feedback !== null);
	const solved = $derived(feedback === 'correct' && picked !== null);
	const helper = $derived(
		solved ? active.goodHelper(current.shown, current.answer) : active.initialHelper(current.shown)
	);

	// ── Drag state ──────────────────────────────────────────────────────────
	let dragging = $state(false);
	let wireEl: HTMLDivElement | null = $state(null);
	let beadEl: HTMLButtonElement | null = $state(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let startPos = 0;
	let moved = false;

	function resetDrag(): void {
		const id = pointerId;
		pointerId = -1;
		moved = false;
		dragging = false;
		if (id !== -1 && beadEl) {
			try {
				if (beadEl.hasPointerCapture?.(id)) beadEl.releasePointerCapture(id);
			} catch {
				/* ignore */
			}
		}
	}

	function resetAll(): void {
		clearTimers();
		resetDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrongValue = null;
		picked = null;
		misses = 0;
		springing = false;
		pos = startTickFor(iteration, DEMO_BOARDS[0]);
	}

	function answer(value: number): void {
		if (done || feedback !== null) return;
		resetDrag();
		springing = false;
		const snapshot = DEMO_BOARDS;
		const boardIndex = board;
		const cur = snapshot[boardIndex] ?? snapshot[0];
		pos = value;
		if (value === cur.answer) {
			feedback = 'correct';
			picked = value;
			wrongValue = null;
			after(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === boardIndex ? true : filled));
				feedback = null;
				picked = null;
				wrongValue = null;
				if (boardIndex + 1 >= snapshot.length) {
					done = true;
				} else {
					board = boardIndex + 1;
					pos = startTickFor(iteration, snapshot[boardIndex + 1]);
				}
			});
		} else {
			feedback = 'wrong';
			wrongValue = value;
			picked = null;
			misses += 1;
			after(WRONG_MS, () => {
				feedback = null;
				wrongValue = null;
				springing = true;
				pos = startTickFor(iteration, cur);
				after(SPRING_MS, () => {
					springing = false;
				});
			});
		}
	}

	function tickFromX(clientX: number): number {
		const el = wireEl;
		if (!el) return pos;
		const rect = el.getBoundingClientRect();
		const styles = getComputedStyle(el);
		const padL = parseFloat(styles.paddingLeft) || 0;
		const padR = parseFloat(styles.paddingRight) || 0;
		const span = Math.max(1, rect.width - padL - padR);
		const frac = (clientX - rect.left - padL) / span;
		return Math.min(WIRE_MAX, Math.max(0, Math.round(frac * WIRE_MAX)));
	}

	function beadDown(event: PointerEvent): void {
		if (done || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.stopPropagation();
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		startPos = pos;
		moved = false;
		dragging = true;
		try {
			(event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
		} catch {
			/* ignore */
		}
	}

	function beadMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId || !dragging) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return;
			moved = true;
		}
		pos = tickFromX(event.clientX);
	}

	function beadUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		// Touch hit-testing widens the 44 px bead and can retarget a tap meant for the
		// neighbouring tick onto the bead. If the tap point lies outside the bead's own
		// box, treat the release as a plain wire tap at that x position.
		let retargeted = false;
		if (!wasMoved && beadEl) {
			const r = beadEl.getBoundingClientRect();
			retargeted =
				event.clientX < r.left - 0.5 ||
				event.clientX > r.right + 0.5 ||
				event.clientY < r.top - 0.5 ||
				event.clientY > r.bottom + 0.5;
		}
		resetDrag();
		if (wasMoved) {
			answer(pos);
		} else if (retargeted) {
			const tick = tickFromX(event.clientX);
			if (tick !== pos) {
				pos = tick;
				answer(tick);
			}
		}
	}

	function beadCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const fallback = startPos;
		resetDrag();
		if (!busy) pos = fallback;
	}

	function wireDown(event: PointerEvent): void {
		if (done || busy) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if ((event.target as Element | null)?.closest?.('.dw-bead')) return;
		const tick = tickFromX(event.clientX);
		pos = tick;
		answer(tick);
	}

	function onWindowPointerMove(event: PointerEvent): void {
		beadMove(event);
	}
	function onWindowPointerUp(event: PointerEvent): void {
		beadUp(event);
	}
	function onWindowPointerCancel(event: PointerEvent): void {
		beadCancel(event);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) {
			clearTimers();
			resetDrag();
			iteration = key;
			resetAll();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = ITERATION_ORDER.indexOf(iteration);
		const next = ITERATION_ORDER[(index + delta + ITERATION_ORDER.length) % ITERATION_ORDER.length];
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
		resetAll();
	}
	onDestroy(() => {
		alive = false;
		clearTimers();
		resetDrag();
	});

	const statePanel = $derived.by(() => {
		const cur = current;
		const choice =
			feedback === 'wrong' && wrongValue !== null
				? active.choiceWrong(wrongValue)
				: feedback === 'correct' && picked !== null
					? active.choiceRight(picked)
					: '—';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${cur.shown} + ${cur.shown} = ?`,
			progressLabel: active.progressLabel,
			progress: done ? '—' : `${feedback === 'correct' && picked !== null ? 1 : 0} / 1`,
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Double it redesign round 2 (bead-wire iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Double it — bead-wire iterations</h1>
		<p>
			Learning goal: <strong>{m.doublenum_desc()}</strong> The existing game is kind
			<code>choice</code> with native <code>numberCard</code>, prompt <code>doublenum_prompt</code>
			({m.doublenum_prompt()}) and hint <code>doublenum_hint</code>
			({m.doublenum_hint()}). Four demo boards mirror levels 1, 4, 7 and 10 — Board 1 Level 1 /
			apple / 2 → 4 [options 4, 3]; Board 2 Level 4 / banana / 4 → 8 [6, 8, 9]; Board 3 Level 7 /
			lemon / 6 → 12 [10, 12, 14, 16]; Board 4 Level 10 / watermelon / 9 → 18 [14, 16, 18, 20, 12].
			Round 1 prototyped three mechanics; the pick is
			<strong>C Bunny's bead-wire double</strong>. Round 2 keeps that chosen mechanic — a wooden
			0–20 number wire (21 tick stops, clear labels at 0, 2, 4 … 20) with a big honey bead and a
			chunky handle: slide the bead along the wire (nearest-tick snapping as it moves, release
			auto-checks) or tap anywhere on the wire to jump the bead to the nearest tick — and tries
			<strong>3 interaction + sticker/UI iterations</strong> over the same boards.
			<strong>A Sunny garden bead-wire</strong>
			— the refined chosen mechanic on a sunny garden stage (sky, pulsing sun with rays, 2 drifting clouds,
			hills, grass, wooden fence, flowers, butterflies): the bead starts at 0; the right tick turns the
			bead green, two leaf plates pop green rims with two equal groups of fruit stickers (45 ms stagger),
			a honey ribbon <code>shown + shown = answer</code> appears, 6 sparks fly and the shared bunny
			<code>face.happy</code>
			hops near the wire end; a wrong tick wobbles the bead coral and springs it back to 0 after the 900
			ms lock.
			<strong>B Twilight lantern bead-wire</strong>
			— the same wire at dusk (deep indigo-violet garden, 10 twinkling stars, glowing crescent moon, hills,
			21 little lanterns on the tick marks, fireflies, nightcap on Bunny): a glowing honey moon-bead leaves
			a faint glow trail while dragged; the right tick glows the bead and landing lantern green, two equal
			fruit groups pop on dark leaf plates, ribbon + 6 sparks + bunny hop; wrong → coral wobble, lock,
			spring back to 0.
			<strong>C Bunny's hop-wire picnic</strong>
			— a sunny picnic blanket stage (sky, sun, clouds, hills, gingham blanket, hamper, flowers, butterflies)
			where the bead starts on <code>shown</code> behind a little start flag: the helper says “Start
			on 4. Slide the bead 4 more to double it!”, the child slides the bead forward by the same
			number (or taps the wire, left of start allowed and counted wrong) to the double; a honey jump
			arc <code>+shown</code> draws from the start tick to the landing tick, the two equal fruit
			groups pop with <code>Start 4</code> / <code>+4</code> tags and ribbon
			<code>4 + 4 = 8</code>; wrong → wobble + 900 ms lock, spring back to <code>shown</code>. In
			all three: 3 honey pips, <code>correctTap</code> “Yes!” + 6 sparks + 1040 ms hold then filled
			pip + advance; wrong shows <code>tryAgain</code> “Try again!” with a 900 ms lock (drag and
			wire taps ignored, misses counted, no fail state); done shows <code>Confetti</code> + apple
			&amp; watermelon win art + 3 stars + Play again. Shared realistic art only: the 10 approved
			<code>fruit.*</code>
			stickers via <code>FruitArt</code> and the shared bunny
			<code>face.happy</code> — no new art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Double it round 2 bead-wire iterations">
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
			{#if done}
				<div class="proto-done">
					<Confetti />
					<div class="proto-win-art" aria-hidden="true">
						<span class="proto-win-cue"><FruitArt fruit="apple" /></span>
						<span class="proto-win-cue"><FruitArt fruit="watermelon" /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="proto-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={resetActive}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.doublenum_name()}</h2>
				<p class="proto-prompt">{m.doublenum_prompt()}</p>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="proto-hint">{m.doublenum_hint()}</p>
				<p class="dw-helper" class:good={solved}>{helper}</p>
				<div class="dw-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="dw-pip" class:full={filled}></span>
					{/each}
				</div>

				<div
					class="dw-stage"
					class:v-a={iteration === 'A'}
					class:v-b={iteration === 'B'}
					class:v-c={iteration === 'C'}
					class:good={solved}
					class:wrong={feedback === 'wrong'}
					data-variant={iteration}
					data-board={board + 1}
					data-feedback={feedback ?? ''}
					data-bead={pos}
					data-start={roundStart}
					data-target={current.answer}
				>
					{#if iteration === 'A'}
						<span class="dw-sun" aria-hidden="true"><i class="dw-sun-rays"></i></span>
						<span class="dw-cloud c1" aria-hidden="true"></span>
						<span class="dw-cloud c2" aria-hidden="true"></span>
						<span class="dw-hill back" aria-hidden="true"></span>
						<span class="dw-hill front" aria-hidden="true"></span>
						<span class="dw-fence" aria-hidden="true"></span>
						<span class="dw-grass" aria-hidden="true"></span>
						{#each FLOWERS as f (f)}
							<i class={`dw-flower f${f}`} aria-hidden="true"></i>
						{/each}
						<span class="dw-butterfly b1" aria-hidden="true"></span>
						<span class="dw-butterfly b2" aria-hidden="true"></span>
					{:else if iteration === 'B'}
						{#each STARS as star, index (index)}
							<i
								class="dw-star"
								style={`left:${star.x}%; top:${star.y}%; --sd:${star.d}ms; --ss:${star.s}rem;`}
								aria-hidden="true"
							></i>
						{/each}
						<span class="dw-moon" aria-hidden="true"></span>
						<span class="dw-hill back" aria-hidden="true"></span>
						<span class="dw-hill front" aria-hidden="true"></span>
						<span class="dw-grass" aria-hidden="true"></span>
						{#each [1, 2, 3, 4] as bush (bush)}
							<i class={`dw-bush f${bush}`} aria-hidden="true"></i>
						{/each}
						{#each FIREFLIES as fly, index (index)}
							<i
								class="dw-firefly"
								style={`left:${fly.x}%; top:${fly.y}%; --fd:${fly.d}ms;`}
								aria-hidden="true"
							></i>
						{/each}
					{:else}
						<span class="dw-sun" aria-hidden="true"><i class="dw-sun-rays"></i></span>
						<span class="dw-cloud c1" aria-hidden="true"></span>
						<span class="dw-cloud c2" aria-hidden="true"></span>
						<span class="dw-hill back" aria-hidden="true"></span>
						<span class="dw-hill front" aria-hidden="true"></span>
						<span class="dw-grass" aria-hidden="true"></span>
						<span class="dw-blanket" aria-hidden="true"></span>
						<span class="dw-hamper" aria-hidden="true"></span>
						{#each FLOWERS as f (f)}
							<i class={`dw-flower f${f}`} aria-hidden="true"></i>
						{/each}
						<span class="dw-butterfly b1" aria-hidden="true"></span>
						<span class="dw-butterfly b2" aria-hidden="true"></span>
					{/if}

					<div class="dw-card" role="group" aria-label={m.doublenum_prompt()}>
						<div class="dw-card-head">
							<strong class="dw-card-num">{current.shown}</strong>
							<span class="dw-card-prompt">{m.doublenum_prompt()}</span>
						</div>
						<span class="dw-card-fruits" aria-hidden="true">
							{#each range(current.shown) as i (i)}
								<span class="dw-card-fruit" style={`--d:${i * FRUIT_STAGGER}ms`}>
									<FruitArt fruit={current.fruit} {i} />
								</span>
							{/each}
						</span>
					</div>

					<div class="dw-play">
						<div class="dw-bunny" class:hop={solved} aria-hidden="true">
							<span class="dw-bunny-face"><BunnyFace emotion="happy" /></span>
							{#if iteration === 'B'}
								<span class="dw-nightcap"></span>
							{/if}
						</div>
						<div
							class="dw-wire"
							bind:this={wireEl}
							role="group"
							aria-label="Bead wire from 0 to 20"
							data-value={pos}
							onpointerdown={wireDown}
						>
							<div class="dw-track">
								{#if iteration === 'B'}
									<span
										class="dw-trail"
										class:on={dragging && pos !== roundStart}
										style={`left:${(Math.min(roundStart, pos) / WIRE_MAX) * 100}%; width:${(Math.abs(pos - roundStart) / WIRE_MAX) * 100}%;`}
										aria-hidden="true"
									></span>
								{/if}
								<span class="dw-rail" aria-hidden="true"></span>
								{#if iteration === 'C'}
									<span
										class="dw-start-flag"
										style={`left:${(roundStart / WIRE_MAX) * 100}%`}
										aria-hidden="true"
									></span>
								{/if}
								{#if iteration === 'C' && solved}
									<svg
										class="dw-hop-arc"
										viewBox="0 0 1000 100"
										preserveAspectRatio="none"
										aria-hidden="true"
									>
										<path
											pathLength="100"
											d={`M ${(roundStart / WIRE_MAX) * 1000} 100 Q ${((roundStart + pos) / 2 / WIRE_MAX) * 1000} -38 ${(pos / WIRE_MAX) * 1000} 100`}
										/>
									</svg>
									<span
										class="dw-arc-label"
										style={`left:${((roundStart + pos) / 2 / WIRE_MAX) * 100}%`}
										aria-hidden="true"
									>
										+{current.shown}
									</span>
								{/if}
								<div class="dw-ticks" aria-hidden="true">
									{#each WIRE_TICKS as tick (tick)}
										<span
											class="dw-tick"
											class:major={tick % 2 === 0}
											class:end={tick === 0 || tick === WIRE_MAX}
											class:start={tick === roundStart}
											class:wrong={feedback === 'wrong' && wrongValue === tick}
											class:good={solved && picked === tick}
											data-value={tick}
											style={`left:${(tick / WIRE_MAX) * 100}%; --ld:${(tick % 5) * 170}ms;`}
										>
											{#if iteration === 'B'}
												<i class="dw-lantern"></i>
											{/if}
											<i class="dw-tick-mark"></i>
											{#if tick % 2 === 0}
												<span class="dw-tick-label" class:end={tick === 0 || tick === WIRE_MAX}>
													{tick}
												</span>
											{/if}
										</span>
									{/each}
								</div>
								<button
									class="dw-bead"
									class:good={solved}
									class:spin={solved}
									class:wrong={feedback === 'wrong'}
									class:dragging
									class:springing
									style={`left:${(pos / WIRE_MAX) * 100}%`}
									type="button"
									disabled={busy}
									aria-label={`Honey bead at ${pos}`}
									bind:this={beadEl}
									onpointerdown={beadDown}
								>
									<span class="dw-bead-glow" aria-hidden="true"></span>
									<span class="dw-bead-handle" aria-hidden="true"></span>
									<span class="dw-bead-num">{pos}</span>
								</button>
								{#if solved}
									<span
										class="dw-burst"
										style={`left:${(pos / WIRE_MAX) * 100}%`}
										aria-hidden="true"
									>
										{#each SPARKS as spark, index (index)}
											<i
												class="dw-spark"
												style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
											></i>
										{/each}
									</span>
								{/if}
							</div>
						</div>
					</div>

					{#if solved}
						<div class="dw-groups">
							{#each [0, 1] as group (group)}
								<span class="dw-group" class:right={group === 1} data-group={group}>
									{#if iteration === 'C'}
										<span class="dw-group-tag">
											{group === 0 ? `Start ${current.shown}` : `+${current.shown}`}
										</span>
									{/if}
									{#each range(current.shown) as i (i)}
										<span class="dw-fruit" style={`--d:${i * FRUIT_STAGGER}ms`}>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</span>
							{/each}
						</div>
						<span class="dw-ribbon">
							{current.shown} + {current.shown} = {current.answer}
						</span>
					{/if}
				</div>

				<p
					class="feedback dw-feedback"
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

	<section class="proto-tray" aria-label="Fruits in Double it">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new art keys or messages in
				round 2) plus the shared realistic bunny <code>face.happy</code> sticker in A, B and C —
				legacy <code>FruitArt</code> SVG stays as fallback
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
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
		margin: 0.25rem 0 0.15rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-prompt {
		margin: 0 auto 0.15rem;
		text-align: center;
		font-size: 1.05rem;
		font-weight: 800;
		color: #8f5a1e;
	}

	.proto-sub {
		margin: 0 auto 0.25rem;
		max-width: 38rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.4;
	}

	.proto-hint {
		margin: 0.4rem auto 0.4rem;
		max-width: 34rem;
		text-align: center;
		color: #7a6a5a;
		font-size: 0.78rem;
		font-weight: 600;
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
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.proto-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.proto-win-cue :global(svg) {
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
		font-size: 1.15rem;
		line-height: 1;
	}

	.proto-win-stars span:nth-child(2) {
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

	/* ── Shared helper, pips, sparks ───────────────────────────────────────── */
	.dw-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.35rem auto 0.42rem;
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
			background 140ms ease,
			border-color 140ms ease,
			color 140ms ease;
	}

	.dw-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.dw-pips {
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

	.dw-pip {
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

	.dw-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.dw-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.dw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: dw-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.dw-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.dw-spark:nth-child(3n) {
		background: #7fc4f0;
		box-shadow: 0 0 0 2px #dff1fd;
	}

	/* ── Stage ─────────────────────────────────────────────────────────────── */
	.dw-stage {
		position: relative;
		overflow: clip;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		min-height: 27rem;
		padding: 1.05rem 0.75rem 1rem;
		border-radius: 1.25rem;
		border: 1.5px solid #cfe3c4;
		box-sizing: border-box;
		background:
			radial-gradient(circle at 88% 9%, rgba(255, 245, 200, 0.85), transparent 20%),
			linear-gradient(180deg, #9fd8ff 0%, #d9f1ff 34%, #e9f8dc 45%, #cdeaa9 46%, #b6e08c 100%);
		box-shadow: inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.14);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.dw-stage.good {
		border-color: #6fbf73;
		box-shadow:
			inset 0 0 0 2px rgba(111, 191, 115, 0.4),
			inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.12);
	}

	.dw-stage.wrong {
		border-color: #e4574f;
		box-shadow:
			inset 0 0 0 2px rgba(228, 87, 79, 0.3),
			inset 0 0.2rem 0.9rem rgba(70, 100, 50, 0.12);
	}

	.dw-stage.v-b {
		border-color: #4c4494;
		background:
			radial-gradient(circle at 86% 10%, rgba(255, 226, 150, 0.24), transparent 24%),
			linear-gradient(180deg, #15163d 0%, #262158 34%, #3c2d70 54%, #1f2750 55%, #141b3e 100%);
		box-shadow: inset 0 0.2rem 1.1rem rgba(5, 5, 25, 0.45);
	}

	.dw-stage.v-b.good {
		border-color: #8ee27f;
		box-shadow:
			inset 0 0 0 2px rgba(142, 226, 127, 0.4),
			inset 0 0.2rem 1.1rem rgba(5, 5, 25, 0.4);
	}

	.dw-stage.v-b.wrong {
		border-color: #f28a7a;
		box-shadow:
			inset 0 0 0 2px rgba(242, 138, 122, 0.36),
			inset 0 0.2rem 1.1rem rgba(5, 5, 25, 0.4);
	}

	/* ── Sunny scenics (A, C) ──────────────────────────────────────────────── */
	.dw-sun {
		position: absolute;
		right: 1.35rem;
		top: 0.95rem;
		z-index: 1;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd34d 62%, #f5a623);
		box-shadow:
			0 0 0 0.42rem rgba(255, 221, 110, 0.32),
			0 0 1.3rem rgba(255, 200, 70, 0.75);
		animation: dw-sun-pulse 2.6s ease-in-out infinite alternate;
	}

	.dw-sun-rays {
		position: absolute;
		inset: -0.62rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 196, 64, 0.9) 0 5deg,
			transparent 5deg 24deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 60%, #000 63% 100%);
		mask: radial-gradient(circle, transparent 0 60%, #000 63% 100%);
		animation: dw-sun-spin 22s linear infinite;
	}

	.dw-cloud {
		position: absolute;
		z-index: 1;
		width: 3.3rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.05rem -0.42rem 0 -0.1rem #ffffff,
			-0.85rem -0.28rem 0 -0.18rem #ffffff;
		animation: dw-cloud-drift 7s ease-in-out infinite alternate;
	}

	.dw-cloud.c1 {
		left: 7%;
		top: 1rem;
	}

	.dw-cloud.c2 {
		right: 24%;
		top: 1.65rem;
		width: 2.7rem;
		height: 0.9rem;
		opacity: 0.82;
		animation-delay: -3.2s;
	}

	.dw-hill {
		position: absolute;
		z-index: 0;
		border-radius: 50%;
		pointer-events: none;
	}

	.dw-hill.back {
		left: -14%;
		right: 24%;
		bottom: 18%;
		height: 46%;
		background: #a9d98b;
		opacity: 0.9;
	}

	.dw-hill.front {
		right: -18%;
		left: 32%;
		bottom: 10%;
		height: 42%;
		background: #93cd78;
		opacity: 0.92;
	}

	.dw-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 34%;
		z-index: 0;
		border-radius: 50% 50% 0 0 / 14% 14% 0 0;
		background: linear-gradient(#a5d874, #7dbb55);
		pointer-events: none;
	}

	.dw-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 45%;
		height: 1.55rem;
		z-index: 1;
		opacity: 0.95;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			#fbf0dd 0 0.34rem,
			rgba(214, 178, 132, 0.55) 0.34rem 0.4rem,
			transparent 0.4rem 1.15rem
		);
	}

	.dw-fence::before,
	.dw-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.2rem;
		border-radius: 999px;
		background: #f8e9d2;
		box-shadow: 0 1px 0 rgba(150, 100, 50, 0.25);
	}

	.dw-fence::before {
		top: 0.28rem;
	}

	.dw-fence::after {
		top: 0.86rem;
	}

	.dw-flower {
		position: absolute;
		z-index: 2;
		width: 0.82rem;
		height: 0.82rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 26%, #fffdf7 28% 58%, #f4a3a3 60% 100%);
		box-shadow: 0 0 0 1px rgba(180, 110, 120, 0.25);
		transform-origin: 50% 100%;
		animation: dw-flower-sway 2.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.dw-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 92%;
		width: 2px;
		height: 0.62rem;
		border-radius: 2px;
		background: #4c8a4e;
		transform: translateX(-50%);
		z-index: -1;
	}

	.dw-flower.f1 {
		left: 4%;
		bottom: 3.4rem;
	}

	.dw-flower.f2 {
		left: 13%;
		bottom: 4.1rem;
		animation-delay: -0.8s;
	}

	.dw-flower.f3 {
		right: 5%;
		bottom: 3.6rem;
		animation-delay: -1.4s;
	}

	.dw-flower.f4 {
		right: 15%;
		bottom: 4.6rem;
		animation-delay: -0.4s;
	}

	.dw-flower.f5 {
		left: 30%;
		bottom: 2.3rem;
		animation-delay: -1.9s;
	}

	.dw-flower.f6 {
		right: 31%;
		bottom: 2.2rem;
		animation-delay: -1.1s;
	}

	.dw-butterfly {
		position: absolute;
		z-index: 2;
		width: 1.05rem;
		height: 0.85rem;
		animation: dw-butterfly-flit 5.5s ease-in-out infinite;
		pointer-events: none;
	}

	.dw-butterfly.b1 {
		left: 9%;
		top: 4.9rem;
	}

	.dw-butterfly.b2 {
		right: 11%;
		top: 5.6rem;
		animation-delay: -2.4s;
	}

	.dw-butterfly::before,
	.dw-butterfly::after {
		content: '';
		position: absolute;
		top: 0.05rem;
		width: 0.56rem;
		height: 0.66rem;
		border-radius: 62% 62% 48% 48%;
		border: 1.5px solid #c98213;
		background: linear-gradient(135deg, #ffe08a, #f5a623);
	}

	.dw-butterfly::before {
		left: -0.04rem;
		transform-origin: 100% 50%;
		animation: dw-wing-flap-l 0.42s ease-in-out infinite alternate;
	}

	.dw-butterfly::after {
		right: -0.04rem;
		border-color: #d45a7a;
		background: linear-gradient(225deg, #ffb3c2, #f2789a);
		transform-origin: 0 50%;
		animation: dw-wing-flap-r 0.42s ease-in-out infinite alternate;
	}

	/* ── Twilight scenics (B) ──────────────────────────────────────────────── */
	.dw-star {
		position: absolute;
		z-index: 1;
		width: var(--ss, 0.42rem);
		height: var(--ss, 0.42rem);
		border-radius: 50%;
		background: #fffbe6;
		box-shadow: 0 0 0.4rem rgba(255, 246, 200, 0.9);
		animation: dw-twinkle 1.9s ease-in-out infinite alternate;
		animation-delay: var(--sd, 0ms);
		pointer-events: none;
	}

	.dw-moon {
		position: absolute;
		right: 1.5rem;
		top: 0.9rem;
		z-index: 1;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fffbe6, #ffe08a 68%, #f2c357);
		-webkit-mask: radial-gradient(circle at 72% 27%, transparent 0 55%, #000 58%);
		mask: radial-gradient(circle at 72% 27%, transparent 0 55%, #000 58%);
		filter: drop-shadow(0 0 0.5rem rgba(255, 224, 138, 0.85));
		animation: dw-moon-glow 2.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.dw-stage.v-b .dw-hill.back {
		background: #2f2a66;
		opacity: 0.95;
	}

	.dw-stage.v-b .dw-hill.front {
		background: #232154;
	}

	.dw-stage.v-b .dw-grass {
		background: linear-gradient(#253461, #182348);
	}

	.dw-bush {
		position: absolute;
		z-index: 1;
		bottom: 2.2rem;
		width: 2.6rem;
		height: 1.7rem;
		border-radius: 50% 50% 40% 40%;
		background: radial-gradient(circle at 40% 30%, #2d4a6a, #1a2d4c);
		opacity: 0.9;
		pointer-events: none;
	}

	.dw-bush.f1 {
		left: 2%;
	}

	.dw-bush.f2 {
		right: 3%;
		width: 3.1rem;
		height: 2rem;
	}

	.dw-bush.f3 {
		left: 24%;
		width: 1.8rem;
		height: 1.15rem;
		bottom: 2.4rem;
		opacity: 0.7;
	}

	.dw-bush.f4 {
		right: 25%;
		width: 1.9rem;
		height: 1.2rem;
		bottom: 2.5rem;
		opacity: 0.7;
	}

	.dw-firefly {
		position: absolute;
		z-index: 2;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow:
			0 0 0.32rem 0.12rem rgba(255, 238, 140, 0.85),
			0 0 0.9rem 0.2rem rgba(220, 255, 150, 0.4);
		animation: dw-firefly-float 4.2s ease-in-out infinite alternate;
		animation-delay: var(--fd, 0ms);
		pointer-events: none;
	}

	/* ── Picnic scenics (C) ────────────────────────────────────────────────── */
	.dw-blanket {
		position: absolute;
		left: 3.5%;
		right: 3.5%;
		top: 7.5rem;
		bottom: 0.55rem;
		z-index: 0;
		border-radius: 1.35rem;
		border: 2.5px solid #f0b3a4;
		background-color: #fff5e6;
		background-image:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.26) 0 0.8rem, transparent 0.8rem 1.6rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.26) 0 0.8rem, transparent 0.8rem 1.6rem);
		box-shadow:
			inset 0 0 0 0.32rem rgba(255, 255, 255, 0.4),
			0 0.25rem 0.5rem rgba(90, 50, 30, 0.12);
		transform: rotate(-0.5deg);
		pointer-events: none;
	}

	.dw-hamper {
		position: absolute;
		left: 1.1rem;
		bottom: 0.75rem;
		z-index: 1;
		width: 3.6rem;
		height: 2.35rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		border: 2.5px solid #8f5a1e;
		background:
			repeating-linear-gradient(45deg, rgba(143, 90, 30, 0.4) 0 3px, transparent 3px 7px),
			linear-gradient(#d9a45c, #c98a45);
		box-shadow: 0 0.2rem 0 #7a4a18;
		pointer-events: none;
	}

	.dw-hamper::before {
		content: '';
		position: absolute;
		left: -0.24rem;
		right: -0.24rem;
		top: -0.5rem;
		height: 0.62rem;
		border-radius: 0.3rem;
		border: 2.5px solid #8f5a1e;
		background: #e2b27a;
	}

	.dw-hamper::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.5rem;
		width: 1.9rem;
		height: 1.2rem;
		border: 3px solid #8f5a1e;
		border-bottom: none;
		border-radius: 1rem 1rem 0 0;
		background: transparent;
		transform: translateX(-50%);
	}

	/* ── Prompt card ───────────────────────────────────────────────────────── */
	.dw-card {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.42rem;
		max-width: calc(100% - 0.5rem);
		margin-top: 2.35rem;
		padding: 0.62rem 1.05rem 0.72rem;
		border-radius: 1.1rem;
		border: 2.5px solid #f0c98a;
		background: #fffdf7;
		box-shadow:
			0 0.35rem 0 #d9a45c,
			0 0.5rem 0.9rem rgba(90, 55, 20, 0.16);
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.dw-stage.v-b .dw-card {
		border-color: #8d7de0;
		background: linear-gradient(#332e72, #262253);
		box-shadow:
			0 0.35rem 0 #17153c,
			0 0.5rem 1rem rgba(0, 0, 0, 0.35),
			0 0 1.1rem rgba(160, 140, 255, 0.25);
	}

	.dw-card-head {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.dw-card-num {
		display: grid;
		place-items: center;
		min-width: 2.5rem;
		height: 2.4rem;
		padding: 0 0.55rem;
		border-radius: 999px;
		border: 2.5px solid #fff7e6;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.16rem 0 #c98213;
	}

	.dw-stage.v-b .dw-card-num {
		box-shadow:
			0 0.16rem 0 #c98213,
			0 0 0.8rem rgba(255, 214, 110, 0.55);
	}

	.dw-card-prompt {
		font-size: 0.9rem;
		font-weight: 800;
		color: #7a4a12;
	}

	.dw-stage.v-b .dw-card-prompt {
		color: #ffe6a8;
	}

	.dw-card-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.2rem;
		max-width: 13rem;
	}

	.dw-card-fruit {
		display: block;
		width: 1.75rem;
		height: 1.75rem;
	}

	.dw-card-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── Play row: bunny + wire ────────────────────────────────────────────── */
	.dw-play {
		position: relative;
		z-index: 4;
		width: 100%;
		margin-top: 0.45rem;
		padding-top: 3.35rem;
		box-sizing: border-box;
	}

	.dw-bunny {
		position: absolute;
		right: 0.45rem;
		top: 0.05rem;
		z-index: 5;
		width: 3.2rem;
		height: 3.2rem;
	}

	.dw-bunny.hop {
		animation: dw-bunny-hop 680ms ease;
	}

	.dw-bunny-face {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0.2rem 0.2rem rgba(70, 50, 30, 0.25));
	}

	.dw-bunny-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-nightcap {
		position: absolute;
		left: 48%;
		top: -0.34rem;
		z-index: 2;
		width: 1.15rem;
		height: 1rem;
		transform: translateX(-50%) rotate(-18deg);
		clip-path: polygon(0 100%, 55% 0, 100% 100%);
		background: repeating-linear-gradient(135deg, #8a78ec 0 0.26rem, #5a49c4 0.26rem 0.52rem);
		filter: drop-shadow(0 1px 1px rgba(10, 10, 40, 0.5));
		pointer-events: none;
	}

	.dw-nightcap::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.06rem;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #fff3c4;
		transform: translateX(-50%);
		box-shadow: 0 0 0.35rem rgba(255, 243, 196, 0.8);
	}

	.dw-wire {
		--dw-pad: 26px;
		--dw-rail-top: 44%;
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		width: 100%;
		height: 6.2rem;
		padding: 0 var(--dw-pad);
		box-sizing: border-box;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-track {
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
		height: 100%;
	}

	.dw-rail {
		position: absolute;
		left: -0.15rem;
		right: -0.15rem;
		top: var(--dw-rail-top);
		height: 0.66rem;
		transform: translateY(-50%);
		border-radius: 999px;
		border: 2px solid #8f5a1e;
		background: linear-gradient(#f0c27b, #d29a52 55%, #b07a3a);
		box-shadow:
			0 0.18rem 0.3rem rgba(80, 50, 20, 0.25),
			inset 0 0.12rem 0 rgba(255, 240, 200, 0.55);
		pointer-events: none;
	}

	.dw-stage.v-b .dw-rail {
		border-color: #9a8ae0;
		background:
			repeating-linear-gradient(45deg, rgba(190, 170, 255, 0.55) 0 2px, transparent 2px 7px),
			repeating-linear-gradient(-45deg, rgba(190, 170, 255, 0.55) 0 2px, transparent 2px 7px),
			linear-gradient(#463c8a, #2a2560);
		box-shadow:
			0 0.18rem 0.3rem rgba(5, 5, 25, 0.45),
			0 0 0.7rem rgba(140, 120, 240, 0.35);
	}

	.dw-trail {
		position: absolute;
		top: var(--dw-rail-top);
		z-index: 1;
		height: 0.72rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 224, 138, 0.05), rgba(255, 224, 138, 0.62));
		filter: blur(3px);
		opacity: 0;
		transition: opacity 140ms ease;
		pointer-events: none;
	}

	.dw-trail.on {
		opacity: 1;
	}

	.dw-start-flag {
		position: absolute;
		top: 0.15rem;
		z-index: 3;
		width: 0;
		height: calc(var(--dw-rail-top) - 0.15rem);
		pointer-events: none;
	}

	.dw-start-flag::before {
		content: '';
		position: absolute;
		left: -1.5px;
		bottom: 0;
		width: 3px;
		height: 100%;
		border-radius: 2px;
		background: #8f5a1e;
	}

	.dw-start-flag::after {
		content: '';
		position: absolute;
		left: 1.5px;
		top: 0;
		width: 1.2rem;
		height: 0.72rem;
		background: linear-gradient(#ff9a6b, #e4574f);
		clip-path: polygon(0 0, 100% 50%, 0 100%);
		transform-origin: 0 50%;
		filter: drop-shadow(0 1px 1px rgba(90, 40, 20, 0.35));
		animation: dw-flag-wave 1.3s ease-in-out infinite alternate;
	}

	.dw-hop-arc {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 5;
		width: 100%;
		height: var(--dw-rail-top);
		overflow: visible;
		pointer-events: none;
	}

	.dw-hop-arc path {
		fill: none;
		stroke: #f5a623;
		stroke-width: 5;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
		stroke-dasharray: 100;
		stroke-dashoffset: 0;
		filter: drop-shadow(0 2px 2px rgba(120, 70, 10, 0.35));
		animation: dw-arc-draw 580ms ease-out backwards;
	}

	.dw-arc-label {
		position: absolute;
		top: 12%;
		z-index: 6;
		transform: translate(-50%, -110%);
		padding: 0.02rem 0.44rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 0.74rem;
		font-weight: 900;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 #c98213;
		pointer-events: none;
		animation: dw-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
	}

	.dw-ticks {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.dw-tick {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
	}

	.dw-tick-mark {
		position: absolute;
		left: -1px;
		top: var(--dw-rail-top);
		width: 2px;
		height: 0.72rem;
		transform: translateY(-50%);
		border-radius: 2px;
		background: #7a4a12;
		opacity: 0.6;
	}

	.dw-tick.major .dw-tick-mark {
		left: -1.5px;
		width: 3px;
		height: 1rem;
		background: #6b3f0e;
		opacity: 0.9;
	}

	.dw-tick.end .dw-tick-mark {
		height: 1.28rem;
		background: #4f2e08;
		opacity: 1;
	}

	.dw-tick-label {
		position: absolute;
		left: 0;
		top: calc(var(--dw-rail-top) + 1.72rem);
		transform: translateX(-50%);
		color: #5a3a22;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1;
		white-space: nowrap;
	}

	.dw-tick-label.end {
		color: #4a2c2a;
		font-size: 0.84rem;
		font-weight: 900;
	}

	.dw-stage.v-b .dw-tick-mark {
		background: #8f80d8;
		opacity: 0.7;
	}

	.dw-stage.v-b .dw-tick.major .dw-tick-mark {
		background: #b7a9ff;
	}

	.dw-stage.v-b .dw-tick-label,
	.dw-stage.v-b .dw-tick-label.end {
		color: #f3e6c8;
	}

	.dw-tick.wrong .dw-tick-mark {
		background: #e4574f;
		opacity: 1;
	}

	.dw-tick.wrong .dw-tick-label {
		color: #c0392b;
	}

	.dw-tick.good .dw-tick-mark {
		background: #3d7a3f;
		opacity: 1;
	}

	.dw-tick.good .dw-tick-label {
		color: #2d6b32;
	}

	.dw-stage.v-b .dw-tick.wrong .dw-tick-mark {
		background: #f28a7a;
	}

	.dw-stage.v-b .dw-tick.wrong .dw-tick-label {
		color: #ffb3a8;
	}

	.dw-stage.v-b .dw-tick.good .dw-tick-mark {
		background: #8ee27f;
	}

	.dw-stage.v-b .dw-tick.good .dw-tick-label {
		color: #a9f5a0;
	}

	.dw-lantern {
		position: absolute;
		left: 0;
		top: var(--dw-rail-top);
		z-index: 1;
		width: 0.4rem;
		height: 0.56rem;
		transform: translate(-50%, -146%);
		border-radius: 0.2rem 0.2rem 0.24rem 0.24rem;
		border: 1.5px solid #7a4a12;
		background: radial-gradient(circle at 50% 45%, #fff7d0 0 30%, #ffc94d 62%, #e08a1f 100%);
		box-shadow: 0 0 0.5rem rgba(255, 201, 77, 0.75);
		animation: dw-lantern-flicker 1.6s ease-in-out infinite alternate;
		animation-delay: var(--ld, 0ms);
	}

	.dw-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.24rem;
		width: 0.32rem;
		height: 0.2rem;
		transform: translateX(-50%);
		border-radius: 2px 2px 0 0;
		background: #c98213;
	}

	.dw-tick.major .dw-lantern {
		width: 0.54rem;
		height: 0.76rem;
		transform: translate(-50%, -150%);
	}

	.dw-tick.good .dw-lantern {
		border-color: #2f6f33;
		background: radial-gradient(circle at 50% 45%, #eaffe2 0 30%, #8ee27f 62%, #3d8a45 100%);
		box-shadow: 0 0 0.75rem rgba(142, 226, 127, 0.95);
	}

	.dw-tick.wrong .dw-lantern {
		border-color: #8f2f28;
		background: radial-gradient(circle at 50% 45%, #ffe5e0 0 30%, #f28a7a 62%, #c0392b 100%);
		box-shadow: 0 0 0.65rem rgba(242, 138, 122, 0.9);
	}

	/* ── The honey bead ────────────────────────────────────────────────────── */
	.dw-bead {
		position: absolute;
		top: var(--dw-rail-top);
		z-index: 6;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #c98213;
		background: radial-gradient(
			circle at 34% 28%,
			#ffe9a8 0 18%,
			#ffc94d 32%,
			#f5a623 70%,
			#d98a1f 100%
		);
		color: #6b3c08;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0.28rem 0 #b37412,
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.3);
		transform: translate(-50%, -50%);
		transition:
			left 200ms cubic-bezier(0.34, 1.3, 0.5, 1),
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-bead-glow {
		display: none;
		position: absolute;
		inset: -0.95rem;
		z-index: -1;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 224, 138, 0.6) 0%, rgba(255, 224, 138, 0) 68%);
		pointer-events: none;
	}

	.dw-stage.v-b .dw-bead-glow {
		display: block;
		animation: dw-bead-breathe 1.9s ease-in-out infinite alternate;
	}

	.dw-bead-handle {
		position: absolute;
		inset: -0.32rem;
		border-radius: 50%;
		border: 2.5px dashed rgba(255, 246, 214, 0.9);
		pointer-events: none;
		box-sizing: border-box;
	}

	.dw-stage.v-b .dw-bead-handle {
		border-color: rgba(255, 238, 180, 0.72);
	}

	.dw-bead-num {
		position: relative;
		z-index: 1;
		pointer-events: none;
		text-shadow: 0 1px 0 rgba(255, 250, 225, 0.7);
	}

	.dw-bead.dragging {
		cursor: grabbing;
		transition:
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.dw-bead:disabled {
		cursor: default;
	}

	.dw-bead.good {
		border-color: #33672f;
		background: radial-gradient(
			circle at 34% 28%,
			#d9f5cf 0 18%,
			#7ccf6e 36%,
			#4f9f4a 74%,
			#3d7a3f 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #33672f,
			0 0 0 0.32rem rgba(111, 191, 115, 0.35),
			0 0 1.1rem rgba(111, 191, 115, 0.75);
		animation: dw-bead-glow-pulse 560ms ease-in-out infinite alternate;
	}

	.dw-bead.spin {
		animation:
			dw-bead-spin 580ms cubic-bezier(0.3, 1.35, 0.5, 1),
			dw-bead-glow-pulse 560ms ease-in-out 620ms infinite alternate;
	}

	.dw-bead.wrong {
		border-color: #e4574f;
		background: radial-gradient(
			circle at 34% 28%,
			#ffd9d4 0 18%,
			#f28a7a 36%,
			#e4574f 72%,
			#b93a34 100%
		);
		color: #fffdf7;
		text-shadow: none;
		box-shadow:
			0 0.28rem 0 #b93a34,
			0 0 0 0.28rem rgba(228, 87, 79, 0.28);
		animation: dw-wobble 680ms ease;
	}

	.dw-bead.springing {
		transition:
			left 420ms cubic-bezier(0.34, 1.5, 0.64, 1),
			background 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
		animation: dw-bead-spring 420ms ease;
	}

	.dw-burst {
		position: absolute;
		top: var(--dw-rail-top);
		z-index: 7;
		width: 0;
		height: 0;
		pointer-events: none;
	}

	/* ── Equal fruit groups + ribbon ───────────────────────────────────────── */
	.dw-groups {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.65rem;
		width: 100%;
		margin-top: 0.45rem;
	}

	.dw-group {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: center;
		gap: 0.18rem;
		min-width: 4rem;
		max-width: 13rem;
		min-height: 3.15rem;
		padding: 0.5rem 0.6rem 0.45rem;
		border-radius: 1.1rem;
		border: 2.5px solid #6aa84f;
		background: linear-gradient(#eef8d8, #cfe9a4);
		box-shadow:
			0 0.24rem 0 #4c8a4e,
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.55);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.dw-group::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -2.5px;
		width: 1.5rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-radius: 0 0 999px 999px;
		background: #6aa84f;
		opacity: 0.65;
	}

	.dw-stage.good .dw-group {
		border-color: #3d7a3f;
		box-shadow:
			0 0.24rem 0 #2f6332,
			0 0 0.75rem rgba(111, 191, 115, 0.55),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.55);
	}

	.dw-stage.good .dw-group::before {
		background: #3d7a3f;
	}

	.dw-stage.v-b .dw-group {
		border-color: #7a8f6a;
		background: linear-gradient(#3d543e, #26382d);
		box-shadow:
			0 0.24rem 0 #142019,
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.08);
	}

	.dw-stage.v-b .dw-group::before {
		background: #7a8f6a;
	}

	.dw-stage.v-b.good .dw-group {
		border-color: #8ee27f;
		box-shadow:
			0 0.24rem 0 #2f6332,
			0 0 0.9rem rgba(142, 226, 127, 0.65),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.08);
	}

	.dw-stage.v-b.good .dw-group::before {
		background: #8ee27f;
	}

	.dw-stage.v-c .dw-group {
		padding-top: 0.68rem;
	}

	.dw-group-tag {
		position: absolute;
		top: -0.68rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.02rem 0.5rem;
		border-radius: 999px;
		border: 1.5px solid #e2c69b;
		background: #fffdf7;
		color: #7a4a12;
		font-size: 0.62rem;
		font-weight: 800;
		line-height: 1.35;
		white-space: nowrap;
		box-shadow: 0 0.1rem 0 rgba(160, 120, 70, 0.25);
	}

	.dw-fruit {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
		animation: dw-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards;
		animation-delay: var(--d, 0ms);
	}

	.dw-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-ribbon {
		position: relative;
		z-index: 4;
		margin-top: 0.55rem;
		padding: 0.26rem 0.95rem;
		border-radius: 999px;
		background: linear-gradient(#ffc94d, #f5a623);
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0.35rem 0.7rem rgba(160, 100, 20, 0.22);
		animation: dw-pop 520ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.dw-stage.v-b .dw-ribbon {
		box-shadow:
			0 0.2rem 0 #c98213,
			0 0 0.95rem rgba(255, 201, 77, 0.65);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes dw-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(1.1rem);
		}
	}

	@keyframes dw-sun-pulse {
		from {
			transform: scale(0.96);
			box-shadow:
				0 0 0 0.36rem rgba(255, 221, 110, 0.28),
				0 0 1.1rem rgba(255, 200, 70, 0.65);
		}
		to {
			transform: scale(1.05);
			box-shadow:
				0 0 0 0.55rem rgba(255, 221, 110, 0.4),
				0 0 1.55rem rgba(255, 200, 70, 0.85);
		}
	}

	@keyframes dw-sun-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes dw-flower-sway {
		from {
			transform: rotate(-7deg);
		}
		to {
			transform: rotate(7deg);
		}
	}

	@keyframes dw-butterfly-flit {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(0.55rem, -0.5rem) rotate(5deg);
		}
		50% {
			transform: translate(1.1rem, 0.1rem) rotate(-3deg);
		}
		75% {
			transform: translate(0.45rem, 0.45rem) rotate(6deg);
		}
	}

	@keyframes dw-wing-flap-l {
		from {
			transform: scaleX(1) rotate(0deg);
		}
		to {
			transform: scaleX(0.55) rotate(-12deg);
		}
	}

	@keyframes dw-wing-flap-r {
		from {
			transform: scaleX(1) rotate(0deg);
		}
		to {
			transform: scaleX(0.55) rotate(12deg);
		}
	}

	@keyframes dw-twinkle {
		from {
			opacity: 0.35;
			transform: scale(0.8);
		}
		to {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes dw-moon-glow {
		from {
			opacity: 0.86;
			filter: drop-shadow(0 0 0.35rem rgba(255, 224, 138, 0.65));
		}
		to {
			opacity: 1;
			filter: drop-shadow(0 0 0.75rem rgba(255, 224, 138, 0.95));
		}
	}

	@keyframes dw-firefly-float {
		0% {
			transform: translate(0, 0) scale(0.85);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.55rem, -0.7rem) scale(1.1);
			opacity: 1;
		}
		100% {
			transform: translate(-0.4rem, -1.2rem) scale(0.9);
			opacity: 0.5;
		}
	}

	@keyframes dw-lantern-flicker {
		from {
			filter: brightness(0.92);
			opacity: 0.86;
		}
		to {
			filter: brightness(1.14);
			opacity: 1;
		}
	}

	@keyframes dw-bead-breathe {
		from {
			opacity: 0.6;
			transform: scale(0.9);
		}
		to {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes dw-bead-glow-pulse {
		from {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.26rem rgba(111, 191, 115, 0.3),
				0 0 0.8rem rgba(111, 191, 115, 0.6);
		}
		to {
			box-shadow:
				0 0.28rem 0 #33672f,
				0 0 0 0.4rem rgba(111, 191, 115, 0.45),
				0 0 1.4rem rgba(111, 191, 115, 0.92);
		}
	}

	@keyframes dw-bead-spin {
		0% {
			transform: translate(-50%, -50%) rotate(0deg) scale(1.16);
		}
		60% {
			transform: translate(-50%, -50%) rotate(210deg) scale(1.08);
		}
		100% {
			transform: translate(-50%, -50%) rotate(360deg) scale(1);
		}
	}

	@keyframes dw-bead-spring {
		0% {
			transform: translate(-50%, -50%) scale(1.08, 0.9);
		}
		45% {
			transform: translate(-50%, -50%) scale(0.94, 1.07);
		}
		75% {
			transform: translate(-50%, -50%) scale(1.03, 0.97);
		}
		100% {
			transform: translate(-50%, -50%) scale(1, 1);
		}
	}

	@keyframes dw-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		30% {
			transform: translateY(-0.75rem) scale(1.07) rotate(-5deg);
		}
		60% {
			transform: translateY(-0.2rem) scale(0.97) rotate(3deg);
		}
	}

	@keyframes dw-flag-wave {
		from {
			transform: skewY(4deg) scaleX(0.92);
		}
		to {
			transform: skewY(-4deg) scaleX(1.04);
		}
	}

	@keyframes dw-arc-draw {
		from {
			stroke-dashoffset: 100;
		}
		to {
			stroke-dashoffset: 0;
		}
	}

	@keyframes dw-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(0deg);
		}
		20% {
			transform: translate(-50%, -50%) rotate(-12deg);
		}
		40% {
			transform: translate(-50%, -50%) rotate(10deg);
		}
		60% {
			transform: translate(-50%, -50%) rotate(-7deg);
		}
		80% {
			transform: translate(-50%, -50%) rotate(4deg);
		}
	}

	@keyframes dw-pop {
		0% {
			opacity: 0;
			transform: scale(0.35);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes dw-spark {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1);
		}
	}

	/* ── Floating prototype switcher (dev only) ────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.9rem;
		z-index: 50;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		max-width: calc(100vw - 1rem);
		padding: 0.32rem 0.42rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 1.5px solid rgba(255, 255, 255, 0.25);
		background: rgba(40, 28, 24, 0.86);
		color: #fff8ea;
		font-size: 0.82rem;
		box-shadow: 0 0.4rem 1rem rgba(30, 15, 10, 0.3);
		backdrop-filter: blur(6px);
	}

	.proto-switcher-label {
		flex: 1 1 auto;
		min-width: 10.5rem;
		padding: 0 0.25rem;
		text-align: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border-radius: 50%;
		border: 1.5px solid rgba(255, 255, 255, 0.35);
		background: rgba(255, 255, 255, 0.12);
		color: #fff8ea;
		font: inherit;
		font-size: 1.1rem;
		font-weight: 800;
		cursor: pointer;
		transition:
			background 140ms ease,
			transform 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: rgba(255, 255, 255, 0.24);
		transform: scale(1.06);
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
			gap: 0.45rem;
		}
		.proto-tab {
			min-height: 2.9rem;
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
		.proto-sub {
			font-size: 0.8rem;
		}
		.proto-banner p {
			font-size: 0.82rem;
		}
		.proto-switcher {
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 0;
			max-width: 11.5rem;
		}
		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 1.15rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}
		.dw-helper {
			font-size: 0.74rem;
			padding: 0.24rem 0.6rem;
		}

		.dw-stage {
			min-height: 26rem;
			padding: 0.9rem 0.4rem 0.85rem;
		}
		.dw-sun {
			right: 0.75rem;
			top: 0.6rem;
			width: 2.1rem;
			height: 2.1rem;
		}
		.dw-sun-rays {
			inset: -0.45rem;
		}
		.dw-moon {
			right: 0.75rem;
			top: 0.55rem;
			width: 2.45rem;
			height: 2.45rem;
		}
		.dw-cloud {
			width: 2.2rem;
			height: 0.78rem;
		}
		.dw-cloud.c1 {
			left: 7%;
			top: 0.6rem;
		}
		.dw-cloud.c2 {
			right: 27%;
			top: 1.15rem;
			width: 1.85rem;
			height: 0.64rem;
		}
		.dw-fence {
			height: 1rem;
			bottom: 49%;
		}
		.dw-fence::before {
			top: 0.16rem;
		}
		.dw-fence::after {
			top: 0.54rem;
		}
		.dw-fence::before,
		.dw-fence::after {
			height: 0.15rem;
		}
		.dw-flower {
			width: 0.62rem;
			height: 0.62rem;
		}
		.dw-flower::after {
			height: 0.42rem;
		}
		.dw-flower.f1 {
			left: 3%;
			bottom: 3rem;
		}
		.dw-flower.f2 {
			left: 12%;
			bottom: 3.7rem;
		}
		.dw-flower.f3 {
			right: 3%;
			bottom: 3.2rem;
		}
		.dw-flower.f4 {
			right: 12%;
			bottom: 4rem;
		}
		.dw-flower.f5 {
			left: 24%;
			bottom: 1.9rem;
		}
		.dw-flower.f6 {
			right: 25%;
			bottom: 1.8rem;
		}
		.dw-butterfly {
			width: 0.9rem;
			height: 0.72rem;
		}
		.dw-butterfly.b1 {
			left: 5%;
			top: 4.7rem;
		}
		.dw-butterfly.b2 {
			right: 6%;
			top: 5.2rem;
		}
		.dw-butterfly::before,
		.dw-butterfly::after {
			width: 0.48rem;
			height: 0.56rem;
		}
		.dw-bush {
			bottom: 1.8rem;
			width: 2rem;
			height: 1.3rem;
		}
		.dw-bush.f2 {
			width: 2.3rem;
			height: 1.5rem;
		}
		.dw-bush.f3,
		.dw-bush.f4 {
			display: none;
		}
		.dw-blanket {
			left: 2%;
			right: 2%;
			top: 7.2rem;
			bottom: 0.45rem;
		}
		.dw-hamper {
			left: 0.55rem;
			bottom: 0.5rem;
			width: 2.5rem;
			height: 1.65rem;
		}
		.dw-hamper::before {
			top: -0.42rem;
			height: 0.5rem;
		}
		.dw-hamper::after {
			top: -1.12rem;
			width: 1.35rem;
			height: 0.86rem;
			border-width: 2.5px;
		}

		.dw-card {
			margin-top: 2.15rem;
			padding: 0.5rem 0.75rem 0.6rem;
			gap: 0.32rem;
		}
		.dw-card-num {
			min-width: 2.1rem;
			height: 2.05rem;
			font-size: 1.15rem;
		}
		.dw-card-prompt {
			font-size: 0.8rem;
		}
		.dw-card-fruits {
			max-width: 10.5rem;
			gap: 0.13rem;
		}
		.dw-card-fruit {
			width: 1.45rem;
			height: 1.45rem;
		}

		.dw-play {
			margin-top: 0.35rem;
			padding-top: 3.05rem;
		}
		.dw-bunny {
			right: 0.1rem;
			top: 0.05rem;
			width: 2.85rem;
			height: 2.85rem;
		}
		.dw-nightcap {
			width: 1rem;
			height: 0.86rem;
		}
		.dw-wire {
			--dw-pad: 21px;
			height: 5.9rem;
		}
		.dw-rail {
			height: 0.56rem;
		}
		.dw-bead {
			width: 2.8rem;
			height: 2.8rem;
			font-size: 0.95rem;
		}
		.dw-bead-handle {
			inset: -0.3rem;
		}
		.dw-tick-mark {
			height: 0.56rem;
		}
		.dw-tick.major .dw-tick-mark {
			height: 0.82rem;
		}
		.dw-tick.end .dw-tick-mark {
			height: 1.02rem;
		}
		.dw-tick-label {
			top: calc(var(--dw-rail-top) + 1.56rem);
			font-size: 0.66rem;
		}
		.dw-tick-label.end {
			font-size: 0.72rem;
		}
		.dw-lantern {
			width: 0.32rem;
			height: 0.46rem;
			border-width: 1.2px;
		}
		.dw-tick.major .dw-lantern {
			width: 0.44rem;
			height: 0.62rem;
		}
		.dw-lantern::before {
			top: -0.2rem;
			width: 0.26rem;
			height: 0.17rem;
		}
		.dw-start-flag::after {
			width: 0.98rem;
			height: 0.6rem;
		}
		.dw-arc-label {
			font-size: 0.66rem;
			padding: 0.02rem 0.36rem;
		}

		.dw-groups {
			gap: 0.5rem;
			margin-top: 0.4rem;
		}
		.dw-group {
			max-width: 8.7rem;
			gap: 0.12rem;
			min-height: 2.7rem;
			padding: 0.42rem 0.36rem 0.38rem;
		}
		.dw-stage.v-c .dw-group {
			padding-top: 0.58rem;
		}
		.dw-fruit {
			width: 1.25rem;
			height: 1.25rem;
		}
		.dw-ribbon {
			margin-top: 0.42rem;
			padding: 0.22rem 0.8rem;
			font-size: 0.95rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.dw-stage,
		.dw-helper,
		.dw-pip,
		.dw-card,
		.dw-bead,
		.dw-bead-handle,
		.dw-trail,
		.dw-group {
			transition: none;
		}
		.dw-sun,
		.dw-sun-rays,
		.dw-cloud,
		.dw-flower,
		.dw-butterfly,
		.dw-butterfly::before,
		.dw-butterfly::after,
		.dw-star,
		.dw-moon,
		.dw-bush,
		.dw-firefly,
		.dw-lantern,
		.dw-stage.v-b .dw-bead-glow,
		.dw-bead-glow,
		.dw-bead.good,
		.dw-bead.spin,
		.dw-bead.wrong,
		.dw-bead.springing,
		.dw-bunny.hop,
		.dw-start-flag::after,
		.dw-arc-label,
		.dw-hop-arc path,
		.dw-fruit,
		.dw-ribbon,
		.dw-spark {
			animation: none;
		}
		.dw-burst {
			display: none;
		}
		.dw-hop-arc path {
			stroke-dashoffset: 0;
		}
		.dw-bead.springing {
			transition: none;
		}
		.dw-bead.dragging,
		.dw-bead.good,
		.dw-bead.wrong {
			animation: none;
		}
	}
</style>
