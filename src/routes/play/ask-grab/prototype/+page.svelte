<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Ask or grab redesign, round 2 (playground pick iterations).
	 *
	 * Round 1 picked A Playground pick. Round 2 iterates three concrete interaction +
	 * sticker/UI takes over the same four demo boards mirroring the level ladder
	 * (levels 1, 4, 7, 10), reusing only shared BatchSceneArt (game="ask-grab"
	 * scenes), BunnyFace (face.happy), FruitArt (apple + watermelon on the win
	 * card), Confetti and LumiSun:
	 *   A Sunny slide (pl-)      — morning playground, tap a card or drag it up onto the easel.
	 *   B Golden hour pull (gh-) — sunset playground, tap a ribbon card or pull it down.
	 *   C Night lights (nl-)     — moonlit playground, tap an orb or drag it to the lantern.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_SCENES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type AskGrabDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/ask-grab-prototype.js';
	import { ASK_GRAB_ROUNDS, type AskGrabId } from '#lib/ask-grab.js';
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
	const DRAG_DISTANCE = 44;
	const DRAG_SLOP = 8;

	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const LIGHTS = [0, 1, 2, 3, 4, 5, 6];
	const FIREFLIES = [0, 1, 2, 3];

	const STAGE_CLASS: Record<PrototypeMechanicKey, string> = {
		A: 'pl-stage',
		B: 'gh-stage',
		C: 'nl-stage'
	};
	const OPTION_CLASS: Record<PrototypeMechanicKey, string> = {
		A: 'pl-card',
		B: 'gh-card',
		C: 'nl-orb'
	};

	type DragState = {
		option: AskGrabId;
		dx: number;
		dy: number;
		gx: number;
		gy: number;
		ready: boolean;
		pull: number;
	};

	let iteration = $state<PrototypeMechanicKey>('A');
	let ready = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/ask-grab', { locale }));
	const stageClass = $derived(STAGE_CLASS[iteration]);

	// ── Shared round state (all three iterations use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<AskGrabId | null>(null);
	let wrongValue = $state<AskGrabId | null>(null);
	let misses = $state(0);

	// ── Drag state (tap always works; pointer drag adds the rich gesture) ──────
	let drag = $state<DragState | null>(null);
	let stageEl = $state<HTMLDivElement | null>(null);
	let pointer: {
		id: number;
		option: AskGrabId;
		x: number;
		y: number;
		moved: boolean;
	} | null = null;
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.askgrab_prompt());
	const hintText = $derived(m.askgrab_hint());
	const goalText = $derived(m.askgrab_desc());

	function optionLabel(value: AskGrabId): string {
		return value === 'ask' ? m.askgrab_ask() : m.askgrab_grab();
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

	function resetDrag(): void {
		pointer = null;
		drag = null;
		suppressClickUntil = 0;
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
		resetDrag();
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: AskGrabId): void {
		if (!alive || done || feedback !== null) return;
		pointer = null;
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

	// ── Pointer drag: A drag-up to easel, B pull-down, C drag to lantern ───────
	function inZone(selector: string, x: number, y: number, margin: number): boolean {
		const el = stageEl?.querySelector(selector);
		if (!el) return false;
		const r = el.getBoundingClientRect();
		return (
			x >= r.left - margin && x <= r.right + margin && y >= r.top - margin && y <= r.bottom + margin
		);
	}

	function evaluateDrag(
		option: AskGrabId,
		x: number,
		y: number,
		dx: number,
		dy: number
	): { ready: boolean; pull: number } {
		void option;
		if (iteration === 'A') {
			const pull = Math.max(0, Math.min(1, -dy / DRAG_DISTANCE));
			const overEasel = inZone('.pl-frame', x, y, 14);
			return { ready: overEasel || dy <= -DRAG_DISTANCE, pull };
		}
		if (iteration === 'B') {
			const pull = Math.max(0, Math.min(1, dy / DRAG_DISTANCE));
			return { ready: dy >= DRAG_DISTANCE, pull };
		}
		const pull = Math.max(0, Math.min(1, -dy / DRAG_DISTANCE));
		return { ready: inZone('.nl-lantern', x, y, 34), pull };
	}

	function dragStyle(option: AskGrabId): string | undefined {
		if (!drag || drag.option !== option) return undefined;
		return `--dx:${drag.dx.toFixed(1)}px; --dy:${drag.dy.toFixed(1)}px; --pull:${drag.pull.toFixed(3)};`;
	}

	function onOptionDown(event: PointerEvent, option: AskGrabId): void {
		if (!alive || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointer = { id: event.pointerId, option, x: event.clientX, y: event.clientY, moved: false };
		suppressClickUntil = 0;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
	}

	function onOptionMove(event: PointerEvent, option: AskGrabId): void {
		if (!pointer || pointer.id !== event.pointerId || pointer.option !== option) return;
		if (done || feedback !== null) return;
		const dx = event.clientX - pointer.x;
		const dy = event.clientY - pointer.y;
		if (!pointer.moved) {
			if (Math.hypot(dx, dy) < DRAG_SLOP) return;
			pointer.moved = true;
		}
		const verdict = evaluateDrag(option, event.clientX, event.clientY, dx, dy);
		const stageRect = stageEl?.getBoundingClientRect();
		const gx = stageRect ? event.clientX - stageRect.left : 0;
		const gy = stageRect ? event.clientY - stageRect.top : 0;
		drag = { option, dx, dy, gx, gy, ready: verdict.ready, pull: verdict.pull };
		if (event.cancelable) event.preventDefault();
	}

	function onOptionUp(event: PointerEvent, option: AskGrabId): void {
		void option;
		if (!pointer) {
			// Reset or a variant switch cleared the drag while the pointer was down:
			// swallow the synthetic click that follows this release.
			suppressClickUntil = performance.now() + 400;
			return;
		}
		if (pointer.id !== event.pointerId || pointer.option !== option) return;
		const p = pointer;
		const dx = event.clientX - p.x;
		const dy = event.clientY - p.y;
		pointer = null;
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			/* pointer capture is best-effort */
		}
		if (!p.moved) {
			drag = null;
			return;
		}
		const verdict = evaluateDrag(option, event.clientX, event.clientY, dx, dy);
		drag = null;
		suppressClickUntil = performance.now() + 400;
		if (verdict.ready) answer(option);
	}

	function onOptionCancel(event: PointerEvent): void {
		if (!pointer || pointer.id !== event.pointerId) return;
		pointer = null;
		drag = null;
		suppressClickUntil = performance.now() + 400;
	}

	function onOptionClick(event: MouseEvent, option: AskGrabId): void {
		if (suppressClickUntil > performance.now()) {
			suppressClickUntil = 0;
			event.preventDefault();
			return;
		}
		answer(option);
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
			/* URL sync is best-effort in the prototype */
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
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) iteration = variant;
		} catch {
			/* keep variant A when the URL cannot be read */
		}
		start();
		ready = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: AskGrabDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} / options ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${current.scene} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${picked} ✓`
				: wrongActive && picked !== null
					? `${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks()}
	<span class="ag-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ag-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet optIcon()}
	<span class="ag-opt-icon" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ag-done" data-variant={cfg.key}>
		<Confetti />
		<span class="ag-win-kicker">Level 10 · {cfg.label} · 4 / 4</span>
		<div class="ag-win-art" aria-hidden="true">
			<span class="ag-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ag-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<div class="ag-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<button class="btn ag-replay" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Ask or grab redesign round 2 (playground pick iterations)</title>
</svelte:head>

