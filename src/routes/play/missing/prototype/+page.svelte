<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — What is missing? redesign, round 2 (Market crate row iterations).
	 * Three interaction + sticker/UI iterations of the chosen round-1 mechanic A — Market crate
	 * row — over the same four demo boards, using shared realistic fruit.* stickers (plus the
	 * shared realistic bunny face.happy sticker in C):
	 *   A Storybook stall      — golden storybook stall; slatted lid flips open; tap a honey-gold coin.
	 *   B Riverside dock       — river quay + produce barge; drag a brass coin into the crate's slot (or tap).
	 *   C Bunny's lantern cart — dusk cart kept by Bunny; hanging number tags; fruit pop in with counting badges.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		blankIndexOf,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		rowText,
		type MissingDemoBoard,
		type PrototypeMechanicKey
	} from '#lib/missing-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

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
	const backHref = $derived(localizeHref('/play/missing', { locale }));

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
	const sbTimers = makeTimers();
	const rdTimers = makeTimers();
	const lcTimers = makeTimers();

	function countOf(n: number): number[] {
		return Array.from({ length: n }, (_, i) => i);
	}
	function slotProgress(board: MissingDemoBoard): string {
		return `${blankIndexOf(board.round) + 1} / ${board.round.slots.length}`;
	}

	// ── A — Storybook stall ─────────────────────────────────────────────────
	let sbBoard = $state(0);
	let sbPips = $state<boolean[]>([false, false, false]);
	let sbDone = $state(false);
	let sbFeedback = $state<'correct' | 'wrong' | null>(null);
	let sbWrong = $state<number | null>(null);
	let sbRight = $state<number | null>(null);
	let sbMisses = $state(0);

	const sbCurrent = $derived(DEMO_BOARDS[sbBoard] ?? DEMO_BOARDS[0]);
	const sbBusy = $derived(sbFeedback !== null);
	const sbFilled = $derived(sbFeedback === 'correct' && sbRight !== null);
	const sbLabel = $derived(rowText(sbCurrent.round));
	const sbHelper = $derived(
		sbFilled
			? `The lid flipped open — ${sbCurrent.round.answer} fruit fit the row!`
			: 'The empty crate needs a number. Tap a wooden number coin that fits!'
	);
	const sbCrates = $derived(
		sbCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (sbFilled ? sbCurrent.round.answer : null)
		}))
	);

	function sbStart(): void {
		sbTimers.clear();
		sbBoard = 0;
		sbPips = [false, false, false];
		sbDone = false;
		sbFeedback = null;
		sbWrong = null;
		sbRight = null;
		sbMisses = 0;
	}
	function sbAnswer(value: number): void {
		if (sbDone || sbFeedback !== null) return;
		if (value === sbCurrent.round.answer) {
			sbWrong = null;
			sbRight = value;
			sbFeedback = 'correct';
			sbTimers.later(ADVANCE_MS, () => {
				sbPips = sbPips.map((done, index) => (index === sbBoard ? true : done));
				sbFeedback = null;
				sbRight = null;
				if (sbBoard + 1 >= DEMO_BOARDS.length) sbDone = true;
				else sbBoard += 1;
			});
		} else {
			sbRight = null;
			sbWrong = value;
			sbFeedback = 'wrong';
			sbMisses += 1;
			sbTimers.later(WRONG_MS, () => {
				sbFeedback = null;
				sbWrong = null;
			});
		}
	}

	// ── B — Riverside dock ──────────────────────────────────────────────────
	let rdBoard = $state(0);
	let rdPips = $state<boolean[]>([false, false, false]);
	let rdDone = $state(false);
	let rdFeedback = $state<'correct' | 'wrong' | null>(null);
	let rdWrong = $state<number | null>(null);
	let rdRight = $state<number | null>(null);
	let rdMisses = $state(0);
	let rdDragValue = $state<number | null>(null);
	let rdDragActive = $state(false);
	let rdHover = $state(false);
	let rdGhost = $state<{ x: number; y: number } | null>(null);
	let rdPointerId = -1;
	let rdStartX = 0;
	let rdStartY = 0;
	let rdMoved = false;
	let rdSuppressClick = false;

	const rdCurrent = $derived(DEMO_BOARDS[rdBoard] ?? DEMO_BOARDS[0]);
	const rdBusy = $derived(rdFeedback !== null);
	const rdFilled = $derived(rdFeedback === 'correct' && rdRight !== null);
	const rdLabel = $derived(rowText(rdCurrent.round));
	const rdHelper = $derived(
		rdFilled
			? `Latch clicked — ${rdCurrent.round.answer} fruit fill the crate and fit the row!`
			: 'Drag a number coin into the brass slot — or just tap it — to fill the empty crate!'
	);
	const rdCrates = $derived(
		rdCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (rdFilled ? rdCurrent.round.answer : null)
		}))
	);

	function resetRdDrag(): void {
		rdPointerId = -1;
		rdMoved = false;
		rdDragActive = false;
		rdDragValue = null;
		rdHover = false;
		rdGhost = null;
	}
	function rdStart(): void {
		rdTimers.clear();
		rdBoard = 0;
		rdPips = [false, false, false];
		rdDone = false;
		rdFeedback = null;
		rdWrong = null;
		rdRight = null;
		rdMisses = 0;
		resetRdDrag();
	}
	function rdChoose(value: number): void {
		if (rdDone || rdFeedback !== null) return;
		resetRdDrag();
		if (value === rdCurrent.round.answer) {
			rdWrong = null;
			rdRight = value;
			rdFeedback = 'correct';
			rdTimers.later(ADVANCE_MS, () => {
				rdPips = rdPips.map((done, index) => (index === rdBoard ? true : done));
				rdFeedback = null;
				rdRight = null;
				if (rdBoard + 1 >= DEMO_BOARDS.length) rdDone = true;
				else rdBoard += 1;
			});
		} else {
			rdRight = null;
			rdWrong = value;
			rdFeedback = 'wrong';
			rdMisses += 1;
			rdTimers.later(WRONG_MS, () => {
				rdFeedback = null;
				rdWrong = null;
			});
		}
	}
	function rdDown(event: PointerEvent, value: number): void {
		if (rdDone || rdFeedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		rdPointerId = event.pointerId;
		rdStartX = event.clientX;
		rdStartY = event.clientY;
		rdDragValue = value;
		rdMoved = false;
		rdDragActive = false;
		rdHover = false;
		rdGhost = null;
	}
	function rdMove(event: PointerEvent): void {
		if (rdPointerId === -1 || event.pointerId !== rdPointerId || rdDragValue === null) return;
		if (!rdMoved) {
			if (Math.hypot(event.clientX - rdStartX, event.clientY - rdStartY) < 8) return;
			rdMoved = true;
			rdDragActive = true;
		}
		rdGhost = { x: event.clientX, y: event.clientY };
		const under = document.elementFromPoint(event.clientX, event.clientY) as Element | null;
		rdHover = !!under?.closest?.('.rd-slot, .rd-blank');
	}
	function rdUp(event: PointerEvent): void {
		if (rdPointerId === -1 || event.pointerId !== rdPointerId) return;
		const value = rdDragValue;
		const wasMoved = rdMoved;
		const over = rdHover;
		resetRdDrag();
		if (wasMoved) {
			rdSuppressClick = true;
			setTimeout(() => {
				rdSuppressClick = false;
			}, 0);
			if (over && value !== null && !rdDone && rdFeedback === null) rdChoose(value);
		}
	}
	function rdCancel(event: PointerEvent): void {
		if (rdPointerId === -1 || event.pointerId !== rdPointerId) return;
		resetRdDrag();
	}
	function rdClick(value: number): void {
		if (rdSuppressClick) return;
		rdChoose(value);
	}

	// ── C — Bunny's lantern cart ────────────────────────────────────────────
	let lcBoard = $state(0);
	let lcPips = $state<boolean[]>([false, false, false]);
	let lcDone = $state(false);
	let lcFeedback = $state<'correct' | 'wrong' | null>(null);
	let lcWrong = $state<number | null>(null);
	let lcRight = $state<number | null>(null);
	let lcMisses = $state(0);

	const lcCurrent = $derived(DEMO_BOARDS[lcBoard] ?? DEMO_BOARDS[0]);
	const lcBusy = $derived(lcFeedback !== null);
	const lcFilled = $derived(lcFeedback === 'correct' && lcRight !== null);
	const lcLabel = $derived(rowText(lcCurrent.round));
	const lcHelper = $derived(
		lcFilled
			? `Count with Bunny: 1 to ${lcCurrent.round.answer} — ${lcCurrent.round.answer} fruit fill the crate!`
			: 'The empty crate needs a number. Tap a hanging number tag that fits!'
	);
	const lcCrates = $derived(
		lcCurrent.round.slots.map((slot, index) => ({
			index,
			blank: slot === null,
			value: slot ?? (lcFilled ? lcCurrent.round.answer : null)
		}))
	);

	function lcStart(): void {
		lcTimers.clear();
		lcBoard = 0;
		lcPips = [false, false, false];
		lcDone = false;
		lcFeedback = null;
		lcWrong = null;
		lcRight = null;
		lcMisses = 0;
	}
	function lcAnswer(value: number): void {
		if (lcDone || lcFeedback !== null) return;
		if (value === lcCurrent.round.answer) {
			lcWrong = null;
			lcRight = value;
			lcFeedback = 'correct';
			lcTimers.later(ADVANCE_MS, () => {
				lcPips = lcPips.map((done, index) => (index === lcBoard ? true : done));
				lcFeedback = null;
				lcRight = null;
				if (lcBoard + 1 >= DEMO_BOARDS.length) lcDone = true;
				else lcBoard += 1;
			});
		} else {
			lcRight = null;
			lcWrong = value;
			lcFeedback = 'wrong';
			lcMisses += 1;
			lcTimers.later(WRONG_MS, () => {
				lcFeedback = null;
				lcWrong = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			sbTimers.clear();
			rdTimers.clear();
			lcTimers.clear();
			sbStart();
			rdStart();
			lcStart();
			iteration = key;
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
		if (iteration === 'A') sbStart();
		else if (iteration === 'B') rdStart();
		else lcStart();
	}
	onDestroy(() => {
		sbTimers.clear();
		rdTimers.clear();
		lcTimers.clear();
	});

	const statePanel = $derived.by(() => {
		if (iteration === 'A') {
			return {
				board: sbDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${sbBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: sbDone ? '—' : rowText(sbCurrent.round),
				progressLabel: 'Slot',
				progress: sbDone ? '—' : slotProgress(sbCurrent),
				choice: sbRight !== null ? String(sbRight) : sbWrong !== null ? String(sbWrong) : '—',
				result: sbDone ? 'done' : (sbFeedback ?? 'idle'),
				misses: sbMisses
			};
		}
		if (iteration === 'B') {
			return {
				board: rdDone
					? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
					: `${rdBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
				equation: rdDone ? '—' : rowText(rdCurrent.round),
				progressLabel: 'Slot',
				progress: rdDone ? '—' : slotProgress(rdCurrent),
				choice: rdRight !== null ? String(rdRight) : rdWrong !== null ? String(rdWrong) : '—',
				result: rdDone ? 'done' : (rdFeedback ?? 'idle'),
				misses: rdMisses
			};
		}
		return {
			board: lcDone
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${lcBoard + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: lcDone ? '—' : rowText(lcCurrent.round),
			progressLabel: 'Slot',
			progress: lcDone ? '—' : slotProgress(lcCurrent),
			choice: lcRight !== null ? String(lcRight) : lcWrong !== null ? String(lcWrong) : '—',
			result: lcDone ? 'done' : (lcFeedback ?? 'idle'),
			misses: lcMisses
		};
	});
</script>

<svelte:head>
	<title>Lumi — What is missing? redesign round 2 (3 iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>What is missing? — round 2 iterations</h1>
		<p>
			Learning goal: <strong>{m.miss_desc()}</strong> Existing game: kind
			<code>choice</code>
			with native <code>numberRow</code>, prompt <code>miss_prompt</code>
			({m.miss_prompt()}) and hint <code>miss_hint</code> ({m.miss_hint()}). Round 1 picked
			<strong>A Market crate row</strong>
			— a fruit stall where the number row is a row of crates, each showing its numeral and that many
			realistic fruit stickers, with one empty “?” crate and wooden number coins to tap. Round 2 keeps
			that mechanic and the same four demo boards mirroring the level ladder — Board 1 Level 1 / 1, ?,
			3 → 2 / apple (options 4, 2, 5; 3 slots, step 1, middle blank), Board 2 Level 4 / 3, 4, ?, 6 → 5
			/ banana (options 7, 5, 2; 4 slots, step 1), Board 3 Level 9 / 4, ?, 8, 10 → 6 / strawberry (options
			7, 6, 5; 4 slots, step 2, tight), Board 4 Level 10 / ?, 10, 12, 14 → 8 / watermelon (options 9,
			7, 8; 4 slots, step 2, tight, numbers up to 14) — and tries three interaction + sticker/UI iterations:
			<strong>A Storybook stall</strong>
			— the round-1 stall enriched into a golden-morning storybook market (teal-and-cream scalloped awning,
			bunting, swaying lanterns, a carved hanging sign, hills, awning posts and a wooden shelf): wooden
			slatted crates, each with a numeral medallion and that many realistic fruit stickers, the empty
			crate waiting under a slatted lid marked “?”; tap the honey-gold wooden number coin that fits —
			the lid flips open, the crate fills with answer-many fruit popping in one by one, and the coin hops
			green.
			<strong>B Riverside dock</strong>
			— a cool morning river quay (drifting clouds, layered hills, shimmering water, a bobbing sailboat,
			a wooden plank dock with bollards) where the crates ride on a moored produce barge under a navy-and-cream
			scalloped canopy and the empty crate carries a brass coin slot; drag a brass number coin with a
			rope ring into the slot (or just tap it) — a fixed coin ghost follows the pointer, the slot glows
			honey, a calm drop anywhere else costs nothing, and the latch clicks green as the fruit pop in.
			<strong>C Bunny’s lantern cart</strong>
			— a dusk plum-and-apricot meadow (crescent moon, twinkling stars, glowing festoon bulbs) where Bunny
			(shared realistic <code>face.happy</code> sticker) keeps a wheeled wooden cart; the three
			answers are wooden tags pegged to a twine line. Tap the tag that fits: it swings green into
			place and every fruit pops in wearing a honey counting badge (1, 2, 3…) while Bunny hops, the
			helper counts along and the honey pips fill. Wrong choices always show coral +
			<code>tryAgain</code>
			“Try again!” with a 900 ms lock (no fail state, misses counted); right choices give 6 sparkles,
			<code>correctTap</code>
			“Yes!”, a filled honey pip after the 1040 ms hold; done screens have Confetti + realistic apple
			&amp; watermelon + 3 stars + Play again. No new stickers or art keys: all three iterations reuse
			the 10 approved shared realistic
			<code>fruit.*</code> stickers (plus the shared realistic bunny <code>face.happy</code> sticker in
			C). Play all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="What is missing redesign round 2 iterations">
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
				{#if sbDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art sb-win-art" aria-hidden="true">
							<span class="proto-win-cue sb-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue sb-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('A').doneTitle}</h2>
						<p>{mechanicConfig('A').doneSubtitle}</p>
						<div class="proto-win-stars sb-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={sbStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {sbBoard + 1} of {TOTAL_DEMO_BOARDS} · {sbCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('A').subtitle}</p>
					<p class="proto-helper sb-helper" class:good={sbFilled}>{sbHelper}</p>
					<div class="proto-pips sb-pips" aria-hidden="true">
						{#each sbPips as done, index (index)}
							<span class="proto-pip sb-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="sb-stage" data-feedback={sbFeedback ?? ''} data-board={sbBoard + 1}>
						<span class="sb-sky" aria-hidden="true"></span>
						<span class="sb-sun" aria-hidden="true"></span>
						<span class="sb-cloud c1" aria-hidden="true"></span>
						<span class="sb-cloud c2" aria-hidden="true"></span>
						<span class="sb-hill back" aria-hidden="true"></span>
						<span class="sb-hill front" aria-hidden="true"></span>
						<span class="sb-ground" aria-hidden="true"></span>
						<span class="sb-awning" aria-hidden="true"></span>
						<span class="sb-sign" aria-hidden="true"><i></i></span>
						<span class="sb-bunting" aria-hidden="true">
							<i></i><i></i><i></i><i></i><i></i><i></i><i></i>
						</span>
						<span class="sb-post left" aria-hidden="true"></span>
						<span class="sb-post right" aria-hidden="true"></span>
						<span class="sb-lantern l1" aria-hidden="true"><i></i></span>
						<span class="sb-lantern l2" aria-hidden="true"><i></i></span>
						<div class="sb-stall">
							<div class="sb-row" role="group" aria-label={`Number row ${sbLabel}`}>
								{#each sbCrates as crate (crate.index)}
									<div
										class="crate sb-crate"
										class:blank-slot={crate.blank}
										class:good={crate.blank && sbFilled}
										data-slot={crate.index + 1}
										data-kind={crate.blank ? 'blank' : 'filled'}
									>
										{#if crate.value !== null}
											<span class="crate-num sb-num">{crate.value}</span>
											<span class="crate-fruits" aria-hidden="true">
												{#each countOf(crate.value ?? 0) as k (k)}
													<span
														class="mini sb-mini"
														class:fill={crate.blank}
														style={`--d:${crate.blank ? k * 45 : 0}ms`}
													>
														<FruitArt fruit={sbCurrent.fruit} i={crate.index + k} />
													</span>
												{/each}
											</span>
											{#if crate.blank}
												<span class="proto-burst sb-burst" aria-hidden="true">
													{#each SPARKS as spark, index (index)}
														<i
															class="spark sb-spark"
															style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
														></i>
													{/each}
												</span>
											{/if}
										{:else}
											<span class="crate-q sb-q" aria-hidden="true">?</span>
										{/if}
										{#if crate.blank}
											<span class="sb-lid" aria-hidden="true"><i></i></span>
										{/if}
									</div>
								{/each}
							</div>
							<div class="sb-coins" role="group" aria-label="Which number fills the empty crate?">
								{#each sbCurrent.round.options as option (option)}
									<button
										class="coin sb-coin"
										class:good={sbFeedback === 'correct' && sbRight === option}
										class:wrong={sbFeedback === 'wrong' && sbWrong === option}
										data-value={option}
										type="button"
										disabled={sbBusy}
										aria-label={String(option)}
										onclick={() => sbAnswer(option)}
									>
										<span class="coin-num sb-coin-num">{option}</span>
									</button>
								{/each}
							</div>
						</div>
					</div>
					<p
						class="feedback sb-feedback"
						class:good={sbFeedback === 'correct'}
						class:retry={sbFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if sbFeedback === 'correct'}{m.correctTap()}{:else if sbFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else if iteration === 'B'}
				{#if rdDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art rd-win-art" aria-hidden="true">
							<span class="proto-win-cue rd-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue rd-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('B').doneTitle}</h2>
						<p>{mechanicConfig('B').doneSubtitle}</p>
						<div class="proto-win-stars rd-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={rdStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {rdBoard + 1} of {TOTAL_DEMO_BOARDS} · {rdCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('B').subtitle}</p>
					<p class="proto-helper rd-helper" class:good={rdFilled}>{rdHelper}</p>
					<div class="proto-pips rd-pips" aria-hidden="true">
						{#each rdPips as done, index (index)}
							<span class="proto-pip rd-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="rd-stage" data-feedback={rdFeedback ?? ''} data-board={rdBoard + 1}>
						<span class="rd-sky" aria-hidden="true"></span>
						<span class="rd-sun" aria-hidden="true"></span>
						<span class="rd-cloud c1" aria-hidden="true"></span>
						<span class="rd-cloud c2" aria-hidden="true"></span>
						<span class="rd-hill back" aria-hidden="true"></span>
						<span class="rd-hill front" aria-hidden="true"></span>
						<span class="rd-river" aria-hidden="true"></span>
						<span class="rd-shimmer" aria-hidden="true"></span>
						<span class="rd-sailboat" aria-hidden="true">
							<i class="rd-sail"></i><i class="rd-boat"></i>
						</span>
						<span class="rd-dock" aria-hidden="true"></span>
						<i class="rd-bollard left" aria-hidden="true"></i>
						<i class="rd-bollard right" aria-hidden="true"></i>
						<div class="rd-play">
							<div class="rd-barge">
								<span class="rd-canopy" aria-hidden="true"></span>
								<span class="rd-canopy-post left" aria-hidden="true"></span>
								<span class="rd-canopy-post right" aria-hidden="true"></span>
								<div class="rd-row" role="group" aria-label={`Number row ${rdLabel}`}>
									{#each rdCrates as crate (crate.index)}
										<div
											class="crate rd-crate"
											class:blank-slot={crate.blank}
											class:rd-blank={crate.blank}
											class:good={crate.blank && rdFilled}
											data-slot={crate.index + 1}
											data-kind={crate.blank ? 'blank' : 'filled'}
										>
											{#if crate.value !== null}
												<span class="crate-num rd-num">{crate.value}</span>
												<span class="crate-fruits" aria-hidden="true">
													{#each countOf(crate.value ?? 0) as k (k)}
														<span
															class="mini rd-mini"
															class:fill={crate.blank}
															style={`--d:${crate.blank ? k * 45 : 0}ms`}
														>
															<FruitArt fruit={rdCurrent.fruit} i={crate.index + k} />
														</span>
													{/each}
												</span>
												{#if crate.blank}
													<span class="proto-burst rd-burst" aria-hidden="true">
														{#each SPARKS as spark, index (index)}
															<i
																class="spark rd-spark"
																style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															></i>
														{/each}
													</span>
												{/if}
											{:else}
												<span class="crate-q rd-q" aria-hidden="true">?</span>
											{/if}
											{#if crate.blank}
												<span
													class="rd-slot"
													class:hot={rdDragActive && rdHover}
													class:good={rdFilled}
													class:wrong={rdFeedback === 'wrong'}
													aria-hidden="true"
												>
													<i class="rd-slit"></i>
												</span>
											{/if}
										</div>
									{/each}
								</div>
								<span class="rd-hull" aria-hidden="true"><i></i><i></i><i></i></span>
							</div>
							<div class="rd-quay">
								<div
									class="rd-coins"
									role="group"
									aria-label="Drag a number coin into the brass slot, or tap one"
								>
									{#each rdCurrent.round.options as option (option)}
										<button
											class="coin rd-coin"
											class:good={rdFeedback === 'correct' && rdRight === option}
											class:wrong={rdFeedback === 'wrong' && rdWrong === option}
											data-value={option}
											type="button"
											disabled={rdBusy}
											aria-label={String(option)}
											onpointerdown={(event) => rdDown(event, option)}
											onclick={() => rdClick(option)}
										>
											<span class="coin-num rd-coin-num">{option}</span>
										</button>
									{/each}
								</div>
							</div>
						</div>
					</div>
					<p
						class="feedback rd-feedback"
						class:good={rdFeedback === 'correct'}
						class:retry={rdFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if rdFeedback === 'correct'}{m.correctTap()}{:else if rdFeedback === 'wrong'}{m.tryAgain()}{/if}
					</p>
				{/if}
			{:else}
				{#if lcDone}
					<div class="proto-done">
						<Confetti />
						<div class="proto-win-art lc-win-art" aria-hidden="true">
							<span class="proto-win-cue lc-win-cue"><FruitArt fruit="apple" /></span>
							<span class="proto-win-cue lc-win-cue"><FruitArt fruit="watermelon" /></span>
						</div>
						<h2>{mechanicConfig('C').doneTitle}</h2>
						<p>{mechanicConfig('C').doneSubtitle}</p>
						<div class="proto-win-stars lc-win-stars" aria-hidden="true">
							<span>★</span><span>★</span><span>★</span>
						</div>
						<button class="btn" type="button" onclick={lcStart}>Play again</button>
					</div>
				{:else}
					<p class="proto-kicker">Board {lcBoard + 1} of {TOTAL_DEMO_BOARDS} · {lcCurrent.label}</p>
					<h2 class="proto-title">{m.miss_name()}</h2>
					<p class="proto-sub">{mechanicConfig('C').subtitle}</p>
					<p class="proto-helper lc-helper" class:good={lcFilled}>{lcHelper}</p>
					<div class="proto-pips lc-pips" aria-hidden="true">
						{#each lcPips as done, index (index)}
							<span class="proto-pip lc-pip" class:full={done}></span>
						{/each}
					</div>
					<div class="lc-stage" data-feedback={lcFeedback ?? ''} data-board={lcBoard + 1}>
						<span class="lc-sky" aria-hidden="true"></span>
						<span class="lc-moon" aria-hidden="true"></span>
						<i class="lc-star s1" aria-hidden="true"></i>
						<i class="lc-star s2" aria-hidden="true"></i>
						<i class="lc-star s3" aria-hidden="true"></i>
						<i class="lc-star s4" aria-hidden="true"></i>
						<i class="lc-star s5" aria-hidden="true"></i>
						<i class="lc-star s6" aria-hidden="true"></i>
						<span class="lc-hill back" aria-hidden="true"></span>
						<span class="lc-hill front" aria-hidden="true"></span>
						<span class="lc-ground" aria-hidden="true"></span>
						<span class="lc-twine" aria-hidden="true">
							<i class="lc-bulb"></i><i class="lc-bulb"></i><i class="lc-bulb"></i><i
								class="lc-bulb"
							></i><i class="lc-bulb"></i>
						</span>
						<div class="lc-cart">
							<span class="lc-bunny" class:cheer={lcFeedback === 'correct'} aria-hidden="true">
								<BunnyFace emotion="happy" />
							</span>
							<div class="lc-counter">
								<span class="lc-canopy" aria-hidden="true"></span>
								<div class="lc-row" role="group" aria-label={`Number row ${lcLabel}`}>
									{#each lcCrates as crate (crate.index)}
										<div
											class="crate lc-crate"
											class:blank-slot={crate.blank}
											class:good={crate.blank && lcFilled}
											data-slot={crate.index + 1}
											data-kind={crate.blank ? 'blank' : 'filled'}
										>
											{#if crate.value !== null}
												<span class="crate-num lc-num">{crate.value}</span>
												<span class="crate-fruits" aria-hidden="true">
													{#each countOf(crate.value ?? 0) as k (k)}
														<span
															class="mini lc-mini"
															class:fill={crate.blank}
															style={`--d:${crate.blank ? k * 45 : 0}ms`}
														>
															<FruitArt fruit={lcCurrent.fruit} i={crate.index + k} />
															{#if crate.blank}
																<span class="lc-badge">{k + 1}</span>
															{/if}
														</span>
													{/each}
												</span>
												{#if crate.blank}
													<span class="proto-burst lc-burst" aria-hidden="true">
														{#each SPARKS as spark, index (index)}
															<i
																class="spark lc-spark"
																style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
															></i>
														{/each}
													</span>
												{/if}
											{:else}
												<span class="crate-q lc-q" aria-hidden="true">?</span>
											{/if}
										</div>
									{/each}
								</div>
							</div>
							<span class="lc-chassis" aria-hidden="true">
								<i class="lc-wheel w1"></i><i class="lc-wheel w2"></i>
							</span>
						</div>
						<div class="lc-tags" role="group" aria-label="Which number tag fits the empty crate?">
							<span class="lc-tagline" aria-hidden="true"></span>
							{#each lcCurrent.round.options as option (option)}
								<button
									class="lc-tag"
									class:good={lcFeedback === 'correct' && lcRight === option}
									class:wrong={lcFeedback === 'wrong' && lcWrong === option}
									data-value={option}
									type="button"
									disabled={lcBusy}
									aria-label={String(option)}
									onclick={() => lcAnswer(option)}
								>
									<span class="lc-tag-num">{option}</span>
								</button>
							{/each}
						</div>
					</div>
					<p
						class="feedback lc-feedback"
						class:good={lcFeedback === 'correct'}
						class:retry={lcFeedback === 'wrong'}
						aria-live="polite"
					>
						{#if lcFeedback === 'correct'}{m.correctTap()}{:else if lcFeedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>Equation</dt>
					<dd data-state="equation">{statePanel.equation}</dd>
				</div>
				<div>
					<dt>{statePanel.progressLabel}</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={resetActive}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits in What is missing?">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused (no new stickers or art keys in
				this iteration round) plus the shared realistic bunny <code>face.happy</code> sticker in C —
				legacy <code>FruitArt</code> SVG stays as fallback
			</small>
		</h2>
		<div class="cue-grid">
			{#each DEMO_FRUITS as fruit, index (fruit)}
				<figure class="cue-item" data-fruit={fruit}>
					<span class="cue-art"><FruitArt {fruit} i={index} /></span>
					<figcaption>
						<code>{fruitArtKey(fruit)}</code><small class="cue-shared">shared</small>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>
</div>

{#if iteration === 'B' && rdGhost && rdDragActive && rdDragValue !== null}
	<span class="rd-ghost" style={`left:${rdGhost.x}px; top:${rdGhost.y}px;`} aria-hidden="true">
		{rdDragValue}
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
	onpointermove={rdMove}
	onpointerup={rdUp}
	onpointercancel={rdCancel}
/>

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 5rem;
	}

	.proto-banner {
		margin: 1rem 0 0.85rem;
		padding: 1.1rem 1.35rem;
		border-radius: 1.2rem;
		border: 1px solid #efdcc0;
		background: linear-gradient(135deg, #fff8ea, #fffdf7 55%, #eef6f6);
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
		margin: 0 auto 0.6rem;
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
		font-weight: 800;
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

	.proto-done h2 {
		margin: 0 0 0.3rem;
		font-size: 1.55rem;
	}

	.proto-done p {
		margin: 0 0 0.75rem;
		color: var(--ink-soft);
	}

	/* ── Scene tray ─────────────────────────────────────────────────────────── */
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
		grid-template-columns: repeat(5, minmax(0, 1fr));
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
		padding: 0.35rem;
		border-radius: 0.85rem;
		background: #fff7e8;
		border: 1px solid #efdcc0;
		box-sizing: border-box;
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

	/* ── Shared helper pill, honey pips, win card, sparks ─────────────────── */
	.proto-helper {
		display: flex;
		align-items: center;
		justify-content: center;
		width: fit-content;
		max-width: 100%;
		margin: 0.05rem auto 0.42rem;
		padding: 0.28rem 0.8rem;
		border-radius: 999px;
		border: 1.5px solid transparent;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.25;
		text-align: center;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.proto-helper.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
	}

	.sb-helper {
		background: #fff6e3;
		border-color: #efd7ac;
		color: #6a4313;
	}

	.rd-helper {
		background: #eef7fb;
		border-color: #b4d7e6;
		color: #274e63;
	}

	.lc-helper {
		background: #f1ebfb;
		border-color: #cfbdee;
		color: #4a2d6b;
	}

	.proto-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.42rem;
		width: fit-content;
		margin: 0 auto 0.55rem;
		padding: 0.26rem 0.5rem;
		border-radius: 0.55rem;
		border: 1.5px dashed transparent;
		box-sizing: border-box;
	}

	.sb-pips {
		background: #fffaf0;
		border-color: #e2c79b;
	}

	.rd-pips {
		background: #eef7fb;
		border-color: #a9cddd;
		border-radius: 999px;
		padding: 0.26rem 0.52rem;
	}

	.lc-pips {
		background: #f5f0fd;
		border-color: #cbb8ea;
		border-radius: 0.75rem;
	}

	.proto-pip {
		display: grid;
		place-items: center;
		width: 1.35rem;
		height: 1.35rem;
		border-radius: 0.42rem;
		border: 2px dashed #d9b27c;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease,
			transform 160ms ease;
	}

	.rd-pip {
		border-radius: 50%;
		border-color: #c9b089;
	}

	.lc-pip {
		border-radius: 0.62rem 0.2rem 0.62rem 0.2rem;
		border-color: #b9a0d9;
		background: #fbf8ff;
	}

	.proto-pip.full {
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		box-shadow: 0 0.12rem 0 rgba(120, 70, 15, 0.22);
		transform: rotate(-3deg) scale(1.05);
	}

	.proto-pip.full::before {
		content: '✓';
		color: #7a4a12;
		font-size: 0.82rem;
		font-weight: 900;
	}

	.proto-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		border: 2px dashed #e2c69b;
		box-shadow: 0 0.3rem 0.6rem rgba(90, 55, 20, 0.14);
	}

	.sb-win-art {
		background: #fff7e6;
		border-color: #e6c896;
	}

	.rd-win-art {
		background: #eef7fb;
		border-color: #b4d7e6;
	}

	.lc-win-art {
		background: #f5f0fd;
		border-color: #cbb8ea;
	}

	.proto-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.proto-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.proto-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.proto-win-stars span:nth-child(2) {
		transform: translateY(-2px) rotate(10deg);
	}

	.proto-burst {
		position: absolute;
		left: 50%;
		width: 0;
		height: 0;
		z-index: 8;
		pointer-events: none;
	}

	.spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #f5b326;
		box-shadow: 0 0 0 2px #fff3c4;
		opacity: 0;
		animation: miss-spark 720ms ease-out forwards;
		animation-delay: var(--delay, 0ms);
	}

	.spark:nth-child(even) {
		background: #f28a7a;
		box-shadow: 0 0 0 2px #ffe2dc;
	}

	.spark:nth-child(3n) {
		background: #7ec8e8;
		box-shadow: 0 0 0 2px #dff4fd;
	}

	/* ── Shared crates and coins ──────────────────────────────────────────── */
	.crate {
		position: relative;
		flex: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 7.1rem;
		height: 9.2rem;
		padding: 0.5rem 0.3rem 0.4rem;
		border-radius: 0.9rem;
		box-sizing: border-box;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.crate-num {
		position: relative;
		z-index: 2;
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.crate-fruits {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-content: flex-start;
		gap: 0.07rem;
		width: 100%;
		margin-top: 0.32rem;
		padding: 0 0.1rem;
		box-sizing: border-box;
	}

	.mini {
		display: grid;
		place-items: center;
		width: 1.2rem;
		height: 1.2rem;
	}

	.mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.crate-q {
		display: grid;
		place-items: center;
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 50%;
		font-size: 2.2rem;
		font-weight: 800;
		line-height: 1;
		box-sizing: border-box;
	}

	.coin {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.2rem;
		height: 4.2rem;
		padding: 0;
		border-radius: 50%;
		font: inherit;
		font-size: 2rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition:
			transform 140ms ease,
			opacity 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.coin:disabled {
		cursor: default;
	}

	.coin:disabled:not(.good):not(.wrong) {
		opacity: 0.55;
	}

	.coin:not(:disabled):hover {
		transform: translateY(-0.18rem) rotate(-3deg);
	}

	.coin:not(:disabled):active {
		transform: translateY(0.05rem) scale(0.97);
	}

	.coin:focus-visible {
		outline: 3px solid #3d7ea6;
		outline-offset: 3px;
	}

	.coin.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.32),
			0 0.28rem 0 #4f9f4a;
	}

	.coin.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.3),
			0 0.28rem 0 #c0453e;
	}

	.coin-num {
		position: relative;
		z-index: 1;
	}

	/* ── A — Storybook stall ──────────────────────────────────────────────── */
	.sb-stage {
		position: relative;
		min-height: 27rem;
		padding: 0.7rem 0.8rem 0.7rem;
		border-radius: 1.3rem;
		border: 1px solid #d9c8a8;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #f6dfb2;
	}

	.sb-sky {
		position: absolute;
		inset: 0 0 44% 0;
		background: linear-gradient(180deg, #9fd6e6 0%, #ffe4b4 78%, #fff0d2 100%);
		z-index: 0;
		pointer-events: none;
	}

	.sb-sun {
		position: absolute;
		right: 2rem;
		top: 3.9rem;
		width: 2.8rem;
		height: 2.8rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fff9d6 0 34%, #ffce5a 62%);
		box-shadow:
			0 0 0 0.45rem rgba(255, 214, 110, 0.36),
			0 0 0 1rem rgba(255, 214, 110, 0.15);
		z-index: 1;
		pointer-events: none;
	}

	.sb-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #fffdf8;
		box-shadow:
			0.95rem 0.12rem 0 -0.08rem #fffdf8,
			-0.8rem 0.16rem 0 -0.16rem #fffdf8;
		opacity: 0.92;
		animation: sb-cloud-drift 9s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.sb-cloud.c1 {
		left: 1.2rem;
		top: 5.1rem;
	}

	.sb-cloud.c2 {
		right: 5.6rem;
		top: 4.5rem;
		width: 2.4rem;
		height: 0.95rem;
		animation-duration: 11s;
		animation-direction: alternate-reverse;
	}

	.sb-hill {
		position: absolute;
		left: -15%;
		right: -15%;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		z-index: 0;
		pointer-events: none;
	}

	.sb-hill.back {
		top: 29%;
		height: 25%;
		background: linear-gradient(180deg, #b5d596, #95c281);
	}

	.sb-hill.front {
		top: 36%;
		height: 22%;
		background: linear-gradient(180deg, #98c786, #79b373);
	}

	.sb-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 46%;
		z-index: 0;
		background:
			radial-gradient(circle at 14% 34%, rgba(255, 246, 226, 0.5) 0 0.2rem, transparent 0.22rem),
			radial-gradient(circle at 84% 66%, rgba(170, 100, 50, 0.2) 0 0.18rem, transparent 0.2rem),
			linear-gradient(180deg, #f6d4a4, #e3a866);
		pointer-events: none;
	}

	.sb-awning {
		position: absolute;
		left: -2%;
		right: -2%;
		top: 0;
		height: 2.35rem;
		z-index: 2;
		background: repeating-linear-gradient(90deg, #2f9184 0 2.3rem, #fff5e0 2.3rem 4.6rem);
		box-shadow: 0 0.24rem 0.4rem rgba(80, 55, 25, 0.2);
		pointer-events: none;
	}

	.sb-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 1.15rem;
		background:
			radial-gradient(circle at 25% 0, #2f9184 0 1.1rem, transparent 1.13rem) 0 0 / 4.6rem 1.15rem
				repeat-x,
			radial-gradient(circle at 75% 0, #fff5e0 0 1.1rem, transparent 1.13rem) 0 0 / 4.6rem 1.15rem
				repeat-x;
	}

	.sb-sign {
		position: absolute;
		z-index: 4;
		top: 0.42rem;
		left: 50%;
		transform: translateX(-50%);
		width: 4.3rem;
		height: 1.52rem;
		border-radius: 1rem;
		background: linear-gradient(180deg, #fff3d8, #f4d7a4);
		border: 2.5px solid #8a5a30;
		box-shadow:
			0 0.16rem 0 #8a5a30,
			0 0.3rem 0.5rem rgba(60, 35, 10, 0.28);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.28rem;
		box-sizing: border-box;
		pointer-events: none;
	}

	.sb-sign i {
		position: relative;
		display: block;
		width: 0.82rem;
		height: 0.76rem;
		border-radius: 50% 50% 48% 48%;
		background: radial-gradient(circle at 35% 30%, #ff9a80, #dc4a40 72%);
		box-shadow: inset -0.1rem -0.12rem 0 rgba(120, 30, 25, 0.28);
	}

	.sb-sign i::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 0.46rem;
		height: 0.26rem;
		border-radius: 0.3rem 0 0.3rem 0;
		background: #5fa05a;
		transform: translateX(-10%) rotate(-24deg);
	}

	.sb-sign::after {
		content: '★ ★';
		color: #c98a2e;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		line-height: 1;
	}

	.sb-bunting {
		position: absolute;
		left: 12%;
		right: 12%;
		top: 3.72rem;
		display: flex;
		justify-content: space-between;
		z-index: 3;
		pointer-events: none;
	}

	.sb-bunting::before {
		content: '';
		position: absolute;
		left: -4%;
		right: -4%;
		top: -0.1rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(110, 72, 36, 0.55);
	}

	.sb-bunting i {
		display: block;
		width: 1rem;
		height: 1.02rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.sb-bunting i:nth-child(3n + 2) {
		background: #e0694f;
	}

	.sb-bunting i:nth-child(3n) {
		background: #5aa9c9;
	}

	.sb-bunting i:nth-child(4n) {
		background: #8f7bd0;
	}

	.sb-post {
		position: absolute;
		top: 3.3rem;
		bottom: 33%;
		width: 0.55rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: linear-gradient(90deg, #a06a3c, #7c4f2a);
		box-shadow: 0.1rem 0 0.2rem rgba(70, 45, 20, 0.2);
		z-index: 2;
		pointer-events: none;
	}

	.sb-post.left {
		left: 4%;
	}

	.sb-post.right {
		right: 4%;
	}

	.sb-lantern {
		position: absolute;
		top: 3.42rem;
		width: 1.25rem;
		height: 1.55rem;
		z-index: 3;
		transform-origin: 50% 0;
		animation: sb-lantern-sway 3.8s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.sb-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		width: 2px;
		height: 0.44rem;
		margin-left: -1px;
		background: #7c4f2a;
	}

	.sb-lantern i {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.42rem;
		bottom: 0;
		border-radius: 0.38rem 0.38rem 0.5rem 0.5rem;
		background: linear-gradient(180deg, #ffe7a8, #ffc56a 60%, #f29a4a);
		border: 2px solid #8a5a30;
		box-shadow:
			0 0 0.7rem 0.22rem rgba(255, 205, 110, 0.6),
			inset 0 0.1rem 0 rgba(255, 255, 255, 0.6);
		box-sizing: border-box;
	}

	.sb-lantern i::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.28rem;
		width: 0.6rem;
		height: 0.24rem;
		margin-left: -0.3rem;
		border-radius: 0.2rem 0.2rem 0 0;
		background: #8a5a30;
	}

	.sb-lantern i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.34rem;
		width: 0.34rem;
		height: 0.32rem;
		margin-left: -0.17rem;
		border-radius: 0 0 0.2rem 0.2rem;
		background: #e0694f;
	}

	.sb-lantern.l1 {
		left: 7%;
		animation-delay: -1.2s;
	}

	.sb-lantern.l2 {
		right: 7%;
		animation-duration: 4.4s;
		animation-direction: alternate-reverse;
	}

	.sb-stall {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2rem;
		margin-top: 4.7rem;
		padding-bottom: 0.25rem;
	}

	.sb-row {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.8rem;
		padding: 1rem 0.9rem 0.62rem;
		border-radius: 1.1rem;
		border: 3px solid #96602f;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(110, 66, 26, 0.16) 0 0.14rem,
				transparent 0.14rem 2.1rem
			),
			linear-gradient(180deg, #dda45f, #c48846);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 204, 0.5),
			0 0.3rem 0 rgba(92, 56, 20, 0.26),
			0 0.6rem 0.9rem rgba(92, 56, 20, 0.18);
		box-sizing: border-box;
	}

	.sb-crate {
		border: 3px solid #b98548;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(185, 133, 72, 0.14) 0 0.12rem,
				transparent 0.12rem 1.55rem
			),
			linear-gradient(180deg, #fff9ec 0%, #fbe7c6 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0.22rem 0 rgba(120, 75, 30, 0.18);
	}

	.sb-crate:not(.blank-slot)::before {
		content: '';
		position: absolute;
		left: 10%;
		right: 10%;
		top: -0.36rem;
		height: 0.52rem;
		border-radius: 0.32rem 0.32rem 0 0;
		background: linear-gradient(180deg, #d59a5a, #bd7f42);
		border: 2px solid #9c642f;
		border-bottom: 0;
		box-sizing: border-box;
	}

	.sb-crate.blank-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #c89355;
		background: rgba(255, 249, 236, 0.55);
		box-shadow: inset 0 0 0 0.22rem rgba(255, 249, 236, 0.6);
	}

	.sb-crate.blank-slot.good {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(111, 191, 115, 0.14) 0 0.12rem,
				transparent 0.12rem 1.55rem
			),
			linear-gradient(180deg, #f6fdf3 0%, #e3f4de 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3),
			0 0.22rem 0 #4f9f4a;
	}

	.sb-num {
		border: 2.5px solid #c58a4a;
		background: #fffaf0;
		color: #573620;
		box-shadow: 0 0.14rem 0 #a96f36;
	}

	.sb-crate.blank-slot.good .sb-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
		animation: sb-good-hop 420ms ease;
	}

	.sb-mini.fill {
		width: 1.3rem;
		height: 1.3rem;
		animation: sb-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.sb-q {
		border: 2.5px dashed #c89355;
		color: #b3813f;
		background: rgba(255, 252, 244, 0.75);
	}

	.sb-lid {
		position: absolute;
		z-index: 4;
		left: -2%;
		top: -0.66rem;
		width: 104%;
		height: 1.05rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(90deg, #d39a5c 0 1.15rem, #bf8348 1.15rem 2.2rem);
		border: 2.5px solid #96602f;
		box-shadow:
			0 0.18rem 0.3rem rgba(80, 50, 20, 0.28),
			inset 0 0.1rem 0 rgba(255, 238, 210, 0.5);
		box-sizing: border-box;
		transform-origin: 12% 70%;
		transform: rotate(-2deg);
		transition:
			transform 220ms ease,
			opacity 220ms ease;
		pointer-events: none;
	}

	.sb-lid i {
		position: absolute;
		left: 50%;
		top: 0.14rem;
		width: 0.62rem;
		height: 0.34rem;
		margin-left: -0.31rem;
		border-radius: 0.16rem;
		background: linear-gradient(180deg, #ffe7a8, #d9a04a);
		border: 1.5px solid #8a5a30;
		box-sizing: border-box;
	}

	.sb-crate.blank-slot.good .sb-lid {
		transform: translate(-16%, -0.85rem) rotate(-28deg) scaleY(0.76);
		opacity: 0.96;
		animation: sb-lid-open 480ms cubic-bezier(0.3, 0.8, 0.4, 1) both;
	}

	.sb-burst {
		top: 56%;
	}

	.sb-coins {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.25rem;
	}

	.sb-coin {
		border: 3px solid #c58a4a;
		background: radial-gradient(circle at 35% 30%, #fff0c4 0 30%, #ffd27a 58%, #e5a449 100%);
		color: #5a3b1f;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.85),
			0 0.28rem 0 #a96a2c,
			0 0.46rem 0.6rem rgba(70, 45, 20, 0.25);
	}

	.sb-coin::before {
		content: '';
		position: absolute;
		inset: 0.28rem;
		border-radius: 50%;
		border: 1.5px dashed rgba(150, 96, 40, 0.7);
		pointer-events: none;
	}

	.sb-coin.good {
		animation: sb-good-hop 440ms ease;
	}

	.sb-coin.good::before {
		border-color: #6fbf73;
	}

	.sb-coin.wrong {
		animation: sb-shake 420ms ease;
	}

	.sb-coin.wrong::before {
		border-color: #e4574f;
	}

	/* ── B — Riverside dock ───────────────────────────────────────────────── */
	.rd-stage {
		position: relative;
		min-height: 28rem;
		padding: 0.7rem 0.8rem 0.75rem;
		border-radius: 1.3rem;
		border: 1px solid #c3dbe4;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #d7ecf3;
	}

	.rd-sky {
		position: absolute;
		inset: 0 0 52% 0;
		background: linear-gradient(180deg, #bfe0ef 0%, #e9f5f4 70%, #f7fbf2 100%);
		z-index: 0;
		pointer-events: none;
	}

	.rd-sun {
		position: absolute;
		left: 1.6rem;
		top: 1rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 40% 40%, #fffbe0 0 36%, #ffe07a 64%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 232, 150, 0.4),
			0 0 0 0.86rem rgba(255, 232, 150, 0.16);
		z-index: 1;
		pointer-events: none;
	}

	.rd-cloud {
		position: absolute;
		width: 3.1rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow:
			0.95rem 0.14rem 0 -0.08rem #ffffff,
			-0.78rem 0.18rem 0 -0.18rem #ffffff;
		opacity: 0.94;
		animation: rd-cloud-drift 10s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.rd-cloud.c1 {
		right: 5.9rem;
		top: 0.95rem;
	}

	.rd-cloud.c2 {
		left: 6.4rem;
		top: 1.95rem;
		width: 2.3rem;
		height: 0.9rem;
		animation-duration: 12s;
		animation-direction: alternate-reverse;
	}

	.rd-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 72% 72% 0 0;
		z-index: 0;
		pointer-events: none;
	}

	.rd-hill.back {
		left: -18%;
		right: 32%;
		top: 13%;
		height: 22%;
		background: linear-gradient(180deg, #b7dcc6, #8fc4b0);
	}

	.rd-hill.front {
		left: 40%;
		right: -18%;
		top: 16%;
		height: 20%;
		background: linear-gradient(180deg, #9ccfb9, #78b3a3);
	}

	.rd-river {
		position: absolute;
		left: 0;
		right: 0;
		top: 18%;
		bottom: 30%;
		z-index: 0;
		background: linear-gradient(180deg, #a4d6e4 0%, #72b9d0 46%, #4f9dbb 100%);
		pointer-events: none;
	}

	.rd-river::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.2rem;
		background: rgba(255, 255, 255, 0.55);
	}

	.rd-shimmer {
		position: absolute;
		left: 0;
		right: 0;
		top: 18%;
		bottom: 30%;
		z-index: 1;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 0.8rem,
			rgba(255, 255, 255, 0.26) 0.8rem 0.9rem,
			transparent 0.9rem 1.5rem
		);
		animation: rd-shimmer 6s linear infinite;
		pointer-events: none;
	}

	.rd-sailboat {
		position: absolute;
		right: 1.3rem;
		top: 3.2rem;
		width: 2.3rem;
		height: 2.5rem;
		z-index: 2;
		animation: rd-boat-bob 4.2s ease-in-out infinite alternate;
		pointer-events: none;
	}

	.rd-sailboat::before {
		content: '';
		position: absolute;
		left: 0.55rem;
		top: 0.15rem;
		width: 0.08rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #7a5236;
	}

	.rd-sail {
		position: absolute;
		left: 0.66rem;
		top: 0.2rem;
		width: 1.24rem;
		height: 1.55rem;
		clip-path: polygon(0 0, 100% 100%, 0 100%);
		background: linear-gradient(180deg, #fffaf0, #f1d7b2);
	}

	.rd-boat {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.12rem;
		height: 0.62rem;
		clip-path: polygon(0 0, 100% 0, 86% 100%, 14% 100%);
		background: linear-gradient(180deg, #e0694f, #b94a3c);
	}

	.rd-dock {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36%;
		z-index: 0;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(90, 58, 30, 0.16) 0 0.12rem,
				transparent 0.12rem 2.4rem
			),
			linear-gradient(180deg, #e3bf90, #c2915d);
		pointer-events: none;
	}

	.rd-dock::before {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.34rem;
		background: linear-gradient(180deg, #f8e3c2, #d6aa73);
		box-shadow: 0 0.14rem 0.22rem rgba(70, 45, 20, 0.2);
	}

	.rd-bollard {
		position: absolute;
		bottom: 21%;
		width: 0.72rem;
		height: 1.55rem;
		border-radius: 0.3rem 0.3rem 0.12rem 0.12rem;
		background: linear-gradient(180deg, #6e4a33, #4f3322);
		box-shadow:
			inset 0.14rem 0 0 rgba(255, 225, 190, 0.22),
			0 0.16rem 0.25rem rgba(40, 25, 10, 0.3);
		z-index: 2;
		pointer-events: none;
	}

	.rd-bollard::before {
		content: '';
		position: absolute;
		left: -0.36rem;
		top: 0.3rem;
		width: 1.36rem;
		height: 0.6rem;
		border-radius: 999px;
		border: 0.2rem solid #d9b27c;
		box-sizing: border-box;
	}

	.rd-bollard.left {
		left: 5%;
	}

	.rd-bollard.right {
		right: 5%;
	}

	.rd-play {
		position: relative;
		z-index: 4;
		flex: 1;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.5rem;
		margin-top: 2.2rem;
		padding-bottom: 0.15rem;
	}

	.rd-barge {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 1.55rem;
	}

	.rd-canopy {
		position: absolute;
		left: -0.7rem;
		right: -0.7rem;
		top: 0;
		height: 1.4rem;
		border-radius: 0.9rem 0.9rem 0.3rem 0.3rem;
		background: repeating-linear-gradient(90deg, #34507a 0 1.9rem, #fff3df 1.9rem 3.8rem);
		box-shadow: 0 0.2rem 0.35rem rgba(30, 45, 70, 0.25);
		z-index: 3;
		pointer-events: none;
	}

	.rd-canopy::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.72rem;
		background:
			radial-gradient(circle at 25% 0, #34507a 0 0.95rem, transparent 0.98rem) 0 0 / 3.8rem 0.72rem
				repeat-x,
			radial-gradient(circle at 75% 0, #fff3df 0 0.95rem, transparent 0.98rem) 0 0 / 3.8rem 0.72rem
				repeat-x;
	}

	.rd-canopy-post {
		position: absolute;
		top: 1.3rem;
		width: 0.36rem;
		height: 1.55rem;
		border-radius: 0.16rem;
		background: linear-gradient(90deg, #6e4a33, #4f3322);
		z-index: 2;
		pointer-events: none;
	}

	.rd-canopy-post.left {
		left: 0.75rem;
	}

	.rd-canopy-post.right {
		right: 0.75rem;
	}

	.rd-row {
		position: relative;
		z-index: 3;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.72rem;
		padding: 0.78rem 0.86rem 0.6rem;
		border-radius: 1rem 1rem 0.35rem 0.35rem;
		border: 3px solid #6f4a33;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(70, 45, 25, 0.16) 0 0.13rem,
				transparent 0.13rem 1.05rem
			),
			linear-gradient(180deg, #e0b27e, #c5935e);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 238, 210, 0.45),
			0 0.28rem 0 rgba(60, 38, 20, 0.3);
		box-sizing: border-box;
	}

	.rd-crate {
		border: 3px solid #8a5c3a;
		background:
			repeating-linear-gradient(0deg, rgba(70, 45, 25, 0.1) 0 0.12rem, transparent 0.12rem 1.45rem),
			linear-gradient(180deg, #fbf3e2 0%, #eddcbd 100%);
		box-shadow:
			inset 0 0.16rem 0 #fffaf0,
			0 0.22rem 0 rgba(60, 38, 20, 0.24);
	}

	.rd-crate.blank-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #3f7f96;
		background: rgba(240, 249, 252, 0.62);
		box-shadow: inset 0 0 0 0.2rem rgba(255, 255, 255, 0.55);
	}

	.rd-crate.blank-slot.good {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(111, 191, 115, 0.1) 0 0.12rem,
				transparent 0.12rem 1.45rem
			),
			linear-gradient(180deg, #f6fdf3 0%, #e3f4de 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.3),
			0 0.22rem 0 #4f9f4a;
	}

	.rd-num {
		border: 2.5px solid #4f86a0;
		background: #f4fbfd;
		color: #25485c;
		box-shadow: 0 0.14rem 0 #3a6c83;
	}

	.rd-crate.blank-slot.good .rd-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
		animation: rd-good-hop 420ms ease;
	}

	.rd-mini.fill {
		width: 1.3rem;
		height: 1.3rem;
		animation: rd-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.rd-q {
		width: 2.5rem;
		height: 2.5rem;
		font-size: 1.75rem;
		border: 2.5px dashed #5b93aa;
		color: #3f7f96;
		background: rgba(248, 253, 254, 0.8);
	}

	.rd-slot {
		position: relative;
		display: grid;
		place-items: center;
		width: 3.4rem;
		height: 1.7rem;
		margin-top: 0.5rem;
		border-radius: 0.55rem;
		border: 2.5px solid #a8742f;
		background: linear-gradient(180deg, #ffe3a1, #d8a04a);
		box-shadow:
			inset 0 0.12rem 0 rgba(255, 248, 224, 0.8),
			0 0.16rem 0 #8f6024;
		box-sizing: border-box;
		transition:
			transform 160ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.rd-slit {
		display: block;
		width: 1.9rem;
		height: 0.42rem;
		border-radius: 0.24rem;
		background: #4a2f18;
		box-shadow:
			inset 0 0.1rem 0.14rem rgba(0, 0, 0, 0.55),
			0 1.5px 0 rgba(255, 240, 210, 0.6);
	}

	.rd-slot.hot {
		border-color: #f5a623;
		background: linear-gradient(180deg, #fff3c8, #ffcf6a);
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.42),
			0 0 0.8rem rgba(245, 166, 35, 0.55);
		transform: scale(1.08);
	}

	.rd-slot.wrong {
		border-color: #e4574f;
		background: linear-gradient(180deg, #ffeceb, #ffc9c4);
		box-shadow: 0 0 0 0.22rem rgba(228, 87, 79, 0.3);
		animation: rd-latch-shake 420ms ease;
	}

	.rd-slot.good {
		border-color: #6fbf73;
		background: linear-gradient(180deg, #f2fbf0, #bfe8ba);
		box-shadow: 0 0 0 0.22rem rgba(111, 191, 115, 0.3);
	}

	.rd-crate.blank-slot.good .rd-slot {
		margin-top: auto;
		width: 2.6rem;
		height: 1.35rem;
	}

	.rd-slot.good .rd-slit {
		display: none;
	}

	.rd-slot.good::before {
		content: '✓';
		color: #2d6b32;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
	}

	.rd-burst {
		top: 52%;
	}

	.rd-hull {
		position: relative;
		z-index: 2;
		width: 106%;
		height: 1.5rem;
		margin-top: -0.25rem;
		border-radius: 0 0 1.1rem 1.1rem;
		background: linear-gradient(180deg, #7c5238, #5a3826);
		box-shadow:
			inset 0 0.18rem 0 rgba(255, 220, 180, 0.22),
			0 0.3rem 0.5rem rgba(20, 50, 70, 0.3);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 2.4rem;
		box-sizing: border-box;
	}

	.rd-hull i {
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff6da, #f2c66c 68%);
		border: 2px solid #3d2517;
		box-sizing: border-box;
	}

	.rd-quay {
		position: relative;
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 0.55rem 0.9rem 0.5rem;
		border-radius: 1.05rem;
		border: 3px solid #8a6240;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(70, 45, 25, 0.16) 0 0.13rem,
				transparent 0.13rem 1.5rem
			),
			linear-gradient(180deg, #e6c191, #cda06c);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 244, 222, 0.5),
			0 0.28rem 0 rgba(60, 38, 20, 0.28),
			0 0.5rem 0.8rem rgba(40, 30, 15, 0.2);
		box-sizing: border-box;
	}

	.rd-coins {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 1.2rem;
	}

	.rd-coin {
		border: 3px solid #a8742f;
		background: radial-gradient(circle at 35% 30%, #fff3cd 0 28%, #f6cc7e 56%, #d39a45 100%);
		color: #5a3a18;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 250, 235, 0.85),
			0 0.28rem 0 #8f6024,
			0 0.46rem 0.6rem rgba(50, 35, 15, 0.28);
	}

	.rd-coin::before {
		content: '';
		position: absolute;
		inset: 0.3rem;
		border-radius: 50%;
		border: 2px dotted rgba(140, 90, 35, 0.75);
		pointer-events: none;
	}

	.rd-coin::after {
		content: '';
		position: absolute;
		inset: -0.34rem;
		border-radius: 50%;
		border: 0.22rem solid rgba(126, 92, 58, 0.88);
		border-top-color: transparent;
		transform: rotate(38deg);
		pointer-events: none;
	}

	.rd-coin.good {
		animation: rd-good-hop 440ms ease;
	}

	.rd-coin.good::before {
		border-color: #6fbf73;
	}

	.rd-coin.wrong {
		animation: rd-shake 420ms ease;
	}

	.rd-coin.wrong::before {
		border-color: #e4574f;
	}

	.rd-ghost {
		position: fixed;
		z-index: 95;
		display: grid;
		place-items: center;
		width: 3.7rem;
		height: 3.7rem;
		margin: 0;
		border-radius: 50%;
		border: 3px solid #a8742f;
		background: radial-gradient(circle at 35% 30%, #fff3cd 0 28%, #f6cc7e 56%, #d39a45 100%);
		color: #5a3a18;
		font-size: 1.8rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			0 0.3rem 0 #8f6024,
			0 0.8rem 1.2rem rgba(30, 25, 10, 0.35);
		transform: translate(-50%, -64%) rotate(-6deg);
		pointer-events: none;
	}

	/* ── C — Bunny's lantern cart ─────────────────────────────────────────── */
	.lc-stage {
		position: relative;
		min-height: 28.5rem;
		padding: 0.7rem 0.75rem 0.9rem;
		border-radius: 1.3rem;
		border: 1px solid #4c3f74;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		align-items: center;
		box-sizing: border-box;
		background: #3a2f5e;
	}

	.lc-sky {
		position: absolute;
		inset: 0 0 30% 0;
		background: linear-gradient(180deg, #2c2958 0%, #553d7c 42%, #a85f86 76%, #f4ad78 100%);
		z-index: 0;
		pointer-events: none;
	}

	.lc-moon {
		position: absolute;
		right: 1.7rem;
		top: 0.85rem;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		box-shadow: inset -0.58rem 0.12rem 0 0 #ffe9b0;
		transform: rotate(-14deg);
		z-index: 1;
		pointer-events: none;
	}

	.lc-star {
		position: absolute;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #fff4cf;
		box-shadow: 0 0 0.4rem 0.1rem rgba(255, 236, 180, 0.6);
		animation: lc-twinkle 2.6s ease-in-out infinite alternate;
		z-index: 1;
		pointer-events: none;
	}

	.lc-star.s1 {
		left: 8%;
		top: 0.7rem;
	}

	.lc-star.s2 {
		left: 22%;
		top: 1.5rem;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -0.8s;
	}

	.lc-star.s3 {
		left: 38%;
		top: 0.55rem;
		width: 0.24rem;
		height: 0.24rem;
		animation-delay: -1.6s;
	}

	.lc-star.s4 {
		left: 56%;
		top: 1.3rem;
		width: 0.2rem;
		height: 0.2rem;
		animation-delay: -0.4s;
	}

	.lc-star.s5 {
		right: 22%;
		top: 0.6rem;
		width: 0.26rem;
		height: 0.26rem;
		animation-delay: -1.1s;
	}

	.lc-star.s6 {
		right: 6%;
		top: 2.7rem;
		width: 0.22rem;
		height: 0.22rem;
		animation-delay: -2s;
	}

	.lc-hill {
		position: absolute;
		border-radius: 50% 50% 0 0 / 70% 70% 0 0;
		z-index: 0;
		pointer-events: none;
	}

	.lc-hill.back {
		left: -16%;
		right: 20%;
		top: 43%;
		height: 24%;
		background: linear-gradient(180deg, #6a4f93, #493a72);
	}

	.lc-hill.front {
		left: 26%;
		right: -16%;
		top: 47%;
		height: 22%;
		background: linear-gradient(180deg, #56477f, #3c3460);
	}

	.lc-ground {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 35%;
		z-index: 0;
		background:
			radial-gradient(ellipse 42% 46% at 22% 34%, rgba(255, 214, 120, 0.36), transparent 70%),
			radial-gradient(ellipse 42% 46% at 78% 34%, rgba(255, 214, 120, 0.36), transparent 70%),
			linear-gradient(180deg, #5c7c6c, #3f5a54);
		pointer-events: none;
	}

	.lc-twine {
		position: absolute;
		left: 7%;
		right: 7%;
		top: 1.02rem;
		height: 2px;
		border-radius: 999px;
		background: rgba(255, 236, 200, 0.6);
		z-index: 2;
		display: flex;
		justify-content: space-between;
		align-items: center;
		pointer-events: none;
	}

	.lc-bulb {
		display: block;
		width: 0.62rem;
		height: 0.78rem;
		margin-top: 0.34rem;
		border-radius: 0.3rem 0.3rem 0.42rem 0.42rem;
		background: radial-gradient(circle at 38% 32%, #fff7d6 0 30%, #ffd66e 70%);
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 214, 110, 0.55);
		animation: lc-bulb-glow 2.8s ease-in-out infinite alternate;
	}

	.lc-bulb:nth-child(even) {
		background: radial-gradient(circle at 38% 32%, #fff1e4 0 30%, #ffb07a 70%);
		box-shadow: 0 0 0.55rem 0.18rem rgba(255, 176, 122, 0.5);
		animation-delay: -1.1s;
	}

	.lc-bulb:nth-child(3n) {
		animation-delay: -1.9s;
	}

	.lc-cart {
		position: relative;
		z-index: 4;
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 5.6rem;
		margin-bottom: 2.05rem;
	}

	.lc-bunny {
		position: absolute;
		top: -2.85rem;
		right: 11%;
		z-index: 6;
		width: 3.5rem;
		height: 3.5rem;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(15, 8, 30, 0.45));
		transform-origin: 50% 100%;
		pointer-events: none;
	}

	.lc-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.lc-bunny.cheer {
		animation: lc-bunny-hop 900ms cubic-bezier(0.3, 0.7, 0.4, 1) both;
	}

	.lc-counter {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: fit-content;
		max-width: 100%;
		padding: 0.9rem 0.85rem 0.7rem;
		border-radius: 1.25rem 1.25rem 0.55rem 0.55rem;
		border: 3px solid #4a3220;
		background:
			repeating-linear-gradient(90deg, rgba(60, 35, 15, 0.16) 0 0.14rem, transparent 0.14rem 2rem),
			linear-gradient(180deg, #c98a58, #a96a3f);
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 224, 190, 0.4),
			0 0.32rem 0 rgba(35, 22, 12, 0.4),
			0 0.6rem 0.9rem rgba(15, 8, 30, 0.4);
		box-sizing: border-box;
	}

	.lc-canopy {
		position: absolute;
		left: 50%;
		top: -1.2rem;
		width: 84%;
		height: 1.05rem;
		transform: translateX(-50%);
		border-radius: 0.6rem 0.6rem 0.25rem 0.25rem;
		background: repeating-linear-gradient(90deg, #7b4b9a 0 1.7rem, #ffe9cf 1.7rem 3.4rem);
		border: 2.5px solid #4a2f63;
		box-shadow: 0 0.18rem 0.35rem rgba(15, 8, 30, 0.4);
		box-sizing: border-box;
		z-index: 5;
		pointer-events: none;
	}

	.lc-row {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 0.8rem;
	}

	.lc-crate {
		border: 3px solid #9a6a45;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(110, 70, 40, 0.12) 0 0.12rem,
				transparent 0.12rem 1.5rem
			),
			linear-gradient(180deg, #fff3e0 0%, #f4d9b5 100%);
		box-shadow:
			inset 0 0.16rem 0 #fff8ee,
			0 0.24rem 0 rgba(40, 22, 40, 0.35);
	}

	.lc-crate.blank-slot {
		justify-content: center;
		border-style: dashed;
		border-color: #e9bd85;
		background: rgba(60, 35, 20, 0.28);
		box-shadow: inset 0 0 0 0.2rem rgba(255, 240, 220, 0.16);
	}

	.lc-crate.blank-slot.good {
		justify-content: flex-start;
		border-style: solid;
		border-color: #6fbf73;
		background:
			repeating-linear-gradient(
				0deg,
				rgba(111, 191, 115, 0.12) 0 0.12rem,
				transparent 0.12rem 1.5rem
			),
			linear-gradient(180deg, #f6fdf3 0%, #e3f4de 100%);
		box-shadow:
			inset 0 0.16rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.24rem 0 #4f9f4a;
	}

	.lc-num {
		border: 2.5px solid #9a6a45;
		border-radius: 0.78rem;
		background: #fff6e6;
		color: #52301f;
		box-shadow: 0 0.14rem 0 #7c4f2a;
		font-size: 1.65rem;
	}

	.lc-crate.blank-slot.good .lc-num {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow: 0 0.14rem 0 #4f9f4a;
		animation: lc-good-hop 420ms ease;
	}

	.lc-mini {
		position: relative;
		overflow: visible;
	}

	.lc-mini.fill {
		width: 1.24rem;
		height: 1.24rem;
		animation: lc-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.lc-badge {
		position: absolute;
		top: -0.36rem;
		right: -0.38rem;
		z-index: 2;
		display: grid;
		place-items: center;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #b97c26;
		color: #5a3410;
		font-size: 0.5rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0 0 1.5px #fff6df;
		box-sizing: border-box;
		animation: lc-badge-pop 300ms cubic-bezier(0.3, 1.4, 0.55, 1) both;
		animation-delay: var(--d, 0ms);
	}

	.lc-q {
		border: 2.5px dashed #f0c68f;
		color: #ffe9cf;
		background: rgba(60, 35, 20, 0.32);
	}

	.lc-burst {
		top: 56%;
	}

	.lc-chassis {
		position: relative;
		z-index: 3;
		width: 92%;
		height: 1.35rem;
		margin-top: -0.1rem;
		border-radius: 0.25rem 0.25rem 0.95rem 0.95rem;
		background: linear-gradient(180deg, #7c4b33, #59321f);
		border: 3px solid #3f2618;
		border-top: 0;
		box-shadow: 0 0.3rem 0.5rem rgba(15, 8, 30, 0.4);
		box-sizing: border-box;
	}

	.lc-wheel {
		position: absolute;
		top: 0.42rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		border: 4px solid #3b2416;
		background: repeating-conic-gradient(from 0deg, #d9a468 0 14deg, #b97d4a 14deg 30deg);
		box-shadow:
			inset 0 0 0 0.28rem #e8bd8a,
			0 0.25rem 0.4rem rgba(15, 8, 30, 0.45);
		box-sizing: border-box;
	}

	.lc-wheel::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.7rem;
		height: 0.7rem;
		margin: -0.35rem 0 0 -0.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe7b8, #c58a4a);
		border: 2px solid #4a2f1c;
		box-sizing: border-box;
	}

	.lc-wheel.w1 {
		left: 1.5rem;
	}

	.lc-wheel.w2 {
		right: 1.5rem;
	}

	.lc-tags {
		position: relative;
		z-index: 5;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		gap: 1.25rem;
		margin-top: 0.55rem;
		padding-top: 0.7rem;
	}

	.lc-tagline {
		position: absolute;
		left: -1.6rem;
		right: -1.6rem;
		top: -0.25rem;
		height: 2.5px;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			rgba(255, 236, 200, 0.15),
			rgba(255, 236, 200, 0.75) 18%,
			rgba(255, 236, 200, 0.75) 82%,
			rgba(255, 236, 200, 0.15)
		);
		pointer-events: none;
	}

	.lc-tag {
		position: relative;
		display: grid;
		place-items: center;
		width: 4.05rem;
		height: 3.55rem;
		padding: 0;
		border-radius: 0.7rem 0.7rem 1rem 1rem;
		border: 3px solid #c58a4a;
		background: linear-gradient(180deg, #fff6e2 0%, #f3d6a6 100%);
		color: #5a3520;
		font: inherit;
		font-size: 1.95rem;
		font-weight: 800;
		line-height: 1;
		box-shadow:
			inset 0 0.14rem 0 rgba(255, 252, 242, 0.85),
			0 0.26rem 0 #96602f,
			0 0.46rem 0.6rem rgba(10, 6, 24, 0.45);
		cursor: pointer;
		transform: rotate(-2deg);
		transition:
			transform 150ms ease,
			opacity 150ms ease,
			background 160ms ease,
			border-color 160ms ease,
			box-shadow 160ms ease;
	}

	.lc-tag:nth-child(3) {
		transform: rotate(1.6deg);
	}

	.lc-tag:nth-child(4) {
		transform: rotate(-1.2deg);
	}

	.lc-tag::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.52rem;
		width: 0.34rem;
		height: 0.64rem;
		margin-left: -0.17rem;
		border-radius: 0.2rem;
		background: linear-gradient(180deg, #ffe7b8, #b98548);
		border: 1.5px solid #7a4f28;
		box-sizing: border-box;
	}

	.lc-tag:disabled {
		cursor: default;
	}

	.lc-tag:disabled:not(.good):not(.wrong) {
		opacity: 0.55;
	}

	.lc-tag:not(:disabled):hover {
		transform: rotate(0deg) translateY(-0.16rem);
	}

	.lc-tag:focus-visible {
		outline: 3px solid #ffd66e;
		outline-offset: 3px;
	}

	.lc-tag.good {
		background: #eef9ea;
		border-color: #6fbf73;
		color: #2d6b32;
		box-shadow:
			inset 0 0.14rem 0 #ffffff,
			0 0 0 0.24rem rgba(111, 191, 115, 0.34),
			0 0.26rem 0 #4f9f4a;
		animation: lc-good-swing 520ms ease;
	}

	.lc-tag.wrong {
		background: #ffe9e7;
		border-color: #e4574f;
		color: #b7372d;
		box-shadow:
			0 0 0 0.22rem rgba(228, 87, 79, 0.32),
			0 0.26rem 0 #c0453e;
		animation: lc-shake 420ms ease;
	}

	.lc-tag-num {
		position: relative;
		z-index: 1;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes miss-spark {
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

	@keyframes sb-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.6rem);
		}
	}

	@keyframes sb-lantern-sway {
		from {
			transform: rotate(-3.5deg);
		}
		to {
			transform: rotate(3.5deg);
		}
	}

	@keyframes sb-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.32rem) scale(1.08);
		}
	}

	@keyframes sb-shake {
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

	@keyframes sb-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes sb-lid-open {
		0% {
			transform: rotate(-2deg);
		}
		55% {
			transform: translate(-10%, -1.05rem) rotate(-38deg) scaleY(0.74);
		}
		100% {
			transform: translate(-16%, -0.85rem) rotate(-28deg) scaleY(0.76);
		}
	}

	@keyframes rd-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(0.7rem);
		}
	}

	@keyframes rd-shimmer {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 0 1.5rem;
		}
	}

	@keyframes rd-boat-bob {
		from {
			transform: translateY(0) rotate(-2deg);
		}
		to {
			transform: translateY(-0.22rem) rotate(2.5deg);
		}
	}

	@keyframes rd-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.07);
		}
	}

	@keyframes rd-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-4px) rotate(-2deg);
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

	@keyframes rd-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.35rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.12);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes rd-latch-shake {
		0%,
		100% {
			transform: translateX(0) scale(1.08);
		}
		25% {
			transform: translateX(-4px) scale(1.08);
		}
		50% {
			transform: translateX(4px) scale(1.08);
		}
		75% {
			transform: translateX(-3px) scale(1.08);
		}
	}

	@keyframes lc-twinkle {
		from {
			opacity: 0.4;
			transform: scale(0.82);
		}
		to {
			opacity: 1;
			transform: scale(1.12);
		}
	}

	@keyframes lc-bulb-glow {
		from {
			opacity: 0.78;
			box-shadow: 0 0 0.4rem 0.1rem rgba(255, 214, 110, 0.4);
		}
		to {
			opacity: 1;
			box-shadow: 0 0 0.75rem 0.26rem rgba(255, 214, 110, 0.68);
		}
	}

	@keyframes lc-bunny-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		25% {
			transform: translateY(-0.7rem) scale(1.06);
		}
		50% {
			transform: translateY(0) scale(0.98);
		}
		75% {
			transform: translateY(-0.55rem) scale(1.05);
		}
	}

	@keyframes lc-good-hop {
		0%,
		100% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes lc-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-5px) rotate(-3deg);
		}
		40% {
			transform: translateX(5px) rotate(3deg);
		}
		60% {
			transform: translateX(-4px) rotate(-2deg);
		}
		80% {
			transform: translateX(3px) rotate(1.5deg);
		}
	}

	@keyframes lc-good-swing {
		0% {
			transform: rotate(-7deg);
		}
		30% {
			transform: rotate(7deg) scale(1.05);
		}
		60% {
			transform: rotate(-4deg);
		}
		100% {
			transform: rotate(0deg) scale(1.04);
		}
	}

	@keyframes lc-pop {
		0% {
			opacity: 0;
			transform: translateY(-0.4rem) scale(0.4);
		}
		65% {
			opacity: 1;
			transform: translateY(0.04rem) scale(1.14);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	@keyframes lc-badge-pop {
		0% {
			opacity: 0;
			transform: scale(0.3);
		}
		70% {
			opacity: 1;
			transform: scale(1.18);
		}
		100% {
			opacity: 1;
			transform: scale(1);
		}
	}

	/* ── Floating prototype switcher (dev only) ────────────────────────────── */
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
		min-width: 13rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 920px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}
		.proto-state {
			position: static;
		}
	}

	@media (max-width: 640px) {
		.proto-shell {
			padding-bottom: 4.6rem;
		}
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
			min-width: 10.6rem;
		}
		.proto-switcher-arrow {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1rem;
		}
		.cue-grid {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 0.35rem;
		}
		.proto-helper {
			font-size: 0.76rem;
			padding: 0.24rem 0.62rem;
		}

		/* Shared crates and coins (mobile) */
		.crate {
			width: 4.2rem;
			height: 6.7rem;
			padding: 0.32rem 0.1rem 0.24rem;
			border-width: 2.5px;
			border-radius: 0.65rem;
		}
		.crate-num {
			width: 1.95rem;
			height: 1.95rem;
			font-size: 1.3rem;
			border-width: 2px;
		}
		.crate-fruits {
			gap: 0.05rem;
			margin-top: 0.18rem;
			padding: 0;
		}
		.mini {
			width: 0.72rem;
			height: 0.72rem;
		}
		.crate-q {
			width: 2.3rem;
			height: 2.3rem;
			font-size: 1.5rem;
			border-width: 2px;
		}
		.coin {
			width: 3.5rem;
			height: 3.5rem;
			font-size: 1.62rem;
			border-width: 2.5px;
		}
		.coin::before {
			inset: 0.22rem;
		}

		/* A mobile */
		.sb-stage {
			min-height: 21.4rem;
			padding: 0.62rem 0.3rem 0.55rem;
		}
		.sb-awning {
			height: 1.75rem;
			background: repeating-linear-gradient(90deg, #2f9184 0 1.5rem, #fff5e0 1.5rem 3rem);
		}
		.sb-awning::after {
			height: 0.8rem;
			background:
				radial-gradient(circle at 25% 0, #2f9184 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x,
				radial-gradient(circle at 75% 0, #fff5e0 0 0.74rem, transparent 0.77rem) 0 0 / 3rem 0.8rem
					repeat-x;
		}
		.sb-sign {
			top: 0.34rem;
			width: 3.1rem;
			height: 1.08rem;
			border-width: 2px;
			gap: 0.18rem;
		}
		.sb-sign i {
			width: 0.6rem;
			height: 0.56rem;
		}
		.sb-sign::after {
			font-size: 0.54rem;
		}
		.sb-bunting {
			left: 9%;
			right: 9%;
			top: 2.72rem;
		}
		.sb-bunting i {
			width: 0.68rem;
			height: 0.68rem;
		}
		.sb-post {
			top: 2.5rem;
			width: 0.4rem;
		}
		.sb-sun {
			right: 0.9rem;
			top: 2.75rem;
			width: 1.8rem;
			height: 1.8rem;
		}
		.sb-cloud.c1 {
			left: 0.7rem;
			top: 3.75rem;
			width: 2.1rem;
			height: 0.8rem;
		}
		.sb-cloud.c2 {
			right: 3.3rem;
			top: 3.2rem;
			width: 1.7rem;
			height: 0.68rem;
		}
		.sb-lantern {
			top: 2.55rem;
			width: 0.86rem;
			height: 1.08rem;
		}
		.sb-lantern::before {
			height: 0.3rem;
		}
		.sb-lantern i {
			top: 0.28rem;
			border-width: 1.5px;
		}
		.sb-lantern.l1 {
			left: 6%;
		}
		.sb-lantern.l2 {
			right: 6%;
		}
		.sb-stall {
			margin-top: 3.95rem;
			gap: 1.5rem;
			padding-bottom: 0.2rem;
		}
		.sb-row {
			gap: 0.3rem;
			padding: 0.72rem 0.38rem 0.42rem;
			border-width: 2.5px;
			border-radius: 0.85rem;
		}
		.sb-mini.fill {
			width: 0.78rem;
			height: 0.78rem;
		}
		.sb-lid {
			top: -0.5rem;
			height: 0.78rem;
			border-width: 2px;
		}
		.sb-lid i {
			top: 0.1rem;
			width: 0.44rem;
			height: 0.24rem;
			margin-left: -0.22rem;
		}
		.sb-coins {
			gap: 0.72rem;
		}

		/* B mobile */
		.rd-stage {
			min-height: 23.8rem;
			padding: 0.62rem 0.3rem 0.65rem;
		}
		.rd-sun {
			left: 0.8rem;
			top: 0.7rem;
			width: 1.85rem;
			height: 1.85rem;
		}
		.rd-cloud.c1 {
			right: 2.5rem;
			top: 0.75rem;
			width: 2.1rem;
			height: 0.82rem;
		}
		.rd-cloud.c2 {
			left: 3.7rem;
			top: 1.5rem;
			width: 1.6rem;
			height: 0.64rem;
		}
		.rd-sailboat {
			display: none;
		}
		.rd-river {
			top: 20%;
		}
		.rd-shimmer {
			top: 20%;
		}
		.rd-dock {
			height: 34%;
		}
		.rd-bollard {
			bottom: 20%;
			width: 0.56rem;
			height: 1.25rem;
		}
		.rd-bollard::before {
			left: -0.26rem;
			top: 0.24rem;
			width: 1.06rem;
			height: 0.48rem;
			border-width: 0.16rem;
		}
		.rd-bollard.left {
			left: 3%;
		}
		.rd-bollard.right {
			right: 3%;
		}
		.rd-play {
			margin-top: 1.6rem;
			gap: 1.15rem;
			padding-bottom: 0.1rem;
		}
		.rd-barge {
			padding-top: 1.3rem;
		}
		.rd-canopy {
			left: -0.42rem;
			right: -0.42rem;
			height: 1.1rem;
			background: repeating-linear-gradient(90deg, #34507a 0 1.45rem, #fff3df 1.45rem 2.9rem);
		}
		.rd-canopy::after {
			height: 0.55rem;
			background:
				radial-gradient(circle at 25% 0, #34507a 0 0.72rem, transparent 0.75rem) 0 0 / 2.9rem
					0.55rem repeat-x,
				radial-gradient(circle at 75% 0, #fff3df 0 0.72rem, transparent 0.75rem) 0 0 / 2.9rem
					0.55rem repeat-x;
		}
		.rd-canopy-post {
			top: 1.02rem;
			width: 0.28rem;
			height: 1.3rem;
		}
		.rd-canopy-post.left {
			left: 0.4rem;
		}
		.rd-canopy-post.right {
			right: 0.4rem;
		}
		.rd-row {
			gap: 0.3rem;
			padding: 0.66rem 0.36rem 0.46rem;
			border-width: 2.5px;
			border-radius: 0.8rem 0.8rem 0.3rem 0.3rem;
		}
		.rd-mini.fill {
			width: 0.78rem;
			height: 0.78rem;
		}
		.rd-q {
			width: 1.85rem;
			height: 1.85rem;
			font-size: 1.3rem;
		}
		.rd-slot {
			width: 2.9rem;
			height: 1.45rem;
			margin-top: 0.34rem;
			border-width: 2px;
			border-radius: 0.42rem;
		}
		.rd-slit {
			width: 1.6rem;
			height: 0.34rem;
		}
		.rd-crate.blank-slot.good .rd-slot {
			width: 2.15rem;
			height: 1.05rem;
		}
		.rd-slot.good::before {
			font-size: 0.8rem;
		}
		.rd-hull {
			width: 104%;
			height: 1.2rem;
			margin-top: -0.2rem;
			gap: 1.7rem;
		}
		.rd-hull i {
			width: 0.44rem;
			height: 0.44rem;
			border-width: 1.5px;
		}
		.rd-quay {
			padding: 0.42rem 0.6rem 0.4rem;
			border-width: 2.5px;
			border-radius: 0.9rem;
		}
		.rd-coins {
			gap: 0.78rem;
		}
		.rd-coin::after {
			inset: -0.26rem;
			border-width: 0.18rem;
		}
		.rd-ghost {
			width: 3.2rem;
			height: 3.2rem;
			font-size: 1.55rem;
		}

		/* C mobile */
		.lc-stage {
			min-height: 25.7rem;
			padding: 0.62rem 0.3rem 0.8rem;
		}
		.lc-moon {
			right: 0.9rem;
			top: 0.62rem;
			width: 1.6rem;
			height: 1.6rem;
		}
		.lc-twine {
			left: 6%;
			right: 6%;
			top: 0.72rem;
		}
		.lc-bulb {
			width: 0.48rem;
			height: 0.62rem;
			margin-top: 0.28rem;
		}
		.lc-hill.back {
			top: 42%;
		}
		.lc-hill.front {
			top: 46%;
		}
		.lc-cart {
			margin-top: 4.85rem;
			margin-bottom: 1.55rem;
		}
		.lc-bunny {
			top: -2.5rem;
			right: 9%;
			width: 2.8rem;
			height: 2.8rem;
		}
		.lc-counter {
			padding: 0.68rem 0.34rem 0.5rem;
			border-width: 2.5px;
			border-radius: 0.95rem 0.95rem 0.45rem 0.45rem;
		}
		.lc-canopy {
			top: -0.95rem;
			width: 82%;
			height: 0.85rem;
			border-width: 2px;
			background: repeating-linear-gradient(90deg, #7b4b9a 0 1.25rem, #ffe9cf 1.25rem 2.5rem);
		}
		.lc-row {
			gap: 0.3rem;
		}
		.lc-num {
			border-radius: 0.6rem;
			font-size: 1.25rem;
		}
		.lc-mini.fill {
			width: 0.8rem;
			height: 0.8rem;
		}
		.lc-badge {
			top: -0.26rem;
			right: -0.28rem;
			width: 0.62rem;
			height: 0.62rem;
			border-width: 1px;
			font-size: 0.4rem;
			box-shadow: 0 0 0 1px #fff6df;
		}
		.lc-chassis {
			width: 90%;
			height: 1rem;
			border-width: 2.5px;
			border-top: 0;
		}
		.lc-wheel {
			top: 0.3rem;
			width: 2.1rem;
			height: 2.1rem;
			border-width: 3px;
			box-shadow:
				inset 0 0 0 0.2rem #e8bd8a,
				0 0.2rem 0.3rem rgba(15, 8, 30, 0.45);
		}
		.lc-wheel::after {
			width: 0.52rem;
			height: 0.52rem;
			margin: -0.26rem 0 0 -0.26rem;
		}
		.lc-wheel.w1 {
			left: 0.9rem;
		}
		.lc-wheel.w2 {
			right: 0.9rem;
		}
		.lc-tags {
			gap: 0.85rem;
			margin-top: 0.35rem;
			padding-top: 0.55rem;
		}
		.lc-tagline {
			left: -0.9rem;
			right: -0.9rem;
			top: -0.28rem;
		}
		.lc-tag {
			width: 3.55rem;
			height: 3.15rem;
			font-size: 1.6rem;
			border-width: 2.5px;
			border-radius: 0.62rem 0.62rem 0.9rem 0.9rem;
		}
		.lc-tag::before {
			top: -0.42rem;
			width: 0.28rem;
			height: 0.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.proto-pip,
		.proto-helper,
		.crate,
		.coin,
		.sb-lid,
		.rd-slot,
		.lc-tag {
			transition: none;
		}
		.spark,
		.sb-cloud,
		.sb-lantern,
		.sb-mini.fill,
		.sb-crate.blank-slot.good .sb-num,
		.sb-crate.blank-slot.good .sb-lid,
		.sb-coin.good,
		.sb-coin.wrong,
		.rd-cloud,
		.rd-shimmer,
		.rd-sailboat,
		.rd-mini.fill,
		.rd-slot.wrong,
		.rd-crate.blank-slot.good .rd-num,
		.rd-coin.good,
		.rd-coin.wrong,
		.lc-star,
		.lc-bulb,
		.lc-mini.fill,
		.lc-badge,
		.lc-bunny.cheer,
		.lc-crate.blank-slot.good .lc-num,
		.lc-tag.good,
		.lc-tag.wrong {
			animation: none;
		}
		.proto-burst {
			display: none;
		}
		.rd-ghost {
			transform: translate(-50%, -64%);
		}
	}
</style>
