<script lang="ts">
	/**
	 * Days of the week — A Week Train (folded redesign).
	 * Sunny station platform: Bunny the stationmaster, Lumi sun, hills and clouds
	 * behind a week train. Next mode (levels 1–5): the shown carriages sit on the
	 * track with one glowing blank carriage; the child taps the matching day
	 * ticket from the platform rack. Fill mode (levels 6–10): the full seven-car
	 * week train has blank carriages and a tray of day tickets (sometimes with a
	 * decoy); tap a blank carriage then its ticket, or drag a ticket onto the
	 * carriage. Correct answers glow green/honey, throw six sparks, make Bunny
	 * hop and hold "Yes!" for 1040 ms while the current pip waits empty, then
	 * fill and advance. Wrong answers turn coral, wobble, show "Try again!" and
	 * lock input for 900 ms (misses counted, no fail state). Hints come after
	 * 20 s idle or "? Help": stage 1 explains the train, stage 2 highlights the
	 * answer.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { hintStage, isLevelOpen } from '#lib/count-fruit.js';
	import {
		DAYS_ROUNDS,
		MAX_DAYS_LEVEL,
		getDaysLevel,
		pickRounds,
		type DayId,
		type DaysRound
	} from '#lib/days-week.js';
	import { clearLevel, loadProgress, saveProgress } from '#lib/progress.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';
	import { playSfx } from '#lib/sound.js';

	const IDLE_MS = 20000;
	const WRONG_MS = 900;
	const ADVANCE_MS = 1040;
	const DRAG_THRESHOLD = 8;
	const TR_ROOFS = ['#e4574f', '#5aa9e6', '#f5a623', '#9b7ed9', '#5da85f', '#f4a3a3'];
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	interface DragState {
		id: DayId;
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

	let rounds = $state<DaysRound[] | null>(null);
	let roundIndex = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let placed = $state<Partial<Record<DayId, boolean>>>({});
	let selectedSlot = $state<DayId | null>(null);
	let selectedTicket = $state<DayId | null>(null);
	let drag = $state<DragState | null>(null);
	let misses = $state(0);
	let manualHints = $state(0);
	let idleHint = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrongTicket = $state<DayId | null>(null);
	let wrongSlot = $state<DayId | null>(null);
	let lastPlaced = $state<DayId | null>(null);
	let won = $state(false);
	let decided = $state(false);
	let unlocked = $state(true);
	let syncedLevel = $state(0);
	let reduced = $state(false);
	let alive = true;

	let idleTimer: ReturnType<typeof setTimeout> | null = null;
	let wrongTimer: ReturnType<typeof setTimeout> | null = null;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;

	const levelNumber = $derived(Number.parseInt(page.params.level ?? '', 10));
	const config = $derived(getDaysLevel(levelNumber));
	const current = $derived(rounds !== null ? (rounds[roundIndex] ?? null) : null);
	const lastRound = $derived(
		rounds !== null && rounds.length > 0 ? (rounds[rounds.length - 1] ?? null) : null
	);
	const stage = $derived(hintStage(misses, manualHints, idleHint));
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const busy = $derived(feedback !== null);
	const isFill = $derived(current?.mode === 'fill');
	const fillRound = $derived(current?.mode === 'fill' ? current : null);
	const nextRound = $derived(current?.mode === 'next' ? current : null);
	const phase = $derived<'answer' | 'done'>(won ? 'done' : 'answer');
	const boardNumber = $derived(rounds !== null ? Math.min(roundIndex + 1, rounds.length) : 1);
	const hintsVisible = $derived(stage >= 1 && feedback === null && !won && current !== null);
	const answerKey = $derived(current ? answerKeyOf(current) : '');
	const lastAnswerKey = $derived(lastRound ? answerKeyOf(lastRound) : '');
	const orderedBlanks = $derived(fillRound ? orderedBlanksOf(fillRound) : []);
	const hintOption = $derived(
		stage === 2 && feedback === null && !won && nextRound?.options.includes(nextRound.answer)
			? nextRound.answer
			: null
	);
	const hintSlot = $derived.by(() => {
		if (stage !== 2 || feedback !== null || won || !fillRound) return null;
		if (selectedSlot && fillRound.blanks.includes(selectedSlot) && !placed[selectedSlot]) {
			return selectedSlot;
		}
		return orderedBlanks.find((day) => !placed[day]) ?? null;
	});

	const locale = $derived(getLocale() as (typeof locales)[number]);
	const pathHref = $derived(localizeHref('/play/days-week', { locale }));
	const nextHref = $derived(localizeHref(`/play/days-week/${levelNumber + 1}`, { locale }));

	function labelFor(day: DayId): string {
		if (day === 'mon') return m.day_mon();
		if (day === 'tue') return m.day_tue();
		if (day === 'wed') return m.day_wed();
		if (day === 'thu') return m.day_thu();
		if (day === 'fri') return m.day_fri();
		if (day === 'sat') return m.day_sat();
		return m.day_sun();
	}

	function orderedBlanksOf(round: Extract<DaysRound, { mode: 'fill' }>): DayId[] {
		return round.board.filter((day) => round.blanks.includes(day));
	}

	function answerKeyOf(round: DaysRound): string {
		return round.mode === 'next' ? round.answer : orderedBlanksOf(round).join(',');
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
	function clearHoldTimer(): void {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
	}
	function clearRoundTimers(): void {
		clearWrongTimer();
		clearHoldTimer();
	}
	function clearTimers(): void {
		clearIdleTimer();
		clearRoundTimers();
	}

	function clearDrag(): void {
		drag = null;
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
		selectedSlot = null;
		selectedTicket = null;
		clearDrag();
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongTicket = null;
		wrongSlot = null;
		lastPlaced = null;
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
		pips = Array.from({ length: DAYS_ROUNDS }, () => false);
		placed = {};
		selectedSlot = null;
		selectedTicket = null;
		drag = null;
		misses = 0;
		manualHints = 0;
		idleHint = false;
		feedback = null;
		wrongTicket = null;
		wrongSlot = null;
		lastPlaced = null;
		won = false;
		unlocked = isLevelOpen(loadProgress(localStorage)['days-week'].cleared, levelNumber);
		decided = true;
		if (unlocked) startLevel();
	}

	$effect(() => {
		if (config && syncedLevel !== levelNumber) {
			syncedLevel = levelNumber;
			syncLevel();
		}
	});

	onMount(() => {
		const query = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = query.matches;
		const onChange = (event: MediaQueryListEvent) => {
			reduced = event.matches;
		};
		query.addEventListener('change', onChange);
		return () => query.removeEventListener('change', onChange);
	});

	function askForHelp(): void {
		if (won || rounds === null || current === null || busy) return;
		manualHints += 1;
		poke();
	}

	function holdAfterCorrect(roundDone: boolean, placedDay: DayId | null): void {
		const snapshot = rounds;
		if (!snapshot) return;
		const roundAt = roundIndex;
		clearRoundTimers();
		feedback = 'correct';
		wrongTicket = null;
		wrongSlot = null;
		selectedSlot = null;
		selectedTicket = null;
		clearDrag();
		if (placedDay) lastPlaced = placedDay;
		playSfx('correct');
		holdTimer = setTimeout(() => {
			holdTimer = null;
			if (!alive) return;
			feedback = null;
			lastPlaced = null;
			if (!roundDone) return;
			pips = pips.map((done, index) => (index === roundAt ? true : done));
			if (roundAt + 1 >= snapshot.length) {
				won = true;
				playSfx('win');
				clearIdleTimer();
				clearRoundTimers();
				const progress = loadProgress(localStorage);
				clearLevel(progress, 'days-week', levelNumber);
				saveProgress(progress, localStorage);
			} else {
				roundIndex = roundAt + 1;
				startRound();
			}
		}, ADVANCE_MS);
	}

	function chooseNext(value: DayId): void {
		if (!alive || won || feedback !== null || !nextRound) return;
		poke();
		if (value === nextRound.answer) {
			holdAfterCorrect(true, null);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongTicket = value;
			wrongSlot = null;
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongTicket = null;
				wrongSlot = null;
			}, WRONG_MS);
		}
	}

	function tryPlace(ticket: DayId, slot: DayId): void {
		if (!alive || won || feedback !== null || !fillRound) return;
		if (!fillRound.blanks.includes(slot) || placed[slot]) return;
		poke();
		if (ticket === slot) {
			const nextPlaced = { ...placed, [slot]: true };
			placed = nextPlaced;
			const roundDone = fillRound.blanks.every((day) => !!nextPlaced[day]);
			holdAfterCorrect(roundDone, slot);
		} else {
			clearRoundTimers();
			misses += 1;
			wrongTicket = ticket;
			wrongSlot = slot;
			selectedSlot = null;
			selectedTicket = null;
			clearDrag();
			feedback = 'wrong';
			playSfx('wrong');
			wrongTimer = setTimeout(() => {
				wrongTimer = null;
				if (!alive) return;
				feedback = null;
				wrongTicket = null;
				wrongSlot = null;
			}, WRONG_MS);
		}
	}

	function selectSlot(slot: DayId): void {
		if (!alive || won || feedback !== null || !fillRound) return;
		if (!fillRound.blanks.includes(slot) || placed[slot]) return;
		poke();
		if (selectedTicket) {
			tryPlace(selectedTicket, slot);
			return;
		}
		selectedSlot = selectedSlot === slot ? null : slot;
	}

	function tapTicket(day: DayId): void {
		if (!alive || won || feedback !== null || !fillRound || placed[day]) return;
		poke();
		if (selectedSlot) {
			tryPlace(day, selectedSlot);
			return;
		}
		selectedTicket = selectedTicket === day ? null : day;
	}

	function slotIdAtPoint(clientX: number, clientY: number): DayId | null {
		const stack = document.elementsFromPoint(clientX, clientY);
		for (const node of stack) {
			if (!(node instanceof Element)) continue;
			const slot = node.closest<HTMLElement>('[data-days-slot]');
			if (!slot) continue;
			const id = slot.dataset.daysSlot as DayId | undefined;
			if (id && fillRound && fillRound.blanks.includes(id) && !placed[id]) return id;
		}
		return null;
	}

	function onTicketPointerDown(day: DayId, event: PointerEvent): void {
		if (!alive || won || feedback !== null || !fillRound || placed[day] || event.button !== 0) {
			return;
		}
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		event.preventDefault();
		poke();
		const rect = target.getBoundingClientRect();
		drag = {
			id: day,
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
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.active && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
			selectedTicket = drag.id;
			drag = { ...drag, active: true };
		}
		if (!drag.active) return;
		event.preventDefault();
		drag = { ...drag, x: event.clientX - drag.offsetX, y: event.clientY - drag.offsetY };
	}

	function onPointerUp(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		const wasDrag = drag.active;
		const id = drag.id;
		const x = event.clientX;
		const y = event.clientY;
		clearDrag();
		if (!wasDrag) {
			tapTicket(id);
			return;
		}
		const slotId = slotIdAtPoint(x, y);
		if (slotId) tryPlace(id, slotId);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		clearDrag();
	}

	onDestroy(() => {
		alive = false;
		clearTimers();
	});
</script>

{#snippet sparks()}
	<span class="tr-burst" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="tr-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

<svelte:head>
	<title>Lumi — {config ? m.level({ n: levelNumber }) : m.days_name()}</title>
</svelte:head>

{#if !config}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="tr-prompt">{m.invalidLevel()}</p>
	</div>
{:else if !decided}
	<a class="btn back-link" href={pathHref}>← {m.allLevels()}</a>
	<div class="card">
		<p class="tr-prompt">…</p>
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
	<div class="card tr-card">
		<div class="game-top">
			<h2 style="margin: 0; font-size: 1.8rem;">{m.level({ n: levelNumber })}</h2>
			<button class="help-btn" type="button" onclick={askForHelp}>? {m.help()}</button>
		</div>

		{#if !won && current}
			<div class="tr-wrap" class:reduced>
				<p class="tr-prompt">{isFill ? m.days_fill_prompt() : m.days_prompt()}</p>
				<p class="tr-helper">{m.days_train_hint()}</p>
				<div class="tr-pips" aria-hidden="true">
					{#each pips as done, index (index)}
						<span
							class="tr-pip"
							class:full={done}
							data-pip={index}
							data-full={done ? 'true' : 'false'}
						></span>
					{/each}
				</div>

				{#key roundIndex}
					<div
						class="tr-stage"
						class:good={correct}
						class:wrong={wrongActive}
						data-phase="answer"
						data-board={boardNumber}
						data-mode={current.mode}
						data-answer={answerKey}
						data-answer-index={nextRound ? nextRound.options.indexOf(nextRound.answer) : -1}
						data-feedback={feedback ?? ''}
						data-stage={stage}
						data-misses={misses}
						data-selected-slot={selectedSlot ?? ''}
						data-selected-ticket={selectedTicket ?? ''}
						data-reduced={reduced ? 'true' : 'false'}
					>
						<div class="tr-sky" aria-hidden="true">
							<span class="tr-sun"><LumiSun size="100%" /></span>
							<span class="tr-cloud tr-cloud-1"></span>
							<span class="tr-cloud tr-cloud-2"></span>
							<span class="tr-hill tr-hill-1"></span>
							<span class="tr-hill tr-hill-2"></span>
							<span class="tr-ground"></span>
						</div>

						<div class="tr-scene">
							<div class="tr-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={roundIndex} />
							</div>
							<span class="tr-clock" aria-hidden="true">
								<i class="tr-clock-hand h"></i>
								<i class="tr-clock-hand m"></i>
							</span>

							<div class="tr-rail" class:fill={isFill}>
								<div class="tr-engine" aria-hidden="true">
									<span class="tr-engine-cab"></span>
									<span class="tr-engine-stack"></span>
									<span class="tr-engine-nose"></span>
									<span class="tr-wheels"><i></i><i></i></span>
									<span class="tr-railseg"></span>
								</div>

								{#if nextRound}
									{#each nextRound.shown as day, index (day)}
										<div class="tr-car fixed" data-day={day} data-fixed="true">
											<span
												class="tr-roof"
												style={`--roof:${TR_ROOFS[(index + 1) % TR_ROOFS.length]}`}
											></span>
											<span class="tr-window">{labelFor(day)}</span>
											<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
											<span class="tr-railseg" aria-hidden="true"></span>
										</div>
									{/each}
									<div
										class="tr-car tr-next blank active"
										class:good={correct}
										data-next-car="true"
										aria-label={correct ? labelFor(nextRound.answer) : m.days_slot()}
									>
										<span
											class="tr-roof"
											style={`--roof:${TR_ROOFS[(nextRound.shown.length + 1) % TR_ROOFS.length]}`}
										></span>
										<span class="tr-window">
											{correct ? labelFor(nextRound.answer) : '?'}
										</span>
										<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
										<span class="tr-railseg" aria-hidden="true"></span>
										{#if correct && !reduced}{@render sparks()}{/if}
									</div>
								{:else if fillRound}
									{#each fillRound.board as day, index (day)}
										{@const blank = fillRound.blanks.includes(day)}
										{@const filled = !!placed[day]}
										{@const good = correct && lastPlaced === day}
										{#if blank}
											<button
												class="tr-car tr-slot"
												class:blank={!filled}
												class:filled
												class:selected={selectedSlot === day && !filled && feedback === null}
												class:good
												class:wrong={wrongActive && wrongSlot === day}
												class:glow={hintSlot === day && !filled}
												type="button"
												data-days-slot={day}
												data-blank="true"
												data-filled={filled ? 'true' : 'false'}
												aria-label={filled ? labelFor(day) : m.days_slot()}
												aria-pressed={!filled && selectedSlot === day}
												disabled={busy || filled || won}
												onclick={() => selectSlot(day)}
											>
												<span class="tr-roof" style={`--roof:${TR_ROOFS[index % TR_ROOFS.length]}`}
												></span>
												<span class="tr-window">{filled ? labelFor(day) : '?'}</span>
												<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
												<span class="tr-railseg" aria-hidden="true"></span>
												{#if good && !reduced}{@render sparks()}{/if}
											</button>
										{:else}
											<div class="tr-car fixed" data-day={day} data-fixed="true">
												<span class="tr-roof" style={`--roof:${TR_ROOFS[index % TR_ROOFS.length]}`}
												></span>
												<span class="tr-window">{labelFor(day)}</span>
												<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
												<span class="tr-railseg" aria-hidden="true"></span>
											</div>
										{/if}
									{/each}
								{/if}
							</div>
						</div>

						<div class="tr-platform">
							<div
								class="tr-rack"
								role="group"
								aria-label={isFill ? m.days_fill_prompt() : m.days_prompt()}
							>
								{#if nextRound}
									{#each nextRound.options as option (option)}
										<button
											class="tr-ticket tr-option"
											class:good={correct && option === nextRound.answer}
											class:wrong={wrongActive && wrongTicket === option}
											class:glow={hintOption === option}
											type="button"
											data-option={option}
											data-day={option}
											disabled={busy}
											onclick={() => chooseNext(option)}
										>
											<span class="tr-stub" aria-hidden="true"></span>
											<span class="tr-ticket-name">{labelFor(option)}</span>
										</button>
									{/each}
								{:else if fillRound}
									{#each fillRound.tray as day (day)}
										{#if !placed[day]}
											<button
												class="tr-ticket tr-tray"
												class:selected={selectedTicket === day}
												class:lifting={drag?.active && drag.id === day}
												class:wrong={wrongActive && wrongTicket === day}
												class:glow={hintSlot === day && feedback === null}
												type="button"
												data-tray={day}
												data-day={day}
												aria-label={labelFor(day)}
												aria-pressed={selectedTicket === day}
												disabled={busy}
												onpointerdown={(event) => onTicketPointerDown(day, event)}
												onclick={(event) => {
													if (event.detail === 0) tapTicket(day);
												}}
											>
												<span class="tr-stub" aria-hidden="true"></span>
												<span class="tr-ticket-name">{labelFor(day)}</span>
											</button>
										{/if}
									{/each}
								{/if}
							</div>
							{#if fillRound}
								<p
									class="tr-guide"
									data-guide={drag?.active
										? 'drop'
										: selectedTicket
											? 'tap-slot'
											: selectedSlot
												? 'tap-ticket'
												: 'drag'}
								>
									{#if drag?.active}
										{m.days_drop()}
									{:else if selectedTicket}
										{m.days_tap_slot()}
									{:else}
										{m.days_drag()}
									{/if}
								</p>
							{/if}
						</div>

						{#if drag?.active}
							<div
								class="tr-drag-ghost"
								style="left: {drag.x}px; top: {drag.y}px; width: {drag.width}px; height: {drag.height}px;"
								aria-hidden="true"
							>
								<span class="tr-stub" aria-hidden="true"></span>
								<span class="tr-ticket-name">{labelFor(drag.id)}</span>
							</div>
						{/if}
					</div>
				{/key}

				<p
					class="feedback tr-feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if correct}{m.correctTap()}{:else if wrongActive}{m.tryAgain()}{/if}
				</p>

				{#if hintsVisible}
					<div class="hint-box tr-hint" data-hint-stage={stage}>
						{#if stage === 1}
							{m.days_train_help()}
						{:else}
							{m.shapes_hint_this()}
						{/if}
					</div>
				{/if}
			</div>
		{:else if won && lastRound}
			<div class="tr-wrap" class:reduced>
				<div
					class="tr-stage tr-done"
					data-phase="done"
					data-board={DAYS_ROUNDS}
					data-mode={lastRound.mode}
					data-answer={lastAnswerKey}
					data-feedback="correct"
					data-stage={stage}
					data-misses={misses}
					data-reduced={reduced ? 'true' : 'false'}
				>
					{#if !reduced}<Confetti />{/if}
					<div class="win tr-win">
						<div class="tr-win-art" data-win-art aria-hidden="true">
							<span class="tr-win-cue"><FruitArt fruit="apple" i={0} /></span>
							<span class="tr-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
						</div>
						<h2>{m.levelComplete()}</h2>
						<p class="cheer">{m.cheer()}</p>
						<div class="tr-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						{#if levelNumber >= MAX_DAYS_LEVEL}
							<p>{m.finishGame()}</p>
						{/if}
						<div class="actions">
							{#if levelNumber < MAX_DAYS_LEVEL}
								<a class="btn" href={nextHref}>{m.nextLevel()}</a>
							{/if}
							<button class="btn secondary" type="button" onclick={startLevel}>
								{m.replay()}
							</button>
							<a class="btn back-link" href={pathHref}>{m.allLevels()}</a>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<p class="tr-prompt">…</p>
		{/if}
	</div>
{/if}

<style>
	.tr-card {
		overflow: hidden;
	}

	.tr-wrap {
		max-width: 43rem;
		margin: 0.25rem auto 0;
	}

	.tr-prompt {
		margin: 0.4rem 0 0.1rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		line-height: 1.2;
	}

	.tr-helper {
		margin: 0.45rem auto 0.1rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 135%;
		box-sizing: border-box;
	}

	.tr-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.tr-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.tr-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.tr-feedback {
		margin: 0.55rem 0 0.1rem;
	}

	.tr-hint {
		margin-top: 0.85rem;
	}

	/* ── Stage + sky ───────────────────────────────────────────────────────── */
	.tr-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.3rem;
		border: 3px solid #e6cfa8;
		overflow: hidden;
		isolation: isolate;
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
	}

	.tr-stage.tr-done {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.tr-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.tr-sun {
		position: absolute;
		top: 0.65rem;
		right: 8%;
		width: 2.8rem;
		height: 2.8rem;
		animation: tr-sun-pulse 3.6s ease-in-out infinite;
	}

	.tr-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: tr-cloud-drift 11s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.tr-cloud-1 {
		top: 1.05rem;
		left: 27%;
	}

	.tr-cloud-2 {
		top: 2.25rem;
		left: 52%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 14s;
		animation-direction: alternate-reverse;
	}

	.tr-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.tr-hill-1 {
		top: 3rem;
		left: -8%;
		width: 62%;
		height: 4rem;
		background: #a9d98a;
	}

	.tr-hill-2 {
		top: 2.6rem;
		right: -10%;
		width: 68%;
		height: 4.4rem;
		background: #95cf74;
	}

	.tr-ground {
		position: absolute;
		left: 0;
		right: 0;
		top: 5.6rem;
		bottom: 0;
		background: repeating-linear-gradient(180deg, #8fc46e 0 0.55rem, #86bd65 0.55rem 1.1rem);
	}

	/* ── Scene: bunny, clock, train ────────────────────────────────────────── */
	.tr-scene {
		position: relative;
		z-index: 1;
		padding-top: 0.15rem;
	}

	.tr-bunny {
		position: absolute;
		top: -0.05rem;
		left: 0.15rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 3;
		pointer-events: none;
	}

	.tr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-bunny.hop {
		animation: tr-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tr-clock {
		position: absolute;
		top: 0.65rem;
		left: 3.85rem;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		background: #fff7e6;
		border: 2px solid #d9b98a;
		box-shadow: 0 0.15rem 0.35rem rgba(90, 60, 20, 0.16);
		z-index: 2;
		pointer-events: none;
	}

	.tr-clock-hand {
		position: absolute;
		left: 50%;
		bottom: 50%;
		width: 2px;
		border-radius: 99px;
		background: #7a4a12;
		transform-origin: 50% 100%;
	}

	.tr-clock-hand.h {
		height: 0.36rem;
		transform: translateX(-50%) rotate(40deg);
	}

	.tr-clock-hand.m {
		height: 0.48rem;
		transform: translateX(-50%) rotate(160deg);
	}

	.tr-rail {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.85rem 0.35rem;
		padding: 4rem 0.4rem 0.3rem;
	}

	.tr-engine {
		position: relative;
		flex: 0 0 2.7rem;
		height: 2.9rem;
		margin-bottom: 0.85rem;
	}

	.tr-engine-cab {
		position: absolute;
		left: 0.25rem;
		right: 0.15rem;
		top: 0.55rem;
		bottom: 0.3rem;
		border-radius: 0.55rem 0.9rem 0.45rem 0.45rem;
		background: linear-gradient(180deg, #5da85f, #4a8d4c);
		border: 2px solid #3f7a42;
	}

	.tr-engine-cab::before {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: -0.42rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 0.28rem;
		background: #eaf5ff;
		border: 2px solid #3f7a42;
	}

	.tr-engine-stack {
		position: absolute;
		left: 0.15rem;
		top: 0.05rem;
		width: 0.5rem;
		height: 0.65rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #4a342e;
	}

	.tr-engine-nose {
		position: absolute;
		right: -0.15rem;
		top: 1.25rem;
		width: 0.5rem;
		height: 0.65rem;
		border-radius: 0 0.3rem 0.3rem 0;
		background: #f5a623;
		border: 2px solid #c98412;
	}

	.tr-engine .tr-wheels {
		left: 0.35rem;
		right: 0.3rem;
	}

	.tr-car {
		position: relative;
		flex: 1 1 0;
		min-width: 44px;
		max-width: 6rem;
		min-height: 2.9rem;
		margin-bottom: 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		justify-content: flex-start;
		padding: 0.22rem 0.24rem 0.2rem;
		border-radius: 0.7rem 0.7rem 0.5rem 0.5rem;
		background: #fff7e6;
		border: 2px solid #e2c9a4;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 60, 20, 0.16);
		color: var(--ink);
		font: inherit;
		text-align: center;
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease;
	}

	.tr-slot {
		appearance: none;
		-webkit-appearance: none;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.tr-slot:disabled {
		cursor: default;
		opacity: 1;
	}

	.tr-slot:focus-visible,
	.tr-ticket:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.tr-roof {
		position: absolute;
		top: -0.44rem;
		left: 0.22rem;
		right: 0.22rem;
		height: 0.44rem;
		border-radius: 0.5rem 0.5rem 0.12rem 0.12rem;
		background: var(--roof, #e4574f);
		border: 2px solid rgba(74, 52, 46, 0.28);
		border-bottom: 0;
		pointer-events: none;
	}

	.tr-window {
		flex: 1;
		display: grid;
		place-items: center;
		min-height: 2.05rem;
		padding: 0.18rem 0.08rem;
		border-radius: 0.45rem;
		background: #eaf5ff;
		border: 2px solid #bcd9ef;
		color: #31485c;
		font-size: clamp(0.62rem, 2.4vw, 0.72rem);
		font-weight: 800;
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: none;
	}

	.tr-car.blank .tr-window {
		background: #ffffff;
		border-style: dashed;
		border-color: #c9a36a;
		color: #b07a3a;
		font-size: 1.05rem;
	}

	.tr-car.filled {
		background: #f4fbef;
		border-color: #9fcf8f;
	}

	.tr-car.filled .tr-window {
		background: #e8f6e2;
		border-style: solid;
		border-color: #8cc47c;
		color: #2f6b33;
		font-size: clamp(0.62rem, 2.4vw, 0.72rem);
	}

	.tr-car.active {
		z-index: 3;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.35),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: tr-glow 1.05s ease-in-out infinite;
	}

	.tr-car.active .tr-window {
		border-color: #f5a623;
		background: #fffdf3;
	}

	.tr-slot.selected {
		z-index: 3;
		border-color: #5aa9e6;
		background: #eef7ff;
		box-shadow:
			0 0 0 0.2rem rgba(90, 169, 230, 0.35),
			0 0.45rem 0.8rem rgba(40, 90, 140, 0.2);
		transform: translateY(-2px);
	}

	.tr-slot.selected .tr-window {
		border-color: #5aa9e6;
		background: #f4faff;
	}

	.tr-slot.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.38),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.2);
		animation: tr-glow 1.05s ease-in-out infinite;
	}

	.tr-car.good,
	.tr-car.blank.good,
	.tr-car.tr-next.good {
		z-index: 4;
		border-color: #5da85f;
		background: #f2fbef;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.5),
			0 0 0 0.4rem rgba(93, 168, 95, 0.26),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.2);
		animation: tr-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tr-car.good .tr-window {
		background: #eaf7e6;
		border-style: solid;
		border-color: #7dbb6e;
		color: #2f6b33;
		font-size: clamp(0.62rem, 2.4vw, 0.72rem);
	}

	.tr-car.wrong,
	.tr-slot.wrong {
		z-index: 4;
		border-color: #e4574f;
		background: #fdecea;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.3);
		animation: tr-wobble 420ms ease-in-out 1;
	}

	.tr-car.wrong .tr-window {
		background: #fdecea;
		border-style: solid;
		border-color: #e4574f;
		color: #b93a34;
	}

	.tr-wheels {
		position: absolute;
		left: 12%;
		right: 12%;
		bottom: -0.62rem;
		z-index: 2;
		display: flex;
		justify-content: space-between;
		pointer-events: none;
	}

	.tr-wheels i {
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: #4a342e;
		border: 2px solid #c9b79f;
		box-shadow: inset 0 0 0 2px #2f211d;
	}

	.tr-railseg {
		position: absolute;
		left: -0.3rem;
		right: -0.3rem;
		bottom: -0.3rem;
		height: 0.16rem;
		border-radius: 99px;
		background: #7c5c44;
		z-index: 0;
		pointer-events: none;
	}

	/* ── Platform + ticket rack ────────────────────────────────────────────── */
	.tr-platform {
		position: relative;
		z-index: 2;
		margin: 0.35rem 0.5rem 0.55rem;
		padding: 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #f8e9cd, #efd5ab);
		border: 2px solid #dcb98a;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
	}

	.tr-rack {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.5rem;
	}

	.tr-ticket {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 44px;
		min-width: 44px;
		padding: 0.4rem 0.85rem 0.4rem 1.15rem;
		border-radius: 0.7rem;
		border: 2px solid #e0c49a;
		background: #fffdf7;
		box-shadow: 0 0.22rem 0.45rem rgba(140, 90, 20, 0.16);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.15;
		cursor: pointer;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
		appearance: none;
		-webkit-appearance: none;
	}

	.tr-tray {
		background: #fff3dd;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.tr-stub {
		position: absolute;
		left: 0.4rem;
		top: 50%;
		width: 0.42rem;
		height: 0.42rem;
		margin-top: -0.21rem;
		border-radius: 50%;
		background: #ecd3ab;
		box-shadow: inset 0 1px 1px rgba(120, 80, 30, 0.3);
		pointer-events: none;
	}

	.tr-ticket:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.tr-ticket:disabled {
		cursor: default;
		opacity: 1;
	}

	.tr-ticket.good {
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2f6b33;
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.3),
			0 0 0 0.36rem rgba(245, 166, 35, 0.24);
		transform: translateY(-2px);
	}

	.tr-ticket.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: tr-wobble 420ms ease-in-out 1;
	}

	.tr-ticket.selected {
		border-color: #5aa9e6;
		background: #eaf5ff;
		box-shadow: 0 0 0 0.2rem rgba(90, 169, 230, 0.3);
		transform: translateY(-2px);
	}

	.tr-ticket.lifting {
		opacity: 0.25;
		transform: scale(0.92);
	}

	.tr-ticket.glow {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.38),
			0 0.25rem 0.5rem rgba(140, 90, 20, 0.16);
		animation: tr-glow 1.05s ease-in-out infinite;
	}

	.tr-guide {
		width: fit-content;
		max-width: 100%;
		margin: 0.45rem auto 0;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 800;
		color: #3b6c88;
		background: #e8f3fd;
		border: 2px solid #b9d9ee;
		border-radius: 0.8rem;
		padding: 0.2rem 0.6rem;
	}

	.tr-drag-ghost {
		position: fixed;
		z-index: 80;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		padding: 0.4rem 0.85rem 0.4rem 1.15rem;
		border-radius: 0.7rem;
		border: 2px solid #5aa9e6;
		background: #fff3dd;
		color: var(--ink);
		font-weight: 800;
		font-size: 0.95rem;
		line-height: 1.15;
		box-shadow: 0 10px 18px rgba(48, 36, 24, 0.22);
		transform: scale(1.06) rotate(-2deg);
		pointer-events: none;
	}

	/* ── Sparks + win ──────────────────────────────────────────────────────── */
	.tr-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.tr-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 2px #fff7e0;
		animation: tr-spark-fly 0.72s cubic-bezier(0.2, 0.7, 0.3, 1) both;
		animation-delay: var(--delay, 0ms);
	}

	.tr-spark:nth-child(2n) {
		border-radius: 2px;
		background: #6fbf73;
	}

	.tr-spark:nth-child(3n) {
		background: #f5a623;
	}

	.tr-win {
		padding: 0.3rem 0.2rem 0.2rem;
	}

	.tr-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 11rem;
		max-width: 100%;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		box-sizing: border-box;
		border-radius: 1rem;
		background: #fffaf0;
		border: 3px dashed #d9a66c;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.tr-win-cue {
		display: grid;
		place-items: center;
		width: 4.1rem;
		height: 4.1rem;
	}

	.tr-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.tr-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.tr-win-stars span:nth-child(3) {
		transform: translateY(1px) rotate(-8deg);
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes tr-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.3) rotate(0deg);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes tr-glow {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.12rem) scale(1.02);
		}
	}

	@keyframes tr-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.5rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.12rem) scale(1.03);
		}
	}

	@keyframes tr-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.28rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.22rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(2deg);
		}
	}

	@keyframes tr-bunny-hop {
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

	@keyframes tr-sun-pulse {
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

	@keyframes tr-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 640px) {
		.tr-card {
			padding-left: 0.45rem;
			padding-right: 0.45rem;
		}

		.tr-prompt {
			font-size: 1.45rem;
		}

		.tr-helper {
			font-size: 0.8rem;
			border-radius: 0.9rem;
		}

		.tr-stage {
			border-width: 2px;
			border-radius: 1.05rem;
		}

		.tr-rail {
			gap: 0.85rem 0.2rem;
			padding: 3.9rem 0.4rem 0.25rem;
		}

		.tr-rail.fill {
			display: grid;
			grid-template-columns: repeat(4, minmax(0, 1fr));
			align-items: end;
			gap: 0.3rem 0.3rem;
			padding: 3.8rem 0.4rem 0.25rem;
		}

		.tr-rail.fill .tr-engine {
			flex: none;
			width: auto;
			height: 2.9rem;
		}

		.tr-rail.fill .tr-car {
			max-width: none;
			width: 100%;
		}

		.tr-car {
			min-height: 46px;
		}

		.tr-bunny {
			width: 3rem;
			height: 3rem;
		}

		.tr-clock {
			left: 3.35rem;
			width: 1.3rem;
			height: 1.3rem;
		}

		.tr-platform {
			margin: 0.3rem 0.35rem 0.45rem;
			padding: 0.5rem 0.4rem;
			border-radius: 0.9rem;
		}

		.tr-rack {
			gap: 0.4rem;
		}

		.tr-ticket {
			font-size: 0.9rem;
			padding: 0.35rem 0.7rem 0.35rem 1rem;
		}

		.tr-stub {
			left: 0.32rem;
		}

		.tr-guide {
			font-size: 0.78rem;
		}

		.tr-win-art {
			width: 10rem;
		}

		.tr-win-cue {
			width: 3.9rem;
			height: 3.9rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	.tr-wrap.reduced :global(*),
	.tr-wrap.reduced :global(*::before),
	.tr-wrap.reduced :global(*::after) {
		animation: none !important;
		transition: none !important;
	}

	.tr-wrap.reduced .tr-burst {
		display: none !important;
	}

	.tr-wrap.reduced .tr-ticket:hover:not(:disabled),
	.tr-wrap.reduced .tr-slot.selected,
	.tr-wrap.reduced .tr-ticket.selected,
	.tr-wrap.reduced .tr-ticket.good {
		transform: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.tr-stage,
		.tr-stage *,
		.tr-stage *::before,
		.tr-stage *::after,
		.tr-win *,
		.tr-win *::before,
		.tr-win *::after,
		.tr-pip {
			animation: none !important;
			transition: none !important;
		}

		.tr-burst {
			display: none !important;
		}

		.tr-ticket:hover:not(:disabled) {
			transform: none;
		}
	}
</style>
