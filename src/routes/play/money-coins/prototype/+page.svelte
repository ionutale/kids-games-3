<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Money coins redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (both question modes), using the existing CoinArt coins and the shared
	 * realistic fruit.* / bunny face.happy stickers:
	 *   A Bunny's fruit-stand checkout — coin on a honey dish + wooden price cards, or a wooden price
	 *     tag + coins in a wicker tray, with a cash register bell and bunny shopkeeper.
	 *   B Toy vending machine — coin in the glass window + number keypad, or a lit price screen +
	 *     coin paypad; a prize capsule drops into the pickup flap on a right answer.
	 *   C Piggy-bank coin sorter — drag or tap the coin into the matching value jar, or drag the
	 *     matching coin into the wooden piggy bank (or tap it).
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
		equationFor,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/money-coins-prototype.js';
	import type { CoinValue } from '#lib/money-coins.js';
	import Confetti from '#lib/components/Confetti.svelte';
	import CoinArt from '#lib/components/CoinArt.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import BunnyFace from '#lib/components/BunnyFace.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const DRAG_THRESHOLD = 6;
	const MECHANIC_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	const FLAGS = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2];
	const SPARKS = [
		{ x: '-2.2rem', y: '-1.6rem', r: '-25deg', d: 0 },
		{ x: '2rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-2.1rem', y: '1.3rem', r: '15deg', d: 80 },
		{ x: '2.2rem', y: '1.2rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.3rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '2.1rem', r: '-10deg', d: 55 }
	] as const;

	const range = (n: number) => Array.from({ length: n }, (_, i) => i);
	const asCoin = (raw: string | null | undefined): CoinValue | null =>
		raw === '1' || raw === '5' || raw === '10' ? (Number(raw) as CoinValue) : null;

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/money-coins', { locale }));

	// ── Shared round state (all three mechanics share the four demo boards) ──
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<CoinValue | null>(null);
	let right = $state<CoinValue | null>(null);
	let misses = $state(0);
	let dispensed = $state(false);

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
		option: CoinValue | null;
		x: number;
		y: number;
		hotJar: CoinValue | null;
		hotPiggy: boolean;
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
		dispensed = false;
	}

	function attempt(value: CoinValue): void {
		if (!alive || done || feedback !== null) return;
		if (value === current.answer) {
			wrong = null;
			right = value;
			feedback = 'correct';
			dispensed = iteration === 'B';
			timers.later(ADVANCE_MS, () => {
				pips = pips.map((filled, index) => (index === board ? true : filled));
				feedback = null;
				right = null;
				wrong = null;
				dispensed = false;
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
			dispensed = false;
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

	function dragTargetAt(x: number, y: number): { hotJar: CoinValue | null; hotPiggy: boolean } {
		const el = typeof document === 'undefined' ? null : document.elementFromPoint(x, y);
		if (!el) return { hotJar: null, hotPiggy: false };
		if (current.mode === 'coin-to-value') {
			const jar = el.closest<HTMLElement>('.pb-jar[data-value]');
			return { hotJar: asCoin(jar?.getAttribute('data-value')), hotPiggy: false };
		}
		return { hotJar: null, hotPiggy: !!el.closest('[data-piggy]') };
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
				hotJar: target.hotJar,
				hotPiggy: target.hotPiggy
			};
			return;
		}
		if (!drag) return;
		if (event.pointerId !== pendingDrag?.pointerId && pendingDrag) return;
		const target = dragTargetAt(event.clientX, event.clientY);
		drag = {
			...drag,
			x: event.clientX,
			y: event.clientY,
			hotJar: target.hotJar,
			hotPiggy: target.hotPiggy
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
		timers.later(120, () => {
			dragJustEnded = false;
		});
		if (iteration !== 'C' || done || feedback !== null) return;
		if (current.mode === 'coin-to-value') {
			if (target.hotJar !== null) attempt(target.hotJar);
		} else if (target.hotPiggy && activeDrag.option !== null) {
			attempt(activeDrag.option);
		}
	}

	function onDragCancel(event: PointerEvent): void {
		if (pendingDrag && event.pointerId !== pendingDrag.pointerId && !drag) return;
		cancelDrag();
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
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
		const index = MECHANIC_ORDER.indexOf(iteration);
		const next = MECHANIC_ORDER[(index + delta + MECHANIC_ORDER.length) % MECHANIC_ORDER.length];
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
		const answer = current.answer;
		if (feedback === 'correct') {
			if (iteration === 'A') return `Yes! The ${answer} coin matches the ${answer} price.`;
			if (iteration === 'B') return `Ding! ${answer} = ${answer}. A prize is on its way!`;
			return `Plink! ${answer} = ${answer}. The coin went to the right place.`;
		}
		if (feedback === 'wrong') {
			if (iteration === 'A') return 'Oops! Look at the number on the coin. Try again!';
			if (iteration === 'B') return 'Buzz! That is not the match. Try again!';
			return 'Clink! That one does not match. Try again!';
		}
		if (iteration === 'A') {
			return current.mode === 'coin-to-value'
				? 'Tap the price card that shows how much the coin is worth.'
				: 'Tap the coin in the wicker tray that matches the price tag.';
		}
		if (iteration === 'B') {
			return current.mode === 'coin-to-value'
				? 'Look at the coin in the window. Press the value key that matches it.'
				: 'Look at the number on the screen. Pick the coin that matches it.';
		}
		return current.mode === 'coin-to-value'
			? 'Drag the coin into the jar that matches its value — or just tap the jar.'
			: 'Drag the matching coin into the piggy bank — or just tap the coin.';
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

{#snippet donePanel(cfg: PrototypeMechanic)}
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
	<title>Lumi — Money coins redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Money coins — mechanics</h1>
		<p>
			Learning goal: <strong>{m.money_desc()}</strong> Existing game: kind <code>choice</code> with
			coin/value choices, prompts <code>money_prompt_value</code> (
			<strong class="proto-prompt" data-prompt="value">“{m.money_prompt_value()}”</strong>) and
			<code>money_prompt_coin</code> (
			<strong class="proto-prompt" data-prompt="coin">“{m.money_prompt_coin()}”</strong>) and hint
			<code>money_hint</code> (
			<strong class="proto-hint">“{m.money_hint()}”</strong>). Four demo boards mirror the level
			ladder (levels 1, 4, 7, 10) and cover both modes: {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}Board {b.id}
				Level {b.level} / {b.mode} / {b.mode === 'coin-to-value' ? 'coin' : 'price'}
				{b.answer} → answer
				{b.answer} / options {b.options.join(', ')}{/each}. In every mechanic the child sees either
			the localized <code>money_prompt_value</code> “{m.money_prompt_value()}” (coin → value) or
			<code>money_prompt_coin</code> “{m.money_prompt_coin()}” (value → coin):
			<strong>A Bunny's fruit-stand checkout</strong>
			— a sunny market stall with sky, pulsing sun, two clouds, hills, a red/cream scalloped awning, bunting,
			a hanging sign, wooden produce crates of shared fruit, a wooden counter, a cash register and the
			bunny shopkeeper in apron and bow: a big coin sits on a honey dish and the child taps the wooden
			price card with its value, or a wooden price tag shows the target numeral and the child picks the
			coin in the wicker tray; a right answer rings the register bell.
			<strong>B Toy vending machine</strong>
			— a cheerful toy vending machine with marquee bulbs, glass display window, keypad, coin slot and
			pickup flap: the window shows the coin and the child presses the value key, or a lit screen shows
			the target numeral and the child picks the coin in the paypad; a right answer blinks the lights
			and drops a fruit prize capsule into the pickup flap with a ribbon <code>5 = 5</code>.
			<strong>C Piggy-bank coin sorter</strong>
			— a sunny playroom with the bunny beside a shelf of labelled jars and a wooden piggy bank plus a
			coin tray: drag the coin into the matching jar (or just tap the jar), or drag the matching coin
			into the piggy bank slot (or just tap the coin); a wrong drop or tap wobbles coral. Every right
			answer gives localized <code>correctTap</code> “Yes!”, 6 sparks, a green helper, a 1040 ms
			honey-pip hold and then the pip fills and advances; every wrong answer gives localized
			<code>tryAgain</code> “Try again!” with a coral wobble and a 900 ms lock on the options (no
			fail state, misses counted). The 4th board win shows three stars, realistic apple + watermelon
			art in a dashed wooden frame, Confetti and Play again. Shared art only: existing
			<code>CoinArt</code>
			coins (1, 5, 10), the 10 approved shared realistic <code>fruit.*</code> stickers and the
			shared realistic bunny <code>face.happy</code> in A and C — no new art keys, stickers or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Money coins round 1 mechanics">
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
					class="mc-stage fs-stage"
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
						<div class="fs-scene" aria-hidden="true">
							<span class="fs-awning"></span>
							<span class="fs-bunting">
								{#each FLAGS as flag, i (i)}<i style={`--f:${flag}`}></i>{/each}
							</span>
							<span class="fs-sun"></span>
							<span class="fs-cloud c1"></span>
							<span class="fs-cloud c2"></span>
							<span class="fs-hill h1"></span>
							<span class="fs-hill h2"></span>
							<span class="fs-sign">Fruit stand</span>
						</div>
						<div class="fs-stall">
							<div class="fs-bunny" class:hop={correct} class:oops={wrongActive} aria-hidden="true">
								<span class="fs-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
								<span class="fs-apron"><i></i></span>
								<span class="fs-bow"><i></i><i></i><b></b></span>
							</div>
							<div class="fs-stand">
								{#if current.mode === 'coin-to-value'}
									<div class="fs-dish-wrap" class:good={correct}>
										<span class="fs-coin-shadow" aria-hidden="true"></span>
										<span class="fs-big-coin" data-stage-coin={current.answer}>
											<CoinArt value={current.answer} i={board} />
										</span>
										<span class="fs-dish" aria-hidden="true"></span>
										{#if correct}
											<span class="fs-check" aria-hidden="true">✓</span>
											{@render sparks('fs-burst')}
										{/if}
									</div>
								{:else}
									<div class="fs-price-wrap" class:good={correct}>
										<span class="fs-price-post" aria-hidden="true"></span>
										<span class="fs-price-tag" data-stage-value={current.answer}>
											<span class="fs-price-hole" aria-hidden="true"></span>
											<span class="fs-price-word">PRICE</span>
											<b class="fs-price-num">{current.answer}</b>
										</span>
										{#if correct}
											<span class="fs-check" aria-hidden="true">✓</span>
											{@render sparks('fs-burst')}
										{/if}
									</div>
								{/if}
							</div>
							<div class="fs-crates" aria-hidden="true">
								<span class="fs-crate">
									{#each [0, 1] as i (i)}
										<span class="fs-fruit"><FruitArt fruit={current.fruit} {i} /></span>
									{/each}
								</span>
								<span class="fs-crate">
									{#each [0, 1] as i (i)}
										<span class="fs-fruit"><FruitArt fruit={current.fruitPair} {i} /></span>
									{/each}
								</span>
							</div>
							<span class="fs-register" class:ring={correct} aria-hidden="true">
								<span class="fs-reg-bell"></span>
								<span class="fs-reg-top"><i></i><i></i><i></i></span>
								<span class="fs-reg-body"></span>
								<span class="fs-reg-drawer"></span>
								{#if correct}<span class="fs-ding">DING!</span>{/if}
							</span>
						</div>

						{#if current.mode === 'coin-to-value'}
							<div class="fs-cards" role="group" aria-label={promptText}>
								{#each current.options as option (option)}
									<button
										type="button"
										class="mc-opt fs-card mc-value"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-value={option}
										disabled={feedback !== null}
										aria-label={String(option)}
										onclick={() => attempt(option)}
									>
										<span class="fs-card-hole" aria-hidden="true"></span>
										<span class="fs-card-num">{option}</span>
									</button>
								{/each}
							</div>
						{:else}
							<div class="fs-tray" role="group" aria-label={promptText}>
								{#each current.options as option, index (option)}
									<button
										type="button"
										class="mc-opt fs-coin-btn mc-coin"
										class:good={correct && right === option}
										class:wrong={wrongActive && wrong === option}
										data-option={option}
										data-coin={option}
										disabled={feedback !== null}
										aria-label={`Coin ${option}`}
										onclick={() => attempt(option)}
									>
										<span class="fs-coin-art"><CoinArt value={option} i={index} /></span>
									</button>
								{/each}
							</div>
						{/if}
					{/if}
				</div>
			{:else if iteration === 'B'}
				<div
					class="mc-stage vm-stage"
					data-mechanic="B"
					data-mode={current.mode}
					data-answer={current.answer}
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-feedback={feedback ?? ''}
					data-dispensed={dispensed ? 'true' : 'false'}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="vm-scene" aria-hidden="true">
							<span class="vm-glow"></span>
							<span class="vm-star s1">✦</span>
							<span class="vm-star s2">✦</span>
							<span class="vm-star s3">✦</span>
							<span class="vm-floor"></span>
						</div>
						<div
							class="vm-machine"
							class:cheer={correct}
							class:oops={wrongActive}
							class:blink={correct}
						>
							<div class="vm-marquee" aria-hidden="true">
								<span class="vm-sign">TOY PRIZES</span>
								<span class="vm-bulbs">
									{#each range(6) as i (i)}
										<i class="vm-bulb" style={`--i:${i}`}></i>
									{/each}
								</span>
							</div>
							<div class="vm-window">
								<span class="vm-glare" aria-hidden="true"></span>
								{#if current.mode === 'coin-to-value'}
									<span class="vm-window-coin" data-stage-coin={current.answer}>
										<CoinArt value={current.answer} i={board} />
									</span>
								{:else}
									<span class="vm-screen" data-stage-value={current.answer}>
										<small class="vm-screen-word">PRICE</small>
										<b class="vm-screen-num">{current.answer}</b>
									</span>
								{/if}
								<span class="vm-prizes" aria-hidden="true">
									<span class="vm-prize left"><FruitArt fruit={current.fruitPair} i={1} /></span>
									<span class="vm-prize right"><FruitArt fruit="grapes" i={3} /></span>
								</span>
								{#if correct}
									<span class="vm-check" aria-hidden="true">✓</span>
									{@render sparks('vm-burst')}
								{/if}
							</div>
							{#if correct}
								<span class="vm-ribbon" aria-hidden="true">
									{current.answer} = {current.answer}
								</span>
							{/if}
							<div class="vm-panel">
								{#if current.mode === 'coin-to-value'}
									<div class="vm-keys" role="group" aria-label={promptText}>
										{#each current.options as option (option)}
											<button
												type="button"
												class="mc-opt vm-key mc-key mc-value"
												class:good={correct && right === option}
												class:wrong={wrongActive && wrong === option}
												data-option={option}
												data-value={option}
												disabled={feedback !== null}
												aria-label={String(option)}
												onclick={() => attempt(option)}
											>
												<span class="vm-key-num">{option}</span>
											</button>
										{/each}
									</div>
								{:else}
									<div class="vm-paypad" role="group" aria-label={promptText}>
										{#each current.options as option, index (option)}
											<button
												type="button"
												class="mc-opt vm-coin-btn mc-coin"
												class:good={correct && right === option}
												class:wrong={wrongActive && wrong === option}
												data-option={option}
												data-coin={option}
												disabled={feedback !== null}
												aria-label={`Coin ${option}`}
												onclick={() => attempt(option)}
											>
												<span class="vm-coin-art"><CoinArt value={option} i={index} /></span>
											</button>
										{/each}
									</div>
								{/if}
							</div>
							<div class="vm-flap-row">
								<span class="vm-flap" class:open={dispensed} aria-hidden="true">
									<span class="vm-flap-bay">
										{#if dispensed}
											<span class="vm-capsule">
												<span class="vm-capsule-art">
													<FruitArt fruit={current.fruit} i={board} />
												</span>
											</span>
										{/if}
									</span>
									<span class="vm-flap-door"></span>
								</span>
								<span class="vm-slot" aria-hidden="true"><i></i></span>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<div
					class="mc-stage pb-stage"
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
						<div class="pb-scene" aria-hidden="true">
							<span class="pb-sun"></span>
							<span class="pb-window"><i></i><i></i></span>
							<span class="pb-tabletop"></span>
						</div>
						<div class="pb-room">
							<div class="pb-shelf-row">
								<div
									class="pb-bunny"
									class:hop={correct}
									class:oops={wrongActive}
									aria-hidden="true"
								>
									<BunnyFace emotion="happy" i={board} />
								</div>
								{#if current.mode === 'coin-to-value'}
									<div class="pb-shelf">
										<div class="pb-jars" role="group" aria-label={promptText}>
											{#each current.options as option (option)}
												<button
													type="button"
													class="mc-opt pb-jar mc-value"
													class:good={correct && right === option}
													class:wrong={wrongActive && wrong === option}
													class:hot={drag?.hotJar === option}
													data-option={option}
													data-value={option}
													disabled={feedback !== null}
													aria-label={`Jar ${option}`}
													onclick={() => onOptionClick(option)}
												>
													<span class="pb-jar-lid" aria-hidden="true"></span>
													<span class="pb-jar-num">{option}</span>
													{#if correct && right === option}
														<span class="pb-jar-shine" aria-hidden="true"></span>
													{/if}
												</button>
											{/each}
										</div>
										<span class="pb-shelf-board" aria-hidden="true"></span>
									</div>
								{:else}
									<div class="pb-shelf pb-shelf-piggy">
										<div class="pb-piggy-scene">
											<span class="pb-note" data-stage-value={current.answer}>
												<span class="pb-note-pin" aria-hidden="true"></span>
												<small>PRICE</small>
												<b class="pb-note-num">{current.answer}</b>
											</span>
											<span
												class="pb-piggy"
												class:good={correct}
												class:hot={drag?.hotPiggy === true}
												data-piggy
												aria-hidden="true"
											>
												<span class="pb-piggy-body">
													<span class="pb-piggy-ear"></span>
													<span class="pb-piggy-eye"></span>
													<span class="pb-piggy-snout"><i></i><i></i></span>
													<span class="pb-piggy-slot"></span>
													<span class="pb-piggy-leg l"></span>
													<span class="pb-piggy-leg r"></span>
													<span class="pb-piggy-tail"></span>
												</span>
												{#if correct}
													<span class="pb-piggy-shine" aria-hidden="true"></span>
												{/if}
											</span>
										</div>
										<span class="pb-shelf-board" aria-hidden="true"></span>
									</div>
								{/if}
								{#if correct}
									<span class="pb-check" aria-hidden="true">✓</span>
									{@render sparks('pb-burst')}
								{/if}
							</div>
							<div class="pb-table">
								{#if current.mode === 'coin-to-value'}
									<div class="pb-tray pb-tray-source">
										<span class="pb-tray-cap" aria-hidden="true">Coin tray</span>
										<span
											class="pb-source-coin"
											class:dimmed={drag !== null && drag.option === null}
											data-stage-coin={current.answer}
											role="img"
											aria-label={`Coin ${current.answer}. Drag it to the matching jar, or tap a jar.`}
											onpointerdown={(event) => dragStart(event, current.answer, null)}
										>
											<CoinArt value={current.answer} i={board} />
										</span>
									</div>
								{:else}
									<div class="pb-tray" role="group" aria-label={promptText}>
										<span class="pb-tray-cap" aria-hidden="true">Coin tray</span>
										{#each current.options as option, index (option)}
											<button
												type="button"
												class="mc-opt pb-coin-btn mc-coin"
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
												<span class="pb-coin-art"><CoinArt value={option} i={index} /></span>
											</button>
										{/each}
									</div>
								{/if}
							</div>
						</div>
						{#if drag}
							<span
								class="pb-drag-ghost"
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
			<button class="btn secondary proto-reset" type="button" onclick={start}>Reset</button>
		</aside>
	</div>

	<section class="proto-tray" aria-label="Fruits used across Money coins prototypes">
		<h2>
			Shared fruit stickers reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers for the fruit stand, vending prizes and
				win art — no new art keys in this mechanics round; coins come from the existing
				<code>CoinArt</code>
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

	/* ── Shared stage, options, sparks, drag ghost ─────────────────────────── */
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

	.fs-check,
	.vm-check,
	.pb-check {
		position: absolute;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		border-radius: 50%;
		background: #f5a623;
		color: #ffffff;
		font-size: 1.25rem;
		font-weight: 900;
		line-height: 1;
		border: 2.5px solid #fffdf7;
		box-shadow: 0 0.2rem 0.45rem rgba(120, 70, 10, 0.3);
		z-index: 7;
		animation: mc-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.pb-drag-ghost {
		position: fixed;
		z-index: 320;
		width: 4.4rem;
		height: 4.4rem;
		margin: -2.2rem 0 0 -2.2rem;
		pointer-events: none;
		transform: rotate(-8deg);
		filter: drop-shadow(0 0.45rem 0.4rem rgba(70, 45, 20, 0.35));
	}

	.pb-drag-ghost :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		animation: none;
	}

	/* ── A — Bunny's fruit-stand checkout ──────────────────────────────────── */
	.fs-stage {
		min-height: 25.5rem;
		padding: 3.35rem 0.6rem 0.75rem;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.45rem;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(#9fd6ff 0%, #cdeeff 38%, #eef9df 66%, #f6e7cf 100%);
	}

	.fs-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.fs-awning {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1.95rem;
		background: repeating-linear-gradient(90deg, #e4574f 0 2.1rem, #fff7ec 2.1rem 4.2rem);
		z-index: 3;
	}

	.fs-awning::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		height: 0.62rem;
		background:
			radial-gradient(circle at 1.05rem 0, #e4574f 0 0.6rem, transparent 0.62rem) 0 0 / 4.2rem
				0.62rem repeat-x,
			radial-gradient(circle at 3.15rem 0, #fff7ec 0 0.6rem, transparent 0.62rem) 0 0 / 4.2rem
				0.62rem repeat-x;
	}

	.fs-bunting {
		position: absolute;
		left: 0.2rem;
		right: 0.2rem;
		top: 2.04rem;
		display: flex;
		justify-content: space-between;
		z-index: 2;
	}

	.fs-bunting i {
		width: 0.62rem;
		height: 0.52rem;
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		background: #f5a623;
	}

	.fs-bunting i:nth-child(3n + 2) {
		background: #5aa9e6;
	}

	.fs-bunting i:nth-child(3n + 3) {
		background: #e4574f;
	}

	.fs-sun {
		position: absolute;
		top: 2.75rem;
		right: 1.1rem;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe89a, #f5a623 72%);
		box-shadow: 0 0 0 0.32rem rgba(255, 214, 110, 0.4);
		animation: fs-pulse 2.6s ease-in-out infinite;
		z-index: 1;
	}

	.fs-cloud {
		position: absolute;
		width: 3rem;
		height: 1.2rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.92;
		animation: fs-cloud 6s ease-in-out infinite;
	}

	.fs-cloud::before,
	.fs-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.fs-cloud::before {
		left: 0.45rem;
		top: -0.5rem;
		width: 1.25rem;
		height: 1.25rem;
	}

	.fs-cloud::after {
		right: 0.45rem;
		top: -0.36rem;
		width: 1rem;
		height: 1rem;
	}

	.fs-cloud.c1 {
		left: 1.2rem;
		top: 3.15rem;
	}

	.fs-cloud.c2 {
		right: 4.4rem;
		top: 4.6rem;
		width: 2.3rem;
		height: 0.95rem;
		animation-delay: -2.6s;
	}

	.fs-hill {
		position: absolute;
		bottom: 4.2rem;
		border-radius: 50% 50% 0 0;
		background: #bfe6a0;
		z-index: 0;
	}

	.fs-hill.h1 {
		left: -2.5rem;
		width: 17rem;
		height: 5.2rem;
	}

	.fs-hill.h2 {
		right: -3rem;
		width: 19rem;
		height: 6.2rem;
		background: #a9da8c;
	}

	.fs-sign {
		position: absolute;
		top: 2.12rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.12rem 0.6rem 0.16rem;
		border-radius: 0.4rem;
		background: linear-gradient(#f0c37f, #d99f57);
		border: 2px solid #9b6a3a;
		color: #5a3a22;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		box-shadow: 0 0.15rem 0 #9b6a3a;
		z-index: 4;
	}

	.fs-sign::before,
	.fs-sign::after {
		content: '';
		position: absolute;
		top: -0.42rem;
		width: 2px;
		height: 0.42rem;
		background: #7a542e;
	}

	.fs-sign::before {
		left: 0.5rem;
	}

	.fs-sign::after {
		right: 0.5rem;
	}

	.fs-stall {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.35rem;
		min-height: 11.6rem;
		padding-bottom: 1.15rem;
	}

	.fs-stall::after {
		content: '';
		position: absolute;
		left: -0.6rem;
		right: -0.6rem;
		bottom: 0;
		height: 1.15rem;
		background:
			repeating-linear-gradient(90deg, #d59a5c 0 3.2rem, #bd8145 3.2rem 3.3rem),
			linear-gradient(#d59a5c, #bd8145);
		border-top: 3px solid #9b6a3a;
		border-bottom: 2px solid #9b6a3a;
		z-index: 0;
	}

	.fs-bunny {
		position: relative;
		flex: none;
		width: 5.4rem;
		height: 7.2rem;
		transform-origin: bottom center;
		z-index: 1;
		margin-bottom: -0.35rem;
	}

	.fs-bunny-art {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 5.4rem;
	}

	.fs-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fs-apron {
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 3.1rem;
		height: 2.35rem;
		border-radius: 0.55rem 0.55rem 1.15rem 1.15rem;
		background: linear-gradient(#fffdf7, #f4ead8);
		border: 2.5px solid #d8c3a5;
		box-shadow: 0 0.15rem 0 rgba(120, 90, 50, 0.16);
		z-index: 2;
	}

	.fs-apron i {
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

	.fs-apron::before {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.22rem;
		transform: translateX(-50%);
		width: 3.5rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #5da85f;
		border: 1.5px solid #3f8f42;
	}

	.fs-bow {
		position: absolute;
		left: 50%;
		bottom: 2.18rem;
		transform: translateX(-50%);
		width: 1.55rem;
		height: 0.62rem;
		z-index: 3;
	}

	.fs-bow i {
		position: absolute;
		top: 0;
		width: 0.72rem;
		height: 0.62rem;
		background: #e4574f;
		border: 1.5px solid #b93a34;
		border-radius: 60% 40% 55% 45%;
	}

	.fs-bow i:first-child {
		left: 0;
		transform: rotate(-16deg);
	}

	.fs-bow i:nth-child(2) {
		right: 0;
		transform: rotate(16deg);
	}

	.fs-bow b {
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

	.fs-bunny.hop,
	.pb-bunny.hop {
		animation: mc-bunny-hop 560ms ease;
	}

	.fs-bunny.oops,
	.pb-bunny.oops {
		animation: mc-bunny-oops 460ms ease-in-out;
	}

	.fs-stand {
		flex: none;
		width: 9.2rem;
		min-height: 9.4rem;
		display: grid;
		place-items: center;
		z-index: 1;
	}

	.fs-dish-wrap,
	.fs-price-wrap {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		height: 9.4rem;
	}

	.fs-big-coin {
		display: block;
		width: 5.6rem;
		height: 5.6rem;
		margin-bottom: 0.45rem;
		transform: rotate(-7deg);
		animation: fs-coin-lean 2.8s ease-in-out infinite;
		filter: drop-shadow(0 0.3rem 0.25rem rgba(90, 60, 20, 0.28));
		z-index: 2;
	}

	.fs-big-coin :global(svg),
	.fs-coin-art :global(svg),
	.pb-coin-art :global(svg),
	.pb-source-coin :global(svg),
	.vm-coin-art :global(svg),
	.vm-window-coin :global(svg),
	.vm-capsule-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fs-coin-shadow {
		position: absolute;
		bottom: 1.55rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.6rem;
		height: 0.75rem;
		border-radius: 50%;
		background: rgba(90, 60, 20, 0.18);
		z-index: 0;
	}

	.fs-dish {
		position: absolute;
		bottom: 1.1rem;
		left: 50%;
		transform: translateX(-50%);
		width: 8rem;
		height: 2.15rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at 50% 35%, #ffe9b5, #f0b04a 65%, #d98a2b);
		border: 2.5px solid #b97a2a;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.45),
			0 0.28rem 0 #a86c22;
		z-index: 1;
	}

	.fs-dish-wrap.good .fs-big-coin {
		filter: drop-shadow(0 0 0.5rem rgba(245, 166, 35, 0.75));
	}

	.fs-check {
		top: 0.35rem;
		right: 0.45rem;
	}

	.fs-price-post {
		position: absolute;
		bottom: 1.05rem;
		left: 50%;
		transform: translateX(-50%);
		width: 1.1rem;
		height: 2.1rem;
		background: linear-gradient(90deg, #c98a4b, #a96f35);
		border: 2px solid #8f5f33;
		border-radius: 0.25rem;
		z-index: 0;
	}

	.fs-price-tag {
		position: relative;
		display: grid;
		place-items: center;
		gap: 0.05rem;
		width: 6.4rem;
		height: 6.7rem;
		padding: 0.45rem 0.35rem 0.35rem;
		border-radius: 1rem;
		background: linear-gradient(#f2c988, #dca55e);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.28rem #fff7e6,
			0 0.3rem 0 #8f5f33;
		z-index: 2;
	}

	.fs-price-hole {
		position: absolute;
		top: 0.42rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: #8f5f33;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.3);
		z-index: 2;
	}

	.fs-price-word {
		margin-top: 0.55rem;
		font-size: 0.52rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: #8f5a1e;
		line-height: 1;
	}

	.fs-price-num {
		font-size: 3rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.fs-price-wrap.good .fs-price-tag {
		box-shadow:
			inset 0 0 0 0.28rem #eef9ea,
			0 0 0.65rem rgba(245, 166, 35, 0.7);
	}

	.fs-crates {
		flex: none;
		display: flex;
		align-items: flex-end;
		gap: 0.25rem;
		z-index: 1;
	}

	.fs-crate {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.06rem;
		width: 4.25rem;
		height: 3.6rem;
		padding: 0.22rem 0.16rem;
		border-radius: 0.5rem;
		background: repeating-linear-gradient(180deg, #e0aa68 0 0.52rem, #c68a49 0.52rem 0.62rem);
		border: 2.5px solid #9b6a3a;
		box-shadow: 0 0.22rem 0 #8f5f33;
	}

	.fs-fruit {
		display: block;
		width: 1.72rem;
		height: 1.72rem;
	}

	.fs-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.fs-register {
		position: relative;
		flex: none;
		width: 3.7rem;
		height: 4.7rem;
		z-index: 1;
		margin-bottom: 0.05rem;
	}

	.fs-reg-top {
		position: absolute;
		left: 0.25rem;
		right: 0.25rem;
		top: 1.05rem;
		height: 1.15rem;
		border-radius: 0.5rem 0.5rem 0.2rem 0.2rem;
		background: linear-gradient(#fff3df, #f0d5ad);
		border: 2.5px solid #9b6a3a;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		z-index: 2;
	}

	.fs-reg-top i {
		width: 0.36rem;
		height: 0.36rem;
		border-radius: 50%;
		background: #e4574f;
	}

	.fs-reg-top i:nth-child(2) {
		background: #f5a623;
	}

	.fs-reg-top i:nth-child(3) {
		background: #5da85f;
	}

	.fs-reg-body {
		position: absolute;
		left: 0.1rem;
		right: 0.1rem;
		top: 2.1rem;
		height: 1.65rem;
		border-radius: 0.35rem;
		background: linear-gradient(#5c9c8e, #3f7f74);
		border: 2.5px solid #2f6259;
		z-index: 1;
	}

	.fs-reg-drawer {
		position: absolute;
		left: 0.02rem;
		right: 0.02rem;
		bottom: 0;
		height: 1.05rem;
		border-radius: 0.3rem 0.3rem 0.45rem 0.45rem;
		background: linear-gradient(#6fae9f, #4a8a7d);
		border: 2.5px solid #2f6259;
		box-shadow: 0 0.18rem 0 #234b44;
		z-index: 2;
	}

	.fs-reg-bell {
		position: absolute;
		left: 50%;
		top: 0.1rem;
		transform: translateX(-50%);
		width: 1.35rem;
		height: 1.15rem;
		border-radius: 1rem 1rem 0.24rem 0.24rem;
		background: radial-gradient(circle at 36% 30%, #ffe89a, #f5a623 72%);
		border: 2.5px solid #b97a2a;
		transform-origin: 50% 95%;
		z-index: 3;
	}

	.fs-register.ring .fs-reg-bell {
		animation: fs-bell-ring 560ms ease-in-out 2;
	}

	.fs-ding {
		position: absolute;
		top: -1.3rem;
		left: 50%;
		transform: translateX(-50%);
		padding: 0.08rem 0.4rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #f5a623;
		color: #b0650f;
		font-size: 0.62rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		white-space: nowrap;
		box-shadow: 0 0.18rem 0.35rem rgba(120, 70, 10, 0.22);
		animation: fs-ding-pop 380ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
		z-index: 6;
	}

	.fs-cards {
		position: relative;
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.85rem;
		padding: 0.2rem 0 0.25rem;
	}

	.fs-card {
		position: relative;
		width: 5.1rem;
		height: 4.7rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.5rem 0.3rem 0.25rem;
		display: grid;
		place-items: center;
		border-radius: 0.9rem;
		background: linear-gradient(#edbb78, #d99e5c);
		border: 3px solid #9b6a3a;
		box-shadow:
			inset 0 0 0 0.22rem #fff4df,
			0 0.32rem 0 #8f5f33;
		color: #4a2c2a;
		font-weight: 900;
	}

	.fs-card-hole {
		position: absolute;
		top: 0.45rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #8f5f33;
	}

	.fs-card-num {
		margin-top: 0.28rem;
		font-size: 2.3rem;
		line-height: 1;
	}

	.fs-card.good,
	.vm-key.good,
	.vm-coin-btn.good,
	.pb-coin-btn.good,
	.fs-coin-btn.good {
		background: #dff5d8;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			inset 0 0 0 0.22rem #f3fcef,
			0 0.3rem 0 #3f8f42;
		animation: mc-hop 520ms ease;
	}

	.fs-card.wrong,
	.vm-key.wrong,
	.vm-coin-btn.wrong,
	.pb-coin-btn.wrong,
	.fs-coin-btn.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow:
			inset 0 0 0 0.22rem #fff5f4,
			0 0.3rem 0 #b93a34;
		animation: mc-wobble 460ms ease-in-out;
	}

	.fs-tray {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		width: fit-content;
		max-width: 100%;
		margin: 0 auto;
		padding: 0.45rem 0.8rem 0.55rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(45deg, #e6b877 0 0.42rem, #d8a461 0.42rem 0.84rem), #d8a461;
		border: 3px solid #b37b3d;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 247, 230, 0.55),
			0 0.3rem 0 #9b6a3a;
	}

	.fs-coin-btn,
	.vm-coin-btn,
	.pb-coin-btn {
		flex: none;
		display: grid;
		place-items: center;
		width: 4.4rem;
		height: 4.4rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.26rem;
		border-radius: 50%;
		background: #fff7e4;
		border: 3px solid #c98a2c;
		box-shadow: 0 0.26rem 0 #a86c22;
	}

	.fs-coin-art,
	.vm-coin-art,
	.pb-coin-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* ── B — Toy vending machine ───────────────────────────────────────────── */
	.vm-stage {
		min-height: 26.5rem;
		padding: 0.85rem 0.6rem 0.9rem;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(#dff3ff 0%, #f3f8e9 55%, #f9e6c8 100%);
	}

	.vm-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.vm-glow {
		position: absolute;
		left: 50%;
		top: 45%;
		width: 26rem;
		height: 26rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, rgba(255, 246, 214, 0.95), rgba(255, 246, 214, 0) 65%);
	}

	.vm-star {
		position: absolute;
		color: #f5c04a;
		font-size: 1.2rem;
		line-height: 1;
		opacity: 0.8;
	}

	.vm-star.s1 {
		left: 2.2rem;
		top: 3.4rem;
	}

	.vm-star.s2 {
		right: 2.6rem;
		top: 5.2rem;
		font-size: 0.95rem;
	}

	.vm-star.s3 {
		left: 3.6rem;
		top: 11.5rem;
		font-size: 0.85rem;
	}

	.vm-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 3.4rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(255, 255, 255, 0.35) 0 2.2rem,
				transparent 2.2rem 4.4rem
			),
			linear-gradient(#f0c78c, #e2ad6a);
		border-top: 3px solid #c98a4b;
	}

	.vm-machine {
		position: relative;
		z-index: 1;
		width: min(18rem, 100%);
		padding: 0.55rem 0.6rem 0.6rem;
		display: flex;
		flex-direction: column;
		gap: 0.42rem;
		border-radius: 1.9rem;
		background: linear-gradient(160deg, #f58a7e, #e4574f 55%, #d94c44);
		border: 3px solid #b93a34;
		box-shadow:
			inset 0 0.3rem 0 rgba(255, 255, 255, 0.35),
			0 0.5rem 0 #a9322d,
			0 0.9rem 1.4rem rgba(110, 60, 40, 0.25);
	}

	.vm-machine.cheer {
		animation: vm-cheer 520ms ease;
	}

	.vm-machine.oops {
		animation: vm-wobble 460ms ease-in-out;
	}

	.vm-marquee {
		position: relative;
		height: 2rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: 1.1rem;
		background: linear-gradient(#fff7e0, #ffe6b5);
		border: 2.5px solid #b93a34;
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.7);
	}

	.vm-sign {
		font-size: 0.86rem;
		font-weight: 900;
		letter-spacing: 0.1em;
		color: #b93a34;
		line-height: 1;
	}

	.vm-bulbs {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 0.42rem;
	}

	.vm-bulb {
		width: 0.52rem;
		height: 0.52rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 1.5px solid #d98a1b;
		box-shadow: 0 0 0 0 rgba(255, 236, 170, 0.8);
		animation: vm-blink 1.2s ease-in-out infinite;
		animation-delay: calc(var(--i, 0) * 140ms);
	}

	.vm-machine.blink .vm-bulb {
		animation: vm-blink-fast 0.4s ease-in-out infinite;
	}

	.vm-window {
		position: relative;
		height: 6.3rem;
		border-radius: 1.1rem;
		background: linear-gradient(160deg, #e4f6ff, #b9e3ff 70%, #9fd6fb);
		border: 3px solid #fff3df;
		box-shadow:
			inset 0 0.3rem 0.7rem rgba(60, 90, 120, 0.28),
			0 0 0 0.18rem rgba(185, 58, 52, 0.35);
		display: grid;
		place-items: center;
		overflow: hidden;
	}

	.vm-glare {
		position: absolute;
		left: -1.6rem;
		top: -2.6rem;
		width: 5.2rem;
		height: 12rem;
		transform: rotate(24deg);
		background: linear-gradient(
			90deg,
			rgba(255, 255, 255, 0),
			rgba(255, 255, 255, 0.5),
			rgba(255, 255, 255, 0)
		);
		z-index: 3;
		pointer-events: none;
	}

	.vm-window-coin {
		display: block;
		width: 4.3rem;
		height: 4.3rem;
		margin-top: -0.75rem;
		transform: rotate(-4deg);
		animation: vm-float 2.4s ease-in-out infinite;
		filter: drop-shadow(0 0.26rem 0.22rem rgba(60, 40, 20, 0.28));
		z-index: 2;
	}

	.vm-screen {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		width: 6.6rem;
		height: 4.35rem;
		margin-top: -0.7rem;
		border-radius: 0.75rem;
		background: radial-gradient(circle at 50% 35%, #223a45, #101d25);
		border: 3px solid #f5a623;
		box-shadow:
			inset 0 0 0.7rem rgba(120, 255, 190, 0.28),
			0 0 0 0.2rem rgba(245, 166, 35, 0.25);
		z-index: 2;
	}

	.vm-screen-word {
		font-size: 0.5rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		color: #9fe7c0;
		line-height: 1;
	}

	.vm-screen-num {
		font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
		font-size: 2.7rem;
		font-weight: 900;
		line-height: 1;
		color: #b8ffd6;
		text-shadow: 0 0 0.55rem rgba(140, 255, 190, 0.85);
	}

	.vm-prizes {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.22rem;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		z-index: 1;
	}

	.vm-prize {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		opacity: 0.94;
	}

	.vm-prize :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.vm-check {
		top: 0.35rem;
		right: 0.4rem;
	}

	.vm-ribbon {
		position: absolute;
		left: 50%;
		top: 8.62rem;
		transform: translate(-50%, -50%);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.12rem 0.85rem 0.16rem;
		border-radius: 999px;
		background: linear-gradient(#ffd27a, #f5a623);
		border: 2.5px solid #b97a2a;
		box-shadow: 0 0.2rem 0 #a86c22;
		color: #4a2c2a;
		font-size: 1.15rem;
		font-weight: 900;
		letter-spacing: 0.04em;
		line-height: 1.25;
		white-space: nowrap;
		z-index: 8;
		animation: vm-ribbon-pop 420ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
	}

	.vm-panel {
		position: relative;
		height: 4.5rem;
		display: grid;
		place-items: center;
		border-radius: 0.95rem;
		background: linear-gradient(#fff7e6, #ffe9c4);
		border: 2.5px solid #b93a34;
		box-shadow: inset 0 0.18rem 0 rgba(255, 255, 255, 0.75);
	}

	.vm-keys,
	.vm-paypad {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.48rem;
	}

	.vm-key {
		width: 3.8rem;
		height: 3.45rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		display: grid;
		place-items: center;
		border-radius: 0.8rem;
		background: linear-gradient(#fffdf7, #ffe9c2);
		border: 3px solid #b93a34;
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.85),
			0 0.28rem 0 #a9322d;
		color: #7a2c24;
		font-weight: 900;
	}

	.vm-key-num {
		font-size: 1.85rem;
		line-height: 1;
	}

	.vm-key.good {
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7),
			0 0.28rem 0 #3f8f42;
	}

	.vm-key.wrong {
		box-shadow:
			inset 0 0.2rem 0 rgba(255, 255, 255, 0.7),
			0 0.28rem 0 #b93a34;
	}

	.vm-coin-btn {
		width: 3.8rem;
		height: 3.8rem;
		padding: 0.22rem;
	}

	.vm-coin-btn.good {
		box-shadow: 0 0.26rem 0 #3f8f42;
	}

	.vm-coin-btn.wrong {
		box-shadow: 0 0.26rem 0 #b93a34;
	}

	.vm-flap-row {
		display: flex;
		align-items: stretch;
		gap: 0.42rem;
		height: 3.1rem;
	}

	.vm-flap {
		position: relative;
		flex: 1;
		display: block;
	}

	.vm-flap-bay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 0.7rem;
		background: linear-gradient(#2a1e1b, #46322c);
		border: 2.5px solid #b93a34;
		box-shadow: inset 0 0.25rem 0.45rem rgba(0, 0, 0, 0.45);
		overflow: hidden;
	}

	.vm-flap-door {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.2rem;
		border-radius: 0.45rem 0.45rem 0.65rem 0.65rem;
		background: linear-gradient(#fff7e6, #f5d9b5);
		border: 2.5px solid #b93a34;
		transform-origin: bottom center;
		transition:
			transform 240ms ease,
			opacity 240ms ease;
		z-index: 2;
	}

	.vm-flap.open .vm-flap-door {
		transform: translateY(0.72rem) scaleY(0.42);
		opacity: 0.92;
	}

	.vm-capsule {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		border-radius: 50%;
		background: linear-gradient(#f7b0b0 0 48%, #fffdf7 52% 100%);
		border: 2.5px solid #b93a34;
		box-shadow: 0 0.16rem 0.3rem rgba(0, 0, 0, 0.35);
		animation: vm-drop 720ms cubic-bezier(0.22, 0.9, 0.32, 1.15) both;
		z-index: 1;
		margin-top: -0.55rem;
	}

	.vm-capsule-art {
		display: block;
		width: 1.55rem;
		height: 1.55rem;
	}

	.vm-slot {
		position: relative;
		flex: none;
		width: 1.35rem;
		border-radius: 0.6rem;
		background: linear-gradient(#fff7e6, #ffe9c4);
		border: 2.5px solid #b93a34;
		display: grid;
		place-items: center;
	}

	.vm-slot i {
		display: block;
		width: 0.3rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #2a1e1b;
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.16);
	}

	/* ── C — Piggy-bank coin sorter ────────────────────────────────────────── */
	.pb-stage {
		min-height: 26rem;
		padding: 0.7rem 0.5rem 0.85rem;
		display: flex;
		flex-direction: column;
		border: 2.5px solid #e8c99a;
		background: linear-gradient(#fff5da 0%, #ffe9bd 52%, #f6d9a6 100%);
	}

	.pb-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
		z-index: 0;
	}

	.pb-sun {
		position: absolute;
		top: 0.9rem;
		right: 1.2rem;
		width: 2.3rem;
		height: 2.3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 32%, #ffe89a, #f5a623 72%);
		box-shadow: 0 0 0 0.32rem rgba(255, 214, 110, 0.4);
		animation: fs-pulse 2.6s ease-in-out infinite;
	}

	.pb-window {
		position: absolute;
		left: 1rem;
		top: 0.85rem;
		width: 4.2rem;
		height: 3.3rem;
		border-radius: 0.7rem;
		background: linear-gradient(#bfe4ff, #e8f7ff);
		border: 3px solid #fffdf7;
		box-shadow: 0 0 0 2px #e2c08d;
		display: flex;
		overflow: hidden;
	}

	.pb-window i {
		flex: 1;
		background: linear-gradient(90deg, transparent 46%, #fffdf7 46% 54%, transparent 54%);
	}

	.pb-window i:last-child {
		background: linear-gradient(0deg, transparent 48%, #fffdf7 48% 56%, transparent 56%);
	}

	.pb-tabletop {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 9rem;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(155, 106, 58, 0.35) 0 0.14rem,
				transparent 0.14rem 4.4rem
			),
			linear-gradient(#e6b881, #d8a263);
		border-top: 3px solid #b9854a;
	}

	.pb-room {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		flex: 1;
	}

	.pb-shelf-row {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 0.4rem;
		min-height: 12.6rem;
		padding: 0.2rem 0 0.3rem;
	}

	.pb-bunny {
		flex: none;
		width: 5.1rem;
		height: 5.6rem;
		margin-bottom: 0.2rem;
		transform-origin: bottom center;
	}

	.pb-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pb-shelf {
		position: relative;
		padding-bottom: 0.9rem;
	}

	.pb-shelf-board {
		position: absolute;
		left: -0.45rem;
		right: -0.45rem;
		bottom: 0;
		height: 0.86rem;
		border-radius: 0.35rem;
		background: linear-gradient(#dca86a, #b97a3e);
		border: 2.5px solid #8f5f33;
		box-shadow: 0 0.22rem 0 rgba(110, 70, 30, 0.25);
		z-index: 0;
	}

	.pb-jars {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		gap: 0.5rem;
		padding-top: 0.85rem;
	}

	.pb-jar {
		position: relative;
		width: 4.5rem;
		height: 5.4rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0.3rem 0.15rem 0.15rem;
		display: grid;
		place-items: center;
		border-radius: 0.85rem 0.85rem 1.15rem 1.15rem;
		background: linear-gradient(120deg, #e3f4ff, #ffffff 55%, #cfeaff);
		border: 3px solid #8fb8d0;
		box-shadow:
			inset 0.34rem 0 0 rgba(255, 255, 255, 0.65),
			0 0.26rem 0 rgba(90, 60, 30, 0.14);
		color: #5a3a22;
		font-weight: 900;
	}

	.pb-jar-lid {
		position: absolute;
		top: -0.82rem;
		left: 50%;
		transform: translateX(-50%);
		width: 3.3rem;
		height: 0.78rem;
		border-radius: 0.35rem 0.35rem 0.12rem 0.12rem;
		background: linear-gradient(#f7ba62, #dd8f2c);
		border: 2.5px solid #9b6a3a;
	}

	.pb-jar-num {
		font-size: 2rem;
		line-height: 1;
	}

	.pb-jar.hot {
		border-color: #f5a623;
		background: #fff1cf;
		box-shadow:
			inset 0.34rem 0 0 rgba(255, 255, 255, 0.65),
			0 0 0 0.28rem rgba(245, 166, 35, 0.45);
		transform: translateY(-3px);
	}

	.pb-jar.good {
		background: #e6f7df;
		border-color: #5fae62;
		color: #2d6b32;
		box-shadow:
			inset 0.34rem 0 0 rgba(255, 255, 255, 0.7),
			0 0 0 0.24rem rgba(111, 191, 115, 0.45);
		animation: mc-hop 520ms ease;
	}

	.pb-jar.wrong {
		background: #fde7e5;
		border-color: #e4574f;
		color: #b93a34;
		box-shadow: 0 0 0 0.2rem rgba(228, 87, 79, 0.3);
		animation: mc-wobble 460ms ease-in-out;
	}

	.pb-jar-shine,
	.pb-piggy-shine {
		position: absolute;
		top: -0.72rem;
		right: -0.5rem;
		width: 1.35rem;
		height: 1.35rem;
		background: #ffc83d;
		clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
		z-index: 4;
		animation: mc-pop 420ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
	}

	.pb-shelf-piggy {
		padding-bottom: 0.9rem;
	}

	.pb-piggy-scene {
		position: relative;
		z-index: 1;
		display: flex;
		align-items: flex-end;
		gap: 0.35rem;
		padding-top: 1rem;
	}

	.pb-note {
		position: relative;
		flex: none;
		width: 3.5rem;
		height: 4.65rem;
		margin-bottom: 0.35rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.05rem;
		border-radius: 0.7rem;
		background: #fffdf5;
		border: 2.5px solid #d9a15f;
		box-shadow: 0 0.24rem 0 rgba(155, 106, 58, 0.3);
		transform: rotate(-3deg);
	}

	.pb-note-pin {
		position: absolute;
		top: -0.36rem;
		left: 50%;
		transform: translateX(-50%);
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		background: #e4574f;
		border: 1.5px solid #b93a34;
	}

	.pb-note small {
		font-size: 0.48rem;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: #b07a3a;
		line-height: 1;
	}

	.pb-note-num {
		font-size: 2.3rem;
		font-weight: 900;
		line-height: 1;
		color: #4a2c2a;
	}

	.pb-piggy {
		position: relative;
		flex: none;
		display: block;
		width: 8.4rem;
		height: 6.1rem;
		cursor: default;
	}

	.pb-piggy-body {
		position: absolute;
		left: 0;
		bottom: 0.45rem;
		width: 8.1rem;
		height: 4.9rem;
		border-radius: 48% 48% 44% 44% / 52% 52% 46% 46%;
		background: linear-gradient(160deg, #e9bd86, #cd9050 62%, #b97a3e);
		border: 3px solid #8f5f33;
		box-shadow:
			inset 0 0.32rem 0 rgba(255, 240, 214, 0.5),
			0 0.26rem 0 rgba(110, 70, 30, 0.28);
		transition:
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.pb-piggy-ear {
		position: absolute;
		left: 1.05rem;
		top: -0.62rem;
		width: 1.35rem;
		height: 1.05rem;
		background: #d9a263;
		border: 2.5px solid #8f5f33;
		border-radius: 60% 20% 30% 40%;
		transform: rotate(-18deg);
	}

	.pb-piggy-eye {
		position: absolute;
		left: 1.75rem;
		top: 1.45rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #4a2c2a;
		box-shadow: 0.08rem 0.06rem 0 #fffdf7;
	}

	.pb-piggy-snout {
		position: absolute;
		left: -0.42rem;
		top: 2.25rem;
		width: 1.5rem;
		height: 1.3rem;
		border-radius: 45% 55% 55% 45%;
		background: #f2cc9b;
		border: 2.5px solid #8f5f33;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.22rem;
	}

	.pb-piggy-snout i {
		width: 0.24rem;
		height: 0.42rem;
		border-radius: 999px;
		background: #8f5f33;
	}

	.pb-piggy-slot {
		position: absolute;
		left: 50%;
		top: 0.52rem;
		transform: translateX(-50%);
		width: 2.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #5a3a22;
		box-shadow: inset 0 0.12rem 0 rgba(0, 0, 0, 0.4);
		transition:
			background-color 140ms ease,
			box-shadow 140ms ease;
		z-index: 2;
	}

	.pb-piggy-leg {
		position: absolute;
		bottom: -0.45rem;
		width: 1.25rem;
		height: 0.95rem;
		border-radius: 0.2rem 0.2rem 0.45rem 0.45rem;
		background: #c98a4b;
		border: 2.5px solid #8f5f33;
	}

	.pb-piggy-leg.l {
		left: 1.15rem;
	}

	.pb-piggy-leg.r {
		right: 1.15rem;
	}

	.pb-piggy-tail {
		position: absolute;
		right: -0.42rem;
		top: 1.65rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		border: 2.5px solid #8f5f33;
		border-left-color: transparent;
		border-bottom-color: transparent;
		transform: rotate(28deg);
	}

	.pb-piggy.hot .pb-piggy-body {
		border-color: #f5a623;
		box-shadow:
			inset 0 0.32rem 0 rgba(255, 240, 214, 0.5),
			0 0 0 0.3rem rgba(245, 166, 35, 0.5);
	}

	.pb-piggy.hot .pb-piggy-slot {
		background: #f5a623;
		box-shadow: 0 0 0 0.2rem rgba(245, 166, 35, 0.6);
		animation: pb-slot-pulse 0.9s ease-in-out infinite;
	}

	.pb-piggy.good .pb-piggy-body {
		border-color: #5fae62;
		box-shadow:
			inset 0 0.32rem 0 rgba(255, 240, 214, 0.5),
			0 0 0 0.3rem rgba(111, 191, 115, 0.5);
	}

	.pb-piggy.good .pb-piggy-slot {
		background: #4f9f52;
		box-shadow: 0 0 0 0.2rem rgba(111, 191, 115, 0.55);
	}

	.pb-check {
		top: 0.55rem;
		right: 0.55rem;
		z-index: 10;
	}

	.pb-table {
		margin-top: auto;
		padding-top: 0.7rem;
		display: flex;
		justify-content: center;
	}

	.pb-tray {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		width: fit-content;
		max-width: 100%;
		padding: 0.55rem 0.8rem 0.6rem;
		border-radius: 1.2rem;
		background:
			repeating-linear-gradient(45deg, #e6b877 0 0.42rem, #d8a461 0.42rem 0.84rem), #d8a461;
		border: 3px solid #b37b3d;
		box-shadow:
			inset 0 0 0 0.22rem rgba(255, 247, 230, 0.55),
			0 0.3rem 0 #9b6a3a;
	}

	.pb-tray-cap {
		position: absolute;
		top: -0.68rem;
		left: 0.75rem;
		padding: 0.04rem 0.45rem;
		border-radius: 999px;
		background: #fffdf7;
		border: 2px solid #b37b3d;
		color: #7a4b12;
		font-size: 0.56rem;
		font-weight: 800;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		line-height: 1.3;
		white-space: nowrap;
	}

	.pb-source-coin {
		display: block;
		width: 5.2rem;
		height: 5.2rem;
		cursor: grab;
		touch-action: none;
		transition: opacity 140ms ease;
		filter: drop-shadow(0 0.28rem 0.24rem rgba(70, 45, 20, 0.3));
	}

	.pb-source-coin.dimmed {
		opacity: 0.35;
	}

	.pb-coin-btn {
		width: 4.2rem;
		height: 4.2rem;
		padding: 0.24rem;
		touch-action: none;
		transition:
			opacity 140ms ease,
			transform 140ms ease,
			background-color 140ms ease,
			border-color 140ms ease,
			box-shadow 140ms ease;
	}

	.pb-coin-btn.dragging {
		opacity: 0.35;
	}

	.pb-coin-btn.good {
		box-shadow: 0 0.26rem 0 #3f8f42;
	}

	.pb-coin-btn.wrong {
		box-shadow: 0 0.26rem 0 #b93a34;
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
	.fs-stage[data-phase='done'],
	.vm-stage[data-phase='done'],
	.pb-stage[data-phase='done'] {
		min-height: 0;
		padding: 0.4rem 0.4rem 0.6rem;
		display: block;
		background: transparent;
		border-color: transparent;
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

	@keyframes fs-pulse {
		0%,
		100% {
			transform: scale(1);
			box-shadow: 0 0 0 0.32rem rgba(255, 214, 110, 0.4);
		}
		50% {
			transform: scale(1.07);
			box-shadow: 0 0 0 0.55rem rgba(255, 214, 110, 0.22);
		}
	}

	@keyframes fs-cloud {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(0.7rem);
		}
	}

	@keyframes fs-coin-lean {
		0%,
		100% {
			transform: rotate(-7deg) translateY(0);
		}
		50% {
			transform: rotate(-3deg) translateY(-0.14rem);
		}
	}

	@keyframes fs-bell-ring {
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

	@keyframes fs-ding-pop {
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

	@keyframes vm-blink {
		0%,
		100% {
			opacity: 1;
			box-shadow: 0 0 0 0 rgba(255, 236, 170, 0.8);
		}
		50% {
			opacity: 0.45;
			box-shadow: 0 0 0 0.22rem rgba(255, 236, 170, 0.25);
		}
	}

	@keyframes vm-blink-fast {
		0%,
		100% {
			opacity: 1;
			background: #fff6c8;
		}
		50% {
			opacity: 0.35;
			background: #f5a623;
		}
	}

	@keyframes vm-float {
		0%,
		100% {
			transform: translateY(0) rotate(-4deg);
		}
		50% {
			transform: translateY(-0.28rem) rotate(3deg);
		}
	}

	@keyframes vm-cheer {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-0.35rem) scale(1.015);
		}
		70% {
			transform: translateY(0);
		}
	}

	@keyframes vm-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-1.4deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(1.4deg);
		}
		70% {
			transform: translateX(-0.15rem) rotate(-0.6deg);
		}
	}

	@keyframes vm-drop {
		0% {
			transform: translateY(-2.9rem);
			opacity: 0;
		}
		40% {
			transform: translateY(0.1rem);
			opacity: 1;
		}
		62% {
			transform: translateY(-0.5rem);
		}
		80% {
			transform: translateY(0.05rem);
		}
		100% {
			transform: translateY(0);
		}
	}

	@keyframes vm-ribbon-pop {
		0% {
			transform: translate(-50%, -50%) scale(0.5);
			opacity: 0;
		}
		60% {
			transform: translate(-50%, -50%) scale(1.12);
			opacity: 1;
		}
		100% {
			transform: translate(-50%, -50%) scale(1);
			opacity: 1;
		}
	}

	@keyframes pb-slot-pulse {
		0%,
		100% {
			box-shadow: 0 0 0 0.18rem rgba(245, 166, 35, 0.55);
		}
		50% {
			box-shadow: 0 0 0 0.36rem rgba(245, 166, 35, 0.26);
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
		.fs-stage {
			min-height: 23.5rem;
			padding: 3.1rem 0.4rem 0.6rem;
		}
		.fs-awning {
			height: 1.65rem;
			background: repeating-linear-gradient(90deg, #e4574f 0 1.7rem, #fff7ec 1.7rem 3.4rem);
		}
		.fs-awning::after {
			height: 0.55rem;
			background:
				radial-gradient(circle at 0.85rem 0, #e4574f 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x,
				radial-gradient(circle at 2.55rem 0, #fff7ec 0 0.52rem, transparent 0.54rem) 0 0 / 3.4rem
					0.55rem repeat-x;
		}
		.fs-bunting {
			top: 1.74rem;
		}
		.fs-bunting i {
			width: 0.5rem;
			height: 0.42rem;
		}
		.fs-sign {
			top: 1.84rem;
			font-size: 0.5rem;
			padding: 0.08rem 0.45rem 0.12rem;
		}
		.fs-sun {
			top: 2.55rem;
			right: 0.75rem;
			width: 1.9rem;
			height: 1.9rem;
		}
		.fs-cloud.c1 {
			left: 0.8rem;
			top: 2.85rem;
			width: 2.3rem;
			height: 0.95rem;
		}
		.fs-cloud.c2 {
			right: 3.2rem;
			top: 4.1rem;
			width: 1.8rem;
			height: 0.78rem;
		}
		.fs-stall {
			gap: 0.2rem;
			min-height: 9.9rem;
			padding-bottom: 0.95rem;
		}
		.fs-stall::after {
			left: -0.4rem;
			right: -0.4rem;
			height: 0.95rem;
		}
		.fs-bunny {
			width: 3.3rem;
			height: 4.7rem;
		}
		.fs-bunny-art {
			height: 3.4rem;
		}
		.fs-apron {
			width: 2rem;
			height: 1.5rem;
			border-width: 2px;
		}
		.fs-apron i {
			width: 0.85rem;
			height: 0.45rem;
			bottom: 0.2rem;
			border-width: 1px;
		}
		.fs-apron::before {
			width: 2.25rem;
			height: 0.3rem;
			top: -0.16rem;
			border-width: 1px;
		}
		.fs-bow {
			bottom: 1.42rem;
			width: 1.05rem;
			height: 0.45rem;
		}
		.fs-bow i {
			width: 0.5rem;
			height: 0.42rem;
			border-width: 1px;
		}
		.fs-bow b {
			width: 0.3rem;
			height: 0.3rem;
			top: 0.08rem;
			border-width: 1px;
		}
		.fs-stand {
			width: 6.4rem;
			min-height: 7.4rem;
		}
		.fs-dish-wrap,
		.fs-price-wrap {
			height: 7.4rem;
		}
		.fs-big-coin {
			width: 4.2rem;
			height: 4.2rem;
			margin-bottom: 0.7rem;
		}
		.fs-coin-shadow {
			bottom: 1.85rem;
			width: 2.8rem;
			height: 0.6rem;
		}
		.fs-dish {
			bottom: 1.5rem;
			width: 6rem;
			height: 1.75rem;
		}
		.fs-check {
			top: 0.75rem;
			right: 0.1rem;
			width: 1.75rem;
			height: 1.75rem;
			font-size: 1rem;
		}
		.fs-price-post {
			bottom: 1.4rem;
			width: 0.85rem;
			height: 1.7rem;
		}
		.fs-price-tag {
			width: 5rem;
			height: 5.5rem;
			padding: 0.3rem 0.2rem 0.25rem;
			box-shadow:
				inset 0 0 0 0.2rem #fff7e6,
				0 0.24rem 0 #8f5f33;
		}
		.fs-price-hole {
			top: 0.36rem;
			width: 0.4rem;
			height: 0.4rem;
		}
		.fs-price-word {
			font-size: 0.44rem;
			margin-top: 0.5rem;
		}
		.fs-price-num {
			font-size: 2.45rem;
		}
		.fs-crates {
			gap: 0.14rem;
		}
		.fs-crate {
			width: 2.55rem;
			height: 3rem;
			padding: 0.15rem 0.1rem;
			gap: 0.02rem;
			border-width: 2px;
			box-shadow: 0 0.16rem 0 #8f5f33;
		}
		.fs-fruit {
			width: 1.06rem;
			height: 1.06rem;
		}
		.fs-register {
			width: 2.3rem;
			height: 3.35rem;
		}
		.fs-reg-top {
			left: 0.12rem;
			right: 0.12rem;
			top: 0.7rem;
			height: 0.86rem;
			border-width: 2px;
			border-radius: 0.35rem 0.35rem 0.15rem 0.15rem;
			gap: 0.1rem;
		}
		.fs-reg-top i {
			width: 0.24rem;
			height: 0.24rem;
		}
		.fs-reg-body {
			left: 0.04rem;
			right: 0.04rem;
			top: 1.46rem;
			height: 1.15rem;
			border-width: 2px;
		}
		.fs-reg-drawer {
			left: 0;
			right: 0;
			height: 0.82rem;
			border-width: 2px;
		}
		.fs-reg-bell {
			top: 0rem;
			width: 0.95rem;
			height: 0.85rem;
			border-width: 2px;
		}
		.fs-ding {
			top: -1.1rem;
			font-size: 0.5rem;
			padding: 0.04rem 0.3rem;
			border-width: 1.5px;
		}
		.fs-cards {
			gap: 0.65rem;
		}
		.fs-card {
			width: 4.1rem;
			height: 3.9rem;
			padding: 0.35rem 0.2rem 0.15rem;
			box-shadow:
				inset 0 0 0 0.18rem #fff4df,
				0 0.26rem 0 #8f5f33;
		}
		.fs-card-hole {
			top: 0.4rem;
			width: 0.34rem;
			height: 0.34rem;
		}
		.fs-card-num {
			font-size: 1.95rem;
		}
		.fs-tray {
			gap: 0.45rem;
			padding: 0.35rem 0.55rem 0.45rem;
			border-radius: 1rem;
		}
		.fs-coin-btn,
		.vm-coin-btn {
			width: 3.7rem;
			height: 3.7rem;
			padding: 0.2rem;
		}

		/* B mobile */
		.vm-stage {
			min-height: 24.5rem;
			padding: 0.65rem 0.4rem 0.75rem;
		}
		.vm-machine {
			padding: 0.45rem 0.5rem 0.5rem;
			gap: 0.34rem;
			border-radius: 1.6rem;
		}
		.vm-marquee {
			height: 1.7rem;
		}
		.vm-sign {
			font-size: 0.74rem;
		}
		.vm-bulbs {
			padding: 0 0.34rem;
		}
		.vm-bulb {
			width: 0.44rem;
			height: 0.44rem;
		}
		.vm-window {
			height: 5.5rem;
		}
		.vm-window-coin {
			width: 3.8rem;
			height: 3.8rem;
			margin-top: -0.7rem;
		}
		.vm-screen {
			width: 5.8rem;
			height: 3.9rem;
			margin-top: -0.65rem;
		}
		.vm-screen-word {
			font-size: 0.44rem;
		}
		.vm-screen-num {
			font-size: 2.35rem;
		}
		.vm-prize {
			width: 1.2rem;
			height: 1.2rem;
		}
		.vm-ribbon {
			top: 7.72rem;
			font-size: 1rem;
			padding: 0.08rem 0.7rem 0.12rem;
		}
		.vm-panel {
			height: 4rem;
		}
		.vm-keys,
		.vm-paypad {
			gap: 0.4rem;
		}
		.vm-key {
			width: 3.45rem;
			height: 3.25rem;
			border-radius: 0.7rem;
		}
		.vm-key-num {
			font-size: 1.65rem;
		}
		.vm-paypad .vm-coin-btn {
			width: 3.4rem;
			height: 3.4rem;
		}
		.vm-flap-row {
			height: 2.8rem;
			gap: 0.35rem;
		}
		.vm-capsule {
			width: 2.05rem;
			height: 2.05rem;
		}
		.vm-capsule-art {
			width: 1.35rem;
			height: 1.35rem;
		}
		.vm-slot {
			width: 1.15rem;
		}
		.vm-slot i {
			height: 1.05rem;
		}

		/* C mobile */
		.pb-stage {
			min-height: 24rem;
			padding: 0.55rem 0.35rem 0.7rem;
		}
		.pb-sun {
			top: 0.65rem;
			right: 0.8rem;
			width: 1.85rem;
			height: 1.85rem;
		}
		.pb-window {
			left: 0.7rem;
			top: 0.65rem;
			width: 3.3rem;
			height: 2.6rem;
		}
		.pb-tabletop {
			height: 8.4rem;
		}
		.pb-shelf-row {
			gap: 0.28rem;
			min-height: 11.4rem;
			padding-top: 0.1rem;
		}
		.pb-bunny {
			width: 3.7rem;
			height: 4.3rem;
			margin-bottom: 0.15rem;
		}
		.pb-shelf-board {
			left: -0.3rem;
			right: -0.3rem;
			height: 0.72rem;
			border-width: 2px;
		}
		.pb-jars {
			gap: 0.34rem;
			padding-top: 0.72rem;
		}
		.pb-jar {
			width: 3.8rem;
			height: 4.8rem;
			border-radius: 0.7rem 0.7rem 1rem 1rem;
			box-shadow:
				inset 0.26rem 0 0 rgba(255, 255, 255, 0.65),
				0 0.2rem 0 rgba(90, 60, 30, 0.14);
		}
		.pb-jar-lid {
			top: -0.72rem;
			width: 2.75rem;
			height: 0.68rem;
			border-width: 2px;
		}
		.pb-jar-num {
			font-size: 1.7rem;
		}
		.pb-shelf-piggy {
			padding-bottom: 0.72rem;
		}
		.pb-piggy-scene {
			gap: 0.26rem;
			padding-top: 0.85rem;
		}
		.pb-note {
			width: 2.75rem;
			height: 3.85rem;
			border-radius: 0.55rem;
			border-width: 2px;
		}
		.pb-note-pin {
			width: 0.55rem;
			height: 0.55rem;
			top: -0.3rem;
		}
		.pb-note small {
			font-size: 0.4rem;
		}
		.pb-note-num {
			font-size: 1.85rem;
		}
		.pb-piggy {
			width: 6.9rem;
			height: 5.1rem;
		}
		.pb-piggy-body {
			width: 6.65rem;
			height: 4.05rem;
			border-width: 2.5px;
		}
		.pb-piggy-ear {
			left: 0.85rem;
			top: -0.5rem;
			width: 1.1rem;
			height: 0.85rem;
			border-width: 2px;
		}
		.pb-piggy-eye {
			left: 1.4rem;
			top: 1.2rem;
			width: 0.34rem;
			height: 0.34rem;
		}
		.pb-piggy-snout {
			left: -0.34rem;
			top: 1.85rem;
			width: 1.2rem;
			height: 1.05rem;
			border-width: 2px;
		}
		.pb-piggy-slot {
			top: 0.42rem;
			width: 2.05rem;
			height: 0.42rem;
		}
		.pb-piggy-leg {
			bottom: -0.36rem;
			width: 1rem;
			height: 0.78rem;
			border-width: 2px;
		}
		.pb-piggy-leg.l {
			left: 0.95rem;
		}
		.pb-piggy-leg.r {
			right: 0.95rem;
		}
		.pb-piggy-tail {
			right: -0.34rem;
			top: 1.35rem;
			width: 0.58rem;
			height: 0.58rem;
			border-width: 2px;
		}
		.pb-check {
			top: 0.35rem;
			right: 0.3rem;
			width: 1.75rem;
			height: 1.75rem;
			font-size: 1rem;
		}
		.pb-table {
			padding-top: 0.55rem;
		}
		.pb-tray {
			gap: 0.42rem;
			padding: 0.45rem 0.55rem 0.5rem;
			border-radius: 1rem;
		}
		.pb-tray-cap {
			top: -0.6rem;
			left: 0.55rem;
			font-size: 0.48rem;
			border-width: 1.5px;
		}
		.pb-source-coin {
			width: 4.4rem;
			height: 4.4rem;
		}
		.pb-coin-btn {
			width: 3.65rem;
			height: 3.65rem;
			padding: 0.2rem;
		}
		.pb-drag-ghost {
			width: 4rem;
			height: 4rem;
			margin: -2rem 0 0 -2rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-tab,
		.proto-switcher-arrow,
		.mc-pip,
		.mc-helper,
		.mc-opt,
		.fs-sun,
		.fs-cloud,
		.fs-big-coin,
		.fs-bunny,
		.fs-reg-bell,
		.fs-ding,
		.fs-check,
		.vm-bulb,
		.vm-machine,
		.vm-window-coin,
		.vm-capsule,
		.vm-ribbon,
		.vm-check,
		.vm-flap-door,
		.pb-sun,
		.pb-bunny,
		.pb-jar,
		.pb-coin-btn,
		.pb-source-coin,
		.pb-piggy-body,
		.pb-piggy-slot,
		.pb-jar-shine,
		.pb-piggy-shine,
		.pb-check,
		.pb-drag-ghost,
		.mc-spark {
			animation: none !important;
			transition: none !important;
		}
		.mc-burst {
			display: none;
		}
	}
</style>
