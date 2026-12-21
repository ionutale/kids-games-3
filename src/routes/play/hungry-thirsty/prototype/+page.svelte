<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Hungry or thirsty redesign, round 2 (Picnic plate iterations).
	 * Round 1 picked A — Picnic plate (cue on a round plate, two answer plates in real option
	 * order). This round keeps that mechanic and prototypes three interaction + sticker/UI
	 * iterations over the same four demo boards mirroring the level ladder (levels 1, 4, 7 and 10):
	 *   A Golden lakeside picnic (gp-) — golden-hour lake picnic, ceramic plates; tap a plate or
	 *                                    drag the cue plate onto it.
	 *   B Orchard counter drag  (oc-) — bright orchard morning, slatted wooden board and enamel
	 *                                    plates; drag the cue off the board onto a plate or tap.
	 *   C Twilight garden story (tg-) — lilac twilight garden hosted by Bunny with a speech bubble,
	 *                                    fairy lights and scalloped plates; tap (drag works too).
	 * Reuses only shared HungryThirstyArt (6 existing cue arts), FruitArt (apple + watermelon win
	 * card), BunnyFace (face.happy) and Confetti. No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_CUES,
		LAKESIDE_LANTERNS,
		LAKESIDE_LILY_PADS,
		LAKESIDE_REEDS,
		ORCHARD_TREE_APPLES,
		PROTOTYPE_ITERATIONS,
		PROTOTYPE_KEYS,
		RULE_LEVEL_COUNT,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		TWILIGHT_BLOSSOMS,
		TWILIGHT_BULBS,
		TWILIGHT_FIREFLIES,
		TWILIGHT_STARS,
		cueArtLabel,
		isPrototypeKey,
		mechanicConfig,
		optionKind,
		type HungryThirstyDemoBoard,
		type PrototypeIteration,
		type PrototypeMechanicKey
	} from '#lib/hungry-thirsty-prototype.js';
	import type { HungryThirstyId } from '#lib/hungry-thirsty.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import HungryThirstyArt from '#lib/components/HungryThirstyArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const DRAG_START_PX = 6;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const lanterns = Array.from({ length: LAKESIDE_LANTERNS }, (_, i) => i);
	const lilyPads = Array.from({ length: LAKESIDE_LILY_PADS }, (_, i) => i);
	const reeds = Array.from({ length: LAKESIDE_REEDS }, (_, i) => i);
	const fencePickets = Array.from({ length: 16 }, (_, i) => i);
	const treeApples = Array.from({ length: ORCHARD_TREE_APPLES }, (_, i) => i);
	const orchardTrees = [1, 2, 3] as const;
	const grassTufts = [1, 2, 3, 4] as const;
	const blossoms = Array.from({ length: TWILIGHT_BLOSSOMS }, (_, i) => i);
	const bulbs = Array.from({ length: TWILIGHT_BULBS }, (_, i) => i);
	const fireflies = Array.from({ length: TWILIGHT_FIREFLIES }, (_, i) => i);
	const STAR_SPOTS = [
		{ x: 5, y: 9 },
		{ x: 13, y: 20 },
		{ x: 22, y: 7 },
		{ x: 31, y: 15 },
		{ x: 40, y: 6 },
		{ x: 48, y: 23 },
		{ x: 57, y: 10 },
		{ x: 65, y: 21 },
		{ x: 73, y: 8 },
		{ x: 81, y: 19 },
		{ x: 88, y: 7 },
		{ x: 95, y: 22 }
	].slice(0, TWILIGHT_STARS);

	interface DragState {
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
		over: HungryThirstyId | null;
	}

	let iteration = $state<PrototypeMechanicKey>('A');
	let hydrated = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/hungry-thirsty', { locale }));

	// ── Shared round state (all three picnic plate iterations) ──────────────
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HungryThirstyId | null>(null);
	let wrongPick = $state<HungryThirstyId | null>(null);
	let misses = $state(0);
	let drag = $state<DragState | null>(null);
	let suppressClickUntil = 0;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const dragging = $derived(!!drag && drag.moved);
	const dragOver = $derived(drag?.moved ? drag.over : null);
	const stageFeedback = $derived(done ? '' : (feedback ?? ''));
	const promptText = $derived(m.hunger_prompt());
	const hintText = $derived(m.hunger_hint());
	const helperText = $derived(
		correct ? active.helperGood : wrongActive ? active.helperWrong : active.helperIdle
	);
	const bubbleText = $derived(correct ? m.correctTap() : wrongActive ? m.tryAgain() : promptText);
	const cueLabel = $derived(`Cue plate: ${current.cue}`);
	const cueStyle = $derived(
		dragging && drag
			? `transform: translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px) scale(1.05) rotate(-2deg);`
			: ''
	);

	function labelFor(value: HungryThirstyId): string {
		return value === 'hungry' ? m.hunger_hungry() : m.hunger_thirsty();
	}

	function sparkStyle(spark: (typeof SPARKS)[number]): string {
		return `--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`;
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
		wrongPick = null;
		misses = 0;
		drag = null;
		suppressClickUntil = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: HungryThirstyId): void {
		if (!alive || done || feedback !== null) return;
		drag = null;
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

	// ── Pointer drag (cue → answer plate) ───────────────────────────────────
	function plateAt(x: number, y: number): HungryThirstyId | null {
		if (typeof document === 'undefined') return null;
		const hit = document.elementFromPoint(x, y);
		const zone = hit?.closest<HTMLElement>('[data-drop="plate"]');
		const option = zone?.getAttribute('data-option') as HungryThirstyId | null;
		return option && current.options.includes(option) ? option : null;
	}

	function startDrag(event: PointerEvent): void {
		if (!alive || done || feedback !== null || drag) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		suppressClickUntil = 0;
		drag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false,
			over: null
		};
	}

	function cueSource(node: HTMLElement) {
		const down = (event: PointerEvent) => startDrag(event);
		node.addEventListener('pointerdown', down);
		return { destroy: () => node.removeEventListener('pointerdown', down) };
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) >= DRAG_START_PX;
		drag = {
			...drag,
			x: event.clientX,
			y: event.clientY,
			moved,
			over: moved ? plateAt(event.clientX, event.clientY) : null
		};
	}

	function finishDrag(cancelled: boolean): void {
		if (!drag) return;
		const finished = drag;
		drag = null;
		if (finished.moved) suppressClickUntil = performance.now() + 320;
		if (!cancelled && finished.moved && finished.over) answer(finished.over);
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		finishDrag(false);
	}

	function onWindowPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		finishDrag(true);
	}

	function tapOption(option: HungryThirstyId): void {
		if (performance.now() < suppressClickUntil) return;
		answer(option);
	}

	// ── Switcher + keyboard ────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		try {
			const url = new URL(window.location.href);
			url.searchParams.set('variant', key);
			window.history.replaceState(window.history.state, '', url.toString());
		} catch {
			// History can be unavailable in sandboxed frames; the switcher still works.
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
		try {
			const variant = new URLSearchParams(window.location.search).get('variant');
			if (isPrototypeKey(variant) && variant !== iteration) {
				iteration = variant;
				start();
			}
		} catch {
			// Prerender / restricted URL environments: keep the default variant A.
		}
		hydrated = true;
	});

	onDestroy(() => {
		alive = false;
		clearTimers();
	});

	// ── Copy + state panel ─────────────────────────────────────────────────
	function boardSummary(b: HungryThirstyDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.cue} / answer ${b.answer} / options ${b.options.join(' / ')}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : promptText,
		answer: done ? '—' : `${current.cue} → ${current.answer}`,
		completed: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `${labelFor(picked)} ✓`
				: wrongActive && picked !== null
					? `Picked ${labelFor(picked)} · need ${labelFor(current.answer)}`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet answerIcon(option: HungryThirstyId)}
	<span class="ht-icon-wrap" aria-hidden="true">
		<span
			class="ht-icon"
			class:ht-icon-food={option === 'hungry'}
			class:ht-icon-drink={option === 'thirsty'}
		></span>
	</span>
{/snippet}

