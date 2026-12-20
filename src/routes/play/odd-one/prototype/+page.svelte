<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Odd one out redesign, round 1 (mechanics).
	 * Three genuinely different mechanics over the same four demo boards
	 * (mirroring ODD_LEVELS levels 1, 4, 7 and 10):
	 *   A Odd-one picnic (op-) — sunny gingham picnic, wooden plates, shared bunny.
	 *   B Toy shelf (ts-) — sunny playroom shelf with wooden toy tiles.
	 *   C Detective magnifier (dm-) — cozy study corkboard + magnifying glass.
	 * Shared art only: FruitArt (cards, tray, win), ShapeArt (cards),
	 * BunnyFace (cards + shared happy bunny), Confetti. No new messages/art keys.
	 * Never merged.
	 */
	import { onDestroy } from 'svelte';
	import { page } from '$app/state';
	import { getLocale, localizeHref, locales } from '#lib/paraglide/runtime.js';
	import { m } from '#lib/paraglide/messages.js';
	import type { ColorId, ShapeId } from '#lib/color-shapes.js';
	import type { FruitId } from '#lib/count-fruit.js';
	import type { EmotionId } from '#lib/feelings.js';
	import { closePartner, isOddCard, type OddBoard, type OddCard } from '#lib/odd-one.js';
	import {
		DEMO_BOARDS,
		DEMO_FRUITS,
		PROTOTYPE_KEYS,
		PROTOTYPE_MECHANICS,
		TOTAL_DEMO_BOARDS,
		cardArtKey,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type DemoOddBoard,
		type PrototypeMechanic,
		type PrototypeMechanicKey
	} from '#lib/odd-one-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';
	import ShapeArt from '#lib/components/ShapeArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const PIP_DELAY_MS = 140;
	const WRONG_MS = 900;
	const SPARKS = [
		{ x: '-2.1rem', y: '-1.5rem', r: '-28deg', d: 0 },
		{ x: '1.9rem', y: '-1.7rem', r: '22deg', d: 40 },
		{ x: '-2rem', y: '1.25rem', r: '16deg', d: 80 },
		{ x: '2.1rem', y: '1.15rem', r: '-22deg', d: 30 },
		{ x: '0.2rem', y: '-2.2rem', r: '12deg', d: 70 },
		{ x: '-0.3rem', y: '2rem', r: '-12deg', d: 55 }
	] as const;

	const HELPER: Record<
		PrototypeMechanicKey,
		{ idle: string; good: (board: DemoOddBoard) => string; wrong: string }
	> = {
		A: {
			idle: 'Tap the picture on the picnic plate that is different from the other three.',
			good: (b) => `Yes! The ${b.oddKey} picture is the odd one out — bunny hops with joy!`,
			wrong: 'Oops! That picture matches the other three. Try again!'
		},
		B: {
			idle: 'Tap the odd toy tile on the shelf.',
			good: (b) => `Yes! The ${b.oddKey} tile is the odd toy out — bunny hops with joy!`,
			wrong: 'Oops! That toy matches the other three. Try again!'
		},
		C: {
			idle: "Tap the picture that doesn't belong with the others.",
			good: (b) => `Yes! The magnifier found the ${b.oddKey} card!`,
			wrong: 'Oops! That picture belongs with the other three. Try again!'
		}
	};

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/odd-one', { locale }));

	// ── Shared round state (all three mechanics use the same four demo boards) ─
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<string | null>(null);
	let wrongId = $state<string | null>(null);
	let misses = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct');
	const wrongActive = $derived(feedback === 'wrong');
	const promptText = $derived(m.odd_prompt());
	const helperText = $derived.by(() => {
		const copy = HELPER[iteration];
		if (correct) return copy.good(current);
		if (wrongActive) return copy.wrong;
		return copy.idle;
	});

	let alive = true;
	const timers = new Set<ReturnType<typeof setTimeout>>();

	function later(ms: number, fn: () => void): void {
		const timer = setTimeout(() => {
			timers.delete(timer);
			if (alive) fn();
		}, ms);
		timers.add(timer);
	}

	function clearTimers(): void {
		for (const timer of timers) clearTimeout(timer);
		timers.clear();
	}

	function isReduced(): boolean {
		return (
			typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		);
	}

	function start(): void {
		clearTimers();
		board = 0;
		pips = [false, false, false];
		done = false;
		feedback = null;
		picked = null;
		wrongId = null;
		misses = 0;
	}

	function fillPip(index: number): void {
		pips = pips.map((on, slot) => (slot === index ? true : on));
	}

	function pick(card: OddCard): void {
		if (!alive || done || feedback !== null) return;
		if (isOddCard(current, card)) {
			picked = card.key;
			wrongId = null;
			feedback = 'correct';
			if (isReduced()) fillPip(board);
			else later(PIP_DELAY_MS, () => fillPip(board));
			later(ADVANCE_MS, () => {
				fillPip(board);
				feedback = null;
				picked = null;
				wrongId = null;
				if (board + 1 >= DEMO_BOARDS.length) {
					done = true;
				} else {
					board += 1;
				}
			});
		} else {
			picked = card.key;
			wrongId = card.id;
			feedback = 'wrong';
			misses += 1;
			later(WRONG_MS, () => {
				feedback = null;
				picked = null;
				wrongId = null;
			});
		}
	}

	// ── Switcher ────────────────────────────────────────────────────────────
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) iteration = key;
		start();
		if (typeof window === 'undefined') return;
		const url = new URL(window.location.href);
		url.searchParams.set('variant', key);
		window.history.replaceState(window.history.state, '', url.toString());
	}

	function cycleVariant(delta: number): void {
		const index = PROTOTYPE_KEYS.indexOf(iteration);
		const next = PROTOTYPE_KEYS[(index + delta + PROTOTYPE_KEYS.length) % PROTOTYPE_KEYS.length];
		goVariant(next);
	}

	function onSwitcherKey(event: KeyboardEvent): void {
		if (!SHOW_SWITCHER) return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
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
		clearTimers();
	});

	// ── Copy + state panel ──────────────────────────────────────────────────
	function boardSummary(b: DemoOddBoard): string {
		const common = b.cards.find((card) => !isOddCard(b, card))?.key ?? '';
		const partner = closePartner(b.kind, common);
		const closeText =
			partner === b.oddKey
				? `close → ${partner}`
				: partner
					? `open (look-alike ${partner} not used)`
					: 'open';
		return `Board ${b.id} Level ${b.level} / ${b.kind} / ${closeText} / 3 ${common} + 1 ${b.oddKey} → odd ${b.oddKey}`;
	}

	const statePanel = $derived.by(() => ({
		board: done
			? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
			: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
		equation: done ? '—' : `${current.kind} · 3 + 1`,
		progressLabel: active.progressLabel,
		progress: done ? '—' : correct ? '1 / 1' : '0 / 1',
		choice:
			correct && picked !== null
				? `Picked ${picked} ✓`
				: wrongActive && picked !== null
					? `Picked ${picked} · not the odd one`
					: '—',
		result: done ? 'done' : (feedback ?? 'idle'),
		misses
	}));
</script>

