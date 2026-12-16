<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Opposites redesign, round 2.
	 * Chosen mechanic: C — Opposite dial. Three interaction + sticker/UI
	 * iterations, switchable by tabs; pure rules live in
	 * `#lib/opposites-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { OppCard } from '#lib/opposites.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import StickerFace from '#lib/components/StickerFace.svelte';
	import {
		DEMO_ROUNDS,
		answerCard,
		cardKey,
		cardLabelKey,
		oppositeStickerSrc,
		pickInitial,
		pickCard,
		pickNext,
		pickReset,
		PROTOTYPE_ITERATIONS,
		isPrototypeIterationKey,
		type PickState,
		type PrototypeIterationKey
	} from '#lib/opposites-prototype.js';

	const TOTAL = DEMO_ROUNDS.length;
	const DRAG_THRESHOLD = 8;
	const SEAT_BASES = [60, 180, 300] as const;
	const SPIN_RADIUS = 35;
	const SPARKS = [
		{ x: '-6rem', y: '-3.5rem', r: '-40deg' },
		{ x: '-4rem', y: '-5.5rem', r: '20deg' },
		{ x: '-1rem', y: '-6.5rem', r: '-15deg' },
		{ x: '2.5rem', y: '-6rem', r: '35deg' },
		{ x: '5.5rem', y: '-4.5rem', r: '-30deg' },
		{ x: '6.5rem', y: '-1rem', r: '20deg' },
		{ x: '-6rem', y: '0rem', r: '10deg' },
		{ x: '5rem', y: '2rem', r: '-20deg' }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(
		isPrototypeIterationKey(variant) ? variant : 'A'
	);

	let stateA = $state<PickState>(pickInitial());
	let stateB = $state<PickState>(pickInitial());
	let stateC = $state<PickState>(pickInitial());

	// A — turntable carousel
	let spinAngle = $state(0);
	let spinTargetId = $state<string | null>(null);
	let spinDragging = $state(false);
	let spinTimer: ReturnType<typeof setTimeout> | null = null;
	let spinCleanup: (() => void) | null = null;

	// B — compass dial
	let handAngle = $state(180);
	let handTargetId = $state<string | null>(null);
	let handDragging = $state(false);
	let handTimer: ReturnType<typeof setTimeout> | null = null;
	let handCleanup: (() => void) | null = null;

	// C — flip-reveal dial
	let revealAngle = $state(180);
	let revealTargetId = $state<string | null>(null);
	let revealDragging = $state(false);
	let revealTimer: ReturnType<typeof setTimeout> | null = null;
	let revealCleanup: (() => void) | null = null;

	let alive = true;

	const active = $derived(
		PROTOTYPE_ITERATIONS.find((item) => item.key === iteration) ?? PROTOTYPE_ITERATIONS[0]
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/opposites', { locale }));
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);
	const allCards = $derived(DEMO_ROUNDS.flatMap((round) => [round.prompt, ...round.options]));

	function cardLabel(card: OppCard): string {
		return words(cardLabelKey(card));
	}

	function keyLabel(key: string | null): string {
		if (!key) return '—';
		const card = allCards.find((entry) => cardKey(entry) === key);
		return card ? cardLabel(card) : key;
	}

	function norm180(deg: number): number {
		return ((((deg + 180) % 360) + 360) % 360) - 180;
	}

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function angleFromCenter(cx: number, cy: number, x: number, y: number): number {
		return (Math.atan2(x - cx, -(y - cy)) * 180) / Math.PI;
	}

	function nearestEntry<T extends { angle: number }>(entries: T[], angle: number): T {
		let best = entries[0];
		let bestDist = 999;
		for (const entry of entries) {
			const raw = Math.abs(entry.angle - angle);
			const dist = Math.min(raw, 360 - raw);
			if (dist < bestDist) {
				bestDist = dist;
				best = entry;
			}
		}
		return best;
	}

	function geometryFor(
		boardSelector: string,
		cardAttr: string,
		cards: OppCard[] | undefined
	): { cx: number; cy: number; entries: { card: OppCard; angle: number }[] } | null {
		if (typeof document === 'undefined' || !cards) return null;
		const board = document.querySelector(boardSelector);
		if (!board) return null;
		const rect = board.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const entries = cards.map((card) => {
			const el = board.querySelector(`[${cardAttr}="${card.id}"]`);
			const r = el?.getBoundingClientRect();
			const px = r ? r.left + r.width / 2 : cx;
			const py = r ? r.top + r.height / 2 : cy;
			return { card, angle: ((angleFromCenter(cx, cy, px, py) % 360) + 360) % 360 };
		});
		return { cx, cy, entries };
	}

	// ── A — Turntable carousel ──────────────────────────────────────────────
	const roundA = $derived(DEMO_ROUNDS[stateA.roundIndex] ?? null);
	const answerA = $derived(roundA ? answerCard(roundA) : null);
	const feedbackA = $derived(
		stateA.finished
			? ''
			: stateA.solved
				? m.correctTap()
				: stateA.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const spinTargetLabelA = $derived.by(() => {
		if (!roundA || !spinTargetId) return '—';
		const card = roundA.options.find((entry) => entry.id === spinTargetId);
		return card ? cardLabel(card) : '—';
	});
	const seatStyleA = (index: number): string => {
		const rad = (SEAT_BASES[index] * Math.PI) / 180;
		const x = 50 + SPIN_RADIUS * Math.sin(rad);
		const y = 50 - SPIN_RADIUS * Math.cos(rad);
		return `left: ${x}%; top: ${y}%;`;
	};

	function clearSpinTimer(): void {
		if (spinTimer) {
			clearTimeout(spinTimer);
			spinTimer = null;
		}
	}

	function cancelSpinDrag(): void {
		if (spinCleanup) {
			spinCleanup();
			spinCleanup = null;
		}
		spinDragging = false;
	}

	function resetSpinTransient(): void {
		clearSpinTimer();
		cancelSpinDrag();
		spinAngle = 0;
		spinTargetId = null;
	}

	function seatSnapAngle(index: number, fromAngle: number): number {
		return fromAngle + -norm180(SEAT_BASES[index] + fromAngle);
	}

	function nearestSeatIndex(angle: number): number {
		let best = 0;
		let bestDist = 999;
		for (let index = 0; index < SEAT_BASES.length; index++) {
			const dist = Math.abs(norm180(SEAT_BASES[index] + angle));
			if (dist < bestDist) {
				bestDist = dist;
				best = index;
			}
		}
		return best;
	}

	function chooseA(card: OppCard, snapAngle: number): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		clearSpinTimer();
		const correct = card.id === roundA.answerId;
		spinAngle = snapAngle;
		spinTargetId = card.id;
		stateA = pickCard(stateA, roundA, card);
		if (!correct) {
			spinTimer = setTimeout(() => {
				spinTimer = null;
				if (!alive) return;
				if (!stateA.solved) {
					spinAngle = 0;
					spinTargetId = null;
				}
			}, 680);
		}
	}

	function tapSeatA(card: OppCard, index: number): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		if (stateA.wrongKey !== null) stateA = { ...stateA, wrongKey: null };
		const current = spinAngle;
		const snap = seatSnapAngle(index, current);
		chooseA(card, snap);
	}

	function beginSpinDrag(event: PointerEvent): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest('button')) return;
		if (spinCleanup) resetSpinTransient();
		if (typeof document === 'undefined') return;
		const board = document.querySelector('[data-turntable-board]');
		if (!board) return;
		const rect = board.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		const startPointer = angleFromCenter(cx, cy, startX, startY);
		const startAngle = spinAngle;
		let moved = false;
		clearSpinTimer();

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			spinCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				spinDragging = true;
				if (stateA.wrongKey !== null) stateA = { ...stateA, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			const delta = norm180(angleFromCenter(cx, cy, ev.clientX, ev.clientY) - startPointer);
			const angle = startAngle + delta;
			spinAngle = angle;
			const near = nearestSeatIndex(angle);
			spinTargetId = roundA.options[near]?.id ?? null;
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			spinDragging = false;
			if (!moved) return;
			const delta = norm180(angleFromCenter(cx, cy, ev.clientX, ev.clientY) - startPointer);
			const angle = startAngle + delta;
			const near = nearestSeatIndex(angle);
			const card = roundA.options[near];
			if (card) chooseA(card, seatSnapAngle(near, angle));
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			spinDragging = false;
			if (!stateA.solved) {
				spinAngle = 0;
				spinTargetId = null;
			}
		};

		spinCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextA(): void {
		if (!stateA.solved) return;
		resetSpinTransient();
		stateA = pickNext(stateA, TOTAL);
	}

	function resetA(): void {
		resetSpinTransient();
		stateA = pickReset();
	}

	// ── B — Compass dial ────────────────────────────────────────────────────
	const roundB = $derived(DEMO_ROUNDS[stateB.roundIndex] ?? null);
	const answerB = $derived(roundB ? answerCard(roundB) : null);
	const feedbackB = $derived(
		stateB.finished
			? ''
			: stateB.solved
				? m.correctTap()
				: stateB.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const handTargetLabel = $derived.by(() => {
		if (!roundB || !handTargetId) return '—';
		const card = roundB.options.find((entry) => entry.id === handTargetId);
		return card ? cardLabel(card) : '—';
	});

	function clearHandTimer(): void {
		if (handTimer) {
			clearTimeout(handTimer);
			handTimer = null;
		}
	}

	function resetHandTransient(): void {
		clearHandTimer();
		if (handCleanup) {
			handCleanup();
			handCleanup = null;
		}
		handDragging = false;
		handAngle = 180;
		handTargetId = null;
	}

	function chooseB(card: OppCard, angle: number): void {
		if (!roundB || stateB.solved || stateB.finished) return;
		clearHandTimer();
		const correct = card.id === roundB.answerId;
		handAngle = angle;
		handTargetId = card.id;
		stateB = pickCard(stateB, roundB, card);
		if (!correct) {
			handTimer = setTimeout(() => {
				handTimer = null;
				if (!alive) return;
				if (!stateB.solved) {
					handAngle = 180;
					handTargetId = null;
				}
			}, 620);
		}
	}

	function tapCompassCard(card: OppCard): void {
		if (!roundB || stateB.solved || stateB.finished) return;
		if (stateB.wrongKey !== null) stateB = { ...stateB, wrongKey: null };
		const geo = geometryFor('[data-compass-board]', 'data-compass-card', roundB.options);
		const angle = geo?.entries.find((entry) => entry.card.id === card.id)?.angle ?? 180;
		chooseB(card, angle);
	}

	function beginHandDrag(event: PointerEvent): void {
		if (!roundB || stateB.solved || stateB.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (handCleanup) resetHandTransient();
		const geo = geometryFor('[data-compass-board]', 'data-compass-card', roundB.options);
		if (!geo) return;
		clearHandTimer();
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		let moved = false;

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			handCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				handDragging = true;
				if (stateB.wrongKey !== null) stateB = { ...stateB, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			const raw = ((angleFromCenter(geo.cx, geo.cy, ev.clientX, ev.clientY) % 360) + 360) % 360;
			const near = nearestEntry(geo.entries, raw);
			handAngle = near.angle;
			handTargetId = near.card.id;
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			handDragging = false;
			if (!moved) return;
			const raw = ((angleFromCenter(geo.cx, geo.cy, ev.clientX, ev.clientY) % 360) + 360) % 360;
			const near = nearestEntry(geo.entries, raw);
			chooseB(near.card, near.angle);
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			handDragging = false;
			if (!stateB.solved) {
				handAngle = 180;
				handTargetId = null;
			}
		};

		handCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextB(): void {
		if (!stateB.solved) return;
		resetHandTransient();
		stateB = pickNext(stateB, TOTAL);
	}

	function resetB(): void {
		resetHandTransient();
		stateB = pickReset();
	}

	// ── C — Flip-reveal dial ────────────────────────────────────────────────
	const roundC = $derived(DEMO_ROUNDS[stateC.roundIndex] ?? null);
	const answerC = $derived(roundC ? answerCard(roundC) : null);
	const feedbackC = $derived(
		stateC.finished
			? ''
			: stateC.solved
				? m.correctTap()
				: stateC.wrongKey !== null
					? m.tryAgain()
					: ''
	);
	const revealTargetLabel = $derived.by(() => {
		if (!roundC || !revealTargetId) return '—';
		const card = roundC.options.find((entry) => entry.id === revealTargetId);
		return card ? cardLabel(card) : '—';
	});

	function clearRevealTimer(): void {
		if (revealTimer) {
			clearTimeout(revealTimer);
			revealTimer = null;
		}
	}

	function resetRevealTransient(): void {
		clearRevealTimer();
		if (revealCleanup) {
			revealCleanup();
			revealCleanup = null;
		}
		revealDragging = false;
		revealAngle = 180;
		revealTargetId = null;
	}

	function chooseC(card: OppCard, angle: number): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		clearRevealTimer();
		const correct = card.id === roundC.answerId;
		revealAngle = angle;
		revealTargetId = card.id;
		stateC = pickCard(stateC, roundC, card);
		if (!correct) {
			revealTimer = setTimeout(() => {
				revealTimer = null;
				if (!alive) return;
				if (!stateC.solved) {
					revealAngle = 180;
					revealTargetId = null;
				}
			}, 620);
		}
	}

	function tapRevealCard(card: OppCard): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		if (stateC.wrongKey !== null) stateC = { ...stateC, wrongKey: null };
		const geo = geometryFor('[data-reveal-board]', 'data-reveal-card', roundC.options);
		const angle = geo?.entries.find((entry) => entry.card.id === card.id)?.angle ?? 180;
		chooseC(card, angle);
	}

	function beginRevealDrag(event: PointerEvent): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (revealCleanup) resetRevealTransient();
		const geo = geometryFor('[data-reveal-board]', 'data-reveal-card', roundC.options);
		if (!geo) return;
		clearRevealTimer();
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		let moved = false;

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			revealCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				revealDragging = true;
				if (stateC.wrongKey !== null) stateC = { ...stateC, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			const raw = ((angleFromCenter(geo.cx, geo.cy, ev.clientX, ev.clientY) % 360) + 360) % 360;
			const near = nearestEntry(geo.entries, raw);
			revealAngle = near.angle;
			revealTargetId = near.card.id;
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			revealDragging = false;
			if (!moved) return;
			const raw = ((angleFromCenter(geo.cx, geo.cy, ev.clientX, ev.clientY) % 360) + 360) % 360;
			const near = nearestEntry(geo.entries, raw);
			chooseC(near.card, near.angle);
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			revealDragging = false;
			if (!stateC.solved) {
				revealAngle = 180;
				revealTargetId = null;
			}
		};

		revealCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextC(): void {
		if (!stateC.solved) return;
		resetRevealTransient();
		stateC = pickNext(stateC, TOTAL);
	}

	function resetC(): void {
		resetRevealTransient();
		stateC = pickReset();
	}

	onDestroy(() => {
		alive = false;
		resetSpinTransient();
		resetHandTransient();
		resetRevealTransient();
	});
</script>

{#snippet stickerArt(card: OppCard)}
	<div class="sticker-art">
		{#if card.kind === 'feeling'}
			<div class="face-wrap">
				<StickerFace eyes={card.emotion} mouth={card.emotion} />
			</div>
		{:else if card.kind === 'size'}
			<img
				class={`fruit-sticker ${card.scale}`}
				src={fruitStickerSrc(card.fruit)}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{:else}
			<img
				class="opp-sticker"
				src={oppositeStickerSrc(card) ?? ''}
				alt=""
				aria-hidden="true"
				draggable="false"
			/>
		{/if}
	</div>
{/snippet}

{#snippet sparkles()}
	<span class="sparkle-layer" aria-hidden="true">
		{#each SPARKS as spot, index (index)}
			<i
				class="spark"
				style={`--dx:${spot.x}; --dy:${spot.y}; --rot:${spot.r}; animation-delay:${index * 30}ms;`}
			>
				★
			</i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Opposites redesign round 2 (Opposite dial)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.opp_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 2 · not shipped</span>
	<h1>3 interaction + sticker rounds for Opposite dial</h1>
	<p>
		Chosen mechanic: aim the dial at the picture that is the opposite of the one in the hub. All
		three iterations use the same 4 demo pairs (feelings, size, sky, way) and the new realistic
		stickers for <code>opposite.sky.*</code> and <code>opposite.way.*</code> (generated in the
		locked Realistic 3D film style), together with the bunny-face and fruit stickers. They
		differ in how the dial turns, how aiming feels, and how the stickers are presented. Play all
		three, then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Opposite dial iterations">
	{#each PROTOTYPE_ITERATIONS as item (item.key)}
		<button
			class="proto-tab"
			class:active={iteration === item.key}
			type="button"
			role="tab"
			aria-selected={iteration === item.key}
			onclick={() => (iteration = item.key)}
		>
			<span class="proto-tab-key">{item.key}</span>
			<span class="proto-tab-copy">
				<strong>{item.label}</strong>
				<small>{item.tagline}</small>
			</span>
		</button>
	{/each}
</div>

<div class="proto-work" role="tabpanel" aria-label={active.label}>
	<div class="card proto-play-card">
		{#if iteration === 'A'}
			{#if stateA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Carousel complete!</h2>
					<p>You spun the opposite into the notch across all {TOTAL} demo pairs.</p>
					<button class="btn" type="button" onclick={resetA}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Pair {stateA.roundIndex + 1} of {TOTAL}</p>
				<h2 class="proto-title">{m.opp_prompt()}</h2>
				<p class="proto-sub">
					Spin the wheel under the arrow — drag around the dial or tap a sticker to spin it
					up.
				</p>

				<div
					class="turntable-board"
					class:dragging={spinDragging}
					class:targeting={spinTargetId !== null && !stateA.solved}
					class:solved={stateA.solved}
					style={`--wheel-angle: ${spinAngle}deg; --counter-angle: ${-spinAngle}deg;`}
					data-turntable-board
					onpointerdown={beginSpinDrag}
				>
					<span class="turntable-rim" aria-hidden="true"></span>
					<div class="turntable-wheel" class:dragging={spinDragging} aria-hidden="false">
						{#each roundA.options as card, index (card.id)}
							<div class="seat" style={seatStyleA(index)}>
								<button
									class="seat-btn"
									class:dragging={spinDragging}
									class:targeted={spinTargetId === card.id && !stateA.solved}
									class:locked={stateA.solved && card.id === roundA.answerId}
									class:wrong={stateA.wrongKey === cardKey(card)}
									type="button"
									data-seat={card.id}
									disabled={stateA.solved}
									onclick={() => tapSeatA(card, index)}
									aria-label={cardLabel(card)}
								>
									{@render stickerArt(card)}
								</button>
							</div>
						{/each}
					</div>
					<span class="slot-marker" aria-hidden="true">
						<span class="slot-arrow"></span>
					</span>
					<div class="turntable-hub" aria-hidden="true">
						<div class="hub-sticker">{@render stickerArt(roundA.prompt)}</div>
					</div>
					{#if stateA.solved}
						{@render sparkles()}
					{/if}
				</div>

				<p class="feedback" class:good={stateA.solved} class:retry={stateA.wrongKey !== null}>
					{feedbackA}
				</p>
				{#if stateA.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextA}>
							{stateA.roundIndex + 1 >= TOTAL ? 'Finish pairs' : 'Next pair'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if iteration === 'B'}
			{#if stateB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>Compass complete!</h2>
					<p>You pointed the compass at every opposite across all {TOTAL} demo pairs.</p>
					<button class="btn" type="button" onclick={resetB}>Play again</button>
				</div>
			{:else if roundB}
				<p class="proto-kicker">Pair {stateB.roundIndex + 1} of {TOTAL}</p>
				<h2 class="proto-title">{m.opp_prompt()}</h2>
				<p class="proto-sub">
					Drag the honey pointer around the compass — or tap a sticker — and watch the aimed
					sticker lift with its word.
				</p>

				<div class="compass-board" class:solved={stateB.solved} data-compass-board>
					<svg class="compass-ticks" viewBox="0 0 100 100" aria-hidden="true">
						<circle
							cx="50"
							cy="50"
							r="47"
							fill="none"
							stroke="#d9b98a"
							stroke-width="2.6"
							stroke-dasharray="1 4.2"
							stroke-linecap="round"
						/>
						<circle cx="50" cy="50" r="41" fill="none" stroke="#efdcc0" stroke-width="1" />
					</svg>
					<span class="compass-rose" aria-hidden="true"></span>
					<div
						class="compass-pointer"
						class:dragging={handDragging}
						style={`--hand-angle: ${handAngle}deg;`}
						aria-hidden="true"
					>
						<span class="pointer-arm"></span>
						<span class="pointer-head"></span>
					</div>
					<div class="compass-hub" aria-hidden="true">
						<div class="hub-sticker">{@render stickerArt(roundB.prompt)}</div>
					</div>
					<button
						class="compass-ring"
						class:wrong={stateB.wrongKey !== null && !stateB.solved}
						type="button"
						aria-label="Drag the pointer ring to aim at a sticker"
						onpointerdown={beginHandDrag}
						onclick={(event) => event.preventDefault()}
					></button>
					{#each roundB.options as card, index (card.id)}
						<button
							class={`compass-card pos-${index}`}
							class:aimed={handTargetId === card.id && !stateB.solved}
							class:locked={stateB.solved && card.id === roundB.answerId}
							class:wrong={stateB.wrongKey === cardKey(card)}
							class:dim={stateB.solved && card.id !== roundB.answerId}
							type="button"
							data-compass-card={card.id}
							disabled={stateB.solved}
							onclick={() => tapCompassCard(card)}
							aria-label={cardLabel(card)}
						>
							<span class="well">{@render stickerArt(card)}</span>
							{#if handTargetId === card.id}
								<span class="word-chip">{cardLabel(card)}</span>
							{/if}
						</button>
					{/each}
					{#if stateB.solved}
						{@render sparkles()}
					{/if}
				</div>

				<p class="feedback" class:good={stateB.solved} class:retry={stateB.wrongKey !== null}>
					{feedbackB}
				</p>
				{#if stateB.solved}
					<div class="proto-actions">
						<button class="btn" type="button" onclick={nextB}>
							{stateB.roundIndex + 1 >= TOTAL ? 'Finish pairs' : 'Next pair'}
						</button>
					</div>
				{/if}
			{/if}
		{:else if stateC.finished}
			<div class="proto-done">
				<span class="proto-done-mark" aria-hidden="true">✓</span>
				<h2>Reveal dial complete!</h2>
				<p>You flipped every opposite pair across all {TOTAL} demo pairs.</p>
				<button class="btn" type="button" onclick={resetC}>Play again</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Pair {stateC.roundIndex + 1} of {TOTAL}</p>
			<h2 class="proto-title">{m.opp_prompt()}</h2>
			<p class="proto-sub">
				Aim the pointer at the opposite — drag the ring around the hub or tap a sticker. When
				it locks, the hub flips to reveal the pair!
			</p>

			<div class="reveal-board" class:solved={stateC.solved} data-reveal-board>
				<div
					class="reveal-pointer"
					class:dragging={revealDragging}
					style={`--reveal-angle: ${revealAngle}deg;`}
					aria-hidden="true"
				>
					<span class="pointer-arm"></span>
					<span class="pointer-head"></span>
				</div>
				<div class="reveal-hub" class:flipped={stateC.solved} aria-hidden="true">
					<div class="flip-card hub-flip">
						<div class="flip-inner">
							<div class="flip-face flip-front">{@render stickerArt(roundC.prompt)}</div>
							<div class="flip-face flip-back">
								{#if answerC}{@render stickerArt(answerC)}{/if}
							</div>
						</div>
					</div>
				</div>
				<button
					class="reveal-ring"
					class:wrong={stateC.wrongKey !== null && !stateC.solved}
					type="button"
					aria-label="Drag the pointer ring to aim at a sticker"
					onpointerdown={beginRevealDrag}
					onclick={(event) => event.preventDefault()}
				></button>
				{#each roundC.options as card, index (card.id)}
					<button
						class={`reveal-card pos-${index}`}
						class:targeted={revealTargetId === card.id && !stateC.solved}
						class:locked={stateC.solved && card.id === roundC.answerId}
						class:flipped={stateC.solved && card.id === roundC.answerId}
						class:wrong={stateC.wrongKey === cardKey(card)}
						class:dim={stateC.solved && card.id !== roundC.answerId}
						type="button"
						data-reveal-card={card.id}
						disabled={stateC.solved}
						onclick={() => tapRevealCard(card)}
						aria-label={cardLabel(card)}
					>
						<div class="flip-card">
							<div class="flip-inner">
								<div class="flip-face flip-front">{@render stickerArt(card)}</div>
								<div class="flip-face flip-back">{@render stickerArt(roundC.prompt)}</div>
							</div>
						</div>
					</button>
				{/each}
				{#if stateC.solved}
					{@render sparkles()}
				{/if}
			</div>

			<p class="feedback" class:good={stateC.solved} class:retry={stateC.wrongKey !== null}>
				{feedbackC}
			</p>
			{#if stateC.solved}
				<div class="proto-actions">
					<button class="btn" type="button" onclick={nextC}>
						{stateC.roundIndex + 1 >= TOTAL ? 'Finish pairs' : 'Next pair'}
					</button>
				</div>
			{/if}
		{/if}
	</div>

	<aside class="card proto-state-card" aria-label="Current state">
		<div class="proto-state-head">
			<h2>Current state</h2>
			<span class="proto-state-mechanic">{active.key} · {active.label}</span>
		</div>

		{#if iteration === 'A'}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateA.finished ? 'done' : `${stateA.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundA ? cardLabel(roundA.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerA ? cardLabel(answerA) : '—'}</dd></div>
				<div><dt>Under arrow</dt><dd>{spinTargetLabelA}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateA.wrongKey)}</dd></div>
				<div><dt>Result</dt><dd>{stateA.finished ? 'finished' : stateA.solved ? 'matched' : spinDragging ? 'spinning' : stateA.wrongKey !== null ? 'try again' : 'spin or tap'}</dd></div>
			</dl>
		{:else if iteration === 'B'}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateB.finished ? 'done' : `${stateB.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundB ? cardLabel(roundB.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerB ? cardLabel(answerB) : '—'}</dd></div>
				<div><dt>Aimed at</dt><dd>{handTargetLabel}</dd></div>
				<div><dt>Word chip</dt><dd>{handTargetId ? handTargetLabel : '—'}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateB.wrongKey)}</dd></div>
				<div><dt>Result</dt><dd>{stateB.finished ? 'finished' : stateB.solved ? 'locked' : handDragging ? 'aiming' : stateB.wrongKey !== null ? 'try again' : 'drag or tap'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateC.finished ? 'done' : `${stateC.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundC ? cardLabel(roundC.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerC ? cardLabel(answerC) : '—'}</dd></div>
				<div><dt>Aimed at</dt><dd>{revealTargetLabel}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateC.wrongKey)}</dd></div>
				<div><dt>Result</dt><dd>{stateC.finished ? 'finished' : stateC.solved ? 'flipped' : revealDragging ? 'aiming' : stateC.wrongKey !== null ? 'try again' : 'drag or tap'}</dd></div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (iteration === 'A') resetA();
				else if (iteration === 'B') resetB();
				else resetC();
			}}
		>
			Reset this iteration
		</button>
	</aside>
