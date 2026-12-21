<script lang="ts">
	/**
	 * B — Seasons garden wheel (Months of the year).
	 * A fenced garden with sun, clouds, butterflies and flowers, and a wooden year
	 * wheel ringed by twelve numbered season stations around a hub showing the
	 * season. Month seeds sit in a wooden tray: pick a month seed, then plant it in
	 * the open spot on the wheel (tap seed → tap spot, tap spot → tap seed, or drag
	 * the seed onto the spot).
	 * Levels 1–5 (next): the wheel highlights the open station that follows the
	 * shown months, with the month seed options in the tray.
	 * Levels 6–10 (fill): every missing month opens as a station on the year wheel;
	 * fill them all from the seed tray (with a decoy from level 8).
	 * Every right answer gives a green/honey highlight, six sparks, a bunny hop,
	 * localized "Yes!", the correct sound and a 1040 ms hold — the current pip
	 * waits empty through the hold, then fills and advances (or wins). A wrong seed
	 * wobbles coral with localized "Try again!" and locks input for 900 ms (misses
	 * counted, no fail state). Hints arrive after 20 s idle or with "? Help":
	 * stage 1 shows the wheel hint, stage 2 highlights the answer seed and station.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		MONTHS_ROUNDS,
		MAX_MONTHS_LEVEL,
		YEAR_MONTHS,
		getMonthsLevel,
		pickRounds,
		type MonthId,
		type MonthsRound
	} from '#lib/months.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const PARTIAL_MS = 520;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-1.9rem', y: '-1.4rem', r: '-25deg', d: 0 },
		{ x: '1.7rem', y: '-1.6rem', r: '20deg', d: 40 },
		{ x: '-1.8rem', y: '1.1rem', r: '15deg', d: 80 },
		{ x: '1.9rem', y: '1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.8rem', r: '-10deg', d: 55 }
	] as const;

	type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn';

	/** Meteorological seasons: Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn. */
	const MONTH_SEASONS: SeasonId[] = [
		'winter',
		'winter',
		'spring',
		'spring',
		'spring',
		'summer',
		'summer',
		'summer',
		'autumn',
		'autumn',
		'autumn',
		'winter'
	];

	/** Twelve stations clockwise from January at the top. */
	const WHEEL_STATIONS = YEAR_MONTHS.map((month, index) => {
		const angle = ((index * 30 - 90) * Math.PI) / 180;
		return {
			month,
			index,
			season: MONTH_SEASONS[index],
			x: 50 + 41 * Math.cos(angle),
			y: 50 + 41 * Math.sin(angle)
		};
	});

	function seasonForMonth(month: MonthId): SeasonId {
		return MONTH_SEASONS[YEAR_MONTHS.indexOf(month)] ?? 'winter';
	}

	interface DragState {
		id: MonthId;
		pointerId: number;
		startX: number;
		startY: number;
		x: number;
		y: number;
		offsetX: number;
		offsetY: number;
		width: number;
		height: number;
		active: boolean;
	}

	let rounds = $state<MonthsRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let placed = $state<Record<string, boolean>>({});
	let selectedSeed = $state<MonthId | null>(null);
	let selectedStation = $state<MonthId | null>(null);
	let drag = $state<DragState | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let goodSeed = $state<MonthId | null>(null);
	let goodStation = $state<MonthId | null>(null);
	let wrongSeed = $state<MonthId | null>(null);
	let wrongStation = $state<MonthId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let partialTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getMonthsLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const stageHint = $derived(hintStage(misses, manualHints, idleHint));
	const isFill = $derived(current?.mode === 'fill');
	const fillRound = $derived(current?.mode === 'fill' ? current : null);
	const nextRound = $derived(current?.mode === 'next' ? current : null);
	const busy = $derived(feedback !== null);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const blanks = $derived(fillRound?.blanks ?? []);
	const placedCount = $derived(blanks.filter((month) => placed[month]).length);
	const nextBlank = $derived(
		fillRound ? (fillRound.blanks.find((month) => !placed[month]) ?? null) : null
	);
	const answerMonth = $derived(
		nextRound ? nextRound.answer : (nextBlank ?? goodStation ?? blanks[0] ?? null)
	);
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(
		won
			? (rounds?.length ?? MONTHS_ROUNDS)
			: Math.min(roundIndex + 1, rounds?.length ?? MONTHS_ROUNDS)
	);
	const promptText = $derived(isFill ? m.months_fill_prompt() : m.months_prompt());
	const hintText = $derived(isFill ? m.months_fill_hint() : m.months_hint());
	const helperText = $derived(
		correct ? m.correctTap() : wrongActive ? m.tryAgain() : m.months_wheel_hint()
	);
	const hintsVisible = $derived(stageHint >= 1 && feedback === null && !won && current !== null);
	const hintTarget = $derived(
		hintsVisible && stageHint === 2 ? (isFill ? nextBlank : (nextRound?.answer ?? null)) : null
	);
	const options = $derived(nextRound ? nextRound.options : fillRound ? fillRound.tray : []);
	const hubSeason = $derived<SeasonId>(
		nextRound
			? seasonForMonth(nextRound.answer)
			: goodStation
				? seasonForMonth(goodStation)
				: selectedStation
					? seasonForMonth(selectedStation)
					: selectedSeed
						? seasonForMonth(selectedSeed)
						: nextBlank
							? seasonForMonth(nextBlank)
							: 'winter'
	);
	const hubCenter = $derived.by(() => {
		if (nextRound) {
			if (correct) return `${labelFor(nextRound.answer)} ✓`;
			const lastShown = nextRound.shown[nextRound.shown.length - 1] ?? 'jan';
			return `${labelFor(lastShown)} → ?`;
		}
		if (fillRound) {
			if (correct && goodStation) return `${labelFor(goodStation)} ✓`;
			if (selectedStation) return labelFor(selectedStation);
			if (selectedSeed) return labelFor(selectedSeed);
			return '?';
		}
		return '?';
	});
	const coachText = $derived(
		drag?.active ? m.months_drop() : selectedSeed ? m.months_tap_slot() : m.months_drag()
	);

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/months', { locale }));
	const nextHref = $derived(localizeHref(`/play/months/${levelNumber + 1}`, { locale }));

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function labelFor(month: MonthId): string {
		if (month === 'jan') return m.month_jan();
		if (month === 'feb') return m.month_feb();
		if (month === 'mar') return m.month_mar();
		if (month === 'apr') return m.month_apr();
		if (month === 'may') return m.month_may();
		if (month === 'jun') return m.month_jun();
		if (month === 'jul') return m.month_jul();
		if (month === 'aug') return m.month_aug();
		if (month === 'sep') return m.month_sep();
		if (month === 'oct') return m.month_oct();
		if (month === 'nov') return m.month_nov();
		return m.month_dec();
	}

	function seasonName(season: SeasonId): string {
		if (season === 'winter') return m.season_winter();
		if (season === 'spring') return m.season_spring();
		if (season === 'summer') return m.season_summer();
		return m.season_autumn();
	}

	function isOpenStation(month: MonthId): boolean {
		if (nextRound) return nextRound.answer === month;
		if (fillRound) return fillRound.blanks.includes(month) && !placed[month];
		return false;
	}

	function isBlankMonth(month: MonthId): boolean {
		return !!fillRound && fillRound.blanks.includes(month);
	}

	function clearIdleTimer(): void {
		if (idleTimer) {
			clearTimeout(idleTimer);
			idleTimer = null;
		}
	}
	function clearWrongTimer(): void {
		if (wrongTimer) {
			clearTimeout(wrongTimer);
			wrongTimer = null;
		}
	}
	function clearPartialTimer(): void {
		if (partialTimer) {
			clearTimeout(partialTimer);
			partialTimer = null;
		}
	}
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearPartialTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function resetMarks(): void {
		feedback = null;
		goodSeed = null;
		goodStation = null;
		wrongSeed = null;
		wrongStation = null;
	}

	function poke(): void {
		clearIdleTimer();
		if (won) return;
		idleTimer = setTimeout(() => {
			idleTimer = null;
			if (alive && !won) idleHint = true;
		}, IDLE_MS);
	}

	function startRound(): void {
		clearRoundTimers();
		placed = {};
		selectedSeed = null;
		selectedStation = null;
		drag = null;
		resetMarks();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		poke();
	}

	function startLevel(): void {
		if (!config) return;
		clearTimers();
		const picked = pickRounds(config);
		rounds = picked;
		roundIndex = 0;
		pips = Array.from({ length: picked.length }, () => false);
		won = false;
		startRound();
	}

	function syncLevel(): void {
		if (!config) return;
		clearTimers();
		alive = true;
		rounds = null;
		roundIndex = 0;
		pips = Array.from({ length: MONTHS_ROUNDS }, () => false);
		placed = {};
		selectedSeed = null;
		selectedStation = null;
		drag = null;
		resetMarks();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		won = false;
		const cleared = loadProgress(localStorage)['months'].cleared;
		unlocked = isLevelOpen(cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function completeRound(roundAtAnswer: number, snapshot: MonthsRound[]): void {
		const lastRound = roundAtAnswer + 1 >= snapshot.length;
		clearHoldTimer();
		holdTimer = setTimeout(() => {
			holdTimer = null;
			if (!alive) return;
			pips = pips.map((done, index) => (index === roundAtAnswer ? true : done));
			resetMarks();
			selectedSeed = null;
			selectedStation = null;
			drag = null;
			if (lastRound) {
				won = true;
				playSfx('win');
				clearIdleTimer();
				clearRoundTimers();
				const progress = loadProgress(localStorage);
				clearLevel(progress, 'months', levelNumber);
				saveProgress(progress, localStorage);
			} else {
				roundIndex = roundAtAnswer + 1;
				startRound();
			}
		}, ADVANCE_MS);
	}

	function tryPlace(seed: MonthId, station: MonthId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!isOpenStation(station)) return;
		poke();
		const snapshot = rounds;
		const roundAtAnswer = roundIndex;
		if (seed === station) {
			selectedSeed = null;
			selectedStation = null;
			drag = null;
			goodSeed = seed;
			goodStation = station;
			wrongSeed = null;
			wrongStation = null;
			feedback = 'correct';
			playSfx('correct');
			if (nextRound) {
				completeRound(roundAtAnswer, snapshot);
				return;
			}
			if (fillRound) {
				placed = { ...placed, [station]: true };
				const done = fillRound.blanks.every((month) => month === station || placed[month]);
				if (done) {
					completeRound(roundAtAnswer, snapshot);
				} else {
					clearPartialTimer();
					partialTimer = setTimeout(() => {
						partialTimer = null;
						if (!alive) return;
						resetMarks();
					}, PARTIAL_MS);
				}
			}
		} else {
			misses += 1;
			goodSeed = null;
			goodStation = null;
			wrongSeed = seed;
			wrongStation = station;
			selectedSeed = null;
			selectedStation = null;
			drag = null;
			feedback = 'wrong';
			playSfx('wrong');
			clearWrongTimer();
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				resetMarks();
			}, WRONG_MS);
		}
	}

	function selectSeed(month: MonthId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (placed[month]) return;
		poke();
		if (selectedStation) {
			tryPlace(month, selectedStation);
			return;
		}
		selectedSeed = selectedSeed === month ? null : month;
	}

	function onSeedClick(month: MonthId, event: MouseEvent): void {
		// Pointer taps are handled on pointerup; this keeps keyboard activation working.
		if (event.detail !== 0) return;
		selectSeed(month);
	}

	function selectStation(station: MonthId): void {
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		if (!isOpenStation(station)) return;
		poke();
		if (selectedSeed) {
			tryPlace(selectedSeed, station);
			return;
		}
		selectedStation = selectedStation === station ? null : station;
	}

	function stationAtPoint(clientX: number, clientY: number): MonthId | null {
		const stack = document.elementsFromPoint(clientX, clientY);
		for (const node of stack) {
			if (!(node instanceof HTMLElement)) continue;
			const spot = node.closest<HTMLElement>('.gw-spot[data-month]');
			if (spot) {
				const id = spot.dataset.month as MonthId | undefined;
				if (id && isOpenStation(id)) return id;
			}
		}
		return null;
	}

	function onSeedPointerDown(month: MonthId, event: PointerEvent): void {
		if (
			!alive ||
			won ||
			rounds === null ||
			current === null ||
			feedback !== null ||
			placed[month] ||
			event.button !== 0
		) {
			return;
		}
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		event.preventDefault();
		poke();
		const rect = target.getBoundingClientRect();
		drag = {
			id: month,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			x: rect.left,
			y: rect.top,
			offsetX: event.clientX - rect.left,
			offsetY: event.clientY - rect.top,
			width: rect.width,
			height: rect.height,
			active: false
		};
		try {
			target.setPointerCapture(event.pointerId);
		} catch {
			/* ignore */
		}
	}

	function onPointerMove(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		if (!alive || won || feedback !== null) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
			selectedSeed = drag.id;
			selectedStation = null;
			drag = { ...drag, active: true };
		}
		if (!drag.active) return;
		event.preventDefault();
		drag = {
			...drag,
			x: event.clientX - drag.offsetX,
			y: event.clientY - drag.offsetY
		};
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const wasDrag = drag.active;
		const id = drag.id;
		const x = event.clientX;
		const y = event.clientY;
		drag = null;
		if (!wasDrag) {
			selectSeed(id);
			return;
		}
		if (!alive || won || rounds === null || current === null || feedback !== null) return;
		poke();
		const station = stationAtPoint(x, y);
		if (station) tryPlace(id, station);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		drag = null;
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
		drag = null;
	});
