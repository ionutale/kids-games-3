<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Animal homes redesign, round 3 (Morning garden refinements).
	 * The user picked A — Morning garden trails in round 2 and asked to iterate again.
	 * Three fresh interaction + sticker/UI variations on the chosen garden-trail mechanic:
	 *   A Golden morning garden  — golden sunrise light, sunflower pips, glowing trail trace.
	 *   B Garden trail ride      — drag the hub sticker along a glowing trail onto a signpost
	 *                              (tap a signpost still works as fallback).
	 *   C Terrace pots garden    — terraced hillside, terracotta pot tokens, pebble-step trails
	 *                              that sprout leaves on a match.
	 * Same four demo boards, same realistic stickers from round 2. Switch with tabs, the
	 * dev-only floating switcher or `?variant=A|B|C`. Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isHomeId, type HomeAnimalId, type HomeId } from '#lib/animal-homes.js';
	import {
		DEMO_BOARDS,
		PROTOTYPE_ITERATIONS,
		STICKER_SHEET,
		TOTAL_DEMO_BOARDS,
		iterationConfig,
		isPrototypeKey,
		stickerForChoice,
		trailPath,
		trailSpots,
		type Choice,
		type PrototypeIterationKey
	} from '#lib/animal-homes-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';

	const WRONG_MS = 900;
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
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/animal-homes', { locale }));

	function reducedMotion(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function animalLabel(animal: HomeAnimalId): string {
		if (animal === 'bird') return m.homes_bird();
		if (animal === 'fish') return m.homes_fish();
		if (animal === 'bunny') return m.homes_bunny();
		if (animal === 'dog') return m.homes_dog();
		if (animal === 'bear') return m.homes_bear();
		if (animal === 'bee') return m.homes_bee();
		return m.homes_cat();
	}

	function homeLabel(home: HomeId): string {
		if (home === 'nest') return m.homes_nest();
		if (home === 'water') return m.homes_water();
		if (home === 'burrow') return m.homes_burrow();
		if (home === 'kennel') return m.homes_kennel();
		if (home === 'cave') return m.homes_cave();
		if (home === 'hive') return m.homes_hive();
		return m.homes_cushion();
	}

	function choiceLabel(choice: Choice): string {
		return isHomeId(choice) ? homeLabel(choice) : animalLabel(choice);
	}

	function promptFor(boardIndex: number): string {
		const board = DEMO_BOARDS[boardIndex];
		if (!board) return '';
		return board.mode === 'animal-to-home'
			? m.homes_prompt_home({ animal: animalLabel(board.animal) })
			: m.homes_prompt_animal({ home: homeLabel(board.home) });
	}

	function promptChoice(boardIndex: number): Choice | null {
		const board = DEMO_BOARDS[boardIndex];
		if (!board) return null;
		return board.mode === 'animal-to-home' ? board.animal : board.home;
	}

	// ── Shared garden-trails engine ──────────────────────────────────────────
	interface TrailFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		size: number;
		choice: Choice;
		extra: string;
	}
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<Choice | null>(null);
	let right = $state<Choice | null>(null);
	let paired = $state(false);
	let misses = $state(0);
	let travel = $state<TrailFlight | null>(null);
	let dropPair = $state(false);
	let hubGiven = $state(false);
	let stageEl = $state<HTMLDivElement | undefined>(undefined);
	const timers = new Set<ReturnType<typeof setTimeout>>();
	const current = $derived(done ? null : (DEMO_BOARDS[board] ?? null));
	const spots = $derived(current ? trailSpots(current.options.length) : []);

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
	function resetDrag(): void {
		dragPointerId = -1;
		dragMoved = false;
		dragActive = false;
		dragOver = null;
		dragGhost = null;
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
		travel = null;
		dropPair = false;
		hubGiven = false;
		resetDrag();
	}
	function advance(): void {
		pips = pips.map((complete, index) => (index === board ? true : complete));
		feedback = null;
		right = null;
		paired = false;
		travel = null;
		dropPair = false;
		hubGiven = false;
		if (board + 1 >= DEMO_BOARDS.length) done = true;
		else board += 1;
	}
	/** Tap / click flow (all iterations; drag also uses the drop flow below). */
	function tap(option: Choice): void {
		if (done || feedback !== null || !current) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			paired = false;
			dropPair = false;
			hubGiven = false;
			const animate = !reducedMotion() && stageEl;
			if (animate && stageEl) {
				const hubEl = stageEl.querySelector<HTMLElement>('.gt-hub .gt-token');
				const destEl = stageEl.querySelector<HTMLElement>(
					`.gt-dest[data-choice="${option}"] .gt-token`
				);
				if (hubEl && destEl) {
					const sr = stageEl.getBoundingClientRect();
					const animalMode = current.mode === 'animal-to-home';
					const from = (animalMode ? hubEl : destEl).getBoundingClientRect();
					const to = (animalMode ? destEl : hubEl).getBoundingClientRect();
					const dx = to.left - from.left;
					const dy = to.top - from.top;
					const extra =
						iteration === 'C'
							? `; --tp-x1:${dx * 0.46}px; --tp-y1:${dy * 0.46 - 34}px; --tp-x2:${dx * 0.74}px; --tp-y2:${dy * 0.74 - 4}px; --tp-x3:${dx * 0.9}px; --tp-y3:${dy * 0.9 - 14}px;`
							: '';
					travel = {
						x: from.left - sr.left + from.width / 2,
						y: from.top - sr.top + from.height / 2,
						dx,
						dy,
						hx: dx / 2,
						hy: dy / 2 - 34,
						size: from.width,
						choice: animalMode ? current.animal : option,
						extra
					};
					later(active.travelMs, () => {
						paired = true;
						travel = null;
					});
				} else {
					paired = true;
				}
			} else {
				paired = true;
			}
			later(active.advanceMs, advance);
		} else {
			right = null;
			paired = false;
			dropPair = false;
			hubGiven = false;
			wrong = option;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	// ── B — Garden trail ride drag flow ──────────────────────────────────────
	let dragActive = $state(false);
	let dragOver = $state<Choice | null>(null);
	let dragGhost = $state<{ x: number; y: number } | null>(null);
	let dragPointerId = -1;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragMoved = false;

	function hubPointerDown(event: PointerEvent): void {
		if (iteration !== 'B' || done || feedback !== null || !current) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		dragPointerId = event.pointerId;
		dragStartX = event.clientX;
		dragStartY = event.clientY;
		dragMoved = false;
		dragActive = false;
		dragOver = null;
		dragGhost = null;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function onPointerMove(event: PointerEvent): void {
		if (dragPointerId === -1 || event.pointerId !== dragPointerId) return;
		if (!dragMoved) {
			if (Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) < 8) return;
			dragMoved = true;
			dragActive = true;
		}
		dragGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		const dest = under?.closest?.('.gt-dest') as HTMLElement | null;
		dragOver = dest ? (dest.getAttribute('data-choice') as Choice) : null;
	}
	function onPointerUp(event: PointerEvent): void {
		if (dragPointerId === -1 || event.pointerId !== dragPointerId) return;
		const moved = dragMoved;
		const over = dragOver;
		resetDrag();
		if (moved && over) dragDrop(over);
	}
	function onPointerCancel(event: PointerEvent): void {
		if (dragPointerId !== -1 && event.pointerId !== dragPointerId) return;
		resetDrag();
	}
	function dragDrop(option: Choice): void {
		if (done || feedback !== null || !current) return;
		if (option === current.answer) {
			wrong = null;
			right = option;
			feedback = 'correct';
			dropPair = true;
			hubGiven = true;
			paired = false;
			travel = null;
			if (reducedMotion()) paired = true;
			else
				later(240, () => {
					paired = true;
				});
			later(active.advanceMs, advance);
		} else {
			right = null;
			paired = false;
			dropPair = false;
			hubGiven = false;
			wrong = option;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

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
		let choice = right ? choiceLabel(right) : wrong ? choiceLabel(wrong) : '—';
		let result: string = done ? 'done' : (feedback ?? 'idle');
		if (!done && dragActive) {
			result = 'dragging';
			choice = dragOver ? `drag → ${choiceLabel(dragOver)}` : '—';
		}
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			ask: done || !current ? '—' : choiceLabel(promptChoice(board) as Choice),
			choice,
			result,
			misses
		};
	});