{#snippet sparks(prefix: 'gp' | 'oc' | 'tg')}
	<span class="{prefix}-burst ht-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="{prefix}-spark ht-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet pipsRow()}
	<div class="ht-pips" aria-hidden="true">
		{#each pips as on, index (index)}
			<span class="pip ht-pip" class:full={on} data-pip={index}></span>
		{/each}
	</div>
{/snippet}

{#snippet askCard()}
	<div class="ht-ask">
		<div class="ht-ask-icon" aria-hidden="true">
			<span class="ht-icon ht-icon-food"></span>
			<span class="ht-ask-or">or</span>
			<span class="ht-icon ht-icon-drink"></span>
		</div>
		<div class="ht-ask-copy">
			<p class="ht-prompt"><span class="ht-prompt-text">{promptText}</span></p>
			<p class="ht-hint">{hintText}</p>
		</div>
	</div>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done ht-done" data-done-variant={cfg.key}>
		<Confetti />
		<p class="ht-done-stamp">{cfg.doneTitle}</p>
		<div class="ht-win-art" aria-hidden="true">
			<span class="ht-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ht-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p class="ht-done-sub">{m.cheer()}</p>
		<div class="ht-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn ht-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Hungry or thirsty redesign round 2 (picnic plate iterations)</title>
</svelte:head>

<svelte:window
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
	onkeydown={onSwitcherKey}
/>

<div class="picnic-page">
	<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

	<div class="proto-shell" data-ready={hydrated ? 'true' : 'false'}>
		<section class="proto-banner">
			<div class="proto-banner-top">
				<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
				<span class="proto-pick">
					Round 1 pick: <strong>A Picnic plate</strong>
				</span>
			</div>
			<h1>Hungry or thirsty — picnic plate iterations</h1>
			<p class="proto-intro">
				Round 1 picked <strong>A Picnic plate</strong> — a sunny gingham picnic with the cue on a
				round plate and two answer plates in real option order. Round 2 keeps that mechanic and
				iterates three <strong>interaction + sticker/UI takes</strong> over the same four demo
				boards:
				<strong>Golden lakeside picnic</strong> (golden hour, ceramic plates, tap a plate or drag
				the cue plate onto it), <strong>Orchard counter drag</strong> (bright morning orchard,
				slatted board and enamel plates, drag the cue or tap) and
				<strong>Twilight garden story</strong>
				(lilac twilight, Bunny hosts with a speech bubble, scalloped plates, tap). Player copy reuses
				existing localized keys only: title <code>hunger_name</code> (<strong>
					{m.hunger_name()}
				</strong>), goal
				<code>hunger_desc</code> (<strong>{m.hunger_desc()}</strong>), prompt
				<code>hunger_prompt</code>
				(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>hunger_hint</code>
				(<strong class="proto-hint">“{hintText}”</strong>) and answers
				<code>hunger_hungry</code>/<code>hunger_thirsty</code> (“{m.hunger_hungry()}” / “{m.hunger_thirsty()}”).
			</p>
			<p class="proto-intro">
				Rules: <code>CUE_ANSWER</code> maps food cues (apple, bread, cookie) to hungry and drinks
				(water, juice, milk) to thirsty; <code>HUNGRY_THIRSTY_LEVELS</code> ({RULE_LEVEL_COUNT} levels)
				widens the cue set and <code>pickRounds</code> deals <code>HUNGRY_THIRSTY_ROUNDS</code>
				({TOTAL_HONEY_PIPS}) rounds with shuffled options. Demo boards mirror levels 1, 4, 7 and 10,
				derived from
				<code>pickRounds</code> with a seeded shuffle and validated against
				<code>CUE_ANSWER</code>/<code>HUNGRY_THIRSTY_LEVELS</code>:
				{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			</p>
			<p class="proto-intro">
				Shared loop: 3 honey pips, a 1040 ms correct hold where the current pip waits empty, fills
				after 140 ms and the board advances when the hold ends; localized <code>correctTap</code>
				“{m.correctTap()}”, a green/honey highlight, 6 sparks, a Bunny hop and
				<code>playSfx('correct')</code>. Wrong taps show localized <code>tryAgain</code>
				“{m.tryAgain()}” with a coral wobble and a 900 ms lock (taps ignored, misses counted, no
				fail state). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under
				reduced motion), apple + watermelon in a dashed frame, 3 stars and localized
				<code>replay</code>
				“{m.replay()}”. Shared art only: <code>HungryThirstyArt</code> (6 existing cue arts),
				<code>FruitArt</code> (apple + watermelon), <code>BunnyFace</code> (<code>face.happy</code>)
				and
				<code>Confetti</code> — no new art keys, stickers or messages. Play all three, then pick one.
			</p>
			<div class="proto-facts">
				<span class="proto-fact"><b>Goal</b> {m.hunger_desc()}</span>
				<span class="proto-fact"><b>Boards</b> 4 · levels 1 / 4 / 7 / 10</span>
				<span class="proto-fact"><b>Right</b> 1040 ms hold · 140 ms pip</span>
				<span class="proto-fact"><b>Wrong</b> 900 ms lock</span>
			</div>
		</section>

		<div class="proto-tabs" role="tablist" aria-label="Hungry or thirsty picnic plate iterations">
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
			<div class="card proto-play-card" data-variant={iteration}>
				{#if !done}
					<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
					<h2 class="proto-title">{m.hunger_name()}</h2>
					<p class="proto-sub">{active.subtitle}</p>
					{@render pipsRow()}
					{@render askCard()}
					<p class="ht-helper" class:good={correct} class:retry={wrongActive} aria-live="polite">
						{helperText}
					</p>
				{/if}

				{#if iteration === 'A'}
					<!-- ── A — Golden lakeside picnic (gp-) ───────────────────────── -->
					<div
						class="ht-stage gp-stage"
						data-variant="A"
						data-mechanic="A"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-cue={current.cue}
						data-answer={current.answer}
						data-answer-index={current.answerIndex}
						data-options={current.options.join(',')}
						data-feedback={stageFeedback}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-moved={dragging ? 'true' : 'false'}
						data-drag-over={dragOver ?? ''}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="gp-scene" aria-hidden="true">
								<span class="gp-glow"></span>
								<span class="gp-sun"></span>
								<span class="gp-cloud gp-cloud-1"></span>
								<span class="gp-cloud gp-cloud-2"></span>
								<span class="gp-cloud gp-cloud-3"></span>
								<span class="gp-hill gp-hill-1"></span>
								<span class="gp-hill gp-hill-2"></span>
								<span class="gp-lake"><i class="gp-lake-shine"></i></span>
								<span class="gp-boat">
									<i class="gp-boat-hull"></i>
									<i class="gp-boat-mast"></i>
									<i class="gp-boat-sail gp-sail-main"></i>
									<i class="gp-boat-sail gp-sail-jib"></i>
								</span>
								{#each lilyPads as pad (pad)}
									<i class="gp-pad gp-pad-{pad + 1}"></i>
								{/each}
								{#each reeds as reed (reed)}
									<i class="gp-reed gp-reed-{reed + 1}"><b></b></i>
								{/each}
								<span class="gp-bank"></span>
								<span class="gp-lights">
									{#each lanterns as lantern (lantern)}
										<i class="gp-bulb gp-bulb-{lantern + 1}"></i>
									{/each}
								</span>
								<i class="gp-flower gp-flower-1"></i>
								<i class="gp-flower gp-flower-2"></i>
								<i class="gp-flower gp-flower-3"></i>
								<i class="gp-flower gp-flower-4"></i>
								<i class="gp-butterfly gp-butterfly-1"></i>
								<i class="gp-butterfly gp-butterfly-2"></i>
							</div>
							<div class="gp-bunny ht-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="gp-hamper" aria-hidden="true">
								<i class="gp-hamper-handle"></i>
								<i class="gp-hamper-cloth"></i>
								<i class="gp-hamper-lid"></i>
								<i class="gp-hamper-body"></i>
								<i class="gp-hamper-buckle"></i>
							</div>
							<div class="gp-jar" aria-hidden="true">
								<i class="gp-jar-lid"></i>
								<i class="gp-jar-body"></i>
								<i class="gp-jar-label"></i>
							</div>
							<div class="gp-blanket">
								<div
									class="gp-cue ht-cue"
									class:good={correct}
									class:dragging
									class:over={!!dragOver}
									use:cueSource
									data-drag-source="cue"
									data-cue={current.cue}
									role="img"
									aria-label={cueLabel}
									style={cueStyle}
								>
									<span class="gp-plate">
										<span class="gp-plate-ring"></span>
										<span class="gp-cue-art"><HungryThirstyArt cue={current.cue} /></span>
									</span>
								</div>
								<div class="gp-answers ht-options" role="group" aria-label={promptText}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && option === current.answer}
										{@const bad = wrongActive && option === picked}
										<button
											type="button"
											class="gp-answer ht-option"
											class:good={chosen}
											class:wrong={bad}
											class:drag-over={dragOver === option && dragging}
											data-option={option}
											data-index={index}
											data-note={optionKind(option)}
											data-drop="plate"
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => tapOption(option)}
										>
											{@render answerIcon(option)}
											<span class="gp-word ht-word">{labelFor(option)}</span>
											{#if chosen}
												{@render sparks('gp')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Orchard counter drag (oc-) ─────────────────────────── -->
					<div
						class="ht-stage oc-stage"
						data-variant="B"
						data-mechanic="B"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-cue={current.cue}
						data-answer={current.answer}
						data-answer-index={current.answerIndex}
						data-options={current.options.join(',')}
						data-feedback={stageFeedback}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-moved={dragging ? 'true' : 'false'}
						data-drag-over={dragOver ?? ''}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="oc-scene" aria-hidden="true">
								<span class="oc-sun"></span>
								<span class="oc-cloud oc-cloud-1"></span>
								<span class="oc-cloud oc-cloud-2"></span>
								<span class="oc-cloud oc-cloud-3"></span>
								<span class="oc-hill oc-hill-1"></span>
								<span class="oc-hill oc-hill-2"></span>
								<span class="oc-grass"></span>
								<span class="oc-fence">
									{#each fencePickets as picket (picket)}
										<i class="oc-picket"></i>
									{/each}
									<i class="oc-fence-rail oc-rail-1"></i>
									<i class="oc-fence-rail oc-rail-2"></i>
								</span>
								{#each orchardTrees as tree (tree)}
									<span class="oc-tree oc-tree-{tree}">
										<i class="oc-trunk"></i>
										<i class="oc-canopy"></i>
										{#each treeApples as apple (apple)}
											<i class="oc-apple oc-apple-{apple + 1}"></i>
										{/each}
									</span>
								{/each}
								{#each grassTufts as tuft (tuft)}
									<i class="oc-tuft oc-tuft-{tuft}"></i>
								{/each}
								<i class="oc-flower oc-flower-1"></i>
								<i class="oc-flower oc-flower-2"></i>
								<i class="oc-flower oc-flower-3"></i>
								<i class="oc-flower oc-flower-4"></i>
								<i class="oc-butterfly oc-butterfly-1"></i>
								<i class="oc-butterfly oc-butterfly-2"></i>
							</div>
							<div class="oc-bunny ht-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
								<span class="oc-bandana"></span>
							</div>
							<div class="oc-blanket">
								<div class="oc-board" aria-hidden="true">
									<i class="oc-board-slat"></i>
									<i class="oc-board-slat"></i>
									<i class="oc-board-slat"></i>
									<i class="oc-board-leg oc-leg-1"></i>
									<i class="oc-board-leg oc-leg-2"></i>
								</div>
								<div
									class="oc-cue ht-cue"
									class:good={correct}
									class:dragging
									class:over={!!dragOver}
									use:cueSource
									data-drag-source="cue"
									data-cue={current.cue}
									role="img"
									aria-label={cueLabel}
									style={cueStyle}
								>
									<span class="oc-dish">
										<span class="oc-dish-ring"></span>
										<span class="oc-cue-art"><HungryThirstyArt cue={current.cue} /></span>
									</span>
									<span class="oc-grip" aria-hidden="true">
										<i></i><i></i><i></i><i></i><i></i><i></i>
										<b>Drag</b>
									</span>
								</div>
								<div class="oc-answers ht-options" role="group" aria-label={promptText}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && option === current.answer}
										{@const bad = wrongActive && option === picked}
										<button
											type="button"
											class="oc-answer ht-option"
											class:good={chosen}
											class:wrong={bad}
											class:drag-over={dragOver === option && dragging}
											data-option={option}
											data-index={index}
											data-note={optionKind(option)}
											data-drop="plate"
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => tapOption(option)}
										>
											{@render answerIcon(option)}
											<span class="oc-word ht-word">{labelFor(option)}</span>
											<span class="oc-drop" aria-hidden="true">Drop here</span>
											{#if chosen}
												{@render sparks('oc')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{:else}
					<!-- ── C — Twilight garden story (tg-) ────────────────────────── -->
					<div
						class="ht-stage tg-stage"
						data-variant="C"
						data-mechanic="C"
						data-phase={done ? 'done' : 'answer'}
						data-board={board + 1}
						data-cue={current.cue}
						data-answer={current.answer}
						data-answer-index={current.answerIndex}
						data-options={current.options.join(',')}
						data-feedback={stageFeedback}
						data-dragging={drag ? 'true' : 'false'}
						data-drag-moved={dragging ? 'true' : 'false'}
						data-drag-over={dragOver ?? ''}
					>
						{#if done}
							{@render donePanel(active)}
						{:else}
							<div class="tg-scene" aria-hidden="true">
								{#each STAR_SPOTS as star, index (index)}
									<i
										class="tg-star"
										style={`left:${star.x}%; top:${star.y}%; animation-delay:${-index * 0.37}s;`}
									></i>
								{/each}
								<span class="tg-moon"></span>
								<span class="tg-cloud tg-cloud-1"></span>
								<span class="tg-cloud tg-cloud-2"></span>
								<span class="tg-hill tg-hill-1"></span>
								<span class="tg-hill tg-hill-2"></span>
								<span class="tg-grass"></span>
								<span class="tg-hedge"></span>
								<span class="tg-lights">
									{#each bulbs as bulb (bulb)}
										<i class="tg-bulb tg-bulb-{bulb + 1}"></i>
									{/each}
								</span>
								{#each blossoms as blossom (blossom)}
									<i class="tg-blossom tg-blossom-{blossom + 1}"></i>
								{/each}
								<i class="tg-flower tg-flower-1"></i>
								<i class="tg-flower tg-flower-2"></i>
								<i class="tg-flower tg-flower-3"></i>
								<i class="tg-flower tg-flower-4"></i>
								{#each fireflies as firefly (firefly)}
									<i class="tg-firefly tg-firefly-{firefly + 1}"></i>
								{/each}
							</div>
							<div class="tg-bunny ht-bunny" class:hop={correct} aria-hidden="true">
								<span class="tg-bubble" class:good={correct} class:retry={wrongActive}>
									{bubbleText}
								</span>
								<span class="tg-bunny-face"><BunnyFace emotion="happy" i={board} /></span>
							</div>
							<div class="tg-teapot" aria-hidden="true">
								<i class="tg-spout"></i>
								<i class="tg-handle"></i>
								<i class="tg-pot"></i>
								<i class="tg-lid"></i>
								<i class="tg-steam tg-steam-1"></i>
								<i class="tg-steam tg-steam-2"></i>
							</div>
							<div class="tg-blanket">
								<div
									class="tg-cue ht-cue"
									class:good={correct}
									class:dragging
									class:over={!!dragOver}
									use:cueSource
									data-drag-source="cue"
									data-cue={current.cue}
									role="img"
									aria-label={cueLabel}
									style={cueStyle}
								>
									<span class="tg-dish">
										<span class="tg-cue-art"><HungryThirstyArt cue={current.cue} /></span>
									</span>
								</div>
								<div class="tg-answers ht-options" role="group" aria-label={promptText}>
									{#each current.options as option, index (option)}
										{@const chosen = correct && option === current.answer}
										{@const bad = wrongActive && option === picked}
										<button
											type="button"
											class="tg-answer ht-option"
											class:good={chosen}
											class:wrong={bad}
											class:drag-over={dragOver === option && dragging}
											data-option={option}
											data-index={index}
											data-note={optionKind(option)}
											data-drop="plate"
											aria-label={labelFor(option)}
											disabled={feedback !== null}
											onclick={() => tapOption(option)}
										>
											{@render answerIcon(option)}
											<span class="tg-word ht-word">{labelFor(option)}</span>
											{#if chosen}
												{@render sparks('tg')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				{/if}

				{#if !done}
					<p class="feedback" class:good={correct} class:retry={wrongActive} aria-live="polite">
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
						<dt>Answer</dt>
						<dd data-state="answer">{statePanel.answer}</dd>
					</div>
					<div>
						<dt>Completed</dt>
						<dd data-state="progress">{statePanel.completed}</dd>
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

		<section class="proto-tray" aria-label="Shared art in Hungry or thirsty">
			<h2>
				Shared art reused
				<small>
					6 existing <code>HungryThirstyArt</code> cues fill the tray and every scene (apple is the
					shared <code>kind.apple</code> sticker; water, juice and milk are the existing inline SVG
					cues); <code>FruitArt</code> apple + watermelon sit on the win card, and the shared
					<code>BunnyFace</code>
					(<code>face.happy</code>) is picnic guest, orchard helper and twilight host — no new art
					keys, sticker generation or messages in this iteration round
				</small>
			</h2>
			<div class="cue-grid">
				{#each DEMO_CUES as cue, index (cue)}
					<figure class="cue-item" data-cue={cue}>
						<span class="cue-art"><HungryThirstyArt {cue} /></span>
						<figcaption>
							<code>{cueArtLabel(cue)}</code><small class="cue-shared">shared</small>
						</figcaption>
					</figure>
				{/each}
			</div>
		</section>
	</div>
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

<style>
	/* ── Shell ───────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
	}

	.proto-banner {
		margin: 0.85rem 0;
		padding: 1.05rem 1.25rem 1rem;
		border-radius: 1.3rem;
		border: 1px solid #efdcc0;
		background:
			radial-gradient(circle at 5% 0%, rgba(255, 214, 120, 0.35), transparent 42%),
			radial-gradient(circle at 96% 10%, rgba(186, 168, 240, 0.24), transparent 40%),
			linear-gradient(135deg, #fff8ea, #fffdf7 55%, #fff1f3);
		box-shadow: 0 0.4rem 1rem rgba(150, 110, 60, 0.09);
	}

	.proto-banner-top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.45rem;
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

	.proto-pick {
		display: inline-flex;
		align-items: center;
		padding: 0.18rem 0.6rem;
		border-radius: 999px;
		background: #ffffff;
		border: 1px solid #f0d7b0;
		color: #8f5a1e;
		font-size: 0.74rem;
		font-weight: 700;
	}

	.proto-banner h1 {
		margin: 0.45rem 0 0.4rem;
		font-size: clamp(1.5rem, 3.2vw, 1.95rem);
		line-height: 1.15;
	}

	.proto-intro {
		margin: 0 0 0.5rem;
		color: var(--ink-soft);
		line-height: 1.52;
		font-size: 0.9rem;
	}

	.proto-intro strong {
		color: var(--ink);
	}

	.proto-banner code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.04rem 0.28rem;
		border-radius: 0.28rem;
		overflow-wrap: anywhere;
	}

	.proto-banner .proto-prompt,
	.proto-banner .proto-hint {
		color: var(--ink);
	}

	.proto-facts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.55rem;
	}

	.proto-fact {
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1px solid #efdcc0;
		font-size: 0.72rem;
		font-weight: 600;
		color: #6b5a4c;
	}

	.proto-fact b {
		color: #b07a3a;
		margin-right: 0.22rem;
		font-size: 0.62rem;
		letter-spacing: 0.07em;
		text-transform: uppercase;
	}

	.proto-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.65rem;
		margin: 0.1rem 0 0.9rem;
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

	.proto-tab[data-tab='B'] .proto-tab-key {
		background: #4f9fd8;
	}

	.proto-tab[data-tab='C'] .proto-tab-key {
		background: #8b6fc9;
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
		position: relative;
		padding: 1rem 1.1rem 0.85rem;
		min-width: 0;
		border-radius: 1.4rem;
		background: linear-gradient(180deg, #fff9ec, #fffdf7 46%, #fff8f0);
	}

	.proto-play-card[data-variant='B'] {
		background: linear-gradient(180deg, #f4fbff, #fffdf7 46%, #fffaf0);
	}

	.proto-play-card[data-variant='C'] {
		background: linear-gradient(180deg, #f8f3ff, #fffdf7 46%, #fff7fb);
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

	.proto-play-card[data-variant='B'] .proto-kicker {
		color: #3f78a6;
	}

	.proto-play-card[data-variant='C'] .proto-kicker {
		color: #7a5bb5;
	}

	.proto-title {
		margin: 0.15rem 0 0.12rem;
		text-align: center;
		font-size: 1.75rem;
		line-height: 1.15;
	}

	.proto-sub {
		margin: 0 auto 0.35rem;
		max-width: 35rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.84rem;
		line-height: 1.42;
	}

	/* ── Shared hungry-or-thirsty chrome (ht-) ────────────────────────────── */
	.ht-pips {
		display: flex;
		justify-content: center;
		gap: 0.55rem;
		margin: 0.5rem 0 0.3rem;
	}

	.ht-pips .pip {
		width: 1.2rem;
		height: 1.2rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ht-pips .pip.full {
		transform: scale(1.12);
	}

	.ht-ask {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin: 0.45rem auto 0.4rem;
		max-width: 35rem;
		padding: 0.5rem 0.85rem;
		border-radius: 1.15rem;
		border: 2px solid #f1dcb9;
		background: #fffaf0;
		box-shadow: 0 0.25rem 0.6rem rgba(120, 80, 30, 0.08);
	}

	.proto-play-card[data-variant='B'] .ht-ask {
		border-color: #c9e0f2;
		background: #f4faff;
		box-shadow: 0 0.25rem 0.6rem rgba(40, 90, 130, 0.08);
	}

	.proto-play-card[data-variant='C'] .ht-ask {
		border-color: #dcc9f0;
		background: #faf5ff;
		box-shadow: 0 0.25rem 0.6rem rgba(80, 50, 130, 0.1);
	}

	.ht-ask-icon {
		flex: none;
		display: flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.3rem 0.42rem;
		border-radius: 999px;
		background: #ffffff;
		border: 2px solid #f3e3c8;
	}

	.proto-play-card[data-variant='B'] .ht-ask-icon {
		border-color: #d5e7f5;
	}

	.proto-play-card[data-variant='C'] .ht-ask-icon {
		border-color: #e6d6f5;
	}

	.ht-ask-or {
		font-size: 0.6rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: #b07a3a;
	}

	.ht-ask-copy {
		min-width: 0;
		text-align: left;
	}

	.ht-prompt {
		margin: 0;
		font-size: clamp(1.3rem, 2.8vw, 1.65rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--ink);
	}

	.ht-hint {
		margin: 0.12rem 0 0;
		font-size: 0.82rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--ink-soft);
	}

	.ht-helper {
		margin: 0.3rem auto 0.5rem;
		max-width: 36rem;
		text-align: center;
		font-size: 0.88rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.36rem 0.7rem;
		border-radius: 0.85rem;
		background: rgb(255, 247, 230);
		color: rgb(122, 74, 18);
	}

	.ht-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.ht-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.feedback {
		margin: 0.45rem 0 0;
		font-size: 1.5rem;
		font-weight: 800;
	}

	/* ── Shared icons ─────────────────────────────────────────────────────── */
	.ht-icon-wrap {
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 999px;
		flex: none;
	}

	.ht-icon {
		position: relative;
		display: block;
	}

	.ht-icon-food {
		width: 1.4rem;
		height: 0.98rem;
		border-radius: 0.56rem 0.56rem 0.3rem 0.3rem;
		background:
			linear-gradient(
				115deg,
				transparent 40%,
				rgba(255, 248, 230, 0.85) 40% 50%,
				transparent 50% 68%,
				rgba(255, 248, 230, 0.85) 68% 78%,
				transparent 78%
			),
			linear-gradient(180deg, #f8c873, #e09a44 62%, #c47c2c);
		box-shadow: inset 0 -0.14rem 0 rgba(140, 82, 24, 0.35);
	}

	.ht-icon-drink {
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 0 50% 50% 50%;
		transform: rotate(45deg);
		background: linear-gradient(135deg, #9fd6f5, #4d9fd8 70%);
		box-shadow: inset 0.16rem 0.16rem 0 rgba(255, 255, 255, 0.55);
	}

	.ht-ask-icon .ht-icon-food {
		width: 1.2rem;
		height: 0.84rem;
	}

	.ht-ask-icon .ht-icon-drink {
		width: 0.8rem;
		height: 0.8rem;
	}

	.ht-option {
		-webkit-tap-highlight-color: transparent;
	}

	.ht-option:disabled {
		cursor: default;
	}

	.ht-option .ht-icon-wrap {
		width: 2.15rem;
		height: 2.15rem;
	}

	.ht-option[data-option='hungry'] .ht-icon-wrap {
		background: #ffe9c2;
		box-shadow: inset 0 0 0 2px #f3c274;
	}

	.ht-option[data-option='thirsty'] .ht-icon-wrap {
		background: #dff0fc;
		box-shadow: inset 0 0 0 2px #9dcdee;
	}

	.ht-option[data-option='hungry'] .ht-icon-food {
		width: 1.38rem;
		height: 0.96rem;
	}

	.ht-option[data-option='thirsty'] .ht-icon-drink {
		width: 0.94rem;
		height: 0.94rem;
	}

	.ht-word {
		font-weight: 800;
		font-size: clamp(1.02rem, 2.2vw, 1.22rem);
		line-height: 1.05;
		white-space: nowrap;
	}

	/* ── Stage base, sparks, bunny hop, win card ──────────────────────────── */
	.ht-stage {
		position: relative;
		margin-top: 0.35rem;
		border-radius: 1.5rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
		box-shadow:
			inset 0 0 0 1px rgba(255, 255, 255, 0.35),
			0 0.45rem 1.1rem rgba(90, 55, 20, 0.14);
	}

	.ht-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.4rem;
	}

	.ht-stage[data-phase='done'][data-variant='B'] {
		background: linear-gradient(180deg, #eef8ff, #fffaf0);
	}

	.ht-stage[data-phase='done'][data-variant='C'] {
		background: linear-gradient(180deg, #f4eeff, #fff3f9);
	}

	.ht-cue {
		touch-action: none;
		-webkit-user-select: none;
		user-select: none;
	}

	.ht-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 7;
		pointer-events: none;
	}

	.ht-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
		animation-duration: 700ms;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
		animation-delay: var(--delay, 0ms);
	}

	.ht-bunny {
		position: absolute;
		z-index: 4;
	}

	.ht-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ht-bunny.hop {
		animation: ht-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes ht-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.8rem) rotate(-4deg);
		}
		65% {
			transform: translateY(0) rotate(3deg);
		}
		82% {
			transform: translateY(-0.3rem) rotate(-1deg);
		}
	}

	/* Win card */
	.ht-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.95rem 0.7rem 1.15rem;
	}

	.ht-done-stamp {
		display: inline-block;
		margin: 0 auto 0.5rem;
		padding: 0.16rem 0.6rem;
		border-radius: 999px;
		background: #fff3dd;
		border: 1px solid #f2dcb9;
		color: #b07a3a;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.ht-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		margin: 0.2rem auto 0.55rem;
		padding: 0.45rem 0.85rem;
		border: 2px dashed rgb(201, 154, 94);
		border-radius: 1.1rem;
		background: rgb(255, 250, 240);
	}

	.ht-win-cue {
		display: block;
		width: 4.4rem;
		height: 4.4rem;
	}

	.ht-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ht-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.1rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.25rem;
		line-height: 1;
	}

	.ht-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.ht-done h2 {
		margin: 0 0 0.15rem;
		font-size: 1.6rem;
	}

	.ht-done-sub {
		margin: 0 0 0.25rem;
		color: var(--ink-soft);
		font-weight: 600;
	}

	/* ══════════════════════════════════════════════════════════════════════
   A — Golden lakeside picnic (gp-)
   ══════════════════════════════════════════════════════════════════════ */
	.gp-stage {
		padding: 0.3rem 0.55rem 0.75rem;
		background: linear-gradient(
			180deg,
			#5a6bb5 0%,
			#8a7fc0 18%,
			#d59aa8 34%,
			#f7b488 48%,
			#ffd58e 58%,
			#8fae66 58%,
			#6d9550 100%
		);
	}

	.gp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gp-glow {
		position: absolute;
		top: -2rem;
		left: 18%;
		right: 30%;
		height: 9rem;
		background: radial-gradient(
			ellipse at 50% 45%,
			rgba(255, 216, 128, 0.75),
			rgba(255, 180, 110, 0.25) 45%,
			transparent 72%
		);
	}

	.gp-sun {
		position: absolute;
		top: 0.95rem;
		left: 30%;
		width: 3.9rem;
		height: 3.9rem;
		margin-left: -1.95rem;
		border-radius: 50%;
		background: radial-gradient(circle at 42% 36%, #fff8cf, #ffd96b 55%, #f79f3e 100%);
		box-shadow: 0 0 1.8rem 0.4rem rgba(255, 200, 96, 0.65);
		animation: gp-sun-pulse 5s ease-in-out infinite;
	}

	.gp-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fff7ee, #ffe6d6);
		opacity: 0.92;
		box-shadow:
			1.3rem 0.32rem 0 -0.2rem #ffe9da,
			-1.1rem 0.34rem 0 -0.26rem #fff2e8;
		animation: gp-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gp-cloud-1 {
		top: 1rem;
		left: 7%;
		width: 4rem;
	}

	.gp-cloud-2 {
		top: 0.6rem;
		right: 11%;
		width: 3.4rem;
		height: 0.92rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.gp-cloud-3 {
		top: 2.35rem;
		left: 29%;
		width: 2.6rem;
		height: 0.78rem;
		opacity: 0.8;
		animation-duration: 10s;
		animation-delay: -3s;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gp-hill-1 {
		top: 3.3rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: linear-gradient(180deg, #b78a7a, #9c7480);
	}

	.gp-hill-2 {
		top: 2.9rem;
		right: -10%;
		width: 68%;
		height: 3.9rem;
		background: linear-gradient(180deg, #a37d7e, #8a6a82);
	}

	.gp-lake {
		position: absolute;
		top: 4.75rem;
		left: 0;
		right: 0;
		height: 2.3rem;
		background: linear-gradient(180deg, #ffbf8f 0%, #e79a99 28%, #b98bb8 62%, #8c8fc8 100%);
		box-shadow: inset 0 1px 0 rgba(255, 240, 200, 0.6);
	}

	.gp-lake-shine {
		position: absolute;
		left: 36%;
		right: 36%;
		top: 0.15rem;
		height: 1.8rem;
		background: radial-gradient(
			ellipse at 50% 30%,
			rgba(255, 242, 178, 0.9),
			rgba(255, 214, 140, 0.35) 45%,
			transparent 72%
		);
		animation: gp-shine 3.4s ease-in-out infinite alternate;
	}

	.gp-boat {
		position: absolute;
		top: 4.55rem;
		left: 61%;
		width: 3.2rem;
		height: 2.4rem;
		animation: gp-boat-bob 4.6s ease-in-out infinite;
	}

	.gp-boat-hull {
		position: absolute;
		bottom: 0.32rem;
		left: 0.25rem;
		width: 2.7rem;
		height: 0.66rem;
		border-radius: 0.2rem 0.2rem 0.9rem 0.9rem;
		background: linear-gradient(180deg, #a06a44, #7c4d2c);
		transform: skewX(-8deg);
	}

	.gp-boat-mast {
		position: absolute;
		left: 50%;
		bottom: 0.9rem;
		width: 0.14rem;
		height: 1.7rem;
		background: #6d4429;
	}

	.gp-boat-sail {
		position: absolute;
		bottom: 1rem;
		width: 0;
		height: 0;
		border-style: solid;
	}

	.gp-sail-main {
		left: 52%;
		border-width: 0 0 1.45rem 1.2rem;
		border-color: transparent transparent #fff4e2 transparent;
		filter: drop-shadow(0 0.08rem 0.08rem rgba(80, 40, 20, 0.25));
	}

	.gp-sail-jib {
		right: 52%;
		border-width: 0 0.95rem 1.1rem 0;
		border-color: transparent #ffe0bf transparent transparent;
	}

	.gp-pad {
		position: absolute;
		z-index: 1;
		width: 1.15rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #6fa15c;
		box-shadow: inset 0 -0.1rem 0 rgba(40, 80, 40, 0.35);
	}

	.gp-pad-1 {
		left: 10%;
		top: 6.15rem;
	}

	.gp-pad-2 {
		left: 22%;
		top: 6.45rem;
		width: 0.85rem;
	}

	.gp-pad-3 {
		right: 13%;
		top: 6.2rem;
	}

	.gp-reed {
		position: absolute;
		z-index: 2;
		top: 4.15rem;
		width: 0.16rem;
		height: 2.35rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #7fa152, #4f7a3f);
	}

	.gp-reed b {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		width: 0.42rem;
		height: 0.95rem;
		margin-left: -0.21rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #a9713f, #7c4f2a);
	}

	.gp-reed-1 {
		left: 2.4%;
	}

	.gp-reed-2 {
		left: 5.6%;
		top: 4.35rem;
	}

	.gp-reed-3 {
		left: 9%;
		top: 4.2rem;
	}

	.gp-reed-4 {
		right: 2.2%;
	}

	.gp-reed-5 {
		right: 5.8%;
		top: 4.3rem;
	}

	.gp-bank {
		position: absolute;
		top: 6.9rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, #9bba6c 0%, #7ea457 35%, #5d8748 100%);
	}

	.gp-lights {
		position: absolute;
		top: 0.3rem;
		left: 5%;
		right: 5%;
		height: 1.4rem;
		z-index: 2;
	}

	.gp-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1rem;
		border-bottom: 2px solid rgba(84, 48, 30, 0.55);
		border-radius: 0 0 50% 50% / 0 0 1rem 1rem;
	}

	.gp-bulb {
		position: absolute;
		top: 0.74rem;
		width: 0.42rem;
		height: 0.58rem;
		margin-left: -0.21rem;
		border-radius: 999px 999px 55% 55%;
		background: radial-gradient(circle at 40% 30%, #fffbe0, #ffd166 55%, #f59f2a);
		box-shadow: 0 0 0.55rem 0.16rem rgba(255, 205, 100, 0.8);
		animation: gp-bulb-glow 2.4s ease-in-out infinite;
	}

	.gp-bulb-1 {
		left: 0%;
		top: 0.7rem;
	}

	.gp-bulb-2 {
		left: 20%;
		top: 0.82rem;
		animation-delay: -0.4s;
	}

	.gp-bulb-3 {
		left: 40%;
		top: 0.94rem;
		animation-delay: -0.8s;
	}

	.gp-bulb-4 {
		left: 60%;
		top: 0.94rem;
		animation-delay: -1.2s;
	}

	.gp-bulb-5 {
		left: 80%;
		top: 0.82rem;
		animation-delay: -1.6s;
	}

	.gp-bulb-6 {
		left: 100%;
		top: 0.7rem;
		animation-delay: -2s;
	}

	.gp-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.95rem;
		height: 0.7rem;
		animation: gp-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #ffd166;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.gp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ff9f6b;
	}

	.gp-butterfly-1 {
		top: 2.55rem;
		left: 25%;
	}

	.gp-butterfly-2 {
		top: 4.1rem;
		left: 71%;
		animation-delay: -1.2s;
		animation-duration: 3.4s;
	}

	.gp-flower {
		position: absolute;
		z-index: 4;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.42rem 0 0 -0.12rem #ffffff,
			-0.42rem 0 0 -0.12rem #ffffff,
			0 0.42rem 0 -0.12rem #ffffff,
			0 -0.42rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.55);
		pointer-events: none;
	}

	.gp-flower-1 {
		left: 0.55rem;
		bottom: 0.45rem;
	}

	.gp-flower-2 {
		right: 0.6rem;
		bottom: 0.5rem;
	}

	.gp-flower-3 {
		top: 5.75rem;
		left: 12%;
		transform: scale(0.82);
	}

	.gp-flower-4 {
		top: 5.9rem;
		right: 21%;
		transform: scale(0.76);
	}

	.gp-bunny {
		top: 0.75rem;
		left: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.gp-hamper {
		position: absolute;
		top: 2.55rem;
		right: 1rem;
		width: 4.6rem;
		height: 3.9rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.5rem;
		height: 2.1rem;
		margin-left: -1.25rem;
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.gp-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.2rem;
		height: 0.8rem;
		border-radius: 0.45rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.14rem 0.22rem rgba(70, 40, 12, 0.22);
		z-index: 2;
	}

	.gp-hamper-lid {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 1.62rem;
		height: 0.7rem;
		border-radius: 0.5rem 0.5rem 0.25rem 0.25rem;
		background: linear-gradient(180deg, #d9a365, #b87c42);
		box-shadow: 0 0.1rem 0 rgba(90, 55, 20, 0.3);
		z-index: 1;
	}

	.gp-hamper-body {
		position: absolute;
		left: 0.28rem;
		right: 0.28rem;
		top: 2.1rem;
		bottom: 0;
		border-radius: 0.35rem 0.35rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.42rem, #ad7236 0.42rem 0.6rem);
		box-shadow:
			0 0.25rem 0.5rem rgba(50, 28, 10, 0.35),
			inset 0 0.15rem 0 rgba(255, 230, 190, 0.35);
	}

	.gp-hamper-buckle {
		position: absolute;
		left: 50%;
		top: 1.7rem;
		width: 0.62rem;
		height: 0.62rem;
		margin-left: -0.31rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #ffe08a, #e8a93a);
		border: 1px solid #a9742a;
		z-index: 3;
	}

	.gp-jar {
		position: absolute;
		top: 4.05rem;
		right: 5.3rem;
		width: 1.55rem;
		height: 2rem;
		z-index: 2;
		pointer-events: none;
	}

	.gp-jar-body {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.6rem;
		border-radius: 0.3rem 0.3rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #ffd980, #f0a33a 60%, #d98526);
		box-shadow:
			inset 0.18rem 0.1rem 0 rgba(255, 255, 255, 0.4),
			0 0.18rem 0.35rem rgba(50, 28, 10, 0.3);
		border: 2px solid #c88a2c;
	}

	.gp-jar-lid {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 0.08rem;
		height: 0.42rem;
		border-radius: 0.22rem 0.22rem 0.12rem 0.12rem;
		background: repeating-linear-gradient(90deg, #fff7ec 0 0.26rem, #e4574f 0.26rem 0.52rem);
		border: 1px solid #c9a98c;
		z-index: 2;
	}

	.gp-jar-label {
		position: absolute;
		left: 0.18rem;
		right: 0.18rem;
		top: 0.92rem;
		height: 0.62rem;
		border-radius: 0.16rem;
		background: #fff8ea;
		border: 1px solid #d9b07a;
		box-shadow: inset 0 0 0 1px rgba(245, 166, 35, 0.25);
		z-index: 2;
	}

	.gp-blanket {
		position: relative;
		z-index: 3;
		margin: 6.35rem 0.4rem 0;
		padding: 0.25rem 0.8rem 0.85rem;
		border-radius: 1.3rem;
		border: 2px solid rgba(255, 255, 255, 0.6);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(228, 87, 79, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fff6e4;
		box-shadow:
			0 0.35rem 0.9rem rgba(50, 28, 12, 0.28),
			inset 0 0 0 1px rgba(255, 255, 255, 0.4);
	}

	.gp-cue {
		position: relative;
		z-index: 5;
		width: 7.8rem;
		height: 7.8rem;
		margin: -4.85rem auto 0.3rem;
		cursor: grab;
		transition: transform 180ms ease;
	}

	.gp-cue.dragging {
		cursor: grabbing;
		transition: none;
		z-index: 20;
		pointer-events: none;
	}

	.gp-cue:not(.dragging):hover {
		transform: translateY(-0.14rem) rotate(-1.5deg);
	}

	.gp-plate {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid #e9cfa6;
		background: radial-gradient(circle at 50% 36%, #fffefb 0 58%, #f7e7cb 100%);
		box-shadow:
			0 0.3rem 0 #d3b07f,
			0 0.55rem 0.9rem rgba(80, 48, 16, 0.3),
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.7);
		transition: box-shadow 180ms ease;
	}

	.gp-plate-ring {
		position: absolute;
		inset: 0.45rem;
		border-radius: 50%;
		border: 2px solid rgba(245, 166, 35, 0.38);
	}

	.gp-cue-art {
		position: absolute;
		inset: 15%;
		display: grid;
		place-items: center;
	}

	.gp-cue-art :global(svg),
	.oc-cue-art :global(svg),
	.tg-cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-cue-art :global(.hunger-art),
	.oc-cue-art :global(.hunger-art),
	.tg-cue-art :global(.hunger-art) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.gp-cue.good .gp-plate {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0 1.5rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.9rem rgba(120, 70, 16, 0.3);
	}

	.gp-cue.good {
		animation: gp-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-cue.over .gp-plate {
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0.4rem 1rem rgba(120, 70, 16, 0.3);
	}

	.gp-answers,
	.oc-answers,
	.tg-answers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
		max-width: 33rem;
		margin: 0 auto;
		justify-items: center;
	}

	.gp-answer,
	.oc-answer,
	.tg-answer {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.24rem;
		width: min(100%, 9.6rem);
		aspect-ratio: 1;
		padding: 0.45rem 0.35rem;
		border-radius: 50%;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.gp-answer {
		border: 3px solid #e8d3b4;
		background: radial-gradient(circle at 50% 34%, #fffdf7 0 60%, #f6e7cd 100%);
		box-shadow:
			0 0.32rem 0 #dcc09a,
			0 0.5rem 0.85rem rgba(80, 48, 16, 0.2);
	}

	.gp-answer[data-option='hungry'] {
		border-color: #f0b24a;
		background: radial-gradient(circle at 50% 34%, #fffaf0 0 60%, #ffe8c2 100%);
	}

	.gp-answer[data-option='thirsty'] {
		border-color: #8ec9ee;
		background: radial-gradient(circle at 50% 34%, #f6fbff 0 60%, #d6ecfb 100%);
	}

	.gp-answer:not(:disabled):hover,
	.oc-answer:not(:disabled):hover,
	.tg-answer:not(:disabled):hover {
		transform: translateY(-0.22rem) scale(1.035);
	}

	.gp-answer:not(:disabled):active,
	.oc-answer:not(:disabled):active,
	.tg-answer:not(:disabled):active {
		transform: scale(0.96);
	}

	.gp-answer.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.3rem rgba(255, 200, 90, 0.55),
			0 0.45rem 0.8rem rgba(120, 70, 16, 0.22);
	}

	.gp-answer.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.25rem #e4574f,
			0 0 0 0.43rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.8rem rgba(140, 50, 40, 0.22);
		animation: gp-wobble 420ms ease-in-out 1;
	}

	.gp-answer.drag-over {
		border-color: #f5a623;
		transform: translateY(-0.3rem) scale(1.06);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.34),
			0 0 1.4rem rgba(255, 200, 90, 0.7),
			0 0.6rem 1rem rgba(120, 70, 16, 0.28);
	}

	.gp-spark {
		background: #f5a623;
		animation-name: gp-spark-fly;
	}

	.gp-spark:nth-child(2n) {
		background: #ffd166;
	}

	.gp-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes gp-sun-pulse {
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

	@keyframes gp-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.85rem);
		}
	}

	@keyframes gp-shine {
		from {
			opacity: 0.55;
			transform: scaleX(0.9);
		}
		to {
			opacity: 1;
			transform: scaleX(1.08);
		}
	}

	@keyframes gp-boat-bob {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-0.16rem) rotate(2.5deg);
		}
	}

	@keyframes gp-bulb-glow {
		0%,
		100% {
			opacity: 0.72;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.08);
		}
	}

	@keyframes gp-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.5rem) rotate(-3deg);
		}
	}

	@keyframes gp-cue-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes gp-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.2deg);
		}
	}

	@keyframes gp-spark-fly {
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

	/* ══════════════════════════════════════════════════════════════════════
   B — Orchard counter drag (oc-)
   ══════════════════════════════════════════════════════════════════════ */
	.oc-stage {
		padding: 0.3rem 0.55rem 0.75rem;
		background: linear-gradient(
			180deg,
			#6fb9ef 0%,
			#a9d8f7 22%,
			#d9f0ff 40%,
			#d3ecb0 40%,
			#b3dd8a 52%,
			#8cc064 72%,
			#74a955 100%
		);
	}

	.oc-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.oc-sun {
		position: absolute;
		top: 0.9rem;
		left: 70%;
		width: 3.6rem;
		height: 3.6rem;
		margin-left: -1.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff8c4, #ffd95e 60%, #f8b22e);
		box-shadow:
			0 0 0 0.5rem rgba(255, 224, 120, 0.32),
			0 0 2rem rgba(255, 214, 90, 0.7);
		animation: oc-sun-glow 4.5s ease-in-out infinite;
	}

	.oc-cloud {
		position: absolute;
		height: 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		box-shadow:
			1.2rem 0.3rem 0 -0.18rem #ffffff,
			-1rem 0.3rem 0 -0.24rem #ffffff;
		animation: oc-cloud-drift 13s ease-in-out infinite alternate;
	}

	.oc-cloud-1 {
		top: 0.85rem;
		left: 8%;
		width: 3.8rem;
	}

	.oc-cloud-2 {
		top: 1.75rem;
		right: 30%;
		width: 2.8rem;
		height: 0.78rem;
		animation-duration: 16s;
		animation-direction: alternate-reverse;
	}

	.oc-cloud-3 {
		top: 2.6rem;
		left: 34%;
		width: 2.4rem;
		height: 0.72rem;
		opacity: 0.82;
		animation-duration: 10s;
		animation-delay: -4s;
	}

	.oc-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.oc-hill-1 {
		top: 2.8rem;
		left: -8%;
		width: 62%;
		height: 3.7rem;
		background: linear-gradient(180deg, #c4e5a2, #a6d284);
	}

	.oc-hill-2 {
		top: 2.3rem;
		right: -10%;
		width: 68%;
		height: 4.1rem;
		background: linear-gradient(180deg, #b2dc8e, #92c570);
	}

	.oc-grass {
		position: absolute;
		top: 4.6rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, #a7d47d 0%, #86bb62 40%, #6ea451 100%);
	}

	.oc-fence {
		position: absolute;
		top: 3.7rem;
		left: 4%;
		right: 4%;
		height: 1.9rem;
		z-index: 1;
		display: flex;
		justify-content: space-between;
	}

	.oc-picket {
		flex: none;
		width: 0.5rem;
		height: 100%;
		border-radius: 0.26rem 0.26rem 0.08rem 0.08rem;
		background: linear-gradient(180deg, #fffdf8, #f2e9d8);
		border: 1px solid #e0d3bd;
		box-shadow: inset -0.1rem 0 0 rgba(180, 160, 130, 0.25);
	}

	.oc-fence-rail {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		height: 0.26rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #fffdf8, #efe5d2);
		border: 1px solid #e0d3bd;
		z-index: 2;
	}

	.oc-rail-1 {
		top: 0.46rem;
	}

	.oc-rail-2 {
		top: 1.14rem;
	}

	.oc-tree {
		position: absolute;
		z-index: 2;
		pointer-events: none;
	}

	.oc-tree-1 {
		top: 2.3rem;
		left: 1.5%;
		width: 6.4rem;
		height: 6.2rem;
	}

	.oc-tree-2 {
		top: 2rem;
		right: 1%;
		width: 5.8rem;
		height: 5.9rem;
	}

	.oc-tree-3 {
		top: 2.9rem;
		left: 21%;
		width: 4.6rem;
		height: 4.8rem;
		z-index: 1;
	}

	.oc-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 13%;
		height: 42%;
		margin-left: -6.5%;
		border-radius: 0.2rem;
		background: linear-gradient(90deg, #a87746, #7b5230);
	}

	.oc-canopy {
		position: absolute;
		top: 0;
		left: 50%;
		width: 100%;
		height: 74%;
		margin-left: -50%;
		border-radius: 50%;
		background: radial-gradient(circle at 34% 30%, #92d374, #5fae57 56%, #498f4c 100%);
		box-shadow:
			-0.34em 0.2em 0 -0.1em #66b65a,
			0.36em 0.18em 0 -0.08em #58a653,
			0 0.2em 0.24em rgba(30, 70, 25, 0.3);
		animation: oc-canopy-sway 5.5s ease-in-out infinite;
		transform-origin: 50% 92%;
	}

	.oc-tree-2 .oc-canopy {
		animation-delay: -2.2s;
	}

	.oc-apple {
		position: absolute;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff9d8d, #e4574f 60%, #b93a34);
		box-shadow: inset -0.07rem -0.07rem 0 rgba(90, 20, 15, 0.25);
		z-index: 3;
	}

	.oc-apple-1 {
		top: 22%;
		left: 26%;
	}

	.oc-apple-2 {
		top: 40%;
		left: 62%;
	}

	.oc-apple-3 {
		top: 16%;
		left: 48%;
	}

	.oc-apple-4 {
		top: 48%;
		left: 38%;
	}

	.oc-tuft {
		position: absolute;
		z-index: 2;
		width: 0.12rem;
		height: 0.85rem;
		border-radius: 999px;
		background: #4c8742;
	}

	.oc-tuft::before,
	.oc-tuft::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 0;
		width: 0.12rem;
		height: 0.7rem;
		border-radius: 999px;
		background: #5a9a4c;
		transform-origin: 50% 100%;
	}

	.oc-tuft::before {
		transform: rotate(-28deg);
	}

	.oc-tuft::after {
		transform: rotate(26deg);
		height: 0.62rem;
		background: #447a3c;
	}

	.oc-tuft-1 {
		top: 5.35rem;
		left: 13%;
	}

	.oc-tuft-2 {
		top: 5.5rem;
		right: 15%;
	}

	.oc-tuft-3 {
		top: 5.2rem;
		left: 43%;
	}

	.oc-tuft-4 {
		top: 5.45rem;
		left: 58%;
	}

	.oc-flower {
		position: absolute;
		z-index: 4;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.4rem 0 0 -0.12rem #ffffff,
			-0.4rem 0 0 -0.12rem #ffffff,
			0 0.4rem 0 -0.12rem #ffffff,
			0 -0.4rem 0 -0.12rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.55);
		pointer-events: none;
	}

	.oc-flower-1 {
		top: 5.28rem;
		left: 8%;
	}

	.oc-flower-2 {
		top: 5.42rem;
		right: 7%;
		transform: scale(0.86);
	}

	.oc-flower-3 {
		top: 5.18rem;
		left: 36%;
		transform: scale(0.78);
	}

	.oc-flower-4 {
		top: 5.5rem;
		left: 66%;
		transform: scale(0.84);
	}

	.oc-butterfly {
		position: absolute;
		z-index: 3;
		width: 0.95rem;
		height: 0.7rem;
		animation: oc-butterfly-flutter 3s ease-in-out infinite;
	}

	.oc-butterfly::before,
	.oc-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #ffd166;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.oc-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.oc-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffe0a3;
	}

	.oc-butterfly-1 {
		top: 2.75rem;
		left: 31%;
	}

	.oc-butterfly-2 {
		top: 4.4rem;
		left: 54%;
		animation-delay: -1.4s;
		animation-duration: 3.6s;
	}

	.oc-blanket {
		position: relative;
		z-index: 3;
		margin: 5.7rem 0.4rem 0;
		padding: 0.25rem 0.8rem 0.85rem;
		border-radius: 1.3rem;
		border: 2px solid rgba(255, 255, 255, 0.65);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(77, 143, 214, 0.2) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(77, 143, 214, 0.2) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#f5faff;
		box-shadow:
			0 0.35rem 0.9rem rgba(40, 60, 20, 0.26),
			inset 0 0 0 1px rgba(255, 255, 255, 0.5);
	}

	.oc-board {
		position: relative;
		z-index: 1;
		width: min(15.5rem, 78%);
		height: 3.3rem;
		margin: -2.35rem auto 0.25rem;
		padding: 0.32rem 0.7rem;
		display: flex;
		gap: 0.3rem;
		border-radius: 0.95rem;
		border: 2px solid #8f5f33;
		background: linear-gradient(180deg, #d8a468 0%, #c28b50 45%, #a9713d 100%);
		box-shadow:
			0 0.28rem 0 #7c5028,
			0 0.5rem 0.8rem rgba(50, 30, 10, 0.32),
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.45);
	}

	.oc-board-slat {
		flex: 1;
		border-radius: 0.45rem;
		border: 1px solid rgba(110, 68, 30, 0.38);
		background: linear-gradient(180deg, rgba(255, 236, 200, 0.28), rgba(120, 72, 32, 0.12));
	}

	.oc-board-leg {
		position: absolute;
		bottom: -0.62rem;
		width: 0.55rem;
		height: 0.72rem;
		border-radius: 0.14rem;
		background: linear-gradient(180deg, #8f5f33, #6f4726);
		z-index: -1;
	}

	.oc-leg-1 {
		left: 1.1rem;
	}

	.oc-leg-2 {
		right: 1.1rem;
	}

	.oc-cue {
		position: relative;
		z-index: 5;
		width: 6.8rem;
		height: 6.8rem;
		margin: -4.75rem auto 0.35rem;
		cursor: grab;
		transition: transform 180ms ease;
	}

	.oc-cue.dragging {
		cursor: grabbing;
		transition: none;
		z-index: 20;
		pointer-events: none;
	}

	.oc-cue:not(.dragging):hover {
		transform: translateY(-0.14rem) rotate(-2deg);
	}

	.oc-dish {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid #d9c7a8;
		background: radial-gradient(circle at 50% 36%, #fffefb 0 58%, #f2e6d1 100%);
		box-shadow:
			0 0.3rem 0 #c2a77f,
			0 0.55rem 0.9rem rgba(60, 40, 15, 0.32),
			inset 0 0 0 0.2rem #ffffff;
		transition: box-shadow 180ms ease;
	}

	.oc-dish-ring {
		position: absolute;
		inset: 0.44rem;
		border-radius: 50%;
		border: 2px dashed rgba(79, 159, 216, 0.36);
	}

	.oc-cue-art {
		position: absolute;
		inset: 16%;
		display: grid;
		place-items: center;
	}

	.oc-cue.good .oc-dish {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.34),
			0 0 1.5rem rgba(255, 200, 90, 0.65),
			0 0.4rem 0.9rem rgba(100, 60, 15, 0.3),
			inset 0 0 0 0.2rem #ffffff;
	}

	.oc-cue.good {
		animation: oc-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.oc-cue.over .oc-dish {
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0.4rem 1rem rgba(60, 40, 15, 0.32),
			inset 0 0 0 0.2rem #ffffff;
	}

	.oc-grip {
		position: absolute;
		left: 50%;
		bottom: -0.62rem;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: 0.12rem;
		padding: 0.14rem 0.42rem 0.14rem 0.36rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9b98e;
		box-shadow: 0 0.18rem 0.35rem rgba(60, 35, 12, 0.28);
		z-index: 6;
		pointer-events: none;
	}

	.oc-grip i {
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #b98c5a;
	}

	.oc-grip b {
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8a5f33;
		margin-left: 0.14rem;
		line-height: 1.2;
	}

	.oc-drag-tag {
		font-size: 0.6rem;
	}

	.oc-answer {
		border: 3px solid #e3edf5;
		background: radial-gradient(circle at 50% 34%, #ffffff 0 60%, #eef6fd 100%);
		box-shadow:
			0 0.32rem 0 #bfd3e2,
			0 0.5rem 0.85rem rgba(30, 60, 90, 0.2),
			inset 0 0 0 0.24rem #ffffff;
	}

	.oc-answer::before {
		content: '';
		position: absolute;
		inset: 0.52rem;
		border-radius: 50%;
		border: 2px dashed rgba(70, 100, 125, 0.22);
		pointer-events: none;
	}

	.oc-answer[data-option='hungry'] {
		border-color: #f0b24a;
		background: radial-gradient(circle at 50% 34%, #fffaf0 0 60%, #ffe9c6 100%);
	}

	.oc-answer[data-option='thirsty'] {
		border-color: #7fbfec;
		background: radial-gradient(circle at 50% 34%, #f6fbff 0 60%, #d8edfc 100%);
	}

	.oc-answer.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0 1.3rem rgba(255, 200, 90, 0.55),
			0 0.45rem 0.8rem rgba(30, 60, 90, 0.22),
			inset 0 0 0 0.24rem #ffffff;
	}

	.oc-answer.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.25rem #e4574f,
			0 0 0 0.43rem rgba(228, 87, 79, 0.28),
			0 0.45rem 0.8rem rgba(140, 50, 40, 0.22);
		animation: oc-wobble 420ms ease-in-out 1;
	}

	.oc-answer.drag-over {
		border-color: #f5a623;
		transform: translateY(-0.32rem) scale(1.07);
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.48rem rgba(245, 166, 35, 0.34),
			0 0 1.4rem rgba(255, 200, 90, 0.7),
			0 0.6rem 1rem rgba(30, 60, 90, 0.28),
			inset 0 0 0 0.24rem #ffffff;
	}

	.oc-drop {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		transform: translateX(-50%);
		padding: 0.08rem 0.42rem;
		border-radius: 999px;
		background: #fff3d6;
		border: 1px solid #f0c273;
		color: #a2611a;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
	}

	.oc-answer.drag-over .oc-drop {
		opacity: 1;
	}

	.oc-answer.drag-over .ht-icon-wrap {
		transform: translateY(-0.32rem);
	}

	.oc-answer .ht-icon-wrap {
		transition: transform 140ms ease;
	}

	.oc-spark {
		background: #f5a623;
		animation-name: oc-spark-fly;
	}

	.oc-spark:nth-child(2n) {
		background: #ffd166;
	}

	.oc-spark:nth-child(3n) {
		background: #d6f0ff;
	}

	.oc-bunny {
		top: 0.75rem;
		right: 1rem;
		width: 3.9rem;
		height: 3.9rem;
	}

	.oc-bandana {
		position: absolute;
		left: 50%;
		bottom: 0.05rem;
		width: 2.3rem;
		height: 0.52rem;
		margin-left: -1.15rem;
		border-radius: 0.3rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 25%, #fff7ec 25% 50%);
		box-shadow: 0 0.14rem 0.24rem rgba(60, 30, 10, 0.3);
		z-index: 2;
	}

	@keyframes oc-sun-glow {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.5rem rgba(255, 224, 120, 0.32),
				0 0 2rem rgba(255, 214, 90, 0.7);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 0.62rem rgba(255, 224, 120, 0.42),
				0 0 2.5rem rgba(255, 214, 90, 0.85);
		}
	}

	@keyframes oc-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes oc-canopy-sway {
		0%,
		100% {
			transform: rotate(-1.4deg);
		}
		50% {
			transform: rotate(1.6deg);
		}
	}

	@keyframes oc-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-5deg);
		}
		40% {
			transform: translate(0.36rem, -0.3rem) rotate(4deg);
		}
		72% {
			transform: translate(-0.2rem, -0.48rem) rotate(-2deg);
		}
	}

	@keyframes oc-cue-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes oc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.2deg);
		}
	}

	@keyframes oc-spark-fly {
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

	/* ══════════════════════════════════════════════════════════════════════
   C — Twilight garden story (tg-)
   ══════════════════════════════════════════════════════════════════════ */
	.tg-stage {
		padding: 0.3rem 0.55rem 0.75rem;
		background: linear-gradient(
			180deg,
			#1f1b45 0%,
			#342a6b 22%,
			#5d4a94 42%,
			#9a6fb0 58%,
			#d994b4 72%,
			#f2b59b 86%,
			#ffd0a1 100%
		);
	}

	.tg-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tg-star {
		position: absolute;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #fff7d6;
		box-shadow: 0 0 0.4rem 0.1rem rgba(255, 243, 190, 0.75);
		animation: tg-star-twinkle 2.8s ease-in-out infinite;
	}

	.tg-moon {
		position: absolute;
		top: 0.9rem;
		right: 12%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		box-shadow: inset -0.8rem 0.24rem 0 0 #fff3c9;
		transform: rotate(-18deg);
		filter: drop-shadow(0 0 0.7rem rgba(255, 240, 180, 0.55));
		animation: tg-moon-glow 4.8s ease-in-out infinite;
	}

	.tg-cloud {
		position: absolute;
		height: 0.85rem;
		border-radius: 999px;
		background: #c7b4e6;
		opacity: 0.32;
		box-shadow:
			1.1rem 0.28rem 0 -0.16rem #c7b4e6,
			-0.9rem 0.28rem 0 -0.22rem #c7b4e6;
		animation: tg-cloud-drift 15s ease-in-out infinite alternate;
	}

	.tg-cloud-1 {
		top: 3.4rem;
		left: 30%;
		width: 3.6rem;
	}

	.tg-cloud-2 {
		top: 4.5rem;
		right: 16%;
		width: 2.8rem;
		height: 0.72rem;
		animation-duration: 19s;
		animation-direction: alternate-reverse;
	}

	.tg-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.tg-hill-1 {
		top: 4.6rem;
		left: -8%;
		width: 62%;
		height: 3.8rem;
		background: linear-gradient(180deg, #41357a, #33285f);
	}

	.tg-hill-2 {
		top: 4.1rem;
		right: -10%;
		width: 68%;
		height: 4.2rem;
		background: linear-gradient(180deg, #372c6b, #2a2152);
	}

	.tg-grass {
		position: absolute;
		top: 7.6rem;
		left: 0;
		right: 0;
		bottom: 0;
		background: linear-gradient(180deg, #2f5560, #24454b 45%, #1b3439);
	}

	.tg-hedge {
		position: absolute;
		top: 6.35rem;
		left: -3%;
		right: -3%;
		height: 2.1rem;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
		background: linear-gradient(180deg, #3a6a66, #2a4f52);
		box-shadow: inset 0 0.22rem 0 rgba(160, 220, 200, 0.16);
		z-index: 1;
	}

	.tg-blossom {
		position: absolute;
		z-index: 2;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff0f6, #f7a8c4 65%, #d97aa0);
		box-shadow: 0 0 0.55rem 0.14rem rgba(255, 170, 210, 0.55);
		animation: tg-blossom-glow 3.2s ease-in-out infinite;
	}

	.tg-blossom-1 {
		top: 6.6rem;
		left: 6%;
	}

	.tg-blossom-2 {
		top: 6.95rem;
		left: 15%;
		animation-delay: -0.6s;
	}

	.tg-blossom-3 {
		top: 6.55rem;
		left: 27%;
		animation-delay: -1.2s;
	}

	.tg-blossom-4 {
		top: 6.85rem;
		right: 26%;
		animation-delay: -1.8s;
	}

	.tg-blossom-5 {
		top: 6.5rem;
		right: 8%;
		animation-delay: -2.4s;
	}

	.tg-lights {
		position: absolute;
		top: 0.45rem;
		left: 4%;
		right: 4%;
		height: 1.6rem;
		z-index: 2;
	}

	.tg-lights::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.15rem;
		border-bottom: 2px solid rgba(255, 236, 196, 0.4);
		border-radius: 0 0 50% 50% / 0 0 1.15rem 1.15rem;
	}

	.tg-bulb {
		position: absolute;
		width: 0.4rem;
		height: 0.56rem;
		margin-left: -0.2rem;
		border-radius: 999px 999px 55% 55%;
		background: currentColor;
		box-shadow: 0 0 0.6rem 0.18rem currentColor;
		animation: tg-bulb-glow 2.3s ease-in-out infinite;
	}

	.tg-bulb:nth-child(3n + 1) {
		color: #ffd66e;
	}

	.tg-bulb:nth-child(3n + 2) {
		color: #ffa3bd;
	}

	.tg-bulb:nth-child(3n) {
		color: #9fe3ff;
	}

	.tg-bulb:nth-child(1) {
		left: 0%;
		top: 0.86rem;
	}

	.tg-bulb:nth-child(2) {
		left: 12.5%;
		top: 1.02rem;
		animation-delay: -0.3s;
	}

	.tg-bulb:nth-child(3) {
		left: 25%;
		top: 1.13rem;
		animation-delay: -0.6s;
	}

	.tg-bulb:nth-child(4) {
		left: 37.5%;
		top: 1.2rem;
		animation-delay: -0.9s;
	}

	.tg-bulb:nth-child(5) {
		left: 50%;
		top: 1.22rem;
		animation-delay: -1.2s;
	}

	.tg-bulb:nth-child(6) {
		left: 62.5%;
		top: 1.2rem;
		animation-delay: -1.5s;
	}

	.tg-bulb:nth-child(7) {
		left: 75%;
		top: 1.13rem;
		animation-delay: -1.8s;
	}

	.tg-bulb:nth-child(8) {
		left: 87.5%;
		top: 1.02rem;
		animation-delay: -2.1s;
	}

	.tg-bulb:nth-child(9) {
		left: 100%;
		top: 0.86rem;
		animation-delay: -2.4s;
	}

	.tg-firefly {
		position: absolute;
		z-index: 3;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow: 0 0 0.65rem 0.22rem rgba(255, 236, 130, 0.75);
		animation: tg-firefly-drift 4.6s ease-in-out infinite;
	}

	.tg-firefly-1 {
		top: 4.1rem;
		left: 16%;
	}

	.tg-firefly-2 {
		top: 5.3rem;
		left: 32%;
		animation-delay: -0.9s;
	}

	.tg-firefly-3 {
		top: 4.6rem;
		right: 22%;
		animation-delay: -1.7s;
	}

	.tg-firefly-4 {
		top: 6rem;
		right: 9%;
		animation-delay: -2.4s;
	}

	.tg-firefly-5 {
		top: 5.9rem;
		left: 45%;
		animation-delay: -3.1s;
	}

	.tg-firefly-6 {
		top: 3.3rem;
		left: 63%;
		animation-delay: -3.8s;
	}

	.tg-flower {
		position: absolute;
		z-index: 4;
		width: 0.78rem;
		height: 0.78rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe08a 0 30%, #ffe9f4 32% 100%);
		box-shadow:
			0.4rem 0 0 -0.12rem #ffe9f4,
			-0.4rem 0 0 -0.12rem #ffe9f4,
			0 0.4rem 0 -0.12rem #ffe9f4,
			0 -0.4rem 0 -0.12rem #ffe9f4,
			0 0 0.45rem rgba(255, 200, 230, 0.6);
		pointer-events: none;
	}

	.tg-flower-1 {
		left: 0.55rem;
		bottom: 0.45rem;
	}

	.tg-flower-2 {
		right: 0.6rem;
		bottom: 0.5rem;
	}

	.tg-flower-3 {
		top: 6.8rem;
		left: 9%;
		transform: scale(0.8);
	}

	.tg-flower-4 {
		top: 6.95rem;
		right: 17%;
		transform: scale(0.76);
	}

	.tg-bunny {
		top: 0.7rem;
		left: 1rem;
		width: 4rem;
		height: 4rem;
		z-index: 5;
	}

	.tg-bunny-face {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tg-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tg-bubble {
		position: absolute;
		left: 106%;
		top: 0.25rem;
		width: max-content;
		max-width: 9.5rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.85rem;
		background: #fffdf7;
		border: 2px solid #e9dcc8;
		color: #4a342e;
		font-size: 0.74rem;
		font-weight: 800;
		line-height: 1.22;
		text-align: left;
		box-shadow: 0 0.25rem 0.6rem rgba(10, 8, 30, 0.35);
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.tg-bubble::before {
		content: '';
		position: absolute;
		left: -0.42rem;
		top: 0.56rem;
		border: 0.3rem solid transparent;
		border-right-color: #e9dcc8;
	}

	.tg-bubble.good {
		background: #eefaef;
		border-color: #6aa84f;
		color: #2d6b32;
	}

	.tg-bubble.good::before {
		border-right-color: #6aa84f;
	}

	.tg-bubble.retry {
		background: #fdeeec;
		border-color: #e4574f;
		color: #b93a34;
	}

	.tg-bubble.retry::before {
		border-right-color: #e4574f;
	}

	.tg-teapot {
		position: absolute;
		top: 4.55rem;
		right: 1.2rem;
		width: 4rem;
		height: 3rem;
		z-index: 2;
		pointer-events: none;
	}

	.tg-pot {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0;
		height: 2.35rem;
		border-radius: 0.6rem 0.6rem 1.05rem 1.05rem / 0.6rem 0.6rem 1.2rem 1.2rem;
		border: 2px solid #c97691;
		background: radial-gradient(circle at 35% 30%, #ffe6ef, #f7b9cb 55%, #e58fa9 100%);
		box-shadow:
			inset 0.3rem 0 0 rgba(255, 255, 255, 0.35),
			0 0.25rem 0.5rem rgba(10, 8, 30, 0.35);
		overflow: hidden;
	}

	.tg-pot::before {
		content: '';
		position: absolute;
		inset: 0;
		background-image: radial-gradient(
			circle,
			rgba(255, 255, 255, 0.75) 0 0.1rem,
			transparent 0.11rem
		);
		background-size: 0.6rem 0.6rem;
		opacity: 0.8;
	}

	.tg-lid {
		position: absolute;
		left: 50%;
		top: 0.28rem;
		width: 2.1rem;
		height: 0.72rem;
		margin-left: -1.05rem;
		border-radius: 999px 999px 0.25rem 0.25rem;
		background: #ffe6ef;
		border: 2px solid #c97691;
		z-index: 2;
	}

	.tg-lid::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.36rem;
		width: 0.46rem;
		height: 0.46rem;
		margin-left: -0.23rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #c97691;
	}

	.tg-spout {
		position: absolute;
		left: -0.05rem;
		top: 1rem;
		width: 1.1rem;
		height: 1.1rem;
		border-left: 0.32rem solid #e58fa9;
		border-radius: 50% 0 0 50%;
		transform: rotate(-16deg);
	}

	.tg-handle {
		position: absolute;
		right: -0.05rem;
		top: 1.05rem;
		width: 0.95rem;
		height: 1.15rem;
		border: 0.28rem solid #e58fa9;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.tg-steam {
		position: absolute;
		top: -0.55rem;
		width: 0.24rem;
		height: 0.85rem;
		border-radius: 999px;
		background: linear-gradient(180deg, transparent, rgba(255, 255, 255, 0.78));
		opacity: 0;
		animation: tg-steam-rise 2.9s ease-in-out infinite;
	}

	.tg-steam-1 {
		left: 1.4rem;
	}

	.tg-steam-2 {
		left: 2.1rem;
		animation-delay: -1.3s;
	}

	.tg-blanket {
		position: relative;
		z-index: 3;
		margin: 7rem 0.4rem 0;
		padding: 0.25rem 0.8rem 0.85rem;
		border-radius: 1.4rem;
		border: 2px solid rgba(255, 255, 255, 0.5);
		background:
			repeating-linear-gradient(
				0deg,
				rgba(167, 130, 214, 0.2) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(244, 163, 163, 0.22) 0 0.85rem,
				transparent 0.85rem 1.7rem
			),
			#fbf2f8;
		box-shadow:
			0 0.35rem 0.9rem rgba(15, 10, 40, 0.4),
			inset 0 0 0 1px rgba(255, 255, 255, 0.35);
	}

	.tg-cue {
		position: relative;
		z-index: 5;
		width: 7.8rem;
		height: 7.8rem;
		margin: -4.85rem auto 0.3rem;
		cursor: grab;
		transition: transform 180ms ease;
	}

	.tg-cue.dragging {
		cursor: grabbing;
		transition: none;
		z-index: 20;
		pointer-events: none;
	}

	.tg-cue:not(.dragging):hover {
		transform: translateY(-0.14rem) rotate(1.5deg);
	}

	.tg-dish {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid #e6bfd8;
		background: radial-gradient(circle at 50% 36%, #fffdfb 0 58%, #fbeaf4 100%);
		box-shadow:
			0 0 0 0.22rem #fff7fc,
			0 0 0 0.4rem #f0b9d6,
			0 0.35rem 0 #c78bb5,
			0 0.55rem 0.9rem rgba(15, 10, 40, 0.45);
		transition: box-shadow 180ms ease;
	}

	.tg-dish::before {
		content: '';
		position: absolute;
		inset: 0.42rem;
		border-radius: 50%;
		border: 2px dotted rgba(199, 122, 170, 0.55);
	}

	.tg-cue-art {
		position: absolute;
		inset: 16%;
		display: grid;
		place-items: center;
	}

	.tg-cue.good .tg-dish {
		box-shadow:
			0 0 0 0.24rem #ffd66e,
			0 0 0 0.46rem rgba(255, 214, 110, 0.42),
			0 0 1.5rem rgba(255, 214, 110, 0.65),
			0 0.35rem 0 #c78bb5,
			0 0.55rem 0.9rem rgba(15, 10, 40, 0.4);
	}

	.tg-cue.good {
		animation: tg-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tg-cue.over .tg-dish {
		box-shadow:
			0 0 0 0.2rem rgba(255, 214, 110, 0.6),
			0 0.4rem 1rem rgba(15, 10, 40, 0.45);
	}

	.tg-answer {
		border: 3px solid #e8c2dc;
		background: radial-gradient(circle at 50% 34%, #fffdfb 0 60%, #fbe9f4 100%);
		box-shadow:
			0 0.32rem 0 #cf9fc2,
			0 0.5rem 0.85rem rgba(15, 10, 40, 0.4);
	}

	.tg-answer[data-option='hungry'] {
		border-color: #f3bd7a;
		background: radial-gradient(circle at 50% 34%, #fffaf1 0 60%, #ffe9cf 100%);
	}

	.tg-answer[data-option='thirsty'] {
		border-color: #9cc9ef;
		background: radial-gradient(circle at 50% 34%, #f4faff 0 60%, #d9ecfb 100%);
	}

	.tg-answer.good {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.26rem #ffd66e,
			0 0 0 0.46rem rgba(255, 214, 110, 0.34),
			0 0 1.4rem rgba(255, 214, 110, 0.65),
			0 0.45rem 0.8rem rgba(15, 10, 40, 0.36);
	}

	.tg-answer.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.25rem #e4574f,
			0 0 0 0.43rem rgba(228, 87, 79, 0.3),
			0 0.45rem 0.8rem rgba(15, 10, 40, 0.36);
		animation: tg-wobble 420ms ease-in-out 1;
	}

	.tg-answer.drag-over {
		border-color: #ffd66e;
		transform: translateY(-0.3rem) scale(1.06);
		box-shadow:
			0 0 0 0.26rem #ffd66e,
			0 0 0 0.48rem rgba(255, 214, 110, 0.36),
			0 0 1.4rem rgba(255, 214, 110, 0.7),
			0 0.6rem 1rem rgba(15, 10, 40, 0.4);
	}

	.tg-spark {
		background: #ffe08a;
		animation-name: tg-spark-fly;
	}

	.tg-spark:nth-child(2n) {
		background: #ffb3c9;
	}

	.tg-spark:nth-child(3n) {
		background: #a9e6ff;
	}

	@keyframes tg-star-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.25);
		}
	}

	@keyframes tg-moon-glow {
		0%,
		100% {
			filter: drop-shadow(0 0 0.6rem rgba(255, 240, 180, 0.5));
		}
		50% {
			filter: drop-shadow(0 0 1rem rgba(255, 240, 180, 0.8));
		}
	}

	@keyframes tg-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes tg-blossom-glow {
		0%,
		100% {
			opacity: 0.7;
			transform: scale(0.94);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes tg-bulb-glow {
		0%,
		100% {
			opacity: 0.66;
			transform: scale(0.92);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes tg-firefly-drift {
		0%,
		100% {
			opacity: 0.3;
			transform: translate(0, 0) scale(0.85);
		}
		35% {
			opacity: 1;
			transform: translate(0.45rem, -0.4rem) scale(1.1);
		}
		70% {
			opacity: 0.6;
			transform: translate(-0.3rem, -0.62rem) scale(0.95);
		}
	}

	@keyframes tg-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.8);
		}
		40% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.7rem) scale(1.1);
		}
	}

	@keyframes tg-cue-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.08rem) scale(1.02);
		}
	}

	@keyframes tg-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.28rem) rotate(-3deg);
		}
		40% {
			transform: translateX(0.26rem) rotate(2.5deg);
		}
		60% {
			transform: translateX(-0.2rem) rotate(-2deg);
		}
		80% {
			transform: translateX(0.14rem) rotate(1.2deg);
		}
	}

	@keyframes tg-spark-fly {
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

	/* ── State panel ──────────────────────────────────────────────────────── */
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
		flex: none;
	}

	.proto-state dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		word-break: break-word;
		min-width: 0;
	}

	.proto-reset {
		width: 100%;
		margin-top: 0.7rem;
	}

	/* ── Shared art tray ──────────────────────────────────────────────────── */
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

	.cue-art :global(.hunger-art) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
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

	/* ── Dev switcher ─────────────────────────────────────────────────────── */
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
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
			padding: 0.9rem 0.9rem 0.85rem;
		}

		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.5rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.85rem 0.7rem 0.7rem;
			border-radius: 1.15rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.78rem;
		}

		.ht-ask {
			gap: 0.5rem;
			padding: 0.42rem 0.55rem;
			border-radius: 1rem;
		}

		.ht-ask-icon {
			padding: 0.24rem 0.32rem;
			gap: 0.2rem;
		}

		.ht-ask-icon .ht-icon-food {
			width: 1rem;
			height: 0.7rem;
		}

		.ht-ask-icon .ht-icon-drink {
			width: 0.66rem;
			height: 0.66rem;
		}

		.ht-ask-or {
			font-size: 0.5rem;
		}

		.ht-prompt {
			font-size: 1.24rem;
		}

		.ht-hint {
			font-size: 0.74rem;
		}

		.ht-helper {
			font-size: 0.8rem;
			padding: 0.32rem 0.55rem;
		}

		.ht-stage {
			border-radius: 1.15rem;
		}

		.ht-option .ht-icon-wrap {
			width: 1.8rem;
			height: 1.8rem;
		}

		.ht-option[data-option='hungry'] .ht-icon-food {
			width: 1.2rem;
			height: 0.84rem;
		}

		.ht-option[data-option='thirsty'] .ht-icon-drink {
			width: 0.82rem;
			height: 0.82rem;
		}

		.ht-word {
			font-size: 1rem;
		}

		.ht-win-cue {
			width: 3.6rem;
			height: 3.6rem;
		}

		.ht-done h2 {
			font-size: 1.35rem;
		}

		/* A mobile */
		.gp-stage {
			padding: 0.25rem 0.35rem 0.65rem;
		}

		.gp-sun {
			top: 0.7rem;
			left: 26%;
			width: 2.9rem;
			height: 2.9rem;
			margin-left: -1.45rem;
		}

		.gp-glow {
			left: 6%;
			right: 40%;
			height: 6rem;
		}

		.gp-cloud-1 {
			top: 0.75rem;
			left: 22%;
			width: 2.6rem;
			height: 0.78rem;
		}

		.gp-cloud-2 {
			top: 0.45rem;
			right: 20%;
			width: 2.2rem;
			height: 0.66rem;
		}

		.gp-cloud-3 {
			display: none;
		}

		.gp-hill-1 {
			top: 2.3rem;
			height: 2.6rem;
		}

		.gp-hill-2 {
			top: 2rem;
			height: 2.9rem;
		}

		.gp-lake {
			top: 3.5rem;
			height: 1.75rem;
		}

		.gp-lake-shine {
			left: 30%;
			right: 30%;
			height: 1.35rem;
		}

		.gp-boat {
			top: 3.32rem;
			left: 60%;
			width: 2.5rem;
			height: 1.85rem;
		}

		.gp-boat-hull {
			width: 2.15rem;
			height: 0.52rem;
		}

		.gp-boat-mast {
			height: 1.3rem;
		}

		.gp-sail-main {
			border-width: 0 0 1.1rem 0.92rem;
		}

		.gp-sail-jib {
			border-width: 0 0.72rem 0.84rem 0;
		}

		.gp-pad {
			width: 0.85rem;
			height: 0.36rem;
		}

		.gp-pad-1 {
			top: 4.62rem;
			left: 9%;
		}

		.gp-pad-2 {
			top: 4.82rem;
			left: 35%;
			width: 0.66rem;
		}

		.gp-pad-3 {
			top: 4.58rem;
			right: 23%;
		}

		.gp-reed {
			top: 2.95rem;
			height: 1.95rem;
		}

		.gp-reed b {
			height: 0.78rem;
			width: 0.36rem;
			margin-left: -0.18rem;
		}

		.gp-reed-2,
		.gp-reed-3,
		.gp-reed-5 {
			top: 3.1rem;
		}

		.gp-bank {
			top: 5.1rem;
		}

		.gp-lights {
			top: 0.15rem;
			left: 4%;
			right: 4%;
		}

		.gp-bulb {
			width: 0.34rem;
			height: 0.46rem;
			margin-left: -0.17rem;
			box-shadow: 0 0 0.4rem 0.1rem rgba(255, 205, 100, 0.8);
		}

		.gp-butterfly-1 {
			top: 2.05rem;
			left: 31%;
		}

		.gp-butterfly-2 {
			top: 3.25rem;
			left: 69%;
		}

		.gp-butterfly {
			width: 0.8rem;
			height: 0.6rem;
		}

		.gp-flower-3 {
			top: 4.42rem;
			left: 8%;
		}

		.gp-flower-4 {
			top: 4.55rem;
			right: 22%;
		}

		.gp-bunny {
			top: 0.5rem;
			left: 0.5rem;
			width: 3.05rem;
			height: 3.05rem;
		}

		.gp-hamper {
			top: 1.45rem;
			right: 0.45rem;
			width: 3.3rem;
			height: 2.85rem;
		}

		.gp-hamper-handle {
			width: 1.85rem;
			height: 1.55rem;
			margin-left: -0.925rem;
			border-width: 0.26rem;
		}

		.gp-hamper-cloth {
			top: 0.85rem;
			height: 0.58rem;
			border-radius: 0.34rem;
		}

		.gp-hamper-lid {
			top: 1.16rem;
			height: 0.52rem;
		}

		.gp-hamper-body {
			top: 1.5rem;
			border-radius: 0.28rem 0.28rem 0.6rem 0.6rem;
			background: repeating-linear-gradient(0deg, #cf9552 0 0.3rem, #ad7236 0.3rem 0.44rem);
		}

		.gp-hamper-buckle {
			top: 1.22rem;
			width: 0.46rem;
			height: 0.46rem;
			margin-left: -0.23rem;
		}

		.gp-jar {
			top: 2.6rem;
			right: 4.05rem;
			width: 1.1rem;
			height: 1.45rem;
		}

		.gp-jar-body {
			height: 1.16rem;
			border-width: 1.5px;
		}

		.gp-jar-lid {
			height: 0.3rem;
			left: 0.12rem;
			right: 0.12rem;
			top: 0.05rem;
		}

		.gp-jar-label {
			top: 0.66rem;
			height: 0.46rem;
			left: 0.12rem;
			right: 0.12rem;
		}

		.gp-blanket {
			margin: 5.1rem 0.05rem 0;
			padding: 0.22rem 0.3rem 0.55rem;
			border-radius: 1.05rem;
		}

		.gp-cue {
			width: 6.1rem;
			height: 6.1rem;
			margin: -3.85rem auto 0.25rem;
		}

		.gp-answers {
			gap: 0.4rem;
		}

		.gp-answer {
			width: min(100%, 8.5rem);
			gap: 0.18rem;
		}

		.gp-flower-1 {
			left: 0.15rem;
			bottom: 0.2rem;
		}

		.gp-flower-2 {
			right: 0.2rem;
			bottom: 0.25rem;
		}

		.gp-flower,
		.oc-flower,
		.tg-flower {
			width: 0.62rem;
			height: 0.62rem;
			box-shadow:
				0.32rem 0 0 -0.1rem #ffffff,
				-0.32rem 0 0 -0.1rem #ffffff,
				0 0.32rem 0 -0.1rem #ffffff,
				0 -0.32rem 0 -0.1rem #ffffff;
		}

		/* B mobile */
		.oc-stage {
			padding: 0.25rem 0.35rem 0.65rem;
		}

		.oc-sun {
			top: 0.5rem;
			left: 71%;
			width: 2.4rem;
			height: 2.4rem;
			margin-left: -1.2rem;
		}

		.oc-cloud-1 {
			top: 0.65rem;
			left: 7%;
			width: 2.5rem;
			height: 0.72rem;
		}

		.oc-cloud-2 {
			top: 1.45rem;
			right: 22%;
			width: 2rem;
			height: 0.6rem;
		}

		.oc-cloud-3 {
			display: none;
		}

		.oc-hill-1 {
			top: 2.2rem;
			height: 2.8rem;
		}

		.oc-hill-2 {
			top: 1.9rem;
			height: 3.1rem;
		}

		.oc-grass {
			top: 3.5rem;
		}

		.oc-fence {
			top: 2.85rem;
			left: 3%;
			right: 3%;
			height: 1.7rem;
		}

		.oc-picket {
			width: 0.38rem;
			border-radius: 0.2rem 0.2rem 0.06rem 0.06rem;
		}

		.oc-rail-1 {
			top: 0.42rem;
			height: 0.2rem;
		}

		.oc-rail-2 {
			top: 1.02rem;
			height: 0.2rem;
		}

		.oc-tree-1 {
			top: 1.75rem;
			left: -1%;
			width: 4.2rem;
			height: 4.5rem;
		}

		.oc-tree-2 {
			top: 1.6rem;
			right: -1%;
			width: 3.9rem;
			height: 4.3rem;
		}

		.oc-tree-3 {
			top: 2.35rem;
			left: 19%;
			width: 3.1rem;
			height: 3.5rem;
		}

		.oc-apple {
			width: 0.4rem;
			height: 0.4rem;
		}

		.oc-tuft-1 {
			top: 4.3rem;
			left: 11%;
		}

		.oc-tuft-2 {
			top: 4.42rem;
			right: 13%;
		}

		.oc-tuft-3 {
			top: 4.22rem;
			left: 42%;
		}

		.oc-tuft-4 {
			top: 4.4rem;
			left: 59%;
		}

		.oc-flower-1 {
			top: 4.26rem;
			left: 6%;
		}

		.oc-flower-2 {
			top: 4.38rem;
			right: 5%;
		}

		.oc-flower-3 {
			top: 4.18rem;
			left: 34%;
		}

		.oc-flower-4 {
			top: 4.44rem;
			left: 67%;
		}

		.oc-butterfly-1 {
			top: 2.25rem;
			left: 34%;
		}

		.oc-butterfly-2 {
			top: 3.5rem;
			left: 57%;
		}

		.oc-butterfly {
			width: 0.8rem;
			height: 0.6rem;
		}

		.oc-bunny {
			top: 0.45rem;
			right: 0.5rem;
			width: 3.05rem;
			height: 3.05rem;
		}

		.oc-bandana {
			width: 1.8rem;
			height: 0.42rem;
			margin-left: -0.9rem;
		}

		.oc-blanket {
			margin: 4.85rem 0.05rem 0;
			padding: 0.22rem 0.3rem 0.55rem;
			border-radius: 1.05rem;
		}

		.oc-board {
			width: min(13rem, 84%);
			height: 2.7rem;
			margin-top: -1.95rem;
			padding: 0.26rem 0.5rem;
			border-radius: 0.8rem;
		}

		.oc-board-leg {
			height: 0.55rem;
			bottom: -0.48rem;
			width: 0.45rem;
		}

		.oc-cue {
			width: 5.9rem;
			height: 5.9rem;
			margin: -4.05rem auto 0.3rem;
		}

		.oc-grip {
			bottom: -0.55rem;
			padding: 0.1rem 0.36rem 0.1rem 0.3rem;
		}

		.oc-grip b {
			font-size: 0.54rem;
		}

		.oc-answers {
			gap: 0.4rem;
		}

		.oc-answer {
			width: min(100%, 8.5rem);
			gap: 0.18rem;
		}

		.oc-drop {
			font-size: 0.52rem;
			bottom: 0.32rem;
			padding: 0.05rem 0.34rem;
		}

		/* C mobile */
		.tg-stage {
			padding: 0.25rem 0.35rem 0.65rem;
		}

		.tg-moon {
			top: 0.65rem;
			right: 11%;
			width: 2.5rem;
			height: 2.5rem;
			box-shadow: inset -0.7rem 0.2rem 0 0 #fff3c9;
		}

		.tg-cloud-1 {
			top: 2.6rem;
			left: 34%;
			width: 2.6rem;
			height: 0.68rem;
		}

		.tg-cloud-2 {
			display: none;
		}

		.tg-hill-1 {
			top: 3.6rem;
			height: 2.8rem;
		}

		.tg-hill-2 {
			top: 3.2rem;
			height: 3.1rem;
		}

		.tg-grass {
			top: 5.95rem;
		}

		.tg-hedge {
			top: 5rem;
			height: 1.8rem;
		}

		.tg-blossom {
			width: 0.5rem;
			height: 0.5rem;
		}

		.tg-blossom-1 {
			top: 5.2rem;
			left: 5%;
		}

		.tg-blossom-2 {
			top: 5.45rem;
			left: 16%;
		}

		.tg-blossom-3 {
			top: 5.12rem;
			left: 29%;
		}

		.tg-blossom-4 {
			top: 5.4rem;
			right: 25%;
		}

		.tg-blossom-5 {
			top: 5.1rem;
			right: 7%;
		}

		.tg-lights {
			top: 0.2rem;
			left: 4%;
			right: 4%;
			height: 1.45rem;
		}

		.tg-lights::before {
			height: 0.95rem;
		}

		.tg-bulb {
			width: 0.32rem;
			height: 0.44rem;
			margin-left: -0.16rem;
			box-shadow: 0 0 0.45rem 0.12rem currentColor;
		}

		.tg-bulb:nth-child(1) {
			top: 0.62rem;
		}

		.tg-bulb:nth-child(2) {
			top: 0.75rem;
		}

		.tg-bulb:nth-child(3) {
			top: 0.84rem;
		}

		.tg-bulb:nth-child(4) {
			top: 0.9rem;
		}

		.tg-bulb:nth-child(5) {
			top: 0.92rem;
		}

		.tg-bulb:nth-child(6) {
			top: 0.9rem;
		}

		.tg-bulb:nth-child(7) {
			top: 0.84rem;
		}

		.tg-bulb:nth-child(8) {
			top: 0.75rem;
		}

		.tg-bulb:nth-child(9) {
			top: 0.62rem;
		}

		.tg-firefly {
			width: 0.24rem;
			height: 0.24rem;
		}

		.tg-firefly-1 {
			top: 3.2rem;
			left: 15%;
		}

		.tg-firefly-2 {
			top: 4.05rem;
			left: 30%;
		}

		.tg-firefly-3 {
			top: 3.5rem;
			right: 24%;
		}

		.tg-firefly-4 {
			top: 4.5rem;
			right: 8%;
		}

		.tg-firefly-5 {
			top: 4.45rem;
			left: 46%;
		}

		.tg-firefly-6 {
			top: 2.7rem;
			left: 62%;
		}

		.tg-flower-3 {
			top: 5.35rem;
			left: 8%;
		}

		.tg-flower-4 {
			top: 5.5rem;
			right: 18%;
		}

		.tg-bunny {
			top: 0.55rem;
			left: 0.55rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.tg-bubble {
			left: 108%;
			top: 0.2rem;
			max-width: 8.2rem;
			padding: 0.24rem 0.42rem;
			font-size: 0.64rem;
			border-radius: 0.7rem;
		}

		.tg-bubble::before {
			top: 0.46rem;
		}

		.tg-teapot {
			top: 3.5rem;
			right: 0.5rem;
			width: 3rem;
			height: 2.35rem;
		}

		.tg-pot {
			left: 0.38rem;
			right: 0.38rem;
			height: 1.85rem;
		}

		.tg-lid {
			top: 0.22rem;
			width: 1.62rem;
			margin-left: -0.81rem;
			height: 0.58rem;
		}

		.tg-spout {
			top: 0.78rem;
			width: 0.85rem;
			height: 0.85rem;
			border-left-width: 0.26rem;
		}

		.tg-handle {
			top: 0.84rem;
			width: 0.74rem;
			height: 0.9rem;
			border-width: 0.24rem;
		}

		.tg-steam {
			top: -0.48rem;
			height: 0.66rem;
		}

		.tg-steam-1 {
			left: 1.05rem;
		}

		.tg-steam-2 {
			left: 1.6rem;
		}

		.tg-blanket {
			margin: 6.15rem 0.05rem 0;
			padding: 0.22rem 0.3rem 0.55rem;
			border-radius: 1.05rem;
		}

		.tg-cue {
			width: 6.1rem;
			height: 6.1rem;
			margin: -3.85rem auto 0.25rem;
		}

		.tg-answers {
			gap: 0.4rem;
		}

		.tg-answer {
			width: min(100%, 8.5rem);
			gap: 0.18rem;
		}

		.tg-flower-1 {
			left: 0.15rem;
			bottom: 0.2rem;
		}

		.tg-flower-2 {
			right: 0.2rem;
			bottom: 0.25rem;
		}

		/* Tray + switcher mobile */
		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.45rem;
		}

		.proto-tray {
			padding: 0.85rem 0.75rem;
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

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.ht-pips .pip,
		.ht-bunny,
		.ht-bunny.hop,
		.ht-cue,
		.ht-cue.good,
		.gp-sun,
		.gp-cloud,
		.gp-lake-shine,
		.gp-boat,
		.gp-bulb,
		.gp-butterfly,
		.gp-answer.wrong,
		.oc-sun,
		.oc-cloud,
		.oc-canopy,
		.oc-butterfly,
		.oc-answer.wrong,
		.tg-star,
		.tg-moon,
		.tg-cloud,
		.tg-blossom,
		.tg-bulb,
		.tg-firefly,
		.tg-steam,
		.tg-answer.wrong,
		.ht-spark,
		.ht-burst,
		.ht-win-art,
		.ht-win-cue :global(svg),
		.cue-art :global(svg) {
			animation: none !important;
		}

		.ht-burst {
			display: none !important;
		}

		.ht-bunny.hop,
		.ht-cue.good,
		.gp-answer.wrong,
		.oc-answer.wrong,
		.tg-answer.wrong {
			transform: none !important;
		}

		.gp-cue.dragging,
		.oc-cue.dragging,
		.tg-cue.dragging {
			transition: none !important;
		}
	}
</style>