{#snippet sparks(extra: string)}
	<span class="odd-burst {extra}" aria-hidden="true">
		{#each SPARKS as spark, index (index)}
			<i
				class="odd-spark"
				style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
			></i>
		{/each}
	</span>
{/snippet}

{#snippet cardArt(target: OddBoard, key: string, i: number, happy: boolean)}
	{#if target.kind === 'fruit'}
		<FruitArt fruit={key as FruitId} {happy} {i} />
	{:else if target.kind === 'color'}
		<ShapeArt shape={target.shape} color={key as ColorId} {happy} {i} />
	{:else if target.kind === 'shape'}
		<ShapeArt shape={key as ShapeId} color={target.color} {happy} {i} />
	{:else}
		<BunnyFace emotion={key as EmotionId} {i} />
	{/if}
{/snippet}

{#snippet donePanel(cfg: PrototypeMechanic)}
	<div class="proto-done odd-done" data-mechanic={cfg.key}>
		<Confetti />
		<div class="odd-win-art" aria-hidden="true">
			<span class="odd-win-cue"><FruitArt fruit="apple" i={0} /></span>
			<span class="odd-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
		</div>
		<h2>{cfg.doneTitle}</h2>
		<p>{cfg.doneSubtitle}</p>
		<div class="odd-win-stars" aria-hidden="true">
			<span>★</span><span>★</span><span>★</span>
		</div>
		<button class="btn" type="button" onclick={start}>Play again</button>
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Odd one out redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Odd one out — mechanics</h1>
		<p>
			Learning goal: <strong>{m.odd_desc()}</strong> Existing shape: four picture cards — three the
			same and one different — with the localized prompt <code>odd_prompt</code>
			(<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>odd_hint</code>
			(<strong class="proto-hint">“{m.odd_hint()}”</strong>). <code>ODD_LEVELS</code> sets the
			<code>kind</code> (<code>fruit</code>, <code>color</code>, <code>shape</code>,
			<code>feeling</code>), pool, <code>close</code> look-alike flag and shared
			<code>color</code>/<code>shape</code>;
			<code>makeBoards</code> shuffles 3 matching cards + 1 odd card picked through
			<code>closePartner</code> on close levels (and away from it on open levels), and
			<code>isOddCard</code> checks the tap. This round prototypes three genuinely different
			mechanics over the same four demo boards mirroring the level ladder (levels 1, 4, 7, 10) and
			validated against <code>ODD_LEVELS</code>/<code>closePartner</code>: {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}{boardSummary(b)}{/each}.
			<strong>A Odd-one picnic</strong>
			— a sunny gingham picnic blanket with a basket, flowers, hills, sun and the shared bunny; the four
			picture cards sit on little round wooden plates in a 2×2 grid. Tap the odd picture: the plate hops
			up with a green ring, the other three glow honey with a <code>✓ same</code> badge, 6 sparks
			fly and bunny hops. <strong>B Toy shelf</strong>
			— a sunny playroom wall with a window, a toy shelf with plant, blocks, ball and books, a rug and
			bunny; the four picture cards are wooden toy tiles standing on the shelf (row of 4 on desktop, 2×2
			on mobile). Tap the odd toy: its tile glows green and lifts, the other three glow honey with
			<code>✓ same</code>, 6 sparks fly and bunny hops. <strong>C Detective magnifier</strong>
			— a cozy study with wooden desk, warm lamp, plant, books and a shared bunny detective; the four
			picture cards are pinned to a corkboard/clothesline. Tap the picture that doesn't belong: a magnifying
			glass focuses on the odd card with a green ring, the other three pulse honey with
			<code>✓ same</code>, 6 sparks fly and bunny hops. Every right answer gives localized
			<code>correctTap</code> “{m.correctTap()}” (<code>.feedback.good</code>), 6 sparks, a 1040 ms
			honey-pip hold (the hold pip waits empty, then fills, and the board advances when the hold
			ends); every wrong answer gives localized <code>tryAgain</code> “{m.tryAgain()}” (<code>
				.feedback.retry
			</code>) with a coral wobble and a 900 ms lock on the cards (no fail state, misses counted).
			The 4th-board win card shows <code>&lt;Confetti /&gt;</code> (skipped under reduced motion),
			realistic apple + watermelon in a dashed frame, 3 stars and Play again. Shared art only:
			<code>FruitArt</code>, <code>ShapeArt</code>, <code>BunnyFace</code> and <code>Confetti</code> —
			existing shared components and art keys, no new art keys or messages in this mechanics round. Play
			all three, then pick one.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Odd one out mechanics">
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
				<h2 class="proto-title">{m.odd_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<div class="pips odd-pips" aria-hidden="true">
					{#each pips as on, index (index)}
						<span class="pip odd-pip" class:full={on}></span>
					{/each}
				</div>
				<p class="odd-prompt">{promptText}</p>
				<p class="odd-hint">{m.odd_hint()}</p>
				<p class="odd-helper" class:good={correct} class:retry={wrongActive}>{helperText}</p>
			{/if}

			{#if iteration === 'A'}
				<!-- ── A — Odd-one picnic ────────────────────────────────────── -->
				<div
					class="odd-stage op-stage"
					data-mechanic="A"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-odd={current.oddKey}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="op-scene" aria-hidden="true">
							<span class="op-sun"></span>
							<span class="op-cloud c1"></span>
							<span class="op-cloud c2"></span>
							<span class="op-hill h1"></span>
							<span class="op-hill h2"></span>
							<span class="op-flower f1"></span>
							<span class="op-flower f2"></span>
							<span class="op-flower f3"></span>
						</div>
						<div class="op-picnic">
							<div class="op-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="op-basket" aria-hidden="true">
								<span class="op-basket-handle"></span>
								<span class="op-apple a1"></span>
								<span class="op-apple a2"></span>
								<span class="op-basket-cloth"></span>
								<span class="op-basket-body"></span>
							</div>
							<div class="op-blanket">
								<div class="op-plates" role="group" aria-label={promptText}>
									{#each current.cards as card, i (card.id)}
										{@const isOdd = isOddCard(current, card)}
										<button
											type="button"
											class="odd-card op-card"
											class:odd={isOdd}
											class:same={!isOdd}
											class:match={correct && !isOdd}
											class:good={correct && isOdd}
											class:wrong={wrongActive && card.id === wrongId}
											data-key={card.key}
											data-id={card.id}
											data-odd={isOdd ? 'true' : 'false'}
											data-art={cardArtKey(current, card.key)}
											disabled={feedback !== null}
											aria-label={card.key}
											onclick={() => pick(card)}
										>
											<span class="odd-art">
												{@render cardArt(current, card.key, i, correct && isOdd)}
											</span>
											{#if correct && !isOdd}
												<span class="odd-same" aria-hidden="true">✓ same</span>
											{/if}
											{#if correct && isOdd}
												{@render sparks('op-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
						</div>
					{/if}
				</div>
			{:else if iteration === 'B'}
				<!-- ── B — Toy shelf ─────────────────────────────────────────── -->
				<div
					class="odd-stage ts-stage"
					data-mechanic="B"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-odd={current.oddKey}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="ts-scene" aria-hidden="true">
							<span class="ts-window"><i class="ts-window-sun"></i></span>
							<span class="ts-rug"></span>
							<span class="ts-moon-mobile"><i></i><i></i><i></i></span>
						</div>
						<div class="ts-room">
							<div class="ts-bunny" class:hop={correct} aria-hidden="true">
								<BunnyFace emotion="happy" i={board} />
							</div>
							<div class="ts-shelf">
								<div class="ts-toys" aria-hidden="true">
									<span class="ts-plant">
										<i class="ts-leaf l1"></i>
										<i class="ts-leaf l2"></i>
										<i class="ts-leaf l3"></i>
										<i class="ts-pot"></i>
									</span>
									<span class="ts-blocks">
										<i class="b1"></i><i class="b2"></i><i class="b3"></i>
									</span>
									<span class="ts-ball"></span>
									<span class="ts-books"><i></i><i></i></span>
								</div>
								<div class="ts-tiles" role="group" aria-label={promptText}>
									{#each current.cards as card, i (card.id)}
										{@const isOdd = isOddCard(current, card)}
										<button
											type="button"
											class="odd-card ts-card"
											class:odd={isOdd}
											class:same={!isOdd}
											class:match={correct && !isOdd}
											class:good={correct && isOdd}
											class:wrong={wrongActive && card.id === wrongId}
											data-key={card.key}
											data-id={card.id}
											data-odd={isOdd ? 'true' : 'false'}
											data-art={cardArtKey(current, card.key)}
											disabled={feedback !== null}
											aria-label={card.key}
											onclick={() => pick(card)}
										>
											<span class="odd-art">
												{@render cardArt(current, card.key, i, correct && isOdd)}
											</span>
											{#if correct && !isOdd}
												<span class="odd-same" aria-hidden="true">✓ same</span>
											{/if}
											{#if correct && isOdd}
												{@render sparks('ts-burst')}
											{/if}
										</button>
									{/each}
								</div>
								<div class="ts-plank" aria-hidden="true"></div>
							</div>
						</div>
					{/if}
				</div>
			{:else}
				<!-- ── C — Detective magnifier ──────────────────────────────── -->
				<div
					class="odd-stage dm-stage"
					data-mechanic="C"
					data-phase={done ? 'done' : 'answer'}
					data-board={board + 1}
					data-kind={current.kind}
					data-odd={current.oddKey}
					data-feedback={done ? '' : (feedback ?? '')}
				>
					{#if done}
						{@render donePanel(active)}
					{:else}
						<div class="dm-scene" aria-hidden="true">
							<span class="dm-lamp-glow"></span>
							<span class="dm-dust d1"></span>
							<span class="dm-dust d2"></span>
						</div>
						<div class="dm-room">
							<div class="dm-bunny" class:hop={correct} aria-hidden="true">
								<span class="dm-hat"></span>
								<span class="dm-bunny-art"><BunnyFace emotion="happy" i={board} /></span>
							</div>
							<div class="dm-board">
								<span class="dm-line" aria-hidden="true"></span>
								<div class="dm-cards" role="group" aria-label={promptText}>
									{#each current.cards as card, i (card.id)}
										{@const isOdd = isOddCard(current, card)}
										<button
											type="button"
											class="odd-card dm-card"
											class:odd={isOdd}
											class:same={!isOdd}
											class:match={correct && !isOdd}
											class:good={correct && isOdd}
											class:wrong={wrongActive && card.id === wrongId}
											data-key={card.key}
											data-id={card.id}
											data-odd={isOdd ? 'true' : 'false'}
											data-art={cardArtKey(current, card.key)}
											disabled={feedback !== null}
											aria-label={card.key}
											onclick={() => pick(card)}
										>
											<span class="odd-art">
												{@render cardArt(current, card.key, i, correct && isOdd)}
											</span>
											{#if correct && !isOdd}
												<span class="odd-same" aria-hidden="true">✓ same</span>
											{/if}
											{#if correct && isOdd}
												<span class="dm-glass" aria-hidden="true"></span>
												{@render sparks('dm-burst')}
											{/if}
										</button>
									{/each}
								</div>
							</div>
							<div class="dm-desk" aria-hidden="true">
								<span class="dm-lamp">
									<i class="dm-lamp-shade"></i>
									<i class="dm-lamp-stem"></i>
									<i class="dm-lamp-base"></i>
								</span>
								<span class="dm-books"><i></i><i></i><i></i></span>
								<span class="dm-plant">
									<i class="dm-leaf l1"></i>
									<i class="dm-leaf l2"></i>
									<i class="dm-leaf l3"></i>
									<i class="dm-pot"></i>
								</span>
								<span class="dm-desk-plank"></span>
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if !done}
				<p
					class="feedback odd-feedback"
					class:good={correct}
					class:retry={wrongActive}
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

	<section class="proto-tray" aria-label="Shared art in Odd one out">
		<h2>
			Shared art reused
			<small>
				10 approved realistic <code>fruit.*</code> stickers fill the tray and the apple + watermelon
				win card; <code>FruitArt</code>, <code>ShapeArt</code> and the shared <code>BunnyFace</code>
				(including <code>face.happy</code>) render the cards and scenes — no new art keys or
				messages in this mechanics round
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
		<span class="proto-switcher-tabs">
			{#each PROTOTYPE_MECHANICS as item (item.key)}
				<button
					class="proto-switcher-tab"
					class:active={iteration === item.key}
					type="button"
					data-variant={item.key}
					aria-label={`Variant ${item.key}: ${item.label}`}
					aria-pressed={iteration === item.key}
					onclick={() => goVariant(item.key)}
				>
					{item.key}
				</button>
			{/each}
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
	/* ── Shell ─────────────────────────────────────────────────────────────── */
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 3.8rem;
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
		font: inherit;
		min-width: 0;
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
		line-height: 1.42;
	}

	.odd-pips {
		margin: 0.45rem 0 0.35rem;
	}

	.odd-pips .odd-pip {
		width: 1.15rem;
		height: 1.15rem;
		transition:
			background-color 180ms ease,
			border-color 180ms ease,
			transform 180ms ease;
	}

	.odd-pips .odd-pip.full {
		transform: scale(1.12);
	}

	.odd-prompt {
		margin: 0.55rem 0 0;
		text-align: center;
		font-size: 1.5rem;
		font-weight: 800;
		color: var(--ink);
		line-height: 1.25;
	}

	.odd-hint {
		margin: 0.25rem 0 0;
		text-align: center;
		font-size: 0.92rem;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.odd-helper {
		margin: 0.35rem auto 0;
		max-width: 32rem;
		text-align: center;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.35;
		padding: 0.35rem 0.75rem;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		border: 2px solid #f3ddb9;
	}

	.odd-helper.good {
		background: #eef9ea;
		color: #2d6b32;
		border-color: #a8d9a0;
	}

	.odd-helper.retry {
		background: #fdecea;
		color: #b93a34;
		border-color: #f2b5af;
	}

	.odd-stage {
		position: relative;
		margin-top: 0.75rem;
		border-radius: 1.35rem;
		border: 2px solid #efdcc0;
		overflow: hidden;
		background: #fff9ee;
	}

	.odd-feedback {
		margin-top: 0.35rem;
		min-height: 2.3rem;
	}

	/* ── Shared picture cards + feedback rings ─────────────────────────────── */
	.odd-card {
		position: relative;
		display: grid;
		place-items: center;
		padding: 0;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
		background: none;
		border: 0;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
		transition: transform 160ms ease;
	}

	.odd-card:disabled {
		cursor: default;
	}

	.odd-card:focus-visible {
		outline: 3px solid var(--sky);
		outline-offset: 3px;
	}

	.odd-art {
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.odd-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.odd-card.match {
		box-shadow:
			0 0 0 0.28rem #f5a623,
			0 0 0 0.54rem rgba(245, 166, 35, 0.3),
			0 0.45rem 0.85rem rgba(140, 90, 20, 0.18);
		animation: odd-match-glow 900ms ease-in-out infinite alternate;
	}

	.odd-card.good {
		box-shadow:
			0 0 0 0.3rem #5da85f,
			0 0 0 0.62rem rgba(93, 168, 95, 0.32),
			0 0.5rem 1rem rgba(40, 100, 50, 0.2);
	}

	.odd-card.wrong {
		border-color: #e4574f;
		box-shadow:
			0 0 0 0.3rem #e4574f,
			0 0 0 0.6rem rgba(228, 87, 79, 0.25),
			0 0.45rem 0.85rem rgba(140, 40, 35, 0.18);
		animation: odd-wobble 460ms ease;
	}

	.odd-same {
		position: absolute;
		left: 50%;
		bottom: -0.5rem;
		transform: translateX(-50%);
		z-index: 6;
		padding: 0.1rem 0.42rem;
		border-radius: 999px;
		background: #f5a623;
		color: #4a2c14;
		border: 2px solid #fff8ea;
		font-size: 0.6rem;
		font-weight: 800;
		line-height: 1.35;
		letter-spacing: 0.01em;
		white-space: nowrap;
		pointer-events: none;
		box-shadow: 0 0.15rem 0.4rem rgba(120, 75, 20, 0.25);
		animation: odd-badge-pop 280ms cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}

	.odd-burst {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0;
		height: 0;
		display: block;
		pointer-events: none;
		z-index: 7;
	}

	.odd-spark {
		position: absolute;
		left: -0.22rem;
		top: -0.22rem;
		width: 0.44rem;
		height: 0.44rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px #fff8ea;
		animation: odd-spark-fly 640ms ease-out var(--delay, 0ms) both;
	}

	.odd-spark:nth-child(2n) {
		background: #e4574f;
	}

	.odd-spark:nth-child(3n) {
		background: #5aa9e6;
	}

	/* ── A — Odd-one picnic ────────────────────────────────────────────────── */
	.op-stage {
		background: linear-gradient(#c9ecff 0%, #eafaff 44%, #bfe79b 44%, #96d077 100%);
	}

	.op-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}

	.op-sun {
		position: absolute;
		top: 1rem;
		right: 1.35rem;
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #ffe88f, #f7c948);
		box-shadow: 0 0 0 0.55rem rgba(255, 224, 130, 0.4);
		animation: odd-sun-pulse 4.2s ease-in-out infinite;
	}

	.op-cloud {
		position: absolute;
		width: 4.6rem;
		height: 1.35rem;
		border-radius: 999px;
		background: #ffffff;
		opacity: 0.9;
		animation: odd-cloud-drift 7s ease-in-out infinite alternate;
	}

	.op-cloud::before,
	.op-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.op-cloud::before {
		width: 1.9rem;
		height: 1.9rem;
		top: -0.75rem;
		left: 0.7rem;
	}

	.op-cloud::after {
		width: 1.35rem;
		height: 1.35rem;
		top: -0.45rem;
		right: 0.8rem;
	}

	.op-cloud.c1 {
		top: 1.1rem;
		left: 26%;
	}

	.op-cloud.c2 {
		top: 2rem;
		right: 24%;
		transform: scale(0.8);
		animation-delay: -2.4s;
	}

	.op-hill {
		position: absolute;
		bottom: -3.2rem;
		border-radius: 50%;
	}

	.op-hill.h1 {
		left: -3rem;
		width: 15rem;
		height: 7rem;
		background: #a8dc86;
	}

	.op-hill.h2 {
		right: -3.4rem;
		width: 16rem;
		height: 6.4rem;
		background: #8ccb6d;
	}

	.op-flower {
		position: absolute;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: radial-gradient(circle, #f5a623 0 30%, #ffffff 32% 62%, transparent 64%);
		animation: odd-flower-sway 3.2s ease-in-out infinite;
	}

	.op-flower.f1 {
		bottom: 0.85rem;
		left: 0.9rem;
	}

	.op-flower.f2 {
		bottom: 0.55rem;
		left: 2.6rem;
		animation-delay: -1.1s;
	}

	.op-flower.f3 {
		bottom: 0.75rem;
		right: 1.1rem;
		animation-delay: -2s;
	}

	.op-picnic {
		position: relative;
		z-index: 1;
		padding: 4.5rem 0.85rem 1rem;
	}

	.op-bunny {
		position: absolute;
		top: 0.45rem;
		left: 1rem;
		width: 4.2rem;
		height: 4.2rem;
		transform-origin: 50% 100%;
	}

	.op-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.op-bunny.hop {
		animation: odd-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.op-basket {
		position: absolute;
		top: 1rem;
		right: 1.1rem;
		width: 4.6rem;
		height: 3.4rem;
	}

	.op-basket-handle {
		position: absolute;
		left: 0.55rem;
		top: -0.62rem;
		width: 3.5rem;
		height: 2.5rem;
		border: 0.3rem solid #b97c42;
		border-bottom: 0;
		border-radius: 50% 50% 0 0 / 100% 100% 0 0;
	}

	.op-basket-cloth {
		position: absolute;
		left: 0.08rem;
		right: 0.08rem;
		top: 0.28rem;
		height: 0.8rem;
		border-radius: 0.4rem;
		background:
			radial-gradient(circle at 0.3rem 0.3rem, #ffffff 0 0.11rem, transparent 0.13rem) 0 0 / 0.6rem
				0.6rem,
			#e4574f;
		border: 0.12rem solid #c8433c;
		z-index: 2;
	}

	.op-basket-body {
		position: absolute;
		left: 0;
		right: 0;
		top: 0.62rem;
		bottom: 0;
		border-radius: 0.45rem 0.45rem 1rem 1rem;
		border: 0.18rem solid #8f5a2b;
		background: repeating-linear-gradient(90deg, #c98a4e 0 0.4rem, #b2743a 0.4rem 0.8rem);
		box-shadow: inset 0 0.28rem 0 rgba(255, 255, 255, 0.16);
	}

	.op-apple {
		position: absolute;
		top: -0.05rem;
		width: 0.92rem;
		height: 0.92rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #ff8a7d, #e4574f);
		border: 0.1rem solid #c8433c;
		z-index: 1;
	}

	.op-apple.a1 {
		left: 0.95rem;
	}

	.op-apple.a2 {
		right: 0.9rem;
		top: -0.16rem;
	}

	.op-blanket {
		position: relative;
		max-width: 22rem;
		margin: 0 auto;
		padding: 0.95rem 0.8rem 1.15rem;
		border-radius: 1.4rem;
		border: 0.28rem solid #e4574f;
		background:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.26) 0 0.9rem, transparent 0.9rem 1.8rem),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.26) 0 0.9rem, transparent 0.9rem 1.8rem),
			#fff7ec;
		box-shadow: 0 0.6rem 1rem rgba(90, 60, 20, 0.18);
	}

	.op-plates {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.8rem;
		max-width: 18rem;
		margin: 0 auto;
		justify-items: center;
	}

	.op-card {
		width: 100%;
		max-width: 8.2rem;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 0.3rem solid #b97c42;
		background: radial-gradient(
			circle at 35% 28%,
			#fbe7c2 0%,
			#efd09c 45%,
			#d9a767 78%,
			#c08a4d 100%
		);
		box-shadow:
			0 0.32rem 0 #9c6632,
			0 0.6rem 0.9rem rgba(90, 55, 20, 0.25),
			inset 0 0 0 0.22rem rgba(255, 250, 235, 0.65);
	}

	.op-card:hover:not(:disabled) {
		transform: translateY(-0.15rem) rotate(-1.2deg);
	}

	.op-card .odd-art {
		width: 62%;
		height: 62%;
	}

	.op-card.good {
		animation: op-plate-hop 660ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.op-card.wrong {
		animation: odd-wobble 460ms ease;
	}

	/* ── B — Toy shelf ─────────────────────────────────────────────────────── */
	.ts-stage {
		background: linear-gradient(#fff3d9 0%, #ffe9c4 62%, #ecc998 62%, #e2b983 100%);
	}

	.ts-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.38) 0 1.7rem,
			transparent 1.7rem 3.4rem
		);
	}

	.ts-window {
		position: absolute;
		top: 0.75rem;
		right: 1rem;
		width: 4.2rem;
		height: 3.5rem;
		border-radius: 0.7rem;
		border: 0.3rem solid #fffdf7;
		background: linear-gradient(#a9defc, #e8f8ff);
		box-shadow: 0 0.25rem 0.5rem rgba(120, 90, 50, 0.16);
		overflow: hidden;
	}

	.ts-window-sun {
		position: absolute;
		top: 0.5rem;
		right: 0.55rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: #f7c948;
		box-shadow: 0 0 0 0.25rem rgba(255, 224, 130, 0.45);
		animation: odd-sun-pulse 4s ease-in-out infinite;
	}

	.ts-window::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		width: 0.18rem;
		background: #fffdf7;
		transform: translateX(-50%);
	}

	.ts-moon-mobile {
		position: absolute;
		top: 0.55rem;
		left: 38%;
		width: 3.2rem;
		height: 2.4rem;
		border-top: 0.16rem solid #c9995f;
		border-radius: 50%;
		transform-origin: 50% 0;
		animation: odd-mobile-sway 3.8s ease-in-out infinite alternate;
	}

	.ts-moon-mobile i {
		position: absolute;
		top: 0;
		width: 0.16rem;
		height: 1.4rem;
		background: #c9995f;
		transform-origin: top center;
	}

	.ts-moon-mobile i::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -0.62rem;
		width: 0.72rem;
		height: 0.72rem;
		border-radius: 50%;
		background: #f5a623;
		transform: translateX(-50%);
	}

	.ts-moon-mobile i:nth-child(1) {
		left: 0.55rem;
		transform: rotate(14deg);
	}

	.ts-moon-mobile i:nth-child(2) {
		left: 1.55rem;
		height: 1.65rem;
	}

	.ts-moon-mobile i:nth-child(2)::after {
		background: #5aa9e6;
	}

	.ts-moon-mobile i:nth-child(3) {
		right: 0.55rem;
		transform: rotate(-14deg);
	}

	.ts-moon-mobile i:nth-child(3)::after {
		background: #9b7ed9;
	}

	.ts-rug {
		position: absolute;
		left: 50%;
		bottom: -1.5rem;
		width: 16rem;
		height: 4rem;
		transform: translateX(-50%);
		border-radius: 50%;
		border: 0.2rem solid #e08686;
		background: repeating-linear-gradient(90deg, #f4a3a3 0 0.75rem, #fff1e6 0.75rem 1.5rem);
		opacity: 0.8;
	}

	.ts-room {
		position: relative;
		z-index: 1;
		max-width: 32rem;
		margin: 0 auto;
		padding: 4.5rem 0.75rem 1.55rem;
	}

	.ts-bunny {
		position: absolute;
		top: 0.55rem;
		left: 0.9rem;
		width: 3.9rem;
		height: 3.9rem;
		z-index: 2;
		transform-origin: 50% 100%;
	}

	.ts-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.ts-bunny.hop {
		animation: odd-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.ts-shelf {
		position: relative;
		max-width: 28rem;
		margin: 0 auto;
		padding: 0.55rem 0.55rem 0;
		border: 0.22rem solid #c9995f;
		border-bottom: 0;
		border-radius: 1rem 1rem 0.2rem 0.2rem;
		background: linear-gradient(#f9e8cc, #edd3ab);
		box-shadow:
			0 0.5rem 1rem rgba(120, 80, 35, 0.15),
			inset 0 0.35rem 0 rgba(255, 255, 255, 0.5);
	}

	.ts-toys {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.5rem;
		height: 2.45rem;
		padding: 0 0.45rem;
		margin-bottom: 0.35rem;
		position: relative;
		z-index: 2;
	}

	.ts-plant {
		position: relative;
		width: 2.3rem;
		height: 2.4rem;
	}

	.ts-pot {
		position: absolute;
		left: 0.5rem;
		bottom: 0;
		width: 1.3rem;
		height: 0.95rem;
		border-radius: 0.15rem 0.15rem 0.5rem 0.5rem;
		background: linear-gradient(#e09b6c, #c97a4d);
		border: 0.1rem solid #a9623a;
	}

	.ts-leaf {
		position: absolute;
		left: 0.95rem;
		bottom: 0.8rem;
		width: 0.62rem;
		height: 1.3rem;
		border-radius: 50%;
		background: #5da85f;
		border: 0.08rem solid #4a8c4c;
		transform-origin: 50% 100%;
	}

	.ts-leaf.l1 {
		transform: rotate(-30deg);
	}

	.ts-leaf.l2 {
		transform: rotate(2deg) scale(1.12);
		background: #6cb86c;
	}

	.ts-leaf.l3 {
		transform: rotate(34deg);
	}

	.ts-blocks {
		position: relative;
		width: 2.4rem;
		height: 2.2rem;
	}

	.ts-blocks i {
		position: absolute;
		bottom: 0;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 0.22rem;
		border: 0.1rem solid rgba(74, 44, 42, 0.25);
		box-shadow: inset 0 0.15rem 0 rgba(255, 255, 255, 0.35);
	}

	.ts-blocks .b1 {
		left: 0;
		background: #e4574f;
	}

	.ts-blocks .b2 {
		left: 1.15rem;
		background: #5aa9e6;
	}

	.ts-blocks .b3 {
		left: 0.56rem;
		bottom: 1.05rem;
		background: #f2c230;
	}

	.ts-ball {
		width: 1.75rem;
		height: 1.75rem;
		margin-bottom: 0.2rem;
		border-radius: 50%;
		border: 0.16rem solid #fffdf7;
		background: radial-gradient(
			circle at 34% 30%,
			#ffd0cc 0 12%,
			#e4574f 14% 45%,
			#fff7ec 47% 68%,
			#5aa9e6 70%
		);
		box-shadow: 0 0.15rem 0.3rem rgba(90, 55, 20, 0.2);
	}

	.ts-books {
		position: relative;
		width: 2.7rem;
		height: 1.25rem;
	}

	.ts-books i {
		position: absolute;
		left: 0;
		height: 0.5rem;
		border-radius: 0.14rem;
		border: 0.08rem solid rgba(74, 44, 42, 0.25);
	}

	.ts-books i:nth-child(1) {
		bottom: 0;
		width: 2.7rem;
		background: #9b7ed9;
	}

	.ts-books i:nth-child(2) {
		bottom: 0.5rem;
		left: 0.22rem;
		width: 2.2rem;
		background: #5da85f;
	}

	.ts-tiles {
		position: relative;
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.42rem;
		align-items: end;
		padding: 0 0.15rem;
		z-index: 1;
	}

	.ts-card {
		z-index: 1;
		width: 100%;
		padding: 0.32rem 0.26rem 0.36rem;
		border-radius: 0.75rem 0.75rem 0.35rem 0.35rem;
		border: 0.22rem solid #b97c42;
		background: linear-gradient(#f7dfb7 0%, #ebc68f 55%, #d8a765 100%);
		box-shadow:
			inset 0 0 0 0.16rem rgba(255, 248, 230, 0.6),
			0 0.25rem 0.45rem rgba(90, 55, 20, 0.2);
	}

	.ts-card:hover:not(:disabled) {
		transform: translateY(-0.12rem);
	}

	.ts-card .odd-art {
		width: 100%;
		aspect-ratio: 1;
		padding: 0.16rem;
		border-radius: 0.55rem;
		border: 2px solid #ead6b4;
		background: #fffaf0;
	}

	.ts-card.good {
		animation: ts-tile-lift 660ms cubic-bezier(0.3, 1.4, 0.5, 1) both;
	}

	.ts-plank {
		height: 0.85rem;
		margin: 0 -0.55rem;
		border-radius: 0.3rem;
		background: linear-gradient(#b97c42, #935b29);
		box-shadow:
			0 0.3rem 0.5rem rgba(80, 45, 15, 0.25),
			inset 0 0.14rem 0 rgba(255, 220, 170, 0.35);
	}

	/* ── C — Detective magnifier ───────────────────────────────────────────── */
	.dm-stage {
		background: linear-gradient(#f7e7cf 0%, #f3dfc2 64%, #d9b58a 64%, #cfa676 100%);
	}

	.dm-scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		background:
			repeating-linear-gradient(90deg, rgba(160, 120, 80, 0.1) 0 2.1rem, transparent 2.1rem 4.2rem),
			linear-gradient(transparent 0 64%, rgba(120, 80, 40, 0.16) 64% 65%, transparent 65%);
	}

	.dm-lamp-glow {
		position: absolute;
		left: 50%;
		bottom: 0.2rem;
		width: 11rem;
		height: 6rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: radial-gradient(ellipse, rgba(255, 214, 110, 0.55), transparent 68%);
		animation: dm-lamp-pulse 3.6s ease-in-out infinite;
	}

	.dm-dust {
		position: absolute;
		width: 0.32rem;
		height: 0.32rem;
		border-radius: 50%;
		background: rgba(255, 240, 200, 0.85);
		animation: odd-dust-float 5.2s ease-in-out infinite alternate;
	}

	.dm-dust.d1 {
		top: 30%;
		left: 20%;
	}

	.dm-dust.d2 {
		top: 42%;
		right: 18%;
		animation-delay: -2.2s;
	}

	.dm-room {
		position: relative;
		z-index: 1;
		max-width: 32rem;
		margin: 0 auto;
		padding: 4.35rem 0.7rem 0.95rem;
	}

	.dm-bunny {
		position: absolute;
		top: 0.35rem;
		left: 0.95rem;
		width: 4rem;
		height: 4.3rem;
		z-index: 3;
		transform-origin: 50% 100%;
	}

	.dm-bunny-art {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dm-bunny-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.dm-bunny.hop {
		animation: odd-bunny-hop 640ms cubic-bezier(0.3, 1.5, 0.5, 1);
	}

	.dm-hat {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		z-index: 2;
		width: 2.7rem;
		height: 1.05rem;
		transform: translateX(-50%) rotate(-4deg);
		border-radius: 50% 50% 42% 42% / 70% 70% 30% 30%;
		background: linear-gradient(#b98a5a, #93673d);
		box-shadow: 0 0.14rem 0 #7c5631;
	}

	.dm-hat::before {
		content: '';
		position: absolute;
		left: -0.42rem;
		right: -0.42rem;
		bottom: 0.02rem;
		height: 0.28rem;
		border-radius: 999px;
		background: #855a34;
		transform: rotate(-3deg);
	}

	.dm-hat::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -0.2rem;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #7c5631;
		transform: translateX(-50%);
	}

	.dm-board {
		position: relative;
		padding: 1.45rem 0.75rem 1.05rem;
		border: 0.32rem solid #9a6a3a;
		border-radius: 1rem;
		background-color: #d9a86b;
		background-image:
			radial-gradient(rgba(120, 80, 35, 0.32) 0 0.09rem, transparent 0.12rem),
			radial-gradient(rgba(255, 235, 200, 0.36) 0 0.08rem, transparent 0.11rem);
		background-size:
			0.7rem 0.7rem,
			0.95rem 0.95rem;
		background-position:
			0 0,
			0.3rem 0.4rem;
		box-shadow:
			0 0.5rem 0.9rem rgba(70, 45, 20, 0.22),
			inset 0 0 0 0.2rem #e7bf8e,
			inset 0 0 0 0.55rem #c9955a;
	}

	.dm-line {
		position: absolute;
		top: 0.62rem;
		left: 0.9rem;
		right: 0.9rem;
		height: 0.16rem;
		border-radius: 999px;
		background: #8a5a3b;
		box-shadow: 0 0.1rem 0 rgba(255, 230, 190, 0.35);
	}

	.dm-cards {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.65rem;
		align-items: start;
		max-width: 28rem;
		margin: 0 auto;
	}

	.dm-card {
		width: 100%;
		padding: 0.5rem 0.35rem 0.45rem;
		border-radius: 0.85rem;
		border: 0.2rem solid #ecd9bd;
		background: #fffdf7;
		box-shadow: 0 0.3rem 0.6rem rgba(70, 45, 20, 0.24);
	}

	.dm-card::before {
		content: '';
		position: absolute;
		top: -0.78rem;
		left: 50%;
		z-index: 3;
		width: 0.42rem;
		height: 0.95rem;
		transform: translateX(-50%);
		border-radius: 0.2rem;
		border: 1px solid #8a5a2b;
		background: linear-gradient(#d9a15f, #a9753c);
	}

	.dm-card:hover:not(:disabled) {
		transform: translateY(-0.14rem) rotate(-1deg);
	}

	.dm-card .odd-art {
		width: 100%;
		aspect-ratio: 1;
		max-width: 5.2rem;
		margin: 0 auto;
	}

	.dm-card.good {
		animation: dm-card-focus 620ms ease both;
	}

	.dm-glass {
		position: absolute;
		left: 50%;
		top: 50%;
		z-index: 5;
		width: 108%;
		aspect-ratio: 1;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		border: 0.34rem solid #5da85f;
		background: radial-gradient(
			circle at 32% 28%,
			rgba(255, 255, 255, 0.85) 0 9%,
			rgba(255, 255, 255, 0.25) 11% 34%,
			rgba(190, 235, 250, 0.28) 36% 100%
		);
		box-shadow:
			0 0 0 0.18rem #fffdf7,
			0 0 0 0.42rem rgba(93, 168, 95, 0.35),
			0 0.5rem 0.9rem rgba(30, 80, 45, 0.28);
		pointer-events: none;
		animation: dm-focus 560ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
	}

	.dm-glass::after {
		content: '';
		position: absolute;
		right: -0.75rem;
		bottom: -1.1rem;
		width: 0.62rem;
		height: 2.6rem;
		border-radius: 0.4rem;
		border: 0.12rem solid #5c3a1d;
		background: linear-gradient(#9a6a3a, #6f4724);
		transform: rotate(-42deg);
		transform-origin: top center;
	}

	.dm-desk {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1.15rem;
		max-width: 24rem;
		height: 4.5rem;
		margin: 0.85rem auto 0;
		padding-bottom: 0.8rem;
	}

	.dm-desk-plank {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 0.8rem;
		border-radius: 0.4rem;
		background: linear-gradient(#b0763f, #8a5628);
		box-shadow:
			0 0.35rem 0.6rem rgba(60, 35, 10, 0.3),
			inset 0 0.15rem 0 rgba(255, 220, 170, 0.3);
	}

	.dm-lamp {
		position: relative;
		width: 3.4rem;
		height: 3.6rem;
	}

	.dm-lamp-shade {
		position: absolute;
		left: 0.8rem;
		top: 0;
		z-index: 1;
		width: 2.3rem;
		height: 1.15rem;
		border-radius: 0.3rem 0.3rem 0.15rem 0.15rem;
		background: linear-gradient(#f7b749, #e08a12);
		clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%);
	}

	.dm-lamp-stem {
		position: absolute;
		left: 1.62rem;
		top: 1.05rem;
		width: 0.18rem;
		height: 2.05rem;
		background: #8a5a3b;
	}

	.dm-lamp-base {
		position: absolute;
		left: 0.95rem;
		bottom: 0;
		width: 1.6rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #8a5a3b;
	}

	.dm-books {
		position: relative;
		width: 3.1rem;
		height: 2rem;
	}

	.dm-books i {
		position: absolute;
		left: 0;
		height: 0.58rem;
		border-radius: 0.16rem;
		border: 0.08rem solid rgba(74, 44, 42, 0.28);
		box-shadow: inset 0 0.1rem 0 rgba(255, 255, 255, 0.25);
	}

	.dm-books i:nth-child(1) {
		bottom: 0;
		width: 3.1rem;
		background: #e4574f;
	}

	.dm-books i:nth-child(2) {
		bottom: 0.56rem;
		left: 0.16rem;
		width: 2.6rem;
		background: #5aa9e6;
	}

	.dm-books i:nth-child(3) {
		bottom: 1.12rem;
		left: 0.34rem;
		width: 2.3rem;
		background: #5da85f;
	}

	.dm-plant {
		position: relative;
		width: 2.3rem;
		height: 2.9rem;
	}

	.dm-pot {
		position: absolute;
		left: 0.45rem;
		bottom: 0;
		width: 1.4rem;
		height: 1.05rem;
		border-radius: 0.15rem 0.15rem 0.5rem 0.5rem;
		background: linear-gradient(#e09b6c, #c97a4d);
		border: 0.1rem solid #a9623a;
	}

	.dm-leaf {
		position: absolute;
		left: 0.95rem;
		bottom: 0.9rem;
		width: 0.68rem;
		height: 1.55rem;
		border-radius: 50%;
		background: #5da85f;
		border: 0.08rem solid #4a8c4c;
		transform-origin: 50% 100%;
		animation: odd-flower-sway 3.4s ease-in-out infinite;
	}

	.dm-leaf.l1 {
		transform: rotate(-32deg);
	}

	.dm-leaf.l2 {
		transform: rotate(2deg) scale(1.14);
		background: #6cb86c;
		animation-delay: -1.2s;
	}

	.dm-leaf.l3 {
		transform: rotate(34deg);
		animation-delay: -2.1s;
	}

	/* ── Done panel ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 0.85rem 0.4rem 0.95rem;
	}

	.odd-win-art {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.35rem;
		width: 10.8rem;
		margin: 0 auto 0.55rem;
		padding: 0.45rem 0.55rem;
		border-radius: 1rem;
		background: #fffaf0;
		border: 0.22rem dashed #c99a5e;
		box-shadow:
			0 0.3rem 0.6rem rgba(90, 55, 20, 0.16),
			inset 0 0 0 0.14rem #fff;
	}

	.odd-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.odd-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.odd-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.odd-win-stars span:nth-child(2) {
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

	/* ── Shared art tray ───────────────────────────────────────────────────── */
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
		gap: 0.4rem;
		max-width: calc(100vw - 0.75rem);
		padding: 0.35rem 0.45rem;
		border-radius: 999px;
		background: #2c2420;
		color: #fff7ec;
		box-shadow:
			0 0.6rem 1.4rem rgba(40, 25, 10, 0.35),
			0 0 0 2px rgba(255, 247, 236, 0.16);
		font-size: 0.8rem;
		font-weight: 700;
		white-space: nowrap;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.1rem;
		height: 2.1rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.16);
		color: #fff7ec;
		font: inherit;
		font-size: 1.05rem;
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
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		text-align: center;
		line-height: 1.2;
	}

	.proto-switcher-tabs {
		flex: none;
		display: flex;
		gap: 0.18rem;
	}

	.proto-switcher-tab {
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 1.65rem;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 247, 236, 0.14);
		color: #fff7ec;
		font: inherit;
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1;
		cursor: pointer;
		transition: background 140ms ease;
	}

	.proto-switcher-tab.active {
		background: #f5a623;
		color: #2c2420;
	}

	/* ── Keyframes ─────────────────────────────────────────────────────────── */
	@keyframes odd-match-glow {
		from {
			box-shadow:
				0 0 0 0.28rem #f5a623,
				0 0 0 0.52rem rgba(245, 166, 35, 0.28),
				0 0.45rem 0.8rem rgba(140, 90, 20, 0.18);
		}
		to {
			box-shadow:
				0 0 0 0.32rem #f5a623,
				0 0 0 0.72rem rgba(245, 166, 35, 0.42),
				0 0.55rem 0.95rem rgba(140, 90, 20, 0.22);
		}
	}

	@keyframes odd-badge-pop {
		from {
			opacity: 0;
			transform: translateX(-50%) translateY(0.3rem) scale(0.6);
		}
		to {
			opacity: 1;
			transform: translateX(-50%) translateY(0) scale(1);
		}
	}

	@keyframes odd-spark-fly {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(0deg);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot));
		}
	}

	@keyframes odd-wobble {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.35rem) rotate(-2deg);
		}
		40% {
			transform: translateX(0.32rem) rotate(2deg);
		}
		60% {
			transform: translateX(-0.24rem) rotate(-1.5deg);
		}
		80% {
			transform: translateX(0.16rem) rotate(1deg);
		}
	}

	@keyframes odd-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.65rem) rotate(-5deg) scale(1.05);
		}
		65% {
			transform: translateY(0.05rem) rotate(4deg);
		}
	}

	@keyframes odd-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.07);
		}
	}

	@keyframes odd-cloud-drift {
		from {
			margin-left: -0.45rem;
		}
		to {
			margin-left: 0.55rem;
		}
	}

	@keyframes odd-mobile-sway {
		from {
			rotate: -3.5deg;
		}
		to {
			rotate: 3.5deg;
		}
	}

	@keyframes odd-flower-sway {
		0%,
		100% {
			rotate: -7deg;
		}
		50% {
			rotate: 7deg;
		}
	}

	@keyframes odd-dust-float {
		from {
			transform: translateY(0);
			opacity: 0.4;
		}
		to {
			transform: translateY(-0.7rem);
			opacity: 0.9;
		}
	}

	@keyframes op-plate-hop {
		0% {
			transform: translateY(0) scale(1);
		}
		38% {
			transform: translateY(-0.62rem) scale(1.05) rotate(-2deg);
		}
		68% {
			transform: translateY(0.06rem) scale(1.01) rotate(1deg);
		}
		100% {
			transform: translateY(-0.18rem) scale(1.02);
		}
	}

	@keyframes ts-tile-lift {
		0% {
			transform: translateY(0) scale(1);
		}
		45% {
			transform: translateY(-0.58rem) scale(1.05) rotate(2deg);
		}
		100% {
			transform: translateY(-0.32rem) scale(1.02);
		}
	}

	@keyframes dm-focus {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(1.5) rotate(-12deg);
		}
		60% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(0.96) rotate(4deg);
		}
		100% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1) rotate(0deg);
		}
	}

	@keyframes dm-card-focus {
		0% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.05);
		}
		100% {
			transform: scale(1.02);
		}
	}

	@keyframes dm-lamp-pulse {
		0%,
		100% {
			opacity: 0.7;
		}
		50% {
			opacity: 1;
		}
	}

	/* ── Responsive ────────────────────────────────────────────────────────── */
	@media (max-width: 52rem) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}
	}

	@media (max-width: 34rem) {
		.proto-tabs {
			gap: 0.4rem;
		}

		.proto-tab {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.3rem;
			padding: 0.5rem 0.55rem;
		}

		.proto-tab-copy strong {
			font-size: 0.8rem;
		}

		.proto-tab-copy small {
			font-size: 0.66rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.8rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.odd-prompt {
			font-size: 1.32rem;
		}

		.odd-helper {
			font-size: 0.84rem;
		}

		.op-picnic {
			padding: 4.2rem 0.55rem 0.85rem;
		}

		.op-bunny {
			left: 0.7rem;
			width: 3.8rem;
			height: 3.8rem;
		}

		.op-basket {
			right: 0.75rem;
			transform: scale(0.88);
			transform-origin: top right;
		}

		.op-blanket {
			padding: 0.8rem 0.65rem 1.05rem;
		}

		.op-plates {
			gap: 0.7rem;
		}

		.op-card {
			max-width: 7.6rem;
		}

		.ts-room {
			padding: 4.2rem 0.55rem 1.45rem;
		}

		.ts-bunny {
			top: 0.45rem;
			left: 0.65rem;
			width: 3.5rem;
			height: 3.5rem;
		}

		.ts-window {
			top: 0.65rem;
			right: 0.65rem;
			width: 3.5rem;
			height: 3rem;
		}

		.ts-moon-mobile {
			display: none;
		}

		.ts-shelf {
			padding: 0.5rem 0.5rem 0;
		}

		.ts-toys {
			padding: 0 0.35rem;
		}

		.ts-tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.75rem 0.6rem;
			max-width: 17rem;
			margin: 0 auto;
			padding: 0 0.15rem 0.15rem;
		}

		.ts-tiles::before {
			content: '';
			position: absolute;
			left: -0.3rem;
			right: -0.3rem;
			top: 50%;
			height: 0.55rem;
			z-index: 0;
			border-radius: 0.25rem;
			background: linear-gradient(#b97c42, #935b29);
			box-shadow: 0 0.2rem 0.35rem rgba(80, 45, 15, 0.22);
			transform: translateY(-50%);
		}

		.ts-card {
			padding: 0.5rem 0.45rem 0.42rem;
		}

		.ts-plank {
			margin: 0 -0.5rem;
		}

		.dm-room {
			padding: 4.1rem 0.5rem 0.85rem;
		}

		.dm-bunny {
			left: 0.65rem;
			width: 3.8rem;
			height: 4.1rem;
		}

		.dm-board {
			padding: 1.45rem 0.6rem 0.95rem;
		}

		.dm-cards {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1.1rem 0.75rem;
			max-width: 18rem;
		}

		.dm-card {
			padding: 0.55rem 0.4rem 0.45rem;
		}

		.dm-desk {
			gap: 0.85rem;
			height: 4.2rem;
			margin-top: 0.7rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.proto-switcher {
			gap: 0.3rem;
			padding: 0.3rem 0.35rem;
			font-size: 0.74rem;
		}

		.proto-switcher-arrow {
			width: 1.9rem;
			height: 1.9rem;
		}

		.proto-switcher-tab {
			width: 1.5rem;
			height: 1.5rem;
		}
	}

	/* ── Reduced motion ────────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell *,
		.proto-shell *::before,
		.proto-shell *::after {
			transition-duration: 0s !important;
		}

		.proto-shell :global(.idle-bob),
		.proto-shell :global(.idle-sway),
		.op-sun,
		.op-cloud,
		.op-flower,
		.op-bunny.hop,
		.op-card,
		.ts-window-sun,
		.ts-moon-mobile,
		.ts-bunny.hop,
		.ts-card,
		.dm-lamp-glow,
		.dm-dust,
		.dm-leaf,
		.dm-bunny.hop,
		.dm-card,
		.dm-glass,
		.odd-card,
		.odd-burst,
		.odd-spark,
		.odd-same,
		.odd-win-art {
			animation: none !important;
		}

		.odd-burst {
			display: none !important;
		}

		.op-card.good,
		.ts-card.good,
		.dm-card.good {
			transform: none;
		}
	}
</style>
