<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Push or pull redesign, round 2 (doorway iterations).
	 *
	 * Round 1 picked "A Doorway signs". Round 2 keeps the magic doorway,
	 * greeter Bunny and two wooden Push / Pull signs, and iterates three
	 * distinct interaction + sticker/UI takes over the same four demo boards
	 * mirroring the level ladder (levels 1, 4, 7, 10):
	 *   A Sunny porch doorway (dr-) — drag a sign plate onto the doorway or tap.
	 *   B Sunset lantern doorway (lt-) — slide the brass door bolt or tap a side.
	 *   C Moonlit step doorway (mn-) — press and slide between glowing step pads or tap.
	 * Reuses only shared BatchSceneArt (game="push-pull" scenes), BunnyFace
	 * (face.happy), FruitArt (apple + watermelon) and Confetti.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SHARED_SCENES,
		SIGN_GLYPH,
		TOTAL_DEMO_BOARDS,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type PushPullDemoBoard
	} from '#lib/push-pull-prototype.js';
	import { PUSH_PULL_ROUNDS, type PushPullId } from '#lib/push-pull.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SIGN_DRAG_PX = 24;
	const BOLT_DRAG_PX = 36;
	const PAD_DRAG_PX = 14;

	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.8rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const LANTERNS = [0, 1, 2];
	const STARS = [0, 1, 2, 3, 4, 5];
	const FIREFLIES = [0, 1, 2, 3, 4, 5];
	const BULB_SAG = [0.1, 0.6, 1, 1.2, 1.2, 1, 0.6, 0.1];
	const FAIRY = [0, 1, 2, 3, 4, 5, 6, 7];
	const DONE_DOTS = [0, 1, 2, 3, 4, 5];
	const EMPTY_PIPS = (): boolean[] => Array.from({ length: PUSH_PULL_ROUNDS }, () => false);

	let iteration = $state<PrototypeMechanicKey>('A');
	let mounted = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/push-pull', { locale }));

	// ── Shared round state (all three doorway takes use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(EMPTY_PIPS());
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<PushPullId | null>(null);
	let wrongPick = $state<PushPullId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.pushpull_prompt());
	const hintText = $derived(m.pushpull_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);

	function labelFor(value: PushPullId): string {
		return value === 'push' ? m.pushpull_push() : m.pushpull_pull();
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

	function clearDrags(): void {
		drReset();
		ltReset();
		mnReset();
	}

	function start(): void {
		clearTimers();
		clearDrags();
		board = 0;
		pips = EMPTY_PIPS();
		done = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: PushPullId): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			picked = value;
			wrongPick = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongPick = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
				}
			});
		} else {
			picked = value;
			wrongPick = value;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongPick = null;
			});
		}
	}

	// ── A: drag a wooden sign plate onto the doorway (or tap it) ──────────
	interface SignDrag {
		option: PushPullId;
		x: number;
		y: number;
		over: boolean;
	}
	let drStageEl = $state<HTMLDivElement | null>(null);
	let drDoorwayEl = $state<HTMLDivElement | null>(null);
	let drDrag = $state<SignDrag | null>(null);
	let drPointerId = -1;
	let drStartX = 0;
	let drStartY = 0;
	let drMoved = false;
	let drOption: PushPullId | null = null;
	let drStageBox: DOMRect | null = null;
	let drDropBox: DOMRect | null = null;
	let drSuppressClick = false;

	function insideBox(box: DOMRect | null, x: number, y: number, pad: number): boolean {
		if (!box) return false;
		return (
			x >= box.left - pad && x <= box.right + pad && y >= box.top - pad && y <= box.bottom + pad
		);
	}

	function drReset(): void {
		drPointerId = -1;
		drMoved = false;
		drOption = null;
		drStageBox = null;
		drDropBox = null;
		drDrag = null;
		drSuppressClick = false;
	}

	function drSignDown(option: PushPullId, event: PointerEvent): void {
		if (done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		drPointerId = event.pointerId;
		drStartX = event.clientX;
		drStartY = event.clientY;
		drMoved = false;
		drOption = option;
		drSuppressClick = false;
		drDrag = null;
		drStageBox = drStageEl?.getBoundingClientRect() ?? null;
		drDropBox = drDoorwayEl?.getBoundingClientRect() ?? null;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		} catch {
			// pointer capture is a progressive enhancement; window listeners still track the drag
		}
	}

	function drPointerMove(event: PointerEvent): void {
		if (drPointerId === -1 || event.pointerId !== drPointerId || !drOption) return;
		if (!drMoved) {
			if (Math.hypot(event.clientX - drStartX, event.clientY - drStartY) < SIGN_DRAG_PX) return;
			drMoved = true;
		}
		const over = insideBox(drDropBox, event.clientX, event.clientY, 10);
		drDrag = {
			option: drOption,
			x: event.clientX - (drStageBox?.left ?? 0),
			y: event.clientY - (drStageBox?.top ?? 0),
			over
		};
	}

	function drPointerUp(event: PointerEvent): void {
		if (drPointerId === -1 || event.pointerId !== drPointerId) return;
		const option = drOption;
		const wasMoved = drMoved;
		const drag = drDrag;
		drPointerId = -1;
		drMoved = false;
		drOption = null;
		drStageBox = null;
		drDropBox = null;
		drDrag = null;
		if (wasMoved) {
			drSuppressClick = true;
			setTimeout(() => {
				drSuppressClick = false;
			}, 0);
			if (drag?.over && option) answer(option);
		}
	}

	function drPointerCancel(event: PointerEvent): void {
		if (drPointerId === -1 || event.pointerId !== drPointerId) return;
		drPointerId = -1;
		drMoved = false;
		drOption = null;
		drStageBox = null;
		drDropBox = null;
		drDrag = null;
	}

	function drSignClick(option: PushPullId): void {
		if (drSuppressClick) {
			drSuppressClick = false;
			return;
		}
		answer(option);
	}

	// ── B: slide the brass door bolt left / right (or tap a side) ──────────
	interface BoltDrag {
		dx: number;
		side: 'left' | 'right' | null;
	}
	let ltTrackEl = $state<HTMLDivElement | null>(null);
	let ltDrag = $state<BoltDrag | null>(null);
	let ltPointerId = -1;
	let ltStartX = 0;
	let ltMoved = $state(false);
	let ltMaxDx = 96;

	function ltReset(): void {
		ltPointerId = -1;
		ltMoved = false;
		ltDrag = null;
	}

	function ltKnobDown(event: PointerEvent): void {
		if (done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		ltPointerId = event.pointerId;
		ltStartX = event.clientX;
		ltMoved = false;
		const width = ltTrackEl?.getBoundingClientRect().width ?? 320;
		ltMaxDx = Math.max(48, width * 0.3);
		ltDrag = { dx: 0, side: null };
		try {
			(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		} catch {
			// window listeners still track the drag without pointer capture
		}
	}

	function ltPointerMove(event: PointerEvent): void {
		if (ltPointerId === -1 || event.pointerId !== ltPointerId || !ltDrag) return;
		const dx = event.clientX - ltStartX;
		const clamped = Math.max(-ltMaxDx, Math.min(ltMaxDx, dx));
		if (!ltMoved && Math.abs(dx) >= BOLT_DRAG_PX) ltMoved = true;
		const side = ltMoved
			? dx <= -BOLT_DRAG_PX
				? 'left'
				: dx >= BOLT_DRAG_PX
					? 'right'
					: null
			: null;
		ltDrag = { dx: clamped, side };
	}

	function ltPointerUp(event: PointerEvent): void {
		if (ltPointerId === -1 || event.pointerId !== ltPointerId) return;
		const side = ltDrag?.side ?? null;
		const moved = ltMoved;
		ltPointerId = -1;
		ltMoved = false;
		ltDrag = null;
		if (moved && side) {
			const option = side === 'left' ? current.options[0] : current.options[1];
			if (option) answer(option);
		}
	}

	function ltPointerCancel(event: PointerEvent): void {
		if (ltPointerId === -1 || event.pointerId !== ltPointerId) return;
		ltPointerId = -1;
		ltMoved = false;
		ltDrag = null;
	}

	// ── C: press and slide between the glowing step pads (or tap one) ──────
	interface PadDrag {
		start: PushPullId;
		over: PushPullId | null;
		moved: boolean;
	}
	let mnDrag = $state<PadDrag | null>(null);
	let mnPointerId = -1;
	let mnStartX = 0;
	let mnStartY = 0;
	let mnSuppressClick = false;

	function mnReset(): void {
		mnPointerId = -1;
		mnDrag = null;
		mnSuppressClick = false;
	}

	function mnPadAt(x: number, y: number): PushPullId | null {
		const pads = document.querySelectorAll<HTMLElement>('.mn-pad');
		for (const pad of pads) {
			const r = pad.getBoundingClientRect();
			if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
				return (pad.dataset.option as PushPullId) ?? null;
			}
		}
		return null;
	}

	function mnPadDown(option: PushPullId, event: PointerEvent): void {
		if (done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		mnPointerId = event.pointerId;
		mnStartX = event.clientX;
		mnStartY = event.clientY;
		mnDrag = { start: option, over: option, moved: false };
		try {
			(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
		} catch {
			// window listeners still track the drag without pointer capture
		}
	}

	function mnPointerMove(event: PointerEvent): void {
		if (mnPointerId === -1 || event.pointerId !== mnPointerId || !mnDrag) return;
		const moved =
			mnDrag.moved || Math.hypot(event.clientX - mnStartX, event.clientY - mnStartY) >= PAD_DRAG_PX;
		if (!moved) return;
		const over = mnPadAt(event.clientX, event.clientY);
		mnDrag = { start: mnDrag.start, over, moved: true };
	}

	function mnPointerUp(event: PointerEvent): void {
		if (mnPointerId === -1 || event.pointerId !== mnPointerId) return;
		const drag = mnDrag;
		mnPointerId = -1;
		mnDrag = null;
		if (!drag || !drag.moved) return;
		mnSuppressClick = true;
		setTimeout(() => {
			mnSuppressClick = false;
		}, 0);
		if (drag.over) answer(drag.over);
	}

	function mnPointerCancel(event: PointerEvent): void {
		if (mnPointerId === -1 || event.pointerId !== mnPointerId) return;
		mnPointerId = -1;
		mnDrag = null;
		mnSuppressClick = true;
		setTimeout(() => {
			mnSuppressClick = false;
		}, 0);
	}

	function mnPadClick(option: PushPullId): void {
		if (mnSuppressClick) {
			mnSuppressClick = false;
			return;
		}
		answer(option);
	}

	function onWindowPointerMove(event: PointerEvent): void {
		drPointerMove(event);
		ltPointerMove(event);
		mnPointerMove(event);
	}

	function onWindowPointerUp(event: PointerEvent): void {
		drPointerUp(event);
		ltPointerUp(event);
		mnPointerUp(event);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		drPointerCancel(event);
		ltPointerCancel(event);
		mnPointerCancel(event);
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
			// ignore history failures; the variant still switched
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
		mounted = true;
		try {
			const query = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(query) && query !== iteration) {
				iteration = query;
				start();
			}
		} catch {
			// ignore malformed URL; stay on variant A
		}
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: PushPullDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} → ${b.answer} · options ${b.options.join('/')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : `${promptText} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice: done
			? '—'
			: correct && picked
				? `Picked ${picked} ✓`
				: wrongActive && picked
					? `Picked ${picked} · not ${current.answer}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

	const bulbLeft = (index: number): string => `${5 + index * 12.8}%`;
</script>

{#snippet sparks(extra: string)}
	<span class="pp-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="pp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div
		class="proto-done pp-done pp-done-{cfg.key}"
		data-mechanic={cfg.key}
		data-done-variant={cfg.key}
	>
		<Confetti />
		<span class="pp-done-glow" aria-hidden="true"></span>
		<span class="pp-done-dots" aria-hidden="true">
			{#each DONE_DOTS as dot (dot)}
				<i class={`pp-done-dot pp-done-dot-${dot + 1}`}></i>
			{/each}
		</span>
		<div class="pp-win-art" aria-hidden="true">
			<span class="pp-win-star pp-win-star-1">✦</span>
			<span class="pp-win-star pp-win-star-2">✦</span>
			<span class="pp-win-cue pp-win-cue-apple"><FruitArt fruit="apple" i={0} /></span>
			<span class="pp-win-cue pp-win-cue-melon"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="pp-done-cheer">{m.cheer()}</p>
		<div class="pp-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn pp-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Push or pull redesign round 2 (doorway iterations)</title>
</svelte:head>

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={mounted ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Push or pull — doorway iterations</h1>
		<p class="proto-lede">
			Round 1 picked <strong>A Doorway signs</strong>. Round 2 keeps the magic doorway, greeter
			Bunny and the two wooden Push / Pull signs, and iterates
			<strong>three distinct interaction + sticker/UI takes</strong> over the same four validated demo
			boards (levels 1, 4, 7, 10).
		</p>
		<ul class="proto-takes">
			<li>
				<b>A Sunny porch doorway</b> — drag a wooden sign plate onto the magic doorway, or tap it.
			</li>
			<li>
				<b>B Sunset lantern doorway</b> — slide the big brass door bolt left / right, or tap a side.
			</li>
			<li>
				<b>C Moonlit step doorway</b> — press and slide between the glowing step pads, or tap one.
			</li>
		</ul>
		<p class="proto-fine">
			Real rules: localized <code>pushpull_prompt</code> (
			<strong class="proto-prompt">“{m.pushpull_prompt()}”</strong>), <code>pushpull_hint</code> (
			<strong class="proto-hint">“{m.pushpull_hint()}”</strong>), <code>pushpull_push</code> /
			<code>pushpull_pull</code> (<strong>“{m.pushpull_push()}” / “{m.pushpull_pull()}”</strong>), 3
			honey pips, a 1040 ms right-answer hold (pip fills 140 ms in), a 900 ms wrong lock with
			<strong>“{m.tryAgain()}”</strong>, and a win card with <code>&lt;Confetti /&gt;</code>, apple
			+ watermelon stickers, 3 stars and <strong>“{m.replay()}”</strong>. Shared art only:
			<code>BatchSceneArt</code> (<code>game="push-pull"</code>), <code>BunnyFace</code>
			(<code>face.happy</code>) and <code>FruitArt</code> — no new art keys or messages.
		</p>
		<p class="proto-boards">
			Boards validated at module load against <code>PUSH_PULL_LEVELS</code>,
			<code>SCENE_ANSWER</code>, <code>PUSH_PULL_ROUNDS</code> and seeded
			<code>pickRounds</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? ' · ' : ''}{boardSummary(b)}{/each}
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Push or pull doorway iterations">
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
				<span class="proto-tab-art swatch-{item.key}" aria-hidden="true"><i></i></span>
				<span class="proto-tab-key">{item.key}</span>
				<span class="proto-tab-copy">
					<strong>{item.label}</strong>
					<small>{item.tagline}</small>
				</span>
			</button>
		{/each}
	</div>

	<div class="proto-work" role="tabpanel" aria-label={active.label}>
		<div
			class="card proto-play-card variant-{iteration}"
			data-play-variant={iteration}
			data-variant={iteration}
		>
			{#if !done}
				<div class="pp-top">
					<div class="pips pp-pips" aria-hidden="true">
						{#each pips as on, index (index)}
							<span class="pip pp-pip" class:full={on} data-pip={index}></span>
						{/each}
					</div>
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				</div>
				<h2 class="proto-title">{m.pushpull_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pp-ask">
					<p class="pp-prompt">{promptText}</p>
					<p class="pp-hint">{hintText}</p>
				</div>
				<p class="pp-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Sunny porch doorway (dr-) ─────────────────────────── -->
				<div
					class="pp-stage dr-stage"
					bind:this={drStageEl}
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
					data-drag={done ? '' : drDrag ? (drDrag.over ? 'over' : 'carry') : ''}
					data-dragging={drDrag ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p
							class="feedback pp-feedback"
							class:good={correct}
							class:retry={wrongActive}
							aria-live="polite"
						>
							{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
						</p>
						<div class="dr-sky" aria-hidden="true">
							<span class="dr-sun"></span>
							<span class="dr-cloud dr-cloud-1"></span>
							<span class="dr-cloud dr-cloud-2"></span>
							<span class="dr-cloud dr-cloud-3"></span>
							<span class="dr-bird dr-bird-1"></span>
							<span class="dr-bird dr-bird-2"></span>
						</div>
						<div class="dr-hills" aria-hidden="true">
							<span class="dr-hill dr-hill-1"></span>
							<span class="dr-hill dr-hill-2"></span>
							<span class="dr-hill dr-hill-3"></span>
							<span class="dr-fence"></span>
						</div>
						<div class="dr-house">
							<div class="dr-roof" aria-hidden="true">
								<span class="dr-awning"></span>
								<span class="dr-eave"></span>
								<span class="dr-lantern"></span>
							</div>
							<div class="dr-row">
								<div class="dr-side dr-side-left" aria-hidden="true">
									<div class="dr-plant">
										<span class="dr-pot"></span>
										<span class="dr-leaf dr-leaf-1"></span>
										<span class="dr-leaf dr-leaf-2"></span>
										<span class="dr-leaf dr-leaf-3"></span>
										<span class="dr-bloom"></span>
									</div>
									<div class="dr-bunny" class:hop={correct}>
										<BunnyFace emotion="happy" i={board} />
									</div>
								</div>
								<div
									class="dr-doorway"
									bind:this={drDoorwayEl}
									class:glow={correct}
									class:drop={!!drDrag && drDrag.over}
									data-drop={drDrag ? (drDrag.over ? 'over' : 'armed') : 'idle'}
								>
									<span class="dr-aura" aria-hidden="true"></span>
									<span class="dr-crest" aria-hidden="true"><i></i><i></i><i></i></span>
									<div class="dr-frame" class:glow={correct}>
										<span class="dr-nail dr-nail-1"></span>
										<span class="dr-nail dr-nail-2"></span>
										<span class="dr-nail dr-nail-3"></span>
										<span class="dr-nail dr-nail-4"></span>
										<div class="dr-scene">
											<BatchSceneArt game="push-pull" scene={current.scene} />
										</div>
									</div>
									<span class="dr-threshold" aria-hidden="true"></span>
									<span class="dr-mat" aria-hidden="true"></span>
									{#if correct}
										<span class="dr-beams" aria-hidden="true">
											<i></i><i></i><i></i><i></i><i></i><i></i>
										</span>
									{/if}
								</div>
								<div class="dr-side dr-side-right" aria-hidden="true">
									<div class="dr-cottage">
										<span class="dr-window"><i></i></span>
										<span class="dr-door-arch"></span>
										<span class="dr-door">
											<i class="dr-door-panel dr-door-panel-1"></i>
											<i class="dr-door-panel dr-door-panel-2"></i>
											<i class="dr-knob"></i>
										</span>
										<span class="dr-flowerbox"><i></i><i></i><i></i></span>
										<span class="dr-step"></span>
									</div>
								</div>
							</div>
							<div class="dr-deck" aria-hidden="true">
								<span class="dr-rail"></span>
								<span class="dr-blossom dr-blossom-1"></span>
								<span class="dr-blossom dr-blossom-2"></span>
								<span class="dr-blossom dr-blossom-3"></span>
							</div>
						</div>
						<div class="dr-signs" role="group" aria-label={promptText}>
							{#each current.options as option, oi (option)}
								{@const chosen = correct && picked === option}
								{@const carried = !!drDrag && drDrag.option === option && drDrag.over}
								{@const lifted = !!drDrag && drDrag.option === option && !drDrag.over}
								<button
									type="button"
									class="pp-opt dr-sign"
									class:good={chosen}
									class:wrong={wrongActive && wrongPick === option}
									class:lifted
									class:carried
									data-option={option}
									data-dir={SIGN_GLYPH[option]}
									data-slot={oi === 0 ? 'left' : 'right'}
									data-drag={lifted ? 'carry' : carried ? 'over' : 'idle'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => drSignClick(option)}
									onpointerdown={(event) => drSignDown(option, event)}
								>
									<span class="dr-rope" aria-hidden="true"><i></i><i></i></span>
									<span class="dr-plank">
										<span class="pp-opt-glyph dr-arrow" aria-hidden="true">
											{SIGN_GLYPH[option]}
										</span>
										<span class="pp-opt-word dr-word">{labelFor(option)}</span>
									</span>
									{#if chosen}{@render sparks('dr-burst')}{/if}
								</button>
							{/each}
						</div>
						{#if drDrag}
							<span
								class="dr-ghost"
								class:over={drDrag.over}
								style={`left:${drDrag.x}px; top:${drDrag.y}px;`}
								aria-hidden="true"
							>
								<span class="dr-ghost-arrow">{SIGN_GLYPH[drDrag.option]}</span>
								<span class="dr-ghost-word">{labelFor(drDrag.option)}</span>
							</span>
						{/if}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Sunset lantern doorway (lt-) ──────────────────────── -->
				<div
					class="pp-stage lt-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
					data-drag={done ? '' : ltDrag ? (ltDrag.side ?? 'center') : ''}
					data-dragging={ltDrag && ltMoved ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p
							class="feedback pp-feedback"
							class:good={correct}
							class:retry={wrongActive}
							aria-live="polite"
						>
							{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
						</p>
						<div class="lt-sky" aria-hidden="true">
							<span class="lt-sun"></span>
							<span class="lt-cloud lt-cloud-1"></span>
							<span class="lt-cloud lt-cloud-2"></span>
							{#each STARS as star (star)}
								<i class="lt-star lt-star-{star + 1}"></i>
							{/each}
							<span class="lt-fireflies">
								{#each FIREFLIES as fly (fly)}
									<i class="lt-firefly lt-firefly-{fly + 1}"></i>
								{/each}
							</span>
						</div>
						<div class="lt-hills" aria-hidden="true">
							<span class="lt-hill lt-hill-1"></span>
							<span class="lt-hill lt-hill-2"></span>
							<span class="lt-hill lt-hill-3"></span>
							<span class="lt-pines"><i></i><i></i><i></i></span>
						</div>
						<div class="lt-house">
							<div class="lt-roof" aria-hidden="true">
								<span class="lt-eave"></span>
								{#each LANTERNS as lantern (lantern)}
									<span class="lt-lantern lt-lantern-{lantern + 1}"></span>
								{/each}
							</div>
							<div class="lt-row">
								<div class="lt-side-l" aria-hidden="true">
									<span class="lt-glowpad"></span>
									<div class="lt-bunny" class:hop={correct}>
										<BunnyFace emotion="happy" i={board} />
									</div>
								</div>
								<div class="lt-portal" class:glow={correct}>
									<span class="lt-aura" aria-hidden="true"></span>
									<span class="lt-fanlight" aria-hidden="true"></span>
									<div class="lt-frame" class:glow={correct}>
										<span class="lt-rivet lt-rivet-1"></span>
										<span class="lt-rivet lt-rivet-2"></span>
										<span class="lt-rivet lt-rivet-3"></span>
										<span class="lt-rivet lt-rivet-4"></span>
										<div class="lt-scene">
											<BatchSceneArt game="push-pull" scene={current.scene} />
										</div>
									</div>
									<span class="lt-threshold" aria-hidden="true"></span>
									{#if correct}
										<span class="lt-beams" aria-hidden="true">
											<i></i><i></i><i></i><i></i><i></i><i></i>
										</span>
									{/if}
								</div>
								<div class="lt-side-r" aria-hidden="true">
									<span class="lt-window"></span>
									<span class="lt-plant">
										<span class="lt-pot"></span>
										<span class="lt-frond lt-frond-1"></span>
										<span class="lt-frond lt-frond-2"></span>
										<span class="lt-frond lt-frond-3"></span>
									</span>
								</div>
							</div>
							<div class="lt-deck" aria-hidden="true"></div>
						</div>
						<div class="lt-bolt">
							<div class="lt-track" bind:this={ltTrackEl}>
								<button
									type="button"
									class="lt-groove"
									aria-label={active.dragHint}
									onpointerdown={ltKnobDown}
								>
									<span class="lt-end lt-end-l" aria-hidden="true"></span>
									<span class="lt-end lt-end-r" aria-hidden="true"></span>
									<span
										class="lt-knob"
										class:left={picked !== null && current.options[0] === picked}
										class:right={picked !== null && current.options[1] === picked}
										class:good={correct}
										class:wrong={wrongActive}
										class:dragging={ltDrag !== null}
										style={`--lt-dx:${ltDrag ? Math.round(ltDrag.dx) : 0}px;`}
										data-side={picked === null
											? 'center'
											: current.options[0] === picked
												? 'left'
												: 'right'}
										data-drag-x={ltDrag ? Math.round(ltDrag.dx) : 0}
										aria-hidden="true"
									>
										<span class="lt-knob-grip"></span>
									</span>
								</button>
								<div class="lt-sides" role="group" aria-label={promptText}>
									{#each current.options as option, oi (option)}
										{@const chosen = correct && picked === option}
										{@const armed = !!ltDrag && ltDrag.side === (oi === 0 ? 'left' : 'right')}
										<button
											type="button"
											class="pp-opt lt-side"
											class:good={chosen}
											class:wrong={wrongActive && wrongPick === option}
											class:armed
											data-option={option}
											data-dir={SIGN_GLYPH[option]}
											data-side={oi === 0 ? 'left' : 'right'}
											data-armed={armed ? 'true' : 'false'}
											disabled={feedback !== null}
											aria-label={labelFor(option)}
											onclick={() => answer(option)}
										>
											<span class="pp-opt-glyph lt-arrow" aria-hidden="true">
												{SIGN_GLYPH[option]}
											</span>
											<span class="pp-opt-word lt-word">{labelFor(option)}</span>
											{#if chosen}{@render sparks('lt-burst')}{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Moonlit step doorway (mn-) ─────────────────────────── -->
				<div
					class="pp-stage mn-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-round={current.id}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-picked={done ? '' : (picked ?? '')}
					data-feedback={done ? '' : (feedback ?? '')}
					data-pips={pips.filter(Boolean).length}
					data-drag={done ? '' : mnDrag ? (mnDrag.over ?? 'none') : ''}
					data-dragging={mnDrag && mnDrag.moved ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<p
							class="feedback pp-feedback"
							class:good={correct}
							class:retry={wrongActive}
							aria-live="polite"
						>
							{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
						</p>
						<div class="mn-sky" aria-hidden="true">
							<span class="mn-moon"></span>
							<span class="mn-cloud"></span>
							<span class="mn-shoot"></span>
							{#each STARS as star (star)}
								<i class="mn-star mn-star-{star + 1}"></i>
							{/each}
							<span class="mn-fireflies">
								{#each FIREFLIES as fly (fly)}
									<i class="mn-firefly mn-firefly-{fly + 1}"></i>
								{/each}
							</span>
						</div>
						<div class="mn-hills" aria-hidden="true">
							<span class="mn-hill mn-hill-1"></span>
							<span class="mn-hill mn-hill-2"></span>
							<span class="mn-hill mn-hill-3"></span>
							<span class="mn-pines"><i></i><i></i><i></i></span>
						</div>
						<div class="mn-house">
							<div class="mn-roof" aria-hidden="true">
								<span class="mn-eave"></span>
								<span class="mn-string">
									{#each BULB_SAG as sag, index (index)}
										<i
											class="mn-bulb"
											style={`left:${bulbLeft(index)}; top:${sag}rem; animation-delay:${-index * 0.34}s;`}
										></i>
									{/each}
								</span>
							</div>
							<div class="mn-row">
								<div class="mn-side-l" aria-hidden="true">
									<div class="mn-bunny" class:hop={correct}>
										<BunnyFace emotion="happy" i={board} />
									</div>
								</div>
								<div class="mn-portal" class:glow={correct}>
									<span class="mn-aura" aria-hidden="true"></span>
									<div class="mn-frame" class:glow={correct}>
										<span class="mn-fairy" aria-hidden="true">
											{#each FAIRY as fairy (fairy)}
												<i></i>
											{/each}
										</span>
										<div class="mn-scene">
											<BatchSceneArt game="push-pull" scene={current.scene} />
										</div>
									</div>
									<span class="mn-threshold" aria-hidden="true"></span>
									<span class="mn-mat" aria-hidden="true"></span>
									{#if correct}
										<span class="mn-beams" aria-hidden="true">
											<i></i><i></i><i></i><i></i><i></i><i></i>
										</span>
									{/if}
								</div>
								<div class="mn-side-r" aria-hidden="true">
									<span class="mn-post"><i class="mn-lamp"></i></span>
								</div>
							</div>
							<div class="mn-deck" aria-hidden="true"></div>
						</div>
						<div class="mn-pads" role="group" aria-label={promptText}>
							{#each current.options as option, oi (option)}
								{@const chosen = correct && picked === option}
								{@const over = !!mnDrag && mnDrag.over === option}
								{@const dim = !!mnDrag && mnDrag.moved && mnDrag.over !== option}
								<button
									type="button"
									class="pp-opt mn-pad"
									class:good={chosen}
									class:wrong={wrongActive && wrongPick === option}
									class:over={over && !chosen}
									class:dim
									data-option={option}
									data-dir={SIGN_GLYPH[option]}
									data-slot={oi === 0 ? 'left' : 'right'}
									data-drag={mnDrag ? (over ? 'over' : dim ? 'dim' : 'idle') : 'idle'}
									disabled={feedback !== null}
									aria-label={labelFor(option)}
									onclick={() => mnPadClick(option)}
									onpointerdown={(event) => mnPadDown(option, event)}
								>
									<span class="mn-pad-glow" aria-hidden="true"></span>
									<span class="pp-opt-glyph mn-arrow" aria-hidden="true">
										{SIGN_GLYPH[option]}
									</span>
									<span class="pp-opt-word mn-word">{labelFor(option)}</span>
									{#if chosen}{@render sparks('mn-burst')}{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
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

	<section class="proto-tray" aria-label="Shared art in Push or pull">
		<h2>
			Shared art reused
			<small>
				<code>BatchSceneArt</code> (6 existing <code>push-pull</code> scenes),
				<code>BunnyFace</code>
				(<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon) and
				<code>Confetti</code> — existing shared components, no new art keys or messages in this doorway
				round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SHARED_SCENES as scene, index (scene)}
				<figure class="cue-item" data-art={`scene:${scene}`}>
					<span class="cue-art"><BatchSceneArt game="push-pull" {scene} /></span>
					<figcaption>
						<code>push-pull / {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face:happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={3} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit:apple">
				<span class="cue-art"><FruitArt fruit="apple" i={0} /></span>
				<figcaption>
					<code>fruit.apple</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="fruit:watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={2} /></span>
				<figcaption>
					<code>fruit.watermelon</code><small class="cue-shared">shared</small>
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
		padding-bottom: 4.6rem;
	}

	.proto-banner {
		margin: 0.85rem 0 0.8rem;
		padding: 0.95rem 1.15rem 1rem;
		border-radius: 1.3rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(120% 90% at 100% 0%, rgba(190, 224, 255, 0.5), transparent 55%),
			radial-gradient(90% 80% at 0% 100%, rgba(255, 224, 166, 0.5), transparent 60%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f2f9ff);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-badge {
		display: inline-block;
		padding: 0.2rem 0.62rem;
		border-radius: 999px;
		background: #ffe6c2;
		color: #8f5a1e;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.proto-banner h1 {
		margin: 0.35rem 0 0.3rem;
		font-size: 1.55rem;
		letter-spacing: -0.01em;
	}

	.proto-lede {
		margin: 0;
		color: var(--ink);
		line-height: 1.45;
		font-size: 0.92rem;
	}

	.proto-takes {
		list-style: none;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		margin: 0.6rem 0 0.5rem;
		padding: 0;
	}

	.proto-takes li {
		padding: 0.42rem 0.6rem;
		border-radius: 0.8rem;
		background: rgba(255, 255, 255, 0.72);
		border: 1px solid #f0e2cb;
		font-size: 0.78rem;
		line-height: 1.35;
		color: var(--ink-soft);
	}

	.proto-takes b {
		display: block;
		color: #8a4f16;
		font-size: 0.8rem;
	}

	.proto-fine,
	.proto-boards {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.76rem;
		line-height: 1.5;
	}

	.proto-shell .proto-banner code {
		font-size: 0.86em;
		background: #f7ead4;
		padding: 0.02rem 0.28rem;
		border-radius: 0.3rem;
		overflow-wrap: anywhere;
	}

	.proto-boards {
		margin-top: 0.3rem;
		font-size: 0.72rem;
		opacity: 0.9;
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
		gap: 0.55rem;
		padding: 0.55rem 0.65rem;
		border-radius: 1.05rem;
		border: 2px solid #ecd9bd;
		background: #fffdf7;
		text-align: left;
		cursor: pointer;
		color: var(--ink);
		font: inherit;
		min-width: 0;
		min-height: 44px;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
	}

	.proto-tab:hover {
		transform: translateY(-2px);
		box-shadow: 0 0.3rem 0.7rem rgba(150, 110, 60, 0.14);
	}

	.proto-tab.active {
		border-color: #f5a623;
		background: #fff6e2;
		box-shadow: 0 0.3rem 0.8rem rgba(245, 166, 35, 0.22);
	}

	.proto-tab-art {
		position: relative;
		flex: none;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 0.75rem;
		overflow: hidden;
		border: 2px solid rgba(120, 70, 25, 0.25);
	}

	.proto-tab-art i {
		position: absolute;
		left: 50%;
		bottom: 0.28rem;
		width: 0.95rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.55rem 0.55rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #f6d9a8, #b97c42);
		border: 1.5px solid #8a5726;
	}

	.swatch-A {
		background: linear-gradient(180deg, #7cc8ff 0%, #c9ecff 45%, #9fd37e 46%, #6fae54 100%);
	}

	.swatch-B {
		background: linear-gradient(
			180deg,
			#2a1b55 0%,
			#7a3d7a 42%,
			#e06a58 66%,
			#ffb25e 67%,
			#4a2c52 68%,
			#2f1b3e 100%
		);
	}

	.swatch-B i {
		background: linear-gradient(180deg, #5b3a5f, #2c1b38);
		border-color: #d9a44a;
		border-radius: 0.55rem 0.55rem 0.12rem 0.12rem;
	}

	.swatch-C {
		background: linear-gradient(
			180deg,
			#0f153d 0%,
			#2a2f73 52%,
			#6a58b0 66%,
			#1c1840 67%,
			#141238 100%
		);
	}

	.swatch-C i {
		background: linear-gradient(180deg, #584a92, #282253);
		border-color: #e2b56b;
	}

	.proto-tab-key {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-weight: 800;
		font-size: 0.85rem;
	}

	.proto-tab-copy {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.proto-tab-copy strong {
		font-size: 0.86rem;
	}

	.proto-tab-copy small {
		margin-top: 0.15rem;
		font-size: 0.7rem;
		color: var(--ink-soft);
	}

	.proto-work {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16.5rem;
		gap: 1rem;
		align-items: start;
	}

	.proto-play-card {
		padding: 0.9rem 1.05rem 0.9rem;
		min-width: 0;
		transition:
			border-color 200ms ease,
			background 200ms ease;
	}

	.proto-play-card.variant-A {
		border-color: #f0d9b5;
		background: linear-gradient(180deg, #fffdf8, #fffaf0);
	}

	.proto-play-card.variant-B {
		border-color: #e2b56b;
		background: linear-gradient(180deg, #fffaf2 0%, #fdf1e4 100%);
	}

	.proto-play-card.variant-C {
		border-color: #b9c1f0;
		background: linear-gradient(180deg, #fbfbff 0%, #f1f2ff 100%);
	}

	.proto-play-card :global(.card) {
		color: var(--ink);
	}

	.pp-top {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
	}

	.pp-pips {
		margin: 0.1rem 0 0.2rem;
	}

	.pp-pips .pp-pip {
		width: 1.2rem;
		height: 1.2rem;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.55);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.pp-pips .pp-pip.full {
		transform: scale(1.12);
		box-shadow:
			0 0 0 3px rgba(245, 166, 35, 0.22),
			0 0 0.6rem rgba(245, 166, 35, 0.45);
	}

	.proto-kicker {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #b07a3a;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.proto-title {
		margin: 0.12rem 0 0.1rem;
		text-align: center;
		font-size: 1.6rem;
		letter-spacing: -0.01em;
	}

	.proto-sub {
		margin: 0 auto 0.4rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.84rem;
		line-height: 1.4;
	}

	.pp-ask {
		max-width: 31rem;
		margin: 0.45rem auto 0.35rem;
		padding: 0.5rem 1.05rem 0.55rem;
		border-radius: 1.05rem;
		text-align: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.variant-A .pp-ask {
		background: linear-gradient(180deg, #fff4dc, #ffe8c0);
		border: 2px solid #f1cf94;
		box-shadow:
			0 0.22rem 0 #e4c083,
			0 0.45rem 0.8rem rgba(150, 100, 30, 0.12);
	}

	.variant-B .pp-ask {
		background: linear-gradient(135deg, #3b2358 0%, #6d3767 58%, #a24d55 100%);
		border: 2px solid #d9a44a;
		color: #fff7ea;
		box-shadow:
			0 0.25rem 0 #2a183e,
			0 0.45rem 0.9rem rgba(60, 20, 70, 0.25);
	}

	.variant-C .pp-ask {
		background: linear-gradient(135deg, #182052 0%, #2e367f 58%, #4d4596 100%);
		border: 2px solid #8fa0ff;
		color: #f2f4ff;
		box-shadow:
			0 0.25rem 0 #10143a,
			0 0.45rem 0.9rem rgba(15, 20, 70, 0.25);
	}

	.pp-prompt {
		margin: 0;
		font-size: 1.55rem;
		font-weight: 900;
		line-height: 1.15;
		letter-spacing: 0.005em;
	}

	.pp-hint {
		margin: 0.2rem 0 0;
		font-size: 0.82rem;
		font-weight: 600;
		line-height: 1.35;
		opacity: 0.85;
	}

	.variant-B .pp-hint {
		color: #f3dfc4;
	}

	.variant-C .pp-hint {
		color: #cbd2ff;
	}

	.pp-helper {
		margin: 0.38rem auto 0;
		max-width: 31rem;
		text-align: center;
		font-size: 0.8rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.pp-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.pp-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage + option mechanics ──────────────────────────────────── */
	.pp-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.3),
			0 0.5rem 1rem rgba(120, 80, 30, 0.12);
	}

	.pp-stage[data-phase='done'] {
		padding: 0.4rem;
		background: linear-gradient(180deg, #fff8ea, #eef8ff);
	}

	.lt-stage[data-phase='done'] {
		background: linear-gradient(180deg, #2a1b55, #6b3566 60%, #b6534e);
		border-color: #d9a44a;
	}

	.mn-stage[data-phase='done'] {
		background: linear-gradient(180deg, #141a4a, #2c3279 60%, #4a3f8c);
		border-color: #8fa0ff;
	}

	.pp-opt {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		min-width: 0;
		min-height: 3.9rem;
		padding: 0.45rem 0.7rem;
		border: 3px solid transparent;
		background: transparent;
		color: inherit;
		font: inherit;
		font-weight: 800;
		font-size: 1.3rem;
		line-height: 1.1;
		cursor: pointer;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			opacity 160ms ease,
			filter 160ms ease;
	}

	.pp-opt:disabled {
		cursor: default;
	}

	.pp-opt:focus-visible {
		outline: 3px solid #3f7fd6;
		outline-offset: 3px;
	}

	.pp-opt > * {
		pointer-events: none;
	}

	.pp-opt-word {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.pp-opt-glyph {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 999px;
		font-size: 1.35rem;
		font-weight: 800;
		line-height: 1;
		pointer-events: none;
	}

	.pp-burst {
		position: absolute;
		left: 50%;
		top: 44%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 9;
		pointer-events: none;
	}

	.pp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation: pp-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.pp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.pp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.pp-spark:nth-child(4n) {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 2px;
		transform: rotate(35deg);
	}

	.pp-feedback {
		position: absolute;
		z-index: 30;
		left: 50%;
		top: 0.85rem;
		transform: translateX(-50%);
		margin: 0;
		padding: 0;
		border-radius: 999px;
		font-size: 1rem;
		font-weight: 900;
		letter-spacing: 0.01em;
		line-height: 1.3;
		white-space: nowrap;
		pointer-events: none;
		color: transparent;
		background: transparent;
		box-shadow: none;
		transition:
			background-color 120ms ease,
			color 120ms ease;
	}

	.pp-feedback:empty {
		display: none;
	}

	.pp-feedback.good {
		padding: 0.34rem 1.05rem;
		color: #ffffff;
		background: #5da85f;
		box-shadow:
			0 0 0 3px rgba(255, 255, 255, 0.85),
			0 0.35rem 0.7rem rgba(30, 80, 35, 0.35);
		animation: pp-feedback-pop 480ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.pp-feedback.retry {
		padding: 0.34rem 1.05rem;
		color: #ffffff;
		background: #e4574f;
		box-shadow:
			0 0 0 3px rgba(255, 255, 255, 0.85),
			0 0.35rem 0.7rem rgba(120, 30, 25, 0.35);
		animation: pp-feedback-shake 420ms ease-in-out both;
	}

	/* ── A — Sunny porch doorway (dr-) ─────────────────────────────────────── */
	.dr-stage {
		background: linear-gradient(
			180deg,
			#74c4ff 0%,
			#b3e2ff 28%,
			#e8f6ff 50%,
			#c6e9b4 60%,
			#93cc74 100%
		);
		padding: 0 0 0.85rem;
	}

	.dr-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.dr-sun {
		position: absolute;
		top: 1.75rem;
		left: 7%;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffe066 55%, #f7b733);
		box-shadow: 0 0 2.2rem 0.55rem rgba(255, 224, 102, 0.65);
		animation: pp-sun-pulse 3.6s ease-in-out infinite;
	}

	.dr-sun::before {
		content: '';
		position: absolute;
		inset: -1.8rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 224, 102, 0.6) 0deg 7deg,
			transparent 7deg 22deg
		);
		mask-image: radial-gradient(circle, transparent 0 36%, #000 42%, transparent 74%);
		-webkit-mask-image: radial-gradient(circle, transparent 0 36%, #000 42%, transparent 74%);
		animation: pp-sun-rays 32s linear infinite;
	}

	.dr-cloud {
		position: absolute;
		width: 4.1rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			1.2rem 0.25rem 0 -0.15rem #ffffff,
			-1rem 0.3rem 0 -0.2rem #ffffff,
			0.2rem -0.5rem 0 -0.15rem #ffffff;
		animation: pp-cloud-drift 13s ease-in-out infinite alternate;
	}

	.dr-cloud-1 {
		top: 2.3rem;
		left: 27%;
	}

	.dr-cloud-2 {
		top: 3.6rem;
		left: 62%;
		width: 3.1rem;
		height: 0.8rem;
		opacity: 0.85;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.dr-cloud-3 {
		top: 1.35rem;
		left: 47%;
		width: 2.5rem;
		height: 0.65rem;
		opacity: 0.75;
		animation-duration: 21s;
	}

	.dr-bird {
		position: absolute;
		width: 1rem;
		height: 0.5rem;
		opacity: 0.55;
	}

	.dr-bird::before,
	.dr-bird::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.5rem;
		border-top: 2px solid #6b5a48;
		border-radius: 50%;
	}

	.dr-bird::before {
		left: 0;
		rotate: -12deg;
	}

	.dr-bird::after {
		right: 0;
		rotate: 12deg;
	}

	.dr-bird-1 {
		top: 3.9rem;
		left: 36%;
	}

	.dr-bird-2 {
		top: 4.5rem;
		left: 73%;
		scale: 0.8;
	}

	.dr-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.5rem;
		height: 6rem;
		z-index: 1;
		pointer-events: none;
	}

	.dr-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.dr-hill-1 {
		left: -6%;
		width: 46%;
		height: 5.2rem;
		background: linear-gradient(180deg, #b6e08f, #8cc66a);
	}

	.dr-hill-2 {
		right: -8%;
		width: 52%;
		height: 6rem;
		background: linear-gradient(180deg, #a5d67e, #7fbd5c);
	}

	.dr-hill-3 {
		left: 30%;
		width: 44%;
		height: 3.4rem;
		background: #93cb70;
		opacity: 0.85;
	}

	.dr-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 1.2rem;
		height: 1.5rem;
		background:
			linear-gradient(180deg, transparent 0 40%, #f7ead4 40% 56%, transparent 56%),
			repeating-linear-gradient(90deg, #fbf1df 0 0.42rem, transparent 0.42rem 0.95rem);
		opacity: 0.88;
	}

	.dr-house {
		position: relative;
		z-index: 2;
	}

	.dr-roof {
		position: relative;
		height: 2.95rem;
	}

	.dr-awning {
		position: absolute;
		left: 1rem;
		right: 1rem;
		top: 0.8rem;
		height: 1.5rem;
		border-radius: 0.7rem 0.7rem 0.9rem 0.9rem;
		background: repeating-linear-gradient(90deg, #ec7a55 0 1.05rem, #fff3df 1.05rem 2.1rem);
		box-shadow:
			0 0.25rem 0 #c65d3f,
			0 0.5rem 0.8rem rgba(80, 45, 15, 0.22);
	}

	.dr-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.55rem;
		background:
			radial-gradient(circle at 50% 0, #ec7a55 0 0.44rem, transparent 0.47rem) 0 0 / 2.1rem 0.55rem
				repeat-x,
			radial-gradient(circle at 50% 0, #fff3df 0 0.44rem, transparent 0.47rem) 1.05rem 0 / 2.1rem
				0.55rem repeat-x;
	}

	.dr-eave {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 2.42rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a86b3b, #7d4a22);
		box-shadow: 0 0.2rem 0.35rem rgba(60, 35, 10, 0.25);
	}

	.dr-lantern {
		position: absolute;
		top: 2.25rem;
		right: 6.2rem;
		width: 1.1rem;
		height: 1.5rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		border: 2px solid #8f5a1e;
		background: radial-gradient(circle at 50% 55%, #fff8d6 0 22%, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.9rem 0.2rem rgba(255, 214, 102, 0.65);
		transform-origin: 50% -0.5rem;
		animation: pp-lantern-sway 3.4s ease-in-out infinite;
	}

	.dr-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.55rem;
		background: #7d4a22;
		transform: translateX(-50%);
	}

	.dr-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.3rem;
		width: 0.5rem;
		height: 0.22rem;
		border-radius: 999px;
		background: #7d4a22;
		transform: translateX(-50%);
	}

	.dr-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 0.5rem 0.85rem 0;
	}

	.dr-side {
		flex: 0 0 auto;
		display: flex;
		align-items: flex-end;
		justify-content: center;
	}

	.dr-side-left {
		position: relative;
		width: 6.6rem;
		height: 11.6rem;
		gap: 0.12rem;
		padding-bottom: 0.25rem;
	}

	.dr-bunny {
		position: relative;
		z-index: 3;
		width: 4.25rem;
		height: 4.25rem;
		margin-bottom: 0.2rem;
		filter: drop-shadow(0 0.35rem 0.35rem rgba(60, 35, 10, 0.28));
	}

	.dr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dr-bunny.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dr-plant {
		position: relative;
		width: 2.2rem;
		height: 2.9rem;
		margin-bottom: 0.15rem;
	}

	.dr-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.6rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #d98a5a, #b96a3e);
		box-shadow:
			inset 0 2px 0 rgba(255, 220, 190, 0.5),
			0 0.18rem 0.3rem rgba(80, 45, 15, 0.25);
	}

	.dr-pot::before {
		content: '';
		position: absolute;
		left: -0.12rem;
		right: -0.12rem;
		top: -0.18rem;
		height: 0.32rem;
		border-radius: 0.2rem;
		background: #c97a4c;
	}

	.dr-leaf {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 0.42rem;
		height: 1.5rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #7ac26c, #4f9a52);
		transform-origin: 50% 100%;
		animation: pp-leaf-sway 3.2s ease-in-out infinite;
	}

	.dr-leaf-1 {
		transform: translateX(-50%) rotate(-32deg);
	}

	.dr-leaf-2 {
		transform: translateX(-50%) rotate(28deg);
		background: linear-gradient(180deg, #6bb86c, #448c47);
		animation-delay: -1.1s;
	}

	.dr-leaf-3 {
		bottom: 1.15rem;
		transform: translateX(-50%) rotate(-2deg);
		background: linear-gradient(180deg, #8ad07a, #5aa85a);
		animation-delay: -0.6s;
	}

	.dr-bloom {
		position: absolute;
		left: 50%;
		bottom: 2.45rem;
		width: 0.58rem;
		height: 0.58rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 35%, #ff8fa3 40% 100%);
		box-shadow:
			0.3rem 0.18rem 0 -0.05rem #ff8fa3,
			-0.3rem 0.18rem 0 -0.05rem #ff8fa3;
	}

	.dr-doorway {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 1.5rem;
		margin: 0 0.15rem;
	}

	.dr-aura {
		position: absolute;
		left: 50%;
		top: 53%;
		width: 16rem;
		height: 14rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 240, 190, 0.85) 0 28%,
			rgba(255, 214, 120, 0.35) 52%,
			transparent 72%
		);
		filter: blur(2px);
		z-index: 0;
		pointer-events: none;
		animation: pp-aura-pulse 3.8s ease-in-out infinite;
	}

	.dr-crest {
		position: absolute;
		top: 0;
		z-index: 3;
		display: flex;
		gap: 0.2rem;
		padding: 0.26rem 0.6rem;
		border-radius: 999px;
		border: 2px solid #c98a3a;
		background: linear-gradient(180deg, #fff3d0, #ffd98a);
		box-shadow: 0 0.18rem 0 #a5692a;
	}

	.dr-crest i {
		width: 0.42rem;
		height: 0.42rem;
		rotate: 45deg;
		border-radius: 1px;
		background: #f5a623;
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
	}

	.dr-crest i:nth-child(2) {
		background: #ffffff;
		width: 0.52rem;
		height: 0.52rem;
	}

	.dr-frame {
		position: relative;
		z-index: 2;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 1.35rem;
		border: 3px solid #b0703a;
		background: linear-gradient(180deg, #f6d9a8 0%, #d9a363 45%, #b97c42 100%);
		box-shadow:
			0 0.42rem 0 #7d4a21,
			0 0.85rem 1.2rem rgba(60, 35, 10, 0.3),
			inset 0 0.14rem 0 rgba(255, 240, 215, 0.65);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease,
			transform 200ms ease;
	}

	.dr-frame::before {
		content: '';
		position: absolute;
		inset: 0.22rem;
		border-radius: 1.05rem;
		border: 1.5px dashed rgba(120, 70, 25, 0.35);
		pointer-events: none;
	}

	.dr-scene {
		width: 11rem;
		height: 11rem;
		max-width: 100%;
		display: grid;
		place-items: center;
		border-radius: 0.95rem;
		background: #fff7e8;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 2px rgba(169, 106, 51, 0.35),
			inset 0 0.4rem 0.8rem rgba(80, 45, 15, 0.18);
	}

	.dr-scene :global(.batch-scene-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		max-width: 100%;
		margin: 0;
	}

	.dr-nail {
		position: absolute;
		z-index: 3;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #d99a2b 70%);
		box-shadow: 0 1px 1px rgba(60, 35, 10, 0.45);
	}

	.dr-nail-1 {
		top: 0.34rem;
		left: 0.36rem;
	}

	.dr-nail-2 {
		top: 0.34rem;
		right: 0.36rem;
	}

	.dr-nail-3 {
		bottom: 0.36rem;
		left: 0.36rem;
	}

	.dr-nail-4 {
		bottom: 0.36rem;
		right: 0.36rem;
	}

	.dr-threshold {
		width: 12.6rem;
		max-width: 100%;
		height: 0.55rem;
		margin-top: -0.05rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: linear-gradient(180deg, #b98a5c, #8f5f38);
		box-shadow: 0 0.18rem 0.35rem rgba(60, 35, 10, 0.3);
		z-index: 1;
	}

	.dr-mat {
		width: 6.2rem;
		height: 0.6rem;
		margin-top: 0.28rem;
		border-radius: 999px;
		border: 2px solid #b5523c;
		background: repeating-linear-gradient(90deg, #e07a5f 0 0.5rem, #fff1d6 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(60, 35, 10, 0.25);
	}

	.dr-doorway.drop .dr-frame {
		border-color: #f5a623;
		transform: translateY(-0.18rem) scale(1.04);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.42rem 0 #7d4a21,
			0 1rem 1.6rem rgba(245, 166, 35, 0.45);
		animation: pp-drop-pulse 0.8s ease-in-out infinite alternate;
	}

	.dr-doorway.drop .dr-aura {
		background: radial-gradient(
			circle,
			rgba(255, 236, 170, 0.95) 0 34%,
			rgba(245, 166, 35, 0.45) 58%,
			transparent 74%
		);
	}

	.dr-frame.glow {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.42rem #f5a623,
			0 0.42rem 0 #7d4a21,
			0 1rem 1.7rem rgba(245, 166, 35, 0.5);
	}

	.dr-doorway.glow .dr-aura {
		background: radial-gradient(
			circle,
			rgba(210, 245, 190, 0.95) 0 30%,
			rgba(255, 220, 120, 0.6) 55%,
			transparent 75%
		);
		animation: pp-aura-pulse 1.6s ease-in-out infinite;
	}

	.dr-beams,
	.lt-beams,
	.mn-beams {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0;
		height: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dr-beams i,
	.lt-beams i,
	.mn-beams i {
		position: absolute;
		left: -0.25rem;
		bottom: 0;
		width: 0.5rem;
		height: 12.5rem;
		border-radius: 999px;
		background: linear-gradient(0deg, rgba(255, 236, 160, 0.9), rgba(255, 236, 160, 0));
		filter: blur(1px);
		transform-origin: 50% 100%;
		animation: pp-beam-pulse 0.9s ease-in-out infinite alternate;
	}

	.dr-beams i:nth-child(1),
	.lt-beams i:nth-child(1),
	.mn-beams i:nth-child(1) {
		rotate: -72deg;
	}

	.dr-beams i:nth-child(2),
	.lt-beams i:nth-child(2),
	.mn-beams i:nth-child(2) {
		rotate: -42deg;
		animation-delay: -0.2s;
	}

	.dr-beams i:nth-child(3),
	.lt-beams i:nth-child(3),
	.mn-beams i:nth-child(3) {
		rotate: -14deg;
		animation-delay: -0.4s;
	}

	.dr-beams i:nth-child(4),
	.lt-beams i:nth-child(4),
	.mn-beams i:nth-child(4) {
		rotate: 14deg;
		animation-delay: -0.1s;
	}

	.dr-beams i:nth-child(5),
	.lt-beams i:nth-child(5),
	.mn-beams i:nth-child(5) {
		rotate: 42deg;
		animation-delay: -0.3s;
	}

	.dr-beams i:nth-child(6),
	.lt-beams i:nth-child(6),
	.mn-beams i:nth-child(6) {
		rotate: 72deg;
		animation-delay: -0.5s;
	}

	.dr-side-right {
		width: 5.6rem;
		height: 11.6rem;
	}

	.dr-cottage {
		position: relative;
		width: 5.2rem;
		height: 10rem;
		border-radius: 0.7rem 0.7rem 0.25rem 0.25rem;
		border: 2.5px solid #c58a4d;
		background: linear-gradient(180deg, #ffe8c4 0%, #f6cd9a 55%, #e6b57c 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 248, 230, 0.6),
			0 0.3rem 0.5rem rgba(60, 35, 10, 0.22);
		overflow: hidden;
	}

	.dr-window {
		position: absolute;
		top: 0.65rem;
		left: 0.55rem;
		width: 1.85rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		border: 2px solid #a86d34;
		background: linear-gradient(135deg, #cfefff 0 45%, #eaf8ff 46% 100%);
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.8);
	}

	.dr-window::before,
	.dr-window::after {
		content: '';
		position: absolute;
		background: #a86d34;
	}

	.dr-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 2px;
		transform: translateX(-50%);
	}

	.dr-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 2px;
		transform: translateY(-50%);
	}

	.dr-door-arch {
		position: absolute;
		right: 0.45rem;
		top: 0.45rem;
		width: 2rem;
		height: 2.2rem;
		border-radius: 999px 999px 0 0;
		border: 2px solid #a86d34;
		border-bottom: none;
		background: #d9a363;
	}

	.dr-door {
		position: absolute;
		right: 0.45rem;
		bottom: 0.45rem;
		width: 2rem;
		height: 6.1rem;
		border-radius: 1rem 1rem 0.15rem 0.15rem;
		border: 2px solid #8f5a2a;
		background: linear-gradient(180deg, #c98546, #9c5f2c);
		box-shadow: inset 0 0.12rem 0 rgba(255, 225, 190, 0.4);
	}

	.dr-door-panel {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		border-radius: 0.3rem;
		background: rgba(110, 65, 25, 0.32);
		box-shadow: inset 0 0 0 1.5px rgba(255, 225, 190, 0.25);
	}

	.dr-door-panel-1 {
		top: 1rem;
		height: 1.6rem;
	}

	.dr-door-panel-2 {
		top: 3rem;
		height: 2.2rem;
	}

	.dr-knob {
		position: absolute;
		left: 0.25rem;
		top: 3.1rem;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		border: 1.5px solid #7d4a1f;
		background: #ffd166;
	}

	.dr-flowerbox {
		position: absolute;
		left: 0.5rem;
		top: 2.6rem;
		width: 2.1rem;
		height: 0.68rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #c97a4c, #9c5a33);
		box-shadow: 0 0.15rem 0.2rem rgba(60, 35, 10, 0.25);
	}

	.dr-flowerbox i {
		position: absolute;
		top: -0.55rem;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #ff8fa3 35% 100%);
	}

	.dr-flowerbox i:nth-child(1) {
		left: 0.08rem;
	}

	.dr-flowerbox i:nth-child(2) {
		left: 0.74rem;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 35% 100%);
	}

	.dr-flowerbox i:nth-child(3) {
		right: 0.1rem;
		background: radial-gradient(circle, #ffd24a 0 30%, #ff8fa3 35% 100%);
	}

	.dr-step {
		position: absolute;
		left: -0.25rem;
		right: 0.45rem;
		bottom: 0;
		height: 0.45rem;
		border-radius: 0.25rem;
		background: #cdb592;
		box-shadow: 0 0.15rem 0.2rem rgba(60, 35, 10, 0.2);
	}

	.dr-deck {
		position: relative;
		height: 6.8rem;
		border-top: 3px solid #8a5726;
		background-image:
			repeating-linear-gradient(90deg, rgba(80, 45, 15, 0.18) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #d39c62 0%, #b97f48 40%, #a06a38 100%);
		box-shadow: inset 0 0.25rem 0 rgba(255, 230, 190, 0.35);
	}

	.dr-rail {
		position: absolute;
		left: 1.2rem;
		right: 1.2rem;
		top: 0.3rem;
		height: 1.45rem;
		border-top: 3px solid #f6e4c4;
		background: repeating-linear-gradient(90deg, #f0d9b2 0 0.34rem, transparent 0.34rem 1.3rem);
		border-radius: 0.2rem;
		opacity: 0.62;
	}

	.dr-blossom {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 36% 100%);
		box-shadow:
			0.34rem 0 0 -0.1rem #ffffff,
			-0.34rem 0 0 -0.1rem #ffffff,
			0 0.34rem 0 -0.1rem #ffffff;
		opacity: 0.9;
	}

	.dr-blossom-1 {
		left: 0.6rem;
		bottom: 0.55rem;
	}

	.dr-blossom-2 {
		right: 0.7rem;
		bottom: 0.75rem;
	}

	.dr-blossom-3 {
		right: 2.2rem;
		bottom: 0.35rem;
		scale: 0.7;
	}

	.dr-signs {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		margin: -5.6rem 0.95rem 0;
		padding: 0 0.1rem;
	}

	.dr-sign {
		min-height: 5.4rem;
		padding: 0.55rem 0 0;
		border: 3px solid transparent;
		border-radius: 1.2rem;
		background: transparent;
		color: #3f2a1c;
		box-shadow: none;
	}

	.dr-rope {
		position: absolute;
		top: -0.05rem;
		left: 50%;
		display: flex;
		justify-content: space-between;
		width: 5.4rem;
		height: 1.1rem;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.dr-rope i {
		width: 0.22rem;
		height: 100%;
		border-radius: 999px;
		background: linear-gradient(180deg, #8f6a44, #c9a06a);
		box-shadow: inset 0 0 0 1px rgba(60, 35, 10, 0.25);
	}

	.dr-rope i:first-child {
		rotate: -12deg;
	}

	.dr-rope i:last-child {
		rotate: 12deg;
	}

	.dr-plank {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		width: 100%;
		min-height: 4.8rem;
		padding: 0.42rem 0.7rem;
		border-radius: 1.05rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #f3c98c 0%, #dea564 48%, #c98b4a 100%);
		box-shadow:
			0 0.32rem 0 #8a5726,
			0 0.55rem 0.85rem rgba(60, 35, 10, 0.28),
			inset 0 0.14rem 0 rgba(255, 244, 220, 0.65);
		overflow: hidden;
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease,
			filter 160ms ease;
	}

	.dr-plank::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			8deg,
			rgba(110, 65, 25, 0.1) 0 2px,
			transparent 2px 0.6rem
		);
		pointer-events: none;
	}

	.dr-arrow {
		width: 2.5rem;
		height: 2.5rem;
		border: 2.5px solid #a86d34;
		background: linear-gradient(180deg, #fffaf0, #ffe8bf);
		color: #8f5a1e;
		font-size: 1.45rem;
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8),
			0 0.16rem 0 rgba(120, 70, 25, 0.35);
		animation: pp-sign-bob 2.8s ease-in-out infinite;
	}

	.dr-sign:nth-child(2) .dr-arrow {
		animation-delay: -1.4s;
	}

	.dr-word {
		font-size: 1.45rem;
		letter-spacing: 0.01em;
		text-shadow: 0 1px 0 rgba(255, 240, 215, 0.6);
	}

	.dr-sign:hover:not(:disabled) {
		transform: translateY(-0.22rem) rotate(-0.4deg);
	}

	.dr-sign:hover:not(:disabled) .dr-plank {
		filter: brightness(1.05);
		box-shadow:
			0 0.42rem 0 #8a5726,
			0 0.75rem 1rem rgba(60, 35, 10, 0.32),
			inset 0 0.14rem 0 rgba(255, 244, 220, 0.7);
	}

	.dr-sign:active:not(:disabled) {
		transform: translateY(0.05rem) scale(0.99);
	}

	.dr-sign.lifted {
		opacity: 0.42;
		transform: scale(0.97);
	}

	.dr-sign.lifted .dr-plank {
		border-style: dashed;
		box-shadow: 0 0.15rem 0 #8a5726;
	}

	.dr-sign.carried {
		opacity: 0.55;
		transform: scale(0.97);
	}

	.dr-sign.carried .dr-plank {
		border-color: #f5a623;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.4);
	}

	.dr-sign.good {
		z-index: 6;
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.6rem 1rem rgba(140, 90, 20, 0.35);
		animation: pp-opt-pop 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dr-sign.good .dr-plank {
		border-color: #4f9a52;
		background: linear-gradient(180deg, #f1fbec 0%, #cdeec6 55%, #a9dc9f 100%);
		color: #235a29;
	}

	.dr-sign.good .dr-arrow {
		border-color: #c4841a;
		background: linear-gradient(180deg, #ffe9a8, #f5a623);
		color: #ffffff;
	}

	.dr-sign.wrong {
		z-index: 6;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
		animation: pp-wobble 420ms ease-in-out 1;
	}

	.dr-sign.wrong .dr-plank {
		border-color: #d14a43;
		background: linear-gradient(180deg, #fff3f1 0%, #f8cfcb 100%);
		color: #9c342e;
	}

	.dr-ghost {
		position: absolute;
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.45rem 0.95rem 0.45rem 0.5rem;
		border-radius: 1rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #f6cf95, #d99c58);
		color: #3f2a1c;
		font-weight: 800;
		font-size: 1.35rem;
		line-height: 1;
		box-shadow: 0 0.55rem 0.9rem rgba(40, 25, 10, 0.35);
		transform: translate(-50%, -72%) rotate(-4deg);
		pointer-events: none;
		animation: pp-ghost-wiggle 0.6s ease-in-out infinite alternate;
	}

	.dr-ghost.over {
		border-color: #5da85f;
		background: linear-gradient(180deg, #f1fbec, #cdeec6);
		color: #235a29;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0 0 0.38rem #f5a623,
			0 0.55rem 0.9rem rgba(40, 25, 10, 0.3);
		transform: translate(-50%, -78%) scale(1.08) rotate(0deg);
	}

	.dr-ghost-arrow {
		display: grid;
		place-items: center;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 50%;
		border: 2px solid #a86d34;
		background: #fffaf0;
		color: #8f5a1e;
	}

	/* ── B — Sunset lantern doorway (lt-) ──────────────────────────────────── */
	.lt-stage {
		background: linear-gradient(
			180deg,
			#1f1947 0%,
			#45307a 26%,
			#8a447f 48%,
			#e06a58 66%,
			#ffb25e 82%,
			#6b3a5a 82%,
			#3d2340 100%
		);
		padding: 0 0 0.9rem;
	}

	.lt-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.lt-sun {
		position: absolute;
		left: 50%;
		top: 7.2rem;
		width: 6.2rem;
		height: 6.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 50% 35%, #fff3c0, #ffd166 42%, #ff8f5e 78%, #f06a58);
		box-shadow:
			0 0 0 0.8rem rgba(255, 170, 100, 0.18),
			0 0 2.8rem 1rem rgba(255, 150, 90, 0.55);
		animation: pp-sun-pulse 4.4s ease-in-out infinite;
	}

	.lt-cloud {
		position: absolute;
		width: 3.4rem;
		height: 0.8rem;
		border-radius: 999px;
		background: #ffd9c2;
		opacity: 0.38;
		box-shadow:
			1rem 0.22rem 0 -0.14rem #ffd9c2,
			-0.8rem 0.24rem 0 -0.18rem #ffd9c2;
		animation: pp-cloud-drift 16s ease-in-out infinite alternate;
	}

	.lt-cloud-1 {
		top: 2.5rem;
		left: 10%;
	}

	.lt-cloud-2 {
		top: 4.2rem;
		right: 7%;
		width: 2.8rem;
		animation-duration: 21s;
		animation-direction: alternate-reverse;
	}

	.lt-star {
		position: absolute;
		width: 0.48rem;
		height: 0.48rem;
		background: #fff8e4;
		clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
		animation: pp-star-twinkle 2.4s ease-in-out infinite;
	}

	.lt-star-1 {
		top: 0.9rem;
		left: 18%;
	}

	.lt-star-2 {
		top: 1.8rem;
		left: 36%;
		width: 0.34rem;
		height: 0.34rem;
		animation-delay: -0.6s;
	}

	.lt-star-3 {
		top: 2.9rem;
		left: 62%;
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: -1.2s;
	}

	.lt-star-4 {
		top: 1.3rem;
		left: 78%;
		width: 0.36rem;
		height: 0.36rem;
		animation-delay: -1.7s;
	}

	.lt-star-5 {
		top: 3.4rem;
		left: 89%;
		width: 0.3rem;
		height: 0.3rem;
		animation-delay: -0.9s;
	}

	.lt-star-6 {
		top: 4.6rem;
		left: 28%;
		width: 0.28rem;
		height: 0.28rem;
		animation-delay: -1.4s;
	}

	.lt-fireflies,
	.mn-fireflies {
		position: absolute;
		inset: 0;
		display: block;
	}

	.lt-firefly,
	.mn-firefly {
		position: absolute;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow: 0 0 0.6rem 0.18rem rgba(255, 236, 140, 0.85);
		animation: pp-firefly-drift 5.2s ease-in-out infinite alternate;
	}

	.lt-firefly-1 {
		top: 6.4rem;
		left: 12%;
		--fx: 0.8rem;
		--fy: -0.9rem;
	}

	.lt-firefly-2 {
		top: 8.2rem;
		left: 24%;
		--fx: -0.6rem;
		--fy: -1.1rem;
		animation-delay: -1.2s;
		animation-duration: 6.1s;
	}

	.lt-firefly-3 {
		top: 5.6rem;
		left: 40%;
		--fx: 0.9rem;
		--fy: 0.5rem;
		animation-delay: -2.4s;
		animation-duration: 4.7s;
	}

	.lt-firefly-4 {
		top: 7.4rem;
		left: 62%;
		--fx: -0.7rem;
		--fy: -0.8rem;
		animation-delay: -0.5s;
		animation-duration: 5.8s;
	}

	.lt-firefly-5 {
		top: 5.2rem;
		left: 78%;
		--fx: 0.6rem;
		--fy: 0.9rem;
		animation-delay: -3.1s;
		animation-duration: 5s;
	}

	.lt-firefly-6 {
		top: 8.8rem;
		left: 88%;
		--fx: -0.8rem;
		--fy: -0.7rem;
		animation-delay: -1.8s;
		animation-duration: 6.4s;
	}

	.lt-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 9.4rem;
		height: 5rem;
		z-index: 1;
		pointer-events: none;
	}

	.lt-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.lt-hill-1 {
		left: -8%;
		width: 48%;
		height: 4.2rem;
		background: linear-gradient(180deg, #5b2f63, #45215a);
	}

	.lt-hill-2 {
		right: -10%;
		width: 54%;
		height: 4.8rem;
		background: linear-gradient(180deg, #4b2660, #321a4a);
	}

	.lt-hill-3 {
		left: 28%;
		width: 48%;
		height: 2.8rem;
		background: #3d2056;
	}

	.lt-pines,
	.mn-pines {
		position: absolute;
		left: 1.1rem;
		bottom: 0;
		display: flex;
		align-items: flex-end;
		gap: 0.32rem;
	}

	.lt-pines i,
	.mn-pines i {
		width: 1.4rem;
		height: 2.4rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #2b1845;
	}

	.lt-pines i:nth-child(2),
	.mn-pines i:nth-child(2) {
		width: 1.85rem;
		height: 3.3rem;
	}

	.lt-pines i:nth-child(3),
	.mn-pines i:nth-child(3) {
		width: 1.15rem;
		height: 2rem;
	}

	.lt-house {
		position: relative;
		z-index: 2;
	}

	.lt-roof {
		position: relative;
		height: 3.5rem;
	}

	.lt-eave {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 3rem;
		height: 0.55rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #f0b46a, #a8663e);
		box-shadow: 0 0.25rem 0.4rem rgba(20, 10, 35, 0.4);
	}

	.lt-lantern {
		position: absolute;
		top: 0.45rem;
		width: 1.35rem;
		height: 1.85rem;
		border-radius: 0.55rem 0.55rem 0.75rem 0.75rem;
		border: 2px solid #8f3d2f;
		background: radial-gradient(circle at 50% 45%, #fff8d6 0 24%, #ffc857 60%, #f2793e 100%);
		box-shadow: 0 0 1.1rem 0.3rem rgba(255, 190, 90, 0.65);
		transform-origin: 50% -0.55rem;
		animation: pp-lantern-sway 3.8s ease-in-out infinite;
	}

	.lt-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		height: 0.55rem;
		background: #e7b56a;
		transform: translateX(-50%);
	}

	.lt-lantern::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		width: 0.3rem;
		height: 0.5rem;
		border-radius: 0 0 2px 2px;
		background: #e7b56a;
		transform: translateX(-50%);
	}

	.lt-lantern-1 {
		left: 11%;
	}

	.lt-lantern-2 {
		left: 29%;
		top: 0.15rem;
		width: 1.6rem;
		height: 2.1rem;
		animation-delay: -1.3s;
	}

	.lt-lantern-3 {
		right: 13%;
		top: 0.55rem;
		animation-delay: -2.4s;
	}

	.lt-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 0.45rem 0.85rem 0;
	}

	.lt-side-l {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 5.4rem;
		height: 11.4rem;
		padding-bottom: 0.25rem;
	}

	.lt-bunny {
		position: relative;
		z-index: 3;
		width: 4.25rem;
		height: 4.25rem;
		filter: drop-shadow(0 0 0.7rem rgba(255, 200, 100, 0.45))
			drop-shadow(0 0.35rem 0.35rem rgba(20, 10, 35, 0.35));
	}

	.lt-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lt-bunny.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lt-glowpad {
		position: absolute;
		bottom: 0.2rem;
		left: 50%;
		width: 4.6rem;
		height: 1.1rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 200, 110, 0.55), transparent 70%);
	}

	.lt-portal {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 1.35rem;
	}

	.lt-aura {
		position: absolute;
		left: 50%;
		top: 54%;
		width: 16.5rem;
		height: 14rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 214, 140, 0.55) 0 26%,
			rgba(255, 140, 120, 0.22) 50%,
			transparent 72%
		);
		z-index: 0;
		pointer-events: none;
		animation: pp-aura-pulse 4.2s ease-in-out infinite;
	}

	.lt-fanlight {
		position: absolute;
		top: 0.15rem;
		z-index: 3;
		width: 3.6rem;
		height: 1.8rem;
		border-radius: 3.6rem 3.6rem 0 0;
		border: 3px solid #d9a44a;
		border-bottom: none;
		background: radial-gradient(circle at 50% 100%, #fff3c0 0 25%, #ffc857 60%, #f2793e);
		box-shadow: 0 0 1.2rem rgba(255, 200, 100, 0.65);
		overflow: hidden;
	}

	.lt-fanlight::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-conic-gradient(
			from -90deg at 50% 100%,
			transparent 0 28deg,
			rgba(120, 60, 30, 0.6) 28deg 32deg
		);
	}

	.lt-fanlight::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 3px;
		height: 100%;
		transform: translateX(-50%);
		background: rgba(120, 60, 30, 0.6);
	}

	.lt-frame {
		position: relative;
		z-index: 2;
		padding: 0.55rem 0.55rem 0.6rem;
		border-radius: 7.2rem 7.2rem 1.15rem 1.15rem;
		border: 3.5px solid #d9a44a;
		background: linear-gradient(180deg, #5b3a5f 0%, #3d2748 55%, #2c1b38 100%);
		box-shadow:
			0 0.42rem 0 #1c1028,
			0 0.9rem 1.3rem rgba(15, 8, 30, 0.5),
			inset 0 0.14rem 0 rgba(255, 215, 150, 0.45);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.lt-scene {
		width: 11rem;
		height: 11rem;
		max-width: 100%;
		display: grid;
		place-items: center;
		border-radius: 6.7rem 6.7rem 0.75rem 0.75rem;
		background: #fff7e8;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 2px rgba(217, 164, 74, 0.5),
			inset 0 0.4rem 0.8rem rgba(60, 30, 10, 0.2);
	}

	.lt-scene :global(.batch-scene-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		max-width: 100%;
		margin: 0;
	}

	.lt-rivet {
		position: absolute;
		z-index: 3;
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3c4, #c88a2a 72%);
	}

	.lt-rivet-1 {
		left: 0.3rem;
		bottom: 0.8rem;
	}

	.lt-rivet-2 {
		right: 0.3rem;
		bottom: 0.8rem;
	}

	.lt-rivet-3 {
		left: 0.3rem;
		top: 48%;
	}

	.lt-rivet-4 {
		right: 0.3rem;
		top: 48%;
	}

	.lt-threshold {
		width: 12.4rem;
		max-width: 100%;
		height: 0.55rem;
		margin-top: -0.05rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: linear-gradient(180deg, #6a4770, #3a2545);
		box-shadow: 0 0.2rem 0.35rem rgba(10, 5, 20, 0.45);
	}

	.lt-frame.glow {
		border-color: #7be07f;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.42rem #f5a623,
			0 0.42rem 0 #1c1028,
			0 1rem 1.7rem rgba(255, 180, 90, 0.55);
	}

	.lt-portal.glow .lt-aura {
		background: radial-gradient(
			circle,
			rgba(210, 245, 190, 0.9) 0 28%,
			rgba(255, 210, 120, 0.55) 52%,
			transparent 74%
		);
		animation: pp-aura-pulse 1.6s ease-in-out infinite;
	}

	.lt-side-r {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 5.4rem;
		height: 11.2rem;
	}

	.lt-window {
		position: absolute;
		top: 2.5rem;
		right: 0.75rem;
		width: 2.5rem;
		height: 2.8rem;
		border-radius: 0.5rem;
		border: 3px solid #3a2340;
		background: linear-gradient(160deg, #ffe9a8, #ffb85c);
		box-shadow:
			0 0 1.4rem 0.35rem rgba(255, 190, 100, 0.55),
			inset 0 0 0 2px rgba(255, 246, 215, 0.6);
		overflow: hidden;
	}

	.lt-window::before,
	.lt-window::after {
		content: '';
		position: absolute;
		background: rgba(110, 60, 60, 0.75);
	}

	.lt-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.22rem;
		transform: translateX(-50%);
	}

	.lt-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.22rem;
		transform: translateY(-50%);
	}

	.lt-plant {
		position: relative;
		width: 2.6rem;
		height: 3.2rem;
		margin: 0 0.5rem 0.25rem 0;
	}

	.lt-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 1.7rem;
		height: 1.2rem;
		transform: translateX(-50%);
		border-radius: 0.2rem 0.2rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #9a6a8a, #5c3a5e);
		box-shadow: inset 0 2px 0 rgba(255, 220, 240, 0.35);
	}

	.lt-frond {
		position: absolute;
		left: 50%;
		bottom: 1rem;
		width: 0.5rem;
		height: 1.9rem;
		border-radius: 999px 999px 0.3rem 0.3rem;
		background: linear-gradient(180deg, #8e7bc9, #5a4a93);
		transform-origin: 50% 100%;
		animation: pp-leaf-sway 3.6s ease-in-out infinite;
	}

	.lt-frond-1 {
		transform: translateX(-50%) rotate(-34deg);
	}

	.lt-frond-2 {
		transform: translateX(-50%) rotate(2deg);
		animation-delay: -1.2s;
	}

	.lt-frond-3 {
		transform: translateX(-50%) rotate(32deg);
		animation-delay: -2s;
		background: linear-gradient(180deg, #7f6cbc, #4e3f86);
	}

	.lt-deck {
		height: 3.6rem;
		border-top: 3px solid #6b4570;
		background-image:
			repeating-linear-gradient(90deg, rgba(20, 10, 30, 0.35) 0 2px, transparent 2px 3.5rem),
			linear-gradient(180deg, #4a2c52 0%, #2f1b3e 100%);
		box-shadow: inset 0 0.25rem 0 rgba(255, 200, 140, 0.2);
	}

	.lt-bolt {
		position: relative;
		z-index: 4;
		margin: -1.1rem 0.8rem 0;
		padding: 0.35rem 0.6rem 0.65rem;
		border-radius: 1.3rem;
		border: 2px solid #d9a44a;
		background: linear-gradient(180deg, #5a3562 0%, #3a2148 60%, #2a1536 100%);
		box-shadow:
			0 0.35rem 0 #1a0e26,
			0 0.6rem 1rem rgba(10, 5, 20, 0.4),
			inset 0 0.14rem 0 rgba(255, 220, 160, 0.3);
	}

	.lt-track {
		position: relative;
		padding-top: 2.9rem;
	}

	.lt-groove {
		position: absolute;
		left: 0;
		top: 0;
		z-index: 2;
		display: block;
		width: 100%;
		height: 2.8rem;
		padding: 0;
		border: none;
		border-radius: 0.9rem;
		background: transparent;
		cursor: grab;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
	}

	.lt-groove:active {
		cursor: grabbing;
	}

	.lt-groove:focus-visible {
		outline: 3px solid #ffd166;
		outline-offset: 2px;
	}

	.lt-groove::before {
		content: '';
		position: absolute;
		left: 8%;
		right: 8%;
		top: 50%;
		height: 0.85rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #24122c, #4c2e55);
		box-shadow:
			inset 0 0.16rem 0.24rem rgba(0, 0, 0, 0.5),
			0 0.1rem 0 rgba(255, 214, 140, 0.28);
	}

	.lt-end {
		position: absolute;
		top: 50%;
		z-index: 1;
		width: 0.85rem;
		height: 1.35rem;
		transform: translateY(-50%);
		border-radius: 0.3rem;
		border: 2px solid #8f5a1e;
		background: linear-gradient(180deg, #ffe1a0, #c88a2a);
		box-shadow: 0 0.12rem 0.2rem rgba(0, 0, 0, 0.35);
	}

	.lt-end-l {
		left: 6.2%;
	}

	.lt-end-r {
		right: 6.2%;
	}

	.lt-knob {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 2.5rem;
		border-radius: 999px;
		border: 3px solid #8f5a1e;
		background: linear-gradient(180deg, #ffe3a6 0%, #f5b03a 55%, #e08a1e 100%);
		box-shadow:
			0 0.26rem 0 #a8661a,
			0 0.45rem 0.65rem rgba(10, 5, 20, 0.5),
			inset 0 0.14rem 0 rgba(255, 250, 225, 0.7);
		transform: translate(calc(-50% + var(--lt-dx, 0px)), -50%);
		transition:
			left 180ms cubic-bezier(0.3, 1.3, 0.5, 1),
			transform 180ms cubic-bezier(0.3, 1.3, 0.5, 1),
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
		pointer-events: none;
	}

	.lt-knob.left {
		left: 25%;
	}

	.lt-knob.right {
		left: 75%;
	}

	.lt-groove:hover .lt-knob:not(.good):not(.wrong) {
		filter: brightness(1.06);
		border-color: #a8661a;
	}

	.lt-knob.dragging {
		transition:
			box-shadow 160ms ease,
			border-color 160ms ease,
			background 160ms ease;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0.45rem 0.8rem rgba(10, 5, 20, 0.5),
			inset 0 0.14rem 0 rgba(255, 250, 225, 0.7);
	}

	.lt-knob-grip {
		width: 1.5rem;
		height: 0.55rem;
		border-radius: 999px;
		background: repeating-linear-gradient(
			90deg,
			rgba(120, 70, 15, 0.7) 0 2px,
			transparent 2px 0.4rem
		);
	}

	.lt-knob.good {
		border-color: #2f7a36;
		background: linear-gradient(180deg, #e9fbe3, #8fd894 55%, #f5a623);
		box-shadow:
			0 0 0 0.18rem #5da85f,
			0 0 0 0.34rem #f5a623,
			0 0.26rem 0 #2f7a36,
			0 0.5rem 0.8rem rgba(10, 5, 20, 0.45);
	}

	.lt-knob.wrong {
		border-color: #b93a34;
		background: linear-gradient(180deg, #ffd0cb, #e4574f);
		box-shadow:
			0 0 0 0.18rem #e4574f,
			0 0 0 0.34rem rgba(228, 87, 79, 0.4),
			0 0.26rem 0 #8f2a25,
			0 0.5rem 0.8rem rgba(10, 5, 20, 0.45);
	}

	.lt-sides {
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.65rem;
	}

	.lt-side {
		min-height: 4.7rem;
		border-radius: 1rem;
		border: 3px solid #d9a44a;
		background: linear-gradient(180deg, #fff6e4 0%, #f6d9a8 100%);
		color: #4a2a3a;
		box-shadow:
			0 0.28rem 0 #9a6a2a,
			0 0.45rem 0.7rem rgba(10, 5, 20, 0.35),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.8);
	}

	.lt-side:hover:not(:disabled) {
		transform: translateY(-0.18rem);
		box-shadow:
			0 0.36rem 0 #9a6a2a,
			0 0.65rem 0.9rem rgba(10, 5, 20, 0.4),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.85);
	}

	.lt-side:active:not(:disabled) {
		transform: translateY(0.08rem) scale(0.99);
	}

	.lt-arrow {
		border: 2px solid #a8661a;
		background: linear-gradient(180deg, #ffe29a, #f5a623);
		color: #ffffff;
		box-shadow:
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.5),
			0 0.12rem 0 rgba(120, 70, 15, 0.4);
		animation: pp-sign-bob 2.8s ease-in-out infinite;
	}

	.lt-side:nth-child(2) .lt-arrow {
		animation-delay: -1.4s;
	}

	.lt-word {
		font-size: 1.4rem;
	}

	.lt-side.armed:not(.good):not(.wrong) {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff1c9, #ffd98a);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 0 0.38rem rgba(245, 166, 35, 0.3),
			0 0.28rem 0 #9a6a2a;
		transform: translateY(-0.12rem) scale(1.02);
	}

	.lt-side.good {
		z-index: 6;
		border-color: #5da85f;
		background: linear-gradient(180deg, #f1fbec, #cdeec6);
		color: #235a29;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.4rem #f5a623,
			0 0.55rem 0.9rem rgba(10, 5, 20, 0.4);
		animation: pp-opt-pop 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.lt-side.good .lt-arrow {
		border-color: #2f7a36;
		background: linear-gradient(180deg, #8fd894, #3f9444);
	}

	.lt-side.wrong {
		z-index: 6;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #f8cfcb);
		color: #9c342e;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.3);
		animation: pp-wobble 420ms ease-in-out 1;
	}

	/* ── C — Moonlit step doorway (mn-) ────────────────────────────────────── */
	.mn-stage {
		background: linear-gradient(
			180deg,
			#0f153d 0%,
			#1d2560 30%,
			#3a3585 52%,
			#6a58b0 66%,
			#2c2556 66%,
			#1c1840 100%
		);
		padding: 0 0 0.9rem;
	}

	.mn-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.mn-moon {
		position: absolute;
		top: 1.3rem;
		right: 1.6rem;
		width: 3.6rem;
		height: 3.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fffbe6 0 30%, #ffe9a8 55%, #f7cf72 100%);
		box-shadow:
			0 0 0 0.55rem rgba(255, 233, 168, 0.12),
			0 0 0 1.1rem rgba(255, 233, 168, 0.07),
			0 0 2.4rem 0.6rem rgba(255, 233, 168, 0.5);
		animation: pp-moon-glow 4.2s ease-in-out infinite;
	}

	.mn-moon::before {
		content: '';
		position: absolute;
		left: 24%;
		top: 30%;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: rgba(200, 160, 80, 0.35);
		box-shadow:
			0.95rem 0.3rem 0 -0.08rem rgba(200, 160, 80, 0.3),
			0.35rem 1rem 0 -0.1rem rgba(200, 160, 80, 0.28);
	}

	.mn-cloud {
		position: absolute;
		top: 4.6rem;
		left: 20%;
		width: 4.2rem;
		height: 0.8rem;
		border-radius: 999px;
		background: rgba(214, 220, 255, 0.18);
		box-shadow:
			1rem 0.2rem 0 -0.14rem rgba(214, 220, 255, 0.16),
			-0.8rem 0.26rem 0 -0.2rem rgba(214, 220, 255, 0.14);
		animation: pp-cloud-drift 18s ease-in-out infinite alternate;
	}

	.mn-shoot {
		position: absolute;
		top: 2.2rem;
		left: 18%;
		width: 4.5rem;
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, transparent, #fff6d6);
		transform: rotate(18deg);
		opacity: 0;
		animation: pp-shoot 7s ease-in 2s infinite;
	}

	.mn-star {
		position: absolute;
		width: 0.48rem;
		height: 0.48rem;
		background: #fffbe8;
		clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
		animation: pp-star-twinkle 2.2s ease-in-out infinite;
	}

	.mn-star-1 {
		top: 0.9rem;
		left: 12%;
	}

	.mn-star-2 {
		top: 2.1rem;
		left: 28%;
		width: 0.34rem;
		height: 0.34rem;
		animation-delay: -0.6s;
	}

	.mn-star-3 {
		top: 1.2rem;
		left: 48%;
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: -1.2s;
	}

	.mn-star-4 {
		top: 3rem;
		left: 6%;
		width: 0.36rem;
		height: 0.36rem;
		animation-delay: -1.7s;
	}

	.mn-star-5 {
		top: 2.8rem;
		left: 62%;
		width: 0.3rem;
		height: 0.3rem;
		animation-delay: -0.9s;
	}

	.mn-star-6 {
		top: 4.1rem;
		left: 82%;
		width: 0.36rem;
		height: 0.36rem;
		animation-delay: -1.4s;
	}

	.mn-firefly {
		background: #f2f5ff;
		box-shadow: 0 0 0.6rem 0.18rem rgba(200, 214, 255, 0.85);
	}

	.mn-firefly-1 {
		top: 6.2rem;
		left: 9%;
		--fx: 0.8rem;
		--fy: -0.8rem;
	}

	.mn-firefly-2 {
		top: 8.4rem;
		left: 25%;
		--fx: -0.7rem;
		--fy: -1rem;
		animation-delay: -1.4s;
		animation-duration: 6s;
	}

	.mn-firefly-3 {
		top: 5.4rem;
		left: 44%;
		--fx: 0.9rem;
		--fy: 0.6rem;
		animation-delay: -2.6s;
		animation-duration: 5s;
	}

	.mn-firefly-4 {
		top: 7.6rem;
		left: 66%;
		--fx: -0.7rem;
		--fy: -0.7rem;
		animation-delay: -0.6s;
		animation-duration: 5.9s;
	}

	.mn-firefly-5 {
		top: 5.8rem;
		left: 82%;
		--fx: 0.6rem;
		--fy: 0.8rem;
		animation-delay: -3.2s;
		animation-duration: 5.2s;
	}

	.mn-firefly-6 {
		top: 9rem;
		left: 54%;
		--fx: -0.8rem;
		--fy: -0.8rem;
		animation-delay: -1.9s;
		animation-duration: 6.5s;
	}

	.mn-hills {
		position: absolute;
		left: 0;
		right: 0;
		top: 9.2rem;
		height: 5.2rem;
		z-index: 1;
		pointer-events: none;
	}

	.mn-hill {
		position: absolute;
		bottom: 0;
		border-radius: 50% 50% 0 0;
	}

	.mn-hill-1 {
		left: -8%;
		width: 48%;
		height: 4.4rem;
		background: linear-gradient(180deg, #2c3378, #1b2054);
	}

	.mn-hill-2 {
		right: -10%;
		width: 54%;
		height: 5rem;
		background: linear-gradient(180deg, #242a66, #151a48);
	}

	.mn-hill-3 {
		left: 28%;
		width: 48%;
		height: 3rem;
		background: #1c225c;
	}

	.mn-pines i {
		background: #10143a;
	}

	.mn-house {
		position: relative;
		z-index: 2;
	}

	.mn-roof {
		position: relative;
		height: 3.5rem;
	}

	.mn-eave {
		position: absolute;
		left: 0.4rem;
		right: 0.4rem;
		top: 2.9rem;
		height: 0.5rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #5260b8, #2a3176);
		box-shadow: 0 0.22rem 0.4rem rgba(5, 8, 30, 0.45);
	}

	.mn-string {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 0.3rem;
		height: 2.3rem;
		pointer-events: none;
	}

	.mn-string::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0.1rem;
		height: 1.9rem;
		border-top: 2px solid rgba(190, 200, 255, 0.55);
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.mn-bulb {
		position: absolute;
		width: 0.62rem;
		height: 0.78rem;
		border-radius: 50% 50% 45% 45%;
		background: radial-gradient(circle at 45% 35%, #fffbe0, #ffd166 55%, #f5a623);
		box-shadow: 0 0 0.7rem 0.2rem rgba(255, 214, 102, 0.7);
		animation: pp-bulb-twinkle 2.6s ease-in-out infinite;
	}

	.mn-bulb:nth-child(2n) {
		background: radial-gradient(circle at 45% 35%, #fffbe0, #ffd166 55%, #f5a623);
	}

	.mn-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.55rem;
		padding: 0.45rem 0.85rem 0;
	}

	.mn-side-l {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 5.2rem;
		height: 11.2rem;
		padding-bottom: 0.25rem;
	}

	.mn-bunny {
		position: relative;
		z-index: 3;
		width: 4.25rem;
		height: 4.25rem;
		filter: drop-shadow(0 0 0.9rem rgba(160, 180, 255, 0.5))
			drop-shadow(0 0.35rem 0.35rem rgba(5, 8, 30, 0.5));
	}

	.mn-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mn-bunny.hop {
		animation: pp-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mn-portal {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	.mn-aura {
		position: absolute;
		left: 50%;
		top: 52%;
		width: 16.5rem;
		height: 14rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(190, 205, 255, 0.55) 0 26%,
			rgba(150, 140, 255, 0.22) 50%,
			transparent 72%
		);
		z-index: 0;
		pointer-events: none;
		animation: pp-aura-pulse 4s ease-in-out infinite;
	}

	.mn-frame {
		position: relative;
		z-index: 2;
		padding: 0.55rem;
		border-radius: 1.35rem;
		border: 3.5px solid #e2b56b;
		background: linear-gradient(180deg, #584a92 0%, #3a3275 55%, #282253 100%);
		box-shadow:
			0 0.42rem 0 #15112f,
			0 0.9rem 1.3rem rgba(3, 5, 25, 0.55),
			inset 0 0.14rem 0 rgba(255, 230, 180, 0.35);
		transition:
			box-shadow 200ms ease,
			border-color 200ms ease;
	}

	.mn-scene {
		width: 11rem;
		height: 11rem;
		max-width: 100%;
		display: grid;
		place-items: center;
		border-radius: 0.95rem;
		background: #fff7e8;
		overflow: hidden;
		box-shadow:
			inset 0 0 0 2px rgba(226, 181, 107, 0.5),
			inset 0 0.4rem 0.8rem rgba(30, 20, 70, 0.22);
	}

	.mn-scene :global(.batch-scene-art) {
		display: block;
		width: 10.4rem;
		height: 10.4rem;
		max-width: 100%;
		margin: 0;
	}

	.mn-fairy {
		position: absolute;
		inset: -0.42rem;
		z-index: 3;
		pointer-events: none;
	}

	.mn-fairy i {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffd166 60%, #f5a623);
		box-shadow: 0 0 0.55rem 0.16rem rgba(255, 214, 102, 0.7);
		animation: pp-bulb-twinkle 2.4s ease-in-out infinite;
	}

	.mn-fairy i:nth-child(1) {
		left: 6%;
		top: 4%;
	}

	.mn-fairy i:nth-child(2) {
		left: 50%;
		top: -0.1rem;
		animation-delay: -0.4s;
	}

	.mn-fairy i:nth-child(3) {
		right: 6%;
		top: 4%;
		animation-delay: -0.8s;
	}

	.mn-fairy i:nth-child(4) {
		right: -0.1rem;
		top: 50%;
		animation-delay: -1.2s;
	}

	.mn-fairy i:nth-child(5) {
		right: 6%;
		bottom: 4%;
		animation-delay: -1.6s;
	}

	.mn-fairy i:nth-child(6) {
		left: 50%;
		bottom: -0.1rem;
		animation-delay: -2s;
	}

	.mn-fairy i:nth-child(7) {
		left: 6%;
		bottom: 4%;
		animation-delay: -2.4s;
	}

	.mn-fairy i:nth-child(8) {
		left: -0.1rem;
		top: 50%;
		animation-delay: -2.8s;
	}

	.mn-threshold {
		width: 12.4rem;
		max-width: 100%;
		height: 0.55rem;
		margin-top: -0.05rem;
		border-radius: 0 0 0.5rem 0.5rem;
		background: linear-gradient(180deg, #6c65b0, #2a2658);
		box-shadow: 0 0.2rem 0.35rem rgba(3, 5, 25, 0.5);
	}

	.mn-mat {
		width: 6.2rem;
		height: 0.6rem;
		margin-top: 0.28rem;
		border-radius: 999px;
		border: 2px solid #4c56b8;
		background: repeating-linear-gradient(90deg, #7f8cff 0 0.5rem, #fff1d6 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(3, 5, 25, 0.4);
	}

	.mn-frame.glow {
		border-color: #7be07f;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.42rem #f5a623,
			0 0.42rem 0 #15112f,
			0 1rem 1.7rem rgba(255, 200, 110, 0.5);
	}

	.mn-portal.glow .mn-aura {
		background: radial-gradient(
			circle,
			rgba(210, 245, 190, 0.9) 0 28%,
			rgba(255, 214, 130, 0.55) 52%,
			transparent 74%
		);
		animation: pp-aura-pulse 1.6s ease-in-out infinite;
	}

	.mn-side-r {
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 4.6rem;
		height: 11rem;
		padding-bottom: 0.25rem;
	}

	.mn-post {
		position: relative;
		width: 1.7rem;
		height: 6.4rem;
	}

	.mn-post::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 4.5rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #6d74c4, #2e3478);
	}

	.mn-lamp {
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.7rem;
		height: 1.9rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.7rem 0.7rem;
		border: 2px solid #2a3176;
		background: radial-gradient(circle at 50% 45%, #fffbe0, #ffd166 58%, #f5a623);
		box-shadow: 0 0 1.1rem 0.3rem rgba(255, 214, 102, 0.65);
		animation: pp-lamp-glow 3.4s ease-in-out infinite;
	}

	.mn-lamp::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 1.1rem;
		height: 0.3rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #2a3176;
	}

	.mn-deck {
		height: 4.6rem;
		border-top: 3px solid #4a4f9a;
		background-image:
			repeating-linear-gradient(90deg, rgba(5, 8, 30, 0.4) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #2f2f70 0%, #1a1a48 100%);
		box-shadow: inset 0 0.25rem 0 rgba(180, 190, 255, 0.15);
	}

	.mn-pads {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		margin: -2.9rem 0.9rem 0;
		padding: 0 0.05rem;
	}

	.mn-pad {
		min-height: 5.5rem;
		padding: 0.5rem 0.6rem;
		border-radius: 1.3rem;
		border: 3px solid #6d74d8;
		background: linear-gradient(180deg, #2a2f7a 0%, #1c2160 65%, #141843 100%);
		color: #eef0ff;
		box-shadow:
			0 0.34rem 0 #0d1138,
			0 0 1.1rem rgba(120, 140, 255, 0.28),
			inset 0 0.14rem 0 rgba(200, 210, 255, 0.35);
	}

	.mn-pad-glow {
		position: absolute;
		inset: 0.26rem;
		border-radius: 1rem;
		border: 1.5px dashed rgba(255, 220, 140, 0.35);
		pointer-events: none;
		transition: border-color 160ms ease;
	}

	.mn-arrow {
		width: 2.5rem;
		height: 2.5rem;
		border: 2px solid #b97a1e;
		background: radial-gradient(circle at 35% 30%, #fffbe0, #ffd166 55%, #f5a623);
		color: #5a3a10;
		box-shadow:
			0 0 0.8rem rgba(255, 214, 102, 0.55),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.7);
		animation: pp-sign-bob 2.9s ease-in-out infinite;
	}

	.mn-pad:nth-child(2) .mn-arrow {
		animation-delay: -1.45s;
	}

	.mn-word {
		font-size: 1.4rem;
		color: #fff7e2;
	}

	.mn-pad:hover:not(:disabled) {
		transform: translateY(-0.2rem);
		border-color: #ffd166;
		box-shadow:
			0 0.42rem 0 #0d1138,
			0 0 1.5rem rgba(255, 214, 102, 0.45),
			inset 0 0.14rem 0 rgba(200, 210, 255, 0.4);
	}

	.mn-pad.over:not(.good):not(.wrong) {
		transform: translateY(-0.24rem) scale(1.035);
		border-color: #ffd166;
		background: linear-gradient(180deg, #3b3f9a 0%, #2a2f7a 60%, #1c2160 100%);
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 1.6rem 0.2rem rgba(255, 214, 102, 0.55),
			0 0.42rem 0 #0d1138;
	}

	.mn-pad.over .mn-pad-glow {
		border-color: rgba(255, 224, 150, 0.85);
	}

	.mn-pad.dim {
		opacity: 0.6;
		transform: scale(0.97);
	}

	.mn-pad.good {
		z-index: 6;
		border-color: #5da85f;
		background: linear-gradient(180deg, #f1fbec, #cdeec6);
		color: #235a29;
		box-shadow:
			0 0 0 0.22rem #5da85f,
			0 0 0 0.4rem #f5a623,
			0 0.55rem 0.9rem rgba(3, 5, 25, 0.5);
		animation: pp-opt-pop 560ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.mn-pad.good .mn-word {
		color: #235a29;
	}

	.mn-pad.good .mn-arrow {
		border-color: #2f7a36;
		background: linear-gradient(180deg, #8fd894, #3f9444);
		color: #ffffff;
	}

	.mn-pad.good .mn-pad-glow {
		border-color: rgba(47, 122, 54, 0.4);
	}

	.mn-pad.wrong {
		z-index: 6;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff3f1, #f8cfcb);
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.3);
		animation: pp-wobble 420ms ease-in-out 1;
	}

	.mn-pad.wrong .mn-word {
		color: #9c342e;
	}

	/* ── Win card (variant-tuned sticker/UI finish) ───────────────────────── */
	.pp-done {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 1.1rem 1rem 1.15rem;
		border-radius: 1.3rem;
		border: 2px solid #f0d9b5;
		background: linear-gradient(180deg, #fff7e4 0%, #f2fbe8 100%);
		overflow: hidden;
		isolation: isolate;
		animation: pp-win-pop 380ms cubic-bezier(0.3, 1.35, 0.5, 1) both;
	}

	.pp-done-B {
		border-color: #d9a44a;
		background: linear-gradient(180deg, #2a1b55 0%, #5a3068 52%, #a24d55 100%);
		color: #fff7ea;
	}

	.pp-done-C {
		border-color: #8fa0ff;
		background: linear-gradient(180deg, #141a4a 0%, #2c3279 55%, #4a3f8c 100%);
		color: #f2f4ff;
	}

	.pp-done-glow {
		position: absolute;
		left: 50%;
		top: 4.6rem;
		width: 18rem;
		height: 12rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 228, 150, 0.45) 0 26%, transparent 68%);
		z-index: -1;
		pointer-events: none;
	}

	.pp-done-B .pp-done-glow {
		background: radial-gradient(circle, rgba(255, 196, 110, 0.4) 0 26%, transparent 68%);
	}

	.pp-done-C .pp-done-glow {
		background: radial-gradient(circle, rgba(170, 190, 255, 0.38) 0 26%, transparent 68%);
	}

	.pp-done-dots {
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
	}

	.pp-done-dot {
		position: absolute;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #ffd166;
		opacity: 0.55;
		animation: pp-float 3.2s ease-in-out infinite;
	}

	.pp-done-dot-1 {
		left: 10%;
		top: 18%;
	}

	.pp-done-dot-2 {
		left: 22%;
		top: 62%;
		animation-delay: -0.8s;
		background: #ff9f8f;
	}

	.pp-done-dot-3 {
		left: 84%;
		top: 24%;
		animation-delay: -1.4s;
		background: #9fd6ff;
	}

	.pp-done-dot-4 {
		left: 90%;
		top: 68%;
		animation-delay: -2s;
	}

	.pp-done-dot-5 {
		left: 6%;
		top: 44%;
		animation-delay: -2.6s;
		background: #b6e3a8;
	}

	.pp-done-dot-6 {
		left: 74%;
		top: 86%;
		animation-delay: -1.1s;
		background: #ffb5c9;
	}

	.pp-win-art {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		padding: 0.7rem 1.25rem;
		border-radius: 1.3rem;
		border: 3px dashed rgb(201, 154, 94);
		background: rgb(255, 250, 240);
		box-shadow: 0 0.4rem 0.9rem rgba(60, 35, 10, 0.16);
	}

	.pp-win-cue {
		display: block;
		width: 4.6rem;
		height: 4.6rem;
		animation: pp-float 3s ease-in-out infinite;
	}

	.pp-win-cue-melon {
		animation-delay: -1.4s;
	}

	.pp-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-win-star {
		position: absolute;
		color: #f5a623;
		font-size: 1rem;
		line-height: 1;
	}

	.pp-win-star-1 {
		left: 0.35rem;
		top: 0.3rem;
	}

	.pp-win-star-2 {
		right: 0.4rem;
		bottom: 0.3rem;
		font-size: 0.72rem;
		color: #5da85f;
	}

	.pp-done h2 {
		margin: 0.7rem 0 0.1rem;
		font-size: 1.6rem;
		text-align: center;
		line-height: 1.15;
	}

	.pp-done p {
		margin: 0;
		font-size: 0.95rem;
		font-weight: 600;
	}

	.pp-done-B .pp-done-cheer,
	.pp-done-C .pp-done-cheer {
		color: #ffe6bd;
	}

	.pp-win-stars {
		display: flex;
		gap: 0.5rem;
		margin: 0.45rem 0 0.65rem 0;
		font-size: 1.95rem;
		line-height: 1;
		color: #f5a623;
		text-shadow:
			0 0 0.7rem rgba(245, 166, 35, 0.55),
			0 0.14rem 0 #c4841a;
	}

	.pp-win-stars span {
		display: inline-block;
		animation: pp-star-pop 520ms cubic-bezier(0.3, 1.6, 0.5, 1) both;
	}

	.pp-win-stars span:nth-child(2) {
		animation-delay: 120ms;
	}

	.pp-win-stars span:nth-child(3) {
		animation-delay: 240ms;
	}

	.pp-done .pp-play-again {
		min-height: 3.2rem;
		padding: 0.65rem 1.8rem;
		font-size: 1.15rem;
	}

	/* ── State panel + tray (chrome) ──────────────────────────────────────── */
	.proto-state {
		position: sticky;
		top: 0.85rem;
		padding: 0.9rem 0.95rem 1rem;
		border-radius: 1.1rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.9rem rgba(150, 110, 60, 0.1);
	}

	.proto-state h3 {
		margin: 0 0 0.45rem;
		font-size: 0.95rem;
	}

	.proto-state dl {
		margin: 0 0 0.75rem;
		display: grid;
		gap: 0.28rem;
	}

	.proto-state dl div {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
		align-items: baseline;
		border-bottom: 1px dashed #efe0cb;
		padding-bottom: 0.22rem;
	}

	.proto-state dt {
		flex: none;
		font-size: 0.74rem;
		font-weight: 700;
		color: var(--ink-soft);
	}

	.proto-state dd {
		margin: 0;
		font-size: 0.76rem;
		font-weight: 700;
		text-align: right;
		overflow-wrap: anywhere;
	}

	.proto-state .proto-reset {
		width: 100%;
		min-height: 2.8rem;
		padding: 0.45rem 1rem;
		font-size: 1.05rem;
	}

	.proto-tray {
		margin-top: 1.1rem;
		padding: 1rem 1.1rem 1.1rem;
		border-radius: 1.25rem;
		border: 1px solid #efdcc0;
		background: #fffdf7;
		box-shadow: 0 0.35rem 0.9rem rgba(150, 110, 60, 0.09);
	}

	.proto-tray h2 {
		margin: 0 0 0.65rem;
		font-size: 1.05rem;
	}

	.proto-tray h2 small {
		display: block;
		margin-top: 0.22rem;
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.45;
	}

	.proto-tray h2 code {
		font-size: 0.9em;
		background: #f7ead4;
		padding: 0.02rem 0.26rem;
		border-radius: 0.3rem;
	}

	.cue-grid {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.6rem;
	}

	.cue-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		padding: 0.45rem 0.35rem 0.4rem;
		border-radius: 0.9rem;
		border: 1px solid #efe0cb;
		background: #fffaf1;
		min-width: 0;
	}

	.cue-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		max-width: 4.6rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		overflow: hidden;
	}

	.cue-art :global(svg),
	.cue-art :global(img) {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		min-width: 0;
		text-align: center;
	}

	.cue-item figcaption code {
		font-size: 0.62rem;
		color: var(--ink-soft);
		overflow-wrap: anywhere;
	}

	.cue-shared {
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		padding: 0.06rem 0.36rem;
		border-radius: 999px;
		background: #e3f2fd;
		color: #2f6d9e;
	}

	/* ── Fixed DEV switcher ───────────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.65rem;
		z-index: 50;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.32rem 0.4rem;
		border-radius: 999px;
		background: rgba(38, 30, 24, 0.92);
		color: #fff7ea;
		font-size: 0.78rem;
		box-shadow: 0 0.35rem 0.9rem rgba(0, 0, 0, 0.3);
		max-width: calc(100vw - 0.8rem);
	}

	.proto-switcher-arrow {
		width: 2.1rem;
		height: 2.1rem;
		min-width: 44px;
		min-height: 44px;
		border-radius: 50%;
		border: none;
		background: rgba(255, 255, 255, 0.12);
		color: #fff7ea;
		font-size: 1.05rem;
		font-weight: 800;
		cursor: pointer;
		flex: none;
	}

	.proto-switcher-arrow:hover,
	.proto-switcher-arrow:focus-visible {
		background: rgba(255, 255, 255, 0.24);
	}

	.proto-switcher-label {
		min-width: 0;
		max-width: 12rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 600;
	}

	.proto-switcher-label strong {
		color: #ffd166;
	}

	.proto-switcher-tabs {
		display: flex;
		gap: 0.2rem;
	}

	.proto-switcher-tab {
		min-width: 44px;
		min-height: 44px;
		padding: 0 0.45rem;
		border-radius: 999px;
		border: none;
		background: rgba(255, 255, 255, 0.1);
		color: #fff7ea;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
		flex: none;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2b1a0e;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes pp-sign-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -3px;
		}
	}

	@keyframes pp-opt-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		35% {
			transform: translateY(-0.4rem) scale(1.05) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes pp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1deg);
		}
	}

	@keyframes pp-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.9rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	@keyframes pp-spark-fly {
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

	@keyframes pp-feedback-pop {
		0% {
			transform: translateX(-50%) scale(0.6);
			opacity: 0;
		}
		60% {
			transform: translateX(-50%) scale(1.08);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes pp-feedback-shake {
		0%,
		100% {
			transform: translateX(-50%);
		}
		25% {
			transform: translateX(calc(-50% - 0.35rem)) rotate(-1.5deg);
		}
		75% {
			transform: translateX(calc(-50% + 0.35rem)) rotate(1.5deg);
		}
	}

	@keyframes pp-sun-pulse {
		0%,
		100% {
			filter: brightness(1) saturate(1);
		}
		50% {
			filter: brightness(1.13) saturate(1.15);
		}
	}

	@keyframes pp-sun-rays {
		to {
			rotate: 360deg;
		}
	}

	@keyframes pp-cloud-drift {
		0% {
			transform: translateX(-0.5rem);
		}
		100% {
			transform: translateX(1.1rem);
		}
	}

	@keyframes pp-leaf-sway {
		0%,
		100% {
			rotate: -4deg;
		}
		50% {
			rotate: 4deg;
		}
	}

	@keyframes pp-lantern-sway {
		0%,
		100% {
			rotate: -5deg;
		}
		50% {
			rotate: 5deg;
		}
	}

	@keyframes pp-aura-pulse {
		0%,
		100% {
			opacity: 0.85;
			scale: 1;
		}
		50% {
			opacity: 1;
			scale: 1.05;
		}
	}

	@keyframes pp-drop-pulse {
		from {
			scale: 1;
		}
		to {
			scale: 1.02;
		}
	}

	@keyframes pp-beam-pulse {
		from {
			opacity: 0.45;
		}
		to {
			opacity: 0.95;
		}
	}

	@keyframes pp-ghost-wiggle {
		from {
			translate: 0 0;
		}
		to {
			translate: 0 -0.16rem;
		}
	}

	@keyframes pp-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			scale: 0.8;
		}
		50% {
			opacity: 1;
			scale: 1.1;
		}
	}

	@keyframes pp-moon-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.12);
		}
	}

	@keyframes pp-bulb-twinkle {
		0%,
		100% {
			opacity: 0.72;
			box-shadow: 0 0 0.45rem 0.1rem rgba(255, 214, 102, 0.45);
		}
		50% {
			opacity: 1;
			box-shadow: 0 0 0.8rem 0.24rem rgba(255, 214, 102, 0.8);
		}
	}

	@keyframes pp-firefly-drift {
		0% {
			transform: translate(0, 0);
			opacity: 0.25;
		}
		50% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--fx, 0.9rem), var(--fy, -0.9rem));
			opacity: 0.35;
		}
	}

	@keyframes pp-shoot {
		0%,
		88% {
			opacity: 0;
			transform: translate(0, 0) rotate(18deg);
		}
		91% {
			opacity: 0.9;
		}
		97%,
		100% {
			opacity: 0;
			transform: translate(4rem, 1.3rem) rotate(18deg);
		}
	}

	@keyframes pp-lamp-glow {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.15);
		}
	}

	@keyframes pp-win-pop {
		0% {
			opacity: 0;
			scale: 0.92;
		}
		100% {
			opacity: 1;
			scale: 1;
		}
	}

	@keyframes pp-star-pop {
		0% {
			scale: 0;
			rotate: -30deg;
		}
		70% {
			scale: 1.25;
			rotate: 6deg;
		}
		100% {
			scale: 1;
			rotate: 0deg;
		}
	}

	@keyframes pp-float {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.3rem;
		}
	}

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@media (max-width: 34rem) {
		.proto-banner {
			padding: 0.8rem 0.85rem 0.85rem;
		}

		.proto-banner h1 {
			font-size: 1.3rem;
		}

		.proto-lede {
			font-size: 0.85rem;
		}

		.proto-takes {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.35rem;
		}

		.proto-takes li {
			font-size: 0.74rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.45rem 0.45rem 0.5rem;
		}

		.proto-tab-art {
			display: none;
		}

		.proto-tab-key {
			width: 1.45rem;
			height: 1.45rem;
			font-size: 0.78rem;
		}

		.proto-tab-copy strong {
			font-size: 0.76rem;
		}

		.proto-tab-copy small {
			font-size: 0.62rem;
		}

		.proto-play-card {
			padding: 0.75rem 0.65rem 0.75rem;
		}

		.proto-title {
			font-size: 1.4rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.pp-prompt {
			font-size: 1.35rem;
		}

		.pp-hint {
			font-size: 0.76rem;
		}

		.pp-helper {
			font-size: 0.74rem;
			padding: 0.26rem 0.65rem;
		}

		.pp-feedback {
			top: 0.6rem;
			font-size: 0.88rem;
		}

		.pp-feedback.good,
		.pp-feedback.retry {
			padding: 0.28rem 0.8rem;
		}

		.dr-roof,
		.lt-roof,
		.mn-roof {
			height: 2.7rem;
		}

		.dr-awning {
			left: 0.6rem;
			right: 0.6rem;
			top: 0.75rem;
			height: 1.15rem;
			border-radius: 0.55rem 0.55rem 0.7rem 0.7rem;
			background: repeating-linear-gradient(90deg, #ec7a55 0 0.7rem, #fff3df 0.7rem 1.4rem);
		}

		.dr-awning::after {
			height: 0.42rem;
			background:
				radial-gradient(circle at 50% 0, #ec7a55 0 0.34rem, transparent 0.36rem) 0 0 / 1.4rem
					0.42rem repeat-x,
				radial-gradient(circle at 50% 0, #fff3df 0 0.34rem, transparent 0.36rem) 0.7rem 0 / 1.4rem
					0.42rem repeat-x;
		}

		.dr-eave {
			top: 2.2rem;
			height: 0.4rem;
		}

		.dr-lantern {
			top: 2.05rem;
			right: 4.2rem;
			width: 0.85rem;
			height: 1.2rem;
		}

		.dr-row,
		.lt-row,
		.mn-row {
			gap: 0.3rem;
			padding: 0.4rem 0.45rem 0;
		}

		.dr-side-left {
			width: 4.7rem;
			height: 9.2rem;
		}

		.dr-bunny {
			width: 3.25rem;
			height: 3.25rem;
		}

		.dr-plant {
			width: 1.7rem;
			height: 2.7rem;
		}

		.dr-pot {
			width: 1.25rem;
			height: 0.95rem;
		}

		.dr-leaf {
			bottom: 0.85rem;
			width: 0.34rem;
			height: 1.25rem;
		}

		.dr-leaf-3 {
			bottom: 1rem;
		}

		.dr-bloom {
			bottom: 2.05rem;
			width: 0.48rem;
			height: 0.48rem;
		}

		.dr-scene {
			width: 8.5rem;
			height: 8.5rem;
		}

		.dr-scene :global(.batch-scene-art) {
			width: 8rem;
			height: 8rem;
		}

		.dr-frame {
			padding: 0.4rem 0.4rem 0.45rem;
			border-radius: 1.1rem;
		}

		.dr-doorway {
			padding-top: 1.25rem;
		}

		.dr-threshold {
			width: 9.8rem;
		}

		.dr-mat {
			width: 4.6rem;
			height: 0.5rem;
		}

		.dr-side-right {
			width: 3.6rem;
			height: 9.2rem;
		}

		.dr-cottage {
			width: 3.4rem;
			height: 8rem;
			scale: 1;
		}

		.dr-cottage > * {
			scale: 0.66;
			transform-origin: top left;
		}

		.dr-window {
			left: 0.15rem;
		}

		.dr-door-arch,
		.dr-door {
			right: 0.12rem;
		}

		.dr-flowerbox {
			left: 0.12rem;
		}

		.dr-step {
			left: 0;
			right: 0;
		}

		.dr-deck {
			height: 5.9rem;
		}

		.dr-rail {
			left: 0.6rem;
			right: 0.6rem;
		}

		.dr-signs {
			gap: 0.5rem;
			margin: -4.9rem 0.55rem 0;
		}

		.dr-sign {
			min-height: 4.9rem;
			padding-top: 0.45rem;
		}

		.dr-plank {
			min-height: 4.4rem;
			gap: 0.4rem;
			padding: 0.35rem 0.45rem;
			border-radius: 0.9rem;
		}

		.dr-arrow {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.2rem;
		}

		.dr-word {
			font-size: 1.2rem;
		}

		.dr-rope {
			width: 4.2rem;
			height: 0.9rem;
		}

		.lt-scene {
			width: 8.5rem;
			height: 8.5rem;
		}

		.lt-scene :global(.batch-scene-art) {
			width: 8rem;
			height: 8rem;
		}

		.lt-frame {
			padding: 0.4rem 0.4rem 0.45rem;
		}

		.lt-portal {
			padding-top: 1.15rem;
		}

		.lt-fanlight {
			width: 2.8rem;
			height: 1.4rem;
		}

		.lt-threshold {
			width: 9.8rem;
		}

		.lt-side-l {
			width: 3.9rem;
			height: 9rem;
		}

		.lt-bunny {
			width: 3.25rem;
			height: 3.25rem;
		}

		.lt-side-r {
			width: 3.3rem;
			height: 9rem;
		}

		.lt-window {
			top: 2.2rem;
			right: 0.1rem;
			width: 2rem;
			height: 2.2rem;
		}

		.lt-plant {
			width: 2rem;
			height: 2.6rem;
			margin: 0 0.1rem 0.2rem 0;
		}

		.lt-pot {
			width: 1.3rem;
			height: 0.95rem;
		}

		.lt-frond {
			height: 1.4rem;
			width: 0.38rem;
		}

		.lt-deck {
			height: 2.8rem;
		}

		.lt-eave,
		.mn-eave {
			top: 2.25rem;
		}

		.lt-lantern {
			top: 0.3rem;
		}

		.lt-lantern-2 {
			top: 0.05rem;
		}

		.lt-bolt {
			margin: -0.85rem 0.5rem 0;
			padding: 0.3rem 0.45rem 0.55rem;
			border-radius: 1.05rem;
		}

		.lt-track {
			padding-top: 3rem;
		}

		.lt-sides {
			gap: 0.45rem;
		}

		.lt-side {
			min-height: 4.4rem;
			border-radius: 0.85rem;
		}

		.lt-word {
			font-size: 1.2rem;
		}

		.lt-arrow {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.2rem;
		}

		.lt-knob {
			width: 3.3rem;
			height: 2.4rem;
		}

		.mn-moon {
			right: 1rem;
			width: 2.8rem;
			height: 2.8rem;
		}

		.mn-scene {
			width: 8.5rem;
			height: 8.5rem;
		}

		.mn-scene :global(.batch-scene-art) {
			width: 8rem;
			height: 8rem;
		}

		.mn-frame {
			padding: 0.4rem;
		}

		.mn-threshold {
			width: 9.8rem;
		}

		.mn-side-l {
			width: 3.9rem;
			height: 9rem;
		}

		.mn-bunny {
			width: 3.25rem;
			height: 3.25rem;
		}

		.mn-side-r {
			width: 3rem;
			height: 9rem;
		}

		.mn-post {
			height: 5.4rem;
		}

		.mn-lamp {
			width: 1.4rem;
			height: 1.6rem;
		}

		.mn-deck {
			height: 3.7rem;
		}

		.mn-pads {
			gap: 0.5rem;
			margin: -2.35rem 0.55rem 0;
		}

		.mn-pad {
			min-height: 5rem;
			gap: 0.4rem;
			padding: 0.4rem 0.4rem;
			border-radius: 1rem;
		}

		.mn-arrow {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.2rem;
		}

		.mn-word {
			font-size: 1.2rem;
		}

		.pp-done {
			padding: 0.9rem 0.7rem 0.95rem;
		}

		.pp-win-art {
			gap: 0.5rem;
			padding: 0.55rem 0.9rem;
		}

		.pp-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.pp-done h2 {
			font-size: 1.35rem;
		}

		.pp-win-stars {
			font-size: 1.7rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.proto-switcher {
			bottom: 0.45rem;
			gap: 0.25rem;
			padding: 0.25rem 0.3rem;
			font-size: 0.7rem;
		}

		.proto-switcher-label {
			max-width: 5.8rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher,
		.proto-switcher *,
		.back-link {
			transition-duration: 0s !important;
			animation: none !important;
		}

		.proto-shell :global(.batch-scene-art),
		.proto-shell :global(.batch-scene-art *),
		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn) {
			animation: none !important;
			transition-duration: 0s !important;
		}

		.pp-burst {
			display: none !important;
		}

		.pp-opt,
		.pp-opt.good,
		.pp-opt.wrong,
		.dr-bunny.hop,
		.lt-bunny.hop,
		.mn-bunny.hop {
			transform: none !important;
		}

		.dr-ghost {
			transform: translate(-50%, -72%) !important;
		}

		.dr-ghost.over {
			transform: translate(-50%, -78%) scale(1.08) !important;
		}

		.pp-win-art,
		.pp-win-cue,
		.pp-win-stars span,
		.pp-done {
			animation: none !important;
		}
	}
</style>
