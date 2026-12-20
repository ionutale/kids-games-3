<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Money coins redesign, round 2 (iterations).
	 * Round 1 picked "A Bunny's fruit-stand checkout". This round iterates that
	 * chosen mechanic three concrete ways over the same four demo boards (both
	 * question modes), using the existing CoinArt coins and the shared
	 * realistic fruit.* / bunny face.happy stickers:
	 *   A Sunny morning fruit stand (sm-) — the refined morning stall, tap only.
	 *   B Evening lantern market stall (el-) — the stall at dusk under lanterns,
	 *     stars, a crescent moon and fireflies, tap only.
	 *   C Checkout counter drag-or-tap (cc-) — the indoor shop checkout where
	 *     the child drags the coin onto its price card or into the register
	 *     slot, or taps; calm drop-away cancels with no penalty.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_ITERATIONS,
		SHELF_JARS,
		TOTAL_DEMO_BOARDS,
		equationFor,
		fruitArtKey,
		isPrototypeKey,
		iterationConfig,
		type PrototypeIteration,
		type PrototypeIterationKey
	} from '#lib/money-coins-prototype.js';
	import type { CoinValue } from '#lib/money-coins.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import CoinArt from '#lib/components/CoinArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 110;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 8;
	const DRAG_BUSY_MS = 140;
	const ITERATION_ORDER: PrototypeIterationKey[] = ['A', 'B', 'C'];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;
	const STARS = [
		{ l: '5%', t: '9%', d: 0, s: 1 },
		{ l: '12%', t: '24%', d: 300, s: 0.8 },
		{ l: '19%', t: '7%', d: 600, s: 0.9 },
		{ l: '27%', t: '19%', d: 150, s: 0.7 },
		{ l: '34%', t: '10%', d: 450, s: 1 },
		{ l: '56%', t: '8%', d: 250, s: 0.85 },
		{ l: '62%', t: '20%', d: 550, s: 1 },
		{ l: '69%', t: '6%', d: 100, s: 0.7 },
		{ l: '80%', t: '13%', d: 400, s: 0.9 },
		{ l: '95%', t: '25%', d: 650, s: 0.75 }
	] as const;
	const FIREFLIES = [
		{ l: '9%', t: '52%', tx: '11rem', ty: '-3.2rem', d: 0, dur: 3400 },
		{ l: '84%', t: '47%', tx: '-9rem', ty: '-2.6rem', d: 500, dur: 3900 },
		{ l: '24%', t: '64%', tx: '4.5rem', ty: '-5.4rem', d: 900, dur: 3100 },
		{ l: '71%', t: '61%', tx: '-4rem', ty: '-5.4rem', d: 1300, dur: 3600 },
		{ l: '6%', t: '36%', tx: '12rem', ty: '-0.8rem', d: 300, dur: 4200 },
		{ l: '91%', t: '33%', tx: '-12rem', ty: '-0.4rem', d: 750, dur: 3700 }
	] as const;
	const HELPER: Record<
		PrototypeIterationKey,
		{ c2v: string; v2c: string; good: (a: CoinValue) => string; wrong: string }
	> = {
		A: {
			c2v: 'Tap the wooden price card that shows how much the coin on the honey dish is worth.',
			v2c: 'Tap the coin in the wicker tray that matches the price tag.',
			good: (a) => `Yes! ${a} = ${a}. The ${a} coin found its price card.`,
			wrong: 'Oops! Look at the coin and try again!'
		},
		B: {
			c2v: 'Look at the glowing coin. Tap the price card that matches its value.',
			v2c: 'Read the glowing price tag. Tap the coin that matches it.',
			good: (a) => `Yes! ${a} = ${a}. The lanterns light up!`,
			wrong: 'Oops! That is not the match. Try again!'
		},
		C: {
			c2v: 'Drag the coin from the dish onto its price card — or just tap the price card.',
			v2c: 'Drag the matching coin into the register slot — or just tap the coin.',
			good: (a) => `Yes! ${a} = ${a}. The register drawer pops open!`,
			wrong: 'Oops! That one does not match. Try again!'
		}
	};

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);
	const asCoin = (raw: string | null | undefined): CoinValue | null =>
		raw === '1' || raw === '5' || raw === '10' ? (Number(raw) as CoinValue) : null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeIterationKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(iterationConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/money-coins', { locale }));

	// ── Shared round state (all three iterations share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<CoinValue | null>(null);
	let right = $state<CoinValue | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(
		current.mode === 'coin-to-value' ? m.money_prompt_value() : m.money_prompt_coin()
	);

	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (alive) fn();
				}, ms);
				timers.add(timer);
			},
			clear(): void {
				for (const timer of timers) clearTimeout(timer);
				timers.clear();
			}
		};
	}
	const timers = makeTimers();

	// ── C drag state ────────────────────────────────────────────────────────
	interface DragState {
		value: CoinValue;
		/** null while dragging the big coin from the dish (coin-to-value); the tray coin value otherwise. */
		option: CoinValue | null;
		x: number;
		y: number;
		hotCard: CoinValue | null;
		hotSlot: boolean;
	}
	let drag = $state<DragState | null>(null);
	let pendingDrag: {
		pointerId: number;
		startX: number;
		startY: number;
		value: CoinValue;
		option: CoinValue | null;
	} | null = null;
	let dragJustEnded = false;

	function cancelDrag(): void {
		pendingDrag = null;
		drag = null;
		dragJustEnded = false;
	}

	function start(): void {
		timers.clear();
		cancelDrag();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		wrong = null;
		right = null;
		misses = 0;
	}

	function attempt(value: CoinValue): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			// Hold pip: waits ~110 ms into the 1040 ms hold, then fills.
			timers.later(PIP_DELAY_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
			});
			timers.later(ADVANCE_MS, () => {
				feedback = null;
				right = null;
				wrong = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			right = null;
			wrong = value;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	function onOptionClick(value: CoinValue): void {
		if (iteration === 'C' && dragJustEnded) return;
		attempt(value);
	}

	function dragTargetAt(x: number, y: number): { hotCard: CoinValue | null; hotSlot: boolean } {
		const el = typeof document === 'undefined' ? null : document.elementFromPoint(x, y);
		if (!el) return { hotCard: null, hotSlot: false };
		if (current.mode === 'coin-to-value') {
			const card = el.closest<HTMLElement>('.cc-card[data-value]');
			return { hotCard: asCoin(card?.getAttribute('data-value')), hotSlot: false };
		}
		return { hotCard: null, hotSlot: !!el.closest('.cc-register') };
	}

	function dragStart(event: PointerEvent, value: CoinValue, option: CoinValue | null): void {
		if (iteration !== 'C' || done || feedback !== null) return;
		if (event.pointerType === 'mouse' && event.button !== 0) return;
		if (pendingDrag || drag) return;
		pendingDrag = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			value,
			option
		};
	}

	function onDragMove(event: PointerEvent): void {
		if (iteration !== 'C' || done || feedback !== null) return;
		if (pendingDrag && !drag) {
			if (event.pointerId !== pendingDrag.pointerId) return;
			const dx = event.clientX - pendingDrag.startX;
			const dy = event.clientY - pendingDrag.startY;
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			const target = dragTargetAt(event.clientX, event.clientY);
			drag = {
				value: pendingDrag.value,
				option: pendingDrag.option,
				x: event.clientX,
				y: event.clientY,
				hotCard: target.hotCard,
				hotSlot: target.hotSlot
			};
			return;
		}
		if (!drag) return;
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId) return;
		const target = dragTargetAt(event.clientX, event.clientY);
		drag = {
			...drag,
			x: event.clientX,
			y: event.clientY,
			hotCard: target.hotCard,
			hotSlot: target.hotSlot
		};
	}

	function onDragEnd(event: PointerEvent): void {
		if (pendingDrag && !drag) {
			if (event.pointerId === pendingDrag.pointerId) pendingDrag = null;
			return;
		}
		if (!drag) return;
		const activeDrag = drag;
		const target = dragTargetAt(event.clientX, event.clientY);
		pendingDrag = null;
		drag = null;
		dragJustEnded = true;
		timers.later(DRAG_BUSY_MS, () => {
			dragJustEnded = false;
		});
		if (iteration !== 'C' || done || feedback !== null) return;
		if (current.mode === 'coin-to-value') {
			if (target.hotCard !== null) attempt(target.hotCard);
		} else if (target.hotSlot && activeDrag.option !== null) {
			attempt(activeDrag.option);
		}
	}

	function onDragCancel(event: PointerEvent): void {
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId && !drag) return;
		cancelDrag();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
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
		if (event.metaKey || event.ctrlKey || event.altKey) return;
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
		alive = false;
		timers.clear();
		cancelDrag();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	const helperText = $derived.by(() => {
		const copy = HELPER[iteration];
		if (feedback === 'correct') return copy.good(current.answer);
		if (feedback === 'wrong') return copy.wrong;
		return current.mode === 'coin-to-value' ? copy.c2v : copy.v2c;
	});

	const statePanel = $derived.by(() => ({
		board: `${done ? TOTAL_DEMO_BOARDS : board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : equationFor(current.mode),
		progressLabel: 'Matched',
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			right !== null ? `Matched ${right} ✓` : wrong !== null ? `Picked ${wrong} · not right` : '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="mc-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="mc-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet donePanel(cfg: PrototypeIteration)}
	<div class="proto-done mc-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="mc-win-art" aria-hidden="true">
			<span class="mc-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="mc-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="mc-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Money coins redesign round 2 (fruit-stand iterations)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 2 (iterations) · not shipped</span>
		<h1>Money coins — fruit-stand iterations</h1>
		<p>
			Learning goal: <strong>{m.money_desc()}</strong> Existing game: kind <code>choice</code> with
			coin/value choices, prompts <code>money_prompt_value</code> (
			<strong class="proto-prompt" data-prompt="value">“{m.money_prompt_value()}”</strong>) and
			<code>money_prompt_coin</code> (
			<strong class="proto-prompt" data-prompt="coin">“{m.money_prompt_coin()}”</strong>) and hint
			<code>money_hint</code> (
			<strong class="proto-hint">“{m.money_hint()}”</strong>). Round 1 picked
			<strong>A Bunny's fruit-stand checkout</strong>; this round iterates that chosen mechanic
			three concrete ways over the same four demo boards mirroring the level ladder (levels 1, 4, 7,
			10) and covering both modes: {#each DEMO_BOARDS as b, index (b.id)}{index > 0
					? '; '
					: ''}Board {b.id}
				Level {b.level} / {b.mode} / {b.mode === 'coin-to-value' ? 'coin' : 'price'}
				{b.answer} → answer
				{b.answer} / options {b.options.join(', ')}{/each}. In every iteration the child sees either
			the localized <code>money_prompt_value</code> “{m.money_prompt_value()}” (coin → value) or
			<code>money_prompt_coin</code> “{m.money_prompt_coin()}” (value → coin):
			<strong>A Sunny morning fruit stand</strong>
			— the refined morning stall (tap only): a bright red/cream scalloped awning, 7 bunting flags, a
			hanging <code>FRUIT STAND</code> sign, a pulsing morning sun with rays, two drifting clouds,
			hills, two shared-fruit produce crates, a wooden counter, a toy cash register and the shared
			bunny shopkeeper in apron and bow. Coin-to-value: a big <code>CoinArt</code> coin sits on a
			honey dish and the child taps the chunky wooden price card with its numeral. Value-to-coin: a
			wooden price tag shows the target numeral and the child picks the coin in the wicker tray. A
			right answer rings the register bell (<code>DING!</code>), greens the chosen option with a ✓
			pop, pops a ribbon
			<code>5 = 5</code>, 6 sparks and a bunny hop.
			<strong>B Evening lantern market stall</strong>
			— an indigo-violet dusk market (tap only): 10 twinkling stars, a glowing crescent moon, dusk hills,
			a string of 5 glowing lanterns, fireflies, bunting and a warm lantern-lit stall with a scalloped
			awning, produce crates of shared fruit, a cash register and the bunny shopkeeper in a cozy scarf.
			Coins and price cards glow honey under the lanterns. A right answer brightens and flickers the lanterns,
			dings the register bell, glows the chosen option green-gold, gathers the fireflies, and shows a
			ribbon, 6 sparks and a bunny hop.
			<strong>C Checkout counter drag-or-tap</strong>
			— a cozy wooden shop checkout: a sunny window (sky, sun, cloud), shelves with jars and shared fruit,
			a red/cream striped awning edge, a hanging <code>CHECKOUT</code> sign, a toy cash register
			with coin slot and sliding drawer, a wooden counter and the shared bunny cashier with a bow
			tie. Drag the big coin from the honey dish onto the matching price card (or tap a card), or
			drag the matching coin from the tray into the register's coin slot next to the larger price
			tag (or tap a coin). A fixed rotated coin ghost follows the pointer, the source dims, the card
			or slot turns honey-hot, and a calm drop-away cancels with no penalty; a right answer snaps
			the coin/card green, rings the register bell and slides the drawer open with a honey ✓, plus
			the ribbon, 6 sparks and a bunny hop. Every right answer gives localized
			<code>correctTap</code>
			“Yes!”, 6 sparks, a green helper, a 1040 ms honey-pip hold (the hold pip fills ~110 ms in and the
			board advances when the hold ends); every wrong answer gives localized
			<code>tryAgain</code>
			“Try again!” with a coral wobble and a 900 ms lock on options and drags (no fail state, misses counted).
			The 4th-board win shows three stars, realistic apple + watermelon art in a dashed wooden frame,
			Confetti and Play again. Shared art only: existing
			<code>CoinArt</code>
			coins (1, 5, 10), the 10 approved shared realistic <code>fruit.*</code> stickers and the
			shared realistic bunny <code>face.happy</code> — no new art keys, stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Money coins round 2 iterations">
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
			{#if !done}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.money_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="mc-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="mc-pip" class:full={filled}></span>
					{/each}
				</div>
				<p class="mc-prompt" data-mode={current.mode}>{promptText}</p>
				<p class="mc-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<div
					class="mc-stage sm-stage"
					data-mechanic="A"
					data-mode={current.mode}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="sm-scene" aria-hidden="true">
							<span class="sm-awning"></span>
							<span class="sm-bunting">
								{#each range(7) as i (i)}<i></i>{/each}
							</span>
							<span class="sm-sign">FRUIT STAND</span>
							<span class="sm-sun"><i class="sm-rays"></i></span>
							<span class="sm-cloud c1"></span>
							<span class="sm-cloud c2"></span>
							<span class="sm-hill h3"></span>
							<span class="sm-hill h1"></span>
							<span class="sm-hill h2"></span>
						</div>
						<div class="sm-stall">
							<div class="sm-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="sm-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="sm-apron"><i></i></span>
								<span class="sm-bow"><i></i><i></i><b></b></span>
							</div>
							<div class="sm-stand">
								{#if current.mode === 'coin-to-value'}
									<div class="sm-dish-wrap" class:good={correct}>
										<span class="sm-coin-shadow" aria-hidden="true"></span>
										<span class="sm-big-coin" data-stage-coin={current.answer}>
											<CoinArt value={current.answer} i={board} />
										</span>
										<span class="sm-dish" aria-hidden="true"></span>
									</div>
								{:else}
									<div class="sm-price-wrap" class:good={correct}>
										<span class="sm-price-post" aria-hidden="true"></span>
										<span class="sm-price-tag" data-stage-value={current.answer}>
											<span class="sm-price-hole" aria-hidden="true"></span>
											<span class="sm-price-word">PRICE</span>
											<b class="sm-price-num">{current.answer}</b>
										</span>
									</div>
								{/if}
							</div>
							<div class="sm-crates" aria-hidden="true">
								<span class="sm-crate">
									{#each [0, 1] as i (i)}
										<span class="sm-fruit"><FruitArt fruit={current.fruit} {i} /></span>
									{/each}
								</span>
								<span class="sm-crate">
									{#each [0, 1] as i (i)}
										<span class="sm-fruit"><FruitArt fruit={current.fruitPair} {i} /></span>
									{/each}
								</span>
							</div>
							<span class="sm-register" class:ring={correct} aria-hidden="true">
								<span class="sm-reg-bell"></span>
								<span class="sm-reg-top"><i></i><i></i><i></i></span>
								<span class="sm-reg-body"></span>
								<span class="sm-reg-drawer"></span>
								{#if correct}<span class="sm-ding">DING!</span>{/if}
							</span>
						</div>
						{#if correct}
							<span class="mc-ribbon sm-ribbon" aria-hidden="true">
								{current.answer} = {current.answer}
							</span>
							{@render sparks('sm-burst')}
						{/if}
						{#if current.mode === 'coin-to-value'}
							<div class="sm-cards" role="group" aria-label={promptText}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="mc-opt sm-card mc-value"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-value={option}
										disabled={feedback !== null}
										aria-label={String(option)}
										onclick={() => attempt(option)}
									>
										<span class="sm-card-hole" aria-hidden="true"></span>
										<span class="sm-card-wood" aria-hidden="true"></span>
										<span class="sm-card-num">{option}</span>
										{#if correct && right === option}
											<span class="mc-check sm-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{:else}
							<div class="sm-tray" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									<button
										type="button"
										class="mc-opt sm-coin-btn mc-coin"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-coin={option}
										disabled={feedback !== null}
										aria-label={`Coin ${option}`}
										onclick={() => attempt(option)}
									>
										<span class="sm-coin-art"><CoinArt value={option} i={index} /></span>
										{#if correct && right === option}
											<span class="mc-check sm-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<div
					class="mc-stage el-stage"
					data-mechanic="B"
					data-mode={current.mode}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={feedback ?? ''}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="el-scene" aria-hidden="true">
							<span class="el-stars">
								{#each STARS as star, i (i)}
									<i
										class="el-star"
										style={`--l:${star.l}; --t:${star.t}; --d:${star.d}ms; --s:${star.s};`}
									></i>
								{/each}
							</span>
							<span class="el-moon"></span>
							<span class="el-hill h3"></span>
							<span class="el-hill h1"></span>
							<span class="el-hill h2"></span>
							<span class="el-glow"></span>
						</div>
						<div class="el-sky" aria-hidden="true">
							<span class="el-string"></span>
							<span class="el-lanterns" class:lit={correct}>
								{#each range(5) as i (i)}
									<span class="el-lantern" style={`--i:${i};`}>
										<i class="el-lantern-body"></i>
									</span>
								{/each}
							</span>
							<span class="el-bunting">
								{#each range(9) as i (i)}<i></i>{/each}
							</span>
						</div>
						<div class="el-fireflies" class:gather={correct} aria-hidden="true">
							{#each FIREFLIES as fly, i (i)}
								<i
									class="el-firefly"
									style={`--l:${fly.l}; --t:${fly.t}; --tx:${fly.tx}; --ty:${fly.ty}; --d:${fly.d}ms; --dur:${fly.dur}ms;`}
								></i>
							{/each}
						</div>
						<div class="el-stall">
							<span class="el-awning" aria-hidden="true"></span>
							<div class="el-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="el-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="el-sweater"><i></i></span>
								<span class="el-scarf"><b></b></span>
							</div>
							<div class="el-stand">
								{#if current.mode === 'coin-to-value'}
									<div class="el-dish-wrap" class:good={correct}>
										<span class="el-coin-glow" aria-hidden="true"></span>
										<span class="el-coin-shadow" aria-hidden="true"></span>
										<span class="el-big-coin" data-stage-coin={current.answer}>
											<CoinArt value={current.answer} i={board} />
										</span>
										<span class="el-dish" aria-hidden="true"></span>
									</div>
								{:else}
									<div class="el-price-wrap" class:good={correct}>
										<span class="el-price-glow" aria-hidden="true"></span>
										<span class="el-price-post" aria-hidden="true"></span>
										<span class="el-price-tag" data-stage-value={current.answer}>
											<span class="el-price-hole" aria-hidden="true"></span>
											<span class="el-price-word">PRICE</span>
											<b class="el-price-num">{current.answer}</b>
										</span>
									</div>
								{/if}
							</div>
							<div class="el-crates" aria-hidden="true">
								<span class="el-crate">
									{#each [0, 1] as i (i)}
										<span class="el-fruit"><FruitArt fruit={current.fruit} {i} /></span>
									{/each}
								</span>
								<span class="el-crate">
									{#each [0, 1] as i (i)}
										<span class="el-fruit"><FruitArt fruit={current.fruitPair} {i} /></span>
									{/each}
								</span>
							</div>
							<span class="el-register" class:ring={correct} aria-hidden="true">
								<span class="el-reg-bell"></span>
								<span class="el-reg-top"><i></i><i></i><i></i></span>
								<span class="el-reg-body"></span>
								<span class="el-reg-drawer"></span>
								{#if correct}<span class="el-ding">DING!</span>{/if}
							</span>
						</div>
						{#if correct}
							<span class="mc-ribbon el-ribbon" aria-hidden="true">
								{current.answer} = {current.answer}
							</span>
							{@render sparks('el-burst')}
						{/if}
						{#if current.mode === 'coin-to-value'}
							<div class="el-cards" role="group" aria-label={promptText}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="mc-opt el-card mc-value"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-value={option}
										disabled={feedback !== null}
										aria-label={String(option)}
										onclick={() => attempt(option)}
									>
										<span class="el-card-hole" aria-hidden="true"></span>
										<span class="el-card-num">{option}</span>
										{#if correct && right === option}
											<span class="mc-check el-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{:else}
							<div class="el-tray" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									<button
										type="button"
										class="mc-opt el-coin-btn mc-coin"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-coin={option}
										disabled={feedback !== null}
										aria-label={`Coin ${option}`}
										onclick={() => attempt(option)}
									>
										<span class="el-coin-art"><CoinArt value={option} i={index} /></span>
										{#if correct && right === option}
											<span class="mc-check el-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{/if}
					{/if}
				</div>
			{:else}
				<div
					class="mc-stage cc-stage"
					class:dragging={drag !== null}
					data-mechanic="C"
					data-mode={current.mode}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={feedback ?? ''}
					data-dragging={drag !== null ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="cc-scene" aria-hidden="true">
							<span class="cc-awning"></span>
							<span class="cc-sign">CHECKOUT</span>
							<span class="cc-window">
								<i class="cc-win-sun"></i>
								<i class="cc-win-cloud"></i>
								<i class="cc-win-bar v"></i>
								<i class="cc-win-bar h"></i>
								<i class="cc-win-sill"></i>
							</span>
							<span class="cc-shelves">
								<span class="cc-shelf s1">
									{#each SHELF_JARS.slice(0, 2) as jar, i (i)}
										<i class="cc-jar" style={`--lid:${jar.lid}; --fill:${jar.fill};`}><b></b></i>
									{/each}
									<span class="cc-shelf-fruit"><FruitArt fruit={current.fruitPair} i={1} /></span>
								</span>
								<span class="cc-shelf s2">
									<i
										class="cc-jar"
										style={`--lid:${SHELF_JARS[2].lid}; --fill:${SHELF_JARS[2].fill};`}
									>
										<b></b>
									</i>
									<span class="cc-shelf-fruit"><FruitArt fruit={current.fruit} i={3} /></span>
									<i
										class="cc-jar small"
										style={`--lid:${SHELF_JARS[0].lid}; --fill:${SHELF_JARS[1].fill};`}
									>
										<b></b>
									</i>
								</span>
							</span>
						</div>
						<div class="cc-shop">
							<div class="cc-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="cc-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="cc-bowtie"><i></i><i></i><b></b></span>
							</div>
							<div class="cc-mid">
								{#if current.mode === 'coin-to-value'}
									<div class="cc-dish-wrap" class:good={correct}>
										<span class="cc-coin-shadow" aria-hidden="true"></span>
										<span
											class="cc-source-coin"
											class:dimmed={drag !== null && drag.option === null}
											data-stage-coin={current.answer}
											role="img"
											aria-label={`Coin ${current.answer}. Drag it onto the matching price card, or tap a price card.`}
											onpointerdown={(event) => dragStart(event, current.answer, null)}
										>
											<CoinArt value={current.answer} i={board} />
										</span>
										<span class="cc-dish" aria-hidden="true"></span>
									</div>
								{:else}
									<div class="cc-price-wrap" class:good={correct}>
										<span class="cc-price-post" aria-hidden="true"></span>
										<span class="cc-price-tag" data-stage-value={current.answer}>
											<span class="cc-price-hole" aria-hidden="true"></span>
											<span class="cc-price-word">PRICE</span>
											<b class="cc-price-num">{current.answer}</b>
										</span>
									</div>
								{/if}
							</div>
							<span
								class="cc-register"
								class:ring={correct}
								class:open={correct}
								class:hot={drag?.hotSlot === true}
								aria-hidden="true"
							>
								<span class="cc-reg-bell"></span>
								<span class="cc-reg-display"><i></i><i></i><i></i></span>
								<span class="cc-reg-body">
									<span class="cc-reg-keys"><i></i><i></i><i></i><i></i><i></i><i></i></span>
								</span>
								<span class="cc-reg-drawer">
									<span class="cc-drawer-check">✓</span>
								</span>
								{#if current.mode === 'value-to-coin'}
									<span class="cc-slot" data-slot><i></i></span>
								{:else}
									<span class="cc-slot deco"><i></i></span>
								{/if}
								{#if correct}<span class="cc-ding">DING!</span>{/if}
							</span>
							<span class="cc-counter" aria-hidden="true"></span>
						</div>
						{#if correct}
							<span class="mc-ribbon cc-ribbon" aria-hidden="true">
								{current.answer} = {current.answer}
							</span>
							{@render sparks('cc-burst')}
						{/if}
						{#if current.mode === 'coin-to-value'}
							<div class="cc-cards" role="group" aria-label={promptText}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="mc-opt cc-card mc-value"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										class:hot={drag?.hotCard === option}
										data-option={option}
										data-value={option}
										disabled={feedback !== null}
										aria-label={String(option)}
										onclick={() => onOptionClick(option)}
									>
										<span class="cc-card-hole" aria-hidden="true"></span>
										<span class="cc-card-num">{option}</span>
										{#if correct && right === option}
											<span class="mc-check cc-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{:else}
							<div class="cc-tray" role="group" aria-label={promptText}>
								<span class="cc-tray-cap" aria-hidden="true">Coin tray</span>
								{#each current.options as option, index (option)}
									<button
										type="button"
										class="mc-opt cc-coin-btn mc-coin"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										class:dragging={drag !== null && drag.option === option}
										data-option={option}
										data-coin={option}
										disabled={feedback !== null}
										aria-label={`Coin ${option}`}
										onpointerdown={(event) => dragStart(event, option, option)}
										onclick={() => onOptionClick(option)}
									>
										<span class="cc-coin-art"><CoinArt value={option} i={index} /></span>
										{#if correct && right === option}
											<span class="mc-check cc-check" aria-hidden="true">✓</span>
										{/if}
									</button>
								{/each}
							</div>
						{/if}
						{#if drag}
							<span
								class="mc-ghost"
								data-drag-ghost
								aria-hidden="true"
								style={`left:${drag.x}px; top:${drag.y}px;`}
							>
								<CoinArt value={drag.value} i={0} />
							</span>
						{/if}
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback"
					class:good={correct}
					class:retry={wrongActive}
					data-feedback={feedback ?? ''}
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
					<dt>Iteration</dt>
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits used across Money coins prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the produce crates, checkout shelves
				and win art — no new art keys in this iteration round; coins come from the existing
				<code>CoinArt</code> and the shopkeeper from the shared bunny <code>face.happy</code>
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
	onpointermove={onDragMove}
	onpointerup={onDragEnd}
	onpointercancel={onDragCancel}
/>

<style>
	/* ── Shell ─────────────────────────────────────────────────────────────── */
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
		line-height: 1.38;
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.45rem 0 0.1rem;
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

	/* ── Shared pips, prompt, helper ───────────────────────────────────────── */
	.mc-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.4rem;
		width: fit-content;
		margin: 0.1rem auto 0.4rem;
		padding: 0.28rem 0.55rem;
		border-radius: 0.7rem;
		background: #f3dfbf;
		border: 1.5px dashed #d9b27c;
	}

	.mc-pip {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		background-color: #fffaf0;
		clip-path: polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%);
		transition: background-color 180ms ease;
	}

	.mc-pip.full {
		background-color: #ffd66e;
	}

	.mc-prompt {
		width: fit-content;
		max-width: 100%;
		margin: 0 auto 0.35rem;
		padding: 0.24rem 0.95rem;
		border-radius: 999px;
		background: #ffffff;
		border: 2.5px solid #f5a623;
		color: #7a4b12;
		font-weight: 800;
		font-size: 1.02rem;
		line-height: 1.3;
		text-align: center;
		box-shadow: 0 0.2rem 0 rgba(217, 138, 27, 0.22);
	}

	.mc-helper {
		margin: 0 auto 0.5rem;
		max-width: 34rem;
		min-height: 2.35rem;
		display: flex;
		align-items: center;
		justify-content: center;
		text-align: center;
		font-size: 0.84rem;
		font-weight: 700;
		line-height: 1.3;
		padding: 0.28rem 0.75rem;
		border-radius: 0.85rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 1.5px solid #f0dcb4;
		transition:
			background-color 160ms ease,
			color 160ms ease,
			border-color 160ms ease;
	}

	.mc-helper.good {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #b9dfb3;
	}

	.mc-helper.retry {
		background: #fdeceb;
		color: #b93a34;
		border-color: #f2bdb9;
	}

	/* ── Shared stage, options, sparks, check, ribbon, ghost ───────────────── */
	.mc-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.25rem;
		isolation: isolate;
	}

	.mc-opt {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			color 140ms ease,
			box-shadow 140ms ease;
	}

	.mc-opt:disabled {
		cursor: default;
	}

	.mc-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		pointer-events: none;
		z-index: 9;
	}

	.mc-spark {
		position: absolute;
		left: -0.42rem;
		top: -0.42rem;
		width: 0.84rem;
		height: 0.84rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		animation: mc-spark-fly 640ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	.mc-check {
		position: absolute;
		top: -0.6rem;
		right: -0.6rem;
		display: grid;
		place-items: center;
		width: 1.85rem;
		height: 1.85rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.1rem;
		font-weight: 900;
		line-height: 1;
		border: 2.5px solid #fffdf7;
		box-shadow: 0 0.2rem 0.45rem rgba(120, 70, 10, 0.3);
		z-index: 7;
		animation: mc-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		pointer-events: none;
	}

	.mc-ribbon {
		position: absolute;
		left: 50%;
		top: 4.7rem;
		transform: translateX(-50%);
		z-index: 8;
		padding: 0.2rem 0.95rem 0.24rem;
		border-radius: 999px;
		background: linear-gradient(#fffdf7, #fff1cf);
		border: 2.5px solid #f5a623;
		color: #8f4d0c;
		font-size: 1.25rem;
		font-weight: 900;
		letter-spacing: 0.02em;
		line-height: 1.15;
		white-space: nowrap;
		box-shadow:
			0 0.28rem 0 #d98a1b,
			0 0.55rem 1rem rgba(120, 70, 10, 0.25);
		animation: mc-ribbon-pop 420ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		pointer-events: none;
	}

	.mc-ghost {
		position: fixed;
		z-index: 320;
		width: 4.5rem;
		height: 4.5rem;
		margin: -2.25rem 0 0 -2.25rem;
		pointer-events: none;
		transform: rotate(-8deg);
		filter: drop-shadow(0 0.45rem 0.4rem rgba(70, 45, 20, 0.35));
	}

	.mc-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── A — Sunny morning fruit stand (sm-) ───────────────────────────────── */
	.sm-stage {
		min-height: 25.6rem;
		padding: 3.42rem 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.4rem;
		border: 3px solid #e8c99a;
		background: linear-gradient(#84ccff 0%, #bce7ff 34%, #e4f7d4 62%, #f7e6cb 100%);
	}

	.sm-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.sm-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 2.05rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.2rem, #fff7ec 2.2rem 4.4rem);
		box-shadow: 0 0.2rem 0.4rem rgba(120, 70, 10, 0.14);
		z-index: 3;
	}

	.sm-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.66rem;
		background:
			radial-gradient(circle at 1.1rem 0, #e4574f 0 0.63rem, transparent 0.65rem) 0 0 / 4.4rem
				0.66rem repeat-x,
			radial-gradient(circle at 3.3rem 0, #fff7ec 0 0.63rem, transparent 0.65rem) 0 0 / 4.4rem
				0.66rem repeat-x;
	}

	.sm-bunting {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 2.78rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.sm-bunting i {
		width: 0.68rem;
		height: 0.58rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.sm-bunting i:nth-child(1) {
		background: #f5a623;
	}

	.sm-bunting i:nth-child(2) {
		background: #5aa9e6;
	}

	.sm-bunting i:nth-child(3) {
		background: #e4574f;
	}

	.sm-bunting i:nth-child(4) {
		background: #6aa84f;
	}

	.sm-bunting i:nth-child(5) {
		background: #9b7ed9;
	}

	.sm-bunting i:nth-child(6) {
		background: #5aa9e6;
	}

	.sm-bunting i:nth-child(7) {
		background: #e4574f;
	}

	.sm-sign {
		position: absolute;
		top: 1.28rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.14rem 0.72rem 0.18rem;
		border-radius: 0.45rem;
		background: linear-gradient(#f6cf8e, #dda45c);
		border: 2px solid #9b6a3a;
		color: #5a3a22;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.16rem 0 #9b6a3a;
		z-index: 4;
	}

	.sm-sign::before,
	.sm-sign::after {
		content: '';
		position: absolute;
		top: -0.5rem;
		width: 2px;
		height: 0.5rem;
		background: #7a542e;
	}

	.sm-sign::before {
		left: 0.7rem;
	}

	.sm-sign::after {
		right: 0.7rem;
	}

	.sm-sun {
		position: absolute;
		top: 2.95rem;
		right: 1.25rem;
		width: 2.3rem;
		height: 2.3rem;
		z-index: 1;
	}

	.sm-sun::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff1b0, #ffd257 55%, #f5a623 100%);
		box-shadow:
			0 0 0 0.32rem rgba(255, 214, 110, 0.36),
			0 0 1.1rem rgba(255, 214, 110, 0.65);
		animation: sm-sun-pulse 2.8s ease-in-out infinite;
	}

	.sm-rays {
		position: absolute;
		inset: -0.85rem;
		border-radius: 50%;
		background: repeating-conic-gradient(
			from 0deg,
			rgba(255, 199, 66, 0.9) 0 5deg,
			transparent 5deg 30deg
		);
		-webkit-mask: radial-gradient(circle, transparent 0 58%, #000 61%);
		mask: radial-gradient(circle, transparent 0 58%, #000 61%);
		animation: sm-rays-spin 26s linear infinite;
	}

	.sm-cloud {
		position: absolute;
		width: 3.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.94;
		animation: sm-cloud-drift 7s ease-in-out infinite alternate;
		z-index: 1;
	}

	.sm-cloud::before,
	.sm-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.sm-cloud::before {
		left: 0.5rem;
		top: -0.55rem;
		width: 1.35rem;
		height: 1.35rem;
	}

	.sm-cloud::after {
		right: 0.5rem;
		top: -0.38rem;
		width: 1.05rem;
		height: 1.05rem;
	}

	.sm-cloud.c1 {
		left: 1.15rem;
		top: 3.35rem;
	}

	.sm-cloud.c2 {
		right: 4.9rem;
		top: 4.9rem;
		width: 2.45rem;
		height: 1rem;
		animation-delay: -3.2s;
		opacity: 0.86;
	}

	.sm-hill {
		position: absolute;
		bottom: 4.3rem;
		border-radius: 50% 50% 0 0;
		background: #bfe6a0;
		z-index: 0;
	}

	.sm-hill.h1 {
		left: -2.5rem;
		width: 18rem;
		height: 5.4rem;
	}

	.sm-hill.h2 {
		right: -3rem;
		width: 20rem;
		height: 6.4rem;
		background: #a7d98a;
	}

	.sm-hill.h3 {
		left: 34%;
		width: 13rem;
		height: 3.6rem;
		background: #cfeeae;
	}

	.sm-stall {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.35rem;
		min-height: 12.3rem;
		padding-bottom: 1.15rem;
	}

	.sm-stall::after {
		content: '';
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: 0;
		height: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				#dc9f5e 0 3.4rem,
				#c88a49 3.4rem 3.52rem,
				#d59554 3.52rem 6.8rem,
				#c88a49 6.8rem 6.92rem
			),
			linear-gradient(#dc9f5e, #bd8145);
		border-top: 3px solid #9b6a3a;
		border-bottom: 2px solid #8a5c30;
		box-shadow: inset 0 0.16rem 0 rgba(255, 255, 255, 0.24);
		z-index: 0;
	}

	.sm-bunny {
		position: relative;
		flex: none;
		width: 5.5rem;
		height: 7.4rem;
		transform-origin: bottom center;
		z-index: 1;
		margin-bottom: -0.35rem;
	}

	.sm-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 5.5rem;
	}

	.sm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-apron {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 3.15rem;
		height: 2.4rem;
		border-radius: 0.55rem 0.55rem 1.15rem 1.15rem;
		background: linear-gradient(#fffdf7, #f4ead8);
		border: 2.5px solid #d8c3a5;
		box-shadow: 0 0.15rem 0 rgba(120, 90, 50, 0.16);
		z-index: 2;
	}

	.sm-apron i {
		position: absolute;
		left: 50%;
		bottom: 0.35rem;
		transform: translateX(-50%);
		width: 1.35rem;
		height: 0.7rem;
		border-radius: 0.2rem 0.2rem 0.5rem 0.5rem;
		background: #a9da8c;
		border: 1.5px solid #5da85f;
	}

	.sm-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.22rem;
		transform: translateX(-50%);
		width: 3.55rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #5da85f;
		border: 1.5px solid #3f8f42;
	}

	.sm-bow {
		position: absolute;
		left: 50%;
		bottom: 2.2rem;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 0.62rem;
		z-index: 3;
	}

	.sm-bow i {
		position: absolute;
		top: 0;
		width: 0.72rem;
		height: 0.62rem;
		background: #e4574f;
		border: 1.5px solid #b93a34;
		border-radius: 60% 40% 55% 45%;
	}

	.sm-bow i:first-child {
		left: 0;
		transform: rotate(-16deg);
	}

	.sm-bow i:nth-child(2) {
		right: 0;
		transform: rotate(16deg);
	}

	.sm-bow b {
		position: absolute;
		left: 50%;
		top: 0.12rem;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #c7423c;
		border: 1.5px solid #9b2f2a;
	}

	.sm-bunny.hop,
	.el-bunny.hop,
	.cc-bunny.hop {
		animation: mc-bunny-hop 560ms ease;
	}

	.sm-bunny.oops,
	.el-bunny.oops,
	.cc-bunny.oops {
		animation: mc-bunny-oops 460ms ease-in-out;
	}

	.sm-stand {
		flex: none;
		width: 9.6rem;
		min-height: 9.8rem;
		display: grid;
		place-items: center;
		z-index: 1;
	}

	.sm-dish-wrap,
	.sm-price-wrap {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 9.8rem;
	}

	.sm-big-coin {
		display: block;
		width: 5.8rem;
		height: 5.8rem;
		margin-bottom: 0.5rem;
		transform: rotate(-7deg);
		animation: sm-coin-lean 2.8s ease-in-out infinite;
		filter: drop-shadow(0 0.3rem 0.25rem rgba(90, 60, 20, 0.28));
		z-index: 2;
	}

	.sm-big-coin :global(svg),
	.sm-coin-art :global(svg),
	.el-coin-art :global(svg),
	.el-big-coin :global(svg),
	.cc-coin-art :global(svg),
	.cc-source-coin :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-coin-shadow {
		position: absolute;
		bottom: 1.6rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.7rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(90, 60, 20, 0.18);
		z-index: 0;
	}

	.sm-dish {
		position: absolute;
		bottom: 1.1rem;
		left: 50%;
		transform: translateX(-50%);
		width: 8.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 35%, #ffe9b5, #f0b04a 65%, #d98a2b);
		border: 2.5px solid #b97a2a;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #a86c22;
		z-index: 1;
	}

	.sm-dish-wrap.good .sm-big-coin {
		filter: drop-shadow(0 0 0.55rem rgba(245, 166, 35, 0.8));
	}

	.sm-price-post {
		position: absolute;
		bottom: 1.05rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.1rem;
		height: 2.2rem;
		background: linear-gradient(90deg, #c98a4b, #a96f35);
		border: 2px solid #8f5f33;
		border-radius: 0.25rem;
		z-index: 0;
	}

	.sm-price-tag {
		position: relative;
		display: grid;
		place-items: center;
		gap: 0.05rem;
		width: 6.6rem;
		height: 7rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1rem;
		background: linear-gradient(#f6cd8b, #dca55e);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.28rem #fff7e6,
			0 0.3rem 0 #8f5f33;
		z-index: 2;
	}

	.sm-price-hole {
		position: absolute;
		top: 0.44rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #8f5f33;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.3);
		z-index: 2;
	}

	.sm-price-word {
		margin-top: 0.55rem;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: #8f5a1e;
		line-height: 1;
	}

	.sm-price-num {
		font-size: 3.1rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.sm-price-wrap.good .sm-price-tag {
		box-shadow:
			inset 0 0 0 0.28rem #eef9ea,
			0 0 0.7rem rgba(245, 166, 35, 0.75);
	}

	.sm-crates {
		flex: none;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		z-index: 1;
	}

	.sm-crate {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		width: 4.3rem;
		height: 3.65rem;
		padding: 0.2rem 0.14rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(180deg, #e3ad6a 0 0.5rem, #c88b49 0.5rem 0.6rem);
		border: 2.5px solid #9b6a3a;
		box-shadow: 0 0.22rem 0 #8a5c30;
	}

	.sm-fruit {
		display: block;
		width: 1.82rem;
		height: 1.82rem;
	}

	.sm-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-register {
		position: relative;
		flex: none;
		width: 3.8rem;
		height: 4.9rem;
		z-index: 1;
		margin-bottom: 0.05rem;
	}

	.sm-reg-top {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 1.05rem;
		height: 1.2rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: linear-gradient(#fff3df, #f0d5ad);
		border: 2.5px solid #9b6a3a;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		z-index: 2;
	}

	.sm-reg-top i,
	.el-reg-top i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #e4574f;
	}

	.sm-reg-top i:nth-child(2),
	.el-reg-top i:nth-child(2) {
		background: #f5a623;
	}

	.sm-reg-top i:nth-child(3),
	.el-reg-top i:nth-child(3) {
		background: #5da85f;
	}

	.sm-reg-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 2.15rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		background: linear-gradient(#5c9c8e, #3f7f74);
		border: 2.5px solid #2f6259;
		z-index: 1;
	}

	.sm-reg-drawer {
		position: absolute;
		left: 0.02rem;
		right: 0.02rem;
		bottom: 0;
		height: 1.1rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(#6fae9f, #4a8a7d);
		border: 2.5px solid #2f6259;
		box-shadow: 0 0.18rem 0 #234b44;
		z-index: 2;
	}

	.sm-reg-bell,
	.el-reg-bell {
		position: absolute;
		left: 50%;
		top: 0.08rem;
		transform: translateX(-50%);
		width: 1.4rem;
		height: 1.2rem;
		border-radius: 1rem 1rem 0.24rem 0.24rem;
		background: radial-gradient(circle at 36% 30%, #ffe89a, #f5a623 72%);
		border: 2.5px solid #b97a2a;
		transform-origin: 50% 95%;
		z-index: 3;
	}

	.sm-register.ring .sm-reg-bell,
	.el-register.ring .el-reg-bell,
	.cc-register.ring .cc-reg-bell {
		animation: mc-bell-ring 560ms ease-in-out 2;
	}

	.sm-ding,
	.el-ding,
	.cc-ding {
		position: absolute;
		top: -1.35rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.08rem 0.42rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #f5a623;
		color: #b0650f;
		font-size: 0.62rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 70, 10, 0.22);
		animation: mc-ding-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		z-index: 6;
	}

	.sm-cards,
	.el-cards,
	.cc-cards {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.9rem;
		padding: 0.3rem 0 0.3rem;
	}

	.sm-card,
	.el-card,
	.cc-card {
		position: relative;
		width: 5.4rem;
		height: 5rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.5rem 0.3rem 0.25rem;
		display: grid;
		place-items: center;
		border-radius: 1rem;
		background: linear-gradient(#f0c180, #dda05c);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.24rem #fff4df,
			0 0.34rem 0 #8a5c30;
		color: #4a2c2a;
		font-weight: 900;
	}

	.sm-card:not(:disabled):hover,
	.sm-coin-btn:not(:disabled):hover,
	.el-card:not(:disabled):hover,
	.el-coin-btn:not(:disabled):hover,
	.cc-card:not(:disabled):hover,
	.cc-coin-btn:not(:disabled):hover {
		transform: translateY(-2px);
	}

	.sm-card-hole,
	.el-card-hole,
	.cc-card-hole {
		position: absolute;
		top: 0.48rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #8f5f33;
	}

	.sm-card-wood {
		position: absolute;
		inset: 0.5rem 0.55rem 0.5rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(
			180deg,
			transparent 0 0.62rem,
			rgba(150, 95, 40, 0.16) 0.62rem 0.7rem
		);
		pointer-events: none;
	}

	.sm-card-num,
	.el-card-num,
	.cc-card-num {
		margin-top: 0.3rem;
		font-size: 2.45rem;
		line-height: 1;
	}

	.sm-tray,
	.el-tray,
	.cc-tray {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.45rem 0.85rem 0.55rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(45deg, #e6b877 0 0.42rem, #d8a461 0.42rem 0.84rem), #d8a461;
		border: 3px solid #b37b3d;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 247, 230, 0.55),
			0 0.3rem 0 #9b6a3a;
	}

	.sm-coin-btn,
	.el-coin-btn,
	.cc-coin-btn {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.26rem;
		border-radius: 50%;
		background: #fff7e4;
		border: 3px solid #c98a2c;
		box-shadow: 0 0.26rem 0 #a86c22;
	}

	.sm-coin-art,
	.el-coin-art,
	.cc-coin-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.sm-card.good,
	.sm-coin-btn.good,
	.cc-card.good,
	.cc-coin-btn.good {
		background: #dff5d8;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.24rem #f3fcef,
			0 0.32rem 0 #3f8f42;
		animation: mc-hop 520ms ease;
	}

	.el-card.good,
	.el-coin-btn.good {
		background: #e2f6cd;
		border-color: #e0b02a;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.24rem #f6fde9,
			0 0 0 0.22rem rgba(255, 214, 110, 0.85),
			0 0 1.1rem rgba(255, 205, 90, 0.8),
			0 0.3rem 0 #3f8f42;
		animation: mc-hop 520ms ease;
	}

	.sm-card.wrong,
	.sm-coin-btn.wrong,
	.el-card.wrong,
	.el-coin-btn.wrong,
	.cc-card.wrong,
	.cc-coin-btn.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			inset 0 0 0 0.24rem #fff5f4,
			0 0.3rem 0 #b93a34;
		animation: mc-wobble 460ms ease-in-out;
	}

	.sm-ribbon {
		top: 4.55rem;
	}

	/* ── B — Evening lantern market stall (el-) ────────────────────────────── */
	.el-stage {
		min-height: 27.6rem;
		padding: 0.8rem 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.35rem;
		border: 3px solid #3b326e;
		background: linear-gradient(
			#17153f 0%,
			#2a2663 26%,
			#473b86 50%,
			#6f569f 70%,
			#a6749f 86%,
			#d99a86 100%
		);
	}

	.el-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.el-stars {
		position: absolute;
		inset: 0;
	}

	.el-star {
		position: absolute;
		left: var(--l);
		top: var(--t);
		width: calc(0.36rem * var(--s));
		height: calc(0.36rem * var(--s));
		background: #fff3c4;
		clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
		animation: el-twinkle 2.4s ease-in-out infinite;
		animation-delay: var(--d, 0ms);
	}

	.el-moon {
		position: absolute;
		top: 2.55rem;
		right: 1.75rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		box-shadow: inset -0.66rem 0.2rem 0 0 #ffe9a8;
		filter: drop-shadow(0 0 0.55rem rgba(255, 233, 168, 0.6));
		animation: el-moon-glow 4.2s ease-in-out infinite;
		z-index: 1;
	}

	.el-hill {
		position: absolute;
		bottom: 4.4rem;
		border-radius: 50% 50% 0 0;
	}

	.el-hill.h1 {
		left: -3rem;
		width: 19rem;
		height: 5.2rem;
		background: #241f52;
	}

	.el-hill.h2 {
		right: -4rem;
		width: 22rem;
		height: 6.2rem;
		background: #2f2863;
	}

	.el-hill.h3 {
		left: 32%;
		width: 15rem;
		height: 3.8rem;
		background: #3a3075;
	}

	.el-glow {
		position: absolute;
		left: 50%;
		bottom: 18%;
		width: 36rem;
		height: 15rem;
		transform: translateX(-50%);
		background: radial-gradient(ellipse, rgba(255, 190, 90, 0.36), transparent 70%);
	}

	.el-sky {
		position: relative;
		flex: none;
		height: 7.2rem;
		z-index: 2;
		pointer-events: none;
	}

	.el-string {
		position: absolute;
		left: 1.2rem;
		right: 1.2rem;
		top: 0.3rem;
		height: 1.5rem;
		border-bottom: 2px solid rgba(255, 240, 210, 0.55);
		border-radius: 0 0 50% 50% / 0 0 100% 100%;
	}

	.el-lanterns {
		position: absolute;
		left: 1.5rem;
		right: 1.5rem;
		top: 0.3rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
	}

	.el-lantern {
		position: relative;
		width: 1.5rem;
		height: 2.3rem;
		margin-top: 0.12rem;
	}

	.el-lantern:nth-child(1) {
		transform: translateY(0.3rem);
	}

	.el-lantern:nth-child(2) {
		transform: translateY(0.78rem);
	}

	.el-lantern:nth-child(3) {
		transform: translateY(1.05rem);
	}

	.el-lantern:nth-child(4) {
		transform: translateY(0.78rem);
	}

	.el-lantern:nth-child(5) {
		transform: translateY(0.3rem);
	}

	.el-lantern::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.55rem;
		width: 2px;
		height: 0.55rem;
		background: rgba(255, 240, 210, 0.6);
	}

	.el-lantern-body {
		display: block;
		width: 1.4rem;
		height: 1.8rem;
		margin: 0.2rem auto 0;
		border-radius: 46% 46% 44% 44%;
		background: radial-gradient(circle at 42% 36%, #fff4bf, #ffb43c 52%, #e07a1f 100%);
		border: 2px solid #a85a14;
		box-shadow:
			0 0 0.85rem rgba(255, 176, 60, 0.8),
			0 0 2rem rgba(255, 150, 40, 0.5);
		animation: el-sway 3.6s ease-in-out infinite alternate;
		animation-delay: calc(var(--i, 0) * -0.6s);
	}

	.el-lantern-body::before,
	.el-lantern-body::after {
		content: '';
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		width: 0.85rem;
		height: 0.2rem;
		border-radius: 0.1rem;
		background: #8a4a12;
	}

	.el-lantern-body::before {
		top: -0.12rem;
	}

	.el-lantern-body::after {
		bottom: -0.12rem;
	}

	.el-lanterns.lit .el-lantern-body {
		animation: el-flicker 460ms ease-in-out 3;
		filter: brightness(1.38) saturate(1.15);
	}

	.el-bunting {
		position: absolute;
		left: 0.55rem;
		right: 0.55rem;
		top: 5.25rem;
		display: flex;
		justify-content: space-between;
	}

	.el-bunting i {
		width: 0.58rem;
		height: 0.5rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #ffc857;
	}

	.el-bunting i:nth-child(3n + 2) {
		background: #e8789a;
	}

	.el-bunting i:nth-child(3n + 3) {
		background: #5fd0c8;
	}

	.el-fireflies {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 3;
	}

	.el-firefly {
		position: absolute;
		left: var(--l);
		top: var(--t);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: radial-gradient(circle, #fffbe0, #ffe066 55%, rgba(255, 224, 102, 0));
		box-shadow: 0 0 0.6rem 0.2rem rgba(255, 224, 102, 0.65);
		opacity: 0.85;
		animation: el-float var(--dur, 3600ms) ease-in-out infinite alternate;
		animation-delay: var(--d, 0ms);
	}

	.el-fireflies.gather .el-firefly {
		animation: el-gather 900ms ease-out forwards;
	}

	.el-stall {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.35rem;
		min-height: 13.5rem;
		padding: 2.3rem 0 1.1rem;
	}

	.el-stall::after {
		content: '';
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: 0;
		height: 1.1rem;
		background:
			repeating-linear-gradient(
				90deg,
				#a86f45 0 3.3rem,
				#915c36 3.3rem 3.42rem,
				#9c653c 3.42rem 6.6rem,
				#915c36 6.6rem 6.72rem
			),
			linear-gradient(#a86f45, #84512f);
		border-top: 3px solid #6a3f22;
		border-bottom: 2px solid #5a341b;
		box-shadow: inset 0 0.16rem 0 rgba(255, 214, 140, 0.25);
		z-index: 0;
	}

	.el-awning {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		top: 0.05rem;
		height: 1.62rem;
		border-radius: 0.35rem 0.35rem 0.2rem 0.2rem;
		background:
			linear-gradient(rgba(255, 190, 90, 0.2), rgba(255, 190, 90, 0.2)),
			repeating-linear-gradient(90deg, #6d4aa0 0 2.1rem, #ffe8c2 2.1rem 4.2rem);
		box-shadow: 0 0.3rem 0.6rem rgba(30, 15, 60, 0.4);
		z-index: 3;
	}

	.el-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.6rem;
		background:
			radial-gradient(circle at 1.05rem 0, #6d4aa0 0 0.58rem, transparent 0.6rem) 0 0 / 4.2rem
				0.6rem repeat-x,
			radial-gradient(circle at 3.15rem 0, #ffe8c2 0 0.58rem, transparent 0.6rem) 0 0 / 4.2rem
				0.6rem repeat-x;
	}

	.el-bunny {
		position: relative;
		flex: none;
		width: 5.3rem;
		height: 7.4rem;
		transform-origin: bottom center;
		z-index: 1;
		margin-bottom: -0.35rem;
	}

	.el-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 5.3rem;
		z-index: 1;
	}

	.el-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.el-sweater {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 3.35rem;
		height: 2.4rem;
		border-radius: 0.9rem 0.9rem 1.2rem 1.2rem;
		background: repeating-linear-gradient(90deg, #5a4a9e 0 0.34rem, #6c5ab4 0.34rem 0.68rem);
		border: 2.5px solid #3b326e;
		box-shadow: 0 0.15rem 0 rgba(20, 10, 45, 0.35);
		z-index: 2;
	}

	.el-sweater i {
		position: absolute;
		left: 50%;
		bottom: 0.32rem;
		transform: translateX(-50%);
		width: 1.7rem;
		height: 0.34rem;
		border-radius: 999px;
		background: #ffd66e;
		opacity: 0.85;
	}

	.el-scarf {
		position: absolute;
		left: 50%;
		bottom: 2.02rem;
		transform: translateX(-50%);
		width: 3.6rem;
		height: 0.68rem;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #e4574f 0 0.36rem, #fff3dc 0.36rem 0.72rem);
		border: 2px solid #b93a34;
		box-shadow: 0 0.16rem 0 rgba(25, 12, 45, 0.35);
		z-index: 3;
	}

	.el-scarf b {
		position: absolute;
		left: 2.3rem;
		top: 0.45rem;
		width: 0.66rem;
		height: 1.5rem;
		border-radius: 0.25rem 0.25rem 0.4rem 0.4rem;
		background: repeating-linear-gradient(180deg, #e4574f 0 0.32rem, #fff3dc 0.32rem 0.64rem);
		border: 2px solid #b93a34;
		transform: rotate(7deg);
		transform-origin: top center;
	}

	.el-stand {
		flex: none;
		width: 9.6rem;
		min-height: 9.8rem;
		display: grid;
		place-items: center;
		z-index: 1;
	}

	.el-dish-wrap,
	.el-price-wrap {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 9.8rem;
	}

	.el-coin-glow,
	.el-price-glow {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 7.6rem;
		height: 7.6rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 208, 104, 0.55), transparent 68%);
		animation: el-halo 2.8s ease-in-out infinite;
		z-index: 0;
	}

	.el-big-coin {
		display: block;
		width: 5.8rem;
		height: 5.8rem;
		margin-bottom: 0.5rem;
		transform: rotate(-7deg);
		animation: el-coin-lean 2.8s ease-in-out infinite;
		filter: drop-shadow(0 0 0.55rem rgba(255, 196, 84, 0.85));
		z-index: 2;
	}

	.el-coin-shadow {
		position: absolute;
		bottom: 1.6rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.7rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(20, 10, 45, 0.4);
		z-index: 0;
	}

	.el-dish {
		position: absolute;
		bottom: 1.1rem;
		left: 50%;
		transform: translateX(-50%);
		width: 8.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 35%, #ffe2a0, #e8a545 62%, #b9772a);
		border: 2.5px solid #a3671f;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 245, 210, 0.4),
			0 0.28rem 0 #7a4d1c,
			0 0 1rem rgba(255, 180, 70, 0.45);
		z-index: 1;
	}

	.el-price-post {
		position: absolute;
		bottom: 1.05rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.1rem;
		height: 2.2rem;
		background: linear-gradient(90deg, #c98a4b, #a96f35);
		border: 2px solid #7a4d22;
		border-radius: 0.25rem;
		z-index: 0;
	}

	.el-price-tag {
		position: relative;
		display: grid;
		place-items: center;
		gap: 0.05rem;
		width: 6.6rem;
		height: 7rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1rem;
		background: linear-gradient(#ffd898, #e3a456);
		border: 3px solid #8a5a2e;
		box-shadow:
			inset 0 0 0 0.28rem #fff3dc,
			0 0 1.1rem rgba(255, 196, 84, 0.65),
			0 0.3rem 0 #7a4d22;
		z-index: 2;
	}

	.el-price-hole {
		position: absolute;
		top: 0.44rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #7a4d22;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.35);
		z-index: 2;
	}

	.el-price-word {
		margin-top: 0.55rem;
		font-size: 0.54rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: #8f5a1e;
		line-height: 1;
	}

	.el-price-num {
		font-size: 3.1rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.el-price-wrap.good .el-price-tag {
		box-shadow:
			inset 0 0 0 0.28rem #f6fde9,
			0 0 0 0.22rem rgba(255, 214, 110, 0.85),
			0 0 1.2rem rgba(255, 210, 100, 0.85);
	}

	.el-crates {
		flex: none;
		display: flex;
		align-items: flex-end;
		gap: 0.28rem;
		z-index: 1;
	}

	.el-crate {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.02rem;
		width: 4.3rem;
		height: 3.65rem;
		padding: 0.2rem 0.14rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(180deg, #b98052 0 0.5rem, #96623a 0.5rem 0.6rem);
		border: 2.5px solid #6a3f22;
		box-shadow:
			0 0.22rem 0 #54301a,
			0 0 0.9rem rgba(255, 170, 70, 0.25);
	}

	.el-fruit {
		display: block;
		width: 1.82rem;
		height: 1.82rem;
	}

	.el-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.el-register {
		position: relative;
		flex: none;
		width: 3.8rem;
		height: 4.9rem;
		z-index: 1;
		margin-bottom: 0.05rem;
	}

	.el-reg-top {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 1.05rem;
		height: 1.2rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: linear-gradient(#fff3df, #f0d5ad);
		border: 2.5px solid #9b6a3a;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		z-index: 2;
	}

	.el-reg-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 2.15rem;
		height: 1.7rem;
		border-radius: 0.35rem;
		background: linear-gradient(#5c9c8e, #3f7f74);
		border: 2.5px solid #2f6259;
		z-index: 1;
	}

	.el-reg-drawer {
		position: absolute;
		left: 0.02rem;
		right: 0.02rem;
		bottom: 0;
		height: 1.1rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(#6fae9f, #4a8a7d);
		border: 2.5px solid #2f6259;
		box-shadow: 0 0.18rem 0 #234b44;
		z-index: 2;
	}

	.el-card {
		width: 5.4rem;
		height: 5rem;
		background: linear-gradient(#f3c987, #dda45c);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.24rem #fff4df,
			0 0 1rem rgba(255, 190, 80, 0.55),
			0 0.32rem 0 #7a4d22;
	}

	.el-coin-btn {
		background: #fff3d6;
		border: 3px solid #d9932c;
		box-shadow:
			0 0 0.9rem rgba(255, 190, 80, 0.55),
			0 0.26rem 0 #a86c22;
	}

	.el-tray {
		background:
			repeating-linear-gradient(45deg, #c98f52 0 0.42rem, #b67b42 0.42rem 0.84rem), #b67b42;
		border: 3px solid #8a5a2e;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 240, 210, 0.35),
			0 0.3rem 0 #5f3c1e,
			0 0 1.2rem rgba(255, 180, 70, 0.3);
	}

	.el-ribbon {
		top: 5.05rem;
	}

	/* ── C — Checkout counter drag-or-tap (cc-) ────────────────────────────── */
	.cc-stage {
		min-height: 27rem;
		padding: 3.25rem 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.5rem;
		border: 3px solid #d9b27c;
		background: linear-gradient(#fbe7c6 0%, #f6d9ad 46%, #eec48d 78%, #e2b077 100%);
		user-select: none;
		-webkit-user-select: none;
	}

	.cc-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.cc-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.7rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 1.95rem, #fff7ec 1.95rem 3.9rem);
		box-shadow: 0 0.2rem 0.4rem rgba(120, 70, 10, 0.14);
		z-index: 3;
	}

	.cc-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.56rem;
		background:
			radial-gradient(circle at 0.97rem 0, #e4574f 0 0.53rem, transparent 0.55rem) 0 0 / 3.9rem
				0.56rem repeat-x,
			radial-gradient(circle at 2.93rem 0, #fff7ec 0 0.53rem, transparent 0.55rem) 0 0 / 3.9rem
				0.56rem repeat-x;
	}

	.cc-sign {
		position: absolute;
		top: 1.88rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.14rem 0.78rem 0.18rem;
		border-radius: 0.45rem;
		background: linear-gradient(#f6cf8e, #dda45c);
		border: 2px solid #9b6a3a;
		color: #5a3a22;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.16rem 0 #9b6a3a;
		z-index: 4;
	}

	.cc-sign::before,
	.cc-sign::after {
		content: '';
		position: absolute;
		top: -0.45rem;
		width: 2px;
		height: 0.45rem;
		background: #7a542e;
	}

	.cc-sign::before {
		left: 0.75rem;
	}

	.cc-sign::after {
		right: 0.75rem;
	}

	.cc-window {
		position: absolute;
		left: 0.85rem;
		top: 3.4rem;
		width: 8.8rem;
		height: 6.6rem;
		border-radius: 0.75rem;
		background: linear-gradient(#7cc8ff 0%, #c2e9ff 58%, #e9f8d8 100%);
		border: 4px solid #b0763f;
		box-shadow:
			inset 0 0 0 0.22rem #fff4df,
			0 0.3rem 0 #8a5a30;
		overflow: hidden;
		z-index: 1;
	}

	.cc-win-sun {
		position: absolute;
		top: 0.7rem;
		right: 0.95rem;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 36% 32%, #fff1b0, #ffd257 55%, #f5a623 100%);
		box-shadow: 0 0 0 0.26rem rgba(255, 214, 110, 0.4);
		animation: cc-sun-pulse 3s ease-in-out infinite;
	}

	.cc-win-cloud {
		position: absolute;
		left: 0.75rem;
		top: 2.15rem;
		width: 2.9rem;
		height: 1.05rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.95;
		animation: cc-cloud-drift 6.5s ease-in-out infinite alternate;
	}

	.cc-win-cloud::before,
	.cc-win-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.cc-win-cloud::before {
		left: 0.42rem;
		top: -0.46rem;
		width: 1.1rem;
		height: 1.1rem;
	}

	.cc-win-cloud::after {
		right: 0.42rem;
		top: -0.3rem;
		width: 0.86rem;
		height: 0.86rem;
	}

	.cc-win-bar {
		position: absolute;
		background: #b0763f;
		box-shadow: 0 0 0 1px rgba(255, 244, 223, 0.6);
	}

	.cc-win-bar.v {
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.24rem;
		transform: translateX(-50%);
	}

	.cc-win-bar.h {
		left: 0;
		right: 0;
		top: 50%;
		height: 0.24rem;
		transform: translateY(-50%);
	}

	.cc-win-sill {
		position: absolute;
		left: -0.55rem;
		right: -0.55rem;
		bottom: -0.7rem;
		height: 0.55rem;
		border-radius: 0.35rem;
		background: linear-gradient(#e0a765, #b97b41);
		border: 2.5px solid #8a5a30;
		box-shadow: 0 0.16rem 0 rgba(120, 70, 10, 0.25);
	}

	.cc-shelves {
		position: absolute;
		right: 0.7rem;
		top: 3.3rem;
		width: 10.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		z-index: 1;
	}

	.cc-shelf {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: flex-start;
		gap: 0.5rem;
		height: 2.6rem;
		padding: 0 0.45rem 0.08rem;
		border-bottom: 0.36rem solid #a86c38;
		border-radius: 0 0 0.35rem 0.35rem;
		box-shadow:
			0 0.24rem 0 #7d4e26,
			0 0.5rem 0.6rem rgba(120, 70, 10, 0.18);
	}

	.cc-shelf.s1 {
		justify-content: space-around;
	}

	.cc-shelf.s2 {
		justify-content: space-around;
	}

	.cc-jar {
		position: relative;
		display: block;
		width: 1.5rem;
		height: 2.1rem;
		border-radius: 0.45rem 0.45rem 0.6rem 0.6rem;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.6) 0 24%, var(--fill) 24% 100%);
		border: 2px solid #b98a5a;
		box-shadow: inset 0 0.2rem 0 rgba(255, 255, 255, 0.5);
	}

	.cc-jar::before {
		content: '';
		position: absolute;
		top: -0.52rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.35rem;
		height: 0.48rem;
		border-radius: 0.25rem 0.25rem 0.1rem 0.1rem;
		background: var(--lid);
		border: 2px solid rgba(60, 35, 20, 0.3);
	}

	.cc-jar b {
		position: absolute;
		left: 50%;
		top: 56%;
		transform: translate(-50%, -50%);
		width: 0.82rem;
		height: 0.56rem;
		border-radius: 0.15rem;
		background: #fffaf0;
		border: 1px solid #d9b27c;
	}

	.cc-jar.small {
		width: 1.35rem;
		height: 1.85rem;
	}

	.cc-jar.small::before {
		width: 1.15rem;
	}

	.cc-shelf-fruit {
		display: block;
		width: 2rem;
		height: 2rem;
	}

	.cc-shelf-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cc-shop {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.7rem;
		min-height: 12.5rem;
		padding-bottom: 1.15rem;
	}

	.cc-counter {
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: 0;
		height: 1.15rem;
		background:
			repeating-linear-gradient(
				90deg,
				#c98d52 0 3.2rem,
				#b47a42 3.2rem 3.32rem,
				#be8449 3.32rem 6.4rem,
				#b47a42 6.4rem 6.52rem
			),
			linear-gradient(#c98d52, #a56d3b);
		border-top: 3px solid #8a5a30;
		border-bottom: 2px solid #6f4523;
		box-shadow: inset 0 0.2rem 0 rgba(255, 240, 210, 0.35);
		z-index: 0;
	}

	.cc-bunny {
		position: relative;
		flex: none;
		width: 5.1rem;
		height: 6.6rem;
		transform-origin: bottom center;
		z-index: 1;
		margin-bottom: -0.25rem;
	}

	.cc-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 5.1rem;
	}

	.cc-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.cc-bowtie {
		position: absolute;
		left: 50%;
		bottom: 0.55rem;
		transform: translateX(-50%);
		width: 1.9rem;
		height: 0.85rem;
		z-index: 3;
	}

	.cc-bowtie i {
		position: absolute;
		top: 0;
		width: 0.9rem;
		height: 0.85rem;
		background: #5aa9e6;
		border: 2px solid #3b7fb5;
		clip-path: polygon(0 0, 100% 30%, 100% 70%, 0 100%);
	}

	.cc-bowtie i:first-child {
		left: 0;
	}

	.cc-bowtie i:nth-child(2) {
		right: 0;
		transform: scaleX(-1);
	}

	.cc-bowtie b {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		width: 0.46rem;
		height: 0.56rem;
		border-radius: 0.16rem;
		background: #3b7fb5;
		border: 1.5px solid #2c5f8a;
		z-index: 2;
	}

	.cc-mid {
		flex: none;
		width: 9.6rem;
		min-height: 9.8rem;
		display: grid;
		place-items: center;
		z-index: 1;
	}

	.cc-dish-wrap,
	.cc-price-wrap {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 9.8rem;
	}

	.cc-source-coin {
		display: block;
		width: 5.8rem;
		height: 5.8rem;
		margin-bottom: 0.5rem;
		transform: rotate(-6deg);
		animation: cc-coin-lean 2.9s ease-in-out infinite;
		filter: drop-shadow(0 0.3rem 0.25rem rgba(90, 60, 20, 0.3));
		z-index: 2;
		cursor: grab;
		touch-action: none;
		transition:
			opacity 140ms ease,
			transform 140ms ease;
	}

	.cc-source-coin.dimmed {
		opacity: 0.26;
	}

	.cc-source-coin:active {
		cursor: grabbing;
	}

	.cc-dish-wrap.good .cc-source-coin {
		filter: drop-shadow(0 0 0.55rem rgba(95, 174, 98, 0.9));
	}

	.cc-coin-shadow {
		position: absolute;
		bottom: 1.6rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.7rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(90, 60, 20, 0.18);
		z-index: 0;
	}

	.cc-dish {
		position: absolute;
		bottom: 1.1rem;
		left: 50%;
		transform: translateX(-50%);
		width: 8.2rem;
		height: 2.2rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 35%, #ffe9b5, #f0b04a 65%, #d98a2b);
		border: 2.5px solid #b97a2a;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #a86c22;
		z-index: 1;
	}

	.cc-price-post {
		position: absolute;
		bottom: 1.05rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.15rem;
		height: 2.3rem;
		background: linear-gradient(90deg, #c98a4b, #a96f35);
		border: 2px solid #8f5f33;
		border-radius: 0.25rem;
		z-index: 0;
	}

	.cc-price-tag {
		position: relative;
		display: grid;
		place-items: center;
		gap: 0.05rem;
		width: 7rem;
		height: 7.9rem;
		padding: 0.5rem 0.35rem 0.35rem;
		border-radius: 1.1rem;
		background: linear-gradient(#f8d193, #dfa760);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.3rem #fff7e6,
			0 0.32rem 0 #8a5c30;
		z-index: 2;
	}

	.cc-price-hole {
		position: absolute;
		top: 0.5rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.54rem;
		height: 0.54rem;
		border-radius: 50%;
		background: #8f5f33;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.3);
		z-index: 2;
	}

	.cc-price-word {
		margin-top: 0.6rem;
		font-size: 0.6rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		color: #8f5a1e;
		line-height: 1;
	}

	.cc-price-num {
		font-size: 3.6rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.cc-price-wrap.good .cc-price-tag {
		box-shadow:
			inset 0 0 0 0.3rem #eef9ea,
			0 0 0.7rem rgba(95, 174, 98, 0.8);
	}

	.cc-register {
		position: relative;
		flex: none;
		width: 5.5rem;
		height: 6.3rem;
		z-index: 2;
		margin-bottom: 0.05rem;
	}

	.cc-reg-bell {
		position: absolute;
		left: 50%;
		top: 0.02rem;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 1.25rem;
		border-radius: 1rem 1rem 0.24rem 0.24rem;
		background: radial-gradient(circle at 36% 30%, #ffe89a, #f5a623 72%);
		border: 2.5px solid #b97a2a;
		transform-origin: 50% 95%;
		z-index: 4;
	}

	.cc-reg-display {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		top: 1.15rem;
		height: 1.05rem;
		border-radius: 0.4rem 0.4rem 0.2rem 0.2rem;
		background: linear-gradient(#fff3df, #f0d5ad);
		border: 2.5px solid #9b6a3a;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
		z-index: 3;
	}

	.cc-reg-display i {
		width: 0.34rem;
		height: 0.34rem;
		border-radius: 50%;
		background: #e4574f;
	}

	.cc-reg-display i:nth-child(2) {
		background: #f5a623;
	}

	.cc-reg-display i:nth-child(3) {
		background: #5da85f;
	}

	.cc-reg-body {
		position: absolute;
		left: 0.05rem;
		right: 0.05rem;
		top: 2.2rem;
		height: 2.55rem;
		border-radius: 0.55rem 0.55rem 0.35rem 0.35rem;
		background: linear-gradient(#5fa89a, #3f7f74);
		border: 2.5px solid #2f6259;
		z-index: 2;
	}

	.cc-reg-keys {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		bottom: 0.36rem;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.2rem;
	}

	.cc-reg-keys i {
		height: 0.42rem;
		border-radius: 0.15rem;
		background: linear-gradient(#fff7e6, #f0d7ab);
		border: 1.5px solid #9b6a3a;
	}

	.cc-reg-drawer {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.2rem;
		border-radius: 0.35rem 0.35rem 0.55rem 0.55rem;
		background: linear-gradient(#79b8a9, #4f9083);
		border: 2.5px solid #2f6259;
		box-shadow: 0 0.2rem 0 #234b44;
		display: grid;
		place-items: center;
		z-index: 3;
		transition: transform 220ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
	}

	.cc-reg-drawer::before {
		content: '';
		width: 1.3rem;
		height: 0.26rem;
		border-radius: 999px;
		background: #2f6259;
		opacity: 0.65;
	}

	.cc-register.open .cc-reg-drawer {
		transform: translateY(0.46rem);
		box-shadow:
			0 0.3rem 0 #234b44,
			0 0.6rem 0.8rem rgba(40, 25, 10, 0.25);
	}

	.cc-drawer-check {
		position: absolute;
		left: 50%;
		top: -0.86rem;
		transform: translateX(-50%) scale(0);
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		border: 2.5px solid #fffdf7;
		display: grid;
		place-items: center;
		font-size: 1rem;
		font-weight: 900;
		line-height: 1;
		box-shadow: 0 0.2rem 0.4rem rgba(120, 70, 10, 0.35);
		transition: transform 200ms cubic-bezier(0.2, 0.9, 0.3, 1.25);
		z-index: 5;
	}

	.cc-register.open .cc-drawer-check {
		transform: translateX(-50%) scale(1);
	}

	.cc-slot {
		position: absolute;
		top: 0.45rem;
		right: -0.55rem;
		width: 1.5rem;
		height: 1.85rem;
		border-radius: 0.42rem;
		background: linear-gradient(#ffe3a8, #eab254);
		border: 2.5px solid #a86c22;
		box-shadow: 0 0.18rem 0 #8a5a1c;
		display: grid;
		place-items: center;
		z-index: 5;
		transition:
			transform 160ms ease,
			box-shadow 160ms ease,
			background-color 160ms ease;
	}

	.cc-slot i {
		width: 0.3rem;
		height: 0.9rem;
		border-radius: 999px;
		background: #4a2c2a;
		box-shadow: inset 0 0.08rem 0 rgba(0, 0, 0, 0.5);
	}

	.cc-slot.deco {
		opacity: 0.92;
	}

	.cc-register.hot .cc-slot {
		background: #ffd257;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.24rem rgba(245, 166, 35, 0.55),
			0 0 1rem rgba(255, 200, 80, 0.85);
		animation: cc-slot-pulse 620ms ease-in-out infinite;
	}

	.cc-card.hot {
		background: #ffdf9c;
		border-color: #f5a623;
		box-shadow:
			0 0 0 0.26rem rgba(245, 166, 35, 0.55),
			0 0 1.1rem rgba(255, 196, 84, 0.85),
			0 0.32rem 0 #b97a2a;
		transform: translateY(-0.22rem) scale(1.05);
	}

	.cc-coin-btn {
		touch-action: none;
	}

	.cc-coin-btn.dragging {
		opacity: 0.26;
	}

	.cc-tray-cap {
		position: absolute;
		top: -0.62rem;
		left: 0.85rem;
		padding: 0.05rem 0.45rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #c98a2c;
		color: #8f5a1e;
		font-size: 0.58rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		line-height: 1.3;
	}

	.cc-ribbon {
		top: 3.7rem;
	}

	.cc-check {
		top: -0.55rem;
		right: -0.5rem;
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

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.sm-stage[data-phase='done'],
	.el-stage[data-phase='done'],
	.cc-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
	}

	.el-stage[data-phase='done'] {
		color: inherit;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.9rem;
	}

	.mc-win-art {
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

	.mc-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.mc-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.mc-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.mc-win-stars span:nth-child(2) {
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

	/* ── Shared fruit tray ─────────────────────────────────────────────────── */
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
		min-width: 12rem;
		text-align: center;
		line-height: 1.2;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes mc-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-0.45rem) scale(1.04);
		}
		65% {
			transform: translateY(0.06rem);
		}
	}

	@keyframes mc-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.3rem) rotate(-3deg);
		}
		45% {
			transform: translateX(0.28rem) rotate(3deg);
		}
		70% {
			transform: translateX(-0.16rem) rotate(-1.5deg);
		}
	}

	@keyframes mc-spark-fly {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx), var(--dy)) scale(1.15) rotate(var(--rot));
			opacity: 0;
		}
	}

	@keyframes mc-pop {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		65% {
			transform: scale(1.15);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	@keyframes mc-ribbon-pop {
		0% {
			transform: translateX(-50%) translateY(0.5rem) scale(0.5);
			opacity: 0;
		}
		60% {
			transform: translateX(-50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes mc-bunny-hop {
		0%,
		100% {
			transform: translateY(0);
		}
		30% {
			transform: translateY(-0.65rem) rotate(-3deg);
		}
		60% {
			transform: translateY(0) rotate(2deg);
		}
		78% {
			transform: translateY(-0.22rem);
		}
	}

	@keyframes mc-bunny-oops {
		0%,
		100% {
			transform: rotate(0);
		}
		25% {
			transform: rotate(-7deg);
		}
		55% {
			transform: rotate(6deg);
		}
		80% {
			transform: rotate(-3deg);
		}
	}

	@keyframes mc-bell-ring {
		0%,
		100% {
			transform: translateX(-50%) rotate(0);
		}
		15% {
			transform: translateX(-50%) rotate(18deg);
		}
		35% {
			transform: translateX(-50%) rotate(-16deg);
		}
		55% {
			transform: translateX(-50%) rotate(12deg);
		}
		75% {
			transform: translateX(-50%) rotate(-8deg);
		}
	}

	@keyframes mc-ding-pop {
		0% {
			transform: translateX(-50%) translateY(0.4rem) scale(0.5);
			opacity: 0;
		}
		55% {
			transform: translateX(-50%) translateY(-0.15rem) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translateX(-50%) translateY(0) scale(1);
			opacity: 1;
		}
	}

	@keyframes sm-sun-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow:
				0 0 0 0.32rem rgba(255, 214, 110, 0.36),
				0 0 1.1rem rgba(255, 214, 110, 0.65);
		}
		50% {
			transform: scale(1.06);
			box-shadow:
				0 0 0 0.5rem rgba(255, 214, 110, 0.22),
				0 0 1.4rem rgba(255, 214, 110, 0.75);
		}
	}

	@keyframes sm-rays-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@keyframes sm-cloud-drift {
		from {
			transform: translateX(-0.55rem);
		}
		to {
			transform: translateX(0.75rem);
		}
	}

	@keyframes sm-coin-lean {
		0%,
		100% {
			transform: rotate(-7deg) translateY(0);
		}
		50% {
			transform: rotate(-3deg) translateY(-0.14rem);
		}
	}

	@keyframes el-twinkle {
		0%,
		100% {
			opacity: 0.35;
			transform: scale(0.8);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}

	@keyframes el-moon-glow {
		0%,
		100% {
			filter: drop-shadow(0 0 0.45rem rgba(255, 233, 168, 0.5));
		}
		50% {
			filter: drop-shadow(0 0 0.85rem rgba(255, 233, 168, 0.8));
		}
	}

	@keyframes el-sway {
		from {
			transform: rotate(-3.5deg);
		}
		to {
			transform: rotate(3.5deg);
		}
	}

	@keyframes el-flicker {
		0%,
		100% {
			transform: scale(1) rotate(0);
			filter: brightness(1.38) saturate(1.15);
		}
		30% {
			transform: scale(1.14) rotate(-4deg);
			filter: brightness(1.65) saturate(1.25);
		}
		60% {
			transform: scale(1.05) rotate(3deg);
		}
	}

	@keyframes el-float {
		from {
			transform: translate(0, 0);
			opacity: 0.45;
		}
		to {
			transform: translate(0.55rem, -0.7rem);
			opacity: 0.95;
		}
	}

	@keyframes el-gather {
		0% {
			transform: translate(0, 0);
			opacity: 0.9;
		}
		100% {
			transform: translate(var(--tx), var(--ty)) scale(1.25);
			opacity: 1;
		}
	}

	@keyframes el-halo {
		0%,
		100% {
			opacity: 0.75;
			transform: translate(-50%, -50%) scale(1);
		}
		50% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1.1);
		}
	}

	@keyframes el-coin-lean {
		0%,
		100% {
			transform: rotate(-7deg) translateY(0);
		}
		50% {
			transform: rotate(-3deg) translateY(-0.14rem);
		}
	}

	@keyframes cc-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes cc-cloud-drift {
		from {
			transform: translateX(-0.4rem);
		}
		to {
			transform: translateX(0.5rem);
		}
	}

	@keyframes cc-coin-lean {
		0%,
		100% {
			transform: rotate(-6deg) translateY(0);
		}
		50% {
			transform: rotate(-2deg) translateY(-0.14rem);
		}
	}

	@keyframes cc-slot-pulse {
		0%,
		100% {
			box-shadow:
				0 0 0 0.2rem rgba(245, 166, 35, 0.55),
				0 0 0.7rem rgba(255, 200, 80, 0.7);
		}
		50% {
			box-shadow:
				0 0 0 0.36rem rgba(245, 166, 35, 0.3),
				0 0 1.2rem rgba(255, 200, 80, 0.95);
		}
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
			padding: 0.85rem 0.7rem 0.75rem;
		}
		.proto-title {
			font-size: 1.5rem;
		}
		.proto-sub {
			font-size: 0.8rem;
		}
		.mc-prompt {
			font-size: 0.95rem;
			padding: 0.2rem 0.8rem;
		}
		.mc-helper {
			font-size: 0.78rem;
			padding: 0.24rem 0.6rem;
		}
		.proto-switcher {
			font-size: 0.72rem;
			gap: 0.35rem;
			padding: 0.28rem 0.35rem;
			max-width: calc(100vw - 0.6rem);
		}
		.proto-switcher-label {
			min-width: 0;
			overflow: hidden;
			text-overflow: ellipsis;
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

		/* A mobile */
		.sm-stage {
			min-height: 24.2rem;
			padding: 2.82rem 0.35rem 0.6rem;
		}
		.sm-awning {
			height: 1.65rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.7rem, #fff7ec 1.7rem 3.4rem);
		}
		.sm-awning::after {
			height: 0.55rem;
			background:
				radial-gradient(circle at 0.85rem 0, #e4574f 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x,
				radial-gradient(circle at 2.55rem 0, #fff7ec 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x;
		}
		.sm-bunting {
			top: 2.25rem;
			left: 0.3rem;
			right: 0.3rem;
		}
		.sm-bunting i {
			width: 0.5rem;
			height: 0.42rem;
		}
		.sm-sign {
			top: 0.95rem;
			font-size: 0.5rem;
			padding: 0.08rem 0.45rem 0.12rem;
		}
		.sm-sun {
			top: 2.55rem;
			right: 0.95rem;
			width: 1.75rem;
			height: 1.75rem;
		}
		.sm-rays {
			inset: -0.6rem;
		}
		.sm-cloud.c1 {
			left: 0.7rem;
			top: 2.85rem;
			width: 2.3rem;
			height: 0.92rem;
		}
		.sm-cloud.c2 {
			right: 3.1rem;
			top: 4.05rem;
			width: 1.8rem;
			height: 0.76rem;
		}
		.sm-hill {
			bottom: 3.6rem;
		}
		.sm-hill.h1 {
			width: 12rem;
			height: 4rem;
		}
		.sm-hill.h2 {
			width: 13rem;
			height: 4.6rem;
		}
		.sm-hill.h3 {
			height: 2.6rem;
		}
		.sm-stall {
			gap: 0.12rem;
			min-height: 9.9rem;
			padding-bottom: 0.95rem;
		}
		.sm-stall::after {
			left: -0.4rem;
			right: -0.4rem;
			height: 0.95rem;
		}
		.sm-bunny {
			width: 3.3rem;
			height: 4.7rem;
		}
		.sm-bunny-art {
			height: 3.4rem;
		}
		.sm-apron {
			width: 2rem;
			height: 1.5rem;
			border-width: 2px;
		}
		.sm-apron i {
			width: 0.85rem;
			height: 0.45rem;
			bottom: 0.2rem;
			border-width: 1px;
		}
		.sm-apron::before {
			width: 2.25rem;
			height: 0.3rem;
			top: -0.16rem;
			border-width: 1px;
		}
		.sm-bow {
			bottom: 1.42rem;
			width: 1.05rem;
			height: 0.45rem;
		}
		.sm-bow i {
			width: 0.5rem;
			height: 0.42rem;
			border-width: 1px;
		}
		.sm-bow b {
			width: 0.3rem;
			height: 0.3rem;
			top: 0.08rem;
			border-width: 1px;
		}
		.sm-stand {
			width: 6.5rem;
			min-height: 7.5rem;
		}
		.sm-dish-wrap,
		.sm-price-wrap {
			height: 7.6rem;
		}
		.sm-big-coin {
			width: 4.3rem;
			height: 4.3rem;
			margin-bottom: 0.7rem;
		}
		.sm-coin-shadow {
			bottom: 1.85rem;
			width: 2.8rem;
			height: 0.6rem;
		}
		.sm-dish {
			bottom: 1.5rem;
			width: 6.1rem;
			height: 1.75rem;
		}
		.sm-price-post {
			height: 1.7rem;
			width: 0.85rem;
			bottom: 1.15rem;
		}
		.sm-price-tag {
			width: 5rem;
			height: 5.5rem;
			border-radius: 0.8rem;
			box-shadow:
				inset 0 0 0 0.2rem #fff7e6,
				0 0.24rem 0 #8f5f33;
		}
		.sm-price-hole {
			top: 0.34rem;
			width: 0.4rem;
			height: 0.4rem;
		}
		.sm-price-word {
			font-size: 0.46rem;
			margin-top: 0.42rem;
		}
		.sm-price-num {
			font-size: 2.35rem;
		}
		.sm-crates {
			gap: 0.12rem;
		}
		.sm-crate {
			width: 2.85rem;
			height: 2.7rem;
			padding: 0.12rem 0.1rem;
			border-width: 2px;
		}
		.sm-fruit {
			width: 1.25rem;
			height: 1.25rem;
		}
		.sm-register {
			width: 2.85rem;
			height: 3.85rem;
		}
		.sm-reg-bell,
		.el-reg-bell {
			width: 1.1rem;
			height: 0.95rem;
			border-width: 2px;
		}
		.sm-reg-top,
		.el-reg-top {
			left: 0.16rem;
			right: 0.16rem;
			top: 0.88rem;
			height: 0.95rem;
			border-width: 2px;
			gap: 0.1rem;
		}
		.sm-reg-top i,
		.el-reg-top i {
			width: 0.26rem;
			height: 0.26rem;
		}
		.sm-reg-body,
		.el-reg-body {
			left: 0.04rem;
			right: 0.04rem;
			top: 1.8rem;
			height: 1.28rem;
			border-width: 2px;
		}
		.sm-reg-drawer,
		.el-reg-drawer {
			height: 0.85rem;
			border-width: 2px;
		}
		.sm-ding,
		.el-ding,
		.cc-ding {
			top: -1.1rem;
			font-size: 0.52rem;
			padding: 0.05rem 0.3rem;
			border-width: 1.5px;
		}
		.sm-card,
		.el-card,
		.cc-card {
			width: 4.9rem;
			height: 4.5rem;
			border-radius: 0.85rem;
			box-shadow:
				inset 0 0 0 0.18rem #fff4df,
				0 0.26rem 0 #8a5c30;
		}
		.sm-card-num,
		.el-card-num,
		.cc-card-num {
			font-size: 2.1rem;
		}
		.sm-card-hole,
		.el-card-hole,
		.cc-card-hole {
			top: 0.38rem;
			width: 0.34rem;
			height: 0.34rem;
		}
		.sm-cards,
		.el-cards,
		.cc-cards {
			gap: 0.6rem;
		}
		.sm-tray,
		.el-tray,
		.cc-tray {
			gap: 0.5rem;
			padding: 0.38rem 0.6rem 0.46rem;
		}
		.sm-coin-btn,
		.el-coin-btn,
		.cc-coin-btn {
			width: 3.9rem;
			height: 3.9rem;
			padding: 0.2rem;
		}
		.mc-check {
			width: 1.55rem;
			height: 1.55rem;
			font-size: 0.92rem;
			top: -0.5rem;
			right: -0.5rem;
		}
		.mc-ribbon {
			font-size: 1.05rem;
			padding: 0.16rem 0.75rem 0.2rem;
		}
		.sm-ribbon {
			top: 4.1rem;
		}

		/* B mobile */
		.el-stage {
			min-height: 26.2rem;
			padding: 0.6rem 0.35rem 0.6rem;
		}
		.el-sky {
			height: 6.3rem;
		}
		.el-moon {
			top: 1.9rem;
			right: 1.1rem;
			width: 1.8rem;
			height: 1.8rem;
			box-shadow: inset -0.5rem 0.15rem 0 0 #ffe9a8;
		}
		.el-string {
			left: 0.8rem;
			right: 0.8rem;
			top: 0.2rem;
			height: 1.25rem;
		}
		.el-lanterns {
			left: 1rem;
			right: 1rem;
			top: 0.2rem;
		}
		.el-lantern {
			width: 1.25rem;
			height: 1.95rem;
		}
		.el-lantern::before {
			top: -0.45rem;
			height: 0.45rem;
		}
		.el-lantern-body {
			width: 1.2rem;
			height: 1.5rem;
		}
		.el-lantern:nth-child(1) {
			transform: translateY(0.2rem);
		}
		.el-lantern:nth-child(2) {
			transform: translateY(0.58rem);
		}
		.el-lantern:nth-child(3) {
			transform: translateY(0.8rem);
		}
		.el-lantern:nth-child(4) {
			transform: translateY(0.58rem);
		}
		.el-lantern:nth-child(5) {
			transform: translateY(0.2rem);
		}
		.el-bunting {
			top: 4.45rem;
			left: 0.3rem;
			right: 0.3rem;
		}
		.el-bunting i {
			width: 0.46rem;
			height: 0.4rem;
		}
		.el-hill {
			bottom: 3.6rem;
		}
		.el-hill.h1 {
			width: 13rem;
			height: 4rem;
		}
		.el-hill.h2 {
			width: 14rem;
			height: 4.6rem;
		}
		.el-hill.h3 {
			height: 2.7rem;
		}
		.el-stall {
			gap: 0.12rem;
			min-height: 11.5rem;
			padding: 1.85rem 0 0.95rem;
		}
		.el-stall::after {
			left: -0.4rem;
			right: -0.4rem;
			height: 0.95rem;
		}
		.el-awning {
			left: 0;
			right: 0;
			height: 1.3rem;
			background:
				linear-gradient(rgba(255, 190, 90, 0.2), rgba(255, 190, 90, 0.2)),
				repeating-linear-gradient(90deg, #6d4aa0 0 1.7rem, #ffe8c2 1.7rem 3.4rem);
		}
		.el-awning::after {
			height: 0.5rem;
			background:
				radial-gradient(circle at 0.85rem 0, #6d4aa0 0 0.48rem, transparent 0.5rem) 0 0 / 3.4rem
					0.5rem repeat-x,
				radial-gradient(circle at 2.55rem 0, #ffe8c2 0 0.48rem, transparent 0.5rem) 0 0 / 3.4rem
					0.5rem repeat-x;
		}
		.el-bunny {
			width: 3.3rem;
			height: 4.7rem;
		}
		.el-bunny-art {
			height: 3.3rem;
		}
		.el-sweater {
			width: 2.05rem;
			height: 1.5rem;
			border-width: 2px;
			border-radius: 0.55rem 0.55rem 0.75rem 0.75rem;
		}
		.el-sweater i {
			width: 1rem;
			height: 0.22rem;
			bottom: 0.2rem;
		}
		.el-scarf {
			bottom: 1.26rem;
			width: 2.25rem;
			height: 0.46rem;
			border-width: 1.5px;
			background: repeating-linear-gradient(90deg, #e4574f 0 0.22rem, #fff3dc 0.22rem 0.44rem);
		}
		.el-scarf b {
			left: 1.42rem;
			top: 0.28rem;
			width: 0.42rem;
			height: 0.95rem;
			border-width: 1.5px;
			background: repeating-linear-gradient(180deg, #e4574f 0 0.2rem, #fff3dc 0.2rem 0.4rem);
		}
		.el-stand {
			width: 6.5rem;
			min-height: 7.5rem;
		}
		.el-dish-wrap,
		.el-price-wrap {
			height: 7.6rem;
		}
		.el-big-coin {
			width: 4.3rem;
			height: 4.3rem;
			margin-bottom: 0.7rem;
		}
		.el-coin-glow,
		.el-price-glow {
			width: 5.6rem;
			height: 5.6rem;
		}
		.el-coin-shadow {
			bottom: 1.85rem;
			width: 2.8rem;
			height: 0.6rem;
		}
		.el-dish {
			bottom: 1.5rem;
			width: 6.1rem;
			height: 1.75rem;
		}
		.el-price-post {
			height: 1.7rem;
			width: 0.85rem;
			bottom: 1.15rem;
		}
		.el-price-tag {
			width: 5rem;
			height: 5.5rem;
			border-radius: 0.8rem;
			box-shadow:
				inset 0 0 0 0.2rem #fff3dc,
				0 0 0.8rem rgba(255, 196, 84, 0.55),
				0 0.24rem 0 #7a4d22;
		}
		.el-price-hole {
			top: 0.34rem;
			width: 0.4rem;
			height: 0.4rem;
		}
		.el-price-word {
			font-size: 0.46rem;
			margin-top: 0.42rem;
		}
		.el-price-num {
			font-size: 2.35rem;
		}
		.el-crates {
			gap: 0.12rem;
		}
		.el-crate {
			width: 2.85rem;
			height: 2.7rem;
			padding: 0.12rem 0.1rem;
			border-width: 2px;
		}
		.el-fruit {
			width: 1.25rem;
			height: 1.25rem;
		}
		.el-register {
			width: 2.85rem;
			height: 3.85rem;
		}
		.el-ribbon {
			top: 4.55rem;
		}

		/* C mobile */
		.cc-stage {
			min-height: 25.6rem;
			padding: 2.95rem 0.35rem 0.6rem;
		}
		.cc-awning {
			height: 1.65rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.75rem, #fff7ec 1.75rem 3.5rem);
		}
		.cc-awning::after {
			height: 0.55rem;
			background:
				radial-gradient(circle at 0.87rem 0, #e4574f 0 0.52rem, transparent 0.54rem) 0 0 / 3.5rem
					0.55rem repeat-x,
				radial-gradient(circle at 2.63rem 0, #fff7ec 0 0.52rem, transparent 0.54rem) 0 0 / 3.5rem
					0.55rem repeat-x;
		}
		.cc-sign {
			top: 1.82rem;
			font-size: 0.5rem;
			padding: 0.08rem 0.5rem 0.12rem;
		}
		.cc-sign::before,
		.cc-sign::after {
			top: -0.34rem;
			height: 0.34rem;
		}
		.cc-window {
			left: 0.4rem;
			top: 2.95rem;
			width: 5.5rem;
			height: 4.4rem;
			border-width: 3px;
			border-radius: 0.55rem;
		}
		.cc-win-sun {
			top: 0.42rem;
			right: 0.55rem;
			width: 1.25rem;
			height: 1.25rem;
		}
		.cc-win-cloud {
			left: 0.4rem;
			top: 1.5rem;
			width: 2rem;
			height: 0.75rem;
		}
		.cc-win-cloud::before {
			left: 0.3rem;
			top: -0.32rem;
			width: 0.78rem;
			height: 0.78rem;
		}
		.cc-win-cloud::after {
			right: 0.3rem;
			top: -0.22rem;
			width: 0.62rem;
			height: 0.62rem;
		}
		.cc-win-sill {
			bottom: -0.62rem;
			height: 0.44rem;
		}
		.cc-shelves {
			right: 0.35rem;
			top: 2.9rem;
			width: 8.1rem;
			gap: 0.5rem;
		}
		.cc-shelf {
			height: 2.1rem;
			gap: 0.3rem;
			padding: 0 0.25rem 0.05rem;
			border-bottom-width: 0.28rem;
		}
		.cc-jar {
			width: 1.1rem;
			height: 1.58rem;
			border-width: 1.5px;
		}
		.cc-jar::before {
			top: -0.36rem;
			width: 0.96rem;
			height: 0.34rem;
			border-width: 1.5px;
		}
		.cc-jar b {
			width: 0.58rem;
			height: 0.4rem;
		}
		.cc-jar.small {
			width: 0.96rem;
			height: 1.34rem;
		}
		.cc-jar.small::before {
			width: 0.82rem;
		}
		.cc-shelf-fruit {
			width: 1.5rem;
			height: 1.5rem;
		}
		.cc-shop {
			gap: 0.3rem;
			min-height: 10.4rem;
			padding-bottom: 0.95rem;
		}
		.cc-counter {
			left: -0.4rem;
			right: -0.4rem;
			height: 0.95rem;
		}
		.cc-bunny {
			width: 3.2rem;
			height: 4.3rem;
		}
		.cc-bunny-art {
			height: 3.2rem;
		}
		.cc-bowtie {
			bottom: 0.38rem;
			width: 1.25rem;
			height: 0.58rem;
		}
		.cc-bowtie i {
			width: 0.6rem;
			height: 0.58rem;
			border-width: 1.5px;
		}
		.cc-bowtie b {
			width: 0.32rem;
			height: 0.38rem;
			border-width: 1px;
		}
		.cc-mid {
			width: 6.3rem;
			min-height: 7.3rem;
		}
		.cc-dish-wrap,
		.cc-price-wrap {
			height: 7.3rem;
		}
		.cc-source-coin {
			width: 4.2rem;
			height: 4.2rem;
			margin-bottom: 0.62rem;
		}
		.cc-coin-shadow {
			bottom: 1.75rem;
			width: 2.8rem;
			height: 0.6rem;
		}
		.cc-dish {
			bottom: 1.35rem;
			width: 5.8rem;
			height: 1.7rem;
		}
		.cc-price-post {
			height: 1.55rem;
			width: 0.85rem;
			bottom: 1.25rem;
		}
		.cc-price-tag {
			width: 5.3rem;
			height: 6rem;
			border-radius: 0.85rem;
			box-shadow:
				inset 0 0 0 0.22rem #fff7e6,
				0 0.24rem 0 #8a5c30;
		}
		.cc-price-hole {
			top: 0.38rem;
			width: 0.42rem;
			height: 0.42rem;
		}
		.cc-price-word {
			font-size: 0.48rem;
			margin-top: 0.46rem;
		}
		.cc-price-num {
			font-size: 2.7rem;
		}
		.cc-register {
			width: 4.3rem;
			height: 5rem;
		}
		.cc-reg-bell {
			width: 1.25rem;
			height: 1rem;
			border-width: 2px;
		}
		.cc-reg-display {
			left: 0.24rem;
			right: 0.24rem;
			top: 0.9rem;
			height: 0.88rem;
			border-width: 2px;
			gap: 0.16rem;
		}
		.cc-reg-display i {
			width: 0.26rem;
			height: 0.26rem;
		}
		.cc-reg-body {
			top: 1.74rem;
			height: 2.02rem;
			border-width: 2px;
		}
		.cc-reg-keys {
			left: 0.32rem;
			right: 0.32rem;
			bottom: 0.28rem;
			gap: 0.14rem;
		}
		.cc-reg-keys i {
			height: 0.32rem;
			border-width: 1px;
		}
		.cc-reg-drawer {
			height: 0.95rem;
			border-width: 2px;
		}
		.cc-register.open .cc-reg-drawer {
			transform: translateY(0.36rem);
		}
		.cc-drawer-check {
			width: 1.35rem;
			height: 1.35rem;
			font-size: 0.8rem;
			top: -0.7rem;
			border-width: 2px;
		}
		.cc-slot {
			top: 0.34rem;
			right: -0.42rem;
			width: 1.2rem;
			height: 1.5rem;
			border-width: 2px;
		}
		.cc-slot i {
			width: 0.24rem;
			height: 0.7rem;
		}
		.cc-tray-cap {
			top: -0.55rem;
			left: 0.65rem;
			font-size: 0.5rem;
		}
		.cc-ribbon {
			top: 3.1rem;
		}
		.cc-check {
			top: -0.45rem;
			right: -0.45rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mc-pip,
		.mc-helper,
		.mc-opt,
		.mc-ribbon,
		.mc-check,
		.mc-spark,
		.mc-ghost,
		.sm-sun,
		.sm-sun::after,
		.sm-rays,
		.sm-cloud,
		.sm-big-coin,
		.sm-bunny,
		.sm-reg-bell,
		.sm-ding,
		.el-star,
		.el-moon,
		.el-lantern-body,
		.el-firefly,
		.el-big-coin,
		.el-coin-glow,
		.el-price-glow,
		.el-bunny,
		.el-reg-bell,
		.el-ding,
		.cc-win-sun,
		.cc-win-cloud,
		.cc-source-coin,
		.cc-bunny,
		.cc-reg-bell,
		.cc-reg-drawer,
		.cc-drawer-check,
		.cc-slot,
		.cc-register,
		.cc-ding {
			animation: none !important;
			transition: none !important;
		}
		.mc-burst {
			display: none;
		}
	}
</style>
