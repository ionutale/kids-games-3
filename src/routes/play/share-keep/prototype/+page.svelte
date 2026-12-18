<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Share or keep redesign, round 1 (mechanics).
	 * Three genuinely different mechanics for "See a kind choice. Tap share or keep.":
	 *   A Kindness baskets — drag the scene photo into the Share basket or Keep box (or tap one).
	 *   B Kindness see-saw — tap a Share/Keep tray and the wooden see-saw tips toward it.
	 *   C Kindness doors   — tap a Share/Keep door and it swings open to welcome the picture.
	 * All three run the same four demo boards mirroring the 2 → 4 → 6 scene ladder
	 * (Level 1, 4, 7, 10). Legacy BatchSceneArt placeholders are used here; realistic
	 * 3D film `batch.share-keep.*` scene stickers are generated for the iteration round.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ShareKeepId, ShareKeepScene } from '#lib/share-keep.js';
	import {
		ALL_SCENES,
		DEMO_BOARDS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		isPrototypeKey,
		mechanicConfig,
		sceneArtKey,
		type PrototypeMechanicKey
	} from '#lib/share-keep-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import BatchSceneArt from '#lib/components/BatchSceneArt.svelte';
	import KindIcon from './KindIcon.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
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
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/share-keep', { locale }));

	function optLabel(choice: ShareKeepId): string {
		return choice === 'share' ? m.sharekeep_share() : m.sharekeep_keep();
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

	// ── A — Kindness baskets (drag scene to basket/box or tap a container) ───
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<ShareKeepId | null>(null);
	let aRight = $state<ShareKeepId | null>(null);
	let aMisses = $state(0);
	let aCollected = $state<Record<ShareKeepId, ShareKeepScene[]>>({ share: [], keep: [] });
	let aDragActive = $state(false);
	let aHover = $state<ShareKeepId | null>(null);
	let aGhost = $state<{ x: number; y: number } | null>(null);
	let aPointerId = -1;
	let aStartX = 0;
	let aStartY = 0;
	let aMoved = false;
	const aCurrent = $derived(DEMO_BOARDS[aBoard] ?? DEMO_BOARDS[0]);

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
		aPips = [false, false, false];
		aDone = false;
		aFeedback = null;
		aWrong = null;
		aRight = null;
		aMisses = 0;
		aCollected = { share: [], keep: [] };
		aResetDrag();
	}
	function aAnswer(choice: ShareKeepId): void {
		if (aDone || aFeedback !== null) return;
		const current = aCurrent;
		if (choice === current.answer) {
			aWrong = null;
			aRight = choice;
			aFeedback = 'correct';
			aCollected = { ...aCollected, [choice]: [...aCollected[choice], current.scene] };
			aTimers.later(ADVANCE_MS, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				if (aBoard + 1 >= DEMO_BOARDS.length) aDone = true;
				else aBoard += 1;
			});
		} else {
			aRight = null;
			aWrong = choice;
			aFeedback = 'wrong';
			aMisses += 1;
			aTimers.later(WRONG_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}
	function aSceneDown(event: PointerEvent): void {
		if (iteration !== 'A' || aDone || aFeedback !== null) return;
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
		const bin = under?.closest?.('.bk-bin') as HTMLElement | null;
		aHover = bin ? (bin.getAttribute('data-choice') as ShareKeepId) : null;
	}
	function aPointerUp(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		const moved = aMoved;
		const over = aHover;
		aResetDrag();
		if (moved && over) aAnswer(over);
	}
	function aPointerCancel(event: PointerEvent): void {
		if (iteration !== 'A' || aPointerId === -1 || event.pointerId !== aPointerId) return;
		aResetDrag();
	}

	// ── B — Kindness see-saw (tap a tray and the beam tips toward it) ────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<ShareKeepId | null>(null);
	let bRight = $state<ShareKeepId | null>(null);
	let bMisses = $state(0);
	const bCurrent = $derived(DEMO_BOARDS[bBoard] ?? DEMO_BOARDS[0]);
	const bTilt = $derived(
		bFeedback === 'correct' && bRight !== null
			? bCurrent.options.indexOf(bRight) === 0
				? -10
				: 10
			: 0
	);
	function bStart(): void {
		bTimers.clear();
		bBoard = 0;
		bPips = [false, false, false];
		bDone = false;
		bFeedback = null;
		bWrong = null;
		bRight = null;
		bMisses = 0;
	}
	function bAnswer(choice: ShareKeepId): void {
		if (bDone || bFeedback !== null) return;
		const current = bCurrent;
		if (choice === current.answer) {
			bWrong = null;
			bRight = choice;
			bFeedback = 'correct';
			bTimers.later(ADVANCE_MS, () => {
				bPips = bPips.map((done, index) => (index === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				if (bBoard + 1 >= DEMO_BOARDS.length) bDone = true;
				else bBoard += 1;
			});
		} else {
			bRight = null;
			bWrong = choice;
			bFeedback = 'wrong';
			bMisses += 1;
			bTimers.later(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Kindness doors (tap a door and it swings open) ───────────────────
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<ShareKeepId | null>(null);
	let cRight = $state<ShareKeepId | null>(null);
	let cMisses = $state(0);
	const cCurrent = $derived(DEMO_BOARDS[cBoard] ?? DEMO_BOARDS[0]);
	function cStart(): void {
		cTimers.clear();
		cBoard = 0;
		cPips = [false, false, false];
		cDone = false;
		cFeedback = null;
		cWrong = null;
		cRight = null;
		cMisses = 0;
	}
	function cAnswer(choice: ShareKeepId): void {
		if (cDone || cFeedback !== null) return;
		const current = cCurrent;
		if (choice === current.answer) {
			cWrong = null;
			cRight = choice;
			cFeedback = 'correct';
			cTimers.later(ADVANCE_MS, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				if (cBoard + 1 >= DEMO_BOARDS.length) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
			cWrong = choice;
			cFeedback = 'wrong';
			cMisses += 1;
			cTimers.later(WRONG_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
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
			let choice = aRight ? optLabel(aRight) : aWrong ? optLabel(aWrong) : '—';
			let result: string = aDone ? 'done' : (aFeedback ?? 'idle');
			if (!aDone && aDragActive) {
				result = 'dragging';
				choice = aHover ? `drag → ${optLabel(aHover)}` : '—';
			}
			return {
				board: aDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${aBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				scene: aDone ? '—' : aCurrent.scene,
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
				scene: bDone ? '—' : bCurrent.scene,
				choice: bRight ? optLabel(bRight) : bWrong ? optLabel(bWrong) : '—',
				result: bDone ? 'done' : (bFeedback ?? 'idle'),
				misses: bMisses
			};
		}
		return {
			board: cDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			scene: cDone ? '—' : cCurrent.scene,
			choice: cRight ? optLabel(cRight) : cWrong ? optLabel(cWrong) : '—',
			result: cDone ? 'done' : (cFeedback ?? 'idle'),
			misses: cMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Share or keep redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.sharekeep_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Share or keep — 3 mechanics</h1>
		<p>
			Learning goal: <strong>See a kind choice. Tap share or keep.</strong> Three genuinely
			different ways to decide whether a scene calls for sharing or keeping, all over the same four
			demo boards that mirror the scene-count ladder — Board 1 Level 1 / 2 scenes / two-kids-toy →
			share, Board 2 Level 4 / 4 scenes / hug-teddy → keep, Board 3 Level 7 / 6 scenes / split-snack
			→ share, Board 4 Level 10 / 6 scenes / private-box → keep — with the localized prompt (<code>
				sharekeep_prompt
			</code>
			“Share or keep?”) and the two labels (<code>sharekeep_share</code> /
			<code>sharekeep_keep</code>), with the two answers moving sides across boards.
			<strong>A Kindness baskets</strong>
			sets a sunlit playroom with a framed scene photo above two big woven containers: the Share basket
			and the Keep box. Drag the photo into a container (ghost photo follows the pointer, the hovered
			container lifts with a honey ring) or simply tap one: the right container hops, the photo pops inside
			its collection, 6 sparks and
			<code>Yes!</code>; a wrong one wobbles coral with <code>Try again!</code> and a 900 ms lock.
			<strong>B Kindness see-saw</strong> is a sunny playground with a wooden see-saw: the scene
			photo hangs above a plank balanced on a pivot with a Share tray and a Keep tray floating at
			its ends. Tap a tray and the see-saw tips toward your choice — the right side glows green, the
			photo pops into the tray, 6 sparks and <code>Yes!</code>; a wrong tray wobbles coral with a
			900 ms lock.
			<strong>C Kindness doors</strong> is a cozy hallway with a framed scene photo above two arched
			doors (Share teal, Keep honey), each with a wooden sign. Tap a door: the right one swings open
			on its hinges to reveal the photo inside with 6 sparks and <code>Yes!</code>; a wrong door
			wobbles coral with a 900 ms lock. Wrong choices always show coral + <code>Try again!</code>
			with a 900 ms lock (no fail state, misses counted); right choices fill a pip and advance after a
			short hold; done screens have Confetti + Play again. The six scenes use legacy
			<code>BatchSceneArt</code>
			placeholders here; realistic 3D film scene stickers for the six
			<code>batch.share-keep.*</code> keys (two-kids-toy, split-snack, pass-ball, hug-teddy, own-cup,
			private-box) are generated for the iteration round once a mechanic is picked. Play all three, then
			pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Share or keep mechanics">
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
						<div class="bk-win-art" aria-hidden="true">
							<span class="win-ico"><KindIcon kind="share" /></span>
							<span class="win-ico"><KindIcon kind="keep" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<button class="btn" type="button" onclick={aStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {aBoard + 1} of {TOTAL_DEMO_BOARDS} · {aCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="bk-pips" aria-hidden="true">
						{#each aPips as done, index (index)}
							<span class="bk-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bk-stage" data-feedback={aFeedback ?? ''}>
						<span class="bk-wall" aria-hidden="true"></span>
						<span class="bk-beam" aria-hidden="true"></span>
						<span class="bk-floor" aria-hidden="true"></span>
						<span class="bk-window" aria-hidden="true">
							<i class="bk-sky"></i>
							<i class="bk-sun"></i>
							<i class="bk-cloud c1"></i>
							<i class="bk-cloud c2"></i>
							<i class="bk-frame"></i>
						</span>
						<span class="bk-shelf" aria-hidden="true">
							<i class="bk-block b1"></i><i class="bk-block b2"></i><i class="bk-block b3"></i>
						</span>
						<span class="bk-plant" aria-hidden="true">
							<i class="bk-pot"></i>
							<i class="bk-leaf l1"></i><i class="bk-leaf l2"></i><i class="bk-leaf l3"></i>
						</span>
						<span class="bk-rug" aria-hidden="true"></span>
						<div class="bk-scene-wrap">
							<div
								class="bk-scene-card"
								class:lifted={aDragActive}
								role="img"
								aria-label={aCurrent.scene}
								onpointerdown={aSceneDown}
							>
								<span class="bk-scene-art" aria-hidden="true">
									<BatchSceneArt game="share-keep" scene={aCurrent.scene} />
								</span>
								<span class="bk-scene-q" aria-hidden="true">?</span>
							</div>
						</div>
						<div class="bk-bins">
							{#each aCurrent.options as choice (choice)}
								<button
									class="bk-bin"
									class:hot={aDragActive && aHover === choice}
									class:good={aFeedback === 'correct' && aRight === choice}
									class:wrong={aFeedback === 'wrong' && aWrong === choice}
									data-choice={choice}
									type="button"
									disabled={aFeedback !== null}
									aria-label={optLabel(choice)}
									onclick={() => aAnswer(choice)}
								>
									<span class="bk-bin-viz viz-{choice}">
										{#if choice === 'share'}
											<i class="bk-handle l"></i>
											<i class="bk-handle r"></i>
											<i class="bk-basket"></i>
											<i class="bk-cloth"></i>
										{:else}
											<i class="bk-chest"></i>
											<i class="bk-lid"></i>
											<i class="bk-lock"><KindIcon kind="keep" /></i>
										{/if}
										<span class="bk-collection">
											{#each aCollected[choice] as scene, index (index)}
												<span
													class="bk-mini"
													class:good={aFeedback === 'correct' &&
														aRight === choice &&
														index === aCollected[choice].length - 1}
												>
													<BatchSceneArt game="share-keep" {scene} />
												</span>
											{/each}
										</span>
									</span>
									<span class="bk-label">
										<span class="bk-label-icon"><KindIcon kind={choice} /></span>
										{optLabel(choice)}
									</span>
									{#if aFeedback === 'correct' && aRight === choice}
										<span class="bk-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="bk-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</button>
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
				{/if}
			{:else if iteration === 'B'}
				{#if bDone}
					<div class="proto-done">
						<Confetti />
						<div class="bs-win-art" aria-hidden="true">
							<span class="win-ico"><KindIcon kind="share" /></span>
							<span class="win-ico"><KindIcon kind="keep" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<button class="btn" type="button" onclick={bStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div class="bs-pips" aria-hidden="true">
						{#each bPips as done, index (index)}
							<span class="bs-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bs-stage" data-feedback={bFeedback ?? ''}>
						<span class="bs-sky" aria-hidden="true"></span>
						<span class="bs-sun" aria-hidden="true"></span>
						<span class="bs-cloud c1" aria-hidden="true"></span>
						<span class="bs-cloud c2" aria-hidden="true"></span>
						<span class="bs-hill h1" aria-hidden="true"></span>
						<span class="bs-hill h2" aria-hidden="true"></span>
						<span class="bs-grass" aria-hidden="true"></span>
						<span class="bs-tree" aria-hidden="true">
							<i class="bs-trunk"></i>
							<i class="bs-crown c1"></i><i class="bs-crown c2"></i><i class="bs-crown c3"></i>
						</span>
						<span class="bs-slide" aria-hidden="true">
							<i class="bs-slide-frame"></i><i class="bs-slide-chute"></i>
						</span>
						<span class="bs-bush b1" aria-hidden="true"></span>
						<span class="bs-bush b2" aria-hidden="true"></span>
						<span class="bs-flowers" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="bs-scene-card" role="img" aria-label={bCurrent.scene}>
							<span class="bs-scene-art" aria-hidden="true">
								<BatchSceneArt game="share-keep" scene={bCurrent.scene} />
							</span>
							<span class="bs-scene-q" aria-hidden="true">?</span>
						</div>
						<div class="bs-seesaw" style={`--tilt:${bTilt}deg;`}>
							<span class="bs-pivot" aria-hidden="true"></span>
							<span class="bs-plank" aria-hidden="true"></span>
							<div class="bs-ends">
								{#each bCurrent.options as choice, index (choice)}
									<button
										class="bs-side {index === 0 ? 'left' : 'right'}"
										class:good={bFeedback === 'correct' && bRight === choice}
										class:wrong={bFeedback === 'wrong' && bWrong === choice}
										data-choice={choice}
										type="button"
										disabled={bFeedback !== null}
										aria-label={optLabel(choice)}
										onclick={() => bAnswer(choice)}
									>
										<span class="bs-tray">
											<span class="bs-tray-icon"><KindIcon kind={choice} /></span>
											{#if bFeedback === 'correct' && bRight === choice}
												<span class="bs-mini" aria-hidden="true">
													<BatchSceneArt game="share-keep" scene={bCurrent.scene} />
												</span>
											{/if}
										</span>
										<span class="bs-label">{optLabel(choice)}</span>
										{#if bFeedback === 'correct' && bRight === choice}
											<span class="bs-burst" aria-hidden="true">
												{#each SPARKS as spark, index (index)}
													<i
														class="bs-spark"
														style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
													></i>
												{/each}
											</span>
										{/if}
									</button>
								{/each}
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
				{/if}
			{:else}
				{#if cDone}
					<div class="proto-done">
						<Confetti />
						<div class="bd-win-art" aria-hidden="true">
							<span class="win-ico"><KindIcon kind="share" /></span>
							<span class="win-ico"><KindIcon kind="keep" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<button class="btn" type="button" onclick={cStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<div class="bd-pips" aria-hidden="true">
						{#each cPips as done, index (index)}
							<span class="bd-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="bd-stage" data-feedback={cFeedback ?? ''}>
						<span class="bd-wall" aria-hidden="true"></span>
						<span class="bd-beam" aria-hidden="true"></span>
						<span class="bd-floor" aria-hidden="true"></span>
						<span class="bd-rug" aria-hidden="true"></span>
						<span class="bd-frame" aria-hidden="true"><i class="bd-frame-heart"></i></span>
						<span class="bd-plant" aria-hidden="true">
							<i class="bd-pot"></i>
							<i class="bd-leaf l1"></i><i class="bd-leaf l2"></i><i class="bd-leaf l3"></i>
						</span>
						<div class="bd-scene-card" role="img" aria-label={cCurrent.scene}>
							<span class="bd-scene-art" aria-hidden="true">
								<BatchSceneArt game="share-keep" scene={cCurrent.scene} />
							</span>
							<span class="bd-scene-q" aria-hidden="true">?</span>
						</div>
						<div class="bd-doors">
							{#each cCurrent.options as choice, index (choice)}
								<div
									class="bd-choice {index === 0 ? 'left' : 'right'}"
									class:good={cFeedback === 'correct' && cRight === choice}
									class:wrong={cFeedback === 'wrong' && cWrong === choice}
									data-choice={choice}
								>
									<div class="bd-sign">
										<span class="bd-sign-icon"><KindIcon kind={choice} /></span>
										{optLabel(choice)}
									</div>
									<div class="bd-door-wrap">
										<div class="bd-doorway" aria-hidden="true">
											{#if cFeedback === 'correct' && cRight === choice}
												<span class="bd-mini">
													<BatchSceneArt game="share-keep" scene={cCurrent.scene} />
												</span>
											{/if}
										</div>
										<button
											class="bd-door"
											class:open={cFeedback === 'correct' && cRight === choice}
											data-choice={choice}
											type="button"
											disabled={cFeedback !== null}
											aria-label={optLabel(choice)}
											onclick={() => cAnswer(choice)}
										>
											<span class="bd-panel p1"></span>
											<span class="bd-panel p2"></span>
											<span class="bd-knob"></span>
											<span class="bd-peep"><KindIcon kind={choice} /></span>
										</button>
									</div>
									{#if cFeedback === 'correct' && cRight === choice}
										<span class="bd-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="bd-spark"
													style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
												></i>
											{/each}
										</span>
									{/if}
								</div>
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
					<dt>Scene</dt>
					<dd data-state="scene">{statePanel.scene}</dd>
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

	<section class="proto-tray" aria-label="Scenes in Share or keep">
		<h2>
			Scenes in this game
			<small>
				6 legacy <code>batch.share-keep.*</code> <code>BatchSceneArt</code> placeholders — realistic 3D
				film scene stickers are generated for the iteration round
			</small>
		</h2>
		<div class="cue-grid">
			{#each ALL_SCENES as scene (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><BatchSceneArt game="share-keep" {scene} /></span>
					<figcaption><code>{sceneArtKey(scene)}</code><small>legacy now</small></figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && aGhost && aDragActive && !aDone}
	<span class="bk-ghost" style={`left:${aGhost.x}px; top:${aGhost.y}px;`} aria-hidden="true">
		<span class="bk-ghost-art"><BatchSceneArt game="share-keep" scene={aCurrent.scene} /></span>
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
		padding: 1rem 0.5rem 1rem;
	}

	.bk-win-art,
	.bs-win-art,
	.bd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.55rem;
		width: fit-content;
		margin: 0 auto 0.6rem;
		padding: 0.5rem 0.8rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.win-ico {
		display: grid;
		place-items: center;
		width: 3.3rem;
		height: 3.3rem;
	}

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.8rem;
		color: var(--ink-soft);
	}

	/* ── Scene tray ────────────────────────────────────────────────────────── */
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
		padding: 0.3rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
	}

	.cue-art :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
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

	.cue-item figcaption small {
		color: var(--ink-soft);
		font-size: 0.6rem;
	}

	/* ── Shared scene photo card, scene art sizing & sparks ────────────────── */
	.bk-scene-card,
	.bs-scene-card,
	.bd-scene-card {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 8rem;
		height: 7.8rem;
		border-radius: 1.1rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.55rem 0.85rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
	}

	.bk-scene-card {
		cursor: grab;
		touch-action: none;
		user-select: none;
		margin-top: 3.4rem;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
	}

	.bk-scene-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.bs-scene-card {
		margin-top: 1.4rem;
	}

	.bd-scene-card {
		margin-top: 1.5rem;
	}

	.bk-scene-art,
	.bs-scene-art,
	.bd-scene-art {
		display: grid;
		place-items: center;
		width: 6.2rem;
		height: 6.2rem;
		border-radius: 0.8rem;
		overflow: hidden;
	}

	.bk-scene-art :global(svg),
	.bs-scene-art :global(svg),
	.bd-scene-art :global(svg),
	.bk-mini :global(svg),
	.bk-ghost-art :global(svg),
	.bs-mini :global(svg),
	.bd-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.bk-scene-q,
	.bs-scene-q,
	.bd-scene-q,
	.bd-peep {
		display: grid;
		place-items: center;
	}

	.bk-scene-q,
	.bs-scene-q,
	.bd-scene-q {
		position: absolute;
		right: -0.55rem;
		top: -0.55rem;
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

	.bk-burst,
	.bs-burst,
	.bd-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.bk-spark,
	.bs-spark,
	.bd-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.58rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: wash-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.bk-spark:nth-child(even),
	.bs-spark:nth-child(even),
	.bd-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.bk-spark:nth-child(3n),
	.bs-spark:nth-child(3n),
	.bd-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.bk-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5.2rem;
		height: 5.2rem;
		padding: 0.45rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.bk-ghost-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 0.6rem;
		overflow: hidden;
	}

	/* ── A — Kindness baskets ──────────────────────────────────────────────── */
	.bk-pips,
	.bs-pips,
	.bd-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.15rem auto 0.6rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.bk-pip,
	.bs-pip,
	.bd-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.bk-pip.full,
	.bs-pip.full,
	.bd-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.bk-pip.full::before,
	.bs-pip.full::before,
	.bd-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 900;
	}

	.bk-pip.full {
		border-radius: 0.45rem;
		transform: rotate(-3deg) scale(1.05);
	}

	.bk-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #e6c9a4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #fff7ea;
	}

	.bk-wall {
		position: absolute;
		inset: 0 0 24% 0;
		background:
			radial-gradient(circle at 14% 26%, rgba(255, 255, 255, 0.65) 0 0.28rem, transparent 0.34rem) 0
				0 / 3.2rem 3.2rem,
			repeating-linear-gradient(
				90deg,
				rgba(240, 205, 165, 0.28) 0 1.1rem,
				transparent 1.1rem 2.2rem
			),
			linear-gradient(180deg, #fffaf0 0%, #ffeedd 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bk-beam {
		position: absolute;
		top: -16%;
		left: 6%;
		width: 44%;
		height: 108%;
		background: linear-gradient(122deg, rgba(255, 248, 205, 0.7), transparent 64%);
		transform: rotate(15deg);
		pointer-events: none;
		z-index: 0;
	}

	.bk-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 24%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(150, 105, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.8rem
			),
			linear-gradient(180deg, #f5ddb5, #e7c58e);
		box-shadow: inset 0 0.2rem 0 #fff3dc;
		pointer-events: none;
		z-index: 0;
	}

	.bk-window {
		position: absolute;
		left: 1rem;
		top: 1rem;
		width: 4.8rem;
		height: 5.4rem;
		border-radius: 2.4rem 2.4rem 0.55rem 0.55rem;
		overflow: hidden;
		border: 0.4rem solid #c98f4e;
		box-shadow:
			inset 0 0 0 2px #f6dfb9,
			0 0.25rem 0.5rem rgba(80, 90, 70, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.bk-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #9bd6f2 0%, #d5f0ff 68%, #eefaff 100%);
	}

	.bk-sun {
		position: absolute;
		right: 0.5rem;
		top: 0.45rem;
		display: block;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
		box-shadow: 0 0 0.4rem rgba(255, 211, 92, 0.8);
	}

	.bk-cloud {
		position: absolute;
		display: block;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem -0.2rem 0 -0.06rem #ffffff;
		opacity: 0.92;
	}

	.bk-cloud.c1 {
		left: 0.35rem;
		top: 2.1rem;
		width: 1.55rem;
	}

	.bk-cloud.c2 {
		left: 1.75rem;
		top: 3.25rem;
		width: 1.15rem;
		height: 0.6rem;
	}

	.bk-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.26rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c98f4e;
		opacity: 0.8;
	}

	.bk-frame::after {
		content: '';
		position: absolute;
		left: -2.3rem;
		top: 55%;
		width: 4.85rem;
		height: 0.26rem;
		background: #c98f4e;
	}

	.bk-shelf {
		position: absolute;
		right: 0.95rem;
		top: 3.05rem;
		width: 6.4rem;
		height: 0.48rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.bk-block {
		position: absolute;
		bottom: 0.4rem;
		display: block;
		border-radius: 0.26rem;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.45);
	}

	.bk-block.b1 {
		left: 0.5rem;
		width: 1.4rem;
		height: 1.7rem;
		background: #f4a3a3;
	}

	.bk-block.b2 {
		left: 2.15rem;
		width: 1.1rem;
		height: 1.25rem;
		background: #8ec9ec;
	}

	.bk-block.b3 {
		left: 3.5rem;
		width: 1.25rem;
		height: 2rem;
		background: #ffd66e;
	}

	.bk-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 0.95rem;
		width: 3.4rem;
		height: 4rem;
		pointer-events: none;
		z-index: 1;
	}

	.bk-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 2rem;
		height: 1.45rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.65rem 0.65rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
	}

	.bk-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.15rem;
		display: block;
		width: 0.92rem;
		height: 2.1rem;
		border-radius: 999px 999px 0.36rem 0.36rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.bk-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.bk-leaf.l2 {
		height: 2.4rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.bk-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.bk-rug {
		position: absolute;
		left: 50%;
		bottom: 0.7rem;
		width: min(27rem, 84%);
		height: 5.3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(
				ellipse at 50% 50%,
				transparent 0 44%,
				rgba(242, 138, 122, 0.3) 44% 52%,
				transparent 52% 64%,
				rgba(63, 154, 168, 0.28) 64% 70%,
				transparent 70%
			),
			repeating-conic-gradient(
				from 0deg,
				rgba(255, 255, 255, 0.25) 0 12deg,
				transparent 12deg 24deg
			),
			#f8d9b0;
		box-shadow: 0 0.24rem 0.45rem rgba(90, 60, 25, 0.16);
		pointer-events: none;
		z-index: 0;
	}

	.bk-scene-wrap {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
	}

	.bk-bins {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 2.6rem;
		width: 100%;
		margin-top: 1.1rem;
	}

	.bk-bin {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0.2rem 0.35rem;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		border-radius: 1.1rem;
		transition:
			transform 160ms ease,
			background 160ms ease;
	}

	.bk-bin:disabled {
		cursor: default;
	}

	.bk-bin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.bk-bin.hot {
		transform: translateY(-0.3rem);
	}

	.bk-bin-viz {
		position: relative;
		display: block;
		width: 8.6rem;
		height: 5.8rem;
		transition:
			transform 160ms ease,
			filter 180ms ease;
	}

	.bk-bin.hot .bk-bin-viz {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.85));
	}

	.bk-bin.good .bk-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(79, 159, 74, 0.7));
		animation: bk-hop 420ms ease;
	}

	.bk-bin.wrong .bk-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(228, 87, 79, 0.75));
		animation: bk-shake 420ms ease;
	}

	.bk-basket {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 7.2rem;
		height: 4rem;
		transform: translateX(-50%);
		border-radius: 0.7rem 0.7rem 2.2rem 2.2rem / 0.5rem 0.5rem 2.4rem 2.4rem;
		border: 3px solid #b9803f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.3) 0 0.22rem,
				transparent 0.22rem 0.75rem
			),
			repeating-linear-gradient(0deg, rgba(120, 75, 30, 0.22) 0 0.2rem, transparent 0.2rem 0.62rem),
			linear-gradient(180deg, #f3d3a1, #dfa968);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.55),
			0 0.25rem 0 rgba(120, 75, 30, 0.24);
		box-sizing: border-box;
	}

	.bk-handle {
		position: absolute;
		top: 0.25rem;
		display: block;
		width: 2.1rem;
		height: 2.5rem;
		border: 0.4rem solid #3f9aa8;
		border-bottom: 0;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		box-sizing: border-box;
	}

	.bk-handle.l {
		left: 0.35rem;
		transform: rotate(-16deg);
	}

	.bk-handle.r {
		right: 0.35rem;
		transform: rotate(16deg);
	}

	.bk-cloth {
		position: absolute;
		left: 50%;
		bottom: 2.6rem;
		display: block;
		width: 5.2rem;
		height: 2rem;
		transform: translateX(-50%);
		border-radius: 1rem 1rem 0.4rem 0.4rem;
		background: repeating-linear-gradient(90deg, #7fd0d8 0 0.7rem, #b9e8ec 0.7rem 1.4rem);
		border: 2px solid #3f9aa8;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.65);
		box-sizing: border-box;
		z-index: 1;
	}

	.bk-chest {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 7.6rem;
		height: 3.6rem;
		transform: translateX(-50%);
		border-radius: 0.5rem 0.5rem 0.7rem 0.7rem;
		border: 3px solid #a66f38;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 75, 30, 0.16) 0 0.14rem,
				transparent 0.14rem 2.5rem
			),
			linear-gradient(180deg, #dfa968, #c98f4e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 242, 215, 0.5),
			0 0.25rem 0 rgba(120, 75, 30, 0.24);
		box-sizing: border-box;
		z-index: 2;
	}

	.bk-lid {
		position: absolute;
		left: 50%;
		bottom: 2.9rem;
		display: block;
		width: 7.9rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 1.4rem 1.4rem 0.35rem 0.35rem;
		border: 3px solid #a66f38;
		background: linear-gradient(180deg, #f0c283, #d49a5b);
		box-shadow: inset 0 0.16rem 0 rgba(255, 246, 225, 0.6);
		box-sizing: border-box;
		transition: transform 180ms ease;
		z-index: 3;
	}

	.bk-bin.hot .bk-lid {
		transform: translateX(-50%) translateY(-0.45rem) rotate(-3deg);
	}

	.bk-bin.good .bk-lid {
		transform: translateX(-50%) translateY(-0.6rem) rotate(-4deg);
	}

	.bk-lock {
		position: absolute;
		left: 50%;
		bottom: 1.5rem;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		transform: translateX(-50%);
		z-index: 4;
	}

	.bk-collection {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.08rem;
		width: 5.2rem;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 5;
	}

	.viz-keep .bk-collection {
		bottom: 2.7rem;
		z-index: 2;
	}

	.bk-mini {
		display: block;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 0.42rem;
		border: 2px solid #fffdf7;
		background: #fff7e8;
		box-shadow: 0 0.12rem 0.22rem rgba(70, 45, 20, 0.22);
		overflow: hidden;
		box-sizing: border-box;
		flex: none;
	}

	.bk-mini.good {
		border-color: #4f9f4a;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.bk-label {
		display: inline-flex;
		align-items: center;
		gap: 0.28rem;
		padding: 0.18rem 0.65rem 0.18rem 0.32rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9b889;
		color: #5a3b24;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1.15;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease;
	}

	.bk-label-icon {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
	}

	.bk-bin.hot .bk-label {
		background: #fff3d6;
		border-color: #f5a623;
		box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.34);
	}

	.bk-bin.hot .bk-bin-viz {
		transform: translateY(-0.2rem);
	}

	.bk-bin.good .bk-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.bk-bin.wrong .bk-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.bk-bin.wrong .bk-bin-viz {
		transform: none;
	}

	/* ── B — Kindness see-saw ──────────────────────────────────────────────── */
	.bs-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #b9d9ee;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #dff4ff;
	}

	.bs-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #d7f1ff 0%, #eaf9ff 46%, #f6ffe8 72%, #d9f2c4 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bs-sun {
		position: absolute;
		right: 2.3rem;
		top: 1.3rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff7c9 0 28%, #ffd45c 72%, #f7b93c 100%);
		box-shadow:
			0 0 0 0.5rem rgba(255, 220, 110, 0.28),
			0 0 1.2rem rgba(255, 211, 92, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.bs-cloud {
		position: absolute;
		display: block;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1.1rem -0.5rem 0 -0.1rem #ffffff,
			2.3rem 0.05rem 0 -0.25rem #ffffff;
		opacity: 0.95;
		animation: bs-cloud-drift 6s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.bs-cloud.c1 {
		left: 2.4rem;
		top: 1.7rem;
		width: 2.6rem;
	}

	.bs-cloud.c2 {
		right: 6.8rem;
		top: 4rem;
		width: 2rem;
		height: 1rem;
		animation-delay: 1.6s;
	}

	.bs-hill {
		position: absolute;
		bottom: 22%;
		display: block;
		width: 64%;
		height: 8.6rem;
		border-radius: 50% 50% 0 0;
		background: linear-gradient(180deg, #b8e39a, #8fd07a);
		pointer-events: none;
		z-index: 0;
	}

	.bs-hill.h1 {
		left: -14%;
	}

	.bs-hill.h2 {
		right: -16%;
		height: 6.6rem;
		background: linear-gradient(180deg, #c4e9a8, #9ad885);
	}

	.bs-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 22%;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.18) 0 0.3rem,
				transparent 0.3rem 1.4rem
			),
			linear-gradient(180deg, #8ed27a, #64b45c);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
		pointer-events: none;
		z-index: 0;
	}

	.bs-tree {
		position: absolute;
		left: 0.9rem;
		bottom: 3.4rem;
		width: 4.6rem;
		height: 6.8rem;
		pointer-events: none;
		z-index: 1;
	}

	.bs-trunk {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 1.15rem;
		height: 3.2rem;
		transform: translateX(-50%);
		border-radius: 0.35rem;
		background: linear-gradient(90deg, #b9803f, #96602c);
	}

	.bs-crown {
		position: absolute;
		display: block;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #b9e79a 0 30%, #7fc56b 72%, #62ab57 100%);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.3);
	}

	.bs-crown.c1 {
		left: 0;
		bottom: 2.2rem;
		width: 3.1rem;
		height: 3.1rem;
	}

	.bs-crown.c2 {
		right: 0;
		bottom: 2.5rem;
		width: 2.8rem;
		height: 2.8rem;
	}

	.bs-crown.c3 {
		left: 50%;
		bottom: 3.8rem;
		width: 2.7rem;
		height: 2.7rem;
		transform: translateX(-50%);
	}

	.bs-slide {
		position: absolute;
		right: 0.85rem;
		bottom: 3.3rem;
		width: 4.4rem;
		height: 5.2rem;
		pointer-events: none;
		z-index: 1;
	}

	.bs-slide-frame {
		position: absolute;
		right: 0.35rem;
		bottom: 0;
		display: block;
		width: 2.4rem;
		height: 4.6rem;
		border-left: 0.34rem solid #e58f6a;
		border-right: 0.34rem solid #e58f6a;
		border-top: 0.34rem solid #e58f6a;
		border-radius: 0.35rem 0.35rem 0 0;
		box-sizing: border-box;
	}

	.bs-slide-frame::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 1.5rem;
		height: 0.28rem;
		background: repeating-linear-gradient(90deg, #e58f6a 0 0.4rem, transparent 0.4rem 0.85rem);
	}

	.bs-slide-chute {
		position: absolute;
		right: 1.6rem;
		top: 0.35rem;
		display: block;
		width: 2.1rem;
		height: 4.4rem;
		border-radius: 0.6rem;
		background: linear-gradient(180deg, #ffd66e, #f2b23a);
		border: 2px solid #d89a2c;
		transform: rotate(36deg);
		transform-origin: top right;
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
	}

	.bs-bush {
		position: absolute;
		bottom: 2.6rem;
		display: block;
		width: 3.4rem;
		height: 2.3rem;
		border-radius: 50% 50% 40% 40% / 70% 70% 30% 30%;
		background: radial-gradient(circle at 38% 30%, #a8de8c 0 34%, #6fb865 100%);
		pointer-events: none;
		z-index: 1;
	}

	.bs-bush.b1 {
		left: 5.2rem;
	}

	.bs-bush.b2 {
		right: 5.4rem;
		width: 2.7rem;
		height: 1.9rem;
	}

	.bs-flowers {
		position: absolute;
		right: 10.5rem;
		bottom: 1.1rem;
		display: flex;
		gap: 1.4rem;
		pointer-events: none;
		z-index: 1;
	}

	.bs-flowers i {
		display: block;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow:
			0.34rem 0 0 -0.12rem #fff3a8,
			-0.34rem 0 0 -0.12rem #fff3a8,
			0 0.34rem 0 -0.12rem #fff3a8,
			0 -0.34rem 0 -0.12rem #fff3a8,
			0 0 0 0.11rem #ffb347;
	}

	.bs-seesaw {
		--tilt: 0deg;
		position: relative;
		z-index: 2;
		width: min(30rem, 95%);
		height: 11.8rem;
		margin: auto auto 0;
	}

	.bs-pivot {
		position: absolute;
		left: 50%;
		bottom: 1.1rem;
		display: block;
		width: 4.4rem;
		height: 3rem;
		transform: translateX(-50%);
		background: linear-gradient(180deg, #d9a35c, #a66f38);
		clip-path: polygon(50% 0, 100% 100%, 0 100%);
		z-index: 1;
	}

	.bs-plank {
		position: absolute;
		left: 50%;
		bottom: 3rem;
		display: block;
		width: 88%;
		height: 1.2rem;
		transform: translateX(-50%) rotate(var(--tilt));
		transform-origin: center center;
		border-radius: 999px;
		border: 2.5px solid #a66f38;
		background: linear-gradient(180deg, #e7b777, #c98f4e);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 243, 218, 0.65),
			0 0.24rem 0.35rem rgba(90, 55, 20, 0.25);
		box-sizing: border-box;
		transition: transform 420ms cubic-bezier(0.34, 1.42, 0.64, 1);
		z-index: 2;
	}

	.bs-ends {
		position: absolute;
		left: 50%;
		bottom: 3rem;
		width: 78%;
		height: 0;
		transform: translateX(-50%) rotate(var(--tilt));
		transform-origin: center center;
		transition: transform 420ms cubic-bezier(0.34, 1.42, 0.64, 1);
		pointer-events: none;
		z-index: 3;
	}

	.bs-side {
		position: absolute;
		bottom: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.22rem;
		width: 7rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		pointer-events: auto;
		transform-origin: center bottom;
		transition: transform 420ms cubic-bezier(0.34, 1.42, 0.64, 1);
	}

	.bs-side.left {
		left: 0;
		transform: translate(-50%, -22%) rotate(calc(-1 * var(--tilt)));
	}

	.bs-side.right {
		right: 0;
		transform: translate(50%, -22%) rotate(calc(-1 * var(--tilt)));
	}

	.bs-side:disabled {
		cursor: default;
	}

	.bs-side:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 1rem;
	}

	.bs-tray {
		position: relative;
		display: grid;
		place-items: center;
		width: 6.6rem;
		height: 4.7rem;
		border-radius: 1.1rem 1.1rem 1.5rem 1.5rem;
		border: 3px solid #d9b889;
		background: #fffdf7;
		box-shadow:
			inset 0 0.18rem 0 #ffffff,
			0 0.28rem 0 rgba(120, 85, 45, 0.24),
			0 0.45rem 0.7rem rgba(70, 60, 40, 0.16);
		box-sizing: border-box;
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 180ms ease;
	}

	.bs-side[data-choice='share'] .bs-tray {
		border-color: #6fbcc6;
		background: linear-gradient(180deg, #ffffff 0%, #eefafb 70%, #d7f1f4 100%);
	}

	.bs-side[data-choice='keep'] .bs-tray {
		border-color: #d9a55c;
		background: linear-gradient(180deg, #ffffff 0%, #fff6e6 70%, #f7e2bd 100%);
	}

	.bs-tray-icon {
		display: grid;
		place-items: center;
		width: 2.9rem;
		height: 2.9rem;
	}

	.bs-label {
		padding: 0.14rem 0.6rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		font-size: 0.88rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.13rem 0 rgba(90, 60, 25, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease;
	}

	.bs-side.good .bs-tray {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.26);
		animation: bs-hop 420ms ease;
	}

	.bs-side.good .bs-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.bs-side.wrong .bs-tray {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.28rem 0 rgba(150, 50, 45, 0.25);
		animation: bs-shake 420ms ease;
	}

	.bs-side.wrong .bs-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.bs-mini {
		position: absolute;
		left: 50%;
		top: -1.7rem;
		display: block;
		width: 2.9rem;
		height: 2.9rem;
		transform: translateX(-50%);
		border-radius: 0.65rem;
		border: 2px solid #6fbf73;
		background: #fffdf7;
		box-shadow: 0 0.22rem 0.4rem rgba(60, 90, 40, 0.25);
		overflow: hidden;
		box-sizing: border-box;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 5;
	}

	/* ── C — Kindness doors ────────────────────────────────────────────────── */
	.bd-stage {
		position: relative;
		min-height: 29.5rem;
		padding: 1rem 0.9rem 0.85rem;
		border-radius: 1.35rem;
		border: 1px solid #dfd0b6;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f7f1e3;
	}

	.bd-wall {
		position: absolute;
		inset: 0 0 19% 0;
		background:
			radial-gradient(circle at 12% 24%, rgba(255, 255, 255, 0.55) 0 0.28rem, transparent 0.34rem) 0
				0 / 2.9rem 2.9rem,
			repeating-linear-gradient(
				90deg,
				rgba(212, 180, 140, 0.22) 0 1.05rem,
				transparent 1.05rem 2.1rem
			),
			linear-gradient(180deg, #fbf4e5 0%, #f0e4cf 100%);
		pointer-events: none;
		z-index: 0;
	}

	.bd-beam {
		position: absolute;
		top: -16%;
		left: 10%;
		width: 42%;
		height: 108%;
		background: linear-gradient(122deg, rgba(255, 246, 200, 0.68), transparent 64%);
		transform: rotate(15deg);
		pointer-events: none;
		z-index: 0;
	}

	.bd-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 19%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(120, 80, 40, 0.15) 0 0.12rem,
				transparent 0.12rem 3.6rem
			),
			linear-gradient(180deg, #e8c999, #d5ac73);
		box-shadow: inset 0 0.2rem 0 #f8e7cd;
		pointer-events: none;
		z-index: 0;
	}

	.bd-rug {
		position: absolute;
		left: 50%;
		bottom: 0.62rem;
		width: min(24rem, 78%);
		height: 3.9rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: repeating-linear-gradient(
			90deg,
			#3f9aa8 0 0.7rem,
			#bfe8ec 0.7rem 1.4rem,
			#e58f6a 1.4rem 2.1rem,
			#fbe8c8 2.1rem 2.8rem
		);
		box-shadow: 0 0.2rem 0.36rem rgba(75, 55, 25, 0.22);
		opacity: 0.94;
		pointer-events: none;
		z-index: 0;
	}

	.bd-frame {
		position: absolute;
		right: 1.2rem;
		top: 1.2rem;
		display: grid;
		place-items: center;
		width: 3.6rem;
		height: 4.3rem;
		border-radius: 0.35rem;
		border: 0.34rem solid #c98f4e;
		background: linear-gradient(180deg, #fff9ea, #f7e6c8);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.2rem 0.4rem rgba(80, 55, 25, 0.2);
		box-sizing: border-box;
		z-index: 1;
	}

	.bd-frame-heart {
		display: block;
		width: 1.4rem;
		height: 1.4rem;
		transform: rotate(-45deg);
		border-radius: 0 0 0.25rem 0.25rem;
		background: #f28a7a;
		position: relative;
	}

	.bd-frame-heart::before,
	.bd-frame-heart::after {
		content: '';
		position: absolute;
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 50%;
		background: #f28a7a;
	}

	.bd-frame-heart::before {
		top: -0.7rem;
		left: 0;
	}

	.bd-frame-heart::after {
		top: 0;
		left: 0.7rem;
	}

	.bd-plant {
		position: absolute;
		left: 1rem;
		bottom: 0.85rem;
		width: 3.5rem;
		height: 4.2rem;
		pointer-events: none;
		z-index: 1;
	}

	.bd-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 2.1rem;
		height: 1.5rem;
		transform: translateX(-50%);
		border-radius: 0.3rem 0.3rem 0.66rem 0.66rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.28);
	}

	.bd-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.2rem;
		display: block;
		width: 0.95rem;
		height: 2.2rem;
		border-radius: 999px 999px 0.36rem 0.36rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.bd-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.bd-leaf.l2 {
		height: 2.5rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.bd-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.bd-doors {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 2.7rem;
		width: 100%;
		margin-top: 1.25rem;
	}

	.bd-choice {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.42rem;
	}

	.bd-sign {
		display: inline-flex;
		align-items: center;
		gap: 0.26rem;
		padding: 0.16rem 0.68rem 0.16rem 0.3rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9b889;
		color: #5a3b24;
		font-size: 0.95rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 rgba(90, 60, 25, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.bd-sign-icon {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
	}

	.bd-door-wrap {
		position: relative;
		width: 8.8rem;
		height: 10.6rem;
		perspective: 820px;
	}

	.bd-doorway {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 4.4rem 4.4rem 0.55rem 0.55rem;
		border: 3px solid #c99a5e;
		background: radial-gradient(circle at 50% 58%, #ffe8b8 0%, #d99b58 48%, #8f5a34 100%);
		box-shadow:
			inset 0 0 1.1rem rgba(70, 35, 10, 0.45),
			0 0.25rem 0 rgba(90, 60, 25, 0.2);
		box-sizing: border-box;
		overflow: hidden;
		z-index: 1;
	}

	.bd-doorway::before {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-conic-gradient(
			from 0deg at 50% 62%,
			rgba(255, 244, 210, 0.22) 0 10deg,
			transparent 10deg 20deg
		);
		pointer-events: none;
	}

	.bd-mini {
		position: relative;
		z-index: 2;
		display: block;
		width: 4.9rem;
		height: 4.9rem;
		border-radius: 0.8rem;
		border: 2.5px solid #fffdf7;
		background: #fff7e8;
		box-shadow: 0 0.25rem 0.5rem rgba(60, 30, 10, 0.35);
		overflow: hidden;
		box-sizing: border-box;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.bd-door {
		position: absolute;
		inset: 0;
		display: block;
		padding: 0;
		border-radius: 4.4rem 4.4rem 0.55rem 0.55rem;
		border: 3px solid #3f9aa8;
		background: linear-gradient(180deg, #9fe0e6 0%, #63c0cc 60%, #4aa7b4 100%);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.55),
			0 0.3rem 0 rgba(45, 105, 115, 0.35);
		font: inherit;
		cursor: pointer;
		backface-visibility: hidden;
		transform: rotateY(0deg);
		transition: transform 520ms cubic-bezier(0.4, 0, 0.2, 1);
		z-index: 2;
	}

	.bd-choice[data-choice='keep'] .bd-door {
		border-color: #b97b3c;
		background: linear-gradient(180deg, #ffe1a6 0%, #edb563 60%, #d89a48 100%);
		box-shadow:
			inset 0 0.25rem 0 rgba(255, 255, 255, 0.55),
			0 0.3rem 0 rgba(120, 80, 30, 0.35);
	}

	.bd-choice.left .bd-door {
		transform-origin: left center;
	}

	.bd-choice.right .bd-door {
		transform-origin: right center;
	}

	.bd-choice.left .bd-door.open {
		transform: rotateY(-72deg);
	}

	.bd-choice.right .bd-door.open {
		transform: rotateY(72deg);
	}

	.bd-door:disabled {
		cursor: default;
	}

	.bd-door:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.bd-panel {
		position: absolute;
		left: 1.05rem;
		right: 1.05rem;
		display: block;
		border-radius: 0.6rem;
		border: 2px solid rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
	}

	.bd-panel.p1 {
		top: 3.6rem;
		height: 2.4rem;
	}

	.bd-panel.p2 {
		top: 6.55rem;
		height: 2.6rem;
	}

	.bd-knob {
		position: absolute;
		top: 5.4rem;
		display: block;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff5c8 0 28%, #e3ad3a 70%, #b8841f 100%);
		box-shadow: 0 0.1rem 0.16rem rgba(60, 40, 10, 0.35);
	}

	.bd-choice.left .bd-knob {
		right: 0.55rem;
	}

	.bd-choice.right .bd-knob {
		left: 0.55rem;
	}

	.bd-peep {
		position: absolute;
		left: 50%;
		top: 1rem;
		width: 2.3rem;
		height: 2.3rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid rgba(255, 255, 255, 0.8);
		box-shadow: 0 0.12rem 0.28rem rgba(60, 40, 10, 0.25);
		box-sizing: border-box;
	}

	.bd-choice.good .bd-sign {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.bd-choice.wrong .bd-sign {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.bd-choice.wrong .bd-door {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 rgba(150, 50, 45, 0.3);
		animation: bd-shake 420ms ease;
	}

	.bd-burst {
		top: 58%;
	}

	/* ── Shared keyframes ──────────────────────────────────────────────────── */
	@keyframes wash-spark {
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

	@keyframes wash-mini-pop {
		0% {
			transform: scale(0.4);
			opacity: 0.4;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes bk-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes bk-shake {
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

	@keyframes bs-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
		}
	}

	@keyframes bs-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.07);
		}
	}

	@keyframes bs-shake {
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

	@keyframes bd-shake {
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
			grid-template-columns: repeat(3, minmax(0, 1fr));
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

		/* A mobile */
		.bk-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.bk-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.4rem;
			height: 4rem;
			border-width: 0.32rem;
		}
		.bk-sun {
			right: 0.3rem;
			top: 0.3rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.bk-cloud.c1 {
			left: 0.2rem;
			top: 1.45rem;
			width: 1.15rem;
			height: 0.52rem;
		}
		.bk-cloud.c2 {
			left: 1.1rem;
			top: 2.3rem;
			width: 0.9rem;
			height: 0.46rem;
		}
		.bk-frame::after {
			left: -1.75rem;
			width: 3.75rem;
		}
		.bk-shelf {
			right: 0.45rem;
			top: 1.8rem;
			width: 6.4rem;
			transform: scale(0.82);
			transform-origin: right top;
		}
		.bk-plant {
			left: 0.55rem;
			bottom: 0.65rem;
			transform: scale(0.74);
			transform-origin: bottom left;
		}
		.bk-rug {
			bottom: 0.4rem;
			height: 3.8rem;
		}
		.bk-scene-card {
			margin-top: 2.9rem;
			width: 6.9rem;
			height: 6.7rem;
		}
		.bk-scene-art {
			width: 5.3rem;
			height: 5.3rem;
		}
		.bk-bins {
			gap: 0.8rem;
			margin-top: 1rem;
		}
		.bk-bin {
			padding: 0.15rem 0.15rem;
		}
		.bk-bin-viz {
			width: 6.7rem;
			height: 4.9rem;
			transform: scale(0.88);
			transform-origin: bottom center;
		}
		.bk-basket {
			width: 6.1rem;
			height: 3.5rem;
		}
		.bk-chest {
			width: 6.4rem;
			height: 3.15rem;
		}
		.bk-lid {
			width: 6.7rem;
			bottom: 2.55rem;
			height: 1.3rem;
		}
		.bk-lock {
			bottom: 1.25rem;
		}
		.bk-collection {
			bottom: 1.95rem;
			width: 4.6rem;
		}
		.viz-keep .bk-collection {
			bottom: 2.35rem;
		}
		.bk-mini {
			width: 1.5rem;
			height: 1.5rem;
		}
		.bk-cloth {
			width: 4.4rem;
			height: 1.7rem;
			bottom: 2.3rem;
		}
		.bk-handle {
			width: 1.8rem;
			height: 2.1rem;
		}
		.bk-label {
			font-size: 0.82rem;
			padding: 0.14rem 0.5rem 0.14rem 0.26rem;
		}
		.bk-label-icon {
			width: 1.25rem;
			height: 1.25rem;
		}

		/* B mobile */
		.bs-stage {
			min-height: 27rem;
			padding: 0.9rem 0.4rem 0.7rem;
		}
		.bs-sun {
			right: 1.1rem;
			top: 0.9rem;
			width: 2.3rem;
			height: 2.3rem;
		}
		.bs-cloud.c1 {
			left: 1.2rem;
			top: 1.3rem;
			width: 2rem;
			height: 1rem;
		}
		.bs-cloud.c2 {
			right: 4.4rem;
			top: 3.2rem;
			width: 1.6rem;
			height: 0.85rem;
		}
		.bs-tree {
			left: 0.35rem;
			bottom: 3rem;
			transform: scale(0.8);
			transform-origin: bottom left;
		}
		.bs-slide {
			right: 0.3rem;
			bottom: 3rem;
			transform: scale(0.8);
			transform-origin: bottom right;
		}
		.bs-bush.b1 {
			left: 3.4rem;
			bottom: 2.3rem;
		}
		.bs-bush.b2 {
			right: 3.5rem;
			bottom: 2.3rem;
		}
		.bs-flowers {
			right: 6.4rem;
			bottom: 0.95rem;
			gap: 1rem;
		}
		.bs-scene-card {
			margin-top: 0.9rem;
			width: 6.9rem;
			height: 6.7rem;
		}
		.bs-scene-art {
			width: 5.3rem;
			height: 5.3rem;
		}
		.bs-seesaw {
			width: 100%;
			height: 10.4rem;
			margin-top: auto;
		}
		.bs-pivot {
			width: 3.5rem;
			height: 2.4rem;
			bottom: 0.85rem;
		}
		.bs-plank {
			bottom: 2.45rem;
			height: 1rem;
		}
		.bs-ends {
			bottom: 2.45rem;
			width: 76%;
		}
		.bs-side {
			width: 5.5rem;
			gap: 0.16rem;
		}
		.bs-tray {
			width: 5.1rem;
			height: 3.75rem;
			border-width: 2.5px;
		}
		.bs-tray-icon {
			width: 2.25rem;
			height: 2.25rem;
		}
		.bs-label {
			font-size: 0.78rem;
			padding: 0.1rem 0.45rem;
		}
		.bs-mini {
			top: -1.55rem;
			width: 2.5rem;
			height: 2.5rem;
		}

		/* C mobile */
		.bd-stage {
			min-height: 27rem;
			padding: 0.9rem 0.4rem 0.7rem;
		}
		.bd-frame {
			right: 0.55rem;
			top: 0.7rem;
			width: 2.7rem;
			height: 3.3rem;
			border-width: 0.28rem;
		}
		.bd-frame-heart {
			width: 1rem;
			height: 1rem;
		}
		.bd-frame-heart::before {
			width: 1rem;
			height: 1rem;
			top: -0.5rem;
		}
		.bd-frame-heart::after {
			width: 1rem;
			height: 1rem;
			left: 0.5rem;
		}
		.bd-plant {
			left: 0.45rem;
			bottom: 0.65rem;
			transform: scale(0.78);
			transform-origin: bottom left;
		}
		.bd-rug {
			bottom: 0.45rem;
			height: 3rem;
		}
		.bd-scene-card {
			margin-top: 1rem;
			width: 6.9rem;
			height: 6.7rem;
		}
		.bd-scene-art {
			width: 5.3rem;
			height: 5.3rem;
		}
		.bd-doors {
			gap: 1.15rem;
			margin-top: 1rem;
		}
		.bd-sign {
			font-size: 0.82rem;
			padding: 0.12rem 0.5rem 0.12rem 0.24rem;
			gap: 0.2rem;
		}
		.bd-sign-icon {
			width: 1.25rem;
			height: 1.25rem;
		}
		.bd-door-wrap {
			width: 7.5rem;
			height: 9.2rem;
		}
		.bd-panel {
			left: 0.85rem;
			right: 0.85rem;
		}
		.bd-panel.p1 {
			top: 3.1rem;
			height: 2.05rem;
		}
		.bd-panel.p2 {
			top: 5.65rem;
			height: 2.25rem;
		}
		.bd-knob {
			top: 4.65rem;
			width: 0.72rem;
			height: 0.72rem;
		}
		.bd-peep {
			top: 0.85rem;
			width: 1.95rem;
			height: 1.95rem;
		}
		.bd-mini {
			width: 4.2rem;
			height: 4.2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.bk-pip,
		.bs-pip,
		.bd-pip,
		.bk-bin,
		.bk-bin-viz,
		.bk-lid,
		.bk-scene-card,
		.bs-plank,
		.bs-ends,
		.bs-side,
		.bs-tray,
		.bd-sign,
		.bd-door {
			transition: none;
		}
		.bk-spark,
		.bs-spark,
		.bd-spark,
		.bk-mini.good,
		.bk-bin.good .bk-bin-viz,
		.bk-bin.wrong .bk-bin-viz,
		.bs-mini,
		.bs-side.good .bs-tray,
		.bs-side.wrong .bs-tray,
		.bs-cloud,
		.bd-mini,
		.bd-choice.wrong .bd-door {
			animation: none;
		}
		.bk-burst,
		.bs-burst,
		.bd-burst {
			display: none;
		}
		.bk-ghost {
			transform: translate(-50%, -50%);
		}
	}
</style>
