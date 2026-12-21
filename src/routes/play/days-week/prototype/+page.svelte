<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Days of the week redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards mirroring
	 * the level ladder (levels 1, 4, 7, 10), reusing only shared FruitArt (apple +
	 * watermelon stickers), BunnyFace (face.happy), LumiSun and Confetti:
	 *   A Week Train (tr-) — sunny station, week train with carriages loaded in order.
	 *   B Bunny's week garden (gp-) — stepping-stone path, drag or pick a day card.
	 *   C Seven days doors (dw-) — row of little houses, open a door then pick a tag.
	 * No new art keys or messages. Never merged.
	 */
	import { onDestroy, onMount } from 'svelte';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		TOTAL_HONEY_PIPS,
		WIN_ART_FRUITS,
		isPrototypeKey,
		mechanicConfig,
		orderedBlanks,
		roundAnswerKey,
		roundSummary,
		type DaysDemoBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/days-week-prototype.js';
	import type { DayId } from '#lib/days-week.js';
	import { playSfx } from '#lib/sound.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import LumiSun from '#lib/components/LumiSun.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const PLACE_FLASH_MS = 450;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const TR_ROOFS = ['#e4574f', '#5aa9e6', '#f5a623', '#9b7ed9', '#5da85f', '#f4a3a3'];
	const GP_TILTS = ['-1.6deg', '1.4deg', '-1deg', '1.8deg', '-1.4deg', '1deg', '-1.8deg'];
	const DW_FACADES = ['#ffe9c9', '#e3f2fd', '#fde7ea', '#e9f5df', '#fff3c4', '#efe7fb', '#fde2cf'];
	const DW_ROOFS = ['#e4574f', '#5aa9e6', '#f5a623', '#6c8f4f', '#9b7ed9', '#d9795f', '#3f9aa8'];
	const FLAGS = Array.from({ length: 9 }, (_, i) => i);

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

	let iteration = $state<PrototypeMechanicKey>('A');
	onMount(() => {
		const requested = new URL(window.location.href).searchParams.get('variant');
		if (isPrototypeKey(requested) && requested !== iteration) iteration = requested;
	});
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/days-week', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>(Array.from({ length: TOTAL_HONEY_PIPS }, () => false));
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<DayId | null>(null);
	let wrongDay = $state<DayId | null>(null);
	let wrongSlot = $state<DayId | null>(null);
	let misses = $state(0);
	let placed = $state<Partial<Record<DayId, boolean>>>({});
	let selectedDay = $state<DayId | null>(null);
	let openSlot = $state<DayId | null>(null);
	let drag = $state<DragState | null>(null);

	const current = $derived<DaysDemoBoard>(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const round = $derived(current.round);
	const isFill = $derived(round.mode === 'fill');
	const fillRound = $derived(round.mode === 'fill' ? round : null);
	const nextRound = $derived(round.mode === 'next' ? round : null);
	const blanksOrdered = $derived(fillRound ? orderedBlanks(fillRound) : []);
	const activeSlot = $derived(
		fillRound ? (blanksOrdered.find((day) => !placed[day]) ?? null) : null
	);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const roundSolved = $derived(
		feedback === 'correct' && (!fillRound || blanksOrdered.every((day) => !!placed[day]))
	);
	const answerKey = $derived(roundAnswerKey(round));
	const answerIndex = $derived(nextRound ? nextRound.options.indexOf(nextRound.answer) : -1);

	const promptText = $derived(isFill ? m.days_fill_prompt() : m.days_prompt());
	const hintText = $derived(isFill ? m.days_fill_hint() : m.days_hint());
	const helperText = $derived(
		correct ? 'Yes!' : wrongActive ? active.helperWrong : active.helperIdle
	);
	const guideText = $derived.by(() => {
		if (iteration !== 'B' || !fillRound) return '';
		if (drag?.active) return m.days_drop();
		if (selectedDay) return m.days_tap_slot();
		return m.days_drag();
	});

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

	function dayLabel(day: DayId): string {
		if (day === 'mon') return m.day_mon();
		if (day === 'tue') return m.day_tue();
		if (day === 'wed') return m.day_wed();
		if (day === 'thu') return m.day_thu();
		if (day === 'fri') return m.day_fri();
		if (day === 'sat') return m.day_sat();
		return m.day_sun();
	}

	function startRound(): void {
		placed = {};
		picked = null;
		wrongDay = null;
		wrongSlot = null;
		feedback = null;
		selectedDay = null;
		openSlot = null;
		drag = null;
	}

	function start(): void {
		clearTimers();
		board = 0;
		pips = Array.from({ length: TOTAL_HONEY_PIPS }, () => false);
		done = false;
		misses = 0;
		startRound();
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function justPlaced(day: DayId): boolean {
		return feedback === 'correct' && picked === day && !!placed[day];
	}

	function completeRound(): void {
		feedback = 'correct';
		wrongDay = null;
		wrongSlot = null;
		selectedDay = null;
		openSlot = null;
		drag = null;
		playSfx('correct');
		if (isReduced()) fillPip(board);
		else later(PIP_DELAY_MS, () => fillPip(board));
		later(ADVANCE_MS, () => {
			fillPip(board);
			feedback = null;
			selectedDay = null;
			openSlot = null;
			drag = null;
			if (board + 1 >= DEMO_BOARDS.length) {
				done = true;
				playSfx('win');
			} else {
				board += 1;
				startRound();
			}
		});
	}

	function flashCorrect(): void {
		feedback = 'correct';
		playSfx('correct');
		later(PLACE_FLASH_MS, () => {
			feedback = null;
			picked = null;
			wrongDay = null;
			wrongSlot = null;
		});
	}

	function playPlaceAndMaybeFinish(): void {
		if (!fillRound) return;
		if (blanksOrdered.every((day) => !!placed[day])) completeRound();
		else flashCorrect();
	}

	function wrongAttempt(day: DayId, slot: DayId | null): void {
		feedback = 'wrong';
		picked = day;
		wrongDay = day;
		wrongSlot = slot;
		misses += 1;
		playSfx('wrong');
		later(WRONG_MS, () => {
			feedback = null;
			picked = null;
			wrongDay = null;
			wrongSlot = null;
		});
	}

	// ── Per-mechanic input ──────────────────────────────────────────────────
	function chooseNext(day: DayId): void {
		if (!alive || done || feedback !== null || !nextRound) return;
		if (day === nextRound.answer) {
			picked = day;
			wrongDay = null;
			wrongSlot = null;
			selectedDay = null;
			openSlot = null;
			drag = null;
			completeRound();
		} else {
			wrongAttempt(day, null);
		}
	}

	// A Week Train — tap the ticket that fills the glowing next empty carriage.
	function loadTicket(day: DayId): void {
		if (!alive || done || feedback !== null || !fillRound) return;
		const slot = activeSlot;
		if (!slot) return;
		if (day === slot) {
			placed = { ...placed, [slot]: true };
			picked = day;
			wrongDay = null;
			wrongSlot = null;
			playPlaceAndMaybeFinish();
		} else {
			wrongAttempt(day, slot);
		}
	}

	// B Bunny's week garden — pick (or drag) a card, then tap (or drop on) a stone.
	function selectCard(day: DayId): void {
		if (!alive || done || feedback !== null || !fillRound || placed[day]) return;
		selectedDay = selectedDay === day ? null : day;
	}

	function tapGpSlot(slot: DayId): void {
		if (!alive || done || feedback !== null || !fillRound || !selectedDay) return;
		tryPlaceGp(selectedDay, slot);
	}

	function tryPlaceGp(day: DayId, slot: DayId): void {
		if (!alive || done || feedback !== null || !fillRound) return;
		if (placed[slot] || !fillRound.blanks.includes(slot)) return;
		if (day === slot) {
			placed = { ...placed, [slot]: true };
			selectedDay = null;
			picked = day;
			wrongDay = null;
			wrongSlot = null;
			playPlaceAndMaybeFinish();
		} else {
			wrongAttempt(day, slot);
		}
	}

	function slotIdAtPoint(clientX: number, clientY: number): DayId | null {
		const stack = document.elementsFromPoint(clientX, clientY);
		for (const node of stack) {
			if (!(node instanceof Element)) continue;
			const slot = node.closest<HTMLElement>('.gp-slot[data-days-slot]');
			if (slot) {
				const id = slot.dataset.daysSlot as DayId | undefined;
				if (id && fillRound && fillRound.blanks.includes(id) && !placed[id]) return id;
			}
		}
		return null;
	}

	function onCardPointerDown(day: DayId, event: PointerEvent): void {
		if (!alive || done || feedback !== null || !fillRound || placed[day] || event.button !== 0) {
			return;
		}
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		event.preventDefault();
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
			selectedDay = drag.id;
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
		drag = null;
		if (!wasDrag) {
			selectCard(id);
			return;
		}
		const slot = slotIdAtPoint(x, y);
		if (slot) tryPlaceGp(id, slot);
	}

	function onPointerCancel(event: PointerEvent): void {
		if (!drag || event.pointerId !== drag.pointerId) return;
		drag = null;
	}

	// C Seven days doors — open an empty door first, then tap the day tag.
	function toggleDoor(day: DayId): void {
		if (!alive || done || feedback !== null || !fillRound || placed[day]) return;
		openSlot = openSlot === day ? null : day;
	}

	function placeTag(day: DayId): void {
		if (!alive || done || feedback !== null || !fillRound || !openSlot) return;
		const slot = openSlot;
		if (day === slot) {
			placed = { ...placed, [slot]: true };
			openSlot = null;
			picked = day;
			wrongDay = null;
			wrongSlot = null;
			playPlaceAndMaybeFinish();
		} else {
			wrongAttempt(day, slot);
		}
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

	// ── Banner + state panel ────────────────────────────────────────────────
	function boardSummary(b: DaysDemoBoard): string {
		return `Board ${b.id} · ${b.label}`;
	}

	const statePanel = $derived.by(() => {
		let choice = '—';
		if (!done && picked) {
			if (feedback === 'wrong') {
				if (nextRound) choice = `Picked ${picked} · not ${nextRound.answer}`;
				else if (wrongSlot) choice = `Picked ${picked} · not ${wrongSlot}`;
			} else if (feedback === 'correct') {
				if (nextRound) choice = `Picked ${picked} ✓`;
				else if (placed[picked]) choice = `Placed ${picked} ✓`;
			}
		}
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			round: done ? '—' : roundSummary(round),
			progress: done ? '—' : roundSolved ? '1 / 1' : '0 / 1',
			choice,
			result: done ? 'done' : (feedback ?? 'idle'),
			misses
		};
	});
</script>

{#snippet sparks(extra: string)}
	<span class="day-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="day-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done day-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="day-win-art" aria-hidden="true">
			<span class="day-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="day-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="day-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Days of the week redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Days of the week — mechanics</h1>
		<p>
			Learning goal: <strong>{m.days_desc()}</strong> Existing shape: localized prompt
			<code>days_prompt</code> / <code>days_fill_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint
			<code>days_hint</code> / <code>days_fill_hint</code>
			(<strong class="proto-hint">“{hintText}”</strong>). <code>DAYS_LEVELS</code> sets the mode (<code>
				next
			</code>
			/ <code>fill</code>), shown days, option count, blanks and decoy;
			<code>pickRounds</code> deals <code>DAYS_ROUNDS</code> ({TOTAL_HONEY_PIPS}) rounds per level.
			This round prototypes three genuinely different mechanics over the same four demo boards
			mirroring the level ladder (levels 1, 4, 7, 10) and validated against <code>DAYS_LEVELS</code>
			/ <code>getDaysLevel</code> / <code>pickRounds</code> / <code>WEEK_DAYS</code>:
			{#each DEMO_BOARDS as b, index (b.id)}{index > 0 ? '; ' : ''}{boardSummary(b)}{/each}.
			<strong>A Week Train</strong>
			— a sunny station platform with a week train on the track, hills, clouds, Lumi sun and the shared
			Bunny as station master; empty carriages glow one at a time and the child taps the day ticket from
			the platform rack. <strong>B Bunny's week garden</strong>
			— a sunny garden with a stepping-stone week path, flowers, butterflies and the shared Bunny as gardener;
			the child drags a day card onto its empty stone, or taps the card and then the stone.
			<strong>C Seven days doors</strong>
			— a sunny street of seven little houses with coloured roofs; the child taps an empty door to open
			it, then taps the day tag on the shelf. Every right answer gives localized
			<code> correctTap </code>
			“{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a honey/green highlight and a 1040
			ms honey-pip hold (the hold pip waits empty, fills at 140 ms, and the board advances when the
			hold ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock (no fail state, misses counted). The 4th-board
			win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion), realistic apple
			+ watermelon in a dashed frame, 3 stars and Play again. Shared art only: <code>FruitArt</code>
			(the realistic <code>fruit.*</code> stickers), <code>BunnyFace</code> (<code>
				face.happy
			</code>),
			<code>LumiSun</code> and <code>Confetti</code> — existing shared components and art keys, no new
			art keys or messages in this mechanics round. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Days of the week mechanics">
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
				<h2 class="proto-title">{m.days_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips day-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip day-pip" class:full={on} data-pip={index}></span>
					{/each}
				</div>
				<p class="day-prompt">{promptText}</p>
				<p class="day-hint">{hintText}</p>
				<p class="day-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
				{#if iteration === 'B' && fillRound}
					<p
						class="day-guide"
						data-guide={drag?.active ? 'drop' : selectedDay ? 'tap-slot' : 'drag'}
					>
						{guideText}
					</p>
				{/if}
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Week Train ───────────────────────────────────────── -->
				<div
					class="day-stage tr-stage"
					data-variant="A"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-mode={current.mode}
					data-answer={answerKey}
					data-answer-index={answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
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
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="tr-sign" aria-hidden="true">Week Station</span>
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
										<div class="tr-car fixed" data-day={day}>
											<span
												class="tr-roof"
												style={`--roof:${TR_ROOFS[(index + 1) % TR_ROOFS.length]}`}
											></span>
											<span class="tr-window">{dayLabel(day)}</span>
											<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
											<span class="tr-railseg" aria-hidden="true"></span>
										</div>
									{/each}
									<div class="tr-car tr-next blank active" class:good={correct} data-next-car>
										<span
											class="tr-roof"
											style={`--roof:${TR_ROOFS[(nextRound.shown.length + 1) % TR_ROOFS.length]}`}
										></span>
										<span class="tr-window">{correct ? dayLabel(nextRound.answer) : '?'}</span>
										<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
										<span class="tr-railseg" aria-hidden="true"></span>
										{#if correct}{@render sparks('tr-burst')}{/if}
									</div>
								{:else if fillRound}
									{#each fillRound.board as day, index (day)}
										{@const blank = fillRound.blanks.includes(day)}
										{@const filled = !!placed[day]}
										{@const good = justPlaced(day)}
										<div
											class="tr-car {blank ? 'blank' : 'fixed'}"
											class:filled
											class:active={blank && !filled && feedback === null && day === activeSlot}
											class:good
											class:wrong={wrongActive && wrongSlot === day}
											data-day={day}
											data-days-slot={blank ? day : undefined}
											data-filled={blank ? String(filled) : undefined}
										>
											<span class="tr-roof" style={`--roof:${TR_ROOFS[index % TR_ROOFS.length]}`}
											></span>
											<span class="tr-window">
												{blank ? (filled ? dayLabel(day) : '?') : dayLabel(day)}
											</span>
											<span class="tr-wheels" aria-hidden="true"><i></i><i></i></span>
											<span class="tr-railseg" aria-hidden="true"></span>
											{#if good}{@render sparks('tr-burst')}{/if}
										</div>
									{/each}
								{/if}
							</div>
						</div>
						<div class="tr-platform">
							<div class="tr-rack" role="group" aria-label={promptText}>
								{#if nextRound}
									{#each nextRound.options as option (option)}
										<button
											class="day-option tr-option"
											class:good={correct && option === nextRound.answer}
											class:wrong={wrongActive && wrongDay === option}
											type="button"
											data-day={option}
											disabled={feedback !== null}
											onclick={() => chooseNext(option)}
										>
											<span class="tr-stub" aria-hidden="true"></span>
											<span class="tr-ticket-name">{dayLabel(option)}</span>
										</button>
									{/each}
								{:else if fillRound}
									{#each fillRound.tray as day (day)}
										{#if !placed[day]}
											<button
												class="day-ticket tr-ticket"
												class:wrong={wrongActive && wrongDay === day}
												type="button"
												data-day={day}
												disabled={feedback !== null}
												onclick={() => loadTicket(day)}
											>
												<span class="tr-stub" aria-hidden="true"></span>
												<span class="tr-ticket-name">{dayLabel(day)}</span>
											</button>
										{/if}
									{/each}
								{/if}
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Bunny's week garden ──────────────────────────────── -->
				<div
					class="day-stage gp-stage"
					data-variant="B"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-mode={current.mode}
					data-answer={answerKey}
					data-answer-index={answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="gp-sky" aria-hidden="true">
							<span class="gp-sun"><LumiSun size="100%" /></span>
							<span class="gp-cloud gp-cloud-1"></span>
							<span class="gp-cloud gp-cloud-2"></span>
							<span class="gp-hill gp-hill-1"></span>
							<span class="gp-hill gp-hill-2"></span>
							<span class="gp-meadow"></span>
						</div>
						<div class="gp-scene">
							<div class="gp-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<span class="gp-flower gp-flower-1" aria-hidden="true"></span>
							<span class="gp-flower gp-flower-2" aria-hidden="true"></span>
							<span class="gp-flower gp-flower-3" aria-hidden="true"></span>
							<span class="gp-butterfly gp-butterfly-1" aria-hidden="true"></span>
							<span class="gp-butterfly gp-butterfly-2" aria-hidden="true"></span>
							<div class="gp-path" class:fill={isFill} role="group" aria-label={promptText}>
								{#if nextRound}
									{#each nextRound.shown as day, index (day)}
										<div
											class="gp-stone fixed"
											style={`--tilt:${GP_TILTS[index % GP_TILTS.length]}`}
											data-day={day}
										>
											<span class="gp-stone-label">{dayLabel(day)}</span>
										</div>
									{/each}
									<div
										class="gp-stone gp-next blank active"
										class:good={correct}
										style={`--tilt:${GP_TILTS[nextRound.shown.length % GP_TILTS.length]}`}
										data-next-stone
									>
										<span class="gp-stone-label">{correct ? dayLabel(nextRound.answer) : '?'}</span>
										{#if correct}{@render sparks('gp-burst')}{/if}
									</div>
								{:else if fillRound}
									{#each fillRound.board as day, index (day)}
										{@const blank = fillRound.blanks.includes(day)}
										{@const filled = !!placed[day]}
										{@const good = justPlaced(day)}
										{#if blank && !filled}
											<button
												class="gp-stone gp-slot blank"
												class:ready={selectedDay !== null && feedback === null}
												class:wrong={wrongActive && wrongSlot === day}
												style={`--tilt:${GP_TILTS[index % GP_TILTS.length]}`}
												type="button"
												data-day={day}
												data-days-slot={day}
												data-filled="false"
												aria-label={m.days_slot()}
												disabled={!selectedDay || !!drag?.active}
												onclick={() => tapGpSlot(day)}
											>
												?
											</button>
										{:else}
											<div
												class="gp-stone {blank ? 'filled' : 'fixed'}"
												class:good
												style={`--tilt:${GP_TILTS[index % GP_TILTS.length]}`}
												data-day={day}
												data-days-slot={blank ? day : undefined}
												data-filled={blank ? 'true' : undefined}
											>
												<span class="gp-stone-label">{dayLabel(day)}</span>
												{#if good}{@render sparks('gp-burst')}{/if}
											</div>
										{/if}
									{/each}
								{/if}
							</div>
						</div>
						<div class="gp-tray">
							{#if nextRound}
								<div class="gp-cards" role="group" aria-label={promptText}>
									{#each nextRound.options as option, index (option)}
										<button
											class="day-option gp-option"
											class:good={correct && option === nextRound.answer}
											class:wrong={wrongActive && wrongDay === option}
											style={`--tilt:${GP_TILTS[(index + 2) % GP_TILTS.length]}`}
											type="button"
											data-day={option}
											disabled={feedback !== null}
											onclick={() => chooseNext(option)}
										>
											<span class="gp-leaf" aria-hidden="true"></span>
											<span class="gp-card-name">{dayLabel(option)}</span>
										</button>
									{/each}
								</div>
							{:else if fillRound}
								<div class="gp-cards gp-basket" role="group" aria-label={m.days_drag()}>
									{#each fillRound.tray as day, index (day)}
										{#if !placed[day]}
											<button
												class="day-ticket gp-card"
												class:selected={selectedDay === day}
												class:lifting={drag?.active && drag.id === day}
												class:wrong={wrongActive && wrongDay === day}
												style={`--tilt:${GP_TILTS[(index + 3) % GP_TILTS.length]}`}
												type="button"
												data-day={day}
												aria-label={dayLabel(day)}
												onpointerdown={(event) => onCardPointerDown(day, event)}
											>
												<span class="gp-leaf" aria-hidden="true"></span>
												<span class="gp-card-name">{dayLabel(day)}</span>
											</button>
										{/if}
									{/each}
								</div>
							{/if}
						</div>
						{#if drag?.active}
							<div
								class="gp-drag-ghost"
								style="left:{drag.x}px; top:{drag.y}px; width:{drag.width}px; height:{drag.height}px;"
								aria-hidden="true"
							>
								<span class="gp-leaf" aria-hidden="true"></span>
								<span class="gp-card-name">{dayLabel(drag.id)}</span>
							</div>
						{/if}
					{/if}
				</div>
			{:else}
				<!-- ── C — Seven days doors ─────────────────────────────────── -->
				<div
					class="day-stage dw-stage"
					data-variant="C"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-level={current.level}
					data-mode={current.mode}
					data-answer={answerKey}
					data-answer-index={answerIndex}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dw-sky" aria-hidden="true">
							<span class="dw-sun"><LumiSun size="100%" /></span>
							<span class="dw-cloud dw-cloud-1"></span>
							<span class="dw-cloud dw-cloud-2"></span>
							<span class="dw-bunting">
								{#each FLAGS as flag (flag)}
									<i></i>
								{/each}
							</span>
							<span class="dw-street"></span>
						</div>
						<div class="dw-scene">
							<div class="dw-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="dw-houses" class:fill={isFill} role="group" aria-label={promptText}>
								{#if nextRound}
									{#each nextRound.shown as day, index (day)}
										<div
											class="dw-house fixed"
											style={`--facade:${DW_FACADES[(index + 1) % DW_FACADES.length]}; --roofc:${DW_ROOFS[(index + 1) % DW_ROOFS.length]}`}
											data-day={day}
										>
											<span class="dw-roof" aria-hidden="true"></span>
											<div class="dw-body">
												<span class="dw-plate fixed">{dayLabel(day)}</span>
											</div>
											<span class="dw-step" aria-hidden="true"></span>
										</div>
									{/each}
									<div
										class="dw-house dw-next"
										class:good={correct}
										style={`--facade:${DW_FACADES[(nextRound.shown.length + 1) % DW_FACADES.length]}; --roofc:${DW_ROOFS[(nextRound.shown.length + 1) % DW_ROOFS.length]}`}
										data-next-house
									>
										<span class="dw-roof" aria-hidden="true"></span>
										<div class="dw-body">
											{#if correct}
												<span class="dw-plate filled filled-open">
													{dayLabel(nextRound.answer)}
												</span>
											{:else}
												<span class="dw-plate open" aria-hidden="true">?</span>
											{/if}
										</div>
										<span class="dw-step" aria-hidden="true"></span>
										{#if correct}{@render sparks('dw-burst')}{/if}
									</div>
								{:else if fillRound}
									{#each fillRound.board as day, index (day)}
										{@const blank = fillRound.blanks.includes(day)}
										{@const filled = !!placed[day]}
										{@const good = justPlaced(day)}
										{@const open = blank && !filled && openSlot === day}
										<div
											class="dw-house {blank ? 'blank' : 'fixed'}"
											class:filled
											class:good
											class:open
											style={`--facade:${DW_FACADES[index % DW_FACADES.length]}; --roofc:${DW_ROOFS[index % DW_ROOFS.length]}`}
											data-day={day}
											data-days-slot={blank ? day : undefined}
											data-filled={blank ? String(filled) : undefined}
											data-open={blank ? String(open) : undefined}
										>
											<span class="dw-roof" aria-hidden="true"></span>
											<div class="dw-body">
												{#if !blank}
													<span class="dw-plate fixed">{dayLabel(day)}</span>
												{:else if filled}
													<span class="dw-plate filled">{dayLabel(day)}</span>
												{:else}
													<button
														class="dw-door"
														class:open={open && feedback === null}
														class:open-wait={open && feedback !== null}
														class:wrong={wrongActive && wrongSlot === day}
														type="button"
														data-door={day}
														aria-label={m.days_slot()}
														aria-pressed={open}
														onclick={() => toggleDoor(day)}
													>
														<span class="dw-door-q">?</span>
													</button>
												{/if}
											</div>
											<span class="dw-step" aria-hidden="true"></span>
											{#if good}{@render sparks('dw-burst')}{/if}
										</div>
									{/each}
								{/if}
							</div>
						</div>
						<div class="dw-shelf" class:ready={!!openSlot && feedback === null && !done}>
							{#if nextRound}
								<div class="dw-tags" role="group" aria-label={promptText}>
									{#each nextRound.options as option (option)}
										<button
											class="day-option dw-option"
											class:good={correct && option === nextRound.answer}
											class:wrong={wrongActive && wrongDay === option}
											type="button"
											data-day={option}
											disabled={feedback !== null}
											onclick={() => chooseNext(option)}
										>
											<span class="dw-tag-roof" aria-hidden="true"></span>
											<span class="dw-tag-name">{dayLabel(option)}</span>
										</button>
									{/each}
								</div>
							{:else if fillRound}
								<div class="dw-tags" role="group" aria-label={m.days_slot()}>
									{#each fillRound.tray as day (day)}
										{#if !placed[day]}
											<button
												class="day-ticket dw-tag"
												class:ready={!!openSlot && feedback === null}
												class:wrong={wrongActive && wrongDay === day}
												type="button"
												data-day={day}
												aria-label={dayLabel(day)}
												onclick={() => placeTag(day)}
											>
												<span class="dw-tag-roof" aria-hidden="true"></span>
												<span class="dw-tag-name">{dayLabel(day)}</span>
											</button>
										{/if}
									{/each}
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback day-feedback"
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
					<dt>Round</dt>
					<dd data-state="round">{statePanel.round}</dd>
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

	<section class="proto-tray" aria-label="Shared art in Days of the week">
		<h2>
			Shared art reused
			<small>
				Shared <code>FruitArt</code> stickers (<code>fruit.apple</code> +
				<code>fruit.watermelon</code>) on the win card, the shared <code>BunnyFace</code> (<code>
					face.happy
				</code>) as station master, gardener and neighbour, <code>LumiSun</code> in every sky and
				<code>Confetti</code> on the win card — no new art keys or messages in this mechanics round
			</small>
		</h2>
		<div class="cue-grid">
			<figure class="cue-item" data-cue="face" data-art="face.happy">
				<span class="cue-art"><BunnyFace emotion="happy" i={0} /></span>
				<figcaption>
					<code>face.happy</code><small class="cue-shared">shared</small>
				</figcaption>
			</figure>
			{#each WIN_ART_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-cue="fruit" data-art={`fruit.${fruit}`}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>fruit.{fruit}</code><small class="cue-shared">shared</small>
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

<svelte:window
	onkeydown={onSwitcherKey}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
/>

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

	.day-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.day-pips .day-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.day-pips .day-pip.full {
		transform: scale(1.12);
	}

	.day-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.day-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.day-helper {
		margin: 0.35rem auto 0;
		max-width: 33rem;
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

	.day-helper.good {
		background: rgb(238, 249, 234);
		color: rgb(45, 107, 50);
	}

	.day-helper.retry {
		background: rgb(253, 236, 234);
		color: rgb(185, 58, 52);
	}

	.day-guide {
		margin: 0.3rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 800;
		color: #3b6c88;
		background: #e8f3fd;
		border: 2px solid #b9d9ee;
		border-radius: 0.8rem;
		padding: 0.22rem 0.6rem;
		transition:
			background-color 180ms ease,
			color 180ms ease;
	}

	.day-feedback {
		margin: 0.45rem 0 0.1rem;
		min-height: 2.4rem;
	}

	/* ── Shared stage ──────────────────────────────────────────────────────── */
	.day-stage {
		position: relative;
		margin-top: 0.55rem;
		border-radius: 1.35rem;
		border: 2px solid #e6d3b4;
		overflow: hidden;
		isolation: isolate;
	}

	.day-stage[data-phase='done'] {
		background: linear-gradient(180deg, #fff8ea, #fff1f3);
		padding: 0.35rem;
	}

	.day-burst {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 0.5rem;
		height: 0.5rem;
		z-index: 6;
		pointer-events: none;
	}

	.day-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
		animation: day-spark-fly 680ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.day-spark:nth-child(2n) {
		background: #ffd166;
	}

	.day-spark:nth-child(3n) {
		background: #fff3c4;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes day-spark-fly {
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

	@keyframes day-glow {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		50% {
			transform: translateY(-0.14rem) scale(1.02);
		}
	}

	@keyframes day-pop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.06) rotate(-1.5deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.14rem) scale(1.03);
		}
	}

	@keyframes day-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-4deg);
		}
		40% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-3deg);
		}
		80% {
			transform: translateX(0.18rem) rotate(2deg);
		}
	}

	@keyframes day-bunny-hop {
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

	@keyframes day-sun-pulse {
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

	@keyframes day-cloud-drift {
		from {
			transform: translateX(-0.6rem);
		}
		to {
			transform: translateX(0.9rem);
		}
	}

	@keyframes day-flower-sway {
		0%,
		100% {
			transform: rotate(-8deg);
		}
		50% {
			transform: rotate(9deg);
		}
	}

	@keyframes day-butterfly-flutter {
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

	@keyframes day-bunting-sway {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(6deg);
		}
	}

	/* ── Shared clouds / sun mounts ────────────────────────────────────────── */
	.tr-cloud,
	.gp-cloud,
	.dw-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.15rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		box-shadow:
			1.3rem 0.35rem 0 -0.2rem #ffffff,
			-1.1rem 0.35rem 0 -0.3rem #ffffff;
		animation: day-cloud-drift 11s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.tr-sun :global(svg),
	.gp-sun :global(svg),
	.dw-sun :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── A — Week Train (tr-) ──────────────────────────────────────────────── */
	.tr-stage {
		background: linear-gradient(180deg, #b9e0fb 0%, #dff1ff 22%, #d4ecff 38%, #c6e6fb 100%);
		padding: 0.4rem 0.55rem 0.7rem;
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
		right: 9%;
		width: 2.9rem;
		height: 2.9rem;
		animation: day-sun-pulse 3.6s ease-in-out infinite;
	}

	.tr-cloud-1 {
		top: 1.1rem;
		left: 24%;
	}

	.tr-cloud-2 {
		top: 2.3rem;
		left: 48%;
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

	.tr-scene {
		position: relative;
		z-index: 1;
		padding-top: 0.2rem;
	}

	.tr-bunny {
		position: absolute;
		top: -0.05rem;
		left: 0.1rem;
		width: 3.5rem;
		height: 3.5rem;
		z-index: 3;
	}

	.tr-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.tr-bunny.hop {
		animation: day-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tr-sign {
		position: absolute;
		top: 0.55rem;
		left: 3.8rem;
		padding: 0.12rem 0.5rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 2px solid #d9b98a;
		color: #7a4a12;
		font-size: 0.62rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		box-shadow: 0 0.15rem 0.35rem rgba(90, 60, 20, 0.16);
		white-space: nowrap;
		pointer-events: none;
	}

	.tr-rail {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.5rem 0.42rem;
		padding: 4.15rem 0.1rem 0.15rem;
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
		min-width: 0;
		min-height: 2.9rem;
		margin-bottom: 0.85rem;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		justify-content: flex-start;
		padding: 0.22rem 0.24rem 0.24rem;
		border-radius: 0.7rem 0.7rem 0.5rem 0.5rem;
		background: #fff7e6;
		border: 2px solid #e2c9a4;
		box-shadow: 0 0.25rem 0.5rem rgba(90, 60, 20, 0.16);
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease;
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
	}

	.tr-window {
		flex: 1;
		display: grid;
		place-items: center;
		min-height: 2.1rem;
		padding: 0.2rem 0.1rem;
		border-radius: 0.45rem;
		background: #eaf5ff;
		border: 2px solid #bcd9ef;
		color: #31485c;
		font-size: clamp(0.5rem, 1.05vw, 0.68rem);
		font-weight: 800;
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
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
		font-size: clamp(0.5rem, 1.05vw, 0.68rem);
	}

	.tr-car.active {
		z-index: 3;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0.45rem 0.8rem rgba(140, 90, 20, 0.22);
		animation: day-glow 1.05s ease-in-out infinite;
	}

	.tr-car.active .tr-window {
		border-color: #f5a623;
		background: #fffdf3;
	}

	.tr-car.good,
	.tr-car.blank.good,
	.tr-car.tr-next.good {
		z-index: 4;
		border-color: #5da85f;
		background: #f2fbef;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0 0 0.42rem rgba(93, 168, 95, 0.26),
			0 0.5rem 0.9rem rgba(140, 90, 20, 0.2);
		animation: day-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.tr-car.good .tr-window {
		background: #eaf7e6;
		border-style: solid;
		border-color: #7dbb6e;
		color: #2f6b33;
		font-size: clamp(0.5rem, 1.05vw, 0.68rem);
	}

	.tr-car.wrong {
		z-index: 4;
		border-color: #e4574f;
		background: #fdecea;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: day-wobble 420ms ease-in-out 1;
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

	.tr-platform {
		position: relative;
		z-index: 2;
		margin-top: 0.55rem;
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

	.tr-option,
	.tr-ticket {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		min-height: 2.9rem;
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

	.tr-option:hover:not(:disabled),
	.tr-ticket:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.tr-option:disabled,
	.tr-ticket:disabled {
		cursor: default;
	}

	.tr-option.good {
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2f6b33;
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.3),
			0 0 0 0.36rem rgba(245, 166, 35, 0.24);
		transform: translateY(-2px);
	}

	.tr-option.wrong,
	.tr-ticket.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: day-wobble 420ms ease-in-out 1;
	}

	/* ── B — Bunny's week garden (gp-) ─────────────────────────────────────── */
	.gp-stage {
		background: linear-gradient(
			180deg,
			#bfe6ff 0%,
			#e3f4ff 26%,
			#d6f0c2 27%,
			#a9d989 52%,
			#8cc76c 100%
		);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.gp-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.gp-sun {
		position: absolute;
		top: 0.65rem;
		right: 9%;
		width: 2.9rem;
		height: 2.9rem;
		animation: day-sun-pulse 3.4s ease-in-out infinite;
	}

	.gp-cloud-1 {
		top: 1.05rem;
		left: 26%;
	}

	.gp-cloud-2 {
		top: 2.4rem;
		left: 52%;
		width: 3rem;
		height: 0.85rem;
		animation-duration: 13s;
		animation-direction: alternate-reverse;
	}

	.gp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
	}

	.gp-hill-1 {
		top: 3.4rem;
		left: -8%;
		width: 58%;
		height: 4.4rem;
		background: #b4dd8c;
	}

	.gp-hill-2 {
		top: 3.8rem;
		right: -10%;
		width: 64%;
		height: 4.6rem;
		background: #9fd175;
	}

	.gp-meadow {
		position: absolute;
		left: 0;
		right: 0;
		top: 6.2rem;
		bottom: 0;
		background: linear-gradient(180deg, #8fc46e, #7ab85c);
	}

	.gp-scene {
		position: relative;
		z-index: 1;
		padding: 4.2rem 0.1rem 0.1rem;
	}

	.gp-bunny {
		position: absolute;
		top: -0.05rem;
		left: 0.1rem;
		width: 3.5rem;
		height: 3.5rem;
		z-index: 3;
	}

	.gp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.gp-bunny.hop {
		animation: day-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-flower {
		position: absolute;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow:
			0.4rem 0 0 -0.12rem #ffffff,
			-0.4rem 0 0 -0.12rem #ffffff,
			0 0.4rem 0 -0.12rem #ffffff,
			0 -0.4rem 0 -0.12rem #ffffff;
		animation: day-flower-sway 3.8s ease-in-out infinite;
		pointer-events: none;
	}

	.gp-flower-1 {
		top: 0.9rem;
		right: 14%;
	}

	.gp-flower-2 {
		top: 2.2rem;
		right: 31%;
		width: 0.68rem;
		height: 0.68rem;
		background: #f4a3a3;
		animation-delay: -1.1s;
	}

	.gp-flower-3 {
		top: 1.4rem;
		left: 38%;
		width: 0.66rem;
		height: 0.66rem;
		background: #9b7ed9;
		animation-delay: -2.2s;
	}

	.gp-butterfly {
		position: absolute;
		z-index: 2;
		width: 0.95rem;
		height: 0.8rem;
		pointer-events: none;
		animation: day-butterfly-flutter 4.8s ease-in-out infinite;
	}

	.gp-butterfly::before,
	.gp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.5rem;
		height: 0.72rem;
		border-radius: 70% 70% 60% 60%;
		background: #ffd166;
		border: 1.5px solid rgba(160, 100, 20, 0.4);
	}

	.gp-butterfly::before {
		left: 0;
		transform: rotate(-18deg);
	}

	.gp-butterfly::after {
		right: 0;
		transform: rotate(18deg);
	}

	.gp-butterfly-1 {
		top: 1.5rem;
		left: 24%;
	}

	.gp-butterfly-2 {
		top: 2.7rem;
		left: 60%;
		animation-delay: -1.6s;
	}

	.gp-path {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
	}

	.gp-stone {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		min-height: 3.05rem;
		display: grid;
		place-items: center;
		padding: 0.3rem 0.22rem;
		border-radius: 46% 54% 48% 52% / 52% 46% 54% 48%;
		border: 2px solid #c2ab84;
		background: radial-gradient(circle at 35% 28%, #f6eedc, #d9c7a6 72%);
		box-shadow:
			inset 0 -0.18rem 0 rgba(120, 90, 50, 0.16),
			0 0.28rem 0.5rem rgba(60, 90, 40, 0.22);
		color: #5a4030;
		font: inherit;
		font-weight: 800;
		font-size: clamp(0.5rem, 1.05vw, 0.68rem);
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
		transform: rotate(var(--tilt, 0deg));
		transition:
			transform 180ms ease,
			border-color 180ms ease,
			box-shadow 180ms ease,
			background-color 180ms ease;
	}

	.gp-stone-label {
		display: block;
		width: 100%;
	}

	.gp-stone.fixed {
		cursor: default;
	}

	button.gp-stone.gp-slot {
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.gp-stone.blank {
		background: rgba(255, 255, 255, 0.52);
		border: 2px dashed #a8875a;
		color: #8f6a35;
		font-size: 1.1rem;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.35),
			0 0.2rem 0.4rem rgba(60, 90, 40, 0.18);
	}

	.gp-stone.blank:disabled {
		cursor: default;
	}

	.gp-stone.blank.ready:not(:disabled) {
		border-color: #5aa9e6;
		background: rgba(232, 243, 253, 0.88);
		box-shadow:
			0 0 0 0.2rem rgba(90, 169, 230, 0.3),
			0 0.25rem 0.5rem rgba(60, 90, 40, 0.2);
	}

	.gp-stone.blank.active {
		border-color: #f5a623;
		background: rgba(255, 247, 230, 0.92);
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			0 0.3rem 0.55rem rgba(60, 90, 40, 0.22);
		animation: day-glow 1.05s ease-in-out infinite;
	}

	.gp-stone.filled {
		background: radial-gradient(circle at 35% 28%, #eefae8, #bfe3b0 78%);
		border-color: #7dbb6e;
		color: #2f6b33;
	}

	.gp-stone.good,
	.gp-stone.blank.good {
		z-index: 4;
		border-style: solid;
		border-color: #5da85f;
		background: radial-gradient(circle at 35% 28%, #f4fdf0, #a9dc97 78%);
		color: #2f6b33;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0 0 0.4rem rgba(93, 168, 95, 0.28),
			0 0.4rem 0.7rem rgba(60, 90, 40, 0.24);
		animation: day-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.gp-stone.wrong,
	.gp-stone.blank.wrong {
		z-index: 4;
		border-style: solid;
		border-color: #e4574f;
		background: #fdecea;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: day-wobble 420ms ease-in-out 1;
		color: #b93a34;
	}

	.gp-tray {
		position: relative;
		z-index: 2;
		margin-top: 0.65rem;
		padding: 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #f7e6c6, #ecd0a2);
		border: 2px solid #d8b581;
		box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.5);
	}

	.gp-cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.5rem;
	}

	.gp-option,
	.gp-card {
		position: relative;
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		min-height: 3.15rem;
		min-width: 3.5rem;
		padding: 0.35rem 0.6rem;
		border-radius: 0.8rem;
		border: 2px solid #cfe3b8;
		background: #fffef2;
		box-shadow: 0 0.22rem 0.45rem rgba(110, 80, 30, 0.16);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 0.92rem;
		line-height: 1.12;
		cursor: pointer;
		transform: rotate(var(--tilt, 0deg));
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.gp-card {
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
	}

	.gp-leaf {
		width: 0.9rem;
		height: 0.5rem;
		border-radius: 0 100% 0 100%;
		background: #6db85f;
		transform: rotate(-22deg);
		box-shadow: inset -1px -1px 0 rgba(40, 90, 40, 0.25);
		pointer-events: none;
	}

	.gp-option:hover:not(:disabled),
	.gp-card:hover:not(.lifting) {
		transform: rotate(var(--tilt, 0deg)) translateY(-2px);
		border-color: #8cc47c;
	}

	.gp-option:disabled {
		cursor: default;
	}

	.gp-option.good {
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2f6b33;
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.3),
			0 0 0 0.36rem rgba(245, 166, 35, 0.24);
		transform: rotate(var(--tilt, 0deg)) translateY(-2px);
	}

	.gp-card.selected {
		border-color: #5aa9e6;
		background: #e8f3fd;
		box-shadow:
			0 0 0 0.2rem rgba(90, 169, 230, 0.3),
			0 0.25rem 0.5rem rgba(110, 80, 30, 0.18);
		transform: rotate(var(--tilt, 0deg)) translateY(-2px) scale(1.04);
	}

	.gp-card.lifting {
		opacity: 0.28;
		transform: rotate(var(--tilt, 0deg)) scale(0.94);
	}

	.gp-option.wrong,
	.gp-card.wrong,
	.gp-card.selected.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: day-wobble 420ms ease-in-out 1;
	}

	.gp-drag-ghost {
		position: fixed;
		z-index: 80;
		pointer-events: none;
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		border-radius: 0.8rem;
		border: 2px solid #5aa9e6;
		background: #fffef2;
		color: var(--ink);
		font-weight: 800;
		font-size: 0.92rem;
		box-shadow: 0 0.6rem 1.1rem rgba(48, 36, 24, 0.26);
		transform: rotate(-3deg) scale(1.06);
	}

	/* ── C — Seven days doors (dw-) ────────────────────────────────────────── */
	.dw-stage {
		background: linear-gradient(
			180deg,
			#c3e6ff 0%,
			#e6f4ff 30%,
			#fdf1d8 30.5%,
			#f6e2bd 68%,
			#e9cf9f 100%
		);
		padding: 0.4rem 0.55rem 0.7rem;
	}

	.dw-sky {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.dw-sun {
		position: absolute;
		top: 0.65rem;
		right: 8%;
		width: 2.8rem;
		height: 2.8rem;
		animation: day-sun-pulse 3.6s ease-in-out infinite;
	}

	.dw-cloud-1 {
		top: 0.95rem;
		left: 22%;
	}

	.dw-cloud-2 {
		top: 2.2rem;
		left: 46%;
		width: 2.8rem;
		height: 0.8rem;
		animation-duration: 15s;
		animation-direction: alternate-reverse;
	}

	.dw-bunting {
		position: absolute;
		top: 0.35rem;
		left: 6%;
		right: 6%;
		display: flex;
		justify-content: space-between;
		height: 0.8rem;
	}

	.dw-bunting i {
		width: 0.72rem;
		height: 0.85rem;
		background: #e4574f;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: top center;
		animation: day-bunting-sway 3.4s ease-in-out infinite;
	}

	.dw-bunting i:nth-child(2n) {
		background: #f5a623;
		animation-delay: -0.6s;
	}

	.dw-bunting i:nth-child(3n) {
		background: #5aa9e6;
		animation-delay: -1.2s;
	}

	.dw-bunting i:nth-child(4n) {
		background: #5da85f;
		animation-delay: -1.8s;
	}

	.dw-street {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2.4rem;
		background: linear-gradient(180deg, #d9c3a0, #c9ae84);
		border-top: 2px solid #b89b70;
	}

	.dw-scene {
		position: relative;
		z-index: 1;
		padding: 4.15rem 0.1rem 0.15rem;
	}

	.dw-bunny {
		position: absolute;
		top: -0.05rem;
		left: 0.1rem;
		width: 3.5rem;
		height: 3.5rem;
		z-index: 3;
	}

	.dw-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dw-bunny.hop {
		animation: day-bunny-hop 720ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dw-houses {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: center;
		gap: 0.65rem 0.45rem;
	}

	.dw-house {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		transition: transform 180ms ease;
	}

	.dw-roof {
		display: block;
		height: 1rem;
		background: var(--roofc, #e4574f);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		filter: drop-shadow(0 2px 1px rgba(70, 40, 20, 0.18));
	}

	.dw-body {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.2rem;
		padding: 1.42rem 0.22rem 0.34rem;
		border-radius: 0.35rem 0.35rem 0.5rem 0.5rem;
		background: var(--facade, #ffe9c9);
		border: 2px solid rgba(120, 84, 48, 0.32);
		box-shadow: 0 0.28rem 0.5rem rgba(90, 60, 20, 0.16);
	}

	.dw-body::before {
		content: '';
		position: absolute;
		top: 0.24rem;
		left: 50%;
		width: 0.9rem;
		height: 0.9rem;
		margin-left: -0.45rem;
		border-radius: 50%;
		background: #eaf5ff;
		border: 2px solid rgba(120, 84, 48, 0.32);
		box-sizing: content-box;
	}

	.dw-plate {
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 2.9rem;
		padding: 0.22rem 0.15rem;
		border-radius: 0.5rem;
		border: 2px solid #e0c49a;
		background: #fffdf7;
		color: var(--ink);
		font-weight: 800;
		font-size: clamp(0.5rem, 1.05vw, 0.68rem);
		line-height: 1.08;
		text-align: center;
		overflow-wrap: anywhere;
	}

	.dw-plate.filled {
		border-color: #7dbb6e;
		background: #eaf7e6;
		color: #2f6b33;
	}

	.dw-plate.open {
		border-style: dashed;
		border-color: #f5a623;
		background: #fff7e0;
		color: #b07a3a;
		font-size: 1.2rem;
		animation: day-glow 1.05s ease-in-out infinite;
	}

	.dw-plate.filled-open {
		border-color: #7dbb6e;
		background: #eaf7e6;
	}

	.dw-door {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-height: 2.9rem;
		padding: 0.1rem 0.15rem;
		border-radius: 0.5rem;
		border: 2px dashed #b79a6d;
		background: #fffdf7;
		color: #b07a3a;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 800;
		cursor: pointer;
		box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-door:hover {
		border-color: #f5a623;
	}

	.dw-door.open {
		border-style: solid;
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff3c4, #ffe29a);
		color: #8f5a1e;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.35),
			inset 0 -0.3rem 0.5rem rgba(160, 100, 20, 0.16);
		transform: translateY(-1px);
	}

	.dw-door.open-wait {
		border-style: solid;
		border-color: #f5a623;
		background: #fff3c4;
		color: #8f5a1e;
	}

	.dw-door.wrong {
		border-style: solid;
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: day-wobble 420ms ease-in-out 1;
	}

	.dw-door-q {
		pointer-events: none;
	}

	.dw-step {
		display: block;
		height: 0.28rem;
		margin: 0 0.3rem;
		border-radius: 0 0 0.4rem 0.4rem;
		background: #c2a67a;
	}

	.dw-house.good {
		z-index: 4;
	}

	.dw-house.good .dw-body {
		border-color: #5da85f;
		box-shadow:
			0 0 0 0.22rem rgba(245, 166, 35, 0.5),
			0 0 0 0.4rem rgba(93, 168, 95, 0.28),
			0 0.4rem 0.7rem rgba(90, 60, 20, 0.2);
		animation: day-pop 620ms cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}

	.dw-shelf {
		position: relative;
		z-index: 2;
		margin-top: 0.65rem;
		padding: 0.55rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #c9a67a, #b98f5f);
		border: 2px solid #9c7648;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.28),
			inset 0 -0.25rem 0 rgba(80, 50, 20, 0.2);
	}

	.dw-tags {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 0.5rem;
	}

	.dw-option,
	.dw-tag {
		position: relative;
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		min-height: 2.95rem;
		min-width: 44px;
		padding: 0.32rem 0.75rem 0.3rem;
		border-radius: 0.3rem 0.3rem 0.75rem 0.75rem;
		border: 2px solid #e0c49a;
		background: #fffdf7;
		box-shadow: 0 0.22rem 0.45rem rgba(70, 45, 20, 0.22);
		color: var(--ink);
		font: inherit;
		font-weight: 800;
		font-size: 0.93rem;
		line-height: 1.12;
		cursor: pointer;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease,
			opacity 160ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.dw-tag-roof {
		display: block;
		width: 1.4rem;
		height: 0.34rem;
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		background: #e4574f;
		pointer-events: none;
	}

	.dw-option:hover:not(:disabled) {
		transform: translateY(-2px);
		border-color: #f5a623;
	}

	.dw-option:disabled {
		cursor: default;
	}

	.dw-tag:not(.ready) {
		opacity: 0.78;
	}

	.dw-tag.ready {
		border-color: #f5a623;
		background: #fff7e0;
		box-shadow:
			0 0 0 0.2rem rgba(245, 166, 35, 0.3),
			0 0.25rem 0.5rem rgba(70, 45, 20, 0.22);
		transform: translateY(-2px);
	}

	.dw-option.good {
		border-color: #5da85f;
		background: #eaf7e6;
		color: #2f6b33;
		box-shadow:
			0 0 0 0.2rem rgba(93, 168, 95, 0.3),
			0 0 0 0.36rem rgba(245, 166, 35, 0.24);
		transform: translateY(-2px);
	}

	.dw-option.wrong,
	.dw-tag.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		opacity: 1;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.28);
		animation: day-wobble 420ms ease-in-out 1;
	}

	/* ── Win card ──────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		z-index: 3;
		text-align: center;
		padding: 1rem 0.7rem 1.2rem;
	}

	.day-win-art {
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

	.day-win-cue {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
	}

	.day-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.day-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.2rem;
		line-height: 1;
	}

	.day-win-stars span:nth-child(2) {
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.55rem;
		max-width: 30rem;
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

		.day-prompt {
			font-size: 1.28rem;
		}

		.day-hint {
			font-size: 0.84rem;
		}

		.day-helper {
			font-size: 0.82rem;
		}

		.day-stage {
			border-radius: 1.15rem;
		}

		.tr-stage,
		.gp-stage,
		.dw-stage {
			padding: 0.3rem 0.42rem 0.55rem;
		}

		/* Fill strips wrap 4 + 3 on phones so every target stays ≥44 px. */
		.tr-rail.fill .tr-car,
		.tr-rail.fill .tr-engine {
			flex: 0 0 calc(25% - 0.36rem);
		}

		.gp-path.fill .gp-stone {
			flex: 0 0 calc(25% - 0.42rem);
		}

		.dw-houses.fill .dw-house {
			flex: 0 0 calc(25% - 0.36rem);
		}

		.tr-rail {
			padding-top: 3.6rem;
			gap: 0.45rem 0.36rem;
		}

		.tr-sun,
		.gp-sun,
		.dw-sun {
			top: 0.55rem;
			right: 7%;
			width: 2.2rem;
			height: 2.2rem;
		}

		.tr-cloud-1,
		.gp-cloud-1,
		.dw-cloud-1 {
			top: 0.9rem;
			left: 25%;
			width: 3.1rem;
			height: 0.9rem;
		}

		.tr-cloud-2,
		.gp-cloud-2,
		.dw-cloud-2 {
			top: 2rem;
			left: 47%;
			width: 2.3rem;
			height: 0.7rem;
		}

		.tr-bunny,
		.gp-bunny,
		.dw-bunny {
			top: 0;
			left: 0.45rem;
			width: 2.95rem;
			height: 2.95rem;
		}

		.tr-sign {
			top: 0.45rem;
			left: 3.4rem;
			font-size: 0.54rem;
			padding: 0.1rem 0.4rem;
		}

		.tr-ground {
			top: 4.8rem;
		}

		.tr-hill-1 {
			top: 2.7rem;
			height: 3.2rem;
		}

		.tr-hill-2 {
			top: 2.4rem;
			height: 3.5rem;
		}

		.tr-engine {
			flex-basis: 2.3rem;
			height: 2.9rem;
		}

		.tr-car {
			min-height: 2.9rem;
			padding: 0.2rem 0.18rem 0.22rem;
			border-radius: 0.6rem 0.6rem 0.45rem 0.45rem;
		}

		.tr-window {
			min-height: 2.1rem;
			padding: 0.18rem 0.08rem;
		}

		.tr-wheels i {
			width: 0.82rem;
			height: 0.82rem;
		}

		.tr-wheels {
			bottom: -0.55rem;
		}

		.tr-car,
		.tr-engine {
			margin-bottom: 0.76rem;
		}

		.tr-platform,
		.gp-tray,
		.dw-shelf {
			padding: 0.42rem;
			margin-top: 0.5rem;
			border-radius: 0.9rem;
		}

		.tr-rack,
		.gp-cards,
		.dw-tags {
			gap: 0.4rem;
		}

		.tr-option,
		.tr-ticket,
		.gp-option,
		.gp-card,
		.dw-option,
		.dw-tag {
			min-height: 2.85rem;
			font-size: 0.86rem;
			padding-left: 0.62rem;
			padding-right: 0.62rem;
		}

		.tr-option,
		.tr-ticket {
			padding-left: 1.1rem;
		}

		.gp-scene {
			padding-top: 3.65rem;
		}

		.gp-meadow {
			top: 5.4rem;
		}

		.gp-hill-1 {
			top: 2.9rem;
			height: 3.6rem;
		}

		.gp-hill-2 {
			top: 3.2rem;
			height: 3.8rem;
		}

		.gp-flower-1 {
			top: 0.8rem;
			right: 22%;
		}

		.gp-flower-2 {
			top: 1.9rem;
			right: 36%;
		}

		.gp-flower-3 {
			top: 1.2rem;
			left: 40%;
		}

		.gp-butterfly-1 {
			top: 1.4rem;
			left: 30%;
		}

		.gp-butterfly-2 {
			top: 2.4rem;
			left: 60%;
		}

		.gp-path {
			gap: 0.5rem 0.42rem;
		}

		.gp-stone {
			min-height: 3rem;
			padding: 0.28rem 0.16rem;
		}

		.gp-flower,
		.dw-bunting i {
			width: 0.6rem;
		}

		.dw-bunting i {
			width: 0.56rem;
			height: 0.68rem;
		}

		.dw-scene {
			padding-top: 3.65rem;
		}

		.dw-houses {
			gap: 0.55rem 0.36rem;
		}

		.dw-roof {
			height: 0.8rem;
		}

		.dw-body {
			padding: 1.3rem 0.16rem 0.28rem;
		}

		.dw-body::before {
			top: 0.2rem;
			width: 0.78rem;
			height: 0.78rem;
			margin-left: -0.39rem;
		}

		.dw-plate,
		.dw-door {
			min-height: 2.9rem;
			padding: 0.2rem 0.1rem;
		}

		.day-win-cue {
			width: 3.5rem;
			height: 3.5rem;
		}

		.proto-done h2 {
			font-size: 1.35rem;
		}

		.cue-grid {
			max-width: none;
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
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.proto-shell :global(.idle-bob-btn),
		.tr-sun,
		.tr-cloud,
		.tr-bunny.hop,
		.tr-car.active,
		.tr-car.good,
		.tr-car.wrong,
		.tr-option.wrong,
		.tr-ticket.wrong,
		.gp-sun,
		.gp-cloud,
		.gp-flower,
		.gp-butterfly,
		.gp-bunny.hop,
		.gp-stone.active,
		.gp-stone.good,
		.gp-stone.wrong,
		.gp-option.wrong,
		.gp-card.wrong,
		.dw-sun,
		.dw-cloud,
		.dw-bunting i,
		.dw-bunny.hop,
		.dw-house.good .dw-body,
		.dw-plate.open,
		.dw-door.open,
		.dw-door.wrong,
		.dw-option.wrong,
		.dw-tag.wrong,
		.day-burst,
		.day-spark,
		.day-win-art,
		.day-win-cue :global(svg) {
			animation: none !important;
		}

		.day-burst {
			display: none !important;
		}

		.tr-car.good,
		.tr-car.wrong,
		.tr-option.good,
		.tr-option.wrong,
		.tr-ticket.wrong,
		.gp-stone.good,
		.gp-stone.wrong,
		.gp-option.good,
		.gp-option.wrong,
		.gp-card.wrong,
		.gp-card.selected,
		.gp-card:hover,
		.gp-option:hover,
		.tr-option:hover,
		.tr-ticket:hover,
		.tr-bunny.hop,
		.gp-bunny.hop,
		.dw-bunny.hop,
		.dw-house.good .dw-body,
		.dw-door.open,
		.dw-door.wrong,
		.dw-option.good,
		.dw-option.wrong,
		.dw-tag.wrong,
		.dw-tag.ready,
		.dw-option:hover,
		.proto-tab:hover {
			transform: none !important;
		}
	}
</style>
