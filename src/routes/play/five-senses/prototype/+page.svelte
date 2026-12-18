<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Five senses redesign, round 2 (Sense Squad iterations).
	 * The user picked A — Sense Squad in round 1; this round keeps the sorting
	 * mechanic (drag/tap the cue to the matching sense buddy) and prototypes three
	 * interaction + sticker/UI iterations over the same four demo boards, now with
	 * realistic 3D film `senses.*` cue stickers:
	 *   A Golden playroom        — sunlit playroom, die-cut cue sticker on the easel,
	 *                              wooden sense buddies + bowls, drag or tap.
	 *   B Picnic blanket sort    — park picnic blanket, cue on a plate, woven sense
	 *                              baskets with lift-up lids, drag or tap.
	 *   C Sense Squad characters — pastel clubhouse, kawaii sense characters; tap the cue
	 *                              to pick it up then tap a character (or drag), flying
	 *                              sticker collection with hearts.
	 * Switch with tabs, the dev-only floating switcher or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { SenseCue, SenseId } from '#lib/five-senses.js';
	import {
		ALL_CUES,
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		SENSE_META,
		TOTAL_DEMO_BOARDS,
		cueArtKey,
		cueSticker,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIterationKey
	} from '#lib/five-senses-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import SenseIcon from './SenseIcon.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const FLIGHT_MS = 480;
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
	const backHref = $derived(localizeHref('/play/five-senses', { locale }));

	function senseLabel(sense: SenseId): string {
		if (sense === 'see') return m.senses_see();
		if (sense === 'hear') return m.senses_hear();
		if (sense === 'smell') return m.senses_smell();
		if (sense === 'taste') return m.senses_taste();
		return m.senses_touch();
	}

	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	// ── Timers ───────────────────────────────────────────────────────────────
	const timers = new Set<ReturnType<typeof setTimeout>>();
	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			fn();
		}, ms);
		timers.add(timer);
	}
	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	// ── Shared Sense Squad engine ───────────────────────────────────────────
	interface ChFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		size: number;
		cue: SenseCue;
	}
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<SenseId | null>(null);
	let right = $state<SenseId | null>(null);
	let paired = $state(false);
	let misses = $state(0);
	let collected = $state<Record<SenseId, SenseCue[]>>({
		see: [],
		hear: [],
		smell: [],
		taste: [],
		touch: []
	});
	let picked = $state(false);
	let flight = $state<ChFlight | null>(null);
	let stageEl = $state<HTMLDivElement | undefined>(undefined);

	let dragActive = $state(false);
	let hover = $state<SenseId | null>(null);
	let ghost = $state<{ x: number; y: number } | null>(null);
	let pointerId = -1;
	let startX = 0;
	let startY = 0;
	let moved = false;

	const current = $derived(done ? null : (DEMO_BOARDS[board] ?? null));

	function resetDrag(): void {
		pointerId = -1;
		moved = false;
		dragActive = false;
		hover = null;
		ghost = null;
	}
	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		paired = false;
		misses = 0;
		collected = { see: [], hear: [], smell: [], taste: [], touch: [] };
		picked = false;
		flight = null;
		resetDrag();
	}
	function addCollected(sense: SenseId, cue: SenseCue): void {
		collected = { ...collected, [sense]: [...collected[sense], cue] };
	}
	function advance(): void {
		pips = pips.map((complete, index) => (index === board ? true : complete));
		feedback = null;
		wrong = null;
		right = null;
		paired = false;
		picked = false;
		flight = null;
		resetDrag();
		if (board + 1 >= DEMO_BOARDS.length) done = true;
		else board += 1;
	}
	function resolve(sense: SenseId): void {
		if (done || feedback !== null || !current) return;
		picked = false;
		const cue = current.cue;
		if (sense === current.answer) {
			wrong = null;
			right = sense;
			feedback = 'correct';
			if (iteration === 'C') {
				paired = false;
				if (reducedMotion() || !stageEl) {
					paired = true;
					addCollected(sense, cue);
				} else {
					const cueEl = stageEl.querySelector<HTMLElement>('.ch-cue-art');
					const targetEl = stageEl.querySelector<HTMLElement>(
						`.ch-friend[data-sense="${sense}"] .ch-body`
					);
					if (cueEl && targetEl) {
						const sr = stageEl.getBoundingClientRect();
						const fr = cueEl.getBoundingClientRect();
						const tr = targetEl.getBoundingClientRect();
						const dx = tr.left + tr.width / 2 - (fr.left + fr.width / 2);
						const dy = tr.top + tr.height / 2 - (fr.top + fr.height / 2);
						flight = {
							x: fr.left - sr.left + fr.width / 2,
							y: fr.top - sr.top + fr.height / 2,
							dx,
							dy,
							hx: dx / 2,
							hy: dy / 2 - 26,
							size: fr.width,
							cue
						};
						later(FLIGHT_MS, () => {
							paired = true;
							flight = null;
							addCollected(sense, cue);
						});
					} else {
						paired = true;
						addCollected(sense, cue);
					}
				}
			} else {
				paired = true;
				addCollected(sense, cue);
			}
			later(ADVANCE_MS, advance);
		} else {
			right = null;
			paired = false;
			flight = null;
			wrong = sense;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}
	function onPointerDown(event: PointerEvent): void {
		if (done || feedback !== null || !current) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		moved = false;
		dragActive = false;
		hover = null;
		ghost = null;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function onPointerMove(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		if (!moved) {
			if (Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
			moved = true;
			dragActive = true;
			picked = false;
		}
		ghost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const target = under?.closest?.('[data-drop-sense]') as HTMLElement | null;
		hover = target ? (target.getAttribute('data-drop-sense') as SenseId) : null;
	}
	function onPointerUp(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		const wasMoved = moved;
		const over = hover;
		pointerId = -1;
		moved = false;
		dragActive = false;
		hover = null;
		ghost = null;
		if (wasMoved) {
			if (over) resolve(over);
		} else if (iteration === 'C' && feedback === null && !done) {
			picked = !picked;
		}
	}
	function onPointerCancel(event: PointerEvent): void {
		if (pointerId === -1 || event.pointerId !== pointerId) return;
		resetDrag();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeIterationKey): void {
		if (key !== iteration) {
			iteration = key;
			start();
		}
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}
	function cycleVariant(delta: number): void {
		const index = ITERATION_ORDER.indexOf(iteration);
		const next = ITERATION_ORDER[(index + delta + ITERATION_ORDER.length) % ITERATION_ORDER.length];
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
		clearTimers();
	});

	const statePanel = $derived.by(() => {
		let choice = right ? senseLabel(right) : wrong ? senseLabel(wrong) : '—';
		let result: string = done ? 'done' : (feedback ?? 'idle');
		if (!done && dragActive) {
			result = 'dragging';
			choice = hover ? `drag → ${senseLabel(hover)}` : '—';
		} else if (!done && feedback === null && picked) {
			result = 'picked';
		}
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			cue: done || !current ? '—' : current.cue,
			choice,
			result,
			misses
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
	<title>Lumi — Five senses redesign round 2 (Sense Squad iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.senses_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 · not shipped</span>
		<h1>Five senses — Sense Squad iterations</h1>
		<p>
			Chosen mechanic: <strong>A — Sense Squad</strong> (round 1). Learning goal:
			<strong>See a cue. Tap which sense.</strong>
			Three interaction + sticker/UI iterations over the same four demo boards (drum → hear, flower →
			smell, cookie → taste, ice → touch; 2 → 3 → 4 → 5 sense buddies), now using realistic 3D film die-cut
			stickers: <strong>8 new masters</strong> — <code>senses.rainbow</code>,
			<code>senses.book</code>, <code>senses.drum</code>, <code>senses.bell</code>,
			<code>senses.flower</code>, <code>senses.cookie</code>, <code>senses.ice</code> and
			<code>senses.soft</code>
			(seeds 20101–20108). <strong>A Golden playroom</strong>
			is a sunlit playroom with a beam of light, potted plant, toy blocks, braided rug and bunting, the
			die-cut cue sticker on a wooden easel and wooden sense buddies with bowls — drag the sticker onto
			a buddy (or its bowl) or simply tap a buddy. <strong>B Picnic blanket sort</strong> moves the
			sort outside: sunny park, gingham picnic blanket, the cue sticker on a cream plate and 2–5
			woven sense baskets whose lids lift on hover — drop the sticker into the right basket (or tap
			it). <strong>C Sense Squad characters</strong>
			turns the buddies into kawaii sense characters in a pastel clubhouse: tap the cue sticker to pick
			it up, then tap a character (or drag it straight over) and watch the sticker fly into that character's
			tray with hearts and sparkles. Play all three (tabs, the bottom pill, ←/→ or
			<code>?variant=A|B|C</code>), then pick one. The generated stickers are shown in the tray
			below; batch <code>senses</code> is pending approval in
			<code>art/stickers/senses/sources.json</code>.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Five senses Sense Squad iterations">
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
			{#if done}
				<div class="proto-done">
					<Confetti />
					<span class="proto-done-mark" aria-hidden="true">✓</span>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else if current}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.senses_prompt()}</h2>
				<p class="proto-sub">{active.subtitle}</p>

				{#if iteration === 'A'}
					<div class="gp-stage" data-feedback={feedback ?? ''}>
						<span class="gp-beam" aria-hidden="true"></span>
						<span class="gp-wallpaper" aria-hidden="true"></span>
						<span class="gp-bunting" aria-hidden="true">
							{#each [0, 1, 2, 3, 4, 5] as flag (flag)}<i></i>{/each}
						</span>
						<span class="gp-floor" aria-hidden="true"></span>
						<span class="gp-rug" aria-hidden="true"></span>
						<span class="gp-plant" aria-hidden="true">
							<i class="pot"></i><i class="leaf l1"></i><i class="leaf l2"></i><i class="leaf l3"
							></i>
						</span>
						<span class="gp-toys" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="gp-easel">
							<div
								class="gp-cue-card"
								class:lifted={dragActive}
								class:gone={feedback === 'correct' && right !== null}
								role="img"
								aria-label={current.cue}
								onpointerdown={onPointerDown}
							>
								<img class="cue-sticker" src={cueSticker(current.cue)} alt="" draggable="false" />
								<span class="gp-cue-q" aria-hidden="true">?</span>
							</div>
							<span class="gp-easel-shelf" aria-hidden="true"></span>
							<span class="gp-easel-leg l" aria-hidden="true"></span>
							<span class="gp-easel-leg r" aria-hidden="true"></span>
						</div>
						<div class="gp-squad cols-{current.senses.length}">
							{#each current.senses as sense, index (sense)}
								<div class="gp-seat-wrap" data-drop-sense={sense}>
									<button
										class="gp-seat"
										class:hot={dragActive && hover === sense}
										class:good={feedback === 'correct' && right === sense}
										class:wrong={feedback === 'wrong' && wrong === sense}
										data-sense={sense}
										type="button"
										disabled={feedback === 'correct'}
										aria-label={senseLabel(sense)}
										onclick={() => resolve(sense)}
									>
										<span
											class="gp-buddy"
											style={`--sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
										>
											<SenseIcon {sense} />
											{#if paired && feedback === 'correct' && right === sense}
												{@render burstAt(50, 50)}
											{/if}
										</span>
										<span class="gp-label">{senseLabel(sense)}</span>
									</button>
									<div
										class="gp-tray"
										class:glow={dragActive && hover === sense}
										aria-hidden="true"
									>
										<span class="gp-tray-bowl"></span>
										{#each collected[sense] as collectedCue, hi (hi)}
											<span class="gp-mini">
												<img
													class="mini-sticker"
													src={cueSticker(collectedCue)}
													alt=""
													draggable="false"
												/>
											</span>
										{/each}
									</div>
								</div>
							{/each}
						</div>
					</div>
				{:else if iteration === 'B'}
					<div class="pc-stage" data-feedback={feedback ?? ''}>
						<span class="pc-sky" aria-hidden="true"></span>
						<span class="pc-sun" aria-hidden="true"></span>
						<span class="pc-cloud c1" aria-hidden="true"></span>
						<span class="pc-cloud c2" aria-hidden="true"></span>
						<span class="pc-cloud c3" aria-hidden="true"></span>
						<span class="pc-hill h1" aria-hidden="true"></span>
						<span class="pc-hill h2" aria-hidden="true"></span>
						<span class="pc-bush b1" aria-hidden="true"></span>
						<span class="pc-bush b2" aria-hidden="true"></span>
						<span class="pc-blanket" aria-hidden="true"></span>
						<span class="pc-flower f1" aria-hidden="true"></span>
						<span class="pc-flower f2" aria-hidden="true"></span>
						<span class="pc-fly f3" aria-hidden="true"></span>
						<div class="pc-cue-zone">
							<div
								class="pc-plate"
								class:lifted={dragActive}
								class:gone={feedback === 'correct' && right !== null}
								role="img"
								aria-label={current.cue}
								onpointerdown={onPointerDown}
							>
								<img class="cue-sticker" src={cueSticker(current.cue)} alt="" draggable="false" />
								<span class="pc-cue-q" aria-hidden="true">?</span>
							</div>
						</div>
						<div class="pc-baskets cols-{current.senses.length}">
							{#each current.senses as sense, index (sense)}
								<div class="pc-basket-wrap" data-drop-sense={sense}>
									<div class="pc-items" aria-hidden="true">
										{#each collected[sense] as collectedCue, hi (hi)}
											<span class="pc-mini">
												<img
													class="mini-sticker"
													src={cueSticker(collectedCue)}
													alt=""
													draggable="false"
												/>
											</span>
										{/each}
									</div>
									<button
										class="pc-basket"
										class:hot={dragActive && hover === sense}
										class:good={feedback === 'correct' && right === sense}
										class:wrong={feedback === 'wrong' && wrong === sense}
										data-sense={sense}
										type="button"
										disabled={feedback === 'correct'}
										aria-label={senseLabel(sense)}
										onclick={() => resolve(sense)}
									>
										<span class="pc-handle" aria-hidden="true"></span>
										<span
											class="pc-body"
											style={`--sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
										>
											<span class="pc-tag"><SenseIcon {sense} /></span>
											<span class="pc-lid" aria-hidden="true"></span>
										</span>
										{#if paired && feedback === 'correct' && right === sense}
											{@render burstAt(50, 46)}
										{/if}
									</button>
									<span class="pc-label">{senseLabel(sense)}</span>
								</div>
							{/each}
						</div>
					</div>
				{:else}
					<div class="ch-stage" data-feedback={feedback ?? ''} bind:this={stageEl}>
						<span class="ch-glow" aria-hidden="true"></span>
						<span class="ch-dots" aria-hidden="true"></span>
						<span class="ch-floorline" aria-hidden="true"></span>
						<span class="ch-star s1" aria-hidden="true"></span>
						<span class="ch-star s2" aria-hidden="true"></span>
						<span class="ch-star s3" aria-hidden="true"></span>
						<div class="ch-cue-zone">
							<button
								class="ch-cue"
								class:picked
								class:gone={feedback === 'correct' && right !== null}
								type="button"
								aria-label={`${current.cue} — tap to pick up or drag`}
								onpointerdown={onPointerDown}
							>
								<span class="ch-cue-art">
									<img class="cue-sticker" src={cueSticker(current.cue)} alt="" draggable="false" />
								</span>
								<span class="ch-cue-q" aria-hidden="true">?</span>
								<i class="ch-cue-shine" aria-hidden="true"></i>
							</button>
							<span class="ch-pick-hint" class:picked-hint={picked}>
								{picked ? 'Now tap a buddy!' : 'Tap or drag'}
							</span>
						</div>
						<div
							class="ch-friends cols-{current.senses.length}"
							class:picking={picked && feedback === null}
						>
							{#each current.senses as sense, index (sense)}
								<div class="ch-wrap" data-drop-sense={sense}>
									<button
										class="ch-friend"
										class:hot={dragActive && hover === sense}
										class:good={feedback === 'correct' && right === sense}
										class:wrong={feedback === 'wrong' && wrong === sense}
										data-sense={sense}
										type="button"
										disabled={feedback === 'correct'}
										aria-label={senseLabel(sense)}
										onclick={() => resolve(sense)}
									>
										<span
											class="ch-body"
											style={`--sense:${SENSE_META[sense].color}; --soft:${SENSE_META[sense].soft}; --ring:${SENSE_META[sense].ring};`}
										>
											<span class="ch-eyes" aria-hidden="true"><i></i><i></i></span>
											<span class="ch-smile" aria-hidden="true"></span>
											<span class="ch-belly"><SenseIcon {sense} /></span>
											<span class="ch-foot l" aria-hidden="true"></span>
											<span class="ch-foot r" aria-hidden="true"></span>
											{#if paired && feedback === 'correct' && right === sense}
												{@render burstAt(50, 50)}
												<span class="ch-heart h1" aria-hidden="true">♥</span>
												<span class="ch-heart h2" aria-hidden="true">♥</span>
											{/if}
										</span>
										<span class="ch-name">{senseLabel(sense)}</span>
									</button>
									<div class="ch-tray" aria-hidden="true">
										{#each collected[sense] as collectedCue, hi (hi)}
											<span class="ch-mini">
												<img
													class="mini-sticker"
													src={cueSticker(collectedCue)}
													alt=""
													draggable="false"
												/>
											</span>
										{/each}
									</div>
								</div>
							{/each}
						</div>
						{#if flight}
							<span
								class="ch-fly"
								style={`left:${flight.x}px; top:${flight.y}px; width:${flight.size}px; height:${flight.size}px; --ch-dx:${flight.dx}px; --ch-dy:${flight.dy}px; --ch-hx:${flight.hx}px; --ch-hy:${flight.hy}px;`}
								aria-hidden="true"
							>
								<img class="cue-sticker" src={cueSticker(flight.cue)} alt="" draggable="false" />
							</span>
						{/if}
					</div>
				{/if}

				<p
					class="feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					data-feedback={feedback ?? ''}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
				</p>
				<div class="bp-pips pips-{iteration}" aria-hidden="true">
					{#each pips as full, index (index)}
						<span class="bp-pip" class:full></span>
					{/each}
				</div>
			{/if}
		</div>

		<aside class="proto-state" aria-live="polite">
			<h3>Prototype state</h3>
			<dl>
				<div>
					<dt>Iteration</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Realistic stickers generated for this round">
		<h2>
			Stickers in this round
			<small>8 new masters (seeds 20101–20108) — pending approval</small>
		</h2>
		<div class="tray-grid">
			{#each ALL_CUES as cue (cue)}
				<figure class="tray-item" data-cue={cue}>
					<span class="tray-art">
						<img src={cueSticker(cue)} alt={cue} draggable="false" />
					</span>
					<figcaption>
						<code>{cueArtKey(cue)}</code>
						<small>new</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if ghost && dragActive && current}
	<span
		class={`drag-ghost ghost-${iteration}`}
		style={`left:${ghost.x}px; top:${ghost.y}px;`}
		aria-hidden="true"
	>
		<img class="cue-sticker" src={cueSticker(current.cue)} alt="" draggable="false" />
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
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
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

	/* ── Sticker tray ─────────────────────────────────────────────────────── */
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

	.tray-grid {
		display: grid;
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.tray-item {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.tray-art {
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: repeating-conic-gradient(#f3ecdf 0% 25%, #fffdf7 0% 50%) 50% / 1rem 1rem;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
	}

	.tray-art img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		filter: drop-shadow(0 2px 2px rgba(50, 30, 15, 0.16));
	}

	.tray-item figcaption {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		line-height: 1.15;
		text-align: center;
	}

	.tray-item figcaption code {
		font-size: 0.64rem;
		background: transparent;
		padding: 0;
		color: #5a3b24;
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.tray-item figcaption small {
		font-size: 0.58rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #3f8f42;
	}

	/* ── shared sticker images, sparks + pips ─────────────────────────────── */
	.cue-sticker {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		filter: drop-shadow(0 2px 2px rgba(50, 30, 15, 0.18));
	}

	.mini-sticker {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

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
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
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
		border-radius: 0.4rem;
		border: 2px dashed #e4b5ac;
		background: #fff6ef;
	}

	.pips-B .bp-pip.full {
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.32) 0 4px, transparent 4px 8px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.32) 0 4px, transparent 4px 8px), #fff8ec;
		border: 2px solid #d97a70;
		box-shadow: 0 0.14rem 0 rgba(150, 70, 50, 0.22);
		transform: rotate(-2deg) scale(1.05);
	}

	.pips-B .bp-pip.full::before {
		content: '✓';
		color: #b7372d;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-C .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #c9b0dd;
		background: #fbf5ff;
	}

	.pips-C .bp-pip.full {
		background: radial-gradient(circle at 40% 35%, #f3e1ff, #c79be6 70%, #a97ad0);
		border: 2px solid #8e5bb8;
		box-shadow: 0 0.14rem 0 rgba(90, 50, 120, 0.25);
		transform: scale(1.06);
	}

	.pips-C .bp-pip.full::before {
		content: '★';
		color: #fffdf7;
		font-size: 0.82rem;
		font-weight: 900;
	}

	/* drag ghost (shared, per-iteration frame) ----------------------------- */
	.drag-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.55rem;
		box-sizing: border-box;
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
	}

	.drag-ghost.ghost-A {
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
	}

	.drag-ghost.ghost-B {
		padding: 0.75rem;
		border-radius: 50%;
		border: 3px solid #e3cfae;
		background: radial-gradient(circle at 50% 42%, #ffffff 0 55%, #f6efe2 78%, #e8dcc6 100%);
		box-shadow:
			inset 0 0 0 0.25rem #fffdf7,
			0 0.7rem 1.2rem rgba(60, 45, 20, 0.3);
	}

	.drag-ghost.ghost-C {
		padding: 0.75rem;
		border-radius: 50%;
		border: 3px solid #ffffff;
		background: radial-gradient(circle at 50% 42%, #ffffff 0%, #eef6ff 70%, #e4ecff 100%);
		box-shadow:
			0 0 0 2px #c9b6ef,
			0 0.7rem 1.2rem rgba(60, 45, 20, 0.28);
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   A — Golden playroom
	   ═══════════════════════════════════════════════════════════════════════ */
	.gp-stage {
		position: relative;
		min-height: 30rem;
		padding: 1.4rem 1rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #d9b280;
		background: linear-gradient(180deg, #fff4e0 0%, #ffe7c2 60%, #e8c48c 60%, #dcb277 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.gp-beam {
		position: absolute;
		top: -18%;
		right: 4%;
		width: 46%;
		height: 110%;
		background: linear-gradient(120deg, rgba(255, 249, 220, 0.65), transparent 64%);
		transform: rotate(16deg);
		pointer-events: none;
		z-index: 0;
	}

	.gp-wallpaper {
		position: absolute;
		inset: 0 0 40% 0;
		background:
			radial-gradient(circle at 12% 24%, rgba(255, 255, 255, 0.55) 0 0.34rem, transparent 0.4rem),
			radial-gradient(circle at 64% 58%, rgba(255, 255, 255, 0.45) 0 0.3rem, transparent 0.36rem),
			repeating-linear-gradient(
				90deg,
				rgba(217, 178, 128, 0.16) 0 1.6rem,
				transparent 1.6rem 3.2rem
			);
		pointer-events: none;
		z-index: 0;
	}

	.gp-bunting {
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

	.gp-bunting::before {
		content: '';
		position: absolute;
		left: 3%;
		right: 3%;
		top: 0;
		height: 0.12rem;
		border-radius: 999px;
		background: #c9a26b;
	}

	.gp-bunting i {
		display: block;
		width: 1.05rem;
		height: 1.25rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f4a3c0;
	}

	.gp-bunting i:nth-child(2) {
		background: #ffd66e;
	}

	.gp-bunting i:nth-child(3) {
		background: #a9dff0;
	}

	.gp-bunting i:nth-child(4) {
		background: #a8d98e;
	}

	.gp-bunting i:nth-child(5) {
		background: #d9b0e8;
	}

	.gp-bunting i:nth-child(6) {
		background: #f5b48a;
	}

	.gp-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 40%;
		background:
			repeating-linear-gradient(90deg, rgba(120, 75, 30, 0.12) 0 0.14rem, transparent 0.14rem 5rem),
			linear-gradient(180deg, rgba(255, 244, 224, 0.25), transparent 40%);
		pointer-events: none;
		z-index: 0;
	}

	.gp-rug {
		position: absolute;
		left: 50%;
		bottom: 2.4rem;
		width: min(30rem, 90%);
		height: 8.2rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 42%,
				rgba(245, 166, 35, 0.28) 42% 50%,
				transparent 50% 62%,
				rgba(90, 159, 138, 0.3) 62% 68%,
				transparent 68%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.2) 0 12deg,
				transparent 12deg 24deg
			),
			#f7d6a4;
		box-shadow: 0 0.28rem 0.5rem rgba(90, 60, 25, 0.18);
		pointer-events: none;
		z-index: 0;
	}

	.gp-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 1.5rem;
		width: 3.6rem;
		height: 4.2rem;
		pointer-events: none;
		z-index: 1;
	}

	.gp-plant .pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #d9875e, #b9633f);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.25);
	}

	.gp-plant .leaf {
		position: absolute;
		left: 50%;
		bottom: 1.2rem;
		width: 0.95rem;
		height: 2.1rem;
		border-radius: 999px 999px 0.36rem 0.36rem;
		background: linear-gradient(180deg, #7fbf6a, #4f9a4a);
		transform-origin: bottom center;
	}

	.gp-plant .l1 {
		transform: translateX(-50%) rotate(-34deg);
	}

	.gp-plant .l2 {
		height: 2.45rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.gp-plant .l3 {
		transform: translateX(-50%) rotate(34deg);
	}

	.gp-toys {
		position: absolute;
		right: 1.2rem;
		bottom: 1.6rem;
		width: 4rem;
		height: 2.1rem;
		display: flex;
		align-items: flex-end;
		gap: 0.24rem;
		border-bottom: 0.22rem solid #b9814b;
		padding: 0 0.2rem;
		box-sizing: border-box;
		pointer-events: none;
		z-index: 1;
	}

	.gp-toys i {
		display: block;
		border-radius: 0.22rem 0.22rem 0 0;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.4);
	}

	.gp-toys i:nth-child(1) {
		width: 0.95rem;
		height: 1.4rem;
		background: #f4a3a3;
	}

	.gp-toys i:nth-child(2) {
		width: 1.15rem;
		height: 1rem;
		background: #8ec9ec;
	}

	.gp-toys i:nth-child(3) {
		width: 0.85rem;
		height: 1.65rem;
		background: #ffd66e;
	}

	.gp-easel {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin: 0.95rem auto 0.4rem;
	}

	.gp-cue-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.2rem;
		height: 8.2rem;
		padding: 0.95rem;
		border-radius: 1.2rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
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

	.gp-cue-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.gp-cue-card.gone {
		opacity: 0;
		transform: scale(0.72);
	}

	.gp-cue-q {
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

	.gp-easel-shelf {
		position: relative;
		z-index: 3;
		width: 9.6rem;
		height: 0.5rem;
		margin-top: -0.05rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
	}

	.gp-easel-leg {
		position: absolute;
		top: 100%;
		width: 0.45rem;
		height: 3.2rem;
		border-radius: 0.22rem;
		background: linear-gradient(#b87a40, #9a6434);
		z-index: 1;
	}

	.gp-easel-leg.l {
		left: 24%;
		transform: rotate(9deg);
		transform-origin: top center;
	}

	.gp-easel-leg.r {
		right: 24%;
		transform: rotate(-9deg);
		transform-origin: top center;
	}

	.gp-squad {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: clamp(0.35rem, 1.9vw, 1.1rem);
		width: 100%;
		margin-top: 2.7rem;
	}

	.gp-seat-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		width: 5.2rem;
	}

	.gp-seat {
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

	.gp-seat:disabled {
		cursor: default;
	}

	.gp-seat:focus-visible .gp-buddy {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.gp-buddy {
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

	.gp-buddy :global(svg) {
		width: 100%;
		height: 100%;
	}

	.gp-label {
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

	.gp-seat.hot .gp-buddy {
		border-color: #f5a623;
		transform: translateY(-0.28rem) scale(1.07);
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.38),
			0 0.4rem 0.9rem rgba(245, 166, 35, 0.35);
	}

	.gp-seat.hot .gp-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.gp-seat.good .gp-buddy {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.28);
		animation: gp-hop 420ms ease;
	}

	.gp-seat.good .gp-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.gp-seat.wrong .gp-buddy {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.28rem 0 rgba(150, 50, 45, 0.25);
		animation: gp-shake 420ms ease;
	}

	.gp-seat.wrong .gp-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.gp-tray {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.12rem;
		width: 4.9rem;
		min-height: 1.85rem;
		padding: 0 0.25rem 0.28rem;
	}

	.gp-tray-bowl {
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
		transition:
			border-color 160ms ease,
			box-shadow 180ms ease;
	}

	.gp-tray.glow .gp-tray-bowl {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.36),
			inset 0 0.12rem 0 rgba(255, 240, 210, 0.45);
	}

	.gp-mini {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0.12rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		box-shadow: 0 0.12rem 0.2rem rgba(90, 60, 25, 0.22);
		animation: mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		box-sizing: border-box;
	}

	@keyframes gp-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes gp-shake {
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

	@keyframes mini-pop {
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
	   B — Picnic blanket sort
	   ═══════════════════════════════════════════════════════════════════════ */
	.pc-stage {
		position: relative;
		min-height: 30rem;
		padding: 1.25rem 1rem 1.3rem;
		border-radius: 1.35rem;
		border: 1px solid #9fc6d8;
		background: linear-gradient(180deg, #bfe6fb 0%, #e9f6ff 44%, #d5efbb 44%, #a9d98f 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.pc-sky {
		position: absolute;
		inset: 0 0 56% 0;
		background: radial-gradient(circle at 18% 28%, rgba(255, 255, 255, 0.65), transparent 45%);
		pointer-events: none;
		z-index: 0;
	}

	.pc-sun {
		position: absolute;
		right: 1.15rem;
		top: 0.9rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff0b8, #ffd66e 60%, #f5b83a);
		box-shadow:
			0 0 0 0.55rem rgba(255, 214, 110, 0.32),
			0 0 1.6rem rgba(255, 206, 90, 0.45);
		pointer-events: none;
		z-index: 0;
	}

	.pc-cloud {
		position: absolute;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		pointer-events: none;
		z-index: 0;
	}

	.pc-cloud::before,
	.pc-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.22rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.pc-cloud::before {
		left: 18%;
		width: 1.4rem;
		height: 1.4rem;
	}

	.pc-cloud::after {
		left: 46%;
		width: 1.75rem;
		height: 1.75rem;
	}

	.pc-cloud.c1 {
		left: 6%;
		top: 1.1rem;
		width: 4rem;
	}

	.pc-cloud.c2 {
		right: 26%;
		top: 2.3rem;
		width: 2.8rem;
		height: 0.88rem;
		opacity: 0.78;
	}

	.pc-cloud.c3 {
		left: 32%;
		top: 0.75rem;
		width: 2.2rem;
		height: 0.7rem;
		opacity: 0.68;
	}

	.pc-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
		z-index: 0;
	}

	.pc-hill.h1 {
		left: -18%;
		bottom: 44%;
		width: 66%;
		height: 20%;
		background: radial-gradient(circle at 50% 30%, #c2e8aa, #b0dd96);
	}

	.pc-hill.h2 {
		right: -20%;
		bottom: 44%;
		width: 74%;
		height: 22%;
		background: radial-gradient(circle at 50% 30%, #aadb90, #96cc7e);
	}

	.pc-bush {
		position: absolute;
		border-radius: 999px 999px 0 0;
		pointer-events: none;
		z-index: 0;
	}

	.pc-bush.b1 {
		left: 4%;
		bottom: 43.5%;
		width: 4.2rem;
		height: 1.4rem;
		background: #6cae66;
	}

	.pc-bush.b2 {
		right: 5%;
		bottom: 43.5%;
		width: 3rem;
		height: 1.15rem;
		background: #7aba70;
	}

	.pc-blanket {
		position: absolute;
		left: 50%;
		bottom: 4%;
		width: 94%;
		height: 48%;
		transform: translateX(-50%) rotate(-1.2deg);
		border-radius: 1.4rem;
		border: 2px solid #efd7b6;
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.2) 0 1.3rem, transparent 1.3rem 2.6rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.2) 0 1.3rem, transparent 1.3rem 2.6rem),
			#fff8ec;
		box-shadow:
			0 0.4rem 0.8rem rgba(70, 50, 20, 0.18),
			inset 0 0 0 0.3rem rgba(255, 255, 255, 0.5);
		pointer-events: none;
		z-index: 0;
	}

	.pc-flower,
	.pc-fly {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
		z-index: 0;
	}

	.pc-flower::after,
	.pc-fly::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.18rem;
		height: 0.18rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.pc-flower.f1 {
		left: 7%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.pc-flower.f2 {
		right: 8%;
		bottom: 11%;
	}

	.pc-fly.f3 {
		left: 20%;
		top: 26%;
		width: 0.42rem;
		height: 0.32rem;
		border-radius: 60% 60% 50% 50%;
		background: #f6a3c0;
		box-shadow: 0.32rem 0 0 #f8c04b;
		animation: pc-flutter 2.4s ease-in-out infinite alternate;
	}

	.pc-fly.f3::after {
		content: none;
	}

	@keyframes pc-flutter {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		100% {
			transform: translate(0.35rem, -0.3rem) rotate(8deg);
		}
	}

	.pc-cue-zone {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		margin: 0.15rem auto 0.35rem;
	}

	.pc-plate {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.4rem;
		height: 8.4rem;
		padding: 1.15rem;
		border-radius: 50%;
		border: 3px solid #e3cfae;
		background: radial-gradient(circle at 50% 42%, #ffffff 0 55%, #f6efe2 78%, #e8dcc6 100%);
		box-shadow:
			inset 0 0 0 0.32rem #fffdf7,
			0 0.32rem 0 #c9b590,
			0 0.55rem 0.9rem rgba(80, 60, 30, 0.2);
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
	}

	.pc-plate.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.pc-plate.gone {
		opacity: 0;
		transform: scale(0.72);
	}

	.pc-cue-q {
		position: absolute;
		right: 0;
		top: 0;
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

	.pc-baskets {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		flex-wrap: wrap;
		gap: 0.55rem clamp(0.3rem, 1.9vw, 1.2rem);
		width: 100%;
		margin-top: 2.6rem;
	}

	.pc-basket-wrap {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 2.05rem;
	}

	.pc-items {
		position: absolute;
		left: 50%;
		top: 0.3rem;
		transform: translateX(-50%);
		display: flex;
		gap: 0.06rem;
		z-index: 1;
	}

	.pc-mini {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0.1rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 1.5px solid #e3cfae;
		box-shadow: 0 0.12rem 0.2rem rgba(90, 60, 25, 0.22);
		animation: mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		box-sizing: border-box;
	}

	.pc-basket {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		z-index: 2;
	}

	.pc-basket:disabled {
		cursor: default;
	}

	.pc-basket:focus-visible .pc-body {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.pc-handle {
		position: absolute;
		left: 50%;
		top: -1.55rem;
		width: 2.9rem;
		height: 2.1rem;
		border: 0.4rem solid #b57f45;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
		transform: translateX(-50%);
		z-index: 0;
		box-sizing: border-box;
	}

	.pc-body {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		width: 4.8rem;
		height: 4.2rem;
		padding: 0.5rem 0.45rem 0.3rem;
		border-radius: 0.55rem 0.55rem 1.15rem 1.15rem;
		border: 2.5px solid #9a6a3a;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 235, 200, 0.34) 0 0.3rem,
				transparent 0.3rem 0.6rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.26) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(#d9a35e, #c58a46);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 240, 210, 0.35),
			0 0.28rem 0 rgba(90, 55, 20, 0.24),
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.16);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.pc-lid {
		position: absolute;
		left: -0.18rem;
		right: -0.18rem;
		top: -0.48rem;
		height: 1.05rem;
		border-radius: 999px;
		border: 2.5px solid #9a6a3a;
		background: linear-gradient(#e6b77c, #c98f4e);
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 240, 210, 0.5),
			0 0.14rem 0.2rem rgba(90, 55, 20, 0.25);
		transform-origin: 10% 100%;
		transition:
			transform 220ms ease,
			border-color 180ms ease;
		box-sizing: border-box;
		z-index: 2;
	}

	.pc-tag {
		position: relative;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
		padding: 0.34rem;
		border-radius: 50%;
		border: 2.5px solid var(--ring);
		background: radial-gradient(circle at 50% 35%, #fffdf7, var(--soft));
		box-shadow:
			inset 0 0 0 2px #ffffff,
			0 0.15rem 0.25rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
	}

	.pc-tag :global(svg) {
		width: 100%;
		height: 100%;
	}

	.pc-basket.hot .pc-body {
		border-color: #f5a623;
		transform: translateY(-0.18rem) scale(1.04);
		box-shadow:
			0 0 0 0.32rem rgba(245, 166, 35, 0.38),
			0 0.35rem 0.8rem rgba(245, 166, 35, 0.3);
	}

	.pc-basket.hot .pc-lid {
		transform: rotate(-26deg) translateY(-0.08rem);
		border-color: #f5a623;
	}

	.pc-basket.good .pc-body {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.28rem 0 rgba(60, 120, 60, 0.28);
		animation: pc-hop 420ms ease;
	}

	.pc-basket.good .pc-lid {
		transform: rotate(-34deg) translateY(-0.14rem);
		border-color: #4f9f4a;
	}

	.pc-basket.wrong .pc-body {
		border-color: #e4574f;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(255, 235, 200, 0.34) 0 0.3rem,
				transparent 0.3rem 0.6rem
			),
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.26) 0 0.34rem,
				transparent 0.34rem 0.68rem
			),
			linear-gradient(#e8a59b, #d48276);
		animation: pc-shake 420ms ease;
	}

	.pc-basket.wrong .pc-lid {
		border-color: #e4574f;
	}

	.pc-label {
		margin-top: 0.28rem;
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

	.pc-basket-wrap.hot .pc-label,
	.pc-basket-wrap:has(.pc-basket.hot) .pc-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.pc-basket-wrap:has(.pc-basket.good) .pc-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.pc-basket-wrap:has(.pc-basket.wrong) .pc-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	@keyframes pc-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.06);
		}
	}

	@keyframes pc-shake {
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
	   C — Sense Squad characters
	   ═══════════════════════════════════════════════════════════════════════ */
	.ch-stage {
		position: relative;
		min-height: 30rem;
		padding: 1.35rem 1rem 1.2rem;
		border-radius: 1.35rem;
		border: 1px solid #b9c9e8;
		background: linear-gradient(180deg, #e6f2ff 0%, #f6efff 54%, #fff2dc 54%, #ffe5c0 100%);
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		box-sizing: border-box;
	}

	.ch-glow {
		position: absolute;
		inset: 0 0 46% 0;
		background:
			radial-gradient(circle at 18% 18%, rgba(255, 255, 255, 0.75), transparent 42%),
			radial-gradient(circle at 82% 26%, rgba(255, 238, 200, 0.6), transparent 45%);
		pointer-events: none;
		z-index: 0;
	}

	.ch-dots {
		position: absolute;
		inset: 0 0 46% 0;
		background:
			radial-gradient(circle at 10% 20%, rgba(255, 255, 255, 0.7) 0 0.26rem, transparent 0.32rem) 0
				0 / 3.2rem 3.2rem,
			radial-gradient(circle at 60% 70%, rgba(201, 182, 239, 0.28) 0 0.22rem, transparent 0.28rem) 0
				0 / 3.2rem 3.2rem;
		pointer-events: none;
		z-index: 0;
	}

	.ch-floorline {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(201, 143, 78, 0.1) 0 0.14rem,
				transparent 0.14rem 4.5rem
			),
			linear-gradient(180deg, rgba(255, 250, 240, 0.3), transparent 40%);
		pointer-events: none;
		z-index: 0;
	}

	.ch-star {
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		background: rgba(255, 255, 255, 0.85);
		clip-path: polygon(
			50% 0%,
			61% 35%,
			98% 35%,
			68% 57%,
			79% 91%,
			50% 70%,
			21% 91%,
			32% 57%,
			2% 35%,
			39% 35%
		);
		pointer-events: none;
		z-index: 0;
		animation: ch-twinkle 2.4s ease-in-out infinite alternate;
	}

	.ch-star.s1 {
		left: 12%;
		top: 14%;
	}

	.ch-star.s2 {
		right: 14%;
		top: 10%;
		width: 0.55rem;
		height: 0.55rem;
		animation-delay: 600ms;
	}

	.ch-star.s3 {
		right: 8%;
		bottom: 34%;
		width: 0.48rem;
		height: 0.48rem;
		background: rgba(255, 241, 168, 0.95);
		animation-delay: 1100ms;
	}

	@keyframes ch-twinkle {
		0% {
			opacity: 0.45;
			transform: scale(0.85);
		}
		100% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	.ch-cue-zone {
		position: relative;
		z-index: 3;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin: 0.15rem auto 0.25rem;
	}

	.ch-cue {
		position: relative;
		display: grid;
		place-items: center;
		width: 8.8rem;
		height: 8.8rem;
		padding: 1.1rem;
		border-radius: 50%;
		border: 3px solid #ffffff;
		background:
			radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.95) 0 10%, transparent 28%),
			radial-gradient(circle at 50% 45%, #ffffff 0%, #eef6ff 62%, #e6ecff 100%);
		box-shadow:
			inset 0 -0.55rem 1rem rgba(140, 150, 200, 0.18),
			0 0.45rem 0.85rem rgba(70, 75, 130, 0.18),
			0 0 0 2px #c9b6ef;
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 180ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			opacity 160ms ease;
	}

	.ch-cue:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.ch-cue-art {
		display: grid;
		place-items: center;
		width: 6.2rem;
		height: 6.2rem;
	}

	.ch-cue.picked {
		transform: translateY(-0.32rem) scale(1.04);
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.36rem rgba(245, 166, 35, 0.42),
			0 0 0 2px #f5a623,
			0 0.6rem 1rem rgba(120, 75, 20, 0.24);
		animation: ch-pulse 1.1s ease-in-out infinite;
	}

	.ch-cue.gone {
		opacity: 0;
		transform: scale(0.72);
	}

	@keyframes ch-pulse {
		0%,
		100% {
			transform: translateY(-0.32rem) scale(1.04);
		}
		50% {
			transform: translateY(-0.42rem) scale(1.06);
		}
	}

	.ch-cue-q {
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

	.ch-cue-shine {
		position: absolute;
		left: 1.1rem;
		top: 0.95rem;
		width: 1.45rem;
		height: 0.7rem;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.9);
		transform: rotate(-32deg);
		pointer-events: none;
	}

	.ch-pick-hint {
		margin-top: 0.42rem;
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		border: 1.5px solid #f5a623;
		background: #fff6dd;
		color: #8a5a1e;
		font-size: 0.68rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0.25rem rgba(90, 55, 15, 0.14);
	}

	.ch-pick-hint.picked-hint {
		border-color: #6fbf73;
		background: #e9f9e7;
		color: #2d6b32;
	}

	.ch-friends {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: clamp(0.4rem, 2vw, 1.25rem);
		width: 100%;
		margin-top: 1.9rem;
	}

	.ch-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.2rem;
		width: 5.6rem;
	}

	.ch-friend {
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
	}

	.ch-friend:disabled {
		cursor: default;
	}

	.ch-friend:focus-visible .ch-body {
		outline: 3px solid #5aa9e6;
		outline-offset: 4px;
	}

	.ch-body {
		position: relative;
		isolation: isolate;
		display: block;
		width: 5.4rem;
		height: 5.2rem;
		border-radius: 46% 54% 48% 52% / 54% 50% 50% 46%;
		border: 3px solid var(--ring);
		background: radial-gradient(circle at 50% 28%, #fffdf7, var(--soft) 82%);
		box-shadow:
			inset 0 0 0 2px #ffffff,
			0 0.3rem 0 rgba(90, 60, 30, 0.2),
			0 0.45rem 0.7rem rgba(70, 45, 20, 0.15);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease;
	}

	.ch-eyes {
		position: absolute;
		top: 0.58rem;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		gap: 1.15rem;
	}

	.ch-eyes i {
		display: block;
		width: 0.36rem;
		height: 0.46rem;
		border-radius: 50%;
		background: #4a342e;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.45);
	}

	.ch-smile {
		position: absolute;
		top: 1.05rem;
		left: 50%;
		width: 0.62rem;
		height: 0.34rem;
		transform: translateX(-50%);
		border-bottom: 0.16rem solid #4a342e;
		border-radius: 0 0 999px 999px;
	}

	.ch-belly {
		position: absolute;
		left: 50%;
		bottom: 0.42rem;
		display: grid;
		place-items: center;
		width: 2.85rem;
		height: 2.85rem;
		padding: 0.36rem;
		border-radius: 50%;
		border: 2px solid var(--ring);
		background: #fffdf7;
		transform: translateX(-50%);
		box-sizing: border-box;
	}

	.ch-belly :global(svg) {
		width: 100%;
		height: 100%;
	}

	.ch-foot {
		position: absolute;
		bottom: -0.32rem;
		width: 1.05rem;
		height: 0.52rem;
		border-radius: 999px;
		background: var(--ring);
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.4);
		z-index: -1;
	}

	.ch-foot.l {
		left: 1rem;
	}

	.ch-foot.r {
		right: 1rem;
	}

	.ch-name {
		padding: 0.12rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9c4a8;
		color: #5a3b24;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0 rgba(90, 60, 25, 0.16);
	}

	.ch-friend.hot .ch-body {
		border-color: #f5a623;
		transform: translateY(-0.24rem) scale(1.06);
		box-shadow:
			0 0 0 0.34rem rgba(245, 166, 35, 0.38),
			0 0.4rem 0.9rem rgba(245, 166, 35, 0.35);
	}

	.ch-friend.hot .ch-name {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.ch-friends.picking .ch-body {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.3rem rgba(245, 166, 35, 0.3),
			0 0.3rem 0 rgba(150, 100, 30, 0.2);
		animation: ch-ready 1s ease-in-out infinite;
	}

	.ch-friends.picking .ch-name {
		background: #fff3d6;
		border-color: #f5a623;
	}

	@keyframes ch-ready {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-0.16rem);
		}
	}

	.ch-friend.good .ch-body {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.26);
		animation: ch-jump 460ms ease;
	}

	.ch-friend.good .ch-name {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.ch-friend.wrong .ch-body {
		border-color: #e4574f;
		background: radial-gradient(circle at 50% 28%, #fffdf7, #ffe3e0 82%);
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0 rgba(150, 50, 45, 0.22);
		animation: ch-shake 420ms ease;
	}

	.ch-friend.wrong .ch-name {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	@keyframes ch-jump {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		42% {
			transform: translateY(-0.52rem) scale(1.08);
		}
	}

	@keyframes ch-shake {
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

	.ch-heart {
		position: absolute;
		z-index: 6;
		color: #e4574f;
		font-size: 0.95rem;
		line-height: 1;
		pointer-events: none;
		opacity: 0;
		animation: ch-heart 760ms ease-out forwards;
	}

	.ch-heart.h1 {
		left: -0.35rem;
		top: 0.25rem;
	}

	.ch-heart.h2 {
		right: -0.3rem;
		top: 0.85rem;
		color: #f08a80;
		animation-delay: 90ms;
	}

	@keyframes ch-heart {
		0% {
			opacity: 0;
			transform: translateY(0.35rem) scale(0.5);
		}
		25% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.15rem) scale(1.15);
		}
	}

	.ch-tray {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.12rem;
		min-height: 1.7rem;
	}

	.ch-mini {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0.12rem;
		border-radius: 50%;
		background: #fffdf7;
		border: 1.5px solid #d9c4a8;
		box-shadow: 0 0.12rem 0.2rem rgba(90, 60, 25, 0.2);
		animation: mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		box-sizing: border-box;
	}

	.ch-fly {
		position: absolute;
		z-index: 7;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: ch-fly 480ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	@keyframes ch-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		55% {
			transform: translate(calc(-50% + var(--ch-hx)), calc(-50% + var(--ch-hy))) scale(1.12)
				rotate(-6deg);
		}
		100% {
			transform: translate(calc(-50% + var(--ch-dx)), calc(-50% + var(--ch-dy))) scale(0.92)
				rotate(0deg);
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
		min-width: 11.4rem;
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
		.tray-grid {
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
		.gp-stage,
		.pc-stage,
		.ch-stage {
			min-height: 26rem;
			padding: 1.2rem 0.45rem 1rem;
		}
		.gp-plant,
		.gp-toys {
			transform: scale(0.8);
		}
		.gp-plant {
			transform-origin: bottom left;
		}
		.gp-toys {
			transform-origin: bottom right;
		}
		.gp-bunting {
			gap: 0.9rem;
		}
		.gp-cue-card {
			width: 6.8rem;
			height: 6.8rem;
			padding: 0.75rem;
		}
		.gp-easel-shelf {
			width: 7.9rem;
		}
		.gp-easel-leg {
			height: 2.5rem;
		}
		.gp-squad {
			gap: 0.28rem;
			margin-top: 2.2rem;
		}
		.gp-seat-wrap {
			width: 4.1rem;
		}
		.gp-buddy {
			width: 3.35rem;
			height: 3.35rem;
			padding: 0.42rem;
		}
		.gp-label,
		.pc-label,
		.ch-name {
			font-size: 0.68rem;
			padding: 0.1rem 0.38rem;
		}
		.gp-tray {
			width: 3.9rem;
			min-height: 1.5rem;
		}
		.gp-mini,
		.pc-mini,
		.ch-mini {
			width: 1.3rem;
			height: 1.3rem;
		}
		.pc-stage {
			min-height: 26rem;
			padding: 1.05rem 0.45rem 1.1rem;
		}
		.pc-sun {
			width: 2.2rem;
			height: 2.2rem;
			right: 0.8rem;
			top: 0.7rem;
		}
		.pc-plate {
			width: 6.9rem;
			height: 6.9rem;
			padding: 0.9rem;
		}
		.pc-cue-q {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.9rem;
		}
		.pc-baskets {
			gap: 0.45rem 0.22rem;
			margin-top: 2.1rem;
		}
		.pc-basket-wrap {
			padding-top: 1.75rem;
		}
		.pc-body {
			width: 3.5rem;
			height: 3.45rem;
			padding: 0.35rem 0.25rem 0.24rem;
		}
		.pc-handle {
			top: -1.22rem;
			width: 2.2rem;
			height: 1.66rem;
			border-width: 0.32rem;
		}
		.pc-lid {
			height: 0.85rem;
			top: -0.38rem;
		}
		.pc-tag {
			width: 2.15rem;
			height: 2.15rem;
			padding: 0.25rem;
		}
		.ch-cue {
			width: 7.2rem;
			height: 7.2rem;
			padding: 0.9rem;
		}
		.ch-cue-art {
			width: 5rem;
			height: 5rem;
		}
		.ch-cue-q {
			width: 1.6rem;
			height: 1.6rem;
			font-size: 0.9rem;
		}
		.ch-friends {
			gap: 0.2rem;
			margin-top: 1.6rem;
		}
		.ch-wrap {
			width: 3.6rem;
		}
		.ch-name {
			font-size: 0.62rem;
			padding: 0.08rem 0.3rem;
		}
		.ch-body {
			width: 3.55rem;
			height: 3.5rem;
			border-width: 2.5px;
		}
		.ch-eyes {
			top: 0.36rem;
			gap: 0.72rem;
		}
		.ch-eyes i {
			width: 0.24rem;
			height: 0.32rem;
		}
		.ch-smile {
			top: 0.7rem;
			width: 0.42rem;
			height: 0.22rem;
			border-bottom-width: 0.14rem;
		}
		.ch-belly {
			bottom: 0.3rem;
			width: 1.9rem;
			height: 1.9rem;
			padding: 0.22rem;
			border-width: 1.5px;
		}
		.ch-foot {
			bottom: -0.22rem;
			width: 0.7rem;
			height: 0.36rem;
		}
		.ch-foot.l {
			left: 0.62rem;
		}
		.ch-foot.r {
			right: 0.62rem;
		}
		.ch-tray {
			min-height: 1.4rem;
		}
		.drag-ghost {
			width: 4.2rem;
			height: 4.2rem;
			padding: 0.45rem;
		}
		.drag-ghost.ghost-B,
		.drag-ghost.ghost-C {
			padding: 0.6rem;
		}
		.tray-grid {
			gap: 0.4rem;
		}
		.tray-item figcaption code {
			font-size: 0.6rem;
		}
		.tray-item figcaption small {
			font-size: 0.56rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.gp-buddy,
		.gp-cue-card,
		.gp-tray-bowl,
		.pc-plate,
		.pc-body,
		.pc-lid,
		.ch-body,
		.ch-cue,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.gp-seat.good .gp-buddy,
		.gp-seat.wrong .gp-buddy,
		.gp-mini,
		.pc-mini,
		.pc-fly,
		.pc-basket.good .pc-body,
		.pc-basket.wrong .pc-body,
		.ch-star,
		.ch-cue.picked,
		.ch-friends.picking .ch-body,
		.ch-friend.good .ch-body,
		.ch-friend.wrong .ch-body,
		.ch-heart,
		.ch-mini,
		.ch-fly {
			animation: none;
		}
		.bp-burst {
			display: none;
		}
	}
</style>
