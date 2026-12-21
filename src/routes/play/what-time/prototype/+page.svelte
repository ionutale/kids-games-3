<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What time? redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared ClockArt,
	 * BunnyFace (face.happy), FruitArt (apple + watermelon win card) and Confetti:
	 *   A Meadow clock tower (ct-) — tap the wooden plaque under the big clock tower.
	 *   B Balloon sky dial (sb-) — pop the balloon orbiting the day-cycle dial.
	 *   C Clockmaker picker (ck-) — flip the workshop picker, then press "This one!".
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { DayPart, TimeMode } from '#lib/what-time.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		boardClock,
		boardOptionList,
		boardSummary,
		isPrototypeKey,
		mechanicConfig,
		validateDemoBoards,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type TimeDemoBoard
	} from '#lib/what-time-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import ClockArt from '#lib/components/ClockArt.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const boardProblems = validateDemoBoards();
	if (boardProblems.length > 0) {
		throw new Error(`What time? prototype demo boards: ${boardProblems.join('; ')}`);
	}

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
	const TRAY_CLOCKS: Array<{ hour: number; part: DayPart }> = [
		{ hour: 8, part: 'morning' },
		{ hour: 12, part: 'day' },
		{ hour: 9, part: 'night' }
	];
	const TRAY_INDEX = [0, 1, 2, 3, 4, 5];
	const PIP_SLOTS = Array.from({ length: TOTAL_HONEY_PIPS }, (_, i) => i);

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/what-time', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<{ index: number; value: string } | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);
	let pickIndex = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(
		current.mode === 'hour' ? m.time_prompt_hour() : m.time_prompt_part()
	);
	const hintText = $derived(current.mode === 'hour' ? m.time_hint_hour() : m.time_hint_part());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const pickValue = $derived(current.options[pickIndex] ?? current.options[0]);

	function labelFor(value: string, mode: TimeMode): string {
		if (mode === 'hour') return value;
		if (value === 'morning') return m.time_morning();
		if (value === 'day') return m.time_day();
		return m.time_night();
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
		wrongIndex = null;
		misses = 0;
		pickIndex = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		const value = current.options[index];
		if (value === undefined) return;
		if (value === current.answer) {
			picked = { index, value };
			wrongIndex = null;
			pickIndex = index;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
					playSfx('win');
				} else {
					board += 1;
					pickIndex = 0;
				}
			});
		} else {
			picked = { index, value };
			wrongIndex = index;
			pickIndex = index;
			feedback = 'wrong';
			misses += 1;
			playSfx('wrong');
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongIndex = null;
			});
		}
	}

	/** C only: nudge the workshop picker; ignored while locked or done. */
	function nudge(delta: number): void {
		if (!alive || done || feedback !== null) return;
		const count = current.options.length;
		pickIndex = (pickIndex + delta + count) % count;
		playSfx('tap');
	}

	/** C only: confirm whichever option the picker window shows. */
	function confirmPick(): void {
		if (!alive || done || feedback !== null) return;
		answer(pickIndex);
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
	function pickedSummary(
		b: TimeDemoBoard,
		pick: { index: number; value: string },
		state: 'correct' | 'wrong'
	): string {
		const label = labelFor(pick.value, b.mode);
		if (state === 'correct') return `Picked “${label}” ✓`;
		return `Picked “${label}” · not ${labelFor(b.answer, b.mode)}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		prompt: done ? '—' : boardSummary(current),
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked
				? pickedSummary(current, picked, 'correct')
				: wrongActive && picked
					? pickedSummary(current, picked, 'wrong')
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));

	// ── B balloon placement around the dial ─────────────────────────────────
	const BALLOON_ANGLES: Record<number, number[]> = {
		2: [180, 0],
		3: [-90, 30, 150],
		4: [-135, -45, 45, 135]
	};

	function balloonPos(index: number, count: number): { x: number; y: number } {
		const angles = BALLOON_ANGLES[count] ?? [180, 0];
		const angle = ((angles[index % angles.length] ?? 0) * Math.PI) / 180;
		return { x: 50 + Math.cos(angle) * 37, y: 50 + Math.sin(angle) * 36 };
	}
</script>

{#snippet sparks(extra: string)}
	<span class="tw-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="tw-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet partGlyph(part: DayPart, extra: string)}
	<span class="tw-glyph tw-glyph-{part} {extra}" aria-hidden="true"><i></i></span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done tw-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="tw-win-art" aria-hidden="true">
			<span class="tw-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="tw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="tw-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn tw-again" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — What time? redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>What time? — mechanics</h1>
		<p>
			Learning goal: <strong>{m.time_desc()}</strong> Existing shape: a shared <code>ClockArt</code>
			face with sky cues, a localized prompt <code>time_prompt_part</code> /
			<code>time_prompt_hour</code>
			(<strong class="proto-prompt">“{promptText}”</strong>), localized answer words
			<code>time_morning</code>/<code>time_day</code>/<code>time_night</code> or hour numerals from
			the round's <code>options</code>, and hint <code>time_hint_part</code>/<code>
				time_hint_hour
			</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>TIME_LEVELS</code> sets
			<code>mode</code>,
			<code>parts</code> or <code>hours</code>, <code>optionCount</code> and <code>tight</code>;
			<code>PART_HOUR</code>/<code>partForHour</code> map day parts to clock hours, and
			<code>pickRounds</code> deals <code>TIME_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds per level.
			This round prototypes three genuinely different mechanics over the same four demo boards
			mirroring the level ladder (levels 1, 4, 7, 10) and validated against
			<code>TIME_LEVELS</code>/<code>pickRounds</code>/<code>partForHour</code>: {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}<code>{b.id}</code>
				L{b.level}
				{boardSummary(b)} [options {boardOptionList(b)}]{/each}.
			<strong>A Meadow clock tower</strong>
			— a sunny meadow with hills, drifting clouds, flowers, a bush and a stone clock tower with a red
			roof, pennant and a little arched door, with the shared Bunny as tower keeper; the clock face shows
			the hour and sky. Tap the wooden plaque at the tower base: the chosen plaque gets a honey ring,
			a ✓ badge, a hop, 6 sparks, the sky glyph or hour medallion stays readable and Bunny hops.
			<strong>B Balloon sky dial</strong>
			— an open sky with sun, clouds and gliding birds around a round day-cycle dial (morning, day and
			night arcs with three beads circling the clock hub); the choices ride on balloons tethered around
			the rim. Tap a balloon: it pops with a honey ring, ✓ badge, bounce, 6 sparks and a Bunny hop, and
			every balloon keeps its localized label or hour numeral readable.
			<strong>C Clockmaker picker</strong>
			— a cosy clockmaker's workshop with plank wall, shelf of tiny clocks, turning gears, a wind-up alarm-clock
			body around the face and the shared Bunny as clockmaker. Nothing is a direct answer: nudge the picker
			with ◀ ▶ until the window shows the right day part or hour (localized{' '}
			<code>shapes_hint_this</code> “{m.shapes_hint_this()}”), then press the big honey button; the
			window gets a honey ring, ✓ badge, 6 sparks, the alarm clock rings and Bunny hops. Every right
			answer gives localized <code>correctTap</code> “{m.correctTap()}” (<code>
				.feedback.good
			</code>), 6 sparks, a honey pip that fills after 140 ms and a 1040 ms hold where the current
			pip waits empty until the hold ends, then the board advances; every wrong answer gives
			localized <code>tryAgain</code> “{m.tryAgain()}” (<code>.feedback.retry</code>) with a coral
			wobble and a 900 ms lock on the options (no fail state, misses counted). The 4th-board win
			card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple +
			watermelon in a dashed honey frame, 3 stars and localized
			<code>replay</code> “{m.replay()}”. Shared art only: <code>ClockArt</code> (the real game's
			clock),
			<code>BunnyFace</code> (<code>face.happy</code>), <code>FruitArt</code> (apple + watermelon)
			and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What time? mechanics">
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
				<h2 class="proto-title">{m.time_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips tw-pips" aria-hidden="true">
					{#each PIP_SLOTS as index (index)}
						<span class="pip tw-pip" class:full={pips[index]} data-pip={index}></span>
					{/each}
				</div>
				<p class="tw-prompt">{promptText}</p>
				<p class="tw-hint">{hintText}</p>
				<p class="tw-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Meadow clock tower (ct-) ──────────────────────────── -->
				<div
					class="tw-stage ct-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-hour={current.hour}
					data-part={current.part}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ct-scene" aria-hidden="true">
							<span class="ct-sun"></span>
							<span class="ct-cloud ct-cloud-1"></span>
							<span class="ct-cloud ct-cloud-2"></span>
							<span class="ct-star ct-star-1"></span>
							<span class="ct-star ct-star-2"></span>
							<span class="ct-star ct-star-3"></span>
							<span class="ct-hill ct-hill-1"></span>
							<span class="ct-hill ct-hill-2"></span>
							<span class="ct-grass"></span>
							<span class="ct-bush ct-bush-1"></span>
							<span class="ct-bush ct-bush-2"></span>
						</div>
						<div class="ct-tower">
							<span class="ct-flag" aria-hidden="true"></span>
							<span class="ct-roof" aria-hidden="true"></span>
							<div class="ct-body">
								<div class="ct-clock">
									<ClockArt hour={current.hour} part={current.part} />
								</div>
								<span class="ct-door" aria-hidden="true"></span>
							</div>
						</div>
						<div class="ct-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<span class="ct-flower ct-flower-1" aria-hidden="true"></span>
						<span class="ct-flower ct-flower-2" aria-hidden="true"></span>
						<div
							class="ct-plaques"
							role="group"
							aria-label={promptText}
							data-count={current.options.length}
						>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked?.index === index}
								<button
									type="button"
									class="tw-opt ct-plaque"
									class:good={chosen}
									class:wrong={wrongActive && index === picked?.index}
									data-index={index}
									data-option={option}
									data-kind={current.mode}
									disabled={feedback !== null}
									aria-label={labelFor(option, current.mode)}
									onclick={() => answer(index)}
								>
									{#if current.mode === 'part'}
										{@render partGlyph(option as DayPart, 'ct-glyph')}
									{:else}
										<span class="ct-medallion" aria-hidden="true">
											<span class="ct-num">{option}</span>
										</span>
									{/if}
									<span class="ct-opt-label">{labelFor(option, current.mode)}</span>
									{#if chosen}
										<span class="tw-check" aria-hidden="true">✓</span>
										{@render sparks('ct-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Balloon sky dial (sb-) ────────────────────────────── -->
				<div
					class="tw-stage sb-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-hour={current.hour}
					data-part={current.part}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sb-scene" aria-hidden="true">
							<span class="sb-sun"></span>
							<span class="sb-cloud sb-cloud-1"></span>
							<span class="sb-cloud sb-cloud-2"></span>
							<span class="sb-bird sb-bird-1"></span>
							<span class="sb-bird sb-bird-2"></span>
						</div>
						<div class="sb-bunny" class:hop={correct} aria-hidden="true">
							<BunnyFace emotion="happy" i={board} />
						</div>
						<div class="sb-orbit" data-count={current.options.length}>
							<div class="sb-dial">
								<span class="sb-ring" aria-hidden="true"></span>
								<span class="sb-bead sb-bead-1" aria-hidden="true"></span>
								<span class="sb-bead sb-bead-2" aria-hidden="true"></span>
								<span class="sb-bead sb-bead-3" aria-hidden="true"></span>
								<div class="sb-hub">
									<ClockArt hour={current.hour} part={current.part} />
								</div>
							</div>
							{#each current.options as option, index (option)}
								{@const chosen = correct && picked?.index === index}
								{@const pos = balloonPos(index, current.options.length)}
								<button
									type="button"
									class="tw-opt sb-balloon"
									class:good={chosen}
									class:wrong={wrongActive && index === picked?.index}
									data-index={index}
									data-option={option}
									data-kind={current.mode}
									style={`--bx:${pos.x}%; --by:${pos.y}%;`}
									disabled={feedback !== null}
									aria-label={labelFor(option, current.mode)}
									onclick={() => answer(index)}
								>
									<span class="sb-skin" aria-hidden="true"></span>
									<span class="sb-knot" aria-hidden="true"></span>
									<span class="sb-string" aria-hidden="true"></span>
									<span class="sb-face">
										{#if current.mode === 'part'}
											{@render partGlyph(option as DayPart, 'sb-glyph')}
										{/if}
										<span class="sb-text">{labelFor(option, current.mode)}</span>
									</span>
									{#if chosen}
										<span class="tw-check" aria-hidden="true">✓</span>
										{@render sparks('sb-burst')}
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Clockmaker picker (ck-) ───────────────────────────── -->
				<div
					class="tw-stage ck-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-mode={current.mode}
					data-hour={current.hour}
					data-part={current.part}
					data-answer={current.answer}
					data-answer-index={current.answerIndex}
					data-option-count={current.options.length}
					data-pick={pickIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ck-wall" aria-hidden="true">
							<span class="ck-shelf"></span>
							<span class="ck-mini ck-mini-1"><i></i></span>
							<span class="ck-mini ck-mini-2"><i></i></span>
							<span class="ck-mini ck-mini-3"><i></i></span>
							<span class="ck-mini ck-mini-4"><i></i></span>
							<span class="ck-gear ck-gear-1"></span>
							<span class="ck-gear ck-gear-2"></span>
						</div>
						<div class="ck-top">
							<div class="ck-alarm" class:ringing={correct}>
								<span class="ck-bell ck-bell-l" aria-hidden="true"></span>
								<span class="ck-bell ck-bell-r" aria-hidden="true"></span>
								<span class="ck-foot ck-foot-l" aria-hidden="true"></span>
								<span class="ck-foot ck-foot-r" aria-hidden="true"></span>
								<div class="ck-face">
									<ClockArt hour={current.hour} part={current.part} />
								</div>
							</div>
							<div class="ck-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
						</div>
						<div class="ck-bench">
							<div class="ck-picker" role="group" aria-label={promptText}>
								<button
									type="button"
									class="ck-arrow ck-prev"
									data-pick="prev"
									aria-label="Previous option"
									disabled={feedback !== null}
									onclick={() => nudge(-1)}
								>
									◀
								</button>
								<div
									class="ck-window"
									class:good={correct}
									class:wrong={wrongActive}
									data-kind={current.mode}
									data-value={pickValue}
									data-option-index={pickIndex}
									aria-live="polite"
								>
									{#if current.mode === 'part'}
										{@render partGlyph(pickValue as DayPart, 'ck-glyph')}
										<span class="ck-window-text">{labelFor(pickValue, current.mode)}</span>
									{:else}
										<span class="ck-medallion" aria-hidden="true">{pickValue}</span>
										<span class="ck-window-text">{labelFor(pickValue, current.mode)}</span>
									{/if}
									{#if correct}
										<span class="tw-check" aria-hidden="true">✓</span>
										{@render sparks('ck-burst')}
									{/if}
								</div>
								<button
									type="button"
									class="ck-arrow ck-next"
									data-pick="next"
									aria-label="Next option"
									disabled={feedback !== null}
									onclick={() => nudge(1)}
								>
									▶
								</button>
							</div>
							<div class="ck-foot-row">
								<span class="ck-dots" aria-hidden="true">
									{#each current.options as _, index (index)}
										<span class="ck-dot" class:on={index === pickIndex} data-dot={index}></span>
									{/each}
								</span>
								<button
									type="button"
									class="ck-confirm"
									class:good={correct}
									class:wrong={wrongActive}
									data-pick="confirm"
									disabled={feedback !== null}
									onclick={confirmPick}
								>
									{m.shapes_hint_this()}
								</button>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback tw-feedback"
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

	<section class="proto-tray" aria-label="Shared art in What time?">
		<h2>
			Shared art reused
			<small>
				<code>ClockArt</code> (three skies), <code>BunnyFace</code> (<code>face.happy</code>),
				<code>FruitArt</code> (<code>fruit.apple</code> + <code>fruit.watermelon</code> win card)
				and
				<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
				this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			{#each TRAY_CLOCKS as clock, index (clock.part)}
				<figure class="cue-item" data-cue="clock-{clock.part}">
					<span class="cue-art"><ClockArt hour={clock.hour} part={clock.part} /></span>
					<figcaption>
						<code>hour {clock.hour} · {clock.part}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
			<figure class="cue-item" data-cue="face-happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={3} /></span>
				<figcaption><code>face.happy</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit-apple">
				<span class="cue-art"><FruitArt fruit="apple" i={TRAY_INDEX[4]} /></span>
				<figcaption><code>fruit.apple</code><small class="cue-shared">shared</small></figcaption>
			</figure>
			<figure class="cue-item" data-cue="fruit-watermelon">
				<span class="cue-art"><FruitArt fruit="watermelon" i={TRAY_INDEX[5]} /></span>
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

	.tw-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.tw-pips .tw-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.tw-pips .tw-pip.full {
		transform: scale(1.12);
	}

	.tw-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.tw-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.tw-helper {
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

	.tw-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.tw-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	/* ── Shared stage, options, sparks, badge, bunny ───────────────────────── */
	.tw-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.tw-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.tw-opt {
		font: inherit;
		color: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.tw-opt:disabled {
		cursor: default;
	}

	.tw-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 8;
		pointer-events: none;
	}

	.tw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: tw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.tw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.tw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes tw-spark-fly {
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

	.tw-check {
		position: absolute;
		top: -0.5rem;
		right: -0.5rem;
		z-index: 9;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #ffffff;
		font-size: 0.85rem;
		font-weight: 800;
		line-height: 1;
		box-shadow: 0 0.2rem 0.45rem rgba(140, 90, 20, 0.28);
		pointer-events: none;
		animation: tw-badge-pop 320ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes tw-badge-pop {
		from {
			opacity: 0;
			transform: scale(0.4) rotate(-14deg);
		}
		to {
			opacity: 1;
			transform: scale(1) rotate(0deg);
		}
	}

	.tw-glyph {
		position: relative;
		flex: none;
		display: block;
		font-size: 1.9rem;
		width: 1em;
		height: 1em;
		border-radius: 50%;
		overflow: hidden;
		border: 2px solid rgba(255, 253, 247, 0.9);
		box-shadow: 0 0.12rem 0.28rem rgba(90, 55, 20, 0.22);
	}

	.tw-glyph i {
		position: absolute;
		display: block;
		left: 50%;
		top: 50%;
	}

	.tw-glyph-morning {
		background: linear-gradient(180deg, #ffc999 0%, #ffe9c4 58%, #9fd175 58% 100%);
	}

	.tw-glyph-morning i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffc04a 62%, #f08a3c);
		transform: translate(-50%, -46%);
	}

	.tw-glyph-day {
		background: linear-gradient(180deg, #8fd0ff 0%, #c8ebff 100%);
	}

	.tw-glyph-day i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c0, #ffd24a 62%, #f5a623);
		box-shadow: 0 0 0.22em rgba(255, 210, 74, 0.8);
		transform: translate(-50%, -54%);
	}

	.tw-glyph-night {
		background: linear-gradient(180deg, #27346a 0%, #3c4a86 100%);
	}

	.tw-glyph-night i {
		width: 0.44em;
		height: 0.44em;
		border-radius: 50%;
		background: #f4f1c8;
		box-shadow: inset -0.15em 0.04em 0 0 #2c3a70;
		transform: translate(-46%, -50%) rotate(-18deg);
	}

	.tw-glyph-night::after {
		content: '';
		position: absolute;
		top: 0.22em;
		right: 0.2em;
		width: 0.09em;
		height: 0.09em;
		border-radius: 50%;
		background: #fff3c4;
		box-shadow: -0.18em 0.14em 0 -0.01em #fff3c4;
	}

	.ct-bunny,
	.sb-bunny,
	.ck-bunny {
		pointer-events: none;
	}

	.ct-bunny :global(svg),
	.sb-bunny :global(svg),
	.ck-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-bunny.hop,
	.sb-bunny.hop,
	.ck-bunny.hop {
		animation: tw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes tw-bunny-hop {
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

	@keyframes tw-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(4deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes tw-sun-pulse {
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

	@keyframes tw-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes ck-gear-spin {
		from {
			transform: rotate(0deg);
		}
		to {
			transform: rotate(360deg);
		}
	}

	/* ── A — Meadow clock tower (ct-) ──────────────────────────────────────── */
	.ct-stage {
		padding: 0.5rem 0.6rem 0.85rem;
		background: linear-gradient(
			180deg,
			#9fd7fb 0%,
			#cdeeff 32%,
			#e9f8ff 45%,
			#c3e59a 54%,
			#8fc46e 100%
		);
	}

	.ct-stage[data-part='morning'] {
		background: linear-gradient(
			180deg,
			#f4ab74 0%,
			#ffd7ad 30%,
			#fff0d6 45%,
			#c9e59e 54%,
			#93c96f 100%
		);
	}

	.ct-stage[data-part='night'] {
		background: linear-gradient(
			180deg,
			#1f2a56 0%,
			#2f3d74 32%,
			#46548e 45%,
			#4a7458 54%,
			#3d684a 100%
		);
	}

	.ct-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.ct-scene::after {
		content: '';
		position: absolute;
		inset: 0;
		background: rgba(14, 22, 62, 0.32);
		opacity: 0;
		transition: opacity 240ms ease;
	}

	.ct-stage[data-part='night'] .ct-scene::after {
		opacity: 1;
	}

	.ct-sun {
		position: absolute;
		top: 0.85rem;
		right: 11%;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: tw-sun-pulse 3.6s ease-in-out infinite;
	}

	.ct-stage[data-part='morning'] .ct-sun {
		background: radial-gradient(circle at 40% 35%, #fff6c8, #ffb347 62%, #f08a3c);
		box-shadow: 0 0 1.8rem rgba(255, 170, 80, 0.75);
	}

	.ct-stage[data-part='night'] .ct-sun {
		background: radial-gradient(circle at 68% 42%, transparent 0 46%, #f4f1c8 48% 100%);
		box-shadow: 0 0 1.4rem rgba(244, 241, 200, 0.5);
	}

	.ct-star {
		position: absolute;
		width: 0.22rem;
		height: 0.22rem;
		border-radius: 50%;
		background: #fff6d6;
		opacity: 0;
		transition: opacity 240ms ease;
		animation: tw-star-twinkle 2.6s ease-in-out infinite;
	}

	.ct-stage[data-part='night'] .ct-star {
		opacity: 0.95;
	}

	.ct-star-1 {
		top: 1.1rem;
		left: 24%;
	}

	.ct-star-2 {
		top: 2.4rem;
		left: 38%;
		width: 0.16rem;
		height: 0.16rem;
		animation-delay: -0.8s;
	}

	.ct-star-3 {
		top: 1.7rem;
		right: 29%;
		animation-delay: -1.5s;
	}

	@keyframes tw-star-twinkle {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.35);
		}
	}

	.ct-cloud {
		position: absolute;
		width: 4rem;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		box-shadow:
			1.2rem 0.32rem 0 -0.18rem #ffffff,
			-1rem 0.34rem 0 -0.28rem #ffffff;
		animation: tw-cloud-drift 11s ease-in-out infinite alternate;
	}

	.ct-cloud-1 {
		top: 1.1rem;
		left: 27%;
	}

	.ct-cloud-2 {
		top: 2.55rem;
		right: 22%;
		width: 2.9rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.ct-stage[data-part='night'] .ct-cloud {
		opacity: 0.22;
	}

	.ct-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 43%;
		background: linear-gradient(#9fd175, #79b25a);
	}

	.ct-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.ct-hill-1 {
		bottom: 33%;
		left: -8%;
		width: 56%;
		height: 4.4rem;
		background: #b4dd8c;
	}

	.ct-hill-2 {
		bottom: 33%;
		right: -10%;
		width: 60%;
		height: 5rem;
		background: #9fd175;
	}

	.ct-bush {
		position: absolute;
		bottom: 2.3rem;
		width: 2.5rem;
		height: 1.25rem;
		border-radius: 999px 999px 0 0;
		background: #6ea84e;
		box-shadow: 0.85rem 0.3rem 0 -0.15rem #79b25a;
	}

	.ct-bush-1 {
		left: 6%;
	}

	.ct-bush-2 {
		right: 7%;
	}

	.ct-flower {
		position: absolute;
		z-index: 4;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.36rem 0 0 -0.1rem #ffffff,
			-0.36rem 0 0 -0.1rem #ffffff,
			0 0.36rem 0 -0.1rem #ffffff,
			0 -0.36rem 0 -0.1rem #ffffff;
		pointer-events: none;
	}

	.ct-flower-1 {
		left: 1.2rem;
		bottom: 0.55rem;
	}

	.ct-flower-2 {
		right: 1.3rem;
		bottom: 0.6rem;
	}

	.ct-tower {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		margin: 0 auto;
		padding-top: 1.95rem;
	}

	.ct-flag {
		position: absolute;
		top: 0;
		left: 50%;
		margin-left: -0.07rem;
		width: 0.14rem;
		height: 1.6rem;
		border-radius: 2px;
		background: #8f5b28;
		z-index: 3;
	}

	.ct-flag::after {
		content: '';
		position: absolute;
		left: 0.14rem;
		top: 0.06rem;
		width: 1.05rem;
		height: 0.62rem;
		background: #f5a623;
		clip-path: polygon(0 0, 100% 50%, 0 100%);
	}

	.ct-roof {
		position: relative;
		z-index: 2;
		width: 7rem;
		height: 2.4rem;
		background: linear-gradient(180deg, #ef6a61, #d84f48);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		box-shadow: 0 0.2rem 0.3rem rgba(80, 30, 20, 0.2);
	}

	.ct-body {
		position: relative;
		z-index: 2;
		margin-top: -0.15rem;
		padding: 0.5rem 0.55rem 0.5rem;
		border-radius: 0.5rem 0.5rem 0.95rem 0.95rem;
		background: repeating-linear-gradient(180deg, #efe4d3 0 0.95rem, #e2d3bc 0.95rem 1.05rem);
		border: 2px solid #b9a17f;
		border-top: none;
		box-shadow:
			0 0.35rem 0.6rem rgba(60, 40, 10, 0.25),
			inset 0 0.12rem 0 rgba(255, 255, 255, 0.5);
	}

	.ct-clock {
		width: 5.7rem;
		aspect-ratio: 1;
		border-radius: 0.65rem;
		overflow: hidden;
		border: 3px solid #8f5b28;
		background: #fff8ea;
		box-shadow:
			inset 0 0.1rem 0.3rem rgba(80, 50, 20, 0.25),
			0 0.15rem 0 rgba(255, 255, 255, 0.45);
	}

	.ct-clock :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ct-door {
		display: block;
		width: 1.5rem;
		height: 1.7rem;
		margin: 0.34rem auto 0;
		border-radius: 0.75rem 0.75rem 0.2rem 0.2rem;
		background: linear-gradient(180deg, #b97c42, #8f5b28);
		box-shadow: inset 0 0.1rem 0 rgba(255, 230, 190, 0.35);
	}

	.ct-bunny {
		position: absolute;
		z-index: 3;
		left: 1.5rem;
		bottom: 2.75rem;
		width: 4.1rem;
		height: 4.1rem;
	}

	.ct-plaques {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.55rem;
		margin-top: 0.6rem;
		padding: 0 0.2rem;
	}

	.ct-plaque {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 3.4rem;
		min-width: 3.4rem;
		padding: 0.38rem 0.85rem 0.38rem 0.5rem;
		border-radius: 1.05rem;
		border: 3px solid #c58a4d;
		background: linear-gradient(180deg, #fffaf0, #f7e5c6);
		box-shadow:
			0 0.3rem 0 #a86d34,
			0 0.45rem 0.8rem rgba(60, 35, 10, 0.24);
		font-weight: 800;
		font-size: 1.12rem;
		color: #5b3a1e;
		line-height: 1.15;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease,
			border-color 150ms ease,
			opacity 150ms ease;
	}

	.ct-plaque:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ct-plaque:disabled {
		opacity: 0.92;
	}

	.ct-plaque[data-kind='hour'] {
		padding: 0.38rem 0.9rem 0.38rem 0.5rem;
		font-size: 1.25rem;
	}

	.ct-plaque.good {
		opacity: 1;
		transform: translateY(-0.18rem) scale(1.03);
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffdf7, #ffe9c2);
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 #a86d34,
			0 0.5rem 1rem rgba(140, 90, 20, 0.28);
		animation: ct-opt-hop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
		z-index: 6;
	}

	.ct-plaque.wrong {
		opacity: 1;
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff8f7, #ffe3df);
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.42),
			0 0.3rem 0 #a86d34;
		animation: tw-wobble 420ms ease-in-out 1;
		z-index: 6;
	}

	@keyframes ct-opt-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-2deg);
		}
		68% {
			transform: translateY(0.02rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.03);
		}
	}

	.ct-glyph {
		font-size: 1.95rem;
	}

	.ct-medallion {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #ffe08a, #f5a623 62%, #d9871c);
		border: 2.5px solid #fffdf7;
		box-shadow: 0 0.16rem 0.3rem rgba(140, 90, 20, 0.3);
		color: #ffffff;
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 2px 0 rgba(140, 80, 10, 0.35);
	}

	.ct-opt-label {
		position: relative;
		z-index: 2;
		white-space: nowrap;
	}

	/* ── B — Balloon sky dial (sb-) ────────────────────────────────────────── */
	.sb-stage {
		padding: 0.45rem 0.5rem 0.75rem;
		background: linear-gradient(180deg, #b3defc 0%, #dff2ff 42%, #fff3dc 78%, #ffe5c2 100%);
	}

	.sb-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
	}

	.sb-sun {
		position: absolute;
		top: 0.85rem;
		right: 10%;
		width: 2.7rem;
		height: 2.7rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.6rem rgba(255, 210, 74, 0.65);
		animation: tw-sun-pulse 3.6s ease-in-out infinite;
	}

	.sb-cloud {
		position: absolute;
		width: 3.8rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.88;
		box-shadow:
			1.15rem 0.3rem 0 -0.18rem #ffffff,
			-0.95rem 0.32rem 0 -0.28rem #ffffff;
		animation: tw-cloud-drift 12s ease-in-out infinite alternate;
	}

	.sb-cloud-1 {
		top: 2.1rem;
		left: 24%;
	}

	.sb-cloud-2 {
		bottom: 1.2rem;
		right: 8%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.sb-bird {
		position: absolute;
		width: 1.1rem;
		height: 0.6rem;
		animation: sb-bird-glide 6.5s ease-in-out infinite alternate;
	}

	.sb-bird::before,
	.sb-bird::after {
		content: '';
		position: absolute;
		top: 0.2rem;
		width: 0.58rem;
		height: 0.14rem;
		border-radius: 999px;
		background: #5d7ea3;
	}

	.sb-bird::before {
		left: 0;
		transform: rotate(24deg);
	}

	.sb-bird::after {
		right: 0;
		transform: rotate(-24deg);
	}

	.sb-bird-1 {
		top: 1.5rem;
		left: 46%;
	}

	.sb-bird-2 {
		top: 3rem;
		left: 38%;
		transform: scale(0.75);
		animation-delay: -2.4s;
		animation-duration: 8s;
	}

	@keyframes sb-bird-glide {
		from {
			translate: -0.7rem 0;
		}
		to {
			translate: 1.2rem -0.35rem;
		}
	}

	.sb-bunny {
		position: absolute;
		z-index: 1;
		top: 0.45rem;
		left: 0.55rem;
		width: clamp(2.6rem, 9vw, 3.3rem);
		aspect-ratio: 1;
	}

	.sb-orbit {
		position: relative;
		z-index: 2;
		height: clamp(20rem, 50vw, 23rem);
		margin-top: 0.2rem;
	}

	.sb-dial {
		position: absolute;
		left: 50%;
		top: 50%;
		width: clamp(9rem, 34vw, 13.2rem);
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: conic-gradient(
			from -90deg,
			#ffcf8a 0deg 120deg,
			#8fd0ff 120deg 240deg,
			#4b5b9c 240deg 360deg
		);
		box-shadow:
			0 0 0 0.34rem #fffdf7,
			0 0.55rem 1.2rem rgba(50, 65, 110, 0.28);
		display: grid;
		place-items: center;
		z-index: 2;
	}

	.sb-ring {
		position: absolute;
		inset: 4%;
		border-radius: 50%;
		border: 2px dashed rgba(255, 255, 255, 0.5);
		pointer-events: none;
	}

	.sb-bead {
		position: absolute;
		width: 0.88rem;
		height: 0.88rem;
		margin: -0.44rem 0 0 -0.44rem;
		border-radius: 50%;
		border: 2px solid rgba(255, 253, 247, 0.9);
		box-shadow: 0 0.14rem 0.3rem rgba(40, 45, 80, 0.3);
		animation: sb-bead-pulse 2.8s ease-in-out infinite;
		pointer-events: none;
	}

	.sb-bead-1 {
		left: 82.9%;
		top: 31%;
		background: #ffb36b;
	}

	.sb-bead-2 {
		left: 50%;
		top: 88%;
		background: #ffe066;
		animation-delay: -0.9s;
	}

	.sb-bead-3 {
		left: 17.1%;
		top: 31%;
		background: #dfe4ff;
		animation-delay: -1.8s;
	}

	@keyframes sb-bead-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.22);
		}
	}

	.sb-hub {
		position: relative;
		width: 62%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: #fffdf7;
		border: 3px solid #f0dfc8;
		display: grid;
		place-items: center;
		overflow: hidden;
		box-shadow: inset 0 0.1rem 0.4rem rgba(90, 60, 30, 0.14);
	}

	.sb-hub :global(svg) {
		display: block;
		width: 86%;
		height: 86%;
		border-radius: 22%;
	}

	.sb-balloon {
		position: absolute;
		left: var(--bx, 50%);
		top: var(--by, 50%);
		transform: translate(-50%, -50%);
		width: clamp(3.9rem, 15vw, 5.3rem);
		height: clamp(4.75rem, 18.3vw, 6.45rem);
		padding: 0;
		border: none;
		background: transparent;
		z-index: 4;
		display: grid;
		place-items: center;
		transition:
			transform 160ms ease,
			opacity 150ms ease;
	}

	.sb-balloon:disabled {
		opacity: 0.94;
	}

	.sb-skin {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: calc(100% - 1.2rem);
		border-radius: 50% 50% 48% 48% / 46% 46% 56% 56%;
		border: 3px solid rgba(255, 253, 247, 0.9);
		background: radial-gradient(circle at 34% 28%, #ffe08a, #f5a623 62%, #d9871c);
		box-shadow:
			0 0.3rem 0.6rem rgba(60, 70, 110, 0.26),
			inset -0.25rem -0.35rem 0.55rem rgba(120, 70, 10, 0.24),
			inset 0.2rem 0.25rem 0.4rem rgba(255, 255, 255, 0.35);
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.sb-balloon[data-kind='part'][data-option='morning'] .sb-skin {
		background: radial-gradient(circle at 34% 28%, #ffe6c7, #ffb36b 58%, #ee863a);
	}

	.sb-balloon[data-kind='part'][data-option='day'] .sb-skin {
		background: radial-gradient(circle at 34% 28%, #d4efff, #6fb9ee 58%, #3f8fd6);
	}

	.sb-balloon[data-kind='part'][data-option='night'] .sb-skin {
		background: radial-gradient(circle at 34% 28%, #98a4e2, #4d5da4 58%, #2c3a72);
	}

	.sb-knot {
		position: absolute;
		left: 50%;
		top: calc(100% - 1.55rem);
		width: 0.55rem;
		height: 0.5rem;
		margin-left: -0.275rem;
		background: #c98f4d;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
	}

	.sb-string {
		position: absolute;
		left: 50%;
		top: calc(100% - 1.08rem);
		width: 2px;
		height: 1.08rem;
		margin-left: -1px;
		border-radius: 2px;
		background: linear-gradient(#b98a5a, rgba(185, 138, 90, 0));
	}

	.sb-face {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		bottom: 1.2rem;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		padding: 0.25rem 0.3rem;
		pointer-events: none;
	}

	.sb-glyph {
		font-size: 1.5rem;
	}

	.sb-text {
		color: #ffffff;
		font-weight: 800;
		font-size: clamp(0.76rem, 3vw, 0.98rem);
		line-height: 1.08;
		text-align: center;
		text-shadow: 0 1px 2px rgba(40, 25, 10, 0.5);
		overflow-wrap: anywhere;
	}

	.sb-balloon[data-kind='hour'] .sb-text {
		font-size: clamp(1.45rem, 5.6vw, 1.85rem);
		text-shadow: 0 2px 0 rgba(140, 80, 10, 0.4);
	}

	.sb-balloon.good {
		z-index: 7;
		transform: translate(-50%, -58%) scale(1.08);
		animation: sb-balloon-pop 760ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.sb-balloon.good .sb-skin {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem #f5a623,
			0 0 0 0.42rem rgba(245, 166, 35, 0.34),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.26),
			inset -0.25rem -0.35rem 0.55rem rgba(120, 70, 10, 0.2);
	}

	.sb-balloon.wrong {
		z-index: 7;
		animation: tw-wobble 420ms ease-in-out 1;
	}

	.sb-balloon.wrong .sb-skin {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.22rem #e4574f,
			0 0 0 0.4rem rgba(228, 87, 79, 0.28),
			0 0.3rem 0.6rem rgba(60, 70, 110, 0.26);
	}

	@keyframes sb-balloon-pop {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		34% {
			transform: translate(-50%, -62%) scale(1.13) rotate(-3deg);
		}
		66% {
			transform: translate(-50%, -56%) scale(0.99) rotate(2deg);
		}
		100% {
			transform: translate(-50%, -58%) scale(1.08) rotate(0deg);
		}
	}

	.sb-balloon .tw-burst {
		left: 50%;
		top: calc(50% - 0.6rem);
	}

	.sb-balloon .tw-check {
		top: 0;
		right: -0.1rem;
	}

	/* ── C — Clockmaker picker (ck-) ───────────────────────────────────────── */
	.ck-stage {
		padding: 0.45rem 0.6rem 0.8rem;
		background: linear-gradient(180deg, #f0d3a8, #dcb180 55%, #c99a63);
	}

	.ck-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		overflow: hidden;
		background:
			repeating-linear-gradient(90deg, rgba(150, 95, 40, 0.16) 0 2px, transparent 2px 3.4rem),
			linear-gradient(180deg, #f2d7ae 0%, #e5bf8e 58%, #d2a069 100%);
	}

	.ck-wall::after {
		content: '';
		position: absolute;
		inset: 0;
		background:
			radial-gradient(ellipse at 50% 34%, rgba(255, 246, 225, 0.5), transparent 62%),
			linear-gradient(180deg, transparent 60%, rgba(90, 50, 15, 0.2) 100%);
	}

	.ck-shelf {
		position: absolute;
		top: 5.05rem;
		left: 3.5%;
		right: 3.5%;
		height: 0.42rem;
		border-radius: 0.21rem;
		background: linear-gradient(180deg, #c58a4d, #9c6630);
		box-shadow: 0 0.22rem 0.32rem rgba(70, 40, 10, 0.28);
	}

	.ck-mini {
		position: absolute;
		top: 3.25rem;
		width: 1.8rem;
		height: 1.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #fffdf7, #f3e3c8);
		border: 2.5px solid #b97c42;
		box-shadow: 0 0.16rem 0.25rem rgba(70, 40, 10, 0.26);
	}

	.ck-mini i {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2px;
		height: 0.55rem;
		margin-left: -1px;
		border-radius: 2px;
		background: #4a2c2a;
		transform-origin: 50% 100%;
		transform: translateY(-100%) rotate(35deg);
	}

	.ck-mini-1 {
		left: 9%;
	}

	.ck-mini-2 {
		left: 21%;
	}

	.ck-mini-2 i {
		transform: translateY(-100%) rotate(140deg);
	}

	.ck-mini-3 {
		right: 9%;
	}

	.ck-mini-3 i {
		transform: translateY(-100%) rotate(-40deg);
	}

	.ck-mini-4 {
		right: 21%;
	}

	.ck-mini-4 i {
		transform: translateY(-100%) rotate(80deg);
	}

	.ck-gear {
		position: absolute;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		border: 0.34rem dashed #b97c42;
		opacity: 0.5;
		animation: ck-gear-spin 14s linear infinite;
	}

	.ck-gear::before {
		content: '';
		position: absolute;
		inset: 0.48rem;
		border-radius: 50%;
		border: 0.24rem solid #b97c42;
	}

	.ck-gear-1 {
		top: 7.6rem;
		left: 6%;
	}

	.ck-gear-2 {
		top: 7.5rem;
		right: 6%;
		width: 1.7rem;
		height: 1.7rem;
		border-width: 0.26rem;
		animation-direction: reverse;
		animation-duration: 10s;
	}

	.ck-gear-2::before {
		inset: 0.32rem;
		border-width: 0.18rem;
	}

	.ck-top {
		position: relative;
		z-index: 2;
		height: clamp(10.6rem, 38vw, 12.2rem);
		display: flex;
		justify-content: center;
		align-items: flex-start;
	}

	.ck-alarm {
		position: relative;
		margin-top: 1.7rem;
		width: clamp(8rem, 29vw, 10rem);
		aspect-ratio: 1 / 1.03;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 28%, #ffcf6e, #f5a623 52%, #d9871c);
		border: 0.32rem solid #fffdf7;
		box-shadow:
			0 0 0 0.2rem #c98f4d,
			0 0.5rem 0.9rem rgba(90, 50, 15, 0.32),
			inset 0 -0.3rem 0.6rem rgba(150, 80, 10, 0.3);
		display: grid;
		place-items: center;
	}

	.ck-alarm.ringing {
		animation: ck-ring 700ms ease-in-out 1;
	}

	@keyframes ck-ring {
		0%,
		100% {
			transform: rotate(0deg) translateY(0);
		}
		15% {
			transform: rotate(-4deg) translateY(-0.16rem);
		}
		35% {
			transform: rotate(3.5deg) translateY(-0.08rem);
		}
		55% {
			transform: rotate(-3deg) translateY(-0.12rem);
		}
		75% {
			transform: rotate(2deg) translateY(0);
		}
	}

	.ck-face {
		width: 68%;
		aspect-ratio: 1;
		border-radius: 50%;
		overflow: hidden;
		background: #fff8ea;
		box-shadow:
			0 0 0 0.2rem #fffdf7,
			0 0.25rem 0.5rem rgba(60, 35, 10, 0.3);
	}

	.ck-face :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ck-bell {
		position: absolute;
		top: -1.15rem;
		width: 2.7rem;
		height: 2.1rem;
		border-radius: 999px 999px 0 0;
		background: radial-gradient(circle at 40% 30%, #ffd98a, #e9a13a 60%, #c98f4d);
		border: 3px solid #fffdf7;
		box-shadow: 0 0.16rem 0.3rem rgba(90, 50, 15, 0.25);
	}

	.ck-bell-l {
		left: -0.15rem;
		transform: rotate(-28deg);
		transform-origin: 50% 100%;
	}

	.ck-bell-r {
		right: -0.15rem;
		transform: rotate(28deg);
		transform-origin: 50% 100%;
	}

	.ck-foot {
		position: absolute;
		bottom: -0.6rem;
		width: 1.1rem;
		height: 0.85rem;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		background: #a86d34;
		box-shadow: 0 0.12rem 0.2rem rgba(60, 35, 10, 0.28);
	}

	.ck-foot-l {
		left: 1.1rem;
		transform: rotate(-16deg);
	}

	.ck-foot-r {
		right: 1.1rem;
		transform: rotate(16deg);
	}

	.ck-bunny {
		position: absolute;
		z-index: 3;
		right: 0.7rem;
		bottom: 0.15rem;
		width: clamp(2.9rem, 10vw, 3.8rem);
		aspect-ratio: 1;
	}

	.ck-bench {
		position: relative;
		z-index: 3;
		margin-top: 0.45rem;
		padding: 0.7rem 0.6rem 0.72rem;
		border-radius: 1.1rem;
		border: 2px solid rgba(255, 238, 210, 0.35);
		background: linear-gradient(180deg, #d9a363, #b97c42 62%, #a56a34);
		box-shadow:
			0 0.34rem 0 #8a5726,
			0 0.55rem 0.9rem rgba(60, 35, 10, 0.26),
			inset 0 0.14rem 0 rgba(255, 238, 210, 0.38);
	}

	.ck-picker {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
	}

	.ck-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		padding: 0;
		border-radius: 50%;
		border: 3px solid #fffdf7;
		background: radial-gradient(circle at 36% 30%, #ffe08a, #f5a623 60%, #d9871c);
		color: #ffffff;
		font: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		box-shadow:
			0 0.24rem 0 #a86d34,
			0 0.35rem 0.5rem rgba(60, 35, 10, 0.28);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			opacity 140ms ease;
	}

	.ck-arrow:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ck-arrow:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 0.08rem 0 #a86d34;
	}

	.ck-arrow:disabled {
		opacity: 0.55;
		cursor: default;
	}

	.ck-window {
		position: relative;
		flex: 1 1 auto;
		min-width: 0;
		max-width: 14.5rem;
		min-height: 4.05rem;
		padding: 0.32rem 0.65rem;
		border-radius: 0.9rem;
		border: 3px solid #a86d34;
		background: linear-gradient(180deg, #fffdf7, #f7ecd6);
		box-shadow:
			inset 0 0.18rem 0.35rem rgba(90, 50, 15, 0.2),
			0 0.2rem 0 rgba(255, 240, 215, 0.22);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		transition:
			border-color 160ms ease,
			box-shadow 160ms ease,
			background 160ms ease;
	}

	.ck-window.good {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fffaf0, #ffe9c2);
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.55),
			0 0 1.2rem rgba(245, 166, 35, 0.5),
			inset 0 0.18rem 0.35rem rgba(90, 50, 15, 0.12);
		animation: ck-window-pop 700ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ck-window.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #fff6f4, #ffe3df);
		box-shadow:
			0 0 0 0.2rem rgba(228, 87, 79, 0.45),
			0 0 0.9rem rgba(228, 87, 79, 0.35);
		animation: tw-wobble 420ms ease-in-out 1;
	}

	@keyframes ck-window-pop {
		0% {
			transform: scale(1);
		}
		36% {
			transform: scale(1.07) rotate(-1.5deg);
		}
		68% {
			transform: scale(0.99) rotate(1deg);
		}
		100% {
			transform: scale(1.03) rotate(0deg);
		}
	}

	.ck-window-text {
		font-size: clamp(1.15rem, 4.4vw, 1.4rem);
		font-weight: 800;
		color: var(--ink);
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.ck-glyph {
		font-size: 2.1rem;
	}

	.ck-medallion {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 30%, #ffe08a, #f5a623 62%, #d9871c);
		border: 3px solid #fffdf7;
		box-shadow: 0 0.16rem 0.3rem rgba(140, 90, 20, 0.3);
		color: #ffffff;
		font-weight: 800;
		font-size: 1.5rem;
		line-height: 1;
		text-shadow: 0 2px 0 rgba(140, 80, 10, 0.35);
	}

	.ck-window .tw-check {
		top: -0.65rem;
		right: -0.55rem;
	}

	.ck-window .tw-burst {
		left: 50%;
		top: 50%;
	}

	.ck-foot-row {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-wrap: wrap;
		gap: 0.65rem;
		margin-top: 0.6rem;
	}

	.ck-dots {
		display: flex;
		gap: 0.32rem;
	}

	.ck-dot {
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.42);
		border: 1px solid rgba(90, 50, 15, 0.3);
		transition:
			background-color 160ms ease,
			transform 160ms ease;
	}

	.ck-dot.on {
		background: #ffe08a;
		transform: scale(1.15);
		box-shadow: 0 0 0 2px rgba(255, 224, 138, 0.35);
	}

	.ck-confirm {
		min-height: 3.15rem;
		padding: 0.42rem 1.5rem;
		border-radius: 999px;
		border: 3px solid #fffdf7;
		background: linear-gradient(180deg, #ffd36b, #f5a623 60%, #e08e12);
		color: #4a2c1a;
		font: inherit;
		font-size: 1.22rem;
		font-weight: 800;
		letter-spacing: 0.01em;
		line-height: 1.15;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		box-shadow:
			0 0.28rem 0 #a86d34,
			0 0.42rem 0.7rem rgba(60, 35, 10, 0.28);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 160ms ease,
			color 160ms ease;
	}

	.ck-confirm:hover:not(:disabled) {
		transform: translateY(-2px);
	}

	.ck-confirm:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 0.08rem 0 #a86d34;
	}

	.ck-confirm:disabled {
		cursor: default;
	}

	.ck-confirm.good {
		background: linear-gradient(180deg, #b6e3a8, #6fbe6c 62%, #4f9e55);
		color: #173e1c;
		box-shadow:
			0 0 0 0.2rem #5da85f,
			0 0.28rem 0 #3f7f45,
			0 0.42rem 0.8rem rgba(50, 110, 55, 0.3);
		animation: ck-confirm-pop 700ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.ck-confirm.wrong {
		background: linear-gradient(180deg, #ffb3ad, #ec7a72 62%, #d4554c);
		color: #4a1c18;
		box-shadow:
			0 0 0 0.2rem #e4574f,
			0 0.28rem 0 #9c3a33;
		animation: tw-wobble 420ms ease-in-out 1;
	}

	@keyframes ck-confirm-pop {
		0% {
			transform: scale(1);
		}
		40% {
			transform: scale(1.09) translateY(-0.14rem);
		}
		70% {
			transform: scale(0.98);
		}
		100% {
			transform: scale(1.03) translateY(-0.06rem);
		}
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.tw-win-art {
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

	.tw-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.tw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.tw-win-stars span:nth-child(2) {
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

		.tw-prompt {
			font-size: 1.3rem;
		}

		.tw-hint {
			font-size: 0.84rem;
		}

		.tw-helper {
			font-size: 0.82rem;
		}

		.tw-stage {
			border-radius: 1.15rem;
		}

		.tw-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		/* A */
		.ct-stage {
			padding: 0.35rem 0.4rem 0.65rem;
		}

		.ct-tower {
			padding-top: 1.55rem;
		}

		.ct-flag {
			height: 1.25rem;
		}

		.ct-flag::after {
			width: 0.85rem;
			height: 0.5rem;
		}

		.ct-roof {
			width: 5.6rem;
			height: 1.95rem;
		}

		.ct-body {
			padding: 0.4rem 0.42rem 0.4rem;
		}

		.ct-clock {
			width: 4.7rem;
			border-width: 2.5px;
		}

		.ct-door {
			width: 1.25rem;
			height: 1.4rem;
			margin-top: 0.26rem;
		}

		.ct-bunny {
			left: 0.55rem;
			bottom: 2.5rem;
			width: 3.2rem;
			height: 3.2rem;
		}

		.ct-sun {
			top: 0.55rem;
			right: 8%;
			width: 2.1rem;
			height: 2.1rem;
		}

		.ct-cloud {
			width: 2.9rem;
			height: 0.8rem;
		}

		.ct-cloud-1 {
			top: 0.75rem;
			left: 24%;
		}

		.ct-cloud-2 {
			top: 1.85rem;
			right: 20%;
			width: 2.1rem;
			height: 0.62rem;
		}

		.ct-plaques {
			gap: 0.45rem;
			margin-top: 0.5rem;
			padding: 0;
		}

		.ct-plaque {
			min-height: 3.25rem;
			padding: 0.32rem 0.66rem 0.32rem 0.4rem;
			gap: 0.35rem;
			font-size: 1rem;
			border-radius: 0.9rem;
		}

		.ct-plaque[data-kind='hour'] {
			padding: 0.32rem 0.72rem 0.32rem 0.4rem;
			font-size: 1.12rem;
		}

		.ct-glyph {
			font-size: 1.7rem;
		}

		.ct-medallion {
			width: 1.9rem;
			height: 1.9rem;
			font-size: 1.1rem;
		}

		/* B */
		.sb-stage {
			padding: 0.35rem 0.3rem 0.55rem;
		}

		.sb-sun {
			top: 0.55rem;
			right: 7%;
			width: 2rem;
			height: 2rem;
		}

		.sb-cloud {
			width: 2.8rem;
			height: 0.8rem;
		}

		.sb-cloud-1 {
			top: 1.4rem;
			left: 30%;
		}

		.sb-cloud-2 {
			bottom: 0.7rem;
			right: 5%;
			width: 2.2rem;
			height: 0.62rem;
		}

		.sb-bird-1 {
			top: 1rem;
			left: 48%;
		}

		.sb-bird-2 {
			top: 2.2rem;
			left: 40%;
		}

		.sb-bunny {
			top: 0.35rem;
			left: 0.4rem;
			width: 2.55rem;
		}

		.sb-orbit {
			height: 19.5rem;
		}

		.sb-dial {
			width: 9rem;
		}

		.sb-bead {
			width: 0.68rem;
			height: 0.68rem;
			margin: -0.34rem 0 0 -0.34rem;
		}

		.sb-balloon {
			width: 3.95rem;
			height: 4.8rem;
		}

		.sb-skin {
			height: calc(100% - 1.05rem);
		}

		.sb-face {
			bottom: 1.05rem;
			padding: 0.2rem 0.22rem;
		}

		.sb-glyph {
			font-size: 1.35rem;
		}

		.sb-knot {
			top: calc(100% - 1.4rem);
		}

		.sb-string {
			top: calc(100% - 0.98rem);
			height: 0.98rem;
		}

		/* C */
		.ck-stage {
			padding: 0.35rem 0.4rem 0.65rem;
		}

		.ck-shelf {
			top: 4.45rem;
		}

		.ck-mini {
			top: 2.8rem;
			width: 1.55rem;
			height: 1.55rem;
		}

		.ck-mini-1 {
			left: 7%;
		}

		.ck-mini-2 {
			left: 19%;
		}

		.ck-mini-3 {
			right: 7%;
		}

		.ck-mini-4 {
			right: 19%;
		}

		.ck-gear-1 {
			top: 6.5rem;
			left: 4%;
			width: 1.8rem;
			height: 1.8rem;
		}

		.ck-gear-2 {
			top: 6.4rem;
			right: 4%;
			width: 1.4rem;
			height: 1.4rem;
		}

		.ck-top {
			height: 9.9rem;
		}

		.ck-alarm {
			margin-top: 1.5rem;
			width: 7.9rem;
		}

		.ck-bell {
			top: -1rem;
			width: 2.2rem;
			height: 1.75rem;
		}

		.ck-foot {
			bottom: -0.5rem;
			width: 0.9rem;
			height: 0.7rem;
		}

		.ck-foot-l {
			left: 0.85rem;
		}

		.ck-foot-r {
			right: 0.85rem;
		}

		.ck-bunny {
			right: 0.35rem;
			bottom: 0.1rem;
			width: 2.7rem;
		}

		.ck-bench {
			margin-top: 0.4rem;
			padding: 0.55rem 0.45rem 0.6rem;
		}

		.ck-picker {
			gap: 0.35rem;
		}

		.ck-arrow {
			width: 2.9rem;
			height: 2.9rem;
			font-size: 0.95rem;
		}

		.ck-window {
			min-height: 3.6rem;
			padding: 0.25rem 0.45rem;
			gap: 0.32rem;
		}

		.ck-glyph {
			font-size: 1.75rem;
		}

		.ck-medallion {
			width: 2.1rem;
			height: 2.1rem;
			font-size: 1.28rem;
		}

		.ck-foot-row {
			gap: 0.45rem;
			margin-top: 0.5rem;
		}

		.ck-confirm {
			padding: 0.36rem 1.15rem;
			font-size: 1.08rem;
			min-height: 3.1rem;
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
		.proto-shell :global(.idle-pulse),
		.proto-shell :global(.idle-bob-btn),
		.ct-sun,
		.ct-cloud,
		.ct-star,
		.ct-bunny.hop,
		.ct-plaque.good,
		.ct-plaque.wrong,
		.sb-sun,
		.sb-cloud,
		.sb-bird,
		.sb-bead,
		.sb-bunny.hop,
		.sb-balloon.good,
		.sb-balloon.wrong,
		.ck-gear,
		.ck-bunny.hop,
		.ck-alarm.ringing,
		.ck-window.good,
		.ck-window.wrong,
		.ck-confirm.good,
		.ck-confirm.wrong,
		.tw-win-art,
		.tw-win-cue :global(svg),
		.tw-burst,
		.tw-spark,
		.tw-check {
			animation: none !important;
		}

		.tw-burst {
			display: none !important;
		}

		.ct-bunny.hop,
		.sb-bunny.hop,
		.ck-bunny.hop,
		.ck-alarm.ringing,
		.ck-window.good,
		.ck-window.wrong,
		.ck-confirm.good,
		.ck-confirm.wrong,
		.ct-plaque.wrong,
		.tw-check {
			transform: none !important;
		}

		.ct-plaque.good {
			transform: translateY(-0.18rem) scale(1.03) !important;
		}

		.sb-balloon.good {
			transform: translate(-50%, -58%) scale(1.08) !important;
		}
	}
</style>
