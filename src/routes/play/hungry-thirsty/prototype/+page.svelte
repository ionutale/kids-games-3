<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Hungry or thirsty redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared HungryThirstyArt
	 * (6 existing cue arts), FruitArt (apple + watermelon win card), BunnyFace
	 * (face.happy) and Confetti:
	 *   A Picnic plate (pp-) — gingham picnic blanket, cue on a plate, two answer plates.
	 *   B Café counter drag (cc-) — café counter, drag the cue into the snack or drink crate.
	 *   C Meal dial (dl-) — breakfast table, cue inside a round two-half dial.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_CUES,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		cueArtLabel,
		isPrototypeKey,
		mechanicConfig,
		type HungryThirstyDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/hungry-thirsty-prototype.js';
	import { CUE_ANSWER, type HungryThirstyId } from '#lib/hungry-thirsty.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import HungryThirstyArt from '#lib/components/HungryThirstyArt.svelte';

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
	const BUNTING = Array.from({ length: 7 }, (_, i) => i);
	const SCALLOPS = Array.from({ length: 8 }, (_, i) => i);

	let iteration = $state<PrototypeMechanicKey>('A');
	let hydrated = $state(false);
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/hungry-thirsty', { locale }));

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

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<HungryThirstyId | null>(null);
	let wrongPick = $state<HungryThirstyId | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');

	function labelFor(value: HungryThirstyId): string {
		return value === 'hungry' ? m.hunger_hungry() : m.hunger_thirsty();
	}

	const promptText = $derived(m.hunger_prompt());
	const hintText = $derived(m.hunger_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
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
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongPick = null;
		misses = 0;
		resetDrag();
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(value: HungryThirstyId): void {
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

	// ── B drag state ────────────────────────────────────────────────────────
	let dragging = $state(false);
	let dragX = $state(0);
	let dragY = $state(0);
	let hoverZone = $state<HungryThirstyId | null>(null);
	let dragPointer: number | null = null;
	let dragStartX = 0;
	let dragStartY = 0;

	function zoneAt(x: number, y: number): HungryThirstyId | null {
		if (typeof document === 'undefined') return null;
		for (const option of current.options) {
			const el = document.querySelector<HTMLElement>(`.cc-zone[data-option="${option}"]`);
			if (!el) continue;
			const rect = el.getBoundingClientRect();
			if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return option;
		}
		return null;
	}

	function resetDrag(): void {
		dragging = false;
		dragX = 0;
		dragY = 0;
		hoverZone = null;
		dragPointer = null;
		dragStartX = 0;
		dragStartY = 0;
	}

	function onCueDown(event: PointerEvent): void {
		if (!alive || done || feedback !== null || dragging) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragging = true;
		dragPointer = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragX = 0;
		dragY = 0;
		hoverZone = null;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Synthetic or already-released pointers cannot be captured.
		}
	}

	function onCueMove(event: PointerEvent): void {
		if (!dragging || event.pointerId !== dragPointer) return;
		dragX = event.clientX - dragStartX;
		dragY = event.clientY - dragStartY;
		hoverZone =
			Math.abs(dragX) > 6 || Math.abs(dragY) > 6 ? zoneAt(event.clientX, event.clientY) : null;
	}

	function onCueUp(event: PointerEvent): void {
		if (!dragging || event.pointerId !== dragPointer) return;
		const dropped = zoneAt(event.clientX, event.clientY);
		try {
			(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
		} catch {
			// Ignore pointers that were never captured.
		}
		resetDrag();
		if (dropped) answer(dropped);
	}

	function onCueCancel(event: PointerEvent): void {
		if (!dragging || event.pointerId !== dragPointer) return;
		resetDrag();
	}

	function cueStyle(): string {
		if (!dragging) return '';
		return `transform: translate(${dragX}px, ${dragY}px) scale(1.06) rotate(-2deg);`;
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
			// History can be unavailable in sandboxed frames; the switcher still works.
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
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: HungryThirstyDemoBoard): string {
		return `Board ${b.id} Level ${b.level} / ${b.cue} / answer ${b.answer} / options ${b.options.join(' / ')}`;
	}

	function optionNote(option: HungryThirstyId): string {
		return option === 'hungry' ? 'food' : 'drink';
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : promptText,
		answer: done ? '—' : `${current.cue} → ${current.answer}`,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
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

{#snippet sparks()}
	<span class="ht-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="ht-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet icon(option: HungryThirstyId)}
	<span class="ht-icon-wrap" aria-hidden="true">
		<span
			class="ht-icon"
			class:ht-icon-food={option === 'hungry'}
			class:ht-icon-drink={option === 'thirsty'}
		></span>
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done ht-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="ht-win-art" aria-hidden="true">
			<span class="ht-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="ht-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="ht-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Hungry or thirsty redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell" data-ready={hydrated ? 'true' : 'false'}>
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Hungry or thirsty — mechanics</h1>
		<p>
			Learning goal: <strong>{m.hunger_desc()}</strong> Existing shape: the shared
			<code>HungryThirstyArt</code> cue on a stage with the localized prompt
			<code>hunger_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), hint <code>hunger_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>) and two answer buttons
			<code>hunger_hungry</code> / <code>hunger_thirsty</code> (“{m.hunger_hungry()}” / “{m.hunger_thirsty()}”).
			<code>CUE_ANSWER</code>
			maps food cues (apple, bread, cookie) to hungry and drinks (water, juice, milk) to thirsty;
			<code>HUNGRY_THIRSTY_LEVELS</code> widens the cue set across 10 levels and
			<code>pickRounds</code>
			deals <code>HUNGRY_THIRSTY_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds with shuffled options.
			This round prototypes three genuinely different mechanics over the same four demo boards
			mirroring the level ladder (levels 1, 4, 7, 10), each derived from <code>pickRounds</code>
			with a seeded shuffle and validated against <code>CUE_ANSWER</code> /
			<code>HUNGRY_THIRSTY_LEVELS</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Picnic plate</strong>
			— a sunny gingham picnic blanket with sky, sun, clouds, hills, grass, a hamper, flowers, butterflies
			and the shared Bunny as guest; the cue sits on a plate in the middle and two answer plates sit in
			front of it. Tap the snack plate ({m.hunger_hungry()}) or the drink plate ({m.hunger_thirsty()}):
			the chosen plate lights up, 6 sparks fly and Bunny hops.
			<strong>B Café counter drag</strong>
			— Bunny's café with a striped awning, bunting, a hanging sign, a wooden counter and two crates.
			Drag the cue from the counter into the snack crate ({m.hunger_hungry()}) or the drink crate ({m.hunger_thirsty()});
			the hovered crate lifts, the matching crate glows on drop, 6 sparks fly and Bunny hops.
			<strong>C Meal dial</strong>
			— a cozy breakfast table with a sunny window, curtains, a shelf and warm steam; the cue sits in
			the middle of a round dial split into a hungry half and a thirsty half. Tap the half that matches
			({m.hunger_hungry()} or {m.hunger_thirsty()}): the half glows, 6 sparks fly and Bunny hops.
			Every right answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks and a 1040 ms honey-pip hold (the hold pip waits empty, fills after 140 ms
			and the board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral wobble and a 900 ms lock (no fail
			state, misses counted). The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped
			under reduced motion), realistic apple + watermelon in a dashed frame, 3 stars and Play again
			(<code>replay</code>). Shared art only: <code>HungryThirstyArt</code> (the 6 existing cue
			arts), <code>FruitArt</code> (apple + watermelon), <code>BunnyFace</code> (<code>
				face.happy
			</code>) and <code>Confetti</code> — existing shared components and art keys, no new art keys or
			messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Hungry or thirsty mechanics">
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
				<h2 class="proto-title">{m.hunger_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips ht-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip ht-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="ht-prompt">{promptText}</p>
				<p class="ht-hint">{hintText}</p>
				<p class="ht-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Picnic plate ─────────────────────────────────────── -->
				<div
					class="ht-stage pp-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-cue={current.cue}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="pp-scene" aria-hidden="true">
							<span class="pp-sun"></span>
							<span class="pp-cloud pp-cloud-1"></span>
							<span class="pp-cloud pp-cloud-2"></span>
							<span class="pp-hill pp-hill-1"></span>
							<span class="pp-hill pp-hill-2"></span>
							<span class="pp-grass"></span>
							<span class="pp-butterfly pp-butterfly-1"></span>
							<span class="pp-butterfly pp-butterfly-2"></span>
							<span class="pp-flower pp-flower-1"></span>
							<span class="pp-flower pp-flower-2"></span>
							<span class="pp-flower pp-flower-3"></span>
						</div>
						<div class="ht-bunny pp-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="pp-hamper" aria-hidden="true">
							<span class="pp-hamper-handle"></span>
							<span class="pp-hamper-cloth"></span>
							<span class="pp-hamper-body"></span>
						</div>
						<div class="pp-blanket">
							<div class="ht-cue pp-cue" class:good={correct} aria-hidden="true">
								<span class="pp-plate ht-cue-surface">
									<span class="pp-cue-art"><HungryThirstyArt cue={current.cue} /></span>
								</span>
							</div>
							<div class="pp-answers" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const bad = wrongActive && wrongPick === option}
									<button
										type="button"
										class="ht-option pp-answer"
										class:good={chosen}
										class:wrong={bad}
										data-option={option}
										data-index={index}
										data-note={optionNote(option)}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										{@render icon(option)}
										<span class="pp-answer-word">{labelFor(option)}</span>
										{#if chosen}{@render sparks()}{/if}
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Café counter drag ────────────────────────────────── -->
				<div
					class="ht-stage cc-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-cue={current.cue}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cc-awning" aria-hidden="true">
							<span class="cc-awning-top"></span>
							<span class="cc-scallops">
								{#each SCALLOPS as scallop (scallop)}
									<i></i>
								{/each}
							</span>
						</div>
						<div class="cc-bunting" aria-hidden="true">
							{#each BUNTING as flag (flag)}
								<i></i>
							{/each}
						</div>
						<span class="cc-post cc-post-l" aria-hidden="true"></span>
						<span class="cc-post cc-post-r" aria-hidden="true"></span>
						<div class="cc-sign" aria-hidden="true">
							<span class="cc-sign-string"></span>
							<span class="cc-sign-board">
								<span class="cc-sign-cup"></span>
								<span class="cc-sign-text">Café</span>
							</span>
						</div>
						<div class="ht-bunny cc-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="cc-shelf" aria-hidden="true"></div>
						<div class="cc-cup" aria-hidden="true"><span class="cc-cup-handle"></span></div>
						<div class="cc-steam cc-steam-1" aria-hidden="true"></div>
						<div class="cc-steam cc-steam-2" aria-hidden="true"></div>
						<div class="cc-counter">
							<div class="cc-row" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const bad = wrongActive && wrongPick === option}
									<button
										type="button"
										class="ht-option cc-zone"
										class:good={chosen}
										class:wrong={bad}
										class:hover={dragging && hoverZone === option}
										data-option={option}
										data-index={index}
										data-note={optionNote(option)}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="cc-zone-cloth">
											{@render icon(option)}
											<span class="cc-zone-word">{labelFor(option)}</span>
										</span>
										{#if chosen}{@render sparks()}{/if}
									</button>
								{/each}
								<button
									type="button"
									class="ht-cue cc-cue"
									class:dragging
									class:good={correct}
									class:hovered={dragging && hoverZone !== null}
									data-cue-drag={current.cue}
									aria-label={`Drag ${current.cue} into ${labelFor(current.options[0])} or ${labelFor(current.options[1])}`}
									style={cueStyle()}
									onpointerdown={onCueDown}
									onpointermove={onCueMove}
									onpointerup={onCueUp}
									onpointercancel={onCueCancel}
								>
									<span class="cc-tray ht-cue-surface">
										<span class="cc-cue-art"><HungryThirstyArt cue={current.cue} /></span>
									</span>
									<span class="cc-drag-tag" aria-hidden="true"><i>←</i> Drag <i>→</i></span>
								</button>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Meal dial ────────────────────────────────────────── -->
				<div
					class="ht-stage dl-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-cue={current.cue}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-options={current.options.join(',')}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dl-scene" aria-hidden="true">
							<div class="dl-window">
								<span class="dl-sky"></span>
								<span class="dl-sun"></span>
								<span class="dl-cloud dl-cloud-1"></span>
								<span class="dl-cloud dl-cloud-2"></span>
								<span class="dl-mullion dl-mullion-v"></span>
								<span class="dl-mullion dl-mullion-h"></span>
							</div>
							<span class="dl-sill"></span>
							<span class="dl-curtain dl-curtain-1"></span>
							<span class="dl-curtain dl-curtain-2"></span>
							<div class="dl-shelf">
								<span class="dl-jar dl-jar-1"></span>
								<span class="dl-jar dl-jar-2"></span>
								<span class="dl-mug"><span class="dl-mug-handle"></span></span>
							</div>
							<span class="dl-steam dl-steam-1"></span>
							<span class="dl-steam dl-steam-2"></span>
						</div>
						<div class="ht-bunny dl-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="dl-table">
							<div class="dl-dial" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									{@const chosen = correct && picked === option}
									{@const bad = wrongActive && wrongPick === option}
									<button
										type="button"
										class="ht-option dl-half"
										class:good={chosen}
										class:wrong={bad}
										class:dl-half-left={index === 0}
										class:dl-half-right={index === 1}
										data-option={option}
										data-index={index}
										data-note={optionNote(option)}
										aria-label={labelFor(option)}
										disabled={feedback !== null}
										onclick={() => answer(option)}
									>
										<span class="dl-half-inner">
											{@render icon(option)}
											<span class="dl-half-word">{labelFor(option)}</span>
										</span>
										{#if chosen}{@render sparks()}{/if}
									</button>
								{/each}
								<div class="ht-cue dl-core" class:good={correct} aria-hidden="true">
									<span class="dl-plate ht-cue-surface">
										<span class="dl-cue-art"><HungryThirstyArt cue={current.cue} /></span>
									</span>
								</div>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback ht-feedback"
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
					<dt>Answer</dt>
					<dd data-state="answer">{statePanel.answer}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Hungry or thirsty">
		<h2>
			Shared art reused
			<small>
				6 existing <code>HungryThirstyArt</code> cues fill the tray and every scene (apple is the
				shared
				<code>kind.apple</code> sticker; bread, cookie, water, juice and milk are the existing
				inline cues); <code>FruitArt</code> apple + watermelon sit on the win card, and the shared
				<code>BunnyFace</code>
				(<code>face.happy</code>) is guest, barista and breakfast friend — no new art keys or
				messages in this mechanics round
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

	/* ── Shared Hungry or thirsty mechanics (ht-) ──────────────────────────── */
	.ht-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.ht-pips .pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.ht-pips .pip.full {
		transform: scale(1.12);
	}

	.ht-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.55rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.ht-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.ht-helper {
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
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.ht-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.ht-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.ht-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.ht-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.ht-feedback {
		margin-bottom: 0.1rem;
	}

	.ht-icon-wrap {
		display: grid;
		place-items: center;
		width: 2.05rem;
		height: 2.05rem;
		border-radius: 999px;
		flex: none;
	}

	.ht-option[data-option='hungry'] .ht-icon-wrap {
		background: #ffe9c2;
		box-shadow: inset 0 0 0 2px #f3c274;
	}

	.ht-option[data-option='thirsty'] .ht-icon-wrap {
		background: #dff0fc;
		box-shadow: inset 0 0 0 2px #9dcdee;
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
		width: 1rem;
		height: 1rem;
		border-radius: 0 50% 50% 50%;
		transform: rotate(45deg);
		background: linear-gradient(135deg, #9fd6f5, #4d9fd8 70%);
		box-shadow: inset 0.16rem 0.16rem 0 rgba(255, 255, 255, 0.55);
	}

	.ht-option {
		-webkit-tap-highlight-color: transparent;
	}

	.ht-option:disabled {
		cursor: default;
	}

	.ht-option.good {
		z-index: 6;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.ht-option.wrong {
		z-index: 6;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: ht-wobble 420ms ease-in-out 1;
	}

	.ht-cue {
		position: relative;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease;
	}

	.ht-cue.good {
		animation: ht-cue-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ht-cue-surface {
		transition: box-shadow 180ms ease;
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
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: ht-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.ht-spark:nth-child(2n) {
		background: #ffd166;
	}

	.ht-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes ht-cue-hop {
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
			transform: translateY(-0.16rem) scale(1.03);
		}
	}

	@keyframes ht-wobble {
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

	@keyframes ht-spark-fly {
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

	/* ── Shared bunny wrappers ─────────────────────────────────────────────── */
	.ht-bunny {
		position: absolute;
		z-index: 3;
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

	/* ── Shared ambient keyframes ──────────────────────────────────────────── */
	@keyframes pp-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.07);
			opacity: 1;
		}
	}

	@keyframes pp-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes pp-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.32rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.55rem) rotate(-3deg);
		}
	}

	@keyframes cc-bunting-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes cc-sign-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(3deg);
		}
	}

	@keyframes cc-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.35rem) scale(0.8);
		}
		40% {
			opacity: 0.85;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.75rem) scale(1.1);
		}
	}

	@keyframes dl-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.92;
		}
		50% {
			transform: scale(1.08);
			opacity: 1;
		}
	}

	@keyframes dl-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	@keyframes dl-curtain-sway {
		0%,
		100% {
			transform: rotate(-2.5deg);
		}
		50% {
			transform: rotate(2.5deg);
		}
	}

	@keyframes dl-steam-rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.8);
		}
		40% {
			opacity: 0.8;
		}
		100% {
			opacity: 0;
			transform: translateY(-0.65rem) scale(1.1);
		}
	}

	/* ── A — Picnic plate (pp-) ────────────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.pp-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.pp-sun {
		position: absolute;
		top: 0.65rem;
		right: 27%;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: pp-sun-pulse 3.6s ease-in-out infinite;
	}

	.pp-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: pp-cloud-drift 11s ease-in-out infinite alternate;
	}

	.pp-cloud-1 {
		top: 1.05rem;
		left: 23%;
	}

	.pp-cloud-2 {
		top: 2.2rem;
		left: 45%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.pp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.pp-hill-1 {
		top: 2.4rem;
		left: -8%;
		width: 62%;
		height: 3.6rem;
		background: #b4dd8c;
	}

	.pp-hill-2 {
		top: 2rem;
		right: -10%;
		width: 68%;
		height: 4rem;
		background: #9fd175;
	}

	.pp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 4.8rem;
		bottom: 0;
		background: linear-gradient(#8fc46e, #79b25a);
	}

	.pp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.7rem;
		animation: pp-butterfly-flutter 2.8s ease-in-out infinite;
	}

	.pp-butterfly-1 {
		top: 1.4rem;
		left: 36%;
	}

	.pp-butterfly-2 {
		top: 2.45rem;
		left: 58%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.pp-butterfly::before,
	.pp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.55rem;
		height: 0.68rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.12rem rgba(255, 255, 255, 0.35);
	}

	.pp-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.pp-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.pp-flower {
		position: absolute;
		z-index: 4;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 30%, #fff7ec 32% 100%);
		box-shadow:
			0.48rem 0 0 -0.14rem #ffffff,
			-0.48rem 0 0 -0.14rem #ffffff,
			0 0.48rem 0 -0.14rem #ffffff,
			0 -0.48rem 0 -0.14rem #ffffff,
			0 0 0.3rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}

	.pp-flower-1 {
		left: 0.6rem;
		bottom: 0.5rem;
	}

	.pp-flower-2 {
		right: 0.7rem;
		bottom: 0.55rem;
	}

	.pp-flower-3 {
		top: 4.9rem;
		right: 31%;
	}

	.pp-bunny {
		top: 0.95rem;
		left: 1.3rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.pp-hamper {
		position: absolute;
		top: 1.55rem;
		right: 1.35rem;
		width: 4.9rem;
		height: 4.2rem;
		z-index: 3;
		pointer-events: none;
	}

	.pp-hamper-handle {
		position: absolute;
		left: 50%;
		top: 0;
		width: 2.6rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border: 0.32rem solid #c58a4d;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pp-hamper-cloth {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.3rem;
		height: 0.85rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.5rem, #fff7ec 0.5rem 1rem);
		box-shadow: 0 0.15rem 0.25rem rgba(80, 45, 15, 0.2);
		z-index: 2;
	}

	.pp-hamper-body {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 1.85rem;
		bottom: 0;
		border-radius: 0.4rem 0.4rem 0.85rem 0.85rem;
		background: repeating-linear-gradient(0deg, #cf9552 0 0.44rem, #ad7236 0.44rem 0.62rem);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 45, 15, 0.25);
	}

	.pp-blanket {
		position: relative;
		z-index: 2;
		margin: 5.85rem 0.8rem 0;
		padding: 0.45rem 0.6rem 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid #f3dcc2;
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
			#fff7e6;
		box-shadow: 0 0.35rem 0.8rem rgba(80, 50, 20, 0.16);
	}

	.pp-cue {
		width: 7.4rem;
		height: 7.4rem;
		margin: -4.85rem auto 0.4rem;
		z-index: 3;
	}

	.pp-plate {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 3px solid #ecd8b6;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 56%, #f5e6cb 100%);
		box-shadow:
			0 0.3rem 0 #dcc09a,
			0 0.5rem 0.85rem rgba(90, 55, 20, 0.22);
	}

	.pp-cue.good .pp-plate {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.3),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.pp-cue-art,
	.cc-cue-art,
	.dl-cue-art {
		display: grid;
		place-items: center;
		width: 74%;
		height: 74%;
	}

	.pp-cue-art :global(svg),
	.cc-cue-art :global(svg),
	.dl-cue-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-cue-art :global(.hunger-art),
	.cc-cue-art :global(.hunger-art),
	.dl-cue-art :global(.hunger-art) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}

	.pp-answers {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.6rem;
		max-width: 31rem;
		margin: 0 auto;
	}

	.pp-answer {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 4.4rem;
		padding: 0.5rem 0.65rem;
		border-radius: 1.35rem;
		border: 3px solid #e8d3b4;
		background: radial-gradient(circle at 50% 35%, #fffdf7 0 62%, #f6e7cd 100%);
		box-shadow:
			0 0.3rem 0 #dcc09a,
			0 0.45rem 0.75rem rgba(90, 55, 20, 0.16);
		font: inherit;
		font-weight: 800;
		font-size: clamp(1.02rem, 2.6vw, 1.22rem);
		line-height: 1.1;
		color: var(--ink);
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pp-answer[data-option='hungry'] {
		border-color: #f0b24a;
	}

	.pp-answer[data-option='thirsty'] {
		border-color: #8ec9ee;
	}

	.pp-answer-word {
		white-space: nowrap;
	}

	/* ── B — Café counter drag (cc-) ───────────────────────────────────────── */
	.cc-stage {
		background: linear-gradient(180deg, #ffe9c8 0%, #ffe1b8 44%, #f6cf9f 100%);
		padding: 7rem 0.6rem 0.9rem;
	}

	.cc-awning {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 3.05rem;
		z-index: 4;
		pointer-events: none;
	}

	.cc-awning-top {
		display: block;
		height: 2.15rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.1rem, #fff7ec 2.1rem 4.2rem);
		border-bottom: 0.16rem solid rgba(140, 60, 30, 0.18);
		box-shadow: 0 0.25rem 0.5rem rgba(80, 40, 20, 0.14);
	}

	.cc-scallops {
		display: flex;
		height: 0.9rem;
	}

	.cc-scallops i {
		flex: 1;
		height: 0.9rem;
		border-radius: 0 0 999px 999px;
		background: #e4574f;
		box-shadow: 0 0.12rem 0.2rem rgba(80, 40, 20, 0.12);
	}

	.cc-scallops i:nth-child(2n) {
		background: #fff7ec;
	}

	.cc-bunting {
		position: absolute;
		top: 3.05rem;
		left: 4%;
		right: 4%;
		display: flex;
		justify-content: space-between;
		z-index: 5;
		pointer-events: none;
	}

	.cc-bunting::before {
		content: '';
		position: absolute;
		left: -1%;
		right: -1%;
		top: -0.1rem;
		height: 2px;
		background: #b98a5a;
	}

	.cc-bunting i {
		position: relative;
		width: 1rem;
		height: 1.1rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
		transform-origin: 50% 0;
		animation: cc-bunting-sway 2.8s ease-in-out infinite;
	}

	.cc-bunting i:nth-child(2n) {
		background: #5aa9e6;
		animation-delay: -0.5s;
	}

	.cc-bunting i:nth-child(3n) {
		background: #6aa84f;
		animation-delay: -1.1s;
	}

	.cc-bunting i:nth-child(4n) {
		background: #9b7ed9;
		animation-delay: -1.7s;
	}

	.cc-post {
		position: absolute;
		top: 3rem;
		bottom: 0;
		width: 0.6rem;
		z-index: 2;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(90deg, #c58a4d, #a86d34);
	}

	.cc-post-l {
		left: 0.65rem;
	}

	.cc-post-r {
		right: 0.65rem;
	}

	.cc-bunny {
		top: 3.6rem;
		right: 1.3rem;
		width: 4rem;
		height: 4rem;
	}

	.cc-sign {
		position: absolute;
		top: 3.6rem;
		left: 1.35rem;
		width: 4.8rem;
		height: 3rem;
		z-index: 3;
		transform-origin: 50% 0;
		animation: cc-sign-sway 3.4s ease-in-out infinite;
		pointer-events: none;
	}

	.cc-sign-string {
		position: absolute;
		left: 50%;
		top: -0.5rem;
		width: 2px;
		height: 0.5rem;
		background: #9a6a3a;
	}

	.cc-sign-board {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		border-radius: 0.75rem;
		border: 3px solid #b97c42;
		background: #3f5a4a;
		color: #fff7ec;
		box-shadow:
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.25),
			inset 0 0 0 0.15rem rgba(255, 247, 236, 0.12);
	}

	.cc-sign-cup {
		position: relative;
		width: 1.1rem;
		height: 0.82rem;
		border-radius: 0.15rem 0.15rem 0.4rem 0.4rem;
		background: #ffd98a;
		box-shadow: inset 0 0.16rem 0 #fff7ec;
	}

	.cc-sign-cup::after {
		content: '';
		position: absolute;
		right: -0.42rem;
		top: 0.12rem;
		width: 0.34rem;
		height: 0.4rem;
		border: 0.13rem solid #ffd98a;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.cc-sign-text {
		font-family: Georgia, 'Times New Roman', serif;
		font-style: italic;
		font-weight: 700;
		font-size: 0.7rem;
		letter-spacing: 0.04em;
		line-height: 1;
		color: #ffe9c2;
	}

	.cc-shelf {
		position: absolute;
		top: 5.9rem;
		left: 50%;
		transform: translateX(-50%);
		width: 4.8rem;
		height: 0.36rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.15rem 0.3rem rgba(80, 45, 15, 0.22);
		z-index: 3;
	}

	.cc-cup {
		position: absolute;
		top: 4.75rem;
		left: 50%;
		margin-left: -0.35rem;
		width: 1.3rem;
		height: 1.15rem;
		border-radius: 0.16rem 0.16rem 0.45rem 0.45rem;
		border: 2px solid #d8bf9c;
		background: linear-gradient(180deg, #fffdf7, #f3e2c8);
		box-shadow: 0 0.12rem 0.25rem rgba(80, 45, 15, 0.18);
		z-index: 4;
	}

	.cc-cup-handle {
		position: absolute;
		right: -0.5rem;
		top: 0.2rem;
		width: 0.4rem;
		height: 0.46rem;
		border: 0.15rem solid #d8bf9c;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.cc-steam {
		position: absolute;
		top: 3.75rem;
		left: 50%;
		width: 0.32rem;
		height: 0.95rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.9));
		opacity: 0.55;
		z-index: 4;
		pointer-events: none;
		animation: cc-steam-rise 2.6s ease-in-out infinite;
	}

	.cc-steam-1 {
		margin-left: -0.42rem;
	}

	.cc-steam-2 {
		margin-left: 0.14rem;
		height: 0.8rem;
		animation-delay: -1.3s;
	}

	.cc-counter {
		position: relative;
		z-index: 3;
		max-width: 34rem;
		margin: 0 auto;
		padding: 0.6rem 0.65rem 1.05rem;
		border-radius: 0.85rem 0.85rem 1.05rem 1.05rem;
		background: linear-gradient(180deg, #d9a363, #b97c42 34%, #a56a34 100%);
		box-shadow:
			0 0.45rem 0 #8a5726,
			0 0.7rem 1rem rgba(80, 45, 15, 0.22);
	}

	.cc-counter::after {
		content: '';
		position: absolute;
		left: 0.6rem;
		right: 0.6rem;
		bottom: 0.32rem;
		height: 0.42rem;
		border-radius: 999px;
		background: rgba(90, 52, 20, 0.28);
	}

	.cc-row {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: clamp(0.3rem, 1.6vw, 0.55rem);
	}

	.cc-zone {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 6.1rem;
		padding: 0.35rem 0.3rem;
		border-radius: 0.95rem;
		border: 3px dashed rgba(255, 247, 236, 0.8);
		background: linear-gradient(180deg, #e2b376, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0.25rem 0.4rem rgba(80, 45, 15, 0.2);
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.cc-zone[data-index='0'] {
		grid-column: 1;
		grid-row: 1;
	}

	.cc-zone[data-index='1'] {
		grid-column: 3;
		grid-row: 1;
	}

	.cc-zone[data-option='hungry'] {
		border-color: rgba(255, 226, 170, 0.95);
	}

	.cc-zone[data-option='thirsty'] {
		border-color: rgba(196, 229, 249, 0.95);
	}

	.cc-zone-cloth {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
		width: 100%;
		padding: 0.42rem 0.22rem 0.48rem;
		border-radius: 0.7rem;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.28) 0 0.38rem,
				transparent 0.38rem 0.76rem
			),
			#fff7e6;
		box-shadow: inset 0 -0.16rem 0 rgba(120, 76, 32, 0.18);
	}

	.cc-zone[data-option='hungry'] .cc-zone-cloth {
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.34) 0 0.38rem,
				transparent 0.38rem 0.76rem
			),
			#ffe6bd;
	}

	.cc-zone[data-option='thirsty'] .cc-zone-cloth {
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 255, 255, 0.42) 0 0.38rem,
				transparent 0.38rem 0.76rem
			),
			#d9eefc;
	}

	.cc-zone-word {
		font-weight: 800;
		font-size: clamp(0.92rem, 2.4vw, 1.08rem);
		line-height: 1.1;
		color: var(--ink);
		text-align: center;
	}

	.cc-zone.hover {
		border-style: solid;
		border-color: #f5a623;
		transform: translateY(-2px) scale(1.03);
		box-shadow:
			0 0 0 0.2rem #f5a623,
			0 0 0 0.38rem rgba(245, 166, 35, 0.32),
			0 0.35rem 0.6rem rgba(80, 45, 15, 0.22);
	}

	.cc-zone.good {
		border-style: solid;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem #f5a623,
			0 0 0 0.4rem rgba(245, 166, 35, 0.32),
			0 0 1.3rem 0.3rem rgba(245, 166, 35, 0.55);
	}

	.cc-zone.wrong {
		border-style: solid;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.26);
	}

	.cc-cue {
		grid-column: 2;
		grid-row: 1;
		z-index: 5;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 6.1rem;
		height: 6.1rem;
		padding: 0;
		border: none;
		border-radius: 1.1rem;
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: grab;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		transition: transform 200ms ease;
	}

	.cc-cue.dragging {
		z-index: 9;
		cursor: grabbing;
		transition: none;
	}

	.cc-tray {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 1.1rem;
		border: 3px dashed #f5a623;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0 58%, #f6e7cd 100%);
		box-shadow:
			0 0.3rem 0 #dcc09a,
			0 0.45rem 0.7rem rgba(80, 45, 15, 0.22);
	}

	.cc-cue.dragging .cc-tray {
		box-shadow:
			0 0.7rem 1.1rem rgba(80, 45, 15, 0.3),
			0 0 0 0.2rem rgba(245, 166, 35, 0.35);
	}

	.cc-cue.good .cc-tray {
		border-style: solid;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
	}

	.cc-cue-art {
		width: 72%;
		height: 72%;
	}

	.cc-drag-tag {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.2rem);
		transform: translateX(-50%);
		display: inline-flex;
		align-items: center;
		gap: 0.16rem;
		padding: 0.08rem 0.44rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.25;
		white-space: nowrap;
		pointer-events: none;
		box-shadow: 0 0.15rem 0.35rem rgba(40, 25, 10, 0.25);
	}

	.cc-drag-tag i {
		font-style: normal;
		color: #ffd166;
	}

	/* ── C — Meal dial (dl-) ───────────────────────────────────────────────── */
	.dl-stage {
		background: linear-gradient(180deg, #fff1da 0%, #ffe3c2 52%, #f7cfa0 100%);
		padding: 0.45rem 0.6rem 0.9rem;
	}

	.dl-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.dl-window {
		position: absolute;
		top: 0.65rem;
		left: 1.1rem;
		width: 6.4rem;
		height: 4.4rem;
		border-radius: 0.75rem;
		border: 3px solid #c58a4d;
		overflow: hidden;
		box-shadow:
			0 0.25rem 0.5rem rgba(120, 76, 32, 0.2),
			inset 0 0 0 3px #fff7ec;
	}

	.dl-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #a9dcfb 0%, #d9f0ff 55%, #cfecc0 100%);
	}

	.dl-sun {
		position: absolute;
		top: 0.5rem;
		left: 1rem;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1rem rgba(255, 210, 74, 0.65);
		animation: dl-sun-pulse 3.6s ease-in-out infinite;
	}

	.dl-cloud {
		position: absolute;
		width: 2.2rem;
		height: 0.62rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.7rem 0.2rem 0 -0.12rem #ffffff,
			-0.6rem 0.2rem 0 -0.16rem #ffffff;
		animation: dl-cloud-drift 12s ease-in-out infinite alternate;
	}

	.dl-cloud-1 {
		top: 1.05rem;
		right: 0.85rem;
	}

	.dl-cloud-2 {
		top: 2.25rem;
		left: 2.4rem;
		width: 1.7rem;
		height: 0.5rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.dl-mullion {
		position: absolute;
		background: #fff7ec;
		box-shadow: 0 0 0 1px rgba(197, 138, 77, 0.35);
	}

	.dl-mullion-v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.26rem;
		transform: translateX(-50%);
	}

	.dl-mullion-h {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.26rem;
		transform: translateY(-50%);
	}

	.dl-sill {
		position: absolute;
		top: 4.9rem;
		left: 0.9rem;
		width: 6.8rem;
		height: 0.42rem;
		border-radius: 0.25rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.2rem 0.3rem rgba(120, 76, 32, 0.2);
		z-index: 1;
	}

	.dl-curtain {
		position: absolute;
		top: 0.5rem;
		width: 1.05rem;
		height: 4.9rem;
		border-radius: 0.35rem 0.35rem 0.6rem 0.6rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.34rem, #fff7ec 0.34rem 0.68rem);
		box-shadow: 0 0.2rem 0.35rem rgba(120, 76, 32, 0.18);
		transform-origin: 50% 0;
		animation: dl-curtain-sway 4.2s ease-in-out infinite;
		z-index: 1;
	}

	.dl-curtain-1 {
		left: 0.8rem;
	}

	.dl-curtain-2 {
		left: 6.25rem;
		animation-delay: -2.1s;
	}

	.dl-shelf {
		position: absolute;
		top: 3.15rem;
		right: 0.95rem;
		width: 7rem;
		height: 0.4rem;
		border-radius: 0.22rem;
		background: linear-gradient(180deg, #d9a363, #b07436);
		box-shadow: 0 0.18rem 0.35rem rgba(120, 76, 32, 0.22);
		z-index: 2;
	}

	.dl-jar {
		position: absolute;
		bottom: 100%;
		border-radius: 0.35rem 0.35rem 0.25rem 0.25rem;
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 255, 255, 0.5),
			0 0.12rem 0.25rem rgba(120, 76, 32, 0.18);
	}

	.dl-jar::before {
		content: '';
		position: absolute;
		left: 14%;
		right: 14%;
		top: -0.2rem;
		height: 0.22rem;
		border-radius: 0.15rem;
		background: #b07436;
	}

	.dl-jar-1 {
		left: 0.5rem;
		width: 1.25rem;
		height: 1.5rem;
		background: linear-gradient(180deg, #ffe6a8, #f5b94a);
	}

	.dl-jar-2 {
		left: 2.05rem;
		width: 1.05rem;
		height: 1.15rem;
		background: linear-gradient(180deg, #cfeaff, #8fc9ef);
	}

	.dl-mug {
		position: absolute;
		right: 0.55rem;
		bottom: 100%;
		width: 1.35rem;
		height: 1.15rem;
		border-radius: 0.16rem 0.16rem 0.42rem 0.42rem;
		border: 2px solid #d8bf9c;
		background: linear-gradient(180deg, #fffdf7, #f3e2c8);
	}

	.dl-mug-handle {
		position: absolute;
		right: -0.45rem;
		top: 0.2rem;
		width: 0.36rem;
		height: 0.42rem;
		border: 0.13rem solid #d8bf9c;
		border-left: none;
		border-radius: 0 999px 999px 0;
	}

	.dl-steam {
		position: absolute;
		top: 0.55rem;
		width: 0.3rem;
		height: 0.9rem;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.9));
		opacity: 0.55;
		z-index: 2;
		animation: dl-steam-rise 2.6s ease-in-out infinite;
	}

	.dl-steam-1 {
		right: 1.85rem;
	}

	.dl-steam-2 {
		right: 1.3rem;
		top: 0.85rem;
		height: 0.75rem;
		animation-delay: -1.3s;
	}

	.dl-bunny {
		top: 0.6rem;
		left: 50%;
		width: 4.2rem;
		height: 4.2rem;
		margin-left: -2.1rem;
	}

	.dl-table {
		position: relative;
		z-index: 2;
		margin: 5.5rem 0.35rem 0;
		padding: 0.85rem 0.65rem 0.8rem;
		border-radius: 1.15rem;
		border: 2px solid #e9c9a0;
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.22) 0 0.8rem, transparent 0.8rem 1.6rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.22) 0 0.8rem, transparent 0.8rem 1.6rem),
			#fff7e6;
		box-shadow:
			0 0.4rem 0 #c58a4d,
			0 0.6rem 0.95rem rgba(90, 55, 20, 0.22);
	}

	.dl-dial {
		--core: 7rem;
		position: relative;
		display: flex;
		width: min(17.6rem, 100%);
		aspect-ratio: 1;
		margin: 0 auto;
		padding: 0.32rem;
		border-radius: 999px;
		background: #fffdf7;
		box-shadow:
			0 0 0 2px #e7c79c,
			0 0.45rem 1rem rgba(90, 55, 20, 0.25);
	}

	.dl-half {
		position: relative;
		flex: 1;
		display: grid;
		place-items: center;
		min-width: 0;
		min-height: 0;
		height: 100%;
		border: none;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		transition:
			box-shadow 180ms ease,
			transform 180ms ease;
	}

	.dl-half-left {
		border-radius: 999px 0 0 999px;
		padding: 0 calc(var(--core) / 2 + 0.3rem) 0 0.3rem;
	}

	.dl-half-right {
		border-radius: 0 999px 999px 0;
		padding: 0 0.3rem 0 calc(var(--core) / 2 + 0.3rem);
	}

	.dl-half[data-option='hungry'] {
		background: linear-gradient(165deg, #ffe8ae 0%, #ffd076 52%, #f3a62a 100%);
	}

	.dl-half[data-option='thirsty'] {
		background: linear-gradient(165deg, #e1f3ff 0%, #a8d9f8 52%, #64b3e8 100%);
	}

	.dl-half-inner {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		pointer-events: none;
	}

	.dl-half-word {
		font-weight: 800;
		font-size: clamp(0.98rem, 2.9vw, 1.22rem);
		line-height: 1.05;
		text-align: center;
		color: #4a342e;
	}

	.dl-half.good {
		box-shadow:
			inset 0 0 0 0.24rem #f5a623,
			inset 0 0 0 0.46rem rgba(245, 166, 35, 0.35);
	}

	.dl-half.wrong {
		box-shadow:
			inset 0 0 0 0.24rem #e4574f,
			inset 0 0 0 0.46rem rgba(228, 87, 79, 0.32);
	}

	.dl-core {
		position: absolute;
		left: calc(50% - var(--core) / 2);
		top: calc(50% - var(--core) / 2);
		width: var(--core);
		height: var(--core);
		z-index: 4;
		pointer-events: none;
	}

	.dl-plate {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 50%;
		border: 3px solid #ecd8b6;
		background: radial-gradient(circle at 50% 40%, #fffdf7 0 56%, #f5e6cb 100%);
		box-shadow:
			0 0 0 0.28rem #fffdf7,
			0 0.35rem 0.8rem rgba(90, 55, 20, 0.28);
	}

	.dl-core.good .dl-plate {
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.44rem rgba(245, 166, 35, 0.32),
			0 0.45rem 0.9rem rgba(140, 90, 20, 0.24);
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.ht-win-art {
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

	.ht-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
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
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.ht-win-stars span:nth-child(2) {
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
			font-size: 1.5rem;
		}

		.ht-prompt {
			font-size: 1.32rem;
		}

		.ht-hint {
			font-size: 0.84rem;
		}

		.ht-helper {
			font-size: 0.84rem;
		}

		.ht-stage {
			border-radius: 1.15rem;
		}

		.ht-icon-wrap {
			width: 1.8rem;
			height: 1.8rem;
		}

		.ht-icon-food {
			width: 1.2rem;
			height: 0.85rem;
		}

		.ht-icon-drink {
			width: 0.86rem;
			height: 0.86rem;
		}

		/* A mobile */
		.pp-stage {
			padding: 0.3rem 0.45rem 0.6rem;
		}

		.pp-bunny {
			top: 0.85rem;
			left: 0.55rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.pp-hamper {
			top: 1.35rem;
			right: 0.7rem;
			width: 4.1rem;
			height: 3.5rem;
		}

		.pp-hamper-handle {
			width: 2.1rem;
			height: 1.9rem;
			border-width: 0.26rem;
		}

		.pp-hamper-cloth {
			top: 1.05rem;
			height: 0.7rem;
		}

		.pp-hamper-body {
			top: 1.5rem;
		}

		.pp-sun {
			top: 0.6rem;
			right: 26%;
			width: 2.3rem;
			height: 2.3rem;
		}

		.pp-cloud-1 {
			top: 1rem;
			left: 23%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.pp-cloud-2 {
			top: 2rem;
			left: 44%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.pp-butterfly-1 {
			top: 1.5rem;
			left: 43%;
		}

		.pp-butterfly-2 {
			top: 2.5rem;
			left: 62%;
		}

		.pp-grass {
			top: 4.1rem;
		}

		.pp-hill-1 {
			top: 2.2rem;
			height: 2.9rem;
		}

		.pp-hill-2 {
			top: 1.9rem;
			height: 3.2rem;
		}

		.pp-blanket {
			margin: 4.95rem 0.25rem 0;
			padding: 0.3rem 0.3rem 0.35rem;
			border-radius: 0.95rem;
		}

		.pp-cue {
			width: 6rem;
			height: 6rem;
			margin: -3.9rem auto 0.35rem;
		}

		.pp-answers {
			gap: 0.4rem;
		}

		.pp-answer {
			min-height: 4.05rem;
			padding: 0.4rem 0.35rem;
			gap: 0.32rem;
			border-width: 2.5px;
			border-radius: 1.05rem;
			font-size: 0.96rem;
		}

		.pp-flower-3 {
			top: 4.45rem;
			right: 34%;
		}

		.pp-flower {
			width: 0.7rem;
			height: 0.7rem;
			box-shadow:
				0.36rem 0 0 -0.11rem #ffffff,
				-0.36rem 0 0 -0.11rem #ffffff,
				0 0.36rem 0 -0.11rem #ffffff,
				0 -0.36rem 0 -0.11rem #ffffff;
		}

		/* B mobile */
		.cc-stage {
			padding: 6.2rem 0.45rem 0.8rem;
		}

		.cc-awning {
			height: 2.75rem;
		}

		.cc-awning-top {
			height: 1.95rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.5rem, #fff7ec 1.5rem 3rem);
		}

		.cc-scallops {
			height: 0.8rem;
		}

		.cc-scallops i {
			height: 0.8rem;
		}

		.cc-bunting {
			top: 2.75rem;
			left: 6%;
			right: 6%;
		}

		.cc-bunting i {
			width: 0.78rem;
			height: 0.88rem;
		}

		.cc-post {
			top: 2.7rem;
			width: 0.5rem;
		}

		.cc-post-l {
			left: 0.45rem;
		}

		.cc-post-r {
			right: 0.45rem;
		}

		.cc-sign {
			top: 3.45rem;
			left: 0.95rem;
			width: 4rem;
			height: 2.5rem;
		}

		.cc-sign-text {
			font-size: 0.62rem;
		}

		.cc-bunny {
			top: 3.45rem;
			right: 0.9rem;
			width: 3.3rem;
			height: 3.3rem;
		}

		.cc-shelf {
			top: 4.95rem;
			width: 3.9rem;
			height: 0.32rem;
		}

		.cc-cup {
			top: 3.95rem;
			margin-left: -0.3rem;
			width: 1.1rem;
			height: 1rem;
		}

		.cc-steam {
			top: 3.05rem;
			height: 0.8rem;
		}

		.cc-steam-1 {
			margin-left: -0.36rem;
		}

		.cc-steam-2 {
			margin-left: 0.1rem;
			height: 0.68rem;
		}

		.cc-counter {
			padding: 0.4rem 0.42rem 0.95rem;
		}

		.cc-zone {
			min-height: 5.35rem;
			padding: 0.28rem 0.22rem;
			border-radius: 0.85rem;
			border-width: 2.5px;
		}

		.cc-zone-cloth {
			gap: 0.22rem;
			padding: 0.36rem 0.15rem 0.42rem;
			border-radius: 0.6rem;
		}

		.cc-zone-word {
			font-size: 0.9rem;
		}

		.cc-cue {
			width: 5.3rem;
			height: 5.3rem;
		}

		.cc-drag-tag {
			font-size: 0.56rem;
			padding: 0.06rem 0.36rem;
		}

		/* C mobile */
		.dl-stage {
			padding: 0.3rem 0.45rem 0.75rem;
		}

		.dl-window {
			top: 0.55rem;
			left: 0.65rem;
			width: 5rem;
			height: 3.7rem;
			border-width: 2.5px;
		}

		.dl-sun {
			top: 0.42rem;
			left: 0.75rem;
			width: 1.35rem;
			height: 1.35rem;
		}

		.dl-cloud-1 {
			top: 0.85rem;
			right: 0.55rem;
			width: 1.7rem;
			height: 0.5rem;
		}

		.dl-cloud-2 {
			top: 1.95rem;
			left: 1.85rem;
			width: 1.3rem;
			height: 0.42rem;
		}

		.dl-sill {
			top: 4.12rem;
			left: 0.5rem;
			width: 5.3rem;
			height: 0.36rem;
		}

		.dl-curtain {
			top: 0.42rem;
			width: 0.85rem;
			height: 4.15rem;
		}

		.dl-curtain-1 {
			left: 0.4rem;
		}

		.dl-curtain-2 {
			left: 4.9rem;
		}

		.dl-shelf {
			top: 2.85rem;
			right: 0.65rem;
			width: 5.6rem;
			height: 0.34rem;
		}

		.dl-jar-1 {
			left: 0.4rem;
			width: 1rem;
			height: 1.25rem;
		}

		.dl-jar-2 {
			left: 1.65rem;
			width: 0.88rem;
			height: 0.98rem;
		}

		.dl-mug {
			right: 0.45rem;
			width: 1.1rem;
			height: 0.98rem;
		}

		.dl-steam {
			top: 0.45rem;
			width: 0.26rem;
			height: 0.75rem;
		}

		.dl-steam-1 {
			right: 1.55rem;
		}

		.dl-steam-2 {
			right: 1.08rem;
			top: 0.72rem;
			height: 0.64rem;
		}

		.dl-bunny {
			top: 0.7rem;
			width: 3.4rem;
			height: 3.4rem;
			margin-left: -1.7rem;
		}

		.dl-table {
			margin: 4.75rem 0.15rem 0;
			padding: 0.6rem 0.45rem 0.55rem;
			border-radius: 1rem;
		}

		.dl-dial {
			--core: 6.1rem;
			padding: 0.26rem;
		}

		.dl-half-left {
			padding: 0 calc(var(--core) / 2 + 0.22rem) 0 0.2rem;
		}

		.dl-half-right {
			padding: 0 0.2rem 0 calc(var(--core) / 2 + 0.22rem);
		}

		.dl-half-word {
			font-size: 0.95rem;
		}

		.dl-half-inner {
			gap: 0.16rem;
		}

		.ht-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.45rem;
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
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.ht-pips .pip,
		.pp-sun,
		.pp-cloud,
		.pp-butterfly,
		.pp-bunny.hop,
		.cc-bunting i,
		.cc-sign,
		.cc-steam,
		.cc-bunny.hop,
		.dl-sun,
		.dl-cloud,
		.dl-curtain,
		.dl-steam,
		.dl-bunny.hop,
		.ht-cue.good,
		.ht-option.wrong,
		.ht-burst,
		.ht-spark,
		.ht-win-art,
		.ht-win-cue :global(svg),
		.cue-art :global(svg) {
			animation: none !important;
		}

		.ht-burst {
			display: none !important;
		}

		.ht-cue.good,
		.ht-option.wrong,
		.pp-bunny.hop,
		.cc-bunny.hop,
		.dl-bunny.hop {
			transform: none !important;
		}
	}
</style>
