<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Opposites redesign, round 1.
	 * Three candidate mechanics, switchable by tabs; pure rules live in
	 * `#lib/opposites-prototype.js`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { OppCard, WayId } from '#lib/opposites.js';
	import { fruitStickerSrc } from '#lib/fruit-stickers.js';
	import StickerFace from '#lib/components/StickerFace.svelte';
	import {
		DEMO_ROUNDS,
		huntScene,
		answerCard,
		cardKey,
		cardLabelKey,
		pickInitial,
		pickCard,
		pickNext,
		pickReset,
		PROTOTYPE_MECHANICS,
		isPrototypeMechanicKey,
		type HuntCell,
		type PickState,
		type PrototypeMechanicKey
	} from '#lib/opposites-prototype.js';

	const TOTAL = DEMO_ROUNDS.length;
	const DRAG_THRESHOLD = 8;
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
	let mechanic = $state<PrototypeMechanicKey>(
		isPrototypeMechanicKey(variant) ? variant : 'A'
	);

	let stateA = $state<PickState>(pickInitial());
	let stateB = $state<PickState>(pickInitial());
	let stateC = $state<PickState>(pickInitial());

	// A — drag & drop into the magic mirror
	let dragA = $state<{ card: OppCard; x: number; y: number } | null>(null);
	let hoverMirror = $state(false);
	let suppressClickUntil = 0;
	let dragCleanup: (() => void) | null = null;

	// C — pointer dial
	let dialAngle = $state(180);
	let dialTargetId = $state<string | null>(null);
	let dialDragging = $state(false);
	let dialTimer: ReturnType<typeof setTimeout> | null = null;
	let dialCleanup: (() => void) | null = null;

	let alive = true;
	const flying: HTMLElement[] = [];

	const active = $derived(
		PROTOTYPE_MECHANICS.find((item) => item.key === mechanic) ?? PROTOTYPE_MECHANICS[0]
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

	// ── A — Magic mirror ────────────────────────────────────────────────────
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

	// ── B — Sticker hunt ────────────────────────────────────────────────────
	const roundB = $derived(DEMO_ROUNDS[stateB.roundIndex] ?? null);
	const answerB = $derived(roundB ? answerCard(roundB) : null);
	const sceneB = $derived(roundB ? huntScene(stateB.roundIndex, roundB) : null);
	const promptWordB = $derived(roundB ? cardLabel(roundB.prompt) : '');
	const feedbackB = $derived(
		stateB.finished
			? ''
			: stateB.solved
				? m.correctTap()
				: stateB.wrongKey !== null
					? m.tryAgain()
					: ''
	);

	// ── C — Opposite dial ───────────────────────────────────────────────────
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
	const dialTargetLabel = $derived.by(() => {
		if (!roundC || !dialTargetId) return '—';
		const card = roundC.options.find((entry) => entry.id === dialTargetId);
		return card ? cardLabel(card) : '—';
	});

	function prefersReducedMotion(): boolean {
		return (
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function wayTurn(way: WayId): string {
		if (way === 'down') return 'rotate(180 32 32)';
		if (way === 'side') return 'rotate(90 32 32)';
		if (way === 'left') return 'rotate(-90 32 32)';
		return '';
	}

	/** Fly a clone of the source sticker tile to the target element. */
	function flyTile(
		source: Element | null,
		fromRect: DOMRect | null,
		target: Element | null,
		duration = 360
	): void {
		if (typeof document === 'undefined' || prefersReducedMotion()) return;
		const targetRect = target?.getBoundingClientRect() ?? null;
		const rect = fromRect ?? source?.getBoundingClientRect() ?? null;
		const tile = source?.querySelector('.art-tile') ?? null;
		if (!rect || !targetRect || !tile) return;
		const clone = tile.cloneNode(true) as HTMLElement;
		const startSize = Math.max(30, Math.min(rect.width, rect.height) * 0.82);
		const endSize = Math.max(26, Math.min(targetRect.width, targetRect.height) * 0.78);
		Object.assign(clone.style, {
			position: 'fixed',
			left: `${rect.left + (rect.width - startSize) / 2}px`,
			top: `${rect.top + (rect.height - startSize) / 2}px`,
			width: `${startSize}px`,
			height: `${startSize}px`,
			aspectRatio: 'auto',
			margin: '0',
			zIndex: '1000',
			pointerEvents: 'none',
			transformOrigin: 'center center',
			willChange: 'transform'
		});
		document.body.appendChild(clone);
		flying.push(clone);
		const dx = targetRect.left + targetRect.width / 2 - (rect.left + rect.width / 2);
		const dy = targetRect.top + targetRect.height / 2 - (rect.top + rect.height / 2);
		const scale = endSize / startSize;
		const midX = dx * 0.55;
		const midY = dy * 0.55 - Math.max(28, Math.min(60, Math.abs(dy) * 0.2));
		const animation = clone.animate(
			[
				{ transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
				{
					transform: `translate(${midX}px, ${midY}px) scale(${(1 + scale) / 2}) rotate(10deg)`,
					opacity: 1,
					offset: 0.55
				},
				{ transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)`, opacity: 1 }
			],
			{ duration, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', fill: 'forwards' }
		);
		const cleanup = () => {
			clone.remove();
			const index = flying.indexOf(clone);
			if (index >= 0) flying.splice(index, 1);
		};
		animation.addEventListener('finish', cleanup);
		animation.addEventListener('cancel', cleanup);
	}

	// ── A handlers ──────────────────────────────────────────────────────────
	function chooseA(card: OppCard, source: Element | null = null, fromRect: DOMRect | null = null): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		const correct = card.id === roundA.answerId;
		if (correct) {
			const slot =
				typeof document !== 'undefined' ? document.querySelector('[data-mirror-slot]') : null;
			flyTile(source, fromRect, slot, 360);
		}
		stateA = pickCard(stateA, roundA, card);
	}

	function tapCandidateA(card: OppCard, event: MouseEvent): void {
		if (Date.now() < suppressClickUntil) return;
		const source = event.currentTarget as HTMLElement | null;
		chooseA(card, source);
	}

	function cancelDragA(): void {
		if (dragCleanup) {
			dragCleanup();
			dragCleanup = null;
		}
		dragA = null;
		hoverMirror = false;
	}

	function beginDragA(event: PointerEvent, card: OppCard): void {
		if (!roundA || stateA.solved || stateA.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (dragCleanup) cancelDragA();
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		let moved = false;

		const overMirror = (x: number, y: number): boolean => {
			if (typeof document === 'undefined') return false;
			const slot = document.querySelector('[data-mirror-slot]');
			if (!slot) return false;
			const rect = slot.getBoundingClientRect();
			return (
				x >= rect.left - 18 && x <= rect.right + 18 && y >= rect.top - 18 && y <= rect.bottom + 18
			);
		};

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			dragCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				if (stateA.wrongKey !== null) stateA = { ...stateA, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			dragA = { card, x: ev.clientX, y: ev.clientY };
			hoverMirror = overMirror(ev.clientX, ev.clientY);
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			if (!moved) return;
			const hit = overMirror(ev.clientX, ev.clientY);
			dragA = null;
			hoverMirror = false;
			suppressClickUntil = Date.now() + 350;
			if (hit) {
				const source = document.querySelector(`[data-candidate="${card.id}"]`);
				const rect = new DOMRect(ev.clientX - 28, ev.clientY - 28, 56, 56);
				chooseA(card, source, rect);
			}
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			dragA = null;
			hoverMirror = false;
		};

		dragCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextA(): void {
		if (!stateA.solved) return;
		stateA = pickNext(stateA, TOTAL);
	}

	function resetA(): void {
		cancelDragA();
		stateA = pickReset();
	}

	// ── B handlers ──────────────────────────────────────────────────────────
	function tapCellB(cell: HuntCell): void {
		if (!roundB || stateB.solved || stateB.finished) return;
		const correct = cell.card.id === roundB.answerId;
		if (correct) {
			const source = document.querySelector(`[data-cell-id="${cell.card.id}"]`);
			const partner = document.querySelector('[data-easel-partner]');
			flyTile(source, null, partner, 380);
		}
		stateB = pickCard(stateB, roundB, cell.card);
	}

	function nextB(): void {
		if (!stateB.solved) return;
		stateB = pickNext(stateB, TOTAL);
	}

	function resetB(): void {
		stateB = pickReset();
	}

	// ── C handlers ──────────────────────────────────────────────────────────
	function clearDialTimer(): void {
		if (dialTimer) {
			clearTimeout(dialTimer);
			dialTimer = null;
		}
	}

	function resetDialTransient(): void {
		clearDialTimer();
		if (dialCleanup) {
			dialCleanup();
			dialCleanup = null;
		}
		dialDragging = false;
		dialAngle = 180;
		dialTargetId = null;
	}

	function dialGeometry(): { cx: number; cy: number; cards: { card: OppCard; angle: number }[] } | null {
		if (typeof document === 'undefined' || !roundC) return null;
		const board = document.querySelector('[data-dial-board]');
		if (!board) return null;
		const rect = board.getBoundingClientRect();
		const cx = rect.left + rect.width / 2;
		const cy = rect.top + rect.height / 2;
		const cards = roundC.options.map((card) => {
			const el = board.querySelector(`[data-dial-card="${card.id}"]`);
			const r = el?.getBoundingClientRect();
			const px = r ? r.left + r.width / 2 : cx;
			const py = r ? r.top + r.height / 2 : cy;
			const angle = (Math.atan2(px - cx, -(py - cy)) * 180) / Math.PI;
			return { card, angle: ((angle % 360) + 360) % 360 };
		});
		return { cx, cy, cards };
	}

	function chooseC(card: OppCard, angle: number): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		clearDialTimer();
		const correct = card.id === roundC.answerId;
		dialAngle = angle;
		dialTargetId = card.id;
		stateC = pickCard(stateC, roundC, card);
		if (!correct) {
			dialTimer = setTimeout(() => {
				dialTimer = null;
				if (!alive) return;
				if (!stateC.solved) {
					dialAngle = 180;
					dialTargetId = null;
				}
			}, 560);
		}
	}

	function tapDialCard(card: OppCard, event: MouseEvent): void {
		void event;
		if (!roundC || stateC.solved || stateC.finished) return;
		if (stateC.wrongKey !== null) stateC = { ...stateC, wrongKey: null };
		const geo = dialGeometry();
		const angle = geo?.cards.find((entry) => entry.card.id === card.id)?.angle ?? 180;
		chooseC(card, angle);
	}

	function beginDialDrag(event: PointerEvent): void {
		if (!roundC || stateC.solved || stateC.finished) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (dialCleanup) resetDialTransient();
		const geo = dialGeometry();
		if (!geo) return;
		clearDialTimer();
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		let moved = false;

		const nearestFor = (angle: number) => {
			let best = geo.cards[0];
			let bestDist = 999;
			for (const entry of geo.cards) {
				const raw = Math.abs(entry.angle - angle);
				const dist = Math.min(raw, 360 - raw);
				if (dist < bestDist) {
					bestDist = dist;
					best = entry;
				}
			}
			return best;
		};

		const angleAt = (x: number, y: number): number => {
			const raw = (Math.atan2(x - geo.cx, -(y - geo.cy)) * 180) / Math.PI;
			return ((raw % 360) + 360) % 360;
		};

		const finish = () => {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			window.removeEventListener('pointercancel', onCancel);
			dialCleanup = null;
		};

		const onMove = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			if (!moved) {
				if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < DRAG_THRESHOLD) return;
				moved = true;
				dialDragging = true;
				if (stateC.wrongKey !== null) stateC = { ...stateC, wrongKey: null };
			}
			if (ev.cancelable) ev.preventDefault();
			const near = nearestFor(angleAt(ev.clientX, ev.clientY));
			dialAngle = near.angle;
			dialTargetId = near.card.id;
		};

		const onUp = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			dialDragging = false;
			if (!moved) return;
			const near = nearestFor(angleAt(ev.clientX, ev.clientY));
			chooseC(near.card, near.angle);
		};

		const onCancel = (ev: PointerEvent) => {
			if (ev.pointerId !== pointerId) return;
			finish();
			dialDragging = false;
			if (!stateC.solved) {
				dialAngle = 180;
				dialTargetId = null;
			}
		};

		dialCleanup = finish;
		window.addEventListener('pointermove', onMove, { passive: false });
		window.addEventListener('pointerup', onUp);
		window.addEventListener('pointercancel', onCancel);
	}

	function nextC(): void {
		if (!stateC.solved) return;
		resetDialTransient();
		stateC = pickNext(stateC, TOTAL);
	}

	function resetC(): void {
		resetDialTransient();
		stateC = pickReset();
	}

	onDestroy(() => {
		alive = false;
		cancelDragA();
		resetDialTransient();
		for (const el of flying.splice(0)) el.remove();
	});
</script>

{#snippet cardArt(card: OppCard)}
	<div class="art-tile">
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
		{:else if card.kind === 'sky'}
			<svg class="sky-svg" viewBox="0 0 64 64" aria-hidden="true">
				{#if card.sky === 'sun'}
					<g stroke="#f5a623" stroke-width="3.6" stroke-linecap="round">
						<path d="M32 6 V13" />
						<path d="M32 51 V58" />
						<path d="M6 32 H13" />
						<path d="M51 32 H58" />
						<path d="M13.6 13.6 L18.6 18.6" />
						<path d="M45.4 45.4 L50.4 50.4" />
						<path d="M50.4 13.6 L45.4 18.6" />
						<path d="M18.6 45.4 L13.6 50.4" />
					</g>
					<circle cx="32" cy="32" r="14" fill="#f5a623" stroke="#e08a12" stroke-width="2" />
					<circle cx="27" cy="27" r="4.2" fill="#ffd27a" opacity="0.7" />
				{:else if card.sky === 'moon'}
					<path
						d="M44 11 C29 14 22 26 24 38 C26 48 35 55 46 53 C37 49 32 41 33 31 C34 23 38 16 44 11 Z"
						fill="#f2c230"
						stroke="#d9a51f"
						stroke-width="2.2"
						stroke-linejoin="round"
					/>
					<circle cx="40" cy="24" r="2.1" fill="#ffe9a6" opacity="0.85" />
					<circle cx="35" cy="40" r="1.6" fill="#e3b325" opacity="0.7" />
				{:else if card.sky === 'cloud'}
					<path
						d="M18 45 H46 A9 9 0 0 0 46 27 A12 12 0 0 0 23 25 A10 10 0 0 0 18 45 Z"
						fill="#f4fbff"
						stroke="#a9c9e4"
						stroke-width="2.4"
						stroke-linejoin="round"
					/>
					<path d="M24 38 Q32 42 40 38" fill="none" stroke="#d6e8f5" stroke-width="2" stroke-linecap="round" />
				{:else if card.sky === 'star'}
					<polygon
						points="32,8 38,24 55,25 42,36 46,53 32,44 18,53 22,36 9,25 26,24"
						fill="#f5a623"
						stroke="#d98a1f"
						stroke-width="2.4"
						stroke-linejoin="round"
					/>
					<circle cx="28" cy="28" r="2.4" fill="#ffe0a1" opacity="0.8" />
				{:else}
					<g fill="none" stroke-linecap="round" stroke-width="4.2">
						<path d="M8 46 A24 24 0 0 1 56 46" stroke="#e4574f" />
						<path d="M14.5 46 A17.5 17.5 0 0 1 49.5 46" stroke="#f5a623" />
						<path d="M21 46 A11 11 0 0 1 43 46" stroke="#5aa9e6" />
					</g>
					<circle cx="9" cy="47" r="3.5" fill="#f4fbff" stroke="#a9c9e4" stroke-width="1.8" />
					<circle cx="55" cy="47" r="3.5" fill="#f4fbff" stroke="#a9c9e4" stroke-width="1.8" />
				{/if}
			</svg>
		{:else}
			<svg class="way-svg" viewBox="0 0 64 64" aria-hidden="true">
				<g transform={wayTurn(card.way)}>
					<path
						d="M32 7 L53 30 H42 V56 H22 V30 H11 Z"
						fill="#5aa9e6"
						stroke="#3a7fbd"
						stroke-width="2.6"
						stroke-linejoin="round"
					/>
					<path d="M28 30 V50" stroke="#9fd0f5" stroke-width="3" stroke-linecap="round" opacity="0.85" />
				</g>
			</svg>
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
	<title>Lumi — Opposites redesign prototype</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.opp_name()}</a>

<section class="proto-banner">
	<span class="proto-badge">Prototype · round 1 · not shipped</span>
	<h1>3 redesign mechanics for Opposites</h1>
	<p>
		The current game shows one picture (happy bunny, big apple, sun, up arrow) and three answer
		cards; the child taps the card that shows its opposite. These three mechanics keep the title
		and learning goal — see one picture, find its opposite — across the same four kinds
		(feelings, size, sky, way), but change how the child finds and shows the opposite. Play all
		three (4 demo pairs each, one per kind), then choose one.
	</p>
</section>

<div class="proto-tabs" role="tablist" aria-label="Redesign mechanics">
	{#each PROTOTYPE_MECHANICS as item (item.key)}
		<button
			class="proto-tab"
			class:active={mechanic === item.key}
			type="button"
			role="tab"
			aria-selected={mechanic === item.key}
			onclick={() => (mechanic = item.key)}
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
		{#if mechanic === 'A'}
			{#if stateA.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All opposite pairs matched!</h2>
					<p>You found every opposite across all {TOTAL} demo pairs.</p>
					<button class="btn" type="button" onclick={resetA}>Play again</button>
				</div>
			{:else if roundA}
				<p class="proto-kicker">Pair {stateA.roundIndex + 1} of {TOTAL}</p>
				<h2 class="proto-title">{m.opp_prompt()}</h2>
				<p class="proto-sub">
					Drag a sticker into the magic mirror — or just tap it — to show the opposite.
				</p>

				<div class="mirror-stage" class:solved={stateA.solved}>
					<div class="mirror-frame prompt-frame">
						{@render cardArt(roundA.prompt)}
					</div>
					<span class="mirror-link" aria-hidden="true">⇄</span>
					<div
						class="mirror-frame glass-frame"
						class:filled={stateA.solved}
						class:drag-over={hoverMirror && dragA !== null}
						class:wrong={stateA.wrongKey !== null && !stateA.solved}
						data-mirror-slot
					>
						{#if stateA.solved && answerA}
							<div class="mirror-answer">{@render cardArt(answerA)}</div>
							{@render sparkles()}
						{:else}
							<span class="mirror-q" aria-hidden="true">?</span>
							<span class="mirror-shine" aria-hidden="true"></span>
						{/if}
					</div>
				</div>

				<div class="tray-panel">
					<span class="zone-label">Sticker tray</span>
					<div class="tray-row" class:solved={stateA.solved}>
						{#each roundA.options as card (card.id)}
							<button
								class="pick-card"
								class:wrong={stateA.wrongKey === cardKey(card)}
								class:chosen={stateA.solved && card.id === roundA.answerId}
								type="button"
								data-candidate={card.id}
								disabled={stateA.solved}
								onpointerdown={(event) => beginDragA(event, card)}
								onclick={(event) => tapCandidateA(card, event)}
								aria-label={cardLabel(card)}
							>
								{@render cardArt(card)}
							</button>
						{/each}
					</div>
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
		{:else if mechanic === 'B'}
			{#if stateB.finished}
				<div class="proto-done">
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>All opposite pairs found!</h2>
					<p>You spotted every opposite in the classroom scene across all {TOTAL} demo pairs.</p>
					<button class="btn" type="button" onclick={resetB}>Play again</button>
				</div>
			{:else if roundB && sceneB}
				<p class="proto-kicker">Pair {stateB.roundIndex + 1} of {TOTAL}</p>
				<h2 class="proto-title">{m.opp_prompt()}</h2>
				<p class="proto-sub">
					Find the sticker that shows the opposite of {promptWordB} in the classroom scene.
				</p>

				<div class="easel-card" class:solved={stateB.solved}>
					<div class="easel-pair">
						<div class="easel-slot">
							<div class="easel-art">{@render cardArt(roundB.prompt)}</div>
							<span class="easel-word">{promptWordB}</span>
						</div>
						<span class="easel-plus" aria-hidden="true">+</span>
						<div class="easel-partner" class:filled={stateB.solved} data-easel-partner>
							{#if stateB.solved && answerB}
								<div class="partner-answer">{@render cardArt(answerB)}</div>
								{@render sparkles()}
							{:else}
								<span class="easel-q" aria-hidden="true">?</span>
							{/if}
						</div>
					</div>
				</div>

				<div class="hunt-scene" class:found={stateB.solved}>
					{#each sceneB.cells as cell (cell.card.id)}
						<button
							class="hunt-sticker"
							class:wrong={stateB.wrongKey === cardKey(cell.card)}
							class:dim={stateB.solved && !cell.answer}
							class:removed={stateB.solved && cell.answer}
							style={`left: ${cell.x}%; top: ${cell.y}%; --tilt: ${cell.tilt}deg;`}
							type="button"
							data-cell-id={cell.card.id}
							disabled={stateB.solved}
							onclick={() => tapCellB(cell)}
							aria-label={cardLabel(cell.card)}
						>
							{@render cardArt(cell.card)}
						</button>
					{/each}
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
				<h2>Dial solved!</h2>
				<p>You aimed the pointer at every opposite across all {TOTAL} demo pairs.</p>
				<button class="btn" type="button" onclick={resetC}>Play again</button>
			</div>
		{:else if roundC}
			<p class="proto-kicker">Pair {stateC.roundIndex + 1} of {TOTAL}</p>
			<h2 class="proto-title">{m.opp_prompt()}</h2>
			<p class="proto-sub">
				Drag the honey ring around the prompt — or tap a sticker — to aim the pointer at the opposite.
			</p>

			<div class="dial-board" class:solved={stateC.solved} data-dial-board>
				<span class="dial-rim" aria-hidden="true"></span>
				<div
					class="dial-pointer"
					class:dragging={dialDragging}
					style={`--dial-angle: ${dialAngle}deg;`}
					aria-hidden="true"
				>
					<span class="pointer-arm"></span>
					<span class="pointer-head"></span>
				</div>
				<div class="dial-hub" aria-hidden="true">
					{@render cardArt(roundC.prompt)}
				</div>
				<button
					class="dial-ring"
					class:wrong={stateC.wrongKey !== null && !stateC.solved}
					type="button"
					aria-label="Drag the pointer ring to aim at a sticker"
					onpointerdown={beginDialDrag}
					onclick={(event) => event.preventDefault()}
				></button>
				{#each roundC.options as card, index (card.id)}
					<button
						class={`dial-card pos-${index}`}
						class:targeted={dialTargetId === card.id && !stateC.solved}
						class:locked={stateC.solved && card.id === roundC.answerId}
						class:wrong={stateC.wrongKey === cardKey(card)}
						type="button"
						data-dial-card={card.id}
						disabled={stateC.solved}
						onclick={(event) => tapDialCard(card, event)}
						aria-label={cardLabel(card)}
					>
						{@render cardArt(card)}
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

		{#if mechanic === 'A'}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateA.finished ? 'done' : `${stateA.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundA ? cardLabel(roundA.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerA ? cardLabel(answerA) : '—'}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateA.wrongKey)}</dd></div>
				<div><dt>Mirrored</dt><dd>{stateA.solved && answerA ? cardLabel(answerA) : '—'}</dd></div>
				<div><dt>Result</dt><dd>{stateA.finished ? 'finished' : stateA.solved ? 'matched' : stateA.wrongKey !== null ? 'try again' : dragA ? 'dragging' : 'choose a sticker'}</dd></div>
			</dl>
		{:else if mechanic === 'B'}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateB.finished ? 'done' : `${stateB.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundB ? cardLabel(roundB.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerB ? cardLabel(answerB) : '—'}</dd></div>
				<div><dt>Scene stickers</dt><dd>{sceneB ? sceneB.cells.length : '—'}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateB.wrongKey)}</dd></div>
				<div><dt>Result</dt><dd>{stateB.finished ? 'finished' : stateB.solved ? 'found' : stateB.wrongKey !== null ? 'try again' : 'search the scene'}</dd></div>
			</dl>
		{:else}
			<dl class="proto-state">
				<div><dt>Pair</dt><dd>{stateC.finished ? 'done' : `${stateC.roundIndex + 1} of ${TOTAL}`}</dd></div>
				<div><dt>Prompt</dt><dd>{roundC ? cardLabel(roundC.prompt) : '—'}</dd></div>
				<div><dt>Answer</dt><dd>{answerC ? cardLabel(answerC) : '—'}</dd></div>
				<div><dt>Aimed at</dt><dd>{dialTargetLabel}</dd></div>
				<div><dt>Wrong pick</dt><dd>{keyLabel(stateC.wrongKey)}</dd></div>
				<div><dt>Result</dt><dd>{stateC.finished ? 'finished' : stateC.solved ? 'locked' : dialDragging ? 'aiming' : stateC.wrongKey !== null ? 'try again' : 'drag or tap'}</dd></div>
			</dl>
		{/if}

		<button
			class="btn secondary proto-reset"
			type="button"
			onclick={() => {
				if (mechanic === 'A') resetA();
				else if (mechanic === 'B') resetB();
				else resetC();
			}}
		>
			Reset this mechanic
		</button>
	</aside>
</div>

<div class="proto-try">
	<strong>What to try:</strong>
	{active.tryThis}
</div>

{#if dragA}
	<div
		class="drag-ghost-card"
		aria-hidden="true"
		style={`left: ${dragA.x}px; top: ${dragA.y}px;`}
	>
		{@render cardArt(dragA.card)}
	</div>
{/if}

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
	.zone-label {
		display: block;
		margin-bottom: 0.35rem;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	/* Shared sticker tile */
	.art-tile {
		width: 100%;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		overflow: hidden;
		border-radius: 1rem;
		background: radial-gradient(circle at 30% 20%, #fffdf8, #fbf1e0);
		box-shadow:
			inset 0 0 0 2px #fff,
			0 2px 6px rgba(122, 84, 52, 0.12);
	}
	.face-wrap {
		width: 78%;
	}
	.face-wrap :global(.sticker-face) {
		width: 100%;
	}
	.fruit-sticker {
		display: block;
		height: auto;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		-webkit-user-drag: none;
		filter: drop-shadow(0 3px 4px rgba(122, 84, 52, 0.18));
	}
	.fruit-sticker.big {
		width: 94%;
	}
	.fruit-sticker.mid {
		width: 66%;
	}
	.fruit-sticker.small {
		width: 40%;
	}
	.sky-svg,
	.way-svg {
		display: block;
		width: 82%;
		height: auto;
		overflow: visible;
		filter: drop-shadow(0 2px 2px rgba(122, 84, 52, 0.16));
	}

	/* A — Magic mirror */
	.mirror-stage {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		margin: 0.5rem 0 0.95rem;
	}
	.mirror-frame {
		position: relative;
		width: 8.6rem;
		padding: 0.6rem;
		border-radius: 1.5rem;
		background: linear-gradient(180deg, #d9aa72, #b07a44);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.35),
			0 5px 0 rgba(96, 62, 30, 0.22);
	}
	.mirror-frame .art-tile {
		border-radius: 1rem;
	}
	.prompt-frame {
		transform: rotate(-2deg);
	}
	.mirror-link {
		display: inline-grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 999px;
		border: 3px solid #fffdf7;
		background: var(--honey);
		color: #4a342e;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 3px 0 rgba(122, 84, 52, 0.2);
		transition:
			background 0.2s ease,
			color 0.2s ease,
			transform 0.2s ease;
	}
	.mirror-stage.solved .mirror-link {
		background: var(--leaf);
		color: #fff;
		transform: scale(1.08) rotate(180deg);
	}
	.glass-frame {
		display: grid;
		place-items: center;
		min-height: 7.4rem;
		border: 3px solid #fffdf7;
		background:
			linear-gradient(135deg, rgba(255, 255, 255, 0.75) 0 18%, transparent 19% 46%, rgba(255, 255, 255, 0.45) 47% 55%, transparent 56%),
			linear-gradient(180deg, #e3eefb, #c9d8f4);
		box-shadow:
			inset 0 3px 8px rgba(255, 255, 255, 0.7),
			0 5px 0 rgba(96, 62, 30, 0.22);
		transition:
			border-color 0.15s ease,
			box-shadow 0.15s ease,
			transform 0.15s ease;
	}
	.glass-frame.filled {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.22),
			0 5px 0 rgba(96, 62, 30, 0.22);
	}
	.glass-frame.drag-over {
		transform: scale(1.05) rotate(2deg);
		border-color: var(--sky);
		box-shadow:
			0 0 0 5px rgba(90, 169, 230, 0.28),
			0 5px 0 rgba(96, 62, 30, 0.22);
	}
	.glass-frame.wrong {
		border-color: var(--coral);
		animation: card-shake 0.45s ease;
	}
	.mirror-q {
		display: grid;
		place-items: center;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 999px;
		border: 3px dashed var(--sky);
		background: rgba(255, 253, 247, 0.75);
		color: var(--sky);
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
	}
	.mirror-shine {
		position: absolute;
		top: 0.9rem;
		right: 1.3rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		box-shadow:
			-1rem 0.5rem 0 -0.15rem rgba(255, 255, 255, 0.7),
			0.2rem 1.6rem 0 -0.2rem rgba(255, 255, 255, 0.6);
	}
	.mirror-answer {
		width: 100%;
		animation: mirror-arrive 0.4s cubic-bezier(0.34, 1.45, 0.64, 1) both;
	}
	.tray-panel {
		padding: 0.65rem 0.8rem 0.75rem;
		border-radius: 1.1rem;
		border: 3px solid #d9b98a;
		background:
			repeating-linear-gradient(90deg, rgba(154, 106, 52, 0.05) 0 2px, transparent 2px 16px),
			linear-gradient(180deg, #f8e7c9, #f0d8b1);
		box-shadow:
			inset 0 3px 0 rgba(255, 255, 255, 0.55),
			0 4px 0 rgba(122, 84, 52, 0.12);
	}
	.tray-row {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		flex-wrap: wrap;
	}
	.pick-card {
		width: 6rem;
		padding: 0.35rem;
		border: 3px solid var(--line);
		border-radius: 1.25rem;
		background: var(--card);
		cursor: grab;
		touch-action: none;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.12);
		transition:
			transform 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease,
			opacity 0.15s ease;
	}
	.pick-card .art-tile {
		border-radius: 0.95rem;
	}
	.pick-card:hover:not(:disabled) {
		transform: translateY(-3px);
		border-color: var(--sky);
	}
	.pick-card.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: card-shake 0.45s ease;
	}
	.pick-card.chosen {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 4px rgba(93, 168, 95, 0.22),
			0 4px 0 rgba(122, 84, 52, 0.12);
	}
	.pick-card:disabled {
		cursor: default;
	}
	.tray-row.solved .pick-card:not(.chosen) {
		opacity: 0.55;
	}
	.drag-ghost-card {
		position: fixed;
		z-index: 2000;
		width: 4.6rem;
		padding: 0.25rem;
		border-radius: 1.15rem;
		background: var(--card);
		border: 3px solid var(--sky);
		pointer-events: none;
		transform: translate(-50%, -58%) scale(1.08) rotate(-5deg);
		box-shadow: 0 8px 14px rgba(70, 50, 30, 0.28);
	}
	.drag-ghost-card .art-tile {
		border-radius: 0.85rem;
	}

	/* B — Sticker hunt */
	.easel-card {
		margin: 0.35rem auto 0.75rem;
		max-width: 26rem;
		padding: 0.75rem 1rem 0.85rem;
		border-radius: 1.2rem;
		border: 3px dashed #e7d3b8;
		background: #fff7ec;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.1);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.easel-card.solved {
		border-style: solid;
		border-color: var(--leaf);
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.16),
			0 4px 0 rgba(122, 84, 52, 0.1);
	}
	.easel-pair {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.9rem;
	}
	.easel-slot {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
	}
	.easel-art {
		width: 5.6rem;
	}
	.easel-word {
		font-size: 0.92rem;
		font-weight: 800;
		color: var(--ink);
	}
	.easel-plus {
		font-size: 1.7rem;
		font-weight: 800;
		color: var(--ink-soft);
		line-height: 1;
	}
	.easel-partner {
		position: relative;
		width: 5.9rem;
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 1.15rem;
		border: 3px dashed var(--sky);
		background: rgba(255, 253, 247, 0.8);
		transition:
			border-color 0.2s ease,
			background 0.2s ease;
	}
	.easel-partner.filled {
		border-style: solid;
		border-color: var(--leaf);
		background: #f3fbef;
	}
	.easel-q {
		font-size: 2rem;
		font-weight: 800;
		color: var(--sky);
		line-height: 1;
	}
	.partner-answer {
		width: 100%;
		animation: partner-pop 0.42s cubic-bezier(0.34, 1.45, 0.64, 1) both;
	}
	.hunt-scene {
		position: relative;
		height: 20rem;
		margin-top: 0.15rem;
		border-radius: 1.25rem;
		border: 3px solid var(--line);
		overflow: hidden;
		background:
			linear-gradient(90deg, transparent 0 12%, rgba(255, 255, 255, 0.75) 12% 27%, transparent 27%),
			linear-gradient(180deg, transparent 0 12%, rgba(165, 209, 240, 0.55) 12% 32%, transparent 32%),
			radial-gradient(ellipse at 80% 82%, rgba(245, 166, 35, 0.18) 0 19%, transparent 20%),
			repeating-linear-gradient(90deg, rgba(154, 106, 52, 0.07) 0 2px, transparent 2px 34px),
			linear-gradient(180deg, #fdf0cf 0 62%, #e8c491 62% 100%);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.hunt-scene.found {
		border-color: var(--leaf);
		box-shadow: 0 0 0 5px rgba(93, 168, 95, 0.16);
	}
	.hunt-sticker {
		position: absolute;
		width: 4.7rem;
		padding: 0.25rem;
		border: 3px solid #fffdf7;
		border-radius: 1.15rem;
		background: var(--card);
		cursor: pointer;
		box-shadow:
			0 0 0 2px #ead9bd,
			0 5px 0 rgba(122, 84, 52, 0.16),
			0 8px 14px rgba(122, 84, 52, 0.12);
		transform: translate(-50%, -50%) rotate(var(--tilt, 0deg));
		transition:
			opacity 0.18s ease,
			filter 0.18s ease;
	}
	.hunt-sticker .art-tile {
		border-radius: 0.85rem;
	}
	.hunt-sticker:hover:not(:disabled) {
		z-index: 3;
		box-shadow:
			0 0 0 3px var(--sky),
			0 5px 0 rgba(90, 169, 230, 0.3);
	}
	.hunt-sticker:disabled {
		cursor: default;
	}
	.hunt-sticker.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: sticker-shake 0.45s ease;
		z-index: 2;
	}
	.hunt-sticker.dim {
		opacity: 0.35;
		filter: saturate(0.6);
	}
	.hunt-sticker.removed {
		opacity: 0;
		pointer-events: none;
	}

	/* C — Opposite dial */
	.dial-board {
		position: relative;
		width: min(100%, 23rem);
		aspect-ratio: 1;
		margin: 0.35rem auto 0.35rem;
		border-radius: 50%;
		border: 3px solid #e2c69f;
		background:
			radial-gradient(circle at 35% 25%, rgba(255, 250, 240, 0.9) 0 30%, transparent 31%),
			repeating-conic-gradient(from 0deg, rgba(217, 185, 138, 0.16) 0 15deg, transparent 15deg 30deg),
			linear-gradient(180deg, #fdf3df, #f6e3c3);
		box-shadow:
			inset 0 5px 12px rgba(255, 255, 255, 0.6),
			0 6px 0 rgba(122, 84, 52, 0.12);
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease;
	}
	.dial-board.solved {
		border-color: #7dbb7f;
		box-shadow:
			0 0 0 5px rgba(93, 168, 95, 0.18),
			0 6px 0 rgba(122, 84, 52, 0.12);
	}
	.dial-rim {
		position: absolute;
		inset: 0.4rem;
		border-radius: 50%;
		border: 2px dashed #e2c69f;
		pointer-events: none;
		z-index: 1;
	}
	.dial-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 6.8rem;
		transform: translate(-50%, -50%);
		padding: 0.35rem;
		border-radius: 1.5rem;
		border: 3px solid #e2c69f;
		background: var(--card);
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.14);
		z-index: 3;
	}
	.dial-hub .art-tile {
		border-radius: 1.05rem;
	}
	.dial-pointer {
		position: absolute;
		inset: 0;
		transform: rotate(var(--dial-angle));
		transition: transform 0.24s cubic-bezier(0.34, 1.35, 0.64, 1);
		pointer-events: none;
		z-index: 2;
	}
	.dial-pointer.dragging {
		transition: none;
	}
	.pointer-arm {
		position: absolute;
		left: 50%;
		top: calc(50% - 4.1rem);
		width: 0.5rem;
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
	.dial-ring {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 9.6rem;
		height: 9.6rem;
		margin: -4.8rem 0 0 -4.8rem;
		padding: 0;
		border-radius: 50%;
		border: 4px solid var(--honey);
		background: transparent;
		cursor: grab;
		touch-action: none;
		box-shadow: 0 0 0 4px rgba(245, 166, 35, 0.16);
		transition:
			box-shadow 0.15s ease,
			border-color 0.15s ease;
		z-index: 5;
	}
	.dial-ring:hover {
		box-shadow: 0 0 0 6px rgba(245, 166, 35, 0.24);
	}
	.dial-ring:active {
		cursor: grabbing;
	}
	.dial-ring.wrong {
		border-color: var(--coral);
		box-shadow: 0 0 0 4px rgba(228, 87, 79, 0.2);
		animation: ring-shake 0.45s ease;
	}
	.dial-card {
		position: absolute;
		width: 5.5rem;
		padding: 0.3rem;
		border: 3px solid var(--line);
		border-radius: 1.2rem;
		background: var(--card);
		cursor: pointer;
		box-shadow: 0 4px 0 rgba(122, 84, 52, 0.13);
		transition:
			border-color 0.14s ease,
			box-shadow 0.14s ease,
			opacity 0.15s ease;
		z-index: 4;
	}
	.dial-card .art-tile {
		border-radius: 0.9rem;
	}
	.dial-card.pos-0 {
		left: 50%;
		top: 0.55rem;
		transform: translateX(-50%);
	}
	.dial-card.pos-1 {
		right: 2.2rem;
		bottom: 1.1rem;
	}
	.dial-card.pos-2 {
		left: 2.2rem;
		bottom: 1.1rem;
	}
	.dial-card:hover:not(:disabled) {
		border-color: var(--sky);
	}
	.dial-card.targeted:not(.wrong) {
		border-color: var(--sky);
		box-shadow:
			0 0 0 4px rgba(90, 169, 230, 0.22),
			0 4px 0 rgba(122, 84, 52, 0.13);
	}
	.dial-card.wrong {
		border-color: var(--coral);
		background: #fdeceb;
		animation: card-shake 0.45s ease;
	}
	.dial-card.locked {
		border-color: var(--leaf);
		box-shadow:
			0 0 0 4px rgba(93, 168, 95, 0.24),
			0 4px 0 rgba(122, 84, 52, 0.13);
		animation: lock-pop 0.38s cubic-bezier(0.34, 1.5, 0.64, 1);
	}
	.dial-card:disabled {
		cursor: default;
	}
	.dial-board.solved .dial-card:not(.locked) {
		opacity: 0.55;
	}

	/* Sparkles */
	.sparkle-layer {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 6;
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
			transform: translateX(0);
		}
		25% {
			transform: translateX(-5px);
		}
		75% {
			transform: translateX(5px);
		}
	}
	@keyframes sticker-shake {
		0%,
		100% {
			transform: translate(-50%, -50%) rotate(var(--tilt, 0deg)) translateX(0);
		}
		25% {
			transform: translate(-50%, -50%) rotate(var(--tilt, 0deg)) translateX(-5px);
		}
		75% {
			transform: translate(-50%, -50%) rotate(var(--tilt, 0deg)) translateX(5px);
		}
	}
	@keyframes ring-shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-4px);
		}
		75% {
			transform: translateX(4px);
		}
	}
	@keyframes mirror-arrive {
		0%,
		52% {
			opacity: 0;
			transform: scale(0.4) rotateY(160deg);
		}
		78% {
			opacity: 1;
			transform: scale(1.12) rotateY(-8deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotateY(0deg);
		}
	}
	@keyframes partner-pop {
		0%,
		52% {
			opacity: 0;
			transform: translateY(-0.8rem) scale(0.4);
		}
		78% {
			opacity: 1;
			transform: translateY(0.1rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}
	@keyframes lock-pop {
		0% {
			transform: scale(1);
		}
		55% {
			transform: scale(1.12);
		}
		100% {
			transform: scale(1);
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
		.hunt-sticker {
			width: 3.8rem;
		}
		.hunt-scene {
			height: 17rem;
		}
		.mirror-frame {
			width: 7.4rem;
		}
		.pick-card {
			width: 5.2rem;
		}
		.dial-card {
			width: 4.6rem;
		}
		.dial-card.pos-1 {
			right: 1.2rem;
		}
		.dial-card.pos-2 {
			left: 1.2rem;
		}
		.dial-hub {
			width: 5.8rem;
		}
		.dial-ring {
			width: 8.4rem;
			height: 8.4rem;
			margin: -4.2rem 0 0 -4.2rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.glass-frame.wrong,
		.pick-card.wrong,
		.hunt-sticker.wrong,
		.dial-ring.wrong,
		.dial-card.wrong,
		.dial-card.locked,
		.mirror-answer,
		.partner-answer,
		.spark {
			animation: none;
		}
		.mirror-answer,
		.partner-answer {
			opacity: 1;
			transform: none;
		}
		.dial-pointer,
		.mirror-link,
		.glass-frame,
		.pick-card,
		.dial-ring,
		.dial-card,
		.hunt-sticker {
			transition: none;
		}
		.sparkle-layer {
			display: none;
		}
	}
</style>
