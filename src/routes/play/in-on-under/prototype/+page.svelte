<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — In, on, under redesign, round 2 (kitchen place iterations).
	 * The user picked B — Bunny's kitchen places in round 1 (pot = in, table = on,
	 * under the stool = under; round picture on a recipe card; only the round's
	 * allowed places appear). This round keeps that mechanic and prototypes three
	 * interaction + sticker/UI iterations over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7 and 10):
	 *   A Sunny breakfast kitchen    — drag the dish onto a place mat, or tap a mat.
	 *   B Golden hour bistro         — pull a cloche up to lift the lid, or tap it.
	 *   C Twilight storybook kitchen — drag a lantern onto the recipe card, or tap it.
	 * Reuses only shared BatchSceneArt (existing in-on-under scenes), BunnyFace
	 * (face.happy), FruitArt (apple + watermelon win frame), Confetti and LumiSun.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		CLOCHE_LIFT_PX,
		DEMO_BOARDS,
		DEMO_SCENES,
		DRAG_START_PX,
		PLACE_ARROW,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		STRING_LIGHTS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		TWILIGHT_STARS,
		isPrototypeKey,
		iterationConfig,
		kitchenOptions,
		sceneArtKey,
		type InOnUnderDemoBoard,
		type KitchenDragKind,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/in-on-under-prototype.js';
	import type { InOnUnderId, InOnUnderScene } from '#lib/in-on-under.js';
	import { playSfx } from '#lib/sound.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	interface DragState {
		kind: KitchenDragKind;
		value: InOnUnderId | null;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: InOnUnderId | null;
	}

	function readVariant(): PrototypeIterationKey | null {
		try {
			const value = page.url.searchParams.get('variant');
			return isPrototypeKey(value) ? value : null;
		} catch {
			return null;
		}
	}

	let iteration = $state<PrototypeIterationKey>(readVariant() ?? 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/in-on-under', { locale }));

	// ── Shared round state (all three kitchen iterations) ───────────────────
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<InOnUnderId | null>(null);
	let wrongValue = $state<InOnUnderId | null>(null);
	let misses = $state(0);
	let drag = $state<DragState | null>(null);
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const spots = $derived(kitchenOptions(current.options));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.inonunder_prompt());
	const hintText = $derived(m.inonunder_hint());
	const helperText = $derived(
		correct ? active.helperGood : wrongActive ? active.helperWrong : active.helperIdle
	);
	const activeDrop = $derived(drag?.kind === 'dish' ? drag.over : null);
	const activeLift = $derived(
		drag?.kind === 'cloche' ? Math.max(0, Math.round(drag.startY - drag.y)) : 0
	);
	const slotHot = $derived(
		drag?.kind === 'lantern' && drag.over !== null && drag.over === drag.value
	);

	function placeLabel(value: InOnUnderId): string {
		if (value === 'in') return m.inonunder_in();
		if (value === 'on') return m.inonunder_on();
		return m.inonunder_under();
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

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		drag = null;
		suppressClickUntil = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: InOnUnderId): void {
		if (!alive || done || feedback !== null) return;
		drag = null;
		if (value === current.answer) {
			picked = value;
			wrongValue = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongValue = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongValue = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongValue = null;
			});
		}
	}

	// ── Pointer drag + lift gestures ─────────────────────────────────────────
	function startDishDrag(event: PointerEvent): void {
		if (!alive || done || feedback !== null || event.button !== 0) return;
		event.preventDefault();
		drag = {
			kind: 'dish',
			value: null,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function dishSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startDishDrag(event);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function startGesture(event: PointerEvent, option: InOnUnderId, kind: KitchenDragKind): void {
		if (!alive || done || feedback !== null || event.button !== 0) return;
		suppressClickUntil = 0;
		drag = {
			kind,
			value: option,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (drag.kind === 'cloche') {
			const lift = Math.max(0, drag.startY - event.clientY);
			const moved = drag.moved || Math.abs(dx) > DRAG_START_PX || Math.abs(dy) > DRAG_START_PX;
			const value = drag.value;
			drag = {
				...drag,
				x: event.clientX,
				y: event.clientY,
				moved,
				over: value && lift >= CLOCHE_LIFT_PX ? value : null
			};
			return;
		}
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		if (!moved) return;
		let over: InOnUnderId | null = null;
		const hit =
			typeof document !== 'undefined'
				? document.elementFromPoint(event.clientX, event.clientY)
				: null;
		if (drag.kind === 'dish') {
			const place = hit?.closest('[data-drop="place"]')?.getAttribute('data-option') ?? null;
			over =
				place && current.options.includes(place as InOnUnderId) ? (place as InOnUnderId) : null;
		} else {
			over = hit?.closest('[data-drop="slot"]') ? drag.value : null;
		}
		drag = { ...drag, x: event.clientX, y: event.clientY, moved: true, over };
	}

	function endDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (finished.kind === 'dish') {
			if (!cancelled && finished.moved && finished.over) answer(finished.over);
			return;
		}
		if (cancelled) {
			if (finished.moved) suppressClickUntil = performance.now() + 350;
			return;
		}
		if (!finished.moved) return;
		suppressClickUntil = performance.now() + 350;
		if (finished.over && finished.value) answer(finished.value);
	}

	function onWindowPointerUp(): void {
		endDrag(false);
	}

	function onWindowPointerCancel(): void {
		endDrag(true);
	}

	function tapOption(option: InOnUnderId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(option);
	}

	// ── Switcher + keyboard ────────────────────────────────────────────────
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* history unavailable (prerender / sandbox) */
		}
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (event.key === 'Escape' && drag) {
			drag = null;
			return;
		}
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
		const fromUrl = readVariant();
		if (fromUrl && fromUrl !== iteration) {
			iteration = fromUrl;
			start();
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: InOnUnderDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / ${b.options.length} options [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		round: done ? '—' : `${promptText} · ${current.scene} → ${current.answer}`,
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

	const TRAY_SCENES: InOnUnderScene[] = DEMO_SCENES;
	const TRAY_FRUITS = ['apple', 'watermelon'] as const;
</script>

{#snippet placeIcon(place: InOnUnderId)}
	{#if place === 'in'}
		<span class="k-icon k-icon-in" aria-hidden="true">
			<i class="k-pot-steam"></i>
			<i class="k-pot-knob"></i>
			<i class="k-pot-lid"></i>
			<i class="k-pot-handle k-pot-handle-l"></i>
			<i class="k-pot-handle k-pot-handle-r"></i>
			<i class="k-pot-body"></i>
		</span>
	{:else if place === 'on'}
		<span class="k-icon k-icon-on" aria-hidden="true">
			<i class="k-table-bun"></i>
			<i class="k-table-top"></i>
			<i class="k-table-leg k-table-leg-l"></i>
			<i class="k-table-leg k-table-leg-r"></i>
		</span>
	{:else}
		<span class="k-icon k-icon-under" aria-hidden="true">
			<i class="k-stool-seat"></i>
			<i class="k-stool-leg k-stool-leg-l"></i>
			<i class="k-stool-leg k-stool-leg-r"></i>
			<i class="k-stool-ball"></i>
		</span>
	{/if}
{/snippet}

{#snippet sparks(extra: string)}
	<span class="k2-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="k2-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet chosenBits(value: InOnUnderId, prefix: string)}
	<span class="k2-arrow" data-arrow={PLACE_ARROW[value]} aria-hidden="true">
		{PLACE_ARROW[value]}
	</span>
	<span class="k2-label" data-place={value} aria-hidden="true">{placeLabel(value)}</span>
	{@render sparks(`${prefix}-burst`)}
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done k2-done" data-mechanic={cfg.key}>
		<Confetti />
		<LumiSun size="2.3rem" class="k2-done-sun" />
		<div class="k2-win-art" aria-hidden="true">
			<span class="k2-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="k2-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="k2-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn k2-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — In, on, under redesign round 2 (kitchen place iterations)</title>
</svelte:head>

<div class="k2-page">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<div class="proto-shell">
		<section class="proto-banner">
			<div class="proto-banner-top">
				<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
				<span class="proto-pick">
					<LumiSun size="1.35rem" />
					Round 1 pick: <strong>B Bunny's kitchen places</strong>
				</span>
			</div>
			<h1>In, on, under — kitchen place iterations</h1>
			<p class="proto-intro">
				Round 1 picked <strong>B Bunny's kitchen places</strong> (pot = <em>in</em>, table =
				<em>on</em>, under the stool = <em>under</em>), so round 2 iterates three interaction +
				sticker/UI takes on that same kitchen: a sunny breakfast drag-or-tap, a golden-hour
				cloche-lift bistro and a twilight lantern-to-recipe-card storybook kitchen. All three share
				the same four validated demo boards mirroring levels 1, 4, 7 and 10 — only the round's
				allowed places appear. Player copy uses the existing localized keys: prompt
				<code>inonunder_prompt</code>
				<strong class="proto-prompt">“{promptText}”</strong>, hint
				<code>inonunder_hint</code>
				<strong class="proto-hint">“{hintText}”</strong> and place words
				<code>inonunder_in</code>/<code>on</code>/<code>under</code>
				(“{placeLabel('in')}”, “{placeLabel('on')}”, “{placeLabel('under')}”). Shared art only — no
				new art keys or messages.
			</p>
			<div class="proto-facts">
				<span class="proto-fact"><b>Goal</b> {m.inonunder_desc()}</span>
				<span class="proto-fact"><b>Boards</b> 4 · levels 1 / 4 / 7 / 10</span>
				<span class="proto-fact"><b>Right</b> 1040 ms hold · 140 ms pip</span>
				<span class="proto-fact"><b>Wrong</b> 900 ms lock</span>
				{#each DEMO_BOARDS as b (b.id)}
					<span class="proto-fact">{boardSummary(b)}</span>
				{/each}
			</div>
		</section>

		<div class="proto-tabs" role="tablist" aria-label="In, on, under kitchen place iterations">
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
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<h2 class="proto-title">{m.inonunder_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					<div class="pips k2-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip k2-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
					<div class="k2-ask">
						<p class="k2-prompt"><span class="k2-prompt-text">{promptText}</span></p>
						<p class="k2-hint">{hintText}</p>
					</div>
					<p class="k2-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				{/if}

				{#if iteration === 'A'}
					<!-- ── A — Sunny breakfast kitchen (drag dish OR tap mat) ─────────── -->
					<div
						class="k2-stage ka-stage"
						data-variant="A"
						data-mechanic="A"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-over={activeDrop ?? ''}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="ka-scene" aria-hidden="true">
								<span class="ka-tiles"></span>
								<span class="ka-beam"></span>
								<span class="ka-lower"></span>
								<span class="ka-counter"></span>
								<span class="ka-floor"></span>
								<span class="ka-window">
									<i class="ka-sun"></i>
									<i class="ka-cloud ka-cloud-1"></i>
									<i class="ka-cloud ka-cloud-2"></i>
									<i class="ka-hills"></i>
									<i class="ka-drape ka-drape-l"></i>
									<i class="ka-drape ka-drape-r"></i>
									<i class="ka-sill"></i>
									<i class="ka-daisy ka-daisy-1"></i>
									<i class="ka-daisy ka-daisy-2"></i>
									<i class="ka-daisy ka-daisy-3"></i>
								</span>
								<span class="ka-valance"></span>
								<span class="ka-rail"></span>
								<span class="ka-pans">
									<i class="ka-pan ka-pan-1"></i>
									<i class="ka-pan ka-pan-2"></i>
									<i class="ka-pan ka-pan-3"></i>
								</span>
								<span class="ka-shelf">
									<i class="ka-jar ka-jar-1"></i>
									<i class="ka-jar ka-jar-2"></i>
									<i class="ka-jar ka-jar-3"></i>
									<i class="ka-jar ka-jar-4"></i>
									<i class="ka-herb"><i></i><i></i><i></i></i>
								</span>
								<span class="ka-kettle">
									<i class="ka-steam ka-steam-1"></i>
									<i class="ka-steam ka-steam-2"></i>
								</span>
							</div>
							<div class="ka-bunny k2-bunny" class:hop={correct} aria-hidden="true">
								<span class="ka-toque"></span>
								<span class="ka-bandana"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ka-card">
								<i class="ka-tape ka-tape-a"></i>
								<i class="ka-tape ka-tape-b"></i>
								<div class="ka-frame">
									<div class="ka-picture">
										<BatchSceneArt game="in-on-under" scene={current.scene} />
									</div>
								</div>
								<div class="ka-doodle" aria-hidden="true"><i></i><i></i><i></i></div>
								<div class="ka-dish" use:dishSource data-drag-source="dish" aria-hidden="true">
									<span class="ka-dish-thumb">
										<BatchSceneArt game="in-on-under" scene={current.scene} />
									</span>
									<span class="ka-dish-grip"></span>
								</div>
							</div>
							<p class="k2-howto ka-howto">{active.howTo}</p>
							<div
								class="ka-mats k2-options k2-options-A"
								role="group"
								aria-label={promptText}
								style={`--n:${spots.length}`}
							>
								{#each spots as option, index (option)}
									{@const chosen = correct && option === current.answer}
									<button
										type="button"
										class="k2-option ka-mat"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongValue}
										class:drag-over={activeDrop === option && drag?.kind === 'dish'}
										class:place-in={option === 'in'}
										class:place-on={option === 'on'}
										class:place-under={option === 'under'}
										data-option={option}
										data-place={option}
										data-index={index}
										data-drop="place"
										aria-label={placeLabel(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="ka-icon">{@render placeIcon(option)}</span>
										<span class="k2-word">{placeLabel(option)}</span>
										{#if chosen}
											{@render chosenBits(option, 'ka')}
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Golden hour bistro (lift cloche OR tap cover) ─────────── -->
					<div
						class="k2-stage kb-stage"
						data-variant="B"
						data-mechanic="B"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag?.kind === 'cloche' ? 'true' : 'false'}
						data-drag-over={drag?.kind === 'cloche' ? (drag.over ?? '') : ''}
						data-lift={String(activeLift)}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="kb-scene" aria-hidden="true">
								<span class="kb-tiles"></span>
								<span class="kb-beam"></span>
								<span class="kb-lower"></span>
								<span class="kb-counter"></span>
								<span class="kb-floor"></span>
								<span class="kb-window">
									<i class="kb-sun"></i>
									<i class="kb-cloud-band kb-cloud-1"></i>
									<i class="kb-cloud-band kb-cloud-2"></i>
									<i class="kb-hills"></i>
									<i class="kb-cypress kb-cypress-1"></i>
									<i class="kb-cypress kb-cypress-2"></i>
									<i class="kb-bird kb-bird-1"></i>
									<i class="kb-bird kb-bird-2"></i>
								</span>
								<span class="kb-lamp kb-lamp-1">
									<i class="kb-cord"></i><i class="kb-shade"></i><i class="kb-bulb"></i>
								</span>
								<span class="kb-lamp kb-lamp-2">
									<i class="kb-cord"></i><i class="kb-shade"></i><i class="kb-bulb"></i>
								</span>
								<span class="kb-rail"></span>
								<span class="kb-pans">
									<i class="kb-pan kb-pan-1"></i>
									<i class="kb-pan kb-pan-2"></i>
								</span>
								<span class="kb-shelf">
									<i class="kb-bottle kb-bottle-1"></i>
									<i class="kb-bottle kb-bottle-2"></i>
									<i class="kb-bottle kb-bottle-3"></i>
									<i class="kb-garlic"><i></i><i></i><i></i></i>
								</span>
								<span class="kb-candle">
									<i class="kb-candle-glow"></i><i class="kb-flame"></i>
								</span>
								<span class="kb-kettle">
									<i class="kb-steam kb-steam-1"></i>
									<i class="kb-steam kb-steam-2"></i>
								</span>
							</div>
							<div class="kb-bunny k2-bunny" class:hop={correct} aria-hidden="true">
								<span class="kb-toque"></span>
								<span class="kb-scarf"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="kb-card">
								<i class="kb-corner kb-corner-tl"></i>
								<i class="kb-corner kb-corner-tr"></i>
								<i class="kb-corner kb-corner-bl"></i>
								<i class="kb-corner kb-corner-br"></i>
								<div class="kb-frame">
									<div class="kb-picture">
										<BatchSceneArt game="in-on-under" scene={current.scene} />
									</div>
								</div>
								<div class="kb-plaque" aria-hidden="true"><i></i><i></i><i></i></div>
							</div>
							<p class="k2-howto kb-howto">{active.howTo}</p>
							<div
								class="kb-cloches k2-options k2-options-B"
								role="group"
								aria-label={promptText}
								style={`--n:${spots.length}`}
							>
								{#each spots as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const lifting = drag?.kind === 'cloche' && drag.value === option}
									<button
										type="button"
										class="k2-option kb-cloche"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongValue}
										class:lifting
										class:place-in={option === 'in'}
										class:place-on={option === 'on'}
										class:place-under={option === 'under'}
										style={lifting ? `--lift:${activeLift}px` : undefined}
										data-option={option}
										data-place={option}
										data-index={index}
										data-lift-source="cloche"
										aria-label={placeLabel(option)}
										disabled={feedback !== null}
										onpointerdown={(event) => startGesture(event, option, 'cloche')}
										onclick={() => tapOption(option)}
									>
										<span class="kb-station" aria-hidden="true">
											<i class="kb-glow"></i>
											<i class="kb-dome">
												<i class="kb-dome-highlight"></i>
												<i class="kb-knob"></i>
												<span class="kb-medal">{@render placeIcon(option)}</span>
											</i>
											<i class="kb-plate"></i>
										</span>
										<span class="k2-word kb-ribbon">{placeLabel(option)}</span>
										{#if chosen}
											{@render chosenBits(option, 'kb')}
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{:else}
					<!-- ── C — Twilight storybook kitchen (drag lantern to card OR tap) ── -->
					<div
						class="k2-stage kc-stage"
						data-variant="C"
						data-mechanic="C"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-scene={current.scene}
						data-answer={current.answer}
						data-options={current.options.join(',')}
						data-feedback={done ? '' : (feedback ?? '')}
						data-drag-kind={drag?.kind ?? ''}
						data-dragging={drag?.kind === 'lantern' ? 'true' : 'false'}
						data-drag-over={drag?.kind === 'lantern' ? (drag.over ?? '') : ''}
						data-slot-hot={slotHot ? 'true' : 'false'}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="kc-scene" aria-hidden="true">
								<span class="kc-tiles"></span>
								<span class="kc-beam"></span>
								<span class="kc-lower"></span>
								<span class="kc-counter"></span>
								<span class="kc-floor"></span>
								<span class="kc-rug"></span>
								<span class="kc-string kc-string-1"></span>
								<span class="kc-string kc-string-2"></span>
								<span class="kc-bulbs">
									{#each STRING_LIGHTS as bulb, index (index)}
										<i
											class="kc-bulb"
											style={`left:${bulb.x}%; top:${bulb.y}px; animation-delay:${bulb.d}ms;`}
										></i>
									{/each}
								</span>
								<span class="kc-window">
									<i class="kc-moon"></i>
									{#each TWILIGHT_STARS as star, index (index)}
										<i
											class="kc-star"
											style={`left:${star.x}%; top:${star.y}%; width:${star.s}rem; height:${star.s}rem; animation-delay:${star.d}ms;`}
										></i>
									{/each}
									<i class="kc-hills"></i>
									<i class="kc-sill"></i>
								</span>
								<span class="kc-shelf">
									<i class="kc-jar kc-jar-1"></i>
									<i class="kc-jar kc-jar-2"></i>
									<i class="kc-jar kc-jar-3"></i>
									<i class="kc-basil"><i></i><i></i><i></i></i>
									<i class="kc-charm"></i>
								</span>
								<span class="kc-kettle">
									<i class="kc-flame"></i>
									<i class="kc-steam kc-steam-1"></i>
									<i class="kc-steam kc-steam-2"></i>
								</span>
								<i class="kc-firefly kc-firefly-1"></i>
								<i class="kc-firefly kc-firefly-2"></i>
								<i class="kc-firefly kc-firefly-3"></i>
							</div>
							<div class="kc-bunny k2-bunny" class:hop={correct} aria-hidden="true">
								<span class="kc-glow"></span>
								<span class="kc-toque"></span>
								<span class="kc-scarf"></span>
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="kc-card">
								<i class="kc-tape kc-tape-a"></i>
								<i class="kc-tape kc-tape-b"></i>
								<div class="kc-frame">
									<div class="kc-picture">
										<BatchSceneArt game="in-on-under" scene={current.scene} />
									</div>
								</div>
								<div class="kc-slot" class:hot={slotHot} data-drop="slot" aria-hidden="true">
									<i class="kc-slot-spark"></i>
									<span class="kc-slot-label">
										{slotHot && drag?.value ? placeLabel(drag.value) : 'drag a lantern here'}
									</span>
								</div>
							</div>
							<p class="k2-howto kc-howto">{active.howTo}</p>
							<div
								class="kc-lanterns k2-options k2-options-C"
								role="group"
								aria-label={promptText}
								style={`--n:${spots.length}`}
							>
								{#each spots as option, index (option)}
									{@const chosen = correct && option === current.answer}
									{@const dragging =
										drag?.kind === 'lantern' && drag.value === option && drag.moved}
									<button
										type="button"
										class="k2-option kc-lantern"
										class:good={chosen}
										class:wrong={wrongActive && option === wrongValue}
										class:dragging
										class:place-in={option === 'in'}
										class:place-on={option === 'on'}
										class:place-under={option === 'under'}
										data-option={option}
										data-place={option}
										data-index={index}
										data-drag-source="lantern"
										aria-label={placeLabel(option)}
										disabled={feedback !== null}
										onpointerdown={(event) => startGesture(event, option, 'lantern')}
										onclick={() => tapOption(option)}
									>
										<span class="kc-lamp" aria-hidden="true">
											<i class="kc-lamp-top"></i>
											<i class="kc-lamp-body"></i>
											<i class="kc-lamp-glow"></i>
											<span class="kc-lamp-icon">{@render placeIcon(option)}</span>
											<i class="kc-lamp-base"></i>
										</span>
										<span class="k2-word kc-plate">{placeLabel(option)}</span>
										{#if chosen}
											{@render chosenBits(option, 'kc')}
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					</div>
				{/if}

				{#if !done}
					<p
						class="feedback k2-feedback"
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
						<dt>Round</dt>
						<dd data-state="round">{statePanel.round}</dd>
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

		<section class="proto-tray" aria-label="Shared art in In, on, under">
			<h2>
				Shared art reused
				<small>
					6 existing <code>batch.in-on-under.*</code> scenes via <code>BatchSceneArt</code>, the
					shared
					<code>BunnyFace</code>
					(<code>face.happy</code>) as chef, apple + watermelon <code>FruitArt</code> in the win
					frame,
					<code>Confetti</code> and <code>LumiSun</code> — no new art keys or messages in this iterations
					round
				</small>
			</h2>
			<div class="cue-grid">
				{#each TRAY_SCENES as scene (scene)}
					<figure class="cue-item" data-cue={scene} data-scene={scene}>
						<span class="cue-art cue-scene">
							<BatchSceneArt game="in-on-under" {scene} />
						</span>
						<figcaption>
							<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
						</figcaption>
					</figure>
				{/each}
				<figure class="cue-item" data-cue="face.happy">
					<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
					<figcaption>
						<code>face.happy</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
				{#each TRAY_FRUITS as fruit, index (fruit)}
					<figure class="cue-item" data-cue={`fruit.${fruit}`}>
						<span class="cue-art"><FruitArt {fruit} i={index} /></span>
						<figcaption>
							<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
						</figcaption>
					</figure>
				{/each}
			</div>
		</section>
	</div>

	{#if drag}
		{#if drag.kind === 'dish'}
			<div
				class="k2-ghost ka-ghost"
				style={`left:${drag.x}px; top:${drag.y}px;`}
				aria-hidden="true"
			>
				<span class="ka-ghost-inner">
					<BatchSceneArt game="in-on-under" scene={current.scene} />
				</span>
				{#if drag.over}
					<span class="k2-ghost-tag">{placeLabel(drag.over)}</span>
				{/if}
			</div>
		{:else if drag.kind === 'lantern' && drag.moved && drag.value}
			<div
				class="k2-ghost kc-ghost"
				style={`left:${drag.x}px; top:${drag.y}px;`}
				data-hot={drag.over === drag.value ? 'true' : 'false'}
				aria-hidden="true"
			>
				<span
					class="kc-ghost-lamp"
					class:place-in={drag.value === 'in'}
					class:place-on={drag.value === 'on'}
					class:place-under={drag.value === 'under'}
				>
					<i class="kc-ghost-body"></i>
					{@render placeIcon(drag.value)}
				</span>
				<span class="k2-ghost-tag">{placeLabel(drag.value)}</span>
			</div>
		{/if}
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<style>
	/* ── Page shell ────────────────────────────────────────────────────────── */
	.k2-page {
		position: relative;
		max-width: 78rem;
		margin: 0 auto;
		padding: 0.6rem 1rem 0.5rem;
	}

	.proto-shell {
		max-width: 74rem;
		margin: 0 auto;
		padding-bottom: 4.8rem;
	}

	.proto-banner {
		position: relative;
		margin: 0.75rem 0 0.85rem;
		padding: 1rem 1.3rem 0.95rem;
		border-radius: 1.35rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(120% 140% at 0% 0%, rgba(255, 240, 200, 0.8), transparent 55%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1ec);
		box-shadow: 0 0.45rem 1.1rem rgba(150, 110, 60, 0.1);
		overflow: hidden;
	}

	.proto-banner::after {
		content: '';
		position: absolute;
		right: -2.5rem;
		top: -2.8rem;
		width: 9rem;
		height: 9rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(245, 166, 35, 0.16), transparent 68%);
		pointer-events: none;
	}

	.proto-banner-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.7rem;
		flex-wrap: wrap;
	}

	.proto-badge {
		display: inline-block;
		padding: 0.22rem 0.64rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-pick {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.78rem;
		color: #7a5a3a;
		background: rgba(255, 255, 255, 0.72);
		border: 1px solid #efdcc0;
		border-radius: 999px;
		padding: 0.14rem 0.72rem 0.14rem 0.3rem;
	}

	.proto-pick strong {
		color: #4a3226;
	}

	.proto-banner h1 {
		margin: 0.45rem 0 0.35rem;
		font-size: 1.7rem;
		line-height: 1.15;
		letter-spacing: -0.01em;
	}

	.proto-intro {
		margin: 0;
		max-width: 64rem;
		color: var(--ink-soft);
		line-height: 1.55;
		font-size: 0.9rem;
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.05rem 0.3rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-prompt,
	.proto-hint {
		color: var(--ink);
	}

	.proto-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.65rem;
	}

	.proto-fact {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		padding: 0.2rem 0.62rem;
		border-radius: 999px;
		background: #fffdf8;
		border: 1px solid #efdcc0;
		font-size: 0.74rem;
		color: #6a5140;
	}

	.proto-fact b {
		font-size: 0.62rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	/* ── Variant cards (tabs) ─────────────────────────────────────────────── */
	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.9rem 0;
	}

	.proto-tab {
		display: flex;
		align-items: center;
		gap: 0.62rem;
		padding: 0.65rem 0.72rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 3.4rem;
		transition:
			border-color 150ms ease,
			background-color 150ms ease,
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		border-color: #e5b877;
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff8e8, #fff1d8);
		box-shadow:
			0 0.35rem 0.9rem rgba(245, 166, 35, 0.24),
			inset 0 0 0 1px #fff;
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: #f3e3c8;
		color: #8a5a22;
		font-weight: 900;
		font-size: 0.95rem;
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}

	.proto-tab.active .proto-tab-key {
		background: #f5a623;
		color: #fff;
		box-shadow: 0 0.15rem 0 #c98214;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.22;
		min-width: 0;
		gap: 0.12rem;
	}

	.proto-tab-copy strong {
		font-size: 0.9rem;
	}

	.proto-tab-copy small {
		font-size: 0.71rem;
		color: var(--ink-soft);
	}

	/* ── Work grid + play card ────────────────────────────────────────────── */
	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 17rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		position: relative;
		padding: 0.95rem 1rem 0.85rem;
		min-width: 0;
		border-radius: 1.5rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #fffdf8 0%, #fffaf0 100%);
		box-shadow: 0 0.9rem 2rem rgba(140, 100, 55, 0.14);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
	}

	.proto-title {
		margin: 0.15rem 0 0.08rem;
		text-align: center;
		font-size: 1.65rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.84rem;
		line-height: 1.42;
	}

	.k2-pips {
		display: flex;
		justify-content: center;
		gap: 0.1rem;
		margin: 0.45rem 0 0.25rem;
	}

	.k2-pip {
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: rgb(234, 217, 189);
		border: 2px solid #dcc39b;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.k2-pip.full {
		background: rgb(245, 166, 35);
		border-color: #d28c17;
		transform: scale(1.1);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
	}

	.k2-ask {
		text-align: center;
		margin: 0.15rem 0 0;
	}

	.k2-prompt {
		margin: 0.2rem 0 0;
		font-size: 1.6rem;
		font-weight: 900;
		line-height: 1.2;
		letter-spacing: -0.01em;
		color: #3a2a22;
	}

	.k2-hint {
		margin: 0.18rem 0 0;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.35;
	}

	.k2-helper {
		margin: 0.4rem auto 0;
		max-width: 34rem;
		text-align: center;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1.35;
		padding: 0.32rem 0.7rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.k2-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.k2-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.k2-feedback {
		margin: 0.5rem 0 0;
		min-height: 1.9rem;
		text-align: center;
		font-weight: 900;
		font-size: 1.28rem;
		line-height: 1.3;
		letter-spacing: 0.01em;
	}

	.k2-feedback.good {
		color: rgb(93, 168, 95);
	}

	.k2-feedback.retry {
		color: rgb(228, 87, 79);
	}

	/* ── Shared stage + options + juice ───────────────────────────────────── */
	.k2-stage {
		position: relative;
		display: flex;
		flex-direction: column;
		margin-top: 0.55rem;
		border-radius: 1.3rem;
		overflow: hidden;
		isolation: isolate;
		min-height: 37.5rem;
	}

	.k2-option {
		position: relative;
		font: inherit;
		color: inherit;
		cursor: pointer;
		text-align: center;
		border: none;
		padding: 0;
		-webkit-tap-highlight-color: transparent;
	}

	.k2-option:disabled {
		cursor: default;
	}

	.k2-option:focus-visible {
		outline: 3px solid rgb(245, 166, 35);
		outline-offset: 3px;
	}

	.k2-word {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		white-space: nowrap;
		line-height: 1.15;
		font-weight: 900;
	}

	.k2-options {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr));
		width: 100%;
		margin-top: auto;
		align-items: stretch;
	}

	.k2-arrow {
		position: absolute;
		z-index: 6;
		top: -0.65rem;
		right: -0.45rem;
		width: 1.95rem;
		height: 1.95rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow:
			0 0.18rem 0 #c98214,
			0 0.35rem 0.6rem rgba(90, 50, 10, 0.28),
			0 0 0 2px #fff;
		animation: k2-arrow-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		pointer-events: none;
	}

	.k2-label {
		position: absolute;
		z-index: 6;
		left: 50%;
		bottom: -0.95rem;
		transform: translateX(-50%);
		background: rgb(245, 166, 35);
		color: rgb(255, 255, 255);
		font-weight: 800;
		font-size: 0.82rem;
		line-height: 1.15;
		padding: 0.22rem 0.7rem 0.26rem;
		border-radius: 999px;
		white-space: nowrap;
		box-shadow:
			0 0.16rem 0 #c98214,
			0 0.3rem 0.5rem rgba(90, 50, 10, 0.25),
			0 0 0 2px #fff;
		animation: k2-label-pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
		pointer-events: none;
	}

	.k2-burst {
		position: absolute;
		z-index: 5;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
	}

	.k2-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50% 50% 50% 0.12rem;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5a623 60%, #e07d12);
		box-shadow: 0 0 0.4rem rgba(245, 166, 35, 0.75);
		opacity: 0;
		animation: k2-spark-fly 640ms ease-out var(--delay) forwards;
	}

	.k2-bunny {
		pointer-events: none;
	}

	.k2-bunny.hop {
		animation: k2-bunny-hop 620ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.k2-bunny > :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.k2-howto {
		position: absolute;
		z-index: 7;
		top: 0.55rem;
		left: 50%;
		transform: translateX(-50%);
		margin: 0;
		max-width: 94%;
		padding: 0.22rem 0.7rem 0.24rem;
		border-radius: 999px;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		line-height: 1.25;
		text-align: center;
		pointer-events: none;
	}

	/* ── Shared place colors + CSS icons ──────────────────────────────────── */
	.place-in {
		--place: #4a97d4;
		--place-deep: #2c6ea8;
		--place-soft: #e0f2ff;
		--ico-hi: #a6dcff;
		--ico-main: #4a97d4;
		--ico-deep: #2c6ea8;
		--glow: rgba(110, 190, 255, 0.7);
		--glow-core: #ecf8ff;
	}

	.place-on {
		--place: #f0a63a;
		--place-deep: #a96314;
		--place-soft: #fff0cf;
		--ico-hi: #ffe0a6;
		--ico-main: #f0a63a;
		--ico-deep: #a96314;
		--glow: rgba(255, 196, 90, 0.78);
		--glow-core: #fff6d8;
	}

	.place-under {
		--place: #8b6fd6;
		--place-deep: #5b43a3;
		--place-soft: #ece4ff;
		--ico-hi: #d2c0ff;
		--ico-main: #8b6fd6;
		--ico-deep: #5b43a3;
		--glow: rgba(175, 145, 255, 0.78);
		--glow-core: #f3edff;
	}

	.k-icon {
		position: relative;
		display: inline-block;
		width: 3.5rem;
		height: 3.1rem;
		flex: none;
		vertical-align: middle;
	}

	.k-icon i {
		position: absolute;
		display: block;
	}

	/* pot = in */
	.k-pot-body {
		left: 14%;
		right: 14%;
		bottom: 8%;
		height: 44%;
		border-radius: 12% 12% 38% 38% / 18% 18% 52% 52%;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #a6dcff),
			var(--ico-main, #4a97d4) 55%,
			var(--ico-deep, #2c6ea8)
		);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.3),
			0 0.16rem 0 rgba(0, 0, 0, 0.16);
	}

	.k-pot-lid {
		left: 9%;
		right: 9%;
		top: 42%;
		height: 11%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-hi, #a6dcff), var(--ico-main, #4a97d4));
		box-shadow: 0 0.12rem 0 var(--ico-deep, #2c6ea8);
	}

	.k-pot-knob {
		left: 50%;
		top: 30%;
		width: 13%;
		height: 13%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: var(--ico-deep, #2c6ea8);
	}

	.k-pot-handle {
		top: 52%;
		width: 17%;
		height: 19%;
		border: 0.24rem solid var(--ico-deep, #2c6ea8);
	}

	.k-pot-handle-l {
		left: -3%;
		border-right: none;
		border-radius: 999px 0 0 999px;
	}

	.k-pot-handle-r {
		right: -3%;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.k-pot-steam {
		left: 50%;
		top: 3%;
		width: 9%;
		height: 25%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0));
		transform: translateX(-50%) rotate(-8deg);
		opacity: 0;
	}

	.k2-option:hover .k-pot-steam,
	.k2-option.good .k-pot-steam {
		opacity: 0.9;
		animation: k2-steam-wisp 2.4s ease-in-out infinite;
	}

	/* table = on */
	.k-table-top {
		left: 5%;
		right: 5%;
		top: 44%;
		height: 15%;
		border-radius: 999px / 45%;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #ffe0a6),
			var(--ico-main, #f0a63a) 55%,
			var(--ico-deep, #a96314)
		);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.4),
			0 0.14rem 0 rgba(0, 0, 0, 0.14);
	}

	.k-table-leg {
		top: 56%;
		width: 10%;
		height: 37%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-main, #f0a63a), var(--ico-deep, #a96314));
		transform-origin: top center;
	}

	.k-table-leg-l {
		left: 18%;
		transform: rotate(7deg);
	}

	.k-table-leg-r {
		right: 18%;
		transform: rotate(-7deg);
	}

	.k-table-bun {
		left: 50%;
		top: 10%;
		width: 44%;
		height: 34%;
		transform: translateX(-50%);
		border-radius: 50% 50% 34% 34% / 72% 72% 30% 30%;
		background: radial-gradient(circle at 36% 30%, #fff0cf, #f0b25e 55%, #c07a38);
		box-shadow: inset 0 -0.16rem 0 rgba(120, 60, 20, 0.25);
	}

	.k-table-bun::before {
		content: '';
		position: absolute;
		left: 34%;
		top: 22%;
		width: 14%;
		height: 16%;
		border-radius: 50%;
		background: rgba(255, 250, 230, 0.75);
	}

	/* stool + ball = under */
	.k-stool-seat {
		left: 11%;
		right: 11%;
		top: 24%;
		height: 14%;
		border-radius: 999px;
		background: linear-gradient(
			180deg,
			var(--ico-hi, #d2c0ff),
			var(--ico-main, #8b6fd6) 55%,
			var(--ico-deep, #5b43a3)
		);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.4),
			0 0.14rem 0 rgba(0, 0, 0, 0.14);
	}

	.k-stool-leg {
		top: 37%;
		width: 9%;
		height: 25%;
		border-radius: 999px;
		background: linear-gradient(180deg, var(--ico-main, #8b6fd6), var(--ico-deep, #5b43a3));
		transform-origin: top center;
	}

	.k-stool-leg-l {
		left: 24%;
		transform: rotate(14deg);
	}

	.k-stool-leg-r {
		right: 24%;
		transform: rotate(-14deg);
	}

	.k-stool-ball {
		left: 50%;
		bottom: 3%;
		width: 35%;
		height: 38%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #fff4c8, #ffd166 46%, #e59a2e 80%, #b06c1c);
		box-shadow:
			0 0.14rem 0 rgba(0, 0, 0, 0.18),
			inset -0.14rem -0.14rem 0 rgba(160, 90, 20, 0.25);
	}

	.k-stool-ball::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: 44%;
		height: 14%;
		border-radius: 999px;
		background: rgba(255, 248, 220, 0.7);
		transform: rotate(-14deg);
	}

	/* ── Done / win card ──────────────────────────────────────────────────── */
	.k2-done {
		position: relative;
		z-index: 5;
		flex: 1;
		margin: 0.55rem;
		padding: 1.1rem 1rem 1.1rem;
		border-radius: 1.05rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		text-align: center;
		background: radial-gradient(
			circle at 50% 22%,
			rgba(255, 253, 246, 0.97),
			rgba(255, 247, 232, 0.94) 62%,
			rgba(255, 241, 218, 0.9)
		);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.8rem 1.6rem rgba(40, 20, 10, 0.25);
	}

	.k2-done-sun {
		margin-bottom: 0.1rem;
	}

	.k2-win-art {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		padding: 0.6rem 1.5rem;
		border: 3px dashed rgb(201, 154, 94);
		border-radius: 1.4rem;
		background: rgb(255, 250, 240);
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 255, 255, 0.6),
			0 0.6rem 1.2rem rgba(110, 75, 35, 0.16);
		margin-bottom: 0.35rem;
		animation: k2-done-pop 480ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.k2-win-cue {
		display: grid;
		place-items: center;
		width: 4.6rem;
		height: 4.6rem;
	}

	.k2-win-cue :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.k2-done h2 {
		margin: 0.15rem 0 0;
		font-size: 1.75rem;
		line-height: 1.15;
		color: #3a2a22;
	}

	.k2-done p {
		margin: 0;
		max-width: 28rem;
		color: #7c6454;
		font-weight: 600;
		font-size: 0.92rem;
		line-height: 1.4;
	}

	.k2-win-stars {
		display: flex;
		gap: 0.35rem;
		margin: 0.2rem 0 0.55rem;
		font-size: 2rem;
		line-height: 1;
		color: rgb(245, 166, 35);
		text-shadow:
			0 0.14rem 0 #c98214,
			0 0.3rem 0.5rem rgba(120, 80, 20, 0.3);
	}

	.k2-win-stars span {
		display: block;
		animation: k2-star-pop 520ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.k2-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.k2-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.k2-again {
		font-size: 1.08rem;
		min-height: 2.9rem;
		padding: 0.5rem 1.7rem;
		margin-top: 0.15rem;
	}

	/* ── State panel ──────────────────────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 1rem;
		padding: 0.95rem 1rem 1rem;
		border-radius: 1.3rem;
		border: 2px solid #ecd9bd;
		background: linear-gradient(180deg, #fffdf8, #fff7e9);
		box-shadow: 0 0.55rem 1.2rem rgba(140, 100, 55, 0.12);
	}

	.proto-state h3 {
		margin: 0 0 0.5rem;
		font-size: 0.74rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.proto-state dl {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
	}

	.proto-state dl div {
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
		padding: 0.4rem 0;
		border-top: 1px dashed #ead8bd;
	}

	.proto-state dl div:first-child {
		border-top: none;
		padding-top: 0;
	}

	.proto-state dt {
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: #a0826a;
	}

	.proto-state dd {
		margin: 0;
		font-size: 0.84rem;
		font-weight: 700;
		color: #42302a;
		overflow-wrap: anywhere;
		line-height: 1.35;
	}

	.proto-reset {
		margin-top: 0.7rem;
		width: 100%;
		font-size: 1rem;
		min-height: 2.9rem;
		padding: 0.5rem 1rem;
	}

	/* ── Shared-art tray ──────────────────────────────────────────────────── */
	.proto-tray {
		margin-top: 1.1rem;
		padding: 1rem 1.1rem 1.1rem;
		border-radius: 1.4rem;
		border: 2px solid #ecd9bd;
		background: #fffdf8;
		box-shadow: 0 0.55rem 1.2rem rgba(140, 100, 55, 0.1);
	}

	.proto-tray h2 {
		margin: 0 0 0.7rem;
		font-size: 1.05rem;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.proto-tray h2 small {
		font-size: 0.76rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.45;
	}

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.04rem 0.28rem;
		border-radius: 0.28rem;
		overflow-wrap: anywhere;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(7.4rem, 1fr));
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.32rem;
		padding: 0.45rem;
		border-radius: 0.9rem;
		border: 1px solid #efdcc0;
		background: #fffaf1;
	}

	.cue-art {
		display: grid;
		place-items: center;
		aspect-ratio: 1 / 1;
		border-radius: 0.7rem;
		background: #f8efe1;
		overflow: hidden;
	}

	.cue-art :global(svg) {
		width: 82%;
		height: 82%;
		display: block;
	}

	.cue-art :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		line-height: 1.25;
		min-width: 0;
	}

	.cue-item figcaption code {
		font-size: 0.65rem;
		background: none;
		padding: 0;
		color: #6a5140;
		overflow-wrap: anywhere;
	}

	.cue-shared {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	/* ── Variant A — Sunny breakfast kitchen ──────────────────────────────── */
	.ka-stage {
		background: linear-gradient(180deg, #d9f1ff 0%, #eaf7ff 40%, #fdf6e6 60%, #e9c690 100%);
		border: 2px solid #dfeaf0;
	}

	.ka-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.ka-tiles {
		position: absolute;
		inset: 0 0 38% 0;
		background:
			radial-gradient(90% 75% at 15% 0%, rgba(255, 247, 214, 0.85), transparent 60%),
			repeating-linear-gradient(90deg, rgba(125, 180, 215, 0.22) 0 2px, transparent 2px 4.4rem),
			repeating-linear-gradient(0deg, rgba(125, 180, 215, 0.22) 0 2px, transparent 2px 2.2rem),
			linear-gradient(180deg, #d9f1ff 0%, #eef9ff 46%, #fdf7e9 100%);
	}

	.ka-beam {
		position: absolute;
		z-index: 1;
		top: 12%;
		left: 12%;
		width: 30%;
		height: 64%;
		transform-origin: top left;
		transform: rotate(24deg) skewX(-14deg);
		background: linear-gradient(180deg, rgba(255, 244, 186, 0.7), rgba(255, 244, 186, 0) 78%);
		filter: blur(7px);
		opacity: 0.75;
		animation: ka-beam-breathe 7s ease-in-out infinite;
	}

	.ka-lower {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 38%;
		background: linear-gradient(180deg, #fbf0d8 0%, #f3ddb4 12%, #e4b97f 30%, #d7a468 100%);
		box-shadow: inset 0 0.5rem 0.9rem rgba(255, 255, 255, 0.45);
	}

	.ka-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 17%;
		z-index: 1;
		background: linear-gradient(180deg, #fff2d8 0%, #f2d09c 18%, #deac69 58%, #c28d50 100%);
		box-shadow:
			0 0.35rem 0 #a8733c,
			0 0.8rem 1.1rem rgba(90, 55, 25, 0.35);
	}

	.ka-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		background: repeating-conic-gradient(#f4ead7 0% 25%, #b7d8ea 0% 50%) 50% / 2.6rem 2.6rem;
		box-shadow: inset 0 0.5rem 0.8rem rgba(90, 55, 25, 0.25);
		opacity: 0.95;
	}

	.ka-window {
		position: absolute;
		z-index: 1;
		left: 4%;
		top: 5.5%;
		width: 29%;
		height: 44%;
		max-width: 16.5rem;
		min-width: 11rem;
		border: 0.5rem solid #fffdf7;
		border-radius: 46% 46% 0.9rem 0.9rem / 34% 34% 0.9rem 0.9rem;
		overflow: hidden;
		background: linear-gradient(
			180deg,
			#8fd2ff 0%,
			#c3e9ff 48%,
			#e9f8ff 68%,
			#a6dc8c 69%,
			#7ec470 100%
		);
		box-shadow:
			0 0.55rem 1rem rgba(80, 120, 150, 0.3),
			inset 0 0 0 0.16rem rgba(131, 190, 225, 0.35),
			inset 0 0.5rem 1.2rem rgba(255, 255, 255, 0.5);
	}

	.ka-window::before,
	.ka-window::after {
		content: '';
		position: absolute;
		z-index: 5;
		background: #fffdf7;
		box-shadow: 0 0 0.2rem rgba(120, 90, 50, 0.18);
	}

	.ka-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.32rem;
		transform: translateX(-50%);
	}

	.ka-window::after {
		top: 52%;
		left: 0;
		right: 0;
		height: 0.32rem;
		transform: translateY(-50%);
	}

	.ka-sun {
		position: absolute;
		z-index: 1;
		top: 12%;
		right: 14%;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 40% 36%,
			#fffbe0 0%,
			#ffe680 42%,
			#ffc83d 78%,
			#f5a623 100%
		);
		box-shadow:
			0 0 0 0.5rem rgba(255, 230, 128, 0.28),
			0 0 1.8rem rgba(255, 204, 70, 0.9);
		animation: ka-sun-glow 4.2s ease-in-out infinite;
	}

	.ka-cloud {
		position: absolute;
		z-index: 2;
		height: 0.95rem;
		border-radius: 999px;
		background: #fff;
		box-shadow: 0 0.18rem 0.35rem rgba(100, 160, 195, 0.2);
	}

	.ka-cloud::before {
		content: '';
		position: absolute;
		left: 20%;
		top: -62%;
		width: 46%;
		height: 130%;
		border-radius: 50%;
		background: #fff;
	}

	.ka-cloud-1 {
		top: 24%;
		left: 10%;
		width: 3rem;
		animation: ka-cloud-drift 9s ease-in-out infinite alternate;
	}

	.ka-cloud-2 {
		top: 40%;
		right: 6%;
		width: 2.3rem;
		opacity: 0.9;
		animation: ka-cloud-drift 11s ease-in-out -3s infinite alternate-reverse;
	}

	.ka-hills {
		position: absolute;
		z-index: 1;
		left: -6%;
		right: -6%;
		bottom: 0;
		height: 35%;
		background:
			radial-gradient(ellipse 58% 100% at 28% 100%, #8ccf7a 0 70%, transparent 71%),
			radial-gradient(ellipse 66% 100% at 76% 100%, #79bf6e 0 70%, transparent 71%);
	}

	.ka-drape {
		position: absolute;
		z-index: 4;
		top: 0;
		width: 1.15rem;
		height: 58%;
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.55) 0 7px, transparent 7px 14px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.45) 0 7px, transparent 7px 14px), #ffffff;
	}

	.ka-drape-l {
		left: 0;
		border-radius: 0 0 64% 12% / 0 0 28% 8%;
		box-shadow: inset -0.2rem 0 0.3rem rgba(60, 110, 150, 0.18);
	}

	.ka-drape-r {
		right: 0;
		border-radius: 0 0 12% 64% / 0 0 8% 28%;
		box-shadow: inset 0.2rem 0 0.3rem rgba(60, 110, 150, 0.18);
	}

	.ka-drape::after {
		content: '';
		position: absolute;
		left: -0.1rem;
		right: -0.1rem;
		bottom: 26%;
		height: 0.32rem;
		background: #f5a623;
		border-radius: 999px;
		box-shadow: 0 0.1rem 0.15rem rgba(120, 70, 10, 0.3);
	}

	.ka-sill {
		position: absolute;
		z-index: 4;
		left: -4%;
		right: -4%;
		bottom: 0;
		height: 0.85rem;
		background: linear-gradient(180deg, #fff6e3, #e6c089 55%, #bb854c);
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		box-shadow: 0 0.25rem 0.35rem rgba(90, 55, 25, 0.28);
	}

	.ka-daisy {
		position: absolute;
		z-index: 5;
		bottom: 0.7rem;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd75e 0 32%, #fff 34% 100%);
		box-shadow: 0 0 0 0.06rem rgba(190, 170, 130, 0.45);
	}

	.ka-daisy-1 {
		left: 24%;
	}

	.ka-daisy-2 {
		left: 46%;
		bottom: 0.52rem;
	}

	.ka-daisy-3 {
		left: 68%;
	}

	.ka-valance {
		position: absolute;
		z-index: 4;
		left: 2.5%;
		top: 4.2%;
		width: 32%;
		height: 2.05rem;
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.5) 0 8px, transparent 8px 16px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.4) 0 8px, transparent 8px 16px), #ffffff;
		border-radius: 0 0 2.2rem 2.2rem;
		box-shadow: 0 0.3rem 0.5rem rgba(70, 110, 140, 0.25);
	}

	.ka-rail {
		position: absolute;
		z-index: 2;
		top: 9%;
		left: 36%;
		width: 26%;
		height: 0.42rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d9a15f, #9c6a35);
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 25, 0.3);
	}

	.ka-pans {
		position: absolute;
		z-index: 2;
		top: 9%;
		left: 36%;
		width: 26%;
		height: 5.6rem;
		pointer-events: none;
	}

	.ka-pan {
		position: absolute;
		top: 0.35rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 34% 30%,
			#ffe2b8 0 10%,
			#e8a45a 28%,
			#b86b32 62%,
			#7c4320 100%
		);
		box-shadow:
			inset -0.2rem -0.25rem 0.35rem rgba(60, 25, 5, 0.4),
			0 0.25rem 0.4rem rgba(60, 35, 15, 0.35);
		transform-origin: 50% -0.35rem;
		animation: ka-pan-sway 5.2s ease-in-out infinite alternate;
	}

	.ka-pan::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.28rem;
		height: 1.5rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #b98a52, #7d5a33);
		border-radius: 999px;
	}

	.ka-pan-1 {
		left: 6%;
		width: 2.9rem;
		height: 2.9rem;
		animation-delay: -1.2s;
	}

	.ka-pan-2 {
		left: 41%;
		top: 0.5rem;
		animation-delay: -2.6s;
		background: radial-gradient(
			circle at 34% 30%,
			#ffe9c8 0 10%,
			#f0b877 30%,
			#c47b3a 62%,
			#85481f 100%
		);
	}

	.ka-pan-3 {
		left: 73%;
		width: 1.9rem;
		height: 1.9rem;
		animation-delay: -0.6s;
	}

	.ka-shelf {
		position: absolute;
		z-index: 2;
		top: 6%;
		right: 4%;
		width: 30%;
		height: 6.2rem;
	}

	.ka-shelf::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.1rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #fff0d2, #e2b273 55%, #bd8548);
		box-shadow:
			0 0.32rem 0 #99672f,
			0 0.6rem 0.7rem rgba(90, 55, 25, 0.28);
	}

	.ka-jar {
		position: absolute;
		bottom: 1.62rem;
		width: 2.2rem;
		border-radius: 0.45rem 0.45rem 0.55rem 0.55rem;
		border: 2px solid rgba(255, 255, 255, 0.75);
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.55),
			rgba(255, 255, 255, 0.12) 40%,
			rgba(255, 255, 255, 0.3)
		);
		box-shadow:
			0 0.25rem 0.35rem rgba(90, 55, 25, 0.25),
			inset 0 -0.9rem 0 var(--fill, #f5a623);
	}

	.ka-jar::before {
		content: '';
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.42rem;
		height: 0.46rem;
		border-radius: 0.25rem 0.25rem 0.1rem 0.1rem;
		background: linear-gradient(180deg, #f6c37a, #b97c3e);
		box-shadow: 0 0.12rem 0.15rem rgba(90, 55, 25, 0.3);
	}

	.ka-jar::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 0.35rem;
		height: 0.32rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.55);
	}

	.ka-jar-1 {
		left: 4%;
		height: 2.9rem;
		--fill: #f5a623;
	}

	.ka-jar-2 {
		left: 29%;
		height: 2.3rem;
		--fill: #e4574f;
	}

	.ka-jar-3 {
		left: 53%;
		height: 3.2rem;
		--fill: #7ec8e8;
	}

	.ka-jar-4 {
		left: 74%;
		width: 1.9rem;
		height: 2.6rem;
		--fill: #c99a5e;
	}

	.ka-herb {
		position: absolute;
		right: -3%;
		bottom: 1.62rem;
		width: 2rem;
		height: 2.4rem;
	}

	.ka-herb::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.3rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #f0a26a, #b9673c);
		box-shadow: 0 0.2rem 0.3rem rgba(90, 55, 25, 0.3);
	}

	.ka-herb i {
		position: absolute;
		display: block;
		width: 0.95rem;
		height: 0.62rem;
		border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%;
		background: linear-gradient(180deg, #9fdc8e, #5fa85b);
		box-shadow: inset 0 -0.1rem 0 rgba(30, 80, 40, 0.25);
	}

	.ka-herb i:nth-child(1) {
		left: 0.15rem;
		top: 0.5rem;
		transform: rotate(-28deg);
	}

	.ka-herb i:nth-child(2) {
		right: 0.1rem;
		top: 0.38rem;
		transform: rotate(26deg);
	}

	.ka-herb i:nth-child(3) {
		left: 50%;
		top: 0.06rem;
		transform: translateX(-50%);
	}

	.ka-kettle {
		position: absolute;
		z-index: 2;
		left: 5%;
		bottom: 34%;
		width: 4.4rem;
		height: 3.6rem;
		border-radius: 44% 44% 46% 46% / 38% 38% 54% 54%;
		background: radial-gradient(
			circle at 34% 28%,
			#ffffff 0 8%,
			#a8d8f6 22%,
			#5ea9de 58%,
			#3476ad 100%
		);
		box-shadow:
			inset -0.3rem -0.35rem 0.5rem rgba(20, 60, 100, 0.35),
			0 0.35rem 0.5rem rgba(50, 70, 90, 0.3);
	}

	.ka-kettle::before {
		content: '';
		position: absolute;
		right: 86%;
		top: 26%;
		width: 1.5rem;
		height: 0.75rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #8cc7ee, #3c7db5);
		transform: rotate(-18deg);
		transform-origin: right center;
	}

	.ka-kettle::after {
		content: '';
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 88%;
		height: 1.5rem;
		border: 0.34rem solid #4a8cc4;
		border-bottom: none;
		border-radius: 1.2rem 1.2rem 0 0;
	}

	.ka-steam {
		position: absolute;
		z-index: 3;
		bottom: 84%;
		left: 58%;
		width: 0.7rem;
		height: 1.4rem;
		border-radius: 50%;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0));
		filter: blur(1px);
		opacity: 0;
		animation: ka-steam-rise 3.6s ease-out infinite;
	}

	.ka-steam-2 {
		left: 74%;
		animation-delay: 1.4s;
	}

	.ka-bunny {
		position: absolute;
		z-index: 2;
		right: 5%;
		top: 24%;
		width: 9.4rem;
		height: 9.4rem;
	}

	.ka-bunny > :global(svg) {
		filter: drop-shadow(0 0.5rem 0.6rem rgba(120, 80, 40, 0.25));
	}

	.ka-toque {
		position: absolute;
		z-index: 2;
		left: 50%;
		top: -16%;
		width: 64%;
		height: 44%;
		transform: translateX(-50%);
		border-radius: 46% 46% 36% 36% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 30% 32%, #ffffff 0 18%, #fff7ea 42%, #f1e2cd 100%);
		box-shadow:
			0 0.25rem 0 #dcc8ab,
			0 0.5rem 0.7rem rgba(120, 80, 40, 0.22);
	}

	.ka-toque::before {
		content: '';
		position: absolute;
		left: -16%;
		right: -16%;
		bottom: -12%;
		height: 36%;
		border-radius: 0.5rem 0.5rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #fffdf7, #efe0c9);
		box-shadow: 0 0.18rem 0 #d9c4a4;
	}

	.ka-bandana {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: -5%;
		width: 50%;
		height: 25%;
		transform: translateX(-50%);
		background:
			repeating-linear-gradient(90deg, rgba(74, 151, 212, 0.45) 0 6px, transparent 6px 12px),
			repeating-linear-gradient(0deg, rgba(74, 151, 212, 0.35) 0 6px, transparent 6px 12px), #ffffff;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		filter: drop-shadow(0 0.12rem 0.18rem rgba(80, 50, 20, 0.28));
	}

	.ka-card {
		position: relative;
		z-index: 2;
		width: 15.2rem;
		margin: 3.5rem auto 0;
		padding: 0.62rem 0.62rem 0.5rem;
		border-radius: 1.1rem;
		background: linear-gradient(180deg, #fffdf7, #fff3df);
		border: 2px solid #efd9b8;
		box-shadow:
			0 0.9rem 1.5rem rgba(110, 75, 40, 0.28),
			0 0.18rem 0 #e7cfae,
			0 0 0 0.35rem rgba(255, 255, 255, 0.55);
		transform: rotate(-1.5deg);
		isolation: isolate;
	}

	.ka-frame {
		position: relative;
		border-radius: 0.85rem;
		padding: 0.3rem;
		background: linear-gradient(145deg, #e0ac68 0%, #c58c4c 45%, #a56d34 100%);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.12rem 0 rgba(80, 45, 15, 0.35),
			0 0.25rem 0.45rem rgba(80, 50, 20, 0.22);
	}

	.ka-picture {
		aspect-ratio: 1 / 1;
		border-radius: 0.55rem;
		overflow: hidden;
		background: #fffaf0;
		box-shadow: inset 0 0 0 2px rgba(120, 80, 40, 0.18);
	}

	.ka-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ka-tape {
		position: absolute;
		z-index: 4;
		width: 3.4rem;
		height: 1rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(245, 166, 35, 0.75) 0 8px,
			rgba(255, 224, 150, 0.75) 8px 16px
		);
		opacity: 0.9;
		box-shadow: 0 0.15rem 0.25rem rgba(100, 70, 30, 0.2);
	}

	.ka-tape-a {
		top: -0.5rem;
		left: -0.75rem;
		transform: rotate(-34deg);
	}

	.ka-tape-b {
		right: -0.8rem;
		bottom: -0.45rem;
		transform: rotate(-34deg);
	}

	.ka-doodle {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		height: 0.85rem;
		padding-top: 0.38rem;
	}

	.ka-doodle i {
		display: block;
		height: 0.26rem;
		border-radius: 999px;
		background: #e5c99e;
	}

	.ka-doodle i:nth-child(1) {
		width: 2.4rem;
	}

	.ka-doodle i:nth-child(2) {
		width: 0.9rem;
		background: #f5a623;
	}

	.ka-doodle i:nth-child(3) {
		width: 1.6rem;
	}

	.ka-dish {
		position: absolute;
		z-index: 5;
		left: -1.7rem;
		bottom: -1.55rem;
		width: 3.7rem;
		height: 3.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #ffffff, #fff7e8 52%, #f7dfb6 100%);
		border: 3px solid #f5a623;
		box-shadow:
			0 0.3rem 0 #c98214,
			0 0.55rem 0.8rem rgba(90, 55, 20, 0.32),
			0 0 0 0.25rem #fffdf7;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		animation: ka-dish-wiggle 2.8s ease-in-out infinite;
	}

	.ka-dish:active {
		cursor: grabbing;
	}

	.ka-dish-thumb {
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		overflow: hidden;
		background: #fffaf0;
		pointer-events: none;
	}

	.ka-dish-thumb :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		display: block;
	}

	.ka-dish-grip {
		position: absolute;
		right: -0.42rem;
		top: -0.42rem;
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgb(245, 166, 35);
		color: #fff;
		font-size: 0.72rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 2px #fff;
		pointer-events: none;
	}

	.ka-dish-grip::before {
		content: '↝';
	}

	.ka-howto {
		background: rgba(255, 253, 246, 0.92);
		color: #7a5420;
		border: 1.5px dashed #e3b26a;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 80, 40, 0.14);
	}

	.ka-mats {
		gap: 0.85rem;
		padding: 0 0.85rem;
		margin-bottom: 1.15rem;
	}

	.ka-mat {
		isolation: isolate;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		min-height: 8.6rem;
		padding: 0.62rem 0.5rem 0.56rem;
		border-radius: 1.2rem;
		border: 2px solid #ecd6b0;
		background:
			radial-gradient(circle at 50% 36%, var(--place-soft) 0 34%, rgba(255, 255, 255, 0) 64%),
			linear-gradient(180deg, #fffdf7, #fff2da);
		box-shadow:
			0 0.42rem 0 #d7b481,
			0 0.85rem 1.15rem rgba(110, 75, 35, 0.24),
			inset 0 0 0 3px #fffdf8;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.ka-mat::before {
		content: '';
		position: absolute;
		inset: 0.38rem;
		border-radius: 0.86rem;
		border: 2px dashed rgba(190, 150, 95, 0.5);
		pointer-events: none;
	}

	.ka-mat:hover:not(:disabled) {
		transform: translateY(-5px) scale(1.02);
		border-color: var(--place);
		box-shadow:
			0 0.62rem 0 #d7b481,
			0 1.1rem 1.5rem rgba(110, 75, 35, 0.28),
			0 0 0 4px rgba(245, 166, 35, 0.4),
			inset 0 0 0 3px #fffdf8;
	}

	.ka-icon {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
	}

	.ka-mat .k2-word {
		position: relative;
		z-index: 2;
		margin-top: 0.05rem;
		padding: 0.14rem 0.85rem 0.18rem;
		border-radius: 999px;
		background: #fffdf8;
		border: 2px solid var(--place);
		color: var(--place-deep);
		font-size: 1.04rem;
		box-shadow: 0 0.16rem 0 rgba(120, 80, 30, 0.16);
	}

	.ka-mat.good {
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.42rem 0 #d39a2d,
			0 0.95rem 1.4rem rgba(150, 100, 20, 0.32),
			inset 0 0 0 3px #fffdf8;
		animation: k2-option-hop 540ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.ka-mat.wrong {
		border-color: rgb(228, 87, 79);
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.42rem 0 #b3403a,
			0 0.95rem 1.4rem rgba(140, 40, 35, 0.3),
			inset 0 0 0 3px #fffdf8;
		animation: k2-wobble 440ms ease;
	}

	.ka-mat.drag-over,
	.ka-mat.drag-over:hover:not(:disabled) {
		transform: translateY(-7px) scale(1.035);
		border-color: rgb(245, 166, 35);
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.7rem 0 #d39a2d,
			0 0 0 9px rgba(245, 166, 35, 0.25),
			0 1.1rem 1.5rem rgba(110, 75, 35, 0.3);
	}

	.ka-mat.drag-over::before,
	.ka-mat.drag-over:hover:not(:disabled)::before {
		border-color: rgb(245, 166, 35);
		background: rgba(255, 240, 200, 0.35);
	}

	/* ── Variant B — Golden hour bistro ───────────────────────────────────── */
	.kb-stage {
		background: linear-gradient(180deg, #3d2140 0%, #7b3550 30%, #c95d4c 55%, #7a352f 100%);
		border: 2px solid #5c2c26;
		min-height: 38rem;
	}

	.kb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.kb-tiles {
		position: absolute;
		inset: 0 0 38% 0;
		background:
			linear-gradient(
				180deg,
				rgba(46, 20, 50, 0.55) 0%,
				rgba(150, 60, 52, 0.12) 34%,
				rgba(255, 176, 96, 0.34) 62%,
				rgba(255, 210, 140, 0.08) 100%
			),
			repeating-linear-gradient(90deg, rgba(120, 55, 40, 0.4) 0 2px, transparent 2px 4.1rem),
			repeating-linear-gradient(0deg, rgba(120, 55, 40, 0.4) 0 2px, transparent 2px 2.05rem),
			linear-gradient(180deg, #f4d6b2, #eeb688);
	}

	.kb-beam {
		position: absolute;
		z-index: 1;
		top: 10%;
		left: 11%;
		width: 34%;
		height: 64%;
		transform-origin: top left;
		transform: rotate(22deg) skewX(-13deg);
		background: linear-gradient(180deg, rgba(255, 206, 130, 0.62), rgba(255, 180, 110, 0) 78%);
		filter: blur(8px);
		animation: kb-beam-glow 7.5s ease-in-out infinite;
	}

	.kb-lower {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 38%;
		background: linear-gradient(180deg, #6c3a27 0%, #5b2e21 18%, #47231c 55%, #2d1517 100%);
	}

	.kb-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 17%;
		z-index: 1;
		background: linear-gradient(180deg, #a05c38 0%, #8a4a2d 16%, #6d3724 56%, #4b241b 100%);
		box-shadow:
			0 0.3rem 0 #341711,
			0 0.7rem 1rem rgba(20, 6, 4, 0.45),
			inset 0 0.16rem 0 rgba(255, 190, 120, 0.35);
	}

	.kb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		background: repeating-conic-gradient(#f2e2c2 0% 25%, #6d7a3e 0% 50%) 50% / 2.5rem 2.5rem;
		box-shadow: inset 0 0.6rem 0.9rem rgba(20, 8, 4, 0.5);
		opacity: 0.94;
	}

	.kb-window {
		position: absolute;
		z-index: 1;
		left: 4.5%;
		top: 6%;
		width: 25%;
		height: 42%;
		max-width: 14.5rem;
		min-width: 9.6rem;
		border: 0.5rem solid #4a241c;
		border-radius: 50% 50% 0.9rem 0.9rem / 38% 38% 0.9rem 0.9rem;
		overflow: hidden;
		background: linear-gradient(
			180deg,
			#2e2157 0%,
			#6d3466 24%,
			#b94f64 44%,
			#ee7e4f 62%,
			#ffb45e 76%,
			#ffe19a 86%,
			#7a3c34 88%,
			#4c2424 100%
		);
		box-shadow:
			0 0.6rem 1.1rem rgba(30, 10, 8, 0.45),
			inset 0 0 0 0.22rem rgba(255, 190, 120, 0.35),
			0 0 0 0.12rem #f0b56a;
	}

	.kb-window::before,
	.kb-window::after {
		content: '';
		position: absolute;
		z-index: 5;
		background: linear-gradient(180deg, #4a241c, #6b3524);
		box-shadow: 0 0 0.2rem rgba(20, 6, 4, 0.4);
	}

	.kb-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.3rem;
		transform: translateX(-50%);
	}

	.kb-window::after {
		top: 55%;
		left: 0;
		right: 0;
		height: 0.3rem;
		transform: translateY(-50%);
	}

	.kb-sun {
		position: absolute;
		z-index: 1;
		bottom: 10%;
		left: 50%;
		width: 5.2rem;
		height: 5.2rem;
		border-radius: 50%;
		transform: translateX(-50%);
		background: radial-gradient(
			circle at 42% 36%,
			#fff8d0 0%,
			#ffe07f 42%,
			#ffb24a 74%,
			#f07a35 100%
		);
		box-shadow:
			0 0 2.2rem rgba(255, 170, 80, 0.95),
			0 0 0 0.55rem rgba(255, 190, 100, 0.22);
		animation: kb-sun-set 5.2s ease-in-out infinite;
	}

	.kb-cloud-band {
		position: absolute;
		z-index: 2;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 180, 140, 0.75), rgba(255, 220, 170, 0.85));
		box-shadow: 0 0.2rem 0.5rem rgba(255, 160, 110, 0.25);
	}

	.kb-cloud-1 {
		top: 26%;
		left: 8%;
		width: 3.4rem;
		animation: kb-cloud-drift 12s ease-in-out infinite alternate;
	}

	.kb-cloud-2 {
		top: 38%;
		right: 6%;
		width: 2.5rem;
		opacity: 0.85;
		animation: kb-cloud-drift 15s ease-in-out -4s infinite alternate-reverse;
	}

	.kb-hills {
		position: absolute;
		z-index: 1;
		left: -8%;
		right: -8%;
		bottom: 11%;
		height: 24%;
		background:
			radial-gradient(ellipse 58% 100% at 24% 100%, #47223f 0 70%, transparent 71%),
			radial-gradient(ellipse 64% 100% at 78% 100%, #341a38 0 70%, transparent 71%);
	}

	.kb-cypress {
		position: absolute;
		z-index: 2;
		bottom: 16%;
		width: 0.72rem;
		border-radius: 50% 50% 20% 20%;
		background: linear-gradient(180deg, #331a37, #22132c);
	}

	.kb-cypress-1 {
		right: 18%;
		height: 3.1rem;
	}

	.kb-cypress-2 {
		right: 27%;
		height: 2.2rem;
		opacity: 0.9;
	}

	.kb-bird {
		position: absolute;
		z-index: 3;
		width: 0.72rem;
		height: 0.36rem;
		border-top: 2px solid rgba(60, 24, 40, 0.75);
		border-radius: 50% 50% 0 0;
	}

	.kb-bird::after {
		content: '';
		position: absolute;
		left: 58%;
		top: -2px;
		width: 0.62rem;
		height: 0.34rem;
		border-top: 2px solid rgba(60, 24, 40, 0.75);
		border-radius: 50% 50% 0 0;
	}

	.kb-bird-1 {
		top: 14%;
		left: 22%;
		animation: kb-bird-glide 9s ease-in-out infinite;
	}

	.kb-bird-2 {
		top: 22%;
		left: 52%;
		transform: scale(0.8);
		animation: kb-bird-glide 11s ease-in-out -3s infinite;
	}

	.kb-lamp {
		position: absolute;
		z-index: 1;
		top: 0;
		width: 3rem;
		height: 5.6rem;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: kb-lamp-sway 6.5s ease-in-out infinite alternate;
	}

	.kb-lamp-1 {
		left: 32%;
	}

	.kb-lamp-2 {
		left: 65%;
		animation-delay: -2.6s;
	}

	.kb-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.16rem;
		height: 2.7rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #2b1512, #4a241c);
	}

	.kb-shade {
		position: absolute;
		left: 50%;
		top: 2.5rem;
		width: 3.3rem;
		height: 2.1rem;
		transform: translateX(-50%);
		border-radius: 2.2rem 2.2rem 0.5rem 0.5rem / 2.6rem 2.6rem 0.45rem 0.45rem;
		background: linear-gradient(160deg, #d97844 0%, #a14a2c 48%, #6c2c1d 100%);
		box-shadow:
			inset 0.3rem 0.24rem 0.3rem rgba(255, 214, 160, 0.4),
			inset -0.3rem -0.2rem 0.4rem rgba(40, 12, 8, 0.45),
			0 0.3rem 0.4rem rgba(20, 6, 4, 0.35);
	}

	.kb-shade::after {
		content: '';
		position: absolute;
		left: 6%;
		right: 6%;
		bottom: -0.16rem;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7a3a20, #4c2014);
	}

	.kb-bulb {
		position: absolute;
		left: 50%;
		top: 4.45rem;
		width: 0.95rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fffbe0, #ffe082 50%, #f5a623 100%);
		box-shadow:
			0 0 0.9rem rgba(255, 214, 120, 0.95),
			0 0 1.8rem rgba(255, 180, 90, 0.7);
		animation: kb-bulb-glow 3s ease-in-out infinite alternate;
	}

	.kb-lamp-2 .kb-bulb {
		animation-delay: -1.2s;
	}

	.kb-rail {
		position: absolute;
		z-index: 2;
		top: 24.5%;
		right: 4%;
		width: 30%;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #e0aa6a, #9a6236);
		box-shadow: 0 0.18rem 0.28rem rgba(20, 8, 4, 0.4);
	}

	.kb-pans {
		position: absolute;
		z-index: 2;
		top: 24.5%;
		right: 8%;
		width: 22%;
		height: 5rem;
		pointer-events: none;
	}

	.kb-pan {
		position: absolute;
		top: 0.3rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 34% 30%,
			#fff0cf 0 9%,
			#f2a45c 24%,
			#c96c35 58%,
			#7e3a1c 100%
		);
		box-shadow:
			inset -0.2rem -0.2rem 0.35rem rgba(50, 20, 8, 0.4),
			0 0.28rem 0.45rem rgba(15, 5, 4, 0.4),
			0 0 0.7rem rgba(255, 150, 80, 0.25);
		transform-origin: 50% -0.3rem;
		animation: kb-pan-sway 5.6s ease-in-out infinite alternate;
	}

	.kb-pan::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.26rem;
		height: 1.5rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #6c3a22, #3c1c12);
		border-radius: 999px;
	}

	.kb-pan-1 {
		left: 8%;
		width: 2.7rem;
		height: 2.7rem;
	}

	.kb-pan-2 {
		right: 6%;
		top: 0.45rem;
		animation-delay: -2.4s;
	}

	.kb-shelf {
		position: absolute;
		z-index: 2;
		top: 6.5%;
		right: 4%;
		width: 27%;
		height: 6.4rem;
	}

	.kb-shelf::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1rem;
		height: 0.5rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d99a5e, #8f522c 55%, #5f301c);
		box-shadow:
			0 0.3rem 0 #3e1d12,
			0 0.55rem 0.7rem rgba(15, 6, 4, 0.45);
	}

	.kb-bottle {
		position: absolute;
		bottom: 1.45rem;
		width: 1.5rem;
		border-radius: 0.35rem 0.35rem 0.4rem 0.4rem;
		border: 2px solid rgba(255, 230, 190, 0.5);
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.5),
			rgba(255, 255, 255, 0.08) 45%,
			rgba(255, 255, 255, 0.25)
		);
		box-shadow:
			0 0.25rem 0.4rem rgba(15, 6, 4, 0.4),
			inset 0 -0.85rem 0 var(--fill, #3f6b3a);
	}

	.kb-bottle::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 0.46rem;
		height: 0.75rem;
		transform: translateX(-50%);
		border-radius: 0.18rem 0.18rem 0 0;
		background: linear-gradient(180deg, #d9a15f, #8f5a2c);
	}

	.kb-bottle-1 {
		left: 4%;
		height: 3rem;
		--fill: #3f6b3a;
	}

	.kb-bottle-2 {
		left: 30%;
		height: 2.5rem;
		width: 1.7rem;
		--fill: #e0a53a;
	}

	.kb-bottle-3 {
		left: 60%;
		height: 2.8rem;
		--fill: #b8473c;
	}

	.kb-garlic {
		position: absolute;
		bottom: 1.45rem;
		right: 0;
		width: 2.2rem;
		height: 3.4rem;
	}

	.kb-garlic::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.14rem;
		height: 1.5rem;
		transform: translateX(-50%);
		background: #c9a26b;
	}

	.kb-garlic i {
		position: absolute;
		display: block;
		width: 1.05rem;
		height: 0.95rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 34% 30%, #fffdf4, #f0e2c8 60%, #cdb48c);
		box-shadow: 0 0.18rem 0.28rem rgba(15, 6, 4, 0.35);
	}

	.kb-garlic i:nth-child(1) {
		left: 0.15rem;
		top: 1rem;
	}

	.kb-garlic i:nth-child(2) {
		right: 0.05rem;
		top: 1.25rem;
	}

	.kb-garlic i:nth-child(3) {
		left: 0.55rem;
		top: 1.85rem;
	}

	.kb-candle {
		position: absolute;
		z-index: 2;
		left: 4.5%;
		bottom: 34%;
		width: 2.3rem;
		height: 3.3rem;
	}

	.kb-candle::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.5rem;
		height: 2.2rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #ffe6b0 0%, #f0b25a 35%, #c4742c 100%);
		box-shadow:
			inset -0.2rem 0 0.25rem rgba(90, 40, 10, 0.35),
			0 0.25rem 0.35rem rgba(15, 6, 4, 0.4);
	}

	.kb-candle-glow {
		position: absolute;
		left: 50%;
		bottom: 1.5rem;
		width: 5rem;
		height: 5rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 120, 0.65),
			rgba(255, 190, 90, 0.2) 45%,
			transparent 70%
		);
		animation: kb-bulb-glow 2.6s ease-in-out infinite alternate;
	}

	.kb-flame {
		position: absolute;
		z-index: 2;
		left: 50%;
		bottom: 2.55rem;
		width: 0.62rem;
		height: 1.05rem;
		border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 50% 72%, #fff8d0 0 20%, #ffd45e 55%, #f58b2c 100%);
		box-shadow: 0 0 0.6rem rgba(255, 200, 90, 0.9);
		transform: translateX(-50%);
		transform-origin: 50% 100%;
		animation: kb-flame-flicker 1.1s ease-in-out infinite alternate;
	}

	.kb-kettle {
		position: absolute;
		z-index: 2;
		left: 15%;
		bottom: 34%;
		width: 3.4rem;
		height: 2.7rem;
		border-radius: 46% 46% 48% 48%;
		background: radial-gradient(
			circle at 34% 28%,
			#fff0d0 0 8%,
			#eaa660 24%,
			#c16a34 60%,
			#7c3a1c 100%
		);
		box-shadow:
			inset -0.25rem -0.3rem 0.4rem rgba(50, 20, 8, 0.4),
			0 0.3rem 0.45rem rgba(15, 6, 4, 0.42);
	}

	.kb-kettle::before {
		content: '';
		position: absolute;
		left: 84%;
		top: 26%;
		width: 1.2rem;
		height: 0.6rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #d98c4c, #8c4a22);
		transform: rotate(18deg);
		transform-origin: left center;
	}

	.kb-kettle::after {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 86%;
		height: 1.1rem;
		border: 0.3rem solid #b86a34;
		border-bottom: none;
		border-radius: 1rem 1rem 0 0;
	}

	.kb-steam {
		position: absolute;
		z-index: 3;
		bottom: 84%;
		left: 100%;
		width: 0.65rem;
		height: 1.4rem;
		border-radius: 50%;
		background: linear-gradient(180deg, rgba(255, 244, 225, 0.9), rgba(255, 244, 225, 0));
		filter: blur(1.2px);
		opacity: 0;
		animation: kb-steam-rise 3.8s ease-out infinite;
	}

	.kb-steam-2 {
		left: 86%;
		animation-delay: 1.6s;
	}

	.kb-bunny {
		position: absolute;
		z-index: 2;
		right: 5%;
		top: 24.5%;
		width: 9.2rem;
		height: 9.2rem;
	}

	.kb-bunny > :global(svg) {
		filter: drop-shadow(0 0.5rem 0.7rem rgba(20, 6, 4, 0.45));
	}

	.kb-toque {
		position: absolute;
		z-index: 2;
		left: 50%;
		top: -17%;
		width: 62%;
		height: 44%;
		transform: translateX(-50%);
		border-radius: 46% 46% 34% 34% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 30% 32%, #fffdf8 0 18%, #ffe9cf 46%, #e8c9a6 100%);
		box-shadow:
			0 0.25rem 0 #c79c72,
			0 0.45rem 0.6rem rgba(20, 6, 4, 0.35);
	}

	.kb-toque::before {
		content: '';
		position: absolute;
		left: -16%;
		right: -16%;
		bottom: -12%;
		height: 36%;
		border-radius: 0.5rem 0.5rem 0.85rem 0.85rem;
		background: linear-gradient(180deg, #ffe9c8, #e2b789);
		box-shadow: 0 0.18rem 0 #b98a5c;
	}

	.kb-scarf {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: -6%;
		width: 50%;
		height: 26%;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #d94f3c, #a92f28);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		border-radius: 0.1rem 0.1rem 0.4rem 0.4rem;
		filter: drop-shadow(0 0.16rem 0.2rem rgba(20, 6, 4, 0.35));
	}

	.kb-scarf::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 16%;
		width: 0.85rem;
		height: 0.85rem;
		transform: translateX(-50%) rotate(45deg);
		border-radius: 0.15rem;
		background: #f5c85a;
		box-shadow: inset 0 0 0 2px rgba(120, 60, 10, 0.25);
	}

	.kb-card {
		position: relative;
		z-index: 2;
		width: 15rem;
		margin: 3.7rem auto 0;
		padding: 0.6rem 0.6rem 0.5rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fff8ea, #ffeccd);
		border: 2px solid #f3c98d;
		box-shadow:
			0 1rem 1.7rem rgba(20, 6, 4, 0.5),
			0 0 0 0.35rem rgba(255, 214, 150, 0.14);
		transform: rotate(1.4deg);
		isolation: isolate;
	}

	.kb-frame {
		position: relative;
		border-radius: 0.85rem;
		padding: 0.3rem;
		background: linear-gradient(145deg, #ffd98e 0%, #d99a3e 46%, #9b5f22 100%);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.55),
			inset 0 -0.12rem 0 rgba(60, 30, 8, 0.4),
			0 0.25rem 0.45rem rgba(30, 10, 5, 0.3);
	}

	.kb-picture {
		aspect-ratio: 1 / 1;
		border-radius: 0.55rem;
		overflow: hidden;
		background: #fff6e6;
		box-shadow: inset 0 0 0 2px rgba(90, 50, 20, 0.25);
	}

	.kb-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kb-corner {
		position: absolute;
		z-index: 4;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3c8, #e0a53a 55%, #8f5a22);
		box-shadow: 0 0.12rem 0.2rem rgba(30, 10, 5, 0.45);
	}

	.kb-corner-tl {
		top: 0.2rem;
		left: 0.2rem;
	}

	.kb-corner-tr {
		top: 0.2rem;
		right: 0.2rem;
	}

	.kb-corner-bl {
		bottom: 0.2rem;
		left: 0.2rem;
	}

	.kb-corner-br {
		bottom: 0.2rem;
		right: 0.2rem;
	}

	.kb-plaque {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		height: 0.82rem;
		padding-top: 0.36rem;
	}

	.kb-plaque i {
		display: block;
		width: 0.26rem;
		height: 0.26rem;
		border-radius: 50%;
		background: #d9a14c;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.5);
	}

	.kb-plaque i:nth-child(2) {
		background: rgb(245, 166, 35);
	}

	.kb-howto {
		background: rgba(48, 20, 16, 0.82);
		color: #ffe4b8;
		border: 1.5px dashed rgba(255, 200, 120, 0.6);
		box-shadow: 0 0.3rem 0.6rem rgba(20, 5, 5, 0.35);
	}

	.kb-cloches {
		gap: 0.85rem;
		padding: 0 0.85rem;
		margin-bottom: 1.2rem;
		align-items: end;
	}

	.kb-cloche {
		--lift: 0px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.22rem;
		min-height: 10.9rem;
		padding: 0.35rem 0.35rem 0.6rem;
		border-radius: 1.25rem;
		background: radial-gradient(
			ellipse 82% 72% at 50% 86%,
			rgba(255, 214, 140, 0.32),
			rgba(255, 200, 120, 0) 72%
		);
		box-shadow: inset 0 0 0 2px rgba(255, 200, 130, 0.14);
		transition:
			box-shadow 180ms ease,
			background-color 180ms ease;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.kb-station {
		position: relative;
		display: grid;
		place-items: end center;
		width: 6.8rem;
		height: 5.2rem;
		pointer-events: none;
	}

	.kb-glow {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 5.4rem;
		height: 2.4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 60%,
			rgba(255, 226, 150, 0.95),
			rgba(255, 190, 90, 0.4) 55%,
			transparent 74%
		);
		opacity: 0.25;
		transition: opacity 180ms ease;
		filter: blur(2px);
	}

	.kb-plate {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 6rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: linear-gradient(180deg, #fff4da, #e9c893 45%, #a06a34 100%);
		box-shadow:
			0 0.25rem 0 #5c3418,
			0 0.45rem 0.6rem rgba(20, 8, 4, 0.45),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.7);
	}

	.kb-dome {
		position: absolute;
		left: 50%;
		bottom: 0.5rem;
		width: 6.1rem;
		height: 4.15rem;
		margin-left: -3.05rem;
		border-radius: 50% 50% 0.65rem 0.65rem / 92% 92% 0.5rem 0.5rem;
		background: linear-gradient(180deg, #ffe7ad 0%, #f3b655 32%, #cb7e2c 68%, #8c4f1f 100%);
		box-shadow:
			inset 0 0.4rem 0.35rem rgba(255, 255, 255, 0.6),
			inset -0.45rem -0.3rem 0.55rem rgba(80, 35, 10, 0.4),
			0 0.3rem 0 #6e3d1c,
			0 0.6rem 0.8rem rgba(30, 10, 5, 0.4);
		transform: translateY(calc(-1 * var(--lift, 0px)));
		transition:
			transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 180ms ease;
		z-index: 2;
	}

	.kb-dome-highlight {
		position: absolute;
		display: block;
		top: 0.5rem;
		left: 1.15rem;
		width: 1.25rem;
		height: 2.3rem;
		border-radius: 50%;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0));
		transform: rotate(18deg);
		filter: blur(0.5px);
		pointer-events: none;
	}

	.kb-knob {
		position: absolute;
		display: block;
		top: -0.62rem;
		left: 50%;
		width: 1.25rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 42% 42%;
		background: radial-gradient(circle at 38% 30%, #fff6d4, #e8a53e 58%, #92551f);
		box-shadow: 0 0.16rem 0.25rem rgba(40, 15, 5, 0.45);
	}

	.kb-medal {
		position: absolute;
		left: 50%;
		top: 46%;
		display: grid;
		place-items: center;
		width: 2.7rem;
		height: 2.7rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #fffdf4, var(--place-soft) 70%);
		border: 2px solid #fff3cf;
		box-shadow:
			0 0.18rem 0 rgba(90, 50, 10, 0.35),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
		overflow: hidden;
		pointer-events: none;
	}

	.kb-medal .k-icon {
		transform: scale(0.62);
	}

	.kb-cloche:hover:not(:disabled) .kb-glow,
	.kb-cloche.lifting .kb-glow {
		opacity: 1;
	}

	.kb-cloche.good .kb-glow {
		opacity: 1;
	}

	.kb-cloche:hover:not(:disabled) .kb-dome {
		transform: translateY(calc(-1 * var(--lift, 0px) - 0.42rem));
	}

	.kb-cloche:hover:not(:disabled) .kb-ribbon {
		transform: translateY(-2px);
	}

	.kb-cloche.lifting .kb-ribbon {
		transform: translateY(-3px);
	}

	.kb-cloche.lifting .kb-dome {
		box-shadow:
			inset 0 0.4rem 0.35rem rgba(255, 255, 255, 0.6),
			inset -0.45rem -0.3rem 0.55rem rgba(80, 35, 10, 0.4),
			0 0 0 4px rgba(245, 166, 35, 0.6),
			0 0.3rem 0 #6e3d1c,
			0 0 1.3rem rgba(255, 200, 90, 0.8);
	}

	.kb-cloche.good {
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.7rem 1.4rem rgba(90, 40, 10, 0.4);
		background: radial-gradient(
			ellipse 82% 72% at 50% 86%,
			rgba(255, 226, 150, 0.55),
			rgba(255, 200, 120, 0) 72%
		);
		animation: k2-option-hop 540ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.kb-cloche.good .kb-dome {
		box-shadow:
			inset 0 0.4rem 0.35rem rgba(255, 255, 255, 0.6),
			inset -0.45rem -0.3rem 0.55rem rgba(80, 35, 10, 0.4),
			0 0 0 4px rgb(245, 166, 35),
			0 0.3rem 0 #6e3d1c,
			0 0 1.4rem rgba(255, 200, 90, 0.85);
		animation: kb-dome-cheer 620ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.kb-cloche.wrong {
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.7rem 1.4rem rgba(60, 10, 10, 0.4);
		background: radial-gradient(
			ellipse 82% 72% at 50% 86%,
			rgba(255, 140, 120, 0.35),
			rgba(255, 200, 120, 0) 72%
		);
		animation: k2-wobble 440ms ease;
	}

	.kb-cloche.wrong .kb-dome {
		animation: kb-dome-wobble 440ms ease;
	}

	.kb-ribbon {
		position: relative;
		z-index: 3;
		padding: 0.18rem 0.95rem 0.22rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #fff0bf 0%, #f3c25e 52%, #cf9233 100%);
		color: #4a2410;
		font-size: 1.04rem;
		border: 2px solid #fff3cf;
		box-shadow:
			0 0.24rem 0 #8f5a22,
			0 0.4rem 0.6rem rgba(20, 8, 4, 0.4),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.65);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
		transition: transform 180ms ease;
	}

	/* ── Variant C — Twilight storybook kitchen ───────────────────────────── */
	.kc-stage {
		background: linear-gradient(180deg, #171d3a 0%, #222a52 34%, #322f5e 60%, #2b2140 100%);
		border: 2px solid #2c2a4e;
		min-height: 38.5rem;
	}

	.kc-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		border-radius: inherit;
	}

	.kc-tiles {
		position: absolute;
		inset: 0 0 38% 0;
		background:
			radial-gradient(circle at 18% 26%, rgba(255, 230, 170, 0.55) 0 1.5px, transparent 2.5px),
			radial-gradient(circle at 64% 14%, rgba(255, 230, 170, 0.4) 0 1.2px, transparent 2.2px),
			radial-gradient(circle at 84% 44%, rgba(255, 230, 170, 0.35) 0 1.3px, transparent 2.3px),
			radial-gradient(circle at 38% 52%, rgba(255, 230, 170, 0.3) 0 1px, transparent 2px),
			repeating-linear-gradient(90deg, rgba(150, 160, 220, 0.16) 0 2px, transparent 2px 4.4rem),
			repeating-linear-gradient(0deg, rgba(150, 160, 220, 0.16) 0 2px, transparent 2px 2.2rem),
			radial-gradient(90% 80% at 80% 0%, rgba(120, 110, 200, 0.4), transparent 60%),
			linear-gradient(180deg, #1b2247 0%, #232a55 48%, #31305f 100%);
	}

	.kc-beam {
		position: absolute;
		z-index: 1;
		top: 8%;
		left: 10%;
		width: 30%;
		height: 66%;
		transform-origin: top left;
		transform: rotate(25deg) skewX(-14deg);
		background: linear-gradient(180deg, rgba(170, 200, 255, 0.4), rgba(150, 180, 255, 0) 78%);
		filter: blur(8px);
		animation: kc-beam-glow 8s ease-in-out infinite;
	}

	.kc-lower {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 38%;
		background: linear-gradient(180deg, #3c2c4a 0%, #3f2d46 16%, #33243a 55%, #1e1428 100%);
	}

	.kc-counter {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 17%;
		height: 17%;
		z-index: 1;
		background: linear-gradient(180deg, #7a5a66 0%, #5d4054 16%, #47303f 56%, #2c1c2c 100%);
		box-shadow:
			0 0.3rem 0 #1c1120,
			0 0.7rem 1rem rgba(5, 3, 12, 0.55),
			inset 0 0.16rem 0 rgba(255, 214, 170, 0.28);
	}

	.kc-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 17%;
		background:
			repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.3) 0 2px, transparent 2px 4.6rem),
			linear-gradient(180deg, #3a2938, #1e131f);
		box-shadow: inset 0 0.6rem 0.9rem rgba(5, 3, 12, 0.6);
	}

	.kc-rug {
		position: absolute;
		left: 50%;
		bottom: -10%;
		width: 56%;
		height: 30%;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-radial-gradient(
			ellipse at 50% 50%,
			#c98a4a 0 5px,
			#8a5a3a 5px 10px,
			#e0b16b 10px 15px,
			#6d4a6b 15px 20px
		);
		opacity: 0.75;
		box-shadow: inset 0 0 1rem rgba(10, 5, 20, 0.6);
	}

	.kc-window {
		position: absolute;
		z-index: 1;
		left: 4%;
		top: 10%;
		width: 23%;
		height: 39%;
		max-width: 13.5rem;
		min-width: 8.8rem;
		border: 0.45rem solid #f0dfbc;
		border-radius: 46% 46% 0.9rem 0.9rem / 34% 34% 0.9rem 0.9rem;
		overflow: hidden;
		background: linear-gradient(180deg, #0a1030 0%, #141d4a 38%, #27306b 70%, #464a8b 100%);
		box-shadow:
			0 0.6rem 1.1rem rgba(4, 5, 18, 0.55),
			inset 0 0 0 0.18rem rgba(110, 130, 210, 0.25),
			0 0 1.6rem rgba(150, 190, 255, 0.35);
	}

	.kc-window::before,
	.kc-window::after {
		content: '';
		position: absolute;
		z-index: 5;
		background: #f0dfbc;
		box-shadow: 0 0 0.22rem rgba(20, 20, 50, 0.6);
	}

	.kc-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.28rem;
		transform: translateX(-50%);
	}

	.kc-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.28rem;
		transform: translateY(-50%);
	}

	.kc-moon {
		position: absolute;
		z-index: 2;
		top: 14%;
		right: 16%;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 34%, #fffbe2, #ffe690 62%, #f5c85a 100%);
		box-shadow: 0 0 1.4rem rgba(255, 228, 150, 0.85);
		animation: kc-moon-glow 5s ease-in-out infinite;
	}

	.kc-moon::after {
		content: '';
		position: absolute;
		top: -18%;
		right: -26%;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		background: #10183f;
	}

	.kc-star {
		position: absolute;
		z-index: 1;
		display: block;
		min-width: 0.16rem;
		min-height: 0.16rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fffce8 0 40%, #ffe9a8 70%, rgba(255, 233, 168, 0) 100%);
		box-shadow: 0 0 0.4rem rgba(255, 238, 170, 0.9);
		animation: kc-star-twinkle 3.2s ease-in-out infinite;
	}

	.kc-hills {
		position: absolute;
		z-index: 2;
		left: -6%;
		right: -6%;
		bottom: 0;
		height: 30%;
		background:
			radial-gradient(ellipse 60% 100% at 26% 100%, #131a3d 0 70%, transparent 71%),
			radial-gradient(ellipse 66% 100% at 78% 100%, #0e1432 0 70%, transparent 71%);
	}

	.kc-sill {
		position: absolute;
		z-index: 4;
		left: -4%;
		right: -4%;
		bottom: 0;
		height: 0.7rem;
		border-radius: 0.3rem 0.3rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #f7e8c9, #c9a976 55%, #8f6f45);
		box-shadow: 0 0.25rem 0.4rem rgba(4, 5, 18, 0.5);
	}

	.kc-string {
		position: absolute;
		z-index: 3;
		top: -0.2rem;
		height: 2.7rem;
		border-bottom: 2px solid rgba(196, 188, 230, 0.55);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
		pointer-events: none;
	}

	.kc-string-1 {
		left: 4%;
		width: 54%;
	}

	.kc-string-2 {
		left: 50%;
		width: 56%;
		height: 3.1rem;
		top: -0.6rem;
		opacity: 0.85;
	}

	.kc-bulbs {
		position: absolute;
		z-index: 4;
		inset: 0;
		pointer-events: none;
	}

	.kc-bulb {
		position: absolute;
		display: block;
		width: 0.5rem;
		height: 0.72rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 40% 34%, #fffbe0, #ffd76e 56%, #e5a23a 100%);
		box-shadow:
			0 0 0.7rem rgba(255, 214, 110, 0.9),
			0 0 1.4rem rgba(255, 190, 80, 0.5);
		animation: kc-bulb-glow 2.8s ease-in-out infinite alternate;
	}

	.kc-bulb::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 0.28rem;
		height: 0.24rem;
		transform: translateX(-50%);
		border-radius: 0.1rem;
		background: #4b4668;
	}

	.kc-shelf {
		position: absolute;
		z-index: 2;
		top: 8.5%;
		right: 4%;
		width: 27%;
		height: 6.4rem;
	}

	.kc-shelf::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1rem;
		height: 0.48rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #8a6a7a, #5a3f55 55%, #35243a);
		box-shadow:
			0 0.3rem 0 #1e1428,
			0 0.55rem 0.7rem rgba(4, 4, 14, 0.55),
			inset 0 0.1rem 0 rgba(255, 216, 170, 0.3);
	}

	.kc-jar {
		position: absolute;
		bottom: 1.42rem;
		width: 2.1rem;
		border-radius: 0.45rem 0.45rem 0.55rem 0.55rem;
		border: 2px solid rgba(220, 226, 255, 0.45);
		background: linear-gradient(
			90deg,
			rgba(220, 230, 255, 0.35),
			rgba(220, 230, 255, 0.06) 45%,
			rgba(220, 230, 255, 0.22)
		);
		box-shadow:
			0 0 0.9rem var(--jar-glow, rgba(255, 210, 120, 0.55)),
			inset 0 -0.95rem 0 var(--fill, #f5a623);
		animation: kc-jar-glow 4s ease-in-out infinite alternate;
	}

	.kc-jar::before {
		content: '';
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.4rem;
		height: 0.42rem;
		border-radius: 0.2rem 0.2rem 0.08rem 0.08rem;
		background: linear-gradient(180deg, #c9a976, #7a5a45);
		box-shadow: 0 0.12rem 0.15rem rgba(5, 4, 14, 0.5);
	}

	.kc-jar::after {
		content: '';
		position: absolute;
		left: 0.25rem;
		top: 0.32rem;
		width: 0.3rem;
		bottom: 0.4rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0));
	}

	.kc-jar-1 {
		left: 4%;
		height: 2.9rem;
		--fill: #f5a623;
		--jar-glow: rgba(255, 200, 100, 0.65);
	}

	.kc-jar-2 {
		left: 31%;
		height: 2.4rem;
		--fill: #7fd6b0;
		--jar-glow: rgba(120, 230, 190, 0.55);
		animation-delay: -1.4s;
	}

	.kc-jar-3 {
		left: 58%;
		height: 3.1rem;
		--fill: #a98cf0;
		--jar-glow: rgba(170, 140, 255, 0.6);
		animation-delay: -2.6s;
	}

	.kc-basil {
		position: absolute;
		left: 76%;
		bottom: 1.42rem;
		width: 1.9rem;
		height: 2.2rem;
	}

	.kc-basil::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.3rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #b07a8a, #6d4658);
		box-shadow: 0 0.2rem 0.3rem rgba(4, 4, 14, 0.5);
	}

	.kc-basil i {
		position: absolute;
		display: block;
		width: 0.9rem;
		height: 0.6rem;
		border-radius: 50% 50% 50% 50% / 70% 70% 30% 30%;
		background: linear-gradient(180deg, #8fd6a0, #4f9a72);
		box-shadow: inset 0 -0.1rem 0 rgba(20, 60, 40, 0.3);
	}

	.kc-basil i:nth-child(1) {
		left: 0.1rem;
		top: 0.45rem;
		transform: rotate(-28deg);
	}

	.kc-basil i:nth-child(2) {
		right: 0.05rem;
		top: 0.35rem;
		transform: rotate(26deg);
	}

	.kc-basil i:nth-child(3) {
		left: 50%;
		top: 0.05rem;
		transform: translateX(-50%);
	}

	.kc-charm {
		position: absolute;
		right: 2%;
		top: 0.1rem;
		width: 1.1rem;
		height: 2.3rem;
		pointer-events: none;
		transform-origin: 50% 0;
		animation: kc-charm-sway 4.4s ease-in-out infinite alternate;
	}

	.kc-charm::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.5rem;
		transform: translateX(-50%);
		background: rgba(210, 200, 240, 0.55);
	}

	.kc-charm::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 0.8rem;
		height: 0.8rem;
		transform: translateX(-50%) rotate(45deg);
		border-radius: 0.16rem;
		background: linear-gradient(135deg, #fff3c4, #f5c85a);
		box-shadow: 0 0 0.6rem rgba(255, 220, 130, 0.8);
	}

	.kc-kettle {
		position: absolute;
		z-index: 2;
		left: 4.5%;
		bottom: 34%;
		width: 3.8rem;
		height: 3.1rem;
		border-radius: 46% 46% 48% 48%;
		background: radial-gradient(
			circle at 34% 28%,
			#fff0d8 0 8%,
			#d8a0a8 24%,
			#8a5a86 58%,
			#43305f 100%
		);
		box-shadow:
			inset -0.25rem -0.3rem 0.45rem rgba(5, 4, 20, 0.5),
			0 0.3rem 0.45rem rgba(4, 4, 14, 0.5),
			0 0 1rem rgba(255, 190, 120, 0.25);
	}

	.kc-kettle::before {
		content: '';
		position: absolute;
		left: 84%;
		top: 28%;
		width: 1.3rem;
		height: 0.62rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #c99ab0, #6b4a78);
		transform: rotate(16deg);
		transform-origin: left center;
	}

	.kc-kettle::after {
		content: '';
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 86%;
		height: 1.2rem;
		border: 0.3rem solid #7d5a8c;
		border-bottom: none;
		border-radius: 1rem 1rem 0 0;
	}

	.kc-flame {
		position: absolute;
		z-index: -1;
		left: -8%;
		bottom: -0.32rem;
		width: 116%;
		height: 0.55rem;
		border-radius: 999px;
		background: radial-gradient(
			ellipse at 50% 50%,
			#bfe3ff 0%,
			#6fb0ff 45%,
			rgba(90, 140, 255, 0) 76%
		);
		filter: blur(1px);
		box-shadow: 0 0 0.9rem rgba(110, 170, 255, 0.8);
		animation: kc-flame-pulse 2.2s ease-in-out infinite;
	}

	.kc-steam {
		position: absolute;
		z-index: 3;
		bottom: 86%;
		left: 98%;
		width: 0.62rem;
		height: 1.3rem;
		border-radius: 50%;
		background: linear-gradient(180deg, rgba(226, 232, 255, 0.85), rgba(226, 232, 255, 0));
		filter: blur(1.2px);
		opacity: 0;
		animation: kc-steam-rise 3.8s ease-out infinite;
	}

	.kc-steam-2 {
		left: 82%;
		animation-delay: 1.5s;
	}

	.kc-firefly {
		position: absolute;
		z-index: 3;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff8c8 0 35%, #ffd66e 70%, rgba(255, 214, 110, 0) 100%);
		box-shadow: 0 0 0.5rem rgba(255, 220, 120, 0.9);
		pointer-events: none;
		animation: kc-firefly-drift 9s ease-in-out infinite;
	}

	.kc-firefly-1 {
		left: 30%;
		bottom: 36%;
	}

	.kc-firefly-2 {
		left: 58%;
		bottom: 46%;
		animation-delay: -3.2s;
	}

	.kc-firefly-3 {
		left: 74%;
		bottom: 33%;
		animation-delay: -6s;
	}

	.kc-bunny {
		position: absolute;
		z-index: 2;
		right: 5%;
		top: 27%;
		width: 8.8rem;
		height: 8.8rem;
	}

	.kc-bunny > :global(svg) {
		filter: drop-shadow(0 0 0.9rem rgba(255, 210, 130, 0.35))
			drop-shadow(0 0.5rem 0.7rem rgba(4, 4, 16, 0.6));
	}

	.kc-glow {
		position: absolute;
		z-index: -1;
		left: 50%;
		top: 52%;
		width: 10.5rem;
		height: 10.5rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 206, 120, 0.4),
			rgba(255, 190, 100, 0.12) 46%,
			transparent 70%
		);
		animation: kc-bunny-glow 5.5s ease-in-out infinite;
	}

	.kc-toque {
		position: absolute;
		z-index: 2;
		left: 50%;
		top: -17%;
		width: 62%;
		height: 44%;
		transform: translateX(-50%);
		border-radius: 46% 46% 34% 34% / 62% 62% 38% 38%;
		background: radial-gradient(circle at 30% 32%, #fffdf8 0 18%, #efe8ff 44%, #c9c0ea 100%);
		box-shadow:
			0 0.25rem 0 #9a90c4,
			0 0.45rem 0.7rem rgba(4, 4, 16, 0.5),
			0 0 0.9rem rgba(180, 190, 255, 0.3);
	}

	.kc-toque::before {
		content: '';
		position: absolute;
		left: -16%;
		right: -16%;
		bottom: -12%;
		height: 36%;
		border-radius: 0.5rem 0.5rem 0.85rem 0.85rem;
		background: linear-gradient(180deg, #f3eeff, #c4bae6);
		box-shadow: 0 0.18rem 0 #948ac0;
	}

	.kc-scarf {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: -6%;
		width: 52%;
		height: 27%;
		transform: translateX(-50%);
		background:
			repeating-linear-gradient(90deg, rgba(140, 84, 30, 0.35) 0 6px, transparent 6px 13px),
			linear-gradient(180deg, #ffd27a, #e09a3a);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		filter: drop-shadow(0 0.16rem 0.22rem rgba(4, 4, 16, 0.45));
	}

	.kc-card {
		position: relative;
		z-index: 2;
		width: 15.4rem;
		margin: 4.8rem auto 0;
		padding: 0.58rem 0.58rem 0.55rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #fffaea 0%, #fff1d4 100%);
		border: 2px solid #f3d79a;
		box-shadow:
			0 0 2.4rem rgba(255, 196, 100, 0.35),
			0 1.1rem 1.9rem rgba(4, 4, 18, 0.6),
			0 0 0 0.32rem rgba(255, 232, 180, 0.12);
		transform: rotate(-1.2deg);
		isolation: isolate;
	}

	.kc-frame {
		position: relative;
		border-radius: 0.85rem;
		padding: 0.28rem;
		background: linear-gradient(145deg, #ffe19a 0%, #d9a14c 46%, #8a5a2a 100%);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5),
			inset 0 -0.12rem 0 rgba(50, 25, 8, 0.4),
			0 0.25rem 0.45rem rgba(5, 4, 14, 0.35);
	}

	.kc-picture {
		aspect-ratio: 1 / 1;
		border-radius: 0.55rem;
		overflow: hidden;
		background: #fff8e8;
		box-shadow: inset 0 0 0 2px rgba(100, 60, 25, 0.22);
	}

	.kc-picture :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.kc-tape {
		position: absolute;
		z-index: 4;
		width: 3rem;
		height: 0.9rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(169, 140, 255, 0.75) 0 8px,
			rgba(255, 226, 160, 0.75) 8px 16px
		);
		opacity: 0.9;
		box-shadow: 0 0.15rem 0.25rem rgba(5, 4, 14, 0.4);
	}

	.kc-tape-a {
		top: -0.45rem;
		left: -0.7rem;
		transform: rotate(-34deg);
	}

	.kc-tape-b {
		right: -0.7rem;
		top: -0.4rem;
		transform: rotate(32deg);
	}

	.kc-slot {
		position: relative;
		margin-top: 0.42rem;
		height: 2.5rem;
		border-radius: 0.75rem;
		border: 2px dashed #d3a25a;
		background: radial-gradient(
			circle at 50% 50%,
			rgba(255, 220, 140, 0.35),
			rgba(255, 241, 210, 0.65)
		);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		color: #8a642a;
		font-weight: 800;
		font-size: 0.72rem;
		letter-spacing: 0.02em;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
		overflow: hidden;
	}

	.kc-slot-spark {
		flex: none;
		display: block;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fff6cf, #f5a623 70%);
		box-shadow: 0 0 0.45rem rgba(245, 166, 35, 0.7);
		animation: kc-star-twinkle 2.6s ease-in-out infinite;
	}

	.kc-slot-label {
		white-space: nowrap;
	}

	.kc-slot.hot {
		transform: scale(1.04);
		border-color: rgb(245, 166, 35);
		background: radial-gradient(
			circle at 50% 50%,
			rgba(255, 228, 150, 0.9),
			rgba(255, 205, 110, 0.55)
		);
		color: #6b4310;
		box-shadow:
			0 0 0 4px rgba(245, 166, 35, 0.3),
			0 0 1.2rem rgba(255, 190, 80, 0.75),
			inset 0 0 0 2px rgba(255, 255, 255, 0.5);
	}

	.kc-howto {
		background: rgba(22, 20, 48, 0.82);
		color: #ffe9bd;
		border: 1.5px dashed rgba(255, 214, 140, 0.55);
		box-shadow: 0 0.3rem 0.7rem rgba(5, 5, 20, 0.45);
	}

	.kc-lanterns {
		gap: 0.85rem;
		padding: 0 0.85rem;
		margin-bottom: 1.2rem;
		align-items: end;
	}

	.kc-lantern {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 0.22rem;
		min-height: 10.6rem;
		padding: 0.35rem 0.35rem 0.6rem;
		border-radius: 1.25rem;
		background: radial-gradient(
			ellipse 80% 66% at 50% 82%,
			rgba(255, 205, 110, 0.16),
			rgba(255, 205, 110, 0) 72%
		);
		box-shadow: inset 0 0 0 2px rgba(255, 224, 170, 0.1);
		transition:
			box-shadow 180ms ease,
			opacity 160ms ease,
			transform 160ms ease;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.kc-lamp {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 6.2rem;
		pointer-events: none;
		transition: transform 180ms ease;
	}

	.kc-lamp-body {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 0.5rem;
		bottom: 0.55rem;
		border-radius: 1.7rem 1.7rem 1.15rem 1.15rem;
		border: 2px solid rgba(255, 244, 214, 0.72);
		background: linear-gradient(
			180deg,
			rgba(255, 255, 255, 0.3),
			rgba(255, 255, 255, 0.05) 42%,
			rgba(255, 255, 255, 0.14)
		);
		box-shadow:
			inset 0 0 1rem rgba(255, 240, 200, 0.3),
			0 0 1.6rem var(--glow),
			0 0.35rem 0.6rem rgba(4, 4, 14, 0.55);
	}

	.kc-lamp-glow {
		position: absolute;
		left: 50%;
		top: 52%;
		width: 4.2rem;
		height: 4.2rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, var(--glow-core) 0%, var(--glow) 42%, transparent 72%);
		filter: blur(3px);
		animation: kc-lantern-flicker 2.6s ease-in-out infinite alternate;
	}

	.kc-lamp-top {
		position: absolute;
		z-index: 3;
		left: 50%;
		top: 0.12rem;
		width: 2.5rem;
		height: 0.62rem;
		transform: translateX(-50%);
		border-radius: 0.34rem 0.34rem 0.14rem 0.14rem;
		background: linear-gradient(180deg, #efc17a, #a66a2c 70%, #6d421d);
		box-shadow: 0 0.14rem 0.22rem rgba(4, 4, 14, 0.5);
	}

	.kc-lamp-top::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 1.25rem;
		height: 0.8rem;
		transform: translateX(-50%);
		border: 2px solid #d9a45a;
		border-bottom: none;
		border-radius: 0.65rem 0.65rem 0 0;
	}

	.kc-lamp-base {
		position: absolute;
		z-index: 3;
		left: 50%;
		bottom: 0.1rem;
		width: 2.8rem;
		height: 0.56rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #e2b168, #865224 65%, #5c3618);
		box-shadow: 0 0.2rem 0.3rem rgba(4, 4, 14, 0.55);
	}

	.kc-lamp-icon {
		position: relative;
		z-index: 2;
		display: grid;
		place-items: center;
		filter: drop-shadow(0 0.15rem 0.22rem rgba(4, 4, 14, 0.5));
	}

	.kc-plate {
		position: relative;
		z-index: 3;
		padding: 0.16rem 0.9rem 0.2rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #fff0bf 0%, #eec25e 52%, #c68a30 100%);
		color: #3c2410;
		font-size: 1.02rem;
		border: 2px solid #fff3cf;
		box-shadow:
			0 0.22rem 0 #7c4b20,
			0 0.4rem 0.6rem rgba(4, 4, 14, 0.5),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.6);
		transition: transform 180ms ease;
	}

	.kc-lantern:hover:not(:disabled) {
		box-shadow:
			inset 0 0 0 2px rgba(255, 224, 170, 0.3),
			0 0 0 3px rgba(245, 166, 35, 0.28);
	}

	.kc-lantern:hover:not(:disabled) .kc-lamp {
		transform: translateY(-6px) scale(1.04);
	}

	.kc-lantern:hover:not(:disabled) .kc-plate {
		transform: translateY(-2px);
	}

	.kc-lantern.dragging {
		opacity: 0.45;
		transform: scale(0.96);
	}

	.kc-lantern.good {
		box-shadow:
			0 0 0 4px rgb(245, 166, 35),
			0 0.7rem 1.4rem rgba(60, 40, 10, 0.4);
		background: radial-gradient(
			ellipse 80% 66% at 50% 82%,
			rgba(255, 226, 150, 0.5),
			rgba(255, 205, 110, 0) 72%
		);
		animation: k2-option-hop 540ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}

	.kc-lantern.good .kc-lamp-glow {
		animation: kc-lantern-flare 620ms ease-out;
	}

	.kc-lantern.wrong {
		box-shadow:
			0 0 0 4px rgb(228, 87, 79),
			0 0.7rem 1.4rem rgba(50, 10, 10, 0.45);
		background: radial-gradient(
			ellipse 80% 66% at 50% 82%,
			rgba(255, 130, 110, 0.32),
			rgba(255, 205, 110, 0) 72%
		);
		animation: k2-wobble 440ms ease;
	}

	.kc-lantern.wrong .kc-lamp-glow {
		animation: kc-flicker-out 440ms ease;
	}

	/* ── Drag ghosts ──────────────────────────────────────────────────────── */
	.k2-ghost {
		position: fixed;
		z-index: 90;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		transform: translate(-50%, -118%);
		pointer-events: none;
		will-change: left, top;
	}

	.ka-ghost {
		transform: translate(-50%, -128%) rotate(-5deg);
	}

	.ka-ghost-inner {
		display: block;
		width: 5rem;
		height: 5rem;
		padding: 0.28rem;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 3px solid rgb(245, 166, 35);
		box-shadow:
			0 0.9rem 1.4rem rgba(70, 40, 10, 0.4),
			0 0 0 0.3rem rgba(245, 166, 35, 0.3),
			0 0 0 0.55rem #fffdf7;
		animation: k2-ghost-bob 700ms ease-in-out infinite alternate;
	}

	.ka-ghost-inner :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.6rem;
	}

	.k2-ghost-tag {
		display: inline-block;
		padding: 0.14rem 0.62rem 0.18rem;
		border-radius: 999px;
		background: rgb(245, 166, 35);
		color: #fff;
		font-size: 0.78rem;
		font-weight: 900;
		line-height: 1.15;
		box-shadow:
			0 0.16rem 0 #c98214,
			0 0 0 2px #fff;
		white-space: nowrap;
	}

	.kc-ghost {
		transform: translate(-50%, -124%) rotate(4deg);
	}

	.kc-ghost-lamp {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.9rem;
		border-radius: 1.4rem 1.4rem 1rem 1rem;
		border: 2px solid rgba(255, 244, 214, 0.8);
		background: linear-gradient(180deg, rgba(40, 40, 80, 0.92), rgba(30, 28, 60, 0.92));
		box-shadow:
			0 0 0 3px rgb(245, 166, 35),
			0 0 1.4rem var(--glow, rgba(255, 200, 100, 0.7)),
			0 0.8rem 1.3rem rgba(4, 4, 14, 0.5);
	}

	.kc-ghost-lamp .k-icon {
		position: relative;
		z-index: 1;
		transform: scale(0.86);
	}

	.kc-ghost-body {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: radial-gradient(circle at 50% 46%, rgba(255, 255, 255, 0.28), transparent 68%);
	}

	.kc-ghost[data-hot='true'] .kc-ghost-lamp {
		box-shadow:
			0 0 0 3px rgb(245, 166, 35),
			0 0 0 7px rgba(245, 166, 35, 0.35),
			0 0 1.8rem rgba(255, 200, 90, 0.95),
			0 0.8rem 1.3rem rgba(4, 4, 14, 0.5);
	}

	/* ── DEV switcher ─────────────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.7rem;
		transform: translateX(-50%);
		z-index: 80;
		display: flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.32rem 0.42rem;
		border-radius: 999px;
		background: rgba(38, 30, 27, 0.94);
		color: #fff7e8;
		border: 1px solid rgba(255, 220, 170, 0.25);
		box-shadow:
			0 0.6rem 1.4rem rgba(20, 10, 5, 0.38),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		backdrop-filter: blur(6px);
		max-width: calc(100vw - 1rem);
	}

	.proto-switcher-arrow,
	.proto-switcher-tab {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		min-width: 2.75rem;
		min-height: 2.75rem;
		border-radius: 999px;
		border: none;
		background: rgba(255, 255, 255, 0.08);
		color: #fff7e8;
		font: inherit;
		font-weight: 800;
		font-size: 1rem;
		cursor: pointer;
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-tab:hover {
		background: rgba(255, 255, 255, 0.2);
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #3a2410;
		box-shadow: 0 0.15rem 0 #b97112;
	}

	.proto-switcher-label {
		padding: 0 0.45rem;
		font-size: 0.8rem;
		white-space: nowrap;
		max-width: 16rem;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-tabs {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}

	.proto-switcher-label strong {
		display: inline-block;
		margin-right: 0.25rem;
		color: #ffc35c;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes k2-option-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) scale(1.06);
		}
		65% {
			transform: translateY(0.08rem) scale(0.99);
		}
		100% {
			transform: translateY(0) scale(1);
		}
	}

	@keyframes k2-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-2.2deg);
		}
		40% {
			transform: translateX(0.35rem) rotate(2.2deg);
		}
		60% {
			transform: translateX(-0.25rem) rotate(-1.4deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(1deg);
		}
	}

	@keyframes k2-arrow-pop {
		0% {
			transform: scale(0) rotate(-25deg);
		}
		100% {
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes k2-label-pop {
		0% {
			transform: translateX(-50%) translateY(8px) scale(0.6);
			opacity: 0;
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes k2-spark-fly {
		0% {
			opacity: 1;
			transform: translate(0, 0) scale(0.4) rotate(0deg);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1.05) rotate(var(--rot));
		}
	}

	@keyframes k2-bunny-hop {
		0% {
			transform: translateY(0) rotate(0);
		}
		30% {
			transform: translateY(-1.1rem) rotate(-4deg) scale(1.04);
		}
		55% {
			transform: translateY(0.12rem) rotate(2deg) scale(0.98);
		}
		75% {
			transform: translateY(-0.35rem) rotate(-1deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	@keyframes k2-done-pop {
		0% {
			transform: scale(0.72);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes k2-star-pop {
		0% {
			transform: scale(0) rotate(-30deg);
			opacity: 0;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	@keyframes k2-ghost-bob {
		0% {
			transform: translateY(0) rotate(-3deg);
		}
		100% {
			transform: translateY(-0.3rem) rotate(3deg);
		}
	}

	@keyframes k2-steam-wisp {
		0% {
			transform: translateX(-50%) translateY(0.2rem) scale(0.8) rotate(-8deg);
			opacity: 0.2;
		}
		60% {
			opacity: 0.9;
		}
		100% {
			transform: translateX(-50%) translateY(-0.5rem) scale(1.1) rotate(6deg);
			opacity: 0;
		}
	}

	@keyframes ka-beam-breathe {
		0%,
		100% {
			opacity: 0.55;
		}
		50% {
			opacity: 0.9;
		}
	}

	@keyframes ka-sun-glow {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 230, 128, 0.28),
				0 0 1.6rem rgba(255, 204, 70, 0.8);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 0.65rem rgba(255, 230, 128, 0.35),
				0 0 2.2rem rgba(255, 204, 70, 1);
		}
	}

	@keyframes ka-cloud-drift {
		0% {
			transform: translateX(-0.4rem);
		}
		100% {
			transform: translateX(0.6rem);
		}
	}

	@keyframes ka-pan-sway {
		0% {
			transform: rotate(-3deg);
		}
		100% {
			transform: rotate(3deg);
		}
	}

	@keyframes ka-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.7) rotate(-6deg);
		}
		30% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.5rem) scale(1.25) rotate(10deg);
		}
	}

	@keyframes ka-dish-wiggle {
		0%,
		100% {
			transform: rotate(-4deg) translateY(0);
		}
		50% {
			transform: rotate(4deg) translateY(-0.14rem);
		}
	}

	@keyframes kb-beam-glow {
		0%,
		100% {
			opacity: 0.5;
		}
		50% {
			opacity: 0.85;
		}
	}

	@keyframes kb-sun-set {
		0%,
		100% {
			transform: translateX(-50%) scale(1);
		}
		50% {
			transform: translateX(-50%) scale(1.05);
		}
	}

	@keyframes kb-cloud-drift {
		0% {
			transform: translateX(-0.5rem);
		}
		100% {
			transform: translateX(0.6rem);
		}
	}

	@keyframes kb-bird-glide {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		50% {
			transform: translate(1.4rem, -0.35rem) scale(1.06);
		}
	}

	@keyframes kb-lamp-sway {
		0% {
			transform: rotate(-2deg);
		}
		100% {
			transform: rotate(2deg);
		}
	}

	@keyframes kb-bulb-glow {
		0% {
			opacity: 0.8;
			transform: translateX(-50%) scale(0.96);
		}
		100% {
			opacity: 1;
			transform: translateX(-50%) scale(1.06);
		}
	}

	@keyframes kb-pan-sway {
		0% {
			transform: rotate(-3.5deg);
		}
		100% {
			transform: rotate(3.5deg);
		}
	}

	@keyframes kb-flame-flicker {
		0% {
			transform: translateX(-50%) scale(1, 1) rotate(-2deg);
		}
		100% {
			transform: translateX(-50%) scale(0.92, 1.12) rotate(3deg);
		}
	}

	@keyframes kb-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.25rem) scale(0.7);
		}
		30% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.3rem) scale(1.25) rotate(8deg);
		}
	}

	@keyframes kb-dome-cheer {
		0% {
			transform: translateY(0) rotate(0);
		}
		35% {
			transform: translateY(-0.85rem) rotate(-5deg) scale(1.04);
		}
		65% {
			transform: translateY(-0.45rem) rotate(3deg);
		}
		100% {
			transform: translateY(0) rotate(0);
		}
	}

	@keyframes kb-dome-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		25% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		50% {
			transform: translateX(0.28rem) rotate(4deg);
		}
		75% {
			transform: translateX(-0.16rem) rotate(-2deg);
		}
	}

	@keyframes kc-beam-glow {
		0%,
		100% {
			opacity: 0.5;
		}
		50% {
			opacity: 0.9;
		}
	}

	@keyframes kc-moon-glow {
		0%,
		100% {
			box-shadow: 0 0 1.2rem rgba(255, 228, 150, 0.7);
		}
		50% {
			box-shadow:
				0 0 1.6rem rgba(255, 228, 150, 0.95),
				0 0 0 0.3rem rgba(255, 228, 150, 0.12);
		}
	}

	@keyframes kc-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.7);
		}
		50% {
			opacity: 1;
			transform: scale(1.15);
		}
	}

	@keyframes kc-bulb-glow {
		0% {
			opacity: 0.75;
			filter: brightness(0.92);
		}
		100% {
			opacity: 1;
			filter: brightness(1.12);
		}
	}

	@keyframes kc-jar-glow {
		0% {
			filter: brightness(0.94);
		}
		100% {
			filter: brightness(1.1);
		}
	}

	@keyframes kc-charm-sway {
		0% {
			transform: rotate(-6deg);
		}
		100% {
			transform: rotate(6deg);
		}
	}

	@keyframes kc-flame-pulse {
		0%,
		100% {
			opacity: 0.75;
			transform: scaleX(0.95);
		}
		50% {
			opacity: 1;
			transform: scaleX(1.05);
		}
	}

	@keyframes kc-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.25rem) scale(0.7);
		}
		30% {
			opacity: 0.75;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.3rem) scale(1.25) rotate(-8deg);
		}
	}

	@keyframes kc-firefly-drift {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.4;
		}
		30% {
			transform: translate(1.1rem, -0.9rem);
			opacity: 1;
		}
		65% {
			transform: translate(-0.6rem, -1.6rem);
			opacity: 0.75;
		}
	}

	@keyframes kc-bunny-glow {
		0%,
		100% {
			opacity: 0.75;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes kc-lantern-flicker {
		0% {
			opacity: 0.78;
			transform: translate(-50%, -50%) scale(0.96);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1.06);
		}
	}

	@keyframes kc-lantern-flare {
		0% {
			opacity: 0.9;
			transform: translate(-50%, -50%) scale(1);
		}
		45% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1.5);
		}
		100% {
			opacity: 0.9;
			transform: translate(-50%, -50%) scale(1.1);
		}
	}

	@keyframes kc-flicker-out {
		0% {
			opacity: 0.9;
		}
		35% {
			opacity: 0.25;
		}
		65% {
			opacity: 0.7;
		}
		100% {
			opacity: 0.5;
		}
	}

	/* ── Mobile 390×844 ───────────────────────────────────────────────────── */
	@media (max-width: 720px) {
		.k2-page {
			padding: 0.4rem 0.55rem 0.4rem;
		}

		.proto-shell {
			padding-bottom: 5rem;
		}

		.proto-banner {
			padding: 0.85rem 0.9rem 0.9rem;
		}

		.proto-banner h1 {
			font-size: 1.32rem;
		}

		.proto-intro {
			font-size: 0.82rem;
		}

		.proto-fact {
			font-size: 0.68rem;
			padding: 0.16rem 0.5rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			min-height: 3.1rem;
			padding: 0.55rem 0.65rem;
		}

		.proto-work {
			grid-template-columns: 1fr;
			gap: 0.75rem;
		}

		.proto-state {
			position: static;
		}

		.proto-play-card {
			padding: 0.75rem 0.6rem 0.7rem;
			border-radius: 1.25rem;
		}

		.proto-title {
			font-size: 1.35rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.k2-prompt {
			font-size: 1.32rem;
		}

		.k2-hint {
			font-size: 0.8rem;
		}

		.k2-helper {
			font-size: 0.78rem;
			padding: 0.28rem 0.55rem;
		}

		.k2-feedback {
			font-size: 1.1rem;
			min-height: 1.6rem;
		}

		.k2-stage {
			min-height: 33rem;
		}

		.k2-howto {
			top: 0.38rem;
			max-width: 94%;
			padding: 0.16rem 0.5rem 0.18rem;
			font-size: 0.6rem;
		}

		.k-icon {
			width: 2.5rem;
			height: 2.2rem;
		}

		.k2-arrow {
			top: -0.5rem;
			right: -0.35rem;
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.82rem;
		}

		.k2-label {
			bottom: -0.72rem;
			padding: 0.14rem 0.5rem 0.18rem;
			font-size: 0.7rem;
		}

		.k2-spark {
			width: 0.4rem;
			height: 0.4rem;
			margin: -0.2rem 0 0 -0.2rem;
		}

		.cue-grid {
			grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.2rem;
			padding: 0.26rem 0.3rem;
		}

		.proto-switcher-label {
			display: none;
		}

		.proto-switcher-arrow,
		.proto-switcher-tab {
			width: 2.75rem;
			height: 2.75rem;
		}

		/* A mobile */
		.ka-window {
			left: 3%;
			top: 5%;
			width: 37%;
			height: 23%;
			min-width: 0;
			max-width: none;
			border-width: 0.34rem;
		}

		.ka-window::before {
			width: 0.2rem;
		}

		.ka-window::after {
			height: 0.2rem;
		}

		.ka-sun {
			width: 1.9rem;
			height: 1.9rem;
		}

		.ka-cloud {
			height: 0.6rem;
		}

		.ka-cloud-1 {
			width: 1.9rem;
		}

		.ka-cloud-2 {
			width: 1.4rem;
		}

		.ka-valance {
			left: 1.2%;
			top: 3.4%;
			width: 41%;
			height: 1.2rem;
			border-radius: 0 0 1.1rem 1.1rem;
		}

		.ka-drape {
			width: 0.62rem;
		}

		.ka-sill {
			height: 0.5rem;
		}

		.ka-daisy {
			width: 0.4rem;
			height: 0.4rem;
			bottom: 0.42rem;
		}

		.ka-daisy-1 {
			left: 26%;
		}

		.ka-daisy-2 {
			left: 48%;
			bottom: 0.34rem;
		}

		.ka-daisy-3 {
			left: 70%;
		}

		.ka-rail {
			left: 42%;
			top: 8%;
			width: 22%;
			height: 0.3rem;
		}

		.ka-pans {
			left: 42%;
			top: 8%;
			width: 22%;
			height: 3.4rem;
		}

		.ka-pan {
			width: 1.6rem;
			height: 1.6rem;
		}

		.ka-pan::before {
			height: 0.8rem;
			width: 0.2rem;
		}

		.ka-pan-1 {
			width: 1.8rem;
			height: 1.8rem;
		}

		.ka-pan-2 {
			width: 1.5rem;
			height: 1.5rem;
		}

		.ka-pan-3 {
			width: 1.2rem;
			height: 1.2rem;
		}

		.ka-shelf {
			right: 3%;
			top: 5.4%;
			width: 38%;
			height: 4.3rem;
		}

		.ka-shelf::before {
			bottom: 0.72rem;
			height: 0.4rem;
		}

		.ka-jar {
			bottom: 1.08rem;
			width: 1.35rem;
			border-width: 1.5px;
			box-shadow:
				0 0.18rem 0.25rem rgba(90, 55, 25, 0.25),
				inset 0 -0.6rem 0 var(--fill, #f5a623);
		}

		.ka-jar::before {
			top: -0.3rem;
			height: 0.32rem;
		}

		.ka-jar::after {
			left: 0.15rem;
			right: 0.15rem;
			top: 0.22rem;
			height: 0.2rem;
		}

		.ka-jar-1 {
			left: 2%;
			height: 1.85rem;
		}

		.ka-jar-2 {
			left: 27%;
			height: 1.5rem;
		}

		.ka-jar-3 {
			left: 51%;
			height: 2.05rem;
		}

		.ka-jar-4 {
			left: 75%;
			width: 1.25rem;
			height: 1.65rem;
		}

		.ka-herb {
			display: none;
		}

		.ka-kettle {
			left: 3%;
			bottom: 31%;
			width: 2.7rem;
			height: 2.2rem;
		}

		.ka-kettle::before {
			width: 0.9rem;
			height: 0.45rem;
		}

		.ka-kettle::after {
			height: 1rem;
			border-width: 0.24rem;
		}

		.ka-steam {
			width: 0.45rem;
			height: 0.9rem;
		}

		.ka-bunny {
			right: 3%;
			top: 24%;
			width: 5.1rem;
			height: 5.1rem;
		}

		.ka-card {
			width: 9.6rem;
			margin: 3.45rem auto 0;
			padding: 0.4rem 0.4rem 0.32rem;
			border-radius: 0.85rem;
		}

		.ka-frame {
			padding: 0.2rem;
			border-radius: 0.62rem;
		}

		.ka-picture {
			border-radius: 0.42rem;
		}

		.ka-tape {
			width: 2.1rem;
			height: 0.66rem;
		}

		.ka-tape-a {
			top: -0.35rem;
			left: -0.5rem;
		}

		.ka-tape-b {
			right: -0.5rem;
			bottom: -0.3rem;
		}

		.ka-doodle {
			height: 0.6rem;
			padding-top: 0.22rem;
		}

		.ka-doodle i {
			height: 0.18rem;
		}

		.ka-doodle i:nth-child(1) {
			width: 1.5rem;
		}

		.ka-doodle i:nth-child(2) {
			width: 0.6rem;
		}

		.ka-doodle i:nth-child(3) {
			width: 1rem;
		}

		.ka-dish {
			left: -1.05rem;
			bottom: -1rem;
			width: 2.7rem;
			height: 2.7rem;
			border-width: 2.5px;
			box-shadow:
				0 0.2rem 0 #c98214,
				0 0.4rem 0.6rem rgba(90, 55, 20, 0.32),
				0 0 0 0.18rem #fffdf7;
		}

		.ka-dish-thumb {
			inset: 0.3rem;
		}

		.ka-dish-grip {
			width: 0.95rem;
			height: 0.95rem;
			right: -0.3rem;
			top: -0.3rem;
			font-size: 0.55rem;
		}

		.ka-mats {
			gap: 0.42rem;
			padding: 0 0.42rem;
			margin-bottom: 0.9rem;
		}

		.ka-mat {
			gap: 0.2rem;
			min-height: 6.5rem;
			padding: 0.42rem 0.2rem 0.36rem;
			border-radius: 0.95rem;
			border-width: 1.5px;
			box-shadow:
				0 0.3rem 0 #d7b481,
				0 0.6rem 0.8rem rgba(110, 75, 35, 0.22),
				inset 0 0 0 2px #fffdf8;
		}

		.ka-mat::before {
			inset: 0.24rem;
			border-radius: 0.68rem;
			border-width: 1.5px;
		}

		.ka-mat .k2-word {
			font-size: 0.86rem;
			padding: 0.08rem 0.5rem 0.12rem;
			border-width: 1.5px;
		}

		/* B mobile */
		.kb-window {
			left: 3.5%;
			top: 5.5%;
			width: 36%;
			height: 23%;
			min-width: 0;
			max-width: none;
			border-width: 0.34rem;
		}

		.kb-window::before {
			width: 0.2rem;
		}

		.kb-window::after {
			height: 0.2rem;
		}

		.kb-sun {
			width: 3rem;
			height: 3rem;
		}

		.kb-cloud-band {
			height: 0.34rem;
		}

		.kb-cloud-1 {
			width: 2rem;
		}

		.kb-cloud-2 {
			width: 1.5rem;
		}

		.kb-cypress {
			width: 0.45rem;
		}

		.kb-cypress-1 {
			height: 1.9rem;
		}

		.kb-cypress-2 {
			height: 1.35rem;
		}

		.kb-bird {
			width: 0.46rem;
			height: 0.24rem;
		}

		.kb-bird::after {
			width: 0.4rem;
			height: 0.22rem;
		}

		.kb-lamp {
			display: none;
		}

		.kb-shelf {
			right: 3.5%;
			top: 5.8%;
			width: 36%;
			height: 4.2rem;
		}

		.kb-shelf::before {
			bottom: 0.7rem;
			height: 0.36rem;
		}

		.kb-bottle {
			bottom: 1.02rem;
			width: 0.95rem;
			border-width: 1.5px;
			box-shadow:
				0 0.18rem 0.25rem rgba(15, 6, 4, 0.4),
				inset 0 -0.55rem 0 var(--fill, #3f6b3a);
		}

		.kb-bottle::before {
			width: 0.3rem;
			height: 0.45rem;
		}

		.kb-bottle-1 {
			left: 4%;
			height: 1.85rem;
		}

		.kb-bottle-2 {
			left: 28%;
			height: 1.5rem;
			width: 1.05rem;
		}

		.kb-bottle-3 {
			left: 54%;
			height: 1.75rem;
		}

		.kb-garlic {
			bottom: 1.02rem;
			width: 1.4rem;
			height: 2.3rem;
		}

		.kb-garlic::before {
			height: 0.9rem;
		}

		.kb-garlic i {
			width: 0.68rem;
			height: 0.62rem;
		}

		.kb-garlic i:nth-child(1) {
			left: 0.1rem;
			top: 0.7rem;
		}

		.kb-garlic i:nth-child(2) {
			right: 0.02rem;
			top: 0.86rem;
		}

		.kb-garlic i:nth-child(3) {
			left: 0.36rem;
			top: 1.24rem;
		}

		.kb-rail {
			left: 41%;
			right: auto;
			top: 8%;
			width: 19%;
			height: 0.26rem;
		}

		.kb-pans {
			left: 41%;
			right: auto;
			top: 8%;
			width: 19%;
			height: 3rem;
		}

		.kb-pan {
			width: 1.5rem;
			height: 1.5rem;
		}

		.kb-pan::before {
			height: 0.8rem;
			width: 0.18rem;
		}

		.kb-pan-1 {
			width: 1.75rem;
			height: 1.75rem;
		}

		.kb-pan-2 {
			width: 1.4rem;
			height: 1.4rem;
		}

		.kb-candle {
			left: 3%;
			bottom: 30%;
			width: 1.6rem;
			height: 2.4rem;
		}

		.kb-candle::before {
			width: 1rem;
			height: 1.5rem;
		}

		.kb-candle-glow {
			width: 3.4rem;
			height: 3.4rem;
			bottom: 1rem;
		}

		.kb-flame {
			width: 0.45rem;
			height: 0.78rem;
			bottom: 1.68rem;
		}

		.kb-kettle {
			left: 10%;
			bottom: 30%;
			width: 2.2rem;
			height: 1.8rem;
		}

		.kb-kettle::before {
			width: 0.85rem;
			height: 0.42rem;
		}

		.kb-kettle::after {
			height: 0.8rem;
			border-width: 0.22rem;
		}

		.kb-steam {
			width: 0.42rem;
			height: 0.9rem;
		}

		.kb-bunny {
			right: 3%;
			top: 27%;
			width: 5rem;
			height: 5rem;
		}

		.kb-card {
			width: 9.4rem;
			margin: 3.45rem auto 0;
			padding: 0.4rem 0.4rem 0.32rem;
			border-radius: 0.85rem;
		}

		.kb-frame {
			padding: 0.2rem;
			border-radius: 0.62rem;
		}

		.kb-picture {
			border-radius: 0.42rem;
		}

		.kb-corner {
			width: 0.45rem;
			height: 0.45rem;
		}

		.kb-plaque {
			height: 0.62rem;
			padding-top: 0.22rem;
		}

		.kb-plaque i {
			width: 0.18rem;
			height: 0.18rem;
		}

		.kb-cloches {
			gap: 0.42rem;
			padding: 0 0.42rem;
			margin-bottom: 0.95rem;
		}

		.kb-cloche {
			gap: 0.14rem;
			min-height: 7.9rem;
			padding: 0.2rem 0.15rem 0.42rem;
			border-radius: 0.95rem;
		}

		.kb-station {
			width: 4.7rem;
			height: 3.5rem;
		}

		.kb-glow {
			bottom: 0.35rem;
			width: 3.9rem;
			height: 1.8rem;
		}

		.kb-plate {
			width: 4.3rem;
			height: 0.8rem;
		}

		.kb-dome {
			bottom: 0.34rem;
			width: 4.4rem;
			height: 3rem;
			margin-left: -2.2rem;
			border-radius: 50% 50% 0.45rem 0.45rem / 92% 92% 0.4rem 0.4rem;
		}

		.kb-dome-highlight {
			top: 0.32rem;
			left: 0.78rem;
			width: 0.85rem;
			height: 1.6rem;
		}

		.kb-knob {
			top: -0.44rem;
			width: 0.9rem;
			height: 0.76rem;
		}

		.kb-medal {
			top: 46%;
			width: 1.9rem;
			height: 1.9rem;
		}

		.kb-medal .k-icon {
			transform: scale(0.68);
		}

		.kb-ribbon {
			font-size: 0.86rem;
			padding: 0.1rem 0.56rem 0.14rem;
			border-radius: 0.42rem;
			border-width: 1.5px;
			box-shadow:
				0 0.16rem 0 #8f5a22,
				0 0.28rem 0.4rem rgba(20, 8, 4, 0.4),
				inset 0 0.08rem 0 rgba(255, 255, 255, 0.6);
		}

		/* C mobile */
		.kc-window {
			left: 3%;
			top: 9%;
			width: 28%;
			height: 24%;
			min-width: 0;
			max-width: none;
			border-width: 0.32rem;
		}

		.kc-window::before {
			width: 0.18rem;
		}

		.kc-window::after {
			height: 0.18rem;
		}

		.kc-moon {
			width: 1.6rem;
			height: 1.6rem;
		}

		.kc-moon::after {
			width: 1.45rem;
			height: 1.45rem;
		}

		.kc-sill {
			height: 0.45rem;
		}

		.kc-shelf {
			right: 3%;
			top: 9%;
			width: 36%;
			height: 4.2rem;
		}

		.kc-shelf::before {
			bottom: 0.7rem;
			height: 0.34rem;
		}

		.kc-jar {
			bottom: 1.02rem;
			width: 1.3rem;
			border-width: 1.5px;
		}

		.kc-jar::before {
			top: -0.28rem;
			height: 0.3rem;
		}

		.kc-jar::after {
			left: 0.15rem;
			top: 0.22rem;
			width: 0.2rem;
		}

		.kc-jar-1 {
			left: 3%;
			height: 1.8rem;
		}

		.kc-jar-2 {
			left: 29%;
			height: 1.5rem;
		}

		.kc-jar-3 {
			left: 55%;
			height: 1.95rem;
		}

		.kc-basil {
			left: 76%;
			bottom: 1.02rem;
			width: 1.5rem;
			height: 1.6rem;
		}

		.kc-basil::before {
			width: 1rem;
			height: 0.8rem;
		}

		.kc-basil i {
			width: 0.62rem;
			height: 0.42rem;
		}

		.kc-basil i:nth-child(1) {
			left: 0.08rem;
			top: 0.34rem;
		}

		.kc-basil i:nth-child(2) {
			right: 0.04rem;
			top: 0.26rem;
		}

		.kc-basil i:nth-child(3) {
			top: 0.04rem;
		}

		.kc-charm {
			display: none;
		}

		.kc-string {
			height: 2.1rem;
		}

		.kc-string-2 {
			height: 2.5rem;
		}

		.kc-bulb {
			width: 0.36rem;
			height: 0.52rem;
		}

		.kc-kettle {
			left: 3%;
			bottom: 30%;
			width: 2.5rem;
			height: 2rem;
		}

		.kc-kettle::before {
			width: 0.9rem;
			height: 0.44rem;
		}

		.kc-kettle::after {
			height: 0.85rem;
			border-width: 0.22rem;
		}

		.kc-steam {
			width: 0.42rem;
			height: 0.9rem;
		}

		.kc-firefly {
			width: 0.22rem;
			height: 0.22rem;
		}

		.kc-bunny {
			right: 3%;
			top: 28%;
			width: 4.9rem;
			height: 4.9rem;
		}

		.kc-glow {
			width: 6rem;
			height: 6rem;
		}

		.kc-card {
			width: 9.9rem;
			margin: 4.2rem auto 0;
			padding: 0.4rem 0.4rem 0.36rem;
			border-radius: 0.85rem;
		}

		.kc-frame {
			padding: 0.2rem;
			border-radius: 0.62rem;
		}

		.kc-picture {
			border-radius: 0.42rem;
		}

		.kc-tape {
			width: 1.9rem;
			height: 0.6rem;
		}

		.kc-tape-a {
			top: -0.3rem;
			left: -0.45rem;
		}

		.kc-tape-b {
			right: -0.45rem;
			top: -0.28rem;
		}

		.kc-slot {
			margin-top: 0.26rem;
			height: 1.65rem;
			border-radius: 0.5rem;
			border-width: 1.5px;
			gap: 0.2rem;
			font-size: 0.56rem;
		}

		.kc-slot-spark {
			width: 0.36rem;
			height: 0.36rem;
		}

		.kc-lanterns {
			gap: 0.42rem;
			padding: 0 0.42rem;
			margin-bottom: 0.95rem;
		}

		.kc-lantern {
			gap: 0.16rem;
			min-height: 8.1rem;
			padding: 0.2rem 0.15rem 0.42rem;
			border-radius: 0.95rem;
		}

		.kc-lamp {
			width: 4.1rem;
			height: 4.7rem;
		}

		.kc-lamp-body {
			left: 0.4rem;
			right: 0.4rem;
			top: 0.36rem;
			bottom: 0.42rem;
			border-radius: 1.25rem 1.25rem 0.85rem 0.85rem;
			border-width: 1.5px;
		}

		.kc-lamp-glow {
			width: 3.1rem;
			height: 3.1rem;
		}

		.kc-lamp-top {
			top: 0.06rem;
			width: 1.9rem;
			height: 0.48rem;
		}

		.kc-lamp-top::before {
			top: -0.42rem;
			width: 0.95rem;
			height: 0.6rem;
			border-width: 1.5px;
		}

		.kc-lamp-base {
			bottom: 0.06rem;
			width: 2.1rem;
			height: 0.42rem;
		}

		.kc-plate {
			font-size: 0.84rem;
			padding: 0.1rem 0.58rem 0.14rem;
			border-radius: 0.42rem;
			border-width: 1.5px;
			box-shadow:
				0 0.16rem 0 #7c4b20,
				0 0.28rem 0.4rem rgba(4, 4, 14, 0.5),
				inset 0 0.08rem 0 rgba(255, 255, 255, 0.6);
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.k2-page :global(.batch-scene-art),
		.k2-page :global(.batch-scene-art *),
		.k2-page :global(.idle-bob),
		.k2-page :global(.idle-sway),
		.k2-page :global(.lumi-sun-rays) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.k2-page *,
		.k2-page *::before,
		.k2-page *::after,
		.proto-switcher *,
		.proto-switcher *::before,
		.proto-switcher *::after {
			animation: none !important;
			transition-duration: 0s !important;
			transition-delay: 0s !important;
			scroll-behavior: auto !important;
		}

		.k2-page .k2-burst {
			display: none !important;
		}

		.k2-page .k2-win-art,
		.k2-page .k2-win-stars span {
			opacity: 1 !important;
			transform: none !important;
		}

		.k2-page .ka-steam,
		.k2-page .kb-steam,
		.k2-page .kc-steam {
			opacity: 0.45;
		}

		.k2-page .ka-beam,
		.k2-page .kb-beam,
		.k2-page .kc-beam {
			opacity: 0.5;
		}
	}
</style>
