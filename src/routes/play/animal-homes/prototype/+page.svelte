<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Animal homes redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (animal → home and home → animal prompts):
	 *   A Garden trails     — tap a forked trail; the sticker hops along it to match.
	 *   B Hollow-tree doors — open little hinged doors in a hollow tree to peek inside.
	 *   C Sticker scrapbook — drag or tap a sticker from the glossy sheet onto the page.
	 * Switchable by tabs, the dev-only floating switcher or `?variant=A|B|C`.
	 * Temporary legacy/SVG art is used here; realistic 3D film `home.*` and
	 * `homeanimal.*` stickers are generated in the iteration round.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import { isHomeId, type HomeAnimalId, type HomeId } from '#lib/animal-homes.js';
	import {
		DEMO_BOARDS,
		DOOR_COLORS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		mechanicConfig,
		isPrototypeKey,
		trailPath,
		trailSpots,
		type Choice,
		type PrototypeMechanicKey
	} from '#lib/animal-homes-prototype.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import HomeArt from '#lib/components/HomeArt.svelte';
	import HomeAnimalArt from '#lib/components/HomeAnimalArt.svelte';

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
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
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

	// ── A — Garden trails ────────────────────────────────────────────────────
	interface TrailFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		size: number;
		choice: Choice;
	}
	let aBoard = $state(0);
	let aPips = $state<boolean[]>([false, false, false, false]);
	let aDone = $state(false);
	let aFeedback = $state<'correct' | 'wrong' | null>(null);
	let aWrong = $state<Choice | null>(null);
	let aRight = $state<Choice | null>(null);
	let aPaired = $state(false);
	let aMisses = $state(0);
	let aTravel = $state<TrailFlight | null>(null);
	let aStageEl = $state<HTMLDivElement | undefined>(undefined);
	const aTimers = new Set<ReturnType<typeof setTimeout>>();
	const aCurrent = $derived(aDone ? null : (DEMO_BOARDS[aBoard] ?? null));
	const aSpots = $derived(aCurrent ? trailSpots(aCurrent.options.length) : []);
	const aPromptIsHome = $derived(aCurrent?.mode === 'home-to-animal');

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
		aPaired = false;
		aMisses = 0;
		aTravel = null;
	}
	function aTap(option: Choice): void {
		if (aDone || aFeedback !== null || !aCurrent) return;
		if (option === aCurrent.answer) {
			aWrong = null;
			aRight = option;
			aFeedback = 'correct';
			aPaired = false;
			const animate = !reducedMotion() && aStageEl;
			if (animate && aStageEl) {
				const hubEl = aStageEl.querySelector<HTMLElement>('.gt-hub .gt-token');
				const destEl = aStageEl.querySelector<HTMLElement>(
					`.gt-dest[data-choice="${option}"] .gt-token`
				);
				if (hubEl && destEl) {
					const sr = aStageEl.getBoundingClientRect();
					const animalMode = aCurrent.mode === 'animal-to-home';
					const from = (animalMode ? hubEl : destEl).getBoundingClientRect();
					const to = (animalMode ? destEl : hubEl).getBoundingClientRect();
					const dx = to.left - from.left;
					const dy = to.top - from.top;
					aTravel = {
						x: from.left - sr.left + from.width / 2,
						y: from.top - sr.top + from.height / 2,
						dx,
						dy,
						hx: dx / 2,
						hy: dy / 2 - 34,
						size: from.width,
						choice: animalMode ? aCurrent.animal : option
					};
					aLater(560, () => {
						aPaired = true;
						aTravel = null;
					});
				} else {
					aPaired = true;
				}
			} else {
				aPaired = true;
			}
			aLater(1040, () => {
				aPips = aPips.map((done, index) => (index === aBoard ? true : done));
				aFeedback = null;
				aRight = null;
				aPaired = false;
				aTravel = null;
				if (aBoard + 1 >= DEMO_BOARDS.length) aDone = true;
				else aBoard += 1;
			});
		} else {
			aRight = null;
			aPaired = false;
			aWrong = option;
			aFeedback = 'wrong';
			aMisses += 1;
			aLater(WRONG_MS, () => {
				aFeedback = null;
				aWrong = null;
			});
		}
	}

	// ── B — Hollow-tree doors ────────────────────────────────────────────────
	let bBoard = $state(0);
	let bPips = $state<boolean[]>([false, false, false, false]);
	let bDone = $state(false);
	let bFeedback = $state<'correct' | 'wrong' | null>(null);
	let bWrong = $state<Choice | null>(null);
	let bRight = $state<Choice | null>(null);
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
	function bTap(option: Choice): void {
		if (bDone || bFeedback !== null || !bCurrent) return;
		if (option === bCurrent.answer) {
			bWrong = null;
			bRight = option;
			bFeedback = 'correct';
			bLater(1050, () => {
				bPips = bPips.map((done, index) => (index === bBoard ? true : done));
				bFeedback = null;
				bRight = null;
				if (bBoard + 1 >= DEMO_BOARDS.length) bDone = true;
				else bBoard += 1;
			});
		} else {
			bRight = null;
			bWrong = option;
			bFeedback = 'wrong';
			bMisses += 1;
			bLater(WRONG_MS, () => {
				bFeedback = null;
				bWrong = null;
			});
		}
	}

	// ── C — Sticker scrapbook ────────────────────────────────────────────────
	interface StickerFlight {
		x: number;
		y: number;
		dx: number;
		dy: number;
		hx: number;
		hy: number;
		w: number;
		choice: Choice;
	}
	let cBoard = $state(0);
	let cPips = $state<boolean[]>([false, false, false, false]);
	let cDone = $state(false);
	let cFeedback = $state<'correct' | 'wrong' | null>(null);
	let cWrong = $state<Choice | null>(null);
	let cRight = $state<Choice | null>(null);
	let cMisses = $state(0);
	let cPlaced = $state(false);
	let cHole = $state<Choice | null>(null);
	let cFlight = $state<StickerFlight | null>(null);
	let cGhost = $state<{ x: number; y: number } | null>(null);
	let cDragChoice = $state<Choice | null>(null);
	let cDragging = $state(false);
	let cDragOver = $state(false);
	let cPointerId = -1;
	let cStartX = 0;
	let cStartY = 0;
	let cDragUpAt = -1000;
	let cStageEl = $state<HTMLDivElement | undefined>(undefined);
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
		cPlaced = false;
		cHole = null;
		cFlight = null;
		cGhost = null;
		cDragChoice = null;
		cDragging = false;
		cDragOver = false;
		cPointerId = -1;
		cDragUpAt = -1000;
	}
	function cPlace(choice: Choice): void {
		if (cDone || cFeedback !== null || !cCurrent) return;
		if (choice === cCurrent.answer) {
			cWrong = null;
			cRight = choice;
			cFeedback = 'correct';
			cPlaced = false;
			cHole = choice;
			const animate = !reducedMotion() && cStageEl;
			if (animate && cStageEl) {
				const chip = cStageEl.querySelector<HTMLElement>(
					`.cs-sticker[data-choice="${choice}"] .cs-sticker-art`
				);
				const slot = cStageEl.querySelector<HTMLElement>('.cs-slot');
				if (chip && slot) {
					const sr = cStageEl.getBoundingClientRect();
					const fr = chip.getBoundingClientRect();
					const tr = slot.getBoundingClientRect();
					cFlight = {
						x: fr.left - sr.left + fr.width / 2,
						y: fr.top - sr.top + fr.height / 2,
						dx: tr.left + tr.width / 2 - (fr.left + fr.width / 2),
						dy: tr.top + tr.height / 2 - (fr.top + fr.height / 2),
						hx: (tr.left + tr.width / 2 - (fr.left + fr.width / 2)) / 2,
						hy: (tr.top + tr.height / 2 - (fr.top + fr.height / 2)) / 2 - 26,
						w: fr.width,
						choice
					};
					cLater(420, () => {
						cPlaced = true;
						cFlight = null;
					});
				} else {
					cPlaced = true;
				}
			} else {
				cPlaced = true;
			}
			cLater(1040, () => {
				cPips = cPips.map((done, index) => (index === cBoard ? true : done));
				cFeedback = null;
				cRight = null;
				cPlaced = false;
				cHole = null;
				cFlight = null;
				if (cBoard + 1 >= DEMO_BOARDS.length) cDone = true;
				else cBoard += 1;
			});
		} else {
			cRight = null;
			cPlaced = false;
			cWrong = choice;
			cFeedback = 'wrong';
			cMisses += 1;
			cLater(WRONG_MS, () => {
				cFeedback = null;
				cWrong = null;
			});
		}
	}
	function cDown(choice: Choice, event: PointerEvent): void {
		if (cDone || cFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		cPointerId = event.pointerId;
		cDragChoice = choice;
		cStartX = event.clientX;
		cStartY = event.clientY;
		cDragging = false;
		cDragOver = false;
		(event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
	}
	function cPointerMove(event: PointerEvent): void {
		if (cPointerId === -1 || event.pointerId !== cPointerId || !cDragChoice) return;
		if (!cDragging) {
			if (Math.hypot(event.clientX - cStartX, event.clientY - cStartY) < 8) return;
			cDragging = true;
		}
		cGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		cDragOver = !!under?.closest?.('[data-slot]');
	}
	function cPointerUp(event: PointerEvent): void {
		if (cPointerId === -1 || event.pointerId !== cPointerId) return;
		const choice = cDragChoice;
		const wasDrag = cDragging;
		const over = cDragOver;
		cPointerId = -1;
		cDragging = false;
		cDragOver = false;
		cGhost = null;
		cDragChoice = null;
		if (wasDrag) cDragUpAt = performance.now();
		if (choice && (!wasDrag || over)) cPlace(choice);
	}
	function cClick(choice: Choice): void {
		if (performance.now() - cDragUpAt < 500) return;
		cPlace(choice);
	}
	function cPointerCancel(event: PointerEvent): void {
		if (cPointerId !== -1 && event.pointerId !== cPointerId) return;
		cPointerId = -1;
		cDragging = false;
		cDragOver = false;
		cGhost = null;
		cDragChoice = null;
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
				ask: aDone ? '—' : choiceLabel(promptChoice(aBoard) as Choice),
				choice: aRight ? choiceLabel(aRight) : aWrong ? choiceLabel(aWrong) : '—',
				result: aDone ? 'done' : (aFeedback ?? 'idle'),
				misses: aMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: bDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${bBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				ask: bDone ? '—' : choiceLabel(promptChoice(bBoard) as Choice),
				choice: bRight ? choiceLabel(bRight) : bWrong ? choiceLabel(bWrong) : '—',
				result: bDone ? 'done' : (bFeedback ?? 'idle'),
				misses: bMisses
			};
		}
		let choice = '—';
		if (cRight) choice = choiceLabel(cRight);
		else if (cWrong) choice = choiceLabel(cWrong);
		else if (cDragging && cDragChoice) choice = `drag → ${choiceLabel(cDragChoice)}`;
		return {
			board: cDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${cBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			ask: cDone ? '—' : choiceLabel(promptChoice(cBoard) as Choice),
			choice,
			result: cDone ? 'done' : (cFeedback ?? (cDragging ? 'dragging' : 'idle')),
			misses: cMisses
		};
	});
</script>

{#snippet choiceArt(choice: Choice)}
	{#if isHomeId(choice)}
		<HomeArt home={choice} />
	{:else}
		<HomeAnimalArt animal={choice} />
	{/if}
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
	<title>Lumi — Animal homes redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.homes_name()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 · not shipped</span>
		<h1>Animal homes — 3 mechanics</h1>
		<p>
			Learning goal: <strong>
				Match each animal to where it lives — nest, water, hive, and more.
			</strong>
			Three genuinely different ways to match animals and homes in both directions:
			<strong>A Garden trails</strong>
			(a forked garden of trails around a signpost; tap a trail and the sticker hops along the path to
			its match), <strong>B Hollow-tree doors</strong> (a storybook hollow tree with little hinged
			doors; tap a door to swing it open and peek inside at the answer) and
			<strong>C Sticker scrapbook</strong>
			(a scrapbook page with a glossy sticker sheet; drag a sticker onto the page — or tap it — and it
			peels off and sticks next to its pair). Each runs the same four demo boards (bird → nest, bunny
			→ burrow, hive → bee, cushion → cat — both animal-to-home and home-to-animal prompts) with a coral
			wobble and Try again! on a wrong choice. Existing SVG/legacy art is used here as a placeholder;
			realistic 3D film <code>home.*</code> and <code>homeanimal.*</code> stickers are generated for the
			iteration round once a mechanic is picked. Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Animal homes mechanics">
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
					<h2 class="proto-title">{promptFor(aBoard)}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<div class="gt-stage" bind:this={aStageEl} data-feedback={aFeedback ?? ''}>
						<span class="gt-sky" aria-hidden="true"></span>
						<span class="gt-sun" aria-hidden="true"></span>
						<span class="gt-hill h1" aria-hidden="true"></span>
						<span class="gt-hill h2" aria-hidden="true"></span>
						<span class="gt-flower f1" aria-hidden="true"></span>
						<span class="gt-flower f2" aria-hidden="true"></span>
						<span class="gt-flower f3" aria-hidden="true"></span>
						<svg
							class="gt-paths"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{#each aSpots as spot, index (index)}
								{@const option = aCurrent.options[index]}
								<path
									class="gt-path"
									class:wrong={aFeedback === 'wrong' && aWrong === option}
									class:good={aFeedback === 'correct' && aRight === option}
									d={trailPath(spot.x, spot.y)}
									vector-effect="non-scaling-stroke"
								/>
							{/each}
						</svg>
						<div
							class="gt-hub"
							class:good={aFeedback === 'correct' && aCurrent.mode === 'home-to-animal'}
							class:up={aFeedback === 'correct' && aCurrent.mode === 'home-to-animal'}
						>
							<span
								class="gt-token big"
								class:gone={aFeedback === 'correct' && aCurrent.mode === 'animal-to-home'}
							>
								{@render choiceArt(
									aCurrent.mode === 'animal-to-home' ? aCurrent.animal : aCurrent.home
								)}
								{#if aPaired && aFeedback === 'correct' && aCurrent.mode === 'home-to-animal'}
									<span class="gt-badge">{@render choiceArt(aCurrent.animal)}</span>
								{/if}
							</span>
						</div>
						{#each aSpots as spot, index (index)}
							{@const option = aCurrent.options[index]}
							{@const isRight = aFeedback === 'correct' && aRight === option}
							{@const animalMode = aCurrent.mode === 'animal-to-home'}
							<button
								class="gt-dest"
								class:wrong={aFeedback === 'wrong' && aWrong === option}
								class:good={isRight}
								data-choice={option}
								style={`left:${spot.x}%; top:${spot.y}%;`}
								type="button"
								aria-label={choiceLabel(option)}
								disabled={aFeedback !== null}
								onclick={() => aTap(option)}
							>
								<span
									class="gt-token"
									class:hide={isRight && animalMode && !aPaired}
									class:left={isRight && !animalMode}
								>
									{@render choiceArt(option)}
									{#if isRight && animalMode && aPaired}
										<span class="gt-badge">{@render choiceArt(aCurrent.animal)}</span>
									{/if}
								</span>
								<span class="gt-label">{choiceLabel(option)}</span>
								{#if isRight && aPaired}{@render burstAt(spot.x, spot.y)}{/if}
							</button>
						{/each}
						{#if aTravel}
							<span
								class="gt-travel"
								style={`left:${aTravel.x}px; top:${aTravel.y}px; width:${aTravel.size}px; height:${aTravel.size}px; --gt-dx:${aTravel.dx}px; --gt-dy:${aTravel.dy}px; --gt-hx:${aTravel.hx}px; --gt-hy:${aTravel.hy}px;`}
								aria-hidden="true"
							>
								<span class="gt-token">{@render choiceArt(aTravel.choice)}</span>
							</span>
						{/if}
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
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<button class="btn" type="button" onclick={bStart}>Play again</button>
					</div>
				{:else if bCurrent}
					<p class="proto-kicker">Board {bBoard + 1} of {TOTAL_DEMO_BOARDS} · {bCurrent.label}</p>
					<h2 class="proto-title">{promptFor(bBoard)}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<div class="hd-stage" data-feedback={bFeedback ?? ''}>
						<span class="hd-canopy" aria-hidden="true"></span>
						<span class="hd-cloud c1" aria-hidden="true"></span>
						<span class="hd-cloud c2" aria-hidden="true"></span>
						<span class="hd-grass" aria-hidden="true"></span>
						<span class="hd-mushroom m1" aria-hidden="true"></span>
						<span class="hd-flower f1" aria-hidden="true"></span>
						<span class="hd-flower f2" aria-hidden="true"></span>
						<div class="hd-hang-sign">
							<span class="hd-sign-art">
								{@render choiceArt(promptChoice(bBoard) as Choice)}
							</span>
							<span class="hd-sign-q" aria-hidden="true">?</span>
						</div>
						<div class="hd-trunk">
							<span class="hd-knot k1" aria-hidden="true"></span>
							<span class="hd-knot k2" aria-hidden="true"></span>
							<div class="hd-doors cols-{bCurrent.options.length}">
								{#each bCurrent.options as option, index (option)}
									{@const isRight = bFeedback === 'correct' && bRight === option}
									{@const isWrong = bFeedback === 'wrong' && bWrong === option}
									<div
										class="hd-door-wrap"
										class:open={isRight}
										class:good={isRight}
										class:wrong={isWrong}
									>
										<div class="hd-alcove">
											<span class="hd-alcove-art">
												{@render choiceArt(option)}
												{#if isRight}
													<span class="hd-alcove-badge">
														{@render choiceArt(
															bCurrent.mode === 'animal-to-home' ? bCurrent.animal : bCurrent.home
														)}
													</span>
												{/if}
											</span>
											{#if isRight}{@render burstAt(50, 50)}{/if}
										</div>
										<button
											class="hd-door"
											style={`--door-color:${DOOR_COLORS[index % DOOR_COLORS.length]};`}
											type="button"
											data-choice={option}
											aria-label={choiceLabel(option)}
											disabled={bFeedback !== null}
											onclick={() => bTap(option)}
										>
											<span class="hd-plaque">
												<span class="hd-plaque-art">{@render choiceArt(option)}</span>
												<span class="hd-plaque-word">{choiceLabel(option)}</span>
											</span>
											<span class="hd-knob" aria-hidden="true"></span>
										</button>
									</div>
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
				<p class="proto-kicker">Board {cBoard + 1} of {TOTAL_DEMO_BOARDS} · {cCurrent.label}</p>
				<h2 class="proto-title">{promptFor(cBoard)}</h2>
				<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
				<div class="cs-desk" bind:this={cStageEl} data-feedback={cFeedback ?? ''}>
					<span class="cs-glow" aria-hidden="true"></span>
					<div class="cs-page">
						<span class="cs-tape t1" aria-hidden="true"></span>
						<span class="cs-tape t2" aria-hidden="true"></span>
						<div class="cs-prompt-card">
							<span class="cs-card-art">
								{@render choiceArt(promptChoice(cBoard) as Choice)}
							</span>
							<span class="cs-q" aria-hidden="true">?</span>
						</div>
						<span class="cs-plus" aria-hidden="true">+</span>
						<div
							class="cs-slot"
							class:over={cDragOver}
							class:good={cFeedback === 'correct' && cPlaced}
							class:landing={cFeedback === 'correct' && !cPlaced}
							data-slot={cCurrent.answer}
						>
							{#if cFeedback === 'correct' && cPlaced && cRight}
								<span class="cs-slot-art">
									{@render choiceArt(cRight)}
									<span class="cs-slot-badge">
										{@render choiceArt(promptChoice(cBoard) as Choice)}
									</span>
								</span>
								{@render burstAt(50, 50)}
							{:else}
								<span class="cs-slot-mark" aria-hidden="true">?</span>
							{/if}
						</div>
					</div>
					<div class="cs-sheet">
						<span class="cs-sheet-pin" aria-hidden="true"></span>
						<span class="cs-sheet-title" aria-hidden="true">Sticker sheet</span>
						<div class="cs-stickers cols-{cCurrent.options.length}">
							{#each cCurrent.options as option, index (option)}
								{@const hole = cHole === option && cFeedback === 'correct'}
								<button
									class="cs-sticker"
									class:hole
									class:shaking={cFeedback === 'wrong' && cWrong === option}
									class:lifted={cDragging && cDragChoice === option}
									type="button"
									data-choice={option}
									aria-label={choiceLabel(option)}
									disabled={cFeedback !== null}
									onpointerdown={(event) => cDown(option, event)}
									onclick={() => cClick(option)}
								>
									<span class="cs-sticker-art">
										{#if !hole}{@render choiceArt(option)}{/if}
									</span>
									<span class="cs-sticker-word">{choiceLabel(option)}</span>
								</button>
							{/each}
						</div>
					</div>
					{#if cFlight}
						<span
							class="cs-fly"
							style={`left:${cFlight.x}px; top:${cFlight.y}px; width:${cFlight.w}px; height:${cFlight.w}px; --cs-dx:${cFlight.dx}px; --cs-dy:${cFlight.dy}px; --cs-hx:${cFlight.hx}px; --cs-hy:${cFlight.hy}px;`}
							aria-hidden="true"
						>
							<span class="cs-fly-art">{@render choiceArt(cFlight.choice)}</span>
						</span>
					{/if}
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

{#if cGhost && cDragChoice}
	<span class="cs-ghost" style={`left:${cGhost.x}px; top:${cGhost.y}px;`} aria-hidden="true">
		{@render choiceArt(cDragChoice)}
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
	onpointermove={cPointerMove}
	onpointerup={cPointerUp}
	onpointercancel={cPointerCancel}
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

	/* shared sparks + pips ------------------------------------------------ */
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
			transform 160ms ease;
	}

	.pips-a .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-a .bp-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		border-style: solid;
		transform: scale(1.05);
	}

	.pips-a .bp-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-b .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #b7c9a8;
		background: #f7fbf3;
	}

	.pips-b .bp-pip.full {
		background: #8fce86;
		border-color: #4f9f4a;
		border-style: solid;
		transform: scale(1.05);
	}

	.pips-b .bp-pip.full::before {
		content: '✓';
		color: #285d2c;
		font-size: 0.9rem;
		font-weight: 900;
	}

	.pips-c .bp-pip {
		width: 1.55rem;
		height: 1.55rem;
		border-radius: 50%;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
	}

	.pips-c .bp-pip::before {
		content: '★';
		color: #e6d5b8;
		font-size: 0.8rem;
		line-height: 1;
	}

	.pips-c .bp-pip.full {
		border: 2px solid #fff;
		box-shadow:
			0 0 0 1.5px #d18a12,
			0 0.15rem 0 rgba(120, 75, 20, 0.25);
		background: #f5b326;
		transform: rotate(-6deg) scale(1.05);
	}

	.pips-c .bp-pip.full::before {
		color: #fffdf7;
	}

	/* ═════════════════════════════════════════════════════════════════════════
	   A — Garden trails
	   ═════════════════════════════════════════════════════════════════════════ */
	.gt-stage {
		position: relative;
		height: 31rem;
		border-radius: 1.35rem;
		border: 1px solid #b9d9a8;
		overflow: hidden;
		background: linear-gradient(180deg, #cfeafa 0%, #e8f6ff 45%, #d8efc0 45%, #b8e0a0 100%);
		box-sizing: border-box;
	}

	.gt-sky {
		position: absolute;
		inset: 0 0 55% 0;
		background: radial-gradient(circle at 20% 30%, rgba(255, 255, 255, 0.6), transparent 45%);
		pointer-events: none;
	}
	.gt-sun {
		position: absolute;
		right: 1.2rem;
		top: 0.9rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0 0.5rem rgba(255, 214, 110, 0.35);
		pointer-events: none;
	}
	.gt-hill {
		position: absolute;
		border-radius: 50%;
		background: #a4d78b;
		pointer-events: none;
	}
	.gt-hill.h1 {
		left: -18%;
		bottom: 14%;
		width: 70%;
		height: 32%;
		background: #b6e09e;
	}
	.gt-hill.h2 {
		right: -20%;
		bottom: 8%;
		width: 78%;
		height: 34%;
		background: #9fd487;
	}
	.gt-flower {
		position: absolute;
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.18rem rgba(255, 255, 255, 0.65);
		pointer-events: none;
	}
	.gt-flower.f1 {
		left: 8%;
		bottom: 10%;
		background: #f4a3c0;
	}
	.gt-flower.f2 {
		left: 62%;
		bottom: 6%;
	}
	.gt-flower.f3 {
		right: 7%;
		bottom: 35%;
		background: #fffdf7;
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
		stroke: #e8d3a8;
		stroke-width: 3;
		stroke-dasharray: 5 6;
		stroke-linecap: round;
		transition: stroke 180ms ease;
	}
	.gt-path.wrong {
		stroke: #e4574f;
		stroke-dasharray: none;
		animation: gt-path-shake 420ms ease;
	}
	.gt-path.good {
		stroke: #4f9f4a;
		stroke-dasharray: none;
		stroke-width: 4;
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
		padding: 0.5rem;
		border-radius: 50%;
		border: 3px solid #b98a55;
		background: #fffdf7;
		box-shadow:
			0 0.3rem 0 rgba(120, 80, 35, 0.25),
			0 0.45rem 0.8rem rgba(60, 40, 20, 0.18);
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			opacity 160ms ease;
	}
	.gt-token.big {
		width: 6rem;
		height: 6rem;
		padding: 0.65rem;
		border-width: 3.5px;
		border-color: #d9a35a;
		box-shadow:
			0 0.35rem 0 rgba(120, 80, 35, 0.28),
			0 0.6rem 1rem rgba(60, 40, 20, 0.22);
	}
	.gt-token :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.gt-token.gone {
		opacity: 0;
		transform: scale(0.7);
	}
	.gt-token.hide {
		opacity: 0.25;
	}
	.gt-token.left {
		opacity: 0.3;
	}
	.gt-hub.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.35rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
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
	}
	.gt-badge :global(svg) {
		display: block;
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
	.gt-dest .gt-token {
		background: #fffaf0;
	}
	.gt-dest.good .gt-token {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.35),
			0 0.3rem 0 rgba(60, 120, 60, 0.3);
		animation: gt-hop 420ms ease;
	}
	.gt-dest.wrong .gt-token {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.3),
			0 0.3rem 0 rgba(150, 50, 45, 0.25);
		animation: gt-shake 420ms ease;
	}
	.gt-dest.wrong .gt-label {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
	}
	.gt-label {
		padding: 0.14rem 0.55rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 1.5px solid #d9b889;
		font-size: 0.82rem;
		font-weight: 800;
		line-height: 1.15;
		box-shadow: 0 0.15rem 0 rgba(90, 60, 25, 0.18);
		white-space: nowrap;
	}
	.gt-travel {
		position: absolute;
		transform: translate(-50%, -50%);
		z-index: 7;
		pointer-events: none;
		animation: gt-fly 560ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}
	.gt-travel .gt-token {
		width: 100%;
		height: 100%;
		background: #fffaf0;
		box-shadow:
			0 0 0 0.22rem rgba(255, 253, 247, 0.8),
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.28);
	}
	@keyframes gt-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--gt-hx)), calc(-50% + var(--gt-hy))) scale(1.14)
				rotate(6deg);
		}
		100% {
			transform: translate(calc(-50% + var(--gt-dx)), calc(-50% + var(--gt-dy))) scale(1)
				rotate(0deg);
		}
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

	/* ═════════════════════════════════════════════════════════════════════════
	   B — Hollow-tree doors
	   ═════════════════════════════════════════════════════════════════════════ */
	.hd-stage {
		position: relative;
		padding: 2.5rem 0.9rem 1.15rem;
		border-radius: 1.35rem;
		border: 1px solid #bcd9c8;
		overflow: hidden;
		background: linear-gradient(180deg, #cfeafa 0%, #e9f6ff 44%, #dff2c6 44%, #c3e6a5 100%);
		box-sizing: border-box;
	}
	.hd-canopy {
		position: absolute;
		left: 50%;
		top: -2.8rem;
		transform: translateX(-50%);
		width: 112%;
		height: 7rem;
		border-radius: 50% 50% 46% 54% / 66% 62% 38% 34%;
		background:
			radial-gradient(circle at 18% 55%, #8ccf85 0 24%, transparent 25%),
			radial-gradient(circle at 40% 34%, #78c272 0 30%, transparent 31%),
			radial-gradient(circle at 63% 42%, #8ccf85 0 26%, transparent 27%),
			radial-gradient(circle at 84% 58%, #7ec877 0 24%, transparent 25%), #6bb964;
		box-shadow:
			inset 0 -0.45rem 0.7rem rgba(35, 90, 40, 0.28),
			0 0.35rem 0.7rem rgba(40, 90, 45, 0.2);
		pointer-events: none;
		z-index: 0;
	}
	.hd-cloud {
		position: absolute;
		height: 1.25rem;
		border-radius: 999px;
		background: #fff;
		opacity: 0.8;
		pointer-events: none;
	}
	.hd-cloud.c1 {
		left: 5%;
		top: 1rem;
		width: 3.6rem;
	}
	.hd-cloud.c2 {
		right: 6%;
		top: 1.5rem;
		width: 2.6rem;
		opacity: 0.65;
	}
	.hd-grass {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.6rem;
		background: repeating-linear-gradient(100deg, #8ecf6e 0 0.35rem, #79bd5c 0.35rem 0.7rem);
		opacity: 0.8;
		pointer-events: none;
	}
	.hd-mushroom {
		position: absolute;
		left: 1.2rem;
		bottom: 0.9rem;
		width: 1.5rem;
		height: 1.4rem;
		pointer-events: none;
	}
	.hd-mushroom::before {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 0.42rem;
		height: 0.7rem;
		background: #fff6e6;
		border-radius: 0.2rem;
		transform: translateX(-50%);
	}
	.hd-mushroom::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0;
		width: 1.5rem;
		height: 0.85rem;
		border-radius: 999px 999px 0.25rem 0.25rem;
		background: #e4574f;
		box-shadow:
			inset 0.3rem 0.2rem 0 -0.05rem #fff3e0,
			inset -0.35rem 0.25rem 0 -0.1rem #fff3e0;
	}
	.hd-flower {
		position: absolute;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #fff6a8;
		box-shadow: 0 0 0 0.16rem rgba(255, 255, 255, 0.6);
		pointer-events: none;
	}
	.hd-flower.f1 {
		right: 2rem;
		bottom: 0.9rem;
		background: #f4a3c0;
	}
	.hd-flower.f2 {
		right: 4.2rem;
		bottom: 0.6rem;
	}
	.hd-hang-sign {
		position: relative;
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		margin: 0 auto 0.75rem;
		padding: 0.35rem 0.7rem 0.35rem 0.4rem;
		border-radius: 1rem;
		border: 2px dashed #d9b27c;
		background: #fffdf7;
		box-shadow:
			0 0.28rem 0 rgba(110, 75, 35, 0.22),
			0 0.45rem 0.8rem rgba(60, 45, 25, 0.15);
	}
	.hd-hang-sign::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 0.2rem;
		height: 0.9rem;
		background: #a97a4a;
		border-radius: 999px;
		transform: translateX(-50%);
	}
	.hd-sign-art {
		display: grid;
		place-items: center;
		width: 3.1rem;
		height: 3.1rem;
		padding: 0.25rem;
		border-radius: 50%;
		background: #fff3d9;
		border: 2px solid #e2c08d;
		box-sizing: border-box;
	}
	.hd-sign-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.hd-sign-q {
		display: grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		background: #f5a623;
		color: #fffdf7;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
	}
	.hd-trunk {
		position: relative;
		z-index: 2;
		width: min(35rem, 98%);
		margin: 1.3rem auto 0;
		padding: 1rem 0.85rem 1.15rem;
		border-radius: 2rem;
		border: 2.5px solid #7a5738;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.07) 0 3px, transparent 3px 46px),
			linear-gradient(180deg, #bb8453, #9a6a3d);
		box-shadow:
			inset 0 0.35rem 0.7rem rgba(255, 240, 210, 0.26),
			inset 0 -0.5rem 0.9rem rgba(55, 30, 10, 0.32),
			0 0.5rem 0.9rem rgba(60, 40, 20, 0.24);
		box-sizing: border-box;
	}
	.hd-knot {
		position: absolute;
		border-radius: 50%;
		border: 2px solid rgba(90, 55, 25, 0.28);
		background: rgba(255, 235, 205, 0.12);
		pointer-events: none;
	}
	.hd-knot.k1 {
		left: 0.55rem;
		bottom: 0.55rem;
		width: 1.3rem;
		height: 1.3rem;
	}
	.hd-knot.k2 {
		right: 0.65rem;
		top: 0.55rem;
		width: 1rem;
		height: 1rem;
	}
	.hd-doors {
		--cols: 3;
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.65rem;
	}
	.hd-doors.cols-2 {
		--cols: 2;
		max-width: 19rem;
		margin: 0 auto;
	}
	.hd-doors.cols-3 {
		--cols: 3;
	}
	.hd-doors.cols-4 {
		--cols: 4;
	}
	.hd-doors.cols-5 {
		--cols: 5;
	}
	.hd-door-wrap {
		position: relative;
		height: 6.6rem;
		border-radius: 0.95rem;
		border: 2.5px solid #6d4a2c;
		background: linear-gradient(180deg, #fff3d6, #f6dfb7);
		box-shadow:
			inset 0 0 0 0.25rem rgba(110, 75, 35, 0.18),
			0 0.28rem 0 rgba(60, 35, 15, 0.28);
		overflow: hidden;
		box-sizing: border-box;
	}
	.hd-door-wrap.open {
		border-color: #4f9f4a;
		box-shadow:
			0 0 0 0.28rem rgba(103, 185, 106, 0.42),
			inset 0 0 0 0.25rem rgba(103, 185, 106, 0.2),
			0 0.28rem 0 rgba(50, 100, 50, 0.28);
	}
	.hd-door-wrap.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.28rem rgba(228, 87, 79, 0.38),
			0 0.28rem 0 rgba(140, 45, 40, 0.28);
	}
	.hd-alcove {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 50% 42%, #fff8e3 0%, #f3ddb4 62%, #d8b581 100%);
	}
	.hd-alcove-art {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.8rem;
		height: 3.8rem;
	}
	.hd-alcove-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.hd-alcove-badge {
		position: absolute;
		right: -0.85rem;
		bottom: -0.55rem;
		display: grid;
		place-items: center;
		width: 2.3rem;
		height: 2.3rem;
		padding: 0.2rem;
		border-radius: 50%;
		border: 2px solid #fffdf7;
		background: #fff2d6;
		box-shadow: 0 0.18rem 0.35rem rgba(60, 35, 15, 0.25);
		animation: hd-badge-pop 380ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}
	.hd-alcove-badge :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	@keyframes hd-badge-pop {
		0% {
			transform: scale(0.2);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
	.hd-door {
		position: absolute;
		inset: 0;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		width: 100%;
		height: 100%;
		padding: 0.3rem 0.2rem 0.35rem;
		border: 0;
		border-radius: 0.72rem;
		background:
			repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0 2px, transparent 2px 1.1rem),
			var(--door-color, #e4574f);
		box-shadow:
			inset 0 0.28rem 0.45rem rgba(255, 255, 255, 0.3),
			inset 0 -0.3rem 0.5rem rgba(60, 30, 10, 0.25);
		font: inherit;
		color: #fffdf7;
		cursor: pointer;
		transform-origin: left center;
		transition:
			transform 320ms cubic-bezier(0.3, 0.7, 0.3, 1),
			box-shadow 180ms ease;
		backface-visibility: hidden;
	}
	.hd-door:disabled {
		cursor: default;
	}
	.hd-door:focus-visible {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}
	.hd-door-wrap.open .hd-door {
		transform: perspective(520px) rotateY(-74deg);
		box-shadow: 0.25rem 0.2rem 0.5rem rgba(40, 25, 10, 0.3);
	}
	.hd-door-wrap.wrong .hd-door {
		animation: hd-wobble 420ms ease;
		box-shadow:
			0 0 0 0.2rem rgba(255, 253, 247, 0.5),
			inset 0 0.28rem 0.45rem rgba(255, 255, 255, 0.3);
	}
	@keyframes hd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		40% {
			transform: translateX(4px) rotate(1.5deg);
		}
		60% {
			transform: translateX(-3px) rotate(-1deg);
		}
		80% {
			transform: translateX(2px) rotate(0.6deg);
		}
	}
	.hd-plaque {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		max-width: 100%;
		padding: 0.2rem 0.32rem 0.24rem;
		border-radius: 0.55rem;
		background: #fffaf0;
		border: 1.5px solid #e2c69b;
		color: #5a3b24;
		box-shadow: 0 0.12rem 0 rgba(60, 35, 15, 0.25);
		box-sizing: border-box;
	}
	.hd-plaque-art {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
	}
	.hd-plaque-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.hd-plaque-word {
		font-size: 0.66rem;
		font-weight: 800;
		line-height: 1.05;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.hd-knob {
		position: absolute;
		right: 0.42rem;
		top: 50%;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe9a8, #d99a2b);
		box-shadow: 0 0.08rem 0.15rem rgba(60, 30, 10, 0.35);
		transform: translateY(-50%);
	}

	/* ═════════════════════════════════════════════════════════════════════════
	   C — Sticker scrapbook
	   ═════════════════════════════════════════════════════════════════════════ */
	.cs-desk {
		position: relative;
		padding: 1.15rem 1rem 1.05rem;
		border-radius: 1.35rem;
		border: 1px solid #d9c7a8;
		overflow: hidden;
		background:
			radial-gradient(circle at 18% 12%, #fff7e6 0%, transparent 42%),
			linear-gradient(180deg, #e7ecd8 0%, #dfe8ce 55%, #d2dfbd 100%);
		box-sizing: border-box;
	}
	.cs-glow {
		position: absolute;
		right: -20%;
		top: -30%;
		width: 60%;
		height: 120%;
		background: linear-gradient(115deg, rgba(255, 255, 255, 0.5), transparent 62%);
		transform: rotate(12deg);
		pointer-events: none;
	}
	.cs-page {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		width: min(23rem, 94%);
		margin: 0 auto 0.85rem;
		padding: 1.15rem 0.9rem 0.95rem;
		border-radius: 0.9rem;
		border: 1px solid #e7d9c0;
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 1.5rem,
				rgba(120, 160, 200, 0.14) 1.5rem 1.55rem
			),
			#fffdf7;
		box-shadow:
			0 0.4rem 0.9rem rgba(70, 85, 50, 0.2),
			inset 0 0 0 0.22rem rgba(255, 255, 255, 0.5);
		transform: rotate(-0.6deg);
		box-sizing: border-box;
	}
	.cs-tape {
		position: absolute;
		top: -0.5rem;
		width: 2.8rem;
		height: 1rem;
		border-radius: 0.2rem;
		background: rgba(245, 197, 138, 0.82);
		box-shadow: 0 1px 2px rgba(90, 60, 30, 0.14);
	}
	.cs-tape.t1 {
		left: 0.8rem;
		transform: rotate(-5deg);
	}
	.cs-tape.t2 {
		right: 0.8rem;
		transform: rotate(4deg);
	}
	.cs-prompt-card {
		position: relative;
		display: grid;
		place-items: center;
		width: 7.2rem;
		height: 7.2rem;
		padding: 0.55rem;
		border-radius: 0.75rem;
		background: #fffaf0;
		border: 2px solid #e2c69b;
		box-shadow:
			0 0.25rem 0 rgba(120, 90, 50, 0.18),
			0 0.4rem 0.7rem rgba(70, 55, 30, 0.16);
		box-sizing: border-box;
	}
	.cs-card-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}
	.cs-card-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.cs-q {
		position: absolute;
		right: -0.55rem;
		top: -0.55rem;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #f5a623;
		border: 2px solid #fffdf7;
		color: #fffdf7;
		font-size: 1.05rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.18rem 0.35rem rgba(90, 55, 15, 0.25);
	}
	.cs-plus {
		font-size: 1.7rem;
		font-weight: 900;
		color: #c9ad7f;
		line-height: 1;
	}
	.cs-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 7.2rem;
		height: 7.2rem;
		padding: 0.55rem;
		border-radius: 0.8rem;
		border: 2.5px dashed #d6bb8f;
		background: rgba(255, 250, 240, 0.75);
		box-sizing: border-box;
		transition:
			border-color 140ms ease,
			background 140ms ease,
			box-shadow 140ms ease;
	}
	.cs-slot-mark {
		font-size: 1.9rem;
		font-weight: 900;
		color: #d9c19a;
		line-height: 1;
	}
	.cs-slot.over {
		border-color: #f5a623;
		background: #fff6df;
		box-shadow:
			0 0 0 0.28rem rgba(245, 166, 35, 0.34),
			0 0.25rem 0.5rem rgba(90, 55, 15, 0.15);
	}
	.cs-slot.landing {
		border-color: #5aa9e6;
		background: #f3fbff;
		box-shadow: 0 0 0 0.26rem rgba(90, 169, 230, 0.26);
	}
	.cs-slot.good {
		border-style: solid;
		border-color: #4f9f4a;
		background: #f1fbf0;
		box-shadow:
			0 0 0 0.3rem rgba(103, 185, 106, 0.34),
			0 0.25rem 0 rgba(60, 120, 60, 0.25);
	}
	.cs-slot-art {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		animation: cs-land 420ms cubic-bezier(0.3, 1.4, 0.55, 1);
	}
	.cs-slot-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.cs-slot-badge {
		position: absolute;
		right: -0.9rem;
		bottom: -0.65rem;
		display: grid;
		place-items: center;
		width: 2.7rem;
		height: 2.7rem;
		padding: 0.25rem;
		border-radius: 50%;
		border: 2.5px solid #fffdf7;
		background: #fff2d6;
		box-shadow: 0 0.22rem 0.45rem rgba(60, 35, 15, 0.25);
		animation: cs-badge-pop 380ms cubic-bezier(0.3, 1.5, 0.55, 1);
	}
	.cs-slot-badge :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	@keyframes cs-land {
		0% {
			transform: scale(1.35) rotate(-6deg);
			opacity: 0.6;
		}
		100% {
			transform: scale(1) rotate(0deg);
			opacity: 1;
		}
	}
	@keyframes cs-badge-pop {
		0% {
			transform: scale(0.2);
			opacity: 0;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}
	.cs-sheet {
		position: relative;
		z-index: 2;
		width: min(24rem, 96%);
		margin: 0 auto;
		padding: 0.75rem 0.8rem 0.7rem;
		border-radius: 1rem;
		border: 2px solid #c2d5e8;
		background:
			linear-gradient(135deg, rgba(255, 255, 255, 0.7), transparent 40%),
			repeating-linear-gradient(
				45deg,
				rgba(255, 255, 255, 0.35) 0 0.6rem,
				rgba(230, 243, 255, 0.45) 0.6rem 1.2rem
			),
			#f3f9ff;
		box-shadow:
			0 0.35rem 0 rgba(90, 120, 150, 0.25),
			0 0.55rem 0.9rem rgba(60, 85, 110, 0.18);
		box-sizing: border-box;
	}
	.cs-sheet-pin {
		position: absolute;
		left: 50%;
		top: -0.45rem;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ffe6a1, #d99a2b);
		box-shadow: 0 0.12rem 0.2rem rgba(70, 45, 15, 0.35);
		transform: translateX(-50%);
	}
	.cs-sheet-title {
		display: block;
		margin-bottom: 0.35rem;
		text-align: center;
		font-size: 0.66rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #7c99b5;
	}
	.cs-stickers {
		--cols: 3;
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: 0.5rem;
	}
	.cs-stickers.cols-2 {
		--cols: 2;
		max-width: 15rem;
		margin: 0 auto;
	}
	.cs-stickers.cols-3 {
		--cols: 3;
	}
	.cs-stickers.cols-4 {
		--cols: 4;
	}
	.cs-stickers.cols-5 {
		--cols: 5;
	}
	.cs-sticker {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		min-width: 0;
		padding: 0.35rem 0.25rem 0.3rem;
		border: 0;
		border-radius: 0.7rem;
		background: transparent;
		font: inherit;
		color: #5a3b24;
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.cs-sticker:disabled {
		cursor: default;
	}
	.cs-sticker:focus-visible .cs-sticker-art {
		outline: 3px solid #5aa9e6;
		outline-offset: 2px;
	}
	.cs-sticker-art {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		padding: 0.35rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		border: 2.5px solid #ffffff;
		box-shadow:
			0 0 0 1.2px #cfc3ae,
			0 0.22rem 0 rgba(90, 75, 50, 0.22),
			0 0.32rem 0.55rem rgba(60, 50, 30, 0.16);
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			opacity 140ms ease;
	}
	.cs-sticker-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.cs-sticker-word {
		max-width: 100%;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		overflow-wrap: anywhere;
	}
	.cs-sticker.hole .cs-sticker-art {
		background: rgba(255, 255, 255, 0.35);
		border-style: dashed;
		border-color: #c6d5e4;
		box-shadow: inset 0 1px 2px rgba(80, 105, 130, 0.2);
	}
	.cs-sticker.hole .cs-sticker-word {
		opacity: 0.45;
	}
	.cs-sticker.lifted .cs-sticker-art {
		opacity: 0.35;
		transform: scale(0.94);
	}
	.cs-sticker.shaking .cs-sticker-art {
		border-color: #e4574f;
		background: #ffe9e7;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.32),
			0 0.22rem 0 rgba(150, 50, 45, 0.25);
		animation: cs-shake 420ms ease;
	}
	.cs-sticker.shaking .cs-sticker-word {
		color: #b7372d;
	}
	@keyframes cs-shake {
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
	.cs-fly {
		position: absolute;
		z-index: 9;
		display: grid;
		place-items: center;
		padding: 0.3rem;
		border-radius: 0.65rem;
		background: #fffdf7;
		border: 2.5px solid #fff;
		box-shadow:
			0 0 0 1.2px #cfc3ae,
			0 0.65rem 1.1rem rgba(50, 35, 15, 0.28);
		box-sizing: border-box;
		pointer-events: none;
		transform: translate(-50%, -50%);
		animation: cs-fly 420ms cubic-bezier(0.3, 0.7, 0.3, 1) forwards;
	}
	.cs-fly-art {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}
	.cs-fly-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}
	@keyframes cs-fly {
		0% {
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
		50% {
			transform: translate(calc(-50% + var(--cs-hx)), calc(-50% + var(--cs-hy))) scale(1.12)
				rotate(-5deg);
		}
		100% {
			transform: translate(calc(-50% + var(--cs-dx)), calc(-50% + var(--cs-dy))) scale(0.95)
				rotate(4deg);
		}
	}
	.cs-ghost {
		position: fixed;
		z-index: 90;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
		padding: 0.4rem;
		border-radius: 0.7rem;
		background: #fffdf7;
		border: 2.5px solid #fff;
		box-shadow:
			0 0 0 1.2px #cfc3ae,
			0 0.7rem 1.3rem rgba(50, 35, 15, 0.32);
		transform: translate(-50%, -50%) rotate(-6deg) scale(1.06);
		pointer-events: none;
		box-sizing: border-box;
	}
	.cs-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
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
		min-width: 9.5rem;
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
			min-width: 8.4rem;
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
			padding: 0.4rem;
		}
		.gt-token.big {
			width: 5rem;
			height: 5rem;
			padding: 0.55rem;
		}
		.gt-badge {
			width: 2rem;
			height: 2rem;
			right: -0.45rem;
			bottom: -0.45rem;
		}
		.gt-label {
			font-size: 0.7rem;
			padding: 0.1rem 0.4rem;
		}
		.hd-stage {
			padding: 2.4rem 0.55rem 0.95rem;
		}
		.hd-trunk {
			padding: 0.8rem 0.55rem 0.9rem;
			margin-top: 1.1rem;
		}
		.hd-doors {
			gap: 0.45rem;
		}
		.hd-doors.cols-3,
		.hd-doors.cols-4,
		.hd-doors.cols-5 {
			--cols: 2;
		}
		.hd-doors.cols-5 {
			--cols: 3;
		}
		.hd-door-wrap {
			height: 5.8rem;
		}
		.hd-plaque-word {
			font-size: 0.62rem;
		}
		.hd-alcove-art {
			width: 3.1rem;
			height: 3.1rem;
		}
		.hd-alcove-badge {
			width: 1.95rem;
			height: 1.95rem;
			right: -0.75rem;
		}
		.cs-desk {
			padding: 0.95rem 0.55rem 0.85rem;
		}
		.cs-page {
			gap: 0.45rem;
			padding: 1rem 0.55rem 0.8rem;
		}
		.cs-prompt-card,
		.cs-slot {
			width: 6rem;
			height: 6rem;
			padding: 0.45rem;
		}
		.cs-sheet {
			padding: 0.65rem 0.5rem 0.55rem;
		}
		.cs-stickers {
			gap: 0.35rem;
		}
		.cs-stickers.cols-4,
		.cs-stickers.cols-5 {
			--cols: 3;
		}
		.cs-sticker-art {
			width: 2.9rem;
			height: 2.9rem;
			padding: 0.28rem;
		}
		.cs-sticker-word {
			font-size: 0.64rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.bp-pip,
		.gt-token,
		.gt-path,
		.hd-door,
		.cs-slot,
		.cs-sticker-art,
		.proto-switcher-arrow {
			transition: none;
		}
		.bp-spark,
		.gt-travel,
		.gt-path.wrong,
		.gt-dest.wrong .gt-token,
		.gt-dest.good .gt-token,
		.gt-hub.good .gt-token,
		.gt-badge,
		.hd-door-wrap.wrong .hd-door,
		.hd-alcove-badge,
		.cs-slot-art,
		.cs-slot-badge,
		.cs-fly,
		.cs-sticker.shaking .cs-sticker-art {
			animation: none;
		}
		.bp-burst {
			display: none;
		}
	}
</style>
