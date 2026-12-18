<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Five senses redesign, round 1 (mechanics).
	 * Three genuinely different mechanics for "See a cue. Tap which sense.":
	 *   A Sense Squad   — drag the cue card into the matching sense buddy (or tap a buddy).
	 *   B Sense-o-meter — tap a sense on the round dial; the brass pointer swings to it.
	 *   C Bubble Pop    — pop the sense bubble that matches the floating cue bubble.
	 * All three run the same four demo boards mirroring the real 2 → 3 → 4 → 5 sense
	 * ladder (drum → hear, flower → smell, cookie → taste, ice → touch). Temporary
	 * legacy FiveSensesArt cue art + inline sense icons; realistic 3D film `senses.*`
	 * stickers are generated for the iteration round. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SenseCue, SenseId } from '#lib/five-senses.js';
	import {
		ALL_CUES,
		DEMO_BOARDS,
		PROTOTYPE_MECHANICS,
		SENSE_META,
		TOTAL_DEMO_BOARDS,
		cueArtKey,
		dialAngles,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/five-senses-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import FiveSensesArt from '#lib/components/FiveSensesArt.svelte';
	import SenseIcon from './SenseIcon.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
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
	const backHref = $derived(localizeHref('/play/five-senses', { locale }));

	function senseLabel(sense: SenseId): string {
		if (sense === 'see') return m.senses_see();
		if (sense === 'hear') return m.senses_hear();
		if (sense === 'smell') return m.senses_smell();
		if (sense === 'taste') return m.senses_taste();
		return m.senses_touch();
	}

	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const aTimers = makeTimers();
	const bTimers = makeTimers();
	const cTimers = makeTimers();

	// ── A — Sense Squad (drag/tap sort into sense buddies) ──────────────────
	interface SqGhost {
		x: number;
		y: number;
	}
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<SenseId | null>(null);
	let aRight = $state<SenseId | null>(null);
	let aMisses = $state(0);
	let aCollected = $state<Record<SenseId, SenseCue[]>>({
		see: [],
		hear: [],
		smell: [],
		taste: [],
		touch: []
	});
	let aDragActive = $state(false);
	let aHover = $state<SenseId | null>(null);
	let aGhost = $state<SqGhost | null>(null);
	let aPointerId = -1;
	let aStartX = 0;
	let aStartY = 0;
	let aMoved = false;
	const aCurrent = $derived(aDone ? null : (DEMO_BOARDS[aBoard] ?? null));

	function aResetDrag(): void {
		aPointerId = -1;
		aMoved = false;
		aDragActive = false;
		aHover = null;
		aGhost = null;
	}
	function aStart(): void {
		aTimers.clear();
		aBoard = 0;
		aPips = [false, false, false, false];
		aDone = false;
		aFeedback = null;
		aWrong = null;
		aRight = null;
		aMisses = 0;
		aCollected = { see: [], hear: [], smell: [], taste: [], touch: [] };
		aResetDrag();
	}
	function aResolve(sense: SenseId): void {
		if (aDone || aFeedback !== null || !aCurrent) return;
		if (sense === aCurrent.answer) {
			aWrong = null;
			aRight = sense;
			aFeedback = 'correct';
			aCollected = { ...aCollected, [sense]: [...aCollected[sense], aCurrent.cue] };
			const snapshot = aCurrent;
			aTimers.later(1040, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				if (!snapshot) return;
				if (aBoard + 1 >= DEMO_BOARDS.length) aDone = true;
				else aBoard += 1;
			});
		} else {
			aRight = null;
			aWrong = sense;
			aFeedback = 'wrong';
			aMisses += 1;
			aTimers.later(900, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}
	function aCueDown(event: PointerEvent): void {
		if (iteration !== 'A' || aDone || aFeedback !== null || !aCurrent) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		aPointerId = event.pointerId;
		aStartX = event.clientX;
		aStartY = event.clientY;
		aMoved = false;
		aDragActive = false;
		aHover = null;
		aGhost = null;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function aPointerMove(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		if (!aMoved) {
			if (Math.hypot(event.clientX - aStartX, event.clientY - aStartY) < 8) return;
			aMoved = true;
			aDragActive = true;
		}
		aGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const seat = under?.closest?.('.sq-seat') as HTMLElement | null;
		aHover = seat ? (seat.getAttribute('data-sense') as SenseId) : null;
	}
	function aPointerUp(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		const moved = aMoved;
		const over = aHover;
		aResetDrag();
		if (moved && over) aResolve(over);
	}
	function aPointerCancel(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1) return;
		if (event.pointerId !== aPointerId) return;
		aResetDrag();
	}

	// ── B — Sense-o-meter (round dial + swinging pointer) ───────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<SenseId | null>(null);
	let bRight = $state<SenseId | null>(null);
	let bMisses = $state(0);
	let bPointer = $state<number | null>(null);
	const bCurrent = $derived(bDone ? null : (DEMO_BOARDS[bBoard] ?? null));
	const bNeedleDeg = $derived(
		bPointer !== null && bCurrent ? (dialAngles(bCurrent.senses.length)[bPointer] ?? 0) : 0
	);

	function bStart(): void {
		bTimers.clear();
		bBoard = 0;
		bPips = [false, false, false, false];
		bDone = false;
		bFeedback = null;
		bWrong = null;
		bRight = null;
		bMisses = 0;
		bPointer = null;
	}
	function bTap(sense: SenseId, index: number): void {
		if (bDone || bFeedback !== null || !bCurrent) return;
		bPointer = index;
		if (sense === bCurrent.answer) {
			bWrong = null;
			bRight = sense;
			bFeedback = 'correct';
			bTimers.later(1040, () => {
				bPips = bPips.map((done, i) => (i === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				bPointer = null;
				if (bBoard + 1 >= DEMO_BOARDS.length) bDone = true;
				else bBoard += 1;
			});
		} else {
			bRight = null;
			bWrong = sense;
			bFeedback = 'wrong';
			bMisses += 1;
			bTimers.later(900, () => {
				bFeedback = null;
				bWrong = null;
				bPointer = null;
			});
		}
	}

	// ── C — Bubble Pop (pop the matching sense bubble) ──────────────────────
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<SenseId | null>(null);
	let cRight = $state<SenseId | null>(null);
	let cMisses = $state(0);
	const cCurrent = $derived(cDone ? null : (DEMO_BOARDS[cBoard] ?? null));

	function cStart(): void {
		cTimers.clear();
		cBoard = 0;
		cPips = [false, false, false, false];
		cDone = false;
		cFeedback = null;
		cWrong = null;
		cRight = null;
		cMisses = 0;
	}
	function cTap(sense: SenseId): void {
		if (cDone || cFeedback !== null || !cCurrent) return;
		if (sense === cCurrent.answer) {
			cWrong = null;
			cRight = sense;
			cFeedback = 'correct';
			cTimers.later(1040, () => {
				cPips = cPips.map((done, i) => (i === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				if (cBoard + 1 >= DEMO_BOARDS.length) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
			cWrong = sense;
			cFeedback = 'wrong';
			cMisses += 1;
			cTimers.later(900, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') aStart();
			else if (key === 'B') bStart();
			else cStart();
		}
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
		if (!SHOW_SWITCHER) return;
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

	function resetActive(): void {
		if (iteration === 'A') aStart();
		else if (iteration === 'B') bStart();
		else cStart();
	}

	onDestroy(() => {
		aTimers.clear();
		bTimers.clear();
		cTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			let choice = aRight ? senseLabel(aRight) : aWrong ? senseLabel(aWrong) : '—';
			let result: string = aDone ? 'done' : (aFeedback ?? 'idle');
			if (!aDone && aDragActive) {
				result = 'dragging';
				choice = aHover ? `drag → ${senseLabel(aHover)}` : '—';
			}
			return {
				board: aDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${aBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				cue: aDone || !aCurrent ? '—' : aCurrent.cue,
				choice,
				result,
				misses: aMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: bDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				cue: bDone || !bCurrent ? '—' : bCurrent.cue,
				choice: bRight ? senseLabel(bRight) : bWrong ? senseLabel(bWrong) : '—',
				result: bDone ? 'done' : (bFeedback ?? 'idle'),
				misses: bMisses
			};
		}
		return {
			board: cDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			cue: cDone || !cCurrent ? '—' : cCurrent.cue,
			choice: cRight ? senseLabel(cRight) : cWrong ? senseLabel(cWrong) : '—',
			result: cDone ? 'done' : (cFeedback ?? 'idle'),
			misses: cMisses
		};
	});
</script>

{#snippet burstAt(x: number, y: number)}
	<span class="bp-burst" style={`left:${x}%; top:${y}%;`} aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="bp-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

<svelte:head>
	<title>Lumi — Five senses redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.senses_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Five senses — 3 mechanics</h1>
		<p>
			Learning goal: <strong>See a cue. Tap which sense.</strong> Three genuinely different ways to
			match a picture cue to the sense that notices it, all over the same four demo boards that
			mirror the level ladder — Board 1 Level 1 / 2 senses / drum → hear, Board 2 Level 3 / 3 senses
			/ flower → smell, Board 3 Level 5 / 4 senses / cookie → taste, Board 4 Level 10 / 5 senses /
			ice → touch — with the localized prompt (<code>senses_prompt</code>, e.g. “Which sense?”) and
			the five sense labels (<code>senses_see|hear|smell|taste|touch</code>).
			<strong>A Sense Squad</strong>
			lets the child drag the cue card from a wooden easel into one of 2–5 sense buddies (or simply tap
			a buddy); the right buddy cheers and keeps the cue in its tray, a wrong buddy wobbles coral.
			<strong>B Sense-o-meter</strong>
			is a round toy dial with 2–5 sense buttons around the rim and a brass pointer in the middle: tap
			a sense and the pointer swings to it; green + sparks on the right one, coral shake + pointer swing
			back on a wrong one. <strong>C Bubble Pop</strong> floats the cue inside a big bubble above
			2–5 bobbing sense bubbles; tap a bubble to pop it — the right one bursts with a ring and
			stars, a wrong one wobbles coral. Wrong choices always show coral + <code>Try again!</code>
			with a 900 ms lock (no fail state, misses counted); right choices fill a pip and advance after a
			short hold; done screens have Confetti + Play again. Existing legacy
			<code>FiveSensesArt</code>
			SVG cues and temporary inline sense icons are used here; realistic 3D film
			<code>senses.*</code> stickers (rainbow, book, drum, bell, flower, cookie, ice, soft) are generated
			for the iteration round once a mechanic is picked. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Five senses mechanics">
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
					<p class="proto-kicker">Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}</p>
					<h2 class="proto-title">{m.senses_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="sq-stage" data-feedback={aFeedback ?? ''}>
						<span class="sq-wallpaper" aria-hidden="true"></span>
						<span class="sq-bunting" aria-hidden="true">
							{#each [0, 1, 2, 3, 4, 5] as flag (flag)}<i></i>{/each}
						</span>
						<span class="sq-floor" aria-hidden="true"></span>
						<div class="sq-easel">
							<div
								class="sq-cue-card"
								class:lifted={aDragActive}
								class:gone={aFeedback === 'correct' && aRight !== null}
								role="img"
								aria-label={aCurrent.cue}
								onpointerdown={aCueDown}
							>
								<FiveSensesArt cue={aCurrent.cue} />
								<span class="sq-cue-q" aria-hidden="true">?</span>
							</div>
							<span class="sq-easel-shelf" aria-hidden="true"></span>
							<span class="sq-easel-leg l" aria-hidden="true"></span>
							<span class="sq-easel-leg r" aria-hidden="true"></span>
						</div>
						<div class="sq-squad cols-{aCurrent.senses.length}">
							{#each aCurrent.senses as sense, index (sense)}
								<div class="sq-seat-wrap">
									<button
										class="sq-seat"
										class:hot={aDragActive && aHover === sense}
										class:good={aFeedback === 'correct' && aRight === sense}
										class:wrong={aFeedback === 'wrong' && aWrong === sense}
										data-sense={sense}
										type="button"
										disabled={aFeedback === 'correct'}
										aria-label={senseLabel(sense)}
										onclick={() => aResolve(sense)}
									>
										<span
											class="sq-buddy"
											style={`--sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
										>
											<SenseIcon {sense} />
											{#if aFeedback === 'correct' && aRight === sense}
												{@render burstAt(50, 50)}
											{/if}
										</span>
										<span class="sq-seat-label">{senseLabel(sense)}</span>
									</button>
									<div class="sq-tray" aria-hidden="true">
										<span class="sq-tray-bowl"></span>
										{#each aCollected[sense] as collectedCue, hi (hi)}
											<span class="sq-mini"><FiveSensesArt cue={collectedCue} /></span>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={aFeedback === 'correct'}
						class:retry={aFeedback === 'wrong'}
						data-feedback={aFeedback ?? ''}
						aria-live="polite"
					>
						{#if aFeedback === 'correct'}{m.correctTap()}{:else if aFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="bp-pips pips-A" aria-hidden="true">
						{#each aPips as full, index (index)}
							<span class="bp-pip" class:full></span>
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
					<p class="proto-kicker">Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}</p>
					<h2 class="proto-title">{m.senses_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div
						class="sm-stage"
						style={`--needle:${bNeedleDeg}deg;`}
						data-feedback={bFeedback ?? ''}
					>
						<span class="sm-gear g1" aria-hidden="true"></span>
						<span class="sm-gear g2" aria-hidden="true"></span>
						<span class="sm-bolt tl" aria-hidden="true"></span>
						<span class="sm-bolt tr" aria-hidden="true"></span>
						<span class="sm-bolt bl" aria-hidden="true"></span>
						<span class="sm-bolt br" aria-hidden="true"></span>
						<div class="sm-viewer">
							<span class="sm-cue"><FiveSensesArt cue={bCurrent.cue} /></span>
							<span class="sm-cue-q" aria-hidden="true">?</span>
						</div>
						<div class="sm-dial">
							<span class="sm-ring r1" aria-hidden="true"></span>
							<span class="sm-ring r2" aria-hidden="true"></span>
							<span
								class="sm-needle"
								class:green={bFeedback === 'correct'}
								class:coral={bFeedback === 'wrong'}
								aria-hidden="true"
							></span>
							<span class="sm-hub" aria-hidden="true"></span>
							{#each bCurrent.senses as sense, index (sense)}
								{@const ang = dialAngles(bCurrent.senses.length)[index]}
								{@const rad = (ang * Math.PI) / 180}
								{@const x = 50 + Math.sin(rad) * 33}
								{@const y = 50 - Math.cos(rad) * 33}
								<button
									class="sm-btn"
									class:good={bFeedback === 'correct' && bRight === sense}
									class:wrong={bFeedback === 'wrong' && bWrong === sense}
									data-sense={sense}
									style={`left:${x.toFixed(2)}%; top:${y.toFixed(2)}%; --sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
									type="button"
									disabled={bFeedback !== null}
									aria-label={senseLabel(sense)}
									onclick={() => bTap(sense, index)}
								>
									<span class="sm-orb">
										<SenseIcon {sense} />
										{#if bFeedback === 'correct' && bRight === sense}
											{@render burstAt(50, 50)}
										{/if}
									</span>
									<span class="sm-word">{senseLabel(sense)}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={bFeedback === 'correct'}
						class:retry={bFeedback === 'wrong'}
						data-feedback={bFeedback ?? ''}
						aria-live="polite"
					>
						{#if bFeedback === 'correct'}{m.correctTap()}{:else if bFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="bp-pips pips-B" aria-hidden="true">
						{#each bPips as full, index (index)}
							<span class="bp-pip" class:full></span>
						{/each}
					</div>
				{/if}
			{:else}
				{#if cDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<button class="btn" type="button" onclick={cStart}>Play again</button>
					</div>
				{:else if cCurrent}
					<p class="proto-kicker">Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}</p>
					<h2 class="proto-title">{m.senses_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<div class="bb-stage" data-feedback={cFeedback ?? ''}>
						<span class="bb-mini m1" aria-hidden="true"></span>
						<span class="bb-mini m2" aria-hidden="true"></span>
						<span class="bb-mini m3" aria-hidden="true"></span>
						<span class="bb-mini m4" aria-hidden="true"></span>
						<span class="bb-mini m5" aria-hidden="true"></span>
						<span class="bb-mini m6" aria-hidden="true"></span>
						<div class="bb-cue-zone">
							<span
								class="bb-cue-bubble"
								class:good={cFeedback === 'correct'}
								class:wrong={cFeedback === 'wrong'}
							>
								<span class="bb-cue-art"><FiveSensesArt cue={cCurrent.cue} /></span>
								<span class="bb-cue-q" aria-hidden="true">?</span>
								<i class="bb-cue-shine" aria-hidden="true"></i>
							</span>
						</div>
						<div class="bb-bubbles cols-{cCurrent.senses.length}">
							{#each cCurrent.senses as sense, index (sense)}
								<button
									class="bb-bubble"
									class:good={cFeedback === 'correct' && cRight === sense}
									class:wrong={cFeedback === 'wrong' && cWrong === sense}
									data-sense={sense}
									type="button"
									disabled={cFeedback !== null}
									aria-label={senseLabel(sense)}
									style={`--d:${index * 200}ms; --sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
									onclick={() => cTap(sense)}
								>
									<span class="bb-orb">
										<SenseIcon {sense} />
										<i class="bb-shine" aria-hidden="true"></i>
										{#if cFeedback === 'correct' && cRight === sense}
											<span class="bb-ring" aria-hidden="true"></span>
											{@render burstAt(50, 50)}
										{/if}
									</span>
									<span class="bb-word">{senseLabel(sense)}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback"
						class:good={cFeedback === 'correct'}
						class:retry={cFeedback === 'wrong'}
						data-feedback={cFeedback ?? ''}
						aria-live="polite"
					>
						{#if cFeedback === 'correct'}{m.correctTap()}{:else if cFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
					<div class="bp-pips pips-C" aria-hidden="true">
						{#each cPips as full, index (index)}
							<span class="bp-pip" class:full></span>
						{/each}
					</div>
				{/if}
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
					<dt>Cue</dt>
					<dd data-state="cue">{statePanel.cue}</dd>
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

	<section class="proto-tray" aria-label="Cues in Five senses">
		<h2>
			Cues in this game
			<small>
				8 legacy <code>senses.*</code> SVG placeholders — realistic 3D film stickers are generated for
				the iteration round
			</small>
		</h2>
		<div class="cue-grid">
			{#each ALL_CUES as cue (cue)}
				<figure class="cue-item" data-cue={cue}>
					<span class="cue-art"><FiveSensesArt {cue} /></span>
					<figcaption><code>{cueArtKey(cue)}</code><small>legacy now</small></figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if aGhost && aDragActive && iteration === 'A' && aCurrent}
	<span class="sq-ghost" style={`left:${aGhost.x}px; top:${aGhost.y}px;`} aria-hidden="true">
		<FiveSensesArt cue={aCurrent.cue} />
	</span>
{/if}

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
	onpointermove={aPointerMove}
	onpointerup={aPointerUp}
	onpointercancel={aPointerCancel}
	onkeydown={onSwitcherKey}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.6rem;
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
		overflow-wrap: anywhere;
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
		margin: 0.25rem 0 0.2rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.75rem;
		max-width: 34rem;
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

	/* ── Cue tray ─────────────────────────────────────────────────────────── */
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
		grid-template-columns: repeat(8, minmax(0, 1fr));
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
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
	}

	.cue-art :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.cue-art :global(.senses-art svg) {
		width: 100%;
		height: 100%;
	}

	.cue-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		line-height: 1.15;
		text-align: center;
	}

	.cue-item figcaption code {
		font-size: 0.64rem;
		background: transparent;
		padding: 0;
		color: #5a3b24;
		overflow-wrap: anywhere;
	}

	.cue-item figcaption small {
		font-size: 0.58rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a7a66;
	}

	/* ── shared sparks + pips ─────────────────────────────────────────────── */
	.bp-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 8;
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

	.bp-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin-top: 0.3rem;
	}

	.bp-pip {
		display: grid;
		place-items: center;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.pips-A .bp-pip {
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-A .bp-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		transform: rotate(-3deg) scale(1.05);
	}

	.pips-A .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-B .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #c9a26b;
		background: #fff8e6;
	}

	.pips-B .bp-pip.full {
		background: radial-gradient(circle at 40% 35%, #fff2b8, #ffbf4d);
		border: 2px solid #d99a2b;
		box-shadow: 0 0 0.7rem rgba(255, 190, 70, 0.8);
		transform: scale(1.05);
	}

	.pips-B .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-C .bp-pip {
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		border: 2px dashed #9ccfdb;
		background: #f4fbfd;
	}

	.pips-C .bp-pip.full {
		background:
			radial-gradient(circle at 32% 26%, #ffffff 0 14%, transparent 30%),
			radial-gradient(circle at 50% 50%, #d9f4fb, #a9dff0);
		border: 2px solid #5eaec9;
		box-shadow: 0 0.14rem 0 rgba(40, 100, 125, 0.25);
		transform: scale(1.06);
	}

	.pips-C .bp-pip.full::before {
		content: '✓';
		color: #2c6b80;
		font-size: 0.9rem;
		font-weight: 900;
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   A — Sense Squad
	   ═══════════════════════════════════════════════════════════════════════ */
	.sq-stage {
		position: relative;
		min-height: 29rem;
		padding: 1.4rem 1rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #d9b280;
		background: linear-gradient(180deg, #fff4e0 0%, #ffe9c8 58%, #e8c48c 58%, #dcb277 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.sq-wallpaper {
		position: absolute;
		inset: 0 0 42% 0;
		background:
			radial-gradient(circle at 14% 26%, rgba(255, 255, 255, 0.55) 0 0.35rem, transparent 0.4rem),
			radial-gradient(circle at 62% 64%, rgba(255, 255, 255, 0.45) 0 0.3rem, transparent 0.36rem),
			repeating-linear-gradient(
				90deg,
				rgba(217, 178, 128, 0.16) 0 1.6rem,
				transparent 1.6rem 3.2rem
			);
		pointer-events: none;
	}

	.sq-bunting {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.3rem;
		display: flex;
		justify-content: center;
		gap: 1.5rem;
		padding-top: 0.12rem;
		pointer-events: none;
		z-index: 0;
	}

	.sq-bunting::before {
		content: '';
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0;
		height: 0.12rem;
		border-radius: 999px;
		background: #c9a26b;
	}

	.sq-bunting i {
		display: block;
		width: 1.05rem;
		height: 1.25rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f4a3c0;
	}

	.sq-bunting i:nth-child(2) {
		background: #ffd66e;
	}

	.sq-bunting i:nth-child(3) {
		background: #a9dff0;
	}

	.sq-bunting i:nth-child(4) {
		background: #a8d98e;
	}

	.sq-bunting i:nth-child(5) {
		background: #d9b0e8;
	}

	.sq-bunting i:nth-child(6) {
		background: #f5b48a;
	}

	.sq-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 42%;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.12) 0 0.14rem, transparent 0.14rem 5rem),
			linear-gradient(180deg, rgba(255, 244, 224, 0.25), transparent 40%);
		pointer-events: none;
	}

	.sq-easel {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin: 1rem auto 0.4rem;
	}

	.sq-cue-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 8rem;
		height: 8rem;
		padding: 0.95rem;
		border-radius: 1.2rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.35rem 0 #a06a36,
			0 0.6rem 0.9rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
		z-index: 2;
	}

	.sq-cue-card :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.sq-cue-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.sq-cue-card.gone {
		opacity: 0;
		transform: scale(0.72);
	}

	.sq-cue-q {
		position: absolute;
		right: -0.6rem;
		top: -0.6rem;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(90, 55, 15, 0.25);
	}

	.sq-easel-shelf {
		position: relative;
		z-index: 3;
		width: 9.4rem;
		height: 0.5rem;
		margin-top: -0.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
	}

	.sq-easel-leg {
		position: absolute;
		top: 100%;
		width: 0.45rem;
		height: 3.2rem;
		border-radius: 0.22rem;
		background: linear-gradient(#b87a40, #9a6434);
		z-index: 1;
	}

	.sq-easel-leg.l {
		left: 24%;
		transform: rotate(9deg);
		transform-origin: top center;
	}

	.sq-easel-leg.r {
		right: 24%;
		transform: rotate(-9deg);
		transform-origin: top center;
	}

	.sq-squad {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: clamp(0.35rem, 1.9vw, 1.1rem);
		width: 100%;
		margin-top: 2.6rem;
	}

	.sq-seat-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		width: 5.2rem;
	}

	.sq-seat {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
	}

	.sq-seat:disabled {
		cursor: default;
	}

	.sq-seat:focus-visible .sq-buddy {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sq-buddy {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		padding: 0.55rem;
		border-radius: 50% 50% 46% 46% / 56% 56% 44% 44%;
		border: 3px solid var(--ring);
		background: radial-gradient(circle at 50% 32%, #fffdf7, var(--soft));
		box-shadow:
			inset 0 0 0 2px #ffffff,
			0 0.28rem 0 rgba(90, 60, 30, 0.22),
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.16);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.sq-buddy :global(svg) {
		width: 100%;
		height: 100%;
	}

	.sq-seat-label {
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0 rgba(90, 60, 25, 0.18);
	}

	.sq-seat.hot .sq-buddy {
		border-color: #f5a623;
		transform: translateY(-0.28rem) scale(1.07);
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.38),
			0 0.4rem 0.9rem rgba(245, 166, 35, 0.35);
	}

	.sq-seat.hot .sq-seat-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.sq-seat.good .sq-buddy {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.28);
		animation: sq-hop 420ms ease;
	}

	.sq-seat.good .sq-seat-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.sq-seat.wrong .sq-buddy {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.28rem 0 rgba(150, 50, 45, 0.25);
		animation: sq-shake 420ms ease;
	}

	.sq-seat.wrong .sq-seat-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.sq-tray {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.12rem;
		width: 4.9rem;
		min-height: 1.75rem;
		padding: 0 0.25rem 0.28rem;
	}

	.sq-tray-bowl {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1rem;
		border-radius: 0.22rem 0.22rem 0.9rem 0.9rem;
		border: 2px solid #a06a36;
		background: linear-gradient(#e2b57a, #c98f4e);
		box-shadow: inset 0 0.12rem 0 rgba(255, 240, 210, 0.45);
		box-sizing: border-box;
	}

	.sq-mini {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		padding: 0.14rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		box-shadow: 0 0.12rem 0.2rem rgba(90, 60, 25, 0.22);
		animation: sq-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		box-sizing: border-box;
	}

	.sq-mini :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.sq-mini :global(.senses-art svg) {
		width: 100%;
		height: 100%;
	}

	.sq-mini :global(.senses-art *) {
		animation: none !important;
	}

	.sq-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		padding: 0.55rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.sq-ghost :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	@keyframes sq-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes sq-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes sq-mini-pop {
		0% {
			transform: scale(0.3);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   B — Sense-o-meter
	   ═══════════════════════════════════════════════════════════════════════ */
	.sm-stage {
		position: relative;
		padding: 1.3rem 1rem 1.35rem;
		border-radius: 1.35rem;
		border: 1px solid #d2ad7d;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.08) 0 0.35rem,
				transparent 0.35rem 4.2rem
			),
			linear-gradient(180deg, #ecd6b3 0%, #dfc196 100%);
		overflow: hidden;
		box-sizing: border-box;
	}

	.sm-gear {
		position: absolute;
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #f1dfc1 0 22%, transparent 24%),
			repeating-conic-gradient(rgba(201, 162, 107, 0.6) 0 20deg, transparent 20deg 45deg);
		opacity: 0.55;
		pointer-events: none;
		animation: sm-spin 18s linear infinite;
	}

	.sm-gear.g1 {
		left: -1.1rem;
		top: 2.4rem;
		width: 4.4rem;
		height: 4.4rem;
	}

	.sm-gear.g2 {
		right: -0.9rem;
		bottom: 1.6rem;
		width: 3.6rem;
		height: 3.6rem;
		animation-direction: reverse;
	}

	@keyframes sm-spin {
		to {
			transform: rotate(360deg);
		}
	}

	.sm-bolt {
		position: absolute;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #fff3d6, #b88a56);
		box-shadow: 0 0.08rem 0.15rem rgba(70, 45, 20, 0.3);
		pointer-events: none;
	}

	.sm-bolt.tl {
		left: 0.75rem;
		top: 0.7rem;
	}
	.sm-bolt.tr {
		right: 0.75rem;
		top: 0.7rem;
	}
	.sm-bolt.bl {
		left: 0.75rem;
		bottom: 0.7rem;
	}
	.sm-bolt.br {
		right: 0.75rem;
		bottom: 0.7rem;
	}

	.sm-viewer {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 0.25rem;
		width: fit-content;
		margin: 0 auto;
		padding: 0.5rem 0.85rem 0.5rem 0.55rem;
		border-radius: 1.1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.35rem 0 #a06a36,
			0 0.6rem 0.9rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
	}

	.sm-cue {
		display: grid;
		place-items: center;
		width: 5rem;
		height: 5rem;
		padding: 0.3rem;
		border-radius: 0.85rem;
		border: 1.5px dashed #e2c69b;
		background: #fff3d9;
		box-sizing: border-box;
	}

	.sm-cue :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.sm-cue-q {
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(90, 55, 15, 0.25);
	}

	.sm-dial {
		position: relative;
		z-index: 2;
		width: min(21rem, 100%);
		aspect-ratio: 1;
		margin: 1.15rem auto 0;
		border-radius: 50%;
		border: 0.7rem solid #c98f4e;
		background: radial-gradient(circle at 50% 42%, #fffdf7 0%, #fdf3e0 58%, #f1dfc0 100%);
		box-shadow:
			inset 0 0 0 0.22rem #fff3da,
			inset 0 0 0 0.45rem rgba(201, 143, 78, 0.3),
			0 0.5rem 0 #a06a36,
			0 0.85rem 1.3rem rgba(70, 45, 20, 0.24);
		box-sizing: border-box;
	}

	.sm-ring {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.sm-ring.r1 {
		inset: 9%;
		border: 2px dashed rgba(201, 143, 78, 0.45);
	}

	.sm-ring.r2 {
		inset: 21%;
		border: 2px dotted rgba(201, 143, 78, 0.42);
	}

	.sm-needle {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 39%;
		border-radius: 999px;
		background: linear-gradient(180deg, #f7b52c, #d1872a);
		box-shadow: 0 0.14rem 0.3rem rgba(90, 55, 15, 0.35);
		transform-origin: 50% 100%;
		transform: translate(-50%, -100%) rotate(var(--needle, 0deg));
		transition:
			transform 420ms cubic-bezier(0.34, 1.3, 0.5, 1),
			background 180ms ease;
		z-index: 2;
	}

	.sm-needle::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.34rem;
		transform: translateX(-50%);
		border-left: 0.5rem solid transparent;
		border-right: 0.5rem solid transparent;
		border-bottom: 0.75rem solid #e39a24;
	}

	.sm-needle.green {
		background: linear-gradient(180deg, #7bc97e, #4f9f4a);
	}

	.sm-needle.green::before {
		border-bottom-color: #4f9f4a;
	}

	.sm-needle.coral {
		background: linear-gradient(180deg, #f08a80, #d9534f);
	}

	.sm-needle.coral::before {
		border-bottom-color: #d9534f;
	}

	.sm-hub {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: radial-gradient(circle at 35% 30%, #ffe9a1, #e0a53a 60%, #b8781f);
		box-shadow: 0 0.2rem 0.4rem rgba(70, 40, 10, 0.35);
		transform: translate(-50%, -50%);
		z-index: 3;
		pointer-events: none;
		box-sizing: border-box;
	}

	.sm-btn {
		position: absolute;
		z-index: 4;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		transform: translate(-50%, -50%);
	}

	.sm-btn:disabled {
		cursor: default;
	}

	.sm-btn:focus-visible .sm-orb {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.sm-orb {
		position: relative;
		display: grid;
		place-items: center;
		width: 4rem;
		height: 4rem;
		padding: 0.5rem;
		border-radius: 50%;
		border: 3px solid var(--ring);
		background: radial-gradient(circle at 50% 32%, #fffdf7, var(--soft));
		box-shadow:
			inset 0 0 0 2px #ffffff,
			0 0.26rem 0 rgba(90, 60, 30, 0.24),
			0 0.42rem 0.65rem rgba(70, 45, 20, 0.16);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.sm-orb :global(svg) {
		width: 100%;
		height: 100%;
	}

	.sm-word {
		padding: 0.12rem 0.5rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		font-size: 0.8rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0 rgba(90, 60, 25, 0.18);
	}

	.sm-btn.good .sm-orb {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.28rem 0 rgba(60, 120, 60, 0.28);
		animation: sm-hop 420ms ease;
	}

	.sm-btn.good .sm-word {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.sm-btn.wrong .sm-orb {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.26rem 0 rgba(150, 50, 45, 0.25);
		animation: sm-shake 420ms ease;
	}

	.sm-btn.wrong .sm-word {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	@keyframes sm-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.35rem) scale(1.07);
		}
	}

	@keyframes sm-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   C — Bubble Pop
	   ═══════════════════════════════════════════════════════════════════════ */
	.bb-stage {
		position: relative;
		min-height: 29rem;
		padding: 1.3rem 1rem 1.3rem;
		border-radius: 1.35rem;
		border: 1px solid #a9d4dc;
		background:
			radial-gradient(circle at 82% 10%, #fff6d8 0%, transparent 38%),
			linear-gradient(180deg, #d6f1f7 0%, #e9f8fb 44%, #f5fbf1 44%, #e7f4df 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.bb-mini {
		position: absolute;
		border-radius: 50%;
		border: 1.5px solid rgba(255, 255, 255, 0.9);
		background:
			radial-gradient(circle at 32% 26%, #ffffff 0 14%, transparent 34%),
			radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.55), rgba(190, 230, 242, 0.35));
		pointer-events: none;
		animation: bb-float 3.6s ease-in-out infinite alternate;
	}

	.bb-mini.m1 {
		left: 7%;
		top: 8%;
		width: 1.5rem;
		height: 1.5rem;
	}

	.bb-mini.m2 {
		left: 15%;
		top: 44%;
		width: 0.9rem;
		height: 0.9rem;
		animation-delay: 700ms;
	}

	.bb-mini.m3 {
		right: 9%;
		top: 12%;
		width: 1.1rem;
		height: 1.1rem;
		animation-delay: 1100ms;
	}

	.bb-mini.m4 {
		right: 6%;
		top: 48%;
		width: 1.7rem;
		height: 1.7rem;
		animation-delay: 400ms;
	}

	.bb-mini.m5 {
		left: 26%;
		bottom: 8%;
		width: 0.8rem;
		height: 0.8rem;
		animation-delay: 1500ms;
	}

	.bb-mini.m6 {
		right: 24%;
		bottom: 12%;
		width: 1rem;
		height: 1rem;
		animation-delay: 900ms;
	}

	.bb-cue-zone {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		margin: 0.3rem auto 0.55rem;
	}

	.bb-cue-bubble {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.8rem;
		padding: 1rem;
		border-radius: 50%;
		border: 3px solid #ffffff;
		background:
			radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.95) 0 10%, transparent 28%),
			radial-gradient(circle at 50% 45%, #ffffff 0%, #eef9ff 62%, #d9f0fa 100%);
		box-shadow:
			inset 0 -0.7rem 1.2rem rgba(120, 180, 205, 0.25),
			0 0.45rem 0.9rem rgba(60, 110, 130, 0.18),
			0 0 0 2px #b7e0ee;
		box-sizing: border-box;
		animation: bb-float 2.8s ease-in-out infinite alternate;
	}

	.bb-cue-art {
		display: grid;
		place-items: center;
		width: 6rem;
		height: 6rem;
	}

	.bb-cue-art :global(.senses-art) {
		width: 100%;
		height: 100%;
	}

	.bb-cue-q {
		position: absolute;
		right: 0.1rem;
		top: 0.1rem;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(90, 55, 15, 0.25);
	}

	.bb-cue-shine {
		position: absolute;
		left: 1.15rem;
		top: 1rem;
		width: 1.5rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		transform: rotate(-32deg);
		pointer-events: none;
	}

	.bb-cue-bubble.good {
		border-color: #9fe0a4;
		box-shadow:
			inset 0 -0.7rem 1.2rem rgba(120, 180, 145, 0.22),
			0 0 0 0.32rem rgba(103, 185, 106, 0.35),
			0 0 1.4rem rgba(140, 225, 150, 0.6),
			0 0.45rem 0.9rem rgba(50, 100, 70, 0.2);
		animation: bb-happy 520ms ease;
	}

	.bb-cue-bubble.wrong {
		border-color: #f2a39c;
		animation: bb-nudge 420ms ease;
	}

	.bb-bubbles {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: flex-start;
		gap: 0.55rem 1rem;
		max-width: 31rem;
		margin: 0.4rem auto 0;
	}

	.bb-bubble {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.24rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		animation: bb-bob 2.6s ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
	}

	.bb-bubble:disabled {
		cursor: default;
	}

	.bb-bubble:focus-visible .bb-orb {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.bb-orb {
		position: relative;
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.8rem;
		border-radius: 50%;
		border: 3px solid #ffffff;
		background:
			radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.95) 0 11%, transparent 30%),
			radial-gradient(circle at 50% 50%, #ffffff 0%, var(--soft) 78%);
		box-shadow:
			inset 0 -0.45rem 0.75rem rgba(90, 130, 150, 0.18),
			0 0.4rem 0.75rem rgba(50, 95, 115, 0.2),
			0 0 0 2.5px var(--ring);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.bb-orb :global(svg) {
		width: 100%;
		height: 100%;
	}

	.bb-shine {
		position: absolute;
		left: 18%;
		top: 14%;
		width: 1.1rem;
		height: 0.58rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.85);
		transform: rotate(-28deg);
		pointer-events: none;
	}

	.bb-word {
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid var(--ring);
		color: #3f4f5a;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.12rem 0 rgba(50, 95, 115, 0.16);
	}

	.bb-bubble.good {
		animation: none;
	}

	.bb-bubble.good .bb-orb {
		border-color: #8fd693;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.25);
		animation: bb-pop 420ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.bb-bubble.good .bb-word {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.bb-bubble.wrong {
		animation: none;
	}

	.bb-bubble.wrong .bb-orb {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.35rem 0 rgba(150, 50, 45, 0.22);
		animation: bb-shake 420ms ease;
	}

	.bb-bubble.wrong .bb-word {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.bb-ring {
		position: absolute;
		inset: -0.28rem;
		border-radius: 50%;
		border: 3px solid rgba(111, 191, 115, 0.85);
		pointer-events: none;
		animation: bb-ring 560ms ease-out forwards;
		z-index: 5;
	}

	@keyframes bb-float {
		0% {
			transform: translateY(0);
		}
		100% {
			transform: translateY(-8px);
		}
	}

	@keyframes bb-bob {
		0% {
			transform: translateY(0);
		}
		100% {
			transform: translateY(-6px);
		}
	}

	@keyframes bb-happy {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.5rem) scale(1.06);
		}
	}

	@keyframes bb-nudge {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		25% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		50% {
			transform: translateX(4px) rotate(1.5deg);
		}
		75% {
			transform: translateX(-3px) rotate(-1deg);
		}
	}

	@keyframes bb-pop {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.16);
		}
		100% {
			transform: scale(1.04);
		}
	}

	@keyframes bb-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-2deg);
		}
		40% {
			transform: translateX(5px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(3px) rotate(1deg);
		}
	}

	@keyframes bb-ring {
		0% {
			transform: scale(0.75);
			opacity: 0.9;
		}
		100% {
			transform: scale(1.65);
			opacity: 0;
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
		min-width: 11rem;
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

	@media (max-width: 720px) {
		.cue-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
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
			font-size: 0.74rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
		}
		.proto-switcher-label {
			min-width: 10.1rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.sq-stage {
			min-height: 26rem;
			padding: 1.2rem 0.45rem 1rem;
		}
		.sq-bunting {
			gap: 0.9rem;
		}
		.sq-cue-card {
			width: 6.8rem;
			height: 6.8rem;
			padding: 0.75rem;
		}
		.sq-easel-shelf {
			width: 7.9rem;
		}
		.sq-easel-leg {
			height: 2.5rem;
		}
		.sq-squad {
			gap: 0.28rem;
			margin-top: 2.2rem;
		}
		.sq-seat-wrap {
			width: 4.1rem;
		}
		.sq-buddy {
			width: 3.35rem;
			height: 3.35rem;
			padding: 0.42rem;
		}
		.sq-seat-label {
			font-size: 0.68rem;
			padding: 0.1rem 0.38rem;
		}
		.sq-tray {
			width: 3.9rem;
			min-height: 1.5rem;
		}
		.sq-mini {
			width: 1.3rem;
			height: 1.3rem;
		}
		.sq-ghost {
			width: 4rem;
			height: 4rem;
			padding: 0.42rem;
		}
		.sm-stage {
			padding: 1.1rem 0.45rem 1.15rem;
		}
		.sm-cue {
			width: 4.1rem;
			height: 4.1rem;
		}
		.sm-dial {
			width: min(16.6rem, 100%);
			border-width: 0.55rem;
		}
		.sm-orb {
			width: 3rem;
			height: 3rem;
			padding: 0.36rem;
			border-width: 2.5px;
		}
		.sm-word {
			font-size: 0.62rem;
			padding: 0.08rem 0.34rem;
		}
		.sm-btn {
			gap: 0.1rem;
		}
		.sm-hub {
			width: 1.6rem;
			height: 1.6rem;
		}
		.sm-needle {
			width: 0.4rem;
		}
		.sm-needle::before {
			border-left-width: 0.4rem;
			border-right-width: 0.4rem;
			border-bottom-width: 0.6rem;
			top: -0.28rem;
		}
		.sm-gear.g1 {
			width: 3.2rem;
			height: 3.2rem;
			left: -0.9rem;
			top: 3rem;
		}
		.sm-gear.g2 {
			width: 2.7rem;
			height: 2.7rem;
			right: -0.8rem;
			bottom: 1.2rem;
		}
		.bb-stage {
			min-height: 26rem;
			padding: 1.05rem 0.5rem 1.1rem;
		}
		.bb-cue-bubble {
			width: 7.2rem;
			height: 7.2rem;
			padding: 0.8rem;
		}
		.bb-cue-art {
			width: 5rem;
			height: 5rem;
		}
		.bb-cue-q {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.9rem;
		}
		.bb-cue-shine {
			left: 0.9rem;
			top: 0.85rem;
			width: 1.2rem;
			height: 0.6rem;
		}
		.bb-bubbles {
			gap: 0.45rem 0.65rem;
		}
		.bb-orb {
			width: 4.15rem;
			height: 4.15rem;
			padding: 0.62rem;
		}
		.bb-word {
			font-size: 0.68rem;
			padding: 0.1rem 0.4rem;
		}
		.bb-mini.m1,
		.bb-mini.m4 {
			opacity: 0.7;
		}
		.cue-grid {
			gap: 0.4rem;
		}
		.cue-item figcaption code {
			font-size: 0.58rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.sq-buddy,
		.sq-cue-card,
		.sm-orb,
		.sm-needle,
		.bb-orb,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.sq-seat.good .sq-buddy,
		.sq-seat.wrong .sq-buddy,
		.sq-mini,
		.sm-gear,
		.sm-btn.good .sm-orb,
		.sm-btn.wrong .sm-orb,
		.bb-mini,
		.bb-cue-bubble,
		.bb-cue-bubble.good,
		.bb-cue-bubble.wrong,
		.bb-bubble,
		.bb-bubble.good .bb-orb,
		.bb-bubble.wrong .bb-orb,
		.bb-ring {
			animation: none;
		}
		.bp-burst,
		.bb-ring {
			display: none;
		}
	}
</style>
