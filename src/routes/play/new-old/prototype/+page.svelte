<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — New or old redesign, round 2 (shop window
	 * interaction + sticker/UI iterations).
	 * Round 1 picked "A Toy shop window". Here are three dramatic refinements of
	 * that shop-window mechanic over the same four demo boards (levels 1/4/7/10),
	 * reusing only shared BatchSceneArt (game="new-old", the six existing scenes),
	 * BunnyFace (face.happy), FruitArt (apple + watermelon), Confetti and LumiSun:
	 *   A Sunny storefront   (sw-) — drag a hanging price tag onto the shop window, or tap it.
	 *   B Golden-hour display (gh-) — drag the toy out of the window onto a New/Old tray, or tap a tray.
	 *   C Starlight marquee   (nm-) — pull a hanging cord tag down past its glow line, or tap it.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		DRAG_THRESHOLD,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		PULL_COMMIT,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type NewOldDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/new-old-prototype.js';
	import { NEW_OLD_ROUNDS, type NewOldId } from '#lib/new-old.js';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_FILL_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-10deg', d: 55 }
	] as const;
	const VALANCE_A = Array.from({ length: 10 }, (_, i) => i);
	const VALANCE_B = Array.from({ length: 8 }, (_, i) => i);
	const VALANCE_C = Array.from({ length: 9 }, (_, i) => i);
	const LIGHTS_B = [0, 1, 2, 3, 4, 5, 6];
	const NM_BULBS = [
		'left:5%;top:0.34rem',
		'left:16%;top:0.1rem',
		'left:29%;top:-0.12rem',
		'left:42%;top:-0.22rem',
		'left:58%;top:-0.22rem',
		'left:71%;top:-0.12rem',
		'left:84%;top:0.1rem',
		'left:95%;top:0.34rem',
		'left:-0.28rem;top:24%',
		'left:-0.28rem;top:44%',
		'left:-0.28rem;top:64%',
		'left:-0.28rem;top:84%',
		'right:-0.28rem;top:24%',
		'right:-0.28rem;top:44%',
		'right:-0.28rem;top:64%',
		'right:-0.28rem;top:84%'
	];
	const NM_STARS = [
		{ x: '5%', y: '9%', d: 0, s: '0.3rem' },
		{ x: '14%', y: '22%', d: 400, s: '0.22rem' },
		{ x: '23%', y: '6%', d: 900, s: '0.34rem' },
		{ x: '32%', y: '17%', d: 200, s: '0.24rem' },
		{ x: '41%', y: '8%', d: 1100, s: '0.3rem' },
		{ x: '49%', y: '24%', d: 600, s: '0.22rem' },
		{ x: '57%', y: '5%', d: 1500, s: '0.36rem' },
		{ x: '66%', y: '19%', d: 300, s: '0.24rem' },
		{ x: '74%', y: '11%', d: 800, s: '0.3rem' },
		{ x: '86%', y: '23%', d: 1300, s: '0.22rem' },
		{ x: '92%', y: '7%', d: 500, s: '0.32rem' },
		{ x: '3%', y: '34%', d: 1000, s: '0.2rem' }
	];
	const WIN_FRUIT = ['apple', 'watermelon'] as const;

	type DragKind = 'tag' | 'toy' | 'pull';

	let ready = $state(false);
	let iteration = $state<PrototypeMechanicKey>('A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/new-old', { locale }));

	// ── Shared round state (all three variants use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<NewOldId | null>(null);
	let misses = $state(0);

	// ── Drag / pull state ────────────────────────────────────────────────────
	let dragKind = $state<DragKind | null>(null);
	let dragOption = $state<NewOldId | null>(null);
	let dragActive = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let dropHover = $state<'window' | NewOldId | null>(null);
	let pullProgress = $state(0);
	let dragStartX = 0;
	let dragStartY = 0;
	let activePointerId: number | null = null;
	let ignoreClickUntil = 0;
	let swallowNextClick = false;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: NewOldId): string {
		return value === 'new' ? m.newold_new() : m.newold_old();
	}

	const promptText = $derived(m.newold_prompt());
	const hintText = $derived(m.newold_hint());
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

	function canPlay(): boolean {
		return alive && !done && feedback === null;
	}

	function cancelDrag(): void {
		dragKind = null;
		dragOption = null;
		dragActive = false;
		dragX = 0;
		dragY = 0;
		dropHover = null;
		pullProgress = 0;
		activePointerId = null;
	}

	function start(): void {
		clearTimers();
		// If Reset/Play again interrupts an active drag, swallow the ghost click
		// the browser may fire when the pointer is released over the tag/tray.
		if (dragKind !== null) {
			swallowNextClick = true;
			ignoreClickUntil = Date.now() + 400;
		}
		cancelDrag();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		feedback = null;
		picked = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: NewOldId): void {
		if (!canPlay()) return;
		picked = value;
		if (value === current.answer) {
			feedback = 'correct';
			playSfx('correct');
			// The current pip waits empty through the 1040 ms hold, then fills
			// (140 ms honey fill) as the board advances.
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
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}

	function handleClick(option: NewOldId): void {
		if (Date.now() < ignoreClickUntil) return;
		answer(option);
	}

	// ── Pointer drag / pull ──────────────────────────────────────────────────
	function startDrag(event: PointerEvent, kind: DragKind, option: NewOldId): void {
		if (!canPlay()) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		swallowNextClick = false;
		dragKind = kind;
		dragOption = option;
		dragActive = false;
		dragX = 0;
		dragY = 0;
		dropHover = null;
		pullProgress = 0;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		activePointerId = event.pointerId;
	}

	function rectOf(selector: string): DOMRect | null {
		const el = document.querySelector(selector);
		return el ? el.getBoundingClientRect() : null;
	}

	function pointIn(rect: DOMRect | null, x: number, y: number, pad = 12): boolean {
		return (
			!!rect &&
			x >= rect.left - pad &&
			x <= rect.right + pad &&
			y >= rect.top - pad &&
			y <= rect.bottom + pad
		);
	}

	function onPointerMove(event: PointerEvent): void {
		if (!dragKind || !dragOption) return;
		if (activePointerId !== null && event.pointerId !== activePointerId) return;
		const dx = event.clientX - dragStartX;
		const dy = event.clientY - dragStartY;
		if (!dragActive) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			if (!canPlay()) {
				cancelDrag();
				return;
			}
			dragActive = true;
		}
		if (dragKind === 'tag') {
			dragX = dx;
			dragY = dy;
			dropHover = pointIn(rectOf('.sw-window'), event.clientX, event.clientY, 14) ? 'window' : null;
		} else if (dragKind === 'toy') {
			dragX = dx;
			dragY = dy;
			let hover: NewOldId | null = null;
			for (const el of document.querySelectorAll<HTMLElement>('.gh-tray')) {
				if (pointIn(el.getBoundingClientRect(), event.clientX, event.clientY, 18)) {
					hover = el.getAttribute('data-option') as NewOldId;
					break;
				}
			}
			dropHover = hover;
		} else if (dragKind === 'pull') {
			const pull = Math.max(0, dy);
			dragY = Math.min(pull, PULL_COMMIT + 22);
			pullProgress = Math.min(1, pull / PULL_COMMIT);
			dropHover = pullProgress >= 1 ? dragOption : null;
		}
	}

	function finishDrag(event: PointerEvent, cancelled = false): void {
		if (!dragKind || !dragOption) return;
		if (activePointerId !== null && event.pointerId !== activePointerId) return;
		const kind = dragKind;
		const option = dragOption;
		const wasActive = dragActive;
		const hover = dropHover;
		const progress = pullProgress;
		cancelDrag();
		if (wasActive) ignoreClickUntil = Date.now() + 350;
		if (!wasActive || cancelled) return;
		if (kind === 'tag' && hover === 'window') {
			answer(option);
		} else if (kind === 'toy' && (hover === 'new' || hover === 'old')) {
			answer(hover);
		} else if (kind === 'pull' && progress >= 1) {
			answer(option);
		} else if (kind === 'pull') {
			playSfx('tap');
		}
	}

	function onPointerUp(event: PointerEvent): void {
		if (swallowNextClick) {
			swallowNextClick = false;
			ignoreClickUntil = Date.now() + 400;
		}
		finishDrag(event, false);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (swallowNextClick) {
			swallowNextClick = false;
			ignoreClickUntil = Date.now() + 400;
		}
		finishDrag(event, true);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function syncVariantUrl(key: PrototypeMechanicKey): void {
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			/* dev-only URL sync; ignore history failures */
		}
	}

	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		syncVariantUrl(key);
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
		let initial: PrototypeMechanicKey = 'A';
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant)) initial = variant;
		} catch {
			/* keep default variant A */
		}
		if (initial !== iteration) {
			iteration = initial;
			start();
		}
		// Keep the URL explicit and in sync with the active variant (invalid or
		// missing ?variant falls back to A).
		syncVariantUrl(initial);
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: NewOldDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} / options ${b.options.join(',')}`;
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

	const stageDrag = $derived(dragActive && dragKind !== null);
	const swHot = $derived(stageDrag && dragKind === 'tag' && dropHover === 'window');
	const nmArmed = $derived(stageDrag && dragKind === 'pull' && pullProgress >= 1);
</script>

{#snippet sparks(extra: string)}
	<span class="no-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="no-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done no-done done-{cfg.key}" data-mechanic={cfg.key}>
		<Confetti />
		<div class="no-win-art" aria-hidden="true">
			{#each WIN_FRUIT as fruit, index (fruit)}
				<span class="no-win-cue"><FruitArt {fruit} i={index} /></span>
			{/each}
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="no-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — New or old redesign round 2 (shop window iterations)</title>
</svelte:head>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onSwitcherKey}
/>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={ready ? 'yes' : 'no'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>New or old — shop window iterations</h1>
		<p>
			Round 1 picked <strong>A Toy shop window</strong>. Round 2 keeps the learning goal
			<strong>{m.newold_desc()}</strong> and the same real assets — a <code>BatchSceneArt</code>
			scene (<code>game="new-old"</code>, six existing scenes), the localized prompt
			<code>newold_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>newold_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and the two words <code>newold_new</code>
			/
			<code>newold_old</code> (<strong>“{m.newold_new()}”</strong> /
			<strong>“{m.newold_old()}”</strong>) — and iterates three interaction + sticker/UI takes over
			the same four demo boards derived from <code>NEW_OLD_LEVELS</code> /
			<code>getNewOldLevel</code> / <code>pickRounds</code> / <code>SCENE_ANSWER</code> and
			validated on load (levels 1, 4, 7, 10):
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Sunny storefront</strong>
			— a bright morning toy shop with a red roof cap, striped awning and swaying valance, drifting clouds,
			a hanging sign, a pendant lamp, striped window paper, pedestal, sill and bunny shopkeeper; drag
			the hanging New/Old price tag up onto the shop window (lifted tag, honey drop ring, window glows
			and the toy shrinks ready) or just tap the tag.
			<strong>B Golden-hour display</strong>
			— a sunset toy shop with string lights, setting sun, rooftop silhouettes, spotlight and velvet cushion,
			glowing window and a wooden counter with two big sorting trays; drag the toy out of the window onto
			the New or Old tray (ghost outline stays behind, trays light up and lift) or just tap a tray — the
			toy pops into the chosen tray.
			<strong>C Starlight marquee</strong>
			— a night-time toy shop with twinkling stars, a crescent moon, chase-lit marquee bulbs, stage curtains
			and a brass rail; drag the New/Old cord tag down (the cord stretches, a honey meter fills and the
			tag arms with a glow) then release to answer, or just tap the tag. Every right answer gives green/honey
			highlight, 6 sparks, a toy and bunny hop, localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.no-feedback.good</code>),
			<code>playSfx('correct')</code>, and a 1040 ms hold where the current honey pip waits empty,
			then fills (140 ms fill) and advances; every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.no-feedback.retry</code>) with a coral wobble and a 900 ms lock (no
			fail state, misses counted). The win card shows <code>&lt;Confetti /&gt;</code> (skipped under
			reduced motion), realistic apple + watermelon stickers in a dashed frame, 3 stars and Play
			again. Shared art only: <code>BatchSceneArt</code>, <code>FruitArt</code> (apple +
			watermelon),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>Confetti</code> and
			<code>LumiSun</code>
			— no new art keys or messages. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="New or old shop window iterations">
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
				<h2 class="proto-title">{m.newold_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips no-pips" aria-hidden="true" style={`--pip-fill:${PIP_FILL_MS}ms`}>
					{#each pips as on, index (index)}
						<span class="pip no-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="no-prompt">{promptText}</p>
				<p class="no-hint">{hintText}</p>
				<p class="no-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunny storefront (sw-) ─────────────────────────── -->
				<div
					class="no-stage sw-stage"
					data-variant={iteration}
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag={stageDrag && dragKind === 'tag' ? 'tag' : ''}
					data-drag-option={dragKind === 'tag' && dragOption ? dragOption : ''}
					data-drag-hover={stageDrag && dragKind === 'tag' ? (dropHover ?? '') : ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sw-scene" aria-hidden="true">
							<span class="sw-sky"></span>
							<span class="sw-sun"><LumiSun size="2.7rem" /></span>
							<span class="sw-cloud sw-cloud-1"></span>
							<span class="sw-cloud sw-cloud-2"></span>
							<span class="sw-cloud sw-cloud-3"></span>
						</div>
						<div class="sw-shop">
							<span class="sw-roof" aria-hidden="true"></span>
							<span class="sw-awning" aria-hidden="true"></span>
							<span class="sw-valance" aria-hidden="true">
								{#each VALANCE_A as scallop (scallop)}
									<i></i>
								{/each}
							</span>
							<span class="sw-sign" aria-hidden="true">
								<span class="sw-sign-chain"></span>
								<span class="sw-sign-board">
									<span class="sw-sign-star">✦</span>
									<span class="sw-sign-face">{m.newold_new()} · {m.newold_old()}</span>
								</span>
							</span>
							<div class="sw-bunny" class:hop={correct} aria-hidden="true">
								<span class="sw-bunny-shadow"></span>
								<BunnyFace emotion="happy" i={board} />
								<span class="sw-bunny-apron"></span>
							</div>
							<div
								class="sw-window"
								class:hot={swHot}
								class:good={correct}
								data-drop="window"
								aria-hidden="true"
							>
								<span class="sw-paper"></span>
								<span class="sw-pendant">
									<i class="sw-pendant-cord"></i>
									<i class="sw-pendant-shade"></i>
									<i class="sw-pendant-glow"></i>
								</span>
								<span class="sw-shelf"></span>
								<span class="sw-drop-ring"></span>
								<span class="sw-pedestal"></span>
								<div class="sw-item" class:hop={correct} class:shrink={swHot}>
									<BatchSceneArt game="new-old" scene={current.scene} />
								</div>
								<span class="sw-glass"></span>
								<span class="sw-glint sw-glint-1"></span>
								<span class="sw-glint sw-glint-2"></span>
								{#if correct}
									<span class="sw-window-check">✓</span>
								{/if}
							</div>
							<span class="sw-sill" aria-hidden="true"></span>
							<span class="sw-step" aria-hidden="true"></span>
							<span class="sw-bush sw-bush-1" aria-hidden="true"></span>
							<span class="sw-bush sw-bush-2" aria-hidden="true"></span>
						</div>
						<span class="sw-pavement" aria-hidden="true"></span>
						<div class="sw-tags" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const dragging = dragKind === 'tag' && dragOption === option}
								<button
									type="button"
									class="no-option sw-tag"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:lifted={dragging && dragActive}
									data-option={option}
									data-index={index}
									data-drag="tag"
									style={dragging ? `--dx:${dragX}px; --dy:${dragY}px;` : undefined}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onpointerdown={(e) => startDrag(e, 'tag', option)}
									onclick={() => handleClick(option)}
								>
									<span class="sw-tag-string" aria-hidden="true"></span>
									<span class="sw-tag-hole" aria-hidden="true"></span>
									<span class="no-option-word sw-tag-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="sw-tag-check" aria-hidden="true">✓</span>
										{@render sparks('sw-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Golden-hour display (gh-) ───────────────────────── -->
				<div
					class="no-stage gh-stage"
					data-variant={iteration}
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag={stageDrag && dragKind === 'toy' ? 'toy' : ''}
					data-drag-option={dragKind === 'toy' && dragOption ? dragOption : ''}
					data-drag-hover={stageDrag && dragKind === 'toy' ? (dropHover ?? '') : ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gh-scene" aria-hidden="true">
							<span class="gh-sky"></span>
							<span class="gh-sun"><i class="gh-sun-halo"></i><i class="gh-sun-disc"></i></span>
							<span class="gh-cloud gh-cloud-1"></span>
							<span class="gh-cloud gh-cloud-2"></span>
							<span class="gh-cloud gh-cloud-3"></span>
							<span class="gh-roofs"></span>
							<span class="gh-stringlights">
								{#each LIGHTS_B as light (light)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="gh-shop">
							<span class="gh-wall" aria-hidden="true"></span>
							<span class="gh-cornice" aria-hidden="true"></span>
							<span class="gh-awning" aria-hidden="true"></span>
							<span class="gh-valance" aria-hidden="true">
								{#each VALANCE_B as scallop (scallop)}
									<i></i>
								{/each}
							</span>
							<span class="gh-sign" aria-hidden="true">
								<span class="gh-sign-face">{m.newold_name()}</span>
							</span>
							<div class="gh-window" class:good={correct}>
								<span class="gh-window-bg" aria-hidden="true"></span>
								<span class="gh-spot" aria-hidden="true">
									<i class="gh-spot-cone"></i>
								</span>
								<span
									class="gh-slot-ghost"
									class:show={stageDrag && dragKind === 'toy'}
									aria-hidden="true"
								></span>
								<span class="gh-pedestal" aria-hidden="true"></span>
								<span class="gh-velvet" aria-hidden="true"></span>
								<div
									class="gh-item"
									class:lifted={stageDrag && dragKind === 'toy'}
									class:hop={correct}
									class:wrong={wrongActive}
									style={dragKind === 'toy' ? `--dx:${dragX}px; --dy:${dragY}px;` : undefined}
									data-drag-handle="toy"
									role="img"
									aria-label={labelFor(current.answer)}
									onpointerdown={(e) => startDrag(e, 'toy', current.answer)}
								>
									<BatchSceneArt game="new-old" scene={current.scene} />
								</div>
								<span class="gh-glass" aria-hidden="true"></span>
								<span class="gh-glint gh-glint-1" aria-hidden="true"></span>
								<span class="gh-glint gh-glint-2" aria-hidden="true"></span>
							</div>
							<div class="gh-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="gh-sill" aria-hidden="true"></span>
						</div>
						<span class="gh-spill" aria-hidden="true"></span>
						<span class="gh-counter" aria-hidden="true"><i class="gh-counter-wood"></i></span>
						<div class="gh-trays" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const hot = stageDrag && dragKind === 'toy' && dropHover === option}
								<button
									type="button"
									class="no-option gh-tray"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:hot
									data-option={option}
									data-index={index}
									data-drop={option}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => handleClick(option)}
								>
									<span class="gh-tray-drop" aria-hidden="true"></span>
									<span class="gh-tray-medal" aria-hidden="true">✦</span>
									<span class="no-option-word gh-tray-word">{labelFor(option)}</span>
									{#if chosen}
										<span class="gh-tray-landed" aria-hidden="true">
											<BatchSceneArt game="new-old" scene={current.scene} />
										</span>
										<span class="gh-tray-check" aria-hidden="true">✓</span>
										{@render sparks('gh-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Starlight marquee (nm-) ─────────────────────────── -->
				<div
					class="no-stage nm-stage"
					data-variant={iteration}
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-drag={stageDrag && dragKind === 'pull' ? 'pull' : ''}
					data-drag-option={dragKind === 'pull' && dragOption ? dragOption : ''}
					data-drag-hover={stageDrag && dragKind === 'pull' ? (dropHover ?? '') : ''}
					data-drag-armed={nmArmed ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="nm-scene" aria-hidden="true">
							<span class="nm-sky"></span>
							<span class="nm-stars">
								{#each NM_STARS as star, index (index)}
									<i
										class="nm-star"
										style={`--x:${star.x}; --y:${star.y}; --d:${star.d}ms; --s:${star.s};`}
									></i>
								{/each}
							</span>
							<span class="nm-moon"></span>
							<span class="nm-cloud nm-cloud-1"></span>
							<span class="nm-skyline"></span>
						</div>
						<div class="nm-shop">
							<span class="nm-wall" aria-hidden="true"></span>
							<span class="nm-roof" aria-hidden="true"></span>
							<span class="nm-pelmet" aria-hidden="true">
								{#each VALANCE_C as scallop (scallop)}
									<i></i>
								{/each}
							</span>
							<span class="nm-sign" aria-hidden="true">
								<span class="nm-sign-face">{m.newold_new()} · {m.newold_old()}</span>
							</span>
							<div
								class="nm-frame"
								class:pull={stageDrag && dragKind === 'pull'}
								class:good={correct}
							>
								<span class="nm-marquee" aria-hidden="true">
									{#each NM_BULBS as pos, index (index)}
										<i style={`${pos}; --i:${index};`}></i>
									{/each}
								</span>
								<div class="nm-window" aria-hidden="true">
									<span class="nm-paper"></span>
									<span class="nm-spotlight"></span>
									<span class="nm-curtain nm-curtain-l"></span>
									<span class="nm-curtain nm-curtain-r"></span>
									<span class="nm-pedestal"></span>
									<div class="nm-item" class:hop={correct}>
										<BatchSceneArt game="new-old" scene={current.scene} />
									</div>
									<span class="nm-glass"></span>
									<span class="nm-glint nm-glint-1"></span>
									<span class="nm-glint nm-glint-2"></span>
								</div>
							</div>
							<div class="nm-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<span class="nm-cabinet" aria-hidden="true"></span>
						<span class="nm-rail" aria-hidden="true"></span>
						<div class="nm-tags" role="group" aria-label={promptText}>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked === option}
								{@const activePull = dragKind === 'pull' && dragOption === option}
								{@const pulled = activePull && dragActive}
								<button
									type="button"
									class="no-option nm-tag"
									class:good={chosen}
									class:wrong={wrongActive && picked === option}
									class:pulling={pulled}
									class:armed={pulled && pullProgress >= 1}
									data-option={option}
									data-index={index}
									data-drag="pull"
									data-pull-progress={activePull ? pullProgress.toFixed(2) : '0.00'}
									data-armed={pulled && pullProgress >= 1 ? 'true' : 'false'}
									style={`--pull:${pulled ? dragY : 0}px; --p:${activePull ? pullProgress : 0};`}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onpointerdown={(e) => startDrag(e, 'pull', option)}
									onclick={() => handleClick(option)}
								>
									<span class="nm-grommet" aria-hidden="true"></span>
									<span class="nm-cord" aria-hidden="true"></span>
									<span class="nm-bead" aria-hidden="true"></span>
									<span class="nm-body">
										<span class="nm-body-hole" aria-hidden="true"></span>
										<span class="no-option-word nm-word">{labelFor(option)}</span>
										<span class="nm-meter" aria-hidden="true"><i></i></span>
										{#if chosen}
											<span class="nm-check" aria-hidden="true">✓</span>
											{@render sparks('nm-burst')}
										{/if}
									</span>
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback no-feedback"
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

	<section class="proto-tray" aria-label="Shared art in New or old">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> renders all six existing <code>new-old</code> scenes; the apple +
				watermelon <code>FruitArt</code> win card, <code>BunnyFace</code> (<code>face.happy</code>)
				and
				<code>LumiSun</code> are shared too — no new art keys or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="new-old" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="fruit.apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit.watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="lumi.sun">
				<span class="cue-art"><LumiSun size="3.2rem" /></span>
				<figcaption>
					<code>LumiSun</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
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

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.8rem;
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
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.no-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.no-pips .no-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color var(--pip-fill, 140ms) ease,
			border-color var(--pip-fill, 140ms) ease,
			transform var(--pip-fill, 140ms) ease;
	}

	.no-pips .no-pip.full {
		transform: scale(1.12);
	}

	.no-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.no-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.no-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.32rem 0.6rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.no-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.no-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.no-feedback {
		margin-bottom: 0.1rem;
	}

	/* ── Shared gameplay chrome ───────────────────────────────────────────── */
	.no-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.no-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.no-option {
		position: relative;
		color: inherit;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			border-color 180ms ease;
	}

	.no-option:disabled {
		cursor: default;
	}

	.no-option-word {
		position: relative;
		z-index: 2;
		font-weight: 800;
		line-height: 1.1;
		white-space: nowrap;
	}

	.no-option.good {
		z-index: 8;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.25);
	}

	.no-option.wrong {
		z-index: 8;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: no-wobble 420ms ease-in-out 1;
	}

	@keyframes no-good-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes no-wobble {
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
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes no-bunny-hop {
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

	@keyframes no-item-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.68rem) scale(1.08) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
	}

	.no-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 14;
		pointer-events: none;
	}

	.no-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: no-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.no-spark:nth-child(2n) {
		background: #ffd166;
	}

	.no-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes no-spark-fly {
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

	.sw-bunny.hop,
	.gh-bunny.hop,
	.nm-bunny.hop {
		animation: no-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A — Sunny storefront (sw-) ────────────────────────────────────────── */
	.sw-stage {
		position: relative;
		background: linear-gradient(180deg, #7cc5f2 0%, #b5e2fb 24%, #fff0d2 50%, #ffd9a8 100%);
		padding: 0.5rem 0.7rem 0.9rem;
		border-color: #e6c896;
	}

	.sw-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.sw-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 88% 8%, rgba(255, 240, 170, 0.7), transparent 32%),
			linear-gradient(180deg, transparent 52%, rgba(180, 120, 60, 0.14));
	}

	.sw-sun {
		position: absolute;
		top: 0.5rem;
		left: 1.1rem;
		z-index: 1;
		filter: drop-shadow(0 0 0.7rem rgba(255, 224, 130, 0.85));
	}

	.sw-sun :global(.lumi-sun-rays) {
		animation: sw-sun-spin 16s linear infinite;
	}

	@keyframes sw-sun-spin {
		from {
			rotate: 0deg;
		}
		to {
			rotate: 360deg;
		}
	}

	.sw-cloud {
		position: absolute;
		z-index: 1;
		height: 1.1rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.92);
		box-shadow: 0 0.18rem 0.35rem rgba(90, 140, 190, 0.16);
		animation: sw-cloud-drift 15s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.sw-cloud::before,
	.sw-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.sw-cloud::before {
		width: 1.5rem;
		height: 1.5rem;
		left: 18%;
		bottom: 20%;
	}

	.sw-cloud::after {
		width: 1.05rem;
		height: 1.05rem;
		right: 18%;
		bottom: 28%;
	}

	.sw-cloud-1 {
		top: 2.1rem;
		left: 20%;
		width: 4.4rem;
	}

	.sw-cloud-2 {
		top: 1.5rem;
		right: 24%;
		width: 3.5rem;
		height: 0.9rem;
		animation-delay: -5s;
		animation-duration: 18s;
		opacity: 0.9;
	}

	.sw-cloud-3 {
		top: 3.3rem;
		left: 46%;
		width: 2.8rem;
		height: 0.75rem;
		animation-delay: -9s;
		animation-duration: 13s;
		opacity: 0.8;
	}

	@keyframes sw-cloud-drift {
		from {
			translate: -0.5rem 0;
		}
		to {
			translate: 0.7rem 0;
		}
	}

	.sw-shop {
		position: relative;
		z-index: 2;
		margin: 2.2rem 0 0;
		padding: 2.4rem 1rem 1.2rem;
		border-radius: 1.3rem 1.3rem 0.7rem 0.7rem;
		border: 3px solid #e0b074;
		background:
			repeating-linear-gradient(180deg, rgba(190, 130, 70, 0.09) 0 2px, transparent 2px 1.35rem),
			linear-gradient(180deg, #fff6e4 0%, #ffebcc 58%, #ffe0b6 100%);
		box-shadow:
			0 0.42rem 0 #c98f4d,
			0 0.75rem 1.3rem rgba(110, 65, 25, 0.28),
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7);
	}

	.sw-roof {
		position: absolute;
		top: -0.82rem;
		left: -0.42rem;
		right: -0.42rem;
		height: 1.05rem;
		z-index: 6;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #f0655c, #cc423b 65%, #a8332e);
		border: 2px solid #8f2a26;
		box-shadow:
			0 0.16rem 0.3rem rgba(90, 40, 20, 0.28),
			inset 0 0.14rem 0 rgba(255, 200, 190, 0.5);
	}

	.sw-awning {
		position: absolute;
		top: 0.18rem;
		left: -0.36rem;
		right: -0.36rem;
		height: 1.6rem;
		z-index: 5;
		border-radius: 0.7rem 0.7rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #f5a623 0 1.5rem, #fff7ec 1.5rem 3rem);
		border: 2px solid rgba(160, 100, 35, 0.35);
		box-shadow:
			inset 0 -0.34rem 0.4rem rgba(140, 85, 25, 0.22),
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.55),
			0 0.26rem 0.5rem rgba(110, 65, 25, 0.25);
	}

	.sw-valance {
		position: absolute;
		top: 1.72rem;
		left: -0.36rem;
		right: -0.36rem;
		z-index: 5;
		display: flex;
		height: 0.72rem;
	}

	.sw-valance i {
		flex: 1;
		height: 0.72rem;
		border-radius: 0 0 999px 999px;
		background: #f5a623;
		border: 1px solid rgba(160, 100, 35, 0.28);
		border-top: none;
		box-shadow: 0 0.14rem 0.22rem rgba(110, 65, 25, 0.18);
	}

	.sw-valance i:nth-child(2n) {
		background: #fff7ec;
	}

	.sw-sign {
		position: absolute;
		top: 2.55rem;
		right: 0.7rem;
		z-index: 6;
		animation: sw-sign-sway 3.6s ease-in-out infinite;
		transform-origin: 50% -1.15rem;
	}

	.sw-sign-chain {
		position: absolute;
		left: 50%;
		top: -1.1rem;
		width: 2px;
		height: 1.1rem;
		background: #a67a4c;
		box-shadow:
			0.55rem 0 0 #a67a4c,
			-0.55rem 0 0 #a67a4c;
		transform: translateX(-50%);
	}

	.sw-sign-board {
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.22rem 0.58rem 0.24rem;
		border-radius: 0.5rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fffcf4, #ffeac8);
		box-shadow:
			0 0.18rem 0 #b97c42,
			0 0.34rem 0.55rem rgba(110, 65, 25, 0.22);
	}

	.sw-sign-star {
		color: #f5a623;
		font-size: 0.72rem;
		line-height: 1;
	}

	.sw-sign-face {
		display: block;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8f5a1e;
		white-space: nowrap;
	}

	@keyframes sw-sign-sway {
		0%,
		100% {
			rotate: -3.5deg;
		}
		50% {
			rotate: 3.5deg;
		}
	}

	.sw-bunny {
		position: absolute;
		top: 3.15rem;
		left: 0.85rem;
		z-index: 6;
		width: 4.2rem;
		height: 4.2rem;
	}

	.sw-bunny :global(svg) {
		display: block;
		position: relative;
		z-index: 2;
		width: 100%;
		height: 100%;
	}

	.sw-bunny-shadow {
		position: absolute;
		left: 50%;
		bottom: -0.2rem;
		width: 3.2rem;
		height: 0.65rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: rgba(120, 70, 25, 0.22);
		filter: blur(2px);
	}

	.sw-bunny-apron {
		position: absolute;
		left: 50%;
		bottom: -0.05rem;
		z-index: 3;
		width: 2.2rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		background: linear-gradient(180deg, #fffaf0, #ffe0ae);
		border: 2px solid #d9a363;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8),
			0 0.12rem 0.2rem rgba(110, 65, 25, 0.25);
		pointer-events: none;
	}

	.sw-bunny-apron::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0.28rem;
		width: 0.6rem;
		height: 0.42rem;
		transform: translateX(-50%);
		border-radius: 0 0 0.3rem 0.3rem;
		background: #f5a623;
		opacity: 0.85;
	}

	.sw-window {
		position: relative;
		z-index: 3;
		width: min(23rem, 100%);
		height: 11.4rem;
		margin: 2.95rem auto 0;
		border-radius: 1.55rem 1.55rem 1rem 1rem;
		border: 0.34rem solid #c98f4d;
		background: #ffeccd;
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 244, 220, 0.6),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.sw-paper {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: 1.2rem 1.2rem 0.65rem 0.65rem;
		overflow: hidden;
		background:
			linear-gradient(180deg, rgba(255, 253, 247, 0.88), rgba(255, 230, 192, 0.5)),
			repeating-linear-gradient(90deg, #ffe6c2 0 1.25rem, #fff3dd 1.25rem 2.5rem);
		box-shadow:
			inset 0 0.5rem 0.9rem rgba(150, 95, 40, 0.22),
			inset 0 -1.4rem 1.6rem -0.9rem rgba(190, 120, 50, 0.3);
	}

	.sw-paper::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.9rem;
		height: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.sw-pendant {
		position: absolute;
		top: 0;
		left: 50%;
		z-index: 2;
		width: 3rem;
		height: 2.8rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.sw-pendant-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.75rem;
		background: #8a5726;
		transform: translateX(-50%);
	}

	.sw-pendant-shade {
		position: absolute;
		left: 50%;
		top: 0.65rem;
		width: 1.6rem;
		height: 0.72rem;
		margin-left: -0.8rem;
		border-radius: 0.8rem 0.8rem 0.22rem 0.22rem;
		background: linear-gradient(180deg, #f8b84a, #d9821c);
		border: 2px solid #b4651a;
		box-shadow: 0 0.12rem 0.25rem rgba(110, 65, 25, 0.3);
	}

	.sw-pendant-glow {
		position: absolute;
		left: 50%;
		top: 1.3rem;
		width: 2.6rem;
		height: 3rem;
		margin-left: -1.3rem;
		border-radius: 50%;
		background: radial-gradient(
			ellipse at 50% 20%,
			rgba(255, 224, 120, 0.8),
			rgba(255, 224, 120, 0) 70%
		);
		animation: sw-glow-pulse 3.2s ease-in-out infinite;
	}

	@keyframes sw-glow-pulse {
		0%,
		100% {
			opacity: 0.75;
			scale: 0.96;
		}
		50% {
			opacity: 1;
			scale: 1.06;
		}
	}

	.sw-shelf {
		position: absolute;
		left: 0.8rem;
		right: 0.8rem;
		bottom: 2.35rem;
		z-index: 2;
		height: 0.3rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
	}

	.sw-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0;
		z-index: 3;
		width: 10.4rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #f8cd8b, #dd9a4e 60%, #c27f36);
		box-shadow:
			0 0.18rem 0 #9a642c,
			inset 0 0.14rem 0 rgba(255, 240, 210, 0.65);
	}

	.sw-pedestal::before {
		content: '';
		position: absolute;
		left: -0.35rem;
		right: -0.35rem;
		top: -0.16rem;
		height: 0.4rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffe0b0, #e8b271);
		box-shadow: 0 0.1rem 0 rgba(120, 70, 25, 0.3);
	}

	.sw-item {
		position: absolute;
		left: calc(50% - 4.4rem);
		bottom: 1.2rem;
		z-index: 4;
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 7.4rem;
		transform-origin: 50% 90%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(110, 65, 20, 0.3));
		transition: transform 160ms ease;
	}

	.sw-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.sw-item.hop {
		animation: no-item-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-item.shrink {
		transform: scale(0.93) translateY(-0.1rem);
	}

	.sw-glass {
		position: absolute;
		inset: 0;
		z-index: 5;
		border-radius: 1.15rem 1.15rem 0.62rem 0.62rem;
		pointer-events: none;
		background: linear-gradient(
			118deg,
			rgba(255, 255, 255, 0.55) 0 13%,
			transparent 13% 22%,
			rgba(255, 255, 255, 0.28) 22% 27%,
			transparent 27% 100%
		);
		box-shadow: inset 0 0 0 0.14rem rgba(255, 255, 255, 0.35);
	}

	.sw-glint {
		position: absolute;
		z-index: 6;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 2px;
		background: #fff8d8;
		box-shadow: 0 0 0.6rem #ffe08a;
		rotate: 45deg;
		animation: sw-twinkle 2.6s ease-in-out infinite;
		pointer-events: none;
	}

	.sw-glint-1 {
		top: 2.7rem;
		left: 21%;
	}

	.sw-glint-2 {
		top: 5.6rem;
		right: 15%;
		animation-delay: -1.3s;
	}

	@keyframes sw-twinkle {
		0%,
		100% {
			opacity: 0.3;
			scale: 0.75;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	.sw-drop-ring {
		position: absolute;
		inset: 0.42rem;
		z-index: 7;
		border-radius: 1rem;
		border: 0.22rem dashed #f5a623;
		opacity: 0;
		scale: 0.96;
		box-shadow: inset 0 0 1.4rem rgba(245, 166, 35, 0.35);
		pointer-events: none;
		transition:
			opacity 160ms ease,
			scale 160ms ease;
	}

	.sw-window.hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.6),
			0 0 1.5rem 0.2rem rgba(245, 166, 35, 0.55),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
	}

	.sw-window.hot .sw-drop-ring {
		opacity: 1;
		scale: 1;
		animation: sw-ring-pulse 0.9s ease-in-out infinite;
	}

	@keyframes sw-ring-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}

	.sw-window.good {
		border-color: #6fbf73;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0 1.8rem 0.3rem rgba(255, 214, 110, 0.65),
			0 0.4rem 0 #a86d34,
			0 0.7rem 1.15rem rgba(90, 55, 20, 0.3);
	}

	.sw-window-check {
		position: absolute;
		top: -0.72rem;
		right: -0.55rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 1rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.18rem 0.4rem rgba(40, 80, 40, 0.35);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes sw-check-pop {
		from {
			opacity: 0;
			scale: 0.5;
			rotate: -14deg;
		}
		to {
			opacity: 1;
			scale: 1;
			rotate: 0deg;
		}
	}

	.sw-sill {
		position: relative;
		z-index: 5;
		display: block;
		width: min(25.2rem, 106%);
		height: 0.72rem;
		margin: -0.3rem auto 0;
		border-radius: 0.45rem;
		border: 2px solid #9a642c;
		background: linear-gradient(180deg, #e8b271, #c48745);
		box-shadow:
			0 0.22rem 0 #8a5726,
			0 0.4rem 0.6rem rgba(90, 55, 20, 0.25);
	}

	.sw-sill::before,
	.sw-sill::after {
		content: '';
		position: absolute;
		top: 100%;
		width: 0.55rem;
		height: 0.72rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(180deg, #b07436, #8a5726);
	}

	.sw-sill::before {
		left: 9%;
	}

	.sw-sill::after {
		right: 9%;
	}

	.sw-bush {
		position: absolute;
		bottom: 0.15rem;
		z-index: 4;
		width: 3.3rem;
		height: 2rem;
		border-radius: 999px 999px 0.4rem 0.4rem;
		background: radial-gradient(circle at 30% 35%, #8fd07b, #5da85f 55%, #3f8446);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 255, 255, 0.35),
			0 0.16rem 0 #356f3b;
	}

	.sw-bush::before {
		content: '';
		position: absolute;
		left: -0.6rem;
		bottom: 0;
		width: 1.6rem;
		height: 1.35rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: inherit;
	}

	.sw-bush::after {
		content: '';
		position: absolute;
		right: -0.6rem;
		bottom: 0;
		width: 1.5rem;
		height: 1.2rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: inherit;
	}

	.sw-bush-1 {
		left: -0.25rem;
	}

	.sw-bush-2 {
		right: -0.25rem;
		width: 2.7rem;
		height: 1.7rem;
	}

	.sw-step {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.36rem;
		height: 0.4rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e3bd8d, #c79a63);
		box-shadow: 0 0.14rem 0 #a67a4c;
	}

	.sw-pavement {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		height: 8.2rem;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(214, 168, 112, 0) 0%,
			#e2c59e 18%,
			#d4b085 60%,
			#c49a6c 100%
		);
	}

	.sw-pavement::before {
		content: '';
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(120, 80, 40, 0.12) 1px, transparent 1px),
			linear-gradient(90deg, rgba(120, 80, 40, 0.1) 1px, transparent 1px);
		background-size: 2.6rem 1.5rem;
	}

	.sw-tags {
		position: relative;
		z-index: 7;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.1rem;
		max-width: 25rem;
		margin: 2.2rem auto 0;
		padding: 0 0.15rem;
	}

	.sw-tag {
		--tilt: 0deg;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 4.5rem;
		padding: 0.55rem 1rem 0.6rem 2.15rem;
		border-radius: 0.75rem 1.2rem 1.2rem 0.75rem;
		border: 2px solid #d9a363;
		background: linear-gradient(180deg, #fffbf2 0%, #ffeac8 62%, #ffdfae 100%);
		color: #7a4a12;
		box-shadow:
			0 0.26rem 0 #b97c42,
			0 0.45rem 0.8rem rgba(120, 70, 20, 0.22),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.75);
		cursor: grab;
		touch-action: none;
		will-change: transform;
		rotate: var(--tilt);
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			rotate 180ms ease;
	}

	.sw-tag::before {
		content: '';
		position: absolute;
		inset: 0.3rem;
		border-radius: 0.5rem 0.95rem 0.95rem 0.5rem;
		border: 1.5px dashed rgba(185, 124, 66, 0.42);
		pointer-events: none;
	}

	.sw-tag:nth-child(1) {
		--tilt: -1.6deg;
	}

	.sw-tag:nth-child(2) {
		--tilt: 1.6deg;
	}

	.sw-tag:not(.lifted):hover:not(:disabled),
	.sw-tag:not(.lifted):focus-visible {
		transform: translateY(-0.3rem) scale(1.025);
		rotate: 0deg;
		border-color: #f5a623;
		box-shadow:
			0 0.36rem 0 #c98a2c,
			0 0.62rem 1rem rgba(120, 70, 20, 0.28),
			0 0 0 0.2rem rgba(245, 166, 35, 0.3);
		outline: none;
	}

	.sw-tag:not(.lifted):active:not(:disabled) {
		transform: translateY(0.06rem) scale(0.985);
		box-shadow:
			0 0.1rem 0 #b97c42,
			0 0.2rem 0.35rem rgba(120, 70, 20, 0.2);
	}

	.sw-tag.lifted {
		z-index: 30;
		cursor: grabbing;
		transition: none;
		rotate: 0deg;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(-3deg) scale(1.06);
		border-color: #f5a623;
		box-shadow:
			0 0.7rem 1.3rem rgba(90, 55, 20, 0.35),
			0 0 0 0.22rem rgba(245, 166, 35, 0.55);
		pointer-events: none;
	}

	.sw-tag.lifted .sw-tag-string {
		opacity: 0;
	}

	.sw-tag-string {
		position: absolute;
		left: 1.02rem;
		top: -2.2rem;
		width: 3px;
		height: 2.2rem;
		border-radius: 2px;
		background: linear-gradient(180deg, #b98a5a, #8a5f34);
		pointer-events: none;
		transition: opacity 140ms ease;
	}

	.sw-tag-string::after {
		content: '';
		position: absolute;
		left: 0.4rem;
		top: 0.3rem;
		width: 2px;
		height: calc(100% - 0.3rem);
		background: #a0703f;
		transform-origin: top;
		rotate: 12deg;
	}

	.sw-tag-hole {
		position: absolute;
		left: 0.62rem;
		top: 50%;
		z-index: 2;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		transform: translateY(-50%);
		background: #f7e3c2;
		box-shadow:
			inset 0 0.09rem 0.16rem rgba(120, 70, 20, 0.45),
			0 0 0 2px rgba(255, 255, 255, 0.55);
		pointer-events: none;
	}

	.sw-tag-word {
		z-index: 2;
		padding-left: 0.25rem;
		font-size: 1.45rem;
	}

	.sw-tag.good {
		z-index: 10;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff3d0, #f8ca62 62%, #f0b545 100%);
		color: #6b3f0c;
		animation: sw-tag-good 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-tag.good .sw-tag-hole {
		background: #fff7e0;
	}

	@keyframes sw-tag-good {
		0% {
			transform: translateY(0) rotate(0deg) scale(1);
		}
		35% {
			transform: translateY(-0.62rem) rotate(-4deg) scale(1.07);
		}
		65% {
			transform: translateY(0.05rem) rotate(3deg) scale(1.02);
		}
		100% {
			transform: translateY(-0.14rem) rotate(-1deg) scale(1.035);
		}
	}

	.sw-tag-check {
		position: absolute;
		top: -0.6rem;
		right: -0.5rem;
		z-index: 12;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.16rem 0.35rem rgba(40, 80, 40, 0.3);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sw-burst {
		top: 42%;
	}

	/* ── B — Golden-hour display (gh-) ─────────────────────────────────────── */
	.gh-stage {
		position: relative;
		background: linear-gradient(
			180deg,
			#3d3877 0%,
			#6f4f92 14%,
			#c96f7f 28%,
			#f58f68 42%,
			#ffbd66 56%,
			#f6b76e 70%,
			#f1d7a6 86%,
			#ecd0a0 100%
		);
		padding: 0.5rem 0.7rem 1.05rem;
		border-color: #d9a37a;
	}

	.gh-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.gh-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 70% 12%, rgba(255, 230, 150, 0.5), transparent 36%),
			linear-gradient(180deg, transparent 46%, rgba(70, 35, 70, 0.22));
	}

	.gh-sun {
		position: absolute;
		top: 0.55rem;
		right: 19%;
		width: 5.2rem;
		height: 5.2rem;
		z-index: 1;
	}

	.gh-sun-halo {
		position: absolute;
		inset: -1.6rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 230, 150, 0.8),
			rgba(255, 200, 120, 0.28) 46%,
			transparent 70%
		);
		animation: gh-halo-breathe 4.2s ease-in-out infinite;
	}

	.gh-sun-disc {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3c0, #ffd166 52%, #ff9c4f 100%);
		box-shadow: 0 0 1.6rem rgba(255, 205, 110, 0.85);
	}

	@keyframes gh-halo-breathe {
		0%,
		100% {
			opacity: 0.7;
			scale: 0.94;
		}
		50% {
			opacity: 1;
			scale: 1.06;
		}
	}

	.gh-cloud {
		position: absolute;
		z-index: 1;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(255, 214, 190, 0.72);
		animation: gh-cloud-drift 17s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.gh-cloud::before,
	.gh-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.gh-cloud::before {
		width: 1.3rem;
		height: 1.3rem;
		left: 20%;
		bottom: 22%;
	}

	.gh-cloud::after {
		width: 0.95rem;
		height: 0.95rem;
		right: 20%;
		bottom: 30%;
	}

	.gh-cloud-1 {
		top: 1.4rem;
		left: 8%;
		width: 4.2rem;
	}

	.gh-cloud-2 {
		top: 2.4rem;
		left: 38%;
		width: 3.4rem;
		height: 0.8rem;
		animation-delay: -6s;
		animation-duration: 20s;
		opacity: 0.85;
	}

	.gh-cloud-3 {
		top: 1rem;
		right: 5%;
		width: 3rem;
		height: 0.72rem;
		animation-delay: -10s;
		animation-duration: 14s;
		opacity: 0.75;
	}

	@keyframes gh-cloud-drift {
		from {
			translate: -0.6rem 0;
		}
		to {
			translate: 0.8rem 0;
		}
	}

	.gh-roofs {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.05rem;
		height: 1.9rem;
		z-index: 1;
		background: #46325c;
		opacity: 0.9;
		clip-path: polygon(
			0 100%,
			0 58%,
			7% 58%,
			7% 38%,
			13% 20%,
			19% 38%,
			19% 58%,
			28% 58%,
			28% 74%,
			40% 74%,
			40% 46%,
			46% 28%,
			52% 46%,
			52% 74%,
			66% 74%,
			66% 52%,
			72% 52%,
			72% 26%,
			76% 26%,
			76% 52%,
			87% 52%,
			87% 66%,
			100% 66%,
			100% 100%
		);
	}

	.gh-stringlights {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		z-index: 3;
		display: flex;
		justify-content: space-around;
		align-items: flex-start;
		height: 2.6rem;
		padding: 0 0.4rem;
		pointer-events: none;
	}

	.gh-stringlights::before {
		content: '';
		position: absolute;
		left: 1%;
		right: 1%;
		top: 0.1rem;
		height: 1.15rem;
		border-bottom: 2px solid rgba(50, 25, 60, 0.55);
		border-radius: 0 0 50% 50%;
	}

	.gh-stringlights i {
		position: relative;
		display: block;
		width: 0.62rem;
		height: 0.62rem;
		margin-top: calc(0.28rem + var(--sag, 0rem));
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff7d1, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.6rem 0.16rem rgba(255, 214, 102, 0.75);
		animation: gh-bulb-twinkle 2.4s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	.gh-stringlights i:nth-child(1),
	.gh-stringlights i:nth-child(7) {
		--sag: 0rem;
		--d: 0ms;
	}

	.gh-stringlights i:nth-child(2),
	.gh-stringlights i:nth-child(6) {
		--sag: 0.5rem;
		--d: -350ms;
	}

	.gh-stringlights i:nth-child(3),
	.gh-stringlights i:nth-child(5) {
		--sag: 0.85rem;
		--d: -700ms;
	}

	.gh-stringlights i:nth-child(4) {
		--sag: 1rem;
		--d: -1050ms;
	}

	@keyframes gh-bulb-twinkle {
		0%,
		100% {
			opacity: 0.72;
			scale: 0.92;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	.gh-shop {
		position: relative;
		margin: 4rem 0 0;
		padding: 2.7rem 1rem 1.05rem;
		border-radius: 1.3rem 1.3rem 0.7rem 0.7rem;
		border: 3px solid #6f4a63;
		background: linear-gradient(180deg, #7d5268 0%, #6b4360 55%, #5a3852 100%);
		box-shadow:
			0 0.42rem 0 #442b45,
			0 0.8rem 1.4rem rgba(35, 18, 40, 0.42),
			inset 0 0.16rem 0 rgba(255, 210, 180, 0.22);
	}

	.gh-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: 0.95rem 0.95rem 0.4rem 0.4rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 220, 190, 0.07) 0 3.2rem,
				rgba(40, 20, 40, 0.12) 3.2rem 3.28rem
			),
			linear-gradient(180deg, rgba(255, 200, 150, 0.16), transparent 42%);
		pointer-events: none;
	}

	.gh-cornice {
		position: absolute;
		top: -0.5rem;
		left: -0.38rem;
		right: -0.38rem;
		height: 0.78rem;
		z-index: 6;
		border-radius: 0.5rem;
		background: linear-gradient(180deg, #a06e86, #6f4a63);
		border: 2px solid #4a2e45;
		box-shadow:
			0 0.14rem 0.3rem rgba(25, 12, 30, 0.35),
			inset 0 0.12rem 0 rgba(255, 210, 190, 0.28);
	}

	.gh-awning {
		position: absolute;
		top: 0.06rem;
		left: -0.3rem;
		right: -0.3rem;
		height: 1.5rem;
		z-index: 6;
		border-radius: 0.75rem 0.75rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.4rem, #fff0dc 1.4rem 2.8rem);
		border: 2px solid rgba(92, 42, 58, 0.4);
		box-shadow:
			inset 0 -0.32rem 0.42rem rgba(92, 32, 42, 0.26),
			inset 0 0.14rem 0 rgba(255, 235, 215, 0.5),
			0 0.24rem 0.45rem rgba(30, 15, 35, 0.32);
	}

	.gh-valance {
		position: absolute;
		top: 1.48rem;
		left: -0.3rem;
		right: -0.3rem;
		z-index: 6;
		display: flex;
		height: 0.7rem;
	}

	.gh-valance i {
		flex: 1;
		height: 0.7rem;
		border-radius: 0 0 999px 999px;
		background: #e4574f;
		border: 1px solid rgba(92, 42, 58, 0.35);
		border-top: none;
		box-shadow: 0 0.12rem 0.2rem rgba(30, 15, 35, 0.28);
	}

	.gh-valance i:nth-child(2n) {
		background: #fff0dc;
	}

	.gh-sign {
		position: absolute;
		top: 1.78rem;
		left: 50%;
		z-index: 7;
		padding: 0.18rem 0.78rem 0.2rem;
		border-radius: 0.5rem;
		background: linear-gradient(180deg, #35264b, #241831);
		border: 2px solid #ffd166;
		box-shadow:
			0 0 0.9rem rgba(255, 209, 102, 0.55),
			inset 0 0 0.5rem rgba(255, 209, 102, 0.22),
			0 0.2rem 0 #1a1026;
		transform: translateX(-50%);
	}

	.gh-sign-face {
		display: block;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #ffe9a8;
		text-shadow: 0 0 0.45rem rgba(255, 209, 102, 0.9);
		white-space: nowrap;
	}

	.gh-window {
		position: relative;
		z-index: 8;
		width: min(26rem, 100%);
		height: 11.8rem;
		margin: 1.15rem auto 0;
		border-radius: 1.65rem 1.65rem 0.9rem 0.9rem;
	}

	.gh-window-bg {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: 1.65rem 1.65rem 0.9rem 0.9rem;
		border: 0.34rem solid #d9a363;
		overflow: hidden;
		background: radial-gradient(
			circle at 50% 34%,
			#fff8dc 0%,
			#ffe7a8 42%,
			#ffc978 78%,
			#f0a45c 100%
		);
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 236, 200, 0.4),
			0 0.4rem 0 #8a5a3a,
			0 0 2.2rem 0.5rem rgba(255, 190, 100, 0.5);
		transition:
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.gh-window-bg::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(220, 130, 70, 0.14) 0 1.1rem,
			transparent 1.1rem 2.2rem
		);
	}

	.gh-window-bg::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.9rem;
		height: 0.3rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.12rem 0 #8a5726;
		opacity: 0.85;
	}

	.gh-window.good .gh-window-bg {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0 2.6rem 0.7rem rgba(255, 214, 110, 0.85),
			0 0.4rem 0 #8a5a3a;
	}

	.gh-spot {
		position: absolute;
		top: 0;
		left: 50%;
		z-index: 1;
		width: 15rem;
		height: 100%;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.gh-spot::before {
		content: '';
		position: absolute;
		top: 0.3rem;
		left: 50%;
		z-index: 2;
		width: 2.6rem;
		height: 0.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffe08a, #c98a3a);
		box-shadow: 0 0.12rem 0.2rem rgba(120, 70, 20, 0.35);
	}

	.gh-spot-cone {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		width: 14rem;
		height: 10.9rem;
		margin-left: -7rem;
		background: linear-gradient(180deg, rgba(255, 250, 220, 0.78), rgba(255, 240, 190, 0) 86%);
		clip-path: polygon(47% 0, 53% 0, 92% 100%, 8% 100%);
		animation: gh-spot-breathe 3.8s ease-in-out infinite;
	}

	@keyframes gh-spot-breathe {
		0%,
		100% {
			opacity: 0.78;
		}
		50% {
			opacity: 1;
		}
	}

	.gh-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		z-index: 2;
		width: 8.8rem;
		height: 1.25rem;
		transform: translateX(-50%);
		border-radius: 0.5rem;
		border: 2px solid #8a5a30;
		background: linear-gradient(180deg, #f2c983, #c98a45);
		box-shadow:
			0 0.2rem 0 #6d4524,
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.6);
	}

	.gh-velvet {
		position: absolute;
		left: 50%;
		bottom: 1.55rem;
		z-index: 3;
		width: 10.4rem;
		height: 1.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 38%, #e26a70, #a83a50 68%, #74233a);
		box-shadow:
			0 0.26rem 0 #5a1c2e,
			0 0.45rem 0.7rem rgba(80, 25, 40, 0.4),
			inset 0 0.14rem 0 rgba(255, 190, 190, 0.35);
	}

	.gh-slot-ghost {
		position: absolute;
		left: calc(50% - 4rem);
		bottom: 2.05rem;
		z-index: 4;
		width: 8rem;
		height: 6.8rem;
		border-radius: 1.2rem;
		border: 0.2rem dashed rgba(150, 90, 45, 0.6);
		background: rgba(255, 244, 220, 0.35);
		opacity: 0;
		transition: opacity 150ms ease;
		pointer-events: none;
	}

	.gh-slot-ghost.show {
		opacity: 1;
	}

	.gh-item {
		position: absolute;
		left: calc(50% - 4rem);
		bottom: 2.05rem;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 8rem;
		height: 6.8rem;
		transform-origin: 50% 85%;
		cursor: grab;
		touch-action: none;
		will-change: transform;
		filter: drop-shadow(0 0.4rem 0.45rem rgba(100, 50, 30, 0.42));
		transition: transform 260ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.gh-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
		pointer-events: none;
	}

	.gh-item:hover:not(.lifted):not(.hop):not(.wrong) {
		transform: translateY(-0.24rem) scale(1.05) rotate(-1.5deg);
	}

	.gh-item.lifted {
		z-index: 30;
		cursor: grabbing;
		transition: none;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.08) rotate(-4deg);
		filter: drop-shadow(0 0.95rem 0.85rem rgba(60, 25, 40, 0.45))
			drop-shadow(0 0 0.6rem rgba(255, 214, 110, 0.7));
	}

	.gh-item.hop {
		animation: no-item-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-item.wrong {
		animation: no-item-shake 480ms ease-in-out 1;
	}

	@keyframes no-item-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.38rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.34rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.26rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.2rem) rotate(1.5deg);
		}
	}

	.gh-glass {
		position: absolute;
		inset: 0;
		z-index: 7;
		border-radius: 1.32rem 1.32rem 0.6rem 0.6rem;
		pointer-events: none;
		background: linear-gradient(
			118deg,
			rgba(255, 255, 255, 0.5) 0 12%,
			transparent 12% 20%,
			rgba(255, 255, 255, 0.28) 20% 25%,
			transparent 25% 100%
		);
		box-shadow: inset 0 0 0 0.14rem rgba(255, 255, 255, 0.3);
	}

	.gh-glint {
		position: absolute;
		z-index: 8;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 2px;
		background: #fff8d8;
		box-shadow: 0 0 0.6rem #ffe08a;
		rotate: 45deg;
		animation: gh-twinkle 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.gh-glint-1 {
		top: 2.8rem;
		left: 23%;
	}

	.gh-glint-2 {
		top: 6rem;
		right: 19%;
		animation-delay: -1.4s;
	}

	@keyframes gh-twinkle {
		0%,
		100% {
			opacity: 0.3;
			scale: 0.75;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	.gh-bunny {
		position: absolute;
		right: 0.85rem;
		bottom: 2.15rem;
		z-index: 10;
		width: 3.9rem;
		height: 3.9rem;
		filter: drop-shadow(0 0.3rem 0.3rem rgba(40, 15, 30, 0.4));
	}

	.gh-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gh-sill {
		position: relative;
		z-index: 11;
		display: block;
		width: min(28rem, 106%);
		height: 0.75rem;
		margin: -0.28rem auto 0;
		border-radius: 0.45rem;
		border: 2px solid #7d4f24;
		background: linear-gradient(180deg, #e9b877, #b97b40);
		box-shadow:
			0 0.24rem 0 #6d4524,
			0 0.45rem 0.6rem rgba(30, 15, 30, 0.35);
	}

	.gh-sill::before,
	.gh-sill::after {
		content: '';
		position: absolute;
		top: 100%;
		width: 0.55rem;
		height: 0.65rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(180deg, #a86d34, #7d4f24);
	}

	.gh-sill::before {
		left: 8%;
	}

	.gh-sill::after {
		right: 8%;
	}

	.gh-spill {
		position: relative;
		z-index: 3;
		display: block;
		width: 70%;
		height: 1.5rem;
		margin: -0.15rem auto 0;
		background: linear-gradient(180deg, rgba(255, 204, 116, 0.6), rgba(255, 204, 116, 0));
		clip-path: polygon(26% 0, 74% 0, 100% 100%, 0 100%);
		filter: blur(1.5px);
		pointer-events: none;
	}

	.gh-counter {
		position: relative;
		z-index: 4;
		display: block;
		height: 0.9rem;
		margin: 0.35rem 0.45rem 0;
		border-radius: 0.45rem;
		border: 2px solid #4a2a28;
		background: linear-gradient(180deg, #c58a5c, #8a5638 60%, #6d4034);
		box-shadow:
			0 0.24rem 0 #3d2222,
			0 0.42rem 0.55rem rgba(25, 12, 30, 0.35),
			inset 0 0.12rem 0 rgba(255, 220, 190, 0.3);
	}

	.gh-counter-wood {
		position: absolute;
		inset: 0;
		border-radius: 0.3rem;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 220, 190, 0.08) 0 2.6rem,
			rgba(30, 15, 20, 0.16) 2.6rem 2.66rem
		);
	}

	.gh-trays {
		position: relative;
		z-index: 5;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
		max-width: 27rem;
		margin: 1.15rem auto 0;
		padding: 0 0.1rem;
	}

	.gh-tray {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-height: 5rem;
		padding: 0.65rem 0.8rem 0.7rem;
		border-radius: 1rem 1rem 1.15rem 1.15rem;
		border: 2px solid #8a5a34;
		background: linear-gradient(180deg, #f8e6c2 0%, #ecd09f 55%, #dcb57c 100%);
		color: #6b3f16;
		box-shadow:
			0 0.3rem 0 #8a5a34,
			0 0.55rem 0.9rem rgba(30, 15, 30, 0.32),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.6);
		cursor: pointer;
		touch-action: none;
	}

	.gh-tray::before {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.72rem 0.72rem 0.85rem 0.85rem;
		border: 2px dashed rgba(150, 100, 50, 0.5);
		pointer-events: none;
		transition:
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.gh-tray:hover:not(:disabled),
	.gh-tray:focus-visible {
		transform: translateY(-0.28rem) scale(1.02);
		border-color: #f5a623;
		outline: none;
		box-shadow:
			0 0.36rem 0 #a86d1c,
			0 0.65rem 1rem rgba(30, 15, 30, 0.35),
			0 0 0 0.2rem rgba(245, 166, 35, 0.35);
	}

	.gh-tray:active:not(:disabled) {
		transform: translateY(0.1rem) scale(0.985);
		box-shadow:
			0 0.12rem 0 #8a5a34,
			0 0.2rem 0.4rem rgba(30, 15, 30, 0.3);
	}

	.gh-tray.hot {
		transform: translateY(-0.32rem) scale(1.04);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.35),
			0 0.6rem 1rem rgba(120, 70, 20, 0.35);
	}

	.gh-tray.hot::before {
		border-color: #f5a623;
		background-color: rgba(255, 244, 214, 0.65);
		animation: gh-drop-pulse 0.8s ease-in-out infinite;
	}

	@keyframes gh-drop-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}

	.gh-tray-drop {
		position: absolute;
		inset: 0.32rem;
		z-index: 1;
		border-radius: 0.72rem 0.72rem 0.85rem 0.85rem;
		box-shadow: inset 0 0 1.1rem rgba(245, 166, 35, 0.55);
		opacity: 0;
		pointer-events: none;
		transition: opacity 160ms ease;
	}

	.gh-tray.hot .gh-tray-drop {
		opacity: 1;
	}

	.gh-tray.good {
		z-index: 8;
		border-color: #f5a623;
		animation: no-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-tray.wrong {
		z-index: 8;
		animation: no-wobble 420ms ease-in-out 1;
	}

	.gh-tray-medal {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		font-size: 0.92rem;
		line-height: 1;
		color: #7a4a12;
		background: linear-gradient(180deg, #ffd977, #f5a623);
		border: 2px solid rgba(255, 255, 255, 0.75);
		box-shadow:
			0 0.15rem 0.25rem rgba(60, 30, 10, 0.25),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.5);
	}

	.gh-tray[data-option='old'] .gh-tray-medal {
		color: #33475b;
		background: linear-gradient(180deg, #d6e2ef, #93a8bd);
	}

	.gh-tray-word {
		z-index: 2;
		font-size: 1.45rem;
		color: #6b3f16;
	}

	.gh-tray-check {
		position: absolute;
		top: -0.6rem;
		right: -0.5rem;
		z-index: 10;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.16rem 0.35rem rgba(40, 80, 40, 0.3);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-tray-landed {
		position: absolute;
		right: 0.3rem;
		top: 50%;
		z-index: 3;
		width: 2.5rem;
		height: 2.2rem;
		transform: translateY(-50%) rotate(4deg);
		pointer-events: none;
		filter: drop-shadow(0 0.15rem 0.2rem rgba(80, 45, 20, 0.35));
		animation: gh-land-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gh-tray-landed :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	@keyframes gh-land-pop {
		from {
			opacity: 0;
			scale: 1.5;
		}
		to {
			opacity: 1;
			scale: 1;
		}
	}

	.gh-burst {
		top: 42%;
	}

	/* ── C — Starlight marquee (nm-) ───────────────────────────────────────── */
	.nm-stage {
		position: relative;
		background: linear-gradient(
			180deg,
			#0d1230 0%,
			#192052 22%,
			#2a2760 40%,
			#3c2d6e 54%,
			#221d4c 72%,
			#141638 100%
		);
		padding: 0.5rem 0.7rem 0.4rem;
		border-color: #4a4a8c;
	}

	.nm-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		border-radius: inherit;
		pointer-events: none;
	}

	.nm-sky {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(circle at 16% 10%, rgba(255, 224, 150, 0.32), transparent 30%),
			radial-gradient(circle at 84% 6%, rgba(120, 160, 255, 0.28), transparent 34%),
			linear-gradient(180deg, transparent 55%, rgba(5, 8, 25, 0.4));
	}

	.nm-stars {
		position: absolute;
		inset: 0;
	}

	.nm-star {
		position: absolute;
		left: var(--x);
		top: var(--y);
		width: var(--s, 0.3rem);
		height: var(--s, 0.3rem);
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: 0 0 0.5rem rgba(255, 240, 190, 0.9);
		animation: nm-star-twinkle 2.8s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	@keyframes nm-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			scale: 0.75;
		}
		50% {
			opacity: 1;
			scale: 1.15;
		}
	}

	.nm-moon {
		position: absolute;
		top: 0.9rem;
		right: 1.8rem;
		z-index: 1;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: transparent;
		box-shadow: -0.66rem 0.28rem 0 0 #ffe9a8;
		filter: drop-shadow(0 0 0.7rem rgba(255, 230, 150, 0.55));
		animation: nm-moon-float 5s ease-in-out infinite;
	}

	@keyframes nm-moon-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.28rem;
		}
	}

	.nm-cloud {
		position: absolute;
		z-index: 1;
		height: 0.85rem;
		border-radius: 999px;
		background: rgba(170, 180, 240, 0.16);
		animation: nm-cloud-drift 20s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.nm-cloud::before,
	.nm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.nm-cloud::before {
		width: 1.2rem;
		height: 1.2rem;
		left: 22%;
		bottom: 20%;
	}

	.nm-cloud::after {
		width: 0.9rem;
		height: 0.9rem;
		right: 22%;
		bottom: 28%;
	}

	.nm-cloud-1 {
		top: 2.3rem;
		left: 14%;
		width: 4.4rem;
	}

	@keyframes nm-cloud-drift {
		from {
			translate: -0.6rem 0;
		}
		to {
			translate: 0.8rem 0;
		}
	}

	.nm-skyline {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.7rem;
		height: 1.8rem;
		z-index: 1;
		background: #101536;
		opacity: 0.92;
		clip-path: polygon(
			0 100%,
			0 58%,
			9% 58%,
			9% 38%,
			15% 22%,
			21% 38%,
			21% 58%,
			31% 58%,
			31% 72%,
			44% 72%,
			44% 48%,
			50% 32%,
			56% 48%,
			56% 72%,
			69% 72%,
			69% 54%,
			75% 54%,
			75% 28%,
			79% 28%,
			79% 54%,
			90% 54%,
			90% 66%,
			100% 66%,
			100% 100%
		);
	}

	.nm-shop {
		position: relative;
		z-index: 2;
		margin: 3.6rem 0 0;
		padding: 2.55rem 0.95rem 1rem;
		border-radius: 1.2rem 1.2rem 0.6rem 0.6rem;
		border: 3px solid #3a3f78;
		background: linear-gradient(180deg, #2b3368 0%, #232a58 55%, #1b2147 100%);
		box-shadow:
			0 0.42rem 0 #111633,
			0 0.8rem 1.5rem rgba(4, 7, 22, 0.65),
			inset 0 0.14rem 0 rgba(140, 160, 255, 0.22);
	}

	.nm-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		border-radius: 0.9rem 0.9rem 0.3rem 0.3rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(160, 180, 255, 0.05) 0 2.8rem,
				rgba(10, 14, 40, 0.25) 2.8rem 2.87rem
			),
			radial-gradient(circle at 50% 42%, rgba(255, 205, 120, 0.18), transparent 62%);
		pointer-events: none;
	}

	.nm-roof {
		position: absolute;
		top: -0.44rem;
		left: -0.36rem;
		right: -0.36rem;
		height: 0.76rem;
		z-index: 6;
		border-radius: 0.55rem 0.55rem 0.3rem 0.3rem;
		background: linear-gradient(180deg, #4d56a8, #2a3266);
		border: 2px solid #1a1f48;
		box-shadow:
			0 0.14rem 0.3rem rgba(4, 7, 22, 0.55),
			inset 0 0.12rem 0 rgba(180, 190, 255, 0.3);
	}

	.nm-pelmet {
		position: absolute;
		top: 0.06rem;
		left: -0.3rem;
		right: -0.3rem;
		z-index: 7;
		display: flex;
		height: 1.35rem;
		overflow: hidden;
		border-radius: 0.7rem 0.7rem 0.25rem 0.25rem;
		border: 2px solid #8a6a2a;
		border-top: none;
		box-shadow: 0 0.22rem 0.45rem rgba(4, 7, 22, 0.5);
	}

	.nm-pelmet i {
		flex: 1;
		height: 100%;
		background: linear-gradient(180deg, #ffd977, #e09a24);
		clip-path: polygon(0 0, 100% 0, 100% 56%, 50% 100%, 0 56%);
	}

	.nm-pelmet i:nth-child(2n) {
		background: linear-gradient(180deg, #7a3a86, #4c245e);
	}

	.nm-sign {
		position: absolute;
		top: 1.72rem;
		left: 50%;
		z-index: 8;
		padding: 0.16rem 0.68rem 0.18rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #141a3f, #0d1230);
		border: 2px solid #ffd166;
		box-shadow:
			0 0 0.8rem rgba(255, 209, 102, 0.5),
			inset 0 0 0.4rem rgba(255, 209, 102, 0.2);
		transform: translateX(-50%);
	}

	.nm-sign-face {
		display: block;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #ffe9a8;
		text-shadow: 0 0 0.4rem rgba(255, 209, 102, 0.8);
		white-space: nowrap;
	}

	.nm-frame {
		position: relative;
		z-index: 4;
		width: min(23.5rem, 100%);
		margin: 1.3rem auto 0;
		padding: 0.8rem;
		border-radius: 2rem 2rem 1.1rem 1.1rem;
		background: linear-gradient(180deg, #3b2f6e, #261d4d);
		border: 2px solid #6b5bb8;
		box-shadow:
			0 0 0 0.16rem #1a1438,
			0 0.4rem 0 #140f30,
			0 0 2rem rgba(255, 205, 110, 0.22);
		transition: box-shadow 200ms ease;
	}

	.nm-frame.pull {
		box-shadow:
			0 0 0 0.16rem #1a1438,
			0 0.4rem 0 #140f30,
			0 0 2.8rem 0.45rem rgba(255, 205, 110, 0.55);
	}

	.nm-frame.good {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0 2.8rem 0.6rem rgba(255, 205, 110, 0.7),
			0 0.4rem 0 #140f30;
	}

	.nm-marquee {
		position: absolute;
		inset: 0;
		z-index: 6;
		pointer-events: none;
	}

	.nm-marquee i {
		position: absolute;
		display: block;
		width: 0.46rem;
		height: 0.46rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff7d6, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.5rem 0.14rem rgba(255, 214, 102, 0.8);
		animation: nm-bulb-chase 1.9s ease-in-out infinite;
		animation-delay: calc(var(--i) * -0.12s);
	}

	@keyframes nm-bulb-chase {
		0%,
		100% {
			opacity: 0.42;
			scale: 0.8;
		}
		50% {
			opacity: 1;
			scale: 1.15;
		}
	}

	.nm-window {
		position: relative;
		z-index: 2;
		height: 10.7rem;
		overflow: hidden;
		border-radius: 1.4rem 1.4rem 0.7rem 0.7rem;
		border: 0.3rem solid #d9a363;
		background: radial-gradient(circle at 50% 30%, #fff6d6, #ffe09a 45%, #ffbf6a 82%, #e8934a 100%);
		box-shadow:
			inset 0 0.4rem 0.8rem rgba(150, 90, 40, 0.35),
			0 0 1.8rem rgba(255, 200, 110, 0.45);
	}

	.nm-paper {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(200, 120, 60, 0.13) 0 1.1rem,
			transparent 1.1rem 2.2rem
		);
	}

	.nm-spotlight {
		position: absolute;
		left: 50%;
		top: 0;
		width: 16rem;
		height: 100%;
		transform: translateX(-50%);
		background: linear-gradient(180deg, rgba(255, 252, 235, 0.7), rgba(255, 244, 200, 0) 88%);
		clip-path: polygon(45% 0, 55% 0, 94% 100%, 6% 100%);
		animation: nm-spot-breathe 4s ease-in-out infinite;
	}

	@keyframes nm-spot-breathe {
		0%,
		100% {
			opacity: 0.72;
		}
		50% {
			opacity: 1;
		}
	}

	.nm-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		z-index: 2;
		width: 1.9rem;
		background: repeating-linear-gradient(90deg, #6d2757 0 0.4rem, #4f1a3f 0.4rem 0.75rem);
		box-shadow: 0 0 0.6rem rgba(60, 20, 50, 0.4);
	}

	.nm-curtain::after {
		content: '';
		position: absolute;
		top: 48%;
		left: 0;
		right: 0;
		height: 0.3rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffe08a, #d99a2b);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 30, 10, 0.4);
	}

	.nm-curtain-l {
		left: 0;
		border-bottom-right-radius: 1.2rem;
	}

	.nm-curtain-r {
		right: 0;
		border-bottom-left-radius: 1.2rem;
	}

	.nm-pedestal {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		z-index: 2;
		width: 9.6rem;
		height: 1.4rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.3rem 0.3rem;
		border: 2px solid #7c4a1e;
		background: linear-gradient(180deg, #f4c677, #cf8f45 65%, #a86a2f);
		box-shadow:
			0 0.18rem 0 #5c3514,
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.6);
	}

	.nm-item {
		position: absolute;
		left: calc(50% - 4.1rem);
		bottom: 1.65rem;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 8.2rem;
		height: 6.9rem;
		transform-origin: 50% 88%;
		filter: drop-shadow(0 0.35rem 0.4rem rgba(120, 60, 20, 0.45))
			drop-shadow(0 0 0.7rem rgba(255, 230, 160, 0.5));
	}

	.nm-item :global(.batch-scene-art) {
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.nm-item.hop {
		animation: no-item-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nm-glass {
		position: absolute;
		inset: 0;
		z-index: 4;
		pointer-events: none;
		background: linear-gradient(
			118deg,
			rgba(255, 255, 255, 0.42) 0 11%,
			transparent 11% 19%,
			rgba(255, 255, 255, 0.22) 19% 24%,
			transparent 24% 100%
		);
		box-shadow: inset 0 0 0 0.14rem rgba(255, 255, 255, 0.25);
	}

	.nm-glint {
		position: absolute;
		z-index: 5;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 2px;
		background: #fff8d8;
		box-shadow: 0 0 0.6rem #ffe08a;
		rotate: 45deg;
		animation: nm-twinkle 2.6s ease-in-out infinite;
		pointer-events: none;
	}

	.nm-glint-1 {
		top: 2.3rem;
		left: 24%;
	}

	.nm-glint-2 {
		top: 5.4rem;
		right: 21%;
		animation-delay: -1.3s;
	}

	@keyframes nm-twinkle {
		0%,
		100% {
			opacity: 0.3;
			scale: 0.75;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	.nm-bunny {
		position: absolute;
		left: 0.9rem;
		bottom: 0.45rem;
		z-index: 10;
		width: 3.4rem;
		height: 3.4rem;
		filter: drop-shadow(0 0.25rem 0.35rem rgba(5, 8, 25, 0.6))
			drop-shadow(0 0 0.4rem rgba(255, 220, 150, 0.35));
	}

	.nm-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nm-cabinet {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 1;
		height: 13.5rem;
		pointer-events: none;
		background: linear-gradient(
			180deg,
			rgba(10, 13, 38, 0) 0%,
			rgba(10, 13, 38, 0.5) 34%,
			rgba(7, 9, 26, 0.86) 100%
		);
	}

	.nm-cabinet::before {
		content: '';
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(140, 160, 255, 0.06) 1px, transparent 1px),
			linear-gradient(90deg, rgba(140, 160, 255, 0.05) 1px, transparent 1px);
		background-size: 2.8rem 1.6rem;
	}

	.nm-rail {
		position: relative;
		z-index: 8;
		display: block;
		height: 0.58rem;
		margin: 0.55rem 1.15rem -0.3rem;
		border-radius: 999px;
		border: 2px solid #7c4f16;
		background: linear-gradient(180deg, #ffe08a, #d99a2b 60%, #a86d1c);
		box-shadow:
			0 0.18rem 0 #5c3a10,
			0 0.3rem 0.5rem rgba(5, 8, 25, 0.5),
			inset 0 0.1rem 0 rgba(255, 245, 210, 0.6);
	}

	.nm-tags {
		position: relative;
		z-index: 9;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.1rem;
		max-width: 25rem;
		margin: 0.45rem auto 0;
		padding: 0 0.15rem 4.3rem;
	}

	.nm-tag {
		--cord: 1.35rem;
		position: relative;
		display: block;
		height: 5.5rem;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: grab;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}

	.nm-tag:disabled {
		cursor: default;
	}

	.nm-tag.good,
	.nm-tag.wrong {
		box-shadow: none;
		animation: none;
	}

	.nm-grommet {
		position: absolute;
		top: -0.5rem;
		left: 50%;
		z-index: 4;
		width: 0.76rem;
		height: 0.76rem;
		margin-left: -0.38rem;
		border-radius: 50%;
		border: 3px solid #ffd166;
		background: #1b2048;
		box-shadow:
			0 0 0.35rem rgba(255, 209, 102, 0.6),
			inset 0 0.1rem 0.15rem rgba(0, 0, 0, 0.55);
		pointer-events: none;
	}

	.nm-cord {
		position: absolute;
		top: 0;
		left: 50%;
		z-index: 1;
		width: 3px;
		height: calc(var(--cord) + var(--pull, 0px));
		margin-left: -1.5px;
		border-radius: 2px;
		background: repeating-linear-gradient(180deg, #f5d9a0 0 0.22rem, #b98a5a 0.22rem 0.44rem);
		box-shadow: 0 0 0.3rem rgba(255, 220, 150, 0.25);
		pointer-events: none;
		transition: height 200ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.nm-bead {
		position: absolute;
		top: calc(var(--cord) + var(--pull, 0px) - 0.28rem);
		left: 50%;
		z-index: 5;
		width: 0.6rem;
		height: 0.6rem;
		margin-left: -0.3rem;
		border-radius: 50%;
		border: 2px solid #8a5310;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #f5a623 60%, #b4651a);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.4);
		pointer-events: none;
		transition: top 200ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.nm-tag.pulling .nm-cord,
	.nm-tag.pulling .nm-bead {
		transition: none;
	}

	.nm-body {
		position: absolute;
		top: var(--cord);
		left: 0;
		right: 0;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.32rem;
		min-height: 3.95rem;
		padding: 0.45rem 0.7rem 0.5rem 1.7rem;
		border-radius: 0.8rem 1.05rem 1.05rem 0.8rem;
		border: 2px solid #6b5bb8;
		background: linear-gradient(180deg, #3c387c 0%, #2b2862 55%, #221f52 100%);
		color: #fff3d6;
		box-shadow:
			0 0.26rem 0 #141133,
			0 0.45rem 0.8rem rgba(5, 8, 25, 0.55),
			inset 0 0.1rem 0 rgba(170, 180, 255, 0.28);
		cursor: grab;
		will-change: transform;
		transform: translateY(var(--pull, 0px));
		transition: transform 200ms cubic-bezier(0.3, 1.4, 0.5, 1);
	}

	.nm-tag.pulling .nm-body {
		cursor: grabbing;
		transition: none;
	}

	.nm-tag:hover:not(:disabled):not(.pulling) .nm-body,
	.nm-tag:focus-visible .nm-body {
		border-color: #ffd166;
		box-shadow:
			0 0.34rem 0 #141133,
			0 0.6rem 1rem rgba(5, 8, 25, 0.6),
			0 0 0 0.2rem rgba(255, 209, 102, 0.35);
	}

	.nm-tag:focus-visible {
		outline: none;
	}

	.nm-tag:hover:not(:disabled):not(.pulling) .nm-body {
		translate: 0 -0.22rem;
	}

	.nm-tag.pulling .nm-body {
		border-color: #ffd166;
		box-shadow:
			0 0.3rem 0 #141133,
			0 0.55rem 0.9rem rgba(5, 8, 25, 0.6),
			0 0 1.2rem rgba(255, 209, 102, 0.45);
	}

	.nm-tag.armed .nm-body {
		border-color: #ffd166;
		background: linear-gradient(180deg, #ffe9a8, #f5c25a 60%, #e8a83a);
		color: #4a2f08;
		box-shadow:
			0 0.26rem 0 #9a6420,
			0 0 0 0.24rem #ffd166,
			0 0 0 0.46rem rgba(255, 209, 102, 0.35),
			0 0 1.8rem rgba(255, 209, 102, 0.7);
		animation: nm-armed-pulse 0.7s ease-in-out infinite;
	}

	@keyframes nm-armed-pulse {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.045;
		}
	}

	.nm-tag.armed .nm-word {
		color: #4a2f08;
		text-shadow: none;
	}

	.nm-tag.armed .nm-body-hole {
		background: #8a5310;
		box-shadow:
			inset 0 0.08rem 0.14rem rgba(0, 0, 0, 0.5),
			0 0 0 2px rgba(255, 255, 255, 0.55);
	}

	.nm-body-hole {
		position: absolute;
		left: 0.56rem;
		top: 50%;
		width: 0.62rem;
		height: 0.62rem;
		margin-top: -0.31rem;
		border-radius: 50%;
		background: #12102e;
		box-shadow:
			inset 0 0.08rem 0.14rem rgba(0, 0, 0, 0.7),
			0 0 0 2px rgba(255, 209, 102, 0.5);
		pointer-events: none;
	}

	.nm-word {
		font-size: 1.35rem;
		color: #fff3d6;
		text-shadow: 0 1px 0 rgba(0, 0, 0, 0.35);
	}

	.nm-meter {
		width: 3.4rem;
		height: 0.34rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.16);
		overflow: hidden;
		pointer-events: none;
	}

	.nm-meter i {
		display: block;
		height: 100%;
		width: calc(var(--p, 0) * 100%);
		border-radius: inherit;
		background: linear-gradient(90deg, #f5a623, #ffe08a);
		transition: width 80ms linear;
	}

	.nm-tag.good .nm-body {
		border-color: #f5a623;
		background: linear-gradient(180deg, #ffe9b5, #f5c25a);
		color: #6b3f0c;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #9a6420;
		animation: no-good-pop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nm-tag.good .nm-word {
		color: #6b3f0c;
		text-shadow: none;
	}

	.nm-tag.good .nm-meter i {
		width: 100%;
	}

	.nm-tag.good .nm-body-hole {
		background: #fff7e0;
	}

	.nm-tag.good,
	.nm-tag.wrong {
		z-index: 10;
	}

	.nm-tag.wrong .nm-body {
		border-color: #e4574f;
		background: linear-gradient(180deg, #6a3050, #4a2340);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0 1rem rgba(228, 87, 79, 0.45);
		animation: no-wobble 420ms ease-in-out 1;
	}

	.nm-check {
		position: absolute;
		top: -0.55rem;
		right: -0.45rem;
		z-index: 12;
		display: grid;
		place-items: center;
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		border: 3px solid #fff7ec;
		box-shadow: 0 0.15rem 0.35rem rgba(0, 0, 0, 0.4);
		animation: sw-check-pop 360ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nm-burst {
		top: 46%;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.no-win-art {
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
		animation: sw-check-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.no-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.no-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.no-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.no-win-stars span:nth-child(2) {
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
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.no-prompt {
			font-size: 1.32rem;
		}

		.no-helper {
			font-size: 0.84rem;
		}

		.no-stage {
			border-radius: 1.15rem;
		}

		.no-option.good {
			box-shadow:
				0 0 0 0.2rem #f5a623,
				0 0 0 0.36rem rgba(245, 166, 35, 0.3),
				0 0.3rem 0.6rem rgba(140, 90, 20, 0.25);
		}

		.no-option.wrong {
			box-shadow:
				0 0 0 0.2rem #e4574f,
				0 0 0 0.36rem rgba(228, 87, 79, 0.26);
		}

		/* A — sunny storefront */
		.sw-stage {
			padding: 0.3rem 0.45rem 0.7rem;
		}

		.sw-sun {
			top: 0.35rem;
			left: 0.7rem;
		}

		.sw-sun :global(.lumi-sun) {
			width: 2rem !important;
			height: 2rem !important;
		}

		.sw-cloud-1 {
			top: 1.5rem;
			left: 24%;
			width: 3.4rem;
			height: 0.85rem;
		}

		.sw-cloud-2 {
			top: 1rem;
			right: 17%;
			width: 2.7rem;
			height: 0.7rem;
		}

		.sw-cloud-3 {
			display: none;
		}

		.sw-shop {
			margin-top: 1.9rem;
			padding: 2.05rem 0.55rem 0.95rem;
			border-radius: 1.05rem 1.05rem 0.6rem 0.6rem;
			border-width: 2px;
		}

		.sw-roof {
			top: -0.62rem;
			left: -0.3rem;
			right: -0.3rem;
			height: 0.82rem;
		}

		.sw-awning {
			top: 0.14rem;
			left: -0.26rem;
			right: -0.26rem;
			height: 1.3rem;
			background: repeating-linear-gradient(90deg, #f5a623 0 1.2rem, #fff7ec 1.2rem 2.4rem);
		}

		.sw-valance {
			top: 1.4rem;
			left: -0.26rem;
			right: -0.26rem;
			height: 0.6rem;
		}

		.sw-valance i {
			height: 0.6rem;
		}

		.sw-bunny {
			top: 1.62rem;
			left: 0.4rem;
			width: 2.75rem;
			height: 2.75rem;
		}

		.sw-bunny-apron {
			width: 1.55rem;
			height: 1rem;
			border-width: 1.5px;
		}

		.sw-bunny-apron::after {
			bottom: 0.18rem;
			width: 0.42rem;
			height: 0.3rem;
		}

		.sw-bunny-shadow {
			width: 2.2rem;
			height: 0.45rem;
		}

		.sw-sign {
			top: 1.82rem;
			right: 0.45rem;
		}

		.sw-sign-board {
			padding: 0.14rem 0.38rem 0.16rem;
			gap: 0.18rem;
		}

		.sw-sign-star {
			font-size: 0.56rem;
		}

		.sw-sign-face {
			font-size: 0.48rem;
			letter-spacing: 0.03em;
		}

		.sw-sign-chain {
			top: -0.8rem;
			height: 0.8rem;
			box-shadow:
				0.38rem 0 0 #a67a4c,
				-0.38rem 0 0 #a67a4c;
		}

		.sw-window {
			width: 100%;
			height: 8.6rem;
			margin-top: 3.9rem;
			border-width: 0.26rem;
			border-radius: 1.05rem 1.05rem 0.75rem 0.75rem;
		}

		.sw-paper {
			border-radius: 0.85rem 0.85rem 0.5rem 0.5rem;
		}

		.sw-paper::after {
			bottom: 1.5rem;
		}

		.sw-pendant {
			height: 2.1rem;
		}

		.sw-pendant-shade {
			top: 0.5rem;
			width: 1.25rem;
			height: 0.56rem;
			margin-left: -0.625rem;
		}

		.sw-pendant-glow {
			top: 1rem;
			width: 2rem;
			height: 2.2rem;
			margin-left: -1rem;
		}

		.sw-shelf {
			left: 0.5rem;
			right: 0.5rem;
			bottom: 1.8rem;
			height: 0.24rem;
		}

		.sw-pedestal {
			width: 7.9rem;
			height: 1.12rem;
			border-radius: 0.4rem 0.4rem 0.25rem 0.25rem;
		}

		.sw-item {
			left: calc(50% - 3.3rem);
			bottom: 0.9rem;
			width: 6.6rem;
			height: 5.6rem;
		}

		.sw-glint-1 {
			top: 2.1rem;
			left: 18%;
		}

		.sw-glint-2 {
			top: 4.1rem;
			right: 12%;
		}

		.sw-sill {
			width: 106%;
			height: 0.58rem;
		}

		.sw-bush {
			width: 2.3rem;
			height: 1.45rem;
		}

		.sw-bush-1 {
			left: 0.05rem;
		}

		.sw-bush-1::before {
			left: -0.3rem;
		}

		.sw-bush-2 {
			right: 0.05rem;
			width: 1.9rem;
			height: 1.25rem;
		}

		.sw-bush-2::after {
			right: -0.3rem;
			width: 1.1rem;
			height: 0.9rem;
		}

		.sw-pavement {
			height: 6.6rem;
		}

		.sw-tags {
			gap: 0.6rem;
			margin-top: 1.85rem;
			padding: 0 0.05rem;
		}

		.sw-tag {
			min-height: 3.7rem;
			padding: 0.4rem 0.45rem 0.45rem 1.6rem;
			border-radius: 0.6rem 1rem 1rem 0.6rem;
		}

		.sw-tag-string {
			left: 0.78rem;
			top: -1.85rem;
			height: 1.85rem;
		}

		.sw-tag-hole {
			left: 0.42rem;
			width: 0.55rem;
			height: 0.55rem;
		}

		.sw-tag-word {
			font-size: 1.12rem;
			padding-left: 0.1rem;
		}

		.sw-window-check {
			width: 1.5rem;
			height: 1.5rem;
			font-size: 0.82rem;
			top: -0.55rem;
			right: -0.4rem;
		}

		/* B — golden-hour display */
		.gh-stage {
			padding: 0.3rem 0.45rem 0.8rem;
		}

		.gh-sun {
			top: 0.35rem;
			right: 14%;
			width: 3.4rem;
			height: 3.4rem;
		}

		.gh-sun-halo {
			inset: -0.9rem;
		}

		.gh-cloud-1 {
			top: 1.2rem;
			left: 5%;
			width: 3rem;
			height: 0.72rem;
		}

		.gh-cloud-2 {
			top: 1.5rem;
			left: 36%;
			width: 2.3rem;
			height: 0.58rem;
		}

		.gh-cloud-3 {
			display: none;
		}

		.gh-roofs {
			top: 2.35rem;
			height: 1.3rem;
		}

		.gh-stringlights {
			height: 2rem;
			padding: 0 0.2rem;
		}

		.gh-stringlights::before {
			height: 0.8rem;
		}

		.gh-stringlights i {
			width: 0.46rem;
			height: 0.46rem;
			margin-top: calc(0.2rem + var(--sag, 0rem) * 0.62);
		}

		.gh-shop {
			margin-top: 2.95rem;
			padding: 2.15rem 0.55rem 0.9rem;
			border-radius: 1.05rem 1.05rem 0.6rem 0.6rem;
			border-width: 2px;
		}

		.gh-cornice {
			top: -0.4rem;
			height: 0.62rem;
		}

		.gh-awning {
			height: 1.22rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.1rem, #fff0dc 1.1rem 2.2rem);
		}

		.gh-valance {
			top: 1.2rem;
			height: 0.56rem;
		}

		.gh-valance i {
			height: 0.56rem;
		}

		.gh-sign {
			top: 1.42rem;
			padding: 0.12rem 0.52rem 0.14rem;
		}

		.gh-sign-face {
			font-size: 0.52rem;
			letter-spacing: 0.07em;
		}

		.gh-window {
			width: 100%;
			height: 8.5rem;
			margin-top: 1.1rem;
			border-radius: 1.2rem 1.2rem 0.7rem 0.7rem;
		}

		.gh-window-bg {
			border-width: 0.26rem;
			border-radius: 1.2rem 1.2rem 0.7rem 0.7rem;
		}

		.gh-window-bg::after {
			bottom: 1.55rem;
		}

		.gh-spot {
			width: 10rem;
		}

		.gh-spot::before {
			width: 1.9rem;
			height: 0.38rem;
		}

		.gh-spot-cone {
			width: 10rem;
			height: 7.8rem;
			margin-left: -5rem;
		}

		.gh-pedestal {
			bottom: 0.4rem;
			width: 6.6rem;
			height: 0.95rem;
		}

		.gh-velvet {
			bottom: 1.12rem;
			width: 7.8rem;
			height: 1.25rem;
		}

		.gh-slot-ghost,
		.gh-item {
			left: calc(50% - 3rem);
			bottom: 1.55rem;
			width: 6rem;
			height: 5.2rem;
		}

		.gh-glint-1 {
			top: 2rem;
			left: 17%;
		}

		.gh-glint-2 {
			top: 4.3rem;
			right: 13%;
		}

		.gh-bunny {
			right: 0.25rem;
			bottom: 1.75rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.gh-sill {
			width: 106%;
			height: 0.6rem;
		}

		.gh-spill {
			height: 0.9rem;
		}

		.gh-counter {
			height: 0.7rem;
			margin: 0.2rem 0.2rem 0;
		}

		.gh-trays {
			gap: 0.55rem;
			margin-top: 0.95rem;
			padding: 0 0.05rem;
		}

		.gh-tray {
			gap: 0.35rem;
			min-height: 4rem;
			padding: 0.5rem 0.4rem 0.55rem;
			border-radius: 0.8rem 0.8rem 0.95rem 0.95rem;
		}

		.gh-tray-medal {
			width: 1.7rem;
			height: 1.7rem;
			font-size: 0.78rem;
		}

		.gh-tray.good .gh-tray-medal {
			display: none;
		}

		.gh-tray-word {
			font-size: 1.15rem;
		}

		.gh-tray-landed {
			right: 0.2rem;
			width: 1.9rem;
			height: 1.7rem;
		}

		.gh-tray.good {
			padding-right: 1.9rem;
			padding-left: 0.35rem;
		}

		.gh-tray-check {
			width: 1.4rem;
			height: 1.4rem;
			font-size: 0.78rem;
			top: -0.5rem;
			right: -0.4rem;
		}

		/* C — starlight marquee */
		.nm-stage {
			padding: 0.3rem 0.45rem 0.3rem;
		}

		.nm-moon {
			top: 0.6rem;
			right: 1.1rem;
			width: 1.7rem;
			height: 1.7rem;
			box-shadow: -0.48rem 0.2rem 0 0 #ffe9a8;
		}

		.nm-cloud-1 {
			top: 1.5rem;
			left: 10%;
			width: 3rem;
			height: 0.65rem;
		}

		.nm-skyline {
			top: 2rem;
			height: 1.2rem;
		}

		.nm-shop {
			margin-top: 2.85rem;
			padding: 2.05rem 0.45rem 0.85rem;
			border-radius: 1.05rem 1.05rem 0.55rem 0.55rem;
			border-width: 2px;
		}

		.nm-roof {
			top: -0.38rem;
			height: 0.6rem;
		}

		.nm-pelmet {
			height: 1.1rem;
		}

		.nm-sign {
			top: 1.36rem;
			padding: 0.1rem 0.48rem 0.12rem;
		}

		.nm-sign-face {
			font-size: 0.48rem;
			letter-spacing: 0.04em;
		}

		.nm-frame {
			width: 100%;
			margin-top: 1.05rem;
			padding: 0.58rem;
			border-radius: 1.5rem 1.5rem 0.85rem 0.85rem;
		}

		.nm-marquee i {
			width: 0.34rem;
			height: 0.34rem;
		}

		.nm-window {
			height: 8.2rem;
			border-width: 0.24rem;
			border-radius: 1.05rem 1.05rem 0.55rem 0.55rem;
		}

		.nm-spotlight {
			width: 11rem;
		}

		.nm-curtain {
			width: 1.2rem;
		}

		.nm-pedestal {
			bottom: 0.28rem;
			width: 7rem;
			height: 1rem;
		}

		.nm-item {
			left: calc(50% - 3rem);
			bottom: 1.15rem;
			width: 6rem;
			height: 5.15rem;
		}

		.nm-glint-1 {
			top: 1.8rem;
			left: 19%;
		}

		.nm-glint-2 {
			top: 3.9rem;
			right: 16%;
		}

		.nm-bunny {
			left: 0.3rem;
			bottom: 0.35rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.nm-cabinet {
			height: 11rem;
		}

		.nm-rail {
			height: 0.5rem;
			margin: 0.45rem 0.85rem -0.26rem;
		}

		.nm-tags {
			gap: 0.6rem;
			margin-top: 0.35rem;
			padding: 0 0.05rem 3.9rem;
		}

		.nm-tag {
			--cord: 1.1rem;
			height: 4.75rem;
		}

		.nm-body {
			gap: 0.24rem;
			min-height: 3.4rem;
			padding: 0.36rem 0.45rem 0.4rem 1.3rem;
			border-radius: 0.65rem 0.9rem 0.9rem 0.65rem;
		}

		.nm-body-hole {
			left: 0.4rem;
			width: 0.5rem;
			height: 0.5rem;
			margin-top: -0.25rem;
		}

		.nm-word {
			font-size: 1.12rem;
		}

		.nm-meter {
			width: 2.6rem;
			height: 0.28rem;
		}

		.nm-bead {
			width: 0.5rem;
			height: 0.5rem;
			margin-left: -0.25rem;
		}

		.no-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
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
		.proto-shell :global(*),
		.proto-shell :global(*)::before,
		.proto-shell :global(*)::after {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.no-burst {
			display: none !important;
		}

		.no-option.good,
		.no-option.wrong,
		.sw-bunny.hop,
		.gh-bunny.hop,
		.nm-bunny.hop,
		.sw-item.hop,
		.gh-item.hop,
		.gh-item.wrong,
		.nm-item.hop,
		.sw-tag.good,
		.gh-tray.good,
		.nm-tag.good .nm-body,
		.nm-tag.wrong .nm-body {
			transform: none !important;
		}

		.gh-item.lifted,
		.sw-tag.lifted,
		.nm-body {
			transform: translate(var(--dx, 0px), var(--dy, 0px));
		}

		.gh-item.lifted {
			scale: 1.04;
		}

		.sw-tag.lifted {
			transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.03);
		}

		.nm-body {
			transform: translateY(var(--pull, 0px));
		}
	}
</style>
