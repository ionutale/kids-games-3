<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Months of the year redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), validated against MONTHS_LEVELS +
	 * pickRounds + YEAR_MONTHS in months-prototype.ts:
	 *   A Month train (tr-) — sunny station; tap a month carriage tile.
	 *   B Seasons garden wheel (gw-) — garden year wheel; pick a month seed, then plant
	 *     it in the open spot on the wheel (tap seed then spot, or drag).
	 *   C Calendar wall (cw-) — cozy wall calendar; flip month cards with arrows, press Yes!.
	 * Reuses localized month labels from the real page, FruitArt (apple + watermelon in
	 * the win frame), BunnyFace (face.happy) and Confetti. No new art keys or messages.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		SEASON_MESSAGE_KEY,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		TOTAL_MONTHS,
		WHEEL_STATIONS,
		isPrototypeKey,
		mechanicConfig,
		monthNumber,
		seasonForMonth,
		type MonthsDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey,
		type SeasonId
	} from '#lib/months-prototype.js';
	import { MAX_MONTHS_LEVEL, type MonthId } from '#lib/months.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-1.9rem', y: '-1.4rem', r: '-25deg', d: 0 },
		{ x: '1.7rem', y: '-1.6rem', r: '20deg', d: 40 },
		{ x: '-1.8rem', y: '1.1rem', r: '15deg', d: 80 },
		{ x: '1.9rem', y: '1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.8rem', r: '-10deg', d: 55 }
	] as const;
	const RINGS = [0, 1, 2] as const;
	const BOOKS = [0, 1, 2, 3] as const;
	const LEAVES = [0, 1, 2] as const;
	const CAL_DOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/months', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<number | null>(null);
	let wrongIndex = $state<number | null>(null);
	let misses = $state(0);
	/** B: selected month seed index in the tray. */
	let selected = $state<number | null>(null);
	/** C: active month card index in the carousel. */
	let cardIndex = $state(0);
	/** B: pointer drag of a month seed onto the open spot. */
	let drag = $state<{
		index: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		moved: boolean;
	} | null>(null);
	let suppressClickIndex: number | null = null;

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const words = $derived(
		(key: string) => (m as unknown as Record<string, () => string>)[key]?.() ?? ''
	);

	function labelFor(month: MonthId): string {
		return words(`month_${month}`);
	}

	function seasonName(season: SeasonId): string {
		return words(SEASON_MESSAGE_KEY[season]);
	}

	const promptText = $derived(current.mode === 'next' ? m.months_prompt() : m.months_fill_prompt());
	const hintText = $derived(current.mode === 'next' ? m.months_hint() : m.months_fill_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? active.helperWrong : active.helperIdle
	);
	const coachText = $derived(
		drag?.moved ? m.months_drop() : selected !== null ? m.months_tap_slot() : m.months_drag()
	);
	const lastShown = $derived(current.shown[current.shown.length - 1] ?? 'jan');
	const answerSeason = $derived(seasonForMonth(current.answer));
	const blankNumber = $derived(monthNumber(current.answer));

	type StationState = 'shown' | 'fixed' | 'blank' | 'target' | 'future';

	function stationState(month: MonthId): StationState {
		if (current.mode === 'next') {
			if (current.answer === month) return 'target';
			return current.shown.includes(month) ? 'shown' : 'future';
		}
		if (current.blank === month) return 'target';
		return current.blanks.includes(month) ? 'blank' : 'fixed';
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
		wrongIndex = null;
		misses = 0;
		selected = null;
		cardIndex = 0;
		drag = null;
		suppressClickIndex = null;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function answer(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (index < 0 || index >= current.options.length) return;
		if (current.options[index] === current.answer) {
			picked = index;
			wrongIndex = null;
			selected = null;
			drag = null;
			feedback = 'correct';
			playSfx('correct');
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongIndex = null;
				selected = null;
				cardIndex = 0;
				drag = null;
				suppressClickIndex = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = index;
			wrongIndex = index;
			selected = null;
			drag = null;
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

	// ── B — seed selection + pointer drag ───────────────────────────────────
	function selectSeed(index: number): void {
		if (!alive || done || feedback !== null) return;
		selected = selected === index ? null : index;
	}

	function onSeedClick(index: number): void {
		if (suppressClickIndex !== null) {
			const skip = suppressClickIndex === index;
			suppressClickIndex = null;
			if (skip) return;
		}
		selectSeed(index);
	}

	function onSeedPointerDown(index: number, event: PointerEvent): void {
		if (!alive || done || feedback !== null || event.button !== 0) return;
		drag = {
			index,
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			moved: false
		};
	}

	function onWindowPointerMove(event: PointerEvent): void {
		if (!drag) return;
		if (!alive || done || feedback !== null) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		const moved = drag.moved || Math.hypot(dx, dy) >= 8;
		if (moved) {
			if (!drag.moved) selected = drag.index;
			event.preventDefault();
		}
		drag = { ...drag, x: event.clientX, y: event.clientY, moved };
	}

	function onWindowPointerUp(event: PointerEvent): void {
		if (!drag) return;
		const currentDrag = drag;
		drag = null;
		if (!currentDrag.moved) return;
		suppressClickIndex = currentDrag.index;
		if (!alive || done || feedback !== null) return;
		const hit = document.elementFromPoint(event.clientX, event.clientY);
		const spot = hit instanceof Element ? hit.closest('.gw-spot') : null;
		if (spot) answer(currentDrag.index);
	}

	function onWindowPointerCancel(): void {
		drag = null;
	}

	function placeSeed(): void {
		if (!alive || done || feedback !== null || selected === null) return;
		answer(selected);
	}

	// ── C — card stepper + confirm ──────────────────────────────────────────
	function stepCard(delta: number): void {
		if (!alive || done || feedback !== null) return;
		const length = current.options.length;
		cardIndex = (cardIndex + delta + length) % length;
	}

	function pickCard(index: number): void {
		if (!alive || done || feedback !== null) return;
		cardIndex = index;
	}

	function confirmCard(): void {
		if (!alive || done || feedback !== null) return;
		answer(cardIndex);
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
		drag = null;
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: MonthsDemoBoard): string {
		if (b.mode === 'next') {
			return `Board ${b.id} Level ${b.level} / next / shown ${b.shown.map(labelFor).join(' ')} / ${b.options.length} options · answer ${labelFor(b.answer)} (#${b.answerIndex + 1})`;
		}
		return `Board ${b.id} Level ${b.level} / fill / blank ${monthNumber(b.answer)} ${labelFor(b.answer)} / ${b.blanks.length} blanks / tray ${b.options.length}${b.decoy ? ' (+1 decoy)' : ''} (#${b.answerIndex + 1})`;
	}

	const statePanel = $derived.by(() => {
		const boardText = done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`;
		const promptSummary = done
			? '—'
			: current.mode === 'next'
				? `next · ${current.shown.map(labelFor).join(', ')} → ? · ${current.options.length} options`
				: `fill · spot ${blankNumber} of ${TOTAL_MONTHS} · ${current.blanks.length} blanks · tray ${current.options.length}`;
		const completed = done ? '—' : correct ? '1 / 1' : '0 / 1';
		const choice = (() => {
			if (done || picked === null) return '—';
			const chosen = current.options[picked];
			if (correct) return `${labelFor(chosen)} ✓`;
			if (wrongActive) return `Picked ${labelFor(chosen)} · not ${labelFor(current.answer)}`;
			return '—';
		})();
		const result = done ? 'done' : (feedback ?? 'idle');
		return {
			mechanic: active.label,
			board: boardText,
			prompt: promptSummary,
			completed,
			choice,
			result,
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="opt-burst months-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="opt-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="months-done proto-done" data-mechanic={cfg.key}>
		<Confetti />
		<p class="months-done-kicker">
			{cfg.doneTitle}
			<span>· {cfg.doneSubtitle}</span>
		</p>
		<div class="months-win-art" aria-hidden="true">
			<span class="months-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="months-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{m.levelComplete()}</h2>
		<p>{m.cheer()}</p>
		<div class="months-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>{m.replay()}</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Months of the year redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="months-shell proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Months of the year — mechanics</h1>
		<p>
			Learning goal: <strong>{m.months_desc()}</strong> Existing shape: levels 1–5 show a short row
			of months and ask <code>months_prompt</code> (<strong class="proto-prompt">
				“{m.months_prompt()}”
			</strong>) with hint <code>months_hint</code> (<strong class="proto-hint">
				“{m.months_hint()}”
			</strong>); levels 6–10 show the year strip and ask <code>months_fill_prompt</code>
			(<strong class="proto-prompt">“{m.months_fill_prompt()}”</strong>) with hint
			<code>months_fill_hint</code> (<strong class="proto-hint">“{m.months_fill_hint()}”</strong>),
			<code>months_drag</code> “{m.months_drag()}”, <code>months_drop</code> “{m.months_drop()}”,
			<code>months_tap_slot</code> “{m.months_tap_slot()}” and <code>months_slot</code>
			“{m.months_slot()}”. <code>MONTHS_LEVELS</code> (max level {MAX_MONTHS_LEVEL}) sets
			<code>mode</code>, <code>min</code>/<code>max</code>, <code>shown</code>,
			<code>optionCount</code>, <code>blankCount</code>, <code>tight</code> and <code>decoy</code>;
			<code>pickRounds</code> deals {TOTAL_HONEY_PIPS} rounds per level. This round prototypes three genuinely
			different mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10)
			and validated against <code>MONTHS_LEVELS</code>/<code>pickRounds</code>/<code>
				YEAR_MONTHS
			</code>: {#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(
					b
				)}{/each}.
			<strong>A Month train</strong>
			— a sunny railway station with hills, clouds, a wooden platform, steam puffs and the shared Bunny
			as stationmaster; tap a month carriage tile on the platform to couple it to the train (next) or
			into the open carriage of the twelve-car year train (fill): honey ring, hop, 6 sparks and Bunny
			hops. <strong>B Seasons garden wheel</strong>
			— a fenced garden with sun, butterflies, flowers and a wooden year wheel ringed by twelve numbered
			season stations; the month seeds sit in a tray. Pick a seed then tap the open spot on the wheel
			(or drag it over): the seed gets a honey ring, 6 sparks, the spot pops green and the hub names the
			month. <strong>C Calendar wall</strong>
			— a cozy wall with a ring-bound calendar page, window, shelf and the shared Bunny; flip month cards
			with ◀ ▶ and press the big localized <code>correctTap</code> “{m.correctTap()}” button: the
			active card gets a honey ring, 6 sparks and hops. Every right answer gives localized
			<code>correctTap</code>
			(“{m.correctTap()}”), plays the shared
			<code>correct</code> sound, 6 sparks and a {ADVANCE_MS} ms honey-pip hold (the hold pip waits empty
			at tap, fills after {PIP_DELAY_MS} ms and the board advances when the hold ends); every wrong answer
			gives localized <code>tryAgain</code> (“{m.tryAgain()}”) with a coral wobble and a {WRONG_MS} ms
			lock (no fail state, misses counted, taps ignored while locked). The 4th-board win card shows localized
			<code>levelComplete</code>
			/ <code>cheer</code> / <code>replay</code>,
			<code>&lt;Confetti /&gt;</code>
			(skipped under reduced motion), realistic apple + watermelon <code>FruitArt</code> in a dashed
			frame and 3 stars. Shared art only: <code>FruitArt</code> (<code>fruit.apple</code> +
			<code>fruit.watermelon</code>), <code>BunnyFace</code> (<code>face.happy</code>) and
			<code>Confetti</code> — existing shared components and art keys, no new art keys or messages in
			this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Months of the year mechanics">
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
				<h2 class="proto-title">{m.months_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips months-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip months-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="months-prompt" data-mode={current.mode}>{promptText}</p>
				{#if current.mode === 'next'}
					<div class="months-next-row" role="group" aria-label={promptText}>
						{#each current.shown as month (month)}
							<span class="month-chip shown" data-month={month}>{labelFor(month)}</span>
						{/each}
						<span class="month-chip blank">?</span>
					</div>
				{:else}
					<p class="months-blank-note">
						<span class="months-slot-pill">{m.months_slot()}</span>
						<span class="months-blank-count">? · {current.blanks.length}</span>
					</p>
				{/if}
				<p class="months-hint">{hintText}</p>
				<p class="months-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			<div
				class="months-stage {active.prefix}-stage"
				data-variant={iteration}
				data-mechanic={iteration}
				data-prefix={active.prefix}
				data-phase={done ? 'done' : 'answer'}
				data-board={board + 1}
				data-level={current.level}
				data-mode={current.mode}
				data-answer={current.answer}
				data-answer-index={current.answerIndex}
				data-options={current.options.join(',')}
				data-shown={current.shown.join(',')}
				data-blank={current.blank ?? ''}
				data-blanks={current.blanks.join(',')}
				data-decoy={current.decoy ?? ''}
				data-tray={current.tray.join(',')}
				data-feedback={done ? '' : (feedback ?? '')}
				data-picked={done || picked === null ? '' : picked}
				data-wrong={done || wrongIndex === null ? '' : wrongIndex}
				data-card={iteration === 'C' && !done ? cardIndex : ''}
				data-selected={iteration === 'B' && !done && selected !== null ? selected : ''}
				data-drag={drag ? `${drag.index}:${drag.moved ? 1 : 0}` : ''}
			>
				{#if done}
					{@render donePanel(active)}
				{:else if iteration === 'A'}
					<!-- ── A — Month train ────────────────────────────────────────── -->
					<div class="tr-scene" aria-hidden="true">
						<span class="tr-sun"></span>
						<span class="tr-cloud tr-cloud-1"></span>
						<span class="tr-cloud tr-cloud-2"></span>
						<span class="tr-hill tr-hill-1"></span>
						<span class="tr-hill tr-hill-2"></span>
						<span class="tr-steam tr-steam-1"></span>
						<span class="tr-steam tr-steam-2"></span>
						<span class="tr-steam tr-steam-3"></span>
						<span class="tr-flower tr-flower-1"></span>
						<span class="tr-flower tr-flower-2"></span>
						<span class="tr-flower tr-flower-3"></span>
					</div>
					<div class="tr-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<span class="tr-sign">{m.months_name()}</span>
					<div class="tr-rail-area">
						{#if current.mode === 'next'}
							<div class="tr-train tr-train-next" role="group" aria-label={promptText}>
								<span class="tr-engine" aria-hidden="true">
									<span class="tr-chimney"></span>
									<span class="tr-cab"></span>
									<span class="tr-boiler"></span>
								</span>
								{#each current.shown as month (month)}
									<span class="tr-car tr-car-shown" data-month={month}>
										<span class="tr-car-name">{labelFor(month)}</span>
									</span>
								{/each}
								<span
									class="tr-car tr-car-blank"
									class:filled={correct}
									data-next-car
									data-month={correct ? current.answer : ''}
								>
									{#if correct}
										<span class="tr-car-name">{labelFor(current.answer)}</span>
										<span class="tr-car-tick">✓</span>
									{:else}
										<span class="tr-car-q">?</span>
									{/if}
								</span>
							</div>
						{:else}
							<div
								class="tr-train tr-train-year"
								style={`--months:${TOTAL_MONTHS}`}
								role="group"
								aria-label={promptText}
							>
								{#each current.board as month (month)}
									{@const isTarget = month === current.blank}
									{@const isBlank = current.blanks.includes(month)}
									<span
										class="tr-car tr-year-car"
										class:tr-car-shown={!isBlank}
										class:tr-car-blank={isBlank && !isTarget}
										class:tr-car-open={isTarget && !correct}
										class:filled={isTarget && correct}
										data-month={month}
										data-target={isTarget ? 'true' : 'false'}
									>
										{#if isTarget && !correct}
											<span class="tr-car-q">?</span>
										{:else if isBlank && !isTarget}
											<span class="tr-car-dot">·</span>
										{:else}
											<span class="tr-car-name">{labelFor(month)}</span>
										{/if}
										{#if isTarget && correct}
											<span class="tr-car-tick">✓</span>
										{/if}
									</span>
								{/each}
							</div>
						{/if}
						<div class="tr-track" aria-hidden="true"></div>
					</div>
					<div class="tr-platform">
						<div class="tr-options months-options" role="group" aria-label={promptText}>
							{#each current.options as month, index (month)}
								{@const isGood = correct && picked === index}
								{@const isWrong = wrongActive && wrongIndex === index}
								<button
									type="button"
									class="month-opt tr-opt"
									class:good={isGood}
									class:wrong={isWrong}
									data-month={month}
									data-index={index}
									data-correct={month === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(month)}
									onclick={() => answer(index)}
								>
									<span class="opt-label">{labelFor(month)}</span>
									<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
									{#if isGood}{@render sparks('tr')}{/if}
								</button>
							{/each}
						</div>
					</div>
				{:else if iteration === 'B'}
					<!-- ── B — Seasons garden wheel ──────────────────────────────── -->
					<div class="gw-garden" aria-hidden="true">
						<span class="gw-sun"></span>
						<span class="gw-cloud gw-cloud-1"></span>
						<span class="gw-cloud gw-cloud-2"></span>
						<span class="gw-fence"></span>
						<span class="gw-butterfly gw-butterfly-1"></span>
						<span class="gw-butterfly gw-butterfly-2"></span>
						<span class="gw-flower gw-flower-1"></span>
						<span class="gw-flower gw-flower-2"></span>
						<span class="gw-flower gw-flower-3"></span>
					</div>
					<div class="gw-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="gw-wheel-wrap">
						<div
							class="gw-wheel"
							class:settled={correct}
							data-season={answerSeason}
							role="group"
							aria-label={promptText}
						>
							<div class="gw-hub" data-season={answerSeason}>
								<span class="gw-season">{seasonName(answerSeason)}</span>
								{#if current.mode === 'next'}
									<strong class="gw-center">
										{correct ? `${labelFor(current.answer)} ✓` : `${labelFor(lastShown)} → ?`}
									</strong>
								{:else}
									<strong class="gw-center">
										{correct ? `${labelFor(current.answer)} ✓` : '?'}
									</strong>
									<span class="gw-spot-count">{blankNumber} / {TOTAL_MONTHS}</span>
								{/if}
							</div>
							{#each WHEEL_STATIONS as station (station.month)}
								{@const state = stationState(station.month)}
								{#if state === 'target'}
									<button
										type="button"
										class="gw-spot"
										class:ready={selected !== null && feedback === null}
										class:good={correct}
										class:wrong={wrongActive}
										data-month={station.month}
										data-index={current.answerIndex}
										style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
										disabled={feedback !== null}
										aria-label={m.months_slot()}
										onclick={placeSeed}
									>
										{#if correct}
											<span class="gw-spot-tick">✓</span>
										{:else}
											<span class="gw-spot-q">?</span>
										{/if}
									</button>
								{:else}
									<span
										class="gw-station gw-station-{state}"
										data-month={station.month}
										data-state={state}
										style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
									>
										{#if state === 'shown' || state === 'fixed'}
											{station.index + 1}
										{:else}
											·
										{/if}
									</span>
								{/if}
							{/each}
						</div>
					</div>
					<p class="gw-coach" aria-live="polite">{coachText}</p>
					<div class="gw-tray months-options" role="group" aria-label={promptText}>
						{#each current.options as month, index (month)}
							{@const isGood = correct && picked === index}
							{@const isWrong = wrongActive && wrongIndex === index}
							<button
								type="button"
								class="month-opt gw-opt"
								class:selected={selected === index && feedback === null}
								class:good={isGood}
								class:wrong={isWrong}
								data-month={month}
								data-index={index}
								data-correct={month === current.answer ? 'true' : 'false'}
								disabled={feedback !== null}
								aria-label={labelFor(month)}
								aria-pressed={selected === index}
								onclick={() => onSeedClick(index)}
								onpointerdown={(event) => onSeedPointerDown(index, event)}
							>
								<span class="gw-seed-leaf" aria-hidden="true"></span>
								<span class="opt-label">{labelFor(month)}</span>
								{#if isGood}{@render sparks('gw')}{/if}
							</button>
						{/each}
					</div>
					{#if drag?.moved}
						<div class="gw-ghost" style={`left:${drag.x}px; top:${drag.y}px;`} aria-hidden="true">
							{labelFor(current.options[drag.index])}
						</div>
					{/if}
				{:else}
					<!-- ── C — Calendar wall ─────────────────────────────────────── -->
					<div class="cw-wall" aria-hidden="true">
						<span class="cw-floor"></span>
						<div class="cw-window">
							<span class="cw-sun"></span>
							<span class="cw-cloud"></span>
							<span class="cw-curtain cw-curtain-l"></span>
							<span class="cw-curtain cw-curtain-r"></span>
						</div>
						<div class="cw-shelf">
							<span class="cw-books">
								{#each BOOKS as book (book)}
									<i></i>
								{/each}
							</span>
							<span class="cw-plant">
								{#each LEAVES as leaf (leaf)}
									<i></i>
								{/each}
							</span>
						</div>
					</div>
					<div class="cw-bunny" class:hop={correct} aria-hidden="true">
						<BunnyFace emotion="happy" i={board} />
					</div>
					<div class="cw-calendar">
						<span class="cw-rings" aria-hidden="true">
							{#each RINGS as ring (ring)}
								<i></i>
							{/each}
						</span>
						<div class="cw-context" role="group" aria-label={promptText}>
							{#if current.mode === 'next'}
								{#each current.shown as month (month)}
									<span class="month-chip shown cw-chip" data-month={month}>{labelFor(month)}</span>
								{/each}
								<span class="month-chip blank cw-chip" class:filled={correct}>
									{correct ? labelFor(current.answer) : '?'}
								</span>
							{:else}
								<div
									class="cw-year-strip"
									style={`--months:${TOTAL_MONTHS}`}
									role="group"
									aria-label={m.months_slot()}
								>
									{#each current.board as month (month)}
										{@const isTarget = month === current.blank}
										{@const isBlank = current.blanks.includes(month)}
										<span
											class="cw-year-cell"
											class:fixed={!isBlank}
											class:blank={isBlank && !isTarget}
											class:target={isTarget}
											class:filled={isTarget && correct}
											data-month={month}
											data-target={isTarget ? 'true' : 'false'}
										>
											{#if isTarget}
												{correct ? '✓' : '?'}
											{:else if isBlank}
												·
											{:else}
												{monthNumber(month)}
											{/if}
										</span>
									{/each}
								</div>
							{/if}
						</div>
						<div class="cw-carousel months-options" role="group" aria-label={promptText}>
							{#each current.options as month, index (month)}
								{@const isActive = cardIndex === index}
								{@const isGood = correct && picked === index}
								{@const isWrong = wrongActive && wrongIndex === index}
								<button
									type="button"
									class="month-opt cw-opt"
									class:active={isActive}
									class:good={isGood}
									class:wrong={isWrong}
									data-month={month}
									data-index={index}
									data-active={isActive ? 'true' : 'false'}
									data-correct={month === current.answer ? 'true' : 'false'}
									disabled={feedback !== null}
									aria-label={labelFor(month)}
									aria-pressed={isActive}
									onclick={() => pickCard(index)}
								>
									<span class="cw-card-top" aria-hidden="true"><i></i><i></i><i></i></span>
									<span class="cw-card-month">{labelFor(month)}</span>
									<span class="cw-card-dots" aria-hidden="true">
										{#each CAL_DOTS as dot (dot)}
											<i></i>
										{/each}
									</span>
									<span class="cw-card-num" aria-hidden="true">{monthNumber(month)}</span>
									{#if isGood}{@render sparks('cw')}{/if}
								</button>
							{/each}
						</div>
						<div class="cw-controls">
							<button
								type="button"
								class="cw-arrow cw-prev"
								aria-label="Previous month"
								disabled={feedback !== null}
								onclick={() => stepCard(-1)}
							>
								←
							</button>
							<button
								type="button"
								class="cw-confirm"
								class:good={correct}
								class:retry={wrongActive}
								disabled={feedback !== null}
								onclick={confirmCard}
							>
								<span class="cw-confirm-tick" aria-hidden="true">✓</span>
								<span>{m.correctTap()}</span>
							</button>
							<button
								type="button"
								class="cw-arrow cw-next"
								aria-label="Next month"
								disabled={feedback !== null}
								onclick={() => stepCard(1)}
							>
								→
							</button>
						</div>
					</div>
				{/if}
			</div>

			{#if !done}
				<p
					class="feedback months-feedback"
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
					<dd data-state="mechanic">{statePanel.mechanic}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Months of the year">
		<h2>
			Shared art reused
			<small>
				Localized month labels from the real page's <code>months-thumb</code> /
				<code>days-chip</code> chips, plus only shared shipped art: <code>FruitArt</code>
				(<code>fruit.apple</code> + <code>fruit.watermelon</code> in the dashed win frame),
				<code>BunnyFace</code>
				(<code>face.happy</code>) as stationmaster, gardener and wall guest, and
				<code>Confetti</code>
				on the win card — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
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
			<figure class="cue-item" data-art="month_jan">
				<span class="cue-art" data-month="jan">
					<span class="months-thumb cue-month">{labelFor('jan')}</span>
				</span>
				<figcaption>
					<code>month_jan</code><small class="cue-shared">shared</small>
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onWindowPointerMove}
	onpointerup={onWindowPointerUp}
	onpointercancel={onWindowPointerCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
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
		letter-spacing: 0.05em;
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

	/* ── Shared prompt / pips / helper ─────────────────────────────────────── */
	.months-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.months-pips .months-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.months-pips .months-pip.full {
		transform: scale(1.12);
	}

	.months-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.months-next-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		margin: 0.5rem 0 0;
	}

	.month-chip {
		display: inline-grid;
		place-items: center;
		min-width: 4.2rem;
		min-height: 2.2rem;
		padding: 0.28rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px solid #e8b24a;
		background: linear-gradient(160deg, #ffe8b8 0%, #ffd27a 100%);
		color: #5a3d1a;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.15;
		box-shadow: 0 0.2rem 0.4rem rgba(140, 90, 20, 0.16);
	}

	.month-chip.blank {
		border-style: dashed;
		border-color: #c9a26b;
		background: #fff7ea;
		color: #b07a3a;
	}

	.month-chip.filled {
		border-style: solid;
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2d6b32;
	}

	.months-blank-note {
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0.5rem 0 0;
	}

	.months-slot-pill {
		display: inline-grid;
		place-items: center;
		padding: 0.22rem 0.65rem;
		border-radius: 0.9rem;
		border: 2px dashed #c9a26b;
		background: #fff7ea;
		color: #8f5a1e;
		font-size: 0.86rem;
		font-weight: 800;
	}

	.months-blank-count {
		display: inline-grid;
		place-items: center;
		padding: 0.22rem 0.6rem;
		border-radius: 0.9rem;
		background: #e8f3fd;
		border: 2px solid #b9d9ee;
		color: #2f6b95;
		font-size: 0.86rem;
		font-weight: 800;
	}

	.months-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.months-helper {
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

	.months-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.months-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.months-feedback {
		margin: 0.4rem 0 0.05rem;
		font-size: 1.4rem;
		min-height: 2.1rem;
	}

	/* ── Shared stage + option mechanics ──────────────────────────────────── */
	.months-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.months-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.months-options {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.5rem;
		position: relative;
	}

	.month-opt {
		position: relative;
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.18rem;
		min-width: 4.6rem;
		min-height: 2.9rem;
		padding: 0.42rem 0.7rem 0.45rem;
		border: 2px solid #e3c99e;
		border-radius: 0.9rem;
		background: linear-gradient(180deg, #fffaf0, #ffeccb);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 0.92rem;
		line-height: 1.12;
		text-align: center;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background-color 180ms ease;
	}

	.month-opt:disabled {
		cursor: default;
	}

	.opt-label {
		position: relative;
		z-index: 2;
		overflow-wrap: anywhere;
	}

	.opt-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.opt-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: months-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.opt-spark:nth-child(2n) {
		background: #ffd166;
	}

	.opt-spark:nth-child(3n) {
		background: #fff3c4;
	}

	@keyframes months-spark-fly {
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

	/* Shared good / wrong option rings + motion */
	.month-opt.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: months-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.month-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: months-opt-wobble 420ms ease-in-out 1;
	}

	@keyframes months-opt-hop {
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
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes months-opt-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-5deg);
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

	/* Shared bunny wrappers */
	.tr-bunny,
	.gw-bunny,
	.cw-bunny {
		position: absolute;
		z-index: 4;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 30%, #fffdf7, #ffeccb);
		border: 2px solid #ecd3a6;
		box-shadow: 0 0.2rem 0.45rem rgba(120, 80, 30, 0.18);
		padding: 0.1rem;
	}

	.tr-bunny :global(svg),
	.gw-bunny :global(svg),
	.cw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-bunny.hop,
	.gw-bunny.hop,
	.cw-bunny.hop {
		animation: months-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	@keyframes months-bunny-hop {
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

	/* Shared ambient keyframes */
	@keyframes months-sun-pulse {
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

	@keyframes months-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes months-butterfly-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		35% {
			transform: translate(0.4rem, -0.3rem) rotate(5deg);
		}
		70% {
			transform: translate(-0.22rem, -0.5rem) rotate(-3deg);
		}
	}

	@keyframes months-steam-drift {
		0%,
		100% {
			transform: translate(0, 0) scale(0.85);
			opacity: 0.5;
		}
		50% {
			transform: translate(0.35rem, -0.7rem) scale(1.1);
			opacity: 0.9;
		}
	}

	@keyframes months-plant-sway {
		0%,
		100% {
			transform: rotate(-4deg);
		}
		50% {
			transform: rotate(5deg);
		}
	}

	@keyframes months-glow-pulse {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.08);
		}
	}

	@keyframes months-spot-pulse {
		0%,
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
		50% {
			transform: translate(-50%, -50%) scale(1.07);
		}
	}

	@keyframes months-spot-pop {
		0% {
			transform: translate(-50%, -50%) scale(0.7);
		}
		60% {
			transform: translate(-50%, -50%) scale(1.16);
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
	}

	/* ── A — Month train (tr-) ────────────────────────────────────────────── */
	.tr-stage {
		background: linear-gradient(
			180deg,
			#b9e0fb 0%,
			#dff1ff 24%,
			#d2ecff 44%,
			#c4e6b2 54%,
			#9fd175 74%,
			#86bd60 100%
		);
		padding: 0.35rem 0.55rem 0.65rem;
	}

	.tr-scene {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.tr-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.3rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.5rem rgba(255, 210, 74, 0.65);
		animation: months-sun-pulse 3.6s ease-in-out infinite;
	}

	.tr-cloud {
		position: absolute;
		width: 3.6rem;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.1rem 0.3rem 0 -0.2rem #ffffff,
			-0.9rem 0.3rem 0 -0.28rem #ffffff;
		animation: months-cloud-drift 11s ease-in-out infinite alternate;
	}

	.tr-cloud-1 {
		top: 1.1rem;
		left: 38%;
	}

	.tr-cloud-2 {
		top: 2.3rem;
		left: 58%;
		width: 2.7rem;
		height: 0.8rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		bottom: 3.2rem;
	}

	.tr-hill-1 {
		left: -8%;
		width: 58%;
		height: 5rem;
		background: #b4dd8c;
	}

	.tr-hill-2 {
		right: -10%;
		width: 64%;
		height: 5.6rem;
		background: #9fd175;
	}

	.tr-steam {
		position: absolute;
		top: 3.55rem;
		left: 27%;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		box-shadow: 0.5rem -0.25rem 0 -0.15rem rgba(255, 255, 255, 0.7);
		animation: months-steam-drift 3.8s ease-in-out infinite;
	}

	.tr-steam-2 {
		left: 32%;
		top: 3.2rem;
		width: 0.85rem;
		height: 0.85rem;
		animation-delay: -1.2s;
	}

	.tr-steam-3 {
		left: 22%;
		top: 3.3rem;
		width: 0.7rem;
		height: 0.7rem;
		animation-delay: -2.2s;
		animation-duration: 4.4s;
	}

	.tr-flower {
		position: absolute;
		z-index: 1;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.36rem 0 0 -0.11rem #ffffff,
			-0.36rem 0 0 -0.11rem #ffffff,
			0 0.36rem 0 -0.11rem #ffffff,
			0 -0.36rem 0 -0.11rem #ffffff;
	}

	.tr-flower-1 {
		left: 0.7rem;
		bottom: 4.2rem;
	}

	.tr-flower-2 {
		right: 0.8rem;
		bottom: 4rem;
	}

	.tr-flower-3 {
		left: 46%;
		bottom: 3.5rem;
	}

	.tr-bunny {
		top: 0.8rem;
		left: 0.95rem;
		width: 3.2rem;
		height: 3.2rem;
	}

	.tr-sign {
		position: absolute;
		top: 1.15rem;
		left: 4.5rem;
		z-index: 4;
		max-width: calc(100% - 9rem);
		padding: 0.2rem 0.7rem;
		border-radius: 999px;
		border: 2px solid #e8b24a;
		background: #fff7ec;
		color: #7a4a12;
		font-size: 0.76rem;
		font-weight: 800;
		line-height: 1.25;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 80, 30, 0.16);
	}

	.tr-rail-area {
		position: relative;
		z-index: 2;
		margin-top: 3.95rem;
		padding: 0 0.35rem;
	}

	.tr-train {
		position: relative;
		z-index: 2;
	}

	.tr-train-next {
		display: flex;
		align-items: stretch;
		justify-content: center;
		gap: 0.42rem;
		padding: 0 0.1rem;
	}

	.tr-train-next .tr-car {
		flex: 1 1 0;
		min-width: 0;
		max-width: 7.5rem;
		min-height: 2.8rem;
	}

	.tr-engine {
		position: relative;
		flex: 0 0 2.7rem;
		min-height: 2.8rem;
		border-radius: 0.55rem 0.9rem 0.55rem 0.55rem;
		background: linear-gradient(180deg, #ef6f66, #d84b43);
		border: 2px solid #b93a34;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 220, 210, 0.5),
			0 0.24rem 0.4rem rgba(90, 50, 30, 0.22);
	}

	.tr-engine::before,
	.tr-engine::after {
		content: '';
		position: absolute;
		bottom: -0.34rem;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #6b4a2b;
		border: 2px solid #f3d9a8;
	}

	.tr-engine::before {
		left: 0.15rem;
	}

	.tr-engine::after {
		right: 0.15rem;
	}

	.tr-chimney {
		position: absolute;
		top: -0.62rem;
		left: 0.32rem;
		width: 0.55rem;
		height: 0.72rem;
		border-radius: 0.12rem 0.12rem 0 0;
		background: #4a342e;
	}

	.tr-cab {
		position: absolute;
		top: 0.3rem;
		left: 0.28rem;
		width: 0.8rem;
		height: 0.85rem;
		border-radius: 0.2rem;
		background: #fff3dd;
		border: 2px solid #b93a34;
	}

	.tr-boiler {
		position: absolute;
		right: 0.25rem;
		bottom: 0.3rem;
		width: 1.15rem;
		height: 1.05rem;
		border-radius: 0.35rem 0.7rem 0.35rem 0.35rem;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		border: 2px solid #c98216;
	}

	.tr-car {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.7rem;
		padding: 0.32rem 0.42rem 0.5rem;
		border-radius: 0.6rem 0.6rem 0.85rem 0.85rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #f6dfbc 0%, #e5b87d 52%, #cf9552 100%);
		box-shadow:
			inset 0 0.14rem 0.25rem rgba(255, 244, 225, 0.6),
			0 0.24rem 0.42rem rgba(80, 45, 15, 0.22);
		color: #4a342e;
		font-weight: 800;
		font-size: 0.8rem;
		line-height: 1.12;
		text-align: center;
	}

	.tr-car::before,
	.tr-car::after {
		content: '';
		position: absolute;
		bottom: -0.36rem;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #6b4a2b;
		border: 2px solid #f3d9a8;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.25);
	}

	.tr-car::before {
		left: 16%;
	}

	.tr-car::after {
		right: 16%;
	}

	.tr-car-name {
		position: relative;
		z-index: 2;
		overflow-wrap: anywhere;
	}

	.tr-car-q {
		position: relative;
		z-index: 2;
		font-size: 1.25rem;
		line-height: 1;
		color: #8f5a1e;
	}

	.tr-car-dot {
		position: relative;
		z-index: 2;
		font-size: 1.1rem;
		line-height: 1;
		color: #b07a3a;
	}

	.tr-car-tick {
		position: absolute;
		top: -0.42rem;
		right: -0.36rem;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: #5da85f;
		color: #ffffff;
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1;
		border: 2px solid #fffdf7;
		box-shadow: 0 0.15rem 0.3rem rgba(40, 80, 40, 0.28);
	}

	.tr-car-shown {
		border-color: #b07436;
	}

	.tr-car-blank {
		border-style: dashed;
		border-color: #c9a26b;
		background: #fff7ea;
		box-shadow: inset 0 0.1rem 0.25rem rgba(160, 120, 70, 0.14);
	}

	.tr-car-open {
		border-style: solid;
		border-color: #3d8fd1;
		background: #eaf5ff;
		box-shadow:
			0 0 0 0.2rem rgba(90, 169, 230, 0.35),
			0 0.24rem 0.42rem rgba(60, 110, 160, 0.2);
		animation: months-glow-pulse 1.4s ease-in-out infinite;
	}

	.tr-car.filled {
		border-style: solid;
		border-color: #5da85f;
		background: linear-gradient(180deg, #eef9e8, #d4efc4);
		color: #2d6b32;
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.28),
			0 0.24rem 0.42rem rgba(60, 100, 45, 0.2);
	}

	.tr-train-year {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.52rem 0.42rem;
		max-width: 36rem;
		margin: 0 auto;
		padding: 0.1rem 0.1rem 0.15rem;
	}

	.tr-train-year .tr-year-car {
		min-height: 2.55rem;
		padding: 0.28rem 0.28rem 0.46rem;
		font-size: 0.76rem;
	}

	.tr-train-year .tr-car-tick {
		width: 1.15rem;
		height: 1.15rem;
		font-size: 0.68rem;
		top: -0.34rem;
		right: -0.28rem;
	}

	.tr-track {
		height: 0.72rem;
		margin: 0.6rem 0.15rem 0;
		border-radius: 0.3rem;
		background:
			repeating-linear-gradient(90deg, #a86d34 0 0.3rem, transparent 0.3rem 0.95rem),
			linear-gradient(180deg, #f0dcc0, #d3b896 45%, #b8986f 55%, #d3b896 100%);
		border-top: 0.18rem solid #8f7a66;
		border-bottom: 0.18rem solid #8f7a66;
		box-shadow: 0 0.2rem 0.35rem rgba(80, 50, 20, 0.22);
	}

	.tr-platform {
		position: relative;
		z-index: 4;
		margin: 0.72rem 0.3rem 0;
		padding: 0.58rem 0.45rem 0.45rem;
		border-radius: 0.9rem;
		border: 2px solid #d3b585;
		background:
			linear-gradient(180deg, #f5c568 0 0.26rem, transparent 0.26rem),
			linear-gradient(180deg, #f3e2c2, #e6cfa6);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 250, 235, 0.6),
			0 0.25rem 0.45rem rgba(90, 60, 25, 0.16);
	}

	.tr-options {
		gap: 0.55rem;
	}

	.tr-opt {
		border-radius: 0.7rem 0.7rem 0.95rem 0.95rem;
		padding-bottom: 0.38rem;
		gap: 0.28rem;
	}

	.tr-wheels {
		display: flex;
		gap: 0.5rem;
	}

	.tr-wheels i {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #8a6a48;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.4);
	}

	/* ── B — Seasons garden wheel (gw-) ───────────────────────────────────── */
	.gw-stage {
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 22%,
			#d8f0c8 38%,
			#b6df9a 62%,
			#8fc46e 100%
		);
		padding: 0.35rem 0.55rem 0.7rem;
	}

	.gw-garden {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.gw-sun {
		position: absolute;
		top: 0.65rem;
		right: 1.2rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 1.4rem rgba(255, 210, 74, 0.6);
		animation: months-sun-pulse 3.6s ease-in-out infinite;
	}

	.gw-cloud {
		position: absolute;
		width: 3.1rem;
		height: 0.88rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			0.95rem 0.26rem 0 -0.18rem #ffffff,
			-0.8rem 0.26rem 0 -0.24rem #ffffff;
		animation: months-cloud-drift 12s ease-in-out infinite alternate;
	}

	.gw-cloud-1 {
		top: 1.25rem;
		left: 36%;
	}

	.gw-cloud-2 {
		top: 2.15rem;
		left: 62%;
		width: 2.3rem;
		height: 0.7rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.gw-fence {
		position: absolute;
		top: 2.85rem;
		left: 0;
		right: 0;
		height: 1.5rem;
		background: repeating-linear-gradient(90deg, #fff7ec 0 0.55rem, transparent 0.55rem 0.95rem);
		opacity: 0.92;
	}

	.gw-fence::before,
	.gw-fence::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		height: 0.24rem;
		background: #e6d2b2;
		box-shadow: 0 0.1rem 0 rgba(150, 110, 60, 0.18);
	}

	.gw-fence::before {
		top: 0.3rem;
	}

	.gw-fence::after {
		bottom: 0.3rem;
	}

	.gw-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.9rem;
		height: 0.66rem;
		animation: months-butterfly-flutter 2.9s ease-in-out infinite;
	}

	.gw-butterfly::before,
	.gw-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.52rem;
		height: 0.64rem;
		border-radius: 62% 62% 48% 48%;
		background: #f5a623;
		box-shadow: inset 0 0 0 0.11rem rgba(255, 255, 255, 0.35);
	}

	.gw-butterfly::before {
		left: 0;
		transform: rotate(-20deg);
	}

	.gw-butterfly::after {
		right: 0;
		transform: rotate(20deg);
		background: #ffd166;
	}

	.gw-butterfly-1 {
		top: 1.9rem;
		left: 24%;
	}

	.gw-butterfly-2 {
		top: 2.55rem;
		right: 22%;
		animation-delay: -1.1s;
		animation-duration: 3.4s;
	}

	.gw-flower {
		position: absolute;
		z-index: 1;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd24a 0 32%, #fff7ec 34% 100%);
		box-shadow:
			0.36rem 0 0 -0.11rem #ffffff,
			-0.36rem 0 0 -0.11rem #ffffff,
			0 0.36rem 0 -0.11rem #ffffff,
			0 -0.36rem 0 -0.11rem #ffffff;
	}

	.gw-flower-1 {
		left: 1.2rem;
		bottom: 7.2rem;
	}

	.gw-flower-2 {
		right: 1.4rem;
		bottom: 9.5rem;
	}

	.gw-flower-3 {
		left: 2.2rem;
		bottom: 1.1rem;
	}

	.gw-bunny {
		top: 0.5rem;
		left: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
	}

	.gw-wheel-wrap {
		position: relative;
		z-index: 3;
		width: min(18rem, 90%);
		margin: 3.5rem auto 0;
	}

	.gw-wheel {
		position: relative;
		width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 0.4rem solid #c58a4d;
		background: conic-gradient(
			from 45deg,
			rgb(253, 227, 234) 0deg 90deg,
			rgb(255, 241, 194) 90deg 180deg,
			rgb(255, 227, 204) 180deg 270deg,
			rgb(220, 239, 255) 270deg 360deg
		);
		box-shadow:
			inset 0 0 0 0.18rem rgba(255, 250, 235, 0.75),
			0 0.35rem 0 #a86d34,
			0 0.55rem 0.9rem rgba(80, 45, 15, 0.24);
	}

	.gw-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 2;
		width: 46%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 2px solid #e8d3ad;
		background: radial-gradient(circle at 35% 30%, #fffdf7, #fff3dd);
		box-shadow:
			0 0.25rem 0.6rem rgba(120, 80, 30, 0.18),
			inset 0 0.15rem 0 #ffffff;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.14rem;
		padding: 0.25rem;
		text-align: center;
	}

	.gw-season {
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		padding: 0.08rem 0.38rem;
		border-radius: 999px;
		line-height: 1.25;
		background: #fff1c2;
		color: #8f6a1e;
	}

	.gw-hub[data-season='winter'] .gw-season {
		background: #dcefff;
		color: #2f6b95;
	}

	.gw-hub[data-season='spring'] .gw-season {
		background: #fde3ea;
		color: #a64d68;
	}

	.gw-hub[data-season='summer'] .gw-season {
		background: #fff1c2;
		color: #8f6a1e;
	}

	.gw-hub[data-season='autumn'] .gw-season {
		background: #ffe3cc;
		color: #a3541e;
	}

	.gw-center {
		font-size: 0.78rem;
		font-weight: 800;
		line-height: 1.12;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.gw-wheel.settled .gw-center {
		color: #2d6b32;
	}

	.gw-spot-count {
		font-size: 0.6rem;
		font-weight: 700;
		color: var(--ink-soft);
		line-height: 1;
	}

	.gw-station,
	.gw-spot {
		position: absolute;
		transform: translate(-50%, -50%);
		display: grid;
		place-items: center;
		border-radius: 50%;
		font-weight: 800;
		line-height: 1;
		z-index: 3;
	}

	.gw-station {
		width: 2.15rem;
		height: 2.15rem;
		font-size: 0.7rem;
		border: 2px solid #fff7ec;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0.12rem 0.25rem rgba(80, 50, 20, 0.2),
			inset 0 0.08rem 0 rgba(255, 255, 255, 0.55);
	}

	.gw-station-shown {
		background: #ffd27a;
		border-color: #e8b24a;
		color: #5a3d1a;
	}

	.gw-station-fixed {
		background: #eef7e4;
		border-color: #a8cf90;
		color: #3d6b3a;
	}

	.gw-station-blank {
		border-style: dashed;
		border-color: #c9a26b;
		background: rgba(255, 250, 240, 0.78);
		color: #b07a3a;
		font-size: 0.95rem;
	}

	.gw-station-future {
		background: rgba(255, 250, 240, 0.5);
		border-color: rgba(255, 255, 255, 0.8);
		color: #a58a6c;
		font-size: 0.9rem;
	}

	.gw-spot {
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		z-index: 4;
		border: 2px dashed #b07a3a;
		background: #fff7ea;
		color: #b07a3a;
		font: inherit;
		font-size: 1.2rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0.2rem 0.45rem rgba(90, 60, 25, 0.22);
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease,
			border-color 180ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.gw-spot:disabled {
		cursor: default;
	}

	.gw-spot.ready {
		border-style: solid;
		border-color: #3d8fd1;
		background: #eaf5ff;
		color: #3a7db0;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.34rem rgba(90, 169, 230, 0.34),
			0 0.25rem 0.5rem rgba(60, 110, 160, 0.25);
		animation: months-spot-pulse 1.25s ease-in-out infinite;
	}

	.gw-spot.good {
		border-style: solid;
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2d6b32;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.28rem #f5a623,
			0 0.3rem 0.6rem rgba(90, 110, 40, 0.28);
		animation: months-spot-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gw-spot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #fdeceb;
		color: #b93a34;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.26rem rgba(228, 87, 79, 0.34);
	}

	.gw-spot-q,
	.gw-spot-tick {
		font-size: 1.22rem;
		line-height: 1;
	}

	.gw-coach {
		position: relative;
		z-index: 4;
		width: fit-content;
		max-width: 92%;
		margin: 0.6rem auto 0;
		padding: 0.16rem 0.65rem;
		border-radius: 999px;
		border: 1px solid #cfe0b4;
		background: rgba(255, 253, 247, 0.88);
		color: #4d6427;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1.3;
		text-align: center;
	}

	.gw-tray {
		position: relative;
		z-index: 4;
		gap: 0.5rem;
		max-width: 34rem;
		margin: 0.5rem auto 0;
		padding: 0.5rem 0.5rem 0.52rem;
		border-radius: 0.95rem;
		border: 2px solid #b07436;
		background: linear-gradient(180deg, #e0b57c, #c98f4d);
		box-shadow:
			inset 0 0.16rem 0 rgba(255, 240, 215, 0.4),
			0 0.25rem 0.45rem rgba(80, 45, 15, 0.2);
	}

	.gw-opt {
		min-width: 4.4rem;
		border-color: #b07436;
		background: linear-gradient(180deg, #fff8e6, #ffe6b8);
		box-shadow:
			0 0.2rem 0 rgba(140, 90, 40, 0.35),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.7);
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.gw-opt.selected {
		border-color: #3d8fd1;
		background: linear-gradient(180deg, #eef8ff, #cfe8fb);
		box-shadow:
			0 0 0 0.2rem rgba(90, 169, 230, 0.32),
			0 0.2rem 0 rgba(60, 110, 160, 0.35);
		transform: translateY(-0.12rem) scale(1.03);
	}

	.gw-seed-leaf {
		position: absolute;
		top: -0.28rem;
		right: -0.18rem;
		width: 0.8rem;
		height: 0.45rem;
		border-radius: 999px 0 999px 0;
		background: #6bb86c;
		box-shadow: 0 0.1rem 0.2rem rgba(50, 90, 40, 0.25);
		transform: rotate(-18deg);
		pointer-events: none;
	}

	.gw-ghost {
		position: fixed;
		z-index: 80;
		pointer-events: none;
		transform: translate(-50%, -50%) scale(1.06) rotate(-2deg);
		padding: 0.5rem 0.8rem;
		border-radius: 0.8rem;
		border: 2px solid #5aa9e6;
		background: #fff3dd;
		box-shadow: 0 0.6rem 1.1rem rgba(48, 36, 24, 0.25);
		color: var(--ink);
		font-weight: 800;
		font-size: 0.92rem;
		line-height: 1.1;
	}

	/* ── C — Calendar wall (cw-) ──────────────────────────────────────────── */
	.cw-stage {
		background:
			repeating-linear-gradient(
				90deg,
				rgba(245, 166, 35, 0.07) 0 0.55rem,
				transparent 0.55rem 1.7rem
			),
			linear-gradient(180deg, #fff3dd 0%, #ffe9c9 64%, #e8cba3 64%, #d9b98c 100%);
		padding: 0.4rem 0.55rem 0.75rem;
	}

	.cw-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
	}

	.cw-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.34rem;
		background: #b98f62;
		opacity: 0.55;
	}

	.cw-window {
		position: absolute;
		top: 0.8rem;
		right: 0.9rem;
		width: 4.4rem;
		height: 4.8rem;
		border-radius: 0.6rem;
		border: 0.3rem solid #c58a4d;
		background: linear-gradient(180deg, #9fd3fb, #e5f5ff);
		box-shadow:
			inset 0 0 0 0.12rem #fff7ec,
			0 0.25rem 0.4rem rgba(80, 50, 20, 0.16);
		overflow: hidden;
	}

	.cw-window::before,
	.cw-window::after {
		content: '';
		position: absolute;
		background: #fff7ec;
		box-shadow: 0 0 0 1px rgba(160, 120, 70, 0.2);
	}

	.cw-window::before {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.16rem;
		transform: translateX(-50%);
	}

	.cw-window::after {
		top: 50%;
		left: 0;
		right: 0;
		height: 0.16rem;
		transform: translateY(-50%);
	}

	.cw-sun {
		position: absolute;
		top: 0.42rem;
		right: 0.4rem;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff3b0, #ffd24a 60%, #f5a623);
		box-shadow: 0 0 0.6rem rgba(255, 210, 74, 0.7);
		animation: months-sun-pulse 3.6s ease-in-out infinite;
	}

	.cw-cloud {
		position: absolute;
		top: 1.25rem;
		left: 0.22rem;
		width: 1.45rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.3rem 0.15rem 0 -0.08rem #ffffff;
		opacity: 0.92;
		animation: months-cloud-drift 9s ease-in-out infinite alternate;
	}

	.cw-curtain {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0.5rem;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.2rem, #f9c9c9 0.2rem 0.4rem);
		opacity: 0.9;
	}

	.cw-curtain-l {
		left: 0;
		border-radius: 0 0 0.6rem 0;
	}

	.cw-curtain-r {
		right: 0;
		border-radius: 0 0 0 0.6rem;
	}

	.cw-shelf {
		position: absolute;
		top: 1.2rem;
		left: 0.9rem;
		width: 4.6rem;
		height: 0.42rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #cf9552, #a86d34);
		box-shadow: 0 0.2rem 0.35rem rgba(80, 45, 15, 0.22);
	}

	.cw-books {
		position: absolute;
		bottom: 100%;
		left: 0.35rem;
		display: flex;
		align-items: flex-end;
		gap: 0.12rem;
	}

	.cw-books i {
		display: block;
		width: 0.42rem;
		border-radius: 0.1rem 0.1rem 0 0;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.35);
	}

	.cw-books i:nth-child(1) {
		height: 1.5rem;
		background: #f5a623;
	}

	.cw-books i:nth-child(2) {
		height: 1.15rem;
		background: #5da85f;
	}

	.cw-books i:nth-child(3) {
		height: 1.65rem;
		background: #5aa9e6;
	}

	.cw-books i:nth-child(4) {
		height: 1.3rem;
		background: #e4574f;
	}

	.cw-plant {
		position: absolute;
		bottom: 100%;
		right: 0.45rem;
		width: 1.4rem;
		height: 1.7rem;
		transform-origin: 50% 100%;
		animation: months-plant-sway 3.2s ease-in-out infinite;
	}

	.cw-plant::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 0.8rem;
		height: 0.55rem;
		border-radius: 0.15rem 0.15rem 0.4rem 0.4rem;
		background: linear-gradient(180deg, #f0786f, #d84b43);
	}

	.cw-plant i {
		position: absolute;
		display: block;
		width: 0.6rem;
		height: 0.95rem;
		border-radius: 999px 999px 999px 999px;
		background: #6bb86c;
		box-shadow: inset 0 0.08rem 0 rgba(255, 255, 255, 0.3);
		transform-origin: 50% 100%;
	}

	.cw-plant i:nth-child(1) {
		left: 0.32rem;
		bottom: 0.5rem;
		transform: rotate(-28deg);
	}

	.cw-plant i:nth-child(2) {
		left: 0.5rem;
		bottom: 0.62rem;
		height: 1.05rem;
		background: #5da85f;
	}

	.cw-plant i:nth-child(3) {
		right: 0.28rem;
		bottom: 0.5rem;
		transform: rotate(28deg);
	}

	.cw-bunny {
		top: 0.55rem;
		right: 6rem;
		width: 2.9rem;
		height: 2.9rem;
	}

	.cw-calendar {
		position: relative;
		z-index: 3;
		width: min(24rem, 88%);
		margin: 3.55rem auto 0;
		padding: 1rem 0.85rem 0.8rem;
		border-radius: 1rem;
		border: 2px solid #e8d3ad;
		background:
			repeating-linear-gradient(0deg, rgba(232, 211, 173, 0.28) 0 1px, transparent 1px 1.6rem),
			#fffdf7;
		box-shadow:
			0 0.45rem 0.9rem rgba(100, 65, 25, 0.2),
			inset 0 0 0 0.24rem #fff7ec;
	}

	.cw-rings {
		position: absolute;
		top: -0.85rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 0.85rem;
		z-index: 5;
	}

	.cw-rings i {
		display: block;
		width: 0.55rem;
		height: 1.35rem;
		border-radius: 999px;
		border: 0.18rem solid #b0a59a;
		background: linear-gradient(90deg, #e8e0d6, #c7bcb0);
		box-shadow: 0 0.12rem 0.2rem rgba(0, 0, 0, 0.18);
	}

	.cw-context {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.3rem;
		min-height: 2.2rem;
		margin: 0 0 0.55rem;
	}

	.cw-chip {
		min-width: 3.4rem;
		min-height: 1.95rem;
		padding: 0.2rem 0.5rem;
		font-size: 0.84rem;
	}

	.cw-year-strip {
		display: grid;
		grid-template-columns: repeat(var(--months, 12), minmax(0, 1fr));
		gap: 0.16rem;
		width: 100%;
	}

	.cw-year-cell {
		display: grid;
		place-items: center;
		height: 1.75rem;
		border-radius: 0.4rem;
		border: 2px solid #e8b24a;
		background: #ffe8b8;
		color: #5a3d1a;
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1;
	}

	.cw-year-cell.blank {
		border-style: dashed;
		border-color: #d8b98a;
		background: #fff7ea;
		color: #b07a3a;
	}

	.cw-year-cell.target {
		border-style: solid;
		border-color: #3d8fd1;
		background: #eaf5ff;
		color: #3a7db0;
		box-shadow: 0 0 0 0.14rem rgba(90, 169, 230, 0.34);
		animation: months-glow-pulse 1.4s ease-in-out infinite;
	}

	.cw-year-cell.target.filled {
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2d6b32;
		box-shadow: 0 0 0 0.14rem rgba(93, 168, 95, 0.34);
		animation: none;
	}

	.cw-carousel {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		place-items: stretch;
		width: 100%;
		max-width: 19rem;
		min-height: 5.6rem;
		margin: 0 auto;
	}

	.cw-opt {
		display: none;
		width: 100%;
		min-width: 0;
		min-height: 5.6rem;
		flex-direction: column;
		gap: 0.3rem;
		padding: 0.6rem 0.8rem 0.7rem;
		border-radius: 0.9rem;
		overflow: hidden;
	}

	.cw-opt.active {
		display: flex;
	}

	.cw-card-top {
		display: flex;
		gap: 0.28rem;
	}

	.cw-card-top i {
		display: block;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #d8b98a;
	}

	.cw-card-month {
		position: relative;
		z-index: 2;
		font-size: 1.55rem;
		font-weight: 800;
		line-height: 1.1;
		color: var(--ink);
		overflow-wrap: anywhere;
	}

	.cw-card-dots {
		display: grid;
		grid-template-columns: repeat(6, 0.3rem);
		gap: 0.18rem;
		opacity: 0.55;
	}

	.cw-card-dots i {
		display: block;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 0.08rem;
		background: #e2c48e;
	}

	.cw-card-num {
		position: absolute;
		top: 0.45rem;
		right: 0.55rem;
		padding: 0.04rem 0.32rem;
		border-radius: 999px;
		border: 1px solid #e3c99e;
		background: #fff3dd;
		color: #b07a3a;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.3;
	}

	.cw-controls {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem;
		gap: 0.45rem;
		align-items: center;
		margin-top: 0.65rem;
	}

	.cw-arrow {
		display: grid;
		place-items: center;
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border-radius: 50%;
		border: 2px solid #e3c99e;
		background: linear-gradient(180deg, #fffaf0, #ffeccb);
		color: #8f5a1e;
		font: inherit;
		font-size: 1.25rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		box-shadow: 0 0.2rem 0 #e3c99e;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			box-shadow 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.cw-arrow:disabled,
	.cw-confirm:disabled {
		cursor: default;
	}

	.cw-confirm {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		min-height: 2.9rem;
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		border: 2px solid #d98a1f;
		background: linear-gradient(180deg, #ffd166, #f5a623);
		color: #4a2c1a;
		font: inherit;
		font-weight: 800;
		font-size: 1.02rem;
		line-height: 1.1;
		cursor: pointer;
		box-shadow:
			0 0.25rem 0 #c98216,
			0 0.35rem 0.6rem rgba(140, 90, 20, 0.22);
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background-color 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.cw-confirm-tick {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: #fffdf7;
		color: #b4651a;
		font-size: 0.85rem;
		line-height: 1;
	}

	.cw-confirm.good {
		background: linear-gradient(180deg, #8fd08f, #5da85f);
		border-color: #3f8a43;
		color: #fffdf7;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.45),
			0 0.25rem 0 #3f8a43;
	}

	.cw-confirm.good .cw-confirm-tick {
		color: #2d6b32;
	}

	.cw-confirm.retry {
		background: linear-gradient(180deg, #f39a94, #e4574f);
		border-color: #b93a34;
		color: #fffdf7;
		box-shadow: 0 0.25rem 0 #b93a34;
		animation: months-opt-wobble 420ms ease-in-out 1;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 0.9rem 0.7rem 1.15rem;
	}

	.months-done-kicker {
		margin: 0 0 0.4rem;
		font-size: 0.76rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: #b07a3a;
	}

	.months-done-kicker span {
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: none;
		color: var(--ink-soft);
	}

	.months-win-art {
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

	.months-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.months-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.months-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.months-win-stars span:nth-child(2) {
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
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.6rem;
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

	.cue-art .cue-month {
		width: auto;
		min-width: 3.4rem;
		max-width: 100%;
		height: auto;
		min-height: 2.6rem;
		padding: 0.3rem 0.55rem;
		font-size: 0.86rem;
		line-height: 1.15;
		text-align: center;
		overflow-wrap: anywhere;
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
		padding: 0.3rem 0.4rem;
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
		width: 2.75rem;
		height: 2.75rem;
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
		width: 2.75rem;
		height: 2.75rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.78rem;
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
			padding: 0.9rem 0.75rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.months-prompt {
			font-size: 1.28rem;
		}

		.months-helper {
			font-size: 0.84rem;
		}

		.months-stage {
			border-radius: 1.15rem;
		}

		.tr-stage {
			padding: 0.3rem 0.42rem 0.55rem;
		}

		.tr-bunny {
			top: 0.65rem;
			left: 0.55rem;
			width: 2.7rem;
			height: 2.7rem;
		}

		.tr-sign {
			top: 0.95rem;
			left: 3.6rem;
			max-width: calc(100% - 7.3rem);
			font-size: 0.68rem;
			padding: 0.16rem 0.55rem;
		}

		.tr-sun {
			top: 0.55rem;
			right: 0.7rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.tr-cloud-1 {
			left: 30%;
			top: 1.65rem;
			width: 2.5rem;
			height: 0.75rem;
		}

		.tr-cloud-2 {
			left: 60%;
			top: 0.85rem;
			width: 2rem;
			height: 0.6rem;
		}

		.tr-steam {
			top: 3.25rem;
		}

		.tr-rail-area {
			margin-top: 3.45rem;
			padding: 0 0.15rem;
		}

		.tr-engine {
			flex-basis: 2.15rem;
		}

		.tr-train-next {
			gap: 0.3rem;
		}

		.tr-train-next .tr-car {
			font-size: 0.74rem;
			padding-left: 0.25rem;
			padding-right: 0.25rem;
		}

		.tr-train-year {
			grid-template-columns: repeat(4, minmax(0, 1fr));
			gap: 0.48rem 0.32rem;
		}

		.tr-train-year .tr-year-car {
			font-size: 0.68rem;
			min-height: 2.4rem;
			padding: 0.24rem 0.18rem 0.44rem;
		}

		.tr-platform {
			margin: 0.68rem 0.12rem 0;
			padding: 0.55rem 0.32rem 0.4rem;
		}

		.tr-options {
			gap: 0.42rem;
		}

		.month-opt {
			min-width: 4.4rem;
			padding: 0.4rem 0.55rem 0.42rem;
			font-size: 0.86rem;
		}

		.gw-stage {
			padding: 0.3rem 0.42rem 0.6rem;
		}

		.gw-bunny {
			top: 0.4rem;
			left: 0.55rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		.gw-sun {
			top: 0.5rem;
			right: 0.7rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.gw-cloud-1 {
			left: 30%;
			top: 1.05rem;
			width: 2.4rem;
			height: 0.7rem;
		}

		.gw-cloud-2 {
			top: 1.75rem;
			left: 62%;
			width: 1.9rem;
			height: 0.58rem;
		}

		.gw-fence {
			top: 2.45rem;
			height: 1.25rem;
		}

		.gw-butterfly-1 {
			top: 1.65rem;
			left: 24%;
		}

		.gw-butterfly-2 {
			top: 2.2rem;
			right: 22%;
		}

		.gw-wheel-wrap {
			width: min(16.6rem, 92%);
			margin-top: 3.1rem;
		}

		.gw-station {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 0.64rem;
		}

		.gw-center {
			font-size: 0.7rem;
		}

		.gw-season {
			font-size: 0.5rem;
			padding: 0.06rem 0.3rem;
		}

		.gw-coach {
			margin-top: 0.5rem;
			font-size: 0.76rem;
		}

		.gw-tray {
			gap: 0.4rem;
			padding: 0.42rem 0.35rem 0.42rem;
		}

		.cw-stage {
			padding: 0.32rem 0.42rem 0.65rem;
		}

		.cw-shelf {
			top: 0.72rem;
			left: 0.55rem;
			width: 3.5rem;
		}

		.cw-books i {
			width: 0.34rem;
		}

		.cw-books i:nth-child(1) {
			height: 1.15rem;
		}

		.cw-books i:nth-child(2) {
			height: 0.9rem;
		}

		.cw-books i:nth-child(3) {
			height: 1.3rem;
		}

		.cw-books i:nth-child(4) {
			height: 1rem;
		}

		.cw-plant {
			transform: scale(0.82);
			transform-origin: 50% 100%;
		}

		.cw-window {
			top: 0.55rem;
			right: 0.65rem;
			width: 3.1rem;
			height: 3.05rem;
			border-width: 0.24rem;
		}

		.cw-sun {
			top: 0.3rem;
			right: 0.28rem;
			width: 0.8rem;
			height: 0.8rem;
		}

		.cw-cloud {
			top: 0.95rem;
			left: 0.18rem;
			width: 1.1rem;
			height: 0.34rem;
		}

		.cw-bunny {
			top: 0.35rem;
			right: 4.5rem;
			width: 2.4rem;
			height: 2.4rem;
		}

		.cw-calendar {
			width: min(24rem, 90%);
			margin-top: 3.2rem;
			padding: 0.95rem 0.6rem 0.72rem;
		}

		.cw-context {
			margin-bottom: 0.45rem;
		}

		.cw-year-cell {
			height: 1.55rem;
			font-size: 0.6rem;
			border-radius: 0.32rem;
		}

		.cw-carousel {
			min-height: 5.2rem;
		}

		.cw-opt {
			min-height: 5.2rem;
			padding: 0.5rem 0.6rem 0.55rem;
		}

		.cw-card-month {
			font-size: 1.36rem;
		}

		.cw-controls {
			gap: 0.32rem;
			margin-top: 0.55rem;
		}

		.cw-arrow,
		.cw-confirm {
			min-height: 2.75rem;
		}

		.cw-confirm {
			font-size: 0.94rem;
			padding: 0.32rem 0.5rem;
		}

		.cw-confirm-tick {
			width: 1.3rem;
			height: 1.3rem;
		}

		.months-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.45rem;
		}

		.proto-switcher {
			gap: 0.28rem;
			padding: 0.28rem 0.32rem;
			font-size: 0.74rem;
		}

		.proto-switcher-label {
			font-size: 0.7rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.months-shell *,
		.months-shell *::before,
		.months-shell *::after {
			transition-duration: 0s !important;
		}

		.months-shell :global(.idle-bob),
		.months-shell :global(.idle-bob-btn),
		.tr-sun,
		.tr-cloud,
		.tr-steam,
		.tr-car-open,
		.gw-sun,
		.gw-cloud,
		.gw-butterfly,
		.gw-spot.ready,
		.gw-spot.good,
		.cw-sun,
		.cw-cloud,
		.cw-plant,
		.cw-year-cell.target,
		.tr-bunny.hop,
		.gw-bunny.hop,
		.cw-bunny.hop,
		.month-opt.good,
		.month-opt.wrong,
		.cw-confirm.retry,
		.opt-burst,
		.opt-spark,
		.months-win-art,
		.months-win-stars span,
		.months-win-cue :global(svg) {
			animation: none !important;
		}

		.opt-burst {
			display: none !important;
		}

		.month-opt.good,
		.month-opt.wrong,
		.tr-bunny.hop,
		.gw-bunny.hop,
		.cw-bunny.hop {
			transform: none !important;
		}
	}
</style>
