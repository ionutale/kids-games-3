<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Inside or outside redesign, round 2 (doorstep iterations).
	 * Round 1 picked A Doorstep home, so all three iterations keep the same
	 * demo boards (levels 1, 4, 7 and 10) and the same tap/drag answer loop while
	 * pushing the house facade, garden, window reveal, door/gate swings and
	 * sticker/UI finish much further:
	 *   A Sunny cottage doorstep — daytime tap cottage with a layered garden.
	 *   B Twilight lantern porch — dusk lantern porch: drag the round scene
	 *     medallion to a door/gate, or tap either.
	 *   C Autumn sticker lodge — golden-hour sticker book: drag or tap a die-cut
	 *     Inside/Outside sticker onto the scene frame.
	 * Reuses only shared InsideOutsideArt, BunnyFace (face.happy), FruitArt
	 * (apple + watermelon), Confetti and existing localized messages.
	 * No new art keys, stickers or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type InsideOutsideDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/inside-outside-prototype.js';
	import type { InsideOutsideId } from '#lib/inside-outside.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import InsideOutsideArt from '#lib/components/InsideOutsideArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_START_PX = 6;
	const DRAG_SLOP_PX = 48;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const STARS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
	const LEAVES = [1, 2, 3, 4, 5, 6, 7, 8];
	const LIGHTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

	// Read ?variant defensively in onMount so prerendering never touches the URL.
	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const variantSkin = $derived(
		iteration === 'A' ? 'hm-day' : iteration === 'B' ? 'hm-dusk' : 'hm-autumn'
	);
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/inside-outside', { locale }));

	// ── Shared gameplay state ─────────────────────────────────────────────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let choice = $state<InsideOutsideId | null>(null);
	let wrongChoice = $state<InsideOutsideId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	let stageEl: HTMLDivElement | undefined = $state();

	function labelFor(value: InsideOutsideId): string {
		return value === 'inside' ? m.inout_inside() : m.inout_outside();
	}

	const promptText = $derived(m.inout_prompt());
	const hintText = $derived(m.inout_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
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

	function start(): void {
		clearTimers();
		cleanupDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		choice = null;
		wrongChoice = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: InsideOutsideId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			choice = value;
			wrongChoice = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				choice = null;
				wrongChoice = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			choice = value;
			wrongChoice = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				if (feedback !== 'wrong') return;
				feedback = null;
				choice = null;
				wrongChoice = null;
			});
		}
	}

	// ── Drag interactions (B drags the scene medallion to a door/gate;
	//    C drags an answer sticker onto the scene sticker frame) ───────────
	type DragKind = 'scene' | 'answer';
	let dragKind = $state<DragKind | null>(null);
	let dragSide = $state<InsideOutsideId | null>(null);
	let dragActive = $state(false);
	let dragHover = $state<InsideOutsideId | null>(null);
	let dragPos = $state({ x: 0, y: 0 });
	let dragPointerId: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragListeners = false;
	let suppressClick = false;
	let suppressTimer: ReturnType<typeof setTimeout> | null = null;

	function pointRectDistance(x: number, y: number, rect: DOMRect): number {
		const dx = Math.max(rect.left - x, 0, x - rect.right);
		const dy = Math.max(rect.top - y, 0, y - rect.bottom);
		return Math.hypot(dx, dy);
	}

	function hitTestOption(x: number, y: number): InsideOutsideId | null {
		if (!stageEl) return null;
		let best: { side: InsideOutsideId; distance: number } | null = null;
		for (const el of stageEl.querySelectorAll<HTMLElement>('.io-option[data-answer]')) {
			if (el.hasAttribute('disabled')) continue;
			const side = el.getAttribute('data-answer');
			if (side !== 'inside' && side !== 'outside') continue;
			const rect = el.getBoundingClientRect();
			const distance = pointRectDistance(x, y, rect);
			if (distance <= DRAG_SLOP_PX && (!best || distance < best.distance)) {
				best = { side, distance };
			}
		}
		return best?.side ?? null;
	}

	function hitTestFrame(x: number, y: number): boolean {
		const frame = stageEl?.querySelector<HTMLElement>('.hm-window');
		if (!frame) return false;
		return pointRectDistance(x, y, frame.getBoundingClientRect()) <= DRAG_SLOP_PX;
	}

	function updateDragHover(x: number, y: number): void {
		if (!dragActive) {
			dragHover = null;
			return;
		}
		if (dragKind === 'scene') {
			dragHover = hitTestOption(x, y);
		} else if (dragKind === 'answer' && dragSide) {
			dragHover = hitTestFrame(x, y) ? dragSide : null;
		} else {
			dragHover = null;
		}
	}

	function armClickSuppression(): void {
		suppressClick = true;
		if (suppressTimer) clearTimeout(suppressTimer);
		suppressTimer = setTimeout(() => {
			suppressClick = false;
			suppressTimer = null;
		}, 40);
	}

	function removeDragListeners(): void {
		if (!dragListeners) return;
		window.removeEventListener('pointermove', onPointerMove);
		window.removeEventListener('pointerup', onPointerUp);
		window.removeEventListener('pointercancel', onPointerCancel);
		dragListeners = false;
	}

	function cleanupDrag(): void {
		removeDragListeners();
		dragKind = null;
		dragSide = null;
		dragPointerId = null;
		dragActive = false;
		dragHover = null;
		suppressClick = false;
		if (suppressTimer) {
			clearTimeout(suppressTimer);
			suppressTimer = null;
		}
	}

	function beginDrag(kind: DragKind, side: InsideOutsideId | null, event: PointerEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (dragPointerId !== null) return;
		dragKind = kind;
		dragSide = side;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragPos = { x: event.clientX, y: event.clientY };
		dragActive = false;
		dragHover = null;
		suppressClick = false;
		if (!dragListeners) {
			window.addEventListener('pointermove', onPointerMove, { passive: false });
			window.addEventListener('pointerup', onPointerUp);
			window.addEventListener('pointercancel', onPointerCancel);
			dragListeners = true;
		}
	}

	function onPointerMove(event: PointerEvent): void {
		if (event.pointerId !== dragPointerId) return;
		const dx = event.clientX - dragStartX;
		const dy = event.clientY - dragStartY;
		if (!dragActive && Math.hypot(dx, dy) >= DRAG_START_PX) dragActive = true;
		if (!dragActive) return;
		event.preventDefault();
		dragPos = { x: event.clientX, y: event.clientY };
		updateDragHover(event.clientX, event.clientY);
	}

	function finishDrag(event: PointerEvent, cancelled: boolean): void {
		if (event.pointerId !== dragPointerId) return;
		const wasActive = dragActive;
		const kind = dragKind;
		const side = dragSide;
		const x = event.clientX;
		const y = event.clientY;
		const dropScene = wasActive && kind === 'scene' ? hitTestOption(x, y) : null;
		const dropSticker = wasActive && kind === 'answer' && side && hitTestFrame(x, y) ? side : null;
		removeDragListeners();
		dragKind = null;
		dragSide = null;
		dragPointerId = null;
		dragActive = false;
		dragHover = null;
		if (wasActive) armClickSuppression();
		if (!cancelled) {
			if (dropScene) answer(dropScene);
			else if (dropSticker) answer(dropSticker);
		}
	}

	function onPointerUp(event: PointerEvent): void {
		finishDrag(event, false);
	}

	function onPointerCancel(event: PointerEvent): void {
		finishDrag(event, true);
	}

	function onScenePointerDown(event: PointerEvent): void {
		if (iteration !== 'B') return;
		beginDrag('scene', null, event);
	}

	function onOptionPointerDown(event: PointerEvent, option: InsideOutsideId): void {
		if (iteration !== 'C') return;
		beginDrag('answer', option, event);
	}

	function onOptionClick(option: InsideOutsideId): void {
		if (suppressClick) {
			suppressClick = false;
			return;
		}
		answer(option);
	}

	function onClickCapture(event: MouseEvent): void {
		if (!suppressClick) return;
		event.stopPropagation();
		event.preventDefault();
		suppressClick = false;
		if (suppressTimer) {
			clearTimeout(suppressTimer);
			suppressTimer = null;
		}
	}

	// ── Switcher ──────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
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
			const raw = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(raw)) iteration = raw;
		} catch {
			// Keep the default A if the URL cannot be parsed.
		}
		window.addEventListener('click', onClickCapture, true);
		mounted = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
		cleanupDrag();
		if (typeof window !== 'undefined') window.removeEventListener('click', onClickCapture, true);
	});

	// ── Copy + state panel ────────────────────────────────────────────────
	function boardKicker(b: InsideOutsideDemoBoard): string {
		return `Board ${DEMO_BOARDS.indexOf(b) + 1} of ${TOTAL_DEMO_BOARDS} · ${b.label}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && choice
				? `Chose ${choice} ✓`
				: wrongActive && choice
					? `Chose ${choice} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="io-burst hm-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="io-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet sideIcon(side: InsideOutsideId)}
	<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
		{#if side === 'inside'}
			<path
				d="M3 11.5 12 4l9 7.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M5.5 10.5V20h13v-9.5"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<rect x="10" y="13.5" width="4" height="6.5" rx="1" fill="currentColor" />
		{:else}
			<circle cx="12" cy="12" r="4.2" fill="currentColor" />
			<g stroke="currentColor" stroke-width="2" stroke-linecap="round">
				<path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6" />
				<path d="M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
			</g>
		{/if}
	</svg>
{/snippet}

{#snippet sceneWindow(mode: PrototypeMechanicKey)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="hm-window"
		class:glow={correct}
		class:io-scene-drop={mode === 'C'}
		class:drag-source={mode === 'B'}
		class:drag-hover={mode === 'C' && dragActive && dragKind === 'answer' && dragHover !== null}
		class:stamped={mode === 'C' && correct}
		data-drop-zone={mode === 'C' ? 'scene' : undefined}
		data-drag-source={mode === 'B' ? 'scene' : undefined}
		data-drag-hover={mode === 'C'
			? dragActive && dragKind === 'answer'
				? (dragHover ?? 'false')
				: 'false'
			: undefined}
		onpointerdown={mode === 'B' ? onScenePointerDown : undefined}
	>
		<span class="hm-window-ring" aria-hidden="true"></span>
		<span class="hm-window-frame">
			<span class="io-scene-art hm-scene-art">
				<InsideOutsideArt scene={current.scene} />
			</span>
		</span>
		{#if mode === 'A'}
			<span class="hm-shutter hm-shutter-l" aria-hidden="true"></span>
			<span class="hm-shutter hm-shutter-r" aria-hidden="true"></span>
			<span class="hm-flowerbox" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
		{:else if mode === 'B'}
			<span class="hm-medallion-glow" aria-hidden="true"></span>
			<span class="hm-drag-cue" aria-hidden="true">
				<span class="hm-grip"><i></i><i></i><i></i><i></i><i></i><i></i></span>
			</span>
		{:else}
			<span class="hm-tape hm-tape-l" aria-hidden="true"></span>
			<span class="hm-tape hm-tape-r" aria-hidden="true"></span>
			<span class="hm-frame-dash" aria-hidden="true"></span>
			<span class="hm-frame-stamp" class:show={correct} aria-hidden="true">✓</span>
		{/if}
	</div>
{/snippet}

{#snippet optionsRow(cfg: PrototypeMechanic)}
	<div class="io-options hm-options {cfg.key}-options" role="group" aria-label={promptText}>
		{#each current.options as option, index (option)}
			{@const chosen = correct && choice === option}
			{@const bad = wrongActive && wrongChoice === option}
			{@const hovered = dragActive && dragKind === 'scene' && dragHover === option}
			{@const draggingThis =
				dragActive && dragKind === 'answer' && dragSide === option && cfg.key === 'C'}
			<button
				type="button"
				class="io-option hm-option opt-{option} v-{cfg.key}-option"
				class:good={chosen}
				class:wrong={bad}
				class:drag-hover={hovered}
				class:dragging={draggingThis}
				data-answer={option}
				data-option={index}
				data-drag-source={cfg.key === 'C' ? 'answer' : undefined}
				data-drag-target={cfg.key === 'B' ? 'zone' : undefined}
				data-drag-hover={hovered ? 'true' : 'false'}
				disabled={feedback !== null}
				aria-label={labelFor(option)}
				onclick={() => onOptionClick(option)}
				onpointerdown={(event) => onOptionPointerDown(event, option)}
			>
				<span class="hm-door-peek" aria-hidden="true"></span>
				<span class="hm-door-face" aria-hidden="true"></span>
				<span class="hm-option-content">
					<span class="io-option-glyph hm-option-glyph" aria-hidden="true">
						{@render sideIcon(option)}
					</span>
					<span class="io-option-label hm-option-label">{labelFor(option)}</span>
				</span>
				{#if chosen}
					{@render sparks(`v-${cfg.key}-burst`)}
					<span class="hm-option-stamp good" aria-hidden="true">✓</span>
				{:else if bad}
					<span class="hm-option-stamp bad" aria-hidden="true">↺</span>
				{/if}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done io-done v-{cfg.key}" data-mechanic={cfg.key} data-variant={cfg.key}>
		<Confetti />
		<p class="io-done-kicker">{cfg.doneTitle}</p>
		<div class="io-win-art" aria-hidden="true">
			<span class="io-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="io-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="io-done-cheer">{m.cheer()}</p>
		<p class="io-done-sub">{cfg.doneSubtitle}</p>
		<div class="io-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn io-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

{#snippet sceneSunny()}
	<div class="hm-sky hm-sky-day" aria-hidden="true">
		<span class="hm-sun"></span>
		<span class="hm-cloud hm-cloud-1"></span>
		<span class="hm-cloud hm-cloud-2"></span>
		<span class="hm-cloud hm-cloud-3"></span>
		<span class="hm-bird hm-bird-1"></span>
		<span class="hm-bird hm-bird-2"></span>
		<span class="hm-hill hm-hill-1"></span>
		<span class="hm-hill hm-hill-2"></span>
		<span class="hm-lawn"></span>
		<span class="hm-tree hm-tree-1"></span>
		<span class="hm-tree hm-tree-2"></span>
		<span class="hm-fence"></span>
		<span class="hm-path"></span>
		<span class="hm-stone hm-stone-1"></span>
		<span class="hm-stone hm-stone-2"></span>
		<span class="hm-stone hm-stone-3"></span>
		<span class="hm-bush hm-bush-1"></span>
		<span class="hm-bush hm-bush-2"></span>
		<span class="hm-flower hm-flower-1"></span>
		<span class="hm-flower hm-flower-2"></span>
		<span class="hm-flower hm-flower-3"></span>
		<span class="hm-flower hm-flower-4"></span>
		<span class="hm-butterfly hm-butterfly-1"></span>
		<span class="hm-butterfly hm-butterfly-2"></span>
		<span class="hm-mailbox"></span>
	</div>
	<div class="hm-cottage hm-cottage-day">
		<span class="hm-chimney" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-1" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-2" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-3" aria-hidden="true"></span>
		<span class="hm-roof" aria-hidden="true"></span>
		<span class="hm-eave" aria-hidden="true"></span>
		<div class="hm-wall">
			<span class="hm-ivy hm-ivy-1" aria-hidden="true"></span>
			<span class="hm-ivy hm-ivy-2" aria-hidden="true"></span>
			<span class="hm-door-lamp" aria-hidden="true"></span>
			{@render sceneWindow('A')}
			<div class="hm-porch">
				<span class="hm-porch-roof" aria-hidden="true"></span>
				<span class="hm-porch-post hm-porch-post-l" aria-hidden="true"></span>
				<span class="hm-porch-post hm-porch-post-r" aria-hidden="true"></span>
				{@render optionsRow(active)}
				<span class="hm-porch-step" aria-hidden="true"></span>
			</div>
		</div>
		<div class="hm-bunny hm-bunny-day io-bunny" class:hop={correct} aria-hidden="true">
			<BunnyFace emotion="happy" i={board} />
		</div>
	</div>
{/snippet}

{#snippet sceneTwilight()}
	<div class="hm-sky hm-sky-dusk" aria-hidden="true">
		<span class="hm-moon-glow"></span>
		<span class="hm-moon"></span>
		{#each STARS as star (star)}
			<i class="hm-star hm-star-{star}"></i>
		{/each}
		<span class="hm-hill hm-hill-1"></span>
		<span class="hm-hill hm-hill-2"></span>
		<span class="hm-pine hm-pine-1"></span>
		<span class="hm-pine hm-pine-2"></span>
		<span class="hm-pine hm-pine-3"></span>
		<span class="hm-lawn"></span>
		<span class="hm-path hm-path-dusk"></span>
		<span class="hm-bush hm-bush-1"></span>
		<span class="hm-bush hm-bush-2"></span>
		<span class="hm-firefly hm-firefly-1"></span>
		<span class="hm-firefly hm-firefly-2"></span>
		<span class="hm-firefly hm-firefly-3"></span>
		<span class="hm-firefly hm-firefly-4"></span>
	</div>
	<div class="hm-cottage hm-cottage-dusk">
		<span class="hm-string-lights" aria-hidden="true">
			{#each LIGHTS as light (light)}
				<i class="hm-bulb hm-bulb-{light}"></i>
			{/each}
		</span>
		<span class="hm-chimney" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-1" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-2" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-3" aria-hidden="true"></span>
		<span class="hm-roof" aria-hidden="true"></span>
		<span class="hm-eave" aria-hidden="true"></span>
		<div class="hm-wall">
			<span class="hm-lit-window hm-lit-window-1" aria-hidden="true"></span>
			<span class="hm-lit-window hm-lit-window-2" aria-hidden="true"></span>
			{@render sceneWindow('B')}
			<div class="hm-porch hm-porch-dusk">
				<span class="hm-lantern-post hm-lantern-post-l" aria-hidden="true">
					<span class="hm-lantern-head"></span>
				</span>
				<span class="hm-lantern-post hm-lantern-post-r" aria-hidden="true">
					<span class="hm-lantern-head"></span>
				</span>
				{@render optionsRow(active)}
				<span class="hm-porch-step" aria-hidden="true"></span>
			</div>
		</div>
		<div class="hm-bunny hm-bunny-dusk io-bunny" class:hop={correct} aria-hidden="true">
			<BunnyFace emotion="happy" i={board} />
		</div>
	</div>
{/snippet}

{#snippet sceneAutumn()}
	<div class="hm-sky hm-sky-autumn" aria-hidden="true">
		<span class="hm-autumn-sun"></span>
		<span class="hm-cloud hm-cloud-1"></span>
		<span class="hm-cloud hm-cloud-2"></span>
		<span class="hm-hill hm-hill-1"></span>
		<span class="hm-hill hm-hill-2"></span>
		<span class="hm-lawn"></span>
		<span class="hm-oak hm-oak-1"></span>
		<span class="hm-oak hm-oak-2"></span>
		<span class="hm-rail"></span>
		{#each LEAVES as leaf (leaf)}
			<span class="hm-leaf hm-leaf-{leaf}"></span>
		{/each}
		<span class="hm-pumpkin hm-pumpkin-1"></span>
		<span class="hm-pumpkin hm-pumpkin-2"></span>
		<span class="hm-pumpkin hm-pumpkin-3"></span>
		<span class="hm-hay hm-hay-1"></span>
		<span class="hm-hay hm-hay-2"></span>
	</div>
	<div class="hm-cottage hm-lodge">
		<span class="hm-chimney" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-1" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-2" aria-hidden="true"></span>
		<span class="hm-smoke hm-smoke-3" aria-hidden="true"></span>
		<span class="hm-roof" aria-hidden="true"></span>
		<span class="hm-eave" aria-hidden="true"></span>
		<div class="hm-wall">
			<span class="hm-lodge-sign" aria-hidden="true"></span>
			{@render sceneWindow('C')}
		</div>
		<div class="hm-bunny hm-bunny-autumn io-bunny" class:hop={correct} aria-hidden="true">
			<BunnyFace emotion="happy" i={board} />
		</div>
		<div class="hm-dock">
			<span class="hm-dock-tape hm-dock-tape-l" aria-hidden="true"></span>
			<span class="hm-dock-tape hm-dock-tape-r" aria-hidden="true"></span>
			{@render optionsRow(active)}
		</div>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Inside or outside redesign round 2 (doorstep iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Inside or outside — doorstep iterations</h1>
		<p>
			Learning goal: <strong>{m.inout_desc()}</strong> Existing shape: one place is shown and the
			child answers the localized prompt <code>inout_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) by choosing the two localized labels
			<code>inout_inside</code> / <code>inout_outside</code> (<strong>{m.inout_inside()}</strong> /
			<strong>{m.inout_outside()}</strong>), with hint <code>inout_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>SCENE_ANSWER</code> maps the six
			scenes (<code>bedroom, kitchen, sofa</code> inside; <code>park, yard, playground</code>
			outside), <code>pickRounds</code> deals <code>INSIDE_OUTSIDE_ROUNDS</code>
			({TOTAL_HONEY_PIPS}) rounds and <code>INSIDE_OUTSIDE_LEVELS</code> lists 10 mirror levels.
			Round 1 prototyped three mechanics and the pick was <strong>A Doorstep home</strong>, so round
			2 iterates three concrete interaction + sticker/UI takes on the same four demo boards (levels
			1, 4, 7, 10), validated against <code>INSIDE_OUTSIDE_LEVELS</code>/<code>
				getInsideOutsideLevel
			</code>/<code>pickRounds</code>/<code>SCENE_ANSWER</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}Board {b.id}
				{boardKicker(b).replace('Board ' + (index + 1) + ' of 4 · ', '')}{/each}.
			<strong>A Sunny cottage doorstep</strong>
			— a daytime honey-stucco cottage with shingled terracotta roof, chimney smoke, sun, three drifting
			clouds, birds, rolling hills, picket fence, stone path, trees, flower beds, butterflies and a mailbox;
			carved wooden shutters frame the round attic window with its place art and flower box, the shared
			happy Bunny waits beside the porch, and tapping the coral inside front door or mint outside garden
			gate swings the right one open on a honey glow, with 6 sparks and a Bunny hop.
			<strong>B Twilight lantern porch</strong>
			— an indigo-violet dusk sky with a glowing moon, 10 twinkling stars, pine silhouettes, 4 fireflies,
			a string of 9 warm bulbs and two lantern posts on a slate porch; the round scene medallion can be
			dragged (48 px snap threshold with hover highlight and cancel return) onto the inside door or outside
			gate — or either can simply be tapped — and the right one opens in warm lamp light with 6 sparks
			and a Bunny hop.
			<strong>C Autumn sticker lodge</strong>
			— a golden-hour autumn sky with low sun, oaks, rail fence, hay bales, pumpkins and 8 drifting leaves;
			the lodge holds a glossy die-cut scene sticker in a washi-taped round frame, and the bottom sticker
			dock offers two oversized die-cut Inside / Outside stickers that can be dragged onto the scene frame
			(48 px snap threshold, hover highlight, cancel return) or tapped; the right sticker stamps home
			with a honey ring, 6 sparks and a Bunny hop. Every right answer gives localized
			<code>correctTap</code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 140 ms honey pip fill, a 1040 ms
			honey-pip hold (the current pip waits empty until the 140 ms fill, then the board advances
			when the hold ends), a green helper and <code>playSfx('correct')</code>; every wrong answer
			gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a
			coral wobble and a 900 ms lock on the options (synchronous taps ignored, no fail state, misses
			counted, <code>playSfx('wrong')</code>). The 4th-board win card shows
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars
			and localized Play again. Shared art only: <code>InsideOutsideArt</code> (six place scenes),
			<code>BunnyFace</code>
			(<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon) and
			<code>Confetti</code> — existing shared components and art keys, no new art keys, stickers or messages
			in this round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Inside or outside doorstep iterations">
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
			{#if !done}
				<p class="proto-kicker">{boardKicker(current)}</p>
				<h2 class="proto-title">{m.inout_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips io-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span
							class="pip io-pip"
							class:full={on}
							data-pip={index}
							data-full={on ? 'true' : 'false'}
						></span>
					{/each}
				</div>
				<div class="io-ask">
					<p class="io-prompt">
						<span class="io-prompt-text">{promptText}</span>
					</p>
					<p class="io-hint">{hintText}</p>
				</div>
				<p class="io-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			<div
				bind:this={stageEl}
				class="io-stage hm-stage {variantSkin}"
				data-variant={iteration}
				data-mechanic={iteration}
				data-ready={mounted ? 'true' : 'false'}
				data-interaction={active.interaction}
				data-phase={done ? 'done' : 'answer'}
				data-board={board + 1}
				data-scene={current.scene}
				data-answer={current.answer}
				data-options={current.options.join(',')}
				data-feedback={done ? '' : (feedback ?? '')}
				data-dragging={dragActive ? 'true' : 'false'}
				data-drag-kind={dragActive && dragKind ? dragKind : ''}
				data-drag-hover={dragActive ? (dragHover ?? '') : ''}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if iteration === 'A'}
					{@render sceneSunny()}
				{:else if iteration === 'B'}
					{@render sceneTwilight()}
				{:else}
					{@render sceneAutumn()}
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback io-feedback"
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
					<dd data-state="progress">{statePanel.progress}</dd>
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

	{#if dragActive}
		<div
			class="io-drag-ghost ghost-{iteration}"
			data-drag-ghost={dragKind === 'scene' ? 'scene' : dragSide}
			style={`left:${dragPos.x}px; top:${dragPos.y}px;`}
			aria-hidden="true"
		>
			{#if dragKind === 'scene'}
				<span class="io-drag-ghost-art">
					<InsideOutsideArt scene={current.scene} />
				</span>
				<span class="io-drag-ghost-tag">Drag</span>
			{:else if dragSide}
				<span class="io-drag-ghost-chip opt-{dragSide}">
					<span class="io-drag-ghost-icon">{@render sideIcon(dragSide)}</span>
					<strong>{labelFor(dragSide)}</strong>
				</span>
			{/if}
		</div>
	{/if}

	<section class="proto-tray" aria-label="Shared art in Inside or outside">
		<h2>
			Shared art reused
			<small>
				Six <code>InsideOutsideArt</code> place scenes fill the round windows and sticker frames;
				<code>BunnyFace</code>
				(<code>face.happy</code>) is the doorkeeper in all three doorsteps, <code>FruitArt</code>
				puts the realistic apple + watermelon stickers on the win card and <code>Confetti</code> celebrates
				the win — no new art keys, stickers or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art">
						<InsideOutsideArt {scene} />
					</span>
					<figcaption>
						<code>{scene}</code><small class="cue-shared">shared</small>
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
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_ITERATIONS as item (item.key)}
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
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.6rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f3f8f1);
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
		min-height: 3.2rem;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		border-color: #f0c88e;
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
		padding: 1.05rem 1.15rem 0.9rem;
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
		margin: 0.2rem 0 0.15rem;
		text-align: center;
		font-size: 1.75rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 37rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.io-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.io-pips .io-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.io-pips .io-pip.full {
		transform: scale(1.12);
	}

	.io-ask {
		margin: 0.55rem auto 0.35rem;
		max-width: 30rem;
		text-align: center;
	}

	.io-prompt {
		margin: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.36rem 1.15rem 0.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff7e8, #ffefd2);
		border: 2px solid #f4d7a6;
		box-shadow: 0 0.18rem 0 #e8c48a;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.io-hint {
		margin: 0.34rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.io-helper {
		margin: 0.4rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.75rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.io-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.io-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + options ──────────────────────────────────────────── */
	.io-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.io-stage.hm-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
		border-color: #edd8b6;
	}

	.io-scene-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-scene-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-options {
		position: relative;
		z-index: 6;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.85rem;
		width: 100%;
		max-width: 30rem;
		margin: 0 auto;
	}

	.io-option {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
		min-height: 8rem;
		padding: 0;
		border: none;
		border-radius: 1rem;
		color: #fffdf7;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition:
			transform 180ms ease,
			filter 180ms ease,
			box-shadow 180ms ease;
	}

	.io-option:hover:not(:disabled) {
		transform: translateY(-3px) scale(1.012);
		filter: brightness(1.04);
	}

	.io-option:active:not(:disabled) {
		transform: translateY(1px) scale(0.992);
	}

	.io-option:disabled {
		cursor: default;
	}

	.io-option.hm-option.good {
		z-index: 8;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.34),
			0 0.55rem 1.1rem rgba(140, 90, 20, 0.28);
	}

	.io-option.hm-option.wrong {
		z-index: 8;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.44rem rgba(228, 87, 79, 0.28);
		animation: hm-wobble 420ms ease-in-out 1;
	}

	.io-option.hm-option.drag-hover {
		z-index: 9;
		transform: translateY(-4px) scale(1.035);
		box-shadow:
			0 0 0 0.26rem #ffd775,
			0 0 1.4rem 0.25rem rgba(255, 205, 100, 0.65);
		filter: brightness(1.1);
	}

	.hm-option-content {
		position: relative;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		width: 100%;
		padding: 0.5rem 0.55rem;
		pointer-events: none;
	}

	.io-option-glyph {
		display: block;
		width: 2.1rem;
		height: 2.1rem;
		pointer-events: none;
		filter: drop-shadow(0 0.1rem 0.15rem rgba(40, 25, 10, 0.28));
	}

	.io-option-glyph svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-option-label {
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.01em;
		pointer-events: none;
		white-space: nowrap;
		text-shadow: 0 0.1rem 0.18rem rgba(30, 18, 8, 0.4);
	}

	.hm-door-peek {
		position: absolute;
		inset: 0;
		z-index: 1;
		pointer-events: none;
	}

	.hm-door-face {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		transform-origin: 8% 50%;
		transition: transform 520ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.hm-option-stamp {
		position: absolute;
		z-index: 7;
		top: 0.32rem;
		right: 0.4rem;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		font-size: 0.95rem;
		font-weight: 900;
		line-height: 1;
		color: #ffffff;
		pointer-events: none;
	}

	.hm-option-stamp.good {
		background: #f5a623;
		box-shadow: 0 0 0 2px #fffdf7;
	}

	.hm-option-stamp.bad {
		background: #e4574f;
		box-shadow: 0 0 0 2px #fffdf7;
	}

	@keyframes hm-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3.5deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2.5deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(1.8deg);
		}
	}

	.io-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 10;
		pointer-events: none;
	}

	.io-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #ffd166;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: io-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.io-spark:nth-child(2n) {
		background: #fff3c4;
		border-radius: 0.12rem;
	}

	.io-spark:nth-child(3n) {
		background: #f5a623;
	}

	@keyframes io-spark-fly {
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

	.io-feedback {
		min-height: 2rem;
		margin: 0.55rem 0 0.05rem;
		text-align: center;
		font-size: 1.35rem;
		font-weight: 800;
		color: transparent;
	}

	.io-feedback.good {
		color: rgb(63, 143, 66);
	}

	.io-feedback.retry {
		color: rgb(217, 83, 79);
	}

	.io-bunny {
		position: absolute;
		z-index: 5;
		pointer-events: none;
		filter: drop-shadow(0 0.25rem 0.3rem rgba(40, 25, 10, 0.25));
	}

	.io-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-bunny.hop {
		animation: hm-bunny-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes hm-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		30% {
			transform: translateY(-0.9rem) rotate(-5deg);
		}
		58% {
			transform: translateY(0) rotate(3deg);
		}
		78% {
			transform: translateY(-0.34rem) rotate(-2deg);
		}
	}

	/* ── Drag ghost ──────────────────────────────────────────────────────── */
	.io-drag-ghost {
		position: fixed;
		z-index: 90;
		pointer-events: none;
		transform: translate(-50%, -50%) rotate(-5deg);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		filter: drop-shadow(0 0.6rem 0.7rem rgba(30, 20, 10, 0.35));
	}

	.io-drag-ghost-art {
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.3rem;
		border-radius: 50%;
		background: #fff8e6;
		border: 3px solid #f5a623;
		overflow: hidden;
		animation: hm-ghost-pulse 900ms ease-in-out infinite;
	}

	.io-drag-ghost-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 50%;
	}

	.io-drag-ghost-tag {
		padding: 0.06rem 0.5rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.io-drag-ghost-chip {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.35rem 0.8rem 0.35rem 0.45rem;
		border-radius: 1.2rem;
		border: 3px solid #fffdf7;
		background: linear-gradient(180deg, #ffb14a, #e4574f);
		color: #fffdf7;
		font-size: 1rem;
		font-weight: 800;
		box-shadow: 0 0 0 2px #e8a24a;
	}

	.io-drag-ghost-chip.opt-outside {
		background: linear-gradient(180deg, #5cb5a4, #2f7d70);
		box-shadow: 0 0 0 2px #2f7d70;
	}

	.io-drag-ghost-icon {
		display: block;
		width: 1.5rem;
		height: 1.5rem;
	}

	.io-drag-ghost-icon svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	@keyframes hm-ghost-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	/* ── Shared sky helpers ──────────────────────────────────────────────── */
	.hm-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.hm-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.32rem 0 -0.28rem #ffffff;
		animation: hm-cloud-drift 12s ease-in-out infinite alternate;
	}

	.hm-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.hm-lawn {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 44%;
	}

	.hm-bush {
		position: absolute;
		border-radius: 50% 50% 40% 40%;
	}

	.hm-bush::before,
	.hm-bush::after {
		content: '';
		position: absolute;
		border-radius: 50%;
	}

	.hm-porch {
		position: relative;
		z-index: 6;
		margin-top: 0.75rem;
		padding: 0.85rem 0.8rem 0.8rem;
		border-radius: 1rem;
	}

	.hm-porch-step {
		display: block;
		width: 112%;
		height: 0.5rem;
		margin: 0.55rem -6% -0.35rem;
		border-radius: 0.4rem;
	}

	/* ── A — Sunny cottage doorstep (hm-day) ─────────────────────────────── */
	.hm-day {
		background: linear-gradient(
			180deg,
			#8fd0f7 0%,
			#c8e9ff 24%,
			#f2fbff 43%,
			#a6dc7d 43%,
			#74bc5d 72%,
			#5ba64a 100%
		);
		border-color: #b9d9a8;
		padding: 2.9rem 1rem 1.25rem;
	}

	.hm-day .hm-sun {
		position: absolute;
		top: 0.8rem;
		right: 1.6rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff8cf, #ffd24a 58%, #f5a623);
		box-shadow:
			0 0 0 0.5rem rgba(255, 228, 130, 0.28),
			0 0 1.9rem rgba(255, 210, 74, 0.75);
		animation: hm-sun-pulse 3.8s ease-in-out infinite;
	}

	.hm-day .hm-cloud-1 {
		top: 1.2rem;
		left: 1.3rem;
		width: 4rem;
	}

	.hm-day .hm-cloud-2 {
		top: 2.6rem;
		left: 34%;
		width: 3rem;
		height: 0.78rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.hm-day .hm-cloud-3 {
		top: 0.7rem;
		left: 58%;
		width: 2.4rem;
		height: 0.7rem;
		opacity: 0.75;
		animation-duration: 17s;
	}

	.hm-day .hm-bird {
		position: absolute;
		width: 1.2rem;
		height: 0.55rem;
		border-top: 2px solid #4a6f8a;
		border-radius: 50%;
		opacity: 0.7;
		animation: hm-bird-drift 9s ease-in-out infinite alternate;
	}

	.hm-day .hm-bird::after {
		content: '';
		position: absolute;
		left: 0.62rem;
		top: -2px;
		width: 1.2rem;
		height: 0.55rem;
		border-top: 2px solid #4a6f8a;
		border-radius: 50%;
	}

	.hm-day .hm-bird-1 {
		top: 3.7rem;
		left: 20%;
	}

	.hm-day .hm-bird-2 {
		top: 2.1rem;
		left: 79%;
		transform: scale(0.78);
		animation-delay: -3s;
	}

	.hm-day .hm-hill-1 {
		top: 29%;
		left: -10%;
		width: 60%;
		height: 28%;
		background: #9bd57d;
	}

	.hm-day .hm-hill-2 {
		top: 26%;
		right: -12%;
		width: 62%;
		height: 32%;
		background: #b5e18f;
	}

	.hm-day .hm-lawn {
		background:
			radial-gradient(circle at 12% 24%, #c8ea9f 0 0.2rem, transparent 0.24rem),
			radial-gradient(circle at 82% 40%, #c8ea9f 0 0.18rem, transparent 0.22rem),
			linear-gradient(180deg, #9edb76 0%, #7cc35f 45%, #5ba64a 100%);
	}

	.hm-day .hm-tree {
		position: absolute;
		width: 2.2rem;
		height: 6.4rem;
		bottom: 14%;
		border-radius: 0.3rem;
		background: linear-gradient(90deg, #8a5a3b, #a9714b 60%, #7d4f31);
	}

	.hm-day .hm-tree::before,
	.hm-day .hm-tree::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #8ed47a, #57a24a 75%);
		box-shadow: inset -0.2rem -0.2rem 0 rgba(30, 80, 30, 0.18);
	}

	.hm-day .hm-tree::before {
		width: 6rem;
		height: 5.4rem;
		left: -1.9rem;
		top: -4.6rem;
	}

	.hm-day .hm-tree::after {
		width: 4.2rem;
		height: 4rem;
		left: -1rem;
		top: -6.6rem;
		background: radial-gradient(circle at 35% 30%, #a7e18f, #68b457 75%);
	}

	.hm-day .hm-tree-1 {
		left: 4%;
	}

	.hm-day .hm-tree-2 {
		right: 3.5%;
		bottom: 20%;
		transform: scale(0.82);
	}

	.hm-day .hm-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 3.4rem;
		background:
			repeating-linear-gradient(90deg, #fff8e8 0 0.48rem, transparent 0.48rem 1.35rem),
			linear-gradient(
				180deg,
				transparent 0 0.45rem,
				#f3e2c2 0.45rem 0.72rem,
				transparent 0.72rem 1.55rem,
				#edd5ae 1.55rem 1.82rem,
				transparent 1.82rem
			);
		opacity: 0.9;
		-webkit-mask-image: linear-gradient(180deg, #000 0 74%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 0 74%, transparent 100%);
	}

	.hm-day .hm-path {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 46%;
		height: 30%;
		transform: translateX(-50%);
		clip-path: polygon(32% 0, 68% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(180deg, rgba(160, 120, 70, 0.18) 0 2px, transparent 2px 1.1rem),
			linear-gradient(180deg, #f2dcb3, #e2c18c);
	}

	.hm-day .hm-stone {
		position: absolute;
		z-index: 1;
		border-radius: 50%;
		background: linear-gradient(180deg, #f6e7ca, #d8bd90);
		box-shadow: 0 0.12rem 0 #b99a6c;
	}

	.hm-day .hm-stone-1 {
		bottom: 6%;
		left: 47%;
		width: 2.2rem;
		height: 0.8rem;
	}

	.hm-day .hm-stone-2 {
		bottom: 12%;
		left: 43%;
		width: 1.8rem;
		height: 0.65rem;
	}

	.hm-day .hm-stone-3 {
		bottom: 18%;
		left: 48.5%;
		width: 1.5rem;
		height: 0.55rem;
	}

	.hm-day .hm-bush-1 {
		left: 10%;
		bottom: 17%;
		width: 5.2rem;
		height: 3.2rem;
		background: radial-gradient(circle at 35% 28%, #8fd37a, #4f9d49 78%);
	}

	.hm-day .hm-bush-2 {
		right: 9%;
		bottom: 16%;
		width: 4.6rem;
		height: 2.8rem;
		background: radial-gradient(circle at 35% 28%, #9bd982, #59a650 78%);
	}

	.hm-day .hm-flower {
		position: absolute;
		z-index: 2;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.44rem 0 0 -0.13rem #ffb1c4,
			-0.44rem 0 0 -0.13rem #ffb1c4,
			0 0.44rem 0 -0.13rem #ffb1c4,
			0 -0.44rem 0 -0.13rem #ffb1c4;
		transform-origin: 50% 210%;
		animation: hm-flower-sway 3.4s ease-in-out infinite;
	}

	.hm-day .hm-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0.75rem;
		width: 2px;
		height: 1.6rem;
		transform: translateX(-50%);
		background: #4f9d49;
		z-index: -1;
	}

	.hm-day .hm-flower-1 {
		left: 5%;
		bottom: 6%;
	}

	.hm-day .hm-flower-2 {
		left: 13%;
		bottom: 4%;
		animation-delay: -1.1s;
	}

	.hm-day .hm-flower-3 {
		right: 11%;
		bottom: 5%;
		animation-delay: -2s;
	}

	.hm-day .hm-flower-4 {
		right: 4%;
		bottom: 8%;
		animation-delay: -0.6s;
	}

	.hm-day .hm-butterfly {
		position: absolute;
		z-index: 3;
		width: 1rem;
		height: 0.72rem;
		animation: hm-butterfly-flutter 3s ease-in-out infinite;
	}

	.hm-day .hm-butterfly::before,
	.hm-day .hm-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.56rem;
		height: 0.7rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.hm-day .hm-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.hm-day .hm-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.hm-day .hm-butterfly-1 {
		left: 22%;
		bottom: 23%;
	}

	.hm-day .hm-butterfly-2 {
		right: 20%;
		bottom: 29%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
	}

	.hm-day .hm-mailbox {
		position: absolute;
		z-index: 4;
		right: 7%;
		bottom: 12%;
		width: 2.4rem;
		height: 1.5rem;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #e4574f, #bf3f38);
		box-shadow: inset 0 0.22rem 0 rgba(255, 255, 255, 0.24);
	}

	.hm-day .hm-mailbox::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 0.36rem;
		height: 2.4rem;
		transform: translateX(-50%);
		background: #8a5a3b;
	}

	.hm-day .hm-mailbox::after {
		content: '';
		position: absolute;
		right: -0.35rem;
		top: 0.35rem;
		width: 0.2rem;
		height: 0.9rem;
		background: #ffd166;
		box-shadow: 0.18rem 0 0 #ffd166;
	}

	.hm-cottage {
		position: relative;
		z-index: 2;
		width: min(100%, 28.5rem);
		margin: 0 auto;
	}

	.hm-cottage-day {
		padding-top: 4.5rem;
	}

	.hm-day .hm-roof {
		position: absolute;
		z-index: 2;
		top: 0.4rem;
		left: -0.85rem;
		right: -0.85rem;
		height: 4.9rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(0deg, rgba(110, 40, 25, 0.28) 0 2px, transparent 2px 0.72rem),
			linear-gradient(160deg, #e37a5c 0%, #cf5f47 48%, #b34636 100%);
		filter: drop-shadow(0 0.24rem 0.3rem rgba(80, 35, 20, 0.26));
	}

	.hm-day .hm-eave {
		position: absolute;
		z-index: 4;
		top: 4.35rem;
		left: -1.05rem;
		right: -1.05rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff3dc, #e6c69b);
		box-shadow: 0 0.18rem 0.24rem rgba(80, 45, 20, 0.25);
	}

	.hm-day .hm-chimney {
		position: absolute;
		z-index: 1;
		top: 0.1rem;
		right: 17%;
		width: 1.9rem;
		height: 3.1rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background:
			repeating-linear-gradient(0deg, rgba(80, 35, 25, 0.24) 0 2px, transparent 2px 0.54rem),
			repeating-linear-gradient(90deg, #b8563f 0 0.62rem, #a14936 0.62rem 1.24rem);
		box-shadow: inset 0 0.34rem 0 #8f3d2d;
	}

	.hm-day .hm-chimney::before {
		content: '';
		position: absolute;
		top: -0.26rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9715a, #a84a37);
	}

	.hm-smoke {
		position: absolute;
		z-index: 3;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.92);
		filter: blur(0.5px);
		animation: hm-smoke-rise 3.3s ease-out infinite;
		pointer-events: none;
	}

	.hm-day .hm-smoke {
		top: 0.3rem;
		right: calc(17% + 0.35rem);
	}

	.hm-smoke-2 {
		animation-delay: 1.1s;
	}

	.hm-smoke-3 {
		animation-delay: 2.2s;
	}

	.hm-day .hm-wall {
		position: relative;
		z-index: 1;
		display: flow-root;
		padding: 0 1.05rem 1rem;
		border-radius: 0.65rem 0.65rem 0.95rem 0.95rem;
		background:
			repeating-linear-gradient(0deg, rgba(190, 140, 90, 0.14) 0 2px, transparent 2px 1.15rem),
			radial-gradient(circle at 18% 30%, rgba(255, 255, 255, 0.4) 0 0.16rem, transparent 0.2rem),
			radial-gradient(circle at 72% 64%, rgba(205, 160, 105, 0.24) 0 0.14rem, transparent 0.18rem),
			linear-gradient(180deg, #fff3dc 0%, #f7e2be 62%, #ecd0a2 100%);
		box-shadow:
			0 0.48rem 0 #d8b98c,
			0 0.8rem 1.1rem rgba(90, 60, 25, 0.22);
	}

	.hm-day .hm-ivy {
		position: absolute;
		z-index: 3;
		width: 1.2rem;
		height: 1.8rem;
		border-radius: 50% 40% 55% 45%;
		background: #6eb55c;
		opacity: 0.85;
	}

	.hm-day .hm-ivy-1 {
		left: 0.25rem;
		top: 0.5rem;
		transform: rotate(-18deg);
	}

	.hm-day .hm-ivy-2 {
		left: 0.5rem;
		top: 1.35rem;
		width: 0.9rem;
		height: 1.3rem;
		transform: rotate(14deg);
		background: #86cb6f;
	}

	.hm-day .hm-door-lamp {
		position: absolute;
		z-index: 4;
		top: 0.55rem;
		right: 0.55rem;
		width: 1.15rem;
		height: 1.6rem;
		border-radius: 0.28rem 0.28rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #fff2b8, #ffd166 55%, #e09a28);
		box-shadow:
			0 0 0 0.16rem #a9714b,
			0 0 1rem rgba(255, 205, 100, 0.7);
	}

	.hm-day .hm-door-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.4rem;
		width: 0.6rem;
		height: 0.35rem;
		transform: translateX(-50%);
		border-radius: 999px 999px 0 0;
		background: #8a5a3b;
	}

	/* Round attic window (shared frame, A/Day styling) */
	.hm-window {
		position: relative;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 12.6rem;
		max-width: 78%;
		aspect-ratio: 1;
		margin: -4.1rem auto 0;
		padding: 0.44rem;
		border-radius: 50%;
		background: linear-gradient(145deg, #e8b979, #c58a4c 55%, #a76c34);
		box-shadow:
			0 0 0 0.32rem #fff5e2,
			0 0 0 0.42rem rgba(150, 96, 42, 0.35),
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
		transition:
			box-shadow 260ms ease,
			transform 260ms ease;
	}

	.hm-window.glow,
	.hm-window.stamped {
		box-shadow:
			0 0 0 0.32rem #fff5e2,
			0 0 0 0.58rem rgba(245, 166, 35, 0.72),
			0 0 1.8rem 0.38rem rgba(245, 166, 35, 0.58),
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.3);
	}

	.hm-window-ring {
		position: absolute;
		inset: 0.1rem;
		border-radius: 50%;
		border: 2px dashed rgba(255, 247, 230, 0.45);
		pointer-events: none;
	}

	.hm-window-frame {
		display: block;
		width: 100%;
		height: 100%;
		padding: 0.24rem;
		border-radius: 50%;
		background: #fffdf7;
		overflow: hidden;
		box-shadow: inset 0 0.2rem 0.4rem rgba(90, 55, 20, 0.25);
	}

	.hm-day .hm-shutter {
		position: absolute;
		top: 50%;
		width: 3.2rem;
		height: 7rem;
		transform: translateY(-50%);
		border-radius: 0.45rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.25) 0 2px, transparent 2px 0.5rem),
			linear-gradient(180deg, #76b9a0, #4e9480);
		box-shadow:
			inset 0 0 0 0.2rem rgba(255, 255, 255, 0.18),
			0 0.25rem 0.35rem rgba(60, 45, 25, 0.25);
		z-index: -1;
	}

	.hm-shutter-l {
		left: -1.9rem;
	}

	.hm-shutter-r {
		right: -1.9rem;
	}

	.hm-flowerbox {
		position: absolute;
		left: 50%;
		bottom: -0.72rem;
		display: flex;
		align-items: flex-end;
		justify-content: space-evenly;
		width: 6.2rem;
		height: 1.35rem;
		padding: 0 0.45rem 0.25rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #d39a57, #a56a34);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 215, 0.4),
			0 0.2rem 0.3rem rgba(60, 35, 10, 0.28);
		z-index: 3;
	}

	.hm-flowerbox i {
		display: block;
		width: 0.72rem;
		height: 0.72rem;
		margin-top: -0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd166 0 32%, #f4a3a3 34% 100%);
		box-shadow: 0.32rem 0.12rem 0 -0.18rem #6dbb5c;
	}

	.hm-flowerbox i:nth-child(2n) {
		background: radial-gradient(circle, #fff2b8 0 32%, #ff9a8a 34% 100%);
		transform: translateY(-0.14rem);
	}

	.hm-flowerbox i:nth-child(3n) {
		background: radial-gradient(circle, #ffd166 0 32%, #fff7ec 34% 100%);
	}

	.hm-day .hm-porch {
		margin-top: 1.05rem;
		padding: 0.85rem 0.75rem 0.75rem;
		border-radius: 0.95rem;
		background:
			repeating-linear-gradient(90deg, rgba(110, 65, 25, 0.16) 0 2px, transparent 2px 2.1rem),
			linear-gradient(180deg, #b77b41 0%, #9c6433 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(255, 228, 190, 0.28),
			0 0.34rem 0 #774a24,
			0 0.55rem 0.75rem rgba(70, 40, 15, 0.2);
	}

	.hm-day .hm-porch-roof {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		top: -0.5rem;
		height: 0.62rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: repeating-linear-gradient(
			90deg,
			#d76b52 0 1rem,
			#f0c090 1rem 1.25rem,
			#c45741 1.25rem 2.25rem
		);
		box-shadow: 0 0.16rem 0.2rem rgba(60, 35, 15, 0.25);
	}

	.hm-day .hm-porch-post {
		position: absolute;
		top: -0.36rem;
		width: 0.34rem;
		height: 1rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #f0d7aa, #c79a5e);
	}

	.hm-day .hm-porch-post-l {
		left: 0.65rem;
	}

	.hm-day .hm-porch-post-r {
		right: 0.65rem;
	}

	.hm-day .hm-porch-step {
		background: linear-gradient(180deg, #d8a565, #a56a34);
		box-shadow: 0 0.18rem 0 #7a4c24;
	}

	/* A — doors and gate */
	.hm-day .hm-option {
		min-height: 8.4rem;
		border-radius: 0.9rem 0.9rem 0.55rem 0.55rem;
		box-shadow:
			0 0.32rem 0 rgba(50, 25, 10, 0.42),
			0 0.55rem 0.8rem rgba(40, 22, 8, 0.32);
		perspective: 40rem;
	}

	.hm-day .hm-option.opt-inside {
		background: linear-gradient(180deg, #f06a5c, #cb4439 62%, #a6342c);
		border: 0.24rem solid #fff1dc;
	}

	.hm-day .hm-option.opt-inside .hm-door-face {
		background:
			linear-gradient(
				90deg,
				transparent 0 12%,
				rgba(255, 255, 255, 0.16) 12% 14%,
				transparent 14% 86%,
				rgba(255, 255, 255, 0.16) 86% 88%,
				transparent 88%
			),
			linear-gradient(180deg, transparent 0 46%, rgba(120, 30, 25, 0.3) 46% 48%, transparent 48%),
			repeating-linear-gradient(90deg, rgba(110, 25, 20, 0.16) 0 2px, transparent 2px 1.5rem),
			linear-gradient(180deg, #f27364 0%, #d64b3f 55%, #b23a30 100%);
		box-shadow: inset 0 0.75rem 0 -0.45rem rgba(255, 240, 215, 0.32);
	}

	.hm-day .hm-option.opt-inside .hm-door-face::before {
		content: '';
		position: absolute;
		top: 0.7rem;
		left: 50%;
		width: 2.7rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 1.5rem 1.5rem 0.4rem 0.4rem;
		background:
			linear-gradient(90deg, transparent 46%, #fff1dc 46% 54%, transparent 54%),
			linear-gradient(180deg, transparent 46%, #fff1dc 46% 54%, transparent 54%),
			linear-gradient(160deg, #ffe9a8, #f5a623);
		border: 0.2rem solid #8f3028;
		box-shadow: inset 0 0 0.4rem rgba(120, 60, 10, 0.4);
	}

	.hm-day .hm-option.opt-inside .hm-door-face::after {
		content: '';
		position: absolute;
		right: 0.72rem;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b8, #f5c542 60%, #b98a1a);
		box-shadow: 0 0 0 0.1rem #7d2a22;
	}

	.hm-day .hm-option.opt-inside .hm-door-peek {
		background: radial-gradient(circle at 50% 35%, #fff3b8 0, #ffcf6a 42%, #d9822b 100%);
		box-shadow: inset 0 0 1.4rem rgba(255, 246, 210, 0.85);
	}

	.hm-day .hm-option.opt-outside {
		background: linear-gradient(180deg, #8fd5c0, #56ad98 60%, #3d8a79);
		border: 0.24rem solid #fff1dc;
	}

	.hm-day .hm-option.opt-outside .hm-door-face {
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.42rem,
				rgba(25, 85, 70, 0.3) 0.42rem 0.52rem,
				transparent 0.52rem 1rem
			),
			linear-gradient(
				180deg,
				transparent 0 0.58rem,
				rgba(30, 100, 82, 0.35) 0.58rem 0.72rem,
				transparent 0.72rem
			),
			linear-gradient(180deg, transparent 0 82%, rgba(30, 100, 82, 0.32) 82% 88%, transparent 88%),
			linear-gradient(180deg, #93d8c2 0%, #5bb09a 58%, #418d7c 100%);
		box-shadow: inset 0 0.75rem 0 -0.45rem rgba(255, 250, 232, 0.34);
	}

	.hm-day .hm-option.opt-outside .hm-door-face::before {
		content: '';
		position: absolute;
		top: 0.42rem;
		left: 50%;
		width: 2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd166 55%, #f0a52e);
		border: 0.2rem solid #fff1dc;
		box-shadow: 0 0 0.5rem rgba(255, 240, 200, 0.45);
	}

	.hm-day .hm-option.opt-outside .hm-door-face::after {
		content: '';
		position: absolute;
		right: 0.65rem;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b8, #f5c542 60%, #b98a1a);
		box-shadow: 0 0 0 0.1rem #2b6a5c;
	}

	.hm-day .hm-option.opt-outside .hm-door-peek {
		background: radial-gradient(
			circle at 50% 25%,
			#fffbe0 0,
			#ffd98a 38%,
			#7fc66d 39% 62%,
			#4ea18d 100%
		);
	}

	.hm-day .hm-option.good .hm-door-face {
		animation: hm-door-swing 820ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	@keyframes hm-door-swing {
		0% {
			transform: rotateY(0deg);
		}
		42% {
			transform: rotateY(-58deg);
		}
		72% {
			transform: rotateY(-48deg);
		}
		100% {
			transform: rotateY(-52deg);
		}
	}

	.hm-day .hm-option.opt-inside.good .hm-door-face {
		transform: rotateY(-52deg);
	}

	.hm-day .hm-option.opt-outside.good .hm-door-face {
		animation-name: hm-gate-swing;
		transform: rotateY(-52deg);
	}

	@keyframes hm-gate-swing {
		0% {
			transform: rotateY(0deg);
		}
		42% {
			transform: rotateY(52deg);
		}
		72% {
			transform: rotateY(43deg);
		}
		100% {
			transform: rotateY(47deg);
		}
	}

	.hm-day .hm-bunny {
		right: -0.4rem;
		bottom: 0.95rem;
		width: 4.3rem;
		height: 4.3rem;
	}

	.hm-day .hm-mat {
		position: absolute;
		left: 1.4rem;
		bottom: 0.55rem;
		width: 4.2rem;
		height: 1.05rem;
		border-radius: 0.35rem;
		background: repeating-linear-gradient(90deg, #c98f4d 0 0.4rem, #e4b373 0.4rem 0.8rem);
		box-shadow: inset 0 0 0 0.12rem #8f5c28;
		background-color: #c98f4d;
	}

	/* ── B — Twilight lantern porch (hm-dusk) ────────────────────────────── */
	.hm-dusk {
		background: linear-gradient(
			180deg,
			#131739 0%,
			#232458 26%,
			#47357f 48%,
			#7a4f96 61%,
			#3a5d68 61%,
			#234238 100%
		);
		border-color: #3b3e77;
		padding: 2.9rem 1rem 1.25rem;
	}

	.hm-dusk .hm-moon {
		position: absolute;
		top: 1rem;
		right: 1.7rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 34%, #fffbe6, #ffe9a3 60%, #f4d27a);
		box-shadow: inset -0.55rem -0.3rem 0 rgba(214, 178, 95, 0.32);
		z-index: 1;
	}

	.hm-dusk .hm-moon-glow {
		position: absolute;
		top: 0.35rem;
		right: 1.05rem;
		width: 4.3rem;
		height: 4.3rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 236, 170, 0.4) 0%, rgba(255, 236, 170, 0) 68%);
		animation: hm-moon-glow 4s ease-in-out infinite;
	}

	.hm-star {
		position: absolute;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff8dc;
		box-shadow: 0 0 0.45rem rgba(255, 248, 220, 0.9);
		animation: hm-star-twinkle 2.8s ease-in-out infinite;
	}

	.hm-star-1 {
		top: 0.75rem;
		left: 1.4rem;
	}

	.hm-star-2 {
		top: 2rem;
		left: 8%;
		animation-delay: -0.6s;
	}

	.hm-star-3 {
		top: 0.55rem;
		left: 27%;
		animation-delay: -1.2s;
	}

	.hm-star-4 {
		top: 2.4rem;
		left: 41%;
		animation-delay: -1.9s;
	}

	.hm-star-5 {
		top: 0.85rem;
		left: 55%;
		animation-delay: -0.9s;
	}

	.hm-star-6 {
		top: 2.8rem;
		left: 68%;
		animation-delay: -2.2s;
	}

	.hm-star-7 {
		top: 0.65rem;
		right: 26%;
		animation-delay: -1.4s;
	}

	.hm-star-8 {
		top: 3.6rem;
		right: 8%;
		animation-delay: -0.3s;
	}

	.hm-star-9 {
		top: 4.4rem;
		left: 15%;
		animation-delay: -1.7s;
	}

	.hm-star-10 {
		top: 4rem;
		left: 47%;
		animation-delay: -2.5s;
	}

	.hm-dusk .hm-hill-1 {
		top: 44%;
		left: -12%;
		width: 66%;
		height: 24%;
		background: #1c3657;
	}

	.hm-dusk .hm-hill-2 {
		top: 41%;
		right: -14%;
		width: 68%;
		height: 27%;
		background: #244563;
	}

	.hm-dusk .hm-pine {
		position: absolute;
		bottom: 24%;
		width: 0;
		height: 0;
		border-left: 1.5rem solid transparent;
		border-right: 1.5rem solid transparent;
		border-bottom: 6.4rem solid #1b4a45;
		filter: drop-shadow(0 0.3rem 0.3rem rgba(5, 10, 20, 0.35));
	}

	.hm-dusk .hm-pine::after {
		content: '';
		position: absolute;
		left: -1.05rem;
		top: 2.3rem;
		width: 0;
		height: 0;
		border-left: 2.1rem solid transparent;
		border-right: 2.1rem solid transparent;
		border-bottom: 4.6rem solid #225850;
	}

	.hm-dusk .hm-pine-1 {
		left: 3%;
		transform: scale(1.05);
	}

	.hm-dusk .hm-pine-2 {
		right: 5%;
		bottom: 27%;
		transform: scale(1.25);
	}

	.hm-dusk .hm-pine-3 {
		left: 15%;
		bottom: 19%;
		transform: scale(0.72);
		opacity: 0.9;
	}

	.hm-dusk .hm-lawn {
		height: 40%;
		background:
			radial-gradient(circle at 18% 30%, rgba(255, 226, 150, 0.2) 0 0.22rem, transparent 0.26rem),
			radial-gradient(circle at 78% 56%, rgba(255, 226, 150, 0.18) 0 0.18rem, transparent 0.22rem),
			linear-gradient(180deg, #2f5a4d 0%, #24483d 52%, #1b3830 100%);
	}

	.hm-dusk .hm-path-dusk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 48%;
		height: 29%;
		transform: translateX(-50%);
		clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
		background:
			radial-gradient(ellipse at 50% 26%, rgba(255, 214, 120, 0.5) 0, transparent 56%),
			repeating-linear-gradient(180deg, rgba(15, 25, 35, 0.32) 0 2px, transparent 2px 1.15rem),
			linear-gradient(180deg, #77809a, #4d5870);
	}

	.hm-dusk .hm-bush-1 {
		left: 7%;
		bottom: 13%;
		width: 4.8rem;
		height: 3rem;
		background: radial-gradient(circle at 35% 28%, #2f6b5d, #173b36 78%);
	}

	.hm-dusk .hm-bush-2 {
		right: 8%;
		bottom: 12%;
		width: 4.2rem;
		height: 2.6rem;
		background: radial-gradient(circle at 35% 28%, #326f61, #1a403a 78%);
	}

	.hm-dusk .hm-firefly {
		position: absolute;
		z-index: 3;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: #ffe58a;
		box-shadow: 0 0 0.65rem 0.18rem rgba(255, 229, 138, 0.8);
		animation: hm-firefly-drift 3.8s ease-in-out infinite;
	}

	.hm-dusk .hm-firefly-1 {
		top: 37%;
		left: 12%;
	}

	.hm-dusk .hm-firefly-2 {
		top: 46%;
		right: 14%;
		animation-delay: -1.4s;
		animation-duration: 4.4s;
	}

	.hm-dusk .hm-firefly-3 {
		top: 29%;
		left: 30%;
		animation-delay: -2.4s;
	}

	.hm-dusk .hm-firefly-4 {
		top: 33%;
		right: 28%;
		animation-delay: -0.8s;
		animation-duration: 4.1s;
	}

	.hm-cottage-dusk {
		padding-top: 4.5rem;
	}

	.hm-dusk .hm-roof {
		position: absolute;
		z-index: 2;
		top: 0.4rem;
		left: -0.85rem;
		right: -0.85rem;
		height: 4.9rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(0deg, rgba(8, 12, 35, 0.38) 0 2px, transparent 2px 0.72rem),
			linear-gradient(160deg, #6a79c2 0%, #4755a0 52%, #2f3b7d 100%);
		filter: drop-shadow(0 0.24rem 0.35rem rgba(4, 8, 25, 0.5));
	}

	.hm-dusk .hm-eave {
		position: absolute;
		z-index: 4;
		top: 4.35rem;
		left: -1.05rem;
		right: -1.05rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #c3b5e8, #7e73b8);
		box-shadow: 0 0.18rem 0.28rem rgba(4, 8, 25, 0.45);
	}

	.hm-dusk .hm-chimney {
		position: absolute;
		z-index: 1;
		top: 0.1rem;
		right: 17%;
		width: 1.9rem;
		height: 3.1rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background:
			repeating-linear-gradient(0deg, rgba(8, 10, 35, 0.32) 0 2px, transparent 2px 0.54rem),
			repeating-linear-gradient(90deg, #5d5a94 0 0.62rem, #4d4a82 0.62rem 1.24rem);
		box-shadow: inset 0 0.34rem 0 #353264;
	}

	.hm-dusk .hm-chimney::before {
		content: '';
		position: absolute;
		top: -0.26rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #8a83c4, #4f4a8a);
	}

	.hm-dusk .hm-smoke {
		top: 0.3rem;
		right: calc(17% + 0.35rem);
		background: rgba(214, 208, 250, 0.55);
	}

	.hm-dusk .hm-wall {
		position: relative;
		z-index: 1;
		display: flow-root;
		padding: 0 1.05rem 1rem;
		border-radius: 0.65rem 0.65rem 0.95rem 0.95rem;
		background:
			repeating-linear-gradient(0deg, rgba(12, 16, 45, 0.28) 0 2px, transparent 2px 1.15rem),
			radial-gradient(circle at 20% 34%, rgba(255, 255, 255, 0.08) 0 0.15rem, transparent 0.19rem),
			linear-gradient(180deg, #3d4478 0%, #303766 58%, #262c54 100%);
		box-shadow:
			0 0.48rem 0 #1b2144,
			0 0.8rem 1.2rem rgba(3, 6, 22, 0.55),
			inset 0 0 0 0.14rem rgba(190, 180, 250, 0.14);
	}

	.hm-dusk .hm-string-lights {
		position: absolute;
		z-index: 6;
		top: 4.3rem;
		left: 5%;
		right: 5%;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding-top: 0.3rem;
		border-top: 2px solid rgba(210, 200, 250, 0.32);
		pointer-events: none;
	}

	.hm-bulb {
		display: block;
		width: 0.52rem;
		height: 0.68rem;
		border-radius: 50% 50% 55% 55%;
		background: radial-gradient(circle at 40% 30%, #fff7cf, #ffd166 55%, #e09a28);
		box-shadow: 0 0 0.65rem 0.12rem rgba(255, 209, 102, 0.68);
		animation: hm-bulb-flicker 2.4s ease-in-out infinite;
	}

	.hm-bulb:nth-child(1) {
		transform: translateY(0.04rem);
	}

	.hm-bulb:nth-child(2) {
		transform: translateY(0.24rem);
	}

	.hm-bulb:nth-child(3) {
		transform: translateY(0.42rem);
	}

	.hm-bulb:nth-child(4) {
		transform: translateY(0.52rem);
	}

	.hm-bulb:nth-child(5) {
		transform: translateY(0.58rem);
	}

	.hm-bulb:nth-child(6) {
		transform: translateY(0.52rem);
	}

	.hm-bulb:nth-child(7) {
		transform: translateY(0.42rem);
	}

	.hm-bulb:nth-child(8) {
		transform: translateY(0.24rem);
	}

	.hm-bulb:nth-child(9) {
		transform: translateY(0.04rem);
	}

	.hm-bulb:nth-child(2n) {
		background: radial-gradient(circle at 40% 30%, #fff, #ffb8c6 55%, #e4574f);
		box-shadow: 0 0 0.6rem 0.1rem rgba(255, 160, 175, 0.6);
		animation-delay: -0.7s;
	}

	.hm-bulb:nth-child(3n) {
		background: radial-gradient(circle at 40% 30%, #e8fbff, #9fe0e8 55%, #5aa9e6);
		box-shadow: 0 0 0.6rem 0.1rem rgba(150, 220, 240, 0.62);
		animation-delay: -1.3s;
	}

	.hm-dusk .hm-lit-window {
		position: absolute;
		z-index: 3;
		bottom: 1.3rem;
		width: 2rem;
		height: 2.4rem;
		border-radius: 1rem 1rem 0.3rem 0.3rem;
		background:
			linear-gradient(90deg, transparent 46%, rgba(80, 45, 15, 0.55) 46% 54%, transparent 54%),
			linear-gradient(180deg, #fff3b8, #ffd166 55%, #f0a52e);
		border: 0.2rem solid #1b2144;
		box-shadow:
			0 0 1.2rem 0.2rem rgba(255, 209, 102, 0.55),
			inset 0 0 0.4rem rgba(120, 60, 10, 0.4);
	}

	.hm-dusk .hm-lit-window-1 {
		left: 2.8rem;
	}

	.hm-dusk .hm-lit-window-2 {
		right: 2.8rem;
	}

	.hm-dusk .hm-window {
		margin: -4.1rem auto 0;
		background: linear-gradient(145deg, #9a8bd6, #5d5299 55%, #3e3672);
		box-shadow:
			0 0 0 0.32rem #dcd3ff,
			0 0 0 0.42rem rgba(40, 35, 95, 0.6),
			0 0.55rem 1rem rgba(4, 6, 30, 0.55),
			0 0 1.5rem rgba(255, 214, 130, 0.28);
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.hm-dusk .hm-window.drag-source:hover {
		box-shadow:
			0 0 0 0.32rem #dcd3ff,
			0 0 0 0.52rem rgba(255, 214, 122, 0.68),
			0 0 1.9rem 0.3rem rgba(255, 205, 100, 0.45),
			0 0.55rem 1rem rgba(4, 6, 30, 0.55);
	}

	.hm-medallion-glow {
		position: absolute;
		inset: -0.55rem;
		border-radius: 50%;
		border: 2px dashed rgba(255, 223, 140, 0.65);
		animation: hm-medallion-pulse 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.hm-drag-cue {
		position: absolute;
		right: -0.35rem;
		bottom: 0.15rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #ffe08a, #f5a623);
		box-shadow:
			0 0 0 0.16rem #fff5e2,
			0 0.2rem 0.4rem rgba(20, 12, 40, 0.4);
		pointer-events: none;
	}

	.hm-grip {
		display: grid;
		grid-template-columns: repeat(3, 0.2rem);
		gap: 0.11rem 0.16rem;
	}

	.hm-grip i {
		display: block;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #6b4218;
	}

	.hm-dusk .hm-window.glow {
		box-shadow:
			0 0 0 0.32rem #dcd3ff,
			0 0 0 0.58rem rgba(255, 205, 100, 0.75),
			0 0 2rem 0.45rem rgba(255, 205, 100, 0.62),
			0 0.55rem 1rem rgba(4, 6, 30, 0.55);
	}

	.hm-dusk .hm-flowerbox {
		display: none;
	}

	.hm-dusk .hm-porch {
		margin-top: 1.05rem;
		padding: 0.9rem 0.75rem 0.75rem;
		border-radius: 0.95rem;
		background:
			repeating-linear-gradient(90deg, rgba(8, 12, 35, 0.35) 0 2px, transparent 2px 2.1rem),
			linear-gradient(180deg, #4a5088 0%, #343a6b 100%);
		box-shadow:
			inset 0 0.24rem 0 rgba(205, 195, 255, 0.18),
			0 0.34rem 0 #1e2348,
			0 0.55rem 0.85rem rgba(3, 6, 22, 0.45);
	}

	.hm-dusk .hm-lantern-post {
		position: absolute;
		top: -0.42rem;
		width: 0.32rem;
		height: 1.5rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #6d68a6, #2f3260);
	}

	.hm-dusk .hm-lantern-post-l {
		left: 0.45rem;
	}

	.hm-dusk .hm-lantern-post-r {
		right: 0.45rem;
	}

	.hm-dusk .hm-lantern-head {
		position: absolute;
		top: -0.6rem;
		left: 50%;
		width: 1.05rem;
		height: 1.3rem;
		transform: translateX(-50%);
		border-radius: 0.32rem;
		background: radial-gradient(circle at 45% 40%, #fff8cf, #ffd166 55%, #e09a28);
		box-shadow:
			0 0 0 0.14rem #23274f,
			0 0 1.1rem 0.25rem rgba(255, 205, 100, 0.72);
		animation: hm-lantern-flicker 2.6s ease-in-out infinite;
	}

	.hm-dusk .hm-lantern-head::before {
		content: '';
		position: absolute;
		top: -0.26rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.28rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #23274f;
	}

	.hm-dusk .hm-porch-step {
		background: linear-gradient(180deg, #5b629b, #2c3160);
		box-shadow: 0 0.18rem 0 #171b3d;
	}

	.hm-dusk .hm-option {
		min-height: 8.4rem;
		border-radius: 0.9rem 0.9rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #3d4379, #252a55 62%, #1a1e42);
		border: 0.24rem solid #d5ccff;
		box-shadow:
			0 0.32rem 0 rgba(4, 6, 24, 0.6),
			0 0.55rem 0.9rem rgba(2, 4, 18, 0.55);
		perspective: 40rem;
	}

	.hm-dusk .hm-option .hm-door-face {
		background:
			linear-gradient(
				90deg,
				transparent 0 12%,
				rgba(210, 200, 255, 0.16) 12% 14%,
				transparent 14% 86%,
				rgba(210, 200, 255, 0.16) 86% 88%,
				transparent 88%
			),
			linear-gradient(180deg, transparent 0 46%, rgba(8, 10, 35, 0.42) 46% 48%, transparent 48%),
			repeating-linear-gradient(90deg, rgba(8, 10, 35, 0.28) 0 2px, transparent 2px 1.5rem),
			linear-gradient(180deg, #4d5590 0%, #343b70 55%, #242a55 100%);
		box-shadow: inset 0 0.75rem 0 -0.45rem rgba(220, 210, 255, 0.2);
	}

	.hm-dusk .hm-option .hm-door-face::before {
		content: '';
		position: absolute;
		top: 0.62rem;
		left: 50%;
		width: 2.8rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border-radius: 1.5rem 1.5rem 0.4rem 0.4rem;
		background:
			linear-gradient(90deg, transparent 46%, #1b2144 46% 54%, transparent 54%),
			linear-gradient(180deg, transparent 46%, #1b2144 46% 54%, transparent 54%),
			linear-gradient(160deg, #fff8cf, #ffd166 55%, #f0a52e);
		border: 0.2rem solid #1b2144;
		box-shadow: 0 0 0.9rem rgba(255, 209, 102, 0.65);
	}

	.hm-dusk .hm-option .hm-door-face::after {
		content: '';
		position: absolute;
		right: 0.72rem;
		top: 52%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3b8, #f5c542 60%, #b98a1a);
		box-shadow: 0 0 0 0.1rem #121636;
	}

	.hm-dusk .hm-option.opt-inside .hm-door-face {
		background:
			linear-gradient(
				90deg,
				transparent 0 12%,
				rgba(255, 220, 190, 0.16) 12% 14%,
				transparent 14% 86%,
				rgba(255, 220, 190, 0.16) 86% 88%,
				transparent 88%
			),
			repeating-linear-gradient(90deg, rgba(8, 10, 35, 0.28) 0 2px, transparent 2px 1.5rem),
			linear-gradient(180deg, #6f4c63 0%, #54384f 55%, #3d2840 100%);
	}

	.hm-dusk .hm-option.opt-outside .hm-door-face {
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 0.42rem,
				rgba(4, 10, 30, 0.45) 0.42rem 0.52rem,
				transparent 0.52rem 1rem
			),
			linear-gradient(
				180deg,
				transparent 0 0.58rem,
				rgba(4, 10, 30, 0.5) 0.58rem 0.72rem,
				transparent 0.72rem
			),
			linear-gradient(180deg, transparent 0 82%, rgba(4, 10, 30, 0.45) 82% 88%, transparent 88%),
			linear-gradient(180deg, #3d6079 0%, #29475e 58%, #1d3448 100%);
	}

	.hm-dusk .hm-option .hm-door-peek {
		background: radial-gradient(
			circle at 50% 42%,
			#fff8d6 0,
			#ffd57a 34%,
			#e08f2e 72%,
			#7a3f18 100%
		);
		box-shadow: inset 0 0 1.6rem rgba(255, 240, 190, 0.9);
	}

	.hm-dusk .hm-option.opt-outside .hm-door-peek {
		background: radial-gradient(
			circle at 50% 22%,
			#fff8d6 0,
			#ffd57a 34%,
			#3f6c8a 42%,
			#1f3c58 100%
		);
	}

	.hm-dusk .hm-option.good .hm-door-face {
		animation: hm-door-swing 820ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.hm-dusk .hm-option.opt-outside.good .hm-door-face {
		animation-name: hm-gate-swing;
	}

	.hm-dusk .hm-option.opt-inside.good .hm-door-face,
	.hm-dusk .hm-option.opt-outside.good .hm-door-face {
		transform: rotateY(-52deg);
	}

	.hm-dusk .hm-option.opt-outside.good .hm-door-face {
		transform: rotateY(47deg);
	}

	.hm-dusk .hm-option.drag-hover {
		border-color: #ffd775;
	}

	.hm-dusk .hm-option-label {
		text-shadow: 0 0.1rem 0.2rem rgba(4, 6, 24, 0.65);
	}

	.hm-dusk .hm-bunny {
		left: -0.35rem;
		bottom: 0.9rem;
		width: 4.2rem;
		height: 4.2rem;
	}

	/* ── C — Autumn sticker lodge (hm-autumn) ────────────────────────────── */
	.hm-autumn {
		background:
			radial-gradient(circle at 12% 18%, rgba(255, 228, 170, 0.4) 0, transparent 34%),
			linear-gradient(
				180deg,
				#ffb765 0%,
				#ffd08a 22%,
				#ffe6b8 40%,
				#d98c4c 40%,
				#b96a3a 64%,
				#8f4c2a 100%
			);
		border-color: #d6a067;
		padding: 2.6rem 1rem 1.15rem;
	}

	.hm-autumn .hm-autumn-sun {
		position: absolute;
		top: 1.1rem;
		right: 1.9rem;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff4c2, #ffc24a 58%, #f08a2a);
		box-shadow:
			0 0 0 0.65rem rgba(255, 210, 130, 0.3),
			0 0 2.1rem rgba(255, 180, 80, 0.75);
		animation: hm-sun-pulse 4.2s ease-in-out infinite;
	}

	.hm-autumn .hm-cloud-1 {
		top: 1.2rem;
		left: 1.2rem;
		width: 3.6rem;
		background: #fff6e6;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #fff6e6,
			-0.9rem 0.32rem 0 -0.28rem #fff6e6;
		opacity: 0.82;
	}

	.hm-autumn .hm-cloud-2 {
		top: 2.9rem;
		left: 37%;
		width: 2.6rem;
		height: 0.72rem;
		background: #fff1db;
		box-shadow:
			1rem 0.26rem 0 -0.2rem #fff1db,
			-0.8rem 0.28rem 0 -0.26rem #fff1db;
		opacity: 0.7;
		animation-direction: alternate-reverse;
		animation-duration: 15s;
	}

	.hm-autumn .hm-hill-1 {
		top: 27%;
		left: -10%;
		width: 62%;
		height: 25%;
		background: #e3a55f;
	}

	.hm-autumn .hm-hill-2 {
		top: 24%;
		right: -12%;
		width: 64%;
		height: 28%;
		background: #efba76;
	}

	.hm-autumn .hm-lawn {
		height: 62%;
		background:
			radial-gradient(circle at 16% 30%, #f5c06f 0 0.22rem, transparent 0.26rem),
			radial-gradient(circle at 84% 46%, #e9a35a 0 0.2rem, transparent 0.24rem),
			radial-gradient(circle at 30% 72%, #f2b463 0 0.18rem, transparent 0.22rem),
			linear-gradient(180deg, #d58f4f 0%, #b96d3b 42%, #93502b 100%);
	}

	.hm-autumn .hm-oak {
		position: absolute;
		width: 2.2rem;
		height: 7rem;
		bottom: 22%;
		border-radius: 0.35rem;
		background: linear-gradient(90deg, #6f4328, #8f5a36 60%, #5c3721);
	}

	.hm-autumn .hm-oak::before,
	.hm-autumn .hm-oak::after {
		content: '';
		position: absolute;
		border-radius: 50%;
	}

	.hm-autumn .hm-oak::before {
		width: 6.4rem;
		height: 5.6rem;
		left: -2.1rem;
		top: -4.8rem;
		background: radial-gradient(circle at 35% 30%, #ffb14a, #e2702f 70%, #bf4f1f);
		box-shadow:
			inset -0.25rem -0.25rem 0 rgba(110, 35, 10, 0.2),
			1.8rem 0.7rem 0 -0.8rem #e88f3a;
	}

	.hm-autumn .hm-oak::after {
		width: 4.4rem;
		height: 4.2rem;
		left: -0.8rem;
		top: -6.6rem;
		background: radial-gradient(circle at 35% 30%, #ffd166, #ef8c3b 72%);
		box-shadow: 2.1rem 1.5rem 0 -0.7rem #d96a2c;
	}

	.hm-autumn .hm-oak-1 {
		left: 3.5%;
		transform: scale(0.94);
	}

	.hm-autumn .hm-oak-2 {
		right: 3%;
		bottom: 24%;
		transform: scale(1.08);
	}

	.hm-autumn .hm-rail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 25%;
		height: 2.6rem;
		background:
			repeating-linear-gradient(90deg, #7d4c2c 0 0.42rem, transparent 0.42rem 1.7rem),
			linear-gradient(
				180deg,
				transparent 0 0.42rem,
				#9a6038 0.42rem 0.7rem,
				transparent 0.7rem 1.32rem,
				#8a5430 1.32rem 1.6rem,
				transparent 1.6rem
			);
		opacity: 0.85;
	}

	.hm-autumn .hm-leaf {
		position: absolute;
		z-index: 2;
		width: 0.72rem;
		height: 0.48rem;
		border-radius: 70% 20% 70% 20%;
		background: linear-gradient(135deg, #ffd166, #e4574f);
		opacity: 0.9;
		animation: hm-leaf-fall 6s linear infinite;
	}

	.hm-leaf-1 {
		left: 8%;
		top: -1rem;
		animation-delay: -0.4s;
	}

	.hm-leaf-2 {
		left: 24%;
		top: -1.2rem;
		animation-delay: -2.1s;
		background: linear-gradient(135deg, #ffb14a, #c7421f);
	}

	.hm-leaf-3 {
		left: 40%;
		top: -0.8rem;
		animation-delay: -3.4s;
		background: linear-gradient(135deg, #ffe08a, #ef8c3b);
	}

	.hm-leaf-4 {
		left: 58%;
		top: -1.1rem;
		animation-delay: -1.2s;
	}

	.hm-leaf-5 {
		left: 72%;
		top: -1rem;
		animation-delay: -4.3s;
		background: linear-gradient(135deg, #ffc76b, #d95b2c);
	}

	.hm-leaf-6 {
		left: 86%;
		top: -1.2rem;
		animation-delay: -2.8s;
		background: linear-gradient(135deg, #ffe08a, #e4574f);
	}

	.hm-leaf-7 {
		left: 32%;
		top: -0.9rem;
		animation-delay: -5.1s;
		animation-duration: 7s;
	}

	.hm-leaf-8 {
		left: 65%;
		top: -0.9rem;
		animation-delay: -0.9s;
		animation-duration: 6.6s;
		background: linear-gradient(135deg, #ffb14a, #b9541f);
	}

	.hm-autumn .hm-pumpkin {
		position: absolute;
		z-index: 2;
		bottom: 4%;
		width: 2.5rem;
		height: 1.9rem;
		border-radius: 48% 48% 42% 42%;
		background:
			radial-gradient(circle at 50% 0, transparent 0 0.2rem, transparent 0.2rem),
			repeating-linear-gradient(90deg, rgba(130, 55, 10, 0.28) 0 2px, transparent 2px 0.62rem),
			linear-gradient(180deg, #ffa33c, #e2702a 70%, #c4521d);
		box-shadow: inset 0 0.18rem 0 rgba(255, 235, 190, 0.35);
	}

	.hm-autumn .hm-pumpkin::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 0.34rem;
		height: 0.55rem;
		transform: translateX(-50%) rotate(8deg);
		border-radius: 0.2rem;
		background: #5f7f2e;
	}

	.hm-pumpkin-1 {
		left: 6%;
	}

	.hm-pumpkin-2 {
		left: 12%;
		bottom: 3%;
		width: 1.8rem;
		height: 1.4rem;
	}

	.hm-pumpkin-3 {
		right: 8%;
		bottom: 4%;
		width: 2.1rem;
		height: 1.6rem;
	}

	.hm-autumn .hm-hay {
		position: absolute;
		z-index: 2;
		bottom: 4%;
		width: 3.6rem;
		height: 2rem;
		border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(90deg, rgba(120, 80, 20, 0.28) 0 2px, transparent 2px 0.42rem),
			linear-gradient(180deg, #f4d27a, #cca24e 75%, #a67e36);
		box-shadow: inset 0 0.24rem 0 rgba(255, 246, 210, 0.4);
	}

	.hm-hay-1 {
		right: 2%;
	}

	.hm-hay-2 {
		right: 14%;
		bottom: 3%;
		width: 2.6rem;
		height: 1.5rem;
		opacity: 0.92;
	}

	.hm-lodge {
		padding-top: 4.3rem;
		width: min(100%, 29.5rem);
	}

	.hm-autumn .hm-roof {
		position: absolute;
		z-index: 2;
		top: 0.15rem;
		left: -0.7rem;
		right: -0.7rem;
		height: 4.8rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background:
			repeating-linear-gradient(0deg, rgba(70, 30, 10, 0.32) 0 2px, transparent 2px 0.68rem),
			linear-gradient(160deg, #a9582f 0%, #8a4223 52%, #6d3119 100%);
		filter: drop-shadow(0 0.26rem 0.32rem rgba(70, 35, 15, 0.35));
	}

	.hm-autumn .hm-eave {
		position: absolute;
		z-index: 4;
		top: 4.05rem;
		left: -0.9rem;
		right: -0.9rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #fff3dc, #e8cfa6);
		box-shadow: 0 0.18rem 0.24rem rgba(70, 35, 15, 0.28);
	}

	.hm-autumn .hm-chimney {
		position: absolute;
		z-index: 1;
		top: -0.1rem;
		right: 16%;
		width: 1.9rem;
		height: 3rem;
		border-radius: 0.22rem 0.22rem 0 0;
		background:
			repeating-linear-gradient(0deg, rgba(60, 25, 10, 0.28) 0 2px, transparent 2px 0.54rem),
			repeating-linear-gradient(90deg, #9c5a3a 0 0.62rem, #854a2e 0.62rem 1.24rem);
		box-shadow: inset 0 0.34rem 0 #6f3a21;
	}

	.hm-autumn .hm-chimney::before {
		content: '';
		position: absolute;
		top: -0.26rem;
		left: -0.18rem;
		right: -0.18rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #c98a5c, #7d4527);
	}

	.hm-autumn .hm-smoke {
		top: 0.1rem;
		right: calc(16% + 0.35rem);
		background: rgba(255, 244, 226, 0.85);
	}

	.hm-autumn .hm-wall {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0.8rem 1.05rem 0.95rem;
		border-radius: 0.8rem;
		background:
			repeating-linear-gradient(0deg, rgba(120, 70, 30, 0.14) 0 2px, transparent 2px 1.05rem),
			radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.35) 0 0.16rem, transparent 0.2rem),
			linear-gradient(180deg, #fff0d6 0%, #f2d6ab 60%, #e2bc87 100%);
		box-shadow:
			0 0.48rem 0 #c99c68,
			0 0.85rem 1.2rem rgba(70, 35, 15, 0.32),
			0 0 0 0.36rem #fffaf0;
	}

	.hm-autumn .hm-lodge-sign {
		position: absolute;
		top: -0.55rem;
		left: 50%;
		z-index: 5;
		width: 4.2rem;
		height: 1.1rem;
		transform: translateX(-50%) rotate(-2deg);
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #b9793f, #8f5828);
		box-shadow: 0 0.16rem 0.24rem rgba(60, 30, 10, 0.3);
	}

	.hm-autumn .hm-window {
		margin: 1rem auto 0.85rem;
		width: 11.8rem;
		max-width: 76%;
		padding: 0.48rem;
		background: #fffdf7;
		box-shadow:
			0 0 0 0.34rem #fffdf7,
			0 0 0 0.46rem #e8c08a,
			0 0.5rem 0.85rem rgba(70, 35, 15, 0.3);
		transition:
			box-shadow 240ms ease,
			transform 240ms ease;
	}

	.hm-autumn .hm-window-frame {
		padding: 0;
		background: #fffdf7;
	}

	.hm-autumn .hm-window-frame .io-scene-art {
		border-radius: 50%;
		overflow: hidden;
	}

	.hm-autumn .hm-frame-dash {
		position: absolute;
		inset: -0.62rem;
		border-radius: 50%;
		border: 2px dashed rgba(255, 250, 240, 0.95);
		pointer-events: none;
	}

	.hm-autumn .hm-tape {
		position: absolute;
		z-index: 5;
		width: 3.1rem;
		height: 0.9rem;
		border-radius: 0.15rem;
		background: repeating-linear-gradient(
			45deg,
			rgba(255, 209, 102, 0.86) 0 0.35rem,
			rgba(245, 166, 35, 0.82) 0.35rem 0.7rem
		);
		box-shadow: 0 0.1rem 0.2rem rgba(90, 50, 15, 0.24);
		opacity: 0.95;
		pointer-events: none;
	}

	.hm-tape-l {
		top: 0.15rem;
		left: -1.5rem;
		transform: rotate(-38deg);
	}

	.hm-tape-r {
		top: 0.15rem;
		right: -1.5rem;
		transform: rotate(38deg);
	}

	.hm-autumn .hm-window.io-scene-drop {
		cursor: pointer;
	}

	.hm-autumn .hm-window.drag-hover {
		transform: scale(1.045) rotate(-1deg);
		box-shadow:
			0 0 0 0.34rem #fffdf7,
			0 0 0 0.6rem #f5a623,
			0 0 1.8rem 0.4rem rgba(245, 166, 35, 0.65),
			0 0.5rem 0.85rem rgba(70, 35, 15, 0.3);
	}

	.hm-autumn .hm-window.stamped {
		transform: scale(1.03) rotate(1deg);
		box-shadow:
			0 0 0 0.34rem #fffdf7,
			0 0 0 0.58rem rgba(245, 166, 35, 0.8),
			0 0 1.8rem 0.4rem rgba(245, 166, 35, 0.58),
			0 0.5rem 0.85rem rgba(70, 35, 15, 0.3);
	}

	.hm-frame-stamp {
		position: absolute;
		right: -0.1rem;
		bottom: -0.1rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 0.18rem solid #fffdf7;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		color: #6b4218;
		font-size: 1.35rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.22rem 0.4rem rgba(80, 45, 10, 0.32);
		transform: scale(0) rotate(-28deg);
		opacity: 0;
		transition:
			transform 260ms cubic-bezier(0.3, 1.6, 0.5, 1),
			opacity 160ms ease;
		pointer-events: none;
	}

	.hm-frame-stamp.show {
		transform: scale(1) rotate(-10deg);
		opacity: 1;
	}

	.hm-autumn .hm-bunny {
		right: -0.85rem;
		bottom: 5.1rem;
		width: 4.1rem;
		height: 4.1rem;
		transform: rotate(4deg);
		z-index: 6;
	}

	.hm-dock {
		position: relative;
		z-index: 6;
		margin: 0.95rem auto 0;
		width: min(100%, 27rem);
		padding: 1rem 0.9rem 0.95rem;
		border-radius: 1.15rem;
		background:
			repeating-linear-gradient(0deg, rgba(130, 90, 45, 0.12) 0 2px, transparent 2px 0.9rem),
			linear-gradient(180deg, #fffaf0 0%, #f6e6c9 100%);
		border: 2px dashed #d6ae7a;
		box-shadow:
			0 0.4rem 0 #c99c68,
			0 0.65rem 0.95rem rgba(70, 35, 15, 0.28);
	}

	.hm-dock-tape {
		position: absolute;
		top: -0.55rem;
		width: 4.2rem;
		height: 1rem;
		border-radius: 0.15rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 209, 102, 0.9) 0 0.42rem,
			rgba(255, 247, 230, 0.9) 0.42rem 0.84rem
		);
		box-shadow: 0 0.1rem 0.2rem rgba(90, 50, 15, 0.2);
	}

	.hm-dock-tape-l {
		left: 1.2rem;
		transform: rotate(-3deg);
	}

	.hm-dock-tape-r {
		right: 1.2rem;
		transform: rotate(2deg);
	}

	.hm-autumn .hm-option {
		min-height: 6.6rem;
		padding: 0.15rem;
		border-radius: 1.45rem;
		background: linear-gradient(180deg, #f06a5c, #c94236 72%, #a83229);
		border: 0.28rem solid #fffdf7;
		box-shadow:
			0 0 0 2px #e7c08c,
			0 0.32rem 0 #b98751,
			0 0.55rem 0.8rem rgba(70, 35, 15, 0.26);
		perspective: none;
		touch-action: none;
	}

	.hm-autumn .hm-option.opt-outside {
		background: linear-gradient(180deg, #46a595, #2f7d70 72%, #225f55);
	}

	.hm-autumn .hm-option .hm-door-face,
	.hm-autumn .hm-option .hm-door-peek {
		display: none;
	}

	.hm-autumn .hm-option::before {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border-radius: 1.05rem;
		border: 1px dashed rgba(255, 253, 247, 0.45);
		pointer-events: none;
		z-index: 2;
	}

	.hm-autumn .hm-option::after {
		content: '';
		position: absolute;
		right: 0.5rem;
		bottom: 0.45rem;
		width: 1.15rem;
		height: 1.15rem;
		border-radius: 0 0 0.9rem 0;
		background: linear-gradient(135deg, transparent 48%, #f6e6c9 50%, #fffaf0 100%);
		opacity: 0.9;
		z-index: 3;
		pointer-events: none;
		transition: transform 160ms ease;
	}

	.hm-autumn .hm-option:hover:not(:disabled)::after {
		transform: translate(0.1rem, 0.1rem) scale(1.08);
	}

	.hm-autumn .hm-option .io-option-glyph {
		width: 2rem;
		height: 2rem;
		color: #fffdf7;
	}

	.hm-autumn .hm-option .io-option-label {
		font-size: 1.32rem;
		text-shadow: 0 0.1rem 0.16rem rgba(70, 25, 10, 0.4);
	}

	.hm-autumn .hm-option.good {
		animation: hm-sticker-slap 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.hm-autumn .hm-option.wrong {
		animation: hm-wobble 420ms ease-in-out 1;
	}

	.hm-autumn .hm-option.dragging {
		transform: scale(0.94) rotate(-2deg);
		opacity: 0.55;
	}

	.hm-autumn .hm-option.drag-hover {
		transform: translateY(-3px) scale(1.03) rotate(1deg);
	}

	@keyframes hm-sticker-slap {
		0% {
			transform: scale(1) rotate(0deg);
		}
		35% {
			transform: translateY(-0.55rem) scale(1.08) rotate(-3deg);
		}
		68% {
			transform: translateY(0.08rem) scale(0.98) rotate(1.5deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03) rotate(0deg);
		}
	}

	/* ── Win card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.io-done-kicker {
		margin: 0 0 0.35rem;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.io-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.io-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.io-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.io-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.io-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.3rem;
		color: var(--ink-soft);
	}

	.proto-done .io-done-cheer {
		color: var(--ink);
		font-weight: 700;
	}

	.proto-done .io-done-sub {
		margin-bottom: 0.7rem;
		font-size: 0.86rem;
	}

	/* ── State panel ─────────────────────────────────────────────────────── */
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
		min-height: 2.9rem;
		font-size: 1.05rem;
	}

	/* ── Shared art tray ─────────────────────────────────────────────────── */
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

	/* ── Dev switcher ────────────────────────────────────────────────────── */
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

	/* ── Ambient keyframes ───────────────────────────────────────────────── */
	@keyframes hm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.94;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes hm-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes hm-bird-drift {
		from {
			transform: translate(-0.4rem, 0);
		}
		to {
			transform: translate(0.6rem, -0.3rem);
		}
	}

	@keyframes hm-smoke-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.6);
		}
		35% {
			opacity: 0.78;
		}
		100% {
			opacity: 0;
			transform: translate(0.5rem, -1.9rem) scale(1.2);
		}
	}

	@keyframes hm-flower-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes hm-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.42rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.24rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes hm-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.18);
		}
	}

	@keyframes hm-moon-glow {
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

	@keyframes hm-firefly-drift {
		0%,
		100% {
			opacity: 0.3;
			transform: translate(0, 0);
		}
		50% {
			opacity: 1;
			transform: translate(0.55rem, -0.52rem);
		}
	}

	@keyframes hm-bulb-flicker {
		0%,
		100% {
			opacity: 0.72;
			filter: brightness(0.96);
		}
		50% {
			opacity: 1;
			filter: brightness(1.12);
		}
	}

	@keyframes hm-lantern-flicker {
		0%,
		100% {
			box-shadow:
				0 0 0 0.14rem #23274f,
				0 0 0.9rem 0.2rem rgba(255, 205, 100, 0.62);
		}
		50% {
			box-shadow:
				0 0 0 0.14rem #23274f,
				0 0 1.45rem 0.35rem rgba(255, 215, 115, 0.86);
		}
	}

	@keyframes hm-medallion-pulse {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.98);
		}
		50% {
			opacity: 0.9;
			transform: scale(1.035);
		}
	}

	@keyframes hm-leaf-fall {
		0% {
			transform: translate(0, -1.2rem) rotate(0deg);
			opacity: 0;
		}
		12% {
			opacity: 0.9;
		}
		50% {
			transform: translate(2.4rem, 14rem) rotate(210deg);
		}
		100% {
			transform: translate(-1.2rem, 30rem) rotate(430deg);
			opacity: 0;
		}
	}

	/* ── Responsive ──────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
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
			padding: 0.95rem 0.7rem 0.8rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.io-prompt {
			font-size: 1.28rem;
			padding: 0.32rem 0.9rem 0.36rem;
		}

		.io-hint {
			font-size: 0.84rem;
		}

		.io-helper {
			font-size: 0.82rem;
		}

		.io-stage {
			border-radius: 1.15rem;
		}

		.hm-day,
		.hm-dusk,
		.hm-autumn {
			padding: 2.1rem 0.5rem 0.85rem;
		}

		.hm-cottage,
		.hm-lodge {
			width: 100%;
		}

		.hm-cottage-day,
		.hm-cottage-dusk {
			padding-top: 3.5rem;
		}

		.hm-lodge {
			padding-top: 3.4rem;
		}

		.hm-day .hm-roof,
		.hm-dusk .hm-roof,
		.hm-autumn .hm-roof {
			left: -0.3rem;
			right: -0.3rem;
			height: 3.9rem;
		}

		.hm-day .hm-eave,
		.hm-dusk .hm-eave {
			top: 3.45rem;
			left: -0.45rem;
			right: -0.45rem;
		}

		.hm-autumn .hm-eave {
			top: 3.15rem;
			left: -0.4rem;
			right: -0.4rem;
		}

		.hm-day .hm-chimney,
		.hm-dusk .hm-chimney,
		.hm-autumn .hm-chimney {
			top: 0.1rem;
			right: 14%;
			width: 1.35rem;
			height: 2.2rem;
		}

		.hm-smoke {
			width: 0.85rem;
			height: 0.85rem;
		}

		.hm-day .hm-smoke,
		.hm-dusk .hm-smoke,
		.hm-autumn .hm-smoke {
			top: 0.2rem;
			right: calc(14% + 0.25rem);
		}

		.hm-day .hm-wall,
		.hm-dusk .hm-wall,
		.hm-autumn .hm-wall {
			padding-left: 0.55rem;
			padding-right: 0.55rem;
			padding-bottom: 0.8rem;
		}

		.hm-window {
			width: 9.8rem;
			max-width: 72%;
			padding: 0.36rem;
		}

		.hm-day .hm-window,
		.hm-dusk .hm-window {
			margin-top: -3.2rem;
		}

		.hm-autumn .hm-window {
			width: 9.2rem;
			margin: 0.85rem auto 0.72rem;
			padding: 0.4rem;
		}

		.hm-day .hm-shutter {
			width: 2.3rem;
			height: 5.6rem;
		}

		.hm-shutter-l {
			left: -1.35rem;
		}

		.hm-shutter-r {
			right: -1.35rem;
		}

		.hm-flowerbox {
			width: 5rem;
			height: 1.15rem;
			bottom: -0.62rem;
		}

		.hm-flowerbox i {
			width: 0.58rem;
			height: 0.58rem;
		}

		.hm-day .hm-porch,
		.hm-dusk .hm-porch {
			margin-top: 0.95rem;
			padding: 0.75rem 0.45rem 0.65rem;
		}

		.io-options {
			gap: 0.5rem;
		}

		.io-option-label {
			font-size: 1.1rem;
		}

		.io-option-glyph {
			width: 1.75rem;
			height: 1.75rem;
		}

		.hm-day .hm-option,
		.hm-dusk .hm-option {
			min-height: 6.5rem;
		}

		.hm-day .hm-option-label,
		.hm-dusk .hm-option-label {
			font-size: 1.05rem;
		}

		.hm-autumn .hm-option {
			min-height: 5.7rem;
		}

		.hm-autumn .hm-option-label {
			font-size: 1.04rem;
		}

		.hm-autumn .hm-option .io-option-glyph {
			width: 1.65rem;
			height: 1.65rem;
		}

		.hm-day .hm-option .hm-door-face::before,
		.hm-dusk .hm-option .hm-door-face::before {
			width: 2rem;
			height: 1.7rem;
			top: 0.5rem;
		}

		.hm-day .hm-option .hm-door-face::after,
		.hm-dusk .hm-option .hm-door-face::after {
			right: 0.45rem;
			width: 0.4rem;
			height: 0.4rem;
		}

		.hm-day .hm-bunny,
		.hm-dusk .hm-bunny {
			right: -0.15rem;
			bottom: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.hm-dusk .hm-bunny {
			right: auto;
			left: -0.1rem;
		}

		.hm-autumn .hm-bunny {
			right: -0.3rem;
			bottom: 4.4rem;
			width: 3rem;
			height: 3rem;
		}

		.hm-autumn .hm-lodge-sign {
			width: 3.2rem;
			height: 0.85rem;
			top: -0.45rem;
		}

		.hm-tape-l {
			left: -1.1rem;
			width: 2.3rem;
			height: 0.72rem;
		}

		.hm-tape-r {
			right: -1.1rem;
			width: 2.3rem;
			height: 0.72rem;
		}

		.hm-autumn .hm-frame-dash {
			inset: -0.46rem;
		}

		.hm-frame-stamp {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1.05rem;
		}

		.hm-dock {
			width: 100%;
			margin-top: 0.8rem;
			padding: 0.85rem 0.55rem 0.75rem;
			border-radius: 1rem;
		}

		.hm-dock-tape {
			width: 3rem;
			height: 0.8rem;
		}

		.hm-day .hm-tree-1 {
			left: -2%;
			transform: scale(0.72);
		}

		.hm-day .hm-tree-2 {
			right: -3%;
			transform: scale(0.62);
		}

		.hm-day .hm-mailbox {
			right: 2%;
			bottom: 9%;
			transform: scale(0.78);
			transform-origin: bottom right;
		}

		.hm-day .hm-fence {
			bottom: 12%;
			height: 2.6rem;
		}

		.hm-dusk .hm-pine-1 {
			left: -3%;
			transform: scale(0.8);
		}

		.hm-dusk .hm-pine-2 {
			right: -4%;
			transform: scale(0.9);
		}

		.hm-dusk .hm-pine-3 {
			display: none;
		}

		.hm-autumn .hm-oak-1 {
			left: -4%;
			transform: scale(0.7);
		}

		.hm-autumn .hm-oak-2 {
			right: -5%;
			transform: scale(0.76);
		}

		.hm-autumn .hm-pumpkin-1 {
			left: 2%;
			transform: scale(0.8);
		}

		.hm-autumn .hm-pumpkin-3 {
			right: 2%;
			transform: scale(0.8);
		}

		.hm-autumn .hm-hay-1 {
			display: none;
		}

		.hm-autumn .hm-hay-2 {
			right: 8%;
			transform: scale(0.85);
		}

		.hm-day .hm-butterfly-1 {
			left: 9%;
			bottom: 16%;
		}

		.hm-day .hm-butterfly-2 {
			right: 8%;
			bottom: 19%;
		}

		.hm-day .hm-flower-1 {
			left: 2%;
		}

		.hm-day .hm-flower-2 {
			left: 9%;
		}

		.hm-day .hm-flower-3 {
			right: 8%;
		}

		.hm-day .hm-flower-4 {
			right: 2%;
		}

		.hm-day .hm-sun,
		.hm-dusk .hm-moon {
			top: 0.55rem;
			right: 0.85rem;
			width: 2.3rem;
			height: 2.3rem;
		}

		.hm-dusk .hm-moon-glow {
			top: 0.1rem;
			right: 0.4rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.hm-autumn .hm-autumn-sun {
			top: 0.6rem;
			right: 0.9rem;
			width: 2.6rem;
			height: 2.6rem;
		}

		.hm-day .hm-cloud-1,
		.hm-dusk .hm-cloud-1 {
			top: 0.8rem;
			left: 0.7rem;
			width: 2.8rem;
			height: 0.8rem;
		}

		.hm-day .hm-cloud-2,
		.hm-dusk .hm-cloud-2 {
			top: 1.9rem;
			left: 31%;
			width: 2.2rem;
			height: 0.65rem;
		}

		.hm-day .hm-cloud-3 {
			display: none;
		}

		.hm-day .hm-bird-1 {
			top: 2.9rem;
			left: 16%;
		}

		.hm-day .hm-bird-2 {
			display: none;
		}

		.hm-dusk .hm-star-8,
		.hm-dusk .hm-star-9,
		.hm-dusk .hm-star-10 {
			display: none;
		}

		.hm-autumn .hm-cloud-2 {
			display: none;
		}

		.hm-autumn .hm-leaf-7,
		.hm-autumn .hm-leaf-8 {
			display: none;
		}

		.io-drag-ghost-art {
			width: 4.3rem;
			height: 4.3rem;
		}

		.io-win-cue {
			width: 3.5rem;
			height: 3.5rem;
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

	/* ── Reduced motion ──────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell .btn,
		.proto-shell .io-pip,
		.proto-shell .hm-stage *,
		.proto-shell .hm-stage *::before,
		.proto-shell .hm-stage *::after,
		.io-drag-ghost,
		.io-drag-ghost * {
			animation: none !important;
		}

		.io-burst {
			display: none !important;
		}

		.io-option.good,
		.io-option.wrong,
		.io-option.drag-hover,
		.io-bunny.hop,
		.hm-drag-hover,
		.hm-window.stamped {
			transform: none !important;
		}
	}
</style>