</script>

{#snippet stickerImg(choice: Choice, alt: string)}
	<img class="gt-sticker" src={stickerForChoice(choice)} {alt} draggable="false" />
{/snippet}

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
	<title>Lumi — Animal homes redesign round 3 (Morning garden refinements)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.homes_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 3 · not shipped</span>
		<h1>Animal homes — Morning garden refinements</h1>
		<p>
			Chosen mechanic: <strong>A — Garden trails</strong> (round 1); iteration winner:
			<strong>A — Morning garden trails</strong>
			(round 2), asked to iterate again. Learning goal:
			<strong>Match each animal to where it lives — nest, water, hive, and more.</strong>
			Three fresh refinements on the same four demo boards (bird → nest, bunny → burrow, hive → bee, cushion
			→ cat; both animal → home and home → animal prompts), reusing the realistic 3D film die-cut stickers
			from round 2: 11 new masters (7 <code>home.nest|water|burrow|kennel|cave|hive|cushion</code>,
			4 <code>homeanimal.bird|bunny|bear|bee</code>, seeds 19101–19111) plus shared
			<code>kind.cat|dog|fish</code>. <strong>A Golden morning garden</strong> bathes the sunny
			garden in golden sunrise light with a rayed sun, picket fence, sunflowers, sunflower pips and
			a glowing trail trace behind the hop.
			<strong>B Garden trail ride</strong> lets the child drag the sticker from the hub signpost
			down a garden trail — the fork glows honey and the destination signpost lifts when hovered,
			dropping on the right match sticks the pair badge there (tap fallback still works).
			<strong>C Terrace pots garden</strong>
			stacks three grassy terraces with wooden ledges, terracotta rimmed pot tokens, a hub pot, pebble
			step trails and sprouting leaves on the matched pair. Play all three (tabs, the bottom pill, ←/→
			or <code>?variant=A|B|C</code>), then pick one. The realistic sticker set is shown in the tray
			below.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Animal homes Morning garden refinements">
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
				{@const animalMode = current.mode === 'animal-to-home'}
				{@const hubChoice = animalMode ? current.animal : current.home}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{promptFor(board)}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div
					class="gt-stage style-{iteration}"
					class:is-wrong={feedback === 'wrong'}
					class:is-good={feedback === 'correct'}
					data-feedback={feedback ?? ''}
					bind:this={stageEl}
				>
					{#if iteration === 'A'}
						<span class="am-glow" aria-hidden="true"></span>
						<span class="am-sun" aria-hidden="true"><span class="am-rays"></span></span>
						<span class="am-cloud c1" aria-hidden="true"></span>
						<span class="am-cloud c2" aria-hidden="true"></span>
						<span class="am-cloud c3" aria-hidden="true"></span>
						<span class="am-hill h1" aria-hidden="true"></span>
						<span class="am-hill h2" aria-hidden="true"></span>
						<span class="am-fence" aria-hidden="true"></span>
						<span class="am-sunflower s1" aria-hidden="true"></span>
						<span class="am-sunflower s2" aria-hidden="true"></span>
						<span class="am-sunflower s3" aria-hidden="true"></span>
						<span class="am-sunflower s4" aria-hidden="true"></span>
						<span class="am-flower f1" aria-hidden="true"></span>
						<span class="am-flower f2" aria-hidden="true"></span>
						<span class="am-flower f3" aria-hidden="true"></span>
						<span class="am-butterfly b1" aria-hidden="true"></span>
						<span class="am-butterfly b2" aria-hidden="true"></span>
					{:else if iteration === 'B'}
						<span class="rd-sky" aria-hidden="true"></span>
						<span class="rd-sun" aria-hidden="true"></span>
						<span class="rd-cloud c1" aria-hidden="true"></span>
						<span class="rd-cloud c2" aria-hidden="true"></span>
						<span class="rd-cloud c3" aria-hidden="true"></span>
						<span class="rd-hill h1" aria-hidden="true"></span>
						<span class="rd-hill h2" aria-hidden="true"></span>
						<span class="rd-fence" aria-hidden="true"></span>
						<span class="rd-flower f1" aria-hidden="true"></span>
						<span class="rd-flower f2" aria-hidden="true"></span>
						<span class="rd-flower f3" aria-hidden="true"></span>
						<span class="rd-flower f4" aria-hidden="true"></span>
						<span class="rd-butterfly b1" aria-hidden="true"></span>
						<span class="rd-butterfly b2" aria-hidden="true"></span>
					{:else}
						<span class="tp-sky" aria-hidden="true"></span>
						<span class="tp-ledge l1" aria-hidden="true"></span>
						<span class="tp-ledge l2" aria-hidden="true"></span>
						<span class="tp-ledge l3" aria-hidden="true"></span>
						<span class="tp-fence" aria-hidden="true"></span>
						<span class="tp-sun" aria-hidden="true"></span>
						<span class="tp-cloud c1" aria-hidden="true"></span>
						<span class="tp-cloud c2" aria-hidden="true"></span>
						<span class="tp-butterfly b1" aria-hidden="true"></span>
						<span class="tp-butterfly b2" aria-hidden="true"></span>
						<span class="tp-flower f1" aria-hidden="true"></span>
						<span class="tp-flower f2" aria-hidden="true"></span>
						<span class="tp-flower f3" aria-hidden="true"></span>
						<span class="tp-flower f4" aria-hidden="true"></span>
						<span class="tp-pot p1" aria-hidden="true">
							<span class="tp-pot-leaf a"></span>
							<span class="tp-pot-leaf b"></span>
						</span>
						<span class="tp-pot p2" aria-hidden="true">
							<span class="tp-pot-leaf a"></span>
							<span class="tp-pot-leaf b"></span>
						</span>
					{/if}

					<svg class="gt-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
						{#each spots as spot, index (index)}
							{@const option = current.options[index]}
							<path
								class="gt-path"
								class:wrong={feedback === 'wrong' && wrong === option}
								class:good={feedback === 'correct' && right === option}
								class:hot={iteration === 'B' && dragActive && dragOver === option}
								d={trailPath(spot.x, spot.y)}
								vector-effect="non-scaling-stroke"
							/>
						{/each}
						{#if iteration === 'A' && feedback === 'correct' && right}
							{#each spots as spot, index (index)}
								{#if current.options[index] === right}
									<path
										class="gt-trace"
										d={trailPath(spot.x, spot.y)}
										pathLength="1"
										vector-effect="non-scaling-stroke"
									/>
								{/if}
							{/each}
						{/if}
					</svg>

					<div
						class="gt-hub"
						class:good={feedback === 'correct' && current.mode === 'home-to-animal' && !dropPair}
						class:dragging={iteration === 'B' && dragActive}
					>
						{#if iteration === 'A'}
							<span class="am-leaf l1" aria-hidden="true"></span>
							<span class="am-leaf l2" aria-hidden="true"></span>
						{/if}
						<span
							class="gt-token big"
							class:gone={feedback === 'correct' && current.mode === 'animal-to-home' && !dropPair}
							class:given={hubGiven}
							role={iteration === 'B' ? 'button' : undefined}
							onpointerdown={hubPointerDown}
						>
							{@render stickerImg(hubChoice, choiceLabel(hubChoice))}
							{#if paired && feedback === 'correct' && current.mode === 'home-to-animal' && !dropPair}
								<span class="gt-badge">{@render stickerImg(current.animal, '')}</span>
							{/if}
						</span>
						{#if iteration === 'B' && feedback === null}
							<span class="gt-drag-hint" aria-hidden="true">Drag me!</span>
						{/if}
					</div>

					{#each spots as spot, index (index)}
						{@const option = current.options[index]}
						{@const isRight = feedback === 'correct' && right === option}
						<button
							class="gt-dest"
							class:wrong={feedback === 'wrong' && wrong === option}
							class:good={isRight}
							class:hot={iteration === 'B' && dragActive && dragOver === option}
							data-choice={option}
							style={`left:${spot.x}%; top:${spot.y}%;`}
							type="button"
							aria-label={choiceLabel(option)}
							disabled={feedback !== null}
							onclick={() => tap(option)}
						>
							<span
								class="gt-token"
								class:hide={isRight && animalMode && !paired}
								class:left={isRight && !animalMode && !dropPair}
							>
								{@render stickerImg(option, choiceLabel(option))}
								{#if isRight && paired && (animalMode || dropPair)}
									<span class="gt-badge">{@render stickerImg(hubChoice, '')}</span>
								{/if}
							</span>
							<span class="gt-label">{choiceLabel(option)}</span>
							{#if isRight && paired}{@render burstAt(spot.x, spot.y)}{/if}
						</button>
					{/each}

					{#if travel}
						<span
							class="gt-travel"
							style={`left:${travel.x}px; top:${travel.y}px; width:${travel.size}px; height:${travel.size}px; --gt-dx:${travel.dx}px; --gt-dy:${travel.dy}px; --gt-hx:${travel.hx}px; --gt-hy:${travel.hy}px;${travel.extra}`}
							aria-hidden="true"
						>
							<span class="gt-token">{@render stickerImg(travel.choice, '')}</span>
						</span>
					{/if}
				</div>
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Realistic stickers used in this round">
		<h2>
			Stickers in this round
			<small>
				same realistic set as round 2 — 11 new masters (seeds 19101–19111) + 3 shared <code>
					kind.*
				</code> reused
			</small>
		</h2>
		<div class="tray-grid">
			{#each STICKER_SHEET as item (item.artKey)}
				<figure class="tray-item" data-art-key={item.artKey}>
					<span class="tray-art">
						<img src={item.src} alt={item.name} draggable="false" />
					</span>
					<figcaption>
						<code>{item.artKey}</code>
						<small class:shared={item.source === 'shared'}>
							{item.source === 'new' ? 'new' : 'shared kind.*'}
						</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if dragGhost && dragActive && iteration === 'B' && current}
	<span class="gt-ghost" style={`left:${dragGhost.x}px; top:${dragGhost.y}px;`} aria-hidden="true">
		{@render stickerImg(current.mode === 'animal-to-home' ? current.animal : current.home, '')}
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
	onkeydown={onSwitcherKey}
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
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
		margin: 0.25rem 0 0.25rem;
		text-align: center;
		font-size: 1.8rem;
	}

	.proto-sub {
		margin: 0 auto 0.8rem;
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

	.proto-tray code {
		font-size: 0.85em;
		background: #f7ead4;
		padding: 0.03rem 0.25rem;
		border-radius: 0.25rem;
	}

	.tray-grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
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
		font-size: 0.66rem;
		background: transparent;
		padding: 0;
		color: #5a3b24;
		overflow-wrap: anywhere;
	}

	.tray-item figcaption small {
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #3f8f42;
	}

	.tray-item figcaption small.shared {
		color: #5a86b8;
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
		width: 1.65rem;
		height: 1.65rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-A .bp-pip.full {
		border: 0;
		background:
			radial-gradient(circle at 50% 50%, #7a4a1c 0 24%, #a86a2a 26% 34%, transparent 36%),
			repeating-conic-gradient(#f7b52c 0 18deg, #ffd35c 18deg 36deg);
		box-shadow: 0 0.12rem 0.25rem rgba(120, 70, 15, 0.25);
		transform: scale(1.1) rotate(12deg);
	}

	.pips-B .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #9bb48a;
		background: #f7fbf3;
	}

	.pips-B .bp-pip.full {
		background: #8fce86;
		border: 2px solid #4f8f4a;
		box-shadow: 0 0.14rem 0 rgba(50, 100, 55, 0.28);
		transform: scale(1.05);
	}

	.pips-B .bp-pip.full::before {
		content: '✓';
		color: #255b2a;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-C .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		border: 2px dashed #c97a52;
		background: #fff3e6;
	}

	.pips-C .bp-pip.full {
		border: 2px solid #a35a37;
		background: linear-gradient(#e5a37d, #d28058);
		box-shadow: 0 0.14rem 0 rgba(120, 65, 35, 0.28);
		transform: scale(1.05);
	}

	.pips-C .bp-pip.full::before {
		content: '✓';
		color: #fffdf7;
		font-size: 0.85rem;
		font-weight: 900;
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   Shared garden-trails stage structure
	   ═══════════════════════════════════════════════════════════════════════ */
	.gt-stage {
		position: relative;
		height: 31rem;
		border-radius: 1.35rem;
		overflow: hidden;
		box-sizing: border-box;
	}

	.gt-paths {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		z-index: 1;
	}

	.gt-path {
		fill: none;
		stroke-linecap: round;
		transition: stroke 180ms ease;
	}

	.gt-hub {
		position: absolute;
		left: 50%;
		top: 22%;
		transform: translate(-50%, -50%);
		z-index: 3;
	}

	.gt-token {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		padding: 0.45rem;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			opacity 160ms ease,
			box-shadow 180ms ease,
			border-color 180ms ease,
			background 180ms ease;
	}

	.gt-token.big {
		width: 6.2rem;
		height: 6.2rem;
	}

	.gt-sticker {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		pointer-events: none;
		user-select: none;
		filter: drop-shadow(0 2px 2px rgba(50, 30, 15, 0.18));
	}

	.gt-token.gone {
		opacity: 0;
		transform: scale(0.7);
	}

	.gt-token.hide {
		opacity: 0.25;
	}

	.gt-token.left {
		opacity: 0.32;
	}

	.gt-token.given {
		opacity: 0.38;
		transform: scale(0.96);
	}

	.gt-badge {
		position: absolute;
		right: -0.55rem;
		bottom: -0.55rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0.22rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #fff2d6;
		box-shadow: 0 0.2rem 0.4rem rgba(60, 40, 20, 0.25);
		animation: gt-badge-pop 360ms cubic-bezier(0.3, 1.5, 0.55, 1);
		z-index: 4;
		box-sizing: border-box;
	}

	.gt-badge .gt-sticker {
		width: 100%;
		height: 100%;
	}

	.gt-dest {
		position: absolute;
		transform: translate(-50%, -50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.3rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		z-index: 4;
	}

	.gt-dest:disabled {
		cursor: default;
	}

	.gt-dest:focus-visible .gt-token {
		outline: 3px solid #5aa9e6;
		outline-offset: 3px;
	}

	.gt-label {
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		white-space: nowrap;
	}

	.gt-travel {
		position: absolute;
		z-index: 7;
		pointer-events: none;
	}

	.gt-travel .gt-token {
		width: 100%;
		height: 100%;
		box-shadow:
			0 0 0 0.22rem rgba(255, 253, 247, 0.55),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.3);
	}

	.gt-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
		padding: 0.42rem;
		border-radius: 50%;
		border: 4px solid #5aa9e6;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #f4faff 70%, #e3f2fd 100%);
		box-shadow:
			0 0 0 0.28rem rgba(255, 253, 247, 0.7),
			0 0.7rem 1.2rem rgba(30, 60, 90, 0.32);
		transform: translate(-50%, -50%) rotate(-5deg) scale(1.05);
		pointer-events: none;
		box-sizing: border-box;
	}

	.gt-ghost .gt-sticker {
		width: 100%;
		height: 100%;
	}

	@keyframes gt-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.4rem) scale(1.06);
		}
	}

	@keyframes gt-badge-pop {
		0% {
			transform: scale(0.3);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes gt-shake {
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

	@keyframes gt-path-shake {
		0%,
		100% {
			stroke-width: 3;
		}
		50% {
			stroke-width: 6;
		}
	}

	/* shared butterfly wings */
	.am-butterfly,
	.rd-butterfly,
	.tp-butterfly {
		position: absolute;
		width: 0.6rem;
		height: 0.42rem;
		pointer-events: none;
		animation: flutter 2.4s ease-in-out infinite alternate;
	}

	.am-butterfly::before,
	.am-butterfly::after,
	.rd-butterfly::before,
	.rd-butterfly::after,
	.tp-butterfly::before,
	.tp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.3rem;
		height: 0.42rem;
		border-radius: 60% 60% 50% 50%;
		background: #f6a3c0;
	}

	.am-butterfly::before,
	.rd-butterfly::before,
	.tp-butterfly::before {
		left: 0;
		transform: rotate(-24deg);
	}

	.am-butterfly::after,
	.rd-butterfly::after,
	.tp-butterfly::after {
		right: 0;
		transform: rotate(24deg);
		background: #f8c04b;
	}

	@keyframes flutter {
		0% {
			transform: translate(0, 0) rotate(-6deg);
		}
		100% {
			transform: translate(0.35rem, -0.3rem) rotate(8deg);
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   A — Golden morning garden
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-A {
		background: linear-gradient(
			180deg,
			#f9d7a4 0%,
			#fde6bd 14%,
			#cfeafa 38%,
			#e9f6ff 44%,
			#d9f0bd 44%,
			#a9d98f 100%
		);
		border: 1px solid #c9a86b;
	}

	.am-glow {
		position: absolute;
		inset: 0 0 56% 0;
		background:
			radial-gradient(circle at 16% 18%, rgba(255, 236, 170, 0.85), transparent 42%),
			radial-gradient(circle at 82% 30%, rgba(255, 255, 255, 0.35), transparent 45%);
		pointer-events: none;
	}

	.am-sun {
		position: absolute;
		left: 1.25rem;
		top: 0.95rem;
		width: 3.2rem;
		height: 3.2rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6c8, #ffd66e 55%, #f6b23a);
		box-shadow:
			0 0 0 0.6rem rgba(255, 214, 110, 0.3),
			0 0 2.2rem rgba(255, 200, 90, 0.6);
		pointer-events: none;
	}

	.am-rays {
		position: absolute;
		inset: -1.4rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 222, 130, 0.55) 0 6deg,
			transparent 6deg 22deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 54%, #000 62%);
		mask: radial-gradient(circle, transparent 0 54%, #000 62%);
		pointer-events: none;
	}

	.am-cloud {
		position: absolute;
		height: 1.1rem;
		border-radius: 999px;
		background: #fffaf0;
		opacity: 0.9;
		pointer-events: none;
	}

	.am-cloud::before,
	.am-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.24rem;
		border-radius: 50%;
		background: #fffaf0;
	}

	.am-cloud::before {
		left: 18%;
		width: 1.45rem;
		height: 1.45rem;
	}

	.am-cloud::after {
		left: 46%;
		width: 1.8rem;
		height: 1.8rem;
	}

	.am-cloud.c1 {
		left: 28%;
		top: 1.3rem;
		width: 4rem;
	}

	.am-cloud.c2 {
		right: 22%;
		top: 2.6rem;
		width: 3rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.am-cloud.c3 {
		right: 5%;
		top: 1rem;
		width: 2.4rem;
		height: 0.75rem;
		opacity: 0.68;
	}

	.am-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.am-hill.h1 {
		left: -18%;
		bottom: 14%;
		width: 70%;
		height: 32%;
		background: radial-gradient(circle at 50% 30%, #c6e8ac, #b4dd98);
	}

	.am-hill.h2 {
		right: -20%;
		bottom: 8%;
		width: 78%;
		height: 34%;
		background: radial-gradient(circle at 50% 30%, #a8d98e, #96cc7e);
	}

	.am-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 55.5%;
		height: 0.62rem;
		background:
			linear-gradient(#fff9ec, #fff9ec) center / 100% 0.16rem no-repeat,
			repeating-linear-gradient(90deg, #fffdf7 0 0.4rem, transparent 0.4rem 0.82rem);
		opacity: 0.9;
		pointer-events: none;
	}

	.am-sunflower {
		position: absolute;
		bottom: 55.5%;
		width: 1.45rem;
		height: 2.1rem;
		pointer-events: none;
		transform-origin: bottom center;
	}

	.am-sunflower::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.14rem;
		height: 1.3rem;
		background: linear-gradient(#6aa84f, #4f8f3a);
		transform: translateX(-50%);
		border-radius: 999px;
	}

	.am-sunflower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 1.15rem;
		height: 1.15rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background:
			radial-gradient(circle at 50% 50%, #7a4a1c 0 24%, #a86a2a 26% 34%, transparent 36%),
			repeating-conic-gradient(#f7b52c 0 18deg, #ffd35c 18deg 36deg);
		box-shadow: 0 0.12rem 0.2rem rgba(100, 65, 20, 0.2);
	}

	.am-sunflower.s1 {
		left: 5%;
		transform: scale(0.92);
	}

	.am-sunflower.s2 {
		left: 63%;
		transform: scale(1.06);
	}

	.am-sunflower.s3 {
		right: 9%;
		transform: scale(0.86);
	}

	.am-sunflower.s4 {
		left: 31%;
		transform: scale(0.76);
	}

	.am-flower {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}

	.am-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.am-flower.f1 {
		left: 8%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.am-flower.f2 {
		left: 56%;
		bottom: 6%;
	}

	.am-flower.f3 {
		right: 8%;
		bottom: 30%;
		background: #fffdf7;
	}

	.am-butterfly.b1 {
		left: 22%;
		top: 19%;
	}

	.am-butterfly.b2 {
		right: 25%;
		top: 26%;
		animation-delay: 600ms;
		transform: scale(0.85);
	}

	.am-leaf {
		position: absolute;
		width: 1.5rem;
		height: 0.8rem;
		background: linear-gradient(135deg, #8fd07f, #5da85f);
		border-radius: 100% 0 100% 0;
		box-shadow: inset 0 0.08rem 0.15rem rgba(255, 255, 255, 0.35);
		pointer-events: none;
		z-index: 0;
	}

	.am-leaf.l1 {
		left: -1.15rem;
		top: 0.55rem;
		transform: rotate(-24deg);
	}

	.am-leaf.l2 {
		right: -1.15rem;
		top: 0.45rem;
		transform: scaleX(-1) rotate(-24deg);
	}

	.style-A .gt-path {
		stroke: #e4b06a;
		stroke-width: 3;
		stroke-dasharray: 5 6;
	}

	.style-A .gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: gt-path-shake 420ms ease;
	}

	.style-A .gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.gt-trace {
		fill: none;
		stroke: #fff2a8;
		stroke-width: 6;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: gt-trace 520ms ease-out forwards;
		filter: drop-shadow(0 0 4px rgba(255, 220, 120, 0.9));
		pointer-events: none;
	}

	@keyframes gt-trace {
		to {
			stroke-dashoffset: 0;
		}
	}

	.style-A .gt-hub .gt-token {
		z-index: 1;
	}

	.style-A .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 50%;
		border: 4px solid #c98f4e;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			inset 0 0 0 2px #fff3da,
			inset 0 0 0 4px rgba(201, 143, 78, 0.3),
			0 0.3rem 0 #a06a36,
			0 0.5rem 0.85rem rgba(70, 45, 20, 0.24);
	}

	.style-A .gt-token.big {
		padding: 0.65rem;
		border-color: #d99a3c;
		box-shadow:
			inset 0 0 0 2px #fff3da,
			inset 0 0 0 4px rgba(217, 154, 60, 0.36),
			0 0 0 0.42rem rgba(255, 214, 110, 0.4),
			0 0.35rem 0 #b0742e,
			0 0.6rem 1rem rgba(70, 45, 20, 0.26);
	}

	.style-A .gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-A .gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-A .gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 rgba(150, 50, 45, 0.25);
		animation: gt-shake 420ms ease;
	}

	.style-A .gt-label {
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		color: #5a3b24;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
	}

	.style-A .gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.style-A .gt-badge {
		background: #fff2d6;
		border-color: #fffdf7;
	}

	.style-A .gt-travel {
		transform: translate(-50%, -50%);
		animation: gt-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.style-A .gt-travel .gt-token {
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #fff5e1 75%, #f7e4c2 100%);
		box-shadow:
			0 0 0 0.24rem rgba(255, 253, 247, 0.85),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.28);
	}

	@keyframes gt-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--gt-hx)), calc(-50% + var(--gt-hy) - 4px)) scale(1.14)
				rotate(6deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1)
				rotate(0deg);
		}
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   B — Garden trail ride
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-B {
		background: linear-gradient(180deg, #bfe6fb 0%, #e6f6ff 44%, #d5efbb 44%, #a9d98f 100%);
		border: 1px solid #8fc1d9;
	}

	.rd-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.65), transparent 45%);
		pointer-events: none;
	}

	.rd-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff0b8, #ffd66e 60%, #f5b83a);
		box-shadow:
			0 0 0 0.55rem rgba(255, 214, 110, 0.32),
			0 0 1.6rem rgba(255, 206, 90, 0.45);
		pointer-events: none;
	}

	.rd-cloud {
		position: absolute;
		height: 1.1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		pointer-events: none;
	}

	.rd-cloud::before,
	.rd-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.24rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.rd-cloud::before {
		left: 18%;
		width: 1.45rem;
		height: 1.45rem;
	}

	.rd-cloud::after {
		left: 46%;
		width: 1.8rem;
		height: 1.8rem;
	}

	.rd-cloud.c1 {
		left: 7%;
		top: 1.2rem;
		width: 4.1rem;
	}

	.rd-cloud.c2 {
		right: 25%;
		top: 2.4rem;
		width: 2.9rem;
		height: 0.9rem;
		opacity: 0.78;
	}

	.rd-cloud.c3 {
		left: 34%;
		top: 0.75rem;
		width: 2.2rem;
		height: 0.7rem;
		opacity: 0.65;
	}

	.rd-hill {
		position: absolute;
		border-radius: 50%;
		pointer-events: none;
	}

	.rd-hill.h1 {
		left: -18%;
		bottom: 14%;
		width: 70%;
		height: 32%;
		background: radial-gradient(circle at 50% 30%, #c2e8aa, #b0dd96);
	}

	.rd-hill.h2 {
		right: -20%;
		bottom: 8%;
		width: 78%;
		height: 34%;
		background: radial-gradient(circle at 50% 30%, #aadb90, #96cc7e);
	}

	.rd-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 55.5%;
		height: 0.62rem;
		background:
			linear-gradient(#fff9ec, #fff9ec) center / 100% 0.16rem no-repeat,
			repeating-linear-gradient(90deg, #fffdf7 0 0.4rem, transparent 0.4rem 0.82rem);
		opacity: 0.88;
		pointer-events: none;
	}

	.rd-flower {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}

	.rd-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.rd-flower.f1 {
		left: 8%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.rd-flower.f2 {
		left: 60%;
		bottom: 5%;
	}

	.rd-flower.f3 {
		right: 7%;
		bottom: 35%;
		background: #fffdf7;
	}

	.rd-flower.f4 {
		left: 27%;
		bottom: 22%;
		background: #f4a3c0;
	}

	.rd-butterfly.b1 {
		left: 18%;
		top: 13%;
	}

	.rd-butterfly.b2 {
		right: 27%;
		top: 21%;
		animation-delay: 600ms;
		transform: scale(0.85);
	}

	.style-B .gt-path {
		stroke: #e3b979;
		stroke-width: 3;
		stroke-dasharray: 5 6;
	}

	.style-B .gt-path.hot {
		stroke: #f5a623;
		stroke-dasharray: none;
		stroke-width: 4.5;
		filter: drop-shadow(0 0 4px rgba(245, 166, 35, 0.75));
	}

	.style-B .gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: gt-path-shake 420ms ease;
	}

	.style-B .gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.style-B .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 50%;
		border: 4px solid #5aa9e6;
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #f4faff 70%, #e3f2fd 100%);
		box-shadow:
			inset 0 0 0 2px #eaf5ff,
			0 0.3rem 0 #3f86c2,
			0 0.5rem 0.85rem rgba(30, 60, 90, 0.22);
	}

	.style-B .gt-token.big {
		padding: 0.65rem;
		border-color: #4a97d8;
		box-shadow:
			inset 0 0 0 2px #eaf5ff,
			0 0 0 0.4rem rgba(110, 180, 235, 0.32),
			0 0.35rem 0 #3a7cb8,
			0 0.6rem 1rem rgba(30, 60, 90, 0.24);
	}

	.style-B .gt-hub .gt-token.big {
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.style-B .gt-hub.dragging .gt-token {
		opacity: 0.32;
		transform: scale(0.94);
	}

	.style-B .gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-B .gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.38),
			0 0.3rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}

	.style-B .gt-dest.hot .gt-token {
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.32rem rgba(245, 166, 35, 0.42),
			0 0 1.2rem rgba(245, 166, 35, 0.55),
			0 0.32rem 0 #b0742e;
		transform: translateY(-0.18rem) scale(1.06);
	}

	.style-B .gt-dest.hot .gt-label {
		background: #fff3d6;
		border-color: #f5a623;
	}

	.style-B .gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.32),
			0 0.3rem 0 rgba(150, 50, 45, 0.25);
		animation: gt-shake 420ms ease;
	}

	.style-B .gt-label {
		background: #fffdf7;
		border: 1.5px solid #b9d4e8;
		color: #3f5468;
		box-shadow: 0 0.15rem 0 rgba(40, 70, 100, 0.16);
	}

	.style-B .gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.style-B .gt-badge {
		background: #eef7ff;
		border-color: #fffdf7;
	}

	.style-B .gt-travel {
		transform: translate(-50%, -50%);
		animation: gt-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}

	.style-B .gt-travel .gt-token {
		background: radial-gradient(circle at 50% 38%, #fffdf7 0%, #f4faff 70%, #e3f2fd 100%);
	}

	.gt-drag-hint {
		position: absolute;
		left: calc(100% + 0.4rem);
		top: 50%;
		transform: translateY(-50%);
		padding: 0.16rem 0.5rem;
		border-radius: 999px;
		background: #fff6dd;
		border: 1.5px solid #f5a623;
		color: #8a5a1e;
		font-size: 0.68rem;
		font-weight: 800;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0.35rem rgba(110, 70, 20, 0.18);
		pointer-events: none;
		transition: opacity 140ms ease;
	}

	.gt-hub.dragging .gt-drag-hint {
		opacity: 0;
	}

	/* ═══════════════════════════════════════════════════════════════════════
	   C — Terrace pots garden
	   ═══════════════════════════════════════════════════════════════════════ */
	.style-C {
		background: linear-gradient(
			180deg,
			#cfeafa 0%,
			#eaf7ff 28%,
			#c6e7aa 28%,
			#b4df9a 52%,
			#a2d589 52%,
			#93cb7c 76%,
			#87c170 76%,
			#7cb968 100%
		);
		border: 1px solid #8fb87a;
	}

	.tp-sky {
		position: absolute;
		inset: 0 0 72% 0;
		background: radial-gradient(circle at 78% 8%, rgba(255, 255, 255, 0.5), transparent 40%);
		pointer-events: none;
	}

	.tp-ledge {
		position: absolute;
		left: 0;
		right: 0;
		height: 0.38rem;
		background: linear-gradient(#e2b57a, #b9814b);
		box-shadow:
			0 0.2rem 0.35rem rgba(70, 45, 20, 0.22),
			inset 0 0.08rem 0 rgba(255, 240, 210, 0.5);
		pointer-events: none;
		z-index: 0;
	}

	.tp-ledge.l1 {
		top: calc(28% - 0.19rem);
	}

	.tp-ledge.l2 {
		top: calc(52% - 0.19rem);
	}

	.tp-ledge.l3 {
		top: calc(76% - 0.19rem);
	}

	.tp-fence {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 71.6%;
		height: 0.6rem;
		background:
			linear-gradient(#fff9ec, #fff9ec) center / 100% 0.15rem no-repeat,
			repeating-linear-gradient(90deg, #fffdf7 0 0.38rem, transparent 0.38rem 0.78rem);
		opacity: 0.9;
		pointer-events: none;
	}

	.tp-sun {
		position: absolute;
		right: 1.1rem;
		top: 0.85rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff0b8, #ffd66e 60%, #f5b83a);
		box-shadow:
			0 0 0 0.5rem rgba(255, 214, 110, 0.32),
			0 0 1.5rem rgba(255, 206, 90, 0.45);
		pointer-events: none;
	}

	.tp-cloud {
		position: absolute;
		height: 1rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.88;
		pointer-events: none;
	}

	.tp-cloud::before,
	.tp-cloud::after {
		content: '';
		position: absolute;
		bottom: 0.22rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.tp-cloud::before {
		left: 18%;
		width: 1.3rem;
		height: 1.3rem;
	}

	.tp-cloud::after {
		left: 46%;
		width: 1.65rem;
		height: 1.65rem;
	}

	.tp-cloud.c1 {
		left: 7%;
		top: 1.1rem;
		width: 3.7rem;
	}

	.tp-cloud.c2 {
		right: 24%;
		top: 2.2rem;
		width: 2.7rem;
		height: 0.85rem;
		opacity: 0.76;
	}

	.tp-butterfly.b1 {
		left: 18%;
		top: 14%;
	}

	.tp-butterfly.b2 {
		right: 28%;
		top: 19%;
		animation-delay: 500ms;
		transform: scale(0.85);
	}

	.tp-flower {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.17rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}

	.tp-flower::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.2rem;
		height: 0.2rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translate(-50%, -50%);
	}

	.tp-flower.f1 {
		left: 9%;
		bottom: 8%;
		background: #f4a3c0;
	}

	.tp-flower.f2 {
		left: 52%;
		bottom: 20%;
	}

	.tp-flower.f3 {
		right: 11%;
		bottom: 30%;
		background: #fffdf7;
	}

	.tp-flower.f4 {
		left: 32%;
		bottom: 44%;
		background: #f4a3c0;
	}

	.tp-pot {
		position: absolute;
		width: 1.9rem;
		height: 2.2rem;
		pointer-events: none;
		z-index: 0;
	}

	.tp-pot::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.2rem;
		background: linear-gradient(#d98a5f, #b9653f);
		clip-path: polygon(8% 0, 92% 0, 78% 100%, 22% 100%);
		border-radius: 0.12rem;
	}

	.tp-pot::after {
		content: '';
		position: absolute;
		left: -0.08rem;
		right: -0.08rem;
		bottom: 1.12rem;
		height: 0.34rem;
		border-radius: 999px;
		background: linear-gradient(#e09a72, #c97a52);
		box-shadow: 0 0.1rem 0.18rem rgba(80, 45, 20, 0.25);
	}

	.tp-pot-leaf {
		position: absolute;
		top: 0.16rem;
		width: 0.72rem;
		height: 0.42rem;
		background: linear-gradient(135deg, #8fd07f, #5da85f);
		border-radius: 100% 0 100% 0;
	}

	.tp-pot-leaf.a {
		left: 0.32rem;
		transform: rotate(-18deg);
	}

	.tp-pot-leaf.b {
		right: 0.32rem;
		transform: scaleX(-1) rotate(-18deg);
	}

	.tp-pot.p1 {
		left: 3.5%;
		bottom: 27%;
	}

	.tp-pot.p2 {
		right: 4%;
		bottom: 8%;
	}

	.style-C .gt-path {
		stroke: #c9a26b;
		stroke-width: 4.5;
		stroke-dasharray: 0.8 8.2;
	}

	.style-C .gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		stroke-width: 4;
		animation: gt-path-shake 420ms ease;
	}

	.style-C .gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
	}

	.style-C .gt-token {
		display: grid;
		place-items: center;
		padding: 0.5rem;
		border-radius: 50%;
		border: 4px solid #c97a52;
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff3e2 72%, #f6dcc4 100%);
		box-shadow:
			inset 0 0 0 2px #ffead6,
			0 0.3rem 0 #a35a37,
			0 0.5rem 0.8rem rgba(80, 45, 20, 0.22);
	}

	.style-C .gt-token.big {
		padding: 0.65rem;
		border-color: #b9653f;
		box-shadow:
			inset 0 0 0 2px #ffead6,
			0 0 0 0.4rem rgba(217, 138, 95, 0.26),
			0 0.36rem 0 #9a4f2e,
			0 0.6rem 1rem rgba(80, 45, 20, 0.24);
	}

	.style-C .gt-token.big::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 100%;
		transform: translateX(-50%);
		width: 4.3rem;
		height: 1.5rem;
		background: linear-gradient(#dd9166, #b9653f);
		clip-path: polygon(5% 0, 95% 0, 78% 100%, 22% 100%);
		border-radius: 0.2rem;
		z-index: -1;
	}

	.style-C .gt-hub {
		z-index: 3;
	}

	.style-C .gt-hub .gt-token.big {
		z-index: 1;
	}

	.style-C .gt-dest .gt-token::before,
	.style-C .gt-dest .gt-token::after {
		content: '';
		position: absolute;
		top: -0.32rem;
		width: 0.66rem;
		height: 0.4rem;
		background: linear-gradient(135deg, #8fd07f, #5da85f);
		border-radius: 100% 0 100% 0;
		box-shadow: 0 0.08rem 0.12rem rgba(50, 90, 40, 0.2);
		pointer-events: none;
	}

	.style-C .gt-dest .gt-token::before {
		left: 16%;
		transform: rotate(-28deg);
	}

	.style-C .gt-dest .gt-token::after {
		right: 16%;
		transform: scaleX(-1) rotate(-28deg);
	}

	.style-C .gt-dest.good .gt-token::before {
		animation: tp-leaf-wiggle 420ms ease;
	}

	.style-C .gt-dest.good .gt-token::after {
		animation: tp-leaf-wiggle-r 420ms ease;
	}

	@keyframes tp-leaf-wiggle {
		0%,
		100% {
			transform: rotate(-28deg);
		}
		50% {
			transform: rotate(-8deg) scale(1.15);
		}
	}

	@keyframes tp-leaf-wiggle-r {
		0%,
		100% {
			transform: scaleX(-1) rotate(-28deg);
		}
		50% {
			transform: scaleX(-1) rotate(-8deg) scale(1.15);
		}
	}

	.style-C .gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.36),
			0 0.36rem 0 rgba(60, 120, 60, 0.32);
		animation: gt-hop 420ms ease;
	}

	.style-C .gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.36),
			0 0.3rem 0 rgba(60, 120, 60, 0.32);
		animation: gt-hop 420ms ease;
	}

	.style-C .gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: radial-gradient(circle at 50% 36%, #fff5f3 0%, #ffe3e0 72%, #ffd4ce 100%);
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0 rgba(150, 50, 45, 0.26);
		animation: gt-shake 420ms ease;
	}

	.style-C .gt-label {
		background: #fff7e6;
		border: 1.5px solid #c9a26b;
		border-radius: 0.45rem;
		color: #5a3b24;
		font-size: 0.8rem;
		box-shadow: 0 0.15rem 0 rgba(110, 70, 30, 0.22);
	}

	.style-C .gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}

	.style-C .gt-badge {
		background: #fff6dd;
		border-color: #fffdf7;
	}

	.style-C .gt-travel {
		transform: translate(-50%, -50%);
		animation: tp-leap 600ms cubic-bezier(0.35, 0.6, 0.4, 1) forwards;
	}

	.style-C .gt-travel .gt-token {
		background: radial-gradient(circle at 50% 36%, #fffdf7 0%, #fff3e2 72%, #f6dcc4 100%);
	}

	@keyframes tp-leap {
		0% {
			transform: translate(-50%, -50%) scale(1);
		}
		32% {
			transform: translate(calc(-50% + var(--tp-x1)), calc(-50% + var(--tp-y1))) scale(1.08)
				rotate(-4deg);
		}
		58% {
			transform: translate(calc(-50% + var(--tp-x2)), calc(-50% + var(--tp-y2))) scale(1);
		}
		82% {
			transform: translate(calc(-50% + var(--tp-x3)), calc(-50% + var(--tp-y3))) scale(1.05)
				rotate(3deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1);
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
		.gt-stage {
			height: 27rem;
		}
		.gt-token {
			width: 3.7rem;
			height: 3.7rem;
			padding: 0.38rem;
		}
		.gt-token.big {
			width: 5rem;
			height: 5rem;
			padding: 0.5rem;
		}
		.gt-badge {
			width: 2rem;
			height: 2rem;
			right: -0.45rem;
			bottom: -0.45rem;
		}
		.gt-label {
			font-size: 0.7rem;
			padding: 0.1rem 0.42rem;
		}
		.style-A .gt-token {
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.style-A .gt-token.big {
			padding: 0.52rem;
		}
		.style-B .gt-token {
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.style-B .gt-token.big {
			padding: 0.52rem;
		}
		.style-C .gt-token {
			padding: 0.42rem;
			border-width: 3.5px;
		}
		.style-C .gt-token.big {
			padding: 0.52rem;
		}
		.style-C .gt-token.big::after {
			width: 3.5rem;
			height: 1.25rem;
		}
		.style-C .gt-dest .gt-token::before,
		.style-C .gt-dest .gt-token::after {
			width: 0.54rem;
			height: 0.34rem;
			top: -0.26rem;
		}
		.am-sun {
			width: 2.5rem;
			height: 2.5rem;
			left: 0.85rem;
			top: 0.7rem;
		}
		.am-sunflower {
			width: 1.15rem;
			height: 1.7rem;
		}
		.am-sunflower::before {
			height: 1.05rem;
		}
		.am-sunflower::after {
			width: 0.95rem;
			height: 0.95rem;
		}
		.rd-sun,
		.tp-sun {
			width: 2.2rem;
			height: 2.2rem;
			right: 0.8rem;
			top: 0.7rem;
		}
		.tp-pot {
			transform: scale(0.82);
			transform-origin: bottom center;
		}
		.gt-drag-hint {
			font-size: 0.6rem;
			padding: 0.12rem 0.4rem;
			left: calc(100% + 0.3rem);
		}
		.gt-ghost {
			width: 3.7rem;
			height: 3.7rem;
			padding: 0.34rem;
		}
		.proto-tray {
			padding: 0.85rem 0.7rem 0.9rem;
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
		.gt-token,
		.gt-path,
		.gt-drag-hint,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.gt-stage .gt-travel,
		.gt-stage .gt-path.wrong,
		.gt-stage .gt-path.good,
		.gt-stage .gt-path.hot,
		.gt-stage .gt-dest.wrong .gt-token,
		.gt-stage .gt-dest.good .gt-token,
		.gt-stage .gt-hub.good .gt-token,
		.gt-badge,
		.gt-trace,
		.style-C .gt-dest.good .gt-token::before,
		.style-C .gt-dest.good .gt-token::after,
		.am-butterfly,
		.rd-butterfly,
		.tp-butterfly {
			animation: none;
		}
		.bp-burst,
		.gt-trace {
			display: none;
		}
	}
</style>
