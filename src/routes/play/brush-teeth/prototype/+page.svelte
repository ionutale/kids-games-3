<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Brush your teeth redesign, round 2 (step shelf
	 * interaction + sticker/UI iterations).
	 *
	 * Round 1 picked "A Sink-side step shelf". Round 2 iterates three takes on
	 * that mechanic over the same four demo boards mirroring the level ladder
	 * (levels 1, 4, 7, 10), validated at module load against BRUSH_LEVELS,
	 * dealBrushSteps, isNextBrushStep and keepsBrushOrder:
	 *   A Sunbeam sink shelf   (sa-) — morning: tap a card or drag it onto the sink.
	 *   B Twilight glow shelf  (tg-) — evening: tap a tile and it flies to the routine rail.
	 *   C Starry sticker shelf (ns-) — night: pick a puffy sticker, then tap or drag it into the next slot.
	 * Shared art only: BrushArt (6 inline step icons), BunnyFace (face.happy),
	 * FruitArt (fruit.apple, fruit.watermelon), Confetti and LumiSun. Existing
	 * localized messages only — no new art keys, no generated stickers, no new
	 * or mutated messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_STEPS,
		DRAG_THRESHOLD_PX,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		stepMessageKey,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/brush-teeth-prototype.js';
	import type { ToothStepId } from '#lib/brush-teeth.js';
	import BrushArt from '#lib/components/BrushArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const FLY_MS = 620;
	const DRAG_THRESHOLD = DRAG_THRESHOLD_PX;

	const STARS = [
		{ l: '12%', t: '16%', s: 0.34, d: '0s' },
		{ l: '32%', t: '40%', s: 0.24, d: '0.7s' },
		{ l: '64%', t: '14%', s: 0.4, d: '1.1s' },
		{ l: '78%', t: '52%', s: 0.26, d: '1.6s' },
		{ l: '20%', t: '68%', s: 0.3, d: '2.1s' },
		{ l: '52%', t: '62%', s: 0.22, d: '2.7s' }
	] as const;

	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2.1rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;

	interface FlyState {
		k: number;
		step: ToothStepId;
		x: number;
		y: number;
		dx: number;
		dy: number;
		dx2: number;
		dy2: number;
	}

	let variant = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(variant));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/brush-teeth', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function stepWord(step: ToothStepId): string {
		return words(stepMessageKey(step));
	}

	// ── Shared round state (all three iterations play the same four sequences) ─
	let board = $state(0);
	let placed = $state(0);
	let filled = $state(0);
	let deck = $state<ToothStepId[]>([...DEMO_BOARDS[0].deck]);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<ToothStepId | null>(null);
	let wrongStep = $state<ToothStepId | null>(null);
	let wrongSlot = $state<number | null>(null);
	let selected = $state<ToothStepId | null>(null);
	let misses = $state(0);

	// ── Drag + flight state ────────────────────────────────────────────────────
	let dragStep = $state<ToothStepId | null>(null);
	let dragActive = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dragHoverSink = $state(false);
	let dragHoverSlot = $state<number | null>(null);
	let dragOrigin = { x: 0, y: 0, pointerId: -1, step: null as ToothStepId | null };
	let suppressClickUntil = 0;
	let fly = $state<FlyState | null>(null);
	let flySeq = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const expected = $derived<ToothStepId | undefined>(done ? undefined : current.order[placed]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const remainingSteps = $derived(current.order.slice(placed));
	const shelfSteps = $derived(deck.filter((step) => remainingSteps.includes(step)));
	const hintText = $derived(expected === 'wet' ? m.brush_hint_first() : m.brush_hint_next());
	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: variant === 'C' && selected
					? active.helperPick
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

	function cancelDrag(): void {
		dragActive = false;
		dragStep = null;
		dragHoverSink = false;
		dragHoverSlot = null;
		dragOrigin = { x: 0, y: 0, pointerId: -1, step: null };
	}

	function start(): void {
		clearTimers();
		cancelDrag();
		suppressClickUntil = 0;
		fly = null;
		board = 0;
		placed = 0;
		filled = 0;
		deck = [...DEMO_BOARDS[0].deck];
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongStep = null;
		wrongSlot = null;
		selected = null;
		misses = 0;
	}

	function fillStep(index: number): void {
		filled = Math.max(filled, index + 1);
		if (index + 1 >= current.order.length) {
			pips = pips.map((on, slot) => (slot === board ? true : on));
		}
	}

	function launchFly(step: ToothStepId, slotIndex: number): void {
		const src = document
			.querySelector('.tg-tile[data-step="' + step + '"]')
			?.getBoundingClientRect();
		const dst = document
			.querySelector('.tg-rail-slot[data-slot="' + slotIndex + '"]')
			?.getBoundingClientRect();
		if (!src || !dst) return;
		const x = src.left + src.width / 2;
		const y = src.top + src.height / 2;
		const dx = dst.left + dst.width / 2 - x;
		const dy = dst.top + dst.height / 2 - y;
		const k = ++flySeq;
		fly = { k, step, x, y, dx, dy, dx2: dx * 0.55, dy2: dy * 0.55 - 30 };
		later(FLY_MS, () => {
			if (fly && fly.k === k) fly = null;
		});
	}

	function accept(step: ToothStepId): void {
		const at = placed;
		const last = at + 1 >= current.order.length;
		const myVariant = variant;
		feedback = 'correct';
		picked = step;
		wrongStep = null;
		wrongSlot = null;
		selected = null;
		playSfx('correct');
		if (myVariant === 'B' && !isReduced()) launchFly(step, at);
		if (isReduced()) fillStep(at);
		else later(PIP_DELAY_MS, () => fillStep(at));
		later(ADVANCE_MS, () => {
			feedback = null;
			picked = null;
			wrongStep = null;
			wrongSlot = null;
			selected = null;
			fly = null;
			if (last) {
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					placed = 0;
					filled = 0;
					deck = [];
					playSfx('win');
				} else {
					board += 1;
					placed = 0;
					filled = 0;
					deck = [...DEMO_BOARDS[board].deck];
				}
			} else {
				placed = at + 1;
				deck = deck.filter((item) => item !== step);
			}
		});
	}

	function reject(step: ToothStepId | null, slot: number | null = null): void {
		cancelDrag();
		fly = null;
		feedback = 'wrong';
		picked = step;
		wrongStep = step;
		wrongSlot = slot;
		selected = null;
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			feedback = null;
			picked = null;
			wrongStep = null;
			wrongSlot = null;
			selected = null;
		});
	}

	/** A + B: the card/tile itself is the answer. */
	function answerStep(step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant === 'C') return;
		if (step === expected) accept(step);
		else reject(step);
	}

	/** C: pick a puffy sticker (click), or unpick it. */
	function chooseCard(step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant !== 'C') return;
		if (selected === step) {
			selected = null;
			picked = null;
			playSfx('tap');
			return;
		}
		if (step === expected) {
			selected = step;
			picked = step;
			wrongStep = null;
			wrongSlot = null;
			playSfx('tap');
		} else {
			reject(step, null);
		}
	}

	/** C: tap a numbered shelf slot to stick the picked sticker in. */
	function placeSlot(slot: number): void {
		if (!alive || done || feedback !== null || variant !== 'C') return;
		if (selected === null) return;
		if (slot === placed && selected === expected) accept(selected);
		else reject(selected, slot);
	}

	/** C: drop a dragged sticker straight onto a numbered shelf slot. */
	function dropOnSlot(slot: number, step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant !== 'C') return;
		if (slot === placed && step === expected) accept(step);
		else reject(step, slot);
	}

	// ── Pointer drag (A: onto the sink, C: onto a numbered slot) ──────────────
	function isOverSink(x: number, y: number): boolean {
		const el = document.querySelector('.sa-sink');
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 12 && y <= r.bottom + 16;
	}

	function slotAtPoint(x: number, y: number): number | null {
		const slots = document.querySelectorAll<HTMLElement>('.ns-slot');
		for (const slot of slots) {
			const r = slot.getBoundingClientRect();
			if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) {
				return Number(slot.dataset.slot);
			}
		}
		return null;
	}

	function onCardPointerDown(event: PointerEvent, step: ToothStepId): void {
		if (!alive || done || feedback !== null || variant === 'B') return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragOrigin = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, step };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		// Synthetic hover moves (no button held, e.g. page scroll under a stationary mouse) never move a drag.
		if (event.pointerType === 'mouse' && event.buttons === 0) return;
		if (!alive || done || feedback !== null) {
			cancelDrag();
			return;
		}
		if (!dragActive) {
			const distance = Math.hypot(event.clientX - dragOrigin.x, event.clientY - dragOrigin.y);
			if (distance < DRAG_THRESHOLD || !dragOrigin.step) return;
			dragActive = true;
			dragStep = dragOrigin.step;
			dragX = event.clientX;
			dragY = event.clientY;
		}
		dragX = event.clientX;
		dragY = event.clientY;
		if (variant === 'A') {
			dragHoverSink = isOverSink(event.clientX, event.clientY);
			dragHoverSlot = null;
		} else {
			dragHoverSlot = slotAtPoint(event.clientX, event.clientY);
			dragHoverSink = false;
		}
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		const wasDrag = dragActive;
		const step = dragStep;
		const overSink = dragHoverSink;
		const overSlot = dragHoverSlot;
		dragOrigin = { x: 0, y: 0, pointerId: -1, step: null };
		if (!wasDrag) return;
		suppressClickUntil = performance.now() + 350;
		cancelDrag();
		if (!step) return;
		if (variant === 'A' && overSink) answerStep(step);
		else if (variant === 'C' && overSlot !== null) dropOnSlot(overSlot, step);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (dragOrigin.pointerId === -1 || event.pointerId !== dragOrigin.pointerId) return;
		cancelDrag();
	}

	function onCardClick(step: ToothStepId): void {
		if (performance.now() < suppressClickUntil) return;
		if (variant === 'C') chooseCard(step);
		else answerStep(step);
	}

	// ── Switcher: ?variant=A|B|C on load, replaceState on change ────────────
	function variantFromLocation(): PrototypeMechanicKey {
		try {
			const value = new URL(window.location.href).searchParams.get('variant');
			return isPrototypeKey(value) ? value : 'A';
		} catch {
			return 'A';
		}
	}

	onMount(() => {
		try {
			document.documentElement.dataset.brushProtoReady = 'true';
		} catch {
			/* hydration marker for the prototype test harness */
		}
		window.addEventListener('pointermove', onWindowPointerMove);
		window.addEventListener('pointerup', onWindowPointerUp);
		window.addEventListener('pointercancel', onWindowPointerCancel);
		const fromUrl = variantFromLocation();
		if (fromUrl !== variant) {
			variant = fromUrl;
			start();
		}
	});

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== variant) variant = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* dev-only URL sync */
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(variant);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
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
		if (typeof window !== 'undefined') {
			window.removeEventListener('pointermove', onWindowPointerMove);
			window.removeEventListener('pointerup', onWindowPointerUp);
			window.removeEventListener('pointercancel', onWindowPointerCancel);
		}
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const statePanel = $derived.by(() => {
		const nextWord = expected ? stepWord(expected) : '—';
		const pickedWord = picked ? stepWord(picked) : '';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done
				? '—'
				: `${m.brush_prompt()} → ${nextWord} · ${placed + 1}/${current.order.length}`,
			completed: done ? '—' : correct && placed + 1 >= current.order.length ? '1 / 1' : '0 / 1',
			choice:
				correct && picked
					? `Picked ${pickedWord} ✓`
					: wrongActive && wrongSlot !== null
						? `Slot ${wrongSlot + 1} · not next`
						: wrongActive && picked
							? `Picked ${pickedWord} · not next`
							: variant === 'C' && selected
								? `Picked ${stepWord(selected)}`
								: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});

	const dragOverLabel = $derived(
		variant === 'A'
			? dragHoverSink
				? 'sink'
				: 'none'
			: dragHoverSlot !== null
				? String(dragHoverSlot)
				: 'none'
	);
</script>