<div class="proto-shell" data-ready={ready}>
	<div class="proto-topbar">
		<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>
		<span class="proto-topnote">Round 2 · three takes on A Playground pick</span>
	</div>

	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Ask or grab — playground pick iterations</h1>
		<p>
			Round 1 picked <strong>A Playground pick</strong>. Round 2 iterates that mechanic in three
			concrete interaction + sticker/UI takes over the same four demo boards mirroring the level
			ladder (levels 1, 4, 7, 10), derived from
			<code>ASK_GRAB_LEVELS</code>
			/
			<code>pickRounds</code>
			/
			<code>SCENE_ANSWER</code>
			and validated at load (<code>validateDemoBoards()</code> throws on drift):
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			Learning goal: <strong>{goalText}</strong> with localized prompt
			<code>askgrab_prompt</code>
			<strong class="proto-prompt">“{promptText}”</strong>, hint
			<code>askgrab_hint</code>
			<strong class="proto-hint">“{hintText}”</strong> and answers
			<code>askgrab_ask</code>
			/ <code>askgrab_grab</code>
			(<strong>“{m.askgrab_ask()}”</strong>
			/
			<strong>“{m.askgrab_grab()}”</strong>).
			<strong>A Sunny slide</strong>
			— morning playground: bright sky with LumiSun, clouds, slide, swing, hopscotch and Bunny; the scene
			sits on a wooden easel. Tap a card, or drag it up onto the easel (44 px threshold, snap-back cancel).
			<strong>B Golden hour pull</strong>
			— sunset playground: low sun, long shadows, kites and Bunny; the scene hangs from a beam above two
			tall ribbon cards. Tap a card, or pull its handle down 44 px.
			<strong>C Night lights</strong>
			— moonlit playground: crescent moon, stars, fairy lights, fireflies and a glowing paper lantern;
			the scene glows in a night frame. Tap an orb, or drag it to the lantern. Each picture carries a
			localized <code>shapes_hint_this</code> “{m.shapes_hint_this()}” sticker tag. Every right
			answer gives localized <code>correctTap</code>
			“{m.correctTap()}”, <code>playSfx('correct')</code>, a ✓ badge, 6 sparks, a character hop and
			a 1040 ms honey-pip hold (the hold pip waits 140 ms, fills, and the board advances when the
			hold ends); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” with a coral wobble and a 900 ms lock (misses counted, no fail state). The
			4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon in a dashed frame, 3 stars, localized
			<code>levelComplete</code>
			/
			<code>cheer</code>
			/
			<code>replay</code>
			and Play again. Shared art only: <code>BatchSceneArt</code> (<code>game="ask-grab"</code>
			scenes),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon),
			<code>LumiSun</code> and <code>Confetti</code> — no new art keys or messages. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Ask or grab playground pick iterations">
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
				<div class="ag-head">
					<h2 class="proto-title">{m.askgrab_name()}</h2>
					<div class="pips ag-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip ag-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
				</div>
				<p class="ag-goal">{goalText}</p>
				<p class="ag-prompt">{promptText}</p>
				<p class="ag-hint">{hintText}</p>
			{/if}

			<!-- ── Stage (variant class + hooks) ───────────────────────────── -->
			<div
				bind:this={stageEl}
				class="ag-stage {stageClass}"
				data-ready={ready}
				data-variant={iteration}
				data-gesture={active.gesture}
				data-drag-target={iteration === 'A' ? 'easel' : iteration === 'B' ? 'pull' : 'lantern'}
				data-board={board + 1}
				data-level={current.level}
				data-phase={done ? 'done' : 'answer'}
				data-scene={current.scene}
				data-answer={current.answer}
				data-options={current.options.join(',')}
				data-feedback={done ? '' : (feedback ?? '')}
				data-dragging={drag?.option ?? ''}
				data-drag-ready={drag?.ready ? 'true' : 'false'}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if iteration === 'A'}
					<!-- ── A — Sunny slide (morning playground, tap or drag up) ── -->
					<div class="pl-scene" aria-hidden="true">
						<span class="pl-sky-glow"></span>
						<span class="pl-lumi"><LumiSun size="3.6rem" /></span>
						<span class="pl-cloud pl-cloud-1"></span>
						<span class="pl-cloud pl-cloud-2"></span>
						<span class="pl-cloud pl-cloud-3"></span>
						<span class="pl-hill pl-hill-1"></span>
						<span class="pl-hill pl-hill-2"></span>
						<span class="pl-hill pl-hill-3"></span>
						<span class="pl-ground"></span>
						<span class="pl-tree pl-tree-1"></span>
						<span class="pl-tree pl-tree-2"></span>
						<span class="pl-butterfly pl-butterfly-1"></span>
						<span class="pl-butterfly pl-butterfly-2"></span>
					</div>
					<div class="pl-top">
						<span class="pl-swing" aria-hidden="true">
							<i class="pl-swing-top"></i>
							<i class="pl-swing-rope"></i>
							<i class="pl-swing-seat"></i>
						</span>
						<span class="pl-slide" aria-hidden="true">
							<i class="pl-slide-ladder"></i>
							<i class="pl-slide-top"></i>
							<i class="pl-slide-chute"></i>
							<i class="pl-slide-foot"></i>
						</span>
						<span class="pl-flower pl-flower-1" aria-hidden="true"></span>
						<span class="pl-flower pl-flower-2" aria-hidden="true"></span>
						<span class="pl-flower pl-flower-3" aria-hidden="true"></span>
						<span class="pl-hopscotch" aria-hidden="true"><i>1</i><i>2</i><i>3</i><i>4</i></span>
						<div class="pl-easel">
							<span class="pl-easel-leg pl-easel-leg-l" aria-hidden="true"></span>
							<span class="pl-easel-leg pl-easel-leg-r" aria-hidden="true"></span>
							<span class="pl-easel-tray" aria-hidden="true"></span>
							<div
								class="pl-frame"
								class:good={correct}
								class:drop-hot={drag !== null}
								data-dropzone="easel"
							>
								<span class="pl-tape" aria-hidden="true"></span>
								<div class="ag-art pl-art">
									<BatchSceneArt game="ask-grab" scene={current.scene} />
								</div>
								<span class="ag-frame-tag">{m.shapes_hint_this()}</span>
								{#if correct}<span class="ag-ribbon" aria-hidden="true"></span>{/if}
							</div>
						</div>
						<div class="pl-bunny" class:hop={correct} aria-hidden="true">
							<span class="pl-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
					</div>
					<div class="ag-options pl-options" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === wrongValue}
							<button
								type="button"
								class="ag-option pl-card"
								class:good={chosen}
								class:wrong={bad}
								class:dragging={drag?.option === option}
								class:drag-ready={drag?.option === option && drag.ready}
								data-option={option}
								data-kind={option}
								data-index={index}
								data-drag-state={drag?.option === option
									? drag.ready
										? 'ready'
										: 'dragging'
									: 'idle'}
								aria-label={optionLabel(option)}
								disabled={feedback !== null}
								style={dragStyle(option)}
								onpointerdown={(e) => onOptionDown(e, option)}
								onpointermove={(e) => onOptionMove(e, option)}
								onpointerup={(e) => onOptionUp(e, option)}
								onpointercancel={onOptionCancel}
								onclick={(e) => onOptionClick(e, option)}
							>
								<span class="pl-grip" aria-hidden="true"><i></i><i></i><i></i></span>
								{@render optIcon()}
								<span class="ag-opt-word">{optionLabel(option)}</span>
								{#if chosen}
									<span class="ag-tick" aria-hidden="true">✓</span>
									{@render sparks()}
								{/if}
							</button>
						{/each}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Golden hour pull (sunset playground, tap or pull down) ── -->
					<div class="gh-scene" aria-hidden="true">
						<span class="gh-sunrays"></span>
						<span class="gh-sun-glow"></span>
						<span class="gh-sun"><LumiSun size="4.4rem" /></span>
						<span class="gh-cloud gh-cloud-1"></span>
						<span class="gh-cloud gh-cloud-2"></span>
						<span class="gh-cloud gh-cloud-3"></span>
						<span class="gh-hill gh-hill-1"></span>
						<span class="gh-hill gh-hill-2"></span>
						<span class="gh-hill gh-hill-3"></span>
						<span class="gh-ground"></span>
						<span class="gh-tree gh-tree-1"></span>
						<span class="gh-tree gh-tree-2"></span>
						<span class="gh-kite gh-kite-1"><i></i></span>
						<span class="gh-kite gh-kite-2"><i></i></span>
						<span class="gh-mote gh-mote-1"></span>
						<span class="gh-mote gh-mote-2"></span>
						<span class="gh-mote gh-mote-3"></span>
						<span class="gh-lamp gh-lamp-1"></span>
						<span class="gh-lamp gh-lamp-2"></span>
					</div>
					<div class="gh-top">
						<span class="gh-beam" aria-hidden="true"></span>
						<div class="gh-sign">
							<div class="gh-hang">
								<span class="gh-rope gh-rope-l" aria-hidden="true"></span>
								<span class="gh-rope gh-rope-r" aria-hidden="true"></span>
								<div class="gh-frame" class:good={correct}>
									<div class="ag-art gh-art">
										<BatchSceneArt game="ask-grab" scene={current.scene} />
									</div>
									<span class="ag-frame-tag">{m.shapes_hint_this()}</span>
									{#if correct}<span class="ag-ribbon" aria-hidden="true"></span>{/if}
								</div>
							</div>
						</div>
						<span class="gh-swing" aria-hidden="true">
							<i class="gh-swing-top"></i>
							<i class="gh-swing-rope"></i>
							<i class="gh-swing-seat"></i>
						</span>
						<span class="gh-slide" aria-hidden="true">
							<i class="gh-slide-ladder"></i>
							<i class="gh-slide-chute"></i>
						</span>
						<div class="gh-bunny" class:hop={correct} aria-hidden="true">
							<span class="gh-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
					</div>
					<div class="ag-options gh-options" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === wrongValue}
							<button
								type="button"
								class="ag-option gh-card"
								class:good={chosen}
								class:wrong={bad}
								class:dragging={drag?.option === option}
								class:drag-ready={drag?.option === option && drag.ready}
								data-option={option}
								data-kind={option}
								data-index={index}
								data-drag-state={drag?.option === option
									? drag.ready
										? 'ready'
										: 'dragging'
									: 'idle'}
								aria-label={optionLabel(option)}
								disabled={feedback !== null}
								style={dragStyle(option)}
								onpointerdown={(e) => onOptionDown(e, option)}
								onpointermove={(e) => onOptionMove(e, option)}
								onpointerup={(e) => onOptionUp(e, option)}
								onpointercancel={onOptionCancel}
								onclick={(e) => onOptionClick(e, option)}
							>
								<span class="gh-strap" aria-hidden="true"></span>
								<span class="gh-handle" aria-hidden="true"><i></i><i></i><i></i></span>
								{@render optIcon()}
								<span class="ag-opt-word">{optionLabel(option)}</span>
								<span class="gh-pullbar" aria-hidden="true"><i></i></span>
								{#if chosen}
									<span class="ag-tick" aria-hidden="true">✓</span>
									{@render sparks()}
								{/if}
							</button>
						{/each}
					</div>
				{:else}
					<!-- ── C — Night lights (moonlit playground, tap or drag to lantern) ── -->
					<div class="nl-scene" aria-hidden="true">
						<span class="nl-glow"></span>
						<span class="nl-stars nl-stars-1"></span>
						<span class="nl-stars nl-stars-2"></span>
						<span class="nl-moon"></span>
						<span class="nl-cloud nl-cloud-1"></span>
						<span class="nl-cloud nl-cloud-2"></span>
						<span class="nl-hill nl-hill-1"></span>
						<span class="nl-hill nl-hill-2"></span>
						<span class="nl-ground"></span>
						<span class="nl-tree nl-tree-1"></span>
						<span class="nl-tree nl-tree-2"></span>
						<span class="nl-lights">
							{#each LIGHTS as light (light)}
								<i></i>
							{/each}
						</span>
						{#each FIREFLIES as fly (fly)}
							<span class="nl-firefly nl-firefly-{fly + 1}"></span>
						{/each}
					</div>
					<div class="nl-top">
						<span class="nl-swing" aria-hidden="true">
							<i class="nl-swing-top"></i>
							<i class="nl-swing-rope"></i>
							<i class="nl-swing-seat"></i>
						</span>
						<span class="nl-slide" aria-hidden="true">
							<i class="nl-slide-ladder"></i>
							<i class="nl-slide-chute"></i>
						</span>
						<div class="nl-frame" class:good={correct}>
							<span class="nl-frame-clip" aria-hidden="true"></span>
							<div class="ag-art nl-art">
								<BatchSceneArt game="ask-grab" scene={current.scene} />
							</div>
							<span class="ag-frame-tag">{m.shapes_hint_this()}</span>
							{#if correct}<span class="ag-ribbon" aria-hidden="true"></span>{/if}
						</div>
						<div class="nl-bunny" class:hop={correct} aria-hidden="true">
							<span class="nl-bunny-shadow"></span>
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div
							class="nl-lantern"
							class:drop-hot={drag !== null}
							class:drop-ready={drag?.ready === true}
							class:lit={correct}
							data-dropzone="lantern"
							aria-hidden="true"
						>
							<span class="nl-lantern-cord"></span>
							<span class="nl-lantern-cap"></span>
							<span class="nl-lantern-body"><i></i></span>
							<span class="nl-lantern-tassel"></span>
						</div>
					</div>
					<div class="ag-options nl-options" role="group" aria-label={promptText}>
						{#each current.options as option, index (option)}
							{@const chosen = correct && option === current.answer}
							{@const bad = wrongActive && option === wrongValue}
							<button
								type="button"
								class="ag-option nl-orb"
								class:good={chosen}
								class:wrong={bad}
								class:dragging={drag?.option === option}
								class:drag-ready={drag?.option === option && drag.ready}
								data-option={option}
								data-kind={option}
								data-index={index}
								data-drag-state={drag?.option === option
									? drag.ready
										? 'ready'
										: 'dragging'
									: 'idle'}
								aria-label={optionLabel(option)}
								disabled={feedback !== null}
								style={dragStyle(option)}
								onpointerdown={(e) => onOptionDown(e, option)}
								onpointermove={(e) => onOptionMove(e, option)}
								onpointerup={(e) => onOptionUp(e, option)}
								onpointercancel={onOptionCancel}
								onclick={(e) => onOptionClick(e, option)}
							>
								<span class="nl-orb-halo" aria-hidden="true"></span>
								{@render optIcon()}
								<span class="ag-opt-word">{optionLabel(option)}</span>
								{#if chosen}
									<span class="ag-tick" aria-hidden="true">✓</span>
									{@render sparks()}
								{/if}
							</button>
						{/each}
					</div>
					{#if drag !== null}
						<span
							class="nl-drag-ghost"
							class:drag-ready={drag.ready}
							data-kind={drag.option}
							style={`--gx:${drag.gx.toFixed(1)}px; --gy:${drag.gy.toFixed(1)}px;`}
							aria-hidden="true"
						></span>
					{/if}
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback ag-feedback"
					class:good={correct}
					class:retry={wrongActive}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>
				<p class="ag-helper" data-gesture={active.gesture}>
					<span class="ag-helper-tag">How to play</span>
					{active.helper}
				</p>
				<p class="proto-sub">{active.subtitle}</p>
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
			<p class="proto-state-note">
				Drag target: <strong>
					{iteration === 'A'
						? 'easel picture'
						: iteration === 'B'
							? 'pull down 44 px'
							: 'hanging lantern'}
				</strong>
			</p>
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Shared art in Ask or grab">
		<h2>
			Shared art reused
			<small>
				six shared <code>BatchSceneArt</code> scenes (<code>game="ask-grab"</code>) fill the tray,
				the easel, the hanging sign and the night frame; <code>BunnyFace</code>
				(<code>face.happy</code>) is the playground pal, <code>LumiSun</code> is the morning and
				sunset sun,
				<code>FruitArt</code>
				(apple + watermelon) fills the win card and <code>Confetti</code> celebrates the finish — no new
				art keys or messages in this iterations round
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="ask-grab" {scene} /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
		<div class="cue-shared-row">
			<figure class="cue-shared-item" data-shared="bunny">
				<span class="cue-art cue-art-sticker"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption><code>BunnyFace</code><small class="cue-shared">face.happy</small></figcaption>
			</figure>
			<figure class="cue-shared-item" data-shared="apple">
				<span class="cue-art cue-art-sticker"><FruitArt fruit="apple" i={0} /></span>
				<figcaption><code>FruitArt</code><small class="cue-shared">apple</small></figcaption>
			</figure>
			<figure class="cue-shared-item" data-shared="watermelon">
				<span class="cue-art cue-art-sticker"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption><code>FruitArt</code><small class="cue-shared">watermelon</small></figcaption>
			</figure>
			<figure class="cue-shared-item" data-shared="lumi">
				<span class="cue-art cue-art-lumi"><LumiSun size="3.1rem" /></span>
				<figcaption><code>LumiSun</code><small class="cue-shared">sun</small></figcaption>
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

<svelte:window onkeydown={onSwitcherKey} />

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding: 0.75rem 0.9rem 3.8rem;
	}

	.proto-topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin-bottom: 0.35rem;
	}

	.proto-topbar .btn.back-link {
		margin-bottom: 0;
	}

	.proto-topnote {
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	.proto-banner {
		margin: 0.6rem 0 0.85rem;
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
		--tab-accent: #f5a623;
		--tab-soft: #fff6e2;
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
		min-height: 3.4rem;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab[data-tab='A'] {
		--tab-accent: #3f93d8;
		--tab-soft: #eaf5ff;
	}

	.proto-tab[data-tab='B'] {
		--tab-accent: #d9624a;
		--tab-soft: #fff0e6;
	}

	.proto-tab[data-tab='C'] {
		--tab-accent: #5a4bc4;
		--tab-soft: #efedff;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
	}

	.proto-tab.active {
		border-color: var(--tab-accent);
		background: var(--tab-soft);
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.18);
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 999px;
		background: var(--tab-accent);
		color: #ffffff;
		font-weight: 800;
		box-shadow: inset 0 -0.15rem 0 rgba(0, 0, 0, 0.16);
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
		padding: 1rem 1.15rem 0.9rem;
		min-width: 0;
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

	.ag-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		flex-wrap: wrap;
		margin-top: 0.3rem;
	}

	.proto-title {
		margin: 0;
		font-size: 1.35rem;
		line-height: 1.15;
		letter-spacing: -0.01em;
	}

	.ag-head .ag-pips {
		margin: 0;
	}

	.ag-goal {
		margin: 0.3rem 0 0;
		font-size: 0.9rem;
		font-weight: 800;
		color: #a1641f;
		letter-spacing: 0.01em;
	}

	.ag-prompt {
		margin: 0.15rem 0 0;
		font-size: 2.15rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.08;
		letter-spacing: -0.015em;
	}

	.ag-hint {
		margin: 0.2rem 0 0;
		font-size: 1rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1.32;
	}

	.proto-sub {
		margin: 0.55rem auto 0;
		max-width: 38rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.78rem;
		line-height: 1.42;
	}

	.pips.ag-pips {
		display: flex;
		justify-content: flex-start;
		gap: 0.55rem;
		margin: 0;
	}

	.ag-pips .ag-pip {
		width: 1.3rem;
		height: 1.3rem;
		border-radius: 50%;
		background: #ead9bd;
		border: 2px solid #f0dfc8;
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.55);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.ag-pips .ag-pip.full {
		transform: scale(1.12);
		background: #f5a623;
		border-color: #f5a623;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.55),
			0 0 0 0.2rem rgba(245, 166, 35, 0.22),
			0 0.2rem 0.4rem rgba(140, 90, 20, 0.25);
	}

	.ag-feedback {
		margin: 0.2rem 0 0;
		min-height: 2.4rem;
		line-height: 1.25;
	}

	.ag-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		flex-wrap: wrap;
		margin: 0.1rem 0 0;
		text-align: center;
		font-size: 0.78rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.ag-helper-tag {
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: #f7ead4;
		color: #8f5a1e;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	/* ── Shared stage + options ────────────────────────────────────────────── */
	.ag-stage {
		--ask-1: #7cc4f2;
		--ask-2: #3f93d8;
		--ask-glow: rgba(90, 169, 230, 0.5);
		--grab-1: #ff8e6e;
		--grab-2: #e4574f;
		--grab-glow: rgba(228, 87, 79, 0.45);
		position: relative;
		margin-top: 0.65rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.ag-stage[data-phase='done'] {
		padding: 0.45rem;
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
	}

	.ag-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ag-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
	}

	.ag-frame-tag {
		position: absolute;
		left: 50%;
		bottom: -0.66rem;
		transform: translateX(-50%);
		z-index: 8;
		padding: 0.08rem 0.58rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9a363;
		color: #8f5a1e;
		font-size: 0.63rem;
		font-weight: 800;
		letter-spacing: 0.03em;
		line-height: 1.35;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
		pointer-events: none;
	}

	.ag-ribbon {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0.45rem;
		height: 0.62rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #f5a623, #ffd166 45%, #f5a623);
		box-shadow: 0 0 0.7rem rgba(255, 200, 80, 0.85);
		transform-origin: left center;
		animation: ag-ribbon-sweep 640ms cubic-bezier(0.25, 1, 0.4, 1) both;
		pointer-events: none;
		z-index: 6;
	}

	.ag-options {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 34rem;
		margin: 0 auto;
	}

	.ag-option {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.7rem;
		width: 100%;
		min-width: 0;
		min-height: 5.4rem;
		padding: 0.85rem 0.85rem 0.7rem;
		border: 3px solid #e6d3b4;
		border-radius: 1.35rem;
		background: #fffdf7;
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 1.85rem;
		line-height: 1.12;
		text-align: center;
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1),
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease,
			filter 180ms ease;
	}

	.ag-option:disabled {
		cursor: default;
	}

	.ag-option:focus-visible {
		outline: 4px solid var(--sky);
		outline-offset: 3px;
	}

	.ag-option[data-kind='ask'],
	.nl-drag-ghost[data-kind='ask'] {
		--k1: var(--ask-1);
		--k2: var(--ask-2);
		--k-glow: var(--ask-glow);
	}

	.ag-option[data-kind='grab'],
	.nl-drag-ghost[data-kind='grab'] {
		--k1: var(--grab-1);
		--k2: var(--grab-2);
		--k-glow: var(--grab-glow);
	}

	.ag-opt-icon {
		position: relative;
		flex: none;
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.85rem;
		background: linear-gradient(180deg, var(--k1), var(--k2));
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.2rem 0 rgba(20, 30, 60, 0.16),
			0 0.2rem 0.35rem rgba(40, 25, 10, 0.25);
		pointer-events: none;
	}

	.ag-opt-icon i {
		display: none;
		position: absolute;
		width: 13%;
		height: 34%;
		border-radius: 999px;
		background: #fff;
	}

	.ag-option[data-kind='grab'] .ag-opt-icon i {
		display: block;
	}

	.ag-option[data-kind='grab'] .ag-opt-icon i:nth-child(1) {
		left: 24%;
		top: 19%;
	}

	.ag-option[data-kind='grab'] .ag-opt-icon i:nth-child(2) {
		left: 40%;
		top: 13%;
		height: 38%;
	}

	.ag-option[data-kind='grab'] .ag-opt-icon i:nth-child(3) {
		left: 56%;
		top: 15%;
		height: 36%;
	}

	.ag-option[data-kind='grab'] .ag-opt-icon i:nth-child(4) {
		left: 72%;
		top: 23%;
		height: 28%;
	}

	.ag-option[data-kind='ask'] .ag-opt-icon::before {
		content: '';
		position: absolute;
		left: 15%;
		top: 19%;
		width: 70%;
		height: 48%;
		border-radius: 34% / 44%;
		background:
			radial-gradient(circle at 30% 52%, var(--k2) 0 8%, transparent 9%),
			radial-gradient(circle at 50% 52%, var(--k2) 0 8%, transparent 9%),
			radial-gradient(circle at 70% 52%, var(--k2) 0 8%, transparent 9%), #fff;
		box-shadow: 0 0.1rem 0.15rem rgba(20, 30, 60, 0.18);
	}

	.ag-option[data-kind='ask'] .ag-opt-icon::after {
		content: '';
		position: absolute;
		left: 28%;
		top: 63%;
		width: 20%;
		height: 18%;
		background: #fff;
		clip-path: polygon(0 0, 100% 0, 8% 100%);
	}

	.ag-option[data-kind='grab'] .ag-opt-icon::before {
		content: '';
		position: absolute;
		left: 22%;
		top: 44%;
		width: 56%;
		height: 40%;
		border-radius: 26% 26% 42% 42% / 32% 32% 48% 48%;
		background: #fff;
		box-shadow: 0 0.08rem 0.12rem rgba(20, 30, 60, 0.16);
	}

	.ag-option[data-kind='grab'] .ag-opt-icon::after {
		content: '';
		position: absolute;
		left: 4%;
		top: 47%;
		width: 24%;
		height: 17%;
		border-radius: 999px;
		background: #fff;
		transform: rotate(-28deg);
	}

	.ag-opt-word {
		position: relative;
		z-index: 2;
		pointer-events: none;
	}

	.ag-tick {
		position: absolute;
		top: -0.42rem;
		right: -0.36rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.9rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.32);
		pointer-events: none;
		animation: ag-tick-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ag-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.ag-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: ag-spark-fly 700ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ag-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ag-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.ag-option.good {
		z-index: 7;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.95rem rgba(140, 90, 20, 0.26);
	}

	.ag-option.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.25),
			0 0.42rem 0.8rem rgba(120, 40, 30, 0.22);
		animation: ag-opt-wobble 420ms ease-in-out 1;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.15rem;
	}

	.ag-win-kicker {
		display: inline-block;
		margin-bottom: 0.5rem;
		padding: 0.15rem 0.65rem;
		border-radius: 999px;
		background: rgba(245, 166, 35, 0.18);
		color: #8f5a1e;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.ag-win-art {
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

	.ag-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.ag-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ag-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.15rem 0 0.55rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
		text-shadow: 0 0.12rem 0 rgba(160, 100, 20, 0.35);
	}

	.ag-win-stars span {
		display: inline-block;
		animation: ag-star-pop 560ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.ag-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
		animation-delay: 110ms;
	}

	.ag-win-stars span:nth-child(3) {
		animation-delay: 220ms;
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

	.proto-state-note {
		margin: 0.65rem 0 0;
		font-size: 0.74rem;
		color: var(--ink-soft);
		line-height: 1.35;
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
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.cue-shared-row {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.55rem;
		margin-top: 0.7rem;
		padding-top: 0.7rem;
		border-top: 1px dashed #efdcc0;
	}

	.cue-item,
	.cue-shared-item {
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
		aspect-ratio: 1.35;
		min-height: 0;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		overflow: hidden;
	}

	.cue-art :global(.batch-scene-art) {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		min-width: 0;
		min-height: 0;
		pointer-events: none;
	}

	.cue-art :global(svg:not(.batch-scene-art)) {
		display: block;
		width: 3.4rem;
		height: 3.4rem;
	}

	.cue-item figcaption,
	.cue-shared-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
		font-size: 0.6rem;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption .cue-shared,
	.cue-shared-item figcaption .cue-shared {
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

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes ag-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.05rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes ag-opt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes ag-tick-pop {
		from {
			opacity: 0;
			transform: scale(0.5) rotate(-12deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes ag-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1)
				rotate(var(--rot));
		}
	}

	@keyframes ag-ribbon-sweep {
		from {
			opacity: 0;
			transform: scaleX(0);
		}
		to {
			opacity: 1;
			transform: scaleX(1);
		}
	}

	@keyframes ag-star-pop {
		from {
			opacity: 0;
			transform: scale(0.3) rotate(-25deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	@keyframes ag-bunny-hop {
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

	@keyframes ag-swing {
		0%,
		100% {
			transform: rotate(-7deg);
		}
		50% {
			transform: rotate(7deg);
		}
	}

	.pl-bunny.hop,
	.gh-bunny.hop,
	.nl-bunny.hop {
		animation: ag-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-bunny :global(svg),
	.gh-bunny :global(svg),
	.nl-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ══════════════════════════════════════════════════════════════════════
	   A — Sunny slide (pl-)
	   ══════════════════════════════════════════════════════════════════════ */
	.pl-stage {
		--ask-1: #7cc4f2;
		--ask-2: #3f93d8;
		--ask-glow: rgba(90, 169, 230, 0.5);
		--grab-1: #ff8e6e;
		--grab-2: #e4574f;
		--grab-glow: rgba(228, 87, 79, 0.45);
		background: linear-gradient(
			180deg,
			#8fd0ff 0%,
			#c4e7ff 34%,
			#e6f6ff 55%,
			#b7e28f 55.2%,
			#8ecb68 100%
		);
		padding: 0.45rem 0.65rem 0.9rem;
	}

	.pl-stage[data-phase='done'] {
		background:
			radial-gradient(circle at 50% 0%, #fff3c4 0%, transparent 55%),
			linear-gradient(180deg, #cdeaff, #fff6e2 60%, #ffeccb);
		border-color: #e6d3b4;
	}

	.pl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.pl-sky-glow {
		position: absolute;
		inset: 0;
		background: radial-gradient(circle at 86% 12%, rgba(255, 244, 180, 0.75) 0%, transparent 34%);
	}

	.pl-lumi {
		position: absolute;
		top: 0.3rem;
		right: 7%;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 1;
		display: grid;
		place-items: center;
		filter: drop-shadow(0 0 0.85rem rgba(255, 210, 74, 0.8));
	}

	.pl-lumi :global(svg) {
		width: 100% !important;
		height: 100% !important;
	}

	.pl-cloud {
		position: absolute;
		width: 4.5rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.3rem 0.5rem rgba(90, 150, 200, 0.16);
		animation: pl-cloud-drift 12s ease-in-out infinite alternate;
	}

	.pl-cloud::before,
	.pl-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pl-cloud::before {
		left: 0.7rem;
		top: -0.62rem;
		width: 1.8rem;
		height: 1.5rem;
	}

	.pl-cloud::after {
		left: 2.2rem;
		top: -0.4rem;
		width: 1.4rem;
		height: 1.2rem;
	}

	.pl-cloud-1 {
		top: 1.15rem;
		left: 6%;
	}

	.pl-cloud-2 {
		top: 2.55rem;
		left: 27%;
		transform: scale(0.72);
		opacity: 0.92;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.pl-cloud-3 {
		top: 0.85rem;
		left: 46%;
		transform: scale(0.55);
		opacity: 0.85;
		animation-duration: 18s;
		animation-delay: -4s;
	}

	.pl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pl-hill-1 {
		top: 7.6rem;
		left: -10%;
		width: 58%;
		height: 6.2rem;
		background: linear-gradient(180deg, #b4e18e, #98cf73);
	}

	.pl-hill-2 {
		top: 8rem;
		right: -12%;
		width: 66%;
		height: 6.4rem;
		background: linear-gradient(180deg, #9fd67a, #84c261);
	}

	.pl-hill-3 {
		top: 9.1rem;
		left: 22%;
		width: 44%;
		height: 4.8rem;
		background: #8cc868;
		opacity: 0.9;
	}

	.pl-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 8.9rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.07) 0 1.4rem,
				transparent 1.4rem 3rem
			),
			linear-gradient(180deg, #97d276 0%, #7dbb5e 46%, #68a84d 100%);
		border-top: 3px solid rgba(255, 255, 255, 0.22);
	}

	.pl-tree {
		position: absolute;
		width: 2.3rem;
		height: 3rem;
		z-index: 1;
	}

	.pl-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #b98450, #946336);
		transform: translateX(-50%);
	}

	.pl-tree::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 2.3rem;
		height: 2.2rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 35% 30%, #9bd874, #6fb656 65%, #5aa048);
		box-shadow:
			inset -0.25rem -0.3rem 0 rgba(40, 90, 40, 0.15),
			0 0.2rem 0.3rem rgba(40, 80, 30, 0.18);
	}

	.pl-tree-1 {
		top: 5.1rem;
		left: 3.4rem;
	}

	.pl-tree-2 {
		top: 5.5rem;
		right: 4.1rem;
		transform: scale(0.86);
	}

	.pl-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.72rem;
		animation: pl-butterfly-flutter 3s ease-in-out infinite;
	}

	.pl-butterfly-1 {
		top: 3.4rem;
		left: 15%;
	}

	.pl-butterfly-2 {
		top: 2.5rem;
		right: 12.5%;
		animation-delay: -1.3s;
		animation-duration: 3.6s;
	}

	.pl-butterfly::before,
	.pl-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pl-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pl-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pl-top {
		position: relative;
		z-index: 2;
		height: 9.4rem;
	}

	.pl-swing {
		position: absolute;
		top: 0.55rem;
		left: 0.95rem;
		width: 3.3rem;
		height: 4.9rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: ag-swing 3.4s ease-in-out infinite;
	}

	.pl-swing-top {
		position: absolute;
		top: 0.1rem;
		left: 0;
		right: 0;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #ffcf7a, #e79a2a);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.25);
	}

	.pl-swing-top::before,
	.pl-swing-top::after {
		content: '';
		position: absolute;
		top: 0.26rem;
		width: 0.3rem;
		height: 2.4rem;
		border-radius: 0.15rem;
		background: linear-gradient(180deg, #d9a363, #a86d34);
		transform-origin: top center;
	}

	.pl-swing-top::before {
		left: 0.16rem;
		transform: rotate(17deg);
	}

	.pl-swing-top::after {
		right: 0.16rem;
		transform: rotate(-17deg);
	}

	.pl-swing-rope {
		position: absolute;
		left: 0.82rem;
		top: 0.42rem;
		width: 1.66rem;
		height: 2.35rem;
		border-left: 2px solid #9a6a3a;
		border-right: 2px solid #9a6a3a;
	}

	.pl-swing-seat {
		position: absolute;
		left: 0.52rem;
		top: 2.66rem;
		width: 2.26rem;
		height: 0.52rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffcf7a, #e79a2a);
		box-shadow:
			0 0.15rem 0 #b97c42,
			0 0.28rem 0.4rem rgba(80, 45, 15, 0.25);
	}

	.pl-slide {
		position: absolute;
		top: 1.55rem;
		right: 0.75rem;
		width: 4.4rem;
		height: 6.7rem;
		z-index: 1;
	}

	.pl-slide-ladder {
		position: absolute;
		right: 0.3rem;
		top: 0.45rem;
		width: 0.64rem;
		height: 4.9rem;
		border-radius: 0.25rem;
		background: repeating-linear-gradient(0deg, #f0c07c 0 0.46rem, #b97c42 0.46rem 0.62rem);
		box-shadow:
			inset 2px 0 0 #b97c42,
			inset -2px 0 0 #b97c42,
			0 0.15rem 0.25rem rgba(80, 45, 15, 0.22);
	}

	.pl-slide-top {
		position: absolute;
		right: 0.08rem;
		top: 0.22rem;
		width: 2rem;
		height: 0.56rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #ffd27a, #f5a623);
		box-shadow:
			0 0.15rem 0 #c4841a,
			0 0.25rem 0.35rem rgba(80, 45, 15, 0.22);
	}

	.pl-slide-chute {
		position: absolute;
		left: 1.6rem;
		top: 0.78rem;
		width: 0.72rem;
		height: 3.95rem;
		border-radius: 0.65rem;
		background: linear-gradient(180deg, #ffc078, #ff8a5c 55%, #e4574f);
		transform: rotate(26deg);
		transform-origin: top center;
		box-shadow:
			inset 0.18rem 0 0 rgba(255, 255, 255, 0.45),
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.28);
	}

	.pl-slide-foot {
		position: absolute;
		left: 0.15rem;
		top: 4.55rem;
		width: 1.9rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(40, 80, 30, 0.28);
		filter: blur(1px);
	}

	.pl-flower {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 34%, #fffdf7 36% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff,
			0 -0.34rem 0 -0.1rem #ffffff,
			0 0 0.25rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
		animation: pl-flower-sway 3.4s ease-in-out infinite;
	}

	.pl-flower-1 {
		left: 5.9rem;
		bottom: 0.55rem;
	}

	.pl-flower-2 {
		right: 7.6rem;
		bottom: 0.35rem;
		animation-delay: -1.1s;
	}

	.pl-flower-3 {
		right: 1.1rem;
		bottom: 0.6rem;
		animation-delay: -2s;
	}

	.pl-hopscotch {
		position: absolute;
		right: 5.3rem;
		bottom: 0.35rem;
		z-index: 2;
		display: flex;
		gap: 0.24rem;
		align-items: flex-end;
	}

	.pl-hopscotch i {
		display: grid;
		place-items: center;
		width: 1.22rem;
		height: 1.22rem;
		border-radius: 0.32rem;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(255, 255, 255, 0.16);
		color: rgba(255, 255, 255, 0.92);
		font-style: normal;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1;
	}

	.pl-hopscotch i:nth-child(2) {
		transform: translateY(-0.4rem);
		background: rgba(245, 166, 35, 0.38);
	}

	.pl-hopscotch i:nth-child(4) {
		transform: translateY(-0.4rem);
		background: rgba(255, 255, 255, 0.26);
	}

	.pl-easel {
		position: absolute;
		left: 50%;
		top: 0.4rem;
		transform: translateX(-50%);
		width: 11.8rem;
		height: 8.6rem;
		z-index: 3;
	}

	.pl-easel-leg {
		position: absolute;
		bottom: -0.75rem;
		width: 0.5rem;
		height: 2.1rem;
		border-radius: 0.25rem;
		background: linear-gradient(90deg, #d9a363, #a86d34);
		box-shadow: 0 0.12rem 0.2rem rgba(80, 45, 15, 0.2);
		transform-origin: top center;
	}

	.pl-easel-leg-l {
		left: 1.5rem;
		transform: rotate(-13deg);
	}

	.pl-easel-leg-r {
		right: 1.5rem;
		transform: rotate(13deg);
	}

	.pl-easel-tray {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: -0.2rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e8bc80, #b97c42);
		box-shadow:
			0 0.18rem 0 #8a5726,
			0 0.3rem 0.45rem rgba(80, 45, 15, 0.25);
		z-index: 3;
	}

	.pl-frame {
		position: absolute;
		left: 50%;
		top: 0;
		transform: translateX(-50%);
		width: 10.9rem;
		height: 8.35rem;
		padding: 0.48rem;
		border-radius: 1.15rem;
		border: 4px solid #d9a363;
		background: linear-gradient(180deg, #fffefb, #fff0d4);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.65),
			0 0.42rem 0 #b97c42,
			0 0.78rem 1.1rem rgba(60, 35, 10, 0.3);
		z-index: 2;
		transition: box-shadow 180ms ease;
	}

	.pl-frame > .ag-art {
		border-radius: 0.72rem;
		overflow: hidden;
		background: #eaf6ff;
	}

	.pl-tape {
		position: absolute;
		left: 50%;
		top: -0.42rem;
		width: 2.4rem;
		height: 0.72rem;
		border-radius: 0.15rem;
		background: rgba(255, 246, 214, 0.86);
		border-left: 1px dashed rgba(180, 140, 80, 0.45);
		border-right: 1px dashed rgba(180, 140, 80, 0.45);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 35, 10, 0.16);
		transform: translateX(-50%) rotate(-2deg);
		z-index: 4;
	}

	.pl-frame.drop-hot {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.52rem rgba(245, 166, 35, 0.35),
			0 0 1.7rem rgba(255, 210, 74, 0.9),
			0 0.42rem 0 #b97c42;
	}

	.pl-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.32),
			0 0 1.6rem rgba(255, 210, 74, 0.85),
			0 0.42rem 0 #b97c42;
		animation: pl-frame-pop 640ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.pl-frame .ag-frame-tag {
		bottom: auto;
		top: -0.82rem;
		left: -0.3rem;
		transform: rotate(-6deg);
	}

	.pl-bunny {
		position: absolute;
		left: 0.5rem;
		bottom: 0.05rem;
		width: 4.8rem;
		height: 4.8rem;
		z-index: 4;
		filter: drop-shadow(0 0.35rem 0.45rem rgba(40, 70, 20, 0.28));
	}

	.pl-bunny-shadow {
		position: absolute;
		left: 18%;
		right: 18%;
		bottom: 0.05rem;
		height: 0.55rem;
		border-radius: 50%;
		background: rgba(40, 80, 30, 0.26);
		filter: blur(1px);
	}

	.pl-bunny :global(svg) {
		position: relative;
		z-index: 1;
	}

	.pl-options {
		margin-top: 0.15rem;
	}

	.pl-card {
		border-color: #e6cfab;
		background: linear-gradient(180deg, #fffefb 0%, #fff5e2 100%);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.42rem 0 #d8bd94,
			0 0.72rem 1rem rgba(70, 45, 15, 0.22);
	}

	.pl-card:hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.3rem) rotate(-0.6deg);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.55rem 0 #d8bd94,
			0 0.95rem 1.3rem rgba(70, 45, 15, 0.24);
	}

	.pl-card:nth-child(2):hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.3rem) rotate(0.6deg);
	}

	.pl-card:active:not(:disabled):not(.dragging) {
		transform: translateY(0.14rem) scale(0.985);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.9),
			0 0.2rem 0 #d8bd94,
			0 0.4rem 0.6rem rgba(70, 45, 15, 0.2);
	}

	.pl-grip {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		display: flex;
		gap: 0.2rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.pl-grip i {
		width: 0.24rem;
		height: 0.24rem;
		border-radius: 50%;
		background: rgba(154, 106, 58, 0.42);
	}

	.pl-grip i:nth-child(2) {
		background: rgba(245, 166, 35, 0.9);
	}

	.pl-card.dragging {
		z-index: 8;
		cursor: grabbing;
		border-color: #f5a623;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) scale(1.05) rotate(-1.5deg);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.9rem 1.6rem rgba(60, 35, 10, 0.32);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.pl-card.drag-ready {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9ea, #ffe9bd);
		box-shadow:
			0 0 0 0.25rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.35),
			0 0.9rem 1.6rem rgba(140, 90, 20, 0.32);
	}

	.pl-card.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe7b5);
		animation: ag-opt-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── A keyframes ───────────────────────────────────────────────────────── */
	@keyframes pl-cloud-drift {
		from {
			translate: -0.6rem 0;
		}
		to {
			translate: 0.9rem 0;
		}
	}

	@keyframes pl-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		35% {
			transform: translate(0.45rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.25rem, -0.58rem) rotate(-3deg);
		}
	}

	@keyframes pl-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	@keyframes pl-frame-pop {
		0% {
			transform: translateX(-50%) scale(1);
		}
		45% {
			transform: translateX(-50%) scale(1.05) rotate(-1.5deg);
		}
		100% {
			transform: translateX(-50%) scale(1.025) rotate(0deg);
		}
	}

	/* ══════════════════════════════════════════════════════════════════════
	   B — Golden hour pull (gh-)
	   ══════════════════════════════════════════════════════════════════════ */
	.gh-stage {
		--ask-1: #8fa9f2;
		--ask-2: #4a62c4;
		--ask-glow: rgba(120, 140, 240, 0.45);
		--grab-1: #ff9a5e;
		--grab-2: #dc4a6c;
		--grab-glow: rgba(230, 90, 110, 0.45);
		background: linear-gradient(
			180deg,
			#3b2a5c 0%,
			#6d3a6e 22%,
			#c2557a 44%,
			#f08a5d 62%,
			#ffb35c 80%,
			#ffd08a 100%
		);
		padding: 0.45rem 0.65rem 4.3rem;
	}

	.gh-stage[data-phase='done'] {
		background:
			radial-gradient(circle at 50% 0%, rgba(255, 226, 160, 0.9) 0%, transparent 58%),
			linear-gradient(180deg, #ffd9c2, #ffe8cf 55%, #ffd0c0);
		border-color: #e2ad97;
	}

	.gh-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.gh-sunrays {
		position: absolute;
		right: calc(21% - 11rem);
		top: calc(5.6rem - 11rem);
		width: 22rem;
		height: 22rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 224, 160, 0.2) 0deg 5deg,
			transparent 5deg 18deg
		);
		mask-image: radial-gradient(circle, #000 8%, transparent 66%);
		animation: gh-rays-turn 44s linear infinite;
		opacity: 0.85;
	}

	.gh-sun-glow {
		position: absolute;
		right: 9%;
		top: 1.5rem;
		width: 10rem;
		height: 10rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 232, 160, 0.9) 0%,
			rgba(255, 170, 90, 0.45) 42%,
			transparent 70%
		);
		animation: gh-sun-breathe 4.2s ease-in-out infinite;
	}

	.gh-sun {
		position: absolute;
		right: calc(21% - 2.2rem);
		top: 3.4rem;
		width: 4.4rem;
		height: 4.4rem;
		z-index: 1;
		display: grid;
		place-items: center;
		filter: drop-shadow(0 0 0.9rem rgba(255, 200, 100, 0.9));
	}

	.gh-sun :global(svg) {
		width: 100% !important;
		height: 100% !important;
	}

	.gh-cloud {
		position: absolute;
		width: 5.2rem;
		height: 0.8rem;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 196, 168, 0.92), rgba(255, 146, 156, 0.68));
		box-shadow: 0 0.34rem 0 -0.08rem rgba(255, 214, 156, 0.55);
		animation: gh-cloud-drift 16s ease-in-out infinite alternate;
	}

	.gh-cloud::before {
		content: '';
		position: absolute;
		left: 0.8rem;
		top: -0.45rem;
		width: 1.7rem;
		height: 1.1rem;
		border-radius: 50%;
		background: inherit;
	}

	.gh-cloud-1 {
		top: 1.1rem;
		left: 8%;
	}

	.gh-cloud-2 {
		top: 2.35rem;
		left: 34%;
		transform: scale(0.7);
		opacity: 0.85;
		animation-duration: 20s;
		animation-direction: alternate-reverse;
	}

	.gh-cloud-3 {
		top: 0.85rem;
		right: 28%;
		transform: scale(0.55);
		opacity: 0.8;
		animation-duration: 24s;
		animation-delay: -6s;
	}

	.gh-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gh-hill-1 {
		top: 5.7rem;
		left: -12%;
		width: 62%;
		height: 5.6rem;
		background: linear-gradient(180deg, #7b3f6b, #5a2f5e);
	}

	.gh-hill-2 {
		top: 6.2rem;
		right: -14%;
		width: 68%;
		height: 5.6rem;
		background: linear-gradient(180deg, #9a4a6c, #6c3760);
	}

	.gh-hill-3 {
		top: 7.3rem;
		left: 26%;
		width: 46%;
		height: 4.2rem;
		background: #6f3a62;
		opacity: 0.92;
	}

	.gh-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.85rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 220, 160, 0.08) 0 1.4rem,
				transparent 1.4rem 3rem
			),
			linear-gradient(180deg, #9a5a4c 0%, #7a4350 34%, #56304e 100%);
		border-top: 3px solid rgba(255, 200, 120, 0.38);
	}

	.gh-tree {
		position: absolute;
		width: 2.6rem;
		height: 3.4rem;
		z-index: 1;
	}

	.gh-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.44rem;
		height: 1.2rem;
		border-radius: 0.2rem;
		background: #3a2048;
		transform: translateX(-50%);
	}

	.gh-tree::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 2.6rem;
		height: 2.5rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 30% 25%, #7a3f66, #4a2854 62%, #3a2048);
		box-shadow:
			inset 0.25rem 0.2rem 0 -0.05rem rgba(255, 180, 110, 0.3),
			0 0.2rem 0.35rem rgba(30, 12, 25, 0.35);
	}

	.gh-tree-1 {
		top: 5.25rem;
		left: 2.4rem;
	}

	.gh-tree-2 {
		top: 5.65rem;
		right: 3.2rem;
		transform: scale(0.82);
	}

	.gh-kite {
		position: absolute;
		z-index: 2;
		width: 1.25rem;
		height: 1.25rem;
		background: linear-gradient(135deg, #ffd166 0 50%, #e4574f 50% 100%);
		border: 2px solid rgba(255, 246, 220, 0.85);
		transform: rotate(45deg);
		box-shadow: 0 0.2rem 0.4rem rgba(40, 15, 30, 0.3);
		animation: gh-kite-bob 4s ease-in-out infinite;
	}

	.gh-kite i {
		position: absolute;
		left: 50%;
		top: 100%;
		width: 2px;
		height: 1.8rem;
		background: linear-gradient(180deg, rgba(255, 246, 220, 0.9), rgba(255, 246, 220, 0.2));
		transform: translateX(-50%);
	}

	.gh-kite i::before,
	.gh-kite i::after {
		content: '';
		position: absolute;
		left: 50%;
		width: 0.42rem;
		height: 0.26rem;
		background: #ffd166;
		transform: translateX(-50%) rotate(45deg);
	}

	.gh-kite i::before {
		top: 0.42rem;
	}

	.gh-kite i::after {
		top: 1.05rem;
		background: #ff9a8a;
	}

	.gh-kite-1 {
		top: 1.35rem;
		left: 17%;
	}

	.gh-kite-2 {
		top: 2.3rem;
		left: 43%;
		transform: rotate(45deg) scale(0.74);
		animation-delay: -1.7s;
		animation-duration: 4.8s;
	}

	.gh-mote {
		position: absolute;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #ffe6a8;
		box-shadow: 0 0 0.6rem 0.15rem rgba(255, 214, 140, 0.65);
		z-index: 2;
		animation: gh-mote-float 5.4s ease-in-out infinite;
	}

	.gh-mote-1 {
		top: 3.3rem;
		left: 30%;
	}

	.gh-mote-2 {
		top: 4.7rem;
		left: 69%;
		animation-delay: -1.8s;
	}

	.gh-mote-3 {
		top: 2.2rem;
		right: 24%;
		animation-delay: -3.2s;
		animation-duration: 6.4s;
	}

	.gh-lamp {
		position: absolute;
		top: 6.35rem;
		width: 0.4rem;
		height: 1.9rem;
		z-index: 2;
	}

	.gh-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.22rem;
		height: 1.45rem;
		background: #3a2048;
		transform: translateX(-50%);
	}

	.gh-lamp::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin-left: -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c9, #ffd166 60%, #f5a623);
		box-shadow:
			0 0 0.7rem 0.2rem rgba(255, 200, 90, 0.75),
			0 0 1.6rem 0.4rem rgba(255, 170, 80, 0.35);
		animation: gh-lamp-flicker 2.8s ease-in-out infinite alternate;
	}

	.gh-lamp-1 {
		left: 24%;
	}

	.gh-lamp-2 {
		right: 24%;
	}

	.gh-lamp-2::after {
		animation-delay: -1.2s;
	}

	.gh-top {
		position: relative;
		z-index: 2;
		height: 9.1rem;
	}

	.gh-beam {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 0.05rem;
		height: 0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #e8b273, #9a5a2e);
		box-shadow:
			0 0.2rem 0 #6e3d22,
			0 0.36rem 0.5rem rgba(30, 12, 20, 0.35);
		z-index: 4;
	}

	.gh-sign {
		position: absolute;
		left: 50%;
		top: 0;
		width: 11.3rem;
		height: 8.9rem;
		transform: translateX(-50%);
		z-index: 3;
	}

	.gh-hang {
		position: absolute;
		inset: 0;
		transform-origin: 50% 0;
		animation: gh-sign-sway 5.4s ease-in-out infinite;
	}

	.gh-rope {
		position: absolute;
		top: 0.5rem;
		width: 2px;
		height: 1.2rem;
		background: repeating-linear-gradient(0deg, #f0d3a0 0 0.16rem, #b98850 0.16rem 0.3rem);
		z-index: 2;
	}

	.gh-rope-l {
		left: 31%;
	}

	.gh-rope-r {
		right: 31%;
	}

	.gh-frame {
		position: absolute;
		left: 0;
		right: 0;
		top: 1.55rem;
		height: 7rem;
		padding: 0.42rem;
		border-radius: 1.1rem;
		border: 4px solid #c98652;
		background: linear-gradient(180deg, #fff6e8, #ffe2c2);
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.5),
			0 0.38rem 0 #9a5a2e,
			0 0.72rem 1.2rem rgba(40, 15, 25, 0.38);
		transition: box-shadow 180ms ease;
	}

	.gh-frame > .ag-art {
		border-radius: 0.68rem;
		overflow: hidden;
		background: #fff1dc;
	}

	.gh-frame .ag-frame-tag {
		border-color: #c98652;
		color: #8f4a1e;
	}

	.gh-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0 1.7rem rgba(255, 196, 100, 0.9),
			0 0.38rem 0 #9a5a2e;
		animation: gh-frame-glow 700ms ease-out both;
	}

	.gh-swing {
		position: absolute;
		top: 1.15rem;
		left: 1rem;
		width: 3.1rem;
		height: 4.6rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: ag-swing 3.9s ease-in-out infinite;
	}

	.gh-swing-top {
		position: absolute;
		top: 0.1rem;
		left: 0;
		right: 0;
		height: 0.34rem;
		border-radius: 0.2rem;
		background: #3a2048;
		box-shadow: inset 0.2rem 0 0 rgba(255, 170, 110, 0.4);
	}

	.gh-swing-top::before,
	.gh-swing-top::after {
		content: '';
		position: absolute;
		top: 0.26rem;
		width: 0.28rem;
		height: 2.2rem;
		border-radius: 0.15rem;
		background: #3a2048;
		transform-origin: top center;
	}

	.gh-swing-top::before {
		left: 0.16rem;
		transform: rotate(17deg);
	}

	.gh-swing-top::after {
		right: 0.16rem;
		transform: rotate(-17deg);
	}

	.gh-swing-rope {
		position: absolute;
		left: 0.76rem;
		top: 0.42rem;
		width: 1.58rem;
		height: 2.15rem;
		border-left: 2px solid #4a2a50;
		border-right: 2px solid #4a2a50;
	}

	.gh-swing-seat {
		position: absolute;
		left: 0.46rem;
		top: 2.42rem;
		width: 2.18rem;
		height: 0.46rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #ffb56b, #d9624a);
		box-shadow: 0 0.22rem 0.35rem rgba(30, 12, 25, 0.35);
	}

	.gh-slide {
		position: absolute;
		top: 1.9rem;
		right: 0.8rem;
		width: 3.5rem;
		height: 5.2rem;
		z-index: 1;
	}

	.gh-slide-ladder {
		position: absolute;
		right: 0.3rem;
		top: 0.35rem;
		width: 0.56rem;
		height: 4rem;
		border-radius: 0.22rem;
		background: repeating-linear-gradient(0deg, #5a3262 0 0.4rem, #2e1a3e 0.4rem 0.54rem);
		box-shadow: 0 0.12rem 0.2rem rgba(30, 12, 25, 0.35);
	}

	.gh-slide-chute {
		position: absolute;
		left: 1.32rem;
		top: 0.65rem;
		width: 0.62rem;
		height: 3.5rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #ffb56b, #d9624a 55%, #8a3a66);
		transform: rotate(26deg);
		transform-origin: top center;
		box-shadow:
			inset 0.16rem 0 0 rgba(255, 235, 200, 0.4),
			0 0.2rem 0.35rem rgba(30, 12, 25, 0.35);
	}

	.gh-bunny {
		position: absolute;
		left: 0.6rem;
		bottom: 0.05rem;
		width: 4.7rem;
		height: 4.7rem;
		z-index: 4;
		filter: drop-shadow(0 0.35rem 0.5rem rgba(25, 10, 25, 0.5));
	}

	.gh-bunny-shadow {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 0.02rem;
		height: 0.55rem;
		border-radius: 50%;
		background: rgba(25, 10, 25, 0.42);
		filter: blur(1px);
	}

	.gh-bunny :global(svg) {
		position: relative;
		z-index: 1;
	}

	.gh-options {
		margin-top: 0.5rem;
		gap: 0.95rem;
		max-width: 33rem;
	}

	.gh-card {
		min-height: 6.2rem;
		padding: 1.15rem 0.9rem 0.95rem;
		border-color: #d79b6c;
		background: linear-gradient(180deg, #fff8ec 0%, #ffe9cf 60%, #ffdcb8 100%);
		color: #4a2a2c;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.75),
			0 0.42rem 0 #a8643e,
			0 0.78rem 1.1rem rgba(40, 15, 10, 0.34);
	}

	.gh-handle {
		position: absolute;
		top: -1.02rem;
		left: 50%;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		width: 3.5rem;
		height: 1.55rem;
		border-radius: 999px;
		border: 3px solid #b97c42;
		background: linear-gradient(180deg, #ffd27a, #f5a623 55%, #d98a1f);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.6),
			0 0.2rem 0 #8a5726,
			0 0.32rem 0.45rem rgba(40, 15, 10, 0.28);
		transform: translateX(-50%);
		transition:
			background 160ms ease,
			box-shadow 160ms ease;
		pointer-events: none;
	}

	.gh-handle i {
		width: 0.26rem;
		height: 0.62rem;
		border-radius: 999px;
		background: rgba(122, 70, 20, 0.55);
	}

	.gh-strap {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.2rem);
		width: 0.9rem;
		height: calc(var(--pull, 0) * 3.4rem);
		border-radius: 0.45rem 0.45rem 0 0;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.38) 0 0.28rem,
				transparent 0.28rem 0.56rem
			),
			linear-gradient(180deg, #f5a623, #e4574f);
		box-shadow: 0 0 0.2rem rgba(120, 50, 20, 0.3);
		transform: translateX(-50%);
		opacity: var(--pull, 0);
		z-index: 1;
		pointer-events: none;
	}

	.gh-pullbar {
		position: absolute;
		left: 1.3rem;
		right: 1.3rem;
		bottom: 0.42rem;
		height: 0.34rem;
		border-radius: 999px;
		background: rgba(154, 90, 50, 0.22);
		overflow: hidden;
		pointer-events: none;
	}

	.gh-pullbar i {
		display: block;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f5a623, #ffd166);
		transform-origin: left center;
		transform: scaleX(var(--pull, 0));
	}

	.gh-card:hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.24rem);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.75),
			0 0.55rem 0 #a8643e,
			0 0.95rem 1.3rem rgba(40, 15, 10, 0.36);
	}

	.gh-card:hover:not(:disabled):not(.dragging) .gh-handle {
		background: linear-gradient(180deg, #ffe08f, #ffb63d 55%, #e79a2a);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.65),
			0 0.2rem 0 #8a5726,
			0 0 0.7rem rgba(255, 200, 90, 0.85);
	}

	.gh-card:active:not(:disabled):not(.dragging) {
		transform: translateY(0.14rem) scale(0.985);
	}

	.gh-card.dragging {
		--tilt: 1.3deg;
		z-index: 8;
		cursor: grabbing;
		border-color: #f5a623;
		transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(var(--tilt)) scale(1.02);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.9rem 1.6rem rgba(40, 15, 10, 0.42);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.gh-card:nth-child(1).dragging {
		--tilt: -1.4deg;
	}

	.gh-card:nth-child(2).dragging {
		--tilt: 1.4deg;
	}

	.gh-card.dragging .gh-pullbar i {
		transition: none;
	}

	.gh-card.drag-ready {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff9ec 0%, #ffe7ba 100%);
		box-shadow:
			0 0 0 0.25rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.36),
			0 0.9rem 1.6rem rgba(60, 25, 10, 0.4);
	}

	.gh-card.drag-ready .gh-handle {
		background: linear-gradient(180deg, #fff0b8, #ffc247 55%, #f5a623);
		box-shadow:
			0 0 0 0.18rem #fff8ec,
			0 0 0 0.34rem #f5a623,
			0 0 1.2rem rgba(255, 200, 90, 0.95);
	}

	.gh-card.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0 0%, #ffe6b8 100%);
		animation: gh-opt-unfurl 760ms cubic-bezier(0.3, 1.45, 0.5, 1) both;
	}

	.gh-card.good .gh-handle {
		background: linear-gradient(180deg, #fff0b8, #ffc247 55%, #f5a623);
	}

	.gh-card .ag-tick {
		top: 0.4rem;
		right: 0.4rem;
	}

	/* ── B keyframes ───────────────────────────────────────────────────────── */
	@keyframes gh-rays-turn {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes gh-sun-breathe {
		0%,
		100% {
			opacity: 0.85;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes gh-cloud-drift {
		from {
			translate: -0.5rem 0;
		}
		to {
			translate: 0.8rem 0;
		}
	}

	@keyframes gh-kite-bob {
		0%,
		100% {
			transform: rotate(42deg) translateY(0);
		}
		50% {
			transform: rotate(48deg) translateY(-0.4rem);
		}
	}

	@keyframes gh-mote-float {
		0%,
		100% {
			opacity: 0.35;
			transform: translate(0, 0) scale(0.85);
		}
		50% {
			opacity: 1;
			transform: translate(0.35rem, -0.65rem) scale(1.1);
		}
	}

	@keyframes gh-lamp-flicker {
		0%,
		100% {
			opacity: 0.85;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes gh-sign-sway {
		0%,
		100% {
			transform: rotate(-1.3deg);
		}
		50% {
			transform: rotate(1.3deg);
		}
	}

	@keyframes gh-frame-glow {
		0% {
			filter: brightness(1);
		}
		40% {
			filter: brightness(1.12);
		}
		100% {
			filter: brightness(1.03);
		}
	}

	@keyframes gh-opt-unfurl {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.55rem) scale(1.04, 0.96) rotate(-1.6deg);
		}
		65% {
			transform: translateY(0.05rem) scale(0.99, 1.03) rotate(1.2deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.02, 1.01) rotate(0deg);
		}
	}

	/* ══════════════════════════════════════════════════════════════════════
	   C — Night lights (nl-)
	   ══════════════════════════════════════════════════════════════════════ */
	.nl-stage {
		--ask-1: #6fe0ff;
		--ask-2: #2f6fe8;
		--ask-glow: rgba(90, 200, 255, 0.65);
		--grab-1: #ff9a7a;
		--grab-2: #e84a8a;
		--grab-glow: rgba(255, 110, 150, 0.6);
		background: linear-gradient(
			180deg,
			#0e1236 0%,
			#1a1d52 30%,
			#262868 55%,
			#1c3358 76%,
			#122846 100%
		);
		border-color: #3a3a7a;
		padding: 0.45rem 0.65rem 0.9rem;
	}

	.nl-stage[data-phase='done'] {
		background:
			radial-gradient(circle at 50% 8%, rgba(255, 210, 120, 0.35) 0%, transparent 55%),
			linear-gradient(180deg, #141842, #1e1c54 55%, #2a1f5c);
		border-color: #5a4a9a;
	}

	.nl-stage[data-phase='done'] .proto-done h2 {
		color: #fff7ec;
	}

	.nl-stage[data-phase='done'] .proto-done p {
		color: #cfc9f2;
	}

	.nl-stage[data-phase='done'] .ag-win-kicker {
		background: rgba(255, 210, 120, 0.2);
		color: #ffe2a0;
	}

	.nl-stage[data-phase='done'] .ag-win-stars {
		color: #ffd166;
		text-shadow: 0 0 0.8rem rgba(255, 210, 110, 0.75);
	}

	.nl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.nl-glow {
		position: absolute;
		left: 50%;
		top: 30%;
		width: 24rem;
		height: 14rem;
		transform: translate(-50%, -50%);
		background: radial-gradient(ellipse, rgba(120, 150, 255, 0.24), transparent 66%);
	}

	.nl-stars {
		position: absolute;
		border-radius: 50%;
		animation: nl-twinkle 3.2s ease-in-out infinite alternate;
	}

	.nl-stars-1 {
		left: 0.7rem;
		top: 0.6rem;
		width: 3px;
		height: 3px;
		background: #fff7d6;
		box-shadow:
			2.2rem 0.9rem 0 -0.5px #fff7d6,
			5.6rem 2.4rem 0 0 #ffe9a8,
			8.8rem -0.2rem 0 -0.5px #ffffff,
			12.4rem 3.6rem 0 0 #dfe8ff,
			15.8rem 1.2rem 0 -0.5px #fff7d6,
			19.2rem 4.4rem 0 0 #ffe9a8,
			22.4rem 0.6rem 0 -0.5px #ffffff,
			3.6rem 6.6rem 0 0 #dfe8ff,
			10.6rem 7.8rem 0 -0.5px #fff7d6,
			17.6rem 8.2rem 0 0 #ffe9a8,
			6.4rem 9.4rem 0 0 #ffffff;
	}

	.nl-stars-2 {
		right: 0.9rem;
		top: 0.8rem;
		width: 2px;
		height: 2px;
		background: #dfe8ff;
		box-shadow:
			-2.2rem 0.6rem 0 #dfe8ff,
			-4.8rem 2.8rem 0 0.5px #fff7d6,
			-7.6rem 0.4rem 0 #ffe9a8,
			-10.4rem 3.4rem 0 #ffffff,
			-13.2rem 1.6rem 0 0.5px #dfe8ff,
			-16rem 4.6rem 0 #ffe9a8,
			-18.8rem 0.8rem 0 #ffffff,
			-3.4rem 6.8rem 0 #fff7d6,
			-9.2rem 7.4rem 0 0.5px #dfe8ff,
			-14.8rem 8rem 0 #ffe9a8;
		animation-duration: 4.1s;
		animation-delay: -1.4s;
	}

	.nl-moon {
		position: absolute;
		left: 7%;
		top: 0.9rem;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		box-shadow: inset -0.68rem -0.12rem 0 0 #fff3c4;
		filter: drop-shadow(0 0 0.6rem rgba(255, 240, 180, 0.6));
		transform: rotate(-18deg);
		z-index: 1;
		animation: nl-moon-glow 4.6s ease-in-out infinite alternate;
	}

	.nl-cloud {
		position: absolute;
		width: 5rem;
		height: 0.95rem;
		border-radius: 999px;
		background: rgba(64, 74, 150, 0.55);
		animation: nl-cloud-drift 18s ease-in-out infinite alternate;
	}

	.nl-cloud::before {
		content: '';
		position: absolute;
		left: 0.8rem;
		top: -0.5rem;
		width: 1.7rem;
		height: 1.2rem;
		border-radius: 50%;
		background: inherit;
	}

	.nl-cloud-1 {
		top: 2.5rem;
		left: 9%;
	}

	.nl-cloud-2 {
		top: 1.4rem;
		left: 44%;
		transform: scale(0.62);
		opacity: 0.6;
		animation-direction: alternate-reverse;
		animation-duration: 22s;
	}

	.nl-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.nl-hill-1 {
		top: 6.1rem;
		left: -12%;
		width: 62%;
		height: 5.2rem;
		background: linear-gradient(180deg, #213e6e, #142b52);
		box-shadow: inset 0 2px 0 rgba(160, 190, 255, 0.14);
	}

	.nl-hill-2 {
		top: 6.6rem;
		right: -14%;
		width: 68%;
		height: 5.2rem;
		background: linear-gradient(180deg, #264476, #16305a);
		box-shadow: inset 0 2px 0 rgba(160, 190, 255, 0.12);
	}

	.nl-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 7.9rem;
		bottom: 0;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(140, 200, 255, 0.05) 0 1.4rem,
				transparent 1.4rem 3rem
			),
			linear-gradient(180deg, #16405c 0%, #0f2b4a 40%, #0a1f3a 100%);
		border-top: 3px solid rgba(150, 190, 255, 0.16);
	}

	.nl-tree {
		position: absolute;
		width: 2.5rem;
		height: 3.3rem;
		z-index: 1;
	}

	.nl-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 1.15rem;
		border-radius: 0.2rem;
		background: #0d1f3e;
		transform: translateX(-50%);
	}

	.nl-tree::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 2.5rem;
		height: 2.4rem;
		border-radius: 50% 50% 46% 46%;
		background: radial-gradient(circle at 32% 26%, #2a4a82, #122a52 62%, #0d1f3e);
		box-shadow:
			inset 0.25rem 0.2rem 0 -0.05rem rgba(170, 200, 255, 0.22),
			0 0.2rem 0.35rem rgba(0, 0, 0, 0.35);
	}

	.nl-tree-1 {
		top: 5.4rem;
		left: 2.4rem;
	}

	.nl-tree-2 {
		top: 5.8rem;
		right: 3rem;
		transform: scale(0.82);
	}

	.nl-lights {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0.15rem;
		height: 2.6rem;
		z-index: 1;
	}

	.nl-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.5rem;
		border-top: 3px solid #343a7a;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.nl-lights i {
		position: absolute;
		width: 0.52rem;
		height: 0.62rem;
		border-radius: 50%;
		background: var(--bulb, #ffd166);
		box-shadow:
			0 0 0.6rem 0.12rem var(--bulb, #ffd166),
			0 0 1.3rem 0.25rem rgba(255, 210, 120, 0.25);
		animation: nl-bulb-twinkle 2.6s ease-in-out infinite alternate;
	}

	.nl-lights i:nth-child(1) {
		--bulb: #ffd166;
		left: 2%;
		top: 0.7rem;
	}

	.nl-lights i:nth-child(2) {
		--bulb: #ff8a7a;
		left: 16%;
		top: 1.5rem;
		animation-delay: -0.5s;
	}

	.nl-lights i:nth-child(3) {
		--bulb: #7fd6ff;
		left: 30%;
		top: 2.1rem;
		animation-delay: -1s;
	}

	.nl-lights i:nth-child(4) {
		--bulb: #c7a6ff;
		left: 50%;
		top: 2.35rem;
		animation-delay: -1.5s;
	}

	.nl-lights i:nth-child(5) {
		--bulb: #9be08a;
		left: 69%;
		top: 2.05rem;
		animation-delay: -2s;
	}

	.nl-lights i:nth-child(6) {
		--bulb: #ff8a7a;
		left: 83%;
		top: 1.45rem;
		animation-delay: -0.7s;
	}

	.nl-lights i:nth-child(7) {
		--bulb: #ffd166;
		left: 97%;
		top: 0.7rem;
		animation-delay: -1.2s;
	}

	.nl-firefly {
		position: absolute;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #ffe98a;
		box-shadow: 0 0 0.55rem 0.17rem rgba(255, 233, 138, 0.7);
		z-index: 2;
		animation: nl-firefly-wander 6.2s ease-in-out infinite;
	}

	.nl-firefly-1 {
		left: 12%;
		top: 4.9rem;
	}

	.nl-firefly-2 {
		left: 30%;
		top: 6.7rem;
		animation-delay: -1.6s;
		animation-duration: 7.1s;
	}

	.nl-firefly-3 {
		right: 13%;
		top: 5.1rem;
		animation-delay: -3s;
		animation-duration: 5.6s;
	}

	.nl-firefly-4 {
		right: 26%;
		top: 6.5rem;
		animation-delay: -4.2s;
		animation-duration: 6.8s;
	}

	.nl-top {
		position: relative;
		z-index: 2;
		height: 9.1rem;
	}

	.nl-frame {
		position: absolute;
		left: 50%;
		top: 0.65rem;
		transform: translateX(-50%);
		width: 10.8rem;
		height: 8rem;
		padding: 0.46rem;
		border-radius: 1.2rem;
		border: 4px solid #b98a52;
		background: linear-gradient(180deg, #2a2450, #1a1840);
		box-shadow:
			0 0 0 3px rgba(255, 210, 120, 0.16),
			0 0 1.9rem rgba(255, 200, 110, 0.32),
			0 0.45rem 0 #3d2a4a,
			0 0.8rem 1.3rem rgba(0, 0, 0, 0.5);
		z-index: 3;
		transition: box-shadow 180ms ease;
	}

	.nl-frame > .ag-art {
		border-radius: 0.75rem;
		overflow: hidden;
		background: #1c2a5c;
	}

	.nl-frame::after {
		content: '';
		position: absolute;
		inset: 0.32rem;
		border-radius: 0.78rem;
		box-shadow: inset 0 0 1.05rem rgba(255, 200, 110, 0.38);
		pointer-events: none;
		z-index: 3;
	}

	.nl-frame-clip {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 2.5rem;
		height: 0.8rem;
		border-radius: 0.35rem;
		background: linear-gradient(180deg, #ffe0a0, #c48a3a);
		box-shadow:
			0 0.14rem 0 #7a5226,
			0 0.24rem 0.35rem rgba(0, 0, 0, 0.4);
		transform: translateX(-50%);
		z-index: 4;
	}

	.nl-frame .ag-frame-tag {
		background: #1d1c4a;
		border-color: #b98a52;
		color: #ffe2a0;
		box-shadow: 0 0.15rem 0.35rem rgba(0, 0, 0, 0.45);
	}

	.nl-frame.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0 2.2rem rgba(255, 200, 100, 0.95),
			0 0.45rem 0 #3d2a4a;
		animation: nl-frame-pop 680ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nl-swing {
		position: absolute;
		top: 1.15rem;
		left: 1rem;
		width: 2.9rem;
		height: 4.1rem;
		z-index: 1;
		transform-origin: 50% 0;
		animation: ag-swing 4.2s ease-in-out infinite;
	}

	.nl-swing-top {
		position: absolute;
		top: 0.1rem;
		left: 0;
		right: 0;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: #243a66;
		box-shadow: inset 0.2rem 0 0 rgba(170, 200, 255, 0.35);
	}

	.nl-swing-top::before,
	.nl-swing-top::after {
		content: '';
		position: absolute;
		top: 0.25rem;
		width: 0.26rem;
		height: 2rem;
		border-radius: 0.15rem;
		background: #243a66;
		transform-origin: top center;
	}

	.nl-swing-top::before {
		left: 0.16rem;
		transform: rotate(17deg);
	}

	.nl-swing-top::after {
		right: 0.16rem;
		transform: rotate(-17deg);
	}

	.nl-swing-rope {
		position: absolute;
		left: 0.7rem;
		top: 0.4rem;
		width: 1.5rem;
		height: 1.95rem;
		border-left: 2px solid #31487c;
		border-right: 2px solid #31487c;
	}

	.nl-swing-seat {
		position: absolute;
		left: 0.42rem;
		top: 2.2rem;
		width: 2.06rem;
		height: 0.44rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #5f8fd6, #3d5fa8);
		box-shadow: 0 0 0.5rem rgba(120, 170, 255, 0.35);
	}

	.nl-slide {
		position: absolute;
		top: 1.85rem;
		right: 0.85rem;
		width: 3.2rem;
		height: 4.8rem;
		z-index: 1;
	}

	.nl-slide-ladder {
		position: absolute;
		right: 0.28rem;
		top: 0.35rem;
		width: 0.5rem;
		height: 3.7rem;
		border-radius: 0.2rem;
		background: repeating-linear-gradient(0deg, #2c4a84 0 0.38rem, #162c54 0.38rem 0.52rem);
		box-shadow: 0 0 0.35rem rgba(90, 140, 240, 0.25);
	}

	.nl-slide-chute {
		position: absolute;
		left: 1.2rem;
		top: 0.6rem;
		width: 0.58rem;
		height: 3.25rem;
		border-radius: 0.55rem;
		background: linear-gradient(180deg, #5b8fe0, #2c4a84 60%, #1d3566);
		transform: rotate(26deg);
		transform-origin: top center;
		box-shadow:
			inset 0.15rem 0 0 rgba(190, 215, 255, 0.4),
			0 0 0.5rem rgba(80, 130, 240, 0.3);
	}

	.nl-bunny {
		position: absolute;
		left: 0.6rem;
		bottom: 0.1rem;
		width: 4.7rem;
		height: 4.7rem;
		z-index: 4;
		filter: drop-shadow(0 0.3rem 0.5rem rgba(0, 0, 0, 0.55))
			drop-shadow(0 0 0.55rem rgba(150, 180, 255, 0.4));
	}

	.nl-bunny::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 5.2rem;
		height: 5.2rem;
		margin: -2.6rem 0 0 -2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle, rgba(190, 210, 255, 0.32), transparent 68%);
		pointer-events: none;
	}

	.nl-bunny-shadow {
		position: absolute;
		left: 16%;
		right: 16%;
		bottom: 0.02rem;
		height: 0.55rem;
		border-radius: 50%;
		background: rgba(0, 0, 0, 0.45);
		filter: blur(1px);
	}

	.nl-bunny :global(svg) {
		position: relative;
		z-index: 1;
	}

	.nl-lantern {
		position: absolute;
		right: 3.5%;
		top: 0.1rem;
		width: 4.7rem;
		height: 7.6rem;
		z-index: 5;
		transform-origin: 50% 0;
		animation: nl-lantern-sway 4.6s ease-in-out infinite;
		pointer-events: none;
	}

	.nl-lantern-cord {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 1.55rem;
		background: linear-gradient(180deg, #8a7a5a, #d8b26a);
		transform: translateX(-50%);
	}

	.nl-lantern-cap {
		position: absolute;
		left: 50%;
		top: 1.42rem;
		width: 1.5rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #ffe0a0, #b8833a);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.4);
		transform: translateX(-50%);
		z-index: 2;
	}

	.nl-lantern-body {
		position: absolute;
		left: 50%;
		top: 1.78rem;
		width: 4.1rem;
		height: 4.3rem;
		margin-left: -2.05rem;
		border-radius: 46% 46% 44% 44% / 50% 50% 50% 50%;
		background: radial-gradient(
			circle at 38% 30%,
			#fff6c9 0%,
			#ffd166 34%,
			#f5a623 62%,
			#d9772a 100%
		);
		box-shadow:
			0 0 1.25rem rgba(255, 190, 90, 0.55),
			inset 0 0 0.8rem rgba(255, 245, 200, 0.5),
			inset -0.4rem -0.5rem 0.9rem rgba(160, 70, 20, 0.35);
		overflow: hidden;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
	}

	.nl-lantern-body::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background: repeating-linear-gradient(
			90deg,
			transparent 0 0.42rem,
			rgba(150, 70, 20, 0.22) 0.42rem 0.5rem
		);
	}

	.nl-lantern-body::after {
		content: '';
		position: absolute;
		left: 22%;
		top: 14%;
		width: 18%;
		height: 34%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		filter: blur(1px);
	}

	.nl-lantern-body i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.9rem;
		height: 0.9rem;
		margin: -0.45rem 0 0 -0.45rem;
		border-radius: 50%;
		background: #fff8dc;
		box-shadow: 0 0 0.9rem 0.3rem rgba(255, 240, 190, 0.85);
		z-index: 2;
	}

	.nl-lantern-tassel {
		position: absolute;
		left: 50%;
		top: 6.12rem;
		width: 0.34rem;
		height: 1.15rem;
		margin-left: -0.17rem;
		border-radius: 0 0 999px 999px;
		background: linear-gradient(180deg, #e4574f, #b93a34);
		box-shadow: 0 0.1rem 0.2rem rgba(0, 0, 0, 0.4);
	}

	.nl-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 1.6rem;
		width: 5.4rem;
		height: 5.4rem;
		margin-left: -2.7rem;
		border-radius: 50%;
		border: 2px dashed rgba(255, 220, 140, 0);
		transform: scale(0.86);
		transition:
			border-color 160ms ease,
			transform 160ms ease;
	}

	.nl-lantern.drop-hot .nl-lantern-body {
		transform: scale(1.08);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.35),
			0 0 2rem rgba(255, 200, 90, 0.95),
			inset 0 0 0.8rem rgba(255, 245, 200, 0.5);
		filter: brightness(1.12);
	}

	.nl-lantern.drop-hot::after {
		border-color: rgba(255, 220, 140, 0.85);
		transform: scale(1);
		animation: nl-drop-ring 1.1s ease-in-out infinite;
	}

	.nl-lantern.drop-ready .nl-lantern-body {
		transform: scale(1.15);
		box-shadow:
			0 0 0 0.28rem #fff3c4,
			0 0 0 0.55rem #f5a623,
			0 0 2.4rem rgba(255, 210, 110, 1),
			inset 0 0 0.8rem rgba(255, 245, 200, 0.6);
		filter: brightness(1.22);
	}

	.nl-lantern.lit .nl-lantern-body {
		transform: scale(1.17);
		box-shadow:
			0 0 0 0.28rem #fff3c4,
			0 0 0 0.55rem #f5a623,
			0 0 2.8rem rgba(255, 220, 120, 1),
			inset 0 0 0.8rem rgba(255, 245, 200, 0.6);
		filter: brightness(1.28);
	}

	.nl-options {
		margin-top: 0.2rem;
		gap: 0.95rem;
	}

	.nl-orb {
		isolation: isolate;
		min-height: 6.2rem;
		padding: 0.8rem 1.1rem;
		border-radius: 999px;
		border: 3px solid rgba(255, 255, 255, 0.28);
		background: linear-gradient(180deg, var(--k1), var(--k2));
		color: #ffffff;
		font-size: 1.8rem;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			inset 0 -0.38rem 0.6rem rgba(10, 15, 50, 0.28),
			0 0.42rem 0 rgba(8, 12, 40, 0.85),
			0 0.78rem 1.25rem rgba(0, 0, 0, 0.45),
			0 0 1.5rem var(--k-glow);
		text-shadow: 0 0.12rem 0 rgba(10, 15, 50, 0.35);
		overflow: visible;
	}

	.nl-orb::before {
		content: '';
		position: absolute;
		left: 11%;
		top: 12%;
		width: 32%;
		height: 22%;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0));
		pointer-events: none;
		z-index: 1;
	}

	.nl-orb-halo {
		position: absolute;
		inset: -0.5rem;
		border-radius: inherit;
		background: radial-gradient(ellipse at 50% 50%, var(--k-glow) 0%, transparent 72%);
		opacity: 0.8;
		filter: blur(2px);
		pointer-events: none;
		z-index: -1;
	}

	.nl-orb .ag-opt-icon {
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 0.7rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0.14));
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.38),
			inset 0 0 0 2px rgba(255, 255, 255, 0.32);
	}

	.nl-orb .ag-opt-word {
		z-index: 2;
	}

	.nl-orb:hover:not(:disabled):not(.dragging) {
		transform: translateY(-0.26rem) scale(1.025);
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.5),
			inset 0 -0.38rem 0.6rem rgba(10, 15, 50, 0.28),
			0 0.56rem 0 rgba(8, 12, 40, 0.85),
			0 1rem 1.5rem rgba(0, 0, 0, 0.5),
			0 0 2.1rem var(--k-glow);
	}

	.nl-orb:active:not(:disabled):not(.dragging) {
		transform: translateY(0.14rem) scale(0.98);
	}

	.nl-orb.dragging {
		z-index: 8;
		cursor: grabbing;
		border-color: #fff3c4;
		transform: translate(calc(var(--dx, 0px) * 0.16), calc(var(--dy, 0px) * 0.16)) scale(1.04);
		box-shadow:
			0 0 0 0.22rem #fff3c4,
			0 0 0 0.45rem var(--k-glow),
			0 0 2rem var(--k-glow),
			0 0.8rem 1.4rem rgba(0, 0, 0, 0.5);
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease;
	}

	.nl-orb.drag-ready {
		border-color: #fff3c4;
		box-shadow:
			0 0 0 0.25rem #f5a623,
			0 0 0 0.5rem rgba(245, 166, 35, 0.35),
			0 0 2.2rem var(--k-glow),
			0 0.8rem 1.4rem rgba(0, 0, 0, 0.5);
	}

	.nl-orb.good {
		border-color: #fff3c4;
		filter: brightness(1.12);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.35),
			0 0 2.4rem rgba(255, 210, 110, 0.9),
			0 0.5rem 1rem rgba(0, 0, 0, 0.4);
		animation: nl-opt-flare 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nl-orb .ag-tick {
		top: -0.5rem;
		right: -0.3rem;
		width: 1.75rem;
		height: 1.75rem;
	}

	.nl-drag-ghost {
		position: absolute;
		left: var(--gx, 0px);
		top: var(--gy, 0px);
		width: 2.9rem;
		height: 2.9rem;
		margin: -1.45rem 0 0 -1.45rem;
		border-radius: 50%;
		border: 3px solid rgba(255, 255, 255, 0.78);
		background: radial-gradient(circle at 35% 30%, #ffffff 0%, var(--k1) 38%, var(--k2) 100%);
		box-shadow:
			0 0 1.2rem var(--k-glow),
			0 0.35rem 0.7rem rgba(0, 0, 0, 0.4),
			inset 0 -0.25rem 0.4rem rgba(10, 15, 50, 0.3);
		z-index: 20;
		pointer-events: none;
		transition:
			transform 120ms ease,
			box-shadow 140ms ease,
			border-color 140ms ease;
	}

	.nl-drag-ghost.drag-ready {
		transform: scale(1.18);
		border-color: #fff3c4;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.35),
			0 0 1.8rem var(--k-glow),
			0 0.35rem 0.7rem rgba(0, 0, 0, 0.4);
	}

	/* ── C keyframes ───────────────────────────────────────────────────────── */
	@keyframes nl-twinkle {
		0% {
			opacity: 0.35;
		}
		100% {
			opacity: 1;
		}
	}

	@keyframes nl-moon-glow {
		0% {
			filter: drop-shadow(0 0 0.45rem rgba(255, 240, 180, 0.45));
		}
		100% {
			filter: drop-shadow(0 0 0.85rem rgba(255, 240, 180, 0.75));
		}
	}

	@keyframes nl-cloud-drift {
		from {
			translate: -0.5rem 0;
		}
		to {
			translate: 0.8rem 0;
		}
	}

	@keyframes nl-bulb-twinkle {
		0% {
			opacity: 0.55;
			filter: brightness(0.95);
		}
		100% {
			opacity: 1;
			filter: brightness(1.15);
		}
	}

	@keyframes nl-firefly-wander {
		0%,
		100% {
			opacity: 0.25;
			transform: translate(0, 0) scale(0.85);
		}
		30% {
			opacity: 1;
			transform: translate(0.65rem, -0.45rem) scale(1.1);
		}
		65% {
			opacity: 0.7;
			transform: translate(-0.4rem, -0.85rem) scale(1);
		}
	}

	@keyframes nl-lantern-sway {
		0%,
		100% {
			transform: rotate(-3deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	@keyframes nl-drop-ring {
		0%,
		100% {
			opacity: 0.65;
			transform: scale(0.96);
		}
		50% {
			opacity: 1;
			transform: scale(1.06);
		}
	}

	@keyframes nl-frame-pop {
		0% {
			filter: brightness(1);
		}
		45% {
			filter: brightness(1.16);
		}
		100% {
			filter: brightness(1.04);
		}
	}

	@keyframes nl-opt-flare {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.5rem) scale(1.06);
		}
		65% {
			transform: translateY(0.05rem) scale(0.99);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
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
		.proto-shell {
			padding: 0.55rem 0.55rem 3.8rem;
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
			padding: 0.9rem 0.75rem 0.8rem;
		}

		.proto-title {
			font-size: 1.15rem;
		}

		.ag-prompt {
			font-size: 1.72rem;
		}

		.ag-goal {
			font-size: 0.8rem;
		}

		.ag-hint {
			font-size: 0.88rem;
		}

		.proto-sub {
			font-size: 0.74rem;
		}

		.ag-stage {
			border-radius: 1.25rem;
		}

		.ag-option {
			font-size: 1.42rem;
			min-height: 5rem;
			padding: 0.8rem 0.6rem 0.6rem;
			gap: 0.5rem;
		}

		.ag-opt-icon {
			width: 2.1rem;
			height: 2.1rem;
			border-radius: 0.7rem;
		}

		.ag-options {
			gap: 0.6rem;
		}

		.ag-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.ag-win-kicker {
			margin-bottom: 0.4rem;
			padding: 0.12rem 0.5rem;
			font-size: 0.6rem;
			letter-spacing: 0.03em;
		}

		/* A mobile */
		.pl-stage {
			padding: 0.4rem 0.5rem 0.8rem;
		}

		.pl-top {
			height: 8.1rem;
		}

		.pl-lumi {
			top: 0.2rem;
			right: 5%;
			width: 2.7rem;
			height: 2.7rem;
		}

		.pl-cloud-1 {
			top: 0.85rem;
			left: 5%;
			transform: scale(0.76);
		}

		.pl-cloud-2 {
			top: 1.9rem;
			left: 24%;
			transform: scale(0.55);
		}

		.pl-cloud-3 {
			display: none;
		}

		.pl-easel {
			top: 0.3rem;
			width: 9.2rem;
			height: 7.2rem;
		}

		.pl-frame {
			width: 8.8rem;
			height: 6.8rem;
			padding: 0.34rem;
			border-width: 3px;
			border-radius: 0.95rem;
		}

		.pl-easel-leg-l {
			left: 1rem;
		}

		.pl-easel-leg-r {
			right: 1rem;
		}

		.pl-easel-tray {
			left: 0.2rem;
			right: 0.2rem;
		}

		.pl-bunny {
			left: 0.25rem;
			bottom: 0.05rem;
			width: 3.8rem;
			height: 3.8rem;
		}

		.pl-swing {
			top: 0.75rem;
			left: 0.35rem;
			width: 2.6rem;
			height: 3.9rem;
		}

		.pl-swing-rope {
			left: 0.64rem;
			width: 1.32rem;
			height: 1.85rem;
		}

		.pl-swing-seat {
			left: 0.4rem;
			top: 2.12rem;
			width: 1.8rem;
			height: 0.44rem;
		}

		.pl-swing-top::before,
		.pl-swing-top::after {
			height: 1.8rem;
		}

		.pl-slide {
			top: 1.2rem;
			right: 0.3rem;
			width: 3.2rem;
			height: 5.2rem;
			transform: scale(0.8);
			transform-origin: top right;
		}

		.pl-flower-1 {
			left: 4.9rem;
			bottom: 0.3rem;
			transform: scale(0.8);
		}

		.pl-flower-2 {
			display: none;
		}

		.pl-flower-3 {
			right: 0.6rem;
			bottom: 0.3rem;
			transform: scale(0.8);
		}

		.pl-hopscotch {
			right: 0.3rem;
			bottom: 0.35rem;
			transform: scale(0.62);
			transform-origin: right bottom;
		}

		.pl-tree-1 {
			top: 4.6rem;
			left: 2.2rem;
			transform: scale(0.74);
		}

		.pl-tree-2 {
			top: 4.9rem;
			right: 2.4rem;
			transform: scale(0.64);
		}

		.pl-butterfly-1 {
			top: 3rem;
			left: 12%;
			transform: scale(0.8);
		}

		.pl-butterfly-2 {
			top: 2rem;
			right: 10%;
			transform: scale(0.8);
		}

		.pl-hopscotch i {
			width: 1.1rem;
			height: 1.1rem;
		}

		/* B mobile */
		.gh-stage {
			padding: 0.4rem 0.5rem 3.2rem;
		}

		.gh-top {
			height: 8rem;
		}

		.gh-sign {
			width: 9.1rem;
			height: 7.7rem;
		}

		.gh-frame {
			top: 1.4rem;
			height: 5.9rem;
			padding: 0.34rem;
			border-width: 3px;
			border-radius: 0.92rem;
		}

		.gh-rope {
			height: 1.1rem;
		}

		.gh-sun {
			top: 2.7rem;
			right: calc(19% - 1.5rem);
			width: 3rem;
			height: 3rem;
		}

		.gh-sun-glow {
			top: 1.4rem;
			right: 7%;
			width: 7rem;
			height: 7rem;
		}

		.gh-sunrays {
			right: calc(19% - 8rem);
			top: calc(4.2rem - 8rem);
			width: 16rem;
			height: 16rem;
		}

		.gh-cloud-1 {
			top: 0.85rem;
			left: 5%;
			transform: scale(0.72);
		}

		.gh-cloud-2 {
			top: 1.9rem;
			left: 28%;
			transform: scale(0.5);
		}

		.gh-cloud-3 {
			display: none;
		}

		.gh-kite-1 {
			top: 1.2rem;
			left: 15%;
			transform: rotate(45deg) scale(0.8);
		}

		.gh-kite-2 {
			top: 2.2rem;
			left: 42%;
			transform: rotate(45deg) scale(0.6);
		}

		.gh-bunny {
			left: 0.2rem;
			bottom: 0.05rem;
			width: 3.6rem;
			height: 3.6rem;
		}

		.gh-swing {
			top: 1.05rem;
			left: 0.4rem;
			width: 2.5rem;
			height: 3.8rem;
			transform: scale(0.82);
			transform-origin: top left;
		}

		.gh-slide {
			top: 1.7rem;
			right: 0.3rem;
			transform: scale(0.8);
			transform-origin: top right;
		}

		.gh-tree-1 {
			top: 4.8rem;
			left: 2rem;
			transform: scale(0.72);
		}

		.gh-tree-2 {
			top: 5rem;
			right: 2.2rem;
			transform: scale(0.62);
		}

		.gh-lamp {
			display: none;
		}

		.gh-options {
			gap: 0.65rem;
		}

		.gh-card {
			min-height: 5.6rem;
			padding: 1.05rem 0.55rem 0.85rem;
		}

		.gh-handle {
			width: 3rem;
			height: 1.4rem;
			top: -0.92rem;
		}

		/* C mobile */
		.nl-stage {
			padding: 0.4rem 0.5rem 0.8rem;
		}

		.nl-top {
			height: 8.1rem;
		}

		.nl-frame {
			top: 0.55rem;
			width: 8.7rem;
			height: 6.8rem;
			padding: 0.34rem;
			border-width: 3px;
			border-radius: 0.95rem;
		}

		.nl-moon {
			left: 5%;
			top: 0.6rem;
			width: 2.1rem;
			height: 2.1rem;
			box-shadow: inset -0.52rem -0.1rem 0 0 #fff3c4;
		}

		.nl-cloud-1 {
			top: 2.1rem;
			left: 5%;
			transform: scale(0.74);
		}

		.nl-cloud-2 {
			display: none;
		}

		.nl-bunny {
			left: 0.2rem;
			bottom: 0.05rem;
			width: 3.7rem;
			height: 3.7rem;
		}

		.nl-bunny::before {
			width: 4rem;
			height: 4rem;
			margin: -2rem 0 0 -2rem;
		}

		.nl-lantern {
			right: 0.15rem;
			top: 0.05rem;
			width: 3.5rem;
			height: 6.5rem;
		}

		.nl-lantern-cord {
			height: 1.15rem;
		}

		.nl-lantern-cap {
			top: 1.05rem;
			width: 1.2rem;
			height: 0.36rem;
		}

		.nl-lantern-body {
			top: 1.36rem;
			width: 3.2rem;
			height: 3.5rem;
			margin-left: -1.6rem;
		}

		.nl-lantern-tassel {
			top: 5rem;
			height: 0.95rem;
		}

		.nl-lantern::after {
			top: 1.2rem;
			width: 4.2rem;
			height: 4.2rem;
			margin-left: -2.1rem;
		}

		.nl-swing {
			top: 0.95rem;
			left: 0.3rem;
		}

		.nl-slide {
			top: 1.55rem;
			right: 0.1rem;
			transform: scale(0.82);
			transform-origin: top right;
		}

		.nl-tree-1 {
			top: 4.8rem;
			left: 2rem;
			transform: scale(0.7);
		}

		.nl-tree-2 {
			top: 5rem;
			right: 2rem;
			transform: scale(0.6);
		}

		.nl-lights i {
			width: 0.42rem;
			height: 0.5rem;
		}

		.nl-firefly-2,
		.nl-firefly-4 {
			display: none;
		}

		.nl-options {
			gap: 0.65rem;
		}

		.nl-orb {
			min-height: 5.4rem;
			padding: 0.7rem 0.6rem;
		}

		.nl-orb .ag-opt-icon {
			width: 1.8rem;
			height: 1.8rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}

		.cue-shared-row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.3rem;
		}
	}

	/* ── Reduced motion: ambient off, 0 s transitions, sparks hidden ───────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher *,
		.ag-stage *,
		.ag-stage *::before,
		.ag-stage *::after {
			transition-duration: 0s !important;
			transition-delay: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(svg *),
		.proto-shell :global(.lumi-sun),
		.proto-shell :global(.lumi-sun-rays),
		.ag-stage :global(svg *),
		.proto-tab,
		.proto-tab-key,
		.proto-switcher-arrow,
		.proto-switcher-tab,
		.ag-option,
		.ag-option.good,
		.ag-option.wrong,
		.ag-opt-icon,
		.ag-tick,
		.ag-burst,
		.ag-spark,
		.ag-ribbon,
		.ag-win-stars span,
		.pl-cloud,
		.pl-swing,
		.pl-butterfly,
		.pl-flower,
		.pl-frame,
		.pl-bunny.hop,
		.gh-cloud,
		.gh-sun-glow,
		.gh-sunrays,
		.gh-kite,
		.gh-mote,
		.gh-lamp::after,
		.gh-hang,
		.gh-swing,
		.gh-frame,
		.gh-bunny.hop,
		.nl-stars,
		.nl-moon,
		.nl-cloud,
		.nl-lights i,
		.nl-firefly,
		.nl-lantern,
		.nl-lantern::after,
		.nl-swing,
		.nl-frame,
		.nl-bunny.hop {
			animation: none !important;
		}

		.ag-burst {
			display: none !important;
		}

		.ag-spark {
			display: none !important;
		}

		.ag-option.good,
		.ag-option.wrong,
		.pl-bunny.hop,
		.gh-bunny.hop,
		.nl-bunny.hop {
			transform: none !important;
		}

		.ag-ribbon {
			opacity: 1;
			transform: scaleX(1);
		}
	}
</style>