</script>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.months_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p>{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="gw-prompt">…</p>
	</div>
{:else if !unlocked}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card win">
		<div class="win-art" aria-hidden="true"><span style="font-size: 3.5rem;">🔒</span></div>
		<h2>{m.level({ n: levelNumber })} — {m.locked()}</h2>
		<p class="cheer">{m.lockedDetail({ n: levelNumber - 1 })}</p>
		<div class="actions">
			<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
		</div>
	</div>
{:else}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card gw-card">
		{#if !won}
			<div class="game-top">
				<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
				<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
			</div>
			{#if current && rounds}
				<div class="gw-wrap">
					<p class="gw-prompt">{promptText}</p>
					<p class="gw-hint">{hintText}</p>
					<p
						class="gw-helper feedback"
						class:good={feedback === 'correct'}
						class:retry={feedback === 'wrong'}
						aria-live="polite"
					>
						{helperText}
					</p>
					<div class="gw-pips" aria-hidden="true">
						{#each pips as done, index (index)}
							<span
								class="gw-pip"
								class:full={done}
								data-pip={index}
								data-full={done ? 'true' : 'false'}
							></span>
						{/each}
					</div>
					{#if nextRound}
						<div class="gw-next-row" role="group" aria-label={promptText}>
							{#each nextRound.shown as month (month)}
								<span class="month-chip shown" data-month={month}>{labelFor(month)}</span>
							{/each}
							<span class="month-chip blank" class:filled={correct}>
								{correct ? labelFor(nextRound.answer) : '?'}
							</span>
						</div>
					{:else if fillRound}
						<p class="gw-blank-note">
							<span class="gw-slot-pill">{m.months_slot()}</span>
							<span class="gw-blank-count">{placedCount} / {fillRound.blanks.length}</span>
						</p>
					{/if}

					<div
						class="gw-stage months-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-phase={phase}
						data-board={boardNumber}
						data-round={roundIndex + 1}
						data-total={rounds.length}
						data-mode={current.mode}
						data-answer={answerMonth ?? ''}
						data-options={options.join(',')}
						data-shown={nextRound ? nextRound.shown.join(',') : ''}
						data-blanks={blanks.join(',')}
						data-placed={blanks.filter((month) => placed[month]).join(',')}
						data-decoy={fillRound
							? (fillRound.tray.find((month) => !fillRound.blanks.includes(month)) ?? '')
							: ''}
						data-feedback={feedback ?? ''}
						data-misses={misses}
						data-stage={stageHint}
						data-selected-seed={selectedSeed ?? ''}
						data-selected-station={selectedStation ?? ''}
						data-reduced={reduced ? 'true' : 'false'}
					>
						{#key roundIndex}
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
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<div class="gw-wheel-wrap">
								<div
									class="gw-wheel"
									class:settled={correct}
									data-season={hubSeason}
									role="group"
									aria-label={promptText}
								>
									<div class="gw-hub" data-season={hubSeason}>
										<span class="gw-season">{seasonName(hubSeason)}</span>
										<strong class="gw-center">{hubCenter}</strong>
										{#if fillRound}
											<span class="gw-spot-count">{placedCount} / {blanks.length}</span>
										{/if}
									</div>
									{#each WHEEL_STATIONS as station (station.month)}
										{@const month = station.month}
										{#if isOpenStation(month)}
											<button
												type="button"
												class="gw-spot"
												class:ready={selectedSeed !== null && !busy}
												class:selected={selectedStation === month && !busy}
												class:good={correct && goodStation === month}
												class:wrong={wrongActive && wrongStation === month}
												class:hint={hintTarget === month}
												data-month={month}
												data-target="true"
												data-blank="true"
												style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
												disabled={busy || won}
												aria-label={m.months_slot()}
												onclick={() => selectStation(month)}
											>
												{#if correct && goodStation === month}
													<span class="gw-spot-tick">✓</span>
													{#if !reduced}
														<span class="gw-burst" aria-hidden="true">
															{#each SPARKS as spark, index (index)}
																<i
																	class="gw-spark"
																	style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
																></i>
															{/each}
														</span>
													{/if}
												{:else}
													<span class="gw-spot-q">?</span>
												{/if}
											</button>
										{:else if isBlankMonth(month) && placed[month]}
											<span
												class="gw-station gw-station-filled"
												class:good={correct && goodStation === month}
												data-month={month}
												data-state="filled"
												style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
											>
												<span class="gw-spot-tick">✓</span>
												{#if correct && goodStation === month && !reduced}
													<span class="gw-burst" aria-hidden="true">
														{#each SPARKS as spark, index (index)}
															<i
																class="gw-spark"
																style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															></i>
														{/each}
													</span>
												{/if}
											</span>
										{:else if nextRound && nextRound.shown.includes(month)}
											<span
												class="gw-station gw-station-shown"
												data-month={month}
												data-state="shown"
												style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
											>
												{station.index + 1}
											</span>
										{:else if fillRound && !isBlankMonth(month)}
											<span
												class="gw-station gw-station-fixed"
												data-month={month}
												data-state="fixed"
												style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
											>
												{station.index + 1}
											</span>
										{:else}
											<span
												class="gw-station gw-station-future"
												data-month={month}
												data-state="future"
												style={`left:${station.x}%; top:${station.y}%; --season: var(--gw-${station.season});`}
											>
												·
											</span>
										{/if}
									{/each}
								</div>
							</div>
							<p class="gw-coach" aria-live="polite">{coachText}</p>
							<div class="gw-tray months-options" role="group" aria-label={promptText}>
								{#each options as month (month)}
									{#if !placed[month]}
										<button
											type="button"
											class="month-opt gw-opt"
											class:selected={selectedSeed === month && !busy}
											class:good={correct && goodSeed === month}
											class:wrong={wrongActive && wrongSeed === month}
											class:hint={hintTarget === month}
											data-month={month}
											data-option={month}
											data-correct={month === answerMonth ? 'true' : 'false'}
											disabled={busy || won}
											aria-label={labelFor(month)}
											aria-pressed={selectedSeed === month}
											onclick={(event) => onSeedClick(month, event)}
											onpointerdown={(event) => onSeedPointerDown(month, event)}
										>
											<span class="gw-seed-leaf" aria-hidden="true"></span>
											<span class="opt-label">{labelFor(month)}</span>
										</button>
									{/if}
								{/each}
							</div>
							{#if drag?.active}
								<div
									class="gw-ghost month-opt"
									style={`left:${drag.x}px; top:${drag.y}px; width:${drag.width}px; height:${drag.height}px;`}
									aria-hidden="true"
								>
									<span class="gw-seed-leaf"></span>
									<span class="opt-label">{labelFor(drag.id)}</span>
								</div>
							{/if}
						{/key}
					</div>

					{#if hintsVisible}
						<div class="hint-box gw-hintbox">
							{#if stageHint === 1}
								{m.months_wheel_help()}
							{:else}
								{m.shapes_hint_this()}
							{/if}
						</div>
					{/if}
				</div>
			{:else}
				<p class="gw-prompt">…</p>
			{/if}
		{:else}
			<div
				class="gw-stage months-stage"
				data-phase="done"
				data-board={rounds?.length ?? MONTHS_ROUNDS}
			>
				<Confetti />
				<div class="win gw-win">
					<div class="gw-win-art" aria-hidden="true">
						<span class="gw-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="gw-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{m.levelComplete()}</h2>
					<p class="cheer">{m.cheer()}</p>
					<div class="gw-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					{#if levelNumber >= MAX_MONTHS_LEVEL}
						<p>{m.finishGame()}</p>
					{/if}
					<div class="actions">
						{#if levelNumber < MAX_MONTHS_LEVEL}
							<a class="btn" href={nextHref}>{m.nextLevel()}</a>
						{/if}
						<button class="btn secondary" type="button" onclick={startLevel}>{m.replay()}</button>
						<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
					</div>
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.gw-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.gw-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.gw-hint {
		margin: 0.2rem 0 0;
		text-align: center;
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.gw-helper {
		width: fit-content;
		max-width: 100%;
		min-height: 0;
		margin: 0.45rem auto 0.1rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.92rem;
		font-weight: 700;
		line-height: 1.35;
		text-align: center;
		transition:
			background 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.gw-helper.good {
		background: #eef9ea;
		border-color: #b9e0b4;
		color: #2d6b32;
	}

	.gw-helper.retry {
		background: #fdecea;
		border-color: #f2b8b3;
		color: #b93a34;
	}

	.gw-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0.5rem auto 0.55rem;
		padding: 0.3rem 0.55rem;
		border-radius: 0.7rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.gw-pip {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.gw-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.gw-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 900;
	}

	.gw-next-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		margin: 0 0 0.55rem;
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

	.gw-blank-note {
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin: 0 0 0.55rem;
	}

	.gw-slot-pill {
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

	.gw-blank-count {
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

	.gw-hintbox {
		margin-top: 0.85rem;
	}

	/* ── Win card ─────────────────────────────────────────────────────────── */
	.gw-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #d9a66c;
		box-shadow:
			inset 0 0 0 4px #fffdf7,
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.gw-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.gw-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gw-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.gw-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.gw-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Stage + shared month option mechanics ────────────────────────────── */
	.gw-stage {
		position: relative;
		width: 100%;
		border-radius: 1.35rem;
		overflow: clip;
		isolation: isolate;
		border: 2.5px solid #cfe0b4;
		background: linear-gradient(
			180deg,
			#bfe3fb 0%,
			#e3f3ff 22%,
			#d8f0c8 38%,
			#b6df9a 62%,
			#8fc46e 100%
		);
		padding: 0.35rem 0.55rem 0.7rem;
		user-select: none;
		transition: box-shadow 160ms ease;
	}

	.gw-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 1rem;
	}

	.gw-stage.good {
		box-shadow: inset 0 0 0 3px rgba(111, 191, 115, 0.5);
	}

	.gw-stage.wrong {
		box-shadow: inset 0 0 0 3px rgba(228, 87, 79, 0.4);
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

	.gw-burst {
		position: absolute;
		left: 50%;
		top: 48%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.gw-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: gw-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.gw-spark:nth-child(2n) {
		background: #ffd166;
	}

	.gw-spark:nth-child(3n) {
		background: #fff3c4;
	}

	.month-opt.good {
		z-index: 5;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem #f5a623,
			0 0 0 0.46rem rgba(245, 166, 35, 0.32),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.22);
		animation: gw-opt-hop 780ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.month-opt.wrong {
		z-index: 5;
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.24rem #e4574f,
			0 0 0 0.42rem rgba(228, 87, 79, 0.26);
		animation: gw-opt-wobble 420ms ease-in-out 1;
	}

	.month-opt.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0.3rem 0.6rem rgba(140, 90, 20, 0.2);
		animation: gw-hint-pulse 0.95s ease-in-out infinite;
	}

	/* ── Garden scene ─────────────────────────────────────────────────────── */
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
		animation: gw-sun-pulse 3.6s ease-in-out infinite;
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
		animation: gw-cloud-drift 12s ease-in-out infinite alternate;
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
		animation: gw-butterfly-flutter 2.9s ease-in-out infinite;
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
		position: absolute;
		z-index: 4;
		top: 0.5rem;
		left: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 30%, #fffdf7, #ffeccb);
		border: 2px solid #ecd3a6;
		box-shadow: 0 0.2rem 0.45rem rgba(120, 80, 30, 0.18);
		padding: 0.1rem;
	}

	.gw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gw-bunny.hop {
		animation: gw-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	/* ── Year wheel ───────────────────────────────────────────────────────── */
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

	.gw-station-filled {
		background: #eaf7e6;
		border-color: #5da85f;
		color: #2d6b32;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0.12rem 0.25rem rgba(80, 50, 20, 0.2),
			inset 0 0.08rem 0 rgba(255, 255, 255, 0.55);
	}

	.gw-station-filled.good {
		z-index: 5;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.28rem #f5a623,
			0 0.3rem 0.6rem rgba(90, 110, 40, 0.28);
		animation: gw-spot-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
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
		animation: gw-spot-pulse 1.25s ease-in-out infinite;
	}

	.gw-spot.selected {
		transform: translate(-50%, -50%) scale(1.08);
		border-style: solid;
		border-color: #3d8fd1;
		background: #eaf5ff;
		color: #3a7db0;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.34rem rgba(90, 169, 230, 0.4),
			0 0.25rem 0.5rem rgba(60, 110, 160, 0.25);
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
		animation: gw-spot-pop 480ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gw-spot.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #fdeceb;
		color: #b93a34;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.26rem rgba(228, 87, 79, 0.34);
		animation: gw-opt-wobble 420ms ease-in-out 1;
	}

	.gw-spot.hint {
		border-color: #f5a623;
		box-shadow:
			0 0 0 2px var(--season, #c58a4d),
			0 0 0 0.34rem rgba(245, 166, 35, 0.55),
			0 0.3rem 0.6rem rgba(140, 90, 20, 0.24);
		animation: gw-hint-pulse 0.95s ease-in-out infinite;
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
		border-color: #3d8fd1;
		background: #fff3dd;
		box-shadow: 0 0.6rem 1.1rem rgba(48, 36, 24, 0.25);
		color: var(--ink);
		font-weight: 800;
		line-height: 1.1;
	}

	/* ── Keyframes ────────────────────────────────────────────────────────── */
	@keyframes gw-spark-fly {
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

	@keyframes gw-opt-hop {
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

	@keyframes gw-opt-wobble {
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

	@keyframes gw-spot-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 2px var(--season, #c58a4d),
				0 0 0 0.3rem rgba(90, 169, 230, 0.3),
				0 0.2rem 0.45rem rgba(60, 110, 160, 0.22);
		}
		50% {
			box-shadow:
				0 0 0 2px var(--season, #c58a4d),
				0 0 0 0.45rem rgba(90, 169, 230, 0.48),
				0 0.3rem 0.6rem rgba(60, 110, 160, 0.28);
		}
	}

	@keyframes gw-spot-pop {
		0% {
			transform: translate(-50%, -50%) scale(0.8);
		}
		55% {
			transform: translate(-50%, -50%) scale(1.16);
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
		}
	}

	@keyframes gw-hint-pulse {
		0%,
		100% {
			filter: brightness(1);
		}
		50% {
			filter: brightness(1.08);
		}
	}

	@keyframes gw-bunny-hop {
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

	@keyframes gw-sun-pulse {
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

	@keyframes gw-cloud-drift {
		from {
			transform: translateX(-0.5rem);
		}
		to {
			transform: translateX(0.8rem);
		}
	}

	@keyframes gw-butterfly-flutter {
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

	/* ── Responsive ───────────────────────────────────────────────────────── */
	@media (max-width: 34rem) {
		.gw-prompt {
			font-size: 1.35rem;
		}

		.gw-hint {
			font-size: 0.86rem;
		}

		.gw-helper {
			font-size: 0.84rem;
		}

		.gw-stage {
			border-radius: 1.15rem;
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
			width: min(15.6rem, 90%);
			margin-top: 2.9rem;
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
			margin-top: 0.45rem;
			font-size: 0.76rem;
		}

		.gw-tray {
			gap: 0.4rem;
			margin-top: 0.42rem;
			padding: 0.42rem 0.35rem 0.42rem;
		}

		.month-opt {
			min-width: 4.4rem;
			padding: 0.4rem 0.55rem 0.42rem;
			font-size: 0.86rem;
		}

		.gw-win-art {
			width: 10rem;
		}

		.gw-win-cue {
			width: 4rem;
			height: 4rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.gw-stage,
		.gw-stage *,
		.gw-stage *::before,
		.gw-stage *::after,
		.gw-win *,
		.gw-win *::before,
		.gw-win *::after,
		.gw-pip,
		.gw-helper,
		.gw-prompt,
		.gw-hint,
		.gw-win-art,
		.gw-win-cue :global(svg),
		.gw-card *,
		.gw-card *::before,
		.gw-card *::after {
			animation: none !important;
			transition: none !important;
		}

		.gw-burst {
			display: none !important;
		}

		.month-opt.good,
		.month-opt.wrong {
			transform: none !important;
		}

		.gw-bunny.hop {
			transform: none !important;
		}
	}
</style>
