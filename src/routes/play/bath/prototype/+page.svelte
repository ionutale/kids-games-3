<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Take a bath redesign, round 2 (Tub-side caddy
	 * interaction + sticker/UI iterations).
	 * Round 1 picked A Tub-side caddy. Round 2 iterates three distinct takes on
	 * the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10):
	 *   A Sunrise caddy (sr-)    — morning scene; drag or tap a porcelain card
	 *                              onto the tub-rim tray.
	 *   B Twilight spa caddy (tw-) — evening spa; pick up a card, then tap the
	 *                              glowing rail slot to place it.
	 *   C Starlight carousel (sl-) — night scene; turn the caddy carousel with
	 *                              side cards or arrows, then tap the big front
	 *                              card to choose it.
	 * Reuses only shared BathArt, BunnyFace (face.happy), Confetti and FruitArt
	 * (apple + watermelon win card). No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_STEPS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		carouselOffset,
		isPrototypeKey,
		mechanicConfig,
		stepWordKey,
		type BathDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/bath-prototype.js';
	import { isNextBathStep, type BathStepId } from '#lib/bath.js';
	import BathArt from '#lib/components/BathArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/bath', { locale }));

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let placed = $state(0);
	let deck = $state<BathStepId[]>([...DEMO_BOARDS[0].deck]);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<BathStepId | null>(null);
	let wrongStep = $state<BathStepId | null>(null);
	let misses = $state(0);

	// ── Interaction state (shared by the three caddy iterations) ────────────
	let hoverStep = $state<BathStepId | null>(null);
	let hoverIndex = $state<number | null>(null);
	let selected = $state<BathStepId | null>(null);
	let carousel = $state(0);
	let drag = $state<{ step: BathStepId; x: number; y: number; over: boolean } | null>(null);
	let slotNudge = $state(false);
	let dragStart: { id: number; step: BathStepId; x: number; y: number } | null = null;
	let suppressClick = false;
	let dragCancelled = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const expected = $derived<BathStepId | null>(done ? null : (current.steps[placed] ?? null));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const locked = $derived(feedback !== null || done);
	const isLastStep = $derived(placed + 1 >= current.steps.length);
	const dragging = $derived(drag !== null);
	const dropHot = $derived(drag !== null && drag.over);
	const centerIndex = $derived(deck.length === 0 ? 0 : Math.min(carousel, deck.length - 1));
	const centerStep = $derived<BathStepId | null>(deck[centerIndex] ?? null);
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function stepWord(step: BathStepId | null): string {
		return step ? words(stepWordKey(step)) : '';
	}

	const promptText = $derived(m.bath_prompt());
	const hintText = $derived(placed === 0 ? m.bath_hint_first() : m.bath_hint_next());
	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: iteration === 'A'
					? dragging
						? active.helperActive
						: active.helperIdle
					: iteration === 'B'
						? selected !== null
							? active.helperActive
							: active.helperIdle
						: centerIndex !== 0
							? active.helperActive
							: active.helperIdle
	);

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (alive) fn();
		}, ms);
		timers.add(timer);
	}

	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	function isReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function resetInteraction(): void {
		hoverStep = null;
		hoverIndex = null;
		selected = null;
		carousel = 0;
		drag = null;
		dragStart = null;
		dragCancelled = false;
		suppressClick = false;
		slotNudge = false;
	}

	function start(): void {
		clearTimers();
		board = 0;
		placed = 0;
		deck = [...DEMO_BOARDS[0].deck];
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongStep = null;
		misses = 0;
		resetInteraction();
	}

	function fillPip(index: number): void {
		if (index < 0 || index >= pips.length) return;
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(step: BathStepId): void {
		if (!alive || done || feedback !== null) return;
		const order = current.steps;
		if (isNextBathStep(order, placed, step)) {
			const last = placed + 1 >= order.length;
			const finishedBoard = board;
			picked = step;
			wrongStep = null;
			feedback = 'correct';
			selected = null;
			drag = null;
			dragStart = null;
			playSfx('correct');
			later(ADVANCE_MS, () => {
				feedback = null;
				picked = null;
				wrongStep = null;
				hoverStep = null;
				hoverIndex = null;
				selected = null;
				drag = null;
				dragStart = null;
				if (last) {
					if (finishedBoard + 1 >= DEMO_BOARDS.length) {
						placed = order.length;
						done = true;
					} else {
						board = finishedBoard + 1;
						placed = 0;
						deck = [...DEMO_BOARDS[finishedBoard + 1].deck];
						carousel = 0;
						// The finished board's pip waits empty through the whole hold,
						// then fills (140 ms later; instant under reduced motion).
						if (isReduced()) fillPip(finishedBoard);
						else later(PIP_DELAY_MS, () => fillPip(finishedBoard));
					}
				} else {
					placed += 1;
					deck = deck.filter((item) => item !== step);
					if (carousel >= deck.length) carousel = 0;
				}
			});
		} else {
			picked = step;
			wrongStep = step;
			feedback = 'wrong';
			misses += 1;
			selected = null;
			drag = null;
			dragStart = null;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongStep = null;
				hoverStep = null;
				hoverIndex = null;
			});
		}
	}

	// ── A — Sunrise caddy: drag a card to the tub-rim tray or simply tap it ──
	function overDrop(x: number, y: number): boolean {
		const el = document.querySelector('.sr-drop');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		const pad = 12;
		return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
	}

	function suppressNextClick(): void {
		suppressClick = true;
		setTimeout(() => {
			suppressClick = false;
		}, 0);
	}

	function onCardPointerDown(event: PointerEvent, step: BathStepId): void {
		if (iteration !== 'A' || !alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		suppressClick = false;
		dragCancelled = false;
		dragStart = { id: event.pointerId, step, x: event.clientX, y: event.clientY };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id || iteration !== 'A') return;
		if (done || feedback !== null) {
			dragStart = null;
			drag = null;
			return;
		}
		const dx = event.clientX - dragStart.x;
		const dy = event.clientY - dragStart.y;
		if (!drag && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
		const over = overDrop(event.clientX, event.clientY);
		if (!drag) {
			drag = { step: dragStart.step, x: event.clientX, y: event.clientY, over };
			hoverStep = null;
			playSfx('tap');
		} else if (drag.x !== event.clientX || drag.y !== event.clientY || drag.over !== over) {
			drag = { step: drag.step, x: event.clientX, y: event.clientY, over };
		}
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id) {
			if (dragCancelled) {
				dragCancelled = false;
				suppressNextClick();
			}
			return;
		}
		const draggingNow = drag;
		dragStart = null;
		dragCancelled = false;
		if (!draggingNow) return;
		const over = overDrop(event.clientX, event.clientY) || draggingNow.over;
		drag = null;
		suppressClick = true;
		setTimeout(() => {
			suppressClick = false;
		}, 0);
		if (over) answer(draggingNow.step);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (!dragStart || event.pointerId !== dragStart.id) return;
		const wasDragging = drag !== null;
		dragStart = null;
		dragCancelled = false;
		drag = null;
		if (wasDragging) suppressNextClick();
	}

	function onSunriseClick(step: BathStepId): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(step);
	}

	// ── B — Twilight spa caddy: pick up a card, then tap the glowing slot ───
	function pick(step: BathStepId): void {
		if (!alive || done || feedback !== null) return;
		if (selected === step) {
			selected = null;
			playSfx('tap');
			return;
		}
		selected = step;
		slotNudge = false;
		playSfx('tap');
	}

	function placeSelected(): void {
		if (!alive || done || feedback !== null) return;
		if (selected === null) {
			slotNudge = true;
			later(320, () => {
				slotNudge = false;
			});
			return;
		}
		answer(selected);
	}

	// ── C — Starlight carousel: turn cards to the front, tap the front card ──
	function rotateCarousel(delta: number): void {
		if (!alive || done || feedback !== null || deck.length < 2) return;
		carousel = (centerIndex + delta + deck.length) % deck.length;
		playSfx('tap');
	}

	function onCarouselCard(step: BathStepId, index: number, offset: number): void {
		if (!alive || done || feedback !== null) return;
		if (offset === 0) {
			answer(step);
			return;
		}
		if (Math.abs(offset) === 1) {
			carousel = index;
			playSfx('tap');
		}
	}

	// ── Keyboard cancel for drag / picked card ──────────────────────────────
	function cancelInteraction(): void {
		if (dragStart || drag) {
			dragStart = null;
			drag = null;
			dragCancelled = true;
		}
		if (selected !== null) {
			selected = null;
			playSfx('tap');
		}
	}

	onMount(() => {
		try {
			const initial = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(initial) && initial !== iteration) {
				iteration = initial;
				start();
			}
		} catch {
			// ignore malformed URLs (e.g. during prerender)
		}
		(window as unknown as { __bathProtoReady?: boolean }).__bathProtoReady = true;
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// ignore history failures
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}
		if (event.key === 'Escape' && !done) {
			cancelInteraction();
			return;
		}
		if (!SHOW_SWITCHER) return;
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			cycleVariant(-1);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			cycleVariant(1);
		}
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: BathDemoBoard): string {
		return b.summary;
	}

	const statePanel = $derived.by(() => {
		const last = placed + 1 >= current.steps.length;
		const completed = !done && correct && last ? 1 : 0;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done
				? '—'
				: `${promptText} → ${stepWord(expected)} (${placed + 1}/${current.steps.length})`,
			completed: done ? '—' : `${completed} / 1`,
			choice:
				correct && picked !== null
					? `Picked ${stepWord(picked)} ✓`
					: wrongActive && picked !== null
						? `Picked ${stepWord(picked)} · not ${stepWord(expected)}`
						: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="bath-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bath-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet seqStrip(prefix: string)}
	<ol
		class="bath-seq {prefix}-seq"
		aria-label="Bath step order"
		style={`--len:${current.steps.length}`}
	>
		{#each current.steps as step, index (step)}
			<li
				class="seq-slot {prefix}-slot"
				class:full={index < placed}
				class:next={index === placed && !done}
				data-index={index}
				data-step={step}
				data-filled={index < placed ? 'true' : 'false'}
				data-next={index === placed ? 'true' : 'false'}
			>
				{#if index < placed}
					<span class="seq-art {prefix}-slot-art"><BathArt {step} /></span>
				{:else}
					<span class="seq-n">{index + 1}</span>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet twilightSeq()}
	<ol class="bath-seq tw-seq" aria-label="Bath step order" style={`--len:${current.steps.length}`}>
		{#each current.steps as step, index (step)}
			{@const isNext = index === placed && !done}
			{@const preview = isNext ? (correct && picked ? picked : selected) : null}
			<li
				class="seq-slot tw-slot"
				class:full={index < placed}
				class:next={isNext}
				data-index={index}
				data-step={step}
				data-filled={index < placed ? 'true' : 'false'}
				data-next={isNext ? 'true' : 'false'}
			>
				{#if index < placed}
					<span class="seq-art tw-slot-art"><BathArt {step} /></span>
				{:else if isNext}
					<button
						type="button"
						class="tw-drop"
						class:ready={preview !== null}
						class:nudge={slotNudge}
						data-drop="next"
						data-ready={preview !== null ? 'true' : 'false'}
						data-selected={selected ?? ''}
						data-preview={preview ?? ''}
						disabled={locked}
						aria-label="Place the picked card here"
						onclick={placeSelected}
					>
						{#if preview !== null}
							<span class="tw-drop-art" aria-hidden="true"><BathArt step={preview} /></span>
						{:else}
							<span class="tw-drop-n" aria-hidden="true">{index + 1}</span>
						{/if}
					</button>
				{:else}
					<span class="seq-n">{index + 1}</span>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div
		class="proto-done bath-done {cfg.prefix}-done"
		data-mechanic={cfg.key}
		data-variant={cfg.key}
	>
		<Confetti />
		<span class="bath-win-glow" aria-hidden="true"></span>
		<span class="bath-win-badge" aria-hidden="true">{cfg.label} · {cfg.timeOfDay}</span>
		<div class="bath-win-art" aria-hidden="true">
			<span class="bath-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="bath-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="bath-done-sub">{m.cheer()}</p>
		<p class="bath-done-note">{cfg.doneTitle}</p>
		<p class="bath-done-extra">{cfg.doneNote}</p>
		<div class="bath-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn bath-win-btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Take a bath redesign round 2 (tub caddy iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Take a bath — tub caddy iterations</h1>
		<p>
			Learning goal: <strong>{m.bath_desc()}</strong> Round 1 picked
			<strong>A Tub-side caddy</strong>: porcelain step cards in a row on a wooden caddy across the
			tub, and every board is a whole sequence (water → undress → soap → hair → rinse → dry). Round
			2 iterates three distinct interaction + sticker/UI takes on the same tub-side caddy over the
			same four validated demo boards mirroring the level ladder: {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}{boardSummary(b)}{/each}. Each board reuses the real rules
			<code>BATH_LEVELS</code>/<code>getBathLevel</code>/<code>dealBathSteps</code>/<code>
				isNextBathStep
			</code>
			and the existing messages <code>bath_name</code> ({m.bath_name()}), <code>bath_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), <code>bath_hint_first</code>/<code>
				bath_hint_next
			</code>
			(<strong class="proto-hint">“{hintText}”</strong>), step words
			<code>bath_&#123;step&#125;</code>
			({DEMO_STEPS.map((s) => stepWord(s)).join(' · ')}), <code>correctTap</code>
			“{m.correctTap()}”,
			<code>tryAgain</code> “{m.tryAgain()}”, <code>levelComplete</code>, <code>cheer</code> and
			<code>replay</code> — no new art keys or messages in round 2, and no generated stickers: only
			the shared <code>BathArt</code>
			(step), <code>BunnyFace</code> (<code>face.happy</code>), <code>Confetti</code> and realistic
			apple + watermelon <code>FruitArt</code>.
			<strong>A Sunrise caddy</strong>
			— morning sunbeams over mint tiles, arched window, round mirror, shelf bottles, hanging plant, a
			claw-foot tub with foam, duck, steam and Bunny on the mat. Drag a porcelain step card up onto the
			tub-rim tray (a cream ghost card follows the pointer, the tray glows honey and the next slot pulses)
			or simply tap it: the card hops with a honey ring, 6 sparks, <code>playSfx('correct')</code>
			and Bunny hops.
			<strong>B Twilight spa caddy</strong>
			— a candlelit violet spa with a moonlit window, string lights, sconces, foamy tub, drifting soap
			bubbles and Bunny peeking over the foam. Tap a card to pick it up (it lifts with a honey halo while
			the other cards dim), then tap the glowing slot on the caddy rail to place it — or tap the card
			again or press Escape to put it back.
			<strong>C Starlight carousel</strong>
			— a lamp-lit midnight bathroom with a starry window, shooting star, bunting, hanging lamp and a
			starlit tub. The remaining steps ride a wooden carousel caddy: tap a side card or an arrow to bring
			a step to the front pedestal, then tap the big front card to choose it. Every right step holds for
			1040 ms with localized <code>correctTap</code> and a honey highlight before the step is placed
			(on the last step of boards 1–3 the current honey pip waits empty until the hold ends, then
			fills 140 ms later and advances; the 4th board finishes with all three full); each wrong step
			shakes coral with localized <code>tryAgain</code> and a 900 ms lock where taps are ignored (no
			fail state, misses counted). Done screens show <code>&lt;Confetti /&gt;</code> (skipped under reduced
			motion), apple + watermelon in a dashed frame, 3 stars and Play again. Play all three, then pick
			one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Take a bath tub caddy iterations">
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
			{#if !done}
				<div class="bath-head">
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<div class="pips bath-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip bath-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
				</div>
				<h2 class="proto-title">{m.bath_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="bath-mission">
					<p class="bath-prompt">
						<span class="bath-prompt-q">{promptText}</span>
						<span class="bath-step-count">{placed + 1} / {current.steps.length}</span>
					</p>
					<p class="bath-hint">{hintText}</p>
				</div>
				<p class="bath-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunrise caddy (sr-) ──────────────────────────────── -->
				<div
					class="bath-stage sr-stage"
					class:phase-done={done}
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag={dragging ? drag?.step : ''}
					data-drag-over={dropHot ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p class="bath-scene-tag sr-tag">
							<span class="bath-scene-dot"></span>{active.timeOfDay}
							<span class="bath-scene-sep">·</span>
							{active.interaction}
						</p>
						<div class="sr-world">
							<div class="sr-scene" aria-hidden="true">
								<span class="sr-border"></span>
								<span class="sr-beam sr-beam-1"></span>
								<span class="sr-beam sr-beam-2"></span>
								<span class="sr-window">
									<i class="sr-sky"></i>
									<i class="sr-sun"></i>
									<i class="sr-cloud sr-cloud-1"></i>
									<i class="sr-cloud sr-cloud-2"></i>
									<i class="sr-muntin-v"></i>
									<i class="sr-muntin-h"></i>
								</span>
								<span class="sr-sill">
									<i class="sr-pot"><b></b><b></b><b></b></i>
								</span>
								<span class="sr-mirror"><i class="sr-shine"></i></span>
								<span class="sr-shelf">
									<i class="sr-bottle sr-bottle-1"></i>
									<i class="sr-bottle sr-bottle-2"></i>
									<i class="sr-bottle sr-bottle-3"></i>
									<i class="sr-bottle sr-bottle-4"></i>
									<i class="sr-towels"></i>
								</span>
								<span class="sr-hang">
									<i class="sr-rope"></i>
									<i class="sr-hang-pot"></i>
									<i class="sr-leaf sr-leaf-1"></i>
									<i class="sr-leaf sr-leaf-2"></i>
									<i class="sr-leaf sr-leaf-3"></i>
								</span>
								<span class="sr-rug"></span>
								<span class="sr-tub">
									<span class="sr-faucet">
										<i class="sr-spout"></i>
										<i class="sr-knob sr-knob-l"></i>
										<i class="sr-knob sr-knob-r"></i>
									</span>
									<span class="sr-tub-shadow"></span>
									<span class="sr-body"></span>
									<span class="sr-water"></span>
									<span class="sr-rim"></span>
									<span class="sr-foot sr-foot-l"></span>
									<span class="sr-foot sr-foot-r"></span>
								</span>
								<span class="sr-foam sr-foam-1"></span>
								<span class="sr-foam sr-foam-2"></span>
								<span class="sr-foam sr-foam-3"></span>
								<span class="sr-foam sr-foam-4"></span>
								<span class="sr-steam sr-steam-1"></span>
								<span class="sr-steam sr-steam-2"></span>
								<span class="sr-steam sr-steam-3"></span>
								<span class="sr-duck"><i></i></span>
								<span class="sr-drip sr-drip-1"></span>
								<span class="sr-drip sr-drip-2"></span>
								<span class="sr-mat"></span>
								<span
									class="sr-drop"
									class:hot={dropHot}
									class:waiting={!drag && !locked}
									data-drop="tub-rim"
									data-hot={dropHot ? 'true' : 'false'}
									data-next={expected ?? ''}
								>
									<span class="sr-drop-badge">{placed + 1}</span>
									<span class="sr-drop-copy">
										<strong>{dropHot ? 'Drop it here!' : 'Tub-rim tray'}</strong>
										<small>{drag ? 'Let go to place it' : 'Drag or tap a card'}</small>
									</span>
									<span class="sr-drop-arrow">↓</span>
								</span>
							</div>
							<div class="sr-bunny-wrap" aria-hidden="true">
								<span class="sr-bunny-shadow"></span>
								<div class="sr-bunny" class:hop={correct}>
									<BunnyFace emotion="happy" i={board} />
								</div>
							</div>
						</div>
						{@render seqStrip('sr')}
						<div class="sr-caddy">
							<span class="sr-caddy-rope sr-caddy-rope-l" aria-hidden="true"></span>
							<span class="sr-caddy-rope sr-caddy-rope-r" aria-hidden="true"></span>
							<span class="sr-caddy-lip" aria-hidden="true"></span>
							<div class="bath-options sr-options" role="group" aria-label={promptText}>
								{#each deck as step (step)}
									{@const chosen = correct && step === picked}
									{@const bad = wrongActive && step === wrongStep}
									{@const lifted = hoverStep === step && !locked && !drag}
									{@const isDragged = drag?.step === step}
									<button
										type="button"
										class="bath-option sr-card"
										class:good={chosen}
										class:wrong={bad}
										class:lift={lifted}
										class:dragging={isDragged}
										data-step={step}
										data-expected={expected === step ? 'true' : 'false'}
										data-lifted={lifted ? 'true' : 'false'}
										data-dragging={isDragged ? 'true' : 'false'}
										disabled={locked}
										aria-label={stepWord(step)}
										onclick={() => onSunriseClick(step)}
										onpointerdown={(event) => onCardPointerDown(event, step)}
										onpointerenter={() => {
											if (!locked) hoverStep = step;
										}}
										onpointerleave={() => {
											if (hoverStep === step) hoverStep = null;
										}}
									>
										<span class="sr-grip" aria-hidden="true"></span>
										<span class="bath-option-art sr-card-art"><BathArt {step} /></span>
										<span class="bath-option-word sr-card-word">{stepWord(step)}</span>
										{#if chosen}
											{@render sparks('sr-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Twilight spa caddy (tw-) ─────────────────────────── -->
				<div
					class="bath-stage tw-stage"
					class:phase-done={done}
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={selected ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p class="bath-scene-tag tw-tag">
							<span class="bath-scene-dot"></span>{active.timeOfDay}
							<span class="bath-scene-sep">·</span>
							{active.interaction}
						</p>
						<div class="tw-world">
							<div class="tw-scene" aria-hidden="true">
								<span class="tw-stars">
									<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
								</span>
								<span class="tw-window">
									<i class="tw-moon"></i>
									<i class="tw-hill tw-hill-1"></i>
									<i class="tw-hill tw-hill-2"></i>
								</span>
								<span class="tw-string">
									<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
								</span>
								<span class="tw-mirror"></span>
								<span class="tw-sconce tw-sconce-l"></span>
								<span class="tw-sconce tw-sconce-r"></span>
								<span class="tw-shelf">
									<i class="tw-candle tw-candle-1"></i>
									<i class="tw-candle tw-candle-2"></i>
									<i class="tw-candle tw-candle-3"></i>
									<i class="tw-bottle tw-bottle-1"></i>
									<i class="tw-towel-stack"></i>
								</span>
								<span class="tw-plant">
									<i class="tw-leaf tw-leaf-1"></i>
									<i class="tw-leaf tw-leaf-2"></i>
									<i class="tw-leaf tw-leaf-3"></i>
									<i class="tw-leaf tw-leaf-4"></i>
									<i class="tw-pot"></i>
								</span>
								<span class="tw-glow"></span>
								<span class="tw-mat"></span>
								<span class="tw-tub">
									<span class="tw-tub-shadow"></span>
									<span class="tw-tub-body"></span>
									<span class="tw-tub-rim"></span>
									<span class="tw-foam tw-foam-a"></span>
									<span class="tw-foam tw-foam-b"></span>
									<span class="tw-foam tw-foam-c"></span>
									<span class="tw-tub-foot tw-tub-foot-l"></span>
									<span class="tw-tub-foot tw-tub-foot-r"></span>
								</span>
								<span class="tw-bubble tw-bubble-1"></span>
								<span class="tw-bubble tw-bubble-2"></span>
								<span class="tw-bubble tw-bubble-3"></span>
								<span class="tw-bubble tw-bubble-4"></span>
								<span class="tw-bubble tw-bubble-5"></span>
								<span class="tw-steam tw-steam-1"></span>
								<span class="tw-steam tw-steam-2"></span>
								<span class="tw-steam tw-steam-3"></span>
								<span class="tw-steam tw-steam-4"></span>
								<span class="tw-duck"><i></i></span>
							</div>
							<div class="tw-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						{@render twilightSeq()}
						<div class="tw-rail-copy" aria-hidden="true">
							{#if selected}
								<span class="tw-rail-hint ready">Tap the glowing slot to place it</span>
							{:else}
								<span class="tw-rail-hint">Pick a card, then tap the glowing slot</span>
							{/if}
						</div>
						<div class="tw-caddy">
							<span class="tw-caddy-lip" aria-hidden="true"></span>
							<span class="tw-caddy-arm tw-caddy-arm-l" aria-hidden="true"></span>
							<span class="tw-caddy-arm tw-caddy-arm-r" aria-hidden="true"></span>
							<div class="bath-options tw-options" role="group" aria-label={promptText}>
								{#each deck as step (step)}
									{@const chosen = correct && step === picked}
									{@const bad = wrongActive && step === wrongStep}
									{@const isSelected = selected === step}
									{@const lifted = hoverStep === step && !locked && !isSelected}
									<button
										type="button"
										class="bath-option tw-card"
										class:good={chosen}
										class:wrong={bad}
										class:selected={isSelected}
										class:lift={lifted}
										class:dim={selected !== null && !isSelected}
										data-step={step}
										data-expected={expected === step ? 'true' : 'false'}
										data-selected={isSelected ? 'true' : 'false'}
										data-lifted={lifted ? 'true' : 'false'}
										disabled={locked}
										aria-label={stepWord(step)}
										aria-pressed={isSelected}
										onclick={() => pick(step)}
										onpointerenter={() => {
											if (!locked) hoverStep = step;
										}}
										onpointerleave={() => {
											if (hoverStep === step) hoverStep = null;
										}}
									>
										<span class="tw-pick-tag" aria-hidden="true">Picked!</span>
										<span class="tw-card-halo" aria-hidden="true"></span>
										<span class="bath-option-art tw-card-art"><BathArt {step} /></span>
										<span class="bath-option-word tw-card-word">{stepWord(step)}</span>
										{#if chosen}
											{@render sparks('tw-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Starlight carousel (sl-) ─────────────────────────── -->
				<div
					class="bath-stage sl-stage"
					class:phase-done={done}
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-answer={expected ?? ''}
					data-order={current.steps.join(',')}
					data-placed={placed}
					data-step-index={placed}
					data-feedback={done ? '' : (feedback ?? '')}
					data-center-step={centerStep ?? ''}
					data-carousel={centerIndex}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p class="bath-scene-tag sl-tag">
							<span class="bath-scene-dot"></span>{active.timeOfDay}
							<span class="bath-scene-sep">·</span>
							{active.interaction}
						</p>
						<div class="sl-world">
							<div class="sl-scene" aria-hidden="true">
								<span class="sl-stars">
									<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
								</span>
								<span class="sl-window">
									<i class="sl-moon"></i>
									<i class="sl-window-star sl-window-star-1"></i>
									<i class="sl-window-star sl-window-star-2"></i>
									<i class="sl-sill"></i>
								</span>
								<span class="sl-shoot"></span>
								<span class="sl-bunting">
									<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>
								</span>
								<span class="sl-lamp">
									<i class="sl-cord"></i>
									<i class="sl-shade"></i>
									<i class="sl-bulb"></i>
									<i class="sl-cone"></i>
								</span>
								<span class="sl-shelf">
									<i class="sl-bottle sl-bottle-1"></i>
									<i class="sl-candle"></i>
									<i class="sl-brush"><b></b></i>
									<i class="sl-towel"></i>
								</span>
								<span class="sl-ivy">
									<i></i><i></i><i></i>
								</span>
								<span class="sl-rug"></span>
								<span class="sl-tub">
									<span class="sl-tap"><i class="sl-spout"></i><i class="sl-handle"></i></span>
									<span class="sl-tub-shadow"></span>
									<span class="sl-tub-body"></span>
									<span class="sl-tub-water"></span>
									<span class="sl-tub-rim"></span>
									<span class="sl-tub-foot sl-tub-foot-l"></span>
									<span class="sl-tub-foot sl-tub-foot-r"></span>
								</span>
								<span class="sl-foam sl-foam-1"></span>
								<span class="sl-foam sl-foam-2"></span>
								<span class="sl-foam sl-foam-3"></span>
								<span class="sl-steam sl-steam-1"></span>
								<span class="sl-steam sl-steam-2"></span>
								<span class="sl-steam sl-steam-3"></span>
								<span class="sl-duck"><i></i></span>
								<span class="sl-mat"></span>
								<span class="sl-mote sl-mote-1"></span>
								<span class="sl-mote sl-mote-2"></span>
								<span class="sl-mote sl-mote-3"></span>
								<span class="sl-mote sl-mote-4"></span>
							</div>
							<div class="sl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						{@render seqStrip('sl')}
						<div
							class="sl-carousel"
							class:good={correct}
							data-carousel={centerIndex}
							data-center-step={centerStep ?? ''}
							data-count={deck.length}
						>
							<span class="sl-turntable" aria-hidden="true"></span>
							<span class="sl-plinth" aria-hidden="true"></span>
							<button
								type="button"
								class="sl-arrow sl-prev"
								aria-label="Previous step card"
								disabled={locked || deck.length < 2}
								onclick={() => rotateCarousel(-1)}
							>
								‹
							</button>
							<div class="sl-ring bath-options" role="group" aria-label={promptText}>
								{#each deck as step, index (step)}
									{@const offset = carouselOffset(index, centerIndex, deck.length)}
									{@const chosen = correct && step === picked}
									{@const bad = wrongActive && step === wrongStep}
									{@const isCenter = offset === 0}
									{@const isSide = Math.abs(offset) === 1}
									{@const lifted = isCenter && hoverIndex === index && !locked}
									<button
										type="button"
										class="bath-option sl-card"
										class:center={isCenter}
										class:side={isSide}
										class:tucked={!isCenter && !isSide}
										class:good={chosen}
										class:wrong={bad}
										class:lift={lifted}
										data-step={step}
										data-index={index}
										data-pos={isCenter
											? 'center'
											: isSide
												? offset < 0
													? 'left'
													: 'right'
												: 'hidden'}
										data-center={isCenter ? 'true' : 'false'}
										data-expected={expected === step ? 'true' : 'false'}
										data-lifted={lifted ? 'true' : 'false'}
										disabled={locked || (!isCenter && !isSide)}
										aria-hidden={!isCenter && !isSide ? 'true' : undefined}
										tabindex={!isCenter && !isSide ? -1 : undefined}
										aria-label={stepWord(step)}
										onclick={() => onCarouselCard(step, index, offset)}
										onpointerenter={() => {
											if (isCenter && !locked) hoverIndex = index;
										}}
										onpointerleave={() => {
											if (hoverIndex === index) hoverIndex = null;
										}}
									>
										<span class="sl-card-frame" aria-hidden="true"></span>
										<span class="bath-option-art sl-card-art"><BathArt {step} /></span>
										<span class="bath-option-word sl-card-word">{stepWord(step)}</span>
										{#if isCenter}
											<span class="sl-choose" aria-hidden="true">Tap to choose</span>
										{/if}
										{#if chosen}
											{@render sparks('sl-burst')}
										{/if}
									</button>
								{/each}
							</div>
							<button
								type="button"
								class="sl-arrow sl-next"
								aria-label="Next step card"
								disabled={locked || deck.length < 2}
								onclick={() => rotateCarousel(1)}
							>
								›
							</button>
							<span class="sl-dots" aria-hidden="true">
								{#each deck as _, index (index)}
									<i class:on={index === centerIndex}></i>
								{/each}
							</span>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback bath-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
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
					<dt>Prompt</dt>
					<dd data-state="prompt">{statePanel.prompt}</dd>
				</div>
				<div>
					<dt>Completed</dt>
					<dd data-state="completed">{statePanel.completed}</dd>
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Take a bath">
		<h2>
			Shared art reused
			<small>
				<code>BathArt</code> draws all six bath steps on every card, tray slot and carousel
				pedestal; the shared <code>BunnyFace</code>
				(<code>face.happy</code>) is the bath-time guest in all three scenes, and the win card pairs
				the realistic apple + watermelon <code>FruitArt</code> stickers with <code>Confetti</code> — no
				new art keys, no generated stickers and no new messages in round 2
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_STEPS as step, index (step)}
				<figure class="cue-item" data-step={step}>
					<span class="cue-art"><BathArt {step} /></span>
					<figcaption>
						<code>{stepWordKey(step)}</code><span class="cue-word">{stepWord(step)}</span><small
							class="cue-shared"
						>
							shared
						</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && drag && !done}
	<span
		class="sr-ghost"
		style={`left:${drag.x}px; top:${drag.y}px;`}
		data-ghost={drag.step}
		aria-hidden="true"
	>
		<span class="sr-ghost-card">
			<span class="sr-ghost-art"><BathArt step={drag.step} /></span>
			<span class="sr-ghost-word">{stepWord(drag.step)}</span>
		</span>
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
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					onclick={() => goVariant(item.key)}
				>
					{item.key}
				</button>
			{/each}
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
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 66rem;
		margin: 0 auto;
		padding-bottom: 4.2rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.3rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 52%, #eef8ff);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.2rem 0.62rem;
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
		line-height: 1.52;
		font-size: 0.93rem;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt,
	.proto-banner .proto-hint {
		color: var(--ink);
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
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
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
		width: 2rem;
		height: 2rem;
		border-radius: 0.7rem;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
		box-shadow: inset 0 -0.15rem 0 rgba(160, 95, 10, 0.3);
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #6c58c9;
		box-shadow: inset 0 -0.15rem 0 rgba(40, 25, 95, 0.35);
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #2f6f8f;
		box-shadow: inset 0 -0.15rem 0 rgba(10, 40, 60, 0.35);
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
		grid-template-columns: minmax(0, 1fr) 17rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1rem 1.15rem 0.9rem;
		min-width: 0;
	}

	.bath-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 0.7rem;
		flex-wrap: wrap;
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.74rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.bath-pips {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0;
	}

	.bath-pips .bath-pip {
		width: 1.2rem;
		height: 1.2rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.bath-pips .bath-pip.full {
		transform: scale(1.15);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.22);
	}

	.proto-title {
		margin: 0.15rem 0 0.1rem;
		text-align: center;
		font-size: 1.8rem;
		letter-spacing: -0.01em;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.bath-mission {
		position: relative;
		margin: 0.35rem auto 0;
		max-width: 36rem;
		padding: 0.5rem 0.9rem 0.45rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaf0, #fff4e0);
		border: 1.5px solid #f2dfc2;
		box-shadow:
			inset 0 0.1rem 0 #ffffff,
			0 0.18rem 0.4rem rgba(150, 110, 60, 0.08);
	}

	.bath-prompt {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.35rem 0.55rem;
		margin: 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.bath-step-count {
		padding: 0.1rem 0.6rem;
		border-radius: 999px;
		background: #e8f3fd;
		border: 1px solid #b9d9ee;
		color: #3b6c88;
		font-size: 0.78rem;
		font-weight: 800;
		white-space: nowrap;
	}

	.bath-hint {
		margin: 0.18rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.bath-helper {
		margin: 0.5rem auto 0;
		max-width: 36rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.36rem 0.7rem;
		border-radius: 0.9rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1px solid rgba(200, 150, 80, 0.22);
		transition:
			background-color 180ms ease,
			color 180ms ease,
			transform 180ms ease;
	}

	.bath-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: rgba(93, 168, 95, 0.35);
		transform: scale(1.03);
	}

	.bath-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: rgba(228, 87, 79, 0.3);
	}

	/* ── Shared bath gameplay ──────────────────────────────────────────────── */
	.bath-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 3px solid #cfe2ea;
		overflow: hidden;
		isolation: isolate;
		box-shadow: 0 0.7rem 1.4rem rgba(90, 60, 30, 0.14);
	}

	.bath-stage[data-phase='done'] {
		padding: 0.45rem;
	}

	.bath-scene-tag {
		position: relative;
		z-index: 9;
		margin: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.1rem 0.38rem;
		padding: 0.32rem 0.7rem 0.3rem;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.045em;
		text-transform: uppercase;
		border-bottom: 1px solid rgba(255, 255, 255, 0.35);
	}

	.bath-scene-dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.14rem rgba(245, 166, 35, 0.25);
	}

	.bath-scene-sep {
		opacity: 0.55;
	}

	.sr-tag {
		background: linear-gradient(180deg, rgba(255, 252, 240, 0.92), rgba(240, 250, 246, 0.86));
		color: #4f7a6c;
	}

	.tw-tag {
		background: linear-gradient(180deg, #32285f, #2a2254);
		color: #f1d9a8;
		border-bottom-color: rgba(255, 213, 138, 0.22);
	}

	.sl-tag {
		background: linear-gradient(180deg, #1d3450, #172b44);
		color: #f3d9a4;
		border-bottom-color: rgba(255, 213, 138, 0.2);
	}

	.bath-seq {
		position: relative;
		z-index: 6;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.32rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.seq-slot {
		position: relative;
		display: grid;
		place-items: center;
		flex: none;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px dashed #a9c6d6;
		background: rgba(255, 255, 255, 0.74);
		color: #6b8fa5;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.seq-slot.next:not(.full) {
		border-color: #f5a623;
		color: #b0702a;
		background: #fff8ea;
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.2);
		animation: bath-next-pulse 2s ease-in-out infinite;
	}

	.seq-slot.full {
		border-style: solid;
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.25);
		animation: bath-slot-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.seq-art {
		display: block;
		width: 76%;
		height: 76%;
		pointer-events: none;
	}

	.seq-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes bath-slot-pop {
		from {
			transform: scale(0.6);
		}
		to {
			transform: scale(1);
		}
	}

	@keyframes bath-next-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.18);
		}
		50% {
			box-shadow: 0 0 0 0.34rem rgba(245, 166, 35, 0.32);
		}
	}

	.bath-options {
		position: relative;
		z-index: 5;
	}

	.bath-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			opacity 180ms ease;
	}

	.bath-option:disabled {
		cursor: default;
	}

	.bath-option-art {
		display: block;
		pointer-events: none;
	}

	.bath-option-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bath-option-word {
		display: block;
		font-weight: 800;
		line-height: 1.12;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.bath-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 12;
		pointer-events: none;
	}

	.bath-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: bath-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.bath-spark:nth-child(2n) {
		background: #ffd166;
		border-radius: 2px;
	}

	.bath-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes bath-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1)
				rotate(var(--rot));
		}
	}

	.bath-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.sr-bunny,
	.tw-bunny,
	.sl-bunny {
		pointer-events: none;
	}

	.sr-bunny :global(svg),
	.tw-bunny :global(svg),
	.sl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sr-bunny.hop,
	.tw-bunny.hop,
	.sl-bunny.hop {
		animation: bath-bunny-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes bath-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-5deg) scale(1.06);
		}
		65% {
			transform: translateY(0) rotate(4deg) scale(1.02);
		}
		82% {
			transform: translateY(-0.36rem) rotate(-1deg) scale(1.01);
		}
	}

	/* ── Win panel ─────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 1.25rem 1rem 1.2rem;
		border-radius: 1.2rem;
		text-align: center;
		overflow: hidden;
		isolation: isolate;
		animation: bath-win-in 420ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.bath-win-glow {
		position: absolute;
		inset: -25% -10%;
		z-index: -1;
		pointer-events: none;
		background: radial-gradient(circle at 50% 34%, rgba(255, 255, 255, 0.85), transparent 62%);
	}

	.bath-win-badge {
		padding: 0.18rem 0.62rem;
		border-radius: 999px;
		background: rgba(245, 166, 35, 0.18);
		border: 1px solid rgba(201, 154, 94, 0.45);
		color: #8f5a1e;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.bath-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		margin-top: 0.15rem;
		padding: 0.55rem 1.35rem;
		border-radius: 1.4rem;
		border: 2px dashed #c99a5e;
		background-color: #fffaf0;
		box-shadow:
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.7),
			0 0.35rem 0.8rem rgba(120, 80, 30, 0.18);
	}

	.bath-win-cue {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
		animation: bath-cue-bob 2.6s ease-in-out infinite;
	}

	.bath-win-cue:nth-child(2) {
		animation-delay: -1.2s;
	}

	.bath-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.proto-done h2 {
		margin: 0.2rem 0 0;
		font-size: 1.7rem;
		line-height: 1.15;
	}

	.bath-done-sub {
		margin: 0;
		font-size: 1.05rem;
		font-weight: 700;
		opacity: 0.82;
	}

	.bath-done-note {
		margin: 0.05rem 0 0;
		font-size: 0.96rem;
		font-weight: 800;
	}

	.bath-done-extra {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 600;
		opacity: 0.8;
	}

	.bath-win-stars {
		display: flex;
		gap: 0.3rem;
		margin-top: 0.15rem;
		font-size: 1.85rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 0.12rem 0 rgba(160, 95, 10, 0.35);
	}

	.bath-win-stars span {
		display: inline-block;
		animation: bath-star-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.bath-win-stars span:nth-child(1) {
		transform: rotate(-12deg);
		animation-delay: 80ms;
	}

	.bath-win-stars span:nth-child(2) {
		transform: translateY(-0.2rem) scale(1.15);
		animation-delay: 180ms;
	}

	.bath-win-stars span:nth-child(3) {
		transform: rotate(12deg);
		animation-delay: 280ms;
	}

	.bath-win-btn {
		margin-top: 0.35rem;
	}

	@keyframes bath-win-in {
		from {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	@keyframes bath-cue-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.25rem) rotate(3deg);
		}
	}

	@keyframes bath-star-pop {
		from {
			opacity: 0;
			scale: 0.3;
		}
		to {
			opacity: 1;
			scale: 1;
		}
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.95rem 1rem 1rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.08);
	}

	.proto-state h3 {
		margin: 0 0 0.55rem;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.proto-state h3::before {
		content: '';
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.22);
	}

	.proto-state dl {
		margin: 0 0 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
	}

	.proto-state dl div {
		display: flex;
		flex-direction: column;
		gap: 0.04rem;
		padding: 0.32rem 0.1rem;
		border-bottom: 1px dashed #f0e2cd;
	}

	.proto-state dl div:last-child {
		border-bottom: 0;
	}

	.proto-state dt {
		margin: 0;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1.32;
		overflow-wrap: anywhere;
	}

	.proto-state .proto-reset {
		width: 100%;
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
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
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #eef8fd, #fff8ea);
		border: 1px solid #d4e4ea;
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

	.cue-word {
		color: var(--ink-soft);
		font-weight: 600;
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

	/* ── Dev switcher ──────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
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
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Shared option keyframes ───────────────────────────────────────────── */
	@keyframes bath-option-hop {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateY(-0.6rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.08rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateY(-0.2rem) scale(1.04) rotate(0deg);
		}
	}

	@keyframes bath-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes bath-ring-ripple {
		0% {
			opacity: 0.9;
			transform: scale(0.86);
		}
		100% {
			opacity: 0;
			transform: scale(1.28);
		}
	}

	/* ── A — Sunrise caddy (sr-) ───────────────────────────────────────────── */
	.sr-stage {
		background: linear-gradient(180deg, #cdece6, #e3f5f0);
		border-color: #9fd8cc;
	}

	.sr-world {
		position: relative;
	}

	.sr-scene {
		position: relative;
		height: 14rem;
		overflow: hidden;
		pointer-events: none;
		background:
			linear-gradient(
				180deg,
				transparent 0 9.55rem,
				rgba(255, 255, 255, 0.9) 9.55rem 9.75rem,
				transparent 9.75rem
			),
			linear-gradient(
				180deg,
				transparent 0 9.75rem,
				#f4e2c3 9.75rem 10.05rem,
				#e8cfa8 10.05rem 100%
			),
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.78) 0 2px, transparent 2px 2.4rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.78) 0 2px, transparent 2px 2.4rem),
			linear-gradient(180deg, #bfe7df 0%, #d8f1eb 50%, #e8f7f2 68%);
	}

	.sr-border {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 0.95rem;
		background:
			radial-gradient(circle at 50% 50%, #f5a623 0 0.17rem, transparent 0.19rem) 0 50% / 1.3rem
				0.95rem repeat-x,
			linear-gradient(180deg, #ffffff, #eaf6f2);
		border-bottom: 1px solid rgba(120, 170, 160, 0.35);
		box-shadow: 0 0.14rem 0.3rem rgba(70, 120, 110, 0.14);
	}

	.sr-beam {
		position: absolute;
		top: -2.5rem;
		left: 1.8rem;
		width: 5.2rem;
		height: 17rem;
		background: linear-gradient(180deg, rgba(255, 246, 200, 0.62), rgba(255, 246, 200, 0));
		transform: rotate(26deg);
		filter: blur(0.3rem);
		z-index: 1;
		animation: sr-beam-breathe 6.5s ease-in-out infinite;
	}

	.sr-beam-2 {
		left: 6rem;
		width: 3rem;
		transform: rotate(31deg);
		opacity: 0.65;
		animation-delay: -3.2s;
	}

	@keyframes sr-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.95;
		}
	}

	.sr-window {
		position: absolute;
		top: 1.55rem;
		left: 1.25rem;
		width: 5.2rem;
		height: 5.6rem;
		border-radius: 2.6rem 2.6rem 0.45rem 0.45rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(180deg, #97d4f6 0%, #c9ebff 62%, #eef9ff 100%);
		box-shadow:
			0 0 0 1px #a9cfc9,
			0 0.3rem 0.6rem rgba(70, 110, 110, 0.28),
			inset 0 0.2rem 0.5rem rgba(255, 255, 255, 0.6);
		overflow: hidden;
		z-index: 2;
	}

	.sr-sun {
		position: absolute;
		top: 0.9rem;
		right: 0.62rem;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c2, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 1.3rem 0.3rem rgba(255, 210, 74, 0.85);
		animation: sr-sun-pulse 4.2s ease-in-out infinite;
	}

	@keyframes sr-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 1.1rem 0.2rem rgba(255, 210, 74, 0.75);
		}
		50% {
			transform: scale(1.08);
			box-shadow: 0 0 1.7rem 0.45rem rgba(255, 210, 74, 0.95);
		}
	}

	.sr-cloud {
		position: absolute;
		height: 0.5rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
	}

	.sr-cloud-1 {
		top: 2.5rem;
		left: 0.45rem;
		width: 1.8rem;
		box-shadow: 0.55rem 0.2rem 0 -0.06rem #ffffff;
		animation: sr-cloud-drift 9s ease-in-out infinite alternate;
	}

	.sr-cloud-2 {
		top: 3.7rem;
		left: 1.6rem;
		width: 1.3rem;
		box-shadow: 0.42rem 0.16rem 0 -0.06rem #ffffff;
		opacity: 0.8;
		animation: sr-cloud-drift 11s ease-in-out -4s infinite alternate-reverse;
	}

	@keyframes sr-cloud-drift {
		from {
			transform: translateX(-0.25rem);
		}
		to {
			transform: translateX(0.55rem);
		}
	}

	.sr-muntin-v {
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		margin-left: -0.08rem;
		background: #fffdf7;
	}

	.sr-muntin-h {
		position: absolute;
		left: 0;
		right: 0;
		top: 52%;
		height: 0.16rem;
		background: #fffdf7;
	}

	.sr-sill {
		position: absolute;
		top: 7.1rem;
		left: 0.75rem;
		width: 6.2rem;
		height: 0.46rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #f2c88f, #d0955a);
		box-shadow: 0 0.22rem 0.36rem rgba(80, 50, 20, 0.26);
		z-index: 3;
	}

	.sr-pot {
		position: absolute;
		left: 0.75rem;
		bottom: 0.42rem;
		width: 1.6rem;
		height: 1.15rem;
		border-radius: 0.22rem 0.22rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #e99362, #c2603a);
		box-shadow: inset 0 0.14rem 0 rgba(255, 220, 190, 0.5);
	}

	.sr-pot b {
		position: absolute;
		left: 0.62rem;
		bottom: 1rem;
		width: 0.42rem;
		height: 1.15rem;
		border-radius: 999px 999px 0 0;
		background: linear-gradient(180deg, #7cc27a, #4c9655);
		transform-origin: 50% 100%;
		animation: bath-sway 3.4s ease-in-out infinite;
	}

	.sr-pot b:nth-child(1) {
		transform: rotate(-26deg);
	}

	.sr-pot b:nth-child(2) {
		height: 1.4rem;
		animation-delay: -1.2s;
	}

	.sr-pot b:nth-child(3) {
		transform: rotate(26deg);
		animation-delay: -2s;
	}

	@keyframes bath-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.sr-mirror {
		position: absolute;
		top: 1.35rem;
		left: 6.9rem;
		width: 5.5rem;
		height: 5.5rem;
		border-radius: 50%;
		border: 0.36rem solid #f0b25c;
		background: radial-gradient(circle at 34% 28%, #ffffff 0%, #ddf1fa 52%, #b5d9ea 100%);
		box-shadow:
			0 0 0 0.14rem #fff6e4,
			0 0.3rem 0.6rem rgba(110, 80, 40, 0.26),
			inset 0 0 0 0.16rem rgba(255, 255, 255, 0.85);
		z-index: 2;
	}

	.sr-shine {
		position: absolute;
		top: 0.95rem;
		left: 0.85rem;
		width: 1.9rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.88);
		transform: rotate(-38deg);
		box-shadow: 0.55rem 0.95rem 0 -0.12rem rgba(255, 255, 255, 0.6);
	}

	.sr-shelf {
		position: absolute;
		top: 5.55rem;
		left: calc(50% + 3.2rem);
		width: 9.6rem;
		height: 0.5rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #e7b679, #b97c42);
		box-shadow:
			0 0.24rem 0.42rem rgba(80, 45, 15, 0.3),
			inset 0 0.1rem 0 rgba(255, 240, 215, 0.5);
		z-index: 3;
	}

	.sr-bottle {
		position: absolute;
		bottom: 0.46rem;
		display: block;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.24rem rgba(70, 45, 20, 0.24);
	}

	.sr-bottle::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: 38%;
		height: 0.34rem;
		border-radius: 0.1rem;
		background: rgba(255, 255, 255, 0.7);
	}

	.sr-bottle-1 {
		left: 0.6rem;
		width: 1.2rem;
		height: 2.5rem;
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #9bd8f4, #4fa6dd);
	}

	.sr-bottle-1::before {
		content: '';
		position: absolute;
		left: 0.26rem;
		top: -0.42rem;
		width: 0.7rem;
		height: 0.46rem;
		border-radius: 0.16rem 0.16rem 0 0;
		background: #3d8fc6;
		box-shadow: 0.42rem 0.08rem 0 -0.06rem #3d8fc6;
	}

	.sr-bottle-2 {
		left: 2.1rem;
		width: 1.55rem;
		height: 1.95rem;
		border-radius: 0.55rem 0.55rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #f9cdd5, #ee94a8);
	}

	.sr-bottle-2::before {
		content: '';
		position: absolute;
		left: 0.48rem;
		top: -0.32rem;
		width: 0.6rem;
		height: 0.36rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: #d97a90;
	}

	.sr-bottle-3 {
		left: 4rem;
		width: 1.3rem;
		height: 2.25rem;
		border-radius: 0.4rem 0.4rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #ffe9b0, #f5a623);
	}

	.sr-bottle-3::before {
		content: '';
		position: absolute;
		left: 0.2rem;
		top: -0.3rem;
		width: 0.9rem;
		height: 0.34rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: #d98a10;
	}

	.sr-bottle-4 {
		left: 5.65rem;
		width: 1.15rem;
		height: 1.5rem;
		border-radius: 50% 50% 0.3rem 0.3rem;
		background: linear-gradient(180deg, #c9b6f0, #9b7ed9);
	}

	.sr-towels {
		position: absolute;
		right: 0.35rem;
		bottom: 0.46rem;
		width: 2.2rem;
		height: 1.3rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff7ec 0 48%, #f4a3a3 48% 62%, #fff7ec 62% 100%);
		box-shadow:
			inset 0 0.12rem 0 #ffffff,
			0 0.16rem 0.26rem rgba(70, 45, 20, 0.24);
	}

	.sr-hang {
		position: absolute;
		right: 0.55rem;
		top: 0.95rem;
		width: 4.2rem;
		height: 7rem;
		z-index: 2;
	}

	.sr-rope {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.16rem;
		height: 2.2rem;
		margin-left: -0.08rem;
		background: repeating-linear-gradient(180deg, #c89a5e 0 0.18rem, #a3763f 0.18rem 0.32rem);
	}

	.sr-hang-pot {
		position: absolute;
		left: 1.05rem;
		top: 2.05rem;
		width: 2.1rem;
		height: 1.75rem;
		border-radius: 0.4rem 0.4rem 1rem 1rem;
		background: linear-gradient(180deg, #fff8ea 0 28%, #f5c56f 28% 46%, #fff8ea 46% 100%);
		box-shadow: 0 0.22rem 0.4rem rgba(80, 55, 25, 0.26);
	}

	.sr-leaf {
		position: absolute;
		top: 2.6rem;
		left: 2rem;
		width: 0.56rem;
		height: 3.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7cc27a, #4c9655);
		transform-origin: 50% 0;
		animation: sr-leaf-sway 4s ease-in-out infinite;
	}

	.sr-leaf-1 {
		transform: rotate(-42deg);
	}

	.sr-leaf-2 {
		height: 4rem;
		background: linear-gradient(180deg, #5da85f, #3f8448);
		animation-delay: -1.4s;
	}

	.sr-leaf-3 {
		transform: rotate(40deg);
		animation-delay: -2.6s;
	}

	@keyframes sr-leaf-sway {
		0%,
		100% {
			margin-left: -0.12rem;
		}
		50% {
			margin-left: 0.16rem;
		}
	}

	.sr-rug {
		position: absolute;
		left: 50%;
		bottom: 0.1rem;
		width: 30rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(140, 100, 55, 0.26), transparent 70%);
		z-index: 1;
	}

	.sr-tub {
		position: absolute;
		left: 50%;
		bottom: 0.95rem;
		width: 19.5rem;
		height: 7rem;
		transform: translateX(-50%);
		z-index: 2;
	}

	.sr-tub-shadow {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: -0.2rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(100, 70, 32, 0.34), transparent 70%);
	}

	.sr-body {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 2.05rem;
		bottom: 0.9rem;
		border-radius: 0.7rem 0.7rem 4.6rem 4.6rem / 0.7rem 0.7rem 2.9rem 2.9rem;
		background: linear-gradient(180deg, #ffffff 0%, #f3f9fa 42%, #d5e4e8 100%);
		border: 2px solid #a9cbd2;
		box-shadow:
			inset 0 -0.75rem 0.9rem rgba(105, 140, 155, 0.24),
			inset 0 0.45rem 0.55rem rgba(255, 255, 255, 0.95),
			inset 0.6rem 0 0.8rem rgba(255, 255, 255, 0.6),
			0 0.45rem 0.8rem rgba(60, 100, 120, 0.22);
		z-index: 2;
	}

	.sr-body::before {
		content: '';
		position: absolute;
		left: 16%;
		top: 24%;
		width: 3.2rem;
		height: 0.6rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.85);
		transform: rotate(-4deg);
	}

	.sr-body::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		width: 2.4rem;
		height: 0.5rem;
		margin-left: -1.2rem;
		border-radius: 999px;
		background: radial-gradient(circle at 50% 50%, #f5c56f 0 55%, transparent 58%);
		opacity: 0.75;
	}

	.sr-water {
		position: absolute;
		left: 1.05rem;
		right: 1.05rem;
		top: 1.72rem;
		height: 0.72rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #a5def5, #dcf4fe 25%, #86cdee 50%, #dcf4fe 75%, #a5def5);
		background-size: 200% 100%;
		z-index: 3;
		animation: sr-water-shimmer 5s linear infinite;
	}

	@keyframes sr-water-shimmer {
		from {
			background-position: 0% 50%;
		}
		to {
			background-position: 200% 50%;
		}
	}

	.sr-rim {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.12rem;
		height: 1.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #eef5f6 60%, #dbe8eb 100%);
		border: 2px solid #a9cbd2;
		box-shadow:
			0 0.26rem 0.45rem rgba(70, 105, 115, 0.26),
			inset 0 0.2rem 0 #ffffff;
		z-index: 4;
	}

	.sr-foot {
		position: absolute;
		bottom: 0;
		width: 1.5rem;
		height: 1.45rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #f2c878, #c88f3a 55%, #a56d24);
		box-shadow: 0 0.18rem 0.3rem rgba(80, 50, 10, 0.32);
		z-index: 3;
	}

	.sr-foot::after {
		content: '';
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		bottom: -0.12rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #b27a2a;
	}

	.sr-foot-l {
		left: 2.6rem;
	}

	.sr-foot-r {
		right: 2.6rem;
	}

	.sr-faucet {
		position: absolute;
		right: 1.05rem;
		top: 0.15rem;
		width: 3rem;
		height: 3.2rem;
		z-index: 6;
	}

	.sr-spout {
		position: absolute;
		left: 0.1rem;
		top: 0;
		width: 2.1rem;
		height: 1.5rem;
		border: 0.3rem solid #e3b25d;
		border-bottom: none;
		border-radius: 1.1rem 1.1rem 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 245, 210, 0.6);
	}

	.sr-spout::after {
		content: '';
		position: absolute;
		right: -0.32rem;
		top: 1.1rem;
		width: 0.62rem;
		height: 0.56rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: #d9a24d;
	}

	.sr-knob {
		position: absolute;
		bottom: 0.1rem;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background:
			linear-gradient(90deg, transparent 40%, rgba(120, 70, 15, 0.5) 40% 60%, transparent 60%),
			linear-gradient(0deg, transparent 40%, rgba(120, 70, 15, 0.5) 40% 60%, transparent 60%),
			radial-gradient(circle at 35% 30%, #ffe7ad, #e3b25d 60%, #b9802f);
		box-shadow: 0 0.12rem 0.2rem rgba(90, 55, 15, 0.32);
	}

	.sr-knob-l {
		left: 0;
	}

	.sr-knob-r {
		left: 1.05rem;
	}

	.sr-foam {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff 0 45%, #e4f4fd 72%, #b9e0f2 100%);
		border: 1.5px solid #9fd0e6;
		box-shadow: 0 0.12rem 0.25rem rgba(90, 130, 150, 0.2);
		z-index: 6;
		animation: sr-foam-bob 4s ease-in-out infinite;
	}

	.sr-foam::before {
		content: '';
		position: absolute;
		left: 20%;
		top: 20%;
		width: 26%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
	}

	.sr-foam-1 {
		bottom: 6.35rem;
		left: calc(50% - 5.9rem);
		width: 1.75rem;
		height: 1.75rem;
	}

	.sr-foam-2 {
		bottom: 6.95rem;
		left: calc(50% - 4.5rem);
		width: 1.15rem;
		height: 1.15rem;
		animation-delay: -1.4s;
	}

	.sr-foam-3 {
		bottom: 6.45rem;
		left: calc(50% + 4.5rem);
		width: 1.65rem;
		height: 1.65rem;
		animation-delay: -2.2s;
	}

	.sr-foam-4 {
		bottom: 6.1rem;
		left: calc(50% + 5.9rem);
		width: 1.05rem;
		height: 1.05rem;
		animation-delay: -0.7s;
	}

	@keyframes sr-foam-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.14rem) scale(1.04);
		}
	}

	.sr-steam {
		position: absolute;
		bottom: 8.1rem;
		width: 0.95rem;
		height: 2.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.92));
		filter: blur(1px);
		z-index: 7;
		animation: sr-steam-rise 3.8s ease-in-out infinite;
	}

	.sr-steam-1 {
		left: calc(50% - 3.4rem);
	}

	.sr-steam-2 {
		left: calc(50% + 0.1rem);
		height: 3rem;
		animation-delay: -1.3s;
	}

	.sr-steam-3 {
		left: calc(50% + 3.1rem);
		animation-delay: -2.5s;
	}

	@keyframes sr-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.85);
		}
		35% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.9rem) scale(1.18);
		}
	}

	.sr-duck {
		position: absolute;
		left: calc(50% - 8.95rem);
		bottom: 6.6rem;
		width: 2.55rem;
		height: 1.85rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 70% 30%, #4a342e 0 0.075rem, transparent 0.085rem),
			radial-gradient(circle at 36% 28%, #fff3b0, #ffd24a 58%, #f5a623 95%);
		box-shadow: 0 0.16rem 0.32rem rgba(140, 90, 20, 0.28);
		z-index: 8;
		animation: sr-duck-bob 3s ease-in-out infinite;
	}

	.sr-duck::after {
		content: '';
		position: absolute;
		left: 22%;
		top: 46%;
		width: 42%;
		height: 36%;
		border-radius: 50%;
		background: rgba(255, 244, 190, 0.75);
	}

	.sr-duck i {
		position: absolute;
		top: 0.32rem;
		right: -0.42rem;
		width: 0.8rem;
		height: 0.46rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
		z-index: 2;
	}

	@keyframes sr-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.22rem) rotate(3deg);
		}
	}

	.sr-drip {
		position: absolute;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
		background: #8fd0f0;
		z-index: 7;
		animation: sr-drip-fall 2.6s ease-in infinite;
	}

	.sr-drip-1 {
		left: calc(50% - 8.55rem);
		bottom: 7.5rem;
	}

	.sr-drip-2 {
		left: calc(50% - 8.55rem);
		bottom: 8.4rem;
		animation-delay: -1.3s;
	}

	@keyframes sr-drip-fall {
		0% {
			opacity: 0;
			transform: translateY(0) scale(0.7);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(1.1rem) scale(1);
		}
	}

	.sr-mat {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		bottom: 0.32rem;
		height: 0.82rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #f7c7cf 0 0.9rem, #fff7ec 0.9rem 1.8rem);
		border: 1.5px solid #e6aebb;
		box-shadow: 0 0.2rem 0.35rem rgba(90, 50, 30, 0.2);
		z-index: 5;
	}

	.sr-drop {
		position: absolute;
		left: 50%;
		bottom: 2.7rem;
		z-index: 9;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 10.4rem;
		padding: 0.36rem 0.95rem 0.36rem 0.42rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffefb, #fff3dd);
		border: 2px dashed #e0a24a;
		box-shadow:
			0 0.26rem 0 #c88f4f,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
			inset 0 0.12rem 0 #ffffff;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.sr-drop.waiting {
		animation: sr-drop-pulse 2.4s ease-in-out infinite;
	}

	.sr-drop.hot {
		border-style: solid;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf4, #ffe2a8);
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.42),
			0 0 1.4rem rgba(255, 205, 95, 0.75),
			0 0.5rem 0.9rem rgba(110, 70, 20, 0.32);
		animation: none;
		transform: translateX(-50%) scale(1.07);
	}

	@keyframes sr-drop-pulse {
		0%,
		100% {
			transform: translateX(-50%) scale(1);
			box-shadow:
				0 0.26rem 0 #c88f4f,
				0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
				0 0 0 0 rgba(245, 166, 35, 0);
		}
		50% {
			transform: translateX(-50%) scale(1.03);
			box-shadow:
				0 0.26rem 0 #c88f4f,
				0 0.45rem 0.7rem rgba(80, 45, 15, 0.28),
				0 0 0 0.34rem rgba(245, 166, 35, 0.24);
		}
	}

	.sr-drop-badge {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffd67a, #f5a623 62%, #d98a10);
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5),
			0 0.18rem 0.3rem rgba(130, 80, 10, 0.35);
	}

	.sr-drop-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.12;
		text-align: left;
	}

	.sr-drop-copy strong {
		font-size: 0.84rem;
		color: #6a4527;
	}

	.sr-drop-copy small {
		font-size: 0.62rem;
		font-weight: 700;
		color: #9a6a2a;
	}

	.sr-drop-arrow {
		font-size: 1.05rem;
		font-weight: 800;
		color: #e08d16;
		animation: sr-arrow-bob 1.4s ease-in-out infinite;
	}

	@keyframes sr-arrow-bob {
		0%,
		100% {
			transform: translateY(-0.1rem);
		}
		50% {
			transform: translateY(0.14rem);
		}
	}

	.sr-bunny-wrap {
		position: absolute;
		left: max(0.5rem, calc(50% - 14.9rem));
		bottom: 0.95rem;
		width: 5.4rem;
		height: 5.4rem;
		z-index: 8;
		pointer-events: none;
	}

	.sr-bunny-shadow {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.05rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(90, 60, 30, 0.32), transparent 70%);
	}

	.sr-bunny {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.sr-seq {
		margin: 0.55rem auto 0.5rem;
		width: fit-content;
		max-width: calc(100% - 1.4rem);
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f3d3a2, #d9a15e);
		border: 2px solid #b9803f;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 244, 220, 0.6),
			0 0.22rem 0.4rem rgba(90, 55, 20, 0.22);
	}

	.sr-caddy {
		position: relative;
		margin: 0 0.7rem 0.7rem;
		padding: 0.8rem 0.6rem 0.75rem;
		border-radius: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 238, 210, 0.12) 0 0.3rem,
				transparent 0.3rem 1.5rem
			),
			linear-gradient(180deg, #dfa96b 0%, #c58a4c 45%, #a86d35 100%);
		border: 2px solid #96602c;
		box-shadow:
			0 0.36rem 0 #7f4f22,
			0 0.65rem 0.9rem rgba(80, 45, 15, 0.28),
			inset 0 0.18rem 0 rgba(255, 240, 215, 0.45);
	}

	.sr-caddy-lip {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0.22rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #b87b42, #8f5a2a);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.3);
	}

	.sr-caddy-rope {
		position: absolute;
		top: 50%;
		width: 0.85rem;
		height: 2.6rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: repeating-linear-gradient(0deg, #ecd6ae 0 0.2rem, #b99057 0.2rem 0.4rem);
		box-shadow: inset 0 0 0 2px rgba(110, 70, 30, 0.22);
		z-index: 0;
	}

	.sr-caddy-rope-l {
		left: -0.5rem;
	}

	.sr-caddy-rope-r {
		right: -0.5rem;
	}

	.sr-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		max-width: 40rem;
		margin: 0 auto;
	}

	.sr-card {
		flex: 1 1 5.2rem;
		max-width: 7.4rem;
		min-height: 6.7rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		padding: 0.62rem 0.3rem 0.45rem;
		border-radius: 1.05rem;
		border: 2px solid #e7d6b9;
		background: linear-gradient(180deg, #fffefb 0%, #fff8ea 62%, #f6e9d4 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(190, 160, 115, 0.35),
			0 0.3rem 0 #cfb28a,
			0 0.5rem 0.7rem rgba(70, 40, 10, 0.28);
		cursor: grab;
		touch-action: none;
	}

	.sr-card:hover:not(:disabled),
	.sr-card.lift {
		transform: translateY(-0.36rem) rotate(-1.5deg) scale(1.03);
		border-color: #f0c98a;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(190, 160, 115, 0.35),
			0 0.42rem 0 #cfb28a,
			0 0.8rem 1.1rem rgba(70, 40, 10, 0.32);
		z-index: 7;
	}

	.sr-card:active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.98);
		cursor: grabbing;
	}

	.sr-card.dragging {
		opacity: 0.32;
		border-style: dashed;
		border-color: #f5a623;
		box-shadow: inset 0 0 0 2px rgba(245, 166, 35, 0.35);
		transform: scale(0.96);
	}

	.sr-card.good {
		z-index: 9;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffe9be);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0 1.4rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.8rem rgba(140, 90, 20, 0.3);
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sr-card.good::after {
		content: '';
		position: absolute;
		inset: -0.55rem;
		border-radius: 1.5rem;
		border: 3px solid rgba(245, 166, 35, 0.6);
		animation: bath-ring-ripple 760ms ease-out both;
		pointer-events: none;
	}

	.sr-card.wrong {
		z-index: 9;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fffefb, #ffe3e0);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.4rem 0.8rem rgba(120, 40, 35, 0.26);
		animation: bath-option-wobble 440ms ease-in-out 1;
	}

	.sr-grip {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: 1.5rem;
		height: 0.34rem;
		margin-left: -0.75rem;
		background: radial-gradient(circle, #d8bb92 0 0.07rem, transparent 0.08rem) 0 50% / 0.38rem
			0.34rem repeat-x;
		opacity: 0.9;
	}

	.sr-card-art {
		width: 3.3rem;
		height: 3.3rem;
		padding: 0.16rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f6fcff, #dbeff8 68%, #c3e2f0);
		box-shadow:
			inset 0 0.14rem 0.25rem rgba(110, 150, 170, 0.28),
			0 0.1rem 0 #ffffff;
	}

	.sr-card .sr-card-word {
		font-size: 0.72rem;
		color: #6a4527;
		letter-spacing: 0.01em;
	}

	.sr-ghost {
		position: fixed;
		z-index: 200;
		pointer-events: none;
		transform: translate(-50%, -62%);
	}

	.sr-ghost-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.14rem;
		width: 5.6rem;
		padding: 0.45rem 0.3rem 0.4rem;
		border-radius: 1.05rem;
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff1d8);
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.35),
			0 0.8rem 1.2rem rgba(70, 40, 10, 0.35);
		transform: rotate(-5deg) scale(1.08);
	}

	.sr-ghost-art {
		display: block;
		width: 3.2rem;
		height: 3.2rem;
		padding: 0.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f6fcff, #dbeff8 68%, #c3e2f0);
	}

	.sr-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sr-ghost-word {
		font-size: 0.72rem;
		font-weight: 800;
		color: #6a4527;
	}

	.sr-done {
		background: linear-gradient(180deg, #e4f6f0 0%, #fff8e6 55%, #ffe9d6 100%);
	}

	.sr-done .bath-win-badge {
		background: rgba(245, 166, 35, 0.2);
	}

	.sr-done .bath-done-note {
		color: #a8641c;
	}
	/* ── B — Twilight spa caddy (tw-) ──────────────────────────────────────── */
	.tw-stage {
		background: linear-gradient(180deg, #241d4c, #33295f);
		border-color: #55459a;
	}

	.tw-world {
		position: relative;
	}

	.tw-scene {
		position: relative;
		height: 14rem;
		overflow: hidden;
		pointer-events: none;
		background:
			radial-gradient(circle at 82% 16%, rgba(255, 200, 130, 0.24), transparent 36%),
			radial-gradient(circle at 14% 26%, rgba(140, 160, 255, 0.22), transparent 34%),
			linear-gradient(
				180deg,
				transparent 0 11.55rem,
				rgba(255, 214, 150, 0.24) 11.55rem 11.78rem,
				transparent 11.78rem
			),
			linear-gradient(180deg, transparent 0 11.78rem, #2b2156 11.78rem 100%),
			repeating-linear-gradient(0deg, rgba(255, 220, 170, 0.08) 0 1.5px, transparent 1.5px 2.6rem),
			repeating-linear-gradient(90deg, rgba(255, 220, 170, 0.08) 0 1.5px, transparent 1.5px 2.6rem),
			linear-gradient(180deg, #1b1640 0%, #2a2259 36%, #48367d 64%, #7a4f93 82%, #4d397c 82%);
	}

	.tw-stars {
		position: absolute;
		inset: 0;
		z-index: 1;
	}

	.tw-stars i {
		position: absolute;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.4rem rgba(255, 240, 200, 0.8);
		animation: tw-twinkle 3.2s ease-in-out infinite;
	}

	.tw-stars i:nth-child(1) {
		top: 1.1rem;
		left: 44%;
	}

	.tw-stars i:nth-child(2) {
		top: 2.4rem;
		left: 29%;
		animation-delay: -0.8s;
	}

	.tw-stars i:nth-child(3) {
		top: 0.9rem;
		left: 58%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -1.6s;
	}

	.tw-stars i:nth-child(4) {
		top: 3.6rem;
		left: 8%;
		animation-delay: -2.2s;
	}

	.tw-stars i:nth-child(5) {
		top: 4.4rem;
		left: 36%;
		width: 0.15rem;
		height: 0.15rem;
		animation-delay: -0.4s;
	}

	.tw-stars i:nth-child(6) {
		top: 1.4rem;
		right: 30%;
		animation-delay: -2.8s;
	}

	.tw-stars i:nth-child(7) {
		top: 5.1rem;
		right: 6%;
		width: 0.17rem;
		height: 0.17rem;
		animation-delay: -1.2s;
	}

	.tw-stars i:nth-child(8) {
		top: 6.4rem;
		left: 24%;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -2s;
	}

	@keyframes tw-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.2);
		}
	}

	.tw-window {
		position: absolute;
		top: 1.5rem;
		left: 1.25rem;
		width: 5rem;
		height: 5.8rem;
		border-radius: 2.5rem 2.5rem 0.45rem 0.45rem;
		border: 0.3rem solid #f0d9b0;
		background: linear-gradient(180deg, #131a4a 0%, #2a2f7a 48%, #6a4f9e 82%, #b06a9a 100%);
		box-shadow:
			0 0 0 0.22rem rgba(150, 130, 230, 0.35),
			0 0.35rem 0.7rem rgba(5, 2, 25, 0.5),
			inset 0 0 1.2rem rgba(120, 110, 230, 0.4);
		overflow: hidden;
		z-index: 2;
	}

	.tw-moon {
		position: absolute;
		top: 0.95rem;
		right: 0.85rem;
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fffbe6, #ffe39a 58%, #f5c25c);
		box-shadow: 0 0 1.3rem 0.2rem rgba(255, 227, 154, 0.75);
		animation: tw-moon-glow 4.4s ease-in-out infinite;
	}

	.tw-moon::after {
		content: '';
		position: absolute;
		left: -0.42rem;
		top: -0.26rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #1c2258;
	}

	@keyframes tw-moon-glow {
		0%,
		100% {
			box-shadow: 0 0 1.1rem 0.15rem rgba(255, 227, 154, 0.65);
		}
		50% {
			box-shadow: 0 0 1.6rem 0.32rem rgba(255, 227, 154, 0.9);
		}
	}

	.tw-hill {
		position: absolute;
		bottom: -0.5rem;
		border-radius: 50% 50% 0 0;
		background: #201b52;
	}

	.tw-hill-1 {
		left: -1.2rem;
		width: 4.2rem;
		height: 1.7rem;
	}

	.tw-hill-2 {
		right: -1rem;
		width: 3.8rem;
		height: 1.3rem;
		background: #2a2360;
	}

	.tw-string {
		position: absolute;
		top: 1.35rem;
		left: 21%;
		right: 17%;
		height: 2.2rem;
		border-top: 2px solid rgba(255, 230, 190, 0.42);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		z-index: 3;
	}

	.tw-string i {
		position: absolute;
		width: 0.66rem;
		height: 0.82rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 40% 32%, #fff6d8, #ffc86b 62%, #e08d2a);
		box-shadow: 0 0 0.75rem 0.18rem rgba(255, 190, 90, 0.75);
		animation: tw-bulb-flicker 3.4s ease-in-out infinite;
	}

	.tw-string i:nth-child(1) {
		left: 3%;
		top: 0.18rem;
	}

	.tw-string i:nth-child(2) {
		left: 17%;
		top: 0.8rem;
		animation-delay: -0.5s;
		background: radial-gradient(circle at 40% 32%, #ffeef4, #ff9fbd 62%, #d9628a);
		box-shadow: 0 0 0.75rem 0.18rem rgba(255, 150, 185, 0.7);
	}

	.tw-string i:nth-child(3) {
		left: 32%;
		top: 1.18rem;
		animation-delay: -1s;
		background: radial-gradient(circle at 40% 32%, #e9fffd, #7fe0dc 62%, #2fa7a8);
		box-shadow: 0 0 0.75rem 0.18rem rgba(110, 220, 220, 0.65);
	}

	.tw-string i:nth-child(4) {
		left: 47%;
		top: 1.34rem;
		animation-delay: -1.5s;
	}

	.tw-string i:nth-child(5) {
		left: 61%;
		top: 1.18rem;
		animation-delay: -2s;
		background: radial-gradient(circle at 40% 32%, #ffeef4, #ff9fbd 62%, #d9628a);
		box-shadow: 0 0 0.75rem 0.18rem rgba(255, 150, 185, 0.7);
	}

	.tw-string i:nth-child(6) {
		left: 76%;
		top: 0.8rem;
		animation-delay: -2.5s;
		background: radial-gradient(circle at 40% 32%, #e9fffd, #7fe0dc 62%, #2fa7a8);
		box-shadow: 0 0 0.75rem 0.18rem rgba(110, 220, 220, 0.65);
	}

	.tw-string i:nth-child(7) {
		left: 90%;
		top: 0.18rem;
		animation-delay: -3s;
	}

	@keyframes tw-bulb-flicker {
		0%,
		100% {
			opacity: 0.82;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.tw-mirror {
		position: absolute;
		top: 1.4rem;
		left: calc(50% - 2.1rem);
		width: 4.2rem;
		height: 5.2rem;
		border-radius: 50%;
		border: 0.3rem solid #f0c98a;
		background: radial-gradient(
			circle at 34% 28%,
			#fdf8ff 0%,
			#cdb9f2 42%,
			#8a74c8 78%,
			#5a479a 100%
		);
		box-shadow:
			0 0 0 0.16rem rgba(255, 226, 180, 0.35),
			0 0 1.6rem rgba(255, 205, 130, 0.35),
			inset 0 0 0 0.14rem rgba(255, 255, 255, 0.55);
		z-index: 2;
	}

	.tw-mirror::before {
		content: '';
		position: absolute;
		top: 0.85rem;
		left: 0.75rem;
		width: 1.5rem;
		height: 0.42rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		transform: rotate(-36deg);
		box-shadow: 0.42rem 0.8rem 0 -0.1rem rgba(255, 255, 255, 0.5);
	}

	.tw-sconce {
		position: absolute;
		top: 3.1rem;
		width: 1.05rem;
		height: 1.45rem;
		border-radius: 50% 50% 40% 40%;
		background: radial-gradient(circle at 50% 32%, #fff6d6, #ffc86b 56%, #e08d2a);
		box-shadow: 0 0 1.5rem 0.55rem rgba(255, 190, 90, 0.55);
		z-index: 2;
		animation: tw-sconce-glow 3.8s ease-in-out infinite;
	}

	.tw-sconce::before {
		content: '';
		position: absolute;
		left: 0.32rem;
		bottom: -0.45rem;
		width: 0.4rem;
		height: 0.55rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(180deg, #f2cf8e, #a8773a);
	}

	.tw-sconce-l {
		left: calc(50% - 4.3rem);
	}

	.tw-sconce-r {
		left: calc(50% + 3.25rem);
		animation-delay: -1.9s;
	}

	@keyframes tw-sconce-glow {
		0%,
		100% {
			box-shadow: 0 0 1.3rem 0.45rem rgba(255, 190, 90, 0.48);
		}
		50% {
			box-shadow: 0 0 1.9rem 0.7rem rgba(255, 190, 90, 0.68);
		}
	}

	.tw-shelf {
		position: absolute;
		top: 5.65rem;
		right: 1.3rem;
		width: 9.8rem;
		height: 0.46rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #6a54a8, #31245e);
		box-shadow:
			0 0.24rem 0.42rem rgba(5, 2, 25, 0.5),
			inset 0 0.1rem 0 rgba(200, 180, 255, 0.4);
		z-index: 3;
	}

	.tw-candle {
		position: absolute;
		bottom: 0.42rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #fff6e6, #e6d3f0 70%, #c6b2df);
		box-shadow: inset -0.18rem 0 0 rgba(140, 115, 190, 0.35);
	}

	.tw-candle::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.42rem;
		height: 0.66rem;
		margin-left: -0.21rem;
		border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
		background: radial-gradient(circle at 50% 68%, #fff8d8, #ffc54a 55%, #f08a2a);
		box-shadow: 0 0 0.7rem 0.22rem rgba(255, 190, 80, 0.75);
		transform-origin: 50% 100%;
		animation: tw-flame 1.6s ease-in-out infinite;
	}

	.tw-candle-1 {
		left: 0.55rem;
		width: 0.95rem;
		height: 1.6rem;
	}

	.tw-candle-2 {
		left: 1.85rem;
		width: 0.85rem;
		height: 2.15rem;
	}

	.tw-candle-2::before {
		animation-delay: -0.6s;
	}

	.tw-candle-3 {
		left: 3rem;
		width: 0.95rem;
		height: 1.25rem;
	}

	.tw-candle-3::before {
		animation-delay: -1.1s;
	}

	@keyframes tw-flame {
		0%,
		100% {
			transform: scaleY(1) rotate(-3deg);
		}
		50% {
			transform: scaleY(1.14) rotate(3deg);
		}
	}

	.tw-bottle {
		position: absolute;
		bottom: 0.42rem;
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.24rem rgba(5, 2, 25, 0.45);
	}

	.tw-bottle-1 {
		left: 4.45rem;
		width: 1.2rem;
		height: 2.45rem;
		background: linear-gradient(180deg, #a8ece8, #3fa9a6);
	}

	.tw-bottle-1::before {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.36rem;
		width: 0.6rem;
		height: 0.38rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: #2b8a88;
	}

	.tw-towel-stack {
		position: absolute;
		right: 0.5rem;
		bottom: 0.42rem;
		width: 2.3rem;
		height: 1.5rem;
		border-radius: 0.35rem;
		background: linear-gradient(
			180deg,
			#fff3e2 0 32%,
			#f4a3c0 32% 50%,
			#cdb9f2 50% 66%,
			#fff3e2 66% 100%
		);
		box-shadow:
			inset 0 0.1rem 0 #ffffff,
			0 0.16rem 0.26rem rgba(5, 2, 25, 0.45);
	}

	.tw-plant {
		position: absolute;
		left: 0.7rem;
		bottom: 1rem;
		width: 4.2rem;
		height: 5.6rem;
		z-index: 3;
	}

	.tw-pot {
		position: absolute;
		left: 0.95rem;
		bottom: 0;
		width: 2.2rem;
		height: 2rem;
		border-radius: 0.35rem 0.35rem 0.8rem 0.8rem;
		background: linear-gradient(180deg, #ffd9a8 0 20%, #c8834e 20% 100%);
		box-shadow: 0 0.22rem 0.4rem rgba(5, 2, 25, 0.45);
	}

	.tw-leaf {
		position: absolute;
		left: 2rem;
		bottom: 1.75rem;
		width: 0.62rem;
		height: 3rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: linear-gradient(180deg, #7fd6b8, #2f8a7a);
		transform-origin: 50% 100%;
		animation: tw-leaf-sway 4.4s ease-in-out infinite;
	}

	.tw-leaf-1 {
		transform: rotate(-32deg);
	}

	.tw-leaf-2 {
		height: 3.8rem;
		background: linear-gradient(180deg, #5cc6a4, #22756c);
		animation-delay: -1.2s;
	}

	.tw-leaf-3 {
		transform: rotate(30deg);
		animation-delay: -2.3s;
	}

	.tw-leaf-4 {
		height: 2.4rem;
		transform: rotate(58deg);
		animation-delay: -0.6s;
	}

	@keyframes tw-leaf-sway {
		0%,
		100% {
			margin-left: -0.16rem;
		}
		50% {
			margin-left: 0.16rem;
		}
	}

	.tw-glow {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 24rem;
		height: 8rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 185, 110, 0.32), transparent 70%);
		z-index: 1;
	}

	.tw-mat {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 0.4rem;
		height: 0.66rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #3d6f86 0 0.8rem, #274c62 0.8rem 1.6rem);
		border: 1.5px solid #5c9cb8;
		opacity: 0.85;
		z-index: 4;
	}

	.tw-tub {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 18.5rem;
		height: 6.9rem;
		transform: translateX(-50%);
		z-index: 3;
	}

	.tw-tub-shadow {
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: -0.2rem;
		height: 1.15rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(5, 2, 25, 0.6), transparent 70%);
	}

	.tw-tub-body {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 2.3rem;
		bottom: 0.95rem;
		border-radius: 0.8rem 0.8rem 4.4rem 4.4rem / 0.8rem 0.8rem 2.8rem 2.8rem;
		background: linear-gradient(180deg, #fdf6ff 0%, #e6d9f5 45%, #b19bd3 100%);
		border: 2px solid #7f6cb0;
		box-shadow:
			inset 0 -0.7rem 0.9rem rgba(60, 40, 110, 0.38),
			inset 0.5rem 0 0.8rem rgba(255, 255, 255, 0.55),
			inset 0 0.32rem 0 rgba(255, 220, 170, 0.45),
			0 0.45rem 0.8rem rgba(5, 2, 25, 0.5);
		z-index: 2;
	}

	.tw-tub-body::before {
		content: '';
		position: absolute;
		left: 16%;
		top: 26%;
		width: 3rem;
		height: 0.55rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.75);
		transform: rotate(-4deg);
	}

	.tw-tub-rim {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.45rem;
		height: 1.25rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #ece2fa 60%, #cbb8e6 100%);
		border: 2px solid #7f6cb0;
		box-shadow:
			0 0.26rem 0.5rem rgba(5, 2, 25, 0.45),
			inset 0 0.18rem 0 #ffffff;
		z-index: 4;
	}

	.tw-foam {
		position: absolute;
		z-index: 5;
		border-radius: 999px;
		border: 1.5px solid #b6c2f0;
		background-color: #eef3ff;
		background-image:
			radial-gradient(circle at 12% 68%, #ffffff 0 0.6rem, transparent 0.62rem),
			radial-gradient(circle at 30% 44%, #ffffff 0 0.76rem, transparent 0.78rem),
			radial-gradient(circle at 50% 64%, #ffffff 0 0.68rem, transparent 0.7rem),
			radial-gradient(circle at 70% 42%, #ffffff 0 0.78rem, transparent 0.8rem),
			radial-gradient(circle at 88% 66%, #ffffff 0 0.6rem, transparent 0.62rem),
			linear-gradient(180deg, #ffffff, #dfe8ff);
		box-shadow:
			inset 0 -0.22rem 0.35rem rgba(120, 130, 210, 0.32),
			0 0.22rem 0.45rem rgba(5, 2, 25, 0.4);
		animation: tw-foam-breathe 4.6s ease-in-out infinite;
	}

	.tw-foam-a {
		left: 0.9rem;
		right: 0.9rem;
		top: 0.85rem;
		height: 1.5rem;
	}

	.tw-foam-b {
		left: 2.4rem;
		width: 4.4rem;
		top: 0.32rem;
		height: 1.15rem;
		transform: rotate(-2deg);
		animation-delay: -1.5s;
	}

	.tw-foam-c {
		right: 2.2rem;
		width: 4.2rem;
		top: 0.4rem;
		height: 1.1rem;
		transform: rotate(2deg);
		animation-delay: -3s;
	}

	@keyframes tw-foam-breathe {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.05);
		}
	}

	.tw-tub-foot {
		position: absolute;
		bottom: 0;
		width: 0.9rem;
		height: 1.2rem;
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #ffe099, #d99a3a 58%, #a86a1e);
		box-shadow: 0 0.16rem 0.3rem rgba(5, 2, 25, 0.5);
		z-index: 3;
	}

	.tw-tub-foot-l {
		left: 2.5rem;
	}

	.tw-tub-foot-r {
		right: 2.5rem;
	}

	.tw-duck {
		position: absolute;
		left: calc(50% - 8.1rem);
		bottom: 6.55rem;
		width: 2.2rem;
		height: 1.6rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 70% 30%, #4a342e 0 0.07rem, transparent 0.08rem),
			radial-gradient(circle at 36% 28%, #fff3b0, #ffd24a 58%, #f5a623 95%);
		box-shadow: 0 0 0.9rem rgba(255, 190, 80, 0.55);
		z-index: 6;
		animation: tw-duck-bob 3.2s ease-in-out infinite;
	}

	.tw-duck::after {
		content: '';
		position: absolute;
		left: 22%;
		top: 46%;
		width: 42%;
		height: 36%;
		border-radius: 50%;
		background: rgba(255, 244, 190, 0.75);
	}

	.tw-duck i {
		position: absolute;
		top: 0.28rem;
		right: -0.36rem;
		width: 0.72rem;
		height: 0.4rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
		z-index: 2;
	}

	@keyframes tw-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.2rem) rotate(3deg);
		}
	}

	.tw-steam {
		position: absolute;
		bottom: 7.9rem;
		width: 1.1rem;
		height: 2.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 240, 225, 0), rgba(255, 240, 225, 0.82));
		filter: blur(2px);
		z-index: 6;
		animation: tw-steam-rise 4.4s ease-in-out infinite;
	}

	.tw-steam-1 {
		left: calc(50% - 4.3rem);
	}

	.tw-steam-2 {
		left: calc(50% - 1.2rem);
		height: 3.4rem;
		animation-delay: -1.2s;
	}

	.tw-steam-3 {
		left: calc(50% + 1.9rem);
		animation-delay: -2.4s;
	}

	.tw-steam-4 {
		left: calc(50% + 4.6rem);
		height: 2.4rem;
		animation-delay: -3.3s;
	}

	@keyframes tw-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.85);
		}
		35% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateY(-2.2rem) scale(1.2);
		}
	}

	.tw-bubble {
		position: absolute;
		z-index: 4;
		border-radius: 50%;
		background: radial-gradient(
			circle at 32% 28%,
			rgba(255, 255, 255, 0.95),
			rgba(200, 210, 255, 0.25) 42%,
			rgba(150, 160, 255, 0.42) 100%
		);
		border: 1px solid rgba(220, 225, 255, 0.6);
		box-shadow: inset -0.15rem -0.2rem 0.3rem rgba(120, 120, 230, 0.35);
		animation: tw-bubble-rise 7s linear infinite;
	}

	.tw-bubble-1 {
		left: 7%;
		bottom: 3rem;
		width: 1.2rem;
		height: 1.2rem;
		animation-delay: -1s;
	}

	.tw-bubble-2 {
		left: 78%;
		bottom: 4.2rem;
		width: 1.4rem;
		height: 1.4rem;
		animation-delay: -4.5s;
	}

	.tw-bubble-3 {
		left: 89%;
		bottom: 2.4rem;
		width: 0.8rem;
		height: 0.8rem;
		animation-delay: -2.4s;
		animation-duration: 8s;
	}

	.tw-bubble-4 {
		left: 13%;
		bottom: 1.2rem;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: -5.6s;
		animation-duration: 8.5s;
	}

	.tw-bubble-5 {
		left: 70%;
		bottom: 7.4rem;
		width: 0.65rem;
		height: 0.65rem;
		animation-delay: -0.6s;
		animation-duration: 6.4s;
	}

	@keyframes tw-bubble-rise {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.8);
		}
		15% {
			opacity: 0.9;
		}
		100% {
			opacity: 0;
			transform: translate(1.2rem, -10.5rem) scale(1.1);
		}
	}

	.tw-bunny {
		position: absolute;
		left: calc(50% + 6.35rem);
		bottom: 3.55rem;
		width: 4.3rem;
		height: 4.3rem;
		z-index: 8;
		pointer-events: none;
	}

	.tw-seq {
		position: relative;
		z-index: 8;
		margin: 0.6rem auto 0.1rem;
		width: fit-content;
		max-width: calc(100% - 1.4rem);
		padding: 0.32rem 0.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #3d3078, #2a2158);
		border: 2px solid #6a58b8;
		box-shadow:
			inset 0 0.14rem 0 rgba(180, 160, 255, 0.35),
			0 0.25rem 0.5rem rgba(8, 4, 30, 0.5);
	}

	.tw-seq .tw-slot {
		width: 3rem;
		height: 3rem;
		border: 2px dashed #8a7ad0;
		background: rgba(255, 255, 255, 0.1);
		color: #e3dbff;
		font-size: 0.86rem;
	}

	.tw-seq .tw-slot.full {
		border-style: solid;
		border-color: #f5a623;
		background: #fff4de;
		box-shadow: 0 0 0 0.16rem rgba(245, 166, 35, 0.3);
	}

	.tw-seq .tw-slot.next {
		border-color: transparent;
		background: transparent;
		box-shadow: none;
		animation: none;
	}

	.tw-drop {
		position: absolute;
		inset: -2px;
		display: grid;
		place-items: center;
		padding: 0;
		border-radius: 50%;
		border: 2px dashed #ffd166;
		background: radial-gradient(
			circle at 35% 30%,
			rgba(255, 240, 200, 0.3),
			rgba(88, 68, 168, 0.55)
		);
		color: #ffe9b8;
		font: inherit;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background 180ms ease,
			border-color 180ms ease;
	}

	.tw-drop::before {
		content: '';
		position: absolute;
		inset: -0.32rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 209, 102, 0.5);
		pointer-events: none;
		animation: tw-drop-ring 1.9s ease-out infinite;
	}

	.tw-drop:disabled {
		cursor: default;
	}

	.tw-drop.ready {
		border-style: solid;
		border-color: #f5a623;
		background: radial-gradient(circle at 35% 30%, #fffdf4, #ffdf9c);
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.48),
			0 0 1.4rem rgba(255, 205, 95, 0.95);
		transform: scale(1.06);
	}

	.tw-drop.ready::after {
		content: '';
		position: absolute;
		inset: -0.42rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 205, 95, 0.85);
		pointer-events: none;
		animation: tw-drop-breathe 1.4s ease-in-out infinite;
	}

	.tw-drop.nudge {
		animation: bath-option-wobble 360ms ease-in-out 1;
	}

	.tw-drop-art {
		display: block;
		width: 74%;
		height: 74%;
		pointer-events: none;
	}

	.tw-drop-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tw-drop-n {
		font-size: 1.05rem;
		font-weight: 800;
		pointer-events: none;
	}

	@keyframes tw-drop-ring {
		0% {
			opacity: 0.85;
			transform: scale(0.92);
		}
		100% {
			opacity: 0;
			transform: scale(1.32);
		}
	}

	@keyframes tw-drop-breathe {
		0%,
		100% {
			opacity: 0.95;
			transform: scale(0.93);
		}
		50% {
			opacity: 0.2;
			transform: scale(1.16);
		}
	}

	.tw-rail-copy {
		position: relative;
		z-index: 7;
		margin: 0.1rem 0 0.36rem;
		text-align: center;
	}

	.tw-rail-hint {
		display: inline-block;
		padding: 0.1rem 0.62rem;
		border-radius: 999px;
		background: rgba(24, 18, 55, 0.72);
		border: 1px solid rgba(160, 140, 255, 0.35);
		color: #d9cdfa;
		font-size: 0.66rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.tw-rail-hint.ready {
		background: rgba(245, 166, 35, 0.94);
		border-color: rgba(255, 240, 200, 0.6);
		color: #3a2208;
	}

	.tw-caddy {
		position: relative;
		margin: 0 0.7rem 0.7rem;
		padding: 0.85rem 0.6rem 0.8rem;
		border-radius: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 220, 180, 0.07) 0 0.3rem,
				transparent 0.3rem 1.6rem
			),
			linear-gradient(180deg, #4a3a80 0%, #362a64 50%, #261d4a 100%);
		border: 2px solid #6a58b8;
		box-shadow:
			0 0.36rem 0 #1b1438,
			0 0.65rem 0.9rem rgba(5, 2, 20, 0.55),
			inset 0 0.18rem 0 rgba(190, 170, 255, 0.3);
	}

	.tw-caddy-lip {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		bottom: 0.22rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #b98a4a, #f2cf8e 30%, #c79a56 60%, #f2cf8e 85%);
		box-shadow: 0 0.1rem 0.2rem rgba(5, 2, 20, 0.5);
	}

	.tw-caddy-arm {
		position: absolute;
		top: 0.35rem;
		width: 0.46rem;
		height: 1.9rem;
		border-radius: 0.24rem;
		background: linear-gradient(180deg, #f2cf8e, #b98a4a);
		z-index: 1;
	}

	.tw-caddy-arm-l {
		left: 0.3rem;
	}

	.tw-caddy-arm-r {
		right: 0.3rem;
	}

	.tw-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.62rem 0.55rem;
		max-width: 40rem;
		margin: 0 auto;
		padding-top: 0.2rem;
	}

	.tw-card {
		flex: 1 1 5.2rem;
		max-width: 7.4rem;
		min-height: 6.7rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		padding: 0.5rem 0.3rem 0.45rem;
		border-radius: 1.05rem;
		border: 2px solid #7565bd;
		background: linear-gradient(180deg, #fffdf8 0%, #f3ecff 58%, #e2d6f7 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(120, 100, 180, 0.35),
			0 0.3rem 0 #4b3c86,
			0 0.5rem 0.8rem rgba(5, 2, 25, 0.5);
		cursor: pointer;
	}

	.tw-card:hover:not(:disabled),
	.tw-card.lift {
		transform: translateY(-0.4rem) rotate(-1.5deg) scale(1.03);
		border-color: #b9a6ff;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.28rem 0 rgba(120, 100, 180, 0.35),
			0 0.42rem 0 #4b3c86,
			0 0.8rem 1.1rem rgba(5, 2, 25, 0.55),
			0 0 1.1rem rgba(170, 150, 255, 0.45);
		z-index: 7;
	}

	.tw-card:active:not(:disabled) {
		transform: translateY(0.05rem) scale(0.98);
	}

	.tw-card.selected {
		z-index: 10;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffeec6);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(255, 205, 95, 0.8),
			0 0.7rem 1rem rgba(5, 2, 25, 0.55);
		animation: tw-card-lift 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tw-card.dim {
		opacity: 0.5;
		transform: scale(0.95);
		filter: saturate(0.75);
	}

	.tw-card.dim:hover:not(:disabled) {
		opacity: 0.78;
		transform: translateY(-0.2rem) scale(0.98);
	}

	.tw-card.good {
		z-index: 11;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffe9be);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0 1.4rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.8rem rgba(10, 5, 40, 0.5);
		animation: bath-option-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tw-card.wrong {
		z-index: 11;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fffefb, #ffe3e0);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26),
			0 0.4rem 0.8rem rgba(10, 5, 40, 0.5);
		animation: bath-option-wobble 440ms ease-in-out 1;
	}

	.tw-card-halo {
		position: absolute;
		inset: -0.55rem;
		border-radius: 1.5rem;
		border: 3px solid rgba(245, 166, 35, 0.6);
		opacity: 0;
		pointer-events: none;
	}

	.tw-card.good .tw-card-halo {
		opacity: 1;
		animation: bath-ring-ripple 760ms ease-out both;
	}

	.tw-card.wrong .tw-card-halo {
		opacity: 0.8;
		border-color: rgba(228, 87, 79, 0.55);
	}

	.tw-pick-tag {
		position: absolute;
		top: -0.74rem;
		left: 50%;
		transform: translateX(-50%) scale(0.6);
		opacity: 0;
		padding: 0.08rem 0.5rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0.3rem rgba(40, 20, 0, 0.35);
		pointer-events: none;
		transition:
			opacity 160ms ease,
			transform 200ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.tw-card.selected .tw-pick-tag {
		opacity: 1;
		transform: translateX(-50%) scale(1);
	}

	@keyframes tw-card-lift {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.78rem) scale(1.07);
		}
	}

	.tw-card-art {
		width: 3.3rem;
		height: 3.3rem;
		padding: 0.16rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fbf8ff, #e4d8fb 66%, #c9b8ef);
		box-shadow:
			inset 0 0.14rem 0.25rem rgba(90, 70, 150, 0.28),
			0 0.1rem 0 #ffffff;
	}

	.tw-card .tw-card-word {
		font-size: 0.72rem;
		color: #4a3a7a;
		letter-spacing: 0.01em;
	}

	.tw-done {
		background: linear-gradient(180deg, #2c235c 0%, #4a3680 52%, #7d4b93 100%);
		color: #fff7ec;
	}

	.tw-done .bath-win-glow {
		background: radial-gradient(circle at 50% 30%, rgba(255, 205, 130, 0.42), transparent 62%);
	}

	.tw-done .bath-win-badge {
		background: rgba(255, 213, 138, 0.18);
		border-color: rgba(255, 213, 138, 0.45);
		color: #ffe4b0;
	}

	.tw-done h2 {
		color: #fffaf0;
	}

	.tw-done .bath-done-sub {
		color: #f1e4ff;
		opacity: 1;
	}

	.tw-done .bath-done-note {
		color: #ffd88f;
	}

	.tw-done .bath-done-extra {
		color: #e6d9ff;
		opacity: 0.92;
	}
	/* ── C — Starlight carousel (sl-) ──────────────────────────────────────── */
	.sl-stage {
		background: linear-gradient(180deg, #152740, #0f1f34);
		border-color: #35618c;
	}

	.sl-world {
		position: relative;
	}

	.sl-scene {
		position: relative;
		height: 13.4rem;
		overflow: hidden;
		pointer-events: none;
		background:
			radial-gradient(circle at 50% 4%, rgba(255, 210, 130, 0.4), transparent 44%),
			radial-gradient(circle at 12% 26%, rgba(120, 170, 255, 0.18), transparent 34%),
			linear-gradient(
				180deg,
				transparent 0 10.78rem,
				rgba(255, 213, 138, 0.26) 10.78rem 11rem,
				transparent 11rem
			),
			linear-gradient(180deg, transparent 0 11rem, #43301f 11rem 11.24rem, #2c1e17 11.24rem 100%),
			repeating-linear-gradient(0deg, rgba(255, 213, 138, 0.1) 0 1.5px, transparent 1.5px 2.6rem),
			repeating-linear-gradient(90deg, rgba(255, 213, 138, 0.1) 0 1.5px, transparent 1.5px 2.6rem),
			linear-gradient(180deg, #112b46 0%, #1a3c5a 52%, #234b67 100%);
	}

	.sl-stars {
		position: absolute;
		inset: 0;
		z-index: 1;
	}

	.sl-stars i {
		position: absolute;
		width: 0.19rem;
		height: 0.19rem;
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.42rem rgba(255, 240, 200, 0.85);
		animation: sl-twinkle 3.4s ease-in-out infinite;
	}

	.sl-stars i:nth-child(1) {
		top: 1rem;
		left: 30%;
	}

	.sl-stars i:nth-child(2) {
		top: 2.2rem;
		left: 38%;
		animation-delay: -0.9s;
	}

	.sl-stars i:nth-child(3) {
		top: 0.9rem;
		left: 72%;
		width: 0.15rem;
		height: 0.15rem;
		animation-delay: -1.7s;
	}

	.sl-stars i:nth-child(4) {
		top: 3.1rem;
		left: 6%;
		animation-delay: -2.3s;
	}

	.sl-stars i:nth-child(5) {
		top: 4.6rem;
		left: 34%;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -0.5s;
	}

	.sl-stars i:nth-child(6) {
		top: 1.6rem;
		right: 29%;
		animation-delay: -2.9s;
	}

	.sl-stars i:nth-child(7) {
		top: 4.9rem;
		right: 7%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -1.3s;
	}

	.sl-stars i:nth-child(8) {
		top: 6.1rem;
		left: 24%;
		width: 0.13rem;
		height: 0.13rem;
		animation-delay: -2.1s;
	}

	.sl-stars i:nth-child(9) {
		top: 2.9rem;
		right: 40%;
		animation-delay: -1.1s;
	}

	.sl-stars i:nth-child(10) {
		top: 5.6rem;
		left: 46%;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -2.6s;
	}

	@keyframes sl-twinkle {
		0%,
		100% {
			opacity: 0.3;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.2);
		}
	}

	.sl-window {
		position: absolute;
		top: 1.5rem;
		left: 1.2rem;
		width: 5.4rem;
		height: 5.4rem;
		border-radius: 50%;
		border: 0.34rem solid #d9a55c;
		background: linear-gradient(180deg, #0b1432 0%, #17265a 55%, #33387e 100%);
		box-shadow:
			0 0 0 0.16rem #1e3f5a,
			0 0 1.5rem rgba(140, 180, 255, 0.28),
			inset 0 0 1.1rem rgba(80, 110, 200, 0.45);
		overflow: hidden;
		z-index: 2;
	}

	.sl-moon {
		position: absolute;
		top: 1rem;
		left: 1.15rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fffbe6, #ffe39a 58%, #f5c25c);
		box-shadow: 0 0 1.3rem 0.22rem rgba(255, 227, 154, 0.75);
		animation: sl-moon-glow 4.6s ease-in-out infinite;
	}

	.sl-moon::after {
		content: '';
		position: absolute;
		left: -0.46rem;
		top: -0.24rem;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #121c46;
	}

	@keyframes sl-moon-glow {
		0%,
		100% {
			box-shadow: 0 0 1.1rem 0.15rem rgba(255, 227, 154, 0.62);
		}
		50% {
			box-shadow: 0 0 1.7rem 0.34rem rgba(255, 227, 154, 0.9);
		}
	}

	.sl-window-star {
		position: absolute;
		width: 0.18rem;
		height: 0.18rem;
		border-radius: 50%;
		background: #fff6d8;
		box-shadow: 0 0 0.4rem rgba(255, 240, 200, 0.85);
		animation: sl-twinkle 2.8s ease-in-out infinite;
	}

	.sl-window-star-1 {
		top: 1.2rem;
		right: 1.15rem;
	}

	.sl-window-star-2 {
		top: 2.6rem;
		right: 2.2rem;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -1.4s;
	}

	.sl-sill {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.5rem;
		background: linear-gradient(180deg, #e9bd7a, #a8773a);
		box-shadow: 0 -0.14rem 0.3rem rgba(0, 0, 0, 0.35);
	}

	.sl-shoot {
		position: absolute;
		top: 2.1rem;
		left: 29%;
		width: 4.4rem;
		height: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0), #fff8dc);
		opacity: 0;
		z-index: 2;
		animation: sl-shoot 7.5s ease-in-out infinite;
	}

	.sl-shoot::before {
		content: '';
		position: absolute;
		right: -0.1rem;
		top: -0.1rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fffbe8;
		box-shadow: 0 0 0.6rem rgba(255, 245, 210, 0.9);
	}

	@keyframes sl-shoot {
		0%,
		68% {
			opacity: 0;
			transform: translate(0, 0) rotate(-17deg) scaleX(0.4);
		}
		72% {
			opacity: 1;
			transform: translate(0.8rem, 0.26rem) rotate(-17deg) scaleX(0.8);
		}
		84% {
			opacity: 1;
			transform: translate(7rem, 2.3rem) rotate(-17deg) scaleX(1);
		}
		87%,
		100% {
			opacity: 0;
			transform: translate(7.6rem, 2.5rem) rotate(-17deg) scaleX(1);
		}
	}

	.sl-bunting {
		position: absolute;
		top: 0.6rem;
		left: 22%;
		right: 20%;
		height: 2rem;
		border-top: 2px solid rgba(255, 226, 180, 0.5);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		z-index: 3;
	}

	.sl-bunting i {
		position: absolute;
		width: 0;
		height: 0;
		border-left: 0.4rem solid transparent;
		border-right: 0.4rem solid transparent;
		border-top: 0.82rem solid #f5a623;
		transform-origin: 50% 0;
		animation: sl-pennant-sway 3.8s ease-in-out infinite;
	}

	.sl-bunting i:nth-child(1) {
		left: 4%;
		top: 0.14rem;
	}

	.sl-bunting i:nth-child(2) {
		left: 17%;
		top: 0.6rem;
		border-top-color: #e88ba3;
		animation-delay: -0.5s;
	}

	.sl-bunting i:nth-child(3) {
		left: 30%;
		top: 0.92rem;
		border-top-color: #4fc3c7;
		animation-delay: -1s;
	}

	.sl-bunting i:nth-child(4) {
		left: 43%;
		top: 1.08rem;
		border-top-color: #fff1d6;
		animation-delay: -1.5s;
	}

	.sl-bunting i:nth-child(5) {
		left: 56%;
		top: 1.06rem;
		border-top-color: #e88ba3;
		animation-delay: -2s;
	}

	.sl-bunting i:nth-child(6) {
		left: 69%;
		top: 0.86rem;
		border-top-color: #4fc3c7;
		animation-delay: -2.5s;
	}

	.sl-bunting i:nth-child(7) {
		left: 82%;
		top: 0.5rem;
		border-top-color: #f5a623;
		animation-delay: -3s;
	}

	.sl-bunting i:nth-child(8) {
		left: 94%;
		top: 0.1rem;
		border-top-color: #fff1d6;
		animation-delay: -3.4s;
	}

	@keyframes sl-pennant-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(4deg);
		}
	}

	.sl-lamp {
		position: absolute;
		left: 50%;
		top: 0;
		width: 8rem;
		height: 12rem;
		transform: translateX(-50%);
		z-index: 4;
	}

	.sl-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.16rem;
		height: 2.2rem;
		margin-left: -0.08rem;
		background: repeating-linear-gradient(180deg, #d9a55c 0 0.2rem, #8a5a2a 0.2rem 0.4rem);
	}

	.sl-shade {
		position: absolute;
		left: 50%;
		top: 2.1rem;
		width: 4.4rem;
		height: 1.8rem;
		margin-left: -2.2rem;
		background: linear-gradient(180deg, #f7d696, #c48a3c 58%, #8a5a22 100%);
		clip-path: polygon(30% 0, 70% 0, 100% 100%, 0 100%);
		border-radius: 0.3rem 0.3rem 0.5rem 0.5rem;
		box-shadow: 0 0.35rem 0.5rem rgba(0, 0, 0, 0.35);
	}

	.sl-bulb {
		position: absolute;
		left: 50%;
		top: 3.72rem;
		width: 1.15rem;
		height: 0.92rem;
		margin-left: -0.575rem;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 35%, #fffbe6, #ffe08a 55%, #f5a623);
		box-shadow: 0 0 1.6rem 0.6rem rgba(255, 205, 110, 0.75);
		animation: sl-bulb-glow 3.6s ease-in-out infinite;
	}

	@keyframes sl-bulb-glow {
		0%,
		100% {
			box-shadow: 0 0 1.3rem 0.45rem rgba(255, 205, 110, 0.62);
		}
		50% {
			box-shadow: 0 0 2rem 0.8rem rgba(255, 205, 110, 0.9);
		}
	}

	.sl-cone {
		position: absolute;
		left: 50%;
		top: 4.35rem;
		width: 15rem;
		height: 8.6rem;
		margin-left: -7.5rem;
		background: linear-gradient(180deg, rgba(255, 213, 138, 0.36), rgba(255, 213, 138, 0));
		clip-path: polygon(45% 0, 55% 0, 100% 100%, 0 100%);
		filter: blur(0.28rem);
		animation: sl-cone-breathe 4.4s ease-in-out infinite;
	}

	@keyframes sl-cone-breathe {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	.sl-shelf {
		position: absolute;
		top: 5.4rem;
		right: 1.2rem;
		width: 9.6rem;
		height: 0.46rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a55c, #8a5a2a);
		box-shadow:
			0 0.22rem 0.42rem rgba(0, 0, 0, 0.42),
			inset 0 0.1rem 0 rgba(255, 226, 180, 0.45);
		z-index: 3;
	}

	.sl-bottle {
		position: absolute;
		bottom: 0.42rem;
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.24rem rgba(0, 0, 0, 0.4);
	}

	.sl-bottle-1 {
		left: 0.55rem;
		width: 1.2rem;
		height: 2.35rem;
		background: linear-gradient(180deg, #9ee8e2, #2f9a98);
	}

	.sl-bottle-1::before {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.36rem;
		width: 0.6rem;
		height: 0.38rem;
		border-radius: 0.14rem 0.14rem 0 0;
		background: #1f7a7a;
	}

	.sl-candle {
		position: absolute;
		left: 2.05rem;
		bottom: 0.42rem;
		width: 0.95rem;
		height: 1.45rem;
		border-radius: 0.18rem 0.18rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #fff6e6, #e2cfae 70%, #bfa583);
		box-shadow: inset -0.16rem 0 0 rgba(110, 85, 55, 0.3);
	}

	.sl-candle::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.42rem;
		height: 0.66rem;
		margin-left: -0.21rem;
		border-radius: 50% 50% 50% 50% / 65% 65% 35% 35%;
		background: radial-gradient(circle at 50% 68%, #fff8d8, #ffc54a 55%, #f08a2a);
		box-shadow: 0 0 0.7rem 0.22rem rgba(255, 190, 80, 0.75);
		transform-origin: 50% 100%;
		animation: sl-flame 1.7s ease-in-out infinite;
	}

	@keyframes sl-flame {
		0%,
		100% {
			transform: scaleY(1) rotate(-3deg);
		}
		50% {
			transform: scaleY(1.14) rotate(3deg);
		}
	}

	.sl-brush {
		position: absolute;
		left: 3.45rem;
		bottom: 0.42rem;
		width: 0.95rem;
		height: 1.85rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d9b98a 0 34%, #b97c42 34% 100%);
		box-shadow: 0 0.14rem 0.24rem rgba(0, 0, 0, 0.4);
	}

	.sl-brush b {
		position: absolute;
		left: -0.06rem;
		top: -0.3rem;
		width: 1.07rem;
		height: 0.52rem;
		border-radius: 0.18rem 0.18rem 0 0;
		background: repeating-linear-gradient(90deg, #fff3d6 0 0.14rem, #d9b98a 0.14rem 0.28rem);
	}

	.sl-towel {
		position: absolute;
		right: 0.45rem;
		bottom: 0.42rem;
		width: 2.1rem;
		height: 1.35rem;
		border-radius: 0.32rem;
		background: linear-gradient(
			180deg,
			#fff3e2 0 30%,
			#4fc3c7 30% 48%,
			#f5a623 48% 64%,
			#fff3e2 64% 100%
		);
		box-shadow:
			inset 0 0.1rem 0 #ffffff,
			0 0.16rem 0.26rem rgba(0, 0, 0, 0.4);
	}

	.sl-ivy {
		position: absolute;
		left: 0.9rem;
		bottom: 1rem;
		width: 3.4rem;
		height: 4.8rem;
		z-index: 3;
	}

	.sl-ivy i {
		position: absolute;
		left: 50%;
		bottom: 1.35rem;
		width: 0.52rem;
		height: 3rem;
		margin-left: -0.26rem;
		border-radius: 999px 999px 0.2rem 0.2rem;
		background: linear-gradient(180deg, #6fceac, #27796a);
		transform-origin: 50% 100%;
		animation: sl-ivy-sway 4.2s ease-in-out infinite;
	}

	.sl-ivy i:nth-child(1) {
		transform: rotate(-24deg);
	}

	.sl-ivy i:nth-child(2) {
		height: 3.6rem;
		background: linear-gradient(180deg, #55bd9b, #1f6a62);
		animation-delay: -1.3s;
	}

	.sl-ivy i:nth-child(3) {
		transform: rotate(24deg);
		animation-delay: -2.5s;
	}

	.sl-ivy::after {
		content: '';
		position: absolute;
		left: 0.7rem;
		bottom: 0;
		width: 2rem;
		height: 1.65rem;
		border-radius: 0.3rem 0.3rem 0.75rem 0.75rem;
		background: linear-gradient(180deg, #e9bd7a, #a8773a);
		box-shadow: 0 0.22rem 0.4rem rgba(0, 0, 0, 0.45);
	}

	@keyframes sl-ivy-sway {
		0%,
		100% {
			margin-left: -0.32rem;
		}
		50% {
			margin-left: -0.18rem;
		}
	}

	.sl-rug {
		position: absolute;
		left: 50%;
		bottom: 0.05rem;
		width: 27rem;
		height: 2.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(0, 0, 0, 0.42), transparent 70%);
		z-index: 1;
	}

	.sl-tub {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 17rem;
		height: 6.4rem;
		transform: translateX(-50%);
		z-index: 3;
	}

	.sl-tub-shadow {
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: -0.2rem;
		height: 1.1rem;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(0, 0, 0, 0.55), transparent 70%);
	}

	.sl-tub-body {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 2.2rem;
		bottom: 0.9rem;
		border-radius: 0.7rem 2.1rem 4rem 4rem / 0.7rem 2.5rem 2.8rem 2.9rem;
		background: linear-gradient(180deg, #fff8ea 0%, #efe2cf 45%, #c6b299 100%);
		border: 2px solid #a8947a;
		box-shadow:
			inset 0 -0.65rem 0.85rem rgba(70, 50, 30, 0.32),
			inset 0.5rem 0 0.8rem rgba(255, 255, 255, 0.6),
			inset 0 0.3rem 0 rgba(255, 213, 138, 0.45),
			0 0.45rem 0.8rem rgba(0, 0, 0, 0.45);
		z-index: 2;
	}

	.sl-tub-body::before {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 0.95rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(217, 165, 92, 0),
			#d9a55c 20%,
			#d9a55c 80%,
			rgba(217, 165, 92, 0)
		);
		opacity: 0.85;
	}

	.sl-tub-body::after {
		content: '';
		position: absolute;
		left: 18%;
		top: 30%;
		width: 2.8rem;
		height: 0.52rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.7);
		transform: rotate(-4deg);
	}

	.sl-tub-water {
		position: absolute;
		left: 1.05rem;
		right: 1.05rem;
		top: 1.76rem;
		height: 0.62rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #6fc7e8, #c6f0ff 25%, #4fb2dc 50%, #c6f0ff 75%, #6fc7e8);
		background-size: 200% 100%;
		z-index: 3;
		animation: sl-water-shimmer 5s linear infinite;
	}

	@keyframes sl-water-shimmer {
		from {
			background-position: 0% 50%;
		}
		to {
			background-position: 200% 50%;
		}
	}

	.sl-tub-rim {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.3rem;
		height: 1.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffdf7 0%, #efe3d0 60%, #d2bfa4 100%);
		border: 2px solid #a8947a;
		box-shadow:
			0 0.24rem 0.45rem rgba(0, 0, 0, 0.42),
			inset 0 0.16rem 0 #ffffff;
		z-index: 4;
	}

	.sl-tub-foot {
		position: absolute;
		bottom: 0;
		width: 0.9rem;
		height: 1.1rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #f2cf8e, #d99a3a 58%, #a8773a);
		box-shadow: 0 0.16rem 0.3rem rgba(0, 0, 0, 0.5);
		z-index: 3;
	}

	.sl-tub-foot-l {
		left: 2.2rem;
	}

	.sl-tub-foot-r {
		right: 2.2rem;
	}

	.sl-tap {
		position: absolute;
		left: 0.85rem;
		top: 0.15rem;
		width: 2.6rem;
		height: 3rem;
		z-index: 6;
	}

	.sl-spout {
		position: absolute;
		left: 0.1rem;
		top: 0;
		width: 2rem;
		height: 1.45rem;
		border: 0.28rem solid #e3b25d;
		border-bottom: none;
		border-radius: 1.05rem 1.05rem 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 245, 210, 0.6);
	}

	.sl-spout::after {
		content: '';
		position: absolute;
		right: -0.3rem;
		top: 1.06rem;
		width: 0.58rem;
		height: 0.52rem;
		border-radius: 0 0 0.25rem 0.25rem;
		background: #c48a3c;
	}

	.sl-handle {
		position: absolute;
		left: 0.35rem;
		bottom: 0.15rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		border: 0.2rem solid #e3b25d;
		box-shadow: inset 0 0 0 0.14rem #c48a3c;
	}

	.sl-foam {
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffffff 0 45%, #e4f0fb 72%, #b6d4ea 100%);
		border: 1.5px solid #9cc3de;
		box-shadow: 0 0.12rem 0.25rem rgba(0, 0, 0, 0.28);
		z-index: 5;
		animation: sl-foam-bob 4.2s ease-in-out infinite;
	}

	.sl-foam::before {
		content: '';
		position: absolute;
		left: 20%;
		top: 20%;
		width: 26%;
		height: 26%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
	}

	.sl-foam-1 {
		bottom: 6.05rem;
		left: calc(50% - 5.7rem);
		width: 1.45rem;
		height: 1.45rem;
	}

	.sl-foam-2 {
		bottom: 6.05rem;
		left: calc(50% + 4.8rem);
		width: 1.3rem;
		height: 1.3rem;
		animation-delay: -1.5s;
	}

	.sl-foam-3 {
		bottom: 5.86rem;
		left: calc(50% + 6rem);
		width: 0.88rem;
		height: 0.88rem;
		animation-delay: -2.6s;
	}

	@keyframes sl-foam-bob {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.14rem) scale(1.04);
		}
	}

	.sl-steam {
		position: absolute;
		bottom: 7.55rem;
		width: 1rem;
		height: 2.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 244, 220, 0), rgba(255, 244, 220, 0.85));
		filter: blur(1.5px);
		z-index: 6;
		animation: sl-steam-rise 4s ease-in-out infinite;
	}

	.sl-steam-1 {
		left: calc(50% - 3.4rem);
	}

	.sl-steam-2 {
		left: calc(50% - 0.2rem);
		height: 3.1rem;
		animation-delay: -1.3s;
	}

	.sl-steam-3 {
		left: calc(50% + 2.9rem);
		animation-delay: -2.5s;
	}

	@keyframes sl-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.85);
		}
		35% {
			opacity: 0.82;
		}
		100% {
			opacity: 0;
			transform: translateY(-2rem) scale(1.18);
		}
	}

	.sl-duck {
		position: absolute;
		left: calc(50% - 7.55rem);
		bottom: 6.25rem;
		width: 2.2rem;
		height: 1.6rem;
		border-radius: 50% 50% 46% 46%;
		background:
			radial-gradient(circle at 70% 30%, #4a342e 0 0.07rem, transparent 0.08rem),
			radial-gradient(circle at 36% 28%, #fff3b0, #ffd24a 58%, #f5a623 95%);
		box-shadow: 0 0.16rem 0.32rem rgba(0, 0, 0, 0.35);
		z-index: 6;
		animation: sl-duck-bob 3.4s ease-in-out infinite;
	}

	.sl-duck::after {
		content: '';
		position: absolute;
		left: 22%;
		top: 46%;
		width: 42%;
		height: 36%;
		border-radius: 50%;
		background: rgba(255, 244, 190, 0.75);
	}

	.sl-duck i {
		position: absolute;
		top: 0.28rem;
		right: -0.36rem;
		width: 0.72rem;
		height: 0.4rem;
		border-radius: 0 999px 999px 0;
		background: #f08a3c;
		z-index: 2;
	}

	@keyframes sl-duck-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-3deg);
		}
		50% {
			transform: translateY(-0.2rem) rotate(3deg);
		}
	}

	.sl-mat {
		position: absolute;
		left: 22%;
		right: 22%;
		bottom: 0.42rem;
		height: 0.56rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #7a5a3a 0 0.8rem, #5c4229 0.8rem 1.6rem);
		border: 1.5px solid #a57a4a;
		z-index: 4;
	}

	.sl-mote {
		position: absolute;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #ffe9b8;
		box-shadow: 0 0 0.4rem rgba(255, 220, 150, 0.9);
		z-index: 5;
		animation: sl-mote-drift 6s ease-in-out infinite;
	}

	.sl-mote-1 {
		left: 40%;
		top: 5rem;
	}

	.sl-mote-2 {
		left: 58%;
		top: 6.2rem;
		animation-delay: -1.6s;
	}

	.sl-mote-3 {
		left: 47%;
		top: 8.1rem;
		width: 0.17rem;
		height: 0.17rem;
		animation-delay: -3.1s;
	}

	.sl-mote-4 {
		left: 63%;
		top: 8.6rem;
		width: 0.18rem;
		height: 0.18rem;
		animation-delay: -4.4s;
	}

	@keyframes sl-mote-drift {
		0%,
		100% {
			opacity: 0.25;
			transform: translate(0, 0) scale(0.8);
		}
		50% {
			opacity: 0.95;
			transform: translate(0.5rem, -0.8rem) scale(1.15);
		}
	}

	.sl-bunny {
		position: absolute;
		right: 2.4rem;
		bottom: 0.95rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 8;
		pointer-events: none;
	}

	.sl-seq {
		position: relative;
		z-index: 8;
		margin: 0.5rem auto 0.35rem;
		width: fit-content;
		max-width: calc(100% - 1.4rem);
		padding: 0.28rem 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #22405c, #16293f);
		border: 2px solid #d9a55c;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 226, 180, 0.35),
			0 0.25rem 0.45rem rgba(0, 0, 0, 0.42);
	}

	.sl-seq .seq-slot {
		border-color: #4f7ba0;
		background: rgba(255, 255, 255, 0.08);
		color: #b9d4ea;
	}

	.sl-seq .seq-slot.next:not(.full) {
		border-color: #f5a623;
		color: #ffe4b0;
		background: rgba(245, 166, 35, 0.16);
		box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.24);
	}

	.sl-carousel {
		position: relative;
		margin: 0 0.5rem 0.7rem;
		padding: 0.25rem 0 0.35rem;
		border-radius: 1.25rem;
		background:
			radial-gradient(ellipse at 50% 76%, rgba(255, 213, 138, 0.32), transparent 62%),
			linear-gradient(180deg, #1d3a55 0%, #14293f 55%, #102134 100%);
		border: 2px solid #2f5a82;
		box-shadow:
			inset 0 0.35rem 0.9rem rgba(5, 15, 30, 0.55),
			inset 0 -0.2rem 0 rgba(255, 213, 138, 0.12),
			0 0.2rem 0.5rem rgba(0, 0, 0, 0.35);
		overflow: hidden;
	}

	.sl-turntable {
		position: absolute;
		left: 50%;
		bottom: 1.45rem;
		width: 27rem;
		height: 3.5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 220, 170, 0.09) 0 0.3rem,
				transparent 0.3rem 1.4rem
			),
			radial-gradient(ellipse at 50% 40%, #8a5f3e 0%, #5c3c28 55%, #3a2518 100%);
		box-shadow:
			inset 0 0.3rem 0.5rem rgba(255, 210, 150, 0.25),
			0 0.5rem 1rem rgba(0, 0, 0, 0.5),
			0 0 0 0.18rem rgba(217, 165, 92, 0.55);
	}

	.sl-plinth {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		width: 9.8rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse,
			rgba(255, 220, 140, 0.85),
			rgba(245, 166, 35, 0.35) 55%,
			transparent 76%
		);
		filter: blur(0.2rem);
		z-index: 2;
		pointer-events: none;
	}

	.sl-ring {
		position: relative;
		z-index: 3;
		height: 12.2rem;
		margin: 0.1rem auto 0;
		max-width: 40rem;
	}

	.sl-card {
		position: absolute;
		left: 50%;
		top: 0.35rem;
		width: 8.6rem;
		height: 10.1rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		padding: 0.6rem 0.4rem 0.5rem;
		border-radius: 1.2rem;
		border: 2px solid #d9c7a8;
		background: linear-gradient(180deg, #fffdf6 0%, #fbf2e2 60%, #eadbc4 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.3rem 0 rgba(170, 140, 95, 0.35),
			0 0.32rem 0 #b99a6d,
			0 0.6rem 0.9rem rgba(0, 0, 0, 0.45);
		transform: translateX(-50%) translateY(1.2rem) scale(0.45);
		opacity: 0;
		z-index: 1;
		pointer-events: none;
		transition:
			transform 340ms cubic-bezier(0.3, 1.35, 0.5, 1),
			opacity 220ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			filter 180ms ease;
	}

	.sl-card.center {
		transform: translateX(-50%) translateY(0) scale(1);
		opacity: 1;
		z-index: 6;
		pointer-events: auto;
		cursor: pointer;
		border-color: #f0c98a;
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.3rem 0 rgba(170, 140, 95, 0.35),
			0 0.36rem 0 #b99a6d,
			0 0 1.5rem rgba(255, 205, 110, 0.45),
			0 0.8rem 1.1rem rgba(0, 0, 0, 0.5);
	}

	.sl-card.side {
		opacity: 0.9;
		z-index: 4;
		pointer-events: auto;
		cursor: pointer;
		filter: brightness(0.82) saturate(0.92);
	}

	.sl-card[data-pos='left'] {
		transform: translateX(calc(-50% - 8rem)) translateY(0.95rem) scale(0.74) rotate(-4.5deg);
	}

	.sl-card[data-pos='right'] {
		transform: translateX(calc(-50% + 8rem)) translateY(0.95rem) scale(0.74) rotate(4.5deg);
	}

	.sl-card.side:hover {
		opacity: 1;
		filter: brightness(0.98);
		z-index: 5;
	}

	.sl-card.center:hover:not(:disabled),
	.sl-card.center.lift {
		transform: translateX(-50%) translateY(-0.32rem) scale(1.04) rotate(-1deg);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			inset 0 -0.3rem 0 rgba(170, 140, 95, 0.35),
			0 0.42rem 0 #b99a6d,
			0 0 1.9rem rgba(255, 205, 110, 0.65),
			0 0.9rem 1.2rem rgba(0, 0, 0, 0.5);
	}

	.sl-card.center:active:not(:disabled) {
		transform: translateX(-50%) translateY(0.06rem) scale(0.99);
	}

	.sl-card.center.good {
		z-index: 9;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffe9be);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(255, 200, 90, 0.75),
			0 0.45rem 0.9rem rgba(0, 0, 0, 0.5);
		animation: sl-card-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-card.center.wrong {
		z-index: 9;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fffefb, #ffe3e0);
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.9rem rgba(0, 0, 0, 0.5);
		animation: sl-card-wobble 440ms ease-in-out 1;
	}

	@keyframes sl-card-hop {
		0% {
			transform: translateX(-50%) translateY(0) scale(1) rotate(0deg);
		}
		38% {
			transform: translateX(-50%) translateY(-0.6rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateX(-50%) translateY(0.08rem) scale(1.02) rotate(1deg);
		}
		100% {
			transform: translateX(-50%) translateY(-0.24rem) scale(1.05) rotate(0deg);
		}
	}

	@keyframes sl-card-wobble {
		0%,
		100% {
			transform: translateX(-50%) rotate(0deg);
		}
		20% {
			transform: translateX(calc(-50% - 0.34rem)) rotate(-3.5deg);
		}
		40% {
			transform: translateX(calc(-50% + 0.32rem)) rotate(3deg);
		}
		60% {
			transform: translateX(calc(-50% - 0.24rem)) rotate(-2deg);
		}
		80% {
			transform: translateX(calc(-50% + 0.18rem)) rotate(1.5deg);
		}
	}

	.sl-card-frame {
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.9rem;
		border: 1.5px dashed rgba(201, 154, 94, 0.5);
		pointer-events: none;
	}

	.sl-card.center .sl-card-frame {
		border-color: rgba(224, 162, 74, 0.8);
	}

	.sl-card-art {
		width: 4.1rem;
		height: 4.1rem;
		padding: 0.18rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f8fcff, #dcedf8 68%, #c0dfee);
		box-shadow:
			inset 0 0.14rem 0.25rem rgba(90, 130, 160, 0.3),
			0 0.1rem 0 #ffffff;
	}

	.sl-card .sl-card-word {
		font-size: 0.88rem;
		color: #5a452c;
		letter-spacing: 0.01em;
	}

	.sl-choose {
		display: inline-block;
		margin-top: 0.1rem;
		padding: 0.1rem 0.52rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		line-height: 1.25;
		box-shadow: 0 0.14rem 0.3rem rgba(60, 30, 0, 0.3);
		animation: sl-choose-bob 1.8s ease-in-out infinite;
		pointer-events: none;
	}

	@keyframes sl-choose-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.12rem);
		}
	}

	.sl-arrow {
		position: absolute;
		top: 4.35rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		padding: 0 0 0.22rem;
		border-radius: 50%;
		border: 2px solid #d9a55c;
		background: radial-gradient(circle at 35% 30%, #fff2d0, #f0c980 55%, #c48a3c);
		color: #5a3a14;
		font: inherit;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		touch-action: manipulation;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.6),
			0 0.22rem 0 #7a5220,
			0 0.4rem 0.6rem rgba(0, 0, 0, 0.45);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			filter 140ms ease;
	}

	.sl-arrow:hover:not(:disabled),
	.sl-arrow:focus-visible {
		transform: translateY(-0.14rem) scale(1.06);
		filter: brightness(1.05);
		outline: none;
	}

	.sl-arrow:active:not(:disabled) {
		transform: translateY(0.1rem);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.6),
			0 0.08rem 0 #7a5220,
			0 0.2rem 0.3rem rgba(0, 0, 0, 0.45);
	}

	.sl-arrow:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.sl-prev {
		left: 0.4rem;
	}

	.sl-next {
		right: 0.4rem;
	}

	.sl-dots {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.32rem;
		z-index: 7;
	}

	.sl-dots i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(255, 235, 200, 0.28);
		transition:
			background-color 180ms ease,
			width 180ms ease;
	}

	.sl-dots i.on {
		width: 1.15rem;
		background: #f5a623;
		box-shadow: 0 0 0 0.14rem rgba(245, 166, 35, 0.25);
	}

	.sl-done {
		background: linear-gradient(180deg, #142a44 0%, #1e3d5c 52%, #2c4a63 100%);
		color: #f7efe0;
	}

	.sl-done .bath-win-glow {
		background: radial-gradient(circle at 50% 26%, rgba(255, 205, 130, 0.36), transparent 62%);
	}

	.sl-done .bath-win-badge {
		background: rgba(245, 166, 35, 0.2);
		border-color: rgba(217, 165, 92, 0.55);
		color: #ffe0a8;
	}

	.sl-done h2 {
		color: #fffaf0;
	}

	.sl-done .bath-done-sub {
		color: #e3d6c0;
		opacity: 1;
	}

	.sl-done .bath-done-note {
		color: #ffd58a;
	}

	.sl-done .bath-done-extra {
		color: #cfe0ee;
		opacity: 0.92;
	}
	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-shell {
			padding-left: 0.5rem;
			padding-right: 0.5rem;
		}

		.proto-banner {
			margin-top: 0.7rem;
			padding: 0.85rem 0.9rem;
			border-radius: 1.05rem;
		}

		.proto-badge {
			font-size: 0.6rem;
			padding: 0.16rem 0.5rem;
		}

		.proto-banner h1 {
			font-size: 1.35rem;
		}

		.proto-banner p {
			font-size: 0.82rem;
		}

		.proto-tabs {
			gap: 0.35rem;
			margin: 0.7rem 0;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.28rem;
			min-height: 44px;
			padding: 0.45rem 0.5rem;
			border-radius: 0.9rem;
		}

		.proto-tab-key {
			width: 1.7rem;
			height: 1.7rem;
			border-radius: 0.55rem;
			font-size: 0.82rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			font-size: 0.62rem;
		}

		.proto-play-card {
			padding: 0.8rem 0.6rem 0.7rem;
		}

		.proto-kicker {
			font-size: 0.64rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.bath-mission {
			padding: 0.42rem 0.6rem 0.4rem;
		}

		.bath-prompt {
			font-size: 1.32rem;
		}

		.bath-step-count {
			font-size: 0.72rem;
		}

		.bath-hint {
			font-size: 0.82rem;
		}

		.bath-helper {
			font-size: 0.8rem;
			padding: 0.32rem 0.55rem;
		}

		.bath-stage {
			border-radius: 1.15rem;
			border-width: 2px;
		}

		.bath-scene-tag {
			font-size: 0.56rem;
			padding: 0.24rem 0.45rem;
		}

		.seq-slot {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 0.68rem;
		}

		/* A — mobile */
		.sr-scene {
			height: 12.4rem;
		}

		.sr-beam {
			left: 0.4rem;
			width: 3.6rem;
		}

		.sr-beam-2 {
			left: 3.6rem;
			width: 2rem;
		}

		.sr-window {
			top: 1.3rem;
			left: 0.45rem;
			width: 4rem;
			height: 4.5rem;
			border-width: 0.24rem;
			border-radius: 2rem 2rem 0.35rem 0.35rem;
		}

		.sr-sun {
			top: 0.7rem;
			right: 0.45rem;
			width: 1.25rem;
			height: 1.25rem;
		}

		.sr-cloud-1 {
			top: 2rem;
			left: 0.3rem;
			width: 1.3rem;
		}

		.sr-cloud-2 {
			top: 3rem;
			left: 1.1rem;
			width: 1rem;
		}

		.sr-sill {
			top: 5.7rem;
			left: 0.15rem;
			width: 4.7rem;
			height: 0.38rem;
		}

		.sr-pot {
			left: 0.6rem;
			bottom: 0.34rem;
			width: 1.3rem;
			height: 0.95rem;
		}

		.sr-pot b {
			left: 0.5rem;
			bottom: 0.82rem;
			width: 0.34rem;
			height: 0.9rem;
		}

		.sr-pot b:nth-child(2) {
			height: 1.1rem;
		}

		.sr-mirror {
			top: 1.05rem;
			left: 5.05rem;
			width: 4.1rem;
			height: 4.1rem;
			border-width: 0.28rem;
		}

		.sr-shine {
			top: 0.7rem;
			left: 0.65rem;
			width: 1.4rem;
			height: 0.38rem;
		}

		.sr-shelf {
			top: 4.55rem;
			left: calc(50% + 1.4rem);
			width: 7.5rem;
			height: 0.4rem;
		}

		.sr-bottle-1 {
			left: 0.35rem;
			width: 1rem;
			height: 2.1rem;
		}

		.sr-bottle-2 {
			left: 1.6rem;
			width: 1.3rem;
			height: 1.65rem;
		}

		.sr-bottle-3 {
			left: 3.15rem;
			width: 1.1rem;
			height: 1.9rem;
		}

		.sr-bottle-4,
		.sr-towels {
			display: none;
		}

		.sr-hang {
			right: 0.15rem;
			top: 0.55rem;
			width: 3.3rem;
			height: 6rem;
		}

		.sr-rope {
			height: 1.9rem;
		}

		.sr-hang-pot {
			left: 0.75rem;
			top: 1.8rem;
			width: 1.8rem;
			height: 1.5rem;
		}

		.sr-leaf {
			top: 2.25rem;
			left: 1.62rem;
			width: 0.48rem;
			height: 2.7rem;
		}

		.sr-leaf-2 {
			height: 3.2rem;
		}

		.sr-rug {
			width: 21rem;
			height: 2rem;
		}

		.sr-tub {
			bottom: 0.7rem;
			width: 15.2rem;
			height: 5.7rem;
		}

		.sr-foot {
			width: 1.2rem;
			height: 1.2rem;
		}

		.sr-foot-l {
			left: 1.9rem;
		}

		.sr-foot-r {
			right: 1.9rem;
		}

		.sr-faucet {
			left: auto;
			right: 0.65rem;
			top: 0.1rem;
			transform: scale(0.84);
			transform-origin: 100% 0;
		}

		.sr-foam-1 {
			bottom: 4.9rem;
			left: calc(50% - 4.95rem);
			width: 1.35rem;
			height: 1.35rem;
		}

		.sr-foam-2 {
			bottom: 5.35rem;
			left: calc(50% - 3.95rem);
			width: 0.9rem;
			height: 0.9rem;
		}

		.sr-foam-3 {
			bottom: 4.95rem;
			left: calc(50% + 3.9rem);
			width: 1.25rem;
			height: 1.25rem;
		}

		.sr-foam-4 {
			bottom: 4.75rem;
			left: calc(50% + 4.95rem);
			width: 0.8rem;
			height: 0.8rem;
		}

		.sr-steam {
			bottom: 6.3rem;
			width: 0.8rem;
			height: 2.1rem;
		}

		.sr-steam-1 {
			left: calc(50% - 2.8rem);
		}

		.sr-steam-2 {
			left: calc(50% - 0.1rem);
			height: 2.4rem;
		}

		.sr-steam-3 {
			left: calc(50% + 2.5rem);
		}

		.sr-duck {
			left: calc(50% - 6.85rem);
			bottom: 5.05rem;
			width: 2rem;
			height: 1.45rem;
		}

		.sr-duck i {
			top: 0.25rem;
			right: -0.33rem;
			width: 0.62rem;
			height: 0.36rem;
		}

		.sr-drip-1 {
			left: calc(50% - 6.35rem);
			bottom: 5.75rem;
		}

		.sr-drip-2 {
			left: calc(50% - 6.35rem);
			bottom: 6.55rem;
		}

		.sr-mat {
			left: 0.4rem;
			right: 0.4rem;
			bottom: 0.25rem;
			height: 0.66rem;
			background-size: auto 100%;
		}

		.sr-bunny-wrap {
			left: 0.5rem;
			bottom: 0.75rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.sr-drop {
			bottom: 1.55rem;
			width: 9.6rem;
			min-width: 0;
			gap: 0.36rem;
			padding: 0.26rem 0.6rem 0.26rem 0.3rem;
			border-radius: 0.95rem;
		}

		.sr-drop-badge {
			width: 1.85rem;
			height: 1.85rem;
			font-size: 0.82rem;
		}

		.sr-drop-copy strong {
			font-size: 0.74rem;
		}

		.sr-drop-copy small {
			font-size: 0.54rem;
		}

		.sr-drop-arrow {
			font-size: 0.9rem;
		}

		.sr-seq {
			margin: 0.45rem auto 0.42rem;
			padding: 0.22rem 0.42rem;
			gap: 0.24rem;
		}

		.sr-caddy {
			margin: 0 0.42rem 0.55rem;
			padding: 0.62rem 0.4rem 0.56rem;
			border-radius: 0.95rem;
		}

		.sr-caddy-rope {
			display: none;
		}

		.sr-options {
			gap: 0.42rem;
		}

		.sr-card {
			flex: 1 1 4.3rem;
			min-height: 5.6rem;
			padding: 0.52rem 0.2rem 0.36rem;
			border-radius: 0.9rem;
			gap: 0.12rem;
		}

		.sr-grip {
			top: 0.22rem;
			width: 1.2rem;
			margin-left: -0.6rem;
		}

		.sr-card-art {
			width: 2.75rem;
			height: 2.75rem;
			padding: 0.12rem;
		}

		.sr-card .sr-card-word {
			font-size: 0.64rem;
		}

		/* B — mobile */
		.tw-scene {
			height: 13rem;
		}

		.tw-window {
			top: 1.2rem;
			left: 0.5rem;
			width: 3.9rem;
			height: 4.6rem;
			border-width: 0.24rem;
			border-radius: 1.95rem 1.95rem 0.35rem 0.35rem;
		}

		.tw-moon {
			top: 0.75rem;
			right: 0.62rem;
			width: 1.25rem;
			height: 1.25rem;
		}

		.tw-moon::after {
			left: -0.34rem;
			top: -0.2rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.tw-string {
			top: 1.1rem;
			left: 25%;
			right: 21%;
			height: 1.8rem;
		}

		.tw-string i {
			width: 0.54rem;
			height: 0.68rem;
		}

		.tw-string i:nth-child(1) {
			top: 0.14rem;
		}

		.tw-string i:nth-child(2) {
			top: 0.62rem;
		}

		.tw-string i:nth-child(3) {
			top: 0.92rem;
		}

		.tw-string i:nth-child(4) {
			top: 1.04rem;
		}

		.tw-string i:nth-child(5) {
			top: 0.92rem;
		}

		.tw-string i:nth-child(6) {
			top: 0.62rem;
		}

		.tw-string i:nth-child(7) {
			top: 0.14rem;
		}

		.tw-mirror {
			top: 1.15rem;
			left: calc(50% - 1.7rem);
			width: 3.4rem;
			height: 4.2rem;
			border-width: 0.26rem;
		}

		.tw-sconce {
			top: 2.6rem;
			transform: scale(0.85);
		}

		.tw-sconce-l {
			left: calc(50% - 3.6rem);
		}

		.tw-sconce-r {
			left: calc(50% + 2.65rem);
		}

		.tw-shelf {
			top: 4.6rem;
			right: 0.5rem;
			width: 7.4rem;
			height: 0.4rem;
		}

		.tw-candle-1 {
			left: 0.3rem;
			width: 0.8rem;
			height: 1.3rem;
		}

		.tw-candle-2 {
			left: 1.4rem;
			width: 0.74rem;
			height: 1.75rem;
		}

		.tw-candle-3 {
			left: 2.4rem;
			width: 0.8rem;
			height: 1.05rem;
		}

		.tw-bottle-1 {
			left: 3.5rem;
			width: 1rem;
			height: 2rem;
		}

		.tw-towel-stack {
			right: 0.25rem;
			width: 1.9rem;
			height: 1.25rem;
		}

		.tw-plant {
			left: 0.25rem;
			bottom: 0.85rem;
			width: 3.2rem;
			height: 4.6rem;
		}

		.tw-pot {
			left: 0.7rem;
			width: 1.8rem;
			height: 1.6rem;
		}

		.tw-leaf {
			left: 1.55rem;
			bottom: 1.4rem;
			width: 0.5rem;
			height: 2.4rem;
		}

		.tw-leaf-2 {
			height: 3rem;
		}

		.tw-leaf-4 {
			height: 1.9rem;
		}

		.tw-glow {
			width: 19rem;
			height: 6rem;
		}

		.tw-mat {
			left: 10%;
			right: 10%;
			bottom: 0.32rem;
			height: 0.5rem;
		}

		.tw-tub {
			bottom: 0.8rem;
			width: 15rem;
			height: 5.8rem;
		}

		.tw-foam-a {
			left: 0.6rem;
			right: 0.6rem;
		}

		.tw-foam-b {
			left: 1.8rem;
			width: 3.8rem;
		}

		.tw-foam-c {
			right: 1.7rem;
			width: 3.6rem;
		}

		.tw-tub-foot-l {
			left: 1.9rem;
		}

		.tw-tub-foot-r {
			right: 1.9rem;
		}

		.tw-duck {
			left: calc(50% - 6.55rem);
			bottom: 5.5rem;
			width: 1.9rem;
			height: 1.38rem;
		}

		.tw-duck i {
			top: 0.24rem;
			right: -0.3rem;
			width: 0.6rem;
			height: 0.34rem;
		}

		.tw-steam {
			bottom: 6.6rem;
			width: 0.85rem;
			height: 2.2rem;
		}

		.tw-steam-1 {
			left: calc(50% - 3.4rem);
		}

		.tw-steam-2 {
			left: calc(50% - 0.9rem);
			height: 2.6rem;
		}

		.tw-steam-3 {
			left: calc(50% + 1.5rem);
		}

		.tw-steam-4 {
			left: calc(50% + 3.7rem);
			height: 1.9rem;
		}

		.tw-bubble-1 {
			left: 5%;
		}

		.tw-bubble-2 {
			left: 82%;
		}

		.tw-bubble-3 {
			left: 92%;
		}

		.tw-bubble-5 {
			left: 72%;
			bottom: 6.2rem;
		}

		.tw-bunny {
			left: auto;
			right: 0.75rem;
			bottom: 3.3rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.tw-seq {
			margin: 0.45rem auto 0.05rem;
			padding: 0.24rem 0.42rem;
			gap: 0.24rem;
		}

		.tw-seq .tw-slot {
			width: 2.78rem;
			height: 2.78rem;
			font-size: 0.74rem;
		}

		.tw-drop-n {
			font-size: 0.86rem;
		}

		.tw-rail-copy {
			margin: 0.08rem 0 0.32rem;
		}

		.tw-rail-hint {
			font-size: 0.58rem;
			padding: 0.08rem 0.5rem;
		}

		.tw-caddy {
			margin: 0 0.42rem 0.55rem;
			padding: 0.62rem 0.4rem 0.56rem;
			border-radius: 0.95rem;
		}

		.tw-caddy-arm {
			display: none;
		}

		.tw-options {
			gap: 0.5rem 0.42rem;
		}

		.tw-card {
			flex: 1 1 4.3rem;
			min-height: 5.6rem;
			padding: 0.4rem 0.2rem 0.36rem;
			border-radius: 0.9rem;
			gap: 0.12rem;
		}

		.tw-card-art {
			width: 2.75rem;
			height: 2.75rem;
			padding: 0.12rem;
		}

		.tw-card .tw-card-word {
			font-size: 0.64rem;
		}

		.tw-pick-tag {
			top: -0.64rem;
			font-size: 0.54rem;
			padding: 0.06rem 0.4rem;
		}

		/* C — mobile */
		.sl-scene {
			height: 12rem;
		}

		.sl-window {
			top: 1.15rem;
			left: 0.5rem;
			width: 4.1rem;
			height: 4.1rem;
			border-width: 0.26rem;
		}

		.sl-moon {
			top: 0.75rem;
			left: 0.85rem;
			width: 1.3rem;
			height: 1.3rem;
		}

		.sl-moon::after {
			left: -0.36rem;
			top: -0.2rem;
			width: 1.15rem;
			height: 1.15rem;
		}

		.sl-window-star-1 {
			top: 0.9rem;
			right: 0.85rem;
		}

		.sl-window-star-2 {
			top: 2rem;
			right: 1.6rem;
		}

		.sl-sill {
			height: 0.4rem;
		}

		.sl-bunting {
			top: 0.45rem;
			left: 27%;
			right: 22%;
			height: 1.7rem;
		}

		.sl-bunting i:nth-child(1) {
			top: 0.1rem;
		}

		.sl-bunting i:nth-child(2) {
			top: 0.46rem;
		}

		.sl-bunting i:nth-child(3) {
			top: 0.72rem;
		}

		.sl-bunting i:nth-child(4) {
			top: 0.84rem;
		}

		.sl-bunting i:nth-child(5) {
			top: 0.82rem;
		}

		.sl-bunting i:nth-child(6) {
			top: 0.66rem;
		}

		.sl-bunting i:nth-child(7) {
			top: 0.4rem;
		}

		.sl-bunting i:nth-child(8) {
			top: 0.08rem;
		}

		.sl-lamp {
			transform: translateX(-50%) scale(0.82);
			transform-origin: 50% 0;
		}

		.sl-shelf {
			top: 4.35rem;
			right: 0.5rem;
			width: 7.4rem;
			height: 0.4rem;
		}

		.sl-bottle-1 {
			left: 0.3rem;
			width: 1rem;
			height: 1.95rem;
		}

		.sl-candle {
			left: 1.5rem;
			width: 0.8rem;
			height: 1.2rem;
		}

		.sl-brush {
			left: 2.55rem;
			width: 0.8rem;
			height: 1.55rem;
		}

		.sl-brush b {
			width: 0.92rem;
			height: 0.44rem;
		}

		.sl-towel {
			right: 0.25rem;
			width: 1.8rem;
			height: 1.15rem;
		}

		.sl-ivy {
			left: 0.3rem;
			bottom: 0.8rem;
			width: 2.6rem;
			height: 3.9rem;
		}

		.sl-ivy i {
			width: 0.44rem;
			height: 2.4rem;
			margin-left: -0.22rem;
			bottom: 1.2rem;
		}

		.sl-ivy i:nth-child(2) {
			height: 2.9rem;
		}

		.sl-ivy::after {
			left: 0.35rem;
			width: 1.7rem;
			height: 1.4rem;
		}

		.sl-rug {
			width: 20rem;
			height: 2rem;
		}

		.sl-tub {
			bottom: 0.8rem;
			width: 14.4rem;
			height: 5.7rem;
		}

		.sl-tub-foot-l {
			left: 1.8rem;
		}

		.sl-tub-foot-r {
			right: 1.8rem;
		}

		.sl-tap {
			left: 0.55rem;
			top: 0.1rem;
			transform: scale(0.84);
			transform-origin: 0 0;
		}

		.sl-foam-1 {
			bottom: 5.2rem;
			left: calc(50% - 4.8rem);
			width: 1.2rem;
			height: 1.2rem;
		}

		.sl-foam-2 {
			bottom: 5.2rem;
			left: calc(50% + 3.9rem);
			width: 1.1rem;
			height: 1.1rem;
		}

		.sl-foam-3 {
			bottom: 5.05rem;
			left: calc(50% + 5rem);
			width: 0.75rem;
			height: 0.75rem;
		}

		.sl-steam {
			bottom: 6.6rem;
			width: 0.8rem;
			height: 2.1rem;
		}

		.sl-steam-1 {
			left: calc(50% - 2.8rem);
		}

		.sl-steam-2 {
			left: calc(50% - 0.1rem);
			height: 2.4rem;
		}

		.sl-steam-3 {
			left: calc(50% + 2.5rem);
		}

		.sl-duck {
			left: calc(50% - 6.3rem);
			bottom: 5.4rem;
			width: 1.9rem;
			height: 1.38rem;
		}

		.sl-duck i {
			top: 0.24rem;
			right: -0.3rem;
			width: 0.6rem;
			height: 0.34rem;
		}

		.sl-mat {
			left: 14%;
			right: 14%;
			bottom: 0.32rem;
			height: 0.48rem;
		}

		.sl-bunny {
			right: 0.65rem;
			bottom: 0.8rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.sl-seq {
			margin: 0.45rem auto 0.3rem;
			padding: 0.22rem 0.42rem;
			gap: 0.24rem;
		}

		.sl-carousel {
			margin: 0 0.32rem 0.55rem;
			padding: 0.25rem 0 3.05rem;
			border-radius: 1.05rem;
		}

		.sl-ring {
			height: 10.5rem;
		}

		.sl-turntable {
			width: 19rem;
			height: 2.6rem;
			bottom: 4.05rem;
		}

		.sl-plinth {
			width: 7.6rem;
			bottom: 4.7rem;
		}

		.sl-card {
			top: 0.3rem;
			width: 7.3rem;
			height: 8.7rem;
			padding: 0.42rem 0.25rem 0.35rem;
			border-radius: 1.05rem;
			gap: 0.12rem;
		}

		.sl-card[data-pos='left'] {
			transform: translateX(calc(-50% - 5.15rem)) translateY(0.82rem) scale(0.7) rotate(-4deg);
		}

		.sl-card[data-pos='right'] {
			transform: translateX(calc(-50% + 5.15rem)) translateY(0.82rem) scale(0.7) rotate(4deg);
		}

		.sl-card-frame {
			inset: 0.24rem;
			border-radius: 0.8rem;
		}

		.sl-card-art {
			width: 3.25rem;
			height: 3.25rem;
			padding: 0.14rem;
		}

		.sl-card .sl-card-word {
			font-size: 0.72rem;
		}

		.sl-choose {
			font-size: 0.5rem;
			padding: 0.06rem 0.36rem;
			margin-top: 0.02rem;
			letter-spacing: 0.03em;
		}

		.sl-arrow {
			top: auto;
			bottom: 0.32rem;
			width: 2.8rem;
			height: 2.8rem;
			font-size: 1.6rem;
			padding-bottom: 0.18rem;
		}

		.sl-prev {
			left: 0.6rem;
		}

		.sl-next {
			right: 0.6rem;
		}

		.sl-dots {
			bottom: 1.38rem;
			gap: 0.26rem;
		}

		.sl-dots i {
			width: 0.42rem;
			height: 0.42rem;
		}

		.sl-dots i.on {
			width: 0.95rem;
		}

		/* Win card + tray + switcher — mobile */
		.proto-done {
			padding: 0.95rem 0.65rem 0.95rem;
		}

		.bath-win-badge {
			font-size: 0.54rem;
			padding: 0.14rem 0.5rem;
		}

		.bath-win-art {
			gap: 0.8rem;
			padding: 0.42rem 0.95rem;
			border-radius: 1.15rem;
		}

		.bath-win-cue {
			width: 3.4rem;
			height: 3.4rem;
		}

		.proto-done h2 {
			font-size: 1.38rem;
		}

		.bath-done-sub {
			font-size: 0.95rem;
		}

		.bath-done-note {
			font-size: 0.86rem;
		}

		.bath-done-extra {
			font-size: 0.74rem;
		}

		.bath-win-stars {
			font-size: 1.55rem;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.9rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.28rem 0.34rem;
			font-size: 0.7rem;
		}

		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 0.95rem;
		}

		.proto-switcher-tab {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.66rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.sr-ghost,
		.sr-ghost * {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.idle-pip),
		.proto-tab,
		.proto-switcher-arrow,
		.proto-switcher-tab,
		.bath-helper,
		.proto-done,
		.bath-win-cue,
		.bath-win-cue :global(svg),
		.bath-win-stars span,
		.bath-win-art,
		.seq-slot.next,
		.seq-slot.full,
		.sr-border,
		.sr-beam,
		.sr-sun,
		.sr-cloud,
		.sr-pot b,
		.sr-leaf,
		.sr-foam,
		.sr-steam,
		.sr-duck,
		.sr-water,
		.sr-drip,
		.sr-drop,
		.sr-drop-arrow,
		.sr-card,
		.sr-card.good,
		.sr-card.wrong,
		.sr-card.good::after,
		.sr-bunny.hop,
		.sr-ghost-card,
		.tw-stars i,
		.tw-moon,
		.tw-string i,
		.tw-sconce,
		.tw-candle::before,
		.tw-leaf,
		.tw-foam,
		.tw-duck,
		.tw-steam,
		.tw-bubble,
		.tw-drop,
		.tw-drop::before,
		.tw-drop.ready::after,
		.tw-card,
		.tw-card.selected,
		.tw-card.good,
		.tw-card.wrong,
		.tw-card-halo,
		.tw-pick-tag,
		.tw-bunny.hop,
		.sl-stars i,
		.sl-moon,
		.sl-window-star,
		.sl-shoot,
		.sl-bunting i,
		.sl-bulb,
		.sl-cone,
		.sl-candle::before,
		.sl-ivy i,
		.sl-tub-water,
		.sl-foam,
		.sl-steam,
		.sl-duck,
		.sl-mote,
		.sl-card,
		.sl-card.good,
		.sl-card.wrong,
		.sl-choose,
		.sl-arrow,
		.sl-dots i,
		.sl-bunny.hop,
		.bath-spark,
		.bath-burst {
			animation: none !important;
		}

		.bath-burst {
			display: none !important;
		}

		.sr-card.good,
		.sr-card.wrong,
		.sr-card.lift,
		.tw-card.good,
		.tw-card.wrong,
		.tw-card.selected,
		.tw-card.lift,
		.tw-card.dim,
		.tw-drop.ready,
		.tw-drop.nudge,
		.sr-bunny.hop,
		.tw-bunny.hop,
		.sl-bunny.hop,
		.seq-slot.full,
		.seq-slot.next,
		.bath-helper.good {
			transform: none !important;
		}
	}
</style>