{#snippet sparks(extra: string)}
	<span class="br-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="br-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done br-done" data-mechanic={cfg.key}>
		<Confetti />
		<span class="br-win-rays" aria-hidden="true"></span>
		<div class="br-win-art" aria-hidden="true">
			<span class="br-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="br-win-plus" aria-hidden="true">+</span>
			<span class="br-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="br-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn br-win-btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Brush your teeth redesign round 2 (step shelf iterations)</title>
</svelte:head>

<div class="proto-top">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>
</div>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Brush your teeth — step shelf iterations</h1>
		<p>
			Round 1 picked <strong>A Sink-side step shelf</strong>: tap the next shuffled step card on the
			wooden shelf, in routine order. Round 2 iterates three interaction + sticker-style/UI takes on
			that same mechanic over the same four demo boards, which mirror the level ladder (levels 1, 4,
			7, 10) and are validated at module load through <code>validateDemoBoards()</code> against
			<code>BRUSH_LEVELS</code>, seeded <code>dealBrushSteps</code>, <code>isNextBrushStep</code>
			and
			<code>keepsBrushOrder</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{b.summary}{/each}. Learning
			goal: <strong>{m.brush_desc()}</strong> Localized prompt <code>brush_prompt</code>
			(<strong class="proto-prompt">“{m.brush_prompt()}”</strong>), hints
			<code>brush_hint_first</code>
			/ <code>brush_hint_next</code> (<strong class="proto-hint">“{m.brush_hint_first()}”</strong> /
			“{m.brush_hint_next()}”), <code>correctTap</code> “{m.correctTap()}”, <code>tryAgain</code>
			“{m.tryAgain()}” and <code>tooth_&#123;step&#125;</code> labels (e.g. <code>tooth_paste</code>
			→ “{stepWord('paste')}”).
			<strong>A Sunbeam sink shelf</strong>
			— a sunlit mint-tiled bathroom with a frosted window (shared LumiSun peeking in), sunbeams, an oval
			mirror, a ceramic sink with faucet drops, a toothbrush cup, bubbles, a chrome towel rail and Bunny.
			Tap the next step card or drag it onto the sink: a honey ring closes round the card with a step-number
			badge, the card hops, the sink splashes, 6 sparks fly, Bunny hops and the step hangs on the towel
			rail in order.
			<strong>B Twilight glow shelf</strong>
			— a cosy twilight bathroom with glowing vanity bulbs round an arched mirror, a starry window, warm
			steam wisps, a walnut shelf with an amber light strip and Bunny in a towel. Tap a glossy step tile
			and it arcs up to the numbered routine rail above the mirror with a honey ring, step-number badge
			and 6 sparks.
			<strong>C Starry sticker shelf</strong>
			— a starry night bathroom with a moonlit window, a shooting star, nightlight glow, numbered shelf
			slots, puffy peel-corner sticker cards and Bunny. Pick a puffy step sticker, then tap the next numbered
			slot — or drag the sticker straight into it — and it slaps down with a honey ring, step-number badge
			and 6 sparks. Shared gameplay: a right step gives localized <code>correctTap</code>
			“{m.correctTap()}”, a green and honey highlight, 6 sparks, a Bunny hop, <code>Yes!</code>,
			<code>playSfx('correct')</code>
			and a 1040 ms hold (3 honey pips; the current pip waits empty at the tap, fills after 140 ms, and
			the board advances when the hold ends); a wrong or out-of-order tap or drop gives localized
			<code>tryAgain</code> “{m.tryAgain()}” with a coral wobble, a 900 ms lock (clicks during the
			lock are ignored synchronously), a counted miss and no fail state. The 4th-board win card
			mounts
			<code>&lt;Confetti /&gt;</code> (skipped under reduced motion) with realistic apple +
			watermelon stickers in a dashed frame, 3 stars and localized Play again (<code>replay</code>
			“{m.replay()}”). Shared art only: <code>BrushArt</code>, <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>FruitArt</code> (<code>fruit.apple</code>, <code>fruit.watermelon</code>),
			<code>Confetti</code> and <code>LumiSun</code> — no new art keys, no generated stickers and no new
			or mutated messages in this iteration round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Brush your teeth step shelf iterations">
		{#each PROTOTYPE_MECHANICS as item (item.key)}
			<button
				class="proto-tab"
				class:active={variant === item.key}
				type="button"
				role="tab"
				aria-selected={variant === item.key}
				data-tab={item.key}
				data-prefix={item.prefix}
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
				<div class="br-head">
					<div class="br-eyebrow">
						<span class="proto-kicker">
							Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}
						</span>
					</div>
					<h2 class="proto-title">{m.brush_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<div class="br-hud">
						<div class="br-hud-group">
							<span class="br-hud-label">Boards</span>
							<div class="pips br-pips" aria-hidden="true">
								{#each pips as on, index (index)}
									<span class="pip br-pip" class:full={on} data-pip={index}></span>
								{/each}
							</div>
						</div>
						<span class="br-hud-sep" aria-hidden="true"></span>
						<div class="br-hud-group">
							<span class="br-hud-label">Routine</span>
							<div class="br-progress" aria-hidden="true">
								<span class="br-steps">
									{#each current.order as _, index (index)}
										<span class="br-step-dot" class:full={index < filled} data-step-dot={index}
										></span>
									{/each}
								</span>
								<span class="br-progress-text">
									Step {Math.min(placed + 1, current.order.length)} of {current.order.length}
								</span>
							</div>
						</div>
					</div>
					<div class="br-ask">
						<p class="br-prompt">{m.brush_prompt()}</p>
						<p class="br-hint">{hintText}</p>
					</div>
					<p class="br-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				</div>
			{/if}

			<div
				class="br-stage {active.prefix}-stage"
				class:stage-good={correct}
				class:stage-wrong={wrongActive}
				data-variant={variant}
				data-mechanic={variant}
				data-phase={done ? 'done' : 'answer'}
				data-board={board + 1}
				data-level={current.level}
				data-order={current.order.join('>')}
				data-answer={done ? '' : (expected ?? '')}
				data-placed={placed}
				data-feedback={done ? '' : (feedback ?? '')}
				data-selected={done ? '' : (selected ?? '')}
				data-drag={dragActive && dragStep ? dragStep : ''}
				data-drag-over={dragActive ? dragOverLabel : ''}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if variant === 'A'}
					<!-- ── A — Sunbeam sink shelf ──────────────────────────────────── -->
					<div class="sa-scene" aria-hidden="true">
						<span class="sa-tiles"></span>
						<span class="sa-beam sa-beam-1"></span>
						<span class="sa-beam sa-beam-2"></span>
						<span class="sa-window">
							<span class="sa-sky"></span>
							<span class="sa-cloud sa-cloud-1"></span>
							<span class="sa-cloud sa-cloud-2"></span>
							<span class="sa-sun-wrap"><LumiSun size="2.15rem" /></span>
							<span class="sa-mullion sa-mullion-v"></span>
							<span class="sa-mullion sa-mullion-h"></span>
							<span class="sa-sill"></span>
						</span>
						<span class="sa-mirror"><i></i></span>
						<span class="sa-towel"></span>
						<span class="sa-counter"></span>
						<i class="sa-bubble sa-bubble-1"></i>
						<i class="sa-bubble sa-bubble-2"></i>
						<i class="sa-bubble sa-bubble-3"></i>
						<i class="sa-bubble sa-bubble-4"></i>
						<i class="sa-bubble sa-bubble-5"></i>
					</div>
					<div class="sa-top">
						<div class="br-bunny sa-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sa-sink-wrap">
							<div
								class="sa-sink"
								class:hot={dragActive && dragHoverSink}
								data-drop={dragActive ? (dragHoverSink ? 'hot' : 'idle') : 'off'}
								aria-hidden="true"
							>
								<span class="sa-faucet"></span>
								<i class="sa-drip sa-drip-1"></i>
								<i class="sa-drip sa-drip-2"></i>
								<i class="sa-drip sa-drip-3"></i>
								<span class="sa-basin"><i class="sa-swirl"></i></span>
								<span class="sa-droptarget">Drop on the sink</span>
							</div>
							<span class="sa-cup" aria-hidden="true"><i></i></span>
						</div>
					</div>
					<div class="sa-rail" aria-hidden="true" data-rail-count={placed}>
						<span class="sa-rail-bar"></span>
						{#each current.order as step, index (step)}
							{@const isDone = index < placed}
							{@const isGood = index === placed && correct && picked === step}
							{#if isDone || isGood}
								<span
									class="sa-rail-item"
									class:good={isGood}
									data-rail-slot={index}
									data-done-step={isDone ? step : ''}
								>
									<i class="sa-rail-n">{index + 1}</i>
									<span class="sa-rail-art"><BrushArt {step} /></span>
								</span>
							{:else if index === placed}
								<span class="sa-rail-next" data-rail-next={index}><i>{index + 1}</i></span>
							{/if}
						{/each}
					</div>
					<div class="sa-shelf">
						<div class="sa-cards" role="group" aria-label={m.brush_prompt()}>
							{#each shelfSteps as step (step)}
								{@const isGood = correct && picked === step}
								{@const isBad = wrongActive && wrongStep === step}
								{@const isDragging = dragActive && dragStep === step}
								<button
									type="button"
									class="br-option sa-card"
									class:good={isGood}
									class:wrong={isBad}
									class:dragging={isDragging}
									data-step={step}
									data-index={current.order.indexOf(step)}
									disabled={feedback !== null}
									aria-label={stepWord(step)}
									onclick={() => onCardClick(step)}
									onpointerdown={(event) => onCardPointerDown(event, step)}
								>
									<span class="sa-card-art"><BrushArt {step} /></span>
									<span class="br-option-label">{stepWord(step)}</span>
									{#if isGood}
										<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
										{@render sparks('sa-burst')}
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{:else if variant === 'B'}
					<!-- ── B — Twilight glow shelf ─────────────────────────────────── -->
					<div class="tg-scene" aria-hidden="true">
						<span class="tg-tiles"></span>
						<span class="tg-glow"></span>
						<span class="tg-window">
							<span class="tg-sky"></span>
							<span class="tg-moon"></span>
							{#each STARS as star, index (index)}
								<i
									class="tg-star"
									style={`left:${star.l}; top:${star.t}; width:${star.s}rem; height:${star.s}rem; animation-delay:${star.d};`}
								></i>
							{/each}
							<span class="tg-mullion tg-mullion-v"></span>
							<span class="tg-mullion tg-mullion-h"></span>
							<span class="tg-sill"></span>
						</span>
						<i class="tg-bubble tg-bubble-1"></i>
						<i class="tg-bubble tg-bubble-2"></i>
						<i class="tg-bubble tg-bubble-3"></i>
						<i class="tg-bubble tg-bubble-4"></i>
						<i class="tg-bubble tg-bubble-5"></i>
						<i class="tg-steam tg-steam-1"></i>
						<i class="tg-steam tg-steam-2"></i>
						<i class="tg-steam tg-steam-3"></i>
						<span class="tg-counter"></span>
					</div>
					<div class="tg-top">
						<div class="tg-rail" aria-hidden="true" data-rail-count={placed}>
							<span class="tg-rail-rod"></span>
							<span class="tg-rail-slots">
								{#each current.order as step, index (step)}
									{@const isDone = index < placed}
									{@const isGood = index === placed && correct && picked === step}
									<span
										class="tg-rail-slot"
										class:done={isDone}
										class:good={isGood}
										class:next={index === placed + (correct ? 1 : 0)}
										data-slot={index}
										data-step={step}
										data-done-step={isDone ? step : ''}
									>
										<i class="tg-rail-n">{index + 1}</i>
										{#if isDone}
											<span class="tg-rail-art"><BrushArt {step} /></span>
										{:else if isGood}
											<span class="tg-rail-art"><BrushArt {step} /></span>
											<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
											{@render sparks('tg-burst')}
										{:else}
											<span class="tg-rail-empty" aria-hidden="true">•</span>
										{/if}
									</span>
								{/each}
							</span>
						</div>
						<div class="tg-mid">
							<div class="br-bunny tg-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="tg-mirror" aria-hidden="true">
								<i class="tg-mirror-glass"><i class="tg-mirror-shine"></i></i>
								<i class="tg-bulb tg-bulb-1"></i>
								<i class="tg-bulb tg-bulb-2"></i>
								<i class="tg-bulb tg-bulb-3"></i>
								<i class="tg-bulb tg-bulb-4"></i>
								<i class="tg-bulb tg-bulb-5"></i>
								<i class="tg-bulb tg-bulb-6"></i>
							</span>
							<div class="tg-sink-wrap">
								<span class="tg-sink" aria-hidden="true">
									<i class="tg-faucet"></i>
									<i class="tg-drop tg-drop-1"></i>
									<i class="tg-drop tg-drop-2"></i>
									<i class="tg-drop tg-drop-3"></i>
									<i class="tg-basin"></i>
								</span>
								<span class="tg-cup" aria-hidden="true"><i></i></span>
							</div>
						</div>
					</div>
					<div class="tg-shelf">
						<span class="tg-shelf-glow" aria-hidden="true"></span>
						<div class="tg-tiles-row" role="group" aria-label={m.brush_prompt()}>
							{#each shelfSteps as step (step)}
								{@const isGood = correct && picked === step}
								{@const isBad = wrongActive && wrongStep === step}
								<button
									type="button"
									class="br-option tg-tile"
									class:good={isGood}
									class:wrong={isBad}
									data-step={step}
									data-index={current.order.indexOf(step)}
									disabled={feedback !== null}
									aria-label={stepWord(step)}
									onclick={() => answerStep(step)}
								>
									<span class="tg-tile-art"><BrushArt {step} /></span>
									<span class="br-option-label">{stepWord(step)}</span>
								</button>
							{/each}
						</div>
					</div>
				{:else}
					<!-- ── C — Starry sticker shelf ────────────────────────────────── -->
					<div class="ns-scene" aria-hidden="true">
						<span class="ns-wall"></span>
						<span class="ns-glow"></span>
						<span class="ns-window">
							<span class="ns-sky"></span>
							<span class="ns-moon-glow"></span>
							<span class="ns-moon"></span>
							{#each STARS as star, index (index)}
								<i
									class="ns-star"
									style={`left:${star.l}; top:${star.t}; width:${star.s}rem; height:${star.s}rem; animation-delay:${star.d};`}
								></i>
							{/each}
							<i class="ns-shoot"></i>
							<span class="ns-mullion ns-mullion-v"></span>
							<span class="ns-mullion ns-mullion-h"></span>
							<span class="ns-sill"></span>
						</span>
						<span class="ns-counter"></span>
						<i class="ns-nightlight"><i></i></i>
						<i class="ns-bubble ns-bubble-1"></i>
						<i class="ns-bubble ns-bubble-2"></i>
						<i class="ns-bubble ns-bubble-3"></i>
						<i class="ns-bubble ns-bubble-4"></i>
					</div>
					<div class="ns-top">
						<div class="ns-slots" role="group" aria-label="Routine slots">
							{#each current.order as step, index (step)}
								{@const isDone = index < placed}
								{@const isTarget = index === placed}
								{@const isGood = isTarget && correct && picked === step}
								{@const isBad = wrongActive && wrongSlot === index}
								{@const isHot = dragActive && dragHoverSlot === index}
								<button
									type="button"
									class="br-slot ns-slot"
									class:done={isDone}
									class:next={!wrongActive && index === placed + (correct ? 1 : 0)}
									class:good={isGood}
									class:wrong={isBad}
									class:hot={isHot}
									data-slot={index}
									data-step={step}
									data-hot={isHot ? 'true' : 'false'}
									disabled={feedback !== null || isDone}
									aria-label={`Slot ${index + 1}`}
									onclick={() => placeSlot(index)}
								>
									<span class="ns-slot-n" aria-hidden="true">{index + 1}</span>
									{#if isDone}
										<span class="ns-slot-art"><BrushArt {step} /></span>
									{:else if isGood}
										<span class="ns-slot-art"><BrushArt {step} /></span>
										<span class="br-badge" data-badge={placed + 1}>{placed + 1}</span>
										{@render sparks('ns-burst')}
									{:else}
										<span class="ns-slot-empty" aria-hidden="true">+</span>
									{/if}
								</button>
							{/each}
						</div>
						<div class="ns-mid">
							<div class="br-bunny ns-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="ns-mirror" aria-hidden="true"><i></i></span>
							<div class="ns-sink-wrap">
								<span class="ns-sink" aria-hidden="true">
									<i class="ns-faucet"></i>
									<i class="ns-drop ns-drop-1"></i>
									<i class="ns-drop ns-drop-2"></i>
									<i class="ns-drop ns-drop-3"></i>
									<i class="ns-basin"></i>
								</span>
								<span class="ns-cup" aria-hidden="true"><i></i></span>
							</div>
						</div>
					</div>
					<div class="ns-shelf">
						<div class="ns-cards" role="group" aria-label={active.helperIdle}>
							{#each shelfSteps as step (step)}
								{@const isSelected = selected === step && feedback === null}
								{@const isUsed = correct && picked === step}
								{@const isBad = wrongActive && wrongStep === step && wrongSlot === null}
								{@const isDragging = dragActive && dragStep === step}
								<button
									type="button"
									class="br-option ns-card"
									class:selected={isSelected}
									class:used={isUsed}
									class:wrong={isBad}
									class:dragging={isDragging}
									data-step={step}
									data-index={current.order.indexOf(step)}
									disabled={feedback !== null}
									aria-label={stepWord(step)}
									aria-pressed={isSelected}
									onclick={() => onCardClick(step)}
									onpointerdown={(event) => onCardPointerDown(event, step)}
								>
									<span class="ns-peel" aria-hidden="true"></span>
									<span class="ns-card-art"><BrushArt {step} /></span>
									<span class="br-option-label">{stepWord(step)}</span>
									{#if isSelected}
										<span class="ns-picked" aria-hidden="true">✓</span>
									{/if}
								</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback br-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Brush your teeth">
		<h2>
			Shared art reused
			<small>
				BrushArt (the six shared step icons), BunnyFace (<code>face.happy</code>) as the bathroom
				helper, FruitArt (<code>fruit.apple</code>, <code>fruit.watermelon</code>) on the win card
				and LumiSun in the sunny window — shared components and existing messages only; no new art
				keys, no generated stickers and no new or mutated messages in this iteration round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_STEPS as step (step)}
				<figure class="cue-item" data-cue={stepMessageKey(step)}>
					<span class="cue-art cue-brush"><BrushArt {step} /></span>
					<figcaption>
						<code>{stepMessageKey(step)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face.happy">
				<span class="cue-art cue-bunny"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-cue="lumi.sun">
				<span class="cue-art cue-sun"><LumiSun size="2.5rem" /></span>
				<figcaption><code>lumi.sun</code><small class="cue-shared">shared</small></figcaption>
			</figure>
		</div>
	</section>
</div>

{#if dragActive && dragStep}
	{#if variant === 'A'}
		<div
			class="sa-ghost"
			class:over={dragHoverSink}
			data-ghost={dragStep}
			data-over={dragHoverSink ? 'sink' : 'none'}
			style={`left:${dragX}px; top:${dragY}px;`}
			aria-hidden="true"
		>
			<span class="sa-ghost-art"><BrushArt step={dragStep} /></span>
			<span class="sa-ghost-label">{stepWord(dragStep)}</span>
		</div>
	{:else if variant === 'C'}
		<div
			class="ns-ghost"
			class:over={dragHoverSlot !== null}
			data-ghost={dragStep}
			data-over={dragHoverSlot !== null ? String(dragHoverSlot) : 'none'}
			style={`left:${dragX}px; top:${dragY}px;`}
			aria-hidden="true"
		>
			<span class="ns-ghost-art"><BrushArt step={dragStep} /></span>
			<span class="ns-ghost-label">{stepWord(dragStep)}</span>
		</div>
	{/if}
{/if}

{#if fly}
	<span
		class="tg-fly"
		data-fly={fly.step}
		style={`left:${fly.x}px; top:${fly.y}px; --dx:${fly.dx}px; --dy:${fly.dy}px; --dx2:${fly.dx2}px; --dy2:${fly.dy2}px;`}
		aria-hidden="true"
	>
		<span class="tg-fly-art"><BrushArt step={fly.step} /></span>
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
			<strong>{variant}</strong> · {active.label}
		</span>
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={variant === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={variant === item.key}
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

<svelte:window onkeydown={onSwitcherKey} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-top {
		max-width: 65rem;
		margin: 0 auto;
		padding: 0.85rem 0.9rem 0;
	}

	.proto-top .back-link {
		min-height: 2.8rem;
		padding: 0.45rem 1.2rem;
		font-size: 1.05rem;
		margin-bottom: 0;
		box-shadow: 0 3px 0 #c4841a;
	}

	.proto-shell {
		max-width: 65rem;
		margin: 0 auto;
		padding: 0.7rem 0.9rem 4.4rem;
	}

	.proto-banner {
		margin: 0 0 0.85rem;
		padding: 1.05rem 1.3rem;
		border-radius: 1.25rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 92% 0%, rgba(198, 228, 255, 0.55), transparent 38%),
			radial-gradient(circle at 4% 100%, rgba(255, 224, 170, 0.5), transparent 36%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef6ff);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.65rem;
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
		font-size: 1.7rem;
		line-height: 1.15;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.52;
		font-size: 0.9rem;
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
		margin: 0.85rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.62rem;
		padding: 0.62rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.1rem;
		transition:
			border-color 150ms ease,
			background 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.32rem 0.85rem rgba(245, 166, 35, 0.26);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffc35a, #f5a623);
		color: #ffffff;
		font-weight: 800;
		font-size: 0.95rem;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.4),
			0 0.15rem 0 #c4841a;
	}

	.proto-tab[data-prefix='tg'] .proto-tab-key {
		background: linear-gradient(180deg, #33487e, #1c2a56);
		color: #ffe2a8;
		box-shadow:
			inset 0 0 0 2px #f5b84a,
			0 0.15rem 0 #0d1433;
	}

	.proto-tab[data-prefix='ns'] .proto-tab-key {
		background: linear-gradient(180deg, #2b3575, #1a2352);
		color: #fff3c4;
		box-shadow:
			inset 0 0 0 2px #aeb9ff,
			0 0.15rem 0 #0a1030;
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
		margin-top: 0.16rem;
		font-size: 0.71rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 18rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1rem 1.1rem 0.85rem;
		min-width: 0;
	}

	/* ── Player header: prompt hierarchy ──────────────────────────────────── */
	.br-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.32rem;
	}

	.proto-kicker {
		display: inline-block;
		margin: 0;
		padding: 0.2rem 0.75rem;
		border-radius: 999px;
		background: #fff3de;
		border: 1px solid #f2dcb8;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #a0692c;
		text-align: center;
	}

	.proto-title {
		margin: 0.08rem 0 0;
		text-align: center;
		font-size: 1.9rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto;
		max-width: 37rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.45;
	}

	.br-hud {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
		margin-top: 0.14rem;
		padding: 0.34rem 0.9rem;
		border-radius: 999px;
		background: #fff9ee;
		border: 1px solid #f0dfc4;
		box-shadow: inset 0 1px 0 #ffffff;
	}

	.br-hud-group {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.br-hud-label {
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #a67b4a;
	}

	.br-hud-sep {
		width: 1px;
		height: 1.3rem;
		background: #ecd9bd;
	}

	.br-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.36rem;
		margin: 0;
	}

	.br-pip {
		position: relative;
		display: block;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #dfc9a4;
		box-shadow: inset 0 2px 3px rgba(120, 90, 50, 0.22);
		transition:
			background-color 120ms ease,
			border-color 120ms ease,
			transform 120ms ease,
			box-shadow 120ms ease;
	}

	.br-pip::after {
		content: '';
		position: absolute;
		left: 20%;
		top: 14%;
		width: 30%;
		height: 24%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.62);
	}

	.br-pip.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.14);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.24),
			inset 0 2px 3px rgba(160, 90, 10, 0.26);
	}

	.br-progress {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		margin: 0;
	}

	.br-steps {
		display: inline-flex;
		gap: 0.22rem;
		align-items: center;
	}

	.br-step-dot {
		width: 0.66rem;
		height: 0.66rem;
		border-radius: 999px;
		background: #fff7e8;
		border: 2px solid #e6cda8;
		transition:
			background-color 120ms ease,
			border-color 120ms ease,
			transform 120ms ease;
	}

	.br-step-dot.full {
		background: #f5a623;
		border-color: #f5a623;
		transform: scale(1.14);
	}

	.br-progress-text {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #a67b4a;
		white-space: nowrap;
	}

	.br-ask {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		margin-top: 0.12rem;
	}

	.br-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.2;
	}

	.br-hint {
		margin: 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.br-helper {
		margin: 0.1rem auto 0;
		max-width: 33rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.8rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.br-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.br-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ───────────────────────────────────────────── */
	.br-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		box-shadow: 0 0.4rem 0.9rem rgba(122, 84, 52, 0.1);
		-webkit-user-select: none;
		user-select: none;
	}

	.br-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff7e6 0%, #fffdf7 42%, #e9f6ff 100%);
		padding: 0.4rem;
		border-color: #f0d7ae;
	}

	.br-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: none;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			border-color 170ms ease,
			background 170ms ease,
			opacity 170ms ease;
	}

	.br-option:disabled {
		cursor: default;
	}

	.br-option-art,
	.sa-card-art,
	.tg-tile-art,
	.ns-card-art {
		display: block;
		flex: none;
		pointer-events: none;
	}

	.sa-card-art :global(svg),
	.tg-tile-art :global(svg),
	.ns-card-art :global(svg),
	.sa-rail-art :global(svg),
	.tg-rail-art :global(svg),
	.ns-slot-art :global(svg),
	.sa-ghost-art :global(svg),
	.ns-ghost-art :global(svg),
	.tg-fly-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-option-label {
		display: block;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		color: var(--ink);
		pointer-events: none;
	}

	.br-option.good,
	.sa-rail-item.good,
	.tg-rail-slot.good {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.55rem 0.95rem rgba(140, 90, 20, 0.24);
		animation: br-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.br-option.wrong,
	.br-slot.wrong {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: br-wobble 420ms ease-in-out 1;
	}

	@keyframes br-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.68rem) scale(1.07) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	@keyframes br-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.34rem) rotate(-5deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	.br-badge {
		position: absolute;
		top: -0.5rem;
		right: -0.48rem;
		z-index: 7;
		display: grid;
		place-items: center;
		min-width: 1.5rem;
		height: 1.5rem;
		padding: 0 0.26rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.br-burst {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.br-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 1.5px rgba(255, 255, 255, 0.9),
			0 0 0.55rem rgba(255, 190, 70, 0.95);
		animation: br-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.br-spark:nth-child(2n) {
		background: #ffc53d;
	}

	.br-spark:nth-child(3n) {
		background: #ffe27a;
	}

	.br-spark:nth-child(4n) {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 0.14rem;
		background: #ff9d3c;
	}

	@keyframes br-spark-fly {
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

	.br-feedback {
		margin: 0.45rem 0 0.05rem;
		min-height: 2.1rem;
		font-size: 1.35rem;
	}

	/* Shared bunny wrapper */
	.br-bunny {
		position: absolute;
		z-index: 4;
	}

	.br-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-bunny.hop {
		animation: br-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes br-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* Drag ghosts (A + C) */
	.sa-ghost,
	.ns-ghost {
		position: fixed;
		z-index: 250;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		width: 5.6rem;
		padding: 0.5rem 0.4rem 0.45rem;
		border-radius: 1.1rem;
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff3da);
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.28),
			0 1rem 1.6rem rgba(40, 25, 10, 0.38);
		transform: translate(-50%, -50%) rotate(-4deg) scale(1.06);
		pointer-events: none;
		transition:
			box-shadow 140ms ease,
			border-color 140ms ease;
	}

	.sa-ghost.over,
	.ns-ghost.over {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.34rem rgba(93, 168, 95, 0.36),
			0 0 1.4rem rgba(93, 168, 95, 0.55),
			0 1rem 1.6rem rgba(40, 25, 10, 0.38);
	}

	.sa-ghost-art,
	.ns-ghost-art {
		display: block;
		width: 3rem;
		height: 3rem;
	}

	.sa-ghost-label,
	.ns-ghost-label {
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
	}

	.ns-ghost {
		border-radius: 1.25rem;
		border-color: #ffffff;
		background: linear-gradient(180deg, #fdfcff, #ece8fa);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 1rem 1.6rem rgba(6, 8, 30, 0.5);
	}

	.ns-ghost .ns-ghost-art {
		padding: 0.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f4f8ff 0%, #d5e2ff 62%, #b8c8f7 100%);
	}

	.ns-ghost .ns-ghost-label {
		color: #3b3560;
	}

	/* ── A — Sunbeam sink shelf (sa-) ─────────────────────────────────────── */
	.sa-stage {
		background: linear-gradient(
			180deg,
			#b9e4fb 0%,
			#d6f0fb 22%,
			#e9f7f1 50%,
			#f9ecda 78%,
			#eed7ba 100%
		);
		padding: 0.5rem 0.6rem 1rem;
	}

	.sa-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sa-tiles {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 60%;
		background:
			repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 1.9rem),
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.6) 0 2px, transparent 2px 1.9rem),
			linear-gradient(180deg, #a5daf4 0%, #c4eaf8 46%, #dff4ee 100%);
		box-shadow: inset 0 -0.6rem 1rem rgba(255, 255, 255, 0.6);
	}

	.sa-tiles::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.4rem;
		background: linear-gradient(180deg, #ffffff, #d7eef9);
		border-bottom: 2px solid rgba(120, 170, 200, 0.25);
	}

	.sa-beam {
		position: absolute;
		top: -12%;
		left: -6%;
		width: 46%;
		height: 132%;
		background: linear-gradient(
			100deg,
			rgba(255, 247, 214, 0) 0%,
			rgba(255, 244, 200, 0.62) 45%,
			rgba(255, 247, 214, 0) 100%
		);
		transform: rotate(18deg);
		transform-origin: top left;
		filter: blur(2px);
		animation: sa-beam-breathe 6.5s ease-in-out infinite;
	}

	.sa-beam-2 {
		left: 24%;
		width: 26%;
		opacity: 0.55;
		animation-delay: -2.8s;
	}

	@keyframes sa-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
			transform: rotate(18deg) scaleX(0.92);
		}
		50% {
			opacity: 0.9;
			transform: rotate(18deg) scaleX(1.06);
		}
	}

	.sa-window {
		position: absolute;
		left: 0.9rem;
		top: 0.55rem;
		width: 5.7rem;
		height: 4.2rem;
		border-radius: 1rem;
		border: 0.32rem solid #fffdf7;
		background: linear-gradient(180deg, #74bff0 0%, #b6e3fb 55%, #fdf2d2 100%);
		box-shadow:
			0 0.3rem 0.55rem rgba(70, 110, 140, 0.26),
			inset 0 0 0 2px #d6ecf8;
	}

	.sa-sky {
		position: absolute;
		inset: 0.3rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0) 40%, rgba(255, 246, 214, 0.7) 100%);
		overflow: hidden;
	}

	.sa-cloud {
		position: absolute;
		width: 1.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.94);
		box-shadow:
			0.42rem -0.2rem 0 -0.05rem rgba(255, 255, 255, 0.94),
			-0.38rem 0.06rem 0 -0.08rem rgba(255, 255, 255, 0.86);
		animation: sa-cloud-drift 9s ease-in-out infinite alternate;
	}

	.sa-cloud-1 {
		left: 0.45rem;
		top: 0.95rem;
	}

	.sa-cloud-2 {
		right: 0.4rem;
		top: 1.85rem;
		width: 1.1rem;
		opacity: 0.85;
		animation-delay: -4.2s;
	}

	@keyframes sa-cloud-drift {
		from {
			transform: translateX(-0.22rem);
		}
		to {
			transform: translateX(0.3rem);
		}
	}

	.sa-sun-wrap {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		display: block;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		filter: drop-shadow(0 0 0.5rem rgba(255, 210, 90, 0.85));
		animation: sa-sun-pulse 4.2s ease-in-out infinite;
	}

	.sa-sun-wrap :global(.lumi-sun) {
		display: block;
	}

	@keyframes sa-sun-pulse {
		0%,
		100% {
			transform: scale(0.94) rotate(-6deg);
		}
		50% {
			transform: scale(1.08) rotate(6deg);
		}
	}

	.sa-mullion {
		position: absolute;
		background: #fffdf7;
		box-shadow: 0 0 0 1px rgba(190, 220, 236, 0.6);
	}

	.sa-mullion-v {
		left: 50%;
		top: 0.3rem;
		bottom: 0.3rem;
		width: 0.16rem;
		margin-left: -0.08rem;
	}

	.sa-mullion-h {
		left: 0.3rem;
		right: 0.3rem;
		top: 50%;
		height: 0.16rem;
		margin-top: -0.08rem;
	}

	.sa-sill {
		position: absolute;
		left: -0.42rem;
		right: -0.42rem;
		bottom: -0.46rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffdf7, #e7dcc9);
		box-shadow: 0 0.14rem 0.22rem rgba(70, 90, 110, 0.28);
	}

	.sa-mirror {
		position: absolute;
		top: 0.55rem;
		right: 1.05rem;
		width: 6rem;
		height: 3.4rem;
		border-radius: 1.8rem 1.8rem 0.7rem 0.7rem;
		border: 0.3rem solid #f0d9b8;
		background: linear-gradient(140deg, #dff3ff 0 38%, #ffffff 45% 55%, #cfeaff 62% 100%);
		box-shadow:
			0 0.3rem 0.5rem rgba(80, 60, 40, 0.2),
			inset 0 0 0 2px rgba(255, 255, 255, 0.72);
		overflow: hidden;
	}

	.sa-mirror i {
		position: absolute;
		top: -70%;
		left: -50%;
		width: 40%;
		height: 240%;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92), transparent);
		transform: rotate(24deg);
		animation: sa-shine 3.2s ease-in-out infinite;
	}

	@keyframes sa-shine {
		0% {
			left: -50%;
		}
		55%,
		100% {
			left: 125%;
		}
	}

	.sa-towel {
		position: absolute;
		left: 7.1rem;
		top: 1.15rem;
		width: 1.55rem;
		height: 2.7rem;
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		background: linear-gradient(
			180deg,
			#ffd9dd 0 16%,
			#f4a3a3 16% 46%,
			#fff4f4 46% 56%,
			#f4a3a3 56% 100%
		);
		border: 2px solid #ffffff;
		box-shadow: 0 0.25rem 0.4rem rgba(80, 60, 40, 0.18);
	}

	.sa-towel::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.5rem;
		height: 0.5rem;
		margin-left: -0.25rem;
		border-radius: 50%;
		border: 0.16rem solid #b9c9d4;
		background: #d9e6ee;
	}

	.sa-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 30%;
		background: linear-gradient(180deg, #f8ebd7 0%, #edd8bc 100%);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.65);
	}

	.sa-bubble,
	.tg-bubble,
	.ns-bubble {
		position: absolute;
		border-radius: 50%;
		border: 1px solid rgba(255, 255, 255, 0.85);
	}

	.sa-bubble {
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.5) 42%,
			rgba(126, 192, 240, 0.42) 100%
		);
		animation: sa-bubble-rise 4.4s ease-in-out infinite;
	}

	@keyframes sa-bubble-rise {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
			opacity: 0.7;
		}
		50% {
			transform: translate(0.28rem, -0.85rem) scale(1.08);
			opacity: 1;
		}
	}

	.sa-bubble-1 {
		left: 21%;
		top: 22%;
		width: 0.72rem;
		height: 0.72rem;
	}

	.sa-bubble-2 {
		left: 46%;
		top: 56%;
		width: 0.56rem;
		height: 0.56rem;
		animation-delay: -1.3s;
	}

	.sa-bubble-3 {
		right: 30%;
		top: 46%;
		width: 0.84rem;
		height: 0.84rem;
		animation-delay: -2.2s;
	}

	.sa-bubble-4 {
		right: 6%;
		top: 26%;
		width: 0.52rem;
		height: 0.52rem;
		animation-delay: -3.1s;
	}

	.sa-bubble-5 {
		left: 60%;
		top: 9%;
		width: 0.46rem;
		height: 0.46rem;
		animation-delay: -0.7s;
	}

	.sa-top {
		position: relative;
		z-index: 3;
		height: 8.6rem;
	}

	.sa-bunny {
		left: 0.5rem;
		bottom: 0.35rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sa-sink-wrap {
		position: absolute;
		right: 0.5rem;
		bottom: 0.15rem;
		width: 8.6rem;
		height: 6.4rem;
	}

	.sa-sink {
		--spout: 1.3rem;
		position: absolute;
		right: 0;
		bottom: 0;
		width: 6.6rem;
		height: 2.5rem;
		border-radius: 0.62rem 0.62rem 1.5rem 1.5rem / 0.5rem 0.5rem 1.7rem 1.7rem;
		background: linear-gradient(180deg, #ffffff 0%, #ecf6fb 52%, #cfe2ee 100%);
		border: 2px solid #c3dbe8;
		box-shadow:
			0 0.3rem 0 #a9c4d4,
			0 0.5rem 0.7rem rgba(70, 100, 120, 0.26),
			inset 0 2px 0 rgba(255, 255, 255, 0.9);
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.sa-sink::after {
		content: '';
		position: absolute;
		inset: -0.42rem -0.36rem -0.36rem;
		border-radius: 1rem 1rem 1.9rem 1.9rem;
		border: 2px dashed #5da85f;
		opacity: 0;
		pointer-events: none;
		transition: opacity 150ms ease;
	}

	.sa-sink[data-drop='idle'] {
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0.3rem 0 #a9c4d4,
			0 0.5rem 0.7rem rgba(70, 100, 120, 0.26);
	}

	.sa-sink.hot {
		border-color: #5da85f;
		transform: translateY(-0.12rem) scale(1.05);
		box-shadow:
			0 0 0 0.3rem rgba(93, 168, 95, 0.38),
			0 0 1.4rem rgba(93, 168, 95, 0.6),
			0 0.4rem 0 #7fae86,
			0 0.6rem 0.8rem rgba(40, 80, 50, 0.3);
	}

	.sa-sink.hot::after {
		opacity: 1;
		animation: sa-drop-ring 0.9s ease-in-out infinite;
	}

	@keyframes sa-drop-ring {
		0%,
		100% {
			transform: scale(0.97);
		}
		50% {
			transform: scale(1.04);
		}
	}

	.sa-faucet {
		position: absolute;
		left: 50%;
		bottom: 2.3rem;
		width: 2.9rem;
		height: 2rem;
		transform: translateX(-50%);
		border: 0.38rem solid #a9c0cf;
		border-bottom: none;
		border-radius: 1.6rem 1.6rem 0 0;
		box-shadow:
			inset 0.12rem 0.12rem 0 rgba(255, 255, 255, 0.55),
			0 0.14rem 0.2rem rgba(70, 100, 120, 0.22);
	}

	.sa-faucet::before {
		content: '';
		position: absolute;
		left: -1.12rem;
		bottom: -0.06rem;
		width: 0.72rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffc35a, #e08c0f);
		box-shadow: 0 0.1rem 0.16rem rgba(140, 90, 20, 0.3);
	}

	.sa-faucet::after {
		content: '';
		position: absolute;
		right: -0.66rem;
		bottom: -0.1rem;
		width: 0.78rem;
		height: 0.58rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #c7d8e3, #98b1c1);
	}

	.sa-drip {
		position: absolute;
		top: 0.42rem;
		width: 0.34rem;
		height: 0.56rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
		background: linear-gradient(180deg, #a9d9fb, #4f9fe0);
		opacity: 0;
		animation: sa-drip-fall 1.9s ease-in infinite;
	}

	.sa-drip-1 {
		left: calc(50% + var(--spout));
	}

	.sa-drip-2 {
		left: calc(50% + var(--spout) - 0.52rem);
		animation-delay: -0.65s;
	}

	.sa-drip-3 {
		left: calc(50% + var(--spout) + 0.36rem);
		animation-delay: -1.3s;
	}

	@keyframes sa-drip-fall {
		0% {
			transform: translateY(-0.5rem) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translateY(1.45rem) scale(1);
			opacity: 0;
		}
	}

	.sa-basin {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 0.26rem;
		height: 0.98rem;
		border-radius: 0.4rem 0.4rem 1.3rem 1.3rem / 0.3rem 0.3rem 1.1rem 1.1rem;
		background: radial-gradient(ellipse at 50% 18%, #d3ebf8 0%, #a8d3ea 68%, #bfe0f0 100%);
		box-shadow: inset 0 0.16rem 0.3rem rgba(70, 110, 140, 0.36);
	}

	.sa-swirl {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 1.15rem;
		height: 0.5rem;
		margin: -0.25rem 0 0 -0.58rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.88);
		border-left-color: transparent;
		border-right-color: transparent;
		animation: sa-swirl 2.8s linear infinite;
	}

	@keyframes sa-swirl {
		to {
			transform: rotate(360deg);
		}
	}

	.sa-droptarget {
		position: absolute;
		left: 50%;
		top: -2rem;
		transform: translateX(-50%) scale(0.84);
		padding: 0.14rem 0.6rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.2;
		white-space: nowrap;
		box-shadow: 0 0.2rem 0.4rem rgba(140, 90, 20, 0.3);
		opacity: 0;
		transition:
			opacity 150ms ease,
			transform 150ms ease,
			background-color 150ms ease;
	}

	.sa-sink[data-drop='idle'] .sa-droptarget,
	.sa-sink.hot .sa-droptarget {
		opacity: 1;
		transform: translateX(-50%) scale(1);
	}

	.sa-sink.hot .sa-droptarget {
		background: #5da85f;
	}

	.sa-cup {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.85rem;
		height: 2.15rem;
		border-radius: 0.25rem 0.25rem 0.78rem 0.78rem;
		background: linear-gradient(180deg, #a9d8f7 0%, #74b9ea 62%, #5aa4dc 100%);
		border: 2px solid #ffffff;
		box-shadow:
			0 0.24rem 0 #4d90c2,
			0 0.4rem 0.5rem rgba(70, 110, 140, 0.26),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.6);
	}

	.sa-cup i {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 0.42rem;
		height: 2.2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0 26%, #e4574f 26% 34%, #7ec0f0 34% 100%);
		border: 1px solid #d7e7f2;
		transform: translateX(-50%) translateY(-1.15rem) rotate(13deg);
		transform-origin: bottom center;
	}

	.sa-rail {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.25rem;
		margin: -0.35rem 0.55rem 0;
	}

	.sa-rail-bar {
		position: absolute;
		left: 0.3rem;
		right: 0.3rem;
		top: 0.42rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff 0%, #d3dee6 45%, #9db3c2 100%);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 90, 110, 0.32);
	}

	.sa-rail-bar::before,
	.sa-rail-bar::after {
		content: '';
		position: absolute;
		top: -0.16rem;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff, #c3d2dc 60%, #8fa6b6 100%);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 90, 110, 0.32);
	}

	.sa-rail-bar::before {
		left: -0.2rem;
	}

	.sa-rail-bar::after {
		right: -0.2rem;
	}

	.sa-rail-item,
	.sa-rail-next {
		position: relative;
		margin-top: 0.8rem;
	}

	.sa-rail-item {
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		background: linear-gradient(180deg, #fffefb, #fff2dc);
		border: 2px solid #f5a623;
		box-shadow:
			0 0.2rem 0 #d99b3a,
			0 0.35rem 0.5rem rgba(80, 45, 15, 0.26);
	}

	.sa-rail-item::before,
	.sa-rail-next::before {
		content: '';
		position: absolute;
		top: -0.68rem;
		left: 50%;
		width: 0.3rem;
		height: 0.68rem;
		margin-left: -0.15rem;
		border-radius: 999px;
		background: #b3c5d1;
	}

	.sa-rail-item.good {
		animation: sa-rail-pop 540ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes sa-rail-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.8rem) scale(0.6);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1.06);
		}
	}

	.sa-rail-art {
		display: block;
		width: 78%;
		height: 78%;
	}

	.sa-rail-n {
		position: absolute;
		top: -0.5rem;
		left: -0.45rem;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 1.2rem;
		height: 1.2rem;
		padding: 0 0.18rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.6rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.sa-rail-next {
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		border: 2px dashed rgba(170, 122, 72, 0.75);
		background: rgba(255, 253, 247, 0.6);
		animation: sa-next-pulse 1.7s ease-in-out infinite;
	}

	@keyframes sa-next-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.82;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	.sa-rail-next i {
		display: grid;
		place-items: center;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 999px;
		background: rgba(245, 166, 35, 0.92);
		color: #ffffff;
		font-size: 0.64rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.sa-shelf {
		position: relative;
		z-index: 3;
		margin: 0.15rem 0.35rem 0;
		padding: 0.9rem 0.6rem 0.62rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #ecc48b 0%, #dba464 16%, #c58c4e 60%, #b0763d 100%);
		box-shadow:
			0 0.4rem 0 #8a5627,
			0 0.7rem 1rem rgba(80, 45, 15, 0.28),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.sa-shelf::before {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 0.36rem;
		height: 0.42rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.2) 0 14px,
			transparent 14px 34px,
			rgba(120, 70, 30, 0.15) 34px 52px,
			transparent 52px 82px
		);
		pointer-events: none;
	}

	.sa-shelf::after {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: -0.38rem;
		height: 0.55rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #f9e0b5, #e5b579 58%, #cf9a5c);
		box-shadow:
			0 2px 0 rgba(255, 255, 255, 0.35),
			0 0.18rem 0.35rem rgba(80, 45, 15, 0.25);
		pointer-events: none;
	}

	.sa-cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		max-width: 40rem;
		margin: 0 auto;
	}

	.sa-card {
		flex: 1 1 5.5rem;
		max-width: 8.6rem;
		min-width: 4.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		min-height: 6.3rem;
		padding: 0.6rem 0.3rem 0.46rem;
		border-radius: 1rem;
		border: 2px solid #f3e2c8;
		background: linear-gradient(180deg, #fffefb 0%, #fff6e6 100%);
		box-shadow:
			0 0.24rem 0 #dcbf94,
			0 0.5rem 0.7rem rgba(80, 45, 15, 0.24);
		cursor: grab;
	}

	.sa-card::before {
		content: '';
		position: absolute;
		top: 0.26rem;
		left: 50%;
		width: 1.5rem;
		height: 0.24rem;
		margin-left: -0.75rem;
		border-radius: 999px;
		background: rgba(190, 150, 100, 0.3);
		pointer-events: none;
	}

	.sa-card:hover:not(:disabled) {
		transform: translateY(-4px) rotate(-1deg);
		border-color: #f5cf8e;
		box-shadow:
			0 0.5rem 0 #dcbf94,
			0 0.9rem 1.1rem rgba(80, 45, 15, 0.28);
	}

	.sa-card:active:not(:disabled) {
		transform: translateY(2px) scale(0.98);
		box-shadow:
			0 0.12rem 0 #dcbf94,
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.25);
	}

	.sa-card.dragging {
		opacity: 0.35;
		transform: scale(0.94);
		box-shadow: none;
	}

	.sa-card-art {
		width: 3rem;
		height: 3rem;
	}

	.sa-card .br-option-label {
		font-size: 0.8rem;
	}

	/* ── B — Twilight glow shelf (tg-) ────────────────────────────────────── */
	.tg-stage {
		background: linear-gradient(
			180deg,
			#141d3f 0%,
			#1d2a56 28%,
			#1b4660 56%,
			#263a52 76%,
			#2c2622 100%
		);
		padding: 0.52rem 0.6rem 1rem;
		border-color: #2e3a63;
		color: #fdf1d8;
	}

	.tg-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.tg-tiles {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 62%;
		background:
			repeating-linear-gradient(0deg, rgba(160, 225, 240, 0.16) 0 2px, transparent 2px 2.1rem),
			repeating-linear-gradient(90deg, rgba(160, 225, 240, 0.16) 0 2px, transparent 2px 2.1rem),
			linear-gradient(180deg, #16224b 0%, #1c3d62 55%, #1b4c60 100%);
		box-shadow: inset 0 -1rem 1.4rem rgba(8, 14, 36, 0.55);
	}

	.tg-tiles::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(
			115deg,
			rgba(255, 196, 110, 0.16) 0%,
			transparent 38%,
			transparent 70%,
			rgba(120, 190, 230, 0.12) 100%
		);
	}

	.tg-glow {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 32rem;
		height: 20rem;
		margin: -10rem 0 0 -16rem;
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			rgba(255, 190, 100, 0.44),
			rgba(255, 160, 90, 0.16) 48%,
			rgba(255, 170, 90, 0) 74%
		);
		animation: tg-glow-pulse 4.6s ease-in-out infinite;
	}

	@keyframes tg-glow-pulse {
		0%,
		100% {
			transform: scale(0.95);
			opacity: 0.8;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	.tg-window {
		position: absolute;
		left: 0.9rem;
		top: 0.7rem;
		width: 4.5rem;
		height: 4.1rem;
		border-radius: 2.25rem 2.25rem 0.5rem 0.5rem;
		border: 0.3rem solid #c9a26b;
		background: linear-gradient(180deg, #070d2a 0%, #142150 60%, #2a3a74 100%);
		box-shadow:
			0 0.3rem 0.6rem rgba(4, 6, 20, 0.45),
			inset 0 0 0 1px rgba(255, 235, 190, 0.2);
		overflow: hidden;
	}

	.tg-moon {
		position: absolute;
		right: 0.3rem;
		top: 1.5rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #ffeeb0;
		box-shadow: 0 0 0.55rem rgba(255, 230, 150, 0.8);
	}

	.tg-moon::after {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.12rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #0c1433;
	}

	.tg-star,
	.ns-star {
		position: absolute;
		border-radius: 50%;
		background: #fff6d5;
		box-shadow: 0 0 0.35rem rgba(255, 240, 190, 0.9);
	}

	.tg-star {
		animation: tg-twinkle 2.3s ease-in-out infinite;
	}

	@keyframes tg-twinkle {
		0%,
		100% {
			transform: scale(0.78);
			opacity: 0.55;
		}
		50% {
			transform: scale(1.18);
			opacity: 1;
		}
	}

	.tg-mullion,
	.ns-mullion {
		position: absolute;
		background: rgba(255, 240, 210, 0.72);
	}

	.tg-mullion-v,
	.ns-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.14rem;
		margin-left: -0.07rem;
	}

	.tg-mullion-h,
	.ns-mullion-h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.14rem;
		margin-top: -0.07rem;
	}

	.tg-sill,
	.ns-sill {
		position: absolute;
		left: -0.34rem;
		right: -0.34rem;
		bottom: -0.34rem;
		height: 0.32rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f4e2c4, #c9a26b);
		box-shadow: 0 0.14rem 0.22rem rgba(4, 6, 20, 0.4);
	}

	.tg-bubble {
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.42) 42%,
			rgba(122, 192, 240, 0.38) 100%
		);
		animation: tg-bubble-rise 4.8s ease-in-out infinite;
	}

	@keyframes tg-bubble-rise {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
			opacity: 0.6;
		}
		50% {
			transform: translate(0.24rem, -0.9rem) scale(1.1);
			opacity: 0.95;
		}
	}

	.tg-bubble-1 {
		left: 32%;
		top: 12%;
		width: 0.7rem;
		height: 0.7rem;
	}

	.tg-bubble-2 {
		right: 12%;
		top: 24%;
		width: 0.6rem;
		height: 0.6rem;
		animation-delay: -1.4s;
	}

	.tg-bubble-3 {
		left: 15%;
		top: 54%;
		width: 0.52rem;
		height: 0.52rem;
		animation-delay: -2.2s;
	}

	.tg-bubble-4 {
		right: 35%;
		top: 8%;
		width: 0.46rem;
		height: 0.46rem;
		animation-delay: -0.8s;
	}

	.tg-bubble-5 {
		left: 55%;
		top: 19%;
		width: 0.42rem;
		height: 0.42rem;
		animation-delay: -3s;
	}

	.tg-steam {
		position: absolute;
		bottom: 28%;
		width: 1.6rem;
		height: 3.6rem;
		border-radius: 50%;
		background: linear-gradient(
			180deg,
			rgba(255, 240, 220, 0) 0%,
			rgba(255, 240, 220, 0.32) 45%,
			rgba(255, 240, 220, 0) 100%
		);
		filter: blur(4px);
		opacity: 0;
		animation: tg-steam-rise 4.6s ease-in-out infinite;
	}

	.tg-steam-1 {
		right: 21%;
		animation-delay: -0.5s;
	}

	.tg-steam-2 {
		right: 13%;
		bottom: 25%;
		width: 1.2rem;
		animation-delay: -1.9s;
	}

	.tg-steam-3 {
		right: 5%;
		bottom: 27%;
		width: 1.8rem;
		animation-delay: -3.2s;
	}

	@keyframes tg-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.6rem) scale(0.8);
		}
		35% {
			opacity: 0.95;
		}
		100% {
			opacity: 0;
			transform: translateY(-3.4rem) scale(1.25) skewX(-6deg);
		}
	}

	.tg-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 26%;
		background: linear-gradient(180deg, #3d2f29 0%, #2a201d 100%);
		box-shadow: inset 0 2px 0 rgba(255, 210, 150, 0.18);
	}

	.tg-top {
		position: relative;
		z-index: 3;
		padding: 0.85rem 0 0;
	}

	.tg-rail {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 2.9rem;
	}

	.tg-rail-rod {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 50%;
		height: 0.24rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe2a8, #c9954e 55%, #8f6432);
		box-shadow:
			0 0.12rem 0.25rem rgba(4, 6, 20, 0.5),
			0 0 0.7rem rgba(255, 190, 110, 0.35);
	}

	.tg-rail-rod::before,
	.tg-rail-rod::after {
		content: '';
		position: absolute;
		top: -0.14rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #fff0cc, #d9a85e 62%, #8f6432 100%);
	}

	.tg-rail-rod::before {
		left: -0.2rem;
	}

	.tg-rail-rod::after {
		right: -0.2rem;
	}

	.tg-rail-slots {
		position: relative;
		display: flex;
		gap: 0.45rem;
	}

	.tg-rail-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 2.45rem;
		height: 2.45rem;
		border-radius: 0.85rem;
		border: 2px dashed rgba(255, 226, 168, 0.4);
		background: rgba(12, 18, 46, 0.58);
		color: #ffeccb;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.tg-rail-slot.next {
		border-color: rgba(255, 205, 120, 0.92);
		box-shadow:
			0 0 0 0.2rem rgba(255, 190, 100, 0.22),
			0 0 0.9rem rgba(255, 180, 90, 0.38);
		animation: tg-next-pulse 1.8s ease-in-out infinite;
	}

	@keyframes tg-next-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.16rem rgba(255, 190, 100, 0.18),
				0 0 0.6rem rgba(255, 180, 90, 0.3);
		}
		50% {
			transform: scale(1.05);
			box-shadow:
				0 0 0 0.26rem rgba(255, 190, 100, 0.3),
				0 0 1.1rem rgba(255, 180, 90, 0.55);
		}
	}

	.tg-rail-slot.done {
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff0d2);
		box-shadow:
			0 0.2rem 0 #c4841a,
			0 0.35rem 0.5rem rgba(4, 6, 20, 0.45);
	}

	.tg-rail-slot.good {
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffecc4);
		animation: tg-rail-pop 560ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes tg-rail-pop {
		0% {
			opacity: 0;
			transform: translateY(0.7rem) scale(0.55) rotate(-10deg);
		}
		70% {
			opacity: 1;
			transform: translateY(-0.12rem) scale(1.16) rotate(2deg);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1.04) rotate(0deg);
		}
	}

	.tg-rail-art {
		display: block;
		width: 78%;
		height: 78%;
	}

	.tg-rail-n {
		position: absolute;
		top: -0.48rem;
		left: -0.44rem;
		z-index: 2;
		display: grid;
		place-items: center;
		min-width: 1.2rem;
		height: 1.2rem;
		padding: 0 0.18rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.6rem;
		font-weight: 800;
		font-style: normal;
		line-height: 1;
	}

	.tg-rail-empty {
		font-size: 1.2rem;
		line-height: 1;
		color: #ffd89a;
		opacity: 0.6;
	}

	.tg-mid {
		position: relative;
		height: 5.5rem;
		margin-top: 0.35rem;
	}

	.tg-bunny {
		left: 0.45rem;
		bottom: 0.15rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tg-mirror {
		position: absolute;
		left: 50%;
		bottom: 0.1rem;
		width: 5.4rem;
		height: 4.6rem;
		transform: translateX(-50%);
		border-radius: 2.7rem 2.7rem 0.7rem 0.7rem;
		border: 0.3rem solid #d8b16a;
		background: linear-gradient(160deg, #2e4a7a 0%, #3a6a94 44%, #26415f 100%);
		box-shadow:
			0 0.3rem 0.6rem rgba(4, 6, 20, 0.5),
			inset 0 0 0 2px rgba(255, 235, 190, 0.35);
	}

	.tg-mirror-glass {
		position: absolute;
		inset: 0.22rem;
		border-radius: 2.2rem 2.2rem 0.42rem 0.42rem;
		background: linear-gradient(
			150deg,
			rgba(255, 255, 255, 0.34) 0 26%,
			rgba(255, 255, 255, 0.05) 30% 55%,
			rgba(255, 214, 150, 0.24) 62% 100%
		);
		overflow: hidden;
	}

	.tg-mirror-shine {
		position: absolute;
		top: -40%;
		left: -60%;
		width: 40%;
		height: 190%;
		background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.5), transparent);
		transform: rotate(22deg);
		animation: tg-shine 4.8s ease-in-out infinite;
	}

	@keyframes tg-shine {
		0% {
			left: -60%;
		}
		55%,
		100% {
			left: 130%;
		}
	}

	.tg-bulb {
		position: absolute;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fffbe8 0 30%, #ffd166 62%, #f5a623 100%);
		box-shadow:
			0 0 0.5rem 0.12rem rgba(255, 205, 110, 0.85),
			0 0 0 2px rgba(255, 238, 200, 0.45);
		animation: tg-bulb-glow 2.6s ease-in-out infinite;
	}

	.tg-bulb-1 {
		top: -0.36rem;
		left: 50%;
		margin-left: -0.31rem;
	}

	.tg-bulb-2 {
		top: 0.1rem;
		right: 0.1rem;
		animation-delay: -0.44s;
	}

	.tg-bulb-3 {
		right: -0.14rem;
		top: 2rem;
		animation-delay: -0.88s;
	}

	.tg-bulb-4 {
		left: 50%;
		bottom: -0.42rem;
		margin-left: -0.31rem;
		animation-delay: -1.32s;
	}

	.tg-bulb-5 {
		left: -0.14rem;
		top: 2rem;
		animation-delay: -1.76s;
	}

	.tg-bulb-6 {
		top: 0.1rem;
		left: 0.1rem;
		animation-delay: -2.2s;
	}

	@keyframes tg-bulb-glow {
		0%,
		100% {
			transform: scale(0.84);
			filter: brightness(0.82);
			opacity: 0.8;
		}
		50% {
			transform: scale(1.14);
			filter: brightness(1.25);
			opacity: 1;
		}
	}

	.tg-sink-wrap {
		position: absolute;
		right: 0.45rem;
		bottom: 0.05rem;
		width: 7.6rem;
		height: 5.4rem;
	}

	.tg-sink {
		--spout: 1.2rem;
		position: absolute;
		right: 0;
		bottom: 0;
		display: block;
		width: 6.3rem;
		height: 2.45rem;
		border-radius: 0.6rem 0.6rem 1.5rem 1.5rem / 0.5rem 0.5rem 1.7rem 1.7rem;
		background: linear-gradient(180deg, #f1f8fc 0%, #c9dce9 55%, #9fb9cb 100%);
		border: 2px solid #86a3b8;
		box-shadow:
			0 0.3rem 0.5rem rgba(4, 6, 20, 0.5),
			inset 0 0.16rem 0.2rem rgba(255, 255, 255, 0.8);
	}

	.tg-faucet {
		position: absolute;
		left: 50%;
		bottom: 2.15rem;
		width: 2.7rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border: 0.36rem solid #d8b16a;
		border-bottom: none;
		border-radius: 1.5rem 1.5rem 0 0;
		box-shadow:
			0 0 0.8rem rgba(255, 200, 120, 0.35),
			inset 0.1rem 0.1rem 0 rgba(255, 245, 220, 0.6);
	}

	.tg-faucet::before {
		content: '';
		position: absolute;
		left: -1.02rem;
		bottom: -0.06rem;
		width: 0.66rem;
		height: 0.46rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffd88a, #d99a3a);
	}

	.tg-faucet::after {
		content: '';
		position: absolute;
		right: -0.62rem;
		bottom: -0.1rem;
		width: 0.74rem;
		height: 0.54rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #f2d08e, #c9954e);
	}

	.tg-drop,
	.ns-drop {
		position: absolute;
		top: 0.4rem;
		width: 0.32rem;
		height: 0.52rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
		background: linear-gradient(180deg, #d6efff, #6ab3ee);
		box-shadow: 0 0 0.4rem rgba(140, 200, 255, 0.7);
		opacity: 0;
		animation: tg-drop-fall 1.8s ease-in infinite;
	}

	.tg-drop-1,
	.ns-drop-1 {
		left: calc(50% + var(--spout));
	}

	.tg-drop-2,
	.ns-drop-2 {
		left: calc(50% + var(--spout) - 0.5rem);
		animation-delay: -0.6s;
	}

	.tg-drop-3,
	.ns-drop-3 {
		left: calc(50% + var(--spout) + 0.34rem);
		animation-delay: -1.2s;
	}

	@keyframes tg-drop-fall {
		0% {
			transform: translateY(-0.5rem) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translateY(1.4rem) scale(1);
			opacity: 0;
		}
	}

	.tg-basin {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 0.26rem;
		height: 0.96rem;
		border-radius: 0.4rem 0.4rem 1.3rem 1.3rem / 0.3rem 0.3rem 1.1rem 1.1rem;
		background: radial-gradient(ellipse at 50% 18%, #375a76 0%, #1f3a52 70%, #2a4a66 100%);
		box-shadow:
			inset 0 0.16rem 0.3rem rgba(4, 10, 24, 0.6),
			0 0 0.6rem rgba(120, 190, 240, 0.2);
	}

	.tg-cup {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.75rem;
		height: 2.05rem;
		border-radius: 0.25rem 0.25rem 0.74rem 0.74rem;
		background: linear-gradient(180deg, #8fe0dc 0%, #45a8b0 100%);
		border: 2px solid #fff3d6;
		box-shadow:
			0 0.22rem 0 #2d7d86,
			0 0.4rem 0.5rem rgba(4, 6, 20, 0.5),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.tg-cup i,
	.ns-cup i {
		position: absolute;
		left: 50%;
		width: 0.4rem;
		height: 2.05rem;
		border-radius: 999px;
		border: 1px solid rgba(255, 255, 255, 0.6);
		transform: translateX(-50%) translateY(-1.1rem) rotate(13deg);
		transform-origin: bottom center;
	}

	.tg-cup i {
		top: -0.45rem;
		background: linear-gradient(180deg, #ffffff 0 26%, #ffd166 26% 34%, #7ec0f0 34% 100%);
	}

	.tg-shelf {
		position: relative;
		z-index: 3;
		margin: 0.35rem 0.35rem 0;
		padding: 0.95rem 0.6rem 0.62rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #6f4a33 0%, #583624 20%, #442819 62%, #341d12 100%);
		box-shadow:
			0 0.4rem 0 #1e100a,
			0 0.75rem 1.1rem rgba(4, 6, 20, 0.55),
			inset 0 2px 0 rgba(255, 205, 150, 0.25);
	}

	.tg-shelf-glow {
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: -0.16rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(255, 196, 110, 0.15),
			#ffd27a 18%,
			#ffe7b0 50%,
			#ffd27a 82%,
			rgba(255, 196, 110, 0.15)
		);
		box-shadow: 0 0 0.9rem 0.18rem rgba(255, 190, 100, 0.55);
		animation: tg-strip-breathe 3.4s ease-in-out infinite;
	}

	@keyframes tg-strip-breathe {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	.tg-tiles-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.6rem;
		max-width: 38rem;
		margin: 0 auto;
	}

	.tg-tile {
		flex: 1 1 5.4rem;
		max-width: 8.4rem;
		min-width: 4.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		min-height: 6.3rem;
		padding: 0.55rem 0.3rem 0.5rem;
		border-radius: 1.15rem;
		border: 2px solid rgba(255, 214, 140, 0.5);
		background:
			linear-gradient(
				180deg,
				rgba(255, 255, 255, 0.16) 0%,
				rgba(255, 255, 255, 0.03) 42%,
				rgba(0, 0, 0, 0.18) 100%
			),
			linear-gradient(180deg, #31487a 0%, #22345e 100%);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.4),
			inset 0 -0.26rem 0 rgba(6, 10, 30, 0.45),
			0 0.3rem 0.6rem rgba(4, 6, 20, 0.5);
		color: #fdf1d8;
	}

	.tg-tile:hover:not(:disabled) {
		transform: translateY(-4px);
		border-color: #ffd27a;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.5),
			inset 0 -0.26rem 0 rgba(6, 10, 30, 0.45),
			0 0 0 0.2rem rgba(255, 200, 110, 0.25),
			0 0 1.2rem rgba(255, 190, 100, 0.45),
			0 0.6rem 0.8rem rgba(4, 6, 20, 0.5);
	}

	.tg-tile:active:not(:disabled) {
		transform: translateY(2px) scale(0.98);
	}

	.tg-tile-art {
		width: 3.05rem;
		height: 3.05rem;
		padding: 0.24rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 28%, #fffdf5 0%, #ffeac2 70%, #f6cf8d 100%);
		box-shadow:
			0 0 0.6rem rgba(255, 205, 120, 0.5),
			inset 0 0 0 2px rgba(255, 255, 255, 0.7);
	}

	.tg-tile .br-option-label {
		color: #ffeccb;
		font-size: 0.78rem;
	}

	.tg-fly {
		position: fixed;
		z-index: 260;
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 3.4rem;
		margin: -1.7rem 0 0 -1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 28%, #fffdf5 0%, #ffeac2 70%, #f6cf8d 100%);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.1rem rgba(255, 200, 110, 0.75),
			0 0.4rem 0.8rem rgba(10, 10, 30, 0.4);
		pointer-events: none;
		animation: tg-fly-arc 560ms cubic-bezier(0.28, 0.9, 0.32, 1) both;
	}

	.tg-fly-art {
		display: block;
		width: 68%;
		height: 68%;
	}

	@keyframes tg-fly-arc {
		0% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
		60% {
			transform: translate(var(--dx2), var(--dy2)) scale(0.95) rotate(-8deg);
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(0.62) rotate(4deg);
			opacity: 0.92;
		}
	}

	/* ── C — Starry sticker shelf (ns-) ───────────────────────────────────── */
	.ns-stage {
		background: linear-gradient(
			180deg,
			#10173a 0%,
			#192253 30%,
			#262a64 54%,
			#1d2146 74%,
			#2c2138 100%
		);
		padding: 0.5rem 0.6rem 1rem;
		border-color: #2a3263;
		color: #f3eedd;
	}

	.ns-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.ns-wall {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 18% 22%, rgba(255, 255, 255, 0.78) 0 1px, transparent 1.7px),
			radial-gradient(circle at 72% 14%, rgba(255, 255, 255, 0.66) 0 1px, transparent 1.6px),
			radial-gradient(circle at 42% 36%, rgba(255, 255, 255, 0.5) 0 1px, transparent 1.5px),
			radial-gradient(circle at 86% 44%, rgba(255, 255, 255, 0.6) 0 1px, transparent 1.6px),
			radial-gradient(circle at 8% 58%, rgba(255, 255, 255, 0.5) 0 1px, transparent 1.6px),
			linear-gradient(180deg, #0d1435 0%, #1a2557 36%, #252a66 58%, #1c2048 78%, #241b33 100%);
		background-size:
			7.3rem 6.1rem,
			9.1rem 7.7rem,
			6.2rem 8.3rem,
			11rem 6.7rem,
			8.4rem 9.3rem,
			100% 100%;
	}

	.ns-glow {
		position: absolute;
		left: -2rem;
		bottom: 16%;
		width: 17rem;
		height: 15rem;
		border-radius: 50%;
		background: radial-gradient(
			closest-side,
			rgba(255, 205, 130, 0.42),
			rgba(255, 190, 110, 0.14) 52%,
			rgba(255, 190, 110, 0) 76%
		);
		animation: ns-glow-breathe 4.8s ease-in-out infinite;
	}

	@keyframes ns-glow-breathe {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.96);
		}
		50% {
			opacity: 1;
			transform: scale(1.05);
		}
	}

	.ns-window {
		position: absolute;
		top: 0.65rem;
		right: 0.85rem;
		width: 4.9rem;
		height: 4.2rem;
		border-radius: 0.95rem;
		border: 0.3rem solid #e7d6bd;
		background: linear-gradient(180deg, #070c28 0%, #101c4c 55%, #24316e 100%);
		box-shadow:
			0 0.3rem 0.6rem rgba(3, 4, 16, 0.55),
			inset 0 0 0 1px rgba(255, 240, 200, 0.2);
		overflow: hidden;
	}

	.ns-moon-glow {
		position: absolute;
		right: 0.42rem;
		top: 0.22rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(255, 240, 190, 0.6), rgba(255, 240, 190, 0) 72%);
		animation: ns-moon-glow 3.8s ease-in-out infinite;
	}

	@keyframes ns-moon-glow {
		0%,
		100% {
			opacity: 0.7;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.ns-moon {
		position: absolute;
		right: 0.95rem;
		top: 0.62rem;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.55rem rgba(255, 236, 170, 0.85);
	}

	.ns-moon::after {
		content: '';
		position: absolute;
		left: 0.32rem;
		top: -0.14rem;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: #0a1233;
	}

	.ns-star {
		animation: ns-twinkle 2.6s ease-in-out infinite;
	}

	@keyframes ns-twinkle {
		0%,
		100% {
			transform: scale(0.76) rotate(0deg);
			opacity: 0.5;
		}
		50% {
			transform: scale(1.2) rotate(20deg);
			opacity: 1;
		}
	}

	.ns-shoot {
		position: absolute;
		top: 1.55rem;
		right: 4.4rem;
		width: 2.2rem;
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0), #fff8d8);
		transform: rotate(-32deg);
		opacity: 0;
		animation: ns-shoot 6.2s ease-in infinite;
	}

	@keyframes ns-shoot {
		0% {
			opacity: 0;
			transform: translate(0, 0) rotate(-32deg);
		}
		5% {
			opacity: 1;
		}
		16% {
			opacity: 0;
			transform: translate(-2.6rem, 1.7rem) rotate(-32deg);
		}
		100% {
			opacity: 0;
			transform: translate(-2.6rem, 1.7rem) rotate(-32deg);
		}
	}

	.ns-mullion {
		background: rgba(231, 214, 189, 0.55);
	}

	.ns-sill {
		background: linear-gradient(180deg, #efe0c8, #a9987f);
	}

	.ns-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 26%;
		background: linear-gradient(180deg, #3a2c4a 0%, #261c35 100%);
		box-shadow: inset 0 2px 0 rgba(210, 190, 255, 0.16);
	}

	.ns-nightlight {
		position: absolute;
		left: 5.2rem;
		top: 5.3rem;
		display: block;
		width: 1.5rem;
		height: 1.9rem;
		border-radius: 0.5rem 0.5rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #f4ecd8, #d4c8ae);
		box-shadow: 0 0.2rem 0.35rem rgba(3, 4, 16, 0.5);
	}

	.ns-nightlight i {
		position: absolute;
		left: 50%;
		top: 0.34rem;
		width: 0.62rem;
		height: 0.78rem;
		margin-left: -0.31rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 40% 34%, #fff7d6, #ffd166 70%, #f5a623);
		box-shadow: 0 0 0.8rem 0.26rem rgba(255, 200, 100, 0.78);
		animation: ns-night-glow 3.2s ease-in-out infinite;
	}

	@keyframes ns-night-glow {
		0%,
		100% {
			opacity: 0.78;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	.ns-bubble {
		background: radial-gradient(
			circle at 32% 28%,
			#ffffff 0 22%,
			rgba(255, 255, 255, 0.4) 42%,
			rgba(150, 180, 255, 0.4) 100%
		);
		animation: ns-bubble-rise 4.6s ease-in-out infinite;
	}

	@keyframes ns-bubble-rise {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
			opacity: 0.6;
		}
		50% {
			transform: translate(0.24rem, -0.85rem) scale(1.08);
			opacity: 0.95;
		}
	}

	.ns-bubble-1 {
		left: 30%;
		top: 30%;
		width: 0.66rem;
		height: 0.66rem;
	}

	.ns-bubble-2 {
		right: 14%;
		top: 34%;
		width: 0.54rem;
		height: 0.54rem;
		animation-delay: -1.5s;
	}

	.ns-bubble-3 {
		left: 12%;
		top: 40%;
		width: 0.46rem;
		height: 0.46rem;
		animation-delay: -2.4s;
	}

	.ns-bubble-4 {
		right: 33%;
		top: 22%;
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: -3.2s;
	}

	.ns-top {
		position: relative;
		z-index: 3;
		padding-top: 0.9rem;
	}

	.ns-slots {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		gap: 0.34rem;
	}

	.ns-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0;
		border-radius: 0.95rem;
		border: 2px dashed rgba(170, 180, 255, 0.55);
		background: rgba(13, 18, 52, 0.6);
		color: #dfe4ff;
		box-shadow: inset 0 0.15rem 0.3rem rgba(3, 4, 16, 0.45);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 170ms ease,
			box-shadow 170ms ease,
			border-color 170ms ease,
			background 170ms ease;
	}

	.ns-slot:disabled {
		cursor: default;
	}

	.ns-slot-n {
		position: absolute;
		top: -0.42rem;
		left: -0.3rem;
		z-index: 3;
		display: grid;
		place-items: center;
		min-width: 1.15rem;
		height: 1.15rem;
		padding: 0 0.16rem;
		border-radius: 999px;
		background: #5b66c9;
		border: 2px solid #f4f1ff;
		color: #ffffff;
		font-size: 0.58rem;
		font-weight: 800;
		line-height: 1;
	}

	.ns-slot-empty {
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1;
		color: rgba(223, 228, 255, 0.78);
		pointer-events: none;
	}

	.ns-slot.next {
		border: 2px solid #f5a623;
		background: rgba(245, 166, 35, 0.16);
		color: #ffe2a8;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.24),
			0 0 1rem rgba(245, 166, 35, 0.42);
		animation: ns-slot-pulse 1.7s ease-in-out infinite;
	}

	@keyframes ns-slot-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	.ns-slot.next .ns-slot-empty {
		color: #ffd88f;
	}

	.ns-slot.done {
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #fff1d6);
		box-shadow:
			0 0.22rem 0 #c4841a,
			0 0.4rem 0.6rem rgba(3, 4, 16, 0.5);
	}

	.ns-slot.good {
		z-index: 6;
		border: 2px solid #f5a623;
		background: linear-gradient(180deg, #fffefb, #ffedc6);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.34),
			0 0.6rem 1rem rgba(0, 0, 20, 0.5);
		animation: ns-slot-slap 620ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes ns-slot-slap {
		0% {
			transform: scale(1.32) rotate(-8deg);
		}
		46% {
			transform: scale(0.9) rotate(2deg);
		}
		72% {
			transform: scale(1.08) rotate(-1deg);
		}
		100% {
			transform: scale(1.04) rotate(0deg);
		}
	}

	.ns-slot.wrong {
		z-index: 6;
		border: 2px solid #e4574f;
		background: rgba(228, 87, 79, 0.2);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: br-wobble 420ms ease-in-out 1;
	}

	.ns-slot.hot {
		border: 2px solid #5da85f;
		background: rgba(93, 168, 95, 0.24);
		box-shadow:
			0 0 0 0.26rem rgba(93, 168, 95, 0.4),
			0 0 1rem rgba(93, 168, 95, 0.55);
		transform: scale(1.08);
		animation: none;
	}

	.ns-slot-art {
		display: block;
		width: 76%;
		height: 76%;
	}

	.ns-mid {
		position: relative;
		height: 5.5rem;
		margin-top: 0.45rem;
	}

	.ns-bunny {
		left: 0.45rem;
		bottom: 0.15rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	.ns-mirror {
		position: absolute;
		left: 50%;
		bottom: 0.1rem;
		width: 4.7rem;
		height: 4.3rem;
		transform: translateX(-50%);
		border-radius: 2.4rem 2.4rem 0.7rem 0.7rem;
		border: 0.28rem solid #b9c2e8;
		background: linear-gradient(160deg, #2a3a78 0%, #3b5396 45%, #1c2a5c 100%);
		box-shadow:
			0 0.3rem 0.6rem rgba(3, 4, 16, 0.55),
			inset 0 0 0 2px rgba(220, 230, 255, 0.3),
			0 0 1rem rgba(150, 180, 255, 0.25);
		overflow: hidden;
	}

	.ns-mirror i {
		position: absolute;
		top: -40%;
		left: -60%;
		width: 40%;
		height: 190%;
		background: linear-gradient(90deg, transparent, rgba(220, 232, 255, 0.5), transparent);
		transform: rotate(22deg);
		animation: ns-shine 5.2s ease-in-out infinite;
	}

	@keyframes ns-shine {
		0% {
			left: -60%;
		}
		55%,
		100% {
			left: 130%;
		}
	}

	.ns-sink-wrap {
		position: absolute;
		right: 0.5rem;
		bottom: 0.05rem;
		width: 7.6rem;
		height: 5.4rem;
	}

	.ns-sink {
		--spout: 1.15rem;
		position: absolute;
		right: 0;
		bottom: 0;
		display: block;
		width: 6.2rem;
		height: 2.4rem;
		border-radius: 0.6rem 0.6rem 1.5rem 1.5rem / 0.5rem 0.5rem 1.7rem 1.7rem;
		background: linear-gradient(180deg, #f3f1ff 0%, #cbcff0 55%, #a3a9d8 100%);
		border: 2px solid #8f97cd;
		box-shadow:
			0 0.3rem 0.5rem rgba(3, 4, 16, 0.55),
			inset 0 0.16rem 0.2rem rgba(255, 255, 255, 0.8);
	}

	.ns-faucet {
		position: absolute;
		left: 50%;
		bottom: 2.1rem;
		width: 2.6rem;
		height: 1.85rem;
		transform: translateX(-50%);
		border: 0.36rem solid #c3c9ee;
		border-bottom: none;
		border-radius: 1.5rem 1.5rem 0 0;
		box-shadow:
			0 0 0.7rem rgba(170, 190, 255, 0.4),
			inset 0.1rem 0.1rem 0 rgba(255, 255, 255, 0.65);
	}

	.ns-faucet::before {
		content: '';
		position: absolute;
		left: -1rem;
		bottom: -0.06rem;
		width: 0.64rem;
		height: 0.44rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffd88a, #d99a3a);
	}

	.ns-faucet::after {
		content: '';
		position: absolute;
		right: -0.6rem;
		bottom: -0.1rem;
		width: 0.72rem;
		height: 0.52rem;
		border-radius: 0.26rem;
		background: linear-gradient(180deg, #dfe3fb, #a9b1e2);
	}

	.ns-basin {
		position: absolute;
		left: 9%;
		right: 9%;
		top: 0.26rem;
		height: 0.94rem;
		border-radius: 0.4rem 0.4rem 1.3rem 1.3rem / 0.3rem 0.3rem 1.1rem 1.1rem;
		background: radial-gradient(ellipse at 50% 18%, #3d4685 0%, #232a63 70%, #2d3675 100%);
		box-shadow: inset 0 0.16rem 0.3rem rgba(3, 4, 20, 0.6);
	}

	.ns-drop {
		animation-name: ns-drop-fall;
	}

	@keyframes ns-drop-fall {
		0% {
			transform: translateY(-0.5rem) scale(0.7);
			opacity: 0;
		}
		25% {
			opacity: 1;
		}
		100% {
			transform: translateY(1.35rem) scale(1);
			opacity: 0;
		}
	}

	.ns-cup {
		position: absolute;
		left: 0.15rem;
		bottom: 0;
		width: 1.75rem;
		height: 2rem;
		border-radius: 0.25rem 0.25rem 0.74rem 0.74rem;
		background: linear-gradient(180deg, #c5b2f5 0%, #8670dc 100%);
		border: 2px solid #f4f1ff;
		box-shadow:
			0 0.22rem 0 #5b48b0,
			0 0.4rem 0.5rem rgba(3, 4, 16, 0.5),
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.5);
	}

	.ns-cup i {
		top: -0.45rem;
		background: linear-gradient(180deg, #ffffff 0 26%, #b39cf5 26% 34%, #7ec0f0 34% 100%);
	}

	.ns-shelf {
		position: relative;
		z-index: 3;
		margin: 0.4rem 0.35rem 0;
		padding: 0.85rem 0.6rem 0.6rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #a98a6e 0%, #8c6c54 18%, #6d5140 60%, #553d30 100%);
		box-shadow:
			0 0.4rem 0 #2f2119,
			0 0.75rem 1.1rem rgba(3, 4, 16, 0.55),
			inset 0 2px 0 rgba(255, 236, 210, 0.3);
	}

	.ns-shelf::before {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		top: 0.34rem;
		height: 0.4rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.16) 0 14px,
			transparent 14px 34px,
			rgba(40, 25, 15, 0.2) 34px 52px,
			transparent 52px 84px
		);
		pointer-events: none;
	}

	.ns-shelf::after {
		content: '';
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: -0.36rem;
		height: 0.52rem;
		border-radius: 0.45rem;
		background: linear-gradient(180deg, #dcc4a8, #b3947a 58%, #93755e);
		box-shadow:
			0 2px 0 rgba(255, 255, 255, 0.25),
			0 0.18rem 0.35rem rgba(12, 8, 20, 0.45);
		pointer-events: none;
	}

	.ns-cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.55rem;
		max-width: 38rem;
		margin: 0 auto;
	}

	.ns-card {
		flex: 1 1 5.4rem;
		max-width: 8.4rem;
		min-width: 4.4rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		min-height: 6.4rem;
		padding: 0.55rem 0.3rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #ffffff;
		background: linear-gradient(180deg, #fdfcff 0%, #ece8fa 100%);
		box-shadow:
			0 0.26rem 0 #b9b2d6,
			0 0.55rem 0.8rem rgba(3, 4, 16, 0.45);
		color: #3b3560;
		cursor: grab;
		overflow: hidden;
	}

	.ns-card::before {
		content: '';
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 0.22rem;
		height: 0.2rem;
		border-radius: 999px;
		background: rgba(150, 140, 210, 0.24);
		pointer-events: none;
	}

	.ns-card:hover:not(:disabled) {
		transform: translateY(-4px) rotate(-1deg);
		border-color: #ffe2a8;
		box-shadow:
			0 0.45rem 0 #b9b2d6,
			0 0.85rem 1rem rgba(3, 4, 16, 0.5),
			0 0 0 0.22rem rgba(185, 196, 255, 0.35);
	}

	.ns-card:active:not(:disabled) {
		transform: translateY(2px) scale(0.98);
	}

	.ns-card.selected {
		z-index: 5;
		border-color: transparent;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.7rem 1rem rgba(3, 4, 16, 0.5);
		animation: ns-sticker-pick 340ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes ns-sticker-pick {
		0% {
			transform: translateY(0) scale(1) rotate(0deg);
		}
		60% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-2deg);
		}
		100% {
			transform: translateY(-0.42rem) scale(1.03) rotate(-1.5deg);
		}
	}

	.ns-card.used {
		opacity: 0.4;
		transform: scale(0.96);
		box-shadow: none;
	}

	.ns-card.dragging {
		opacity: 0.32;
		transform: scale(0.94);
		box-shadow: none;
	}

	.ns-card-art {
		width: 3.1rem;
		height: 3.1rem;
		padding: 0.22rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #f4f8ff 0%, #d5e2ff 62%, #b8c8f7 100%);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.9),
			0 0.16rem 0.3rem rgba(50, 60, 130, 0.28);
	}

	.ns-card .br-option-label {
		color: #3b3560;
		font-size: 0.78rem;
	}

	.ns-peel {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.9rem 0 1rem 0;
		background: linear-gradient(
			135deg,
			rgba(190, 182, 225, 0) 46%,
			#c9c1e8 50%,
			#f6f3ff 80%,
			#e4defa 100%
		);
		box-shadow: -2px -2px 5px rgba(40, 40, 100, 0.2);
		transform-origin: bottom right;
		transition: transform 180ms ease;
		pointer-events: none;
	}

	.ns-card:hover:not(:disabled) .ns-peel {
		transform: scale(1.16) rotate(-6deg);
	}

	.ns-picked {
		position: absolute;
		top: 0.28rem;
		right: 0.28rem;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.15rem 0.3rem rgba(140, 90, 20, 0.3);
		animation: br-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.3rem 0.8rem 1.4rem;
		overflow: hidden;
		border-radius: 1.1rem;
		color: var(--ink);
	}

	.br-win-rays {
		position: absolute;
		left: 50%;
		top: 38%;
		z-index: -1;
		width: 36rem;
		height: 36rem;
		margin: -18rem 0 0 -18rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 214, 130, 0.34) 0 9deg,
			rgba(255, 214, 130, 0) 9deg 22deg
		);
		-webkit-mask-image: radial-gradient(circle, #000 0 28%, transparent 66%);
		mask-image: radial-gradient(circle, #000 0 28%, transparent 66%);
		animation: br-rays-turn 26s linear infinite;
		pointer-events: none;
	}

	@keyframes br-rays-turn {
		to {
			transform: rotate(360deg);
		}
	}

	.br-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.95rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.2rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.35rem 0.8rem rgba(150, 110, 60, 0.16);
		animation: br-win-art-pop 480ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	@keyframes br-win-art-pop {
		0% {
			opacity: 0;
			transform: scale(0.72) translateY(0.6rem);
		}
		100% {
			opacity: 1;
			transform: scale(1) translateY(0);
		}
	}

	.br-win-cue {
		display: block;
		width: 4.5rem;
		height: 4.5rem;
	}

	.br-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.br-win-plus {
		font-size: 1.45rem;
		font-weight: 800;
		color: rgb(201, 154, 94);
	}

	.br-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		margin: 0.2rem 0 0.7rem;
		color: #f5a623;
		font-size: 1.75rem;
		line-height: 1;
		text-shadow:
			0 0.15rem 0 #c4841a,
			0 0.3rem 0.6rem rgba(160, 100, 20, 0.3);
	}

	.br-win-stars span {
		display: inline-block;
		animation: br-star-pop 620ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.br-win-stars span:nth-child(2) {
		margin-top: -0.22rem;
		animation-delay: 110ms;
	}

	.br-win-stars span:nth-child(3) {
		animation-delay: 220ms;
	}

	@keyframes br-star-pop {
		0% {
			opacity: 0;
			transform: scale(0) rotate(-40deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.28) rotate(8deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.6rem;
		line-height: 1.15;
		color: var(--ink);
	}

	.proto-done p {
		margin: 0 0 0.85rem;
		color: var(--ink-soft);
	}

	.br-win-btn {
		font-size: 1.15rem;
		padding: 0.65rem 1.9rem;
		min-height: 3.3rem;
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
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
		font-size: 0.77rem;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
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

	.cue-brush {
		background: #eef8ff;
	}

	.cue-bunny {
		background: #fff1f3;
	}

	.cue-sun {
		background: #fff5d6;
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
		width: 1.65rem;
		height: 1.65rem;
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
		.proto-top {
			padding: 0.7rem 0.6rem 0;
		}

		.proto-shell {
			padding: 0.6rem 0.55rem 4.4rem;
		}

		.proto-banner {
			padding: 0.9rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.42rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.28rem;
			padding: 0.5rem 0.5rem;
			min-height: 3rem;
		}

		.proto-tab-key {
			width: 1.75rem;
			height: 1.75rem;
			font-size: 0.85rem;
		}

		.proto-tab-copy strong {
			font-size: 0.78rem;
		}

		.proto-tab-copy small {
			display: none;
		}

		.proto-play-card {
			padding: 0.85rem 0.65rem 0.75rem;
		}

		.proto-title {
			font-size: 1.52rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.br-hud {
			gap: 0.42rem;
			padding: 0.26rem 0.5rem;
			max-width: 100%;
		}

		.br-hud-group {
			gap: 0.28rem;
		}

		.br-hud-label {
			font-size: 0.54rem;
			letter-spacing: 0.04em;
		}

		.br-pips {
			gap: 0.22rem;
		}

		.br-pip {
			width: 0.9rem;
			height: 0.9rem;
		}

		.br-steps {
			gap: 0.15rem;
		}

		.br-step-dot {
			width: 0.5rem;
			height: 0.5rem;
		}

		.br-progress {
			gap: 0.28rem;
		}

		.br-progress-text {
			font-size: 0.58rem;
			letter-spacing: 0.02em;
		}

		.br-hud-sep {
			height: 1rem;
		}

		.br-prompt {
			font-size: 1.42rem;
		}

		.br-hint {
			font-size: 0.84rem;
		}

		.br-helper {
			font-size: 0.84rem;
		}

		.br-stage {
			border-radius: 1.15rem;
		}

		.br-feedback {
			font-size: 1.2rem;
		}

		/* A mobile */
		.sa-stage {
			padding: 0.4rem 0.4rem 0.8rem;
		}

		.sa-top {
			height: 7.3rem;
		}

		.sa-bunny {
			left: 0.3rem;
			bottom: 0.25rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.sa-window {
			left: 0.45rem;
			top: 0.4rem;
			width: 4.3rem;
			height: 3.2rem;
			border-width: 0.24rem;
			border-radius: 0.8rem;
		}

		.sa-sun-wrap {
			right: 0.3rem;
			top: 0.32rem;
			width: 1.7rem;
			height: 1.7rem;
		}

		.sa-sun-wrap :global(.lumi-sun) {
			width: 1.7rem !important;
			height: 1.7rem !important;
		}

		.sa-towel {
			display: none;
		}

		.sa-mirror {
			top: 0.4rem;
			right: 0.65rem;
			width: 4.4rem;
			height: 2.7rem;
			border-width: 0.24rem;
			border-radius: 1.4rem 1.4rem 0.5rem 0.5rem;
		}

		.sa-sink-wrap {
			right: 0.25rem;
			bottom: 0.1rem;
			width: 7rem;
			height: 5.4rem;
		}

		.sa-sink {
			--spout: 0.98rem;
			width: 5.5rem;
			height: 2.1rem;
		}

		.sa-faucet {
			bottom: 1.92rem;
			width: 2.3rem;
			height: 1.6rem;
			border-width: 0.32rem;
		}

		.sa-faucet::before {
			left: -0.92rem;
			width: 0.6rem;
			height: 0.42rem;
		}

		.sa-faucet::after {
			right: -0.56rem;
			width: 0.62rem;
			height: 0.48rem;
		}

		.sa-droptarget {
			top: -1.72rem;
			font-size: 0.6rem;
			padding: 0.12rem 0.5rem;
		}

		.sa-cup {
			left: 0.1rem;
			width: 1.55rem;
			height: 1.85rem;
		}

		.sa-cup i {
			top: -0.42rem;
			width: 0.36rem;
			height: 1.9rem;
			transform: translateX(-50%) translateY(-0.98rem) rotate(13deg);
		}

		.sa-rail {
			min-height: 2.85rem;
			margin: -0.05rem 0.3rem 0;
			gap: 0.32rem;
		}

		.sa-rail-item,
		.sa-rail-next {
			width: 2.05rem;
			height: 2.05rem;
			margin-top: 0.7rem;
			border-radius: 0.7rem;
		}

		.sa-rail-n {
			min-width: 1.05rem;
			height: 1.05rem;
			font-size: 0.54rem;
			top: -0.42rem;
			left: -0.36rem;
		}

		.sa-rail-next i {
			width: 1.1rem;
			height: 1.1rem;
			font-size: 0.56rem;
		}

		.sa-shelf {
			margin: 0.2rem 0.1rem 0;
			padding: 0.72rem 0.4rem 0.45rem;
		}

		.sa-cards {
			gap: 0.42rem;
		}

		.sa-card {
			flex-basis: 4.8rem;
			min-height: 5.5rem;
			padding: 0.45rem 0.2rem 0.36rem;
			border-radius: 0.85rem;
			gap: 0.12rem;
		}

		.sa-card::before {
			display: none;
		}

		.sa-card-art {
			width: 2.45rem;
			height: 2.45rem;
		}

		.sa-card .br-option-label {
			font-size: 0.68rem;
		}

		/* B mobile */
		.tg-stage {
			padding: 0.45rem 0.4rem 0.8rem;
		}

		.tg-top {
			padding-top: 0.65rem;
		}

		.tg-rail {
			height: 2.5rem;
		}

		.tg-rail-slots {
			gap: 0.3rem;
		}

		.tg-rail-slot {
			width: 2.05rem;
			height: 2.05rem;
			border-radius: 0.7rem;
		}

		.tg-rail-n {
			min-width: 1.05rem;
			height: 1.05rem;
			font-size: 0.52rem;
			top: -0.42rem;
			left: -0.36rem;
		}

		.tg-mid {
			height: 4.9rem;
			margin-top: 0.3rem;
		}

		.tg-bunny {
			left: 0.25rem;
			bottom: 0.1rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.tg-window {
			left: 0.5rem;
			top: 0.5rem;
			width: 3.6rem;
			height: 3.3rem;
			border-width: 0.24rem;
		}

		.tg-mirror {
			width: 4.3rem;
			height: 3.8rem;
			border-width: 0.24rem;
		}

		.tg-bulb {
			width: 0.5rem;
			height: 0.5rem;
		}

		.tg-bulb-1,
		.tg-bulb-4 {
			margin-left: -0.25rem;
		}

		.tg-bulb-3,
		.tg-bulb-5 {
			top: 1.6rem;
		}

		.tg-sink-wrap {
			right: 0.25rem;
			width: 6.5rem;
			height: 4.9rem;
		}

		.tg-sink {
			--spout: 0.95rem;
			width: 5.3rem;
			height: 2.05rem;
		}

		.tg-faucet {
			bottom: 1.78rem;
			width: 2.2rem;
			height: 1.55rem;
			border-width: 0.3rem;
		}

		.tg-faucet::before {
			left: -0.86rem;
			width: 0.58rem;
			height: 0.4rem;
		}

		.tg-faucet::after {
			right: -0.54rem;
			width: 0.6rem;
			height: 0.46rem;
		}

		.tg-cup {
			width: 1.45rem;
			height: 1.75rem;
		}

		.tg-cup i {
			width: 0.34rem;
			height: 1.75rem;
			transform: translateX(-50%) translateY(-0.92rem) rotate(13deg);
		}

		.tg-shelf {
			margin: 0.25rem 0.1rem 0;
			padding: 0.78rem 0.4rem 0.45rem;
		}

		.tg-tiles-row {
			gap: 0.42rem;
		}

		.tg-tile {
			flex-basis: 4.8rem;
			min-height: 5.5rem;
			padding: 0.45rem 0.2rem 0.38rem;
			border-radius: 0.95rem;
			gap: 0.18rem;
		}

		.tg-tile-art {
			width: 2.5rem;
			height: 2.5rem;
			padding: 0.18rem;
		}

		.tg-tile .br-option-label {
			font-size: 0.68rem;
		}

		/* C mobile */
		.ns-stage {
			padding: 0.45rem 0.4rem 0.8rem;
		}

		.ns-top {
			padding-top: 0.72rem;
		}

		.ns-slots {
			gap: 0.26rem;
		}

		.ns-slot {
			width: 2.75rem;
			height: 2.75rem;
			border-radius: 0.8rem;
		}

		.ns-slot-n {
			min-width: 1rem;
			height: 1rem;
			font-size: 0.52rem;
			top: -0.36rem;
			left: -0.24rem;
		}

		.ns-slot-art {
			width: 80%;
			height: 80%;
		}

		.ns-mid {
			height: 4.9rem;
			margin-top: 0.35rem;
		}

		.ns-bunny {
			left: 0.25rem;
			bottom: 0.1rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.ns-mirror {
			width: 3.9rem;
			height: 3.6rem;
			border-width: 0.24rem;
		}

		.ns-sink-wrap {
			right: 0.3rem;
			width: 6.4rem;
			height: 4.9rem;
		}

		.ns-sink {
			--spout: 0.9rem;
			width: 5.2rem;
			height: 2rem;
		}

		.ns-faucet {
			bottom: 1.74rem;
			width: 2.1rem;
			height: 1.5rem;
			border-width: 0.3rem;
		}

		.ns-faucet::before {
			left: -0.84rem;
			width: 0.56rem;
			height: 0.4rem;
		}

		.ns-faucet::after {
			right: -0.52rem;
			width: 0.58rem;
			height: 0.44rem;
		}

		.ns-cup {
			width: 1.45rem;
			height: 1.75rem;
		}

		.ns-cup i {
			width: 0.34rem;
			height: 1.75rem;
			transform: translateX(-50%) translateY(-0.92rem) rotate(13deg);
		}

		.ns-window {
			top: 0.5rem;
			right: 0.5rem;
			width: 3.9rem;
			height: 3.4rem;
			border-width: 0.24rem;
			border-radius: 0.75rem;
		}

		.ns-moon-glow {
			width: 1.9rem;
			height: 1.9rem;
			right: 0.3rem;
			top: 0.18rem;
		}

		.ns-moon {
			right: 0.7rem;
			top: 0.5rem;
			width: 1rem;
			height: 1rem;
		}

		.ns-moon::after {
			left: 0.24rem;
			top: -0.1rem;
			width: 0.9rem;
			height: 0.9rem;
		}

		.ns-shoot {
			right: 3.4rem;
			top: 1.25rem;
			width: 1.7rem;
		}

		.ns-nightlight {
			left: 4.1rem;
			top: 4.45rem;
			width: 1.2rem;
			height: 1.55rem;
		}

		.ns-nightlight i {
			top: 0.28rem;
			width: 0.5rem;
			height: 0.64rem;
			margin-left: -0.25rem;
		}

		.ns-shelf {
			margin: 0.25rem 0.1rem 0;
			padding: 0.72rem 0.4rem 0.45rem;
		}

		.ns-cards {
			gap: 0.42rem;
		}

		.ns-card {
			flex-basis: 4.8rem;
			min-height: 5.5rem;
			padding: 0.45rem 0.2rem 0.42rem;
			border-radius: 0.95rem;
			gap: 0.16rem;
		}

		.ns-card-art {
			width: 2.45rem;
			height: 2.45rem;
			padding: 0.18rem;
		}

		.ns-card .br-option-label {
			font-size: 0.68rem;
		}

		.ns-peel {
			width: 1.05rem;
			height: 1.05rem;
		}

		.ns-picked {
			width: 1.05rem;
			height: 1.05rem;
			font-size: 0.58rem;
			top: 0.2rem;
			right: 0.2rem;
		}

		/* Win + tray + switcher mobile */
		.proto-done {
			padding: 0.95rem 0.5rem 1.1rem;
		}

		.br-win-art {
			padding: 0.4rem 0.72rem;
			margin-bottom: 0.5rem;
		}

		.br-win-cue {
			width: 3.4rem;
			height: 3.4rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}

		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-top *,
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher *,
		.sa-ghost,
		.ns-ghost,
		.tg-fly {
			transition-duration: 0s !important;
		}

		.proto-top .btn,
		.proto-shell .btn,
		.proto-reset,
		.br-pip,
		.br-step-dot,
		.br-option,
		.br-slot,
		.br-bunny,
		.br-option.good,
		.br-option.wrong,
		.br-slot.good,
		.br-slot.wrong,
		.sa-rail-item,
		.sa-rail-item.good,
		.sa-rail-next,
		.tg-rail-slot,
		.tg-rail-slot.next,
		.tg-rail-slot.good,
		.ns-slot.next,
		.ns-slot.good,
		.ns-card.selected,
		.ns-picked,
		.br-badge,
		.br-burst,
		.br-spark,
		.sa-beam,
		.sa-cloud,
		.sa-sun-wrap,
		.sa-mirror i,
		.sa-drip,
		.sa-bubble,
		.sa-swirl,
		.sa-sink.hot::after,
		.tg-glow,
		.tg-star,
		.tg-bulb,
		.tg-bubble,
		.tg-steam,
		.tg-drop,
		.tg-mirror-shine,
		.tg-shelf-glow,
		.tg-fly,
		.ns-glow,
		.ns-star,
		.ns-moon-glow,
		.ns-shoot,
		.ns-mirror i,
		.ns-nightlight i,
		.ns-bubble,
		.ns-drop,
		.br-win-rays,
		.br-win-art,
		.br-win-cue :global(svg),
		.br-win-stars span {
			animation: none !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-wiggle),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.lumi-sun) {
			animation: none !important;
		}

		.br-burst {
			display: none !important;
		}

		.br-option.good,
		.br-option.wrong,
		.br-slot.good,
		.br-slot.wrong,
		.sa-rail-item.good,
		.sa-rail-next,
		.tg-rail-slot.next,
		.tg-rail-slot.good,
		.ns-slot.next,
		.ns-slot.good,
		.ns-card.selected,
		.br-bunny.hop,
		.ns-card.dragging,
		.sa-card.dragging,
		.tg-fly {
			transform: none !important;
		}

		.tg-fly {
			display: none !important;
		}
	}
</style>
