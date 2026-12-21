<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Healthy choice redesign, round 2 (picnic plate
	 * interaction + sticker/UI iterations).
	 *
	 * Round 1 picked the mechanic "A Picnic plate pick". This round keeps the
	 * mechanic and the same four demo boards (mirroring levels 1, 4, 7 and 10,
	 * derived from HEALTHY_LEVELS + seeded pickRounds and validated at module
	 * load) and iterates it three distinct ways:
	 *   A Sunny meadow drag & tap (mm-) — drag a snack to the wicker basket or tap its plate.
	 *   B Golden-hour lift & serve (gh-) — tap a snack to lift it, then tap the glowing basket.
	 *   C Starlight flick & tap (sl-)   — flick a glowing snack plate in any direction or tap it.
	 * Reuses only shared FoodArt (16 foods), BunnyFace (face.happy), FruitArt
	 * (fruit.apple + fruit.watermelon), LumiSun and Confetti. No new art keys
	 * or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_FOODS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		type FoodId,
		type HealthyDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/healthy-choice-prototype.js';
	import { HEALTHY_ROUNDS } from '#lib/healthy-choice.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FoodArt from '#lib/components/FoodArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_START_PX = 8;
	const FLICK_PX = 24;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const LIGHTS = [0, 1, 2, 3, 4, 5, 6, 7] as const;
	const STARS = [
		{ x: '7%', y: '15%', d: 0 },
		{ x: '19%', y: '31%', d: 700 },
		{ x: '31%', y: '10%', d: 1300 },
		{ x: '43%', y: '24%', d: 400 },
		{ x: '58%', y: '9%', d: 1000 },
		{ x: '72%', y: '28%', d: 200 },
		{ x: '84%', y: '14%', d: 1600 },
		{ x: '93%', y: '35%', d: 900 }
	] as const;

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/healthy-choice', { locale }));

	// ── Shared round state (all three iterations use the same four boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);
	let growth = $state(0);

	// B — lifted snack waiting to be served
	let selected = $state<number | null>(null);

	// A — drag a snack to the basket
	let dragIndex = $state<number | null>(null);
	let dragPos = $state<{ x: number; y: number } | null>(null);
	let dragHot = $state(false);
	let dragCandidate: number | null = null;
	let dragPointerId: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;

	// C — flick a snack plate
	let flickIndex = $state<number | null>(null);
	let flickCandidate: number | null = null;
	let flickPointerId: number | null = null;
	let flickStartX = 0;
	let flickStartY = 0;

	let suppressClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.healthy_prompt());
	const hintText = $derived(m.healthy_hint());
	const helperText = $derived(
		correct
			? 'Yes!'
			: wrongActive
				? active.helperWrong
				: iteration === 'B' && selected !== null
					? active.helperReady
					: iteration === 'A' && dragIndex !== null && feedback === null
						? active.helperReady
						: active.helperIdle
	);
	const draggingFood = $derived(
		iteration === 'A' && dragIndex !== null && feedback === null
			? current.options[dragIndex]
			: undefined
	);
	const liftedFood = $derived(
		iteration === 'B' && selected !== null && feedback === null
			? current.options[selected]
			: undefined
	);
	const flickingFood = $derived(
		iteration === 'C' && flickIndex !== null && feedback === null
			? current.options[flickIndex]
			: undefined
	);

	function labelFor(food: FoodId): string {
		if (food === 'apple') return m.healthy_apple();
		if (food === 'banana') return m.healthy_banana();
		if (food === 'carrot') return m.healthy_carrot();
		if (food === 'water') return m.healthy_water();
		if (food === 'milk') return m.healthy_milk();
		if (food === 'broccoli') return m.healthy_broccoli();
		if (food === 'grapes') return m.healthy_grapes();
		if (food === 'pear') return m.healthy_pear();
		if (food === 'candy') return m.healthy_candy();
		if (food === 'cookie') return m.healthy_cookie();
		if (food === 'soda') return m.healthy_soda();
		if (food === 'chips') return m.healthy_chips();
		if (food === 'donut') return m.healthy_donut();
		if (food === 'ice-cream') return m.healthy_icecream();
		if (food === 'cake') return m.healthy_cake();
		return m.healthy_lollipop();
	}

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

	function clearDragListeners(): void {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', onDragMove);
		window.removeEventListener('pointerup', onDragEnd);
		window.removeEventListener('pointercancel', onDragCancel);
	}

	function clearFlickListeners(): void {
		if (typeof window === 'undefined') return;
		window.removeEventListener('pointermove', onFlickMove);
		window.removeEventListener('pointerup', onFlickEnd);
		window.removeEventListener('pointercancel', onFlickCancel);
	}

	function clearInteractions(): void {
		clearDragListeners();
		clearFlickListeners();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		flickCandidate = null;
		flickPointerId = null;
		flickIndex = null;
		suppressClick = false;
	}

	function start(): void {
		clearTimers();
		clearInteractions();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		selected = null;
		wrongIndex = null;
		misses = 0;
		growth = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function resetChoiceState(): void {
		feedback = null;
		picked = null;
		selected = null;
		wrongIndex = null;
	}

	function resolveCorrect(index: number): void {
		picked = index;
		selected = null;
		wrongIndex = null;
		feedback = 'correct';
		playSfx('correct');
		const reveal = () => {
			fillPip(board);
			growth = Math.min(board + 1, TOTAL_DEMO_BOARDS);
		};
		if (isReduced()) reveal();
		else later(PIP_DELAY_MS, reveal);
		later(ADVANCE_MS, () => {
			reveal();
			resetChoiceState();
			if (board + 1 >= DEMO_BOARDS.length) {
				done = true;
				playSfx('win');
			} else {
				board += 1;
			}
		});
	}

	function resolveWrong(index: number): void {
		picked = index;
		selected = null;
		wrongIndex = index;
		feedback = 'wrong';
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			resetChoiceState();
		});
	}

	/** A / C: one tap (or flick, or drag-drop) on the snack that helps the body grow. */
	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (index === current.answerIndex) resolveCorrect(index);
		else resolveWrong(index);
	}

	// ── A — drag a snack to the basket, or tap the plate ──────────────────
	function isOverBasket(x: number, y: number): boolean {
		const basket = document.querySelector('.mm-basket');
		if (!basket) return false;
		const r = basket.getBoundingClientRect();
		const pad = 14;
		return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
	}

	function beginDrag(event: PointerEvent, index: number): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		clearDragListeners();
		dragCandidate = index;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		window.addEventListener('pointermove', onDragMove);
		window.addEventListener('pointerup', onDragEnd);
		window.addEventListener('pointercancel', onDragCancel);
	}

	function onDragMove(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId || dragCandidate === null) return;
		if (dragIndex === null) {
			const dist = Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY);
			if (dist < DRAG_START_PX) return;
			dragIndex = dragCandidate;
		}
		const x = Math.min(Math.max(event.clientX, 44), Math.max(44, window.innerWidth - 44));
		const y = Math.min(Math.max(event.clientY, 44), Math.max(44, window.innerHeight - 44));
		dragPos = { x, y };
		dragHot = isOverBasket(event.clientX, event.clientY);
	}

	function onDragEnd(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId) return;
		const index = dragIndex;
		const hot = dragHot;
		clearDragListeners();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		if (index !== null) {
			suppressClick = true;
			later(0, () => {
				suppressClick = false;
			});
			if (hot) answer(index);
		}
	}

	function onDragCancel(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId) return;
		const wasDragging = dragIndex !== null;
		clearDragListeners();
		dragCandidate = null;
		dragPointerId = null;
		dragIndex = null;
		dragPos = null;
		dragHot = false;
		if (wasDragging) {
			suppressClick = true;
			later(0, () => {
				suppressClick = false;
			});
		}
	}

	function handlePickClick(index: number): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(index);
	}

	// ── B — lift a snack, then serve it with the basket ───────────────────
	function liftOption(index: number): void {
		if (!alive || done || feedback !== null) return;
		selected = selected === index ? null : index;
		playSfx('tap');
	}

	function serveBasket(): void {
		if (!alive || done || feedback !== null) return;
		if (selected === null) return;
		const index = selected;
		if (index === current.answerIndex) resolveCorrect(index);
		else resolveWrong(index);
	}

	// ── C — flick a plate in any direction, or tap it ─────────────────────
	function beginFlick(event: PointerEvent, index: number): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		clearFlickListeners();
		flickCandidate = index;
		flickPointerId = event.pointerId;
		flickStartX = event.clientX;
		flickStartY = event.clientY;
		flickIndex = null;
		window.addEventListener('pointermove', onFlickMove);
		window.addEventListener('pointerup', onFlickEnd);
		window.addEventListener('pointercancel', onFlickCancel);
	}

	function onFlickMove(event: PointerEvent): void {
		if (event.pointerId !== flickPointerId || flickCandidate === null) return;
		if (flickIndex !== null) return;
		const dist = Math.hypot(event.clientX - flickStartX, event.clientY - flickStartY);
		if (dist >= FLICK_PX) flickIndex = flickCandidate;
	}

	function onFlickEnd(event: PointerEvent): void {
		if (event.pointerId !== flickPointerId) return;
		const index = flickIndex;
		clearFlickListeners();
		flickCandidate = null;
		flickPointerId = null;
		flickIndex = null;
		if (index !== null) {
			suppressClick = true;
			later(0, () => {
				suppressClick = false;
			});
			answer(index);
		}
	}

	function onFlickCancel(event: PointerEvent): void {
		if (event.pointerId !== flickPointerId) return;
		const wasFlicking = flickIndex !== null;
		clearFlickListeners();
		flickCandidate = null;
		flickPointerId = null;
		flickIndex = null;
		if (wasFlicking) {
			suppressClick = true;
			later(0, () => {
				suppressClick = false;
			});
		}
	}

	function handleFlickClick(index: number): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(index);
	}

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
			/* dev history conflicts are harmless */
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

	onMount(() => {
		try {
			const initial = new URL(window.location.href).searchParams.get('variant');
			if (isPrototypeKey(initial)) iteration = initial;
		} catch {
			/* keep default A */
		}
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		clearInteractions();
	});

	// ── State panel ─────────────────────────────────────────────────────────
	function boardSummaryLine(b: HealthyDemoBoard): string {
		return boardSummary(b);
	}

	const statePanel = $derived.by(() => {
		const requested = current.options[picked ?? -1] as FoodId | undefined;
		const held =
			iteration === 'B' && selected !== null ? (current.options[selected] as FoodId) : undefined;
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			prompt: done ? '—' : `L${current.level} · ${current.healthy} / ${current.treat}`,
			completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
			choice: done
				? '—'
				: correct && requested
					? `${active.doneVerb} ${requested} ✓`
					: wrongActive && requested
						? `${active.doneVerb} ${requested} · not ${current.answer}`
						: held
							? `${active.holdVerb} ${held}`
							: draggingFood
								? `${active.holdVerb} ${draggingFood}`
								: flickingFood
									? `${active.holdVerb} ${flickingFood}`
									: '—',
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="hc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="hc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done hc-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="hc-win-art" aria-hidden="true">
			<span class="hc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="hc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="hc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn hc-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Healthy choice redesign round 2 (picnic plate iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Healthy choice — picnic plate iterations</h1>
		<p>
			Round 1 picked <strong>A Picnic plate pick</strong>. Round 2 keeps that mechanic and the same
			four demo boards and iterates it three ways — three interaction + sticker/UI takes on the
			sunny picnic, each with its own time of day and input style:
			<strong>A Sunny meadow drag &amp; tap</strong> (morning),
			<strong>B Golden-hour lift &amp; serve</strong>
			(sunset) and <strong>C Starlight flick &amp; tap</strong> (night). Learning goal:
			<strong>{m.healthy_desc()}</strong> Existing shape: two food cards side by side with a
			localized prompt <code>healthy_prompt</code> (<strong class="proto-prompt">
				“{promptText}”
			</strong>), hint
			<code>healthy_hint</code> (<strong class="proto-hint">“{hintText}”</strong>) and food labels
			<code>healthy_&lt;food&gt;</code>. <code>HEALTHY_LEVELS</code> sets the allowed healthy foods
			and treats per level (levels 1–5: 4 early healthy + 4 early treats; levels 6–10: all 8 + 8);
			<code>pickRounds</code> deals <code>HEALTHY_ROUNDS</code> ({HEALTHY_ROUNDS}) healthy + treat
			pairs with shuffled options and the healthy food as the answer. The four demo boards mirror
			levels 1, 4, 7 and 10, derived from <code>HEALTHY_LEVELS</code> + seeded
			<code>pickRounds</code>
			and validated at module load by <code>DEMO_BOARDS</code> + <code>validateDemoBoards()</code>
			in
			<code>healthy-choice-prototype.ts</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummaryLine(b)}{/each}.
			<strong>A Sunny meadow drag &amp; tap</strong> — drag a snack from its plate into the wicker
			basket, or tap the plate; the right snack gets a honey ring, a hop, 6 sparks, lands in the
			basket with ✓ and Bunny hops. <strong>B Golden-hour lift &amp; serve</strong> — tap a snack to
			lift it with a honey glow, then tap the glowing basket to serve it; the right snack packs with
			a honey ring, 6 sparks, ✓ and a Bunny hop. <strong>C Starlight flick &amp; tap</strong> —
			flick a glowing plate in any direction or tap it under moon and stars; the right snack
			launches with a honey ring, 6 sparks, lands in the basket with ✓ and Bunny hops. Every right
			answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a
			character hop,
			<code>playSfx('correct')</code>, a 140 ms honey-pip fill (instant under reduced motion) and a
			1040 ms correct hold (the board advances when the hold ends); every wrong answer gives
			localized
			<code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and
			a 900 ms lock (no fail state, misses counted). The 4th-board win card mounts
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), shows realistic apple + watermelon <code>FruitArt</code>
			stickers in a dashed frame, 3 stars and localized Play again. Shared art only:
			<code>FoodArt</code>
			(16 foods), <code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code>
			(<code>fruit.apple</code>, <code>fruit.watermelon</code>), <code>LumiSun</code> and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages. Play
			all three — drag, lift &amp; serve, flick &amp; tap — then pick the one that feels best.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Healthy choice picnic iterations">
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
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.healthy_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips hc-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip hc-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<div class="hc-quest">
					<p class="hc-prompt">{promptText}</p>
					<p class="hc-hint">{hintText}</p>
				</div>
				<p class="hc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunny meadow drag & tap (mm-) ─────────────────────── -->
				<div
					class="hc-stage mm-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected=""
					data-growth={growth}
					data-dragging={draggingFood ?? ''}
					data-drag-hot={dragHot ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="mm-sky" aria-hidden="true">
							<span class="mm-sun"><LumiSun size="3.4rem" /></span>
							<span class="mm-cloud mm-cloud-1"></span>
							<span class="mm-cloud mm-cloud-2"></span>
							<span class="mm-cloud mm-cloud-3"></span>
							<span class="mm-hill mm-hill-1"></span>
							<span class="mm-hill mm-hill-2"></span>
							<span class="mm-hill mm-hill-3"></span>
							<span class="mm-meadow"></span>
							<span class="mm-butterfly mm-butterfly-1"></span>
							<span class="mm-butterfly mm-butterfly-2"></span>
							<span class="mm-butterfly mm-butterfly-3"></span>
						</div>
						<div class="mm-top">
							<div class="mm-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="mm-bunny-bib"></span>
							</div>
							<div
								class="mm-basket"
								class:packed={correct}
								class:hot={dragHot}
								data-drop="basket"
								aria-hidden="true"
							>
								<span class="mm-basket-handle"></span>
								<span class="mm-basket-cloth"></span>
								<span class="mm-basket-body"></span>
								<span class="mm-basket-treat">
									{#if correct}<FoodArt food={current.answer} i={board} />{/if}
								</span>
								<span class="mm-basket-check">✓</span>
								<span class="mm-basket-target">Drop here</span>
							</div>
						</div>
						<div class="mm-blanket">
							<div class="mm-plates" role="group" aria-label={promptText}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === current.answerIndex}
									{@const hitWrong = wrongActive && i === wrongIndex}
									{@const isDragging = dragIndex === i && feedback === null}
									<button
										type="button"
										class="mm-pick"
										class:good={chosen}
										class:wrong={hitWrong}
										class:dragging={isDragging}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onpointerdown={(event) => beginDrag(event, i)}
										onclick={() => handlePickClick(i)}
									>
										<span class="mm-plate" aria-hidden="true">
											<span class="mm-plate-rim"></span>
											<span class="mm-plate-shine"></span>
										</span>
										<span class="mm-grab" aria-hidden="true">⋮⋮</span>
										<span class="mm-food"><FoodArt food={option} {i} /></span>
										<span class="mm-label">{labelFor(option)}</span>
										{#if chosen}
											{@render sparks('mm-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="mm-flower mm-flower-1" aria-hidden="true"></span>
						<span class="mm-flower mm-flower-2" aria-hidden="true"></span>
						<span class="mm-flower mm-flower-3" aria-hidden="true"></span>
						<span class="mm-tuft mm-tuft-1" aria-hidden="true"></span>
						<span class="mm-tuft mm-tuft-2" aria-hidden="true"></span>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Golden-hour lift & serve (gh-) ───────────────────── -->
				<div
					class="hc-stage gh-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected={liftedFood ?? ''}
					data-growth={growth}
					data-lifted={liftedFood ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gh-sky" aria-hidden="true">
							<span class="gh-sun"><span class="gh-sun-glow"></span></span>
							<span class="gh-cloud gh-cloud-1"></span>
							<span class="gh-cloud gh-cloud-2"></span>
							<span class="gh-hill gh-hill-1"></span>
							<span class="gh-hill gh-hill-2"></span>
							<span class="gh-grass"></span>
							<span class="gh-firefly gh-firefly-1"></span>
							<span class="gh-firefly gh-firefly-2"></span>
							<span class="gh-firefly gh-firefly-3"></span>
							<span class="gh-firefly gh-firefly-4"></span>
						</div>
						<div class="gh-lights" aria-hidden="true">
							{#each LIGHTS as bulb (bulb)}
								<span class="gh-bulb" style={`--i:${bulb};`}></span>
							{/each}
						</div>
						<div class="gh-top">
							<div class="gh-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="gh-crown"><i></i><i></i><i></i></span>
							</div>
							<button
								type="button"
								class="gh-basket"
								class:ready={selected !== null && feedback === null}
								class:good={correct}
								class:wrong={wrongActive}
								disabled={feedback !== null}
								aria-label="Picnic basket"
								data-drop="basket"
								onclick={serveBasket}
							>
								<span class="gh-basket-handle" aria-hidden="true"></span>
								<span class="gh-basket-cloth" aria-hidden="true"></span>
								<span class="gh-basket-body" aria-hidden="true"></span>
								<span class="gh-basket-treat" aria-hidden="true">
									{#if correct}<FoodArt food={current.answer} i={board} />{/if}
								</span>
								<span class="gh-basket-check" aria-hidden="true">✓</span>
								<span class="gh-basket-badge" aria-hidden="true">
									{correct ? '✓' : selected !== null && feedback === null ? '↑' : ''}
								</span>
								{#if correct}
									{@render sparks('gh-burst')}
								{/if}
							</button>
						</div>
						<div class="gh-blanket">
							<span class="gh-lantern" aria-hidden="true">
								<span class="gh-lantern-glow"></span>
							</span>
							<div class="gh-plates" role="group" aria-label={promptText}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === current.answerIndex}
									{@const hitWrong = wrongActive && i === wrongIndex}
									{@const lifted = selected === i && feedback === null}
									<button
										type="button"
										class="gh-plate"
										class:selected={lifted}
										class:good={chosen}
										class:wrong={hitWrong}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										aria-pressed={lifted}
										onclick={() => liftOption(i)}
									>
										<span class="gh-dish" aria-hidden="true">
											<span class="gh-dish-rim"></span>
											<span class="gh-dish-glow"></span>
										</span>
										<span class="gh-food"><FoodArt food={option} {i} /></span>
										<span class="gh-label">{labelFor(option)}</span>
										<span class="gh-lift-tag" aria-hidden="true">{lifted ? '↑ Lifted' : ''}</span>
										{#if chosen}
											{@render sparks('gh-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Starlight flick & tap (sl-) ──────────────────────── -->
				<div
					class="hc-stage sl-stage"
					class:lit={correct}
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
					data-selected=""
					data-growth={growth}
					data-flicking={flickingFood ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sl-sky" aria-hidden="true">
							<span class="sl-moon"></span>
							{#each STARS as star, index (index)}
								<span class="sl-star" style={`--sx:${star.x}; --sy:${star.y}; --sd:${star.d}ms;`}
								></span>
							{/each}
							<span class="sl-shooting"></span>
							<span class="sl-cloud sl-cloud-1"></span>
							<span class="sl-hill sl-hill-1"></span>
							<span class="sl-hill sl-hill-2"></span>
							<span class="sl-grass"></span>
							<span class="sl-firefly sl-firefly-1"></span>
							<span class="sl-firefly sl-firefly-2"></span>
							<span class="sl-firefly sl-firefly-3"></span>
							<span class="sl-firefly sl-firefly-4"></span>
						</div>
						<div class="sl-top">
							<div class="sl-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="sl-nightcap"></span>
							</div>
							<div class="sl-basket" class:packed={correct} data-drop="basket" aria-hidden="true">
								<span class="sl-basket-handle"></span>
								<span class="sl-basket-cloth"></span>
								<span class="sl-basket-body"></span>
								<span class="sl-basket-fairy sl-basket-fairy-1"></span>
								<span class="sl-basket-fairy sl-basket-fairy-2"></span>
								<span class="sl-basket-fairy sl-basket-fairy-3"></span>
								<span class="sl-basket-treat">
									{#if correct}<FoodArt food={current.answer} i={board} />{/if}
								</span>
								<span class="sl-basket-check">✓</span>
							</div>
						</div>
						<div class="sl-blanket">
							<span class="sl-lantern sl-lantern-1" aria-hidden="true">
								<span class="sl-lantern-glow"></span>
							</span>
							<span class="sl-lantern sl-lantern-2" aria-hidden="true">
								<span class="sl-lantern-glow"></span>
							</span>
							<div class="sl-plates" role="group" aria-label={promptText}>
								{#each current.options as option, i (option)}
									{@const chosen = correct && i === current.answerIndex}
									{@const hitWrong = wrongActive && i === wrongIndex}
									{@const isFlicking = flickIndex === i && feedback === null}
									<button
										type="button"
										class="sl-pick"
										class:flicking={isFlicking}
										class:good={chosen}
										class:wrong={hitWrong}
										data-index={i}
										data-food={option}
										disabled={feedback !== null}
										aria-label={labelFor(option)}
										onpointerdown={(event) => beginFlick(event, i)}
										onclick={() => handleFlickClick(i)}
									>
										<span class="sl-plate" aria-hidden="true">
											<span class="sl-plate-rim"></span>
											<span class="sl-plate-halo"></span>
										</span>
										<span class="sl-food"><FoodArt food={option} {i} /></span>
										<span class="sl-label">{labelFor(option)}</span>
										<span class="sl-swipe-trail" aria-hidden="true"></span>
										{#if chosen}
											{@render sparks('sl-burst')}
										{/if}
									</button>
								{/each}
							</div>
						</div>
						<span class="sl-tuft sl-tuft-1" aria-hidden="true"></span>
						<span class="sl-tuft sl-tuft-2" aria-hidden="true"></span>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback hc-feedback"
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

	<section class="proto-tray" aria-label="Shared art in Healthy choice">
		<h2>
			Shared art reused
			<small>
				16 <code>FoodArt</code> foods fill the plates and baskets; the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the picnic guest in all three iterations; <code>LumiSun</code>
				lights the morning meadow; the win card uses <code>FruitArt</code> (<code>
					fruit.apple
				</code>,
				<code>fruit.watermelon</code>) and <code>Confetti</code> — no new art keys or messages in this
				interaction + sticker/UI round
			</small>
		</h2>
		<div class="cue-grid">
			{#each PROTOTYPE_FOODS as food, index (food)}
				<figure class="cue-item" data-food={food}>
					<span class="cue-art"><FoodArt {food} i={index} /></span>
					<figcaption>
						<code>FoodArt · {food}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && dragIndex !== null && dragPos && !done && feedback === null}
	<div
		class="mm-ghost"
		style={`left:${dragPos.x}px; top:${dragPos.y}px;`}
		aria-hidden="true"
		data-food={current.options[dragIndex]}
	>
		<span class="mm-ghost-art"><FoodArt food={current.options[dragIndex]} i={dragIndex} /></span>
		<span class="mm-ghost-label">{labelFor(current.options[dragIndex])}</span>
	</div>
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

<svelte:window onkeydown={onSwitcherKey} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 66rem;
		margin: 0 auto;
		padding: 0 0.85rem 4rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem 1.15rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 94% 8%, rgba(245, 166, 35, 0.16) 0, transparent 34%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.45rem 1.1rem rgba(150, 110, 60, 0.1);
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
		margin: 0.45rem 0 0.35rem;
		font-size: 1.7rem;
		line-height: 1.15;
	}

	.proto-banner p {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.52;
		font-size: 0.9rem;
	}

	.proto-banner strong {
		color: var(--ink);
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
		padding: 0.62rem 0.72rem;
		border-radius: 1.1rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.6rem;
		transition: 160ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		border-color: #f0c890;
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: linear-gradient(160deg, #fff6e2, #fff1dc);
		box-shadow: 0 0.32rem 0.85rem rgba(245, 166, 35, 0.24);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffbf4d, #f5a623);
		box-shadow: 0 0.16rem 0 #c4841a;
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
		margin-top: 0.2rem;
		font-size: 0.72rem;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.75rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 1rem 1.15rem 0.85rem;
		min-width: 0;
		border-width: 2px;
		border-color: #efdcc2;
		background: linear-gradient(180deg, #fffdf7, #fffbf2);
		box-shadow: 0 0.55rem 1.4rem rgba(122, 84, 52, 0.11);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.12rem 0 0.12rem;
		text-align: center;
		font-size: 1.55rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.35rem;
		max-width: 37rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.8rem;
		line-height: 1.4;
	}

	.hc-pips {
		margin: 0.35rem 0 0.45rem;
	}

	.hc-pips .hc-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition: 180ms ease;
	}

	.hc-pips .hc-pip.full {
		transform: scale(1.14);
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.55);
	}

	.hc-quest {
		margin: 0.3rem auto 0.35rem;
		max-width: 37rem;
		padding: 0.62rem 1rem 0.58rem;
		border-radius: 1.2rem;
		border: 2px solid #f4dfbd;
		background:
			radial-gradient(circle at 8% 20%, rgba(245, 166, 35, 0.18) 0, transparent 32%),
			linear-gradient(180deg, #fff8e8, #fff3dd);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0.22rem 0.5rem rgba(160, 110, 40, 0.08);
	}

	.hc-prompt {
		margin: 0;
		text-align: center;
		font-size: 1.48rem;
		font-weight: 900;
		color: var(--ink);
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.hc-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 600;
		color: #87684a;
		line-height: 1.35;
	}

	.hc-helper {
		margin: 0.35rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		border: 1.5px dashed rgba(196, 132, 26, 0.35);
		transition: 180ms ease;
	}

	.hc-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
		border-color: rgba(93, 168, 95, 0.45);
		border-style: solid;
	}

	.hc-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
		border-color: rgba(228, 87, 79, 0.45);
		border-style: solid;
	}

	/* ── Shared mechanics chrome ───────────────────────────────────────────── */
	.hc-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.hc-stage button {
		-webkit-tap-highlight-color: transparent;
		font-family: inherit;
	}

	.hc-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		display: block;
		width: 0.55rem;
		height: 0.55rem;
		z-index: 9;
		pointer-events: none;
	}

	.hc-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0 0 0 1px rgba(255, 255, 255, 0.75),
			0 0 0.45rem rgba(255, 214, 74, 0.8);
		animation: hc-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.hc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.hc-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes hc-spark-fly {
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

	.feedback {
		min-height: 2.4rem;
		margin: 0.45rem 0 0;
		transition: 180ms ease;
	}

	.hc-done .btn {
		margin-top: 0.25rem;
	}

	/* ── Shared bunny wrappers / hops ─────────────────────────────────────── */
	.mm-bunny,
	.gh-bunny,
	.sl-bunny {
		position: relative;
		flex: none;
	}

	.mm-bunny :global(svg),
	.gh-bunny :global(svg),
	.sl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-bunny.hop,
	.gh-bunny.hop,
	.sl-bunny.hop {
		animation: hc-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hc-bunny-hop {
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

	@keyframes hc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes hc-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hc-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.36rem) rotate(6deg);
		}
		70% {
			transform: translate(-0.25rem, -0.58rem) rotate(-4deg);
		}
	}

	@keyframes hc-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.66rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.02);
		}
	}

	@keyframes hc-wobble {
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
			transform: translateX(-0.26rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(2deg);
		}
	}

	@keyframes hc-basket-pop {
		0% {
			transform: scale(1) rotate(0);
		}
		35% {
			transform: scale(1.1) rotate(-4deg);
		}
		65% {
			transform: scale(1.04) rotate(3deg);
		}
		100% {
			transform: scale(1.05) rotate(0);
		}
	}

	@keyframes hc-star-pop {
		0% {
			opacity: 0;
			transform: scale(0.2) rotate(-30deg);
		}
		70% {
			opacity: 1;
			transform: scale(1.25) rotate(8deg);
		}
		100% {
			opacity: 1;
			transform: scale(1) rotate(0);
		}
	}

	@keyframes hc-twinkle {
		0%,
		100% {
			opacity: 0.45;
			transform: scale(0.86);
		}
		50% {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes hc-firefly-float {
		0%,
		100% {
			opacity: 0.2;
			transform: translate(0, 0) scale(0.85);
		}
		40% {
			opacity: 1;
			transform: translate(0.5rem, -0.7rem) scale(1.1);
		}
		70% {
			opacity: 0.7;
			transform: translate(-0.35rem, -1rem) scale(1);
		}
	}

	@keyframes hc-lantern-glow {
		0%,
		100% {
			opacity: 0.65;
			transform: scale(0.95);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	/* ── A — Sunny meadow drag & tap (mm-) ─────────────────────────────────── */
	.hc-stage.mm-stage {
		background:
			radial-gradient(circle at 30% 4%, rgba(255, 255, 255, 0.5) 0, transparent 26%),
			linear-gradient(
				180deg,
				#6fbdf0 0,
				#9bd5f8 1.6rem,
				#d6efff 3.4rem,
				#c4e6b0 5.2rem,
				#8fc86b 7.6rem,
				#6fae52 100%
			);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #cfe3bd;
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.3),
			0 0.6rem 1.4rem rgba(70, 110, 50, 0.18);
		min-height: 25rem;
	}

	.mm-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.mm-sun {
		position: absolute;
		top: 0.6rem;
		right: 25%;
		width: 3.4rem;
		height: 3.4rem;
		display: block;
		filter: drop-shadow(0 0 0.8rem rgba(255, 220, 110, 0.9));
	}

	.mm-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		box-shadow:
			1.2rem 0.3rem 0 -0.15rem #ffffff,
			-1rem 0.32rem 0 -0.22rem #ffffff;
		animation: hc-cloud-drift 12s ease-in-out infinite alternate;
	}

	.mm-cloud-1 {
		top: 1.05rem;
		left: 25%;
		width: 3.7rem;
	}

	.mm-cloud-2 {
		top: 2.25rem;
		left: 47%;
		width: 2.6rem;
		height: 0.8rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.mm-cloud-3 {
		top: 0.72rem;
		left: 58%;
		width: 2.1rem;
		height: 0.7rem;
		opacity: 0.85;
		animation-duration: 17s;
		animation-delay: -4s;
	}

	.mm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.mm-hill-1 {
		top: 3.3rem;
		left: -10%;
		width: 62%;
		height: 4.4rem;
		background: linear-gradient(180deg, #b9e08f, #a4d47c);
	}

	.mm-hill-2 {
		top: 2.85rem;
		right: -12%;
		width: 68%;
		height: 5rem;
		background: linear-gradient(180deg, #a6d77e, #8cc466);
	}

	.mm-hill-3 {
		top: 4rem;
		left: 30%;
		width: 52%;
		height: 3.7rem;
		background: #97ce72;
	}

	.mm-meadow {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.1rem;
		bottom: 0;
		background:
			radial-gradient(circle at 20% 80%, rgba(255, 255, 255, 0.16) 0 2px, transparent 3px) 0 0 /
				1.7rem 1.7rem,
			linear-gradient(180deg, #95cd70, #78b65a 58%, #63a049);
	}

	.mm-butterfly {
		position: absolute;
		width: 0.95rem;
		height: 0.7rem;
		animation: hc-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.mm-butterfly::before,
	.mm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.mm-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.mm-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #fff3dd;
	}

	.mm-butterfly-1 {
		top: 4.9rem;
		left: 35%;
	}

	.mm-butterfly-2 {
		top: 5.5rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.mm-butterfly-3 {
		top: 5.15rem;
		left: 12%;
		animation-delay: -2s;
		animation-duration: 3.1s;
	}

	.mm-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		height: 6.9rem;
		padding: 0.05rem 0.7rem 0;
		pointer-events: none;
	}

	.mm-bunny {
		width: 5rem;
		height: 5rem;
		margin-top: 0.15rem;
		filter: drop-shadow(0 0.3rem 0.35rem rgba(40, 70, 25, 0.28));
	}

	.mm-bunny-bib {
		position: absolute;
		left: 50%;
		bottom: -0.12rem;
		width: 2.2rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.7rem 0.7rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.28rem, #fff7ec 0.28rem 0.56rem);
		border: 1px solid rgba(120, 60, 30, 0.25);
		box-shadow: 0 0.12rem 0.2rem rgba(60, 60, 20, 0.2);
	}

	.mm-basket {
		position: relative;
		width: 6.2rem;
		height: 5.1rem;
		margin-top: 0.1rem;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(80, 45, 15, 0.3));
		transition: 180ms ease;
	}

	.mm-basket-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.2rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border: 0.36rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		transition: 180ms ease;
	}

	.mm-basket-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.5rem;
		height: 0.95rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.25);
		z-index: 2;
	}

	.mm-basket-body {
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		top: 2.1rem;
		bottom: 0;
		border-radius: 0.45rem 0.45rem 1.05rem 1.05rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 70, 25, 0.18) 0 0.42rem,
				transparent 0.42rem 0.84rem
			),
			repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 230, 190, 0.3),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.3);
		transition: 180ms ease;
	}

	.mm-basket-treat {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		width: 2.9rem;
		height: 2.9rem;
		transform: translateX(-50%);
		z-index: 3;
		opacity: 0;
		transition: 180ms ease;
	}

	.mm-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-basket-check {
		position: absolute;
		right: -0.35rem;
		bottom: -0.3rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.3);
		opacity: 0;
		transform: scale(0.5);
		transition: 180ms ease;
	}

	.mm-basket-target {
		position: absolute;
		left: 50%;
		bottom: -0.7rem;
		transform: translateX(-50%);
		white-space: nowrap;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #7a4a12;
		background: rgba(255, 246, 226, 0.95);
		border: 1.5px dashed #f5a623;
		border-radius: 999px;
		padding: 0.06rem 0.45rem;
		opacity: 0.95;
		transition: 180ms ease;
	}

	.mm-basket.hot {
		transform: scale(1.1);
		filter: drop-shadow(0 0 0.7rem rgba(245, 166, 35, 0.95))
			drop-shadow(0 0.35rem 0.4rem rgba(80, 45, 15, 0.3));
	}

	.mm-basket.hot .mm-basket-body {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.3);
	}

	.mm-basket.hot .mm-basket-handle {
		border-color: #f5a623;
	}

	.mm-basket.hot .mm-basket-target,
	.mm-basket.packed .mm-basket-target {
		opacity: 0;
	}

	.mm-basket.packed {
		animation: hc-basket-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mm-basket.packed .mm-basket-treat {
		opacity: 1;
	}

	.mm-basket.packed .mm-basket-check {
		opacity: 1;
		transform: scale(1);
	}

	.mm-blanket {
		position: relative;
		z-index: 2;
		margin: 0.5rem 0.55rem 0.35rem;
		padding: 0.95rem 0.7rem 0.85rem;
		border-radius: 1.35rem;
		border: 2px solid #f3dcc2;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.24) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.24) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff7e6;
		box-shadow:
			0 0.4rem 0.85rem rgba(50, 80, 25, 0.26),
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.35);
	}

	.mm-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.55rem, 2vw, 0.9rem);
		max-width: 31rem;
		margin: 0 auto;
	}

	.mm-pick {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 10.6rem;
		padding: 0.7rem 0.5rem 0.6rem;
		border: 3px solid #ead9bd;
		border-radius: 1.4rem;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 58%, #f3e3c8 100%);
		box-shadow:
			0 0.3rem 0 #d9c2a0,
			0 0.5rem 0.75rem rgba(90, 55, 20, 0.2);
		color: inherit;
		cursor: grab;
		touch-action: none;
		transition: 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.mm-pick:not(.dragging):hover:not(:disabled) {
		transform: translateY(-4px);
		border-color: #f0c890;
		box-shadow:
			0 0.42rem 0 #d9c2a0,
			0 0.75rem 1.05rem rgba(90, 55, 20, 0.24);
	}

	.mm-pick:not(.dragging):hover:not(:disabled) .mm-food {
		transform: translateY(-0.18rem) scale(1.05);
	}

	.mm-pick:active:not(:disabled) {
		cursor: grabbing;
		transform: translateY(-1px) scale(0.99);
	}

	.mm-pick:disabled {
		cursor: default;
	}

	.mm-plate {
		position: absolute;
		inset: 0.36rem;
		border-radius: 1.05rem;
		pointer-events: none;
	}

	.mm-plate-rim {
		position: absolute;
		inset: 0;
		border-radius: 1.05rem;
		border: 2px solid #f2e4cf;
		box-shadow: inset 0 0 0.6rem rgba(255, 255, 255, 0.85);
	}

	.mm-plate-shine {
		position: absolute;
		left: 14%;
		top: 12%;
		width: 32%;
		height: 18%;
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 255, 255, 0.9), transparent 70%);
		opacity: 0.8;
	}

	.mm-grab {
		position: absolute;
		top: 0.52rem;
		right: 0.62rem;
		font-size: 0.72rem;
		letter-spacing: -0.12em;
		color: #c2a27a;
		z-index: 2;
		pointer-events: none;
	}

	.mm-food {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		pointer-events: none;
		transition: 180ms ease;
	}

	.mm-food :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-label,
	.gh-label,
	.sl-label {
		position: relative;
		z-index: 2;
		padding: 0.1rem 0.62rem;
		border-radius: 999px;
		background: #fff3dd;
		border: 2px solid #f0dfc8;
		color: var(--ink);
		font-size: 1.02rem;
		font-weight: 800;
		line-height: 1.3;
		text-align: center;
		transition: 180ms ease;
	}

	.mm-pick.dragging {
		opacity: 0.42;
		transform: scale(0.95);
		border-style: dashed;
		cursor: grabbing;
	}

	.mm-pick.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.24);
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mm-pick.good .mm-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.mm-pick.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.mm-flower {
		position: absolute;
		z-index: 2;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.46rem 0 0 -0.14rem #ffffff,
			-0.46rem 0 0 -0.14rem #ffffff,
			0 0.46rem 0 -0.14rem #ffffff,
			0 -0.46rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.mm-flower-1 {
		left: 0.75rem;
		bottom: 0.65rem;
	}

	.mm-flower-2 {
		right: 0.85rem;
		bottom: 0.7rem;
	}

	.mm-flower-3 {
		top: 5.05rem;
		right: 30%;
		background: radial-gradient(circle, #fff3dd 0 30%, #f5a623 32% 100%);
	}

	.mm-tuft {
		position: absolute;
		z-index: 1;
		bottom: 0.25rem;
		width: 1.3rem;
		height: 1rem;
		border-radius: 50% 50% 0 0;
		border-top: 3px solid #4f8a3c;
		opacity: 0.7;
		pointer-events: none;
	}

	.mm-tuft-1 {
		left: 22%;
	}

	.mm-tuft-2 {
		right: 24%;
	}

	.mm-ghost {
		position: fixed;
		z-index: 90;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 5.4rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1.1rem;
		border: 3px solid #f5a623;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 58%, #ffe7bd 100%);
		box-shadow:
			0 0.6rem 1.1rem rgba(80, 50, 20, 0.3),
			0 0 0 0.35rem rgba(245, 166, 35, 0.25);
		pointer-events: none;
		transform: translate(-50%, -72%) rotate(-6deg) scale(1.06);
		opacity: 0.96;
	}

	.mm-ghost-art {
		display: block;
		width: 3.7rem;
		height: 3.7rem;
	}

	.mm-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mm-ghost-label {
		font-size: 0.8rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.1;
	}

	/* ── B — Golden-hour lift & serve (gh-) ────────────────────────────────── */
	.hc-stage.gh-stage {
		background: linear-gradient(
			180deg,
			#2f2159 0,
			#4b2967 1.7rem,
			#8f3a6b 3.6rem,
			#cf5a63 5.4rem,
			#ef8a58 7rem,
			#ffc56f 8.8rem,
			#7c8f4c 10.2rem,
			#55703a 100%
		);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #e3ad74;
		box-shadow:
			inset 0 0 2.6rem rgba(255, 170, 90, 0.24),
			0 0.6rem 1.4rem rgba(80, 40, 35, 0.28);
		min-height: 25rem;
	}

	.gh-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.gh-sun {
		position: absolute;
		top: 3.25rem;
		left: 50%;
		width: 6rem;
		height: 6rem;
		margin-left: -3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 38%, #fff7cd, #ffd166 48%, #ff9d3c 82%, #f47b3a);
		box-shadow:
			0 0 3rem 0.9rem rgba(255, 170, 80, 0.6),
			0 0 6rem 1.6rem rgba(255, 130, 90, 0.32);
		animation: hc-sun-pulse 4.2s ease-in-out infinite;
	}

	.gh-sun-glow {
		position: absolute;
		inset: -1.4rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 220, 140, 0.35), transparent 68%);
	}

	.gh-cloud {
		position: absolute;
		height: 0.85rem;
		border-radius: 999px;
		background: #ffd9b8;
		opacity: 0.55;
		box-shadow:
			1.05rem 0.25rem 0 -0.12rem #ffd9b8,
			-0.9rem 0.28rem 0 -0.18rem #ffd9b8;
		animation: hc-cloud-drift 14s ease-in-out infinite alternate;
	}

	.gh-cloud-1 {
		top: 1.5rem;
		left: 8%;
		width: 3.4rem;
	}

	.gh-cloud-2 {
		top: 2.6rem;
		right: 9%;
		width: 2.6rem;
		height: 0.7rem;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.gh-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gh-hill-1 {
		top: 6.3rem;
		left: -12%;
		width: 64%;
		height: 4.2rem;
		background: #6b2f5a;
	}

	.gh-hill-2 {
		top: 5.75rem;
		right: -14%;
		width: 70%;
		height: 4.9rem;
		background: #52274c;
	}

	.gh-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 9.4rem;
		bottom: 0;
		background:
			radial-gradient(circle at 20% 80%, rgba(255, 220, 130, 0.22) 0 2px, transparent 3px) 0 0 /
				1.8rem 1.8rem,
			linear-gradient(180deg, #8b9a4c, #5a733a 62%, #44592e);
	}

	.gh-firefly {
		position: absolute;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #fff2a8;
		box-shadow:
			0 0 0.3rem 0.12rem rgba(255, 232, 140, 0.9),
			0 0 0.9rem 0.25rem rgba(255, 200, 90, 0.45);
		animation: hc-firefly-float 3.6s ease-in-out infinite;
	}

	.gh-firefly-1 {
		top: 8.6rem;
		left: 14%;
	}

	.gh-firefly-2 {
		top: 10.2rem;
		left: 84%;
		animation-delay: -1.1s;
		animation-duration: 4.2s;
	}

	.gh-firefly-3 {
		top: 12.6rem;
		left: 8%;
		animation-delay: -2.2s;
		animation-duration: 3.2s;
	}

	.gh-firefly-4 {
		top: 11.4rem;
		left: 72%;
		animation-delay: -0.6s;
		animation-duration: 4.6s;
	}

	.gh-lights {
		position: absolute;
		z-index: 4;
		top: 0.1rem;
		left: 5%;
		right: 5%;
		height: 3rem;
		pointer-events: none;
	}

	.gh-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.5rem;
		height: 2.35rem;
		border-top: 2px solid rgba(255, 236, 200, 0.5);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.gh-bulb {
		position: absolute;
		width: 0.5rem;
		height: 0.6rem;
		border-radius: 50% 50% 55% 55%;
		background: #ffe08a;
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 214, 110, 0.85);
		animation: hc-twinkle 1.9s ease-in-out infinite;
		animation-delay: calc(var(--i) * -0.23s);
	}

	.gh-bulb:nth-child(1) {
		left: 4%;
		top: 1.05rem;
	}

	.gh-bulb:nth-child(2) {
		left: 16%;
		top: 1.72rem;
		background: #ffd0b0;
	}

	.gh-bulb:nth-child(3) {
		left: 29%;
		top: 2.15rem;
		background: #fff3dd;
	}

	.gh-bulb:nth-child(4) {
		left: 42%;
		top: 2.36rem;
	}

	.gh-bulb:nth-child(5) {
		left: 55%;
		top: 2.36rem;
		background: #ffd0b0;
	}

	.gh-bulb:nth-child(6) {
		left: 68%;
		top: 2.15rem;
		background: #fff3dd;
	}

	.gh-bulb:nth-child(7) {
		left: 81%;
		top: 1.72rem;
	}

	.gh-bulb:nth-child(8) {
		left: 93%;
		top: 1.05rem;
		background: #ffd0b0;
	}

	.gh-top {
		position: relative;
		z-index: 4;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		height: 6.9rem;
		padding: 0.35rem 0.7rem 0;
		pointer-events: none;
	}

	.gh-bunny {
		width: 4.9rem;
		height: 4.9rem;
		filter: drop-shadow(0 0.3rem 0.4rem rgba(40, 20, 40, 0.35));
	}

	.gh-crown {
		position: absolute;
		left: 50%;
		top: -0.15rem;
		display: flex;
		gap: 0.12rem;
		transform: translateX(-50%) rotate(-4deg);
	}

	.gh-crown i {
		display: block;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #fff7ec;
		box-shadow:
			inset 0 0 0 0.12rem #fff7ec,
			inset 0 0 0 0.24rem #f5a623,
			0 0.1rem 0.2rem rgba(80, 40, 20, 0.3);
	}

	.gh-basket {
		position: relative;
		display: block;
		width: 6.4rem;
		height: 5.5rem;
		margin-top: 0.1rem;
		padding: 0;
		border: none;
		border-radius: 1.1rem;
		background: transparent;
		color: inherit;
		cursor: pointer;
		pointer-events: auto;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(60, 25, 20, 0.38));
		transition: 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.gh-basket:disabled {
		cursor: default;
	}

	.gh-basket-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.3rem;
		height: 2.8rem;
		transform: translateX(-50%);
		border: 0.36rem solid #d39a5c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		transition: 180ms ease;
	}

	.gh-basket-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.55rem;
		height: 0.95rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #fff3dd 0 0.45rem, #e4574f 0.45rem 0.9rem);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 25, 20, 0.3);
		z-index: 2;
	}

	.gh-basket-body {
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		top: 2.15rem;
		bottom: 0;
		border-radius: 0.45rem 0.45rem 1.1rem 1.1rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(60, 25, 10, 0.22) 0 0.42rem,
				transparent 0.42rem 0.84rem
			),
			repeating-linear-gradient(0deg, #b9763f 0 0.44rem, #93562a 0.44rem 0.62rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 226, 180, 0.32),
			0 0.3rem 0.5rem rgba(60, 25, 20, 0.36);
		transition: 180ms ease;
	}

	.gh-basket-treat {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		width: 2.9rem;
		height: 2.9rem;
		transform: translateX(-50%);
		z-index: 3;
		opacity: 0;
		transition: 180ms ease;
	}

	.gh-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gh-basket-check {
		position: absolute;
		right: -0.3rem;
		bottom: -0.28rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.32);
		opacity: 0;
		transform: scale(0.5);
		transition: 180ms ease;
	}

	.gh-basket-badge {
		position: absolute;
		left: -0.3rem;
		top: 0.75rem;
		z-index: 5;
		display: grid;
		place-items: center;
		min-width: 1.55rem;
		height: 1.55rem;
		padding: 0 0.25rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.84rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(120, 70, 20, 0.35);
		opacity: 0;
		transform: scale(0.5);
		transition: 180ms ease;
	}

	.gh-basket.ready {
		transform: translateY(-0.12rem) scale(1.05);
	}

	.gh-basket.ready:hover:not(:disabled) {
		transform: translateY(-0.24rem) scale(1.09);
	}

	.gh-basket.ready .gh-basket-body {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 1.35rem 0.3rem rgba(245, 166, 35, 0.6),
			inset 0 0.2rem 0.3rem rgba(255, 226, 180, 0.32),
			0 0.3rem 0.5rem rgba(60, 25, 20, 0.36);
	}

	.gh-basket.ready .gh-basket-handle {
		border-color: #f5a623;
	}

	.gh-basket.ready .gh-basket-badge,
	.gh-basket.good .gh-basket-badge {
		opacity: 1;
		transform: scale(1);
	}

	.gh-basket.good {
		z-index: 6;
		animation: hc-basket-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-basket.good .gh-basket-body {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0.45rem 0.8rem rgba(60, 25, 20, 0.32);
	}

	.gh-basket.good .gh-basket-handle {
		border-color: #f5a623;
	}

	.gh-basket.good .gh-basket-treat {
		opacity: 1;
	}

	.gh-basket.good .gh-basket-check {
		opacity: 1;
		transform: scale(1);
	}

	.gh-basket.wrong {
		z-index: 6;
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.gh-basket.wrong .gh-basket-body {
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0.5rem rgba(60, 25, 20, 0.36);
	}

	.gh-basket.wrong .gh-basket-handle {
		border-color: #e4574f;
	}

	.gh-basket .hc-burst {
		left: 50%;
		top: 55%;
	}

	.gh-blanket {
		position: relative;
		z-index: 2;
		margin: 0.5rem 0.55rem 0.35rem;
		padding: 1rem 0.7rem 0.95rem;
		border-radius: 1.35rem;
		border: 2px solid #f6d2b0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.72) 0 0.9rem,
				rgba(255, 243, 221, 0.92) 0.9rem 1.8rem
			),
			#fff3dd;
		box-shadow:
			0 0.42rem 0.9rem rgba(50, 22, 24, 0.36),
			inset 0 0 0 0.28rem rgba(255, 240, 210, 0.4);
	}

	.gh-lantern {
		position: absolute;
		left: 0.85rem;
		top: -0.72rem;
		z-index: 5;
		width: 1.2rem;
		height: 1.65rem;
		border-radius: 0.36rem;
		background: linear-gradient(180deg, #fff0b8, #ffb347);
		border: 2px solid #8a5329;
		box-shadow:
			0 0 0.9rem 0.22rem rgba(255, 190, 90, 0.85),
			0 0.2rem 0.35rem rgba(60, 25, 20, 0.4);
	}

	.gh-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.75rem;
		height: 0.3rem;
		transform: translateX(-50%);
		border-radius: 0.24rem 0.24rem 0 0;
		background: #8a5329;
	}

	.gh-lantern-glow {
		position: absolute;
		inset: -0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 120, 0.55), transparent 66%);
		animation: hc-lantern-glow 2.4s ease-in-out infinite;
	}

	.gh-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.55rem, 2vw, 0.9rem);
		max-width: 31rem;
		margin: 0 auto;
	}

	.gh-plate {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 10.6rem;
		padding: 0.7rem 0.5rem 0.85rem;
		border: 3px solid #f0c28c;
		border-radius: 1.4rem;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 56%, #ffe3bd 100%);
		box-shadow:
			0 0.3rem 0 #c88a4e,
			0 0.5rem 0.8rem rgba(60, 25, 20, 0.34);
		color: inherit;
		cursor: pointer;
		transition: 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.gh-plate:not(.selected):hover:not(:disabled) {
		transform: translateY(-4px);
		box-shadow:
			0 0.42rem 0 #c88a4e,
			0 0.75rem 1.05rem rgba(60, 25, 20, 0.4);
	}

	.gh-plate:not(.selected):hover:not(:disabled) .gh-food {
		transform: translateY(-0.18rem) scale(1.05);
	}

	.gh-plate:disabled {
		cursor: default;
	}

	.gh-dish {
		position: absolute;
		inset: 0.36rem;
		border-radius: 1.05rem;
		pointer-events: none;
	}

	.gh-dish-rim {
		position: absolute;
		inset: 0;
		border-radius: 1.05rem;
		border: 2px solid #f6e2c4;
		box-shadow: inset 0 0 0.7rem rgba(255, 255, 255, 0.75);
	}

	.gh-dish-glow {
		position: absolute;
		inset: 12%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.85), transparent 68%);
		opacity: 0;
		transition: 180ms ease;
	}

	.gh-food {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		pointer-events: none;
		transition: 180ms ease;
	}

	.gh-food :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gh-lift-tag {
		position: absolute;
		left: 50%;
		bottom: -0.62rem;
		z-index: 4;
		padding: 0.06rem 0.55rem;
		border-radius: 999px;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		line-height: 1.3;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.35rem rgba(120, 70, 20, 0.3);
		opacity: 0;
		transform: translateX(-50%) scale(0.8);
		transition: 180ms ease;
		pointer-events: none;
	}

	.gh-lift-tag:not(:empty) {
		opacity: 1;
		transform: translateX(-50%) scale(1);
	}

	.gh-plate.selected {
		z-index: 5;
		border-color: #f5a623;
		background: radial-gradient(circle at 50% 42%, #fff9ea 0 56%, #ffd99c 100%);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.34),
			0 0 1.1rem rgba(245, 166, 35, 0.5),
			0 0.5rem 0.85rem rgba(60, 25, 20, 0.34);
	}

	.gh-plate.selected .gh-dish-glow {
		opacity: 0.9;
	}

	.gh-plate.selected .gh-food {
		transform: translateY(-0.55rem) scale(1.1);
		filter: drop-shadow(0 0.5rem 0.45rem rgba(120, 70, 20, 0.38));
	}

	.gh-plate.good {
		z-index: 6;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(60, 25, 20, 0.34);
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-plate.good .gh-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.gh-plate.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.28);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	/* ── C — Starlight flick & tap (sl-) ───────────────────────────────────── */
	.hc-stage.sl-stage {
		background: linear-gradient(
			180deg,
			#0e1433 0,
			#192150 1.9rem,
			#2a2a68 4rem,
			#433c7c 6.4rem,
			#2c4c60 8.8rem,
			#1c3a44 100%
		);
		padding: 0.55rem 0.75rem 0.85rem;
		border-color: #8d90d2;
		box-shadow:
			inset 0 0 2.8rem rgba(120, 130, 255, 0.2),
			0 0.6rem 1.4rem rgba(20, 25, 60, 0.35);
		min-height: 25rem;
	}

	.sl-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sl-moon {
		position: absolute;
		top: 0.85rem;
		right: 23%;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		box-shadow: inset -0.82rem 0.24rem 0 0 #fff2b8;
		filter: drop-shadow(0 0 0.65rem rgba(255, 240, 170, 0.75));
		animation: hc-moon-glow 4s ease-in-out infinite;
	}

	@keyframes hc-moon-glow {
		0%,
		100% {
			opacity: 0.9;
			transform: rotate(-6deg) scale(1);
		}
		50% {
			opacity: 1;
			transform: rotate(-6deg) scale(1.05);
		}
	}

	.sl-star {
		position: absolute;
		left: var(--sx);
		top: var(--sy);
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #fff6d6;
		box-shadow:
			0 0 0.28rem 0.1rem rgba(255, 242, 190, 0.85),
			0 0 0.75rem 0.2rem rgba(200, 210, 255, 0.45);
		animation: hc-twinkle 2.4s ease-in-out infinite;
		animation-delay: var(--sd);
	}

	.sl-shooting {
		position: absolute;
		top: 1.5rem;
		right: 24%;
		width: 4.2rem;
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 246, 214, 0), #fff6d6);
		opacity: 0;
		transform: rotate(-28deg);
		animation: hc-shoot 6.5s ease-in infinite;
	}

	@keyframes hc-shoot {
		0%,
		70% {
			opacity: 0;
			transform: translate(1.6rem, -1rem) rotate(-28deg) scaleX(0.4);
		}
		76% {
			opacity: 1;
		}
		88%,
		100% {
			opacity: 0;
			transform: translate(-3rem, 1.8rem) rotate(-28deg) scaleX(1);
		}
	}

	.sl-cloud {
		position: absolute;
		height: 0.75rem;
		border-radius: 999px;
		background: rgba(130, 140, 210, 0.32);
		box-shadow:
			0.95rem 0.22rem 0 -0.1rem rgba(130, 140, 210, 0.32),
			-0.8rem 0.25rem 0 -0.16rem rgba(130, 140, 210, 0.32);
		animation: hc-cloud-drift 16s ease-in-out infinite alternate;
	}

	.sl-cloud-1 {
		top: 2.3rem;
		left: 19%;
		width: 3.2rem;
	}

	.sl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.sl-hill-1 {
		top: 6.2rem;
		left: -12%;
		width: 62%;
		height: 4.1rem;
		background: #1c2a50;
	}

	.sl-hill-2 {
		top: 5.65rem;
		right: -14%;
		width: 68%;
		height: 4.8rem;
		background: #162140;
	}

	.sl-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 9.3rem;
		bottom: 0;
		background:
			radial-gradient(circle at 20% 80%, rgba(160, 230, 220, 0.14) 0 2px, transparent 3px) 0 0 /
				1.9rem 1.9rem,
			linear-gradient(180deg, #2b5a55, #17383c 62%, #102b30);
	}

	.sl-firefly {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #d8ffb0;
		box-shadow:
			0 0 0.3rem 0.12rem rgba(200, 255, 160, 0.85),
			0 0 0.9rem 0.24rem rgba(150, 230, 170, 0.4);
		animation: hc-firefly-float 4s ease-in-out infinite;
	}

	.sl-firefly-1 {
		top: 8.7rem;
		left: 12%;
	}

	.sl-firefly-2 {
		top: 10.4rem;
		left: 86%;
		animation-delay: -1.3s;
		animation-duration: 4.6s;
	}

	.sl-firefly-3 {
		top: 12.4rem;
		left: 7%;
		animation-delay: -2.4s;
		animation-duration: 3.5s;
	}

	.sl-firefly-4 {
		top: 11.5rem;
		left: 74%;
		animation-delay: -0.7s;
		animation-duration: 5s;
	}

	.sl-top {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		height: 6.9rem;
		padding: 0.15rem 0.7rem 0;
		pointer-events: none;
	}

	.sl-bunny {
		width: 4.9rem;
		height: 4.9rem;
		filter: drop-shadow(0 0.3rem 0.45rem rgba(5, 10, 35, 0.55));
	}

	.sl-nightcap {
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 2rem;
		height: 1.2rem;
		transform: translateX(-50%) rotate(-6deg);
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 0.32rem, #ffe7b8 0.32rem 0.64rem);
		box-shadow: 0 0.12rem 0.25rem rgba(5, 10, 35, 0.45);
		z-index: 2;
	}

	.sl-nightcap::after {
		content: '';
		position: absolute;
		right: -0.28rem;
		top: -0.16rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #fff7ec;
		box-shadow: 0 0 0.3rem rgba(255, 240, 200, 0.8);
	}

	.sl-basket {
		position: relative;
		width: 6.2rem;
		height: 5.1rem;
		margin-top: 0.15rem;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0.35rem 0.45rem rgba(5, 10, 35, 0.55));
		transition: 180ms ease;
	}

	.sl-basket-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 3.2rem;
		height: 2.7rem;
		transform: translateX(-50%);
		border: 0.36rem solid #b98a5a;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.sl-basket-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.5rem;
		height: 0.95rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #ffd166 0 0.5rem, #2a3263 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(5, 10, 35, 0.4);
		z-index: 2;
	}

	.sl-basket-body {
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		top: 2.1rem;
		bottom: 0;
		border-radius: 0.45rem 0.45rem 1.05rem 1.05rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(20, 12, 40, 0.24) 0 0.42rem,
				transparent 0.42rem 0.84rem
			),
			repeating-linear-gradient(0deg, #b6804c 0 0.44rem, #8e5c32 0.44rem 0.62rem);
		box-shadow:
			inset 0 0.2rem 0.3rem rgba(255, 226, 180, 0.25),
			0 0.3rem 0.5rem rgba(5, 10, 35, 0.5);
		transition: 180ms ease;
	}

	.sl-basket-fairy {
		position: absolute;
		z-index: 4;
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		background: #ffe08a;
		box-shadow: 0 0 0.45rem 0.14rem rgba(255, 214, 110, 0.85);
		animation: hc-twinkle 2.1s ease-in-out infinite;
	}

	.sl-basket-fairy-1 {
		left: 0.8rem;
		top: 2.05rem;
	}

	.sl-basket-fairy-2 {
		left: 50%;
		top: 1.85rem;
		margin-left: -0.19rem;
		animation-delay: -0.7s;
	}

	.sl-basket-fairy-3 {
		right: 0.8rem;
		top: 2.05rem;
		animation-delay: -1.4s;
	}

	.sl-basket-treat {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		width: 2.9rem;
		height: 2.9rem;
		transform: translateX(-50%);
		z-index: 3;
		opacity: 0;
		transition: 180ms ease;
	}

	.sl-basket-treat :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-basket-check {
		position: absolute;
		right: -0.35rem;
		bottom: -0.3rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.92rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(5, 10, 35, 0.5);
		opacity: 0;
		transform: scale(0.5);
		transition: 180ms ease;
	}

	.sl-basket.packed {
		animation: hc-basket-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-basket.packed .sl-basket-treat {
		opacity: 1;
	}

	.sl-basket.packed .sl-basket-check {
		opacity: 1;
		transform: scale(1);
	}

	.sl-basket.packed .sl-basket-body {
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 1.3rem 0.25rem rgba(245, 166, 35, 0.6),
			0 0.3rem 0.5rem rgba(5, 10, 35, 0.5);
	}

	.sl-blanket {
		position: relative;
		z-index: 2;
		margin: 0.5rem 0.55rem 0.35rem;
		padding: 1.05rem 0.7rem 0.9rem;
		border-radius: 1.35rem;
		border: 2px solid rgba(255, 224, 150, 0.42);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 214, 110, 0.16) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(255, 214, 110, 0.16) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#242b5a;
		box-shadow:
			0 0.45rem 1rem rgba(4, 8, 28, 0.55),
			inset 0 0 0 0.28rem rgba(255, 255, 255, 0.06);
	}

	.sl-lantern {
		position: absolute;
		top: -0.68rem;
		z-index: 5;
		width: 1.15rem;
		height: 1.55rem;
		border-radius: 0.34rem;
		background: linear-gradient(180deg, #fff3c4, #ffb85c);
		border: 2px solid #6d5a3a;
		box-shadow:
			0 0 0.85rem 0.22rem rgba(255, 200, 110, 0.85),
			0 0.2rem 0.35rem rgba(5, 10, 35, 0.5);
	}

	.sl-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.32rem;
		width: 0.72rem;
		height: 0.28rem;
		transform: translateX(-50%);
		border-radius: 0.24rem 0.24rem 0 0;
		background: #6d5a3a;
	}

	.sl-lantern-1 {
		left: 0.85rem;
	}

	.sl-lantern-2 {
		right: 0.85rem;
	}

	.sl-lantern-glow {
		position: absolute;
		inset: -0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 130, 0.55), transparent 66%);
		animation: hc-lantern-glow 2.6s ease-in-out infinite;
	}

	.sl-lantern-2 .sl-lantern-glow {
		animation-delay: -1.1s;
	}

	.sl-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: clamp(0.55rem, 2vw, 0.9rem);
		max-width: 31rem;
		margin: 0 auto;
	}

	.sl-pick {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 10.4rem;
		padding: 0.7rem 0.5rem 0.65rem;
		border: 3px solid #5d66ad;
		border-radius: 1.4rem;
		background: radial-gradient(circle at 50% 38%, #46549a 0, #2c356b 60%, #1d2450 100%);
		box-shadow:
			0 0.3rem 0 #141a3d,
			0 0.5rem 0.9rem rgba(5, 8, 25, 0.5),
			inset 0 0 1.2rem rgba(140, 160, 255, 0.16);
		color: #fff7e6;
		cursor: pointer;
		touch-action: none;
		transition: 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.sl-pick:not(.flicking):hover:not(:disabled) {
		transform: translateY(-4px);
		border-color: #ffd166;
		box-shadow:
			0 0.42rem 0 #141a3d,
			0 0 0 0.16rem rgba(255, 209, 102, 0.45),
			0 0.75rem 1.1rem rgba(5, 8, 25, 0.55),
			inset 0 0 1.4rem rgba(180, 190, 255, 0.24);
	}

	.sl-pick:not(.flicking):hover:not(:disabled) .sl-food {
		transform: translateY(-0.18rem) scale(1.05);
	}

	.sl-pick:not(.flicking):hover:not(:disabled) .sl-plate-halo {
		opacity: 0.65;
	}

	.sl-pick:disabled {
		cursor: default;
	}

	.sl-plate {
		position: absolute;
		inset: 0.36rem;
		border-radius: 1.05rem;
		pointer-events: none;
	}

	.sl-plate-rim {
		position: absolute;
		inset: 0;
		border-radius: 1.05rem;
		border: 2px solid rgba(255, 224, 150, 0.36);
		box-shadow: inset 0 0 0.7rem rgba(150, 170, 255, 0.2);
	}

	.sl-plate-halo {
		position: absolute;
		inset: 10%;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 214, 110, 0.55), transparent 68%);
		opacity: 0;
		transition: 180ms ease;
	}

	.sl-food {
		position: relative;
		z-index: 1;
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		pointer-events: none;
		transition: 180ms ease;
	}

	.sl-food :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sl-label {
		background: rgba(255, 243, 221, 0.96);
		border-color: #ffe2b0;
		color: #2a2140;
	}

	.sl-swipe-trail {
		position: absolute;
		right: 0.55rem;
		top: 0.45rem;
		z-index: 3;
		width: 2.4rem;
		height: 0.6rem;
		border-top: 3px dashed rgba(255, 214, 110, 0.95);
		border-radius: 50%;
		opacity: 0;
		transform: rotate(-24deg);
		transition: 180ms ease;
		pointer-events: none;
	}

	.sl-pick.flicking {
		z-index: 5;
		border-color: #ffd166;
		box-shadow:
			0 0 0 0.2rem rgba(255, 209, 102, 0.85),
			0 0 1.25rem rgba(255, 209, 102, 0.55),
			0 0.5rem 0.9rem rgba(5, 8, 25, 0.5);
	}

	.sl-pick.flicking .sl-plate-halo {
		opacity: 0.95;
	}

	.sl-pick.flicking .sl-food {
		transform: translate(0.4rem, -0.45rem) rotate(8deg) scale(1.06);
	}

	.sl-pick.flicking .sl-swipe-trail {
		opacity: 1;
	}

	.sl-pick.good {
		z-index: 6;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.3rem rgba(245, 166, 35, 0.55),
			0 0.5rem 0.9rem rgba(5, 8, 25, 0.5);
		animation: hc-option-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sl-pick.good .sl-label {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	.sl-pick.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.32),
			0 0.5rem 0.9rem rgba(5, 8, 25, 0.5);
		animation: hc-wobble 420ms ease-in-out 1;
	}

	.sl-tuft {
		position: absolute;
		z-index: 1;
		bottom: 0.25rem;
		width: 1.3rem;
		height: 1rem;
		border-radius: 50% 50% 0 0;
		border-top: 3px solid #3f7a6a;
		opacity: 0.7;
		pointer-events: none;
	}

	.sl-tuft-1 {
		left: 22%;
	}

	.sl-tuft-2 {
		right: 24%;
	}

	/* ── Done panel + win card ─────────────────────────────────────────────── */
	.hc-stage[data-phase='done'] {
		padding: 0.55rem;
		min-height: 0;
		border-color: #ecd9bd;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		box-shadow: 0 0.5rem 1.2rem rgba(122, 84, 52, 0.12);
	}

	.hc-done {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.3rem;
		padding: 0.75rem 0.6rem 0.85rem;
	}

	.hc-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.3rem;
		width: min(21rem, 100%);
		padding: 0.7rem 1rem 0.6rem;
		border: 3px dashed #c99a5e;
		border-radius: 1.35rem;
		background: #fffaf0;
		box-shadow:
			inset 0 0 0 0.3rem #fff3dd,
			0 0.35rem 0.7rem rgba(120, 80, 30, 0.12);
	}

	.hc-win-cue {
		display: block;
		width: 5rem;
		height: 5rem;
	}

	.hc-win-cue:nth-child(2) {
		transform: translateY(0.25rem);
	}

	.hc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hc-done h2 {
		margin: 0.25rem 0 0;
		font-size: 1.65rem;
		line-height: 1.15;
	}

	.hc-done p {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.95rem;
	}

	.hc-win-stars {
		display: flex;
		gap: 0.45rem;
		font-size: 1.9rem;
		line-height: 1;
		color: #f5a623;
		text-shadow:
			0 0.15rem 0 #c4841a,
			0 0.3rem 0.5rem rgba(196, 132, 26, 0.35);
	}

	.hc-win-stars span {
		animation: hc-star-pop 560ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.hc-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.hc-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.hc-done .btn {
		margin-top: 0.35rem;
		font-size: 1.15rem;
		min-height: 3.4rem;
		padding: 0.7rem 1.8rem;
	}

	/* ── State panel ───────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		background: #fffdf7;
		border: 2px solid #efdcc2;
		border-radius: 1.25rem;
		padding: 0.9rem 1rem 1rem;
		box-shadow: 0 0.45rem 1.1rem rgba(122, 84, 52, 0.1);
	}

	.proto-state h3 {
		margin: 0 0 0.5rem;
		font-size: 0.78rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: #b07a3a;
	}

	.proto-state dl {
		margin: 0 0 0.85rem;
		display: flex;
		flex-direction: column;
		gap: 0.38rem;
	}

	.proto-state dl div {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
		padding-bottom: 0.34rem;
		border-bottom: 1px dashed #f0dfc8;
	}

	.proto-state dt {
		flex: none;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		text-align: right;
		font-size: 0.8rem;
		font-weight: 700;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.proto-reset {
		width: 100%;
		font-size: 1rem;
		min-height: 2.9rem;
		padding: 0.5rem 1rem;
	}

	/* ── Shared art tray ───────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1.2rem;
		padding: 1rem 1.15rem 1.1rem;
		border-radius: 1.35rem;
		border: 2px solid #efdcc2;
		background: #fffdf7;
		box-shadow: 0 0.45rem 1.1rem rgba(122, 84, 52, 0.09);
	}

	.proto-tray h2 {
		margin: 0 0 0.7rem;
		font-size: 1.05rem;
	}

	.proto-tray h2 small {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.45;
	}

	.proto-tray code {
		font-size: 0.88em;
		background: #f7ead4;
		padding: 0.04rem 0.26rem;
		border-radius: 0.3rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.4rem, 1fr));
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		padding: 0.45rem 0.4rem 0.4rem;
		border-radius: 0.95rem;
		border: 1.5px solid #f0dfc8;
		background: #fffaf0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
	}

	.cue-art {
		display: block;
		width: 3.1rem;
		height: 3.1rem;
	}

	.cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.12rem;
		line-height: 1.15;
	}

	.cue-item figcaption code {
		font-size: 0.6rem;
		background: transparent;
		padding: 0;
		color: var(--ink-soft);
	}

	.cue-shared {
		font-size: 0.58rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #b07a3a;
	}

	/* ── DEV switcher ──────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.85rem;
		z-index: 70;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		max-width: calc(100vw - 1.2rem);
		padding: 0.35rem 0.45rem;
		transform: translateX(-50%);
		border-radius: 999px;
		border: 2px solid #efd9ba;
		background: rgba(255, 253, 247, 0.96);
		box-shadow: 0 0.5rem 1.3rem rgba(92, 60, 24, 0.22);
		font-size: 0.8rem;
	}

	.proto-switcher-arrow {
		flex: none;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		border: 2px solid #efd9ba;
		background: #fff8ea;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		transition: 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		border-color: #f5a623;
		background: #fff1d6;
	}

	.proto-switcher-label {
		min-width: 0;
		max-width: 14rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 700;
		color: var(--ink);
	}

	.proto-switcher-label strong {
		color: #b07a3a;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.25rem;
	}

	.proto-switcher-tab {
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 2px solid #efd9ba;
		background: #fffdf7;
		color: var(--ink-soft);
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		transition: 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		border-color: #f5a623;
		color: #ffffff;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 900px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}

		.proto-state dl {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.4rem 0.9rem;
		}
	}

	@media (max-width: 640px) {
		.proto-shell {
			padding: 0 0.6rem 4.2rem;
		}

		.proto-banner {
			padding: 0.85rem 0.9rem 0.95rem;
			border-radius: 1.1rem;
		}

		.proto-banner h1 {
			font-size: 1.35rem;
		}

		.proto-banner p {
			font-size: 0.8rem;
			line-height: 1.48;
		}

		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.45rem;
			margin: 0.7rem 0;
		}

		.proto-tab {
			padding: 0.55rem 0.65rem;
		}

		.proto-tab-copy strong {
			font-size: 0.95rem;
		}

		.proto-tab-copy small {
			font-size: 0.78rem;
		}

		.proto-play-card {
			padding: 0.8rem 0.65rem 0.7rem;
			border-radius: 1.25rem;
		}

		.proto-title {
			font-size: 1.35rem;
		}

		.proto-sub {
			font-size: 0.76rem;
		}

		.hc-quest {
			padding: 0.55rem 0.7rem 0.5rem;
			border-radius: 1.05rem;
		}

		.hc-prompt {
			font-size: 1.24rem;
		}

		.hc-hint {
			font-size: 0.8rem;
		}

		.hc-helper {
			font-size: 0.8rem;
			padding: 0.34rem 0.6rem;
			border-radius: 1rem;
		}

		.hc-stage.mm-stage,
		.hc-stage.gh-stage,
		.hc-stage.sl-stage {
			min-height: 27rem;
			padding: 0.5rem 0.5rem 0.75rem;
		}

		.mm-top,
		.gh-top,
		.sl-top {
			height: 6.7rem;
			padding-inline: 0.35rem;
		}

		.mm-basket,
		.gh-basket,
		.sl-basket {
			width: 5.9rem;
			height: 5rem;
		}

		.gh-basket {
			height: 5.3rem;
		}

		.mm-bunny,
		.gh-bunny,
		.sl-bunny {
			width: 4.6rem;
			height: 4.6rem;
		}

		.mm-blanket,
		.gh-blanket,
		.sl-blanket {
			margin: 0.5rem 0.25rem 0.3rem;
			padding: 0.9rem 0.5rem 0.85rem;
			border-radius: 1.15rem;
		}

		.sl-blanket {
			padding-top: 1.05rem;
		}

		.mm-plates,
		.gh-plates,
		.sl-plates {
			gap: 0.5rem;
		}

		.mm-pick,
		.gh-plate,
		.sl-pick {
			min-height: 11.2rem;
			padding: 0.6rem 0.3rem 0.55rem;
			border-radius: 1.2rem;
		}

		.mm-food,
		.gh-food,
		.sl-food {
			width: 4.6rem;
			height: 4.6rem;
		}

		.mm-label,
		.gh-label,
		.sl-label {
			font-size: 0.96rem;
			padding: 0.08rem 0.5rem;
		}

		.mm-flower-3 {
			top: 4.95rem;
		}

		.proto-state {
			padding: 0.8rem 0.85rem 0.9rem;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.95rem;
		}

		.cue-grid {
			grid-template-columns: repeat(auto-fill, minmax(5.4rem, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
		}

		.proto-switcher-label {
			max-width: 7.4rem;
			font-size: 0.72rem;
		}

		.mm-ghost {
			width: 4.8rem;
		}

		.mm-ghost-art {
			width: 3.2rem;
			height: 3.2rem;
		}
	}

	@media (max-width: 380px) {
		.hc-stage.mm-stage,
		.hc-stage.gh-stage,
		.hc-stage.sl-stage {
			min-height: 28rem;
		}

		.mm-food,
		.gh-food,
		.sl-food {
			width: 4.1rem;
			height: 4.1rem;
		}

		.mm-pick,
		.gh-plate,
		.sl-pick {
			min-height: 10.6rem;
		}

		.proto-switcher-label {
			max-width: 5.6rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell,
		.proto-shell *,
		.proto-switcher,
		.proto-switcher * {
			animation: none !important;
			transition-duration: 0s !important;
			scroll-behavior: auto !important;
		}

		.hc-burst {
			display: none !important;
		}

		.hc-spark {
			animation: none !important;
		}

		.mm-ghost {
			transform: translate(-50%, -72%);
		}

		.mm-pick:not(.dragging):hover:not(:disabled),
		.gh-plate:not(.selected):hover:not(:disabled),
		.sl-pick:not(.flicking):hover:not(:disabled) {
			transform: none;
		}
	}
</style>
