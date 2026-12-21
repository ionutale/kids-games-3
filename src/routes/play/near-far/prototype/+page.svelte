<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Near or far redesign, round 2 (distance-lever
	 * interaction + sticker/UI iterations).
	 *
	 * Round 1 picked C Distance lever. Round 2 iterates three distinct takes on
	 * it over the same four demo boards mirroring levels 1, 4, 7 and 10, reusing
	 * only shared NearFarArt, BunnyFace (face.happy), LumiSun, FruitArt (apple +
	 * watermelon win stickers) and Confetti:
	 *   A Golden-hour brass lever (gh-) — sunset rooftop observatory; dragging
	 *     the chunky brass lever previews the zoom live and lights the nearest stop.
	 *   B Moonlit focus rail (mn-) — midnight hilltop; glowing iris telescope,
	 *     huge dock-card stops and a star knob on a glowing rail.
	 *   C Meadow detent lever (md-) — sunny morning lookout; toy wooden
	 *     telescope and a chunky knurled lever with three clicky detents.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SHARED_SCENES,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		isPrototypeKey,
		mechanicConfig,
		type NearFarDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/near-far-prototype.js';
	import type { NearFarId } from '#lib/near-far.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import NearFarArt from '#lib/components/NearFarArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 0.25;
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.7rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.9rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.4rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.3rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.4rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.2rem', r: '-10deg', d: 55 }
	] as const;

	/** `page.url.searchParams` is unavailable while prerendering, so fall back to A there. */
	function readVariant(): PrototypeMechanicKey {
		try {
			const value = page.url.searchParams.get('variant');
			return isPrototypeKey(value) ? value : 'A';
		} catch {
			return 'A';
		}
	}

	let iteration = $state<PrototypeMechanicKey>(readVariant());
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/near-far', { locale }));

	// ── Shared round state (all three iterations use the same demo boards) ──
	let hydrated = $state(false);
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<NearFarId | null>(null);
	let wrongValue = $state<NearFarId | null>(null);
	let misses = $state(0);
	let dragX = $state(0);
	let dragging = $state(false);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const previewScale = $derived(dragging ? (dragX < 0 ? 1 + -dragX * 0.34 : 1 - dragX * 0.3) : 1);
	const previewStop = $derived(
		dragging ? (dragX <= -DRAG_THRESHOLD ? 0 : dragX >= DRAG_THRESHOLD ? 1 : -1) : -1
	);
	const detent = $derived<'left' | 'center' | 'right'>(
		dragging ? (dragX <= -0.3 ? 'left' : dragX >= 0.3 ? 'right' : 'center') : 'center'
	);
	const irisOpen = $derived((dragging && dragX <= -0.12) || (correct && current.answer === 'near'));
	const irisShut = $derived((dragging && dragX >= 0.12) || (correct && current.answer === 'far'));

	function labelFor(value: NearFarId): string {
		return value === 'near' ? m.nearfar_near() : m.nearfar_far();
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
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongValue = null;
		misses = 0;
		dragX = 0;
		dragging = false;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: NearFarId): void {
		if (!alive || done || feedback !== null) return;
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
				dragX = 0;
				dragging = false;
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

	// ── Distance lever: drag with live zoom preview + keyboard ──────────────
	function railRatio(event: PointerEvent): number {
		const rail = event.currentTarget as HTMLElement;
		const rect = rail.getBoundingClientRect();
		const half = rect.width / 2;
		if (half <= 0) return 0;
		const raw = (event.clientX - (rect.left + half)) / half;
		return Math.max(-1, Math.min(1, raw));
	}

	function onRailDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null) return;
		if (event.button !== undefined && event.button !== 0) return;
		const rail = event.currentTarget as HTMLElement;
		dragging = true;
		dragX = railRatio(event);
		try {
			rail.setPointerCapture(event.pointerId);
		} catch {
			/* capture is best-effort */
		}
		event.preventDefault();
	}

	function onRailMove(event: PointerEvent): void {
		if (!dragging) return;
		dragX = railRatio(event);
	}

	function onRailUp(event: PointerEvent): void {
		if (!dragging) return;
		const final = railRatio(event);
		dragging = false;
		dragX = 0;
		if (!alive || done || feedback !== null) return;
		if (final <= -DRAG_THRESHOLD) answer(current.options[0]);
		else if (final >= DRAG_THRESHOLD) answer(current.options[1]);
	}

	function onRailCancel(): void {
		dragging = false;
		dragX = 0;
	}

	function onRailKey(event: KeyboardEvent): void {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		event.stopPropagation();
		if (!alive || done || feedback !== null) return;
		if (event.key === 'ArrowLeft') answer(current.options[0]);
		else answer(current.options[1]);
	}

	// ── Switcher ────────────────────────────────────────────────────────────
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
		if (!SHOW_SWITCHER || event.defaultPrevented) return;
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
		// Marker for the prototype test harness: events only work once hydrated.
		hydrated = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: NearFarDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.scene} / ${b.answer} · options [${b.options.join(', ')}]`;
	}

	const statePanel = $derived.by(() => {
		if (done) {
			return {
				board: `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`,
				summary: '—',
				completed: '—',
				choice: '—',
				result: 'done',
				misses
			};
		}
		return {
			board: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			summary: `${current.scene} → ${current.answer}`,
			completed: correct ? '1 / 1' : '0 / 1',
			choice: correct
				? `Picked ${picked} ✓`
				: wrongActive
					? `Picked ${wrongValue} · not ${current.answer}`
					: '—',
			result: feedback ?? 'idle',
			misses
		};
	});
</script>

{#snippet sparks(key: PrototypeMechanicKey)}
	<span
		class="nf-burst"
		class:burst-A={key === 'A'}
		class:burst-B={key === 'B'}
		class:burst-C={key === 'C'}
		aria-hidden="true"
	>
		{#each SPARKS as spark, index (index)}
			<i
				class="nf-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet stopIcon(option: NearFarId)}
	<span class="nf-stop-icon" aria-hidden="true">
		{#if option === 'near'}
			<span class="nf-ico nf-ico-lens"><i></i></span>
		{:else}
			<span class="nf-ico nf-ico-horizon"><i></i><i></i><i></i></span>
		{/if}
	</span>
{/snippet}

{#snippet lever(cfg: PrototypeMechanic)}
	<div
		class="nf-lever"
		class:lever-A={cfg.key === 'A'}
		class:lever-B={cfg.key === 'B'}
		class:lever-C={cfg.key === 'C'}
		class:good={correct}
		class:wrong={wrongActive}
		role="group"
		aria-label={m.nearfar_prompt()}
	>
		{#each current.options as option, index (option)}
			{@const chosen = correct && option === current.answer}
			{@const previewed = dragging && previewStop === index}
			<button
				type="button"
				class="nf-option nf-stop"
				class:stop-left={index === 0}
				class:stop-right={index === 1}
				class:stop-near={option === 'near'}
				class:stop-far={option === 'far'}
				class:good={chosen}
				class:wrong={wrongActive && option === wrongValue}
				class:preview={previewed}
				data-option={option}
				data-side={index === 0 ? 'left' : 'right'}
				data-stop-word={option}
				disabled={busy}
				onclick={() => answer(option)}
			>
				{@render stopIcon(option)}
				<span class="nf-stop-word">{labelFor(option)}</span>
				<span class="nf-stop-arrow" aria-hidden="true">{index === 0 ? '←' : '→'}</span>
				{#if chosen}
					<span class="nf-answer-badge" data-answer-word={option}>{labelFor(option)}</span>
				{/if}
			</button>
			{#if index === 0}
				<div
					class="nf-rail"
					class:rail-A={cfg.key === 'A'}
					class:rail-B={cfg.key === 'B'}
					class:rail-C={cfg.key === 'C'}
					class:dragging
					class:detent-left={detent === 'left'}
					class:detent-right={detent === 'right'}
					role="slider"
					tabindex="0"
					aria-label="Distance lever"
					aria-orientation="horizontal"
					aria-valuemin="0"
					aria-valuemax="1"
					aria-valuenow={correct ? (current.answer === current.options[0] ? 0 : 1) : 0.5}
					aria-valuetext={m.nearfar_prompt()}
					data-detent={cfg.key === 'C' ? detent : undefined}
					style={`--drag-x:${dragX};`}
					onpointerdown={onRailDown}
					onpointermove={onRailMove}
					onpointerup={onRailUp}
					onpointercancel={onRailCancel}
					onkeydown={onRailKey}
				>
					{#if cfg.key === 'A'}
						<span class="a-rail-groove" aria-hidden="true"></span>
						<i class="a-tick" style="left: 18%" aria-hidden="true"></i>
						<i class="a-tick" style="left: 34%" aria-hidden="true"></i>
						<i class="a-tick" style="left: 50%" aria-hidden="true"></i>
						<i class="a-tick" style="left: 66%" aria-hidden="true"></i>
						<i class="a-tick" style="left: 82%" aria-hidden="true"></i>
						<span class="nf-notch" aria-hidden="true"></span>
						<span
							class="nf-knob knob-A"
							class:dragging
							class:at-left={correct && current.answer === current.options[0]}
							class:at-right={correct && current.answer === current.options[1]}
							class:wrong={wrongActive}
							aria-hidden="true"
						></span>
					{:else if cfg.key === 'B'}
						<span class="b-rail-track" aria-hidden="true"></span>
						<span class="b-gem b-gem-left" aria-hidden="true"></span>
						<span class="b-gem b-gem-right" aria-hidden="true"></span>
						<span
							class="nf-knob knob-B"
							class:dragging
							class:at-left={correct && current.answer === current.options[0]}
							class:at-right={correct && current.answer === current.options[1]}
							class:wrong={wrongActive}
							aria-hidden="true"
						>
							<span class="b-knob-star">★</span>
						</span>
					{:else}
						<span class="c-rail-groove" aria-hidden="true"></span>
						<span class="c-detent c-detent-left" aria-hidden="true"></span>
						<span class="c-detent c-detent-mid" aria-hidden="true"></span>
						<span class="c-detent c-detent-right" aria-hidden="true"></span>
						<span
							class="nf-knob knob-C"
							class:dragging
							class:at-left={correct && current.answer === current.options[0]}
							class:at-right={correct && current.answer === current.options[1]}
							class:wrong={wrongActive}
							aria-hidden="true"
						></span>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
{/snippet}

{#snippet scope(cfg: PrototypeMechanic)}
	<div
		class="nf-scope"
		class:scope-A={cfg.key === 'A'}
		class:scope-B={cfg.key === 'B'}
		class:scope-C={cfg.key === 'C'}
		class:glow={correct}
		class:shake={wrongActive}
		class:iris-open={cfg.key === 'B' && irisOpen}
		class:iris-shut={cfg.key === 'B' && irisShut}
	>
		<span class="nf-scope-halo" aria-hidden="true"></span>
		{#if cfg.key === 'A'}
			<span class="a-scope-stand" aria-hidden="true"></span>
			<span class="a-scope-tube" aria-hidden="true"></span>
			<div class="nf-scope-ring ring-A">
				<i class="a-rivet a-rivet-1" aria-hidden="true"></i>
				<i class="a-rivet a-rivet-2" aria-hidden="true"></i>
				<i class="a-rivet a-rivet-3" aria-hidden="true"></i>
				<i class="a-rivet a-rivet-4" aria-hidden="true"></i>
				<i class="a-rivet a-rivet-5" aria-hidden="true"></i>
				<i class="a-rivet a-rivet-6" aria-hidden="true"></i>
				<div class="nf-lens">
					<div
						class="nf-art"
						class:dragging
						class:zoom-near={correct && current.answer === 'near'}
						class:zoom-far={correct && current.answer === 'far'}
						style={`--live-scale:${previewScale};`}
					>
						<NearFarArt scene={current.scene} />
					</div>
					<span class="nf-sheen" aria-hidden="true"></span>
					<span class="a-focus-ring" aria-hidden="true"></span>
					{#if correct}
						<span class="nf-flash flash-A" aria-hidden="true"></span>
					{/if}
				</div>
				<span class="a-plate" aria-hidden="true">LUMI</span>
			</div>
		{:else if cfg.key === 'B'}
			<span class="b-scope-tube" aria-hidden="true"></span>
			<span class="b-scope-base" aria-hidden="true"></span>
			<span class="b-rim-glow" aria-hidden="true"></span>
			<div class="nf-scope-ring ring-B">
				<div class="nf-lens">
					<div
						class="nf-art"
						class:dragging
						class:zoom-near={correct && current.answer === 'near'}
						class:zoom-far={correct && current.answer === 'far'}
						style={`--live-scale:${previewScale};`}
					>
						<NearFarArt scene={current.scene} />
					</div>
					<span class="b-iris" aria-hidden="true"></span>
					<span class="nf-sheen sheen-B" aria-hidden="true"></span>
					<span class="b-lens-star" aria-hidden="true">✦</span>
					{#if correct}
						<span class="nf-flash flash-B" aria-hidden="true"></span>
					{/if}
				</div>
			</div>
		{:else}
			<span class="c-scope-tripod" aria-hidden="true"><i></i><i></i><i></i></span>
			<span class="c-scope-body" aria-hidden="true"></span>
			<div class="nf-scope-ring ring-C">
				<i class="c-bolt c-bolt-1" aria-hidden="true"></i>
				<i class="c-bolt c-bolt-2" aria-hidden="true"></i>
				<i class="c-bolt c-bolt-3" aria-hidden="true"></i>
				<i class="c-bolt c-bolt-4" aria-hidden="true"></i>
				<i class="c-bolt c-bolt-5" aria-hidden="true"></i>
				<i class="c-bolt c-bolt-6" aria-hidden="true"></i>
				<div class="nf-lens">
					<div
						class="nf-art"
						class:dragging
						class:zoom-near={correct && current.answer === 'near'}
						class:zoom-far={correct && current.answer === 'far'}
						style={`--live-scale:${previewScale};`}
					>
						<NearFarArt scene={current.scene} />
					</div>
					<span class="nf-sheen sheen-C" aria-hidden="true"></span>
					{#if correct}
						<span class="nf-flash flash-C" aria-hidden="true"></span>
					{/if}
				</div>
			</div>
		{/if}
		{#if correct}
			<span class="nf-this" data-this="true">{m.shapes_hint_this()}</span>
			{@render sparks(cfg.key)}
		{/if}
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done nf-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="nf-win-art" aria-hidden="true">
			<span class="nf-win-cue nf-win-cue-apple"><FruitArt fruit="apple" i={0} /></span>
			<span class="nf-win-cue nf-win-cue-melon"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="nf-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn nf-play-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Near or far redesign round 2 (distance-lever iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-hydrated={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Near or far — distance-lever iterations</h1>
		<p>
			Learning goal: <strong>{m.nearfar_desc()}</strong> Existing shape: one
			<code>NearFarArt</code> scene with a localized prompt <code>nearfar_prompt</code>
			(<strong class="proto-prompt">“{m.nearfar_prompt()}”</strong>), hint <code>nearfar_hint</code>
			(<strong class="proto-hint">“{m.nearfar_hint()}”</strong>) and two word options
			<code>nearfar_near</code>
			(<strong>{m.nearfar_near()}</strong>) / <code>nearfar_far</code>
			(<strong>{m.nearfar_far()}</strong>) in shuffled order. <code>SCENE_ANSWER</code> maps the 6
			scenes (ball-near, tree-far, bird-near, moon-far, car-near, hill-far) to near or far;
			<code>NEAR_FAR_LEVELS</code> sets the scenes per level and <code>pickRounds</code> deals
			<code>NEAR_FAR_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with a shuffled scene order and
			option order. <strong>Round 1 picked C Distance lever</strong> — a round telescope lens
			holding the shared
			<code>NearFarArt</code> picture with a wooden distance lever (knob centred, first option at
			the left stop, second option at the right stop).
			<strong>Round 2 iterates three interaction + sticker/UI takes</strong>
			on that picked mechanic over the same four demo boards mirroring the level ladder (levels 1, 4,
			7, 10), validated at module load against
			<code>NEAR_FAR_LEVELS</code>/<code>getNearFarLevel</code>/<code>pickRounds</code>/<code>
				SCENE_ANSWER
			</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Golden-hour brass lever</strong>
			— a sunset rooftop observatory with the shared <code>LumiSun</code> sun, glowing sky, stars,
			clouds, layered hills, wooden deck, railing and lanterns; a brass telescope holds the shared
			<code>NearFarArt</code> picture with Bunny as stargazer. The chunky brass lever previews the
			zoom live while dragging and lights the nearest stop, or tap a sunset stop / use ←/→: the knob
			snaps to that end, the picture zooms big for near or shrinks small for far, a honey badge
			shows the localized answer word, <code>shapes_hint_this</code> “{m.shapes_hint_this()}” pops
			over the lens, 6 sparks fly and Bunny hops.
			<strong>B Moonlit focus rail</strong>
			— a midnight hilltop with twinkling stars, a crescent moon, shooting star, pine silhouettes, an
			observatory dome with a warm window and fireflies; an indigo telescope with a glowing iris (opens
			for near, shuts for far) sits above a glowing focus rail with a star knob and huge dock-card stops.
			Tap a dock, drag the star knob or use ←/→: the knob snaps to that end, the lens zooms, the honey
			badge + “{m.shapes_hint_this()}” pop, 6 sparks fly and Bunny hops.
			<strong>C Meadow detent lever</strong>
			— a sunny morning meadow with clouds, layered hills, apple trees, butterflies, flowers, bunting
			and a wooden lookout deck; a toy wooden telescope sits on a tripod over a chunky knurled wooden
			lever with three clicky detents and padded stops. Pull the knob through the detents, tap a padded
			stop or use ←/→: the knob snaps to that end, the lens zooms, the honey badge + “{m.shapes_hint_this()}”
			pop, 6 sparks fly and Bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks,
			<code>playSfx('correct')</code> and a 1040 ms honey-pip hold (the hold pip stays empty at the
			tap, fills 140 ms after the tap — instantly under reduced motion — and the board advances when
			the full 1040 ms hold ends); every wrong answer gives localized <code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble,
			<code>playSfx('wrong')</code>
			and a 900 ms lock on stops and rail (synchronous taps ignored; no fail state, misses counted). The
			4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon stickers in a dashed frame, 3 stars and localized Play again.
			Shared art only:
			<code>NearFarArt</code> (the 6 scene drawings), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>LumiSun</code>, <code>FruitArt</code> (apple + watermelon win stickers) and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Near or far distance-lever iterations">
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
				<h2 class="proto-title">{m.nearfar_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips nf-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip nf-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<div class="nf-ask-row">
					<p class="nf-prompt"><strong class="nf-ask">{m.nearfar_prompt()}</strong></p>
					<p class="nf-hint">{m.nearfar_hint()}</p>
				</div>
				<p class="nf-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Golden-hour brass lever ─────────────────────────────── -->
				<div
					class="nf-stage nf-stage-A"
					data-variant="A"
					data-mechanic="A"
					data-iteration={active.prefix}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="nf-scene a-scene" aria-hidden="true">
							<span class="a-sky-glow"></span>
							<span class="a-stars"><i></i><i></i><i></i><i></i><i></i><i></i></span>
							<span class="a-sun"><LumiSun size="100%" /></span>
							<span class="a-cloud a-cloud-1"></span>
							<span class="a-cloud a-cloud-2"></span>
							<span class="a-cloud a-cloud-3"></span>
							<span class="a-birds"><i></i><i></i><i></i></span>
							<span class="a-hill a-hill-3"></span>
							<span class="a-hill a-hill-2"></span>
							<span class="a-hill a-hill-1"></span>
							<span class="a-deck"></span>
							<span class="a-rail"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
							<span class="a-lamp a-lamp-1"></span>
							<span class="a-lamp a-lamp-2"></span>
						</div>
						<div class="nf-bunny bunny-A" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						{@render scope(active)}
						{@render lever(active)}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Moonlit focus rail ──────────────────────────────────── -->
				<div
					class="nf-stage nf-stage-B"
					data-variant="B"
					data-mechanic="B"
					data-iteration={active.prefix}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="nf-scene b-scene" aria-hidden="true">
							<span class="b-milky"></span>
							<span class="b-stars">
								<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i
								></i><i></i><i></i>
							</span>
							<span class="b-moon"></span>
							<span class="b-shoot"></span>
							<span class="b-pine b-pine-5"></span>
							<span class="b-pine b-pine-2"></span>
							<span class="b-pine b-pine-4"></span>
							<span class="b-pine b-pine-1"></span>
							<span class="b-pine b-pine-3"></span>
							<span class="b-hill b-hill-1"></span>
							<span class="b-hill b-hill-2"></span>
							<span class="b-dome"><i></i></span>
							<span class="b-deck"></span>
							<span class="b-firefly b-firefly-1"></span>
							<span class="b-firefly b-firefly-2"></span>
							<span class="b-firefly b-firefly-3"></span>
						</div>
						<div class="nf-bunny bunny-B" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						{@render scope(active)}
						{@render lever(active)}
					{/if}
				</div>
			{:else}
				<!-- ── C — Meadow detent lever ─────────────────────────────────── -->
				<div
					class="nf-stage nf-stage-C"
					data-variant="C"
					data-mechanic="C"
					data-iteration={active.prefix}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-scene={current.scene}
					data-answer={current.answer}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="nf-scene c-scene" aria-hidden="true">
							<span class="c-sun"></span>
							<span class="c-cloud c-cloud-1"></span>
							<span class="c-cloud c-cloud-2"></span>
							<span class="c-cloud c-cloud-3"></span>
							<span class="c-bunting"><i></i><i></i><i></i><i></i><i></i></span>
							<span class="c-butterfly c-butterfly-1"></span>
							<span class="c-butterfly c-butterfly-2"></span>
							<span class="c-hill c-hill-3"></span>
							<span class="c-hill c-hill-2"></span>
							<span class="c-tree c-tree-2"><i></i><i></i><i></i></span>
							<span class="c-tree c-tree-1"><i></i><i></i><i></i></span>
							<span class="c-hill c-hill-1"></span>
							<span class="c-posts"><i></i><i></i></span>
							<span class="c-deck"></span>
							<span class="c-flower c-flower-1"></span>
							<span class="c-flower c-flower-2"></span>
							<span class="c-flower c-flower-3"></span>
						</div>
						<div class="nf-bunny bunny-C" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						{@render scope(active)}
						{@render lever(active)}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback nf-feedback"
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
					<dt>Prompt / answer</dt>
					<dd data-state="summary">{statePanel.summary}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Near or far">
		<h2>
			Shared art reused
			<small>
				The 6 existing <code>NearFarArt</code> scenes, the shared <code>BunnyFace</code>
				(<code>face.happy</code>), <code>LumiSun</code> and the realistic <code>FruitArt</code> apple
				+ watermelon win stickers — no new art keys or messages in this round
			</small>
		</h2>
		<div class="cue-grid">
			{#each SHARED_SCENES as scene, index (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><NearFarArt {scene} /></span>
					<figcaption>
						<code>scene: {scene}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			<figure class="cue-item" data-art="sun.lumi">
				<span class="cue-art cue-sun"><LumiSun size="78%" /></span>
				<figcaption>
					<code>LumiSun</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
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
			transform 140ms ease,
			box-shadow 140ms ease;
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
		box-shadow: inset 0 -0.14rem 0 rgba(120, 70, 10, 0.35);
	}

	.proto-tab[data-tab='A'] .proto-tab-key {
		background: linear-gradient(160deg, #ffb765, #d9577f);
	}

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: linear-gradient(160deg, #6d84c4, #1b2350);
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: linear-gradient(160deg, #8fd97a, #3e9e4d);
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
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.45rem;
		max-width: 36rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.86rem;
		line-height: 1.42;
	}

	.nf-pips {
		margin: 0.45rem 0 0.4rem;
	}

	.nf-pips .nf-pip {
		width: 1.2rem;
		height: 1.2rem;
		border-width: 2px;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.nf-pips .nf-pip.full {
		transform: scale(1.14);
	}

	.nf-ask-row {
		margin-top: 0.15rem;
	}

	.nf-prompt {
		margin: 0.35rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.22;
	}

	.nf-hint {
		margin: 0.22rem 0 0;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.nf-helper {
		margin: 0.42rem auto 0;
		max-width: 33rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.34rem 0.7rem;
		border-radius: 0.8rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.nf-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.nf-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage ──────────────────────────────────────────────────────── */
	.nf-stage {
		position: relative;
		margin-top: 0.6rem;
		border-radius: 1.45rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		padding: 0.5rem 0.7rem 0.95rem;
	}

	.nf-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3 60%, #fff7ec);
		padding: 0.35rem;
	}

	.nf-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.nf-bunny {
		position: absolute;
		z-index: 5;
		top: 0.95rem;
		left: 1.05rem;
		width: 4.35rem;
		height: 4.35rem;
	}

	.nf-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-bunny.hop {
		animation: nf-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-scope {
		position: relative;
		z-index: 3;
		width: fit-content;
		margin: 1.55rem auto 0;
	}

	.nf-scope-halo {
		position: absolute;
		inset: -0.55rem;
		border-radius: 50%;
		pointer-events: none;
		z-index: 1;
		opacity: 0;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.7rem 0.45rem rgba(245, 166, 35, 0.55);
		transition: opacity 200ms ease;
	}

	.nf-scope.glow .nf-scope-halo {
		opacity: 1;
	}

	.nf-scope.shake {
		animation: nf-scope-wobble 420ms ease-in-out 1;
	}

	.nf-scope-ring {
		position: relative;
		z-index: 2;
		padding: 0.7rem;
		border-radius: 50%;
	}

	.nf-lens {
		position: relative;
		width: var(--lens, 12.4rem);
		height: var(--lens, 12.4rem);
		border-radius: 50%;
		overflow: hidden;
		background: #bfe0f4;
	}

	.nf-art {
		width: 100%;
		height: 100%;
		transform-origin: center;
		transition: transform 280ms cubic-bezier(0.3, 1.3, 0.5, 1);
	}

	.nf-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-art.dragging {
		transition: none;
		transform: scale(var(--live-scale, 1));
	}

	.nf-art.zoom-near {
		transform: scale(var(--zoom-near, 1.4));
	}

	.nf-art.zoom-far {
		transform: scale(var(--zoom-far, 0.6));
	}

	.nf-sheen {
		position: absolute;
		top: 8%;
		left: 13%;
		width: 36%;
		height: 22%;
		border-radius: 50%;
		background: linear-gradient(135deg, rgba(255, 255, 255, 0.6), rgba(255, 255, 255, 0));
		transform: rotate(-24deg);
		pointer-events: none;
		z-index: 4;
	}

	.nf-sheen::after {
		content: '';
		position: absolute;
		left: 76%;
		top: 150%;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
	}

	.nf-flash {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
		z-index: 5;
		animation: nf-lens-flash 640ms ease-out both;
	}

	.nf-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.nf-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: nf-spark-fly 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.nf-spark:nth-child(2n) {
		background: #ffd166;
	}

	.nf-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.nf-spark:nth-child(4n) {
		background: #f4a3a3;
	}

	.nf-this {
		position: absolute;
		left: 50%;
		top: -1rem;
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.2rem 0.45rem rgba(40, 80, 40, 0.3);
		pointer-events: none;
		animation: nf-this-pop 380ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Lever, stops, rail, knob ──────────────────────────────────────────── */
	.nf-lever {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: auto minmax(3.6rem, 1fr) auto;
		align-items: center;
		gap: 0.6rem;
		max-width: 34rem;
		margin: 1.4rem auto 0;
		padding: 0.72rem 0.8rem 0.6rem;
		transition:
			box-shadow 200ms ease,
			transform 200ms ease;
	}

	.nf-lever.good {
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.55rem 1rem rgba(80, 45, 15, 0.28) !important;
	}

	.nf-lever.wrong {
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.9rem rgba(120, 45, 40, 0.24) !important;
	}

	.nf-option {
		position: relative;
		border: 2px solid #d9b077;
		color: #6b3f14;
		font-family: inherit;
		font-weight: 800;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 140ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease,
			color 180ms ease;
	}

	.nf-option:disabled {
		cursor: default;
	}

	.nf-option:active:not(:disabled) {
		transform: translateY(0.14rem);
	}

	.nf-stop {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.36rem;
		min-height: 3.9rem;
		min-width: 6.5rem;
		padding: 0.45rem 0.68rem;
		border-radius: 1.05rem;
		white-space: nowrap;
		transition:
			transform 150ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease,
			filter 160ms ease;
	}

	.nf-stop:hover:not(:disabled) {
		transform: translateY(-2px);
		filter: brightness(1.04);
	}

	.nf-stop:active:not(:disabled) {
		transform: translateY(0.16rem);
	}

	.nf-stop-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
	}

	.nf-stop-word {
		display: inline-block;
		font-size: 1.28rem;
	}

	.nf-stop-arrow {
		font-size: 0.8rem;
		line-height: 1;
		opacity: 0.6;
	}

	.nf-option.good {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.85rem rgba(120, 80, 20, 0.26) !important;
		animation: nf-option-pop 420ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.nf-option.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.35rem 0.7rem rgba(140, 60, 50, 0.22) !important;
		animation: nf-option-wobble 420ms ease-in-out 1;
	}

	.nf-option.preview:not(.good):not(.wrong) {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1rem rgba(245, 166, 35, 0.45),
			0 0.3rem 0 #b97c42 !important;
		transform: translateY(-2px);
	}

	.nf-answer-badge {
		position: absolute;
		left: 50%;
		top: -0.78rem;
		transform: translateX(-50%);
		z-index: 7;
		padding: 0.16rem 0.62rem;
		border-radius: 999px;
		background: rgb(245, 166, 35);
		border: 2px solid #fff7e6;
		color: rgb(255, 255, 255);
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.4rem rgba(140, 90, 20, 0.3);
		pointer-events: none;
		animation: nf-badge-pop 340ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* Shared icon shapes */
	.nf-ico {
		position: relative;
		display: block;
	}

	.nf-ico-lens {
		width: 1.46rem;
		height: 1.46rem;
		border-radius: 50%;
		border: 0.22rem solid currentColor;
		background: radial-gradient(circle at 34% 30%, #ffffff, #9ed0f0 55%, #5aa9e6);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.nf-ico-lens::after {
		content: '';
		position: absolute;
		right: -0.42rem;
		bottom: -0.32rem;
		width: 0.24rem;
		height: 0.64rem;
		border-radius: 999px;
		background: currentColor;
		transform: rotate(-45deg);
	}

	.nf-ico-lens i {
		position: absolute;
		top: 18%;
		left: 20%;
		width: 34%;
		height: 22%;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.72);
	}

	.nf-ico-horizon {
		width: 1.68rem;
		height: 1.28rem;
		border-radius: 0.42rem;
		border: 2px solid currentColor;
		overflow: hidden;
		background: linear-gradient(180deg, #cfe9fb 0%, #e9f6d8 58%, #b9dd96 100%);
	}

	.nf-ico-horizon i {
		position: absolute;
		bottom: 0.18rem;
		display: block;
		border-radius: 50%;
	}

	.nf-ico-horizon i:nth-child(1) {
		left: 0.2rem;
		width: 0.24rem;
		height: 0.24rem;
		background: #f5a623;
	}

	.nf-ico-horizon i:nth-child(2) {
		left: 0.68rem;
		bottom: 0.34rem;
		width: 0.18rem;
		height: 0.18rem;
		background: #5da85f;
	}

	.nf-ico-horizon i:nth-child(3) {
		right: 0.2rem;
		width: 0.28rem;
		height: 0.28rem;
		background: #e4574f;
	}

	/* Rail + knob base */
	.nf-rail {
		position: relative;
		height: 2.85rem;
		border-radius: 999px;
		cursor: grab;
		touch-action: none;
		outline: none;
		-webkit-tap-highlight-color: transparent;
	}

	.nf-rail.dragging {
		cursor: grabbing;
	}

	.nf-rail:focus-visible {
		box-shadow:
			0 0 0 3px #fff7ec,
			0 0 0 5px #f5a623,
			inset 0 0.2rem 0.35rem rgba(40, 20, 5, 0.45);
	}

	.nf-notch {
		position: absolute;
		left: 50%;
		top: 0.55rem;
		bottom: 0.55rem;
		width: 2px;
		transform: translateX(-50%);
		border-radius: 2px;
		background: rgba(255, 247, 236, 0.42);
		pointer-events: none;
		z-index: 1;
	}

	.nf-knob {
		--rest-x: 0;
		position: absolute;
		top: 50%;
		left: calc(50% + (var(--rest-x) + var(--drag-x, 0)) * 32%);
		width: 2.95rem;
		height: 2.95rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		pointer-events: none;
		z-index: 2;
		transition:
			left 240ms cubic-bezier(0.3, 1.4, 0.5, 1),
			transform 170ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
		animation: nf-knob-glow 2.4s ease-in-out infinite;
	}

	.nf-knob.dragging {
		transition:
			left 0s linear,
			transform 170ms ease,
			box-shadow 180ms ease,
			filter 180ms ease;
		animation: none;
		transform: translate(-50%, -50%) scale(1.08);
	}

	.nf-knob.at-left {
		--rest-x: -1;
		animation: none;
	}

	.nf-knob.at-right {
		--rest-x: 1;
		animation: none;
	}

	.nf-knob.wrong {
		animation: nf-wobble 420ms ease-in-out 1;
	}

	/* ── A — Golden-hour brass lever (sunset observatory) ──────────────────── */
	.nf-stage-A {
		--lens: 12.4rem;
		--zoom-near: 1.44;
		--zoom-far: 0.56;
		border-color: #7a4a6a;
		background: linear-gradient(
			180deg,
			#2b2666 0%,
			#613c8c 16%,
			#b0507f 34%,
			#ec7c61 52%,
			#ffb262 70%,
			#ffd88c 84%,
			#3a2040 100%
		);
	}

	.a-scene {
		background:
			radial-gradient(ellipse at 80% 30%, rgba(255, 214, 130, 0.5), transparent 52%),
			linear-gradient(180deg, transparent 62%, rgba(58, 32, 64, 0.35) 100%);
	}

	.a-sky-glow {
		position: absolute;
		right: -3rem;
		top: 1.5rem;
		width: 22rem;
		height: 22rem;
		border-radius: 50%;
		background: radial-gradient(
			circle,
			rgba(255, 226, 150, 0.6),
			rgba(255, 190, 110, 0.18) 45%,
			transparent 68%
		);
		animation: nf-glow-breathe 5.5s ease-in-out infinite;
	}

	.a-stars {
		position: absolute;
		inset: 0 0 auto 0;
		height: 4.2rem;
	}

	.a-stars i {
		position: absolute;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #fff4dc;
		box-shadow: 0 0 0.35rem rgba(255, 244, 220, 0.9);
		animation: nf-star-twinkle 2.8s ease-in-out infinite;
	}

	.a-stars i:nth-child(1) {
		left: 12%;
		top: 0.55rem;
	}

	.a-stars i:nth-child(2) {
		left: 28%;
		top: 1.25rem;
		animation-delay: -0.8s;
	}

	.a-stars i:nth-child(3) {
		left: 44%;
		top: 0.45rem;
		animation-delay: -1.5s;
	}

	.a-stars i:nth-child(4) {
		left: 58%;
		top: 1.5rem;
		animation-delay: -0.4s;
	}

	.a-stars i:nth-child(5) {
		left: 71%;
		top: 0.75rem;
		animation-delay: -2s;
	}

	.a-stars i:nth-child(6) {
		left: 90%;
		top: 1.85rem;
		animation-delay: -1.1s;
	}

	.a-sun {
		position: absolute;
		top: 17%;
		right: 9%;
		width: 4.5rem;
		height: 4.5rem;
		animation: nf-sun-breathe 4.2s ease-in-out infinite;
	}

	.a-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		filter: drop-shadow(0 0 0.9rem rgba(255, 214, 110, 0.8));
	}

	.a-cloud {
		position: absolute;
		height: 1.15rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff0d8, #ffc6a4);
		opacity: 0.92;
		box-shadow: 0 0.25rem 0.6rem rgba(110, 50, 90, 0.18);
		animation: nf-cloud-drift 13s ease-in-out infinite alternate;
	}

	.a-cloud::before,
	.a-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.a-cloud::before {
		left: 14%;
		top: -0.62rem;
		width: 1.9rem;
		height: 1.55rem;
	}

	.a-cloud::after {
		left: 50%;
		top: -0.46rem;
		width: 1.5rem;
		height: 1.2rem;
	}

	.a-cloud-1 {
		top: 15%;
		left: 21%;
		width: 5.6rem;
	}

	.a-cloud-2 {
		top: 26%;
		left: 56%;
		width: 4.2rem;
		height: 0.92rem;
		opacity: 0.8;
		animation-duration: 17s;
		animation-direction: alternate-reverse;
	}

	.a-cloud-3 {
		top: 9%;
		left: 63%;
		width: 3.2rem;
		height: 0.78rem;
		opacity: 0.62;
		animation-duration: 21s;
	}

	.a-birds {
		position: absolute;
		top: 30%;
		left: 48%;
		width: 4rem;
		height: 1.5rem;
		animation: nf-bird-glide 9s ease-in-out infinite alternate;
	}

	.a-birds i {
		position: absolute;
		width: 0.62rem;
		height: 0.3rem;
		border-top: 2px solid rgba(60, 28, 66, 0.7);
		border-radius: 50% 50% 0 0;
	}

	.a-birds i:nth-child(1) {
		left: 0;
		top: 0.2rem;
	}

	.a-birds i:nth-child(2) {
		left: 1.15rem;
		top: 0;
		transform: scale(0.8);
	}

	.a-birds i:nth-child(3) {
		left: 2.1rem;
		top: 0.55rem;
		transform: scale(0.65);
	}

	.a-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 72% 72% 0 0;
		z-index: 1;
	}

	.a-hill-3 {
		left: -16%;
		bottom: 17%;
		width: 78%;
		height: 8.5rem;
		background: linear-gradient(180deg, #b65c84, #964770);
		opacity: 0.85;
	}

	.a-hill-2 {
		right: -18%;
		bottom: 15%;
		width: 74%;
		height: 7.6rem;
		background: linear-gradient(180deg, #7a4079, #5c2f68);
	}

	.a-hill-1 {
		left: 8%;
		bottom: 14%;
		width: 56%;
		height: 6rem;
		background: linear-gradient(180deg, #552c63, #3a1f4e);
	}

	.a-deck {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 21%;
		z-index: 2;
		background:
			repeating-linear-gradient(90deg, transparent 0 3.1rem, rgba(10, 4, 16, 0.35) 3.1rem 3.2rem),
			linear-gradient(180deg, #472a4f, #2a1737 45%, #1a0e25);
		border-top: 2px solid rgba(255, 190, 130, 0.35);
	}

	.a-rail {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 21%;
		height: 2.35rem;
		z-index: 3;
		display: flex;
		justify-content: space-around;
		border-top: 0.34rem solid #24122f;
	}

	.a-rail i {
		display: block;
		width: 0.34rem;
		height: 100%;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #2f1a3d, #1f102a);
	}

	.a-lamp {
		position: absolute;
		bottom: calc(21% + 2.1rem);
		width: 0.72rem;
		height: 0.95rem;
		border-radius: 0.24rem;
		z-index: 4;
		background: radial-gradient(circle at 50% 42%, #fff6c8, #ffc44d 62%, #e08a1c);
		box-shadow:
			0 0 0.9rem 0.2rem rgba(255, 196, 77, 0.75),
			0 0.55rem 0 -0.28rem #2a1735;
		animation: nf-lantern-flicker 2.8s ease-in-out infinite;
	}

	.a-lamp-1 {
		left: 7%;
	}

	.a-lamp-2 {
		right: 7%;
		animation-delay: -1.2s;
	}

	.bunny-A {
		filter: drop-shadow(0 0.25rem 0.4rem rgba(40, 15, 50, 0.4));
	}

	/* A — brass telescope */
	.scope-A {
		margin-top: 1.6rem;
	}

	.a-scope-stand {
		position: absolute;
		left: 50%;
		bottom: -1.55rem;
		width: 4.6rem;
		height: 2.6rem;
		transform: translateX(-50%);
		z-index: 0;
		clip-path: polygon(36% 0, 64% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #a06d2e, #5f3c17);
	}

	.a-scope-tube {
		position: absolute;
		left: -2.5rem;
		top: 42%;
		width: 6rem;
		height: 2.35rem;
		border-radius: 0.7rem;
		z-index: 0;
		transform: rotate(-22deg);
		background: linear-gradient(180deg, #f3cc7a, #c98f3d 55%, #8f5c22);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 244, 212, 0.55),
			0 0.3rem 0.5rem rgba(30, 10, 35, 0.4);
	}

	.a-scope-tube::after {
		content: '';
		position: absolute;
		left: -0.55rem;
		top: 50%;
		width: 0.7rem;
		height: 1.5rem;
		transform: translateY(-50%);
		border-radius: 0.3rem;
		background: linear-gradient(180deg, #7a4a1e, #4d2c10);
	}

	.ring-A {
		background: conic-gradient(from 210deg, #fbe3a1, #e2ae55, #b97b2c, #f3cc7a, #c58a3a, #fbe3a1);
		border: 2px solid #8f5f25;
		box-shadow:
			0 0.42rem 0 #6f4619,
			0 0.85rem 1.3rem rgba(30, 10, 35, 0.45),
			inset 0 0.16rem 0.2rem rgba(255, 246, 214, 0.7),
			inset 0 -0.2rem 0.3rem rgba(95, 55, 15, 0.45);
	}

	.ring-A .nf-lens {
		box-shadow:
			inset 0 0.24rem 0.7rem rgba(40, 15, 30, 0.55),
			0 0 0 3px #5f3c17;
	}

	.a-rivet {
		position: absolute;
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		z-index: 3;
		background: radial-gradient(circle at 35% 30%, #fff4d2, #a86c2a 75%);
		box-shadow: 0 0.08rem 0.14rem rgba(60, 30, 5, 0.5);
	}

	.a-rivet-1 {
		top: 0.16rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.a-rivet-2 {
		bottom: 0.16rem;
		left: 50%;
		transform: translateX(-50%);
	}

	.a-rivet-3 {
		left: 0.2rem;
		top: 50%;
		transform: translateY(-50%);
	}

	.a-rivet-4 {
		right: 0.2rem;
		top: 50%;
		transform: translateY(-50%);
	}

	.a-rivet-5 {
		top: 0.62rem;
		right: 0.95rem;
	}

	.a-rivet-6 {
		bottom: 0.62rem;
		left: 0.95rem;
	}

	.a-plate {
		position: absolute;
		left: 50%;
		bottom: -0.82rem;
		transform: translateX(-50%);
		z-index: 4;
		padding: 0.1rem 0.56rem;
		border-radius: 999px;
		background: #3a2118;
		border: 1px solid #c58a3a;
		color: #ffd98d;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.18em;
		line-height: 1.3;
	}

	.a-focus-ring {
		position: absolute;
		inset: 11%;
		border-radius: 50%;
		border: 2px dashed rgba(255, 244, 214, 0.55);
		z-index: 3;
		pointer-events: none;
		transition: opacity 200ms ease;
	}

	.nf-scope.glow .a-focus-ring {
		opacity: 0;
	}

	.flash-A {
		background: radial-gradient(circle, rgba(255, 236, 170, 0) 38%, rgba(255, 214, 110, 0.78) 100%);
		box-shadow: inset 0 0 0 0.35rem rgba(255, 236, 170, 0.85);
	}

	.burst-A .nf-spark {
		background: #ffd166;
	}

	/* A — lever */
	.lever-A {
		border-radius: 1.35rem;
		background: linear-gradient(180deg, #4a2d3c, #2f1b2c 55%, #241322);
		border: 1px solid rgba(255, 214, 150, 0.28);
		box-shadow:
			0 0.42rem 0 #180c17,
			0 0.75rem 1.1rem rgba(20, 5, 20, 0.45),
			inset 0 0.15rem 0 rgba(255, 214, 150, 0.22);
	}

	.lever-A .nf-stop {
		background: linear-gradient(180deg, #fff7e3, #ffd9a0);
		border-color: #d39a4a;
		color: #5c3410;
		box-shadow:
			0 0.3rem 0 #9a6526,
			0 0.45rem 0.7rem rgba(30, 10, 20, 0.35);
	}

	.lever-A .nf-stop.good {
		background: linear-gradient(180deg, #fff3c9, #ffd166);
	}

	.lever-A .nf-stop.wrong {
		background: linear-gradient(180deg, #fff1ef, #ffd0c9);
		color: #b93a34;
	}

	.rail-A {
		background: linear-gradient(180deg, #1d0f1a, #3a2030 55%, #53314a);
		box-shadow:
			inset 0 0.25rem 0.4rem rgba(0, 0, 0, 0.6),
			0 0.1rem 0 rgba(255, 214, 150, 0.25);
	}

	.a-rail-groove {
		position: absolute;
		left: 0.9rem;
		right: 0.9rem;
		top: 50%;
		height: 0.4rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #e8b96a, #b0762e);
		opacity: 0.48;
		box-shadow: inset 0 0.08rem 0.12rem rgba(0, 0, 0, 0.5);
		pointer-events: none;
	}

	.a-tick {
		position: absolute;
		top: 0.34rem;
		width: 2px;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 2px;
		background: rgba(255, 225, 170, 0.5);
		pointer-events: none;
		z-index: 1;
	}

	.rail-A .nf-notch {
		z-index: 1;
	}

	.knob-A {
		background: radial-gradient(circle at 36% 30%, #fff4d2, #f5a623 58%, #c97e15 100%);
		border: 0.24rem solid #fff6e0;
		box-shadow:
			0 0.28rem 0.5rem rgba(20, 5, 20, 0.5),
			0 0 0 2px rgba(143, 91, 40, 0.7),
			inset 0 -0.2rem 0.3rem rgba(150, 85, 10, 0.55);
	}

	.knob-A::before {
		content: '';
		position: absolute;
		inset: 0.46rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 247, 224, 0.65);
	}

	/* ── B — Moonlit focus rail (midnight hilltop) ─────────────────────────── */
	.nf-stage-B {
		--lens: 12.4rem;
		--zoom-near: 1.48;
		--zoom-far: 0.54;
		border-color: #2b3f7a;
		background: linear-gradient(
			180deg,
			#070b24 0%,
			#101a45 30%,
			#1d2e67 55%,
			#2c4884 76%,
			#0f1b3e 100%
		);
	}

	.b-scene {
		background: radial-gradient(ellipse at 78% 18%, rgba(150, 185, 255, 0.22), transparent 55%);
	}

	.b-milky {
		position: absolute;
		top: 4%;
		left: 18%;
		width: 64%;
		height: 32%;
		transform: rotate(-12deg);
		background: linear-gradient(
			115deg,
			transparent 18%,
			rgba(140, 170, 255, 0.14) 44%,
			rgba(200, 180, 255, 0.1) 56%,
			transparent 82%
		);
		filter: blur(0.5rem);
	}

	.b-stars {
		position: absolute;
		inset: 0;
	}

	.b-stars i {
		position: absolute;
		width: 0.17rem;
		height: 0.17rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0.35rem rgba(190, 220, 255, 0.95);
		animation: nf-star-twinkle 2.7s ease-in-out infinite;
	}

	.b-stars i:nth-child(1) {
		left: 8%;
		top: 0.7rem;
	}

	.b-stars i:nth-child(2) {
		left: 16%;
		top: 2.5rem;
		animation-delay: -0.7s;
	}

	.b-stars i:nth-child(3) {
		left: 25%;
		top: 1.1rem;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -1.4s;
	}

	.b-stars i:nth-child(4) {
		left: 34%;
		top: 3.2rem;
		animation-delay: -0.3s;
	}

	.b-stars i:nth-child(5) {
		left: 41%;
		top: 0.6rem;
		animation-delay: -1.9s;
	}

	.b-stars i:nth-child(6) {
		left: 49%;
		top: 2rem;
		animation-delay: -1s;
	}

	.b-stars i:nth-child(7) {
		left: 56%;
		top: 0.9rem;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -2.2s;
	}

	.b-stars i:nth-child(8) {
		left: 63%;
		top: 3.3rem;
		animation-delay: -0.5s;
	}

	.b-stars i:nth-child(9) {
		left: 69%;
		top: 1.5rem;
		animation-delay: -1.6s;
	}

	.b-stars i:nth-child(10) {
		left: 76%;
		top: 0.5rem;
		animation-delay: -0.9s;
	}

	.b-stars i:nth-child(11) {
		left: 88%;
		top: 4.1rem;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -1.2s;
	}

	.b-stars i:nth-child(12) {
		left: 94%;
		top: 1.2rem;
		animation-delay: -2.5s;
	}

	.b-stars i:nth-child(13) {
		left: 30%;
		top: 5.2rem;
		animation-delay: -1.8s;
	}

	.b-stars i:nth-child(14) {
		left: 58%;
		top: 5.4rem;
		animation-delay: -0.6s;
	}

	.b-moon {
		position: absolute;
		top: 1.3rem;
		right: 2.6rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		box-shadow: inset -0.78rem 0.34rem 0 0 #fff3c4;
		filter: drop-shadow(0 0 0.85rem rgba(255, 236, 170, 0.6));
		animation: nf-moon-breathe 4.6s ease-in-out infinite;
	}

	.b-shoot {
		position: absolute;
		top: 3.1rem;
		left: 16%;
		width: 5rem;
		height: 2px;
		border-radius: 999px;
		background: linear-gradient(90deg, rgba(255, 255, 255, 0), #ffffff);
		transform: rotate(-28deg);
		opacity: 0;
		animation: nf-shoot 7.5s ease-in infinite;
		animation-delay: 1.6s;
	}

	.b-pine {
		position: absolute;
		z-index: 1;
		transform-origin: 50% 100%;
		clip-path: polygon(
			50% 0%,
			68% 26%,
			58% 26%,
			80% 56%,
			66% 56%,
			92% 92%,
			56% 92%,
			56% 100%,
			44% 100%,
			44% 92%,
			8% 92%,
			34% 56%,
			20% 56%,
			42% 26%,
			32% 26%
		);
		background: linear-gradient(180deg, #10204a, #070f2a);
	}

	.b-pine-1 {
		left: 2%;
		bottom: 18%;
		width: 3.8rem;
		height: 6.2rem;
		animation: nf-pine-sway 7s ease-in-out infinite alternate;
	}

	.b-pine-2 {
		left: 12%;
		bottom: 17%;
		width: 2.6rem;
		height: 4.3rem;
		opacity: 0.88;
		animation: nf-pine-sway 8.4s ease-in-out infinite alternate-reverse;
	}

	.b-pine-3 {
		right: 3%;
		bottom: 18%;
		width: 4.4rem;
		height: 7rem;
		animation: nf-pine-sway 7.8s ease-in-out infinite alternate-reverse;
	}

	.b-pine-4 {
		right: 16%;
		bottom: 17%;
		width: 2.8rem;
		height: 4.6rem;
		opacity: 0.82;
	}

	.b-pine-5 {
		left: 27%;
		bottom: 16%;
		width: 2rem;
		height: 3.2rem;
		opacity: 0.62;
	}

	.b-hill-1 {
		position: absolute;
		left: -10%;
		bottom: 15%;
		width: 60%;
		height: 5.5rem;
		z-index: 0;
		border-radius: 50% 50% 0 0 / 80% 80% 0 0;
		background: linear-gradient(180deg, #101d45, #080f2a);
	}

	.b-hill-2 {
		position: absolute;
		right: -12%;
		bottom: 15%;
		width: 64%;
		height: 6.5rem;
		z-index: 0;
		border-radius: 50% 50% 0 0 / 80% 80% 0 0;
		background: linear-gradient(180deg, #0d183c, #070d24);
	}

	.b-dome {
		position: absolute;
		right: 22%;
		bottom: 19%;
		width: 5.6rem;
		height: 3.2rem;
		z-index: 2;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: linear-gradient(180deg, #24356d, #0f193c);
		border: 1px solid rgba(140, 175, 255, 0.28);
		border-bottom: 0;
		box-shadow: 0 0.2rem 0.5rem rgba(0, 0, 0, 0.35);
	}

	.b-dome i {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.85rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 50% 50% 0 0;
		background: radial-gradient(circle at 50% 40%, #fff3c4, #ffcf5c 70%, #e09a24);
		box-shadow: 0 0 0.9rem 0.15rem rgba(255, 210, 120, 0.75);
		animation: nf-lantern-flicker 3.2s ease-in-out infinite;
	}

	.b-deck {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 19%;
		z-index: 3;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 3.2rem,
				rgba(130, 160, 235, 0.12) 3.2rem 3.3rem
			),
			linear-gradient(180deg, #131e44, #0a122d 45%, #070c1e);
		border-top: 2px solid rgba(140, 170, 255, 0.3);
	}

	.b-firefly {
		position: absolute;
		z-index: 4;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: #ffe9a3;
		box-shadow: 0 0 0.6rem 0.16rem rgba(255, 224, 140, 0.72);
		animation: nf-firefly 5s ease-in-out infinite alternate;
	}

	.b-firefly-1 {
		left: 8%;
		bottom: 23%;
	}

	.b-firefly-2 {
		right: 12%;
		bottom: 29%;
		animation-delay: -2s;
	}

	.b-firefly-3 {
		left: 46%;
		bottom: 21%;
		animation-delay: -3.2s;
	}

	.bunny-B {
		filter: drop-shadow(0 0 0.6rem rgba(255, 224, 140, 0.5));
	}

	/* B — indigo iris telescope */
	.b-scope-tube {
		position: absolute;
		right: -2.5rem;
		top: 42%;
		width: 6.2rem;
		height: 2.2rem;
		border-radius: 0.6rem;
		z-index: 0;
		transform: rotate(-22deg);
		background: linear-gradient(180deg, #768fce, #34457f 55%, #1b2752);
		border: 1px solid rgba(160, 190, 255, 0.35);
		box-shadow:
			inset 0 0.16rem 0 rgba(220, 235, 255, 0.35),
			0 0.3rem 0.5rem rgba(0, 0, 0, 0.45);
	}

	.b-scope-tube::after {
		content: '';
		position: absolute;
		right: -0.5rem;
		top: 50%;
		width: 0.66rem;
		height: 1.35rem;
		transform: translateY(-50%);
		border-radius: 0.28rem;
		background: linear-gradient(180deg, #9fb5ff, #3b4f9c);
		box-shadow: 0 0 0.6rem rgba(140, 190, 255, 0.7);
	}

	.b-scope-base {
		position: absolute;
		left: 50%;
		bottom: -1.35rem;
		width: 4.4rem;
		height: 1.7rem;
		transform: translateX(-50%);
		z-index: 0;
		clip-path: polygon(36% 0, 64% 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #3a4d92, #0e1739);
	}

	.b-rim-glow {
		position: absolute;
		inset: -0.42rem;
		border-radius: 50%;
		z-index: 1;
		border: 2px solid rgba(140, 190, 255, 0.4);
		box-shadow: 0 0 1.1rem rgba(120, 170, 255, 0.35);
		pointer-events: none;
		animation: nf-rim-pulse 3.2s ease-in-out infinite;
	}

	.ring-B {
		background: conic-gradient(from 200deg, #9fb5ff, #4e67bd, #26336b, #7e97e8, #3b4f9c, #9fb5ff);
		border: 2px solid #1a2454;
		box-shadow:
			0 0 0 1px rgba(180, 205, 255, 0.35),
			0 0 1.4rem rgba(120, 170, 255, 0.4),
			0 0.45rem 0 #0e1739,
			0 0.8rem 1.25rem rgba(0, 0, 0, 0.55),
			inset 0 0.16rem 0.2rem rgba(220, 235, 255, 0.55),
			inset 0 -0.2rem 0.3rem rgba(8, 12, 34, 0.6);
	}

	.ring-B .nf-lens {
		box-shadow:
			inset 0 0.24rem 0.7rem rgba(5, 8, 30, 0.7),
			0 0 0 3px #0c1538,
			0 0 1.1rem rgba(120, 170, 255, 0.35);
	}

	.b-iris {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		z-index: 3;
		pointer-events: none;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(8, 12, 34, 0.92) 0deg 17deg,
			rgba(44, 66, 140, 0.6) 17deg 19deg,
			transparent 19deg 45deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 62%, #000 63% 100%);
		mask: radial-gradient(circle, transparent 0 62%, #000 63% 100%);
		opacity: 0.78;
		transform: scale(1);
		transition:
			transform 280ms cubic-bezier(0.3, 1.2, 0.5, 1),
			opacity 240ms ease;
	}

	.scope-B.iris-open .b-iris {
		transform: scale(1.52) rotate(20deg);
		opacity: 0.42;
	}

	.scope-B.iris-shut .b-iris {
		transform: scale(0.78) rotate(-10deg);
		opacity: 0.96;
	}

	.sheen-B {
		background: linear-gradient(135deg, rgba(190, 225, 255, 0.55), rgba(190, 225, 255, 0));
	}

	.b-lens-star {
		position: absolute;
		top: 9%;
		right: 15%;
		z-index: 4;
		color: #ffffff;
		font-size: 0.9rem;
		line-height: 1;
		text-shadow: 0 0 0.6rem rgba(160, 205, 255, 0.95);
		pointer-events: none;
		animation: nf-star-twinkle 2.3s ease-in-out infinite;
	}

	.flash-B {
		background: radial-gradient(circle, rgba(170, 215, 255, 0) 38%, rgba(150, 205, 255, 0.82) 100%);
		box-shadow: inset 0 0 0 0.35rem rgba(190, 225, 255, 0.9);
	}

	.burst-B .nf-spark {
		background: #9ecbff;
	}

	.burst-B .nf-spark:nth-child(2n) {
		background: #ffe17a;
	}

	.burst-B .nf-spark:nth-child(3n) {
		background: #ffffff;
	}

	/* B — night lever with dock cards */
	.lever-B {
		border-radius: 1.4rem;
		background: linear-gradient(180deg, rgba(36, 51, 108, 0.94), rgba(14, 23, 58, 0.97));
		border: 1px solid rgba(140, 175, 255, 0.38);
		box-shadow:
			0 0.42rem 0 #070d26,
			0 0.7rem 1.2rem rgba(0, 0, 0, 0.5),
			inset 0 0.14rem 0 rgba(180, 205, 255, 0.24);
	}

	.lever-B .nf-stop {
		min-width: 6.9rem;
		min-height: 4.25rem;
		border-radius: 1.15rem;
		background: linear-gradient(180deg, #2c3f85, #18265a 60%, #111c45);
		border-color: rgba(140, 180, 255, 0.55);
		color: #f3f7ff;
		box-shadow:
			0 0.3rem 0 #070d26,
			0 0 1rem rgba(90, 140, 255, 0.24),
			inset 0 0.12rem 0 rgba(210, 230, 255, 0.26);
	}

	.lever-B .nf-stop-word {
		font-size: 1.2rem;
	}

	.lever-B .nf-stop .nf-ico-lens {
		background: radial-gradient(circle at 34% 30%, #ffffff, #8fb8ff 55%, #3c5cb8);
	}

	.lever-B .nf-stop .nf-ico-horizon {
		background: linear-gradient(180deg, #16235a 0%, #243a82 62%, #3c5cb8 100%);
	}

	.lever-B .nf-stop-arrow {
		opacity: 0.8;
		color: #9ecbff;
	}

	.lever-B .nf-stop:hover:not(:disabled) {
		border-color: #9ecbff;
		box-shadow:
			0 0.3rem 0 #070d26,
			0 0 1.4rem rgba(120, 175, 255, 0.55),
			inset 0 0.12rem 0 rgba(210, 230, 255, 0.32);
	}

	.lever-B .nf-stop.preview:not(.good):not(.wrong) {
		box-shadow:
			0 0 0 0.2rem rgba(158, 203, 255, 0.7),
			0 0 1.3rem rgba(120, 175, 255, 0.6),
			0 0.3rem 0 #070d26 !important;
	}

	.lever-B .nf-stop.good {
		background: linear-gradient(180deg, #ffe9a8, #ffc94d);
		color: #5c3410;
	}

	.lever-B .nf-stop.wrong {
		background: linear-gradient(180deg, #5a2334, #3a1728);
		color: #ffb4ad;
	}

	.rail-B {
		background: linear-gradient(180deg, #0b1338, #1d2d68 55%, #2a3f8a);
		box-shadow:
			inset 0 0.25rem 0.45rem rgba(0, 0, 0, 0.65),
			0 0.1rem 0 rgba(150, 190, 255, 0.35);
	}

	.b-rail-track {
		position: absolute;
		left: 0.95rem;
		right: 0.95rem;
		top: 50%;
		height: 0.34rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(255, 217, 141, 0.65),
			rgba(140, 190, 255, 0.78) 50%,
			rgba(255, 217, 141, 0.65)
		);
		box-shadow: 0 0 0.7rem rgba(140, 190, 255, 0.65);
		opacity: 0.8;
		transition: opacity 160ms ease;
		pointer-events: none;
	}

	.rail-B.dragging .b-rail-track {
		opacity: 1;
		box-shadow: 0 0 1.1rem rgba(160, 210, 255, 0.95);
	}

	.b-gem {
		position: absolute;
		top: 50%;
		width: 0.78rem;
		height: 0.78rem;
		transform: translateY(-50%) rotate(45deg);
		border-radius: 0.16rem;
		z-index: 1;
		background: linear-gradient(135deg, #fff7cf, #ffcf5c 60%, #e09a24);
		box-shadow: 0 0 0.55rem rgba(255, 214, 110, 0.85);
		pointer-events: none;
	}

	.b-gem-left {
		left: 0.85rem;
	}

	.b-gem-right {
		right: 0.85rem;
	}

	.knob-B {
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 36% 30%, #fffdf0, #ffe17a 45%, #f5a623 100%);
		border: 0.22rem solid #dbe6ff;
		box-shadow:
			0 0 0 0.26rem rgba(140, 190, 255, 0.28),
			0 0 1.15rem rgba(255, 220, 130, 0.7),
			0 0.28rem 0.5rem rgba(4, 8, 28, 0.65);
	}

	.b-knob-star {
		color: #7a4a12;
		font-size: 1.1rem;
		line-height: 1;
		transform: translateY(-1px);
		text-shadow: 0 0.06rem 0 rgba(255, 246, 214, 0.8);
	}

	/* ── C — Meadow detent lever (sunny lookout) ───────────────────────────── */
	.nf-stage-C {
		--lens: 12.4rem;
		--zoom-near: 1.4;
		--zoom-far: 0.6;
		border-color: #a9d48c;
		background: linear-gradient(
			180deg,
			#4fb7f0 0%,
			#8fd6fa 26%,
			#cdeeff 46%,
			#e9f8d8 60%,
			#b9e58f 76%,
			#7fca6a 100%
		);
	}

	.c-sun {
		position: absolute;
		top: 1.05rem;
		right: 2.1rem;
		width: 3.4rem;
		height: 3.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fffbe0, #ffe066 55%, #ffc233);
		box-shadow:
			0 0 0 0.5rem rgba(255, 236, 150, 0.35),
			0 0 2rem rgba(255, 220, 90, 0.7);
		animation: nf-sun-breathe 4.4s ease-in-out infinite;
	}

	.c-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #ffffff, #e6f3ff);
		opacity: 0.95;
		box-shadow: 0 0.22rem 0.5rem rgba(80, 130, 180, 0.16);
		animation: nf-cloud-drift 14s ease-in-out infinite alternate;
	}

	.c-cloud::before,
	.c-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: inherit;
	}

	.c-cloud::before {
		left: 15%;
		top: -0.58rem;
		width: 1.75rem;
		height: 1.4rem;
	}

	.c-cloud::after {
		left: 52%;
		top: -0.42rem;
		width: 1.35rem;
		height: 1.1rem;
	}

	.c-cloud-1 {
		top: 16%;
		left: 20%;
		width: 5.2rem;
	}

	.c-cloud-2 {
		top: 27%;
		right: 22%;
		width: 3.9rem;
		height: 0.86rem;
		opacity: 0.86;
		animation-duration: 18s;
		animation-direction: alternate-reverse;
	}

	.c-cloud-3 {
		top: 9%;
		left: 52%;
		width: 3.1rem;
		height: 0.74rem;
		opacity: 0.72;
		animation-duration: 22s;
	}

	.c-bunting {
		position: absolute;
		top: 0.55rem;
		left: 32%;
		right: 19%;
		height: 1.3rem;
		display: flex;
		justify-content: space-between;
		border-top: 2px solid rgba(120, 80, 40, 0.55);
		z-index: 2;
	}

	.c-bunting i {
		display: block;
		width: 0.92rem;
		height: 1rem;
		margin-top: -1px;
		transform-origin: top center;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #e4574f;
		animation: nf-bunting-sway 3.1s ease-in-out infinite alternate;
	}

	.c-bunting i:nth-child(2) {
		background: #f5a623;
		animation-delay: -0.5s;
	}

	.c-bunting i:nth-child(3) {
		background: #5aa9e6;
		animation-delay: -1s;
	}

	.c-bunting i:nth-child(4) {
		background: #5da85f;
		animation-delay: -1.5s;
	}

	.c-bunting i:nth-child(5) {
		background: #9b7ed9;
		animation-delay: -2s;
	}

	.c-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.96rem;
		height: 0.7rem;
		animation: nf-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.c-butterfly::before,
	.c-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.c-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.c-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.c-butterfly-1 {
		top: 1.6rem;
		left: 47%;
	}

	.c-butterfly-2 {
		top: 3rem;
		right: 17%;
		animation-delay: -1.2s;
		animation-duration: 3.5s;
	}

	.c-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 72% 72% 0 0;
	}

	.c-hill-3 {
		left: -20%;
		bottom: 16%;
		width: 86%;
		height: 8.2rem;
		background: linear-gradient(180deg, #c4ea9f, #a6d986);
		z-index: 0;
	}

	.c-hill-2 {
		right: -20%;
		bottom: 13%;
		width: 82%;
		height: 7.4rem;
		background: linear-gradient(180deg, #9bd97f, #73c36a);
		z-index: 1;
	}

	.c-hill-1 {
		left: 6%;
		bottom: 10%;
		width: 66%;
		height: 6rem;
		background: linear-gradient(180deg, #6cc061, #4aa653);
		z-index: 2;
	}

	.c-tree {
		position: absolute;
		z-index: 2;
		width: 2.6rem;
		height: 3.4rem;
		transform-origin: 50% 100%;
		animation: nf-tree-sway 6s ease-in-out infinite alternate;
	}

	.c-tree::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.8rem;
		height: 2.6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #9be088, #4ea658 70%, #3c8a47);
		box-shadow: inset -0.25rem -0.3rem 0.4rem rgba(30, 90, 40, 0.28);
	}

	.c-tree::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.56rem;
		height: 1.4rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #7a4a26, #a8693a);
	}

	.c-tree i {
		position: absolute;
		z-index: 1;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #e4574f;
		box-shadow: inset 0 -0.06rem 0.08rem rgba(120, 20, 20, 0.45);
	}

	.c-tree i:nth-child(1) {
		left: 32%;
		top: 0.45rem;
	}

	.c-tree i:nth-child(2) {
		left: 58%;
		top: 0.95rem;
	}

	.c-tree i:nth-child(3) {
		left: 42%;
		top: 1.5rem;
	}

	.c-tree-1 {
		left: 9%;
		bottom: 16%;
	}

	.c-tree-2 {
		right: 13%;
		bottom: 15%;
		width: 2.1rem;
		height: 2.8rem;
		animation-delay: -2.4s;
	}

	.c-tree-2::before {
		width: 2.3rem;
		height: 2.15rem;
	}

	.c-posts {
		position: absolute;
		left: 4%;
		right: 4%;
		bottom: 0;
		height: 6.1rem;
		display: flex;
		justify-content: space-between;
		z-index: 3;
	}

	.c-posts i {
		position: relative;
		display: block;
		width: 0.62rem;
		height: 100%;
		border-radius: 0.26rem 0.26rem 0 0;
		background: linear-gradient(90deg, #8b5329, #e2a86c 45%, #8b5329);
		box-shadow: inset 0 0 0 1px rgba(255, 230, 190, 0.25);
	}

	.c-posts i::before {
		content: '';
		position: absolute;
		top: -0.6rem;
		left: 50%;
		width: 1.05rem;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe1ae, #f0b467 60%, #b8742f);
		box-shadow: 0 0.12rem 0.2rem rgba(50, 30, 10, 0.3);
	}

	.c-deck {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 20%;
		z-index: 4;
		background:
			repeating-linear-gradient(90deg, transparent 0 3rem, rgba(80, 45, 15, 0.28) 3rem 3.1rem),
			linear-gradient(180deg, #d59a5e, #b0743e 40%, #8b5329);
		border-top: 0.28rem solid #f0bd84;
		box-shadow: inset 0 0.14rem 0 rgba(255, 240, 215, 0.4);
	}

	.c-flower {
		position: absolute;
		z-index: 5;
		bottom: calc(20% - 0.28rem);
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.4rem 0 0 -0.12rem #ffffff,
			-0.4rem 0 0 -0.12rem #ffffff,
			0 0.4rem 0 -0.12rem #ffffff,
			0 -0.4rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.c-flower-1 {
		left: 12%;
	}

	.c-flower-2 {
		right: 11%;
		bottom: calc(20% + 1.9rem);
		transform: scale(0.8);
	}

	.c-flower-3 {
		left: 23%;
		bottom: calc(20% - 0.5rem);
		transform: scale(0.72);
	}

	.bunny-C {
		filter: drop-shadow(0 0.25rem 0.35rem rgba(50, 80, 30, 0.28));
	}

	/* C — toy wooden telescope */
	.c-scope-tripod {
		position: absolute;
		left: 50%;
		bottom: -1.72rem;
		height: 2.5rem;
		display: flex;
		align-items: flex-start;
		gap: 0.6rem;
		transform: translateX(-50%);
		z-index: 0;
	}

	.c-scope-tripod i {
		display: block;
		width: 0.42rem;
		height: 2.35rem;
		border-radius: 0.18rem;
		background: linear-gradient(180deg, #e2a86c, #8b5329);
		box-shadow: inset 0 0 0 1px rgba(255, 235, 205, 0.3);
	}

	.c-scope-tripod i:nth-child(1) {
		transform: rotate(24deg);
	}

	.c-scope-tripod i:nth-child(2) {
		height: 2.1rem;
		background: linear-gradient(180deg, #b97b42, #7a4722);
	}

	.c-scope-tripod i:nth-child(3) {
		transform: rotate(-24deg);
	}

	.c-scope-body {
		position: absolute;
		right: -2.3rem;
		top: 38%;
		width: 5.6rem;
		height: 2.4rem;
		border-radius: 0.8rem;
		z-index: 0;
		transform: rotate(18deg);
		background: linear-gradient(180deg, #f6c98a, #d79a55 55%, #a96a38);
		border: 2px solid #8b5329;
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 238, 208, 0.55),
			0 0.25rem 0.45rem rgba(60, 35, 10, 0.28);
	}

	.c-scope-body::after {
		content: '';
		position: absolute;
		right: 0.7rem;
		top: -2px;
		bottom: -2px;
		width: 0.55rem;
		background: #e4574f;
		border-top: 2px solid #8b5329;
		border-bottom: 2px solid #8b5329;
		box-shadow: inset 0 0 0 1px rgba(255, 235, 205, 0.25);
	}

	.ring-C {
		background: conic-gradient(from 190deg, #ffe3b3, #eab272, #c98d52, #f6cf9a, #d79a55, #ffe3b3);
		border: 2px solid #8b5329;
		box-shadow:
			0 0.4rem 0 #7a4722,
			0 0.75rem 1.1rem rgba(60, 35, 10, 0.32),
			inset 0 0.16rem 0.2rem rgba(255, 246, 225, 0.75),
			inset 0 -0.2rem 0.3rem rgba(110, 65, 25, 0.5);
	}

	.ring-C .nf-lens {
		box-shadow:
			inset 0 0.24rem 0.65rem rgba(70, 40, 15, 0.45),
			0 0 0 3px #6e3f1a;
	}

	.c-bolt {
		position: absolute;
		width: 0.38rem;
		height: 0.38rem;
		border-radius: 50%;
		z-index: 3;
		border: 1px solid rgba(90, 50, 15, 0.55);
		box-shadow: inset 0 0.06rem 0.08rem rgba(255, 255, 255, 0.45);
	}

	.c-bolt-1 {
		top: 0.15rem;
		left: 50%;
		transform: translateX(-50%);
		background: #f5a623;
	}

	.c-bolt-2 {
		top: 0.42rem;
		right: 0.7rem;
		background: #e4574f;
	}

	.c-bolt-3 {
		right: 0.16rem;
		top: 50%;
		transform: translateY(-50%);
		background: #5aa9e6;
	}

	.c-bolt-4 {
		bottom: 0.15rem;
		left: 50%;
		transform: translateX(-50%);
		background: #f5a623;
	}

	.c-bolt-5 {
		left: 0.16rem;
		top: 50%;
		transform: translateY(-50%);
		background: #5aa9e6;
	}

	.c-bolt-6 {
		bottom: 0.42rem;
		right: 0.7rem;
		background: #e4574f;
	}

	.sheen-C {
		background: linear-gradient(135deg, rgba(255, 250, 220, 0.62), rgba(255, 250, 220, 0));
	}

	.flash-C {
		background: radial-gradient(circle, rgba(255, 250, 200, 0) 38%, rgba(255, 236, 140, 0.78) 100%);
		box-shadow: inset 0 0 0 0.35rem rgba(255, 248, 205, 0.88);
	}

	/* C — chunky wooden lever with detents */
	.lever-C {
		border-radius: 1.3rem;
		background: linear-gradient(180deg, #d79a55, #b97b42 45%, #a2652f);
		border: 2px solid #8b5329;
		box-shadow:
			0 0.42rem 0 #6e3f1a,
			0 0.7rem 1rem rgba(60, 35, 10, 0.32),
			inset 0 0.16rem 0 rgba(255, 240, 210, 0.55);
	}

	.lever-C .nf-stop {
		background: linear-gradient(180deg, #fffdf3, #ffe9bd);
		border-color: #c58a4d;
		color: #5c3410;
		box-shadow:
			0 0.3rem 0 #9a6526,
			0 0.42rem 0.65rem rgba(60, 35, 10, 0.24);
	}

	.lever-C .nf-stop.good {
		background: linear-gradient(180deg, #fff6d2, #ffd977);
	}

	.lever-C .nf-stop.wrong {
		background: linear-gradient(180deg, #fff1ef, #ffd2cb);
		color: #b93a34;
	}

	.rail-C {
		background: linear-gradient(180deg, #6e3f1a, #8b5329 45%, #a2652f);
		box-shadow:
			inset 0 0.25rem 0.45rem rgba(40, 20, 5, 0.6),
			0 0.12rem 0 rgba(255, 240, 210, 0.45);
	}

	.c-rail-groove {
		position: absolute;
		left: 0.85rem;
		right: 0.85rem;
		top: 50%;
		height: 0.52rem;
		transform: translateY(-50%);
		border-radius: 999px;
		background: linear-gradient(180deg, #ffd9a0, #e0a55e);
		opacity: 0.46;
		box-shadow: inset 0 0.08rem 0.14rem rgba(90, 50, 15, 0.55);
		pointer-events: none;
	}

	.c-detent {
		position: absolute;
		top: 0.34rem;
		bottom: 0.34rem;
		width: 0.28rem;
		transform: translateX(-50%);
		border-radius: 999px;
		z-index: 1;
		background: rgba(255, 240, 210, 0.42);
		box-shadow: inset 0 0.08rem 0.12rem rgba(40, 20, 5, 0.45);
		transition:
			background 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
		pointer-events: none;
	}

	.c-detent-left {
		left: 19%;
	}

	.c-detent-mid {
		left: 50%;
		background: rgba(255, 240, 210, 0.64);
	}

	.c-detent-right {
		left: 81%;
	}

	.rail-C.detent-left .c-detent-left {
		background: #ffe066;
		box-shadow: 0 0 0.7rem rgba(255, 224, 102, 0.95);
		transform: translateX(-50%) scaleY(1.16);
	}

	.rail-C.detent-right .c-detent-right {
		background: #ffe066;
		box-shadow: 0 0 0.7rem rgba(255, 224, 102, 0.95);
		transform: translateX(-50%) scaleY(1.16);
	}

	.rail-C.detent-left .knob-C,
	.rail-C.detent-right .knob-C {
		animation: none;
	}

	.knob-C {
		width: 3.05rem;
		height: 3.05rem;
		background: radial-gradient(circle at 36% 30%, #fff0d2, #f0b467 52%, #c98338 100%);
		border: 0.24rem solid #7a4a22;
		box-shadow:
			0 0.32rem 0 #6e3f1a,
			0 0.48rem 0.65rem rgba(50, 30, 10, 0.4),
			inset 0 0 0 0.28rem rgba(255, 244, 220, 0.35);
	}

	.knob-C::before {
		content: '';
		position: absolute;
		inset: 0.44rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(120, 70, 25, 0.38) 0deg 8deg,
			transparent 8deg 30deg
		);
	}

	.rail-C.detent-left .knob-C {
		transform: translate(-50%, -50%) rotate(-9deg) scale(1.06);
	}

	.rail-C.detent-right .knob-C {
		transform: translate(-50%, -50%) rotate(9deg) scale(1.06);
	}

	/* ── Feedback line ─────────────────────────────────────────────────────── */
	.nf-feedback {
		margin-bottom: 0.1rem;
		min-height: 2.3rem;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1.1rem 0.8rem 1.25rem;
	}

	.nf-done[data-mechanic='A'] {
		background:
			radial-gradient(circle at 82% 12%, rgba(255, 196, 107, 0.35), transparent 34%),
			radial-gradient(circle at 12% 88%, rgba(228, 87, 79, 0.14), transparent 36%);
		border-radius: 1.2rem;
	}

	.nf-done[data-mechanic='B'] {
		background:
			radial-gradient(circle at 82% 12%, rgba(158, 203, 255, 0.4), transparent 34%),
			radial-gradient(circle at 14% 86%, rgba(155, 126, 217, 0.2), transparent 36%);
		border-radius: 1.2rem;
	}

	.nf-done[data-mechanic='C'] {
		background:
			radial-gradient(circle at 82% 12%, rgba(255, 224, 102, 0.42), transparent 34%),
			radial-gradient(circle at 12% 88%, rgba(111, 191, 115, 0.22), transparent 36%);
		border-radius: 1.2rem;
	}

	.nf-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.8rem;
		width: fit-content;
		margin: 0 auto 0.65rem;
		padding: 0.55rem 1.05rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.3rem;
		background: rgb(255, 250, 240);
		box-shadow:
			0 0.32rem 0 #e3c9a2,
			0 0.6rem 1rem rgba(140, 100, 50, 0.18),
			inset 0 0 0 0.3rem rgba(255, 240, 214, 0.7);
	}

	.nf-win-cue {
		display: block;
		width: 4.7rem;
		height: 4.7rem;
	}

	.nf-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.nf-win-cue-apple {
		transform: rotate(-6deg);
		animation: nf-cue-bob 2.2s ease-in-out infinite;
	}

	.nf-win-cue-melon {
		transform: rotate(5deg);
		animation: nf-cue-bob 2.2s ease-in-out -1.1s infinite;
	}

	.nf-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.1rem 0 0.65rem;
		color: #f5a623;
		font-size: 1.45rem;
		line-height: 1;
		text-shadow: 0 0.14rem 0 rgba(160, 100, 20, 0.45);
	}

	.nf-win-stars span {
		animation: nf-star-pop 2.4s ease-in-out infinite;
	}

	.nf-win-stars span:nth-child(2) {
		transform: translateY(-3px) rotate(10deg);
		animation-delay: -0.4s;
	}

	.nf-win-stars span:nth-child(3) {
		animation-delay: -0.8s;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.65rem;
	}

	.proto-done p {
		margin: 0 0 0.45rem;
		color: var(--ink-soft);
	}

	.nf-play-again {
		min-height: 3rem;
		padding-inline: 1.4rem;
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

	.cue-sun {
		background: linear-gradient(180deg, #ffe9c9, #fff7e8);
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
		max-width: 12rem;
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
	@keyframes nf-option-pop {
		0% {
			transform: scale(1);
		}
		45% {
			transform: scale(1.07) translateY(-2px);
		}
		100% {
			transform: scale(1.02);
		}
	}

	@keyframes nf-option-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(3deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.15rem) rotate(1deg);
		}
	}

	@keyframes nf-wobble {
		0%,
		100% {
			transform: translate(-50%, -50%) translateX(0) rotate(0);
		}
		20% {
			transform: translate(-50%, -50%) translateX(-0.3rem) rotate(-5deg);
		}
		40% {
			transform: translate(-50%, -50%) translateX(0.28rem) rotate(4deg);
		}
		60% {
			transform: translate(-50%, -50%) translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translate(-50%, -50%) translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes nf-scope-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		22% {
			transform: translateX(-0.32rem) rotate(-1.4deg);
		}
		44% {
			transform: translateX(0.3rem) rotate(1.2deg);
		}
		66% {
			transform: translateX(-0.22rem) rotate(-0.8deg);
		}
		84% {
			transform: translateX(0.14rem) rotate(0.4deg);
		}
	}

	@keyframes nf-bunny-hop {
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

	@keyframes nf-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.25rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-this-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.35rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes nf-spark-fly {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.15)
				rotate(var(--rot));
		}
	}

	@keyframes nf-lens-flash {
		0% {
			opacity: 0;
			transform: scale(0.72);
		}
		25% {
			opacity: 1;
			transform: scale(1.03);
		}
		100% {
			opacity: 0;
			transform: scale(1.1);
		}
	}

	@keyframes nf-knob-glow {
		0%,
		100% {
			filter: brightness(1) drop-shadow(0 0 0 rgba(245, 166, 35, 0));
		}
		50% {
			filter: brightness(1.05) drop-shadow(0 0 0.32rem rgba(245, 166, 35, 0.7));
		}
	}

	@keyframes nf-sun-breathe {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}

	@keyframes nf-glow-breathe {
		0%,
		100% {
			opacity: 0.85;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes nf-cloud-drift {
		from {
			transform: translateX(-0.7rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes nf-bird-glide {
		from {
			transform: translate(0, 0);
		}
		to {
			transform: translate(1.4rem, -0.5rem);
		}
	}

	@keyframes nf-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.85);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes nf-moon-breathe {
		0%,
		100% {
			filter: drop-shadow(0 0 0.7rem rgba(255, 236, 170, 0.5));
		}
		50% {
			filter: drop-shadow(0 0 1.15rem rgba(255, 236, 170, 0.8));
		}
	}

	@keyframes nf-shoot {
		0% {
			opacity: 0;
			translate: 0 0;
		}
		3% {
			opacity: 1;
		}
		10% {
			opacity: 0;
			translate: 6rem 3rem;
		}
		100% {
			opacity: 0;
			translate: 6rem 3rem;
		}
	}

	@keyframes nf-pine-sway {
		from {
			transform: rotate(-1.2deg);
		}
		to {
			transform: rotate(1.2deg);
		}
	}

	@keyframes nf-firefly {
		0%,
		100% {
			transform: translate(0, 0);
			opacity: 0.35;
		}
		50% {
			transform: translate(0.5rem, -0.7rem);
			opacity: 1;
		}
	}

	@keyframes nf-lantern-flicker {
		0%,
		100% {
			opacity: 0.85;
		}
		45% {
			opacity: 1;
		}
		70% {
			opacity: 0.92;
		}
	}

	@keyframes nf-rim-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(1);
		}
		50% {
			opacity: 1;
			transform: scale(1.03);
		}
	}

	@keyframes nf-bunting-sway {
		from {
			transform: rotate(-5deg);
		}
		to {
			transform: rotate(5deg);
		}
	}

	@keyframes nf-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.34rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes nf-tree-sway {
		from {
			transform: rotate(-0.8deg);
		}
		to {
			transform: rotate(0.8deg);
		}
	}

	@keyframes nf-cue-bob {
		0%,
		100% {
			translate: 0 0;
		}
		50% {
			translate: 0 -0.28rem;
		}
	}

	@keyframes nf-star-pop {
		0%,
		100% {
			scale: 1;
		}
		50% {
			scale: 1.16;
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

		.nf-stage-A,
		.nf-stage-B,
		.nf-stage-C {
			--lens: 11.4rem;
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

		.nf-prompt {
			font-size: 1.34rem;
		}

		.nf-hint {
			font-size: 0.8rem;
		}

		.nf-helper {
			font-size: 0.84rem;
		}

		.nf-stage {
			border-radius: 1.2rem;
			padding: 0.4rem 0.5rem 0.8rem;
		}

		.nf-stage-A,
		.nf-stage-B,
		.nf-stage-C {
			--lens: 9.3rem;
		}

		.nf-bunny {
			top: 0.65rem;
			left: 0.7rem;
			width: 3.35rem;
			height: 3.35rem;
		}

		.nf-scope {
			margin-top: 1.35rem;
		}

		.nf-scope-ring {
			padding: 0.52rem;
		}

		.nf-this {
			top: -0.9rem;
			font-size: 0.68rem;
			padding: 0.12rem 0.5rem;
		}

		/* A mobile */
		.a-sun {
			top: 15%;
			right: 7%;
			width: 3.1rem;
			height: 3.1rem;
		}

		.a-cloud-1 {
			left: 24%;
			width: 3.8rem;
			height: 0.8rem;
		}

		.a-cloud-2 {
			left: 60%;
			width: 2.9rem;
			height: 0.64rem;
		}

		.a-cloud-3 {
			display: none;
		}

		.a-birds {
			left: 46%;
			top: 32%;
			transform: scale(0.82);
		}

		.a-hill-3 {
			height: 5.6rem;
		}

		.a-hill-2 {
			height: 5rem;
		}

		.a-hill-1 {
			height: 4rem;
		}

		.a-rail {
			height: 1.8rem;
		}

		.a-rail i {
			width: 0.26rem;
		}

		.a-lamp {
			bottom: calc(21% + 1.6rem);
			width: 0.56rem;
			height: 0.76rem;
		}

		.scope-A {
			margin-top: 1.4rem;
		}

		.a-scope-stand {
			bottom: -1.2rem;
			width: 3.5rem;
			height: 2rem;
		}

		.a-scope-tube {
			left: -1.7rem;
			width: 4.4rem;
			height: 1.8rem;
		}

		.a-plate {
			font-size: 0.46rem;
			bottom: -0.68rem;
		}

		.a-rivet {
			width: 0.28rem;
			height: 0.28rem;
		}

		/* B mobile */
		.b-moon {
			top: 0.95rem;
			right: 1.6rem;
			width: 2.4rem;
			height: 2.4rem;
			box-shadow: inset -0.58rem 0.26rem 0 0 #fff3c4;
		}

		.b-pine-1 {
			left: 1%;
			width: 2.8rem;
			height: 4.6rem;
		}

		.b-pine-2 {
			left: 13%;
			width: 2rem;
			height: 3.2rem;
		}

		.b-pine-3 {
			right: 2%;
			width: 3.2rem;
			height: 5.2rem;
		}

		.b-pine-4 {
			right: 17%;
			width: 2.1rem;
			height: 3.4rem;
		}

		.b-pine-5 {
			display: none;
		}

		.b-dome {
			right: 23%;
			bottom: 19%;
			width: 4.1rem;
			height: 2.4rem;
		}

		.b-dome i {
			width: 0.64rem;
			height: 0.8rem;
		}

		.b-scope-tube {
			right: -1.8rem;
			width: 4.6rem;
			height: 1.8rem;
		}

		.b-scope-base {
			bottom: -1.05rem;
			width: 3.4rem;
			height: 1.3rem;
		}

		/* C mobile */
		.c-sun {
			top: 0.85rem;
			right: 1.4rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.c-cloud-1 {
			top: 17%;
			left: 24%;
			width: 3.6rem;
			height: 0.78rem;
		}

		.c-cloud-2 {
			top: 29%;
			right: 20%;
			width: 2.8rem;
			height: 0.62rem;
		}

		.c-cloud-3 {
			display: none;
		}

		.c-bunting {
			left: 36%;
			right: 16%;
			top: 0.5rem;
		}

		.c-bunting i {
			width: 0.7rem;
			height: 0.8rem;
		}

		.c-butterfly-1 {
			top: 2rem;
			left: 46%;
		}

		.c-butterfly-2 {
			top: 3.1rem;
			right: 15%;
		}

		.c-hill-3 {
			height: 5.4rem;
		}

		.c-hill-2 {
			height: 4.8rem;
		}

		.c-hill-1 {
			height: 3.8rem;
		}

		.c-tree-1 {
			left: 7%;
			bottom: 16%;
			width: 2rem;
			height: 2.7rem;
		}

		.c-tree-1::before {
			width: 2.2rem;
			height: 2.05rem;
		}

		.c-tree-2 {
			right: 11%;
			bottom: 15%;
			width: 1.7rem;
			height: 2.2rem;
		}

		.c-tree-2::before {
			width: 1.85rem;
			height: 1.7rem;
		}

		.c-posts {
			height: 4.6rem;
		}

		.c-posts i {
			width: 0.48rem;
		}

		.c-posts i::before {
			width: 0.8rem;
			height: 0.8rem;
			top: -0.45rem;
		}

		.c-flower-1 {
			left: 10%;
			transform: scale(0.76);
		}

		.c-flower-2 {
			right: 10%;
			bottom: calc(20% + 1.4rem);
			transform: scale(0.64);
		}

		.c-flower-3 {
			display: none;
		}

		.c-scope-tripod {
			bottom: -1.35rem;
			height: 2rem;
		}

		.c-scope-tripod i {
			height: 1.85rem;
			width: 0.34rem;
		}

		.c-scope-tripod i:nth-child(2) {
			height: 1.65rem;
		}

		.c-scope-body {
			right: -1.7rem;
			width: 4.2rem;
			height: 1.85rem;
		}

		/* Lever mobile */
		.nf-lever {
			grid-template-columns: auto minmax(2.8rem, 1fr) auto;
			gap: 0.4rem;
			margin-top: 1.25rem;
			padding: 0.56rem 0.45rem 0.5rem;
			border-radius: 1.1rem;
		}

		.nf-stop {
			min-width: 0;
			min-height: 3.3rem;
			padding: 0.35rem 0.42rem;
			gap: 0.22rem;
			border-radius: 0.9rem;
		}

		.nf-stop-icon {
			width: 1.3rem;
			height: 1.3rem;
		}

		.nf-ico-lens {
			width: 1.02rem;
			height: 1.02rem;
			border-width: 0.17rem;
		}

		.nf-ico-lens::after {
			right: -0.32rem;
			bottom: -0.24rem;
			width: 0.18rem;
			height: 0.46rem;
		}

		.nf-ico-horizon {
			width: 1.24rem;
			height: 0.98rem;
			border-width: 1.5px;
			border-radius: 0.32rem;
		}

		.nf-ico-horizon i {
			bottom: 0.12rem;
		}

		.nf-ico-horizon i:nth-child(1) {
			left: 0.13rem;
			width: 0.17rem;
			height: 0.17rem;
		}

		.nf-ico-horizon i:nth-child(2) {
			left: 0.46rem;
			bottom: 0.24rem;
			width: 0.13rem;
			height: 0.13rem;
		}

		.nf-ico-horizon i:nth-child(3) {
			right: 0.13rem;
			width: 0.2rem;
			height: 0.2rem;
		}

		.nf-stop-word {
			font-size: 1rem;
		}

		.nf-stop-arrow {
			font-size: 0.68rem;
		}

		.lever-B .nf-stop {
			min-width: 0;
			min-height: 3.5rem;
			border-radius: 1rem;
		}

		.lever-B .nf-stop-word {
			font-size: 0.98rem;
		}

		.nf-rail {
			height: 2.75rem;
		}

		.nf-knob {
			width: 2.85rem;
			height: 2.85rem;
		}

		.knob-C {
			width: 2.9rem;
			height: 2.9rem;
		}

		.nf-answer-badge {
			top: -0.66rem;
			font-size: 0.68rem;
			padding: 0.12rem 0.5rem;
		}

		.nf-scope-halo {
			inset: -0.42rem;
		}

		/* Win + tray + switcher mobile */
		.proto-done {
			padding: 0.8rem 0.4rem 0.95rem;
		}

		.nf-win-cue {
			width: 3.8rem;
			height: 3.8rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.nf-play-again {
			min-height: 2.9rem;
		}

		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}

		.cue-item figcaption code {
			font-size: 0.52rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.72rem;
		}

		.proto-switcher-label {
			max-width: 8.6rem;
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
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after,
		.proto-switcher,
		.proto-switcher * {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.proto-shell :global(.near-far-art .focus),
		.proto-shell :global(.lumi-sun),
		.nf-pip,
		.nf-bunny.hop,
		.nf-scope.shake,
		.nf-scope-halo,
		.nf-knob,
		.nf-option,
		.nf-option.good,
		.nf-option.wrong,
		.nf-answer-badge,
		.nf-this,
		.nf-burst,
		.nf-spark,
		.nf-flash,
		.a-sky-glow,
		.a-stars i,
		.a-sun,
		.a-cloud,
		.a-birds,
		.a-lamp,
		.b-stars i,
		.b-moon,
		.b-shoot,
		.b-pine,
		.b-dome i,
		.b-firefly,
		.b-rim-glow,
		.b-iris,
		.b-lens-star,
		.c-sun,
		.c-cloud,
		.c-bunting i,
		.c-butterfly,
		.c-tree,
		.c-flower,
		.nf-win-art,
		.nf-win-cue,
		.nf-win-cue :global(svg),
		.nf-win-stars span {
			animation: none !important;
		}

		.nf-burst {
			display: none !important;
		}

		.nf-bunny.hop,
		.nf-option.good,
		.nf-option.wrong,
		.nf-knob.wrong {
			transform: none !important;
		}

		.nf-knob.wrong {
			transform: translate(-50%, -50%) !important;
		}

		.nf-this,
		.nf-answer-badge {
			opacity: 1;
		}
	}
</style>
