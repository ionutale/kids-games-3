<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Even or odd redesign, round 1 (3 mechanics).
	 * All three mechanics solve the same four demo boards (levels 1, 4, 7, 10)
	 * and reuse only the 10 approved shared realistic fruit.* stickers (plus the
	 * shared realistic bunny face.happy in A):
	 *   A Bunny's pairing picnic — tap the platter to pair the fruit, then tap Even or Odd.
	 *   B Buddy crates — tap pairs of fruit to pack them into buddy pairs, then tap Even or Odd.
	 *   C Number-bot sorting belt — count the fruit on the conveyor and tap the Even or Odd bin.
	 * Never merged.
	 *
	 * The prototype state panel deliberately uses the English words "Even" / "Odd"
	 * in its choice readout (e.g. "Odd ✓", "Picked Even · not right") so tests stay
	 * deterministic across locales; the child-facing controls stay localized.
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
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey
	} from '#lib/even-odd-prototype.js';
	import type { EvenOddId } from '#lib/even-odd.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const PAIR_MS_A = 600;
	const PACK_MS_B = 240;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [1, 2, 3, 4];
	const BUTTERFLIES = [1, 2];
	const BIRD_DOTS = [0, 1];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'pp' : iteration === 'B' ? 'bc' : 'sb');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/even-odd', { locale }));

	const goal = $derived(m.evenodd_desc());
	const promptText = $derived(m.evenodd_prompt());
	const hint = $derived(m.evenodd_hint());

	let alive = true;
	function makeTimers() {
		const timers = new Set<ReturnType<typeof setTimeout>>();
		return {
			later(ms: number, fn: () => void): void {
				const timer = setTimeout(() => {
					timers.delete(timer);
					if (!alive) return;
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
	const timers = makeTimers();

	// ── Shared game state (one active mechanic; switching resets fresh) ─────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let wrong = $state<EvenOddId | null>(null);
	let right = $state<EvenOddId | null>(null);
	let misses = $state(0);

	// A — Bunny's pairing picnic
	let aPhase = $state<'pile' | 'pairing' | 'paired'>('pile');

	// B — Buddy crates
	let bSelected = $state<number | null>(null);
	let bPackedIndices = $state<number[]>([]);
	let bCards = $state<{ id: number; a: number; b: number }[]>([]);
	let bBusy = $state(false);
	let bNextCard = 0;

	const range = (n: number): number[] => Array.from({ length: Math.max(0, n) }, (_, i) => i);
	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && right !== null);

	const aPairCount = $derived(Math.floor(current.count / 2));
	const aLeftover = $derived(current.count % 2 === 1);
	const aPlatterDisabled = $derived(aPhase !== 'pile' || feedback !== null);

	const bLeft = $derived(current.count - bPackedIndices.length);
	const bReady = $derived(bLeft <= 1);
	const bRemaining = $derived(range(current.count).filter((i) => !bPackedIndices.includes(i)));

	const sortedSide = $derived(
		right !== null ? (current.options.indexOf(right) === 0 ? 'left' : 'right') : null
	);

	function optionLabel(choice: EvenOddId): string {
		return choice === 'even' ? m.evenodd_even() : m.evenodd_odd();
	}
	function stateWord(choice: EvenOddId): string {
		return choice === 'even' ? 'Even' : 'Odd';
	}

	function resetBoardState(): void {
		feedback = null;
		wrong = null;
		right = null;
		aPhase = 'pile';
		bSelected = null;
		bPackedIndices = [];
		bCards = [];
		bBusy = false;
		bNextCard = 0;
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		resetBoardState();
	}
	function finishBoard(): void {
		if (board < TOTAL_HONEY_PIPS) {
			pips = pips.map((filled, index) => (index === board ? true : filled));
		}
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			resetBoardState();
			done = true;
		} else {
			board += 1;
			resetBoardState();
		}
	}

	// ── A actions ───────────────────────────────────────────────────────────
	function tapPlatter(): void {
		if (!alive || done || feedback !== null) return;
		if (iteration !== 'A' || aPhase !== 'pile') return;
		aPhase = 'pairing';
		timers.later(PAIR_MS_A, () => {
			if (aPhase === 'pairing') aPhase = 'paired';
		});
	}

	// ── B actions ───────────────────────────────────────────────────────────
	function tapFruit(index: number): void {
		if (!alive || done || feedback !== null) return;
		if (iteration !== 'B' || bBusy) return;
		if (bLeft <= 1) return;
		if (bPackedIndices.includes(index)) return;
		if (bSelected === index) {
			bSelected = null;
			return;
		}
		if (bSelected === null) {
			bSelected = index;
			return;
		}
		const first = bSelected;
		const id = bNextCard;
		bNextCard += 1;
		bSelected = null;
		bCards = [...bCards, { id, a: first, b: index }];
		bPackedIndices = [...bPackedIndices, first, index];
		bBusy = true;
		timers.later(PACK_MS_B, () => {
			bBusy = false;
		});
	}

	// ── A / B / C answer actions ────────────────────────────────────────────
	function pickAnswer(choice: EvenOddId): void {
		if (!alive || done || feedback !== null) return;
		if (iteration === 'A') {
			if (aPhase !== 'paired') return;
		} else if (iteration === 'B') {
			if (!bReady) return;
		} else if (iteration !== 'C') {
			return;
		}
		if (choice === current.answer) {
			right = choice;
			wrong = null;
			feedback = 'correct';
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			right = null;
			wrong = choice;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				wrong = null;
			});
		}
	}

	const helper = $derived.by(() => {
		if (correct) {
			if (iteration === 'B') {
				return current.answer === 'even'
					? `Every fruit has a buddy — ${current.count} is even!`
					: `One fruit is left over — ${current.count} is odd!`;
			}
			return current.answer === 'even'
				? `${current.count} is even — every fruit has a partner!`
				: `${current.count} is odd — one fruit is left over!`;
		}
		if (iteration === 'A') {
			return aPhase === 'paired'
				? 'Paired up! Tap Even or Odd.'
				: 'Tap the platter to pair the fruit.';
		}
		if (iteration === 'B') {
			if (bReady) return 'Packed! Now tap Even or Odd.';
			if (bSelected !== null) return 'Now tap another fruit to make a buddy pair.';
			return 'Tap two fruit to make a buddy pair.';
		}
		return 'Count the fruit on the belt. Tap the Even or Odd bin.';
	});

	// ── Switcher ────────────────────────────────────────────────────────────
	const ITERATION_ORDER: PrototypeMechanicKey[] = ['A', 'B', 'C'];
	function goVariant(key: PrototypeMechanicKey): void {
		if (key !== iteration) {
			timers.clear();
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
	function onKeydown(event: KeyboardEvent): void {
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
		start();
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && right !== null) {
			result = 'correct';
			choice = `${stateWord(right)} ✓`;
		} else if (feedback === 'wrong' && wrong !== null) {
			result = 'wrong';
			choice = `Picked ${stateWord(wrong)} · not right`;
		}
		const progress = done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.count} · even or odd?`,
			progress,
			choice,
			result,
			misses
		};
	});
</script>

{#snippet burst(p: string)}
	{#if correct && right !== null}
		<span class="eo-burst {p}-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="eo-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

{#snippet pipsBlock(p: string)}
	<div class="eo-pips {p}-pips" aria-hidden="true">
		{#each pips as filled, index (index)}
			<span class="eo-pip {p}-pip" class:full={filled}></span>
		{/each}
	</div>
{/snippet}

<svelte:head>
	<title>Lumi — Even or odd redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Even or odd — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing game: kind <code>choice</code> with native
			<code>fruitGroup</code>, prompt <code>evenodd_prompt</code> (
			<strong class="proto-prompt">“{promptText}”</strong>) and hint <code>evenodd_hint</code> (
			<strong class="proto-hint">“{hint}”</strong>
			). Four demo boards mirror the level ladder (levels 1, 4, 7, 10): {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}Board {b.id} Level {b.level} / {b.fruit} / count {b.count} → answer {b.answer} / options
				{b.options.join(', ')}{/each}. In every mechanic the child counts realistic fruit, acts out
			the pairing or sorting, then commits the answer:
			<strong>A Bunny's pairing picnic</strong>
			— a sunny picnic scene with sky, sun, two drifting clouds, hills, grass, flowers, butterflies, a
			red gingham blanket and a wicker hamper; tap the wooden platter to pair the fruit (3 → 1 pair +
			1 leftover, 6 → 3 pairs, 7 → 3 pairs + 1 leftover, 10 → 5 pairs) inside honey loops, then tap the
			woken wooden Even or Odd sign.
			<strong>B Buddy crates</strong>
			— a sunny packing porch with a wooden crate of fruit and a honey-wood buddy tray; tap two fruit
			to make a buddy pair, the pair links in a honey loop and slides into the tray as a pair card, until
			none or one lonely fruit remains, then tap the woken Even or Odd tag.
			<strong>C Number-bot sorting belt</strong>
			— a toy robot factory with a conveyor belt of fruit rolling to a friendly boxy number-bot and two
			Even / Odd bins; count the fruit and tap a bin, and the fruit slides off the belt into the right
			bin. Every right answer gives localized <code>correctTap</code> in green, 6 sparks, a green
			helper, a 1040 ms honey-pip hold and then advances; every wrong answer shows a local
			<code>tryAgain</code>
			“Try again!” coral lock for 900 ms with answer controls locked (pairing stays, no fail state, misses
			counted). The 4th board win shows three stars, realistic apple + watermelon art in a dashed wooden
			frame, Confetti and Play again. Shared art only: the 10 approved shared realistic
			<code>fruit.*</code> stickers plus the shared realistic bunny <code>face.happy</code> in A only
			— no new stickers, art keys or messages. The state panel keeps English Even / Odd words for deterministic
			checks; the child-facing controls are localized.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Even or odd round 1 mechanics">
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
			{#if done}
				<div class="proto-done" data-iteration={iteration}>
					<Confetti />
					<div class="eo-win-art {prefix}-win-art" aria-hidden="true">
						<span class="eo-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="eo-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="eo-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.evenodd_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="eo-helper {prefix}-helper" class:good={correct}>{helper}</p>
				{@render pipsBlock(prefix)}

				{#if iteration === 'A'}
					<div
						class="eo-stage pp-stage"
						data-iteration="A"
						data-feedback={feedback ?? 'idle'}
						data-board={current.id}
						data-paired={aPhase === 'paired' ? 'true' : 'false'}
					>
						<div class="pp-scene" aria-hidden="true">
							<span class="pp-sun"></span>
							<span class="pp-cloud pp-cloud-1"></span>
							<span class="pp-cloud pp-cloud-2"></span>
							<span class="pp-hill pp-hill-1"></span>
							<span class="pp-hill pp-hill-2"></span>
							<span class="pp-meadow"></span>
							{#each FLOWERS as f (f)}
								<span class="pp-flower pp-flower-{f}">✿</span>
							{/each}
							{#each BUTTERFLIES as b (b)}
								<span class="pp-butterfly pp-butterfly-{b}"></span>
							{/each}
						</div>
						<div class="pp-picnic">
							<div class="pp-blanket">
								<span class="pp-hamper" aria-hidden="true">
									<span class="pp-hamper-handle"></span>
									<span class="pp-hamper-lid"></span>
									<span class="pp-hamper-body"></span>
								</span>
								<div class="pp-row">
									<div class="pp-bunny" aria-hidden="true">
										<BunnyFace emotion="happy" i={0} />
									</div>
									<button
										type="button"
										class="pp-platter"
										class:paired={aPhase === 'paired'}
										class:pairing={aPhase === 'pairing'}
										aria-label="Pair the fruit"
										aria-disabled={aPlatterDisabled}
										onclick={tapPlatter}
									>
										{#if aPhase === 'pile'}
											<span class="pp-pile">
												{#each range(current.count) as i (i)}
													<span class="pp-fruit pp-pile-fruit" data-fruit-index={i}>
														<FruitArt fruit={current.fruit} {i} />
													</span>
												{/each}
											</span>
										{:else}
											<span class="pp-pairs">
												{#each range(aPairCount) as p (p)}
													<span class="pp-pair" data-pair={p} style={`--pair-i:${p}`}>
														<span class="pp-loop" class:good={correct}></span>
														<span class="pp-fruit" data-fruit-index={p * 2}>
															<FruitArt fruit={current.fruit} i={p * 2} />
														</span>
														<span class="pp-fruit" data-fruit-index={p * 2 + 1}>
															<FruitArt fruit={current.fruit} i={p * 2 + 1} />
														</span>
													</span>
												{/each}
												{#if aLeftover}
													<span class="pp-leftover" data-leftover style={`--pair-i:${aPairCount}`}>
														<span class="pp-loop dashed" class:good={correct}></span>
														<span class="pp-fruit" data-fruit-index={current.count - 1}>
															<FruitArt fruit={current.fruit} i={current.count - 1} />
														</span>
														{#if correct}
															<span class="pp-leftover-badge">1 left over!</span>
														{/if}
													</span>
												{/if}
											</span>
										{/if}
									</button>
								</div>
							</div>
						</div>
						<div class="pp-signs" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="pp-sign eo-sign"
									class:asleep={aPhase !== 'paired'}
									class:good={correct && right === option}
									class:wrong={feedback === 'wrong' && wrong === option}
									data-answer={option}
									disabled={done || aPhase !== 'paired' || feedback !== null}
									onclick={() => pickAnswer(option)}
								>
									<span class="pp-sign-nail pp-sign-nail-l" aria-hidden="true"></span>
									<span class="pp-sign-nail pp-sign-nail-r" aria-hidden="true"></span>
									<span class="pp-sign-word">{optionLabel(option)}</span>
								</button>
							{/each}
						</div>
						{@render burst('pp')}
					</div>
				{:else if iteration === 'B'}
					<div
						class="eo-stage bc-stage"
						data-iteration="B"
						data-feedback={feedback ?? 'idle'}
						data-board={current.id}
						data-pairs={bCards.length}
						data-left={bLeft}
						data-selected={bSelected === null ? 'none' : String(bSelected)}
					>
						<div class="bc-scene" aria-hidden="true">
							<span class="bc-sun"></span>
							<span class="bc-cloud bc-cloud-1"></span>
							<span class="bc-cloud bc-cloud-2"></span>
							<span class="bc-window"></span>
							<span class="bc-bunting"></span>
							<span class="bc-floor"></span>
							<span class="bc-pot">
								<span class="bc-plant"></span>
							</span>
						</div>
						<div class="bc-porch">
							<div class="bc-crate">
								<div class="bc-crate-back" aria-hidden="true"></div>
								<div class="bc-fruits" role="group" aria-label="Fruit crate">
									{#each bRemaining as i (i)}
										<button
											type="button"
											class="bc-fruit"
											class:selected={bSelected === i}
											class:lonely={bLeft === 1}
											class:good={correct && bLeft === 1}
											data-index={i}
											aria-label={`Fruit ${i + 1}`}
											aria-pressed={bSelected === i}
											onclick={() => tapFruit(i)}
										>
											<span class="bc-ring" aria-hidden="true"></span>
											<span class="bc-fruit-art"><FruitArt fruit={current.fruit} {i} /></span>
											{#if correct && bLeft === 1}
												<span class="bc-leftover-badge">1 left over!</span>
											{/if}
										</button>
									{/each}
								</div>
								<div class="bc-crate-front" aria-hidden="true"></div>
							</div>
							<div class="bc-tray" aria-label="Buddy tray">
								<span class="bc-tray-label">Buddy tray</span>
								<div class="bc-cards">
									{#each bCards as card (card.id)}
										<span
											class="bc-card"
											class:good={correct}
											data-card={card.id}
											style={`--card-i:${card.id}`}
										>
											<span class="bc-loop" aria-hidden="true"></span>
											<span class="bc-mini"><FruitArt fruit={current.fruit} i={card.a} /></span>
											<span class="bc-mini"><FruitArt fruit={current.fruit} i={card.b} /></span>
										</span>
									{/each}
									{#if bCards.length === 0}
										<span class="bc-tray-empty">Tap two fruit to pack a buddy pair</span>
									{/if}
								</div>
							</div>
						</div>
						<div class="bc-tags" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="bc-tag eo-tag"
									class:asleep={!bReady}
									class:good={correct && right === option}
									class:wrong={feedback === 'wrong' && wrong === option}
									data-answer={option}
									disabled={done || !bReady || feedback !== null}
									onclick={() => pickAnswer(option)}
								>
									<span class="bc-tag-hole" aria-hidden="true"></span>
									<span class="bc-tag-word">{optionLabel(option)}</span>
								</button>
							{/each}
						</div>
						{@render burst('bc')}
					</div>
				{:else}
					<div
						class="eo-stage sb-stage"
						class:sort-left={sortedSide === 'left'}
						class:sort-right={sortedSide === 'right'}
						data-iteration="C"
						data-feedback={feedback ?? 'idle'}
						data-board={current.id}
						data-sorted={correct ? 'true' : 'false'}
					>
						<div class="sb-factory" aria-hidden="true">
							<span class="sb-gear sb-gear-1"></span>
							<span class="sb-gear sb-gear-2"></span>
							<span class="sb-pipe"></span>
							<span class="sb-lamp sb-lamp-1"></span>
							<span class="sb-lamp sb-lamp-2"></span>
							<span class="sb-floor"></span>
						</div>
						<div class="sb-top">
							<div
								class="sb-robot"
								class:surprised={feedback === 'wrong'}
								class:happy={correct}
								aria-hidden="true"
							>
								<span class="sb-antenna"><i class="sb-antenna-tip"></i></span>
								<span class="sb-robot-ear sb-ear-l"></span>
								<span class="sb-robot-ear sb-ear-r"></span>
								<span class="sb-arm sb-arm-l"></span>
								<span class="sb-arm sb-arm-r"></span>
								<span class="sb-robot-head">
									<span class="sb-screen">
										<span class="sb-eye sb-eye-l"></span>
										<span class="sb-eye sb-eye-r"></span>
										<span class="sb-mouth"></span>
									</span>
								</span>
								<span class="sb-robot-body"><i class="sb-bolt"></i></span>
							</div>
							<div class="sb-belt-wrap">
								<div class="sb-belt">
									<span class="sb-belt-stripes" aria-hidden="true"></span>
									<div class="sb-belt-fruits" role="group" aria-label="Fruit on the conveyor">
										{#each range(current.count) as i (i)}
											<span
												class="sb-fruit"
												class:sorting={correct}
												data-fruit-index={i}
												style={`--i:${i}`}
											>
												<FruitArt fruit={current.fruit} {i} />
											</span>
										{/each}
									</div>
								</div>
								<div class="sb-rollers" aria-hidden="true">
									{#each BIRD_DOTS as d (d)}
										<span class="sb-roller"></span>
									{/each}
								</div>
							</div>
						</div>
						<div class="sb-bins" role="group" aria-label={promptText}>
							{#each current.options as option (option)}
								<button
									type="button"
									class="sb-bin sb-bin-{option}"
									class:good={correct && right === option}
									class:wrong={feedback === 'wrong' && wrong === option}
									data-answer={option}
									disabled={done || feedback !== null}
									onclick={() => pickAnswer(option)}
								>
									<span class="sb-bin-lip" aria-hidden="true"></span>
									<span class="sb-bin-dots" aria-hidden="true">
										{#each range(option === 'even' ? 2 : 1) as d (d)}
											<i></i>
										{/each}
									</span>
									<span class="sb-bin-word">{optionLabel(option)}</span>
								</button>
							{/each}
						</div>
						{@render burst('sb')}
					</div>
				{/if}

				<p
					class="feedback {prefix}-feedback"
					class:good={feedback === 'correct'}
					class:retry={feedback === 'wrong'}
					aria-live="polite"
				>
					{#if feedback === 'correct'}{m.correctTap()}{:else if feedback === 'wrong'}{m.tryAgain()}{/if}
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
					<dt>{active.progressLabel}</dt>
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

	<section class="proto-tray" aria-label="Fruits in Even or odd">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused in all three mechanics; A also
				reuses the shared realistic bunny <code>face.happy</code> sticker — no new stickers, art keys
				or messages in this round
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

<svelte:window onkeydown={onKeydown} />

<style>
	.proto-shell {
		max-width: 64rem;
		margin: 0 auto;
		padding-bottom: 4.4rem;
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

	.proto-banner .proto-prompt {
		color: #6b4218;
	}

	.proto-banner .proto-hint {
		color: #5d4a7a;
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
		transition:
			border-color 140ms ease,
			background 140ms ease,
			transform 140ms ease,
			box-shadow 140ms ease;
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
		padding: 1.1rem 1.15rem 1rem;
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
		min-height: 3.2rem;
		font-size: 1.1rem;
		padding: 0.6rem 1rem;
	}

	.proto-tab:focus-visible,
	.proto-switcher-arrow:focus-visible,
	.proto-reset:focus-visible,
	.eo-sign:focus-visible,
	.eo-tag:focus-visible,
	.sb-bin:focus-visible,
	.pp-platter:focus-visible,
	.bc-fruit:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.eo-win-art {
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

	.pp-win-art {
		background: #fff9e8;
		border-color: #d9b478;
	}

	.bc-win-art {
		background: #fff6e0;
		border-color: #d9a04e;
	}

	.sb-win-art {
		background: #fff6f0;
		border-color: #d9b478;
	}

	.eo-win-cue {
		display: grid;
		place-items: center;
		width: 4.3rem;
		height: 4.3rem;
	}

	.eo-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.eo-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.4rem;
		margin: 0.15rem 0 0.6rem;
		color: #f5a623;
		font-size: 1.15rem;
		line-height: 1;
	}

	.eo-win-stars span:nth-child(2) {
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

	/* ── Shared helper, pips, bursts ──────────────────────────────────────── */
	.eo-helper {
		margin: 0 auto 0.35rem;
		max-width: 36rem;
		padding: 0.34rem 0.85rem;
		border-radius: 999px;
		background: #fff7e6;
		border: 1.5px solid #f0dcb8;
		color: #7a4a12;
		font-size: 0.86rem;
		font-weight: 700;
		text-align: center;
		line-height: 1.35;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease;
	}

	.eo-helper.good {
		background: #eef9ea;
		border-color: #a9dca9;
		color: #2d6b32;
	}

	.eo-pips {
		display: flex;
		justify-content: center;
		gap: 0.45rem;
		margin: 0.5rem 0 0.6rem;
	}

	.eo-pip {
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		border: 2px solid #e0ac3e;
		background: #fffaf0;
		box-sizing: border-box;
		transition:
			background 200ms ease,
			transform 200ms ease;
	}

	.eo-pip.full {
		background: #ffd66e;
		transform: scale(1.08);
	}

	.eo-stage {
		position: relative;
		overflow: clip;
		border-radius: 1.15rem;
		border: 2px solid #e7d2b0;
		box-shadow: 0 0.4rem 0.9rem rgba(110, 75, 35, 0.14);
		box-sizing: border-box;
		transition: border-color 160ms ease;
	}

	.eo-burst {
		position: absolute;
		left: 50%;
		top: 42%;
		width: 0;
		height: 0;
		z-index: 12;
		pointer-events: none;
	}

	.eo-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.55rem;
		height: 0.55rem;
		margin: -0.275rem 0 0 -0.275rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.75);
		animation: eo-spark 640ms ease-out var(--delay, 0ms) both;
		opacity: 0;
	}

	.eo-spark:nth-child(2n) {
		background: #6fbf73;
	}

	.eo-spark:nth-child(3n) {
		background: #e4574f;
	}

	.eo-spark:nth-child(4n) {
		background: #5aa9e6;
	}

	@keyframes eo-spark {
		0% {
			transform: translate(0, 0) scale(0.4) rotate(0deg);
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		100% {
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1) rotate(var(--rot, 0deg));
			opacity: 0;
		}
	}

	@keyframes eo-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-6px) rotate(-2deg);
		}
		40% {
			transform: translateX(6px) rotate(2deg);
		}
		60% {
			transform: translateX(-4px) rotate(-1.5deg);
		}
		80% {
			transform: translateX(4px) rotate(1.5deg);
		}
	}

	@keyframes eo-cloud {
		0% {
			transform: translateX(0);
		}
		100% {
			transform: translateX(1.6rem);
		}
	}

	/* ── A — Bunny's pairing picnic ───────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(#bfe6ff 0%, #e6f6ff 52%, #cdeec0 52%, #a8dd93 100%);
	}

	.pp-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.pp-sun {
		position: absolute;
		top: 0.7rem;
		right: 1.1rem;
		width: 2.9rem;
		height: 2.9rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd34d 62%, #f5b328);
		box-shadow: 0 0 0 0.5rem rgba(255, 211, 77, 0.22);
	}

	.pp-cloud {
		position: absolute;
		width: 4.2rem;
		height: 1.25rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.2rem 0.35rem rgba(120, 165, 200, 0.2);
		animation: eo-cloud 7s ease-in-out infinite alternate;
	}

	.pp-cloud::before,
	.pp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pp-cloud::before {
		left: 0.55rem;
		top: -0.6rem;
		width: 1.7rem;
		height: 1.7rem;
	}

	.pp-cloud::after {
		left: 1.9rem;
		top: -0.85rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.pp-cloud-1 {
		top: 1.1rem;
		left: 6%;
	}

	.pp-cloud-2 {
		top: 2.3rem;
		left: 38%;
		transform: scale(0.8);
		animation-delay: -3s;
		animation-direction: alternate-reverse;
	}

	.pp-hill {
		position: absolute;
		bottom: 38%;
		border-radius: 50% 50% 0 0;
	}

	.pp-hill-1 {
		left: -8%;
		width: 62%;
		height: 5.2rem;
		background: #a9db8e;
	}

	.pp-hill-2 {
		right: -10%;
		width: 58%;
		height: 6.4rem;
		background: #93cf7c;
	}

	.pp-meadow {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 48%;
		background:
			radial-gradient(circle at 12% 20%, rgba(255, 255, 255, 0.18) 0 2px, transparent 3px),
			linear-gradient(#b3e29a, #8dcc78);
	}

	.pp-flower {
		position: absolute;
		bottom: 0.45rem;
		color: #fff4d6;
		font-size: 1rem;
		line-height: 1;
		text-shadow: 0 1px 0 rgba(120, 80, 30, 0.25);
	}

	.pp-flower-1 {
		left: 3%;
		color: #ffe0ea;
	}

	.pp-flower-2 {
		left: 22%;
		bottom: 0.25rem;
		color: #fff3b0;
		transform: scale(0.85);
	}

	.pp-flower-3 {
		right: 5%;
		color: #ffe0ea;
	}

	.pp-flower-4 {
		right: 24%;
		bottom: 0.2rem;
		color: #fff3b0;
		transform: scale(0.8);
	}

	.pp-butterfly {
		position: absolute;
		width: 0.72rem;
		height: 0.62rem;
		animation: pp-flutter 2.4s ease-in-out infinite;
	}

	.pp-butterfly::before,
	.pp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.42rem;
		height: 0.58rem;
		border-radius: 60% 60% 50% 50%;
		background: #f5a623;
	}

	.pp-butterfly::before {
		left: 0;
		transform-origin: 100% 60%;
		transform: rotate(-22deg);
	}

	.pp-butterfly::after {
		right: 0;
		transform-origin: 0 60%;
		background: #f4a3a3;
		transform: rotate(22deg);
	}

	.pp-butterfly-1 {
		top: 3.6rem;
		left: 14%;
	}

	.pp-butterfly-2 {
		top: 2.6rem;
		right: 18%;
		animation-delay: -1.1s;
	}

	@keyframes pp-flutter {
		0%,
		100% {
			transform: translate(0, 0) rotate(-4deg);
		}
		50% {
			transform: translate(0.9rem, -0.55rem) rotate(5deg);
		}
	}

	.pp-picnic {
		position: relative;
		z-index: 2;
		padding: 3.7rem 0.55rem 0.35rem;
	}

	.pp-blanket {
		position: relative;
		margin: 0 auto;
		max-width: 34rem;
		padding: 1.55rem 0.55rem 0.55rem;
		border-radius: 1.15rem;
		border: 2px solid #e4a99a;
		background-color: #fff7ef;
		background-image:
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.24) 0 12px, transparent 12px 24px),
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.24) 0 12px, transparent 12px 24px);
		box-shadow: 0 0.35rem 0.7rem rgba(80, 50, 20, 0.18);
	}

	.pp-hamper {
		position: absolute;
		top: 0.28rem;
		right: 0.6rem;
		width: 2.7rem;
		height: 1.75rem;
		z-index: 1;
	}

	.pp-hamper-body {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1.05rem;
		border-radius: 0.25rem 0.25rem 0.45rem 0.45rem;
		border: 2px solid #8a5a2c;
		background: repeating-linear-gradient(90deg, #cf9a55 0 0.3rem, #b98140 0.3rem 0.6rem);
	}

	.pp-hamper-lid {
		position: absolute;
		left: -0.08rem;
		right: -0.08rem;
		top: 0.5rem;
		height: 0.34rem;
		border-radius: 0.3rem;
		border: 2px solid #8a5a2c;
		background: #dcab63;
		z-index: 1;
	}

	.pp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -0.05rem;
		width: 1.5rem;
		height: 0.8rem;
		margin-left: -0.75rem;
		border: 2.5px solid #8a5a2c;
		border-bottom: none;
		border-radius: 999px 999px 0 0;
	}

	.pp-row {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
	}

	.pp-bunny {
		flex: none;
		width: 4.6rem;
		height: 4.6rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: rgba(255, 253, 247, 0.72);
		border: 2px solid #efd9b8;
		box-sizing: border-box;
	}

	.pp-bunny :global(svg) {
		display: block;
		width: 4rem;
		height: 4rem;
	}

	.pp-platter {
		position: relative;
		flex: 1;
		min-width: 0;
		min-height: 9rem;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 0.45rem;
		border-radius: 1.1rem;
		border: 4px solid #9a6a3a;
		background: linear-gradient(180deg, #f0cb92, #dfa968);
		box-shadow:
			0 5px 0 #8a5a2c,
			inset 0 2px 0 rgba(255, 255, 255, 0.45);
		cursor: pointer;
		font: inherit;
		color: inherit;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease;
		-webkit-tap-highlight-color: transparent;
	}

	.pp-platter.paired {
		background: linear-gradient(180deg, #f3d6a4, #e5b878);
	}

	.pp-platter:active {
		transform: translateY(2px);
		box-shadow:
			0 3px 0 #8a5a2c,
			inset 0 2px 0 rgba(255, 255, 255, 0.4);
	}

	.pp-pile {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.12rem 0.18rem;
		width: 100%;
		padding: 0.15rem;
		box-sizing: border-box;
	}

	.pp-pairs {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.4rem 0.45rem;
		width: 100%;
		max-width: 22rem;
		padding: 0.1rem;
		box-sizing: border-box;
	}

	.pp-pair,
	.pp-leftover {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.08rem;
		min-height: 3.2rem;
		padding: 0.2rem 0.28rem;
		box-sizing: border-box;
		animation: pp-pair-in 480ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
		animation-delay: calc(var(--pair-i, 0) * 45ms);
	}

	.pp-leftover {
		grid-column: 1 / -1;
		justify-self: center;
		width: 6.4rem;
		max-width: 100%;
	}

	@keyframes pp-pair-in {
		0% {
			transform: translate(0, -2.6rem) scale(0.72) rotate(-8deg);
			opacity: 0;
		}
		100% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	.pp-loop {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		border: 3.5px solid #f5a623;
		background: rgba(255, 248, 228, 0.78);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.55);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
		box-sizing: border-box;
	}

	.pp-loop.good {
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.24);
	}

	.pp-loop.dashed {
		border-style: dashed;
		border-color: #e2a23a;
		background: rgba(255, 251, 242, 0.85);
	}

	.pp-loop.dashed.good {
		border-color: #6fbf73;
		background: #eef9ea;
	}

	.pp-fruit {
		position: relative;
		z-index: 1;
		flex: none;
		width: 2.4rem;
		height: 2.4rem;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.pp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pp-pile-fruit {
		width: 2.5rem;
		height: 2.5rem;
	}

	.pp-leftover .pp-fruit {
		animation: pp-wiggle 1.5s ease-in-out 640ms infinite;
	}

	@keyframes pp-wiggle {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-5deg);
		}
		75% {
			transform: rotate(5deg);
		}
	}

	.pp-leftover-badge {
		position: absolute;
		z-index: 3;
		right: -0.55rem;
		top: -0.7rem;
		padding: 0.08rem 0.4rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4218;
		font-size: 0.58rem;
		font-weight: 800;
		white-space: nowrap;
		line-height: 1.3;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 20, 0.2);
		pointer-events: none;
	}

	.pp-signs {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.7rem;
		padding: 0.6rem 0.6rem 0.75rem;
	}

	.pp-sign,
	.bc-tag,
	.sb-bin {
		position: relative;
		font: inherit;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.pp-sign {
		min-width: 7.6rem;
		min-height: 3.7rem;
		padding: 0.5rem 1.2rem;
		border-radius: 0.95rem;
		border: 3px solid #9a6a3a;
		background: linear-gradient(180deg, #f7dfb1, #e9c07f);
		color: #5a3716;
		font-size: 1.38rem;
		font-weight: 800;
		line-height: 1.1;
		box-shadow:
			0 4px 0 #8a5a2c,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 140ms ease,
			box-shadow 150ms ease;
	}

	.pp-sign:active:not(:disabled) {
		transform: translateY(2px);
	}

	.pp-sign-nail {
		position: absolute;
		top: 0.4rem;
		width: 0.3rem;
		height: 0.3rem;
		border-radius: 50%;
		background: #8a5a2c;
		opacity: 0.55;
	}

	.pp-sign-nail-l {
		left: 0.45rem;
	}

	.pp-sign-nail-r {
		right: 0.45rem;
	}

	.pp-sign-word {
		position: relative;
		display: block;
	}

	.pp-sign.asleep {
		border-color: #b9ada0;
		background: #ece6dc;
		color: #9a8f84;
		box-shadow: 0 3px 0 #c9bfb2;
		cursor: default;
	}

	.pp-sign.asleep .pp-sign-nail {
		opacity: 0.3;
	}

	.pp-sign.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 4px 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.22);
	}

	.pp-sign.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 4px 0 #b93a34;
		animation: eo-shake 380ms ease;
	}

	/* ── B — Buddy crates ─────────────────────────────────────────────────── */
	.bc-stage {
		background: linear-gradient(#cfeaff 0%, #eef8ff 45%, #f3e2c6 45%, #e3c79c 100%);
	}

	.bc-scene {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.bc-sun {
		position: absolute;
		top: 0.65rem;
		left: 1rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff3b0, #ffd34d 62%, #f5b328);
		box-shadow: 0 0 0 0.42rem rgba(255, 211, 77, 0.22);
	}

	.bc-window {
		position: absolute;
		top: 0.6rem;
		left: 0.5rem;
		width: 8.2rem;
		height: 3.7rem;
		border-radius: 0.7rem;
		border: 4px solid #fffdf7;
		background: linear-gradient(#bfe6ff, #eaf7ff);
		box-shadow: 0 0 0 2px #d9b98b;
		opacity: 0.92;
	}

	.bc-sun {
		z-index: 1;
	}

	.bc-cloud {
		position: absolute;
		z-index: 2;
		width: 2.3rem;
		height: 0.75rem;
		border-radius: 999px;
		background: #ffffff;
		animation: eo-cloud 6.5s ease-in-out infinite alternate;
	}

	.bc-cloud::before {
		content: '';
		position: absolute;
		left: 0.35rem;
		top: -0.38rem;
		width: 1rem;
		height: 1rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.bc-cloud::after {
		content: '';
		position: absolute;
		left: 1.05rem;
		top: -0.5rem;
		width: 1.2rem;
		height: 1.2rem;
		border-radius: 50%;
		background: #ffffff;
	}

	.bc-cloud-1 {
		top: 1.5rem;
		left: 5.4rem;
	}

	.bc-cloud-2 {
		top: 2.7rem;
		left: 2.4rem;
		transform: scale(0.8);
		animation-delay: -2.6s;
		animation-direction: alternate-reverse;
	}

	.bc-bunting {
		position: absolute;
		top: 0.15rem;
		right: 0.8rem;
		width: 7.5rem;
		height: 1.5rem;
		border-top: 2px solid #b98140;
		border-radius: 50% 50% 0 0 / 30% 30% 0 0;
		opacity: 0.9;
	}

	.bc-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 55%;
		background:
			repeating-linear-gradient(90deg, transparent 0 3.1rem, rgba(150, 110, 60, 0.2) 3.1rem 3.2rem),
			linear-gradient(#e9cfa3, #d9b784);
		border-top: 3px solid #c79b62;
	}

	.bc-pot {
		position: absolute;
		right: 0.8rem;
		bottom: 0.6rem;
		width: 1.9rem;
		height: 1.5rem;
		border-radius: 0.25rem 0.25rem 0.6rem 0.6rem;
		background: linear-gradient(#d98a5f, #b9653d);
		border: 2px solid #9a4f2e;
	}

	.bc-plant {
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2.3rem;
		height: 1.6rem;
		margin-left: -1.15rem;
		background:
			radial-gradient(ellipse 0.42rem 0.85rem at 50% 100%, #6aa84f 0 98%, transparent 100%),
			radial-gradient(ellipse 0.36rem 0.7rem at 22% 100%, #7fbb5f 0 98%, transparent 100%),
			radial-gradient(ellipse 0.36rem 0.7rem at 78% 100%, #5d9b45 0 98%, transparent 100%);
	}

	.bc-porch {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
		gap: 0.7rem;
		align-items: stretch;
		padding: 4.1rem 0.7rem 0.35rem;
	}

	.bc-crate {
		position: relative;
		padding: 0.95rem 0.45rem 0.55rem;
		border-radius: 0.95rem;
		border: 4px solid #9a6a3a;
		background: linear-gradient(180deg, #e3b97e, #c99658);
		box-shadow:
			0 5px 0 #855627,
			inset 0 2px 0 rgba(255, 255, 255, 0.35);
		box-sizing: border-box;
	}

	.bc-crate-back {
		position: absolute;
		inset: 0.35rem 0.35rem 0.5rem;
		border-radius: 0.55rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(120, 78, 36, 0.28) 0 0.22rem,
			transparent 0.22rem 1.15rem
		);
		pointer-events: none;
	}

	.bc-crate-front {
		position: absolute;
		left: 0.35rem;
		right: 0.35rem;
		bottom: 0.2rem;
		height: 0.55rem;
		border-radius: 0 0 0.55rem 0.55rem;
		background: repeating-linear-gradient(90deg, #b98140 0 0.55rem, #a26d32 0.55rem 1.1rem);
		border-top: 2px solid #8a5a2c;
		pointer-events: none;
	}

	.bc-fruits {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 3.25rem));
		justify-content: center;
		gap: 0.3rem 0.32rem;
		padding: 0.15rem 0.1rem 0.25rem;
	}

	.bc-fruit {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		min-width: 2.85rem;
		min-height: 2.85rem;
		padding: 0.16rem;
		border: none;
		border-radius: 0.85rem;
		background: #fffaf0;
		box-shadow: 0 2px 0 #d9b98b;
		cursor: pointer;
		font: inherit;
		box-sizing: border-box;
		transition:
			transform 140ms ease,
			box-shadow 140ms ease,
			background 140ms ease;
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.bc-ring {
		position: absolute;
		inset: -3px;
		border-radius: 0.95rem;
		border: 3px solid #f5a623;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 140ms ease,
			border-color 160ms ease;
		box-sizing: border-box;
	}

	.bc-fruit.selected {
		transform: translateY(-5px) scale(1.05);
		background: #fff3d6;
		box-shadow: 0 5px 0 #e2b25e;
	}

	.bc-fruit.selected .bc-ring {
		opacity: 1;
	}

	.bc-fruit.lonely .bc-ring {
		opacity: 1;
		border-style: dashed;
		border-color: #e2a23a;
	}

	.bc-fruit.good {
		background: #eef9ea;
		box-shadow: 0 0 0 2px rgba(111, 191, 115, 0.3);
	}

	.bc-fruit.good .bc-ring {
		opacity: 1;
		border-style: solid;
		border-color: #6fbf73;
	}

	.bc-fruit-art {
		display: grid;
		place-items: center;
		width: 2.35rem;
		height: 2.35rem;
		pointer-events: none;
	}

	.bc-fruit-art :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bc-leftover-badge {
		position: absolute;
		z-index: 4;
		left: 50%;
		top: -1.15rem;
		transform: translateX(-50%);
		padding: 0.06rem 0.38rem;
		border-radius: 999px;
		background: #ffd66e;
		border: 2px solid #e0ac3e;
		color: #6b4218;
		font-size: 0.56rem;
		font-weight: 800;
		white-space: nowrap;
		line-height: 1.3;
		box-shadow: 0 0.15rem 0.3rem rgba(90, 60, 20, 0.2);
		pointer-events: none;
	}

	.bc-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: 0.45rem 0.5rem 0.55rem;
		border-radius: 0.95rem;
		border: 3px solid #b97b2e;
		background:
			repeating-linear-gradient(
				90deg,
				rgba(185, 123, 46, 0.1) 0 0.45rem,
				transparent 0.45rem 0.9rem
			),
			linear-gradient(#fbe7bd, #f3d391);
		box-shadow:
			0 5px 0 #a26d28,
			inset 0 2px 0 rgba(255, 255, 255, 0.5);
		box-sizing: border-box;
	}

	.bc-tray-label {
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #8a5a1e;
		text-align: center;
		margin-bottom: 0.3rem;
	}

	.bc-cards {
		flex: 1;
		display: flex;
		flex-wrap: wrap;
		align-content: flex-start;
		justify-content: center;
		gap: 0.32rem;
		min-height: 4.2rem;
		padding: 0.32rem 0.25rem;
		border-radius: 0.65rem;
		border: 2px dashed rgba(160, 110, 50, 0.45);
		background: rgba(255, 252, 240, 0.55);
		box-sizing: border-box;
	}

	.bc-tray-empty {
		align-self: center;
		margin: auto;
		font-size: 0.7rem;
		font-weight: 700;
		color: #9a7438;
		text-align: center;
		line-height: 1.3;
		padding: 0 0.25rem;
	}

	.bc-card {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.04rem;
		min-height: 2.65rem;
		padding: 0.18rem 0.3rem;
		box-sizing: border-box;
		animation: bc-card-in 240ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
		transition:
			transform 160ms ease,
			filter 160ms ease;
	}

	@keyframes bc-card-in {
		0% {
			transform: translate(0, -2.2rem) scale(0.55) rotate(-6deg);
			opacity: 0;
		}
		100% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
	}

	.bc-loop {
		position: absolute;
		inset: 0;
		border-radius: 999px;
		border: 3px solid #e2a23a;
		background: rgba(255, 252, 240, 0.9);
		transition:
			border-color 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
		box-sizing: border-box;
	}

	.bc-card.good {
		filter: drop-shadow(0 0 0.3rem rgba(111, 191, 115, 0.55));
	}

	.bc-card.good .bc-loop {
		border-color: #6fbf73;
		background: #eef9ea;
		box-shadow: 0 0 0 3px rgba(111, 191, 115, 0.25);
	}

	.bc-mini {
		position: relative;
		z-index: 1;
		width: 1.25rem;
		height: 1.25rem;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.bc-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bc-tags {
		position: relative;
		z-index: 4;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.7rem;
		padding: 0.65rem 0.6rem 0.8rem;
	}

	.bc-tag {
		min-width: 7.6rem;
		min-height: 3.5rem;
		padding: 0.45rem 1.1rem 0.45rem 1.7rem;
		border-radius: 0.9rem;
		border: 3px solid #b97b2e;
		background: linear-gradient(180deg, #fff0cc, #f7d99a);
		color: #6b4218;
		font-size: 1.34rem;
		font-weight: 800;
		line-height: 1.1;
		box-shadow:
			0 4px 0 #a26d28,
			inset 0 2px 0 rgba(255, 255, 255, 0.55);
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 140ms ease,
			box-shadow 150ms ease;
	}

	.bc-tag:active:not(:disabled) {
		transform: translateY(2px);
	}

	.bc-tag-hole {
		position: absolute;
		left: 0.6rem;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		margin-top: -0.25rem;
		border-radius: 50%;
		background: #fffaf0;
		box-shadow: inset 0 1px 2px rgba(90, 60, 20, 0.45);
	}

	.bc-tag-word {
		display: block;
	}

	.bc-tag.asleep {
		border-color: #b9ada0;
		background: #ece6dc;
		color: #9a8f84;
		box-shadow: 0 3px 0 #c9bfb2;
		cursor: default;
	}

	.bc-tag.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 4px 0 #4f9a54,
			0 0 0 4px rgba(111, 191, 115, 0.22);
	}

	.bc-tag.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 4px 0 #b93a34;
		animation: eo-shake 380ms ease;
	}

	/* ── C — Number-bot sorting belt ──────────────────────────────────────── */
	.sb-stage {
		background:
			radial-gradient(circle at 88% 12%, rgba(255, 255, 255, 0.5) 0 1.4rem, transparent 1.5rem),
			linear-gradient(#d7ecfb 0%, #eef7ff 58%, #cfe3f2 58%, #b7d2e6 100%);
	}

	.sb-factory {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.sb-pipe {
		position: absolute;
		top: 0;
		left: 18%;
		width: 0.55rem;
		height: 2.1rem;
		border-radius: 0 0 0.3rem 0.3rem;
		background: linear-gradient(90deg, #9fb6c9, #c9dbe9 45%, #8ea7bc);
		border: 2px solid #7f9ab0;
		border-top: none;
	}

	.sb-gear {
		position: absolute;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		border: 0.32rem dotted #9db7cd;
		background: #cfe0ee;
		opacity: 0.75;
	}

	.sb-gear-1 {
		top: 0.8rem;
		right: 1.1rem;
	}

	.sb-gear-2 {
		top: 2.6rem;
		right: 2.9rem;
		width: 1.1rem;
		height: 1.1rem;
		border-width: 0.24rem;
	}

	.sb-lamp {
		position: absolute;
		top: 0.55rem;
		width: 0.55rem;
		height: 0.55rem;
		border-radius: 50%;
		background: #ffd66e;
		box-shadow: 0 0 0.5rem rgba(255, 214, 110, 0.85);
	}

	.sb-lamp-1 {
		left: 6%;
	}

	.sb-lamp-2 {
		right: 24%;
		background: #9fe7c9;
		box-shadow: 0 0 0.5rem rgba(159, 231, 201, 0.85);
	}

	.sb-floor {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 36%;
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 2.4rem,
				rgba(90, 130, 165, 0.16) 2.4rem 2.5rem
			),
			linear-gradient(#c9deee, #aecbdf);
		border-top: 3px solid #9dbbd2;
	}

	.sb-top {
		position: relative;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 1.35rem 0.6rem 0.25rem 1.05rem;
	}

	.sb-robot {
		position: relative;
		flex: none;
		width: 4.9rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		padding-top: 0.95rem;
		animation: sb-idle 2.8s ease-in-out infinite;
	}

	@keyframes sb-idle {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-3px);
		}
	}

	.sb-antenna {
		position: absolute;
		top: 0;
		left: 50%;
		width: 3px;
		height: 0.85rem;
		margin-left: -1.5px;
		border-radius: 2px;
		background: #6f8fa9;
	}

	.sb-antenna-tip {
		position: absolute;
		top: -0.32rem;
		left: 50%;
		width: 0.56rem;
		height: 0.56rem;
		margin-left: -0.28rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0.35rem rgba(245, 166, 35, 0.8);
		animation: sb-blink 1.5s ease-in-out infinite;
	}

	@keyframes sb-blink {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.35;
		}
	}

	.sb-robot-ear {
		position: absolute;
		top: 1.65rem;
		width: 0.42rem;
		height: 0.95rem;
		border-radius: 0.25rem;
		background: #6f9cc2;
		border: 2px solid #4f7a9f;
		box-sizing: border-box;
		z-index: 1;
	}

	.sb-ear-l {
		left: 0.02rem;
	}

	.sb-ear-r {
		right: 0.02rem;
	}

	.sb-arm {
		position: absolute;
		top: 3.55rem;
		width: 1.05rem;
		height: 0.44rem;
		border-radius: 999px;
		background: #7fb0d6;
		border: 2px solid #4f7a9f;
		box-sizing: border-box;
		transition: transform 180ms ease;
		z-index: 1;
	}

	.sb-arm-l {
		left: -0.42rem;
		transform-origin: 100% 50%;
	}

	.sb-arm-r {
		right: -0.42rem;
		transform-origin: 0 50%;
	}

	.sb-robot.surprised .sb-arm-l {
		transform: rotate(42deg) translateY(-0.25rem);
	}

	.sb-robot.surprised .sb-arm-r {
		transform: rotate(-42deg) translateY(-0.25rem);
	}

	.sb-robot-head {
		position: relative;
		z-index: 2;
		width: 4.3rem;
		height: 3.15rem;
		border-radius: 0.8rem;
		background: linear-gradient(#9fc4e2, #76a3ca);
		border: 3px solid #4f7a9f;
		box-shadow:
			inset 0 2px 0 rgba(255, 255, 255, 0.45),
			0 3px 0 #466e91;
		display: grid;
		place-items: center;
		box-sizing: border-box;
	}

	.sb-screen {
		position: relative;
		width: 3.15rem;
		height: 2.05rem;
		border-radius: 0.55rem;
		background: linear-gradient(#12324b, #1d4666);
		border: 2px solid #3d6a8c;
		box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.35);
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		box-sizing: border-box;
	}

	.sb-eye {
		width: 0.46rem;
		height: 0.6rem;
		margin-top: -0.42rem;
		border-radius: 45%;
		background: #8fe9ff;
		box-sizing: border-box;
		transition:
			width 150ms ease,
			height 150ms ease,
			border-radius 150ms ease,
			background 150ms ease;
	}

	.sb-mouth {
		position: absolute;
		left: 50%;
		bottom: 0.3rem;
		width: 0.9rem;
		height: 0.4rem;
		margin-left: -0.45rem;
		border-bottom: 2.5px solid #8fe9ff;
		border-radius: 0 0 50% 50%;
		box-sizing: border-box;
		transition:
			width 150ms ease,
			height 150ms ease,
			margin-left 150ms ease;
	}

	.sb-robot.happy .sb-mouth {
		width: 1.2rem;
		height: 0.58rem;
		margin-left: -0.6rem;
		border-bottom-width: 3px;
	}

	.sb-robot.happy .sb-eye {
		background: #b6f6c0;
	}

	.sb-robot.surprised .sb-eye {
		width: 0.56rem;
		height: 0.56rem;
		border-radius: 50%;
		background: #ffd66e;
		margin-top: -0.42rem;
	}

	.sb-robot.surprised .sb-mouth {
		width: 0.44rem;
		height: 0.5rem;
		margin-left: -0.22rem;
		border: 2.5px solid #ffd66e;
		border-radius: 50%;
		background: #ffd66e;
		box-sizing: border-box;
	}

	.sb-robot-body {
		position: relative;
		z-index: 1;
		width: 2.9rem;
		height: 1.95rem;
		margin-top: -0.15rem;
		border-radius: 0.55rem;
		background: linear-gradient(#8db9dc, #6396bf);
		border: 3px solid #4f7a9f;
		box-shadow: 0 3px 0 #466e91;
		box-sizing: border-box;
	}

	.sb-bolt {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.6rem;
		height: 0.6rem;
		margin: -0.3rem 0 0 -0.3rem;
		border-radius: 50%;
		background: #ffd66e;
		border: 2px solid #d99a1f;
		box-sizing: border-box;
	}

	.sb-belt-wrap {
		flex: 1;
		min-width: 0;
	}

	.sb-belt {
		position: relative;
		border-radius: 0.9rem;
		background: linear-gradient(#565f72, #414958);
		border: 3px solid #333b49;
		padding: 0.42rem 0.5rem;
		box-shadow:
			inset 0 0.3rem 0.45rem rgba(0, 0, 0, 0.28),
			0 4px 0 #2c323f;
		overflow: hidden;
		box-sizing: border-box;
	}

	.sb-belt-stripes {
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(
			90deg,
			rgba(255, 255, 255, 0.1) 0 18px,
			transparent 18px 36px
		);
		animation: sb-belt-move 1.2s linear infinite;
		pointer-events: none;
	}

	@keyframes sb-belt-move {
		0% {
			background-position: 0 0;
		}
		100% {
			background-position: 36px 0;
		}
	}

	.sb-belt-fruits {
		position: relative;
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.12rem 0.26rem;
		min-height: 3.4rem;
	}

	.sb-fruit {
		position: relative;
		width: 2.5rem;
		height: 2.5rem;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.sb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sb-fruit.sorting {
		z-index: 6;
		animation: sb-sort-left 480ms cubic-bezier(0.45, 0, 0.8, 0.6) both;
		animation-delay: calc(var(--i, 0) * 50ms);
	}

	.sb-stage.sort-right .sb-fruit.sorting {
		animation-name: sb-sort-right;
	}

	@keyframes sb-sort-left {
		0% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
		65% {
			opacity: 1;
		}
		100% {
			transform: translate(-2.6rem, 8.8rem) scale(0.5) rotate(-55deg);
			opacity: 0;
		}
	}

	@keyframes sb-sort-right {
		0% {
			transform: translate(0, 0) scale(1) rotate(0deg);
			opacity: 1;
		}
		65% {
			opacity: 1;
		}
		100% {
			transform: translate(2.6rem, 8.8rem) scale(0.5) rotate(55deg);
			opacity: 0;
		}
	}

	.sb-rollers {
		display: flex;
		justify-content: space-between;
		padding: 0.35rem 0.6rem 0;
	}

	.sb-roller {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		background: #8ea3b8;
		border: 2px solid #5f7b93;
		box-sizing: border-box;
	}

	.sb-bins {
		position: relative;
		z-index: 3;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.7rem;
		max-width: 27rem;
		margin: 0 auto;
		padding: 0.75rem 0.8rem 0.9rem;
		box-sizing: border-box;
	}

	.sb-bin {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.12rem;
		min-height: 4.3rem;
		padding: 0.65rem 0.5rem 0.55rem;
		border-radius: 0.9rem 0.9rem 1.25rem 1.25rem;
		border: 3px solid #3f7fc4;
		background: #e7f0fc;
		color: #275a94;
		font-weight: 800;
		box-shadow: 0 4px 0 #2f5f95;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease,
			transform 140ms ease,
			box-shadow 150ms ease;
	}

	.sb-bin-even {
		border-color: #2f9e8f;
		background: #e3f6f1;
		color: #1e6f65;
		box-shadow: 0 4px 0 #23786c;
	}

	.sb-bin-odd {
		border-color: #3f7fc4;
		background: #e7f0fc;
		color: #275a94;
		box-shadow: 0 4px 0 #2f5f95;
	}

	.sb-bin-lip {
		position: absolute;
		left: 12%;
		right: 12%;
		top: -0.5rem;
		height: 0.5rem;
		border-radius: 0.35rem 0.35rem 0 0;
		background: #2f9e8f;
		border: 2px solid #23786c;
		border-bottom: none;
		box-sizing: border-box;
	}

	.sb-bin-odd .sb-bin-lip {
		background: #e08a82;
		border-color: #c46a62;
	}

	.sb-bin-dots {
		display: flex;
		gap: 0.2rem;
		line-height: 1;
	}

	.sb-bin-dots i {
		display: block;
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.75;
	}

	.sb-bin-word {
		font-size: 1.34rem;
		line-height: 1.1;
	}

	.sb-bin:active:not(:disabled) {
		transform: translateY(2px);
	}

	.sb-bin.good {
		border-color: #6fbf73;
		background: #eef9ea;
		color: #2d6b32;
		box-shadow:
			0 0 0 4px rgba(111, 191, 115, 0.26),
			0 4px 0 #4f9a54;
	}

	.sb-bin.good .sb-bin-lip {
		background: #8fd392;
		border-color: #4f9a54;
	}

	.sb-bin.wrong {
		border-color: #e4574f;
		background: #fdecea;
		color: #b93a34;
		box-shadow: 0 4px 0 #b93a34;
		animation: eo-shake 380ms ease;
	}

	.sb-bin.wrong .sb-bin-lip {
		background: #f09a94;
		border-color: #b93a34;
	}

	/* ── Tray ─────────────────────────────────────────────────────────────── */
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

	/* ── Fixed dev-only switcher ──────────────────────────────────────────── */
	.proto-switcher {
		position: fixed;
		left: 50%;
		bottom: 0.8rem;
		transform: translateX(-50%);
		z-index: 70;
		display: flex;
		align-items: center;
		gap: 0.45rem;
		max-width: calc(100vw - 1rem);
		padding: 0.3rem 0.4rem;
		border-radius: 999px;
		border: 1.5px solid #e6cfa8;
		background: rgba(255, 251, 242, 0.96);
		box-shadow: 0 0.35rem 0.9rem rgba(90, 60, 25, 0.22);
		backdrop-filter: blur(6px);
		box-sizing: border-box;
	}

	.proto-switcher-arrow {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		border: 2px solid #e8c98d;
		background: #fff3d6;
		color: #7a4a12;
		font: inherit;
		font-size: 1.15rem;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
		transition:
			background 140ms ease,
			transform 140ms ease;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.proto-switcher-arrow:hover {
		background: #ffe6b0;
		transform: translateY(-1px);
	}

	.proto-switcher-arrow:active {
		transform: translateY(1px);
	}

	.proto-switcher-label {
		min-width: 0;
		padding: 0 0.25rem;
		font-size: 0.78rem;
		font-weight: 700;
		color: #6b4a22;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.proto-switcher-label strong {
		display: inline-grid;
		place-items: center;
		width: 1.45rem;
		height: 1.45rem;
		margin-right: 0.1rem;
		border-radius: 50%;
		background: #f5a623;
		color: #fff;
		font-size: 0.78rem;
	}

	@media (max-width: 900px) {
		.proto-work {
			grid-template-columns: minmax(0, 1fr);
		}

		.proto-state {
			position: static;
		}

		.proto-state dl {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.3rem 0.9rem;
		}
	}

	@media (max-width: 680px) {
		.proto-banner {
			padding: 0.9rem 1rem;
		}

		.proto-banner h1 {
			font-size: 1.4rem;
		}

		.proto-tabs {
			grid-template-columns: 1fr;
			gap: 0.45rem;
		}

		.proto-tab {
			padding: 0.5rem 0.65rem;
		}

		.proto-play-card {
			padding: 0.95rem 0.6rem 0.85rem;
		}

		.proto-title {
			font-size: 1.55rem;
		}

		.proto-sub {
			font-size: 0.82rem;
		}

		.eo-helper {
			font-size: 0.8rem;
			padding: 0.3rem 0.65rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.eo-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* A */
		.pp-picnic {
			padding: 3.2rem 0.35rem 0.3rem;
		}

		.pp-blanket {
			padding: 1.5rem 0.38rem 0.42rem;
		}

		.pp-row {
			gap: 0.35rem;
		}

		.pp-bunny {
			width: 3.4rem;
			height: 3.4rem;
		}

		.pp-bunny :global(svg) {
			width: 3rem;
			height: 3rem;
		}

		.pp-platter {
			min-height: 7.8rem;
			padding: 0.4rem 0.32rem;
			border-width: 3px;
		}

		.pp-pairs {
			gap: 0.32rem 0.3rem;
		}

		.pp-pair {
			min-height: 2.8rem;
			padding: 0.16rem 0.18rem;
		}

		.pp-fruit {
			width: 2.1rem;
			height: 2.1rem;
		}

		.pp-pile-fruit {
			width: 2.25rem;
			height: 2.25rem;
		}

		.pp-leftover {
			width: 5.4rem;
			min-height: 2.8rem;
		}

		.pp-leftover-badge {
			right: -0.45rem;
			top: -0.62rem;
			font-size: 0.54rem;
		}

		.pp-signs,
		.bc-tags {
			gap: 0.5rem;
			padding-left: 0.35rem;
			padding-right: 0.35rem;
		}

		.pp-sign,
		.bc-tag {
			flex: 1;
			min-width: 0;
			max-width: 9.4rem;
			min-height: 3.35rem;
			font-size: 1.24rem;
			padding-left: 0.6rem;
		}

		.bc-tag {
			padding-left: 1.5rem;
		}

		/* B */
		.bc-porch {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.55rem;
			padding: 3.3rem 0.45rem 0.3rem;
		}

		.bc-crate {
			padding: 0.85rem 0.35rem 0.45rem;
		}

		.bc-fruits {
			grid-template-columns: repeat(5, minmax(0, 2.95rem));
			gap: 0.24rem 0.22rem;
			padding: 0.1rem 0.05rem 0.2rem;
		}

		.bc-fruit {
			min-width: 2.75rem;
			min-height: 2.75rem;
			padding: 0.12rem;
		}

		.bc-fruit-art {
			width: 2.1rem;
			height: 2.1rem;
		}

		.bc-cards {
			min-height: 3.4rem;
			padding: 0.28rem 0.2rem;
		}

		.bc-card {
			min-height: 2.45rem;
		}

		/* C */
		.sb-top {
			flex-direction: column;
			align-items: stretch;
			gap: 0.3rem;
			padding: 1.15rem 0.45rem 0.2rem;
		}

		.sb-robot {
			align-self: center;
			width: 4.3rem;
			transform-origin: 50% 100%;
		}

		.sb-robot-head {
			width: 3.8rem;
			height: 2.85rem;
		}

		.sb-screen {
			width: 2.8rem;
			height: 1.85rem;
		}

		.sb-robot-body {
			width: 2.55rem;
			height: 1.7rem;
		}

		.sb-arm {
			top: 3.25rem;
		}

		.sb-belt {
			padding: 0.38rem 0.35rem;
		}

		.sb-belt-fruits {
			gap: 0.08rem 0.16rem;
			min-height: 3rem;
		}

		.sb-fruit {
			width: 2.15rem;
			height: 2.15rem;
		}

		.sb-bins {
			gap: 0.55rem;
			padding: 0.65rem 0.5rem 0.75rem;
		}

		.sb-bin {
			min-height: 4rem;
			padding: 0.55rem 0.3rem 0.45rem;
		}

		.sb-bin-word {
			font-size: 1.22rem;
		}

		.proto-tray {
			padding: 0.85rem 0.8rem 0.9rem;
		}

		.cue-grid {
			gap: 0.4rem;
		}

		.cue-item figcaption {
			font-size: 0.56rem;
		}

		.proto-switcher {
			bottom: 0.55rem;
			font-size: 0.74rem;
		}

		.proto-switcher-label {
			font-size: 0.72rem;
		}
	}

	@media (max-width: 370px) {
		.eo-helper {
			font-size: 0.76rem;
		}

		.proto-switcher-label {
			max-width: 11.5rem;
		}
	}

	/* ── Reduced motion ───────────────────────────────────────────────────── */
	@media (prefers-reduced-motion: reduce) {
		.proto-shell :where(*),
		.proto-shell :where(*)::before,
		.proto-shell :where(*)::after,
		.proto-switcher :where(*) {
			animation: none !important;
			transition: none !important;
		}

		.eo-burst,
		.eo-spark,
		.pp-burst,
		.pp-spark,
		.bc-burst,
		.bc-spark,
		.sb-burst,
		.sb-spark {
			display: none !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover {
			transform: none !important;
		}

		.pp-pair,
		.pp-leftover,
		.bc-card {
			opacity: 1 !important;
			transform: none !important;
		}

		.pp-leftover .pp-fruit {
			transform: none !important;
		}

		.sb-robot.surprised .sb-arm-l,
		.sb-robot.surprised .sb-arm-r {
			transform: none !important;
		}
	}
</style>
