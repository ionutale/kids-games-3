<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Body parts redesign, round 1 (mechanics).
	 * Three genuinely different mechanics for the same learning goal
	 * ("See a figure. Tap the body part you hear."):
	 *   A Check-up poster      — tap the body part directly on the kid figure.
	 *   B Plaster doctor       — drag a star plaster onto the body part (or tap it).
	 *   C Robo-Pal wake-up     — tap a robot body part and it lights up and moves.
	 * Switchable by tabs or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { dev } from '$app/environment';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { BodyPartId } from '#lib/body-parts.js';
	import {
		ALL_PARTS,
		DEMO_BOARDS,
		PART_SPOTS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		demoBoard,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/body-parts-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import KidFigure from './KidFigure.svelte';
	import RobotFigure from './RobotFigure.svelte';

	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/body-parts', { locale }));

	function labelFor(part: BodyPartId): string {
		if (part === 'head') return m.body_head();
		if (part === 'eye') return m.body_eye();
		if (part === 'nose') return m.body_nose();
		if (part === 'mouth') return m.body_mouth();
		if (part === 'ear') return m.body_ear();
		if (part === 'arm') return m.body_arm();
		if (part === 'hand') return m.body_hand();
		if (part === 'leg') return m.body_leg();
		if (part === 'foot') return m.body_foot();
		return m.body_tummy();
	}
	function promptFor(boardIndex: number): string {
		const board = demoBoard(boardIndex);
		return m.body_prompt({ part: labelFor(board.answer) });
	}

	// ── A — Check-up poster ──────────────────────────────────────────────────
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<BodyPartId | null>(null);
	let aRight = $state<BodyPartId | null>(null);
	let aMisses = $state(0);
	const aTimers = new Set<ReturnType<typeof setTimeout>>();
	const aCurrent = $derived(aDone ? null : (DEMO_BOARDS[aBoard] ?? null));

	function aLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			aTimers.delete(timer);
			fn();
		}, ms);
		aTimers.add(timer);
	}
	function aClear(): void {
		for (const timer of aTimers) clearTimeout(timer);
		aTimers.clear();
	}
	function aStart(): void {
		aClear();
		aBoard = 0;
		aPips = [false, false, false, false];
		aDone = false;
		aFeedback = null;
		aWrong = null;
		aRight = null;
		aMisses = 0;
	}
	function aTap(part: BodyPartId): void {
		if (aDone || aFeedback !== null) return;
		const board = DEMO_BOARDS[aBoard];
		if (!board) return;
		if (part === board.answer) {
			aWrong = null;
			aRight = part;
			aFeedback = 'correct';
			aLater(820, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				if (aBoard + 1 >= DEMO_BOARDS.length) aDone = true;
				else aBoard += 1;
			});
		} else {
			aRight = null;
			aWrong = part;
			aFeedback = 'wrong';
			aMisses += 1;
			aLater(WRONG_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}

	// ── B — Plaster doctor ───────────────────────────────────────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<BodyPartId | null>(null);
	let bRight = $state<BodyPartId | null>(null);
	let bMisses = $state(0);
	let bPlasters = $state<BodyPartId[]>([]);
	let bHover = $state<BodyPartId | null>(null);
	let bGhost = $state<{ x: number; y: number } | null>(null);
	let bDragging = $state(false);
	let bPointerId = -1;
	let bStartX = 0;
	let bStartY = 0;
	const bTimers = new Set<ReturnType<typeof setTimeout>>();
	const bCurrent = $derived(bDone ? null : (DEMO_BOARDS[bBoard] ?? null));

	function bLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			bTimers.delete(timer);
			fn();
		}, ms);
		bTimers.add(timer);
	}
	function bClear(): void {
		for (const timer of bTimers) clearTimeout(timer);
		bTimers.clear();
	}
	function bStart(): void {
		bClear();
		bBoard = 0;
		bPips = [false, false, false, false];
		bDone = false;
		bFeedback = null;
		bWrong = null;
		bRight = null;
		bMisses = 0;
		bPlasters = [];
		bHover = null;
		bGhost = null;
		bDragging = false;
		bPointerId = -1;
	}
	function bPlace(part: BodyPartId): void {
		if (bDone || bFeedback !== null) return;
		const board = DEMO_BOARDS[bBoard];
		if (!board) return;
		if (part === board.answer) {
			bWrong = null;
			bRight = part;
			bFeedback = 'correct';
			if (!bPlasters.includes(part)) bPlasters = [...bPlasters, part];
			bGhost = null;
			bHover = null;
			bDragging = false;
			bPointerId = -1;
			bLater(860, () => {
				bPips = bPips.map((done, index) => (index === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				if (bBoard + 1 >= DEMO_BOARDS.length) bDone = true;
				else bBoard += 1;
			});
		} else {
			bRight = null;
			bWrong = part;
			bFeedback = 'wrong';
			bMisses += 1;
			bGhost = null;
			bHover = null;
			bDragging = false;
			bPointerId = -1;
			bLater(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}
	function bPlasterDown(event: PointerEvent): void {
		if (bDone || bFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		event.preventDefault();
		bPointerId = event.pointerId;
		bStartX = event.clientX;
		bStartY = event.clientY;
		bDragging = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function bPointerMove(event: PointerEvent): void {
		if (bPointerId === -1 || event.pointerId !== bPointerId) return;
		if (!bDragging) {
			if (Math.hypot(event.clientX - bStartX, event.clientY - bStartY) < DRAG_THRESHOLD) return;
			bDragging = true;
		}
		bGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const group = under?.closest?.('[data-part]');
		const part = group?.getAttribute('data-part') as BodyPartId | null;
		bHover = part && ALL_PARTS.includes(part) ? part : null;
	}
	function bPointerUp(event: PointerEvent): void {
		if (bPointerId === -1 || event.pointerId !== bPointerId) return;
		bPointerId = -1;
		const wasDragging = bDragging;
		const part = bHover;
		bDragging = false;
		bGhost = null;
		bHover = null;
		if (wasDragging && part) bPlace(part);
	}
	function bPointerCancel(event: PointerEvent): void {
		if (bPointerId !== -1 && event.pointerId !== bPointerId) return;
		bPointerId = -1;
		bDragging = false;
		bGhost = null;
		bHover = null;
	}

	// ── C — Robo-Pal wake-up ─────────────────────────────────────────────────
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<BodyPartId | null>(null);
	let cRight = $state<BodyPartId | null>(null);
	let cReact = $state<BodyPartId | null>(null);
	let cMisses = $state(0);
	const cTimers = new Set<ReturnType<typeof setTimeout>>();
	const cCurrent = $derived(cDone ? null : (DEMO_BOARDS[cBoard] ?? null));

	function cLater(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			cTimers.delete(timer);
			fn();
		}, ms);
		cTimers.add(timer);
	}
	function cClear(): void {
		for (const timer of cTimers) clearTimeout(timer);
		cTimers.clear();
	}
	function cStart(): void {
		cClear();
		cBoard = 0;
		cPips = [false, false, false, false];
		cDone = false;
		cFeedback = null;
		cWrong = null;
		cRight = null;
		cReact = null;
		cMisses = 0;
	}
	function cTap(part: BodyPartId): void {
		if (cDone || cFeedback !== null) return;
		const board = DEMO_BOARDS[cBoard];
		if (!board) return;
		if (part === board.answer) {
			cWrong = null;
			cRight = part;
			cReact = part;
			cFeedback = 'correct';
			cLater(1000, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				cReact = null;
				if (cBoard + 1 >= DEMO_BOARDS.length) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
			cReact = null;
			cWrong = part;
			cFeedback = 'wrong';
			cMisses += 1;
			cLater(WRONG_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}

	function resetActive(): void {
		if (iteration === 'A') aStart();
		else if (iteration === 'B') bStart();
		else cStart();
	}

	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		iteration = key;
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
		goVariant(next);
	}
	function onSwitcherKey(event: KeyboardEvent): void {
		if (!dev) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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
		aClear();
		bClear();
		cClear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: aDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${aBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				ask: aDone ? '—' : labelFor(demoBoard(aBoard).answer),
				choice: aRight ? labelFor(aRight) : aWrong ? labelFor(aWrong) : '—',
				result: aDone ? 'done' : (aFeedback ?? 'idle'),
				misses: aMisses
			};
		}
		if (iteration === 'B') {
			let choice = '—';
			if (bRight) choice = labelFor(bRight);
			else if (bWrong) choice = labelFor(bWrong);
			else if (bDragging) choice = bHover ? `drag → ${labelFor(bHover)}` : 'dragging';
			return {
				board: bDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				ask: bDone ? '—' : labelFor(demoBoard(bBoard).answer),
				choice,
				result: bDone ? 'done' : (bFeedback ?? (bDragging ? 'dragging' : 'idle')),
				misses: bMisses
			};
		}
		return {
			board: cDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			ask: cDone ? '—' : labelFor(demoBoard(cBoard).answer),
			choice: cRight ? labelFor(cRight) : cWrong ? labelFor(cWrong) : '—',
			result: cDone ? 'done' : (cFeedback ?? 'idle'),
			misses: cMisses
		};
	});
</script>

{#snippet burst(part: BodyPartId)}
	<span
		class="bp-burst"
		style={`left:${PART_SPOTS[part].x}%; top:${PART_SPOTS[part].y}%;`}
		aria-hidden="true"
	>
		{#each SPARKS as spark, index (index)}
			<i
				class="bp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Body parts redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.body_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Body parts — 3 mechanics</h1>
		<p>
			Learning goal: <strong>See a figure. Tap the body part you hear.</strong>
			Three genuinely different ways to find body parts on a figure and tap them:
			<strong>A Check-up poster</strong>
			(tap a body part straight on the friendly kid poster), <strong>B Plaster doctor</strong>
			(drag a star plaster onto the right body part — or tap that spot) and
			<strong>C Robo-Pal wake-up</strong>
			(tap a robot body part and Robo-Pal lights it up and moves it). Each runs the same four demo boards
			(2 → 3 → 4 → 5 body parts: nose, mouth, arm, tummy) with a coral wobble and Try again! on a wrong
			part. The figures here are temporary inline SVG illustrations; realistic 3D film
			<code>body.*</code> sticker art will be generated for the iteration round once a mechanic is picked.
			Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Body parts mechanics">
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
			{#if iteration === 'A'}
				{#if aDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<button class="btn" type="button" onclick={aStart}>Play again</button>
					</div>
				{:else if aCurrent}
					<p class="proto-kicker">
						Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}
					</p>
					<h2 class="proto-title">{promptFor(aBoard)}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="bp-stage bp-poster" data-feedback={aFeedback ?? ''}>
						<span class="deco-cross" aria-hidden="true"></span>
						<span class="deco-chart" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
						<span class="deco-shelf" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="bp-poster-frame">
							<span class="bp-tape t1" aria-hidden="true"></span>
							<span class="bp-tape t2" aria-hidden="true"></span>
							<div class="bp-figure">
								<KidFigure
									markPart={aWrong ?? aRight}
									markKind={aFeedback === 'wrong'
										? 'wrong'
										: aFeedback === 'correct'
											? 'correct'
											: null}
									interactive={aFeedback === null}
									onpart={aTap}
								/>
								{#if aFeedback === 'correct' && aRight}{@render burst(aRight)}{/if}
							</div>
						</div>
					</div>
					<p
						class="feedback"
						class:good={aFeedback === 'correct'}
						class:retry={aFeedback === 'wrong'}
						data-feedback={aFeedback ?? ''}
					>
						{#if aFeedback === 'correct'}{m.correctTap()}{:else if aFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="bp-pips pips-a" aria-hidden="true">
						{#each aPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}
			{:else if iteration === 'B'}
				{#if bDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<button class="btn" type="button" onclick={bStart}>Play again</button>
					</div>
				{:else if bCurrent}
					<p class="proto-kicker">
						Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}
					</p>
					<h2 class="proto-title">{promptFor(bBoard)}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div class="bp-stage bp-desk" data-feedback={bFeedback ?? ''}>
						<span class="deco-aid" aria-hidden="true"></span>
						<span class="deco-bottles" aria-hidden="true"><i></i><i></i></span>
						<div class="bp-b-layout">
							<div class="bp-figure bp-figure-b">
								<KidFigure
									markPart={bWrong ?? bRight}
									markKind={bFeedback === 'wrong'
										? 'wrong'
										: bFeedback === 'correct'
											? 'correct'
											: null}
									hoverPart={bHover}
									interactive={bFeedback === null}
									onpart={bPlace}
								/>
								{#each bPlasters as part (part)}
									<span
										class="bp-stuck"
										style={`left:${PART_SPOTS[part].x}%; top:${PART_SPOTS[part].y}%; --rot:${PART_SPOTS[part].r}deg;`}
										aria-hidden="true"
									>
										<i>★</i>
									</span>
								{/each}
								{#if bFeedback === 'correct' && bRight}{@render burst(bRight)}{/if}
							</div>
							<div class="bp-tray">
								<span class="bp-tray-label">Star plaster</span>
								<button
									class="bp-plaster-chip"
									class:shake={bFeedback === 'wrong'}
									class:used={bFeedback === 'correct'}
									type="button"
									aria-label="Star plaster — drag it onto the figure"
									onpointerdown={bPlasterDown}
								>
									<i class="bp-plaster-star" aria-hidden="true">★</i>
								</button>
								<span class="bp-tray-hint">Drag it or tap a body part</span>
							</div>
						</div>
					</div>
					<p
						class="feedback"
						class:good={bFeedback === 'correct'}
						class:retry={bFeedback === 'wrong'}
						data-feedback={bFeedback ?? ''}
					>
						{#if bFeedback === 'correct'}{m.correctTap()}{:else if bFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="bp-pips pips-b" aria-hidden="true">
						{#each bPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}
			{:else if cDone}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>{mechanicConfig('C').doneTitle}</h2>
					<p>{mechanicConfig('C').doneSubtitle}</p>
					<button class="btn" type="button" onclick={cStart}>Play again</button>
				</div>
			{:else if cCurrent}
				<p class="proto-kicker">
					Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}
				</p>
				<h2 class="proto-title">{promptFor(cBoard)}</h2>
				<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
				<div class="bp-stage bp-workshop" data-feedback={cFeedback ?? ''}>
					<span class="deco-lights" aria-hidden="true"></span>
					<span class="deco-gear g1" aria-hidden="true"></span>
					<span class="deco-gear g2" aria-hidden="true"></span>
					<span class="deco-bolt b1" aria-hidden="true"></span>
					<span class="deco-bolt b2" aria-hidden="true"></span>
					<div class="bp-robot-frame">
						<div class="bp-figure bp-figure-c">
							<RobotFigure
								markPart={cWrong ?? cRight}
								markKind={cFeedback === 'wrong'
									? 'wrong'
									: cFeedback === 'correct'
										? 'correct'
										: null}
								reactPart={cReact}
								interactive={cFeedback === null}
								onpart={cTap}
							/>
							{#if cFeedback === 'correct' && cRight}{@render burst(cRight)}{/if}
						</div>
					</div>
				</div>
				<p
					class="feedback"
					class:good={cFeedback === 'correct'}
					class:retry={cFeedback === 'wrong'}
					data-feedback={cFeedback ?? ''}
				>
					{#if cFeedback === 'correct'}{m.correctTap()}{:else if cFeedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="bp-pips pips-c" aria-hidden="true">
					{#each cPips as done, index (index)}
						<span class="bp-pip" class:full={done}></span>
					{/each}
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
					<dt>Ask</dt>
					<dd data-state="ask">{statePanel.ask}</dd>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>
</div>

{#if bGhost}
	<div class="bp-ghost-plaster" style={`left:${bGhost.x}px; top:${bGhost.y}px;`} aria-hidden="true">
		<i>★</i>
	</div>
{/if}

{#if dev}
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
	onpointermove={bPointerMove}
	onpointerup={bPointerUp}
	onpointercancel={bPointerCancel}
	onkeydown={onSwitcherKey}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #f4f9ee);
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
		padding: 1.15rem 1.2rem 1.05rem;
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
		margin: 0.25rem 0 0.25rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.8rem;
		max-width: 33rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.88rem;
		line-height: 1.4;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.55rem 0 0.15rem;
		text-align: center;
		font-size: 1.35rem;
		color: transparent;
	}

	.feedback.good {
		color: #3f8f42;
	}

	.feedback.retry {
		color: #d9534f;
	}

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

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1.3rem 0.5rem 1rem;
	}

	.proto-done-mark {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		margin: 0 auto 0.5rem;
		border-radius: 999px;
		background: #e5f6e3;
		color: #3f8f42;
		font-size: 1.6rem;
		font-weight: 800;
		border: 2px solid #8bd08d;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
	}

	/* shared stage + figure ------------------------------------------------ */
	.bp-stage {
		position: relative;
		padding: 1.2rem 1rem 1rem;
		border-radius: 1.35rem;
		border: 1px solid #e0cdb0;
		overflow: hidden;
		box-sizing: border-box;
	}

	.bp-figure {
		position: relative;
		width: min(19rem, 100%);
		aspect-ratio: 300 / 430;
		margin: 0 auto;
		z-index: 2;
	}

	.bp-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 6;
		pointer-events: none;
	}

	.bp-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: bp-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bp-spark:nth-child(even) {
		background: #f08a4b;
		box-shadow: 0 0 0 2px #ffe1c7;
	}

	.bp-spark:nth-child(3n) {
		background: #67b96a;
		box-shadow: 0 0 0 2px #dff3dd;
	}

	@keyframes bp-spark {
		0% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.5);
		}
		70% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) rotate(var(--rot))
				scale(1.1);
		}
	}

	/* pips ---------------------------------------------------------------- */
	.bp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.3rem;
	}

	.bp-pip {
		position: relative;
		display: grid;
		place-items: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease;
	}

	/* A: poster check stamps */
	.pips-a .bp-pip {
		width: 1.55rem;
		height: 1.75rem;
		border-radius: 0.55rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-a .bp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: rotate(-3deg) scale(1.04);
	}

	.pips-a .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.95rem;
		font-weight: 900;
	}

	/* B: little plasters */
	.pips-b {
		padding: 0.28rem 0.5rem;
		width: fit-content;
		margin: 0.3rem auto 0;
		border-radius: 999px;
		background: #fffaf0;
		border: 1.5px dashed #e2c69b;
	}

	.pips-b .bp-pip {
		width: 2.2rem;
		height: 1.2rem;
		border-radius: 999px;
		border: 1.5px dashed #dab48a;
		background: #fff5e8;
	}

	.pips-b .bp-pip.full {
		background: #f7c59f;
		border: 1.5px solid #d9925a;
		transform: rotate(-4deg);
	}

	.pips-b .bp-pip.full::before {
		content: '★';
		color: #fffdf7;
		background: #f5a623;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-size: 0.48rem;
		line-height: 1;
	}

	/* C: robot power cells */
	.pips-c {
		gap: 0.55rem;
	}

	.pips-c .bp-pip {
		width: 1.15rem;
		height: 1.5rem;
		border-radius: 0.28rem;
		border: 2px solid #48647e;
		background: #e6f4ff;
	}

	.pips-c .bp-pip::before {
		content: '';
		width: 0.28rem;
		height: 0.28rem;
		border-radius: 50%;
		background: #9db8cf;
	}

	.pips-c .bp-pip.full {
		border-color: #22b8d4;
		background: #67e8f9;
		box-shadow: 0 0 0 0.22rem rgba(103, 232, 249, 0.32);
	}

	.pips-c .bp-pip.full::before {
		background: #ffffff;
		box-shadow: 0 0 0.3rem #fff;
	}

	/* ── A — Check-up poster ─────────────────────────────────────────────── */
	.bp-poster {
		background:
			radial-gradient(circle at 15% 12%, #fff7df 0%, transparent 42%),
			linear-gradient(180deg, #d8efe6 0%, #e9f6ee 55%, #f5ecda 100%);
		border-color: #bfdccf;
	}

	.bp-poster::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.6rem;
		background: repeating-linear-gradient(90deg, #e2c69b 0 1.1rem, #f3e2c4 1.1rem 2.2rem);
		opacity: 0.7;
		pointer-events: none;
	}

	.deco-cross {
		position: absolute;
		left: 1.3rem;
		top: 1.1rem;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 0.8rem;
		background: #fffdf7;
		border: 2px solid #bfdccf;
		box-shadow: 0 0.22rem 0 rgba(70, 110, 90, 0.16);
		z-index: 0;
	}

	.deco-cross::before,
	.deco-cross::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		background: #4f9f8a;
		border-radius: 999px;
		transform: translate(-50%, -50%);
	}

	.deco-cross::before {
		width: 0.55rem;
		height: 1.35rem;
	}

	.deco-cross::after {
		width: 1.35rem;
		height: 0.55rem;
	}

	.deco-chart {
		position: absolute;
		right: 1.3rem;
		top: 0.9rem;
		bottom: 2rem;
		width: 1.35rem;
		border-radius: 0.5rem;
		background: #fffdf7;
		border: 2px solid #cfe4d7;
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		align-items: flex-start;
		padding: 0.3rem 0;
		z-index: 0;
	}

	.deco-chart i {
		display: block;
		width: 100%;
		height: 2px;
		background: #e0ac3e;
		opacity: 0.7;
	}

	.deco-chart i:nth-child(even) {
		width: 55%;
	}

	.deco-shelf {
		position: absolute;
		left: 1.1rem;
		bottom: 2.1rem;
		width: 5rem;
		height: 2.2rem;
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		border-bottom: 0.28rem solid #c79c6a;
		padding: 0 0.3rem;
		z-index: 0;
	}

	.deco-shelf i {
		display: block;
		border-radius: 0.25rem 0.25rem 0 0;
	}

	.deco-shelf i:nth-child(1) {
		width: 1.1rem;
		height: 1.5rem;
		background: #f4a3a3;
	}

	.deco-shelf i:nth-child(2) {
		width: 1.4rem;
		height: 1.1rem;
		background: #8ec9ec;
	}

	.deco-shelf i:nth-child(3) {
		width: 0.9rem;
		height: 1.7rem;
		background: #ffd66e;
	}

	.bp-poster-frame {
		position: relative;
		z-index: 1;
		width: min(24rem, 92%);
		margin: 0 auto;
		padding: 1rem 1rem 0.85rem;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 2px dashed #e7cfa9;
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 250, 240, 0.8),
			0 0.5rem 1.1rem rgba(90, 80, 50, 0.16);
	}

	.bp-poster-frame::before {
		content: '';
		position: absolute;
		inset: 0.45rem;
		border-radius: 0.75rem;
		border: 2px solid #f3e2c4;
		pointer-events: none;
	}

	.bp-tape {
		position: absolute;
		top: -0.55rem;
		width: 3.2rem;
		height: 1.15rem;
		border-radius: 0.2rem;
		background: rgba(245, 197, 138, 0.78);
		box-shadow: 0 1px 2px rgba(90, 60, 30, 0.14);
		z-index: 3;
	}

	.bp-tape.t1 {
		left: 1.2rem;
		transform: rotate(-5deg);
	}

	.bp-tape.t2 {
		right: 1.2rem;
		transform: rotate(4deg);
	}

	/* ── B — Plaster doctor ──────────────────────────────────────────────── */
	.bp-desk {
		background:
			radial-gradient(circle at 82% 12%, #fff7e2 0%, transparent 46%),
			linear-gradient(180deg, #f9ecd4 0%, #f2ddbc 55%, #e6c99e 100%);
		border-color: #e0c59c;
	}

	.deco-aid {
		position: absolute;
		left: 1.2rem;
		top: 1.1rem;
		width: 2.2rem;
		height: 2.2rem;
		border-radius: 0.7rem;
		background: #fffdf7;
		border: 2px solid #e9c9a6;
		z-index: 0;
	}

	.deco-aid::before,
	.deco-aid::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		background: #e4574f;
		border-radius: 999px;
		transform: translate(-50%, -50%);
	}

	.deco-aid::before {
		width: 0.45rem;
		height: 1.15rem;
	}

	.deco-aid::after {
		width: 1.15rem;
		height: 0.45rem;
	}

	.deco-bottles {
		position: absolute;
		right: 1.2rem;
		top: 1.2rem;
		display: flex;
		gap: 0.3rem;
		align-items: flex-end;
		z-index: 0;
	}

	.deco-bottles i {
		display: block;
		width: 1rem;
		height: 1.5rem;
		border-radius: 0.35rem 0.35rem 0.45rem 0.45rem;
		background: #9fd7d0;
		border-top: 0.3rem solid #ffd66e;
	}

	.deco-bottles i:nth-child(2) {
		height: 1.15rem;
		background: #f8c7b8;
		border-top-color: #e4574f;
	}

	.bp-b-layout {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 1.1rem;
		flex-wrap: wrap;
	}

	.bp-figure-b {
		width: min(17.5rem, 88%);
	}

	.bp-tray {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		padding: 0.8rem 0.7rem 0.65rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(120, 80, 35, 0.12);
	}

	.bp-tray-label {
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #9a6a34;
	}

	.bp-tray-hint {
		max-width: 8rem;
		text-align: center;
		font-size: 0.72rem;
		color: var(--ink-soft);
		line-height: 1.25;
	}

	.bp-plaster-chip {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.6rem;
		height: 3rem;
		padding: 0;
		border: 3px solid #d9925a;
		border-radius: 999px;
		background:
			radial-gradient(circle at 22% 50%, rgba(255, 255, 255, 0.45) 0 0.22rem, transparent 0.26rem) 0
				0 / 0.9rem 0.55rem,
			linear-gradient(180deg, #fbe0c4, #f2be91);
		box-shadow:
			0 0.28rem 0 rgba(150, 95, 45, 0.28),
			0 0.4rem 0.7rem rgba(90, 55, 20, 0.16);
		cursor: grab;
		touch-action: none;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			box-shadow 140ms ease;
	}

	.bp-plaster-chip:hover {
		transform: translateY(-2px) rotate(-2deg);
	}

	.bp-plaster-chip.shake {
		border-color: #e4574f;
		background: #ffe0dc;
		animation: bp-shake 420ms ease;
	}

	.bp-plaster-chip.used {
		opacity: 0.35;
	}

	.bp-plaster-star {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #d18a12;
		color: #fffdf7;
		font-size: 1.05rem;
		font-style: normal;
		line-height: 1;
		pointer-events: none;
	}

	.bp-stuck {
		position: absolute;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 1.65rem;
		border-radius: 999px;
		border: 2px solid #d9925a;
		background: linear-gradient(180deg, #fbe0c4, #f2be91);
		box-shadow:
			0 0.2rem 0 rgba(120, 70, 30, 0.25),
			0 0.25rem 0.5rem rgba(90, 55, 20, 0.2);
		transform: translate(-50%, -50%) rotate(var(--rot));
		animation: bp-stick 320ms ease;
		pointer-events: none;
	}

	.bp-stuck i {
		display: grid;
		place-items: center;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #f5a623;
		color: #fffdf7;
		font-size: 0.6rem;
		font-style: normal;
		line-height: 1;
	}

	@keyframes bp-stick {
		0% {
			transform: translate(-50%, -50%) rotate(var(--rot)) scale(1.5);
			opacity: 0.4;
		}
		100% {
			transform: translate(-50%, -50%) rotate(var(--rot)) scale(1);
			opacity: 1;
		}
	}

	.bp-ghost-plaster {
		position: fixed;
		z-index: 80;
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 1.9rem;
		border-radius: 999px;
		border: 2px solid #d9925a;
		background: linear-gradient(180deg, #fbe0c4, #f2be91);
		box-shadow: 0 0.6rem 1.1rem rgba(50, 30, 10, 0.3);
		transform: translate(-50%, -50%) rotate(-7deg) scale(1.08);
		pointer-events: none;
	}

	.bp-ghost-plaster i {
		display: grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: #f5a623;
		color: #fffdf7;
		font-size: 0.68rem;
		font-style: normal;
		line-height: 1;
	}

	/* ── C — Robo-Pal wake-up ────────────────────────────────────────────── */
	.bp-workshop {
		background:
			radial-gradient(circle at 50% 24%, #fff4d6 0%, transparent 50%),
			linear-gradient(180deg, #cfe7f8 0%, #e8f4fb 48%, #f3e3c4 48%, #e9d1a9 100%);
		border-color: #b9d2e4;
	}

	.deco-lights {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.35rem;
		height: 1.1rem;
		background:
			radial-gradient(circle, #ffe08a 0 0.26rem, transparent 0.32rem) 0 0 / 1.5rem 100% repeat-x,
			linear-gradient(180deg, rgba(90, 130, 160, 0.35) 0 2px, transparent 2px);
		background-position:
			0.6rem 0.35rem,
			0 0;
		opacity: 0.9;
		pointer-events: none;
	}

	.deco-gear {
		position: absolute;
		border-radius: 50%;
		border: 0.42rem dashed #9fc3dd;
		background: radial-gradient(circle, #e7f3fb 0 34%, #c4dff2 35% 58%, #e7f3fb 59%);
		opacity: 0.8;
		pointer-events: none;
		animation: bp-gear-spin 18s linear infinite;
	}

	.deco-gear.g1 {
		left: 1.3rem;
		top: 2rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.deco-gear.g2 {
		right: 1.4rem;
		top: 2.5rem;
		width: 3.2rem;
		height: 3.2rem;
		animation-direction: reverse;
		animation-duration: 14s;
	}

	.deco-bolt {
		position: absolute;
		width: 1.1rem;
		height: 1.1rem;
		border-radius: 0.3rem;
		border: 2px solid #a9c5da;
		background: #e7f3fb;
		transform: rotate(18deg);
		pointer-events: none;
	}

	.deco-bolt.b1 {
		left: 2rem;
		bottom: 2.4rem;
	}

	.deco-bolt.b2 {
		right: 2.2rem;
		bottom: 3.4rem;
		width: 0.85rem;
		height: 0.85rem;
	}

	@keyframes bp-gear-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.bp-robot-frame {
		position: relative;
		z-index: 2;
		width: min(25rem, 94%);
		margin: 0 auto;
		padding: 0.9rem 0.9rem 0.5rem;
		border-radius: 1.1rem;
		border: 2px dashed #a9c5da;
		background: rgba(255, 253, 247, 0.72);
		box-shadow: 0 0.45rem 1rem rgba(60, 90, 120, 0.14);
	}

	.bp-figure-c {
		width: min(19rem, 100%);
	}

	.bp-robot-frame::after {
		content: '';
		display: block;
		width: 58%;
		height: 0.55rem;
		margin: 0.15rem auto 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #c49a6c, #e0bc8f, #c49a6c);
		opacity: 0.65;
	}

	@keyframes bp-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2.5deg);
		}
		40% {
			transform: translateX(5px) rotate(2.5deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	/* floating prototype switcher (dev only) ------------------------------ */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: calc(0.9rem + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 100;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.85rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		display: grid;
		place-items: center;
		width: 2.15rem;
		height: 2.15rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.1rem;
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
		min-width: 10.5rem;
		text-align: center;
		line-height: 1.2;
	}

	/* responsive ---------------------------------------------------------- */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-tabs {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-banner {
			padding: 0.95rem 1rem;
		}
		.proto-banner h1 {
			font-size: 1.4rem;
		}
		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}
		.proto-title {
			font-size: 1.55rem;
		}
		.proto-switcher {
			font-size: 0.76rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 8.6rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.bp-stage {
			padding: 0.9rem 0.55rem 0.8rem;
		}
		.bp-figure {
			width: min(16rem, 100%);
		}
		.bp-poster-frame {
			padding: 0.7rem 0.6rem 0.6rem;
		}
		.deco-chart,
		.deco-shelf,
		.deco-bottles,
		.deco-gear,
		.deco-bolt,
		.deco-aid {
			display: none;
		}
		.bp-b-layout {
			flex-direction: column;
			gap: 0.55rem;
		}
		.bp-figure-b {
			width: min(15.5rem, 100%);
		}
		.bp-tray {
			flex-direction: row;
			gap: 0.55rem;
			padding: 0.4rem 0.7rem;
		}
		.bp-tray-label {
			font-size: 0.7rem;
		}
		.bp-tray-hint {
			display: none;
		}
		.bp-plaster-chip {
			width: 4.6rem;
			height: 2.5rem;
		}
		.bp-robot-frame {
			padding: 0.7rem 0.5rem 0.45rem;
		}
		.bp-figure-c {
			width: min(16rem, 100%);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.bp-plaster-chip,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.bp-stuck,
		.bp-plaster-chip.shake,
		.deco-gear,
		.bp-burst {
			animation: none;
		}
		.bp-burst {
			display: none;
		}
	}
</style>
