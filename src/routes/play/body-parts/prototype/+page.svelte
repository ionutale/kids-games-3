<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Body parts redesign, round 2 (Check-up poster
	 * interaction + sticker/UI iterations).
	 * Three concrete directions of the chosen Check-up poster mechanic over
	 * the same four demo boards, all using the generated realistic 3D film
	 * `body.figure` kid sticker:
	 *   A Sunlit clinic poster
	 *   B Doctor's light table
	 *   C Doctor's clipboard chart
	 * Switchable by tabs, the dev-only floating bottom switcher or
	 * `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { BodyPartId } from '#lib/body-parts.js';
	import {
		DEMO_BOARDS,
		PART_SPOTS,
		PROTOTYPE_ITERATIONS,
		STAR_COLORS,
		TOTAL_DEMO_BOARDS,
		demoBoard,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIterationKey
	} from '#lib/body-parts-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BodyFigure from './BodyFigure.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/body-parts', { locale }));
	const cfgA = iterationConfig('A');
	const cfgB = iterationConfig('B');
	const cfgC = iterationConfig('C');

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
		return m.body_prompt({ part: labelFor(demoBoard(boardIndex).answer) });
	}

	// ── A — Sunlit clinic poster ──────────────────────────────────────────────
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
			aLater(cfgA.holdMs, () => {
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

	// ── B — Doctor's light table ──────────────────────────────────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<BodyPartId | null>(null);
	let bRight = $state<BodyPartId | null>(null);
	let bMisses = $state(0);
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
	}
	function bTap(part: BodyPartId): void {
		if (bDone || bFeedback !== null) return;
		const board = DEMO_BOARDS[bBoard];
		if (!board) return;
		if (part === board.answer) {
			bWrong = null;
			bRight = part;
			bFeedback = 'correct';
			bLater(cfgB.holdMs, () => {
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
			bLater(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Doctor's clipboard chart ──────────────────────────────────────────
	interface StarSticker {
		id: number;
		part: BodyPartId;
		color: string;
		rot: number;
	}
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<BodyPartId | null>(null);
	let cRight = $state<BodyPartId | null>(null);
	let cMisses = $state(0);
	let cStars = $state<StarSticker[]>([]);
	let cSeq = 0;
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
		cMisses = 0;
		cStars = [];
		cSeq = 0;
	}
	function cTap(part: BodyPartId): void {
		if (cDone || cFeedback !== null) return;
		const board = DEMO_BOARDS[cBoard];
		if (!board) return;
		if (part === board.answer) {
			cWrong = null;
			cRight = part;
			cFeedback = 'correct';
			cStars = [
				...cStars,
				{
					id: (cSeq += 1),
					part,
					color: STAR_COLORS[cStars.length % STAR_COLORS.length],
					rot: 6 + ((cStars.length * 37) % 28) - 14
				}
			];
			cLater(cfgC.holdMs, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				if (cBoard + 1 >= DEMO_BOARDS.length) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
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

	const MECHANIC_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeIterationKey): void {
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
			return {
				board: bDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				ask: bDone ? '—' : labelFor(demoBoard(bBoard).answer),
				choice: bRight ? labelFor(bRight) : bWrong ? labelFor(bWrong) : '—',
				result: bDone ? 'done' : (bFeedback ?? 'idle'),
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
	<title>Lumi — Body parts redesign round 2 (Check-up poster iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.body_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 · not shipped</span>
		<h1>Check-up poster — 3 iterations</h1>
		<p>
			Learning goal: <strong>See a figure. Tap the body part you hear.</strong>
			You picked <strong>A — Check-up poster</strong> from round 1, so this round explores three
			concrete interaction + sticker/UI directions on the same four demo boards (2 → 3 → 4 → 5 body
			parts: nose, mouth, arm, tummy), using the generated realistic 3D film
			<code>body.figure</code> kid sticker (768×1024 master, 236×512 transparent die-cut WebP):
			<strong>A Sunlit clinic poster</strong> (warm wooden poster on a sunny clinic wall with
			sunbeam, clinic cross, height chart and plant; green part ring, happy hop and check-stamp
			pips), <strong>B Doctor's light table</strong> (sky-blue glowing clinic light table with a top
			LED bar; a scan ring locks onto the right part, a cyan sweep crosses the screen and a green ✓
			badge pops while LED scan pips light up) and <strong>C Doctor's clipboard chart</strong>
			(warm desk with a metal-clipped ruled chart and ruler strip; every right tap sticks a colourful
			star sticker right on that body part and thumps a round check stamp; star-pip stickers). Tapping
			a wrong part on the sticker wobbles coral with Try again! in every iteration. Play all three, then
			choose one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Check-up poster iterations">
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
		<div class="card proto-play-card">
			{#if iteration === 'A'}
				{#if aDone}
					<div class="proto-done">
						<Confetti />
						<span class="proto-done-mark" aria-hidden="true">✓</span>
						<h2>{cfgA.doneTitle}</h2>
						<p>{cfgA.doneSubtitle}</p>
						<button class="btn" type="button" onclick={aStart}>Play again</button>
					</div>
				{:else if aCurrent}
					<p class="proto-kicker">
						Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}
					</p>
					<h2 class="proto-title">{promptFor(aBoard)}</h2>
					<p class="proto-sub">{cfgA.subtitle}</p>
					<div class="bp-stage bp-posterA" data-feedback={aFeedback ?? ''}>
						<span class="a-sunbeam" aria-hidden="true"></span>
						<span class="a-cross" aria-hidden="true"></span>
						<span class="a-chart" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
						<span class="a-plant" aria-hidden="true">
							<i class="pot"></i><i class="leaf l1"></i><i class="leaf l2"></i><i class="leaf l3"
							></i>
						</span>
						<span class="a-shelf" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="bp-poster-frame a-frame">
							<span class="bp-tape t1" aria-hidden="true"></span>
							<span class="bp-tape t2" aria-hidden="true"></span>
							<div class="bp-figure-wrap a-figure">
								<BodyFigure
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
							<span class="a-frame-star s1" aria-hidden="true">★</span>
							<span class="a-frame-star s2" aria-hidden="true">★</span>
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
						<h2>{cfgB.doneTitle}</h2>
						<p>{cfgB.doneSubtitle}</p>
						<button class="btn" type="button" onclick={bStart}>Play again</button>
					</div>
				{:else if bCurrent}
					<p class="proto-kicker">
						Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}
					</p>
					<h2 class="proto-title">{promptFor(bBoard)}</h2>
					<p class="proto-sub">{cfgB.subtitle}</p>
					<div class="bp-stage bp-lightbox" data-feedback={bFeedback ?? ''}>
						<span class="b-back-ring r1" aria-hidden="true"></span>
						<span class="b-back-ring r2" aria-hidden="true"></span>
						<div class="b-table">
							<div class="b-table-top">
								<span class="b-lamp-row" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
								<span class="b-ticks" aria-hidden="true"></span>
							</div>
							<div class="b-screen">
								<span class="b-grid" aria-hidden="true"></span>
								<div class="bp-figure-wrap b-figure">
									<BodyFigure
										markPart={bWrong ?? bRight}
										markKind={bFeedback === 'wrong'
											? 'wrong'
											: bFeedback === 'correct'
												? 'correct'
												: null}
										interactive={bFeedback === null}
										onpart={bTap}
									/>
									{#if bFeedback === 'correct' && bRight}{@render burst(bRight)}{/if}
								</div>
								{#if bFeedback === 'correct'}
									<span class="b-sweep" aria-hidden="true"></span>
									<span class="b-found" aria-hidden="true">✓</span>
								{/if}
								{#if bFeedback === 'wrong'}
									<span class="b-lost" aria-hidden="true">✕</span>
								{/if}
							</div>
							<div class="b-base">
								<span class="b-base-leds" aria-hidden="true"><i></i><i></i><i></i></span>
								<span class="b-tray" aria-hidden="true"><i></i><i></i><i></i></span>
							</div>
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
					<div class="bp-pips pips-b2" aria-hidden="true">
						{#each bPips as done, index (index)}
							<span class="bp-pip" class:full={done}></span>
						{/each}
					</div>
				{/if}
			{:else if cDone}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>{cfgC.doneTitle}</h2>
					<p>{cfgC.doneSubtitle}</p>
					<div class="c-done-stars" aria-hidden="true">
						{#each cStars as star (star.id)}
							<span style={`--star-color:${star.color};`}>★</span>
						{/each}
					</div>
					<button class="btn" type="button" onclick={cStart}>Play again</button>
				</div>
			{:else if cCurrent}
				<p class="proto-kicker">
					Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}
				</p>
				<h2 class="proto-title">{promptFor(cBoard)}</h2>
				<p class="proto-sub">{cfgC.subtitle}</p>
				<div class="bp-stage bp-clipboard" data-feedback={cFeedback ?? ''}>
					<span class="c-pen" aria-hidden="true"></span>
					<span class="c-stars-tray" aria-hidden="true"><i>★</i><i>★</i><i>★</i></span>
					<div class="c-board">
						<span class="c-clip" aria-hidden="true"><i></i></span>
						<div class="c-paper">
							<span class="c-ruler" aria-hidden="true"></span>
							<span class="c-paper-head" aria-hidden="true"><i></i><i></i><i></i></span>
							<div class="bp-figure-wrap c-figure">
								<BodyFigure
									markPart={cWrong ?? cRight}
									markKind={cFeedback === 'wrong'
										? 'wrong'
										: cFeedback === 'correct'
											? 'correct'
											: null}
									interactive={cFeedback === null}
									onpart={cTap}
								/>
								{#each cStars as star (star.id)}
									<span
										class="c-star"
										style={`left:${PART_SPOTS[star.part].x}%; top:${PART_SPOTS[star.part].y}%; --star-color:${star.color}; --rot:${star.rot}deg;`}
										aria-hidden="true"
									>
										★
									</span>
								{/each}
								{#if cFeedback === 'correct' && cRight}{@render burst(cRight)}{/if}
							</div>
						</div>
						<span
							class="c-stamp"
							class:good={cFeedback === 'correct'}
							class:wrong={cFeedback === 'wrong'}
							aria-hidden="true"
						>
							{cFeedback === 'wrong' ? '✕' : '✓'}
						</span>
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
				<div class="bp-pips pips-c2" aria-hidden="true">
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
					<dt>Iteration</dt>
					<dd data-state="iteration">{active.label}</dd>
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

<svelte:window onkeydown={onSwitcherKey} />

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
		margin: 0 0 0.7rem;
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

	.bp-figure-wrap {
		position: relative;
		z-index: 2;
		margin: 0 auto;
	}

	.bp-burst {
		position: absolute;
		width: 0;
		height: 0;
		z-index: 7;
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

	/* pips ----------------------------------------------------------------- */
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

	/* A: honey check stamps */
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

	/* B: LED scan pads */
	.pips-b2 .bp-pip {
		width: 2.35rem;
		height: 1.45rem;
		padding: 0 0.35rem;
		border-radius: 0.42rem;
		border: 2px solid #8fb6d4;
		background: #f4fbff;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
	}

	.pips-b2 .bp-pip::before {
		content: '';
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #9db8cf;
	}

	.pips-b2 .bp-pip.full {
		border-color: #4f9f4a;
		background: #e8f7e6;
		box-shadow: 0 0 0 0.2rem rgba(103, 185, 106, 0.28);
		transform: translateY(-1px);
	}

	.pips-b2 .bp-pip.full::before {
		background: #4f9f4a;
		box-shadow: 0 0 0.25rem rgba(103, 185, 106, 0.8);
	}

	.pips-b2 .bp-pip.full::after {
		content: '✓';
		color: #2f7a38;
		font-size: 0.75rem;
		font-weight: 900;
		line-height: 1;
	}

	/* C: round star sticker pips */
	.pips-c2 {
		gap: 0.55rem;
	}

	.pips-c2 .bp-pip {
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-c2 .bp-pip::before {
		content: '★';
		color: #e6d5b8;
		font-size: 0.85rem;
		line-height: 1;
	}

	.pips-c2 .bp-pip.full {
		border: 2px solid #fff;
		box-shadow:
			0 0 0 1.5px #d18a12,
			0 0.15rem 0 rgba(120, 75, 20, 0.25);
		background: #f5a623;
		transform: rotate(-6deg) scale(1.06);
	}

	.pips-c2 .bp-pip.full:nth-child(2) {
		background: #e4574f;
		box-shadow:
			0 0 0 1.5px #b7372d,
			0 0.15rem 0 rgba(120, 75, 20, 0.25);
	}

	.pips-c2 .bp-pip.full:nth-child(3) {
		background: #5aa9e6;
		box-shadow:
			0 0 0 1.5px #3e88c9,
			0 0.15rem 0 rgba(120, 75, 20, 0.25);
	}

	.pips-c2 .bp-pip.full:nth-child(4) {
		background: #9b7ed9;
		box-shadow:
			0 0 0 1.5px #7a5eb8,
			0 0.15rem 0 rgba(120, 75, 20, 0.25);
	}

	.pips-c2 .bp-pip.full::before {
		color: #fffdf7;
	}

	/* ── A — Sunlit clinic poster ─────────────────────────────────────────── */
	.bp-posterA {
		background:
			radial-gradient(circle at 15% 12%, #fff7df 0%, transparent 42%),
			linear-gradient(180deg, #d8efe6 0%, #e9f6ee 55%, #f5ecda 100%);
		border-color: #bfdccf;
		padding: 1.3rem 1rem 1.1rem;
	}

	.bp-posterA::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.55rem;
		background: repeating-linear-gradient(90deg, #e2c69b 0 1.1rem, #f3e2c4 1.1rem 2.2rem);
		opacity: 0.7;
		pointer-events: none;
	}

	.a-sunbeam {
		position: absolute;
		top: -28%;
		right: -10%;
		width: 58%;
		height: 150%;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.55), transparent 62%);
		transform: rotate(12deg);
		pointer-events: none;
		z-index: 0;
	}

	.a-cross {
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

	.a-cross::before,
	.a-cross::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		background: #4f9f8a;
		border-radius: 999px;
		transform: translate(-50%, -50%);
	}

	.a-cross::before {
		width: 0.55rem;
		height: 1.35rem;
	}

	.a-cross::after {
		width: 1.35rem;
		height: 0.55rem;
	}

	.a-chart {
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

	.a-chart i {
		display: block;
		width: 100%;
		height: 2px;
		background: #e0ac3e;
		opacity: 0.7;
	}

	.a-chart i:nth-child(even) {
		width: 55%;
	}

	.a-plant {
		position: absolute;
		left: 1.25rem;
		bottom: 1.55rem;
		width: 4rem;
		height: 4.2rem;
		z-index: 0;
		pointer-events: none;
	}

	.a-plant .pot {
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 2.2rem;
		height: 1.55rem;
		border-radius: 0.32rem 0.32rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.25);
	}

	.a-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.25rem;
		width: 1rem;
		height: 2.2rem;
		border-radius: 999px 999px 0.38rem 0.38rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.a-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}
	.a-plant .l2 {
		height: 2.55rem;
		transform: translateX(-50%) rotate(0deg);
	}
	.a-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.a-shelf {
		position: absolute;
		right: 1.3rem;
		bottom: 1.7rem;
		width: 4.2rem;
		height: 1.9rem;
		display: flex;
		align-items: flex-end;
		gap: 0.22rem;
		border-bottom: 0.24rem solid #c79c6a;
		padding: 0 0.25rem;
		z-index: 0;
	}

	.a-shelf i {
		display: block;
		border-radius: 0.22rem 0.22rem 0 0;
	}

	.a-shelf i:nth-child(1) {
		width: 0.95rem;
		height: 1.3rem;
		background: #f4a3a3;
	}
	.a-shelf i:nth-child(2) {
		width: 1.2rem;
		height: 0.95rem;
		background: #8ec9ec;
	}
	.a-shelf i:nth-child(3) {
		width: 0.8rem;
		height: 1.45rem;
		background: #ffd66e;
	}

	.bp-poster-frame {
		position: relative;
		z-index: 1;
		margin: 0 auto;
		border-radius: 1.1rem;
		background: #fffdf7;
		border: 2px dashed #e7cfa9;
		box-shadow:
			inset 0 0 0 0.35rem rgba(255, 250, 240, 0.85),
			0 0.5rem 1.1rem rgba(90, 80, 50, 0.16);
	}

	.a-frame {
		width: min(22rem, 92%);
		padding: 1rem 1rem 0.85rem;
	}

	.a-frame::before {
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
		width: 3.1rem;
		height: 1.1rem;
		border-radius: 0.2rem;
		background: rgba(245, 197, 138, 0.82);
		box-shadow: 0 1px 2px rgba(90, 60, 30, 0.14);
		z-index: 3;
	}

	.bp-tape.t1 {
		left: 1.1rem;
		transform: rotate(-5deg);
	}
	.bp-tape.t2 {
		right: 1.1rem;
		transform: rotate(4deg);
	}

	.a-figure {
		width: min(12.6rem, 90%);
	}

	.a-frame-star {
		position: absolute;
		z-index: 3;
		color: #f5a623;
		font-size: 0.95rem;
		line-height: 1;
		opacity: 0.85;
		pointer-events: none;
	}

	.a-frame-star.s1 {
		left: 0.85rem;
		top: 0.8rem;
		transform: rotate(-12deg);
	}
	.a-frame-star.s2 {
		right: 0.85rem;
		bottom: 0.7rem;
		transform: rotate(14deg);
		font-size: 0.8rem;
	}

	/* ── B — Doctor's light table ─────────────────────────────────────────── */
	.bp-lightbox {
		background:
			radial-gradient(circle at 50% 12%, #ffffff 0%, transparent 45%),
			linear-gradient(180deg, #d3ebfc 0%, #e6f4fe 55%, #d3e9f8 100%);
		border-color: #b9d3e7;
		padding: 1.35rem 1rem 1.05rem;
	}

	.b-back-ring {
		position: absolute;
		border-radius: 50%;
		border: 2px dashed rgba(90, 169, 230, 0.28);
		pointer-events: none;
	}

	.b-back-ring.r1 {
		width: 11rem;
		height: 11rem;
		left: -3.6rem;
		top: -3.6rem;
	}

	.b-back-ring.r2 {
		width: 8rem;
		height: 8rem;
		right: -2.6rem;
		bottom: -2.6rem;
	}

	.b-table {
		position: relative;
		z-index: 2;
		width: min(23rem, 96%);
		margin: 0 auto;
		padding: 0.75rem 0.85rem 0.65rem;
		border-radius: 1.3rem;
		border: 3px solid #8fb6d4;
		background: linear-gradient(180deg, #ffffff, #e9f4fd);
		box-shadow:
			0 0.5rem 0 #6f9abf,
			0 0.85rem 1.4rem rgba(60, 90, 120, 0.22);
		box-sizing: border-box;
	}

	.b-table-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.45rem;
	}

	.b-lamp-row {
		display: flex;
		gap: 0.3rem;
		padding: 0.22rem 0.38rem;
		border-radius: 999px;
		background: #eaf6ff;
		border: 1.5px solid #c2ddf0;
	}

	.b-lamp-row i {
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #67e8f9;
		box-shadow: 0 0 0.2rem rgba(103, 232, 249, 0.9);
	}

	.b-lamp-row i:nth-child(2) {
		background: #f5a623;
		box-shadow: 0 0 0.2rem rgba(245, 166, 35, 0.8);
	}

	.b-lamp-row i:nth-child(3) {
		background: #67b96a;
		box-shadow: 0 0 0.2rem rgba(103, 185, 106, 0.8);
	}

	.b-ticks {
		flex: 1;
		height: 0.55rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #a9cbe2 0 2px, transparent 2px 0.55rem);
		opacity: 0.8;
	}

	.b-screen {
		position: relative;
		border-radius: 1rem;
		border: 2px solid #a9cbe2;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #f4fbff 52%, #d8f0fb 100%);
		box-shadow:
			inset 0 0 0 0.32rem rgba(255, 255, 255, 0.6),
			inset 0 0 1.5rem rgba(90, 170, 220, 0.22);
		padding: 0.8rem 0.6rem 0.7rem;
		overflow: hidden;
	}

	.b-grid {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(rgba(90, 160, 210, 0.11) 1px, transparent 1px),
			linear-gradient(90deg, rgba(90, 160, 210, 0.11) 1px, transparent 1px);
		background-size: 1.35rem 1.35rem;
		pointer-events: none;
	}

	.b-figure {
		width: min(11.8rem, 78%);
	}

	.b-figure :global(.bf-img) {
		filter: drop-shadow(0 0 0.55rem rgba(120, 200, 240, 0.55))
			drop-shadow(0 0.45rem 0.7rem rgba(60, 100, 140, 0.26));
	}

	.b-found {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		border: 2.5px solid #4f9f4a;
		background: #e8f7e6;
		color: #2f7a38;
		font-size: 1.2rem;
		font-weight: 900;
		box-shadow:
			0 0 0 0.22rem rgba(103, 185, 106, 0.32),
			0 0.2rem 0 rgba(50, 90, 50, 0.2);
		animation: b-pop 380ms cubic-bezier(0.3, 1.4, 0.5, 1);
		pointer-events: none;
	}

	.b-lost {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		z-index: 5;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		border: 2.5px solid #e4574f;
		background: #ffe9e7;
		color: #c0392b;
		font-size: 1rem;
		font-weight: 900;
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.24);
		animation: b-pop 300ms ease;
		pointer-events: none;
	}

	@keyframes b-pop {
		0% {
			opacity: 0;
			transform: scale(0.4);
		}
		70% {
			opacity: 1;
			transform: scale(1.12);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	.b-sweep {
		position: absolute;
		left: 0;
		right: 0;
		top: 4%;
		height: 3px;
		z-index: 4;
		background: #67e8f9;
		box-shadow: 0 0 0.9rem 0.32rem rgba(103, 232, 249, 0.6);
		pointer-events: none;
		animation: b-sweep 640ms ease-in-out;
	}

	@keyframes b-sweep {
		0% {
			top: 6%;
			opacity: 0;
		}
		15% {
			opacity: 1;
		}
		85% {
			opacity: 1;
		}
		100% {
			top: 92%;
			opacity: 0;
		}
	}

	.b-base {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		margin-top: 0.55rem;
		padding: 0 0.2rem;
	}

	.b-base-leds {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.22rem 0.4rem;
		border-radius: 999px;
		background: #eef8ff;
		border: 1.5px solid #c2ddf0;
	}

	.b-base-leds i {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 50%;
		background: #9db8cf;
	}

	.b-base-leds i:nth-child(1) {
		background: #67b96a;
	}
	.b-base-leds i:nth-child(2) {
		background: #f5a623;
	}
	.b-base-leds i:nth-child(3) {
		background: #67e8f9;
	}

	.b-tray {
		display: flex;
		gap: 0.32rem;
	}

	.b-tray i {
		display: block;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: linear-gradient(180deg, #f4fbff, #c2ddf0);
		border: 1.5px solid #8fb6d4;
	}

	/* ── C — Doctor's clipboard chart ─────────────────────────────────────── */
	.bp-clipboard {
		background:
			radial-gradient(circle at 82% 12%, #fff3dd 0%, transparent 44%),
			linear-gradient(180deg, #eccfa4 0%, #e1bd8a 55%, #d3aa73 100%);
		border-color: #caa06b;
		padding: 1.6rem 1rem 1.1rem;
	}

	.bp-clipboard::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.14) 0 2px,
			transparent 2px 58px
		);
		pointer-events: none;
	}

	.c-pen {
		position: absolute;
		right: 1.4rem;
		top: 2.4rem;
		width: 0.55rem;
		height: 6.2rem;
		border-radius: 999px;
		background: linear-gradient(90deg, #6fb6ea, #3e88c9);
		box-shadow: 0.18rem 0.25rem 0.4rem rgba(70, 45, 15, 0.22);
		transform: rotate(20deg);
		z-index: 0;
	}

	.c-pen::before {
		content: '';
		position: absolute;
		left: 0;
		top: -0.95rem;
		width: 100%;
		height: 1.05rem;
		border-radius: 999px 999px 0.18rem 0.18rem;
		background: linear-gradient(90deg, #f5a623, #d18a12);
	}

	.c-stars-tray {
		position: absolute;
		left: 1.3rem;
		bottom: 1.3rem;
		display: flex;
		gap: 0.3rem;
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 253, 247, 0.82);
		border: 1.5px dashed #d9b27c;
		z-index: 0;
	}

	.c-stars-tray i {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		border: 1.5px solid #fff;
		background: #e4574f;
		color: #fffdf7;
		font-size: 0.68rem;
		font-style: normal;
		line-height: 1;
		transform: rotate(-8deg);
	}

	.c-stars-tray i:nth-child(2) {
		background: #f5a623;
		transform: rotate(6deg);
	}

	.c-stars-tray i:nth-child(3) {
		background: #5aa9e6;
		transform: rotate(-4deg);
	}

	.c-board {
		position: relative;
		z-index: 2;
		width: min(21rem, 95%);
		margin: 0 auto;
		padding: 0 0.75rem 0.85rem;
		border-radius: 1.1rem;
		border: 2px solid #8a5a30;
		background: linear-gradient(180deg, #b98352 0%, #a06d3f 100%);
		box-shadow:
			0 0.35rem 0 #7f5129,
			0 0.7rem 1.2rem rgba(80, 50, 20, 0.3);
		box-sizing: border-box;
	}

	.c-clip {
		position: absolute;
		top: -1.15rem;
		left: 50%;
		transform: translateX(-50%);
		width: 5.1rem;
		height: 2.15rem;
		border-radius: 0.85rem 0.85rem 0.55rem 0.55rem;
		border: 2px solid #7f93a3;
		background: linear-gradient(180deg, #e9f0f5, #b6c4d0);
		box-shadow:
			inset 0 0.18rem 0.25rem rgba(255, 255, 255, 0.7),
			0 0.22rem 0.4rem rgba(50, 35, 15, 0.28);
		z-index: 5;
	}

	.c-clip i {
		position: absolute;
		left: 50%;
		top: 0.38rem;
		transform: translateX(-50%);
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #6f8496;
		box-shadow: inset 0 2px 2px rgba(0, 0, 0, 0.35);
	}

	.c-paper {
		position: relative;
		margin-top: 1.05rem;
		padding: 0.55rem 0.7rem 1.15rem 1.15rem;
		border-radius: 0.5rem;
		border: 1px solid #e7d9c0;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 1.45rem,
				rgba(120, 160, 200, 0.16) 1.45rem 1.5rem
			),
			#fffdf7;
		box-shadow:
			inset 0 0 0 0.18rem rgba(255, 255, 255, 0.5),
			0 0.15rem 0.3rem rgba(60, 35, 10, 0.18);
		transform: rotate(-0.7deg);
		overflow: hidden;
	}

	.c-paper-head {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		height: 1.55rem;
		padding-bottom: 0.42rem;
		margin-bottom: 0.3rem;
		border-bottom: 2px dashed #e2c69b;
	}

	.c-paper-head i {
		display: block;
		border-radius: 999px;
	}

	.c-paper-head i:nth-child(1) {
		width: 3.4rem;
		height: 0.5rem;
		background: #f5a623;
	}
	.c-paper-head i:nth-child(2) {
		width: 2rem;
		height: 0.42rem;
		background: #8fb6d4;
	}
	.c-paper-head i:nth-child(3) {
		width: 0.72rem;
		height: 0.72rem;
		background: #f4a3a3;
		margin-left: auto;
	}

	.c-ruler {
		position: absolute;
		left: 0.35rem;
		top: 0.95rem;
		bottom: 0.9rem;
		width: 0.45rem;
		border-left: 1.5px solid #d9c4a2;
		background: repeating-linear-gradient(180deg, #c2a476 0 2px, transparent 2px 0.72rem);
		opacity: 0.8;
	}

	.c-figure {
		width: min(11.2rem, 84%);
		margin: 0.15rem auto 0.1rem;
	}

	.c-star {
		position: absolute;
		z-index: 6;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 2.5px solid #fff;
		background: var(--star-color, #f5a623);
		color: #fffdf7;
		font-size: 1rem;
		line-height: 1;
		box-shadow:
			0 0.18rem 0 rgba(90, 55, 15, 0.25),
			0 0 0 1px rgba(90, 55, 15, 0.12);
		transform: translate(-50%, -50%) rotate(var(--rot, 0deg));
		animation: c-star-pop 420ms cubic-bezier(0.3, 1.5, 0.55, 1);
		pointer-events: none;
	}

	@keyframes c-star-pop {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) rotate(var(--rot, 0deg)) scale(1.7);
		}
		65% {
			opacity: 1;
			transform: translate(-50%, -50%) rotate(var(--rot, 0deg)) scale(0.92);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) rotate(var(--rot, 0deg)) scale(1);
		}
	}

	.c-stamp {
		position: absolute;
		right: 1.5rem;
		bottom: 1.25rem;
		z-index: 7;
		display: grid;
		place-items: center;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		border: 3px double #2f8f4a;
		background: rgba(255, 253, 247, 0.86);
		color: #2f8f4a;
		font-size: 1.45rem;
		font-weight: 900;
		line-height: 1;
		opacity: 0;
		transform: rotate(-12deg) scale(1.6);
		pointer-events: none;
	}

	.c-stamp.good {
		border-color: #2f8f4a;
		color: #2f8f4a;
		animation: c-stamp-thump 360ms ease forwards;
	}

	.c-stamp.wrong {
		border-color: #c0392b;
		color: #c0392b;
		animation: c-stamp-thump 300ms ease forwards;
	}

	@keyframes c-stamp-thump {
		0% {
			opacity: 0.15;
			transform: rotate(-12deg) scale(1.75);
		}
		60% {
			opacity: 1;
			transform: rotate(-12deg) scale(0.92);
		}
		100% {
			opacity: 0.95;
			transform: rotate(-12deg) scale(1);
		}
	}

	.c-done-stars {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.15rem 0 0.85rem;
	}

	.c-done-stars span {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		border: 2px solid #fff;
		background: var(--star-color, #f5a623);
		color: #fffdf7;
		font-size: 1rem;
		box-shadow: 0 0.18rem 0 rgba(90, 55, 15, 0.22);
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
		.a-chart,
		.a-plant,
		.a-shelf,
		.a-cross,
		.c-pen,
		.c-stars-tray {
			display: none;
		}
		.a-frame {
			padding: 0.75rem 0.6rem 0.65rem;
		}
		.a-figure {
			width: min(11rem, 86%);
		}
		.b-table {
			padding: 0.65rem 0.6rem 0.55rem;
		}
		.b-figure {
			width: min(10.6rem, 76%);
		}
		.c-board {
			padding: 0 0.45rem 0.6rem;
		}
		.c-paper {
			padding: 0.5rem 0.45rem 1rem 0.85rem;
		}
		.c-figure {
			width: min(10.2rem, 84%);
		}
		.c-stamp {
			right: 0.6rem;
			bottom: 0.6rem;
			width: 2.6rem;
			height: 2.6rem;
			font-size: 1.2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.b-sweep,
		.b-found,
		.b-lost,
		.c-star,
		.c-stamp.good,
		.c-stamp.wrong,
		.bp-burst {
			animation: none;
		}
		.bp-burst {
			display: none;
		}
	}
</style>
