<script lang="ts">
	/**
	 * THROWAWAY PROTOTYPE — Same number redesign, round 1 (3 mechanics).
	 * All three mechanics solve the same four demo boards (levels 1, 4, 7, 10)
	 * and reuse only the 10 approved shared realistic fruit.* stickers (plus the
	 * shared realistic bunny face.happy in A and B):
	 *   A Picnic twin plates — count both wooden plates, tap Same or Different; honey links join matching fruit.
	 *   B Bunny's buddy-pair trays — manually pack one fruit from each crate into the Pair tray, then answer.
	 *   C Number-bot scanner — count both glass scanner windows, press Same or Different; the beam links pairs.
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
		TOTAL_HONEY_PIPS,
		fruitArtKey,
		isPrototypeKey,
		mechanicConfig,
		type PrototypeMechanicKey,
		type SameNumberDemoAnswer
	} from '#lib/same-number-prototype.js';
	import BunnyFace from '#lib/components/BunnyFace.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import FruitArt from '#lib/components/FruitArt.svelte';

	const SHOW_SWITCHER = import.meta.env.DEV;
	const ADVANCE_MS = 1040;
	const WRONG_MS = 900;
	const PAIR_BUSY_MS = 220;
	const SCAN_STAGGER_MS = 45;
	const SCAN_BASE_MS = 420;
	const SPARKS = [
		{ x: '-2rem', y: '-1.5rem', r: '-25deg', d: 0 },
		{ x: '1.8rem', y: '-1.7rem', r: '20deg', d: 40 },
		{ x: '-1.9rem', y: '1.2rem', r: '15deg', d: 80 },
		{ x: '2rem', y: '1.1rem', r: '-20deg', d: 30 },
		{ x: '0.2rem', y: '-2.1rem', r: '10deg', d: 70 },
		{ x: '-0.3rem', y: '1.9rem', r: '-10deg', d: 55 }
	] as const;
	const FLOWERS = [0, 1, 2, 3];
	const BUTTERFLIES = [0, 1];

	const variant = page.url.searchParams.get('variant');
	let iteration = $state<PrototypeMechanicKey>(isPrototypeKey(variant) ? variant : 'A');
	const active = $derived(mechanicConfig(iteration));
	const prefix = $derived(iteration === 'A' ? 'pp' : iteration === 'B' ? 'bp' : 'nb');
	const locale = $derived(getLocale() as (typeof locales)[number]);
	const backHref = $derived(localizeHref('/play/same-number', { locale }));

	const goal = $derived(m.samenum_desc());
	const promptText = $derived(m.samenum_prompt());
	const hintText = $derived(m.samenum_hint());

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

	function range(n: number): number[] {
		return Array.from({ length: n }, (_, i) => i);
	}
	function answerWord(id: SameNumberDemoAnswer): string {
		return id === 'same' ? 'Same' : 'Different';
	}

	// ── Shared game state (one active iteration; switching resets fresh) ────
	let board = $state(0);
	let pips = $state<boolean[]>([false, false, false]);
	let done = $state(false);
	let feedback = $state<'correct' | 'wrong' | null>(null);
	let picked = $state<SameNumberDemoAnswer | null>(null);
	let misses = $state(0);
	let scanDone = $state(false);

	// B — buddy-pair trays (remaining fruit ids per crate, selected fruit, packed pair cards)
	let bpLeft = $state<number[]>(Array.from({ length: DEMO_BOARDS[0].left }, (_, i) => i));
	let bpRight = $state<number[]>(Array.from({ length: DEMO_BOARDS[0].right }, (_, i) => i));
	let bpSelected = $state<{ side: 'left' | 'right'; id: number } | null>(null);
	let bpPairs = $state<{ id: number; leftId: number; rightId: number }[]>([]);
	let bpBusy = $state(false);
	let pairSeq = 0;

	// A / C — measured one-to-one link coordinates (relative to the plates/windows wrapper)
	let linkPaths = $state<{ x1: number; y1: number; x2: number; y2: number }[]>([]);
	let linkW = $state(0);
	let linkH = $state(0);

	const current = $derived(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
	const correct = $derived(feedback === 'correct' && picked === current.answer);
	const linkCount = $derived(Math.min(current.left, current.right));
	const bpAwake = $derived(bpLeft.length === 0 || bpRight.length === 0);
	const bpSelectedPos = $derived.by(() => {
		if (!bpSelected) return '';
		const list = bpSelected.side === 'left' ? bpLeft : bpRight;
		const pos = list.indexOf(bpSelected.id);
		return pos >= 0 ? String(pos) : '';
	});
	const phase = $derived.by(() => {
		if (iteration === 'A') return feedback === 'correct' ? 'done' : 'answer';
		if (iteration === 'B') {
			if (feedback === 'correct') return 'done';
			return bpAwake ? 'answer' : 'pair';
		}
		if (feedback === 'correct') return scanDone ? 'done' : 'scanning';
		return 'answer';
	});

	function resetBp(b: (typeof DEMO_BOARDS)[number]): void {
		bpLeft = range(b.left);
		bpRight = range(b.right);
		bpSelected = null;
		bpPairs = [];
		bpBusy = false;
	}
	function resetBoardState(): void {
		feedback = null;
		picked = null;
		scanDone = false;
		resetBp(DEMO_BOARDS[board] ?? DEMO_BOARDS[0]);
		linkPaths = [];
	}
	function start(): void {
		timers.clear();
		board = 0;
		pips = [false, false, false];
		done = false;
		misses = 0;
		feedback = null;
		picked = null;
		scanDone = false;
		bpBusy = false;
		bpSelected = null;
		bpPairs = [];
		resetBp(DEMO_BOARDS[0]);
		linkPaths = [];
	}
	function finishBoard(): void {
		if (board < TOTAL_HONEY_PIPS) {
			pips = pips.map((filled, index) => (index === board ? true : filled));
		}
		if (board + 1 >= TOTAL_DEMO_BOARDS) {
			feedback = null;
			picked = null;
			scanDone = false;
			bpBusy = false;
			linkPaths = [];
			done = true;
		} else {
			board += 1;
			resetBoardState();
		}
	}
	function pick(choice: SameNumberDemoAnswer): void {
		if (!alive || done || feedback !== null) return;
		if (iteration === 'B' && !bpAwake) return;
		if (choice === current.answer) {
			picked = choice;
			feedback = 'correct';
			if (iteration === 'C') {
				scanDone = false;
				const pairs = Math.min(current.left, current.right);
				timers.later(SCAN_BASE_MS + SCAN_STAGGER_MS * Math.max(0, pairs - 1), () => {
					scanDone = true;
				});
			}
			timers.later(ADVANCE_MS, finishBoard);
		} else {
			picked = choice;
			feedback = 'wrong';
			misses += 1;
			timers.later(WRONG_MS, () => {
				feedback = null;
				picked = null;
			});
		}
	}
	function bpTapFruit(side: 'left' | 'right', id: number): void {
		if (!alive || done || feedback !== null || iteration !== 'B') return;
		if (bpBusy) return;
		const list = side === 'left' ? bpLeft : bpRight;
		if (!list.includes(id)) return;
		if (bpSelected === null) {
			bpSelected = { side, id };
			return;
		}
		if (bpSelected.side === side) {
			bpSelected = bpSelected.id === id ? null : { side, id };
			return;
		}
		const leftId = side === 'left' ? id : bpSelected.id;
		const rightId = side === 'right' ? id : bpSelected.id;
		if (!bpLeft.includes(leftId) || !bpRight.includes(rightId)) {
			bpSelected = null;
			return;
		}
		bpPairs = [...bpPairs, { id: ++pairSeq, leftId, rightId }];
		bpLeft = bpLeft.filter((x) => x !== leftId);
		bpRight = bpRight.filter((x) => x !== rightId);
		bpSelected = null;
		bpBusy = true;
		timers.later(PAIR_BUSY_MS, () => {
			bpBusy = false;
		});
	}

	// Measure one-to-one link lines once the correct fruit classes are in the DOM.
	$effect(() => {
		const isCorrect = feedback === 'correct';
		const b = board;
		const iter = iteration;
		if (!isCorrect || (iter !== 'A' && iter !== 'C')) {
			linkPaths = [];
			return;
		}
		const stage = document.querySelector(iter === 'A' ? '.pp-stage' : '.nb-stage');
		const wrap = stage?.querySelector(iter === 'A' ? '.pp-plates' : '.nb-windows') ?? null;
		if (!wrap) {
			linkPaths = [];
			return;
		}
		const leftSel =
			iter === 'A' ? '[data-plate="left"] [data-fruit]' : '[data-window="left"] [data-fruit]';
		const rightSel =
			iter === 'A' ? '[data-plate="right"] [data-fruit]' : '[data-window="right"] [data-fruit]';
		const groupA = [...wrap.querySelectorAll<HTMLElement>(leftSel)];
		const groupB = [...wrap.querySelectorAll<HTMLElement>(rightSel)];
		if (groupA.length === 0 || groupB.length === 0) {
			linkPaths = [];
			return;
		}
		const wb = wrap.getBoundingClientRect();
		const n = Math.min(groupA.length, groupB.length);
		const next: { x1: number; y1: number; x2: number; y2: number }[] = [];
		for (let i = 0; i < n; i++) {
			const a = groupA[i].getBoundingClientRect();
			const c = groupB[i].getBoundingClientRect();
			next.push({
				x1: Math.round((a.left + a.width / 2 - wb.left) * 10) / 10,
				y1: Math.round((a.top + a.height / 2 - wb.top) * 10) / 10,
				x2: Math.round((c.left + c.width / 2 - wb.left) * 10) / 10,
				y2: Math.round((c.top + c.height / 2 - wb.top) * 10) / 10
			});
		}
		linkW = Math.round(wb.width * 10) / 10;
		linkH = Math.round(wb.height * 10) / 10;
		linkPaths = next;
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
		start();
	}

	onDestroy(() => {
		alive = false;
		timers.clear();
	});

	const helper = $derived.by(() => {
		const b = current;
		const pairs = Math.min(b.left, b.right);
		const extra = Math.abs(b.left - b.right);
		const isSame = b.answer === 'same';
		if (correct && picked !== null) {
			if (iteration === 'A') {
				return isSame
					? `Yes! ${b.left} and ${b.right} are the same — every fruit found a partner.`
					: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs linked and ${extra} left over.`;
			}
			if (iteration === 'B') {
				return isSame
					? `Yes! ${b.left} and ${b.right} are the same — both crates are empty.`
					: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs packed and ${extra} left over.`;
			}
			return isSame
				? `Yes! ${b.left} and ${b.right} are the same — the scanner linked every fruit.`
				: `Yes! ${b.left} and ${b.right} are different — ${pairs} pairs linked and ${extra} left over.`;
		}
		if (iteration === 'A') {
			return 'Count the fruit on both wooden plates. Then tap the Same or Different sign!';
		}
		if (iteration === 'B') {
			return bpAwake
				? 'The signs are awake! Tap Same or Different — check the pair cards and any fruit left over.'
				: 'Tap one fruit in each crate to pack a buddy pair. Fill the Pair tray until one crate is empty!';
		}
		return 'Count the fruit in both scanner windows. Then press Same or Different on the robot console!';
	});

	const bpNote = $derived(
		bpAwake
			? 'Signs awake — tap Same or Different!'
			: 'Pair fruit until one crate is empty to wake the signs.'
	);

	const statePanel = $derived.by(() => {
		let choice = '—';
		let result: 'idle' | 'correct' | 'wrong' | 'done' = 'idle';
		if (done) {
			result = 'done';
		} else if (feedback === 'correct' && picked !== null) {
			result = 'correct';
			choice = `${answerWord(picked)} ✓`;
		} else if (feedback === 'wrong' && picked !== null) {
			result = 'wrong';
			choice = `Picked ${answerWord(picked)} · not right`;
		}
		const progress = done ? '—' : feedback === 'correct' ? '1 / 1' : '0 / 1';
		return {
			board: done
				? `${TOTAL_DEMO_BOARDS} / ${TOTAL_DEMO_BOARDS}`
				: `${board + 1} / ${TOTAL_DEMO_BOARDS}`,
			equation: done ? '—' : `${current.left} ? ${current.right}`,
			progress,
			choice,
			result,
			misses
		};
	});
</script>

{#snippet burst(p: string)}
	{#if feedback === 'correct'}
		<span class="sn-burst {p}-burst" aria-hidden="true">
			{#each SPARKS as spark, index (index)}
				<i
					class="sn-spark {p}-spark"
					style={`--dx:${spark.x}; --dy:${spark.y}; --rot:${spark.r}; --delay:${spark.d}ms;`}
				></i>
			{/each}
		</span>
	{/if}
{/snippet}

<svelte:head>
	<title>Lumi — Same number redesign round 1 (3 mechanics)</title>
</svelte:head>

<a class="btn back-link" href={backHref}>← {m.allLevels()}</a>

<div class="proto-shell">
	<section class="proto-banner">
		<span class="proto-badge">Prototype · round 1 (mechanics) · not shipped</span>
		<h1>Same number — mechanics</h1>
		<p>
			Learning goal: <strong>{goal}</strong> Existing shape: prompt <code>samenum_prompt</code>
			<strong class="proto-prompt">“{promptText}”</strong> with hint <code>samenum_hint</code>
			<strong class="proto-hint">“{hintText}”</strong> and two answer choices Same / Different (<code>
				samenum_same
			</code>
			/ <code>samenum_different</code>: “{m.samenum_same()}” / “{m.samenum_different()}”). Four demo
			boards mirror the level ladder (levels 1, 4, 7, 10) with widening piles: {#each DEMO_BOARDS as b, index (b.id)}{index >
				0
					? '; '
					: ''}Board {b.id} Level {b.level} · {b.fruit} · left {b.left} / right {b.right} → {b.answer}
				· choices {b.options.map((o) => (o === 'same' ? 'Same' : 'Different')).join(' · ')}{/each}.
			In every mechanic the two piles are countable realistic fruit stickers (never printed
			pile-count numerals on the stage) and the child compares them and taps Same or Different:
			<strong>A Picnic twin plates</strong>
			— a sunny picnic meadow with sky, pulsing sun, two clouds, hills, grass, a red gingham blanket,
			wicker hamper, flowers, butterflies and the shared bunny picnicking; two wooden plates hold the
			two realistic fruit piles and two wooden signs/buttons read Same / Different. Tap the right sign
			and honey one-to-one links animate between matching fruit across the plates (same: every fruit gets
			a partner; different: min(left, right) pairs link while leftover extra fruit on the bigger plate
			glow coral/honey and bounce), the signs turn green, 6 sparks burst and the bunny hops; a wrong sign
			wobbles coral and locks.
			<strong>B Bunny's buddy-pair trays</strong>
			— a sunny farmhouse porch table with a wooden crate left, a wooden crate right, a central honey
			Pair tray and the shared bunny helper peeking. Manual pairing: tap one fruit in the left crate (honey
			selection ring) then one in the right crate (or reverse order) to fly a buddy pair card into the
			Pair tray — both crates shrink by 1, a 220 ms busy guard ignores extra taps, and tapping the same
			side twice switches or deselects cleanly. Keep pairing until one crate is empty (or both empty):
			leftover fruit stay in the larger crate and the wooden Same / Different signs wake (they start asleep/disabled;
			taps before wake are no-ops). Tap the right sign and the signs turn green, pair cards glow, leftover
			fruit pulse coral/honey and bounce, 6 sparks burst and the bunny hops; a wrong sign wobbles coral
			and locks for 900 ms with pairing preserved. Same boards finish with both crates empty; different
			boards leave leftovers in the bigger crate. <strong>C Number-bot scanner</strong>
			— a toy-factory checkout with a friendly CSS boxy number-bot (screen face, blinking antenna, arms)
			behind a conveyor/tray holding two glass scanner windows with the two fruit piles and two big chunky
			robot-console buttons Same / Different. Press the right button and a scanner light beam sweeps across
			both windows while honey links join the fruit one-to-one (45 ms stagger), the bot's screen shows
			the localized answer word (Same / Different) in green, 6 sparks burst and the robot's arms go up;
			a wrong button turns the screen and button coral and the robot shakes. Every right answer gives
			localized
			<code>correctTap</code> in green, a green helper line, 6 sparks, a 1040 ms hold while the
			honey pip waits empty and then fills/advances, then the next board; every wrong answer shows
			localized
			<code>tryAgain</code> “Try again!” with a 900 ms lock (answer controls disabled and ignored,
			no fail state, misses counted). The 4th board win shows three stars, realistic apple +
			watermelon art in a dashed wooden frame, Confetti and Play again. Shared art only: the 10
			approved shared realistic
			<code>fruit.*</code>
			stickers via <code>FruitArt</code> and the shared bunny <code>face.happy</code> in A/B — no new
			stickers, art keys or messages.
		</p>
	</section>

	<div class="proto-tabs" role="tablist" aria-label="Same number round 1 mechanics">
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
					<div class="sn-win-art" aria-hidden="true">
						<span class="sn-win-cue"><FruitArt fruit="apple" i={0} /></span>
						<span class="sn-win-cue"><FruitArt fruit="watermelon" i={2} /></span>
					</div>
					<h2>{active.doneTitle}</h2>
					<p>{active.doneSubtitle}</p>
					<div class="sn-win-stars" aria-hidden="true">
						<span>★</span><span>★</span><span>★</span>
					</div>
					<button class="btn" type="button" onclick={start}>Play again</button>
				</div>
			{:else}
				<p class="proto-kicker">Board {board + 1} of {TOTAL_DEMO_BOARDS} · {current.label}</p>
				<h2 class="proto-title">{m.samenum_name()}</h2>
				<p class="proto-sub">{active.subtitle}</p>
				<p class="sn-prompt">{promptText}</p>
				<p class="sn-helper {prefix}-helper" class:good={correct}>{helper}</p>
				<div class="sn-pips {prefix}-pips" aria-hidden="true">
					{#each pips as filled, index (index)}
						<span class="sn-pip {prefix}-pip" class:full={filled}></span>
					{/each}
				</div>

				{#if iteration === 'A'}
					<div
						class="sn-stage pp-stage"
						data-iteration="A"
						data-board={board + 1}
						data-phase={phase}
						data-left={current.left}
						data-right={current.right}
						data-feedback={feedback ?? ''}
						data-links={correct ? linkCount : 0}
					>
						<span class="pp-sky" aria-hidden="true"></span>
						<span class="pp-sun" aria-hidden="true"></span>
						<span class="pp-cloud c1" aria-hidden="true"></span>
						<span class="pp-cloud c2" aria-hidden="true"></span>
						<span class="pp-hill back" aria-hidden="true"></span>
						<span class="pp-hill front" aria-hidden="true"></span>
						<span class="pp-grass" aria-hidden="true"></span>
						<span class="pp-blanket" aria-hidden="true"></span>
						<span class="pp-hamper" aria-hidden="true">
							<i class="pp-hamper-lid"></i>
							<i class="pp-hamper-handle"></i>
							<i class="pp-hamper-weave"></i>
						</span>
						<span class="pp-flowers" aria-hidden="true">
							{#each FLOWERS as i (i)}<i class="pp-flower f{i + 1}"></i>{/each}
						</span>
						{#each BUTTERFLIES as i (i)}
							<i class="pp-butterfly b{i + 1}" aria-hidden="true"></i>
						{/each}
						<span
							class="pp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={2} />
						</span>
						{#key board}
							<div class="pp-plates">
								<div class="pp-plate left" data-plate="left">
									{#each range(current.left) as i (i)}
										<span
											class="pp-fruit"
											class:linked={correct && i < linkCount}
											class:leftover={correct && current.left > current.right && i >= linkCount}
											data-fruit={i}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								<div class="pp-plate right" data-plate="right">
									{#each range(current.right) as i (i)}
										<span
											class="pp-fruit"
											class:linked={correct && i < linkCount}
											class:leftover={correct && current.right > current.left && i >= linkCount}
											data-fruit={i}
										>
											<FruitArt fruit={current.fruit} {i} />
										</span>
									{/each}
								</div>
								{#if correct && linkPaths.length > 0}
									<svg
										class="pp-links"
										viewBox={`0 0 ${linkW} ${linkH}`}
										width={linkW}
										height={linkH}
										aria-hidden="true"
									>
										{#each linkPaths as link, i (i)}
											<line
												class="pp-link"
												x1={link.x1}
												y1={link.y1}
												x2={link.x2}
												y2={link.y2}
												pathLength="1"
												style={`--i:${i}`}
											/>
										{/each}
									</svg>
								{/if}
							</div>
						{/key}
						<div class="pp-signs">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt pp-sign {opt}"
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onclick={() => pick(opt)}
								>
									{opt === 'same' ? m.samenum_same() : m.samenum_different()}
								</button>
							{/each}
						</div>
						{@render burst('pp')}
					</div>
				{:else if iteration === 'B'}
					<div
						class="sn-stage bp-stage"
						data-iteration="B"
						data-board={board + 1}
						data-phase={phase}
						data-paired={bpPairs.length}
						data-left={bpLeft.length}
						data-right={bpRight.length}
						data-selected-side={bpSelected?.side ?? 'none'}
						data-selected={bpSelectedPos}
						data-feedback={feedback ?? ''}
						data-awake={bpAwake}
					>
						<span class="bp-sky" aria-hidden="true"></span>
						<span class="bp-sun" aria-hidden="true"></span>
						<span class="bp-cloud c1" aria-hidden="true"></span>
						<span class="bp-cloud c2" aria-hidden="true"></span>
						<span class="bp-porch" aria-hidden="true"></span>
						<span class="bp-table" aria-hidden="true"></span>
						<span
							class="bp-bunny"
							class:hop={correct}
							class:oops={feedback === 'wrong'}
							role="img"
							aria-label="Bunny"
						>
							<BunnyFace emotion="happy" i={1} />
						</span>
						{#key board}
							<div class="bp-row">
								<div class="bp-crate left" data-crate="left" aria-label="Left crate">
									{#each bpLeft as id, pos (id)}
										<button
											class="bp-fruit"
											class:selected={bpSelected?.side === 'left' && bpSelected.id === id}
											class:leftover={correct && bpLeft.length > bpRight.length}
											type="button"
											data-fruit={pos}
											aria-label={`Left crate fruit ${pos + 1}`}
											aria-pressed={bpSelected?.side === 'left' && bpSelected.id === id}
											aria-disabled={feedback !== null || bpBusy}
											onclick={() => bpTapFruit('left', id)}
										>
											<FruitArt fruit={current.fruit} i={id} />
										</button>
									{/each}
								</div>
								<div class="bp-pair-tray" data-tray="pairs" aria-label="Pair tray">
									<span class="bp-tray-label">
										Pair tray <b class="bp-pair-count">{bpPairs.length}</b>
									</span>
									<div class="bp-pair-cards">
										{#each bpPairs as pair (pair.id)}
											<div
												class="bp-pair-card"
												class:glow={correct}
												data-pair-card
												data-pair={pair.id}
											>
												<span class="bp-mini"><FruitArt fruit={current.fruit} i={0} /></span>
												<span class="bp-pair-link" aria-hidden="true"></span>
												<span class="bp-mini"><FruitArt fruit={current.fruit} i={1} /></span>
											</div>
										{/each}
									</div>
									{#if bpPairs.length === 0}
										<span class="bp-tray-empty" aria-hidden="true">
											Tap one fruit from each crate
										</span>
									{/if}
								</div>
								<div class="bp-crate right" data-crate="right" aria-label="Right crate">
									{#each bpRight as id, pos (id)}
										<button
											class="bp-fruit"
											class:selected={bpSelected?.side === 'right' && bpSelected.id === id}
											class:leftover={correct && bpRight.length > bpLeft.length}
											type="button"
											data-fruit={pos}
											aria-label={`Right crate fruit ${pos + 1}`}
											aria-pressed={bpSelected?.side === 'right' && bpSelected.id === id}
											aria-disabled={feedback !== null || bpBusy}
											onclick={() => bpTapFruit('right', id)}
										>
											<FruitArt fruit={current.fruit} i={id} />
										</button>
									{/each}
								</div>
							</div>
						{/key}
						<p class="bp-signs-note">{bpNote}</p>
						<div class="bp-signs">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt bp-sign {opt}"
									class:asleep={!bpAwake}
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									data-asleep={!bpAwake}
									disabled={!bpAwake || feedback !== null}
									onclick={() => pick(opt)}
								>
									{opt === 'same' ? m.samenum_same() : m.samenum_different()}
								</button>
							{/each}
						</div>
						{@render burst('bp')}
					</div>
				{:else}
					<div
						class="sn-stage nb-stage"
						data-iteration="C"
						data-board={board + 1}
						data-phase={phase}
						data-left={current.left}
						data-right={current.right}
						data-feedback={feedback ?? ''}
						data-links={correct ? linkCount : 0}
					>
						<span class="nb-wall" aria-hidden="true"></span>
						<span class="nb-stripe" aria-hidden="true"></span>
						<div
							class="nb-bot"
							class:arms-up={correct}
							class:shake={feedback === 'wrong'}
							aria-hidden="true"
						>
							<span class="nb-antenna"><i class="nb-antenna-tip"></i></span>
							<div class="nb-head">
								<span class="nb-ear left"></span>
								<span class="nb-ear right"></span>
								<div
									class="nb-screen"
									class:good={correct}
									class:bad={feedback === 'wrong'}
									data-screen={correct ? 'good' : feedback === 'wrong' ? 'bad' : 'idle'}
								>
									{#if correct}
										<span class="nb-screen-word">
											{picked === 'same' ? m.samenum_same() : m.samenum_different()}
										</span>
									{:else}
										<span class="nb-eyes"><i></i><i></i></span>
										<span class="nb-mouth"></span>
									{/if}
								</div>
							</div>
							<div class="nb-body">
								<span class="nb-panel"><i></i><i></i><i></i></span>
							</div>
							<span class="nb-arm left"><i class="nb-claw"></i></span>
							<span class="nb-arm right"><i class="nb-claw"></i></span>
						</div>
						{#key board}
							<div class="nb-scanner">
								<span class="nb-belt" aria-hidden="true"></span>
								<div class="nb-windows">
									<div class="nb-window left" data-window="left">
										{#each range(current.left) as i (i)}
											<span
												class="nb-fruit"
												class:linked={correct && i < linkCount}
												class:leftover={correct && current.left > current.right && i >= linkCount}
												data-fruit={i}
											>
												<FruitArt fruit={current.fruit} {i} />
											</span>
										{/each}
									</div>
									<div class="nb-window right" data-window="right">
										{#each range(current.right) as i (i)}
											<span
												class="nb-fruit"
												class:linked={correct && i < linkCount}
												class:leftover={correct && current.right > current.left && i >= linkCount}
												data-fruit={i}
											>
												<FruitArt fruit={current.fruit} {i} />
											</span>
										{/each}
									</div>
									{#if correct}
										<span class="nb-beam" aria-hidden="true"></span>
									{/if}
									{#if correct && linkPaths.length > 0}
										<svg
											class="nb-links"
											viewBox={`0 0 ${linkW} ${linkH}`}
											width={linkW}
											height={linkH}
											aria-hidden="true"
										>
											{#each linkPaths as link, i (i)}
												<line
													class="nb-link"
													x1={link.x1}
													y1={link.y1}
													x2={link.x2}
													y2={link.y2}
													pathLength="1"
													style={`animation-delay:${i * SCAN_STAGGER_MS}ms`}
												/>
											{/each}
										</svg>
									{/if}
								</div>
							</div>
						{/key}
						<div class="nb-console">
							{#each current.options as opt (opt)}
								<button
									class="sn-opt nb-btn {opt}"
									class:good={correct && picked === opt}
									class:wrong={feedback === 'wrong' && picked === opt}
									type="button"
									data-answer={opt}
									disabled={feedback !== null}
									onclick={() => pick(opt)}
								>
									{opt === 'same' ? m.samenum_same() : m.samenum_different()}
								</button>
							{/each}
						</div>
						{@render burst('nb')}
					</div>
				{/if}

				<p
					class="feedback sn-feedback {prefix}-feedback"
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
					<dt>Checked</dt>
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

	<section class="proto-tray" aria-label="Fruits in Same number">
		<h2>
			Fruits in this game
			<small>
				10 shared realistic <code>fruit.*</code> stickers reused as countable piles in the stage and
				tray; A/B also reuse the shared realistic bunny <code>face.happy</code> — no new stickers, art
				keys or messages in this round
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

<svelte:window onkeydown={onSwitcherKey} />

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
		font-size: 1.7rem;
	}

	.proto-sub {
		margin: 0 auto 0.4rem;
		max-width: 34rem;
		text-align: center;
		color: var(--ink-soft);
		font-size: 0.85rem;
		line-height: 1.38;
	}

	.sn-prompt {
		margin: 0 auto 0.3rem;
		text-align: center;
		font-size: 1.32rem;
		font-weight: 800;
		line-height: 1.25;
		color: #6b4218;
	}

	.sn-helper {
		box-sizing: border-box;
		display: block;
		max-width: 34rem;
		margin: 0 auto 0.3rem;
		padding: 0.34rem 0.8rem;
		text-align: center;
		border-radius: 0.8rem;
		background: #fff7e6;
		color: #7a4a12;
		font-weight: 700;
		font-size: 0.86rem;
		line-height: 1.35;
		transition:
			background 180ms ease,
			color 180ms ease;
	}

	.sn-helper.good {
		background: #eef9ea;
		color: #2d6b32;
	}

	.sn-pips {
		display: flex;
		justify-content: center;
		align-items: center;
		gap: 0.45rem;
		margin: 0.2rem 0 0.5rem;
		min-height: 1.2rem;
	}

	.sn-pip {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		border-radius: 50%;
		background: #fffaf0;
		border: 2px solid #ecd9bd;
		transition:
			background 220ms ease,
			border-color 220ms ease,
			transform 220ms ease;
	}

	.sn-pip.full {
		background: #ffd66e;
		border-color: #e0ac3e;
		transform: scale(1.08);
	}

	.feedback {
		min-height: 1.8rem;
		margin: 0.5rem 0 0.1rem;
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

	.sn-stage {
		position: relative;
		overflow: clip;
		isolation: isolate;
		border-radius: 1.15rem;
		border: 2px solid #efdcc0;
		user-select: none;
	}

	.sn-stage button {
		-webkit-tap-highlight-color: transparent;
		touch-action: manipulation;
	}

	.sn-stage button:disabled {
		cursor: default;
	}

	/* ── Shared sparks & keyframes ────────────────────────────────────────── */
	.sn-burst {
		position: absolute;
		width: 0;
		height: 0;
		display: block;
		z-index: 9;
		pointer-events: none;
	}

	.sn-spark {
		position: absolute;
		left: 0;
		top: 0;
		width: 0.72rem;
		height: 0.72rem;
		margin: -0.36rem 0 0 -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 35%, #fff8cf, #ffd34d 55%, #f5a623);
		box-shadow: 0 0 0 2px #fff6d8;
		animation: sn-spark-burst 720ms ease-out both;
		animation-delay: var(--delay, 0ms);
	}

	@keyframes sn-spark-burst {
		0% {
			opacity: 0;
			transform: translate(0, 0) scale(0.3) rotate(var(--rot, 0deg));
		}
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(var(--dx, 0), var(--dy, 0)) scale(1.05) rotate(var(--rot, 0deg));
		}
	}

	@keyframes sn-sun-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.08);
		}
	}

	@keyframes sn-cloud-drift {
		from {
			transform: translateX(0);
		}
		to {
			transform: translateX(1.8rem);
		}
	}

	@keyframes sn-wobble {
		0%,
		100% {
			transform: rotate(0deg) translateX(0);
		}
		20% {
			transform: rotate(-4deg) translateX(-0.28rem);
		}
		45% {
			transform: rotate(4deg) translateX(0.26rem);
		}
		70% {
			transform: rotate(-2deg) translateX(-0.16rem);
		}
		88% {
			transform: rotate(1deg) translateX(0.1rem);
		}
	}

	@keyframes sn-bunny-hop {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		35% {
			transform: translateY(-0.95rem) rotate(-6deg);
		}
		65% {
			transform: translateY(-0.35rem) rotate(5deg);
		}
	}

	@keyframes sn-bunny-oops {
		0%,
		100% {
			transform: rotate(0deg);
		}
		25% {
			transform: rotate(-8deg);
		}
		60% {
			transform: rotate(7deg);
		}
		85% {
			transform: rotate(-3deg);
		}
	}

	@keyframes sn-leftover-bounce {
		from {
			transform: translateY(0) scale(1);
		}
		to {
			transform: translateY(-0.3rem) scale(1.08);
		}
	}

	@keyframes sn-link-draw {
		from {
			stroke-dashoffset: 1;
			opacity: 0.35;
		}
		to {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}

	/* ── Shared clouds ────────────────────────────────────────────────────── */
	.pp-cloud,
	.bp-cloud {
		position: absolute;
		width: 5.2rem;
		height: 1.7rem;
		border-radius: 999px;
		background: #ffffff;
		box-shadow: 0 0.25rem 0.5rem rgba(120, 165, 200, 0.18);
		z-index: 1;
		animation: sn-cloud-drift 9s ease-in-out infinite alternate;
	}

	.pp-cloud::before,
	.pp-cloud::after,
	.bp-cloud::before,
	.bp-cloud::after {
		content: '';
		position: absolute;
		border-radius: 50%;
		background: #ffffff;
	}

	.pp-cloud::before,
	.bp-cloud::before {
		left: 0.8rem;
		top: -0.6rem;
		width: 2.1rem;
		height: 2.1rem;
	}

	.pp-cloud::after,
	.bp-cloud::after {
		left: 2.4rem;
		top: -0.9rem;
		width: 2.5rem;
		height: 2.5rem;
	}

	.pp-cloud.c1 {
		left: 34%;
		top: 0.55rem;
	}

	.pp-cloud.c2 {
		right: 14%;
		top: 1.55rem;
		width: 4.1rem;
		height: 1.35rem;
		animation-duration: 11s;
		animation-delay: 0.9s;
	}

	.pp-cloud.c2::before {
		left: 0.55rem;
		top: -0.45rem;
		width: 1.6rem;
		height: 1.6rem;
	}

	.pp-cloud.c2::after {
		left: 1.75rem;
		top: -0.68rem;
		width: 1.9rem;
		height: 1.9rem;
	}

	.bp-cloud.c1 {
		left: 26%;
		top: 0.6rem;
	}

	.bp-cloud.c2 {
		left: 50%;
		top: 1.45rem;
		width: 4.1rem;
		height: 1.35rem;
		animation-duration: 11s;
		animation-delay: 0.9s;
	}

	.bp-cloud.c2::before {
		left: 0.55rem;
		top: -0.45rem;
		width: 1.6rem;
		height: 1.6rem;
	}

	.bp-cloud.c2::after {
		left: 1.75rem;
		top: -0.68rem;
		width: 1.9rem;
		height: 1.9rem;
	}

	/* ── A — Picnic twin plates ───────────────────────────────────────────── */
	.pp-stage {
		background: linear-gradient(180deg, #cdeafc 0%, #e8f6ff 46%, #fff7e4 60%, #fff1da 100%);
		padding: 0.6rem 0.6rem 0.75rem;
		min-height: 21rem;
	}

	.pp-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #c4e6fb 0%, #e5f5ff 40%, #fff6df 54%, #fbe7cb 100%);
		z-index: 0;
	}

	.pp-sun {
		position: absolute;
		top: 0.55rem;
		right: 0.75rem;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.42rem rgba(255, 224, 130, 0.32),
			0 0 1.4rem rgba(255, 208, 90, 0.6);
		z-index: 1;
		animation: sn-sun-pulse 2.6s ease-in-out infinite;
	}

	.pp-hill {
		position: absolute;
		border-radius: 50% 50% 0 0;
		z-index: 1;
	}

	.pp-hill.back {
		left: -8%;
		top: 26%;
		width: 62%;
		height: 28%;
		background: #bfe3a8;
	}

	.pp-hill.front {
		right: -10%;
		top: 30%;
		width: 66%;
		height: 26%;
		background: #a7d88f;
	}

	.pp-grass {
		position: absolute;
		left: 0;
		right: 0;
		top: 42%;
		bottom: 0;
		background: linear-gradient(180deg, #b6e295 0%, #97d27b 45%, #7fc268 100%);
		z-index: 1;
	}

	.pp-blanket {
		position: absolute;
		left: 3%;
		right: 3%;
		top: 46%;
		bottom: 0.55rem;
		border-radius: 1.1rem;
		border: 2px solid rgba(255, 255, 255, 0.72);
		background:
			repeating-linear-gradient(90deg, rgba(228, 87, 79, 0.36) 0 1.1rem, transparent 1.1rem 2.2rem),
			repeating-linear-gradient(0deg, rgba(228, 87, 79, 0.28) 0 1.1rem, transparent 1.1rem 2.2rem),
			#fff6ea;
		box-shadow: 0 0.35rem 0.8rem rgba(90, 55, 20, 0.18);
		z-index: 1;
	}

	.pp-hamper {
		position: absolute;
		left: 5rem;
		top: 1.15rem;
		width: 3.4rem;
		height: 2.2rem;
		z-index: 2;
		border-radius: 0.35rem 0.35rem 0.7rem 0.7rem;
		border: 2px solid #a56d34;
		background:
			repeating-linear-gradient(
				45deg,
				#d9a45f 0 0.28rem,
				#c28a45 0.28rem 0.42rem,
				#e2b271 0.42rem 0.7rem
			),
			#d2a05c;
		box-shadow: 0 0.2rem 0 #8f5c2a;
	}

	.pp-hamper-lid {
		position: absolute;
		left: -0.2rem;
		right: -0.2rem;
		top: -0.45rem;
		height: 0.66rem;
		border-radius: 0.4rem;
		border: 2px solid #a56d34;
		background: linear-gradient(#e8bc7c, #c58e4c);
	}

	.pp-hamper-handle {
		position: absolute;
		left: 50%;
		top: -1.05rem;
		width: 1.45rem;
		height: 0.85rem;
		margin-left: -0.725rem;
		border: 0.22rem solid #a56d34;
		border-bottom: none;
		border-radius: 0.9rem 0.9rem 0 0;
		box-sizing: border-box;
	}

	.pp-hamper-weave {
		position: absolute;
		inset: 0.14rem;
		border-radius: 0.28rem 0.28rem 0.5rem 0.5rem;
		background: repeating-linear-gradient(
			0deg,
			rgba(120, 70, 25, 0.22) 0 0.2rem,
			transparent 0.2rem 0.52rem
		);
	}

	.pp-flowers {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}

	.pp-flower {
		position: absolute;
		width: 0.95rem;
		height: 0.95rem;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#f7a8b8 37% 100%
		);
		box-shadow: 0 0 0 2px rgba(255, 250, 240, 0.55);
	}

	.pp-flower.f1 {
		left: 2.5%;
		bottom: 0.6rem;
	}

	.pp-flower.f2 {
		left: 13%;
		bottom: 0.35rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#b9a7f0 37% 100%
		);
	}

	.pp-flower.f3 {
		right: 13%;
		bottom: 0.35rem;
		background: radial-gradient(
			circle at 50% 50%,
			#ffd34d 0 28%,
			#fffaf0 29% 36%,
			#ffd27a 37% 100%
		);
	}

	.pp-flower.f4 {
		right: 2.5%;
		bottom: 0.62rem;
	}

	.pp-butterfly {
		position: absolute;
		width: 1.45rem;
		height: 0.95rem;
		z-index: 3;
		animation: pp-flutter 1.9s ease-in-out infinite;
		pointer-events: none;
	}

	.pp-butterfly::before,
	.pp-butterfly::after {
		content: '';
		position: absolute;
		top: 0;
		width: 0.76rem;
		height: 0.74rem;
		border: 2px solid #c47c12;
	}

	.pp-butterfly::before {
		left: 0;
		border-radius: 70% 34% 62% 42% / 62% 42% 62% 42%;
		background: #ffd34d;
		transform-origin: 100% 50%;
	}

	.pp-butterfly::after {
		right: 0;
		border-radius: 34% 70% 42% 62% / 42% 62% 42% 62%;
		background: #f7a8b8;
		transform-origin: 0 50%;
	}

	.pp-butterfly.b1 {
		left: 20%;
		top: 29%;
	}

	.pp-butterfly.b2 {
		right: 19%;
		top: 25%;
		animation-delay: 0.7s;
	}

	@keyframes pp-flutter {
		0%,
		100% {
			transform: translateY(0) rotate(-6deg) scaleY(1);
		}
		50% {
			transform: translateY(-0.45rem) rotate(8deg) scaleY(0.72);
		}
	}

	.pp-bunny,
	.bp-bunny {
		position: absolute;
		left: 0.7rem;
		top: 0.5rem;
		width: 3.4rem;
		height: 3.4rem;
		z-index: 7;
		filter: drop-shadow(0 0.2rem 0.25rem rgba(90, 55, 20, 0.22));
	}

	.pp-bunny :global(svg),
	.bp-bunny :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.pp-bunny.hop,
	.bp-bunny.hop {
		animation: sn-bunny-hop 640ms ease;
	}

	.pp-bunny.oops,
	.bp-bunny.oops {
		animation: sn-bunny-oops 520ms ease;
	}

	.pp-plates {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.6rem;
		margin-top: 3.55rem;
		padding: 0 0.35rem;
	}

	.pp-plate {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.28rem;
		min-height: 8.6rem;
		padding: 0.55rem 0.45rem;
		border-radius: 2rem;
		border: 3px solid #b37a3e;
		background: radial-gradient(ellipse at 50% 38%, #f6dcae 0%, #e3b878 62%, #cf9a58 100%);
		box-shadow:
			inset 0 0 0 5px rgba(255, 246, 225, 0.42),
			0 0.4rem 0 #9c6530,
			0 0.6rem 0.9rem rgba(90, 55, 20, 0.22);
	}

	.pp-fruit {
		position: relative;
		display: block;
		width: 2.75rem;
		height: 2.75rem;
		flex: none;
		border-radius: 50%;
		transition:
			transform 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.pp-fruit :global(svg),
	.nb-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.pp-fruit.linked,
	.nb-fruit.linked {
		background: radial-gradient(circle, rgba(255, 226, 140, 0.75) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2px rgba(245, 166, 35, 0.85),
			0 0 0.55rem rgba(255, 214, 110, 0.9);
	}

	.pp-fruit.leftover,
	.nb-fruit.leftover {
		z-index: 2;
		background: radial-gradient(circle, rgba(255, 196, 150, 0.9) 0 46%, transparent 70%);
		box-shadow:
			0 0 0 2.5px #f08a3c,
			0 0 0.7rem rgba(245, 166, 35, 0.95);
		animation: sn-leftover-bounce 560ms ease-in-out infinite alternate;
	}

	.pp-links,
	.nb-links {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
		z-index: 6;
	}

	.pp-link,
	.nb-link {
		stroke: #f5a623;
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 0;
		filter: drop-shadow(0 1px 0 rgba(255, 255, 255, 0.75));
		animation: sn-link-draw 300ms ease-out both;
	}

	.pp-link {
		animation-delay: calc(var(--i, 0) * 55ms);
	}

	.pp-signs,
	.bp-signs {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		gap: 0.7rem;
		padding: 0 0.5rem;
	}

	.pp-signs {
		margin-top: 0.9rem;
	}

	.pp-sign,
	.bp-sign {
		flex: 1 1 0;
		max-width: 13rem;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0.55rem 0.8rem;
		border-radius: 0.95rem;
		border: 3px solid #a86a2c;
		background: linear-gradient(#f8dfb0, #e6b876);
		box-shadow:
			0 5px 0 #96602a,
			0 8px 12px rgba(90, 55, 20, 0.18);
		color: #5b3414;
		font: inherit;
		font-weight: 800;
		font-size: 1.28rem;
		line-height: 1.15;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease,
			opacity 160ms ease,
			filter 160ms ease;
	}

	.pp-sign:hover:not(:disabled),
	.bp-sign:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.pp-sign:active:not(:disabled),
	.bp-sign:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 2px 0 #96602a;
	}

	.pp-sign.good,
	.bp-sign.good {
		border-color: #4f9f54;
		background: linear-gradient(#e0f7da, #b2e7ac);
		color: #1f5e24;
		box-shadow:
			0 5px 0 #3f8f42,
			0 8px 12px rgba(63, 143, 66, 0.22);
	}

	.pp-sign.wrong,
	.bp-sign.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow: 0 5px 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.bp-sign.asleep {
		opacity: 0.55;
		filter: saturate(0.5);
		border-style: dashed;
		border-color: #b99a76;
		background: linear-gradient(#f2e6d3, #dfcfb8);
		box-shadow: 0 4px 0 #c4ab8b;
		color: #8a7358;
	}

	.pp-burst {
		left: 50%;
		top: 56%;
	}

	/* ── B — Bunny's buddy-pair trays ─────────────────────────────────────── */
	.bp-stage {
		background: linear-gradient(180deg, #cdeafc 0%, #e8f6ff 30%, #fff4df 60%, #ffe8c6 100%);
		padding: 3.9rem 0.7rem 0.75rem;
		min-height: 20rem;
	}

	.bp-sky {
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, #c4e6fb 0%, #e5f5ff 26%, #fff3dc 30%, #ffe6c0 100%);
		z-index: 0;
	}

	.bp-sun {
		position: absolute;
		top: 0.55rem;
		right: 0.75rem;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 35%, #fff8c9 0%, #ffd95e 50%, #f8b93c 100%);
		box-shadow:
			0 0 0 0.4rem rgba(255, 224, 130, 0.32),
			0 0 1.3rem rgba(255, 208, 90, 0.55);
		z-index: 1;
		animation: sn-sun-pulse 2.6s ease-in-out infinite;
	}

	.bp-porch {
		position: absolute;
		left: 0;
		right: 0;
		top: 2.45rem;
		height: 0.95rem;
		z-index: 0;
		opacity: 0.92;
		background:
			linear-gradient(#fffaf0, #f3e3c8) 0 12% / 100% 0.18rem no-repeat,
			linear-gradient(#fffaf0, #f3e3c8) 0 74% / 100% 0.18rem no-repeat,
			repeating-linear-gradient(
				90deg,
				transparent 0 0.55rem,
				#f6e8d0 0.55rem 0.9rem,
				transparent 0.9rem 1.5rem
			);
	}

	.bp-table {
		position: absolute;
		left: 0;
		right: 0;
		top: 3.35rem;
		bottom: 0;
		z-index: 1;
		border-top: 0.22rem solid #b57a40;
		background:
			repeating-linear-gradient(90deg, rgba(120, 70, 25, 0.14) 0 2px, transparent 2px 6rem),
			linear-gradient(180deg, #edbd86 0%, #dba066 8%, #d29558 44%, #c98b4e 100%);
		box-shadow: inset 0 0.35rem 0 rgba(255, 240, 215, 0.35);
	}

	.bp-row {
		position: relative;
		z-index: 4;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr) minmax(0, 1fr);
		gap: 0.6rem;
		align-items: stretch;
	}

	.bp-crate {
		display: grid;
		grid-template-columns: repeat(3, 46px);
		gap: 4px;
		justify-content: center;
		align-content: start;
		min-width: 0;
		min-height: 6.4rem;
		padding: 5px 4px;
		border-radius: 0.85rem;
		border: 3px solid #9a642f;
		background:
			repeating-linear-gradient(90deg, #cf9459 0 0.62rem, #bd8347 0.62rem 0.74rem), #c98d52;
		box-shadow:
			inset 0 0 0 3px rgba(255, 235, 200, 0.28),
			0 0.3rem 0 #8a5626,
			0 0.45rem 0.7rem rgba(70, 40, 15, 0.18);
	}

	.bp-fruit {
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		min-width: 46px;
		min-height: 46px;
		padding: 2px;
		border: 2px solid transparent;
		border-radius: 50%;
		background: rgba(255, 250, 240, 0.55);
		box-sizing: border-box;
		cursor: pointer;
		font: inherit;
		transition:
			transform 140ms ease,
			border-color 140ms ease,
			background 160ms ease,
			box-shadow 160ms ease;
	}

	.bp-fruit :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bp-fruit.selected {
		z-index: 2;
		border-color: #f5a623;
		background: #fff4d6;
		box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.85);
		transform: scale(1.05);
	}

	.bp-fruit.leftover {
		z-index: 2;
		border-color: #f08a3c;
		background: #ffe7cf;
		box-shadow:
			0 0 0 3px rgba(240, 138, 60, 0.6),
			0 0 0.65rem rgba(245, 166, 35, 0.85);
		animation: sn-leftover-bounce 560ms ease-in-out infinite alternate;
	}

	.bp-pair-tray {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.25rem;
		min-width: 0;
		min-height: 6.4rem;
		padding: 0.28rem 0.25rem 0.35rem;
		border-radius: 0.85rem;
		border: 2.5px solid #d9a441;
		background: linear-gradient(180deg, #fff6dc, #ffe9b5);
		box-shadow:
			inset 0 0 0 3px rgba(255, 255, 255, 0.55),
			0 0.28rem 0 #c49236,
			0 0.45rem 0.7rem rgba(70, 40, 15, 0.14);
	}

	.bp-tray-label {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.25rem;
		font-size: 0.64rem;
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: #8a5a1e;
		white-space: nowrap;
		line-height: 1.1;
	}

	.bp-pair-count {
		display: inline-grid;
		place-items: center;
		min-width: 1.15rem;
		height: 1.15rem;
		padding: 0 0.2rem;
		border-radius: 999px;
		background: #f5a623;
		color: #ffffff;
		font-size: 0.68rem;
		font-weight: 900;
		letter-spacing: 0;
	}

	.bp-pair-cards {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.28rem;
		align-content: center;
		justify-content: center;
	}

	.bp-pair-card {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		height: 2.1rem;
		border-radius: 0.55rem;
		background: #fffdf7;
		border: 1.5px solid #e6c07a;
		box-shadow: 0 1.5px 0 #d9b06a;
		animation: bp-card-pop 240ms ease-out both;
	}

	@keyframes bp-card-pop {
		0% {
			transform: scale(0.55);
			opacity: 0.2;
		}
		70% {
			transform: scale(1.08);
			opacity: 1;
		}
		100% {
			transform: scale(1);
			opacity: 1;
		}
	}

	.bp-pair-card.glow {
		border-color: #5aa85e;
		background: #eaf9e6;
		box-shadow:
			0 0 0 2px rgba(90, 168, 94, 0.35),
			0 0 0.55rem rgba(111, 191, 115, 0.55);
		animation: bp-card-glow 760ms ease-in-out infinite alternate;
	}

	@keyframes bp-card-glow {
		from {
			box-shadow:
				0 0 0 2px rgba(90, 168, 94, 0.3),
				0 0 0.35rem rgba(111, 191, 115, 0.45);
		}
		to {
			box-shadow:
				0 0 0 2.5px rgba(90, 168, 94, 0.6),
				0 0 0.8rem rgba(111, 191, 115, 0.8);
		}
	}

	.bp-mini {
		display: block;
		width: 1.05rem;
		height: 1.05rem;
		flex: none;
	}

	.bp-mini :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.bp-pair-link {
		display: block;
		width: 0.32rem;
		height: 0.32rem;
		flex: none;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: 0 0 0 1.5px #fff3d0;
	}

	.bp-tray-empty {
		position: absolute;
		left: 0.45rem;
		right: 0.45rem;
		top: 56%;
		transform: translateY(-50%);
		text-align: center;
		font-size: 0.62rem;
		line-height: 1.3;
		font-weight: 700;
		color: #a07a3e;
		pointer-events: none;
	}

	.bp-signs-note {
		position: relative;
		z-index: 4;
		margin: 0.55rem 0 0.25rem;
		text-align: center;
		font-size: 0.74rem;
		font-weight: 700;
		color: #7a4a12;
		line-height: 1.3;
	}

	.bp-burst {
		left: 50%;
		top: 64%;
	}

	/* ── C — Number-bot scanner ───────────────────────────────────────────── */
	.nb-stage {
		background: linear-gradient(180deg, #d7ebfc 0%, #e9f4fd 46%, #f5efe3 100%);
		padding: 0.6rem 0.45rem 0.75rem;
		min-height: 21rem;
	}

	.nb-wall {
		position: absolute;
		inset: 0;
		z-index: 0;
		background: linear-gradient(180deg, #d3e8fb 0%, #e6f2fc 40%, #f1f5f8 70%, #f7efe2 100%);
	}

	.nb-stripe {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 0.5rem;
		z-index: 1;
		background: repeating-linear-gradient(45deg, #f5a623 0 0.5rem, #4a342e 0.5rem 1rem);
		opacity: 0.85;
	}

	.nb-bot {
		position: relative;
		z-index: 3;
		width: 7rem;
		height: 6.45rem;
		margin: 0.45rem auto 0.15rem;
	}

	.nb-antenna {
		position: absolute;
		left: 50%;
		top: 0.05rem;
		width: 0.22rem;
		height: 1.3rem;
		margin-left: -0.11rem;
		border-radius: 999px;
		background: linear-gradient(#8ea4b8, #6f8aa3);
		z-index: 1;
	}

	.nb-antenna-tip {
		position: absolute;
		left: 50%;
		top: -0.34rem;
		width: 0.72rem;
		height: 0.72rem;
		margin-left: -0.36rem;
		border-radius: 50%;
		background: radial-gradient(circle at 38% 34%, #fff3b0, #ffd24a 55%, #f5a623);
		box-shadow: 0 0 0.5rem rgba(245, 166, 35, 0.75);
		animation: nb-blink 1.5s ease-in-out infinite;
	}

	@keyframes nb-blink {
		0%,
		100% {
			opacity: 1;
			transform: scale(1);
		}
		50% {
			opacity: 0.35;
			transform: scale(0.82);
		}
	}

	.nb-bot.arms-up .nb-antenna-tip {
		background: radial-gradient(circle at 38% 34%, #e6ffd9, #7ee081 55%, #3f8f42);
		box-shadow: 0 0 0.55rem rgba(90, 168, 94, 0.8);
	}

	.nb-head {
		position: absolute;
		left: 50%;
		top: 1rem;
		width: 6rem;
		height: 3.6rem;
		margin-left: -3rem;
		z-index: 2;
		border-radius: 1.15rem;
		border: 3px solid #4e8ab5;
		background: linear-gradient(#a9d9f5, #6fb2dd);
		box-shadow:
			0 0.25rem 0 #3f739a,
			inset 0 0.22rem 0 rgba(255, 255, 255, 0.5);
	}

	.nb-ear {
		position: absolute;
		top: 1.05rem;
		width: 0.55rem;
		height: 1.1rem;
		border-radius: 0.3rem;
		background: #f5a623;
		border: 2.5px solid #4e8ab5;
		box-sizing: border-box;
	}

	.nb-ear.left {
		left: -0.55rem;
	}

	.nb-ear.right {
		right: -0.55rem;
	}

	.nb-screen {
		position: absolute;
		left: 0.42rem;
		right: 0.42rem;
		top: 0.42rem;
		bottom: 0.42rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		overflow: hidden;
		border-radius: 0.68rem;
		border: 2px solid #16303b;
		background: #1f3d4a;
		color: #bff3e6;
		transition:
			background 180ms ease,
			border-color 180ms ease,
			color 180ms ease;
	}

	.nb-eyes {
		display: flex;
		gap: 0.85rem;
	}

	.nb-eyes i {
		display: block;
		width: 0.48rem;
		height: 0.58rem;
		border-radius: 50%;
		background: #bff3e6;
	}

	.nb-mouth {
		display: block;
		width: 1.05rem;
		height: 0.42rem;
		border-bottom: 0.2rem solid #bff3e6;
		border-radius: 0 0 999px 999px;
	}

	.nb-screen.good {
		background: #dff6d8;
		border-color: #4f9f54;
		color: #1f5e24;
	}

	.nb-screen.bad {
		background: #ffe0db;
		border-color: #d9534f;
		color: #a52f2a;
	}

	.nb-screen.bad .nb-eyes i {
		background: #c9433c;
	}

	.nb-screen.bad .nb-mouth {
		width: 0.85rem;
		height: 0.32rem;
		margin-top: 0.12rem;
		border-bottom: none;
		border-top: 0.2rem solid #c9433c;
		border-radius: 999px 999px 0 0;
	}

	.nb-screen-word {
		max-width: 100%;
		padding: 0 0.12rem;
		font-weight: 900;
		font-size: 0.84rem;
		line-height: 1.1;
		letter-spacing: 0.005em;
		white-space: nowrap;
	}

	.nb-body {
		position: absolute;
		left: 50%;
		top: 4.25rem;
		width: 3.8rem;
		height: 2.05rem;
		margin-left: -1.9rem;
		z-index: 1;
		border-radius: 0.7rem;
		border: 3px solid #4e8ab5;
		background: linear-gradient(#9acdec, #5ea3d1);
		box-shadow:
			0 0.2rem 0 #3f739a,
			inset 0 0.15rem 0 rgba(255, 255, 255, 0.45);
	}

	.nb-panel {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		display: flex;
		gap: 0.28rem;
	}

	.nb-panel i {
		display: block;
		width: 0.42rem;
		height: 0.42rem;
		border-radius: 50%;
		background: #f5a623;
		box-shadow: inset 0 0 0 1.5px rgba(90, 55, 20, 0.28);
	}

	.nb-panel i:nth-child(2) {
		background: #e4574f;
	}

	.nb-panel i:nth-child(3) {
		background: #6fbf73;
	}

	.nb-arm {
		position: absolute;
		top: 4.55rem;
		width: 1.45rem;
		height: 0.52rem;
		z-index: 0;
		border-radius: 999px;
		border: 2.5px solid #4e8ab5;
		background: #86c3e9;
		box-sizing: border-box;
		transition: transform 280ms ease;
	}

	.nb-arm.left {
		left: 0.12rem;
		transform-origin: 100% 50%;
		transform: rotate(26deg);
	}

	.nb-arm.right {
		right: 0.12rem;
		transform-origin: 0 50%;
		transform: rotate(-26deg);
	}

	.nb-bot.arms-up .nb-arm.left {
		transform: rotate(-118deg);
	}

	.nb-bot.arms-up .nb-arm.right {
		transform: rotate(118deg);
	}

	.nb-claw {
		position: absolute;
		top: 50%;
		width: 0.62rem;
		height: 0.62rem;
		margin-top: -0.31rem;
		border-radius: 50%;
		border: 2px solid #c47c12;
		background: #f5a623;
		box-sizing: border-box;
	}

	.nb-arm.left .nb-claw {
		left: -0.3rem;
	}

	.nb-arm.right .nb-claw {
		right: -0.3rem;
	}

	.nb-bot.shake {
		animation: nb-shake 480ms ease-in-out;
	}

	@keyframes nb-shake {
		0%,
		100% {
			transform: translateX(0) rotate(0deg);
		}
		20% {
			transform: translateX(-0.32rem) rotate(-3.5deg);
		}
		45% {
			transform: translateX(0.3rem) rotate(3.5deg);
		}
		70% {
			transform: translateX(-0.18rem) rotate(-2deg);
		}
		88% {
			transform: translateX(0.1rem) rotate(1deg);
		}
	}

	.nb-scanner {
		position: relative;
		z-index: 4;
		margin-top: 0.2rem;
	}

	.nb-belt {
		position: absolute;
		left: 0.15rem;
		right: 0.15rem;
		bottom: -0.32rem;
		height: 0.85rem;
		z-index: 0;
		border-radius: 999px;
		background: repeating-linear-gradient(90deg, #6f8190 0 1.05rem, #52616e 1.05rem 1.25rem);
		box-shadow: 0 0.22rem 0 #3c4853;
	}

	.nb-windows {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0.55rem;
		padding: 0 0.3rem;
	}

	.nb-window {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.2rem;
		min-height: 7rem;
		padding: 0.5rem 0.4rem;
		border-radius: 0.95rem;
		border: 3px solid #8fc1e6;
		background: linear-gradient(
			135deg,
			rgba(216, 241, 255, 0.95),
			rgba(246, 252, 255, 0.88) 55%,
			rgba(210, 236, 252, 0.95)
		);
		box-shadow:
			inset 0 0 0 4px rgba(255, 255, 255, 0.5),
			inset 0 0.4rem 0.8rem rgba(120, 170, 205, 0.18),
			0 0.35rem 0 #6fa3c8,
			0 0.55rem 0.8rem rgba(50, 90, 120, 0.16);
	}

	.nb-window::after {
		content: '';
		position: absolute;
		left: 0.5rem;
		top: 0.45rem;
		width: 1.5rem;
		height: 0.32rem;
		z-index: 0;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.7);
		transform: rotate(-24deg);
		opacity: 0.6;
		pointer-events: none;
	}

	.nb-fruit {
		position: relative;
		z-index: 1;
		display: block;
		width: 2.6rem;
		height: 2.6rem;
		flex: none;
		border-radius: 50%;
		transition:
			transform 180ms ease,
			background 180ms ease,
			box-shadow 180ms ease;
	}

	.nb-beam {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: 2.6rem;
		z-index: 7;
		pointer-events: none;
		background: linear-gradient(
			90deg,
			transparent,
			rgba(255, 240, 150, 0.85),
			rgba(255, 255, 255, 0.96),
			rgba(255, 240, 150, 0.85),
			transparent
		);
		filter: blur(1px);
		mix-blend-mode: screen;
		animation: nb-sweep 820ms ease-in-out both;
	}

	@keyframes nb-sweep {
		0% {
			left: -16%;
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		86% {
			opacity: 1;
		}
		100% {
			left: 102%;
			opacity: 0;
		}
	}

	.nb-console {
		position: relative;
		z-index: 4;
		display: flex;
		justify-content: center;
		gap: 0.7rem;
		margin-top: 0.95rem;
		padding: 0 0.5rem;
	}

	.nb-btn {
		flex: 1 1 0;
		max-width: 13.5rem;
		min-width: 0;
		min-height: 3.6rem;
		padding: 0.55rem 0.8rem;
		border-radius: 1rem;
		border: 3px solid #3f739a;
		background: linear-gradient(#f6fbff, #cfe8fa);
		box-shadow:
			0 6px 0 #3f739a,
			0 9px 14px rgba(40, 80, 110, 0.2);
		color: #234b68;
		font: inherit;
		font-weight: 900;
		font-size: 1.32rem;
		line-height: 1.15;
		cursor: pointer;
		transition:
			transform 140ms ease,
			background 160ms ease,
			border-color 160ms ease,
			color 160ms ease,
			box-shadow 160ms ease;
	}

	.nb-btn:hover:not(:disabled) {
		transform: translateY(-1px);
	}

	.nb-btn:active:not(:disabled) {
		transform: translateY(2px);
		box-shadow: 0 3px 0 #3f739a;
	}

	.nb-btn.good {
		border-color: #3f8f42;
		background: linear-gradient(#e3f8de, #b3e6ad);
		color: #1f5e24;
		box-shadow:
			0 6px 0 #3f8f42,
			0 9px 14px rgba(63, 143, 66, 0.22);
	}

	.nb-btn.wrong {
		border-color: #c9433c;
		background: linear-gradient(#ffe1dc, #f4b0a9);
		color: #8f2722;
		box-shadow: 0 6px 0 #b93a34;
		animation: sn-wobble 420ms ease-in-out;
	}

	.nb-burst {
		left: 50%;
		top: 58%;
	}

	/* ── State panel ──────────────────────────────────────────────────────── */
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
		min-width: 0;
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
		overflow-wrap: anywhere;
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
	.sn-opt:focus-visible,
	.bp-fruit:focus-visible {
		outline: 4px solid var(--sky, #5aa9e6);
		outline-offset: 3px;
	}

	/* ── Done card ────────────────────────────────────────────────────────── */
	.proto-done {
		position: relative;
		text-align: center;
		padding: 1rem 0.5rem 1rem;
	}

	.sn-win-art {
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

	.sn-win-cue {
		display: grid;
		place-items: center;
		width: 4.35rem;
		height: 4.35rem;
		min-width: 0;
		overflow: hidden;
	}

	.sn-win-cue :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	.sn-win-stars {
		display: flex;
		justify-content: center;
		gap: 0.3rem;
		margin: 0.15rem 0 0.65rem;
		font-size: 2rem;
		line-height: 1;
		color: #f5a623;
		text-shadow: 0 2px 0 #c47c12;
	}

	.proto-done h2 {
		margin: 0.3rem 0 0.2rem;
		font-size: 1.75rem;
	}

	.proto-done p {
		margin: 0 0 0.35rem;
		color: var(--ink-soft);
		font-weight: 700;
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
			padding: 0.9rem 0.6rem 0.8rem;
		}

		.proto-title {
			font-size: 1.5rem;
		}

		.proto-sub {
			font-size: 0.8rem;
		}

		.sn-prompt {
			font-size: 1.14rem;
			margin-bottom: 0.25rem;
		}

		.sn-helper {
			font-size: 0.78rem;
			padding: 0.3rem 0.6rem;
		}

		.feedback {
			font-size: 1.2rem;
		}

		.sn-pip {
			width: 0.95rem;
			height: 0.95rem;
		}

		/* A mobile */
		.pp-stage {
			padding: 0.5rem 0.35rem 0.65rem;
			min-height: 19rem;
		}

		.pp-sun {
			top: 0.45rem;
			right: 0.55rem;
			width: 2.2rem;
			height: 2.2rem;
		}

		.pp-cloud.c1 {
			left: 31%;
			top: 0.5rem;
		}

		.pp-cloud.c2 {
			right: auto;
			left: 58%;
			top: 1.6rem;
		}

		.pp-bunny,
		.bp-bunny {
			left: 0.5rem;
			top: 0.45rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.pp-hamper {
			left: 3.95rem;
			top: 1.05rem;
			width: 2.8rem;
			height: 1.9rem;
		}

		.pp-hamper-handle {
			top: -0.9rem;
			width: 1.25rem;
			height: 0.78rem;
			margin-left: -0.625rem;
		}

		.pp-plates {
			margin-top: 3.45rem;
			gap: 0.42rem;
			padding: 0 0.15rem;
		}

		.pp-plate {
			min-height: 7.4rem;
			padding: 0.45rem 0.3rem;
			gap: 0.16rem;
			border-radius: 1.6rem;
		}

		.pp-fruit {
			width: 2.3rem;
			height: 2.3rem;
		}

		.pp-signs {
			gap: 0.55rem;
			padding: 0 0.15rem;
			margin-top: 0.75rem;
		}

		.pp-sign,
		.bp-sign {
			min-height: 3.3rem;
			font-size: 1.12rem;
			padding: 0.45rem 0.5rem;
			border-radius: 0.85rem;
		}

		.pp-burst {
			top: 55%;
		}

		.pp-flower {
			width: 0.8rem;
			height: 0.8rem;
		}

		/* B mobile */
		.bp-stage {
			padding: 3.55rem 0.2rem 0.7rem;
			min-height: 18.5rem;
		}

		.bp-sun {
			top: 0.45rem;
			right: 0.5rem;
			width: 2.1rem;
			height: 2.1rem;
		}

		.bp-cloud.c1 {
			left: 30%;
			top: 0.5rem;
		}

		.bp-cloud.c2 {
			left: 52%;
			top: 1.35rem;
		}

		.bp-bunny {
			top: 0.35rem;
			width: 3.1rem;
			height: 3.1rem;
		}

		.bp-porch {
			top: 2.25rem;
		}

		.bp-table {
			top: 3.15rem;
		}

		.bp-row {
			gap: 0.25rem;
		}

		.bp-crate {
			grid-template-columns: repeat(2, 44px);
			gap: 3px 2px;
			padding: 2px;
			border-width: 2px;
			border-radius: 0.7rem;
			min-height: 6.2rem;
		}

		.bp-fruit {
			width: 44px;
			height: 44px;
			min-width: 44px;
			min-height: 44px;
			padding: 1.5px;
			border-width: 2px;
		}

		.bp-pair-tray {
			padding: 0.22rem 0.18rem 0.28rem;
			border-width: 2px;
			border-radius: 0.7rem;
			min-height: 6.2rem;
		}

		.bp-tray-label {
			font-size: 0.56rem;
			gap: 0.15rem;
			letter-spacing: 0.02em;
		}

		.bp-pair-count {
			min-width: 1rem;
			height: 1rem;
			font-size: 0.6rem;
		}

		.bp-pair-cards {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.18rem;
		}

		.bp-pair-card {
			height: 1.95rem;
			gap: 0.06rem;
			border-radius: 0.45rem;
		}

		.bp-mini {
			width: 0.82rem;
			height: 0.82rem;
		}

		.bp-pair-link {
			width: 0.26rem;
			height: 0.26rem;
		}

		.bp-tray-empty {
			left: 0.2rem;
			right: 0.2rem;
			font-size: 0.56rem;
		}

		.bp-signs-note {
			font-size: 0.68rem;
			margin: 0.45rem 0 0.2rem;
		}

		.bp-signs {
			gap: 0.55rem;
			padding: 0 0.1rem;
		}

		.bp-burst {
			top: 62%;
		}

		/* C mobile */
		.nb-stage {
			padding: 0.5rem 0.3rem 0.7rem;
			min-height: 19rem;
		}

		.nb-bot {
			width: 6.4rem;
			height: 6rem;
			margin: 0.35rem auto 0.1rem;
		}

		.nb-antenna {
			height: 1.2rem;
		}

		.nb-head {
			top: 0.9rem;
			width: 5.5rem;
			height: 3.35rem;
			margin-left: -2.75rem;
			border-radius: 1rem;
		}

		.nb-screen {
			left: 0.38rem;
			right: 0.38rem;
			top: 0.38rem;
			bottom: 0.38rem;
		}

		.nb-screen-word {
			font-size: 0.76rem;
		}

		.nb-body {
			top: 3.92rem;
			width: 3.4rem;
			height: 1.9rem;
			margin-left: -1.7rem;
		}

		.nb-arm {
			top: 4.2rem;
			width: 1.3rem;
		}

		.nb-arm.left {
			left: 0.08rem;
		}

		.nb-arm.right {
			right: 0.08rem;
		}

		.nb-windows {
			gap: 0.42rem;
			padding: 0 0.12rem;
		}

		.nb-window {
			min-height: 6.4rem;
			padding: 0.42rem 0.25rem;
			gap: 0.16rem;
			border-radius: 0.85rem;
		}

		.nb-fruit {
			width: 2.25rem;
			height: 2.25rem;
		}

		.nb-console {
			gap: 0.55rem;
			padding: 0 0.15rem;
			margin-top: 0.85rem;
		}

		.nb-btn {
			min-height: 3.4rem;
			font-size: 1.18rem;
			padding: 0.45rem 0.5rem;
			border-radius: 0.9rem;
		}

		.nb-burst {
			top: 58%;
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

		.sn-burst,
		.sn-spark,
		.nb-beam {
			display: none !important;
		}

		.pp-link,
		.nb-link {
			stroke-dashoffset: 0 !important;
			opacity: 1 !important;
		}

		.proto-tab:hover,
		.proto-switcher-arrow:hover {
			transform: none !important;
		}
	}
</style>
