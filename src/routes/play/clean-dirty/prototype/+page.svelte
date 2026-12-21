<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Clean or dirty redesign, round 2 (wash-day iterations).
	 * Round 1 picked A Wash-day baskets. Round 2 explores three concrete
	 * visual, time-of-day and interaction refinements of that same wash-day
	 * basket mechanic over the same four demo boards (levels 1, 4, 7, 10):
	 *   A Golden-morning yard      (wa-) — tap a basket or drag the picture onto a sunlit yard basket.
	 *   B Golden-hour laundry line (gb-) — carry the picture to a glowing hanging basket at sunset.
	 *   C Rainy-day porch sorting  (rp-) — tap, drop or swipe the picture toward a porch basket.
	 * Reuses only shared BatchSceneArt (game="clean-dirty"), BunnyFace
	 * (face.happy), FruitArt (apple + watermelon win card) and Confetti.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PICKED_MECHANIC,
		PICKED_MECHANIC_LABEL,
		PROTOTYPE_KEYS,
		PROTOTYPE_VARIANTS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		variantConfig,
		type CleanDirtyDemoBoard,
		type PrototypeVariantKey
	} from '#lib/clean-dirty-prototype.js';
	import { CLEAN_DIRTY_ROUNDS, type CleanDirtyId } from '#lib/clean-dirty.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_START_PX = 8;
	const SWIPE_MIN_PX = 56;
	const SNAP_MS = 260;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const CLOUDS = [1, 2, 3];
	const CLOTHS = [1, 2, 3, 4];
	const PEGS = [1, 2, 3, 4];
	const FLOWERS = [1, 2, 3];
	const BUTTERFLIES = [1, 2];
	const STARS = [1, 2, 3, 4, 5, 6, 7, 8];
	const LANTERNS = [1, 2, 3, 4, 5];
	const FIREFLIES = [1, 2, 3, 4, 5, 6];
	const RIPPLES = [1, 2, 3];
	const DRIPS = [1, 2, 3];
	const TOWELS = [1, 2, 3];
	const PLANTS = [1, 2];
	const SWIPE_ARROWS = [
		{ dir: 'left', glyph: '‹' },
		{ dir: 'right', glyph: '›' }
	];

	type DragState = {
		active: boolean;
		x: number;
		y: number;
		startX: number;
		startY: number;
		hover: number | null;
		pointerId: number;
	};

	let iteration = $state<PrototypeVariantKey>('A');
	let hydrated = $state(false);
	const active = $derived(variantConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/clean-dirty', { locale }));

	// ── Shared round state (all three iterations use the same four boards) ───
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<CleanDirtyId | null>(null);
	let misses = $state(0);
	let drag = $state<DragState | null>(null);
	let pressing = $state(false);
	let snapBack = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const dragDx = $derived(drag ? drag.x - drag.startX : 0);
	const dragDy = $derived(drag ? drag.y - drag.startY : 0);
	const swipeIndex = $derived(
		iteration === 'C' &&
			drag !== null &&
			Math.abs(dragDx) >= SWIPE_MIN_PX &&
			Math.abs(dragDx) > Math.abs(dragDy) * 1.15
			? dragDx < 0
				? 0
				: 1
			: null
	);
	const dragTarget = $derived(drag?.active ? (drag.hover ?? swipeIndex) : null);
	const dragTilt = $derived(Math.max(-14, Math.min(14, dragDx * 0.12)));

	function labelFor(value: CleanDirtyId): string {
		return value === 'clean' ? m.cleandirty_clean() : m.cleandirty_dirty();
	}

	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: drag?.active
					? active.helperDrag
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
		drag = null;
		pressing = false;
	}

	function start(): void {
		clearTimers();
		cancelDrag();
		snapBack = false;
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: CleanDirtyId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			cancelDrag();
			picked = value;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			cancelDrag();
			picked = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	// ── Drag (A/B: tap or drop; C: tap, drop or swipe left/right) ────────────
	function basketAt(x: number, y: number): number | null {
		if (typeof document === 'undefined') return null;
		const els = [...document.querySelectorAll<HTMLElement>('.cd-option')];
		for (let i = 0; i < els.length; i++) {
			const r = els[i].getBoundingClientRect();
			const pad = 14;
			if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) {
				const index = Number(els[i].dataset.index ?? i);
				return Number.isInteger(index) ? index : i;
			}
		}
		return null;
	}

	function onCardPointerDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null || drag !== null) return;
		if (!event.isPrimary) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		snapBack = false;
		pressing = true;
		const x = event.clientX;
		const y = event.clientY;
		drag = { active: false, x, y, startX: x, startY: y, hover: null, pointerId: event.pointerId };
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active && Math.hypot(dx, dy) < DRAG_START_PX) return;
		const hover = basketAt(event.clientX, event.clientY);
		if (!drag.active) pressing = false;
		drag = { ...drag, active: true, x: event.clientX, y: event.clientY, hover };
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const finished = drag;
		drag = null;
		pressing = false;
		if (!finished.active) return;
		const dx = event.clientX - finished.startX;
		const dy = event.clientY - finished.startY;
		let index: number | null = basketAt(event.clientX, event.clientY) ?? finished.hover;
		if (
			index === null &&
			iteration === 'C' &&
			Math.abs(dx) >= SWIPE_MIN_PX &&
			Math.abs(dx) > Math.abs(dy) * 1.15
		) {
			index = dx < 0 ? 0 : 1;
		}
		if (index === null) {
			snapBack = true;
			later(SNAP_MS, () => {
				snapBack = false;
			});
			return;
		}
		const option = current.options[index];
		if (option) answer(option);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		cancelDrag();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	onMount(() => {
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant)) iteration = variant;
		} catch {
			/* keep the default variant A when the URL cannot be read */
		}
		hydrated = true;
	});

	function goVariant(key: PrototypeVariantKey): void {
		iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history sync is best-effort */
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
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
		cancelDrag();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: CleanDirtyDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} · choices ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="cd-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="cd-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pictureCard(prefix: string)}
	<div
		class="cd-scene-card {prefix}-card"
		class:good={correct}
		class:wrong={wrongActive}
		class:pressing
		class:dragging={drag?.active ?? false}
		class:snap={snapBack}
		role="img"
		aria-label={`${m.cleandirty_prompt()} (${current.scene})`}
		data-card={prefix}
		data-draggable="true"
		onpointerdown={onCardPointerDown}
	>
		<div class="cd-scene-art" aria-hidden="true">
			<BatchSceneArt game="clean-dirty" scene={current.scene} />
		</div>
		<span class="cd-card-grip" aria-hidden="true">
			<i></i><i></i><i></i><i></i><i></i><i></i>
		</span>
		{#if correct}
			<span class="cd-card-check" aria-hidden="true">✓</span>
		{/if}
	</div>
{/snippet}

{#snippet bunny(prefix: string)}
	<div class="cd-bunny {prefix}-bunny" class:hop={correct} aria-hidden="true">
		<span class="cd-bunny-ring"></span>
		<BunnyFace emotion="happy" i={board} />
	</div>
{/snippet}

{#snippet donePanel()}
	<div class="proto-done cd-done" data-variant={iteration} data-mechanic={PICKED_MECHANIC}>
		<Confetti />
		<div class="cd-win-art" aria-hidden="true">
			<span class="cd-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="cd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{active.doneTitle}</h2>
		<p>{active.doneSubtitle}</p>
		<div class="cd-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Clean or dirty redesign round 2 (wash-day iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Clean or dirty — wash-day iterations</h1>
		<p>
			Learning goal: <strong class="proto-goal">{m.cleandirty_desc()}</strong> Existing shape: one
			<code>BatchSceneArt</code>
			scene (<code>game="clean-dirty"</code>) with localized prompt <code>cleandirty_prompt</code>
			(<strong class="proto-prompt">“{m.cleandirty_prompt()}”</strong>), hint
			<code>cleandirty_hint</code>
			(<strong class="proto-hint">“{m.cleandirty_hint()}”</strong>) and two word answers
			<code>cleandirty_clean</code> / <code>cleandirty_dirty</code>
			(<strong>“{m.cleandirty_clean()}”</strong> / <strong>“{m.cleandirty_dirty()}”</strong>).
			<code>CLEAN_DIRTY_LEVELS</code> sets each level's <code>scenes</code> pool,
			<code>SCENE_ANSWER</code>
			maps each scene to its answer and <code>pickRounds</code> deals
			<code>CLEAN_DIRTY_ROUNDS</code>
			({CLEAN_DIRTY_ROUNDS}) rounds with shuffled clean/dirty options. Round 1 prototyped three
			mechanics and the pick was <strong>A Wash-day baskets</strong> ({PICKED_MECHANIC} —
			{PICKED_MECHANIC_LABEL}), so round 2 keeps that wash-day mechanic — the picture card, two
			wicker baskets and shared Bunny — and iterates three concrete interaction + sticker/UI takes
			over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10), validated
			against
			<code>CLEAN_DIRTY_LEVELS</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Golden-morning yard</strong>
			— a sunlit late-morning yard with a glowing sun and spinning rays, three drifting clouds, rolling
			hills, a white picket fence, four swaying linens on a clothesline, wildflowers, butterflies, a soap
			bucket and the shared Bunny beside a wooden bench; the picture card lifts on hover and can be dragged
			as a honey-ringed ghost onto either open wicker basket (or just tap one).
			<strong>B Golden-hour laundry line</strong>
			— a golden-hour dusk line with a glowing sunset sun, eight twinkling stars, three rose clouds, two
			strings of warm paper lanterns, fireflies, a silhouetted clothesline and two woven baskets hung
			from a lit rail; while carrying the picture the hovered hanging basket lights up and swings (or
			just tap one).
			<strong>C Rainy-day porch sorting</strong>
			— a rainy-day covered porch with two animated rain layers, dark clouds, puddles with ripples, roof
			drips, a striped awning beam, a warm hanging lantern, a drying rack of towels, house plants, rain
			boots and a doormat; tap a basket, drop the picture onto one, or swipe the picture left / right
			to send it to the matching basket. Every right answer gives localized <code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), a honey ring, 6 sparks, a bunny hop and
			<code>playSfx('correct')</code>, plus a 1040 ms hold whose pip waits empty for 140 ms, then
			fills, and advances when the hold ends; every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock on the
			options (taps ignored while locked, no fail state, misses counted). The 4th-board win card
			shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and localized Play again. Shared art only: <code>BatchSceneArt</code> (the 6 existing
			clean-dirty scenes),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (<code>
				fruit.apple
			</code>
			+
			<code>fruit.watermelon</code>) and <code>Confetti</code> — existing shared components and art keys,
			no new art keys or messages in this round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Clean or dirty round 2 iterations">
		{#each PROTOTYPE_VARIANTS as item (item.key)}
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
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.cleandirty_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="cd-ask">
					<p class="cd-prompt">{m.cleandirty_prompt()}</p>
					<div class="pips cd-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip cd-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
					<p class="cd-hint">{m.cleandirty_hint()}</p>
				</div>
				<p class="cd-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Golden-morning yard ──────────────────────────────── -->
				<div
					class="cd-stage wa-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-dragging={drag?.active ? 'true' : 'false'}
					data-drop={!done && drag?.active && dragTarget !== null
						? (current.options[dragTarget] ?? '')
						: ''}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="wa-scene" aria-hidden="true">
							<span class="wa-sky-glow"></span>
							<span class="wa-sun"><i class="wa-rays"></i></span>
							{#each CLOUDS as cloud (cloud)}
								<span class="wa-cloud wa-cloud-{cloud}"></span>
							{/each}
							<span class="wa-hill wa-hill-1"></span>
							<span class="wa-hill wa-hill-2"></span>
							<span class="wa-fence"></span>
							<span class="wa-line"></span>
							{#each CLOTHS as cloth (cloth)}
								<span class="wa-cloth wa-cloth-{cloth}"></span>
							{/each}
							{#each PEGS as peg (peg)}
								<span class="wa-peg wa-peg-{peg}"></span>
							{/each}
							<span class="wa-grass"></span>
							{#each FLOWERS as flower (flower)}
								<span class="wa-flower wa-flower-{flower}"></span>
							{/each}
							{#each BUTTERFLIES as fly (fly)}
								<span class="wa-butterfly wa-butterfly-{fly}"></span>
							{/each}
							<span class="wa-bucket"><i class="wa-bucket-suds"></i></span>
						</div>
						{@render bunny('wa')}
						<div class="wa-yard">
							<div class="wa-bench">
								<span class="wa-bench-top" aria-hidden="true"></span>
								{@render pictureCard('wa')}
							</div>
						</div>
						<div class="wa-baskets" role="group" aria-label={m.cleandirty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const target = drag?.active === true && dragTarget === index}
								<button
									type="button"
									class="cd-option wa-basket wa-basket-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:drag-hover={target}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="wa-basket-art" aria-hidden="true">
										<span class="wa-drop-ring"></span>
										<span class="wa-handle"></span>
										<span class="wa-basket-body">
											<i class="wa-weave"></i>
											{#if option === 'clean'}
												<span class="wa-sparkle"></span>
												<span class="wa-bubbles"></span>
											{:else}
												<span class="wa-mud"></span>
												<span class="wa-mud-drip"></span>
											{/if}
										</span>
									</span>
									<span class="wa-basket-tag">
										<span class="cd-option-label">{labelFor(option)}</span>
									</span>
									{#if chosen}{@render sparks('wa')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Golden-hour laundry line ─────────────────────────── -->
				<div
					class="cd-stage gb-stage"
					data-variant="B"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-dragging={drag?.active ? 'true' : 'false'}
					data-drop={!done && drag?.active && dragTarget !== null
						? (current.options[dragTarget] ?? '')
						: ''}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="gb-scene" aria-hidden="true">
							{#each STARS as star (star)}
								<span class="gb-star gb-star-{star}"></span>
							{/each}
							<span class="gb-sun"></span>
							{#each CLOUDS as cloud (cloud)}
								<span class="gb-cloud gb-cloud-{cloud}"></span>
							{/each}
							<span class="gb-hill gb-hill-1"></span>
							<span class="gb-hill gb-hill-2"></span>
							<span class="gb-rope gb-rope-1"></span>
							<span class="gb-rope gb-rope-2"></span>
							{#each LANTERNS as lantern (lantern)}
								<span class="gb-lantern gb-lantern-{lantern}"></span>
							{/each}
							<span class="gb-line"></span>
							{#each CLOTHS.slice(0, 3) as cloth (cloth)}
								<span class="gb-cloth gb-cloth-{cloth}"></span>
							{/each}
							{#each PEGS.slice(0, 3) as peg (peg)}
								<span class="gb-peg gb-peg-{peg}"></span>
							{/each}
							<span class="gb-deck"></span>
							{#each FIREFLIES as firefly (firefly)}
								<span class="gb-firefly gb-firefly-{firefly}"></span>
							{/each}
						</div>
						{@render bunny('gb')}
						<div class="gb-yard">
							<div class="gb-bench">
								{@render pictureCard('gb')}
							</div>
						</div>
						<div class="gb-rig" aria-hidden="true"><span class="gb-rail"></span></div>
						<div class="gb-baskets" role="group" aria-label={m.cleandirty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const target = drag?.active === true && dragTarget === index}
								<button
									type="button"
									class="cd-option gb-basket gb-basket-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:drag-hover={target}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="gb-basket-art" aria-hidden="true">
										<span class="gb-drop-ring"></span>
										<span class="gb-basket-glow"></span>
										<span class="gb-hanger">
											<i class="gb-cord gb-cord-1"></i>
											<i class="gb-cord gb-cord-2"></i>
										</span>
										<span class="gb-basket-body">
											<i class="gb-weave"></i>
											{#if option === 'clean'}
												<span class="gb-sparkle"></span>
												<span class="gb-bubbles"></span>
											{:else}
												<span class="gb-mud"></span>
												<span class="gb-mud-drip"></span>
											{/if}
										</span>
									</span>
									<span class="gb-basket-tag">
										<span class="cd-option-label">{labelFor(option)}</span>
									</span>
									{#if chosen}{@render sparks('gb')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Rainy-day porch sorting ──────────────────────────── -->
				<div
					class="cd-stage rp-stage"
					data-variant="C"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-picked={done ? '' : (picked ?? '')}
					data-dragging={drag?.active ? 'true' : 'false'}
					data-drop={!done && drag?.active && dragTarget !== null
						? (current.options[dragTarget] ?? '')
						: ''}
				>
					{#if done}
						{@render donePanel()}
					{:else}
						<div class="rp-scene" aria-hidden="true">
							<div class="rp-sky">
								<span class="rp-cloud rp-cloud-1"></span>
								<span class="rp-cloud rp-cloud-2"></span>
								<span class="rp-fence"></span>
								<span class="rp-rain rp-rain-1"></span>
								<span class="rp-rain rp-rain-2"></span>
								<span class="rp-puddle"></span>
								{#each RIPPLES as ripple (ripple)}
									<span class="rp-ripple rp-ripple-{ripple}"></span>
								{/each}
							</div>
							<span class="rp-beam"></span>
							<span class="rp-floor"></span>
							<span class="rp-planks"></span>
							<span class="rp-mat"></span>
							<span class="rp-lantern"><i class="rp-lantern-glow"></i></span>
							{#each DRIPS as drip (drip)}
								<span class="rp-drip rp-drip-{drip}"></span>
							{/each}
							<span class="rp-rack">
								{#each TOWELS as towel (towel)}
									<i class="rp-towel rp-towel-{towel}"></i>
								{/each}
							</span>
							{#each PLANTS as plant (plant)}
								<span class="rp-plant rp-plant-{plant}"></span>
							{/each}
							<span class="rp-boots"></span>
						</div>
						{@render bunny('rp')}
						<div class="rp-porch">
							{#each SWIPE_ARROWS as arrow, index (arrow.dir)}
								<span
									class="rp-swipe-cue rp-swipe-{arrow.dir}"
									class:lit={drag?.active === true && dragTarget === index}
									aria-hidden="true"
								>
									{arrow.glyph}
								</span>
							{/each}
							<div class="rp-bench">
								{@render pictureCard('rp')}
							</div>
						</div>
						<div class="rp-baskets" role="group" aria-label={m.cleandirty_prompt()}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const target = drag?.active === true && dragTarget === index}
								<button
									type="button"
									class="cd-option rp-basket rp-basket-{option}"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:drag-hover={target}
									data-option={option}
									data-index={index}
									data-label={labelFor(option)}
									disabled={feedback !== null}
									onclick={() => answer(option)}
								>
									<span class="rp-basket-art" aria-hidden="true">
										<span class="rp-drop-ring"></span>
										<span class="rp-handle"></span>
										<span class="rp-basket-body">
											<i class="rp-weave"></i>
											{#if option === 'clean'}
												<span class="rp-sparkle"></span>
												<span class="rp-bubbles"></span>
											{:else}
												<span class="rp-mud"></span>
												<span class="rp-mud-drip"></span>
											{/if}
										</span>
									</span>
									<span class="rp-basket-tag">
										<span class="cd-option-label">{labelFor(option)}</span>
									</span>
									{#if chosen}{@render sparks('rp')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback cd-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Clean or dirty">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders all {DEMO_SCENES.length} existing
				<code>clean-dirty</code> scenes, <code>BunnyFace</code> (<code>face.happy</code>) is the
				wash-day helper in every iteration, <code>FruitArt</code> brings the realistic apple +
				watermelon stickers to the win card and <code>Confetti</code> celebrates — no new art keys, stickers
				or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene (scene)}
				<figure class="cue-item" data-cue={`scene:${scene}`} data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="clean-dirty" {scene} /></span>
					<figcaption>
						<code>batch.clean-dirty.{scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="bunny">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
		</div>
	</section>

	{#if drag?.active}
		<div
			class="cd-ghost {active.prefix}-ghost"
			style={`left:${drag.x}px; top:${drag.y}px; --tilt:${dragTilt}deg;`}
			data-option={dragTarget !== null ? (current.options[dragTarget] ?? '') : ''}
			aria-hidden="true"
		>
			<span class="cd-ghost-art">
				<BatchSceneArt game="clean-dirty" scene={current.scene} />
			</span>
		</div>
	{/if}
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
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_VARIANTS as item (item.key)}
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
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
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

	.proto-banner .proto-goal,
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
		border-radius: 1rem;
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
		padding: 1.05rem 1.15rem 0.85rem;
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
		margin: 0.18rem 0 0.15rem;
		text-align: center;
		font-size: 1.8rem;
		letter-spacing: -0.01em;
	}

	.proto-sub {
		margin: 0 auto 0.5rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.cd-ask {
		position: relative;
		margin: 0.5rem auto 0.4rem;
		max-width: 37rem;
		padding: 0.55rem 0.95rem 0.6rem;
		border-radius: 1.15rem;
		border: 2px solid #f2e2c8;
		background: linear-gradient(180deg, #fffaf0, #fff3dc);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.22rem 0.5rem rgba(140, 100, 50, 0.08);
		text-align: center;
	}

	.cd-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.62rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.16;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}

	.cd-pips {
		margin: 0.42rem 0 0.34rem !important;
		gap: 0.5rem;
	}

	.cd-pips .cd-pip {
		width: 1.05rem;
		height: 1.05rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.cd-pips .cd-pip.full {
		transform: scale(1.14);
	}

	.cd-hint {
		margin: 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.cd-helper {
		margin: 0.4rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1px solid #f6e2c2;
		transition:
			background-color 180ms ease,
			color 180ms ease,
			border-color 180ms ease;
	}

	.cd-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: #bfe4bb;
	}

	.cd-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: #f3c4c0;
	}

	.cd-feedback {
		margin: 0.25rem 0 0;
		min-height: 2.1rem;
		font-size: 1.35rem;
		line-height: 1.35;
	}

	/* ── Shared stage, bunny, card, options, sparks, ghost ─────────────────── */
	.cd-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.4rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.cd-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
		min-height: 0;
	}

	.cd-bunny {
		position: absolute;
		z-index: 3;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0.16rem;
		border-radius: 50%;
		border: 2px solid #f0dcb8;
		background: radial-gradient(circle at 38% 30%, #ffffff, #fff3dc);
		box-shadow: 0 0.28rem 0.6rem rgba(70, 45, 20, 0.2);
	}

	.cd-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cd-bunny-ring {
		position: absolute;
		inset: -0.34rem;
		border-radius: 50%;
		border: 2px dashed rgba(245, 166, 35, 0.95);
		opacity: 0;
		transform: scale(0.86);
		transition:
			opacity 180ms ease,
			transform 180ms ease;
		pointer-events: none;
	}

	.cd-bunny.hop .cd-bunny-ring {
		opacity: 1;
		transform: scale(1);
	}

	.cd-bunny.hop {
		animation: cd-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-scene-card {
		position: relative;
		width: fit-content;
		margin: 0 auto;
		padding: 0.34rem 0.34rem 0.64rem;
		border-radius: 1.15rem;
		border: 2px solid #f0dfc8;
		background: #fffdf7;
		box-shadow: 0 0.34rem 0.8rem rgba(122, 84, 52, 0.2);
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 200ms ease,
			box-shadow 200ms ease,
			border-color 200ms ease,
			opacity 160ms ease;
	}

	.cd-scene-card:hover:where(:not(.good, .wrong, .dragging, .pressing, .snap)) {
		transform: translateY(-0.18rem) rotate(-0.7deg);
		border-color: #e7c88a;
		box-shadow:
			0 0 0 0.18rem rgba(245, 166, 35, 0.35),
			0 0.6rem 1rem rgba(122, 84, 52, 0.22);
	}

	.cd-scene-card.pressing {
		cursor: grabbing;
		transform: translateY(-0.1rem) scale(1.02);
		border-color: #edc17a;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.38),
			0 0.55rem 1rem rgba(122, 84, 52, 0.24);
	}

	.cd-scene-card.dragging {
		cursor: grabbing;
		opacity: 0.5;
		transform: scale(0.95) rotate(-1.6deg);
	}

	.cd-scene-card.snap {
		animation: cd-card-snap 260ms ease both;
	}

	.cd-scene-card.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-card-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-scene-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.24);
		animation: cd-card-shake 420ms ease-in-out 1;
	}

	.cd-scene-art {
		width: 7.3rem;
		height: 7.3rem;
		border-radius: 0.85rem;
		overflow: hidden;
	}

	.cd-scene-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		border-radius: 0.85rem;
	}

	.cd-card-grip {
		position: absolute;
		left: 50%;
		bottom: 0.17rem;
		display: grid;
		grid-template-columns: repeat(3, 0.2rem);
		gap: 0.1rem 0.14rem;
		transform: translateX(-50%);
		opacity: 0.8;
		pointer-events: none;
	}

	.cd-card-grip i {
		display: block;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #dcc5a3;
		transition: background-color 160ms ease;
	}

	.cd-scene-card:hover .cd-card-grip i,
	.cd-scene-card.pressing .cd-card-grip i,
	.cd-scene-card.dragging .cd-card-grip i {
		background: #f5a623;
	}

	.cd-card-check {
		position: absolute;
		top: -0.5rem;
		right: -0.5rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #5da85f;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.96rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(45, 107, 50, 0.3);
		animation: cd-mark-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-width: 0;
		min-height: 3.2rem;
		color: var(--ink);
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.cd-option:not(:disabled):hover {
		transform: translateY(-0.24rem);
	}

	.cd-option:not(:disabled):active {
		transform: translateY(0.04rem) scale(0.985);
	}

	.cd-option:focus-visible {
		outline: 3px solid #f5a623;
		outline-offset: 3px;
	}

	.cd-option:disabled {
		cursor: default;
	}

	.cd-option-label {
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.15;
		text-align: center;
	}

	.cd-option.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: cd-opt-good 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.cd-option.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: cd-wobble 420ms ease-in-out 1;
	}

	.cd-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.cd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: cd-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.cd-spark:nth-child(2n) {
		background: #ffd166;
	}

	.cd-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.cd-ghost {
		position: fixed;
		z-index: 90;
		width: 6.1rem;
		height: 6.1rem;
		padding: 0.3rem;
		border-radius: 1.1rem;
		border: 2px solid #f5a623;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.38),
			0 0.9rem 1.4rem rgba(60, 40, 20, 0.28);
		pointer-events: none;
		transform: translate(-50%, -62%) rotate(var(--tilt, 0deg)) scale(1.06);
	}

	.cd-ghost-art {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.8rem;
		overflow: hidden;
	}

	.cd-ghost-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		border-radius: 0.8rem;
	}

	.gb-ghost {
		border-color: #ffd166;
		background: #fff7e6;
		box-shadow:
			0 0 0 0.24rem rgba(255, 190, 90, 0.45),
			0 0 2rem rgba(255, 160, 90, 0.55),
			0 0.9rem 1.4rem rgba(20, 8, 30, 0.4);
	}

	.rp-ghost {
		border-color: #f5a623;
		background: #f8fbfd;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.4),
			0 0.9rem 1.4rem rgba(30, 50, 65, 0.32);
	}

	/* ── A — Golden-morning yard (wa-) ─────────────────────────────────────── */
	.wa-stage {
		border-color: #d8c08f;
		background: #bfe6ff;
		padding: 0.55rem 0.65rem 0.95rem;
		min-height: 30rem;
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
	}

	.wa-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#74c3f4 0%,
			#a6dbff 26%,
			#e3f5ff 50%,
			#cfeeaf 50%,
			#9bd57c 68%,
			#77bd5c 100%
		);
	}

	.wa-sky-glow {
		position: absolute;
		top: -5rem;
		right: -3rem;
		width: 22rem;
		height: 22rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 248, 200, 0.85) 0%,
			rgba(255, 244, 190, 0.35) 38%,
			transparent 70%
		);
	}

	.wa-sun {
		position: absolute;
		top: 1rem;
		right: 14%;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 38% 34%,
			#fffbe0 0%,
			#ffe066 42%,
			#ffc233 72%,
			#f5a623 100%
		);
		box-shadow:
			0 0 1.4rem 0.35rem rgba(255, 214, 90, 0.75),
			0 0 3.2rem 1.2rem rgba(255, 224, 130, 0.35);
		animation: wa-sun-glow 4.2s ease-in-out infinite;
	}

	.wa-rays {
		position: absolute;
		inset: -1.45rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 245, 185, 0.9) 0deg 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 56%, #000 58% 82%, transparent 84%);
		mask: radial-gradient(circle, transparent 0 56%, #000 58% 82%, transparent 84%);
		animation: wa-rays-spin 26s linear infinite;
	}

	.wa-cloud {
		position: absolute;
		width: 4.4rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.35rem 0.5rem rgba(80, 130, 170, 0.16);
		opacity: 0.95;
		animation: wa-cloud-drift 13s ease-in-out infinite alternate;
	}

	.wa-cloud::before,
	.wa-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.wa-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		top: -0.8rem;
		left: 0.7rem;
	}

	.wa-cloud::after {
		width: 1.4rem;
		height: 1.4rem;
		top: -0.5rem;
		left: 2.2rem;
	}

	.wa-cloud-1 {
		top: 1.5rem;
		left: 25%;
	}

	.wa-cloud-2 {
		top: 3.3rem;
		left: 50%;
		width: 3.4rem;
		height: 1rem;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.wa-cloud-3 {
		top: 5.9rem;
		left: 68%;
		width: 2.8rem;
		height: 0.85rem;
		opacity: 0.8;
		animation-duration: 15s;
		animation-delay: -4s;
	}

	.wa-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.wa-hill-1 {
		bottom: 27%;
		left: -20%;
		width: 74%;
		height: 28%;
		background: linear-gradient(180deg, #b7e59d, #86c96b);
	}

	.wa-hill-2 {
		bottom: 25%;
		right: -22%;
		width: 78%;
		height: 32%;
		background: linear-gradient(180deg, #a2db88, #73b95b);
	}

	.wa-fence {
		position: absolute;
		bottom: 38.5%;
		left: 5%;
		isolation: isolate;
		width: 10rem;
		height: 2rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background: repeating-linear-gradient(90deg, #fffdf7 0 0.42rem, transparent 0.42rem 0.88rem);
		filter: drop-shadow(0 0.14rem 0.16rem rgba(60, 90, 40, 0.16));
		opacity: 0.95;
	}

	.wa-fence::before,
	.wa-fence::after {
		content: '';
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		z-index: -1;
		height: 0.24rem;
		border-radius: 999px;
		background: #f4e7d2;
		box-shadow: 0 0.08rem 0.12rem rgba(60, 90, 40, 0.14);
	}

	.wa-fence::before {
		top: 30%;
	}

	.wa-fence::after {
		top: 66%;
	}

	.wa-line {
		position: absolute;
		top: 5.45rem;
		left: -2%;
		right: -2%;
		height: 0.14rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #b98a5a 5%, #b98a5a 95%, transparent);
		transform: rotate(-1deg);
	}

	.wa-cloth {
		position: absolute;
		top: 5.5rem;
		width: 2.5rem;
		height: 2.3rem;
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		box-shadow: 0 0.22rem 0.38rem rgba(60, 90, 130, 0.16);
		transform-origin: 50% 0%;
		animation: wa-cloth-sway 3.8s ease-in-out infinite;
	}

	.wa-cloth::after {
		content: '';
		position: absolute;
		left: 22%;
		right: 22%;
		top: 0.55rem;
		height: 0.1rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
		box-shadow: 0 0.45rem 0 rgba(255, 255, 255, 0.4);
	}

	.wa-cloth-1 {
		left: 27%;
		background: linear-gradient(180deg, #ffffff, #e8f4ff);
		animation-delay: -0.4s;
	}

	.wa-cloth-2 {
		left: 39%;
		background: repeating-linear-gradient(90deg, #ffb1b1 0 0.5rem, #ff9d9d 0.5rem 1rem);
		animation-delay: -1.2s;
	}

	.wa-cloth-3 {
		left: 51%;
		background: linear-gradient(180deg, #bfe3ff, #86c4f2);
		animation-delay: -0.8s;
	}

	.wa-cloth-4 {
		left: 63%;
		background: linear-gradient(180deg, #fff3c9, #ffdf8e);
		animation-delay: -1.7s;
		animation-duration: 4.3s;
	}

	.wa-peg {
		position: absolute;
		top: 5.26rem;
		z-index: 1;
		width: 0.28rem;
		height: 0.66rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d99a5c, #b97a42);
		box-shadow: 0 0.06rem 0.12rem rgba(80, 50, 20, 0.3);
	}

	.wa-peg-1 {
		left: calc(27% + 1rem);
	}

	.wa-peg-2 {
		left: calc(39% + 1rem);
	}

	.wa-peg-3 {
		left: calc(51% + 1rem);
	}

	.wa-peg-4 {
		left: calc(63% + 1rem);
	}

	.wa-grass {
		position: absolute;
		left: -5%;
		right: -5%;
		bottom: -1.6rem;
		height: 46%;
		border-radius: 50% 50% 0 0 / 2.2rem 2.2rem 0 0;
		border-top: 2px solid #b0e594;
		background:
			radial-gradient(ellipse at 22% 18%, rgba(255, 255, 255, 0.18) 0 12%, transparent 13%),
			linear-gradient(180deg, #8ed26d 0%, #75bd59 55%, #5fa94a 100%);
		box-shadow: inset 0 0.6rem 0.9rem rgba(255, 255, 255, 0.12);
	}

	.wa-flower {
		position: absolute;
		z-index: 1;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #ffd95e;
		box-shadow:
			0.3rem 0 0 -0.04rem #ffffff,
			-0.3rem 0 0 -0.04rem #ffffff,
			0 0.3rem 0 -0.04rem #ffffff,
			0 -0.3rem 0 -0.04rem #ffffff,
			0 0 0 2px rgba(245, 166, 35, 0.4);
		transform-origin: 50% 200%;
		animation: wa-flower-nod 3.4s ease-in-out infinite;
	}

	.wa-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.5rem;
		width: 2px;
		height: 0.9rem;
		margin-left: -1px;
		border-radius: 999px;
		background: #4f9a4a;
		z-index: -1;
	}

	.wa-flower-1 {
		left: 3%;
		bottom: 2.7rem;
	}

	.wa-flower-2 {
		right: 3.5%;
		bottom: 3.8rem;
		animation-delay: -1.1s;
	}

	.wa-flower-3 {
		left: 7%;
		bottom: 0.6rem;
		animation-delay: -2s;
		box-shadow:
			0.3rem 0 0 -0.04rem #ffe2ec,
			-0.3rem 0 0 -0.04rem #ffe2ec,
			0 0.3rem 0 -0.04rem #ffe2ec,
			0 -0.3rem 0 -0.04rem #ffe2ec,
			0 0 0 2px rgba(228, 87, 120, 0.35);
	}

	.wa-butterfly {
		position: absolute;
		z-index: 1;
		width: 0.3rem;
		height: 0.46rem;
		border-radius: 999px;
		background: #6b4a3a;
		animation: wa-flutter 5.6s ease-in-out infinite;
	}

	.wa-butterfly::before,
	.wa-butterfly::after {
		content: '';
		position: absolute;
		top: -0.04rem;
		width: 0.6rem;
		height: 0.48rem;
		border-radius: 60% 60% 60% 60% / 80% 80% 40% 40%;
	}

	.wa-butterfly::before {
		right: 0.14rem;
		background: linear-gradient(135deg, #ffc2d2, #ff8fab);
	}

	.wa-butterfly::after {
		left: 0.14rem;
		background: linear-gradient(225deg, #ffc2d2, #ff8fab);
	}

	.wa-butterfly-1 {
		top: 41%;
		left: 7%;
	}

	.wa-butterfly-2 {
		top: 33%;
		right: 8%;
		animation-delay: -2.4s;
	}

	.wa-butterfly-2::before,
	.wa-butterfly-2::after {
		background: linear-gradient(135deg, #ffe9a8, #ffd166);
	}

	.wa-bucket {
		position: absolute;
		z-index: 1;
		left: 4.5%;
		top: 45%;
		width: 2.9rem;
		height: 2.2rem;
		border-radius: 0.35rem 0.35rem 0.9rem 0.9rem;
		border: 2px solid #7fa9bd;
		background: linear-gradient(180deg, #cfeaf5, #9dc9dc 55%, #84b4ca);
		box-shadow:
			0 0.28rem 0.4rem rgba(40, 80, 100, 0.22),
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.45);
	}

	.wa-bucket::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border: 0.2rem solid #7fa9bd;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.wa-bucket-suds {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 2.2rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.55rem -0.28rem 0 -0.06rem #ffffff,
			-0.5rem -0.2rem 0 -0.08rem #f2fbff,
			0.1rem -0.42rem 0 -0.1rem #ffffff;
		animation: wa-suds-bob 3.2s ease-in-out infinite;
		transform: translateX(-50%);
	}

	.wa-bunny {
		top: 0.85rem;
		left: 0.85rem;
	}

	.wa-yard {
		position: relative;
		z-index: 2;
		margin-top: 7.9rem;
		display: flex;
		justify-content: center;
	}

	.wa-bench {
		position: relative;
		padding: 0.6rem 0.55rem 0.62rem;
		border-radius: 1.1rem;
		border: 2px solid #b1763f;
		background: linear-gradient(180deg, #e8b883 0%, #d09660 45%, #bd8049 100%);
		box-shadow:
			0 0.36rem 0 #96602f,
			0 0.75rem 1rem rgba(60, 40, 20, 0.22),
			inset 0 1px 0 rgba(255, 255, 255, 0.45);
	}

	.wa-bench::before,
	.wa-bench::after {
		content: '';
		position: absolute;
		bottom: -0.54rem;
		width: 0.55rem;
		height: 0.58rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: #8a5a2c;
		box-shadow: 0 0.1rem 0.2rem rgba(40, 25, 10, 0.25);
	}

	.wa-bench::before {
		left: 12%;
	}

	.wa-bench::after {
		right: 12%;
	}

	.wa-bench-top {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		top: 0.22rem;
		height: 0.14rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.5) 0 0.8rem,
			transparent 0.8rem 1.5rem,
			rgba(110, 65, 25, 0.22) 1.5rem 1.9rem,
			transparent 1.9rem 2.4rem
		);
	}

	.wa-card {
		border-color: #f0dfc8;
	}

	.wa-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 30rem;
		margin: 1.1rem auto 0;
		padding: 0 0.1rem;
	}

	.wa-basket {
		min-height: 7.8rem;
		padding: 0.5rem 0.5rem 0.62rem;
		border-radius: 1.3rem;
		border: 2px solid #e6d3b4;
		background: linear-gradient(180deg, #fffdf7 0%, #fff7e6 100%);
		box-shadow:
			0 0.34rem 0 rgba(122, 84, 52, 0.18),
			0 0.7rem 0.9rem rgba(122, 84, 52, 0.14);
	}

	.wa-basket-clean {
		border-color: #c9dceb;
		background: linear-gradient(180deg, #ffffff 0%, #eef8ff 55%, #e3f2fd 100%);
	}

	.wa-basket-dirty {
		border-color: #e3cba8;
		background: linear-gradient(180deg, #fffdf7 0%, #fdf2e3 55%, #f8e6d0 100%);
	}

	.wa-basket-art {
		position: relative;
		display: block;
		width: 5rem;
		height: 3.7rem;
	}

	.wa-drop-ring {
		position: absolute;
		inset: -0.45rem -0.6rem -0.35rem -0.6rem;
		border-radius: 1.2rem;
		border: 3px dashed #f5a623;
		background: rgba(255, 246, 214, 0.55);
		opacity: 0;
		transform: scale(0.92);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.wa-handle {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.9rem;
		height: 1.95rem;
		transform: translateX(-50%);
		border: 0.3rem solid #b97a42;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.35);
	}

	.wa-basket-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 4.6rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 1.35rem 1.35rem;
		border: 2px solid #96602f;
		background:
			repeating-linear-gradient(0deg, rgba(110, 65, 25, 0.28) 0 2px, transparent 2px 0.56rem),
			repeating-linear-gradient(90deg, #cf9458 0 0.54rem, #bd7d45 0.54rem 1.08rem);
		box-shadow:
			inset 0 0.28rem 0 rgba(255, 255, 255, 0.28),
			0 0.24rem 0 #8a5a2c,
			0 0.4rem 0.5rem rgba(60, 40, 20, 0.2);
	}

	.wa-basket-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.42rem;
		border-radius: 0.42rem 0.42rem 0 0;
		background: linear-gradient(180deg, #e2b57d, #c98f54);
		border-bottom: 1px solid rgba(110, 65, 25, 0.35);
	}

	.wa-weave {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 0.62rem;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.24);
		box-shadow:
			0 0.42rem 0 rgba(90, 55, 25, 0.22),
			0 0.84rem 0 rgba(255, 255, 255, 0.16);
	}

	.wa-sparkle {
		position: absolute;
		top: 0.52rem;
		left: 50%;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
	}

	.wa-sparkle::before,
	.wa-sparkle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		border-radius: 999px;
		background: #fffbe0;
		box-shadow: 0 0 0.4rem #fff3a8;
		transform: translate(-50%, -50%);
	}

	.wa-sparkle::before {
		width: 0.82rem;
		height: 0.2rem;
	}

	.wa-sparkle::after {
		width: 0.2rem;
		height: 0.82rem;
	}

	.wa-bubbles {
		position: absolute;
		right: 0.55rem;
		bottom: 0.45rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0.85;
		box-shadow:
			-0.3rem -0.2rem 0 -0.06rem #ffffff,
			0.15rem -0.34rem 0 -0.1rem #effaff;
	}

	.wa-mud {
		position: absolute;
		z-index: 1;
		top: 0.4rem;
		left: 50%;
		width: 1.3rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #6a4030;
		box-shadow:
			1rem -0.24rem 0 -0.2rem #8a5a3a,
			-0.95rem 0.18rem 0 -0.24rem #7a4a30,
			0.15rem 0.34rem 0 -0.26rem #5a3426;
	}

	.wa-mud-drip {
		position: absolute;
		left: 42%;
		top: 1rem;
		width: 0.3rem;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #6a4030;
		opacity: 0.85;
	}

	.wa-basket-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-top: 0.28rem;
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		border: 1.5px solid #efdcc0;
		background: rgba(255, 255, 255, 0.82);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.wa-basket .cd-option-label {
		font-size: 1.2rem;
	}

	.wa-basket-clean .wa-basket-tag {
		border-color: #c9dceb;
	}

	.wa-basket-dirty .wa-basket-tag {
		border-color: #e3cba8;
	}

	.wa-basket.good .wa-basket-tag {
		background: #f5a623;
		border-color: #e0961a;
	}

	.wa-basket.good .cd-option-label {
		color: #fffdf7;
	}

	/* ── B — Golden-hour laundry line (gb-) ────────────────────────────────── */
	.gb-stage {
		border-color: #4c3766;
		background: #33254f;
		padding: 0.55rem 0.65rem 0.95rem;
		min-height: 30.5rem;
	}

	.gb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			#1d1638 0%,
			#33255c 24%,
			#633a70 46%,
			#b6556e 62%,
			#ef8b5c 75%,
			#f7c36c 82%,
			#7a4c5c 82.4%,
			#3b2a4d 88%,
			#241933 100%
		);
	}

	.gb-sun {
		position: absolute;
		right: 13%;
		bottom: 20%;
		width: 4.6rem;
		height: 4.6rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 45% 42%,
			#fff8cf 0%,
			#ffd875 40%,
			#ff9d4d 74%,
			rgba(255, 140, 70, 0) 100%
		);
		box-shadow:
			0 0 2.4rem 0.9rem rgba(255, 160, 90, 0.55),
			0 0 5rem 2rem rgba(255, 110, 90, 0.28);
		animation: gb-sun-breathe 5.4s ease-in-out infinite;
	}

	.gb-star {
		position: absolute;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #fff6d6;
		box-shadow: 0 0 0.36rem 0.08rem rgba(255, 244, 200, 0.75);
		animation: gb-twinkle 2.8s ease-in-out infinite;
	}

	.gb-star-1 {
		top: 1.2rem;
		left: 32%;
	}

	.gb-star-2 {
		top: 2.3rem;
		left: 45%;
		animation-delay: -0.6s;
	}

	.gb-star-3 {
		top: 0.9rem;
		left: 58%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -1.3s;
	}

	.gb-star-4 {
		top: 2.6rem;
		left: 70%;
		animation-delay: -2s;
	}

	.gb-star-5 {
		top: 1.5rem;
		left: 84%;
		width: 0.18rem;
		height: 0.18rem;
		animation-delay: -0.3s;
	}

	.gb-star-6 {
		top: 3.6rem;
		left: 37%;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -1.7s;
	}

	.gb-star-7 {
		top: 4.1rem;
		left: 78%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -0.9s;
	}

	.gb-star-8 {
		top: 3.1rem;
		left: 92%;
		width: 0.14rem;
		height: 0.14rem;
		animation-delay: -2.4s;
	}

	.gb-cloud {
		position: absolute;
		height: 0.85rem;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(255, 170, 150, 0.55) 30%,
			rgba(255, 205, 165, 0.6) 70%,
			transparent
		);
		animation: gb-cloud-drift 16s ease-in-out infinite alternate;
	}

	.gb-cloud-1 {
		top: 32%;
		left: 4%;
		width: 9rem;
	}

	.gb-cloud-2 {
		top: 40%;
		left: 42%;
		width: 11rem;
		animation-duration: 20s;
		animation-direction: alternate-reverse;
	}

	.gb-cloud-3 {
		top: 26%;
		left: 62%;
		width: 7rem;
		animation-duration: 14s;
		opacity: 0.8;
	}

	.gb-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gb-hill-1 {
		bottom: 14%;
		left: -14%;
		width: 68%;
		height: 22%;
		background: linear-gradient(180deg, #4b2f5f, #2e1d44);
	}

	.gb-hill-2 {
		bottom: 13%;
		right: -18%;
		width: 74%;
		height: 26%;
		background: linear-gradient(180deg, #3c264f, #261838);
	}

	.gb-deck {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 15%;
		border-top: 2px solid rgba(255, 188, 110, 0.28);
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 2.6rem,
				rgba(0, 0, 0, 0.22) 2.6rem calc(2.6rem + 2px)
			),
			linear-gradient(180deg, #43304f, #2a1c3b 60%, #1b1128);
		box-shadow: 0 -0.4rem 1rem rgba(255, 170, 100, 0.12);
	}

	.gb-rope {
		position: absolute;
		height: 0.1rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #2a1c3c, #5a3d63 55%, transparent);
	}

	.gb-rope-1 {
		top: 0.95rem;
		left: -4%;
		width: 58%;
		transform: rotate(4deg);
		transform-origin: left center;
	}

	.gb-rope-2 {
		top: 1.2rem;
		right: -4%;
		width: 46%;
		transform: rotate(-4deg);
		transform-origin: right center;
		background: linear-gradient(270deg, #2a1c3c, #5a3d63 55%, transparent);
	}

	.gb-lantern {
		position: absolute;
		z-index: 1;
		width: 1.45rem;
		height: 1.85rem;
		border-radius: 46% 46% 48% 48% / 40% 40% 60% 60%;
		background: radial-gradient(
			circle at 42% 34%,
			#fff9d2 0%,
			#ffd35c 46%,
			#ff9b3f 82%,
			#e97a2e 100%
		);
		box-shadow:
			0 0 1.1rem 0.32rem rgba(255, 190, 92, 0.6),
			inset 0 -0.2rem 0.3rem rgba(160, 70, 20, 0.35);
		transform-origin: 50% -0.9rem;
		animation: gb-lantern-sway 4.4s ease-in-out infinite;
	}

	.gb-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.85rem;
		width: 2px;
		height: 0.9rem;
		transform: translateX(-50%);
		background: #2a1c3c;
	}

	.gb-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.42rem;
		width: 0.28rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 0 0 999px 999px;
		background: linear-gradient(180deg, #ffd35c, #e97a2e);
	}

	.gb-lantern-1 {
		top: 1.6rem;
		left: 15%;
	}

	.gb-lantern-2 {
		top: 2.2rem;
		left: 29%;
		animation-delay: -1.1s;
		background: radial-gradient(
			circle at 42% 34%,
			#fff3e6 0%,
			#ffb7a0 44%,
			#ff7d6b 82%,
			#d95b50 100%
		);
		box-shadow:
			0 0 1.1rem 0.3rem rgba(255, 150, 130, 0.5),
			inset 0 -0.2rem 0.3rem rgba(150, 60, 40, 0.3);
	}

	.gb-lantern-3 {
		top: 2.85rem;
		left: 43%;
		animation-delay: -2.2s;
	}

	.gb-lantern-4 {
		top: 2rem;
		right: 12%;
		animation-delay: -0.6s;
	}

	.gb-lantern-5 {
		top: 2.75rem;
		right: 27%;
		animation-delay: -1.7s;
		background: radial-gradient(
			circle at 42% 34%,
			#fff3e6 0%,
			#ffb7a0 44%,
			#ff7d6b 82%,
			#d95b50 100%
		);
		box-shadow:
			0 0 1.1rem 0.3rem rgba(255, 150, 130, 0.5),
			inset 0 -0.2rem 0.3rem rgba(150, 60, 40, 0.3);
	}

	.gb-line {
		position: absolute;
		top: 5.15rem;
		left: -2%;
		right: -2%;
		height: 0.12rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #d8b08a 5%, #d8b08a 95%, transparent);
		opacity: 0.85;
	}

	.gb-cloth {
		position: absolute;
		top: 5.2rem;
		width: 2.3rem;
		height: 2.1rem;
		border-radius: 0.2rem 0.2rem 0.6rem 0.6rem;
		box-shadow: 0 0.3rem 0.5rem rgba(10, 5, 25, 0.3);
		transform-origin: 50% 0%;
		animation: gb-cloth-sway 4s ease-in-out infinite;
	}

	.gb-cloth-1 {
		left: 30%;
		background: linear-gradient(180deg, #ffe9c9, #f6c48c);
		animation-delay: -0.5s;
	}

	.gb-cloth-2 {
		left: 42%;
		background: linear-gradient(180deg, #ffc2b4, #ef8f86);
		animation-delay: -1.4s;
	}

	.gb-cloth-3 {
		left: 54%;
		background: linear-gradient(180deg, #d9c4ff, #a98be6);
		animation-delay: -2.1s;
	}

	.gb-peg {
		position: absolute;
		top: 4.95rem;
		z-index: 1;
		width: 0.26rem;
		height: 0.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a066, #a97441);
	}

	.gb-peg-1 {
		left: calc(30% + 0.95rem);
	}

	.gb-peg-2 {
		left: calc(42% + 0.95rem);
	}

	.gb-peg-3 {
		left: calc(54% + 0.95rem);
	}

	.gb-firefly {
		position: absolute;
		z-index: 1;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow: 0 0 0.6rem 0.22rem rgba(255, 236, 140, 0.65);
		animation: gb-firefly-drift 6s ease-in-out infinite;
	}

	.gb-firefly-1 {
		left: 5%;
		bottom: 30%;
	}

	.gb-firefly-2 {
		left: 21%;
		bottom: 17%;
		animation-delay: -1.5s;
	}

	.gb-firefly-3 {
		right: 7%;
		bottom: 32%;
		animation-delay: -2.6s;
	}

	.gb-firefly-4 {
		right: 23%;
		bottom: 15%;
		animation-delay: -3.4s;
	}

	.gb-firefly-5 {
		left: 47%;
		bottom: 26%;
		animation-delay: -4.2s;
	}

	.gb-firefly-6 {
		right: 39%;
		bottom: 24%;
		animation-delay: -0.8s;
	}

	.gb-bunny {
		top: 0.85rem;
		left: 0.85rem;
		border-color: #f0b46a;
		background: radial-gradient(circle at 38% 30%, #fffaf0, #ffe2b4);
		box-shadow: 0 0.28rem 0.8rem rgba(255, 140, 70, 0.35);
	}

	.gb-yard {
		position: relative;
		z-index: 2;
		margin-top: 8.15rem;
		display: flex;
		justify-content: center;
	}

	.gb-bench {
		position: relative;
		padding: 0.5rem 0.55rem 0.62rem;
		border-radius: 1.1rem;
		border: 2px solid #7c5870;
		background: linear-gradient(180deg, #5e3f58 0%, #48304a 55%, #35233b 100%);
		box-shadow:
			0 0.36rem 0 #241630,
			0 0.75rem 1rem rgba(10, 5, 25, 0.4),
			0 0 1.6rem rgba(255, 170, 100, 0.25),
			inset 0 1px 0 rgba(255, 220, 170, 0.35);
	}

	.gb-bench::after {
		content: '';
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: 0.08rem;
		height: 0.12rem;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, rgba(255, 190, 120, 0.55), transparent);
	}

	.gb-card {
		border-color: #f0cf98;
		background: #fff8e9;
		box-shadow:
			0 0.36rem 0.8rem rgba(20, 8, 30, 0.35),
			0 0 1.2rem rgba(255, 190, 110, 0.35);
	}

	.gb-rig {
		position: relative;
		z-index: 4;
		width: 100%;
		max-width: 30rem;
		margin: 1.1rem auto 0;
		padding: 0 0.15rem;
	}

	.gb-rail {
		display: block;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #6d476a, #c78d6b 35%, #f0b97a 50%, #c78d6b 65%, #6d476a);
		box-shadow:
			0 0.16rem 0 #2a1a33,
			0 0.34rem 0.6rem rgba(255, 170, 90, 0.25);
	}

	.gb-baskets {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem;
		width: 100%;
		max-width: 30rem;
		margin: 0 auto;
		padding: 0.72rem 0.15rem 0;
	}

	.gb-basket {
		min-height: 6.6rem;
		padding: 0.5rem 0.5rem 0.62rem;
		border-radius: 1.3rem;
		border: 2px solid #59406e;
		background: linear-gradient(180deg, rgba(64, 43, 88, 0.94) 0%, rgba(45, 29, 64, 0.96) 100%);
		box-shadow:
			0 0.34rem 0 #1f1530,
			0 0.7rem 1rem rgba(8, 4, 20, 0.35),
			inset 0 1px 0 rgba(255, 210, 150, 0.25);
	}

	.gb-basket-clean {
		background: linear-gradient(180deg, rgba(58, 48, 94, 0.94) 0%, rgba(40, 31, 70, 0.96) 100%);
	}

	.gb-basket-dirty {
		background: linear-gradient(180deg, rgba(88, 48, 76, 0.94) 0%, rgba(56, 31, 56, 0.96) 100%);
	}

	.gb-basket-art {
		position: relative;
		display: block;
		width: 5rem;
		height: 4.35rem;
	}

	.gb-drop-ring {
		position: absolute;
		inset: -1.55rem -0.65rem -0.5rem -0.65rem;
		border-radius: 1.7rem 1.7rem 1.3rem 1.3rem;
		border: 3px dashed #ffd166;
		background: rgba(255, 214, 130, 0.1);
		box-shadow: 0 0 1.4rem rgba(255, 190, 90, 0.35);
		opacity: 0;
		transform: scale(0.94);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.gb-basket-glow {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		width: 6rem;
		height: 5.4rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: radial-gradient(
			ellipse at 50% 70%,
			rgba(255, 196, 104, 0.55) 0%,
			rgba(255, 150, 90, 0.28) 45%,
			transparent 72%
		);
		opacity: 0.72;
		transition:
			opacity 180ms ease,
			transform 180ms ease;
		pointer-events: none;
	}

	.gb-basket:not(:disabled):hover .gb-basket-glow {
		opacity: 0.95;
		transform: translateX(-50%) scale(1.08);
	}

	.gb-hanger {
		position: absolute;
		left: 50%;
		bottom: 2.8rem;
		width: 2.4rem;
		height: 2.6rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.gb-hanger::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		border: 2px solid #ffd58a;
		background: #3a2540;
		box-shadow: 0 0 0.5rem rgba(255, 200, 120, 0.6);
		transform: translateX(-50%);
	}

	.gb-cord {
		position: absolute;
		bottom: 0;
		width: 2px;
		height: 2.6rem;
		border-radius: 2px;
		background: linear-gradient(180deg, #ffd58a, #b5835a);
	}

	.gb-cord-1 {
		left: 0;
		transform-origin: 0% 100%;
		transform: rotate(27deg);
	}

	.gb-cord-2 {
		right: 0;
		transform-origin: 100% 100%;
		transform: rotate(-27deg);
	}

	.gb-basket-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 4.6rem;
		height: 2.85rem;
		transform: translateX(-50%);
		border-radius: 0.6rem 0.6rem 1.4rem 1.4rem;
		border: 2px solid #8a5a32;
		background:
			repeating-linear-gradient(0deg, rgba(80, 45, 20, 0.3) 0 2px, transparent 2px 0.58rem),
			repeating-linear-gradient(90deg, #d39a5c 0 0.56rem, #b87c47 0.56rem 1.12rem);
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 232, 190, 0.35),
			0 0.24rem 0 #7a4c2b,
			0 0.4rem 0.55rem rgba(8, 4, 20, 0.35);
	}

	.gb-basket-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.44rem;
		border-radius: 0.44rem 0.44rem 0 0;
		background: linear-gradient(180deg, #f0c48a, #d19658);
		border-bottom: 1px solid rgba(100, 60, 25, 0.4);
	}

	.gb-basket-dirty .gb-basket-body {
		background:
			repeating-linear-gradient(0deg, rgba(60, 30, 15, 0.34) 0 2px, transparent 2px 0.58rem),
			repeating-linear-gradient(90deg, #b9824f 0 0.56rem, #9c6a3e 0.56rem 1.12rem);
	}

	.gb-weave {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 0.66rem;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 235, 200, 0.28);
		box-shadow:
			0 0.44rem 0 rgba(70, 40, 18, 0.24),
			0 0.88rem 0 rgba(255, 235, 200, 0.16);
	}

	.gb-sparkle {
		position: absolute;
		top: 0.56rem;
		left: 50%;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
	}

	.gb-sparkle::before,
	.gb-sparkle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		border-radius: 999px;
		background: #fffbe0;
		box-shadow: 0 0 0.5rem #ffe9a8;
		transform: translate(-50%, -50%);
	}

	.gb-sparkle::before {
		width: 0.84rem;
		height: 0.2rem;
	}

	.gb-sparkle::after {
		width: 0.2rem;
		height: 0.84rem;
	}

	.gb-bubbles {
		position: absolute;
		right: 0.55rem;
		bottom: 0.5rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0.82;
		box-shadow:
			-0.3rem -0.2rem 0 -0.06rem #ffffff,
			0.15rem -0.34rem 0 -0.1rem #fff6e6;
	}

	.gb-mud {
		position: absolute;
		z-index: 1;
		top: 0.44rem;
		left: 50%;
		width: 1.3rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #5a3628;
		box-shadow:
			1rem -0.24rem 0 -0.2rem #7a4a30,
			-0.95rem 0.18rem 0 -0.24rem #6c4028,
			0.15rem 0.34rem 0 -0.26rem #4a2a1c;
	}

	.gb-mud-drip {
		position: absolute;
		left: 42%;
		top: 1.04rem;
		width: 0.3rem;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #5a3628;
		opacity: 0.85;
	}

	.gb-basket-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-top: 0.3rem;
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		border: 1.5px solid rgba(255, 196, 120, 0.4);
		background: rgba(255, 240, 214, 0.12);
		transition:
			background-color 180ms ease,
			border-color 180ms ease;
	}

	.gb-basket .cd-option-label {
		font-size: 1.18rem;
		color: #fff3df;
	}

	.gb-basket.good .gb-basket-tag {
		background: #f5a623;
		border-color: #ffd166;
	}

	.gb-basket.good .cd-option-label {
		color: #2c1c18;
	}

	/* ── C — Rainy-day porch sorting (rp-) ─────────────────────────────────── */
	.rp-stage {
		border-color: #9fb2bf;
		background: #9fb4c6;
		padding: 0.55rem 0.65rem 0.95rem;
		min-height: 29.5rem;
	}

	.rp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: linear-gradient(180deg, #71869e 0%, #8fa5b9 50%, #b3c3cf 100%);
	}

	.rp-sky {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 53%;
		overflow: hidden;
		background: linear-gradient(180deg, #64798f 0%, #8299af 38%, #aec2d1 74%, #c7d6df 100%);
	}

	.rp-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: #52667c;
		opacity: 0.7;
		box-shadow:
			1.6rem 0.4rem 0 -0.2rem #5d7288,
			-1.3rem 0.44rem 0 -0.3rem #5d7288;
		animation: rp-cloud-drift 17s ease-in-out infinite alternate;
	}

	.rp-cloud-1 {
		top: 1.1rem;
		left: 26%;
		width: 4.6rem;
	}

	.rp-cloud-2 {
		top: 2.4rem;
		left: 58%;
		width: 3.6rem;
		animation-duration: 21s;
		animation-direction: alternate-reverse;
		opacity: 0.6;
	}

	.rp-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 22%;
		height: 1.5rem;
		opacity: 0.35;
		background:
			linear-gradient(
				180deg,
				transparent 36%,
				#eef3f6 36% 52%,
				transparent 52% 70%,
				#eef3f6 70% 86%,
				transparent 86%
			),
			repeating-linear-gradient(90deg, #eef3f6 0 0.44rem, transparent 0.44rem 0.86rem);
	}

	.rp-rain {
		position: absolute;
		left: -30%;
		right: -30%;
		top: -30%;
		bottom: -30%;
		pointer-events: none;
	}

	.rp-rain-1 {
		background: repeating-linear-gradient(
			100deg,
			transparent 0 11px,
			rgba(235, 245, 255, 0.44) 11px 12.5px,
			transparent 12.5px 24px
		);
		animation: rp-rain-fall 0.55s linear infinite;
	}

	.rp-rain-2 {
		opacity: 0.55;
		background: repeating-linear-gradient(
			98deg,
			transparent 0 19px,
			rgba(255, 255, 255, 0.38) 19px 20px,
			transparent 20px 38px
		);
		animation: rp-rain-fall 0.85s linear infinite reverse;
	}

	.rp-puddle {
		position: absolute;
		left: 6%;
		bottom: 5%;
		width: 48%;
		height: 1.35rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #c1d7e5 0%, #96b4c8 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.6),
			0 0.12rem 0.3rem rgba(40, 65, 85, 0.25);
		opacity: 0.9;
	}

	.rp-ripple {
		position: absolute;
		width: 1.1rem;
		height: 0.38rem;
		border-radius: 50%;
		border: 1.5px solid rgba(255, 255, 255, 0.8);
		animation: rp-ripple 2.4s ease-out infinite;
	}

	.rp-ripple-1 {
		left: 16%;
		bottom: 8%;
	}

	.rp-ripple-2 {
		left: 27%;
		bottom: 9.5%;
		animation-delay: -0.8s;
	}

	.rp-ripple-3 {
		left: 21%;
		bottom: 6.5%;
		animation-delay: -1.6s;
	}

	.rp-beam {
		position: absolute;
		left: 0;
		right: 0;
		top: 51%;
		height: 8%;
		background: linear-gradient(180deg, #4e5f6b 0%, #37454f 46%, #2a353d 100%);
		box-shadow:
			0 0.25rem 0 rgba(0, 0, 0, 0.2),
			0 -0.12rem 0 rgba(255, 255, 255, 0.18);
	}

	.rp-beam::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.55rem;
		border-radius: 0 0 0.35rem 0.35rem;
		background: repeating-linear-gradient(90deg, #d95d55 0 1.1rem, #f6ead8 1.1rem 2.2rem);
		opacity: 0.95;
		box-shadow: 0 0.12rem 0.2rem rgba(20, 30, 40, 0.25);
	}

	.rp-floor {
		position: absolute;
		left: 0;
		right: 0;
		top: 59%;
		bottom: 0;
		background: linear-gradient(180deg, #8a7767 0%, #6f5d4f 55%, #5d4c40 100%);
		box-shadow: inset 0 0.25rem 0 rgba(255, 255, 255, 0.12);
	}

	.rp-planks {
		position: absolute;
		left: 0;
		right: 0;
		top: 59%;
		bottom: 0;
		opacity: 0.55;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 2.6rem,
				rgba(35, 22, 12, 0.3) 2.6rem calc(2.6rem + 2px)
			),
			repeating-linear-gradient(
				180deg,
				transparent 0 2.2rem,
				rgba(255, 255, 255, 0.08) 2.2rem calc(2.2rem + 1px)
			);
	}

	.rp-mat {
		position: absolute;
		z-index: 1;
		left: 50%;
		top: 62%;
		width: 13rem;
		height: 1.3rem;
		border-radius: 0.42rem;
		border: 2px solid #9c5349;
		transform: translateX(-50%);
		background: repeating-linear-gradient(90deg, #c96a5e 0 0.7rem, #f3d9c3 0.7rem 1.4rem);
		opacity: 0.78;
		box-shadow: 0 0.16rem 0.3rem rgba(30, 20, 12, 0.25);
	}

	.rp-lantern {
		position: absolute;
		z-index: 1;
		top: 54.5%;
		left: 5.5%;
		width: 1.6rem;
		height: 2.1rem;
		border-radius: 44% 44% 48% 48% / 38% 38% 62% 62%;
		background: radial-gradient(
			circle at 42% 34%,
			#fff7cf 0%,
			#ffd166 48%,
			#f5a03e 84%,
			#d97f2c 100%
		);
		box-shadow:
			0 0 1.2rem 0.36rem rgba(255, 195, 100, 0.55),
			inset 0 -0.2rem 0.3rem rgba(160, 80, 20, 0.35);
		transform-origin: 50% -1.1rem;
		animation: rp-lantern-glow 4.2s ease-in-out infinite;
	}

	.rp-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.15rem;
		width: 2px;
		height: 1.2rem;
		transform: translateX(-50%);
		background: #1f2a31;
	}

	.rp-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.4rem;
		width: 0.28rem;
		height: 0.46rem;
		transform: translateX(-50%);
		border-radius: 0 0 999px 999px;
		background: #e08b34;
	}

	.rp-lantern-glow {
		position: absolute;
		left: 50%;
		top: 55%;
		width: 7.5rem;
		height: 7.5rem;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: radial-gradient(
			circle,
			rgba(255, 214, 130, 0.5) 0%,
			rgba(255, 190, 100, 0.2) 45%,
			transparent 72%
		);
		animation: rp-glow-pulse 3.6s ease-in-out infinite;
		pointer-events: none;
	}

	.rp-drip {
		position: absolute;
		z-index: 1;
		top: 58.5%;
		width: 0.32rem;
		height: 0.5rem;
		border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
		background: #8ec3e3;
		opacity: 0.85;
		animation: rp-drip-fall 1.9s ease-in infinite;
	}

	.rp-drip-1 {
		left: 17%;
	}

	.rp-drip-2 {
		left: 43%;
		animation-delay: -0.7s;
	}

	.rp-drip-3 {
		left: 78%;
		animation-delay: -1.3s;
	}

	.rp-rack {
		position: absolute;
		z-index: 1;
		top: 53%;
		right: 4.5%;
		width: 5.6rem;
		height: 5.4rem;
		border: 3px solid #6f5138;
		border-bottom: none;
		border-radius: 0.35rem 0.35rem 0 0;
		background: linear-gradient(
			90deg,
			transparent 0 48%,
			rgba(111, 81, 56, 0.35) 48% 52%,
			transparent 52%
		);
		box-shadow:
			0 0.2rem 0.4rem rgba(20, 20, 20, 0.22),
			inset 0 3px 0 rgba(255, 255, 255, 0.16);
	}

	.rp-rack::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.5rem;
		width: 1.5rem;
		height: 0.12rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #6f5138;
	}

	.rp-towel {
		position: absolute;
		top: 0.42rem;
		width: 1.3rem;
		height: 2.5rem;
		border-radius: 0.22rem 0.22rem 0.5rem 0.5rem;
		box-shadow: 0 0.16rem 0.24rem rgba(20, 20, 20, 0.2);
		transform-origin: 50% 0%;
		animation: rp-towel-sway 4s ease-in-out infinite;
	}

	.rp-towel-1 {
		left: 0.45rem;
		background: linear-gradient(180deg, #f7b3b3, #ea8b8b);
	}

	.rp-towel-2 {
		left: 2.15rem;
		background: linear-gradient(180deg, #bfe0f2, #8fc0dc);
		animation-delay: -1.2s;
	}

	.rp-towel-3 {
		left: 3.85rem;
		background: linear-gradient(180deg, #ffe6a3, #f5cc6b);
		animation-delay: -2.2s;
	}

	.rp-plant {
		position: absolute;
		z-index: 1;
		width: 2.4rem;
		height: 4.6rem;
	}

	.rp-plant::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.05rem;
		height: 2.7rem;
		border-radius: 60% 40% 55% 45% / 70% 70% 30% 30%;
		background: linear-gradient(160deg, #6cae7c, #3f7d58);
		box-shadow:
			0.72rem 0.5rem 0 -0.14rem #5b9f6e,
			-0.72rem 0.62rem 0 -0.16rem #4f9164,
			0.1rem -0.5rem 0 -0.1rem #78ba86,
			-0.42rem 0.18rem 0 -0.06rem #63a675;
		transform-origin: 50% 100%;
		animation: rp-plant-sway 5s ease-in-out infinite;
	}

	.rp-plant::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.1rem;
		height: 1.75rem;
		border-radius: 0.3rem 0.3rem 0.8rem 0.8rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #d98d5d, #b96a41);
		border: 2px solid #9c5734;
		box-shadow:
			inset 0 0.26rem 0 rgba(255, 220, 190, 0.4),
			0 0.22rem 0.35rem rgba(30, 20, 12, 0.25);
	}

	.rp-plant-1 {
		left: 2%;
		bottom: 5%;
	}

	.rp-plant-2 {
		right: 2%;
		bottom: 14%;
		transform: scale(0.85);
	}

	.rp-boots {
		position: absolute;
		z-index: 1;
		right: 7%;
		bottom: 5%;
		width: 2.6rem;
		height: 2.7rem;
	}

	.rp-boots::before,
	.rp-boots::after {
		content: '';
		position: absolute;
		bottom: 0;
		width: 1.05rem;
		height: 2.3rem;
		border-radius: 0.4rem 0.4rem 0.34rem 0.34rem;
		background: linear-gradient(180deg, #f6cf62, #e3ae3f);
		border: 2px solid #b98626;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.4),
			0 0.2rem 0 #7d5a1d;
	}

	.rp-boots::before {
		left: 0;
		transform: rotate(-4deg);
	}

	.rp-boots::after {
		right: 0;
		height: 2.1rem;
		transform: rotate(3deg);
		background: linear-gradient(180deg, #f9dc7c, #e9b84b);
	}

	.rp-bunny {
		top: 0.85rem;
		left: 0.85rem;
		border-color: #b9d2df;
		background: radial-gradient(circle at 38% 30%, #ffffff, #e8f3f8);
		box-shadow: 0 0.28rem 0.6rem rgba(30, 50, 65, 0.28);
	}

	.rp-porch {
		position: relative;
		z-index: 2;
		margin-top: 7.4rem;
		display: flex;
		justify-content: center;
	}

	.rp-bench {
		position: relative;
		padding: 0.5rem 0.55rem 0.62rem;
		border-radius: 1.1rem;
		border: 2px solid #5f4a3a;
		background: linear-gradient(180deg, #8a6e58 0%, #6f573f 50%, #5c4632 100%);
		box-shadow:
			0 0.36rem 0 #3f2f22,
			0 0.75rem 1rem rgba(20, 15, 10, 0.3),
			inset 0 1px 0 rgba(255, 235, 210, 0.35);
	}

	.rp-bench::before,
	.rp-bench::after {
		content: '';
		position: absolute;
		bottom: -0.54rem;
		width: 0.55rem;
		height: 0.58rem;
		border-radius: 0 0 0.22rem 0.22rem;
		background: #3f2f22;
		box-shadow: 0 0.1rem 0.2rem rgba(15, 10, 5, 0.3);
	}

	.rp-bench::before {
		left: 12%;
	}

	.rp-bench::after {
		right: 12%;
	}

	.rp-card {
		border-color: #cfdde6;
		background: #fbfdff;
		box-shadow:
			0 0.34rem 0.8rem rgba(25, 45, 60, 0.28),
			0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.rp-swipe-cue {
		position: absolute;
		top: 50%;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: rgba(31, 42, 49, 0.42);
		border: 1.5px solid rgba(255, 255, 255, 0.35);
		color: rgba(255, 255, 255, 0.88);
		font-size: 1.7rem;
		font-weight: 800;
		line-height: 1;
		transform: translateY(-50%);
		transition:
			background-color 160ms ease,
			transform 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
		pointer-events: none;
	}

	.rp-swipe-left {
		left: 0.3rem;
	}

	.rp-swipe-right {
		right: 0.3rem;
	}

	.rp-swipe-cue.lit {
		background: #f5a623;
		border-color: #ffe0a3;
		color: #fffdf7;
		transform: translateY(-50%) scale(1.15);
		box-shadow: 0 0 0.9rem rgba(245, 166, 35, 0.55);
	}

	.rp-baskets {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 30rem;
		margin: 1.05rem auto 0;
		padding: 0 0.1rem;
	}

	.rp-basket {
		min-height: 7.8rem;
		padding: 0.5rem 0.5rem 0.62rem;
		border-radius: 1.3rem;
		border: 2px solid #c9d6de;
		background: linear-gradient(180deg, #fbfdff 0%, #eef5f9 100%);
		box-shadow:
			0 0.34rem 0 rgba(50, 70, 85, 0.2),
			0 0.7rem 0.9rem rgba(30, 50, 65, 0.16);
	}

	.rp-basket-clean {
		border-color: #b9d7e6;
		background: linear-gradient(180deg, #ffffff 0%, #e9f5fc 55%, #dceef8 100%);
	}

	.rp-basket-dirty {
		border-color: #dcc8ad;
		background: linear-gradient(180deg, #fffdf8 0%, #f8efe2 55%, #f1e2cd 100%);
	}

	.rp-basket-art {
		position: relative;
		display: block;
		width: 5rem;
		height: 3.7rem;
	}

	.rp-drop-ring {
		position: absolute;
		inset: -0.45rem -0.6rem -0.35rem -0.6rem;
		border-radius: 1.2rem;
		border: 3px dashed #f5a623;
		background: rgba(255, 246, 214, 0.55);
		opacity: 0;
		transform: scale(0.92);
		transition:
			opacity 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.rp-handle {
		position: absolute;
		top: 0;
		left: 50%;
		width: 2.9rem;
		height: 1.95rem;
		transform: translateX(-50%);
		border: 0.3rem solid #9a6a3e;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.35);
	}

	.rp-basket-body {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: 4.6rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 1.35rem 1.35rem;
		border: 2px solid #7a5230;
		background:
			repeating-linear-gradient(0deg, rgba(90, 55, 25, 0.28) 0 2px, transparent 2px 0.56rem),
			repeating-linear-gradient(90deg, #c99a6a 0 0.54rem, #b3814f 0.54rem 1.08rem);
		box-shadow:
			inset 0 0.28rem 0 rgba(255, 244, 225, 0.3),
			0 0.24rem 0 #7a5230,
			0 0.4rem 0.5rem rgba(30, 25, 20, 0.22);
	}

	.rp-basket-body::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.42rem;
		border-radius: 0.42rem 0.42rem 0 0;
		background: linear-gradient(180deg, #e0b98e, #c39668);
		border-bottom: 1px solid rgba(90, 55, 25, 0.35);
	}

	.rp-weave {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 0.62rem;
		height: 0.12rem;
		border-radius: 999px;
		background: rgba(255, 250, 240, 0.26);
		box-shadow:
			0 0.42rem 0 rgba(70, 45, 22, 0.22),
			0 0.84rem 0 rgba(255, 250, 240, 0.18);
	}

	.rp-sparkle {
		position: absolute;
		top: 0.52rem;
		left: 50%;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%);
	}

	.rp-sparkle::before,
	.rp-sparkle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		border-radius: 999px;
		background: #fffbe0;
		box-shadow: 0 0 0.4rem #fff3a8;
		transform: translate(-50%, -50%);
	}

	.rp-sparkle::before {
		width: 0.82rem;
		height: 0.2rem;
	}

	.rp-sparkle::after {
		width: 0.2rem;
		height: 0.82rem;
	}

	.rp-bubbles {
		position: absolute;
		right: 0.55rem;
		bottom: 0.45rem;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #ffffff;
		opacity: 0.85;
		box-shadow:
			-0.3rem -0.2rem 0 -0.06rem #ffffff,
			0.15rem -0.34rem 0 -0.1rem #effaff;
	}

	.rp-mud {
		position: absolute;
		z-index: 1;
		top: 0.4rem;
		left: 50%;
		width: 1.3rem;
		height: 0.85rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #66412f;
		box-shadow:
			1rem -0.24rem 0 -0.2rem #855a3c,
			-0.95rem 0.18rem 0 -0.24rem #755033,
			0.15rem 0.34rem 0 -0.26rem #563425;
	}

	.rp-mud-drip {
		position: absolute;
		left: 42%;
		top: 1rem;
		width: 0.3rem;
		height: 0.8rem;
		border-radius: 0 0 999px 999px;
		background: #66412f;
		opacity: 0.85;
	}

	.rp-basket-tag {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-top: 0.28rem;
		padding: 0.14rem 0.8rem;
		border-radius: 999px;
		border: 1.5px solid #d5e0e7;
		background: rgba(255, 255, 255, 0.85);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.rp-basket .cd-option-label {
		font-size: 1.2rem;
	}

	.rp-basket-clean .rp-basket-tag {
		border-color: #b9d7e6;
	}

	.rp-basket-dirty .rp-basket-tag {
		border-color: #dcc8ad;
	}

	.rp-basket.good .rp-basket-tag {
		background: #f5a623;
		border-color: #e0961a;
	}

	.rp-basket.good .cd-option-label {
		color: #fffdf7;
	}

	/* ── Shared interaction states (after variant base styles) ─────────────── */
	.cd-option.wa-basket.drag-hover,
	.cd-option.gb-basket.drag-hover,
	.cd-option.rp-basket.drag-hover {
		transform: translateY(-0.34rem) scale(1.03);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.42),
			0 0.55rem 0 rgba(122, 84, 52, 0.14),
			0 0.9rem 1.1rem rgba(140, 90, 20, 0.22);
	}

	.cd-option.wa-basket.drag-hover .wa-drop-ring,
	.cd-option.rp-basket.drag-hover .rp-drop-ring,
	.cd-option.gb-basket.drag-hover .gb-drop-ring {
		opacity: 1;
		transform: scale(1);
	}

	.cd-option.gb-basket.drag-hover .gb-basket-glow {
		opacity: 1;
		transform: translateX(-50%) scale(1.2);
	}

	.cd-option.gb-basket.drag-hover {
		box-shadow:
			0 0 0 0.22rem rgba(255, 209, 102, 0.5),
			0 0 1.6rem rgba(255, 190, 90, 0.55),
			0 0.7rem 1rem rgba(8, 4, 20, 0.4);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.05rem 0.7rem 1.25rem;
	}

	.cd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.9rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.15rem;
		background: rgb(255, 250, 240);
		box-shadow: 0 0.3rem 0.7rem rgba(150, 110, 60, 0.12);
	}

	.cd-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.cd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.42rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.3rem;
		line-height: 1;
		text-shadow: 0 0.1rem 0 rgba(150, 90, 20, 0.25);
	}

	.cd-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
	}

	.cd-win-stars span:nth-child(3) {
		transform: rotate(-8deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 auto 0.8rem;
		max-width: 28rem;
		color: var(--ink-soft);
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

	.cue-art :global(.batch-scene-art) {
		margin: 0;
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
		width: 2.2rem;
		height: 2.2rem;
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
		max-width: 10rem;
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

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes cd-opt-good {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes cd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.5deg);
		}
	}

	@keyframes cd-card-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.58rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes cd-card-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		50% {
			transform: translateX(0.28rem) rotate(2.5deg);
		}
		75% {
			transform: translateX(-0.18rem) rotate(-1.5deg);
		}
	}

	@keyframes cd-card-snap {
		0% {
			transform: translateY(-0.18rem) scale(1.03) rotate(1.5deg);
		}
		55% {
			transform: translateY(0.04rem) scale(0.99) rotate(-0.8deg);
		}
		100% {
			transform: translateY(0) scale(1) rotate(0);
		}
	}

	@keyframes cd-mark-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes cd-spark-fly {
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

	@keyframes cd-bunny-hop {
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

	@keyframes wa-sun-glow {
		0%,
		100% {
			transform: scale(1);
			filter: brightness(1);
		}
		50% {
			transform: scale(1.06);
			filter: brightness(1.08);
		}
	}

	@keyframes wa-rays-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes wa-cloud-drift {
		from {
			transform: translateX(-1.1rem);
		}
		to {
			transform: translateX(1.3rem);
		}
	}

	@keyframes wa-cloth-sway {
		0%,
		100% {
			transform: rotate(-3.5deg) skewX(-1.5deg);
		}
		50% {
			transform: rotate(3.8deg) skewX(1.5deg);
		}
	}

	@keyframes wa-flower-nod {
		0%,
		100% {
			transform: rotate(-6deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	@keyframes wa-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-6deg);
		}
		25% {
			transform: translate(0.5rem, -0.55rem) rotate(7deg);
		}
		50% {
			transform: translate(0.9rem, -0.1rem) rotate(-5deg);
		}
		75% {
			transform: translate(0.3rem, -0.7rem) rotate(6deg);
		}
	}

	@keyframes wa-suds-bob {
		0%,
		100% {
			transform: translateX(-50%) translateY(0);
		}
		50% {
			transform: translateX(-50%) translateY(-0.14rem);
		}
	}

	@keyframes gb-sun-breathe {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes gb-twinkle {
		0%,
		100% {
			transform: scale(0.7);
			opacity: 0.45;
		}
		50% {
			transform: scale(1.15);
			opacity: 1;
		}
	}

	@keyframes gb-cloud-drift {
		from {
			transform: translateX(-1.2rem);
		}
		to {
			transform: translateX(1.4rem);
		}
	}

	@keyframes gb-lantern-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(4.5deg);
		}
	}

	@keyframes gb-cloth-sway {
		0%,
		100% {
			transform: rotate(-3deg) skewX(-1deg);
		}
		50% {
			transform: rotate(3.6deg) skewX(1.4deg);
		}
	}

	@keyframes gb-firefly-drift {
		0%,
		100% {
			transform: translate(0, 0) scale(0.8);
			opacity: 0.45;
		}
		30% {
			transform: translate(0.5rem, -0.6rem) scale(1.1);
			opacity: 1;
		}
		60% {
			transform: translate(-0.4rem, -1.1rem) scale(0.9);
			opacity: 0.7;
		}
		80% {
			transform: translate(0.3rem, -0.3rem) scale(1);
			opacity: 0.9;
		}
	}

	@keyframes rp-rain-fall {
		from {
			background-position:
				0 0,
				0 0;
		}
		to {
			background-position:
				-48px 120px,
				-48px 120px;
		}
	}

	@keyframes rp-cloud-drift {
		from {
			transform: translateX(-0.8rem);
		}
		to {
			transform: translateX(1rem);
		}
	}

	@keyframes rp-ripple {
		0% {
			transform: scale(0.5);
			opacity: 0.9;
		}
		100% {
			transform: scale(2.3);
			opacity: 0;
		}
	}

	@keyframes rp-lantern-glow {
		0%,
		100% {
			transform: rotate(-2.5deg) scale(1);
			filter: brightness(1);
		}
		50% {
			transform: rotate(2.5deg) scale(1.04);
			filter: brightness(1.08);
		}
	}

	@keyframes rp-glow-pulse {
		0%,
		100% {
			opacity: 0.7;
			transform: translate(-50%, -50%) scale(0.95);
		}
		50% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1.08);
		}
	}

	@keyframes rp-drip-fall {
		0% {
			transform: translateY(0) scaleY(0.8);
			opacity: 0;
		}
		15% {
			opacity: 0.9;
		}
		80% {
			opacity: 0.85;
		}
		100% {
			transform: translateY(3rem) scaleY(1.25);
			opacity: 0;
		}
	}

	@keyframes rp-towel-sway {
		0%,
		100% {
			transform: rotate(-2.6deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	@keyframes rp-plant-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3.4deg);
		}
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
		.proto-banner {
			padding: 0.9rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.8rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.cd-ask {
			padding: 0.5rem 0.7rem 0.55rem;
		}

		.cd-prompt {
			font-size: 1.32rem;
		}

		.cd-hint {
			font-size: 0.82rem;
		}

		.cd-helper {
			font-size: 0.82rem;
		}

		.cd-feedback {
			font-size: 1.25rem;
		}

		.cd-stage {
			border-radius: 1.15rem;
		}

		.cd-bunny {
			width: 3.55rem;
			height: 3.55rem;
		}

		.wa-bunny,
		.gb-bunny,
		.rp-bunny {
			top: 0.65rem;
			left: 0.6rem;
		}

		.cd-scene-art {
			width: 6rem;
			height: 6rem;
		}

		.cd-option-label {
			font-size: 1.05rem;
		}

		.wa-stage,
		.gb-stage,
		.rp-stage {
			min-height: 25.2rem;
			padding: 0.45rem 0.45rem 0.75rem;
		}

		.gb-stage {
			min-height: 26rem;
		}

		/* A — mobile */
		.wa-sun {
			top: 0.7rem;
			right: 10%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.wa-rays {
			inset: -1rem;
		}

		.wa-cloud {
			width: 3rem;
			height: 0.85rem;
		}

		.wa-cloud::before {
			width: 1.3rem;
			height: 1.3rem;
			top: -0.5rem;
			left: 0.5rem;
		}

		.wa-cloud::after {
			width: 1rem;
			height: 1rem;
			top: -0.32rem;
			left: 1.5rem;
		}

		.wa-cloud-1 {
			top: 1.2rem;
			left: 31%;
		}

		.wa-cloud-2 {
			top: 2.5rem;
			left: 55%;
			width: 2.4rem;
			height: 0.7rem;
		}

		.wa-cloud-3 {
			top: 4.1rem;
			left: 70%;
			width: 2rem;
			height: 0.6rem;
		}

		.wa-fence {
			width: 6.8rem;
			height: 1.45rem;
			bottom: 39%;
			left: 3%;
		}

		.wa-fence::before,
		.wa-fence::after {
			height: 0.18rem;
		}

		.wa-line {
			top: 4.25rem;
		}

		.wa-cloth {
			top: 4.3rem;
			width: 1.75rem;
			height: 1.62rem;
		}

		.wa-cloth-1 {
			left: 28%;
		}

		.wa-cloth-2 {
			left: 40%;
		}

		.wa-cloth-3 {
			left: 52%;
		}

		.wa-cloth-4 {
			left: 64%;
		}

		.wa-peg {
			top: 4.1rem;
			width: 0.24rem;
			height: 0.5rem;
		}

		.wa-peg-1 {
			left: calc(28% + 0.65rem);
		}

		.wa-peg-2 {
			left: calc(40% + 0.65rem);
		}

		.wa-peg-3 {
			left: calc(52% + 0.65rem);
		}

		.wa-peg-4 {
			left: calc(64% + 0.65rem);
		}

		.wa-butterfly-1 {
			top: 46%;
			left: 4%;
		}

		.wa-butterfly-2 {
			top: 36%;
			right: 4%;
		}

		.wa-bucket {
			left: 2%;
			top: 46%;
			transform: scale(0.74);
			transform-origin: left center;
		}

		.wa-flower-1 {
			left: 3%;
			bottom: 1.6rem;
		}

		.wa-flower-2 {
			right: 4%;
			bottom: 4.6rem;
		}

		.wa-flower-3 {
			left: 6%;
			bottom: 0.4rem;
		}

		.wa-yard {
			margin-top: 5.65rem;
		}

		.wa-bench,
		.gb-bench,
		.rp-bench {
			padding: 0.46rem 0.4rem 0.5rem;
			border-radius: 1rem;
		}

		.wa-bench::before,
		.wa-bench::after,
		.rp-bench::before,
		.rp-bench::after {
			width: 0.44rem;
			height: 0.46rem;
			bottom: -0.42rem;
		}

		.wa-baskets,
		.gb-baskets,
		.rp-baskets {
			gap: 0.55rem;
			margin-top: 0.85rem;
		}

		.wa-basket,
		.rp-basket {
			min-height: 6.5rem;
			padding: 0.4rem 0.3rem 0.5rem;
			border-radius: 1.1rem;
		}

		.wa-basket-art,
		.rp-basket-art {
			width: 4.2rem;
			height: 3.15rem;
		}

		.wa-handle,
		.rp-handle {
			width: 2.3rem;
			height: 1.5rem;
			border-width: 0.24rem;
		}

		.wa-basket-body,
		.rp-basket-body {
			width: 3.75rem;
			height: 2.15rem;
			border-radius: 0.45rem 0.45rem 1.1rem 1.1rem;
		}

		.wa-basket-body::before,
		.rp-basket-body::before {
			height: 0.34rem;
		}

		.wa-weave,
		.rp-weave {
			top: 0.52rem;
		}

		.wa-basket-tag,
		.gb-basket-tag,
		.rp-basket-tag {
			margin-top: 0.22rem;
			padding: 0.08rem 0.55rem;
		}

		.wa-basket .cd-option-label,
		.gb-basket .cd-option-label,
		.rp-basket .cd-option-label {
			font-size: 1.06rem;
		}

		/* B — mobile */
		.gb-sun {
			right: 8%;
			bottom: 21%;
			width: 3rem;
			height: 3rem;
		}

		.gb-cloud {
			height: 0.65rem;
		}

		.gb-cloud-1 {
			top: 33%;
			left: 2%;
			width: 5.4rem;
		}

		.gb-cloud-2 {
			top: 41%;
			left: 44%;
			width: 6.4rem;
		}

		.gb-cloud-3 {
			top: 27%;
			left: 64%;
			width: 4.2rem;
		}

		.gb-rope-1 {
			top: 0.8rem;
			width: 72%;
		}

		.gb-rope-2 {
			top: 1rem;
			width: 42%;
		}

		.gb-lantern {
			width: 1.15rem;
			height: 1.45rem;
		}

		.gb-lantern-1 {
			top: 1.45rem;
			left: 28%;
		}

		.gb-lantern-2 {
			top: 2.05rem;
			left: 43%;
		}

		.gb-lantern-3 {
			top: 2.65rem;
			left: 58%;
		}

		.gb-lantern-4 {
			top: 1.85rem;
			right: 7%;
		}

		.gb-lantern-5 {
			top: 2.55rem;
			right: 20%;
		}

		.gb-line {
			top: 4.15rem;
		}

		.gb-cloth {
			top: 4.2rem;
			width: 1.7rem;
			height: 1.55rem;
		}

		.gb-cloth-1 {
			left: 30%;
		}

		.gb-cloth-2 {
			left: 42%;
		}

		.gb-cloth-3 {
			left: 54%;
		}

		.gb-peg {
			top: 4rem;
			width: 0.22rem;
			height: 0.48rem;
		}

		.gb-peg-1 {
			left: calc(30% + 0.64rem);
		}

		.gb-peg-2 {
			left: calc(42% + 0.64rem);
		}

		.gb-peg-3 {
			left: calc(54% + 0.64rem);
		}

		.gb-yard {
			margin-top: 5.9rem;
		}

		.gb-rig {
			margin-top: 0.85rem;
		}

		.gb-baskets {
			padding-top: 0.7rem;
		}

		.gb-basket {
			min-height: 6.2rem;
			padding: 0.42rem 0.3rem 0.5rem;
			border-radius: 1.1rem;
		}

		.gb-basket-art {
			width: 4.2rem;
			height: 3.75rem;
		}

		.gb-hanger {
			bottom: 2.25rem;
			height: 2.5rem;
			width: 2.1rem;
		}

		.gb-cord {
			height: 2.5rem;
		}

		.gb-basket-body {
			width: 3.75rem;
			height: 2.3rem;
		}

		.gb-basket-body::before {
			height: 0.34rem;
		}

		.gb-weave {
			top: 0.54rem;
		}

		.gb-drop-ring {
			inset: -1.5rem -0.5rem -0.42rem -0.5rem;
		}

		.gb-basket-glow {
			width: 5rem;
			height: 4.6rem;
		}

		/* C — mobile */
		.rp-stage {
			min-height: 26.5rem;
		}

		.rp-cloud {
			height: 0.85rem;
		}

		.rp-cloud-1 {
			top: 1rem;
			left: 28%;
			width: 3.4rem;
		}

		.rp-cloud-2 {
			top: 2.2rem;
			left: 58%;
			width: 2.7rem;
		}

		.rp-fence {
			height: 1.1rem;
		}

		.rp-puddle {
			width: 56%;
			height: 1.05rem;
		}

		.rp-lantern {
			top: 54%;
			left: 4%;
			width: 1.3rem;
			height: 1.7rem;
		}

		.rp-lantern-glow {
			width: 5.4rem;
			height: 5.4rem;
		}

		.rp-rack {
			top: 54%;
			right: 2.5%;
			width: 4.6rem;
			height: 4.4rem;
			transform: scale(0.82);
			transform-origin: top right;
		}

		.rp-towel {
			width: 1.1rem;
			height: 2.05rem;
		}

		.rp-towel-1 {
			left: 0.3rem;
		}

		.rp-towel-2 {
			left: 1.68rem;
		}

		.rp-towel-3 {
			left: 3.05rem;
		}

		.rp-mat {
			width: 10rem;
			height: 1.05rem;
			top: 63%;
		}

		.rp-porch {
			margin-top: 5.65rem;
		}

		.rp-swipe-cue {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.45rem;
		}

		.rp-swipe-left {
			left: 0;
		}

		.rp-swipe-right {
			right: 0;
		}

		.rp-plant {
			transform: scale(0.72);
			transform-origin: bottom left;
		}

		.rp-plant-1 {
			left: 0;
			bottom: 2%;
		}

		.rp-plant-2 {
			right: 0;
			bottom: 13%;
			transform-origin: bottom right;
			transform: scale(0.62);
		}

		.rp-boots {
			right: 3%;
			bottom: 2%;
			transform: scale(0.74);
			transform-origin: bottom right;
		}

		/* Tray + switcher */
		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.45rem;
		}

		.proto-tray {
			padding: 0.85rem 0.75rem 0.9rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cd-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 2.75rem;
			height: 2.75rem;
		}

		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
			font-size: 0.78rem;
		}

		.proto-switcher-label {
			max-width: 5.4rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
			animation: none !important;
		}

		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-wiggle),
		.proto-shell :global(.idle-pulse) {
			animation: none !important;
		}

		.cd-bunny.hop,
		.cd-option.good,
		.cd-option.wrong,
		.cd-scene-card.good,
		.cd-scene-card.wrong,
		.cd-scene-card.snap,
		.cd-win-cue :global(svg),
		.cd-card-check {
			transform: none !important;
		}

		.cd-scene-card:hover,
		.cd-option:hover {
			transform: none !important;
		}

		.cd-burst {
			display: none !important;
		}
	}
</style>
