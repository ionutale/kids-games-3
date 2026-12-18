<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Share or keep redesign, round 2 (Kindness baskets
	 * interaction + sticker/UI iterations).
	 * Three iterations of the chosen Kindness baskets mechanic over the same four
	 * demo boards, now with the 6 realistic 3D film `batch.share-keep.*` stickers:
	 *   A Sunny playroom       — drag or tap a realistic scene sticker into the Share basket or Keep chest.
	 *   B Kindness post boxes  — tap the scene postcard to pick it up, then tap the Share mailbox or Keep locker.
	 *   C Kindness express     — tap a Share/Keep wagon; the right wagon rolls over to collect the sticker.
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
		sceneSticker,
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
	function prefersReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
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
	const ppTimers = makeTimers();
	const pbTimers = makeTimers();
	const txTimers = makeTimers();

	// ── A — Sunny playroom (drag or tap a realistic sticker into a container) ─
	let ppBoard = $state(0);
	let ppPips = $state<boolean[]>([false, false, false]);
	let ppDone = $state(false);
	let ppFeedback = $state<'correct' | 'wrong' | null>(null);
	let ppWrong = $state<ShareKeepId | null>(null);
	let ppRight = $state<ShareKeepId | null>(null);
	let ppMisses = $state(0);
	let ppCollected = $state<Record<ShareKeepId, ShareKeepScene[]>>({ share: [], keep: [] });
	let ppDragActive = $state(false);
	let ppHover = $state<ShareKeepId | null>(null);
	let ppGhost = $state<{ x: number; y: number } | null>(null);
	let ppPointerId = -1;
	let ppStartX = 0;
	let ppStartY = 0;
	let ppMoved = false;
	const ppCurrent = $derived(DEMO_BOARDS[ppBoard] ?? DEMO_BOARDS[0]);

	function ppResetDrag(): void {
		ppPointerId = -1;
		ppMoved = false;
		ppDragActive = false;
		ppHover = null;
		ppGhost = null;
	}
	function ppStart(): void {
		ppTimers.clear();
		ppBoard = 0;
		ppPips = [false, false, false];
		ppDone = false;
		ppFeedback = null;
		ppWrong = null;
		ppRight = null;
		ppMisses = 0;
		ppCollected = { share: [], keep: [] };
		ppResetDrag();
	}
	function ppAnswer(choice: ShareKeepId): void {
		if (ppDone || ppFeedback !== null) return;
		const current = ppCurrent;
		if (choice === current.answer) {
			ppWrong = null;
			ppRight = choice;
			ppFeedback = 'correct';
			ppCollected = { ...ppCollected, [choice]: [...ppCollected[choice], current.scene] };
			ppTimers.later(ADVANCE_MS, () => {
				ppPips = ppPips.map((done, index) => (index === ppBoard ? true : done));
				ppFeedback = null;
				ppRight = null;
				if (ppBoard + 1 >= DEMO_BOARDS.length) ppDone = true;
				else ppBoard += 1;
			});
		} else {
			ppRight = null;
			ppWrong = choice;
			ppFeedback = 'wrong';
			ppMisses += 1;
			ppTimers.later(WRONG_MS, () => {
				ppFeedback = null;
				ppWrong = null;
			});
		}
	}
	function ppSceneDown(event: PointerEvent): void {
		if (iteration !== 'A' || ppDone || ppFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		ppPointerId = event.pointerId;
		ppStartX = event.clientX;
		ppStartY = event.clientY;
		ppMoved = false;
		ppDragActive = false;
		ppHover = null;
		ppGhost = null;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function ppPointerMove(event: PointerEvent): void {
		if (iteration !== 'A' || ppPointerId === -1 || event.pointerId !== ppPointerId) return;
		if (!ppMoved) {
			if (Math.hypot(event.clientX - ppStartX, event.clientY - ppStartY) < 8) return;
			ppMoved = true;
			ppDragActive = true;
		}
		ppGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const bin = under?.closest?.('.pp-bin') as HTMLElement | null;
		ppHover = bin ? (bin.getAttribute('data-choice') as ShareKeepId) : null;
	}
	function ppPointerUp(event: PointerEvent): void {
		if (iteration !== 'A' || ppPointerId === -1 || event.pointerId !== ppPointerId) return;
		const moved = ppMoved;
		const over = ppHover;
		ppResetDrag();
		if (moved && over) ppAnswer(over);
	}
	function ppPointerCancel(event: PointerEvent): void {
		if (iteration !== 'A' || ppPointerId === -1 || event.pointerId !== ppPointerId) return;
		ppResetDrag();
	}

	// ── B — Kindness post boxes (pick the postcard, then tap a post box) ─────
	let pbBoard = $state(0);
	let pbPips = $state<boolean[]>([false, false, false]);
	let pbDone = $state(false);
	let pbFeedback = $state<'correct' | 'wrong' | null>(null);
	let pbWrong = $state<ShareKeepId | null>(null);
	let pbRight = $state<ShareKeepId | null>(null);
	let pbMisses = $state(0);
	let pbPicked = $state(false);
	let pbCollected = $state<Record<ShareKeepId, ShareKeepScene[]>>({ share: [], keep: [] });
	let pbFly = $state<{ x: number; y: number; dx: number; dy: number } | null>(null);
	const pbCurrent = $derived(DEMO_BOARDS[pbBoard] ?? DEMO_BOARDS[0]);

	function pbStart(): void {
		pbTimers.clear();
		pbBoard = 0;
		pbPips = [false, false, false];
		pbDone = false;
		pbFeedback = null;
		pbWrong = null;
		pbRight = null;
		pbMisses = 0;
		pbPicked = false;
		pbCollected = { share: [], keep: [] };
		pbFly = null;
	}
	function pbTogglePick(): void {
		if (iteration !== 'B' || pbDone || pbFeedback !== null) return;
		pbPicked = !pbPicked;
	}
	function pbTapBox(choice: ShareKeepId): void {
		if (iteration !== 'B' || pbDone || pbFeedback !== null || !pbPicked) return;
		pbAnswer(choice);
	}
	function pbAnswer(choice: ShareKeepId): void {
		if (pbDone || pbFeedback !== null) return;
		const current = pbCurrent;
		pbPicked = false;
		if (choice === current.answer) {
			pbWrong = null;
			pbRight = choice;
			pbFeedback = 'correct';
			pbCollected = { ...pbCollected, [choice]: [...pbCollected[choice], current.scene] };
			if (!prefersReduced()) {
				const src = document.querySelector('.pb-postcard')?.getBoundingClientRect();
				const dst = document
					.querySelector(`.pb-box[data-choice="${choice}"]`)
					?.getBoundingClientRect();
				if (src && dst) {
					const x = src.left + src.width / 2;
					const y = src.top + src.height / 2;
					pbFly = { x, y, dx: dst.left + dst.width / 2 - x, dy: dst.top + dst.height / 2 - y };
					pbTimers.later(450, () => {
						pbFly = null;
					});
				}
			}
			pbTimers.later(ADVANCE_MS, () => {
				pbPips = pbPips.map((done, index) => (index === pbBoard ? true : done));
				pbFeedback = null;
				pbRight = null;
				pbFly = null;
				if (pbBoard + 1 >= DEMO_BOARDS.length) pbDone = true;
				else pbBoard += 1;
			});
		} else {
			pbRight = null;
			pbWrong = choice;
			pbFeedback = 'wrong';
			pbMisses += 1;
			pbTimers.later(WRONG_MS, () => {
				pbFeedback = null;
				pbWrong = null;
			});
		}
	}

	// ── C — Kindness express (tap a wagon; the right wagon rolls over) ───────
	let txBoard = $state(0);
	let txPips = $state<boolean[]>([false, false, false]);
	let txDone = $state(false);
	let txFeedback = $state<'correct' | 'wrong' | null>(null);
	let txWrong = $state<ShareKeepId | null>(null);
	let txRight = $state<ShareKeepId | null>(null);
	let txMisses = $state(0);
	const txCurrent = $derived(DEMO_BOARDS[txBoard] ?? DEMO_BOARDS[0]);

	function txStart(): void {
		txTimers.clear();
		txBoard = 0;
		txPips = [false, false, false];
		txDone = false;
		txFeedback = null;
		txWrong = null;
		txRight = null;
		txMisses = 0;
	}
	function txAnswer(choice: ShareKeepId): void {
		if (txDone || txFeedback !== null) return;
		const current = txCurrent;
		if (choice === current.answer) {
			txWrong = null;
			txRight = choice;
			txFeedback = 'correct';
			txTimers.later(ADVANCE_MS, () => {
				txPips = txPips.map((done, index) => (index === txBoard ? true : done));
				txFeedback = null;
				txRight = null;
				if (txBoard + 1 >= DEMO_BOARDS.length) txDone = true;
				else txBoard += 1;
			});
		} else {
			txRight = null;
			txWrong = choice;
			txFeedback = 'wrong';
			txMisses += 1;
			txTimers.later(WRONG_MS, () => {
				txFeedback = null;
				txWrong = null;
			});
		}
	}

	// ── Switcher ─────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			iteration = key;
			if (key === 'A') ppStart();
			else if (key === 'B') pbStart();
			else txStart();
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
		if (iteration === 'A') ppStart();
		else if (iteration === 'B') pbStart();
		else txStart();
	}
	onDestroy(() => {
		ppTimers.clear();
		pbTimers.clear();
		txTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			let choice = ppRight ? optLabel(ppRight) : ppWrong ? optLabel(ppWrong) : '—';
			let result: string = ppDone ? 'done' : (ppFeedback ?? 'idle');
			if (!ppDone && ppDragActive) {
				result = 'dragging';
				choice = ppHover ? `drag → ${optLabel(ppHover)}` : '—';
			}
			return {
				board: ppDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${ppBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				scene: ppDone ? '—' : ppCurrent.scene,
				choice,
				result,
				misses: ppMisses
			};
		}
		if (iteration === 'B') {
			let result: string = pbDone ? 'done' : (pbFeedback ?? 'idle');
			if (!pbDone && pbPicked && pbFeedback === null) result = 'picked';
			return {
				board: pbDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${pbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				scene: pbDone ? '—' : pbCurrent.scene,
				choice: pbRight ? optLabel(pbRight) : pbWrong ? optLabel(pbWrong) : '—',
				result,
				misses: pbMisses,
				picked: pbPicked ? 'postcard' : '—'
			};
		}
		return {
			board: txDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${txBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			scene: txDone ? '—' : txCurrent.scene,
			choice: txRight ? optLabel(txRight) : txWrong ? optLabel(txWrong) : '—',
			result: txDone ? 'done' : (txFeedback ?? 'idle'),
			misses: txMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — Share or keep redesign round 2 (Kindness baskets iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.sharekeep_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (Kindness baskets iterations) · not shipped</span>
		<h1>Share or keep — Kindness baskets iterations</h1>
		<p>
			Learning goal: <strong>See a kind choice. Tap share or keep.</strong> The chosen mechanic is
			<strong>A — Kindness baskets</strong>: sort the scene photo into the Share container or the
			Keep container. This round iterates the interaction + sticker/UI over the same four demo
			boards that mirror the scene-count ladder — Board 1 Level 1 / 2 scenes / two-kids-toy → share,
			Board 2 Level 4 / 4 scenes / hug-teddy → keep, Board 3 Level 7 / 6 scenes / split-snack →
			share, Board 4 Level 10 / 6 scenes / private-box → keep — with the localized prompt (<code>
				sharekeep_prompt
			</code>
			“Share or keep?”) and the two labels (<code>sharekeep_share</code> /
			<code>sharekeep_keep</code>), now using the 6 new
			<strong>realistic 3D film die-cut <code>batch.share-keep.*</code> scene stickers</strong>
			(seeds 22101–22106; two-kids-toy, split-snack, pass-ball, hug-teddy, own-cup, private-box; pending
			approval). <strong>A Sunny playroom</strong> refines the warm playroom (window/sky/sun/clouds,
			shelf with 3 toy blocks, plant, braided rug) with the realistic scene sticker on a wooden
			easel card above the woven Share basket and wooden Keep chest: drag the sticker into a
			container (ghost card, hot glow, chest lid lift, calm drop-away) or tap a container; collected
			sticker minis stay inside the containers and honey pips fill.
			<strong>B Kindness post boxes</strong>
			is a sunny front garden (sky, sun, clouds, hedge, grass, bushes, flowers) with the realistic scene
			on a big cream postcard (stamp corner + postmark + ? badge): tap the postcard to pick it up (honey
			pulse, helper pill switches to “Now tap a post box!”, both post boxes glow and bob ready), tap it
			again to put it back, then tap the Share mailbox (teal, red flag) or Keep locker (honey, heart lock):
			the right box shakes its flag / lock, a realistic sticker fly clone arcs into the slot in 450 ms,
			the mini stamp pops into the box window, 6 sparks and `Yes!`; wrong box wobbles coral and the pick
			clears. <strong>C Kindness express</strong> is a pastel train room (starry sky-blue wallpaper,
			arched window, shelf with blocks, plant, wall stars) with the realistic scene sticker on a
			station card above a wooden track: tap the Share wagon (open teal bed) or Keep wagon (honey
			boxcar with lid + heart emblem) and the right wagon rolls to the centre in 460 ms (wheels
			spinning, steam puffs), the realistic sticker pops into the wagon with a bounce, 6 sparks and
			`Yes!`; the wrong wagon wobbles coral and stays put. Wrong choices always show coral + `Try
			again!` with a 900 ms lock (no fail state, misses counted); right choices fill a pip and
			advance after a short hold; done screens have Confetti + realistic win stickers + Play again.
			The legacy <code>BatchSceneArt</code>
			SVG scenes stay as fallback in the real game. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Share or keep Kindness baskets iterations">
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
				{#if ppDone}
					<div class="proto-done">
						<Confetti />
						<div class="pp-win-art" aria-hidden="true">
							<img src={sceneSticker('two-kids-toy')} alt="" draggable="false" />
							<img src={sceneSticker('hug-teddy')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="pp-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={ppStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {ppBoard + 1} of {TOTAL_DEMO_BOARDS} · {ppCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="pp-pips" aria-hidden="true">
						{#each ppPips as done, index (index)}
							<span class="pp-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pp-stage" data-feedback={ppFeedback ?? ''}>
						<span class="pp-wall" aria-hidden="true"></span>
						<span class="pp-beam" aria-hidden="true"></span>
						<span class="pp-floor" aria-hidden="true"></span>
						<span class="pp-window" aria-hidden="true">
							<i class="pp-sky"></i>
							<i class="pp-sun"></i>
							<i class="pp-cloud c1"></i>
							<i class="pp-cloud c2"></i>
							<i class="pp-frame"></i>
						</span>
						<span class="pp-shelf" aria-hidden="true">
							<i class="pp-block b1"></i><i class="pp-block b2"></i><i class="pp-block b3"></i>
						</span>
						<span class="pp-plant" aria-hidden="true">
							<i class="pp-pot"></i>
							<i class="pp-leaf l1"></i><i class="pp-leaf l2"></i><i class="pp-leaf l3"></i>
						</span>
						<span class="pp-rug" aria-hidden="true"></span>
						<div class="pp-scene-wrap">
							<div
								class="pp-scene-card"
								class:lifted={ppDragActive}
								role="img"
								aria-label={ppCurrent.scene}
								onpointerdown={ppSceneDown}
							>
								<span class="pp-scene-art" aria-hidden="true">
									<img src={sceneSticker(ppCurrent.scene)} alt="" draggable="false" />
								</span>
								<span class="pp-scene-q" aria-hidden="true">?</span>
							</div>
						</div>
						<div class="pp-bins">
							{#each ppCurrent.options as choice (choice)}
								<button
									class="pp-bin"
									class:hot={ppDragActive && ppHover === choice}
									class:good={ppFeedback === 'correct' && ppRight === choice}
									class:wrong={ppFeedback === 'wrong' && ppWrong === choice}
									data-choice={choice}
									type="button"
									disabled={ppFeedback !== null}
									aria-label={optLabel(choice)}
									onclick={() => ppAnswer(choice)}
								>
									<span class="pp-bin-viz viz-{choice}">
										{#if choice === 'share'}
											<i class="pp-handle l"></i>
											<i class="pp-handle r"></i>
											<i class="pp-basket"></i>
											<i class="pp-cloth"></i>
										{:else}
											<i class="pp-chest"></i>
											<i class="pp-lid"></i>
											<i class="pp-lock"><KindIcon kind="keep" /></i>
										{/if}
										<span class="pp-collection">
											{#each ppCollected[choice] as scene, index (index)}
												<span
													class="pp-mini"
													class:good={ppFeedback === 'correct' &&
														ppRight === choice &&
														index === ppCollected[choice].length - 1}
												>
													<img src={sceneSticker(scene)} alt="" draggable="false" />
												</span>
											{/each}
										</span>
									</span>
									<span class="pp-label">
										<span class="pp-label-icon"><KindIcon kind={choice} /></span>
										{optLabel(choice)}
									</span>
									{#if ppFeedback === 'correct' && ppRight === choice}
										<span class="pp-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="pp-spark"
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
						class:good={ppFeedback === 'correct'}
						class:retry={ppFeedback === 'wrong'}
						data-feedback={ppFeedback ?? ''}
						aria-live="polite"
					>
						{#if ppFeedback === 'correct'}{m.correctTap()}{:else if ppFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if pbDone}
					<div class="proto-done">
						<Confetti />
						<div class="pb-win-art" aria-hidden="true">
							<img src={sceneSticker('split-snack')} alt="" draggable="false" />
							<img src={sceneSticker('own-cup')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="pb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={pbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {pbBoard + 1} of {TOTAL_DEMO_BOARDS} · {pbCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="pb-helper" class:picked={pbPicked}>
						{pbPicked ? 'Now tap a post box!' : 'Tap the postcard, then tap a post box'}
					</p>
					<div class="pb-pips" aria-hidden="true">
						{#each pbPips as done, index (index)}
							<span class="pb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="pb-stage" data-feedback={pbFeedback ?? ''}>
						<span class="pb-sky" aria-hidden="true"></span>
						<span class="pb-sun" aria-hidden="true"></span>
						<span class="pb-cloud c1" aria-hidden="true"></span>
						<span class="pb-cloud c2" aria-hidden="true"></span>
						<span class="pb-hedge" aria-hidden="true"></span>
						<span class="pb-grass" aria-hidden="true"></span>
						<span class="pb-bush b1" aria-hidden="true"></span>
						<span class="pb-bush b2" aria-hidden="true"></span>
						<span class="pb-flowers" aria-hidden="true"><i></i><i></i><i></i></span>
						<button
							class="pb-postcard"
							class:picked={pbPicked}
							class:gone={pbFeedback === 'correct'}
							type="button"
							disabled={pbFeedback !== null}
							aria-label={pbCurrent.scene}
							onclick={pbTogglePick}
						>
							<span class="pb-postcard-art" aria-hidden="true">
								<img src={sceneSticker(pbCurrent.scene)} alt="" draggable="false" />
							</span>
							<span class="pb-stamp" aria-hidden="true"><i class="pb-stamp-heart"></i></span>
							<span class="pb-postmark" aria-hidden="true"><i></i><i></i><i></i></span>
							<span class="pb-scene-q" aria-hidden="true">?</span>
						</button>
						<div class="pb-boxes">
							{#each pbCurrent.options as choice (choice)}
								<button
									class="pb-box"
									class:ready={pbPicked && pbFeedback === null}
									class:good={pbFeedback === 'correct' && pbRight === choice}
									class:wrong={pbFeedback === 'wrong' && pbWrong === choice}
									data-choice={choice}
									type="button"
									disabled={pbFeedback !== null}
									aria-label={optLabel(choice)}
									onclick={() => pbTapBox(choice)}
								>
									<span class="pb-box-viz viz-{choice}">
										<i class="pb-post"></i>
										<i class="pb-body"></i>
										<i class="pb-roof"></i>
										<i class="pb-slot"></i>
										{#if choice === 'share'}
											<i class="pb-flag"></i>
										{:else}
											<i class="pb-lock"><KindIcon kind="keep" /></i>
										{/if}
										<span class="pb-window">
											{#each pbCollected[choice] as scene, index (index)}
												<span
													class="pb-mini"
													class:good={pbFeedback === 'correct' &&
														pbRight === choice &&
														index === pbCollected[choice].length - 1}
												>
													<img src={sceneSticker(scene)} alt="" draggable="false" />
												</span>
											{/each}
										</span>
									</span>
									<span class="pb-label">
										<span class="pb-label-icon"><KindIcon kind={choice} /></span>
										{optLabel(choice)}
									</span>
									{#if pbFeedback === 'correct' && pbRight === choice}
										<span class="pb-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="pb-spark"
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
						class:good={pbFeedback === 'correct'}
						class:retry={pbFeedback === 'wrong'}
						data-feedback={pbFeedback ?? ''}
						aria-live="polite"
					>
						{#if pbFeedback === 'correct'}{m.correctTap()}{:else if pbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if txDone}
					<div class="proto-done">
						<Confetti />
						<div class="tx-win-art" aria-hidden="true">
							<img src={sceneSticker('pass-ball')} alt="" draggable="false" />
							<img src={sceneSticker('private-box')} alt="" draggable="false" />
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="tx-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={txStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {txBoard + 1} of {TOTAL_DEMO_BOARDS} · {txCurrent.label}</p>
					<h2 class="proto-title">{m.sharekeep_prompt()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<div class="tx-pips" aria-hidden="true">
						{#each txPips as done, index (index)}
							<span class="tx-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="tx-stage" data-feedback={txFeedback ?? ''}>
						<span class="tx-wall" aria-hidden="true"></span>
						<span class="tx-beam" aria-hidden="true"></span>
						<span class="tx-floor" aria-hidden="true"></span>
						<span class="tx-window" aria-hidden="true">
							<i class="tx-sky"></i>
							<i class="tx-sun"></i>
							<i class="tx-cloud"></i>
							<i class="tx-frame"></i>
						</span>
						<span class="tx-shelf" aria-hidden="true">
							<i class="tx-block b1"></i><i class="tx-block b2"></i><i class="tx-block b3"></i>
						</span>
						<span class="tx-plant" aria-hidden="true">
							<i class="tx-pot"></i>
							<i class="tx-leaf l1"></i><i class="tx-leaf l2"></i><i class="tx-leaf l3"></i>
						</span>
						<span class="tx-stars" aria-hidden="true"><i></i><i></i><i></i></span>
						<div class="tx-scene-card" role="img" aria-label={txCurrent.scene}>
							<span class="tx-scene-art" aria-hidden="true">
								<img src={sceneSticker(txCurrent.scene)} alt="" draggable="false" />
							</span>
							<span class="tx-scene-q" aria-hidden="true">?</span>
						</div>
						<div class="tx-track">
							{#each txCurrent.options as choice, index (choice)}
								<button
									class="tx-wagon {index === 0 ? 'left' : 'right'}"
									class:roll={txFeedback === 'correct' && txRight === choice}
									class:good={txFeedback === 'correct' && txRight === choice}
									class:wrong={txFeedback === 'wrong' && txWrong === choice}
									data-choice={choice}
									type="button"
									disabled={txFeedback !== null}
									aria-label={optLabel(choice)}
									onclick={() => txAnswer(choice)}
								>
									<span class="tx-wagon-body viz-{choice}">
										<i class="tx-bed"></i>
										{#if choice === 'keep'}
											<i class="tx-lid"></i>
										{:else}
											<i class="tx-inner"></i>
										{/if}
										<i class="tx-emblem"><KindIcon kind={choice} /></i>
										<i class="tx-wheel w1"></i>
										<i class="tx-wheel w2"></i>
										{#if txFeedback === 'correct' && txRight === choice}
											<span class="tx-mini">
												<img src={sceneSticker(txCurrent.scene)} alt="" draggable="false" />
											</span>
										{/if}
									</span>
									{#if txFeedback === 'correct' && txRight === choice}
										<span class="tx-steam" aria-hidden="true"><i></i><i></i><i></i></span>
									{/if}
									<span class="tx-label">
										<span class="tx-label-icon"><KindIcon kind={choice} /></span>
										{optLabel(choice)}
									</span>
									{#if txFeedback === 'correct' && txRight === choice}
										<span class="tx-burst" aria-hidden="true">
											{#each SPARKS as spark, index (index)}
												<i
													class="tx-spark"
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
						class:good={txFeedback === 'correct'}
						class:retry={txFeedback === 'wrong'}
						data-feedback={txFeedback ?? ''}
						aria-live="polite"
					>
						{#if txFeedback === 'correct'}{m.correctTap()}{:else if txFeedback === 'wrong'}{m.tryAgain()}{/if}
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
				{#if iteration === 'B'}
					<div>
						<dt>Picked</dt>
						<dd data-state="picked">{statePanel.picked}</dd>
					</div>
				{/if}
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
				6 new realistic <code>batch.share-keep.*</code> stickers (seeds 22101–22106, pending
				approval) — legacy <code>BatchSceneArt</code> SVG stays as fallback
			</small>
		</h2>
		<div class="cue-grid">
			{#each ALL_SCENES as scene (scene)}
				<figure class="cue-item" data-scene={scene}>
					<span class="cue-art"><img src={sceneSticker(scene)} alt="" draggable="false" /></span>
					<figcaption>
						<code>{sceneArtKey(scene)}</code><small class="cue-new">NEW</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'A' && ppGhost && ppDragActive && !ppDone}
	<span class="pp-ghost" style={`left:${ppGhost.x}px; top:${ppGhost.y}px;`} aria-hidden="true">
		<img src={sceneSticker(ppCurrent.scene)} alt="" draggable="false" />
	</span>
{/if}

{#if iteration === 'B' && pbFly}
	<span
		class="pb-fly"
		style={`left:${pbFly.x}px; top:${pbFly.y}px; --mx:${pbFly.dx * 0.5}px; --my:${pbFly.dy * 0.5 - 32}px; --dx:${pbFly.dx}px; --dy:${pbFly.dy}px;`}
		aria-hidden="true"
	>
		<img src={sceneSticker(pbCurrent.scene)} alt="" draggable="false" />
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
	onpointermove={ppPointerMove}
	onpointerup={ppPointerUp}
	onpointercancel={ppPointerCancel}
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

	.pp-win-art,
	.pb-win-art,
	.tx-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.pp-win-art img,
	.pb-win-art img,
	.tx-win-art img {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.pp-win-stars,
	.pb-win-stars,
	.tx-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.pp-win-stars span:nth-child(2),
	.pb-win-stars span:nth-child(2),
	.tx-win-stars span:nth-child(2) {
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
		min-height: 0;
		padding: 0.3rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
		overflow: hidden;
	}

	.cue-art img {
		display: block;
		width: 100%;
		height: 100%;
		min-width: 0;
		min-height: 0;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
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

	.cue-item figcaption .cue-new {
		padding: 0.04rem 0.36rem;
		border-radius: 999px;
		background: #ffe6c2;
		border: 1px solid #f0b766;
		color: #8f5a1e;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	/* ── Shared pips, stars, bursts, ghost/fly ─────────────────────────────── */
	.pp-pips,
	.pb-pips,
	.tx-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.15rem auto 0.55rem;
		padding: 0.28rem 0.5rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px dashed #e2c79b;
	}

	.pp-pip,
	.pb-pip,
	.tx-pip {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 0.45rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.pb-pip,
	.tx-pip {
		border-radius: 50%;
	}

	.pp-pip.full,
	.pb-pip.full,
	.tx-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: scale(1.05);
	}

	.pp-pip.full {
		transform: rotate(-3deg) scale(1.05);
	}

	.pp-pip.full::before,
	.pb-pip.full::before,
	.tx-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.88rem;
		font-weight: 900;
	}

	.pp-burst,
	.pb-burst,
	.tx-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.pp-spark,
	.pb-spark,
	.tx-spark {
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

	.pp-spark:nth-child(even),
	.pb-spark:nth-child(even),
	.tx-spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.pp-spark:nth-child(3n),
	.pb-spark:nth-child(3n),
	.tx-spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	.pp-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 5.4rem;
		height: 5.4rem;
		padding: 0.42rem;
		border-radius: 1rem;
		border: 3px solid #c98f4e;
		background: #fffdf7;
		box-shadow: 0 0.7rem 1.2rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.pp-ghost img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.pb-fly {
		position: fixed;
		z-index: 96;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
		padding: 0.4rem;
		border-radius: 0.9rem;
		border: 2px solid rgba(255, 255, 255, 0.95);
		background: #fffdf7;
		box-shadow: 0 0.6rem 1.2rem rgba(60, 80, 120, 0.3);
		box-sizing: border-box;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: pb-fly 450ms cubic-bezier(0.35, 0.68, 0.3, 1) forwards;
	}

	.pb-fly img {
		display: block;
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	/* ── A — Sunny playroom ────────────────────────────────────────────────── */
	.pp-stage {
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

	.pp-wall {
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

	.pp-beam {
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

	.pp-floor {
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

	.pp-window {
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

	.pp-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #9bd6f2 0%, #d5f0ff 68%, #eefaff 100%);
	}

	.pp-sun {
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

	.pp-cloud {
		position: absolute;
		display: block;
		height: 0.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.45rem -0.2rem 0 -0.06rem #ffffff;
		opacity: 0.92;
		animation: pp-cloud-drift 5.6s ease-in-out infinite;
	}

	.pp-cloud.c1 {
		left: 0.35rem;
		top: 2.1rem;
		width: 1.55rem;
	}

	.pp-cloud.c2 {
		left: 1.75rem;
		top: 3.25rem;
		width: 1.15rem;
		height: 0.6rem;
		animation-delay: 1.4s;
	}

	.pp-frame {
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

	.pp-frame::after {
		content: '';
		position: absolute;
		left: -2.3rem;
		top: 55%;
		width: 4.85rem;
		height: 0.26rem;
		background: #c98f4e;
	}

	.pp-shelf {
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

	.pp-block {
		position: absolute;
		bottom: 0.4rem;
		display: block;
		border-radius: 0.26rem;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.45);
	}

	.pp-block.b1 {
		left: 0.5rem;
		width: 1.4rem;
		height: 1.7rem;
		background: #f4a3a3;
	}

	.pp-block.b2 {
		left: 2.15rem;
		width: 1.1rem;
		height: 1.25rem;
		background: #8ec9ec;
	}

	.pp-block.b3 {
		left: 3.5rem;
		width: 1.25rem;
		height: 2rem;
		background: #ffd66e;
	}

	.pp-plant {
		position: absolute;
		left: 1.1rem;
		bottom: 0.95rem;
		width: 3.4rem;
		height: 4rem;
		pointer-events: none;
		z-index: 1;
	}

	.pp-pot {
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

	.pp-leaf {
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

	.pp-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.pp-leaf.l2 {
		height: 2.4rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.pp-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.pp-rug {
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

	.pp-scene-wrap {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
	}

	.pp-scene-card {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 8.6rem;
		height: 8.4rem;
		margin-top: 3.2rem;
		border-radius: 1.1rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.55rem 0.85rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
		cursor: grab;
		touch-action: none;
		user-select: none;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease;
	}

	.pp-scene-card.lifted {
		opacity: 0.36;
		transform: scale(0.95);
	}

	.pp-scene-art {
		display: grid;
		place-items: center;
		width: 6.6rem;
		height: 6.4rem;
		padding: 0.1rem;
		box-sizing: border-box;
	}

	.pp-scene-art img,
	.pp-mini img,
	.pb-postcard-art img,
	.pb-mini img,
	.tx-scene-art img,
	.tx-mini img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
	}

	.pp-scene-q,
	.pb-scene-q,
	.tx-scene-q {
		position: absolute;
		right: -0.55rem;
		top: -0.55rem;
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

	.pp-bins {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 2.6rem;
		width: 100%;
		margin-top: auto;
		padding-bottom: 0.4rem;
	}

	.pp-bin {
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

	.pp-bin:disabled {
		cursor: default;
	}

	.pp-bin:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.pp-bin.hot {
		transform: translateY(-0.3rem);
	}

	.pp-bin-viz {
		position: relative;
		display: block;
		width: 8.6rem;
		height: 5.8rem;
		transition:
			transform 160ms ease,
			filter 180ms ease;
	}

	.pp-bin.hot .pp-bin-viz {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.85));
	}

	.pp-bin.good .pp-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(79, 159, 74, 0.7));
		animation: pp-hop 420ms ease;
	}

	.pp-bin.wrong .pp-bin-viz {
		filter: drop-shadow(0 0 0.45rem rgba(228, 87, 79, 0.75));
		animation: pp-shake 420ms ease;
	}

	.pp-basket {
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

	.pp-handle {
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

	.pp-handle.l {
		left: 0.35rem;
		transform: rotate(-16deg);
	}

	.pp-handle.r {
		right: 0.35rem;
		transform: rotate(16deg);
	}

	.pp-cloth {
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

	.pp-chest {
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

	.pp-lid {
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

	.pp-bin.hot .pp-lid {
		transform: translateX(-50%) translateY(-0.45rem) rotate(-3deg);
	}

	.pp-bin.good .pp-lid {
		transform: translateX(-50%) translateY(-0.6rem) rotate(-4deg);
	}

	.pp-lock {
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

	.pp-collection {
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

	.viz-keep .pp-collection {
		bottom: 2.7rem;
		z-index: 2;
	}

	.pp-mini {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		padding: 0.06rem;
		border-radius: 0.42rem;
		border: 2px solid #fffdf7;
		background: #fff7e8;
		box-shadow: 0 0.12rem 0.22rem rgba(70, 45, 20, 0.22);
		box-sizing: border-box;
		flex: none;
	}

	.pp-mini.good {
		border-color: #4f9f4a;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.pp-label {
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

	.pp-label-icon,
	.pb-label-icon,
	.tx-label-icon {
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
	}

	.pp-bin.hot .pp-label {
		background: #fff3d6;
		border-color: #f5a623;
		box-shadow: 0 0 0 0.28rem rgba(245, 166, 35, 0.34);
	}

	.pp-bin.hot .pp-bin-viz {
		transform: translateY(-0.2rem);
	}

	.pp-bin.good .pp-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.pp-bin.wrong .pp-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	/* ── B — Kindness post boxes ───────────────────────────────────────────── */
	.pb-helper {
		width: fit-content;
		margin: 0 auto 0.5rem;
		padding: 0.24rem 0.75rem;
		border-radius: 999px;
		border: 1.5px dashed #cbb98f;
		background: #fffaf0;
		color: #86683d;
		font-size: 0.8rem;
		font-weight: 800;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.pb-helper.picked {
		background: #fff1cf;
		border-color: #f5a623;
		border-style: solid;
		color: #a56612;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.2);
	}

	.pb-stage {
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

	.pb-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #cfeeff 0%, #e9f8ff 40%, #f8ffe8 62%, #d9f2c4 100%);
		pointer-events: none;
		z-index: 0;
	}

	.pb-sun {
		position: absolute;
		right: 2.3rem;
		top: 1.3rem;
		width: 3.1rem;
		height: 3.1rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 36%, #fff7c9 0 28%, #ffd45c 72%, #f7b93c 100%);
		box-shadow:
			0 0 0 0.48rem rgba(255, 220, 110, 0.28),
			0 0 1.1rem rgba(255, 211, 92, 0.7);
		pointer-events: none;
		z-index: 0;
	}

	.pb-cloud {
		position: absolute;
		display: block;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			1.05rem -0.48rem 0 -0.1rem #ffffff,
			2.2rem 0.05rem 0 -0.24rem #ffffff;
		opacity: 0.95;
		animation: pb-cloud-drift 6s ease-in-out infinite;
		pointer-events: none;
		z-index: 0;
	}

	.pb-cloud.c1 {
		left: 2.3rem;
		top: 1.7rem;
		width: 2.5rem;
	}

	.pb-cloud.c2 {
		right: 6.6rem;
		top: 3.9rem;
		width: 1.9rem;
		height: 0.96rem;
		animation-delay: 1.5s;
	}

	.pb-hedge {
		position: absolute;
		left: -6%;
		right: -6%;
		bottom: 27%;
		height: 4.8rem;
		border-radius: 50% 50% 0 0 / 1.4rem 1.4rem 0 0;
		background:
			radial-gradient(circle at 8% 40%, rgba(255, 255, 255, 0.16) 0 0.5rem, transparent 0.56rem),
			linear-gradient(180deg, #8fd07a, #65b25c);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.25);
		pointer-events: none;
		z-index: 0;
	}

	.pb-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 29%;
		background:
			repeating-linear-gradient(
				100deg,
				rgba(255, 255, 255, 0.18) 0 0.3rem,
				transparent 0.3rem 1.5rem
			),
			linear-gradient(180deg, #8ed27a, #64b45c);
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.35);
		pointer-events: none;
		z-index: 0;
	}

	.pb-bush {
		position: absolute;
		bottom: 1.1rem;
		display: block;
		width: 3.6rem;
		height: 2.4rem;
		border-radius: 50% 50% 40% 40% / 70% 70% 30% 30%;
		background: radial-gradient(circle at 38% 30%, #a8de8c 0 34%, #6fb865 100%);
		pointer-events: none;
		z-index: 1;
	}

	.pb-bush.b1 {
		left: 0.7rem;
	}

	.pb-bush.b2 {
		right: 0.7rem;
		width: 2.9rem;
		height: 2rem;
	}

	.pb-flowers {
		position: absolute;
		left: 5.2rem;
		bottom: 1.1rem;
		display: flex;
		gap: 1.2rem;
		pointer-events: none;
		z-index: 1;
	}

	.pb-flowers i {
		display: block;
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: #fff3a8;
		box-shadow:
			0.32rem 0 0 -0.12rem #fff3a8,
			-0.32rem 0 0 -0.12rem #fff3a8,
			0 0.32rem 0 -0.12rem #fff3a8,
			0 -0.32rem 0 -0.12rem #fff3a8,
			0 0 0 0.1rem #ffb347;
	}

	.pb-postcard {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 9.4rem;
		height: 8.4rem;
		margin-top: 1.4rem;
		padding: 0.7rem 0.75rem 0.6rem 0.9rem;
		border-radius: 0.85rem;
		border: 2px solid #d9b889;
		background: #fffdf7;
		box-shadow:
			0 0.28rem 0 rgba(120, 85, 45, 0.24),
			0 0.5rem 0.8rem rgba(70, 55, 25, 0.18);
		box-sizing: border-box;
		font: inherit;
		cursor: pointer;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease,
			border-color 160ms ease;
	}

	.pb-postcard:disabled {
		cursor: default;
	}

	.pb-postcard:focus-visible,
	.pb-box:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}

	.pb-postcard.picked {
		border-color: #f5a623;
		transform: translateY(-0.35rem) scale(1.05) rotate(-2deg);
		box-shadow:
			0 0 0 0.32rem rgba(245, 166, 35, 0.36),
			0 0.45rem 0 rgba(150, 100, 30, 0.22),
			0 0.6rem 0.9rem rgba(150, 100, 30, 0.24);
		animation: pb-pick-pulse 1.2s ease-in-out infinite;
	}

	.pb-postcard.gone {
		opacity: 0.4;
		transform: scale(0.94);
	}

	.pb-postcard-art {
		display: grid;
		place-items: center;
		width: 6.5rem;
		height: 6.1rem;
		pointer-events: none;
	}

	.pb-stamp {
		position: absolute;
		right: 0.42rem;
		top: 0.42rem;
		display: grid;
		place-items: center;
		width: 1.45rem;
		height: 1.6rem;
		border-radius: 0.18rem;
		background: #fff3d6;
		border: 2px dotted #d9a35c;
		box-sizing: border-box;
		pointer-events: none;
	}

	.pb-stamp-heart {
		display: block;
		width: 0.7rem;
		height: 0.7rem;
		transform: rotate(-45deg);
		border-radius: 0 0 0.12rem 0.12rem;
		background: #f28a7a;
		position: relative;
	}

	.pb-stamp-heart::before,
	.pb-stamp-heart::after {
		content: '';
		position: absolute;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #f28a7a;
	}

	.pb-stamp-heart::before {
		top: -0.35rem;
		left: 0;
	}

	.pb-stamp-heart::after {
		top: 0;
		left: 0.35rem;
	}

	.pb-postmark {
		position: absolute;
		right: 1.9rem;
		top: 0.55rem;
		display: flex;
		flex-direction: column;
		gap: 0.16rem;
		pointer-events: none;
	}

	.pb-postmark i {
		display: block;
		width: 1.6rem;
		height: 1.5px;
		border-radius: 999px;
		background: #cdb999;
	}

	.pb-postmark i:nth-child(2) {
		width: 1.2rem;
	}

	.pb-postmark i:nth-child(3) {
		width: 1.45rem;
	}

	.pb-boxes {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 2.8rem;
		width: 100%;
		margin-top: auto;
		padding-bottom: 0.4rem;
	}

	.pb-box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.28rem;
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

	.pb-box:disabled {
		cursor: default;
	}

	.pb-box.ready {
		animation: pb-ready-bob 1.3s ease-in-out infinite;
	}

	.pb-box.ready .pb-label {
		border-color: #f5a623;
		background: #fff3d6;
		box-shadow: 0 0 0 0.26rem rgba(245, 166, 35, 0.32);
	}

	.pb-box-viz {
		position: relative;
		display: block;
		width: 8.6rem;
		height: 10.8rem;
		transition:
			transform 160ms ease,
			filter 180ms ease;
	}

	.pb-box.ready .pb-box-viz {
		filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.7));
	}

	.pb-box.good .pb-box-viz {
		filter: drop-shadow(0 0 0.45rem rgba(79, 159, 74, 0.75));
		animation: pb-hop 420ms ease;
	}

	.pb-box.wrong .pb-box-viz {
		filter: drop-shadow(0 0 0.45rem rgba(228, 87, 79, 0.75));
		animation: pb-shake 420ms ease;
	}

	.pb-post {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 1.5rem;
		height: 4.1rem;
		transform: translateX(-50%);
		border-radius: 0.22rem;
		border: 2px solid #a66f38;
		background: linear-gradient(90deg, #c98f4e, #b07a40 55%, #996a35);
		box-sizing: border-box;
		z-index: 1;
	}

	.pb-post::before {
		content: '';
		position: absolute;
		left: -1.1rem;
		bottom: -0.1rem;
		width: 3.6rem;
		height: 0.55rem;
		border-radius: 0.25rem;
		background: linear-gradient(#a66f38, #8b5a2b);
	}

	.pb-body {
		position: absolute;
		left: 50%;
		bottom: 3.7rem;
		display: block;
		width: 6.7rem;
		height: 4.3rem;
		transform: translateX(-50%);
		border-radius: 0.6rem 0.6rem 0.9rem 0.9rem;
		border: 3px solid #3f9aa8;
		background: linear-gradient(180deg, #9fe0e6 0%, #63c0cc 65%, #4aa7b4 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55),
			0 0.24rem 0 rgba(45, 105, 115, 0.32);
		box-sizing: border-box;
		z-index: 2;
	}

	.viz-keep .pb-body {
		border-color: #b97b3c;
		background: linear-gradient(180deg, #ffe1a6 0%, #edb563 65%, #d89a48 100%);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.55),
			0 0.24rem 0 rgba(120, 80, 30, 0.32);
	}

	.pb-roof {
		position: absolute;
		left: 50%;
		bottom: 7.55rem;
		display: block;
		width: 7.3rem;
		height: 2.05rem;
		transform: translateX(-50%);
		border-radius: 3.6rem 3.6rem 0.3rem 0.3rem;
		border: 3px solid #3f9aa8;
		border-bottom: 0;
		background: linear-gradient(180deg, #b6ebef, #77cbd5);
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.65);
		box-sizing: border-box;
		z-index: 3;
	}

	.viz-keep .pb-roof {
		border-color: #b97b3c;
		background: linear-gradient(180deg, #ffe9bd, #f0be74);
	}

	.pb-slot {
		position: absolute;
		left: 50%;
		bottom: 8.05rem;
		display: block;
		width: 3.1rem;
		height: 0.52rem;
		transform: translateX(-50%);
		border-radius: 999px;
		background: #2c4f57;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.35);
		z-index: 4;
	}

	.pb-flag {
		position: absolute;
		right: 0.85rem;
		bottom: 5.6rem;
		display: block;
		width: 0.24rem;
		height: 2.6rem;
		border-radius: 999px;
		background: #a66f38;
		transform-origin: bottom center;
		transform: rotate(0deg) translateY(0.2rem);
		transition: transform 280ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 5;
	}

	.pb-flag::after {
		content: '';
		position: absolute;
		left: 0.24rem;
		top: 0.16rem;
		width: 1.45rem;
		height: 1rem;
		border-radius: 0.14rem 0.32rem 0.32rem 0.14rem;
		background: linear-gradient(180deg, #f47c6f, #e4574f);
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.35);
	}

	.pb-box.good .pb-flag {
		transform: rotate(0deg) translateY(-0.9rem);
	}

	.pb-lock {
		position: absolute;
		left: 50%;
		bottom: 9.2rem;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid #c9982c;
		box-sizing: border-box;
		z-index: 5;
		transition: transform 280ms ease;
	}

	.pb-box.good .pb-lock {
		transform: translateX(-50%) translateY(-0.45rem) rotate(-8deg);
	}

	.pb-window {
		position: absolute;
		left: 50%;
		bottom: 4.35rem;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.08rem;
		width: 4.4rem;
		height: 2rem;
		transform: translateX(-50%);
		padding: 0.1rem;
		border-radius: 0.42rem;
		background: #fffdf7;
		border: 2px solid rgba(255, 255, 255, 0.8);
		box-shadow: inset 0 0.12rem 0.2rem rgba(60, 45, 20, 0.16);
		box-sizing: border-box;
		overflow: hidden;
		z-index: 4;
	}

	.pb-mini {
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		padding: 0.04rem;
		border-radius: 0.22rem;
		border: 1.5px dotted #d9a35c;
		background: #fff7e8;
		box-sizing: border-box;
		flex: none;
	}

	.pb-mini.good {
		border-color: #4f9f4a;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}

	.pb-label {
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
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.pb-box.good .pb-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.pb-box.wrong .pb-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	/* ── C — Kindness express ──────────────────────────────────────────────── */
	.tx-stage {
		position: relative;
		min-height: 29rem;
		padding: 1rem 0.9rem 0.7rem;
		border-radius: 1.35rem;
		border: 1px solid #bcd5e8;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #eaf6ff;
	}

	.tx-wall {
		position: absolute;
		inset: 0 0 26% 0;
		background:
			radial-gradient(circle at 16% 22%, rgba(255, 255, 255, 0.7) 0 0.24rem, transparent 0.3rem) 0
				0 / 2.9rem 2.9rem,
			repeating-linear-gradient(90deg, rgba(176, 212, 235, 0.28) 0 1rem, transparent 1rem 2rem),
			linear-gradient(180deg, #f0f9ff 0%, #dcf0fb 100%);
		pointer-events: none;
		z-index: 0;
	}

	.tx-beam {
		position: absolute;
		top: -16%;
		right: 8%;
		width: 42%;
		height: 108%;
		background: linear-gradient(122deg, rgba(255, 248, 205, 0.68), transparent 64%);
		transform: rotate(15deg);
		pointer-events: none;
		z-index: 0;
	}

	.tx-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 26%;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(140, 100, 55, 0.14) 0 0.12rem,
				transparent 0.12rem 3.7rem
			),
			linear-gradient(180deg, #f2ddb8, #dfbe88);
		box-shadow: inset 0 0.18rem 0 #fff0d5;
		pointer-events: none;
		z-index: 0;
	}

	.tx-window {
		position: absolute;
		left: 0.9rem;
		top: 0.9rem;
		width: 4rem;
		height: 4.6rem;
		border-radius: 2rem 2rem 0.5rem 0.5rem;
		overflow: hidden;
		border: 0.36rem solid #c98f4e;
		box-shadow:
			inset 0 0 0 2px #f6dfb9,
			0 0.22rem 0.45rem rgba(80, 90, 70, 0.22);
		box-sizing: border-box;
		z-index: 1;
	}

	.tx-sky {
		position: absolute;
		inset: 0;
		display: block;
		background: linear-gradient(180deg, #9bd6f2 0%, #d5f0ff 68%, #eefaff 100%);
	}

	.tx-sun {
		position: absolute;
		right: 0.32rem;
		top: 0.32rem;
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 35%, #fff6c8 0 30%, #ffd35c 70%);
	}

	.tx-cloud {
		position: absolute;
		left: 0.3rem;
		top: 1.8rem;
		display: block;
		width: 1.25rem;
		height: 0.55rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0.4rem -0.16rem 0 -0.05rem #ffffff;
		opacity: 0.92;
	}

	.tx-frame {
		position: absolute;
		left: 50%;
		top: 0;
		width: 0.24rem;
		height: 100%;
		transform: translateX(-50%);
		display: block;
		background: #c98f4e;
		opacity: 0.8;
	}

	.tx-shelf {
		position: absolute;
		right: 0.95rem;
		top: 2.85rem;
		width: 6rem;
		height: 0.46rem;
		border-radius: 0.3rem;
		background: linear-gradient(#dba56a, #b87a40);
		box-shadow: 0 0.2rem 0 rgba(90, 55, 20, 0.22);
		pointer-events: none;
		z-index: 1;
	}

	.tx-block {
		position: absolute;
		bottom: 0.38rem;
		display: block;
		border-radius: 0.24rem;
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.45);
	}

	.tx-block.b1 {
		left: 0.5rem;
		width: 1.3rem;
		height: 1.55rem;
		background: #9bd6f2;
	}

	.tx-block.b2 {
		left: 2rem;
		width: 1.05rem;
		height: 1.15rem;
		background: #ffd66e;
	}

	.tx-block.b3 {
		left: 3.2rem;
		width: 1.15rem;
		height: 1.85rem;
		background: #f4a3a3;
	}

	.tx-plant {
		position: absolute;
		left: 1rem;
		bottom: 0.75rem;
		width: 3.1rem;
		height: 3.8rem;
		pointer-events: none;
		z-index: 1;
	}

	.tx-pot {
		position: absolute;
		left: 50%;
		bottom: 0;
		display: block;
		width: 1.85rem;
		height: 1.35rem;
		transform: translateX(-50%);
		border-radius: 0.28rem 0.28rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, #e09367, #bb6640);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.28);
	}

	.tx-leaf {
		position: absolute;
		left: 50%;
		bottom: 1.05rem;
		display: block;
		width: 0.82rem;
		height: 1.9rem;
		border-radius: 999px 999px 0.32rem 0.32rem;
		background: linear-gradient(180deg, #8ed27a, #4f9a4a);
		transform-origin: bottom center;
	}

	.tx-leaf.l1 {
		transform: translateX(-50%) rotate(-36deg);
	}

	.tx-leaf.l2 {
		height: 2.15rem;
		transform: translateX(-50%) rotate(0deg);
	}

	.tx-leaf.l3 {
		transform: translateX(-50%) rotate(36deg);
	}

	.tx-stars {
		position: absolute;
		right: 5.6rem;
		top: 4.8rem;
		display: flex;
		gap: 0.9rem;
		pointer-events: none;
		z-index: 1;
	}

	.tx-stars i {
		display: block;
		width: 0.8rem;
		height: 0.8rem;
		background: #ffd66e;
		clip-path: polygon(50% 0, 61% 38%, 100% 50%, 61% 62%, 50% 100%, 39% 62%, 0 50%, 39% 38%);
		animation: tx-twinkle 2.6s ease-in-out infinite;
	}

	.tx-stars i:nth-child(2) {
		width: 0.6rem;
		height: 0.6rem;
		margin-top: 0.6rem;
		animation-delay: 0.8s;
	}

	.tx-stars i:nth-child(3) {
		width: 0.72rem;
		height: 0.72rem;
		animation-delay: 1.5s;
	}

	.tx-scene-card {
		position: relative;
		z-index: 3;
		display: grid;
		place-items: center;
		width: 8.4rem;
		height: 8.2rem;
		margin-top: 1.55rem;
		border-radius: 1.1rem;
		border: 3px solid #c98f4e;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff5e1 78%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			0 0.3rem 0 #a06a36,
			0 0.55rem 0.85rem rgba(70, 45, 20, 0.2);
		box-sizing: border-box;
	}

	.tx-scene-art {
		display: grid;
		place-items: center;
		width: 6.4rem;
		height: 6.2rem;
		padding: 0.08rem;
		box-sizing: border-box;
	}

	.tx-track {
		position: relative;
		z-index: 2;
		width: 100%;
		height: 11.2rem;
		margin-top: auto;
	}

	.tx-track::before {
		content: '';
		position: absolute;
		left: 2%;
		right: 2%;
		bottom: 1.5rem;
		height: 0.36rem;
		border-radius: 999px;
		background: linear-gradient(180deg, #c9985c, #a66f38);
		box-shadow: 0 0.18rem 0 rgba(90, 55, 20, 0.24);
	}

	.tx-track::after {
		content: '';
		position: absolute;
		left: 3%;
		right: 3%;
		bottom: 1.22rem;
		height: 0.7rem;
		background: repeating-linear-gradient(90deg, #b9803f 0 0.62rem, transparent 0.62rem 2.1rem);
		opacity: 0.9;
		border-radius: 0.2rem;
	}

	.tx-wagon {
		position: absolute;
		bottom: 0.55rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.16rem;
		width: 8rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		transition: none;
		z-index: 3;
	}

	.tx-wagon.left {
		left: 25%;
		transform: translateX(-50%);
	}

	.tx-wagon.right {
		left: 75%;
		transform: translateX(-50%);
	}

	.tx-wagon.roll {
		left: 50%;
		transition: left 460ms cubic-bezier(0.34, 1.3, 0.64, 1);
	}

	.tx-wagon:disabled {
		cursor: default;
	}

	.tx-wagon:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
		border-radius: 1rem;
	}

	.tx-wagon-body {
		position: relative;
		display: block;
		width: 7rem;
		height: 4.9rem;
		transition: filter 180ms ease;
	}

	.tx-bed {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		bottom: 0.55rem;
		height: 3.25rem;
		border-radius: 0.55rem 0.55rem 1.05rem 1.05rem;
		border: 3px solid #3f9aa8;
		background: linear-gradient(180deg, #9fe0e6 0%, #63c0cc 65%, #4aa7b4 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5),
			0 0.2rem 0 rgba(45, 105, 115, 0.3);
		box-sizing: border-box;
	}

	.viz-keep .tx-bed {
		border-color: #b97b3c;
		background: linear-gradient(180deg, #ffe1a6 0%, #edb563 65%, #d89a48 100%);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 255, 255, 0.5),
			0 0.2rem 0 rgba(120, 80, 30, 0.3);
	}

	.tx-lid {
		position: absolute;
		left: 0.12rem;
		right: 0.12rem;
		top: 0.55rem;
		display: block;
		height: 1.3rem;
		border-radius: 0.55rem 0.55rem 0.28rem 0.28rem;
		border: 3px solid #b97b3c;
		background: linear-gradient(180deg, #ffedc4, #f1c27a);
		box-shadow: inset 0 0.14rem 0 rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
		z-index: 2;
	}

	.tx-inner {
		position: absolute;
		left: 0.72rem;
		right: 0.72rem;
		bottom: 2.15rem;
		display: block;
		height: 1.25rem;
		border-radius: 0.4rem;
		background: #2d7f8c;
		box-shadow: inset 0 0.14rem 0.25rem rgba(0, 0, 0, 0.35);
		z-index: 2;
	}

	.tx-emblem {
		position: absolute;
		left: 50%;
		bottom: 0.82rem;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: #fffdf7;
		border: 2px solid rgba(255, 255, 255, 0.85);
		box-shadow: 0 0.1rem 0.22rem rgba(60, 40, 10, 0.24);
		box-sizing: border-box;
		z-index: 3;
	}

	.tx-wheel {
		position: absolute;
		bottom: -0.38rem;
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		border-radius: 50%;
		border: 2px solid #7d4f24;
		background: radial-gradient(circle, #fff3d6 0 22%, #c88f4e 24% 58%, #96602c 60%);
		box-shadow: 0 0.1rem 0.2rem rgba(60, 40, 10, 0.26);
		box-sizing: border-box;
		z-index: 4;
	}

	.tx-wheel.w1 {
		left: 1.15rem;
	}

	.tx-wheel.w2 {
		right: 1.15rem;
	}

	.tx-mini {
		position: absolute;
		left: 50%;
		top: -2.3rem;
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0.16rem;
		transform: translateX(-50%);
		border-radius: 0.65rem;
		border: 2px solid #6fbf73;
		background: #fffdf7;
		box-shadow: 0 0.22rem 0.4rem rgba(60, 90, 40, 0.25);
		box-sizing: border-box;
		animation: wash-mini-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 6;
	}

	.tx-steam {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		display: flex;
		gap: 0.28rem;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 7;
	}

	.tx-steam i {
		display: block;
		width: 0.62rem;
		height: 0.62rem;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 0 0 1.5px rgba(190, 215, 230, 0.7);
		opacity: 0;
		animation: tx-puff 700ms ease-out infinite;
	}

	.tx-steam i:nth-child(2) {
		width: 0.5rem;
		height: 0.5rem;
		animation-delay: 140ms;
	}

	.tx-steam i:nth-child(3) {
		width: 0.4rem;
		height: 0.4rem;
		animation-delay: 280ms;
	}

	.tx-wagon.good .tx-bed,
	.tx-wagon.good .tx-lid {
		filter: drop-shadow(0 0 0.4rem rgba(79, 159, 74, 0.75));
		border-color: #4f9f4a;
	}

	.tx-wagon.good .tx-label {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow: 0 0 0 0.26rem rgba(111, 191, 115, 0.34);
	}

	.tx-wagon.roll .tx-wheel {
		animation: tx-wheel-spin 460ms linear;
	}

	.tx-wagon.wrong .tx-wagon-body {
		animation: tx-shake 420ms ease;
		filter: drop-shadow(0 0 0.38rem rgba(228, 87, 79, 0.78));
	}

	.tx-wagon.wrong .tx-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.tx-label {
		display: inline-flex;
		align-items: center;
		gap: 0.24rem;
		padding: 0.14rem 0.55rem 0.14rem 0.26rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #d9b889;
		color: #5a3b24;
		font-size: 0.86rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow: 0 0.14rem 0 rgba(90, 60, 25, 0.18);
		transition:
			border-color 160ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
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

	@keyframes pp-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
		}
	}

	@keyframes pp-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.42rem) scale(1.07);
		}
	}

	@keyframes pp-shake {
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

	@keyframes pb-cloud-drift {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(5px);
		}
	}

	@keyframes pb-pick-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.28rem rgba(245, 166, 35, 0.3),
				0 0.45rem 0 rgba(150, 100, 30, 0.22),
				0 0.6rem 0.9rem rgba(150, 100, 30, 0.24);
		}
		50% {
			box-shadow:
				0 0 0 0.42rem rgba(245, 166, 35, 0.46),
				0 0.45rem 0 rgba(150, 100, 30, 0.22),
				0 0.6rem 0.9rem rgba(150, 100, 30, 0.24);
		}
	}

	@keyframes pb-ready-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-4px);
		}
	}

	@keyframes pb-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.07);
		}
	}

	@keyframes pb-shake {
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

	@keyframes pb-fly {
		0% {
			transform: translate(-50%, -50%) scale(0.9) rotate(-4deg);
			opacity: 0.96;
		}
		48% {
			transform: translate(calc(-50% + var(--mx)), calc(-50% + var(--my))) scale(1.08) rotate(3deg);
			opacity: 1;
		}
		100% {
			transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0.5);
			opacity: 0.85;
		}
	}

	@keyframes tx-twinkle {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.85) rotate(0deg);
		}
		50% {
			opacity: 1;
			transform: scale(1.12) rotate(18deg);
		}
	}

	@keyframes tx-shake {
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

	@keyframes tx-wheel-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes tx-puff {
		0% {
			opacity: 0;
			transform: translateY(0.3rem) scale(0.7);
		}
		35% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translateY(-1.3rem) scale(1.15);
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
		.pp-stage {
			min-height: 26rem;
			padding: 0.9rem 0.45rem 0.75rem;
		}
		.pp-window {
			left: 0.5rem;
			top: 0.6rem;
			width: 3.4rem;
			height: 4rem;
			border-width: 0.32rem;
		}
		.pp-sun {
			right: 0.3rem;
			top: 0.3rem;
			width: 0.95rem;
			height: 0.95rem;
		}
		.pp-cloud.c1 {
			left: 0.2rem;
			top: 1.45rem;
			width: 1.15rem;
			height: 0.52rem;
		}
		.pp-cloud.c2 {
			left: 1.1rem;
			top: 2.3rem;
			width: 0.9rem;
			height: 0.46rem;
		}
		.pp-frame::after {
			left: -1.75rem;
			width: 3.75rem;
		}
		.pp-shelf {
			right: 0.45rem;
			top: 1.8rem;
			width: 6.4rem;
			transform: scale(0.82);
			transform-origin: right top;
		}
		.pp-plant {
			left: 0.55rem;
			bottom: 0.65rem;
			transform: scale(0.74);
			transform-origin: bottom left;
		}
		.pp-rug {
			bottom: 0.4rem;
			height: 3.8rem;
		}
		.pp-scene-card {
			margin-top: 2.7rem;
			width: 7rem;
			height: 6.8rem;
		}
		.pp-scene-art {
			width: 5.4rem;
			height: 5.2rem;
		}
		.pp-bins {
			gap: 0.8rem;
			margin-top: auto;
			padding-bottom: 0.25rem;
		}
		.pp-bin {
			padding: 0.15rem 0.15rem;
		}
		.pp-bin-viz {
			width: 6.7rem;
			height: 4.9rem;
			transform: scale(0.88);
			transform-origin: bottom center;
		}
		.pp-basket {
			width: 6.1rem;
			height: 3.5rem;
		}
		.pp-chest {
			width: 6.4rem;
			height: 3.15rem;
		}
		.pp-lid {
			width: 6.7rem;
			bottom: 2.55rem;
			height: 1.3rem;
		}
		.pp-lock {
			bottom: 1.25rem;
		}
		.pp-collection {
			bottom: 1.95rem;
			width: 4.6rem;
		}
		.viz-keep .pp-collection {
			bottom: 2.35rem;
		}
		.pp-mini {
			width: 1.5rem;
			height: 1.5rem;
		}
		.pp-cloth {
			width: 4.4rem;
			height: 1.7rem;
			bottom: 2.3rem;
		}
		.pp-handle {
			width: 1.8rem;
			height: 2.1rem;
		}
		.pp-label {
			font-size: 0.82rem;
			padding: 0.14rem 0.5rem 0.14rem 0.26rem;
		}
		.pp-label-icon {
			width: 1.25rem;
			height: 1.25rem;
		}

		/* B mobile */
		.pb-helper {
			font-size: 0.76rem;
			margin-bottom: 0.4rem;
		}
		.pb-stage {
			min-height: 27rem;
			padding: 0.9rem 0.4rem 0.7rem;
		}
		.pb-sun {
			right: 1.1rem;
			top: 0.9rem;
			width: 2.2rem;
			height: 2.2rem;
		}
		.pb-cloud.c1 {
			left: 1.1rem;
			top: 1.25rem;
			width: 1.9rem;
			height: 0.95rem;
		}
		.pb-cloud.c2 {
			right: 4.2rem;
			top: 3.1rem;
			width: 1.5rem;
			height: 0.8rem;
		}
		.pb-hedge {
			bottom: 27%;
			height: 3.8rem;
		}
		.pb-bush.b1 {
			left: 0.35rem;
		}
		.pb-bush.b2 {
			right: 0.35rem;
		}
		.pb-flowers {
			left: 4rem;
			bottom: 0.95rem;
			gap: 0.95rem;
		}
		.pb-postcard {
			margin-top: 0.9rem;
			width: 7.9rem;
			height: 7.1rem;
			padding: 0.55rem 0.6rem 0.45rem 0.75rem;
		}
		.pb-postcard-art {
			width: 5.5rem;
			height: 5.3rem;
		}
		.pb-stamp {
			right: 0.32rem;
			top: 0.32rem;
			width: 1.2rem;
			height: 1.35rem;
		}
		.pb-postmark {
			right: 1.55rem;
			top: 0.45rem;
		}
		.pb-postmark i {
			width: 1.2rem;
		}
		.pb-boxes {
			gap: 0.9rem;
			margin-top: auto;
			padding-bottom: 0.25rem;
		}
		.pb-box {
			padding: 0.15rem 0.15rem;
		}
		.pb-box-viz {
			width: 6.7rem;
			height: 8.6rem;
			transform: scale(0.86);
			transform-origin: bottom center;
		}
		.pb-post {
			width: 1.3rem;
			height: 3.4rem;
		}
		.pb-body {
			bottom: 3.05rem;
			width: 6.1rem;
			height: 3.95rem;
		}
		.pb-roof {
			bottom: 6.6rem;
			width: 6.7rem;
			height: 1.9rem;
		}
		.pb-slot {
			bottom: 7.05rem;
			width: 2.8rem;
		}
		.pb-flag {
			right: 0.5rem;
			bottom: 4.9rem;
		}
		.pb-lock {
			bottom: 8.2rem;
			width: 1.7rem;
			height: 1.7rem;
		}
		.pb-window {
			bottom: 3.65rem;
			width: 4rem;
			height: 1.85rem;
		}
		.pb-mini {
			width: 1.38rem;
			height: 1.38rem;
		}
		.pb-label {
			font-size: 0.82rem;
			padding: 0.14rem 0.5rem 0.14rem 0.26rem;
		}
		.pb-label-icon {
			width: 1.25rem;
			height: 1.25rem;
		}

		/* C mobile */
		.tx-stage {
			min-height: 27rem;
			padding: 0.9rem 0.35rem 0.6rem;
		}
		.tx-window {
			left: 0.45rem;
			top: 0.55rem;
			width: 3rem;
			height: 3.6rem;
			border-width: 0.3rem;
		}
		.tx-sun {
			right: 0.22rem;
			top: 0.22rem;
			width: 0.8rem;
			height: 0.8rem;
		}
		.tx-cloud {
			left: 0.18rem;
			top: 1.4rem;
			width: 0.95rem;
			height: 0.42rem;
		}
		.tx-shelf {
			right: 0.45rem;
			top: 1.7rem;
			width: 6.2rem;
			transform: scale(0.8);
			transform-origin: right top;
		}
		.tx-stars {
			right: 3.8rem;
			top: 4.1rem;
			gap: 0.65rem;
			transform: scale(0.86);
		}
		.tx-plant {
			left: 0.45rem;
			bottom: 0.45rem;
			transform: scale(0.72);
			transform-origin: bottom left;
		}
		.tx-scene-card {
			margin-top: 0.85rem;
			width: 6.9rem;
			height: 6.7rem;
		}
		.tx-scene-art {
			width: 5.3rem;
			height: 5.1rem;
		}
		.tx-track {
			height: 10rem;
		}
		.tx-wagon {
			width: 6.1rem;
		}
		.tx-wagon.left {
			left: 27%;
		}
		.tx-wagon.right {
			left: 73%;
		}
		.tx-wagon.roll {
			left: 50%;
		}
		.tx-wagon-body {
			width: 5.7rem;
			height: 4.2rem;
		}
		.tx-bed {
			left: 0.15rem;
			right: 0.15rem;
			bottom: 0.45rem;
			height: 2.7rem;
		}
		.tx-lid {
			left: 0.05rem;
			right: 0.05rem;
			top: 0.42rem;
			height: 1.1rem;
		}
		.tx-inner {
			left: 0.55rem;
			right: 0.55rem;
			bottom: 1.82rem;
			height: 1rem;
		}
		.tx-emblem {
			bottom: 0.68rem;
			width: 1.5rem;
			height: 1.5rem;
		}
		.tx-wheel {
			width: 1.25rem;
			height: 1.25rem;
			bottom: -0.36rem;
		}
		.tx-wheel.w1 {
			left: 0.9rem;
		}
		.tx-wheel.w2 {
			right: 0.9rem;
		}
		.tx-mini {
			top: -1.8rem;
			width: 2.6rem;
			height: 2.6rem;
		}
		.tx-label {
			font-size: 0.76rem;
			padding: 0.1rem 0.42rem 0.1rem 0.2rem;
			gap: 0.18rem;
		}
		.tx-label-icon {
			width: 1.2rem;
			height: 1.2rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.pp-pip,
		.pb-pip,
		.tx-pip,
		.pp-bin,
		.pp-bin-viz,
		.pp-lid,
		.pp-scene-card,
		.pb-helper,
		.pb-postcard,
		.pb-box,
		.pb-box-viz,
		.pb-flag,
		.pb-lock,
		.pb-label,
		.tx-wagon,
		.tx-wagon.roll,
		.tx-wagon-body,
		.tx-label {
			transition: none;
		}
		.pp-spark,
		.pp-cloud,
		.pp-mini.good,
		.pp-bin.good .pp-bin-viz,
		.pp-bin.wrong .pp-bin-viz,
		.pb-spark,
		.pb-cloud,
		.pb-postcard.picked,
		.pb-box.ready,
		.pb-mini.good,
		.pb-box.good .pb-box-viz,
		.pb-box.wrong .pb-box-viz,
		.pb-fly,
		.tx-spark,
		.tx-stars i,
		.tx-mini,
		.tx-steam i,
		.tx-wagon.roll .tx-wheel,
		.tx-wheel,
		.tx-wagon.wrong .tx-wagon-body {
			animation: none;
		}
		.pp-burst,
		.pb-burst,
		.tx-burst,
		.pb-fly {
			display: none;
		}
		.pp-ghost {
			transform: translate(-50%, -50%);
		}
		.pb-postcard.picked {
			transform: none;
		}
		.tx-steam {
			display: none;
		}
	}
</style>