</div>

<div class="proto-try">
	<strong>What to try:</strong>
	{active.tryThis}
</div>

<style>
	.proto-banner {
		margin: 0.5rem 0 1rem;
		padding: 1.2rem 1.25rem 1rem;
		border-radius: var(--radius);
		border: 2px dashed var(--line);
		background: rgba(255, 253, 247, 0.84);
	}
	.proto-badge {
		display: inline-block;
		padding: 0.28rem 0.62rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.proto-banner h1 {
		margin: 0.45rem 0 0.25rem;
		font-size: 1.85rem;
		line-height: 1.15;
	}
	.proto-banner p {
		margin: 0;
		max-width: 56rem;
		color: var(--ink-soft);
		font-size: 0.98rem;
	}
	.proto-banner code {
		font-size: 0.85em;
		background: rgba(122, 84, 52, 0.08);
		padding: 0.05rem 0.3rem;
		border-radius: 0.35rem;
	}
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
		margin-bottom: 1rem;
	}
	.proto-tab {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
		padding: 0.7rem 0.8rem;
		border: 2px solid var(--line);
		border-radius: 1.1rem;
		background: var(--card);
		color: var(--ink);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.proto-tab:hover {
		border-color: var(--sky);
	}
	.proto-tab.active {
		border-color: var(--honey);
		background: var(--honey);
		color: #3d281f;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.18);
	}
	.proto-tab-key {
		display: inline-grid;
		place-items: center;
		flex: 0 0 auto;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #1f1b18;
		color: #fffdf7;
		font-size: 0.82rem;
		font-weight: 800;
	}
	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		gap: 0.12rem;
		min-width: 0;
	}
	.proto-tab-copy strong {
		font-size: 1rem;
		line-height: 1.2;
	}
	.proto-tab-copy small {
		font-size: 0.76rem;
		line-height: 1.3;
		color: var(--ink-soft);
	}
	.proto-tab.active .proto-tab-copy small {
		color: #5b4033;
	}
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 19.5rem;
		gap: 1rem;
		align-items: start;
	}
	.proto-play-card {
		position: relative;
		min-height: 30rem;
	}
	.proto-kicker {
		margin: 0;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}
	.proto-title {
		margin: 0.15rem 0 0.3rem;
		font-size: 1.75rem;
		line-height: 1.15;
	}
	.proto-sub {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	/* Shared sticker art */
	.sticker-art {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.face-wrap {
		width: 76%;
	}
	.face-wrap :global(.sticker-face) {
		width: 100%;
	}
	.fruit-sticker {
		display: block;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 3px 4px rgba(122, 84, 52, 0.18));
	}
	.fruit-sticker.big {
		width: 92%;
		height: 92%;
	}
	.fruit-sticker.mid {
		width: 64%;
		height: 64%;
	}
	.fruit-sticker.small {
		width: 40%;
		height: 40%;
	}
	.opp-sticker {
		display: block;
		width: 92%;
		height: 92%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 3px 4px rgba(122, 84, 52, 0.2));
	}

	/* Shared pointer + hub bits used by B and C */
	.pointer-arm {
		position: absolute;
		left: 50%;
		top: calc(50% - 4.1rem);
		width: 0.52rem;
		height: 4.1rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #f5a623, #e08a12);
		box-shadow: 0 2px 0 rgba(122, 84, 52, 0.18);
	}
	.pointer-head {
		position: absolute;
		left: 50%;
		top: calc(50% - 5.3rem);
		width: 0;
		height: 0;
		transform: translateX(-50%);
		border-left: 0.72rem solid transparent;
		border-right: 0.72rem solid transparent;
		border-bottom: 1.25rem solid #f5a623;
		filter: drop-shadow(0 -1px 0 rgba(224, 138, 18, 0.9));
	}
	.hub-sticker {
		width: 100%;
	}

	/* ── A — Turntable carousel ──────────────────────────────────────────── */
	.turntable-board {
		position: relative;
		width: min(100%, 24rem);
		aspect-ratio: 1;
		margin: 0.35rem auto 0.25rem;
		border-radius: 50%;
		border: 3px solid #a9743d;
		background:
			radial-gradient(circle at 32% 24%, rgba(255, 250, 238, 0.75) 0 26%, transparent 27%),
			repeating-conic-gradient(from 0deg, rgba(122, 82, 40, 0.14) 0 2deg, transparent 2deg 9deg),
			radial-gradient(circle, #f6e3c3 0 58%, #ecd0a4 59% 100%);
		box-shadow:
			inset 0 5px 12px rgba(255, 255, 255, 0.5),
			0 7px 0 rgba(96, 62, 30, 0.22),
			0 14px 22px rgba(122, 84, 52, 0.14);
		touch-action: none;
		cursor: grab;
		user-select: none;
	}
	.turntable-board.dragging {
		cursor: grabbing;
	}
	.turntable-board.solved {
		border-color: #6cab6f;
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.2),
			0 7px 0 rgba(96, 62, 30, 0.22),
			0 14px 22px rgba(122, 84, 52, 0.14);
	}
	.turntable-rim {
		position: absolute;
		inset: 0.55rem;
		border-radius: 50%;
		border: 3px dashed rgba(169, 116, 61, 0.35);
		pointer-events: none;
	}
	.turntable-wheel {
		position: absolute;
		inset: 0;
		transform: rotate(var(--wheel-angle));
		transition: transform 0.42s cubic-bezier(0.28, 1.15, 0.5, 1);
		z-index: 2;
	}
	.turntable-wheel.dragging {
		transition: none;
	}
	.seat {
		position: absolute;
		transform: translate(-50%, -50%);
	}
	.seat-btn {
		display: grid;
		place-items: center;
		width: 5.5rem;
		height: 5.5rem;
		padding: 0.32rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #f7e8cf 72%, #efd9b7);
		box-shadow:
			0 0 0 2px #d9b98a,
			0 5px 0 rgba(96, 62, 30, 0.2),
			0 8px 12px rgba(96, 62, 30, 0.16);
		cursor: pointer;
		touch-action: manipulation;
		transform: rotate(var(--counter-angle));
		transition:
			transform 0.42s cubic-bezier(0.28, 1.15, 0.5, 1),
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease;
	}
	.seat-btn .sticker-art {
		width: 100%;
	}
	.seat-btn.dragging {
		transition:
			scale 0.14s ease,
			border-color 0.14s ease,
			box-shadow 0.14s ease;
	}
	.seat-btn:hover:not(:disabled) {
		scale: 1.05;
		border-color: #bfe0fb;
	}
	.seat-btn.targeted:not(.wrong) {
		scale: 1.08;
		border-color: var(--sky);
		box-shadow:
			0 0 0 4px rgba(90, 169, 230, 0.28),
			0 5px 0 rgba(96, 62, 30, 0.2);
	}
	.seat-btn.wrong {
		border-color: var(--coral);
		background: radial-gradient(circle at 32% 25%, #fff6f5, #fbdcd9);
		animation: card-shake 0.45s ease;
	}
	.seat-btn.locked {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.26),
			0 5px 0 rgba(96, 62, 30, 0.2);
		animation: lock-pop 0.38s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.seat-btn:disabled {
		cursor: default;
	}
	.slot-marker {
		position: absolute;
		left: 50%;
		top: 15%;
		width: 6.8rem;
		height: 6.8rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 3px dashed rgba(245, 166, 35, 0.7);
		pointer-events: none;
		z-index: 4;
		transition:
			border-color 0.18s ease,
			box-shadow 0.18s ease,
			scale 0.18s ease;
	}
	.slot-arrow {
		position: absolute;
		left: 50%;
		top: -0.55rem;
		transform: translateX(-50%);
		width: 0;
		height: 0;
		border-left: 0.7rem solid transparent;
		border-right: 0.7rem solid transparent;
		border-top: 1.05rem solid var(--coral);
		filter: drop-shadow(0 2px 1px rgba(122, 84, 52, 0.25));
	}
	.turntable-board.targeting .slot-marker {
		border-color: var(--sky);
		box-shadow: 0 0 0 5px rgba(90, 169, 230, 0.2);
		scale: 1.03;
	}
	.turntable-board.solved .slot-marker {
		border-style: solid;
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.24);
	}
	.turntable-board.solved .slot-arrow {
		border-top-color: var(--leaf);
	}
	.turntable-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 7.2rem;
		height: 7.2rem;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		padding: 0.45rem;
		border-radius: 50%;
		border: 4px solid #e3b36a;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #fbf1e0 70%, #f4e2c6);
		box-shadow:
			inset 0 0 0 3px #fff,
			0 5px 0 rgba(96, 62, 30, 0.2),
			0 9px 14px rgba(96, 62, 30, 0.16);
		z-index: 3;
		pointer-events: none;
	}
	.turntable-hub .hub-sticker {
		width: 100%;
	}

	/* ── B — Compass dial ────────────────────────────────────────────────── */
	.compass-board {
		position: relative;
		width: min(100%, 23rem);
		aspect-ratio: 1;
		margin: 0.35rem auto 0.35rem;
		border-radius: 50%;
		border: 3px solid #b07a44;
		background:
			radial-gradient(circle at 36% 28%, #fffdf7 0 44%, transparent 45%),
			radial-gradient(circle, #fdf4e3 0 66%, #f4e2c6 67% 100%);
		box-shadow:
			inset 0 3px 10px rgba(255, 255, 255, 0.7),
			0 6px 0 rgba(96, 62, 30, 0.22);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.compass-board.solved {
		border-color: #7dbb7f;
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.18),
			0 6px 0 rgba(96, 62, 30, 0.22);
	}
	.compass-ticks {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 1;
	}
	.compass-rose {
		position: absolute;
		inset: 16%;
		border-radius: 50%;
		pointer-events: none;
		z-index: 1;
		background:
			linear-gradient(45deg, transparent 49.2%, rgba(226, 198, 159, 0.4) 49.5% 50.5%, transparent 50.8%),
			linear-gradient(-45deg, transparent 49.2%, rgba(226, 198, 159, 0.4) 49.5% 50.5%, transparent 50.8%);
		opacity: 0.8;
	}
	.compass-pointer {
		position: absolute;
		inset: 0;
		transform: rotate(var(--hand-angle));
		transition: transform 0.26s cubic-bezier(0.34, 1.35, 0.64, 1);
		pointer-events: none;
		z-index: 2;
	}
	.compass-pointer.dragging {
		transition: none;
	}
	.compass-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 6.9rem;
		height: 6.9rem;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		padding: 0.42rem;
		border-radius: 50%;
		border: 4px solid #e2c69f;
		background: radial-gradient(circle at 32% 25%, #fffdf8, #fbf1e0);
		box-shadow:
			inset 0 0 0 3px #fff,
			0 4px 0 rgba(96, 62, 30, 0.16);
		z-index: 3;
		pointer-events: none;
	}
	.compass-hub .hub-sticker {
		width: 100%;
	}
	.compass-ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 9.6rem;
		height: 9.6rem;
		margin: -4.8rem 0 0 -4.8rem;
		padding: 0;
		border-radius: 50%;
		border: 5px solid var(--honey);
		background: transparent;
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0 0 3px #fffdf7,
			0 0 0 6px rgba(245, 166, 35, 0.28);
		transition:
			box-shadow 0.15s ease,
			border-color 0.15s ease;
		z-index: 5;
	}
	.compass-ring:hover {
		box-shadow:
			0 0 0 3px #fffdf7,
			0 0 0 8px rgba(245, 166, 35, 0.36);
	}
	.compass-ring:active {
		cursor: grabbing;
	}
	.compass-ring.wrong {
		border-color: var(--coral);
		box-shadow:
			0 0 0 3px #fffdf7,
			0 0 0 6px rgba(228, 87, 79, 0.28);
		animation: ring-shake 0.45s ease;
	}
	.compass-card {
		position: absolute;
		width: 5.7rem;
		padding: 0;
		border: none;
		background: transparent;
		cursor: pointer;
		z-index: 4;
		transition:
			scale 0.16s cubic-bezier(0.34, 1.4, 0.64, 1),
			opacity 0.16s ease,
			filter 0.16s ease;
	}
	.compass-card .well {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.34rem;
		border-radius: 1.25rem;
		border: 3px solid #e2c69f;
		background:
			radial-gradient(circle at 32% 24%, #fffefb, #f8ecd8 78%, #f1ddbf);
		box-shadow:
			inset 0 4px 8px rgba(122, 84, 52, 0.12),
			0 3px 0 rgba(96, 62, 30, 0.16);
	}
	.compass-card .sticker-art {
		width: 100%;
	}
	.compass-card.pos-0 {
		left: 50%;
		top: 0.55rem;
		transform: translateX(-50%);
	}
	.compass-card.pos-1 {
		right: 2.2rem;
		bottom: 1.1rem;
	}
	.compass-card.pos-2 {
		left: 2.2rem;
		bottom: 1.1rem;
	}
	.compass-card:hover:not(:disabled) .well {
		border-color: var(--sky);
	}
	.compass-card.aimed:not(.wrong) .well {
		border-color: var(--sky);
		box-shadow:
			0 0 0 4px rgba(90, 169, 230, 0.24),
			inset 0 4px 8px rgba(122, 84, 52, 0.1);
	}
	.compass-card.aimed:not(.wrong) {
		scale: 1.09;
		z-index: 6;
	}
	.compass-card.wrong .well {
		border-color: var(--coral);
		background: radial-gradient(circle at 32% 24%, #fff6f5, #fbdcd9);
		animation: card-shake 0.45s ease;
	}
	.compass-card.locked {
		z-index: 6;
		scale: 1.06;
	}
	.compass-card.locked .well {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.24),
			inset 0 4px 8px rgba(122, 84, 52, 0.1);
		animation: lock-pop 0.38s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.compass-card.dim {
		opacity: 0.45;
		filter: saturate(0.65);
	}
	.compass-card:disabled {
		cursor: default;
	}
	.word-chip {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		border: 2px solid #e3b36a;
		background: #fffdf7;
		color: #4a342e;
		font-size: 0.84rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.16);
		z-index: 8;
		pointer-events: none;
		animation: chip-pop 0.22s cubic-bezier(0.34, 1.5, 0.64, 1) both;
	}
	.compass-card.pos-0 .word-chip {
		top: calc(100% + 0.45rem);
	}
	.compass-card.pos-1 .word-chip,
	.compass-card.pos-2 .word-chip {
		bottom: calc(100% + 0.5rem);
	}

	/* ── C — Flip-reveal dial ────────────────────────────────────────────── */
	.reveal-board {
		position: relative;
		width: min(100%, 23rem);
		aspect-ratio: 1;
		margin: 0.35rem auto 0.35rem;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background:
			radial-gradient(circle at 22% 20%, rgba(255, 255, 255, 0.85) 0 6%, transparent 7%),
			radial-gradient(circle at 78% 24%, rgba(255, 255, 255, 0.7) 0 4%, transparent 5%),
			radial-gradient(circle at 70% 80%, rgba(255, 255, 255, 0.65) 0 5%, transparent 6%),
			radial-gradient(circle at 24% 74%, rgba(255, 255, 255, 0.65) 0 3.5%, transparent 4.5%),
			conic-gradient(from 220deg, #ffe3e3, #fff3df, #dcefff, #efe5ff, #ffe3e3);
		box-shadow:
			inset 0 0 0 8px rgba(255, 253, 247, 0.55),
			inset 0 8px 18px rgba(255, 255, 255, 0.65),
			0 6px 0 rgba(122, 84, 52, 0.14),
			0 12px 22px rgba(122, 84, 52, 0.12);
		transition:
			box-shadow 0.2s ease,
			scale 0.2s ease;
	}
	.reveal-board.solved {
		box-shadow:
			inset 0 0 0 8px rgba(255, 253, 247, 0.55),
			0 0 0 5px rgba(93, 168, 95, 0.24),
			0 6px 0 rgba(122, 84, 52, 0.14),
			0 12px 22px rgba(122, 84, 52, 0.12);
	}
	.reveal-pointer {
		position: absolute;
		inset: 0;
		transform: rotate(var(--reveal-angle));
		transition: transform 0.26s cubic-bezier(0.34, 1.35, 0.64, 1);
		pointer-events: none;
		z-index: 2;
	}
	.reveal-pointer.dragging {
		transition: none;
	}
	.reveal-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 7.4rem;
		height: 7.4rem;
		transform: translate(-50%, -50%);
		padding: 0.35rem;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.92);
		box-shadow:
			0 0 0 3px #fffdf7,
			0 5px 0 rgba(122, 84, 52, 0.14),
			0 10px 16px rgba(122, 84, 52, 0.14);
		z-index: 3;
		pointer-events: none;
		transition:
			box-shadow 0.3s ease,
			scale 0.3s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.reveal-hub.flipped {
		box-shadow:
			0 0 0 4px var(--leaf),
			0 0 0 9px rgba(93, 168, 95, 0.22),
			0 5px 0 rgba(122, 84, 52, 0.14);
		scale: 1.06;
	}
	.flip-card {
		width: 100%;
		height: 100%;
		perspective: 700px;
	}
	.flip-inner {
		position: relative;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.58s cubic-bezier(0.3, 1.15, 0.5, 1);
	}
	.reveal-hub.flipped .flip-inner,
	.reveal-card.flipped .flip-inner {
		transform: rotateY(180deg);
	}
	.flip-face {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
	}
	.flip-face .sticker-art {
		width: 100%;
	}
	.flip-back {
		transform: rotateY(180deg);
	}
	.reveal-ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 10rem;
		height: 10rem;
		margin: -5rem 0 0 -5rem;
		padding: 0;
		border-radius: 50%;
		border: 5px solid var(--coral);
		background: transparent;
		cursor: grab;
		touch-action: none;
		box-shadow:
			0 0 0 3px #fffdf7,
			0 0 0 6px rgba(228, 87, 79, 0.22);
		transition:
			box-shadow 0.15s ease,
			border-color 0.15s ease;
		z-index: 5;
	}
	.reveal-ring:hover {
		box-shadow:
			0 0 0 3px #fffdf7,
			0 0 0 8px rgba(228, 87, 79, 0.3);
	}
	.reveal-ring:active {
		cursor: grabbing;
	}
	.reveal-ring.wrong {
		border-color: var(--coral);
		animation: ring-shake 0.45s ease;
	}
	.reveal-card {
		position: absolute;
		width: 5.7rem;
		height: 5.7rem;
		padding: 0;
		border: none;
		background: transparent;
		border-radius: 50%;
		cursor: pointer;
		z-index: 4;
		transition:
			scale 0.16s cubic-bezier(0.34, 1.4, 0.64, 1),
			opacity 0.25s ease,
			filter 0.25s ease,
			box-shadow 0.16s ease;
	}
	.reveal-card .flip-card,
	.reveal-card .flip-inner {
		width: 100%;
		height: 100%;
	}
	.reveal-card.pos-0 {
		left: 50%;
		top: 0.55rem;
		transform: translateX(-50%);
	}
	.reveal-card.pos-1 {
		right: 2.2rem;
		bottom: 1.1rem;
	}
	.reveal-card.pos-2 {
		left: 2.2rem;
		bottom: 1.1rem;
	}
	.reveal-card:hover:not(:disabled):not(.locked) {
		scale: 1.07;
	}
	.reveal-card.targeted:not(.wrong):not(.locked) {
		scale: 1.11;
		box-shadow: 0 0 0 4px rgba(90, 169, 230, 0.4);
		background: rgba(255, 253, 247, 0.34);
	}
	.reveal-card.wrong {
		border-radius: 1.3rem;
		animation: card-shake 0.45s ease;
		box-shadow: 0 0 0 4px rgba(228, 87, 79, 0.35);
		background: rgba(253, 236, 235, 0.5);
	}
	.reveal-card.locked {
		z-index: 6;
		box-shadow:
			0 0 0 4px var(--leaf),
			0 0 0 9px rgba(93, 168, 95, 0.22);
		animation: lock-pop 0.4s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.reveal-card.dim {
		opacity: 0.34;
		filter: saturate(0.55) blur(0.4px);
		scale: 0.9;
		pointer-events: none;
	}
	.reveal-card:disabled {
		cursor: default;
	}

	/* Sparkles */
	.sparkle-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 9;
	}
	.spark {
		position: absolute;
		left: 50%;
		top: 50%;
		font-style: normal;
		font-size: 1.25rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
		opacity: 0;
		animation: sparkle-burst 0.85s ease-out both;
	}
	.spark:nth-child(3n) {
		color: #f2d24b;
	}
	.spark:nth-child(3n + 1) {
		color: #6aa9e0;
	}
	.spark:nth-child(4n) {
		font-size: 0.95rem;
	}

	.feedback {
		margin: 0.65rem 0 0;
		min-height: 2rem;
		text-align: center;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.35;
		color: var(--ink-soft);
	}
	.feedback.good {
		color: #2f6b33;
	}
	.feedback.retry {
		color: #a0483e;
	}
	.proto-actions {
		margin-top: 0.7rem;
		display: flex;
		justify-content: center;
	}
	.proto-done {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.4rem;
		padding: 2rem 0.5rem;
	}
	.proto-done-mark {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		border-radius: 999px;
		background: var(--leaf);
		color: white;
		font-size: 1.5rem;
		font-weight: 800;
	}
	.proto-done h2 {
		margin: 0.3rem 0 0;
	}
	.proto-done p {
		margin: 0 0 0.4rem;
		max-width: 26rem;
		color: var(--ink-soft);
	}
	.proto-state-card {
		padding: 1.1rem 1.15rem;
	}
	.proto-state-head {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		margin-bottom: 0.5rem;
	}
	.proto-state-head h2 {
		margin: 0;
		font-size: 1rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--ink-soft);
	}
	.proto-state-mechanic {
		font-size: 0.86rem;
		font-weight: 800;
	}
	.proto-state {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}
	.proto-state > div {
		display: grid;
		grid-template-columns: 6.2rem minmax(0, 1fr);
		gap: 0.5rem;
		padding: 0.3rem 0;
		border-bottom: 1px solid var(--line);
	}
	.proto-state dt {
		font-size: 0.74rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		color: var(--ink-soft);
		padding-top: 0.12rem;
	}
	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.proto-reset {
		margin-top: 0.8rem;
		width: 100%;
		font-size: 0.85rem;
		padding: 0.55rem 0.7rem;
	}
	.proto-try {
		margin-top: 1rem;
		padding: 0.85rem 1rem;
		border-radius: 1rem;
		border: 1px dashed var(--line);
		background: rgba(255, 253, 247, 0.7);
		font-size: 0.9rem;
		line-height: 1.45;
		color: var(--ink-soft);
	}
	.proto-try strong {
		color: var(--ink);
	}

	@keyframes card-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -5px 0;
		}
		75% {
			translate: 5px 0;
		}
	}
	@keyframes ring-shake {
		0%,
		100% {
			translate: 0 0;
		}
		25% {
			translate: -4px 0;
		}
		75% {
			translate: 4px 0;
		}
	}
	@keyframes lock-pop {
		0% {
			scale: 1;
		}
		55% {
			scale: 1.12;
		}
		100% {
			scale: 1;
		}
	}
	@keyframes chip-pop {
		0% {
			opacity: 0;
			translate: 0 0.3rem;
			scale: 0.8;
		}
		100% {
			opacity: 1;
			translate: 0 0;
			scale: 1;
		}
	}
	@keyframes sparkle-burst {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		22% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(20deg);
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.05)
				rotate(var(--rot));
		}
	}

	@media (max-width: 760px) {
		.proto-tabs {
			grid-template-columns: 1fr;
		}
		.proto-work {
			grid-template-columns: 1fr;
		}
		.seat-btn {
			width: 4.3rem;
			height: 4.3rem;
			padding: 0.22rem;
		}
		.slot-marker {
			width: 5.4rem;
			height: 5.4rem;
		}
		.turntable-hub {
			width: 5.8rem;
			height: 5.8rem;
			padding: 0.32rem;
		}
		.compass-card,
		.reveal-card {
			width: 4.7rem;
		}
		.reveal-card {
			height: 4.7rem;
		}
		.compass-card.pos-1,
		.reveal-card.pos-1 {
			right: 1.2rem;
		}
		.compass-card.pos-2,
		.reveal-card.pos-2 {
			left: 1.2rem;
		}
		.compass-hub,
		.reveal-hub {
			width: 5.9rem;
			height: 5.9rem;
		}
		.compass-ring,
		.reveal-ring {
			width: 8.4rem;
			height: 8.4rem;
			margin: -4.2rem 0 0 -4.2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.seat-btn.wrong,
		.seat-btn.locked,
		.compass-ring.wrong,
		.compass-card.wrong .well,
		.compass-card.locked .well,
		.word-chip,
		.reveal-ring.wrong,
		.reveal-card.wrong,
		.reveal-card.locked,
		.spark {
			animation: none;
		}
		.turntable-wheel,
		.seat-btn,
		.compass-pointer,
		.compass-ring,
		.compass-card,
		.reveal-pointer,
		.reveal-ring,
		.reveal-card,
		.flip-inner,
		.reveal-hub,
		.reveal-board {
			transition: none;
		}
		.turntable-wheel {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
